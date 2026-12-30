// Lettura del salvataggio rapido, quello che vive in localStorage.
//
// Prima questa roba stava nel bootstrap dentro un `try { ... } catch { }`: se il
// dato salvato era rotto, il gioco ripartiva dalla prima lezione senza dire
// niente, e il primo salvataggio successivo sovrascriveva la partita vecchia.
// Due difetti in uno: il giocatore credeva di aver perso tutto per un bug, e la
// copia rotta spariva prima che si potesse recuperarla.
//
// Qui la lettura restituisce sempre un risultato con due campi: `progress` da
// usare e `issue`, che è null quando è andato tutto bene. Chi chiama decide
// come dirlo; il testo pronto sta in `saveIssueText`. Il dato illeggibile non si
// butta: resta in memoria sotto una chiave sua, così un recupero manuale è
// ancora possibile anche dopo che la partita nuova ha salvato.
import { newGameProgress, normalizeProgress } from './progression.js';

/** Chiave della partita in corso: la stessa che scrive `persist`. */
export const SAVE_KEY = 'grisbino3d:v1';
/** Dove finisce la copia di un salvataggio che non si legge. */
export const SAVE_BACKUP_KEY = `${SAVE_KEY}:illeggibile`;

/**
 * Copia un salvataggio illeggibile accanto all'originale.
 * @returns {boolean} vero se la copia è stata scritta.
 */
export function keepBrokenSave(storage, text) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  if (typeof text !== 'string' || !text) return false;
  try {
    storage.setItem(SAVE_BACKUP_KEY, text);
    return true;
  } catch {
    // Memoria piena o negata: la copia non c'è, ma la partita deve partire.
    return false;
  }
}

/**
 * Legge la partita salvata.
 *
 * @param {Storage|null} storage di norma localStorage.
 * @returns {{progress: object, issue: {kind: 'unreadable'|'storage', detail: string}|null}}
 */
export function loadSave(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== 'function') {
    // Nessuna memoria disponibile: si gioca lo stesso, ma i progressi non
    // sopravvivono alla chiusura, e questo va detto invece di scoprirlo dopo.
    return { progress: newGameProgress(), issue: { kind: 'storage', detail: 'nessuna memoria disponibile' } };
  }
  let stored = null;
  try {
    stored = storage.getItem(SAVE_KEY);
  } catch (error) {
    return { progress: newGameProgress(), issue: { kind: 'storage', detail: String(error?.message || error) } };
  }
  // Nessun salvataggio vuol dire partita nuova: Grisbino scalzo, senza basso e
  // senza fondina, come nella prima lezione di Marie Antoine.
  if (!stored) return { progress: newGameProgress(), issue: null };
  try {
    return { progress: normalizeProgress(JSON.parse(stored)), issue: null };
  } catch (error) {
    keepBrokenSave(storage, stored);
    return { progress: newGameProgress(), issue: { kind: 'unreadable', detail: String(error?.message || error) } };
  }
}

/** Riga da mostrare al giocatore per un problema di lettura o di memoria. */
export function saveIssueText(issue) {
  if (!issue) return '';
  if (issue.kind === 'storage') {
    return 'Il browser non lascia salvare i progressi: si gioca lo stesso, ma alla chiusura si riparte da capo. Succede in navigazione privata o con la memoria piena.';
  }
  return 'Il salvataggio in memoria era illeggibile: la partita è ripartita dalla prima lezione, e la copia rotta è rimasta in memoria. Se hai un file .grisb, caricalo da Salvataggi.';
}
