/**
 * World = the exterior island cell plus lazily-built interior cells. Cells own their static geometry,
 * collision, interactables (doors, containers, items, harvestables, beds, signs) and creature spawns.
 */
import * as THREE from 'three';
import { Rng, hashString } from '../engine/math';
import { CollisionWorld } from './Collision';
import { Terrain } from './Terrain';
import { Sky } from './Sky';
import type { SurfaceName } from '../render/materials';
import { Weather } from './Weather';
import { GrassField, heightTexture, seaMesh, terrainMaterial } from './Ground';
import {
  GRASS_TINT, VC_BASIC, VC_MAT, buildingModel, containerModel, dockMesh, furnitureModel, itemPickupMesh, merge, part, M, propGeometry, ribGeometry, continuous, gradient, tube, boulderGeo, roomShell, signpost, solid,
} from './Models';
import {
  BUILDINGS, CONTAINERS, DOCKS, INTERIORS, PLACED_ITEMS, REGIONS, RIBCAGE, SETTLEMENTS, SIGNPOSTS, SPAWN_POINTS, WORLD_SIZE,
} from '../data/world';
import type { ContainerDef, DungeonGenDef, InteriorDef, PropKind, SpawnPoint } from '../data/types';

const DUNGEON_PALETTE: Record<DungeonGenDef['theme'], { wall: number; floor: number; ceil: number }> = {
  crypt: { wall: 0x6a6258, floor: 0x3a3634, ceil: 0x2a2624 },
  salt: { wall: 0xc88a88, floor: 0x8a4a48, ceil: 0x6a3a3a },
  cave: { wall: 0x4a4440, floor: 0x3a3a30, ceil: 0x2a2620 },
  heart: { wall: 0x7a2830, floor: 0x4a1018, ceil: 0x3a0c14 },
};
import { ITEM_BY_ID } from '../data/items';

export type InteractKind = 'door' | 'container' | 'item' | 'harvest' | 'bed' | 'sign' | 'npc' | 'corpse';

export interface DoorData { to: string; pos?: [number, number]; yaw?: number; locked?: number; key?: string; label: string; special?: string }

export interface Interactable {
  kind: InteractKind;
  id: string;
  pos: THREE.Vector3;
  label: string;
  object?: THREE.Object3D;
  data?: unknown;
  hidden?: boolean;
}

export interface HarvestData { item: string; mesh: THREE.InstancedMesh; index: number; matrix: THREE.Matrix4 }

export class Cell {
  root = new THREE.Group();
  collision = new CollisionWorld();
  interactables: Interactable[] = [];
  entry = { pos: [0, 0] as [number, number], yaw: 0 };
  fog = { color: 0x000000, near: 6, far: 50 };
  ambient = 0x202020;
  ambience: 'interior' | 'crypt' = 'interior';
  dreamrot = 0;
  spawns: SpawnPoint[] = [];
  pulsers: THREE.Object3D[] = [];  // objects that throb with the heartbeat (valves)
  groundFn: (x: number, z: number) => number = () => 0;
  def?: InteriorDef;
  constructor(public id: string, public name: string, public interior: boolean) { this.root.name = `cell:${id}`; }

  groundHeight(x: number, z: number, feet = Infinity): number {
    const g = this.groundFn(x, z);
    const p = this.collision.platformHeight(x, z, feet);
    return p !== null && p > g ? p : g;
  }
}

/** Authored light colours are very saturated; mix in white so surfaces keep their own colour. */
const firelight = (hex: number) => new THREE.Color(hex).lerp(new THREE.Color(1, 0.86, 0.7), 0.5);

const TILE = 128; // metres per scatter tile

const HARVEST_ITEM: Partial<Record<PropKind, string>> = {
  glowcap: 'ing_glowcap', saltbloom: 'ing_saltbloom', bloodmoss: 'ing_bloodmoss', 'pale-reed': 'ing_pale_reed', kelp: 'ing_kelp',
};
const HARVEST_NAME: Record<string, string> = { ing_glowcap: 'Glowcap', ing_saltbloom: 'Saltbloom', ing_bloodmoss: 'Bloodmoss', ing_pale_reed: 'Pale Reed', ing_kelp: 'Strand Kelp' };

export class World {
  terrain: Terrain;
  sky = new Sky();
  water: THREE.Mesh;
  grass: GrassField;
  exterior: Cell;
  private cells = new Map<string, Cell>();
  weather: Weather;
  private doorOutside = new Map<string, { pos: [number, number]; yaw: number }>();
  campfires: THREE.Object3D[] = [];
  private scatter: THREE.InstancedMesh[] = [];

  constructor() {
    this.terrain = new Terrain();
    const height = heightTexture(this.terrain);
    this.weather = new Weather(height);
    this.terrain.mesh.material = terrainMaterial(this.terrain.splatTexture());
    this.terrain.mesh.receiveShadow = true;
    this.water = seaMesh(height);
    this.grass = new GrassField(height, this.terrain.coverTexture());
    this.exterior = this.buildExterior();
    this.cells.set('exterior', this.exterior);
  }

  getCell(id: string): Cell {
    let c = this.cells.get(id);
    if (!c) {
      const def = INTERIORS.find((i) => i.id === id);
      if (!def) throw new Error(`Unknown cell ${id}`);
      c = def.dungeon ? this.buildDungeon(def) : this.buildInterior(def);
      this.cells.set(id, c);
    }
    return c;
  }

  cellName(id: string) { return id === 'exterior' ? 'Vhal' : INTERIORS.find((i) => i.id === id)?.name ?? id; }

