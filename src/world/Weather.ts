/**
 * Weather over the island: rain, fog, spore drift and dreamrot haze. What the sky does is worked out from the
 * save's birthday, the region and the hour, so nothing is stored, it carries on through sleep and travel, and
 * a reloaded save finds the weather it left.
 */
import * as THREE from 'three';
import { clamp, hashString, mulberry32, smoothstep } from '../engine/math';
import { ENV, ENV_GLSL } from '../render/env';
import { REGIONS } from '../data/world';
import { HEIGHT_GLSL } from './Ground';

export type WeatherKind = 'clear' | 'rain' | 'fog' | 'spores' | 'haze';
export type WeatherLevels = Record<Exclude<WeatherKind, 'clear'>, number>;
const KINDS = ['rain', 'fog', 'spores', 'haze'] as const;

/** How often each region gets each kind of weather, as relative weights. */
const ODDS: Record<string, Record<WeatherKind, number>> = {
  shore: { clear: 5, rain: 2.5, fog: 2.2, spores: 0, haze: 0 },
  salt: { clear: 8, rain: 0.7, fog: 1.2, spores: 0, haze: 0 },
  weald: { clear: 4, rain: 1.2, fog: 1.2, spores: 3.6, haze: 0 },
  ribs: { clear: 5, rain: 2.4, fog: 2.2, spores: 0, haze: 0 },
  heart: { clear: 4, rain: 0.8, fog: 0, spores: 0, haze: 5 },
};
const SPELL = 4;          // game hours one spell of weather lasts
const TURN = 0.5;         // game hours it takes to turn
const FIRST_SPELLS = 3;   // a new game opens under a clear sky

const ARRIVES: Record<Exclude<WeatherKind, 'clear'>, Record<string, string>> = {
  rain: {
    shore: 'Rain comes in off the Grey Sea.', salt: 'Rain falls on the pans, and the salt hisses.', weald: 'Rain patters on the caps overhead.',
    ribs: 'Rain begins to run down the ribs.', heart: 'Rain falls into the Heartwound, and rises again as steam.',
  },
  fog: {
    shore: 'Fog comes in off the Grey Sea.', salt: 'White fog lies down on the pans.', weald: 'Fog gathers under the caps.',
    ribs: 'Cloud settles between the ribs.', heart: 'Fog fills the Heartwound to the brim.',
  },
  spores: { '': 'The caps open, and the air fills with drifting spores.' },
  haze: { '': 'The dreamrot thickens. The air tastes of sleep.' },
};
const LEAVES: Record<Exclude<WeatherKind, 'clear'>, string> = {
  rain: 'The rain stops.', fog: 'The fog lifts.', spores: 'The spores settle.', haze: 'The haze thins.',
};

export class Weather implements WeatherLevels {
  rain = 0; fog = 0; spores = 0; haze = 0;
  /** Set from the console to hold one kind of weather everywhere, for example game.weather.force = 'rain'. */
  force: WeatherKind | null = null;
  group = new THREE.Group();
  private streaks: Strokes;
  private splashes: Strokes;
  private motes: Strokes;
  private embers: Strokes;
  private told: WeatherKind | null = null;
  private quiet = 0;
  private clock = 0;

  constructor(height: THREE.Texture) {
    this.streaks = new Strokes(2600, new THREE.Vector3(26, 15, 26), RAIN_FALL, RAIN_VERT, RAIN_FRAG, height);
    this.splashes = new Strokes(420, new THREE.Vector3(18, 1, 18), new THREE.Vector3(), SPLASH_VERT, SPLASH_FRAG, height);
    this.motes = new Strokes(2200, new THREE.Vector3(26, 11, 26), new THREE.Vector3(0.42, -0.16, 0.2), MOTE_VERT, MOTE_FRAG, height, { uTint: { value: new THREE.Color(0.80, 0.74, 0.92) }, uGlow: { value: 0.10 } });
    this.embers = new Strokes(1700, new THREE.Vector3(28, 12, 28), new THREE.Vector3(-0.12, 0.34, 0.1), MOTE_VERT, MOTE_FRAG, height, { uTint: { value: new THREE.Color(0.86, 0.20, 0.22) }, uGlow: { value: 0.14 } });
    this.group.add(this.streaks.mesh, this.splashes.mesh, this.motes.mesh, this.embers.mesh);
    this.clear();
  }

