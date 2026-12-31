// Zona extra: «La Gabbia dei Sette».
//
// Si apre solo a partita finita, cioè quando l'ultima tappa delle dieci zone è
// completata e i titoli di coda sono passati: prima di allora la zona non
// esiste nemmeno sulla mappa.
//
// Regole, tutte qui e tutte pure (niente DOM, niente three.js):
// - sette boss di fila, sempre nello stesso ordine, presi dalle zone del gioco;
// - ogni boss ha i cuori pieni e nessuna pausa: si passa al successivo appena
//   il precedente cade;
// - prima di entrare si pescano tre mutatori da un mazzo chiuso, in modo
//   deterministico dal numero di tentativi: la stessa partita con lo stesso
//   seme è identica, ma due tentativi non lo sono mai;
// - i cuori non si ricaricano fra un boss e l'altro: chi arriva in fondo con
//   un cuore solo se lo tiene;
// - il punteggio somma i boss battuti e il tempo risparmiato su ciascuno.
//
// Il modulo espone anche la definizione della zona per la mappa, così ui.js e
// main.js non devono conoscere né i nomi dei boss né il mazzo dei mutatori.

import { FINAL_LEVEL } from './credits.js';

export const BOSS_RUSH_TITLE = 'La Gabbia dei Sette';
export const BOSS_RUSH_ZONE_ID = 'bossrush';
export const BOSS_RUSH_MUTATORS = 3;

/** I sette boss, in ordine di difficoltà. Colori e tipi vengono dalle zone. */
export const BOSS_RUSH_BOSSES = Object.freeze([
  Object.freeze({ kind: 'sindaca', name: 'SindaKa', color: 0xc24a9a, hp: 4 }),
  Object.freeze({ kind: 'cat', name: 'Brisé, il gatto coi guanti', color: 0x3a3a46, hp: 5 }),
  Object.freeze({ kind: 'tree', name: 'Sindacopo, il barbalbero', color: 0x6a4a2a, hp: 6 }),
  Object.freeze({ kind: 'rapajoe', name: 'Rapa Joe, super-cultista', color: 0xeadcf5, hp: 7 }),
  Object.freeze({ kind: 'spider', name: 'Il Topo-Ragno', color: 0x8a3ab8, hp: 8 }),
  Object.freeze({ kind: 'magnate', name: 'Il Magnate di Marte', color: 0xe8e0d8, hp: 9 }),
  Object.freeze({ kind: 'magnate', name: 'L’AntiRazzoPupazzo', color: 0x8a5aff, hp: 10 }),
]);

/**
 * Mazzo dei mutatori: ognuno è un dato, non una funzione, così i test possono
 * verificarne gli effetti senza simulare una partita.
 * speed: moltiplicatore di velocità del boss; hp: cuori in più; time: secondi
 * per boss (0 = senza orologio); refill: false toglie la ricarica di munizioni
 * fra un boss e l'altro.
 */
export const BOSS_RUSH_DECK = Object.freeze([
  Object.freeze({ id: 'turbo', name: 'Turbo', blurb: 'i boss si muovono il 25% più veloci', speed: 1.25, hp: 0, time: 0, refill: true }),
  Object.freeze({ id: 'corazza', name: 'Corazza', blurb: 'ogni boss ha due cuori in più', speed: 1, hp: 2, time: 0, refill: true }),
  Object.freeze({ id: 'cronometro', name: 'Cronometro', blurb: 'due minuti per boss, poi la gabbia si chiude', speed: 1, hp: 0, time: 120, refill: true }),
  Object.freeze({ id: 'secco', name: 'Secco', blurb: 'le munizioni non si ricaricano fra un boss e l’altro', speed: 1, hp: 0, time: 0, refill: false }),
  Object.freeze({ id: 'furia', name: 'Furia', blurb: 'un cuore in più e il 15% di velocità', speed: 1.15, hp: 1, time: 0, refill: true }),
]);

