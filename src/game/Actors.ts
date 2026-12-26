/** Owns every Actor: creation from data, cell membership, schedules, respawn, corpses. */
import * as THREE from 'three';
import { NPCS, NPC_BY_ID } from '../data/npcs';
import { CREATURE_BY_ID } from '../data/creatures';
import type { SpawnPoint } from '../data/types';
import { Actor } from './Actor';
import { G } from './ctx';
import type { Combatant } from './Combatant';
import type { Cell } from '../world/World';

const RESPAWN_HOURS = 72;
const CORPSE_HOURS = 48;

export class ActorManager {
  all = new Map<string, Actor>();
  group = new THREE.Group();
  activeCell = '';
  private spawnedCells = new Set<string>();

  reset() {
    this.all.clear();
    this.group.clear();
    this.spawnedCells.clear();
    this.activeCell = '';
  }

  /** Create NPCs from data + saved state. Creatures are created per cell on first visit. */
  initNpcs() {
    const st = G.state;
    for (const n of NPCS) {
      const ns = st.npcs[n.id] ?? {};
      if (ns.disabled ?? n.disabled) continue;
      const a = new Actor({ npc: n, id: n.id });
      a.cell = ns.cell ?? n.location.cell;
      const pos = ns.pos ?? n.location.pos;
      if (ns.inventory) a.inventory = ns.inventory.map((e) => ({ ...e }));
      if (ns.gold !== undefined) a.gold = ns.gold;
      if (ns.hostile) a.hostile = true;
      this.all.set(a.id, a);
      if (ns.dead) {
        const corpse = st.corpses[n.id];
        if (!corpse) { this.all.delete(a.id); continue; }
        a.cell = corpse.cell;
        a.dead = true; a.deathAnim = 0;
        this.placeIn(a, corpse.pos[0], corpse.pos[2], 0);
        continue;
      }
      this.placeIn(a, pos[0], pos[1], n.location.yaw ?? 0);
    }
    this.applySchedules(true);
  }

  private placeIn(a: Actor, x: number, z: number, yaw: number) {
    G.world.getCell(a.cell); // ensure built
    a.place(x, z, yaw);
  }

  /** Spawn creatures for a cell the first time it becomes active, honouring kills, corpses and respawn timers. */
  ensureSpawns(cell: Cell) {
    const st = G.state;
    const now = st.time;
    for (const sp of cell.spawns) {
      const n = sp.count ?? 1;
      for (let i = 0; i < n; i++) {
        const id = n > 1 ? `${sp.id}_${i}` : sp.id;
        if (this.all.has(id)) continue;
        const killedAt = st.killed[id];
        const corpse = st.corpses[id];
        if (killedAt !== undefined) {
          const canRespawn = sp.respawn && !sp.tag && now - killedAt > RESPAWN_HOURS;
          if (canRespawn) { delete st.killed[id]; delete st.corpses[id]; }
          else if (corpse && (sp.tag || now - corpse.time < CORPSE_HOURS)) {
            const a = this.makeCreature(sp, id); if (!a) continue;
            a.dead = true; a.deathAnim = 0;
            a.place(corpse.pos[0], corpse.pos[2]);
            continue;
          } else continue;
        }
        const a = this.makeCreature(sp, id);
        if (!a) continue;
        const ox = n > 1 ? (i - (n - 1) / 2) * 2 : 0;
        a.place(sp.pos[0] + ox, sp.pos[1], Math.random() * Math.PI * 2);
      }
    }
    this.spawnedCells.add(cell.id);
  }

  private makeCreature(sp: SpawnPoint, id: string): Actor | null {
    const def = CREATURE_BY_ID[sp.creature];
    if (!def) { console.warn('Unknown creature', sp.creature); return null; }
    const a = new Actor({ creature: def, spawn: sp, id });
    a.cell = sp.cell;
    this.all.set(id, a);
    return a;
  }

  spawnAt(creature: string, cell: string, x: number, z: number, tag?: string, ally = false): Actor | null {
    const id = `dyn_${creature}_${Math.floor(Math.random() * 1e9)}`;
    const a = this.makeCreature({ id, creature, cell, pos: [x, z], tag }, id);
    if (!a) return null;
    a.place(x, z, Math.random() * 6);
    if (ally) { a.ally = true; a.hostile = false; }
    if (cell === this.activeCell) this.group.add(a.root);
    return a;
  }

  setActiveCell(cellId: string) {
    this.activeCell = cellId;
    this.group.clear();
    const cell = G.world.getCell(cellId);
    if (!this.spawnedCells.has(cellId)) this.ensureSpawns(cell);
    else this.respawnCheck(cell);
    for (const a of this.all.values()) if (a.cell === cellId) this.group.add(a.root);
  }

