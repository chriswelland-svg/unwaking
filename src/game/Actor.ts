/**
 * NPCs and creatures: model, AI state machine (idle → wander → chase → wind-up → strike → recover),
 * ranged casting, fleeing, schedules, death and loot.
 */
import * as THREE from 'three';
import type { AttackDef, AttributeId, CreatureDef, EffectId, NpcDef, ResistKey, SkillId, SpawnPoint } from '../data/types';
import { BODIES } from '../data/bodies';
import { CREATURE_BY_ID } from '../data/creatures';
import { ITEM_BY_ID } from '../data/items';
import { SPELL_BY_ID } from '../data/magic';
import { Combatant, type DamageKind } from './Combatant';
import { G } from './ctx';
import { bendJoints, creatureRig, humanoid, weaponMesh, type CreatureRig, type HumanoidRig } from '../world/Models';
import { clamp, randRange, wrapAngle } from '../engine/math';
import { audio } from '../engine/Audio';
import type { InvEntry } from './State';
import { invAdd } from './State';

type AIState = 'idle' | 'wander' | 'chase' | 'windup' | 'strike' | 'recover' | 'stagger' | 'flee' | 'talk' | 'cast';

/** At most this many enemies press the player in melee at once; the rest circle. */
const MAX_ATTACKERS = 3;
const STRIKE_TIME = 0.22;
const STAGGER_TIME = 0.9;
const LOSE_TRACK = 6; // seconds out of sight before a hunter gives up
const ALLY_LOSE_TRACK = 2;

export class Actor extends Combatant {
  readonly isPlayer = false;
  kind: 'npc' | 'creature';
  npc?: NpcDef;
  creature?: CreatureDef;
  spawn?: SpawnPoint;
  tag?: string;
  root: THREE.Group;
  crig?: CreatureRig;
  hrig?: HumanoidRig;
  hostile = false;
  state: AIState = 'idle';
  stateTime = 0;
  target: Combatant | null = null;
  home = new THREE.Vector3();
  homeYaw = 0;
  wanderRadius = 0;
  private wanderTarget: THREE.Vector3 | null = null;
  attackCooldown = 0;
  /** The move being wound up or carried out. */
  attack: AttackDef | null = null;
  private struck = false;
  private fled = false; // nerve breaks once, then it fights to the end
  private followed = false;
  /** 0-1: how sure this one is that somebody is there. */
  awareness = 0;
  private unseen = 0;
  private poise: number;
  private poiseMax: number;
  private poiseRest = 0;
  private circleDir = Math.random() < 0.5 ? -1 : 1;
  rangedCooldown = 0;
  private anim = 0;
  private speedNow = 0;
  private vy = 0;
  inventory: InvEntry[] = [];
  gold = 0;
  calmTimer = 0;
  frenzyTimer = 0;
  private stuck = 0;
  private sidestep = 0;
  private sidestepDir = 1;
  private lastPos = new THREE.Vector3();
  deathAnim = 0;
  phantom = false;
  alerted = 0;
  barkCooldown = 0;
  weaponObj: THREE.Object3D | null = null;
  essential = false;
  guard = false;
  knockedOut = 0;
  /** Fights for the player and follows them (faction allies, echoes of mercy). */
  ally = false;

