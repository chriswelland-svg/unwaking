/**
 * The entire persistent game state lives in one plain JSON object (WorldState). Saving = JSON.stringify.
 * Every system reads/writes through it, which also makes future co-op sync straightforward.
 */
import type { PerkId } from '../data/perks';
import type { AttributeId, EffectInstance, EquipSlot, ItemDef, SkillId, SpellDef } from '../data/types';
import { ITEM_BY_ID } from '../data/items';
import { SPELL_BY_ID } from '../data/magic';

export interface InvEntry { item: string; count: number }

export interface PlayerState {
  name: string;
  origin: string;
  calling: string;
  omen: string;
  level: number;
  attributes: Record<AttributeId, number>;
  skills: Record<SkillId, number>;
  skillXp: Record<SkillId, number>;
  levelProgress: number;
  attrUps: Record<AttributeId, number>;   // governed skill-ups since last level
  healthBase: number;
  health: number;
  magicka: number;
  stamina: number;
  lucidity: number;
  inventory: InvEntry[];
  equipped: Partial<Record<EquipSlot, string>>;
  gold: number;
  spells: string[];
  readied: string | null;                 // readied spell id
  cell: string;
  pos: [number, number, number];
  yaw: number;
  pitch: number;
  factions: Record<string, number>;       // faction id → rank
  readBooks: string[];
  trainedThisLevel: number;
  appearance: { skin: number; hair: number };
  perks: PerkId[];
  hotbar: (string | null)[];              // 'item:<id>' or 'spell:<id>', keys 1-6
  coating: { name: string; effects: EffectInstance[]; hits: number } | null; // on the equipped weapon
}

export interface QuestState { stage: number; done: boolean; failed: boolean }
export interface JournalEntry { quest: string; stage: number; text: string; time: number }
export interface LedgerVerse { text: string; weight: number; time: number }
export interface NpcState { dead?: boolean; disposition?: number; hostile?: boolean; disabled?: boolean; cell?: string; pos?: [number, number]; inventory?: InvEntry[]; gold?: number }
export interface ContainerState { items: InvEntry[]; gold: number; unlocked?: boolean }
export interface CorpseState { items: InvEntry[]; gold: number; time: number; cell: string; pos: [number, number, number]; name: string }
/** A creature that a quest or an event brought into the world, as opposed to one that belongs to a cell. */
export interface SummonedState { id: string; creature: string; cell: string; pos: [number, number]; health: number; tag?: string; ally: boolean }
export interface DroppedItem { id: string; item: string; count: number; cell: string; pos: [number, number, number] }

export interface WorldState {
  version: number;
  created: number;
  time: number;                     // game hours since day 1 00:00
  vars: Record<string, number>;
  quests: Record<string, QuestState>;
  journal: JournalEntry[];
  ledger: LedgerVerse[];
  topics: string[];
  npcs: Record<string, NpcState>;
  containers: Record<string, ContainerState>;
  picked: string[];                 // placed item ids that were taken
  killed: Record<string, number>;   // actor id → time killed
  corpses: Record<string, CorpseState>;
  dropped: DroppedItem[];
  summoned: SummonedState[];        // written when saving
  harvested: Record<string, number>;
  customItems: ItemDef[];
  customSpells: SpellDef[];
  bounty: number;
  firedHooks: string[];
  powersUsed: Record<string, number>; // spell id → day number last used
  mark: { cell: string; pos: [number, number, number]; yaw: number } | null;
  lastBed: { cell: string; pos: [number, number]; yaw: number } | null;
  visited: string[];                // settlement ids discovered
  bestiary: Record<string, number>; // creature id → how many the player has seen die
  merchantGold: Record<string, { gold: number; day: number }>;
  player: PlayerState;
  stats: { kills: number; spellsCast: number; potionsBrewed: number; daysSurvived: number };
}

export function itemDef(id: string, state?: WorldState): ItemDef | undefined {
  return ITEM_BY_ID[id] ?? state?.customItems.find((i) => i.id === id);
}

export function spellDef(id: string, state?: WorldState): SpellDef | undefined {
  return SPELL_BY_ID[id] ?? state?.customSpells.find((s) => s.id === id);
}

export function invCount(inv: InvEntry[], item: string) {
  let n = 0;
  for (const e of inv) if (e.item === item) n += e.count;
  return n;
}

export function invAdd(inv: InvEntry[], item: string, count = 1) {
  if (count <= 0) return;
  const e = inv.find((i) => i.item === item);
  if (e) e.count += count; else inv.push({ item, count });
}

export function invRemove(inv: InvEntry[], item: string, count = 1): number {
  const e = inv.find((i) => i.item === item);
  if (!e) return 0;
  const n = Math.min(e.count, count);
  e.count -= n;
  if (e.count <= 0) inv.splice(inv.indexOf(e), 1);
  return n;
}
