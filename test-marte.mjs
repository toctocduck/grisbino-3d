// «Rosso Marte»: il tema di Grisbino in thrash metal.
//
// Qui non si ascolta niente: si controlla quello che una traccia deve avere per
// suonare davvero (eventi ordinati, note valide, durate positive, tamburi del
// banco), che la durata torni col BPM, che due chiamate diano lo stesso giro e
// che i tratti del genere ci siano: sedicesimi stoppati di chitarra, cassa sul
// primo e sul terzo, rullante su due e quattro, doppia cassa nei passaggi,
// accordi lunghi nello stacco e melodia raddoppiata nella ripresa.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import {
  MARTE_BARS, MARTE_BEATS_PER_BAR, MARTE_FACTS, MARTE_HALF, MARTE_PASSES, MARTE_SOURCE_BARS,
  MARTE_TOTAL_BEATS, ROSSO_MARTE, marteBars, marteDrumGrid, marteMusic, martePassAt,
  marteSectionAt, marteSeconds, marteTrack, resetMarteCache,
} from './src/marte-remix.js';
import { DRUM_NOTES } from './src/midi-charts.js';
import { DRUM_MAP } from './src/audio-samples.js';
import { KITS, REMIX_KITS } from './src/audio-kits.js';
import { OST_GROUPS, OST_TRACKS, ostPlaySpec, ostTrack } from './src/ost.js';
import { LEVELS, LEVEL_BLOCKS } from './src/levels.js';

const read = (path) => readAll(new URL(path, import.meta.url));
const KICK = 36;
const SNARE = 38;
const GHOST = 40;
const HAT = 42;
const RIDE = 51;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const hits = (bar) => marteDrumGrid(bar);
const cells = (bar, drum) => hits(bar).filter((hit) => hit.drum === drum).map((hit) => hit.at);
const BEAT = 60 / ROSSO_MARTE.bpm;
const timeOf = (bar, at) => Number(((bar * MARTE_BEATS_PER_BAR + at) * BEAT).toFixed(6));
// La trascrizione arriva da un MIDI a 90 BPM: le posizioni hanno frazioni di
// millisecondo. Il confronto tollera due millisecondi, meno di un sedicesimo.
const near = (a, b) => Math.abs(a - b) < 2e-3;
const eventsAt = (instrument, bar, at) => marteTrack().events
  .filter((event) => event.instrument === instrument && near(event.time, timeOf(bar, at)));

test('il brano è il tema di Grisbino, non quello del mago', () => {
  assert.equal(ROSSO_MARTE.id, 'gt-marte');
  assert.equal(ROSSO_MARTE.chart, 'gt', 'la sorgente è lo slug gt');
  assert.equal(ROSSO_MARTE.style, 'thrash metal');
  assert.ok(ROSSO_MARTE.name.includes("Grisbino's Theme"), ROSSO_MARTE.name);
  assert.ok(ROSSO_MARTE.bpm >= 160 && ROSSO_MARTE.bpm <= 200, `${ROSSO_MARTE.bpm} BPM fuori dal thrash`);
  assert.equal(KITS[ROSSO_MARTE.kit].id, 'thrash');
  assert.ok(ROSSO_MARTE.note.length > 40, 'manca la descrizione della riga');
  assert.ok(ROSSO_MARTE.timbres.top.drive > 0.5, 'la chitarra deve saturare');
});

test('due passate della forma: 34 battute da 8 battiti, 272 in tutto', () => {
  assert.equal(MARTE_SOURCE_BARS, 17);
  assert.equal(MARTE_PASSES, 2);
  assert.equal(MARTE_BEATS_PER_BAR, 8);
  assert.equal(MARTE_HALF, 4);
  assert.equal(MARTE_BARS, 34);
  assert.equal(MARTE_TOTAL_BEATS, 272);
  const expected = (MARTE_TOTAL_BEATS * 60) / ROSSO_MARTE.bpm;
  assert.ok(Math.abs(marteSeconds() - expected) < 0.002, `${marteSeconds()} contro ${expected}`);
  // Una passata sola sarebbe un estratto: sotto il minuto nessuna traccia
  // dell'OST regge il confronto.
  assert.ok(marteSeconds() > 60, `${marteSeconds()} s sono pochi`);
  assert.deepEqual(MARTE_FACTS, {
    bpm: ROSSO_MARTE.bpm, bars: 34, beatsPerBar: 8, seconds: marteSeconds(),
  });
});

