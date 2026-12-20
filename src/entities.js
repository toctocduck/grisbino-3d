import * as THREE from 'three';
import { buildCreature, buildFriend, buildCage, buildCrate, buildAmp, buildPortal, buildGem, buildSpring, buildCat, buildProp } from './models.js';

const hd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* ---------- effetti ---------- */
export class Fx {
  constructor(scene) { this.scene = scene; this.items = []; }
  burst(pos, color, n = 10, speed = 5) {
    const m = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), m);
      s.position.copy(pos);
      const a = Math.random() * Math.PI * 2, u = 0.4 + Math.random() * 0.8;
      this.scene.add(s);
      this.items.push({ mesh: s, v: new THREE.Vector3(Math.cos(a) * speed * u, 2 + Math.random() * speed, Math.sin(a) * speed * u), life: 0.7 });
    }
  }
  ring(pos, color, maxR = 4, dur = 0.4, onDone) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos).y += 0.1; this.scene.add(m);
    this.items.push({ ring: true, mesh: m, t: 0, dur, maxR });
  }
  update(dt) {
    for (const it of this.items) {
      if (it.ring) { it.t += dt; const k = it.t / it.dur; it.mesh.scale.setScalar(Math.max(0.01, k * it.maxR)); it.mesh.material.opacity = 0.8 * (1 - k); if (k >= 1) it.dead = true; }
      else { it.life -= dt; it.v.y -= 20 * dt; it.mesh.position.addScaledVector(it.v, dt); it.mesh.scale.setScalar(Math.max(0.01, it.life / 0.7)); if (it.life <= 0) it.dead = true; }
    }
    this.items = this.items.filter((it) => { if (it.dead) { this.scene.remove(it.mesh); it.mesh.geometry.dispose(); } return !it.dead; });
  }
}

/* ---------- fette di sburropizza ---------- */
export class Gem {
  constructor(g, pos, value = 1, pop = false) {
    this.value = value; this.mesh = buildGem(value); this.pos = pos.clone(); this.baseY = pos.y; this.t = Math.random() * 6;
    this.vel = pop ? new THREE.Vector3((Math.random() - 0.5) * 4, 6 + Math.random() * 3, (Math.random() - 0.5) * 4) : null; this.delay = pop ? 0.5 : 0;
    this.mesh.position.copy(pos); g.scene.add(this.mesh); this.dead = false;
  }
  update(dt, g) {
    this.t += dt; this.delay -= dt;
    if (this.vel) {
      this.vel.y -= 22 * dt; this.pos.addScaledVector(this.vel, dt);
      const gy = g.world.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.3);
      if (this.pos.y < gy + 0.6 && this.vel.y < 0) { this.pos.y = gy + 0.6; this.vel = null; this.baseY = this.pos.y; }
    } else this.pos.y = this.baseY + Math.sin(this.t * 3) * 0.12;
    const pl = g.player.p, cy = pl.y + 0.6;
    const d = Math.hypot(pl.x - this.pos.x, cy - this.pos.y, pl.z - this.pos.z);
    if (this.delay <= 0 && d < 3.2 && d > 0.01) { const k = Math.min(1, dt * 9); this.pos.x += (pl.x - this.pos.x) * k; this.pos.y += (cy - this.pos.y) * k; this.pos.z += (pl.z - this.pos.z) * k; this.vel = null; this.baseY = this.pos.y; }
    if (this.delay <= 0 && d < 1.0) { this.dead = true; g.collectGem(this); }
    this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.t * 2.5;
  }
  dispose(g) { g.scene.remove(this.mesh); }
}

