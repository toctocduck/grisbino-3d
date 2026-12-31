// Il brano di apertura: 1293 note in 24 battute, nelle quattro lezioni e nei
// quattro livelli del primo blocco che restano dopo l'apertura della zona 1,
// con i timbri che cambiano da un livello all'altro.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import {
  ZONE0_BPM, ZONE0_BARS, ZONE0_LENGTH, ZONE0_BLOCK, ZONE0_VARIANTS,
  zone0Music, zone0Variant, zone0Events,
} from './src/zone0-chart.js';
import { LEVELS, NEW_LEVELS, INTRO_LEVELS, LEVEL_BLOCKS } from './src/levels.js';
import { ROSSO_MARTE } from './src/marte-remix.js';
import { EPIC_BATTLE } from './src/finale-epic.js';
import { NOIR_CUE } from './src/noir-jazz.js';
import { MODAL_CUES } from './src/modal-tracks.js';

const read = (path) => readAll(new URL(path, import.meta.url));

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

test('il giro è quello del MIDI: 1293 note, 24 battute, 78,545 secondi', () => {
  const { track } = zone0Music(0);
  assert.equal(track.events.length, 1293);
  assert.equal(ZONE0_BPM, 110);
  assert.equal(ZONE0_BARS, 24);
  assert.equal(ZONE0_LENGTH, 78.545);
  assert.equal(track.bpm, 110);
  assert.equal(track.duration, ZONE0_LENGTH);
  const last = track.events.at(-1);
  assert.ok(last.time + last.duration <= ZONE0_LENGTH + 0.01, 'l’ultima nota chiude dentro il giro');
});

test('gli eventi sono ordinati, con nota e durata sensate', () => {
  const events = zone0Events(0);
  for (let i = 1; i < events.length; i++) {
    assert.ok(events[i].time >= events[i - 1].time, `evento ${i} fuori ordine`);
  }
  for (const event of events) {
    assert.ok(Number.isFinite(event.time) && event.time >= 0);
    assert.ok(Number.isInteger(event.midi) && event.midi >= 20 && event.midi <= 90);
    assert.ok(event.duration >= 0.05);
    assert.ok(['bass', 'keys', 'lead', 'drums'].includes(event.instrument));
    assert.ok(event.velocity > 0 && event.velocity <= 1);
  }
  assert.equal(events[0].time, 0, 'le quattro battute vuote del MIDI sono state tagliate');
});

test('le cinque parti arrivano tutte al motore', () => {
  const events = zone0Events(0);
  const count = (instrument) => events.filter((e) => e.instrument === instrument).length;
  assert.equal(count('drums'), 704);
  assert.equal(count('bass'), 146);
  assert.equal(count('lead'), 26);
  assert.equal(count('keys'), 417, 'arpeggio e pad finiscono entrambi su keys');
});

test('i tamburi restano dentro il banco del gioco', () => {
  const used = new Set(zone0Events(0).filter((e) => e.instrument === 'drums').map((e) => e.midi));
  // 36 cassa, 38 rullante, 40 rullante fantasma, 42 hat chiuso, 46 hat aperto, 51 ride.
  for (const note of used) assert.ok([36, 38, 40, 42, 46, 51].includes(note), `tamburo ${note} fuori banco`);
  assert.ok(used.has(42) && used.has(36), 'hat e cassa ci sono');
});

test('ogni livello cambia timbri senza perdere note', () => {
  const base = zone0Music(0);
  assert.equal(ZONE0_VARIANTS.length, 5);
  const seen = new Set();
  for (let i = 0; i < ZONE0_VARIANTS.length; i++) {
    const { track, timbres, name } = zone0Music(i);
    assert.equal(track.events.length, base.track.events.length, `variante ${i} perde note`);
    assert.ok(name && name.length > 3);
    assert.ok(timbres.bass.wave && timbres.lead.wave);
    seen.add(`${timbres.bass.wave}/${timbres.lead.wave}/${JSON.stringify(timbres.bass.cutoff || 0)}`);
  }
  assert.equal(seen.size, 5, 'nessuna variante ripete i timbri di un’altra');
});

test('la variazione rimappa solo i tamburi indicati', () => {
  const count = (variant, note) => zone0Events(variant)
    .filter((e) => e.instrument === 'drums' && e.midi === note).length;
  const baseHat = count(0, 46);
  const baseRide = count(0, 51);
  assert.ok(baseHat > 0);
  assert.equal(count(1, 46), 0, 'la variante 2 mette l’hat aperto in pedale');
  assert.equal(count(1, 44), baseHat, 'e lo porta sul pedale');
  assert.equal(count(3, 51), baseRide + baseHat, 'la variante 4 porta l’hat aperto sul ride');
  assert.equal(count(2, 40), 0, 'la variante 3 toglie il rullante fantasma');
  assert.equal(count(2, 38), count(0, 38) + count(0, 40));
  assert.equal(count(4, 39), count(0, 40), 'la variante boss usa il clap');
});

