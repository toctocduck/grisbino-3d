// I tre brani MIDI scritti da Tommaso: "gto" e "gt" per la zona 1, "ma" per il
// mago. Tutti e tre suonano con il banco di sample della zona in cui capitano.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import {
  MIDI_CHART_BPM, MIDI_CHART_BARS, MIDI_CHART_BEATS_PER_BAR, MIDI_CHART_LENGTH,
  MA_CHART_BPM, MA_CHART_BARS, MA_CHART_BEATS_PER_BAR, MA_CHART_LENGTH,
  MIDI_CHARTS, CHART_SLUGS, CHART_ROLL_PERCENT, ZONE1_CHART, MARIE_CHART, MARIE_NAME,
  DRUM_FOLD, DRUM_NOTES, AUDIBLE_FLOOR, LIFTED_CHARTS, MA_LIFTS, liftToAudible, liftRegister,
  midiChart, midiChartMusic, midiChartEvents, chartRoll, levelMusicChart, setChartSeed, chartSeed,
} from './src/midi-charts.js';
import { LEVELS, NEW_LEVELS, INTRO_LEVELS, LEVEL_BLOCKS } from './src/levels.js';
import { kitFor } from './src/audio-kits.js';

const read = (path) => readAll(new URL(path, import.meta.url));

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

/** I 45 livelli delle nove zone che non sono la zona 0: sono quelli sorteggiati. */
const POOL = NEW_LEVELS.filter((level) => level.blockIndex >= 1);
assert.equal(POOL.length, 45);
/** Il tema del mago è fisso, quindi resta fuori dal sorteggio: due livelli. */
const MARIE_LEVELS = POOL.filter((level) => level.friends.some((friend) => friend.name === MARIE_NAME));
const POOL_ROLL = POOL.filter((level) => !MARIE_LEVELS.includes(level));

test('gto e gt sono i due file MIDI della zona 1: 1549 e 1601 note, 17 battute in 8/4 a 90 BPM', () => {
  const gto = midiChart('gto');
  const gt = midiChart('gt');
  assert.equal(gto.events.length, 1549);
  assert.equal(gt.events.length, 1601);
  for (const chart of [gto, gt]) {
    assert.equal(chart.bpm, MIDI_CHART_BPM);
    assert.equal(chart.bpm, 90);
    assert.equal(chart.bars, MIDI_CHART_BARS);
    assert.equal(chart.bars, 17);
    assert.equal(chart.beatsPerBar, MIDI_CHART_BEATS_PER_BAR);
    assert.equal(chart.beatsPerBar, 8);
    assert.equal(chart.length, MIDI_CHART_LENGTH);
    assert.equal(chart.length, 90.667);
    assert.equal(chart.events[0].time, 0, 'il file non ha battute vuote in testa');
  }
  const last = gto.events.at(-1);
  assert.ok(last.time + last.duration <= MIDI_CHART_LENGTH + 0.01, 'l’ultima nota chiude dentro il giro');
  assert.equal(typeof midiChartEvents('gt').length, 'number');
});

test('ma è il tema del mago: 1112 note, 26 battute in 8/4 a 123 BPM, 101,463 secondi', () => {
  const ma = midiChart(MARIE_CHART);
  assert.equal(ma.name, 'ma');
  assert.equal(ma.events.length, 1112);
  assert.equal(ma.bpm, MA_CHART_BPM);
  assert.equal(ma.bpm, 123);
  assert.equal(ma.bars, MA_CHART_BARS);
  assert.equal(ma.bars, 26);
  assert.equal(ma.beatsPerBar, MA_CHART_BEATS_PER_BAR);
  assert.equal(ma.beatsPerBar, 8);
  assert.equal(ma.length, MA_CHART_LENGTH);
  assert.equal(ma.length, 101.463);
  assert.equal(ma.events[0].time, 0, 'il pezzo parte subito con il riff di basso');
  const last = ma.events.at(-1);
  assert.ok(Math.abs(last.time + last.duration - MA_CHART_LENGTH) < 0.002, 'l’ultima nota chiude esatta sul giro');
  // Il riff di basso è il canale 0 del file, non il 3 come nei brani di zona 1.
  const first = ma.events.slice(0, 3).map((event) => event.instrument);
  assert.deepEqual(first, ['bass', 'drums', 'drums']);
});

test('uno slug sconosciuto non inventa un brano', () => {
  assert.equal(midiChart('nope'), null);
  assert.equal(midiChartMusic('nope'), null);
  assert.deepEqual(midiChartEvents('nope'), []);
});

test('le parti sono i quattro strumenti del motore', () => {
  assert.deepEqual([...CHART_SLUGS].sort(), ['gt', 'gto', 'ma']);
  for (const slug of CHART_SLUGS) {
    const used = new Set(midiChartEvents(slug).map((event) => event.instrument));
    assert.deepEqual([...used].sort(), ['bass', 'drums', 'keys', 'lead']);
  }
});

