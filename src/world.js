import * as THREE from 'three';
import { mulberry32 } from './util.js';
import { mat } from './models.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Livello procedurale a isole fluttuanti, con regole opzionali per piattaforma. */
export class World {
  constructor(scene, def, options = {}) {
    this.scene = scene; this.def = def;
    this.lowPower = options.lowPower === true;
    this.group = new THREE.Group(); scene.add(this.group);
    this.boxes = [];
    this.platforms = [];
    this.moving = [];
    this.crumbling = [];
    this.time = 0;
    this.build();
  }

  addPlatform(x, y, z, w, d, role = 'path') {
    const box = { x0: x - w / 2, x1: x + w / 2, y0: y - 6, y1: y, z0: z - d / 2, z1: z + d / 2, solid: true };
    const p = { x, y, z, w, d, role, box, shake: 0 };
    this.platforms.push(p);
    this.boxes.push(box);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), mat(this.def.grass));
    top.position.set(x, y - 0.25, z); top.receiveShadow = true; top.castShadow = !this.lowPower;
    this.group.add(top);
    const h = 4 + Math.min(w, d) * 0.5;
    const under = new THREE.Mesh(new THREE.ConeGeometry(0.7071, 1, 4), mat(this.def.earth));
    under.rotation.set(Math.PI, Math.PI / 4, 0);
    under.scale.set(w * 0.98, h, d * 0.98);
    under.position.set(x, y - 0.5 - h / 2, z); under.castShadow = !this.lowPower;
    this.group.add(under);
    p.top = top; p.under = under; p.underHeight = h;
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
    let a = null;
    for (const gap of [4, 3.5, 3]) { a = place(cur, 24, 24, gap, 0, last); if (a) break; }
    if (!a) { a = { nx: cur.x + last[0] * 24, nz: cur.z + last[1] * 24 }; }
    this.arena = this.addPlatform(a.nx, cur.y, a.nz, 24, 24, 'arena');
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
    const lowestY = Math.min(...this.platforms.map((p) => p.y));
    this.waterY = def.water ? lowestY - 2 : null;
    this.killY = lowestY - (def.water ? 4 : 16);
    this.setupPlatformRules(rng);
    this.decorate(rng);
  }

  setupPlatformRules(rng) {
    const rules = this.def.rules || {};
    this.platforms.forEach((p, index) => {
      if (p.role !== 'path') return;
      if (rules.movingPlatforms && index % 2 === 1) {
        p.motion = {
          axis: rng() < 0.5 ? 'x' : 'z',
          amplitude: 0.55 + rng() * 0.35,
          speed: 0.55 + rng() * 0.45,
          phase: rng() * Math.PI * 2,
          yAmplitude: 0.12 + rng() * 0.12,
        };
        p.baseX = p.x; p.baseY = p.y; p.baseZ = p.z;
        this.moving.push(p);
      }
      const occupied = this.friendSpots.some((s) => Math.abs(s.x - p.x) < 0.01 && Math.abs(s.z - p.z) < 2) ||
        (Math.abs(this.checkpointSpot.x - p.x) < p.w / 2 && Math.abs(this.checkpointSpot.z - p.z) < p.d / 2);
      if (rules.crumblingPlatforms && index % 3 !== 0 && !occupied) {
        p.crumble = { state: 'idle', timer: 0, respawn: 0 };
        this.crumbling.push(p);
      }
    });
  }

  decorate(rng) {
    const def = this.def;
    for (const p of this.platforms) {
      p.props = [];
      if (p.role === 'start') continue;
      const baseCount = p.crumble ? 0 : p.role === 'arena' ? 6 : p.role === 'branch' ? 0 : Math.floor(rng() * 3);
      const count = this.lowPower ? Math.ceil(baseCount * 0.5) : baseCount;
      for (let i = 0; i < count; i++) {
        const kind = def.props[Math.floor(rng() * def.props.length)];
        const edge = p.role === 'arena';
        const px = p.x + (rng() - 0.5) * (p.w - 1.6) * (edge ? 1.0 : 0.9);
        const pz = p.z + (rng() - 0.5) * (p.d - 1.6) * (edge ? 1.0 : 0.9);
        if (p.role === 'arena' && Math.hypot(px - p.x, pz - p.z) < 8) continue;
        p.props.push({ kind, x: px, y: p.y, z: pz });
      }
    }
    // Gli oggetti citati dai titoli sono garantiti, anche su dispositivi low-power.
    const landmarks = def.landmarks || (def.landmark ? [def.landmark] : []);
    const host = this.platforms[0];
    const next = this.path[1] || { x: host.x, z: host.z + 1 };
    const length = Math.hypot(next.x - host.x, next.z - host.z) || 1;
    const fx = (next.x - host.x) / length, fz = (next.z - host.z) / length;
    const rx = fz, rz = -fx;
    // Il primo landmark sta nel semipiano iniziale della camera, non dietro al giocatore.
    const slots = [[4.5, 3.5], [4.5, -3.5], [-4.5, 3.5], [-4.5, -3.5]].map(([forward, side]) => [
      fx * forward + rx * side, fz * forward + rz * side,
    ]);
    if (landmarks.length > slots.length) throw new RangeError(`Troppi landmark per ${def.id}: ${landmarks.length}`);
    landmarks.forEach((kind, index) => {
      const slot = slots[index];
      host.props.push({
        kind, landmark: true, scale: 0.78,
        x: host.x + slot[0] * host.w / 16, y: host.y, z: host.z + slot[1] * host.d / 16,
      });
    });
    if (this.waterY !== null) {
      const water = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), mat(def.water, { transparent: true, opacity: 0.84 }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(this.arena.x * 0.5, this.waterY, this.arena.z * 0.5);
      water.userData.water = true;
      this.group.add(water);
    }
    const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, fog: false });
    const cloudCount = this.lowPower ? 12 : 26;
    const cloudGeometry = new THREE.SphereGeometry(1, this.lowPower ? 6 : 8, this.lowPower ? 4 : 6);
    for (let i = 0; i < cloudCount; i++) {
      const c = new THREE.Mesh(cloudGeometry, cm);
      const ang = rng() * Math.PI * 2, r = 60 + rng() * 80;
      c.position.set(this.arena.x * 0.5 + Math.cos(ang) * r, -10 + rng() * 40, this.arena.z * 0.5 + Math.sin(ang) * r);
      c.scale.set(8 + rng() * 10, 2 + rng() * 2, 5 + rng() * 6);
      this.group.add(c);
    }
  }

  _syncPlatformMesh(p) {
    p.top.position.set(p.x, p.y - 0.25 + p.shake, p.z);
    p.under.position.set(p.x, p.y - 0.5 - p.underHeight / 2 + p.shake, p.z);
  }

  _movePlatform(p, dx, dy, dz, g) {
    if (!dx && !dy && !dz) return;
    p.x += dx; p.y += dy; p.z += dz;
    p.box.x0 += dx; p.box.x1 += dx; p.box.y0 += dy; p.box.y1 += dy; p.box.z0 += dz; p.box.z1 += dz;
    this._syncPlatformMesh(p);
    const delta = new THREE.Vector3(dx, dy, dz);
    if (g.player?.grounded && g.player.groundBox === p.box) g.player.p.add(delta);
    for (const key of ['gems', 'crates', 'enemies', 'friends', 'checkpoints', 'springs', 'doors']) {
      for (const e of g[key]) {
        if (e.platform !== p || e.dead) continue;
        const spawnOffset = e.active && e.pos ? g.player.spawn.clone().sub(e.pos) : null;
        e.pos?.add(delta);
        e.home?.add(delta);
        if (Number.isFinite(e.baseY)) e.baseY += dy;
        if (e.box) {
          e.box.x0 += dx; e.box.x1 += dx; e.box.y0 += dy; e.box.y1 += dy; e.box.z0 += dz; e.box.z1 += dz;
        }
        e.mesh?.position.add(delta);
        e.cage?.position.add(delta);
        e.arrow?.position.add(delta);
        if (spawnOffset && spawnOffset.length() < 4) g.player.spawn.add(delta);
      }
    }
    for (const object of g.decor) if (object.userData.platform === p) object.position.add(delta);
  }

  update(dt, g) {
    this.time += dt;
    for (const p of this.moving) {
      const m = p.motion;
      const wave = Math.sin(this.time * m.speed + m.phase);
      const nx = p.baseX + (m.axis === 'x' ? wave * m.amplitude : 0);
      const nz = p.baseZ + (m.axis === 'z' ? wave * m.amplitude : 0);
      const ny = p.baseY + Math.sin(this.time * m.speed * 1.7 + m.phase) * m.yAmplitude;
      this._movePlatform(p, nx - p.x, ny - p.y, nz - p.z, g);
    }
    for (const p of this.crumbling) {
      const c = p.crumble;
      if (c.state === 'idle' && g.player.grounded && g.player.groundBox === p.box) {
        c.state = 'shaking'; c.timer = 0.65;
        g.audio.sfx('clang');
        g.hintOnce('La piattaforma cede. Salta via!');
      }
      if (c.state === 'shaking') {
        c.timer -= dt;
        p.shake = Math.sin(this.time * 55) * 0.07;
        this._syncPlatformMesh(p);
        if (c.timer <= 0) {
          c.state = 'gone'; c.respawn = 3.2; p.shake = 0;
          p.box.solid = false; p.top.visible = false; p.under.visible = false;
          g.audio.sfx('break');
        }
      } else if (c.state === 'gone') {
        c.respawn -= dt;
        if (c.respawn <= 0) {
          c.state = 'idle'; p.box.solid = true; p.top.visible = true; p.under.visible = true;
          this._syncPlatformMesh(p);
        }
      }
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
