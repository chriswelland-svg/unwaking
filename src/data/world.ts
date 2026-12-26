/**
 * World layout: regions, settlements, buildings, interiors, containers, placed items, triggers,
 * travel points and fixed spawns. Coordinates are metres. North = −z, East = +x.
 * The exterior cell id is 'exterior'. Interior coordinates are local to the room (centred at 0,0),
 * and the entry door always sits on the room's +z (south) wall.
 */
import type {
  BuildingDef, ContainerDef, InteriorDef, ItemPlacement, RegionDef, SettlementDef, SpawnPoint, TravelPoint, TriggerArea,
} from './types';
import { BUILDINGS2, CONTAINERS2, INTERIORS2, PLACED_ITEMS2, ROADS2, SETTLEMENTS2, SIGNPOSTS2, SPAWN_POINTS2, TRIGGERS2 } from './act2/world2';
import { INTERIORS3, PLACED_ITEMS3, TRIGGERS3 } from './act3/world3';

export const WORLD_SIZE = 1024;      // metres, square, centred on origin
export const ISLAND_RADIUS = 460;
export const SEA_LEVEL = 0;
export const START = { cell: 'int_maren_hut', pos: [-2.0, -0.6] as [number, number], yaw: -1.95 };

export const REGIONS: RegionDef[] = [
  {
    id: 'shore', name: 'Brinewick Strand', center: [0, 330], baseHeight: 5, heightAmp: 7, roughness: 1.0,
    colors: [0x7e8c62, 0x6a7c58, 0x58684e], fogColor: 0x9aa8b0, fogNear: 40, fogFar: 260,
    props: [{ kind: 'grass', density: 14 }, { kind: 'rock', density: 1.2 }, { kind: 'deadTree', density: 0.5 }, { kind: 'kelp', density: 1.5 }, { kind: 'pale-reed', density: 1.2 }, { kind: 'shrub', density: 2 }, { kind: 'pine', density: 0.6 }],
    spawns: [{ creature: 'salt_crawler', weight: 3 }, { creature: 'brine_leech', weight: 2 }],
    spawnCount: 14, ambience: 'shore',
  },
  {
    id: 'salt', name: 'Redsalt Pans', center: [320, 20], baseHeight: 8, heightAmp: 3, roughness: 0.6,
    colors: [0xd89a8a, 0xe8d0c8, 0xb05a4a], fogColor: 0xd8b0a8, fogNear: 50, fogFar: 300,
    props: [{ kind: 'saltCrystal', density: 2.5 }, { kind: 'rock', density: 0.6 }, { kind: 'saltbloom', density: 0.9 }, { kind: 'bone', density: 0.5 }],
    spawns: [{ creature: 'salt_crawler', weight: 3 }, { creature: 'dust_wraith', weight: 1 }, { creature: 'salt_bandit', weight: 1 }],
    spawnCount: 16, ambience: 'salt',
  },
  {
    id: 'weald', name: 'The Mycelweald', center: [-310, 10], baseHeight: 12, heightAmp: 12, roughness: 1.3,
    colors: [0x4a3a6a, 0x3a6a6a, 0x6a5a8a], fogColor: 0x5a5a80, fogNear: 25, fogFar: 180,
    props: [{ kind: 'mushroomTree', density: 11 }, { kind: 'mushroomSmall', density: 16 }, { kind: 'glowcap', density: 1.6 }, { kind: 'grass', density: 6 }, { kind: 'rock', density: 0.6 }],
    spawns: [{ creature: 'spore_shambler', weight: 2 }, { creature: 'weald_stalker', weight: 2 }, { creature: 'pallid_moth', weight: 2 }],
    spawnCount: 18, ambience: 'weald',
  },
  {
    id: 'ribs', name: 'The Ribspine', center: [0, -320], baseHeight: 30, heightAmp: 26, roughness: 1.1,
    colors: [0x8a8880, 0xb8b4a8, 0xe8e4d8], fogColor: 0xa8acb8, fogNear: 40, fogFar: 280,
    props: [{ kind: 'ribArch', density: 0.12 }, { kind: 'vertebra', density: 0.25 }, { kind: 'boulder', density: 1.4 }, { kind: 'rock', density: 2 }, { kind: 'grass', density: 5 }, { kind: 'bloodmoss', density: 0.6 }, { kind: 'pine', density: 1.0 }],
    spawns: [{ creature: 'bone_tick', weight: 3 }, { creature: 'carrion_kite', weight: 2 }],
    spawnCount: 16, ambience: 'ribs',
  },
  {
    id: 'heart', name: 'The Heartwound', center: [0, 0], baseHeight: 22, heightAmp: 8, roughness: 1.6,
    colors: [0x3a1418, 0x6a2028, 0x8a4038], fogColor: 0x4a1a28, fogNear: 10, fogFar: 120,
    props: [{ kind: 'bone', density: 2.5 }, { kind: 'deadTree', density: 1.0 }, { kind: 'bloodmoss', density: 1.2 }, { kind: 'boulder', density: 0.8 }],
    spawns: [{ creature: 'sleepwalker', weight: 3 }, { creature: 'dreamrot_hound', weight: 2 }, { creature: 'marrow_wraith', weight: 1 }],
    spawnCount: 14, dreamrot: 0.6, ambience: 'heart',
  },
];

