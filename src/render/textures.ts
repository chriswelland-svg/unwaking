/** Tileable detail textures, generated once at startup so the game still ships without asset files. */
import * as THREE from 'three';
import { mulberry32 } from '../engine/math';

const SIZE = 256;

/** Tileable value-noise fbm. fx/fy are lattice cells across the tile (integers). */
function layer(seed: number, fx: number, fy: number, octaves: number): Float32Array {
  const out = new Float32Array(SIZE * SIZE);
  let amp = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    const nx = fx << o, ny = fy << o;
    const rnd = mulberry32(seed + o * 101);
    const lat = new Float32Array(nx * ny);
    for (let i = 0; i < lat.length; i++) lat[i] = rnd();
    for (let y = 0; y < SIZE; y++) {
      const v = (y / SIZE) * ny, j = Math.floor(v), tv = v - j, sv = tv * tv * (3 - 2 * tv);
      const j0 = (j % ny) * nx, j1 = ((j + 1) % ny) * nx;
      for (let x = 0; x < SIZE; x++) {
        const u = (x / SIZE) * nx, i = Math.floor(u), tu = u - i, su = tu * tu * (3 - 2 * tu);
        const i0 = i % nx, i1 = (i + 1) % nx;
        const a = lat[j0 + i0] + (lat[j0 + i1] - lat[j0 + i0]) * su;
        const b = lat[j1 + i0] + (lat[j1 + i1] - lat[j1 + i0]) * su;
        out[y * SIZE + x] += amp * (a + (b - a) * sv);
      }
    }
    norm += amp; amp *= 0.5;
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < out.length; i++) { out[i] /= norm; lo = Math.min(lo, out[i]); hi = Math.max(hi, out[i]); }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}

/** Distance to the nearest Voronoi edge: cracks, pebbles, scales. */
function cells(seed: number, n: number): Float32Array {
  const rnd = mulberry32(seed);
  const pts = Array.from({ length: n * n }, () => [rnd(), rnd()]);
  const out = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = (x / SIZE) * n, v = (y / SIZE) * n, i = Math.floor(u), j = Math.floor(v);
    let d1 = 9, d2 = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const p = pts[((j + b + n) % n) * n + ((i + a + n) % n)];
      const d = Math.hypot(i + a + p[0] - u, j + b + p[1] - v);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    out[y * SIZE + x] = Math.min(1, (d2 - d1) * 1.6);
  }
  return out;
}

/** R: broad fbm. G: fine fbm. B: fibres running along V. A: cell edges. */
export function noiseTexture(): THREE.DataTexture {
  const r = layer(11, 4, 4, 5), g = layer(23, 24, 24, 3), b = layer(37, 40, 3, 2), a = cells(51, 9);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    data[i * 4] = r[i] * 255; data[i * 4 + 1] = g[i] * 255; data[i * 4 + 2] = b[i] * 255; data[i * 4 + 3] = a[i] * 255;
  }
  const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
