// Duello Mandello: due squadre, un ring, un vincitore.
//
// Il modulo è puro: nessun DOM, nessun three.js, nessuna pagina. Qui vivono le
// regole che servono al pannello e alla lotta, così i test le provano senza
// browser:
// - chi si può schierare (Grisbino, gli amici liberati, i boss già battuti);
// - quali arene si aprono (i livelli boss completati, più l'arena dei boss);
// - la squadra di un lato: da uno a cinque nomi, mai due volte lo stesso;
// - la CPU: difficoltà e scelta casuale con la carta «?»;
// - lo schermo diviso: due rettangoli verticali, ognuno con la sua camera;
// - le battute della regia, che sono testo e nient'altro.

import { BOSS_RUSH_LEVEL } from './boss-rush.js';
import { CHARACTERS, LEVELS, LEVEL_BLOCKS } from './levels.js';

/** Posti per lato: la stessa misura della squadra delle ondate. */
export const DUEL_SIZE = 5;
export const DUEL_MIN = 1;
/** Salute di un personaggio: una barra sola, nessun cuore da spendere. */
export const DUEL_HEALTH = 6;
/** Il corpo resta a terra tre secondi, come chiesto, poi sparisce. */
export const CORPSE_SECONDS = 3;
/** Pausa breve con il nome di chi entra, prima che la lotta riprenda. */
export const ENTRY_SECONDS = 1.8;
/** Quanto dura la regia d'apertura: una battuta per lato più il cartello VS. */
export const CINEMA_BEAT_SECONDS = 2.6;
export const CINEMA_VS_SECONDS = 1.2;
/** Distanza fra i due punti di partenza sul ring. */
export const DUEL_SPAWN_GAP = 5;
/**
 * Le corde del ring del torneo stanno a 16 dal centro, su una pedana di 34 per
 * lato. Fuori da 16,6 o sotto la pedana si è usciti: è la sola regola che vale
 * nel torneo e non nelle tappe.
 */
export const RING_OUT = 16.6;

/** Il campo del duello: la mappa del boss della tappa, o il ring del torneo. */
export function duelArenaIsRing(index) {
  return !Number.isInteger(index) || index < 0;
}

/**
 * L'arena scelta, così com'è: per una tappa è la sua mappa boss (pianta,
 * colori, musica, trappole), senza conversioni né ring aggiunti. Solo il torneo
 * è un ring.
 */
export function duelArenaDef(index) {
  if (duelArenaIsRing(index)) return BOSS_RUSH_LEVEL;
  return LEVELS[index] || BOSS_RUSH_LEVEL;
}

/** Vero quando un combattente è uscito dal ring: oltre le corde o giù dalla pedana. */
export function outOfRing(arena, pos) {
  if (!arena || !pos) return false;
  const cx = Number(arena.x) || 0;
  const cz = Number(arena.z) || 0;
  const cy = Number(arena.y) || 0;
  if (Math.abs(pos.x - cx) > RING_OUT || Math.abs(pos.z - cz) > RING_OUT) return true;
  return pos.y < cy - 0.6;
}

/**
 * Difficoltà della CPU. Non sono tre IA diverse: sono tre tarature della stessa
 * (reazione, aggressione, velocità), così il duello resta leggibile.
 */
export const DUEL_DIFFICULTIES = Object.freeze({
  facile: Object.freeze({ id: 'facile', label: 'Facile', reaction: 0.62, aggression: 0.55, speed: 0.82, attack: 1.25 }),
  normale: Object.freeze({ id: 'normale', label: 'Normale', reaction: 0.34, aggression: 0.78, speed: 1, attack: 0.85 }),
  duro: Object.freeze({ id: 'duro', label: 'Difficile', reaction: 0.16, aggression: 0.95, speed: 1.12, attack: 0.55 }),
});
export const DUEL_DIFFICULTY_IDS = Object.freeze(Object.keys(DUEL_DIFFICULTIES));

export function duelDifficulty(id) {
  return DUEL_DIFFICULTIES[String(id)] || DUEL_DIFFICULTIES.normale;
}

const done = (progress, id) => progress?.best?.[id]?.done === true;

