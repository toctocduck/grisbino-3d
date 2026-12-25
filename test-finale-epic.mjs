// «La gara di bob»: il tema di Grisbino in versione epica da battaglia finale.
//
// Qui non si ascolta niente: si controlla quello che una traccia deve avere per
// suonare davvero (eventi ordinati, note valide, durate positive, tamburi del
// banco), che la durata torni col BPM, che due chiamate diano lo stesso giro e
// che i tratti dell'assedio ci siano: quattro battute di timpani e coro prima
// del tema, il riff suonato largo con la quinta sugli appoggi, rullante in
// levare, due casse in ottavi nei passaggi, accordi lunghi nello stacco, la
// coda che chiude sull'accordo di casa e una battuta finale che lascia suonare.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import {
  EPIC_BARS, EPIC_BATTLE, EPIC_BEATS_PER_BAR, EPIC_FACTS, EPIC_LEAD_BARS,
  EPIC_SOURCE_BARS, EPIC_TOTAL_BEATS, epicDrumGrid, epicMusic, epicSeconds,
  epicSectionAt, epicSourceBar, epicTrack, resetEpicCache,
} from './src/finale-epic.js';
import { MARTE_SOURCE_BARS, marteBars } from './src/marte-remix.js';
import { KITS, KIT_LIST, REMIX_KITS } from './src/audio-kits.js';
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

const hits = (bar) => epicDrumGrid(bar);
const cells = (bar, drum) => hits(bar).filter((hit) => hit.drum === drum).map((hit) => hit.at);
const BEAT = 60 / EPIC_BATTLE.bpm;
const timeOf = (bar, at) => Number(((bar * EPIC_BEATS_PER_BAR + at) * BEAT).toFixed(6));
// Il materiale arriva dalla trascrizione a 90 BPM: le posizioni hanno frazioni
// di millisecondo. Il confronto tollera due millisecondi, meno di un sedicesimo.
const near = (a, b) => Math.abs(a - b) < 2e-3;
const eventsAt = (instrument, bar, at) => epicTrack().events
  .filter((event) => event.instrument === instrument && near(event.time, timeOf(bar, at)));
const range = (bar, bars) => [timeOf(bar, 0), timeOf(bar + bars, 0)];

test('il brano è il tema di Grisbino in assedio, non un remix del mago', () => {
  assert.equal(EPIC_BATTLE.id, 'gt-epico');
  assert.equal(EPIC_BATTLE.chart, 'gt', 'la sorgente è lo slug gt');
  assert.equal(EPIC_BATTLE.style, 'epico da battaglia');
  assert.ok(EPIC_BATTLE.name.includes("Grisbino's Theme"), EPIC_BATTLE.name);
  assert.ok(EPIC_BATTLE.bpm >= 80 && EPIC_BATTLE.bpm <= 110, `${EPIC_BATTLE.bpm} BPM non è una marcia`);
  assert.equal(KITS[EPIC_BATTLE.kit].id, 'battaglia');
  assert.ok(EPIC_BATTLE.note.length > 40, 'manca la descrizione della riga');
  assert.ok(EPIC_BATTLE.timbres.top.drive > 0.3, 'la chitarra deve avere corpo');
  assert.ok(EPIC_BATTLE.timbres.bass.cutoff < 220, 'il sub resta grave');
});

test('ventiquattro battute da 8 battiti: 192 battiti, 120 secondi a 96 BPM', () => {
  assert.equal(EPIC_SOURCE_BARS, 17);
  assert.equal(MARTE_SOURCE_BARS, 17, 'la sorgente è la stessa del thrash');
  assert.equal(EPIC_LEAD_BARS, 4);
  assert.equal(EPIC_BARS, 24);
  assert.equal(EPIC_BEATS_PER_BAR, 8);
  assert.equal(EPIC_TOTAL_BEATS, 192);
  assert.equal(EPIC_BATTLE.bpm, 96);
  assert.equal(epicSeconds(), 120);
  assert.deepEqual(EPIC_FACTS, { bpm: 96, bars: 24, beatsPerBar: 8, seconds: 120 });
  assert.ok(epicSeconds() > 90, 'il boss finale ha bisogno di tempo');
});

