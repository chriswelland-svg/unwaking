/**
 * Trailer director: a scripted in-engine cinematic. Shots drive the real game (cells, actors, combat,
 * magic, sky) while the camera follows authored paths. It can play live (main menu → "Watch the
 * trailer") or render offline, frame by frame, to an MP4 with a generated soundtrack (record()).
 */
import * as THREE from 'three';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import type { Game } from './Game';
import type { Actor } from './Actor';
import type { WeatherKind } from '../world/Weather';
import { SPELL_BY_ID } from '../data/magic';
import { FACTION_BY_ID } from '../data/creatures';
import { audio } from '../engine/Audio';

type V3 = [number, number, number];
interface CamKey { pos: V3; look: V3 }
/** A conversation, written on a slip of paper beside the speaker. The words are the game's own. */
interface Talk {
  who: string;                  // npc id, for the name and calling at the head of the slip
  line: string;
  choices?: string[];
  pick?: number;                // which choice the player takes
  reply?: string;
  at?: [number, number, number]; // seconds: choices shown, choice taken, reply given
}
interface Shot {
  dur: number;
  card?: string[];              // black title card
  caption?: string;             // lower-third caption over footage
  setup?: () => void;
  cam?: (t: number) => CamKey;  // t: 0..1 through the shot
  firstPerson?: boolean;
  tick?: (lt: number, dt: number) => void; // lt: seconds into the shot
  shakeAt?: number;             // seconds into the shot: the Pulse
  drums?: boolean;              // the score drives harder through this shot
  light?: number;               // intensity of a soft key light on the camera (interiors)
  fov?: number;                 // lens, when not the player's own
  weather?: WeatherKind;        // fair, unless the shot says otherwise
  talk?: Talk;
}

const W = 1920, H = 1080, FPS = 30;
const U = H / 720; // titles are laid out for 720 lines and scaled up
const ease = (t: number) => t * t * (3 - 2 * t);
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const PAPER = '#e4d3ac', INK = '#2b1d12', RUBRIC = '#7c2f1b', PLAYER_INK = '#34557f';
const SERIF = '"Palatino Linotype", "Book Antiqua", Georgia, serif';

export class Trailer {
  private shots: Shot[] = [];
  private comp = document.createElement('canvas');
  private ctx = this.comp.getContext('2d')!;
  private view: HTMLCanvasElement | null = null;
  private shotIndex = -1;
  private shake = 0;
  playing = false;
  /** The weather over the current shot. */
  weather: WeatherKind = 'clear';
  private key = new THREE.PointLight(0xffe0d0, 0, 28, 1.1);
  private savedView = 1;

  constructor(private g: Game) {
    this.comp.width = W; this.comp.height = H;
  }

  get duration() { return this.shots.reduce((s, x) => s + x.dur, 0); }