/**
 * Tutti i personaggi del gioco in fila, sbloccati e non: la vetrina del
 * pannello. Ogni voce: nome, titolo, colore, i dati del modello per i boss e
 * `locked`, che vale vero per chi non è ancora entrato in squadra. L'ordine è
 * stabile: prima Grisbino, poi gli amici nell'ordine delle schede, infine i
 * boss di tutte le tappe, battuti o no.
 *
 * Serve perché il pannello deve mostrare anche chi non c'è ancora, come fa la
 * collezione degli amici: sagoma nera e tre punti interrogativi, nessun nome e
 * nessun colore. Chi disegna ha il dovere di non stampare niente di questa voce
 * quando `locked` è vero.
 * @param {object} progress salvataggio della partita
 * @returns {{name:string,title:string,color:number,boss:object|null,locked:boolean}[]}
 */
export function duelGallery(progress) {
  const cards = [];
  const seen = new Set();
  // Un nome solo in vetrina. Marie Antoine è sia una scheda sia un boss: la
  // voce resta quella dell'amico, e batterla in gabbia la toglie dal buio,
  // perché chi si è visto sul ring non è più un volto da indovinare.
  const push = (card, locked) => {
    if (!card || !card.name) return;
    const at = cards.findIndex((entry) => entry.name === card.name);
    if (at >= 0) {
      if (!locked) cards[at] = { ...cards[at], locked: false };
      return;
    }
    seen.add(card.name);
    cards.push({ ...card, locked: Boolean(locked) });
  };
  const hero = CHARACTERS.grisbino || { name: 'Grisbino', title: 'Grisbino' };
  push({ name: 'Grisbino', title: hero.title || 'Grisbino', color: Number(hero.color) || 0x8d939c, boss: null }, false);
  const freed = new Set((Array.isArray(progress?.friends) ? progress.friends : []).filter((name) => typeof name === 'string'));
  for (const character of Object.values(CHARACTERS)) {
    if (!character?.name) continue;
    push({
      name: character.name,
      title: character.title || character.name,
      color: Number(character.color) || 0x888888,
      boss: null,
    }, !freed.has(character.name));
  }
  // I boss entrano in vetrina tutti, battuti o no: sono sessanta e stanno in
  // fondo, ognuno col suo modello (`buildBossModel`, lo stesso del campo). Chi
  // non è ancora stato battuto resta al buio come gli amici da liberare, ma la
  // sagoma è la sua, non un cerchio: senza il modello il giocatore non
  // saprebbe che quel posto esiste, e la gabbia dei boss resterebbe invisibile.
  for (const level of LEVELS) {
    const boss = level?.boss;
    if (!boss?.name) continue;
    push({
      name: boss.name,
      title: `${boss.name} · boss di ${level.name}`,
      color: Number(boss.color) || 0x888888,
      boss: { kind: boss.kind || 'guard', name: boss.name, color: Number(boss.color) || 0x888888 },
    }, !done(progress, level.id));
  }
  return cards;
}

/**
 * Chi può salire sul ring adesso: Grisbino, gli amici liberati nel salvataggio e
 * i boss già battuti. È la vetrina senza i chiusi, e resta la sola lista che le
 * regole accettano quando si schiera qualcuno.
 * @param {object} progress salvataggio della partita
 * @returns {{name:string,title:string,color:number,boss:object|null}[]}
 */
export function duelRoster(progress) {
  return duelGallery(progress)
    .filter((card) => !card.locked)
    .map(({ locked, ...card }) => card);
}

/**
 * Le arene: l'arena dei boss sempre, poi ogni tappa della storia. Le tappe non
 * completate restano in elenco ma chiuse: il pannello le disegna grigie, col
 * lucchetto e il nome nascosto. L'arena dei boss non dipende dalla zona bonus:
 * si apre anche se la gabbia non è mai stata sbloccata.
 *
 * L'indice è quello della tappa: da lì `duelArenaDef` ricava la mappa da
 * combattere e `ArenaThumbs` la stessa mappa da disegnare, quindi la tessera
 * del pannello è il campo che si trova sotto i piedi. Niente colori di comodo:
 * quelli li porta la mappa.
 * @param {object} progress salvataggio della partita
 * @returns {{index:number,id:string,name:string,sub:string,zone:string,sky:number[],
 *   locked:boolean}[]}
 */
