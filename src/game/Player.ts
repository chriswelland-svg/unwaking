/**
 * The player: first-person controller, vitals, inventory/equipment, use-based skill training,
 * lucidity, and constant effects from abilities and enchanted gear.
 */
import * as THREE from 'three';
import type { AttributeId, EffectId, EquipSlot, ItemDef, ResistKey, SkillId } from '../data/types';
import { Combatant, type DamageKind } from './Combatant';
import { G } from './ctx';
import { clamp, wrapAngle } from '../engine/math';
import { audio } from '../engine/Audio';
import type { Input } from '../engine/Input';
import { invAdd, invCount, invRemove, itemDef, spellDef, type PlayerState } from './State';
import { canLevel, maxMagickaOf, maxStaminaOf, omenDef, raiseSkill, xpNeeded } from './Stats';
import { SKILL_BY_ID } from '../data/character';
import { EFFECT_BY_ID } from '../data/magic';
import type { PerkId } from '../data/perks';
import type { Actor } from './Actor';

const GRAVITY = 19;
const EYE = 1.62;
const EYE_SNEAK = 1.15;
const JUMP_SPEED = 6; // clears a little under a metre
const COATING_HITS = 8;

export class Player extends Combatant {
  readonly isPlayer = true;
  ps!: PlayerState;
  cellId = 'exterior';
  vel = new THREE.Vector3();
  onGround = true;
  swimming = false;
  sneaking = false;
  autorun = false;
  alwaysRun = true;
  weaponDrawn = false;
  charge = 0;
  charging = false;
  swing = -1;            // time since swing start, -1 = none
  private swingCharge = 0;
  private swingHitDone = true;
  castAnim = -1;
  sprinting = false;
  private sprintGrace = 0;
  private staminaDelay = 0;
  private jumpBuffer = 0;
  private coyote = 0;
  private airJumped = false;
  private queued = 0;
  private stepTimer = 0;
  private fallStartY = 0;
  private airborne = false;
  eyeHeight = EYE;
  lastHitTime = 0;
  inCombatTimer = 0;
  private phantomTimer = 20;
  private lucidityWarn = 100;
  shake = 0;

  bind(ps: PlayerState) {
    this.ps = ps;
    this.name = ps.name;
    this.cellId = ps.cell;
    this.cell = ps.cell;
    this.pos.set(ps.pos[0], ps.pos[1], ps.pos[2]);
    this.yaw = ps.yaw;
    this.dead = false;
    this.swing = -1; this.charging = false; this.chill = 0; this.lastAttacker = null;
    this.effects = [];
    this.rebuildConstantEffects();
    this.recalcMax();
    this.health = ps.health; this.magicka = ps.magicka; this.stamina = ps.stamina;
    this.level = ps.level;
  }

  /** Copy runtime values back into the serialisable state. */
  writeBack() {
    const ps = this.ps;
    ps.health = this.health; ps.magicka = this.magicka; ps.stamina = this.stamina;
    ps.cell = this.cellId; ps.pos = [this.pos.x, this.pos.y, this.pos.z]; ps.yaw = this.yaw;
    ps.level = this.level;
  }

  attr(a: AttributeId) { return Math.max(0, this.ps.attributes[a] + this.effectMag('fortifyAttribute', a)); }
  skill(s: SkillId) { return Math.max(0, this.ps.skills[s] + this.effectMag('fortifySkill', undefined, s)); }

  has(perk: PerkId) { return this.ps.perks.includes(perk); }

