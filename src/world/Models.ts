/** Props, buildings, rooms and furniture. People and creatures are in Bodies.ts; the kit is in Mesh.ts. */
import * as THREE from 'three';
import type { BuildingStyle, FurnitureKind, PropKind } from '../data/types';
import { Rng, hashString } from '../engine/math';
import type { SurfaceName } from '../render/materials';
import { creatureStatic, humanoid } from './Bodies';
import {
  M, TAU, VC_BASIC, VC_MAT, blade, boulderGeo, box, cone, cyl, gradient, hemi, ico, lathe, merge, part, shade, solid, sph, tube,
} from './Mesh';

export * from './Mesh';
export * from './Bodies';

// ───────────────────────── props (instanced) ─────────────────────────
export interface PropModel { geo: THREE.BufferGeometry; basic?: boolean; radius: number; height: number; collide: number }

/**
 * @param variant changes size and shape together (dungeon dressing)
 * @param look changes only the detail, keeping size and collision the same (exterior scatter)
 */
export function propGeometry(kind: PropKind, variant = 0, look = 0): PropModel {
  const r = new Rng(hashString(kind) + variant * 7919);
  const q = new Rng(hashString(kind) * 3 + variant * 7919 + look * 104729);
  switch (kind) {
    case 'mushroomTree': {
      const h = r.range(7, 11), capR = r.range(3.5, 5.5);
      const capCol = [0x7a4a9c, 0x3f8f8c, 0xa2588e, 0x5a68b8][(look + variant) % 4];
      const lx = q.range(-0.9, 0.9), lz = q.range(-0.9, 0.9), tall = h * [1, 0.86, 1.12][look % 3], R = capR * [1, 0.8, 1.15][look % 3];
      const parts = [
        gradient(part(tube([[0, -0.6, 0], [lx * 0.2, tall * 0.3, lz * 0.2], [lx, tall * 0.7, lz], [lx * 0.6, tall, lz * 0.6]], (t) => 0.5 + 0.75 * Math.pow(1 - t, 3) + 0.12 * Math.pow(t, 4), 9, 10), 0xffffff, undefined, 0.03, look, 'fungus'), 0, tall, 0x8f8a78, 0xd9cfbe),
        // ragged skirt, gills, cap
        gradient(part(lathe([[0.5, 0], [0.95, -0.55], [1.15, -1.1], [1.02, -1.0], [0.5, -0.1]], 11), 0xffffff, M(lx * 0.8, tall * 0.8, lz * 0.8, 0.1, 0, 0.08), 0.07, look + 3, 'fungus'), tall * 0.65, tall * 0.8, 0x9f8fa8, 0xd8ccc4),
      ];
      const cx = lx * 0.6, cz = lz * 0.6, tx = q.range(-0.12, 0.12), tz = q.range(-0.12, 0.12);
      const cap = lathe([[0.4, -0.35], [R * 0.55, -0.15], [R * 0.93, -0.62], [R, -0.5], [R * 0.985, -0.18], [R * 0.86, 0.45], [R * 0.62, 1.05], [R * 0.32, 1.42], [0, 1.55]], 22);
      parts.push(gradient(part(cap, 0xffffff, M(cx, tall, cz, tx, 0, tz), 0.09, look + 9, 'fungus'), tall - 0.6, tall + 1.3, shade(capCol, 0.42), shade(capCol, 1.25)));
      for (let i = 0; i < 26; i++) { // gills
        const a = (i / 26) * TAU, m = M(cx, tall, cz, tx, 0, tz).multiply(M(Math.sin(a) * R * 0.52, -0.42, Math.cos(a) * R * 0.52, 0.17, a, 0));
        parts.push(part(box(0.05, 0.42, R * 0.74), shade(capCol, 0.75), m, 0, 1, 'fungus'));
      }
      for (let i = 0; i < 11; i++) { // pale warts, a few alight
        const a = q.range(0, TAU), d = Math.sqrt(q.range(0.02, 0.62)), y = 1.5 * (1 - d * d * 1.05);
        const lit = i % 4 === 0;
        parts.push(part(hemi(q.range(0.16, 0.38), 8, 4), lit ? 0x6fe0d0 : 0xd8cfc6, M(cx, tall, cz, tx, 0, tz).multiply(M(Math.sin(a) * d * R, y - 0.02, Math.cos(a) * d * R, Math.cos(a) * d * 0.7, 0, -Math.sin(a) * d * 0.7, 1, 0.55, 1)), 0, 1, lit ? 'glow' : 'fungus'));
      }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + q.range(-0.3, 0.3), l = q.range(1.2, 2.2); parts.push(part(tube([[Math.sin(a) * 0.5, 0.9, Math.cos(a) * 0.5], [Math.sin(a) * l * 0.6, 0.35, Math.cos(a) * l * 0.6], [Math.sin(a) * l, -0.35, Math.cos(a) * l]], (t) => 0.34 * (1 - t * 0.75), 5, 6), 0x9a917e, undefined, 0, 1, 'fungus')); }
      for (let i = 0; i < 4; i++) { const a = q.range(0, TAU), y = tall * q.range(0.12, 0.5); parts.push(part(hemi(q.range(0.3, 0.55), 10, 4), shade(capCol, 0.9), M(lx * 0.3 + Math.sin(a) * 0.65, y, lz * 0.3 + Math.cos(a) * 0.65, 0.12, a, 0, 1, 0.45, 1.1), 0.02, i, 'fungus')); }
      return { geo: merge(parts), radius: capR * 1.2, height: h + 1, collide: 0.9 };
    }
    case 'mushroomSmall': {
      const h = r.range(0.6, 1.6);
      const capCol = [0x9a4f96, 0x3f9a8e, 0xb878a4, 0x6f62b8][(look + variant) % 4];
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 4; i++) {
        const k = i ? q.range(0.3, 0.7) : 1, H = h * k, R = H * q.range(0.38, 0.55), x = i ? q.range(-0.6, 0.6) : 0, z = i ? q.range(-0.6, 0.6) : 0, lx = q.range(-0.15, 0.15) * H, lz = q.range(-0.15, 0.15) * H;
        parts.push(gradient(part(tube([[x, -0.1, z], [x + lx * 0.3, H * 0.5, z + lz * 0.3], [x + lx, H, z + lz]], (t) => H * (0.12 - 0.05 * t), 5, 7), 0xffffff, undefined, 0, 1, 'fungus'), 0, H, 0x8a8272, 0xe0d8c8));
        parts.push(gradient(part(lathe([[0.01, -0.12 * R], [R * 0.9, -0.34 * R], [R, -0.18 * R], [R * 0.8, 0.32 * R], [R * 0.42, 0.62 * R], [0, 0.72 * R]], 13), 0xffffff, M(x + lx, H, z + lz, lz * 0.8, 0, -lx * 0.8), 0, 1, 'fungus'), H - 0.3 * R, H + 0.6 * R, shade(capCol, 0.5), shade(capCol, 1.5)));
      }
      return { geo: merge(parts), radius: h * 0.6, height: h * 1.4, collide: 0 };
    }
    case 'deadTree': {
      const h = r.range(4, 7);
      const parts: THREE.BufferGeometry[] = [];
      const limb = (p: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
        const mid = p.clone().addScaledVector(dir, len * 0.5).add(new THREE.Vector3(q.range(-0.12, 0.12) * len, q.range(-0.02, 0.1) * len, q.range(-0.12, 0.12) * len));
        const end = p.clone().addScaledVector(dir, len);
        parts.push(part(tube([p.toArray(), mid.toArray(), end.toArray()], (t) => rad * (1 - t * 0.68), depth ? 4 : 7, depth > 1 ? 4 : 7), depth ? 0x6b5f54 : 0x5c5047, undefined, 0, 1, 'wood'));
        if (depth >= 3) return;
        for (let i = 0; i < (depth ? 2 : 5); i++) {
          const t = depth ? q.range(0.45, 1) : q.range(0.4, 1), a = q.range(0, TAU);
          const nd = new THREE.Vector3(Math.cos(a), q.range(0.15, 0.7), Math.sin(a)).lerp(dir, 0.35).normalize();
          limb((t < 0.5 ? p.clone().lerp(mid, t * 2) : mid.clone().lerp(end, t * 2 - 1)), nd, len * q.range(0.34, 0.55), rad * 0.42, depth + 1);
        }
      };
      limb(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(q.range(-0.12, 0.12), 1, q.range(-0.12, 0.12)).normalize(), h, 0.3, 0);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; parts.push(part(tube([[Math.sin(a) * 0.12, 0.6, Math.cos(a) * 0.12], [Math.sin(a) * 0.5, 0.12, Math.cos(a) * 0.5], [Math.sin(a) * 0.95, -0.25, Math.cos(a) * 0.95]], (t) => 0.17 * (1 - t * 0.7), 4, 5), 0x5c5047, undefined, 0, 1, 'wood')); }
      return { geo: merge(parts), radius: 2, height: h, collide: 0.35 };
    }
    case 'pine': {
      const h = r.range(5, 9) * [1, 0.8, 1.2][look % 3];
      const col = [0x31493c, 0x3a5238, 0x33474a][(look + variant) % 3];
      const parts = [part(tube([[0, -0.3, 0], [q.range(-0.1, 0.1), h * 0.5, q.range(-0.1, 0.1)], [q.range(-0.25, 0.25), h, 0]], (t) => 0.24 * (1 - t * 0.9), 6, 7), 0x5a4638, undefined, 0, 1, 'wood')];
      const tiers = 9;
      for (let i = 0; i < tiers; i++) { // drooping boughs, thinner on the windward side
        const t = i / (tiers - 1), y = h * (0.22 + 0.74 * t), L = h * 0.3 * (1 - t * 0.82), n = 8 - Math.floor(t * 3);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * TAU + i * 0.7 + q.range(-0.2, 0.2), l = L * q.range(0.75, 1.1) * (1 + 0.22 * Math.cos(a));
          const g = new THREE.ConeGeometry(l * 0.34, l, 5, 2); g.translate(0, -l / 2, 0); g.scale(1, 1, 0.38);
          const m = M(0, y, 0, 0, a, 0).multiply(M(0, 0, 0, -1.95 + t * 0.25, 0, 0)).multiply(M(0, l, 0));
          parts.push(gradient(part(g, 0xffffff, m, l * 0.05, i * 9 + k, 'leaf'), y - l * 0.4, y + 0.1, shade(col, 0.7), shade(col, 1.35 + t * 0.4)));
        }
      }
      return { geo: merge(parts), radius: h * 0.3, height: h, collide: 0.35 };
    }
    case 'shrub': {
      const parts: THREE.BufferGeometry[] = [];
      const col = [0x5f6e3c, 0x74753e, 0x4a5c3c][look % 3];
      for (let i = 0; i < 34; i++) { const a = q.range(0, TAU), l = q.range(0.45, 1.0), tilt = q.range(0.15, 1.1); parts.push(gradient(part(blade(l, 0.075, 0.5), 0xffffff, M(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12, 0, a, 0).multiply(M(0, 0, 0, tilt)), 0, 1, 'leaf'), 0, 0.8, shade(col, 0.55), shade(col, 1.5))); }
      if (look === 1) for (let i = 0; i < 9; i++) parts.push(part(ico(0.035), 0xc86a50, M(q.range(-0.45, 0.45), q.range(0.4, 0.75), q.range(-0.45, 0.45)), 0, 1, 'leaf'));
      return { geo: merge(parts), radius: 1, height: 0.9, collide: 0 };
    }
    case 'rock': {
      const s = r.range(0.5, 1.4);
      const c = [0x7d786f, 0x6d6a64, 0x8a847a][(look + variant) % 3];
      const parts = [gradient(part(boulderGeo(s, 2, look * 13 + variant * 7 + 1), 0xffffff, M(0, s * 0.22, 0, 0, q.range(0, 6), q.range(-0.2, 0.2), 1, 0.68, 1.1), 0, 1, 'rock'), -0.1, s * 0.8, shade(c, 0.6), shade(c, 1.15))];
      for (let i = 0; i < 3; i++) { const k = s * q.range(0.12, 0.3), a = q.range(0, TAU); parts.push(part(boulderGeo(k, 1, i + look * 5), shade(c, 0.95), M(Math.sin(a) * s * 1.15, k * 0.3, Math.cos(a) * s * 1.2), 0, 1, 'rock')); }
      return { geo: merge(parts), radius: s, height: s, collide: s > 1 ? s * 0.8 : 0 };
    }
    case 'boulder': {
      const s = r.range(2, 4);
      const c = [0x8a857c, 0x787268, 0x979086][(look + variant) % 3];
      return {
        geo: merge([
          gradient(part(boulderGeo(s, 4, look * 17 + variant * 7 + 3, 0.3), 0xffffff, M(0, s * 0.4, 0, 0, q.range(0, 6), q.range(-0.15, 0.15), 1.15, 0.85, 1), 0, 1, 'rock'), -0.4, s * 1.2, shade(c, 0.55), shade(c, 1.15)),
          part(boulderGeo(s * 0.36, 3, look * 5 + 40, 0.3), shade(c, 0.9), M(s * 0.95, s * 0.12, s * 0.45), 0, 1, 'rock'),
        ]), radius: s * 1.4, height: s * 1.4, collide: s * 0.95,
      };
    }
    case 'saltCrystal': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 11; i++) {
        const big = i < 4, hh = big ? r.range(2.2, 4.8) : q.range(0.5, 1.5), a = (i / (big ? 4 : 7)) * TAU + q.range(-0.4, 0.4), d = big ? q.range(0.05, 0.6) : q.range(0.7, 1.35), w = hh * q.range(0.1, 0.15) + 0.06;
        const g = new THREE.CylinderGeometry(w * 0.86, w, hh, 6, 1); const tip = new THREE.ConeGeometry(w * 0.86, w * 2.1, 6, 1);
        const m = M(Math.sin(a) * d, -0.2, Math.cos(a) * d, Math.cos(a) * (big ? 0.24 : 0.5) * d, q.range(0, 1), -Math.sin(a) * (big ? 0.24 : 0.5) * d);
        const lo = 0x9a3a3e, hi = [0xf0c8c4, 0xe6a29c, 0xf6dcd6][i % 3];
        parts.push(gradient(part(g, 0xffffff, m.clone().multiply(M(0, hh / 2, 0)), 0, 1, 'crystal'), 0, hh, lo, hi), part(tip, hi, m.clone().multiply(M(0, hh + w * 1.05, 0)), 0, 1, 'crystal'));
      }
      parts.push(part(boulderGeo(1.1, 2, look + 5), 0xb88a84, M(0, -0.25, 0, 0, 0, 0, 1.3, 0.45, 1.3), 0, 1, 'rock'));
      return { geo: merge(parts), radius: 1.6, height: 4, collide: 0.9 };
    }
    case 'bone': {
      const len = r.range(2, 5), c = 0xd8ceb4;
      const parts = [part(tube([[-len / 2, 0.16, 0], [0, 0.34, 0.1], [len / 2, 0.16, 0]], (t) => 0.15 + 0.16 * Math.pow(Math.abs(t - 0.5) * 2, 3), 9, 9), c, undefined, 0.012, look, 'bone')];
      for (const s of [-1, 1]) for (const z of [-0.17, 0.17]) parts.push(part(new THREE.SphereGeometry(0.25, 10, 8), c, M(s * (len / 2 + 0.05), 0.18, z), 0.012, look, 'bone'));
      return { geo: merge(parts), radius: len / 2, height: 0.6, collide: 0 };
    }
    case 'ribArch': {
      const R = r.range(14, 24);
      const arc = Math.PI * r.range(0.55, 0.95);
      return { geo: merge([ribGeometry(R, 1.4, arc, 7).applyMatrix4(M(-R, -2, 0))]), radius: R, height: R, collide: 1.6 };
    }
    case 'vertebra': {
      const c = 0xd6ccb2, parts = [part(lathe([[0.01, 0], [3.3, 0], [3.5, 0.5], [2.75, 1.7], [3.3, 3.0], [3.1, 3.5], [0.01, 3.3]], 20), c, undefined, 0.1, look, 'bone')];
      parts.push(part(tube([[0, 2.6, -0.6], [0, 5.2, -1.3], [0, 7.4, -2.8]], (t) => 1.05 * (1 - t * 0.72), 8, 9, 0.5), c, undefined, 0.05, look, 'bone'));
      for (const s of [-1, 1]) parts.push(part(tube([[s * 2.3, 2.4, 0], [s * 4.4, 3.3, -0.4], [s * 6.0, 3.0, -1.4]], (t) => 0.9 * (1 - t * 0.66), 7, 8, 0.6), c, undefined, 0.05, look, 'bone'));
      return { geo: merge(parts), radius: 6, height: 7, collide: 3.2 };
    }
    case 'grass': { // tall seeding tufts that stand above the ground cover
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 12; i++) { const a = q.range(0, TAU), l = q.range(0.5, 1.15); parts.push(gradient(part(blade(l, 0.022, q.range(0.25, 0.8)), 0xffffff, M(q.range(-0.1, 0.1), -0.03, q.range(-0.1, 0.1), 0, a, 0), 0, 1, 'plain'), 0, 1, 0x4a4a4a, 0xffffff)); }
      for (let i = 0; i < 4; i++) { const a = q.range(0, TAU), l = q.range(0.9, 1.3), m = M(0, 0, 0, 0, a, 0).multiply(M(0, 0, 0, 0.16)); parts.push(part(cyl(0.006, 0.01, l, 3), 0xb0a080, m.clone().multiply(M(0, l / 2, 0)), 0, 1, 'plain'), part(sph(0.03, 5, 4), 0xe0c898, m.clone().multiply(M(0, l, 0, 0, 0, 0, 1, 3, 1)), 0, 1, 'plain')); }
      return { geo: merge(parts), radius: 0.6, height: 1.2, collide: 0 };
    }
    case 'kelp': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 9; i++) { const a = q.range(0, TAU), l = q.range(0.5, 1.2), x = q.range(-0.35, 0.35), z = q.range(-0.35, 0.35); parts.push(part(tube([[x, 0.03, z], [x + Math.sin(a) * l * 0.4, 0.07, z + Math.cos(a) * l * 0.4 + 0.1], [x + Math.sin(a) * l, 0.02, z + Math.cos(a) * l]], (t) => 0.06 * (1 - t * 0.6), 6, 4, 0.3), q.pick([0x4a4a20, 0x5a4a1e, 0x38421e]), undefined, 0, 1, 'flesh')); }
      for (let i = 0; i < 5; i++) parts.push(part(sph(0.045, 7, 5), 0x6a5a26, M(q.range(-0.5, 0.5), 0.06, q.range(-0.5, 0.5)), 0, 1, 'flesh'));
      return { geo: merge(parts), radius: 0.9, height: 0.12, collide: 0 };
    }
    case 'reed':
    case 'pale-reed': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 12; i++) {
        const h = q.range(0.8, 1.9), a = q.range(0, TAU), m = M(q.range(-0.25, 0.25), 0, q.range(-0.25, 0.25), 0, a, 0).multiply(M(0, 0, 0, q.range(0, 0.18)));
        parts.push(gradient(part(cyl(0.008, 0.016, h, 4), 0xffffff, m.clone().multiply(M(0, h / 2, 0)), 0, 1, 'plain'), 0, h, 0x7a7650, 0xe6dfc6));
        if (i % 2) parts.push(part(sph(0.035, 6, 5), 0xf0e8d8, m.clone().multiply(M(0, h, 0, 0, 0, 0, 1, 3.6, 1)), 0, 1, 'cloth')); else parts.push(part(blade(h * 0.6, 0.02, 0.6), 0xbfb98e, m, 0, 1, 'plain'));
      }
      return { geo: merge(parts), radius: 0.4, height: 1.8, collide: 0 };
    }
    case 'glowcap': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 8; i++) {
        const h = q.range(0.12, 0.4), x = q.range(-0.28, 0.28), z = q.range(-0.28, 0.28), R = h * 0.42;
        parts.push(part(cyl(0.012, 0.022, h, 6), 0x7ab8a0, M(x, h / 2, z), 0, 1, 'fungus'));
        parts.push(part(lathe([[0.004, -R * 0.1], [R, -R * 0.35], [R * 0.85, R * 0.25], [0, R * 0.75]], 10), 0x4fe8b0, M(x, h, z), 0, 1, 'glow'));
      }
      return { geo: merge(parts), radius: 0.4, height: 0.4, collide: 0 };
    }
    case 'saltbloom': {
      const parts: THREE.BufferGeometry[] = [];
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + ring * 0.45; parts.push(gradient(part(new THREE.OctahedronGeometry(0.1, 0), 0xffffff, M(0, 0.1, 0, 0, a, 0).multiply(M(0, 0, 0, 0.95 - ring * 0.5)).multiply(M(0, 0.17, 0, 0, 0, 0, 0.7, 2.1, 0.28)), 0, 1, 'crystal'), 0.05, 0.4, 0xc85a6a, 0xffe6ea)); }
      parts.push(part(ico(0.06, 1), 0xff5a78, M(0, 0.24, 0), 0, 1, 'glow'));
      return { geo: merge(parts), radius: 0.35, height: 0.45, collide: 0 };
    }
    case 'bloodmoss': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 26; i++) { const a = q.range(0, TAU), d = Math.sqrt(q.float()) * 0.45; parts.push(part(ico(q.range(0.05, 0.13), 1), q.pick([0x7a1418, 0x9c2020, 0x5c1014]), M(Math.sin(a) * d, 0.03 + 0.12 * (1 - d), Math.cos(a) * d, 0, 0, 0, 1, 0.7, 1), 0.015, i, 'leaf')); }
      for (let i = 0; i < 7; i++) { const a = q.range(0, TAU), d = q.range(0, 0.35), x = Math.sin(a) * d, z = Math.cos(a) * d; parts.push(part(cyl(0.004, 0.006, 0.2, 3), 0xb04038, M(x, 0.2, z)), part(sph(0.02, 5, 4), 0xff6a50, M(x, 0.31, z), 0, 1, 'glow')); }
      return { geo: merge(parts), radius: 0.5, height: 0.35, collide: 0 };
    }
    case 'wreck': return { geo: wreckGeometry(), radius: 9, height: 10, collide: 0 };
  }
  return { geo: merge([part(box(1, 1, 1), 0xff00ff)]), radius: 1, height: 1, collide: 0 };
}

