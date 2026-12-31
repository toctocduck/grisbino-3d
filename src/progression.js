import { LEVELS, LEVEL_BLOCKS, INTRO_LEVELS, INTRO_LEVEL_COUNT, NEW_START, ARCHIVE_START } from './levels.js';
import { normalizePowers } from './powerups.js';
import { COLLECTIBLES } from './collectibles.js';
import { GRISBINO_LIVES } from './avatar.js';
import { RUSH_FRIEND, normalizeBossRushRecord, rushFriendEarned } from './boss-rush.js';
import { normalizeDailyRecord } from './daily.js';

// Il nome della speziale è cambiato due volte: Sburzia, poi Sbvrzia (fino alla
// 0.52.4), ora Sbobburza. I salvataggi vecchi portano i nomi di allora e
// vanno riportati al nome di adesso, altrimenti l'amico liberato sparisce.
const FRIEND_NAME_ALIASES = new Map([
  ['Sburzia', 'Sbobburza'], ['Sbvrzia', 'Sbobburza'], ['Majin Magi', 'Brisé'],
]);
const normalizeFriendNames = (names) => [...new Set(names
  .filter((name) => typeof name === 'string')
  .map((name) => FRIEND_NAME_ALIASES.get(name) || name))];

const KNOWN_COLLECTIBLES = new Set(COLLECTIBLES.map((item) => item.id));

/** Tiene solo i cimeli esistenti, con valore vero, così il salvataggio non gonfia. */
export function normalizeCollectibles(raw) {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const [id, found] of Object.entries(value)) {
    if (found === true && KNOWN_COLLECTIBLES.has(id)) out[id] = true;
  }
  return out;
}

