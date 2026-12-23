// Preferenza della camera agganciata: chiave separata dal salvataggio della
// partita. Una nuova partita o un salvataggio importato non devono spegnere
// un'impostazione di comodità, e la preferenza deve valere anche al primo
// avvio, prima che esista un progresso.
//
// Lo storage si passa come parametro per poterlo sostituire nei test: in Node
// non c'è localStorage, e la mancanza di storage non deve rompere il gioco.

export const CAMERA_PREF_KEY = 'grisbino3d:camera';

/** @returns {boolean} true se la camera agganciata è accesa; assente o rotto = spenta. */
export function loadCameraSticky(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(CAMERA_PREF_KEY);
    if (!raw) return false;
    return JSON.parse(raw)?.sticky === true;
  } catch {
    return false;
  }
}

/** Scrive la preferenza e restituisce lo stato salvato. */
export function saveCameraSticky(on, storage = globalThis.localStorage) {
  const sticky = on === true;
  try {
    storage?.setItem?.(CAMERA_PREF_KEY, JSON.stringify({ sticky }));
  } catch {
    // Storage pieno o negato: la scelta vale per questa sessione e basta.
  }
  return sticky;
}
