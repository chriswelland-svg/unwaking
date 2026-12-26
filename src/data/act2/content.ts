/**
 * ACT II content — items, creatures and NPCs. Merged into the main tables in items.ts,
 * creatures.ts and npcs.ts. (Dialogue, quests and books for Act II live next to this file.)
 */
import type { CreatureDef, ItemDef, NpcDef } from '../types';

export const ITEMS2: ItemDef[] = [
  // valve rewards
  { id: 'saltglass_blade', name: 'Saltglass Blade', type: 'weapon', weight: 9, value: 450, icon: '🗡️', color: 0xffb0b0,
    weapon: { class: 'blade', model: 'longsword', damage: [10, 19], speed: 1.05, reach: 2.3 },
    effects: [{ effect: 'fireDamage', magnitude: 6, duration: 0, range: 'touch' }], description: 'Grown, not forged, in the Saltvein. On strike: Fire Damage 6.' },
  { id: 'ring_saltheart', name: 'Ring of the Salt Heart', type: 'clothing', weight: 0.1, value: 400, icon: '💍', color: 0xff6070,
    clothing: { slot: 'ring' }, effects: [{ effect: 'fortifyHealth', magnitude: 20, duration: 0, range: 'self' }], description: 'Constant effect: +20 Health. It is warm, and it beats.' },
  { id: 'rootbark_shield', name: 'Rootbark Shield', type: 'armor', weight: 7, value: 300, icon: '🛡️', color: 0x5a4030, shield: { rating: 16, weightClass: 'light' } },
  { id: 'sporemother_mantle', name: 'Spore Mother\'s Mantle', type: 'clothing', weight: 2, value: 420, icon: '👘', color: 0x7a4a9a,
    clothing: { slot: 'chest' }, effects: [{ effect: 'restoreMagicka', magnitude: 0.5, duration: 0, range: 'self' }], description: 'Constant effect: slowly restores magicka. Smells faintly of rain on rot.' },
  { id: 'cantors_bell', name: 'Cantor\'s Bell', type: 'weapon', weight: 14, value: 480, icon: '🔨', color: 0xd8c090,
    weapon: { class: 'blunt', model: 'mace', damage: [11, 20], speed: 0.95, reach: 2.0 },
    effects: [{ effect: 'frostDamage', magnitude: 6, duration: 0, range: 'touch' }], description: 'A bronze bell on a haft. It rings a note nobody living can sing. On strike: Frost Damage 6.' },
  { id: 'marrow_helm', name: 'Marrow Helm', type: 'armor', weight: 6, value: 260, icon: '⛑️', color: 0xe8e0d0, armor: { slot: 'head', rating: 14, weightClass: 'heavy' } },
  { id: 'captains_cutlass', name: 'Captain\'s Cutlass', type: 'weapon', weight: 7, value: 140, icon: '🗡️', color: 0xb0b8c0,
    weapon: { class: 'blade', model: 'sword', damage: [8, 15], speed: 1.25, reach: 2.1 } },
  // plot items & keys
  { id: 'misc_auditor_ledger', name: 'Strake\'s Ledger', type: 'misc', weight: 1, value: 0, icon: '📒', questItem: true,
    description: 'A Concordat auditor\'s ledger, swollen with seawater. Column after column of dreamsalt shipments, and beside each, Iselde Varr\'s initials and a second, smaller figure.' },
  { id: 'key_marrow_vault', name: 'Marrow Vault Key', type: 'key', weight: 0, value: 0, icon: '🗝️', description: 'A key of polished vertebra. The Choir\'s sigil is cut into the bow.' },
  { id: 'key_hesse_chest', name: 'Captain Hesse\'s Key', type: 'key', weight: 0, value: 0, icon: '🗝️' },
  // books (text in act2/books.ts)
  { id: 'book_hesse_confession', name: 'Captain\'s Last Entry', type: 'book', weight: 1, value: 0, icon: '📓', book: 'hesse_confession' },
  { id: 'book_valves', name: 'On the Valves of the Heart', type: 'book', weight: 1, value: 45, icon: '📕', book: 'valves_of_the_heart', skillBook: 'restoration' },
];

