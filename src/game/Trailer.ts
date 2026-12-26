/**
 * Trailer director: a scripted in-engine cinematic. Shots drive the real game (cells, actors, combat,
 * magic, sky) while the camera follows authored paths. It can play live (main menu → "Watch the
 * trailer") or render offline, frame by frame, to an MP4 with a generated soundtrack (record()).
 */
import * as THREE from 'three';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import type { Game } from './Game';
import type { Actor } from './Actor';
import { SPELL_BY_ID } from '../data/magic';
import { run } from './Script';
import { audio } from '../engine/Audio';

type V3 = [number, number, number];
interface CamKey { pos: V3; look: V3 }
interface Shot {
  dur: number;
  card?: string[];              // black title card
  caption?: string;             // lower-third caption over footage
  setup?: () => void;
  cam?: (t: number) => CamKey;  // t: 0..1 through the shot
  firstPerson?: boolean;
  tick?: (lt: number, dt: number) => void; // lt: seconds into the shot
  shakeAt?: number;             // seconds into the shot: the Pulse
  light?: number;               // intensity of a soft key light on the camera (interiors)
}

const W = 1280, H = 720, FPS = 30;
const ease = (t: number) => t * t * (3 - 2 * t);
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export class Trailer {
  private shots: Shot[] = [];
  private comp = document.createElement('canvas');
  private ctx = this.comp.getContext('2d')!;
  private view: HTMLCanvasElement | null = null;
  private shotIndex = -1;
  private shake = 0;
  playing = false;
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
    const calm = () => { for (const a of g.actors.active) { a.hostile = false; a.target = null; a.setState('idle'); } };
    const inCell = (cell: string, find: (c: ReturnType<typeof g.world.getCell>) => THREE.Vector3) => { const c = g.world.getCell(cell); return find(c); };
    const swingAt = new Set<number>();

    this.shots = [
      { dur: 4, card: ['An island is only a god', 'that has not finished dying.'] },
      {
        dur: 6.5, setup: () => ext(17.4, 120, 160),
        cam: path(rel(170, 42, 230), rel(95, 36, 150), [0, 8, 0], [0, 6, -10]),
      },
      { dur: 2.6, card: ['You washed ashore.'] },
      {
        dur: 5.5, setup: () => ext(6.9, 140, 419, 0), shakeAt: 2.2,
        cam: path(rel(152, 1.6, 424), rel(141, 1.9, 420), rel(128, 2.4, 414), rel(126, 2.8, 413)),
      },
      {
        dur: 5.5, caption: 'Brinewick', setup: () => { ext(8.6, 4, 356); calm(); },
        cam: path(rel(-2, 3.2, 374), rel(9, 2.8, 361), rel(22, 1.8, 341), rel(32, 2.2, 335)),
      },
      {
        dur: 5, caption: 'The Fang Light', setup: () => ext(22.3, -110, 410),
        cam: orbit(rel(-110, 0, 392), 34, 9, Math.PI * 0.35, Math.PI * 0.75, 16),
      },
      { dur: 2.6, card: ['The only one on Vhal', 'who does not dream.'] },
      {
        dur: 7, caption: 'Ribhold, in the ribs of a fallen god', setup: () => { ext(15.5, 6, -255); calm(); },
        cam: path(rel(10, 4, -250), rel(2, 7, -322), rel(0, 26, -320), rel(0, 34, -400)),
      },
      {
        dur: 6, caption: 'The Mycelweald', setup: () => ext(13.5, -350, -10),
        cam: path(rel(-356, 2.4, -22), rel(-340, 3, 6), rel(-322, 6, 28), rel(-316, 7, 40)),
      },
      {
        dur: 5, caption: 'The Redsalt Pans', setup: () => ext(18.0, 346, 190),
        cam: path(rel(348, 2.2, 194), rel(343, 1.8, 179), rel(340, 7, 160), rel(340, 9.5, 160)),
      },
      { dur: 2.6, card: ['Fight with steel,', 'with spells,', 'with what you know.'] },
      {
        dur: 6.5, firstPerson: true,
        setup: () => {
          ext(12.5, -40, 396, 0);
          for (const a of g.actors.active) if (a.pos.distanceTo(p.pos) < 40) a.place(a.pos.x + 200, a.pos.z);
          p.addItem('warden_blade', 1, true); p.equip('warden_blade'); p.weaponDrawn = true; g.viewModel.rebuild();
          p.maxHealthBase = 9999; p.health = 9999; st.player.pitch = -0.12;
          for (const [dx, dz] of [[-2.5, -5], [2.2, -6.5], [0, -9]]) { const c = g.actors.spawnAt('salt_crawler', 'exterior', p.pos.x + dx, p.pos.z + dz); if (c) { c.hostile = true; c.target = p; c.setState('chase'); } }
          swingAt.clear();
        },
        tick: (lt) => {
          const near = g.actors.active.filter((a) => !a.dead && a.creature?.id === 'salt_crawler').sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
          if (near) { const want = Math.atan2(-(near.pos.x - p.pos.x), -(near.pos.z - p.pos.z)); p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * 0.12; }
          for (const at of [0.9, 1.7, 2.6, 3.4, 4.3, 5.1, 5.9]) if (lt >= at && !swingAt.has(at)) { swingAt.add(at); (p as unknown as { startSwing(c: number): void }).startSwing(0.8); }
          const swingT = p.swing; if (swingT >= 0) { p.swing += 1 / FPS; if (p.swing > 0.12 && p.swing - 1 / FPS <= 0.12) g.combat.playerMeleeHit(0.9); if (p.swing > 0.4) p.swing = -1; }
          p.health = 9999;
        },
      },
      {
        dur: 4.2, firstPerson: true,
        setup: () => {
          ext(16.5, 350, -80, -0.69);
          st.player.pitch = -0.04; p.weaponDrawn = false; p.magicka = 999;
          for (const a of g.actors.active) if (a.pos.distanceTo(p.pos) < 60 && !a.tag) a.place(a.pos.x + 300, a.pos.z);
          const t = g.actors.active.find((a) => a.tag === 'bandit_leader'); if (t) { t.place(p.pos.x + 9, p.pos.z - 11); t.hostile = true; t.target = p; t.setState('chase'); }
          st.player.readied = 'spell_saltfire'; swingAt.clear();
        },
        tick: (lt) => {
          const castNow = (lt >= 0.8 && !swingAt.has(1)) ? 1 : (lt >= 2.5 && !swingAt.has(2)) ? 2 : 0;
          if (castNow) {
            swingAt.add(castNow); p.castAnim = 0;
            const tgt = g.actors.active.find((a) => a.tag === 'bandit_leader');
            const dir = tgt ? tgt.pos.clone().setY(tgt.pos.y + 1.1).sub(g.camera.position).normalize() : new THREE.Vector3(0, -0.02, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw).normalize();
            g.combat.castProjectile(p, SPELL_BY_ID.spell_saltfire, g.camera.position.clone().addScaledVector(dir, 0.6), dir);
          }
          if (p.castAnim >= 0) { p.castAnim += 1 / FPS; if (p.castAnim > 0.5) p.castAnim = -1; }
          p.health = 9999;
        },
      },
      { dur: 2.6, card: ['Three valves', 'hold back the dream.'] },
      {
        dur: 5.5, caption: 'The Saltvein',
        setup: () => {
          const v = inCell('dng_saltvein', (c) => c.interactables.find((i) => i.id === 'dng_saltvein_valve')!.pos);
          g.enterCell('dng_saltvein', [v.x, v.z + 6], 0);
          for (const a of g.actors.active) a.place(a.pos.x + 400, a.pos.z);
        },
        cam: (t) => { const v = g.world.getCell('dng_saltvein').interactables.find((i) => i.id === 'dng_saltvein_valve')!.pos; return path([v.x + 3.5, 1.2, v.z + 7.5], [v.x + 1.2, 2.2, v.z + 4.2], [v.x, 1.8, v.z], [v.x, 2.2, v.z])(t); },
      },
      {
        dur: 4.5, caption: 'The Rootdeep', setup: () => ext(18.7, -360, -40),
        cam: orbit(rel(-380, 0, -60), 22, 4, Math.PI * 0.15, Math.PI * 0.45, 10),
      },
      { dur: 2.6, card: ['Every deed', 'is remembered.'] },
      {
        dur: 7.5, caption: 'The Dream Ledger stands up beside you', light: 26,
        setup: () => {
          const c = g.world.getCell('dng_heart');
          g.enterCell('dng_heart', c.entry.pos, 0);
          for (const a of g.actors.active) if (a.tag !== 'sleepers_dream') a.place(a.pos.x + 400, a.pos.z); else a.place(a.pos.x + 400, a.pos.z);
          p.maxHealthBase = 9999; p.health = 9999;
          st.ledger = [
            { text: 'You pulled a stranger\'s nets from the teeth of the shore.', weight: 1, time: 1 },
            { text: 'You let a guilty man row away into the dark.', weight: 1, time: 2 },
            { text: 'You burned a drowned man\'s arithmetic for a purse of silver.', weight: -2, time: 3 },
            { text: 'You laid the drowned crew down on the sand.', weight: 1, time: 4 },
            { text: 'You lied to a smuggler and kept his salt.', weight: -2, time: 5 },
          ];
          run([{ type: 'ledgerEchoes', ally: 'echo_mercy', horror: 'echo_cruelty', max: 5 }, { type: 'spawn', creature: 'warden_pikeman', count: 2, ally: true }, { type: 'spawn', creature: 'choir_singer', count: 1, ally: true }]);
        },
        cam: (t) => { const c = g.player.pos; return orbit([c.x, c.y, c.z - 1.5], 3.6, 2.3, Math.PI * 0.15, Math.PI * 0.9, 1.0)(t); },
        tick: () => { p.health = 9999; },
      },
      {
        dur: 5, caption: 'The Sleeper\'s Dream', light: 14,
        setup: () => {
          const hpos = g.world.getCell('dng_heart').interactables.find((i) => i.id === 'dng_heart_core')!.pos;
          g.enterCell('dng_heart', [hpos.x, hpos.z + 11], 0);
          const boss = g.actors.active.find((a) => a.tag === 'sleepers_dream');
          for (const a of g.actors.active) if (a !== boss) a.place(a.pos.x + 400, a.pos.z);
          if (boss) { boss.place(hpos.x + 0.5, hpos.z + 5.2); boss.hostile = false; boss.target = null; boss.setState('idle'); boss.homeYaw = 0; boss.yaw = 0; }
          p.maxHealthBase = 9999; p.health = 9999;
        },
        cam: (t) => { const h = g.world.getCell('dng_heart').interactables.find((i) => i.id === 'dng_heart_core')!.pos; const back = Math.min(13, this.roomReach('dng_heart', h.x - 2.2, h.z + 3.8) + 3.8); return path([h.x - 2.0, 0.7, h.z + back], [h.x - 1.0, 1.0, h.z + back - 1.8], [h.x + 0.5, 5.2, h.z + 5.2], [h.x + 0.5, 6.4, h.z + 5])(t); },
        tick: () => { p.health = 9999; },
      },
      { dur: 3.2, card: ['Wake it. Preserve it. Harvest it.', 'Or take its place.'] },
      {
        dur: 6, light: 10, setup: () => {
          const hpos = g.world.getCell('dng_heart').interactables.find((i) => i.id === 'dng_heart_core')!.pos;
          g.enterCell('dng_heart', [hpos.x, hpos.z + 9], 0);
          for (const a of g.actors.active) a.place(a.pos.x + 400, a.pos.z);
        },
        cam: (t) => { const h = g.world.getCell('dng_heart').interactables.find((i) => i.id === 'dng_heart_core')!.pos; const back = Math.min(12, this.roomReach('dng_heart', h.x - 1.5, h.z + 3.8), this.roomReach('dng_heart', h.x + 1.5, h.z + 3.8)) + 3.8; return path([h.x, 2.2, h.z + back], [h.x, 3.0, h.z + back - 2.5], [h.x, 3.4, h.z], [h.x, 3.8, h.z])(t); },
      },
    ];
  }

  /** How far you can go +z from (x,z) in a cell before hitting a wall. */
  private roomReach(cellId: string, x: number, z: number) {
    const c = this.g.world.getCell(cellId);
    for (let d = 0.5; d < 30; d += 0.5) if (c.collision.resolve(x, z + d, 0.4, 1, 1)[2]) return d - 0.8;
    return 30;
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
    }
    const fade = Math.min(1, lt / 0.45, (shot.dur - lt) / 0.45);
    const ctx = this.ctx;
    if (shot.card) {
      ctx.fillStyle = '#050307'; ctx.fillRect(0, 0, W, H);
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
    cam.aspect = W / H; cam.updateProjectionMatrix();
    const r = g.renderer;
    r.clear(); r.render(g.scene, cam);
    if (shot.firstPerson) { r.clearDepth(); g.viewModel.camera.aspect = W / H; g.viewModel.camera.updateProjectionMatrix(); r.render(g.viewModel.scene, g.viewModel.camera); }
    // composite: footage, letterbox, fades, caption
    ctx.drawImage(r.domElement, 0, 0, W, H);
    const bar = Math.round(H * 0.11);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
    if (shot.caption) {
      const ca = Math.min(1, Math.max(0, (lt - 0.6) / 0.6), (shot.dur - lt - 0.3) / 0.6);
      if (ca > 0) {
        ctx.save(); ctx.globalAlpha = ca; ctx.fillStyle = '#e8dcc0';
        ctx.font = 'italic 26px "Palatino Linotype", "Book Antiqua", Georgia, serif'; ctx.textAlign = 'left';
        ctx.shadowColor = '#000'; ctx.shadowBlur = 8;
        ctx.fillText(shot.caption, 70, H - bar - 34);
        ctx.restore();
      }
    }
    if (fade < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - Math.max(0, fade)})`; ctx.fillRect(0, 0, W, H); }
  }

  private drawCard(lines: string[], alpha: number, logo: boolean) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8dcc0';
    ctx.shadowColor = 'rgba(160, 60, 200, 0.5)'; ctx.shadowBlur = 24;
    const lh = 50, y0 = H / 2 - ((lines.length - 1) * lh) / 2;
    ctx.font = '36px "Palatino Linotype", "Book Antiqua", Georgia, serif';
    lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * lh));
    ctx.restore();
    void logo;
  }

  private drawLogo(alpha: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f0e4c8'; ctx.shadowColor = 'rgba(200, 60, 120, 0.8)'; ctx.shadowBlur = 40;
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '30px';
    ctx.font = '92px "Palatino Linotype", "Book Antiqua", Georgia, serif';
    ctx.fillText('UNWAKING', W / 2 + 15, H / 2 - 20);
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '4px';
    ctx.shadowBlur = 10; ctx.font = 'italic 22px "Palatino Linotype", Georgia, serif'; ctx.fillStyle = '#d8c8a8';
    ctx.fillText('a first-person RPG on the corpse of a god  ·  Acts I–III', W / 2, H / 2 + 58);
    ctx.restore();
  }

  /** Composite + the final logo over the last shot. */
  private finalOverlay(time: number) {
    const total = this.duration;
    const logoStart = total - 4.2;
    if (time > logoStart) {
      const a = Math.min(1, (time - logoStart) / 1.2);
      this.ctx.fillStyle = `rgba(0,0,0,${0.55 * a})`; this.ctx.fillRect(0, 0, W, H);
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
    g.renderer.domElement.style.filter = '';
    this.savedView = g.settings.viewDistance;
    g.settings.viewDistance = 2.0;
    g.camera.add(this.key);
    this.build();
    this.shotIndex = -1;
  }

  private end() {
    const g = this.g;
    g.trailerActive = false;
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

  /** Play live in the browser (with sound). Click or Esc to stop. */
  play() {
    if (this.playing) return;
    audio.init();
    this.begin();
    this.playing = true;
    const view = document.createElement('canvas');
    view.width = W; view.height = H;
    view.style.cssText = 'position:fixed;inset:0;margin:auto;width:100vw;height:100vh;object-fit:contain;background:#000;z-index:200;cursor:pointer';
    document.body.appendChild(view);
    this.view = view;
    const vctx = view.getContext('2d')!;
    const music = audio.ctx ? buildSoundtrack(audio.ctx, this.cueTimes(), this.duration, audio.ctx.currentTime + 0.1, audio.master) : null;
    let t = 0, last = performance.now();
    const stop = () => { if (!this.playing) return; this.playing = false; music?.stop(); window.removeEventListener('keydown', onKey); this.end(); };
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
      buildSoundtrack(off, this.cueTimes(), total, 0, off.destination);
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
 * A generated soundtrack: a dark pad that walks D minor → B♭ → G minor → A, a heartbeat on every
 * title card, a shimmer for the magical stretch, and a final boom under the logo.
 */
function buildSoundtrack(ctx: BaseAudioContext, cues: number[], total: number, t0: number, out: AudioNode) {
  const nodes: AudioScheduledSourceNode[] = [];
  const master = ctx.createGain(); master.gain.value = 0.8; master.connect(out);
  // reverb
  const ir = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  const verb = ctx.createConvolver(); verb.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.45; verb.connect(wet); wet.connect(master);
  const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(verb);
  const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
  const chords = [[38, 45, 50, 53], [34, 41, 46, 50], [31, 38, 43, 46], [33, 40, 45, 49]];
  const seg = total / 4;
  // pad
  chords.forEach((ch, ci) => {
    const start = t0 + ci * seg, end = start + seg + 1.5;
    for (const n of ch) for (const det of [-6, 5]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, start); f.frequency.linearRampToValueAtTime(900 + ci * 250, start + seg * 0.7); f.Q.value = 0.7;
      const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, start); gn.gain.linearRampToValueAtTime(0.022 + ci * 0.004, start + 1.6); gn.gain.setValueAtTime(0.022 + ci * 0.004, end - 1.6); gn.gain.linearRampToValueAtTime(0.0001, end);
      o.connect(f); f.connect(gn); gn.connect(bus); o.start(start); o.stop(end + 0.1); nodes.push(o);
    }
    // sub
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = hz(ch[0] - 12);
    const sg = ctx.createGain(); sg.gain.setValueAtTime(0.0001, start); sg.gain.linearRampToValueAtTime(0.12, start + 2); sg.gain.linearRampToValueAtTime(0.0001, end);
    sub.connect(sg); sg.connect(master); sub.start(start); sub.stop(end + 0.1); nodes.push(sub);
  });
  // shimmer arpeggio through the middle
  const arp = [74, 77, 81, 86, 81, 77];
  for (let t = seg * 1.2; t < seg * 3.3; t += 0.36) {
    const n = arp[Math.floor(t / 0.36) % arp.length];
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
