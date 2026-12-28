// Impostazioni generali: chiave di storage separata sia dal salvataggio della
// partita sia dalle preferenze della camera.
//
// Le preferenze della camera restano in src/camera-prefs.js perché le legge il
// motore a ogni fotogramma; qui vive il resto, cioè il carattere
// dell'interfaccia. Tenerle su due chiavi vuol dire che azzerare i progressi o
// importare un salvataggio non cambia il carattere di chi gioca, e viceversa.
//
// Nello stesso file vive la difficoltà dell'AI generale (src/difficulty.js): due
// preferenze, una chiave, così aprire le impostazioni una volta sola le salva
// tutte. La difficoltà del Duello Mandello non passa di qui: è una scelta della
// partita, non del gioco.
//
// Lo storage si passa come parametro per i test: in Node non c'è localStorage e
// la sua assenza non deve rompere il gioco.

import { DEFAULT_FONT_ID, fontById } from './fonts.js';
import { DEFAULT_DIFFICULTY, GAME_DIFFICULTIES, gameDifficulty } from './difficulty.js';

export const SETTINGS_KEY = 'grisbino3d:settings';

/** Le impostazioni di partenza, cioè quelle di chi apre il gioco la prima volta. */
export function defaultSettings() {
  return { font: DEFAULT_FONT_ID, difficulty: DEFAULT_DIFFICULTY };
}

/**
 * Legge le impostazioni. Un file assente, rotto o con un carattere che non
 * esiste più non è un errore: torna il carattere di serie. Un salvataggio
 * vecchio, scritto quando la difficoltà non esisteva, vale «normale».
 * @returns {{font: string, difficulty: string}}
 */
export function loadSettings(storage = globalThis.localStorage) {
  const fallback = defaultSettings();
  try {
    const raw = storage?.getItem?.(SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return { font: fontById(parsed?.font).id, difficulty: gameDifficulty(parsed?.difficulty).id };
  } catch {
    return fallback;
  }
}

/** Scrive le impostazioni intere e restituisce lo stato salvato. */
export function saveSettings(settings = {}, storage = globalThis.localStorage) {
  const state = { font: fontById(settings?.font).id, difficulty: gameDifficulty(settings?.difficulty).id };
  try {
    storage?.setItem?.(SETTINGS_KEY, JSON.stringify(state));
  } catch {
    // Storage pieno o negato: la scelta vale per questa sessione e basta.
  }
  return state;
}

/** Cambia solo il carattere e lascia il resto com'è. */
export function saveFont(id, storage = globalThis.localStorage) {
  const current = loadSettings(storage);
  return saveSettings({ ...current, font: id }, storage).font;
}

/** @returns {string} l'id del carattere salvato, sempre uno di quelli esistenti. */
export function loadFont(storage = globalThis.localStorage) {
  return loadSettings(storage).font;
}

/** Cambia solo la difficoltà dell'AI e lascia il resto com'è. */
export function saveDifficulty(id, storage = globalThis.localStorage) {
  const current = loadSettings(storage);
  return saveSettings({ ...current, difficulty: id }, storage).difficulty;
}

/** @returns {string} la difficoltà salvata, sempre una delle tre. */
export function loadDifficulty(storage = globalThis.localStorage) {
  return loadSettings(storage).difficulty;
}

/** Le tre difficoltà in ordine, per chi deve disegnare il pannello. */
export function difficultyChoices() {
  return Object.values(GAME_DIFFICULTIES);
}
