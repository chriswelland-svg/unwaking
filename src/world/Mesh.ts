/**
 * Mesh-building kit. Everything visible is assembled from coloured primitives, each tagged with a
 * surface id (see render/materials.ts), then merged so an object costs one draw call.
 */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng, hashString } from '../engine/math';
import { SURF, VC_BASIC, VC_MAT, VC_MAT_DS, type SurfaceName } from '../render/materials';

export { VC_BASIC, VC_MAT, VC_MAT_DS };

// ───────────────────────── helpers ─────────────────────────
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

let surfaceDefault: SurfaceName = 'plain';
/** Build with a default surface for every part() that does not name one. */
export function withSurface<T>(s: SurfaceName, fn: () => T): T {
  const prev = surfaceDefault; surfaceDefault = s;
  try { return fn(); } finally { surfaceDefault = prev; }
}

/** Texture coordinates in metres, projected per face, with V along the longest side so grain follows the piece. */
function metricUV(g: THREE.BufferGeometry, scale: THREE.Vector3, upright = false) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  g.computeBoundingBox();
  const size = g.boundingBox!.getSize(new THREE.Vector3()).multiply(scale);
  const dims = [size.x, size.y, size.z];
  const long = upright || dims[1] >= Math.max(dims[0], dims[2]) * 0.8 ? 1 : dims[0] > dims[2] ? 0 : 2;
  const uv = new Float32Array(pos.count * 2);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), e = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, i + k).multiply(scale);
    n.subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0]));
    const an = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    const ax = an[0] >= an[1] && an[0] >= an[2] ? 0 : an[1] >= an[2] ? 1 : 2;
    const rest = [0, 1, 2].filter((d) => d !== ax);
    const vAxis = rest.includes(long) ? long : rest[1], uAxis = rest.find((d) => d !== vAxis)!;
    for (let k = 0; k < 3; k++) { uv[(i + k) * 2] = v[k].getComponent(uAxis) + ax * 0.37; uv[(i + k) * 2 + 1] = v[k].getComponent(vAxis); }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Colour a primitive and bake a transform, ready for merging. */
export function part(geo: THREE.BufferGeometry, color: number, m?: THREE.Matrix4, jitter = 0, seed = 1, surface: SurfaceName = surfaceDefault): THREE.BufferGeometry {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (g === geo) g = geo.clone();
  const boxy = jitter === 0 && (geo.type === 'BoxGeometry' || geo.type === 'PlaneGeometry');
  if (jitter > 0) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const h = hashString(`${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)},${seed}`);
      const r = new Rng(h);
      pos.setXYZ(i, x + r.range(-jitter, jitter), y + r.range(-jitter, jitter), z + r.range(-jitter, jitter));
    }
  }
  metricUV(g, m ? _s.setFromMatrixScale(m).clone() : new THREE.Vector3(1, 1, 1), surface === 'masonry');
  if (m) g.applyMatrix4(m);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(n).fill(SURF[surface]), 1));
  g.computeVertexNormals();
  // round forms shade smoothly; real corners stay sharp
  return boxy ? g : toCreasedNormals(g, 0.95);
}

/** Re-project texture coordinates from final positions, so tiled pieces share one continuous surface. */
export function continuous(g: THREE.BufferGeometry): THREE.BufferGeometry { metricUV(g, new THREE.Vector3(1, 1, 1), true); return g; }

/** Tint a finished part by height (local y): moss at the foot, sun-bleaching at the top. */
export function gradient(g: THREE.BufferGeometry, y0: number, y1: number, low: number, high: number): THREE.BufferGeometry {
  const pos = g.attributes.position as THREE.BufferAttribute, col = g.attributes.color as THREE.BufferAttribute;
  const a = new THREE.Color(low), b = new THREE.Color(high), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { c.copy(a).lerp(b, Math.min(1, Math.max(0, (pos.getY(i) - y0) / (y1 - y0)))); col.setXYZ(i, c.r, c.g, c.b); }
  return g;
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false)!;
  g.computeBoundingSphere();
  return g;
}

