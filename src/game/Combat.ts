/** Melee resolution, projectiles (arrows & spell bolts) and hit particles. */
import * as THREE from 'three';
import type { SkillId, SpellDef } from '../data/types';
import { EFFECT_BY_ID } from '../data/magic';
import { G } from './ctx';
import type { Combatant } from './Combatant';
import type { Actor } from './Actor';
import { audio } from '../engine/Audio';
import { itemDef } from './State';
import { randRange } from '../engine/math';

interface Projectile {
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  gravity: number;
  owner: Combatant;
  life: number;
  spell?: SpellDef;
  damage?: number;
  ammo?: string;
  light?: THREE.PointLight;
  color: number;
  cell: string;
}

interface Particle { pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number; color: THREE.Color }

export class Particles {
  private max = 600;
  private geo = new THREE.BufferGeometry();
  private positions = new Float32Array(this.max * 3);
  private colors = new Float32Array(this.max * 3);
  private list: Particle[] = [];
  points: THREE.Points;
  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.points = new THREE.Points(this.geo, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false;
  }
  burst(pos: THREE.Vector3, color: number, count = 10, speed = 3, up = 1.5) {
    for (let i = 0; i < count; i++) {
      if (this.list.length >= this.max) this.list.shift();
      const v = new THREE.Vector3(randRange(-1, 1), randRange(0, 1) * up, randRange(-1, 1)).normalize().multiplyScalar(speed * randRange(0.3, 1));
      const life = randRange(0.3, 0.8);
      this.list.push({ pos: pos.clone(), vel: v, life, max: life, color: new THREE.Color(color) });
    }
  }
  clear() { this.list = []; }
  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      p.vel.y -= 6 * dt;
      p.pos.addScaledVector(p.vel, dt);
    }
    for (let i = 0; i < this.max; i++) {
      const p = this.list[i];
      if (p) {
        this.positions[i * 3] = p.pos.x; this.positions[i * 3 + 1] = p.pos.y; this.positions[i * 3 + 2] = p.pos.z;
        const f = p.life / p.max;
        this.colors[i * 3] = p.color.r * f; this.colors[i * 3 + 1] = p.color.g * f; this.colors[i * 3 + 2] = p.color.b * f;
      } else { this.positions[i * 3 + 1] = -9999; }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

export class Combat {
  projectiles: Projectile[] = [];
  group = new THREE.Group();

  clear() { for (const p of this.projectiles) this.group.remove(p.mesh); this.projectiles = []; }

  /** Player melee strike at the swing's hit frame. */
  playerMeleeHit(charge: number) {
    const p = G.player;
    const w = p.weaponDef();
    const wd = w?.weapon && w.weapon.class !== 'bow' ? w.weapon : null;
    const reach = wd?.reach ?? 1.6;
    const dir = G.lookDir();
    const eye = G.camera.position;
    let best: Actor | null = null, bestD = Infinity;
    for (const a of G.actors.active) {
      if (a.dead || a.ally) continue;
      const to = a.pos.clone().setY(a.pos.y + a.height * 0.5).sub(eye);
      const hd = Math.hypot(to.x, to.z);
      if (hd > reach + a.radius + 0.4) continue;
      const vy = Math.abs(a.pos.y + (a.crig?.hover ?? 0) + 0.9 - eye.y);
      if (vy > 2.2) continue;
      const dot = (to.x * dir.x + to.z * dir.z) / (hd * Math.hypot(dir.x, dir.z) || 1);
      if (dot < 0.55 && hd > 0.8) continue;
      if (hd < bestD) { bestD = hd; best = a; }
    }
    if (!best) return;
    const skillId = (wd ? wd.class : 'blunt') as SkillId;
    const base = wd ? randRange(wd.damage[0], wd.damage[1]) : randRange(1, 3);
    let dmg = base * (0.55 + 0.6 * charge) * (0.6 + p.skill(skillId) / 100) * (0.8 + p.attr('strength') / 200) * (0.75 + 0.25 * p.stamina / p.maxStamina);
    const unaware = best.target !== p;
    if (p.sneaking && unaware) { dmg *= wd?.model === 'dagger' ? 3 : 2; G.ui.message('Sneak attack!'); p.exercise('sneak', 1.5); }
    // NPCs and creatures can block too (shield-carrying NPCs)
    if (best.blocking && best.facingDot(p.pos) > 0.3) { dmg *= 0.4; audio.play('block'); }
    const dealt = best.takeDamage(dmg, 'physical', p);
    audio.play(best.kind === 'creature' && best.creature?.model === 'golem' ? 'hit' : 'hitFlesh', 0.8);
    p.exercise(skillId, 1);
    // weapon enchantments (on-strike effects): items whose effects are harmful
    if (w?.effects?.some((e) => EFFECT_BY_ID[e.effect].harmful)) best.applyEffects(w.effects.filter((e) => EFFECT_BY_ID[e.effect].harmful), w.id, p);
    if (charge > 0.85) { best.pos.addScaledVector(new THREE.Vector3(dir.x, 0, dir.z).normalize(), 0.5); }
    G.ui.showTarget(best);
    void dealt;
  }

  /** An actor's melee strike lands on its target. */
  actorMelee(a: Actor, t: Combatant, dmg: number) {
    const p = G.player;
    if (t === p) {
      if (p.blocking && a.facingDot(p.pos) > 0 && G.playerFacing(a.pos) > 0.35) {
        const shield = p.ps.equipped.shield ? itemDef(p.ps.equipped.shield, G.state) : null;
        const chance = (shield ? 35 : 15) + p.skill('block') * 0.6 + p.attr('agility') * 0.1 + p.attr('luck') * 0.05;
        if (Math.random() * 100 < chance && p.stamina > 5) {
          dmg *= shield ? 0.12 : 0.45;
          p.stamina = Math.max(0, p.stamina - 6);
          p.exercise('block', 1);
          audio.play('block');
          G.particles.burst(G.camera.position.clone().add(G.lookDir().multiplyScalar(0.8)), 0xffe0a0, 8, 2);
        }
      }
      if (dmg > 0) { p.takeDamage(dmg, 'physical', a); audio.play('hit', 0.6); }
      if (a.creature?.dream) p.changeLucidity(-2 - a.level * 0.3);
      if (a.phantom) p.changeLucidity(-4);
      return;
    }
    t.takeDamage(dmg, 'physical', a);
    audio.play('hitFlesh', 0.4);
  }

  fireArrow(owner: Combatant, from: THREE.Vector3, dir: THREE.Vector3, damage: number, speed: number, ammo?: string) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.7), new THREE.MeshLambertMaterial({ color: 0xc8b8a0 }));
    mesh.position.copy(from);
    this.group.add(mesh);
    this.projectiles.push({ mesh, pos: from.clone(), vel: dir.clone().multiplyScalar(speed), gravity: 6, owner, life: 4, damage, ammo, color: 0xc8b8a0, cell: owner.isPlayer ? G.player.cellId : owner.cell });
    if (!owner.isPlayer) audio.play('bow', 0.4);
  }

  castProjectile(owner: Combatant, spell: SpellDef, from: THREE.Vector3, dir: THREE.Vector3) {
    const eff = spell.effects.find((e) => e.range === 'target') ?? spell.effects[0];
    const color = eff ? EFFECT_BY_ID[eff.effect].color : 0xffffff;
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color }));
    mesh.position.copy(from);
    const light = new THREE.PointLight(color, 10, 9, 1.3);
    mesh.add(light);
    this.group.add(mesh);
    this.projectiles.push({ mesh, pos: from.clone(), vel: dir.clone().multiplyScalar(22), gravity: 0, owner, life: 3, spell, light, color, cell: owner.isPlayer ? G.player.cellId : owner.cell });
    audio.play('cast', 0.5, owner.isPlayer ? 1 : 0.7);
  }

  update(dt: number) {
    const cellId = G.player.cellId;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.cell !== cellId) { this.removeAt(i); continue; }
      pr.vel.y -= pr.gravity * dt;
      const prev = pr.pos.clone();
      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);
      pr.mesh.lookAt(pr.pos.clone().add(pr.vel));
      if (pr.spell) { pr.mesh.rotation.z += dt * 10; if (Math.random() < 0.6) G.particles.burst(pr.pos, pr.color, 1, 0.5, 0.5); }
      // hit combatants
      let hit: Combatant | null = null;
      const targets: Combatant[] = [...G.actors.active.filter((a) => !a.dead), G.player];
      for (const t of targets) {
        if (t === pr.owner || t.dead) continue;
        const ownerFriendly = pr.owner.isPlayer || (pr.owner as Actor).ally;
        if (ownerFriendly && (t.isPlayer || (t as Actor).ally)) continue;
        const hover = (t as Actor).crig?.hover ?? 0;
        const c = t.pos.clone().setY(t.pos.y + hover + t.height * 0.5);
        const seg = new THREE.Line3(prev, pr.pos);
        const closest = new THREE.Vector3();
        seg.closestPointToPoint(c, true, closest);
        if (Math.abs(closest.y - c.y) < t.height * 0.6 && Math.hypot(closest.x - c.x, closest.z - c.z) < t.radius + 0.25) { hit = t; break; }
      }
      const cell = G.world.getCell(pr.cell);
      const ground = cell.groundHeight(pr.pos.x, pr.pos.z, pr.pos.y);
      const [cx, cz, blocked] = cell.collision.resolve(pr.pos.x, pr.pos.z, 0.05, pr.pos.y, 0.1);
      void cx; void cz;
      const hitWorld = pr.pos.y <= ground || blocked || (!cell.interior && pr.pos.y < 0 && pr.spell !== undefined) || (cell.interior && pr.pos.y > (cell.def?.height ?? 5));
      if (hit || hitWorld || pr.life <= 0) {
        this.impact(pr, hit);
        this.removeAt(i);
      }
    }
  }

  private impact(pr: Projectile, hit: Combatant | null) {
    if (pr.spell) {
      const area = Math.max(0, ...pr.spell.effects.map((e) => e.area ?? 0));
      G.particles.burst(pr.pos, pr.color, area > 0 ? 40 : 18, area > 0 ? 6 : 3.5);
      audio.play('spellHit', 0.6);
      const targetEffects = pr.spell.effects.filter((e) => e.range === 'target');
      const victims: Combatant[] = [];
      if (hit) victims.push(hit);
      const friendlyOwner = pr.owner.isPlayer || (pr.owner as Actor).ally;
      if (area > 0) for (const t of [...G.actors.active, G.player]) if (!t.dead && !victims.includes(t) && t.pos.distanceTo(pr.pos) < area + 1 && !(friendlyOwner && (t.isPlayer || (t as Actor).ally))) victims.push(t);
      for (const v of victims) {
        v.applyEffects(targetEffects, pr.spell.id, pr.owner, pr.owner.isPlayer ? 1 : 1);
        if (pr.owner.isPlayer && v !== G.player) { G.ui.showTarget(v as Actor); if (targetEffects.some((e) => EFFECT_BY_ID[e.effect].harmful)) (v as Actor).provoke?.(pr.owner); }
      }
    } else if (pr.damage !== undefined) {
      if (hit) {
        hit.takeDamage(pr.damage, 'physical', pr.owner);
        audio.play('arrowHit', 0.7);
        if (pr.owner.isPlayer) { G.player.exercise('marksman', 1); G.ui.showTarget(hit as Actor); }
        else if (hit.isPlayer) audio.play('hit', 0.5);
      } else {
        audio.play('arrowHit', 0.3);
        // arrows can be recovered sometimes
        if (pr.ammo && Math.random() < 0.4) G.dropItem(pr.ammo, 1, pr.pos.clone());
      }
    }
  }

  private removeAt(i: number) {
    const pr = this.projectiles[i];
    this.group.remove(pr.mesh);
    if (pr.mesh instanceof THREE.Mesh) { pr.mesh.geometry.dispose(); }
    this.projectiles.splice(i, 1);
  }
}
