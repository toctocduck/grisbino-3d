import * as THREE from 'three';
import { buildCat, buildHangGlider, setCatBoots, setCatBass } from './models.js';
import { angleLerp, clamp } from './util.js';
import { healthFor, isRobot, livesFor, ROBOT_CHARGE, ROBOT_STALL } from './avatar.js';

const HW = 0.4, H = 1.1, STEP = 0.4, E = 0.001;
const SPEED = 8, JUMP = 11, GRAV = 28, GLIDE_FALL = -2.4;
// Le costanti vere del movimento, esposte perché altri moduli (la corsa del
// giorno) possano misurare i salti con la stessa fisica che li esegue.
export const PHYSICS = Object.freeze({ speed: SPEED, jump: JUMP, gravity: GRAV, glide: GLIDE_FALL });
// Il vento oscilla fra queste due onde: la somma dei due seni arriva a 1,45,
// quindi è il fattore che la corsa del giorno usa per misurare i salti col
// vento contro (src/daily.js). Se cambia questa formula cambia anche quel conto.
export const WIND_PEAK = 1.45;
/** Quanta accelerazione resta sul ghiaccio: si scivola invece di girare. */
export const ICE_ACCEL = 0.16;
// Distanza dallo stallo oltre la quale un robot ricaricato torna individuabile.
const UNTARGET_MOVE = 0.9;

/**
 * Salute di una singola vita. I cuori sono le vite (`hp`), la barra è la salute
 * di quella che si sta giocando: un colpo toglie salute, e solo quando arriva a
 * zero si perde il cuore. Un cuore quindi non vale più un colpo solo, e la barra
 * non è il conteggio delle vite.
 */
export const LIFE_HEALTH = 3;

/** Convert screen-relative input to world movement for a camera behind the player. */
export function cameraRelativeMovement(move, camYaw) {
  const sy = Math.sin(camYaw), cy = Math.cos(camYaw);
  // With the camera behind Grisbino, screen-right is the camera's local -X axis.
  return {
    x: -cy * move.x + sy * move.y,
    z: sy * move.x + cy * move.y,
  };
}

export class Player {
  constructor(world, options = {}) {
    this.world = world;
    this.rules = options.rules || {};
    this.onHurt = typeof options.onHurt === 'function' ? options.onHurt : null;
    this.p = new THREE.Vector3(); this.v = new THREE.Vector3();
    // Grisbino è grigio con la pancia bianca; il deltaplano è un accessorio separato.
    // Nella zona 0 comincia scalzo e senza basso: il modello lo mostra.
    this.bootCount = Math.max(0, Math.min(4, Math.floor(Number(options.boots)) || 0));
    this.hasBass = options.bass !== false;
    this.mesh = buildCat({ fur: 0x8d939c, belly: 0xf4f0e8, bootCount: this.bootCount, bass: this.hasBass });
    // Il TURBO è un calcio: serve almeno un paio di stivali.
    this.turbo = this.bootCount >= 2;
    this.mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.glider = buildHangGlider(); this.mesh.add(this.glider); this.mesh.userData.glider = this.glider;
    this.spawn = new THREE.Vector3();
    this.avatar = null;
    // Arma personale dell'avatar: Grisbino usa il Colpo di basso, gli amici la
    // loro. Il colpo resta lo stesso evento `slap`, cambiano gittata e recupero.
    this.weapon = options.weapon || null;
    this.strikeAnim = 0;
    this.hpMax = clamp(Math.floor(options.hpMax) || 7, 1, 7); this.hp = this.hpMax;
    // Barra della vita in corso: `health` scende a ogni colpo, `hp` (i cuori)
    // scende solo quando la barra si svuota.
    this.healthMax = clamp(Math.floor(options.healthMax) || LIFE_HEALTH, 1, 99);
    this.health = this.healthMax;
    this.lifeLost = false;
    // Robot in campo: niente cuori da spendere, una carica che si scarica coi
    // colpi subiti. A zero si resta fermi cinque secondi a ricaricare.
    this.robot = false;
    this.chargeStall = 0;
    this.stallMax = ROBOT_STALL;
    // Robot fermo a ricaricare: i nemici lo perdono di vista. Torna
    // individuabile solo a batteria piena e dopo essersi allontanato dal punto
    // in cui si era spento: chi resta immobile dov'era non viene visto.
    this.untargetable = false;
    this.stallPos = new THREE.Vector3();
    this.untargetMove = 0;
    // Poteri temporanei: moltiplicatori di movimento e scudo, decisi da main a ogni frame.
    this.boost = { speed: 1, jump: 1 };
    this.shielded = false;
    // Codici della console: la fisica legge solo questi campi, così i trucchi
    // non devono conoscere né le regole del livello né il resto del giocatore.
    this.cheatScale = 1; this.cheatSpeed = 1; this.cheatJump = 1; this.cheatGravity = 1; this.cheatHead = 1;
    this.godMode = false;
    this.onShield = typeof options.onShield === 'function' ? options.onShield : null;
    this.facing = 0; this.reset(world.start);
    this.t = 0;
    this.applySpecies(options.avatar || 'Grisbino', options.hpMax);
  }

