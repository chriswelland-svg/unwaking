/**
 * Procedural low-poly models. Every mesh in the game is generated here from primitives with
 * vertex colours, so the art style is consistent and there are no asset files to manage.
 * Swap any builder for a GLTF loader later without touching gameplay code.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Appearance, BuildingStyle, CreatureModel, FurnitureKind, PropKind, WeaponModel } from '../data/types';
import { Rng, hashString } from '../engine/math';

// ───────────────────────── helpers ─────────────────────────
export const VC_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const VC_MAT_DS = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
export const VC_BASIC = new THREE.MeshBasicMaterial({ vertexColors: true });

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

/** Colour a primitive and bake a transform, ready for merging. */
export function part(geo: THREE.BufferGeometry, color: number, m?: THREE.Matrix4, jitter = 0, seed = 1): THREE.BufferGeometry {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (g === geo) g = geo.clone();
  g.deleteAttribute('uv');
  if (jitter > 0) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const h = hashString(`${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)},${seed}`);
      const r = new Rng(h);
      pos.setXYZ(i, x + r.range(-jitter, jitter), y + r.range(-jitter, jitter), z + r.range(-jitter, jitter));
    }
  }
  if (m) g.applyMatrix4(m);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.computeVertexNormals();
  return g;
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false)!;
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function meshOf(parts: THREE.BufferGeometry[], mat: THREE.Material = VC_MAT) {
  const m = new THREE.Mesh(merge(parts), mat);
  return m;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 7) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r: number, h: number, seg = 7) => new THREE.ConeGeometry(r, h, seg);
const sph = (r: number, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h);
const ico = (r: number, d = 0) => new THREE.IcosahedronGeometry(r, d);

function shade(c: number, f: number) {
  const col = new THREE.Color(c); col.multiplyScalar(f); return col.getHex();
}

// ───────────────────────── props (instanced) ─────────────────────────
export interface PropModel { geo: THREE.BufferGeometry; basic?: boolean; radius: number; height: number; collide: number }

export function propGeometry(kind: PropKind, variant = 0): PropModel {
  const r = new Rng(hashString(kind) + variant * 7919);
  switch (kind) {
    case 'mushroomTree': {
      const h = r.range(7, 11), capR = r.range(3.5, 5.5);
      const capCol = r.pick([0x8a5ab0, 0x5aa0a0, 0xb06aa0, 0x6a7ad0]);
      return {
        geo: merge([
          part(cyl(0.6, 0.95, h, 7), 0xd8d0c0, M(0, h / 2, 0, r.range(-0.08, 0.08), 0, r.range(-0.08, 0.08))),
          part(new THREE.SphereGeometry(capR, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.42), capCol, M(0, h - 0.6, 0, 0, 0, 0, 1, 0.75, 1), 0.25, variant),
          part(new THREE.CylinderGeometry(capR * 0.92, capR * 0.3, 0.8, 9), shade(capCol, 0.5), M(0, h - 0.9, 0)),
          part(ico(0.4), 0xf0ffff, M(capR * 0.5, h + 0.9, 0.3)),
          part(ico(0.3), 0xf0ffff, M(-capR * 0.4, h + 0.7, -capR * 0.3)),
        ]), radius: capR, height: h + 1, collide: 0.9,
      };
    }
    case 'mushroomSmall': {
      const h = r.range(0.6, 1.6);
      const capCol = r.pick([0xc070c0, 0x60c0b0, 0xe0a0d0, 0x9080e0]);
      return { geo: merge([part(cyl(0.12, 0.16, h, 5), 0xe0d8c8, M(0, h / 2, 0)), part(new THREE.SphereGeometry(h * 0.55, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), capCol, M(0, h, 0))]), radius: h * 0.6, height: h * 1.4, collide: 0 };
    }
    case 'deadTree': {
      const h = r.range(4, 7);
      const parts = [part(cyl(0.15, 0.35, h, 5), 0x5a4a40, M(0, h / 2, 0), 0.05, variant)];
      for (let i = 0; i < 3; i++) {
        const y = h * r.range(0.45, 0.85), a = r.range(0, Math.PI * 2), len = r.range(1.2, 2.4);
        parts.push(part(cyl(0.05, 0.12, len, 4), 0x5a4a40, M(Math.cos(a) * len * 0.35, y + len * 0.3, Math.sin(a) * len * 0.35, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9)));
      }
      return { geo: merge(parts), radius: 1.5, height: h, collide: 0.35 };
    }
    case 'pine': {
      const h = r.range(5, 9);
      const col = r.pick([0x2e4a44, 0x34503e, 0x3a4a50]);
      return {
        geo: merge([
          part(cyl(0.15, 0.3, h * 0.4, 5), 0x4a3a30, M(0, h * 0.2, 0)),
          part(cone(h * 0.28, h * 0.45, 6), col, M(0, h * 0.45, 0), 0.15, variant),
          part(cone(h * 0.22, h * 0.4, 6), shade(col, 1.1), M(0, h * 0.68, 0), 0.12, variant + 1),
          part(cone(h * 0.14, h * 0.3, 6), shade(col, 1.2), M(0, h * 0.88, 0)),
        ]), radius: h * 0.28, height: h, collide: 0.35,
      };
    }
    case 'shrub': return { geo: merge([part(ico(0.8, 0), r.pick([0x5a6a40, 0x6a7a48, 0x4a5a3a]), M(0, 0.4, 0, 0, 0, 0, 1.3, 0.7, 1.1), 0.2, variant)]), radius: 1, height: 0.9, collide: 0 };
    case 'rock': {
      const s = r.range(0.5, 1.4);
      return { geo: merge([part(new THREE.DodecahedronGeometry(s, 0), r.pick([0x7a7670, 0x6a6660, 0x858078]), M(0, s * 0.3, 0, r.range(0, 3), r.range(0, 3), 0, 1, 0.6, 1.1), s * 0.25, variant)]), radius: s, height: s, collide: s > 1 ? s * 0.8 : 0 };
    }
    case 'boulder': {
      const s = r.range(2, 4);
      return { geo: merge([part(new THREE.DodecahedronGeometry(s, 1), r.pick([0x8a8680, 0x7a7670, 0x969088]), M(0, s * 0.45, 0, r.range(0, 3), r.range(0, 3), 0, 1.2, 0.75, 1), s * 0.18, variant)]), radius: s * 1.2, height: s * 1.4, collide: s * 0.95 };
    }
    case 'saltCrystal': {
      const parts: THREE.BufferGeometry[] = [];
      const n = r.int(3, 6);
      for (let i = 0; i < n; i++) {
        const h = r.range(1.2, 4.5), a = r.range(0, Math.PI * 2), d = r.range(0, 0.8);
        parts.push(part(new THREE.OctahedronGeometry(0.5, 0), r.pick([0xf0d0d0, 0xe8b0b0, 0xffe8e8, 0xd88a8a]), M(Math.cos(a) * d, h * 0.45, Math.sin(a) * d, r.range(-0.35, 0.35), r.range(0, 3), r.range(-0.35, 0.35), 0.6, h, 0.6)));
      }
      return { geo: merge(parts), radius: 1.5, height: 4, collide: 0.9 };
    }
    case 'bone': {
      const len = r.range(2, 5);
      return {
        geo: merge([
          part(cyl(0.18, 0.22, len, 6), 0xe8e0c8, M(0, 0.2, 0, 0, 0, Math.PI / 2 + r.range(-0.2, 0.2))),
          part(sph(0.35, 6, 4), 0xe0d8c0, M(len / 2, 0.25, 0)), part(sph(0.35, 6, 4), 0xe0d8c0, M(-len / 2, 0.25, 0)),
        ]), radius: len / 2, height: 0.6, collide: 0,
      };
    }
    case 'ribArch': {
      const R = r.range(14, 24);
      const arc = Math.PI * r.range(0.55, 0.95);
      return { geo: merge([part(new THREE.TorusGeometry(R, 1.3, 6, 18, arc), 0xe8e2d0, M(-R, -2, 0), 0.15, variant)]), radius: R, height: R, collide: 1.6 };
    }
    case 'vertebra': {
      return {
        geo: merge([
          part(cyl(3, 3.4, 3.5, 9), 0xe0dac8, M(0, 1.5, 0), 0.25, variant),
          part(cone(1.0, 5, 6), 0xd8d0b8, M(0, 5, 0)),
          part(cone(0.8, 4.5, 6), 0xd8d0b8, M(3.8, 2.5, 0, 0, 0, -1.2)),
          part(cone(0.8, 4.5, 6), 0xd8d0b8, M(-3.8, 2.5, 0, 0, 0, 1.2)),
        ]), radius: 4, height: 7, collide: 3.2,
      };
    }
    case 'grass': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 3; i++) {
        const h = r.range(0.35, 0.8);
        parts.push(part(new THREE.PlaneGeometry(0.5, h), 0xffffff, M(r.range(-0.2, 0.2), h / 2, r.range(-0.2, 0.2), r.range(-0.2, 0.2), (i * Math.PI) / 3, 0)));
      }
      return { geo: merge(parts), radius: 0.5, height: 0.8, collide: 0 };
    }
    case 'kelp': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 4; i++) parts.push(part(box(0.12, 0.04, r.range(0.8, 1.6)), r.pick([0x3a4a28, 0x4a5a30, 0x2a3a20]), M(r.range(-0.4, 0.4), 0.03, r.range(-0.4, 0.4), 0, r.range(0, 3), 0)));
      return { geo: merge(parts), radius: 0.8, height: 0.1, collide: 0 };
    }
    case 'reed':
    case 'pale-reed': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 7; i++) { const h = r.range(0.8, 1.8); parts.push(part(box(0.04, h, 0.04), r.pick([0xd8d4c0, 0xc8c4a8, 0xe8e4d0]), M(r.range(-0.3, 0.3), h / 2, r.range(-0.3, 0.3), r.range(-0.15, 0.15), 0, r.range(-0.15, 0.15)))); }
      return { geo: merge(parts), radius: 0.4, height: 1.8, collide: 0 };
    }
    case 'glowcap': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 4; i++) {
        const h = r.range(0.15, 0.35), x = r.range(-0.25, 0.25), z = r.range(-0.25, 0.25);
        parts.push(part(cyl(0.03, 0.04, h, 4), 0xb0ffd8, M(x, h / 2, z)));
        parts.push(part(new THREE.SphereGeometry(h * 0.45, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), 0x80ffc0, M(x, h, z)));
      }
      return { geo: merge(parts), basic: true, radius: 0.4, height: 0.4, collide: 0 };
    }
    case 'saltbloom': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 5; i++) parts.push(part(new THREE.OctahedronGeometry(0.12, 0), 0xffe0e8, M(r.range(-0.2, 0.2), 0.15 + r.range(0, 0.2), r.range(-0.2, 0.2), 0, 0, 0, 1, 2, 1)));
      parts.push(part(ico(0.1), 0xff6080, M(0, 0.2, 0)));
      return { geo: merge(parts), radius: 0.3, height: 0.4, collide: 0 };
    }
    case 'bloodmoss': return { geo: merge([part(ico(0.35, 0), 0x8a1a20, M(0, 0.1, 0, 0, 0, 0, 1.4, 0.4, 1.2), 0.08, variant), part(ico(0.25, 0), 0xb02828, M(0.3, 0.12, 0.2, 0, 0, 0, 1, 0.5, 1))]), radius: 0.5, height: 0.3, collide: 0 };
    case 'wreck': {
      return {
        geo: merge([
          part(box(4, 2.2, 14), 0x4a3a2a, M(0, 0.6, 0, 0.15, 0, 0.35), 0.15, 3),
          part(box(0.3, 9, 0.3), 0x5a4a38, M(0.6, 4, -2, 0.2, 0, 0.6)),
          part(box(3.6, 0.2, 4), 0x5a4a38, M(0.3, 1.8, 4, 0.1, 0, 0.3)),
          part(box(1.2, 1, 1.2), 0x6a5a40, M(-1, 1.9, 4.5, 0, 0.5, 0)),
        ]), radius: 7, height: 8, collide: 0,
      };
    }
  }
  return { geo: merge([part(box(1, 1, 1), 0xff00ff)]), radius: 1, height: 1, collide: 0 };
}

