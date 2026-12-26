/** Character creation, use-based skill growth and levelling rules. */
import type { AttributeId, SkillId } from '../data/types';
import {
  ATTRIBUTES, BASE_ATTRIBUTE, CALLINGS, LEVEL_UP_SKILL_UPS, MAJOR_SKILL_BASE, MINOR_SKILL_BASE, MISC_SKILL_BASE, OMENS, ORIGINS, SKILLS, SKILL_BY_ID,
} from '../data/character';
import type { PerkDef } from '../data/perks';
import type { PlayerState } from './State';

export const ATTR_IDS = ATTRIBUTES.map((a) => a.id);
export const SKILL_IDS = SKILLS.map((s) => s.id);

export function originDef(id: string) { return ORIGINS.find((o) => o.id === id)!; }
export function callingDef(id: string) { return CALLINGS.find((c) => c.id === id)!; }
export function omenDef(id: string) { return OMENS.find((o) => o.id === id)!; }

export function skillRank(ps: PlayerState, s: SkillId): 'major' | 'minor' | 'misc' {
  const c = callingDef(ps.calling);
  if (c.major.includes(s)) return 'major';
  if (c.minor.includes(s)) return 'minor';
  return 'misc';
}

export function newPlayerState(name: string, origin: string, calling: string, omen: string, appearance: { skin: number; hair: number }): PlayerState {
  const o = originDef(origin), c = callingDef(calling);
  const attributes = Object.fromEntries(ATTR_IDS.map((a) => [a, BASE_ATTRIBUTE])) as Record<AttributeId, number>;
  for (const [k, v] of Object.entries(o.attributes)) attributes[k as AttributeId] += v!;
  for (const a of c.favored) attributes[a] += 10;
  const skills = {} as Record<SkillId, number>;
  for (const s of SKILL_IDS) {
    const base = c.major.includes(s) ? MAJOR_SKILL_BASE : c.minor.includes(s) ? MINOR_SKILL_BASE : MISC_SKILL_BASE;
    const spec = SKILL_BY_ID[s].specialization === c.specialization ? 5 : 0;
    skills[s] = base + spec + (o.skills[s] ?? 0);
  }
  const healthBase = Math.round((attributes.strength + attributes.endurance) / 2);
  const ps: PlayerState = {
    name, origin, calling, omen, level: 1, attributes, skills,
    skillXp: Object.fromEntries(SKILL_IDS.map((s) => [s, 0])) as Record<SkillId, number>,
    levelProgress: 0,
    attrUps: Object.fromEntries(ATTR_IDS.map((a) => [a, 0])) as Record<AttributeId, number>,
    healthBase, health: healthBase, magicka: 0, stamina: 0, lucidity: 100,
    inventory: [], equipped: {}, gold: 0,
    spells: [...(c.startingSpells ?? []), ...(o.abilities ?? []), ...(omenDef(omen).spells ?? [])],
    readied: null,
    cell: 'exterior', pos: [0, 0, 0], yaw: 0, pitch: 0,
    factions: {}, readBooks: [], trainedThisLevel: 0, appearance,
    perks: [], hotbar: [null, null, null, null, null, null], coating: null,
  };
  ps.readied = (c.startingSpells ?? [])[0] ?? null;
  return ps;
}

export function maxMagickaOf(ps: PlayerState, intellect: number) {
  return Math.round(intellect * (1.5 + (omenDef(ps.omen).magickaMultiplier ?? 0)));
}
export function maxStaminaOf(str: number, wil: number, agi: number, end: number) { return Math.round(str + wil + agi + end); }

export function xpNeeded(ps: PlayerState, s: SkillId) {
  const rank = skillRank(ps, s);
  const mult = rank === 'major' ? 1 : rank === 'minor' ? 1.25 : 2;
  const spec = SKILL_BY_ID[s].specialization === callingDef(ps.calling).specialization ? 0.8 : 1;
  return (1 + ps.skills[s] / 4) * mult * spec;
}

/** Attribute points gained at level-up. Practice helps, but no level is wasted. */
export function attrMultiplier(ups: number) {
  if (ups <= 0) return 3;
  if (ups <= 4) return 4;
  return 5;
}

/** Raise a skill by one point and track level progress. Returns true if this skill-up made a level available. */
export function raiseSkill(ps: PlayerState, s: SkillId): boolean {
  if (ps.skills[s] >= 100) return false;
  ps.skills[s] += 1;
  ps.skillXp[s] = 0;
  const gov = SKILL_BY_ID[s].governs;
  ps.attrUps[gov] = (ps.attrUps[gov] ?? 0) + 1;
  if (skillRank(ps, s) !== 'misc') {
    ps.levelProgress += 1;
    return ps.levelProgress === LEVEL_UP_SKILL_UPS;
  }
  return false;
}

export function canLevel(ps: PlayerState) { return ps.levelProgress >= LEVEL_UP_SKILL_UPS; }

export function healthPerLevel(ps: PlayerState) { return 3 + Math.round(ps.attributes.endurance / 10); }

/** One perk point per level. */
export function perkPoints(ps: PlayerState) { return ps.level - ps.perks.length; }
export function canTakePerk(ps: PlayerState, p: PerkDef) { return perkPoints(ps) > 0 && ps.skills[p.skill] >= p.level && !(ps.perks as string[]).includes(p.id); }

export function applyLevelUp(ps: PlayerState, chosen: AttributeId[]) {
  for (const a of chosen) {
    const gain = a === 'luck' ? 2 : attrMultiplier(ps.attrUps[a] ?? 0);
    ps.attributes[a] = Math.min(100, ps.attributes[a] + gain);
  }
  ps.level += 1;
  ps.levelProgress -= LEVEL_UP_SKILL_UPS;
  ps.healthBase += healthPerLevel(ps);
  for (const a of ATTR_IDS) ps.attrUps[a] = 0;
  ps.trainedThisLevel = 0;
}
