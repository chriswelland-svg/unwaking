/** First-person hands, weapon and shield rendered in their own pass so they never clip into walls. */
import * as THREE from 'three';
import { G } from './ctx';
import { shieldMesh, viewArm, weaponMesh } from '../world/Models';
import { itemDef } from './State';
import { EFFECT_BY_ID } from '../data/magic';
import { spellDef } from './State';
import { clamp } from '../engine/math';

export class ViewModel {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
  private right = new THREE.Group();
  private left = new THREE.Group();
  private weapon: THREE.Object3D | null = null;
  private shield: THREE.Object3D | null = null;
  private glow: THREE.Mesh;
  private bob = 0;
  private hemi = new THREE.HemisphereLight(0xffffff, 0x404040, 1);
  private sun = new THREE.DirectionalLight(0xffffff, 1);
  private light = new THREE.PointLight(0xffffff, 0, 3);

  constructor() {
    this.scene.add(this.hemi, this.sun);
    this.scene.add(this.right, this.left, this.light);
    this.glow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.left.add(this.glow);
    this.glow.position.set(0, 0.02, -0.08);
  }

  rebuild() {
    this.right.clear(); this.left.clear();
    const ps = G.player.ps;
    const skin = ps.appearance.skin;
    const chest = ps.equipped.chest ? itemDef(ps.equipped.chest, G.state) : null;
    const sleeve = chest?.color ?? 0x7a7068;
    const ra = viewArm(skin, sleeve); this.right.add(ra);
    const la = viewArm(skin, sleeve, -1); this.left.add(la);
    this.left.add(this.glow);
    const w = G.player.weaponDef();
    this.weapon = weaponMesh(w?.weapon?.model ?? 'fist', w?.color);
    if (w?.weapon?.model === 'bow') {
      this.weapon.rotation.set(0, Math.PI / 2, 0);
      this.weapon.position.set(0, 0, -0.05);
      this.left.add(this.weapon);
    } else {
      this.weapon.rotation.set(-Math.PI / 2 + 0.25, 0, 0);
      this.weapon.position.set(0, 0.02, -0.06);
      if (w) this.right.add(this.weapon);
    }
    this.shield = null;
    const sh = ps.equipped.shield ? itemDef(ps.equipped.shield, G.state) : null;
    if (sh) {
      this.shield = shieldMesh(sh.color ?? 0x8a7458);
      this.shield.rotation.y = Math.PI;
      this.shield.position.set(0.05, 0.02, -0.09);
      this.left.add(this.shield);
    }
  }

  /** Light the hands with the same sun, sky and room light as the world around the camera. */
  private relight() {
    const sky = G.world.sky, inv = G.camera.quaternion.clone().invert();
    this.hemi.color.copy(sky.hemi.color); this.hemi.groundColor.copy(sky.hemi.groundColor);
    this.hemi.intensity = sky.hemi.intensity * (G.currentCell.interior ? 1.5 : 1) + sky.ambient.intensity;
    this.hemi.position.set(0, 1, 0).applyQuaternion(inv);
    this.sun.color.copy(sky.sun.color); this.sun.intensity = sky.sun.intensity * 0.8;
    this.sun.position.copy(sky.sun.position).sub(sky.sun.target.position).normalize().applyQuaternion(inv);
    if (G.currentCell.interior) { this.sun.color.set(1, 0.72, 0.45); this.sun.intensity = 0.9; this.sun.position.set(-0.5, 0.7, 0.5); }
  }

  update(dt: number, moving: number) {
    this.relight();
    const p = G.player;
    this.camera.aspect = G.camera.aspect;
    this.camera.fov = G.camera.fov;
    this.camera.updateProjectionMatrix();
    this.bob += dt * (4 + moving * 4) * (moving > 0.1 ? 1 : 0.3);
    const bx = Math.sin(this.bob) * 0.012 * (moving + 0.2), by = Math.abs(Math.cos(this.bob)) * 0.015 * (moving + 0.2);
    const drawn = p.weaponDrawn;
    const isBow = p.weaponDef()?.weapon?.class === 'bow';
    // right arm
    const r = this.right;
    let rx = 0.32, ry = -0.32, rz = -0.55, rotX = 0, rotY = 0, rotZ = 0;
    if (!drawn) { ry = -0.75; rotX = -0.5; }
    if (p.charging && !isBow) { rotX = 0.9 * p.charge; rx += 0.08 * p.charge; rz += 0.12 * p.charge; rotZ = -0.4 * p.charge; }
    if (p.swing >= 0 && !isBow) {
      const speed = p.weaponDef()?.weapon?.speed ?? 1.4;
      const t = clamp(p.swing / (0.42 / speed), 0, 1);
      const s = Math.sin(t * Math.PI);
      rotX = 0.9 - t * 2.2; rotZ = -0.4 + s * 0.9; rx -= s * 0.25; rz -= s * 0.2; ry += s * 0.05;
    }
    if (p.blocking) { rotX = 0.2; rotZ = 1.2; rx = 0.12; ry = -0.25; }
    r.position.set(rx + bx, ry + by, rz);
    r.rotation.set(rotX, rotY, rotZ);
    r.visible = !isBow || drawn;
    // left arm: shield / bow / casting
    const l = this.left;
    let lx = -0.36, ly = -0.42, lz = -0.55, lrx = 0, lrz = 0;
    if (this.shield && drawn) { ly = -0.32; lx = -0.32; if (p.blocking) { lx = -0.12; ly = -0.18; lz = -0.45; } }
    if (isBow && drawn) {
      lx = -0.08; ly = -0.18; lz = -0.62; lrz = -0.15;
      r.position.set(0.05 + bx, -0.2 + by, -0.48 + p.charge * 0.25 * (p.charging ? 1 : 0));
      r.visible = true;
    }
    if (p.castAnim >= 0) {
      const t = clamp(p.castAnim / 0.5, 0, 1), s = Math.sin(t * Math.PI);
      lx = -0.25 + s * 0.15; ly = -0.3 + s * 0.12; lz = -0.55 - s * 0.25; lrx = s * 0.6;
    }
    l.position.set(lx + bx, ly + by, lz);
    l.rotation.set(lrx, 0, lrz);
    l.visible = drawn || p.castAnim >= 0 || !!this.shield;
    // spell glow on the left hand when a spell is readied
    const sp = p.ps.readied ? spellDef(p.ps.readied, G.state) : null;
    const col = sp?.effects[0] ? EFFECT_BY_ID[sp.effects[0].effect].color : 0xffffff;
    (this.glow.material as THREE.MeshBasicMaterial).color.setHex(col).multiplyScalar(3);
    this.glow.visible = !!sp && sp.kind !== 'ability' && (p.castAnim >= 0 || p.magicka >= 5) && !isBow;
    this.glow.scale.setScalar(p.castAnim >= 0 ? 2.5 : 0.7 + Math.sin(this.bob * 2) * 0.1);
    this.light.intensity = p.castAnim >= 0 ? 4 : 0;
    this.light.color.setHex(col);
    this.light.position.copy(l.position);
  }
}
