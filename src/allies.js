// Compagni gestiti dalla CPU nella modalità a ondate.
//
// Un alleato non è un secondo giocatore: cammina verso il nemico più vicino,
// lo colpisce quando ce l'ha a portata d'arma e subisce i contatti come
// Grisbino. Quando i cuori finiscono resta a terra e non torna in questa
// partita. Se tocca a lui il comando (morte di chi lo precede), main.js lo
// toglie da questo elenco e lo passa al Player: da quel momento è il
// giocatore, non più una CPU.
//
// Il modulo conosce three.js solo per il modello; la logica di scelta e di
// attacco sta in funzioni pure esportate, così i test la verificano senza
// costruire mesh.

import * as THREE from 'three';
import { buildFriendAvatar } from './models.js';
import { weaponFor, withinWeapon } from './weapons.js';
import { affinityMultiplier } from './affinity.js';
import { isRobot, livesFor, ROBOT_CHARGE, ROBOT_STALL } from './avatar.js';
import { LIFE_HEALTH } from './player.js';

/** Cuori di un compagno che non è né gatto né robot: la specie decide il resto. */
export const ALLY_HEARTS = livesFor('Luca');
export const ALLY_SPEED = 5.4;
const ALLY_REACH_SLACK = 0.35;

/** Nemico vivo più vicino entro la distanza data, oppure null. */
export function nearestFoe(enemies, pos, maxDistance = 26) {
  if (!Array.isArray(enemies) || !pos) return null;
  let best = null;
  let bestDistance = Math.max(0, Number(maxDistance) || 0);
  for (const enemy of enemies) {
    if (!enemy || enemy.dead || !enemy.pos) continue;
    const distance = Math.hypot(enemy.pos.x - pos.x, enemy.pos.z - pos.z);
    if (distance > bestDistance) continue;
    if (Math.abs((enemy.pos.y || 0) - (pos.y || 0)) > 4) continue;
    best = enemy;
    bestDistance = distance;
  }
  return best;
}

/** Direzione di avvicinamento, evitando i muri quando il mondo li espone. */
export function advance(pos, target, speed, dt, blocked = null) {
  if (!pos || !target) return { x: pos?.x || 0, z: pos?.z || 0, moved: false };
  const dx = target.x - pos.x, dz = target.z - pos.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.001) return { x: pos.x, z: pos.z, moved: false };
  const step = Math.max(0, Number(speed) || 0) * Math.max(0, Number(dt) || 0);
  const nx = pos.x + (dx / distance) * step;
  const nz = pos.z + (dz / distance) * step;
  if (typeof blocked === 'function' && blocked(nx, pos.z)) {
    if (!blocked(pos.x, nz)) return { x: pos.x, z: nz, moved: true };
    return { x: pos.x, z: pos.z, moved: false };
  }
  if (typeof blocked === 'function' && blocked(nx, nz)) return { x: nx, z: pos.z, moved: true };
  return { x: nx, z: nz, moved: true };
}

/** Vicino abbastanza da colpire, con un filo di tolleranza per il movimento. */
export function inReach(weapon, pos, facing, target) {
  if (!weapon || !pos || !target) return false;
  return withinWeapon(weapon, pos, facing, target, { range: weapon.range + ALLY_REACH_SLACK });
}

export class Ally {
  constructor(g, character) {
    this.def = character;
    this.name = character?.name || 'Amico';
    this.weapon = weaponFor(this.name);
    this.mesh = buildFriendAvatar(this.name, character?.color ?? 0xe8e0d8, this.weapon);
    this.mesh.traverse((object) => { if (object.isMesh) object.castShadow = true; });
    this.pos = new THREE.Vector3();
    this.facing = 0;
    // La specie decide i contatori: sette cuori per i gatti, tre per gli altri,
    // una vita per i robot, che i colpi non spendono.
    this.robot = isRobot(this.name);
    this.hpMax = this.robot ? 1 : livesFor(this.name);
    this.hp = this.hpMax;
    // Barra della vita in corso, la stessa del giocatore: `health` scende a ogni
    // colpo, il cuore scende solo quando la barra si svuota. Per il robot la
    // barra è la carica: svuotarla non costa la vita, lo spegne cinque secondi.
    this.healthMax = this.robot ? ROBOT_CHARGE : LIFE_HEALTH;
    this.health = this.healthMax;
    this.stall = 0;
    this.alive = true;
    this.cooldown = 0;
    this.hurtCooldown = 0;
    this.flash = 0;
    this.t = Math.random() * 6;
    this.g = g;
    if (g?.scene) g.scene.add(this.mesh);
  }

