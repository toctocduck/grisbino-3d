import * as THREE from 'three';
import { buildCreature, buildBossModel, buildFriend, buildCage, buildCrate, buildAmp, buildPortal, buildGem, buildSpring, buildBoot, buildProp, buildWeaponProp } from './models.js';
import { bossKit } from './boss-attacks.js';
import { cageShimmer, portalShimmer, disposeShimmer } from './shimmer.js';
import { MINIGAMES } from './minigame-core.js';
import { collectiblesForLevel } from './collectibles.js';
import { buildRelicModel } from './relic-models.js';
import { shotFor, normalizeShot } from './projectiles.js';
import { tuneFor } from './difficulty.js';

const hd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FART_RANGE = 3.2;
const FART_HALF_ANGLE = Math.PI * 7 / 18;
const FART_REAR_DOT = -Math.cos(FART_HALF_ANGLE);
const FART_HEIGHT = 2.2;
// Da dove un nemico si accorge del giocatore: la difficoltà dell'AI allarga o
// stringe questo raggio (src/difficulty.js).
const ENEMY_SIGHT = 9;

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

/* ---------- fette di sbobbapizza ---------- */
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
    for (let i = 0; i < n; i++) g.gems.push(new Gem(g, this.pos.clone().setY(this.pos.y + 0.8), 1, true));
  }
  dispose(g) { g.scene.remove(this.mesh); }
}

