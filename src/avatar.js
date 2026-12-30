// Regola degli avatar, per specie. I gatti (Grisbino, Brisé, Paolone) hanno
// sette vite; gli altri amici ne hanno tre; i robot (ChatGippitì) non hanno
// cuori, hanno una carica: sono immuni ai colpi, la batteria si scarica a ogni
// attacco subito e a zero restano fermi cinque secondi a ricaricare. Grisbino è
// il gatto di partenza e il più solido: la sua barra vale tre punti, quella
// degli altri gatti due, quindi per loro ogni colpo normale costa mezza vita e
// un colpo di boss una vita intera. Le vite non si ricaricano a ogni tappa: si
// consumano fino all'ultima, e solo il passaggio a una tappa nuova ne restituisce
// una (sette all'ingresso in zona, poi le rimaste più una, con la barra piena).
// Quando finiscono, entra un amico già liberato in questa zona, con le vite della
// sua specie, e chi è caduto non torna più: la fila scende soltanto. Quando cade
// anche l'ultimo amico la partita è chiusa e la zona riparte dalla sua prima
// tappa. Chi è rinchiuso in gabbia nella tappa corrente non è una riserva
// valida: liberarlo con sé stesso sarebbe un cortocircuito. La caduta nel vuoto
// costa una vita a gatti e amici, mentre un robot si spegne per sempre.
//
// Una sola zona non comincia con Grisbino in campo: la zona 7 mette il gattone
// in gabbia nella prima tappa e dà il comando a Stefano, che è un amico come gli
// altri (tre cuori, tre vite) ma si presenta all'ingresso della zona. Chi
// comincia non cambia le regole di chi sostituisce: dopo un ko entra l'ultimo
// liberato, e se è Grisbino si gioca Grisbino.

import { findFriend } from './levels.js';

/** Le sette vite dei gatti, una volta per zona. */
export const CAT_LIVES = 7;
/** Le sette vite di Grisbino, che è il gatto di partenza. */
export const GRISBINO_LIVES = CAT_LIVES;
/** Cuori degli amici che non sono né gatti né robot. */
export const FRIEND_LIVES = 3;
/** Nome storico dei cuori di un amico, tenuto per i moduli che lo importano. */
export const AVATAR_HEARTS = FRIEND_LIVES;
/** I gatti del cast: Grisbino e i due gatti amici. */
export const CATS = Object.freeze(['Grisbino', 'Brisé', 'Paolone']);
/** I robot del cast: immuni ai colpi, con la carica al posto dei cuori. */
export const ROBOTS = Object.freeze(['ChatGippitì']);
/**
 * Tacche di carica di un robot: tante quanti i punti di una barra della salute
 * (`LIFE_HEALTH` in player.js), perché anche per lui una barra intera vale un
 * cuore, cioè la sua unica vita. La differenza è che la barra vuota non gliela
 * toglie: lo spegne per `ROBOT_STALL` secondi e poi si riempie da sola.
 */
export const ROBOT_CHARGE = 3;
/** Secondi di ricarica da fermo quando la carica arriva a zero. */
export const ROBOT_STALL = 5;
/** Punti della barra di una vita di Grisbino: il gatto di partenza, il più solido. */
export const GRISBINO_BAR = 3;
/** Punti della barra di un altro gatto: sette vite, ma mezza vita per colpo. */
export const CAT_BAR = 2;
/** Punti della barra degli amici che non sono gatti né robot. */
export const FRIEND_BAR = 3;

/**
 * Chi comanda all'ingresso di una zona. Grisbino è l'eroe di tutte tranne una:
 * la zona 7 mette in gabbia lui e dà il comando a Stefano (il livello porta
 * `hero`, vedi src/levels.js). Vittorie e ko non cambiano la regola: chi entra
 * in campo dopo un ko è sempre un amico liberato, `hero` dice solo con chi si
 * comincia la zona.
 * @param {object|null} level tappa corrente
 * @returns {string} nome dell'eroe, mai vuoto
 */
export function zoneHero(level) {
  const name = typeof level?.hero === 'string' ? level.hero.trim() : '';
  return name || 'Grisbino';
}

/** true se il nome è un gatto del cast. Senza nome vale Grisbino. */
export function isCat(name) { return CATS.includes(name || 'Grisbino'); }
/** true se il nome è un robot del cast. Senza nome vale Grisbino. */
export function isRobot(name) { return ROBOTS.includes(name || 'Grisbino'); }

/**
 * Punti della barra di una vita, per specie. Grisbino ne ha tre, gli altri
 * gatti due (ogni colpo normale vale mezza vita, quello di un boss una vita
 * intera), gli amici tre, i robot la loro carica.
 * @param {string|null} name nome dell'avatar, vuoto per Grisbino
 * @returns {number} punti della barra della vita in corso
 */
export function healthFor(name) {
  const who = name || 'Grisbino';
  if (isRobot(who)) return ROBOT_CHARGE;
  if (who === 'Grisbino') return GRISBINO_BAR;
  return isCat(who) ? CAT_BAR : FRIEND_BAR;
}

/**
 * Vite di un avatar secondo la specie: sette per i gatti, tre per gli altri
 * amici, una per i robot, che però non la spendono coi colpi.
 * @param {string|null} name nome dell'avatar, vuoto per Grisbino
 * @returns {number} vite massime della specie
 */
export function livesFor(name) {
  const who = name || 'Grisbino';
  if (isRobot(who)) return 1;
  return isCat(who) ? CAT_LIVES : FRIEND_LIVES;
}

