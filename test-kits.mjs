// I kit di zona: struttura dei parametri, mappatura sulle zone, coerenza con i
// livelli e differenza reale tra i campioni generati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { KITS, KIT_LIST, DEFAULT_KIT, ZONE_KITS, kitFor } from './src/audio-kits.js';
import { buildSampleBank } from './src/audio-samples.js';
import { LEVELS, NEW_LEVELS, LEVEL_BLOCKS } from './src/levels.js';

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
};

const WAVES = new Set(['sine', 'square', 'triangle', 'sawtooth']);
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

await test('dieci kit, identificativi unici e tutti dotati di zona e carattere', () => {
  assert.equal(KIT_LIST.length, 10);
  const ids = new Set();
  for (const kit of KIT_LIST) {
    assert.ok(kit.id && !ids.has(kit.id), `id duplicato: ${kit.id}`);
    ids.add(kit.id);
    assert.ok(typeof kit.name === 'string' && kit.name.length > 2, `${kit.id}: nome mancante`);
    assert.ok(typeof kit.mood === 'string' && kit.mood.length > 8, `${kit.id}: carattere mancante`);
    assert.ok(typeof kit.zone === 'string' && kit.zone.length > 2, `${kit.id}: zona mancante`);
    assert.equal(KITS[kit.id], kit);
  }
  assert.ok(ids.has(DEFAULT_KIT));
});

await test('i parametri dei tamburi sono fisici: il pitch scende, le code durano', () => {
  for (const kit of KIT_LIST) {
    // Cassa: parte sopra e scende, con un tempo di coda plausibile.
    assert.ok(kit.kick.start > kit.kick.end, `${kit.id}: la cassa deve scendere di tono`);
    assert.ok(kit.kick.end >= 28 && kit.kick.start <= 180, `${kit.id}: cassa fuori gamma`);
    assert.ok(kit.kick.decay > 0.1 && kit.kick.decay < 1, `${kit.id}: coda di cassa assurda`);
    assert.ok(kit.kick.click >= 0 && kit.kick.click <= 1, `${kit.id}: click fuori scala`);
    // Rullante: tono e coda, con una quota di rumore.
    assert.ok(kit.snare.tone > 90 && kit.snare.tone < 400, `${kit.id}: rullante fuori gamma`);
    assert.ok(kit.snare.decay > 0.05 && kit.snare.decay < 0.5, `${kit.id}: coda di rullante assurda`);
    assert.ok(kit.snare.noiseMix > 0 && kit.snare.noiseMix <= 1, `${kit.id}: rumore del rullante fuori scala`);
    assert.ok(kit.ghost.decay < kit.snare.decay, `${kit.id}: il fantasma deve essere più corto del rullante`);
    // Charleston chiuso più corto dell'aperto.
    assert.ok(kit.hat.decay > 0 && kit.hat.decay < kit.openHat.decay, `${kit.id}: hat chiuso non più corto dell'aperto`);
    assert.ok(kit.hat.cutoff > 2000 && kit.hat.cutoff <= 12000, `${kit.id}: taglio dell'hat fuori banda`);
    assert.ok(kit.clap.decay > 0.02 && kit.clap.decay < 0.3, `${kit.id}: coda di clap assurda`);
    assert.ok(kit.ride.base > 200 && kit.ride.base < 2000, `${kit.id}: ride fuori gamma`);
    // Pad: brillantezza normalizzata e coda di almeno un secondo.
    assert.ok(kit.pad.bright >= 0 && kit.pad.bright <= 1, `${kit.id}: brillantezza del pad fuori scala`);
    assert.ok(kit.pad.duration >= 1 && kit.pad.duration <= 4, `${kit.id}: coda del pad assurda`);
    // Basso e melodia: forme d'onda che Tone.js conosce, filtro in banda.
    assert.ok(WAVES.has(kit.bass.wave), `${kit.id}: onda di basso ${kit.bass.wave}`);
    assert.ok(WAVES.has(kit.lead.wave), `${kit.id}: onda di melodia ${kit.lead.wave}`);
    assert.ok(kit.bass.cutoff > 80 && kit.bass.cutoff < 900, `${kit.id}: filtro di basso fuori banda`);
    assert.ok(kit.bass.decay > 0.05 && kit.bass.decay <= 1, `${kit.id}: coda di basso assurda`);
  }
});

await test('ogni zona del gioco punta a un kit esistente', () => {
  for (const [zone, id] of Object.entries(ZONE_KITS)) {
    assert.ok(KITS[id], `${zone}: kit ${id} inesistente`);
  }
  // Le dieci zone dei blocchi nuovi hanno tutte un kit dedicato.
  for (const block of LEVEL_BLOCKS) {
    assert.ok(ZONE_KITS[block.id], `${block.id}: zona senza kit`);
  }
  // Ogni kit è usato da almeno una zona: niente kit orfani.
  const used = new Set(Object.values(ZONE_KITS));
  for (const kit of KIT_LIST) assert.ok(used.has(kit.id), `${kit.id}: kit mai usato da una zona`);
  assert.equal(new Set(Object.values(ZONE_KITS)).size, KIT_LIST.length);
});