/* ---------- amplificatore = checkpoint ---------- */
export class Checkpoint {
  constructor(g, pos) { this.pos = pos.clone(); this.active = false; this.mesh = buildAmp(false); this.mesh.position.copy(pos); g.scene.add(this.mesh); this.scene = g.scene; }
  update(dt, g) {
    if (this.active) return;
    if (hd(g.player.p, this.pos) < 1.8 && Math.abs(g.player.p.y - this.pos.y) < 2) {
      this.active = true; g.player.spawn.copy(this.pos).add(new THREE.Vector3(0, 0.1, 1.5)); g.player.heal();
      this.scene.remove(this.mesh); this.mesh = buildAmp(true); this.mesh.position.copy(this.pos); this.scene.add(this.mesh);
      // L'amplificatore salva il punto e ricarica i colpi: è il posto dove si
      // riparte, quindi è anche il posto dove si torna con le munizioni piene.
      // La musica non si tocca: il brano del livello tiene il tempo scritto.
      g.refillAmmo?.();
      g.ui.toast('Amplificatore acceso. Checkpoint salvato. Colpi ricaricati.');
      g.audio.sfx('free'); g.fx.ring(this.pos, 0x44ff88, 3, 0.5);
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
  matches(kind) { return kind === 'shot' || this.def.weak === 'both' || this.def.weak === kind; }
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
    // Chi conta le uccisioni per modalità (le ondate) lo viene a sapere qui,
    // dove il nemico muore davvero: il conto non dipende più da chi se ne
    // accorge e in quale punto del fotogramma.
    g.onEnemyKilled?.(this);
    // Le fette sono punteggio, non munizioni: valgono poco e valgono uguale.
    // Prima un boss lasciava 180 fette contro obiettivi da 35-55, cioè tre
    // obiettivi in un colpo solo, e il contatore perdeva ogni significato.
    // Nella corsa del giorno le gemme non si contano: il nemico non ne lascia.
    const n = g.noGemDrops === true ? 0 : this.boss ? 12 : 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) g.gems.push(new Gem(g, this.pos.clone().setY(this.pos.y + 0.8), this.boss ? 5 : 1, true));
    // Un nemico abbattuto ricarica di un colpo chi lo ha abbattuto.
    g.gainAmmo?.(1);
    if (this.boss) g.onBossDefeated();
  }
  ground(g) { return g.world.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.7); }
  update(dt, g) {
    this.t += dt; this.stun -= dt; this.flash -= dt;
    const pl = g.player.p, d = hd(pl, this.pos);
    // Robot spento, o ricaricato ma ancora fermo dov'era: non è un bersaglio,
    // quindi il nemico torna a gironzolare invece di accanirsi su di lui.
    const hidden = g.player.untargetable === true;
    // Il profilo dell'AI si legge dallo stato della partita: chi gioca non deve
    // scegliere niente qui, e ogni nemico in scena segue la stessa taratura.
    const tune = tuneFor(g);
    if (this.stun <= 0) {
      let spd = this.def.speed * tune.speed;
      // Nell'arena (`hunt`) il nemico cerca il giocatore in tutta la mappa; nel
      // resto del gioco si accorge di lui solo da vicino e per il resto gira
      // intorno a dove è stato piantato.
      const sees = this.def.hunt === true ? true : d < ENEMY_SIGHT * tune.sight;
      if (sees && !hidden && Math.abs(pl.y - this.pos.y) < 2.4) { this.dir = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z); spd *= 1.25 * tune.chase; }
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
    if (!hidden) this.contact(g, d);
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
    if (this.dead || p.untargetable === true) return;
    if (d > 0.95 * this.mesh.scale.x || Math.abs(p.p.y - this.pos.y) > 1.2 * this.mesh.scale.x) return;
    if (p.charging > 0) { this.hit(g, 'charge'); return; }
    if (this.stun > 0) return;
    // Boss amichevole: tocca, ma la salute non scende. Il tocco si segnala a chi
    // ascolta (la lezione di prova) e resta visibile come un colpo normale.
    if (this.harmless === true) { this.harmlessHit?.(g); return; }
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

/* ---------- colpi a distanza ---------- */
/**
 * Quanto dura la sfumatura di un colpo speso. Non è il tempo in cui il colpo
 * resta a terra: è il tempo in cui la mesh si dissolve, e il tetto dice che
 * comunque non si vede mai per più di due secondi dopo aver finito di volare.
 */
export const SHOT_FADE = 0.35;

/** Tetto dichiarato: oltre questo, un colpo spento non resta in scena. */
export const SHOT_FADE_MAX = 2;

/**
 * Copia i materiali della mesh prima di toccarne l'opacità. `mat()` in
 * src/models.js tiene una cache per colore e opzioni, quindi i modelli
 * condividono le stesse istanze: abbassare l'opacità su quelle originali
 * spegnerebbe anche i personaggi e gli altri oggetti dello stesso colore.
 */
function fadeMaterials(mesh) {
  const materials = [];
  mesh.traverse((node) => {
    if (!node.material) return;
    const copies = (Array.isArray(node.material) ? node.material : [node.material]).map((material) => {
      // `clone` è il metodo vero di three; la copia per assegnazione serve solo
      // al three finto dei test, che i materiali non li sa clonare.
      const copy = typeof material.clone === 'function' ? material.clone() : { ...material };
      copy.userData = copy.userData || {};
      copy.transparent = true;
      copy.userData.baseOpacity = material.opacity;
      materials.push(copy);
      return copy;
    });
    node.material = Array.isArray(node.material) ? copies : copies[0];
  });
  return materials;
}

/**
 * Ripulisce una lista di entità dopo l'update: chi è morto esce e libera la
 * mesh, chi sta sfumando resta ancora un istante per dissolversi. Senza questa
 * distinzione la sfumatura dei colpi non si vedrebbe mai.
 */
export function sweepDead(entities, g) {
  return entities.filter((entity) => {
    if (entity.dead && !entity.fading) entity.dispose?.(g);
    return !entity.dead || Boolean(entity.fading);
  });
}

/**
 * Il colpo personale di chi è in campo (src/projectiles.js). Consuma munizioni,
 * non punteggio, e colpisce qualunque nemico: nessuna debolezza lo ferma. I
 * comportamenti cambiano la traiettoria: dritto, a parabola, a campanile,
 * perforante, e la chiazza che colpisce dove atterra.
 *
 * Quando ha finito — atterra, prende un muro, si esaurisce — il colpo non
 * rimane a terra e non sparisce di colpo: resta fermo sul posto e si dissolve
 * in `SHOT_FADE` secondi. Subito dopo il colpo non fa più danni (`dead`),
 * quindi la sfumatura è solo un fatto visivo e non allunga la finestra utile.
 */
export class Shot {
  constructor(g, player, spec = null) {
    const shot = normalizeShot(spec || shotFor(player.avatar));
    const dir = Number(player.facing) || 0;
    this.spec = shot; this.dir = dir;
    this.life = shot.life; this.dead = false; this.t = 0; this.spin = 0;
    // Fase di spegnimento: `dead` vale subito, `fading` dice che la mesh è
    // ancora in scena solo per dissolversi.
    this.fading = false; this.fadeT = 0; this.fadeMats = [];
    // Ogni nemico preso una volta sola: serve al colpo perforante.
    this.hits = new Set();
    this.pos = player.p.clone().add(new THREE.Vector3(Math.sin(dir) * 0.7, 0.95, Math.cos(dir) * 0.7));
    this.vel = new THREE.Vector3(Math.sin(dir) * shot.speed, shot.lift, Math.cos(dir) * shot.speed);
    this.mesh = buildWeaponProp(shot.prop, shot.color);
    this.mesh.scale.setScalar(shot.scale);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = dir;
    this.scene = g.scene; this.scene.add(this.mesh);
  }
  _insideSolid(world) {
    const p = this.pos;
    return world.boxes.some((b) => b.solid && p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > b.y0 && p.y < b.y1);
  }
  /**
   * Il colpo ha finito di volare. Da qui non tocca più niente: si ferma dove
   * si trova e comincia a dissolversi, così non resta a terra come un sasso e
   * non sparisce nemmeno di colpo.
   */
  _spend() {
    if (this.dead) return;
    this.dead = true; this.fading = true; this.fadeT = 0;
    this.vel.set(0, 0, 0);
    this.fadeMats = fadeMaterials(this.mesh);
  }
  /** Un passo di dissolvenza; a fine corsa `fading` scende e la mesh va via. */
  _fade(dt) {
    this.fadeT += dt;
    const span = Math.max(0.05, Math.min(SHOT_FADE, SHOT_FADE_MAX));
    const k = Math.min(1, this.fadeT / span);
    for (const material of this.fadeMats) {
      material.opacity = (material.userData.baseOpacity ?? 1) * (1 - k);
    }
    if (k >= 1 || this.fadeT >= SHOT_FADE_MAX) this.fading = false;
  }
  /** Il colpo tocca un nemico; il perforante ne prende più di uno. */
  _hit(g, enemy) {
    this.hits.add(enemy);
    enemy.hit(g, 'shot', this.spec.damage);
    g.fx.burst(this.pos.clone(), this.spec.color, 6, 4);
    // Il perforante e l'onda non si fermano al primo che prendono.
    if (this.spec.behavior === 'pierce' || this.spec.behavior === 'wave') return false;
    this._spend();
    return true;
  }
  /**
   * A terra. Il colpo normale si spegne, la chiazza no: colpisce chi sta intorno
   * al punto d'arrivo, così la padella e l'olio del camioncino servono a
   * chiudere un gruppo invece di colpire il primo che passa.
   */
  _land(g) {
    this._spend();
    // Il colpo si posa appena sopra il suolo, invece di affondarci: la mesh
    // resta visibile mentre sfuma.
    this.pos.y = Math.max(this.pos.y, (g.world.groundAt?.(this.pos.x, this.pos.z, this.pos.y + 0.3) ?? this.pos.y) + 0.08);
    this.mesh.position.copy(this.pos);
    if (this.spec.behavior !== 'splash') return;
    const ground = this.pos.y;
    g.fx.ring(this.pos.clone().setY(ground + 0.1), this.spec.color, this.spec.radius * 2.4, 0.34);
    g.fx.burst(this.pos.clone().setY(ground + 0.15), this.spec.color, 8, 5);
    for (const enemy of g.enemies) {
      if (enemy.dead || this.hits.has(enemy)) continue;
      if (hd(this.pos, enemy.pos) > this.spec.radius * 2.4) continue;
      if (Math.abs(enemy.pos.y - ground) > 1.8) continue;
      this._hit(g, enemy);
    }
  }
  /**
   * L'onda sonora: un fronte che avanza, si allarga e prende chi ha davanti
   * una volta sola. Non cade e non si ferma sui nemici, si spegne sul muro o
   * a fine corsa, e da lì sfuma come gli altri colpi.
   */
  _wave(dt, g) {
    this.pos.addScaledVector(this.vel, dt);
    this.mesh.position.copy(this.pos);
    const k = Math.min(1, this.t / Math.max(0.05, this.spec.life));
    this.spread = 0.5 + (Math.max(0.5, this.spec.radius) - 0.5) * k;
    this.mesh.scale.set(this.spread, this.spread, this.spread);
    if (this.life <= 0) { this._spend(); return; }
    if (this._insideSolid(g.world)) { this._spend(); return; }
    const forwardX = Math.sin(this.dir), forwardZ = Math.cos(this.dir);
    for (const enemy of g.enemies) {
      if (enemy.dead || this.hits.has(enemy)) continue;
      const dx = enemy.pos.x - this.pos.x, dz = enemy.pos.z - this.pos.z;
      const flat = Math.hypot(dx, dz);
      if (flat > this.spread) continue;
      if (Math.abs(enemy.pos.y + 0.8 - this.pos.y) > this.spec.height) continue;
      // Direzionata: chi sta alle spalle del canto non la sente.
      if (flat > 0.001 && (dx * forwardX + dz * forwardZ) / flat < 0.35) continue;
      this._hit(g, enemy);
    }
  }
  update(dt, g) {
    // Spento: resta in scena solo per la dissolvenza, fermo dov'è.
    if (this.dead) { if (this.fading) this._fade(dt); return; }
    this.t += dt; this.life -= dt;
    if (this.spec.behavior === 'wave') { this._wave(dt, g); return; }
    if (this.spec.gravity > 0) this.vel.y -= this.spec.gravity * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.spin += dt * 14;
    this.mesh.rotation.z = this.spin;
    this.mesh.position.copy(this.pos);
    const ground = g.world.groundAt?.(this.pos.x, this.pos.z, this.pos.y + 0.3) ?? -Infinity;
    if (this.pos.y <= ground + 0.2) { this._land(g); return; }
    if (this.life <= 0 || this.pos.y < g.world.killY || this._insideSolid(g.world)) { this._spend(); return; }
    // La chiazza non colpisce in volo: il suo senso è l'area dove arriva, non
    // un proiettile grosso che prende il primo che trova per strada.
    if (this.spec.behavior === 'splash') return;
    for (const enemy of g.enemies) {
      if (enemy.dead || this.hits.has(enemy)) continue;
      const reach = this.spec.radius * (enemy.boss ? 1.8 : 1);
      if (hd(this.pos, enemy.pos) >= reach || Math.abs(enemy.pos.y + 0.8 - this.pos.y) >= this.spec.height) continue;
      if (this._hit(g, enemy)) return;
    }
  }
  dispose(g) {
    (g?.scene || this.scene).remove(this.mesh);
    // I materiali della dissolvenza sono copie fatte per questo colpo: senza
    // dispose resterebbero in memoria fino alla chiusura della scheda.
    for (const material of this.fadeMats) material.dispose?.();
    this.fadeMats = [];
  }
}

/* ---------- boss ---------- */
// Ogni boss ha il repertorio del suo tipo (src/boss-attacks.js): la guardia il
// manganello, il coccodrillo carica e salta, il barbalbero fa uscire radici dal
// terreno. La macchina a stati è una sola e vale per tutti: posa, colpo,
// recupero. Cambia solo la tabella, non il codice.
//
//   chase    inseguimento e contatto, come prima
//   windup   posa di avvertimento: l'arma si alza, il colpo è annunciato
//   act      il colpo vero e proprio (arco, scatto, onda, proiettili, pericoli)
//   air      salto in corso, non lo si può colpire
//   recover  respiro dopo il colpo, finestra buona per attaccare
//
// Le regole di Kirby e Wario Land che contano qui: ogni colpo si vede arrivare,
// ogni colpo si può schivare con un salto o con la distanza, e il boss alterna
// sempre lo stesso giro di mosse, così il giocatore impara il ritmo.
const BOSS_FIRST_DELAY = 2.2;
const BOSS_REST = 1.4;
const BOSS_HOVER_HEIGHT = 1.3;
// Un attacco di boss pesa più di un urto di un nemico normale: due punti di
// salute invece di uno. Il corpo del boss che ti viene addosso resta a uno,
// così l'errore di passaggio non costa quanto un colpo annunciato.
export const BOSS_HIT_POWER = 2;
// Distanza di ingaggio: più lontano avanza, più vicino arretra, alla distanza
// giusta gira intorno. Serve a non avere un boss che sta fermo a due passi.
const BOSS_PREFERRED_RANGE = 3;
const BOSS_STRAFE = 0.55;

/** Vero se il punto sta nell'arco frontale del boss. */
export function withinArc(origin, facing, range, arc, point, height = 2.2) {
  const dx = point.x - origin.x, dz = point.z - origin.z;
  const flat = Math.hypot(dx, dz);
  if (flat > range) return false;
  if (Math.abs(point.y - origin.y) > height) return false;
  if (flat < 0.001) return true;
  const dot = (dx * Math.sin(facing) + dz * Math.cos(facing)) / flat;
  return dot >= Math.cos(arc);
}

export class Boss extends Enemy {
  constructor(g, def, pos) {
    const base = { ...def, speed: 3.4, weak: 'both', color: def.color };
    super(g, base, pos, 2.1);
    this.boss = true; this.def = base; this.name = def.name; this.hp = def.hp; this.hpMax = def.hp;
    // Boss amichevole e boss di prova: `harmless` non toglie salute al giocatore,
    // `invincible` non perde salute e non resta stordito. La lezione 5 usa tutti
    // e due, così Marie Antoine arriva a fine lezione facendo il suo numero.
    this.harmless = def.harmless === true;
    this.invincible = def.invincible === true;
    // Il modello arriva da models.js: `Boss` e la raccolta amici montano lo
    // stesso oggetto, non due copie che si somigliano. Il gatto coi guanti e
    // l'arma in mano sono dentro quel costruttore.
    this.scene.remove(this.mesh);
    this.mesh = buildBossModel(base);
    this.mesh.position.copy(this.pos);
    this.hover = false;
    this.scene.add(this.mesh);
    this.kit = bossKit(def.kind);
    this.turn = 0; this.attack = null; this.mode = 'chase'; this.hitDone = false; this.waveR = 0;
    this.state = 'chase'; this.timer = BOSS_FIRST_DELAY; this.vy = 0; this.home = pos.clone();
    // Verso e tempo del giro intorno al giocatore: si inverte da solo, così il
    // boss non finisce mai in un angolo a spingere contro il muro.
    this.strafeDir = 1; this.strafeT = 1.2;
    // Arma in mano: si vede anche da fermo, quindi il tipo si riconosce prima
    // che attacchi. Durante la posa si alza, durante il colpo cala. Il prop
    // esce dal modello, così la scheda della raccolta mostra la stessa arma.
    this.weaponProp = this.mesh.userData.weaponProp || null;
    this.weaponPose = 0;
  }
  hit(g, kind, power = 1) {
    // Boss di prova: il colpo si vede e si sente, ma la salute non scende e non
    // resta stordito. Torna comunque `true`, perché per il gioco è un colpo
    // andato a segno: è la prova del Colpo di basso che conta.
    if (this.invincible) {
      if (this.dead) return false;
      this.flash = 0.35;
      g.audio?.sfx?.('clang');
      g.fx?.burst?.(this.pos.clone().setY(this.pos.y + 1.5), 0xffe08a, 10, 5);
      return true;
    }
    // Invulnerabile solo mentre è in aria o mentre sta caricando il colpo: la
    // posa è un avviso, non una difesa gratuita, quindi dura poco.
    if (this.dead || this.stun > 0 || this.state === 'air' || this.state === 'windup') return false;
    // L'affinità vale anche qui: `power` arriva da weaponStrike come per i nemici
    // normali, quindi un amico con il doppio danno toglie due punti, non uno.
    this.hp -= Math.max(1, Math.floor(Number(power) || 1)); this.flash = 0.6; this.stun = 1.4; this.state = 'chase'; this.timer = BOSS_REST * tuneFor(g).bossRest;
    this.attack = null; this.hitDone = false; this.weaponPose = 0;
    g.audio.sfx('hit'); g.fx.burst(this.pos.clone().setY(this.pos.y + 1.5), 0xffffff, 12, 6);
    g.ui.setBoss(this.name, this.hp / this.hpMax);
    if (this.hp <= 0) this.die(g);
    return true;
  }
  /**
   * Il colpo che arriva al giocatore passa di qui. Un boss `harmless` non toglie
   * salute: segnala il colpo a chi ascolta e torna `false`, così chi chiama non
   * suona anche il verso del dolore.
   */
  tryHurt(g, x = this.pos.x, z = this.pos.z, power = BOSS_HIT_POWER) {
    if (this.harmless) { this.harmlessHit(g); return false; }
    return g.player.hurt(x, z, power);
  }
  /** Il tocco di un boss amichevole: si vede, si sente, non fa male. */
  harmlessHit(g) {
    g.onHarmlessHit?.(this);
    g.audio?.sfx?.('clang');
    g.fx?.burst?.(this.pos.clone().setY(this.pos.y + 1.2), 0xffe08a, 6, 3);
  }
  /** Passa alla mossa successiva del repertorio, sempre nello stesso ordine. */
  startAttack(g) {
    const roster = this.kit.attacks;
    this.attack = roster[this.turn % roster.length];
    this.turn += 1;
    // La posa è l'avviso: nella difficoltà facile dura di più, in quella dura
    // di meno, così cambiare difficoltà cambia il tempo per schivare.
    this.state = 'windup'; this.timer = this.attack.windup * tuneFor(g).windup; this.hitDone = false;
    g.audio?.sfx?.(this.attack.telegraphSfx);
    g.fx?.burst?.(this.pos.clone().setY(this.pos.y + 1.7), this.attack.color, 3, 2);
    g.ui?.setBoss?.(`${this.name} · ${this.attack.name}`, this.hp / this.hpMax);
  }
  /** Il colpo parte: qui nasce tutto quello che il giocatore deve schivare. */
  beginAttack(g, pl) {
    const attack = this.attack;
    this.mode = attack.type; this.hitDone = false;
    if (attack.type === 'jump') {
      this.state = 'air'; this.vy = attack.height; this.tx = pl.x; this.tz = pl.z;
      g.audio?.sfx?.('jump');
      return;
    }
    this.state = 'act'; this.timer = attack.active;
    if (attack.type === 'swing') {
      g.fx?.sweep?.(this.pos, this.dir, { range: attack.range, halfAngle: attack.arc, color: attack.color });
      g.audio?.sfx?.(attack.sfx);
    } else if (attack.type === 'dash') {
      g.audio?.sfx?.('charge');
    } else if (attack.type === 'ring') {
      this.waveR = 0;
      g.audio?.sfx?.(attack.sfx); g.ui?.shake?.(0.3);
      g.fx?.ring?.(this.pos, attack.color, attack.range, 0.6);
    } else if (attack.type === 'volley') {
      const base = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
      for (let i = 0; i < attack.count; i++) {
        const offset = attack.count === 1 ? 0 : (i / (attack.count - 1) - 0.5) * 2 * attack.spread;
        this.shoot(g, base + offset, attack, { arc: false });
      }
      g.audio?.sfx?.(attack.sfx);
    } else if (attack.type === 'lob') {
      this.shoot(g, Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z), attack, { arc: true });
      g.audio?.sfx?.(attack.sfx);
    } else if (attack.type === 'burst') {
      for (let i = 0; i < attack.count; i++) {
        this.shoot(g, (i / attack.count) * Math.PI * 2 + this.t * 0.3, attack, { arc: false });
      }
      g.audio?.sfx?.(attack.sfx);
    } else if (attack.type === 'ground') {
      const spots = [];
      spots.push(pl.clone());
      for (let i = 1; i < attack.count; i++) {
        const angle = (i / attack.count) * Math.PI * 2;
        spots.push(new THREE.Vector3(pl.x + Math.cos(angle) * 2.6, pl.y, pl.z + Math.sin(angle) * 2.6));
      }
      for (const spot of spots) this.hazard(g, spot, attack);
      g.audio?.sfx?.(attack.sfx);
    }
  }
  shoot(g, angle, attack, { arc = false } = {}) {
    if (!g.shots) g.shots = [];
    const from = this.pos.clone().setY(this.pos.y + BOSS_HOVER_HEIGHT);
    const dir = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    g.shots.push(new BossShot(g, {
      kind: 'shot', pos: from, dir,
      speed: attack.speed, gravity: arc ? attack.gravity : 0,
      lift: arc ? attack.lift : 0, radius: attack.radius, color: attack.color,
      prop: attack.prop, life: arc ? 4 : 2.6,
      harmless: this.harmless, owner: this,
    }));
  }
  hazard(g, spot, attack) {
    if (!g.shots) g.shots = [];
    const ground = g.world.groundAt(spot.x, spot.z, spot.y + 2);
    const y = ground > -Infinity ? ground : spot.y;
    g.shots.push(new BossShot(g, {
      kind: 'ground', pos: new THREE.Vector3(spot.x, y, spot.z),
      radius: attack.radius, color: attack.color, telegraph: attack.telegraph, life: attack.telegraph + 0.5,
      harmless: this.harmless, owner: this,
    }));
  }
  /** Spostamento con il muro dell'arena: nessun boss esce dal ring. */
  moveTo(g, nx, nz) {
    const arena = g.world.arena;
    if (Math.abs(nx - arena.x) < arena.w / 2 - 1.5) this.pos.x = nx;
    if (Math.abs(nz - arena.z) < arena.d / 2 - 1.5) this.pos.z = nz;
  }
  update(dt, g) {
    if (this.dead) return;
    this.t += dt; this.stun -= dt; this.flash -= dt; this.timer -= dt;
    const tune = tuneFor(g);
    const pl = g.player.p, d = hd(pl, this.pos), arena = g.world.arena;
    // Robot spento, o ricaricato ma ancora fermo dov'era: il boss non lo vede.
    // Si ferma, annulla la posa del colpo e aspetta che il bersaglio si muova.
    const hidden = g.player.untargetable === true;
    if (hidden && this.state === 'windup') {
      this.state = 'chase'; this.timer = BOSS_REST; this.attack = null;
      this.mode = 'chase'; this.weaponPose = 0; this.hitDone = false;
    }
    if (this.state === 'chase') {
      // Fermo in attesa: il riposo non scade, così al ritorno del bersaglio il
      // boss non parte con il colpo già caricato.
      if (hidden) this.timer = Math.max(this.timer, BOSS_REST * tune.bossRest);
      if (this.stun <= 0 && !hidden) {
        this.dir = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
        // Inseguimento con distanza di ingaggio: avanza, arretra o gira intorno.
        // Prima andava sempre dritto addosso al giocatore, quindi da vicino
        // restava incollato e sembrava fermo.
        let push = 0;
        if (d > BOSS_PREFERRED_RANGE + 1) push = 1;
        else if (d < BOSS_PREFERRED_RANGE - 1) push = -0.7;
        this.strafeT -= dt;
        if (this.strafeT <= 0) { this.strafeT = 1.5 + (this.t % 1.3); this.strafeDir = -this.strafeDir; }
        const strafe = BOSS_STRAFE * (push === 0 ? 1 : 0.5) * this.strafeDir;
        const speed = this.def.speed * tune.bossSpeed;
        const nx = this.pos.x + (Math.sin(this.dir) * push + Math.sin(this.dir + Math.PI / 2) * strafe) * speed * dt;
        const nz = this.pos.z + (Math.cos(this.dir) * push + Math.cos(this.dir + Math.PI / 2) * strafe) * speed * dt;
        this.moveTo(g, nx, nz);
        this.contact(g, d);
        if (this.timer <= 0) this.startAttack(g);
      }
    } else if (this.state === 'windup') {
      // Punta il giocatore fino all'ultimo istante: il colpo è previsto, non
      // garantito, quindi si può ancora uscire dalla traiettoria. Intanto
      // avanza: la posa non è un fermo immagine.
      this.dir = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
      const step = this.attack && (this.attack.type === 'swing' || this.attack.type === 'dash' || this.attack.type === 'jump') ? 0.8 : 0.4;
      const march = this.def.speed * tune.bossSpeed * step;
      this.moveTo(g, this.pos.x + Math.sin(this.dir) * march * dt, this.pos.z + Math.cos(this.dir) * march * dt);
      if (this.timer <= 0) this.beginAttack(g, pl);
    } else if (this.state === 'air') {
      this.vy -= 30 * dt; this.pos.y += this.vy * dt;
      this.pos.x += (this.tx - this.pos.x) * Math.min(1, dt * 3);
      this.pos.z += (this.tz - this.pos.z) * Math.min(1, dt * 3);
      if (this.pos.y <= arena.y && this.vy < 0) {
        this.pos.y = arena.y; this.state = 'act'; this.mode = 'ring';
        this.waveR = 0; this.hitDone = false;
        this.timer = Math.max(0.3, this.attack.range / this.attack.speed);
        g.audio?.sfx?.('slam'); g.ui?.shake?.(0.4);
        g.fx?.ring?.(this.pos, this.attack.color, this.attack.range, 0.7);
      }
    } else if (this.state === 'act') {
      this.runAttack(dt, g, pl, d);
    } else if (this.state === 'recover') {
      // Il respiro dopo il colpo è anche il momento in cui si riposiziona: esce
      // di lato e arretra un po', invece di restare piantato davanti al giocatore.
      this.dir = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
      const drift = this.def.speed * tune.bossSpeed * 0.55;
      const nx = this.pos.x + Math.sin(this.dir + Math.PI / 2) * drift * this.strafeDir * dt - Math.sin(this.dir) * drift * 0.4 * dt;
      const nz = this.pos.z + Math.cos(this.dir + Math.PI / 2) * drift * this.strafeDir * dt - Math.cos(this.dir) * drift * 0.4 * dt;
      this.moveTo(g, nx, nz);
      if (this.timer <= 0) { this.state = 'chase'; this.timer = BOSS_REST * tune.bossRest; this.attack = null; this.mode = 'chase'; this.weaponPose = 0; }
    }
    this.place(dt);
  }
  runAttack(dt, g, pl, d) {
    const attack = this.attack;
    if (!attack) { this.state = 'recover'; this.timer = 0.4; return; }
    if (this.mode === 'swing') {
      // Il colpo porta il peso in avanti: chi resta fermo sul bordo dell'arco
      // non è più al sicuro solo perché il boss non si muove.
      this.moveTo(g, this.pos.x + Math.sin(this.dir) * 2.4 * dt, this.pos.z + Math.cos(this.dir) * 2.4 * dt);
      if (!this.hitDone && withinArc(this.pos, this.dir, attack.range, attack.arc, pl)) {
        this.hitDone = true;
        if (this.tryHurt(g)) g.audio?.sfx?.('hurt');
      }
    } else if (this.mode === 'dash') {
      this.moveTo(g, this.pos.x + Math.sin(this.dir) * attack.speed * dt, this.pos.z + Math.cos(this.dir) * attack.speed * dt);
      // La carica è un attacco annunciato, quindi pesa come tale: il contatto
      // generico resta a un punto per chi ti sbatte addosso senza avvisare.
      const reach = 0.95 * this.mesh.scale.x;
      const aligned = Math.abs(pl.y - this.pos.y) <= 1.2 * this.mesh.scale.x;
      if (!this.hitDone) {
        if (pl.charging > 0 || this.stun > 0 || this.dead) this.contact(g, d);
        else if (d <= reach && aligned) {
          this.hitDone = true;
          if (this.tryHurt(g)) g.audio?.sfx?.('hurt');
        }
      }
    } else if (this.mode === 'ring') {
      this.waveR += attack.speed * dt;
      const dist = hd(pl, this.pos);
      // L'onda si schiva saltando: a mezz'aria non prende.
      if (!this.hitDone && Math.abs(dist - this.waveR) < 1.1 && g.player.grounded) {
        this.hitDone = true;
        if (this.tryHurt(g)) g.audio?.sfx?.('hurt');
      }
    }
    if (this.timer <= 0) { this.state = 'recover'; this.timer = attack.recover; this.hitDone = false; }
  }
  /** Posizione, rotazione, arma e lampo del colpo subito. */
  place(dt) {
    const m = this.mesh;
    m.position.copy(this.pos);
    m.rotation.y = this.dir;
    const attack = this.attack;
    const squat = this.state === 'windup' ? 0.82 : this.state === 'air' ? 1.2 : 1;
    m.scale.set(2.1 / Math.sqrt(squat), 2.1 * squat, 2.1 / Math.sqrt(squat));
    m.visible = this.flash <= 0 || Math.floor(this.t * 30) % 2 === 0;
    if (!this.weaponProp) return;
    // Posa: l'arma sale sopra la testa. Colpo: scende nell'arco frontale.
    const swinging = attack && attack.type === 'swing';
    let target = 0;
    if (this.state === 'windup' && swinging) target = -1.5;
    else if (this.state === 'act' && swinging) target = 1.1;
    this.weaponPose += (target - this.weaponPose) * Math.min(1, dt * 14);
    this.weaponProp.rotation.z = this.weaponPose;
    this.weaponProp.rotation.x = swinging ? -0.4 : 0;
    this.weaponProp.position.y = 0.55 + Math.abs(this.weaponPose) * 0.12 + Math.sin(this.t * 2.2) * 0.02;
  }
}

