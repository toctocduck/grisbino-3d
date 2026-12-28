import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { LEVELS, LEVEL_BLOCKS, INTRO_LEVELS, INTRO_LEVEL_COUNT, NEW_LEVEL_COUNT, NEW_START, ARCHIVE_START } from './src/levels.js';
import { normalizeProgress, levelLock } from './src/progression.js';
import {
  MAP_REGIONS, MAP_VIEWBOX, MAP_ROUTE, ARCHIVE_ROUTE, ZONE_VIEWBOX, routePath,
  getMapRegion, regionIdForLevel, mapRegionState, currentMapRegion, zoneStopPoints, zoneRoutePath,
} from './src/map.js';
import { BOSS_RUSH_BOSSES } from './src/boss-rush.js';
import { FINAL_LEVEL } from './src/credits.js';

/** Le regioni da cinque tappe: la zona extra dei boss non ne fa parte. */
const STAGE_REGIONS = MAP_REGIONS.filter((region) => !region.bonus);

let tests = 0;
function test(name, callback) { callback(); tests++; console.log(`ok ${tests} - ${name}`); }
const empty = () => normalizeProgress(null);
const complete = (progress, index) => {
  const level = LEVELS[index];
  progress.best[level.id] = { ...(progress.best[level.id] || {}), done: true };
};

test('mappa con dieci regioni, Archivio e la zona extra, coordinate uniche nel viewBox', () => {
  assert.equal(MAP_REGIONS.length, 12);
  assert.equal(MAP_REGIONS.filter((region) => !region.legacy && !region.bonus).length, 10);
  assert.deepEqual(MAP_REGIONS.slice(0, 10).map((region) => region.id), LEVEL_BLOCKS.map((block) => block.id));
  assert.equal(MAP_REGIONS.filter((region) => region.bonus).length, 1);
  assert.equal(MAP_REGIONS[11].id, 'bossrush');
  assert.equal(new Set(MAP_REGIONS.map((region) => region.id)).size, 12);
  assert.equal(new Set(MAP_REGIONS.map((region) => `${region.x},${region.y}`)).size, 12);
  for (const region of MAP_REGIONS) {
    assert.ok(region.x >= 0 && region.x <= MAP_VIEWBOX.width, region.id);
    assert.ok(region.y >= 0 && region.y <= MAP_VIEWBOX.height, region.id);
    assert.ok(region.shortName && region.description && region.color, region.id);
  }
});

