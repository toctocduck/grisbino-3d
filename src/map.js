import { LEVELS, LEVEL_BLOCKS, INTRO_LEVELS, INTRO_LEVEL_COUNT, NEW_START, ARCHIVE_START } from './levels.js';
import { levelLock } from './progression.js';
import { BOSS_RUSH_ZONE, BOSS_RUSH_BOSSES, bossRushUnlocked, normalizeBossRushRecord } from './boss-rush.js';

export const MAP_VIEWBOX = Object.freeze({ width: 1000, height: 650 });
export const ZONE_VIEWBOX = Object.freeze({ width: 1000, height: 460 });

// La cartografia è un'aggiunta del gioco: collega luoghi e personaggi già presenti
// nei dati dei livelli senza modificare id, regole di sblocco o salvataggi.
export const MAP_REGIONS = Object.freeze([
  { id: 'band', shortName: 'Borgotrebbia', x: 90, y: 140, color: '#d27a3a', description: 'Palco, bottino, hamburger e scuola: la band si riforma a Borgotrebbia tra guardie e debolezze che cambiano.' },
  { id: 'lodigiani', shortName: 'Magione Lodigiani', x: 280, y: 90, color: '#9a6ab8', description: 'Magione, biblioteca, convento e cantiere: il colpo a palazzo Lodigiani collega le cinque tappe.' },
  { id: 'natale', shortName: 'Natale di Marie Antoine', x: 480, y: 160, color: '#5a9ad8', description: 'Ghirlande di caramelle, babà, torta e poltrona sulle isole mobili di Marie Antoine.' },
  { id: 'sogni', shortName: 'Bosco dei sogni', x: 680, y: 90, color: '#4a8a6a', description: 'Fette, lanterne, libro del multiverso e Sindacopo nel Bosco buio, tra salti lunghi.' },
  { id: 'west', shortName: 'Pittolo', x: 880, y: 160, color: '#d89a4a', description: 'Dream Saloon, carico luminoso, distintivo e sbobbabirra a Pittolo, contro il tempo.' },
  { id: 'torneo', shortName: 'Quattro Ganasce', x: 880, y: 420, color: '#c84a4a', description: 'Ring, bottiglie, sedie e cintura: due o tre boss nelle tappe delle Quattro Ganasce.' },
  { id: 'indagini', shortName: 'Indagini di Stefano', x: 680, y: 500, color: '#5a6a9a', description: 'Fette-indizio, lettere, server, canali con gondola e Luna Park nelle indagini di Stefano.' },
  { id: 'silicio', shortName: 'Silicio 5G', x: 480, y: 430, color: '#4a9a8a', description: 'Server, antenne, bar e pizzeria: coccodrilli e vento nel covo 5G.' },
  { id: 'carpaneto', shortName: 'Gossolombolo', x: 280, y: 510, color: '#8a7a5a', description: 'Case, monastero, statua, monopattino e oceano tra Gossolombolo e Carpaneto, sulle isole che crollano.' },
  { id: 'finale', shortName: 'Marte e Benaco', x: 90, y: 430, color: '#c85a3a', description: 'Razzo pupazzo, colonia, Aurora e bob: dall’ultima tappa marziana alle acque del Benaco.' },
  { id: 'archive', shortName: 'Archivio', x: 90, y: 580, color: '#7a5a9a', legacy: true, description: 'Una deviazione facoltativa raccoglie le cinque avventure originali, con i loro salvataggi intatti.' },
  // Zona extra: non è una regione da cinque tappe ma una fila di boss. Sulla
  // mappa compare solo a partita finita, quindi chi non ha chiuso la storia
  // non vede nemmeno il segnaposto.
  BOSS_RUSH_ZONE,
].map((region) => Object.freeze(region)));

