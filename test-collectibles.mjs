import assert from 'node:assert/strict';
import {
  COLLECTIBLE_SETS, COLLECTIBLES, collectiblesForLevel, collectibleRegion,
  collectionSummary, recordCollectible, collectibleById,
} from './src/collectibles.js';
import { LEVELS, LEVEL_BLOCKS } from './src/levels.js';
import { normalizeProgress } from './src/progression.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

test('ogni regione ha quattro cimeli con nome e descrizione', () => {
  const regions = Object.keys(COLLECTIBLE_SETS);
  assert.equal(regions.length, 15);
  for (const region of regions) {
    const items = COLLECTIBLE_SETS[region];
    assert.equal(items.length, 4, `regione ${region}`);
    for (const item of items) {
      assert.ok(item.slug && item.name && item.desc, `${region}/${item.slug}`);
      assert.ok(item.desc.length >= 30, `descrizione troppo corta: ${item.name}`);
    }
    assert.equal(new Set(items.map((item) => item.slug)).size, items.length, `slug duplicati in ${region}`);
  }
  assert.equal(COLLECTIBLES.length, 60);
});

test('gli id sono unici e ricostruibili', () => {
  const ids = new Set(COLLECTIBLES.map((item) => item.id));
  assert.equal(ids.size, COLLECTIBLES.length);
  const sample = COLLECTIBLES[7];
  assert.equal(collectibleById(sample.id).name, sample.name);
  assert.equal(collectibleById('band/inesistente'), null);
});

test('ogni livello nasconde cimeli della propria regione', () => {
  for (const level of LEVELS) {
    // La zona 0 è un tutorial: niente cimeli da cercare mentre si impara.
    if (level.tutorial) { assert.equal(collectiblesForLevel(level).length, 0, level.id); continue; }
    const region = collectibleRegion(level);
    const items = collectiblesForLevel(level);
    assert.ok(items.length >= 3, `livello ${level.id} senza cimeli`);
    for (const item of items) {
      assert.equal(item.region, region);
      assert.ok(COLLECTIBLE_SETS[region].some((entry) => entry.slug === item.id.split('/')[1]));
    }
    assert.equal(new Set(items.map((item) => item.id)).size, items.length, `duplicati in ${level.id}`);
  }
});

test('le cinque tappe di una regione coprono tutti e quattro i cimeli', () => {
  for (const block of LEVEL_BLOCKS) {
    const seen = new Set();
    for (const level of block.levels) for (const item of collectiblesForLevel(level)) seen.add(item.id);
    assert.equal(seen.size, 4, `regione incompleta: ${block.id}`);
  }
  for (const level of LEVELS.filter((entry) => entry.legacy)) {
    assert.equal(collectiblesForLevel(level).length, 4, `archivio incompleto: ${level.id}`);
  }
});

test('i cimeli sono deterministici: stesse posizioni logiche a ogni caricamento', () => {
  const level = LEVELS[7];
  assert.deepEqual(collectiblesForLevel(level), collectiblesForLevel(level));
});

test('recordCollectible registra una volta e rifiuta id inventati', () => {
  const progress = normalizeProgress(null);
  assert.equal(recordCollectible(progress, 'band/plettro'), true);
  assert.equal(progress.collectibles['band/plettro'], true);
  assert.equal(recordCollectible(progress, 'band/plettro'), false);
  assert.equal(recordCollectible(progress, 'band/finto'), false);
  assert.equal(recordCollectible(null, 'band/plettro'), false);
  assert.equal(progress.collectibles['band/finto'], undefined);
});

test('collectionSummary conta totale, trovati e regioni', () => {
  const empty = collectionSummary(normalizeProgress(null));
  assert.equal(empty.total, 60);
  assert.equal(empty.found, 0);
  assert.equal(empty.missing, 60);
  const progress = normalizeProgress({ collectibles: { 'band/plettro': true, 'west/distintivo': true, 'band/finto': true } });
  const summary = collectionSummary(progress);
  assert.equal(summary.found, 2);
  assert.equal(summary.missing, 58);
  assert.deepEqual(summary.regions.band, { total: 4, found: 1 });
  assert.deepEqual(summary.regions.west, { total: 4, found: 1 });
});

test('normalizeProgress scarta cimeli sconosciuti e valori non veri', () => {
  const progress = normalizeProgress({ collectibles: { 'band/plettro': true, 'band/nope': true, 'band/flauto': 'sì' } });
  assert.deepEqual(Object.keys(progress.collectibles), ['band/plettro']);
});

console.log(`\n${passed} test sui collezionabili superati`);