  constructor(opts: { npc?: NpcDef; creature?: CreatureDef; spawn?: SpawnPoint; id: string }) {
    super();
    this.id = opts.id;
    if (opts.npc) {
      const n = opts.npc;
      this.kind = 'npc'; this.npc = n; this.name = n.name; this.level = n.level;
      this.maxHealthBase = n.health ?? 30 + n.level * 8;
      this.essential = !!n.essential; this.guard = !!n.guard;
      this.hrig = humanoid(n.appearance);
      this.root = this.hrig.root;
      this.wanderRadius = n.wander ?? 0;
      this.inventory = (n.inventory ?? []).map((e) => ({ ...e }));
      for (const it of n.equipment ?? []) invAdd(this.inventory, it, 1);
      this.gold = n.level * 6;
      const weapon = (n.equipment ?? []).map((id) => ITEM_BY_ID[id]).find((d) => d?.weapon);
      if (weapon?.weapon) {
        this.weaponObj = weaponMesh(weapon.weapon.model, weapon.color);
        if (weapon.weapon.model === 'bow') { this.weaponObj.rotation.set(0, Math.PI / 2, 0); this.hrig.offHand.add(this.weaponObj); }
        else this.hrig.hand.add(this.weaponObj);
        this.weaponObj.visible = this.guard;
      }
    } else {
      const c = opts.creature!;
      this.kind = 'creature'; this.creature = c; this.name = c.name; this.level = c.level;
      this.maxHealthBase = c.health;
      this.spawn = opts.spawn; this.tag = opts.spawn?.tag;
      this.crig = creatureRig(c.model, c.color, c.color2 ?? c.color, c.scale ?? 1);
      this.root = this.crig.root;
      if (c.model === 'humanoid' && this.crig.humanoid) {
        const wm = weaponMesh(c.ranged?.spell === 'arrow' ? 'bow' : 'sword', 0x8a8a80);
        if (c.ranged?.spell === 'arrow') { wm.rotation.set(0, Math.PI / 2, 0); this.crig.humanoid.offHand.add(wm); } else this.crig.humanoid.hand.add(wm);
      }
      this.wanderRadius = 8;
      this.phantom = c.id === 'phantom';
      this.radius = 0.5 * (c.scale ?? 1);
      if (c.model === 'golem') this.radius = 1.0;
      if (c.aggression === 'hostile') this.hostile = true;
    }
    this.poise = this.poiseMax = this.creature?.poise ?? 12 + this.level * 3 + (this.creature?.model === 'golem' ? 45 : 0);
    this.health = this.maxHealthBase;
    this.magicka = this.maxMagickaBase = 100;
    this.stamina = this.maxStaminaBase = 100;
    this.root.userData.actor = this;
  }

  get def() { return this.npc ?? this.creature!; }
  get detectRange() { return this.creature?.detectRange ?? 16; }

  attr(_a: AttributeId) { return 30 + this.level * 3; }
  skill(_s: SkillId) { return 20 + this.level * 4; }
  armorRating() {
    if (this.creature) return this.level * 1.5;
    let ar = 0;
    for (const id of this.npc?.equipment ?? []) { const d = ITEM_BY_ID[id]; if (d?.armor) ar += d.armor.rating; if (d?.shield) ar += d.shield.rating * 0.5; }
    return ar;
  }
  get body() { return BODIES[this.creature?.model ?? 'humanoid']; }
  override resist(kind: ResistKey | DamageKind) { return (this.creature?.resist?.[kind as ResistKey] ?? 0) + (this.body.resist[kind as ResistKey] ?? 0); }
  attackRating(_s: SkillId) { return 25 + this.level * 4; }
  evasion() { return this.level * 2 + this.body.nimble - (this.chill > 0 ? 10 : 0) - (this.state === 'stagger' ? 40 : 0); }

  /** Wear down balance. At zero the actor staggers, and is a little harder to stagger again. */
  takePoise(n: number) {
    if (this.dead || this.phantom) return;
    this.poise -= n;
    this.poiseRest = 4;
    if (this.poise > 0) return;
    this.poiseMax *= 1.3;
    this.poise = this.poiseMax;
    if (this.state === 'talk' || this.knockedOut > 0) return;
    this.attack = null;
    this.setState('stagger');
  }

  /** Shove without walking through walls. */
  push(x: number, z: number, dist: number) {
    if (this.creature?.model === 'golem') return;
    const l = Math.hypot(x, z) || 1;
    this.move((x / l) * dist, (z / l) * dist);
  }

  protected override onElement(kind: DamageKind, mag: number, caster: Combatant | null) {
    super.onElement(kind, mag, caster);
    if (kind === 'shock') this.takePoise(mag * (caster?.isPlayer && G.player.has('deepBurn') ? 1.2 : 0.8) * (1 - this.resist('shock')));
  }

  /** Choose a move that can reach a target `d` metres away. */
  private pickAttack(d: number): AttackDef | null {
    const range = this.attackRange();
    const can = (this.creature?.attacks ?? this.body.attacks).filter((a) => d >= (a.min ?? 0) && d <= range + (a.reach ?? 0) + (a.lunge ?? 0) * 0.8 + 0.2);
    let r = Math.random() * can.reduce((s, a) => s + a.weight, 0);
    for (const a of can) { r -= a.weight; if (r <= 0) return a; }
    return can[0] ?? null;
  }

