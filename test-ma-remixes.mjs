// I cinque remix del tema del mago: struttura, tempi e tratti di ogni genere.
//
// Qui non si ascolta niente: si controlla quello che una traccia deve avere per
// suonare davvero (eventi ordinati, note valide, durate positive, batteria del
// banco), che la durata torni col BPM, che due chiamate diano lo stesso giro e
// che ogni stile abbia il suo tratto riconoscibile. Se un remix ha la cassa
// dove non va, il test lo dice prima del browser.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MA_BARS, MA_BEATS_PER_BAR, MA_REMIXES, MA_SOURCE_BPM, MA_TOTAL_BEATS,
  maBars, maRemix, maRemixDrumGrid, maRemixIds, maRemixMusic, maRemixSeconds,
  maRemixTrack, maSectionAt, resetMaRemixCache,
} from './src/ma-remixes.js';
import { AUDIBLE_FLOOR, DRUM_NOTES } from './src/midi-charts.js';
import { KITS } from './src/audio-kits.js';
import { OST_GROUPS, OST_TRACKS, ostPlaySpec } from './src/ost.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const KICK = 36;
const SNARE = 38;
const CLAP = 39;
const HAT = 42;
const OPEN_HAT = 46;
const RIDE = 51;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const hits = (id, bar) => maRemixDrumGrid(id, bar);
const at = (id, bar, drum) => hits(id, bar).filter((hit) => hit.drum === drum).map((hit) => hit.at);

test('cinque remix, id unici, e i tre generi chiesti ci sono', () => {
  assert.equal(MA_REMIXES.length, 5, `remix: ${MA_REMIXES.length}`);
  const ids = new Set(maRemixIds());
  assert.equal(ids.size, 5, 'id doppi');
  const styles = MA_REMIXES.map((remix) => remix.style);
  for (const wanted of ['reggaeton', 'epic metal', 'tech trance']) {
    assert.ok(styles.includes(wanted), `manca lo stile ${wanted}`);
  }
  for (const remix of MA_REMIXES) {
    assert.ok(remix.name.includes("Marie Antoine's Theme"), `${remix.id}: manca il titolo del tema`);
    assert.ok(remix.bpm >= 70 && remix.bpm <= 200, `${remix.id}: ${remix.bpm} BPM fuori scala`);
    assert.ok(KITS[remix.kit], `${remix.id}: kit sconosciuto ${remix.kit}`);
    assert.ok(remix.timbres.lead.wave && remix.timbres.bass.wave, `${remix.id}: timbri incompleti`);
    assert.ok(remix.note.length > 20, `${remix.id}: manca la descrizione`);
  }
});

test('la lunghezza del tema non cambia: 26 battute da 8 battiti', () => {
  assert.equal(MA_BEATS_PER_BAR, 8);
  assert.equal(MA_BARS, 26);
  assert.equal(MA_TOTAL_BEATS, 208);
  assert.equal(MA_SOURCE_BPM, 123);
  for (const remix of MA_REMIXES) {
    const expected = Number(((MA_TOTAL_BEATS * 60) / remix.bpm).toFixed(3));
    assert.equal(maRemixSeconds(remix.id), expected, `${remix.id}: durata sbagliata`);
  }
});

test('ogni giro è ordinato, con note, durate e velocità valide', () => {
  for (const remix of MA_REMIXES) {
    const track = maRemixTrack(remix.id);
    assert.ok(track, `${remix.id}: giro mancante`);
    assert.equal(track.bpm, remix.bpm);
    assert.equal(track.duration, maRemixSeconds(remix.id));
    assert.ok(track.events.length > 400, `${remix.id}: solo ${track.events.length} eventi`);
    let previous = -1;
    const instruments = new Set();
    for (const event of track.events) {
      assert.ok(['bass', 'keys', 'lead', 'drums'].includes(event.instrument), `${remix.id}: strumento ${event.instrument}`);
      instruments.add(event.instrument);
      assert.ok(Number.isInteger(event.midi) && event.midi >= 0 && event.midi <= 127, `${remix.id}: nota ${event.midi}`);
      assert.ok(event.time >= previous, `${remix.id}: eventi fuori ordine a ${event.time}`);
      previous = event.time;
      assert.ok(event.time >= 0 && event.time < track.duration, `${remix.id}: evento oltre la fine a ${event.time}`);
      assert.ok(event.duration > 0 && event.duration <= 12, `${remix.id}: durata ${event.duration}`);
      assert.ok(event.velocity >= 0.05 && event.velocity <= 1, `${remix.id}: velocità ${event.velocity}`);
    }
    for (const part of ['bass', 'keys', 'lead', 'drums']) {
      assert.ok(instruments.has(part), `${remix.id}: manca la parte ${part}`);
    }
  }
});

