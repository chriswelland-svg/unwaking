import { SPELLS3 } from './act3/content';
import type { EffectDef, EffectId, SpellDef } from './types';

const ALL: EffectDef['ranges'] = ['self', 'touch', 'target'];
const OTHER: EffectDef['ranges'] = ['touch', 'target'];
const SELF: EffectDef['ranges'] = ['self'];

export const EFFECTS: EffectDef[] = [
  // Destruction
  { id: 'fireDamage', name: 'Fire Damage', school: 'destruction', baseCost: 5, harmful: true, hasMagnitude: true, hasDuration: true, ranges: ALL, color: 0xff6a20, description: 'Burns for magnitude points (per second if it has a duration), then keeps smouldering.' },
  { id: 'frostDamage', name: 'Frost Damage', school: 'destruction', baseCost: 5, harmful: true, hasMagnitude: true, hasDuration: true, ranges: ALL, color: 0x8fd8ff, description: 'Freezes for magnitude points and slows the target.' },
  { id: 'shockDamage', name: 'Shock Damage', school: 'destruction', baseCost: 7, harmful: true, hasMagnitude: true, hasDuration: true, ranges: ALL, color: 0xc8a8ff, description: 'Lightning damage; drains a little magicka and staggers.' },
  { id: 'poison', name: 'Poison', school: 'destruction', baseCost: 9, harmful: true, hasMagnitude: true, hasDuration: true, ranges: ALL, color: 0x7ad04a, description: 'Damage over time that ignores armour.' },
  { id: 'damageStamina', name: 'Damage Stamina', school: 'destruction', baseCost: 2, harmful: true, hasMagnitude: true, hasDuration: true, ranges: ALL, color: 0xd0c040, description: 'Drains stamina.' },
  { id: 'burden', name: 'Burden', school: 'alteration', baseCost: 1, harmful: true, hasMagnitude: true, hasDuration: true, ranges: ALL, color: 0x806040, description: 'Adds weight to the target.' },
  // Dreamweaving (harmful)
  { id: 'drainLucidity', name: 'Drain Lucidity', school: 'dreamweaving', baseCost: 3, harmful: true, hasMagnitude: true, hasDuration: false, ranges: ALL, color: 0xb040c0, description: 'Pushes the target toward the dream.' },
  { id: 'frenzy', name: 'Frenzy', school: 'dreamweaving', baseCost: 1, harmful: true, hasMagnitude: true, hasDuration: true, ranges: OTHER, color: 0xff3050, description: 'Creatures up to magnitude level attack anything nearby.' },
  // Restoration
  { id: 'restoreHealth', name: 'Restore Health', school: 'restoration', baseCost: 5, harmful: false, hasMagnitude: true, hasDuration: true, ranges: ALL, color: 0x60ff90, description: 'Heals magnitude points (per second if it has a duration).' },
  { id: 'restoreMagicka', name: 'Restore Magicka', school: 'restoration', baseCost: 10, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0x60a0ff, description: 'Restores magicka.' },
  { id: 'restoreStamina', name: 'Restore Stamina', school: 'restoration', baseCost: 1, harmful: false, hasMagnitude: true, hasDuration: true, ranges: ALL, color: 0xf0e060, description: 'Restores stamina.' },
  { id: 'restoreLucidity', name: 'Restore Lucidity', school: 'restoration', baseCost: 4, harmful: false, hasMagnitude: true, hasDuration: false, ranges: SELF, color: 0xffffff, description: 'Clears the dream from your mind.' },
  { id: 'fortifyAttribute', name: 'Fortify Attribute', school: 'restoration', baseCost: 1, harmful: false, hasMagnitude: true, hasDuration: true, ranges: ALL, color: 0xffc060, needsAttribute: true, description: 'Raises an attribute temporarily.' },
  { id: 'fortifySkill', name: 'Fortify Skill', school: 'restoration', baseCost: 1, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xffd080, needsSkill: true, description: 'Raises a skill temporarily.' },
  { id: 'fortifyHealth', name: 'Fortify Health', school: 'restoration', baseCost: 1, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0x40e070, description: 'Raises maximum health.' },
  // Alteration
  { id: 'shield', name: 'Shield', school: 'alteration', baseCost: 2, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xc0d0e0, description: 'Adds magnitude to your armour rating.' },
  { id: 'resistFire', name: 'Resist Fire', school: 'alteration', baseCost: 1, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xff9a60, description: 'Reduces fire damage taken by magnitude percent.' },
  { id: 'resistFrost', name: 'Resist Frost', school: 'alteration', baseCost: 1, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xb0e8ff, description: 'Reduces frost damage taken by magnitude percent.' },
  { id: 'resistShock', name: 'Resist Shock', school: 'alteration', baseCost: 1, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xe0c8ff, description: 'Reduces shock damage taken by magnitude percent.' },
  { id: 'resistPoison', name: 'Resist Poison', school: 'alteration', baseCost: 1, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xa8e088, description: 'Reduces poison damage taken by magnitude percent.' },
  { id: 'feather', name: 'Feather', school: 'alteration', baseCost: 1, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xe0f0ff, description: 'Reduces carried weight by magnitude.' },
  { id: 'jump', name: 'Jump', school: 'alteration', baseCost: 3, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xa0ffe0, description: 'Leap much higher.' },
  { id: 'swiftSwim', name: 'Swift Swim', school: 'alteration', baseCost: 2, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0x40a0c0, description: 'Swim faster.' },
  { id: 'waterWalking', name: 'Water Walking', school: 'alteration', baseCost: 8, harmful: false, hasMagnitude: false, hasDuration: true, ranges: SELF, color: 0x60c0ff, description: 'Walk on the surface of water.' },
  { id: 'levitate', name: 'Levitate', school: 'alteration', baseCost: 10, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xd0e8ff, description: 'Float. Jump to rise, sneak to sink.' },
  { id: 'speed', name: 'Swiftness', school: 'alteration', baseCost: 3, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xfff0a0, description: 'Move faster by magnitude percent.' },
  // Dreamweaving (utility)
  { id: 'light', name: 'Light', school: 'dreamweaving', baseCost: 0.3, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xfff4c0, description: 'A wisp of pale light follows you.' },
  { id: 'nightEye', name: 'Night-Eye', school: 'dreamweaving', baseCost: 0.2, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0x80ff80, description: 'See in the dark.' },
  { id: 'detectLife', name: 'Detect Life', school: 'dreamweaving', baseCost: 0.75, harmful: false, hasMagnitude: true, hasDuration: true, ranges: SELF, color: 0xff80ff, description: 'Living things within magnitude metres show on the compass.' },
  { id: 'calm', name: 'Calm', school: 'dreamweaving', baseCost: 1, harmful: false, hasMagnitude: true, hasDuration: true, ranges: OTHER, color: 0x80c0ff, description: 'Creatures up to magnitude level stop fighting.' },
  { id: 'dreamwalk', name: 'Dreamwalk', school: 'dreamweaving', baseCost: 4, harmful: false, hasMagnitude: false, hasDuration: true, ranges: SELF, color: 0x9080ff, description: 'Step half into the dream. You are unseen until you act.' },
  { id: 'mark', name: 'Mark', school: 'dreamweaving', baseCost: 18, harmful: false, hasMagnitude: false, hasDuration: false, ranges: SELF, color: 0xffa0ff, description: 'Remember this place.' },
  { id: 'recall', name: 'Recall', school: 'dreamweaving', baseCost: 18, harmful: false, hasMagnitude: false, hasDuration: false, ranges: SELF, color: 0xffa0ff, description: 'Return to the marked place.' },
];