test('i nomi doppi restano interi nelle etichette della mappa', () => {
  const natale = getMapRegion('natale');
  assert.ok(natale.shortName.includes('Marie Antoine'), `etichetta troncata: ${natale.shortName}`);
  const text = ['./src/levels.js', './src/codex.js', './src/cutscenes.js', './src/map.js', './src/commands.js', './src/weapons.js']
    .map((path) => readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n');
  assert.ok(!/Marie(?! Antoine)/.test(text), 'Marie Antoine non va mai abbreviato in Marie');
});

test('le regioni coprono le 55 tappe e la zona 0 resta fuori dalla mappa', () => {
  const indexes = [];
  for (const region of STAGE_REGIONS) {
    const state = mapRegionState(region.id, empty());
    assert.equal(state.entries.length, 5, region.id);
    indexes.push(...state.entries.map((entry) => entry.index));
  }
  assert.equal(indexes.length, LEVELS.length - INTRO_LEVEL_COUNT);
  assert.equal(new Set(indexes).size, LEVELS.length - INTRO_LEVEL_COUNT);
  assert.deepEqual([...indexes].sort((a, b) => a - b), Array.from({ length: LEVELS.length - INTRO_LEVEL_COUNT }, (_, index) => INTRO_LEVEL_COUNT + index));
  assert.deepEqual(INTRO_LEVELS.map((level) => regionIdForLevel(LEVELS.indexOf(level))), ['intro', 'intro', 'intro', 'intro', 'intro']);
});

test('i path collegano le regioni nell’ordine e la deviazione porta all’Archivio', () => {
  assert.equal(routePath([{ x: 1, y: 2 }, { x: 3, y: 4 }]), 'M 1 2 L 3 4');
  for (const region of MAP_REGIONS.slice(0, 10)) assert.ok(MAP_ROUTE.includes(`${region.x} ${region.y}`), region.id);
  assert.ok(ARCHIVE_ROUTE.startsWith('M 90 430 L 90 580'));
});

test('ogni sotto-mappa ha cinque nodi nel viewBox e un path che li collega', () => {
  for (const region of STAGE_REGIONS) {
    const points = zoneStopPoints(region.id);
    assert.equal(points.length, 5, region.id);
    assert.equal(new Set(points.map((point) => `${point.x},${point.y}`)).size, 5, region.id);
    for (const point of points) {
      assert.ok(point.x >= 0 && point.x <= ZONE_VIEWBOX.width, region.id);
      assert.ok(point.y >= 0 && point.y <= ZONE_VIEWBOX.height, region.id);
      assert.ok(zoneRoutePath(region.id).includes(`${point.x} ${point.y}`), region.id);
    }
  }
  assert.notEqual(zoneRoutePath('band'), zoneRoutePath('lodigiani'));
  assert.throws(() => zoneStopPoints('missing'), /sconosciuta/);
});

test('stato iniziale: zona 1 chiusa dalla zona 0, Archivio parziale', () => {
  const progress = empty();
  // Senza lezioni di Marie Antoine la zona 1 resta chiusa: prima la zona 0.
  const first = mapRegionState('band', progress);
  assert.equal(first.completed, 0);
  assert.equal(first.available, 0);
  assert.equal(first.locked, true);
  assert.equal(first.currentIndex, -1);
  assert.equal(mapRegionState('band', progress).entries[0].lock.tutorial, true);
  assert.equal(mapRegionState('lodigiani', progress).locked, true);
  const archive = mapRegionState('archive', progress);
  assert.equal(archive.available, 4);
  assert.equal(archive.entries[4].lock.locked, true);
  assert.equal(currentMapRegion(progress), 'band');
  for (const level of INTRO_LEVELS) progress.best[level.id] = { gems: 0, friends: 0, done: true };
  const after = mapRegionState('band', progress);
  // Una tappa alla volta: la zona apre solo la prima, le altre quattro no.
  assert.equal(after.available, 1);
  assert.equal(after.locked, false);
  assert.equal(after.currentIndex, INTRO_LEVEL_COUNT);
  assert.equal(after.entries[1].lock.locked, true);
  assert.match(after.entries[1].lock.reason, /tappa 1/);
});

test('la mappa usa levelLock senza cambiarne le regole di progressione', () => {
  const progress = empty();
  for (const level of INTRO_LEVELS) progress.best[level.id] = { gems: 0, friends: 0, done: true };
  for (let index = NEW_START; index < NEW_START + 4; index++) complete(progress, index);
  assert.equal(mapRegionState('band', progress).entries[4].lock.locked, false);
  assert.equal(mapRegionState('lodigiani', progress).locked, true);
  complete(progress, NEW_START + 4);
  assert.equal(mapRegionState('band', progress).complete, true);
  assert.equal(mapRegionState('lodigiani', progress).locked, false);
  assert.equal(currentMapRegion(progress), 'lodigiani');
  for (let index = NEW_START + 5; index < ARCHIVE_START; index++) complete(progress, index);
  assert.equal(currentMapRegion(progress), 'archive');
});

test('le porte contate sulla mappa sono solo quelle già scoperte', () => {
  const progress = empty();
  const state = mapRegionState('band', progress);
  const doors = state.entries.filter((entry) => entry.level.minigame);
  assert.equal(doors.length, 2);
  assert.deepEqual(doors.map((entry) => entry.level.levelInBlock), [2, 4]);
  assert.equal(state.discovered, 0);
  progress.minigames[doors[0].level.minigame.id] = { plays: 1, wins: 0, best: 0, won: false };
  assert.equal(mapRegionState('band', progress).discovered, 1);
  progress.minigames[doors[1].level.minigame.id] = { plays: 2, wins: 1, best: 50, won: true };
  assert.equal(mapRegionState('band', progress).discovered, 2);
});

test('Archivio e Marte conservano il requisito dei cinque amici', () => {
  const progress = empty();
  assert.equal(regionIdForLevel(ARCHIVE_START), 'archive');
  assert.equal(regionIdForLevel(LEVELS.length - 1), 'archive');
  assert.equal(mapRegionState('archive', progress).entries[4].lock.locked, true);
  progress.friends = ['A', 'B', 'C', 'D', 'E'];
  assert.equal(mapRegionState('archive', progress).entries[4].lock.locked, false);
  assert.equal(levelLock(LEVELS.length - 1, progress).locked, false);
});

test('gli indici livello restano collegati alla regione corretta', () => {
  assert.equal(regionIdForLevel(0), 'intro');
  assert.equal(regionIdForLevel(3), 'intro');
  assert.equal(regionIdForLevel(4), 'intro');
  assert.equal(regionIdForLevel(5), 'band');
  assert.equal(regionIdForLevel(54), 'finale');
  assert.equal(regionIdForLevel(55), 'archive');
  assert.equal(regionIdForLevel(59), 'archive');
  assert.equal(regionIdForLevel(-1), null);
  assert.equal(regionIdForLevel(60), null);
  assert.equal(getMapRegion('archive').legacy, true);
  assert.throws(() => getMapRegion('missing'), /sconosciuta/);
});

test('il calcolo della mappa non muta il salvataggio', () => {
  const progress = empty();
  complete(progress, 0);
  const before = JSON.stringify(progress);
  for (const region of MAP_REGIONS) mapRegionState(region.id, progress);
  currentMapRegion(progress);
  assert.equal(JSON.stringify(progress), before);
});

test('i pannelli più alti del viewport non vengono tagliati sopra', () => {
  const css = readAll(new URL('./src/style.css', import.meta.url));
  const overlay = css.match(/\.overlay\s*\{([^}]*)\}/)?.[1] || '';
  assert.ok(/align-items:\s*flex-start/.test(overlay), 'manca il fallback per i browser senza safe center');
  assert.ok(/align-items:\s*safe center/.test(overlay), 'manca il centraggio sicuro');
  assert.ok(/overflow:\s*auto/.test(overlay), 'il pannello deve poter scorrere');
});