/** One titan rib: a tapering, slightly flattened arch with worn knuckles where it meets the ground. */
export function ribGeometry(R: number, thick: number, arc: number, seed: number): THREE.BufferGeometry {
  const pts: [number, number, number][] = [], n = 18, r = new Rng(seed);
  for (let i = 0; i <= n; i++) { const a = (i / n) * arc, w = 1 + 0.012 * Math.sin(a * 3 + seed) + r.range(-0.003, 0.003); pts.push([Math.cos(a) * R * w, Math.sin(a) * R * w, Math.sin(a * 2 + seed) * thick * 0.5]); }
  const broken = arc < Math.PI * 0.97;
  const g = tube(pts, (t) => thick * (0.8 + 0.35 * Math.pow(Math.abs(t - 0.5) * 2, 2)) * (broken ? 1 - 0.45 * Math.pow(t, 6) : 1) * (1 + 0.05 * Math.sin(t * 60)), 54, 14, 0.68);
  return gradient(part(g, 0xffffff, undefined, thick * 0.035, seed, 'bone'), 0, R * 0.8, 0x9c8f74, 0xe6dec8);
}

/** The Grey Mercy: a broken hull with bare frames, a snapped mast and torn sail. Footprint about 4 x 14 m. */
function wreckGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], r = new Rng(3), heel = M(0, 0.2, 0, 0.1, 0, 0.3);
  const beam = (t: number) => 2.4 * Math.sin(Math.min(1, 0.22 + t * 1.5) * Math.PI * 0.5) * (1 - Math.pow(t, 5) * 0.35);
  for (let i = 0; i <= 13; i++) { // ribs of the ship
    const t = i / 13, z = -7 + t * 14, w = beam(t), h = 2.2 + 0.8 * Math.pow(Math.abs(t - 0.4) * 1.6, 2), cut = i > 7 ? r.range(0.75, 1.1) : 1;
    for (const s of [-1, 1]) parts.push(part(tube([[0, -0.6, z], [s * w * 0.75, -0.2, z], [s * w, h * 0.5 * cut, z], [s * w * 0.95, h * cut, z]], () => 0.11, 8, 5), 0x4c3e30, heel, 0, 1, 'wood'));
  }
  for (const s of [-1, 1]) for (let row = 0; row < 7; row++) for (let i = 0; i < 6; i++) { // strakes, with holes
    if (r.chance(row > 4 ? 0.45 : 0.14) || (s > 0 && i > 3 && row > 1 && r.chance(0.6))) continue;
    const t0 = i / 6, t1 = (i + 1) / 6, y = -0.3 + row * 0.4, w = (t: number) => beam(t) * (0.74 + 0.27 * Math.min(1, row / 4)) + 0.1;
    const a = new THREE.Vector3(s * w(t0), y, -7 + t0 * 14), b = new THREE.Vector3(s * w(t1), y + r.range(-0.03, 0.03), -7 + t1 * 14), d = b.clone().sub(a), len = d.length();
    parts.push(part(box(0.07, 0.37, len + 0.05), r.pick([0x5e4c3a, 0x54453a, 0x695542]), heel.clone().multiply(M((a.x + b.x) / 2, y, (a.z + b.z) / 2, 0, Math.atan2(d.x, d.z), s * -0.12)), 0, 1, 'wood'));
  }
  for (let i = 0; i < 12; i++) if (!r.chance(0.3)) parts.push(part(box(beam(i / 13) * 1.8, 0.07, 0.4), 0x6a5846, heel.clone().multiply(M(0, 1.7, -6.4 + i * 0.52)), 0, 1, 'wood'));
  parts.push(part(tube([[0.1, 0, -1], [0.7, 4.5, -1.3], [1.6, 8.4, -1.4]], (t) => 0.22 * (1 - t * 0.35), 8, 8), 0x5e4c3a, undefined, 0, 1, 'wood'));
  parts.push(part(tube([[-1.4, 6.2, -1.3], [1.2, 6.6, -1.3], [3.6, 6.1, -1.5]], () => 0.09, 6, 6), 0x5e4c3a, undefined, 0, 1, 'wood'));
  const sail = new THREE.PlaneGeometry(3.6, 3.4, 9, 9), sp = sail.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), dn = (1.7 - y) / 3.4; sp.setXYZ(i, x * (1 - dn * 0.35), y + (dn > 0.9 ? r.range(-0.7, 0.3) : 0), Math.sin(x * 2.1) * 0.22 * dn + dn * 0.5); }
  const back = sail.clone(); back.index!.array.reverse();
  for (const g of [sail, back]) parts.push(part(g, 0x9a917e, M(1.4, 4.6, -1.2, 0, 0, -0.03), 0, 1, 'cloth'));
  parts.push(part(box(1.0, 0.9, 1.0), 0x6a5a40, M(-1.9, 0.5, 5.2, 0.1, 0.5, 0.05), 0, 1, 'planks'), part(cyl(0.38, 0.38, 0.95, 12), 0x6a5038, M(-2.9, 0.35, 3.2, 1.5, 0.4, 0), 0, 1, 'planks'));
  return merge(parts);
}

/** Tint of the tall seeding tufts per region id (instance colour multiplies the pale tuft). */
export const GRASS_TINT: Record<string, number> = { shore: 0xb0ad70, salt: 0xd8a898, weald: 0x7a9aa8, ribs: 0xb8b08a, heart: 0x8a3c38 };

// ───────────────────────── buildings ─────────────────────────
export interface BuildingModel { group: THREE.Group; doorLocal: THREE.Vector3 | null }

/** Triangular gable wall in the YZ plane, `t` thick along x. */
function gable(depth: number, rise: number, t: number): THREE.BufferGeometry {
  const s = new THREE.Shape(); s.moveTo(-depth / 2, 0); s.lineTo(depth / 2, 0); s.lineTo(0, rise); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); g.rotateY(Math.PI / 2); g.deleteAttribute('uv');
  return g;
}

