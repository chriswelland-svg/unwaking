/** People, creatures, weapons and the first-person arms. Rig pivots match Actor.animate(). */
import * as THREE from 'three';
import type { Appearance, CreatureModel, WeaponModel } from '../data/types';
import { Rng } from '../engine/math';
import {
  M, TAU, VC_MAT, VC_MAT_DS, blade, boulderGeo, box, cone, cyl, gradient, hemi, lathe, merge, part, shade, solid, sph, tube,
} from './Mesh';
import type { SurfaceName } from '../render/materials';

type Geo = THREE.BufferGeometry;
type P3 = [number, number, number];

// ───────────────────────── weapons ─────────────────────────
/** A double-edged blade with a diamond section, along +y from y0. */
function bladeGeo(len: number, w: number, t: number, taper = 0.55): Geo {
  const p: number[] = [], idx: number[] = [], rows: [number, number][] = [[0, 1], [0.35, 0.96], [0.8, taper + 0.18], [0.93, taper * 0.72]];
  for (const [y, k] of rows) p.push(-w * k, y * len, 0, 0, y * len, t, w * k, y * len, 0, 0, y * len, -t);
  p.push(0, len, 0);
  for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < 4; k++) { const a = r * 4 + k, b = r * 4 + ((k + 1) % 4); idx.push(a, b, a + 4, b, b + 4, a + 4); }
  for (let k = 0; k < 4; k++) idx.push(12 + k, 12 + ((k + 1) % 4), 16);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  return g;
}

export function weaponMesh(model: WeaponModel | 'fist', color = 0x9aa0a8): THREE.Mesh {
  const p: Geo[] = [];
  const add = (g: Geo, c: number, m: THREE.Matrix4, s: SurfaceName) => p.push(part(g, c, m, 0, 1, s));
  const LEATHER = 0x4a3020, BRASS = 0xa88a50, WOOD = 0x6a4c34;
  const grip = (y0: number, y1: number, r = 0.017) => { add(lathe([[0.001, y0], [r, y0], [r * 1.15, (y0 + y1) / 2], [r * 0.95, y1], [0.001, y1]], 10), LEATHER, M(), 'cloth'); for (let y = y0 + 0.012; y < y1; y += 0.02) add(new THREE.TorusGeometry(r * 1.08, 0.0028, 4, 10), shade(LEATHER, 0.6), M(0, y, 0, Math.PI / 2, 0.12, 0), 'cloth'); };
  const guard = (y: number, w: number) => { add(tube([[-w, y + 0.016, 0], [-w * 0.5, y, 0], [w * 0.5, y, 0], [w, y + 0.016, 0]], (t) => 0.011 + 0.006 * Math.abs(t - 0.5) * 2, 10, 8), BRASS, M(), 'metal'); add(sph(0.022, 10, 7), BRASS, M(0, y, 0), 'metal'); };
  const pommel = (y: number, r = 0.026) => add(sph(r, 12, 8), BRASS, M(0, y, 0, 0, 0, 0, 1, 0.85, 0.7), 'metal');
  switch (model) {
    case 'dagger': grip(-0.05, 0.05); pommel(-0.06, 0.021); guard(0.06, 0.07); add(bladeGeo(0.3, 0.021, 0.006), color, M(0, 0.065, 0), 'metal'); break;
    case 'sword': grip(-0.08, 0.08); pommel(-0.1); guard(0.09, 0.11); add(bladeGeo(0.66, 0.028, 0.007), color, M(0, 0.095, 0), 'metal'); add(box(0.008, 0.42, 0.0155), shade(color, 0.6), M(0, 0.32, 0), 'metal'); break;
    case 'longsword': grip(-0.14, 0.1, 0.018); pommel(-0.165, 0.032); guard(0.11, 0.145); add(bladeGeo(0.95, 0.032, 0.008), color, M(0, 0.115, 0), 'metal'); add(box(0.009, 0.62, 0.0175), shade(color, 0.6), M(0, 0.44, 0), 'metal'); break;
    case 'axe': {
      add(tube([[0, -0.12, 0], [0.012, 0.2, 0], [-0.01, 0.62, 0]], (t) => 0.018 + 0.004 * Math.cos(t * 5), 10, 8), WOOD, M(), 'wood');
      const s = new THREE.Shape(); s.moveTo(-0.03, 0.05); s.lineTo(0.03, 0.045); s.quadraticCurveTo(0.12, 0.05, 0.2, 0.15); s.quadraticCurveTo(0.235, 0, 0.19, -0.17); s.quadraticCurveTo(0.11, -0.06, 0.03, -0.045); s.lineTo(-0.03, -0.05); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.011, bevelSize: 0.012, bevelSegments: 1, curveSegments: 8 }); g.translate(0, 0, -0.004); g.deleteAttribute('uv');
      add(g, color, M(0, 0.54, 0), 'metal'); add(cyl(0.028, 0.028, 0.11, 10), shade(color, 0.7), M(-0.008, 0.54, 0), 'metal'); grip(-0.1, 0.05, 0.02); break;
    }
    case 'mace': {
      add(cyl(0.016, 0.018, 0.62, 10), WOOD, M(0, 0.21, 0), 'wood'); grip(-0.1, 0.06, 0.02); pommel(-0.11);
      add(lathe([[0.02, 0], [0.05, 0.03], [0.055, 0.09], [0.03, 0.15], [0.001, 0.19]], 14), color, M(0, 0.46, 0), 'metal');
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.05, 0.035); s.lineTo(0.05, 0.09); s.lineTo(0, 0.14); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }); g.translate(0.045, 0, -0.006); g.deleteAttribute('uv'); add(g, shade(color, 0.85), M(0, 0.47, 0, 0, a, 0), 'metal'); }
      break;
    }
    case 'club': add(tube([[0, -0.12, 0], [0.01, 0.2, 0.01], [-0.01, 0.6, 0]], (t) => 0.024 + 0.05 * t * t, 10, 9), color, M(), 'wood'); for (let i = 0; i < 9; i++) add(cone(0.011, 0.045, 6), 0x5a5a5c, M(0, 0.42 + (i % 3) * 0.07, 0, 0, i * 2.2, 0).multiply(M(0.075, 0, 0, 0, 0, -Math.PI / 2)), 'metal'); grip(-0.1, 0.06, 0.028); break;
    case 'spear': add(tube([[0, -0.6, 0], [0.006, 0.4, 0], [0, 1.36, 0]], () => 0.017, 8, 8), WOOD, M(), 'wood'); add(bladeGeo(0.3, 0.034, 0.011, 0.5), color, M(0, 1.36, 0), 'metal'); add(cyl(0.02, 0.025, 0.12, 10), color, M(0, 1.33, 0), 'metal'); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; add(blade(0.15, 0.012, 0.5), 0x8a2a24, M(0, 1.28, 0, Math.PI, a, 0), 'hair'); } break;
    case 'staff': {
      add(tube([[0, -0.5, 0], [0.02, 0.1, 0.01], [-0.015, 0.7, 0], [0, 1.2, 0]], (t) => 0.019 + 0.004 * Math.sin(t * 20), 16, 8), color, M(), 'wood');
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; add(tube([[0, 1.16, 0], [Math.sin(a) * 0.075, 1.26, Math.cos(a) * 0.075], [Math.sin(a) * 0.05, 1.4, Math.cos(a) * 0.05]], (t) => 0.014 * (1 - t * 0.7), 6, 6), color, M(), 'wood'); }
      add(new THREE.OctahedronGeometry(0.052, 0), 0x9a80ff, M(0, 1.3, 0, 0, 0.4, 0, 0.8, 1.3, 0.8), 'glow'); break;
    }
    case 'bow': {
      const pts: P3[] = [[0, -0.62, -0.16], [0, -0.56, -0.2], [0, -0.32, -0.06], [0, 0, 0], [0, 0.32, -0.06], [0, 0.56, -0.2], [0, 0.62, -0.16]];
      add(tube(pts, (t) => 0.008 + 0.012 * Math.sin(t * Math.PI), 24, 8, 0.7), color, M(), 'wood'); add(tube([[0, -0.07, -0.002], [0, 0, 0], [0, 0.07, -0.002]], () => 0.022, 4, 9), LEATHER, M(), 'cloth');
      add(cyl(0.0022, 0.0022, 1.2, 4), 0xe0d8c8, M(0, 0, -0.18), 'cloth'); break;
    }
    case 'fist': add(sph(0.05, 10, 8), 0xc89a78, M(0, 0, 0, 0, 0, 0, 0.9, 0.9, 1.1), 'skin'); break;
  }
  return solid(merge(p));
}

