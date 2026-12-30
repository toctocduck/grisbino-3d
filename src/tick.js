// Passo fisso del gioco: il tempo di un fotogramma spezzato in passi corti.
//
// Prima il ciclo tagliava il delta a 1/30 e basta: sotto i 30 fps il mondo
// rallentava davvero, perché il tempo perso non veniva recuperato. A 20 fps la
// simulazione avanzava ai due terzi del tempo vero, a 15 fps a metà, e i comandi
// sembravano pesanti. Qui il tempo si spezza in passi da 1/60 al massimo: la
// velocità resta quella vera e nessun passo è lungo abbastanza da attraversare
// un collider con la carica (17 unità al secondo per 1/60 fa 0,28, il collider
// più sottile del gioco è 0,546).
//
// Le funzioni sono pure: il ciclo in `main.js` decide quando chiamarle, i test
// possono contarli senza un browser.

/** Oltre questo il tempo non si recupera: è una scheda in background, non un rallentamento. */
export const MAX_FRAME_SECONDS = 1 / 10;
/** Il passo del gioco: sessanta passi al secondo, qualunque sia il refresh. */
export const FIXED_STEP_SECONDS = 1 / 60;

/**
 * Il delta di un fotogramma in secondi, già limitato.
 * @param {number} elapsed secondi passati dall'ultimo fotogramma
 * @returns {number} secondi da simulare, fra 0 e MAX_FRAME_SECONDS
 */
export function frameSeconds(elapsed) {
  const value = Number(elapsed);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(value, MAX_FRAME_SECONDS);
}

/**
 * Il tempo diviso in passi uguali, ognuno non più lungo di FIXED_STEP_SECONDS.
 * La somma è esattamente `seconds`, quindi un fotogramma lento non perde niente
 * e non raddoppia niente.
 * @param {number} seconds tempo da simulare
 * @returns {number[]} passi, dal più lungo al più corto solo nell'ultimo
 */
export function substeps(seconds) {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total <= 0) return [];
  const count = Math.max(1, Math.ceil(total / FIXED_STEP_SECONDS - 1e-9));
  const step = total / count;
  return Array.from({ length: count }, () => step);
}
