/**
 * Menus on a controller. Screens are ordinary clickable HTML, so rather than teach each one about controllers this
 * moves a selection between whatever can be clicked on the top screen, and clicks it. New screens work unaided.
 */
import type { UI, Screen } from './UI';
import type { PadButton } from '../engine/Gamepad';
import { h, clear } from './dom';
import { audio } from '../engine/Audio';

/** Everything worth stopping on. Things with a title are there to be read. */
const PICK = 'button:not(.win-close), .row, .card, .swatch, .slot.filled, input, select, [title]';
/** Where the selection starts on a new screen: the first of these that is there. */
const START = ['.dlg-choices .btn', '.btn.topic', '.card.on', '.creation .name-input', '.swatch.on', '.row.on', '.list .row', '.menu-buttons .btn', '.btn.primary', '.tab.on', PICK];
/** What the right stick scrolls, when the screen has a page to read. */
const PAGES = ['.dlg-transcript', '.jl-page', '.ledger', '.cards'];
const PAGES_OF_MENU = ['inventory', 'journal', 'map', 'stats', 'spells'];
const FIRST_REPEAT = 0.36, REPEAT = 0.085;
type Dir = 'up' | 'down' | 'left' | 'right';

export class PadNav {
  private focus: HTMLElement | null = null;
  private screen: Screen | null = null;
  private remembered = new WeakMap<Screen, HTMLElement>();
  private legend = h('div', { class: 'pad-legend hidden' });
  private slip = h('div', { class: 'pad-slip hidden' });
  private legendText = '';
  private held: Dir | null = null;
  private heldFor = 0;
  /** A number or drop-down has been picked up: directions change it until it is put down. */
  private editing = false;

  constructor(private ui: UI) { ui.root.append(this.slip, this.legend); }

  update(dt: number) {
    const input = this.ui.game.input, pad = input.pad, top = this.ui.top() ?? null;
    const on = input.device === 'pad' && !!top;
    this.legend.classList.toggle('hidden', !on);
    if (!on) { this.select(null); this.screen = null; this.held = null; return; }
    if (top !== this.screen) {
      this.screen = top;
      const old = this.remembered.get(top);
      this.select(old?.isConnected ? old : this.first(top));
    } else if (!this.focus?.isConnected) this.select(this.first(top));

    if (this.editing && !this.isField()) this.editing = false;
    if (this.editing && (pad.pressed('a') || pad.pressed('b'))) { this.editing = false; audio.play('ui'); }
    else if (pad.pressed('a')) this.press();
    else if (pad.pressed('b')) this.back(top);
    else if (pad.pressed('x')) this.second(top);
    else if (pad.pressed('y')) this.third(top);
    else if (pad.pressed('menu')) this.confirm(top);
    else if (pad.pressed('view') && PAGES_OF_MENU.includes(top.name)) this.ui.back();
    else if (pad.pressed('lb') || pad.pressed('rb')) this.turn(top, pad.pressed('rb') ? 1 : -1);
    else if (pad.pressed('lt') || pad.pressed('rt')) this.tab(top, pad.pressed('rt') ? 1 : -1);
    else this.steer(dt);
    if (this.ui.top() === top) { this.scroll(top, pad.right.y * 900 * dt); this.describe(top); }
  }

  // ───────────────────────── choosing ─────────────────────────
  private all(s: Screen) {
    return Array.from(s.el.querySelectorAll<HTMLElement>(PICK)).filter((e) => e.offsetParent && !(e.matches('.row') && e.querySelector('button')));
  }
  private first(s: Screen): HTMLElement | null {
    const all = this.all(s);
    for (const q of START) { const e = all.find((x) => x.matches(q)); if (e) return e; }
    return null;
  }
  private select(e: HTMLElement | null) {
    if (e === this.focus) return;
    if (this.focus) { this.focus.classList.remove('pad-focus', 'pad-edit'); this.focus.dispatchEvent(new MouseEvent('mouseleave')); }
    this.focus = e;
    const tip = e?.title ?? '';
    this.slip.classList.toggle('hidden', !tip);
    if (!e) return;
    if (this.screen) this.remembered.set(this.screen, e);
    e.classList.add('pad-focus');
    e.dispatchEvent(new MouseEvent('mouseenter')); // lists use this to know what a quick slot would take
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (tip) this.place(e, tip);
  }
  /** Item details, which a mouse gets by hovering. */
  private place(e: HTMLElement, tip: string) {
    const [head, ...lines] = tip.split('\n');
    clear(this.slip).append(h(lines.length ? 'b' : 'div', null, head), ...lines.map((l) => h('div', null, l)));
    const r = e.getBoundingClientRect(), s = this.slip.getBoundingClientRect();
    const x = r.right + 12 + s.width < innerWidth ? r.right + 12 : r.left - 12 - s.width > 0 ? r.left - 12 - s.width : innerWidth - s.width - 12;
    this.slip.style.left = `${x}px`;
    this.slip.style.top = `${Math.max(12, Math.min(r.top, innerHeight - s.height - 48))}px`;
  }

