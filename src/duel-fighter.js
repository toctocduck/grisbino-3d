// Un combattente del Duello Mandello.
//
// È il Player del gioco (stessa fisica, stesso salto, stessa arma) con tre
// aggiunte: guarda sempre l'avversario, i suoi colpi arrivano all'altro
// combattente invece che ai nemici, e quando la barra si svuota il corpo resta
// a terra tre secondi e poi sparisce.
//
// Il modulo conosce three.js perché monta i modelli; la regola dei tempi sta in
// src/duel.js, così i test la controllano senza scena.

import { Player } from './player.js';
import { buildBossModel, buildFriendAvatar } from './models.js';
import { weaponFor, withinWeapon } from './weapons.js';
import { angleLerp } from './util.js';
import { CORPSE_SECONDS, DUEL_HEALTH } from './duel.js';

/** Quanto si abbassa un boss per giocare alla stessa altezza degli altri. */
const BOSS_PLAY_SCALE = 0.62;
/** Distanza minima fra i due corpi: si respingono invece di compenetrarsi. */
const BODY_GAP = 1.25;

export class DuelFighter {
  /**
   * @param {object} options
   * @param {object} options.world mondo del ring
   * @param {object} options.scene scena three
   * @param {{name:string,title:string,color:number,boss:object|null}} options.card
   * @param {THREE.Vector3} options.spawn punto di partenza sul ring
   * @param {object} options.api audio, fx, schermo
   */
  constructor({ world, scene, card, spawn, api }) {
    this.scene = scene;
    this.api = api || {};
    this.card = card;
    this.name = card?.name || 'Sfidante';
    this.title = card?.title || this.name;
    this.color = Number(card?.color) || 0x888888;
    this.weapon = weaponFor(this.name);
    this.player = new Player(world, { rules: {}, hpMax: 1, boots: 4, bass: true });
    this.player.weapon = this.weapon;
    // La barra del duello è una sola per personaggio: i cuori delle ondate qui
    // non servono, e un robot non deve diventare immortale.
    this.player.applySpecies(this.name);
    this.player.robot = false;
    this.player.hpMax = 1; this.player.hp = 1;
    this.player.healthMax = DUEL_HEALTH; this.player.health = DUEL_HEALTH;
    this.player.invuln = 0;
    if (card?.boss) {
      const mesh = buildBossModel(card.boss);
      this.player.setAvatar(mesh, this.name);
      // _animate riscrive la scala a ogni fotogramma: il fattore passa da lì.
      this.player.cheatScale = BOSS_PLAY_SCALE;
      mesh.scale.setScalar(BOSS_PLAY_SCALE);
    } else if (this.name !== 'Grisbino') {
      this.player.setAvatar(buildFriendAvatar(this.name, this.color, this.weapon), this.name);
    }
    this.player.p.copy(spawn);
    this.player.spawn.copy(spawn);
    this.player.mesh.position.copy(spawn);
    this.player.facing = 0;
    scene.add(this.player.mesh);
    this.dead = false;
    this.corpse = 0;
    this.place = spawn.clone();
    this.hitFlash = 0;
  }

  get pos() { return this.player.p; }
  get health() { return Math.max(0, this.player.health); }
  healthRatio() { return this.dead ? 0 : Math.max(0, Math.min(1, this.player.health / DUEL_HEALTH)); }
  reach() { return Math.max(1.2, Number(this.weapon?.range) || 2.4); }

  /** Direzione verso l'avversario, in radianti: è anche lo yaw della camera. */
  yawTo(foe) {
    if (!foe?.pos) return this.player.facing;
    return Math.atan2(foe.pos.x - this.player.p.x, foe.pos.z - this.player.p.z);
  }

  /**
   * Un fotogramma di lotta. `pad` è la stessa interfaccia di DuelPad e CpuPad.
   * @returns {{slap:boolean, fell:boolean, died:boolean}}
   */
  update(dt, pad, foe, { frozen = false } = {}) {
    const events = { slap: false, fell: false, died: false };
    if (this.dead) return events;
    const yaw = this.yawTo(foe);
    const previous = this.player.p.clone();
    const ev = this.player.update(frozen ? 0 : dt, pad, yaw);
    // Guardare sempre l'avversario: si colpisce dove si guarda, e il ring non
    // premia chi corre all'indietro.
    if (!frozen && foe?.pos && !foe.dead) {
      this.player.facing = angleLerp(this.player.facing, yaw, Math.min(1, Math.max(0, dt) * 12));
      this.player.mesh.rotation.y = this.player.facing;
    }
    events.fell = ev.fell === true;
    if (events.fell) {
      // Cadere dal ring costa il tempo di tornare su, non la partita: nel duello
      // un passo falso non deve decidere il match.
      this.player.p.copy(this.place); this.player.v.set(0, 0, 0);
      this.player.mesh.position.copy(this.player.p);
      events.fell = true;
    }
    if (ev.slap) { events.slap = true; this.strike(foe); }
    this.pushApart(foe);
    this.hitFlash = Math.max(0, this.hitFlash - Math.max(0, dt));
    if (this.player.hp <= 0 && !this.dead) { this.die(); events.died = true; }
    // Una spinta laterale del tutto fuori dal ring riporta dentro: il duello si
    // combatte sulla pedana, non nei parcheggi.
    if (!frozen && (Math.abs(this.player.p.x) > 34 || Math.abs(this.player.p.z) > 34)) {
      this.player.p.copy(this.place); this.player.v.set(0, 0, 0);
    }
    this.lastDistance = Math.hypot(this.player.p.x - previous.x, this.player.p.z - previous.z);
    return events;
  }