function buildParts(style: BuildingStyle, w: number, d: number, h: number, color: number | undefined, hasDoor: boolean, g: THREE.Group): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [], r = new Rng(Math.round(w * 131 + d * 37 + h * 11) + (color ?? 0));
  const add = (geo: THREE.BufferGeometry, col: number, m: THREE.Matrix4, surf: SurfaceName, jitter = 0) => { parts.push(part(geo, col, m, jitter, 1 + parts.length, surf)); };
  const TIMBER = 0x4e3d2e;
  const beam = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t = 0.2, col = TIMBER) => {
    const a = new THREE.Vector3(x0, y0, z0), v = new THREE.Vector3(x1, y1, z1).sub(a), len = v.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    add(box(t, len, t), col, new THREE.Matrix4().compose(a.addScaledVector(v, len / 2), q, new THREE.Vector3(1, 1, 1)), 'wood');
  };
  const door = (dw = 1.2, dh = 2.1, z = d / 2, arch = false, col = 0x4a3424) => {
    if (!hasDoor) return;
    add(box(dw, dh, 0.12), col, M(0, dh / 2, z + 0.02), 'planks');
    for (const y of [0.45, dh - 0.4]) add(box(dw * 0.92, 0.09, 0.05), 0x3a3836, M(0, y, z + 0.1), 'metal');
    add(new THREE.TorusGeometry(0.08, 0.018, 6, 12), 0x6a6258, M(dw * 0.3, dh * 0.48, z + 0.13), 'metal');
    if (arch) {
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; add(box(0.3, 0.26, 0.42), 0x8a8274, M(Math.cos(a) * (dw / 2 + 0.16), dh + Math.sin(a) * (dw / 2 + 0.12) * 0.75, z + 0.06, 0, 0, a), 'rock', 0.012); }
      add(cyl(dw / 2, dw / 2, 0.12, 18), col, M(0, dh, z + 0.02, Math.PI / 2, 0, 0, 1, 1, 0.75), 'planks');
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) add(box(0.3, dh / 6 - 0.02, 0.42), 0x8a8274, M(s * (dw / 2 + 0.16), (i + 0.5) * dh / 6, z + 0.06), 'rock', 0.012);
    } else {
      for (const s of [-1, 1]) add(box(0.18, dh + 0.1, 0.26), TIMBER, M(s * (dw / 2 + 0.09), dh / 2, z + 0.05), 'wood');
      add(box(dw + 0.62, 0.22, 0.32), TIMBER, M(0, dh + 0.14, z + 0.07), 'wood');
    }
    add(box(dw + 0.5, 0.16, 0.7), 0x7a7268, M(0, 0.04, z + 0.4), 'rock', 0.02);
  };
  /** A window with frame, mullions and shutters; `lit` panes glow faintly from the hearth inside. */
  const window = (x: number, y: number, z: number, ry: number, ww = 0.7, wh = 0.8, shutters = true, stone = false) => {
    const at = (m: THREE.Matrix4) => M(x, y, z, 0, ry, 0).multiply(m);
    add(box(ww, wh, 0.06), 0x6a3c14, at(M(0, 0, 0.0)), 'glow');
    const fc = stone ? 0x8a8274 : TIMBER, fs: SurfaceName = stone ? 'rock' : 'wood';
    for (const s of [-1, 1]) { add(box(0.11, wh + 0.2, 0.18), fc, at(M(s * (ww / 2 + 0.04), 0, 0.05)), fs); add(box(ww + 0.3, 0.11, s < 0 ? 0.3 : 0.18), fc, at(M(0, s * (wh / 2 + 0.05), 0.07)), fs); }
    add(box(0.05, wh, 0.05), 0x3a2c20, at(M(0, 0, 0.05)), 'wood'); add(box(ww, 0.05, 0.05), 0x3a2c20, at(M(0, 0.04, 0.05)), 'wood');
    if (shutters) for (const s of [-1, 1]) add(box(ww * 0.52, wh * 1.02, 0.05), 0x54604e, at(M(s * (ww * 0.78 + 0.08), 0, 0.12, 0, s * -0.25, 0)), 'planks');
  };
  /** Pitched roof, ridge along x. */
  const roof = (y: number, rise: number, over: number, surf: SurfaceName, col: number, thick: number, wall: number, wallSurf: SurfaceName) => {
    const half = d / 2 + over, ang = Math.atan2(rise, d / 2), drop = Math.tan(ang) * over, len = Math.hypot(half, rise + drop);
    for (const s of [-1, 1]) {
      const rows = surf === 'thatch' ? 1 : Math.round(len / 0.34);
      if (surf === 'thatch') {
        const slab = new THREE.BoxGeometry(w + over * 2, thick, len, 10, 1, 6);
        add(slab, col, M(0, y + (rise - drop) / 2 + thick * 0.45, s * half / 2, s * ang, 0, 0), surf, 0.05);
        add(new THREE.BoxGeometry(w + over * 2.1, thick * 0.9, 0.3, 10, 1, 1), shade(col, 0.72), M(0, y - drop + thick * 0.18, s * (half - 0.06), s * ang, 0, 0), surf, 0.05);
      } else for (let i = 0; i < rows; i++) { // shingle courses
        const t = (i + 0.5) / rows;
        add(new THREE.BoxGeometry(w + over * 2, 0.07, len / rows + 0.1, Math.round(w * 1.6), 1, 1), shade(col, r.range(0.82, 1.12)), M(0, y + rise - (rise + drop) * t + 0.09, s * half * t, s * (ang - 0.1), 0, 0), surf, 0.02);
      }
      for (const e of [-1, 1]) beam(e * (w / 2 + over * 0.8), y - drop - 0.05, s * half, e * (w / 2 + over * 0.8), y + rise + 0.22, s * -0.25, 0.15);
      for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.round(w / 0.9)) beam(x, y - drop * 0.9, s * (half - 0.12), x, y + 0.05, s * d / 2 * 0.98, 0.1);
      parts.push(part(gable(d, rise, 0.2), wall, M(s * (w / 2 - 0.1), y - 0.02, 0), 0, 1, wallSurf));
      beam(s * (w / 2 + 0.03), y, 0, s * (w / 2 + 0.03), y + rise, 0, 0.18); beam(s * (w / 2 + 0.03), y, -d / 2, s * (w / 2 + 0.03), y, d / 2, 0.2);
    }
    add(cyl(thick * 0.55 + 0.08, thick * 0.55 + 0.08, w + over * 2.1, 8), shade(col, 0.8), M(0, y + rise + thick * 0.55, 0, 0, 0, Math.PI / 2), surf, 0.03);
  };
  const footing = (fh = 0.45) => {
    for (const s of [-1, 1]) {
      for (let x = -w / 2; x < w / 2; x += 0.7) add(boulderGeo(0.42, 1, parts.length), r.pick([0x7a746a, 0x6e695f, 0x878075]), M(x + 0.35, fh * 0.35, s * d / 2, 0, r.range(0, 3), 0, 1, 0.85, 0.55), 'rock');
      for (let z = -d / 2; z < d / 2; z += 0.7) add(boulderGeo(0.42, 1, parts.length), r.pick([0x7a746a, 0x6e695f, 0x878075]), M(s * w / 2, fh * 0.35, z + 0.35, 0, r.range(0, 3), 0, 0.55, 0.85, 1), 'rock');
    }
  };
  const chimney = (x: number, z: number, top: number) => {
    add(box(0.85, top, 0.8), 0x7e776c, M(x, top / 2, z), 'masonry');
    add(box(1.05, 0.2, 1.0), 0x6c665d, M(x, top, z), 'rock', 0.02);
    for (const s of [-1, 1]) add(cyl(0.14, 0.17, 0.45, 9), 0x7a4a36, M(x + s * 0.2, top + 0.3, z), 'plaster');
  };
  switch (style) {
    case 'hut':
    case 'tavern': {
      const wall = color ?? 0x7d6850, wh = h * 0.62, tav = style === 'tavern';
      add(box(w - 0.1, wh, d - 0.1), wall, M(0, wh / 2, 0), 'planks');
      if (tav) { // plastered upper half between dark timbers
        add(box(w - 0.02, wh * 0.52, d - 0.02), 0xb0a084, M(0, wh * 0.74, 0), 'plaster');
        for (const s of [-1, 1]) { beam(-w / 2, wh * 0.48, s * d / 2, w / 2, wh * 0.48, s * d / 2, 0.22); beam(s * w / 2, wh * 0.48, -d / 2, s * w / 2, wh * 0.48, d / 2, 0.22); for (let x = -w / 2 + 2; x < w / 2 - 1; x += 2) { beam(x, wh * 0.48, s * d / 2, x, wh, s * d / 2, 0.15); beam(x, wh * 0.5, s * d / 2, x + 1, wh * 0.98, s * d / 2, 0.11); } }
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) beam(sx * w / 2, -0.3, sz * d / 2, sx * w / 2, wh + 0.05, sz * d / 2, 0.28);
      for (const s of [-1, 1]) beam(-w / 2 - 0.2, wh, s * d / 2, w / 2 + 0.2, wh, s * d / 2, 0.22);
      footing();
      roof(wh, h * 0.52, 0.55, tav ? 'wood' : 'thatch', tav ? 0x5d4a3a : 0x9a8556, tav ? 0.12 : 0.34, tav ? 0xa8987c : wall, tav ? 'plaster' : 'planks');
      window(w * 0.31, wh * 0.56, d / 2, 0, 0.7, 0.75); window(-w * 0.31, wh * 0.56, d / 2, 0, 0.7, 0.75);
      window(w / 2, wh * 0.56, 0, Math.PI / 2, 0.7, 0.75); window(-w / 2, wh * 0.56, 0, -Math.PI / 2, 0.7, 0.75);
      chimney(-w * 0.32, -d * 0.24, h * 1.22);
      if (tav) {
        beam(w * 0.14, 2.75, d / 2, w * 0.14, 2.75, d / 2 + 1.3, 0.11); beam(w * 0.14, 2.2, d / 2 + 0.05, w * 0.14, 2.7, d / 2 + 0.6, 0.08);
        add(box(0.07, 0.75, 1.0), 0x7a4a2a, M(w * 0.14, 2.2, d / 2 + 0.8), 'planks'); add(new THREE.TorusGeometry(0.22, 0.05, 6, 14, 4), 0xd8c8a0, M(w * 0.14 + 0.05, 2.2, d / 2 + 0.8, 0, Math.PI / 2, 0), 'bone');
        for (let i = 0; i < 3; i++) add(lathe([[0.3, 0], [0.38, 0.3], [0.38, 0.6], [0.3, 0.92], [0.01, 0.92]], 14), 0x6e5238, M(w / 2 - 0.6 - i * 0.2, i === 2 ? 0.92 : 0, d / 2 + 0.55 + (i % 2) * 0.8), 'planks');
      } else {
        // a fishing hamlet: drying line, stacked wood, a net
        for (let i = 0; i < 8; i++) add(cyl(0.09, 0.09, 0.8, 7), 0x6a5440, M(w / 2 + 0.42, 0.12 + Math.floor(i / 3) * 0.18, -d * 0.3 + (i % 3) * 0.2 + Math.floor(i / 3) * 0.1, 0, 0, Math.PI / 2), 'wood');
        beam(-w / 2 - 0.1, wh * 0.85, d * 0.4, -w / 2 - 0.1, wh * 0.85, -d * 0.4, 0.06);
        for (let i = 0; i < 6; i++) add(sph(0.07, 6, 5), 0x8a8478, M(-w / 2 - 0.12, wh * 0.85 - 0.22, d * (0.3 - i * 0.12), 0, 0, 0, 0.5, 2.6, 1.1), 'chitin');
      }
      door();
      break;
    }
    case 'stone':
    case 'fort': {
      const wall = color ?? (style === 'fort' ? 0x8a8478 : 0x9a9488);
      add(box(w, h, d), wall, M(0, h / 2, 0), 'masonry');
      add(box(w + 0.3, 0.5, d + 0.3), shade(wall, 0.75), M(0, 0.1, 0), 'rock');
      add(box(w + 0.24, 0.22, d + 0.24), shade(wall, 0.85), M(0, h * 0.55, 0), 'rock');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let y = 0; y < h - 0.2; y += 0.5) add(box(Math.round(y * 2) % 2 ? 0.75 : 0.5, 0.46, Math.round(y * 2) % 2 ? 0.5 : 0.75), shade(wall, r.range(0.78, 1.02)), M(sx * (w / 2 - 0.2), y + 0.25, sz * (d / 2 - 0.2)), 'rock', 0.015);
      if (style === 'fort') {
        add(box(w + 0.7, 0.35, d + 0.7), shade(wall, 0.8), M(0, h + 0.1, 0), 'rock');
        const merlon = (x: number, z: number) => { add(box(0.85, 1.0, 0.85), shade(wall, r.range(0.85, 1.05)), M(x, h + 0.75, z), 'masonry'); add(box(0.95, 0.12, 0.95), shade(wall, 0.75), M(x, h + 1.3, z), 'rock'); };
        for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.round(w / 1.7)) { merlon(x, d / 2); merlon(x, -d / 2); }
        for (let z = -d / 2 + 1.7; z < d / 2 - 1; z += 1.7) { merlon(w / 2, z); merlon(-w / 2, z); }
        for (const s of [-1, 1]) { // hanging banners
          const b = new THREE.PlaneGeometry(1.3, 3.4, 4, 8), bp = b.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i); bp.setXYZ(i, x, y < -1.6 ? y + (0.65 - Math.abs(x)) * -0.5 : y, 0.05 * Math.sin(x * 5 + y)); }
          add(b, 0x7a241e, M(s * w * 0.3, h * 0.62, d / 2 + 0.3), 'cloth'); beam(s * w * 0.3 - 0.8, h * 0.62 + 1.72, d / 2 + 0.3, s * w * 0.3 + 0.8, h * 0.62 + 1.72, d / 2 + 0.3, 0.08);
          add(new THREE.TorusGeometry(0.28, 0.05, 5, 16), 0xc8a860, M(s * w * 0.3, h * 0.66, d / 2 + 0.37), 'metal');
        }
        beam(w / 2 - 0.5, h, -d / 2 + 0.5, w / 2 - 0.5, h + 4.8, -d / 2 + 0.5, 0.12);
        const f = new THREE.PlaneGeometry(1.9, 1.1, 8, 2), fp = f.attributes.position as THREE.BufferAttribute; for (let i = 0; i < fp.count; i++) fp.setZ(i, 0.12 * Math.sin(fp.getX(i) * 3.4)); const f2 = f.clone(); f2.index!.array.reverse();
        for (const g2 of [f, f2]) add(g2, 0x7a241e, M(w / 2 + 0.5, h + 4.1, -d / 2 + 0.5), 'cloth');
      } else {
        roof(h, h * 0.42, 0.4, 'rock', 0x5a5a62, 0.12, wall, 'masonry');
        chimney(w * 0.33, -d * 0.22, h * 1.5);
      }
      for (const sx of [-1, 1]) window(sx * w * 0.31, h * 0.36, d / 2 + 0.02, 0, 0.65, 0.95, false, true);
      if (h > 5.5) for (const x of [-0.3, 0, 0.3]) window(x * w, h * 0.77, d / 2 + 0.02, 0, 0.55, 0.8, false, true);
      window(w / 2 + 0.02, h * 0.36, 0, Math.PI / 2, 0.65, 0.95, false, true); window(-w / 2 - 0.02, h * 0.36, 0, -Math.PI / 2, 0.65, 0.95, false, true);
      door(1.3, 2.1, d / 2 + 0.03, true);
      break;
    }
    case 'tent': {
      const fab = color ?? 0x8070a0, R = Math.max(w, d) * 0.62, n = 10;
      const pts: [number, number][] = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([R * (Math.pow(1 - t, 1.55) * 0.93 + 0.07), h * t]); }
      const skin = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n * 3), sp = skin.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), a = Math.atan2(z, x), k = 1 - 0.07 * Math.abs(Math.sin(a * n / 2)) * (1 - y / h); sp.setXYZ(i, x * k, y - 0.05 * Math.abs(Math.sin(a * n / 2)), z * k); }
      parts.push(gradient(part(skin, 0xffffff, undefined, 0.02, 2, 'cloth'), 0, h, shade(fab, 0.65), shade(fab, 1.2)));
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.31; beam(Math.sin(a) * R, 0, Math.cos(a) * R, Math.sin(a) * 0.12 * -1, h * 1.14, Math.cos(a) * 0.12 * -1, 0.07); if (Math.cos(a) < 0.9) { add(cyl(0.012, 0.012, 1.7, 3), 0xb0a484, M(Math.sin(a) * (R + 0.5), 0.5, Math.cos(a) * (R + 0.5), 0, a, 0).multiply(M(0, 0, 0, -0.85)), 'cloth'); add(cyl(0.03, 0.02, 0.4, 5), TIMBER, M(Math.sin(a) * (R + 1.1), 0.05, Math.cos(a) * (R + 1.1)), 'wood'); } }
      parts.push(part(lathe([[R * 0.985, 0.0], [R * 0.99, 0.28], [R * 0.93, 0.33]], 30), 0xc0a870, M(0, 0.03, 0), 0, 1, 'cloth'));
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; add(ico(0.06, 1), i % 2 ? 0x5fd8c0 : 0xd8c8a8, M(Math.sin(a) * R * 0.42, h * 0.52, Math.cos(a) * R * 0.42), i % 2 ? 'glow' : 'bone'); }
      if (hasDoor) {
        const z = Math.max(w, d) * 0.5;
        add(box(1.25, 1.95, 0.5), 0x120c12, M(0, 0.97, z - 0.22, -0.3), 'cloth');
        for (const s of [-1, 1]) { beam(s * 0.72, 0, z + 0.14, s * 0.62, 2.15, z - 0.42, 0.11); add(box(0.5, 1.9, 0.06), shade(fab, 1.1), M(s * 0.88, 0.95, z + 0.02, -0.28, s * 0.5, 0), 'cloth', 0.03); }
        beam(-0.85, 2.12, z - 0.4, 0.85, 2.12, z - 0.4, 0.12);
      }
      break;
    }
    case 'tower': {
      const wall = color ?? 0x7a7268, r0 = Math.max(w, d) / 2, light = h > 15, wooden = color === 0x6a4a3a;
      if (wooden) { // salt rig: an open timber derrick around a bucket chain
        const lv = 4;
        for (let i = 0; i < lv; i++) { const y0 = (i / lv) * h, y1 = ((i + 1) / lv) * h, a = r0 * (1 - 0.5 * i / lv), b = r0 * (1 - 0.5 * (i + 1) / lv); for (const s of [-1, 1]) for (const t of [-1, 1]) { beam(s * a, y0, t * a, s * b, y1, t * b, 0.26, wall); beam(s * a, y0, t * a, -s * b, y1, t * b, 0.12, wall); beam(t * a, y0, s * a, t * b, y1, -s * b, 0.12, wall); } for (const s of [-1, 1]) { beam(-b, y1, s * b, b, y1, s * b, 0.18, wall); beam(s * b, y1, -b, s * b, y1, b, 0.18, wall); } }
        add(box(r0 * 1.5, 0.16, r0 * 1.5), 0x6e5644, M(0, h, 0), 'planks'); add(cyl(0.7, 0.7, 0.3, 16), 0x4a4440, M(0, h + 0.8, 0, 0, 0, Math.PI / 2), 'metal'); beam(-0.6, h, 0, -0.6, h + 1.5, 0, 0.2); beam(0.6, h, 0, 0.6, h + 1.5, 0, 0.2);
        add(cyl(0.025, 0.025, h, 5), 0x8a8274, M(0, h / 2, 0.7), 'metal'); add(lathe([[0.4, 0], [0.55, 0.7], [0.5, 0.7], [0.35, 0.08], [0.01, 0.06]], 12), 0x5a4a40, M(0, h * 0.3, 0.7), 'planks'); add(boulderGeo(1.5, 2, 4), 0xc87a72, M(r0 * 0.5, 0, r0 * 0.6, 0, 0, 0, 1, 0.5, 1), 'crystal');
        break;
      }
      const body: [number, number][] = light ? [[r0 * 1.08, 0], [r0, 1.2], [r0 * 0.86, h * 0.35], [r0 * 0.74, h * 0.7], [r0 * 0.74, h]] : [[r0 * 1.1, 0], [r0, 0.8], [r0 * 0.84, h * 0.6], [r0 * 0.84, h]];
      add(lathe(body, 28), wall, M(), light ? 'bone' : 'masonry', 0.02);
      add(lathe([[r0 * 0.7, 0], [r0 * 1.02, 0.35], [r0 * 1.06, 0.75], [r0 * 0.7, 0.8]], 24), shade(wall, 0.8), M(0, h - 0.25, 0), 'rock');
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; add(box(0.18, 0.5, 0.34), shade(wall, 0.75), M(Math.sin(a) * r0 * 0.88, h - 0.35, Math.cos(a) * r0 * 0.88, 0, a, 0), 'rock'); }
      if (light) { // the Fang Light: gallery rail, glazed lamp room, copper cap
        for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; add(cyl(0.03, 0.03, 0.9, 5), 0x4a4a48, M(Math.sin(a) * r0 * 1.0, h + 0.95, Math.cos(a) * r0 * 1.0), 'metal'); }
        add(new THREE.TorusGeometry(r0 * 1.0, 0.04, 6, 30), 0x4a4a48, M(0, h + 1.4, 0, Math.PI / 2, 0, 0), 'metal');
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; beam(Math.sin(a) * r0 * 0.6, h + 0.5, Math.cos(a) * r0 * 0.6, Math.sin(a) * r0 * 0.6, h + 3.2, Math.cos(a) * r0 * 0.6, 0.09, 0x3e4644); }
        add(lathe([[r0 * 0.78, 0], [r0 * 0.7, 0.25], [r0 * 0.4, 0.95], [0.12, 1.5], [0.05, 2.4]], 20), 0x4c7468, M(0, h + 3.15, 0), 'metal');
        for (let i = 0; i < 3; i++) window(Math.sin(0.5 + i * 0.4) * r0 * (0.95 - i * 0.07), h * (0.28 + i * 0.2), Math.cos(0.5 + i * 0.4) * r0 * (0.95 - i * 0.07), 0.5 + i * 0.4, 0.45, 0.7, false, true);
      } else {
        add(lathe([[r0 * 0.7, 0.1], [r0 * 1.22, 0], [r0 * 1.2, 0.12], [r0 * 0.55, h * 0.2], [0.01, h * 0.38]], 20), 0x54505a, M(0, h + 0.55, 0), 'rock', 0.02);
        for (const a of [0.0, 1.6, 3.2, 4.8]) window(Math.sin(a) * r0 * 0.84, h * 0.78, Math.cos(a) * r0 * 0.84, a, 0.45, 0.8, false, true);
        beam(0, h * 1.35, 0, 0, h * 1.35 + 1.4, 0, 0.07);
      }
      door(1.1, 2.0, r0 * 0.98, true);
      break;
    }
    case 'shrine': {
      const wall = color ?? 0xc0b698, wh = h * 0.58;
      add(box(w - 0.3, wh, d - 0.3), wall, M(0, wh / 2, 0), 'masonry');
      add(box(w + 0.5, 0.35, d + 0.5), shade(wall, 0.72), M(0, 0.05, 0), 'rock');
      const swap = roofAlongZ(w, d, wh, h * 0.62, wall); parts.push(...swap);
      const n = Math.max(2, Math.round(d / 3));
      for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { // ribs of real bone as buttresses
        const z = -d / 2 + 0.2 + (i / n) * (d - 0.4);
        add(tube([[s * (w / 2 + 0.75), -0.3, z], [s * (w / 2 + 0.55), wh * 0.55, z], [s * (w / 2 - 0.1), wh * 1.02, z], [s * w * 0.24, wh + h * 0.36, z]], (t) => 0.27 * (1 - t * 0.45), 10, 8), 0xddd3ba, M(), 'bone');
        if (i < n) { const zz = z + (d - 0.4) / n / 2; add(box(0.1, wh * 0.52, 0.5), 0x8a5a1e, M(s * (w / 2 - 0.12), wh * 0.5, zz), 'glow'); add(new THREE.TorusGeometry(0.33, 0.07, 6, 14, Math.PI), 0xddd3ba, M(s * (w / 2 - 0.1), wh * 0.76, zz, 0, Math.PI / 2, 0), 'bone'); for (const e of [-1, 1]) add(box(0.16, wh * 0.54, 0.1), 0xddd3ba, M(s * (w / 2 - 0.1), wh * 0.5, zz + e * 0.31), 'bone'); }
      }
      const rr = Math.min(w * 0.17, 1.3);
      add(cyl(rr, rr, 0.1, 24), 0xb07424, M(0, wh * 0.86 + rr * 0.35, d / 2 - 0.12, Math.PI / 2, 0, 0), 'glow'); add(new THREE.TorusGeometry(rr, 0.12, 8, 28), 0xddd3ba, M(0, wh * 0.86 + rr * 0.35, d / 2 - 0.05), 'bone');
      for (let i = 0; i < 6; i++) add(box(0.07, rr * 2, 0.08), 0xddd3ba, M(0, wh * 0.86 + rr * 0.35, d / 2 - 0.05, 0, 0, (i / 6) * Math.PI), 'bone');
      add(lathe([[0.55, 0], [0.5, 1.3], [0.62, 1.4], [0.35, 2.1], [0.02, 3.1]], 12), 0xb08a3e, M(0, wh + h * 0.6, d * 0.32), 'metal');
      door(1.4, 2.1, d / 2 - 0.1, true, 0x4a3020);
      break;
    }
    case 'roost': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { beam(sx * w * 0.42, -0.4, sz * d * 0.42, sx * w * 0.36, h, sz * d * 0.36, 0.26); beam(sx * w * 0.4, h * 0.1, sz * d * 0.4, -sx * w * 0.38, h * 0.5, sz * d * 0.38, 0.11); beam(sx * w * 0.38, h * 0.5, sz * d * 0.38, sx * w * 0.37, h * 0.92, -sz * d * 0.37, 0.11); }
      add(box(w, 0.2, d), 0x75604a, M(0, h, 0), 'planks');
      for (const s of [-1, 1]) { beam(s * w / 2, h, -d / 2, s * w / 2, h + 1.1, -d / 2, 0.1); beam(s * w / 2, h, d / 2, s * w / 2, h + 1.1, d / 2, 0.1); beam(s * w / 2, h + 1.0, -d / 2, s * w / 2, h + 1.0, d / 2, 0.08); }
      for (const s of [-1, 1]) beam(s * 0.38, 0, d * 0.55, s * 0.38, h + 0.9, d * 0.47, 0.09);
      for (let y = 0.35; y < h; y += 0.42) add(cyl(0.035, 0.035, 0.8, 6), 0x5e4c3a, M(0, y, d * (0.55 - 0.08 * y / h), 0, 0, Math.PI / 2), 'wood');
      add(lathe([[0.9, 0], [1.25, 0.35], [1.1, 0.38], [0.7, 0.12], [0.01, 0.1]], 18), 0x8a7650, M(0, h + 0.1, -0.2), 'thatch', 0.06);
      const moth = creatureStatic('moth', 0xe8e4f0, 0x8070a0, 2.2);
      moth.position.set(0, h + 0.75, -0.2);
      g.add(moth);
      break;
    }
    case 'bone': { // a skull-like gate of titan bone around a dark throat
      const bone = color ?? 0xdcd2b8, red = (color ?? 0) === 0x8a3030, S: SurfaceName = red ? 'flesh' : 'bone';
      add(boulderGeo(1, 4, 9, 0.35), shade(bone, 0.75), M(0, h * 0.22, -d * 0.1, 0, 0, 0, w * 0.52, h * 0.42, d * 0.5), red ? 'flesh' : 'rock');
      for (let i = 0; i < 5; i++) { const t = i / 4, z = d / 2 + 0.3 - t * d, k = 1 - Math.abs(t - 0.35) * 0.5; for (const s of [-1, 1]) add(tube([[s * w * 0.52 * k, -0.6, z], [s * w * 0.6 * k, h * 0.35 * k, z], [s * w * 0.32 * k, h * 0.7 * k, z - 0.4], [s * 0.15, h * 0.8 * k, z - 0.8]], (u) => (0.75 - 0.4 * u) * k * (w / 11), 12, 10, 0.75), bone, M(), S, 0.03); }
      for (const [x, y, l] of [[0, h * 0.72, h * 0.62], [w * 0.3, h * 0.6, h * 0.4], [-w * 0.3, h * 0.6, h * 0.4]] as const) add(tube([[x, y, 0], [x * 1.25, y + l * 0.6, -0.6], [x * 1.3, y + l, -1.9]], (u) => 0.75 * (1 - u * 0.92), 9, 9), bone, M(), S, 0.02);
      if (hasDoor) { add(cyl(1.5, 1.5, 0.5, 18), 0x0a0506, M(0, 1.55, d / 2 + 0.02, Math.PI / 2, 0, 0, 1, 1, 1.15), 'plain'); for (let i = 0; i < 11; i++) { const a = -0.5 + (i / 10) * (Math.PI + 1); add(new THREE.ConeGeometry(0.17, 0.75, 7), red ? 0xd8b8a0 : bone, M(Math.cos(a) * 1.5, 1.55 + Math.sin(a) * 1.7, d / 2 + 0.4, 0, 0, a + Math.PI / 2), 'bone'); } add(new THREE.TorusGeometry(1.62, 0.3, 8, 24, Math.PI + 1), shade(bone, 0.9), M(0, 1.55, d / 2 + 0.22, 0, 0, -0.5, 1, 1.12, 1), S, 0.03); }
      break;
    }
    case 'crystal': {
      const c = new Rng(hashString('crystal') + w), col = color ?? 0xd88a8a;
      const spire = (x: number, z: number, hh: number, wd: number, tx: number, tz: number, hue: number) => { const m = M(x, -0.6, z, tx, c.range(0, 1), tz); parts.push(gradient(part(cyl(wd * 0.8, wd, hh, 6), 0xffffff, m.clone().multiply(M(0, hh / 2, 0)), 0, 1, 'crystal'), 0, hh, 0x7a2428, hue), part(cone(wd * 0.8, wd * 2, 6), hue, m.clone().multiply(M(0, hh + wd, 0)), 0, 1, 'crystal')); };
      spire(0, -0.4, h * 0.95, w * 0.34, 0, 0, col); spire(w * 0.16, -d * 0.2, h * 0.75, w * 0.2, -0.08, -0.12, 0xe8b0ac); spire(-w * 0.2, -d * 0.12, h * 0.62, w * 0.2, -0.05, 0.16, 0xcf6a68);
      for (let i = 0; i < 17; i++) { const a = (i / 17) * TAU + c.range(-0.2, 0.2), dist = c.range(w * 0.38, w * 0.8), hh = c.range(h * 0.12, h * 0.6); if (Math.abs(Math.sin(a)) < 0.4 && Math.cos(a) > 0) continue; spire(Math.sin(a) * dist, Math.cos(a) * dist, hh, hh * 0.11 + 0.25, Math.cos(a) * 0.3, -Math.sin(a) * 0.3, c.pick([0xf0c8c4, 0xcf6a68, 0xf8e0da, 0xb84a4a])); }
      if (hasDoor) { add(box(1.7, 2.6, 0.5), 0x180606, M(0, 1.3, d * 0.42), 'plain'); for (const s of [-1, 1]) add(cyl(0.2, 0.36, 3.3, 6), 0xf0c8c4, M(s * 1.1, 1.4, d * 0.44, 0, 0, s * 0.12), 'crystal'); add(cyl(0.18, 0.18, 2.4, 6), 0xf0c8c4, M(0, 2.8, d * 0.44, 0, 0, Math.PI / 2), 'crystal'); }
      break;
    }
    case 'stump': {
      const cap = color ?? 0x7a5aa0;
      parts.push(gradient(part(lathe([[w * 0.62, -0.4], [w * 0.54, 0.6], [w * 0.45, h * 0.35], [w * 0.41, h * 0.75], [w * 0.47, h]], 26), 0xffffff, undefined, 0.1, 2, 'fungus'), 0, h, 0x8a806c, 0xd8ccb8));
      parts.push(gradient(part(lathe([[w * 0.42, -0.2], [w * 0.8, 0.1], [w * 0.97, -0.5], [w, -0.2], [w * 0.88, 0.9], [w * 0.55, 1.7], [0.01, 2.0]], 30), 0xffffff, M(0, h + 0.2, 0, 0.1, 0, 0.07), 0.16, 4, 'fungus'), h - 0.6, h + 2, shade(cap, 0.45), shade(cap, 1.2)));
      for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; add(box(0.06, 0.6, w * 0.5), shade(cap, 0.8), M(0, h + 0.2, 0, 0.1, 0, 0.07).multiply(M(Math.sin(a) * w * 0.67, -0.2, Math.cos(a) * w * 0.67, 0.2, a, 0)), 'fungus'); }
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.35; add(tube([[Math.sin(a) * w * 0.45, 1.5, Math.cos(a) * w * 0.45], [Math.sin(a) * w * 0.75, 0.6, Math.cos(a) * w * 0.75], [Math.sin(a) * w * 1.05, -0.4, Math.cos(a) * w * 1.05]], (t) => 0.55 * (1 - t * 0.75), 7, 8), 0x9a907a, M(), 'fungus'); }
      for (let i = 0; i < 12; i++) { const a = r.range(0.5, TAU - 0.5), y = h * r.range(0.2, 0.85); add(hemi(r.range(0.25, 0.7), 12, 5), i % 3 ? shade(cap, 1.1) : 0x5fd8b0, M(Math.sin(a) * w * 0.43, y, Math.cos(a) * w * 0.43, 0.1, a, 0, 1, 0.4, 1.2), i % 3 ? 'fungus' : 'glow'); }
      if (hasDoor) { add(cyl(1.05, 1.05, 0.6, 18), 0x0c080e, M(0, 1.3, w * 0.47, Math.PI / 2, 0, 0, 1, 1, 1.3), 'plain'); add(new THREE.TorusGeometry(1.15, 0.2, 8, 22), 0xb0a48c, M(0, 1.3, w * 0.5 + 0.1, 0, 0, 0, 1, 1.28, 1), 'fungus', 0.03); }
      break;
    }
    case 'cave': {
      const c = color ?? 0x6a6660;
      for (const [x, y, z, sx, sy, sz, s] of [[0, h * 0.2, -d * 0.1, w * 0.58, h * 0.8, d * 0.48, 5], [w * 0.4, h * 0.12, -d * 0.18, w * 0.34, h * 0.6, d * 0.4, 6], [-w * 0.42, h * 0.1, 0, w * 0.32, h * 0.52, d * 0.36, 7], [w * 0.28, 0, d * 0.36, w * 0.16, h * 0.32, d * 0.16, 8], [-w * 0.3, 0, d * 0.42, w * 0.13, h * 0.24, d * 0.13, 9]] as const) parts.push(gradient(part(boulderGeo(1, 4, s, 0.35), 0xffffff, M(x, y, z, 0, s, 0, sx, sy, sz), 0, 1, 'rock'), 0, h * 0.8, shade(c, 0.55), shade(c, 1.15)));
      if (hasDoor) { add(cyl(1.4, 1.5, 0.7, 14), 0x040404, M(0, 1.35, d * 0.42, Math.PI / 2, 0, 0, 1, 1, 1.15), 'plain'); for (let i = 0; i < 9; i++) { const a = -0.3 + (i / 8) * (Math.PI + 0.6); add(boulderGeo(0.55, 2, i + 20), shade(c, r.range(0.75, 1)), M(Math.cos(a) * 1.65, 1.3 + Math.sin(a) * 1.75, d * 0.45, 0, i, 0), 'rock'); } }
      for (let i = 0; i < 8; i++) add(blade(0.8, 0.07, 1.1), 0x4a5a34, M(r.range(-2, 2), 2.9 + r.range(-0.4, 0.4), d * 0.5, Math.PI * 0.8, r.range(-0.5, 0.5), 0), 'leaf');
      break;
    }
  }
  return parts;

  /** Steep slate roof with its ridge along z, for chapels. */
  function roofAlongZ(ww: number, dd: number, y: number, rise: number, wallCol: number) {
    const out: THREE.BufferGeometry[] = [], half = ww / 2 + 0.35, ang = Math.atan2(rise, ww / 2), drop = Math.tan(ang) * 0.35, len = Math.hypot(half, rise + drop), rows = Math.round(len / 0.36);
    for (const s of [-1, 1]) {
      for (let i = 0; i < rows; i++) { const t = (i + 0.5) / rows; out.push(part(new THREE.BoxGeometry(len / rows + 0.1, 0.07, dd + 0.5, 1, 1, Math.round(dd * 1.5)), shade(0x5c5a66, r.range(0.8, 1.12)), M(s * half * t, y + rise - (rise + drop) * t + 0.08, 0, 0, 0, -s * (ang - 0.1)), 0.02, i, 'rock')); }
      const gw = gable(ww - 0.3, rise, 0.25); gw.rotateY(Math.PI / 2); out.push(part(gw, wallCol, M(0, y - 0.02, s * (dd / 2 - 0.28)), 0, 1, 'masonry'));
    }
    out.push(part(cyl(0.13, 0.13, dd + 0.6, 8), 0xddd3ba, M(0, y + rise + 0.1, 0, Math.PI / 2, 0, 0), 0, 1, 'bone'));
    return out;
  }
}