  /**
   * Regole della specie in campo: le vite dei gatti e degli amici, la carica dei
   * robot. `hearts` è la vita con cui l'avatar entra in scena, portata dalla
   * tappa precedente; viene limita al massimo della specie e non scende sotto 1.
   * Il modello non cambia: quello lo decide `setAvatar`.
   * @returns {{lives:number, charge:number, robot:boolean}}
   */
  applySpecies(name, hearts = null) {
    const who = name || 'Grisbino';
    this.robot = isRobot(who);
    const max = livesFor(who);
    const carried = Math.floor(Number(hearts) || max);
    // Un robot non consuma la sua vita singola coi colpi: viaggia sempre a 1.
    this.hpMax = this.robot ? 1 : clamp(carried, 1, max);
    this.hp = this.hpMax;
    this.healthMax = healthFor(who);
    this.health = this.healthMax;
    this.chargeStall = 0;
    this.lifeLost = false;
    this.untargetable = false;
    this.untargetMove = 0;
    return { lives: this.hpMax, charge: this.healthMax, robot: this.robot };
  }
  reset(pos) {
    this.p.copy(pos); this.v.set(0, 0, 0); this.spawn.copy(pos);
    this.grounded = false; this.coyote = 0; this.airJump = true; this.gliding = false; this.wasGrounded = false;
    this.charging = 0; this.chargeCd = 0; this.slapCd = 0; this.invuln = 0; this.hp = this.hpMax; this.strikeAnim = 0;
    this.health = this.healthMax; this.lifeLost = false; this.chargeStall = 0;
    this.untargetable = false; this.untargetMove = 0;
    if (this.glider) this.glider.visible = false;
  }
  respawn() {
    this.p.copy(this.spawn); this.v.set(0, 0, 0); this.invuln = 1.5; this.charging = 0; this.gliding = false;
    if (this.glider) this.glider.visible = false;
  }
  /**
   * Cambia il modello giocabile senza ricreare il Player: fisica, checkpoint e
   * inventario restano gli stessi. Il deltaplano segue il nuovo corpo.
   */
  setAvatar(mesh, name = null) {
    if (!mesh) return false;
    this.mesh.remove(this.glider);
    mesh.add(this.glider);
    this.glider.visible = false;
    mesh.userData = { ...(mesh.userData || {}), glider: this.glider };
    this.mesh = mesh; this.avatar = name || null;
    return true;
  }
  /**
   * Stivali indossati: il modello cambia piede per piede e il TURBO si accende
   * con il secondo stivale.
   */
  setBootCount(count) {
    // Il conteggio è di Grisbino, non del corpo che sta usando in questo
    // momento: se il posto è di un amico il modello non ha stivali da cambiare,
    // ma il TURBO resta quello che Grisbino si è guadagnato.
    this.bootCount = Math.max(0, Math.min(4, Math.floor(Number(count)) || 0));
    setCatBoots(this.mesh, this.bootCount);
    this.turbo = this.bootCount >= 2;
    return this.bootCount;
  }
  /** Basso e fondina arrivano alla fine della zona 0: senza basso niente colpo. */
  setBass(on) {
    this.hasBass = on === true;
    setCatBass(this.mesh, this.hasBass);
    return this.hasBass;
  }
  /**
   * Colpo subito: toglie salute, non un cuore. Quando la barra si svuota si
   * perde la vita in corso e la barra torna piena, così si può essere feriti più
   * volte nella stessa vita e arrivare a zero con altre vite ancora da parte.
   */
  hurt(fromX, fromZ, amount = 1) {
    // Modalità dio: il colpo arriva, la salute no.
    if (this.godMode) return false;
    // Robot in ricarica, o ricaricato ma ancora fermo dov'era: non è un
    // bersaglio, quindi nessun attacco lo prende. È la regola che evita di
    // restare bloccati in mezzo ai nemici mentre la batteria si riempie.
    if (this.untargetable) return false;
    // Quanto pesa il colpo: un nemico normale toglie un punto, un attacco di
    // boss ne toglie più di uno. Il minimo resta uno, così un chiamante
    // distratto non rende un colpo innocuo.
    const loss = Math.max(1, Math.floor(Number(amount) || 1));
    // Lo scudo di mozzarella assorbe il colpo senza togliere salute e senza spinta.
    if (this.shielded) { if (this.onShield) this.onShield(fromX, fromZ); return false; }
    if (this.invuln > 0) return false;
    if (this.robot) {
      // I robot sono immuni ai colpi: non perdono vite e non vengono spinti, la
      // carica però scende. A zero si spengono per cinque secondi.
      this.health = Math.max(0, this.health - loss);
      this.invuln = 1.2;
      if (this.health <= 0) this.stall();
      if (this.onHurt) this.onHurt(fromX, fromZ);
      return true;
    }
    this.health = Math.max(0, this.health - loss);
    this.invuln = 1.6;
    const dx = this.p.x - fromX, dz = this.p.z - fromZ, l = Math.hypot(dx, dz) || 1;
    this.v.x = (dx / l) * 9; this.v.z = (dz / l) * 9; this.v.y = 7; this.grounded = false; this.charging = 0;
    if (this.health <= 0) this.loseLife();
    if (this.onHurt) this.onHurt(fromX, fromZ);
    return true;
  }
  /**
   * Carica a zero: cinque secondi da fermo, senza comandi, poi la batteria torna
   * piena. Non è una morte: un robot non muore per i colpi.
   */
  stall() {
    if (!this.robot) return false;
    this.chargeStall = ROBOT_STALL;
    this.v.set(0, 0, 0);
    this.charging = 0; this.gliding = false; this.slapAnim = 0; this.strikeAnim = 0;
    // Da qui i nemici non lo vedono più, finché non riparte da un altro punto.
    this.untargetable = true; this.stallPos.copy(this.p); this.untargetMove = 0;
    if (this.onStall) this.onStall();
    return true;
  }

