// Regola degli avatar: Grisbino gioca finché è in piedi. Quando esaurisce i
// cuori per colpa dei nemici, un amico già liberato prende il suo posto con tre
// cuori pieni. Se cadono tutti gli amici scesi in campo, Grisbino torna al
// comando con i cuori massimi: gli amici restano fuori fino al livello dopo.
// La caduta nel vuoto non attiva il cambio: lì si riparte dal checkpoint.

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
 * Decide la morte per danno: prima la riserva, poi il ritorno di Grisbino.
 * `grisbino: true` significa che in campo deve rientrare il gatto, non un amico.
 * @returns {{reserve:object|null, hearts:number, grisbino:boolean}}
 */
export function deathOutcome(freedNames, usedNames, hpMax) {
  const reserve = pickReserve(freedNames, usedNames);
  if (reserve) return { reserve, hearts: AVATAR_HEARTS, grisbino: false };
  return { reserve: null, hearts: Math.max(1, Math.floor(Number(hpMax) || AVATAR_HEARTS)), grisbino: true };
}