/* ---------- casse di pizza ---------- */
export class Crate {
  constructor(g, pos) {
    this.pos = pos.clone(); this.mesh = buildCrate(); this.mesh.position.copy(pos); g.scene.add(this.mesh);
    this.box = { x0: pos.x - 0.6, x1: pos.x + 0.6, y0: pos.y, y1: pos.y + 1.2, z0: pos.z - 0.6, z1: pos.z + 0.6, solid: true };
    g.world.boxes.push(this.box); this.dead = false;
  }
  smash(g) {
    this.dead = true; g.world.boxes.splice(g.world.boxes.indexOf(this.box), 1);
    g.fx.burst(this.pos.clone().setY(this.pos.y + 0.6), 0xe8c27a, 12, 5); g.audio.sfx('break');
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) g.gems.push(new Gem(g, this.pos.clone().setY(this.pos.y + 0.8), Math.random() < 0.2 ? 5 : 1, true));
  }
  dispose(g) { g.scene.remove(this.mesh); }
}

/* ---------- amplificatore = checkpoint ---------- */
export class Checkpoint {
  constructor(g, pos) { this.pos = pos.clone(); this.active = false; this.mesh = buildAmp(false); this.mesh.position.copy(pos); g.scene.add(this.mesh); this.scene = g.scene; }
  update(dt, g) {
    if (this.active) return;
    if (hd(g.player.p, this.pos) < 1.8 && Math.abs(g.player.p.y - this.pos.y) < 2) {
      this.active = true; g.player.spawn.copy(this.pos).add(new THREE.Vector3(0, 0.1, 1.5)); g.player.hp = g.player.hpMax;
      this.scene.remove(this.mesh); this.mesh = buildAmp(true); this.mesh.position.copy(this.pos); this.scene.add(this.mesh);
      g.ui.toast('Amplificatore acceso: checkpoint!'); g.audio.sfx('free'); g.fx.ring(this.pos, 0x44ff88, 3, 0.5);
    }
  }
  dispose() { this.scene.remove(this.mesh); }
}

/* ---------- trampolino ---------- */
export class Spring {
  constructor(g, pos) { this.pos = pos.clone(); this.mesh = buildSpring(); this.mesh.position.copy(pos); g.scene.add(this.mesh); this.sq = 0; }
  update(dt, g) {
    const p = g.player;
    if (hd(p.p, this.pos) < 0.9 && p.p.y - this.pos.y < 0.5 && p.p.y - this.pos.y > -0.5 && p.v.y <= 0.1) { p.v.y = 19; p.airJump = true; this.sq = 0.3; g.audio.sfx('spring'); }
    this.sq = Math.max(0, this.sq - dt); this.mesh.userData.pad.scale.y = 1 - this.sq * 1.4;
  }
  dispose(g) { g.scene.remove(this.mesh); }
}

/* ---------- amici in gabbia ---------- */
export class Friend {
  constructor(g, def, pos) {
    this.def = def; this.pos = pos.clone(); this.freed = false; this.t = 0;
    this.mesh = buildFriend(def.name, def.color); this.mesh.position.copy(pos); g.scene.add(this.mesh);
    this.cage = buildCage(); this.cage.position.copy(pos); g.scene.add(this.cage);
    this.box = { x0: pos.x - 1, x1: pos.x + 1, y0: pos.y, y1: pos.y + 2, z0: pos.z - 1, z1: pos.z + 1, solid: true };
    g.world.boxes.push(this.box);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 4), new THREE.MeshBasicMaterial({ color: 0xffe14a }));
    this.arrow.rotation.x = Math.PI; g.scene.add(this.arrow); this.scene = g.scene;
  }
  free(g) {
    if (this.freed) return; this.freed = true;
    g.world.boxes.splice(g.world.boxes.indexOf(this.box), 1); this.scene.remove(this.cage); this.scene.remove(this.arrow);
    g.fx.burst(this.pos.clone().setY(this.pos.y + 1), 0xd9a21e, 18, 6); g.audio.sfx('free');
    g.onFriendFreed(this);
  }
  update(dt, g) {
    this.t += dt;
    this.arrow.position.set(this.pos.x, this.pos.y + 3.2 + Math.sin(this.t * 3) * 0.25, this.pos.z); this.arrow.rotation.y = this.t * 2;
    if (this.freed) { this.mesh.position.y = this.pos.y + Math.abs(Math.sin(this.t * 5)) * 0.35; this.mesh.rotation.y = Math.sin(this.t * 2) * 0.6; }
    else { this.mesh.rotation.y = Math.sin(this.t) * 0.3; }
  }
  dispose(g) { g.scene.remove(this.mesh); g.scene.remove(this.cage); g.scene.remove(this.arrow); }
}