/** Round shield: planked, iron rim and boss, painted face. Faces +z. */
export function shieldMesh(color: number): THREE.Mesh {
  const p = [part(new THREE.CylinderGeometry(0.27, 0.27, 0.025, 28), color, M(0, 0, 0, Math.PI / 2, 0, 0), 0, 1, 'planks'), part(new THREE.TorusGeometry(0.27, 0.017, 8, 32), 0x6e7074, M(), 0, 1, 'metal'), part(hemi(0.075, 16, 7), 0x7e8084, M(0, 0, 0.012, Math.PI / 2, 0, 0, 1, 0.8, 1), 0, 1, 'metal')];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; p.push(part(sph(0.011, 6, 5), 0x8e9094, M(Math.cos(a) * 0.235, Math.sin(a) * 0.235, 0.014), 0, 1, 'metal')); }
  p.push(part(new THREE.TorusGeometry(0.155, 0.012, 5, 28), shade(color, 1.7), M(0, 0, 0.012, 0, 0, 0, 1, 1, 0.3), 0, 1, 'plaster'));
  return solid(merge(p));
}

/** A relaxed or gripping hand. Fingers curl around the local y axis; the wrist is at +z. */
function handParts(skin: number, side: number, s = 1): Geo[] {
  const p: Geo[] = [];
  const add = (g: Geo, m: THREE.Matrix4) => p.push(part(g, skin, M(0, 0, 0, 0, 0, 0, s, s, s).multiply(m), 0, 1, 'skin'));
  add(sph(0.043, 12, 9), M(side * 0.012, 0, 0.035, 0, 0, 0, 0.72, 1.05, 1.15));
  for (let i = 0; i < 4; i++) { const y = 0.036 - i * 0.0235, l = [0.92, 1, 0.95, 0.8][i]; add(tube([[side * 0.026, y, 0.012], [side * 0.034, y, -0.024 * l], [side * 0.006, y, -0.043 * l], [side * -0.024, y, -0.028 * l], [side * -0.026, y, -0.004]], (t) => 0.0125 * (1 - t * 0.25), 9, 7), M()); }
  add(tube([[side * -0.006, 0.034, 0.045], [side * -0.03, 0.042, 0.012], [side * -0.022, 0.034, -0.024]], (t) => 0.015 * (1 - t * 0.25), 6, 7), M());
  return p;
}

/** First-person arm. The hand is at the origin with the forearm running back along +z. */
export function viewArm(skin: number, sleeve: number, side = 1) {
  const p = handParts(skin, side, 1.12);
  p.push(gradient(part(tube([[0, 0, 0.06], [side * 0.012, -0.012, 0.18], [side * 0.03, -0.03, 0.36]], (t) => 0.03 + 0.014 * t, 6, 12), skin, undefined, 0, 1, 'skin'), -1, 1, skin, skin));
  p.push(part(tube([[side * 0.008, -0.008, 0.135], [side * 0.02, -0.02, 0.3], [side * 0.05, -0.05, 0.62]], (t) => 0.05 + 0.028 * t + 0.003 * Math.sin(t * 26), 14, 14), sleeve, undefined, 0, 1, 'cloth'));
  p.push(part(tube([[side * 0.006, -0.006, 0.118], [side * 0.01, -0.01, 0.17]], () => 0.055, 3, 14), 0x4a3424, undefined, 0, 1, 'cloth'));
  for (const z of [0.128, 0.158]) p.push(part(new THREE.TorusGeometry(0.0565, 0.004, 5, 18), 0x9a8458, M(side * 0.008, -0.008, z), 0, 1, 'metal'));
  const g = new THREE.Group();
  g.add(solid(merge(p)));
  return g;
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
  /** Lower limbs, bent automatically from the pose of the upper ones. */
  joints: { forearms: [THREE.Group, THREE.Group]; shins: [THREE.Group, THREE.Group] };
}

/** Bend elbows and knees to follow the shoulders and hips. Call after posing the rig. */
export function bendJoints(h: HumanoidRig) {
  const { forearms: [fl, fr], shins: [sl, sr] } = h.joints;
  fl.rotation.x = -0.22 - Math.max(0, -h.leftArm.rotation.x) * 0.45; fr.rotation.x = -0.22 - Math.max(0, -h.rightArm.rotation.x) * 0.3;
  sl.rotation.x = 0.06 + Math.max(0, h.leftLeg.rotation.x) * 1.1; sr.rotation.x = 0.06 + Math.max(0, h.rightLeg.rotation.x) * 1.1;
}

/** Skull with brow, sockets, cheeks and jaw, about 0.31 m tall and facing +z. */
function skull(broad: number): Geo {
  const g = new THREE.SphereGeometry(1, 26, 20), pos = g.attributes.position as THREE.BufferAttribute;
  const bumpAt = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ax = Math.abs(x);
    let X = x * 0.106, Y = y * 0.152, Z = z * 0.126;
    const jaw = Math.max(0, -y - 0.1);
    X *= 1 - jaw * 0.34 / broad; if (z < 0) Z *= 1 - jaw * 0.42; else Z += jaw * 0.012;
    const front = z > 0 ? 1 : 0;
    Z += front * (0.013 * bumpAt(ax, y, z, 0.3, 0.33, 0.9, 0.24) - 0.019 * bumpAt(ax, y, z, 0.38, 0.1, 0.92, 0.2) + 0.009 * bumpAt(ax, y, z, 0.52, -0.2, 0.83, 0.26) + 0.014 * bumpAt(x, y, z, 0, -0.82, 0.55, 0.24) + 0.008 * bumpAt(x, y, z, 0, -0.5, 0.88, 0.18));
    pos.setXYZ(i, X, Y, Z);
  }
  return g;
}