  /** Is there room at the front of the crowd? */
  private mayPress(t: Combatant): boolean {
    if (!t.isPlayer) return true;
    let n = 0;
    for (const a of G.actors.active) if (a !== this && !a.dead && a.target === t && (a.state === 'windup' || a.state === 'strike')) n++;
    return n < MAX_ATTACKERS;
  }

  place(x: number, z: number, yaw = 0) {
    const cell = G.world.getCell(this.cell);
    const y = cell.groundHeight(x, z);
    this.pos.set(x, y, z);
    this.home.copy(this.pos);
    this.homeYaw = yaw;
    this.yaw = yaw;
    this.syncModel();
  }

  syncModel() {
    const hover = this.crig?.hover ?? 0;
    this.root.position.set(this.pos.x, this.pos.y + hover, this.pos.z);
    this.root.rotation.y = this.yaw + Math.PI; // models face +z; yaw faces -z
  }

  meleeDamage(): number {
    if (this.creature) return randRange(this.creature.damage[0], this.creature.damage[1]);
    const w = (this.npc?.equipment ?? []).map((id) => ITEM_BY_ID[id]).find((d) => d?.weapon && d.weapon.class !== 'bow');
    const base = this.npc?.damage ?? (w?.weapon ? w.weapon.damage : [2, 5]);
    return randRange(base[0], base[1]) * (0.7 + this.level / 15);
  }
  attackRange() {
    if (this.creature) return this.creature.attackRange;
    const w = (this.npc?.equipment ?? []).map((id) => ITEM_BY_ID[id]).find((d) => d?.weapon && d.weapon.class !== 'bow');
    return w?.weapon?.reach ?? 1.8;
  }

  /** Make hostile to the player (attacked, crime, script). */
  provoke(by: Combatant | null) {
    if (this.dead) return;
    if (this.phantom) return;
    this.hostile = true;
    this.calmTimer = 0;
    if (by) this.target = by;
    if (this.state === 'idle' || this.state === 'wander' || this.state === 'talk') this.setState('chase');
    if (this.weaponObj) this.weaponObj.visible = true;
  }

  setState(s: AIState) { this.state = s; this.stateTime = 0; }

  protected override onDamaged(amount: number, kind: DamageKind, source: Combatant | null) {
    if (kind === 'lucidity') return;
    if (this.phantom && source?.isPlayer) { this.vanish(); return; }
    const friendly = source === this || (this.ally && !!source && (source.isPlayer || (source as Actor).ally));
    if (source && !friendly) {
      if (source.isPlayer) G.onPlayerHitActor(this, amount);
      if (!this.hostile || this.target !== source) this.provoke(source);
    }
    if (amount > 0 && this.health > 0) G.particles.burst(this.pos.clone().setY(this.pos.y + this.height * 0.6), this.creature?.color2 ?? 0x8a1010, 6, 2.5);
    if (this.essential && this.health <= 1) {
      this.health = 1; this.knockedOut = 8; this.hostile = false; this.target = null; this.setState('idle');
    }
  }

  vanish() {
    this.dead = true;
    this.root.visible = false;
    G.particles.burst(this.pos.clone().setY(this.pos.y + 1), 0xff00ff, 20, 4);
    audio.play('whisper', 0.8);
    G.actors.remove(this);
  }

  protected onDeath(killer: Combatant | null) {
    if (this.essential) { this.dead = false; this.health = 1; this.knockedOut = 10; return; }
    this.state = 'idle';
    this.deathAnim = 0;
    audio.play(this.kind === 'creature' ? 'creature' : 'death', 0.7, this.kind === 'creature' ? 0.6 : 1);
    G.onActorDeath(this, killer);
  }

  /** Generate loot on death (creatures roll tables; NPCs drop what they carry). */
  rollLoot(): { items: InvEntry[]; gold: number } {
    const items: InvEntry[] = [];
    let gold = 0;
    if (this.creature) {
      for (const l of this.creature.loot ?? []) if (Math.random() < l.chance) invAdd(items, l.item, Math.floor(randRange(l.min ?? 1, (l.max ?? 1) + 0.999)));
      if (this.creature.gold) gold = Math.floor(randRange(this.creature.gold[0], this.creature.gold[1]));
    } else {
      for (const e of this.inventory) invAdd(items, e.item, e.count);
      gold = this.gold;
    }
    return { items, gold };
  }