export function duelArenas(progress) {
  const list = [{
    index: -1,
    id: BOSS_RUSH_LEVEL.id,
    name: 'Arena dei boss',
    sub: 'La gabbia del torneo, la pedana in mezzo alla piazza',
    zone: 'Zona extra',
    sky: [...(BOSS_RUSH_LEVEL.sky || [0x7fc8ff, 0xffe9b8])],
    locked: false,
  }];
  LEVELS.forEach((level, index) => {
    if (!level?.boss?.name) return;
    const zone = level.legacy ? 'Archivio' : (level.tutorial ? 'Zona 0' : (LEVEL_BLOCKS[level.blockIndex]?.name || 'Storia'));
    list.push({
      index,
      id: level.id,
      name: level.name,
      sub: level.sub,
      zone,
      sky: [...(level.sky || [0x7fc8ff, 0xffe9b8])],
      locked: !done(progress, level.id),
    });
  });
  return list;
}

/** L'arena predefinita: quella dei boss, sempre aperta. */
export function duelDefaultArena() {
  return -1;
}

/** Nomi schierabili, per i controlli rapidi senza ricostruire le schede. */
export function duelNames(roster) {
  return (Array.isArray(roster) ? roster : []).map((card) => card.name).filter((name) => typeof name === 'string');
}

/**
 * Aggiunge un nome alla squadra se c'è posto, se il nome esiste e se non è già
 * schierato. Non solleva mai: restituisce la squadra com'è quando il colpo non
 * va a segno.
 */
export function duelTeamAdd(team, name, roster) {
  const current = Array.isArray(team) ? team.filter((entry) => typeof entry === 'string') : [];
  if (!name || typeof name !== 'string') return current;
  if (current.includes(name)) return current;
  if (current.length >= DUEL_SIZE) return current;
  const allowed = duelNames(roster);
  if (allowed.length && !allowed.includes(name)) return current;
  // La vetrina porta anche i chiusi: chi è ancora al buio non si schiera,
  // nemmeno se il nome arriva da un clic o da un salvataggio storto.
  const card = (Array.isArray(roster) ? roster : []).find((entry) => entry?.name === name);
  if (card?.locked) return current;
  return [...current, name];
}

export function duelTeamRemove(team, name) {
  const current = Array.isArray(team) ? team.filter((entry) => typeof entry === 'string') : [];
  return current.filter((entry) => entry !== name);
}

/**
 * Sposta un posto dentro la squadra: l'ordine della lista è l'ordine d'ingresso
 * sul ring. Non solleva mai e non inventa posti: se l'indice di partenza non
 * esiste, o se la destinazione è la stessa, torna la squadra com'era. La lista
 * in ingresso non viene toccata.
 */
export function duelTeamMove(team, from, to) {
  const list = Array.isArray(team) ? team.filter((entry) => typeof entry === 'string') : [];
  const start = Number(from), target = Number(to);
  if (!Number.isInteger(start) || start < 0 || start >= list.length) return list;
  if (!Number.isInteger(target)) return list;
  const dest = Math.max(0, Math.min(list.length - 1, target));
  if (dest === start) return list;
  const [moved] = list.splice(start, 1);
  list.splice(dest, 0, moved);
  return list;
}

/** La squadra pronta per entrare in campo: solo nomi validi, mai doppioni. */
export function duelTeamSquad(team) {
  return [...new Set((Array.isArray(team) ? team : []).filter((name) => typeof name === 'string' && name))].slice(0, DUEL_SIZE);
}

/** Una squadra è pronta quando ha almeno un nome. */
export function duelTeamReady(team) {
  return duelTeamSquad(team).length >= DUEL_MIN;
}

/**
 * Carta «?»: pesca un nome a caso fra quelli non ancora schierati.
 * `rng` è iniettabile per i test; senza, si usa Math.random.
 */