  /** The kind of armour being worn, judged by the cuirass and otherwise by whatever is on. */
  armorClass(): 'heavy' | 'light' | 'none' {
    const worn = (['chest', 'legs', 'head', 'hands', 'feet'] as EquipSlot[]).map((s) => this.ps.equipped[s] && itemDef(this.ps.equipped[s]!, G.state)?.armor).filter((a) => !!a);
    return worn[0]?.weightClass ?? 'none';
  }
  attackRating(skill: SkillId) { return (this.skill(skill) + this.attr('agility') / 5 + this.attr('luck') / 10) * (0.75 + 0.25 * this.stamina / this.maxStamina); }
  evasion() {
    const cls = this.armorClass();
    let e = this.attr('agility') / 5 + this.attr('luck') / 10 + this.attr('speed') / 20;
    if (cls === 'none') e += this.skill('unarmored') * 0.5 + (this.has('openStance') ? 18 : 0);
    if (cls === 'light') e += this.skill('lightArmor') * 0.25 + (this.has('lightStep') ? 12 : 0);
    if (cls === 'heavy' && !this.has('conditioned')) e -= 12;
    return e - Math.min(1, this.carriedWeight() / this.capacity()) * 12;
  }
  /** Chance of a critical hit with a weapon skill, in percent. */
  critChance(skill: SkillId) {
    return 2 + this.attr('luck') / 10 + this.skill(skill) / 12 + (skill === 'blade' && this.has('duelist') ? 10 : 0) + (skill === 'marksman' && this.has('keenEye') ? 20 : 0);
  }
  /** Chance to catch a blow on a shield without raising it, in percent. */
  shieldChance() { return this.ps.equipped.shield ? 5 + this.skill('block') * 0.35 + this.attr('agility') * 0.05 + (this.has('readyShield') ? 15 : 0) : 0; }
  spendStamina(n: number) { this.stamina = Math.max(0, this.stamina - n); this.staminaDelay = 0.5; }
  /** Moving at a sprint, or only just out of one. */
  get runningStart() { return this.sprintGrace > 0; }

  override die(killer: Combatant | null) {
    const day = Math.floor(G.state.time / 24);
    if (!this.dead && this.has('lastBreath') && G.state.powersUsed.perk_last_breath !== day) {
      G.state.powersUsed.perk_last_breath = day;
      this.health = this.maxHealth * 0.25;
      this.effects = this.effects.filter((e) => e.remaining === Infinity || !EFFECT_BY_ID[e.effect].harmful);
      G.ui.message('You should have died. You did not.', 'dream');
      audio.play('pulse', 0.6);
      return;
    }
    super.die(killer);
  }

  recalcMax() {
    this.maxHealthBase = this.ps.healthBase;
    this.maxMagickaBase = maxMagickaOf(this.ps, this.attr('intellect'));
    this.maxStaminaBase = maxStaminaOf(this.attr('strength'), this.attr('willpower'), this.attr('agility'), this.attr('endurance'));
    this.health = Math.min(this.health, this.maxHealth);
    this.magicka = Math.min(this.magicka, this.maxMagicka);
    this.stamina = Math.min(this.stamina, this.maxStamina);
  }

  // ───────────────────────── inventory ─────────────────────────
  count(item: string) { return item === 'gold' ? this.ps.gold : invCount(this.ps.inventory, item); }
  addItem(item: string, count = 1, silent = false) {
    if (count <= 0) return;
    if (item === 'gold') { this.ps.gold += count; if (!silent) { G.ui.message(`${count} tooth-coin${count > 1 ? 's' : ''} added.`); audio.play('gold'); } return; }
    invAdd(this.ps.inventory, item, count);
    const d = itemDef(item, G.state);
    if (!silent) { G.ui.message(`${d?.name ?? item}${count > 1 ? ` (${count})` : ''} added to your pack.`); audio.play('pickup'); }
    G.quests.fire('pickup', item);
  }
  removeItem(item: string, count = 1): number {
    if (item === 'gold') { const n = Math.min(count, this.ps.gold); this.ps.gold -= n; return n; }
    const n = invRemove(this.ps.inventory, item, count);
    if (this.count(item) === 0) for (const [slot, id] of Object.entries(this.ps.equipped)) if (id === item) this.unequip(slot as EquipSlot);
    return n;
  }
  carriedWeight() {
    let w = 0;
    for (const e of this.ps.inventory) w += (itemDef(e.item, G.state)?.weight ?? 0) * e.count;
    if (this.has('wornIn')) for (const id of Object.values(this.ps.equipped)) { const d = id && itemDef(id, G.state); if (d && d.armor?.weightClass === 'heavy') w -= d.weight / 2; }
    return Math.max(0, w - this.effectMag('feather') + this.effectMag('burden'));
  }
  capacity() { return this.attr('strength') * 5; }
  isEquipped(item: string) { return Object.values(this.ps.equipped).includes(item); }

  slotOf(d: ItemDef): EquipSlot | null {
    if (d.weapon) return 'weapon';
    if (d.shield) return 'shield';
    if (d.armor) return d.armor.slot;
    if (d.clothing) return d.clothing.slot;
    if (d.ammo) return 'ammo';
    return null;
  }