/** La zona che compare sulla mappa, con le stesse chiavi delle altre regioni. */
export const BOSS_RUSH_ZONE = Object.freeze({
  id: BOSS_RUSH_ZONE_ID,
  name: BOSS_RUSH_TITLE,
  shortName: 'Gabbia dei Sette',
  x: 880,
  y: 580,
  color: '#e0b23a',
  bonus: true,
  description: 'Sette boss di fila con tre mutatori pescati prima di entrare: si apre solo a partita finita.',
});

/**
 * Il livello della gabbia: non è l'arena a stanze delle ondate, è il ring del
 * torneo. Una piazza, un ring rialzato di un gradino, quattro pali e le tribune:
 * niente muri e niente celle, perché qui si combatte uno alla volta e il boss
 * deve poter girare intorno al gatto senza finire in un corridoio.
 */
export const BOSS_RUSH_LEVEL = Object.freeze({
  id: BOSS_RUSH_ZONE_ID,
  name: BOSS_RUSH_TITLE,
  sub: 'Sette boss di fila sul ring del torneo',
  intro: 'Non è una gabbia: è un ring. Sette avversari, un gatto, nessuna pausa fra un round e l’altro.',
  chapter: 'Gabbia dei Sette',
  rules: { gemGoal: 0 },
  blockIndex: -3,
  levelInBlock: 1,
  legacy: false,
  tutorial: false,
  // Ring: nessun cunicolo, nessun cancello, nessuna isola da saltare.
  ringArena: true,
  waveArena: false,
  bossMap: false,
  seed: 4711,
  islands: 0,
  sky: [0x2a5aa8, 0x9ad0f0],
  fog: 0xa8cfe8,
  grass: 0x4e8a4e,
  earth: 0xb0a48c,
  ring: 0xe8dfc8,
  plaza: 0x93a08a,
  accent: 0xd8b23a,
  props: [],
  water: null,
  landmarks: [],
  friends: [],
  atmosphere: { weather: 'petali', hemi: 0xfff4de, fogNear: 46, fogFar: 150 },
  traps: [],
  enemy: { kind: 'guard', name: 'Giudice di gara', color: 0x3e6ab8, weak: 'both', speed: 2.4, hp: 1, density: 0 },
  boss: { kind: 'guard', name: 'Giudice di gara', color: 0x3e6ab8, hp: 2 },
  music: { root: 40, bpm: 148, pat: 0 },
});

/**
 * Generatore deterministico: stesso seme, stessa sequenza, su ogni macchina.
 * Il seme passa prima da uno scramble: i tentativi sono 1, 2, 3, e senza
 * mescolarli i primi semi darebbero quasi sempre la stessa mano.
 */