/** Grass tint per region id (instance colour multiplies the white grass). */
export const GRASS_TINT: Record<string, number> = { shore: 0x8a9a70, salt: 0xd8b0a0, weald: 0x6a6aa0, ribs: 0x9a9a80, heart: 0x6a3030 };

// ───────────────────────── buildings ─────────────────────────
export interface BuildingModel { group: THREE.Group; doorLocal: THREE.Vector3 | null }

export function buildingModel(style: BuildingStyle, size: [number, number, number], color?: number, hasDoor = true): BuildingModel {
  const [w, d, h] = size;
  const parts: THREE.BufferGeometry[] = [];
  const g = new THREE.Group();
  const doorZ = d / 2 + 0.05;
  const door = (dw = 1.2, dh = 2.1, col = 0x2a1a10) => {
    if (!hasDoor) return;
    parts.push(part(box(dw, dh, 0.15), col, M(0, dh / 2, doorZ)));
    parts.push(part(box(dw + 0.3, 0.2, 0.25), 0x3a2a1a, M(0, dh + 0.1, doorZ)));
  };
  switch (style) {
    case 'hut':
    case 'tavern': {
      const wall = color ?? 0x7a6448;
      parts.push(part(box(w, h * 0.65, d), wall, M(0, h * 0.325, 0), 0.04, w * 13));
      // plank lines
      for (let i = 1; i < 4; i++) parts.push(part(box(w + 0.04, 0.06, d + 0.04), shade(wall, 0.7), M(0, (h * 0.65 * i) / 4, 0)));
      // roof (prism)
      const roof = new THREE.CylinderGeometry(0.01, (w * 0.62), h * 0.5, 4, 1);
      parts.push(part(roof, style === 'tavern' ? 0x6a5040 : 0x8a7a50, M(0, h * 0.65 + h * 0.24, 0, 0, Math.PI / 4, 0, 1.0, 1, (d / w) * 1.05), 0.06, w * 7));
      parts.push(part(box(0.25, h * 1.15, 0.25), 0x4a3a2a, M(-w / 2, h * 0.5, -d / 2))); parts.push(part(box(0.25, h * 1.15, 0.25), 0x4a3a2a, M(w / 2, h * 0.5, -d / 2)));
      parts.push(part(box(0.6, 0.5, 0.15), 0x1a1a20, M(w * 0.3, h * 0.4, d / 2 + 0.05)));
      if (style === 'tavern') {
        parts.push(part(box(0.9, h * 0.8, 0.9), 0x6a6460, M(-w * 0.35, h * 0.85, -d * 0.2)));
        parts.push(part(box(1.4, 0.8, 0.08), 0x8a5a30, M(w * 0.25, h * 0.55, d / 2 + 0.6)));
        parts.push(part(box(0.08, 0.6, 0.6), 0x3a2a1a, M(w * 0.25, h * 0.62 + 0.4, d / 2 + 0.3)));
      }
      door();
      break;
    }
    case 'stone':
    case 'fort': {
      const wall = color ?? (style === 'fort' ? 0x8a8478 : 0x9a9488);
      parts.push(part(box(w, h, d), wall, M(0, h / 2, 0), 0.05, w * 17));
      parts.push(part(box(w + 0.4, 0.4, d + 0.4), shade(wall, 0.8), M(0, h + 0.2, 0)));
      if (style === 'fort') {
        for (let x = -w / 2 + 0.6; x <= w / 2 - 0.5; x += 1.6) {
          parts.push(part(box(0.8, 0.8, 0.5), wall, M(x, h + 0.8, d / 2))); parts.push(part(box(0.8, 0.8, 0.5), wall, M(x, h + 0.8, -d / 2)));
        }
        parts.push(part(box(1.2, 3, 0.08), 0x8a3028, M(-w * 0.3, h * 0.55, d / 2 + 0.06))); parts.push(part(box(1.2, 3, 0.08), 0x8a3028, M(w * 0.3, h * 0.55, d / 2 + 0.06)));
        parts.push(part(box(0.1, 4, 0.1), 0x3a3030, M(w / 2 - 0.5, h + 2.4, -d / 2 + 0.5)));
        parts.push(part(box(1.4, 0.9, 0.05), 0x8a3028, M(w / 2 + 0.25, h + 3.8, -d / 2 + 0.5)));
      } else {
        parts.push(part(new THREE.CylinderGeometry(0.01, w * 0.6, h * 0.4, 4), shade(wall, 0.65), M(0, h + h * 0.2 + 0.4, 0, 0, Math.PI / 4, 0, 1, 1, d / w)));
      }
      for (const sx of [-1, 1]) parts.push(part(box(0.6, 0.7, 0.12), 0x1a1820, M(sx * w * 0.3, h * 0.55, d / 2 + 0.03)));
      door(1.3, 2.3, 0x3a2818);
      break;
    }
    case 'tent': {
      const fab = color ?? 0x8070a0;
      parts.push(part(new THREE.ConeGeometry(Math.max(w, d) * 0.65, h, 6), fab, M(0, h / 2, 0), 0.08, w * 3));
      parts.push(part(cyl(0.08, 0.08, 1.2, 4), 0x5a4a38, M(0, h + 0.3, 0)));
      parts.push(part(box(0.5, 0.5, 0.05), 0xe0e0f0, M(0, h + 0.7, 0, 0, 0, 0.3)));
      if (hasDoor) parts.push(part(box(1.3, 2.0, 0.1), shade(fab, 0.45), M(0, 1.0, Math.max(w, d) * 0.43)));
      break;
    }
    case 'tower': {
      const wall = color ?? 0x7a7268;
      const r0 = Math.max(w, d) / 2;
      parts.push(part(cyl(r0 * 0.75, r0, h, 8), wall, M(0, h / 2, 0), 0.05, h));
      parts.push(part(cyl(r0 * 0.95, r0 * 0.85, 0.6, 8), shade(wall, 0.8), M(0, h + 0.3, 0)));
      if (h > 15) { // lighthouse lamp
        parts.push(part(cyl(r0 * 0.5, r0 * 0.6, 2.2, 8), 0x3a3a3a, M(0, h + 1.7, 0)));
        parts.push(part(cone(r0 * 0.7, 2, 8), 0x5a4a3a, M(0, h + 3.8, 0)));
      } else {
        parts.push(part(cone(r0 * 1.05, h * 0.3, 8), 0x5a4a3a, M(0, h + h * 0.15 + 0.6, 0)));
      }
      door(1.1, 2.1);
      break;
    }
    case 'shrine': {
      const wall = color ?? 0xc8c0a8;
      parts.push(part(box(w, h * 0.6, d), wall, M(0, h * 0.3, 0), 0.04, w * 5));
      parts.push(part(new THREE.CylinderGeometry(0.01, Math.max(w, d) * 0.55, h * 0.45, 4), 0x8a7a60, M(0, h * 0.6 + h * 0.22, 0, 0, Math.PI / 4, 0, w / Math.max(w, d), 1, d / Math.max(w, d))));
      parts.push(part(cyl(0.6, 0.8, 1.6, 6), 0xb09050, M(0, h * 1.05 + 0.6, 0)));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(part(box(0.5, h * 0.65, 0.5), shade(wall, 0.85), M(sx * w / 2, h * 0.32, sz * d / 2)));
      parts.push(part(box(1.0, 1.4, 0.1), 0xf0d080, M(0, h * 0.48, d / 2 + 0.06)));
      door(1.4, 2.4, 0x4a3020);
      break;
    }
    case 'roost': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(part(cyl(0.18, 0.25, h, 5), 0x5a4a38, M(sx * w * 0.4, h / 2, sz * d * 0.4)));
      parts.push(part(box(w, 0.3, d), 0x6a5a40, M(0, h, 0)));
      parts.push(part(box(0.15, 1.2, d), 0x5a4a38, M(w / 2, h + 0.6, 0)));
      // ladder
      for (let y = 0.5; y < h; y += 0.6) parts.push(part(box(0.8, 0.08, 0.08), 0x4a3a2a, M(0, y, d * 0.45)));
      // a resting moth on top
      const moth = creatureStatic('moth', 0xe8e4f0, 0x8070a0, 2.2);
      moth.position.set(0, h + 0.4, -0.2);
      g.add(moth);
      break;
    }
    case 'bone': {
      const bone = color ?? 0xe0d8c0;
      parts.push(part(box(w, h * 0.55, d), shade(bone, 0.8), M(0, h * 0.27, 0), 0.25, w * 11));
      parts.push(part(new THREE.TorusGeometry(w * 0.45, 0.8, 6, 12, Math.PI), bone, M(0, h * 0.5, d / 2 - 0.4)));
      parts.push(part(new THREE.TorusGeometry(w * 0.6, 1.0, 6, 12, Math.PI), bone, M(0, h * 0.4, -d / 2 + 0.5)));
      parts.push(part(cone(1.4, h * 0.6, 6), bone, M(0, h * 0.85, 0)));
      parts.push(part(cone(0.9, h * 0.4, 6), bone, M(w * 0.4, h * 0.65, 0, 0, 0, -0.7)));
      parts.push(part(cone(0.9, h * 0.4, 6), bone, M(-w * 0.4, h * 0.65, 0, 0, 0, 0.7)));
      if (hasDoor) parts.push(part(box(2, 3, 0.2), 0x1a1010, M(0, 1.5, d / 2 + 0.05)));
      break;
    }
    case 'crystal': {
      // a cluster of crimson salt spires with a dark door cut into the largest
      const r = new Rng(hashString('crystal') + w);
      parts.push(part(new THREE.OctahedronGeometry(1, 0), color ?? 0xe89a9a, M(0, h * 0.5, 0, 0, 0.3, 0, w * 0.45, h * 0.62, d * 0.45), 0.05, 1));
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + r.range(-0.3, 0.3), dist = r.range(w * 0.35, w * 0.75), hh = r.range(h * 0.25, h * 0.7);
        if (Math.abs(Math.sin(a)) < 0.35 && Math.cos(a) > 0) continue; // keep the door side clear
        parts.push(part(new THREE.OctahedronGeometry(1, 0), r.pick([0xf0c0c0, 0xd87070, 0xffe0e0, 0xc85050]), M(Math.sin(a) * dist, hh * 0.45, Math.cos(a) * dist, r.range(-0.3, 0.3), r.range(0, 3), r.range(-0.3, 0.3), r.range(0.8, 1.6), hh, r.range(0.8, 1.6))));
      }
      if (hasDoor) { parts.push(part(box(2, 3, 0.4), 0x200808, M(0, 1.5, d * 0.42))); parts.push(part(box(2.6, 0.3, 0.6), 0xffd0d0, M(0, 3.1, d * 0.42))); }
      break;
    }
    case 'stump': {
      // the hollow stalk of a colossal dead mushroom
      const cap = color ?? 0x7a5aa0;
      parts.push(part(cyl(w * 0.42, w * 0.55, h, 10), 0xd8ccb8, M(0, h / 2, 0), 0.12, 2));
      parts.push(part(new THREE.CylinderGeometry(w * 0.9, w * 0.7, 1.4, 10), shade(cap, 0.7), M(0, h + 0.2, 0), 0.25, 3));
      parts.push(part(new THREE.SphereGeometry(w * 0.95, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.35), cap, M(0, h + 0.4, 0, 0.15, 0, 0.1, 1, 0.5, 1), 0.3, 4));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.4; parts.push(part(cyl(0.25, 0.5, w * 0.9, 5), 0xb8a890, M(Math.sin(a) * w * 0.65, 0.4, Math.cos(a) * w * 0.65, Math.cos(a) * 1.3, 0, -Math.sin(a) * 1.3))); }
      for (let i = 0; i < 5; i++) parts.push(part(ico(0.35, 0), 0x90ffd0, M(Math.sin(i * 1.3) * w * 0.45, h * (0.2 + i * 0.13), Math.cos(i * 1.3) * w * 0.45)));
      if (hasDoor) parts.push(part(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 8, 1, false, 0, Math.PI), 0x100a14, M(0, 1.4, w * 0.48, Math.PI / 2, 0, 0, 1, 1, 2.2)));
      break;
    }
    case 'cave': {
      // a rock mound with a black mouth
      parts.push(part(new THREE.DodecahedronGeometry(1, 1), color ?? 0x6a6660, M(0, h * 0.25, -d * 0.08, 0, 0.4, 0, w * 0.6, h * 0.75, d * 0.48), 0.12, 5));
      parts.push(part(new THREE.DodecahedronGeometry(1, 0), 0x5a5650, M(w * 0.35, h * 0.2, -d * 0.2, 0, 0, 0, w * 0.35, h * 0.55, d * 0.35), 0.1, 6));
      parts.push(part(new THREE.DodecahedronGeometry(1, 0), 0x7a766e, M(-w * 0.4, h * 0.15, d * 0.05, 0, 1, 0, w * 0.3, h * 0.45, d * 0.3), 0.1, 7));
      if (hasDoor) { parts.push(part(new THREE.CircleGeometry(1.6, 8), 0x050505, M(0, 1.5, d * 0.47, 0, 0, 0, 1, 1.2, 1))); parts.push(part(new THREE.TorusGeometry(1.7, 0.35, 5, 10, Math.PI * 1.1), 0x5a5650, M(0, 1.3, d * 0.47, 0, 0, -0.05), 0.08, 8)); }
      for (let i = 0; i < 6; i++) parts.push(part(box(0.15, 0.03, 0.9), 0x3a4a28, M(-1.5 + i * 0.6, 0.05, d * 0.55 + (i % 2) * 0.4, 0, i, 0)));
      break;
    }
  }
  const mesh = new THREE.Mesh(merge(parts), VC_MAT);
  g.add(mesh);
  const doorLocal = hasDoor ? new THREE.Vector3(0, 0, (style === 'tent' ? Math.max(w, d) * 0.45 : d / 2) + 0.9) : null;
  return { group: g, doorLocal };
}

