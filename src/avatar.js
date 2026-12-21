// Regola degli avatar: Grisbino gioca finché è in piedi. Quando esaurisce i
// cuori per colpa dei nemici, un amico già liberato prende il suo posto con tre
// cuori pieni. Se cadono tutti gli amici scesi in campo, Grisbino torna al
// comando con i cuori massimi: gli amici caduti restano fuori per tutta la zona.
// La caduta nel vuoto non attiva il cambio: lì si riparte dal checkpoint.
// Chi è rinchiuso in gabbia nella tappa corrente non è una riserva valida:
// liberarlo con sé stesso sarebbe un cortocircuito.

import { findFriend } from './levels.js';

export const AVATAR_HEARTS = 3;

/**
 * Ultimo amico liberato non ancora sceso in campo, esclusi i prigionieri della
 * tappa corrente.
 * @param {string[]} freedNames nomi nell'ordine di liberazione
 * @param {string[]} usedNames amici già usati come avatar in questo livello
 * @param {string[]} cagedNames nomi degli amici ancora in gabbia in questa tappa
 * @returns {{name:string,title:string,color:number,line:string}|null}
 */
export function pickReserve(freedNames, usedNames = [], cagedNames = []) {
  const used = new Set(Array.isArray(usedNames) ? usedNames : []);
  const caged = new Set(Array.isArray(cagedNames) ? cagedNames : []);
  const freed = Array.isArray(freedNames) ? freedNames : [];
  for (let i = freed.length - 1; i >= 0; i--) {
    const def = findFriend(freed[i]);
    if (def && !used.has(def.name) && !caged.has(def.name)) return def;
  }
  return null;
}

/**
 * Chiave della zona a cui appartiene un livello. Le cinque tappe di un blocco
 * condividono la stessa zona; ogni tappa dell'Archivio è zona a sé.
 */
export function zoneKeyFor(level) {
  if (!level) return '';
  return level.legacy ? `legacy:${level.id}` : `block:${level.blockIndex}`;
}

/**
 * Ingresso in una tappa: dice quanti amici sono già ko e se la zona riparte
 * piena. Gli amici caduti restano fuori per tutta la zona e tornano disponibili
 * solo entrando in una zona nuova o ripartendo dalla sua prima tappa.
 * @param {{level?:object, previousKey?:string, fallen?:string[]}} entry
 * @returns {{key:string, reset:boolean, fallen:string[]}}
 */
export function zoneEntry({ level = null, previousKey = '', fallen = [] } = {}) {
  const key = zoneKeyFor(level);
  // Una tappa dell'Archivio è zona a sé: si riparte sempre pieni.
  const start = Boolean(level) && (level.legacy === true || Number(level.levelInBlock) === 1);
  const list = Array.isArray(fallen) ? [...fallen] : [];
  const reset = start || !previousKey || previousKey !== key;
  return { key, reset, fallen: reset ? [] : list };
}

/**
 * Quanti amici liberati possono ancora entrare in campo: esclude chi è già
 * caduto nella zona e chi è in gabbia nella tappa corrente.
 */
export function reserveCount(freedNames, usedNames = [], cagedNames = []) {
  const used = new Set(Array.isArray(usedNames) ? usedNames : []);
  const caged = new Set(Array.isArray(cagedNames) ? cagedNames : []);
  const names = new Set(Array.isArray(freedNames) ? freedNames : []);
  let count = 0;
  for (const name of names) {
    if (used.has(name) || caged.has(name)) continue;
    if (findFriend(name)) count += 1;
  }
  return count;
}

/**
 * La squadra è a terra: nessuna riserva disponibile e almeno un amico già
 * caduto in questa tappa. Serve a distinguere «tutti gli amici sono ko» da
 * «non c'è ancora nessuno in squadra»: nel secondo caso la morte resta un
 * ritorno al checkpoint, non un game over.
 * @param {{used?:string[], freed?:string[], caged?:string[]}} state
 */
export function teamWiped({ used = [], freed = [], caged = [] } = {}) {
  const usedList = Array.isArray(used) ? used : [];
  if (!usedList.length) return false;
  return pickReserve(freed, usedList, caged) === null;
}

/**
 * Decide la morte per danno: prima la riserva, poi il ritorno di Grisbino.
 * `grisbino: true` significa che in campo deve rientrare il gatto, non un amico.
 * @returns {{reserve:object|null, hearts:number, grisbino:boolean}}
 */
export function deathOutcome(freedNames, usedNames, hpMax, cagedNames = []) {
  const reserve = pickReserve(freedNames, usedNames, cagedNames);
  if (reserve) return { reserve, hearts: AVATAR_HEARTS, grisbino: false };
  return { reserve: null, hearts: Math.max(1, Math.floor(Number(hpMax) || AVATAR_HEARTS)), grisbino: true };
}
