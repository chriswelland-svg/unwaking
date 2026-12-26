/**
 * How each creature body fights and what hurts it. An attack is a wind-up, a strike that may carry the
 * attacker forward, and a recovery. Creatures use the set for their model unless their definition lists
 * its own `attacks`. Resistances here add to the creature's own `resist`; negative means weak.
 */
import type { AttackDef, CreatureModel, ResistKey } from './types';

interface Body {
  attacks: AttackDef[];
  resist: Partial<Record<ResistKey, number>>;
  /** Added to evasion: how hard it is to land a clean blow. */
  nimble: number;
}

const bite: AttackDef = { id: 'bite', windup: 1, damage: 1, weight: 3 };

export const BODIES: Record<CreatureModel, Body> = {
  crawler: {
    resist: { slash: 0.35, crush: -0.35 }, nimble: -4,
    attacks: [{ ...bite, id: 'pinch' }, { id: 'scuttle', windup: 1.3, lunge: 3, min: 1.8, damage: 1.2, weight: 3 }],
  },
  leech: {
    resist: { crush: 0.35, slash: -0.3 }, nimble: -6,
    attacks: [bite, { id: 'leap', windup: 1.3, lunge: 2.6, min: 1.6, damage: 1.2, weight: 2 }],
  },
  tick: {
    resist: { slash: 0.3, crush: -0.4 }, nimble: 8,
    attacks: [{ ...bite, follow: 0.4 }, { id: 'leap', windup: 1.5, lunge: 3.5, min: 2, damage: 1.2, weight: 3 }],
  },
  moth: {
    resist: { pierce: -0.3, crush: 0.2, fire: -0.4 }, nimble: 20,
    attacks: [{ id: 'swoop', windup: 1.1, lunge: 2.6, damage: 1, weight: 1 }],
  },
  kite: {
    resist: { pierce: -0.4, crush: 0.2 }, nimble: 14,
    attacks: [{ ...bite, id: 'peck' }, { id: 'dive', windup: 1.5, lunge: 5, min: 2.6, damage: 1.35, weight: 4, recover: 0.9 }],
  },
  shambler: {
    resist: { pierce: 0.4, slash: -0.3 }, nimble: -12,
    attacks: [{ id: 'swat', windup: 0.8, arc: 0.1, damage: 0.9, weight: 3 }, { id: 'slam', windup: 1.2, reach: 0.4, aoe: true, damage: 1.35, weight: 2, recover: 1 }],
  },
  stalker: {
    resist: { pierce: -0.25, frost: 0.25 }, nimble: 12,
    attacks: [{ ...bite, id: 'rake', follow: 0.35 }, { id: 'pounce', windup: 1.7, lunge: 4.5, min: 2.4, damage: 1.3, weight: 4, recover: 0.8 }],
  },
  hound: {
    resist: { slash: -0.2, fire: -0.2 }, nimble: 6,
    attacks: [{ ...bite, follow: 0.3 }, { id: 'pounce', windup: 1.5, lunge: 4, min: 2.2, damage: 1.3, weight: 4, recover: 0.8 }],
  },
  humanoid: {
    resist: {}, nimble: 0,
    attacks: [
      { id: 'slash', windup: 1, arc: 0.3, damage: 1, weight: 4, follow: 0.25 },
      { id: 'thrust', windup: 1.2, reach: 0.2, lunge: 2.2, min: 1.6, damage: 1.15, weight: 3 },
      { id: 'overhead', windup: 1.6, lunge: 0.8, damage: 1.6, weight: 1, recover: 0.8 },
    ],
  },
  wraith: {
    resist: { pierce: 0.3, slash: 0.15, shock: -0.35 }, nimble: 8,
    attacks: [{ id: 'claw', windup: 1, arc: 0.3, damage: 1, weight: 3 }, { id: 'rush', windup: 1.35, reach: 0.2, lunge: 4, min: 2.2, damage: 1.2, weight: 3, recover: 0.8 }],
  },
  golem: {
    resist: { slash: 0.35, pierce: 0.55, crush: -0.3 }, nimble: -20,
    attacks: [
      { id: 'sweep', windup: 0.85, reach: 0.2, arc: -0.1, damage: 0.9, weight: 3 },
      { id: 'slam', windup: 1.15, reach: 0.8, aoe: true, damage: 1.25, weight: 2, recover: 1.1 },
      { id: 'charge', windup: 1.2, lunge: 5.5, min: 3.2, damage: 1.15, weight: 4, recover: 1.2 },
    ],
  },
};