/* ---------- nemici ---------- */
export class Enemy {
  constructor(g, def, pos, scale = 1) {
    this.def = def; this.pos = pos.clone(); this.home = pos.clone(); this.hp = def.hp; this.boss = false;
    this.mesh = buildCreature(def.kind, def.color, scale); this.mesh.position.copy(pos); g.scene.add(this.mesh);
    this.t = Math.random() * 10; this.dir = Math.random() * Math.PI * 2; this.dead = false; this.stun = 0; this.flash = 0; this.scene = g.scene;
    this.hover = this.mesh.userData.hover;
  }
  matches(kind) { return this.def.weak === 'both' || this.def.weak === kind; }
  hit(g, kind) {
    if (this.dead || this.stun > 0) return false;
    if (!this.matches(kind)) { g.audio.sfx('clang'); this.stun = 0.4; g.hintOnce(kind === 'slap' ? 'Serve la Stivalata (Shift)!' : 'Serve lo Slap di basso (E)!'); return false; }
    this.hp--; this.flash = 0.2; g.audio.sfx('hit');
    if (this.hp <= 0) this.die(g); else this.stun = 0.8;
    return true;
  }
  die(g) {
    this.dead = true; g.fx.burst(this.pos.clone().setY(this.pos.y + 0.7), this.def.color, 14, 6); g.kills++;
    const n = this.boss ? 12 : 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) g.gems.push(new Gem(g, this.pos.clone().setY(this.pos.y + 0.8), this.boss ? (i % 3 === 0 ? 25 : 10) : (Math.random() < 0.25 ? 5 : 1), true));
    if (this.boss) g.onBossDefeated();
  }
  ground(g) { return g.world.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.7); }
  update(dt, g) {
    this.t += dt; this.stun -= dt; this.flash -= dt;
    const pl = g.player.p, d = hd(pl, this.pos);
    if (this.stun <= 0) {
      let spd = this.def.speed;
      if (d < 9 && Math.abs(pl.y - this.pos.y) < 2.4) { this.dir = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z); spd *= 1.25; }
      else { this.dir += Math.sin(this.t * 0.8) * dt; if (hd(this.pos, this.home) > 4) this.dir = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z); spd *= 0.6; }
      const nx = this.pos.x + Math.sin(this.dir) * spd * dt, nz = this.pos.z + Math.cos(this.dir) * spd * dt;
      const gy = g.world.groundAt(nx, nz, this.pos.y + 0.7);
      if (gy > -Infinity && Math.abs(gy - this.pos.y) < 0.8) { this.pos.x = nx; this.pos.z = nz; }
      else this.dir += Math.PI * 0.8;
    }
    const gy = this.ground(g); if (gy > -Infinity) this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 12);
    this.animate(dt);
    this.contact(g, d);
  }
  animate(dt) {
    const m = this.mesh; m.position.copy(this.pos);
    if (this.hover) m.position.y += 0.7 + Math.sin(this.t * 3) * 0.15;
    m.rotation.y = this.dir; const inner = m.userData.inner;
    inner.position.y = this.stun > 0 ? 0 : Math.abs(Math.sin(this.t * 7)) * 0.12; inner.rotation.z = this.stun > 0 ? Math.sin(this.t * 40) * 0.15 : 0;
    m.visible = this.flash <= 0 || Math.floor(this.t * 30) % 2 === 0;
  }
  contact(g, d) {
    const p = g.player;
    if (this.dead || d > 0.95 * this.mesh.scale.x || Math.abs(p.p.y - this.pos.y) > 1.2 * this.mesh.scale.x) return;
    if (p.charging > 0) { this.hit(g, 'charge'); return; }
    if (this.stun > 0) return;
    if (p.hurt(this.pos.x, this.pos.z)) g.audio.sfx('hurt');
  }
  dispose() { this.scene.remove(this.mesh); }
}

