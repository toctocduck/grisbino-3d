// «Notturno per un gattone scomparso»: il jazz della zona 7.
//
// Il brano non si ascolta qui: si controlla quello che deve avere per suonare
// jazz e non una griglia con la settima. Le cose che si possono provare senza
// cuffie sono quattro. Che due chiamate diano lo stesso giro, perché il brano è
// scritto e non sorteggiato. Che il giro entri nel suo tempo: 32 battute in 4/4
// a 92 BPM, quindi 83,5 secondi, con l'ultimo evento prima della fine del loop.
// Che gli ottavi siano swingati davvero, cioè al 2/3 del battito e non a metà.
// Che il catalogo lo conosca: cinque tappe lo suonano, e le cinque griglie che
// suonavano prima stanno nel gruppo legacy senza essere più usate da nessuno.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import {
  NOIR_BARS, NOIR_BEATS_PER_BAR, NOIR_BPM, NOIR_CUE, NOIR_FACTS, NOIR_TOTAL_BEATS,
  noirChordAt, noirMusic, noirSeconds, noirSectionAt, noirSwing, noirTrack, noirWalking,
  resetNoirCache,
} from './src/noir-jazz.js';
import { DRUM_MAP } from './src/audio-samples.js';
import { KITS, kitFor } from './src/audio-kits.js';
import { LEVELS } from './src/levels.js';
import { OST_GROUPS, OST_TRACKS, ostPlaySpec, ostTrack } from './src/ost.js';