test('la forma: assalto, tema, coda', () => {
  assert.deepEqual([0, 1, 2, 3].map((bar) => epicSectionAt(bar)), ['assalto', 'assalto', 'assalto', 'assalto']);
  assert.deepEqual([4, 5].map((bar) => epicSectionAt(bar)), ['intro', 'intro']);
  assert.deepEqual([6, 9].map((bar) => epicSectionAt(bar)), ['a', 'a']);
  assert.deepEqual([10, 13].map((bar) => epicSectionAt(bar)), ['b', 'b']);
  assert.deepEqual([14, 15].map((bar) => epicSectionAt(bar)), ['c', 'c']);
  assert.deepEqual([16, 18].map((bar) => epicSectionAt(bar)), ['break', 'break']);
  assert.deepEqual([19, 20].map((bar) => epicSectionAt(bar)), ['outro', 'outro']);
  assert.deepEqual([21, 22, 23].map((bar) => epicSectionAt(bar)), ['coda', 'coda', 'coda']);
  // Le diciassette battute del tema stanno dietro l'assalto, una per una.
  assert.equal(epicSourceBar(3), null);
  for (let bar = 0; bar < EPIC_SOURCE_BARS; bar += 1) assert.equal(epicSourceBar(EPIC_LEAD_BARS + bar), bar);
  assert.equal(epicSourceBar(21), null);
});

test('il giro è ordinato, nei limiti e non casuale', () => {
  const { events, bpm, duration } = epicTrack();
  assert.equal(bpm, 96);
  assert.equal(duration, 120);
  assert.ok(events.length > 1200, `eventi: ${events.length}`);
  assert.equal(events.length, 1549);
  for (let i = 1; i < events.length; i += 1) {
    assert.ok(events[i].time >= events[i - 1].time, `evento ${i} fuori ordine`);
  }
  for (const event of events) {
    assert.ok(Number.isInteger(event.midi) && event.midi >= 0 && event.midi <= 127, `midi ${event.midi}`);
    assert.ok(event.duration > 0 && event.duration < 8 * BEAT, `durata ${event.duration}`);
    assert.ok(event.velocity > 0 && event.velocity <= 1, `velocità ${event.velocity}`);
    assert.ok(['drums', 'keys', 'bass', 'bass-top', 'lead'].includes(event.instrument), event.instrument);
  }
  const midis = events.map((event) => event.midi);
  assert.ok(Math.min(...midis) >= 36 && Math.max(...midis) <= 84, `registro ${Math.min(...midis)}-${Math.max(...midis)}`);
  // Nessun evento cade oltre la durata dichiarata.
  assert.ok(events[events.length - 1].time < duration, 'l ultimo evento sfora la durata');
});

test('l assalto è solo percussione e coro: niente chitarra nelle prime due battute', () => {
  const [start, end] = range(0, 2);
  const guitar = epicTrack().events.filter((event) => event.instrument === 'bass-top'
    && event.time >= start && event.time < end);
  assert.equal(guitar.length, 0, 'la chitarra deve entrare col tema');
  for (const bar of [0, 1]) {
    assert.deepEqual(cells(bar, KICK), [0, 4], `battuta ${bar}: due colpi larghi`);
    assert.equal(cells(bar, SNARE).length, 0, `battuta ${bar}: nessun rullante`);
    // Il coro: la minore di casa all ottava sopra.
    const keys = eventsAt('keys', bar, 0).map((event) => event.midi).sort((a, b) => a - b);
    assert.deepEqual(keys, [57, 64, 69], `battuta ${bar}: coro sbagliato`);
  }
  assert.equal(eventsAt('bass', 0, 0).length, 0, 'il violoncello entra alla terza battuta');
});

test('l assalto cresce: ottavi, rullo che sale, fill che consegna il tema', () => {
  assert.deepEqual(cells(2, KICK), [0, 1, 2, 3, 4, 5, 6, 7], 'ottavi di timpani');
  assert.equal(cells(2, GHOST).length, 16, 'sedicesimi di rullo');
  const rise = cells(3, GHOST).length;
  assert.equal(rise, 16);
  const ghosts = hits(3).filter((hit) => hit.drum === GHOST).map((hit) => hit.velocity);
  for (let i = 1; i < ghosts.length; i += 1) assert.ok(ghosts[i] >= ghosts[i - 1], 'il rullo deve crescere');
  assert.deepEqual(cells(3, SNARE), [7, 7.5], 'il fill chiude l assalto');
  assert.equal(cells(0, RIDE).length, 1, 'un piatto apre il brano');
});

