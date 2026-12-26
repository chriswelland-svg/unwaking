/**
 * ACT III content — items, creatures (echoes, faction allies, the heart's guardians, the final boss),
 * creature spells and NPCs. Merged into the main tables in items.ts, creatures.ts, magic.ts, npcs.ts.
 */
import type { CreatureDef, ItemDef, NpcDef, SpellDef } from '../types';

export const SPELLS3: SpellDef[] = [
  { id: 'creature_hymn_bolt', name: 'Hymn-Bolt', kind: 'spell', effects: [{ effect: 'shockDamage', magnitude: 12, duration: 0, range: 'target' }] },
  { id: 'creature_dream_bolt', name: 'Dream-Bolt', kind: 'spell', effects: [{ effect: 'frostDamage', magnitude: 11, duration: 0, range: 'target' }, { effect: 'drainLucidity', magnitude: 6, duration: 0, range: 'target' }] },
  { id: 'creature_sleeper_lash', name: 'The Sleeper\'s Lash', kind: 'spell', effects: [{ effect: 'frostDamage', magnitude: 18, duration: 0, range: 'target', area: 3 }, { effect: 'drainLucidity', magnitude: 6, duration: 0, range: 'target', area: 3 }] },
];

export const ITEMS3: ItemDef[] = [
  { id: 'saltfire_charge', name: 'Saltfire Charge', type: 'misc', weight: 8, value: 0, icon: '🧨', questItem: true,
    description: 'A Warden blasting charge: a cask of red dreamsalt packed with lamp oil and nails. "PLACE AGAINST GATE SEAM. RETIRE TO A SAFE DISTANCE. THERE IS NO SAFE DISTANCE." — stencilled on the lid.' },
  { id: 'dreamers_draught', name: 'Dreamer\'s Draught', type: 'potion', weight: 0.5, value: 0, icon: '🧪', color: 0x9070ff,
    effects: [{ effect: 'drainLucidity', magnitude: 80, duration: 0, range: 'self' }, { effect: 'dreamwalk', magnitude: 1, duration: 60, range: 'self' }],
    description: 'Hollowkin brew. It does not make you sleep. It makes you forget you are awake.' },
  { id: 'choir_bell_amulet', name: 'Vigil Bell', type: 'clothing', weight: 0.2, value: 350, icon: '📿', color: 0xd8c090, clothing: { slot: 'amulet' },
    effects: [{ effect: 'restoreLucidity', magnitude: 2, duration: 0, range: 'self' }], description: 'A tiny bronze bell that rings when no one touches it. Constant effect: slowly restores lucidity.' },
  { id: 'warden_seal_ring', name: 'Warden\'s Seal', type: 'clothing', weight: 0.1, value: 350, icon: '💍', color: 0xb8a080, clothing: { slot: 'ring' },
    effects: [{ effect: 'fortifyAttribute', attribute: 'strength', magnitude: 10, duration: 0, range: 'self' }], description: 'Signet of a Salt-Captain. Constant effect: +10 Strength.' },
  { id: 'dreamers_eye', name: 'Dreamer\'s Eye', type: 'clothing', weight: 0.1, value: 350, icon: '📿', color: 0x9080ff, clothing: { slot: 'amulet' },
    effects: [{ effect: 'detectLife', magnitude: 60, duration: 0, range: 'self' }], description: 'A moth-wing lens on a cord. Constant effect: Detect Life 60m.' },
  { id: 'book_unwaking_prophecy', name: 'The Unwaking (a fragment)', type: 'book', weight: 1, value: 60, icon: '📜', book: 'unwaking_prophecy', skillBook: 'dreamweaving' },
  { id: 'book_seam_orders', name: 'Sealed Orders: Operation Heartseam', type: 'book', weight: 0.5, value: 0, icon: '📄', book: 'seam_orders' },
];

const ALLY = { aggression: 'passive' as const, detectRange: 26 };