test('la forma si ripete identica: intro, giro, seconda parte, coda, stacco, uscita', () => {
  const expected = ['intro', 'intro', 'a', 'a', 'a', 'a', 'b', 'b', 'b', 'b', 'c', 'c',
    'break', 'break', 'break', 'outro', 'outro'];
  for (let bar = 0; bar < MARTE_SOURCE_BARS; bar += 1) {
    assert.equal(marteSectionAt(bar), expected[bar], `battuta ${bar}`);
    assert.equal(marteSectionAt(bar + MARTE_SOURCE_BARS), expected[bar], `battuta ${bar + MARTE_SOURCE_BARS}`);
  }
  assert.equal(marteSectionAt(MARTE_BARS - 1), 'outro');
  assert.equal(martePassAt(0), 0);
  assert.equal(martePassAt(MARTE_SOURCE_BARS - 1), 0);
  assert.equal(martePassAt(MARTE_SOURCE_BARS), 1);
  assert.equal(martePassAt(MARTE_BARS - 1), 1);
});

test('il materiale è quello scritto: riff, accordi e melodia per battuta', () => {
  const bars = marteBars();
  assert.equal(bars.length, MARTE_SOURCE_BARS);
  // Le due battute di apertura sono di tastiere: il riff entra alla terza.
  assert.equal(bars[0].riff.length, 0);
  assert.equal(bars[1].riff.length, 0);
  assert.ok(bars[0].keys.length >= 8, `tastiere dell intro: ${bars[0].keys.length}`);
  assert.equal(bars[2].riff.length, 12, `riff della battuta 2: ${bars[2].riff.length}`);
  assert.equal(bars[2].melody.length, 11, `melodia della battuta 2: ${bars[2].melody.length}`);
  // Lo stacco è strumentale, e l'uscita porta la melodia acuta.
  for (const bar of [12, 13, 14]) {
    assert.equal(bars[bar].melody.length, 0, `battuta ${bar}: non deve cantare`);
    assert.ok(bars[bar].riff.length > 0, `battuta ${bar}: manca il riff`);
  }
  assert.ok(bars[16].melody.length >= 20, `uscita: ${bars[16].melody.length} note`);
  for (const slot of bars) {
    assert.ok(slot.chord.length >= 2, 'accordo vuoto');
    assert.ok(slot.chord.length <= 4, `accordo troppo largo: ${slot.chord.length}`);
    for (const note of slot.riff) {
      assert.ok(note.at >= 0 && note.at < MARTE_BEATS_PER_BAR, `posizione fuori battuta: ${note.at}`);
      assert.ok(note.midi >= 36 && note.midi <= 60, `altezza inattesa nel riff: ${note.midi}`);
    }
  }
});

test('il giro è ordinato, nei limiti e più lungo di duemila eventi', () => {
  const track = marteTrack();
  assert.equal(track.bpm, ROSSO_MARTE.bpm);
  assert.equal(track.duration, marteSeconds());
  assert.ok(track.events.length > 2000, `eventi: ${track.events.length}`);
  for (let i = 0; i < track.events.length; i += 1) {
    const event = track.events[i];
    assert.ok(Number.isInteger(event.midi) && event.midi >= 0 && event.midi <= 127, `midi ${event.midi}`);
    assert.ok(event.time >= 0 && event.time < track.duration, `tempo ${event.time}`);
    assert.ok(event.duration > 0, `durata ${event.duration}`);
    assert.ok(event.velocity > 0 && event.velocity <= 1, `velocity ${event.velocity}`);
    if (i > 0) assert.ok(track.events[i - 1].time <= event.time, `disordine al tempo ${event.time}`);
  }
  const instruments = new Set(track.events.map((event) => event.instrument));
  assert.deepEqual([...instruments].sort(), ['bass', 'bass-top', 'drums', 'keys', 'lead']);
});