  // ───────────────────────── the cut ─────────────────────────
  private build() {
    const g = this.g, p = g.player, st = g.state;
    const ground = (x: number, z: number) => g.world.terrain.heightAt(x, z);
    const rel = (x: number, y: number, z: number): V3 => [x, ground(x, z) + y, z];
    const ext = (hour: number, x: number, z: number, yaw = 0) => { st.time = 24 + hour; g.enterCell('exterior', [x, z], yaw); };
    const path = (a: V3, b: V3, la: V3, lb: V3) => (t: number): CamKey => ({ pos: lerp3(a, b, ease(t)), look: lerp3(la, lb, ease(t)) });
    const orbit = (c: V3, r: number, h: number, a0: number, a1: number, lookY = 0) => (t: number): CamKey => {
      const a = a0 + (a1 - a0) * ease(t);
      return { pos: [c[0] + Math.cos(a) * r, c[1] + h, c[2] + Math.sin(a) * r], look: [c[0], c[1] + lookY, c[2]] };
    };
    /** Aim a shot at the ground: x, height above it, z. */
    const dolly = (a: V3, b: V3, la: V3, lb: V3) => path(rel(...a), rel(...b), rel(...la), rel(...lb));
    const calm = () => { for (const a of g.actors.active) { a.hostile = false; a.target = null; a.setState('idle'); } };
    /** Stand an actor on its mark. yaw 0 faces north (−z), so π faces a camera to the south. */
    const pose = (a: Actor | null | undefined, x: number, z: number, yaw = Math.PI) => {
      if (!a) return;
      a.place(x, z, yaw);
      a.hostile = false; a.target = null; a.wanderRadius = 0; a.homeYaw = yaw; a.setState('idle');
    };
    /** Send everyone within `range` of the player off stage, except the tags in `keep`. */
    const clearStage = (range: number, ...keep: string[]) => {
      for (const a of g.actors.active) if (a.pos.distanceTo(p.pos) < range && !keep.includes(a.tag ?? '')) a.place(a.pos.x + 400, a.pos.z);
    };
    const tagged = (tag: string) => g.actors.active.find((a) => a.tag === tag);
    const unkillable = () => { p.maxHealthBase = 9999; p.health = 9999; };
    const spot = (cell: string, id: string) => g.world.getCell(cell).interactables.find((i) => i.id === id)!.pos;
    const rouse = (a: Actor | null | undefined) => { if (a && !a.target) { a.hostile = true; a.target = p; a.setState('chase'); } };

    /** A dungeon's guardian waits for the camera, then comes for it. */
    const guardian = (caption: string, cell: string, tag: string, stand: [number, number], from: V3, to: V3, lookY: [number, number], light: number): Shot => {
      let woken = false;
      return {
        dur: 4.6, caption, light, fov: 68,
        setup: () => { woken = false; g.enterCell(cell, [to[0], to[2]], 0); unkillable(); clearStage(1e9, tag); pose(tagged(tag), stand[0], stand[1]); },
        cam: path(from, to, [stand[0], lookY[0], stand[1]], [stand[0], lookY[1], stand[1]]),
        tick: (lt) => { p.health = 9999; if (lt > 3.1 && !woken) { woken = true; rouse(tagged(tag)); } },
      };
    };

    /** First-person fighting: turn to the nearest foe and swing on the given beats. */
    const melee = (beats: number[]) => {
      const done = new Set<number>();
      let last = -1;
      return (lt: number, dt: number) => {
        if (lt < last) done.clear();
        last = lt;
        p.health = 9999;
        const foe = g.actors.active.filter((a) => !a.dead && a.target === p).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
        if (foe) {
          const dx = foe.pos.x - p.pos.x, dz = foe.pos.z - p.pos.z, d = Math.max(1.2, Math.hypot(dx, dz));
          const want = Math.atan2(-dx, -dz);
          p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * 0.12;
          const pitch = Math.max(-0.36, Math.min(0.4, Math.atan2(foe.pos.y + foe.height * 0.75 - (p.pos.y + p.eyeHeight), d)));
          st.player.pitch += (pitch - st.player.pitch) * 0.08;
          if (d < foe.radius + 1.5) { // give ground, so the foe stays in frame
            const [x, z] = g.currentCell.collision.resolve(p.pos.x - (dx / d) * 1.6 * dt, p.pos.z - (dz / d) * 1.6 * dt, p.radius, p.pos.y, p.height);
            p.pos.set(x, g.currentCell.groundHeight(x, z), z);
          }
        }
        const next = beats.find((b) => !done.has(b));
        p.charging = next !== undefined && lt > next - 0.35 && p.swing < 0;
        p.charge = p.charging ? Math.min(1, (lt - next! + 0.35) / 0.35) : 0;
        if (next !== undefined && lt >= next) { done.add(next); p.charging = false; (p as unknown as { startSwing(c: number): void }).startSwing(0.9); }
        if (p.swing >= 0) {
          const before = p.swing; p.swing += dt;
          if (before < 0.12 && p.swing >= 0.12) g.combat.playerMeleeHit(0.9);
          if (p.swing > 0.42 / (p.weaponDef()?.weapon?.speed ?? 1.4)) p.swing = -1;
        }
      };
    };
    const arm = (weapon: string, shield?: string) => {
      p.addItem(weapon, 1, true); p.equip(weapon);
      if (shield) { p.addItem(shield, 1, true); p.equip(shield); } else p.unequip('shield');
      p.weaponDrawn = true; p.swing = -1; p.castAnim = -1; st.player.readied = null; g.viewModel.rebuild(); unkillable();
    };
    const foes = (creature: string, at: [number, number][], hp?: number) => {
      for (const [dx, dz] of at) { const c = g.actors.spawnAt(creature, p.cellId, p.pos.x + dx, p.pos.z + dz); if (!c) continue; if (hp) { c.maxHealthBase = hp; c.health = hp; } rouse(c); }
    };
    const cast = new Set<number>();
    const deep = 'dng_heart', core = 'dng_heart_core';

    /** Two people in a room: the camera sits across from the speaker, who stands left of the slip. */
    const meet = (cell: string, id: string, hour: number, x: number, z: number) => {
      st.time = 24 + hour;
      g.actors.setEnabled(id, true);
      g.enterCell(cell, [x, z + 3.2], 0);
      const a = g.actors.all.get(id);
      for (const other of g.actors.active) if (other !== a) other.place(other.pos.x + 400, other.pos.z);
      pose(a, x, z);
    };
    const across = (x: number, z: number, back: number) =>
      path([x + 0.3, 1.5, z + back], [x + 0.25, 1.5, z + back - 0.3], [x + 0.72, 1.3, z], [x + 0.68, 1.32, z]);

    let woken = false;
    const maren = () => meet('int_maren_hut', 'maren', 9, 0.5, -0.9);

    this.shots = [
      { dur: 3.6, card: ['An island is only a god', 'that has not finished dying.'] },
      {
        dur: 5.5, setup: () => ext(16.6, 120, 160),
        cam: path(rel(175, 50, 245), rel(98, 40, 158), [0, 16, 0], [0, 20, -40]),
      },
      { dur: 2.4, card: ['You washed ashore.'] },
      {
        dur: 5, setup: () => ext(7.2, 118, 440, 0), shakeAt: 2.4,
        cam: path([112, 2.4, 446], [121, 1.8, 428], [128, 3.6, 412], [129, 4, 412]),
      },
      { dur: 2.6, card: ['The only one on Vhal', 'who does not dream.'] },
      {
        dur: 5.5, caption: 'Ribhold, in the ribs of a fallen god', setup: () => { ext(15.5, 0, -300); calm(); },
        cam: dolly([0, 16, -226], [0, 5, -304], [0, 16, -330], [0, 11, -376]),
      },
      { dur: 2.6, card: ['Even the weather', 'is dreaming.'] },
      {
        dur: 4.2, caption: 'Rain over Brinewick', weather: 'rain', setup: () => { ext(10, 20, 364); calm(); },
        cam: dolly([32, 9, 392], [23, 3, 360], [20, 4, 335], [20, 3.4, 325]),
      },
      {
        dur: 4, caption: 'Fog at the Fang Light', weather: 'fog', setup: () => ext(8.5, -110, 410),
        cam: orbit(rel(-110, 0, 392), 30, 8, Math.PI * 0.35, Math.PI * 0.6, 12),
      },
      {
        dur: 4.2, caption: 'Spore drift in the Mycelweald', weather: 'spores', setup: () => { ext(13.5, -350, -10); calm(); },
        cam: dolly([-360, 2.2, -27], [-354, 2.6, -20], [-325, 6, 24], [-312, 6, 24]),
      },
      {
        dur: 4.4, caption: 'Dreamrot haze in the Heartwound', weather: 'haze',
        setup: () => {
          ext(12, 30, 60); clearStage(60);
          for (const [x, z, yaw] of [[28.2, 52, 2.9], [32.2, 50.5, 3.3], [30, 47, 3.1]]) pose(g.actors.spawnAt('sleepwalker', 'exterior', x, z), x, z, yaw);
        },
        cam: dolly([31.2, 1.6, 59], [30.8, 1.5, 57.6], [30, 2.2, 47], [30, 2, 47]),
        tick: (lt) => { unkillable(); if (lt > 1.6) for (const a of g.actors.active) if (a.creature?.id === 'sleepwalker' && a.pos.distanceTo(p.pos) < 20) rouse(a); },
      },
      { dur: 2.8, card: ['They will ask you questions.', 'Answer carefully.'] },
      {
        dur: 9.2, caption: 'The Captain wants someone to hang for the wreck', light: 5, fov: 54, setup: () => meet('int_warden_hall', 'iselde', 12, 0.4, -4.55),
        cam: across(0.4, -4.55, 3.0),
        talk: {
          who: 'iselde',
          line: 'Spare me the poetry. I asked you for a name.',
          choices: ['The truth: the Hollowkin did not sink her.', 'Give her a name anyway: \'Ashka Nul.\''],
          pick: 0,
          reply: '...Did not. Hm. Then the sea did it, and the Pulse helped, and the matter is closed.',
        },
      },
      {
        dur: 5.6, caption: 'Tell the truth, and the seer welcomes you', light: 5, fov: 54, setup: () => meet('int_seer_tent', 'ashka', 20, 0.2, 0.2),
        cam: across(0.2, 0.2, 2.9),
        talk: {
          who: 'ashka',
          line: 'Dreamless one. The moths keep landing on you and finding nothing to drink. They are very confused. So am I. Come in.',
        },
      },
      {
        dur: 8.2, caption: 'Or give the Captain her name', light: 5, fov: 54, setup: () => meet('int_warden_hall', 'iselde', 12, 0.4, -4.55),
        cam: across(0.4, -4.55, 3.0),
        talk: {
          who: 'iselde',
          line: 'Spare me the poetry. I asked you for a name.',
          choices: ['The truth: the Hollowkin did not sink her.', 'Give her a name anyway: \'Ashka Nul.\''],
          pick: 1,
          reply: 'Ashka Nul. Convenient. Too convenient for a court, but convenient enough for a report, and reports are what I eat.',
          at: [0.5, 2, 2.8],
        },
      },
      {
        dur: 6.2, caption: 'And the seer already knows', light: 5, fov: 54, setup: () => meet('int_seer_tent', 'ashka', 20, 0.2, 0.2),
        cam: across(0.2, 0.2, 2.9),
        talk: {
          who: 'ashka',
          line: 'You gave Iselde Varr my name. The moths told me before you were halfway down the Ribspine. Sit anyway. I am curious what you will sell next.',
        },
      },
      { dur: 2.8, card: ['Every choice changes', 'who is waiting for you.'] },
      {
        dur: 6.2, caption: 'Sell the Captain the evidence, and she burns it', light: 5, fov: 54, setup: () => meet('int_warden_hall', 'iselde', 12, 0.4, -4.55),
        cam: across(0.4, -4.55, 3.0),
        talk: {
          who: 'iselde',
          line: 'Come in, Vessa, and shut the door; it lets the Pulse in. You will have noticed that I am in excellent health.',
        },
      },
      {
        dur: 6.2, caption: 'Take it to the Choir, and she ends in irons', light: 5, fov: 54, setup: () => meet('int_warden_hall', 'lt_ashe', 12, 0.4, -4.55),
        cam: across(0.4, -4.55, 3.0),
        talk: {
          who: 'lt_ashe',
          line: 'I\'m Lieutenant Corrin Ashe, and as of this week I command the Ribhold garrison. Somebody had to put the Captain in irons. I volunteered.',
        },
      },
      {
        dur: 8.6, caption: 'Captain Hesse, who sank the ship', light: 5, fov: 54, setup: () => meet('int_gullrock', 'captain_hesse', 21, 0, -3),
        cam: across(0, -3, 3.0),
        talk: {
          who: 'captain_hesse',
          line: 'You\'ve heard it all. What happens to me now?',
          choices: ['Give me the key. Then take your boat and get off this island.', 'Give me the key, or I tell Iselde Varr which cave you sleep in.', 'Two hundred and forty-four drowned. You can be two hundred and forty-five.'],
          pick: 2,
          reply: 'Hesse looks at you for a long moment, and something in his face is almost relief. Then the cutlass comes up.',
          at: [1.3, 4.2, 5],
        },
      },
      {
        dur: 4.6, firstPerson: true, drums: true, light: 5,
        setup: () => {
          meet('int_gullrock', 'captain_hesse', 21, 0, -3); arm('warden_blade'); st.player.pitch = 0;
          const h = g.actors.all.get('captain_hesse'); if (h) { h.maxHealthBase = 900; h.health = 900; rouse(h); if (h.weaponObj) h.weaponObj.visible = true; }
        },
        tick: melee([1.0, 1.9, 2.8, 3.7]),
      },
      {
        dur: 5, caption: 'A shell turns a blade. Bring something heavier.', firstPerson: true, drums: true,
        setup: () => { ext(12.5, -40, 396, 0); clearStage(40); arm('rib_maul'); st.player.pitch = -0.12; foes('salt_crawler', [[-2.5, -6], [2.6, -8.5], [0, -13]], 7); },
        tick: melee([1.75, 2.7, 3.6, 4.4]),
      },
      {
        dur: 4.4, caption: 'Keyboard and mouse, or a controller', firstPerson: true, drums: true,
        setup: () => {
          ext(16.5, 350, -80, -0.69);
          st.player.pitch = -0.04; p.weaponDrawn = false; p.charging = false; p.swing = -1; p.castAnim = -1; p.magicka = 999; unkillable();
          clearStage(60, 'bandit_leader');
          const t = tagged('bandit_leader'); if (t) { t.place(p.pos.x + 7.5, p.pos.z - 9.2); t.maxHealthBase = 70; t.health = 70; rouse(t); }
          foes('salt_bandit', [[5, -11], [10.5, -8]], 45);
          st.player.readied = 'spell_saltfire'; cast.clear();
        },
        tick: (lt, dt) => {
          for (const at of [0.7, 1.9, 3.1]) {
            if (lt < at || cast.has(at)) continue;
            cast.add(at); p.castAnim = 0;
            const tgt = g.actors.active.filter((a) => !a.dead && a.target === p).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
            const dir = tgt ? tgt.pos.clone().setY(tgt.pos.y + 1.1).sub(g.camera.position).normalize() : new THREE.Vector3(0, -0.02, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw).normalize();
            g.combat.castProjectile(p, SPELL_BY_ID.spell_saltfire, g.camera.position.clone().addScaledVector(dir, 0.6), dir);
          }
          if (p.castAnim >= 0) { p.castAnim += dt; if (p.castAnim > 0.5) p.castAnim = -1; }
          p.health = 9999;
        },
      },
      {
        dur: 5, caption: 'The Ossuary of the First Rib', firstPerson: true, drums: true, light: 6,
        setup: () => {
          g.enterCell('dng_ossuary', [43, -46.5], 0); arm('warden_blade', 'rootbark_shield'); st.player.pitch = 0.05;
          clearStage(1e9, 'ossuary_warden');
          const w = tagged('ossuary_warden'); if (w) { w.place(43, -53, Math.PI); w.maxHealthBase = 900; w.health = 900; rouse(w); }
        },
        tick: melee([1.5, 2.4, 3.3, 4.2, 5.0]),
      },
      { dur: 2.6, card: ['Three valves', 'hold back the dream.'] },
      guardian('The Rootdeep', 'dng_rootdeep', 'spore_mother', [-34, -105], [-33.4, 1.0, -98], [-33.7, 1.3, -99], [2.0, 2.5], 12),
      guardian('The Marrow Vault', 'dng_marrowvault', 'hollow_cantor', [-20, -83], [-19.6, 0.9, -77], [-19.8, 1.0, -77.8], [2.0, 2.2], 10),
      { dur: 2.4, card: ['Every deed', 'is remembered.'] },
      {
        dur: 5, caption: 'Your kindnesses stand beside you', light: 16, fov: 60,
        setup: () => {
          g.enterCell(deep, [0, 4], 0); unkillable(); clearStage(1e9);
          for (const [x, z] of [[-2.6, -1.4], [-1.5, -0.4], [-0.3, -1.6], [0.9, -0.5], [2.0, -1.5]]) pose(g.actors.spawnAt('echo_mercy', deep, x, z), x, z);
        },
        cam: path([-2.6, 1.3, 3.2], [2.0, 1.7, 3.6], [-1.6, 1.3, -1], [0.4, 1.4, -1]),
        tick: unkillable,
      },
      {
        dur: 4.6, caption: 'Your cruelties come for you', light: 16, fov: 60,
        setup: () => {
          woken = false;
          g.enterCell(deep, [0, 4], 0); unkillable(); clearStage(1e9);
          for (const [x, z] of [[-2.2, -3.4], [-1.0, -2.2], [0.3, -3.6], [1.5, -2.4]]) pose(g.actors.spawnAt('echo_cruelty', deep, x, z), x, z);
        },
        cam: path([0.6, 1.5, 3.6], [0.2, 1.6, 4.2], [0, 1.2, -2.5], [0, 1.3, -1.5]),
        tick: (lt) => { unkillable(); if (lt > 3 && !woken) { woken = true; for (const a of g.actors.active) if (a.creature?.id === 'echo_cruelty') rouse(a); } },
      },
      {
        dur: 5, caption: 'The Sleeper\'s Dream', light: 14, fov: 80,
        setup: () => {
          const h = spot(deep, core);
          g.enterCell(deep, [h.x, h.z + 9], 0); unkillable(); clearStage(1e9, 'sleepers_dream');
          pose(tagged('sleepers_dream'), h.x, h.z + 1.5);
        },
        cam: (t) => { const h = spot(deep, core); const back = this.heartRoom(); return path([h.x - 0.5, 0.6, h.z + back - 0.4], [h.x, 1.0, h.z + back - 1.6], [h.x, 2.7, h.z + 1.5], [h.x, 3.7, h.z + 1.5])(t); },
        tick: unkillable,
      },
      { dur: 3, card: ['Wake it. Preserve it. Harvest it.', 'Or take its place.'] },
      {
        dur: 5, caption: 'Old Maren, if you wake the god', light: 4, fov: 54, setup: maren,
        cam: across(0.5, -0.9, 2.7),
        talk: {
          who: 'maren',
          line: 'Come in, love, and mind the floor; it\'s been tilting a hair to the north since the morning the god woke, and my kettle walks.',
        },
      },
      {
        dur: 4.6, caption: 'If you preserve the dream', light: 4, fov: 54, setup: maren,
        cam: across(0.5, -0.9, 2.7),
        talk: {
          who: 'maren',
          line: 'There you are. The Pulse came soft as a cat this morning and I slept straight through it, first time in my life.',
        },
      },
      {
        dur: 4.6, caption: 'If you harvest it', light: 4, fov: 54, setup: maren,
        cam: across(0.5, -0.9, 2.7),
        talk: {
          who: 'maren',
          line: 'Come in. Quiet, isn\'t it? No Pulse. The gulls don\'t know when to get up, and neither do I.',
        },
      },
      {
        dur: 4.4, caption: 'If you take its place', light: 4, fov: 54, setup: maren,
        cam: across(0.5, -0.9, 2.7),
        talk: {
          who: 'maren',
          line: 'Hello, love. I dreamed of you again. And here you are at my door as well. Is that allowed?',
        },
      },
      {
        dur: 7.5, light: 10, setup: () => {
          const h = spot(deep, core);
          g.enterCell(deep, [h.x, h.z + 9], 0); clearStage(1e9);
        },
        cam: (t) => { const h = spot(deep, core); const back = this.heartRoom(); return path([h.x, 2.2, h.z + back], [h.x, 3.0, h.z + back - 2.5], [h.x, 3.4, h.z], [h.x, 3.8, h.z])(t); },
      },
    ];
  }

