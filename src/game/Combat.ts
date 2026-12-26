/** Melee resolution, projectiles (arrows & spell bolts) and hit particles. */
import * as THREE from 'three';
import { M, part, merge, solid, TAU } from '../world/Mesh';
import type { ItemDef, PhysicalType, SkillId, SpellDef } from '../data/types';
import { EFFECT_BY_ID } from '../data/magic';
import { G } from './ctx';
import type { Combatant } from './Combatant';
import type { Actor } from './Actor';
import { audio } from '../engine/Audio';
import { itemDef } from './State';
import { clamp, randRange } from '../engine/math';

interface Projectile {
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  gravity: number;
  owner: Combatant;
  life: number;
  spell?: SpellDef;
  damage?: number;
  scale?: number;         // how strongly the spell was cast
  pierce?: boolean;       // carries on through the first body
  passed?: Combatant;     // the body it already went through
  ammo?: string;
  light?: THREE.PointLight;
  color: number;
  cell: string;
}

interface Particle { pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number; color: THREE.Color }

/** Blades slash, daggers and spears pierce, blunt weapons (and fists) crush. */
export function weaponType(w: ItemDef | null): PhysicalType {
  const wd = w?.weapon;
  if (!wd) return 'crush';
  return wd.type ?? (wd.class === 'blunt' ? 'crush' : wd.class === 'blade' && wd.model !== 'dagger' ? 'slash' : 'pierce');
}

/** A soft-edged drop of ink. */
function blotTexture(): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const c = cv.getContext('2d')!, g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#fff'); g.addColorStop(0.6, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(cv);
}

let arrowGeo: THREE.BufferGeometry | null = null;
/** Shaft, head and three feathers, flying along z. */
function arrowMesh(): THREE.Mesh {
  arrowGeo ??= merge([
    part(new THREE.CylinderGeometry(0.011, 0.011, 0.68, 6), 0x9a7a50, M(0, 0, 0, Math.PI / 2, 0, 0), 0, 1, 'wood'),
    part(new THREE.ConeGeometry(0.03, 0.1, 4), 0x9a9a98, M(0, 0, 0.38, Math.PI / 2, 0, 0), 0, 1, 'metal'),
    ...[0, 1, 2].map((i) => { const a = (i / 3) * TAU; return part(new THREE.BoxGeometry(0.006, 0.05, 0.15), 0xe0d2b0, M(-Math.sin(a) * 0.03, Math.cos(a) * 0.03, -0.27, 0, 0, a), 0, 1, 'cloth'); }),
  ]);
  return solid(arrowGeo);
}