const clampInt = (value, min, max, fallback) => {
  const number = Math.floor(Number(value));
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

/** Quante lezioni della zona 0 risultano completate. */
export function introDoneCount(progress) {
  return INTRO_LEVELS.filter((level) => progress?.best?.[level.id]?.done === true).length;
}

/**
 * La zona 1 si apre solo dopo la zona 0. I salvataggi scritti prima della
 * zona 0 non hanno lezione fatta ma hanno progresso nelle zone: per loro il
 * tutorial è considerato superato, altrimenti si troverebbero la zona 1 chiusa.
 */
export function introComplete(progress) {
  if (done(progress, INTRO_LEVELS[INTRO_LEVEL_COUNT - 1].id)) return true;
  return LEVELS.some((level) => !level.tutorial && done(progress, level.id));
}

export function normalizeProgress(raw) {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const best = value.best && typeof value.best === 'object' && !Array.isArray(value.best) ? value.best : {};
  // Il salvataggio vecchio non ha il campo stivali: vale il gatto completo.
  const lessons = INTRO_LEVELS.filter((level) => best[level.id]?.done === true).length;
  // Gli stivali sono quattro e le lezioni cinque: la quinta non ne dà, quindi il
  // conto si ferma a quattro anche con la zona 0 finita tutta.
  const boots = Math.max(Math.min(lessons, 4), clampInt(value.boots, 0, 4, 4));
  const rawKit = value.kit && typeof value.kit === 'object' && !Array.isArray(value.kit) ? value.kit : null;
  // Basso e fondina arrivano con la consegna finale: senza i quattro stivali
  // non possono esistere. Un salvataggio senza campo vale come vecchio.
  const kit = rawKit
    ? { bass: rawKit.bass === true, slices: rawKit.slices === true }
    : { bass: true, slices: true };
  const full = { bass: kit.bass, slices: kit.slices };
  if (boots < 4) { full.bass = false; full.slices = false; }
  const record = normalizeBossRushRecord(value.bossrush);
  // Gioppino è il premio della gabbia e non si libera altrove: se il record
  // dice sette boss in fila, sta nella raccolta anche quando il salvataggio è
  // stato scritto prima che il premio esistesse.
  const friends = Array.isArray(value.friends) ? normalizeFriendNames(value.friends) : [];
  if (rushFriendEarned(record) && !friends.includes(RUSH_FRIEND)) friends.push(RUSH_FRIEND);
  return {
    ...value,
    version: 3,
    // Record della modalità a ondate: sopravvive al salvataggio, non sblocca
    // nulla da solo (lo sblocco dipende dalle tappe completate).
    waves: { best: clampInt(value.waves?.best, 0, 9999, 0) },
    // Zona extra: punti, boss in fila e tentativi. Non sblocca nulla da sola,
    // lo sblocco dipende dall'ultima tappa delle dieci zone.
    bossrush: record,
    // Corsa del giorno: giorno, miglior tempo e tentativi. Il record è legato
    // alla data scritta dentro, quindi un salvataggio di ieri non falsa oggi.
    daily: normalizeDailyRecord(value.daily),
    collectibles: normalizeCollectibles(value.collectibles),
    best,
    friends,
    minigames: value.minigames && typeof value.minigames === 'object' && !Array.isArray(value.minigames) ? value.minigames : {},
    bonus: value.bonus && typeof value.bonus === 'object' && !Array.isArray(value.bonus) ? value.bonus : {},
    powers: normalizePowers(value.powers),
    // Le sette vite del gatto sono una regola fissa, non un premio: il campo
    // resta nei salvataggi per compatibilità ma vale sempre GRISBINO_LIVES.
    maxHearts: GRISBINO_LIVES,
    boots,
    kit: full,
  };
}

/** Partita nuova: Grisbino scalzo, senza basso e senza fondina. */
export function newGameProgress() {
  return normalizeProgress({ boots: 0, kit: { bass: false, slices: false } });
}

/**
 * Azzera un progresso sul posto: si svuota l'oggetto invece di sostituirlo,
 * perché mezza applicazione lo tiene per riferimento (`progress` è condiviso da
 * tutte le schermate). Restituisce lo stesso oggetto, ora con i valori di una
 * partita appena cominciata.
 */
export function resetProgressInPlace(progress) {
  const target = progress && typeof progress === 'object' && !Array.isArray(progress) ? progress : {};
  for (const key of Object.keys(target)) delete target[key];
  Object.assign(target, newGameProgress());
  return target;
}

const done = (progress, id) => progress.best?.[id]?.done === true;

export function levelLock(index, progress) {
  if (!Number.isInteger(index) || index < 0 || index >= LEVELS.length) return { locked: true, reason: 'Livello inesistente.' };
  const level = LEVELS[index];
  // Zona 0: cinque lezioni in fila, sempre aperte a chi è indietro.
  if (level.tutorial) {
    const order = Math.max(1, Number(level.levelInBlock) || 1);
    if (order > 1) {
      const previous = INTRO_LEVELS[order - 2];
      if (!done(progress, previous.id)) {
        return { locked: true, reason: `Prima «${previous.name}», la lezione di Marie Antoine.`, tutorial: true };
      }
    }
    return { locked: false, reason: '' };
  }
  if (index >= ARCHIVE_START) {
    const freed = progress.friends?.length || 0;
    const locked = Boolean(level.requires && freed < level.requires);
    return { locked, reason: locked ? `Servono ${level.requires} amici. Ne hai ${freed}.` : '' };
  }

  const blockIndex = Math.max(0, Math.floor(Number(level.blockIndex) || 0));
  const levelInBlock = Math.max(1, Number(level.levelInBlock) || 1);
  const block = LEVEL_BLOCKS[blockIndex];
  if (blockIndex === 0 && !introComplete(progress)) {
    return { locked: true, reason: `Prima finisci la zona 0: «${INTRO_LEVELS[INTRO_LEVEL_COUNT - 1].name}» di Marie Antoine.`, tutorial: true };
  }
  if (blockIndex > 0) {
    const previous = LEVEL_BLOCKS[blockIndex - 1];
    if (!done(progress, previous.levels[4].id)) {
      return { locked: true, reason: `Completa prima «${previous.levels[4].name}».` };
    }
  }
  // Una tappa alla volta: la zona apre solo la prima, poi ogni tappa sblocca
  // quella dopo, e la quinta si apre come le altre quando la quarta è chiusa.
  if (levelInBlock > 1) {
    const previous = block.levels[levelInBlock - 2];
    // I salvataggi vecchi hanno tappe avanti senza quelle dietro (prima si
    // aprivano in quattro): chi ha già fatto questa tappa o una successiva non
    // resta chiuso fuori, gli altri salgono una tappa alla volta.
    const legacy = done(progress, level.id) || block.levels.slice(levelInBlock).some((entry) => done(progress, entry.id));
    if (!done(progress, previous.id) && !legacy) {
      return { locked: true, reason: `Prima «${previous.name}», tappa ${levelInBlock - 1} della zona.`, previous: previous.id };
    }
  }
  return { locked: false, reason: '' };
}

export function nextLevelIndex(current, progress) {
  // Dalla zona 0 e dalle dieci zone si prosegue fino all'Archivio escluso;
  // dall'Archivio si resta nell'Archivio, come prima.
  const end = current >= ARCHIVE_START ? LEVELS.length : ARCHIVE_START;
  for (let index = current + 1; index < end; index++) {
    if (!levelLock(index, progress).locked) return index;
  }
  return -1;
}

/**
 * Tappa da cui ripartire con il pulsante del menu: la prima non completata che
 * non ha il lucchetto, Archivio compreso; a partita nuova è la prima lezione.
 * I salvataggi vecchi, con le zone avanti ma la zona 0 vuota, saltano le
 * lezioni: per loro il tutorial è già considerato superato.
 */
export function resumeLevelIndex(progress) {
  const skipIntro = introComplete(progress);
  for (let index = 0; index < LEVELS.length; index++) {
    const level = LEVELS[index];
    if (skipIntro && level.tutorial) continue;
    if (done(progress, level.id)) continue;
    if (!levelLock(index, progress).locked) return index;
  }
  // Restano solo tappe chiuse da un requisito, per esempio gli amici
  // dell'Archivio: meglio riaprire l'ultima accessibile che un lucchetto.
  for (let index = LEVELS.length - 1; index >= 0; index--) {
    if (!levelLock(index, progress).locked) return index;
  }
  return 0;
}

export function completedNewCount(progress) {
  return LEVELS.slice(NEW_START, ARCHIVE_START).filter((level) => done(progress, level.id)).length;
}

export function currentBlockIndex(progress) {
  const index = LEVEL_BLOCKS.findIndex((block) => !done(progress, block.levels[4].id));
  return index < 0 ? LEVEL_BLOCKS.length - 1 : index;
}

export function portalStatus(def, state = {}) {
  // Senza livello non c'è portale: nelle modalità extra (ondate, gabbia, corsa)
  // `LEVELS[g.levelIndex]` non esiste e questa funzione non deve esplodere.
  const rules = def?.rules || {};
  const bossesLeft = rules.skipBoss ? 0 : Math.max(0, state.bossesLeft || 0);
  const friendsLeft = rules.requireFriends ? Math.max(0, state.friendsLeft || 0) : 0;
  const gemGoal = Math.max(0, Math.floor(state.gemGoal || 0));
  const gemsLeft = Math.max(0, gemGoal - Math.max(0, state.collected || 0));
  // Nella zona 0 il portale resta chiuso finché lo stivale della lezione non è
  // raccolto: senza questo vincolo si potrebbe saltare il tutorial correndo.
  const bootLeft = rules.boot ? Math.max(0, state.bootLeft || 0) : 0;
  // Nella lezione di prova il portale aspetta la fine delle prove: senza questo
  // vincolo si potrebbe entrare mentre un obiettivo è ancora aperto.
  const tutorialLeft = state.tutorialLeft ? 1 : 0;
  return {
    ready: Boolean(def) && bossesLeft === 0 && friendsLeft === 0 && gemsLeft === 0 && bootLeft === 0 && tutorialLeft === 0,
    bossesLeft, friendsLeft, gemsLeft, gemGoal, bootLeft, tutorialLeft,
  };
}

export function portalStatusText(status) {
  if (status.ready) return 'Portale aperto!';
  const missing = [];
  if (status.friendsLeft) missing.push(`ancora ${status.friendsLeft} ${status.friendsLeft === 1 ? 'amico' : 'amici'} da salvare`);
  if (status.bossesLeft) missing.push(`ancora ${status.bossesLeft} ${status.bossesLeft === 1 ? 'boss' : 'boss'} da battere`);
  if (status.gemsLeft) missing.push(`ancora ${status.gemsLeft} ${status.gemsLeft === 1 ? 'fetta-indizio' : 'fette-indizio'} da raccogliere`);
  if (status.bootLeft) missing.push('ancora lo stivale della lezione');
  if (status.tutorialLeft) missing.push('ancora le prove della lezione');
  return `Portale chiuso: ${missing.join(', ')}!`;
}

export function recordMinigameStart(progress, door) {
  const previous = progress.minigames[door.id] || {};
  const record = { plays: 0, wins: 0, best: 0, won: false, ...previous };
  record.plays = (Number(record.plays) || 0) + 1;
  progress.minigames[door.id] = record;
  return record;
}

export function recordMinigameResult(progress, door, result) {
  const previous = progress.minigames[door.id] || { plays: 0, wins: 0, best: 0, won: false };
  const firstWin = result.won === true && previous.won !== true;
  const record = {
    ...previous,
    wins: (Number(previous.wins) || 0) + (result.won ? 1 : 0),
    best: Math.max(Number(previous.best) || 0, Math.floor(Number(result.score) || 0)),
    won: previous.won === true || result.won === true,
    lastScore: Math.floor(Number(result.score) || 0),
  };
  progress.minigames[door.id] = record;
  // Il primo successo paga in fette, non in cuori: le sette vite del gatto non
  // si comprano con un minigioco.
  if (firstWin) progress.bonus[door.id] = true;
  return { firstWin, heartGained: false, pizza: firstWin ? 25 * door.tier : 0, record: { ...record } };
}