test('nella prima passata l intro è sola: charleston e un piatto, niente cassa', () => {
  const first = hits(0);
  assert.ok(first.length > 0, 'l intro non suona');
  for (const hit of first) {
    assert.ok([HAT, RIDE].includes(hit.drum), `tamburo inatteso nell intro: ${hit.drum}`);
  }
  assert.equal(cells(0, KICK).length, 0, 'la cassa non deve entrare prima del riff');
  assert.equal(cells(0, SNARE).length, 0, 'il rullante non deve entrare prima del riff');
  assert.deepEqual(cells(0, HAT), [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5]);
});

test('la seconda passata entra col riff: cassa e rullante ci sono già', () => {
  assert.ok(cells(MARTE_SOURCE_BARS, KICK).includes(0), 'manca la cassa');
  assert.ok(cells(MARTE_SOURCE_BARS, SNARE).includes(1), 'manca il rullante');
  assert.ok(cells(MARTE_SOURCE_BARS, SNARE).includes(3), 'manca il rullante sul quattro');
  assert.equal(cells(MARTE_SOURCE_BARS, SNARE).includes(2), false, 'il rullante non sta sul tre');
});

test('giro thrash: cassa sul primo e sul terzo, rullante su due e quattro', () => {
  const bar = 2;
  assert.deepEqual(cells(bar, KICK).filter((at) => at === 0 || at === 2 || at === 4 || at === 6), [0, 2, 4, 6]);
  assert.deepEqual(cells(bar, SNARE), [1, 3, 5, 7]);
  // Il gallop di cassa chiude le due misure.
  assert.ok(cells(bar, KICK).includes(3.5));
  assert.ok(cells(bar, KICK).includes(7.75));
  // Nel giro tiene il charleston, non il ride.
  assert.ok(cells(bar, HAT).length >= 16, `charleston: ${cells(bar, HAT).length}`);
  // Il piatto segna solo l'inizio della frase, non ogni battuta.
  assert.deepEqual(cells(bar, RIDE), [0], 'nel giro il ride deve segnare solo l attacco');
});

test('i passaggi raddoppiano la cassa in sedicesimi e passano al ride', () => {
  const bar = 6;
  const kicks = cells(bar, KICK);
  for (const at of [0.25, 0.5, 0.75, 2.25, 2.5, 2.75, 3.25, 3.5, 3.75]) {
    assert.ok(kicks.some((hit) => near(hit, at)), `manca il sedicesimo ${at}`);
    assert.ok(kicks.some((hit) => near(hit, at + 4)), `manca il sedicesimo ${at} nella seconda metà`);
  }
  assert.deepEqual(cells(bar, SNARE), [1, 3, 5, 7]);
  assert.ok(cells(bar, RIDE).length >= 16, `ride: ${cells(bar, RIDE).length}`);
  assert.equal(cells(bar, HAT).length, 0, 'nei passaggi il charleston lascia il posto al ride');
});

test('lo stacco va in half time e la chitarra tiene accordi lunghi', () => {
  const bar = 12;
  assert.ok(cells(bar, KICK).includes(0));
  assert.ok(cells(bar, SNARE).includes(2));
  assert.ok(cells(bar, GHOST).includes(2.75), 'manca il colpo fantasma che raddoppia il rullante');
  const chord = eventsAt('bass-top', bar, 0);
  assert.ok(chord.length >= 1, 'manca l accordo dello stacco');
  const low = chord.find((event) => event.velocity >= 0.85);
  assert.ok(low && low.duration > 1, `accordo corto: ${low && low.duration}`);
  // Nello stacco il sedicesimo continuo si ferma: una nota per mezza battuta.
  const sixteenths = eventsAt('bass-top', bar, 0.25);
  assert.equal(sixteenths.length, 0, 'la chitarra non deve martellare nello stacco');
});