export const CRATER = { center: [0, 0] as [number, number], radius: 95, depth: 16 };

export const SETTLEMENTS: SettlementDef[] = [
  { id: 'brinewick', name: 'Brinewick', center: [20, 340], radius: 42, height: 4 },
  { id: 'ribhold', name: 'Ribhold', center: [0, -330], radius: 58 },
  { id: 'sporewell', name: 'Sporewell', center: [-300, 30], radius: 36 },
  { id: 'saltworks', name: 'The Saltworks', center: [300, 60], radius: 40 },
  { id: 'fanglight', name: 'The Fang Light', center: [-110, 392], radius: 14, height: 4 },
  { id: 'cracked_spire', name: 'Cracked Spire Camp', center: [370, -110], radius: 22 },
  { id: 'ossuary', name: 'Ossuary of the First Rib', center: [-140, -150], radius: 14 },
];

/** Rib arches that form the great ribcage over Ribhold: [z, radius, brokenFraction, tilt] */
export const RIBCAGE = {
  x: 0,
  arches: [
    [-262, 52, 0.0, 0.10], [-290, 58, 0.0, 0.05], [-318, 62, 0.15, 0.0],
    [-346, 62, 0.0, -0.04], [-374, 58, 0.35, -0.08], [-402, 50, 0.0, -0.12],
  ] as [number, number, number, number][],
};

/** A dock: walkable platform from z0 to z1 at x, top height y. */
export const DOCKS = [
  { x: 20, z0: 388, z1: 446, width: 3.2, y: 2.4 },
];

export const BUILDINGS: BuildingDef[] = [
  // Brinewick
  { id: 'b_maren', style: 'hut', pos: [2, 330], size: [7, 6, 4], interior: 'int_maren_hut' },
  { id: 'b_tobin', style: 'hut', pos: [0, 352], size: [6, 6, 4], interior: 'int_tobin_hut' },
  { id: 'b_gull', style: 'tavern', pos: [40, 330], size: [12, 9, 5.5], interior: 'int_gutted_gull' },
  { id: 'b_pell', style: 'hut', pos: [42, 354], size: [6, 5, 3.6], interior: 'int_pell_shack', color: 0x5a5048 },
  { id: 'b_bw_shrine', style: 'shrine', pos: [20, 316], size: [6, 8, 6], interior: 'int_brinewick_shrine' },
  { id: 'b_bw_post', style: 'tower', pos: [12, 368], size: [4.5, 4.5, 8] },
  { id: 'b_bw_hut3', style: 'hut', pos: [-12, 316], size: [6, 5, 3.5], door: { locked: 100 } },
  { id: 'b_bw_hut4', style: 'hut', pos: [58, 342], size: [6, 5, 3.5], door: { locked: 100 } },
  { id: 'b_bw_roost', style: 'roost', pos: [56, 316], size: [5, 5, 9] },
  { id: 'b_fang', style: 'tower', pos: [-110, 392], size: [7, 7, 22], interior: 'int_fang_light', color: 0xe8e0c8 },
  // Ribhold
  { id: 'b_warden_hall', style: 'fort', pos: [-24, -348], size: [16, 12, 8], interior: 'int_warden_hall' },
  { id: 'b_chapel', style: 'shrine', pos: [0, -376], size: [14, 18, 13], interior: 'int_choir_chapel', color: 0xd8d0b8 },
  { id: 'b_smithy', style: 'stone', pos: [24, -346], size: [9, 8, 5], interior: 'int_tallow_smithy' },
  { id: 'b_quill', style: 'stone', pos: [26, -316], size: [8, 8, 6], interior: 'int_quill_spells', color: 0x8a90a8 },
  { id: 'b_inn', style: 'stone', pos: [-26, -314], size: [12, 9, 6], interior: 'int_hollow_rib_inn', color: 0xa89878 },
  { id: 'b_rh_house1', style: 'stone', pos: [-32, -290], size: [8, 7, 5], door: { locked: 100 } },
  { id: 'b_rh_house2', style: 'stone', pos: [30, -290], size: [8, 7, 5], door: { locked: 100 } },
  { id: 'b_rh_house3', style: 'stone', pos: [-40, -372], size: [7, 7, 5], door: { locked: 100 } },
  { id: 'b_rh_roost', style: 'roost', pos: [44, -300], size: [5, 5, 9] },
  // Sporewell
  { id: 'b_seer', style: 'tent', pos: [-314, 16], size: [8, 8, 5], interior: 'int_seer_tent', color: 0x8070a0 },
  { id: 'b_thessaly', style: 'tent', pos: [-286, 16], size: [7, 7, 4.5], interior: 'int_thessaly_tent', color: 0x60809a },
  { id: 'b_sw_tent3', style: 'tent', pos: [-302, 52], size: [6, 6, 4], door: { locked: 100 }, color: 0x7a6a50 },
  { id: 'b_sw_tent4', style: 'tent', pos: [-322, 42], size: [5, 5, 3.6], door: { locked: 100 }, color: 0x6a7a60 },
  { id: 'b_sw_roost', style: 'roost', pos: [-274, 46], size: [5, 5, 9] },
  // Saltworks
  { id: 'b_foreman', style: 'stone', pos: [290, 46], size: [9, 7, 5], interior: 'int_foreman_office', color: 0xb09080 },
  { id: 'b_bunkhouse', style: 'hut', pos: [314, 46], size: [12, 6, 4], door: { locked: 100 } },
  { id: 'b_rig1', style: 'tower', pos: [322, 78], size: [5, 5, 12], color: 0x6a4a3a },
  { id: 'b_rig2', style: 'tower', pos: [280, 82], size: [5, 5, 10], color: 0x6a4a3a },
  // Cracked Spire camp
  { id: 'b_bandit_tent1', style: 'tent', pos: [362, -102], size: [5, 5, 3.5], door: { locked: 100 }, color: 0x6a4030 },
  { id: 'b_bandit_tent2', style: 'tent', pos: [380, -118], size: [5, 5, 3.5], door: { locked: 100 }, color: 0x5a3a2a },
  // Ossuary entrance & Heart Gate
  { id: 'b_ossuary', style: 'bone', pos: [-140, -150], size: [9, 8, 8], interior: 'dng_ossuary', door: { locked: 100, key: 'key_ossuary' } },
  { id: 'b_heart_gate', style: 'bone', pos: [0, 0], size: [14, 10, 16], interior: 'dng_heart', door: { locked: 100, key: 'key_heart_gate' }, color: 0x8a3030 },
];