  /** I due corpi non si attraversano: si spingono, con lo stesso peso. */
  pushApart(foe) {
    if (!foe || foe.dead || this.dead) return;
    const dx = this.player.p.x - foe.pos.x, dz = this.player.p.z - foe.pos.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= 0.0001 || distance >= BODY_GAP) return;
    const push = (BODY_GAP - distance) / 2;
    const nx = dx / distance, nz = dz / distance;
    this.player.p.x += nx * push; this.player.p.z += nz * push;
    foe.player.p.x -= nx * push; foe.player.p.z -= nz * push;
    this.player.mesh.position.copy(this.player.p);
    foe.player.mesh.position.copy(foe.player.p);
  }

  /**
   * Il colpo dell'arma: stessa geometria del gioco (gittata, apertura, altezza),
   * ma il bersaglio è l'altro giocatore.
   * @returns {boolean} true se il colpo è entrato
   */
  strike(foe) {
    if (!foe || foe.dead) return false;
    const hit = withinWeapon(this.weapon, this.player.p, this.player.facing, foe.pos, { range: this.reach() * 1.05 });
    this.api.audio?.sfx?.(this.weapon?.sfx || 'slap');
    this.api.fx?.sweep?.(this.player.p.clone(), this.player.facing, this.weapon);
    if (!hit) return false;
    foe.hurt(this);
    return true;
  }

  /** Colpo incassato: salute, spinta, lampo sul modello e schermo che trema. */
  hurt(from) {
    if (this.dead) return false;
    const before = this.player.health;
    const taken = this.player.hurt(from?.pos?.x ?? 0, from?.pos?.z ?? 0, 1);
    if (!taken) return false;
    this.hitFlash = 0.3;
    this.api.audio?.sfx?.('hurt');
    this.api.fx?.burst?.(this.player.p.clone().setY(this.player.p.y + 1), 0xffd23a, 5, 3);
    this.api.onHurt?.(from, this, this.player.health < before);
    // L'ultimo punto porta via l'ultima vita: la morte si dichiara qui, non al
    // fotogramma dopo, così chi chiama hurt sa già che il corpo è a terra.
    if (this.player.hp <= 0 && this.player.health <= 0 && !this.dead) this.die();
    return true;
  }

  /** Morte: il corpo cade, resta a terra per CORPSE_SECONDS e si spegne. */
  die() {
    this.dead = true;
    this.corpse = CORPSE_SECONDS;
    this.player.v.set(0, 0, 0);
    this.player.gliding = false;
    this.player.hp = 0; this.player.health = 0;
    this.player.mesh.visible = true;
    this.api.audio?.sfx?.('hurt');
    return this;
  }

  /**
   * Il tempo del corpo a terra: si inclina, si abbassa piano e alla fine
   * sparisce. Restituisce true nel fotogramma in cui finisce.
   */
  tickCorpse(dt) {
    if (!this.dead || this.corpse <= 0) return false;
    this.corpse = Math.max(0, this.corpse - Math.max(0, dt));
    const elapsed = CORPSE_SECONDS - this.corpse;
    const fall = Math.min(1, elapsed / 0.45);
    this.player.mesh.rotation.z = fall * Math.PI * 0.48;
    this.player.mesh.position.y = this.player.p.y + Math.sin(fall * Math.PI * 0.5) * 0.1 - 0.18 * fall;
    if (this.corpse > 0) return false;
    this.player.mesh.visible = false;
    this.scene.remove(this.player.mesh);
    return true;
  }

  /** Posizione di ingresso del sostituto: dove è caduto chi esce. */
  handoverSpot() {
    const spot = this.player.p.clone();
    spot.y = Math.max(spot.y, 0.05);
    return spot;
  }

  dispose() {
    this.scene?.remove?.(this.player.mesh);
    this.player.mesh.traverse?.((object) => {
      if (!object.isMesh) return;
      object.geometry?.dispose?.();
      const material = object.material;
      if (Array.isArray(material)) material.forEach((entry) => entry?.dispose?.());
      else material?.dispose?.();
    });
  }
}