  /**
   * Perde un cuore, cioè una vita intera: la barra riparte piena sulla vita
   * nuova, e resta vuota sull'ultima, dove la morte la gestisce main. Un robot
   * non ha cuori da spendere: chi lo butta nel vuoto lo spegne per sempre.
   */
  loseLife() {
    if (this.godMode) return this.hp;
    if (this.robot) {
      this.hp = 0; this.health = 0; this.chargeStall = 0; this.lifeLost = true;
      return 0;
    }
    this.hp = Math.max(0, this.hp - 1);
    this.health = this.hp > 0 ? this.healthMax : 0;
    this.lifeLost = true;
    return this.hp;
  }
  /** true una volta sola: main lo usa per annunciare la vita persa. */
  consumeLifeLost() {
    const was = this.lifeLost;
    this.lifeLost = false;
    return was;
  }
  /** Barra della salute piena, senza toccare le vite (checkpoint, trucchi). */
  heal() {
    this.health = this.hp > 0 ? this.healthMax : 0;
    // Un checkpoint riavvia anche la batteria: un robot non resta bloccato.
    if (this.robot) this.chargeStall = 0;
    return this.health;
  }
  _overlap(b) {
    const p = this.p;
    return !(p.x + HW <= b.x0 + E || p.x - HW >= b.x1 - E || p.z + HW <= b.z0 + E || p.z - HW >= b.z1 - E || p.y + H <= b.y0 + E || p.y >= b.y1 - E);
  }
  _resolve(axis) {
    const p = this.p;
    for (const b of this.world.boxes) {
      if (!b.solid || !this._overlap(b)) continue;
      if (axis === 'y') {
        if (this.v.y <= 0) { p.y = b.y1; this.v.y = 0; this.grounded = true; this.groundBox = b; }
        else { p.y = b.y0 - H; this.v.y = 0; }
      } else {
        if (b.y1 - p.y <= STEP && this.v.y <= 0) { p.y = b.y1; continue; }
        if (axis === 'x') { p.x = p.x < (b.x0 + b.x1) / 2 ? b.x0 - HW : b.x1 + HW; this.v.x = 0; }
        else { p.z = p.z < (b.z0 + b.z1) / 2 ? b.z0 - HW : b.z1 + HW; this.v.z = 0; }
      }
    }
  }