test('un indice fuori scala non rompe niente', () => {
  assert.equal(zone0Variant(-1), ZONE0_VARIANTS.at(-1));
  assert.equal(zone0Variant(5), ZONE0_VARIANTS[0]);
  assert.equal(zone0Variant('x'), ZONE0_VARIANTS[0]);
  assert.equal(zone0Music(9).track.events.length, 1293);
});

test('il brano tiene il tempo scritto, senza moltiplicatori', () => {
  const { track } = zone0Music(0);
  assert.equal(track.bpm, ZONE0_BPM);
  assert.equal(track.duration, ZONE0_LENGTH);
  assert.equal(track.events[0].time, 0);
  assert.ok(!String(zone0Music).includes('rate'), 'zone0Music non conosce più un fattore di velocità');
  const main = read('./src/main.js');
  assert.ok(!main.includes('musicRate'), 'nessuna velocità della musica in main.js');
  assert.ok(!main.includes('boostMusic'), 'l’amplificatore non tocca il tempo');
});

test('anche le cinque lezioni di apertura suonano il brano', () => {
  assert.equal(INTRO_LEVELS.length, 5);
  assert.deepEqual(INTRO_LEVELS.map((level) => level.music.chart), ['zone0', 'zone0', 'zone0', 'zone0', 'zone0']);
  assert.deepEqual(INTRO_LEVELS.map((level) => level.music.variant), [0, 1, 2, 3, 4]);
  for (const level of INTRO_LEVELS) assert.equal(level.music.kit, 'paese', 'kit della zona 0');
  // La quinta è il palco: usa la variazione più carica, quella del boss.
  assert.equal(INTRO_LEVELS[4].music.variant, ZONE0_VARIANTS.length - 1);
  // In campagna i primi dieci livelli sono i cinque tutorial più il primo blocco.
  const campaign = LEVELS.slice(0, 10);
  assert.deepEqual(campaign.map((level) => level.id),
    ['intro-1', 'intro-2', 'intro-3', 'intro-4', 'intro-5', 'band-1', 'band-2', 'band-3', 'band-4', 'band-5']);
  assert.deepEqual(campaign.map((level) => level.music.chart),
    ['zone0', 'zone0', 'zone0', 'zone0', 'zone0', 'gto', 'zone0', 'zone0', 'zone0', 'zone0'],
    'la zona 1 apre con il suo brano, il resto della zona 0 resta com’era');
});

test('il brano resta nei quattro livelli del primo blocco dopo l’apertura', () => {
  const block = LEVEL_BLOCKS[0];
  assert.equal(block.id, ZONE0_BLOCK);
  const zone0 = NEW_LEVELS.filter((level) => level.music.chart === 'zone0');
  assert.equal(zone0.length, 4, 'quattro livelli, uno per variazione');
  assert.deepEqual(zone0.map((level) => level.blockIndex), [0, 0, 0, 0]);
  assert.deepEqual(zone0.map((level) => level.music.variant), [1, 2, 3, 4]);
  for (const level of zone0) assert.equal(level.music.kit, 'paese', 'la zona 0 usa il banco paese');
  assert.equal(NEW_LEVELS[0].id, 'band-1');
  assert.equal(NEW_LEVELS[0].music.chart, 'gto', 'il primo livello della zona 1 ha il suo brano');
  assert.equal(NEW_LEVELS[0].music.variant, undefined, 'gto non ha variazioni di timbro');
  for (const level of NEW_LEVELS) {
    assert.ok(Number.isFinite(level.music.bpm) && level.music.bpm > 0, 'resta un bpm per la riserva');
    assert.ok(Number.isFinite(level.music.root));
  }
});

