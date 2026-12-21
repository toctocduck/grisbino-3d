import * as THREE from 'three';
import { buildCreature, buildFriend, buildCage, buildCrate, buildAmp, buildPortal, buildGem, buildSpring, buildCat, buildBoot, buildProp, buildThrownSlice } from './models.js';
import { cageShimmer, portalShimmer, disposeShimmer } from './shimmer.js';
import { MINIGAMES } from './minigame-core.js';
import { collectiblesForLevel } from './collectibles.js';
import { buildRelicModel } from './relic-models.js';

const hd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FART_RANGE = 3.2;
const FART_HALF_ANGLE = Math.PI * 7 / 18;
const FART_REAR_DOT = -Math.cos(FART_HALF_ANGLE);
const FART_HEIGHT = 2.2;
const SLICE_SPEED = 20;
const SLICE_GRAVITY = 12;
const SLICE_LIFE = 1.4;
const SLICE_RADIUS = 0.95;
const SLICE_HEIGHT = 1.3;

/* ---------- effetti ---------- */
export class Fx {
  constructor(scene, lowPower = false) { this.scene = scene; this.lowPower = lowPower; this.items = []; }
  burst(pos, color, n = 10, speed = 5) {
    if (this.lowPower) n = Math.max(1, Math.ceil(n * 0.5));
    const m = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), m);
      s.position.copy(pos);
      const a = Math.random() * Math.PI * 2, u = 0.4 + Math.random() * 0.8;
      this.scene.add(s);
      this.items.push({ mesh: s, v: new THREE.Vector3(Math.cos(a) * speed * u, 2 + Math.random() * speed, Math.sin(a) * speed * u), life: 0.7 });
    }
  }
  fart(pos, facing = 0) {
    const count = this.lowPower ? 4 : 7;
    const backX = -Math.sin(facing), backZ = -Math.cos(facing);
    const sideX = Math.cos(facing), sideZ = -Math.sin(facing);
    for (let i = 0; i < count; i++) {
      const size = 0.13 + (i % 3) * 0.05;
      const material = new THREE.MeshBasicMaterial({ color: i % 2 ? 0xa4b85a : 0x7f9148, transparent: true, opacity: 0.72 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), material);
      const progress = count === 1 ? 0 : i / (count - 1);
      const angle = (progress * 2 - 1) * FART_HALF_ANGLE;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const dirX = backX * cos + sideX * sin, dirZ = backZ * cos + sideZ * sin;
      const distance = 0.42 + (i % 3) * 0.12;
      mesh.position.set(
        pos.x + dirX * distance,
        pos.y + 0.35 + (i % 2) * 0.1,
        pos.z + dirZ * distance,
      );
      this.scene.add(mesh);
      const life = 0.55 + progress * 0.3;
      const travel = Math.max(0.4, FART_RANGE * (0.55 + 0.45 * progress) - distance);
      const speed = travel / life;
      this.items.push({
        fart: true, mesh, life, maxLife: life,
        v: new THREE.Vector3(dirX * speed, 0.65 + (i % 3) * 0.2, dirZ * speed),
      });
    }
  }
  ring(pos, color, maxR = 4, dur = 0.4, onDone) {
    const segments = this.lowPower ? 16 : 32;
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, segments), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos).y += 0.1; this.scene.add(m);
    this.items.push({ ring: true, mesh: m, t: 0, dur, maxR });
  }
  /**
   * Arco del colpo personale: un settore piatto nella direzione di sguardo, con
   * il colore dell'arma. A 360° diventa un anello completo.
   */
  sweep(pos, facing, weapon) {
    const range = Math.max(0.8, Number(weapon?.range) || 3);
    const half = Math.max(0.2, Math.min(Math.PI, Number(weapon?.halfAngle) || 1));
    const segments = this.lowPower ? 16 : 28;
    const inner = range * 0.42, outer = range * 0.96;
    const yaw = Number(facing) || 0;
    // RingGeometry parte dall'asse +X: mezzo giro di scarto per allinearlo a +Z.
    const geometry = half >= Math.PI
      ? new THREE.RingGeometry(inner, outer, segments)
      : new THREE.RingGeometry(inner, outer, segments, 1, yaw - Math.PI / 2 - half * 0.94, half * 1.88);
    const material = new THREE.MeshBasicMaterial({ color: weapon?.color ?? 0xffd23a, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2; mesh.position.copy(pos).y += 0.18;
    this.scene.add(mesh);
    this.items.push({ slip: true, mesh, t: 0, dur: 0.3 });
  }
  clear() {
    for (const item of this.items) {
      this.scene.remove(item.mesh); item.mesh.geometry.dispose();
      item.mesh.material.dispose();
    }
    this.items = [];
  }
  update(dt) {
    for (const it of this.items) {
      if (it.ring) { it.t += dt; const k = it.t / it.dur; it.mesh.scale.setScalar(Math.max(0.01, k * it.maxR)); it.mesh.material.opacity = 0.8 * (1 - k); if (k >= 1) it.dead = true; }
      else if (it.slip) {
        it.t += dt; const k = Math.min(1, it.t / it.dur);
        it.mesh.material.opacity = 0.85 * (1 - k); it.mesh.position.y += dt * 0.5;
        it.mesh.scale.setScalar(1 - k * 0.18);
        if (k >= 1) it.dead = true;
      }
      else if (it.fart) {
        it.life -= dt; it.mesh.position.addScaledVector(it.v, dt); it.mesh.rotation.y += dt * 4;
        const k = Math.max(0, it.life / it.maxLife);
        it.mesh.material.opacity = 0.72 * k; it.mesh.scale.setScalar(0.75 + (1 - k) * 1.1);
        if (it.life <= 0) it.dead = true;
      } else { it.life -= dt; it.v.y -= 20 * dt; it.mesh.position.addScaledVector(it.v, dt); it.mesh.scale.setScalar(Math.max(0.01, it.life / 0.7)); if (it.life <= 0) it.dead = true; }
    }
    this.items = this.items.filter((it) => {
      if (it.dead) {
        this.scene.remove(it.mesh); it.mesh.geometry.dispose();
        it.mesh.material.dispose();
      }
      return !it.dead;
    });
  }
}

/* ---------- fette di sbvrropizza ---------- */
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


/* ---------- cimeli collezionabili ---------- */
export class Relic {
  constructor(g, pos, def) {
    this.def = def; this.pos = pos.clone(); this.baseY = pos.y; this.t = Math.random() * 6; this.dead = false;
    const group = new THREE.Group();
    // Il cimelio ha il suo modello, non più la gemma uguale per tutti: plettro,
    // flauto, badile, moai. Il piedistallo e l'alone restano, così un cimelio si
    // legge da lontano come raccoglibile e non come decorazione.
    const stone = buildRelicModel(def);
    stone.position.y = 0.95; group.add(stone);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 16), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.06; group.add(halo);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.8 }));
    pin.position.y = 0.25; group.add(pin);
    this.mesh = group; this.spinner = stone; this.halo = halo;
    group.position.copy(pos); g.scene.add(group);
  }
  update(dt, g) {
    this.t += dt;
    this.spinner.rotation.y += dt * 2.1;
    this.spinner.rotation.x = Math.sin(this.t * 0.9) * 0.25;
    this.spinner.position.y = 0.95 + Math.sin(this.t * 2.4) * 0.08;
    this.halo.material.opacity = 0.35 + Math.sin(this.t * 3) * 0.14;
    const p = g.player?.p;
    if (!p) return;
    if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 1.4 && Math.abs(p.y + 0.8 - (this.pos.y + 0.95)) < 1.9) {
      this.dead = true;
      g.collectRelic?.(this);
    }
  }
  dispose(g) { g.scene.remove(this.mesh); }
}