  outsideOf(interiorId: string) { return this.doorOutside.get(interiorId); }

  // ─────────────────────────── exterior ───────────────────────────
  private buildExterior(): Cell {
    const cell = new Cell('exterior', 'Vhal', false);
    const t = this.terrain;
    cell.groundFn = (x, z) => t.heightAt(x, z);
    cell.root.add(t.mesh);
    cell.root.add(this.water, this.grass.mesh);
    const rng = new Rng(4242);

    // buildings
    for (const b of BUILDINGS) {
      const settlement = SETTLEMENTS.reduce((best, s) => (Math.hypot(s.center[0] - b.pos[0], s.center[1] - b.pos[1]) < Math.hypot(best.center[0] - b.pos[0], best.center[1] - b.pos[1]) ? s : best));
      const yaw = b.yaw ?? Math.atan2(settlement.center[0] - b.pos[0], settlement.center[1] - b.pos[1]);
      const [w, d] = b.size;
      const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]].map(([lx, lz]) => t.heightAt(b.pos[0] + lx * Math.cos(yaw) + lz * Math.sin(yaw), b.pos[1] - lx * Math.sin(yaw) + lz * Math.cos(yaw)));
      const gy = Math.min(...corners, t.heightAt(b.pos[0], b.pos[1])) - 0.1;
      const hasDoor = !!(b.interior || b.door);
      const model = buildingModel(b.style, b.size, b.color, hasDoor && b.style !== 'roost');
      model.group.position.set(b.pos[0], gy, b.pos[1]);
      model.group.rotation.y = yaw;
      // skirt below to hide gaps on slopes
      const skirt = solid(merge([part(new THREE.BoxGeometry(w * 0.98, 6, d * 0.98), 0x5a5048, M(0, -3, 0))]), VC_MAT);
      if (!['tent', 'roost', 'crystal', 'stump', 'cave'].includes(b.style)) model.group.add(skirt);
      cell.root.add(model.group);
      const colW = b.style === 'tent' ? Math.max(w, d) * 0.85 : b.style === 'roost' ? 1 : w;
      const colD = b.style === 'tent' ? Math.max(w, d) * 0.85 : b.style === 'roost' ? 1 : d;
      cell.collision.addBox(b.pos[0], b.pos[1], colW, colD, yaw);
      if (b.style === 'roost') for (const sx of [-1, 1]) for (const sz of [-1, 1]) cell.collision.addCircle(b.pos[0] + (sx * w * 0.4) * Math.cos(yaw) + (sz * d * 0.4) * Math.sin(yaw), b.pos[1] - (sx * w * 0.4) * Math.sin(yaw) + (sz * d * 0.4) * Math.cos(yaw), 0.3);
      if (model.doorLocal) {
        const dl = model.doorLocal;
        const dx = b.pos[0] + dl.x * Math.cos(yaw) + dl.z * Math.sin(yaw);
        const dz = b.pos[1] - dl.x * Math.sin(yaw) + dl.z * Math.cos(yaw);
        const outsideYaw = yaw + Math.PI;
        if (b.interior) {
          this.doorOutside.set(b.interior, { pos: [dx, dz], yaw: outsideYaw });
          const idef = INTERIORS.find((i) => i.id === b.interior)!;
          const gate = b.id === 'b_heart_gate';
          cell.interactables.push({
            kind: 'door', id: `door_${b.id}`, pos: new THREE.Vector3(dx, t.heightAt(dx, dz) + 1.2, dz), label: gate ? 'The Heart Gate' : idef.name,
            data: { to: b.interior, locked: b.door?.locked, key: b.door?.key, label: gate ? 'The Heart Gate' : idef.name, special: gate ? 'heartgate' : undefined } as DoorData,
          });
        } else if (b.door) {
          const special = b.id === 'b_heart_gate' ? 'heartgate' : undefined;
          cell.interactables.push({
            kind: 'door', id: `door_${b.id}`, pos: new THREE.Vector3(dx, t.heightAt(dx, dz) + 1.2, dz), label: special ? 'The Heart Gate' : 'Door',
            data: { to: '', locked: b.door.locked ?? 100, key: b.door.key, label: special ? 'The Heart Gate' : 'Door', special } as DoorData,
          });
        }
      }
      if (b.id === 'b_fang') {
        const glow = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 11, 5) }));
        glow.position.set(b.pos[0], gy + b.size[2] + 2.2, b.pos[1]);
        const light = new THREE.PointLight(0xffe0a0, 120, 110, 1.2);
        light.position.copy(glow.position);
        cell.root.add(glow, light);
        glow.name = 'fanglight';
      }
    }

    // ribcage over Ribhold
    for (const [z, R, broken, tilt] of RIBCAGE.arches) {
      const arc = Math.PI * (1 - broken);
      const base = Math.min(t.heightAt(RIBCAGE.x + R, z), t.heightAt(RIBCAGE.x - R, z)) - 3;
      const g = solid(ribGeometry(R, 2.7, arc, Math.abs(Math.round(z))));
      g.position.set(RIBCAGE.x, base, z);
      g.rotation.x = tilt;
      cell.root.add(g);
      cell.collision.addCircle(RIBCAGE.x + R, z, 2.6);
      if (broken === 0) cell.collision.addCircle(RIBCAGE.x - R, z, 2.6);
    }
    // spine along the west side of the ribcage
    const vert = propGeometry('vertebra');
    for (let i = 0; i < 7; i++) {
      const z = -250 - i * 26, x = -64 - Math.sin(i * 0.7) * 4;
      const m = solid(vert.geo, VC_MAT);
      m.position.set(x, t.heightAt(x, z) - 1.5, z);
      m.rotation.y = i * 0.3;
      m.scale.setScalar(1.6);
      cell.root.add(m);
      cell.collision.addCircle(x, z, 5);
    }

    // docks
    for (const d of DOCKS) {
      const len = d.z1 - d.z0;
      const m = dockMesh(len, d.width, d.y);
      m.position.set(d.x, 0, (d.z0 + d.z1) / 2);
      cell.root.add(m);
      cell.collision.addPlatform(d.x, (d.z0 + d.z1) / 2, d.width, len, 0, d.y + 0.06);
    }

    // wreck of the Grey Mercy
    const wreck = solid(propGeometry('wreck').geo, VC_MAT);
    wreck.position.set(128, t.heightAt(128, 414) - 0.5, 414);
    wreck.rotation.y = 0.9;
    cell.root.add(wreck);
    cell.collision.addBox(128, 414, 4, 13, 0.9);

    // campfires
    for (const [x, z] of [[20, 342], [-300, 32], [370, -110], [300, 64]] as [number, number][]) {
      const y = t.heightAt(x, z);
      const fire = new THREE.Group();
      const logs = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return part(new THREE.CylinderGeometry(0.07, 0.085, 1.0, 9), 0x3a281c, M(Math.sin(a) * 0.24, 0.24, Math.cos(a) * 0.24, 0, a, 0).multiply(M(0, 0, 0, -0.95)), 0.008, i, 'wood'); });
      fire.add(solid(merge([...logs,
        ...Array.from({ length: 11 }, (_, i) => part(boulderGeo(0.19, 2, i), 0x77716a, M(Math.cos(i * 0.571) * 0.78, 0.06, Math.sin(i * 0.571) * 0.78, 0, i, 0), 0, 1, 'rock')),
        ...Array.from({ length: 14 }, (_, i) => part(boulderGeo(0.06, 1, i), 0xff5418, M(Math.sin(i * 2.4) * 0.09 * Math.sqrt(i), 0.05, Math.cos(i * 2.4) * 0.09 * Math.sqrt(i)), 0, 1, 'glow')),
      ])));
      const tongues = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2, k = i ? 0.55 + 0.35 * ((i * 7) % 5) / 5 : 1, d = i ? 0.2 : 0; return gradient(part(tube([[Math.sin(a) * d, 0.1, Math.cos(a) * d], [Math.sin(a + 0.8) * d * 1.2, 0.5 * k, Math.cos(a + 0.8) * d * 1.2], [Math.sin(a) * d * 0.4, 1.25 * k, Math.cos(a) * d * 0.4]], (t) => 0.17 * k * Math.sin(Math.min(1, 0.3 + t * 0.98) * Math.PI) + 0.003, 9, 9), 0xffffff), 0.1, 1.2 * k, 0xffb040, 0xe03c08); });
      const flame = solid(merge(tongues), VC_BASIC);
      flame.name = 'flame';
      fire.add(flame);
      const light = new THREE.PointLight(0xff8030, 30, 22, 1.2);
      light.position.y = 1.2;
      fire.add(light);
      fire.position.set(x, y, z);
      cell.root.add(fire);
      cell.collision.addCircle(x, z, 0.8);
      this.campfires.push(fire);
    }

    // props
    this.scatterProps(cell, rng);

    // signposts
    for (const s of SIGNPOSTS) {
      const m = signpost();
      const y = t.heightAt(s.pos[0], s.pos[1]);
      m.position.set(s.pos[0], y, s.pos[1]);
      m.rotation.y = hashString(s.lines[0]) % 6;
      cell.root.add(m);
      cell.collision.addCircle(s.pos[0], s.pos[1], 0.25);
      cell.interactables.push({ kind: 'sign', id: `sign_${s.pos[0]}_${s.pos[1]}`, pos: new THREE.Vector3(s.pos[0], y + 1.6, s.pos[1]), label: 'Signpost', data: s.lines });
    }

    this.addContainersAndItems(cell);

    // spawns: fixed + regional
    cell.spawns.push(...SPAWN_POINTS.filter((s) => s.cell === 'exterior'));
    const srng = new Rng(777);
    for (const r of REGIONS) {
      let placed = 0, tries = 0;
      while (placed < r.spawnCount && tries++ < 4000) {
        const x = srng.range(-WORLD_SIZE * 0.45, WORLD_SIZE * 0.45), z = srng.range(-WORLD_SIZE * 0.45, WORLD_SIZE * 0.45);
        if (t.regionAt(x, z).id !== r.id) continue;
        if (t.heightAt(x, z) < 1) continue;
        if (SETTLEMENTS.some((s) => Math.hypot(x - s.center[0], z - s.center[1]) < s.radius + 28)) continue;
        cell.spawns.push({ id: `rs_${r.id}_${placed}`, creature: srng.weighted(r.spawns).creature, cell: 'exterior', pos: [x, z], respawn: true });
        placed++;
      }
    }
    return cell;
  }

  private scatterProps(cell: Cell, rng: Rng) {
    const t = this.terrain;
    // estimate region areas by sampling
    const counts: Record<string, number> = {};
    const S = 3000;
    for (let i = 0; i < S; i++) {
      const x = rng.range(-WORLD_SIZE / 2, WORLD_SIZE / 2), z = rng.range(-WORLD_SIZE / 2, WORLD_SIZE / 2);
      if (t.heightAt(x, z) < 0.3) continue;
      const r = t.regionAt(x, z).id;
      counts[r] = (counts[r] ?? 0) + 1;
    }
    const cellArea = (WORLD_SIZE * WORLD_SIZE) / S;
    type Inst = { x: number; y: number; z: number; yaw: number; s: number; region: string };
    const byKind = new Map<PropKind, Inst[]>();
    for (const r of REGIONS) {
      const area = (counts[r.id] ?? 0) * cellArea;
      for (const p of r.props) {
        const n = Math.round((p.density * area) / 10000);
        const list = byKind.get(p.kind) ?? [];
        byKind.set(p.kind, list);
        let placed = 0, tries = 0;
        const big = ['mushroomTree', 'boulder', 'vertebra', 'ribArch', 'saltCrystal', 'pine', 'deadTree'].includes(p.kind);
        while (placed < n && tries++ < n * 30) {
          const x = rng.range(-WORLD_SIZE * 0.47, WORLD_SIZE * 0.47), z = rng.range(-WORLD_SIZE * 0.47, WORLD_SIZE * 0.47);
          if (t.regionAt(x, z).id !== r.id) continue;
          const y = t.heightAt(x, z);
          if (p.kind === 'kelp') { if (y < -0.4 || y > 1.6) continue; }
          else if (y < (p.kind === 'pale-reed' ? 0.3 : 1.2)) continue;
          const nearTown = SETTLEMENTS.some((s) => Math.hypot(x - s.center[0], z - s.center[1]) < s.radius + (big ? 12 : -10));
          if (nearTown) continue;
          if (big && t.roadDistance(x, z) < 6) continue;
          if (p.kind === 'ribArch' && Math.hypot(x, z + 330) < 90) continue;
          list.push({ x, y, z, yaw: rng.range(0, Math.PI * 2), s: rng.range(0.75, 1.3), region: r.id });
          placed++;
        }
      }
    }
    const tmp = new THREE.Object3D();
    const col = new THREE.Color();
    for (const [kind, list] of byKind) {
      if (!list.length) continue;
      const harvestItem = HARVEST_ITEM[kind];
      const looks = harvestItem ? 1 : 3;
      const models = Array.from({ length: looks }, (_, l) => propGeometry(kind, 0, l));
      const big = models[0].height > 3;
      // one instanced mesh per look and map tile, so whole tiles can be skipped when off screen
      const tiles = new Map<string, number[]>();
      list.forEach((p, i) => { const k = `${i % looks},${Math.floor(p.x / TILE)},${Math.floor(p.z / TILE)}`; const t = tiles.get(k); if (t) t.push(i); else tiles.set(k, [i]); });
      const harvests: Interactable[] = [];
      for (const [k, ids] of tiles) {
        const model = models[Number(k.split(',')[0])];
        const mesh = new THREE.InstancedMesh(model.geo, model.basic ? VC_BASIC : VC_MAT, ids.length);
        mesh.receiveShadow = true;
        mesh.castShadow = kind !== 'grass' && kind !== 'kelp' && kind !== 'glowcap';
        ids.forEach((i, n) => {
          const p = list[i];
          tmp.position.set(p.x, p.y - (kind === 'boulder' ? 0.6 : 0), p.z);
          tmp.rotation.set(0, p.yaw, 0);
          tmp.scale.setScalar(p.s);
          tmp.updateMatrix();
          mesh.setMatrixAt(n, tmp.matrix);
          if (kind === 'grass') mesh.setColorAt(n, col.setHex(GRASS_TINT[p.region] ?? 0xb0ad70).multiplyScalar(0.8 + Math.random() * 0.4));
          else if (!harvestItem) mesh.setColorAt(n, col.setScalar(0.82 + Math.random() * 0.3));
          if (model.collide > 0) {
            if (kind === 'ribArch') cell.collision.addCircle(p.x, p.z, model.collide * p.s);
            else cell.collision.addCircle(p.x, p.z, model.collide * p.s, p.y - 1, p.y + model.height * p.s);
          }
          if (harvestItem) {
            harvests[i] = {
              kind: 'harvest', id: `h_${kind}_${i}`, pos: new THREE.Vector3(p.x, p.y + 0.3, p.z), label: HARVEST_NAME[harvestItem] ?? kind,
              data: { item: harvestItem, mesh, index: n, matrix: tmp.matrix.clone() } as HarvestData,
            };
          }
        });
        mesh.computeBoundingSphere();
        mesh.name = `props:${kind}`;
        mesh.userData.range = big ? 0 : kind === 'rock' ? 220 : 110; // metres past which small dressing is skipped
        this.scatter.push(mesh);
        cell.root.add(mesh);
      }
      cell.interactables.push(...harvests);
    }
  }

  setQuality(grass: number, shadow: number) {
    this.grass.setDensity(grass);
    this.weather.setDensity(grass);
    const s = this.sky.sun.shadow;
    if (s.mapSize.x !== shadow) { s.mapSize.set(shadow, shadow); s.map?.dispose(); s.map = null; }
  }

  /** Per-frame dressing: grass follows the camera, distant small props are skipped. */
  updateView(cam: THREE.Vector3) {
    this.grass.update(cam);
    for (const m of this.scatter) {
      const range = m.userData.range as number;
      if (range) { const s = m.boundingSphere!; m.visible = Math.hypot(s.center.x - cam.x, s.center.z - cam.z) - s.radius < range; }
    }
  }

  private addContainersAndItems(cell: Cell) {
    const groundY = (x: number, z: number) => cell.groundFn(x, z);
    for (const c of CONTAINERS.filter((c) => c.cell === cell.id)) this.addContainer(cell, c, groundY(c.pos[0], c.pos[1]));
    for (const p of PLACED_ITEMS.filter((p) => p.cell === cell.id)) {
      const def = ITEM_BY_ID[p.item];
      if (!def) continue;
      const mesh = itemPickupMesh(def.type, def.color);
      const y = groundY(p.pos[0], p.pos[1]) + (p.y ?? 0);
      mesh.position.set(p.pos[0], y, p.pos[1]);
      mesh.rotation.y = hashString(p.id) % 6;
      cell.root.add(mesh);
      cell.interactables.push({ kind: 'item', id: p.id, pos: new THREE.Vector3(p.pos[0], y + 0.15, p.pos[1]), label: def.name + ((p.count ?? 1) > 1 ? ` (${p.count})` : ''), object: mesh, data: { item: p.item, count: p.count ?? 1, owner: p.owner, placed: true } });
    }
  }

  private addContainer(cell: Cell, c: ContainerDef, y: number): THREE.Object3D | null {
    let obj: THREE.Object3D | null = null;
    if (c.model !== 'none') {
      obj = containerModel(c.model);
      if (obj) {
        obj.position.set(c.pos[0], y, c.pos[1]);
        obj.rotation.y = c.yaw ?? 0;
        cell.root.add(obj);
        if (c.model !== 'corpse' && c.model !== 'sack' && c.model !== 'valve' && c.model !== 'heart') cell.collision.addCircle(c.pos[0], c.pos[1], 0.45);
      }
    }
    const front = c.model === 'heart' ? 2.6 : 0; // too big to reach its centre: it is touched on the side facing the room
    cell.interactables.push({ kind: 'container', id: c.id, pos: new THREE.Vector3(c.pos[0], y + (c.model === 'valve' ? 1.6 : c.model === 'heart' ? 2.0 : 0.6), c.pos[1] + front), label: c.name, object: obj ?? undefined, data: c });
    return obj;
  }

  // ─────────────────────────── interiors ───────────────────────────
  private buildInterior(def: InteriorDef): Cell {
    const cell = new Cell(def.id, def.name, true);
    cell.def = def;
    const [w, d] = def.size;
    const h = def.height;
    const doorX = def.exit.pos[0];
    cell.root.add(roomShell(def.style, w, d, h, doorX));
    cell.groundFn = () => 0;
    cell.ambient = def.ambient;
    cell.fog = { color: 0x080808, near: 8, far: 45 };
    cell.dreamrot = def.dreamrot ?? 0;
    cell.ambience = def.style === 'crypt' || def.style === 'cave' ? 'crypt' : 'interior';
    // walls
    cell.collision.addBox(0, -d / 2 - 0.5, w + 2, 1, 0);
    cell.collision.addBox(0, d / 2 + 0.5, w + 2, 1, 0);
    cell.collision.addBox(-w / 2 - 0.5, 0, 1, d + 2, 0);
    cell.collision.addBox(w / 2 + 0.5, 0, 1, d + 2, 0);
    for (const f of def.furniture) {
      const fm = furnitureModel(f.kind);
      fm.mesh.position.set(f.pos[0], 0, f.pos[1]);
      fm.mesh.rotation.y = f.yaw ?? 0;
      cell.root.add(fm.mesh);
      if (fm.size) cell.collision.addBox(f.pos[0], f.pos[1], fm.size[0], fm.size[1], f.yaw ?? 0, -1, f.kind === 'rug' ? -1 : 3);
      if (f.kind === 'bed') cell.interactables.push({ kind: 'bed', id: `bed_${def.id}_${f.pos[0]}_${f.pos[1]}`, pos: new THREE.Vector3(f.pos[0], 0.6, f.pos[1]), label: 'Bed', data: { cell: def.id } });
      if (fm.light && !def.lights.some((l) => Math.hypot(l.pos[0] - f.pos[0], l.pos[1] - f.pos[1]) < 2.5)) {
        const pl = new THREE.PointLight(firelight(fm.light), 9, 9, 1.2); pl.position.set(f.pos[0], 1.3, f.pos[1]); cell.root.add(pl);
      }
    }
    for (const l of def.lights) {
      const pl = new THREE.PointLight(firelight(l.color), (l.intensity ?? 1.6) * 9, Math.max(w, d) * 1.8, 1.1);
      const off = Math.hypot(l.pos[0], l.pos[1]) || 1, pull = Math.min(0.95, off) / off; // stand clear of the hearth or wall it belongs to
      pl.position.set(l.pos[0] * (1 - pull), Math.min(h * 0.62, 2.4), l.pos[1] * (1 - pull));
      if (l === def.lights[0]) { pl.castShadow = true; pl.shadow.mapSize.set(512, 512); pl.shadow.bias = -0.004; pl.shadow.normalBias = 0.03; pl.shadow.radius = 3; pl.shadow.camera.near = 0.15; }
      cell.root.add(pl);
    }
    const out = this.doorOutside.get(def.id);
    cell.interactables.push({
      kind: 'door', id: `exit_${def.id}`, pos: new THREE.Vector3(doorX, 1.2, d / 2 - 0.2), label: 'Vhal (outside)',
      data: { to: 'exterior', pos: out?.pos ?? [0, 0], yaw: out?.yaw ?? 0, label: 'Vhal (outside)' } as DoorData,
    });
    cell.entry = { pos: [def.exit.pos[0], def.exit.pos[1]], yaw: def.exit.yaw };
    this.addContainersAndItems(cell);
    cell.spawns.push(...SPAWN_POINTS.filter((s) => s.cell === def.id));
    return cell;
  }

  // ─────────────────────────── procedural dungeon ───────────────────────────
  private buildDungeon(def: InteriorDef): Cell {
    const g = def.dungeon!;
    const cell = new Cell(def.id, def.name, true);
    cell.def = def;
    cell.groundFn = () => 0;
    cell.ambient = def.ambient;
    cell.fog = { color: 0x050406, near: 4, far: 34 };
    cell.dreamrot = def.dreamrot ?? 0;
    cell.ambience = 'crypt';
    const rng = new Rng(g.seed);
    type Rect = { x: number; z: number; w: number; d: number };
    const rooms: Rect[] = [{ x: 0, z: 0, w: 10, d: 10 }];
    const corridors: Rect[] = [];
    const overlaps = (a: Rect, b: Rect, m = 2) => Math.abs(a.x - b.x) * 2 < a.w + b.w + m * 2 && Math.abs(a.z - b.z) * 2 < a.d + b.d + m * 2;
    const dirs: [number, number][] = [[0, -1], [0, -1], [1, 0], [-1, 0]];
    for (let i = 1; i < g.rooms; i++) {
      for (let tries = 0; tries < 60; tries++) {
        const base = rooms[Math.max(0, rooms.length - 1 - rng.int(0, Math.min(2, rooms.length - 1)))];
        const [dx, dz] = rng.pick(dirs);
        const w = rng.int(4, 7) * 2, d = rng.int(4, 7) * 2, L = rng.int(3, 6) * 2;
        const nx = base.x + dx * (base.w / 2 + L + w / 2), nz = base.z + dz * (base.d / 2 + L + d / 2);
        const nr = { x: nx, z: nz, w, d };
        if (rooms.some((r) => overlaps(r, nr))) continue;
        // corridor
        const cx = dx !== 0 ? base.x + dx * (base.w / 2 + L / 2) : base.x;
        const cz = dz !== 0 ? base.z + dz * (base.d / 2 + L / 2) : base.z;
        const cr = dx !== 0 ? { x: cx, z: cz, w: L + 1, d: 3 } : { x: cx, z: cz, w: 3, d: L + 1 };
        rooms.push(nr); corridors.push(cr);
        break;
      }
    }
    // rasterize on a 1m grid
    const occ = new Set<string>();
    const key = (x: number, z: number) => `${x},${z}`;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const r of [...rooms, ...corridors]) {
      const x0 = Math.round(r.x - r.w / 2), x1 = Math.round(r.x + r.w / 2), z0 = Math.round(r.z - r.d / 2), z1 = Math.round(r.z + r.d / 2);
      for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) occ.add(key(x, z));
      minX = Math.min(minX, x0); maxX = Math.max(maxX, x1); minZ = Math.min(minZ, z0); maxZ = Math.max(maxZ, z1);
    }
    const H = def.height;
    const parts: THREE.BufferGeometry[] = [];
    const pal = DUNGEON_PALETTE[g.theme];
    const wallCol = pal.wall, floorCol = pal.floor, ceilCol = pal.ceil;
    const wallJitter = g.theme === 'crypt' ? 0.0 : g.theme === 'heart' ? 0.26 : 0.22;
    const surf: SurfaceName = g.theme === 'crypt' ? 'masonry' : g.theme === 'heart' ? 'flesh' : g.theme === 'salt' ? 'crystal' : 'rock';
    const rough = g.theme !== 'crypt', rows = rough ? 5 : 1, lap = rough ? 0.5 : 0, /* rough walls overlap so their ragged edges leave no gaps */ seg = (len: number) => (rough ? Math.max(1, Math.round(len * 1.4)) : 1);
    // floor & ceiling per occupied cell (merged), walls along boundary edges
    for (const k of occ) {
      const [x, z] = k.split(',').map(Number);
      const shadeF = rough ? 0 : (Math.abs(x * 7 + z * 13) % 3) * 0.012;
      parts.push(part(new THREE.BoxGeometry(1, 0.2, 1), new THREE.Color(floorCol).offsetHSL(0, 0, shadeF).getHex(), M(x + 0.5, -0.1, z + 0.5), 0, 1, surf === 'crystal' ? 'rock' : surf));
      parts.push(part(new THREE.BoxGeometry(1, 0.2, 1), ceilCol, M(x + 0.5, H + 0.1, z + 0.5), 0, 1, surf === 'masonry' || surf === 'crystal' ? 'rock' : surf));
    }
    // horizontal runs (walls facing ±z)
    for (let z = minZ - 1; z <= maxZ; z++) {
      for (const side of [-1, 1]) {
        let run = NaN;
        for (let x = minX - 1; x <= maxX + 1; x++) {
          const edge = occ.has(key(x, z)) && !occ.has(key(x, z + side));
          if (edge && Number.isNaN(run)) run = x;
          if (!edge && !Number.isNaN(run)) {
            const len = x - run, wz = side > 0 ? z + 1 : z;
            parts.push(part(new THREE.BoxGeometry(len + lap, H + lap, 0.5, seg(len), rows, 1), wallCol, M(run + len / 2, H / 2, wz + side * 0.25), wallJitter, run * 31 + z, surf));
            cell.collision.addBox(run + len / 2, wz + side * 0.25, len, 0.5, 0);
            run = NaN;
          }
        }
      }
    }
    for (let x = minX - 1; x <= maxX; x++) {
      for (const side of [-1, 1]) {
        let run = NaN;
        for (let z = minZ - 1; z <= maxZ + 1; z++) {
          const edge = occ.has(key(x, z)) && !occ.has(key(x + side, z));
          if (edge && Number.isNaN(run)) run = z;
          if (!edge && !Number.isNaN(run)) {
            const len = z - run, wx = side > 0 ? x + 1 : x;
            parts.push(part(new THREE.BoxGeometry(0.5, H + lap, len + lap, 1, rows, seg(len)), wallCol, M(wx + side * 0.25, H / 2, run + len / 2), wallJitter, run * 17 + x, surf));
            cell.collision.addBox(wx + side * 0.25, run + len / 2, 0.5, len, 0);
            run = NaN;
          }
        }
      }
    }
    cell.root.add(solid(continuous(merge(parts))));

    // entry & exit (south wall of the first room)
    const r0 = rooms[0];
    cell.entry = { pos: [r0.x, r0.z + r0.d / 2 - 2], yaw: 0 };
    const out = this.doorOutside.get(def.id);
    const door = solid(merge([part(new THREE.BoxGeometry(1.6, 2.4, 0.14), 0x5a4430, M(0, 1.2, 0), 0, 1, 'planks'), ...[0.5, 1.9].map((y) => part(new THREE.BoxGeometry(1.5, 0.1, 0.18), 0x3c3a38, M(0, y, 0), 0, 1, 'metal')), part(tube([[-1, -0.2, 0], [-1.05, 1.5, 0], [0, 2.75, 0], [1.05, 1.5, 0], [1, -0.2, 0]], () => 0.19, 24, 10), 0xc8bea2, undefined, 0.01, 1, 'bone')]), VC_MAT);
    door.position.set(r0.x, 0, r0.z + r0.d / 2 - 0.15);
    cell.root.add(door);
    cell.interactables.push({ kind: 'door', id: `exit_${def.id}`, pos: new THREE.Vector3(r0.x, 1.2, r0.z + r0.d / 2 - 0.4), label: 'Vhal (outside)', data: { to: 'exterior', pos: out?.pos ?? [0, 0], yaw: out?.yaw ?? 0, label: 'Vhal (outside)' } as DoorData });

    // boss room = farthest from start
    let bossIdx = 1, best = -1;
    rooms.forEach((r, i) => { const dd = Math.hypot(r.x - r0.x, r.z - r0.z); if (i > 0 && dd > best) { best = dd; bossIdx = i; } });

    // dressing, lights, loot, creatures
    let cIdx = 0;
    const furnish = (kind: Parameters<typeof furnitureModel>[0], x: number, z: number, yaw = 0, collide = true) => {
      const fm = furnitureModel(kind);
      fm.mesh.position.set(x, 0, z); fm.mesh.rotation.y = yaw;
      cell.root.add(fm.mesh);
      if (collide && fm.size) cell.collision.addBox(x, z, fm.size[0], fm.size[1], yaw);
    };
    const creatureRooms = rooms.map((_, i) => i).filter((i) => i !== 0 && i !== bossIdx);
    const theme = g.theme;
    const prop = (kind: PropKind, x: number, z: number, s = 1, collide = 0) => {
      const pm = propGeometry(kind, Math.floor(rng.range(0, 5)));
      const m = solid(pm.geo, pm.basic ? VC_BASIC : VC_MAT);
      m.position.set(x, 0, z); m.rotation.y = rng.range(0, 6); m.scale.setScalar(s);
      cell.root.add(m);
      if (collide > 0) cell.collision.addCircle(x, z, collide * s);
    };
    const lightCols = theme === 'salt' ? [0xff6070, 0xffb0a0, 0xff8090] : theme === 'cave' ? [0x60ffc0, 0x9070ff, 0x80ffa0] : theme === 'heart' ? [0xff4060, 0xff8090, 0xc040ff] : [0xff9040, 0x9070ff, 0xffb060];
    rooms.forEach((r, i) => {
      const light = new THREE.PointLight(firelight(i === bossIdx ? (g.valve ? 0xffc0a0 : 0xff4030) : rng.pick(lightCols)), i === bossIdx ? (g.valve ? 14 : 26) : 16, Math.max(r.w, r.d) * 1.6, 1.1);
      light.position.set(r.x, H - 1, r.z);
      cell.root.add(light);
      const rx = () => r.x + rng.range(-r.w / 2 + 1, r.w / 2 - 1), rz = () => r.z + rng.range(-r.d / 2 + 1, r.d / 2 - 1);
      if (theme === 'crypt') {
        furnish('brazier', r.x + r.w / 2 - 1.2, r.z - r.d / 2 + 1.2);
        if (r.w >= 10 && r.d >= 10) for (const sx of [-1, 1]) for (const sz of [-1, 1]) furnish('pillar', r.x + sx * r.w * 0.28, r.z + sz * r.d * 0.28);
        for (let b = 0; b < rng.int(1, 3); b++) furnish('bones', rx(), rz(), rng.range(0, 6), false);
        if (i !== 0 && rng.chance(0.5)) furnish('sarcophagus', r.x - r.w / 2 + 1.2, r.z, 0);
      } else if (theme === 'salt') {
        for (let k = 0; k < rng.int(2, 4); k++) prop('saltCrystal', r.x + (rng.chance(0.5) ? -1 : 1) * (r.w / 2 - 1.2), rz(), rng.range(0.6, 1.1), 0.8);
        for (let k = 0; k < rng.int(1, 3); k++) prop('saltbloom', rx(), rz(), 1.5);
        if (rng.chance(0.6)) furnish('bones', rx(), rz(), rng.range(0, 6), false);
      } else if (theme === 'heart') {
        const veins: THREE.BufferGeometry[] = [];
        for (let k = 0; k < rng.int(4, 7); k++) {
          const ax = rx(), az = rz(), len = rng.range(3, 7), ang = rng.range(0, Math.PI);
          veins.push(part(new THREE.CylinderGeometry(0.12, 0.22, len, 12, 14), rng.pick([0x9a1a30, 0x6a0a20, 0xb03050]), M(ax, 0.08, az, 0, ang, Math.PI / 2), 0.03, k, 'flesh'));
        }
        for (let k = 0; k < rng.int(2, 4); k++) {
          const side = rng.chance(0.5) ? -1 : 1;
          veins.push(part(new THREE.CylinderGeometry(0.15, 0.25, H, 12, 12), 0x8a1028, M(r.x + side * (r.w / 2 - 0.35), H / 2, rz(), rng.range(-0.3, 0.3), 0, 0), 0.035, 40 + k, 'flesh'));
        }
        cell.root.add(solid(merge(veins), VC_MAT));
        for (let k = 0; k < rng.int(1, 3); k++) {
          const growth = new THREE.Mesh(new THREE.IcosahedronGeometry(rng.range(0.3, 0.6), 3), new THREE.MeshBasicMaterial({ color: rng.pick([0xff3060, 0xff6080, 0xc040ff]) }));
          growth.position.set(rx(), rng.range(0.3, H - 1), r.x > 0 ? r.z - r.d / 2 + 0.6 : r.z + r.d / 2 - 0.6);
          cell.root.add(growth); cell.pulsers.push(growth);
        }
        if (rng.chance(0.5)) furnish('bones', rx(), rz(), rng.range(0, 6), false);
      } else {
        for (let k = 0; k < rng.int(3, 6); k++) prop('mushroomSmall', rx(), rz(), rng.range(1, 2.2));
        for (let k = 0; k < rng.int(1, 3); k++) prop('glowcap', rx(), rz(), 1.6);
        for (let k = 0; k < rng.int(1, 2); k++) prop('rock', r.x + (rng.chance(0.5) ? -1 : 1) * (r.w / 2 - 1), rz(), rng.range(0.8, 1.4), 0.7);
      }
      if (i !== 0 && i !== bossIdx && rng.chance(0.7)) {
        const items: { item: string; count: number }[] = [];
        for (let k = 0; k < rng.int(1, 3); k++) items.push({ item: rng.weighted(g.loot).item, count: 1 });
        const model = theme === 'cave' || theme === 'heart' ? 'sack' : 'urn';
        const name = theme === 'heart' ? 'Pilgrim\'s Bundle' : theme === 'cave' ? 'Rotting Pack' : theme === 'salt' ? 'Salt-Crusted Urn' : 'Funerary Urn';
        const cdef: ContainerDef = { id: `${def.id}_c${cIdx++}`, name, cell: def.id, pos: [r.x + rng.range(-r.w / 3, r.w / 3), r.z - r.d / 2 + 0.8], model, items, gold: rng.int(0, 25) };
        this.addContainer(cell, cdef, 0);
      }
    });
    // boss chest, valve & boss
    const br = rooms[bossIdx];
    if (g.bossLoot) {
      const cx = g.valve ? br.x + br.w / 2 - 1.6 : br.x;
      const cdef: ContainerDef = { id: `${def.id}_boss_chest`, name: 'Reliquary', cell: def.id, pos: [cx, br.z - br.d / 2 + 1.0], model: 'chest', items: g.bossLoot.map((item) => ({ item, count: 1 })), gold: 80 };
      this.addContainer(cell, cdef, 0);
      if (!g.valve) furnish('altar', br.x, br.z - br.d / 2 + 2.4);
    }
    if (g.heartCore) {
      const hdef: ContainerDef = { id: g.heartCore, name: 'The Heart of the Sleeper', cell: def.id, pos: [br.x, br.z - br.d / 2 + 4], model: 'heart', items: [] };
      const obj = this.addContainer(cell, hdef, 0);
      if (obj) { cell.pulsers.push(obj); cell.collision.addCircle(br.x, br.z - br.d / 2 + 4, 3.2); }
    }
    if (g.valve) {
      const vdef: ContainerDef = { id: g.valve, name: 'Heart-Valve', cell: def.id, pos: [br.x, br.z - br.d / 2 + 2.8], model: 'valve', items: [] };
      const obj = this.addContainer(cell, vdef, 0);
      if (obj) { cell.pulsers.push(obj); cell.collision.addCircle(br.x, br.z - br.d / 2 + 2.8, 1.5); }
    }
    if (g.boss) cell.spawns.push({ id: `${def.id}_boss`, creature: g.boss.creature, cell: def.id, pos: [br.x, br.z + 1], tag: g.boss.tag });
    for (let k = 0; k < g.creatureCount && creatureRooms.length; k++) {
      const r = rooms[creatureRooms[k % creatureRooms.length]];
      cell.spawns.push({ id: `${def.id}_s${k}`, creature: rng.weighted(g.creatures).creature, cell: def.id, pos: [r.x + rng.range(-r.w / 3, r.w / 3), r.z + rng.range(-r.d / 3, r.d / 3)], respawn: true });
    }
    this.addContainersAndItems(cell);
    return cell;
  }
}