const WOOD = 0x2a1a10;
const STONE = 0x202028;

export const INTERIORS: InteriorDef[] = [
  {
    id: 'int_maren_hut', name: 'Maren\'s Hut', style: 'wood', size: [7, 6], height: 3.2, ambient: WOOD, bed: true,
    lights: [{ pos: [2.4, -2.0], color: 0xff9040, intensity: 2.2 }],
    furniture: [
      { kind: 'bed', pos: [-2.6, -1.6], yaw: 0 }, { kind: 'hearth', pos: [2.5, -2.3] }, { kind: 'table', pos: [0.8, -0.6] },
      { kind: 'chair', pos: [0.8, 0.4] }, { kind: 'netpile', pos: [-2.6, 1.8] }, { kind: 'chest', pos: [2.8, 1.8], container: 'chest_maren' },
      { kind: 'barrel', pos: [-0.6, -2.4] }, { kind: 'rug', pos: [-0.5, 0.5] },
    ],
    exit: { pos: [0, 2.0], yaw: 0 },
  },
  {
    id: 'int_tobin_hut', name: 'Tobin Gull\'s Hut', style: 'wood', size: [6, 6], height: 3.2, ambient: WOOD,
    lights: [{ pos: [-2.0, -2.0], color: 0xff9040 }],
    furniture: [
      { kind: 'bed', pos: [2.2, -1.6] }, { kind: 'hearth', pos: [-2.1, -2.3] }, { kind: 'table', pos: [0, -0.5] },
      { kind: 'netpile', pos: [-2.2, 1.6] }, { kind: 'barrel', pos: [2.3, 1.8], container: 'barrel_tobin' },
    ],
    exit: { pos: [0, 2.0], yaw: 0 },
  },
  {
    id: 'int_gutted_gull', name: 'The Gutted Gull', style: 'wood', size: [12, 9], height: 3.8, ambient: WOOD, bed: true,
    lights: [{ pos: [-4.5, -3.2], color: 0xff8030, intensity: 2.5 }, { pos: [3, 0], color: 0xffa050 }],
    furniture: [
      { kind: 'counter', pos: [3, -3.0] }, { kind: 'barrel', pos: [5.2, -3.7], container: 'barrel_gull' }, { kind: 'barrel', pos: [4.2, -3.8] },
      { kind: 'hearth', pos: [-4.8, -3.7] }, { kind: 'table', pos: [-2.5, 0] }, { kind: 'chair', pos: [-3.5, 0] }, { kind: 'chair', pos: [-1.5, 0] },
      { kind: 'table', pos: [1.5, 1.6] }, { kind: 'chair', pos: [0.6, 1.6] }, { kind: 'bed', pos: [-5.0, 2.8] }, { kind: 'shelf', pos: [1.0, -4.1] },
      { kind: 'rug', pos: [-1, 1] },
    ],
    exit: { pos: [0, 3.5], yaw: 0 },
  },
  {
    id: 'int_pell_shack', name: 'Pell\'s Net-Shed', style: 'wood', size: [6, 5], height: 3, ambient: 0x181820,
    lights: [{ pos: [0, -1], color: 0xff9050, intensity: 1.2 }],
    furniture: [
      { kind: 'crate', pos: [-2.2, -1.6], container: 'crate_pell' }, { kind: 'crate', pos: [-1.2, -1.8] }, { kind: 'netpile', pos: [2.0, -1.5] },
      { kind: 'table', pos: [1.6, 0.6] }, { kind: 'candles', pos: [1.6, 0.6] }, { kind: 'barrel', pos: [-2.3, 1.3] },
    ],
    exit: { pos: [0, 1.6], yaw: 0 },
  },
  {
    id: 'int_brinewick_shrine', name: 'Brinewick Wayshrine', style: 'temple', size: [6, 8], height: 5, ambient: 0x282430,
    lights: [{ pos: [0, -3], color: 0xffe0a0, intensity: 2.0 }],
    furniture: [
      { kind: 'altar', pos: [0, -3.2] }, { kind: 'candles', pos: [-1.6, -3.3] }, { kind: 'candles', pos: [1.6, -3.3] },
      { kind: 'pew', pos: [-1.2, 0] }, { kind: 'pew', pos: [1.2, 0] }, { kind: 'pew', pos: [-1.2, 1.6] }, { kind: 'pew', pos: [1.2, 1.6] },
      { kind: 'urn', pos: [2.4, -2.0], container: 'urn_shrine' },
    ],
    exit: { pos: [0, 3.0], yaw: 0 },
  },
  {
    id: 'int_fang_light', name: 'The Fang Light', style: 'stone', size: [7, 7], height: 5, ambient: STONE, bed: true,
    lights: [{ pos: [0, 0], color: 0xfff0c0, intensity: 2.2 }],
    furniture: [
      { kind: 'brazier', pos: [0, -1] }, { kind: 'bed', pos: [-2.6, -2.2] }, { kind: 'shelf', pos: [2.8, -2.6] },
      { kind: 'chest', pos: [2.6, 1.8], container: 'chest_fang' }, { kind: 'table', pos: [-2.2, 1.2] }, { kind: 'chair', pos: [-1.2, 1.2] },
    ],
    exit: { pos: [0, 2.6], yaw: 0 },
  },
  {
    id: 'int_warden_hall', name: 'Ribhold Warden Hall', style: 'stone', size: [16, 12], height: 5, ambient: STONE,
    lights: [{ pos: [-5, -4], color: 0xff9040, intensity: 2.0 }, { pos: [5, -2], color: 0xffb060, intensity: 1.6 }],
    furniture: [
      { kind: 'table', pos: [0, -3.5] }, { kind: 'chair', pos: [0, -4.6] }, { kind: 'bookcase', pos: [-3, -5.6] }, { kind: 'bookcase', pos: [3, -5.6] },
      { kind: 'chest', pos: [7, -5.2], container: 'chest_warden_hall' }, { kind: 'hearth', pos: [-7.2, -5.2] }, { kind: 'rug', pos: [0, -1] },
      { kind: 'bed', pos: [-7, 1.5] }, { kind: 'bed', pos: [-7, 4] }, { kind: 'barrel', pos: [7.2, 4.8] }, { kind: 'crate', pos: [6.2, 5] },
      { kind: 'pillar', pos: [-3, 1] }, { kind: 'pillar', pos: [3, 1] },
    ],
    exit: { pos: [0, 5.2], yaw: 0 },
  },
  {
    id: 'int_choir_chapel', name: 'Chapel of the Long Breath', style: 'temple', size: [14, 18], height: 9, ambient: 0x2a2830,
    lights: [{ pos: [0, -7], color: 0xffe8b0, intensity: 2.8 }, { pos: [-4, 0], color: 0xffd090, intensity: 1.4 }, { pos: [4, 0], color: 0xffd090, intensity: 1.4 }],
    furniture: [
      { kind: 'altar', pos: [0, -7.4] }, { kind: 'candles', pos: [-2, -7.6] }, { kind: 'candles', pos: [2, -7.6] },
      { kind: 'pillar', pos: [-4.5, -5] }, { kind: 'pillar', pos: [4.5, -5] }, { kind: 'pillar', pos: [-4.5, 0] }, { kind: 'pillar', pos: [4.5, 0] },
      { kind: 'pillar', pos: [-4.5, 5] }, { kind: 'pillar', pos: [4.5, 5] },
      { kind: 'pew', pos: [-2, -3] }, { kind: 'pew', pos: [2, -3] }, { kind: 'pew', pos: [-2, -1] }, { kind: 'pew', pos: [2, -1] },
      { kind: 'pew', pos: [-2, 1] }, { kind: 'pew', pos: [2, 1] }, { kind: 'pew', pos: [-2, 3] }, { kind: 'pew', pos: [2, 3] },
      { kind: 'bookcase', pos: [-6.4, -7.8] }, { kind: 'chest', pos: [6.2, -7.8], container: 'chest_chapel' },
    ],
    exit: { pos: [0, 8.0], yaw: 0 },
  },
  {
    id: 'int_tallow_smithy', name: 'Tallow\'s Forge', style: 'stone', size: [9, 8], height: 4, ambient: 0x2a1810,
    lights: [{ pos: [-3, -3], color: 0xff6020, intensity: 2.6 }],
    furniture: [
      { kind: 'hearth', pos: [-3.4, -3.3] }, { kind: 'anvil', pos: [-1.5, -2.0] }, { kind: 'counter', pos: [2, -1.5] },
      { kind: 'barrel', pos: [3.8, -3.3] }, { kind: 'crate', pos: [3.6, 3.0], container: 'crate_smithy' }, { kind: 'shelf', pos: [1.5, -3.7] },
    ],
    exit: { pos: [0, 3.3], yaw: 0 },
  },
  {
    id: 'int_quill_spells', name: 'Quill\'s Spell-Room', style: 'stone', size: [8, 8], height: 4.5, ambient: 0x1a1830,
    lights: [{ pos: [0, -2], color: 0xa0a0ff, intensity: 2.0 }, { pos: [2.5, 2], color: 0xffc080, intensity: 1.2 }],
    furniture: [
      { kind: 'bookcase', pos: [-2.5, -3.6] }, { kind: 'bookcase', pos: [0, -3.6] }, { kind: 'table', pos: [1.8, -1] }, { kind: 'alembic', pos: [1.8, -1] },
      { kind: 'candles', pos: [-3, 0] }, { kind: 'rug', pos: [0, 0.5] }, { kind: 'chest', pos: [3.3, -3.2], container: 'chest_quill' },
    ],
    exit: { pos: [0, 3.2], yaw: 0 },
  },
  {
    id: 'int_hollow_rib_inn', name: 'The Hollow Rib Inn', style: 'wood', size: [12, 9], height: 4, ambient: WOOD, bed: true,
    lights: [{ pos: [-4.5, -3], color: 0xff8030, intensity: 2.2 }, { pos: [3, 1], color: 0xffa050 }],
    furniture: [
      { kind: 'counter', pos: [3.5, -3.0] }, { kind: 'hearth', pos: [-4.8, -3.7] }, { kind: 'table', pos: [-2, 0] }, { kind: 'chair', pos: [-3, 0] },
      { kind: 'table', pos: [1, 1.5] }, { kind: 'chair', pos: [2, 1.5] }, { kind: 'bed', pos: [-5, 2.8] }, { kind: 'bed', pos: [-2.6, 3.1] },
      { kind: 'barrel', pos: [5.2, -3.8] }, { kind: 'shelf', pos: [1.6, -4.1] },
    ],
    exit: { pos: [0, 3.5], yaw: 0 },
  },
  {
    id: 'int_seer_tent', name: 'Ashka Nul\'s Tent', style: 'tent', size: [8, 8], height: 4.2, ambient: 0x201830,
    lights: [{ pos: [0, -1], color: 0xc080ff, intensity: 1.8 }, { pos: [2, 2], color: 0xff9050, intensity: 1.0 }],
    furniture: [
      { kind: 'rug', pos: [0, 0] }, { kind: 'candles', pos: [-1.5, -2] }, { kind: 'candles', pos: [1.5, -2] }, { kind: 'bones', pos: [0, -2.8] },
      { kind: 'brazier', pos: [0, -1] }, { kind: 'bed', pos: [-2.8, 2.2] }, { kind: 'crate', pos: [3, -3], container: 'crate_seer' },
    ],
    exit: { pos: [0, 3.0], yaw: 0 },
  },
  {
    id: 'int_thessaly_tent', name: 'Thessaly Moth\'s Tent', style: 'tent', size: [7, 7], height: 4, ambient: 0x182828,
    lights: [{ pos: [0, -1], color: 0x80ffd0, intensity: 1.8 }],
    furniture: [
      { kind: 'table', pos: [0, -2] }, { kind: 'alembic', pos: [0, -2] }, { kind: 'shelf', pos: [-2.6, -2.8], container: 'shelf_thessaly' },
      { kind: 'crate', pos: [2.6, -2.6] }, { kind: 'rug', pos: [0, 0.8] }, { kind: 'bed', pos: [2.4, 1.8] },
    ],
    exit: { pos: [0, 2.6], yaw: 0 },
  },
  {
    id: 'int_foreman_office', name: 'Saltworks Foreman\'s Office', style: 'wood', size: [9, 7], height: 3.6, ambient: WOOD,
    lights: [{ pos: [0, -1.5], color: 0xffa050, intensity: 2 }],
    furniture: [
      { kind: 'table', pos: [0, -1.6] }, { kind: 'chair', pos: [0, -2.6] }, { kind: 'shelf', pos: [-3.5, -2.8] }, { kind: 'crate', pos: [3.4, -2.6], container: 'crate_saltworks' },
      { kind: 'crate', pos: [3.4, -1.4] }, { kind: 'barrel', pos: [-3.6, 2.4] },
    ],
    exit: { pos: [0, 2.8], yaw: 0 },
  },
  {
    id: 'dng_ossuary', name: 'Ossuary of the First Rib', style: 'crypt', size: [0, 0], height: 5, ambient: 0x141018,
    lights: [], furniture: [], exit: { pos: [0, 0], yaw: 0 }, dreamrot: 0.15,
    dungeon: {
      seed: 1337, rooms: 9, theme: 'crypt',
      creatures: [{ creature: 'bone_tick', weight: 4 }, { creature: 'sleepwalker', weight: 2 }, { creature: 'marrow_wraith', weight: 1 }],
      creatureCount: 11,
      loot: [{ item: 'potion_heal_minor', weight: 3 }, { item: 'arrow_bone', weight: 2 }, { item: 'misc_bone_fetish', weight: 2 }, { item: 'ing_wraith_dust', weight: 1 }, { item: 'bone_sabre', weight: 0.5 }, { item: 'potion_waking', weight: 2 }],
      boss: { creature: 'rib_golem', tag: 'ossuary_warden' },
      bossLoot: ['misc_tuning_bone', 'book_hymn_first_sleep', 'ring_of_mending'],
    },
  },
];