export function buildingModel(style: BuildingStyle, size: [number, number, number], color?: number, hasDoor = true): BuildingModel {
  const [w, d, h] = size;
  const g = new THREE.Group();
  g.add(solid(merge(buildParts(style, w, d, h, color, hasDoor, g))));
  const doorLocal = hasDoor ? new THREE.Vector3(0, 0, (style === 'tent' ? Math.max(w, d) * 0.45 : d / 2) + 0.9) : null;
  return { group: g, doorLocal };
}

// ───────────────────────── interiors & furniture ─────────────────────────
interface RoomLook { floor: [number, SurfaceName]; wall: [number, SurfaceName]; ceil: [number, SurfaceName]; trim: [number, SurfaceName] }
const ROOMS: Record<string, RoomLook> = {
  wood: { floor: [0x6a5038, 'planks'], wall: [0x9a8868, 'plaster'], ceil: [0x4e3c2c, 'planks'], trim: [0x46341f, 'wood'] },
  stone: { floor: [0x6e685e, 'masonry'], wall: [0x8a8478, 'masonry'], ceil: [0x54402e, 'planks'], trim: [0x43321f, 'wood'] },
  temple: { floor: [0x8a7e68, 'masonry'], wall: [0xc0b494, 'plaster'], ceil: [0x7c7058, 'plaster'], trim: [0xd8cdb2, 'bone'] },
  tent: { floor: [0x5a4636, 'cloth'], wall: [0x75648c, 'cloth'], ceil: [0x65567c, 'cloth'], trim: [0x54402e, 'wood'] },
  cave: { floor: [0x4e463c, 'rock'], wall: [0x625a50, 'rock'], ceil: [0x463f36, 'rock'], trim: [0x3a342c, 'rock'] },
  crypt: { floor: [0x4a4642, 'masonry'], wall: [0x736b5f, 'masonry'], ceil: [0x3a3632, 'rock'], trim: [0xc8bea2, 'bone'] },
};

