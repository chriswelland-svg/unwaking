import type { AttributeId, CallingDef, OmenDef, OriginDef, SkillDef, SkillId } from './types';

export const ATTRIBUTES: { id: AttributeId; name: string; short: string; description: string }[] = [
  { id: 'strength', name: 'Strength', short: 'STR', description: 'Melee damage, carry weight, stamina and health.' },
  { id: 'agility', name: 'Agility', short: 'AGI', description: 'Blocking, marksmanship, sneaking and balance.' },
  { id: 'endurance', name: 'Endurance', short: 'END', description: 'Health and the health gained each level.' },
  { id: 'intellect', name: 'Intellect', short: 'INT', description: 'Size of your magicka pool; alchemy strength.' },
  { id: 'willpower', name: 'Willpower', short: 'WIL', description: 'Spell success, resistance to dreamrot, stamina.' },
  { id: 'personality', name: 'Personality', short: 'PER', description: 'How strangers regard you; prices and persuasion.' },
  { id: 'speed', name: 'Speed', short: 'SPD', description: 'How fast you move.' },
  { id: 'luck', name: 'Luck', short: 'LCK', description: 'A little of everything goes your way.' },
];

export const SKILLS: SkillDef[] = [
  { id: 'blade', name: 'Blade', governs: 'agility', specialization: 'combat', description: 'Daggers, swords and sabres.' },
  { id: 'blunt', name: 'Blunt', governs: 'strength', specialization: 'combat', description: 'Clubs, maces, mauls and staves.' },
  { id: 'spear', name: 'Spear', governs: 'endurance', specialization: 'combat', description: 'Spears and glaives; long reach.' },
  { id: 'marksman', name: 'Marksman', governs: 'agility', specialization: 'stealth', description: 'Bows and arrows.' },
  { id: 'block', name: 'Block', governs: 'agility', specialization: 'combat', description: 'Turning blows aside with a shield or weapon.' },
  { id: 'heavyArmor', name: 'Heavy Armor', governs: 'endurance', specialization: 'combat', description: 'Iron and warden plate.' },
  { id: 'lightArmor', name: 'Light Armor', governs: 'agility', specialization: 'stealth', description: 'Hide and crawler-shell armour.' },
  { id: 'unarmored', name: 'Unarmored', governs: 'speed', specialization: 'magic', description: 'Dodging blows when wearing no armour.' },
  { id: 'athletics', name: 'Athletics', governs: 'speed', specialization: 'combat', description: 'Running and swimming speed.' },
  { id: 'acrobatics', name: 'Acrobatics', governs: 'strength', specialization: 'stealth', description: 'Jump height and surviving falls.' },
  { id: 'destruction', name: 'Destruction', governs: 'willpower', specialization: 'magic', description: 'Fire, frost, shock and poison.' },
  { id: 'restoration', name: 'Restoration', governs: 'willpower', specialization: 'magic', description: 'Healing and fortifying the body and mind.' },
  { id: 'alteration', name: 'Alteration', governs: 'willpower', specialization: 'magic', description: 'Bending the body: feather, leap, levitate, shields.' },
  { id: 'dreamweaving', name: 'Dreamweaving', governs: 'intellect', specialization: 'magic', description: 'Magic of the Sleeper\'s dream: light, calm, frenzy, fading.' },
  { id: 'alchemy', name: 'Alchemy', governs: 'intellect', specialization: 'magic', description: 'Brewing potions from ingredients.' },
  { id: 'speechcraft', name: 'Speechcraft', governs: 'personality', specialization: 'stealth', description: 'Persuasion: admire, intimidate, taunt.' },
  { id: 'mercantile', name: 'Mercantile', governs: 'personality', specialization: 'stealth', description: 'Better prices when buying and selling.' },
  { id: 'sneak', name: 'Sneak', governs: 'agility', specialization: 'stealth', description: 'Moving unseen; sneak-attack damage.' },
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s])) as Record<SkillId, SkillDef>;

export const ORIGINS: OriginDef[] = [
  {
    id: 'aurelite',
    name: 'Aurelite',
    description:
      'Mainlanders of the Concordat of Aurel: clerks, soldiers and debtors. Adaptable, well-spoken and used to ledgers. Most Tithes are Aurelite.',
    attributes: { personality: 10, intellect: 5, luck: 5 },
    skills: { speechcraft: 10, mercantile: 10, blade: 5, block: 5 },
    appearance: { skin: [0xe0b896, 0xc89a78, 0xa7795a], hair: [0x3b2a20, 0x6b4a2b, 0xb08a4a, 0x1a1a1a] },
  },
  {
    id: 'saltborn',
    name: 'Saltborn',
    description:
      'Children of earlier Tithes, born on the red coast. Broad, sun-cracked and stubborn. Their skin carries a faint rust tint from the salt.',
    attributes: { strength: 10, endurance: 10, intellect: -5 },
    skills: { blunt: 10, athletics: 5, heavyArmor: 10, block: 5 },
    appearance: { skin: [0xc98b6b, 0xb06e52, 0x8f5440], hair: [0x2a1810, 0x5a2e1a, 0x8a3a20] },
  },
  {
    id: 'hollowkin',
    name: 'Hollowkin',
    description:
      'Native islanders, pale as moth wings, who never fully wake. They hear the Sleeper\'s dream as a constant murmur and can step briefly into it.',
    attributes: { willpower: 10, intellect: 10, endurance: -5, strength: -5 },
    skills: { dreamweaving: 15, alchemy: 10, alteration: 5 },
    abilities: ['power_walk_the_dream'],
    appearance: { skin: [0xc7c2d6, 0xb0a9c4, 0x9b94b5], hair: [0xe8e4f0, 0x6a6080, 0x2c2838] },
  },
  {
    id: 'tidefolk',
    name: 'Tidefolk',
    description:
      'Sea-nomads of the Grey Sea archipelago. Lean, quick and at home in water. Many crew the salt barges, and some end up Tithes.',
    attributes: { agility: 10, speed: 10, willpower: -5 },
    skills: { spear: 10, acrobatics: 10, marksman: 5 },
    abilities: ['ability_tidefolk_swimmer'],
    appearance: { skin: [0x8a6a50, 0x6e5240, 0x4f3a2e], hair: [0x101010, 0x2a2a3a, 0x4a3020] },
  },
];