  /**
   * Fermo ma vivo: nessun tasto, nessuna fisica, solo il respiro del modello.
   * Serve alla regia, dove il tempo scorre e Grisbino deve muoversi in scena.
   */
  idle(dt) {
    this.t += dt;
    this.invuln -= dt;
    this._animate(dt, false);
  }

  /** @returns {{landed:boolean, jumped:string|null, charge:boolean, slap:boolean, fell:boolean}} */
  update(dt, input, camYaw) {
    const ev = { landed: false, jumped: null, charge: false, slap: false, fell: false, wind: 0, ice: false };
    this.t += dt;
    this.chargeCd -= dt; this.slapCd -= dt; this.invuln -= dt; this.coyote -= dt;
    if (this.charging > 0) this.charging -= dt;

    // Batteria scarica: niente comandi per cinque secondi, ma la gravità resta.
    if (this.robot && this.chargeStall > 0) {
      this.chargeStall = Math.max(0, this.chargeStall - dt);
      if (this.chargeStall === 0) this.health = this.healthMax;
      return this._stallStep(dt, ev);
    }
    // Batteria piena: si torna individuabili solo allontanandosi dal punto in
    // cui il robot si era spento.
    this._checkUntargetable();

    const move = input.movement();
    const ix = move.x, iz = move.y;
    // La trasformazione usa gli assi effettivi della vista: destra schermo è -X
    // quando la camera guarda verso +Z; avanti resta +Z.
    const relative = cameraRelativeMovement({ x: ix, y: iz }, camYaw);
    let mx = relative.x, mz = relative.z;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    const moving = ml > 0.1;

    if (input.hit('ShiftLeft', 'ShiftRight') && this.chargeCd <= 0 && this.charging <= 0) {
      // Con meno di due stivali il calcio non parte: si segnala e basta, così
      // il tutorial può spiegare cosa manca senza muovere il gatto.
      if (!this.turbo) ev.chargeBlocked = true;
      else {
        this.charging = 0.55; this.chargeCd = 1.0; ev.charge = true;
        this.chargeDir = moving ? Math.atan2(mx, mz) : this.facing;
      }
    }
    if (input.hit('KeyE', 'KeyF', 'Mouse0') && this.slapCd <= 0) {
      if (!this.hasBass) ev.slapBlocked = true;
      else {
        this.slapCd = clamp(Number(this.weapon?.cooldown) || 0.7, 0.25, 2);
        ev.slap = true; this.slapAnim = 0.3; this.strikeAnim = 0.3;
      }
    }

    // Sbvrrolatte: la chiazza rallenta chi ci cammina dentro. Il ghiaccio non
    // rallenta la corsa, toglie il controllo: la velocità si avvicina al
    // bersaglio piano, quindi si arriva lunghi e si sterza tardi.
    const slip = this.world?.slipScaleAt?.(this.p.x, this.p.z, this.p.y) ?? 1;
    const onIce = this.grounded === true && this.world?.iceAt?.(this.p.x, this.p.z, this.p.y) === true;
    ev.ice = onIce;
    const speed = SPEED * Math.max(0.2, Number(this.boost?.speed) || 1) * Math.max(0.1, Number(this.cheatSpeed) || 1) * slip;
    let targetX = mx * speed, targetZ = mz * speed;
    if (this.charging > 0) {
      let steer = 0;
      if (moving) steer = angleLerp(this.chargeDir, Math.atan2(mx, mz), 0.04) - this.chargeDir;
      this.chargeDir += steer;
      targetX = Math.sin(this.chargeDir) * 17; targetZ = Math.cos(this.chargeDir) * 17;
    } else if (this.gliding) { targetX *= 1.35; targetZ *= 1.35; }
    // Vento: una raffica che oscilla. Senza `windDir` spinge lungo X come nelle
    // tappe della storia; con `windDir` spinge in una direzione scelta (la corsa
    // del giorno la punta contro il senso della pista).
    const gust = (this.rules.wind || 0) * (Math.sin(this.t * 0.9) + 0.45 * Math.sin(this.t * 2.3));
    const windDir = Number(this.rules.windDir);
    const windShare = this.charging > 0 ? 0.35 : 1;
    targetX += (Number.isFinite(windDir) ? Math.sin(windDir) : 1) * gust * windShare;
    targetZ += (Number.isFinite(windDir) ? Math.cos(windDir) : 0) * gust * windShare;
    ev.wind = gust;
    const acc = (this.grounded ? 70 : 32) * (this.rules.accelScale ?? 1) * (onIce ? ICE_ACCEL : 1) * dt;
    const k = this.charging > 0 ? 1 : clamp(acc / SPEED, 0, 1);
    this.v.x += (targetX - this.v.x) * k; this.v.z += (targetZ - this.v.z) * k;

    // salto: normale, doppio, planata; gravità e spinta possono essere modificate dal blocco
    const gravity = GRAV * (this.rules.gravityScale ?? 1) * Math.max(0.05, Number(this.cheatGravity) || 1);
    const jump = JUMP * (this.rules.jumpScale ?? 1) * Math.max(0.2, Number(this.boost?.jump) || 1) * Math.max(0.2, Number(this.cheatJump) || 1);
    if (this.grounded) { this.coyote = 0.1; this.airJump = true; this.gliding = false; }
    if (input.hit('Space')) {
      if (this.coyote > 0) { this.v.y = jump; this.coyote = 0; this.grounded = false; ev.jumped = 'jump'; }
      else if (this.airJump) { this.v.y = jump * 0.9; this.airJump = false; ev.jumped = 'double'; }
      else this.gliding = true;
    }
    if (!input.down('Space') || this.grounded) this.gliding = false;
    if (this.gliding && this.v.y < 0 && this.charging <= 0) this.v.y = Math.max(this.v.y - gravity * dt * 0.3, GLIDE_FALL);
    else this.v.y = Math.max(this.v.y - gravity * dt, -26);
    if (!input.down('Space') && this.v.y > 3 && ev.jumped === null && !this.gliding) this.v.y -= gravity * dt * 0.8; // salto variabile
    if (this.charging > 0) this.v.y = Math.max(this.v.y, -4);

    // movimento + collisioni
    this.wasGrounded = this.grounded; this.grounded = false;
    this.p.x += this.v.x * dt; this._resolve('x');
    this.p.z += this.v.z * dt; this._resolve('z');
    this.p.y += this.v.y * dt; this._resolve('y');
    if (this.grounded && !this.wasGrounded) ev.landed = true;
    if (this.p.y < this.world.killY) ev.fell = true;

    if (this.charging > 0) this.facing = this.chargeDir;
    else if (moving) this.facing = angleLerp(this.facing, Math.atan2(mx, mz), clamp(dt * 14, 0, 1));
    this._animate(dt, moving);
    return ev;
  }