/* ---------- stivali della zona 0 ---------- */
// Ogni lezione di Marie Antoine nasconde uno stivale. È l'unico oggetto che
// cambia il modello di Grisbino e sblocca il TURBO, quindi si raccoglie con un
// contatto secco, senza animazioni di inseguimento come le fette.
export class BootPickup {
  constructor(g, pos, order = 1) {
    this.order = order; this.pos = pos.clone(); this.baseY = pos.y; this.t = 0; this.dead = false;
    const group = new THREE.Group();
    // Lo stesso stivale che Grisbino si mette addosso, solo più grande: chi lo
    // raccoglie vede la propria scarpa appesa sopra il piedistallo.
    const boot = buildBoot({ leather: 0x8a5a2a, scale: 1.25 });
    boot.position.y = 1; group.add(boot);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 18), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.05; group.add(halo);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xd9c9a0, roughness: 0.8 }));
    pin.position.y = 0.25; group.add(pin);
    this.mesh = group; this.bootMesh = boot; this.halo = halo;
    group.position.copy(pos); g.scene.add(group);
  }
  update(dt, g) {
    this.t += dt;
    this.bootMesh.rotation.y += dt * 1.6;
    this.bootMesh.position.y = 1 + Math.sin(this.t * 2.2) * 0.1;
    this.halo.material.opacity = 0.4 + Math.sin(this.t * 3.4) * 0.14;
    const p = g.player?.p;
    if (!p) return;
    const flat = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    if (flat < 1.6 && Math.abs(p.y - this.pos.y) < 2.2) {
      this.dead = true;
      g.collectBoot?.(this);
    }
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
      g.ui.toast('Amplificatore acceso. Checkpoint salvato.'); g.audio.sfx('free'); g.fx.ring(this.pos, 0x44ff88, 3, 0.5);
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
    // Oggetto di missione: aura cangiante, così si vede da lontano che va liberato.
    this.cageShimmer = cageShimmer(); this.cageShimmer.position.copy(pos); g.scene.add(this.cageShimmer);
    this.box = { x0: pos.x - 1, x1: pos.x + 1, y0: pos.y, y1: pos.y + 2, z0: pos.z - 1, z1: pos.z + 1, solid: true };
    g.world.boxes.push(this.box);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 4), new THREE.MeshBasicMaterial({ color: 0xffe14a }));
    this.arrow.rotation.x = Math.PI; g.scene.add(this.arrow); this.scene = g.scene;
  }
  free(g) {
    if (this.freed) return; this.freed = true;
    g.world.boxes.splice(g.world.boxes.indexOf(this.box), 1); this.scene.remove(this.cage); disposeShimmer(this.cageShimmer); this.scene.remove(this.arrow);
    g.fx.burst(this.pos.clone().setY(this.pos.y + 1), 0xd9a21e, 18, 6); g.audio.sfx('free');
    g.onFriendFreed(this);
  }
  update(dt, g) {
    this.t += dt;
    this.arrow.position.set(this.pos.x, this.pos.y + 3.2 + Math.sin(this.t * 3) * 0.25, this.pos.z); this.arrow.rotation.y = this.t * 2;
    if (this.freed) { this.mesh.position.y = this.pos.y + Math.abs(Math.sin(this.t * 5)) * 0.35; this.mesh.rotation.y = Math.sin(this.t * 2) * 0.6; }
    else { this.mesh.rotation.y = Math.sin(this.t) * 0.3; }
  }
  dispose(g) { g.scene.remove(this.mesh); g.scene.remove(this.cage); disposeShimmer(this.cageShimmer); g.scene.remove(this.arrow); }
}

