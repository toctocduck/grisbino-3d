// La CPU del duello: un pad finto che gioca da solo.
//
// Non è l'IA dei boss (che pensa a ondate e scorte): qui c'è un solo avversario
// umano e servono tre cose leggibili: avvicinarsi, colpire a portata, non
// restare incollata al bordo. La difficoltà non cambia le regole, cambia i
// tempi: quanto aspetta prima di decidere, quanto spesso attacca, quanto corre.

import { duelDifficulty } from './duel.js';

export class CpuPad {
  constructor(id = 'normale') {
    this.cfg = duelDifficulty(id);
    this.move = { x: 0, y: 0 };
    this.pressed = new Set();
    this.held = new Set();
    this.decision = 0;
    this.attackCd = 0;
    this.strafe = 1;
    this.enabled = true;
    this.brain = { action: 'approach', timer: 0 };
  }

  reset() {
    this.move.x = 0; this.move.y = 0;
    this.pressed.clear(); this.held.clear();
    this.decision = 0; this.attackCd = 0;
  }

  /**
   * Un fotogramma di pensiero.
   * @param {number} dt secondi
   * @param {{pos:{x:number,z:number}, reach:number, yaw?:number}} self il combattente CPU
   * @param {{pos:{x:number,z:number}, dead:boolean}} foe l'avversario
   */
  think(dt, self, foe) {
    const step = Math.max(0, Number(dt) || 0);
    this.pressed.clear();
    this.attackCd = Math.max(0, this.attackCd - step);
    if (!self || !foe || foe.dead || !foe.pos) { this.move.x = 0; this.move.y = 0; return this; }
    const dx = foe.pos.x - self.pos.x, dz = foe.pos.z - self.pos.z;
    const distance = Math.hypot(dx, dz) || 0.0001;
    const nx = dx / distance, nz = dz / distance;
    // Reazione: la CPU non cambia idea a ogni fotogramma.
    this.decision = Math.max(0, this.decision - step);
    if (this.decision === 0) {
      this.decision = this.cfg.reaction * (0.6 + ((distance * 13 + self.pos.x * 7) % 1) * 0.8);
      this.strafe = ((Math.floor(distance * 10) + Math.floor(self.pos.z * 10)) % 2 === 0) ? 1 : -1;
    }
    const reach = Math.max(1.2, Number(self.reach) || 2.4);
    const goal = distance > reach * 0.85 ? 'approach' : 'strike';
    let moveX = nx, moveZ = nz;
    if (goal === 'approach') {
      // Un filo di lato, così non arriva in linea retta come un treno.
      if (distance > reach * 1.6) { moveX += -nz * 0.35 * this.strafe; moveZ += nx * 0.35 * this.strafe; }
    } else {
      // A portata: mezzi passi laterali e colpi quando il tempo è maturo.
      moveX = -nz * 0.25 * this.strafe; moveZ = nx * 0.25 * this.strafe;
      if (this.attackCd === 0) {
        this.pressed.add('attack');
        this.held.add('attack');
        this.attackCd = this.cfg.attack * (0.75 + ((distance * 11) % 1) * 0.6);
      }
      // Difesa minima: ogni tanto salta o scatta indietro per uscire dal colpo.
      if (distance < reach * 0.6 && ((self.pos.x * 3 + self.pos.z * 5) % 1) > 0.93) this.pressed.add('jump');
      if (distance > reach * 3 && this.attackCd === 0) this.pressed.add('dash');
    }
    // La direzione qui è nel mondo, ma Player.update legge i comandi come
    // relativi alla camera: senza questa conversione la CPU girata di lato
    // correrebbe di traverso. La matrice è la sua inversa, quindi si riusa.
    const yaw = Number(self.yaw) || 0;
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const camX = -cy * moveX + sy * moveZ;
    const camZ = sy * moveX + cy * moveZ;
    // Aggressività: i difficili accorciano, i facili restano larghi.
    const pull = this.cfg.aggression;
    const speed = Math.min(1, Number(this.cfg.speed) || 1);
    const length = Math.hypot(camX, camZ) || 1;
    this.move.x = (camX / length) * speed;
    this.move.y = (camZ / length) * speed;
    if (goal === 'approach' && pull < 0.7 && distance < reach * 1.1) { this.move.x *= 0.35; this.move.y *= 0.35; }
    return this;
  }

  movement() { return { ...this.move }; }

  hit(...codes) {
    for (const code of codes) {
      if (code === 'Space' && this.pressed.has('jump')) return true;
      if ((code === 'KeyE' || code === 'KeyF') && this.pressed.has('attack')) return true;
      if ((code === 'ShiftLeft' || code === 'ShiftRight') && this.pressed.has('dash')) return true;
    }
    return false;
  }

  down(...codes) {
    for (const code of codes) if (code === 'Space' && this.held.has('jump')) return true;
    return false;
  }

  endFrame() { this.pressed.clear(); }
}