export const CONTAINERS: ContainerDef[] = [
  { id: 'chest_maren', name: 'Maren\'s Chest', cell: 'int_maren_hut', pos: [2.8, 1.8], model: 'none', owner: 'maren', items: [{ item: 'salt_bread', count: 2 }, { item: 'smoked_herring', count: 3 }, { item: 'copper_ring', count: 1 }], gold: 12 },
  { id: 'barrel_tobin', name: 'Barrel', cell: 'int_tobin_hut', pos: [2.3, 1.8], model: 'none', owner: 'tobin', items: [{ item: 'smoked_herring', count: 5 }, { item: 'ing_kelp', count: 3 }] },
  { id: 'barrel_gull', name: 'Ale Barrel', cell: 'int_gutted_gull', pos: [5.2, -3.7], model: 'none', owner: 'hesk', items: [{ item: 'brine_ale', count: 4 }] },
  { id: 'crate_pell', name: 'Locked Crate', cell: 'int_pell_shack', pos: [-2.2, -1.6], model: 'none', owner: 'quiet_hands', locked: 100, key: 'key_pell_cellar', items: [{ item: 'ing_dreamsalt', count: 3 }, { item: 'book_honest_liar', count: 1 }], gold: 40 },
  { id: 'urn_shrine', name: 'Offering Urn', cell: 'int_brinewick_shrine', pos: [2.4, -2.0], model: 'urn', owner: 'choir', items: [{ item: 'misc_candle', count: 3 }], gold: 9 },
  { id: 'chest_fang', name: 'Wenna\'s Chest', cell: 'int_fang_light', pos: [2.6, 1.8], model: 'none', owner: 'wenna', items: [{ item: 'misc_lamp_oil', count: 1 }, { item: 'smoked_herring', count: 2 }] },
  { id: 'chest_warden_hall', name: 'Warden Strongbox', cell: 'int_warden_hall', pos: [7, -5.2], model: 'none', owner: 'wardens', locked: 100, key: 'key_warden_hall', items: [{ item: 'warden_tabard', count: 1 }, { item: 'book_wardens_ledger', count: 1 }, { item: 'book_seven_cuts', count: 1 }], gold: 100 },
  { id: 'chest_chapel', name: 'Chapel Chest', cell: 'int_choir_chapel', pos: [6.2, -7.8], model: 'none', owner: 'choir', items: [{ item: 'choir_robe', count: 1 }, { item: 'potion_waking', count: 2 }, { item: 'misc_candle', count: 5 }, { item: 'key_marrow_vault', count: 1 }] },
  { id: 'crate_smithy', name: 'Crate', cell: 'int_tallow_smithy', pos: [3.6, 3.0], model: 'none', owner: 'merrick', items: [{ item: 'arrow_iron', count: 12 }, { item: 'misc_salt_chunk', count: 2 }] },
  { id: 'chest_quill', name: 'Vesna\'s Chest', cell: 'int_quill_spells', pos: [3.3, -3.2], model: 'none', owner: 'vesna', items: [{ item: 'potion_magicka_minor', count: 2 }, { item: 'ing_wraith_dust', count: 1 }] },
  { id: 'crate_seer', name: 'Seer\'s Crate', cell: 'int_seer_tent', pos: [3, -3], model: 'none', owner: 'ashka', items: [{ item: 'ing_moth_dust', count: 3 }, { item: 'misc_bone_fetish', count: 2 }] },
  { id: 'shelf_thessaly', name: 'Ingredient Shelf', cell: 'int_thessaly_tent', pos: [-2.6, -2.8], model: 'none', owner: 'thessaly', items: [{ item: 'ing_glowcap', count: 3 }, { item: 'ing_bloodmoss', count: 2 }, { item: 'ing_saltbloom', count: 2 }] },
  { id: 'crate_saltworks', name: 'Salt Crate', cell: 'int_foreman_office', pos: [3.4, -2.6], model: 'none', owner: 'wardens', items: [{ item: 'misc_salt_chunk', count: 4 }, { item: 'ing_dreamsalt', count: 1 }] },
  // Wilderness
  { id: 'crate_wreck', name: 'Wreck Crate', cell: 'exterior', pos: [116, 404], yaw: 0.4, model: 'crate', items: [{ item: 'book_grey_mercy_log', count: 1 }, { item: 'rusted_shiv', count: 1 }, { item: 'tithe_rags', count: 1 }], gold: 15 },
  { id: 'chest_bandit_strongbox', name: 'Bandit Strongbox', cell: 'exterior', pos: [372, -112], yaw: 0.3, model: 'chest', locked: 100, key: 'key_bandit_chest', items: [{ item: 'misc_dreamsalt_satchel', count: 1 }, { item: 'arrow_salt', count: 10 }], gold: 60 },
  { id: 'sack_weald_camp', name: 'Abandoned Pack', cell: 'exterior', pos: [-220, -60], model: 'sack', items: [{ item: 'potion_heal_minor', count: 1 }, { item: 'ing_bloodmoss', count: 2 }, { item: 'book_kitchen_weald', count: 1 }] },
  { id: 'corpse_pilgrim', name: 'Dead Pilgrim', cell: 'exterior', pos: [44, 62], model: 'corpse', items: [{ item: 'book_notes_dreamrot', count: 1 }, { item: 'potion_waking', count: 1 }, { item: 'oak_staff', count: 1 }], gold: 30 },
  { id: 'corpse_miner', name: 'Dead Tithe-Miner', cell: 'exterior', pos: [240, -40], model: 'corpse', items: [{ item: 'misc_salt_chunk', count: 2 }, { item: 'iron_dagger', count: 1 }], gold: 6 },
  { id: 'urn_ribspine', name: 'Weathered Urn', cell: 'exterior', pos: [-60, -240], model: 'urn', items: [{ item: 'ing_kite_feather', count: 2 }, { item: 'copper_ring', count: 1 }], gold: 22 },
];

