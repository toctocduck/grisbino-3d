// Modalità «GRISBINO CI HAI ROTTO IL C4220!»: ondate a numero chiuso.
//
// Regole in breve, tutte qui e tutte pure (nessun DOM, nessun three.js):
// - ogni ondata ha un numero fisso di nemici, crescente di tre in tre;
// - i nemici entrano a gruppi, mai tutti insieme;
// - ogni tre ondate si apre una zona nuova dell'arena, fino a quattro;
// - la squadra è la fila dei personaggi giocabili: Grisbino per primo, poi
//   fino a quattro amici. Quando chi è in campo esaurisce i cuori, il comando
//   passa al successivo; se non c'è un successivo la partita è finita;
// - gli amici non ancora toccati dal comando combattono da soli (src/allies.js).
//
// Il modulo espone anche le definizioni dei nemici delle ondate, così main.js
// non deve conoscerle e i test possono verificarle senza costruire modelli.

export const WAVES_TITLE = 'GRISBINO CI HAI ROTTO IL C4220!';
export const WAVES_SQUAD_MAX = 4;
export const WAVES_ALLY_HEARTS = 3;
export const WAVES_ZONE_STEP = 3;
export const WAVES_ZONES = 4;
export const WAVES_FIRST_COUNT = 4;
export const WAVES_GROWTH = 3;
/** Massimo di nemici in scena insieme: dodici, cioè tre per stanza aperta. */
export const WAVES_BATCH_MAX = 12;
/** Intervallo fra due comparse: lento all'inizio, fitto da metà partita in poi. */
export const WAVES_SPAWN_SLOW = 1.15;
export const WAVES_SPAWN_FAST = 0.45;

/** Nemici delle ondate: nome, colore e debolezza vengono dalle zone del gioco. */
export const WAVE_FOES = {
  guard: { name: 'Guardia comunale', color: 0x3e6ab8, weak: 'both' },
  bigot: { name: 'Neo-bigotto', color: 0x6a5a7a, weak: 'slap' },
  coyote: { name: 'Il solito coyote', color: 0xb98a5a, weak: 'charge' },
  cultist: { name: 'Cultista del 5G', color: 0x6a3a9a, weak: 'both' },
  drone: { name: 'Drone marziano', color: 0xb8bcc8, weak: 'slap' },
  croc: { name: 'Coccodrillo in gonnella', color: 0x5a9a5a, weak: 'slap' },
  magic: { name: 'Creatura del bosco', color: 0x7a4ab8, weak: 'both' },
  mantis: { name: 'Mantide col rossetto', color: 0x5a9a4a, weak: 'charge' },
  cat: { name: 'Gatto coi guanti', color: 0x3a3a46, weak: 'both' },
  tree: { name: 'Barbalbero', color: 0x6a4a2a, weak: 'both' },
  rapajoe: { name: 'Rapajoe', color: 0xa85a3a, weak: 'slap' },
  spider: { name: 'Topo-Ragno', color: 0x8a3ab8, weak: 'slap' },
  detective: { name: 'Ombra del covo', color: 0x4a4a5a, weak: 'slap' },
};

/** Ordine fisso delle comparse: le ondate cambiano composizione, non il caso. */
export const WAVE_ORDER = ['guard', 'bigot', 'coyote', 'cultist', 'drone', 'croc', 'magic', 'mantis', 'cat', 'tree', 'rapajoe', 'spider', 'detective'];

/**
 * Difficoltà della leva: più ondate, più cuori, più velocità e soprattutto più
 * nemici in scena insieme.
 *
 * Prima il gruppo si fermava a sette e l'intervallo restava fisso a 1,05
 * secondi: da lì in poi un'ondata da sessanta nemici non era più difficile di
 * una da venti, era solo più lunga, perché in scena ce n'erano sempre tre o
 * quattro. Ora il gruppo cresce di quasi uno a ogni ondata fino a dodici, e
 * l'intervallo fra una comparsa e l'altra scende da 1,15 a 0,45 secondi. I
 * totali non cambiano: cambia quanto fitta è la pressione.
 */
export function waveDifficulty(index) {
  const n = Math.max(1, Math.floor(Number(index) || 1));
  const interval = Math.max(WAVES_SPAWN_FAST, WAVES_SPAWN_SLOW - 0.05 * (n - 1));
  return {
    hp: 1 + Math.floor((n - 1) / 4),
    speed: Math.min(6.2, 2.2 + (n - 1) * 0.14),
    batch: Math.min(WAVES_BATCH_MAX, 2 + Math.floor(n * 0.85)),
    interval: Math.round(interval * 100) / 100,
  };
}

/** Nemici dell'ondata: numero chiuso e crescente. */
export function waveCount(index) {
  const n = Math.max(1, Math.floor(Number(index) || 1));
  return WAVES_FIRST_COUNT + WAVES_GROWTH * (n - 1);
}

