import * as THREE from 'three';
import { Noise2D, clamp, distToSegment, lerp, lerpColor, smoothstep } from '../engine/math';
import { CRATER, ISLAND_RADIUS, REGIONS, ROADS, SEA_LEVEL, SETTLEMENTS, WORLD_SIZE } from '../data/world';
import type { RegionDef } from '../data/types';

const GRID = 256;                       // quads per side
const CELL = WORLD_SIZE / GRID;         // metres per quad
const HALF = WORLD_SIZE / 2;
/** Ground-cover colour and density by region. */
const GRASS: Record<string, [number, number]> = { shore: [0x8c9a5c, 1], salt: [0xc89a88, 0.05], weald: [0x5a7f86, 0.85], ribs: [0x9c9a72, 0.4], heart: [0x6a2c2c, 0.35] };
const REGION_REACH: Record<string, number> = { heart: 0.62 };

/**
 * Procedural heightfield for the island. All gameplay queries (ground height, region, water) go
 * through this class so collision matches the rendered mesh exactly.
 */
export class Terrain {
  private n = new Noise2D(9071);
  private n2 = new Noise2D(311);
  heights = new Float32Array((GRID + 1) * (GRID + 1));
  colors = new Float32Array((GRID + 1) * (GRID + 1) * 3);
  /** Grass colour (rgb) and density (a) per grid point. */
  cover = new Uint8Array((GRID + 1) * (GRID + 1) * 4);
  /** Geometry only; the world gives it a material once the soil textures exist. */
  mesh!: THREE.Mesh;
  private settlementHeights = new Map<string, number>();

  constructor() {
    for (const s of SETTLEMENTS) this.settlementHeights.set(s.id, s.height ?? this.baseHeight(s.center[0], s.center[1]));
    this.build();
  }

  // ───────── analytic height ─────────
  regionWeights(x: number, z: number): number[] {
    const wx = x + 55 * this.n.noise(x * 0.004, z * 0.004);
    const wz = z + 55 * this.n.noise(x * 0.004 + 100, z * 0.004 + 100);
    const d = REGIONS.map((r) => Math.hypot(wx - r.center[0], wz - r.center[1]) / (REGION_REACH[r.id] ?? 1));
    const dmin = Math.min(...d);
    const w = d.map((di) => Math.exp(-(di - dmin) / 32));
    const sum = w.reduce((a, b) => a + b, 0);
    return w.map((v) => v / sum);
  }

  regionAt(x: number, z: number): RegionDef {
    const w = this.regionWeights(x, z);
    let best = 0;
    for (let i = 1; i < w.length; i++) if (w[i] > w[best]) best = i;
    return REGIONS[best];
  }

  private regionHeight(r: RegionDef, x: number, z: number) {
    const f = 0.006 * r.roughness;
    switch (r.id) {
      case 'ribs': return r.baseHeight + r.heightAmp * (this.n.ridged(x * 0.0045, z * 0.0045, 4) * 1.5 - 0.35) + 4 * this.n2.noise(x * 0.03, z * 0.03);
      case 'salt': return r.baseHeight + r.heightAmp * this.n.fbm(x * f, z * f, 3) + 0.6 * this.n2.noise(x * 0.08, z * 0.08);
      default: return r.baseHeight + r.heightAmp * this.n.fbm(x * f, z * f, 4) + 1.2 * this.n2.noise(x * 0.05, z * 0.05);
    }
  }

  islandMask(x: number, z: number) {
    const r = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    const R = ISLAND_RADIUS * (1 + 0.07 * this.n.noise(Math.cos(a) * 1.6, Math.sin(a) * 1.6) + 0.03 * this.n2.noise(Math.cos(a) * 5, Math.sin(a) * 5));
    return 1 - smoothstep(0.84, 1.0, r / R);
  }