  equip(item: string) {
    const d = itemDef(item, G.state);
    if (!d) return;
    const slot = this.slotOf(d);
    if (!slot) return;
    if (slot === 'weapon' && d.weapon?.twoHanded) this.unequip('shield');
    if (slot === 'shield') { const w = this.ps.equipped.weapon ? itemDef(this.ps.equipped.weapon, G.state) : undefined; if (w?.weapon?.twoHanded) this.unequip('weapon'); }
    // armour and clothing share body slots: equipping armour replaces clothing in that slot
    if (slot === 'weapon' && this.ps.equipped.weapon !== item) this.ps.coating = null;
    this.ps.equipped[slot] = item;
    if (slot === 'weapon') { this.weaponDrawn = true; G.viewModel.rebuild(); }
    if (slot === 'shield') G.viewModel.rebuild();
    if (slot === 'weapon' && d.weapon?.class === 'bow' && !this.ps.equipped.ammo) {
      const arrow = this.ps.inventory.find((e) => itemDef(e.item, G.state)?.ammo);
      if (arrow) this.ps.equipped.ammo = arrow.item;
    }
    audio.play('ui');
    this.rebuildConstantEffects();
  }
  unequip(slot: EquipSlot) {
    if (!this.ps.equipped[slot]) return;
    delete this.ps.equipped[slot];
    if (slot === 'weapon' || slot === 'shield') G.viewModel.rebuild();
    this.rebuildConstantEffects();
  }
  weaponDef(): ItemDef | null { const id = this.ps.equipped.weapon; return id ? itemDef(id, G.state) ?? null : null; }

  /** Use/consume/equip an inventory item. */
  use(item: string) {
    const d = itemDef(item, G.state);
    if (!d) return;
    if (d.type === 'potion' && d.effects?.length && d.effects.every((e) => EFFECT_BY_ID[e.effect].harmful)) { this.coatWeapon(d); return; }
    if (d.type === 'potion' || d.type === 'food') {
      this.removeItem(item, 1);
      const strong = d.type === 'potion' && this.has('strongBrew');
      for (const e of d.effects ?? []) this.applyEffect(e, item, this, strong && e.effect.startsWith('restore') ? 1.25 : 1);
      audio.play(d.type === 'potion' ? 'drink' : 'eat');
      G.ui.message(`You ${d.type === 'potion' ? 'drink' : 'eat'} the ${d.name}.`);
      return;
    }
    if (d.type === 'ingredient') {
      this.removeItem(item, 1);
      const first = d.ingredientEffects![0];
      this.applyEffect({ effect: first, magnitude: 6 + this.skill('alchemy') / 10, duration: first === 'restoreHealth' || first.startsWith('restore') ? 0 : 15, range: 'self', attribute: d.ingredientAttribute }, item, this);
      this.exercise('alchemy', 0.3);
      audio.play('eat');
      G.ui.message(`You eat the ${d.name}.`);
      return;
    }
    if (d.type === 'book') { G.ui.openBook(item); return; }
    if (d.tool === 'mortar') { G.ui.open('alchemy'); return; }
    if (this.slotOf(d)) { if (this.isEquipped(item)) this.unequip(this.slotOf(d)!); else this.equip(item); return; }
    // misc items (relics, keys, letters): scripts decide what using them does
    G.quests.fire('use', item);
  }

  /** Poisons go on the weapon (or the arrows), not down the throat. */
  private coatWeapon(d: ItemDef) {
    const w = this.weaponDef();
    if (!w) { G.ui.message('You need a weapon in hand to coat.'); return; }
    this.removeItem(d.id, 1);
    const hits = COATING_HITS * (this.has('lingeringVenom') ? 2 : 1);
    this.ps.coating = { name: d.name, hits, effects: d.effects!.map((e) => ({ ...e, magnitude: Math.min(e.magnitude, 12), duration: Math.min(e.duration, 6), range: 'touch' })) };
    this.exercise('alchemy', 0.5);
    audio.play('drink', 0.5, 0.7);
    G.ui.message(`You coat your ${w.name} with ${d.name} (${hits} hits).`);
  }

