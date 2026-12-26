/**
 * 2.5D collision: circles and oriented boxes on the XZ plane, plus walkable platforms (docks,
 * floors). A uniform spatial hash keeps queries cheap even with thousands of trees and rocks.
 */
export interface CircleCollider { kind: 'circle'; x: number; z: number; r: number; top: number; bottom: number }
export interface BoxCollider { kind: 'box'; x: number; z: number; hw: number; hd: number; cos: number; sin: number; top: number; bottom: number }
export type Collider = CircleCollider | BoxCollider;

export interface Platform { x: number; z: number; hw: number; hd: number; cos: number; sin: number; y: number }

const CELL = 16;

export class CollisionWorld {
  private grid = new Map<number, Collider[]>();
  private all: Collider[] = [];
  platforms: Platform[] = [];

  private key(ix: number, iz: number) { return (ix + 2048) * 4096 + (iz + 2048); }

  add(c: Collider) {
    this.all.push(c);
    const r = c.kind === 'circle' ? c.r : Math.hypot(c.hw, c.hd);
    const x0 = Math.floor((c.x - r) / CELL), x1 = Math.floor((c.x + r) / CELL);
    const z0 = Math.floor((c.z - r) / CELL), z1 = Math.floor((c.z + r) / CELL);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const k = this.key(ix, iz);
      let list = this.grid.get(k);
      if (!list) { list = []; this.grid.set(k, list); }
      list.push(c);
    }
  }

  addCircle(x: number, z: number, r: number, bottom = -100, top = 1000) { this.add({ kind: 'circle', x, z, r, bottom, top }); }
  addBox(x: number, z: number, w: number, d: number, yaw: number, bottom = -100, top = 1000) {
    this.add({ kind: 'box', x, z, hw: w / 2, hd: d / 2, cos: Math.cos(yaw), sin: Math.sin(yaw), bottom, top });
  }
  addPlatform(x: number, z: number, w: number, d: number, yaw: number, y: number) {
    this.platforms.push({ x, z, hw: w / 2, hd: d / 2, cos: Math.cos(yaw), sin: Math.sin(yaw), y });
  }

  clear() { this.grid.clear(); this.all = []; this.platforms = []; }

  /** Highest platform top under (x,z) that is not far above `feet`. */
  platformHeight(x: number, z: number, feet: number, step = 0.6): number | null {
    let best: number | null = null;
    for (const p of this.platforms) {
      const dx = x - p.x, dz = z - p.z;
      const lx = dx * p.cos - dz * p.sin, lz = dx * p.sin + dz * p.cos;
      if (Math.abs(lx) <= p.hw && Math.abs(lz) <= p.hd && p.y <= feet + step) {
        if (best === null || p.y > best) best = p.y;
      }
    }
    return best;
  }

  /**
   * Push a circle (x,z,radius) out of all colliders overlapping the vertical span [y, y+height].
   * Returns the corrected position.
   */
  resolve(x: number, z: number, radius: number, y: number, height: number): [number, number, boolean] {
    let hit = false;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
      for (let gx = ix - 1; gx <= ix + 1; gx++) for (let gz = iz - 1; gz <= iz + 1; gz++) {
        const list = this.grid.get(this.key(gx, gz));
        if (!list) continue;
        for (const c of list) {
          if (y > c.top || y + height < c.bottom) continue;
          if (c.kind === 'circle') {
            const dx = x - c.x, dz = z - c.z;
            const d = Math.hypot(dx, dz), min = c.r + radius;
            if (d < min && d > 1e-5) { x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; moved = hit = true; }
          } else {
            // to box local space (rotate by +yaw inverse)
            const dx = x - c.x, dz = z - c.z;
            const lx = dx * c.cos - dz * c.sin;
            const lz = dx * c.sin + dz * c.cos;
            const cx = Math.max(-c.hw, Math.min(c.hw, lx)), cz = Math.max(-c.hd, Math.min(c.hd, lz));
            let px = lx - cx, pz = lz - cz;
            let d = Math.hypot(px, pz);
            if (d < radius) {
              let nlx: number, nlz: number;
              if (d < 1e-5) {
                // centre inside the box: push out along the shallowest axis
                const ox = c.hw - Math.abs(lx), oz = c.hd - Math.abs(lz);
                if (ox < oz) { nlx = Math.sign(lx || 1) * (c.hw + radius); nlz = lz; } else { nlx = lx; nlz = Math.sign(lz || 1) * (c.hd + radius); }
              } else {
                px /= d; pz /= d;
                nlx = cx + px * radius; nlz = cz + pz * radius;
              }
              // back to world
              x = c.x + nlx * c.cos + nlz * c.sin;
              z = c.z - nlx * c.sin + nlz * c.cos;
              moved = hit = true;
            }
          }
        }
      }
      if (!moved) break;
    }
    return [x, z, hit];
  }

  /** Cheap line-of-sight test against colliders between two points (2D, sampled). */
  lineBlocked(ax: number, az: number, bx: number, bz: number, y: number): boolean {
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.ceil(len / 1.5);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const list = this.grid.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL)));
      if (!list) continue;
      for (const c of list) {
        if (y > c.top || y < c.bottom) continue;
        if (c.kind === 'circle') { if (Math.hypot(x - c.x, z - c.z) < c.r * 0.9) return true; }
        else {
          const dx = x - c.x, dz = z - c.z;
          const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
          if (Math.abs(lx) < c.hw && Math.abs(lz) < c.hd) return true;
        }
      }
    }
    return false;
  }
}