export function humanoid(a: Appearance, scale = 1): HumanoidRig {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const bw = a.build === 'broad' ? 1.15 : a.build === 'slim' ? 0.92 : 1, H = a.height ?? 1;
  body.scale.set(bw * scale, H * scale, bw * scale);
  const o1 = a.outfit, o2 = a.outfit2 ?? shade(a.outfit, 0.7), robe = a.hat === 'hood', mail = a.hat === 'helm';
  const LEATHER = 0x4a3222, fab: SurfaceName = 'cloth';
  const rnd = new Rng(a.skin ^ a.outfit ^ a.hair);
  const flat = (pts: [number, number][], z: number, seg = 20) => { const g = lathe(pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts, seg); g.scale(1, 1, z); return g; };

  // torso: shoulders, waist, belt and a skirted tunic (long for robes)
  const hem = robe ? 0.3 : 0.7;
  const t: Geo[] = [
    part(flat([[0.05, 1.56], [0.12, 1.53], [0.215, 1.475], [0.243, 1.41], [0.225, 1.27], [0.192, 1.08], [0.196, 0.98]], 0.62), o1, undefined, 0.002, 3, fab),
    part(flat([[0.196, 1.0], [0.215, 0.88], [robe ? 0.27 : 0.248, hem + 0.1], [robe ? 0.3 : 0.262, hem], [robe ? 0.285 : 0.24, hem + 0.012]], 0.72, 24), robe ? o1 : o2, undefined, 0.006, 5, fab),
    part(flat([[0.203, 0.965], [0.212, 0.975], [0.212, 1.03], [0.203, 1.04]], 0.66), LEATHER, undefined, 0, 1, 'cloth'),
    part(box(0.055, 0.06, 0.014), 0xa88a50, M(0, 1.002, 0.142), 0, 1, 'metal'),
    part(cyl(0.05, 0.062, 0.14, 12), a.skin, M(0, 1.575, -0.005), 0, 1, 'skin'),
    part(new THREE.TorusGeometry(0.082, 0.02, 7, 18), o2, M(0, 1.525, 0, Math.PI / 2 - 0.12, 0, 0, 1, 0.92, 1), 0, 1, fab),
    part(box(0.07, 0.1, 0.05), LEATHER, M(-0.18, 0.93, 0.06, 0, -0.5, 0), 0.004, 2, 'cloth'),
  ];
  if (robe) { // long trim down the front and a short cape
    t.push(part(box(0.075, 0.64, 0.012), o2, M(0, 0.64, 0.187, -0.1), 0, 1, fab));
    t.push(part(flat([[0.09, 1.55], [0.2, 1.5], [0.268, 1.4], [0.285, 1.24], [0.27, 1.25]], 0.68, 22), o2, undefined, 0.005, 8, fab));
  } else if (mail) { // breastplate over red, with pauldrons on the arms
    t.push(part(flat([[0.1, 1.52], [0.222, 1.47], [0.256, 1.4], [0.247, 1.24], [0.212, 1.07], [0.2, 1.07]], 0.68, 22), o2, undefined, 0, 1, 'metal'));
    t.push(part(box(0.012, 0.36, 0.02), shade(o2, 0.7), M(0, 1.28, 0.163, -0.06), 0, 1, 'metal'));
  } else { // laced collar or a crossed strap
    if (rnd.chance(0.5)) t.push(part(tube([[-0.19, 1.45, 0.06], [-0.02, 1.27, 0.155], [0.17, 1.05, 0.1]], () => 0.02, 10, 6, 0.35), LEATHER, undefined, 0, 1, 'cloth'));
    else for (let i = 0; i < 4; i++) t.push(part(box(0.06, 0.007, 0.007), 0xc8b890, M(0, 1.32 + i * 0.045, 0.148 - i * 0.008, 0, 0, i % 2 ? 0.5 : -0.5), 0, 1, 'cloth'));
    t.push(part(tube([[0, 1.5, 0.11], [0, 1.4, 0.142], [0, 1.27, 0.145]], () => 0.016, 5, 5, 0.4), shade(o1, 0.55), undefined, 0, 1, fab));
  }
  body.add(solid(merge(t)));

  // head
  const h: Geo[] = [part(skull(bw), a.skin, undefined, 0, 1, 'skin')];
  const add = (g: Geo, c: number, m: THREE.Matrix4 | undefined, s: SurfaceName, j = 0) => h.push(part(g, c, m, j, 1 + h.length, s));
  add(tube([[0, 0.03, 0.108], [0, -0.005, 0.131], [0, -0.03, 0.139], [0, -0.041, 0.117]], (u) => 0.0095 + 0.009 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.75), 8, 8), shade(a.skin, 0.97), undefined, 'skin');
  for (const s of [-1, 1]) {
    add(sph(0.0145, 12, 9), 0xd8d0c2, M(s * 0.04, 0.014, 0.0965), 'plain'); add(sph(0.0085, 9, 7), rnd.chance(0.5) ? 0x3a2a1c : 0x34465a, M(s * 0.0395, 0.014, 0.1045), 'plain'); add(sph(0.0045, 7, 5), 0x050505, M(s * 0.0393, 0.014, 0.1105), 'plain');
    add(tube([[s * 0.021, 0.02, 0.106], [s * 0.04, 0.0255, 0.1115], [s * 0.061, 0.018, 0.099]], () => 0.0065, 6, 5), shade(a.skin, 0.8), undefined, 'skin');
    add(tube([[s * 0.017, 0.043, 0.119], [s * 0.042, 0.052, 0.117], [s * 0.066, 0.041, 0.098]], (u) => 0.0065 * (1 - u * 0.45), 6, 5), shade(a.hair, 0.8), undefined, 'hair');
    add(sph(0.026, 9, 8), shade(a.skin, 0.95), M(s * 0.105, 0.0, -0.005, 0, s * 0.4, 0, 0.4, 1.15, 0.75), 'skin');
  }
  add(tube([[-0.027, -0.076, 0.107], [0, -0.073, 0.119], [0.027, -0.076, 0.107]], (u) => 0.0055 * Math.sin(0.35 + u * 2.45), 8, 6), new THREE.Color(a.skin).lerp(new THREE.Color(0x7a2a28), 0.4).getHex(), undefined, 'skin');
  const covered = a.hat === 'helm' || a.hat === 'hood';
  if (!covered) { // cap of hair plus locks
    const cap = new THREE.SphereGeometry(1, 22, 12, 0, TAU, 0, Math.PI * 0.62), cp = cap.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), lift = z > 0.25 ? Math.max(0, 0.5 - y) * 1.15 * z : 0; cp.setXYZ(i, x * 0.117 * (1 + 0.03 * Math.sin(Math.atan2(z, x) * 9)), (y + lift) * 0.163, z * 0.134 - 0.006); }
    add(cap, a.hair, M(0, 0.006, 0), 'hair');
    const long = a.build === 'slim' || rnd.chance(0.35), n = 13;
    for (let i = 0; i < n; i++) { const g = -0.25 + (i / (n - 1)) * (Math.PI + 0.5), x = Math.cos(g) * 0.108, z = -Math.sin(g) * 0.118, l = long ? rnd.range(0.2, 0.27) : rnd.range(0.09, 0.13); add(tube([[x, 0.05, z], [x * 1.1, 0.05 - l * 0.5, z * 1.1 - 0.004], [x * 0.98, 0.05 - l, z * 1.04]], (u) => 0.027 * (1 - u * 0.65), 6, 6), shade(a.hair, rnd.range(0.85, 1.1)), undefined, 'hair'); }
  }
  if (a.beard) {
    for (let i = 0; i < 11; i++) { const g = (i / 10 - 0.5) * 2.5, x = Math.sin(g) * 0.082, z = Math.cos(g) * 0.092 + 0.012, l = 0.1 * Math.cos(g * 0.55) + 0.02; add(tube([[x, -0.075 + 0.03 * Math.abs(g), z], [x * 0.95, -0.12, z + 0.012], [x * 0.55, -0.1 - l, z * 0.95 + 0.008]], (u) => 0.021 * (1 - u * 0.72), 6, 6), shade(a.hair, rnd.range(0.85, 1.12)), undefined, 'hair'); }
    for (const s of [-1, 1]) add(tube([[0, -0.057, 0.127], [s * 0.028, -0.062, 0.12], [s * 0.05, -0.088, 0.1]], (u) => 0.01 * (1 - u * 0.5), 6, 6), a.hair, undefined, 'hair');
  }
  if (a.hat === 'hood') {
    const hood = new THREE.SphereGeometry(1, 26, 18, 0, TAU, 0, Math.PI * 0.86), hp = hood.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < hp.count; i++) { let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const face = z > 0.42 && y < 0.62 && y > -0.95 ? 1 : 0; if (face) { const k = Math.hypot(x / 0.72, (y + 0.1) / 0.78); if (k < 1) { const n = 1 / Math.max(k, 0.05); x *= n; y = (y + 0.1) * n - 0.1; } z = 0.44 + 0.3 * Math.max(0, y); } hp.setXYZ(i, x * 0.15 * (y < -0.5 ? 1.15 : 1), y * 0.196 + 0.012, z * 0.17 - 0.012 - Math.max(0, y) * 0.02); }
    const inner = hood.clone(); inner.index!.array.reverse(); inner.scale(0.985, 0.985, 0.985);
    add(hood, o2, undefined, 'cloth'); add(inner, shade(o2, 0.35), undefined, 'cloth');
  }
  if (mail) {
    add(lathe([[0.128, -0.03], [0.133, 0.0], [0.13, 0.06], [0.1, 0.135], [0.05, 0.175], [0.001, 0.19]], 24), 0x8e939a, M(0, 0.012, -0.004, 0, 0, 0, 0.95, 1, 1.06), 'metal'); add(new THREE.TorusGeometry(0.133, 0.009, 6, 28), 0xa88a50, M(0, 0.018, -0.004, Math.PI / 2, 0, 0, 0.95, 1.06, 1), 'metal');
    add(box(0.02, 0.085, 0.01), 0x8e939a, M(0, -0.012, 0.142), 'metal'); add(tube([[0, 0.05, 0.138], [0, 0.18, 0.06], [0, 0.19, -0.06], [0, 0.07, -0.142]], () => 0.009, 12, 6), 0xa88a50, undefined, 'metal');
    for (const s of [-1, 1]) add(box(0.012, 0.13, 0.075), 0x8e939a, M(s * 0.112, -0.055, 0.03, 0, 0, s * -0.12), 'metal');
  }
  if (a.hat === 'cap') { add(lathe([[0.121, 0], [0.142, 0.035], [0.13, 0.08], [0.06, 0.105], [0.001, 0.11]], 22), o2, M(0, 0.075, -0.006, -0.1, 0, 0.05, 1, 1, 1.1), 'cloth', 0.003); add(cyl(0.085, 0.09, 0.012, 18), shade(o2, 0.7), M(0, 0.078, 0.092, 0.2, 0, 0, 1, 1, 0.75), 'cloth'); }
  if (a.hat === 'wide') { add(lathe([[0.001, 0.152], [0.07, 0.15], [0.108, 0.115], [0.12, 0.01], [0.2, -0.012], [0.3, 0.012], [0.302, 0.0], [0.2, -0.026], [0.11, -0.01]], 28), o2, M(0, 0.09, -0.006, -0.06), 'cloth', 0.003); add(new THREE.TorusGeometry(0.12, 0.011, 6, 24), LEATHER, M(0, 0.112, -0.006, Math.PI / 2 - 0.06, 0, 0), 'cloth'); }
  const head = solid(merge(h));
  head.position.y = 1.76;
  body.add(head);

  // arms: upper arm swings at the shoulder, forearm bends at the elbow
  const forearms: THREE.Group[] = [], shins: THREE.Group[] = [];
  const arm = (side: number) => {
    const g = new THREE.Group(); g.position.set(side * 0.262, 1.45, 0); g.rotation.z = side * 0.08;
    const up = [part(tube([[side * -0.035, 0.065, 0], [side * 0.012, -0.07, 0], [0, -0.32, 0]], (u) => (0.072 - 0.022 * u) * Math.sqrt(Math.min(1, 0.12 + u * 5)), 11, 12), o1, undefined, 0.002, 2, fab)];
    if (mail) for (let i = 0; i < 3; i++) up.push(part(hemi(0.1 - i * 0.008, 14, 6), i ? shade(o2, 0.9) : o2, M(side * 0.014, -0.02 - i * 0.045, 0, 0, 0, side * -0.35, 1, 0.8, 1), 0, 1, 'metal'));
    g.add(solid(merge(up)));
    const f = new THREE.Group(); f.position.set(0, -0.31, 0);
    const lo = [
      part(tube([[0, 0.02, 0], [0, -0.12, 0], [0, -0.24, 0.0]], (u) => (robe ? 0.056 + 0.03 * u * u : 0.055 - 0.012 * u), 6, 12), robe ? o1 : o2, undefined, 0.002, 4, fab),
      part(tube([[0, -0.17, 0], [0, -0.27, 0]], () => (mail ? 0.05 : 0.044), 2, 12), mail ? o2 : LEATHER, undefined, 0, 1, mail ? 'metal' : 'cloth'),
      ...handParts(a.skin, side, 0.92).map((q) => q.applyMatrix4(M(0, -0.335, 0.0, Math.PI / 2, 0, 0))),
    ];
    f.add(solid(merge(lo))); g.add(f); forearms.push(f);
    body.add(g);
    return g;
  };
  const leftArm = arm(-1), rightArm = arm(1);
  const hand = new THREE.Group(); hand.position.set(0, -0.345, 0.0); hand.rotation.x = Math.PI / 2; forearms[1].add(hand);
  const offHand = new THREE.Group(); offHand.position.set(-0.05, -0.24, 0.05); forearms[0].add(offHand);

  const leg = (side: number) => {
    const g = new THREE.Group(); g.position.set(side * 0.1, 0.9, 0);
    const cloth = robe ? shade(o2, 0.7) : shade(o2, 0.8);
    g.add(solid(part(tube([[0, 0.05, 0], [side * 0.006, -0.2, 0.012], [0, -0.44, 0]], (u) => 0.094 - 0.034 * u, 7, 12), cloth, undefined, 0.002, 6, fab)));
    const k = new THREE.Group(); k.position.set(0, -0.42, 0);
    k.add(solid(merge([
      part(tube([[0, 0.03, 0], [0, -0.14, -0.012], [0, -0.36, 0]], (u) => 0.06 + 0.008 * Math.sin(u * 3) - 0.014 * u, 7, 12), cloth, undefined, 0, 1, fab),
      part(tube([[0, -0.14, -0.008], [0, -0.28, -0.004], [0, -0.43, 0.002]], (u) => 0.071 - 0.012 * u, 6, 12), mail ? shade(o2, 0.85) : LEATHER, undefined, 0, 1, mail ? 'metal' : 'cloth'),
      part(new THREE.TorusGeometry(0.07, 0.011, 6, 16), shade(LEATHER, 1.35), M(0, -0.145, -0.008, Math.PI / 2, 0, 0), 0, 1, 'cloth'),
      part(tube([[0, -0.43, -0.055], [0, -0.43, 0.03], [side * 0.008, -0.452, 0.14]], (u) => 0.049 - 0.01 * u, 6, 10, 0.95), shade(LEATHER, 0.8), undefined, 0, 1, 'cloth'),
      part(box(0.088, 0.022, 0.235), 0x1e1610, M(side * 0.004, -0.475, 0.04), 0, 1, 'cloth'),
    ])));
    g.add(k); shins.push(k);
    body.add(g);
    return g;
  };
  const leftLeg = leg(-1), rightLeg = leg(1);
  const rig: HumanoidRig = { root, body, head, leftArm, rightArm, leftLeg, rightLeg, hand, offHand, joints: { forearms: [forearms[0], forearms[1]], shins: [shins[0], shins[1]] } };
  bendJoints(rig);
  return rig;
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