export const PLACED_ITEMS: ItemPlacement[] = [
  { id: 'pi_primer', item: 'book_tithes_primer', cell: 'int_maren_hut', pos: [0.6, -0.5], y: 0.85 },
  { id: 'pi_fall', item: 'book_fall_of_sleeper', cell: 'int_hollow_rib_inn', pos: [1.2, 1.4], y: 0.85 },
  { id: 'pi_moth_song', item: 'book_moth_riders', cell: 'exterior', pos: [53, 318], y: 0.1 },
  { id: 'pi_mortar_quill', item: 'mortar_pestle', cell: 'int_quill_spells', pos: [1.5, -1.1], y: 0.85, owner: 'vesna' },
  { id: 'pi_gull_ale', item: 'brine_ale', cell: 'int_gutted_gull', pos: [-2.4, 0.1], y: 0.85, owner: 'hesk' },
  { id: 'pi_tobin_spear', item: 'fishing_spear', cell: 'int_tobin_hut', pos: [-2.0, 0.6], y: 0.1, owner: 'tobin' },
  { id: 'pi_beach_kelp', item: 'ing_kelp', count: 2, cell: 'exterior', pos: [80, 398], y: 0.1 },
  { id: 'pi_ossuary_note', item: 'potion_heal_minor', cell: 'exterior', pos: [-136, -144], y: 0.1 },
  { id: 'pi_heart_salt', item: 'ing_dreamsalt', count: 2, cell: 'exterior', pos: [-18, 12], y: 0.1 },
];