// ───────────────────────── interiors & furniture ─────────────────────────
export const INTERIOR_COLORS: Record<string, { floor: number; wall: number; ceil: number; trim: number }> = {
  wood: { floor: 0x5a4430, wall: 0x7a6044, ceil: 0x4a3828, trim: 0x3a2a1c },
  stone: { floor: 0x5a5650, wall: 0x7a766e, ceil: 0x4a4640, trim: 0x3a3630 },
  temple: { floor: 0x7a7060, wall: 0xb8ac90, ceil: 0x6a6050, trim: 0x8a7050 },
  tent: { floor: 0x4a3a30, wall: 0x6a5a80, ceil: 0x5a4a70, trim: 0x3a3048 },
  cave: { floor: 0x4a4038, wall: 0x5a5048, ceil: 0x3a342e, trim: 0x2a2420 },
  crypt: { floor: 0x3a3634, wall: 0x6a6258, ceil: 0x2a2624, trim: 0xb0a890 },
};

export function roomShell(style: string, w: number, d: number, h: number, doorX = 0): THREE.Mesh {
  const c = INTERIOR_COLORS[style] ?? INTERIOR_COLORS.wood;
  const t = 0.3;
  const parts: THREE.BufferGeometry[] = [
    part(box(w, t, d), c.floor, M(0, -t / 2, 0)),
    part(box(w, t, d), c.ceil, M(0, h + t / 2, 0)),
    part(box(w + t * 2, h, t), c.wall, M(0, h / 2, -d / 2 - t / 2), 0.03, 1),
    part(box(t, h, d), c.wall, M(-w / 2 - t / 2, h / 2, 0), 0.03, 2),
    part(box(t, h, d), c.wall, M(w / 2 + t / 2, h / 2, 0), 0.03, 3),
  ];
  // front wall with door gap
  const left = doorX - 0.8 - (-w / 2), right = w / 2 - (doorX + 0.8);
  if (left > 0.01) parts.push(part(box(left, h, t), c.wall, M(-w / 2 + left / 2, h / 2, d / 2 + t / 2)));
  if (right > 0.01) parts.push(part(box(right, h, t), c.wall, M(w / 2 - right / 2, h / 2, d / 2 + t / 2)));
  parts.push(part(box(1.6, h - 2.3, t), c.wall, M(doorX, 2.3 + (h - 2.3) / 2, d / 2 + t / 2)));
  parts.push(part(box(1.4, 2.25, 0.12), 0x2a1a10, M(doorX, 1.12, d / 2 + 0.1)));
  // trims & beams
  parts.push(part(box(w, 0.15, 0.1), c.trim, M(0, 0.075, -d / 2 + 0.05)));
  if (style === 'wood' || style === 'stone') for (let x = -w / 2 + 1.5; x < w / 2; x += 2.5) parts.push(part(box(0.25, 0.3, d), c.trim, M(x, h - 0.15, 0)));
  return new THREE.Mesh(merge(parts), VC_MAT);
}