/**
 * Vite con cui si entra nella tappa dopo: quelle rimaste alla fine della tappa
 * precedente più una, senza superare il massimo della specie. All'ingresso in
 * zona non si recupera niente: si parte con la dotazione piena. Chi arriva a
 * zero vite (o senza vite note) riparte comunque pieno, perché a zero non si
 * gioca.
 * @param {number|null} previous vite rimaste alla fine della tappa precedente
 * @param {string|null} name nome dell'avatar, vuoto per Grisbino
 * @param {{fresh?:boolean}} [options] fresh = ingresso in zona, dotazione piena
 * @returns {number} vite con cui cominciare la tappa
 */
export function nextLevelLives(previous, name = 'Grisbino', { fresh = false } = {}) {
  const max = livesFor(name);
  if (fresh) return max;
  const prev = Math.floor(Number(previous));
  if (!Number.isFinite(prev) || prev <= 0) return max;
  return Math.min(max, prev + 1);
}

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
 * Nomi degli amici che appartengono alla zona di un livello: le cinque tappe di
 * un blocco hanno ciascuna i suoi prigionieri, l'Archivio ha una zona per
 * tappa e la zona 0 non ne ha affatto.
 * @param {object[]} levels elenco completo (LEVELS in src/levels.js)
 * @param {object} level tappa corrente
 * @returns {string[]} nomi senza doppioni, nell'ordine delle tappe
 */
export function zoneFriendNames(levels, level) {
  const key = zoneKeyFor(level);
  if (!key) return [];
  const names = [];
  for (const entry of Array.isArray(levels) ? levels : []) {
    if (zoneKeyFor(entry) !== key) continue;
    for (const friend of entry.friends || []) {
      const name = typeof friend === 'string' ? friend : friend?.name;
      if (typeof name === 'string' && name && !names.includes(name)) names.push(name);
    }
  }
  return names;
}

/**
 * Riserve della zona: solo gli amici liberati in questa zona e ancora in piedi.
 * Chi è stato liberato in un'altra zona non entra in squadra, anche se il
 * salvataggio lo ricorda.
 * @param {string[]} freedNames amici liberati in questa zona, in ordine
 * @param {string[]} rosterNames amici che appartengono alla zona
 */
export function zonePool(freedNames, rosterNames) {
  const roster = new Set(Array.isArray(rosterNames) ? rosterNames : []);
  const freed = Array.isArray(freedNames) ? freedNames : [];
  const out = [];
  for (const name of freed) {
    if (typeof name !== 'string' || !roster.has(name) || out.includes(name)) continue;
    out.push(name);
  }
  return out;
}

/**
 * Amici già "spesi" quando la tappa comincia: i caduti della zona e l'avatar che
 * scende in campo.
 *
 * L'avatar in campo è un amico già usato, non una riserva. Senza questa riga
 * l'amico che ha preso il comando nella tappa prima tornava come sostituto di se
 * stesso: alla sua morte `pickReserve` lo ritrovava fra i liberati perché nessuno
 * lo aveva segnato come speso, il rimpiazzo annunciava «Alex prende il posto di
 * Alex», il conto delle riserve lo includeva mentre era in campo e la zona
 * guadagnava una vita che non aveva. Grisbino non entra nell'elenco: non è una
 * riserva, e chi cade per primo lo aggiunge da sé a `fallenNames`.
 * @param {string[]} fallenNames nomi dei caduti della zona
 * @param {string|null} inFieldName avatar in campo all'ingresso, vuoto per Grisbino
 * @returns {string[]} nomi senza doppioni, caduti prima e avatar in campo in coda
 */
export function entryUsedAvatars(fallenNames = [], inFieldName = null) {
  const out = [];
  for (const name of Array.isArray(fallenNames) ? fallenNames : []) {
    if (typeof name === 'string' && name && !out.includes(name)) out.push(name);
  }
  const inField = typeof inFieldName === 'string' ? inFieldName.trim() : '';
  if (inField && inField !== 'Grisbino' && !out.includes(inField)) out.push(inField);
  return out;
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
 * Decide la morte per danno: passa il comando all'ultimo amico liberato non
 * ancora sceso in campo. Nessun ritorno del gatto: se non c'è più nessuno la
 * partita si chiude.
 * @returns {{reserve:object|null, hearts:number}}
 */
export function deathOutcome(freedNames, usedNames, cagedNames = []) {
  const reserve = pickReserve(freedNames, usedNames, cagedNames);
  // Le vite dipendono dalla specie del rimpiazzo: un gatto entra con sette
  // cuori, un amico con tre, un robot con la sua carica.
  return { reserve, hearts: reserve ? livesFor(reserve.name) : 0, robot: reserve ? isRobot(reserve.name) : false };
}

/**
 * Prima tappa della zona a cui appartiene un livello: è lì che si riparte dopo
 * un game over. La zona 0 torna alla prima lezione, l'Archivio alla sua tappa,
 * le zone nuove alla tappa 1 del blocco.
 * @param {object[]} levels elenco completo (LEVELS in src/levels.js)
 * @param {object} level tappa corrente
 * @returns {number} indice in `levels`, -1 se non trovato
 */
export function zoneFirstLevelIndex(levels, level) {
  const list = Array.isArray(levels) ? levels : [];
  const key = zoneKeyFor(level);
  if (!key) return -1;
  for (let index = 0; index < list.length; index++) {
    if (zoneKeyFor(list[index]) === key) return index;
  }
  return -1;
}