test('UI e stili sostituiscono i vecchi blocchi con mappa e dettaglio accessibili', () => {
  const ui = readAll(new URL('./src/ui.js', import.meta.url));
  const css = readAll(new URL('./src/style.css', import.meta.url));
  assert.ok(ui.includes('map-layout') && ui.includes('map-region') && ui.includes('region-stops'));
  assert.ok(!ui.includes('block-group') && !ui.includes('minigame-library'));
  assert.ok(css.includes('.world-map-scroll') && css.includes('.map-region') && css.includes('.region-stop-item'));
  assert.ok(css.includes('.tablet-device .map-layout'));
});

test('la navigazione globale e di zona è collegata a pulsanti, focus e stili responsive', () => {
  const ui = readAll(new URL('./src/ui.js', import.meta.url));
  const main = readAll(new URL('./src/main.js', import.meta.url));
  const css = readAll(new URL('./src/style.css', import.meta.url));
  assert.ok(ui.includes("this.mapMode = 'world'") && ui.includes("this.mapMode = 'zone'"));
  assert.ok(ui.includes('showWorldMap') && ui.includes('zone-map-scroll') && ui.includes('zone-stop-card'));
  assert.ok(ui.includes('zoneRoutePath') && ui.includes('data-map-mode'));
  assert.ok(main.includes("ui.mapMode = 'zone'") && main.includes('ui.showWorldMap'));
  assert.ok(css.includes('.zone-map-scroll') && css.includes('.zone-stop-item') && css.includes('.zone-stop-card'));
  assert.ok(css.includes('.tablet-device .zone-map'));
});

test('la zona extra non esiste finché la storia non è chiusa', () => {
  const progress = empty();
  const locked = mapRegionState('bossrush', progress);
  assert.equal(locked.bonus, true);
  assert.equal(locked.locked, true);
  assert.equal(locked.available, 0);
  assert.equal(locked.completed, 0);
  assert.equal(locked.entries.length, 0);
  assert.equal(locked.total, BOSS_RUSH_BOSSES.length);
  assert.equal(currentMapRegion(progress), 'band');
  // I titoli di coda arrivano con l'ultima tappa delle dieci zone: prima di
  // quella la zona non compare nemmeno nel percorso della mappa.
  assert.equal(MAP_ROUTE.includes('880 580'), false);
  progress.best[FINAL_LEVEL.id] = { gems: 0, friends: 0, done: true };
  const open = mapRegionState('bossrush', progress);
  assert.equal(open.locked, false);
  assert.equal(open.available, 1);
  assert.equal(open.complete, false);
  progress.bossrush = { best: 5200, cleared: BOSS_RUSH_BOSSES.length, runs: 4 };
  const won = mapRegionState('bossrush', progress);
  assert.equal(won.complete, true);
  assert.equal(won.completed, BOSS_RUSH_BOSSES.length);
  assert.equal(won.record.best, 5200);
  // La zona extra non ruba il posto della regione corrente nella mappa.
  assert.notEqual(currentMapRegion(progress), 'bossrush');
});

console.log(`\n${tests} test mappa superati.`);
