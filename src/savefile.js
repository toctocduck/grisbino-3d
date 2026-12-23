// Salvataggi su file con estensione .grisb.
// Formato, tre righe obbligatorie:
//   GRISBINO SAVE 1
//   {"savedAt":"...","game":"grisbino-3d","payload":{...}}
//   #fnv1a64:0123456789abcdef
// Il checksum copre intestazione + JSON + sale fisso. Serve a scoprire
// corruzioni e modifiche casuali, e permette di caricare il salvataggio di
// un'altra persona (non c'è nulla di legato alla macchina). Non è una firma:
// chi legge il codice pubblico può ricalcolare l'hash, quindi non ferma un
// attaccante determinato. Il gioco lato client non ha un segreto da usare.
// Per questo il caricamento rivalida anche la struttura e l'avanzamento.

import { normalizeProgress } from './progression.js';
import { LEVELS, INTRO_LEVELS, INTRO_LEVEL_COUNT, NEW_START, ARCHIVE_START, findFriend } from './levels.js';
import { COLLECTIBLES } from './collectibles.js';
import { normalizeBossRushRecord } from './boss-rush.js';
import { normalizeDailyRecord } from './daily.js';

export const SAVE_EXTENSION = '.grisb';
export const SAVE_MAGIC = 'GRISBINO SAVE';
export const SAVE_VERSION = 1;
export const SAVE_GAME = 'grisbino-3d';
const SALT = 'grisbino-3d/save/v1';

const MAX_GEMS = 9999;
const MAX_WAVES = 9999;
const MAX_PLAYS = 99999;

const KNOWN_COLLECTIBLES = new Set(COLLECTIBLES.map((item) => item.id));
const KNOWN_LEVELS = new Set(LEVELS.map((level) => level.id));
// Ultima tappa di ogni zona nuova: serve ai controlli di coerenza.
const LEVEL_BLOCKS_FINALS = Array.from({ length: 10 }, (_, block) => LEVELS[NEW_START + block * 5 + 4]?.id);
const int = (value, fallback = 0) => {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? number : fallback;
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, int(value, min)));

/** FNV-1a a 64 bit, restituito in esadecimale. */
export function hashText(text) {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < text.length; i++) {
    hash ^= BigInt(text.charCodeAt(i));
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
}

/** Riduce il progresso ai soli campi salvabili, in ordine stabile. */
export function canonicalProgress(progress) {
  const normalized = normalizeProgress(progress);
  const best = {};
  for (const id of [...KNOWN_LEVELS].sort()) {
    const entry = normalized.best?.[id];
    if (!entry || typeof entry !== 'object') continue;
    best[id] = {
      gems: clamp(entry.gems, 0, MAX_GEMS),
      friends: clamp(entry.friends, 0, 8),
      done: entry.done === true,
    };
  }
  const friends = [...new Set((normalized.friends || []).filter((name) => findFriend(name)))]
    .sort((a, b) => a.localeCompare(b, 'it'));
  const minigames = {};
  for (const id of Object.keys(normalized.minigames || {}).sort()) {
    const record = normalized.minigames[id];
    if (!record || typeof record !== 'object') continue;
    minigames[id] = {
      plays: clamp(record.plays, 0, MAX_PLAYS),
      wins: clamp(record.wins, 0, MAX_PLAYS),
      best: clamp(record.best, 0, MAX_PLAYS),
      won: record.won === true,
      lastScore: clamp(record.lastScore, 0, MAX_PLAYS),
    };
  }
  const bonus = {};
  for (const id of Object.keys(normalized.bonus || {}).sort()) {
    if (normalized.bonus[id] === true) bonus[id] = true;
  }
  const powers = {};
  for (const id of ['scudo', 'fette', 'vento']) {
    const entry = normalized.powers?.[id] || {};
    powers[id] = { unlocked: entry.unlocked === true, charges: clamp(entry.charges, 0, 99) };
  }
  const collectibles = {};
  for (const id of Object.keys(normalized.collectibles || {}).sort()) {
    if (normalized.collectibles[id] === true && KNOWN_COLLECTIBLES.has(id)) collectibles[id] = true;
  }
  return {
    version: 3,
    waves: { best: clamp(normalized.waves?.best, 0, MAX_WAVES) },
    bossrush: normalizeBossRushRecord(normalized.bossrush),
    daily: normalizeDailyRecord(normalized.daily),
    maxHearts: clamp(normalized.maxHearts || 7, 3, 7),
    boots: clamp(normalized.boots ?? 4, 0, 4),
    kit: { bass: normalized.kit?.bass === true, slices: normalized.kit?.slices === true },
    friends,
    best,
    minigames,
    bonus,
    powers,
    collectibles,
  };
}