export const TRIGGERS: TriggerArea[] = [
  { id: 'area_wreck', cell: 'exterior', pos: [116, 404], radius: 18 },
  { id: 'area_heartwound', cell: 'exterior', pos: [0, 0], radius: 115 },
  { id: 'area_bandit_camp', cell: 'exterior', pos: [370, -110], radius: 35 },
  { id: 'area_ribhold', cell: 'exterior', pos: [0, -330], radius: 60 },
  { id: 'area_sporewell', cell: 'exterior', pos: [-300, 30], radius: 40 },
  { id: 'area_ossuary', cell: 'exterior', pos: [-140, -150], radius: 25 },
  { id: 'area_saltworks', cell: 'exterior', pos: [300, 60], radius: 45 },
];

export const TRAVEL_POINTS: TravelPoint[] = [
  { id: 'tp_brinewick', name: 'Brinewick', cell: 'exterior', pos: [52, 322], yaw: Math.PI },
  { id: 'tp_ribhold', name: 'Ribhold', cell: 'exterior', pos: [40, -306], yaw: Math.PI * 0.5 },
  { id: 'tp_sporewell', name: 'Sporewell', cell: 'exterior', pos: [-278, 40], yaw: -Math.PI * 0.5 },
];

export const SPAWN_POINTS: SpawnPoint[] = [
  // Tobin's crawler problem — the strand west of the dock
  { id: 'sp_strand1', creature: 'salt_crawler', cell: 'exterior', pos: [-30, 402], respawn: true },
  { id: 'sp_strand2', creature: 'salt_crawler', cell: 'exterior', pos: [-48, 398], respawn: true },
  { id: 'sp_strand3', creature: 'salt_crawler', cell: 'exterior', pos: [-62, 406], respawn: true },
  { id: 'sp_strand4', creature: 'brine_leech', cell: 'exterior', pos: [70, 410], respawn: true },
  // Cracked Spire camp
  { id: 'sp_bandit_leader', creature: 'salt_bandit', cell: 'exterior', pos: [370, -108], tag: 'bandit_leader' },
  { id: 'sp_bandit2', creature: 'salt_bandit', cell: 'exterior', pos: [360, -116], tag: 'bandit_camp' },
  { id: 'sp_bandit3', creature: 'bandit_archer', cell: 'exterior', pos: [384, -104], tag: 'bandit_camp' },
  { id: 'sp_bandit4', creature: 'salt_bandit', cell: 'exterior', pos: [378, -126], tag: 'bandit_camp' },
  // Ossuary approach
  { id: 'sp_ossuary1', creature: 'bone_tick', cell: 'exterior', pos: [-128, -132], respawn: true },
  { id: 'sp_ossuary2', creature: 'bone_tick', cell: 'exterior', pos: [-155, -135], respawn: true },
];

