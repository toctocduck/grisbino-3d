// Il remix drum and bass del tema della home: griglia, arrangiamento, aggancio.
//
// Qui si prova la parte che in Node si può provare davvero: che i groove
// stiano nella griglia a sedici passi, che il remix sia il tema su un altro
// passo (stesse battute, stesse note, tempo diverso), che gli eventi siano
// ordinati e suonabili, e che la strada per arrivarci dal pannello OST non
// passi dal tema boom bap.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DNB_BPM, DNB_DRUMS, DNB_GROOVES, DNB_SWING, dnbHits } from './src/dnb.js';
import { dnbSectionAt, homeTheme, homeThemeDnb } from './src/audio-arranger.js';
import { DRUM_MAP } from './src/audio-samples.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

/* ---------- la griglia ---------- */

test('il drum and bass sta a 174 e vive di sedicesimi dritti', () => {
  assert.equal(DNB_BPM, 174);
  assert.equal(DNB_SWING, 0);
  for (const [name, bars] of Object.entries(DNB_GROOVES)) {
    assert.ok(bars.length >= 2, `${name}: un groove di una battuta sola non gira`);
    for (const bar of bars) {
      assert.ok(bar.size > 0, `${name}: battuta vuota`);
      for (const [step, glyph] of bar) {
        assert.ok(step >= 0 && step < 16, `${name}: passo fuori griglia ${step}`);
        assert.ok(typeof glyph === 'string' && glyph.length === 1, `${name}: glifo strano ${glyph}`);
      }
    }
  }
  // Ogni tamburo dei pattern deve esistere nel banco dei campioni.
  for (const drum of DNB_DRUMS) assert.ok(drum in DRUM_MAP, `tamburo senza campione: ${drum}`);
});

test('i colpi sono ordinati, umanizzati e riproducibili', () => {
  const hits = dnbHits('twoStep', 3);
  assert.ok(hits.length > 4);
  const steps = hits.map((hit) => hit.step);
  assert.deepEqual(steps, [...steps].sort((a, b) => a - b), 'i colpi non sono in ordine');
  for (const hit of hits) {
    assert.ok(hit.step >= 0 && hit.step < 16.2, `passo fuori battuta: ${hit.step}`);
    assert.ok(hit.velocity > 0.05 && hit.velocity <= 1, `velocity fuori scala: ${hit.velocity}`);
  }
  // Deterministico: due letture danno gli stessi numeri.
  assert.deepEqual(dnbHits('twoStep', 3), hits);
  // La battuta si riduce sul ciclo del groove: con l'umanizzazione spenta,
  // la battuta 7 è la battuta 3 suonata di nuovo, non una variante.
  assert.deepEqual(dnbHits('twoStep', 7, { humanize: false }), dnbHits('twoStep', 3, { humanize: false }));
  assert.notDeepEqual(dnbHits('twoStep', 7), hits, 'due battute umanizzate non possono essere identiche');
  // Senza umanizzazione i passi tornano interi e identici alla griglia.
  const straight = dnbHits('twoStep', 3, { humanize: false });
  assert.ok(straight.every((hit) => Number.isInteger(hit.step)), 'i passi dritti hanno decimali');
  assert.throws(() => dnbHits('boh', 0), /groove sconosciuto/);
});

test('le sezioni del remix seguono il piano dichiarato', () => {
  assert.equal(dnbSectionAt(0), 'intro');
  assert.equal(dnbSectionAt(2), 'build');
  assert.equal(dnbSectionAt(4), 'a');
  assert.equal(dnbSectionAt(12), 'b');
  assert.equal(dnbSectionAt(16), 'break');
  assert.equal(dnbSectionAt(18), 'build');
  assert.equal(dnbSectionAt(20), 'drop');
  assert.equal(dnbSectionAt(99), 'drop');
  assert.equal(dnbSectionAt(-3), 'intro');
});

/* ---------- l'arrangiamento ---------- */

