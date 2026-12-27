/** Keyboard, mouse (with pointer lock) and game controller, with per-frame "pressed" edges. */
import { Pad, type PadButton } from './Gamepad';

export type ActionName =
  | 'forward' | 'back' | 'left' | 'right' | 'jump' | 'run' | 'sneak' | 'autorun'
  | 'interact' | 'ready' | 'cast' | 'inventory' | 'journal' | 'map' | 'stats' | 'spells' | 'rest'
  | 'quicksave' | 'quickload' | 'menu' | 'toggleRun';

/** Control is left unbound: Ctrl+W, sneaking forward, would close the browser tab. */
export const DEFAULT_BINDINGS: Record<ActionName, string[]> = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  jump: ['Space'], run: ['ShiftLeft', 'ShiftRight'], sneak: ['KeyC'], autorun: ['KeyQ'], toggleRun: ['CapsLock'],
  interact: ['KeyE'], ready: ['KeyF'], cast: ['KeyR'],
  inventory: ['Tab', 'KeyI'], journal: ['KeyJ'], map: ['KeyM'], stats: ['KeyK'], spells: ['KeyP'], rest: ['KeyT'],
  quicksave: ['F5'], quickload: ['F9'], menu: ['Escape'],
};

/** What the controller's buttons do in play. Sticks, the quick slots and the menus are read separately. */
export const PAD_BINDINGS: Partial<Record<ActionName, PadButton>> = {
  interact: 'a', sneak: 'b', ready: 'x', jump: 'y', cast: 'rb', run: 'l3', inventory: 'view', menu: 'menu',
};
/** Mouse buttons as triggers: attack and guard. */
const PAD_MOUSE: Record<number, PadButton> = { 0: 'rt', 2: 'lt' };
/** Quick slots 1-6. The last two need the left bumper held. */
export const PAD_SLOTS: { button: PadButton; shift: boolean }[] = [
  { button: 'up', shift: false }, { button: 'right', shift: false }, { button: 'down', shift: false }, { button: 'left', shift: false },
  { button: 'up', shift: true }, { button: 'right', shift: true },
];
/** Radians per second with the stick held over, at sensitivity 1. */
const LOOK_SPEED = 3.1;
/** Mouse travel, in pixels, that counts as going back to the mouse rather than a knocked desk. */
const MOUSE_WAKES = 12;

export class Input {
  pad = new Pad();
  /** What the player last used. It decides which prompts are shown and whether play needs the mouse captured. */
  device: 'keys' | 'pad' = 'keys';
  /** Set by the game each frame: in play a loose mouse is ignored, in menus it takes over again. */
  playing = false;
  onDeviceChange?: (device: 'keys' | 'pad') => void;
  onPadLost?: () => void;
  private sprint = false;
  private mouseTravel = 0;
  private down = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  mouse = { dx: 0, dy: 0, wheel: 0, buttons: new Set<number>(), pressedButtons: new Set<number>(), releasedButtons: new Set<number>() };
  locked = false;
  bindings = DEFAULT_BINDINGS;
  /** Keys that should not reach the browser (Tab, F5...). F11 and F12 still do, for full screen and the console. */
  private swallow = new Set(['Tab', 'F5', 'F9', 'Space', 'CapsLock']);
  onLockChange?: (locked: boolean) => void;

  constructor(private canvas: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      this.setDevice('keys');
      if (isTyping(e)) return;
      if (this.swallow.has(e.code) || /^F([1-9]|10)$/.test(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      this.released.add(e.code);
    });
    window.addEventListener('blur', () => { this.down.clear(); this.mouse.buttons.clear(); });
    window.addEventListener('mousedown', () => this.setDevice('keys'), true);
    canvas.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      this.mouse.buttons.add(e.button); this.mouse.pressedButtons.add(e.button);
    });
    window.addEventListener('mouseup', (e) => {
      if (this.mouse.buttons.has(e.button)) this.mouse.releasedButtons.add(e.button);
      this.mouse.buttons.delete(e.button);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.device === 'pad' && (this.locked || !this.playing)) {
        this.mouseTravel += Math.abs(e.movementX) + Math.abs(e.movementY);
        if (this.mouseTravel > MOUSE_WAKES) this.setDevice('keys');
      }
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

  /** Read the controller. Call at the start of each frame. */
  poll() {
    const had = this.pad.connected, touched = this.pad.poll();
    if (touched) this.setDevice('pad');
    else if (had && !this.pad.connected && this.device === 'pad') { this.setDevice('keys'); this.onPadLost?.(); }
    // a click of the stick keeps you sprinting until you let the stick go
    if (this.pad.pressed('l3')) this.sprint = !this.sprint;
    if (Math.hypot(this.pad.left.x, this.pad.left.y) < 0.3) this.sprint = false;
  }
  private setDevice(d: 'keys' | 'pad') {
    this.mouseTravel = 0;
    if (d === this.device) return;
    this.device = d;
    this.onDeviceChange?.(d);
  }
  /** The player's hands are on the game: the mouse is captured, or a controller is in use. */
  get engaged() { return this.locked || this.device === 'pad'; }

  /** Turn from the right stick this frame, in radians. Gentle near the middle for aiming, quick at the edge. */
  look(dt: number): { yaw: number; pitch: number } {
    const { x, y } = this.pad.right, k = Math.hypot(x, y) ** 0.9 * LOOK_SPEED * dt;
    return { yaw: x * k, pitch: y * k * 0.7 };
  }
  /** The quick slot the controller asked for this frame, or -1. */
  padSlot() { return PAD_SLOTS.findIndex((s) => this.pad.pressed(s.button) && this.pad.isDown('lb') === s.shift); }
  /** The name of the key or button for an action, for prompts on screen. */
  keyName(a: ActionName) {
    const b = PAD_BINDINGS[a];
    return this.device === 'pad' && b ? this.pad.label(b) : this.bindings[a][0].replace(/^(Key|Digit)/, '');
  }

  lock() {
    if (this.locked || this.device === 'pad') return;
    const p = this.canvas.requestPointerLock?.() as unknown;
    if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => { /* user gesture needed */ });
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  isDown(a: ActionName) {
    const b = PAD_BINDINGS[a];
    return this.bindings[a].some((k) => this.down.has(k)) || (a === 'run' ? this.sprint : !!b && this.pad.isDown(b));
  }
  wasPressed(a: ActionName) {
    const b = PAD_BINDINGS[a];
    return this.bindings[a].some((k) => this.pressed.has(k)) || (!!b && this.pad.pressed(b));
  }
  wasReleased(a: ActionName) { return this.bindings[a].some((k) => this.released.has(k)); }
  keyPressed(code: string) { return this.pressed.has(code); }
  mouseDown(b: number) { return this.mouse.buttons.has(b) || (b in PAD_MOUSE && this.pad.isDown(PAD_MOUSE[b])); }
  mousePressed(b: number) { return this.mouse.pressedButtons.has(b) || (b in PAD_MOUSE && this.pad.pressed(PAD_MOUSE[b])); }
  mouseReleased(b: number) { return this.mouse.releasedButtons.has(b); }

  /** Call at the end of each frame. */
  endFrame() {
    this.pressed.clear(); this.released.clear();
    this.mouse.pressedButtons.clear(); this.mouse.releasedButtons.clear();
    this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.wheel = 0;
  }
  clearAll() { this.pad.clearPressed(); this.sprint = false; this.down.clear(); this.pressed.clear(); this.released.clear(); this.mouse.buttons.clear(); }
}

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) && e.code !== 'Escape';
}