/* ---------- nemici ---------- */
export class Enemy {
  constructor(g, def, pos, scale = 1) {
    this.def = def; this.pos = pos.clone(); this.home = pos.clone(); this.hp = def.hp; this.boss = false;
    this.mesh = buildCreature(def.kind, def.color, scale); this.mesh.position.copy(pos); g.scene.add(this.mesh);
    this.t = Math.random() * 10; this.dir = Math.random() * Math.PI * 2; this.dead = false; this.stun = 0; this.flash = 0; this.scene = g.scene;
    this.hover = this.mesh.userData.hover;
  }
  matches(kind) { return kind === 'slice' || this.def.weak === 'both' || this.def.weak === kind; }
  hit(g, kind, power = 1) {
    if (this.dead || this.stun > 0) return false;
    if (!this.matches(kind)) { g.audio.sfx('clang'); this.stun = 0.4; g.hintOnce(kind === 'slap' ? 'Serve il TURBO degli stivali!' : 'Serve il colpo di basso!'); return false; }
    // L'affinità dell'amico raddoppia il danno (src/affinity.js): il colpo
    // resta uno, i cuori tolti no.
    this.hp -= Math.max(1, Math.floor(Number(power) || 1)); this.flash = 0.2; g.audio.sfx('hit');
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
      // Nell'arena delle ondate i muri contano anche per i mostri: girano al
      // largo invece di attraversarli. Nel resto del gioco blockedAt non esiste.
      const blocked = g.world.blockedAt?.(nx, nz, this.pos.y) === true;
      if (gy > -Infinity && !blocked && Math.abs(gy - this.pos.y) < 0.8) { this.pos.x = nx; this.pos.z = nz; }
      else this.dir += Math.PI * 0.8;
    }
    const gy = this.ground(g); if (gy > -Infinity) this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 12);
    this.animate(dt);
    this.contact(g, d);
  }
  /**
   * Giro di ricognizione: vaga piano attorno alla sua zona, segue il terreno e
   * non tocca nessuno. Serve alla ripresa aerea e alle inquadrature animate
   * durante la regia, dove un nemico fermo sembrerebbe un soprammobile.
   */
  patrol(dt, g) {
    this.t += dt; this.stun = 0; this.flash = 0;
    const spd = Math.max(0.4, Number(this.def.speed) || 1) * 0.55;
    this.dir += Math.sin(this.t * 0.6) * dt * 0.8;
    if (hd(this.pos, this.home) > 5) this.dir = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z);
    const nx = this.pos.x + Math.sin(this.dir) * spd * dt;
    const nz = this.pos.z + Math.cos(this.dir) * spd * dt;
    const gy = g.world.groundAt(nx, nz, this.pos.y + 0.7);
    if (gy > -Infinity && Math.abs(gy - this.pos.y) < 0.8) { this.pos.x = nx; this.pos.z = nz; }
    else this.dir += Math.PI * 0.8;
    const ground = this.ground(g);
    if (ground > -Infinity) this.pos.y += (ground - this.pos.y) * Math.min(1, dt * 12);
    this.animate(dt);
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