/** Extra loot on specific tagged spawns. */
export const TAG_LOOT: Record<string, { item: string; count: number }[]> = {
  bandit_leader: [{ item: 'key_bandit_chest', count: 1 }, { item: 'iron_shortsword', count: 1 }],
};

/** Roads as polylines (painted onto the terrain and lightly smoothed). */
export const ROADS: [number, number][][] = [
  [[20, 340], [70, 318], [140, 290], [220, 200], [290, 90], [300, 60]],                 // Brinewick → Saltworks
  [[300, 60], [310, -40], [300, -110], [230, -220], [130, -290], [44, -318], [0, -330]], // Saltworks → Ribhold
  [[20, 340], [-40, 320], [-120, 290], [-210, 200], [-270, 100], [-300, 30]],          // Brinewick → Sporewell
  [[-300, 30], [-270, -60], [-200, -120], [-140, -146]],                                // Sporewell → Ossuary
  [[-140, -146], [-90, -220], [-40, -290], [0, -330]],                                  // Ossuary → Ribhold
  [[20, 340], [-30, 372], [-80, 388], [-110, 392]],                                     // Brinewick → Fang Light
  [[300, -110], [340, -110], [370, -110]],                                              // → Cracked Spire
  [[220, 200], [150, 130], [80, 60], [40, 30]],                                         // Pilgrim path into the Heartwound
];

