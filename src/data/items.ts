import { ITEMS3 } from './act3/content';
import { ITEMS2 } from './act2/content';
import type { ItemDef } from './types';

const W = (id: string, name: string, cls: 'blade' | 'blunt' | 'spear' | 'bow', model: NonNullable<ItemDef['weapon']>['model'],
  damage: [number, number], speed: number, reach: number, weight: number, value: number, color: number, extra: Partial<ItemDef> = {}): ItemDef => ({
  id, name, type: 'weapon', weight, value, icon: cls === 'bow' ? '🏹' : cls === 'blunt' ? '🔨' : cls === 'spear' ? '🔱' : '🗡️', color,
  weapon: { class: cls, model, damage, speed, reach, twoHanded: extra.weapon?.twoHanded }, ...extra,
});

const A = (id: string, name: string, slot: 'head' | 'chest' | 'legs' | 'hands' | 'feet', rating: number, wc: 'light' | 'heavy', weight: number, value: number, color: number): ItemDef => ({
  id, name, type: 'armor', weight, value, color,
  icon: slot === 'head' ? '⛑️' : slot === 'chest' ? '🛡️' : slot === 'legs' ? '👖' : slot === 'hands' ? '🧤' : '🥾',
  armor: { slot, rating, weightClass: wc },
});

const C = (id: string, name: string, slot: 'head' | 'chest' | 'legs' | 'hands' | 'feet' | 'ring' | 'amulet', weight: number, value: number, color: number, extra: Partial<ItemDef> = {}): ItemDef => ({
  id, name, type: 'clothing', weight, value, color, icon: slot === 'ring' ? '💍' : slot === 'amulet' ? '📿' : '👘', clothing: { slot }, ...extra,
});

