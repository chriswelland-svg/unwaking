/**
 * Content packs: every folder src/data/actN/ is discovered automatically (Vite import.meta.glob).
 * A pack's dialogue.ts / quests.ts / books.ts may export arrays named GREETINGS*, TOPICS*, QUESTS*,
 * BOOKS*. Later acts take priority: their greetings are checked first and their topic lines are put
 * in front of earlier lines with the same topic id. See docs/CONTENT_GUIDE.md §7.
 */
import type { BookDef, DialogueLine, QuestDef, TopicDef } from './types';
import { GREETINGS, TOPICS } from './dialogue';
import { QUESTS } from './quests';
import { BOOKS } from './books';

type Mod = Record<string, unknown>;
const dialogueMods = import.meta.glob<Mod>('./act*/dialogue.ts', { eager: true });
const questMods = import.meta.glob<Mod>('./act*/quests.ts', { eager: true });
const bookMods = import.meta.glob<Mod>('./act*/books.ts', { eager: true });

/** Arrays exported under `prefix*`, one list per pack, ordered oldest act → newest act. */
function perPack<T>(mods: Record<string, Mod>, prefix: string): T[][] {
  const actNum = (path: string) => Number(/act(\d+)/.exec(path)?.[1] ?? 0);
  return Object.keys(mods)
    .sort((a, b) => actNum(a) - actNum(b))
    .map((k) => Object.entries(mods[k]).filter(([name, v]) => name.startsWith(prefix) && Array.isArray(v)).flatMap(([, v]) => v as T[]));
}

/** All greetings, newest act first. */
export const ALL_GREETINGS: DialogueLine[] = [...perPack<DialogueLine>(dialogueMods, 'GREETINGS').reverse().flat(), ...GREETINGS];

/** All topics; a later act's lines for an existing topic id come before the earlier lines. */
export const ALL_TOPICS: TopicDef[] = (() => {
  const out: TopicDef[] = TOPICS.map((t) => ({ ...t, lines: [...t.lines] }));
  const byId = new Map(out.map((t) => [t.id, t]));
  for (const pack of perPack<TopicDef>(dialogueMods, 'TOPICS')) {
    for (const t of pack) {
      const existing = byId.get(t.id);
      if (existing) existing.lines = [...t.lines, ...existing.lines];
      else { const copy = { ...t, lines: [...t.lines] }; out.push(copy); byId.set(t.id, copy); }
    }
  }
  return out;
})();

/**
 * All quests. A later act may extend an earlier quest by exporting a QuestDef with the same id:
 * its stages are merged by stage number (later wins) and its hooks are added to the earlier ones.
 */
export const ALL_QUESTS: QuestDef[] = (() => {
  const out: QuestDef[] = QUESTS.map((q) => ({ ...q, stages: [...q.stages], hooks: [...(q.hooks ?? [])] }));
  const byId = new Map(out.map((q) => [q.id, q]));
  for (const pack of perPack<QuestDef>(questMods, 'QUESTS')) {
    for (const q of pack) {
      const existing = byId.get(q.id);
      if (!existing) { const copy = { ...q, stages: [...q.stages], hooks: [...(q.hooks ?? [])] }; out.push(copy); byId.set(q.id, copy); continue; }
      for (const s of q.stages) {
        const i = existing.stages.findIndex((x) => x.stage === s.stage);
        if (i >= 0) existing.stages[i] = s; else existing.stages.push(s);
      }
      existing.stages.sort((a, b) => a.stage - b.stage);
      existing.hooks = [...(existing.hooks ?? []), ...(q.hooks ?? [])];
      existing.name = q.name || existing.name;
    }
  }
  return out;
})();
export const ALL_BOOKS: BookDef[] = [...BOOKS, ...perPack<BookDef>(bookMods, 'BOOKS').flat()];

export const PACKS_LOADED = Object.keys(dialogueMods).length + Object.keys(questMods).length + Object.keys(bookMods).length;
