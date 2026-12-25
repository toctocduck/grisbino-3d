// Il remix drum and bass del tema della home: griglia, arrangiamento, aggancio.
//
// Qui si prova la parte che in Node si può provare davvero: che i groove
// stiano nella griglia a sedici passi, che il remix sia il tema su un altro
// passo (stesse battute, stesse note, tempo diverso), che gli eventi siano
// ordinati e suonabili, e che la strada per arrivarci dal pannello OST non
// passi dal tema boom bap.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { DNB_BPM, DNB_DRUMS, DNB_GROOVES, DNB_SWING, dnbHits } from './src/dnb.js';
import { dnbSectionAt, homeTheme, homeThemeDnb } from './src/audio-arranger.js';
import { DRUM_MAP } from './src/audio-samples.js';

const read = (path) => readAll(new URL(path, import.meta.url));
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

test('il lead del remix è lo stesso motivo del tema, sugli accordi giusti', () => {
  // Il motivo copre due battute: comprimerlo in una sola lo faceva suonare
  // contro l'accordo successivo, e il lead risultava leggermente calante.
  // Qui si controlla che ogni nota del remix cada su una posizione del tema e
  // porti la stessa altezza: se qualcuno torna a schiacciarlo, questo test
  // cade prima dell'ascolto.
  const theme = homeTheme();
  const remix = homeThemeDnb();
  const leadOf = (track) => track.events.filter((event) => event.instrument === 'lead');
  const phrase = (track, event) => {
    const beat = 60 / track.bpm;
    return Math.round(((event.time / beat) % 8) * 4) / 4;
  };
  const written = new Map();
  for (const event of leadOf(theme)) {
    const at = phrase(theme, event);
    if (!written.has(at)) written.set(at, new Set());
    written.get(at).add(event.midi % 12);
  }
  assert.ok(written.size >= 5, `posizioni del motivo: ${written.size}`);
  // La seconda metà del motivo esiste: è quella che il remix comprimeva.
  assert.ok([...written.keys()].some((at) => at >= 4), 'il motivo del tema non arriva oltre il quarto battito');
  const grid = new Set([0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75, 4, 4.25, 4.5, 4.75, 5, 5.25, 5.5, 5.75, 6, 6.25, 6.5, 6.75, 7, 7.25, 7.5, 7.75]);
  for (const event of leadOf(remix)) {
    const at = phrase(remix, event);
    assert.ok(grid.has(at), `lead fuori griglia: ${at}`);
    // La coda a specchio ripete l'altezza della nota un ottavo dopo.
    const base = written.has(at) ? at : Math.round((at - 0.75) * 4) / 4;
    assert.ok(written.has(base), `posizione che il tema non ha: ${at}`);
    assert.ok(written.get(base).has(event.midi % 12), `altezza fuori dal motivo: ${event.midi} a ${at}`);
  }
  assert.ok([...leadOf(remix).map((event) => phrase(remix, event))].some((at) => at >= 4), 'il remix ha perso la seconda metà del motivo');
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
