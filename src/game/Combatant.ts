/**
 * Shared base for the player and every actor: vitals, active magic effects, damage & resistances.
 */
import * as THREE from 'three';
import type { AttributeId, EffectId, EffectInstance, SkillId } from '../data/types';
import type { PhysicalType, ResistKey } from '../data/types';
import { EFFECT_BY_ID } from '../data/magic';
import { G } from './ctx';

export type DamageKind = 'physical' | 'fire' | 'frost' | 'shock' | 'poison' | 'stamina' | 'lucidity';

export interface HitOptions {
  ignoreArmor?: boolean;
  armorScale?: number;     // share of the armour that counts
  type?: PhysicalType;
  resistScale?: number;    // share of any resistance that counts
}

export interface ActiveEffect {
  effect: EffectId;
  magnitude: number;
  remaining: number;      // seconds; Infinity = constant (ability/enchantment)
  total: number;
  source: string;         // spell/item id
  attribute?: AttributeId;
  skill?: SkillId;
  casterIsPlayer?: boolean;
}

const DAMAGE_OF: Partial<Record<EffectId, DamageKind>> = {
  fireDamage: 'fire', frostDamage: 'frost', shockDamage: 'shock', poison: 'poison', damageStamina: 'stamina',
};

export abstract class Combatant {
  abstract readonly isPlayer: boolean;
  id = '';
  name = '';
  cell = 'exterior';
  pos = new THREE.Vector3();
  yaw = 0;
  radius = 0.4;
  height = 1.8;
  level = 1;
  health = 50;
  magicka = 0;
  stamina = 100;
  maxHealthBase = 50;
  maxMagickaBase = 0;
  maxStaminaBase = 100;
  effects: ActiveEffect[] = [];
  dead = false;
  lastAttacker: Combatant | null = null;
  hitFlash = 0;
  blocking = false;
  /** Seconds of frost left on this body: it moves and attacks slowly. */
  chill = 0;

  get maxHealth() { return this.maxHealthBase + this.effectMag('fortifyHealth'); }
  get maxMagicka() { return this.maxMagickaBase; }
  get maxStamina() { return this.maxStaminaBase; }

  abstract attr(a: AttributeId): number;
  abstract skill(s: SkillId): number;
  abstract armorRating(): number;
  resist(_kind: ResistKey | DamageKind): number { return 0; }
  /** Compared with the target's evasion to decide between clean and glancing blows. */
  abstract attackRating(skill: SkillId): number;
  abstract evasion(): number;
  protected abstract onDeath(killer: Combatant | null): void;
  protected onDamaged(_amount: number, _kind: DamageKind, _source: Combatant | null): void { /* hook */ }

  effectMag(id: EffectId, attribute?: AttributeId, skill?: SkillId): number {
    let m = 0;
    for (const e of this.effects) {
      if (e.effect !== id) continue;
      if (attribute && e.attribute !== attribute) continue;
      if (skill && e.skill !== skill) continue;
      m += e.magnitude;
    }
    return m;
  }
  hasEffect(id: EffectId) { return this.effects.some((e) => e.effect === id); }

  /** Returns the damage actually dealt. */
  takeDamage(amount: number, kind: DamageKind, source: Combatant | null, opts: HitOptions = {}): number {
    if (this.dead || amount <= 0) return 0;
    let dmg = amount;
    if (kind === 'stamina') { this.stamina = Math.max(0, this.stamina - dmg); return dmg; }
    if (kind === 'lucidity') { this.onDamaged(dmg, kind, source); return dmg; }
    if (kind === 'physical' && !opts.ignoreArmor) {
      const ar = this.armorRating() * (opts.armorScale ?? 1) + this.effectMag('shield');
      dmg = Math.max(dmg * 0.25, (dmg * dmg) / (dmg + ar * 0.6));
    }
    let res = this.resist(kind) + (opts.type ? this.resist(opts.type) : 0);
    if (res > 0) res *= opts.resistScale ?? 1;
    dmg *= 1 - Math.max(-1, Math.min(1, res));
    if (dmg <= 0) return 0;
    if (kind === 'shock') this.magicka = Math.max(0, this.magicka - dmg * 0.25);
    this.health -= dmg;
    this.hitFlash = 0.25;
    if (source) this.lastAttacker = source;
    this.onDamaged(dmg, kind, source);
    if (this.health <= 0) { this.health = 0; this.die(source ?? this.lastAttacker); }
    return dmg;
  }

