// Il mirino del colpo a distanza: dove parte il colpo, non il centro dello
// schermo.
//
// Il tiro nasce dalla faccia del personaggio (`src/entities.js`, classe Shot) e
// va dove guarda lui, non dove guarda la camera: con il mouse si può girare
// l'inquadratura senza muovere Grisbino, quindi un mirino fermo al centro
// schermo sarebbe una bugia tutte le volte che la camera si scosta. Qui c'è il
// punto davanti al personaggio, all'altezza del tiro, e la conversione in pixel
// che serve al DOM. Forma e colore stanno nel CSS (#reticle): questo file non
// tocca né il DOM né three, così si prova con quattro numeri.

/** Quanti passi davanti al personaggio sta il mirino. */
export const RETICLE_DISTANCE = 10;
/**
 * Altezza del mirino sul suolo: la stessa da cui parte il colpo (0,95 sul
 * modello) più un dito, così la croce non finisce sulla schiena del gatto.
 */
export const RETICLE_HEIGHT = 1.05;

/**
 * Il punto del mondo che il mirino segna: davanti al personaggio secondo la sua
 * faccia, all'altezza del tiro. `facing` è l'angolo del gioco, 0 = avanti su Z.
 */
export function reticlePoint(player, options = {}) {
  const p = player?.p;
  if (!p) return null;
  const distance = Number.isFinite(options.distance) ? options.distance : RETICLE_DISTANCE;
  const height = Number.isFinite(options.height) ? options.height : RETICLE_HEIGHT;
  const facing = Number(player.facing) || 0;
  const x = Number(p.x) + Math.sin(facing) * distance;
  const y = Number(p.y) + height;
  const z = Number(p.z) + Math.cos(facing) * distance;
  if (![x, y, z].every(Number.isFinite)) return null;
  return { x, y, z };
}

/**
 * Da coordinate normalizzate della camera (quelle che escono da
 * `Vector3.project`) a pixel dello schermo, o `null` quando il mirino non ha
 * senso: dietro la camera, oltre il piano lontano o fuori dall'inquadratura.
 * Fuori campo si spegne invece di incollarsi al bordo, perché al bordo
 * direbbe una posizione che non è la sua.
 */
export function reticleScreen(ndc, width, height) {
  const x = Number(ndc?.x), y = Number(ndc?.y), z = Number(ndc?.z);
  const w = Number(width), h = Number(height);
  if (![x, y, z, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  // In three la profondità normalizzata va da -1 (piano vicino) a 1 (lontano);
  // un punto dietro la camera esce dal verso positivo e non ha pixel.
  if (!(z > -1 && z < 1)) return null;
  if (!(Math.abs(x) <= 1 && Math.abs(y) <= 1)) return null;
  return {
    x: Math.round((x * 0.5 + 0.5) * w),
    y: Math.round((-y * 0.5 + 0.5) * h),
  };
}

/**
 * Il mirino si vede solo quando il colpo esiste ed è il momento di usarlo:
 * dentro una partita, con la fondina consegnata, senza un pannello aperto.
 * Prima della fondina sarebbe una croce su un attacco che non c'è.
 */
export function reticleVisible({ playing = false, hasShot = false, blocked = false } = {}) {
  return playing === true && hasShot === true && blocked !== true;
}