  private steer(dt: number) {
    const pad = this.ui.game.input.pad, s = pad.left;
    const stick: Dir | null = Math.hypot(s.x, s.y) < 0.5 ? null : Math.abs(s.x) > Math.abs(s.y) ? (s.x > 0 ? 'right' : 'left') : s.y > 0 ? 'down' : 'up';
    const dir = (['up', 'down', 'left', 'right'] as const).find((d) => pad.isDown(d)) ?? stick;
    if (dir !== this.held) { this.held = dir; this.heldFor = 0; if (dir) this.move(dir, false); return; }
    if (!dir) return;
    this.heldFor += dt;
    if (this.heldFor > FIRST_REPEAT) { this.heldFor -= REPEAT; this.move(dir, true); }
  }

  private move(dir: Dir, repeating: boolean) {
    const from = this.focus, s = this.screen;
    if (!s) return;
    if (!from) { this.select(this.first(s)); return; }
    if (this.editing) { this.adjust(from, dir === 'right' || dir === (from instanceof HTMLSelectElement ? 'down' : 'up') ? 1 : -1, repeating); return; }
    if ((dir === 'left' || dir === 'right') && from.matches('[type=range]') && this.adjust(from, dir === 'right' ? 1 : -1, repeating)) return;
    const a = from.getBoundingClientRect(), home = scroller(from);
    let best: HTMLElement | null = null, bestScore = Infinity;
    for (const e of this.all(s)) {
      if (e === from) continue;
      const box = scroller(e), b = e.getBoundingClientRect();
      if (box !== home && !inView(b, box)) continue; // scrolled out of sight in some other list
      const across = dir === 'left' || dir === 'right';
      const [a0, a1, b0, b1, c0, c1, d0, d1] = across ? [a.left, a.right, b.left, b.right, a.top, a.bottom, b.top, b.bottom] : [a.top, a.bottom, b.top, b.bottom, a.left, a.right, b.left, b.right];
      const forward = dir === 'right' || dir === 'down';
      if (forward ? (b0 + b1) / 2 <= (a0 + a1) / 2 + 2 : (b0 + b1) / 2 >= (a0 + a1) / 2 - 2) continue;
      const gap = Math.max(0, forward ? b0 - a1 : a0 - b1), aside = Math.max(0, d0 - c1, c0 - d1);
      const score = gap + aside * (across ? 5 : 2) + Math.abs((c0 + c1) / 2 - (d0 + d1) / 2) * 0.06;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    if (best) this.select(best);
  }

  // ───────────────────────── acting ─────────────────────────
  private isField() { return !!this.focus?.matches('select, [type=number]'); }
  /** Sliders, numbers and drop-downs change in place. */
  private adjust(e: HTMLElement, by: number, fast: boolean): boolean {
    if (e instanceof HTMLSelectElement) { e.selectedIndex = Math.max(0, Math.min(e.options.length - 1, e.selectedIndex + by)); return this.changed(e, 'change'); }
    if (!(e instanceof HTMLInputElement) || !['range', 'number'].includes(e.type)) return false;
    for (let i = 0; i < (fast && e.type === 'number' ? 3 : 1); i++) if (by > 0) e.stepUp(); else e.stepDown();
    return this.changed(e, e.type === 'range' ? 'input' : 'change');
  }
  private changed(e: HTMLElement, kind: 'input' | 'change') { this.keepPlace(() => e.dispatchEvent(new Event(kind, { bubbles: true }))); return true; }

  /** Most screens rebuild themselves on every click. Do something, then find the same thing again. */
  private keepPlace(act: () => void) {
    const s = this.screen!, old = this.focus!;
    const before = this.all(s), at = before.indexOf(old), text = old.textContent, hadChoices = !!s.el.querySelector('.dlg-choices');
    const step = !!old.closest('.creation .row-buttons'), box = scroller(old), top = box?.scrollTop ?? 0, boxClass = box?.className;
    act();
    if (this.ui.top() !== s) return;
    if (step || (!hadChoices && s.el.querySelector('.dlg-choices'))) { this.select(this.first(s)); return; }
    if (old.isConnected) return;
    const after = this.all(s);
    const near = (list: HTMLElement[]) => list.reduce<HTMLElement | null>((b, e) => (!b || Math.abs(after.indexOf(e) - at) < Math.abs(after.indexOf(b) - at) ? e : b), null);
    const next = near(after.filter((e) => e.tagName === old.tagName && e.textContent === text)) ?? after[Math.min(at, after.length - 1)] ?? null;
    const list = next && scroller(next);
    if (list && list.className === boxClass) list.scrollTop = top;
    this.select(next);
  }

  private press() {
    const e = this.focus;
    if (!e) return;
    if (e instanceof HTMLInputElement && e.type === 'text') { this.ui.openLetters(e); return; }
    if (this.isField()) { this.editing = true; audio.play('ui'); return; }
    this.keepPlace(() => e.click());
  }
  private back(top: Screen) {
    const b = this.button(top, 'Back');
    if (b) this.clickStep(b); else { audio.play('ui'); this.ui.back(); }
  }
  /** The menu button: go on, where a screen has a way on, or else close the menus. */
  private confirm(top: Screen) {
    const b = top.el.querySelector<HTMLElement>('.btn.primary:not(.dim)');
    if (b && top.name !== 'pause') this.clickStep(b);
    else if (!top.modal) this.ui.back();
  }
  private clickStep(b: HTMLElement) { this.select(b); this.keepPlace(() => b.click()); }
  private button(s: Screen, label: string) { return Array.from(s.el.querySelectorAll<HTMLElement>('.btn')).find((b) => b.textContent === label); }

  private isRow() { return !!this.focus?.matches('.row'); }
  private second(top: Screen) {
    const e = this.focus;
    if (top.name === 'letters') { this.button(top, '⌫')?.click(); return; }
    if (!e || !this.isRow()) return;
    if (top.name === 'inventory') this.keepPlace(() => e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
    if (top.name === 'container') this.keepPlace(() => e.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })));
  }
  private third(top: Screen) {
    if ((top.name === 'inventory' || top.name === 'spells') && this.ui.hovered) this.ui.openQuickSlots(this.ui.hovered);
    if (top.name === 'container') this.button(top, 'Take all')?.click();
  }
  /** The bumpers leaf through the pack, journal, map, character sheet and spellbook, or through a book. */
  private turn(top: Screen, by: number) {
    const i = PAGES_OF_MENU.indexOf(top.name);
    if (i >= 0) this.ui.open(PAGES_OF_MENU[(i + by + PAGES_OF_MENU.length) % PAGES_OF_MENU.length]);
    else if (top.name === 'book') { const b = this.button(top, by > 0 ? 'Next ▶' : '◀ Prev'); if (b) this.clickStep(b); }
  }
  private tab(top: Screen, by: number) {
    const tabs = Array.from(top.el.querySelectorAll<HTMLElement>('.tab')), i = tabs.findIndex((t) => t.classList.contains('on'));
    if (!tabs.length) return;
    tabs[(i + by + tabs.length) % tabs.length].click();
    this.select(this.first(top));
  }

  private scroll(top: Screen, by: number) {
    if (Math.abs(by) < 0.5) return;
    const page = PAGES.map((q) => top.el.querySelector<HTMLElement>(q)).find((e) => e && e.scrollHeight > e.clientHeight + 1);
    (page ?? (this.focus && scroller(this.focus)) ?? top.el.querySelector<HTMLElement>('.win-body'))?.scrollBy(0, by);
  }

  /** The line of button names along the bottom of the screen. */
  private describe(top: Screen) {
    const e = this.focus, parts: [PadButton | PadButton[], string][] = [];
    const input = e instanceof HTMLInputElement ? e.type : e instanceof HTMLSelectElement ? 'select' : '';
    if (input === 'range' || this.editing) parts.push([['left', 'right'], 'Change']);
    if (this.isField()) parts.push(['a', this.editing ? 'Done' : 'Change']);
    else if (input === 'text') parts.push(['a', 'Write']);
    else if (input !== 'range' && !this.isField() && e?.matches('button, .row, .card, .swatch, .slot, input')) parts.push(['a', top.name === 'inventory' && this.isRow() ? 'Use' : top.name === 'container' && this.isRow() ? 'Move one' : 'Choose']);
    if (top.name === 'letters') parts.push(['x', 'Rub out']);
    if (this.isRow()) {
      if (top.name === 'inventory') parts.push(['x', 'Drop one']);
      if (top.name === 'container') parts.push(['x', 'Move all of it']);
      if ((top.name === 'inventory' || top.name === 'spells') && this.ui.hovered) parts.push(['y', 'Quick slot']);
    }
    if (top.name === 'container') parts.push(['y', 'Take all']);
    if (top.el.querySelector('.tab')) parts.push([['lt', 'rt'], 'Tab']);
    if (PAGES_OF_MENU.includes(top.name) || top.name === 'book') parts.push([['lb', 'rb'], 'Turn']);
    const go = top.name !== 'pause' && top.el.querySelector<HTMLElement>('.btn.primary:not(.dim)');
    if (go && go !== e) parts.push(['menu', go.textContent ?? '']);
    if (this.button(top, 'Back') || !top.modal || (top.name === 'death' ? false : this.ui.stack.length > 1)) parts.push(['b', top.name === 'dialogue' ? 'Goodbye' : 'Back']);
    const pad = this.ui.game.input.pad;
    this.focus?.classList.toggle('pad-edit', this.editing);
    const text = JSON.stringify(parts) + pad.family;
    if (text === this.legendText) return;
    this.legendText = text;
    clear(this.legend).append(...parts.map(([b, what]) => h('span', null, (Array.isArray(b) ? b : [b]).map((x) => h('span', { class: 'key' }, pad.label(x))), ` ${what}`)));
  }
}

function scroller(e: HTMLElement): HTMLElement | null {
  for (let p = e.parentElement; p && !p.classList.contains('overlay'); p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  return null;
}
function inView(r: DOMRect, box: HTMLElement | null) {
  if (!box) return true;
  const b = box.getBoundingClientRect();
  return r.bottom > b.top + 2 && r.top < b.bottom - 2;
}