  // ───────────────────────────── AI ─────────────────────────────
  update(dt: number) {
    if (this.dead) {
      if (this.deathAnim < 1) {
        this.deathAnim = Math.min(1, this.deathAnim + dt * 2.2);
        const t = this.deathAnim;
        const body = this.hrig?.body ?? this.crig?.body;
        if (body) { body.rotation.x = -t * Math.PI / 2 * (this.kind === 'npc' || this.creature?.model === 'humanoid' || this.creature?.model === 'golem' ? 1 : 0.2); body.position.y = (this.kind === 'npc' ? 0.15 : 0) * t; }
        if (this.crig) { this.crig.root.position.y = this.pos.y + (this.crig.hover * (1 - t)); if (this.crig.root.rotation.z < 1.4 && this.kind === 'creature' && this.creature?.model !== 'humanoid' && this.creature?.model !== 'golem') this.crig.body.rotation.z = t * 1.4; }
      }
      return;
    }
    this.tickEffects(dt);
    if (this.dead) return;
    this.stateTime += dt;
    this.attackCooldown -= dt; this.rangedCooldown -= dt; this.barkCooldown -= dt;
    if (this.calmTimer > 0) this.calmTimer -= dt;
    if (this.frenzyTimer > 0) this.frenzyTimer -= dt;
    if (this.knockedOut > 0) { this.knockedOut -= dt; this.animate(dt, 0); if (this.hrig) this.hrig.body.rotation.x = -1.2; return; }
    else if (this.hrig && this.hrig.body.rotation.x < -0.5) this.hrig.body.rotation.x = 0;
    // regenerate a little
    this.stamina = Math.min(this.maxStamina, this.stamina + dt * 10);
    if (this.poiseRest > 0) this.poiseRest -= dt; else this.poise = Math.min(this.poiseMax, this.poise + this.poiseMax * dt / 3);

    const player = G.player;
    let desired: THREE.Vector3 | null = null;
    let speed = 0;
    let faceTarget = false;
    const baseSpeed = (this.creature ? this.creature.moveSpeed : 3.6 * (1 + this.effectMag('speed') / 100)) * (this.chill > 0 ? 0.6 : 1);
    const walk = this.creature ? baseSpeed * 0.4 : 1.4;

    // target acquisition
    if (this.calmTimer > 0) { this.target = null; if (this.state !== 'idle' && this.state !== 'wander') this.setState('idle'); }
    else if (this.frenzyTimer > 0) {
      if (!this.target || this.target.dead) this.target = G.actors.nearestTo(this, 20) ?? (player.dead ? null : player);
      if (this.state === 'idle' || this.state === 'wander') this.setState('chase');
    } else if (this.ally) {
      // someone they can no longer see is not worth being left behind for
      this.unseen = this.target && !this.hasLineTo(this.target) ? this.unseen + dt : 0;
      if (this.unseen > ALLY_LOSE_TRACK) { this.target = null; this.unseen = 0; this.setState('idle'); }
      if (!this.target || this.target.dead || this.target.isPlayer) {
        this.target = G.actors.enemyOf(this, 26);
        if (this.target && (this.state === 'idle' || this.state === 'wander')) this.setState('chase');
      }
    } else if (this.hostile && !player.dead && player.cellId === this.cell) {
      const d = this.pos.distanceTo(player.pos);
      const range = this.detectRange * player.stealthFactor(this);
      this.notice(dt, d, range);
      if (!this.target && (this.awareness >= 1 || (this.alerted > 0 && d < this.detectRange * 2))) {
        this.target = player;
        if (this.state === 'idle' || this.state === 'wander') { this.setState('chase'); this.callPack(); if (this.creature && this.barkCooldown <= 0) { audio.play('creature', 0.5, 1 + Math.random() * 0.4 - (this.creature.scale ?? 1) * 0.3); this.barkCooldown = 6; } }
      }
      if (this.target === player && this.state === 'chase') {
        // slipping out of sight works, if you stay out of it
        const hidden = d > 5 && d > range && (player.sneaking || player.hasEffect('dreamwalk') || !this.hasLineTo(player));
        this.unseen = hidden ? this.unseen + dt : 0;
        const far = d > this.detectRange * 3.5;
        if (far || this.unseen > LOSE_TRACK) { this.target = null; this.awareness = 0; this.unseen = 0; this.alerted = 0; this.setState('wander'); this.wanderTarget = far ? this.home.clone() : player.pos.clone(); }
      }
    }
    if (this.guard && !this.target && this.calmTimer <= 0) {
      const threat = G.actors.hostileNear(this.pos, 22);
      if (threat && threat !== this) { this.target = threat; this.setState('chase'); if (this.weaponObj) this.weaponObj.visible = true; }
    }
    if (this.target && (this.target.dead || this.target.cell !== this.cell && !(this.target.isPlayer && player.cellId === this.cell))) { this.target = null; this.setState('idle'); }
    if (this.alerted > 0) this.alerted -= dt;

    const t = this.target;
    switch (this.state) {
      case 'talk': {
        this.faceToward(player.pos, dt * 6);
        if (G.dialogueNpc !== this) this.setState('idle');
        break;
      }
      case 'idle': {
        if (this.ally) {
          if (player.cellId === this.cell && this.pos.distanceTo(player.pos) > 4.5) { this.wanderTarget = player.pos.clone(); this.setState('wander'); }
          else this.faceToward(player.pos, dt * 2);
          // step aside for a player walking into them
          const dx = this.pos.x - player.pos.x, dz = this.pos.z - player.pos.z;
          if (player.cellId === this.cell && Math.hypot(dx, dz) < this.radius + player.radius + 0.1) this.push(dx, dz, dt * 4);
          break;
        }
        if (this.yaw !== this.homeYaw && this.wanderRadius === 0 && this.pos.distanceTo(this.home) < 0.5) this.yaw += wrapAngle(this.homeYaw - this.yaw) * Math.min(1, dt * 2);
        if (this.pos.distanceTo(this.home) > 1.2 && this.wanderRadius === 0 && this.stateTime > 1) { this.wanderTarget = this.home.clone(); this.setState('wander'); }
        if (this.wanderRadius > 0 && this.stateTime > 3 + Math.random() * 4) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * this.wanderRadius;
          this.wanderTarget = new THREE.Vector3(this.home.x + Math.cos(a) * r, 0, this.home.z + Math.sin(a) * r);
          this.setState('wander');
        }
        // NPCs glance at a nearby player
        if (this.kind === 'npc' && player.pos.distanceTo(this.pos) < 4 && player.cellId === this.cell) this.faceToward(player.pos, dt * 3);
        break;
      }
      case 'wander': {
        if (!this.wanderTarget) { this.setState('idle'); break; }
        if (this.ally) {
          const seen = this.hasLineTo(player);
          this.wanderTarget.copy(seen ? player.pos : G.actors.trailTo(this) ?? player.pos);
          const dp = this.pos.distanceTo(player.pos);
          if (dp < 3 && seen) { this.setState('idle'); break; }
          desired = this.wanderTarget; speed = dp > 7 ? baseSpeed : baseSpeed * 0.6;
          break;
        }
        const d = Math.hypot(this.wanderTarget.x - this.pos.x, this.wanderTarget.z - this.pos.z);
        if (d < 0.6 || this.stateTime > 12) { this.setState('idle'); break; }
        desired = this.wanderTarget; speed = walk;
        break;
      }
      case 'chase': {
        if (!t) { this.setState('idle'); break; }
        const d = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
        if (!this.fled && this.creature?.flees && this.health / this.maxHealth < this.creature.flees) { this.fled = true; this.setState('flee'); break; }
        const ranged = this.creature?.ranged;
        if (ranged && this.rangedCooldown <= 0 && d > this.attackRange() * 1.6 && d < ranged.range && this.hasLineTo(t)) { this.setState('cast'); break; }
        const reach = this.attackRange() + t.radius * 0.5;
        const move = this.attackCooldown <= 0 && Math.abs(t.pos.y - this.pos.y) < 2.5 && this.mayPress(t) ? this.pickAttack(d) : null;
        if (move && (d <= reach || this.hasLineTo(t))) { this.attack = move; this.followed = false; this.setState('windup'); break; }
        if (ranged && this.maxHealthBase < 150 && d < ranged.range * 0.3 && d > reach && this.attackCooldown > 0) {
          // archers and casters give ground
          desired = this.pos.clone().multiplyScalar(2).sub(t.pos); speed = baseSpeed * 0.7; faceTarget = true;
        } else if (d > reach + (this.attackCooldown > 0 ? 1 : 0)) { desired = t.pos; speed = baseSpeed; }
        else if (this.attackCooldown > 0.25 && !this.ally && this.creature?.model !== 'golem') {
          // circle while waiting for an opening
          const dx = (t.pos.x - this.pos.x) / (d || 1), dz = (t.pos.z - this.pos.z) / (d || 1), out = d < reach * 0.8 ? -0.6 : 0;
          desired = new THREE.Vector3(this.pos.x - dz * this.circleDir + dx * out, 0, this.pos.z + dx * this.circleDir + dz * out);
          speed = baseSpeed * 0.35; faceTarget = true;
        } else this.faceToward(t.pos, dt * 8);
        break;
      }
      case 'cast': {
        if (!t) { this.setState('idle'); break; }
        this.faceToward(t.pos, dt * 10);
        if (this.stateTime > 0.55) {
          const r = this.creature!.ranged!;
          const from = this.pos.clone().setY(this.pos.y + this.height * 0.75 + (this.crig?.hover ?? 0));
          const to = t.pos.clone().setY(t.pos.y + t.height * 0.6);
          if (t.isPlayer) { const lead = from.distanceTo(to) / (r.spell === 'arrow' ? 30 : 22) * 0.6; to.x += player.vel.x * lead; to.z += player.vel.z * lead; }
          if (r.spell === 'arrow') G.combat.fireArrow(this, from, to.sub(from).normalize(), this.meleeDamage(), 30);
          else G.combat.castProjectile(this, SPELL_BY_ID[r.spell], from, to.sub(from).normalize());
          this.rangedCooldown = r.cooldown * randRange(0.8, 1.3);
          this.setState('chase');
        }
        break;
      }
      case 'windup': {
        const atk = this.attack;
        if (!t || !atk) { this.setState('idle'); break; }
        this.faceToward(t.pos, dt * 6);
        const d = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
        // keep pressing forward, so that stepping back is not a defence by itself
        if (d > this.attackRange() * 0.8 && !atk.lunge) { desired = t.pos; speed = baseSpeed * 0.7; }
        if (this.stateTime >= this.windupTime()) { this.struck = false; this.setState('strike'); audio.play('swing', 0.35, 0.8); }
        break;
      }
      case 'strike': {
        const atk = this.attack;
        if (!t || !atk) { this.setState('idle'); break; }
        const d = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
        if (atk.lunge && d > this.radius + t.radius + 0.2) {
          this.speedNow = atk.lunge / STRIKE_TIME;
          this.move(-Math.sin(this.yaw) * this.speedNow * dt, -Math.cos(this.yaw) * this.speedNow * dt);
        }
        const near = d <= this.attackRange() + (atk.reach ?? 0) + t.radius && Math.abs(t.pos.y - this.pos.y) < 2.5;
        if (!this.struck && near && (atk.aoe || this.facingDot(t.pos) > (atk.arc ?? 0.4))) {
          this.struck = true;
          G.combat.actorMelee(this, t, this.meleeDamage() * atk.damage);
          if (atk.aoe) G.particles.burst(this.pos.clone().setY(this.pos.y + 0.2), 0xb0a090, 14, 4, 0.6);
        }
        if (this.stateTime >= STRIKE_TIME) {
          if (!this.followed && atk.follow && Math.random() < atk.follow) { this.followed = true; this.setState('windup'); this.stateTime = this.windupTime() * 0.4; break; }
          this.attackCooldown = (this.creature?.cooldown ?? 1.4) * randRange(0.85, 1.25);
          if (Math.random() < 0.4) this.circleDir *= -1;
          this.setState('recover');
        }
        break;
      }
      case 'recover': {
        if (this.stateTime > (this.attack?.recover ?? 0.45)) this.setState('chase');
        break;
      }
      case 'stagger': {
        if (this.stateTime > STAGGER_TIME) { this.attackCooldown = Math.max(this.attackCooldown, 0.3); this.setState(this.target ? 'chase' : 'idle'); }
        break;
      }
      case 'flee': {
        if (!t) { this.setState('idle'); break; }
        const away = this.pos.clone().multiplyScalar(2).sub(t.pos);
        desired = away; speed = baseSpeed * 0.95;
        if (this.stateTime > 4) { this.setState('chase'); }
        break;
      }
    }

