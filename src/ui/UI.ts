/**
 * UI manager: HUD, message log, screen stack (every open screen pauses the game), fades, and
 * the dream overlay. Individual screens live in Screens.ts / Dialogue UI in DialogueUI.ts.
 */
import type { Game } from '../game/Game';
import type { Actor } from '../game/Actor';
import type { Input } from '../engine/Input';
import { h, clear, bar } from './dom';
import { audio } from '../engine/Audio';
import { formatTime } from '../engine/math';
import { itemDef, spellDef, type InvEntry } from '../game/State';
import { SETTLEMENTS } from '../data/world';
import * as S from './Screens';
import { DialogueUI } from './DialogueUI';
import { PadNav } from './PadNav';
import { PAD_SLOTS } from '../engine/Input';
import { ALL_BOOKS as BOOKS } from '../data/packs';
import type { DialogueChoice, ResistKey } from '../data/types';
import { KNOWN_AFTER } from '../game/Game';

export interface Screen { name: string; el: HTMLElement; onClose?: () => void; refresh?: () => void; modal?: boolean }

export interface ContainerView { title: string; inv: InvEntry[]; gold: number; owner?: string; setGold: (g: number) => void }

export class UI {
  root: HTMLElement;
  hud: HTMLElement;
  private bars: HTMLElement;
  private compass: HTMLElement;
  private compassStrip: HTMLElement;
  private prompt: HTMLElement;
  private log: HTMLElement;
  private banner: HTMLElement;
  private targetBox: HTMLElement;
  private crosshair: HTMLElement;
  private status: HTMLElement;
  private hotbar: HTMLElement;
  /** The item or spell under the pointer in an open list, ready to be put in a quick slot. */
  hovered: string | null = null;
  private fadeEl: HTMLElement;
  private dreamEl: HTMLElement;
  private damageEl: HTMLElement;
  private clickToPlay: HTMLElement;
  private layer: HTMLElement;
  stack: Screen[] = [];
  targetActor: Actor | null = null;
  private targetTimer = 0;
  confirmTheft: string | null = null;
  dialogueUI: DialogueUI;
  padNav: PadNav;
  private fading = false;

  constructor(public game: Game) {
    this.root = h('div', { id: 'ui' });
    document.body.appendChild(this.root);
    this.bars = h('div', { class: 'hud-bars' });
    this.compassStrip = h('div', { class: 'compass-strip' });
    this.compass = h('div', { class: 'compass' }, this.compassStrip, h('div', { class: 'compass-needle' }));
    this.prompt = h('div', { class: 'prompt' });
    this.log = h('div', { class: 'log' });
    this.banner = h('div', { class: 'banner' });
    this.targetBox = h('div', { class: 'target-box' });
    this.crosshair = h('div', { class: 'crosshair' });
    this.status = h('div', { class: 'hud-status' });
    this.hotbar = h('div', { class: 'hotbar' });
    this.hud = h('div', { class: 'hud hidden' }, this.hotbar, this.compass, this.crosshair, this.prompt, this.bars, this.targetBox, this.status, this.banner);
    this.damageEl = h('div', { class: 'damage-flash' });
    this.dreamEl = h('div', { class: 'dream-overlay' });
    this.fadeEl = h('div', { class: 'fade' });
    this.layer = h('div', { class: 'screens' });
    this.clickToPlay = h('div', { class: 'click-to-play hidden', onclick: () => this.game.input.lock() }, h('div', null, 'Click to continue'), h('small', null, 'Esc — menu · Tab — pack · J — journal · M — map'));
    this.root.append(this.dreamEl, this.damageEl, this.hud, this.log, this.layer, this.clickToPlay, this.fadeEl);
    this.dialogueUI = new DialogueUI(this);
    this.padNav = new PadNav(this);
    game.input.onDeviceChange = (d) => {
      document.body.classList.toggle('pad', d === 'pad');
      if (d === 'pad') (document.activeElement as HTMLElement | null)?.blur();
    };
    game.input.onPadLost = () => { if (this.game.running && !this.isPaused() && !this.game.player.dead) { this.open('pause'); this.message('The controller was disconnected.'); } };
    game.input.onLockChange = (locked) => {
      if (!locked && this.game.running && !this.game.trailerActive && !this.isPaused() && !this.game.player.dead) this.open('pause');
    };
  }