function mulberry32(seed) {
  let a = Math.floor(Number(seed) || 1) >>> 0;
  a = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  a = (a ^ (a >>> 13)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Tre mutatori distinti, pescati dal mazzo con il seme dei tentativi.
 * Il seme è il numero del tentativo: la prima partita ha sempre gli stessi
 * tre, la seconda altri, e chi ricarica la pagina non può ritirare il dado.
 */
export function drawMutators(seed) {
  const rng = mulberry32(Math.max(1, Math.floor(Number(seed) || 1)));
  const pool = [...BOSS_RUSH_DECK];
  const out = [];
  while (out.length < Math.min(BOSS_RUSH_MUTATORS, pool.length)) {
    const pick = Math.floor(rng() * pool.length);
    out.push(pool.splice(pick, 1)[0]);
  }
  return out;
}

/** Riassunto leggibile dei mutatori di una partita. */
export function mutatorSummary(mutators) {
  const list = Array.isArray(mutators) ? mutators : [];
  if (!list.length) return 'Nessun mutatore: la gabbia è quella normale.';
  return list.map((mutator) => `${mutator.name}: ${mutator.blurb}`).join(' · ');
}

/** Effetti cumulati dei mutatori attivi. */
export function mutatorEffects(mutators) {
  const list = Array.isArray(mutators) ? mutators : [];
  return {
    speed: list.reduce((value, mutator) => value * (Number(mutator.speed) || 1), 1),
    hp: list.reduce((value, mutator) => value + (Number(mutator.hp) || 0), 0),
    time: list.reduce((value, mutator) => Math.max(value, Number(mutator.time) || 0), 0),
    refill: list.every((mutator) => mutator.refill !== false),
  };
}

/** Definizione del boss i-esimo, già piegata dai mutatori. */
export function bossRushFoe(index, mutators) {
  const n = Math.max(0, Math.min(BOSS_RUSH_BOSSES.length - 1, Math.floor(Number(index) || 0)));
  const base = BOSS_RUSH_BOSSES[n];
  const effects = mutatorEffects(mutators);
  return {
    kind: base.kind,
    name: base.name,
    color: base.color,
    hp: base.hp + effects.hp,
    speed: Number((3.4 * effects.speed).toFixed(2)),
    timeLimit: effects.time,
  };
}

/** Partita nuova: boss in fila, mutatori pescati, niente ricariche. */
export function newBossRushRun({ seed = 1, hearts = 7 } = {}) {
  const attempt = Math.max(1, Math.floor(Number(seed) || 1));
  const mutators = drawMutators(attempt);
  const effects = mutatorEffects(mutators);
  return {
    seed: attempt,
    index: 0,
    phase: 'ready',
    bossTime: 0,
    total: BOSS_RUSH_BOSSES.length,
    cleared: 0,
    score: 0,
    mutators,
    refill: effects.refill,
    hearts: Math.max(1, Math.floor(Number(hearts) || 7)),
    seconds: 0,
  };
}

/** Boss in campo, oppure null a partita chiusa. */
export function currentBoss(run) {
  if (!run || run.phase === 'over') return null;
  if (run.index >= BOSS_RUSH_BOSSES.length) return null;
  return bossRushFoe(run.index, run.mutators);
}

/** Parte il boss in campo: l'orologio del mutatore Cronometro riparte da zero. */
export function beginBoss(run) {
  if (!run) return null;
  return { ...run, phase: 'fight', bossTime: 0 };
}

/** Punti di un boss: base più il tempo risparmiato, mai sotto la base. */
export function bossPoints(index, seconds) {
  const n = Math.max(0, Math.floor(Number(index) || 0));
  const taken = Math.max(0, Number(seconds) || 0);
  return 300 + 150 * (n + 1) + Math.max(0, 240 - Math.floor(taken) * 4);
}

/** Boss abbattuto: punti, attesa e conteggio. Chiamare una volta sola. */
export function registerBossDown(run, seconds = 0) {
  if (!run || run.phase !== 'fight') return run;
  const points = bossPoints(run.index, seconds);
  return {
    ...run,
    phase: 'cleared',
    score: (run.score || 0) + points,
    cleared: (run.cleared || 0) + 1,
    bossTime: 0,
    lastPoints: points,
  };
}

/** Passa al boss successivo, oppure chiude la partita se era l'ultimo. */
export function nextBoss(run) {
  if (!run) return null;
  const next = (run.index || 0) + 1;
  if (next >= BOSS_RUSH_BOSSES.length) return { ...run, phase: 'over', bossTime: 0 };
  return { ...run, index: next, phase: 'fight', bossTime: 0 };
}

/** Il cronometro del boss è scaduto: la gabbia si chiude. */
export function bossTimeout(run) {
  if (!run || run.phase !== 'fight') return run;
  return { ...run, phase: 'over', reason: 'timeout' };
}

/**
 * Partita chiusa, con la ragione: ko, tempo scaduto o gabbia svuotata.
 * La ragione si scrive anche se la partita era già chiusa da `nextBoss`, che
 * segna solo la fine della fila: senza questo, chi svuota la gabbia leggerebbe
 * un pannello senza motivo.
 */
export function endBossRush(run, reason = 'ko') {
  if (!run) return null;
  const won = (run.cleared || 0) >= BOSS_RUSH_BOSSES.length;
  const finalReason = won ? 'won' : (run.reason || reason);
  if (run.phase === 'over') return run.reason === finalReason ? run : { ...run, reason: finalReason };
  return { ...run, phase: 'over', reason: finalReason };
}

/** Riepilogo per l'interfaccia. */
export function bossRushStatus(run) {
  if (!run) {
    return { index: 0, number: 1, total: BOSS_RUSH_BOSSES.length, name: '', cleared: 0, score: 0, phase: 'ready', bossTime: 0, timeLimit: 0 };
  }
  const foe = currentBoss(run);
  return {
    index: run.index || 0,
    number: Math.min(BOSS_RUSH_BOSSES.length, (run.index || 0) + 1),
    total: BOSS_RUSH_BOSSES.length,
    name: foe?.name || '',
    cleared: run.cleared || 0,
    score: run.score || 0,
    phase: run.phase || 'ready',
    bossTime: run.bossTime || 0,
    timeLimit: foe?.timeLimit || 0,
  };
}

/** Vinto solo se sono caduti tutti e sette. */
export function bossRushWon(run) {
  return Boolean(run) && run.phase === 'over' && (run.cleared || 0) >= BOSS_RUSH_BOSSES.length;
}

/**
 * Sblocco: la gabbia compare quando l'ultima tappa delle zone è completata,
 * cioè dopo l'avventura e i titoli di coda. L'Archivio non conta.
 */
export function bossRushUnlocked(progress) {
  return progress?.best?.[FINAL_LEVEL.id]?.done === true;
}

/**
 * Sblocco delle schede dei boss nella raccolta amici: servono la partita
 * chiusa e i sette abbattuti nella gabbia. `cleared` è il massimo di boss
 * battuti in una sola partita, quindi un tentativo interrotto al quarto non
 * basta: la fila va svuotata tutta.
 */
export function bossRushCodexUnlocked(progress) {
  if (!bossRushUnlocked(progress)) return false;
  return normalizeBossRushRecord(progress?.bossrush).cleared >= BOSS_RUSH_BOSSES.length;
}

/**
 * Record salvato, sempre numerico: il salvataggio non deve gonfarsi.
 */
export function normalizeBossRushRecord(raw) {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const int = (number, max) => Math.min(max, Math.max(0, Math.floor(Number(number) || 0)));
  return {
    best: int(value.best, 999999),
    cleared: int(value.cleared, BOSS_RUSH_BOSSES.length),
    runs: int(value.runs, 999999),
  };
}

/**
 * Il premio della gabbia: Gioppino. Non è in nessuna gabbia delle tappe e non
 * si sblocca in altro modo, quindi la sua presenza nella raccolta si legge dal
 * record: sette boss in fila in una sola partita. Legarlo al record invece che
 * al singolo tentativo serve anche ai salvataggi vecchi, che il giorno dopo il
 * premio non ce l'hanno.
 */
export const RUSH_FRIEND = 'Gioppino';

/** true se il record dice che la fila è stata svuotata tutta. */
export function rushFriendEarned(bossrush) {
  return normalizeBossRushRecord(bossrush).cleared >= BOSS_RUSH_BOSSES.length;
}

/**
 * Aggiunge Gioppino alla raccolta se la partita è stata vinta davvero.
 * Ritorna true solo la prima volta: chi rigioca la gabbia non se lo ritrova
 * doppio, e `progress.friends` resta un elenco di nomi.
 */
export function grantBossRushFriend(progress, run) {
  if (!progress || typeof progress !== 'object') return false;
  if (!bossRushWon(run) && !rushFriendEarned(progress.bossrush)) return false;
  const friends = Array.isArray(progress.friends) ? progress.friends : [];
  if (friends.includes(RUSH_FRIEND)) return false;
  progress.friends = [...friends, RUSH_FRIEND];
  return true;
}
