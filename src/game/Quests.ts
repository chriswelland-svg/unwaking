/** Quest stages, journal and event hooks (kill / pickup / enterCell / enterArea / activate / read / rest / pulse). */
import type { HookEvent, QuestDef } from '../data/types';
import { ALL_QUESTS as QUESTS } from '../data/packs';
import { G } from './ctx';
import { checkAll, run } from './Script';
import { audio } from '../engine/Audio';

export { QUESTS as ALL_QUESTS };
export const QUEST_BY_ID: Record<string, QuestDef> = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

export class Quests {
  stage(id: string) { return G.state.quests[id]?.stage ?? 0; }
  isDone(id: string) { return !!G.state.quests[id]?.done; }

  setStage(id: string, stage: number, force = false) {
    const q = QUEST_BY_ID[id];
    if (!q) { console.warn('Unknown quest', id); return; }
    const st = G.state;
    const cur = st.quests[id] ?? { stage: 0, done: false, failed: false };
    if (!force && stage <= cur.stage) return;
    const def = q.stages.find((s) => s.stage === stage);
    cur.stage = stage;
    if (def?.finish) cur.done = true;
    if (def?.fail) { cur.failed = true; cur.done = true; }
    st.quests[id] = cur;
    if (def?.journal) {
      st.journal.push({ quest: id, stage, text: def.journal, time: st.time });
      const isNew = st.journal.filter((j) => j.quest === id).length === 1;
      G.ui.message(isNew ? `New quest: ${q.name}` : def.finish ? `Quest complete: ${q.name}` : `Journal updated: ${q.name}`, 'quest');
      audio.play('journal');
    }
    run(def?.actions);
    this.fire('stage', id);
  }

  /** Fire an event at every quest hook listening for it. */
  fire(on: HookEvent, target?: string): number {
    let ran = 0;
    const st = G.state;
    for (const q of QUESTS) {
      if (!q.hooks) continue;
      q.hooks.forEach((h, i) => {
        if (h.on !== on) return;
        if (h.target !== undefined && h.target !== target) return;
        const key = `${q.id}:${i}`;
        if (h.once && st.firedHooks.includes(key)) return;
        if (!checkAll(h.conditions)) return;
        if (h.once) st.firedHooks.push(key);
        ran++;
        run(h.actions);
      });
    }
    return ran;
  }

  active() { return QUESTS.filter((q) => { const s = G.state.quests[q.id]; return s && s.stage > 0 && !s.done; }); }
  finished() { return QUESTS.filter((q) => G.state.quests[q.id]?.done); }
}
