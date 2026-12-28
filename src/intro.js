// Zona 0: le regole della lezione, in funzioni pure.
//
// Stanno qui e non in main.js perché main.js tocca il DOM appena importato,
// quindi un test non può leggerne una funzione. Queste tre invece si provano
// senza browser: quanti stivali ha addosso Grisbino all'inizio della lezione,
// dove finisce lo stivale da raccogliere, quale sogno accende la lezione.

import { setDreamStyle } from './dream.js';

/** Le cinque lezioni, in ordine. Serve a tradurre `levelInBlock` in un numero. */
export const INTRO_LESSONS = [1, 2, 3, 4];

/**
 * Stivali addosso all'inizio di una lezione: N-1 nella lezione N.
 *
 * Il conteggio è quello della lezione, non quello del salvataggio: chi arriva
 * con un profilo vecchio (o con il codice `grimaldello`, che mette `boots: 4`)
 * deve comunque cominciare scalzo, altrimenti la prima lezione non racconta
 * niente e il modello non cambia mai.
 */
export function bootsShownFor(def, progress) {
  const total = Math.max(0, Math.min(4, Math.floor(Number(progress?.boots) || 0)));
  if (def?.tutorial !== true) return total;
  // La lezione N si gioca con N-1 stivali. La quinta non ne dà: si gioca con
  // tutti e quattro, quindi il tetto è il numero di stivali, non la lezione.
  const lesson = Math.max(1, Math.min(5, Math.floor(Number(def.levelInBlock) || 1)));
  return Math.min(total, Math.min(4, lesson - 1));
}

/** Stivali addosso subito dopo aver raccolto quello della lezione N. */
export function bootsAfterPickup(def, progress, order) {
  const picked = Math.max(1, Math.min(4, Math.floor(Number(order) || 1)));
  const total = Math.max(picked, Math.max(0, Math.min(4, Math.floor(Number(progress?.boots) || 0))));
  if (def?.tutorial !== true) return total;
  const lesson = Math.max(1, Math.min(5, Math.floor(Number(def.levelInBlock) || 1)));
  return Math.min(4, Math.max(picked, lesson));
}

/**
 * Dove finisce lo stivale: sull'ultima piattaforma del sentiero, cioè quella
 * subito prima dell'arena del portale. `rules.bootAt` può essere la parola
 * `'last'` oppure una frazione del percorso, per i livelli che vorranno un
 * punto diverso; senza indicazione vale l'ultima piattaforma.
 */
export function bootSlotFor(rules, pathLength) {
  const length = Math.max(0, Math.floor(Number(pathLength) || 0));
  if (!length) return -1;
  const at = rules?.bootAt;
  if (at === 'last' || at == null) return length - 1;
  const fraction = Math.min(1, Math.max(0, Number(at) || 0.8));
  return Math.min(length - 1, Math.max(0, Math.round(fraction * (length - 1))));
}

/** Il sogno della lezione, o niente fuori dalla zona 0. */
export function applyDreamMood(def) {
  const style = def?.tutorial === true && def.dream ? def.dream : null;
  return setDreamStyle(style);
}

/** Testo per la scheda della lezione: quanti stivali e cosa cambia. */
export function bootStageLabel(count) {
  const boots = Math.max(0, Math.min(4, Math.floor(Number(count) || 0)));
  if (boots === 0) return 'Scalzo';
  if (boots === 1) return 'Uno stivale: per ora è solo moda';
  if (boots === 2) return 'Due stivali: TURBO attivo';
  if (boots === 3) return 'Tre stivali: manca un piede';
  return 'Quattro stivali: completo';
}