/** A shadow-casting mesh. */
export function solid(geo: THREE.BufferGeometry, mat: THREE.Material = VC_MAT) {
  const m = new THREE.Mesh(geo, mat);
  if (mat !== VC_BASIC) m.castShadow = m.receiveShadow = true;
  return m;
}

export function meshOf(parts: THREE.BufferGeometry[], mat: THREE.Material = VC_MAT) { return solid(merge(parts), mat); }

/** A tube along a curve with a radius profile: stalks, ribs, roots, horns, tails. */
export function tube(points: [number, number, number][], radius: (t: number) => number, segs = 10, sides = 8, squash = 1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const fr = curve.computeFrenetFrames(segs, false);
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const p = curve.getPointAt(i / segs), r = radius(i / segs);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2, cx = Math.cos(a) * r, cy = Math.sin(a) * r * squash;
      const n = fr.normals[i], b = fr.binormals[i];
      pos.push(p.x + n.x * cx + b.x * cy, p.y + n.y * cx + b.y * cy, p.z + n.z * cx + b.z * cy);
    }
  }
  for (let i = 0; i < segs; i++) for (let k = 0; k < sides; k++) {
    const a = i * sides + k, b = i * sides + ((k + 1) % sides);
    idx.push(a, b, a + sides, b, b + sides, a + sides);
  }
  for (const [row, flip] of [[0, true], [segs, false]] as const) {
    const c = pos.length / 3, p = curve.getPointAt(row / segs); pos.push(p.x, p.y, p.z);
    for (let k = 0; k < sides; k++) { const a = row * sides + k, b = row * sides + ((k + 1) % sides); if (flip) idx.push(c, b, a); else idx.push(c, a, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}
/** A solid of revolution from [radius, height] pairs. */
export const lathe = (pts: [number, number][], seg = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), seg);

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt: number, rb: number, h: number, seg = 7) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const cone = (r: number, h: number, seg = 7) => new THREE.ConeGeometry(r, h, seg);
export const sph = (r: number, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h);
export const ico = (r: number, d = 0) => new THREE.IcosahedronGeometry(r, d);

export function shade(c: number, f: number) {
  const col = new THREE.Color(c); col.multiplyScalar(f); return col.getHex();
}

export const TAU = Math.PI * 2;
export const hemi = (r: number, w = 16, h = 6, arc = 0.5) => new THREE.SphereGeometry(r, w, h, 0, TAU, 0, Math.PI * arc);
/** A flat pointed leaf or blade, double sided by geometry. */
export function blade(len: number, w: number, bend: number): THREE.BufferGeometry {
  const p: number[] = [], idx: number[] = [];
  for (const [t, ww] of [[0, 0.5], [0.45, 1], [1, 0]] as const) for (const s of ww ? [-1, 1] : [0]) p.push(s * w * ww, len * t * (1 - 0.2 * bend * t), bend * len * t * t);
  idx.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 2, 1, 0, 2, 3, 1, 4, 3, 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  return g;
}
/** Lumpy stone: an icosphere pushed around by noise that is continuous across faces. */
export function boulderGeo(s: number, detail: number, seed: number, rough = 0.22): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(s, detail), pos = g.attributes.position as THREE.BufferAttribute;
  const r = new Rng(seed), k = Array.from({ length: 7 }, () => [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1), r.range(0.55, 0.92)]);
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).divideScalar(s);
    let d = 1 + rough * 0.5 * Math.sin(v.x * 5.1 + seed) * Math.sin(v.y * 4.3 + seed * 1.7) * Math.sin(v.z * 4.7 + 1.1);
    for (const [x, y, z, cut] of k) { const h = n.set(x, y, z).normalize().dot(v) * d; if (h > cut) d *= 1 - (h - cut) * 0.85; } // chiselled planes
    pos.setXYZ(i, v.x * d * s, v.y * d * s, v.z * d * s);
  }
  return g;
}