// Cono posteriore di circa 140°, colpito una sola volta per attivazione del TURBO.
export function fartAttack(g, player) {
  const forwardX = Math.sin(player.facing), forwardZ = Math.cos(player.facing);
  let hits = 0;
  for (const enemy of g.enemies) {
    if (enemy.dead) continue;
    const dx = enemy.pos.x - player.p.x, dz = enemy.pos.z - player.p.z;
    const distance = Math.hypot(dx, dz), radius = FART_RANGE * (enemy.boss ? 1.5 : 1);
    if (distance < 0.001 || distance >= radius || Math.abs(enemy.pos.y - player.p.y) >= FART_HEIGHT) continue;
    const forwardDot = (dx * forwardX + dz * forwardZ) / distance;
    if (forwardDot > FART_REAR_DOT) continue;
    if (enemy.hit(g, 'charge')) hits++;
  }
  return hits;
}

/* ---------- fette lanciate ---------- */
/**
 * La terza arma: una fetta di sbvrropizza presa dallo zaino e lanciata in avanti.
 * Ignora le debolezze dei nemici, quindi colpisce chiunque, e sparisce al primo
 * bersaglio o dopo un volo corto.
 */
export class ThrownSlice {
  constructor(g, player) {
    const dir = Number(player.facing) || 0;
    this.dir = dir; this.life = SLICE_LIFE; this.dead = false; this.t = 0;
    this.pos = player.p.clone().add(new THREE.Vector3(Math.sin(dir) * 0.7, 0.95, Math.cos(dir) * 0.7));
    this.vel = new THREE.Vector3(Math.sin(dir) * SLICE_SPEED, 2.4, Math.cos(dir) * SLICE_SPEED);
    this.mesh = buildThrownSlice(); this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = dir;
    this.scene = g.scene; this.scene.add(this.mesh);
  }
  _insideSolid(world) {
    const p = this.pos;
    return world.boxes.some((b) => b.solid && p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > b.y0 && p.y < b.y1);
  }
  update(dt, g) {
    this.t += dt; this.life -= dt;
    this.vel.y -= SLICE_GRAVITY * dt;
    this.pos.addScaledVector(this.vel, dt);
    if (this.mesh.userData.disc) this.mesh.userData.disc.rotation.y += dt * 26;
    this.mesh.position.copy(this.pos);
    if (this.life <= 0 || this.pos.y < g.world.killY || this._insideSolid(g.world)) { this.dead = true; return; }
    for (const enemy of g.enemies) {
      if (enemy.dead) continue;
      const reach = SLICE_RADIUS * (enemy.boss ? 1.8 : 1);
      if (hd(this.pos, enemy.pos) >= reach || Math.abs(enemy.pos.y + 0.8 - this.pos.y) >= SLICE_HEIGHT) continue;
      enemy.hit(g, 'slice');
      g.fx.burst(this.pos.clone(), 0xffd23a, 6, 4);
      this.dead = true; return;
    }
  }
  dispose(g) { (g?.scene || this.scene).remove(this.mesh); }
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
  constructor(g, pos) {
    this.pos = pos.clone(); this.mesh = buildPortal(); this.mesh.position.copy(pos);
    this.shimmer = portalShimmer(); this.mesh.add(this.shimmer);
    this.active = false; this.t = 0; this.hintCd = 0; g.scene.add(this.mesh); this.scene = g.scene;
  }
  show() { this.active = true; this.mesh.visible = true; }
  update(dt, g) {
    this.t += dt; this.hintCd -= dt;
    this.mesh.userData.ring.rotation.z = this.t * (this.active ? 1.5 : 0.35);
    this.mesh.userData.disc.material.opacity = this.active ? 0.45 + Math.sin(this.t * 4) * 0.15 : 0.1;
    if (hd(g.player.p, this.pos) > 2.2 || Math.abs(g.player.p.y - this.pos.y) > 3) return;
    if (this.active) g.complete();
    else if (this.hintCd <= 0) { g.ui.toast(g.portalStatusText(), 3200); this.hintCd = 4; }
  }
  dispose() { disposeShimmer(this.shimmer); this.scene.remove(this.mesh); }
}

