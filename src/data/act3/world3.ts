/**
 * ACT III world additions: the heart of the Sleeper (behind the Heart Gate) and the triggers the
 * finale uses. Merged into world.ts. The Heart Gate building (b_heart_gate) leads here once the var
 * heartgate_state reaches 2.
 */
import type { InteriorDef, ItemPlacement, TriggerArea } from '../types';

export const INTERIORS3: InteriorDef[] = [
  {
    id: 'dng_heart', name: 'The Heart of the Sleeper', style: 'cave', size: [0, 0], height: 9, ambient: 0x2a0c12, lights: [], furniture: [], exit: { pos: [0, 0], yaw: 0 }, dreamrot: 0.4,
    dungeon: {
      seed: 6661, rooms: 11, theme: 'heart',
      creatures: [{ creature: 'heart_sentinel', weight: 2 }, { creature: 'dream_leech', weight: 3 }, { creature: 'sleepwalker', weight: 2 }, { creature: 'marrow_wraith', weight: 1 }, { creature: 'dreamrot_hound', weight: 2 }],
      creatureCount: 14,
      loot: [{ item: 'potion_heal', weight: 3 }, { item: 'potion_waking', weight: 3 }, { item: 'potion_magicka_minor', weight: 2 }, { item: 'ing_dreamsalt', weight: 2 }],
      boss: { creature: 'sleepers_dream', tag: 'sleepers_dream' },
      heartCore: 'dng_heart_core',
    },
  },
];

export const TRIGGERS3: TriggerArea[] = [
  { id: 'area_chapel_steps', cell: 'exterior', pos: [0, -364], radius: 22 },
];

export const PLACED_ITEMS3: ItemPlacement[] = [
  { id: 'pi_book_prophecy', item: 'book_unwaking_prophecy', cell: 'int_seer_tent', pos: [-2.6, 0.4], y: 0.1 },
];