export function furnitureModel(kind: FurnitureKind): { mesh: THREE.Object3D; size: [number, number] | null; light?: number } {
  const p: THREE.BufferGeometry[] = [];
  let size: [number, number] | null = null;
  let light: number | undefined;
  let basic = false;
  switch (kind) {
    case 'bed': p.push(part(box(1.1, 0.4, 2.1), 0x5a4030, M(0, 0.2, 0)), part(box(1.0, 0.15, 1.9), 0xb8a890, M(0, 0.45, 0.05)), part(box(0.7, 0.12, 0.4), 0xe0d8c8, M(0, 0.55, -0.75)), part(box(1.02, 0.1, 1.2), 0x6a3a3a, M(0, 0.53, 0.4))); size = [1.1, 2.1]; break;
    case 'table': p.push(part(box(1.6, 0.08, 1.0), 0x6a4a30, M(0, 0.78, 0))); for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(box(0.08, 0.78, 0.08), 0x5a3a28, M(sx * 0.7, 0.39, sz * 0.42))); size = [1.6, 1.0]; break;
    case 'chair': p.push(part(box(0.45, 0.06, 0.45), 0x6a4a30, M(0, 0.45, 0)), part(box(0.45, 0.5, 0.06), 0x6a4a30, M(0, 0.72, -0.2))); for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(box(0.05, 0.45, 0.05), 0x5a3a28, M(sx * 0.19, 0.22, sz * 0.19))); break;
    case 'shelf': p.push(part(box(1.6, 2.0, 0.4), 0x5a4030, M(0, 1.0, 0))); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) p.push(part(box(0.18, 0.25, 0.18), [0x8a4040, 0x40608a, 0xb0a060, 0x60a070][(i + j) % 4], M(-0.55 + j * 0.36, 0.35 + i * 0.48, 0.1))); size = [1.6, 0.4]; break;
    case 'bookcase': p.push(part(box(1.6, 2.4, 0.4), 0x4a3020, M(0, 1.2, 0))); for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) p.push(part(box(0.15, 0.4, 0.3), [0x8a3030, 0x30508a, 0x6a5a30, 0x306a40, 0x5a3a6a][(i * 3 + j) % 5], M(-0.62 + j * 0.18, 0.4 + i * 0.55, 0.06))); size = [1.6, 0.4]; break;
    case 'barrel': p.push(part(cyl(0.38, 0.38, 0.95, 8), 0x7a5a38, M(0, 0.47, 0)), part(cyl(0.4, 0.4, 0.06, 8), 0x3a3a3a, M(0, 0.2, 0)), part(cyl(0.4, 0.4, 0.06, 8), 0x3a3a3a, M(0, 0.75, 0))); size = [0.8, 0.8]; break;
    case 'crate': p.push(part(box(0.8, 0.8, 0.8), 0x8a6a40, M(0, 0.4, 0)), part(box(0.84, 0.1, 0.84), 0x5a4028, M(0, 0.4, 0))); size = [0.8, 0.8]; break;
    case 'chest': p.push(part(box(1.0, 0.55, 0.6), 0x6a4428, M(0, 0.28, 0)), part(box(1.02, 0.2, 0.62), 0x5a3820, M(0, 0.62, 0)), part(box(0.15, 0.18, 0.05), 0xc0a040, M(0, 0.48, 0.32))); size = [1.0, 0.6]; break;
    case 'counter': p.push(part(box(3.0, 1.0, 0.7), 0x5a3c28, M(0, 0.5, 0)), part(box(3.1, 0.08, 0.8), 0x7a5a38, M(0, 1.02, 0))); size = [3.0, 0.7]; break;
    case 'hearth': p.push(part(box(1.6, 1.0, 0.9), 0x6a6460, M(0, 0.5, 0), 0.04, 5), part(box(1.0, 0.6, 0.5), 0x1a1210, M(0, 0.4, 0.25)), part(box(0.8, 2.2, 0.6), 0x6a6460, M(0, 2.0, -0.1))); size = [1.6, 0.9]; light = 0xff7020; break;
    case 'altar': p.push(part(box(2.0, 1.0, 1.0), 0xd8d0b8, M(0, 0.5, 0)), part(box(2.2, 0.12, 1.2), 0xb0a080, M(0, 1.06, 0)), part(ico(0.25), 0xff5050, M(0, 1.35, 0))); size = [2.0, 1.0]; break;
    case 'rug': p.push(part(box(2.4, 0.02, 1.6), 0x7a3a30, M(0, 0.01, 0)), part(box(2.0, 0.025, 1.2), 0xa86a40, M(0, 0.015, 0))); break;
    case 'candles': for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.12, h = 0.15 + (i % 2) * 0.1; p.push(part(cyl(0.03, 0.03, h, 5), 0xf0e8d0, M(x, 0.8 + h / 2, (i % 2) * 0.08))); p.push(part(sph(0.025, 4, 3), 0xffd060, M(x, 0.8 + h + 0.03, (i % 2) * 0.08))); } light = 0xffc060; break;
    case 'pillar': p.push(part(cyl(0.45, 0.5, 9, 8), 0xc8bca0, M(0, 4.5, 0)), part(box(1.2, 0.4, 1.2), 0xb0a488, M(0, 0.2, 0))); size = [1.0, 1.0]; break;
    case 'anvil': p.push(part(box(0.5, 0.5, 0.4), 0x5a4a3a, M(0, 0.25, 0)), part(box(0.9, 0.25, 0.35), 0x3a3a40, M(0, 0.62, 0)), part(cone(0.15, 0.4, 4), 0x3a3a40, M(0.55, 0.62, 0, 0, 0, Math.PI / 2))); size = [0.9, 0.5]; break;
    case 'alembic': p.push(part(sph(0.15, 6, 4), 0x80d0c0, M(-0.2, 0.95, 0)), part(cyl(0.02, 0.02, 0.4, 4), 0xc0c0c0, M(0, 1.05, 0, 0, 0, 1.0)), part(cyl(0.1, 0.12, 0.25, 6), 0x80a0d0, M(0.25, 0.92, 0))); basic = false; break;
    case 'netpile': p.push(part(ico(0.7, 0), 0x8a8a70, M(0, 0.25, 0, 0, 0, 0, 1.4, 0.4, 1.2), 0.1, 3), part(ico(0.3, 0), 0x6a5a40, M(0.5, 0.3, 0.3, 0, 0, 0, 1, 0.6, 1))); break;
    case 'bones': p.push(part(sph(0.18, 6, 4), 0xe8e0c8, M(0, 0.18, 0)), part(cyl(0.04, 0.04, 0.6, 4), 0xe0d8c0, M(0.3, 0.05, 0.1, 0, 0.4, Math.PI / 2)), part(cyl(0.04, 0.04, 0.5, 4), 0xe0d8c0, M(-0.25, 0.05, -0.1, 0, -0.6, Math.PI / 2))); break;
    case 'sarcophagus': p.push(part(box(1.0, 0.9, 2.2), 0x8a8478, M(0, 0.45, 0), 0.03, 9), part(box(1.1, 0.15, 2.3), 0x9a9488, M(0, 0.97, 0))); size = [1.0, 2.2]; break;
    case 'pew': p.push(part(box(2.2, 0.08, 0.45), 0x5a3c28, M(0, 0.45, 0)), part(box(2.2, 0.6, 0.06), 0x5a3c28, M(0, 0.75, 0.2)), part(box(0.06, 0.45, 0.4), 0x4a3020, M(-1.0, 0.22, 0)), part(box(0.06, 0.45, 0.4), 0x4a3020, M(1.0, 0.22, 0))); size = [2.2, 0.5]; break;
    case 'brazier': p.push(part(cyl(0.45, 0.25, 0.4, 7), 0x3a3434, M(0, 0.9, 0)), part(cyl(0.06, 0.08, 0.8, 5), 0x3a3434, M(0, 0.4, 0)), part(ico(0.32, 0), 0xffa040, M(0, 1.15, 0))); size = [0.8, 0.8]; light = 0xff9030; break;
    case 'urn': p.push(part(sph(0.35, 7, 5), 0x8a6a50, M(0, 0.4, 0, 0, 0, 0, 1, 1.2, 1)), part(cyl(0.18, 0.25, 0.2, 7), 0x7a5a40, M(0, 0.85, 0))); size = [0.6, 0.6]; break;
  }
  const mesh = new THREE.Mesh(merge(p), basic ? VC_BASIC : VC_MAT);
  return { mesh, size, light };
}