/**
 * Controlli che un file caricato deve superare: hash a parte, la struttura
 * deve essere plausibile per un progresso ottenuto giocando.
 * @returns {string[]} elenco di problemi, vuoto se va bene
 */
export function validateProgress(progress) {
  const errors = [];
  if (!progress || typeof progress !== 'object') return ['Dati assenti.'];
  const source = progress;
  if (source.version !== undefined && int(source.version) > 3) errors.push(`Versione dati non supportata: ${source.version}.`);
  for (const id of Object.keys(source.best || {})) {
    if (!KNOWN_LEVELS.has(id)) { errors.push(`Livello sconosciuto nel salvataggio: ${id}.`); break; }
  }
  for (const id of Object.keys(source.collectibles || {})) {
    if (!KNOWN_COLLECTIBLES.has(id)) { errors.push(`Collezionabile sconosciuto: ${id}.`); break; }
  }
  for (const name of source.friends || []) {
    if (!findFriend(name)) { errors.push(`Amico sconosciuto: ${name}.`); break; }
  }
  if (int(source.maxHearts) < 3 || int(source.maxHearts) > 7) errors.push('Vite di Grisbino fuori intervallo (3-7).');
  if (source.waves !== undefined) {
    const best = int(source.waves?.best);
    if (!source.waves || typeof source.waves !== 'object' || best < 0 || best > MAX_WAVES) errors.push('Record delle ondate fuori intervallo.');
  }
  if (source.daily !== undefined) {
    const record = source.daily;
    if (!record || typeof record !== 'object' || Array.isArray(record)) errors.push('Record della corsa illeggibile.');
    else {
      const code = String(record.code ?? '');
      if (code && !/^\d{8}$/.test(code)) errors.push('Giorno della corsa fuori formato.');
      const best = Number(record.best);
      if (record.best !== undefined && (!Number.isFinite(best) || best < 0 || best > 86400)) errors.push('Tempo della corsa fuori intervallo.');
      const runs = Number(record.runs);
      if (record.runs !== undefined && (!Number.isFinite(runs) || runs < 0 || runs > 99999)) errors.push('Corse del giorno fuori intervallo.');
    }
  }
  for (const [id, entry] of Object.entries(source.best || {})) {
    if (!entry || typeof entry !== 'object') { errors.push(`Scheda livello illeggibile: ${id}.`); break; }
    if (int(entry.gems) < 0 || int(entry.gems) > MAX_GEMS) { errors.push(`Fette fuori intervallo in ${id}.`); break; }
    if (int(entry.friends) < 0 || int(entry.friends) > 8) { errors.push(`Amici fuori intervallo in ${id}.`); break; }
  }
  // Stivali e consegna: la fondina non esiste senza i quattro stivali.
  const boots = int(source.boots ?? 4);
  if (boots < 0 || boots > 4) errors.push('Stivali fuori intervallo (0-4).');
  const kit = source.kit && typeof source.kit === 'object' ? source.kit : null;
  if (boots < 4 && kit && (kit.bass === true || kit.slices === true)) {
    errors.push('Basso e fondina risultano consegnati senza i quattro stivali.');
  }
  // Invariante di gioco: un livello nuovo è raggiungibile solo se la regione
  // precedente è stata chiusa, e la quinta tappa richiede le prime quattro.
  // La zona 0 ha quattro lezioni in fila, senza tappa finale.
  const best = source.best || {};
  for (let order = 2; order <= INTRO_LEVEL_COUNT; order++) {
    const level = INTRO_LEVELS[order - 1];
    if (best[level.id]?.done !== true) continue;
    const previous = INTRO_LEVELS[order - 2];
    if (best[previous.id]?.done !== true) {
      errors.push(`Avanzamento incoerente: ${level.name} risulta completato senza la lezione precedente.`);
      break;
    }
  }
  for (let index = NEW_START; index < ARCHIVE_START; index++) {
    const level = LEVELS[index];
    if (best[level.id]?.done !== true) continue;
    const blockIndex = Math.max(0, Math.floor(Number(level.blockIndex) || 0));
    const levelInBlock = Math.max(1, Number(level.levelInBlock) || 1);
    if (blockIndex > 0) {
      const previousFinal = LEVEL_BLOCKS_FINALS[blockIndex - 1];
      if (!previousFinal || best[previousFinal]?.done !== true) {
        errors.push(`Avanzamento incoerente: ${level.name} risulta completato senza la regione precedente.`);
        break;
      }
    }
    // Una tappa alla volta: chi risulta completato senza la tappa precedente
    // della stessa zona non ha giocato una partita vera.
    if (levelInBlock > 1) {
      const previousLevel = LEVELS[NEW_START + blockIndex * 5 + levelInBlock - 2];
      if (!previousLevel || best[previousLevel.id]?.done !== true) {
        errors.push(`Avanzamento incoerente: ${level.name} richiede la tappa precedente.`);
        break;
      }
    }
  }
  return errors;
}

