/**
 * Game: owns the renderer and every subsystem, runs the main loop, and implements cross-cutting
 * rules (interaction, crime, rest, travel, saving, cell transitions, the daily Pulse).
 */
import * as THREE from 'three';
import { Input } from '../engine/Input';
import { audio } from '../engine/Audio';
import { storage } from '../engine/storage';
import { clamp, lerpColor } from '../engine/math';
import { Pipeline } from '../render/pipeline';
import { ENV } from '../render/env';
import { World, type Cell, type DoorData, type HarvestData, type Interactable } from '../world/World';
import { itemPickupMesh } from '../world/Models';
import { setGame } from './ctx';
import { Player } from './Player';
import { ActorManager } from './Actors';
import type { Actor } from './Actor';
import { Combat, Particles } from './Combat';
import { Magic } from './Magic';
import { Quests } from './Quests';
import { DialogueSystem } from './Dialogue';
import { ViewModel } from './ViewModel';
import type { Combatant } from './Combatant';
import { invAdd, invRemove, itemDef, type ContainerState, type InvEntry, type WorldState } from './State';
import { newPlayerState } from './Stats';
import { CALLINGS } from '../data/character';
import { REGIONS, SETTLEMENTS, START, TAG_LOOT, TRAVEL_POINTS, TRIGGERS } from '../data/world';
import type { ContainerDef } from '../data/types';
import { NPC_BY_ID } from '../data/npcs';
import { FACTION_BY_ID } from '../data/creatures';
import { UI } from '../ui/UI';
import { SAVE_VERSION, SaveSystem } from './SaveSystem';
import { run } from './Script';
import { Trailer } from './Trailer';

export type Quality = 'low' | 'medium' | 'high';
interface QualityLevel { samples: number; ao: boolean; shadow: number; grass: number; pixels: number }
const QUALITY: Record<Quality, QualityLevel> = {
  low: { samples: 0, ao: false, shadow: 1024, grass: 0.25, pixels: 0.8 },
  medium: { samples: 2, ao: true, shadow: 1536, grass: 0.6, pixels: 1 },
  high: { samples: 4, ao: true, shadow: 2048, grass: 1, pixels: 1.5 }, // pixels: most drawn per CSS pixel on dense screens
};
/** Automatic quality steps down when frames stay slower than this (seconds). */
const SLOW_FRAME = 1 / 34;

export interface Settings { mouseSensitivity: number; padSensitivity: number; vibration: boolean; invertY: boolean; renderScale: number; fov: number; volume: number; viewDistance: number; showHints: boolean; quality: Quality | 'auto' }
const DEFAULT_SETTINGS: Settings = { mouseSensitivity: 1, padSensitivity: 1, vibration: true, invertY: false, renderScale: 1, fov: 72, volume: 0.7, viewDistance: 1, showHints: true, quality: 'auto' };

const TIME_SCALE = 30; // game seconds per real second
/** Kills before a creature's weaknesses show under its health bar. */
export const KNOWN_AFTER = 3;
const FREE_BEDS = ['int_maren_hut'];

export class Game {
  renderer: THREE.WebGLRenderer;
  pipeline: Pipeline;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(72, 1, 0.08, 1200);
  input: Input;
  world!: World;
  player = new Player();
  actors = new ActorManager();
  combat = new Combat();
  particles = new Particles();
  magic = new Magic();
  quests = new Quests();
  dialogue = new DialogueSystem();
  viewModel = new ViewModel();
  ui: UI;
  saves = new SaveSystem();
  state!: WorldState;
  settings: Settings;
  currentCell!: Cell;
  running = false;
  dialogueNpc: Actor | null = null;
  trailer!: Trailer;
  trailerActive = false;
  target: Interactable | null = null;
  private last = performance.now();
  private triggerTimer = 0;
  private insideTriggers = new Set<string>();
  private lastHour = -1;
  private lastPulseDay = -1;
  private regionId = '';
  private playerLight = new THREE.PointLight(0xfff0d0, 0, 18, 1.2);
  private droppedGroup = new THREE.Group();
  private droppedInteractables: Interactable[] = [];
  private arrestCooldown = 0;
  private autosaveTimer = 0;
  private fog = new THREE.Fog(0x000000, 10, 200);
  private canvas: HTMLCanvasElement;