  /** Respawn creatures whose timers expired (called on cell entry and after resting). */
  respawnCheck(cell: Cell) {
    const st = G.state;
    for (const sp of cell.spawns) {
      if (!sp.respawn || sp.tag) continue;
      const killedAt = st.killed[sp.id];
      if (killedAt === undefined || st.time - killedAt < RESPAWN_HOURS) continue;
      const old = this.all.get(sp.id);
      if (old) { this.group.remove(old.root); this.all.delete(sp.id); }
      delete st.killed[sp.id]; delete st.corpses[sp.id];
    }
    this.ensureSpawns(cell);
  }

  remove(a: Actor) { this.all.delete(a.id); this.group.remove(a.root); }

  /** Nearest foe of an ally: anything hostile, or anything fighting the player. */
  enemyOf(self: Actor, range: number): Actor | null {
    let best: Actor | null = null, bd = range;
    for (const a of this.all.values()) {
      if (a === self || a.dead || a.ally || a.phantom || a.cell !== self.cell) continue;
      const foe = (a.kind === 'creature' && (a.hostile || a.creature?.aggression === 'hostile')) || (a.target != null && (a.target.isPlayer || (a.target as Actor).ally));
      if (!foe) continue;
      const d = a.pos.distanceTo(self.pos);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  isTagDead(tag: string) { return G.state.vars[`killed_tag_${tag}`] === 1; }

  inCell(cellId: string): Actor[] {
    const out: Actor[] = [];
    for (const a of this.all.values()) if (a.cell === cellId) out.push(a);
    return out;
  }

  get active(): Actor[] { return this.inCell(this.activeCell); }

  nearestTo(self: Actor, range: number): Actor | null {
    let best: Actor | null = null, bd = range;
    for (const a of this.all.values()) {
      if (a === self || a.dead || a.cell !== self.cell) continue;
      const d = a.pos.distanceTo(self.pos);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  /** A creature actively fighting the player near `pos` (guards defend the player). */
  hostileNear(pos: THREE.Vector3, range: number): Combatant | null {
    for (const a of this.all.values()) {
      if (a.dead || a.cell !== this.activeCell || a.kind !== 'creature') continue;
      if (a.target && a.target.isPlayer && a.pos.distanceTo(pos) < range) return a;
    }
    return null;
  }

  update(dt: number) {
    const p = G.player;
    const interior = G.world.getCell(this.activeCell).interior;
    for (const a of this.all.values()) {
      if (a.cell !== this.activeCell) continue;
      const d = a.pos.distanceTo(p.pos);
      const far = !interior && d > 170;
      a.root.visible = !far && !(a.phantom && a.dead);
      if (far && !a.target) continue;
      a.update(dt);
    }
  }

  /** Move NPCs between day and night locations. */
  applySchedules(force = false) {
    const hour = G.state.time % 24;
    const night = hour >= 21 || hour < 6;
    for (const n of NPCS) {
      if (!n.nightLocation) continue;
      const a = this.all.get(n.id);
      if (!a || a.dead || a.hostile || a.target) continue;
      const loc = night ? n.nightLocation : n.location;
      if (a.cell === loc.cell && !force) continue;
      // don't teleport someone the player is looking at
      if (!force && a.cell === this.activeCell && a.pos.distanceTo(G.player.pos) < 40) continue;
      const wasActive = a.cell === this.activeCell;
      a.cell = loc.cell;
      a.place(loc.pos[0], loc.pos[1], loc.yaw ?? 0);
      if (wasActive && a.cell !== this.activeCell) this.group.remove(a.root);
      if (!wasActive && a.cell === this.activeCell) this.group.add(a.root);
    }
  }

  moveNpc(id: string, cell: string, pos: [number, number]) {
    const a = this.all.get(id);
    if (!a) return;
    const was = a.cell === this.activeCell;
    a.cell = cell;
    a.place(pos[0], pos[1]);
    if (was && cell !== this.activeCell) this.group.remove(a.root);
    if (!was && cell === this.activeCell) this.group.add(a.root);
    G.state.npcs[id] = { ...(G.state.npcs[id] ?? {}), cell, pos };
  }

  setEnabled(id: string, enabled: boolean) {
    const st = G.state;
    st.npcs[id] = { ...(st.npcs[id] ?? {}), disabled: !enabled };
    const a = this.all.get(id);
    if (!enabled && a) this.remove(a);
    if (enabled && !a) {
      const n = NPC_BY_ID[id];
      if (!n) return;
      const na = new Actor({ npc: n, id });
      na.cell = n.location.cell;
      this.all.set(id, na);
      na.place(n.location.pos[0], n.location.pos[1], n.location.yaw ?? 0);
      if (na.cell === this.activeCell) this.group.add(na.root);
    }
  }
}