/** Composizione dell'ondata: i tipi ruotano, garantendo varietà già alla prima. */
export function waveKinds(index) {
  const n = Math.max(1, Math.floor(Number(index) || 1));
  const total = waveCount(n);
  const kinds = [];
  for (let i = 0; i < total; i++) kinds.push(WAVE_ORDER[(i * 3 + n - 1) % WAVE_ORDER.length]);
  return kinds;
}

/**
 * Piano completo di un'ondata.
 * @returns {{index:number,total:number,kinds:string[],hp:number,speed:number,batch:number,zones:number}}
 */
export function waveSpec(index) {
  const n = Math.max(1, Math.floor(Number(index) || 1));
  const difficulty = waveDifficulty(n);
  return {
    index: n,
    total: waveCount(n),
    kinds: waveKinds(n),
    hp: difficulty.hp,
    speed: difficulty.speed,
    batch: difficulty.batch,
    interval: difficulty.interval,
    zones: zonesForWave(n),
  };
}

/** Zone aperte all'inizio dell'ondata n: la prima sempre, poi una ogni tre. */
export function zonesForWave(index) {
  const n = Math.max(1, Math.floor(Number(index) || 1));
  return Math.min(WAVES_ZONES, 1 + Math.floor((n - 1) / WAVES_ZONE_STEP));
}

/** Ondata in cui si apre una zona: la 1 è già aperta, la 2 alla quarta, ecc. */
export function zoneOpenWave(zone) {
  const z = Math.max(1, Math.min(WAVES_ZONES, Math.floor(Number(zone) || 1)));
  if (z === 1) return 1;
  return (z - 1) * WAVES_ZONE_STEP + 1;
}

/** Difficoltà del nemico dell'ondata, pronta per `new Enemy`. */
export function waveFoe(kind, index) {
  const base = WAVE_FOES[kind] || WAVE_FOES.guard;
  const difficulty = waveDifficulty(index);
  return {
    kind: WAVE_FOES[kind] ? kind : 'guard',
    name: base.name,
    color: base.color,
    weak: base.weak,
    speed: Number(difficulty.speed.toFixed(2)),
    hp: difficulty.hp,
    density: 0,
    // Nell'arena un nemico non gironzola vicino a dove è comparso: cerca il
    // giocatore in tutta la mappa. Con i cancelli chiusi resta comunque nella
    // sua stanza, perché `blockedAt` non lo fa passare.
    hunt: true,
  };
}

/** La modalità si apre solo a partita finita: tutte le tappe completate. */
export function wavesUnlocked(completedLevels, totalLevels) {
  const done = Math.max(0, Math.floor(Number(completedLevels) || 0));
  const total = Math.max(0, Math.floor(Number(totalLevels) || 0));
  return total > 0 && done >= total;
}