  setDensity(f: number) { for (const s of this.all()) s.setDensity(f); }
  private all() { return [this.streaks, this.splashes, this.motes, this.embers]; }

  /** How much cloud there is, 0..1. */
  get overcast() { return Math.max(this.rain, this.fog * 0.9, this.haze * 0.7, this.spores * 0.35); }
  /** How far creatures and people can see, as a share of a clear day. */
  get sight() { return 1 - 0.4 * this.fog - 0.2 * this.rain * (1 - this.fog); }

  /** No weather at all, as behind the menu. */
  clear() { this.rain = this.fog = this.spores = this.haze = 0; this.show(false); }

  /** One kind at full strength, whatever the hour and place: for the trailer. */
  set(kind: WeatherKind) { this.clear(); if (kind !== 'clear') { this[kind] = 1; this.show(true); } }

  /** Start of a session: do not announce weather the player is loading back into. */
  reset() { this.told = null; this.quiet = 0; }

  private kindAt(seed: number, region: string, spell: number, vars: Record<string, number>): WeatherKind {
    if (spell < FIRST_SPELLS) return 'clear';
    const odds = { ...ODDS[region] };
    const hour = (spell * SPELL) % 24;
    if (hour >= 20 || hour < 8) odds.fog *= 2;
    odds.haze *= 1 + 0.25 * (vars.pulse_strength ?? 0);
    if (vars.ending === 1 || vars.ending === 3) odds.haze = 0; // no dream is left to leak
    let r = mulberry32(hashString(`${seed}/${region}/${spell}`))() * Object.values(odds).reduce((a, b) => a + b, 0);
    for (const k of Object.keys(odds) as WeatherKind[]) { r -= odds[k]; if (r < 0) return k; }
    return 'clear';
  }

  /** Work out the weather at a place. `weights` is the share each region has in it. */
  update(time: number, seed: number, weights: number[], vars: Record<string, number>) {
    const spell = Math.floor(time / SPELL), t = smoothstep(0, TURN, time - spell * SPELL);
    const sum: WeatherLevels = { rain: 0, fog: 0, spores: 0, haze: 0 };
    REGIONS.forEach((r, i) => {
      if (weights[i] < 0.002) return;
      const now = this.force ?? this.kindAt(seed, r.id, spell, vars), before = this.force ?? this.kindAt(seed, r.id, spell - 1, vars);
      if (now !== 'clear') sum[now] += weights[i] * t;
      if (before !== 'clear') sum[before] += weights[i] * (1 - t);
    });
    Object.assign(this, sum);
  }

  /** What to tell the player, if the weather here has just turned. */
  news(dt: number, region: string): { text: string; dream: boolean } | null {
    this.quiet -= dt;
    const top = KINDS.reduce((a, b) => (this[b] > this[a] ? b : a));
    const now: WeatherKind | null = this[top] > 0.55 ? top : this[top] < 0.3 ? 'clear' : null;
    if (!now || now === this.told) return null;
    const was = this.told;
    if (was !== null && this.quiet > 0) return null;
    this.told = now; this.quiet = 25;
    if (was === null) return null;
    if (now === 'clear') return was === 'clear' ? null : { text: LEAVES[was], dream: false };
    return { text: ARRIVES[now][region] ?? ARRIVES[now][''] ?? '', dream: now === 'haze' };
  }