  /** Constant effects from origin/omen abilities and enchanted equipment. */
  rebuildConstantEffects() {
    this.effects = this.effects.filter((e) => e.remaining !== Infinity);
    for (const sid of this.ps.spells) {
      const s = spellDef(sid, G.state);
      if (s?.kind === 'ability') for (const e of s.effects) this.effects.push({ effect: e.effect, magnitude: e.magnitude, remaining: Infinity, total: Infinity, source: sid, attribute: e.attribute, skill: e.skill });
    }
    for (const id of Object.values(this.ps.equipped)) {
      const d = id && itemDef(id, G.state);
      if (d && d.type !== 'potion' && d.type !== 'food' && d.effects) for (const e of d.effects.filter((x) => !EFFECT_BY_ID[x.effect].harmful)) this.effects.push({ effect: e.effect, magnitude: e.magnitude, remaining: Infinity, total: Infinity, source: id!, attribute: e.attribute, skill: e.skill });
    }
    if (this.ps) this.recalcMax();
  }

  armorRating() {
    let ar = 0, empty = 0;
    for (const slot of ['head', 'chest', 'legs', 'hands', 'feet'] as EquipSlot[]) {
      const id = this.ps.equipped[slot];
      const d = id ? itemDef(id, G.state) : null;
      if (d?.armor) { const sk = d.armor.weightClass === 'heavy' ? 'heavyArmor' : 'lightArmor'; ar += d.armor.rating * (0.45 + this.skill(sk) / 70) * (sk === 'lightArmor' && this.has('secondSkin') ? 1.3 : 1); }
      else empty++;
    }
    const sh = this.ps.equipped.shield ? itemDef(this.ps.equipped.shield, G.state) : null;
    if (sh?.shield) ar += sh.shield.rating * 0.3;
    ar += this.skill('unarmored') * 0.06 * empty;
    return ar;
  }

  override resist(kind: ResistKey | DamageKind) {
    const mind = this.attr('willpower') / 500;
    switch (kind) {
      case 'fire': return Math.min(0.85, mind + this.effectMag('resistFire') / 100);
      case 'frost': return Math.min(0.85, mind + this.effectMag('resistFrost') / 100);
      case 'shock': return Math.min(0.85, mind + this.effectMag('resistShock') / 100);
      case 'poison': return Math.min(0.85, this.attr('endurance') / 500 + this.effectMag('resistPoison') / 100);
      case 'physical': return this.armorClass() === 'heavy' && this.has('immovable') ? 0.15 : 0;
      default: return 0;
    }
  }

  // ───────────────────────── skills ─────────────────────────
  exercise(s: SkillId, amount = 1) {
    const ps = this.ps;
    if (ps.skills[s] >= 100) return;
    ps.skillXp[s] += amount;
    if (ps.skillXp[s] >= xpNeeded(ps, s)) {
      const levelReady = raiseSkill(ps, s);
      audio.play('skillup');
      G.ui.message(`Your ${SKILL_BY_ID[s].name} skill increased to ${ps.skills[s]}.`, 'skill');
      if (levelReady) G.ui.message('You should rest and meditate on what you have learned.', 'level');
      this.recalcMax();
    }
  }
  levelReady() { return canLevel(this.ps); }

  // ───────────────────────── damage hooks ─────────────────────────
  protected override onDamaged(amount: number, kind: DamageKind, source: Combatant | null) {
    if (kind === 'lucidity') { this.changeLucidity(-amount); return; }
    this.inCombatTimer = 6;
    this.shake = Math.min(1, this.shake + amount / 25);
    G.ui.flashDamage();
    G.rumble(0.25 + amount / 30, 0.4, 160);
    if (amount > 1) audio.play('hurt', 0.7);
    if (source && (source as Actor).creature?.dream) this.changeLucidity(-amount * 0.25);
    // armour training
    if (kind === 'physical') {
      const slots = (['head', 'chest', 'legs', 'hands', 'feet'] as EquipSlot[]).filter((s) => this.ps.equipped[s] && itemDef(this.ps.equipped[s]!, G.state)?.armor);
      if (slots.length) {
        const d = itemDef(this.ps.equipped[slots[Math.floor(Math.random() * slots.length)]]!, G.state)!;
        this.exercise(d.armor!.weightClass === 'heavy' ? 'heavyArmor' : 'lightArmor', 0.8);
      } else this.exercise('unarmored', 0.8);
    }
  }
  protected onDeath(_killer: Combatant | null) { G.onPlayerDeath(); }
  protected override onInstant(id: EffectId, mag: number) {
    if (id === 'restoreLucidity') this.changeLucidity(mag);
    if (id === 'mark') { G.state.mark = { cell: this.cellId, pos: [this.pos.x, this.pos.y, this.pos.z], yaw: this.yaw }; G.ui.message('You fix this place in your memory.'); }
    if (id === 'recall') {
      const m = G.state.mark;
      if (!m) G.ui.message('You have not marked a place.');
      else G.teleport(m.cell, [m.pos[0], m.pos[2]], m.yaw);
    }
  }
  protected override onEffectAdded(id: EffectId) { if (id === 'light' || id === 'nightEye') G.updateLights(); }
  protected override onEffectExpired(e: { effect: EffectId }) { if (e.effect === 'light' || e.effect === 'nightEye') G.updateLights(); if (e.effect === 'levitate') this.fallStartY = this.pos.y; }