/** Scelta della squadra: nomi validi, senza doppioni, al massimo quattro. */
export function squadSelection(freedNames, chosen, limit = WAVES_SQUAD_MAX) {
  const freed = new Set((Array.isArray(freedNames) ? freedNames : []).filter((name) => typeof name === 'string'));
  const picks = Array.isArray(chosen) ? chosen : [];
  const max = Math.max(0, Math.floor(Number(limit) || 0));
  const out = [];
  for (const name of picks) {
    if (typeof name !== 'string' || !freed.has(name) || out.includes(name)) continue;
    out.push(name);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Partita nuova. `order` è la fila dei giocabili: Grisbino e poi la squadra.
 * `current` è l'indice di chi è al comando; `lost` i nomi già ko.
 */
export function newWaveRun({ squad = [], hearts = WAVES_ALLY_HEARTS } = {}) {
  const names = (Array.isArray(squad) ? squad : []).filter((name) => typeof name === 'string').slice(0, WAVES_SQUAD_MAX);
  const hp = Math.max(1, Math.floor(Number(hearts) || WAVES_ALLY_HEARTS));
  return {
    order: ['Grisbino', ...names],
    current: 0,
    lost: [],
    wave: 0,
    phase: 'ready',
    remaining: 0,
    spawned: 0,
    total: 0,
    kills: 0,
    bestZone: 1,
    hearts: hp,
  };
}

/** Chi sta giocando adesso. */
export function activeHero(run) {
  if (!run) return 'Grisbino';
  return run.order?.[run.current] || null;
}

/** Compagni ancora in piedi che non sono al comando. */
export function companions(run) {
  if (!run) return [];
  const lost = new Set(run.lost || []);
  return (run.order || []).slice((run.current || 0) + 1).filter((name) => !lost.has(name));
}

/** Squadra viva, comando compreso. */
export function squadAlive(run) {
  if (!run) return 0;
  const lost = new Set(run.lost || []);
  return (run.order || []).filter((name) => !lost.has(name)).length;
}

/**
 * Un compagno cade per mano dei nemici: esce dalla fila senza spostare il
 * comando. Serve a non resuscitarlo per errore quando tocca a lui.
 */
export function allyDown(run, name) {
  if (!run || typeof name !== 'string' || !name) return run;
  const order = run.order || [];
  if (!order.includes(name) || (run.lost || []).includes(name)) return run;
  return { ...run, lost: [...(run.lost || []), name] };
}

/** Chi è in campo è ko: passa il comando, oppure la partita finisce. */
export function heroDown(run) {
  if (!run) return { run, next: null, over: true };
  const hero = activeHero(run);
  const lost = hero ? [...run.lost, hero] : [...run.lost];
  // Il comando salta i compagni già caduti: la fila è quella dei vivi.
  const order = run.order || [];
  let nextIndex = (run.current || 0) + 1;
  while (nextIndex < order.length && lost.includes(order[nextIndex])) nextIndex++;
  const next = order[nextIndex] || null;
  // Se il comando cade durante la pausa tra due ondate, la pausa resta: il
  // cambio avatar non deve rimettere in moto i contatori a metà intermezzo.
  const cleared = run.phase === 'cleared' && next;
  const updated = { ...run, lost, current: next ? nextIndex : run.current, phase: !next ? 'over' : cleared ? 'cleared' : 'play' };
  return { run: updated, next, over: !next };
}

/** Inizio ondata: conta i nemici e azzera i contatori di comparsa. */
export function beginWave(run, index = null) {
  if (!run) return null;
  const n = Number.isInteger(index) ? index : (run.wave || 0) + 1;
  const spec = waveSpec(n);
  return {
    ...run,
    wave: spec.index,
    phase: 'play',
    remaining: spec.total,
    spawned: 0,
    total: spec.total,
    bestZone: Math.max(run.bestZone || 1, spec.zones),
  };
}

/** Un nemico è comparso: non conta come ucciso, solo come già in scena. */
export function registerSpawn(run, count = 1) {
  if (!run) return null;
  return { ...run, spawned: Math.min(run.total, (run.spawned || 0) + Math.max(0, Math.floor(Number(count) || 0))) };
}

/** Un nemico è caduto: quando il conto arriva a zero l'ondata è chiusa. */
export function registerKill(run, count = 1) {
  if (!run) return null;
  const killed = Math.max(0, Math.floor(Number(count) || 0));
  const remaining = Math.max(0, (run.remaining || 0) - killed);
  return { ...run, remaining, kills: (run.kills || 0) + killed, phase: remaining === 0 ? 'cleared' : run.phase };
}

/** Nemici ancora da far comparire in questa ondata. */
export function pendingSpawns(run) {
  if (!run) return 0;
  return Math.max(0, (run.total || 0) - (run.spawned || 0));
}

/** L'ondata è chiusa e si può passare alla successiva. */
export function waveCleared(run) {
  return Boolean(run) && run.phase === 'cleared' && (run.remaining || 0) === 0;
}

/** Riepilogo per l'interfaccia: ondata, nemici rimasti, squadra viva. */
export function waveStatus(run) {
  if (!run) return { wave: 0, alive: 0, remaining: 0, squad: 0, hero: 'Grisbino' };
  return {
    wave: run.wave || 0,
    alive: run.remaining || 0,
    remaining: run.remaining || 0,
    squad: squadAlive(run),
    hero: activeHero(run),
  };
}

/**
 * Livello sintetico dell'arena: non sta in LEVELS, non ha portale né cimeli.
 * Serve a costruire il mondo (src/world.js, ramo waveArena) e a riusare il
 * Player senza inventare un secondo motore.
 */
export const WAVE_LEVEL = {
  id: 'waves',
  name: WAVES_TITLE,
  sub: 'Ondate a numero chiuso nelle stanze del C4220',
  intro: 'Grisbino ha rotto il C4220: le ondate non finiscono più. Tieni la squadra viva il più possibile.',
  chapter: 'Ondate',
  rules: { gemGoal: 0 },
  blockIndex: -2,
  levelInBlock: 1,
  legacy: false,
  tutorial: false,
  waveArena: true,
  bossMap: false,
  seed: 4220,
  islands: 0,
  sky: [0x140e22, 0x4a2a5a],
  fog: 0x2a1a3a,
  grass: 0x4a3a56,
  earth: 0x2a2030,
  props: ['lantern'],
  water: null,
  landmarks: [],
  friends: [],
  atmosphere: { weather: 'scintille', hemi: 0xd8b8ff, fogNear: 14, fogFar: 72 },
  traps: [],
  enemy: { kind: 'guard', name: 'Guardia comunale', color: 0x3e6ab8, weak: 'both', speed: 2.4, hp: 1, density: 0 },
  boss: { kind: 'guard', name: 'Guardia comunale', color: 0x3e6ab8, hp: 2 },
  music: { root: 40, bpm: 148, pat: 0 },
};