/** Boss: insegue, salta e scatena un'onda d'urto (il "Megawammer" nel primo livello). */
export class Boss extends Enemy {
  constructor(g, def, pos) {
    const base = { ...def, speed: 3.4, weak: 'both', color: def.color };
    super(g, base, pos, 2.1);
    this.boss = true; this.def = base; this.name = def.name; this.hp = def.hp; this.hpMax = def.hp;
    if (def.kind === 'cat') { this.scene.remove(this.mesh); this.mesh = buildCat({ fur: 0x3a3a46, boots: 0x222222, gloves: 0xffffff, hat: 0x222222, bass: false }); this.mesh.scale.setScalar(2.1); this.mesh.userData.inner = this.mesh.userData.body; this.mesh.userData.hover = false; this.scene.add(this.mesh); }
    this.state = 'chase'; this.timer = 3; this.vy = 0; this.waveR = 0; this.home = pos.clone();
  }
  hit(g, kind) {
    if (this.dead || this.stun > 0 || this.state === 'air' || this.state === 'windup') return false;
    this.hp--; this.flash = 0.6; this.stun = 1.4; this.state = 'chase'; this.timer = 2; g.audio.sfx('hit'); g.fx.burst(this.pos.clone().setY(this.pos.y + 1.5), 0xffffff, 12, 6);
    g.ui.setBoss(this.name, this.hp / this.hpMax);
    if (this.hp <= 0) this.die(g);
    return true;
  }
  update(dt, g) {
    if (this.dead) return;
    this.t += dt; this.stun -= dt; this.flash -= dt; this.timer -= dt;
    const pl = g.player.p, d = hd(pl, this.pos), arena = g.world.arena;
    if (this.state === 'chase') {
      if (this.stun <= 0) {
        this.dir = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
        const nx = this.pos.x + Math.sin(this.dir) * this.def.speed * dt, nz = this.pos.z + Math.cos(this.dir) * this.def.speed * dt;
        if (Math.abs(nx - arena.x) < arena.w / 2 - 1.5 && Math.abs(nz - arena.z) < arena.d / 2 - 1.5) { this.pos.x = nx; this.pos.z = nz; }
        this.contact(g, d);
        if (this.timer <= 0) { this.state = 'windup'; this.timer = 0.7; }
      }
    } else if (this.state === 'windup') {
      if (this.timer <= 0) { this.state = 'air'; this.vy = 15; this.tx = pl.x; this.tz = pl.z; }
    } else if (this.state === 'air') {
      this.vy -= 30 * dt; this.pos.y += this.vy * dt;
      this.pos.x += (this.tx - this.pos.x) * Math.min(1, dt * 3); this.pos.z += (this.tz - this.pos.z) * Math.min(1, dt * 3);
      if (this.pos.y <= arena.y && this.vy < 0) {
        this.pos.y = arena.y; this.state = 'wave'; this.waveR = 0; g.audio.sfx('slam'); g.ui.shake(0.4);
        g.fx.ring(this.pos, 0xff5a3a, 12, 0.7);
        this.waved = false;
      }
    } else if (this.state === 'wave') {
      this.waveR += dt * 17;
      const dist = hd(pl, this.pos);
      if (!this.waved && Math.abs(dist - this.waveR) < 1.0 && g.player.grounded) { this.waved = true; if (g.player.hurt(this.pos.x, this.pos.z)) g.audio.sfx('hurt'); }
      if (this.waveR > 12) { this.state = 'chase'; this.timer = 3; this.stun = Math.max(this.stun, 0.8); }
    }
    const m = this.mesh; m.position.copy(this.pos); m.rotation.y = this.dir;
    const squat = this.state === 'windup' ? 0.75 : this.state === 'air' ? 1.2 : 1;
    m.scale.set(2.1 / Math.sqrt(squat), 2.1 * squat, 2.1 / Math.sqrt(squat));
    m.visible = this.flash <= 0 || Math.floor(this.t * 30) % 2 === 0;
  }
}