  get isAlly() { return true; }

  /** Carica del robot: è la stessa barra della salute, con un altro nome. */
  get charge() { return this.health; }

  /** Tacche piene della carica, pari alla barra della salute del robot. */
  get chargeMax() { return this.healthMax; }

  place(pos) {
    if (!pos) return;
    this.pos.copy(pos);
    this.mesh.position.copy(this.pos);
  }

  /**
   * Un compagno colpito: il colpo toglie salute, non un cuore, e non spinge
   * nessuno. Il cuore cade solo quando la barra si svuota, come per il
   * giocatore. I robot non perdono la vita: si scaricano.
   */
  hurt(g, amount = 1) {
    if (!this.alive || this.hurtCooldown > 0) return false;
    const damage = Math.max(1, Math.floor(Number(amount) || 1));
    if (this.robot) {
      // Immune ai colpi: si scarica la batteria, non si perde la vita. A zero il
      // robot si ferma cinque secondi e ricarica.
      this.health = Math.max(0, this.health - damage);
      this.hurtCooldown = 1.2;
      this.flash = 0.25;
      g?.audio?.sfx?.('clang');
      if (this.health <= 0) { this.stall = ROBOT_STALL; this.flash = 0.4; }
      return true;
    }
    this.health = Math.max(0, this.health - damage);
    this.hurtCooldown = 1.2;
    this.flash = 0.25;
    g?.audio?.sfx?.('hurt');
    if (this.health <= 0) this.loseHeart(g);
    return true;
  }

  /**
   * Barra vuota: scende un cuore e la barra riparte piena. Sull'ultimo cuore il
   * compagno resta a terra e non torna in questa partita.
   * @returns {boolean} true se è ancora in piedi
   */
  loseHeart(g) {
    this.hp = Math.max(0, this.hp - 1);
    if (this.hp <= 0) { this.down(g); return false; }
    this.health = this.healthMax;
    return true;
  }

  down(g) {
    this.alive = false;
    this.hp = 0;
    this.health = 0;
    this.mesh.visible = false;
    g?.fx?.burst?.(this.pos.clone().setY(this.pos.y + 1), this.def?.color ?? 0xffffff, 12, 5);
    g?.audio?.sfx?.('die');
  }

  update(dt, g) {
    if (!this.alive) return;
    this.t += dt;
    this.cooldown -= dt;
    this.hurtCooldown -= dt;
    this.flash -= dt;
    // Batteria scarica: cinque secondi da fermo, poi si riparte pieni.
    if (this.stall > 0) {
      this.stall = Math.max(0, this.stall - dt);
      if (this.stall === 0) this.health = this.healthMax;
      this.mesh.position.copy(this.pos);
      this.mesh.visible = true;
      return;
    }
    const target = nearestFoe(g?.enemies || [], this.pos);
    if (target) {
      const blocked = g?.world?.blockedAt ? (x, z) => g.world.blockedAt(x, z, this.pos.y) : null;
      const next = advance(this.pos, target.pos, ALLY_SPEED, dt, blocked);
      this.pos.x = next.x; this.pos.z = next.z;
      this.facing = Math.atan2(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
      if (this.cooldown <= 0 && inReach(this.weapon, this.pos, this.facing, target.pos)) {
        this.cooldown = Math.max(0.3, Number(this.weapon?.cooldown) || 0.8);
        const power = affinityMultiplier(this.name, target.def?.kind);
        // Il compagno non ha il TURBO del giocatore: sceglie l'approccio giusto
        // per la debolezza del nemico, altrimenti resterebbe fermo davanti a un
        // coyote o a una mantide, che il basso non scalfisce.
        const kind = target.matches?.('slap') ? 'slap' : 'charge';
        target.hit?.(g, kind, power);
        g?.fx?.sweep?.(this.pos.clone(), this.facing, this.weapon);
      }
    } else {
      // Senza bersagli il compagno si guarda intorno, senza vagare nel vuoto.
      this.facing += Math.sin(this.t * 0.7) * dt * 0.6;
    }
    const ground = g?.world?.groundAt?.(this.pos.x, this.pos.z, this.pos.y + 0.8);
    if (Number.isFinite(ground)) this.pos.y += (ground - this.pos.y) * Math.min(1, dt * 12);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.facing;
    // Lampeggio del colpo subito: due fotogrammi sì e uno no.
    this.mesh.visible = this.flash <= 0 || Math.floor(this.t * 20) % 2 === 0;
  }

  dispose(g) {
    if (g?.scene) g.scene.remove(this.mesh);
  }
}