test('i tamburi stanno dentro il banco del gioco, non nei ripieghi dei synth', () => {
  const folded = new Set(Object.keys(DRUM_FOLD).map(Number));
  assert.deepEqual([...DRUM_NOTES].sort((a, b) => a - b), [36, 38, 39, 40, 42, 44, 46, 51]);
  for (const slug of CHART_SLUGS) {
    const drums = midiChartEvents(slug).filter((event) => event.instrument === 'drums').map((event) => event.midi);
    for (const note of new Set(drums)) {
      assert.ok(DRUM_NOTES.includes(note), `tamburo ${note} fuori banco in ${slug}`);
      assert.ok(!folded.has(note) || DRUM_FOLD[note] === note, 'nessuna nota resta smontata');
    }
    // Cassa, rullante e charleston chiuso ci sono in tutti e tre i brani.
    for (const note of [36, 38, 42]) assert.ok(drums.includes(note), `${slug} senza il tamburo ${note}`);
  }
  // Il tema del mago usa il crash 1 (49), che il banco non ha: finisce sul ride.
  assert.equal(DRUM_FOLD[49], 51);
  const ma = midiChartEvents(MARIE_CHART).filter((event) => event.instrument === 'drums').map((event) => event.midi);
  assert.ok(ma.includes(51), 'il crash arriva al pubblico come ride');
  assert.equal(ma.includes(49), false);
});

test('gli eventi sono ordinati, con nota, durata e velocità sensate', () => {
  for (const slug of CHART_SLUGS) {
    const chart = midiChart(slug);
    const events = chart.events;
    for (let i = 1; i < events.length; i++) assert.ok(events[i - 1].time <= events[i].time, `${slug} in ordine`);
    for (const event of events) {
      // Il tema del mago scende a E1 (28) per il riff di basso, i due brani
      // della zona 1 si fermano a 33: il limite basso vale per tutti e tre.
      assert.ok(event.midi >= 20 && event.midi <= 90, `nota ${event.midi} in ${slug}`);
      // La nota più lunga è un appoggio di una battuta intera: 3,9 secondi.
      assert.ok(event.duration >= 0.05 && event.duration <= 4.5, `durata ${event.duration} in ${slug}`);
      assert.ok(event.velocity > 0 && event.velocity <= 0.8, `velocità ${event.velocity} in ${slug}`);
      assert.ok(event.time >= 0 && event.time < chart.length, `tempo ${event.time} in ${slug}`);
    }
  }
});

test('nessun timbro imposto: ogni brano suona con il banco di sample della zona', () => {
  for (const slug of CHART_SLUGS) {
    const music = midiChartMusic(slug);
    assert.equal(music.timbres, null, 'niente onde scritte a mano');
    assert.deepEqual(Object.keys(music.track).sort(), ['bpm', 'duration', 'events']);
    assert.equal(music.track.bpm, midiChart(slug).bpm);
    assert.equal(music.track.duration, midiChart(slug).length);
  }
  assert.equal(midiChartMusic('ma').track.bpm, 123);
  const drawn = NEW_LEVELS.filter((level) => CHART_SLUGS.includes(level.music.chart));
  for (const level of drawn) {
    const block = LEVEL_BLOCKS[level.blockIndex];
    assert.equal(level.music.kit, kitFor(block.id).id, 'kit della zona del livello');
    assert.equal(level.music.timbres, undefined);
    assert.equal(level.music.variant, undefined);
  }
});

test('il primo livello della zona 1 è gto, il resto del blocco resta sul brano di apertura', () => {
  assert.equal(ZONE1_CHART, 'gto');
  assert.equal(NEW_LEVELS[0].id, 'band-1');
  assert.equal(NEW_LEVELS[0].music.chart, 'gto');
  assert.equal(NEW_LEVELS[0].music.kit, 'paese');
  const rest = NEW_LEVELS.slice(1, 5);
  assert.deepEqual(rest.map((level) => level.music.chart), ['zone0', 'zone0', 'zone0', 'zone0']);
  assert.deepEqual(rest.map((level) => level.music.variant), [1, 2, 3, 4]);
  // Anche con qualunque seme: la prima tappa non si sorteggia.
  for (const seed of [0, 1, 42, 999]) {
    assert.deepEqual(levelMusicChart({ id: 'band-1', blockIndex: 0, levelInBlock: 1 }, seed), { chart: 'gto' });
  }
});

