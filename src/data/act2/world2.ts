/**
 * ACT II world additions: the three heart-valve dungeons, Gullrock Grotto, and the triggers,
 * spawns, roads and signposts that lead to them. Merged into the tables in world.ts.
 */
import type { BuildingDef, ContainerDef, InteriorDef, ItemPlacement, SettlementDef, SpawnPoint, TriggerArea } from '../types';

/** Valve positions (also used by the Tuning Bone's direction hints). */
export const VALVES = {
  salt: { pos: [340, 160] as [number, number], name: 'the Saltvein' },
  weald: { pos: [-380, -60] as [number, number], name: 'the Rootdeep' },
  ribs: { pos: [150, -340] as [number, number], name: 'the Marrow Vault' },
};

export const SETTLEMENTS2: SettlementDef[] = [
  { id: 'saltvein', name: 'The Saltvein', center: VALVES.salt.pos, radius: 14 },
  { id: 'rootdeep', name: 'The Rootdeep', center: VALVES.weald.pos, radius: 14 },
  { id: 'marrowvault', name: 'The Marrow Vault', center: VALVES.ribs.pos, radius: 14 },
  { id: 'gullrock', name: 'Gullrock Grotto', center: [-230, 330], radius: 14 },
];

export const BUILDINGS2: BuildingDef[] = [
  { id: 'b_saltvein', style: 'crystal', pos: VALVES.salt.pos, yaw: Math.PI * 1.15, size: [10, 10, 14], interior: 'dng_saltvein' },
  { id: 'b_rootdeep', style: 'stump', pos: VALVES.weald.pos, yaw: Math.PI * 0.4, size: [9, 9, 16], interior: 'dng_rootdeep', color: 0x7a5aa0 },
  { id: 'b_marrowvault', style: 'bone', pos: VALVES.ribs.pos, yaw: Math.PI * 0.55, size: [10, 9, 9], interior: 'dng_marrowvault', door: { locked: 100, key: 'key_marrow_vault' } },
  { id: 'b_gullrock', style: 'cave', pos: [-230, 330], yaw: Math.PI * 0.15, size: [12, 10, 7], interior: 'int_gullrock' },
];

export const INTERIORS2: InteriorDef[] = [
  {
    id: 'dng_saltvein', name: 'The Saltvein', style: 'cave', size: [0, 0], height: 6, ambient: 0x2a1418, lights: [], furniture: [], exit: { pos: [0, 0], yaw: 0 }, dreamrot: 0.2,
    dungeon: {
      seed: 2201, rooms: 9, theme: 'salt',
      creatures: [{ creature: 'crystal_crawler', weight: 4 }, { creature: 'dust_wraith', weight: 2 }],
      creatureCount: 10,
      loot: [{ item: 'potion_heal', weight: 2 }, { item: 'ing_saltbloom', weight: 3 }, { item: 'ing_dreamsalt', weight: 2 }, { item: 'arrow_salt', weight: 2 }, { item: 'misc_salt_chunk', weight: 2 }],
      boss: { creature: 'valve_keeper_salt', tag: 'valve_keeper_salt' },
      bossLoot: ['saltglass_blade', 'ring_saltheart'],
      valve: 'dng_saltvein_valve',
    },
  },
  {
    id: 'dng_rootdeep', name: 'The Rootdeep', style: 'cave', size: [0, 0], height: 6, ambient: 0x141a20, lights: [], furniture: [], exit: { pos: [0, 0], yaw: 0 }, dreamrot: 0.3,
    dungeon: {
      seed: 3307, rooms: 10, theme: 'cave',
      creatures: [{ creature: 'root_lasher', weight: 3 }, { creature: 'spore_shambler', weight: 2 }, { creature: 'pallid_moth', weight: 2 }, { creature: 'weald_stalker', weight: 1 }],
      creatureCount: 11,
      loot: [{ item: 'ing_glowcap', weight: 3 }, { item: 'ing_shambler_spore', weight: 2 }, { item: 'potion_heal_minor', weight: 2 }, { item: 'potion_waking', weight: 2 }],
      boss: { creature: 'spore_mother', tag: 'spore_mother' },
      bossLoot: ['rootbark_shield', 'sporemother_mantle'],
      valve: 'dng_rootdeep_valve',
    },
  },
  {
    id: 'dng_marrowvault', name: 'The Marrow Vault', style: 'crypt', size: [0, 0], height: 6, ambient: 0x161418, lights: [], furniture: [], exit: { pos: [0, 0], yaw: 0 }, dreamrot: 0.35,
    dungeon: {
      seed: 4419, rooms: 10, theme: 'crypt',
      creatures: [{ creature: 'marrow_knight', weight: 3 }, { creature: 'bone_tick', weight: 3 }, { creature: 'marrow_wraith', weight: 2 }, { creature: 'sleepwalker', weight: 1 }],
      creatureCount: 12,
      loot: [{ item: 'potion_heal', weight: 2 }, { item: 'arrow_bone', weight: 2 }, { item: 'ing_wraith_dust', weight: 2 }, { item: 'misc_bone_fetish', weight: 2 }, { item: 'potion_waking', weight: 2 }],
      boss: { creature: 'hollow_cantor', tag: 'hollow_cantor' },
      bossLoot: ['cantors_bell', 'marrow_helm'],
      valve: 'dng_marrowvault_valve',
    },
  },
  {
    id: 'int_gullrock', name: 'Gullrock Grotto', style: 'cave', size: [14, 12], height: 5, ambient: 0x101820,
    lights: [{ pos: [2, -3], color: 0xffa050, intensity: 2.0 }, { pos: [-4, 2], color: 0x60a0c0, intensity: 0.8 }],
    furniture: [
      { kind: 'bed', pos: [5.4, -4.2] }, { kind: 'table', pos: [2.5, -2.2] }, { kind: 'candles', pos: [2.5, -2.2] }, { kind: 'chair', pos: [1.5, -2.2] },
      { kind: 'chest', pos: [-5.4, -4.6], container: 'chest_hesse' }, { kind: 'crate', pos: [-4.2, -4.8] }, { kind: 'barrel', pos: [-5.8, -3.4] },
      { kind: 'netpile', pos: [-5.2, 3.8] }, { kind: 'crate', pos: [5.6, 3.6] }, { kind: 'bones', pos: [-1.5, 2.5] },
    ],
    exit: { pos: [0, 5], yaw: 0 },
  },
];