  /** Height before settlement flattening. */
  baseHeight(x: number, z: number) {
    const w = this.regionWeights(x, z);
    let h = 0;
    for (let i = 0; i < REGIONS.length; i++) if (w[i] > 0.001) h += w[i] * this.regionHeight(REGIONS[i], x, z);
    // crater
    const cr = Math.hypot(x - CRATER.center[0], z - CRATER.center[1]);
    if (cr < CRATER.radius * 1.6) {
      const t = cr / CRATER.radius;
      if (t < 1) h -= CRATER.depth * (1 - t * t);
      h += 7 * Math.exp(-(((cr - CRATER.radius) / 22) ** 2));
    }
    const m = this.islandMask(x, z);
    return lerp(-14, h, m);
  }

  heightFn(x: number, z: number) {
    let h = this.baseHeight(x, z);
    for (const s of SETTLEMENTS) {
      const d = Math.hypot(x - s.center[0], z - s.center[1]);
      if (d < s.radius + 30) {
        const t = smoothstep(s.radius + 30, s.radius * 0.8, d);
        h = lerp(h, this.settlementHeights.get(s.id)!, t);
      }
    }
    // roads: gently smooth toward a local average
    const rd = this.roadDistance(x, z);
    if (rd < 6) {
      const avg = (this.baseHeight(x + 6, z) + this.baseHeight(x - 6, z) + this.baseHeight(x, z + 6) + this.baseHeight(x, z - 6)) / 4;
      if (avg > 1) h = lerp(h, Math.max(h, avg), 0.5 * (1 - rd / 6));
    }
    return h;
  }

  roadDistance(x: number, z: number) {
    let best = Infinity;
    for (const road of ROADS) {
      for (let i = 0; i < road.length - 1; i++) {
        const [ax, az] = road[i], [bx, bz] = road[i + 1];
        if (x < Math.min(ax, bx) - 12 || x > Math.max(ax, bx) + 12 || z < Math.min(az, bz) - 12 || z > Math.max(az, bz) + 12) continue;
        best = Math.min(best, distToSegment(x, z, ax, az, bx, bz));
      }
    }
    return best;
  }

