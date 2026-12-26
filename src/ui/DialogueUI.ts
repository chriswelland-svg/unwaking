/** The conversation window: transcript with topic hyperlinks, topic list, services and persuasion. */
import type { UI } from './UI';
import type { Actor } from '../game/Actor';
import type { DialogueChoice, DialogueLine } from '../data/types';
import { h, clear, bar } from './dom';
import { run, checkAll } from '../game/Script';
import { TOPIC_BY_ID } from '../game/Dialogue';
import { FACTION_BY_ID } from '../data/creatures';
import * as S from './Screens';
import { audio } from '../engine/Audio';

export class DialogueUI {
  actor: Actor | null = null;
  pendingGoodbye = false;
  private el!: HTMLElement;
  private transcript!: HTMLElement;
  private topicsEl!: HTMLElement;
  private header!: HTMLElement;
  private bottom!: HTMLElement;

  constructor(private ui: UI) {}

  open(a: Actor) {
    this.actor = a;
    this.pendingGoodbye = false;
    this.header = h('div', { class: 'dlg-header' });
    this.transcript = h('div', { class: 'dlg-transcript' });
    this.topicsEl = h('div', { class: 'dlg-topics' });
    this.bottom = h('div', { class: 'dlg-bottom' });
    this.el = h('div', { class: 'overlay' }, h('div', { class: 'window dialogue' },
      this.header,
      h('div', { class: 'dlg-main' }, this.transcript, this.topicsEl),
      this.bottom,
    ));
    this.ui.push({ name: 'dialogue', el: this.el, onClose: () => { this.ui.game.endDialogue(); this.actor = null; } });
    const g = this.ui.game;
    const greet = g.dialogue.greeting(a);
    if (greet) this.say(greet);
    else this.addText(`${a.name} has nothing to say to you.`);
    this.renderSide();
  }

  close() { this.ui.pop('dialogue'); }
  goodbye() { audio.play('ui'); this.close(); }

  private addText(text: string, topic?: string) {
    const g = this.ui.game;
    const entry = h('div', { class: 'dlg-entry' });
    if (topic) entry.appendChild(h('div', { class: 'dlg-topic-head' }, topic));
    const p = h('p');
    for (const seg of g.dialogue.segments(text)) {
      if (seg.topic) p.appendChild(h('a', { class: 'dlg-link', onclick: () => this.ask(seg.topic!) }, seg.text));
      else p.appendChild(document.createTextNode(seg.text));
    }
    entry.appendChild(p);
    this.transcript.appendChild(entry);
    this.transcript.scrollTop = this.transcript.scrollHeight;
    return entry;
  }

  /** Speak a line: show text, learn topics, run actions, offer choices. */
  say(line: DialogueLine, topicName?: string) {
    const g = this.ui.game, a = this.actor!;
    const text = g.dialogue.substitute(line.text, a);
    g.dialogue.learnFrom(text);
    const entry = this.addText(text, topicName);
    run(line.actions, { speaker: a });
    if (line.choices?.length) this.showChoices(entry, line.choices);
    this.renderSide();
  }

  private showChoices(entry: HTMLElement, choices: DialogueChoice[]) {
    const g = this.ui.game, a = this.actor!;
    const box = h('div', { class: 'dlg-choices' });
    for (const c of choices) {
      if (!checkAll(c.conditions, { speaker: a })) continue;
      box.appendChild(h('button', {
        class: 'btn choice', onclick: () => {
          box.remove();
          this.addText(`“${g.dialogue.substitute(c.text, a)}”`).classList.add('dlg-player');
          run(c.actions, { speaker: a });
          if (!this.actor) return; // closed by an action
          if (c.response) {
            const t = g.dialogue.substitute(c.response, a);
            g.dialogue.learnFrom(t);
            const e2 = this.addText(t);
            if (c.choices?.length) this.showChoices(e2, c.choices);
          }
          this.renderSide();
        },
      }, g.dialogue.substitute(c.text, a)));
    }
    entry.appendChild(box);
    this.transcript.scrollTop = this.transcript.scrollHeight;
  }