  /** How far you can go +z from (x,z) in a cell before hitting a wall. */
  private roomReach(cellId: string, x: number, z: number) {
    const c = this.g.world.getCell(cellId);
    for (let d = 0.5; d < 30; d += 0.5) if (c.collision.resolve(x, z + d, 0.4, 1, 1)[2]) return d - 0.8;
    return 30;
  }

  /** How far south of the heart the camera can stand inside its chamber. */
  private heartRoom() {
    const h = this.g.world.getCell('dng_heart').interactables.find((i) => i.id === 'dng_heart_core')!.pos;
    return Math.min(12, this.roomReach('dng_heart', h.x - 1.5, h.z + 3.8), this.roomReach('dng_heart', h.x + 1.5, h.z + 3.8)) + 3.8;
  }

  // ───────────────────────── frame rendering ─────────────────────────
  private shotAt(time: number): [number, number] {
    let acc = 0;
    for (let i = 0; i < this.shots.length; i++) { if (time < acc + this.shots[i].dur) return [i, time - acc]; acc += this.shots[i].dur; }
    return [this.shots.length - 1, this.shots[this.shots.length - 1].dur];
  }

  /** Advance the timeline to `time` (seconds) by `dt` and draw the composite frame. */
  private frame(time: number, dt: number) {
    const g = this.g, p = g.player;
    const [i, lt] = this.shotAt(time);
    const shot = this.shots[i];
    if (i !== this.shotIndex) {
      this.shotIndex = i;
      g.combat.clear(); g.particles.clear();
      if (!shot.card) { shot.setup?.(); if (shot.shakeAt === undefined) this.shake = 0; }
      this.key.intensity = shot.light ?? 0;
      this.weather = shot.weather ?? 'clear';
    }
    // fade fully around title cards, dip quickly between neighbouring shots
    const fadeIn = !shot.card && i > 0 && !this.shots[i - 1].card ? 0.25 : 0.45;
    const fadeOut = !shot.card && this.shots[i + 1] && !this.shots[i + 1].card ? 0.25 : 0.45;
    const fade = Math.min(1, lt / fadeIn, (shot.dur - lt) / fadeOut);
    const ctx = this.ctx;
    if (shot.card) {
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
      this.drawCard(shot.card, fade, i === this.shots.length - 1);
      return;
    }
    // simulate
    shot.tick?.(lt, dt);
    if (shot.shakeAt !== undefined && lt >= shot.shakeAt && lt - dt < shot.shakeAt) { this.shake = 1.2; audio.play('pulse', 1); }
    g.actors.update(dt);
    g.combat.update(dt);
    g.particles.update(dt);
    if (g.currentCell.pulsers.length) { const tt = time; const beat = 1 + 0.08 * Math.max(0, Math.sin(tt * 2.6)) ** 6 + 0.05 * Math.max(0, Math.sin(tt * 2.6 - 0.6)) ** 6; for (const o of g.currentCell.pulsers) o.scale.setScalar(beat); }
    for (const f of g.world.campfires) { const fl = f.getObjectByName('flame'); if (fl) { fl.scale.y = 0.85 + Math.random() * 0.3; fl.rotation.y += dt * 3; } }
    this.shake = Math.max(0, this.shake - dt * 1.2);
    const sh = this.shake * 0.25;
    // camera
    const cam = g.camera;
    if (shot.firstPerson) {
      cam.position.set(p.pos.x, p.pos.y + p.eyeHeight, p.pos.z);
      cam.rotation.set(g.state.player.pitch, p.yaw, 0, 'YXZ');
      g.viewModel.update(dt, 0.3);
    } else if (shot.cam) {
      const k = shot.cam(lt / shot.dur);
      cam.position.set(k.pos[0], k.pos[1], k.pos[2]);
      cam.lookAt(k.look[0], k.look[1], k.look[2]);
      if (!g.currentCell.interior) p.pos.set(k.pos[0], g.currentCell.groundHeight(k.pos[0], k.pos[2]), k.pos[2]);
    }
    if (sh > 0) cam.position.add(new THREE.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh));
    (g as unknown as { updateEnvironment(dt: number): void }).updateEnvironment(dt);
    cam.fov = shot.fov ?? g.settings.fov;
    cam.aspect = W / H; cam.updateProjectionMatrix();
    const r = g.renderer;
    if (shot.firstPerson) { g.viewModel.camera.aspect = W / H; g.viewModel.camera.updateProjectionMatrix(); }
    g.draw(!!shot.firstPerson, time);
    // composite: footage, letterbox, fades, caption
    ctx.drawImage(r.domElement, 0, 0, W, H);
    const bar = Math.round(H * 0.11);
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
    ctx.fillStyle = INK; ctx.fillRect(0, bar, W, 2 * U); ctx.fillRect(0, H - bar - 2 * U, W, 2 * U);
    if (shot.talk) this.drawTalk(shot.talk, lt, shot.dur);
    if (shot.caption) {
      const ca = Math.min(1, Math.max(0, (lt - 0.6) / 0.6), (shot.dur - lt - 0.3) / 0.6);
      if (ca > 0) {
        ctx.save(); ctx.globalAlpha = ca; ctx.fillStyle = INK;
        ctx.font = `italic ${26 * U}px "Palatino Linotype", "Book Antiqua", Georgia, serif`; ctx.textAlign = 'left';
        ctx.fillText(shot.caption, 70 * U, H - bar / 2 + 9 * U);
        ctx.restore();
      }
    }
    if (fade < 1) { ctx.fillStyle = `rgba(228, 211, 172, ${1 - Math.max(0, fade)})`; ctx.fillRect(0, 0, W, H); }
  }

  private wrap(text: string, width: number) {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && this.ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
    return lines;
  }

  /** The dialogue window as a slip of paper on the right of the frame: the line, the choices, then the answer to the one taken. */
  private drawTalk(talk: Talk, lt: number, dur: number) {
    const npc = this.g.actors.all.get(talk.who)?.npc;
    if (!npc) return;
    const [choicesAt, pickAt, replyAt] = talk.at ?? [1.6, 4, 4.9];
    const ctx = this.ctx, fade = (from: number) => Math.min(1, Math.max(0, (lt - from) / 0.35));
    const width = 520 * U, pad = 26 * U, inner = width - pad * 2, size = 23 * U, lead = 31 * U, gap = 14 * U, box = 11 * U;
    const body = `${size}px ${SERIF}`, italic = `italic ${size}px ${SERIF}`;
    ctx.save();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = body;
    const line = this.wrap(talk.line, inner), reply = talk.reply ? this.wrap(talk.reply, inner) : [];
    const choices = (talk.choices ?? []).map((c) => this.wrap(c, inner - box * 2));
    ctx.font = italic;
    const said = talk.pick === undefined ? [] : this.wrap(`“${talk.choices![talk.pick]}”`, inner);
    // tall enough for whichever page is longer, so the slip does not change size when the page turns
    const head = 74 * U, choicesH = choices.reduce((sum, c) => sum + gap + c.length * lead + box, 0);
    const answerH = reply.length ? gap * 2 + (said.length + reply.length) * lead : 0;
    const height = head + pad * 0.8 + line.length * lead + Math.max(choicesH, answerH);
    const x = W - width - 64 * U, top = (H - height) / 2;
    ctx.globalAlpha = Math.min(fade(0.25), Math.max(0, (dur - lt - 0.1) / 0.3));
    const whole = ctx.globalAlpha;
    ctx.fillStyle = 'rgba(30, 20, 12, 0.28)'; ctx.fillRect(x + 5 * U, top + 6 * U, width, height);
    ctx.fillStyle = PAPER; ctx.fillRect(x, top, width, height);
    ctx.strokeStyle = INK; ctx.lineWidth = 2 * U; ctx.strokeRect(x, top, width, height);
    ctx.strokeStyle = '#7d6442'; ctx.lineWidth = U; ctx.strokeRect(x + 5 * U, top + 5 * U, width - 10 * U, height - 10 * U);
    ctx.fillStyle = RUBRIC; ctx.font = `${27 * U}px ${SERIF}`; ctx.fillText(npc.name, x + pad, top + 38 * U);
    const faction = npc.faction ? FACTION_BY_ID[npc.faction] : null;
    ctx.fillStyle = '#6a5136'; ctx.font = `italic ${17 * U}px ${SERIF}`;
    ctx.fillText(`${npc.calling}${faction ? ` · ${faction.name}` : ''}`, x + pad, top + 60 * U);
    ctx.fillRect(x + pad, top + 69 * U, inner, U);
    let y = top + head + pad;
    const write = (lines: string[], left: number, font: string, colour: string) => {
      ctx.font = font; ctx.fillStyle = colour;
      for (const l of lines) { ctx.fillText(l, left, y); y += lead; }
    };
    write(line, x + pad, body, INK);
    const under = y;
    const turning = reply.length ? fade(replyAt) : 0;
    if (choices.length && turning < 1) choices.forEach((c, i) => {
      const taken = i === talk.pick && lt >= pickAt;
      ctx.globalAlpha = whole * fade(choicesAt + i * 0.25) * Math.max(0, 1 - turning * 2) * (lt >= pickAt && !taken ? 1 - 0.55 * fade(pickAt) : 1);
      const h = c.length * lead + box, y0 = y - lead + gap + 6 * U;
      ctx.fillStyle = taken ? 'rgba(124, 47, 27, 0.20)' : 'rgba(110, 78, 38, 0.13)'; ctx.fillRect(x + pad, y0, inner, h);
      ctx.strokeStyle = taken ? RUBRIC : '#7d6442'; ctx.lineWidth = (taken ? 2 : 1) * U; ctx.strokeRect(x + pad, y0, inner, h);
      y = y0 + box / 2 + 23 * U;
      write(c, x + pad + box, body, taken ? RUBRIC : INK);
      y = y0 + h + lead - 6 * U;
    });
    if (turning > 0) {
      ctx.globalAlpha = whole * Math.max(0, turning * 2 - 1); y = under + gap * 0.7;
      write(said, x + pad, italic, PLAYER_INK);
      ctx.globalAlpha = whole * fade(replyAt + 0.35); y += gap * 0.7;
      write(reply, x + pad, body, INK);
    }
    ctx.restore();
  }

  private drawCard(lines: string[], alpha: number, logo: boolean) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    const lh = 50 * U, y0 = H / 2 - ((lines.length - 1) * lh) / 2;
    ctx.font = `${36 * U}px "Palatino Linotype", "Book Antiqua", Georgia, serif`;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * lh));
    ctx.restore();
    void logo;
  }

  private drawLogo(alpha: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${30 * U}px`;
    ctx.font = `${92 * U}px "Palatino Linotype", "Book Antiqua", Georgia, serif`;
    ctx.fillText('UNWAKING', W / 2 + 15 * U, H / 2 - 20 * U);
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${4 * U}px`;
    ctx.font = `italic ${22 * U}px "Palatino Linotype", Georgia, serif`; ctx.fillStyle = '#7c2f1b';
    ctx.fillText('a first-person RPG on the corpse of a god  ·  Acts I–III', W / 2, H / 2 + 58 * U);
    ctx.restore();
  }

  /** Composite + the final logo over the last shot. */
  private finalOverlay(time: number) {
    const total = this.duration;
    const logoStart = total - 4.2;
    if (time > logoStart) {
      const a = Math.min(1, (time - logoStart) / 1.2);
      this.ctx.fillStyle = `rgba(228, 211, 172, ${0.72 * a})`; this.ctx.fillRect(0, 0, W, H);
      this.drawLogo(a * Math.min(1, (total - time) / 0.6 + 0.0001));
    }
  }

  // ───────────────────────── session control ─────────────────────────
  private begin() {
    const g = this.g;
    g.trailerActive = true;
    g.ui.closeAll();
    g.ui.root.style.display = 'none';
    g.newGame({ name: 'Vessa', origin: 'aurelite', calling: 'spellblade', omen: 'moth', skin: 0xe0b896, hair: 0x3b2a20 });
    g.ui.closeAll();
    g.input.unlock();
    g.renderer.setPixelRatio(1);
    g.renderer.setSize(W, H, false);
    this.savedView = g.settings.viewDistance;
    g.settings.viewDistance = 2.0;
    g.camera.add(this.key);
    this.build();
    this.shotIndex = -1;
  }

  private end() {
    const g = this.g;
    g.trailerActive = false;
    this.weather = 'clear';
    g.world.weather.clear();
    g.settings.viewDistance = this.savedView;
    g.camera.remove(this.key);
    g.ui.root.style.display = '';
    g.combat.clear(); g.particles.clear();
    g.applySettings();
    g.resize();
    g.running = false;
    g.ui.showHUD(false);
    g.ui.openMainMenu();
    this.view?.remove(); this.view = null;
  }

  /** Ends the live playback, if there is one. */
  stop: (() => void) | null = null;
  /** Play live in the browser (with sound). Click, Esc or any controller button to stop. */
  play() {
    if (this.playing) return;
    audio.init();
    this.begin();
    this.playing = true;
    const view = document.createElement('canvas');
    view.width = W; view.height = H;
    view.style.cssText = 'position:fixed;inset:0;margin:auto;width:100vw;height:100vh;object-fit:contain;background:#d9c79c;z-index:200;cursor:pointer';
    document.body.appendChild(view);
    this.view = view;
    const vctx = view.getContext('2d')!;
    const music = audio.ctx ? buildSoundtrack(audio.ctx, this.cueTimes(), this.drumSpan(), this.duration, audio.ctx.currentTime + 0.1, audio.master) : null;
    let t = 0, last = performance.now();
    const stop = () => { if (!this.playing) return; this.playing = false; this.stop = null; music?.stop(); window.removeEventListener('keydown', onKey); this.end(); };
    this.stop = stop;
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'Space') stop(); };
    view.addEventListener('click', stop);
    window.addEventListener('keydown', onKey);
    const loop = () => {
      if (!this.playing) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      t += dt;
      if (t >= this.duration) { stop(); return; }
      this.frame(t, dt);
      this.finalOverlay(t);
      vctx.drawImage(this.comp, 0, 0);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private cueTimes() {
    const cues: number[] = [];
    let acc = 0;
    for (const s of this.shots) { if (s.card) cues.push(acc); acc += s.dur; }
    return cues;
  }

  /** When the drums play, in seconds. */
  private drumSpan(): [number, number] {
    let acc = 0, from = -1, to = -1;
    for (const s of this.shots) { if (s.drums) { if (from < 0) from = acc; to = acc + s.dur; } acc += s.dur; }
    return [from, to];
  }

  /**
   * Render the whole trailer offline to an MP4 (H.264 + AAC) and return it. Deterministic: it does
   * not depend on the display's frame rate, so it also works in a hidden or throttled tab.
   */
  async record(onProgress?: (f: number) => void, bitrate = 8_000_000): Promise<Blob> {
    if (typeof VideoEncoder === 'undefined') throw new Error('WebCodecs is not available in this browser.');
    this.begin();
    const total = this.duration;
    const frames = Math.ceil(total * FPS);
    let videoCodec = 'avc1.640028';
    if (!(await VideoEncoder.isConfigSupported({ codec: videoCodec, width: W, height: H })).supported) videoCodec = 'avc1.42001f';
    // soundtrack
    const sampleRate = 48000;
    let audioBuffer: AudioBuffer | null = null;
    let audioOk = typeof AudioEncoder !== 'undefined';
    if (audioOk) audioOk = !!(await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate, numberOfChannels: 2, bitrate: 160000 })).supported;
    if (audioOk) {
      const off = new OfflineAudioContext(2, Math.ceil(total * sampleRate), sampleRate);
      buildSoundtrack(off, this.cueTimes(), this.drumSpan(), total, 0, off.destination);
      audioBuffer = await off.startRendering();
    }
    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: 'avc', width: W, height: H, frameRate: FPS },
      audio: audioOk ? { codec: 'aac', numberOfChannels: 2, sampleRate } : undefined,
      fastStart: 'in-memory',
    });
    let encodeError: unknown = null;
    const venc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { encodeError = e; } });
    venc.configure({ codec: videoCodec, width: W, height: H, bitrate, framerate: FPS });
    const yieldTask = () => new Promise<void>((res) => { const ch = new MessageChannel(); ch.port1.onmessage = () => res(); ch.port2.postMessage(0); });
    const dt = 1 / FPS;
    for (let f = 0; f < frames; f++) {
      const t = f * dt;
      this.frame(t, dt);
      this.finalOverlay(t);
      const vf = new VideoFrame(this.comp, { timestamp: Math.round(t * 1e6), duration: Math.round(dt * 1e6) });
      venc.encode(vf, { keyFrame: f % (FPS * 2) === 0 });
      vf.close();
      while (venc.encodeQueueSize > 6) await yieldTask();
      if (encodeError) throw encodeError;
      if (f % 15 === 0) { onProgress?.(f / frames); await yieldTask(); }
    }
    await venc.flush();
    if (audioOk && audioBuffer) {
      const aenc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => { encodeError = e; } });
      aenc.configure({ codec: 'mp4a.40.2', sampleRate, numberOfChannels: 2, bitrate: 160000 });
      const L = audioBuffer.getChannelData(0), R = audioBuffer.getChannelData(1);
      const block = 1024;
      for (let i = 0; i < L.length; i += block) {
        const n = Math.min(block, L.length - i);
        const planar = new Float32Array(n * 2);
        planar.set(L.subarray(i, i + n), 0); planar.set(R.subarray(i, i + n), n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / sampleRate) * 1e6), data: planar });
        aenc.encode(ad); ad.close();
        if (aenc.encodeQueueSize > 20) await yieldTask();
      }
      await aenc.flush();
    }
    if (encodeError) throw encodeError;
    muxer.finalize();
    this.end();
    onProgress?.(1);
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  }

  /** Grab a single composite frame at `time` (for previewing shots). */
  still(time: number): string {
    if (!this.g.trailerActive) this.begin();
    const [i] = this.shotAt(time);
    // run the shot from its start so its setup and simulation are in place
    let acc = 0; for (let k = 0; k < i; k++) acc += this.shots[k].dur;
    this.shotIndex = -1;
    for (let t = acc; t <= time; t += 1 / FPS) this.frame(t, 1 / FPS);
    this.finalOverlay(time);
    return this.comp.toDataURL('image/jpeg', 0.85);
  }

  stopStill() { if (this.g.trailerActive) this.end(); }
}