await test('kitFor accetta id, zona e oggetto, e non inventa kit', () => {
  assert.equal(kitFor('sogni').id, 'onirico', 'la zona risolve al kit');
  assert.equal(kitFor('saloon').id, 'saloon', 'un id resta se stesso');
  assert.equal(kitFor('gondor').id, DEFAULT_KIT, 'zona ignota: default');
  assert.equal(kitFor(undefined).id, DEFAULT_KIT);
  assert.equal(kitFor(null).id, DEFAULT_KIT);
  assert.equal(kitFor(42).id, DEFAULT_KIT);
  const custom = { ...KITS.epico };
  assert.equal(kitFor(custom), custom, 'un oggetto kit passa intatto');
});

await test('tutti i cinquantanove livelli hanno un kit valido nella musica', () => {
  assert.equal(LEVELS.length, 59);
  for (const level of LEVELS) {
    assert.ok(level.music && typeof level.music === 'object', `${level.id}: musica mancante`);
    assert.ok(KITS[level.music.kit], `${level.id}: kit ${level.music.kit} inesistente`);
  }
  // La zona nuova e i cinque livelli legacy portano il kit della loro ambientazione.
  const byId = Object.fromEntries(LEVELS.map((level) => [level.id, level]));
  assert.equal(byId['sogni-1'].music.kit, 'onirico');
  assert.equal(byId['west-3'].music.kit, 'saloon');
  assert.equal(byId['finale-5'].music.kit, 'epico');
  assert.equal(byId['intro-1'].music.kit, 'paese');
  assert.equal(byId.gossolombolo.music.kit, 'paese');
  assert.equal(byId.carpaneto.music.kit, 'agreste');
  assert.equal(byId.pittolo.music.kit, 'saloon');
  assert.equal(byId.rapanui.music.kit, 'digitale');
  assert.equal(byId.marte.music.kit, 'epico');
  // Un blocco intero condivide il kit: è la zona a cambiare, non il livello.
  for (const block of LEVEL_BLOCKS) {
    const kits = new Set(block.levels.map((level) => level.music.kit));
    assert.equal(kits.size, 1, `${block.id}: kit diversi dentro la stessa zona`);
  }
  assert.ok(NEW_LEVELS.every((level) => level.music.kit));
});

await test('kit diversi generano campioni diversi, lo stesso kit resta identico', () => {
  const country = buildSampleBank(44100, 'carpaneto');
  const urban = buildSampleBank(44100, 'rapanui');
  assert.equal(country.kit, 'agreste');
  assert.equal(urban.kit, 'digitale');
  const diff = (a, b) => {
    const length = Math.min(a.length, b.length);
    let count = 0;
    for (let i = 0; i < length; i += 1) if (Math.abs(a[i] - b[i]) > 1e-4) count += 1;
    return count;
  };
  for (const midi of [36, 38, 42, 51]) {
    assert.ok(diff(country.drums[midi], urban.drums[midi]) > 100, `tamburo ${midi} identico tra due kit`);
  }
  assert.ok(diff(country.keys[60], urban.keys[60]) > 200, 'il pad non cambia con la zona');
  // Determinismo: stesso kit, stessi campioni; e il banco dichiara il kit.
  const again = buildSampleBank(44100, 'agreste');
  assert.equal(again.kit, country.kit);
  const kick = country.drums[36];
  assert.deepEqual(Array.from(again.drums[36].slice(0, 64)), Array.from(kick.slice(0, 64)));
  // Gli effetti non dipendono dalla zona: sono sempre gli stessi one-shot.
  assert.deepEqual(
    Array.from(country.sfx.jump.slice(0, 32)),
    Array.from(buildSampleBank(44100, 'finale').sfx.jump.slice(0, 32)),
  );
});

await test('il banco accetta anche una zona o un id sconosciuto', () => {
  assert.equal(buildSampleBank(44100, 'natale').kit, 'campanelle');
  assert.equal(buildSampleBank(44100, 'salotto').kit, 'salotto');
  assert.equal(buildSampleBank(44100).kit, DEFAULT_KIT, 'senza argomento si parte dal paese');
  assert.equal(buildSampleBank(44100, 'tatooine').kit, DEFAULT_KIT);
});

await test('il motore e i livelli usano davvero i kit, senza file audio', () => {
  const engine = read('./src/audio-engine.js');
  assert.ok(engine.includes('applyKit'), 'il motore non applica i kit');
  assert.ok(engine.includes('kitFor'), 'il motore non risolve i kit');
  assert.ok(/playPatternLevel[\s\S]{0,200}applyKit\(music\.kit\)/.test(engine), 'playPatternLevel non applica il kit della traccia');
  assert.ok(/applyKit\(homeKit\)/.test(engine), 'la home non ha un kit');
  const levels = read('./src/levels.js');
  assert.ok(levels.includes('kitFor'), 'i livelli non risolvono i kit');
  const kits = read('./src/audio-kits.js');
  assert.ok(!/\.(mp3|ogg|wav|flac)['"]/i.test(kits), 'i kit devono restare parametrici, non file audio');
});

console.log(`\n${passed} test kit superati`);