test('l ultima battuta chiude: cassa, piatto e coda lunga', () => {
  const bar = MARTE_BARS - 1;
  const last = hits(bar);
  assert.deepEqual(last.map((hit) => hit.drum), [KICK, RIDE]);
  assert.deepEqual(last.map((hit) => hit.at), [0, 0]);
  const chord = eventsAt('bass-top', bar, 0);
  assert.ok(chord.length >= 1 && chord[0].duration > 1.5, 'la coda della chitarra è troppo corta');
  assert.ok(eventsAt('lead', bar, 6).length > 0, 'l uscita deve cantare anche sull ultima battuta');
});

test('la chitarra suona il riff all ottava sopra con la quinta sui quarti', () => {
  // Battuta 2: il riff scritto parte da 45, la chitarra da 57.
  assert.ok(eventsAt('bass-top', 2, 0.25).some((event) => event.midi === 57), 'manca il riff all ottava');
  const quarter = eventsAt('bass-top', 2, 1);
  assert.ok(quarter.some((event) => event.midi === 57), 'manca la fondamentale sul quarto');
  assert.ok(quarter.some((event) => event.midi === 64), 'manca la quinta sul quarto');
  // I sedicesimi sono stoppati: nessuna coda da pad.
  for (const event of quarter) assert.ok(event.duration < 0.1, `nota troppo lunga: ${event.duration}`);
  // Il basso suona la nota scritta, non quella trasportata.
  const bass = eventsAt('bass', 2, 0);
  assert.ok(bass.some((event) => event.midi === 38), 'il basso deve stare in 38');
});

test('la melodia è quella del tema, e nella ripresa raddoppia all ottava sotto', () => {
  const first = eventsAt('lead', 2, 0.5);
  assert.ok(first.some((event) => event.midi === 64), 'manca la prima nota della melodia');
  assert.equal(first.some((event) => event.midi === 52), false, 'nella prima passata non c è il raddoppio');
  const second = eventsAt('lead', 2 + MARTE_SOURCE_BARS, 0.5);
  assert.ok(second.some((event) => event.midi === 64), 'la melodia deve restare quella');
  assert.ok(second.some((event) => event.midi === 52), 'manca il raddoppio all ottava sotto');
  for (const bar of [12, 13, 14]) {
    const singing = marteTrack().events.filter((event) => event.instrument === 'lead'
      && event.time >= timeOf(bar, 0) && event.time < timeOf(bar, MARTE_BEATS_PER_BAR));
    assert.equal(singing.length, 0, `battuta ${bar}: lo stacco è strumentale`);
  }
});

test('le tastiere fanno stacco sul due e sul quattro, a ottava e quinta', () => {
  for (const at of [1, 3, 5, 7]) {
    const stab = eventsAt('keys', 2, at);
    assert.equal(stab.length, 2, `stacco a ${at}: ${stab.length} note`);
    assert.deepEqual(stab.map((event) => event.midi).sort((a, b) => a - b), [55, 62]);
  }
  // Nell intro le tastiere suonano come sono scritte, senza trasporto.
  const intro = eventsAt('keys', 0, 0);
  assert.ok(intro.some((event) => event.midi === 45), 'intro: manca il SOL3 scritto');
});

test('due chiamate danno lo stesso giro, e la cache non lo cambia', () => {
  const first = marteTrack();
  const second = marteTrack();
  assert.equal(first, second, 'la cache deve restituire lo stesso oggetto');
  resetMarteCache();
  const third = marteTrack();
  assert.notEqual(first, third, 'dopo il reset si ricostruisce');
  assert.equal(JSON.stringify(first.events), JSON.stringify(third.events), 'il giro non è deterministico');
});

