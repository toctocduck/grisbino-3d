// Regola degli avatar: Grisbino gioca da solo finché è in piedi. Quando esaurisce
// i cuori per colpa dei nemici, un amico già liberato prende il suo posto con tre
// cuori pieni. La caduta nel vuoto non attiva il cambio: lì si riparte dal
// checkpoint con lo stesso personaggio.

import { findFriend } from './levels.js';

export const AVATAR_HEARTS = 3;

/**
 * Ultimo amico liberato non ancora sceso in campo.
 * @param {string[]} freedNames nomi nell'ordine di liberazione
 * @param {string[]} usedNames amici già usati come avatar in questo livello
 * @returns {{name:string,title:string,color:number,line:string}|null}
 */
export function pickReserve(freedNames, usedNames = []) {
  const used = new Set(Array.isArray(usedNames) ? usedNames : []);
  const freed = Array.isArray(freedNames) ? freedNames : [];
  for (let i = freed.length - 1; i >= 0; i--) {
    const def = findFriend(freed[i]);
    if (def && !used.has(def.name)) return def;
  }
  return null;
}

/**
 * Decide la morte per danno: riserva disponibile oppure recupero dei cuori.
 * @returns {{reserve:object|null, hearts:number}}
 */
export function deathOutcome(freedNames, usedNames, hpMax) {
  const reserve = pickReserve(freedNames, usedNames);
  if (reserve) return { reserve, hearts: AVATAR_HEARTS };
  return { reserve: null, hearts: Math.max(1, Math.floor(Number(hpMax) || AVATAR_HEARTS)) };
}