  changeLucidity(delta: number) {
    const ps = this.ps;
    if (delta < 0) delta *= (1 - (omenDef(ps.omen).lucidityResist ?? 0)) * (this.has('lucidMind') ? 0.7 : 1);
    ps.lucidity = clamp(ps.lucidity + delta, 0, 100);
    if (ps.lucidity <= 0) G.onDreamDeath();
    for (const th of [50, 25, 10]) {
      if (ps.lucidity < th && this.lucidityWarn >= th) {
        G.ui.message(th === 50 ? 'The edges of the world begin to breathe.' : th === 25 ? 'Something is following you. It is not there.' : 'You can barely remember which way is up.', 'dream');
        audio.play('whisper');
      }
    }
    this.lucidityWarn = ps.lucidity;
  }

  /** How detectable the player is to `observer` (multiplies its detect range). */
  stealthFactor(observer: Actor) {
    if (this.hasEffect('dreamwalk')) return observer.creature?.dream ? 0.4 : 0.05;
    let f = 1;
    if (this.sneaking) f *= 0.3 + 0.7 * (1 - this.skill('sneak') / 120);
    if (observer.facingDot(this.pos) < 0) f *= 0.6;
    const light = G.world.sky.daylight;
    if (!G.currentCell.interior) f *= (0.6 + 0.4 * light) * G.world.weather.sight;
    return f;
  }

  // ───────────────────────── per-frame ─────────────────────────
  update(dt: number, input: Input, controls: boolean) {
    this.tickEffects(dt);
    if (this.dead) return;
    const ps = this.ps;
    if (this.inCombatTimer > 0) this.inCombatTimer -= dt;
    this.level = ps.level;
    this.maxHealthBase = ps.healthBase;
    // regen
    const encRatio = this.carriedWeight() / this.capacity();
    if (this.staminaDelay > 0) this.staminaDelay -= dt;
    else this.restoreStamina((6 + this.attr('endurance') / 10) * (this.charging || this.blocking ? 0.25 : 1) * dt);
    this.restoreMagicka(this.maxMagicka * (this.inCombatTimer > 0 ? 0.006 : 0.012) * (0.5 + this.attr('willpower') / 100) * dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2);

    // look
    if (controls) {
      const sens = G.settings.mouseSensitivity * 0.0022;
      this.yaw -= input.mouse.dx * sens;
      ps.pitch = clamp(ps.pitch - input.mouse.dy * sens * (G.settings.invertY ? -1 : 1), -1.5, 1.5);
      // the bow turns slowly on a stick, so a shot can be lined up
      const turn = input.look(dt), k = G.settings.padSensitivity * (this.charging && this.weaponDef()?.weapon?.class === 'bow' ? 0.5 : 1);
      this.yaw -= turn.yaw * k;
      ps.pitch = clamp(ps.pitch - turn.pitch * k * (G.settings.invertY ? -1 : 1), -1.5, 1.5);
      this.yaw = wrapAngle(this.yaw);
    }

    // movement intent
    let fx = 0, fz = 0;
    if (controls) {
      if (input.wasPressed('autorun')) this.autorun = !this.autorun;
      if (input.wasPressed('toggleRun')) this.alwaysRun = !this.alwaysRun;
      if (input.wasPressed('sneak')) this.sneaking = !this.sneaking;
      if (input.isDown('forward') || this.autorun) fz -= 1;
      if (input.isDown('back')) { fz += 1; this.autorun = false; }
      if (input.isDown('left')) fx -= 1;
      if (input.isDown('right')) fx += 1;
      const s = input.pad.left;
      if (s.y > 0.3) this.autorun = false;
      fx += s.x; fz += s.y;
    }
    const moving = fx !== 0 || fz !== 0;
    const len = Math.hypot(fx, fz) || 1, tilt = Math.min(1, len); // a stick held half way walks at half speed
    fx /= len; fz /= len;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wx = fx * cos + fz * sin, wz = -fx * sin + fz * cos;

    const running = controls && this.alwaysRun && !this.sneaking;
    this.sprinting = controls && moving && fz <= 0 && input.isDown('run') && encRatio <= 1 && !this.swimming && !this.sneaking && !this.charging && !this.blocking && this.stamina > (this.sprinting ? 0 : 12);
    this.sprintGrace = this.sprinting ? 0.4 : Math.max(0, this.sprintGrace - dt);
    const spd = this.attr('speed');
    let speed = 2.6 * (1 + (spd - 40) / 120) * (1 + this.effectMag('speed') / 100);
    if (running) speed *= 1.65 + this.skill('athletics') / 220;
    if (this.sprinting) speed *= running ? 1.45 : 2.3;
    if (this.sneaking) speed *= this.has('softTread') ? 0.85 : 0.6;
    speed *= 1 - 0.3 * Math.max(0, fz); // nobody backs away as fast as they charge
    if (this.blocking) speed *= 0.6;
    else if (this.charging && !(this.has('steadyDraw') && this.weaponDef()?.weapon?.class === 'bow')) speed *= 0.75;
    if (this.chill > 0) speed *= 0.65;
    if (moving) speed *= tilt;
    if (encRatio > 1) { speed = 0; if (moving && controls && Math.random() < dt) G.ui.message('You are carrying too much to move.'); }
    else speed *= 1 - encRatio * 0.35;

    const cell = G.currentCell;
    const levitating = this.hasEffect('levitate');
    const waterWalk = this.hasEffect('waterWalking');
    let ground = cell.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.5);
    const waterSurface = cell.interior ? -Infinity : 0;
    if (waterWalk && ground < waterSurface) ground = waterSurface;
    this.swimming = !levitating && !waterWalk && ground < waterSurface - 1.4 && this.pos.y < waterSurface - 1.0;

