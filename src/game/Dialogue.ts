/**
 * Morrowind-style topic dialogue: greetings, topics learned from what people say, disposition,
 * persuasion and service pricing.
 */
import type { DialogueFilter, DialogueLine, TopicDef } from '../data/types';
import { STARTING_TOPICS } from '../data/dialogue';
import { ALL_GREETINGS as GREETINGS, ALL_TOPICS as TOPICS } from '../data/packs';
import { FACTION_BY_ID } from '../data/creatures';
import { ORIGINS, CALLINGS } from '../data/character';
import { G } from './ctx';
import { checkAll } from './Script';
import type { Actor } from './Actor';
import { clamp } from '../engine/math';
import { NPC_BY_ID } from '../data/npcs';

export const TOPIC_BY_ID: Record<string, TopicDef> = Object.fromEntries(TOPICS.map((t) => [t.id, t]));

export class DialogueSystem {
  private names = TOPICS.map((t) => ({ id: t.id, name: t.name.toLowerCase() })).sort((a, b) => b.name.length - a.name.length);

  startingTopics() { return [...STARTING_TOPICS]; }

  filterMatches(f: DialogueFilter | undefined, a: Actor) {
    if (!f) return true;
    const n = a.npc;
    if (!n) return false;
    if (f.npc && (Array.isArray(f.npc) ? !f.npc.includes(n.id) : f.npc !== n.id)) return false;
    if (f.faction && n.faction !== f.faction) return false;
    if (f.origin && n.origin !== f.origin) return false;
    if (f.calling && n.calling !== f.calling) return false;
    if (f.cell && a.cell !== f.cell) return false;
    if (f.guard !== undefined && !!n.guard !== f.guard) return false;
    return true;
  }

  lineMatches(l: DialogueLine, a: Actor) { return this.filterMatches(l.filter, a) && checkAll(l.conditions, { speaker: a }); }

  greeting(a: Actor): DialogueLine | null { return GREETINGS.find((l) => this.lineMatches(l, a)) ?? null; }

  topicsFor(a: Actor): TopicDef[] {
    const known = new Set(G.state.topics);
    return TOPICS.filter((t) => known.has(t.id) && t.lines.some((l) => this.lineMatches(l, a)));
  }

  response(a: Actor, topicId: string): DialogueLine | null {
    const t = TOPIC_BY_ID[topicId];
    return t?.lines.find((l) => this.lineMatches(l, a)) ?? null;
  }

  learn(topicId: string) {
    if (!TOPIC_BY_ID[topicId] || G.state.topics.includes(topicId)) return false;
    G.state.topics.push(topicId);
    return true;
  }

  /** Learn every topic whose name appears in `text`. Returns the ids learned. */
  learnFrom(text: string): string[] {
    const low = text.toLowerCase();
    const got: string[] = [];
    for (const t of this.names) if (low.includes(t.name) && this.learn(t.id)) got.push(t.id);
    return got;
  }

  /** Split text into plain and topic-link segments for rendering. */
  segments(text: string): { text: string; topic?: string }[] {
    const low = text.toLowerCase();
    const marks: { start: number; end: number; id: string }[] = [];
    for (const t of this.names) {
      let i = low.indexOf(t.name);
      while (i >= 0) {
        const end = i + t.name.length;
        const before = i === 0 || !/[a-z]/.test(low[i - 1]);
        const after = end >= low.length || !/[a-z]/.test(low[end]);
        if (before && after && !marks.some((m) => i < m.end && end > m.start)) marks.push({ start: i, end, id: t.id });
        i = low.indexOf(t.name, i + 1);
      }
    }
    marks.sort((a, b) => a.start - b.start);
    const out: { text: string; topic?: string }[] = [];
    let pos = 0;
    for (const m of marks) {
      if (m.start > pos) out.push({ text: text.slice(pos, m.start) });
      out.push({ text: text.slice(m.start, m.end), topic: m.id });
      pos = m.end;
    }
    if (pos < text.length) out.push({ text: text.slice(pos) });
    return out;
  }

  substitute(text: string, a: Actor | null): string {
    const ps = G.state.player;
    const rankOf = (f?: string) => { if (!f) return ''; const r = ps.factions[f]; return r === undefined ? 'outsider' : FACTION_BY_ID[f]?.ranks[r] ?? ''; };
    return text
      .replace(/\{player\}/g, ps.name)
      .replace(/\{npc\}/g, a?.name ?? '')
      .replace(/\{origin\}/g, ORIGINS.find((o) => o.id === ps.origin)?.name ?? ps.origin)
      .replace(/\{calling\}/g, CALLINGS.find((c) => c.id === ps.calling)?.name ?? ps.calling)
      .replace(/\{rank\}/g, rankOf(a?.npc?.faction));
  }