/**
 * A generated soundtrack: a dark pad that walks D minor → B♭ → G minor → A two or three times, a slow bell tune over it,
 * a heartbeat on every title card, drums under the fights, a shimmer between, and a final boom under the logo.
 */
function buildSoundtrack(ctx: BaseAudioContext, cues: number[], drums: [number, number], total: number, t0: number, out: AudioNode) {
  const nodes: AudioScheduledSourceNode[] = [];
  const master = ctx.createGain(); master.gain.value = 0.8; master.connect(out);
  // reverb
  const ir = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  const verb = ctx.createConvolver(); verb.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.45; verb.connect(wet); wet.connect(master);
  const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(verb);
  const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
  const round = [[38, 45, 50, 53], [34, 41, 46, 50], [31, 38, 43, 46], [33, 40, 45, 49]];
  const rounds = Math.max(2, Math.round(total / 60));
  const chords = Array.from({ length: rounds }, () => round).flat();
  const seg = total / chords.length;
  // pad
  chords.forEach((ch, ci) => {
    const swell = (ci / (chords.length - 1)) * 7;
    const start = t0 + ci * seg, end = start + seg + 1.5;
    for (const n of ch) for (const det of [-6, 5]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, start); f.frequency.linearRampToValueAtTime(900 + swell * 125, start + seg * 0.7); f.Q.value = 0.7;
      const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, start); gn.gain.linearRampToValueAtTime(0.022 + swell * 0.002, start + 1.6); gn.gain.setValueAtTime(0.022 + swell * 0.002, end - 1.6); gn.gain.linearRampToValueAtTime(0.0001, end);
      o.connect(f); f.connect(gn); gn.connect(bus); o.start(start); o.stop(end + 0.1); nodes.push(o);
    }
    // sub
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = hz(ch[0] - 12);
    const sg = ctx.createGain(); sg.gain.setValueAtTime(0.0001, start); sg.gain.linearRampToValueAtTime(0.12, start + 2); sg.gain.linearRampToValueAtTime(0.0001, end);
    sub.connect(sg); sg.connect(master); sub.start(start); sub.stop(end + 0.1); nodes.push(sub);
  });
  // a bell tune, one phrase to a chord; it falls silent for the fights and returns an octave up
  const tune = [[74, 77, 76, 69], [70, 74, 77, 74], [67, 70, 74, 70], [69, 73, 76, 73]];
  for (let ci = 0; ci < chords.length; ci++) tune[ci % 4].forEach((n, i) => {
    const at = (ci + 0.06 + i * 0.235) * seg;
    if (at > total - 6 || (at > drums[0] - 1 && at < drums[1])) return;
    for (const [mult, vol, len] of [[1, 0.05, 3.2], [2.01, 0.02, 2], [3.9, 0.008, 0.9]]) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz(n + (ci >= chords.length / 2 ? 12 : 0)) * mult;
      const gn = ctx.createGain(), s = t0 + at;
      gn.gain.setValueAtTime(0.0001, s); gn.gain.linearRampToValueAtTime(vol, s + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, s + len);
      o.connect(gn); gn.connect(bus); o.start(s); o.stop(s + len + 0.05); nodes.push(o);
    }
  });
  // shimmer arpeggio through the middle, following the chord underneath
  for (let t = total * 0.3; t < total * 0.825; t += 0.36) {
    const ch = chords[Math.floor(t / seg)], up = [1, 2, 3, 2];
    const n = ch[up[Math.floor(t / 0.36) % up.length]] + 24;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(n);
    const gn = ctx.createGain(); const s = t0 + t;
    gn.gain.setValueAtTime(0.0001, s); gn.gain.linearRampToValueAtTime(0.018, s + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, s + 0.9);
    o.connect(gn); gn.connect(bus); o.start(s); o.stop(s + 1); nodes.push(o);
  }
  // heartbeat on each card + a whoosh into it
  const thump = (s: number, vol: number) => {
    for (const [off, f0] of [[0, 58], [0.32, 52]] as [number, number][]) {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f0, s + off); o.frequency.exponentialRampToValueAtTime(28, s + off + 0.4);
      const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, s + off); gn.gain.linearRampToValueAtTime(vol, s + off + 0.015); gn.gain.exponentialRampToValueAtTime(0.0001, s + off + 0.55);
      o.connect(gn); gn.connect(master); o.start(s + off); o.stop(s + off + 0.6); nodes.push(o);
    }
  };
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const whoosh = (s: number, dur: number, vol: number) => {
    const src = ctx.createBufferSource(); src.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(200, s); f.frequency.exponentialRampToValueAtTime(3000, s + dur);
    const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, s); gn.gain.linearRampToValueAtTime(vol, s + dur * 0.85); gn.gain.linearRampToValueAtTime(0.0001, s + dur);
    src.connect(f); f.connect(gn); gn.connect(bus); src.start(s); src.stop(s + dur + 0.05); nodes.push(src);
  };
  cues.forEach((c, i) => { if (c > 1) whoosh(t0 + c - 0.9, 0.9, 0.06); thump(t0 + c + 0.05, 0.5 + i * 0.05); });
  // drums: a low tom pattern with a dry tick between
  const beat = 0.3, pattern = [1, 0, 0.5, 0.7, 0, 0.6, 0.85, 0.4];
  for (let k = 0; drums[0] + k * beat < drums[1] - 0.3; k++) {
    const s = t0 + drums[0] + k * beat, v = pattern[k % pattern.length];
    if (v) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(v > 0.8 ? 95 : 130, s); o.frequency.exponentialRampToValueAtTime(v > 0.8 ? 42 : 70, s + 0.22);
      const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, s); gn.gain.linearRampToValueAtTime(0.42 * v, s + 0.006); gn.gain.exponentialRampToValueAtTime(0.0001, s + 0.32);
      o.connect(gn); gn.connect(bus); o.start(s); o.stop(s + 0.35); nodes.push(o);
    }
    const src = ctx.createBufferSource(); src.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5000;
    const tg = ctx.createGain(); tg.gain.setValueAtTime(k % 2 ? 0.03 : 0.015, s); tg.gain.exponentialRampToValueAtTime(0.0001, s + 0.06);
    src.connect(f); f.connect(tg); tg.connect(bus); src.start(s); src.stop(s + 0.08); nodes.push(src);
  }
  // the last stretch: heartbeat quickens, then a boom under the logo
  for (let t = total - 16; t < total - 4.2; t += Math.max(0.55, 1.4 - (t - (total - 16)) * 0.08)) thump(t0 + t, 0.32);
  const boomAt = t0 + total - 4.2;
  whoosh(boomAt - 1.6, 1.6, 0.12);
  const boom = ctx.createOscillator(); boom.type = 'sine'; boom.frequency.setValueAtTime(70, boomAt); boom.frequency.exponentialRampToValueAtTime(24, boomAt + 2.5);
  const bg = ctx.createGain(); bg.gain.setValueAtTime(0.0001, boomAt); bg.gain.linearRampToValueAtTime(0.9, boomAt + 0.02); bg.gain.exponentialRampToValueAtTime(0.0001, boomAt + 3.5);
  boom.connect(bg); bg.connect(master); bg.connect(verb); boom.start(boomAt); boom.stop(boomAt + 3.6); nodes.push(boom);
  return { stop: () => { for (const n of nodes) { try { n.stop(); } catch { /* done */ } } master.disconnect(); } };
}

export type { Actor };