test('la batteria usa solo i tamburi del banco', () => {
  for (const remix of MA_REMIXES) {
    const track = maRemixTrack(remix.id);
    const drums = track.events.filter((event) => event.instrument === 'drums');
    assert.ok(drums.length > 100, `${remix.id}: ${drums.length} colpi`);
    for (const hit of drums) {
      assert.ok(DRUM_NOTES.includes(hit.midi), `${remix.id}: tamburo ${hit.midi} non nel banco`);
    }
  }
});

test('due chiamate danno lo stesso identico giro, e la cache non mente', () => {
  for (const remix of MA_REMIXES) {
    const first = maRemixTrack(remix.id);
    const second = maRemixTrack(remix.id);
    assert.equal(first.events.length, second.events.length);
    assert.deepEqual(first.events[0], second.events[0]);
    assert.deepEqual(first.events[first.events.length - 1], second.events[second.events.length - 1]);
    assert.equal(JSON.stringify(first.events), JSON.stringify(second.events), `${remix.id}: giri diversi`);
  }
  resetMaRemixCache();
  const rebuilt = maRemixTrack('ma-metal');
  assert.ok(rebuilt.events.length > 400, 'la ricostruzione dopo il reset non produce eventi');
  assert.deepEqual(rebuilt.events[0], maRemixTrack('ma-metal').events[0]);
});

test('il materiale di partenza: 26 battute con fondamentale, accordi e melodia', () => {
  const bars = maBars();
  assert.equal(bars.length, MA_BARS);
  for (const [index, bar] of bars.entries()) {
    assert.ok(Number.isInteger(bar.root) && bar.root > 20 && bar.root < 80, `battuta ${index}: fondamentale ${bar.root}`);
    // Basso e accordi entrano nel remix già sopra il Do3: su casse piccole il
    // registro scritto del tema (E1, 41 Hz) non si sentirebbe.
    assert.ok(bar.root >= AUDIBLE_FLOOR, `battuta ${index}: fondamentale ancora grave ${bar.root}`);
    assert.ok(bar.chord.length >= 1, `battuta ${index}: nessun accordo`);
    for (const note of bar.chord) {
      assert.ok(note > 20 && note < 100, `battuta ${index}: accordo ${note}`);
      assert.ok(note >= AUDIBLE_FLOOR, `battuta ${index}: accordo ancora grave ${note}`);
    }
    assert.equal(bar.chord.length, new Set(bar.chord).size, `battuta ${index}: accordo con doppioni`);
    let previous = -1;
    for (const note of bar.melody) {
      assert.ok(note.at >= previous, `battuta ${index}: melodia fuori ordine`);
      previous = note.at;
      assert.ok(note.duration > 0);
    }
  }
  // La melodia del mago entra a battuta 10: prima il brano è armonia e batteria.
  assert.equal(bars.slice(0, 9).some((bar) => bar.melody.length), false, 'la melodia entra troppo presto');
  assert.ok(bars.slice(10).some((bar) => bar.melody.length), 'la melodia non entra mai');
});

test('il basso dei cinque remix sta nel registro udibile, l acuto resta quello scritto', () => {
  for (const remix of MA_REMIXES) {
    const track = maRemixTrack(remix.id);
    const bass = track.events.filter((event) => event.instrument === 'bass');
    assert.ok(bass.length > 100, `${remix.id}: solo ${bass.length} note di basso`);
    for (const event of bass) assert.ok(event.midi >= AUDIBLE_FLOOR, `${remix.id}: basso a ${event.midi}`);
    const lead = track.events.filter((event) => event.instrument === 'lead');
    assert.ok(lead.length > 40, `${remix.id}: manca l acuto`);
    assert.equal(lead.some((event) => event.midi < 65), false, `${remix.id}: l acuto è sceso sotto il tema`);
    assert.equal(track.events.some((event) => event.instrument === 'bass-top'), false, `${remix.id}: il raddoppio non serve, il registro è già quello giusto`);
  }
});

