import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, LEVEL_BLOCKS, NEW_LEVEL_COUNT } from './src/levels.js';
import { normalizeProgress, levelLock } from './src/progression.js';
import {
  MAP_REGIONS, MAP_VIEWBOX, MAP_ROUTE, ARCHIVE_ROUTE, routePath,
  getMapRegion, regionIdForLevel, mapRegionState, currentMapRegion,
} from './src/map.js';

let tests = 0;
function test(name, callback) { callback(); tests++; console.log(`ok ${tests} - ${name}`); }
const empty = () => normalizeProgress(null);
const complete = (progress, index) => {
  const level = LEVELS[index];
  progress.best[level.id] = { ...(progress.best[level.id] || {}), done: true };
};

test('mappa con dieci regioni e Archivio, coordinate uniche nel viewBox', () => {
  assert.equal(MAP_REGIONS.length, 11);
  assert.equal(MAP_REGIONS.filter((region) => !region.legacy).length, 10);
  assert.deepEqual(MAP_REGIONS.slice(0, 10).map((region) => region.id), LEVEL_BLOCKS.map((block) => block.id));
  assert.equal(new Set(MAP_REGIONS.map((region) => region.id)).size, 11);
  assert.equal(new Set(MAP_REGIONS.map((region) => `${region.x},${region.y}`)).size, 11);
  for (const region of MAP_REGIONS) {
    assert.ok(region.x >= 0 && region.x <= MAP_VIEWBOX.width, region.id);
    assert.ok(region.y >= 0 && region.y <= MAP_VIEWBOX.height, region.id);
    assert.ok(region.shortName && region.description && region.color, region.id);
  }
});

test('ogni regione contiene cinque tappe e tutte le 55 tappe compaiono una sola volta', () => {
  const indexes = [];
  for (const region of MAP_REGIONS) {
    const state = mapRegionState(region.id, empty());
    assert.equal(state.entries.length, 5, region.id);
    indexes.push(...state.entries.map((entry) => entry.index));
  }
  assert.equal(indexes.length, LEVELS.length);
  assert.equal(new Set(indexes).size, LEVELS.length);
  assert.deepEqual([...indexes].sort((a, b) => a - b), Array.from({ length: LEVELS.length }, (_, index) => index));
});

test('i path collegano le regioni nell’ordine e la deviazione porta all’Archivio', () => {
  assert.equal(routePath([{ x: 1, y: 2 }, { x: 3, y: 4 }]), 'M 1 2 L 3 4');
  for (const region of MAP_REGIONS.slice(0, 10)) assert.ok(MAP_ROUTE.includes(`${region.x} ${region.y}`), region.id);
  assert.ok(ARCHIVE_ROUTE.startsWith('M 90 430 L 90 580'));
});

test('stato iniziale: prima regione aperta, successiva bloccata e Archivio parziale', () => {
  const progress = empty();
  const first = mapRegionState('band', progress);
  assert.equal(first.completed, 0);
  assert.equal(first.available, 4);
  assert.equal(first.locked, false);
  assert.equal(first.currentIndex, 0);
  assert.equal(mapRegionState('lodigiani', progress).locked, true);
  const archive = mapRegionState('archive', progress);
  assert.equal(archive.available, 4);
  assert.equal(archive.entries[4].lock.locked, true);
  assert.equal(currentMapRegion(progress), 'band');
});

test('la mappa usa levelLock senza cambiarne le regole di progressione', () => {
  const progress = empty();
  for (let index = 0; index < 4; index++) complete(progress, index);
  assert.equal(mapRegionState('band', progress).entries[4].lock.locked, false);
  assert.equal(mapRegionState('lodigiani', progress).locked, true);
  complete(progress, 4);
  assert.equal(mapRegionState('band', progress).complete, true);
  assert.equal(mapRegionState('lodigiani', progress).locked, false);
  assert.equal(currentMapRegion(progress), 'lodigiani');
  for (let index = 5; index < NEW_LEVEL_COUNT; index++) complete(progress, index);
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
  assert.equal(regionIdForLevel(NEW_LEVEL_COUNT), 'archive');
  assert.equal(regionIdForLevel(LEVELS.length - 1), 'archive');
  assert.equal(mapRegionState('archive', progress).entries[4].lock.locked, true);
  progress.friends = ['A', 'B', 'C', 'D', 'E'];
  assert.equal(mapRegionState('archive', progress).entries[4].lock.locked, false);
  assert.equal(levelLock(LEVELS.length - 1, progress).locked, false);
});

test('gli indici livello restano collegati alla regione corretta', () => {
  assert.equal(regionIdForLevel(0), 'band');
  assert.equal(regionIdForLevel(49), 'finale');
  assert.equal(regionIdForLevel(50), 'archive');
  assert.equal(regionIdForLevel(54), 'archive');
  assert.equal(regionIdForLevel(-1), null);
  assert.equal(regionIdForLevel(55), null);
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

test('UI e stili sostituiscono i vecchi blocchi con mappa e dettaglio accessibili', () => {
  const ui = readFileSync(new URL('./src/ui.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('./src/style.css', import.meta.url), 'utf8');
  assert.ok(ui.includes('map-layout') && ui.includes('map-region') && ui.includes('region-stops'));
  assert.ok(!ui.includes('block-group') && !ui.includes('minigame-library'));
  assert.ok(css.includes('.world-map-scroll') && css.includes('.map-region') && css.includes('.region-stop-item'));
  assert.ok(css.includes('.tablet-device .map-layout'));
});

test('i nomi delle regioni indicano i luoghi e distinguono Marie Antoine da Balthazar', () => {
  const expected = {
    band: 'Borgotrebbia e il Gattone',
    lodigiani: 'La magione dei Lodigiani',
    natale: 'La casa di Marie Antoine',
    sogni: 'Il bosco dei sogni',
    west: 'Pittolo e il Dream Saloon',
    torneo: 'La palestra del Re Gaio',
    indagini: 'I canali e il Luna Park',
    silicio: 'Il covo dei coccodrilli',
    carpaneto: 'Gossolombolo e Carpaneto',
    finale: 'Marte e il Benaco',
  };
  for (const [id, name] of Object.entries(expected)) {
    assert.equal(LEVEL_BLOCKS.find((block) => block.id === id).name, name, id);
  }
  assert.equal(getMapRegion('natale').shortName, 'Casa del mago');
  assert.match(getMapRegion('natale').description, /uomo mago pelato con barba bianca e occhiali/);
  assert.match(getMapRegion('sogni').description, /Balthazar è la strega, distinta da Marie Antoine/);
});

test('il layout compatto usa una griglia e apre il dettaglio solo dopo la selezione', () => {
  const ui = readFileSync(new URL('./src/ui.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('./src/style.css', import.meta.url), 'utf8');
  assert.ok(ui.includes('this.mobileDetailOpen = false'));
  assert.ok(ui.includes('this.mobileDetailOpen = true'));
  assert.ok(ui.includes('mobile-detail-open'));
  assert.ok(ui.includes('getClientRects()'));
  assert.match(css, /@media \(max-width: 700px\), \(max-height: 500px\) and \(pointer: coarse\)/);
  assert.match(css, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.ok(css.includes('min-width: 0 !important'));
  assert.ok(css.includes('.map-layout:not(.mobile-detail-open) .map-region-detail'));
  assert.ok(css.includes('.map-layout.mobile-detail-open .map-world-panel'));
  assert.ok(css.includes('min-height: 76px'));
});

console.log(`\n${tests} test mappa superati.`);
