// Corsa del giorno: una pista che nessuno ha disegnato a mano e che cambia ogni
// giorno. Il seme della pista è la data (aaaammgg), quindi chiunque giochi lo
// stesso giorno trova la stessa pista e i tempi si possono confrontare.
//
// La promessa non è «divertente», è più stretta e verificabile: la pista si
// finisce. Il pianificatore costruisce un candidato, un validatore ne misura
// ogni salto con le costanti di salto vere del giocatore (src/player.js) e, se
// un salto non è coperto dalla fisica, il candidato si scarta e si prova il
// successivo. Se nessun candidato passa resta una pista di riserva dritta, che
// per costruzione è sempre percorribile.

import { LEVELS } from './levels.js';
import { PHYSICS, WIND_PEAK } from './player.js';
import { mulberry32 } from './util.js';
import { hazardLabel, hazardRules, pickHazards } from './daily-hazards.js';

/** Quanti candidati si provano prima di ripiegare sulla pista di riserva. */
export const DAILY_ATTEMPTS = 16;
/** Isola minima e massima di una pista del giorno. */
export const DAILY_ISLANDS = { min: 8, max: 12 };
/** Quota della portata teorica del salto che si dà per buona. */
export const DAILY_SAFETY = 0.82;
/** Quota dell'altezza massima del salto usata come dislivello consentito. */
export const DAILY_RISE_SAFETY = 0.9;
/** Quota dei salti che può chiedere il doppio salto prima di essere troppa. */
export const DAILY_DOUBLE_SHARE = 0.34;
/** Forbice della durata stimata, in secondi. */
export const DAILY_TIME = { min: 12, max: 180 };
/** Velocità media ipotizzata per stimare la durata: meno della corsa piena. */
export const DAILY_PACE = 6.5;
/**
 * Nemici della corsa: mostri normali, niente boss, pescati da un mazzo di
 * archetipi già disegnati in src/models.js. La densità è più bassa di una tappa
 * della storia e l'esemplare pescato ruota, così la pista è assortita.
 */
export const DAILY_ENEMY_POOL = Object.freeze([
  { kind: 'guard', name: 'Guardia di ronda', color: 0x3e6ab8, speed: 2.5, hp: 1, weak: 'both' },
  { kind: 'coyote', name: 'Coyote di passaggio', color: 0xb98a5a, speed: 3.2, hp: 1, weak: 'charge' },
  { kind: 'cultist', name: 'Cultista del 5G', color: 0x6a3a9a, speed: 2.9, hp: 1, weak: 'both' },
  { kind: 'bigot', name: 'Neo-bigotto', color: 0x6a5a7a, speed: 2.4, hp: 1, weak: 'slap' },
  { kind: 'croc', name: 'Coccodrillo in gonnella', color: 0x5a9a5a, speed: 2.7, hp: 1, weak: 'both' },
  { kind: 'drone', name: 'Drone marziano', color: 0xb8bcc8, speed: 3.1, hp: 1, weak: 'charge' },
  { kind: 'magic', name: 'Creatura del bosco', color: 0x7a4ab8, speed: 2.6, hp: 1, weak: 'both' },
  { kind: 'detective', name: 'Ombra del covo', color: 0x4a4a5a, speed: 2.8, hp: 1, weak: 'slap' },
]);
/** Quanti archetipi diversi scendono in pista in un giorno. */
export const DAILY_ENEMY_COUNT = Object.freeze({ min: 2, max: 3 });
/** Quanto spesso un'isola ospita un nemico: meno di una tappa della storia. */
export const DAILY_ENEMY_DENSITY = 0.55;

/** Costo in secondi di ogni salto (camera, mira, attesa). */
const HOP_COST = 0.55;

const MONTHS = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
];

const pad2 = (value) => String(value).padStart(2, '0');

/* ---------- data e seme ---------- */

/** Codice della corsa: la data locale in forma aaaammgg. */
export function dailyCode(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return `${year}${pad2(month)}${pad2(day)}`;
}