export const routePath = (points) => points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
export const MAP_ROUTE = routePath(MAP_REGIONS.filter((region) => !region.legacy && !region.bonus));
export const ARCHIVE_ROUTE = routePath([MAP_REGIONS.find((region) => region.id === 'finale'), MAP_REGIONS.find((region) => region.id === 'archive')]);

// Ogni zona ha una sotto-mappa autonoma. Le coordinate alternate evitano una
// griglia statica e lasciano spazio ai nodi HTML sopra il path decorativo SVG.
const ZONE_BASE_POINTS = Object.freeze([
  Object.freeze({ x: 120, y: 320 }),
  Object.freeze({ x: 310, y: 130 }),
  Object.freeze({ x: 500, y: 300 }),
  Object.freeze({ x: 690, y: 120 }),
  Object.freeze({ x: 880, y: 280 }),
]);

export function zoneStopPoints(regionId) {
  const region = getMapRegion(regionId);
  const flip = MAP_REGIONS.indexOf(region) % 2 === 1;
  return ZONE_BASE_POINTS.map((point) => Object.freeze({
    x: point.x,
    y: flip ? ZONE_VIEWBOX.height - point.y : point.y,
  }));
}

export function zoneRoutePath(regionId) {
  return routePath(zoneStopPoints(regionId));
}

export function getMapRegion(regionId) {
  const region = MAP_REGIONS.find((entry) => entry.id === regionId);
  if (!region) throw new RangeError(`Regione della mappa sconosciuta: ${regionId}`);
  return region;
}

export function regionIdForLevel(index) {
  if (!Number.isInteger(index) || index < 0 || index >= LEVELS.length) return null;
  if (index < INTRO_LEVEL_COUNT) return 'intro';
  if (index >= ARCHIVE_START) return 'archive';
  return LEVEL_BLOCKS[Math.floor((index - NEW_START) / 5)]?.id || null;
}

export function mapRegionState(regionId, progress) {
  const region = getMapRegion(regionId);
  if (region.bonus) {
    // La gabbia non ha tappe: c'è o non c'è, e si gioca tutta d'un fiato.
    const record = normalizeBossRushRecord(progress?.bossrush);
    const open = bossRushUnlocked(progress);
    return {
      region,
      bonus: true,
      entries: [],
      completed: Math.min(BOSS_RUSH_BOSSES.length, record.cleared),
      available: open ? 1 : 0,
      discovered: record.runs > 0 ? 1 : 0,
      locked: !open,
      complete: record.cleared >= BOSS_RUSH_BOSSES.length,
      currentIndex: -1,
      record,
      total: BOSS_RUSH_BOSSES.length,
    };
  }
  const indexes = region.legacy
    ? LEVELS.slice(ARCHIVE_START).map((level, index) => ARCHIVE_START + index)
    : regionId === 'intro'
      ? INTRO_LEVELS.map((level) => LEVELS.indexOf(level))
      : LEVEL_BLOCKS.find((block) => block.id === regionId).levels.map((level) => LEVELS.indexOf(level));
  const entries = indexes.map((index) => {
    const level = LEVELS[index];
    return {
      index,
      level,
      lock: levelLock(index, progress),
      best: progress.best?.[level.id],
      doorRecord: level.minigame ? progress.minigames?.[level.minigame.id] : null,
    };
  });
  const completed = entries.filter((entry) => entry.best?.done === true).length;
  const available = entries.filter((entry) => !entry.lock.locked).length;
  const current = entries.find((entry) => entry.best?.done !== true && !entry.lock.locked);
  return {
    region,
    entries,
    completed,
    available,
    discovered: entries.filter((entry) => Number(entry.doorRecord?.plays) > 0).length,
    locked: available === 0,
    complete: completed === entries.length,
    currentIndex: current?.index ?? -1,
  };
}

export function currentMapRegion(progress) {
  const region = MAP_REGIONS.find((entry) => !entry.legacy && !entry.bonus && !mapRegionState(entry.id, progress).complete);
  return region?.id || 'archive';
}