  ask(topicId: string) {
    const g = this.ui.game, a = this.actor;
    if (!a || this.pendingGoodbye) return;
    const t = TOPIC_BY_ID[topicId];
    const line = g.dialogue.response(a, topicId);
    if (!line) { this.addText(`${a.name} has nothing to say about that.`, t?.name); return; }
    audio.play('ui');
    this.say(line, t?.name);
  }

  renderSide() {
    const g = this.ui.game, a = this.actor;
    if (!a) return;
    const disp = g.dialogue.disposition(a);
    const fac = a.npc?.faction ? FACTION_BY_ID[a.npc.faction] : null;
    clear(this.header).append(
      h('div', { class: 'dlg-name' }, a.name),
      h('div', { class: 'dlg-sub' }, `${a.npc?.calling ?? ''}${fac ? ` · ${fac.ranks[a.npc!.rank ?? 0]} of the ${fac.name}` : ''}`),
      h('div', { class: 'dlg-disp' }, 'Disposition', bar('disp', disp, 100, String(disp))),
    );
    clear(this.topicsEl);
    if (this.pendingGoodbye) {
      this.topicsEl.appendChild(h('button', { class: 'btn topic', onclick: () => this.goodbye() }, 'Goodbye'));
    } else {
      for (const t of g.dialogue.topicsFor(a)) this.topicsEl.appendChild(h('button', { class: 'btn topic', onclick: () => this.ask(t.id) }, t.name));
    }
    clear(this.bottom);
    if (this.pendingGoodbye) return;
    const sv = a.npc?.services ?? [];
    const lowDisp = disp < 15;
    const svc = (label: string, fn: () => void) => this.bottom.appendChild(h('button', { class: 'btn', onclick: () => { if (lowDisp) { this.addText(`${a.name} won't deal with you.`); return; } fn(); } }, label));
    if (sv.includes('barter')) svc('Barter', () => this.ui.push(S.barterScreen(this.ui, a)));
    if (sv.includes('spells')) svc('Spells', () => this.ui.push(S.buySpellsScreen(this.ui, a)));
    if (sv.includes('spellmaking')) svc('Spellmaking', () => this.ui.push(S.spellmakerScreen(this.ui, a)));
    if (sv.includes('training')) svc('Training', () => this.ui.push(S.trainingScreen(this.ui, a)));
    if (sv.includes('travel')) svc('Travel', () => this.ui.push(S.travelScreen(this.ui, a)));
    if (sv.includes('healing')) svc(`Healing (${g.healPrice(a)})`, () => { g.heal(a); this.renderSide(); });
    this.bottom.appendChild(h('button', { class: 'btn', onclick: () => this.persuadeMenu() }, 'Persuade'));
    this.bottom.appendChild(h('button', { class: 'btn goodbye', onclick: () => this.goodbye() }, 'Goodbye'));
  }

  private persuadeMenu() {
    const g = this.ui.game, a = this.actor!;
    const box = h('div', { class: 'dlg-choices' });
    const attempt = (kind: 'admire' | 'intimidate' | 'taunt' | 'bribe', amount = 0) => {
      box.remove();
      if (kind === 'bribe' && g.state.player.gold < amount) { this.addText('You don\'t have that much coin.'); return; }
      const [ok, text] = g.dialogue.persuade(a, kind, amount);
      const e = this.addText(text);
      e.classList.add(ok ? 'dlg-ok' : 'dlg-fail');
      if (kind === 'taunt' && text.startsWith('That was one insult')) { run([{ type: 'attack' }], { speaker: a }); return; }
      this.renderSide();
    };
    box.append(
      h('button', { class: 'btn choice', onclick: () => attempt('admire') }, 'Admire'),
      h('button', { class: 'btn choice', onclick: () => attempt('intimidate') }, 'Intimidate'),
      h('button', { class: 'btn choice', onclick: () => attempt('taunt') }, 'Taunt'),
      h('button', { class: 'btn choice', onclick: () => attempt('bribe', 10) }, 'Bribe 10'),
      h('button', { class: 'btn choice', onclick: () => attempt('bribe', 50) }, 'Bribe 50'),
      h('button', { class: 'btn choice', onclick: () => attempt('bribe', 100) }, 'Bribe 100'),
      h('button', { class: 'btn choice', onclick: () => box.remove() }, 'Never mind'),
    );
    this.transcript.appendChild(box);
    this.transcript.scrollTop = this.transcript.scrollHeight;
  }
}