  die(killer: Combatant | null) {
    if (this.dead) return;
    this.dead = true;
    this.effects = this.effects.filter((e) => e.remaining === Infinity);
    this.onDeath(killer);
  }

  heal(n: number) { if (!this.dead) this.health = Math.min(this.maxHealth, this.health + n); }
  restoreMagicka(n: number) { this.magicka = Math.min(this.maxMagicka, this.magicka + n); }
  restoreStamina(n: number) { this.stamina = Math.min(this.maxStamina, this.stamina + n); }

  /** What an element does beyond its damage: fire smoulders, frost slows. */
  protected onElement(kind: DamageKind, mag: number, caster: Combatant | null) {
    const taken = 1 - this.resist(kind);
    if (this.dead || taken <= 0) return;
    const hold = caster?.isPlayer && G.player.has('deepBurn') ? 1.5 : 1;
    if (kind === 'fire') this.applyEffect({ effect: 'fireDamage', magnitude: mag * 0.075 * hold, duration: 4, range: 'self' }, 'smouldering', caster);
    if (kind === 'frost') this.chill = Math.max(this.chill, 3 * hold * taken);
  }

  /** Apply a list of effect instances (from a spell, potion or hit). */
  applyEffects(list: EffectInstance[], source: string, caster: Combatant | null, scale = 1) {
    for (const e of list) this.applyEffect(e, source, caster, scale);
  }

  applyEffect(e: EffectInstance, source: string, caster: Combatant | null, scale = 1) {
    if (this.dead) return;
    const mag = e.magnitude * scale;
    if (e.duration <= 0) {
      this.instant(e.effect, mag, caster, e);
    } else {
      // refresh an identical effect from the same source rather than stacking forever
      const existing = this.effects.find((x) => x.source === source && x.effect === e.effect && x.attribute === e.attribute && x.remaining !== Infinity);
      if (existing) { existing.remaining = e.duration; existing.magnitude = mag; return; }
      this.effects.push({ effect: e.effect, magnitude: mag, remaining: e.duration, total: e.duration, source, attribute: e.attribute, skill: e.skill, casterIsPlayer: caster?.isPlayer });
      this.onEffectAdded(e.effect, mag, e.duration, caster);
    }
  }

  protected onEffectAdded(_id: EffectId, _mag: number, _dur: number, _caster: Combatant | null) { /* hook */ }

  protected instant(id: EffectId, mag: number, caster: Combatant | null, _e: EffectInstance) {
    const dk = DAMAGE_OF[id];
    if (dk) {
      this.takeDamage(mag, dk, caster, { resistScale: caster?.isPlayer && G.player.has('unmake') ? 0.5 : 1 });
      this.onElement(dk, mag, caster);
      return;
    }
    switch (id) {
      case 'restoreHealth': this.heal(mag); break;
      case 'restoreMagicka': this.restoreMagicka(mag); break;
      case 'restoreStamina': this.restoreStamina(mag); break;
      case 'drainLucidity': this.takeDamage(mag, 'lucidity', caster); break;
      default: this.onInstant(id, mag, caster); break;
    }
  }

  protected onInstant(_id: EffectId, _mag: number, _caster: Combatant | null) { /* hook (lucidity, mark, recall, calm...) */ }

  /** Damage/restore-over-time and expiry. dt in seconds. */
  tickEffects(dt: number) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      const def = EFFECT_BY_ID[e.effect];
      // over-time effects (those with a per-second meaning)
      const dk = DAMAGE_OF[e.effect];
      if (dk && e.remaining !== Infinity) this.takeDamage(e.magnitude * dt, dk, null, { ignoreArmor: true });
      else if (e.effect === 'restoreHealth') this.heal(e.magnitude * dt);
      else if (e.effect === 'restoreMagicka') this.restoreMagicka(e.magnitude * dt);
      else if (e.effect === 'restoreStamina') this.restoreStamina(e.magnitude * dt);
      if (this.dead) return;
      if (e.remaining !== Infinity) {
        e.remaining -= dt;
        if (e.remaining <= 0) { this.effects.splice(i, 1); this.onEffectExpired(e); }
      }
      void def;
    }
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.chill > 0) this.chill -= dt;
  }

  protected onEffectExpired(_e: ActiveEffect) { /* hook */ }
}
