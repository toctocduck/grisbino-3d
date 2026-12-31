// Preferenze della camera: chiave separata dal salvataggio della partita. Una
// nuova partita o un salvataggio importato non devono spegnere un'impostazione
// di comodità, e la preferenza deve valere anche al primo avvio, prima che
// esista un progresso.
//
// Lo storage si passa come parametro per poterlo sostituire nei test: in Node
// non c'è localStorage, e la mancanza di storage non deve rompere il gioco.
//
// Il file conserva due cose nello stesso oggetto: `sticky` (la centratura
// automatica, cioè la camera che resta dietro al personaggio) e `mode` (la
// visuale: «spalla», «alto», «due-d», «iso»). Sono indipendenti: le altre tre
// viste non hanno bisogno della centratura, che serve alla croce direzionale.
// Un oggetto scritto da una versione vecchia ha solo `sticky`, quindi la
// visuale mancante vale «spalla» e chi aggiorna non si trova l'inquadratura
// ribaltata senza averla chiesta. Un `mode` sconosciuto vale «spalla» per la
// stessa ragione: una preferenza rotta non deve rompere il gioco.

import { normalizeViewMode } from './camera-views.js';

export const CAMERA_PREF_KEY = 'grisbino3d:camera';

/**
 * Legge entrambe le preferenze.
 * @returns {{sticky: boolean, mode: 'spalla'|'alto'|'due-d'|'iso'}}
 */
export function loadCameraPrefs(storage = globalThis.localStorage) {
  const fallback = { sticky: false, mode: 'spalla' };
  try {
    const raw = storage?.getItem?.(CAMERA_PREF_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      sticky: parsed?.sticky === true,
      mode: normalizeViewMode(parsed?.mode),
    };
  } catch {
    return fallback;
  }
}

/** Scrive entrambe le preferenze e restituisce lo stato salvato. */
export function saveCameraPrefs(prefs = {}, storage = globalThis.localStorage) {
  const state = {
    sticky: prefs?.sticky === true,
    mode: normalizeViewMode(prefs?.mode),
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

/** @returns {'spalla'|'alto'|'due-d'|'iso'} visuale; assente o sconosciuta = «spalla». */
export function loadCameraMode(storage = globalThis.localStorage) {
  return loadCameraPrefs(storage).mode;
}

/** Scrive la modalità lasciando intatto l'aggancio. */
export function saveCameraMode(mode, storage = globalThis.localStorage) {
  const current = loadCameraPrefs(storage);
  return saveCameraPrefs({ ...current, mode }, storage).mode;
}
