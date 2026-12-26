/**
 * The data-driven scripting layer. Dialogue lines, quest stages and quest hooks all speak this tiny
 * language of Conditions and Actions (defined in data/types.ts). New mission mechanics should be
 * added here as new Condition/Action variants so content stays pure data.
 */
import type { Action, CompareOp, Condition } from '../data/types';
import { G } from './ctx';
import type { Actor } from './Actor';
import { FACTION_BY_ID } from '../data/creatures';
import { SKILL_BY_ID } from '../data/character';
import { clamp } from '../engine/math';
import { spellDef } from './State';
import { raiseSkill } from './Stats';
import { audio } from '../engine/Audio';
import { NPC_BY_ID } from '../data/npcs';
import { TRIGGERS } from '../data/world';

export interface ScriptCtx { speaker?: Actor | null }

export function compare(a: number, op: CompareOp, b: number) {
  switch (op) {
    case '=': return a === b;
    case '!=': return a !== b;
    case '<': return a < b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '>=': return a >= b;
  }
}

export function check(c: Condition, ctx: ScriptCtx = {}): boolean {
  const st = G.state, p = G.player;
  switch (c.type) {
    case 'stage': return compare(st.quests[c.quest]?.stage ?? 0, c.op, c.value);
    case 'questDone': return !!st.quests[c.quest]?.done;
    case 'var': return compare(st.vars[c.name] ?? 0, c.op, c.value);
    case 'item': return compare(p.count(c.item), c.op, c.value);
    case 'gold': return compare(st.player.gold, c.op, c.value);
    case 'disposition': return ctx.speaker ? compare(G.dialogue.disposition(ctx.speaker), c.op, c.value) : false;
    case 'skill': return compare(p.skill(c.skill), c.op, c.value);
    case 'attribute': return compare(p.attr(c.attribute), c.op, c.value);
    case 'level': return compare(st.player.level, c.op, c.value);
    case 'faction': return compare(st.player.factions[c.faction] ?? -1, c.op, c.value);
    case 'dead': return !!st.npcs[c.target]?.dead || Object.keys(st.killed).some((k) => k === c.target) || G.actors.isTagDead(c.target);
    case 'origin': return st.player.origin === c.origin;
    case 'calling': return st.player.calling === c.calling;
    case 'hour': { const h = st.time % 24; return c.from <= c.to ? h >= c.from && h < c.to : h >= c.from || h < c.to; }
    case 'lucidity': return compare(st.player.lucidity, c.op, c.value);
    case 'bounty': return compare(st.bounty, c.op, c.value);
    case 'ledger': return compare(st.ledger.reduce((s, v) => s + v.weight, 0), c.op, c.value);
    case 'cell': return p.cellId === c.cell;
    case 'random': return Math.random() * 100 < c.chance;
    case 'topicKnown': return st.topics.includes(c.topic);
    case 'area': { const t = TRIGGERS.find((x) => x.id === c.area); return !!t && p.cellId === t.cell && Math.hypot(p.pos.x - t.pos[0], p.pos.z - t.pos[1]) < t.radius; }
    case 'hasSpell': return st.player.spells.includes(c.spell);
    case 'not': return !check(c.cond, ctx);
    case 'any': return c.conds.some((x) => check(x, ctx));
    case 'all': return c.conds.every((x) => check(x, ctx));
  }
}

export function checkAll(conds: Condition[] | undefined, ctx: ScriptCtx = {}) {
  return !conds || conds.every((c) => check(c, ctx));
}

export function run(actions: Action[] | undefined, ctx: ScriptCtx = {}) {
  if (!actions) return;
  for (const a of actions) runOne(a, ctx);
}