    if (this.swimming) {
      speed = 2.0 * (1 + this.effectMag('swiftSwim') / 100) * (1 + this.skill('athletics') / 200);
      if (moving) speed *= tilt;
      if (encRatio > 1) speed = 0;
    }
    if (levitating) speed = Math.max(speed, 4 * tilt);

    // horizontal velocity (snappy, a bit of inertia in the air)
    const accel = this.onGround || this.swimming || levitating ? 14 : 3;
    this.vel.x += (wx * speed - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (wz * speed - this.vel.z) * Math.min(1, accel * dt);

    // vertical (a jump pressed just before landing, or just after leaving a ledge, still counts)
    this.coyote = this.onGround ? 0.12 : this.coyote - dt;
    this.jumpBuffer = controls && input.wasPressed('jump') ? 0.12 : this.jumpBuffer - dt;
    if (this.onGround) this.airJumped = false;
    if (levitating) {
      let vy = 0;
      if (controls && input.isDown('jump')) vy = 4;
      if (controls && this.sneaking) vy = -4;
      this.vel.y = vy;
      this.airborne = false;
    } else if (this.swimming) {
      const target = waterSurface - 1.25;
      this.vel.y = (target - this.pos.y) * 3;
      if (controls && input.isDown('jump')) this.vel.y = 1.5;
      this.airborne = false;
    } else {
      const airStep = !this.onGround && this.coyote <= 0 && !this.airJumped && this.has('airStep');
      if (this.jumpBuffer > 0 && (this.coyote > 0 || airStep) && this.stamina > 5 && encRatio <= 1) {
        this.vel.y = JUMP_SPEED + this.skill('acrobatics') / 45 + this.effectMag('jump') * 0.35;
        if (airStep) { this.airJumped = true; this.fallStartY = this.pos.y; }
        this.jumpBuffer = 0; this.coyote = 0;
        this.spendStamina(5);
        this.exercise('acrobatics', 0.12);
        audio.play('jump', 0.5);
        this.onGround = false;
      }
      this.vel.y -= GRAVITY * dt;
    }

    // integrate
    let nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
    let ny = this.pos.y + this.vel.y * dt;
    [nx, nz] = cell.collision.resolve(nx, nz, this.radius, ny, this.sneaking ? 1.2 : 1.75);
    // actors push back, except allies, who make way
    for (const a of G.actors.active) {
      if (a.dead || a.ally) continue;
      const dx = nx - a.pos.x, dz = nz - a.pos.z, d = Math.hypot(dx, dz), min = this.radius + a.radius;
      if (d < min && d > 1e-4 && Math.abs(a.pos.y - ny) < 1.8) { nx = a.pos.x + (dx / d) * min; nz = a.pos.z + (dz / d) * min; }
    }
    // world bounds
    nx = clamp(nx, -600, 600); nz = clamp(nz, -600, 600);
    ground = cell.groundHeight(nx, nz, ny + 0.6);
    if (waterWalk && ground < waterSurface) ground = waterSurface;
    // steep slope: block climbing up steep terrain
    if (!cell.interior && ground > this.pos.y + 0.75 && this.onGround) { nx = this.pos.x; nz = this.pos.z; ground = cell.groundHeight(nx, nz, ny + 0.6); }
    const wasOnGround = this.onGround;
    if (ny <= ground) {
      if (this.airborne && !this.swimming) {
        const fall = this.fallStartY - ground;
        const safe = this.has('softLanding') ? 9.75 : 6.5;
        if (fall > safe) {
          const dmg = (fall - safe) * 6 * (1 - this.skill('acrobatics') / 160);
          this.takeDamage(dmg, 'physical', null, { ignoreArmor: true });
          this.exercise('acrobatics', 1);
        }
        audio.play('land', clamp(fall / 4, 0.2, 1));
      }
      ny = ground; this.vel.y = 0; this.onGround = true; this.airborne = false;
    } else {
      if (ny - ground > 0.35 && this.vel.y < 0 && !this.swimming && !levitating) {
        if (!this.airborne) { this.airborne = true; this.fallStartY = this.pos.y; }
        this.onGround = false;
      } else if (wasOnGround && this.vel.y <= 0 && ny - ground < 0.6 && !levitating) { ny = ground; this.vel.y = 0; this.onGround = true; } // stick to slopes/steps
      else this.onGround = false;
      if (!this.airborne && !this.onGround && this.vel.y > 0) { this.airborne = true; this.fallStartY = this.pos.y; }
      if (this.airborne) this.fallStartY = Math.max(this.fallStartY, ny);
    }
    if (this.swimming || levitating) this.fallStartY = ny;
    const movedDist = Math.hypot(nx - this.pos.x, nz - this.pos.z);
    this.pos.set(nx, ny, nz);

    // stamina & training from movement
    if (movedDist > 0.001 && this.onGround) {
      if (this.sprinting) this.spendStamina(dt * (this.has('longStride') ? 5 : 10));
      if (running || this.sprinting) this.exercise('athletics', movedDist * 0.006);
      if (this.sneaking && G.actors.active.some((a) => !a.dead && a.pos.distanceTo(this.pos) < 14)) this.exercise('sneak', movedDist * 0.02);
      this.stepTimer -= movedDist;
      if (this.stepTimer <= 0) {
        this.stepTimer = this.sprinting ? 2.6 : running ? 2.1 : 1.6;
        const wood = cell.interior || ground > cell.groundFn(nx, nz) + 0.2;
        audio.play(wood ? 'stepWood' : 'step', this.sneaking ? 0.25 : 0.6, 0.9 + Math.random() * 0.2);
      }
    }
    if (this.swimming && movedDist > 0.001) { this.exercise('athletics', movedDist * 0.008); if (Math.random() < dt * 1.5) audio.play('splash', 0.25); }

    // eye height
    const targetEye = this.sneaking ? EYE_SNEAK : EYE;
    this.eyeHeight += (targetEye - this.eyeHeight) * Math.min(1, dt * 10);

    this.updateCombat(dt, input, controls);
    this.updateLucidity(dt);
  }