export function duelTeamRandom(team, roster, rng = Math.random) {
  const current = duelTeamSquad(team);
  if (current.length >= DUEL_SIZE) return current;
  const free = duelNames(roster).filter((name) => !current.includes(name));
  if (!free.length) return current;
  const pick = free[Math.max(0, Math.min(free.length - 1, Math.floor(rng() * free.length)))];
  return [...current, pick];
}

/** Squadra casuale completa: serve alla CPU, che parte sempre da «?». */
export function duelTeamRandomFill(team, roster, rng = Math.random, size = DUEL_SIZE) {
  let current = duelTeamSquad(team);
  const limit = Math.max(DUEL_MIN, Math.min(DUEL_SIZE, Math.floor(Number(size) || DUEL_SIZE)));
  let guard = 0;
  while (current.length < limit && guard < DUEL_SIZE * 4) {
    const next = duelTeamRandom(current, roster, rng);
    if (next.length === current.length) break;
    current = next;
    guard += 1;
  }
  return current;
}

/** La squadra casuale non ripete i nomi dell'altro lato, se può evitarli. */
export function duelTeamForCpu(roster, humanTeam, rng = Math.random) {
  const taken = new Set(duelTeamSquad(humanTeam));
  const free = (Array.isArray(roster) ? roster : []).filter((card) => !taken.has(card.name));
  const pool = free.length >= DUEL_MIN ? free : (Array.isArray(roster) ? roster : []);
  return duelTeamRandomFill([], pool, rng);
}

/**
 * Esito del duello: `null` finché tutti e due i lati hanno qualcuno in campo o
 * in panchina, altrimenti il lato che ha vinto ('a' oppure 'b').
 */
export function duelWinner(sideA, sideB) {
  const alive = (side) => Boolean(side && (side.alive === true || (Array.isArray(side.bench) ? side.bench.length : 0) > 0));
  const a = alive(sideA), b = alive(sideB);
  if (a && b) return null;
  if (a) return 'a';
  if (b) return 'b';
  return null;
}

/**
 * Schermo diviso in due colonne: la sinistra è del giocatore 1, la destra del
 * giocatore 2. I rettangoli sono in pixel dello schermo, con l'origine in basso
 * a sinistra come li vuole WebGL.
 */
export function duelSplit(width, height) {
  const w = Math.max(1, Math.floor(Number(width) || 0));
  const h = Math.max(1, Math.floor(Number(height) || 0));
  const half = Math.max(1, Math.floor(w / 2));
  return {
    left: { x: 0, y: 0, width: half, height: h, aspect: half / h },
    right: { x: half, y: 0, width: Math.max(1, w - half), height: h, aspect: Math.max(1, w - half) / h },
  };
}

/**
 * Lo schermo diviso serve a due persone davanti allo stesso PC: in PvE il
 * secondo lato è la CPU, e una camera per lei non serve a nessuno. In PvE resta
 * una camera sola, quella del giocatore, a tutto schermo, come in partita.
 */
export function duelUsesSplit(mode) {
  return String(mode) === 'pvp';
}

