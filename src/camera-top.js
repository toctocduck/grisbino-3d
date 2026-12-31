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
// Il mouse gira comunque l'inquadratura, e il perno del giro è il personaggio:
// `orbitYaw` accumula lo spostamento del mouse in uno scarto, `topViewYaw` lo
// somma all'imbardata inseguita, e `topPose` sposta la telecamera a partire dai
// piedi del personaggio. Lo scarto è relativo e non assoluto: chi non tocca il
// mouse non perde l'inseguimento della faccia, chi lo tocca guarda il mondo da
// un altro lato senza che il personaggio si sposti dal centro dello schermo.
//
// Il resto della matematica è pura: niente three.js qui dentro, così la si può
// provare in Node senza stub della scena.

import { shortestAngle, wrapAngle } from './camera.js';

export const TOP_DEFAULTS = Object.freeze({
  // Quanto è alta la telecamera sul personaggio, in unità di mondo. Con il
  // campo visivo di 60° in verticale si vedono circa 19 unità di mondo: il
  // gatto occupa più schermo, e si vedono comunque il ring e chi sta per
  // arrivare addosso. Era 24/27,7 e la vista sembrava tirata indietro.
  height: 16.5,
  // Quante unità di mondo si vogliono vedere in verticale. Il telefono allarga
  // il campo visivo (74° quando lo schermo è stretto), quindi la quota si
  // ricalcola da qui: altrimenti dall'alto il telefono vedrebbe un'area quasi
  // doppia di quella del desktop, e il personaggio sembrerebbe una formica.
  reach: 19,
  // Quanto la telecamera si sposta in avanti rispetto ai piedi: serve a
  // lasciare il personaggio un po' sotto il centro e vedere di più dove si va.
  // Resta la stessa frazione dell'area inquadrata, così accorciando la vista
  // il personaggio non scivola verso il bordo.
  lead: 2.2,
  // Velocità massima di rotazione, in radianti al secondo.
  turnRate: 7,
  minHeight: 12,
  // Tetto di sicurezza: con `reach` più corto la quota normale sta a 16,5, e
  // 40 non serviva più. Serve solo a impedire che un fov assurdo porti la
  // telecamera a mezzo chilometro.
  maxHeight: 30,
});

/**
 * L'elenco delle viste e la normalizzazione dei loro nomi vivono in
 * src/camera-views.js, insieme alle due viste nuove. Qui restano i nomi
 * storici, perché questo file è nato con la sola vista dall'alto e il resto del
 * codice li conosce così: rinominarli avrebbe voluto dire toccare mezza
 * partita per un cambio di parola.
 */
export { VIEW_IDS as CAMERA_MODES, normalizeViewMode as normalizeCameraMode } from './camera-views.js';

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
 * Quota che tiene costante l'area inquadrata al variare del campo visivo.
 *
 * In three.js il campo visivo è verticale: l'altezza visibile a terra è
 * `2 × quota × tan(fov / 2)`, quindi la quota va divisa per la tangente per
 * vedere sempre la stessa striscia di mondo. Restano i limiti della posa, così
 * un fov assurdo non porta la telecamera dentro la testa del personaggio.
 *
 * @param {number} [fov] campo visivo in gradi (quello della camera)
 * @param {number} [reach] unità di mondo da vedere in verticale
 * @returns {number} quota in unità di mondo
 */
export function topHeightFor(fov = 60, reach = TOP_DEFAULTS.reach) {
  const half = (clamp(finite(fov, 60), 30, 110) * Math.PI) / 360;
  const height = finite(reach, TOP_DEFAULTS.reach) / (2 * Math.tan(half));
  return clamp(height, TOP_DEFAULTS.minHeight, TOP_DEFAULTS.maxHeight);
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

/**
 * Giro manuale dell'inquadratura, accumulato dal mouse.
 *
 * L'offset non è un'imbardata assoluta ma uno scarto rispetto a quella del
 * personaggio: la vista continua a inseguire la faccia, e il mouse sposta il
 * punto di osservazione intorno al personaggio, che resta il perno. Tenere lo
 * scarto invece dell'angolo serve a non perdere l'inseguimento: chi non tocca
 * il mouse non vede nessuna differenza rispetto a prima.
 *
 * @param {number} current scarto attuale, in radianti
 * @param {number} delta movimento del mouse nel fotogramma (quello di `input.yaw`)
 * @returns {number} scarto nuovo, normalizzato in [-π, π]
 */
export function orbitYaw(current, delta = 0) {
  return wrapAngle(finite(current) + finite(delta));
}

/**
 * Imbardata con cui si guarda il personaggio: quella inseguita più lo scarto
 * del mouse. Il perno resta il personaggio, perché `topPose` sposta la
 * telecamera a partire da lui, non dall'origine del mondo.
 *
 * @param {number} yaw imbardata inseguita (quella del personaggio, smorzata)
 * @param {number} [orbit] scarto accumulato dal mouse
 * @returns {number} imbardata della vista, normalizzata in [-π, π]
 */
export function topViewYaw(yaw, orbit = 0) {
  return wrapAngle(finite(yaw) + finite(orbit));
}