test('il tema del mago suona fisso nei due livelli in cui compare Marie Antoine', () => {
  assert.equal(MARIE_CHART, 'ma');
  assert.deepEqual(MARIE_LEVELS.map((level) => level.id), ['natale-1', 'sogni-2']);
  for (const level of MARIE_LEVELS) {
    assert.equal(level.music.chart, 'ma', `${level.id} suona il tema del mago`);
    assert.equal(level.music.timbres, undefined);
    // Il timbro resta quello della zona: campanelle a Natale, bosco nei sogni.
    assert.equal(level.music.kit, level.id === 'natale-1' ? 'campanelle' : 'onirico');
    for (const seed of [0, 1, 42, 999]) {
      assert.deepEqual(levelMusicChart({ id: level.id, blockIndex: level.blockIndex, friends: level.friends }, seed), { chart: 'ma' });
    }
  }
  // Fuori da quei due livelli Marie Antoine non porta il suo tema: la zona 0,
  // dove insegna, e la zona 1 restano sul brano di apertura.
  for (const level of INTRO_LEVELS) assert.notEqual(level.music.chart, 'ma', `${level.id} resta in zona 0`);
  for (const level of NEW_LEVELS.filter((item) => item.blockIndex === 0)) {
    assert.notEqual(level.music.chart, 'ma', `${level.id} resta in zona 1`);
  }
  // La regola guarda i nomi degli amici, non gli id: un livello nuovo che mette
  // in scena il mago se lo porta dietro senza toccare la tabella.
  assert.deepEqual(levelMusicChart({ id: 'livello-nuovo', blockIndex: 5, friends: [{ name: MARIE_NAME }] }, 7), { chart: 'ma' });
  assert.notEqual(levelMusicChart({ id: 'livello-nuovo', blockIndex: 5, friends: [{ name: 'Alex' }] }, 7).chart, 'ma');
});

test('il sorteggio vale cinque su cento per ciascuno, e uno solo per livello', () => {
  const seeds = 400;
  const counts = { gto: 0, gt: 0, ma: 0, nessuno: 0 };
  for (let seed = 0; seed < seeds; seed++) {
    for (const level of POOL_ROLL) {
      const picked = levelMusicChart(level, seed);
      if (picked.chart === 'gto') counts.gto++;
      else if (picked.chart === 'gt') counts.gt++;
      else { assert.equal(picked.chart, undefined, `${level.id} senza brano`); counts.nessuno++; }
      assert.notEqual(picked.chart, 'ma', 'il tema del mago non si sorteggia');
      assert.ok(!('variant' in picked) || picked.chart === 'zone0', 'i tre MIDI non hanno varianti');
    }
  }
  const rolls = seeds * POOL_ROLL.length;
  assert.equal(rolls, 400 * 43, 'quarantatré livelli sorteggiati, due sono del mago');
  for (const slug of MIDI_CHARTS) {
    const share = (counts[slug] / rolls) * 100;
    assert.ok(share > CHART_ROLL_PERCENT - 0.6 && share < CHART_ROLL_PERCENT + 0.6,
      `${slug} al ${share.toFixed(2)} per cento, atteso ${CHART_ROLL_PERCENT}`);
  }
  assert.equal(counts.ma, 0);
  assert.ok(counts.nessuno > rolls * 0.88, 'quasi tutti i livelli restano sulla griglia procedurale');
});

test('lo stesso seme dà lo stesso risultato, e il seme di sessione è uno solo', () => {
  const level = POOL_ROLL[7];
  assert.deepEqual(levelMusicChart(level, 5), levelMusicChart(level, 5));
  assert.equal(chartRoll(level.id, 5), chartRoll(level.id, 5));
  assert.ok(chartRoll(level.id, 5) >= 0 && chartRoll(level.id, 5) < 100);
  // Il seme di sessione non cambia a metà corsa: la musica del livello resta.
  const previous = chartSeed();
  setChartSeed(1234);
  assert.equal(chartSeed(), 1234);
  assert.deepEqual(levelMusicChart(level), levelMusicChart(level));
  setChartSeed(previous);
  assert.equal(chartSeed(), previous);
});

test('la zona 0 e l’Archivio non pescano mai i tre brani', () => {
  for (let seed = 0; seed < 50; seed++) {
    for (const level of INTRO_LEVELS) {
      assert.deepEqual(levelMusicChart({ id: level.id, blockIndex: -1, levelInBlock: level.levelInBlock }, seed),
        { chart: 'zone0', variant: level.levelInBlock - 1 });
    }
  }
  assert.equal(INTRO_LEVELS.every((level) => level.music.chart === 'zone0'), true);
  for (const level of LEVELS.filter((item) => item.legacy)) {
    assert.equal(level.music.chart, undefined, `${level.id} resta com’era`);
  }
});

