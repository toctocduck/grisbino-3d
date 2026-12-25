// Preferenze della camera: chiave separata dal salvataggio della partita. Una
// nuova partita o un salvataggio importato non devono spegnere un'impostazione
// di comodità, e la preferenza deve valere anche al primo avvio, prima che
// esista un progresso.
//
// Lo storage si passa come parametro per poterlo sostituire nei test: in Node
// non c'è localStorage, e la mancanza di storage non deve rompere il gioco.
//
// Il file conserva due cose nello stesso oggetto: `sticky` (la camera che resta
// dietro al personaggio) e `mode` («spalla» o «alto»). Sono indipendenti: la
// vista dall'alto non ha bisogno dell'aggancio, che serve alla croce
// direzionale. Un oggetto scritto da una versione vecchia ha solo `sticky`,
// quindi la modalità mancante vale «spalla» e chi aggiorna non si trova la
// visuale ribaltata senza averla chiesta.

import { normalizeCameraMode } from './camera-top.js';

export const CAMERA_PREF_KEY = 'grisbino3d:camera';

/**
 * Legge entrambe le preferenze.
 * @returns {{sticky: boolean, mode: 'spalla'|'alto'}}
 */
export function loadCameraPrefs(storage = globalThis.localStorage) {
  const fallback = { sticky: false, mode: 'spalla' };
  try {
    const raw = storage?.getItem?.(CAMERA_PREF_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      sticky: parsed?.sticky === true,
      mode: normalizeCameraMode(parsed?.mode),
    };
  } catch {
    return fallback;
  }
}

/** Scrive entrambe le preferenze e restituisce lo stato salvato. */
export function saveCameraPrefs(prefs = {}, storage = globalThis.localStorage) {
  const state = {
    sticky: prefs?.sticky === true,
    mode: normalizeCameraMode(prefs?.mode),
  };
  try {
    storage?.setItem?.(CAMERA_PREF_KEY, JSON.stringify(state));
  } catch {
    // Storage pieno o negato: la scelta vale per questa sessione e basta.
  }
  return state;
}

/** @returns {boolean} true se la camera agganciata è accesa; assente o rotto = spenta. */
export function loadCameraSticky(storage = globalThis.localStorage) {
  return loadCameraPrefs(storage).sticky;
}

/** Scrive la preferenza dell'aggancio lasciando intatta la modalità. */
export function saveCameraSticky(on, storage = globalThis.localStorage) {
  const current = loadCameraPrefs(storage);
  return saveCameraPrefs({ ...current, sticky: on === true }, storage).sticky;
}

/** @returns {'spalla'|'alto'} modalità della camera; assente o sconosciuta = «spalla». */
export function loadCameraMode(storage = globalThis.localStorage) {
  return loadCameraPrefs(storage).mode;
}

/** Scrive la modalità lasciando intatto l'aggancio. */
export function saveCameraMode(mode, storage = globalThis.localStorage) {
  const current = loadCameraPrefs(storage);
  return saveCameraPrefs({ ...current, mode }, storage).mode;
}