export const EFFECT_BY_ID = Object.fromEntries(EFFECTS.map((e) => [e.id, e])) as Record<EffectId, EffectDef>;

export const SPELLS: SpellDef[] = [
  // Destruction
  { id: 'spell_fire_bite', name: 'Fire Bite', kind: 'spell', effects: [{ effect: 'fireDamage', magnitude: 12, duration: 0, range: 'touch' }] },
  { id: 'spell_ember_dart', name: 'Ember Dart', kind: 'spell', effects: [{ effect: 'fireDamage', magnitude: 10, duration: 0, range: 'target' }] },
  { id: 'spell_frostbloom', name: 'Frostbloom', kind: 'spell', effects: [{ effect: 'frostDamage', magnitude: 18, duration: 0, range: 'target', area: 3 }] },
  { id: 'spell_spark_lash', name: 'Spark Lash', kind: 'spell', effects: [{ effect: 'shockDamage', magnitude: 22, duration: 0, range: 'touch' }] },
  { id: 'spell_weald_sting', name: 'Sting of the Weald', kind: 'spell', effects: [{ effect: 'poison', magnitude: 3, duration: 10, range: 'target' }] },
  { id: 'spell_saltfire', name: 'Saltfire', kind: 'spell', effects: [{ effect: 'fireDamage', magnitude: 25, duration: 0, range: 'target', area: 4 }] },
  { id: 'spell_wearying_touch', name: 'Wearying Touch', kind: 'spell', effects: [{ effect: 'damageStamina', magnitude: 30, duration: 0, range: 'touch' }] },
  // Restoration
  { id: 'spell_mend', name: 'Mend', kind: 'spell', effects: [{ effect: 'restoreHealth', magnitude: 20, duration: 0, range: 'self' }] },
  { id: 'spell_hearthbalm', name: 'Hearthbalm', kind: 'spell', effects: [{ effect: 'restoreHealth', magnitude: 5, duration: 10, range: 'self' }] },
  { id: 'spell_clear_mind', name: 'Clear Mind', kind: 'spell', effects: [{ effect: 'restoreLucidity', magnitude: 15, duration: 0, range: 'self' }] },
  { id: 'spell_second_wind', name: 'Second Wind', kind: 'spell', effects: [{ effect: 'restoreStamina', magnitude: 40, duration: 0, range: 'self' }] },
  { id: 'spell_ox_strength', name: 'Ox-Strength', kind: 'spell', effects: [{ effect: 'fortifyAttribute', attribute: 'strength', magnitude: 10, duration: 60, range: 'self' }] },
  { id: 'spell_choir_blessing', name: 'Choir Blessing', kind: 'spell', effects: [{ effect: 'restoreLucidity', magnitude: 30, duration: 0, range: 'self' }, { effect: 'restoreHealth', magnitude: 15, duration: 0, range: 'self' }] },
  // Alteration
  { id: 'spell_feather', name: 'Feather', kind: 'spell', effects: [{ effect: 'feather', magnitude: 50, duration: 60, range: 'self' }] },
  { id: 'spell_bound_leap', name: 'Bound Leap', kind: 'spell', effects: [{ effect: 'jump', magnitude: 10, duration: 20, range: 'self' }] },
  { id: 'spell_wavewalk', name: 'Wavewalk', kind: 'spell', effects: [{ effect: 'waterWalking', magnitude: 1, duration: 60, range: 'self' }] },
  { id: 'spell_moth_ascent', name: 'Moth\'s Ascent', kind: 'spell', effects: [{ effect: 'levitate', magnitude: 1, duration: 15, range: 'self' }] },
  { id: 'spell_hasten', name: 'Hasten', kind: 'spell', effects: [{ effect: 'speed', magnitude: 40, duration: 30, range: 'self' }] },
  { id: 'spell_bonecoat', name: 'Bonecoat', kind: 'spell', effects: [{ effect: 'shield', magnitude: 15, duration: 60, range: 'self' }] },
  { id: 'spell_emberskin', name: 'Emberskin', kind: 'spell', effects: [{ effect: 'resistFire', magnitude: 40, duration: 60, range: 'self' }] },
  { id: 'spell_rimeskin', name: 'Rimeskin', kind: 'spell', effects: [{ effect: 'resistFrost', magnitude: 40, duration: 60, range: 'self' }] },
  { id: 'spell_stillskin', name: 'Stillskin', kind: 'spell', effects: [{ effect: 'resistShock', magnitude: 40, duration: 60, range: 'self' }] },
  { id: 'spell_cleanblood', name: 'Clean Blood', kind: 'spell', effects: [{ effect: 'resistPoison', magnitude: 40, duration: 60, range: 'self' }] },
  { id: 'spell_tidesong', name: 'Tidesong', kind: 'spell', effects: [{ effect: 'swiftSwim', magnitude: 50, duration: 60, range: 'self' }] },
  // Dreamweaving
  { id: 'spell_candlewisp', name: 'Candlewisp', kind: 'spell', effects: [{ effect: 'light', magnitude: 20, duration: 120, range: 'self' }] },
  { id: 'spell_owl_sight', name: 'Owl-Sight', kind: 'spell', effects: [{ effect: 'nightEye', magnitude: 50, duration: 90, range: 'self' }] },
  { id: 'spell_sense_living', name: 'Sense the Living', kind: 'spell', effects: [{ effect: 'detectLife', magnitude: 80, duration: 30, range: 'self' }] },
  { id: 'spell_lull', name: 'Lull', kind: 'spell', effects: [{ effect: 'calm', magnitude: 5, duration: 30, range: 'target' }] },
  { id: 'spell_fever_dream', name: 'Fever-Dream', kind: 'spell', effects: [{ effect: 'frenzy', magnitude: 5, duration: 20, range: 'target' }] },
  { id: 'spell_fade', name: 'Fade', kind: 'spell', effects: [{ effect: 'dreamwalk', magnitude: 1, duration: 20, range: 'self' }] },
  { id: 'spell_dream_lash', name: 'Dream-Lash', kind: 'spell', effects: [{ effect: 'drainLucidity', magnitude: 25, duration: 0, range: 'target' }, { effect: 'frostDamage', magnitude: 8, duration: 0, range: 'target' }] },
  { id: 'spell_mark', name: 'Mark', kind: 'spell', effects: [{ effect: 'mark', magnitude: 1, duration: 0, range: 'self' }] },
  { id: 'spell_recall', name: 'Recall', kind: 'spell', effects: [{ effect: 'recall', magnitude: 1, duration: 0, range: 'self' }] },

  // Abilities & powers (origins/omens)
  { id: 'power_walk_the_dream', name: 'Walk the Dream', kind: 'power', effects: [{ effect: 'dreamwalk', magnitude: 1, duration: 30, range: 'self' }], description: 'Hollowkin power: step into the dream for 30 seconds, once per day.' },
  { id: 'ability_tidefolk_swimmer', name: 'Tidefolk Lungs', kind: 'ability', effects: [{ effect: 'swiftSwim', magnitude: 50, duration: 0, range: 'self' }] },
  { id: 'power_moth_flight', name: 'Moth Flight', kind: 'power', effects: [{ effect: 'levitate', magnitude: 1, duration: 20, range: 'self' }] },
  { id: 'ability_rib', name: 'Rib of the Sleeper', kind: 'ability', effects: [{ effect: 'fortifyHealth', magnitude: 15, duration: 0, range: 'self' }] },
  { id: 'ability_lidless', name: 'Lidless Sight', kind: 'ability', effects: [{ effect: 'nightEye', magnitude: 30, duration: 0, range: 'self' }] },
  { id: 'ability_tithe', name: 'Tithe\'s Fortune', kind: 'ability', effects: [{ effect: 'fortifyAttribute', attribute: 'luck', magnitude: 10, duration: 0, range: 'self' }] },
  { id: 'power_open_hand', name: 'Open Hand', kind: 'power', effects: [{ effect: 'restoreHealth', magnitude: 50, duration: 0, range: 'self' }] },
  { id: 'ability_open_hand', name: 'Kind Face', kind: 'ability', effects: [{ effect: 'fortifyAttribute', attribute: 'personality', magnitude: 5, duration: 0, range: 'self' }] },

  // Creature attacks (not for sale)
  { id: 'creature_acid_spit', name: 'Acid Spit', kind: 'spell', effects: [{ effect: 'poison', magnitude: 2, duration: 5, range: 'target' }] },
  { id: 'creature_wraith_bolt', name: 'Marrow Bolt', kind: 'spell', effects: [{ effect: 'frostDamage', magnitude: 10, duration: 0, range: 'target' }, { effect: 'drainLucidity', magnitude: 8, duration: 0, range: 'target' }] },
  { id: 'creature_spore_puff', name: 'Spore Puff', kind: 'spell', effects: [{ effect: 'damageStamina', magnitude: 20, duration: 0, range: 'target' }, { effect: 'drainLucidity', magnitude: 4, duration: 0, range: 'target' }] },
  { id: 'creature_salt_flare', name: 'Salt Flare', kind: 'spell', effects: [{ effect: 'fireDamage', magnitude: 9, duration: 0, range: 'target' }] },
  { id: 'arrow', name: 'Arrow', kind: 'spell', effects: [] },
];

