/** Keyboard/mouse input with pointer lock and per-frame "pressed" edges. */

export type ActionName =
  | 'forward' | 'back' | 'left' | 'right' | 'jump' | 'run' | 'sneak' | 'autorun'
  | 'interact' | 'ready' | 'cast' | 'inventory' | 'journal' | 'map' | 'stats' | 'spells' | 'rest'
  | 'quicksave' | 'quickload' | 'menu' | 'toggleRun';

export const DEFAULT_BINDINGS: Record<ActionName, string[]> = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  jump: ['Space'], run: ['ShiftLeft', 'ShiftRight'], sneak: ['KeyC', 'ControlLeft'], autorun: ['KeyQ'], toggleRun: ['CapsLock'],
  interact: ['KeyE'], ready: ['KeyF'], cast: ['KeyR'],
  inventory: ['Tab', 'KeyI'], journal: ['KeyJ'], map: ['KeyM'], stats: ['KeyK'], spells: ['KeyP'], rest: ['KeyT'],
  quicksave: ['F5'], quickload: ['F9'], menu: ['Escape'],
};

export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  mouse = { dx: 0, dy: 0, wheel: 0, buttons: new Set<number>(), pressedButtons: new Set<number>(), releasedButtons: new Set<number>() };
  locked = false;
  bindings = DEFAULT_BINDINGS;
  /** Keys that should not reach the browser (Tab, F5...). */
  private swallow = new Set(['Tab', 'F5', 'F9', 'Space', 'CapsLock']);
  onLockChange?: (locked: boolean) => void;

  constructor(private canvas: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (isTyping(e)) return;
      if (this.swallow.has(e.code) || (e.code.startsWith('F') && e.code.length <= 3)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      this.released.add(e.code);
    });
    window.addEventListener('blur', () => { this.down.clear(); this.mouse.buttons.clear(); });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      this.mouse.buttons.add(e.button); this.mouse.pressedButtons.add(e.button);
    });
    window.addEventListener('mouseup', (e) => {
      if (this.mouse.buttons.has(e.button)) this.mouse.releasedButtons.add(e.button);
      this.mouse.buttons.delete(e.button);
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouse.dx += e.movementX; this.mouse.dy += e.movementY;
    });
    window.addEventListener('wheel', (e) => { if (this.locked) this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.mouse.buttons.clear(); }
      this.onLockChange?.(this.locked);
    });
  }

  lock() {
    if (this.locked) return;
    const p = this.canvas.requestPointerLock?.() as unknown;
    if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => { /* user gesture needed */ });
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  isDown(a: ActionName) { return this.bindings[a].some((k) => this.down.has(k)); }
  wasPressed(a: ActionName) { return this.bindings[a].some((k) => this.pressed.has(k)); }
  wasReleased(a: ActionName) { return this.bindings[a].some((k) => this.released.has(k)); }
  keyPressed(code: string) { return this.pressed.has(code); }
  mouseDown(b: number) { return this.mouse.buttons.has(b); }
  mousePressed(b: number) { return this.mouse.pressedButtons.has(b); }
  mouseReleased(b: number) { return this.mouse.releasedButtons.has(b); }

  /** Call at the end of each frame. */
  endFrame() {
    this.pressed.clear(); this.released.clear();
    this.mouse.pressedButtons.clear(); this.mouse.releasedButtons.clear();
    this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.wheel = 0;
  }
  clearAll() { this.down.clear(); this.pressed.clear(); this.released.clear(); this.mouse.buttons.clear(); }
}

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) && e.code !== 'Escape';
}