test('marteMusic risponde solo al suo id e porta giro e timbri', () => {
  const music = marteMusic(ROSSO_MARTE.id);
  assert.ok(music);
  assert.equal(music.label, 'thrash metal');
  assert.equal(music.track.bpm, ROSSO_MARTE.bpm);
  assert.ok(music.track.events.length > 2000);
  assert.equal(music.timbres.top.wave, 'sawtooth');
  assert.equal(marteMusic('ma-metal'), null);
  assert.equal(marteMusic('gt'), null);
  assert.equal(marteMusic(''), null);
  // I timbri sono copie: il motore può ritoccarli senza toccare il catalogo.
  music.timbres.top.drive = 0;
  assert.ok(marteMusic(ROSSO_MARTE.id).timbres.top.drive > 0.5);
});

test('«Rosso Marte» è una tappa vera, con il suo brano e il suo banco', () => {
  const level = LEVELS.find((entry) => entry.name === 'Rosso Marte');
  assert.ok(level, 'manca la tappa Rosso Marte');
  assert.equal(level.music.chart, 'gt-marte');
  assert.equal(level.music.kit, 'thrash');
  // Il blocco resta per la musica di riserva, se Tone non si carica.
  assert.equal(level.music.bpm, ROSSO_MARTE.bpm);
  assert.ok(Number.isInteger(level.music.pat));
  const block = LEVEL_BLOCKS.find((entry) => entry.id === 'finale');
  assert.ok(block.levels.some((entry) => entry.id === level.id), 'la tappa non sta nel suo blocco');
});

test('la riga dell OST dichiara BPM, battute e durata del thrash', () => {
  const track = OST_TRACKS.find((entry) => entry.chart === ROSSO_MARTE.id);
  assert.ok(track, 'manca la riga nell OST');
  assert.equal(track.kind, 'chart');
  assert.equal(track.bpm, ROSSO_MARTE.bpm);
  assert.equal(track.seconds, marteSeconds());
  assert.equal(track.kit, 'thrash');
  assert.ok(track.where.includes("Grisbino's Theme"), track.where);
  assert.ok(track.where.includes('thrash metal'), track.where);
  assert.ok(track.where.includes('34 battute'), track.where);
  assert.ok(track.where.includes('184 BPM'), track.where);
  assert.ok(track.where.includes(`${marteSeconds().toFixed(1).replace('.', ',')} s`), track.where);
  const spec = ostPlaySpec(ostTrack(track.id));
  assert.deepEqual(spec, { kind: 'chart', chart: 'gt-marte', variant: 0, kit: 'thrash', id: track.id });
  // La riga sta nella zona di Marte, non in un gruppo nuovo.
  const group = OST_GROUPS.find((entry) => entry.id === track.group);
  assert.equal(group.id, 'zona-10');
  assert.ok(group.label.includes('Marte'), group.label);
});

test('il banco thrash esiste, è dei remix e non è quello del power metal', () => {
  assert.ok(REMIX_KITS.includes('thrash'), 'manca il banco dei remix');
  assert.deepEqual(KITS.thrash, KITS.thrash);
  assert.notEqual(KITS.thrash.snare.tone, KITS.metal.snare.tone, 'rullante identico al power metal');
  assert.ok(KITS.thrash.top.drive > KITS.metal.top.drive, 'la chitarra del thrash deve saturare di più');
  assert.ok(KITS.thrash.kick.decay < KITS.metal.kick.decay, 'cassa più secca del power metal');
  for (const hit of marteTrack().events.filter((event) => event.instrument === 'drums')) {
    assert.ok(DRUM_NOTES.includes(hit.midi), `tamburo fuori mappa: ${hit.midi}`);
  }
  assert.equal(DRUM_MAP.kick, KICK);
});

test('il gioco suona il brano: main.js e la pagina da telefono lo conoscono', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'marteMusic', './marte-remix.js'), 'manca l import in main.js');
  assert.match(main, /marteMusic\(track\.chart\)/, 'il livello non conosce il brano');
  assert.match(main, /maRemixMusic\(spec\.chart\) \|\| marteMusic\(spec\.chart\)/, 'l OST non conosce il brano');
  const mobile = read('./src/mobile.js');
  assert.match(mobile, /marteMusic\(spec\.chart\)/, 'la pagina da telefono non conosce il brano');
});

console.log(`\n${passed} test di Rosso Marte passati`);