/* ---------- portale d'uscita ---------- */
export class Portal {
  constructor(g, pos) { this.pos = pos.clone(); this.mesh = buildPortal(); this.mesh.position.copy(pos); this.mesh.visible = false; this.active = false; this.t = 0; g.scene.add(this.mesh); this.scene = g.scene; }
  show() { this.active = true; this.mesh.visible = true; }
  update(dt, g) {
    this.t += dt; if (!this.active) return;
    this.mesh.userData.ring.rotation.z = this.t * 1.5; this.mesh.userData.disc.material.opacity = 0.45 + Math.sin(this.t * 4) * 0.15;
    if (hd(g.player.p, this.pos) < 1.7 && Math.abs(g.player.p.y - this.pos.y) < 3) g.complete();
  }
  dispose() { this.scene.remove(this.mesh); }
}

/* ---------- popolamento del livello ---------- */
export function populate(g, def, rng) {
  const w = g.world;
  const tops = (p) => new THREE.Vector3(p.x, p.y, p.z);
  // decorazioni
  for (const p of w.platforms) for (const pr of p.props || []) { const o = buildProp(pr.kind, rng); o.position.set(pr.x, pr.y, pr.z); g.scene.add(o); g.decor.push(o); }
  // gemme: anelli sulle isole + archi sui salti
  const ringGems = (p, n, r, val = 1) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.gems.push(new Gem(g, new THREE.Vector3(p.x + Math.cos(a) * r, p.y + 0.9, p.z + Math.sin(a) * r), val)); } };
  w.platforms.forEach((p, i) => {
    if (p.role === 'start') { ringGems(p, 6, 4.5); return; }
    if (p.role === 'arena') { ringGems(p, 10, 9, 1); return; }
    if (p.role === 'branch') { ringGems(p, 6, 1.8, 5); return; }
    const r = Math.min(p.w, p.d) * 0.28; ringGems(p, 5, r, i % 4 === 0 ? 5 : 1);
  });
  for (let i = 0; i + 1 < w.path.length; i++) {
    const a = w.path[i], b = w.path[i + 1];
    for (let k = 1; k <= 3; k++) { const t = k / 4; g.gems.push(new Gem(g, new THREE.Vector3(a.x + (b.x - a.x) * t, Math.max(a.y, b.y) + 1.4 + Math.sin(t * Math.PI) * 1.0, a.z + (b.z - a.z) * t), 1)); }
  }
  // casse
  w.path.slice(1).forEach((p, i) => { if (i % 2 === 0) g.crates.push(new Crate(g, new THREE.Vector3(p.x + (rng() - 0.5) * p.w * 0.4, p.y, p.z + (rng() - 0.5) * p.d * 0.4 + 1.5))); });
  // nemici
  w.path.slice(2).forEach((p, i) => {
    if (rng() > def.enemy.density) return;
    const n = 1 + (rng() < 0.3 ? 1 : 0);
    for (let k = 0; k < n; k++) g.enemies.push(new Enemy(g, def.enemy, new THREE.Vector3(p.x + (rng() - 0.5) * p.w * 0.5, p.y, p.z + (rng() - 0.5) * p.d * 0.5)));
  });
  // trampolini: su un'isola ogni 3
  w.path.forEach((p, i) => { if (i > 0 && i % 3 === 0) g.springs.push(new Spring(g, new THREE.Vector3(p.x - p.w / 2 + 1.2, p.y, p.z - p.d / 2 + 1.2))); });
  // amici
  def.friends.forEach((f, i) => g.friends.push(new Friend(g, f, w.friendSpots[i])));
  // checkpoint
  g.checkpoints.push(new Checkpoint(g, w.checkpointSpot));
  // boss + portale
  const a = w.arena;
  g.boss = new Boss(g, def.boss, new THREE.Vector3(a.x, a.y, a.z - 3));
  g.enemies.push(g.boss);
  g.portal = new Portal(g, new THREE.Vector3(a.x, a.y, a.z + a.d / 2 - 3));
  g.gemTotal = g.gems.reduce((s, x) => s + 1, 0);
}
