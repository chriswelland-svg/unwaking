/** Save slots in localStorage. A save is the whole WorldState as JSON (see State.ts). */
import { storage } from '../engine/storage';
import type { WorldState } from './State';

const PREFIX = 'unwaking_save_';
export const SAVE_VERSION = 3;

export interface SaveMeta { slot: string; name: string; level: number; cell: string; time: number; saved: number }

export class SaveSystem {
  /** Returns false when the browser has no room for the save. The slot's earlier save is then still there. */
  save(slot: string, state: WorldState): boolean {
    const data = JSON.stringify(state);
    if (!storage.set(PREFIX + slot, data)) return false;
    const meta: SaveMeta = { slot, name: state.player.name, level: state.player.level, cell: state.player.cell, time: state.time, saved: Date.now() };
    return storage.set(PREFIX + slot + '_meta', JSON.stringify(meta));
  }

  load(slot: string): WorldState | null {
    const raw = storage.get(PREFIX + slot);
    if (!raw) return null;
    try {
      const st = JSON.parse(raw) as WorldState;
      return migrate(st);
    } catch (e) {
      console.error('Corrupt save', e);
      return null;
    }
  }

  list(): SaveMeta[] {
    const out: SaveMeta[] = [];
    for (const k of storage.keys()) {
      if (k.startsWith(PREFIX) && k.endsWith('_meta')) {
        try { out.push(JSON.parse(storage.get(k)!)); } catch { /* ignore */ }
      }
    }
    return out.sort((a, b) => b.saved - a.saved);
  }

  remove(slot: string) { storage.remove(PREFIX + slot); storage.remove(PREFIX + slot + '_meta'); }
  latest(): SaveMeta | null { return this.list()[0] ?? null; }
}

/** Upgrade older saves when the state shape changes. */
function migrate(st: WorldState): WorldState {
  st.merchantGold ??= {};
  st.visited ??= [];
  st.stats ??= { kills: 0, spellsCast: 0, potionsBrewed: 0, daysSurvived: 0 };
  // version 2: perks, quick slots, coatings, bestiary
  st.bestiary ??= {};
  st.player.perks ??= [];
  st.player.hotbar ??= [null, null, null, null, null, null];
  st.player.coating ??= null;
  // version 3: summoned creatures are saved. Allies lost to an earlier load come back at the next way into the heart.
  if (!st.summoned) {
    st.summoned = [];
    for (const who of ['choir', 'wardens', 'hollowkin']) if (st.vars[`heart_came_${who}`]) st.vars[`heart_came_${who}`] = 0;
  }
  st.version = SAVE_VERSION;
  return st;
}