export function roomShell(style: string, w: number, d: number, h: number, doorX = 0): THREE.Mesh {
  const c = ROOMS[style] ?? ROOMS.wood, t = 0.3, parts: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, [col, s]: [number, SurfaceName], m: THREE.Matrix4, j = 0, k = 1) => parts.push(part(geo, shade(col, k), m, j, 1 + parts.length, s));
  const soft = style === 'cave' || style === 'tent', seg = (n: number) => (soft ? Math.max(2, Math.round(n / 0.7)) : 1), j = style === 'cave' ? 0.12 : style === 'tent' ? 0.05 : 0;
  add(box(w, t, d), c.floor, M(0, -t / 2, 0));
  add(new THREE.BoxGeometry(w + 0.2, t, d + 0.2, seg(w), 1, seg(d)), c.ceil, M(0, h + t / 2, 0), j);
  add(new THREE.BoxGeometry(w + t * 2, h, t, seg(w), seg(h), 1), c.wall, M(0, h / 2, -d / 2 - t / 2), j);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(t, h, d, 1, seg(h), seg(d)), c.wall, M(s * (w / 2 + t / 2), h / 2, 0), j);
  // front wall with door gap
  const left = doorX - 0.8 - (-w / 2), right = w / 2 - (doorX + 0.8);
  if (left > 0.01) add(box(left, h, t), c.wall, M(-w / 2 + left / 2, h / 2, d / 2 + t / 2));
  if (right > 0.01) add(box(right, h, t), c.wall, M(w / 2 - right / 2, h / 2, d / 2 + t / 2));
  add(box(1.6, h - 2.3, t), c.wall, M(doorX, 2.3 + (h - 2.3) / 2, d / 2 + t / 2));
  add(box(1.5, 2.28, 0.1), [0x54402c, 'planks'], M(doorX, 1.14, d / 2 + 0.12));
  for (const y of [0.5, 1.8]) add(box(1.3, 0.09, 0.04), [0x3c3a38, 'metal'], M(doorX, y, d / 2 + 0.06));
  add(new THREE.TorusGeometry(0.07, 0.016, 6, 14), [0x8a8274, 'metal'], M(doorX + 0.5, 1.1, d / 2 + 0.03));
  for (const s of [-1, 1]) add(box(0.16, 2.4, 0.2), c.trim, M(doorX + s * 0.82, 1.2, d / 2 + 0.02));
  add(box(1.96, 0.2, 0.24), c.trim, M(doorX, 2.38, d / 2 + 0.02));

  if (style === 'wood' || style === 'stone') {
    for (let x = -w / 2 + 1.2; x < w / 2 - 0.3; x += (w - 2.4) / Math.max(1, Math.round((w - 2.4) / 1.7))) add(new THREE.BoxGeometry(0.22, 0.28, d, 1, 1, 8), c.trim, M(x, h - 0.14, 0), 0.008);
    add(box(w, 0.16, 0.05), c.trim, M(0, 0.08, -d / 2 + 0.025)); for (const s of [-1, 1]) { add(box(0.05, 0.16, d), c.trim, M(s * (w / 2 - 0.025), 0.08, 0)); for (const z of [-1, 1]) add(box(0.22, h, 0.22), c.trim, M(s * (w / 2 - 0.08), h / 2, z * (d / 2 - 0.08))); }
    if (style === 'wood') { // timber frame over the plaster, planked to waist height
      for (const s of [-1, 1]) { add(box(0.04, 1.0, d - 0.3), [0x7a6246, 'planks'], M(s * (w / 2 - 0.02), 0.52, 0)); add(box(0.08, 0.1, d), c.trim, M(s * (w / 2 - 0.03), 1.05, 0)); for (let z = -d / 2 + 1.6; z < d / 2 - 1; z += 1.8) add(box(0.09, h - 1.05, 0.14), c.trim, M(s * (w / 2 - 0.03), 1.05 + (h - 1.05) / 2, z)); }
      add(box(w - 0.3, 1.0, 0.04), [0x7a6246, 'planks'], M(0, 0.52, -d / 2 + 0.02)); add(box(w, 0.1, 0.08), c.trim, M(0, 1.05, -d / 2 + 0.03)); for (let x = -w / 2 + 1.6; x < w / 2 - 1; x += 1.8) add(box(0.14, h - 1.05, 0.09), c.trim, M(x, 1.05 + (h - 1.05) / 2, -d / 2 + 0.03));
    }
    for (const s of [-1, 1]) if (d > 4) { // a small window with evening light behind it
      const z = d * 0.18; add(box(0.05, 0.75, 0.75), [0x7888a0, 'glow'], M(s * (w / 2 - 0.0), 1.75, z), 0, 0.35); for (const e of [-1, 1]) { add(box(0.12, 0.95, 0.1), c.trim, M(s * (w / 2 - 0.03), 1.75, z + e * 0.42)); add(box(0.14, 0.1, 0.94), c.trim, M(s * (w / 2 - 0.03), 1.75 + e * 0.42, z)); } add(box(0.08, 0.75, 0.04), c.trim, M(s * (w / 2 - 0.03), 1.75, z)); add(box(0.08, 0.04, 0.75), c.trim, M(s * (w / 2 - 0.03), 1.75, z));
    }
  } else if (style === 'temple' || style === 'crypt') { // ribs of bone spring from the walls and meet overhead
    const n = Math.max(2, Math.round(d / 2.6)), low = style === 'crypt';
    for (let i = 0; i <= n; i++) { const z = -d / 2 + 0.15 + (i / n) * (d - 0.3); for (const s of [-1, 1]) { add(tube([[s * (w / 2 - 0.08), 0, z], [s * (w / 2 - 0.05), h * 0.55, z], [s * w * 0.4, h * 0.86, z], [s * 0.1, h - 0.04, z]], (u) => (low ? 0.13 : 0.19) * (1 - u * 0.45), 12, 9), [0xd8cdb2, 'bone'], M(), 0.006); add(lathe([[0.001, 0], [0.3, 0], [0.3, 0.12], [0.2, 0.3], [0.001, 0.3]], 14), [0xa89c80, 'rock'], M(s * (w / 2 - 0.1), 0, z)); } }
    add(cyl(0.12, 0.12, d, 10), [0xd8cdb2, 'bone'], M(0, h - 0.06, 0, Math.PI / 2, 0, 0));
    if (!low) { add(cyl(1.15, 1.15, 0.08, 32), [0xb87828, 'glow'], M(0, h * 0.62, -d / 2 + 0.03, Math.PI / 2, 0, 0), 0, 0.55); add(new THREE.TorusGeometry(1.15, 0.1, 8, 32), [0xd8cdb2, 'bone'], M(0, h * 0.62, -d / 2 + 0.05)); for (let i = 0; i < 6; i++) add(box(0.06, 2.3, 0.07), [0xd8cdb2, 'bone'], M(0, h * 0.62, -d / 2 + 0.06, 0, 0, (i / 6) * Math.PI)); for (const s of [-1, 1]) add(box(0.9, h * 0.5, 0.03), [0x7a2a24, 'cloth'], M(s * w * 0.3, h * 0.52, -d / 2 + 0.05)); }
  } else if (style === 'tent') {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tube([[x * (w / 2 - 0.1), 0, z * (d / 2 - 0.1)], [x * (w / 2 - 0.35), h * 0.6, z * (d / 2 - 0.35)], [x * 0.2, h - 0.05, z * 0.2]], () => 0.06, 10, 8), c.trim, M());
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.5, 0.42, h, 14, 4, true, s > 0 ? Math.PI : 0, Math.PI), [i % 2 ? 0x6a5a84 : 0x8a78a0, 'cloth'], M(s * (w / 2 + 0.12), h / 2, -d / 2 + (i + 0.5) * d / 4, 0, 0, 0, 0.5, 1, d / 4), 0.02);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, x = Math.sin(a) * w * 0.32, z = Math.cos(a) * d * 0.32, l = 0.4 + (i % 3) * 0.22; add(cyl(0.004, 0.004, l, 3), [0xb0a080, 'cloth'], M(x, h - l / 2, z)); add(hemi(0.05, 10, 5), [i % 2 ? 0x58d8b8 : 0xc890e0, 'glow'], M(x, h - l, z)); }
  }
  return solid(merge(parts));
}