export const ITEMS: ItemDef[] = [
  // ── Weapons ──────────────────────────────────────────────
  W('rusted_shiv', 'Rusted Shiv', 'blade', 'dagger', [2, 4], 1.6, 1.6, 2, 2, 0x8a6a50),
  W('iron_dagger', 'Iron Dagger', 'blade', 'dagger', [3, 7], 1.5, 1.7, 3, 12, 0x9aa0a8),
  W('saltsteel_dagger', 'Salt-Steel Dagger', 'blade', 'dagger', [5, 10], 1.5, 1.7, 3, 60, 0xd8a0a0),
  W('iron_shortsword', 'Iron Shortsword', 'blade', 'sword', [5, 10], 1.2, 2.0, 8, 25, 0x9aa0a8),
  W('bone_sabre', 'Bone Sabre', 'blade', 'sword', [6, 12], 1.25, 2.1, 6, 70, 0xe8e0c8),
  W('iron_longsword', 'Iron Longsword', 'blade', 'longsword', [7, 15], 1.0, 2.3, 14, 60, 0x9aa0a8),
  W('warden_blade', 'Warden\'s Blade', 'blade', 'longsword', [9, 18], 1.05, 2.3, 13, 180, 0xc8b8a0),
  W('wooden_club', 'Wooden Club', 'blunt', 'club', [3, 7], 1.1, 1.9, 6, 4, 0x6a4a30),
  W('iron_mace', 'Iron Mace', 'blunt', 'mace', [6, 13], 0.95, 2.0, 15, 40, 0x8a9098),
  W('rib_maul', 'Rib-Maul', 'blunt', 'mace', [12, 24], 0.7, 2.2, 28, 150, 0xe8e0c8, { weapon: { class: 'blunt', model: 'mace', damage: [12, 24], speed: 0.7, reach: 2.2, twoHanded: true } }),
  W('oak_staff', 'Oak Staff', 'blunt', 'staff', [4, 9], 1.0, 2.5, 8, 10, 0x7a5a38, { weapon: { class: 'blunt', model: 'staff', damage: [4, 9], speed: 1.0, reach: 2.5, twoHanded: true } }),
  W('choir_staff', 'Choir Staff', 'blunt', 'staff', [6, 12], 1.0, 2.5, 7, 120, 0xd0c090, { weapon: { class: 'blunt', model: 'staff', damage: [6, 12], speed: 1.0, reach: 2.5, twoHanded: true }, effects: [{ effect: 'restoreLucidity', magnitude: 1, duration: 0, range: 'self' }], description: 'Hums faintly. Slowly clears the mind while held.' }),
  W('fishing_spear', 'Fishing Spear', 'spear', 'spear', [4, 9], 1.0, 2.8, 7, 8, 0x8a6a40, { weapon: { class: 'spear', model: 'spear', damage: [4, 9], speed: 1.0, reach: 2.8, twoHanded: true } }),
  W('iron_spear', 'Iron Spear', 'spear', 'spear', [6, 14], 0.95, 3.0, 11, 35, 0x9aa0a8, { weapon: { class: 'spear', model: 'spear', damage: [6, 14], speed: 0.95, reach: 3.0, twoHanded: true } }),
  W('hollowkin_glaive', 'Hollowkin Glaive', 'spear', 'spear', [9, 19], 0.95, 3.1, 9, 160, 0xb8b0d8, { weapon: { class: 'spear', model: 'spear', damage: [9, 19], speed: 0.95, reach: 3.1, twoHanded: true } }),
  W('hunting_bow', 'Hunting Bow', 'bow', 'bow', [3, 8], 1.0, 0, 5, 30, 0x7a5a38, { weapon: { class: 'bow', model: 'bow', damage: [3, 8], speed: 1.0, reach: 0, twoHanded: true } }),
  W('crawler_bow', 'Crawler-Shell Bow', 'bow', 'bow', [5, 12], 1.0, 0, 6, 90, 0xc05a3a, { weapon: { class: 'bow', model: 'bow', damage: [5, 12], speed: 1.0, reach: 0, twoHanded: true } }),
  W('warden_longbow', 'Warden Longbow', 'bow', 'bow', [7, 16], 0.9, 0, 8, 200, 0x5a4030, { weapon: { class: 'bow', model: 'bow', damage: [7, 16], speed: 0.9, reach: 0, twoHanded: true } }),

  // ── Ammo ──
  { id: 'arrow_iron', name: 'Iron Arrow', type: 'ammo', weight: 0.1, value: 1, icon: '➶', ammo: { damage: [2, 5] }, color: 0x9aa0a8 },
  { id: 'arrow_bone', name: 'Bone Arrow', type: 'ammo', weight: 0.1, value: 2, icon: '➶', ammo: { damage: [3, 7] }, color: 0xe8e0c8 },
  { id: 'arrow_salt', name: 'Salt-Tipped Arrow', type: 'ammo', weight: 0.1, value: 4, icon: '➶', ammo: { damage: [4, 9] }, color: 0xd8a0a0 },

  // ── Armour ──
  A('hide_cap', 'Hide Cap', 'head', 3, 'light', 1, 6, 0x8a6a48),
  A('hide_jerkin', 'Hide Jerkin', 'chest', 6, 'light', 6, 20, 0x8a6a48),
  A('hide_leggings', 'Hide Leggings', 'legs', 4, 'light', 4, 12, 0x7a5a40),
  A('hide_gloves', 'Hide Gloves', 'hands', 2, 'light', 1, 5, 0x7a5a40),
  A('hide_boots', 'Hide Boots', 'feet', 3, 'light', 2, 8, 0x6a4a30),
  A('crawler_helm', 'Crawler-Shell Helm', 'head', 6, 'light', 2, 40, 0xc05a3a),
  A('crawler_cuirass', 'Crawler-Shell Cuirass', 'chest', 12, 'light', 9, 110, 0xc05a3a),
  A('crawler_greaves', 'Crawler-Shell Greaves', 'legs', 8, 'light', 6, 70, 0xb05030),
  A('iron_helm', 'Iron Helm', 'head', 8, 'heavy', 5, 35, 0x8a9098),
  A('iron_cuirass', 'Iron Cuirass', 'chest', 16, 'heavy', 25, 120, 0x8a9098),
  A('iron_greaves', 'Iron Greaves', 'legs', 11, 'heavy', 15, 70, 0x8a9098),
  A('iron_gauntlets', 'Iron Gauntlets', 'hands', 5, 'heavy', 5, 25, 0x8a9098),
  A('iron_boots', 'Iron Boots', 'feet', 6, 'heavy', 8, 30, 0x7a8088),
  A('warden_helm', 'Warden Helm', 'head', 11, 'heavy', 5, 120, 0xb8a080),
  A('warden_cuirass', 'Warden Cuirass', 'chest', 22, 'heavy', 24, 380, 0xb8a080),
  { id: 'driftwood_buckler', name: 'Driftwood Buckler', type: 'armor', weight: 4, value: 8, icon: '🛡️', color: 0x8a7458, shield: { rating: 5, weightClass: 'light' } },
  { id: 'crawler_shield', name: 'Crawler-Shell Shield', type: 'armor', weight: 6, value: 70, icon: '🛡️', color: 0xc05a3a, shield: { rating: 10, weightClass: 'light' } },
  { id: 'iron_shield', name: 'Iron Shield', type: 'armor', weight: 14, value: 60, icon: '🛡️', color: 0x8a9098, shield: { rating: 14, weightClass: 'heavy' } },

  // ── Clothing ──
  C('tithe_rags', 'Tithe Rags', 'chest', 1, 1, 0x7a7068, { description: 'Grey sackcloth stamped with a Concordat number. Yours.' }),
  C('tithe_trousers', 'Tithe Trousers', 'legs', 1, 1, 0x6a6058),
  C('worn_shoes', 'Worn Shoes', 'feet', 1, 1, 0x4a3a30),
  C('fisher_coat', 'Fisher\'s Oilcoat', 'chest', 3, 15, 0x3a5a58),
  C('choir_robe', 'Choir Robe', 'chest', 2, 45, 0xd8ccb0),
  C('hollowkin_wrap', 'Hollowkin Wrap', 'chest', 1, 30, 0x8070a0),
  C('warden_tabard', 'Warden Tabard', 'chest', 2, 25, 0x8a3028),
  C('copper_ring', 'Copper Ring', 'ring', 0.1, 15, 0xc07840),
  C('ring_of_mending', 'Ring of Slow Mending', 'ring', 0.1, 250, 0x60ff90, { effects: [{ effect: 'restoreHealth', magnitude: 0.5, duration: 0, range: 'self' }], description: 'Constant effect: slowly restores health.' }),
  C('amulet_lidless', 'Amulet of the Lidless', 'amulet', 0.2, 300, 0xb040c0, { effects: [{ effect: 'nightEye', magnitude: 30, duration: 0, range: 'self' }], description: 'Constant effect: Night-Eye.' }),
  C('moth_charm', 'Moth-Wing Charm', 'amulet', 0.1, 180, 0xe0e0f0, { effects: [{ effect: 'feather', magnitude: 25, duration: 0, range: 'self' }], description: 'Constant effect: Feather 25.' }),

  // ── Potions ──
  { id: 'potion_heal_minor', name: 'Draught of Mending', type: 'potion', weight: 0.5, value: 15, icon: '🧪', color: 0xd03030, effects: [{ effect: 'restoreHealth', magnitude: 30, duration: 0, range: 'self' }] },
  { id: 'potion_heal', name: 'Strong Draught of Mending', type: 'potion', weight: 0.5, value: 45, icon: '🧪', color: 0xff3030, effects: [{ effect: 'restoreHealth', magnitude: 70, duration: 0, range: 'self' }] },
  { id: 'potion_magicka_minor', name: 'Draught of Focus', type: 'potion', weight: 0.5, value: 20, icon: '🧪', color: 0x3060d0, effects: [{ effect: 'restoreMagicka', magnitude: 30, duration: 0, range: 'self' }] },
  { id: 'potion_stamina', name: 'Draught of Wind', type: 'potion', weight: 0.5, value: 10, icon: '🧪', color: 0xd0c030, effects: [{ effect: 'restoreStamina', magnitude: 60, duration: 0, range: 'self' }] },
  { id: 'potion_waking', name: 'Waking Draught', type: 'potion', weight: 0.5, value: 25, icon: '🧪', color: 0xf0f0f0, effects: [{ effect: 'restoreLucidity', magnitude: 35, duration: 0, range: 'self' }], description: 'Bitter. Smells of salt and burnt hair. It brings you all the way back.' },
  { id: 'potion_feather', name: 'Feather Tonic', type: 'potion', weight: 0.5, value: 20, icon: '🧪', color: 0xe0f0ff, effects: [{ effect: 'feather', magnitude: 60, duration: 120, range: 'self' }] },
  { id: 'potion_waterwalk', name: 'Strider\'s Tonic', type: 'potion', weight: 0.5, value: 40, icon: '🧪', color: 0x60c0ff, effects: [{ effect: 'waterWalking', magnitude: 1, duration: 90, range: 'self' }] },
  { id: 'potion_levitate', name: 'Moth-Dust Elixir', type: 'potion', weight: 0.5, value: 90, icon: '🧪', color: 0xd0e8ff, effects: [{ effect: 'levitate', magnitude: 1, duration: 30, range: 'self' }] },

  // ── Wards and weapon coatings ──
  { id: 'potion_ward_fire', name: 'Ember Ward', type: 'potion', weight: 0.5, value: 30, icon: '🧪', color: 0xff9a60, effects: [{ effect: 'resistFire', magnitude: 50, duration: 120, range: 'self' }] },
  { id: 'potion_ward_frost', name: 'Rime Ward', type: 'potion', weight: 0.5, value: 30, icon: '🧪', color: 0xb0e8ff, effects: [{ effect: 'resistFrost', magnitude: 50, duration: 120, range: 'self' }] },
  { id: 'potion_ward_shock', name: 'Still Ward', type: 'potion', weight: 0.5, value: 30, icon: '🧪', color: 0xe0c8ff, effects: [{ effect: 'resistShock', magnitude: 50, duration: 120, range: 'self' }] },
  { id: 'potion_ward_poison', name: 'Clean-Blood Tonic', type: 'potion', weight: 0.5, value: 30, icon: '🧪', color: 0xa8e088, effects: [{ effect: 'resistPoison', magnitude: 50, duration: 120, range: 'self' }] },
  { id: 'coat_saltfire', name: 'Saltfire Oil', type: 'potion', weight: 0.3, value: 35, icon: '☠️', color: 0xff6a20, effects: [{ effect: 'fireDamage', magnitude: 7, duration: 0, range: 'touch' }], description: 'Rub it on a blade or arrowheads. Keep it away from lamps.' },
  { id: 'coat_leech', name: 'Leech Venom', type: 'potion', weight: 0.3, value: 35, icon: '☠️', color: 0x7ad04a, effects: [{ effect: 'poison', magnitude: 2, duration: 5, range: 'touch' }], description: 'Weapon coating pressed from brine leeches.' },
  { id: 'coat_rime', name: 'Rime Oil', type: 'potion', weight: 0.3, value: 35, icon: '☠️', color: 0x8fd8ff, effects: [{ effect: 'frostDamage', magnitude: 6, duration: 0, range: 'touch' }], description: 'Weapon coating. The jar is always cold.' },

  // ── Food ──
  { id: 'smoked_herring', name: 'Smoked Herring', type: 'food', weight: 0.3, value: 2, icon: '🐟', effects: [{ effect: 'restoreHealth', magnitude: 5, duration: 0, range: 'self' }, { effect: 'restoreStamina', magnitude: 10, duration: 0, range: 'self' }] },
  { id: 'salt_bread', name: 'Salt Bread', type: 'food', weight: 0.4, value: 2, icon: '🍞', effects: [{ effect: 'restoreStamina', magnitude: 20, duration: 0, range: 'self' }] },
  { id: 'grub_cake', name: 'Grub Cake', type: 'food', weight: 0.3, value: 3, icon: '🥮', effects: [{ effect: 'restoreHealth', magnitude: 8, duration: 0, range: 'self' }] },
  { id: 'brine_ale', name: 'Brine Ale', type: 'food', weight: 1, value: 4, icon: '🍺', effects: [{ effect: 'fortifyAttribute', attribute: 'strength', magnitude: 5, duration: 60, range: 'self' }, { effect: 'restoreLucidity', magnitude: 5, duration: 0, range: 'self' }] },
  { id: 'spore_wine', name: 'Spore Wine', type: 'food', weight: 1, value: 12, icon: '🍷', effects: [{ effect: 'restoreMagicka', magnitude: 15, duration: 0, range: 'self' }, { effect: 'drainLucidity', magnitude: 5, duration: 0, range: 'self' }] },

  // ── Ingredients ──
  { id: 'ing_glowcap', name: 'Glowcap', type: 'ingredient', weight: 0.1, value: 3, icon: '🍄', color: 0x90ffd0, ingredientEffects: ['light', 'restoreMagicka', 'nightEye', 'drainLucidity'], description: 'A small mushroom that glows pale green. Lamp-keepers burn its oil.' },
  { id: 'ing_crawler_meat', name: 'Crawler Meat', type: 'ingredient', weight: 0.5, value: 2, icon: '🦀', ingredientEffects: ['restoreHealth', 'fortifyAttribute', 'damageStamina', 'swiftSwim'], ingredientAttribute: 'strength' },
  { id: 'ing_saltbloom', name: 'Saltbloom', type: 'ingredient', weight: 0.1, value: 5, icon: '❄️', color: 0xffd0d0, ingredientEffects: ['restoreLucidity', 'fireDamage', 'restoreStamina', 'shield'] },
  { id: 'ing_bloodmoss', name: 'Bloodmoss', type: 'ingredient', weight: 0.1, value: 3, icon: '🌿', color: 0xa02020, ingredientEffects: ['restoreHealth', 'poison', 'fortifyHealth', 'restoreStamina'] },
  { id: 'ing_pale_reed', name: 'Pale Reed', type: 'ingredient', weight: 0.1, value: 2, icon: '🌾', ingredientEffects: ['waterWalking', 'swiftSwim', 'restoreLucidity', 'feather'] },
  { id: 'ing_leech_bile', name: 'Leech Bile', type: 'ingredient', weight: 0.2, value: 4, icon: '💧', ingredientEffects: ['poison', 'restoreMagicka', 'drainLucidity', 'burden'] },
  { id: 'ing_kite_feather', name: 'Kite Feather', type: 'ingredient', weight: 0.1, value: 6, icon: '🪶', ingredientEffects: ['feather', 'jump', 'levitate', 'restoreStamina'] },
  { id: 'ing_wraith_dust', name: 'Wraith Dust', type: 'ingredient', weight: 0.1, value: 25, icon: '✨', ingredientEffects: ['dreamwalk', 'frostDamage', 'restoreMagicka', 'detectLife'] },
  { id: 'ing_shambler_spore', name: 'Shambler Spore', type: 'ingredient', weight: 0.1, value: 5, icon: '🟣', ingredientEffects: ['damageStamina', 'calm', 'restoreHealth', 'nightEye'] },
  { id: 'ing_tick_ichor', name: 'Tick Ichor', type: 'ingredient', weight: 0.2, value: 4, icon: '🩸', ingredientEffects: ['speed', 'jump', 'poison', 'fortifyAttribute'], ingredientAttribute: 'agility' },
  { id: 'ing_dreamsalt', name: 'Dreamsalt', type: 'ingredient', weight: 0.1, value: 60, icon: '🔻', color: 0xff3040, ingredientEffects: ['restoreMagicka', 'levitate', 'drainLucidity', 'fortifyAttribute'], ingredientAttribute: 'intellect', description: 'Crimson crystals of the Sleeper\'s blood. Illegal to carry without a Warden seal.' },
  { id: 'ing_kelp', name: 'Strand Kelp', type: 'ingredient', weight: 0.2, value: 1, icon: '🌱', ingredientEffects: ['restoreStamina', 'waterWalking', 'swiftSwim', 'restoreHealth'] },
  { id: 'ing_gull_egg', name: 'Gull Egg', type: 'ingredient', weight: 0.2, value: 2, icon: '🥚', ingredientEffects: ['restoreStamina', 'fortifyHealth', 'jump', 'light'] },
  { id: 'ing_hound_tooth', name: 'Hound Tooth', type: 'ingredient', weight: 0.1, value: 8, icon: '🦷', ingredientEffects: ['frenzy', 'fortifyAttribute', 'shield', 'speed'], ingredientAttribute: 'strength' },
  { id: 'ing_moth_dust', name: 'Moth Dust', type: 'ingredient', weight: 0.1, value: 10, icon: '🦋', ingredientEffects: ['levitate', 'light', 'calm', 'restoreLucidity'] },

  // ── Tools ──
  { id: 'mortar_pestle', name: 'Apprentice Mortar & Pestle', type: 'tool', weight: 2, value: 20, icon: '⚗️', tool: 'mortar', description: 'Use to brew potions from ingredients.' },

  // ── Misc ──
  { id: 'gold', name: 'Tooth-Coin', type: 'gold', weight: 0, value: 1, icon: '🪙' },
  { id: 'misc_dreamsalt_satchel', name: 'Smuggler\'s Satchel', type: 'misc', weight: 2, value: 0, icon: '👝', questItem: true, description: 'Oilcloth satchel heavy with red crystals. Stitched with a small hand-shape.' },
  { id: 'misc_tuning_bone', name: 'The Tuning Bone', type: 'misc', weight: 1, value: 0, icon: '🦴', questItem: true, description: 'A forked bone, cold as deep water. Pressed to your ear, it hums with a slow, enormous rhythm.' },
  { id: 'misc_tithe_writ', name: 'Tithe Writ', type: 'misc', weight: 0, value: 0, icon: '📜', questItem: true, description: 'Your Concordat convict number and sentence: "Twenty years labour, Vhal." Water-stained.' },
  { id: 'misc_lamp_oil', name: 'Lamp Oil', type: 'misc', weight: 1, value: 5, icon: '🫙' },
  { id: 'misc_candle', name: 'Tallow Candle', type: 'misc', weight: 0.2, value: 1, icon: '🕯️' },
  { id: 'misc_cup', name: 'Tin Cup', type: 'misc', weight: 0.3, value: 1, icon: '🥤' },
  { id: 'misc_bone_fetish', name: 'Bone Fetish', type: 'misc', weight: 0.3, value: 12, icon: '🪬' },
  { id: 'misc_net', name: 'Mended Net', type: 'misc', weight: 3, value: 6, icon: '🕸️' },
  { id: 'misc_salt_chunk', name: 'Raw Red Salt', type: 'misc', weight: 2, value: 8, icon: '🧂' },
  { id: 'key_pell_cellar', name: 'Pell\'s Cellar Key', type: 'key', weight: 0, value: 0, icon: '🗝️' },
  { id: 'key_ossuary', name: 'Ossuary Key', type: 'key', weight: 0, value: 0, icon: '🗝️', description: 'Heavy bronze key, green with age, carved with a rib.' },
  { id: 'key_bandit_chest', name: 'Rusty Strongbox Key', type: 'key', weight: 0, value: 0, icon: '🗝️' },
  { id: 'key_warden_hall', name: 'Warden Hall Key', type: 'key', weight: 0, value: 0, icon: '🗝️' },

  // ── Books (contents in books.ts) ──
  { id: 'book_fall_of_sleeper', name: 'The Fall of the Sleeper', type: 'book', weight: 1, value: 20, icon: '📕', book: 'fall_of_sleeper' },
  { id: 'book_tithes_primer', name: 'A Tithe\'s Primer', type: 'book', weight: 1, value: 5, icon: '📗', book: 'tithes_primer' },
  { id: 'book_notes_dreamrot', name: 'Notes on Dreamrot', type: 'book', weight: 1, value: 30, icon: '📘', book: 'notes_dreamrot', skillBook: 'dreamweaving' },
  { id: 'book_moth_riders', name: 'Song of the Moth-Riders', type: 'book', weight: 1, value: 15, icon: '📙', book: 'moth_riders' },
  { id: 'book_seven_cuts', name: 'Seven Cuts', type: 'book', weight: 1, value: 40, icon: '📕', book: 'seven_cuts', skillBook: 'blade' },
  { id: 'book_kitchen_weald', name: 'The Kitchen of the Weald', type: 'book', weight: 1, value: 35, icon: '📗', book: 'kitchen_weald', skillBook: 'alchemy' },
  { id: 'book_honest_liar', name: 'The Honest Liar', type: 'book', weight: 1, value: 35, icon: '📘', book: 'honest_liar', skillBook: 'speechcraft' },
  { id: 'book_hymn_first_sleep', name: 'Hymn of the First Sleep', type: 'book', weight: 1, value: 0, icon: '📜', book: 'hymn_first_sleep', questItem: true },
  { id: 'book_wardens_ledger', name: 'Warden Salt Ledger', type: 'book', weight: 1, value: 10, icon: '📒', book: 'wardens_ledger' },
  { id: 'book_grey_mercy_log', name: 'Torn Logbook of the Grey Mercy', type: 'book', weight: 1, value: 0, icon: '📓', book: 'grey_mercy_log' },
];

ITEMS.push(...ITEMS2, ...ITEMS3);
export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
