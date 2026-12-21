import { LEVELS, LEVEL_BLOCKS, NEW_LEVEL_COUNT } from './levels.js';
import { levelLock } from './progression.js';

export const MAP_VIEWBOX = Object.freeze({ width: 1000, height: 650 });
export const ZONE_VIEWBOX = Object.freeze({ width: 1000, height: 460 });

// La cartografia è un'aggiunta del gioco: collega luoghi e personaggi già presenti
// nei dati dei livelli senza modificare id, regole di sblocco o salvataggi.
export const MAP_REGIONS = Object.freeze([
  { id: 'band', shortName: 'Borgotrebbia', x: 90, y: 140, color: '#d27a3a', description: 'Piazze, tetti e ristorante del Gattone: il sentiero inizia dove la band si riforma.' },
  { id: 'lodigiani', shortName: 'Magione Lodigiani', x: 280, y: 90, color: '#9a6ab8', description: 'Manoscritti, badili e passaggi segreti conducono attraverso le stanze della magione.' },
  { id: 'natale', shortName: 'Natale di Marie', x: 480, y: 160, color: '#5a9ad8', description: 'Ghirlande, dolci e isole mobili accompagnano la festa di Marie Antoine.' },
  { id: 'sogni', shortName: 'Bosco dei sogni', x: 680, y: 90, color: '#4a8a6a', description: 'Una lanterna guida Grisbino tra gli alberi, i sogni e le creature di Balthazar.' },
  { id: 'west', shortName: 'Pittolo', x: 880, y: 160, color: '#d89a4a', description: 'La strada scende verso il Dream Saloon, tra banditi, sogni in transito e tempo contato.' },
  { id: 'torneo', shortName: 'Quattro Ganasce', x: 880, y: 420, color: '#c84a4a', description: 'Dal ring del torneo si accede all’arena dove attendono gli avversari più tenaci.' },
  { id: 'indagini', shortName: 'Indagini di Stefano', x: 680, y: 500, color: '#5a6a9a', description: 'Vicoli, canali e Luna Park: ogni fetta-indizio aggiunge un tassello al caso.' },
  { id: 'silicio', shortName: 'Silicio 5G', x: 480, y: 430, color: '#4a9a8a', description: 'Server, antenne e coccodrilli formano l’ultimo covo prima del ritorno a casa.' },
  { id: 'carpaneto', shortName: 'Gossolombolo', x: 280, y: 510, color: '#8a7a5a', description: 'Il sentiero attraversa ciò che resta di Gossolombolo e scala verso Carpaneto Shinken.' },
  { id: 'finale', shortName: 'Marte e Benaco', x: 90, y: 430, color: '#c85a3a', description: 'L’ultima corsa va dalla colonia marziana alle acque ghiacciate del Benaco.' },
  { id: 'archive', shortName: 'Archivio', x: 90, y: 580, color: '#7a5a9a', legacy: true, description: 'Una deviazione facoltativa raccoglie le cinque avventure originali, con i loro salvataggi intatti.' },
].map((region) => Object.freeze(region)));

export const routePath = (points) => points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
export const MAP_ROUTE = routePath(MAP_REGIONS.filter((region) => !region.legacy));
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
  if (index >= NEW_LEVEL_COUNT) return 'archive';
  return LEVEL_BLOCKS[Math.floor(index / 5)]?.id || null;
}

export function mapRegionState(regionId, progress) {
  const region = getMapRegion(regionId);
  const indexes = region.legacy
    ? LEVELS.slice(NEW_LEVEL_COUNT).map((level, index) => NEW_LEVEL_COUNT + index)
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
  const region = MAP_REGIONS.find((entry) => !entry.legacy && !mapRegionState(entry.id, progress).complete);
  return region?.id || 'archive';
}