export function furnitureModel(kind: FurnitureKind): { mesh: THREE.Object3D; size: [number, number] | null; light?: number } {
  const p: THREE.BufferGeometry[] = [], r = new Rng(hashString(kind));
  const add = (g: THREE.BufferGeometry, c: number, m: THREE.Matrix4, s: SurfaceName, j = 0) => p.push(part(g, c, m, j, 1 + p.length, s));
  const OAK = 0x765638, DARK = 0x4e3826, IRON = 0x4a484a;
  const books = (x0: number, x1: number, y: number, z: number) => { for (let x = x0; x < x1 - 0.03;) { const w = r.range(0.025, 0.06), h = r.range(0.2, 0.31), lean = r.chance(0.12) ? 0.16 : 0; add(box(w - 0.004, h, r.range(0.17, 0.23)), r.pick([0x6e2a24, 0x2e4668, 0x6a5a30, 0x2e5a3c, 0x4e3458, 0x5a4634]), M(x + w / 2 + lean * 0.1, y + h / 2, z, 0, 0, -lean), 'cloth'); add(box(w - 0.002, 0.012, 0.004), 0xb09450, M(x + w / 2 + lean * 0.1, y + h * 0.8, z + 0.118, 0, 0, -lean), 'metal'); x += w + (lean ? 0.03 : 0); if (r.chance(0.07)) x += 0.08; } };
  const candle = (x: number, y: number, z: number, h: number) => { add(cyl(0.022, 0.027, h, 10), 0xe0d4b4, M(x, y + h / 2, z), 'skin'); add(cyl(0.05, 0.055, 0.012, 12), 0x8a7440, M(x, y + 0.006, z), 'metal'); add(lathe([[0.001, 0], [0.011, 0.012], [0.007, 0.032], [0.001, 0.055]], 8), 0xffb850, M(x, y + h + 0.008, z), 'glow'); };
  const flames = (x: number, y: number, z: number, s: number) => { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, k = i ? r.range(0.5, 0.8) : 1; add(tube([[x + (i ? Math.sin(a) * 0.13 * s : 0), y, z + (i ? Math.cos(a) * 0.09 * s : 0)], [x + Math.sin(a + 1) * 0.07 * s, y + 0.2 * s * k, z + Math.cos(a + 1) * 0.05 * s], [x + Math.sin(a) * 0.04 * s, y + 0.46 * s * k, z]], (t) => 0.075 * s * k * Math.sin(Math.min(1, 0.35 + t) * Math.PI) + 0.002, 7, 7), i % 3 === 0 ? 0xffc050 : 0xff7420, M(), 'glow'); } };
  let size: [number, number] | null = null;
  let light: number | undefined;
  switch (kind) {
    case 'bed': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(lathe([[0.001, 0], [0.045, 0], [0.04, 0.3], [0.05, 0.36], [0.036, 0.42], [0.036, sz < 0 ? 0.98 : 0.6], [0.055, sz < 0 ? 1.03 : 0.65], [0.001, sz < 0 ? 1.08 : 0.7]], 12), DARK, M(sx * 0.5, 0, sz * 1.0), 'wood');
      add(box(1.0, 0.55, 0.05), OAK, M(0, 0.62, -1.0), 'planks'); add(box(1.0, 0.26, 0.05), OAK, M(0, 0.38, 1.0), 'planks'); for (const s of [-1, 1]) add(box(0.05, 0.2, 2.0), DARK, M(s * 0.5, 0.3, 0), 'wood');
      const mat = new THREE.BoxGeometry(0.98, 0.18, 1.92, 6, 2, 10); add(mat, 0xc8baa0, M(0, 0.42, 0), 'cloth', 0.012);
      const quilt = new THREE.BoxGeometry(1.08, 0.12, 1.3, 12, 2, 14), qp = quilt.attributes.position as THREE.BufferAttribute; for (let i = 0; i < qp.count; i++) { const x = qp.getX(i), y = qp.getY(i), z = qp.getZ(i); qp.setXYZ(i, x, y + 0.012 * Math.sin(x * 12) * Math.sin(z * 9) - (Math.abs(x) > 0.5 ? 0.12 : 0), z); }
      add(quilt, 0x70382f, M(0, 0.53, 0.32), 'cloth', 0.006); add(box(1.06, 0.06, 0.18), 0xd8ccb0, M(0, 0.575, -0.36), 'cloth', 0.006); add(sph(0.3, 18, 10), 0xddd2ba, M(0, 0.57, -0.72, 0.1, 0, 0, 1.15, 0.3, 0.6), 'cloth', 0.006);
      size = [1.1, 2.1]; break;
    }
    case 'table':
      for (let i = 0; i < 4; i++) add(box(1.62, 0.055, 0.245), OAK, M(0, 0.775, -0.375 + i * 0.25), 'wood', 0.004);
      for (const s of [-1, 1]) { for (const z of [-1, 1]) { add(tube([[s * 0.66, 0.75, z * 0.36], [s * 0.7, 0.02, z * 0.43]], () => 0.045, 4, 8), DARK, M(), 'wood'); } add(box(0.07, 0.08, 0.84), DARK, M(s * 0.68, 0.7, 0), 'wood'); add(box(0.05, 0.06, 0.8), DARK, M(s * 0.69, 0.22, 0), 'wood'); }
      add(box(1.36, 0.06, 0.05), DARK, M(0, 0.22, 0), 'wood'); size = [1.6, 1.0]; break;
    case 'chair':
      add(box(0.45, 0.045, 0.43), OAK, M(0, 0.45, 0), 'wood', 0.003);
      for (const s of [-1, 1]) { add(tube([[s * 0.19, 0.45, 0.17], [s * 0.21, 0, 0.2]], () => 0.022, 3, 8), DARK, M(), 'wood'); add(tube([[s * 0.21, 0, -0.22], [s * 0.19, 0.45, -0.19], [s * 0.2, 1.0, -0.27]], () => 0.023, 7, 8), DARK, M(), 'wood'); add(box(0.03, 0.03, 0.38), DARK, M(s * 0.2, 0.2, -0.01), 'wood'); }
      for (const y of [0.68, 0.82, 0.94]) add(tube([[-0.2, y, -0.225 - (y - 0.45) * 0.1], [0, y, -0.265 - (y - 0.45) * 0.1], [0.2, y, -0.225 - (y - 0.45) * 0.1]], () => 0.032, 6, 6, 0.35), OAK, M(), 'wood'); break;
    case 'shelf':
    case 'bookcase': {
      const H = kind === 'shelf' ? 2.0 : 2.4, n = kind === 'shelf' ? 4 : 5;
      add(box(1.6, H, 0.03), DARK, M(0, H / 2, -0.18), 'planks'); for (const s of [-1, 1]) add(box(0.05, H, 0.4), OAK, M(s * 0.78, H / 2, 0), 'wood'); add(box(1.72, 0.07, 0.46), OAK, M(0, H, 0.01), 'wood'); add(box(1.64, 0.12, 0.42), DARK, M(0, 0.06, 0), 'wood');
      for (let i = 0; i < n; i++) { const y = 0.13 + (i / n) * (H - 0.16); add(box(1.52, 0.035, 0.37), OAK, M(0, y, 0), 'wood'); if (kind === 'bookcase') books(-0.74, 0.74, y + 0.018, 0.03); else for (let k = 0; k < 5; k++) { const x = -0.6 + k * 0.3 + r.range(-0.04, 0.04), s = r.range(0.75, 1.1), t = r.int(0, 3); if (t === 0) add(lathe([[0.001, 0], [0.06, 0], [0.085, 0.07], [0.07, 0.15], [0.035, 0.18], [0.045, 0.2]], 14), r.pick([0x7a4a34, 0x8a7a5a, 0x4a5a5a]), M(x, y + 0.018, 0.02, 0, 0, 0, s, s, s), 'plaster'); else if (t === 1) { add(lathe([[0.001, 0], [0.05, 0], [0.055, 0.1], [0.02, 0.15], [0.02, 0.2]], 12), r.pick([0x3a6a5a, 0x6a3a4a, 0x3a4a7a]), M(x, y + 0.018, 0.02, 0, 0, 0, s, s, s), 'crystal'); add(cyl(0.018, 0.015, 0.03, 8), 0x9a7a50, M(x, y + 0.02 + 0.21 * s, 0.02), 'wood'); } else if (t === 2) books(x - 0.1, x + 0.12, y + 0.018, 0.03); else add(box(0.18, 0.13, 0.2), OAK, M(x, y + 0.085, 0.0, 0, 0.2, 0), 'planks'); } }
      size = [1.6, 0.4]; break;
    }
    case 'barrel': {
      const prof: [number, number][] = [[0.3, 0], [0.355, 0.2], [0.385, 0.475], [0.355, 0.75], [0.3, 0.95]]; add(lathe(prof, 22), 0x7c5c3c, M(), 'planks'); add(cyl(0.29, 0.29, 0.02, 20), 0x6a4e34, M(0, 0.93, 0), 'planks');
      for (const [y, R] of [[0.07, 0.323], [0.27, 0.37], [0.68, 0.37], [0.88, 0.323]]) add(new THREE.CylinderGeometry(R + 0.004, R + 0.004, 0.05, 24), IRON, M(0, y, 0), 'metal'); size = [0.8, 0.8]; break;
    }
    case 'crate':
      add(box(0.74, 0.74, 0.74), 0x8c6c46, M(0, 0.4, 0), 'planks'); for (const a of [-1, 1]) for (const b of [-1, 1]) { add(box(0.8, 0.09, 0.09), 0x6a4e32, M(0, 0.4 + a * 0.36, b * 0.36), 'wood'); add(box(0.09, 0.8, 0.09), 0x6a4e32, M(a * 0.36, 0.4, b * 0.36), 'wood'); add(box(0.09, 0.09, 0.8), 0x6a4e32, M(a * 0.36, 0.4 + b * 0.36, 0), 'wood'); }
      for (const s of [-1, 1]) add(box(0.07, 0.92, 0.03), 0x6a4e32, M(0, 0.4, s * 0.375, 0, 0, 0.78), 'wood'); size = [0.8, 0.8]; break;
    case 'chest':
      add(box(0.98, 0.42, 0.58), 0x70482c, M(0, 0.23, 0), 'planks'); add(new THREE.CylinderGeometry(0.29, 0.29, 0.98, 20, 1, false, 0, Math.PI), 0x64402a, M(0, 0.45, 0, 0, 0, Math.PI / 2, 0.8, 1, 1), 'planks');
      for (const x of [-0.36, 0, 0.36]) { add(box(0.06, 0.44, 0.605), IRON, M(x, 0.23, 0), 'metal'); add(new THREE.CylinderGeometry(0.298, 0.298, 0.06, 20, 1, false, 0, Math.PI), IRON, M(x, 0.45, 0, 0, 0, Math.PI / 2, 0.82, 1, 1.01), 'metal'); }
      add(box(0.15, 0.17, 0.03), 0xb08c40, M(0, 0.42, 0.31), 'metal'); add(cyl(0.018, 0.018, 0.035, 8), 0x14100c, M(0, 0.42, 0.315, Math.PI / 2, 0, 0), 'plain'); for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.07, 0.013, 6, 14), IRON, M(s * 0.5, 0.3, 0, 0, Math.PI / 2, 0), 'metal'); size = [1.0, 0.6]; break;
    case 'counter':
      add(box(2.96, 0.98, 0.6), 0x6a4c34, M(0, 0.49, 0), 'planks'); add(box(3.12, 0.07, 0.82), OAK, M(0, 1.02, 0), 'wood'); for (let i = 0; i < 5; i++) add(box(0.09, 0.94, 0.06), DARK, M(-1.44 + i * 0.72, 0.5, 0.31), 'wood'); add(box(3.0, 0.1, 0.66), DARK, M(0, 0.05, 0), 'wood');
      for (const x of [-1.1, -0.92, 0.8]) { add(lathe([[0.001, 0], [0.045, 0], [0.052, 0.12], [0.044, 0.125], [0.04, 0.02]], 14), 0x8e8478, M(x, 1.055, 0.1), 'metal'); add(new THREE.TorusGeometry(0.035, 0.008, 5, 12), 0x8e8478, M(x + 0.065, 1.12, 0.1), 'metal'); } size = [3.0, 0.7]; break;
    case 'hearth': {
      for (const s of [-1, 1]) for (let y = 0; y < 3; y++) add(boulderGeo(0.27, 2, y * 3 + s), r.pick([0x7a746a, 0x6c665c, 0x88816f]), M(s * 0.62, 0.2 + y * 0.36, 0.02, 0, y, 0, 0.85, 0.75, 1.55), 'rock');
      for (let i = 0; i < 5; i++) add(boulderGeo(0.22, 2, i + 20), r.pick([0x7a746a, 0x6c665c]), M(-0.62 + i * 0.31, 1.17, 0.1, 0, i, 0, 0.85, 0.75, 1.35), 'rock');
      add(box(1.72, 0.09, 0.98), DARK, M(0, 1.34, 0), 'wood'); add(box(1.0, 1.9, 0.62), 0x847d70, M(0, 2.3, -0.12), 'masonry'); add(box(1.1, 1.1, 0.1), 0x120e0c, M(0, 0.6, -0.36), 'rock'); add(box(1.5, 0.07, 1.0), 0x5c574e, M(0, 0.03, 0.05), 'rock');
      for (let i = 0; i < 4; i++) add(cyl(0.05, 0.06, 0.62, 8), 0x2e2018, M(0, 0.13 + (i > 1 ? 0.1 : 0), 0.02, Math.PI / 2, 0, i * 0.8 - 1.2), 'wood'); for (let i = 0; i < 9; i++) add(boulderGeo(0.05, 1, i), 0xff5a18, M(r.range(-0.26, 0.26), 0.09, r.range(-0.14, 0.18)), 'glow'); flames(0, 0.14, 0.02, 1);
      add(lathe([[0.001, 0], [0.1, 0.01], [0.15, 0.1], [0.12, 0.2], [0.135, 0.22]], 16), 0x2c2a2a, M(0.1, 0.66, 0.05), 'metal'); add(cyl(0.006, 0.006, 0.4, 4), IRON, M(0.1, 1.0, 0.05), 'metal'); candle(-0.6, 1.385, 0.2, 0.14); add(lathe([[0.001, 0], [0.05, 0], [0.07, 0.08], [0.03, 0.15]], 12), 0x7a4a34, M(0.55, 1.385, 0.15), 'plaster');
      size = [1.6, 0.9]; light = 0xff7020; break;
    }
    case 'altar':
      add(box(2.2, 0.16, 1.2), 0x9a8e74, M(0, 0.08, 0), 'rock'); add(box(1.7, 0.86, 0.76), 0xc8bc9e, M(0, 0.56, 0), 'masonry'); add(box(2.16, 0.11, 1.14), 0xd2c7aa, M(0, 1.05, 0), 'bone'); for (const s of [-1, 1]) add(tube([[s * 0.98, 0.1, 0.42], [s * 1.02, 0.6, 0.5], [s * 0.86, 1.02, 0.44]], (t) => 0.09 * (1 - t * 0.3), 8, 9), 0xddd3ba, M(), 'bone');
      add(box(0.62, 0.012, 1.16), 0x7a2a24, M(0, 1.112, 0), 'cloth'); add(box(0.62, 0.5, 0.012), 0x7a2a24, M(0, 0.86, 0.58), 'cloth'); add(lathe([[0.001, 0], [0.1, 0], [0.03, 0.06], [0.03, 0.14], [0.13, 0.22], [0.14, 0.26]], 18), 0xb08c40, M(0, 1.118, 0), 'metal'); add(ico(0.13, 2), 0xff4038, M(0, 1.42, 0), 'glow'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) candle(s * (0.55 + i * 0.14), 1.105, 0.1 - i * 0.12, 0.12 + ((i * 2) % 3) * 0.07); size = [2.0, 1.0]; break;
    case 'rug':
      add(box(2.4, 0.014, 1.6), 0x6e342c, M(0, 0.01, 0), 'cloth'); add(box(2.16, 0.016, 1.36), 0xa07a48, M(0, 0.011, 0), 'cloth'); add(box(2.08, 0.018, 1.28), 0x53302e, M(0, 0.012, 0), 'cloth');
      for (let i = 0; i < 5; i++) { add(box(0.26, 0.021, 0.26), 0xa8804a, M(-0.8 + i * 0.4, 0.013, 0, 0, Math.PI / 4, 0), 'cloth'); add(box(0.13, 0.024, 0.13), 0x2e4a50, M(-0.8 + i * 0.4, 0.014, 0, 0, Math.PI / 4, 0), 'cloth'); for (const s of [-1, 1]) add(box(0.12, 0.021, 0.12), 0x8a4a38, M(-0.8 + i * 0.4, 0.013, s * 0.45, 0, Math.PI / 4, 0), 'cloth'); }
      for (const s of [-1, 1]) for (let i = 0; i < 26; i++) add(box(0.07, 0.008, 0.014), 0xc8b088, M(s * 1.23, 0.006, -0.77 + i * 0.0616, 0, r.range(-0.3, 0.3), 0), 'cloth'); break;
    case 'candles': for (let i = 0; i < 5; i++) candle((i - 2) * 0.11, 0.8, (i % 2) * 0.09 - 0.03, 0.09 + ((i * 2) % 5) * 0.035); light = 0xffc060; break;
    case 'pillar':
      add(lathe([[0.48, 0], [0.42, 0.5], [0.37, 4], [0.4, 8.6], [0.5, 9]], 22), 0xc8bca0, M(), 'bone', 0.01); add(lathe([[0.001, 0], [0.68, 0], [0.7, 0.16], [0.58, 0.24], [0.6, 0.36], [0.44, 0.5]], 22), 0xa89c80, M(), 'rock'); for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(0.41 - 0.01 * i, 0.055, 7, 22), 0xd4c9ae, M(0, 0.95 + i * 1.3, 0, Math.PI / 2, 0, 0), 'bone', 0.006); size = [1.0, 1.0]; break;
    case 'anvil': {
      add(lathe([[0.001, 0], [0.27, 0], [0.25, 0.46], [0.001, 0.46]], 16), 0x5e4732, M(), 'wood', 0.01); add(new THREE.TorusGeometry(0.262, 0.012, 5, 20), IRON, M(0, 0.38, 0, Math.PI / 2, 0, 0), 'metal'); add(box(0.4, 0.07, 0.28), 0x46464c, M(0, 0.5, 0), 'metal'); add(box(0.22, 0.12, 0.18), 0x46464c, M(0, 0.58, 0), 'metal'); add(box(0.62, 0.14, 0.24), 0x54545c, M(-0.06, 0.7, 0), 'metal'); add(cone(0.095, 0.36, 14), 0x54545c, M(0.42, 0.72, 0, 0, 0, -Math.PI / 2), 'metal');
      add(cyl(0.018, 0.018, 0.34, 8), OAK, M(-0.1, 0.8, 0.02, Math.PI / 2, 0, 0.4), 'wood'); add(box(0.08, 0.07, 0.15), 0x5c5c64, M(-0.17, 0.805, -0.13, 0, 0.4, 0), 'metal'); size = [0.9, 0.5]; break;
    }
    case 'alembic':
      add(lathe([[0.001, 0], [0.09, 0.01], [0.135, 0.1], [0.09, 0.19], [0.032, 0.25], [0.032, 0.34]], 18), 0x4a9a8a, M(-0.2, 0.84, 0), 'crystal'); add(tube([[-0.2, 1.17, 0], [-0.1, 1.24, 0], [0.08, 1.14, 0], [0.24, 1.0, 0]], (t) => 0.026 - 0.012 * t, 10, 9), 0xa87a48, M(), 'metal'); add(lathe([[0.001, 0], [0.09, 0], [0.095, 0.05], [0.035, 0.13], [0.03, 0.19], [0.04, 0.2]], 16), 0x5a78b0, M(0.25, 0.8, 0), 'crystal'); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; add(cyl(0.007, 0.007, 0.12, 5), IRON, M(-0.2 + Math.sin(a) * 0.09, 0.81, Math.cos(a) * 0.09), 'metal'); }
      add(lathe([[0.001, 0], [0.04, 0], [0.045, 0.04], [0.015, 0.05]], 12), 0x8a7440, M(-0.2, 0.755, 0), 'metal'); add(lathe([[0.001, 0], [0.01, 0.01], [0.001, 0.045]], 7), 0x60a0ff, M(-0.2, 0.8, 0), 'glow'); break;
    case 'netpile':
      add(sph(0.7, 20, 10), 0x7c7860, M(0, 0.08, 0, 0, 0, 0, 1.3, 0.42, 1.1), 'cloth', 0.05); for (let i = 0; i < 16; i++) { const a = r.range(0, TAU), d = r.range(0.2, 0.75); add(tube([[Math.sin(a) * d * 1.2, 0.36 - d * 0.32, Math.cos(a) * d], [Math.sin(a + 0.5) * d * 1.3, 0.4 - d * 0.34, Math.cos(a + 0.5) * d], [Math.sin(a + 1) * d * 1.2, 0.36 - d * 0.34, Math.cos(a + 1) * d]], () => 0.014, 7, 5), 0xa09a78, M(), 'cloth'); }
      for (let i = 0; i < 5; i++) add(sph(0.075, 10, 8), i % 2 ? 0x8a4030 : 0x9a7a4a, M(r.range(-0.7, 0.7), 0.2, r.range(-0.6, 0.6)), 'wood'); break;
    case 'bones': {
      add(sph(0.12, 16, 12), 0xd8ceb4, M(0, 0.13, -0.02, 0, 0, 0, 0.88, 1, 1.12), 'bone'); add(box(0.11, 0.06, 0.09), 0xd0c5a8, M(0, 0.04, 0.09), 'bone', 0.006); for (const s of [-1, 1]) add(sph(0.03, 9, 7), 0x100c0a, M(s * 0.045, 0.13, 0.095, 0, 0, 0, 1, 1, 0.6), 'plain'); add(cone(0.014, 0.035, 4), 0x100c0a, M(0, 0.092, 0.115), 'plain');
      for (let i = 0; i < 6; i++) { const a = r.range(0, TAU), x = r.range(-0.5, 0.5), z = r.range(-0.45, 0.45), l = r.range(0.18, 0.3), dx = Math.sin(a) * l, dz = Math.cos(a) * l; add(tube([[x - dx, 0.03, z - dz], [x, 0.045, z], [x + dx, 0.03, z + dz]], (t) => 0.017 + 0.014 * Math.pow(Math.abs(t - 0.5) * 2, 4), 9, 7), 0xd8ceb4, M(), 'bone'); } for (let i = 0; i < 5; i++) add(tube([[-0.42 + i * 0.075, 0.01, -0.3], [-0.42 + i * 0.075, 0.19, -0.23], [-0.4 + i * 0.075, 0.13, -0.05]], (t) => 0.012 * (1 - t * 0.5), 8, 6), 0xd8ceb4, M(), 'bone'); break;
    }
    case 'sarcophagus': {
      add(box(1.1, 0.14, 2.3), 0x7a7468, M(0, 0.07, 0), 'rock'); add(box(0.94, 0.72, 2.12), 0x8e8779, M(0, 0.48, 0), 'masonry'); add(box(1.08, 0.12, 2.26), 0x9a9384, M(0, 0.9, 0), 'rock', 0.004);
      add(sph(0.15, 16, 12), 0xaaa292, M(0, 1.02, -0.78, 0, 0, 0, 0.9, 0.75, 1.1), 'rock'); add(sph(0.3, 18, 12), 0xaaa292, M(0, 0.98, -0.35, 0, 0, 0, 0.95, 0.5, 1.3), 'rock'); add(sph(0.26, 18, 12), 0xaaa292, M(0, 0.96, 0.38, 0, 0, 0, 0.85, 0.45, 2.4), 'rock'); for (const s of [-1, 1]) add(tube([[s * 0.28, 1.05, -0.5], [s * 0.3, 1.08, -0.2], [s * 0.04, 1.14, -0.18]], () => 0.05, 8, 8), 0xaaa292, M(), 'rock'); size = [1.0, 2.2]; break;
    }
    case 'pew':
      add(box(2.2, 0.055, 0.42), OAK, M(0, 0.45, 0), 'wood'); add(box(2.2, 0.5, 0.045), OAK, M(0, 0.76, 0.22, 0.12, 0, 0), 'planks'); add(box(2.26, 0.07, 0.08), DARK, M(0, 1.02, 0.25), 'wood'); for (const x of [-1.05, 0, 1.05]) { add(box(0.06, 0.45, 0.4), DARK, M(x, 0.22, 0), 'wood'); add(box(0.06, 0.6, 0.09), DARK, M(x, 0.74, 0.23, 0.12), 'wood'); } size = [2.2, 0.5]; break;
    case 'brazier':
      add(lathe([[0.001, -0.02], [0.2, 0], [0.4, 0.16], [0.46, 0.32], [0.42, 0.32], [0.34, 0.18], [0.001, 0.14]], 20), 0x3e3836, M(0, 0.72, 0), 'metal'); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; add(tube([[Math.sin(a) * 0.38, 0.95, Math.cos(a) * 0.38], [Math.sin(a) * 0.15, 0.45, Math.cos(a) * 0.15], [Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4]], () => 0.026, 9, 7), 0x3e3836, M(), 'metal'); } add(new THREE.TorusGeometry(0.17, 0.016, 5, 18), 0x3e3836, M(0, 0.45, 0, Math.PI / 2, 0, 0), 'metal');
      for (let i = 0; i < 14; i++) { const a = r.range(0, TAU), d = r.range(0, 0.3); add(boulderGeo(0.07, 1, i), i % 3 ? 0xff5a18 : 0x2a1c16, M(Math.sin(a) * d, 0.95 + (0.3 - d) * 0.15, Math.cos(a) * d), i % 3 ? 'glow' : 'rock'); } flames(0, 0.96, 0, 1.25); size = [0.8, 0.8]; light = 0xff9030; break;
    case 'urn':
      add(lathe([[0.001, 0], [0.15, 0], [0.17, 0.04], [0.3, 0.32], [0.31, 0.46], [0.2, 0.68], [0.15, 0.74], [0.19, 0.82], [0.2, 0.84], [0.13, 0.84]], 22), 0x86634a, M(), 'plaster', 0.004); add(new THREE.TorusGeometry(0.308, 0.014, 5, 26), 0x4a3428, M(0, 0.42, 0, Math.PI / 2, 0, 0), 'plaster'); add(lathe([[0.001, 0], [0.18, 0], [0.12, 0.06], [0.03, 0.08], [0.04, 0.13], [0.001, 0.15]], 18), 0x74543e, M(0, 0.84, 0), 'plaster'); for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.09, 0.02, 6, 14), 0x7a5a42, M(s * 0.26, 0.62, 0), 'plaster'); size = [0.6, 0.6]; break;
  }
  return { mesh: solid(merge(p)), size, light };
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
      const vein = (pts: [number, number, number][], r0: number, c: number) => part(tube(pts, (t) => r0 * (1 - t * 0.55) * (1 + 0.12 * Math.sin(t * 22)), 14, 9), c, undefined, 0.012, 3, 'flesh');
      const bag = new THREE.SphereGeometry(1.1, 34, 24), bp = bag.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), a = Math.atan2(z, x), k = 1 + 0.1 * Math.sin(a * 3 + y * 2) + 0.06 * Math.sin(y * 5 + a); bp.setXYZ(i, x * k, y * 1.25, z * k); }
      const body = solid(merge([
        gradient(part(bag, 0xffffff, M(0, 1.6, 0), 0.02, 21, 'flesh'), 0.3, 2.9, 0x4a0a16, 0xa82434),
        part(new THREE.TorusGeometry(0.98, 0.17, 10, 30), 0x5a0a18, M(0, 1.7, 0, Math.PI / 2, 0, 0), 0.05, 4, 'flesh'),
        ...Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU, l = 1.7 + (i % 3) * 0.35; return vein([[Math.sin(a) * 0.7, 1.3, Math.cos(a) * 0.7], [Math.sin(a + 0.2) * 1.25, 0.6, Math.cos(a + 0.2) * 1.25], [Math.sin(a + 0.1) * l, -0.1, Math.cos(a + 0.1) * l]], 0.24, i % 2 ? 0x6a1020 : 0x3e1028); }),
        ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + 0.2; return vein([[Math.sin(a) * 0.85, 0.7, Math.cos(a) * 0.85], [Math.sin(a + 0.35) * 1.16, 1.6, Math.cos(a + 0.35) * 1.16], [Math.sin(a + 0.1) * 0.6, 2.7, Math.cos(a + 0.1) * 0.6]], 0.075, 0xc84050); }),
        vein([[0, 2.7, 0], [0.12, 3.3, 0.1], [0, 4.2, 0]], 0.48, 0x6a1422), vein([[0.3, 2.6, 0.2], [0.8, 3.1, 0.3], [1.1, 4.1, 0.2]], 0.26, 0x5a1020), vein([[-0.35, 2.6, -0.1], [-0.8, 3.2, -0.3], [-0.9, 4.2, -0.6]], 0.24, 0x3e1028),
      ]));
      body.name = 'valve-body';
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.16, 3), new THREE.MeshBasicMaterial({ color: 0xff4060, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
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
    case 'sack': {
      const g = part(lathe([[0.001, 0], [0.3, 0.0], [0.4, 0.14], [0.36, 0.36], [0.17, 0.55], [0.09, 0.6], [0.15, 0.7], [0.11, 0.71]], 20), 0x8a7a58, undefined, 0.022, 4, 'cloth');
      return solid(merge([g, part(new THREE.TorusGeometry(0.1, 0.018, 6, 16), 0x5a4a30, M(0, 0.6, 0, Math.PI / 2, 0, 0), 0, 1, 'cloth')]));
    }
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

/** A weathered finger-post. */
export function signpost(): THREE.Mesh {
  const p = [part(tube([[0, -0.4, 0], [0.02, 1.2, 0], [0, 2.5, 0.02]], (t) => 0.085 - 0.02 * t, 8, 8), 0x5e4a38, undefined, 0.005, 1, 'wood')];
  const board = (y: number, x: number, z: number, ry: number, rz: number, w: number, flip: number) => {
    const s = new THREE.Shape(); s.moveTo(-w / 2, -0.13); s.lineTo(w / 2, -0.13); s.lineTo(w / 2 + 0.17, 0); s.lineTo(w / 2, 0.13); s.lineTo(-w / 2, 0.13); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false }); g.translate(0, 0, -0.022); if (flip < 0) g.rotateY(Math.PI); g.deleteAttribute('uv');
    const m = M(x, y, z, 0, ry, rz); p.push(part(g, 0x8a6e4a, m, 0.006, 2, 'wood'));
    for (let i = 0; i < 7; i++) p.push(part(box(0.06, 0.075, 0.052), 0x2c2016, m.clone().multiply(M(-w * 0.34 + i * w * 0.11, 0, 0, 0, 0, (i % 3 - 1) * 0.2)), 0, 1, 'plain'));
  };
  board(2.05, 0.45, 0.06, 0, 0.06, 1.15, 1); board(1.7, -0.45, 0.05, 0.6, -0.07, 1.1, -1); board(1.36, 0.28, -0.05, -0.9, 0.05, 1.0, 1);
  for (let i = 0; i < 4; i++) p.push(part(boulderGeo(0.17, 1, i), 0x77716a, M(Math.sin(i * 1.7) * 0.2, 0.03, Math.cos(i * 1.7) * 0.2), 0, 1, 'rock'));
  return solid(merge(p));
}

