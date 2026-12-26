import { NPCS3 } from './act3/content';
import { NPCS2 } from './act2/content';
import type { NpcDef } from './types';

const SPELLS_VESNA = ['spell_emberskin', 'spell_rimeskin', 'spell_stillskin', 'spell_ember_dart', 'spell_fire_bite', 'spell_frostbloom', 'spell_spark_lash', 'spell_weald_sting', 'spell_saltfire', 'spell_wearying_touch',
  'spell_feather', 'spell_bound_leap', 'spell_wavewalk', 'spell_moth_ascent', 'spell_hasten', 'spell_bonecoat', 'spell_tidesong',
  'spell_owl_sight', 'spell_sense_living', 'spell_lull', 'spell_fade', 'spell_mark', 'spell_recall', 'spell_ox_strength',
];

export const NPCS: NpcDef[] = [
  // ─────────────── Brinewick ───────────────
  {
    id: 'maren', name: 'Old Maren', origin: 'saltborn', calling: 'Fisher', level: 4, disposition: 70, essential: true,
    appearance: { skin: 0xb07a5a, hair: 0xd8d8d0, outfit: 0x3a5a58, outfit2: 0x4a3a30, hat: 'hood', height: 0.94, build: 'slim' },
    equipment: ['fisher_coat'],
    location: { cell: 'int_maren_hut', pos: [1.0, 0.6], yaw: Math.PI * 1.25 },
  },
  {
    id: 'tobin', name: 'Tobin Gull', origin: 'saltborn', calling: 'Fisher', level: 3, disposition: 50,
    appearance: { skin: 0xb06e52, hair: 0x5a2e1a, outfit: 0x3a5a58, outfit2: 0x4a4038, build: 'broad', beard: true },
    equipment: ['fisher_coat', 'fishing_spear'],
    location: { cell: 'exterior', pos: [16, 384], yaw: Math.PI },
    nightLocation: { cell: 'int_tobin_hut', pos: [1.6, -0.6] },
    wander: 4,
  },
  {
    id: 'wenna', name: 'Wenna Lisk', origin: 'tidefolk', calling: 'Lamp-Keeper', level: 3, disposition: 50,
    appearance: { skin: 0x6e5240, hair: 0x101010, outfit: 0x6a7a8a, outfit2: 0x3a3a40, build: 'slim' },
    location: { cell: 'int_fang_light', pos: [1.2, -1.6], yaw: Math.PI },
  },
  {
    id: 'hesk', name: 'Hesk', origin: 'aurelite', calling: 'Publican', level: 4, disposition: 45,
    appearance: { skin: 0xc89a78, hair: 0x3b2a20, outfit: 0x7a4a30, outfit2: 0x5a4a38, build: 'broad', beard: true },
    location: { cell: 'int_gutted_gull', pos: [3, -3.9], yaw: 0 },
    services: ['barter'],
    barter: { gold: 300, sells: ['smoked_herring', 'salt_bread', 'brine_ale', 'spore_wine', 'grub_cake', 'potion_heal_minor', 'potion_stamina', 'potion_waking'], buys: ['food', 'potion', 'ingredient'] },
  },
  {
    id: 'pell', name: 'Pell Sorrowby', origin: 'aurelite', calling: 'Net-Mender', level: 6, disposition: 35, faction: 'quiet_hands', rank: 3,
    appearance: { skin: 0xa7795a, hair: 0x1a1a1a, outfit: 0x404850, outfit2: 0x2a2a30, hat: 'cap', build: 'slim' },
    equipment: ['iron_dagger', 'hide_jerkin'],
    inventory: [{ item: 'key_pell_cellar', count: 1 }],
    location: { cell: 'int_pell_shack', pos: [1.0, -0.6], yaw: Math.PI * 1.1 },
    services: ['barter', 'training'],
    barter: { gold: 500, sells: ['iron_dagger', 'hide_gloves', 'hide_boots', 'potion_feather', 'coat_saltfire', 'misc_lamp_oil', 'arrow_iron'], buys: ['weapon', 'armor', 'clothing', 'misc', 'ingredient', 'book', 'potion', 'food'] },
    training: ['sneak', 'acrobatics', 'mercantile'],
  },
  {
    id: 'callo', name: 'Brother Callo', origin: 'saltborn', calling: 'Wayshrine Keeper', level: 5, disposition: 55, faction: 'choir', rank: 2,
    appearance: { skin: 0xb06e52, hair: 0x2a1810, outfit: 0xd8ccb0, outfit2: 0xb0a080, hat: 'hood' },
    equipment: ['choir_robe'],
    location: { cell: 'int_brinewick_shrine', pos: [0, -2.2], yaw: 0 },
    services: ['spells', 'healing', 'training'],
    spellsForSale: ['spell_mend', 'spell_hearthbalm', 'spell_clear_mind', 'spell_second_wind', 'spell_candlewisp'],
    training: ['restoration', 'speechcraft', 'unarmored'],
  },
  {
    id: 'dace', name: 'Warden Dace', origin: 'aurelite', calling: 'Guard', level: 6, disposition: 40, faction: 'wardens', rank: 1, guard: true,
    appearance: { skin: 0xe0b896, hair: 0x6b4a2b, outfit: 0x8a3028, outfit2: 0x8a9098, hat: 'helm' },
    equipment: ['iron_helm', 'iron_cuirass', 'iron_shortsword', 'warden_tabard'],
    location: { cell: 'exterior', pos: [14, 362], yaw: Math.PI },
    wander: 3,
  },
  {
    id: 'iru', name: 'Moth-Rider Iru', origin: 'hollowkin', calling: 'Moth-Rider', level: 3, disposition: 55, faction: 'hollowkin', rank: 1,
    appearance: { skin: 0xc7c2d6, hair: 0xe8e4f0, outfit: 0x8070a0, outfit2: 0x504070, build: 'slim' },
    equipment: ['hollowkin_wrap'],
    location: { cell: 'exterior', pos: [52, 320], yaw: Math.PI },
    services: ['travel'],
    travel: [{ to: 'tp_ribhold', price: 30 }, { to: 'tp_sporewell', price: 25 }],
  },

  // ─────────────── Ribhold ───────────────
  {
    id: 'iselde', name: 'Warden-Captain Iselde Varr', origin: 'aurelite', calling: 'Salt-Captain', level: 12, disposition: 35, faction: 'wardens', rank: 4, essential: true,
    appearance: { skin: 0xe0b896, hair: 0xb08a4a, outfit: 0x8a3028, outfit2: 0xb8a080, build: 'slim', height: 1.04 },
    equipment: ['warden_cuirass', 'warden_blade'],
    inventory: [{ item: 'key_warden_hall', count: 1 }],
    location: { cell: 'int_warden_hall', pos: [1.4, -4.4], yaw: 0 },
    services: ['training'],
    training: ['blade', 'block', 'heavyArmor'],
  },
  {
    id: 'ysolde', name: 'Cantor-Mother Ysolde', origin: 'saltborn', calling: 'Cantor', level: 11, disposition: 45, faction: 'choir', rank: 4, essential: true,
    appearance: { skin: 0x8f5440, hair: 0xd8d8d0, outfit: 0xe8dcc0, outfit2: 0xc0a060, hat: 'wide', height: 0.98 },
    equipment: ['choir_robe', 'choir_staff'],
    location: { cell: 'int_choir_chapel', pos: [0, -6.0], yaw: 0 },
    services: ['spells', 'healing'],
    spellsForSale: ['spell_choir_blessing', 'spell_cleanblood', 'spell_clear_mind', 'spell_mend', 'spell_hearthbalm', 'spell_second_wind'],
  },
  {
    id: 'merrick', name: 'Merrick Tallow', origin: 'saltborn', calling: 'Smith', level: 7, disposition: 50,
    appearance: { skin: 0xb06e52, hair: 0x2a1810, outfit: 0x4a3a30, outfit2: 0x6a5040, build: 'broad', beard: true, height: 1.06 },
    location: { cell: 'int_tallow_smithy', pos: [2, -2.4], yaw: 0 },
    services: ['barter', 'training'],
    barter: {
      gold: 800,
      sells: ['wooden_club', 'iron_dagger', 'iron_shortsword', 'iron_longsword', 'iron_mace', 'iron_spear', 'iron_helm', 'iron_cuirass', 'iron_greaves', 'iron_gauntlets', 'iron_boots', 'iron_shield', 'hide_cap', 'hide_jerkin', 'hide_leggings', 'hide_boots', 'arrow_iron'],
      buys: ['weapon', 'armor', 'ammo'],
    },
    training: ['blade', 'blunt', 'heavyArmor'],
  },
  {
    id: 'vesna', name: 'Vesna Quill', origin: 'aurelite', calling: 'Spell-Seller', level: 9, disposition: 45,
    appearance: { skin: 0xc89a78, hair: 0x1a1a1a, outfit: 0x404878, outfit2: 0x8080b0, hat: 'wide', build: 'slim' },
    location: { cell: 'int_quill_spells', pos: [0, -1.8], yaw: 0 },
    services: ['spells', 'spellmaking', 'barter', 'training'],
    spellsForSale: SPELLS_VESNA,
    barter: { gold: 600, sells: ['potion_magicka_minor', 'potion_heal_minor', 'potion_feather', 'potion_waterwalk', 'potion_levitate', 'potion_ward_fire', 'potion_ward_frost', 'potion_ward_shock', 'mortar_pestle', 'book_notes_dreamrot'], buys: ['potion', 'ingredient', 'book'] },
    training: ['destruction', 'alteration', 'dreamweaving'],
  },
  {
    id: 'orrin', name: 'Orrin the Bone-Reader', origin: 'hollowkin', calling: 'Prophet', level: 2, disposition: 60,
    appearance: { skin: 0xb0a9c4, hair: 0x6a6080, outfit: 0x5a5048, outfit2: 0x3a3028, build: 'slim', beard: true },
    location: { cell: 'exterior', pos: [4, -326] },
    wander: 9,
  },
  {
    id: 'bertil', name: 'Bertil Hask', origin: 'aurelite', calling: 'Innkeeper', level: 3, disposition: 50,
    appearance: { skin: 0xe0b896, hair: 0x6b4a2b, outfit: 0x6a5a40, outfit2: 0x8a7a58, build: 'broad' },
    location: { cell: 'int_hollow_rib_inn', pos: [3.5, -3.9], yaw: 0 },
    services: ['barter'],
    barter: { gold: 250, sells: ['salt_bread', 'smoked_herring', 'grub_cake', 'brine_ale', 'spore_wine', 'potion_heal_minor'], buys: ['food', 'ingredient'] },
  },
  {
    id: 'sabe', name: 'Moth-Rider Sabe', origin: 'hollowkin', calling: 'Moth-Rider', level: 3, disposition: 55, faction: 'hollowkin', rank: 1,
    appearance: { skin: 0xb0a9c4, hair: 0x2c2838, outfit: 0x8070a0, outfit2: 0x504070 },
    equipment: ['hollowkin_wrap'],
    location: { cell: 'exterior', pos: [40, -304], yaw: Math.PI * 0.5 },
    services: ['travel'],
    travel: [{ to: 'tp_brinewick', price: 30 }, { to: 'tp_sporewell', price: 40 }],
  },
  ...[[-12, -296], [12, -296], [-14, -360], [16, -330]].map(([x, z], i): NpcDef => ({
    id: `warden_guard_${i + 1}`, name: 'Salt Warden', origin: i % 2 ? 'saltborn' : 'aurelite', calling: 'Guard', level: 7, disposition: 35,
    faction: 'wardens', rank: 1, guard: true,
    appearance: { skin: i % 2 ? 0xb06e52 : 0xd8b090, hair: 0x3b2a20, outfit: 0x8a3028, outfit2: 0x8a9098, hat: 'helm' },
    equipment: ['iron_helm', 'iron_cuirass', 'iron_greaves', i === 2 ? 'iron_spear' : 'iron_shortsword', 'warden_tabard'],
    location: { cell: 'exterior', pos: [x, z] }, wander: 5,
  })),
  {
    id: 'warden_guard_hall', name: 'Salt Warden', origin: 'aurelite', calling: 'Guard', level: 7, disposition: 35, faction: 'wardens', rank: 1, guard: true,
    appearance: { skin: 0xc89a78, hair: 0x1a1a1a, outfit: 0x8a3028, outfit2: 0x8a9098, hat: 'helm' },
    equipment: ['iron_helm', 'iron_cuirass', 'iron_shortsword'],
    location: { cell: 'int_warden_hall', pos: [-3.5, 3.0], yaw: Math.PI * 0.5 },
  },

  // ─────────────── Sporewell ───────────────
  {
    id: 'ashka', name: 'Seer Ashka Nul', origin: 'hollowkin', calling: 'Seer', level: 10, disposition: 45, faction: 'hollowkin', rank: 4, essential: true,
    appearance: { skin: 0x9b94b5, hair: 0xe8e4f0, outfit: 0x5a4070, outfit2: 0xc0b0e0, hat: 'hood', build: 'slim', height: 0.97 },
    equipment: ['hollowkin_wrap'],
    inventory: [{ item: 'key_ossuary', count: 1 }],
    location: { cell: 'int_seer_tent', pos: [0, -1.9], yaw: 0 },
    services: ['spells', 'training'],
    spellsForSale: ['spell_dream_lash', 'spell_fever_dream', 'spell_lull', 'spell_fade', 'spell_candlewisp', 'spell_sense_living', 'spell_clear_mind'],
    training: ['dreamweaving', 'alteration', 'alchemy'],
  },
  {
    id: 'thessaly', name: 'Thessaly Moth', origin: 'hollowkin', calling: 'Alchemist', level: 6, disposition: 50, faction: 'hollowkin', rank: 2,
    appearance: { skin: 0xc7c2d6, hair: 0x6a6080, outfit: 0x60809a, outfit2: 0x405060, build: 'slim' },
    location: { cell: 'int_thessaly_tent', pos: [0, -2.9], yaw: 0 },
    services: ['barter', 'training'],
    barter: {
      gold: 400,
      sells: ['mortar_pestle', 'ing_glowcap', 'ing_bloodmoss', 'ing_pale_reed', 'ing_saltbloom', 'ing_kite_feather', 'ing_shambler_spore', 'ing_moth_dust', 'ing_kelp', 'ing_gull_egg', 'potion_heal_minor', 'potion_waking', 'potion_feather', 'potion_ward_poison', 'coat_leech', 'coat_rime'],
      buys: ['ingredient', 'potion'],
    },
    training: ['alchemy', 'restoration'],
  },
  {
    id: 'kiv', name: 'Kiv', origin: 'hollowkin', calling: 'Hunter', level: 6, disposition: 40, faction: 'hollowkin', rank: 2,
    appearance: { skin: 0xb0a9c4, hair: 0x2c2838, outfit: 0x6a5040, outfit2: 0x8a6a48, build: 'slim' },
    equipment: ['hide_jerkin', 'crawler_bow'],
    location: { cell: 'exterior', pos: [-298, 40], yaw: Math.PI },
    wander: 5,
    services: ['barter', 'training'],
    barter: { gold: 450, sells: ['hunting_bow', 'crawler_bow', 'arrow_iron', 'arrow_bone', 'coat_leech', 'crawler_helm', 'crawler_cuirass', 'crawler_greaves', 'crawler_shield', 'hollowkin_glaive', 'hide_leggings', 'hide_gloves'], buys: ['weapon', 'armor', 'ammo', 'ingredient'] },
    training: ['marksman', 'spear', 'athletics'],
  },
  {
    id: 'tull', name: 'Moth-Rider Tull', origin: 'hollowkin', calling: 'Moth-Rider', level: 3, disposition: 55, faction: 'hollowkin', rank: 1,
    appearance: { skin: 0x9b94b5, hair: 0xe8e4f0, outfit: 0x8070a0, outfit2: 0x504070, beard: true },
    equipment: ['hollowkin_wrap'],
    location: { cell: 'exterior', pos: [-278, 44], yaw: -Math.PI * 0.5 },
    services: ['travel'],
    travel: [{ to: 'tp_brinewick', price: 25 }, { to: 'tp_ribhold', price: 40 }],
  },

  // ─────────────── Saltworks ───────────────
  {
    id: 'gruss', name: 'Foreman Gruss', origin: 'saltborn', calling: 'Foreman', level: 7, disposition: 35, faction: 'wardens', rank: 2,
    appearance: { skin: 0x8f5440, hair: 0x2a1810, outfit: 0x6a4a3a, outfit2: 0x8a3028, build: 'broad', beard: true },
    location: { cell: 'int_foreman_office', pos: [0.9, -2.6], yaw: 0 },
    services: ['barter', 'training'],
    barter: { gold: 350, sells: ['iron_mace', 'iron_spear', 'potion_heal_minor', 'potion_stamina', 'arrow_iron', 'salt_bread'], buys: ['misc', 'weapon', 'ingredient'] },
    training: ['blunt', 'athletics'],
  },
  ...[[306, 70], [294, 80]].map(([x, z], i): NpcDef => ({
    id: `miner_${i + 1}`, name: 'Tithe-Miner', origin: i ? 'tidefolk' : 'saltborn', calling: 'Miner', level: 2, disposition: 45,
    appearance: { skin: i ? 0x6e5240 : 0xb06e52, hair: 0x2a1810, outfit: 0x7a7068, outfit2: 0x6a6058, beard: i === 0 },
    equipment: ['tithe_rags', 'wooden_club'],
    location: { cell: 'exterior', pos: [x, z] }, wander: 6,
  })),
];

NPCS.push(...NPCS2, ...NPCS3);
export const NPC_BY_ID: Record<string, NpcDef> = Object.fromEntries(NPCS.map((n) => [n.id, n]));