export const CONTAINERS2: ContainerDef[] = [
  { id: 'chest_hesse', name: 'Sea Chest', cell: 'int_gullrock', pos: [-5.4, -4.6], model: 'none', owner: 'captain_hesse', locked: 100, key: 'key_hesse_chest',
    items: [{ item: 'misc_auditor_ledger', count: 1 }, { item: 'book_hesse_confession', count: 1 }, { item: 'potion_heal', count: 1 }], gold: 80 },
];

export const PLACED_ITEMS2: ItemPlacement[] = [
  { id: 'pi_book_valves', item: 'book_valves', cell: 'int_hollow_rib_inn', pos: [-2.2, 0.1], y: 0.85 },
];

export const TRIGGERS2: TriggerArea[] = [
  { id: 'area_heart_gate', cell: 'exterior', pos: [0, 4], radius: 20 },
  { id: 'area_saltvein', cell: 'exterior', pos: VALVES.salt.pos, radius: 28 },
  { id: 'area_rootdeep', cell: 'exterior', pos: VALVES.weald.pos, radius: 28 },
  { id: 'area_marrowvault', cell: 'exterior', pos: VALVES.ribs.pos, radius: 28 },
  { id: 'area_gullrock', cell: 'exterior', pos: [-230, 330], radius: 30 },
];

export const SPAWN_POINTS2: SpawnPoint[] = [
  { id: 'sp_grotto1', creature: 'drowned_sailor', cell: 'exterior', pos: [-221, 344], tag: 'grotto_drowned_1' },
  { id: 'sp_grotto2', creature: 'drowned_sailor', cell: 'exterior', pos: [-239, 346], tag: 'grotto_drowned_2' },
  { id: 'sp_wreck_drowned', creature: 'drowned_sailor', cell: 'exterior', pos: [132, 400], respawn: true },
];

export const ROADS2: [number, number][][] = [
  [[-120, 290], [-175, 318], [-222, 326]],          // → Gullrock Grotto
  [[300, 60], [325, 115], [336, 150]],              // → Saltvein
  [[-270, -60], [-330, -62], [-372, -60]],          // → Rootdeep
  [[130, -290], [145, -330]],                       // → Marrow Vault
];

export const SIGNPOSTS2: { pos: [number, number]; lines: string[] }[] = [
  { pos: [-126, 296], lines: ['West — Gullrock (sea caves; nobody goes)', 'North-West — Sporewell', 'East — Brinewick'] },
  { pos: [306, 74], lines: ['North — the crimson spires (Saltworks crews forbidden)', 'West — Brinewick'] },
  { pos: [-276, -66], lines: ['West — the Rootdeep (Hollowkin say: do not)', 'North-East — Ossuary of the First Rib', 'South — Sporewell'] },
  { pos: [126, -284], lines: ['South-East — the Marrow Vault (sealed by order of the Choir)', 'West — Ribhold', 'South — The Saltworks'] },
];