export function dockMesh(length: number, width: number, height: number): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [], r = new Rng(77);
  const add = (g: THREE.BufferGeometry, c: number, m: THREE.Matrix4, s: SurfaceName, j = 0) => parts.push(part(g, c, m, j, parts.length, s));
  for (let z = -length / 2; z < length / 2; z += 0.36) add(box(width + r.range(-0.12, 0.16), 0.08, 0.325), shade(0x7e6a50, r.range(0.75, 1.12)), M(r.range(-0.05, 0.05), height + r.range(-0.012, 0.012), z + 0.18, 0, r.range(-0.015, 0.015), 0), 'wood');
  for (const s of [-1, 0, 1]) add(box(0.18, 0.2, length), 0x54432f, M(s * width * 0.4, height - 0.14, 0), 'wood');
  for (let z = -length / 2; z <= length / 2; z += 4) {
    for (const s of [-1, 1]) {
      add(tube([[s * (width / 2 + 0.02), -6, z], [s * (width / 2 + 0.04), height * 0.5, z], [s * (width / 2), height + 0.85, z]], () => 0.15, 6, 10), 0x57452f, M(), 'wood', 0.012);
      for (let k = 0; k < 3; k++) add(new THREE.TorusGeometry(0.165, 0.022, 5, 14), 0xa89a78, M(s * (width / 2), height + 0.5 + k * 0.045, z, Math.PI / 2, 0, 0), 'cloth');
      if (z + 4 <= length / 2) add(tube([[s * width / 2, height + 0.6, z], [s * width / 2, height + 0.28, z + 2], [s * width / 2, height + 0.6, z + 4]], () => 0.022, 12, 6), 0xa89a78, M(), 'cloth');
    }
    add(tube([[-width / 2, height - 0.3, z], [width / 2, height - 1.5, z]], () => 0.07, 3, 7), 0x54432f, M(), 'wood');
  }
  return solid(merge(parts));
}

