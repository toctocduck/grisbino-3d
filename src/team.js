// Squadra scelta a mano: cinque posti, Grisbino in testa.
//
// Regole in breve, tutte pure (nessun DOM, nessun three.js):
// - la squadra ha TEAM_SIZE posti: Grisbino più quattro amici;
// - Grisbino parte già scelto ed è sempre il primo posto;
// - togliere Grisbino si può finché c'è qualcun altro in squadra, ma senza di
//   lui la squadra resta incompleta: in campo ci va lui, quindi il quinto
//   posto è suo e nessun altro può chiuderlo;
// - ogni personaggio compare una sola volta, anche se lo si clicca due volte;
// - la carta «?» pesca un membro a caso fra quelli non ancora scelti.
//
// Il pannello che usa queste regole sta in src/ui/team.js; qui non c'è niente
// che tocchi la pagina, così i test possono provare la regola senza browser.

import { CHARACTERS, friendByKey } from './levels.js';

/** Posti della squadra: Grisbino più quattro amici, come la fila delle ondate. */
export const TEAM_SIZE = 5;
/** Il primo posto della squadra: è anche l'unico che il gioco mette in campo. */
export const TEAM_HERO = 'Grisbino';

/**
 * Chi si può schierare: Grisbino sempre, gli amici liberati nella partita.
 * L'ordine è quello delle schede (CHARACTERS), non quello dei salvataggi, così
 * la griglia non cambia ordine fra una partita e l'altra.
 * @param {object} progress salvataggio della partita
 * @returns {string[]} nomi selezionabili, Grisbino per primo
 */
export function teamPool(progress) {
  const freed = new Set((Array.isArray(progress?.friends) ? progress.friends : []).filter((name) => typeof name === 'string'));
  const others = Object.values(CHARACTERS).map((character) => character.name).filter((name) => freed.has(name));
  return [TEAM_HERO, ...others];
}

/**
 * Le schede del pannello: nome, titolo e colore di ogni selezionabile, con
 * Grisbino in testa. Non è la raccolta amici: qui non ci sono boss, cimeli né
 * amici ancora in gabbia.
 * @param {object} progress salvataggio della partita
 * @returns {{name:string,title:string,color:number,hero:boolean}[]}
 */
export function teamCharacters(progress) {
  const hero = friendByKey('grisbino');
  const freed = new Set((Array.isArray(progress?.friends) ? progress.friends : []).filter((name) => typeof name === 'string'));
  const cards = [{
    name: TEAM_HERO,
    title: hero?.title || TEAM_HERO,
    color: Number(hero?.color) || 0x8d939c,
    hero: true,
  }];
  for (const character of Object.values(CHARACTERS)) {
    if (!freed.has(character.name)) continue;
    cards.push({ name: character.name, title: character.title || character.name, color: Number(character.color) || 0x888888, hero: false });
  }
  return cards;
}

/** Squadra di partenza: Grisbino da solo, il resto si sceglie. */
export function teamDefault() {
  return [TEAM_HERO];
}

/**
 * Mette in riga una selezione: nomi validi, senza doppioni, al massimo cinque,
 * Grisbino davanti se c'è. Non aggiunge nessuno: se la lista è vuota la
 * squadra resta vuota, ed è il pannello a riempirla.
 * @param {string[]} names selezione grezza
 * @param {string[]|null} pool nomi ammessi, null per accettarli tutti
 */
export function normalizeTeam(names, pool = null) {
  const allowed = Array.isArray(pool) ? new Set(pool) : null;
  const out = [];
  for (const name of Array.isArray(names) ? names : []) {
    if (typeof name !== 'string' || !name || out.includes(name)) continue;
    if (allowed && !allowed.has(name)) continue;
    if (out.length >= TEAM_SIZE) break;
    out.push(name);
  }
  const hero = out.indexOf(TEAM_HERO);
  if (hero > 0) { out.splice(hero, 1); out.unshift(TEAM_HERO); }
  return out;
}

/**
 * Un clic su una scheda: se il personaggio è già in squadra lo toglie, se non
 * c'è lo aggiunge quando resta un posto. Grisbino esce solo se non è l'unico
 * selezionato: toglierlo lascerebbe vuoto il posto di chi va in campo.
 * @returns {string[]} la squadra nuova, senza toccare quella ricevuta
 */
