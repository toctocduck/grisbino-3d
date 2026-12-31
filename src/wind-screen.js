// La direzione del vento, letta sullo schermo.
//
// Il vento delle tappe spinge lungo X (src/player.js, `rules.wind`), e X è la
// profondità quando si guarda il livello di lato: nella laterale il gettito
// diventava una deriva verticale senza che niente lo dicesse, e l'HUD mostrava
// solo l'intensità. Qui la direzione si ruota con la stessa imbardata con cui si
// leggono i comandi (la stessa di src/damage.js), e diventa una parola che l'HUD
// può scrivere accanto al numero: la regola non cambia, cambia il fatto che si
// capisca da che parte spinge.
//
// Nessun three, nessun DOM: si prova con quattro numeri, come le altre funzioni
// pure del progetto.

/** Le quattro direzioni dello schermo, in parole. */
export const WIND_WORDS = Object.freeze({
  right: 'a destra', left: 'a sinistra', up: 'in alto', down: 'in basso',
});

/**
 * Direzione del vento in coordinate di schermo: x verso destra, y verso l'alto.
 *
 * @param {number} dirX componente X della spinta nel mondo
 * @param {number} dirZ componente Z della spinta nel mondo
 * @param {number} camYaw imbardata con cui si leggono i comandi
 * @returns {{x:number,y:number}|null} versore, o null se la spinta è nulla
 */
export function windScreenVector(dirX, dirZ, camYaw) {
  if (![dirX, dirZ, camYaw].every((value) => Number.isFinite(value))) return null;
  const length = Math.hypot(dirX, dirZ);
  if (length < 1e-6) return null;
  const sin = Math.sin(camYaw);
  const cos = Math.cos(camYaw);
  return Object.freeze({
    x: (-dirX * cos + dirZ * sin) / length,
    y: (dirX * sin + dirZ * cos) / length,
  });
}

/**
 * La parola della direzione. `gust` è il segno dell'intensità: una raffica
 * negativa spinge dalla parte opposta, e la parola deve dirlo.
 *
 * @returns {string} 'a destra' | 'a sinistra' | 'in alto' | 'in basso', o ''
 */
export function windScreenWord(dirX, dirZ, camYaw, gust = 1) {
  const sign = Number(gust) < 0 ? -1 : 1;
  const vector = windScreenVector(dirX * sign, dirZ * sign, camYaw);
  if (!vector) return '';
  if (Math.abs(vector.x) > Math.abs(vector.y)) {
    return vector.x > 0 ? WIND_WORDS.right : WIND_WORDS.left;
  }
  return vector.y >= 0 ? WIND_WORDS.up : WIND_WORDS.down;
}

/**
 * Come `windScreenWord`, leggendo però la regola della tappa: senza `windDir` il
 * vento spinge lungo +X, come nelle tappe della storia; con `windDir` spinge in
 * una direzione scelta (la corsa del giorno la ricava dal percorso).
 */
export function windScreenWordFor(rules, camYaw, gust = 1) {
  const dir = Number(rules?.windDir);
  const dirX = Number.isFinite(dir) ? Math.sin(dir) : 1;
  const dirZ = Number.isFinite(dir) ? Math.cos(dir) : 0;
  return windScreenWord(dirX, dirZ, Number(camYaw) || 0, gust);
}