export function containerModel(model: string): THREE.Object3D | null {
  switch (model) {
    case 'chest': return furnitureModel('chest').mesh;
    case 'crate': return furnitureModel('crate').mesh;
    case 'barrel': return furnitureModel('barrel').mesh;
    case 'urn': return furnitureModel('urn').mesh;
    case 'valve': {
      // a heart-valve of the Sleeper: a pulsing knot of flesh fed by veins
      const g = new THREE.Group();
      const body = new THREE.Mesh(merge([
        part(new THREE.SphereGeometry(1.1, 10, 8), 0x8a1a28, M(0, 1.6, 0, 0, 0, 0, 1, 1.25, 1), 0.12, 21),
        part(new THREE.TorusGeometry(0.9, 0.22, 6, 12), 0x5a0a18, M(0, 1.7, 0, Math.PI / 2, 0, 0)),
        ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return part(cyl(0.12, 0.28, 2.6, 5), 0x6a1020, M(Math.sin(a) * 1.3, 0.7, Math.cos(a) * 1.3, Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7)); }),
        part(cyl(0.3, 0.5, 1.6, 6), 0x5a0a18, M(0, 3.0, 0)),
      ]), VC_MAT);
      body.name = 'valve-body';
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: 0xff4060 }));
      core.position.y = 1.65;
      const light = new THREE.PointLight(0xff3050, 14, 12, 1.2);
      light.position.y = 1.8;
      g.add(body, core, light);
      g.name = 'valve';
      return g;
    }
    case 'heart': {
      // the Sleeper's heart: a vast valve-knot with a golden core
      const g = containerModel('valve')!;
      g.scale.setScalar(2.3);
      const core = g.children.find((c) => c instanceof THREE.Mesh && (c as THREE.Mesh).material instanceof THREE.MeshBasicMaterial) as THREE.Mesh | undefined;
      if (core) (core.material as THREE.MeshBasicMaterial).color.setHex(0xffd080);
      const halo = new THREE.PointLight(0xffb060, 30, 30, 1.1); halo.position.y = 4;
      g.add(halo);
      const wrap = new THREE.Group(); wrap.add(g); wrap.name = 'heart';
      return wrap;
    }
    case 'sack': return new THREE.Mesh(merge([part(sph(0.4, 6, 4), 0x8a7a58, M(0, 0.3, 0, 0, 0, 0, 1, 0.8, 1), 0.06, 4), part(cyl(0.1, 0.18, 0.2, 5), 0x7a6a48, M(0, 0.66, 0))]), VC_MAT);
    case 'corpse': {
      const g = new THREE.Group();
      const body = humanoid({ skin: 0x9a8a80, hair: 0x3a3030, outfit: 0x5a5048, outfit2: 0x4a4038 });
      body.root.rotation.set(-Math.PI / 2, 0, 0.3);
      body.root.position.y = 0.15;
      g.add(body.root);
      return g;
    }
  }
  return null;
}