  // ───────────────────────── HUD ─────────────────────────
  showHUD(v: boolean) { this.hud.classList.toggle('hidden', !v); if (!v) this.clickToPlay.classList.add('hidden'); }

  message(text: string, kind: 'info' | 'skill' | 'level' | 'quest' | 'dream' | 'crime' | 'hint' = 'info') {
    const lucid = this.game.state?.player.lucidity ?? 100;
    if (lucid < 25 && kind !== 'crime' && Math.random() < 0.5) text = glitch(text);
    const el = h('div', { class: `msg msg-${kind}` }, text);
    this.log.appendChild(el);
    while (this.log.children.length > 7) this.log.removeChild(this.log.firstChild!);
    setTimeout(() => el.classList.add('out'), kind === 'hint' ? 9000 : 5500);
    setTimeout(() => el.remove(), kind === 'hint' ? 10000 : 6500);
  }

  regionBanner(name: string, sub = '') {
    clear(this.banner).append(h('div', { class: 'banner-sub' }, sub), h('div', { class: 'banner-title' }, name));
    this.banner.classList.remove('show');
    void this.banner.offsetWidth;
    this.banner.classList.add('show');
  }

  flashDamage() { this.damageEl.classList.remove('on'); void this.damageEl.offsetWidth; this.damageEl.classList.add('on'); }
  pulseFlash() { this.dreamEl.classList.remove('pulse'); void this.dreamEl.offsetWidth; this.dreamEl.classList.add('pulse'); }

  setDream(dream: number, lucid: number) {
    this.dreamEl.style.opacity = String(Math.min(1, dream * 1.2));
    this.hud.classList.toggle('glitch', lucid < 25);
  }

