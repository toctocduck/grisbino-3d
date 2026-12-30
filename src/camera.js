import * as THREE from 'three';

export const CAMERA_DEFAULTS = Object.freeze({
  distance: 6.2,
  height: 2.7,
  basePitch: 0.45,
  yawLimit: 0.55,
  pitchMin: -0.18,
  pitchMax: 0.22,
  manualPause: 2.2,
  alignSpeed: 2.4,
  returnSpeed: 3.2,
  // Camera agganciata: la base insegue la faccia anche da fermo, e lo fa
  // decisa, altrimenti con la croce direzionale si cammina di traverso per
  // mezzo secondo a ogni cambio di direzione.
  stickSpeed: 7,
});

/**
 * Legge una spezzata di riferimento senza gradini.
 *
 * Si passa `[[x, y], ...]` in ordine di x crescente e la funzione restituisce
 * la y interpolata, con la curva addolcita agli estremi (smoothstep): così il
 * valore è continuo e anche la sua pendenza lo è. Fuori dagli estremi vale il
 * valore del primo o dell'ultimo punto. Prima di questa funzione le regole
 * erano a scalini: attraversare una soglia faceva saltare campo visivo e
 * distanza di colpo, e il salto si vedeva come uno scatto della telecamera.
 */
export function rampBetween(value, stops) {
  const x = Number(value);
  if (!Array.isArray(stops) || stops.length === 0) return x;
  if (!Number.isFinite(x)) return stops[0][1];
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  for (let index = 1; index < stops.length; index++) {
    const [x1, y1] = stops[index];
    if (x > x1) continue;
    const [x0, y0] = stops[index - 1];
    // Due punti alla stessa x sarebbero un gradino: si prende il secondo.
    if (x1 === x0) return y1;
    const t = (x - x0) / (x1 - x0);
    return y0 + (y1 - y0) * (t * t * (3 - 2 * t));
  }
  return last[1];
}

// Gli stessi numeri di prima, letti come spezzata invece che come scalini: 74
// gradi sul telefono stretto, 66 sul mezzo, 60 sullo schermo largo. Il passaggio
// da 74 a 66 avviene fra 0,7 e 0,95 di aspetto, quello da 66 a 60 fra 1,2 e 1,5:
// trascinare la finestra non fa più scattare l'obiettivo di otto gradi in un
// fotogramma, e i valori ai due capi sono quelli di sempre.
const FOV_STOPS = Object.freeze([[0.7, 74], [0.95, 66], [1.2, 66], [1.5, 60]]);
const DISTANCE_STOPS = Object.freeze([[0.7, 8.2], [0.95, 7.2], [1.2, 7.2], [1.5, CAMERA_DEFAULTS.distance]]);
// Inquadratura per la taglia del personaggio (gigante e piccolo dei codici):
// arretrare e salire in proporzione, non a scatti quando la taglia supera 1,2
// o scende sotto 0,8.
const SCALE_TOP = Object.freeze([[0.34, 0.8], [1, 1], [2.4, 1.35]]);
const SCALE_DISTANCE = Object.freeze([[0.34, 0.95], [1, 1], [2.4, 1.55]]);
const SCALE_HEIGHT = Object.freeze([[0.34, 1], [1, 1], [2.4, 1.7]]);

/**
 * Campo visivo del gioco per un dato aspetto della finestra: sul telefono la
 * finestra è più stretta, quindi il campo si allarga per inquadrare la stessa
 * cosa. La regola sta qui perché la usano il gioco e il duello: due copie dello
 * stesso numero divergono, e il duello deve guardare come un livello.
 */
export function fieldOfViewFor(aspect) {
  const a = Number(aspect);
  if (!Number.isFinite(a) || a <= 0) return 60;
  return rampBetween(a, FOV_STOPS);
}

/** Distanza della camera da dietro le spalle per lo stesso aspetto. */
export function followDistanceFor(aspect) {
  const a = Number(aspect);
  if (!Number.isFinite(a) || a <= 0) return CAMERA_DEFAULTS.distance;
  return rampBetween(a, DISTANCE_STOPS);
}

/**
 * Quanto allargare l'inquadratura per la taglia del personaggio.
 *
 * `top` è il fattore della quota nella vista dall'alto, `distance` e `height`
 * quelli del rig da dietro le spalle. A taglia normale valgono tutti 1, quindi
 * senza codici non cambia niente; con gigante e piccolo seguono la taglia senza
 * gradini, così la telecamera accompagna la crescita invece di scattare a metà.
 */