export const CREATURES3: CreatureDef[] = [
  // the Dream Ledger made flesh
  { id: 'echo_mercy', name: 'Echo of Mercy', level: 8, health: 75, damage: [7, 12], attackRange: 2.0, windup: 0.5, cooldown: 1.3, moveSpeed: 4.2, ...ALLY,
    model: 'wraith', color: 0xf0e8c0, color2: 0xffffff, scale: 1.0, description: 'Someone you were kind to, remembered by a god.' },
  { id: 'echo_cruelty', name: 'Echo of Cruelty', level: 6, health: 60, damage: [7, 11], attackRange: 2.0, windup: 0.5, cooldown: 1.3, moveSpeed: 4.0,
    aggression: 'hostile', detectRange: 40, model: 'wraith', color: 0x401018, color2: 0xff2040, scale: 1.05, dream: true, description: 'Someone you wronged, remembered by a god.' },
  // faction allies who come with you into the heart
  { id: 'choir_singer', name: 'Choir Singer', level: 8, health: 80, damage: [5, 9], attackRange: 1.8, windup: 0.5, cooldown: 1.4, moveSpeed: 3.6, ...ALLY,
    model: 'humanoid', color: 0xe8dcc0, color2: 0xc0a060, ranged: { spell: 'creature_hymn_bolt', range: 20, cooldown: 3 } },
  { id: 'warden_pikeman', name: 'Warden Pikeman', level: 9, health: 110, damage: [9, 16], attackRange: 2.6, windup: 0.6, cooldown: 1.5, moveSpeed: 3.8, ...ALLY,
    model: 'humanoid', color: 0x8a3028, color2: 0x8a9098 },
  { id: 'hollowkin_dreamer', name: 'Hollowkin Dreamer', level: 8, health: 70, damage: [5, 9], attackRange: 1.8, windup: 0.5, cooldown: 1.4, moveSpeed: 4.0, ...ALLY,
    model: 'humanoid', color: 0x8070a0, color2: 0xc0b0e0, ranged: { spell: 'creature_dream_bolt', range: 20, cooldown: 2.8 } },
  // guardians of the heart
  { id: 'heart_sentinel', name: 'Heart Sentinel', level: 12, health: 145, damage: [11, 18], attackRange: 2.6, windup: 0.9, cooldown: 1.9, moveSpeed: 2.8,
    aggression: 'hostile', detectRange: 20, model: 'golem', color: 0x7a2028, color2: 0xff6080, scale: 1.4, resist: { poison: 1, pierce: -0.25, slash: -0.2 }, // flesh, not stone
    loot: [{ item: 'ing_dreamsalt', chance: 0.8, min: 1, max: 3 }], description: 'Muscle that grew a will.' },
  { id: 'dream_leech', name: 'Dream Leech', level: 9, health: 60, damage: [8, 13], attackRange: 1.6, windup: 0.5, cooldown: 1.4, moveSpeed: 2.6,
    aggression: 'hostile', detectRange: 14, model: 'leech', color: 0x5a3080, color2: 0xff60c0, scale: 1.8, dream: true,
    loot: [{ item: 'ing_leech_bile', chance: 0.8 }] },
  // the final guardian
  { id: 'sleepers_dream', name: 'The Sleeper\'s Dream', level: 15, health: 600, damage: [18, 28], poise: 130, attackRange: 3.2, windup: 0.9, cooldown: 1.8, moveSpeed: 3.0,
    aggression: 'hostile', detectRange: 40, model: 'wraith', color: 0x5a2848, color2: 0xff5080, scale: 3.0,
    ranged: { spell: 'creature_sleeper_lash', range: 26, cooldown: 2.4 }, dream: true, resist: { frost: 0.6, physical: 0.15, pierce: -0.15, shock: 0.4, poison: 1 },
    description: 'Everything the Sleeper ever dreamed, standing up at once.' },
];

export const NPCS3: NpcDef[] = [
  {
    id: 'lt_ashe', name: 'Lieutenant Corrin Ashe', origin: 'saltborn', calling: 'Lieutenant', level: 10, disposition: 45, faction: 'wardens', rank: 3, essential: true, disabled: true,
    appearance: { skin: 0xb06e52, hair: 0x2a1810, outfit: 0x8a3028, outfit2: 0x8a9098, build: 'broad', height: 1.03 },
    equipment: ['iron_cuirass', 'iron_longsword', 'warden_tabard'],
    location: { cell: 'int_warden_hall', pos: [-1.4, -4.4], yaw: 0 },
    services: ['training'], training: ['blade', 'heavyArmor', 'athletics'],
  },
];