export function creatureStatic(model: CreatureModel, c1: number, c2: number, scale = 1) { return creatureRig(model, c1, c2, scale).root; }

export function creatureRig(model: CreatureModel, c1: number, c2: number, scale = 1): CreatureRig {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  body.scale.setScalar(scale);
  const legs: THREE.Object3D[] = [], arms: THREE.Object3D[] = [], wings: THREE.Object3D[] = [];
  let head: THREE.Object3D | null = null, hover = 0;
  const r = new Rng(c1 ^ c2);
  const add = (parts: Geo[], parent: THREE.Object3D = body, mat: THREE.Material = VC_MAT) => { const m = solid(merge(parts), mat); parent.add(m); return m; };
  const pivot = (x: number, y: number, z: number, parent: THREE.Object3D = body) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const T = (pts: P3[], rad: (t: number) => number, c: number, s: SurfaceName, segs = 8, sides = 9, sq = 1, j = 0) => part(tube(pts, rad, segs, sides, sq), c, undefined, j, 3, s);
  const S = (x: number, y: number, z: number, rad: number, c: number, s: SurfaceName, sx = 1, sy = 1, sz = 1, j = 0) => part(new THREE.SphereGeometry(rad, 16, 12), c, M(x, y, z, 0, 0, 0, sx, sy, sz), j, 2, s);
  const claw = (x: number, y: number, z: number, l: number, m = M(), c = 0x2a2420) => part(tube([[x, y, z], [x, y - l * 0.1, z + l * 0.6], [x, y - l * 0.55, z + l]], (t) => l * 0.17 * (1 - t * 0.9), 5, 6), c, m, 0, 1, 'bone');
  switch (model) {
    case 'crawler': { // salt-crusted crab
      const shell = new THREE.SphereGeometry(0.58, 26, 14), sp = shell.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i); sp.setXYZ(i, x * 1.22, y > 0 ? y * 0.62 + 0.035 * Math.abs(Math.sin(x * 9)) * Math.abs(Math.cos(z * 7)) : y * 0.32, z * (z > 0 ? 0.88 : 1)); }
      const p = [gradient(part(shell, 0xffffff, M(0, 0.44, 0), 0, 1, 'chitin'), 0.3, 0.8, shade(c1, 0.55), shade(c1, 1.2)), S(0, 0.34, 0.06, 0.46, c2, 'chitin', 1.1, 0.4, 0.95)];
      for (let i = 0; i < 13; i++) { const a = r.range(0, TAU), d = r.range(0.05, 0.42), hh = r.range(0.08, 0.22); p.push(part(new THREE.CylinderGeometry(0.012, 0.035, hh, 5), r.pick([0xf0d0c8, 0xe8a8a0]), M(Math.sin(a) * d * 1.2, 0.79 - d * d * 0.75, Math.cos(a) * d - 0.05, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5), 0, 1, 'crystal')); }
      for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.6; p.push(part(cone(0.035, 0.13, 6), shade(c1, 0.8), M(Math.sin(a) * 0.69, 0.43, Math.cos(a) * 0.5, Math.PI / 2 * Math.cos(a), 0, -Math.PI / 2 * Math.sin(a)), 0, 1, 'chitin')); }
      add(p);
      head = pivot(0, 0, 0);
      const f: Geo[] = [];
      for (const s of [-1, 1]) { f.push(T([[s * 0.1, 0.5, 0.44], [s * 0.13, 0.62, 0.52], [s * 0.15, 0.7, 0.54]], () => 0.02, c2, 'chitin', 5, 7), S(s * 0.15, 0.72, 0.545, 0.045, 0x0a0a0c, 'crystal')); for (let i = 0; i < 3; i++) f.push(T([[s * (0.03 + i * 0.045), 0.38, 0.5], [s * (0.03 + i * 0.05), 0.31, 0.6], [s * (0.02 + i * 0.03), 0.24, 0.57]], (t) => 0.02 * (1 - t * 0.6), c2, 'chitin', 5, 6)); f.push(T([[s * 0.06, 0.48, 0.5], [s * 0.2, 0.62, 0.8], [s * 0.4, 0.55, 1.05]], (t) => 0.009 * (1 - t * 0.8), c1, 'chitin', 8, 4)); }
      add(f, head);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const l = pivot(s * 0.5, 0.36, -0.28 + i * 0.24), sp2 = (i - 1) * 0.2; add([T([[0, 0, 0], [s * 0.2, 0.17, sp2 * 0.6], [s * 0.34, 0.12, sp2]], (t) => 0.05 - 0.012 * t, c1, 'chitin', 6, 8), T([[s * 0.33, 0.13, sp2], [s * 0.45, -0.08, sp2 * 1.3], [s * 0.5, -0.36, sp2 * 1.5]], (t) => 0.036 * (1 - t * 0.8), shade(c1, 0.8), 'chitin', 6, 7)], l); legs.push(l); }
      for (const s of [-1, 1]) { const a = pivot(s * 0.36, 0.42, 0.38), k = s > 0 ? 1.2 : 0.9; add([T([[0, 0, 0], [s * 0.2, 0.03, 0.14], [s * 0.17, 0, 0.34]], () => 0.065, c1, 'chitin', 7, 9), S(s * 0.12, 0, 0.47, 0.14 * k, c1, 'chitin', 0.8, 0.72, 1.3), T([[s * 0.17, 0.02, 0.56], [s * 0.18, 0.05, 0.74], [s * 0.05, 0.03, 0.86]], (t) => 0.06 * k * (1 - t * 0.85), c2, 'chitin', 7, 7), T([[s * 0.06, -0.01, 0.56], [s * 0.0, -0.02, 0.7], [s * 0.04, 0.0, 0.83]], (t) => 0.045 * k * (1 - t * 0.85), c2, 'chitin', 7, 7)], a); arms.push(a); }
      break;
    }
    case 'leech': {
      for (let i = 0; i < 7; i++) { const seg = pivot(0, 0.16, -0.75 + i * 0.22), R = 0.1 + 0.1 * Math.sin((i + 0.8) / 7.6 * Math.PI); add([S(0, 0, 0, R, i % 2 ? c1 : shade(c1, 1.2), 'flesh', 1.05, 0.78, 1.3), part(new THREE.TorusGeometry(R * 0.93, 0.016, 5, 16), shade(c1, 0.6), M(0, 0, 0.07, 0, 0, 0, 1.05, 0.78, 1), 0, 1, 'flesh'), ...[-1, 1].map((s) => S(s * R * 0.75, R * 0.45, 0, 0.025, c2, 'flesh', 1, 1, 1.5))], seg); legs.push(seg); }
      head = pivot(0, 0.2, 0.72);
      const p = [part(lathe([[0.02, -0.12], [0.1, -0.04], [0.15, 0.1], [0.165, 0.13], [0.13, 0.12], [0.05, -0.02], [0.001, -0.03]], 18), c2, M(0, 0, 0, Math.PI / 2, 0, 0), 0, 1, 'flesh')];
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + ring * 0.35, R = 0.125 - ring * 0.045; p.push(part(cone(0.012, 0.06, 5), 0xe8dcc0, M(Math.cos(a) * R, Math.sin(a) * R, 0.09 - ring * 0.05, 0, 0, a + Math.PI / 2), 0, 1, 'bone')); }
      add(p, head);
      break;
    }
    case 'tick': { // a bone-plated spider-tick, belly full of blood
      const p = [S(0, 0.56, -0.18, 0.4, c2, 'flesh', 0.95, 0.85, 1.12), S(0, 0.46, 0.24, 0.24, c1, 'bone', 1, 0.7, 1)];
      for (let i = 0; i < 6; i++) { const u = i / 5; p.push(part(new THREE.SphereGeometry(0.42, 18, 6, 0, TAU, 0, 0.62), shade(c1, 1 - i * 0.03), M(0, 0.56 + 0.02 * Math.sin(u * 3), 0.05 - i * 0.09, -0.85 - u * 0.6 + 0.9, 0, 0, 0.94 - Math.abs(u - 0.4) * 0.4, 0.95, 0.7), 0.004, i, 'bone')); }
      for (let i = 0; i < 5; i++) p.push(T([[0, 0.9 - Math.abs(i - 1.5) * 0.05, 0.12 - i * 0.15], [0, 1.06 - Math.abs(i - 1.5) * 0.07, 0.04 - i * 0.18]], (t) => 0.035 * (1 - t * 0.9), c1, 'bone', 4, 6));
      add(p);
      head = pivot(0, 0.42, 0.42);
      add([S(0, 0, 0.03, 0.13, shade(c1, 0.85), 'bone', 1, 0.8, 1.1), ...[-1, 1].flatMap((s) => [T([[s * 0.06, -0.03, 0.12], [s * 0.1, -0.04, 0.25], [s * 0.03, -0.12, 0.33]], (t) => 0.026 * (1 - t * 0.85), 0x2a1414, 'chitin', 7, 7), S(s * 0.06, 0.06, 0.11, 0.022, 0xff3020, 'glow'), S(s * 0.1, 0.035, 0.08, 0.014, 0xff3020, 'glow')])], head);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const l = pivot(s * 0.2, 0.42, 0.3 - i * 0.14), z = (1.4 - i) * 0.2; add([T([[0, 0, 0], [s * 0.26, 0.34, z * 0.6], [s * 0.44, 0.24, z]], (t) => 0.036 - 0.01 * t, c1, 'bone', 7, 7), T([[s * 0.43, 0.25, z], [s * 0.58, -0.05, z * 1.3], [s * 0.62, -0.42, z * 1.45]], (t) => 0.028 * (1 - t * 0.85), shade(c1, 0.8), 'bone', 7, 6)], l); legs.push(l); }
      break;
    }
    case 'kite': { // hunched carrion bird
      const p = [part(tube([[0, 0.92, -0.55], [0, 1.0, -0.15], [0, 1.12, 0.22], [0, 1.2, 0.36]], (t) => 0.1 + 0.2 * Math.sin(t * Math.PI * 0.85), 12, 12), c1, undefined, 0.01, 4, 'hair')];
      for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 0.9; p.push(part(blade(0.55, 0.05, 0.15), shade(c1, 0.8 + (i % 2) * 0.25), M(0, 0.95, -0.45, 0, a, 0).multiply(M(0, 0, 0, -1.75)), 0, 1, 'hair')); }
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; p.push(part(blade(0.2, 0.035, 0.8), shade(c1, 1.5), M(0, 1.22, 0.33, 0.7, 0, 0).multiply(M(Math.sin(a) * 0.08, 0, Math.cos(a) * 0.08, 0, a, 0)).multiply(M(0, 0, 0, 1.3)), 0, 1, 'hair')); }
      add(p);
      head = pivot(0, 1.27, 0.38);
      add([T([[0, -0.03, 0], [0, 0.12, 0.09], [0, 0.2, 0.2]], () => 0.055, c2, 'flesh', 7, 9), S(0, 0.21, 0.24, 0.085, c2, 'flesh', 0.85, 0.9, 1.15), T([[0, 0.21, 0.3], [0, 0.2, 0.44], [0, 0.09, 0.52]], (t) => 0.045 * (1 - t * 0.85), 0xb89a58, 'bone', 8, 8), T([[0, 0.16, 0.3], [0, 0.135, 0.42]], (t) => 0.026 * (1 - t * 0.6), 0x9a8048, 'bone', 4, 7), ...[-1, 1].map((s) => S(s * 0.065, 0.235, 0.275, 0.018, 0xff4020, 'glow'))], head);
      for (const s of [-1, 1]) { const w = pivot(s * 0.16, 1.16, 0.05), q = [T([[0, 0, 0], [s * 0.55, 0.09, 0.12], [s * 1.0, 0.03, 0.06], [s * 1.5, 0, -0.1]], (t) => 0.055 * (1 - t * 0.7), c1, 'hair', 12, 8)]; for (let i = 0; i < 17; i++) { const u = i / 16, x = u * 1.5, l = i > 10 ? 0.72 : 0.5; q.push(part(blade(l, 0.062, 0.12), i > 10 ? shade(c1, 0.65) : r.chance(0.3) ? c2 : c1, M(s * x, 0.05 - u * 0.05, 0.1 - u * u * 0.18, 0, s * -(u > 0.6 ? (u - 0.6) * 3.2 : 0), 0).multiply(M(0, 0, 0, -1.62)), 0, 1, 'hair')); if (i < 13) q.push(part(blade(0.26, 0.055, 0.12), shade(c1, 1.3), M(s * x, 0.075 - u * 0.05, 0.11 - u * u * 0.18).multiply(M(0, 0, 0, -1.55)), 0, 1, 'hair')); } add(q, w); wings.push(w); }
      for (const s of [-1, 1]) { const l = pivot(s * 0.12, 0.85, 0); add([T([[0, 0.05, 0], [0, -0.2, 0.05], [0, -0.4, -0.05]], (t) => 0.075 * (1 - t * 0.7), c1, 'hair', 6, 8), T([[0, -0.38, -0.05], [0, -0.8, 0.02]], () => 0.022, 0xb89a58, 'chitin', 4, 7), ...[-0.5, 0, 0.5, Math.PI].map((a) => claw(0, 0, 0, 0.17, M(0, -0.79, 0.02, 0, a, 0)))], l); legs.push(l); }
      break;
    }
    case 'shambler': { // walking fungus colony
      const p = [part(tube([[0, 0.5, 0], [0.04, 0.95, 0.05], [0, 1.45, 0.02], [0, 1.72, 0.08]], (t) => 0.42 + 0.18 * Math.sin(t * 3) - 0.18 * t, 12, 16), c1, undefined, 0.035, 6, 'fungus')];
      for (let i = 0; i < 22; i++) { const a = r.range(0, TAU), y = r.range(0.6, 1.55), R = 0.52 - Math.abs(y - 1) * 0.12; p.push(part(hemi(r.range(0.07, 0.2), 10, 4), i % 3 ? shade(c2, 0.75) : shade(c1, 1.5), M(Math.sin(a) * R, y, Math.cos(a) * R, 0.15, a, 0, 1, 0.42, 1.2), 0, 1, 'fungus')); }
      for (let i = 0; i < 9; i++) { const a = r.range(0, TAU); p.push(S(Math.sin(a) * 0.55, r.range(0.7, 1.4), Math.cos(a) * 0.5, r.range(0.025, 0.05), c2, 'glow')); }
      add(p);
      head = pivot(0, 1.62, 0.05);
      const cap = [gradient(part(lathe([[0.2, 0.0], [0.6, 0.02], [0.84, -0.14], [0.88, -0.06], [0.76, 0.16], [0.42, 0.4], [0.001, 0.5]], 26), 0xffffff, M(0, 0.12, 0, 0.12), 0.025, 7, 'fungus'), 0, 0.6, shade(c2, 0.4), shade(c2, 1.1))];
      for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; cap.push(part(box(0.02, 0.13, 0.56), shade(c2, 0.6), M(0, 0.12, 0, 0.12).multiply(M(Math.sin(a) * 0.5, -0.06, Math.cos(a) * 0.5, 0.12, a, 0)), 0, 1, 'fungus')); }
      for (const s of [-1, 1]) cap.push(S(s * 0.13, -0.05, 0.33, 0.055, 0xffe890, 'glow'), T([[s * 0.05, 0.03, 0.36], [s * 0.14, 0.03, 0.39], [s * 0.23, -0.02, 0.32]], () => 0.035, shade(c1, 0.7), 'fungus', 6, 7));
      cap.push(S(0, -0.24, 0.31, 0.12, 0x120a14, 'plain', 1.3, 0.55, 0.6)); for (let i = 0; i < 12; i++) cap.push(T([[(i / 11 - 0.5) * 1.1, 0.0, 0.62 - Math.abs(i / 11 - 0.5) * 0.7], [(i / 11 - 0.5) * 1.15, -0.28 - r.range(0, 0.3), 0.6 - Math.abs(i / 11 - 0.5) * 0.7]], (t) => 0.012 * (1 - t * 0.7), shade(c2, 0.8), 'fungus', 4, 5));
      add(cap, head);
      for (const s of [-1, 1]) { const a = pivot(s * 0.5, 1.4, 0); add([T([[0, 0.05, 0], [s * 0.18, -0.35, 0.04], [s * 0.08, -0.85, 0.12]], (t) => 0.13 - 0.03 * t, shade(c1, 0.9), 'fungus', 10, 10, 1, 0.012), part(boulderGeo(0.2, 2, 5), shade(c1, 0.8), M(s * 0.07, -0.95, 0.14), 0, 1, 'fungus'), ...[-1, 0, 1].map((k) => T([[s * 0.07 + k * 0.1, -1.0, 0.2], [s * 0.07 + k * 0.13, -1.17, 0.29]], (t) => 0.05 * (1 - t * 0.6), shade(c1, 0.7), 'fungus', 4, 7)), ...[0, 1, 2].map((k) => part(hemi(0.12 - k * 0.02, 10, 4), c2, M(s * 0.14, -0.15 - k * 0.22, -0.02, 0, 0, s * -0.7, 1, 0.45, 1.1), 0, 1, 'fungus'))], a); arms.push(a); }
      for (const s of [-1, 1]) { const l = pivot(s * 0.24, 0.62, 0); add([T([[0, 0.05, 0], [s * 0.05, -0.3, 0.05], [s * 0.03, -0.58, 0]], (t) => 0.19 + 0.06 * Math.pow(t, 3), shade(c1, 0.8), 'fungus', 8, 11, 1, 0.015), ...[-0.7, 0, 0.7].map((k) => T([[s * 0.03, -0.5, 0.05], [s * 0.03 + Math.sin(k) * 0.33, -0.61, Math.cos(k) * 0.33]], (t) => 0.09 * (1 - t * 0.7), shade(c1, 0.7), 'fungus', 5, 7))], l); legs.push(l); }
      break;
    }
    case 'stalker':
    case 'hound': {
      const cat = model === 'stalker', L = cat ? 1.25 : 1, sk: SurfaceName = cat ? 'hair' : 'flesh';
      const p = [part(tube([[0, 0.82, -0.6 * L], [0, 0.88, -0.25 * L], [0, 0.82, 0.12 * L], [0, 0.86, 0.45 * L], [0, 0.98, 0.62 * L]], (t) => 0.15 + 0.11 * Math.sin(t * 5.2 - 0.6) * (t > 0.15 ? 1 : 0.4) * (cat ? 0.8 : 1), 16, 13, 1.12), c1, undefined, 0.006, 8, sk)];
      p.push(T([[0, 0.86, -0.6 * L], [0, 0.95, -0.95 * L], [0, cat ? 0.6 : 0.8, -1.35 * L], [0, cat ? 0.75 : 0.62, -1.6 * L]], (t) => 0.06 * (1 - t * 0.8), c1, sk, 12, 8));
      if (cat) { for (let i = 0; i < 12; i++) { const z = 0.5 * L - i * 0.09 * L; p.push(part(blade(0.2 - i * 0.008, 0.035, -0.8), shade(c1, 0.6), M(0, 1.04 - (i > 3 ? 0.03 : 0), z, -0.9), 0, 1, 'hair')); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) p.push(S(s * (0.2 + 0.015 * Math.sin(i)), 0.88 + 0.05 * Math.sin(i * 2), 0.42 * L - i * 0.17 * L, 0.016, c2, 'glow', 0.6, 1, 2)); } else {
        for (let i = 0; i < 7; i++) p.push(T([[0, 0.98, 0.42 - i * 0.15], [0, 1.17 - Math.abs(i - 2) * 0.03, 0.34 - i * 0.17]], (t) => 0.035 * (1 - t * 0.9), 0xd8c8b0, 'bone', 4, 6)); // spine breaking through
        for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) p.push(T([[s * 0.08, 1.02, 0.3 - i * 0.13], [s * 0.26, 0.88, 0.32 - i * 0.13], [s * 0.19, 0.64, 0.34 - i * 0.12]], () => 0.017, 0xd8c8b0, 'bone', 7, 6)); for (let i = 0; i < 5; i++) p.push(S(s * r.range(0.14, 0.23), r.range(0.8, 1.02), r.range(-0.45, 0.3), r.range(0.02, 0.05), c2, 'glow')); }
      }
      add(p);
      head = pivot(0, 1.0, 0.6 * L);
      const f = [T([[0, 0.0, -0.04], [0, 0.06, 0.12], [0, 0.02, 0.34], [0, -0.03, 0.5]], (t) => 0.14 - 0.02 * t - 0.055 * Math.max(0, t - 0.35) * 1.6, shade(c1, 1.1), sk, 11, 12, 0.95), T([[0, -0.1, 0.1], [0, -0.14, 0.3], [0, -0.12, 0.45]], (t) => 0.065 * (1 - t * 0.5), shade(c1, 0.8), sk, 7, 9, 0.6), S(0, 0.0, 0.52, 0.03, 0x120c0c, 'chitin')];
      for (const s of [-1, 1]) { f.push(S(s * 0.085, 0.085, 0.235, 0.027, c2, 'glow', 1, 0.7, 1), T([[s * 0.04, 0.125, 0.26], [s * 0.1, 0.12, 0.215], [s * 0.13, 0.08, 0.15]], () => 0.018, shade(c1, 0.75), sk, 5, 6), part(cone(0.055, cat ? 0.24 : 0.17, 8), shade(c1, 0.75), M(s * 0.09, 0.2, 0.03, cat ? -0.3 : -0.8, 0, s * -0.25, 1, 1, 0.45), 0, 1, sk)); for (let i = 0; i < 5; i++) { const z = 0.24 + i * 0.05; f.push(part(cone(0.009, i === 4 ? 0.075 : 0.04, 5), 0xe8dcc0, M(s * (0.075 - i * 0.007), -0.075, z, Math.PI, 0, 0), 0, 1, 'bone')); } }
      add(f, head);
      for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
        const l = pivot(sx * 0.15, 0.75, sz * 0.4 * L), fr = sz > 0;
        add([T(fr ? [[0, 0.08, 0], [sx * 0.03, -0.18, -0.04], [sx * 0.02, -0.38, 0.0]] : [[0, 0.08, 0.02], [sx * 0.03, -0.14, 0.12], [sx * 0.02, -0.34, -0.08]], (t) => 0.105 * (1 - t * 0.55), shade(c1, 0.9), sk, 8, 10), T(fr ? [[sx * 0.02, -0.36, 0], [sx * 0.02, -0.56, 0.03], [sx * 0.02, -0.71, 0.03]] : [[sx * 0.02, -0.32, -0.08], [sx * 0.02, -0.52, -0.04], [sx * 0.02, -0.71, 0.03]], (t) => 0.046 - 0.012 * t, shade(c1, 0.8), sk, 6, 8), S(sx * 0.02, -0.715, 0.07, 0.05, shade(c1, 0.7), sk, 0.95, 0.65, 1.4), ...[-1, 0, 1].map((k) => claw(sx * 0.02 + k * 0.028, -0.71, 0.12, 0.06))], l); legs.push(l);
      }
      break;
    }
    case 'wraith': { // tattered shroud around a skull
      hover = 0.4;
      const cloth = (R: number, y0: number, y1: number, tears: number, c: number) => { const g = new THREE.CylinderGeometry(0.17, R, y1 - y0, 34, 9, true), q = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), dn = 0.5 - y / (y1 - y0), k = 1 + 0.13 * Math.sin(a * 7 + dn * 3) * dn; q.setXYZ(i, x * k, y - (dn > 0.95 ? tears * (0.5 + 0.5 * Math.sin(a * 11 + 1)) * (0.6 + 0.4 * Math.sin(a * 5)) : 0), z * k * 0.8 - dn * dn * 0.28); } return gradient(part(g, 0xffffff, M(0, (y0 + y1) / 2, 0), 0, 1, 'cloth'), y0 - 0.2, y1, shade(c, 0.35), c); };
      add([cloth(0.52, 0.15, 1.62, 0.42, c1), cloth(0.44, 0.45, 1.66, 0.3, shade(c1, 0.75))], body, VC_MAT_DS);
      add([S(0, 1.3, 0, 0.12, c2, 'glow', 0.7, 1.4, 0.5), ...[0, 1, 2, 3].flatMap((i) => [-1, 1].map((s) => T([[0, 1.48 - i * 0.09, -0.08], [s * 0.17, 1.45 - i * 0.09, 0.03], [s * 0.03, 1.4 - i * 0.09, 0.14]], () => 0.014, 0xd8ceb4, 'bone', 8, 6)))]);
      head = pivot(0, 1.85, 0);
      const sk = skull(1);
      add([part(sk, 0xd8ceb4, undefined, 0, 1, 'bone'), S(0, -0.03, 0.115, 0.018, 0x0a0606, 'plain', 0.9, 1.3, 0.6), ...[-1, 1].flatMap((s) => [S(s * 0.04, 0.014, 0.092, 0.029, 0x0a0606, 'plain', 1, 0.95, 0.6), S(s * 0.04, 0.014, 0.108, 0.012, c2, 'glow')]), ...Array.from({ length: 9 }, (_, i) => part(box(0.009, 0.026, 0.008), 0xe8dcc0, M((i - 4) * 0.0115, -0.082, 0.114 - Math.abs(i - 4) * 0.003), 0, 1, 'bone'))], head);
      const hood = new THREE.SphereGeometry(0.21, 24, 14, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI * 0.8); add([part(hood, shade(c1, 0.75), M(0, 0.03, -0.02, 0, 0, 0, 0.92, 1.25, 1.1), 0.006, 2, 'cloth')], head, VC_MAT_DS);
      for (const s of [-1, 1]) { const a = pivot(s * 0.24, 1.52, 0); add([part(new THREE.CylinderGeometry(0.06, 0.15, 0.6, 16, 3, true), c1, M(s * 0.06, -0.28, 0.07, -0.25, 0, s * 0.15), 0.014, 3, 'cloth')], a, VC_MAT_DS); add([T([[s * 0.06, -0.35, 0.08], [s * 0.1, -0.68, 0.18]], () => 0.018, 0xd8ceb4, 'bone', 4, 6), ...[-1.5, -0.5, 0.5, 1.5].map((k) => T([[s * 0.1 + k * 0.018, -0.68, 0.18], [s * 0.1 + k * 0.035, -0.8, 0.24], [s * 0.1 + k * 0.04, -0.93, 0.21]], (t) => 0.012 * (1 - t * 0.7), 0xd8ceb4, 'bone', 6, 5))], a); arms.push(a); }
      break;
    }
    case 'golem': { // stitched from rib and bone (or salt, or flesh)
      const mat: SurfaceName = c1 === 0x7a2028 ? 'flesh' : c1 === 0xe8a0a0 ? 'crystal' : 'bone', B = (x: number, y: number, z: number, s: number, sx: number, sy: number, sz: number, seed: number, k = 1) => part(boulderGeo(s, 3, seed, 0.25), shade(c1, k), M(x, y, z, 0, seed, 0, sx, sy, sz), 0, 1, mat);
      const p = [B(0, 1.72, -0.04, 0.5, 1.15, 0.72, 0.8, 1), B(0, 1.02, 0, 0.32, 1.1, 0.7, 0.85, 2, 0.8), T([[0, 0.95, -0.05], [0, 1.35, -0.16], [0, 1.95, -0.2]], () => 0.11, shade(c1, 0.8), mat, 9, 8), S(0, 1.45, 0.06, 0.17, c2, 'glow', 1, 1.2, 0.8)];
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) p.push(T([[s * 0.06, 1.86 - i * 0.14, -0.27], [s * (0.55 - i * 0.045), 1.78 - i * 0.15, 0.05], [s * 0.1, 1.62 - i * 0.14, 0.4 - i * 0.03]], (t) => 0.055 * (1 - t * 0.4), c1, mat, 11, 8));
      for (let i = 0; i < 7; i++) p.push(T([[r.range(-0.35, 0.35), 2.0, -0.2], [r.range(-0.6, 0.6), r.range(2.3, 2.65), -0.45]], (t) => 0.07 * (1 - t * 0.9), c1, mat, 5, 7));
      add(p);
      head = pivot(0, 2.12, 0.14);
      const sk = skull(1.2); sk.scale(1.75, 1.6, 1.75);
      add([part(sk, c1, M(0, 0.12, 0), 0, 1, mat), ...[-1, 1].flatMap((s) => [S(s * 0.07, 0.145, 0.16, 0.05, 0x0a0606, 'plain', 1, 0.9, 0.6), S(s * 0.07, 0.145, 0.19, 0.024, c2, 'glow'), T([[s * 0.13, 0.24, 0.02], [s * 0.36, 0.34, 0.0], [s * 0.42, 0.58, 0.12]], (t) => 0.055 * (1 - t * 0.88), shade(c1, 0.8), mat, 9, 8)]), ...Array.from({ length: 8 }, (_, i) => part(cone(0.015, 0.07, 5), 0xe8dcc0, M((i - 3.5) * 0.027, -0.03, 0.2 - Math.abs(i - 3.5) * 0.008, Math.PI, 0, 0), 0, 1, 'bone'))], head);
      for (const s of [-1, 1]) { const a = pivot(s * 0.66, 1.85, 0); add([B(s * 0.02, 0.02, 0, 0.25, 1, 0.9, 1, 4), T([[0, 0, 0], [s * 0.1, -0.35, -0.03], [s * 0.05, -0.62, 0.05]], (t) => 0.12 + 0.03 * Math.cos(t * 6), c1, mat, 9, 10), B(s * 0.05, -0.62, 0.03, 0.15, 1, 1, 1, 6, 0.85), T([[s * 0.05, -0.62, 0.05], [s * 0.04, -0.95, 0.14]], () => 0.12, c1, mat, 5, 10), B(s * 0.03, -1.12, 0.18, 0.25, 1, 0.9, 1, 7, 0.9), ...[-1, 0, 1].map((k) => T([[s * 0.03 + k * 0.12, -1.2, 0.28], [s * 0.03 + k * 0.15, -1.4, 0.36]], (t) => 0.065 * (1 - t * 0.6), shade(c1, 0.8), mat, 5, 7))], a); arms.push(a); }
      for (const s of [-1, 1]) { const l = pivot(s * 0.27, 0.92, 0); add([T([[0, 0.05, 0], [s * 0.05, -0.22, 0.05], [s * 0.03, -0.45, 0]], (t) => 0.16 - 0.04 * t, c1, mat, 7, 10), B(s * 0.03, -0.45, 0.03, 0.15, 1, 0.9, 1, 9, 0.85), T([[s * 0.03, -0.45, 0], [s * 0.03, -0.8, 0]], (t) => 0.12 + 0.03 * t, c1, mat, 5, 10), B(s * 0.03, -0.83, 0.08, 0.2, 1, 0.45, 1.4, 10, 0.8)], l); legs.push(l); }
      break;
    }
    case 'moth': {
      hover = 1.2;
      const p = [T([[0, 0.02, 0.22], [0, 0, 0], [0, -0.05, -0.3], [0, -0.1, -0.5]], (t) => 0.095 - 0.035 * Math.abs(t - 0.3) - 0.05 * t * t, c2, 'hair', 12, 11), S(0, 0.03, 0.17, 0.115, c1, 'hair', 1, 0.95, 1.1)];
      for (let i = 0; i < 26; i++) { const a = r.range(0, TAU); p.push(part(blade(0.12, 0.018, 0.9), shade(c1, r.range(0.8, 1.1)), M(Math.cos(a) * 0.07, 0.03 + Math.sin(a) * 0.07, 0.2, 0, 0, a - Math.PI / 2).multiply(M(0, 0, 0, -0.6)), 0, 1, 'hair')); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.push(T([[s * 0.05, -0.05, 0.16 - i * 0.08], [s * 0.16, -0.12, 0.2 - i * 0.11], [s * 0.13, -0.26, 0.2 - i * 0.13]], () => 0.009, c2, 'hair', 6, 5));
      add(p);
      head = pivot(0, 0.04, 0.3);
      const f = [S(0, 0, 0, 0.068, c1, 'hair'), ...[-1, 1].flatMap((s) => [S(s * 0.045, 0.01, 0.035, 0.034, 0x1a1024, 'crystal'), T([[s * 0.025, 0.05, 0.03], [s * 0.1, 0.19, 0.14], [s * 0.21, 0.25, 0.16]], () => 0.006, c2, 'hair', 9, 5), ...Array.from({ length: 8 }, (_, i) => part(blade(0.075 - i * 0.005, 0.006, 0.2), c2, M(s * (0.05 + i * 0.02), 0.09 + i * 0.022, 0.07 + i * 0.012, 0.8, 0, s * 0.6), 0, 1, 'hair'))])];
      add(f, head);
      const wing = (pts: [number, number][], s: number, y: number, c: number) => { // a scalloped wing with dusted border
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.splineThru(pts.map(([a, b]) => new THREE.Vector2(a * s, b))); sh.lineTo(0, 0);
        const g = new THREE.ShapeGeometry(sh, 10), q = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getY(i); q.setXYZ(i, x, y + 0.07 * Math.sin(Math.abs(x) * 3), z); } g.deleteAttribute('uv');
        const out = part(g, c, undefined, 0, 1, 'fungus'), pos = out.attributes.position as THREE.BufferAttribute, col = out.attributes.color as THREE.BufferAttribute, a = new THREE.Color(c), b = new THREE.Color(c2), k = new THREE.Color();
        for (let i = 0; i < pos.count; i++) { const d = Math.hypot(pos.getX(i), pos.getZ(i)); k.copy(a).lerp(b, Math.min(0.8, d * d * 0.75)); col.setXYZ(i, k.r, k.g, k.b); }
        return out;
      };
      for (const s of [-1, 1]) {
        const w = pivot(s * 0.06, 0.05, 0.08);
        add([wing([[0.3, 0.3], [0.75, 0.52], [1.1, 0.5], [1.02, 0.18], [0.85, -0.12], [0.45, -0.14]], s, 0, c1), wing([[0.45, -0.1], [0.78, -0.3], [0.72, -0.62], [0.5, -0.72], [0.38, -0.95], [0.26, -0.68], [0.08, -0.35]], s, -0.015, shade(c1, 0.85)),
          part(new THREE.CircleGeometry(0.1, 20), 0x2a1a38, M(s * 0.7, 0.078, 0.24, -Math.PI / 2, 0, 0), 0, 1, 'fungus'), part(new THREE.CircleGeometry(0.055, 16), 0xc8a0ff, M(s * 0.7, 0.084, 0.24, -Math.PI / 2, 0, 0), 0, 1, 'glow'), part(new THREE.CircleGeometry(0.06, 16), 0x2a1a38, M(s * 0.5, 0.06, -0.42, -Math.PI / 2, 0, 0), 0, 1, 'fungus'),
          ...[[1.08, 0.5], [0.98, 0.17], [0.8, -0.1]].map(([x, z]) => T([[0, 0, 0], [s * x * 0.5, 0.045, z * 0.62], [s * x, 0.055, z]], (t) => 0.012 * (1 - t * 0.7), c2, 'chitin', 8, 5))], w, VC_MAT_DS);
        wings.push(w);
      }
      break;
    }
    case 'humanoid': {
      const h = humanoid({ skin: 0x9a7860, hair: 0x2a1a10, outfit: c1, outfit2: c2, hat: 'hood' }, scale);
      root.remove(body);
      root.add(h.root);
      return { root, body: h.body, legs: [h.leftLeg, h.rightLeg], arms: [h.leftArm, h.rightArm], wings: [], head: h.head, hover: 0, humanoid: h };
    }
  }
  return { root, body, legs, arms, wings, head, hover };
}