/** Nome file suggerito, stabile e ordinabile. */
export function saveFileName(progress, date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
  const done = Object.values(progress?.best || {}).filter((entry) => entry?.done === true).length;
  return `grisbino-${stamp}-${done}livelli${SAVE_EXTENSION}`;
}

/** Costruisce il testo del file .grisb. */
export function buildSaveFile(progress, options = {}) {
  const date = options.date instanceof Date ? options.date : new Date();
  const payload = canonicalProgress(progress);
  const body = JSON.stringify({ savedAt: date.toISOString(), game: SAVE_GAME, payload });
  const header = `${SAVE_MAGIC} ${SAVE_VERSION}`;
  const checksum = hashText(`${header}\n${body}\n${SALT}`);
  return `${header}\n${body}\n#fnv1a64:${checksum}\n`;
}

/**
 * Legge un file .grisb.
 * @returns {{ok:true, progress:object, meta:object}|{ok:false, error:string}}
 */
export function parseSaveFile(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'File vuoto.' };
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trim()).filter(Boolean);
  if (lines.length < 3) return { ok: false, error: 'File incompleto: mancano righe al salvataggio.' };
  const header = lines[0];
  const magic = /^GRISBINO SAVE (\d+)$/.exec(header);
  if (!magic) return { ok: false, error: 'Non è un salvataggio Grisbino (.grisb).' };
  const version = int(magic[1]);
  if (version < 1 || version > SAVE_VERSION) return { ok: false, error: `Versione di salvataggio non supportata: ${version}.` };
  const body = lines[1];
  const checksumLine = lines[lines.length - 1];
  const checksum = /^#fnv1a64:([0-9a-f]{16})$/i.exec(checksumLine);
  if (!checksum) return { ok: false, error: 'Riga di controllo mancante o illeggibile.' };
  const expected = hashText(`${header}\n${body}\n${SALT}`);
  if (checksum[1].toLowerCase() !== expected) {
    return { ok: false, error: 'Hash non corrispondente: il file è stato modificato o è danneggiato.' };
  }
  let data;
  try { data = JSON.parse(body); } catch { return { ok: false, error: 'Contenuto JSON illeggibile.' }; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'Contenuto del salvataggio non valido.' };
  if (data.game !== undefined && data.game !== SAVE_GAME) return { ok: false, error: 'Il salvataggio appartiene a un altro gioco.' };
  if (!data.payload || typeof data.payload !== 'object') return { ok: false, error: 'Stato di gioco assente.' };
  const errors = validateProgress(data.payload);
  if (errors.length) return { ok: false, error: errors[0] };
  return {
    ok: true,
    progress: normalizeProgress(data.payload),
    meta: { savedAt: typeof data.savedAt === 'string' ? data.savedAt : null, version },
  };
}

/** Vero se il testo sembra un salvataggio, senza validarne l'hash. */
export function looksLikeSave(text) {
  return typeof text === 'string' && new RegExp(`^${SAVE_MAGIC} \\d+`).test(text.trimStart());
}