test('il remix è il tema su un altro passo, non un altro pezzo', () => {
  const theme = homeTheme();
  const remix = homeThemeDnb();
  assert.equal(remix.bpm, DNB_BPM);
  assert.equal(remix.bars, theme.bars, 'il remix deve avere le stesse battute');
  const expected = (remix.bars * 4 * 60) / DNB_BPM;
  assert.ok(Math.abs(remix.duration - expected) < 0.01, `durata: ${remix.duration} contro ${expected}`);
  assert.ok(remix.duration < theme.duration * 0.55, 'il remix deve correre più del doppio');

  // Stesse altezze: l'insieme delle note del tema deve stare dentro il remix
  // (una trasposizione di ottava è ammessa, il contrappunto no).
  const pitches = (track, shift = 0) => new Set(track.events.map((event) => event.midi + shift));
  const themePitches = pitches(theme);
  const remixPitches = pitches(remix);
  const covered = [...themePitches].filter((midi) => remixPitches.has(midi));
  assert.ok(covered.length / themePitches.size > 0.5, `altezze in comune: ${covered.length} su ${themePitches.size}`);
});

test('ogni evento è suonabile: tempo, durata, nota e velocity nella scala', () => {
  const remix = homeThemeDnb();
  assert.ok(remix.events.length > 700, `eventi: ${remix.events.length}`);
  let previous = -1;
  for (const event of remix.events) {
    assert.ok(Number.isFinite(event.time) && event.time >= 0, `tempo non valido: ${event.time}`);
    assert.ok(event.time >= previous, 'gli eventi non sono in ordine');
    previous = event.time;
    assert.ok(Number.isFinite(event.midi) && event.midi >= 0 && event.midi <= 127, `nota fuori MIDI: ${event.midi}`);
    assert.ok(event.duration >= 0.02, `durata troppo corta: ${event.duration}`);
    assert.ok(event.velocity > 0 && event.velocity <= 1, `velocity fuori scala: ${event.velocity}`);
    assert.ok(['drums', 'bass', 'keys', 'lead'].includes(event.instrument), `strumento: ${event.instrument}`);
  }
});

test('le quattro parti ci sono e la batteria suona il genere', () => {
  const remix = homeThemeDnb();
  const counts = remix.events.reduce((map, event) => map.set(event.instrument, (map.get(event.instrument) ?? 0) + 1), new Map());
  for (const part of ['drums', 'bass', 'keys', 'lead']) {
    assert.ok((counts.get(part) ?? 0) > 20, `${part}: ${counts.get(part) ?? 0} eventi`);
  }
  // Il sub rolla in sedicesimi: molte note di basso corte, non due lunghe.
  const bass = remix.events.filter((event) => event.instrument === 'bass');
  const short = bass.filter((event) => event.duration < 0.25).length;
  assert.ok(short > bass.length * 0.4, `basso: ${short} note corte su ${bass.length}`);
  // Le due sezioni più lunghe suonano due groove diversi.
  const kicksInA = dnbHits('twoStep', 4).length;
  const kicksInB = dnbHits('rolling', 12).length;
  assert.notEqual(kicksInA, kicksInB, 'due passi e rolling suonano uguali');
});

test('il remix è deterministico e accetta un altro numero di battute', () => {
  assert.deepEqual(homeThemeDnb(), homeThemeDnb());
  const short = homeThemeDnb({ bars: 8 });
  assert.equal(short.bars, 8);
  assert.ok(short.duration < 44, `durata di otto battute: ${short.duration}`);
  assert.ok(short.events.every((event) => event.time < short.duration + 1));
});

/* ---------- aggancio al gioco ---------- */

test('il motore e il ponte conoscono il remix, e il pannello lo suona', () => {
  const engine = read('./src/audio-engine.js');
  assert.match(engine, /homeThemeDnb,/);
  assert.match(engine, /playMenuRemix\(\{ bars = 32, bpm = 174, root = 45/);
  const bridge = read('./src/audio-bridge.js');
  assert.match(bridge, /menuRemix\(on = true\)/);
  assert.match(bridge, /this\.wantMenu = false;/);
  assert.match(bridge, /this\.engine\.playMenuRemix\?\.\(\)/);
  const main = read('./src/main.js');
  assert.match(main, /spec\.kind === 'remix'/);
  assert.match(main, /audioBridge\.menuRemix\(true\)/);
  // L'alias storico del vecchio loop non deve tornare: il tema ha un nome solo.
  assert.ok(!engine.includes('liquidDnbLoop') && !read('./src/audio-arranger.js').includes('liquidDnbLoop'));
});

console.log(`\n${passed} test del remix drum and bass passati`);