  constructor(container: HTMLElement) {
    setGame(this);
    const saved = JSON.parse(storage.get('unwaking_settings') ?? '{}');
    if (!saved.quality) delete saved.renderScale; // from the old low-resolution look
    this.settings = { ...DEFAULT_SETTINGS, ...saved };
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.pipeline = new Pipeline(this.renderer);
    this.canvas = this.renderer.domElement;
    this.canvas.id = 'game-canvas';
    container.appendChild(this.canvas);
    this.input = new Input(this.canvas);
    this.scene.fog = this.fog;
    this.scene.add(this.camera);
    this.camera.add(this.playerLight);
    this.ui = new UI(this);
    this.trailer = new Trailer(this);
    this.applySettings();
    // some browsers only let sound start from a key or a click, not from a controller
    for (const e of ['keydown', 'pointerdown']) window.addEventListener(e, () => audio.wake());
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  /** Heavy one-time world generation (terrain, props, buildings). */
  buildWorld() {
    this.world = new World();
    this.scene.add(this.world.sky.group, this.world.sky.fill, this.world.weather.group, this.actors.group, this.combat.group, this.particles.points, this.droppedGroup);
    this.applyQuality();
  }

  applySettings() {
    this.applyQuality();
    this.camera.fov = this.settings.fov;
    audio.setVolume(this.settings.volume);
    this.resize();
    storage.set('unwaking_settings', JSON.stringify(this.settings));
  }

  private autoQuality: Quality = 'high';
  private slowTime = 0;
  private applyQuality() {
    const q = QUALITY[this.settings.quality === 'auto' ? this.autoQuality : this.settings.quality];
    this.renderer.setPixelRatio(this.settings.renderScale * Math.min(q.pixels, Math.max(1, window.devicePixelRatio)));
    this.pipeline.setSamples(q.samples);
    this.pipeline.ao = q.ao;
    this.world?.setQuality(q.grass, q.shadow);
  }

  /** Under automatic quality, step down once play has been slow for a few seconds. Never steps back up, so it cannot flicker. */
  private watchFrameTime(dt: number) {
    if (this.settings.quality !== 'auto' || this.autoQuality === 'low' || document.hidden) return;
    this.slowTime = clamp(this.slowTime + (dt > SLOW_FRAME ? dt : -dt * 2), 0, 4);
    if (this.slowTime < 4) return;
    this.slowTime = 0;
    this.autoQuality = this.autoQuality === 'high' ? 'medium' : 'low';
    this.applyQuality(); this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ───────────────────────── lifecycle ─────────────────────────
  newGame(opts: { name: string; origin: string; calling: string; omen: string; skin: number; hair: number }) {
    const ps = newPlayerState(opts.name, opts.origin, opts.calling, opts.omen, { skin: opts.skin, hair: opts.hair });
    this.state = {
      version: SAVE_VERSION, created: Date.now(), time: 8.5, vars: {}, quests: {}, journal: [], ledger: [], topics: this.dialogue.startingTopics(),
      npcs: {}, containers: {}, picked: [], killed: {}, corpses: {}, dropped: [], summoned: [], harvested: {}, customItems: [], customSpells: [],
      bounty: 0, firedHooks: [], powersUsed: {}, mark: null, lastBed: { cell: START.cell, pos: START.pos, yaw: START.yaw }, visited: [],
      merchantGold: {}, bestiary: {}, player: ps, stats: { kills: 0, spellsCast: 0, potionsBrewed: 0, daysSurvived: 0 },
    };
    ps.cell = START.cell; ps.pos = [START.pos[0], 0, START.pos[1]]; ps.yaw = START.yaw;
    // starting kit
    for (const it of ['tithe_rags', 'tithe_trousers', 'worn_shoes']) { invAdd(ps.inventory, it, 1); }
    const calling = CALLINGS.find((c) => c.id === opts.calling)!;
    for (const it of calling.startingItems) invAdd(ps.inventory, it, it.startsWith('arrow') ? 30 : 1);
    ps.gold = 15;
    this.startSession();
    for (const it of ['tithe_rags', 'tithe_trousers', 'worn_shoes', ...calling.startingItems]) {
      const d = itemDef(it, this.state);
      if (d && (d.weapon || d.armor || d.shield || d.clothing || d.ammo)) this.player.equip(it);
    }
    this.player.weaponDrawn = false;
    this.player.health = this.player.maxHealth; this.player.magicka = this.player.maxMagicka; this.player.stamina = this.player.maxStamina;
    this.quests.setStage('mq01_washed_ashore', 10);
    const pad = this.input.device === 'pad', open = this.input.keyName('inventory');
    this.ui.message(`Press ${this.input.keyName('interact')} to talk to the old woman. ${pad ? `${open} opens your pack, and ${this.input.pad.label('lb')} and ${this.input.pad.label('rb')} turn from there to your journal and the rest.` : 'Tab opens your pack, J your journal.'}`, 'hint');
    this.ui.message(`You have a perk to choose. ${pad ? 'Turn to Character.' : 'Press K.'}`, 'hint');
  }

  loadState(st: WorldState) {
    this.state = st;
    this.startSession();
  }

  private startSession() {
    this.actors.reset();
    this.combat.clear();
    this.particles.clear();
    this.player.bind(this.state.player);
    this.player.recalcMax();
    this.viewModel.rebuild();
    this.actors.initNpcs();
    this.actors.restoreSummoned();
    this.lastHour = Math.floor(this.state.time);
    this.lastPulseDay = Math.floor((this.state.time - 6) / 24);
    this.insideTriggers.clear();
    this.world.weather.reset();
    this.enterCell(this.state.player.cell, [this.state.player.pos[0], this.state.player.pos[2]], this.state.player.yaw, true);
    this.running = true;
    this.ui.showHUD(true);
  }

  /** Render the trailer to MP4 and save it into the project's trailer/ folder (dev server only). */
  async recordTrailer(name = 'unwaking-trailer.mp4', bitrate = 8_000_000) {
    const blob = await this.trailer.record((f) => { if (Math.round(f * 100) % 10 === 0) console.log(`trailer ${Math.round(f * 100)}%`); }, bitrate);
    const res = await fetch(`/__save?name=${encodeURIComponent(name)}`, { method: 'POST', body: blob });
    return { bytes: blob.size, saved: res.ok ? await res.text() : `save failed: ${res.status}` };
  }

  quitToMenu() {
    this.running = false;
    audio.setWeather(0, 0, false);
    this.input.unlock();
    this.ui.showHUD(false);
    this.ui.openMainMenu();
  }

  /** Returns false, and tells the player, when the save could not be written. */
  save(slot: string): boolean {
    this.player.writeBack();
    this.actors.writeBack();
    if (!this.saves.save(slot, this.state)) { this.ui.message('Not saved: this browser has no storage left for the game.'); return false; }
    this.ui.message(slot === 'quick' ? 'Quicksaved.' : slot === 'auto' ? 'Autosaved.' : 'Game saved.');
    if (!storage.lasting) this.ui.message('This browser blocks storage, so saves are lost when you close the page.');
    return true;
  }
  load(slot: string) {
    const st = this.saves.load(slot);
    if (!st) { this.ui.message('No save found.'); return false; }
    this.ui.closeAll();
    this.loadState(st);
    this.ui.message('Game loaded.');
    return true;
  }

  // ───────────────────────── cells ─────────────────────────
  enterCell(cellId: string, pos: [number, number], yaw: number, initial = false) {
    const prev = this.currentCell;
    if (prev) this.scene.remove(prev.root);
    const cell = this.world.getCell(cellId);
    this.currentCell = cell;
    this.scene.add(cell.root);
    this.player.cellId = cellId;
    this.player.cell = cellId;
    const y = cell.groundHeight(pos[0], pos[1]);
    this.player.pos.set(pos[0], Math.max(y, cell.interior ? 0 : y), pos[1]);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = yaw;
    this.player.onGround = true;
    this.combat.clear();
    this.actors.setActiveCell(cellId);
    this.applyStateToCell(cell);
    this.rebuildDropped();
    this.world.sky.group.visible = !cell.interior;
    this.ui.showTarget(null);
    this.world.water.visible = !cell.interior;
    this.world.weather.show(false); // until the next frame knows where we are
    audio.setAmbience(cell.interior ? cell.ambience : 'none');
    this.regionId = '';
    this.insideTriggers.clear();
    for (const t of TRIGGERS) if (t.cell === cellId && Math.hypot(pos[0] - t.pos[0], pos[1] - t.pos[1]) < t.radius) this.insideTriggers.add(t.id);
    if (!initial) {
      this.quests.fire('enterCell', cellId);
      this.ui.regionBanner(cell.interior ? cell.name : this.world.terrain.regionAt(pos[0], pos[1]).name);
      this.autosaveTimer = 1.5;
    }
    this.updateLights();
  }

  teleport(cellId: string, pos: [number, number], yaw: number) {
    this.ui.fade(() => this.enterCell(cellId, pos, yaw));
  }

  private applyStateToCell(cell: Cell) {
    const st = this.state;
    for (const it of cell.interactables) {
      if (it.kind === 'item') { it.hidden = st.picked.includes(it.id); if (it.object) it.object.visible = !it.hidden; }
      if (it.kind === 'harvest') {
        const h = it.data as HarvestData;
        const at = st.harvested[it.id];
        if (at !== undefined && st.time - at > 72) delete st.harvested[it.id];
        const hidden = st.harvested[it.id] !== undefined;
        if (hidden !== !!it.hidden) {
          it.hidden = hidden;
          h.mesh.setMatrixAt(h.index, hidden ? new THREE.Matrix4().makeScale(0, 0, 0) : h.matrix);
          h.mesh.instanceMatrix.needsUpdate = true;
        }
      }
    }
  }

  private rebuildDropped() {
    this.droppedGroup.clear();
    this.droppedInteractables = [];
    for (const d of this.state.dropped) {
      if (d.cell !== this.player.cellId) continue;
      const def = itemDef(d.item, this.state);
      if (!def) continue;
      const mesh = itemPickupMesh(def.type, def.color);
      mesh.position.set(d.pos[0], d.pos[1], d.pos[2]);
      this.droppedGroup.add(mesh);
      this.droppedInteractables.push({ kind: 'item', id: d.id, pos: new THREE.Vector3(d.pos[0], d.pos[1] + 0.15, d.pos[2]), label: def.name + (d.count > 1 ? ` (${d.count})` : ''), object: mesh, data: { item: d.item, count: d.count, dropped: true } });
    }
  }

  dropItem(item: string, count: number, at?: THREE.Vector3) {
    const p = this.player;
    const pos = at ?? p.pos.clone().add(new THREE.Vector3(-Math.sin(p.yaw) * 1.0, 0, -Math.cos(p.yaw) * 1.0));
    const y = this.currentCell.groundHeight(pos.x, pos.z, pos.y + 0.5);
    this.state.dropped.push({ id: `drop_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, item, count, cell: p.cellId, pos: [pos.x, Math.max(y, at ? y : y), pos.z] });
    this.rebuildDropped();
  }

  itemName(id: string) { return id === 'gold' ? 'Tooth-Coins' : itemDef(id, this.state)?.name ?? id; }

  // ───────────────────────── main loop ─────────────────────────
  start() {
    const loop = () => {
      requestAnimationFrame(loop);
      const now = performance.now();
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.frame(dt);
    };
    requestAnimationFrame(loop);
  }

  private frame(dt: number) {
    const input = this.input;
    input.playing = this.running && !this.ui.isPaused() && !this.trailerActive;
    input.poll();
    if (input.pad.anyPressed) audio.wake();
    if (this.trailerActive) { if (input.pad.anyPressed) this.trailer.stop?.(); input.endFrame(); return; } // the trailer drives rendering itself
    if (this.running) {
      const paused = this.ui.isPaused();
      const controls = !paused && input.engaged;
      if (!paused) this.update(dt, controls);
      else this.ui.updatePaused();
      this.ui.handleKeys(input);
      this.ui.padNav.update(dt);
      this.render(dt);
    } else {
      this.ui.handleKeys(input);
      this.ui.padNav.update(dt);
      this.renderMenuBackdrop(dt);
    }
    input.endFrame();
  }

  private update(dt: number, controls: boolean) {
    const st = this.state;
    // time
    st.time += (dt * TIME_SCALE) / 3600;
    const hour = Math.floor(st.time);
    if (hour !== this.lastHour) { this.lastHour = hour; this.actors.applySchedules(); }
    const pulseDay = Math.floor((st.time - 6) / 24);
    if (pulseDay > this.lastPulseDay) { this.lastPulseDay = pulseDay; this.pulse(); }

    this.player.update(dt, this.input, controls);
    this.actors.update(dt);
    this.combat.update(dt);
    this.particles.update(dt);
    // heart-valves throb in time with a slow heartbeat
    if (this.currentCell.pulsers.length) { const t = performance.now() / 1000; const beat = 1 + 0.08 * Math.max(0, Math.sin(t * 2.6)) ** 6 + 0.05 * Math.max(0, Math.sin(t * 2.6 - 0.6)) ** 6; for (const o of this.currentCell.pulsers) o.scale.setScalar(beat); }
    for (const f of this.world.campfires) { const fl = f.getObjectByName('flame'); if (fl) { fl.scale.y = 0.85 + Math.random() * 0.3; fl.rotation.y += dt * 3; } }

    // camera
    const p = this.player;
    const shake = p.shake * 0.06;
    this.camera.position.set(p.pos.x + (Math.random() - 0.5) * shake, p.pos.y + p.eyeHeight + (Math.random() - 0.5) * shake, p.pos.z);
    this.camera.rotation.set(st.player.pitch, p.yaw, 0, 'YXZ');
    const moving = Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 4);
    this.viewModel.update(dt, p.onGround ? moving : 0);

    // interaction
    this.target = this.findTarget();
    if (controls && this.input.wasPressed('interact') && this.target) this.activate(this.target);

    // triggers, regions, settlements
    this.triggerTimer -= dt;
    if (this.triggerTimer <= 0) { this.triggerTimer = 0.25; this.checkTriggers(); }
    // guards
    this.arrestCooldown -= dt;
    if (st.bounty > 0 && this.arrestCooldown <= 0) this.checkGuards();
    if (this.autosaveTimer > 0) { this.autosaveTimer -= dt; if (this.autosaveTimer <= 0 && !p.dead) this.save('auto'); }

    this.updateEnvironment(dt);
    this.ui.updateHUD(dt);
  }

  private render(dt: number) {
    this.watchFrameTime(dt);
    this.draw(!this.player.dead);
  }

  rumble(strong: number, weak: number, ms: number) { if (this.settings.vibration && this.input.device === 'pad') this.input.pad.rumble(strong, weak, ms); }

  /** Draw the current scene through the post-processing pipeline. */
  draw(hands: boolean, time = performance.now() / 1000) {
    const sky = this.world.sky;
    ENV.uTime.value = time;
    ENV.uFogRange.value.set(this.fog.near, this.fog.far);
    ENV.uFogCol.value.copy(this.fog.color);
    if (!this.currentCell?.interior) this.world.updateView(this.camera.position);
    this.world.weather.animate(time, this.camera.position, sky.daylight);
    this.pipeline.exposure = sky.exposure;
    this.pipeline.aoFar = Math.min(70, this.fog.far * 0.45);
    this.pipeline.render(this.scene, this.camera, hands ? this.viewModel : null, ENV.uTime.value);
  }

  private menuAngle = 0;
  private renderMenuBackdrop(dt: number) {
    if (!this.world) { this.renderer.clear(); return; }
    this.menuAngle += dt * 0.03;
    if (this.currentCell !== this.world.exterior) {
      if (this.currentCell) this.scene.remove(this.currentCell.root);
      this.currentCell = this.world.exterior; this.scene.add(this.world.exterior.root);
      this.world.sky.group.visible = true; this.world.water.visible = true;
    }
    const r = 260;
    this.camera.position.set(Math.cos(this.menuAngle) * r, 90, Math.sin(this.menuAngle) * r - 60);
    this.camera.lookAt(0, 20, -120);
    this.world.weather.clear();
    this.world.sky.update(17.5, 0x9aa8b0, this.camera.position, 0);
    this.fog.color.copy(this.world.sky.fogColor); this.fog.near = 80; this.fog.far = 700;
    this.draw(false);
  }

  /** The weather where the player is, or outside the door of the room they are in. */
  private updateWeather(dt: number) {
    const w = this.world.weather, cell = this.currentCell, p = this.player;
    const out = cell.interior ? this.world.outsideOf(cell.id)?.pos : [p.pos.x, p.pos.z];
    if (this.trailerActive || !out) w.clear(); // the trailer is always shot in fair weather
    else {
      w.update(this.state.time, this.state.created, this.world.terrain.regionWeights(out[0], out[1]), this.state.vars);
      w.show(!cell.interior);
      const news = cell.interior ? null : w.news(dt, this.world.terrain.regionAt(out[0], out[1]).id);
      if (news) this.ui.message(news.text, news.dream ? 'dream' : 'info');
    }
    // a dungeon is too deep to hear the rain
    audio.setWeather(cell.interior && cell.ambience === 'crypt' ? 0 : w.rain, cell.interior ? 0 : w.haze, cell.interior);
    return w;
  }

  private updateEnvironment(dt: number) {
    const weather = this.updateWeather(dt);
    const cell = this.currentCell;
    const p = this.player;
    const lucid = this.state.player.lucidity;
    const dream = clamp((50 - lucid) / 50, 0, 1);
    const nightEye = p.effectMag('nightEye');
    if (!cell.interior) {
      const w = this.world.terrain.regionWeights(p.pos.x, p.pos.z);
      let fogCol = 0, near = 0, far = 0;
      const acc = [0, 0, 0];
      REGIONS.forEach((r, i) => {
        acc[0] += ((r.fogColor >> 16) & 255) * w[i]; acc[1] += ((r.fogColor >> 8) & 255) * w[i]; acc[2] += (r.fogColor & 255) * w[i];
        near += r.fogNear * w[i]; far += r.fogFar * w[i];
      });
      fogCol = (Math.round(acc[0]) << 16) | (Math.round(acc[1]) << 8) | Math.round(acc[2]);
      if (dream > 0) fogCol = lerpColor(fogCol, 0x502050, dream * 0.6);
      const hour = this.state.time % 24;
      this.world.sky.update(hour, fogCol, this.camera.position, dream, weather);
      this.fog.color.copy(this.world.sky.fogColor);
      const vd = this.settings.viewDistance;
      const nightF = 0.55 + 0.45 * this.world.sky.daylight;
      const thin = 1 - Math.max(weather.fog * 0.78, weather.haze * 0.5, weather.rain * 0.4, weather.spores * 0.3); // how far weather lets you see
      this.fog.near = near * vd * nightF * thin;
      this.fog.far = far * vd * (0.6 + 0.4 * this.world.sky.daylight) * (1 - dream * 0.4) * thin;
      this.camera.far = 1200;
      this.renderer.setClearColor(this.fog.color);
      this.world.sky.ambient.intensity += nightEye / 100;
      // regions
      const reg = this.world.terrain.regionAt(p.pos.x, p.pos.z);
      if (reg.id !== this.regionId) {
        if (this.regionId) this.ui.regionBanner(reg.name);
        this.regionId = reg.id;
        audio.setAmbience(reg.ambience);
      }
    } else {
      this.world.sky.setInterior(cell.ambient);
      this.world.sky.ambient.intensity += nightEye / 120;
      this.fog.color.setHex(lerpColor(cell.fog.color, 0x301030, dream * 0.5));
      this.fog.near = cell.fog.near; this.fog.far = cell.fog.far * (1 - dream * 0.3);
      this.renderer.setClearColor(this.fog.color);
    }
    this.camera.updateProjectionMatrix();
    this.pipeline.dream = dream;
    this.ui.setDream(dream, lucid);
  }

  updateLights() {
    const m = this.player.effectMag('light');
    this.playerLight.intensity = m > 0 ? 12 + m / 2 : 0;
    this.playerLight.distance = 10 + m * 0.6;
  }

  private pulse() {
    const strength = this.state.vars.pulse_strength ?? 0;
    audio.play('pulse', Math.min(1.5, 1 + strength * 0.1));
    this.player.shake = Math.min(3, 1 + strength * 0.35);
    this.rumble(0.6 + strength * 0.1, 0.1, 350);
    if (!this.currentCell.interior) this.ui.message('The Pulse rolls up through the ground. Somewhere below, the Sleeper\'s heart beats once.', 'dream');
    this.state.stats.daysSurvived++;
    this.quests.fire('pulse');
    this.ui.pulseFlash();
  }

  private checkTriggers() {
    const p = this.player;
    for (const t of TRIGGERS) {
      if (t.cell !== p.cellId) continue;
      const inside = Math.hypot(p.pos.x - t.pos[0], p.pos.z - t.pos[1]) < t.radius;
      if (inside && !this.insideTriggers.has(t.id)) { this.insideTriggers.add(t.id); this.quests.fire('enterArea', t.id); }
      else if (!inside) this.insideTriggers.delete(t.id);
    }
    if (!this.currentCell.interior) {
      for (const s of SETTLEMENTS) {
        if (!this.state.visited.includes(s.id) && Math.hypot(p.pos.x - s.center[0], p.pos.z - s.center[1]) < s.radius) {
          this.state.visited.push(s.id);
          this.ui.regionBanner(s.name, 'Discovered');
        }
      }
    }
  }

  // ───────────────────────── interaction ─────────────────────────
  lookDir() { return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion); }
  playerFacing(pt: THREE.Vector3) {
    const p = this.player;
    const dx = pt.x - p.pos.x, dz = pt.z - p.pos.z, l = Math.hypot(dx, dz) || 1;
    return (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / l;
  }

  private findTarget(): Interactable | null {
    const eye = this.camera.position, dir = this.lookDir();
    let best: Interactable | null = null, bestScore = -Infinity;
    const consider = (it: Interactable, maxD: number) => {
      const to = it.pos.clone().sub(eye);
      const d = to.length();
      if (d > maxD) return;
      const dot = to.normalize().dot(dir);
      const need = d < 1.2 ? 0.6 : 0.9;
      if (dot < need) return;
      const score = dot * 3 - d * 0.15;
      if (score > bestScore) { bestScore = score; best = it; }
    };
    for (const it of this.currentCell.interactables) if (!it.hidden) consider(it, it.kind === 'door' ? 3.6 : 3.0);
    for (const it of this.droppedInteractables) consider(it, 3);
    for (const a of this.actors.active) {
      if (a.phantom) continue;
      if (a.dead) {
        const c = this.state.corpses[a.id];
        if (!c) continue;
        consider({ kind: 'corpse', id: a.id, pos: a.pos.clone().setY(a.pos.y + 0.4), label: `${a.name} (dead)`, data: a }, 3);
      } else if (a.kind === 'npc' && !a.hostile) {
        consider({ kind: 'npc', id: a.id, pos: a.pos.clone().setY(a.pos.y + 1.4), label: a.name, data: a }, 3.5);
      }
    }
    return best;
  }

  activate(it: Interactable) {
    const p = this.player;
    switch (it.kind) {
      case 'door': {
        const d = it.data as DoorData;
        const hooked = this.quests.fire('activate', it.id);
        if (d.special === 'heartgate') {
          if ((this.state.vars.heartgate_state ?? 0) < 2) { if (!hooked) { this.ui.message('The Heart Gate will not open. Behind it, something vast breathes in, and does not breathe out.', 'dream'); audio.play('pulse', 0.4); } return; }
          audio.play('pulse', 0.8);
          const c = this.world.getCell(d.to); this.teleport(d.to, c.entry.pos, c.entry.yaw);
          return;
        }
        const unlocked = this.state.vars[`unlocked_${it.id}`] === 1 || (d.key && p.count(d.key) > 0);
        if (d.locked && !unlocked) { this.ui.message(d.key ? `Locked. It needs a key (${this.itemName(d.key)}).` : 'Locked.'); audio.play('ui'); return; }
        if (d.locked && d.key && unlocked && !this.state.vars[`unlocked_${it.id}`]) { this.state.vars[`unlocked_${it.id}`] = 1; this.ui.message(`You unlock the door with the ${this.itemName(d.key)}.`); }
        audio.play('door');
        if (d.to === 'exterior') this.teleport('exterior', d.pos!, d.yaw ?? 0);
        else { const c = this.world.getCell(d.to); this.teleport(d.to, c.entry.pos, c.entry.yaw); }
        return;
      }
      case 'container': {
        const def = it.data as ContainerDef;
        if (def.model === 'valve' || def.model === 'heart') { audio.play('pulse', 0.6); this.player.shake = 0.4; this.quests.fire('activate', def.id); return; }
        const cs = this.containerState(def);
        if (def.locked && !cs.unlocked) {
          if (def.key && p.count(def.key) > 0) { cs.unlocked = true; this.ui.message(`You unlock it with the ${this.itemName(def.key)}.`); }
          else { this.ui.message(def.key ? `Locked. (${this.itemName(def.key)})` : 'Locked.'); audio.play('ui'); return; }
        }
        audio.play('open');
        this.quests.fire('activate', def.id);
        this.ui.openContainer({ title: def.name, inv: cs.items, gold: cs.gold, owner: def.key && p.count(def.key) > 0 ? undefined : def.owner, setGold: (g) => { cs.gold = g; } });
        return;
      }
      case 'corpse': {
        const a = it.data as Actor;
        const c = this.state.corpses[a.id];
        if (!c) return;
        this.ui.openContainer({ title: a.name, inv: c.items, gold: c.gold, setGold: (g) => { c.gold = g; } });
        return;
      }
      case 'item': {
        const data = it.data as { item: string; count: number; owner?: string; placed?: boolean; dropped?: boolean };
        if (data.owner && !this.mayTake(data.owner)) {
          if (!this.ui.confirmTheft) { this.ui.message(`This belongs to ${this.ownerName(data.owner)}. Press ${this.input.keyName('interact')} again to steal it.`, 'crime'); this.ui.confirmTheft = it.id; return; }
          if (this.ui.confirmTheft !== it.id) { this.ui.confirmTheft = it.id; this.ui.message(`This belongs to ${this.ownerName(data.owner)}. Press ${this.input.keyName('interact')} again to steal it.`, 'crime'); return; }
          this.ui.confirmTheft = null;
          this.theft(data.owner, (itemDef(data.item, this.state)?.value ?? 1) * data.count);
        }
        p.addItem(data.item, data.count);
        if (data.placed) { this.state.picked.push(it.id); it.hidden = true; if (it.object) it.object.visible = false; }
        if (data.dropped) { this.state.dropped = this.state.dropped.filter((d) => d.id !== it.id); this.rebuildDropped(); }
        return;
      }
      case 'harvest': {
        const h = it.data as HarvestData;
        p.addItem(h.item, p.has('fullBasket') ? 2 : 1);
        p.exercise('alchemy', 0.15);
        this.state.harvested[it.id] = this.state.time;
        it.hidden = true;
        h.mesh.setMatrixAt(h.index, new THREE.Matrix4().makeScale(0, 0, 0));
        h.mesh.instanceMatrix.needsUpdate = true;
        return;
      }
      case 'bed': {
        const cellId = (it.data as { cell: string }).cell;
        const free = FREE_BEDS.includes(cellId) || this.state.vars[`rent_${cellId}`] === 1 || (cellId === 'int_fang_light' && this.quests.isDone('sq_fang_light'));
        if (!free) { this.ui.message('This bed is not yours. (Rent one from the keeper.)'); return; }
        this.state.lastBed = { cell: cellId, pos: [it.pos.x, it.pos.z + 1.2], yaw: 0 };
        this.ui.openRest(true);
        return;
      }
      case 'sign': this.ui.showSign(it.data as string[]); return;
      case 'npc': {
        const a = it.data as Actor;
        if (a.knockedOut > 0) { this.ui.message(`${a.name} is unconscious.`); return; }
        this.startDialogue(a);
        return;
      }
    }
  }

  startDialogue(a: Actor) {
    this.dialogueNpc = a;
    a.setState('talk');
    this.ui.openDialogue(a);
  }
  endDialogue() {
    if (this.dialogueNpc) this.dialogueNpc.setState('idle');
    this.dialogueNpc = null;
  }

  containerState(def: ContainerDef): ContainerState {
    let cs = this.state.containers[def.id];
    if (!cs) { cs = { items: def.items.map((e) => ({ ...e })), gold: def.gold ?? 0 }; this.state.containers[def.id] = cs; }
    return cs;
  }

  // ───────────────────────── crime ─────────────────────────
  mayTake(owner: string) {
    if (FACTION_BY_ID[owner]) return (this.state.player.factions[owner] ?? -1) >= 1;
    return !!this.state.npcs[owner]?.dead;
  }
  ownerName(owner: string) { return FACTION_BY_ID[owner]?.name ?? NPC_BY_ID[owner]?.name ?? owner; }

  /** Returns true if the theft was witnessed. */
  theft(owner: string, value: number): boolean {
    const p = this.player;
    const witnesses = this.actors.active.filter((a) => a.kind === 'npc' && !a.dead && !a.hostile && a.knockedOut <= 0 && a.pos.distanceTo(p.pos) < (this.currentCell.interior ? 18 : 14) * p.stealthFactor(a) && (this.currentCell.interior || a.hasLineTo(p)));
    if (!witnesses.length) { p.exercise('sneak', 1); return false; }
    this.state.bounty += Math.max(5, Math.round(value));
    audio.play('crime');
    this.ui.message(`You were seen stealing! Bounty: ${this.state.bounty}`, 'crime');
    const ownerActor = this.actors.all.get(owner);
    if (ownerActor) this.dialogue.changeDisposition(ownerActor, -20);
    for (const w of witnesses) this.dialogue.changeDisposition(w, -5);
    this.arrestCooldown = 1;
    return true;
  }

  onPlayerHitActor(a: Actor, _amount: number) {
    if (a.kind !== 'npc' || a.hostile) return;
    this.state.bounty += 40;
    this.ui.message(`Assault! Bounty: ${this.state.bounty}`, 'crime');
    audio.play('crime');
    this.dialogue.changeDisposition(a, -30);
    for (const g of this.actors.active) if (g.guard && !g.dead && g.pos.distanceTo(a.pos) < 30) g.provoke(this.player);
  }

  private checkGuards() {
    const p = this.player;
    for (const g of this.actors.active) {
      if (!g.guard || g.dead || g.knockedOut > 0) continue;
      const d = g.pos.distanceTo(p.pos);
      if (this.state.bounty >= 1000) { if (d < 30 && !g.hostile) g.provoke(p); continue; }
      if (g.hostile) continue;
      if (d < 7 && g.hasLineTo(p)) { this.arrestCooldown = 20; this.dialogueNpc = g; g.setState('talk'); this.ui.openArrest(g); return; }
      if (d < 25 && g.hasLineTo(p)) { g.wanderRadius = 0; g.home.copy(p.pos); g.setState('idle'); }
    }
  }

  payFine() {
    const st = this.state;
    if (st.player.gold < st.bounty) { this.ui.message('You cannot afford the fine.'); return false; }
    st.player.gold -= st.bounty; st.bounty = 0;
    this.ui.message('You pay your fine.');
    this.resetGuards();
    return true;
  }
  goToJail() {
    const st = this.state;
    const days = Math.max(1, Math.ceil(st.bounty / 150));
    st.time += days * 24;
    st.bounty = 0;
    const skills = Object.keys(st.player.skills) as (keyof typeof st.player.skills)[];
    for (let i = 0; i < days; i++) { const s = skills[Math.floor(Math.random() * skills.length)]; st.player.skills[s] = Math.max(5, st.player.skills[s] - 1); }
    this.resetGuards();
    this.teleport('int_warden_hall', [-4, 3], Math.PI);
    this.ui.message(`You serve ${days} day${days > 1 ? 's' : ''} in the Warden cells. Your skills grow rusty.`);
  }
  resistArrest(g: Actor) {
    for (const a of this.actors.active) if (a.guard) a.provoke(this.player);
    g.provoke(this.player);
  }
  private resetGuards() {
    for (const a of this.actors.all.values()) if (a.guard && !a.dead) { a.hostile = false; a.target = null; a.setState('idle'); if (a.npc) { a.home.set(a.npc.location.pos[0], a.pos.y, a.npc.location.pos[1]); a.wanderRadius = a.npc.wander ?? 0; } }
  }

  // ───────────────────────── deaths ─────────────────────────
  onActorDeath(a: Actor, killer: Combatant | null) {
    const st = this.state;
    const loot = a.rollLoot();
    if (a.tag && TAG_LOOT[a.tag]) for (const e of TAG_LOOT[a.tag]) invAdd(loot.items, e.item, e.count);
    if (a.tag) st.vars[`killed_tag_${a.tag}`] = 1;
    st.corpses[a.id] = { items: loot.items, gold: loot.gold, time: st.time, cell: a.cell, pos: [a.pos.x, a.pos.y, a.pos.z], name: a.name };
    if (a.kind === 'npc') {
      st.npcs[a.id] = { ...(st.npcs[a.id] ?? {}), dead: true };
      if (killer?.isPlayer && !a.hostile) { st.bounty += 1000; this.ui.message('Murder! The Wardens will hunt you.', 'crime'); }
      if (killer?.isPlayer && (a.npc?.faction === 'hollowkin' || !a.hostile)) run([{ type: 'ledger', text: `You ended ${a.name}.`, weight: a.hostile ? -1 : -3 }]);
    } else {
      st.killed[a.id] = st.time;
      const kind = a.creature!.id;
      st.bestiary[kind] = (st.bestiary[kind] ?? 0) + 1;
      if (st.bestiary[kind] === KNOWN_AFTER) this.ui.message(`You know the ${a.creature!.name} now: what it fears and what it shrugs off.`, 'skill');
    }
    if (killer?.isPlayer) st.stats.kills++;
    this.quests.fire('kill', a.creature?.id ?? a.id);
    if (a.tag) this.quests.fire('kill', a.tag);
    if (a.npc) this.quests.fire('kill', a.npc.id);
    for (const act of a.npc?.onDeath ?? a.creature?.onDeath ?? []) run([act]);
    if (this.ui.targetActor === a) this.ui.showTarget(null);
  }

  onPlayerDeath() {
    audio.play('death');
    this.ui.closeAll();
    this.input.unlock();
    this.ui.openDeath();
  }

  onDreamDeath() {
    if (this.player.dead) return;
    const st = this.state;
    const bed = st.lastBed ?? { cell: START.cell, pos: START.pos, yaw: START.yaw };
    const lost = Math.floor(st.player.gold * 0.1);
    st.player.gold -= lost;
    st.player.lucidity = 45;
    this.player.health = Math.max(this.player.health, this.player.maxHealth * 0.5);
    this.ui.closeAll();
    this.ui.fade(() => {
      this.enterCell(bed.cell, bed.pos, bed.yaw);
      st.time += 8;
      this.ui.message(`You come back to yourself in a familiar bed, hours later, with no memory of the walk. ${lost ? `${lost} coins are missing.` : ''}`, 'dream');
    }, 2.5);
    audio.play('whisper', 1);
  }

  // ───────────────────────── services ─────────────────────────
  canRest(): string | null {
    const p = this.player;
    if (this.actors.active.some((a) => !a.dead && a.hostile && a.kind === 'creature' && !a.phantom && a.pos.distanceTo(p.pos) < 40 && (a.target === p || a.pos.distanceTo(p.pos) < 18))) return 'You cannot rest with enemies nearby.';
    if (!p.onGround && !p.swimming) return 'You cannot rest in mid-air.';
    if (p.swimming) return 'You cannot rest in the water.';
    return null;
  }

  rest(hours: number, inBed: boolean) {
    const st = this.state, p = this.player;
    let slept = hours;
    // a chance of being woken by something in the wilds at night
    if (!inBed && !this.currentCell.interior && hours >= 2) {
      const hour = st.time % 24;
      const night = hour >= 20 || hour < 6;
      if (Math.random() < (night ? 0.35 : 0.12)) {
        slept = Math.max(1, Math.floor(hours * Math.random()));
        const reg = this.world.terrain.regionAt(p.pos.x, p.pos.z);
        const c = reg.spawns[Math.floor(Math.random() * reg.spawns.length)].creature;
        setTimeout(() => this.actors.spawnAt(c, p.cellId, p.pos.x + 8, p.pos.z + 6), 50);
        this.ui.message('You are woken by something moving nearby!', 'crime');
      }
    }
    for (let h = 0; h < slept; h++) {
      p.heal(p.attr('endurance') * 0.12 + 2);
      p.restoreMagicka(p.attr('intellect') * 0.15 * (p.attr('willpower') / 40));
      if (inBed) p.changeLucidity(12);
    }
    p.stamina = p.maxStamina;
    st.time += slept;
    if (slept >= 1) this.actors.recover(p.cellId);
    this.lastHour = Math.floor(st.time);
    // tick down timed effects
    for (const e of p.effects) if (e.remaining !== Infinity) e.remaining -= slept * 3600 / TIME_SCALE;
    this.actors.applySchedules();
    this.actors.respawnCheck(this.currentCell);
    this.applyStateToCell(this.currentCell);
    this.quests.fire('rest');
    if (p.levelReady()) this.ui.openLevelUp();
  }

  travel(tpId: string, price: number) {
    const tp = TRAVEL_POINTS.find((t) => t.id === tpId);
    if (!tp) return;
    if (this.state.player.gold < price) { this.ui.message('You cannot afford the fare.'); return; }
    this.state.player.gold -= price;
    const d = Math.hypot(tp.pos[0] - this.player.pos.x, tp.pos[1] - this.player.pos.z);
    this.state.time += Math.max(1, d / 150);
    this.ui.closeAll();
    this.ui.fade(() => { this.enterCell(tp.cell, tp.pos, tp.yaw); this.ui.message(`The moth sets you down at ${tp.name}, dusting you with pale scales.`); }, 1.8);
  }

  trainingPrice(skill: number) { return Math.round(10 + skill * skill * 0.12); }

  train(a: Actor, skill: Parameters<Player['skill']>[0]) {
    const ps = this.state.player;
    const price = this.dialogue.buyPrice(a, this.trainingPrice(ps.skills[skill]));
    const cap = 25 + a.level * 5;
    if (ps.skills[skill] >= cap) { this.ui.message(`${a.name} cannot teach you any more ${skill}.`); return false; }
    if (ps.trainedThisLevel >= 5) { this.ui.message('You must level up before training further.'); return false; }
    if (ps.gold < price) { this.ui.message('You cannot afford the lesson.'); return false; }
    ps.gold -= price;
    ps.trainedThisLevel++;
    run([{ type: 'skill', skill, amount: 1 }]);
    this.state.time += 2;
    return true;
  }

  healPrice(a: Actor) { return this.dialogue.buyPrice(a, 8 + Math.round((this.player.maxHealth - this.player.health) * 0.6 + (100 - this.state.player.lucidity) * 0.4)); }
  heal(a: Actor) {
    const price = this.healPrice(a);
    if (this.state.player.gold < price) { this.ui.message('You cannot afford the healing.'); return; }
    this.state.player.gold -= price;
    this.player.health = this.player.maxHealth;
    this.state.player.lucidity = 100;
    this.player.effects = this.player.effects.filter((e) => e.remaining === Infinity || !['poison', 'fireDamage', 'frostDamage', 'shockDamage', 'damageStamina', 'burden'].includes(e.effect));
    audio.play('cast', 0.6, 1.3);
    this.ui.message(`${a.name} lays hands on you. The pain and the dream recede.`);
  }

  merchantGold(a: Actor) {
    const day = Math.floor(this.state.time / 24);
    let mg = this.state.merchantGold[a.id];
    if (!mg || mg.day !== day) { mg = { gold: a.npc?.barter?.gold ?? 100, day }; this.state.merchantGold[a.id] = mg; }
    return mg;
  }

  /** Move items between two inventories. */
  transfer(from: InvEntry[], to: InvEntry[], item: string, count: number) {
    const n = invRemove(from, item, count);
    invAdd(to, item, n);
    return n;
  }
}