export function scaleFraming(scale) {
  const s = Math.max(0.05, Number(scale) || 1);
  return {
    top: rampBetween(s, SCALE_TOP),
    distance: rampBetween(s, SCALE_DISTANCE),
    height: rampBetween(s, SCALE_HEIGHT),
  };
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const damp = (current, target, speed, dt) => current + (target - current) * (1 - Math.exp(-speed * dt));

export function shortestAngle(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function wrapAngle(angle) {
  const turn = Math.PI * 2;
  return ((angle + Math.PI) % turn + turn) % turn - Math.PI;
}

export class ThirdPersonCamera {
  constructor(camera, options = {}) {
    this.camera = camera;
    this.options = { ...CAMERA_DEFAULTS, ...options };
    this.baseYaw = 0;
    this.manualYaw = 0;
    this.manualPitch = 0;
    this.idle = 0;
    this.position = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.initialized = false;
  }

  reset(playerPosition, heading = 0, sticky = false) {
    this.baseYaw = heading;
    this.manualYaw = 0;
    this.manualPitch = 0;
    this.idle = this.options.manualPause;
    this.initialized = false;
    this.update(playerPosition, heading, { x: 0, y: 0 }, 0, { yaw: 0, pitch: 0 }, false, false, sticky);
  }

  /**
   * @param {boolean} sticky camera agganciata: la base insegue la faccia anche
   *   da fermo e l'offset manuale di imbardata non esiste. La posizione resta
   *   smorzata, quindi il passaggio da libera ad agganciata è una giravolta
   *   breve e non uno scatto.
   */
  update(playerPosition, heading, movement, dt, swipe, charging = false, freeLook = false, sticky = false) {
    const options = this.options;
    const movingLongitudinally = Math.abs(movement.y) > 0.08;
    this.idle += dt;

    const hasSwipe = Math.abs(swipe.yaw) > 0.00001 || Math.abs(swipe.pitch) > 0.00001;
    const reach = (speed) => (dt > 0 ? 1 - Math.exp(-speed * dt) : 1);
    if (sticky) {
      // Con la croce direzionale non c'è un canale per girare la visuale: la
      // camera si mette dietro al personaggio e ci resta. L'inclinazione
      // manuale resta possibile (stick destro o mouse) ma senza scadenza,
      // perché qui non c'è una levetta che torna al centro.
      this.manualYaw = damp(this.manualYaw, 0, options.returnSpeed, dt);
      if (hasSwipe) this.manualPitch = clamp(this.manualPitch + swipe.pitch, options.pitchMin, options.pitchMax);
      this.baseYaw += shortestAngle(this.baseYaw, heading) * reach(options.stickSpeed);
    } else {
      if (hasSwipe) {
        this.manualYaw = freeLook
          ? wrapAngle(this.manualYaw + swipe.yaw)
          : clamp(this.manualYaw + swipe.yaw, -options.yawLimit, options.yawLimit);
        this.manualPitch = clamp(this.manualPitch + swipe.pitch, options.pitchMin, options.pitchMax);
        this.idle = 0;
      } else if (!freeLook && this.idle >= options.manualPause) {
        this.manualYaw = damp(this.manualYaw, 0, options.returnSpeed, dt);
        this.manualPitch = damp(this.manualPitch, 0, options.returnSpeed, dt);
      }

      // Mouse e stick destro tengono l'angolo scelto; il touch conserva il
      // riallineamento assistito, perché non ha un canale di look separato.
      if (!freeLook && (movingLongitudinally || charging) && !hasSwipe) {
        this.baseYaw += shortestAngle(this.baseYaw, heading) * (1 - Math.exp(-options.alignSpeed * dt));
      }
    }
    const yaw = freeLook && !sticky ? wrapAngle(this.baseYaw + this.manualYaw) : this.baseYaw + this.manualYaw;
    const pitch = clamp(options.basePitch + this.manualPitch, 0.12, 1.05);
    const horizontal = options.distance * Math.cos(pitch);
    const desired = new THREE.Vector3(
      playerPosition.x - Math.sin(yaw) * horizontal,
      playerPosition.y + options.height + Math.sin(pitch) * options.distance,
      playerPosition.z - Math.cos(yaw) * horizontal,
    );
    this.target.set(playerPosition.x, playerPosition.y + 1.25, playerPosition.z);
    if (!this.initialized) {
      this.position.copy(desired);
      this.initialized = true;
    } else {
      const follow = dt > 0 ? 1 - Math.exp(-8 * dt) : 1;
      this.position.lerp(desired, follow);
    }
    this.camera.position.copy(this.position);
    this.camera.lookAt(this.target);
    return { yaw, pitch, distance: options.distance };
  }
}