  baseDisposition(a: Actor) { return G.state.npcs[a.id]?.disposition ?? NPC_BY_ID[a.id]?.disposition ?? 50; }

  /** Effective disposition including personality, faction and reputation modifiers. */
  disposition(a: Actor): number {
    const st = G.state, p = G.player;
    let d = this.baseDisposition(a);
    d += (p.attr('personality') - 40) / 2.5;
    const f = a.npc?.faction;
    if (f && (st.player.factions[f] ?? -1) >= 0) d += 10 + (st.player.factions[f] ?? 0) * 3;
    if (f) for (const [pf, rank] of Object.entries(st.player.factions)) if (rank >= 0 && FACTION_BY_ID[pf]?.enemies?.includes(f)) d -= 10;
    if (a.npc?.origin === st.player.origin) d += 5;
    if (st.bounty > 0) d -= a.guard ? 25 : 8;
    const ledger = st.ledger.reduce((s, v) => s + v.weight, 0);
    if (a.npc?.origin === 'hollowkin') d += clamp(ledger, -10, 10);
    return clamp(Math.round(d), 0, 100);
  }

  changeDisposition(a: Actor, amount: number) {
    const base = this.baseDisposition(a);
    G.state.npcs[a.id] = { ...(G.state.npcs[a.id] ?? {}), disposition: clamp(base + amount, 0, 100) };
  }

  /** Persuasion attempts. Returns [success, flavour text]. */
  persuade(a: Actor, kind: 'admire' | 'intimidate' | 'taunt' | 'bribe', amount = 0): [boolean, string] {
    const p = G.player;
    const disp = this.disposition(a);
    const speech = p.skill('speechcraft'), pers = p.attr('personality'), luck = p.attr('luck');
    const resist = a.level * 2.5 + 20;
    let chance = 0;
    switch (kind) {
      case 'admire': chance = 35 + speech * 0.8 + pers / 4 + luck / 10 - resist * 0.6 + (disp - 50) / 4; break;
      case 'intimidate': chance = 30 + speech * 0.6 + p.attr('strength') / 4 + p.level * 2 + luck / 10 - resist * 0.6; break;
      case 'taunt': chance = 40 + speech * 0.6 + pers / 5 - resist * 0.4; break;
      case 'bribe': chance = 50 + amount / (2 + a.level) + p.skill('mercantile') / 2; break;
    }
    const ok = Math.random() * 100 < clamp(chance, 5, 95);
    if (kind === 'bribe') { p.removeItem('gold', amount); p.exercise('mercantile', 0.5); }
    else if (ok) p.exercise('speechcraft', 1);
    let delta = 0, text = '';
    switch (kind) {
      case 'admire': delta = ok ? 4 + Math.round(speech / 12) : -2; text = ok ? 'They seem pleased by the compliment.' : 'They look at you like you said something strange.'; break;
      case 'intimidate': delta = ok ? 5 + Math.round(speech / 12) : -5; text = ok ? 'They swallow and nod quickly.' : 'They laugh in your face.'; break;
      case 'taunt': delta = ok ? -8 : -2; text = ok ? 'Their face darkens with fury.' : 'They ignore your jab.'; if (ok && this.disposition(a) - 8 < 15 && a.npc?.aggression !== 'passive' && !a.essential && Math.random() < 0.5) { this.changeDisposition(a, delta); return [true, 'That was one insult too many.']; } break;
      case 'bribe': delta = ok ? Math.round(amount / (4 + a.level * 0.5)) + 2 : 0; text = ok ? 'The coin disappears with a nod.' : 'They pocket the coin and look unimpressed.'; break;
    }
    if (!ok && kind !== 'taunt' && p.has('silverTongue')) delta = 0;
    this.changeDisposition(a, delta);
    return [ok, text];
  }

  // ───────── prices ─────────
  priceMod(a: Actor) {
    const p = G.player;
    return clamp(1.35 - p.skill('mercantile') / 250 - (this.disposition(a) - 50) / 250 - (p.attr('personality') - 40) / 500, 0.85, 1.8);
  }
  buyPrice(a: Actor, value: number) { return Math.max(1, Math.round(value * this.priceMod(a) * (G.player.has('hagglersEar') ? 0.95 : 1))); }
  sellPrice(a: Actor, value: number) { return Math.max(0, Math.floor(value * clamp(0.55 + G.player.skill('mercantile') / 300 + (this.disposition(a) - 50) / 300, 0.3, 0.9) * (G.player.has('fencesNod') ? 1.1 : 1))); }
}