export class Particles {
  private max = 600;
  private geo = new THREE.BufferGeometry();
  private positions = new Float32Array(this.max * 3);
  private colors = new Float32Array(this.max * 3);
  private list: Particle[] = [];
  points: THREE.Points;
  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.points = new THREE.Points(this.geo, new THREE.PointsMaterial({ size: 0.11, map: blotTexture(), vertexColors: true, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false;
  }
  burst(pos: THREE.Vector3, color: number, count = 10, speed = 3, up = 1.5) {
    for (let i = 0; i < count; i++) {
      if (this.list.length >= this.max) this.list.shift();
      const v = new THREE.Vector3(randRange(-1, 1), randRange(0, 1) * up, randRange(-1, 1)).normalize().multiplyScalar(speed * randRange(0.3, 1));
      const life = randRange(0.3, 0.8);
      this.list.push({ pos: pos.clone(), vel: v, life, max: life, color: new THREE.Color(color) });
    }
  }
  clear() { this.list = []; }
  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      p.vel.y -= 6 * dt;
      p.pos.addScaledVector(p.vel, dt);
    }
    for (let i = 0; i < this.max; i++) {
      const p = this.list[i];
      if (p) {
        this.positions[i * 3] = p.pos.x; this.positions[i * 3 + 1] = p.pos.y; this.positions[i * 3 + 2] = p.pos.z;
        const f = p.life / p.max;
        this.colors[i * 3] = p.color.r * f; this.colors[i * 3 + 1] = p.color.g * f; this.colors[i * 3 + 2] = p.color.b * f;
      } else { this.positions[i * 3 + 1] = -9999; }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

export class Combat {
  projectiles: Projectile[] = [];
  group = new THREE.Group();

  clear() { for (const p of this.projectiles) this.group.remove(p.mesh); this.projectiles = []; }

  /**
   * Weigh an attack against the target's evasion. A blow that connects always does something: at worst it
   * glances for 40%, at best it is a critical for double.
   */
  private roll(attack: number, target: Combatant, crit: number): { mult: number; glance: boolean; crit: boolean } {
    if (Math.random() * 100 < clamp(35 - (attack - target.evasion()) * 0.8, 3, 70)) return { mult: 0.4, glance: true, crit: false };
    const c = Math.random() * 100 < crit;
    return { mult: c ? 2 : 1, glance: false, crit: c };
  }

  /** Player melee strike at the swing's hit frame. */
  playerMeleeHit(charge: number) {
    const p = G.player;
    const w = p.weaponDef();
    const wd = w?.weapon && w.weapon.class !== 'bow' ? w.weapon : null;
    const cls = (wd?.class ?? 'blunt') as SkillId;
    const full = charge > 0.85;
    const reach = (wd?.reach ?? 1.6) + (cls === 'spear' && p.has('longReach') ? 0.5 : 0);
    const dir = G.lookDir();
    const most = cls === 'blade' && p.has('wideCuts') ? 3 : cls === 'spear' && p.has('skewer') ? 2 : 1;
    const struck = this.inFront(reach).slice(0, most);
    if (!struck.length) return;
    const running = p.runningStart && p.has('runningBlow');
    let poise = (4 + (w?.weight ?? 2) * 0.6) * (0.6 + charge);
    if (cls === 'blunt') poise *= 1.4 * (p.has('bonebreaker') ? 1.5 : 1);

    struck.forEach((a, i) => {
      const base = wd ? randRange(wd.damage[0], wd.damage[1]) : randRange(1, 3);
      let dmg = base * (0.55 + 0.6 * charge) * (0.6 + p.skill(cls) / 100) * (0.8 + p.attr('strength') / 200) * (0.6 + 0.4 * p.stamina / p.maxStamina);
      if (i) dmg *= 0.6;
      if (running) dmg *= 1.4;
      let hit = { mult: 1, glance: false, crit: false };
      if (p.sneaking && a.target !== p) { dmg *= (wd?.model === 'dagger' ? 3 : 2) * (p.has('openThroat') ? 1.5 : 1); G.ui.message('Sneak attack!'); p.exercise('sneak', 1.5); }
      else hit = this.roll(p.attackRating(cls), a, p.critChance(cls));
      dmg *= hit.mult;
      if (a.state === 'stagger') dmg *= 1.3;
      const dealt = a.takeDamage(dmg, 'physical', p, { type: weaponType(w), armorScale: cls === 'blunt' && p.has('crush') ? 0.5 : 1, resistScale: this.enchanted(w) ? 0.5 : 1 });
      a.takePoise(poise * hit.mult * (a.state === 'windup' && cls === 'spear' && p.has('keepAtBay') ? 2 : 1));
      if (full && cls === 'blade' && p.has('openVein') && !hit.glance) a.applyEffect({ effect: 'poison', magnitude: 3, duration: 6, range: 'touch' }, 'bleeding', p);
      if (i === 0) this.weaponEffects(w, a);
      if (full && !a.dead) a.push(dir.x, dir.z, 0.5);
      if (i === 0) G.ui.showHit(a, dealt, hit.crit ? 'crit' : hit.glance ? 'glance' : 'hit');
    });
    if (full && cls === 'blunt' && p.has('quake')) for (const a of G.actors.active) if (!a.dead && !a.ally && a.hostile && !struck.includes(a) && a.pos.distanceTo(struck[0].pos) < 3) a.takePoise(poise * 0.7);
    audio.play(struck[0].creature?.model === 'golem' ? 'hit' : 'hitFlesh', 0.8);
    p.exercise(cls, 1);
    p.inCombatTimer = Math.max(p.inCombatTimer, 6);
  }

  /** Enchanted, or coated for the moment: such weapons bite things that shrug off plain steel. */
  private enchanted(w: ItemDef | null) { return !!G.player.ps.coating || !!w?.effects?.length; }

  /** On-strike enchantments, and one hit's worth of whatever the weapon is coated with. */
  private weaponEffects(w: ItemDef | null, a: Combatant) {
    const p = G.player, coat = p.ps.coating;
    const harmful = w?.effects?.filter((e) => EFFECT_BY_ID[e.effect].harmful) ?? [];
    if (harmful.length) a.applyEffects(harmful, w!.id, p);
    if (!coat) return;
    a.applyEffects(coat.effects, 'coating', p);
    if (--coat.hits <= 0) { p.ps.coating = null; G.ui.message(`The ${coat.name} on your weapon is spent.`); }
  }

  /** Living, non-allied actors within reach in front of the player, nearest first. */
  private inFront(reach: number): Actor[] {
    const dir = G.lookDir(), eye = G.camera.position, flat = Math.hypot(dir.x, dir.z) || 1;
    const found: { a: Actor; d: number }[] = [];
    for (const a of G.actors.active) {
      if (a.dead || a.ally) continue;
      const x = a.pos.x - eye.x, z = a.pos.z - eye.z, d = Math.hypot(x, z);
      if (d > reach + a.radius + 0.4) continue;
      if (Math.abs(a.pos.y + (a.crig?.hover ?? 0) + 0.9 - eye.y) > 2.2) continue;
      if (d > 0.8 && (x * dir.x + z * dir.z) / (d * flat) < 0.55) continue;
      found.push({ a, d });
    }
    return found.sort((m, n) => m.d - n.d).map((f) => f.a);
  }

  /** What gets through the player's shield or raised guard: 1 = everything. */
  private guard(from: THREE.Vector3, dmg: number, ranged: boolean): number {
    const p = G.player;
    const shield = p.ps.equipped.shield ? itemDef(p.ps.equipped.shield, G.state)?.shield : null;
    if (G.playerFacing(from) < 0.35 || (ranged && !shield)) return 1;
    const raised = p.blocking;
    if (!raised && Math.random() * 100 >= p.shieldChance()) return 1;
    let stops = Math.min(0.92, (shield ? 0.45 + shield.rating * 0.012 : 0.25) + p.skill('block') * 0.003);
    const cost = (3 + dmg * 0.6) * (1 - p.skill('block') * 0.005) * (raised && p.has('shieldWall') ? 0.6 : 1);
    if (p.stamina < cost) stops *= 0.4; // too tired to hold it
    p.spendStamina(cost);
    p.exercise('block', 1);
    audio.play('block');
    G.particles.burst(G.camera.position.clone().add(G.lookDir().multiplyScalar(0.8)), 0xffe0a0, 8, 2);
    return ranged && p.has('turnAside') ? 0 : 1 - stops;
  }

  /** An actor's melee strike lands on its target. */
  actorMelee(a: Actor, t: Combatant, dmg: number) {
    const p = G.player;
    const hit = this.roll(a.attackRating('blade'), t, 4);
    dmg *= hit.crit ? 1.5 : hit.mult;
    if (t !== p) { t.takeDamage(dmg, 'physical', a); audio.play('hitFlesh', 0.4); return; }
    if (a.phantom) { p.changeLucidity(-4); return; }
    if (hit.glance) { audio.play('swing', 0.4, 1.4); if (p.armorClass() === 'light' && p.has('slipAway')) p.restoreStamina(10); }
    const through = this.guard(a.pos, dmg, false);
    dmg *= through;
    p.takeDamage(dmg, 'physical', a);
    audio.play('hit', hit.glance ? 0.3 : 0.6);
    if (a.creature?.dream) p.changeLucidity(-(2 + a.level * 0.2) * through * Math.min(1, hit.mult)); // a turned blow disturbs the mind less too
  }

  fireArrow(owner: Combatant, from: THREE.Vector3, dir: THREE.Vector3, damage: number, speed: number, ammo?: string, pierce = false) {
    const mesh = arrowMesh();
    mesh.position.copy(from);
    this.group.add(mesh);
    this.projectiles.push({ mesh, pos: from.clone(), vel: dir.clone().multiplyScalar(speed), gravity: 6, owner, life: 4, damage, ammo, pierce, color: 0xc8b8a0, cell: owner.isPlayer ? G.player.cellId : owner.cell });
    if (!owner.isPlayer) audio.play('bow', 0.4);
  }

  castProjectile(owner: Combatant, spell: SpellDef, from: THREE.Vector3, dir: THREE.Vector3, scale = 1) {
    const eff = spell.effects.find((e) => e.range === 'target') ?? spell.effects[0];
    const color = eff ? EFFECT_BY_ID[eff.effect].color : 0xffffff;
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3) }));
    mesh.position.copy(from);
    const light = new THREE.PointLight(color, 10, 9, 1.3);
    mesh.add(light);
    this.group.add(mesh);
    this.projectiles.push({ mesh, pos: from.clone(), vel: dir.clone().multiplyScalar(22), gravity: 0, owner, life: 3, spell, scale, light, color, cell: owner.isPlayer ? G.player.cellId : owner.cell });
    audio.play('cast', 0.5, owner.isPlayer ? 1 : 0.7);
  }

  update(dt: number) {
    const cellId = G.player.cellId;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (!pr) continue;
      pr.life -= dt;
      if (pr.cell !== cellId) { this.removeAt(i); continue; }
      pr.vel.y -= pr.gravity * dt;
      const prev = pr.pos.clone();
      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);
      pr.mesh.lookAt(pr.pos.clone().add(pr.vel));
      if (pr.spell) { pr.mesh.rotation.z += dt * 10; if (Math.random() < 0.6) G.particles.burst(pr.pos, pr.color, 1, 0.5, 0.5); }
      // hit combatants
      let hit: Combatant | null = null;
      const targets: Combatant[] = [...G.actors.active.filter((a) => !a.dead), G.player];
      for (const t of targets) {
        if (t === pr.owner || t === pr.passed || t.dead) continue;
        const ownerFriendly = pr.owner.isPlayer || (pr.owner as Actor).ally;
        if (ownerFriendly && (t.isPlayer || (t as Actor).ally)) continue;
        const hover = (t as Actor).crig?.hover ?? 0;
        const c = t.pos.clone().setY(t.pos.y + hover + t.height * 0.5);
        const seg = new THREE.Line3(prev, pr.pos);
        const closest = new THREE.Vector3();
        seg.closestPointToPoint(c, true, closest);
        if (Math.abs(closest.y - c.y) < t.height * 0.6 && Math.hypot(closest.x - c.x, closest.z - c.z) < t.radius + 0.25) { hit = t; break; }
      }
      const cell = G.world.getCell(pr.cell);
      const ground = cell.groundHeight(pr.pos.x, pr.pos.z, pr.pos.y);
      const [cx, cz, blocked] = cell.collision.resolve(pr.pos.x, pr.pos.z, 0.05, pr.pos.y, 0.1);
      void cx; void cz;
      const hitWorld = pr.pos.y <= ground || blocked || (!cell.interior && pr.pos.y < 0 && pr.spell !== undefined) || (cell.interior && pr.pos.y > (cell.def?.height ?? 5));
      if (hit || hitWorld || pr.life <= 0) {
        this.impact(pr, hit);
        if (hit && pr.pierce && !hitWorld) { pr.pierce = false; pr.passed = hit; } else this.removeAt(i);
      }
    }
  }

  private impact(pr: Projectile, hit: Combatant | null) {
    if (pr.spell) {
      const area = Math.max(0, ...pr.spell.effects.map((e) => e.area ?? 0));
      G.particles.burst(pr.pos, pr.color, area > 0 ? 40 : 18, area > 0 ? 6 : 3.5);
      audio.play('spellHit', 0.6);
      const targetEffects = pr.spell.effects.filter((e) => e.range === 'target');
      const victims: Combatant[] = [];
      if (hit) victims.push(hit);
      const friendlyOwner = pr.owner.isPlayer || (pr.owner as Actor).ally;
      // the burst spares whoever cast it and those on the same side
      const spared = (t: Combatant) => t === pr.owner || friendlyOwner === (t.isPlayer || (t as Actor).ally);
      if (area > 0) for (const t of [...G.actors.active, G.player]) if (!t.dead && !victims.includes(t) && t.pos.distanceTo(pr.pos) < area + 1 && !spared(t)) victims.push(t);
      for (const v of victims) {
        const scale = (pr.scale ?? 1) * (v === G.player && v === hit ? this.guard(pr.pos.clone().sub(pr.vel), 12, true) : 1);
        for (const e of targetEffects) v.applyEffect(e, pr.spell.id, pr.owner, pr.owner.isPlayer ? G.magic.scaleFor(e, scale) : scale);
        if (pr.owner.isPlayer && v !== G.player) { G.ui.showTarget(v as Actor); if (targetEffects.some((e) => EFFECT_BY_ID[e.effect].harmful)) (v as Actor).provoke?.(pr.owner); }
      }
    } else if (pr.damage !== undefined) {
      if (hit) {
        const p = G.player, mine = pr.owner.isPlayer;
        const unaware = mine && p.sneaking && (hit as Actor).target !== p;
        const roll = unaware ? { mult: 2 * (p.has('openThroat') ? 1.5 : 1), glance: false, crit: false } : this.roll(pr.owner.attackRating('marksman'), hit, mine ? p.critChance('marksman') : 4);
        let dmg = pr.damage * roll.mult;
        if (hit === p) dmg *= this.guard(pr.pos.clone().sub(pr.vel), dmg, true);
        const dealt = hit.takeDamage(dmg, 'physical', pr.owner, { type: 'pierce', resistScale: mine && this.enchanted(p.weaponDef()) ? 0.5 : 1 });
        if (unaware) { G.ui.message('Sneak attack!'); p.exercise('sneak', 1.5); }
        if (mine) { this.weaponEffects(p.weaponDef(), hit); (hit as Actor).takePoise(6 * roll.mult); G.ui.showHit(hit as Actor, dealt, roll.crit ? 'crit' : roll.glance ? 'glance' : 'hit'); p.inCombatTimer = Math.max(p.inCombatTimer, 6); }
        audio.play('arrowHit', 0.7);
        if (pr.owner.isPlayer) { G.player.exercise('marksman', 1); }
        else if (hit.isPlayer) audio.play('hit', 0.5);
      } else {
        audio.play('arrowHit', 0.3);
        // arrows can be recovered sometimes
        if (pr.ammo && Math.random() < 0.4) G.dropItem(pr.ammo, 1, pr.pos.clone());
      }
    }
  }

  private removeAt(i: number) {
    const pr = this.projectiles[i];
    if (!pr) return; // its impact ended the fight and cleared the list
    this.group.remove(pr.mesh);
    if (pr.mesh instanceof THREE.Mesh && pr.spell) { pr.mesh.geometry.dispose(); }
    this.projectiles.splice(i, 1);
  }
}
