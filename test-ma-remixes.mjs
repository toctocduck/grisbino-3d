// I cinque remix del tema del mago: struttura, tempi e tratti di ogni genere.
//
// Qui non si ascolta niente: si controlla quello che una traccia deve avere per
// suonare davvero (eventi ordinati, note valide, durate positive, batteria del
// banco), che la durata torni col BPM, che due chiamate diano lo stesso giro e
// che ogni stile abbia il suo tratto riconoscibile. Se un remix ha la cassa
// dove non va, il test lo dice prima del browser.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import {
  MA_BARS, MA_BEATS_PER_BAR, MA_HALF, MA_REMIXES, MA_SOURCE_BPM, MA_TOTAL_BEATS, bounceOctave,
  castRiff, maBars, maRemix, maRemixDrumGrid, maRemixIds, maRemixMusic, maRemixSeconds,
  maRemixTrack, maSectionAt, resetMaRemixCache,
} from './src/ma-remixes.js';
import { AUDIBLE_FLOOR, DRUM_NOTES } from './src/midi-charts.js';
import { KITS } from './src/audio-kits.js';
import { OST_GROUPS, OST_TRACKS, ostPlaySpec } from './src/ost.js';

const read = (path) => readAll(new URL(path, import.meta.url));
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
  for (const wanted of ['reggaeton', 'power metal', 'tech trance']) {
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
      assert.ok(['bass', 'bass-top', 'keys', 'lead', 'drums'].includes(event.instrument), `${remix.id}: strumento ${event.instrument}`);
      instruments.add(event.instrument);
      assert.ok(Number.isInteger(event.midi) && event.midi >= 0 && event.midi <= 127, `${remix.id}: nota ${event.midi}`);
      assert.ok(event.time >= previous, `${remix.id}: eventi fuori ordine a ${event.time}`);
      previous = event.time;
      assert.ok(event.time >= 0 && event.time < track.duration, `${remix.id}: evento oltre la fine a ${event.time}`);
      assert.ok(event.duration > 0 && event.duration <= 12, `${remix.id}: durata ${event.duration}`);
      assert.ok(event.velocity >= 0.05 && event.velocity <= 1, `${remix.id}: velocità ${event.velocity}`);
    }
    for (const part of ['bass', 'bass-top', 'keys', 'lead', 'drums']) {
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

test('il materiale di partenza: 26 battute col riff baritono intero, gli accordi e la melodia', () => {
  const bars = maBars();
  assert.equal(bars.length, MA_BARS);
  for (const [index, bar] of bars.entries()) {
    // Il riff c'è tutto, nota per nota: è l'intro del brano normale, e senza
    // di lui il remix suona solo un giro di accordi.
    assert.ok(bar.riff.length >= 1, `battuta ${index}: riff vuoto`);
    let previous = -1;
    for (const note of bar.riff) {
      assert.ok(note.at >= previous, `battuta ${index}: riff fuori ordine`);
      previous = note.at;
      assert.ok(note.at >= 0 && note.at < MA_BEATS_PER_BAR, `battuta ${index}: riff a ${note.at} battiti`);
      assert.ok(note.duration > 0, `battuta ${index}: nota senza durata`);
      assert.ok(note.midi >= AUDIBLE_FLOOR, `battuta ${index}: riff ancora grave ${note.midi}`);
    }
    assert.equal(bar.root, Math.min(...bar.riff.map((note) => note.midi)), `battuta ${index}: la fondamentale non è la nota più grave del riff`);
    // Il sub è la nota scritta, quella che si sente solo con le casse vere.
    assert.ok(bar.sub >= 20 && bar.sub < AUDIBLE_FLOOR, `battuta ${index}: sub ${bar.sub}`);
    assert.ok(bar.chord.length >= 1 && bar.chord.length <= 4, `battuta ${index}: accordo di ${bar.chord.length} note`);
    for (const note of bar.chord) {
      assert.ok(note >= AUDIBLE_FLOOR, `battuta ${index}: accordo ancora grave ${note}`);
    }
    assert.equal(bar.chord.length, new Set(bar.chord).size, `battuta ${index}: accordo con doppioni`);
    let previousAt = -1;
    for (const note of bar.melody) {
      assert.ok(note.at >= previousAt, `battuta ${index}: melodia fuori ordine`);
      previousAt = note.at;
      assert.ok(note.duration > 0);
    }
  }
  // La melodia del mago entra a battuta 10: prima il brano è riff e batteria.
  assert.equal(bars.slice(0, 9).some((bar) => bar.melody.length), false, 'la melodia entra troppo presto');
  assert.ok(bars.slice(10).some((bar) => bar.melody.length), 'la melodia non entra mai');
});

test('castRiff sposta il ritmo e non le altezze: il disegno del riff resta', () => {
  const riff = [{ at: 0, midi: 52 }, { at: 1, midi: 59 }, { at: 2, midi: 55 }];
  const line = castRiff(riff, [0, 0.5, 1, 1.25, 2, 3.75]);
  assert.deepEqual(line.map((note) => note.midi), [52, 52, 59, 59, 55, 55], 'il riff non è steso sulle nuove cadenze');
  assert.deepEqual(line.map((note) => note.at), [0, 0.5, 1, 1.25, 2, 3.75], 'le cadenze non sono quelle chieste');
  assert.deepEqual(castRiff([], [0, 1]), []);
  assert.deepEqual(castRiff(riff, []), []);
  // Un colpo prima della prima nota prende la nota di testa, non un buco.
  assert.deepEqual(castRiff(riff, [-1]).map((note) => note.midi), [52]);
});

test('due voci di basso: il sub tiene la nota scritta, il top suona il registro udibile', () => {
  const bars = maBars();
  for (const remix of MA_REMIXES) {
    const track = maRemixTrack(remix.id);
    const sub = track.events.filter((event) => event.instrument === 'bass');
    const top = track.events.filter((event) => event.instrument === 'bass-top');
    assert.ok(sub.length >= 26, `${remix.id}: solo ${sub.length} note di sub`);
    assert.ok(top.length >= 100, `${remix.id}: solo ${top.length} note di chitarra`);
    // Il sub resta la nota scritta del tema (E1-A1): si sente con le casse vere.
    for (const event of sub) assert.ok(event.midi < AUDIBLE_FLOOR, `${remix.id}: sub a ${event.midi}`);
    for (const event of top) assert.ok(event.midi >= AUDIBLE_FLOOR - 12, `${remix.id}: chitarra a ${event.midi}`);
    // Ogni battuta ha almeno un colpo di chitarra: il riff non sparisce mai.
    const beat = 60 / remix.bpm;
    for (let bar = 0; bar < MA_BARS; bar += 1) {
      const from = bar * MA_BEATS_PER_BAR * beat - 1e-6;
      const to = (bar + 1) * MA_BEATS_PER_BAR * beat + 1e-6;
      const inBar = top.filter((event) => event.time >= from && event.time < to);
      assert.ok(inBar.length >= 1, `${remix.id}: battuta ${bar} senza chitarra`);
    }
    const lead = track.events.filter((event) => event.instrument === 'lead');
    assert.ok(lead.length > 40, `${remix.id}: manca l acuto`);
    assert.equal(lead.some((event) => event.midi < 53), false, `${remix.id}: l acuto è sceso sotto il tema`);
  }
  // Le altezze della chitarra sono quelle del riff: stesso insieme, altra griglia.
  const metal = maRemixTrack('ma-metal').events.filter((event) => event.instrument === 'bass-top');
  const riffNotes = new Set(bars.flatMap((bar) => bar.riff.map((note) => note.midi)));
  for (const event of metal) {
    // Il gallop può salire di ottava sulle ripetizioni e raddoppiare alla quinta:
    // il riff resta quello, cambia il registro.
    const pitch = [0, 12, 7, 19].map((shift) => event.midi - shift).find((midi) => riffNotes.has(midi));
    assert.ok(pitch !== undefined, `ma-metal: ${event.midi} non viene dal riff`);
  }
});

test('la ripetizione del pedale alterna l ottava, non l altezza', () => {
  // Nella sezione b la chitarra tiene due note per battuta: senza il rimbalzo
  // una griglia di sedicesimi diventa un tremolo sulla stessa nota.
  const line = [{ at: 0, midi: 52 }, { at: 0.25, midi: 52 }, { at: 0.5, midi: 52 }, { at: 0.75, midi: 52 }, { at: 1, midi: 55 }];
  const bounced = bounceOctave(line);
  assert.deepEqual(bounced.map((note) => note.midi), [52, 52, 64, 64, 55], 'il rimbalzo non alterna a due a due');
  for (const [index, note] of bounced.entries()) {
    assert.equal(note.at, line[index].at, 'il rimbalzo ha spostato il tempo');
    assert.equal(note.midi % 12, line[index].midi % 12, 'il rimbalzo ha cambiato l altezza');
  }
});

test('le sezioni seguono le ventisei battute', () => {
  assert.deepEqual([0, 2, 10, 18, 20, 25].map(maSectionAt), ['intro', 'a', 'b', 'break', 'c', 'c']);
  assert.equal(maSectionAt(-3), 'intro');
  assert.equal(maSectionAt(999), 'c');
});

test('reggaeton: dembow tre-tre-due, cassa sul primo e sul terzo, rim sul bordo', () => {
  const bar = 4;
  assert.deepEqual(at('ma-reggaeton', bar, KICK), [0, 2, 4, 6], 'la cassa non è sul primo e sul terzo');
  // Il dembow: passi 3, 6, 11, 14 in sedicesimi, cioè 3 + 3 + 2.
  assert.deepEqual(at('ma-reggaeton', bar, SNARE), [0.75, 1.5, 2.75, 3.5, 4.75, 5.5, 6.75, 7.5], 'il rim non fa il dembow');
  assert.equal(at('ma-reggaeton', bar, CLAP).length, 4, 'il clap non raddoppia il dembow');
  assert.equal(at('ma-reggaeton', bar, HAT).length, 32, 'il charleston non è in sedicesimi');
  // Il riff suona corto sulle risposte del dembow, e il sub sul primo colpo.
  const track = maRemixTrack('ma-reggaeton');
  const beat = 60 / 96;
  const inBar = (instrument) => track.events.filter((event) => event.instrument === instrument
    && event.time >= bar * MA_BEATS_PER_BAR * beat - 1e-6 && event.time < (bar + 1) * MA_BEATS_PER_BAR * beat - 1e-4);
  const guitar = inBar('bass-top');
  assert.equal(guitar.length, 8, `frasi di chitarra: ${guitar.length}`);
  for (const note of guitar) {
    const beats = note.time / beat - bar * MA_BEATS_PER_BAR;
    assert.ok([0, 1.5, 2.75, 3.5, 4, 5.5, 6.75, 7.5].some((at) => Math.abs(at - beats) < 1e-3), `chitarra a ${beats}`);
  }
  assert.equal(inBar('bass').length, 2, 'il sub non sta sulle due teste');
  assert.ok(KITS[maRemix('ma-reggaeton').kit].snare.tone > 260, 'il rim deve essere secco e alto, non un rullante da band');
});

test('power metal: gallop di chitarra, doppia cassa in ottavi, niente melodia in intro', () => {
  const bar = 4;
  // Power metal, non una corsa: il gallop sono tre note per movimento, non
  // sedici per battito, e la cassa raddoppia solo sui tempi pari.
  assert.equal(at('ma-metal', bar, KICK).length, 16, 'la cassa non è in ottavi col gallop');
  assert.equal(at('ma-metal', bar, SNARE).length, 4, 'il rullante non è sul due e sul quattro');
  const track = maRemixTrack('ma-metal');
  const beat = 60 / maRemix('ma-metal').bpm;
  const inBar = (instrument) => track.events.filter((event) => event.instrument === instrument
    && event.time >= bar * MA_BEATS_PER_BAR * beat - 1e-6 && event.time < (bar + 1) * MA_BEATS_PER_BAR * beat - 1e-4);
  // Dodici note di gallop per metà battuta (ottavo più due sedicesimi su ogni
  // movimento), più la quinta sui quattro movimenti: trentadue note per battuta.
  assert.equal(inBar('bass-top').length, 32, `chitarra: ${inBar('bass-top').length}`);
  for (const note of inBar('bass-top')) {
    assert.ok(note.duration <= 0.08, `nota non stoppata: ${note.duration} s`);
  }
  // Il gallop è riconoscibile: tre note per movimento, a mezzo e tre quarti.
  const guitar = inBar('bass-top').map((note) => Number(((note.time / beat) % 4).toFixed(4)));
  assert.ok(guitar.includes(0.5) && guitar.includes(0.75), `gallop incompleto: ${guitar.join(',')}`);
  // La melodia non canta sopra l'intro: entra con la sezione b, e all'ottava sotto.
  const intro = track.events.filter((event) => event.instrument === 'lead' && event.time < 2 * MA_BEATS_PER_BAR * beat);
  assert.equal(intro.length, 0, 'la melodia entra nell intro');
  const lead = track.events.filter((event) => event.instrument === 'lead');
  const low = lead.filter((event) => event.midi < 65);
  assert.ok(low.length > 0, 'manca il raddoppio all ottava sotto');
  for (const note of low) assert.ok(note.velocity <= 0.5, 'il raddoppio basso deve stare sotto la melodia');
  assert.ok(maRemix('ma-metal').timbres.top.drive > 0.4, 'la chitarra del metallo deve essere satura');
});

test('tech trance: cassa su ogni quarto e 303 in tre contro quattro', () => {
  const bar = 4;
  assert.deepEqual(at('ma-trance', bar, KICK), [0, 1, 2, 3, 4, 5, 6, 7], 'la cassa non è four on the floor');
  assert.equal(at('ma-trance', bar, OPEN_HAT).length, 8, 'manca il charleston aperto in levare');
  assert.equal(at('ma-trance', bar, CLAP).length, 4, 'manca il battimani');
  const beat = 60 / maRemix('ma-trance').bpm;
  const track = maRemixTrack('ma-trance');
  const inBar = (instrument) => track.events.filter((event) => event.instrument === instrument
    && event.time >= bar * MA_BEATS_PER_BAR * beat - 1e-6 && event.time < (bar + 1) * MA_BEATS_PER_BAR * beat - 1e-4);
  const acid = inBar('bass-top');
  // Sedicesimi: trentadue note per battuta da otto battiti, una ogni quarto di
  // battito. Prima erano sei note per battuta, cioè più lente degli ottavi.
  assert.equal(acid.length, 32, `303: ${acid.length} note`);
  const beatsOf = acid.map((note) => Number((note.time / beat - bar * MA_BEATS_PER_BAR).toFixed(4)));
  for (const beats of beatsOf) {
    assert.ok(Math.abs(beats * 4 - Math.round(beats * 4)) < 2e-3, `303 fuori griglia a ${beats}`);
  }
  for (let index = 1; index < beatsOf.length; index += 1) {
    assert.ok(Math.abs(beatsOf[index] - beatsOf[index - 1] - 0.25) < 2e-3, 'il 303 non è continuo');
  }
  // Il tre contro quattro sta negli accenti: ogni terzo sedicesimo, quindi
  // anche fuori dai quarti della cassa.
  const accents = acid.filter((_, index) => index % 3 === 0);
  assert.ok(accents.length >= 10, `accenti: ${accents.length}`);
  assert.ok(accents.some((note) => Math.abs((note.time / beat - bar * MA_BEATS_PER_BAR) % 1) > 0.2), 'gli accenti cadono tutti sul quarto');
  // Il sub tiene le due teste, e la risonanza del 303 è alta: è quello il suono.
  assert.equal(inBar('bass').length, 2, 'il sub non sta sulle teste');
  assert.ok(maRemix('ma-trance').timbres.top.q >= 10, 'il 303 senza risonanza è un basso qualunque');
  assert.ok(maRemix('ma-trance').timbres.top.drive > 0, 'manca la saturazione del 303');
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
  // Il tappeto di sedicesimi: senza, il due passi zoppica. Sedici colpi per
  // mezza battuta, più l'aperto in levare.
  assert.equal(at('ma-dnb', bar, HAT).length, 32, `tappeto di charleston: ${at('ma-dnb', bar, HAT).length}`);
  assert.equal(at('ma-dnb', bar, OPEN_HAT).length, 2, 'manca l aperto in levare');
  // Il basso riempie anche il battito 2, che la cassa lascia vuoto.
  const bassTop = track.events.filter((event) => event.instrument === 'bass-top');
  assert.ok(bassTop.length > 150, `galoppo di basso: ${bassTop.length}`);
});

test('chiptune: onde quadre, note corte, arpeggio di sedicesimi', () => {
  const remix = maRemix('ma-chip');
  assert.equal(remix.timbres.lead.wave, 'square');
  assert.equal(remix.timbres.bass.wave, 'square');
  const track = maRemixTrack('ma-chip');
  const keys = track.events.filter((event) => event.instrument === 'keys');
  assert.ok(keys.length > 400, `arpeggio: ${keys.length} note`);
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
  assert.equal(music.timbres.top.wave, 'square', 'manca la voce della chitarra');
  // I timbri sono una copia: chi li modifica non tocca il catalogo.
  music.timbres.lead.wave = 'square';
  music.timbres.top.wave = 'sawtooth';
  assert.equal(maRemix('ma-reggaeton').timbres.lead.wave, 'triangle');
  assert.equal(maRemix('ma-reggaeton').timbres.top.wave, 'square');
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

test('il catalogo resta coerente: 90 tracce in 16 gruppi, remix dopo i brani scritti', () => {
  assert.equal(OST_GROUPS.length, 16, `gruppi: ${OST_GROUPS.length}`);
  assert.deepEqual(OST_GROUPS.slice(0, 3).map((group) => group.id), ['menu', 'scritti', 'remix']);
  // Ottanta più i cinque brani modali e le cinque griglie ritirate
  // dell'archivio: gli uni nel gruppo dei modi, le altre in fondo a legacy.
  assert.equal(OST_TRACKS.length, 90, `tracce: ${OST_TRACKS.length}`);
});

test('il gioco prova i remix prima dei MIDI, e il pannello non cambia', () => {
  const main = read('./src/main.js');
  assert.match(main, /maRemixMusic\(spec\.chart\) \|\| marteMusic\(spec\.chart\) \|\| epicMusic\(spec\.chart\) \|\| noirMusic\(spec\.chart\) \|\| modalMusic\(spec\.chart\) \|\| midiChartMusic\(spec\.chart\)/, 'main.js non conosce i remix');
  assert.ok(importsFrom(main, 'maRemixMusic', './ma-remixes.js'), 'manca l import');
  const ost = read('./src/ost.js');
  assert.match(ost, /from '\.\/ma-remixes\.js'/, 'il catalogo non importa i remix');
  // Il descrittore del catalogo non costruisce i giri: solo tempo e durata.
  assert.equal(/maRemixTrack\(/.test(ost), false, 'il catalogo costruisce gli eventi all avvio');
});

console.log(`\n${passed} test dei remix del tema del mago passati`);