// ───────────────────────── weapons ─────────────────────────
export function weaponMesh(model: WeaponModel | 'fist', color = 0x9aa0a8): THREE.Mesh {
  const p: THREE.BufferGeometry[] = [];
  const grip = 0x4a3020;
  switch (model) {
    case 'dagger': p.push(part(box(0.04, 0.1, 0.04), grip, M(0, 0, 0)), part(box(0.14, 0.03, 0.03), 0x6a6050, M(0, 0.06, 0)), part(box(0.04, 0.28, 0.012), color, M(0, 0.21, 0))); break;
    case 'sword': p.push(part(box(0.04, 0.16, 0.04), grip, M(0, 0, 0)), part(box(0.22, 0.04, 0.04), 0x6a6050, M(0, 0.09, 0)), part(box(0.055, 0.62, 0.015), color, M(0, 0.42, 0))); break;
    case 'longsword': p.push(part(box(0.045, 0.24, 0.045), grip, M(0, -0.02, 0)), part(box(0.28, 0.045, 0.05), 0x6a6050, M(0, 0.11, 0)), part(box(0.06, 0.9, 0.016), color, M(0, 0.58, 0))); break;
    case 'axe': p.push(part(box(0.04, 0.7, 0.04), grip, M(0, 0.25, 0)), part(box(0.22, 0.18, 0.025), color, M(0.1, 0.52, 0))); break;
    case 'mace': p.push(part(box(0.045, 0.6, 0.045), grip, M(0, 0.2, 0)), part(ico(0.11, 0), color, M(0, 0.55, 0))); break;
    case 'club': p.push(part(cyl(0.06, 0.03, 0.65, 5), color, M(0, 0.25, 0))); break;
    case 'spear': p.push(part(cyl(0.022, 0.022, 1.9, 5), grip, M(0, 0.4, 0)), part(cone(0.045, 0.25, 4), color, M(0, 1.45, 0))); break;
    case 'staff': p.push(part(cyl(0.028, 0.032, 1.8, 5), color, M(0, 0.4, 0)), part(ico(0.07, 0), 0xd0c0ff, M(0, 1.32, 0))); break;
    case 'bow': p.push(part(new THREE.TorusGeometry(0.55, 0.018, 4, 12, Math.PI * 0.75), color, M(0, 0, 0, 0, Math.PI / 2, Math.PI * 0.625)), part(box(0.004, 1.0, 0.004), 0xe0e0e0, M(0, 0, -0.18))); break;
    case 'fist': p.push(part(box(0.09, 0.09, 0.11), 0xc89a78, M(0, 0, 0))); break;
  }
  return new THREE.Mesh(merge(p), VC_MAT);
}

// ───────────────────────── humanoid ─────────────────────────
export interface HumanoidRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Object3D;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hand: THREE.Group;      // right hand weapon slot
  offHand: THREE.Group;   // left hand shield slot
}

export function humanoid(a: Appearance, scale = 1): HumanoidRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const broad = a.build === 'broad' ? 1.15 : a.build === 'slim' ? 0.92 : 1;
  const H = a.height ?? 1;
  body.scale.set(broad * scale, H * scale, broad * scale);
  const o1 = a.outfit, o2 = a.outfit2 ?? shade(a.outfit, 0.7);
  // torso
  body.add(new THREE.Mesh(merge([
    part(box(0.46, 0.62, 0.26), o1, M(0, 1.22, 0)),
    part(box(0.48, 0.12, 0.28), o2, M(0, 0.95, 0)),
    part(box(0.36, 0.08, 0.27), shade(o1, 0.8), M(0, 1.48, 0)),
    part(box(0.12, 0.1, 0.12), a.skin, M(0, 1.57, 0)),
  ]), VC_MAT));
  // head
  const headParts = [part(box(0.26, 0.3, 0.27), a.skin, M(0, 0, 0)), part(box(0.04, 0.04, 0.01), 0x101010, M(-0.06, 0.03, 0.14)), part(box(0.04, 0.04, 0.01), 0x101010, M(0.06, 0.03, 0.14)), part(box(0.05, 0.07, 0.05), shade(a.skin, 0.9), M(0, -0.02, 0.15))];
  if (a.hat !== 'helm' && a.hat !== 'hood') headParts.push(part(box(0.28, 0.1, 0.29), a.hair, M(0, 0.15, -0.01)), part(box(0.28, 0.22, 0.08), a.hair, M(0, 0.02, -0.12)));
  if (a.beard) headParts.push(part(box(0.24, 0.14, 0.06), a.hair, M(0, -0.12, 0.12)));
  if (a.hat === 'hood') headParts.push(part(box(0.32, 0.36, 0.33), o2, M(0, 0.04, -0.03)), part(box(0.24, 0.24, 0.02), 0x101010, M(0, 0, 0.14)));
  if (a.hat === 'helm') headParts.push(part(box(0.31, 0.2, 0.31), 0x8a9098, M(0, 0.1, 0)), part(box(0.06, 0.18, 0.03), 0x8a9098, M(0, -0.03, 0.15)));
  if (a.hat === 'cap') headParts.push(part(box(0.3, 0.08, 0.3), o2, M(0, 0.16, 0)), part(box(0.3, 0.02, 0.12), o2, M(0, 0.12, 0.17)));
  if (a.hat === 'wide') headParts.push(part(cyl(0.34, 0.34, 0.03, 10), o2, M(0, 0.15, 0)), part(cyl(0.13, 0.15, 0.18, 8), o2, M(0, 0.25, 0)));
  const head = new THREE.Mesh(merge(headParts), VC_MAT);
  head.position.y = 1.76;
  body.add(head);
  // arms
  const arm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.31, 1.47, 0);
    g.add(new THREE.Mesh(merge([part(box(0.13, 0.36, 0.14), o1, M(0, -0.16, 0)), part(box(0.12, 0.3, 0.13), o2, M(0, -0.48, 0)), part(box(0.1, 0.1, 0.11), a.skin, M(0, -0.68, 0))]), VC_MAT));
    body.add(g);
    return g;
  };
  const leftArm = arm(-1), rightArm = arm(1);
  const hand = new THREE.Group(); hand.position.set(0, -0.68, 0.04); hand.rotation.x = Math.PI / 2; rightArm.add(hand);
  const offHand = new THREE.Group(); offHand.position.set(-0.05, -0.55, 0.08); leftArm.add(offHand);
  const leg = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.12, 0.9, 0);
    g.add(new THREE.Mesh(merge([part(box(0.17, 0.48, 0.19), o2, M(0, -0.24, 0)), part(box(0.16, 0.38, 0.18), shade(o2, 0.85), M(0, -0.66, 0)), part(box(0.17, 0.08, 0.26), 0x2a2018, M(0, -0.86, 0.03))]), VC_MAT));
    body.add(g);
    return g;
  };
  const leftLeg = leg(-1), rightLeg = leg(1);
  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg, hand, offHand };
}

