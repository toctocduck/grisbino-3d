// Vista dall'alto in stile GTA 2: la telecamera sta sopra il personaggio e
// guarda in picchiata, con l'avanti del personaggio rivolto verso l'alto dello
// schermo. Non è una seconda camera con collisioni: è la stessa camera del
// gioco, spostata in verticale, con il vettore `up` messo di traverso.
//
// Perché serve `up`: guardando dritto in basso la direzione di vista è
// (0, -1, 0) e l'alto dello schermo lo decide solo `camera.up`. Mettendo lì la
// direzione in cui è girato il personaggio, il mondo ruota sotto una croce che
// resta ferma: si preme avanti e si va verso l'alto dello schermo, come in GTA 2.
//
// Perché l'imbardata è smorzata e non istantanea: se la camera scattasse a ogni
// cambio di direzione, il mondo girerebbe di 90° in un fotogramma e la croce
// premuta sembrerebbe cambiare significato da sola. `dampYaw` insegue con una
// velocità massima, quindi un quarto di giro costa un quinto di secondo.
//
// Il resto della matematica è pura: niente three.js qui dentro, così la si può
// provare in Node senza stub della scena.

import { shortestAngle, wrapAngle } from './camera.js';

export const TOP_DEFAULTS = Object.freeze({
  // Quanto è alta la telecamera sul personaggio, in unità di mondo. Con il
  // campo visivo di 60° in verticale si vedono circa 27 unità di mondo, cioè
  // il ring intero e i nemici che stanno per arrivare addosso.
  height: 24,
  // Quanto la telecamera si sposta in avanti rispetto ai piedi: serve a
  // lasciare il personaggio un po' sotto il centro e vedere di più dove si va.
  lead: 3.2,
  // Velocità massima di rotazione, in radianti al secondo.
  turnRate: 7,
  minHeight: 12,
  maxHeight: 40,
});

/** Le due modalità. `spalla` è quella storica, dietro al personaggio. */
export const CAMERA_MODES = Object.freeze(['spalla', 'alto']);

/** Qualsiasi cosa non sia esattamente «alto» vale «spalla»: una preferenza rotta non rompe il gioco. */
export function normalizeCameraMode(value) {
  return value === 'alto' ? 'alto' : 'spalla';
}

const finite = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Posa della telecamera dall'alto.
 *
 * @param {object} input posizione del personaggio, imbardata della camera e
 *   altezza. `yaw` è l'imbardata del gioco: l'avanti è (sin yaw, cos yaw), la
 *   stessa convenzione di src/camera.js.
 * @returns {{position: {x:number,y:number,z:number}, target: {x:number,y:number,z:number}, up: {x:number,y:number,z:number}, forward: {x:number,y:number,z:number}, height: number}}
 *   `position` è sopra il personaggio, `target` è il punto inquadrato (i piedi,
 *   spostati in avanti di `lead`), `up` è l'avanti del personaggio.
 */
export function topPose(input = {}) {
  const yaw = finite(input.yaw);
  const height = clamp(finite(input.height, TOP_DEFAULTS.height), TOP_DEFAULTS.minHeight, TOP_DEFAULTS.maxHeight);
  const lead = clamp(finite(input.lead, TOP_DEFAULTS.lead), 0, TOP_DEFAULTS.height);
  const forwardX = Math.sin(yaw);
  const forwardZ = Math.cos(yaw);
  const centerX = finite(input.x) + forwardX * lead;
  const centerY = finite(input.y);
  const centerZ = finite(input.z) + forwardZ * lead;
  return {
    position: { x: centerX, y: centerY + height, z: centerZ },
    target: { x: centerX, y: centerY, z: centerZ },
    up: { x: forwardX, y: 0, z: forwardZ },
    forward: { x: forwardX, y: 0, z: forwardZ },
    height,
  };
}

/**
 * Imbardata della telecamera che insegue quella del personaggio.
 *
 * Lineare con un tetto di velocità invece che esponenziale: così il tempo di un
 * quarto di giro è costante e prevedibile (0,22 s con `turnRate` 7), mentre con
 * lo smorzamento esponenziale l'ultimo pezzo di giro si trascina.
 *
 * @param {number} current imbardata attuale della camera
 * @param {number} target imbardata del personaggio
 * @param {number} dt secondi passati
 * @param {number} [rate] radianti al secondo
 * @returns {number} nuova imbardata, già normalizzata in [-π, π]
 */
export function dampYaw(current, target, dt, rate = TOP_DEFAULTS.turnRate) {
  const from = finite(current);
  const to = finite(target);
  const step = clamp(finite(dt), 0, 0.25) * clamp(finite(rate, TOP_DEFAULTS.turnRate), 0, 40);
  if (!(step > 0)) return wrapAngle(from);
  const delta = shortestAngle(from, to);
  const turn = Math.sign(delta) * Math.min(Math.abs(delta), step);
  return wrapAngle(from + turn);
}