/* ---------- porta opzionale per i minigiochi ---------- */
export class BonusDoor {
  constructor(g, def, pos) {
    const won = Boolean(g.progress.minigames[def.id]?.won);
    this.def = def; this.pos = pos.clone();
    this.mesh = buildPortal({
      ringColor: won ? 0xfff0a0 : 0xffd23a,
      discColor: won ? 0xfff7d6 : 0xffe14a,
      baseColor: 0x6a4a12,
    });
    this.mesh.position.copy(pos); this.mesh.scale.setScalar(0.72);
    this.t = 0; this.cooldown = 1; this.hintCd = 0; g.scene.add(this.mesh); this.scene = g.scene;
  }
  update(dt, g) {
    this.t += dt; this.cooldown -= dt; this.hintCd -= dt;
    this.mesh.userData.ring.rotation.z = this.t * 0.8;
    this.mesh.userData.disc.material.opacity = 0.28 + Math.sin(this.t * 3) * 0.1;
    if (hd(g.player.p, this.pos) > 2.4 || Math.abs(g.player.p.y - this.pos.y) > 3) return;
    if (this.cooldown <= 0 && g.input.hit('KeyE', 'KeyF', 'Mouse0')) {
      g.input.consume('KeyE', 'KeyF', 'Mouse0');
      this.cooldown = 2;
      g.startMinigame(this.def, 'play');
    } else if (this.hintCd <= 0) {
      const action = g.touchDevice ? 'tocca B' : 'premi E, clicca o usa B sul controller';
      g.ui.toast(`${MINIGAMES[this.def.type].name} T${this.def.tier}: ${action} per entrare.`, 3000);
      this.hintCd = 4;
    }
  }
  dispose() { this.scene.remove(this.mesh); }
}

