// Camera agganciata («sticky»): la telecamera resta dietro al personaggio e gira
// con lui, così anche con una croce direzionale, senza stick destro e senza
// mouse, si può puntare quello che si vuole attaccare: si preme la direzione in
// cui sta il boss sullo schermo, si cammina, e la camera si rimette alle spalle.
//
// Il punto delicato è l'input. Se la direzione premuta restasse relativa alla
// camera mentre la camera gira, il movimento inseguirebbe la visuale che
// inseguirebbe il movimento: il personaggio curverebbe fino a girare in tondo
// su un cerchio di pochi metri. Quindi la direzione premuta si aggancia
// all'imbardata della camera nel momento in cui la croce cambia settore e resta
// ferma finché non cambia: si cammina dritti, la camera si mette dietro, e la
// direzione premuta punta dove si guarda.
//
// Un settore è un ottavo di giro: la croce ne produce otto distinti, una levetta
// analogica li attraversa mentre si muove, e in entrambi i casi cambiare settore
// vuol dire cambiare direzione voluta.

export const STICK_SECTORS = 8;
export const STICK_DEADZONE = 0.2;
/** Fuori dagli otto settori: nessuna direzione premuta. */
export const STICK_IDLE = -1;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Settore di input (0 = avanti, 2 = destra, 4 = indietro, 6 = sinistra). */
export function sectorOf(move) {
  const x = Number(move?.x) || 0;
  const y = Number(move?.y) || 0;
  if (Math.hypot(x, y) < STICK_DEADZONE) return STICK_IDLE;
  const step = (Math.PI * 2) / STICK_SECTORS;
  const index = Math.round(Math.atan2(x, y) / step) % STICK_SECTORS;
  return (index + STICK_SECTORS) % STICK_SECTORS;
}

/** Direzione in gradi del settore, utile ai test e alla documentazione. */
export function sectorHeading(sector) {
  if (sector === STICK_IDLE) return null;
  return (Math.round(sector) % STICK_SECTORS) * (360 / STICK_SECTORS);
}

/**
 * Ancora fra input e camera. `yawFor` va chiamata una volta per fotogramma
 * quando la camera agganciata è accesa: restituisce l'imbardata con cui
 * leggere l'input, che cambia solo quando cambia il settore premuto.
 */
export class StickyAim {
  constructor() {
    this.sector = STICK_IDLE;
    this.yaw = 0;
    this.ready = false;
  }

  /** Si riparte dalla camera attuale: usata al via, al respawn e allo spegnimento. */
  reset(camYaw = 0) {
    this.sector = STICK_IDLE;
    this.yaw = Number(camYaw) || 0;
    this.ready = true;
    return this.yaw;
  }

  /** @returns {number} imbardata da passare a cameraRelativeMovement */
  yawFor(camYaw, move) {
    const sector = sectorOf(move);
    if (!this.ready || sector !== this.sector) {
      this.ready = true;
      this.sector = sector;
      // Una croce tiene il settore finché non la si lascia, quindi questa
      // scrittura avviene al cambio di direzione e non a ogni fotogramma.
      this.yaw = Number(camYaw) || 0;
    }
    return this.yaw;
  }

  /** Quanto la camera è lontana dall'essere dietro (radianti, 0 = perfetta). */
  offsetFrom(camYaw) {
    return clamp(Math.abs(Math.atan2(Math.sin((Number(camYaw) || 0) - this.yaw), Math.cos((Number(camYaw) || 0) - this.yaw))), 0, Math.PI);
  }
}