SPELLS.push(...SPELLS3);
export const SPELL_BY_ID = Object.fromEntries(SPELLS.map((s) => [s.id, s])) as Record<string, SpellDef>;

const RANGE_MULT = { self: 1, touch: 1, target: 1.5 } as const;

/** Morrowind-style cost formula. */
export function spellCost(spell: SpellDef): number {
  if (spell.cost !== undefined) return spell.cost;
  let total = 0;
  for (const e of spell.effects) {
    const def = EFFECT_BY_ID[e.effect];
    const mag = def.hasMagnitude ? e.magnitude : 1;
    const dur = def.hasDuration ? Math.max(1, e.duration) : 1;
    const area = e.area ? 1 + e.area / 10 : 1;
    total += def.baseCost * (mag + 1) * (dur + 1) / 10 * area * RANGE_MULT[e.range];
  }
  return Math.max(1, Math.round(total));
}

export function spellSchool(spell: SpellDef) {
  // the school of the most expensive effect
  let best = spell.effects[0];
  let bestCost = -1;
  for (const e of spell.effects) {
    const c = EFFECT_BY_ID[e.effect].baseCost * (e.magnitude + 1);
    if (c > bestCost) { bestCost = c; best = e; }
  }
  return best ? EFFECT_BY_ID[best.effect].school : 'restoration';
}