/** Tasti della tastiera per i due giocatori, quando il pad manca. */
export const DUEL_BOARDS = Object.freeze({
  p1: Object.freeze({ up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', attack: 'KeyE', dash: 'ShiftLeft' }),
  p2: Object.freeze({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', jump: 'KeyK', attack: 'KeyL', dash: 'KeyJ' }),
});

/** La riga dei comandi da mostrare in HUD e nel pannello. */
export function duelControlsText({ pads = 0, mode = 'cpu' } = {}) {
  const count = Math.max(0, Math.min(2, Math.floor(Number(pads) || 0)));
  if (count >= 2) return 'P1: pad 1 · P2: pad 2';
  if (count === 1) return mode === 'pvp'
    ? 'P1: pad 1 · P2: frecce, K salta, L attacca, J scatto'
    : 'Pad 1: levetta muove, A salta, X attacca, B scatto';
  return mode === 'pvp'
    ? 'Nessun pad: P1 WASD, Spazio, E, Shift · P2 frecce, K, L, J'
    : 'Nessun pad: WASD, Spazio salta, E attacca, Shift scatto';
}

/**
 * Le battute del duello: una per lato più il cartello VS. Sono originali e
 * cambiano con le squadre, così due duelli non dicono la stessa cosa.
 */
const INTRO_LINES = [
  'Sono qui per la cintura e per il resto della tua squadra.',
  'Cinque nomi sul mio cartellino. Tu sei il primo della lista.',
  'Ho scaldato la voce e i guantoni: comincia tu, che io finisco.',
  'Mi hanno detto che sei forte. Mi hanno detto male.',
  'Il ring è piccolo, la mia pazienza di meno.',
  'Porto la squadra, non le scuse.',
  'Ti ho studiato sul libro dei boss: pagina uno, sconfitta.',
  'Il pubblico vuole sangue? Gli do uno spettacolo pulito.',
  'Entro, saluto, vinco: tre movimenti, nessun bis.',
  'Nel dubbio attacco. Nel tuo caso, attacco comunque.',
];

const WIN_LINES = [
  'Cinque posti, un solo nome sul cartello: il mio.',
  'Il tuo ultimo uomo è a terra. Il mio è ancora in piedi: conta quello.',
  'Mi hanno fischiato all’ingresso. Ora fischiano la fine.',
  'Bella squadra. Peccato che il ring non premia la lista.',
  'Ti ho lasciato il primo colpo per educazione. Il resto è merito.',
  'Domani raccontano che ho vinto. Oggi lo sto già facendo.',
  'Il Duello Mandello ha un vincitore e una lezione: allenati.',
  'Ho vinto con la squadra che avevo. Tu con quella che ti sognavi.',
  'Mi spiace per i tuoi cinque. Il mio ringraziamento va al mio.',
  'La cintura è mia, il resto della piazza pure.',
];

/** Somma stabile dei caratteri: due duelli uguali dicono la stessa battuta. */
export function duelHash(text) {
  const value = String(text || '');
  let hash = 7;
  for (let index = 0; index < value.length; index++) hash = (hash * 31 + value.charCodeAt(index)) % 100003;
  return hash;
}

/**
 * Regia d'apertura: la prima battuta è del lato A, la seconda del lato B, poi il
 * cartello VS. `team` è la squadra schierata, `name` il primo nome in campo.
 */
export function duelIntroScript({ a, b } = {}) {
  const teamA = duelTeamSquad(a?.team), teamB = duelTeamSquad(b?.team);
  const firstA = a?.name || teamA[0] || 'Sfidante A';
  const firstB = b?.name || teamB[0] || 'Sfidante B';
  const lineA = INTRO_LINES[duelHash(`${firstA}|${teamA.join(',')}`) % INTRO_LINES.length];
  const lineB = INTRO_LINES[duelHash(`${firstB}|${teamB.join(',')}|b`) % INTRO_LINES.length];
  return {
    beats: [
      { side: 'a', name: firstA, text: lineA },
      { side: 'b', name: firstB, text: lineB },
    ],
    vs: { label: 'VS', a: firstA, b: firstB },
  };
}

/** La battuta del vincitore: nome, squadra superstite e frase. */
export function duelWinScript({ name, team } = {}) {
  const squad = duelTeamSquad(team);
  const who = name || squad[0] || 'Il vincitore';
  return {
    name: who,
    team: squad,
    text: WIN_LINES[duelHash(`${who}|${squad.join(',')}|win`) % WIN_LINES.length],
  };
}

/**
 * Il lato che deve entrare in campo: chi ha già combattuto esce, il primo della
 * panchina prende il posto. Restituisce anche i resti, così il chiamante non
 * deve ricostruire niente.
 */
export function duelPromote(side) {
  const bench = Array.isArray(side?.bench) ? [...side.bench] : [];
  const next = bench.shift() || null;
  return { next, bench, empty: bench.length === 0 };
}

/** Etichetta dei cuori HUD: pieni, vuoti, o «in panchina» per chi deve entrare. */
export function duelSlotState(side, name) {
  if (!side) return 'out';
  if (side.name === name && side.alive) return 'active';
  if (Array.isArray(side.bench) && side.bench.includes(name)) return 'bench';
  return 'out';
}