export function itemPickupMesh(type: string, color = 0xa08060): THREE.Mesh {
  const p: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: number, m: THREE.Matrix4, s: SurfaceName, j = 0) => p.push(part(g, c, m, j, 1 + p.length, s));
  const plain = color === 0xa08060;
  switch (type) {
    case 'book': { const c = plain ? 0x6a2a20 : color; for (const y of [0.004, 0.058]) add(box(0.25, 0.009, 0.34), c, M(0, y, 0), 'cloth'); add(cyl(0.031, 0.031, 0.34, 10), c, M(-0.12, 0.031, 0, Math.PI / 2, 0, 0, 0.5, 1, 1), 'cloth'); add(box(0.235, 0.046, 0.32), 0xddd0ac, M(0.004, 0.031, 0), 'wood'); add(box(0.1, 0.004, 0.13), 0xb09450, M(0.01, 0.064, 0), 'metal'); for (const x of [-1, 1]) for (const z of [-1, 1]) add(box(0.035, 0.068, 0.035), 0xb09450, M(0.004 + x * 0.106, 0.031, z * 0.152), 'metal'); break; }
    case 'potion': add(lathe([[0.001, 0], [0.055, 0], [0.078, 0.05], [0.066, 0.1], [0.025, 0.14], [0.023, 0.18], [0.031, 0.19]], 16), color, M(), 'crystal'); add(cyl(0.021, 0.018, 0.045, 9), 0x9a7a50, M(0, 0.2, 0), 'wood'); add(new THREE.TorusGeometry(0.026, 0.005, 5, 12), 0xb0a080, M(0, 0.152, 0, Math.PI / 2, 0, 0), 'cloth'); break;
    case 'ingredient': for (let i = 0; i < 5; i++) add(boulderGeo(0.045, 2, i), shade(color, 0.8 + i * 0.1), M(Math.sin(i * 1.3) * 0.055, 0.035 + (i === 4 ? 0.05 : 0), Math.cos(i * 1.3) * 0.055), 'fungus'); add(blade(0.13, 0.018, 0.5), 0x5a6a3a, M(0.03, 0.03, 0, 0, 1, 0), 'leaf'); break;
    case 'gold': for (let i = 0; i < 9; i++) add(cyl(0.032, 0.032, 0.007, 14), 0xd0a840, M(Math.sin(i * 2.4) * 0.018 * Math.sqrt(i), 0.005 + Math.max(0, 5 - i) * 0.007, Math.cos(i * 2.4) * 0.018 * Math.sqrt(i), i > 6 ? 0.3 : 0, 0, 0), 'metal'); break;
    case 'food': add(sph(0.1, 16, 10), plain ? 0xa87440 : color, M(0, 0.055, 0, 0, 0, 0, 1.35, 0.68, 1), 'skin', 0.004); for (let i = 0; i < 3; i++) add(box(0.012, 0.012, 0.12), shade(plain ? 0xa87440 : color, 0.6), M(-0.05 + i * 0.05, 0.118 - Math.abs(i - 1) * 0.012, 0, 0, 0.4, 0), 'skin'); break;
    default: add(new THREE.BoxGeometry(0.27, 0.13, 0.22, 5, 3, 4), color, M(0, 0.066, 0), 'cloth', 0.01); add(box(0.285, 0.03, 0.03), 0x6a5236, M(0, 0.13, 0), 'cloth'); add(box(0.03, 0.03, 0.235), 0x6a5236, M(0, 0.131, 0), 'cloth');
  }
  return solid(merge(p));
}