  /** A blow landed: show who, how much, and how well. */
  showHit(a: Actor, dealt: number, how: 'hit' | 'glance' | 'crit') {
    this.showTarget(a);
    const el = h('div', { class: `hit-num ${how}` }, how === 'glance' ? `${Math.max(1, Math.round(dealt))} glancing` : how === 'crit' ? `${Math.round(dealt)} critical!` : `${Math.max(1, Math.round(dealt))}`);
    this.hud.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  /** What the player has learned about a creature: its weaknesses and strengths. */
  private lore(a: Actor): string {
    if (!a.creature || (this.game.state.bestiary[a.creature.id] ?? 0) < KNOWN_AFTER) return '';
    const kinds: [ResistKey, string][] = [['slash', 'blades'], ['crush', 'blunt'], ['pierce', 'piercing'], ['fire', 'fire'], ['frost', 'frost'], ['shock', 'shock'], ['poison', 'poison']];
    const weak = kinds.filter(([k]) => a.resist(k) <= -0.15).map(([, n]) => n), strong = kinds.filter(([k]) => a.resist(k) >= 0.15).map(([, n]) => n);
    if (a.resist('physical') > 0) strong.push('plain steel');
    return [weak.length ? `Weak to ${weak.join(', ')}` : '', strong.length ? `Resists ${strong.join(', ')}` : ''].filter(Boolean).join(' · ');
  }

  /** What a quick slot is called on the device in use. */
  slotName(i: number) {
    const { device, pad } = this.game.input, s = PAD_SLOTS[i];
    return device === 'pad' ? `${s.shift ? pad.label('lb') : ''}${pad.label(s.button)}` : `${i + 1}`;
  }
  /** Put an item or spell in a quick slot, out of any other it was in. */
  setSlot(i: number, what: string) {
    const bar = this.game.state.player.hotbar, at = bar.indexOf(what), id = what.slice(what.indexOf(':') + 1);
    if (at >= 0) bar[at] = null;
    bar[i] = what;
    this.message(`${what.startsWith('spell:') ? spellDef(id, this.game.state)?.name : this.game.itemName(id)} is on ${this.game.input.device === 'pad' ? '' : 'key '}${this.slotName(i)}.`);
  }

  /** Quick slots 1-6: ready a spell, or use an item. */
  useSlot(i: number) {
    const g = this.game, ps = g.state.player, slot = ps.hotbar[i];
    if (!slot) { this.message(g.input.device === 'pad' ? `Slot ${this.slotName(i)} is empty. Choose an item or spell in your pack or spellbook and press ${g.input.pad.label('y')}.` : `Slot ${i + 1} is empty. Point at an item or spell in your pack or spellbook and press ${i + 1}.`); return; }
    const [kind, id] = [slot.slice(0, slot.indexOf(':')), slot.slice(slot.indexOf(':') + 1)];
    if (kind === 'spell') { ps.readied = id; audio.play('ui'); return; }
    if (g.player.count(id) <= 0) { this.message(`You have no ${g.itemName(id)}.`); return; }
    if (g.player.isEquipped(id)) { if (itemDef(id, g.state)?.weapon) g.player.weaponDrawn = !g.player.weaponDrawn; return; }
    g.player.use(id);
  }

  showTarget(a: Actor | null) { this.targetActor = a; this.targetTimer = 4; }

  fade(cb: () => void, dur = 0.7) {
    if (this.fading) { cb(); return; }
    this.fading = true;
    this.fadeEl.style.transitionDuration = `${dur / 2}s`;
    this.fadeEl.classList.add('on');
    setTimeout(() => { cb(); this.fadeEl.classList.remove('on'); this.fading = false; }, (dur / 2) * 1000);
  }

  private sneakWord() {
    const p = this.game.player;
    let most = 0;
    for (const a of this.game.actors.active) if (!a.dead && a.hostile && !a.ally) { if (a.target === p) return 'hunted'; most = Math.max(most, a.awareness); }
    return most > 0.05 ? 'something stirs' : 'hidden';
  }

  updateHUD(dt: number) {
    const g = this.game, p = g.player, ps = g.state.player;
    clear(this.bars).append(
      bar('hp', p.health, p.maxHealth, `${Math.ceil(p.health)}`),
      bar('mp', p.magicka, p.maxMagicka, `${Math.floor(p.magicka)}`),
      bar('sp', p.stamina, p.maxStamina, `${Math.floor(p.stamina)}`),
      bar('lu', ps.lucidity, 100, `${Math.floor(ps.lucidity)}`),
    );
    // compass
    const heading = ((-p.yaw * 180) / Math.PI + 360) % 360;
    clear(this.compassStrip);
    const marks: [number, string, string?][] = [[0, 'N'], [45, '·'], [90, 'E'], [135, '·'], [180, 'S'], [225, '·'], [270, 'W'], [315, '·']];
    // detect life
    const detect = p.effectMag('detectLife');
    if (detect > 0) for (const a of g.actors.active) if (!a.dead && a.pos.distanceTo(p.pos) < detect) marks.push([bearing(p.pos.x, p.pos.z, a.pos.x, a.pos.z), '●', a.hostile ? 'red' : 'green']);
    // nearby discovered settlements
    if (!g.currentCell.interior) for (const s of SETTLEMENTS) if (g.state.visited.includes(s.id)) { const d = Math.hypot(s.center[0] - p.pos.x, s.center[1] - p.pos.z); if (d < 400 && d > s.radius) marks.push([bearing(p.pos.x, p.pos.z, s.center[0], s.center[1]), '◆', 'town']); }
    for (const [b, label, cls] of marks) {
      let d = b - heading; while (d > 180) d -= 360; while (d < -180) d += 360;
      if (Math.abs(d) > 75) continue;
      this.compassStrip.appendChild(h('span', { class: `cm ${cls ?? ''} ${label.length === 1 && 'NESW'.includes(label) ? 'cardinal' : ''}`, style: `left:${50 + (d / 75) * 50}%` }, label));
    }
    // prompt
    const t = g.target;
    if (t) {
      const verb = t.kind === 'npc' ? 'Talk' : t.kind === 'door' ? 'Open' : t.kind === 'container' ? (['valve', 'heart'].includes((t.data as { model?: string }).model ?? '') ? 'Touch' : 'Search') : t.kind === 'corpse' ? 'Search' : t.kind === 'harvest' ? 'Harvest' : t.kind === 'bed' ? 'Sleep' : t.kind === 'sign' ? 'Read' : 'Take';
      const owned = t.kind === 'item' && (t.data as { owner?: string }).owner && !g.mayTake((t.data as { owner: string }).owner);
      const ownedC = t.kind === 'container' && (t.data as { owner?: string }).owner && !g.mayTake((t.data as { owner: string }).owner);
      this.prompt.innerHTML = '';
      this.prompt.append(h('span', { class: 'key' }, g.input.keyName('interact')), ` ${verb} `, h('b', { class: owned || ownedC ? 'owned' : '' }, t.label));
      this.prompt.classList.add('show');
    } else this.prompt.classList.remove('show');
    this.crosshair.classList.toggle('active', !!t);
    // target health
    if (this.targetActor && this.targetTimer > 0 && !this.targetActor.dead) {
      this.targetTimer -= dt;
      clear(this.targetBox).append(h('div', { class: 'target-name' }, this.targetActor.name), bar('hp small', this.targetActor.health, this.targetActor.maxHealth), h('div', { class: 'target-lore' }, this.lore(this.targetActor)));
      this.targetBox.classList.add('show');
    } else this.targetBox.classList.remove('show');
    // status: readied spell / weapon / sneak / effects
    const sp = ps.readied ? spellDef(ps.readied, g.state) : null;
    const w = p.weaponDef();
    const effects = p.effects.filter((e) => e.remaining !== Infinity);
    clear(this.status).append(...[
      h('div', { class: 'st-weapon' }, w ? `${w.icon} ${w.name}` : '✊ Fists', p.weaponDrawn ? '' : h('small', null, ' (sheathed)')),
      h('div', { class: 'st-spell' }, sp ? `✦ ${sp.name}` : h('small', null, 'no spell readied')),
      ps.coating ? h('div', { class: 'st-coat' }, `☠ ${ps.coating.name} (${ps.coating.hits})`) : null,
      p.sneaking ? h('div', { class: 'st-sneak' }, `👁 ${this.sneakWord()}`) : null,
      g.state.bounty > 0 ? h('div', { class: 'st-bounty' }, `Bounty ${g.state.bounty}`) : null,
      effects.length ? h('div', { class: 'st-effects' }, effects.slice(0, 6).map((e) => h('span', { title: e.effect }, `${effectGlyph(e.effect)}${Math.ceil(e.remaining)}`))) : null,
      p.carriedWeight() > p.capacity() ? h('div', { class: 'st-bounty' }, 'Overencumbered') : null,
    ].filter((x): x is HTMLDivElement => !!x));
    clear(this.hotbar).append(...ps.hotbar.map((slot, i) => {
      const id = slot?.slice(slot.indexOf(':') + 1);
      const item = slot?.startsWith('item:') ? itemDef(id!, g.state) : null;
      const spell = slot?.startsWith('spell:') ? spellDef(id!, g.state) : null;
      const n = item ? p.count(id!) : 0;
      const on = (!!spell && ps.readied === id) || (!!item && p.isEquipped(id!));
      return h('div', { class: `hot ${on ? 'on' : ''} ${item && !n ? 'gone' : ''}`, title: item?.name ?? spell?.name ?? '' }, h('i', null, this.slotName(i)), item ? item.icon : spell ? '✦' : '', n > 1 ? h('small', null, n) : null);
    }));
    // click-to-continue overlay
    this.clickToPlay.classList.toggle('hidden', g.input.engaged || this.isPaused() || p.dead);
    for (const s of this.stack) s.refresh?.();
  }

  // ───────────────────────── screen stack ─────────────────────────
  isPaused() { return this.stack.length > 0; }

  push(screen: Screen) {
    this.stack.push(screen);
    this.layer.appendChild(screen.el);
    this.game.input.unlock();
    this.game.input.clearAll();
    audio.play('ui');
  }

  pop(name?: string) {
    const idx = name ? this.stack.findIndex((s) => s.name === name) : this.stack.length - 1;
    if (idx < 0) return;
    const [s] = this.stack.splice(idx, 1);
    s.el.remove();
    s.onClose?.();
    if (!this.stack.length && this.game.running && !this.game.player.dead) this.game.input.lock();
  }

  top() { return this.stack[this.stack.length - 1]; }
  has(name: string) { return this.stack.some((s) => s.name === name); }
  closeAll() { while (this.stack.length) this.pop(); }

  /** Open a named screen (toggle if it is already on top). */
  open(name: string) {
    if (this.top()?.name === name) { this.pop(); return; }
    const menuScreens = ['inventory', 'journal', 'map', 'stats', 'spells'];
    if (menuScreens.includes(name) && this.top() && menuScreens.includes(this.top()!.name)) this.pop();
    const g = this.game;
    switch (name) {
      case 'inventory': this.push(S.inventoryScreen(this)); break;
      case 'journal': this.push(S.journalScreen(this)); break;
      case 'map': this.push(S.mapScreen(this)); break;
      case 'stats': this.push(S.statsScreen(this)); break;
      case 'spells': this.push(S.spellsScreen(this)); break;
      case 'alchemy': this.push(S.alchemyScreen(this)); break;
      case 'pause': this.push(S.pauseScreen(this)); break;
      case 'settings': this.push(S.settingsScreen(this)); break;
      case 'controls': this.push(S.controlsScreen(this)); break;
      case 'save': this.push(S.saveScreen(this)); break;
      case 'load': this.push(S.loadScreen(this)); break;
      case 'rest': {
        const why = g.canRest();
        if (why) { this.message(why); return; }
        this.openRest(false);
        break;
      }
    }
  }

  /** Leave the top screen, if it can be left. */
  back() {
    const g = this.game, top = this.top();
    if (!top) return;
    if (!g.running || g.player.dead) { if (this.stack.length > 1) this.pop(); return; }
    if (top.name === 'dialogue') this.dialogueUI.goodbye();
    else if (!top.modal) this.pop(); // a modal screen must be answered
  }

  handleKeys(input: Input) {
    const g = this.game;
    if (!g.running) { if (input.keyPressed('Escape')) this.back(); return; }
    if (g.player.dead) return;
    if (input.keyPressed('Escape')) {
      if (this.stack.length) this.back(); else this.open('pause');
      return;
    }
    if (input.device === 'pad') { this.handlePad(input); return; }
    for (let i = 0; i < 6; i++) {
      if (!input.keyPressed(`Digit${i + 1}`)) continue;
      const top = this.top()?.name;
      if (!top) this.useSlot(i);
      else if ((top === 'inventory' || top === 'spells') && this.hovered) this.setSlot(i, this.hovered);
    }
    const blocking = this.stack.some((s) => s.modal || ['dialogue', 'barter', 'container', 'levelup', 'pause', 'settings', 'save', 'load', 'controls', 'book', 'spellmaker', 'travel', 'training', 'buyspells', 'rest', 'arrest', 'prompt', 'credits', 'letters', 'quickslot'].includes(s.name));
    if (blocking) return;
    if (input.wasPressed('inventory')) this.open('inventory');
    else if (input.wasPressed('journal')) this.open('journal');
    else if (input.wasPressed('map')) this.open('map');
    else if (input.wasPressed('stats')) this.open('stats');
    else if (input.wasPressed('spells')) this.open('spells');
    else if (input.wasPressed('rest') && !this.stack.length) this.open('rest');
    else if (input.wasPressed('quicksave')) g.save('quick');
    else if (input.wasPressed('quickload')) g.load('quick');
  }

  /** Controller buttons that belong to the interface while no screen is open. PadNav has them once one is. */
  private handlePad(input: Input) {
    if (this.stack.length) return;
    const slot = input.padSlot();
    if (input.pad.pressed('menu')) this.open('pause');
    else if (input.pad.pressed('view')) this.open('inventory');
    else if (slot >= 0) this.useSlot(slot);
    input.pad.clearPressed(); // the screen this opened must not answer the same press
  }

  updatePaused() { /* screens refresh themselves on interaction */ }

  // ───────────────────────── entry points used by the game ─────────────────────────
  openMainMenu() { this.closeAll(); this.push(S.mainMenu(this)); }
  openCreation() { this.closeAll(); this.push(S.creationScreen(this)); }
  openContainer(v: ContainerView) { this.push(S.containerScreen(this, v)); }
  openLetters(field: HTMLInputElement) { this.push(S.lettersScreen(this, field)); }
  openQuickSlots(what: string) { this.push(S.quickSlotScreen(this, what)); }
  openRest(inBed: boolean) { this.push(S.restScreen(this, inBed)); }
  openLevelUp() { this.push(S.levelUpScreen(this)); }
  openDeath() { this.push(S.deathScreen(this)); }
  openArrest(guard: Actor) { this.push(S.arrestScreen(this, guard)); }
  showSign(lines: string[]) { this.push(S.signScreen(this, lines)); }
  openCredits(title: string, text: string) { this.closeAll(); this.push(S.creditsScreen(this, title, text)); }
  /** Remove one specific screen (used by chained prompts). */
  remove(screen: Screen) { const i = this.stack.indexOf(screen); if (i < 0) return; this.stack.splice(i, 1); screen.el.remove(); screen.onClose?.(); if (!this.stack.length && this.game.running && !this.game.player.dead) this.game.input.lock(); }
  openPrompt(title: string, text: string, choices: DialogueChoice[]) { if (this.has('dialogue')) this.dialogueUI.close(); this.push(S.promptScreen(this, title, text, choices)); }
  openDialogue(a: Actor) { this.dialogueUI.open(a); }
  closeDialogue() { if (this.has('dialogue')) this.dialogueUI.close(); }
  dialogueGoodbye() { this.dialogueUI.pendingGoodbye = true; }
  openBook(itemId: string) {
    const d = itemDef(itemId, this.game.state);
    if (d?.book) this.openBookById(d.book, itemId);
  }
  openBookById(bookId: string, itemId?: string) {
    const b = BOOKS.find((x) => x.id === bookId);
    if (!b) { this.message('The pages are blank.'); return; }
    this.push(S.bookScreen(this, b, itemId));
  }
}

function bearing(x: number, z: number, tx: number, tz: number) {
  const a = (Math.atan2(tx - x, -(tz - z)) * 180) / Math.PI;
  return (a + 360) % 360;
}

function glitch(t: string) {
  const chars = '▓▒░╳ᚠᚢᛞ?';
  return t.split('').map((c) => (c !== ' ' && Math.random() < 0.12 ? chars[Math.floor(Math.random() * chars.length)] : c)).join('');
}

function effectGlyph(e: string) {
  const m: Record<string, string> = { restoreHealth: '❤', fireDamage: '🔥', frostDamage: '❄', shockDamage: '⚡', poison: '☠', feather: '🪶', jump: '⤒', levitate: '☁', waterWalking: '≈', light: '☀', nightEye: '◐', dreamwalk: '◌', shield: '⛨', speed: '»', resistFire: '♨', resistFrost: '❅', resistShock: 'ϟ', resistPoison: '✚', fortifyAttribute: '↑', detectLife: '◎', swiftSwim: '~' };
  return m[e] ?? '✦';
}

export { formatTime };