/* ---------- proiettili e pericoli dei boss ---------- */
// Un solo oggetto per tutte le armi a distanza: sasso, borsetta, moneta, seme,
// ragnatela, bomba. `kind: 'ground'` invece è un pericolo fermo a terra, che si
// accende dopo l'avviso: è così che il preside fa l'appello e il barbalbero fa
// uscire le radici.
export class BossShot {
  constructor(g, spec = {}) {
    this.kind = spec.kind === 'ground' ? 'ground' : 'shot';
    this.pos = spec.pos.clone();
    this.radius = Math.max(0.3, Number(spec.radius) || 0.6);
    this.gravity = Math.max(0, Number(spec.gravity) || 0);
    this.life = Math.max(0.4, Number(spec.life) || 3);
    this.color = Number.isFinite(Number(spec.color)) ? Number(spec.color) : 0xffd23a;
    this.telegraph = Math.min(this.life, Math.max(0.2, Number(spec.telegraph) || 0.9));
    this.t = 0; this.dead = false; this.done = false; this.burst = false;
    // Un proiettile di un boss amichevole arriva addosso e non toglie niente.
    this.harmless = spec.harmless === true;
    this.owner = spec.owner || null;
    const dir = spec.dir || new THREE.Vector3(0, 0, 1);
    this.vel = new THREE.Vector3(dir.x * (Number(spec.speed) || 9), Number(spec.lift) || 0, dir.z * (Number(spec.speed) || 9));
    this.mesh = this.kind === 'ground' ? this.buildHazard() : buildWeaponProp(spec.prop || 'orb', this.color);
    if (this.kind === 'shot') this.mesh.scale.setScalar(spec.prop === 'coin' ? 0.9 : 1);
    this.mesh.position.copy(this.pos);
    this.scene = g.scene; g.scene.add(this.mesh);
  }
  buildHazard() {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1, 18),
      new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
    group.add(ring);
    group.userData.ring = ring;
    return group;
  }
  update(dt, g) {
    // Spento: resta in scena solo per la dissolvenza, fermo dov'è.
    if (this.dead) { if (this.fading) this._fade(dt); return; }
    this.t += dt; this.life -= dt;
    const pl = g.player.p;
    if (this.kind === 'ground') {
      const k = Math.min(1, this.t / this.telegraph);
      const ring = this.mesh.userData.ring;
      this.mesh.scale.setScalar(this.radius * (0.35 + 0.65 * k));
      ring.material.opacity = 0.3 + 0.5 * k;
      ring.material.color.setHex(k > 0.75 ? 0xff4a2a : this.color);
      if (!this.burst && this.t >= this.telegraph) {
        this.burst = true;
        g.audio?.sfx?.('break');
        g.fx?.burst?.(this.pos.clone().setY(this.pos.y + 0.4), this.color, 8, 5);
        g.fx?.ring?.(this.pos, this.color, this.radius * 2, 0.35);
      }
      if (this.burst && !this.done) {
        const inside = hd(pl, this.pos) < this.radius && Math.abs(pl.y - this.pos.y) < 2;
        if (inside) { this.done = true; if (this.hitPlayer(g)) g.audio?.sfx?.('hurt'); }
      }
      if (this.t >= this.telegraph + 0.35 || this.life <= 0) this.dead = true;
      return;
    }
    this.vel.y -= this.gravity * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y += dt * 7;
    const ground = g.world.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.4);
    if (ground > -Infinity && this.pos.y <= ground + 0.15) {
      g.fx?.burst?.(this.pos.clone(), this.color, 5, 4);
      this.dead = true; return;
    }
    if (this.life <= 0 || this.pos.y < g.world.killY + 2) { this.dead = true; return; }
    if (hd(pl, this.pos) < this.radius + 0.55 && Math.abs(pl.y + 0.8 - this.pos.y) < 1.6) {
      this.dead = true;
      g.fx?.burst?.(this.pos.clone(), this.color, 5, 4);
      if (this.hitPlayer(g)) g.audio?.sfx?.('hurt');
    }
  }
  /** Colpo arrivato: un boss amichevole lo segnala e basta. */
  hitPlayer(g) {
    if (!this.harmless) return g.player.hurt(this.pos.x, this.pos.z, BOSS_HIT_POWER);
    g.onHarmlessHit?.(this.owner);
    g.audio?.sfx?.('clang');
    g.fx?.burst?.(this.pos.clone(), this.color, 6, 3);
    return false;
  }
  dispose(g) { (g?.scene || this.scene).remove(this.mesh); }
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