  /**
   * Fine dello stallo: il robot resta invisibile ai nemici anche a batteria
   * piena, finché non si è spostato dal punto in cui si era fermato. Chi resta
   * immobile dov'era non viene individuato.
   * @returns {boolean} true se il robot è appena tornato individuabile
   */
  _checkUntargetable() {
    if (!this.untargetable) return false;
    if (this.chargeStall > 0) return false;
    this.untargetMove = Math.hypot(this.p.x - this.stallPos.x, this.p.z - this.stallPos.z);
    if (this.untargetMove < UNTARGET_MOVE) return false;
    this.untargetable = false;
    return true;
  }

  /** Fotogramma da robot spento: nessun input, gravità e collisioni sì. */
  _stallStep(dt, ev) {
    const gravity = GRAV * (this.rules.gravityScale ?? 1);
    const brake = Math.max(0, 1 - dt * 8);
    this.v.x *= brake; this.v.z *= brake;
    this.v.y = Math.max(this.v.y - gravity * dt, -26);
    this.wasGrounded = this.grounded; this.grounded = false;
    this.p.x += this.v.x * dt; this._resolve('x');
    this.p.z += this.v.z * dt; this._resolve('z');
    this.p.y += this.v.y * dt; this._resolve('y');
    if (this.grounded && !this.wasGrounded) ev.landed = true;
    if (this.p.y < this.world.killY) ev.fell = true;
    this.gliding = false;
    this._animate(dt, false);
    return ev;
  }