export const CALLINGS: CallingDef[] = [
  {
    id: 'sellsword',
    name: 'Sellsword',
    description: 'You fought for whoever paid. Steel, shields and heavy plate.',
    specialization: 'combat',
    favored: ['strength', 'endurance'],
    major: ['blade', 'block', 'heavyArmor', 'athletics', 'blunt'],
    minor: ['spear', 'marksman', 'restoration', 'mercantile', 'lightArmor'],
    startingItems: ['iron_shortsword', 'driftwood_buckler', 'potion_heal_minor'],
  },
  {
    id: 'pilgrim',
    name: 'Pilgrim',
    description: 'You walked the shrine-roads with a staff and a prayer. Healing, words and a stout club.',
    specialization: 'magic',
    favored: ['willpower', 'personality'],
    major: ['restoration', 'speechcraft', 'blunt', 'dreamweaving', 'unarmored'],
    minor: ['alchemy', 'alteration', 'block', 'athletics', 'mercantile'],
    startingItems: ['wooden_club', 'potion_heal_minor', 'potion_waking'],
    startingSpells: ['spell_mend', 'spell_clear_mind', 'spell_candlewisp'],
  },
  {
    id: 'hedgemage',
    name: 'Hedge-Mage',
    description: 'Unlicensed spellcraft, the reason they chained you. Fire, feather and fading.',
    specialization: 'magic',
    favored: ['intellect', 'willpower'],
    major: ['destruction', 'alteration', 'dreamweaving', 'alchemy', 'restoration'],
    minor: ['unarmored', 'blunt', 'speechcraft', 'athletics', 'acrobatics'],
    startingItems: ['oak_staff', 'potion_magicka_minor', 'mortar_pestle'],
    startingSpells: ['spell_ember_dart', 'spell_mend', 'spell_feather', 'spell_candlewisp'],
  },
  {
    id: 'cutpurse',
    name: 'Cutpurse',
    description: 'Quick hands, quicker feet. You were caught exactly once.',
    specialization: 'stealth',
    favored: ['agility', 'speed'],
    major: ['sneak', 'blade', 'lightArmor', 'acrobatics', 'speechcraft'],
    minor: ['marksman', 'athletics', 'alchemy', 'mercantile', 'alteration'],
    startingItems: ['iron_dagger', 'hide_jerkin', 'potion_heal_minor'],
  },
  {
    id: 'strandhunter',
    name: 'Strand-Hunter',
    description: 'You lived off the coast with bow and fish-spear until the Wardens took you.',
    specialization: 'stealth',
    favored: ['agility', 'endurance'],
    major: ['marksman', 'spear', 'lightArmor', 'athletics', 'sneak'],
    minor: ['alchemy', 'block', 'acrobatics', 'restoration', 'blade'],
    startingItems: ['hunting_bow', 'arrow_iron', 'fishing_spear', 'hide_jerkin'],
  },
  {
    id: 'spellblade',
    name: 'Spellblade',
    description: 'A duellist who learned that a sword and a spark make a fine pair.',
    specialization: 'combat',
    favored: ['strength', 'intellect'],
    major: ['blade', 'destruction', 'block', 'alteration', 'lightArmor'],
    minor: ['restoration', 'athletics', 'heavyArmor', 'dreamweaving', 'spear'],
    startingItems: ['iron_shortsword', 'potion_magicka_minor'],
    startingSpells: ['spell_fire_bite', 'spell_bonecoat'],
  },
];

export const OMENS: OmenDef[] = [
  { id: 'drowned_bell', name: 'The Drowned Bell', description: 'Born while the bells rang underwater. Your magicka pool is much larger (+0.75× Intellect).', magickaMultiplier: 0.75 },
  { id: 'moth', name: 'The Moth', description: 'Once a day you may rise on dust-wings (power: Moth Flight, levitate for 20s).', spells: ['power_moth_flight'] },
  { id: 'rib', name: 'The Rib', description: 'The god\'s bones are in yours. Constant +15 Health.', spells: ['ability_rib'] },
  { id: 'lidless_eye', name: 'The Lidless Eye', description: 'You never quite close your eyes. Lucidity drains 50% slower and you see in the dark (Night-Eye ability).', spells: ['ability_lidless'], lucidityResist: 0.5 },
  { id: 'tithe', name: 'The Tithe', description: 'Born owing. Fortune evens the score: constant +10 Luck.', spells: ['ability_tithe'] },
  { id: 'open_hand', name: 'The Open Hand', description: 'Once a day you may heal 50 health (power: Open Hand). +5 Personality.', spells: ['power_open_hand', 'ability_open_hand'] },
];

export const LEVEL_UP_SKILL_UPS = 10;
export const BASE_ATTRIBUTE = 40;
export const MAJOR_SKILL_BASE = 25;
export const MINOR_SKILL_BASE = 15;
export const MISC_SKILL_BASE = 5;