  private updateCombat(dt: number, input: Input, controls: boolean) {
    const w = this.weaponDef();
    const isBow = w?.weapon?.class === 'bow';
    if (controls && input.wasPressed('ready')) { this.weaponDrawn = !this.weaponDrawn; audio.play('swing', 0.2, 0.6); }
    this.blocking = controls && this.weaponDrawn && !isBow && input.mouseDown(2) && this.swing < 0 && !this.charging;
    if (this.queued > 0) this.queued -= dt;
    if (controls && input.mousePressed(0) && this.weaponDrawn && this.swing >= 0) this.queued = 0.3; // clicked a little early
    if (controls && (input.mousePressed(0) || (this.queued > 0 && this.swing < 0))) {
      if (!this.weaponDrawn) { this.weaponDrawn = true; audio.play('swing', 0.2, 0.6); }
      else if (this.swing < 0) { this.charging = true; this.charge = 0; this.queued = 0; }
    }
    if (this.charging) {
      this.charge = Math.min(1, this.charge + dt * (isBow ? 1.3 : 1.6));
      if (!input.mouseDown(0) || !controls) {
        this.charging = false;
        if (isBow) this.fireBow(this.charge);
        else this.startSwing(this.charge);
      }
    }
    if (this.swing >= 0) {
      this.swing += dt;
      const speed = w?.weapon?.speed ?? 1.4;
      if (!this.swingHitDone && this.swing >= 0.12 / speed) { this.swingHitDone = true; G.combat.playerMeleeHit(this.swingCharge); }
      if (this.swing > 0.42 / speed) this.swing = -1;
    }
    if (controls && input.wasPressed('cast')) G.magic.castReadied();
    if (this.castAnim >= 0) { this.castAnim += dt; if (this.castAnim > 0.5) this.castAnim = -1; }
  }