/* ---------- popolamento del livello ---------- */
export function populate(g, def, rng) {
  const w = g.world;
  const rules = def.rules || {};
  const attach = (entity, platform) => { entity.platform = platform; return entity; };
  const platformAt = (pos) => w.platforms.find((p) => Math.abs(pos.y - p.y) < 0.25 && Math.abs(pos.x - p.x) <= p.w / 2 + 0.5 && Math.abs(pos.z - p.z) <= p.d / 2 + 0.5);

  for (const p of w.platforms) {
    for (const pr of p.props || []) {
      const object = buildProp(pr.kind, rng, pr.scale);
      object.position.set(pr.x, pr.y, pr.z);
      object.userData.platform = p;
      if (pr.landmark) object.userData.landmark = pr.kind;
      // La rotazione la decide il mondo (quarti di giro per gli edifici), così
      // il collider e il modello restano d'accordo.
      if (typeof pr.rot === 'number') object.rotation.y = pr.rot * Math.PI / 2;
      else if (typeof pr.angle === 'number') object.rotation.y = pr.angle;
      if (pr.solid) object.userData.collider = true;
      g.scene.add(object); g.decor.push(object);
    }
  }

  // Nessuna entità raccoglibile deve nascere dentro un edificio: se il prop la
  // copre si sposta verso la faccia libera più vicina, altrimenti si rinuncia.
  const clearSpot = (pos, platform, radius) => {
    if (!platform || !w.clearOfProps) return pos;
    const spot = w.clearOfProps(pos, platform, radius);
    return spot ? new THREE.Vector3(spot.x, pos.y, spot.z) : null;
  };

  const ringGems = (p, n, r, val = 1) => {
    if (p.crumble) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const pos = clearSpot(new THREE.Vector3(p.x + Math.cos(a) * r, p.y + 0.9, p.z + Math.sin(a) * r), p, 0.45);
      if (!pos) continue;
      g.gems.push(attach(new Gem(g, pos, val), p));
    }
  };
  w.platforms.forEach((p, i) => {
    if (p.role === 'start') { ringGems(p, 6, 4.5); return; }
    if (p.role === 'arena') { ringGems(p, 10, 9, 1); return; }
    if (p.role === 'branch') { ringGems(p, 6, 1.8, 5); return; }
    const r = Math.min(p.w, p.d) * 0.28;
    ringGems(p, 5, r, i % 4 === 0 ? 5 : 1);
  });
  for (let i = 0; i + 1 < w.path.length; i++) {
    const a = w.path[i], b = w.path[i + 1];
    for (let k = 1; k <= 3; k++) {
      const t = k / 4;
      g.gems.push(new Gem(g, new THREE.Vector3(a.x + (b.x - a.x) * t, Math.max(a.y, b.y) + 1.4 + Math.sin(t * Math.PI), a.z + (b.z - a.z) * t), 1));
    }
  }

  w.path.slice(1).forEach((p, i) => {
    if (p.crumble || i % 2 !== 0) return;
    const pos = clearSpot(new THREE.Vector3(p.x + (rng() - 0.5) * p.w * 0.4, p.y, p.z + (rng() - 0.5) * p.d * 0.4 + 1.5), p, 0.7);
    if (!pos) return;
    g.crates.push(attach(new Crate(g, pos), p));
  });

  let enemySerial = 0;
  w.path.slice(2).forEach((p) => {
    if (rules.noEnemies || p.crumble || rng() > def.enemy.density) return;
    const n = 1 + (rng() < 0.3 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const enemyDef = { ...def.enemy };
      if (rules.alternateWeak) enemyDef.weak = enemySerial++ % 2 === 0 ? 'slap' : 'charge';
      const pos = clearSpot(new THREE.Vector3(p.x + (rng() - 0.5) * p.w * 0.5, p.y, p.z + (rng() - 0.5) * p.d * 0.5), p, 0.6);
      if (!pos) continue;
      g.enemies.push(attach(new Enemy(g, enemyDef, pos), p));
    }
  });

  for (const spot of w.springSpots || []) {
    g.springs.push(attach(new Spring(g, new THREE.Vector3(spot.x, spot.y, spot.z)), spot.platform));
  }

  def.friends.forEach((friend, i) => {
    const pos = w.friendSpots[i];
    const entity = new Friend(g, friend, pos);
    g.friends.push(attach(entity, platformAt(pos)));
  });
  // Cimeli: tre per tappa (quattro nell'Archivio), sparsi sulle isole del sentiero.
  const relicDefs = collectiblesForLevel(def);
  if (!g.relics) g.relics = [];
  if (relicDefs.length) {
    const spots = w.path.filter((p) => !p.crumble && p.role !== 'start');
    relicDefs.forEach((relicDef, i) => {
      const spot = spots[Math.floor(((i + 0.5) / relicDefs.length) * spots.length)] || w.path[w.path.length - 1];
      if (!spot) return;
      const angle = (i / relicDefs.length) * Math.PI * 2 + 0.7;
      const radius = Math.min(spot.w, spot.d) * 0.26;
      const pos = clearSpot(new THREE.Vector3(spot.x + Math.cos(angle) * radius, spot.y, spot.z + Math.sin(angle) * radius), spot, 0.55) || new THREE.Vector3(spot.x, spot.y, spot.z);
      g.relics.push(attach(new Relic(g, pos, relicDef), spot));
    });
  }
  g.relicTotal = relicDefs.length;
  const checkpoint = new Checkpoint(g, w.checkpointSpot);
  g.checkpoints.push(attach(checkpoint, platformAt(w.checkpointSpot)));

  const arena = w.arena;
  g.bosses = [];
  if (!rules.skipBoss) {
    const count = Math.max(1, Math.floor(rules.bossCount || 1));
    for (let i = 0; i < count; i++) {
      const angle = count === 1 ? Math.PI : (i / count) * Math.PI * 2;
      const radius = count === 1 ? 3 : 5;
      const bossDef = { ...def.boss, name: count > 1 ? `${def.boss.name} ${i + 1}/${count}` : def.boss.name };
      const pos = new THREE.Vector3(arena.x + Math.sin(angle) * radius, arena.y, arena.z + Math.cos(angle) * radius);
      const boss = new Boss(g, bossDef, pos);
      g.bosses.push(boss); g.enemies.push(boss);
    }
  }
  g.boss = g.bosses[0] || null;
  g.portal = new Portal(g, new THREE.Vector3(arena.x, arena.y, arena.z + arena.d / 2 - 3));

  if (def.minigame && w.doorSpot) {
    const pos = new THREE.Vector3(w.doorSpot.x, w.doorSpot.y, w.doorSpot.z);
    g.doors.push(attach(new BonusDoor(g, def.minigame, pos), w.doorSpot.platform));
  }
  g.gemTotal = g.gems.reduce((sum, gem) => sum + gem.value, 0);
}
