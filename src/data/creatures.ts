import { CREATURES3 } from './act3/content';
import { CREATURES2 } from './act2/content';
import type { CreatureDef, FactionDef } from './types';

export const CREATURES: CreatureDef[] = [
  {
    id: 'salt_crawler', name: 'Salt Crawler', level: 1, health: 22, damage: [2, 5], attackRange: 1.6, windup: 0.45, cooldown: 1.3,
    moveSpeed: 3.2, aggression: 'hostile', detectRange: 14, model: 'crawler', color: 0xc05a3a, color2: 0xe8c0a0, scale: 1,
    loot: [{ item: 'ing_crawler_meat', chance: 0.8, min: 1, max: 2 }], resist: { fire: 0.2 },
    description: 'Shore scavenger with a shell crusted in red salt. It pinches hard and sideways.',
  },
  {
    id: 'brine_leech', name: 'Brine Leech', level: 1, health: 14, damage: [1, 4], attackRange: 1.3, windup: 0.5, cooldown: 1.6,
    moveSpeed: 2.0, aggression: 'hostile', detectRange: 10, model: 'leech', color: 0x3a4a3a, color2: 0x8a2030, scale: 1,
    loot: [{ item: 'ing_leech_bile', chance: 0.7 }],
  },
  {
    id: 'bone_tick', name: 'Bone Tick', level: 2, health: 18, damage: [3, 6], attackRange: 1.3, windup: 0.3, cooldown: 1.0,
    moveSpeed: 4.6, aggression: 'hostile', detectRange: 16, model: 'tick', color: 0xd8d0b8, color2: 0x701820, scale: 0.9,
    loot: [{ item: 'ing_tick_ichor', chance: 0.7 }],
  },
  {
    id: 'pallid_moth', name: 'Pallid Moth', level: 2, health: 16, damage: [2, 4], attackRange: 1.8, windup: 0.5, cooldown: 1.4,
    moveSpeed: 3.8, aggression: 'neutral', detectRange: 12, model: 'moth', color: 0xe8e4f0, color2: 0x8070a0, scale: 1,
    loot: [{ item: 'ing_moth_dust', chance: 0.9 }], dream: true,
  },
  {
    id: 'carrion_kite', name: 'Carrion Kite', level: 3, health: 28, damage: [4, 8], attackRange: 1.8, windup: 0.4, cooldown: 1.2,
    moveSpeed: 5.0, aggression: 'hostile', detectRange: 20, model: 'kite', color: 0x3a3040, color2: 0xc0a080, scale: 1.1,
    loot: [{ item: 'ing_kite_feather', chance: 0.85, min: 1, max: 3 }],
  },
  {
    id: 'spore_shambler', name: 'Spore Shambler', level: 3, health: 50, damage: [6, 12], attackRange: 2.2, windup: 0.9, cooldown: 2.0,
    moveSpeed: 1.8, aggression: 'hostile', detectRange: 12, model: 'shambler', color: 0x6a4a8a, color2: 0x40c0a0, scale: 1.15,
    ranged: { spell: 'creature_spore_puff', range: 10, cooldown: 6 },
    loot: [{ item: 'ing_shambler_spore', chance: 0.9, min: 1, max: 2 }, { item: 'ing_glowcap', chance: 0.4 }], resist: { fire: -0.5, poison: 0.8 }, dream: true,
  },
  {
    id: 'weald_stalker', name: 'Weald Stalker', level: 4, health: 36, damage: [5, 10], attackRange: 1.8, windup: 0.35, cooldown: 1.1,
    moveSpeed: 6.0, aggression: 'hostile', detectRange: 22, model: 'stalker', color: 0x2a3a4a, color2: 0x80ffe0, scale: 1,
    loot: [{ item: 'ing_hound_tooth', chance: 0.5 }], flees: 0.2,
  },
  {
    id: 'dreamrot_hound', name: 'Dreamrot Hound', level: 4, health: 40, damage: [5, 11], attackRange: 1.8, windup: 0.4, cooldown: 1.2,
    moveSpeed: 5.6, aggression: 'hostile', detectRange: 22, model: 'hound', color: 0x5a2030, color2: 0xff60a0, scale: 1,
    loot: [{ item: 'ing_hound_tooth', chance: 0.8, min: 1, max: 2 }], dream: true,
  },
  {
    id: 'salt_bandit', name: 'Salt Bandit', level: 3, health: 45, damage: [4, 10], attackRange: 2.0, windup: 0.55, cooldown: 1.4,
    moveSpeed: 3.8, aggression: 'hostile', detectRange: 18, model: 'humanoid', color: 0x6a4030, color2: 0xa08060, scale: 1,
    loot: [{ item: 'iron_dagger', chance: 0.3 }, { item: 'hide_jerkin', chance: 0.2 }, { item: 'smoked_herring', chance: 0.4 }, { item: 'ing_dreamsalt', chance: 0.25 }],
    gold: [3, 18], flees: 0.15,
  },
  {
    id: 'bandit_archer', name: 'Salt Bandit Archer', level: 3, health: 36, damage: [3, 7], attackRange: 1.8, windup: 0.5, cooldown: 1.4,
    moveSpeed: 3.6, aggression: 'hostile', detectRange: 26, model: 'humanoid', color: 0x5a5030, color2: 0x8a7050, scale: 1,
    ranged: { spell: 'arrow', range: 26, cooldown: 2.4 },
    loot: [{ item: 'arrow_iron', chance: 0.9, min: 2, max: 8 }, { item: 'hunting_bow', chance: 0.15 }], gold: [2, 12],
  },
  {
    id: 'dust_wraith', name: 'Dust Wraith', level: 5, health: 42, damage: [6, 10], attackRange: 2.0, windup: 0.6, cooldown: 1.5,
    moveSpeed: 3.2, aggression: 'hostile', detectRange: 20, model: 'wraith', color: 0xd8b0a0, color2: 0xff7040, scale: 1,
    ranged: { spell: 'creature_salt_flare', range: 18, cooldown: 4 },
    loot: [{ item: 'ing_saltbloom', chance: 0.7, min: 1, max: 2 }], resist: { fire: 0.75, physical: 0.25 },
  },
  {
    id: 'sleepwalker', name: 'Sleepwalker', level: 5, health: 55, damage: [7, 13], attackRange: 2.0, windup: 0.8, cooldown: 1.8,
    moveSpeed: 2.4, aggression: 'hostile', detectRange: 14, model: 'humanoid', color: 0x8a8090, color2: 0x502040, scale: 1.05,
    loot: [{ item: 'ing_dreamsalt', chance: 0.3 }, { item: 'misc_bone_fetish', chance: 0.3 }], gold: [0, 8], dream: true,
    description: 'Someone who fell asleep in the Heartwound and never woke. They still walk. They still remember their name, sometimes.',
  },
  {
    id: 'marrow_wraith', name: 'Marrow Wraith', level: 7, health: 65, damage: [8, 14], attackRange: 2.0, windup: 0.6, cooldown: 1.5,
    moveSpeed: 3.4, aggression: 'hostile', detectRange: 24, model: 'wraith', color: 0xe8e0d0, color2: 0x7040ff, scale: 1.2,
    ranged: { spell: 'creature_wraith_bolt', range: 20, cooldown: 3.5 },
    loot: [{ item: 'ing_wraith_dust', chance: 0.9, min: 1, max: 2 }], resist: { frost: 0.8, physical: 0.3 }, dream: true,
  },
  {
    id: 'rib_golem', name: 'Ossuary Warden', level: 8, health: 180, damage: [12, 22], attackRange: 2.8, windup: 1.1, cooldown: 2.2,
    moveSpeed: 2.6, aggression: 'hostile', detectRange: 20, model: 'golem', color: 0xe0d8c0, color2: 0xff4020, scale: 1.6,
    loot: [{ item: 'ing_wraith_dust', chance: 1, min: 2, max: 3 }], resist: { poison: 1, frost: 0.4 },
    description: 'A guardian stitched together from rib-bone and old prayers.',
  },
  {
    id: 'phantom', name: 'Phantom', level: 1, health: 1, damage: [0, 0], attackRange: 1.8, windup: 0.6, cooldown: 1.2,
    moveSpeed: 4.2, aggression: 'hostile', detectRange: 40, model: 'wraith', color: 0x302040, color2: 0xff00ff, scale: 1,
    dream: true, description: 'It is not there. It is not there. It is not there.',
  },
];