test('il tema del mago suona anche il raddoppio udibile: 1352 eventi, parti gravi sopra il Do3', () => {
  const ma = midiChart(MARIE_CHART);
  // Le note scritte restano quelle del file: il raddoppio è un livello in più.
  assert.equal(ma.events.length, 1112, 'le note scritte non cambiano');
  assert.equal(ma.audible.length, 1352, '136 bassi e 104 tastiere raddoppiati, più i 1112 scritti');
  const written = new Map();
  for (const event of ma.events) {
    const key = `${event.time}:${event.instrument}:${event.midi}`;
    written.set(key, (written.get(key) ?? 0) + 1);
  }
  for (const event of ma.audible) {
    const key = `${event.time}:${event.instrument}:${event.midi}`;
    if (!written.has(key)) continue;
    written.set(key, written.get(key) - 1);
  }
  assert.equal([...written.values()].filter((count) => count > 0).length, 0, 'nessuna nota scritta è sparita');

  const top = ma.audible.filter((event) => event.instrument === 'bass-top');
  assert.equal(top.length, 136, 'una voce di raddoppio per ogni nota di basso');
  const bass = ma.events.filter((event) => event.instrument === 'bass');
  assert.equal(bass.length, 136);
  for (const [index, event] of top.entries()) {
    assert.equal(event.time, bass[index].time, 'il raddoppio parte con la sua nota');
    assert.equal(event.midi, liftToAudible(bass[index].midi), 'il raddoppio sale di ottave intere');
    assert.ok(event.midi >= AUDIBLE_FLOOR, `raddoppio ancora grave: ${event.midi}`);
    assert.ok(Math.abs(event.velocity - bass[index].velocity * 0.62) < 0.001, 'volume del raddoppio');
  }
  const keys = ma.audible.filter((event) => event.instrument === 'keys');
  assert.equal(keys.length, 124 + 104, 'le 104 tastiere sotto il Do3 hanno il raddoppio');
  const doubled = keys.filter((event) => event.midi >= AUDIBLE_FLOOR);
  assert.ok(doubled.length >= 104, `tastiere udibili: ${doubled.length}`);
  // I tamburi erano l'unica parte che si sentiva: non si toccano.
  const drumLine = (list) => list
    .filter((event) => event.instrument === 'drums')
    .map((event) => `${event.time}:${event.midi}:${event.velocity}`)
    .sort();
  assert.deepEqual(drumLine(ma.audible), drumLine(ma.events), 'la batteria resta identica');
});

test('il raddoppio vale solo per il tema del mago: gto e gt restano come sono scritti', () => {
  assert.equal(AUDIBLE_FLOOR, 48);
  assert.deepEqual(LIFTED_CHARTS, ['ma']);
  assert.equal(MA_LIFTS.length, 2);
  assert.equal(liftToAudible(28), 52, 'E1 sale di due ottave fino al Do3');
  assert.equal(liftToAudible(36), 48, 'C2 sale di una ottava esatta');
  assert.equal(liftToAudible(47), 59, 'sotto il Do3 di un semitono');
  assert.equal(liftToAudible(48), 48, 'chi è già sopra il Do3 non si sposta');
  assert.equal(liftToAudible(64), 64);
  for (const slug of ['gto', 'gt']) {
    const chart = midiChart(slug);
    assert.deepEqual(chart.audible, chart.events, `${slug}: nessun raddoppio`);
    assert.equal(chart.audible.some((event) => event.instrument === 'bass-top'), false, `${slug}: resta senza bass-top`);
  }
  // Il raddoppio è una funzione pura: non tocca l'elenco che riceve.
  const source = midiChartEvents(MARIE_CHART);
  const copy = JSON.stringify(source);
  liftRegister(source);
  assert.equal(JSON.stringify(source), copy, 'liftRegister non modifica gli eventi in ingresso');
  assert.equal(midiChartMusic(MARIE_CHART).track.events.length, 1352, 'la musica del livello è quella udibile');
  assert.equal(midiChartMusic('gto').track.events.length, 1549);
});

test('startMusic accetta qualunque slug del brano e non impone timbri', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'midiChartMusic', './midi-charts.js'));
  assert.ok(main.includes('if (track?.chart) {'), 'un solo ingresso per i brani scritti');
  assert.ok(main.includes("track.chart === 'zone0'"), 'zona 0 dalla sua variazione');
  assert.ok(main.includes('midiChartMusic(track.chart)'), 'i tre MIDI dal loro slug');
  assert.ok(main.includes('timbres: charted.timbres'), 'i timbri passano solo se ci sono');
  assert.ok(!main.includes('MIDI_CHARTS['), 'nessun brano cablato a mano in main.js');
  const engine = read('./src/audio-engine.js');
  assert.ok(engine.includes('if (timbres) {'), 'senza timbri il banco resta quello della zona');
});

console.log(`\n${passed} test sui tre brani scritti superati.`);