export const CREATURES2: CreatureDef[] = [
  { id: 'crystal_crawler', name: 'Crystal Crawler', level: 5, health: 48, damage: [6, 11], attackRange: 1.7, windup: 0.45, cooldown: 1.3, moveSpeed: 3.4,
    aggression: 'hostile', detectRange: 16, model: 'crawler', color: 0xf0c0c8, color2: 0xff6080, scale: 1.25,
    loot: [{ item: 'ing_saltbloom', chance: 0.8 }, { item: 'ing_crawler_meat', chance: 0.5 }], resist: { fire: 0.5, physical: 0.2 },
    description: 'A crawler that has eaten so much red salt it has started to become it.' },
  { id: 'root_lasher', name: 'Root Lasher', level: 6, health: 65, damage: [7, 14], attackRange: 3.0, windup: 0.8, cooldown: 1.8, moveSpeed: 2.0,
    aggression: 'hostile', detectRange: 14, model: 'shambler', color: 0x5a4030, color2: 0x80a040, scale: 1.25,
    loot: [{ item: 'ing_bloodmoss', chance: 0.7 }, { item: 'ing_glowcap', chance: 0.4 }], resist: { fire: -0.5, poison: 0.6 } },
  { id: 'marrow_knight', name: 'Marrow Knight', level: 8, health: 85, damage: [9, 16], attackRange: 2.2, windup: 0.6, cooldown: 1.5, moveSpeed: 3.2,
    aggression: 'hostile', detectRange: 18, model: 'humanoid', color: 0xe0d8c0, color2: 0x403830,
    loot: [{ item: 'arrow_bone', chance: 0.6, min: 2, max: 6 }, { item: 'misc_bone_fetish', chance: 0.4 }], gold: [5, 25], resist: { poison: 1, frost: 0.3 },
    description: 'Choir guardians, sealed in with what they guarded. Their hymns are all one word now.' },
  { id: 'drowned_sailor', name: 'Drowned Sailor', level: 4, health: 42, damage: [5, 10], attackRange: 2.0, windup: 0.6, cooldown: 1.5, moveSpeed: 3.0,
    aggression: 'hostile', detectRange: 15, model: 'humanoid', color: 0x3a4a48, color2: 0x6a5a40, dream: true,
    loot: [{ item: 'smoked_herring', chance: 0.4 }, { item: 'ing_kelp', chance: 0.6 }], gold: [2, 10],
    description: 'Crew of the Grey Mercy. The sea gave them back too, but not all the way.' },
  // valve guardians (bosses)
  { id: 'valve_keeper_salt', name: 'The Red Valve-Keeper', level: 9, health: 230, damage: [12, 22], attackRange: 2.8, windup: 1.0, cooldown: 2.0, moveSpeed: 2.6,
    aggression: 'hostile', detectRange: 22, model: 'golem', color: 0xe8a0a0, color2: 0xff3030, scale: 1.7,
    ranged: { spell: 'creature_salt_flare', range: 18, cooldown: 4 }, resist: { fire: 0.8, poison: 1 }, loot: [{ item: 'ing_dreamsalt', chance: 1, min: 3, max: 5 }] },
  { id: 'spore_mother', name: 'The Spore Mother', level: 10, health: 260, damage: [12, 20], attackRange: 3.2, windup: 1.0, cooldown: 2.0, moveSpeed: 1.6,
    aggression: 'hostile', detectRange: 20, model: 'shambler', color: 0x7a4a9a, color2: 0x60ffc0, scale: 2.1,
    ranged: { spell: 'creature_spore_puff', range: 14, cooldown: 3.5 }, dream: true, resist: { poison: 1, fire: -0.3 }, loot: [{ item: 'ing_shambler_spore', chance: 1, min: 3, max: 6 }] },
  { id: 'hollow_cantor', name: 'The Hollow Cantor', level: 11, health: 240, damage: [11, 18], attackRange: 2.4, windup: 0.7, cooldown: 1.6, moveSpeed: 3.0,
    aggression: 'hostile', detectRange: 24, model: 'wraith', color: 0xe8e0d0, color2: 0xffd060, scale: 1.8,
    ranged: { spell: 'creature_wraith_bolt', range: 22, cooldown: 2.8 }, dream: true, resist: { frost: 0.8, physical: 0.35 }, loot: [{ item: 'ing_wraith_dust', chance: 1, min: 3, max: 5 }] },
];

export const NPCS2: NpcDef[] = [
  {
    id: 'captain_hesse', name: 'Captain Corvan Hesse', origin: 'aurelite', calling: 'Ship\'s Captain', level: 8, disposition: 30,
    appearance: { skin: 0xc89a78, hair: 0x8a8a88, outfit: 0x2a3a48, outfit2: 0x4a3a30, hat: 'cap', build: 'broad', beard: true },
    equipment: ['captains_cutlass', 'fisher_coat'],
    inventory: [{ item: 'key_hesse_chest', count: 1 }],
    location: { cell: 'int_gullrock', pos: [2.5, -3.5], yaw: 0 },
  },
];