test('marcia: timpani su ogni quarto, rullante in levare, charleston in ottavi', () => {
  assert.deepEqual(cells(8, KICK), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(cells(8, SNARE), [1, 3, 5, 7], 'rullante sui tempi deboli');
  assert.deepEqual(cells(8, GHOST), [1.5, 3.5, 5.5, 7.5], 'il colpo fantasma tra i rullanti');
  assert.equal(cells(8, HAT).length, 16, 'charleston in ottavi, due volte quattro');
  assert.deepEqual(cells(8, RIDE), [0], 'il piatto segna l ingresso della banda');
  // Il primo colpo del quarto è il più forte: è quello che fa marciare.
  const kicks = hits(8).filter((hit) => hit.drum === KICK).map((hit) => hit.velocity);
  assert.ok(kicks[0] > kicks[1] && kicks[0] > kicks[3]);
});

test('i passaggi raddoppiano la cassa in ottavi e passano al ride', () => {
  const kicks = cells(10, KICK);
  assert.equal(kicks.length, 16, 'due casse in ottavi sui due quarti');
  assert.deepEqual(kicks.sort((a, b) => a - b), [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5]);
  assert.equal(cells(10, HAT).length, 0, 'nei passaggi niente charleston');
  assert.equal(cells(10, RIDE).length, 16, 'il ride fa il rullo');
  for (const bar of [10, 11, 12, 13, 19, 20]) assert.equal(cells(bar, KICK).length, 16, `battuta ${bar}: manca la doppia cassa`);
});

test('lo stacco dirada tutto, tiene gli accordi lunghi e tace la melodia', () => {
  for (const bar of [16, 17, 18]) {
    assert.deepEqual(cells(bar, KICK), [0, 4], `battuta ${bar}: due colpi`);
    assert.deepEqual(cells(bar, SNARE).slice(0, 2), [2, 6], `battuta ${bar}: rullante largo`);
  }
  // L ultima battuta dello stacco riporta il rullo, che è la consegna al tema.
  assert.equal(cells(16, GHOST).length, 0);
  assert.equal(cells(17, GHOST).length, 0);
  assert.equal(cells(18, GHOST).length, 16);
  assert.deepEqual(cells(18, SNARE), [2, 6, 7.5]);
  const [start, end] = range(16, 3);
  const melody = epicTrack().events.filter((event) => event.instrument === 'lead'
    && event.time >= start && event.time < end);
  assert.equal(melody.length, 0, 'nello stacco la melodia tace');
  // La chitarra tiene l accordo per metà battuta, non suona il riff.
  const guitar = [...eventsAt('bass-top', 16, 0), ...eventsAt('bass-top', 16, 0.02)]
    .map((event) => event.midi).sort((a, b) => a - b);
  assert.equal(guitar.length, 2, 'accordo di due voci');
  assert.equal(guitar[1] - guitar[0], 7, 'fondamentale e quinta');
  assert.ok(eventsAt('bass-top', 16, 0)[0].duration > 2 * BEAT, 'accordo lungo');
});

test('la coda chiude sull accordo di casa e l ultima battuta lascia suonare', () => {
  for (const bar of [21, 22]) {
    const chord = eventsAt('keys', bar, 0).map((event) => event.midi).sort((a, b) => a - b);
    assert.deepEqual(chord, [57, 64, 69], `battuta ${bar}: coro di casa`);
    assert.deepEqual(eventsAt('bass', bar, 0).map((event) => event.midi), [45]);
    assert.deepEqual(cells(bar, KICK), [0, 1, 2, 3, 4, 5, 6, 7], `battuta ${bar}: timpani in quarti`);
  }
  // Il rullo dell ultima battuta di cadenza.
  assert.equal(cells(22, GHOST).length, 16);
  assert.equal(cells(22, RIDE).length, 1);
  // L ultima battuta: un colpo, la chitarra che tiene, e basta.
  assert.deepEqual(cells(23, KICK), [0]);
  assert.deepEqual(cells(23, SNARE), []);
  assert.deepEqual(cells(23, RIDE), [0]);
  const guitar = eventsAt('bass-top', 23, 0);
  assert.equal(guitar.length, 1);
  assert.equal(guitar[0].midi, 57);
  assert.ok(guitar[0].duration > 3 * BEAT, 'la coda deve suonare, non troncarsi');
  assert.deepEqual(eventsAt('bass', 23, 0).map((event) => event.midi), [45]);
  const tail = epicTrack().events.filter((event) => event.time >= timeOf(23, 0));
  assert.ok(tail.every((event) => ['drums', 'keys', 'bass', 'bass-top'].includes(event.instrument)),
    'l ultima battuta non ha melodia');
});

test('l armonia è ancorata al pedal del riff, non alla nota più grave', () => {
  const bars = marteBars();
  // Battuta 6 del brano = battuta 2 del tema: il riff apre su 45.
  assert.equal(bars[2].riff[0].midi, 45);
  assert.deepEqual(eventsAt('bass', 6, 0).map((event) => event.midi), [45], 'sub sul pedal');
  assert.deepEqual(eventsAt('bass-top', 6, 0).map((event) => event.midi), [57], 'chitarra un ottava sopra');
  assert.deepEqual(eventsAt('bass-top', 6, 0.01).map((event) => event.midi), [64], 'quinta sull appoggio');
  assert.deepEqual(eventsAt('keys', 6, 0).map((event) => event.midi).sort((a, b) => a - b), [57, 64, 69],
    'coro: ottava, quinta e ottava sopra il pedal');
  // Il coro tiene metà battuta per volta: due accordi, non uno.
  assert.equal(eventsAt('keys', 6, 4).length, 3);
});

test('la chitarra suona il riff largo, la melodia è quella scritta e raddoppia sotto', () => {
  const bars = marteBars();
  const bar = 6;
  const source = bars[2];
  const guitar = epicTrack().events.filter((event) => event.instrument === 'bass-top'
    && near(event.time, timeOf(bar, source.riff[0].at)) && event.midi === source.riff[0].midi + 12);
  assert.equal(guitar.length, 1, 'prima nota del riff all ottava sopra');
  assert.ok(guitar[0].duration > 0.3 * BEAT && guitar[0].duration <= 1.1 * BEAT,
    'nota tenuta fino alla successiva, non sedicesimo');
  const lead = eventsAt('lead', bar, source.melody[0].at).map((event) => event.midi).sort((a, b) => a - b);
  assert.deepEqual(lead, [source.melody[0].midi - 12, source.melody[0].midi], 'melodia con la viola sotto');
  // Il tema non si riscrive: le note della melodia sono le stesse per battuta.
  for (let index = 0; index < 8; index += 1) {
    const notes = bars[2 + index].melody;
    if (!notes.length) continue;
    const first = eventsAt('lead', bar + index, notes[0].at).map((event) => event.midi);
    assert.ok(first.includes(notes[0].midi), `battuta ${bar + index}: melodia diversa dal tema`);
  }
});

test('due chiamate danno lo stesso giro, e la cache non lo cambia', () => {
  const first = epicTrack();
  const second = epicTrack();
  assert.equal(first, second, 'il giro si costruisce una volta sola');
  const before = JSON.stringify(first.events);
  resetEpicCache();
  const rebuilt = epicTrack();
  assert.equal(JSON.stringify(rebuilt.events), before, 'il giro deve essere deterministico');
  resetEpicCache();
});

test('epicMusic risponde solo al suo id e porta giro e timbri', () => {
  assert.equal(epicMusic(''), null);
  assert.equal(epicMusic('gt'), null, 'il tema nudo ha già il suo motore');
  assert.equal(epicMusic('gt-marte'), null, 'il thrash ha il suo modulo');
  const spec = epicMusic(EPIC_BATTLE.id);
  assert.ok(spec);
  assert.equal(spec.name, 'gt-epico');
  assert.equal(spec.label, 'epico da battaglia');
  assert.equal(spec.track.duration, 120);
  assert.ok(spec.track.events.length > 1200);
  assert.deepEqual(Object.keys(spec.timbres).sort(), ['bass', 'lead', 'top']);
  assert.notEqual(spec.timbres.top, EPIC_BATTLE.timbres.top, 'i timbri si copiano');
});

test('«La gara di bob» è una tappa vera, con il suo brano e il suo banco', () => {
  const level = LEVELS.find((entry) => entry.id === 'finale-5');
  assert.ok(level, 'manca l ultima tappa');
  assert.equal(level.name, 'La gara di bob');
  assert.deepEqual(level.music.chart, 'gt-epico');
  assert.equal(level.music.kit, 'battaglia');
  assert.equal(level.music.bpm, 96);
  assert.equal(level.music.root, 45);
  assert.ok(level.music.pat >= 0, 'resta la griglia di riserva');
  // Il brano non è un sorteggio: è una scelta, e sta sull ultima tappa.
  const user = LEVELS.filter((entry) => entry.music?.chart === EPIC_BATTLE.id);
  assert.deepEqual(user.map((entry) => entry.id), ['finale-5']);
  const finale = LEVEL_BLOCKS.find((block) => block.id === 'finale');
  assert.equal(finale.levels[finale.levels.length - 1].id, 'finale-5');
});

test('la riga dell OST dichiara BPM, battute e durata dell assedio', () => {
  const row = ostTrack('level-finale-5');
  assert.ok(row, 'la tappa non è in elenco');
  assert.equal(row.chart, 'gt-epico');
  assert.equal(row.kind, 'chart');
  assert.equal(row.kit, 'battaglia');
  assert.equal(row.bpm, 96);
  assert.equal(row.seconds, 120);
  assert.match(row.where, /Grisbino's Theme · assalto finale/);
  assert.match(row.where, /24 battute in 8\/4/);
  assert.match(row.where, /120,0 s/);
  assert.equal(/brano scritto/i.test(row.where), false);
  // La riga suona il brano che dichiara.
  const spec = ostPlaySpec(row);
  assert.equal(spec.chart, 'gt-epico');
  assert.equal(spec.kit, 'battaglia');
  assert.equal(spec.variant, 0);
  const group = OST_GROUPS.find((entry) => entry.tracks.some((track) => track.id === 'level-finale-5'));
  assert.equal(group.id, 'zona-10');
  assert.equal(OST_TRACKS.filter((track) => track.chart === 'gt-epico').length, 1);
});

test('il banco «battaglia» esiste, è dei remix e non è quello della zona', () => {
  const bank = KITS.battaglia;
  assert.ok(bank, 'manca il banco battaglia');
  assert.equal(bank.id, 'battaglia');
  assert.equal(bank.zone, 'remix');
  assert.ok(REMIX_KITS.includes('battaglia'));
  assert.equal(KITS[bank.id].name, 'Timpani e coro');
  // Il timpano: grave e con la coda che dura, non un click di cassa elettronica.
  assert.ok(bank.kick.start < 110, 'il timpano deve stare in basso');
  assert.ok(bank.kick.decay > 0.5, 'il timpano deve suonare, non ticchettare');
  assert.ok(bank.pad, 'il coro ha bisogno di un pad');
  assert.equal(KIT_LIST.length, 16);
  assert.notEqual(KITS.epico.name, bank.name, 'il banco della zona resta quello epico');
});

test('il gioco suona il brano: main.js e la pagina da telefono lo conoscono', () => {
  for (const file of ['./src/main.js', './src/mobile.js']) {
    const code = read(file);
    assert.ok(/from '\.\.?\/finale-epic\.js'/.test(code), `${file}: import mancante`);
    assert.match(code, /maRemixMusic\([^)]*\) \|\| marteMusic\([^)]*\) \|\| epicMusic\([^)]*\)/,
      `${file}: catena dei brani incompleta`);
  }
  const boards = read('./src/ost.js');
  assert.ok(boards.includes('EPIC_BATTLE'), 'il catalogo deve conoscere il brano');
  assert.ok(boards.includes('BATTLE_CHARTS'), 'titolo e misure stanno nella tabella dei brani di tappa');
});

console.log(`\n${passed} test passati`);