function runOne(a: Action, ctx: ScriptCtx) {
  const st = G.state, p = G.player;
  switch (a.type) {
    case 'stage': G.quests.setStage(a.quest, a.stage, a.force); break;
    case 'setVar': st.vars[a.name] = a.value; break;
    case 'addVar': st.vars[a.name] = (st.vars[a.name] ?? 0) + a.amount; break;
    case 'giveItem': p.addItem(a.item, a.count ?? 1); break;
    case 'takeItem': {
      const n = p.removeItem(a.item, a.count ?? 1);
      if (n > 0) G.ui.message(`${G.itemName(a.item)}${n > 1 ? ` (${n})` : ''} removed from your pack.`);
      break;
    }
    case 'giveGold': p.addItem('gold', a.amount); break;
    case 'takeGold': p.removeItem('gold', a.amount); G.ui.message(`${a.amount} tooth-coins removed.`); break;
    case 'topic': G.dialogue.learn(a.topic); break;
    case 'disposition': {
      const id = a.npc ?? ctx.speaker?.id;
      if (!id) break;
      const base = st.npcs[id]?.disposition ?? NPC_BY_ID[id]?.disposition ?? 50;
      st.npcs[id] = { ...(st.npcs[id] ?? {}), disposition: clamp(base + a.amount, 0, 100) };
      break;
    }
    case 'joinFaction': {
      if ((st.player.factions[a.faction] ?? -1) >= 0) break;
      st.player.factions[a.faction] = 0;
      const f = FACTION_BY_ID[a.faction];
      G.ui.message(`You have joined ${f?.name ?? a.faction} as ${f?.ranks[0] ?? 'a member'}.`, 'quest');
      audio.play('levelup', 0.6);
      break;
    }
    case 'promote': {
      const f = FACTION_BY_ID[a.faction];
      const r = Math.min((st.player.factions[a.faction] ?? 0) + 1, (f?.ranks.length ?? 6) - 1);
      st.player.factions[a.faction] = r;
      G.ui.message(`You are now ${f?.ranks[r]} of ${f?.name}.`, 'quest');
      audio.play('levelup', 0.6);
      break;
    }
    case 'attack': {
      const actor = a.npc ? G.actors.all.get(a.npc) : ctx.speaker;
      if (actor) { G.ui.closeDialogue(); actor.provoke(p); }
      break;
    }
    case 'calm': {
      const actor = a.npc ? G.actors.all.get(a.npc) : ctx.speaker;
      if (actor) { actor.hostile = false; actor.target = null; actor.setState('idle'); st.npcs[actor.id] = { ...(st.npcs[actor.id] ?? {}), hostile: false }; }
      break;
    }
    case 'spawn': {
      const cell = a.cell ?? p.cellId;
      for (let i = 0; i < (a.count ?? 1); i++) {
        const at = a.at ?? [p.pos.x - Math.sin(p.yaw) * 6 + (Math.random() - 0.5) * 3, p.pos.z - Math.cos(p.yaw) * 6 + (Math.random() - 0.5) * 3];
        G.actors.spawnAt(a.creature, cell, at[0], at[1], a.tag, !!a.ally);
      }
      break;
    }
    case 'teleport': G.ui.closeDialogue(); G.teleport(a.cell, a.pos, a.yaw ?? 0); break;
    case 'message': G.ui.message(a.text, 'quest'); break;
    case 'goodbye': G.ui.dialogueGoodbye(); break;
    case 'addSpell': {
      if (!st.player.spells.includes(a.spell)) {
        st.player.spells.push(a.spell);
        const s = spellDef(a.spell, st);
        G.ui.message(`You have learned ${s?.name ?? a.spell}.`, 'quest');
        if (s?.kind === 'ability') p.rebuildConstantEffects();
      }
      break;
    }
    case 'ledger': {
      st.ledger.push({ text: a.text, weight: a.weight, time: st.time });
      G.ui.message('A verse is written in the Dream Ledger.', 'dream');
      audio.play('whisper', 0.5);
      break;
    }
    case 'lucidity': p.changeLucidity(a.amount); break;
    case 'heal': p.health = p.maxHealth; p.magicka = p.maxMagicka; p.stamina = p.maxStamina; break;
    case 'skill': {
      for (let i = 0; i < a.amount; i++) raiseSkill(st.player, a.skill);
      G.ui.message(`Your ${SKILL_BY_ID[a.skill].name} skill increased to ${st.player.skills[a.skill]}.`, 'skill');
      p.recalcMax();
      break;
    }
    case 'bounty': st.bounty += a.amount; if (a.amount > 0) G.ui.message(`Bounty: ${st.bounty}`, 'crime'); break;
    case 'clearBounty': st.bounty = 0; break;
    case 'unlock': st.vars[`unlocked_${a.door}`] = 1; break;
    case 'enable': G.actors.setEnabled(a.target, true); break;
    case 'disable': G.actors.setEnabled(a.target, false); break;
    case 'moveNpc': G.actors.moveNpc(a.npc, a.cell, a.pos); break;
    case 'openBook': G.ui.openBookById(a.book); break;
    case 'sound': audio.play(a.sound as Parameters<typeof audio.play>[0]); break;
    case 'direction': {
      let best: { pos: [number, number]; name?: string } | null = null, bd = Infinity;
      const here = p.cellId === 'exterior' ? [p.pos.x, p.pos.z] : (G.world.outsideOf(p.cellId)?.pos ?? [p.pos.x, p.pos.z]);
      for (const t of a.targets) {
        if (!checkAll(t.conditions, ctx)) continue;
        const d = Math.hypot(t.pos[0] - here[0], t.pos[1] - here[1]);
        if (d < bd) { bd = d; best = t; }
      }
      if (!best) { if (a.none) G.ui.message(a.none, 'dream'); break; }
      const deg = ((Math.atan2(best.pos[0] - here[0], -(best.pos[1] - here[1])) * 180) / Math.PI + 360) % 360;
      const dir = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(deg / 45) % 8];
      const dist = bd < 40 ? 'very close' : bd < 150 ? 'not far' : bd < 400 ? 'far off' : 'very far';
      G.ui.message(a.text.replace(/\{dir\}/g, dir).replace(/\{dist\}/g, dist).replace(/\{name\}/g, best.name ?? 'it'), 'dream');
      audio.play('pulse', 0.25);
      break;
    }
    case 'prompt': G.ui.openPrompt(a.title, a.text, a.choices); break;
    case 'ledgerEchoes': {
      const max = a.max ?? 5;
      const kind = st.ledger.filter((v) => v.weight > 0).slice(-max).reverse();
      const cruel = st.ledger.filter((v) => v.weight < 0).slice(-max).reverse();
      if (!kind.length && !cruel.length) { if (a.none) G.ui.message(a.none, 'dream'); break; }
      // allies gather in an arc in front of the player, horrors further out behind them
      const fwd = Math.atan2(-Math.sin(p.yaw), -Math.cos(p.yaw));
      const arc = (n: number, r: number, spread: number, i: number): [number, number] => {
        const ang = fwd + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
        return [p.pos.x + Math.cos(ang) * r, p.pos.z + Math.sin(ang) * r];
      };
      kind.forEach((_, i) => { const [x, z] = arc(kind.length, 3, 2.2, i); G.actors.spawnAt(a.ally, p.cellId, x, z, undefined, true); });
      cruel.forEach((_, i) => { const [x, z] = arc(cruel.length, 7, 1.6, i); const h = G.actors.spawnAt(a.horror, p.cellId, x, z); if (h) { h.hostile = true; h.target = p; h.setState('chase'); } });
      for (const v of [...kind.slice(0, 2), ...cruel.slice(0, 2)]) G.ui.message(`The dream remembers: “${v.text}”`, 'dream');
      G.ui.message(`${kind.length} echo${kind.length === 1 ? '' : 'es'} of mercy stand${kind.length === 1 ? 's' : ''} with you. ${cruel.length} echo${cruel.length === 1 ? '' : 'es'} of cruelty come${cruel.length === 1 ? 's' : ''} for you.`, 'quest');
      audio.play('whisper', 1);
      break;
    }
    case 'credits': G.ui.openCredits(a.title, a.text); break;
  }
}