const read = (path) => readAll(new URL(path, import.meta.url));
let passed = 0;
function test(name, callback) {
  callback();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const track = noirTrack();
const drums = Object.values(DRUM_MAP);

/* ---------- il brano ---------- */

test('il giro è scritto: due chiamate danno gli stessi eventi', () => {
  const first = noirTrack();
  resetNoirCache();
  const second = noirTrack();
  assert.deepEqual(second, first, 'il brano cambia fra due letture');
  assert.equal(track.bpm, NOIR_BPM);
  assert.equal(track.bpm, 92);
  assert.ok(track.events.length > 600, `eventi: ${track.events.length}`);
  // Le sezioni sono nell'ordine dichiarato, e ogni battuta ne ha una.
  assert.equal(noirSectionAt(0), 'intro');
  assert.equal(noirSectionAt(NOIR_BARS - 1), 'out');
  assert.deepEqual([...new Set(Array.from({ length: NOIR_BARS }, (_, bar) => noirSectionAt(bar)))],
    ['intro', 'a', 'b', 'a2', 'out']);
});

test('la durata è quella del tempo: 32 battute in 4/4 a 92 BPM', () => {
  assert.equal(NOIR_BARS, 32);
  assert.equal(NOIR_BEATS_PER_BAR, 4);
  assert.equal(NOIR_TOTAL_BEATS, 128);
  const seconds = (NOIR_TOTAL_BEATS * 60) / NOIR_BPM;
  assert.ok(Math.abs(noirSeconds() - seconds) < 0.001, `${noirSeconds()} contro ${seconds}`);
  assert.equal(NOIR_FACTS.seconds, noirSeconds());
  assert.equal(NOIR_FACTS.bars, NOIR_BARS);
  assert.ok(Math.abs(seconds - 83.478) < 0.01, `durata inattesa: ${seconds}`);
  // Il loop chiude sulla battuta: l'ultimo evento finisce prima della durata.
  const last = track.events[track.events.length - 1];
  assert.ok(last.time + last.duration <= noirSeconds() + 0.01, `l ultimo evento esce dal giro: ${last.time + last.duration}`);
  for (const event of track.events) assert.ok(event.time < noirSeconds(), `evento oltre la fine: ${event.time}`);
});

test('gli eventi sono validi per il motore: nota, tempo, durata, velocità', () => {
  const instruments = new Set(['drums', 'bass', 'keys', 'lead']);
  let previous = -1;
  for (const event of track.events) {
    assert.ok(instruments.has(event.instrument), `strumento sconosciuto: ${event.instrument}`);
    assert.ok(Number.isInteger(event.midi) && event.midi >= 0 && event.midi <= 127, `midi fuori scala: ${event.midi}`);
    assert.ok(event.duration > 0 && event.duration <= 3, `durata strana: ${event.duration}`);
    assert.ok(event.velocity >= 0.05 && event.velocity <= 1, `velocità fuori scala: ${event.velocity}`);
    assert.ok(event.time >= previous - 1e-9, `eventi fuori ordine a ${event.time}`);
    previous = event.time;
    if (event.instrument === 'drums') assert.ok(drums.includes(event.midi), `tamburo fuori banco: ${event.midi}`);
  }
  // Il contrabbasso cammina da solo: niente raddoppio sul canale del basso.
  assert.equal(track.events.some((event) => event.instrument === 'bass-top'), false, 'il brano usa il basso raddoppiato');
});

test('il contrabbasso cammina: quattro note per battuta, con l’approccio cromatico', () => {
  for (let bar = 0; bar < NOIR_BARS; bar += 1) {
    const line = noirWalking(bar);
    assert.equal(line.length, 4, `battuta ${bar}: la linea non ha quattro note`);
    for (const midi of line) assert.ok(midi > 20 && midi < 60, `battuta ${bar}: nota fuori registro (${midi})`);
    // L'ultima nota è a un semitono dalla fondamentale della battuta dopo.
    const next = noirChordAt(bar + 1).root;
    assert.equal(Math.abs(line[3] - next), 1, `battuta ${bar}: l approccio non è cromatico (${line[3]} verso ${next})`);
    // La prima è la fondamentale: è quello che rende riconoscibile il giro.
    assert.equal(line[0], noirChordAt(bar).root, `battuta ${bar}: la linea non parte dalla fondamentale`);
  }
  // Il giro armonico è di re minore, non di do maggiore.
  assert.equal(noirChordAt(4).name, 'Dm7');
  assert.equal(noirChordAt(12).name, 'Fmaj7');
  assert.equal(noirChordAt(NOIR_BARS - 1).name, 'Dm7');
});

test('lo swing porta l’ottavo in levare ai due terzi del battito', () => {
  assert.ok(Math.abs(noirSwing(1.5) - (1 + 2 / 3)) < 1e-9, `ottavo in levare: ${noirSwing(1.5)}`);
  assert.equal(noirSwing(0), 0);
  assert.equal(noirSwing(1), 1);
  assert.equal(noirSwing(2.25), 2.25, 'il sedicesimo non deve spostarsi');
  // Un evento in levare esiste davvero, e cade sul swing: il piatto sul «due e».
  const beat = 60 / NOIR_BPM;
  const ride = track.events.find((event) => event.instrument === 'drums' && event.midi === DRUM_MAP.ride && event.time > 0.1);
  assert.ok(ride, 'manca il piatto');
  const bar = Math.floor(ride.time / (beat * NOIR_BEATS_PER_BAR));
  const inBar = ride.time / beat - bar * NOIR_BEATS_PER_BAR;
  // Il piatto sta su un quarto o su un ottavo in levare: in levare vuol dire
  // 2/3 del battito, non 1/2, altrimenti è una marcia.
  const onBeat = Math.abs(inBar - Math.round(inBar)) < 1e-3;
  const onSwing = Math.abs((inBar % 1) - 2 / 3) < 1e-3;
  assert.ok(onBeat || onSwing, `il piatto non sta sul giro swingato: ${inBar}`);
  // E l'ottavo in levare esiste davvero: senza, il brano non swingerebbe.
  const swings = track.events.filter((event) => Math.abs(((event.time / beat) % 1) - 2 / 3) < 1e-3);
  assert.ok(swings.length > 40, `ottavi swingati: ${swings.length}`);
});

test('l’arrangiamento è jazz: spazzole, accordi di settima, tromba sorda', () => {
  const intro = track.events.filter((event) => event.time < noirSeconds() * (4 / NOIR_BARS));
  const theme = track.events.filter((event) => event.time >= noirSeconds() * (4 / NOIR_BARS) && event.time < noirSeconds() * (12 / NOIR_BARS));
  // L'introduzione è più rada del tema: entra la band, non tutto insieme.
  assert.ok(intro.length < theme.length * 0.75, `intro ${intro.length} contro tema ${theme.length}`);
  // Il rullante spazzolato c'è, e non è un rullante da marcia.
  assert.ok(track.events.some((event) => event.instrument === 'drums' && event.midi === DRUM_MAP.snareGhost));
  // Gli accordi sono di settima: quattro note, spaziate di terza, quinta, settima.
  const keys = track.events.filter((event) => event.instrument === 'keys');
  assert.ok(keys.length > 100, `accordi: ${keys.length}`);
  const voicing = keys.filter((event) => Math.abs(event.time - keys[0].time) < 0.2).map((event) => event.midi).sort((a, b) => a - b);
  assert.equal(voicing.length, 4, `il voicing non ha quattro note: ${voicing.join(',')}`);
  assert.deepEqual(voicing.slice(1).map((midi, index) => midi - voicing[index]), [3, 4, 3], `intervalli del voicing: ${voicing.join(',')}`);
  // La melodia sta sopra gli accordi e non usa il registro del basso.
  const lead = track.events.filter((event) => event.instrument === 'lead');
  assert.ok(lead.length > 60, `melodia: ${lead.length}`);
  assert.ok(Math.max(...lead.map((event) => event.midi)) > 70, 'la melodia non sale');
});

/* ---------- il catalogo ---------- */

test('il catalogo conosce il brano e lo dà alle cinque tappe delle indagini', () => {
  assert.equal(NOIR_CUE.id, 'gt-noir');
  assert.equal(NOIR_CUE.chart, 'gt-noir');
  assert.equal(NOIR_CUE.style, 'jazz noir 1947');
  assert.equal(NOIR_CUE.name, 'Notturno per un gattone scomparso');
  assert.equal(NOIR_CUE.kit, 'noir');
  assert.ok(KITS[kitFor('noir').id], 'il banco noir non esiste più');
  const rows = OST_TRACKS.filter((entry) => entry.chart === NOIR_CUE.id);
  assert.equal(rows.length, 5, `tappe che lo suonano: ${rows.length}`);
  for (const row of rows) {
    assert.equal(row.kind, 'chart');
    assert.equal(row.bpm, NOIR_BPM);
    assert.ok(Math.abs(row.seconds - noirSeconds()) < 0.001, `${row.id}: durata ${row.seconds}`);
    assert.ok(row.where.includes(NOIR_CUE.name), `${row.id}: manca il titolo`);
    assert.ok(row.where.includes('92 BPM'), `${row.id}: manca il tempo`);
    const spec = ostPlaySpec(row);
    assert.equal(spec.kind, 'chart');
    assert.equal(spec.chart, NOIR_CUE.id);
    assert.equal(spec.kit, 'noir');
  }
  // Il giro e i timbri arrivano al motore, e per un id sconosciuto non c'è nulla.
  const music = noirMusic(NOIR_CUE.id);
  // La cache è stata svuotata dal primo test, quindi si confronta il contenuto.
  assert.ok(music && music.track, 'il motore non riceve il giro');
  assert.deepEqual(music.track, noirTrack(), 'il motore riceve un altro giro');
  assert.equal(music.timbres.lead.wave, 'triangle');
  assert.equal(music.timbres.bass.drive, 0);
  assert.equal(noirMusic('gt'), null);
  assert.equal(noirMusic(''), null);
});

test('le cinque griglie ritirate stanno nel gruppo legacy e non le suona più nessuno', () => {
  const legacy = OST_GROUPS[OST_GROUPS.length - 1];
  assert.equal(legacy.id, 'legacy');
  const retired = legacy.tracks.filter((entry) => entry.id.startsWith('legacy-indagini-'));
  assert.equal(retired.length, 5, `griglie ritirate: ${retired.length}`);
  // Sono quelle di prima, con il loro passo: 104, 107, 110, 113, 116 BPM.
  assert.deepEqual(retired.map((entry) => entry.bpm), [104, 107, 110, 113, 116]);
  for (const entry of retired) {
    assert.equal(entry.kind, 'pattern');
    assert.equal(entry.kit, 'noir');
    assert.ok(entry.where.includes('ritirata'), `${entry.id}: non dice di essere ritirata`);
    assert.ok(entry.where.includes(NOIR_CUE.name), `${entry.id}: non dice cosa l ha sostituita`);
    assert.equal(entry.levelId, undefined, `${entry.id}: è ancora agganciata a una tappa`);
    // Restano suonabili: il pannello le fa partire come le altre griglie.
    const spec = ostPlaySpec(entry);
    assert.equal(spec.kind, 'pattern');
    assert.equal(spec.music.bpm, entry.bpm);
  }
  // Nessuna tappa usa più una griglia con quei passi nella zona 7.
  const zone7 = LEVELS.filter((level) => level.blockIndex === 6);
  assert.equal(zone7.length, 5);
  for (const level of zone7) assert.equal(level.music?.chart, NOIR_CUE.id, `${level.id}: non suona più il jazz noir`);
  for (const level of LEVELS) {
    assert.ok(!retired.some((entry) => entry.music.bpm === level.music?.bpm && !level.music?.chart),
      `${level.id}: una tappa usa ancora una griglia ritirata`);
  }
  // Il gruppo legacy tiene insieme le tappe legacy e le griglie ritirate.
  assert.ok(legacy.tracks.length > retired.length, 'il gruppo legacy ha perso le tappe');
});

test('il motore prova il jazz noir prima dei MIDI, su desktop e da telefono', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'noirMusic', './noir-jazz.js'), 'main.js non importa il brano');
  assert.match(main, /epicMusic\(track\.chart\) \|\| noirMusic\(track\.chart\) \|\| modalMusic\(track\.chart\) \|\| midiChartMusic\(track\.chart\)/, 'la tappa non prova il jazz noir');
  assert.match(main, /epicMusic\(spec\.chart\) \|\| noirMusic\(spec\.chart\) \|\| modalMusic\(spec\.chart\) \|\| midiChartMusic\(spec\.chart\)/, 'il pannello OST non prova il jazz noir');
  const mobile = read('./src/mobile.js');
  assert.ok(mobile.includes("import { noirMusic } from './noir-jazz.js';"), 'la pagina da telefono non importa il brano');
  assert.match(mobile, /epicMusic\(spec\.chart\) \|\| noirMusic\(spec\.chart\) \|\| modalMusic\(spec\.chart\) \|\| midiChartMusic\(spec\.chart\)/, 'da telefono il jazz noir non parte');
  // Il banco del brano è quello della zona, non quello della battaglia.
  assert.equal(ostTrack(`level-${LEVELS.find((level) => level.blockIndex === 6).id}`).kit, 'noir');
});

console.log(`\n${passed} test sul jazz noir superati`);
