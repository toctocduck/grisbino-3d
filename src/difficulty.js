// Difficoltà dell'AI generale del gioco.
//
// Un solo numero non basta a descrivere un mostro più o meno pericoloso: qui
// ogni profilo è una manciata di fattori, ognuno applicato dove serve davvero e
// non come moltiplicatore globale sul danno. Cambiare la difficoltà cambia
// quanto lontano un nemico si accorge di te, quanto stringe quando ti ha visto,
// quanto aspetta un boss prima di ripartire e quanto dura l'avviso del colpo.
//
// Quello che NON cambia: i punti di salute, il danno dei colpi, la salute del
// giocatore. Una difficoltà che toglie vite sarebbe una punizione, non un'AI;
// qui si muove il comportamento, non l'aritmetica delle barre.
//
// La difficoltà del Duello Mandello è un'altra cosa e vive in src/duel.js: due
// giocatori sullo stesso PC non devono dipendere da come è tarata la storia.
//
// Il modulo è puro: nessun DOM, nessuno storage. Chi legge le impostazioni è
// src/settings.js, chi applica i fattori sono entities.js e i suoi boss.

export const GAME_DIFFICULTY_IDS = Object.freeze(['facile', 'normale', 'duro']);

/** Chi non ha mai toccato niente gioca così: è il gioco come era prima. */
export const DEFAULT_DIFFICULTY = 'normale';

/**
 * I tre profili. I numeri sono fattori, quindi 1 è «come sempre»:
 *   sight      raggio in cui il nemico nota il giocatore (9 unità per 1)
 *   chase      spinta dell'inseguimento, sommata al passo normale
 *   speed      passo dei nemici, inseguimento e giro di ronda compresi
 *   bossRest   pausa di un boss fra un colpo e l'altro
 *   bossSpeed  passo del boss mentre inseguimento, posa e recupero
 *   windup     durata dell'avviso prima del colpo (più alto = più tempo per schivare)
 */
export const GAME_DIFFICULTIES = Object.freeze({
  facile: Object.freeze({
    id: 'facile', label: 'Facile',
    note: 'I nemici ti notano da vicino e stringono piano. I boss aspettano prima di attaccare e il loro colpo si vede arrivare.',
    sight: 0.65, chase: 0.78, speed: 0.85, bossRest: 1.5, bossSpeed: 0.9, windup: 1.25,
  }),
  normale: Object.freeze({
    id: 'normale', label: 'Normale',
    note: 'La taratura di sempre: nessun fattore toccato. È il gioco come l’hai conosciuto finora.',
    sight: 1, chase: 1, speed: 1, bossRest: 1, bossSpeed: 1, windup: 1,
  }),
  duro: Object.freeze({
    id: 'duro', label: 'Difficile',
    note: 'I nemici ti vedono da lontano e ti stanno addosso. I boss ripartono prima e l’avviso del colpo è più corto.',
    sight: 1.45, chase: 1.35, speed: 1.12, bossRest: 0.68, bossSpeed: 1.12, windup: 0.75,
  }),
});

/**
 * Un profilo per id, sempre uno valido: un salvataggio con un id sparito non
 * deve lasciare il gioco senza difficoltà.
 * @param {string} id
 */
export function gameDifficulty(id) {
  return GAME_DIFFICULTIES[id] || GAME_DIFFICULTIES[DEFAULT_DIFFICULTY];
}

/**
 * Il profilo da applicare in partita. Accetta un id, lo stato del gioco (che ha
 * `difficulty`) o niente: chi chiama non deve sapere dove sta la verità.
 * @param {string|{difficulty?:string}|null|undefined} source
 */
export function tuneFor(source) {
  if (typeof source === 'string') return gameDifficulty(source);
  return gameDifficulty(source?.difficulty);
}

/** Il profilo successivo nell'ordine dei tre: comodo per un pulsante unico. */
export function nextGameDifficulty(id) {
  const current = GAME_DIFFICULTY_IDS.indexOf(gameDifficulty(id).id);
  return GAME_DIFFICULTY_IDS[(current + 1) % GAME_DIFFICULTY_IDS.length];
}

/** Riga da mostrare nel pannello: nome e cosa cambia, in una frase sola. */
export function difficultyLine(id) {
  const preset = gameDifficulty(id);
  return `${preset.label}: ${preset.note}`;
}