test('gli altri livelli pescano soltanto i brani scritti', () => {
  // Le varianti modali sono tappe scelte, non sorteggi: entrano fra i brani
  // ammessi, ma restano fuori dal conto dei pescati a sorte.
  const modalIds = MODAL_CUES.map((cue) => cue.id);
  const allowed = new Set(['gto', 'gt', 'ma', ROSSO_MARTE.id, EPIC_BATTLE.id, NOIR_CUE.id, ...modalIds]);
  const drawn = NEW_LEVELS.filter((level) => level.music.chart && level.music.chart !== 'zone0');
  for (const level of drawn) {
    assert.ok(allowed.has(level.music.chart), `${level.id} pesca solo un brano scritto`);
    assert.equal(level.music.variant, undefined, 'i brani scritti non hanno variazioni');
    if (level.id !== 'band-1') assert.ok(level.blockIndex >= 1, 'la zona 0 non li pesca');
  }
  // Il tema del mago è fisso (due livelli), il resto si sorteggia al cinque per
  // cento: la maggior parte dei livelli resta senza brano.
  assert.deepEqual(drawn.filter((level) => level.music.chart === 'ma').map((level) => level.id), ['natale-1', 'sogni-2']);
  // «Rosso Marte» non è un sorteggio: è una scelta, e il brano è il tema di
  // Grisbino in thrash (src/marte-remix.js).
  const marte = drawn.filter((level) => level.music.chart === ROSSO_MARTE.id);
  assert.deepEqual(marte.map((level) => level.id), ['finale-1'], 'il thrash sta su Rosso Marte');
  assert.equal(marte[0].music.kit, 'thrash');
  // L'assedio finale chiude la campagna sullo stesso tema, e anche lui è una
  // scelta, non un sorteggio (src/finale-epic.js).
  const epic = drawn.filter((level) => level.music.chart === EPIC_BATTLE.id);
  assert.deepEqual(epic.map((level) => level.id), ['finale-5'], 'l\'assedio sta sull\'ultima tappa');
  assert.equal(epic[0].music.kit, 'battaglia');
  // Il jazz noir è una scelta come il thrash e l'assedio: le cinque tappe delle
  // indagini lo suonano tutte, quindi non entra nel conto dei sorteggiati.
  const noir = drawn.filter((level) => level.music.chart === NOIR_CUE.id);
  assert.deepEqual(noir.map((level) => level.id),
    ['indagini-1', 'indagini-2', 'indagini-3', 'indagini-4', 'indagini-5'], 'il noir copre la zona 7');
  for (const level of noir) assert.equal(level.music.kit, 'noir', `${level.id}: kit del brano`);
  const fixed = new Set(['ma', ROSSO_MARTE.id, EPIC_BATTLE.id, NOIR_CUE.id, ...modalIds]);
  const rolled = drawn.filter((level) => !fixed.has(level.music.chart));
  assert.ok(rolled.length <= NEW_LEVELS.length * 0.2, 'pochi livelli sorteggiati, non tutti');
});

test('il motore e il bridge sanno suonare un giro già calcolato', () => {
  const engine = read('./src/audio-engine.js');
  assert.ok(engine.includes('playChartLevel(track, { kit: chartKit = DEFAULT_KIT, timbres = null } = {})'));
  assert.ok(engine.includes('applyKitTimbres({'), 'i timbri della variante si applicano al banco');
  assert.ok(engine.includes("return scheduleTrack(track, 'level');"));
  const bridge = read('./src/audio-bridge.js');
  assert.ok(bridge.includes('playChartLevel(track, options)'));
  assert.ok(bridge.includes('onEngineFailed: null'), 'il bridge sa dire quando Tone non arriva');
  assert.ok(bridge.includes('this.onEngineFailed?.(error)'), 'e lo dice al gioco');
  const mainSource = read('./src/main.js');
  assert.ok(mainSource.includes('audioBridge.onEngineFailed = () => {'), 'main avvisa con un messaggio');
  assert.equal((bridge.match(/pending\?\.kind === 'chart'/g) || []).length, 2, 'attesa gestita in avvio e in ripresa');
  const main = read('./src/main.js');
  assert.ok(main.includes('if (track?.chart) {'), 'main.js sceglie il giro del brano');
  assert.ok(main.includes("track.chart === 'zone0'"), 'la zona 0 passa dalla sua variazione');
  assert.ok(main.includes('zone0Music(track.variant ?? 0)'), 'e passa solo la variante del livello');
  assert.ok(main.includes('midiChartMusic(track.chart)'), 'i due MIDI passano dal loro slug');
  assert.ok(main.includes('timbres: charted.timbres'), 'i timbri arrivano solo se il brano li ha');
});

test('una zona senza brano continua con la griglia procedurale', () => {
  const other = NEW_LEVELS.find((level) => level.blockIndex === 1 && !level.music.chart);
  assert.ok(other, 'una zona resta con la griglia procedurale');
  const engine = read('./src/audio-engine.js');
  assert.ok(engine.includes('playPatternLevel(music = {}, { loops = 8 } = {})'), 'la via vecchia resta intatta');
});

console.log(`\n${passed} test sul brano di zona 0 superati.`);