/** Scompone un codice aaaammgg; null se non è una data vera. */
export function parseDailyCode(code) {
  const text = String(code ?? '');
  if (!/^\d{8}$/.test(text)) return null;
  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(4, 6));
  const day = Number(text.slice(6, 8));
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(year, month - 1, day);
  if (probe.getMonth() !== month - 1 || probe.getDate() !== day) return null;
  return { year, month, day };
}

/** Data in lingua: «23 dicembre 2026». */
export function dailyLabel(code) {
  const parts = parseDailyCode(code);
  if (!parts) return String(code ?? '');
  return `${parts.day} ${MONTHS[parts.month - 1]} ${parts.year}`;
}

/**
 * Seme del candidato numero `attempt` per una data: stesso giorno e stesso
 * tentativo danno sempre la stessa pista, su qualunque macchina.
 */
export function dailySeed(code, attempt = 0) {
  const text = `${code}:${attempt}`;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return ((hash >>> 0) % 1000000) + 1;
}

/** Tempo in forma leggibile: «1:23,4». */
export function dailyTime(seconds) {
  const value = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(value / 60);
  const rest = value - minutes * 60;
  return `${minutes}:${rest.toFixed(1).replace('.', ',').padStart(4, '0')}`;
}

/* ---------- definizione del livello ---------- */

/** I livelli della storia prestano lo scenario: la pista è nuova, l'aria no. */
function palettePool() {
  return LEVELS.filter((level) => Array.isArray(level.sky) && level.grass !== undefined
    && level.earth !== undefined && Array.isArray(level.props) && level.props.length > 0);
}

/**
 * Definizione sintetica di un candidato: si pescano scenario, isole e seme dallo
 * stesso rng, così la scelta è ripetibile. Nessun amico, nessun boss, nessuna
 * trappola: la corsa è arrivare all'arena.
 */