// ───────────────────────── creatures ─────────────────────────
export interface CreatureRig {
  root: THREE.Group;
  body: THREE.Group;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  wings: THREE.Object3D[];
  head: THREE.Object3D | null;
  hover: number;     // base height above ground
  humanoid?: HumanoidRig;
}

export function creatureStatic(model: CreatureModel, c1: number, c2: number, scale = 1) {
  const rig = creatureRig(model, c1, c2, scale);
  return rig.root;
}

export function creatureRig(model: CreatureModel, c1: number, c2: number, scale = 1): CreatureRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.scale.setScalar(scale);
  const legs: THREE.Object3D[] = [], arms: THREE.Object3D[] = [], wings: THREE.Object3D[] = [];
  let head: THREE.Object3D | null = null;
  let hover = 0;
  const add = (parts: THREE.BufferGeometry[], parent: THREE.Object3D = body, mat: THREE.Material = VC_MAT) => { const m = new THREE.Mesh(merge(parts), mat); parent.add(m); return m; };
  const pivot = (x: number, y: number, z: number, parent: THREE.Object3D = body) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  switch (model) {
    case 'crawler': {
      add([part(new THREE.SphereGeometry(0.55, 8, 5), c1, M(0, 0.45, 0, 0, 0, 0, 1.2, 0.5, 1), 0.05, 2), part(box(0.5, 0.15, 0.3), c2, M(0, 0.3, 0.3))]);
      head = add([part(sph(0.07, 4, 3), 0x101010, M(-0.12, 0.62, 0.45)), part(sph(0.07, 4, 3), 0x101010, M(0.12, 0.62, 0.45))]);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const l = pivot(s * 0.45, 0.4, -0.25 + i * 0.25); add([part(box(0.5, 0.06, 0.06), c1, M(s * 0.22, -0.12, 0, 0, 0, s * 0.6))], l); legs.push(l); }
      for (const s of [-1, 1]) { const a = pivot(s * 0.3, 0.45, 0.5); add([part(box(0.08, 0.08, 0.4), c1, M(0, 0, 0.2)), part(box(0.18, 0.12, 0.25), c2, M(0, 0, 0.45))], a); arms.push(a); }
      break;
    }
    case 'leech': {
      for (let i = 0; i < 5; i++) { const seg = pivot(0, 0.18, -0.6 + i * 0.3); add([part(sph(0.22 - i * 0.015, 6, 4), i % 2 ? c1 : shade(c1, 1.2), M(0, 0, 0, 0, 0, 0, 1, 0.7, 1.3))], seg); legs.push(seg); }
      head = add([part(cyl(0.12, 0.16, 0.15, 6), c2, M(0, 0.2, 0.75, Math.PI / 2, 0, 0))]);
      break;
    }
    case 'tick': {
      add([part(sph(0.45, 7, 5), c1, M(0, 0.45, 0, 0, 0, 0, 1, 0.8, 1.1), 0.04, 5), part(sph(0.2, 5, 4), c2, M(0, 0.6, -0.2))]);
      head = add([part(sph(0.18, 5, 4), shade(c1, 0.8), M(0, 0.4, 0.45)), part(cone(0.04, 0.2, 4), 0x201010, M(0.06, 0.35, 0.62, Math.PI / 2, 0, 0)), part(cone(0.04, 0.2, 4), 0x201010, M(-0.06, 0.35, 0.62, Math.PI / 2, 0, 0))]);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const l = pivot(s * 0.35, 0.4, -0.3 + i * 0.2); add([part(box(0.45, 0.05, 0.05), c1, M(s * 0.2, -0.15, 0, 0, 0, s * 0.8))], l); legs.push(l); }
      break;
    }
    case 'kite': {
      add([part(sph(0.35, 6, 4), c1, M(0, 1.0, 0, 0, 0, 0, 0.8, 0.9, 1.4)), part(box(0.25, 0.15, 0.5), c1, M(0, 0.95, -0.55))]);
      head = add([part(sph(0.18, 5, 4), c2, M(0, 1.3, 0.45)), part(cone(0.06, 0.3, 4), 0xd0b060, M(0, 1.27, 0.7, Math.PI / 2, 0, 0)), part(sph(0.04, 3, 3), 0xff3020, M(0.09, 1.35, 0.55))]);
      for (const s of [-1, 1]) { const w = pivot(s * 0.2, 1.1, 0); add([part(box(1.2, 0.04, 0.5), c1, M(s * 0.6, 0, 0)), part(box(0.6, 0.03, 0.35), c2, M(s * 1.25, 0, -0.05))], w); wings.push(w); }
      for (const s of [-1, 1]) { const l = pivot(s * 0.12, 0.7, 0); add([part(box(0.04, 0.7, 0.04), 0xd0b060, M(0, -0.35, 0))], l); legs.push(l); }
      break;
    }
    case 'shambler': {
      add([part(sph(0.6, 7, 5), c1, M(0, 1.1, 0, 0, 0, 0, 1, 1.2, 0.9), 0.1, 6)]);
      head = add([part(new THREE.SphereGeometry(0.75, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), c2, M(0, 1.75, 0), 0.05, 7), part(sph(0.08, 4, 3), 0xffffa0, M(-0.15, 1.6, 0.45)), part(sph(0.08, 4, 3), 0xffffa0, M(0.15, 1.6, 0.45))]);
      for (const s of [-1, 1]) { const a = pivot(s * 0.6, 1.4, 0); add([part(box(0.2, 0.9, 0.2), shade(c1, 0.9), M(0, -0.45, 0)), part(ico(0.18), c2, M(0, -0.95, 0))], a); arms.push(a); }
      for (const s of [-1, 1]) { const l = pivot(s * 0.25, 0.6, 0); add([part(box(0.25, 0.6, 0.25), shade(c1, 0.8), M(0, -0.3, 0))], l); legs.push(l); }
      break;
    }
    case 'stalker':
    case 'hound': {
      const long = model === 'stalker' ? 1.25 : 1;
      add([part(box(0.45, 0.45, 1.1 * long), c1, M(0, 0.75, 0), 0.03, 8), part(box(0.1, 0.1, 0.8), c1, M(0, 0.85, -0.85 * long, 0.4, 0, 0))]);
      head = pivot(0, 0.95, 0.6 * long);
      add([part(box(0.32, 0.3, 0.45), shade(c1, 1.1), M(0, 0, 0.15)), part(box(0.24, 0.14, 0.3), shade(c1, 0.9), M(0, -0.08, 0.42)), part(box(0.06, 0.05, 0.02), c2, M(-0.09, 0.06, 0.38)), part(box(0.06, 0.05, 0.02), c2, M(0.09, 0.06, 0.38)), part(cone(0.06, 0.18, 4), shade(c1, 0.8), M(-0.1, 0.22, 0.05)), part(cone(0.06, 0.18, 4), shade(c1, 0.8), M(0.1, 0.22, 0.05))], head);
      if (model === 'hound') add([part(box(0.1, 0.3, 0.1), c2, M(0, 1.05, 0.1)), part(box(0.1, 0.25, 0.1), c2, M(0, 1.03, -0.2))], body, VC_BASIC);
      for (const sz of [-1, 1]) for (const sx of [-1, 1]) { const l = pivot(sx * 0.17, 0.6, sz * 0.4 * long); add([part(box(0.12, 0.6, 0.12), shade(c1, 0.85), M(0, -0.3, 0))], l); legs.push(l); }
      break;
    }
    case 'wraith': {
      hover = 0.4;
      add([part(new THREE.ConeGeometry(0.5, 1.6, 7, 1, true), c1, M(0, 0.9, 0), 0.06, 9)], body, VC_MAT_DS);
      head = pivot(0, 1.85, 0);
      add([part(box(0.3, 0.32, 0.3), 0xe8e0d0, M(0, 0, 0)), part(box(0.07, 0.07, 0.02), c2, M(-0.07, 0.03, 0.15)), part(box(0.07, 0.07, 0.02), c2, M(0.07, 0.03, 0.15))], head);
      add([part(new THREE.ConeGeometry(0.28, 0.5, 6, 1, true), shade(c1, 0.8), M(0, 0.15, -0.03))], head, VC_MAT_DS);
      for (const s of [-1, 1]) { const a = pivot(s * 0.35, 1.5, 0); add([part(box(0.1, 0.7, 0.1), shade(c1, 0.85), M(0, -0.35, 0.1)), part(box(0.14, 0.14, 0.14), 0xe8e0d0, M(0, -0.75, 0.15))], a); arms.push(a); }
      break;
    }
    case 'golem': {
      add([part(box(1.0, 1.1, 0.6), c1, M(0, 1.5, 0), 0.08, 10), part(new THREE.TorusGeometry(0.45, 0.08, 4, 8, Math.PI), shade(c1, 0.9), M(0, 1.6, 0.3, 0, 0, 0)), part(box(0.6, 0.4, 0.4), shade(c1, 0.8), M(0, 0.9, 0))]);
      head = pivot(0, 2.2, 0.05);
      add([part(box(0.45, 0.45, 0.45), c1, M(0, 0.1, 0), 0.05, 11), part(box(0.1, 0.06, 0.02), c2, M(-0.1, 0.12, 0.23)), part(box(0.1, 0.06, 0.02), c2, M(0.1, 0.12, 0.23))], head);
      for (const s of [-1, 1]) { const a = pivot(s * 0.7, 1.9, 0); add([part(box(0.3, 1.0, 0.3), c1, M(0, -0.5, 0), 0.05, 12), part(box(0.4, 0.4, 0.4), shade(c1, 0.85), M(0, -1.1, 0))], a); arms.push(a); }
      for (const s of [-1, 1]) { const l = pivot(s * 0.28, 0.85, 0); add([part(box(0.32, 0.85, 0.32), shade(c1, 0.9), M(0, -0.42, 0))], l); legs.push(l); }
      break;
    }
    case 'moth': {
      hover = 1.2;
      add([part(box(0.14, 0.14, 0.7), c2, M(0, 0, 0)), part(sph(0.1, 5, 4), c1, M(0, 0.02, 0.4))]);
      head = add([part(cyl(0.01, 0.01, 0.35, 3), c2, M(0.06, 0.15, 0.5, 0.6, 0, 0.3)), part(cyl(0.01, 0.01, 0.35, 3), c2, M(-0.06, 0.15, 0.5, 0.6, 0, -0.3))]);
      for (const s of [-1, 1]) {
        const w = pivot(s * 0.07, 0.03, 0.05);
        add([part(new THREE.CircleGeometry(0.55, 6), c1, M(s * 0.5, 0, 0.15, -Math.PI / 2, 0, 0, 1, 1.2, 1)), part(new THREE.CircleGeometry(0.4, 6), shade(c1, 0.85), M(s * 0.38, -0.01, -0.35, -Math.PI / 2, 0, 0)), part(new THREE.CircleGeometry(0.1, 5), c2, M(s * 0.55, 0.01, 0.15, -Math.PI / 2, 0, 0))], w, VC_MAT_DS);
        wings.push(w);
      }
      break;
    }
    case 'humanoid': {
      const h = humanoid({ skin: 0xa07a60, hair: 0x2a1a10, outfit: c1, outfit2: c2, hat: 'hood' }, scale);
      root.remove(body);
      root.add(h.root);
      return { root, body: h.body, legs: [h.leftLeg, h.rightLeg], arms: [h.leftArm, h.rightArm], wings: [], head: h.head, hover: 0, humanoid: h };
    }
  }
  return { root, body, legs, arms, wings, head, hover };
}