  show(outdoors: boolean) {
    const set = (s: Strokes, v: number) => { s.mesh.visible = outdoors && v > 0.02; s.uniforms.uAmount.value = v; };
    set(this.streaks, this.rain); set(this.splashes, this.rain); set(this.motes, this.spores); set(this.embers, this.haze);
    ENV.uMist.value = outdoors ? clamp(this.fog + this.haze * 0.8 + this.rain * 0.4 + this.spores * 0.3, 0, 1) : 0;
  }

  /** Move everything that falls or drifts. `time` is in seconds. */
  animate(time: number, cam: THREE.Vector3, daylight: number) {
    const dt = clamp(time - this.clock, 0, 0.1);
    this.clock = time;
    for (const s of this.all()) if (s.mesh.visible) s.advance(dt, cam, daylight);
  }
}

const RAIN_FALL = new THREE.Vector3(1.7, -13.5, 0.8);

/** Many small pen marks in a box that wraps around the camera: one draw call and no per-mark CPU work. */
class Strokes {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  private geo = new THREE.InstancedBufferGeometry();
  private offset = new THREE.Vector3();

  constructor(private max: number, private box: THREE.Vector3, private drift: THREE.Vector3, vertex: string, fragment: string, height: THREE.Texture, extra: Record<string, THREE.IUniform> = {}) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    const rnd = mulberry32(max), seeds = new Float32Array(max * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
    this.geo.setAttribute('seed4', new THREE.InstancedBufferAttribute(seeds, 4));
    this.geo.instanceCount = max;
    this.uniforms = { ...ENV, tHeight: { value: height }, uBox: { value: box }, uOffset: { value: this.offset }, uCentre: { value: new THREE.Vector3() }, uClock: { value: 0 }, uAmount: { value: 0 }, uDay: { value: 1 }, uFall: { value: drift.clone().normalize() }, ...extra };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      vertexShader: `attribute vec4 seed4; uniform vec3 uBox; uniform vec3 uOffset; uniform vec3 uCentre; uniform float uClock; uniform float uAmount; uniform vec3 uFall; varying vec2 vQ; varying float vA; varying vec4 vSeed;
        ${HEIGHT_GLSL}
        vec3 wrapped() { return mod(seed4.xyz * uBox + uOffset - uCentre, uBox) - uBox * 0.5 + uCentre; }
        /** Marks thin out towards the edge of the box, so it has no visible walls. */
        float rim(vec3 p) { return 1.0 - smoothstep(0.34, 0.5, length((p - uCentre).xz) / uBox.x); }
        ${vertex}`,
      fragmentShader: `varying vec2 vQ; varying float vA; varying vec4 vSeed; uniform float uDay; ${ENV_GLSL} ${fragment}`,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  setDensity(f: number) { this.geo.instanceCount = Math.ceil(this.max * (0.3 + 0.7 * f)); }

  advance(dt: number, cam: THREE.Vector3, daylight: number) {
    const o = this.offset, b = this.box;
    o.addScaledVector(this.drift, dt);
    o.set(o.x % b.x, o.y % b.y, o.z % b.z); // stay small: floats lose the fine steps of a long session
    this.uniforms.uClock.value = (this.uniforms.uClock.value + dt) % 1000;
    (this.uniforms.uCentre.value as THREE.Vector3).copy(cam);
    this.uniforms.uDay.value = daylight;
  }
}

const RAIN_VERT = /* glsl */ `
void main() {
  vec3 p = wrapped(); vec3 to = cameraPosition - p; float dist = length(to);
  vec3 side = normalize(cross(uFall, to));
  float w = max(0.0045, dist * 0.00085) * (0.8 + 0.6 * seed4.w), len = 0.26 + 0.34 * seed4.w;
  vA = step(fract(seed4.w * 7.31), uAmount) * rim(p) * smoothstep(1.0, 2.8, dist);
  vQ = position.xy; vSeed = seed4;
  gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.x * w - uFall * position.y * len, 1.0);
  if (vA < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
/** Ink by day, bare paper by night: a pen can only draw rain against its opposite. */
const RAIN_FRAG = /* glsl */ `
void main() {
  float a = vA * (1.0 - vQ.y * vQ.y) * (1.0 - 0.5 * abs(vQ.x));
  vec3 c = mix(uSkyHor * 2.2 + 0.05, vec3(0.05, 0.045, 0.05), smoothstep(0.35, 0.75, uDay));
  gl_FragColor = vec4(c, a * 0.62);
}`;

const SPLASH_VERT = /* glsl */ `
void main() {
  float beat = uClock * 2.2 + seed4.z * 8.0, n = floor(beat);
  vec2 q = fract(seed4.xy + vec2(0.7549, 0.5698) * n) * uBox.xz;
  q = mod(q - uCentre.xz, uBox.xz) - uBox.xz * 0.5 + uCentre.xz;
  vec3 p = vec3(q.x, max(groundAt(q), 0.0) + 0.02, q.y); vec3 to = cameraPosition - p;
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), to));
  float t = fract(beat);
  vA = step(seed4.w, uAmount) * rim(p) * (1.0 - t);
  vQ = position.xy; vSeed = vec4(seed4.xy, t, seed4.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.x * 0.11 + vec3(0.0, (position.y + 1.0) * 0.07, 0.0), 1.0);
  if (vA < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
/** Three short strokes thrown up from the ground. */
const SPLASH_FRAG = /* glsl */ `
void main() {
  float y = vQ.y * 0.5 + 0.5, t = vSeed.z, w = 0.10 + fwidth(vQ.x), s = 0.0;
  for (int i = -1; i <= 1; i++) { float k = float(i); s = max(s, 1.0 - smoothstep(w * 0.5, w, abs(vQ.x - k * (0.15 + 0.7 * y)))); }
  s *= smoothstep(t * 0.7 - 0.2, t * 0.7, y) * (1.0 - smoothstep(t * 0.9 + 0.1, t * 0.9 + 0.25, y));
  vec3 c = mix(uSkyHor * 2.0 + 0.05, vec3(0.05, 0.045, 0.05), smoothstep(0.35, 0.75, uDay));
  gl_FragColor = vec4(c, s * vA * 0.95);
}`;

const MOTE_VERT = /* glsl */ `
void main() {
  vec3 p = wrapped();
  p += 0.35 * vec3(sin(uClock * 0.7 + seed4.w * 40.0), 0.5 * sin(uClock * 0.9 + seed4.x * 50.0), cos(uClock * 0.6 + seed4.y * 40.0));
  vec4 v = viewMatrix * vec4(p, 1.0); float dist = -v.z;
  float size = max(0.016 + 0.034 * seed4.w * seed4.w, dist * 0.0022);
  vA = step(fract(seed4.w * 7.31), uAmount) * rim(p) * smoothstep(0.5, 1.4, dist);
  vQ = position.xy; vSeed = seed4;
  v.xy += position.xy * size;
  gl_Position = projectionMatrix * v;
  if (vA < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
/** A drawn spot: washed inside, inked round the edge. */
const MOTE_FRAG = /* glsl */ `
uniform vec3 uTint; uniform float uGlow;
void main() {
  float an = atan(vQ.y, vQ.x), r = length(vQ) * (1.0 + 0.10 * sin(an * 3.0 + vSeed.x * 30.0) + 0.07 * sin(an * 5.0 + vSeed.y * 30.0));
  float px = fwidth(r), body = 1.0 - smoothstep(0.86 - px, 0.86, r);
  float rimInk = smoothstep(0.52, 0.66, r) * (1.0 - smoothstep(0.25, 0.6, px));
  float light = dot(uSkyHor, vec3(0.33)) + 0.1 * dot(uSunCol, vec3(0.33));
  vec3 c = mix(uTint * (light * 1.1 + uGlow), vec3(0.03, 0.02, 0.03), rimInk * 0.85);
  gl_FragColor = vec4(c, body * vA * 0.9);
}`;