/** Mazzo di nemici del giorno: due o tre archetipi, sempre diversi fra loro. */
export function dailyRoster(code, attempt = 0) {
  const rng = mulberry32(dailySeed(code, attempt) + 5150);
  const deck = DAILY_ENEMY_POOL.map((entry) => ({ ...entry }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const span = DAILY_ENEMY_COUNT.max - DAILY_ENEMY_COUNT.min + 1;
  const wanted = DAILY_ENEMY_COUNT.min + Math.floor(rng() * span);
  return deck.slice(0, Math.max(1, Math.min(deck.length, wanted)));
}

export function dailyDef(code, attempt = 0) {
  const seed = dailySeed(code, attempt);
  const rng = mulberry32(seed + 991);
  const pool = palettePool();
  const palette = pool[Math.floor(rng() * pool.length)] || LEVELS[0];
  const span = DAILY_ISLANDS.max - DAILY_ISLANDS.min + 1;
  const islands = DAILY_ISLANDS.min + Math.floor(rng() * span);
  // Ostacoli e nemici pescano da semi propri: accendere un ostacolo non cambia
  // la geometria della pista già validata.
  const hazards = pickHazards(code, attempt);
  return {
    id: `daily-${code}`,
    daily: true,
    code,
    name: `Corsa del ${dailyLabel(code)}`,
    sub: 'Pista generata dalla data di oggi',
    seed,
    islands,
    blockIndex: 0,
    sky: [...palette.sky],
    fog: palette.fog,
    grass: palette.grass,
    earth: palette.earth,
    props: [...palette.props],
    landmarks: [...(palette.landmarks || [])],
    atmosphere: { ...(palette.atmosphere || {}) },
    traps: [],
    music: { ...(palette.music || {}) },
    friends: [],
    hazards,
    hazardLabel: hazards.label,
    enemyRoster: dailyRoster(code, attempt),
    enemyDensity: DAILY_ENEMY_DENSITY,
    rules: hazardRules(hazards),
  };
}

/**
 * Pista di riserva: nessuna isola da saltare, solo il pianale di partenza e
 * l'arena a un salto di distanza. Il generatore la produce sempre uguale e la
 * fisica la copre sempre, quindi il ripiego non può chiudere la corsa.
 */
export function safeDailyDef(code) {
  return {
    id: `daily-${code}`,
    daily: true,
    code,
    name: `Corsa del ${dailyLabel(code)}`,
    sub: 'Pista di riserva',
    seed: dailySeed(code, -1),
    islands: 0,
    blockIndex: 0,
    sky: [0x7fc8ff, 0xffe9b8],
    fog: 0xcfeaff,
    grass: 0x69c24a,
    earth: 0x8a5a3a,
    props: ['tree'],
    landmarks: [],
    atmosphere: { weather: 'petali', hemi: 0xfff4de, fogNear: 34, fogFar: 120 },
    traps: [],
    music: { root: 55, bpm: 112, pat: 0 },
    friends: [],
    // La riserva è il ripiego: nessun ostacolo, nessun nemico, nessuno shader.
    hazards: null,
    hazardLabel: '',
    enemyRoster: [],
    enemyDensity: 0,
    rules: {},
  };
}

/* ---------- geometria e validazione ---------- */

/**
 * Il piano di un mondo già costruito: la catena principale, cioè partenza e
 * isole del sentiero, più l'arena. Le deviazioni laterali e i rami degli amici
 * restano fuori perché non sono obbligatori e falserebbero le distanze.
 */
export function worldPlan(world) {
  const flat = (platform) => ({
    x: platform.x, y: platform.y, z: platform.z, w: platform.w, d: platform.d, role: platform.role,
  });
  const main = (world?.platforms || [])
    .filter((platform) => platform.role === 'start' || platform.role === 'path' || platform.role === 'arena')
    .map(flat);
  if (!main.length) return { start: null, islands: [], arena: null };
  const arena = main.find((platform) => platform.role === 'arena') || null;
  const islands = main.filter((platform) => platform !== arena);
  return {
    start: world?.start ? { x: world.start.x, y: world.start.y, z: world.start.z } : null,
    islands,
    arena,
  };
}

/** Distanza orizzontale fra i bordi di due piattaforme: il vuoto da saltare. */
export function rectGap(a, b) {
  const dx = Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2);
  const dz = Math.max(0, Math.abs(a.z - b.z) - (a.d + b.d) / 2);
  return Math.hypot(dx, dz);
}

/**
 * Cosa copre un salto a quota `dy`: altezza massima raggiunta e portata
 * orizzontale fino al momento in cui si torna a quella quota. Il modello è
 * quello vero di src/player.js: salto pieno, secondo salto a 0,9 della spinta
 * nel punto più alto, velocità orizzontale piena, nessuna planata e nessuna
 * spinta esterna. La planata resta fuori perché allunga solo le discese, e non
 * serve a garantire che un salto in salita si copra.
 */
export function jumpWindow(dy, physics = PHYSICS, options = {}) {
  const jump = Number(physics.jump) || 0;
  const gravity = Number(physics.gravity) || 1;
  const speed = Number(physics.speed) || 0;
  const doubleJump = options.doubleJump !== false;
  const first = (jump * jump) / (2 * gravity);
  const second = doubleJump ? ((0.9 * jump) * (0.9 * jump)) / (2 * gravity) : 0;
  const maxHeight = first + second;
  if (dy > maxHeight) return { maxHeight, reach: 0, airtime: 0, impossible: true };
  const rise = jump / gravity + (doubleJump ? (0.9 * jump) / gravity : 0);
  const airtime = rise + Math.sqrt((2 * (maxHeight - dy)) / gravity);
  return { maxHeight, reach: speed * airtime, airtime, impossible: false };
}

/**
 * Verifica un piano con la fisica vera. `ok` vuol dire tre cose: ogni salto
 * della catena entra nella portata e nel dislivello del doppio salto, i salti
 * che chiedono il doppio salto non sono troppi, e la pista dura il giusto.
 * Il doppio salto è la capacità minima di ogni personaggio, quindi è il metro
 * giusto: chiedere il salto singolo a ogni buco rifiuterebbe le tappe vere del
 * gioco, che al doppio salto si affidano solo ogni tanto.
 */
/**
 * Margine di sicurezza dei salti quando la pista è ostile. Il ghiaccio toglie
 * controllo in atterraggio e il muro di fiamme obbliga a cadere al centro
 * dell'isola invece che sul bordo, quindi il vuoto coperto deve essere più
 * corto del normale.
 */
export function hazardSafety(rules = {}) {
  let safety = DAILY_SAFETY;
  if (rules?.ice === true) safety = Math.min(safety, 0.74);
  if (rules?.fireWall) safety = Math.min(safety, 0.78);
  return safety;
}

export function validatePlan(plan, options = {}) {
  const reasons = [];
  const rules = options.rules || {};
  // Vento contrario: la raffica oscilla, quindi il caso peggiore toglie fino a
  // WIND_PEAK volte la sua intensità alla velocità di corsa. Il vento laterale
  // delle tappe della storia non porta `windContrary` e non viene scalato.
  const wind = rules.windContrary === true ? Math.abs(Number(rules.wind) || 0) : 0;
  const physics = {
    speed: Math.max(2.5, PHYSICS.speed - wind * WIND_PEAK),
    jump: PHYSICS.jump * (Number(rules.jumpScale) || 1),
    gravity: PHYSICS.gravity * (Number(rules.gravityScale) || 1),
  };
  const safety = options.safety ?? hazardSafety(rules);
  const riseSafety = options.riseSafety ?? DAILY_RISE_SAFETY;
  const timeRange = options.timeRange !== false;
  const chain = [...(plan?.islands || [])];
  if (plan?.arena) chain.push(plan.arena);
  else reasons.push('Manca l’arena: la corsa non avrebbe traguardo.');
  if (chain.length < 2) reasons.push('La pista non ha abbastanza piattaforme.');
  let worst = 0;
  let hops = 0;
  let length = 0;
  let slack = Infinity;
  let forcedDouble = 0;
  // Controllo di riferimento: fisica piena e margine normale, senza gli
  // ostacoli del giorno. Serve solo a contare i salti che chiedono il doppio,
  // cioè a misurare la pista: col vento contro la portata si accorcia e senza
  // questo riferimento ogni tappa ventosa sembrerebbe tutta doppio salto.
  const plain = { speed: PHYSICS.speed, jump: physics.jump, gravity: physics.gravity };
  for (let index = 1; index < chain.length; index++) {
    const from = chain[index - 1];
    const to = chain[index];
    const dy = to.y - from.y;
    const gap = rectGap(from, to);
    const double = jumpWindow(dy, physics, { doubleJump: true });
    const single = jumpWindow(dy, physics, { doubleJump: false });
    const plainDouble = jumpWindow(dy, plain, { doubleJump: true });
    const plainSingle = jumpWindow(dy, plain, { doubleJump: false });
    hops++;
    length += gap + (from.w + to.w) / 4;
    const riseLimit = double.maxHeight * riseSafety;
    const reachLimit = double.reach * safety;
    const singleCovers = !single.impossible && dy <= single.maxHeight * riseSafety && gap <= single.reach * safety;
    const doubleCovers = !double.impossible && dy <= riseLimit && gap <= reachLimit;
    if (!singleCovers && !doubleCovers) {
      // Il salto non si copre nemmeno col doppio: la pista è rotta.
      if (double.impossible || dy > riseLimit) {
        reasons.push(`Salto ${index}: dislivello ${dy.toFixed(2)} m oltre il limite di ${riseLimit.toFixed(2)} m.`);
      } else {
        reasons.push(`Salto ${index}: vuoto di ${gap.toFixed(2)} m contro una portata utile di ${reachLimit.toFixed(2)} m.`);
      }
    }
    // Il salto entra nel conto dei «doppi obbligatori» solo se a fisica piena
    // non basterebbe il salto singolo.
    const plainCovered = !plainSingle.impossible && dy <= plainDouble.maxHeight * DAILY_RISE_SAFETY
      && gap <= plainSingle.reach * DAILY_SAFETY;
    if (!plainCovered) forcedDouble++;
    if (Number.isFinite(reachLimit)) slack = Math.min(slack, reachLimit - gap);
    worst = Math.max(worst, gap);
  }
  const allowed = Math.max(2, Math.round(hops * DAILY_DOUBLE_SHARE));
  if (forcedDouble > allowed) {
    reasons.push(`${forcedDouble} salti su ${hops} chiedono il doppio salto: massimo ${allowed}.`);
  }
  const seconds = Math.round((length / DAILY_PACE + hops * HOP_COST) * 10) / 10;
  if (timeRange && seconds < DAILY_TIME.min) reasons.push(`Pista troppo corta: ${seconds} s stimati, minimo ${DAILY_TIME.min}.`);
  if (timeRange && seconds > DAILY_TIME.max) reasons.push(`Pista troppo lunga: ${seconds} s stimati, massimo ${DAILY_TIME.max}.`);
  return {
    ok: reasons.length === 0, reasons, hops, forcedDouble, allowedDouble: allowed,
    islands: (plan?.islands || []).length,
    worst: Math.round(worst * 100) / 100,
    length: Math.round(length * 100) / 100,
    seconds,
    slack: Number.isFinite(slack) ? Math.round(slack * 100) / 100 : null,
  };
}

/**
 * Cerca la pista del giorno: prova i candidati in fila e si ferma al primo che
 * supera il validatore. `probe(def)` costruisce il mondo e ne restituisce il
 * piano; resta fuori di qui per non legare questo modulo al motore 3D.
 */
export function planDaily({ code, probe, attempts = DAILY_ATTEMPTS } = {}) {
  if (typeof probe !== 'function') throw new Error('planDaily richiede una funzione probe.');
  const rejected = [];
  for (let attempt = 0; attempt < attempts; attempt++) {
    const def = dailyDef(code, attempt);
    let plan = null;
    try { plan = probe(def); } catch (error) { plan = null; }
    const report = plan
      ? validatePlan(plan, { rules: def.rules })
      : { ok: false, reasons: ['Il mondo del candidato non si è costruito.'], hops: 0, islands: 0 };
    if (report.ok) {
      return { def, plan, report, attempt, attempts: attempt + 1, fallback: false, valid: true, rejected };
    }
    rejected.push({ attempt, seed: def.seed, reasons: report.reasons });
  }
  const def = safeDailyDef(code);
  let plan = null;
  try { plan = probe(def); } catch (error) { plan = null; }
  const report = plan
    ? validatePlan(plan, { rules: def.rules, timeRange: false })
    : { ok: false, reasons: ['La pista di riserva non si è costruita.'], hops: 0, islands: 0 };
  return { def, plan, report, attempt: -1, attempts, fallback: true, valid: report.ok, rejected };
}

/* ---------- record ---------- */

/** Record della corsa: giorno, miglior tempo, corse giocate. */
export function normalizeDailyRecord(record) {
  const value = record && typeof record === 'object' && !Array.isArray(record) ? record : {};
  const code = /^\d{8}$/.test(String(value.code ?? '')) ? String(value.code) : '';
  const best = Math.max(0, Math.min(86400, Math.round((Number(value.best) || 0) * 10) / 10));
  const runs = Math.max(0, Math.min(99999, Math.floor(Number(value.runs) || 0)));
  return { code, best, runs };
}

/** Il record vale solo per il giorno a cui si riferisce. */
export function dailyRecordFor(record, code) {
  const value = normalizeDailyRecord(record);
  if (!code || value.code !== code) return { code, best: 0, runs: 0 };
  return value;
}

/**
 * Una corsa conclusa: i tentativi si contano sempre, il tempo migliore solo se
 * si è arrivati all'arena (`done`). Una corsa persa lascia il record com'era.
 */
export function recordDailyRun(record, code, seconds, options = {}) {
  const current = dailyRecordFor(record, code);
  const time = Math.max(0, Math.min(86400, Math.round((Number(seconds) || 0) * 10) / 10));
  const done = options.done !== false;
  const best = done ? (current.best > 0 ? Math.min(current.best, time) : time) : current.best;
  return { code, best, runs: current.runs + 1 };
}