    // movement
    if (desired) {
      let dx = desired.x - this.pos.x, dz = desired.z - this.pos.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      if (this.sidestep > 0) {
        this.sidestep -= dt;
        const sx = -dz * this.sidestepDir, sz = dx * this.sidestepDir;
        dx = dx * 0.3 + sx; dz = dz * 0.3 + sz;
        const l2 = Math.hypot(dx, dz) || 1; dx /= l2; dz /= l2;
      }
      const targetYaw = faceTarget && t ? Math.atan2(-(t.pos.x - this.pos.x), -(t.pos.z - this.pos.z)) : Math.atan2(-dx, -dz);
      this.yaw += wrapAngle(targetYaw - this.yaw) * Math.min(1, dt * 8);
      this.speedNow = speed;
      this.move(dx * speed * dt, dz * speed * dt);
      // stuck detection
      const moved = Math.hypot(this.pos.x - this.lastPos.x, this.pos.z - this.lastPos.z);
      if (moved < speed * dt * 0.3) { this.stuck += dt; if (this.stuck > 0.6) { this.sidestep = 0.9; this.sidestepDir = Math.random() < 0.5 ? -1 : 1; this.stuck = 0; } }
      else this.stuck = Math.max(0, this.stuck - dt);
    } else if (this.state !== 'strike') this.speedNow = 0;
    this.lastPos.copy(this.pos);
    // gravity / ground
    const cell = G.world.getCell(this.cell);
    const ground = cell.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.5);
    if (this.pos.y > ground + 0.05) { this.vy -= 20 * dt; this.pos.y = Math.max(ground, this.pos.y + this.vy * dt); }
    else { this.pos.y = ground; this.vy = 0; }
    this.animate(dt, this.speedNow);
    this.syncModel();
  }

  private windupTime() { return (this.creature?.windup ?? 0.55) * (this.attack?.windup ?? 1) * (this.chill > 0 ? 1.3 : 1); }

  /** Awareness builds while the player is in sight and range, faster up close, and fades otherwise. */
  private notice(dt: number, d: number, range: number) {
    if (this.target) { this.awareness = 1; return; }
    const sees = d < range && (d < 4 || this.hasLineTo(G.player));
    this.awareness = clamp(this.awareness + (sees ? dt * (0.8 + 4 * (1 - d / range)) : -dt * 0.3), 0, 1);
  }

  /** Its own kind nearby come too. */
  private callPack() {
    if (!this.creature || this.phantom) return;
    for (const a of G.actors.active) if (a !== this && !a.dead && a.creature === this.creature && !a.target && a.pos.distanceTo(this.pos) < 12) a.alerted = 5;
  }

  private move(dx: number, dz: number) {
    const cell = G.world.getCell(this.cell);
    let nx = this.pos.x + dx, nz = this.pos.z + dz;
    // avoid deep water (most creatures can't swim)
    if (!cell.interior && G.world.terrain.heightAt(nx, nz) < -0.8 && this.crig?.hover === 0 && this.creature?.model !== 'leech' && this.creature?.model !== 'crawler') return;
    [nx, nz] = cell.collision.resolve(nx, nz, this.radius, this.pos.y, this.height);
    // separation from other actors and the player
    for (const o of G.actors.inCell(this.cell)) {
      if (o === this || o.dead) continue;
      const ox = nx - o.pos.x, oz = nz - o.pos.z, d = Math.hypot(ox, oz), min = this.radius + o.radius;
      if (d < min && d > 1e-4) { nx = o.pos.x + (ox / d) * min; nz = o.pos.z + (oz / d) * min; }
    }
    const p = G.player;
    if (p.cellId === this.cell) {
      const ox = nx - p.pos.x, oz = nz - p.pos.z, d = Math.hypot(ox, oz), min = this.radius + p.radius;
      if (d < min && d > 1e-4) { nx = p.pos.x + (ox / d) * min; nz = p.pos.z + (oz / d) * min; }
    }
    this.pos.x = nx; this.pos.z = nz;
  }

  hasLineTo(t: Combatant) {
    const cell = G.world.getCell(this.cell);
    return !cell.collision.lineBlocked(this.pos.x, this.pos.z, t.pos.x, t.pos.z, this.pos.y + 1.2);
  }

  faceToward(p: THREE.Vector3, rate: number) {
    const target = Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z));
    this.yaw += wrapAngle(target - this.yaw) * Math.min(1, rate);
  }

  facingDot(p: THREE.Vector3) {
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z, l = Math.hypot(dx, dz) || 1;
    return (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / l;
  }

  private animate(dt: number, speed: number) {
    this.anim += dt * (2 + speed * 2.2);
    const swing = Math.sin(this.anim) * clamp(speed / 3, 0, 1);
    const wind = this.state === 'windup' ? clamp(this.stateTime / this.windupTime(), 0, 1) : 0;
    const strike = this.state === 'strike' ? 1 : this.state === 'recover' ? clamp(1 - this.stateTime / 0.3, 0, 1) : 0;
    const cast = this.state === 'cast' ? clamp(this.stateTime / 0.55, 0, 1) : 0;
    const reel = this.state === 'stagger' ? Math.sin(clamp(this.stateTime / STAGGER_TIME, 0, 1) * Math.PI) : 0;
    const h = this.hrig ?? this.crig?.humanoid;
    if (h) {
      h.body.rotation.x = -reel * 0.35;
      h.leftLeg.rotation.x = swing * 0.7; h.rightLeg.rotation.x = -swing * 0.7;
      h.leftArm.rotation.x = -swing * 0.5 - cast * 1.4;
      h.rightArm.rotation.x = swing * 0.5 - wind * 2.6 + strike * 1.2 - cast * 0.6;
      h.body.position.y = Math.abs(Math.sin(this.anim)) * 0.04 * clamp(speed / 3, 0, 1);
      bendJoints(h);
      if (this.state === 'talk') h.head.rotation.x = Math.sin(this.anim * 0.7) * 0.05;
      return;
    }
    const r = this.crig!;
    r.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.anim + i * 1.7) * 0.6 * clamp(speed / 2, 0.1, 1); });
    r.arms.forEach((a, i) => { a.rotation.x = -wind * 1.8 + strike * 0.9 + (r.legs.length ? 0 : Math.sin(this.anim + i) * 0.3); });
    r.wings.forEach((w, i) => { w.rotation.z = Math.sin(this.anim * 3 + (i ? Math.PI : 0)) * 0.7 * (i ? 1 : -1); });
    if (r.hover > 0) r.body.position.y = Math.sin(this.anim * 0.8) * 0.15;
    if (r.head) r.head.rotation.x = -wind * 0.4 + strike * 0.3;
    r.body.rotation.x = -wind * 0.15 + strike * 0.2 - reel * 0.4;
  }

  protected override onInstant(id: EffectId, mag: number, caster: Combatant | null) {
    if (id === 'calm' && this.level <= mag) { this.calmTimer = 20; this.target = null; this.setState('idle'); }
    if (id === 'frenzy' && this.level <= mag) { this.frenzyTimer = 15; this.target = null; }
    void caster;
  }
  protected override onEffectAdded(id: EffectId, mag: number, dur: number, caster: Combatant | null) {
    if (id === 'calm' && this.level <= mag) { this.calmTimer = dur; this.target = null; this.hostile = this.creature?.aggression === 'hostile' ? this.hostile : false; this.setState('idle'); }
    else if (id === 'frenzy' && this.level <= mag) { this.frenzyTimer = dur; this.target = null; this.setState('chase'); }
    else if (caster?.isPlayer && (id === 'calm' || id === 'frenzy')) G.ui.message(`${this.name} resists.`);
  }
}

export function creatureDef(id: string) { return CREATURE_BY_ID[id]; }