/** First-person arm (right) holding a weapon. */
export function viewArm(skin: number, sleeve: number) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merge([part(box(0.11, 0.11, 0.5), sleeve, M(0, 0, 0.25)), part(box(0.1, 0.1, 0.12), skin, M(0, 0, -0.03))]), VC_MAT));
  return g;
}

/** A floating sign for signposts. */
export function signpost(): THREE.Mesh {
  return new THREE.Mesh(merge([
    part(box(0.15, 2.4, 0.15), 0x5a4030, M(0, 1.2, 0)),
    part(box(1.3, 0.28, 0.06), 0x8a6a40, M(0.45, 2.0, 0, 0, 0, 0.08)),
    part(box(1.3, 0.28, 0.06), 0x7a5a38, M(-0.45, 1.65, 0.05, 0, 0.6, -0.08)),
    part(box(1.1, 0.28, 0.06), 0x8a6a40, M(0.3, 1.3, -0.05, 0, -0.9, 0.05)),
  ]), VC_MAT);
}

export function dockMesh(length: number, width: number, height: number): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  for (let z = -length / 2; z < length / 2; z += 0.5) parts.push(part(box(width, 0.12, 0.45), (Math.round(z * 2) % 2) ? 0x7a6448 : 0x6a5440, M(0, height, z + 0.25)));
  for (let z = -length / 2; z <= length / 2; z += 4) for (const s of [-1, 1]) parts.push(part(cyl(0.15, 0.15, height + 6, 5), 0x4a3a2a, M(s * (width / 2 - 0.1), height - 3, z)));
  return new THREE.Mesh(merge(parts), VC_MAT);
}

export function itemPickupMesh(type: string, color = 0xa08060): THREE.Mesh {
  const p: THREE.BufferGeometry[] = [];
  switch (type) {
    case 'book': p.push(part(box(0.25, 0.06, 0.34), color === 0xa08060 ? 0x6a2a20 : color, M(0, 0.03, 0)), part(box(0.23, 0.05, 0.32), 0xe8e0c8, M(0.015, 0.03, 0))); break;
    case 'potion': p.push(part(cyl(0.06, 0.08, 0.16, 6), color, M(0, 0.08, 0)), part(cyl(0.025, 0.03, 0.06, 5), 0x8a6a40, M(0, 0.19, 0))); break;
    case 'ingredient': p.push(part(ico(0.08, 0), color, M(0, 0.06, 0))); break;
    case 'gold': p.push(part(cyl(0.05, 0.05, 0.02, 6), 0xd0b040, M(0, 0.01, 0)), part(cyl(0.05, 0.05, 0.02, 6), 0xd0b040, M(0.06, 0.01, 0.03))); break;
    case 'food': p.push(part(ico(0.1, 0), color === 0xa08060 ? 0xb08050 : color, M(0, 0.07, 0, 0, 0, 0, 1.4, 0.7, 1))); break;
    default: p.push(part(box(0.25, 0.15, 0.25), color, M(0, 0.075, 0)));
  }
  return new THREE.Mesh(merge(p), VC_MAT);
}