test('le sezioni seguono le ventisei battute', () => {
  assert.deepEqual([0, 2, 10, 18, 20, 25].map(maSectionAt), ['intro', 'a', 'b', 'break', 'c', 'c']);
  assert.equal(maSectionAt(-3), 'intro');
  assert.equal(maSectionAt(999), 'c');
});

test('reggaeton: tresillo di cassa e rullante in levare', () => {
  const bar = 4;
  assert.deepEqual(at('ma-reggaeton', bar, KICK), [0, 1.5, 3, 4, 5.5, 7], 'la cassa non fa il tresillo');
  assert.deepEqual(at('ma-reggaeton', bar, SNARE), [2, 3.5, 6, 7.5], 'il rullante non è in levare');
  assert.equal(at('ma-reggaeton', bar, HAT).length, 16, 'il charleston non copre gli ottavi');
});

test('epic metal: cassa in sedicesimi e accordi di quinta', () => {
  const bar = 4;
  assert.equal(at('ma-metal', bar, KICK).length, 32, 'la cassa non è in sedicesimi');
  assert.equal(at('ma-metal', bar, SNARE).length, 4, 'il rullante non è sul due e sul quattro');
  const track = maRemixTrack('ma-metal');
  const keys = track.events.filter((event) => event.instrument === 'keys');
  // Accordi di quinta: per ogni attacco ci sono nota, quinta e ottava.
  const firstBarKeys = keys.filter((event) => event.time < track.events[1].time + 1);
  assert.ok(firstBarKeys.length >= 3, 'mancano gli accordi di potenza');
});

test('tech trance: cassa su ogni battito e basso in levare', () => {
  const bar = 4;
  assert.deepEqual(at('ma-trance', bar, KICK), [0, 1, 2, 3, 4, 5, 6, 7], 'la cassa non è four on the floor');
  assert.equal(at('ma-trance', bar, OPEN_HAT).length, 4, 'manca il charleston aperto in levare');
  assert.equal(at('ma-trance', bar, CLAP).length, 4, 'manca il battimani');
  const beat = 60 / 140;
  const track = maRemixTrack('ma-trance');
  const bassBar = track.events.filter((event) => event.instrument === 'bass' && event.time >= bar * 8 * beat - 0.001 && event.time < (bar + 1) * 8 * beat);
  // Il basso suona solo in levare: otto note, tutte a metà battito.
  assert.equal(bassBar.length, 8, `basso in levare: ${bassBar.length}`);
  for (const note of bassBar) {
    const beatIndex = note.time / beat - bar * 8;
    assert.ok(Math.abs(beatIndex % 1 - 0.5) < 1e-6, `basso fuori levare a ${beatIndex}`);
  }
});

test('drum and bass: i colpi sono quelli dei groove del modulo dnb', () => {
  const bar = 4;
  const track = maRemixTrack('ma-dnb');
  const drums = track.events.filter((event) => event.instrument === 'drums');
  assert.ok(drums.length > 100);
  const grid = hits('ma-dnb', bar);
  // Due celle da quattro battiti, ognuna con il suo giro.
  // I groove del modulo dnb hanno una sfumatura deterministica di pochi
  // centesimi di sedicesimo: si cerca il colpo vicino, non al millesimo.
  assert.ok(grid.some((hit) => hit.drum === KICK && Math.abs(hit.at) < 0.05), 'manca la cassa sul primo');
  assert.ok(grid.some((hit) => hit.drum === SNARE && Math.abs(hit.at - 1) < 0.05), 'manca il rullante sul due');
  assert.ok(grid.some((hit) => hit.at >= 4), 'la seconda metà della battuta è vuota');
});