  _animate(dt, moving) {
    const m = this.mesh, u = m.userData || {};
    m.position.copy(this.p); m.rotation.y = this.facing;
    const gliderActive = this.gliding && !this.grounded && this.charging <= 0;
    this.glider.visible = gliderActive;
    this.glider.position.y = gliderActive ? Math.sin(this.t * 7) * 0.05 : 0;
    this.glider.rotation.z = gliderActive ? Math.sin(this.t * 9) * 0.08 : 0;
    const hv = Math.hypot(this.v.x, this.v.z);
    const ph = this.t * (6 + hv);
    const legs = Array.isArray(u.legs) ? u.legs : [];
    const body = u.body || null;
    legs.forEach((l, i) => { l.rotation.x = this.grounded && hv > 0.5 ? Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.7 : this.grounded ? 0 : -0.5; });
    if (u.tail) u.tail.rotation.x = Math.sin(this.t * 5) * 0.25 - (this.gliding ? 0.6 : 0);
    if (body) {
      body.position.y = this.grounded ? Math.abs(Math.sin(ph)) * 0.06 * (hv > 0.5 ? 1 : 0) : 0;
      body.rotation.x = this.charging > 0 ? 0.5 : this.gliding ? -0.35 : this.grounded ? 0 : clamp(-this.v.y * 0.02, -0.3, 0.3);
      body.rotation.z = this.gliding ? Math.sin(this.t * 14) * 0.05 : 0;
    }
    const swing = this.strikeAnim > 0 ? Math.sin((1 - this.strikeAnim / 0.3) * Math.PI) : 0;
    if (u.weaponProp) {
      // L'arma parte abbassata e taglia in avanti: si vede quale attrezzo sta colpendo.
      u.weaponProp.rotation.x = -0.25 - swing * 1.15;
      u.weaponProp.rotation.z = -0.4 + swing * 0.5;
    }
    if (swing > 0) {
      m.position.x += Math.sin(this.facing) * swing * 0.16;
      m.position.z += Math.cos(this.facing) * swing * 0.16;
    }
    this.strikeAnim = Math.max(0, (this.strikeAnim || 0) - dt);
    const s = this.slapAnim > 0 ? 1 + Math.sin((this.slapAnim / 0.3) * Math.PI) * 0.25 : 1;
    this.slapAnim = Math.max(0, (this.slapAnim || 0) - dt);
    const cheat = Math.max(0.05, Number(this.cheatScale) || 1);
    m.scale.set(s * cheat, s * cheat, s * cheat);
    // Testa gigante: solo la testa, e solo se il modello ne ha una distinta dal corpo.
    if (u.head && u.head !== u.body && u.head.isObject3D) u.head.scale.setScalar(Math.max(0.1, Number(this.cheatHead) || 1));
    m.visible = this.invuln <= 0 || Math.floor(this.t * 20) % 2 === 0;
  }
}