CREATURES.push(...CREATURES2, ...CREATURES3);
export const CREATURE_BY_ID: Record<string, CreatureDef> = Object.fromEntries(CREATURES.map((c) => [c.id, c]));

export const FACTIONS: FactionDef[] = [
  {
    id: 'choir', name: 'Choir of the Long Breath', color: 0xd8c890,
    description: 'Priest-singers of Ribhold who keep the Sleeper dreaming gently. They want it never to wake.',
    ranks: ['Listener', 'Hummer', 'Chorister', 'Cantor', 'Precentor', 'Voice of the Long Breath'],
    enemies: ['hollowkin'],
  },
  {
    id: 'wardens', name: 'Salt Wardens', color: 0x8a3028,
    description: 'The Concordat garrison: law, chains and the dreamsalt trade. They mean to harvest the heart.',
    ranks: ['Tithe-Hand', 'Pikeman', 'Sergeant', 'Lieutenant', 'Salt-Captain', 'Warden-General'],
    enemies: ['quiet_hands'],
  },
  {
    id: 'hollowkin', name: 'The Hollowkin', color: 0x9080c0,
    description: 'The island-born, half-dreaming. They believe they are the Sleeper\'s dreams, and want it to wake.',
    ranks: ['Stranger', 'Moth-Friend', 'Spore-Sib', 'Dreamer', 'Seer', 'Elder Dreamer'],
    enemies: ['choir'],
  },
  {
    id: 'quiet_hands', name: 'The Quiet Hands', color: 0x405060,
    description: 'Brinewick smugglers who move dreamsalt under the Wardens\' noses.',
    ranks: ['Lookout', 'Runner', 'Fence', 'Hand', 'Palm', 'The Fist'],
    enemies: ['wardens'],
  },
];

export const FACTION_BY_ID: Record<string, FactionDef> = Object.fromEntries(FACTIONS.map((f) => [f.id, f]));