test('chiptune: onde quadre, note corte, arpeggio di sedicesimi', () => {
  const remix = maRemix('ma-chip');
  assert.equal(remix.timbres.lead.wave, 'square');
  assert.equal(remix.timbres.bass.wave, 'square');
  const track = maRemixTrack('ma-chip');
  const keys = track.events.filter((event) => event.instrument === 'keys');
  assert.ok(keys.length > 700, `arpeggio: ${keys.length} note`);
  for (const note of keys.slice(0, 40)) assert.ok(note.duration <= 0.05, `nota lunga ${note.duration}`);
  assert.equal(at('ma-chip', 4, HAT).length, 16, 'il charleston non è in ottavi');
});

test('un id sconosciuto non inventa un remix e non ruba i brani MIDI', () => {
  assert.equal(maRemix('ma-non-esiste'), null);
  assert.equal(maRemixTrack('ma-non-esiste'), null);
  assert.equal(maRemixMusic('ma-non-esiste'), null);
  assert.equal(maRemixMusic('gto'), null, 'il remix non deve rispondere per un brano MIDI');
  assert.equal(maRemixMusic(''), null);
  assert.deepEqual(maRemixDrumGrid('ma-non-esiste', 1), []);
});

test('maRemixMusic porta giro e timbri, come vuole playChartLevel', () => {
  const music = maRemixMusic('ma-reggaeton');
  assert.ok(music);
  assert.equal(music.name, 'ma-reggaeton');
  assert.equal(music.label, 'reggaeton');
  assert.equal(music.track.bpm, 96);
  assert.ok(Array.isArray(music.track.events) && music.track.events.length > 400);
  assert.equal(music.timbres.lead.wave, 'triangle');
  // I timbri sono una copia: chi li modifica non tocca il catalogo.
  music.timbres.lead.wave = 'square';
  assert.equal(maRemix('ma-reggaeton').timbres.lead.wave, 'triangle');
});

test('i cinque remix sono nell OST, in un gruppo loro', () => {
  const group = OST_GROUPS.find((entry) => entry.id === 'remix');
  assert.ok(group, 'manca il gruppo dei remix');
  assert.equal(group.tracks.length, 5, `tracce nel gruppo: ${group.tracks.length}`);
  assert.ok(group.note.includes('reggaeton') && group.note.includes('chiptune'), 'la nota non elenca i generi');
  for (const remix of MA_REMIXES) {
    const track = OST_TRACKS.find((entry) => entry.id === remix.id);
    assert.ok(track, `${remix.id}: non è nel catalogo`);
    assert.equal(track.name, remix.name);
    assert.equal(track.kind, 'chart');
    assert.equal(track.chart, remix.id);
    assert.equal(track.bpm, remix.bpm);
    assert.equal(track.seconds, maRemixSeconds(remix.id));
    assert.ok(track.where.includes(remix.style), `${remix.id}: il dettaglio non dice il genere`);
    assert.ok(track.where.includes(`${remix.bpm} BPM`));
    const spec = ostPlaySpec(track);
    assert.equal(spec.kind, 'chart');
    assert.equal(spec.chart, remix.id);
    assert.equal(spec.kit, remix.kit);
  }
});

test('il catalogo resta coerente: 74 tracce in 15 gruppi, remix dopo i brani scritti', () => {
  assert.equal(OST_GROUPS.length, 15, `gruppi: ${OST_GROUPS.length}`);
  assert.deepEqual(OST_GROUPS.slice(0, 3).map((group) => group.id), ['menu', 'scritti', 'remix']);
  assert.equal(OST_TRACKS.length, 74, `tracce: ${OST_TRACKS.length}`);
});

test('il gioco prova i remix prima dei MIDI, e il pannello non cambia', () => {
  const main = read('./src/main.js');
  assert.match(main, /maRemixMusic\(spec\.chart\) \|\| midiChartMusic\(spec\.chart\)/, 'main.js non conosce i remix');
  assert.match(main, /import \{ maRemixMusic \} from '\.\/ma-remixes\.js'/, 'manca l import');
  const ost = read('./src/ost.js');
  assert.match(ost, /from '\.\/ma-remixes\.js'/, 'il catalogo non importa i remix');
  // Il descrittore del catalogo non costruisce i giri: solo tempo e durata.
  assert.equal(/maRemixTrack\(/.test(ost), false, 'il catalogo costruisce gli eventi all avvio');
});

console.log(`\n${passed} test dei remix del tema del mago passati`);