/* ---------- popolamento della corsa del giorno ---------- */

/**
 * Popola la corsa del giorno: prop, trampolini e nemici assortiti, niente
 * gemme, casse, amici, cimeli, amplificatore, boss né portale, perché il
 * traguardo è arrivare all'arena.
 *
 * I modelli dei prop nascono solo qui: il mondo registra i collider leggendo
 * `platform.props`, ma la mesh la costruisce questo passaggio con `buildProp`.
 * Senza questa funzione gli edifici della corsa esistevano come ostacoli
 * invisibili, cioè muri in mezzo al nulla.
 *
 * @returns {{decor:number, enemies:number, springs:number}} quanti pezzi sono nati
 */
export function populateDaily(g, def, rng = Math.random) {
  const w = g.world;
  const count = { decor: 0, enemies: 0, springs: 0 };
  for (const p of w.platforms) {
    for (const pr of p.props || []) {
      const object = buildProp(pr.kind, rng, pr.scale);
      object.position.set(pr.x, pr.y, pr.z);
      object.userData.platform = p;
      if (pr.landmark) object.userData.landmark = pr.kind;
      // La rotazione la decide il mondo, così collider e modello restano d'accordo.
      if (typeof pr.rot === 'number') object.rotation.y = pr.rot * Math.PI / 2;
      else if (typeof pr.angle === 'number') object.rotation.y = pr.angle;
      if (pr.solid) object.userData.collider = true;
      g.scene.add(object);
      g.decor.push(object);
      count.decor += 1;
    }
  }
  const freeSpot = (x, y, z, platform, radius) => {
    if (!platform || typeof w.clearOfProps !== 'function') return { x, z };
    return w.clearOfProps({ x, y, z }, platform, radius);
  };
  for (const spot of w.springSpots || []) {
    if (!spot) continue;
    const spring = new Spring(g, new THREE.Vector3(spot.x, spot.y, spot.z));
    spring.platform = spot.platform;
    g.springs.push(spring);
    count.springs += 1;
  }
  // Nemici assortiti: la lista ruota, così due isole vicine non hanno mai due
  // volte lo stesso mostro di fila.
  const roster = Array.isArray(def.enemyRoster) ? def.enemyRoster.filter((entry) => entry && entry.kind) : [];
  const density = Math.max(0, Math.min(1, Number(def.enemyDensity) || 0));
  let serial = 0;
  for (const p of w.path.slice(2)) {
    if (!roster.length || p.crumble || rng() > density) continue;
    const pack = rng() < 0.3 ? 2 : 1;
    for (let k = 0; k < pack; k++) {
      const template = roster[serial % roster.length];
      serial += 1;
      const spot = freeSpot(
        p.x + (rng() - 0.5) * p.w * 0.5,
        p.y,
        p.z + (rng() - 0.5) * p.d * 0.5,
        p, 0.6,
      );
      if (!spot) continue;
      const enemy = new Enemy(g, { ...template }, new THREE.Vector3(spot.x, p.y, spot.z));
      enemy.platform = p;
      g.enemies.push(enemy);
      count.enemies += 1;
    }
  }
  return count;
}