/** Signposts at junctions; interact to read directions. */
export const SIGNPOSTS: { pos: [number, number]; lines: string[] }[] = [
  { pos: [64, 312], lines: ['East — The Saltworks', 'North (by the coast) — Ribhold', 'West — Sporewell, the Fang Light'] },
  { pos: [-36, 328], lines: ['North-West — Sporewell, the Mycelweald', 'South-West — The Fang Light', 'East — Brinewick'] },
  { pos: [222, 212], lines: ['North-East — The Saltworks', 'North-West — The Heartwound (pilgrims only)', 'South-West — Brinewick'] },
  { pos: [308, -100], lines: ['East — Cracked Spire (keep away)', 'North-West — Ribhold', 'South — The Saltworks'] },
  { pos: [-268, -52], lines: ['North-East — Ossuary of the First Rib', 'South — Sporewell', 'Beyond the Ossuary — Ribhold'] },
  { pos: [-132, -158], lines: ['Ossuary of the First Rib — sealed by the Choir', 'North-East — Ribhold', 'South-West — Sporewell'] },
];

// ───────── Act II additions (see act2/world2.ts) ─────────
SETTLEMENTS.push(...SETTLEMENTS2);
BUILDINGS.push(...BUILDINGS2);
INTERIORS.push(...INTERIORS2);
CONTAINERS.push(...CONTAINERS2);
PLACED_ITEMS.push(...PLACED_ITEMS2);
TRIGGERS.push(...TRIGGERS2);
SPAWN_POINTS.push(...SPAWN_POINTS2);
ROADS.push(...ROADS2);
SIGNPOSTS.push(...SIGNPOSTS2);

// ───────── Act III additions (see act3/world3.ts) ─────────
INTERIORS.push(...INTERIORS3);
TRIGGERS.push(...TRIGGERS3);
PLACED_ITEMS.push(...PLACED_ITEMS3);