  // ───────── mesh ─────────
  private build() {
    const N = GRID + 1;
    const pos = new Float32Array(N * N * 3);
    const col = this.colors;
    const c = new THREE.Color();
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = -HALF + i * CELL, z = -HALF + j * CELL;
        const h = this.heightFn(x, z);
        const k = j * N + i;
        this.heights[k] = h;
        pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
      }
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        const x = pos[k * 3], z = pos[k * 3 + 2], h = pos[k * 3 + 1];
        c.setHex(this.groundColor(x, z, h, i, j));
        col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      }
    }
    const idx: number[] = [];
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const a = j * N + i, b = j * N + i + 1, cc = (j + 1) * N + i, d = (j + 1) * N + i + 1;
        // v00=a, v10=b, v01=cc, v11=d  → (v00,v01,v11) & (v00,v11,v10)
        idx.push(a, cc, d, a, d, b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    this.mesh = new THREE.Mesh(geo);
    this.buildCover(geo.attributes.normal as THREE.BufferAttribute);
    this.mesh.name = 'terrain';
  }

  private buildCover(normals: THREE.BufferAttribute) {
    const N = GRID + 1, c = new THREE.Color();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = -HALF + i * CELL, z = -HALF + j * CELL, h = this.heights[k];
      let density = 0;
      c.setRGB(0, 0, 0);
      if (h > 0.8) {
        const w = this.regionWeights(x, z), g = new THREE.Color();
        REGIONS.forEach((r, n) => { const [col, d] = GRASS[r.id] ?? [0x7a8a58, 0.5]; density += d * w[n]; g.setHex(col); c.r += g.r * w[n]; c.g += g.g * w[n]; c.b += g.b * w[n]; });
        density *= smoothstep(0.72, 0.9, normals.getY(k)) * smoothstep(1.4, 3.2, h) * smoothstep(1.4, 3.6, this.roadDistance(x, z));
        for (const s of SETTLEMENTS) density *= 0.35 + 0.65 * smoothstep(s.radius * 0.35, s.radius * 0.95, Math.hypot(x - s.center[0], z - s.center[1]));
      }
      // square-root encoding keeps the dark tints smooth in 8 bits
      this.cover[k * 4] = Math.sqrt(c.r) * 255; this.cover[k * 4 + 1] = Math.sqrt(c.g) * 255; this.cover[k * 4 + 2] = Math.sqrt(c.b) * 255; this.cover[k * 4 + 3] = clamp(density, 0, 1) * 255;
    }
  }

  coverTexture() {
    const t = new THREE.DataTexture(this.cover, GRID + 1, GRID + 1, THREE.RGBAFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  }

  /** Road strength at one texel per metre: much finer than the 4 m mesh. */
  splatTexture() {
    const S = 1024, data = new Uint8Array(S * S);
    const m = WORLD_SIZE / S;
    for (const road of ROADS) for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i], [bx, bz] = road[i + 1], pad = 6;
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - pad + HALF) / m)), x1 = Math.min(S - 1, Math.ceil((Math.max(ax, bx) + pad + HALF) / m));
      const z0 = Math.max(0, Math.floor((Math.min(az, bz) - pad + HALF) / m)), z1 = Math.min(S - 1, Math.ceil((Math.max(az, bz) + pad + HALF) / m));
      for (let pz = z0; pz <= z1; pz++) for (let px = x0; px <= x1; px++) {
        const x = (px + 0.5) * m - HALF, z = (pz + 0.5) * m - HALF;
        const wob = 0.9 * this.n2.noise(x * 0.09, z * 0.09);
        const v = 255 * (1 - smoothstep(1.0, 3.6, distToSegment(x, z, ax, az, bx, bz) + wob));
        const k = pz * S + px;
        if (v > data[k]) data[k] = v;
      }
    }
    const t = new THREE.DataTexture(data, S, S, THREE.RedFormat);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  }

  private groundColor(x: number, z: number, h: number, i: number, j: number): number {
    const w = this.regionWeights(x, z);
    let color = 0;
    let first = true;
    let acc = [0, 0, 0];
    for (let r = 0; r < REGIONS.length; r++) {
      if (w[r] < 0.01) continue;
      const reg = REGIONS[r];
      const t = clamp((h - reg.baseHeight + reg.heightAmp * 0.6) / (reg.heightAmp * 1.6 + 1), 0, 1);
      const cc = t < 0.5 ? lerpColor(reg.colors[0], reg.colors[1], t * 2) : lerpColor(reg.colors[1], reg.colors[2], (t - 0.5) * 2);
      acc[0] += ((cc >> 16) & 255) * w[r]; acc[1] += ((cc >> 8) & 255) * w[r]; acc[2] += (cc & 255) * w[r];
      first = false;
    }
    if (!first) color = (Math.round(acc[0]) << 16) | (Math.round(acc[1]) << 8) | Math.round(acc[2]);
    // slope → rock
    const N = GRID + 1;
    const hx = (i < GRID ? this.heights[j * N + i + 1] : h) - (i > 0 ? this.heights[j * N + i - 1] : h);
    const hz = (j < GRID ? this.heights[(j + 1) * N + i] : h) - (j > 0 ? this.heights[(j - 1) * N + i] : h);
    const slope = Math.hypot(hx, hz) / (2 * CELL);
    if (slope > 0.55) color = lerpColor(color, 0x6a6460, clamp((slope - 0.55) * 2, 0, 0.8));
    // beach / seabed
    if (h < 2.2) color = lerpColor(color, 0xcdbb94, clamp((2.2 - h) / 2.2, 0, 1));
    if (h < -1) color = lerpColor(0xcdbb94, 0x4a5a5a, clamp((-1 - h) / 8, 0, 1));
    // roads
    const rd = this.roadDistance(x, z);
    if (rd < 3.5 && h > 0.5) color = lerpColor(color, 0x8a7458, 0.75 * (1 - rd / 3.5));
    // settlements: trodden ground
    for (const s of SETTLEMENTS) {
      const d = Math.hypot(x - s.center[0], z - s.center[1]);
      if (d < s.radius) color = lerpColor(color, 0x7a6a50, 0.25 * (1 - d / s.radius));
    }
    // noise speckle
    const sp = this.n2.noise(x * 0.35, z * 0.35) * 0.08;
    return lerpColor(color, sp > 0 ? 0xffffff : 0x000000, Math.abs(sp));
  }

  /** Ground height matching the rendered triangles. */
  heightAt(x: number, z: number): number {
    const fx = (x + HALF) / CELL, fz = (z + HALF) / CELL;
    if (fx < 0 || fz < 0 || fx >= GRID || fz >= GRID) return -14;
    const i = Math.floor(fx), j = Math.floor(fz);
    const tx = fx - i, tz = fz - j;
    const N = GRID + 1;
    const h00 = this.heights[j * N + i], h10 = this.heights[j * N + i + 1];
    const h01 = this.heights[(j + 1) * N + i], h11 = this.heights[(j + 1) * N + i + 1];
    if (tz > tx) return h00 + (h11 - h01) * tx + (h01 - h00) * tz;
    return h00 + (h10 - h00) * tx + (h11 - h10) * tz;
  }

  normalAt(x: number, z: number, out = new THREE.Vector3()) {
    const e = 0.5;
    return out.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e)).normalize();
  }

  isWater(x: number, z: number) { return this.heightAt(x, z) < SEA_LEVEL - 0.3; }

  settlementHeight(id: string) { return this.settlementHeights.get(id) ?? 0; }

  /** Render a top-down map image (used by the map screen). */
  renderMap(size = 1024): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const N = GRID + 1, cell = WORLD_SIZE / GRID;
    const height = (px: number, py: number) => {
      const x = clamp((px / size) * GRID, 0, GRID - 0.001), z = clamp((py / size) * GRID, 0, GRID - 0.001);
      const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, k = j * N + i;
      return lerp(lerp(this.heights[k], this.heights[k + 1], u), lerp(this.heights[k + N], this.heights[k + N + 1], u), v);
    };
    const paper = [231, 215, 176], ink = [52, 34, 20];
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const h = height(px, py) - SEA_LEVEL, e = height(px + 1.5, py) - SEA_LEVEL, s = height(px, py + 1.5) - SEA_LEVEL;
        const grain = 0.97 + 0.05 * Math.random();
        let r = paper[0], g = paper[1], b = paper[2], line = 0;
        if (h > 0) {
          // a thin wash of the region's own colour
          const i = Math.min(GRID, Math.round((px / size) * GRID)), j = Math.min(GRID, Math.round((py / size) * GRID)), k = (j * N + i) * 3;
          const cr = Math.sqrt(this.colors[k]) * 255, cg = Math.sqrt(this.colors[k + 1]) * 255, cb = Math.sqrt(this.colors[k + 2]) * 255;
          r = lerp(r, (r * cr) / 200, 0.55); g = lerp(g, (g * cg) / 200, 0.55); b = lerp(b, (b * cb) / 200, 0.55);
          // slopes falling away from the light are hatched, more densely where they are steep
          const slope = ((h - e) + (h - s)) / cell / 1.5 * (size / GRID);
          const stripe = Math.abs((((px + py) / 5) % 1) - 0.5) * 2;
          if (slope > 0.12 && stripe > 1 - clamp(slope * 0.9, 0, 0.6)) line = 0.55;
        } else {
          const dep = clamp(-h / 14, 0, 1);
          r = lerp(196, 214, dep); g = lerp(198, 203, dep); b = lerp(176, 168, dep);
          // engraved ripples hugging the shore
          for (const d of [-1.2, -3, -5.5]) if ((h - d) * (e - d) < 0 || (h - d) * (s - d) < 0) line = 0.38;
        }
        if (h * e < 0 || h * s < 0) line = 1;
        const o = (py * size + px) * 4;
        img.data[o] = lerp(r, ink[0], line) * grain; img.data[o + 1] = lerp(g, ink[1], line) * grain; img.data[o + 2] = lerp(b, ink[2], line) * grain; img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }
}

export const TERRAIN_GRID = { GRID, CELL, HALF };
