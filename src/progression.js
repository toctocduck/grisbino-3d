import { LEVELS, LEVEL_BLOCKS, NEW_LEVEL_COUNT } from './levels.js';
import { normalizePowers } from './powerups.js';
import { COLLECTIBLES } from './collectibles.js';

const FRIEND_NAME_ALIASES = new Map([['Sburzia', 'Sbvrzia'], ['Majin Magi', 'Brisé']]);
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

export function normalizeProgress(raw) {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    ...value,
    version: 3,
    collectibles: normalizeCollectibles(value.collectibles),
    best: value.best && typeof value.best === 'object' && !Array.isArray(value.best) ? value.best : {},
    friends: Array.isArray(value.friends) ? normalizeFriendNames(value.friends) : [],
    minigames: value.minigames && typeof value.minigames === 'object' && !Array.isArray(value.minigames) ? value.minigames : {},
    bonus: value.bonus && typeof value.bonus === 'object' && !Array.isArray(value.bonus) ? value.bonus : {},
    powers: normalizePowers(value.powers),
    maxHearts: Math.max(3, Math.min(5, Math.floor(Number(value.maxHearts)) || 3)),
  };
}

const done = (progress, id) => progress.best?.[id]?.done === true;

export function levelLock(index, progress) {
  if (!Number.isInteger(index) || index < 0 || index >= LEVELS.length) return { locked: true, reason: 'Livello inesistente.' };
  const level = LEVELS[index];
  if (index >= NEW_LEVEL_COUNT) {
    const freed = progress.friends?.length || 0;
    const locked = Boolean(level.requires && freed < level.requires);
    return { locked, reason: locked ? `Servono ${level.requires} amici. Ne hai ${freed}.` : '' };
  }

  const blockIndex = Math.floor(index / 5);
  const levelInBlock = index % 5;
  const block = LEVEL_BLOCKS[blockIndex];
  if (blockIndex > 0) {
    const previous = LEVEL_BLOCKS[blockIndex - 1];
    if (!done(progress, previous.levels[4].id)) {
      return { locked: true, reason: `Completa prima «${previous.levels[4].name}».` };
    }
  }
  if (levelInBlock === 4) {
    const missing = block.levels.slice(0, 4).filter((entry) => !done(progress, entry.id)).length;
    if (missing > 0) {
      return { locked: true, reason: `Completa i quattro livelli precedenti. Ne mancano ${missing}.`, missing };
    }
  }
  return { locked: false, reason: '' };
}

export function nextLevelIndex(current, progress) {
  const end = current < NEW_LEVEL_COUNT ? NEW_LEVEL_COUNT : LEVELS.length;
  for (let index = current + 1; index < end; index++) {
    if (!levelLock(index, progress).locked) return index;
  }
  return -1;
}

export function completedNewCount(progress) {
  return LEVELS.slice(0, NEW_LEVEL_COUNT).filter((level) => done(progress, level.id)).length;
}

export function currentBlockIndex(progress) {
  const index = LEVEL_BLOCKS.findIndex((block) => !done(progress, block.levels[4].id));
  return index < 0 ? LEVEL_BLOCKS.length - 1 : index;
}

export function portalStatus(def, state) {
  const rules = def.rules || {};
  const bossesLeft = rules.skipBoss ? 0 : Math.max(0, state.bossesLeft || 0);
  const friendsLeft = rules.requireFriends ? Math.max(0, state.friendsLeft || 0) : 0;
  const gemGoal = Math.max(0, Math.floor(state.gemGoal || 0));
  const gemsLeft = Math.max(0, gemGoal - Math.max(0, state.collected || 0));
  return { ready: bossesLeft === 0 && friendsLeft === 0 && gemsLeft === 0, bossesLeft, friendsLeft, gemsLeft, gemGoal };
}

export function portalStatusText(status) {
  if (status.ready) return 'Portale aperto!';
  const missing = [];
  if (status.friendsLeft) missing.push(`ancora ${status.friendsLeft} ${status.friendsLeft === 1 ? 'amico' : 'amici'} da salvare`);
  if (status.bossesLeft) missing.push(`ancora ${status.bossesLeft} ${status.bossesLeft === 1 ? 'boss' : 'boss'} da battere`);
  if (status.gemsLeft) missing.push(`ancora ${status.gemsLeft} ${status.gemsLeft === 1 ? 'fetta-indizio' : 'fette-indizio'} da raccogliere`);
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
  let heartGained = false;
  if (firstWin) {
    progress.bonus[door.id] = true;
    if (progress.maxHearts < 5) { progress.maxHearts++; heartGained = true; }
  }
  return { firstWin, heartGained, pizza: firstWin ? 25 * door.tier : 0, record: { ...record } };
}
