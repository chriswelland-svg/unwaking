/** One game controller, read through the browser's Gamepad API: sticks with dead zones, button edges, rumble. */

export type PadButton = 'a' | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'lt' | 'rt' | 'view' | 'menu' | 'l3' | 'r3' | 'up' | 'down' | 'left' | 'right';
/** Button order of the "standard" mapping. a, b, x, y are places (bottom, right, left, top), not printed letters. */
const ORDER: PadButton[] = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'l3', 'r3', 'up', 'down', 'left', 'right'];

const ARROWS = { up: '↑', down: '↓', left: '←', right: '→' };
const LABELS: Record<'xbox' | 'playstation' | 'nintendo', Record<PadButton, string>> = {
  xbox: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', view: 'View', menu: 'Menu', l3: 'LS', r3: 'RS', ...ARROWS },
  playstation: { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', view: 'Create', menu: 'Options', l3: 'L3', r3: 'R3', ...ARROWS },
  nintendo: { a: 'B', b: 'A', x: 'Y', y: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', view: '−', menu: '+', l3: 'LS', r3: 'RS', ...ARROWS },
};

const DEAD = 0.18, FULL = 0.95;
/** A trigger counts as pulled past this point, and as let go a little below it. */
const PULL = 0.4, RELEASE = 0.25;

export interface Stick { x: number; y: number }

export class Pad {
  connected = false;
  family: keyof typeof LABELS = 'xbox';
  left: Stick = { x: 0, y: 0 };
  right: Stick = { x: 0, y: 0 };
  private down = new Set<PadButton>();
  private edges = new Set<PadButton>();
  private index = -1;
  private raw: Gamepad | null = null;

  /** Read the controller. Returns true if the player touched it this frame. */
  poll(): boolean {
    this.edges.clear();
    const all = Array.from(navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g?.connected);
    // keep the pad in use; move to another one as soon as someone presses a button on it
    const g = all.find((x) => x.index !== this.index && x.buttons.some((b) => b.pressed)) ?? all.find((x) => x.index === this.index) ?? all[0];
    this.connected = !!g;
    this.raw = g ?? null;
    if (!g || !document.hasFocus()) { this.down.clear(); this.left = { x: 0, y: 0 }; this.right = { x: 0, y: 0 }; return false; }
    if (g.index !== this.index) { this.index = g.index; this.family = familyOf(g.id); this.down.clear(); }
    ORDER.forEach((name, i) => {
      const b = g.buttons[i], was = this.down.has(name);
      const on = !!b && (name === 'lt' || name === 'rt' ? b.value > (was ? RELEASE : PULL) || (b.pressed && b.value === 0) : b.pressed);
      if (on && !was) this.edges.add(name);
      if (on) this.down.add(name); else this.down.delete(name);
    });
    this.left = stick(g.axes[0], g.axes[1]);
    this.right = stick(g.axes[2], g.axes[3]);
    return this.edges.size > 0 || Math.hypot(this.left.x, this.left.y) > 0.3 || Math.hypot(this.right.x, this.right.y) > 0.3;
  }

  isDown(b: PadButton) { return this.down.has(b); }
  pressed(b: PadButton) { return this.edges.has(b); }
  get anyPressed() { return this.edges.size > 0; }
  /** Forget this frame's presses, so one press is never answered twice. */
  clearPressed() { this.edges.clear(); }
  label(b: PadButton) { return LABELS[this.family][b]; }

  rumble(strong: number, weak: number, ms: number) {
    const v = this.raw?.vibrationActuator;
    if (!v?.playEffect) return;
    v.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => { /* this pad cannot */ });
  }
}

function familyOf(id: string): keyof typeof LABELS {
  if (/054c|sony|playstation|dualshock|dualsense|^wireless controller/i.test(id)) return 'playstation';
  if (/057e|nintendo|joy-con|pro controller/i.test(id)) return 'nintendo';
  return 'xbox';
}

/** Round dead zone, rescaled so movement starts from nothing at its edge. */
function stick(x = 0, y = 0): Stick {
  const m = Math.hypot(x, y);
  if (m < DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, (m - DEAD) / (FULL - DEAD)) / m;
  return { x: x * k, y: y * k };
}