  private startSwing(charge: number) {
    const w = this.weaponDef();
    const weight = w?.weight ?? 2;
    this.spendStamina((5 + weight * 0.5) * (0.5 + charge));
    this.swing = 0;
    this.swingCharge = charge;
    this.swingHitDone = false;
    audio.play('swing', 0.5 + charge * 0.4, 0.8 + (1 - charge) * 0.4);
  }

  private fireBow(charge: number) {
    if (charge < 0.2) return;
    const ammoId = this.ps.equipped.ammo;
    if (!ammoId || this.count(ammoId) <= 0) { G.ui.message('You have no arrows readied.'); return; }
    const ammo = itemDef(ammoId, G.state)!;
    const w = this.weaponDef()!;
    this.removeItem(ammoId, 1);
    if (this.count(ammoId) === 0) {
      const next = this.ps.inventory.find((e) => itemDef(e.item, G.state)?.ammo);
      if (next) this.ps.equipped.ammo = next.item;
    }
    const base = (w.weapon!.damage[0] + Math.random() * (w.weapon!.damage[1] - w.weapon!.damage[0])) + (ammo.ammo!.damage[0] + Math.random() * (ammo.ammo!.damage[1] - ammo.ammo!.damage[0]));
    const dmg = base * (0.3 + charge * 1.1) * (0.6 + this.skill('marksman') / 100) * (0.8 + this.attr('agility') / 250);
    const dir = G.lookDir();
    const from = G.camera.position.clone().addScaledVector(dir, 0.5);
    G.combat.fireArrow(this, from, dir, dmg, 25 + charge * 30, ammoId, charge > 0.95 && this.has('throughShot'));
    this.spendStamina(6);
    this.swing = 0; this.swingHitDone = true;
    audio.play('bow');
  }

  private updateLucidity(dt: number) {
    const cell = G.currentCell;
    const hour = G.state.time % 24;
    let drain = 0; // per real second
    if (!cell.interior) {
      const reg = G.world.terrain.regionAt(this.pos.x, this.pos.z);
      drain += (reg.dreamrot ?? 0) * 0.5 * (1 + 0.35 * G.world.weather.haze);
      if (hour >= 22 || hour < 4) drain += 0.02;
    } else drain += cell.dreamrot * 0.5;
    drain *= 1 - this.attr('willpower') / 260;
    if (drain > 0) this.changeLucidity(-drain * dt);
    const constLucid = this.effectMag('restoreLucidity');
    if (constLucid > 0 && this.ps.lucidity < 100) this.changeLucidity(constLucid * dt * 0.2);
    // phantoms
    if (this.ps.lucidity < 25) {
      this.phantomTimer -= dt;
      if (this.phantomTimer <= 0) {
        this.phantomTimer = 18 + Math.random() * 25 * (this.ps.lucidity / 25 + 0.3);
        const a = Math.random() * Math.PI * 2;
        const x = this.pos.x + Math.cos(a) * 14, z = this.pos.z + Math.sin(a) * 14;
        const ph = G.actors.spawnAt('phantom', this.cellId, x, z);
        if (ph) { ph.hostile = true; ph.target = this; ph.setState('chase'); audio.play('whisper', 0.6); }
      }
    }
  }
}