export function toggleTeamMember(team, name, pool = null) {
  const list = normalizeTeam(team, pool);
  if (typeof name !== 'string' || !name) return list;
  if (Array.isArray(pool) && !pool.includes(name)) return list;
  const index = list.indexOf(name);
  if (index >= 0) {
    // Grisbino esce se resta qualcun altro: da solo lascerebbe la squadra
    // vuota, e il suo posto è quello di chi va comunque in campo. Con almeno
    // un compagno il clic lo toglie come toglie gli altri, e si rimette
    // cliccando la sua scheda.
    if (name === TEAM_HERO && list.length < 2) return list;
    list.splice(index, 1);
    return list;
  }
  // Senza Grisbino il quinto posto resta libero: è il suo, e chiuderlo
  // lascerebbe una squadra piena che non può partire e nessun posto per lui.
  // A lui invece il posto si apre sempre, anche se è l'unico modo di uscire da
  // quella squadra senza Grisbino.
  const room = name === TEAM_HERO ? list.length < TEAM_SIZE : list.length < teamSeats(list);
  if (!room) return list;
  return normalizeTeam([...list, name], pool);
}

/**
 * Quanti posti si possono riempire adesso: cinque, o quattro finché Grisbino
 * è fuori, perché il quinto è il suo e aspetta lui.
 * @param {string[]} team squadra attuale
 */
export function teamSeats(team) {
  return (Array.isArray(team) ? team : []).includes(TEAM_HERO) ? TEAM_SIZE : TEAM_SIZE - 1;
}

/**
 * Il membro pescato dalla carta «?»: uno a caso fra quelli non ancora scelti.
 * `rng` è iniettabile per i test; il risultato è null se non c'è più nessuno
 * da pescare o se la squadra è già piena.
 * @param {string[]} team squadra attuale
 * @param {string[]} pool nomi selezionabili
 * @param {() => number} rng generatore in [0, 1)
 */
export function randomTeamMember(team, pool, rng = Math.random) {
  const list = normalizeTeam(team, pool);
  // Con Grisbino fuori il quinto posto non si pesca: aspetta lui.
  if (list.length >= teamSeats(list)) return null;
  const free = (Array.isArray(pool) ? pool : []).filter((name) => typeof name === 'string' && !list.includes(name));
  if (!free.length) return null;
  const roll = Number(rng());
  const index = Math.min(free.length - 1, Math.max(0, Math.floor((Number.isFinite(roll) ? roll : 0) * free.length)));
  return free[index];
}

/**
 * Quanti posti si possono riempire davvero: i cinque di sempre, oppure quanti
 * ne ha il pool quando gli amici liberati sono meno di quattro. Senza questo
 * taglio, chi ha pochi amici in salvataggio non arriva mai a cinque e il via
 * resta spento per sempre: né la rigiocata né le ondate partono.
 * @param {string[]} team squadra attuale
 * @param {string[]|null} pool nomi selezionabili, null per il massimo
 */
export function teamSeatsIn(team, pool = null) {
  const seats = teamSeats(team);
  if (!Array.isArray(pool)) return seats;
  // Grisbino c'è sempre nel pool, quindi il minimo utile è uno.
  return Math.min(seats, Math.max(1, pool.length));
}

/** La squadra è piena? Non basta: serve anche Grisbino, che è chi va in campo. */
export function teamComplete(team, pool = null) {
  const list = Array.isArray(team) ? team : [];
  return list.length >= teamSeatsIn(list, pool) && list.includes(TEAM_HERO);
}

/**
 * Come sta la squadra, per la riga sotto i posti e per il pulsante del via.
 * @returns {{size:number,max:number,full:boolean,hero:boolean,missing:number,complete:boolean,squad:string[]}}
 */
export function teamStatus(team, pool = null) {
  const list = normalizeTeam(team, pool);
  // I posti sono quelli del pool quando è più corto di cinque, altrimenti cinque.
  const seats = teamSeatsIn(list, pool);
  const missing = Math.max(0, seats - list.length);
  return {
    size: list.length,
    max: TEAM_SIZE,
    // Pieno vuol dire «non entra più nessuno»: con Grisbino fuori il quinto
    // posto è suo, quindi a quattro la squadra è già chiusa.
    full: list.length >= seats,
    hero: list.includes(TEAM_HERO),
    missing,
    complete: missing === 0 && list.includes(TEAM_HERO),
    // Chi combatte oltre a Grisbino: è quello che le ondate mettono in fila.
    squad: list.filter((name) => name !== TEAM_HERO),
  };
}

/** I compagni della squadra, senza Grisbino: la fila che parte dopo di lui. */
export function teamSquad(team) {
  return normalizeTeam(team).filter((name) => name !== TEAM_HERO);
}
