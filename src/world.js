import * as THREE from 'three';
import { mulberry32 } from './util.js';
import { mat, cone } from './models.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Livello procedurale a isole fluttuanti, con raggiungibilità garantita dai vincoli di salto. */
export class World {
  constructor(scene, def) {
    this.scene = scene; this.def = def;
    this.group = new THREE.Group(); scene.add(this.group);
    this.boxes = [];
    this.platforms = [];
    this.build();
  }

  addPlatform(x, y, z, w, d, role = 'path') {
    const p = { x, y, z, w, d, role };
    this.platforms.push(p);
    this.boxes.push({ x0: x - w / 2, x1: x + w / 2, y0: y - 6, y1: y, z0: z - d / 2, z1: z + d / 2, solid: true });
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), mat(this.def.grass));
    top.position.set(x, y - 0.25, z); top.receiveShadow = true; top.castShadow = true;
    this.group.add(top);
    const h = 4 + Math.min(w, d) * 0.5;
    const under = new THREE.Mesh(new THREE.ConeGeometry(0.7071, 1, 4), mat(this.def.earth));
    under.rotation.set(Math.PI, Math.PI / 4, 0);
    under.scale.set(w * 0.98, h, d * 0.98);
    under.position.set(x, y - 0.5 - h / 2, z); under.castShadow = true;
    this.group.add(under);
    return p;
  }

  free(x, z, w, d, margin = 2.5) {
    return !this.platforms.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 + margin && Math.abs(q.z - z) < (q.d + d) / 2 + margin);
  }

  build() {
    const def = this.def; const rng = mulberry32(def.seed);
    let cur = this.addPlatform(0, 0, 0, 16, 16, 'start');
    this.start = new THREE.Vector3(0, 0.05, 0);
    let last = DIRS[Math.floor(rng() * 4)];
    this.path = [cur];
    const place = (from, w, d, gap, dy, avoid) => {
      for (let a = 0; a < 14; a++) {
        let dir = a === 0 ? last : DIRS[Math.floor(rng() * 4)];
        if (avoid && dir[0] === -avoid[0] && dir[1] === -avoid[1]) continue;
        let nx = from.x + dir[0] * (from.w / 2 + gap + w / 2);
        let nz = from.z + dir[1] * (from.d / 2 + gap + d / 2);
        const j = (rng() - 0.5) * Math.min(dir[0] ? from.d : from.w, dir[0] ? d : w) * 0.5;
        if (dir[0]) nz += j; else nx += j;
        if (this.free(nx, nz, w, d)) return { nx, nz, dir };
      }
      return null;
    };
    for (let i = 0; i < def.islands; i++) {
      const w = 5 + rng() * 5, d = 5 + rng() * 5, gap = 2.5 + rng() * 2.2;
      const r = rng(); let dy = r < 0.2 ? -1.2 : r < 0.55 ? 0 : r < 0.85 ? 0.9 : 1.6;
      if (cur.y + dy > 16 || cur.y + dy < -8) dy = 0;
      const s = place(cur, w, d, gap, dy, last);
      if (!s) break;
      last = s.dir;
      cur = this.addPlatform(s.nx, cur.y + dy, s.nz, w, d, 'path');
      this.path.push(cur);
    }
    // arena del boss
    let a = null;
    for (const g of [4, 3.5, 3]) { a = place(cur, 24, 24, g, 0, last); if (a) break; }
    if (!a) { a = { nx: cur.x + last[0] * 24, nz: cur.z + last[1] * 24 }; }
    this.arena = this.addPlatform(a.nx, cur.y, a.nz, 24, 24, 'arena');
    // isole laterali per gli amici
    this.friendSpots = [];
    const n = def.friends.length;
    for (let k = 0; k < n; k++) {
      const idx = Math.max(2, Math.floor(((k + 1) * (this.path.length - 1)) / (n + 1)));
      const base = this.path[Math.min(idx, this.path.length - 1)];
      let placed = null;
      for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const w = 5.5, d = 5.5, gap = 3.6;
        const nx = base.x + dir[0] * (base.w / 2 + gap + w / 2), nz = base.z + dir[1] * (base.d / 2 + gap + d / 2);
        if (this.free(nx, nz, w, d, 1.2)) { placed = this.addPlatform(nx, base.y + 2.4, nz, w, d, 'branch'); break; }
      }
      this.friendSpots.push(placed ? new THREE.Vector3(placed.x, placed.y, placed.z) : new THREE.Vector3(base.x, base.y, base.z + 1));
    }
    const midIdx = Math.floor(this.path.length / 2);
    const mid = this.path[midIdx];
    this.checkpointSpot = new THREE.Vector3(mid.x + mid.w / 2 - 1, mid.y, mid.z);
    this.killY = Math.min(...this.platforms.map((p) => p.y)) - 16;
    this.decorate(rng);
  }

  decorate(rng) {
    const def = this.def;
    for (const p of this.platforms) {
      if (p.role === 'start') continue;
      const count = p.role === 'arena' ? 6 : p.role === 'branch' ? 0 : Math.floor(rng() * 3);
      p.props = [];
      for (let i = 0; i < count; i++) {
        const kind = def.props[Math.floor(rng() * def.props.length)];
        const edge = p.role === 'arena';
        const px = p.x + (rng() - 0.5) * (p.w - 1.6) * (edge ? 1.0 : 0.9);
        const pz = p.z + (rng() - 0.5) * (p.d - 1.6) * (edge ? 1.0 : 0.9);
        if (p.role === 'arena' && Math.hypot(px - p.x, pz - p.z) < 8) continue;
        p.props.push({ kind, x: px, y: p.y, z: pz });
      }
    }
    // nuvole lontane
    const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, fog: false });
    for (let i = 0; i < 26; i++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), cm);
      const ang = rng() * Math.PI * 2, r = 60 + rng() * 80;
      c.position.set(this.arena.x * 0.5 + Math.cos(ang) * r, -10 + rng() * 40, this.arena.z * 0.5 + Math.sin(ang) * r);
      c.scale.set(8 + rng() * 10, 2 + rng() * 2, 5 + rng() * 6);
      this.group.add(c);
    }
  }

  groundAt(x, z, y, up = 0.6) {
    let best = -Infinity;
    for (const b of this.boxes) {
      if (!b.solid || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      if (b.y1 <= y + up && b.y1 > best) best = b.y1;
    }
    return best;
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
}
