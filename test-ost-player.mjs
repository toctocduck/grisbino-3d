// Il player dell'OST: coda, ripetizioni, dissolvenza e modalità di loop.
//
// Qui non c'è browser né audio: il player riceve il tempo da `tick` e chiama
// callback. Si prova la regola richiesta: una traccia ripete due volte e poi
// sfuma, e ripete senza fine solo in «loop singolo». Le altre modalità
// decidono cosa succede dopo la sfumatura.

import assert from 'node:assert/strict';
import {
  OST_MODES, OST_MODE_DEFAULT, OST_PASSES, OST_FADE,
  ostMode, ostNextIndex, ostPrevIndex, ostPassSeconds, ostClock, createOstPlayer,
} from './src/ost-player.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const tracks = [
  { id: 'a', name: 'Alfa', seconds: 10 },
  { id: 'b', name: 'Beta', seconds: 10 },
  { id: 'c', name: 'Gamma', seconds: 10 },
];

function harness(mode = OST_MODE_DEFAULT, options = {}) {
  const calls = [];
  const player = createOstPlayer({
    tracks,
    mode,
    // Il caso peggiore per lo shuffle: il primo sorteggio è la traccia corrente.
    random: () => 0.99,
    ...options,
    onPlay: (track) => calls.push(['play', track.id]),
    onStop: () => calls.push(['stop']),
    onFade: (seconds) => calls.push(['fade', seconds]),
    onPass: (track, pass) => calls.push(['pass', track.id, pass]),
    onPause: () => calls.push(['pause']),
    onResume: () => calls.push(['resume']),
  });
  return { player, calls };
}

test('cinque modalità, una di serie, e un id sconosciuto non inventa niente', () => {
  assert.deepEqual(OST_MODES.map((mode) => mode.id), ['once', 'sequence', 'single', 'all', 'shuffle']);
  assert.equal(OST_MODE_DEFAULT, 'once');
  assert.equal(ostMode('single').id, 'single');
  assert.equal(ostMode('boh').id, 'once');
  assert.equal(ostMode(undefined).id, 'once');
  for (const mode of OST_MODES) {
    assert.ok(mode.label.length > 3, `etichetta corta: ${mode.id}`);
    assert.ok(mode.hint.length > 10, `spiegazione corta: ${mode.id}`);
  }
});

test('la modalità decide chi segue, e -1 vuol dire fermati', () => {
  assert.equal(ostNextIndex('once', 0, 3), -1);
  assert.equal(ostNextIndex('sequence', 0, 3), 1);
  assert.equal(ostNextIndex('sequence', 2, 3), -1);
  assert.equal(ostNextIndex('all', 2, 3), 0);
  assert.equal(ostNextIndex('single', 1, 3), 1);
  assert.notEqual(ostNextIndex('shuffle', 1, 3, () => 0.4), 1);
  assert.ok(ostNextIndex('shuffle', 1, 3, () => 0.4) >= 0);
  assert.equal(ostNextIndex('once', 0, 0), -1);
  assert.equal(ostNextIndex('sequence', -1, 3), 0);
});

test('indietro gira la lista, e in shuffle non ripete la stessa traccia', () => {
  assert.equal(ostPrevIndex('sequence', 0, 3), 2);
  assert.equal(ostPrevIndex('sequence', 2, 3), 1);
  assert.equal(ostPrevIndex('all', 0, 3), 2);
  assert.equal(ostPrevIndex('single', 1, 1), 0);
  const shuffled = ostPrevIndex('shuffle', 0, 3, () => 0);
  assert.notEqual(shuffled, 0);
  assert.ok(shuffled >= 0 && shuffled < 3);
  assert.equal(ostPrevIndex('once', 0, 0), -1);
});

test('durata del giro e orologio dei tempi', () => {
  assert.equal(ostPassSeconds({ seconds: 44.13793103448276 }), 44.13793103448276);
  assert.equal(ostPassSeconds({ seconds: 0 }), 0);
  assert.equal(ostPassSeconds({}), 0);
  assert.equal(ostPassSeconds(null), 0);
  assert.equal(ostClock(0), '0:00');
  assert.equal(ostClock(9.9), '0:09');
  assert.equal(ostClock(44.13), '0:44');
  assert.equal(ostClock(125), '2:05');
  assert.equal(ostClock(-4), '0:00');
});

test('una volta: due giri, sfuma, si ferma', () => {
  const { player, calls } = harness('once');
  player.play(0);
  assert.deepEqual(calls, [['play', 'a']]);
  player.tick(10);
  assert.deepEqual(calls.at(-1), ['pass', 'a', 2], 'il secondo giro non è partito');
  assert.equal(player.state.fading, false);
  player.tick(10);
  assert.equal(player.state.fading, true, 'manca la sfumatura dopo due giri');
  assert.deepEqual(calls.at(-1), ['fade', OST_FADE]);
  player.tick(OST_FADE);
  assert.equal(player.state.playing, false);
  assert.deepEqual(calls.at(-1), ['stop']);
  assert.equal(player.state.index, 0, 'la traccia scelta deve restare selezionata');
});

test('in sequenza passa alla traccia dopo e si ferma in fondo', () => {
  const { player, calls } = harness('sequence');
  player.play(0);
  player.tick(2 * 10);
  player.tick(OST_FADE);
  assert.deepEqual(calls.at(-1), ['play', 'b'], 'la sequenza non è avanzata');
  assert.equal(player.state.playing, true);
  player.play(2);
  player.tick(2 * 10);
  player.tick(OST_FADE);
  assert.deepEqual(calls.at(-1), ['stop'], 'in fondo alla lista deve fermarsi');
});

test('loop sequenza: in fondo riparte dalla prima', () => {
  const { player, calls } = harness('all');
  player.play(2);
  player.tick(2 * 10);
  player.tick(OST_FADE);
  assert.deepEqual(calls.at(-1), ['play', 'a']);
});

test('loop singolo: nessuna sfumatura, nessuna fine', () => {
  const { player, calls } = harness('single');
  player.play(1);
  for (let step = 0; step < 60; step += 1) player.tick(10);
  assert.equal(player.state.playing, true);
  assert.equal(player.state.fading, false);
  assert.equal(calls.some(([kind]) => kind === 'fade'), false, 'in loop singolo non si sfuma');
  assert.equal(calls.some(([kind]) => kind === 'stop'), false, 'in loop singolo non si ferma');
  assert.ok(player.state.pass > OST_PASSES, 'il conteggio dei giri non sale');
  assert.equal(player.progress().mode, 'single');
});

test('shuffle: dopo la sfumatura salta a una traccia diversa', () => {
  const { player, calls } = harness('shuffle');
  player.play(0);
  player.tick(2 * 10);
  player.tick(OST_FADE);
  const [kind, id] = calls.at(-1);
  assert.equal(kind, 'play');
  assert.notEqual(id, 'a', 'shuffle ha ripetuto la stessa traccia');
});

test('pausa e ripresa: il tempo si ferma davvero', () => {
  const { player, calls } = harness('single');
  player.play(0);
  player.tick(3);
  player.pause();
  assert.equal(player.state.paused, true);
  player.tick(50);
  assert.equal(player.progress().elapsed, 3, 'la pausa non ha fermato il tempo');
  player.toggle();
  assert.equal(player.state.paused, false);
  assert.deepEqual(calls.filter(([kind]) => kind === 'pause' || kind === 'resume'), [['pause'], ['resume']]);
});

test('il pulsante play avvia, mette in pausa e riprende', () => {
  const { player } = harness('once');
  assert.equal(player.state.playing, false);
  player.toggle();
  assert.equal(player.state.playing, true);
  assert.equal(player.state.index, 0, 'senza scelta deve partire la prima');
  player.toggle();
  assert.equal(player.state.paused, true);
  player.toggle();
  assert.equal(player.state.paused, false);
  assert.equal(player.state.playing, true);
});

test('avanti e indietro sono immediati e girano la lista', () => {
  const { player, calls } = harness('once');
  player.play(0);
  player.next();
  assert.deepEqual(calls.at(-1), ['play', 'b']);
  player.next();
  assert.deepEqual(calls.at(-1), ['play', 'c']);
  player.next();
  assert.deepEqual(calls.at(-1), ['play', 'a'], 'la fine della lista deve ripartire');
  player.back();
  assert.deepEqual(calls.at(-1), ['play', 'c'], 'indietro dalla prima deve girare in fondo');
});

test('la barra: rapporto fra 0 e 1, tempo fermo al giro, durata dichiarata', () => {
  const { player } = harness('once');
  player.play(0);
  player.tick(5);
  const half = player.progress();
  assert.equal(half.ratio, 0.5);
  assert.equal(half.elapsed, 5);
  assert.equal(half.duration, 10);
  player.tick(10);
  assert.equal(player.state.pass, 2, 'il secondo giro non è partito');
  assert.equal(player.state.fading, false, 'la sfumatura è arrivata troppo presto');
  player.tick(10);
  const full = player.progress();
  assert.equal(full.ratio, 1, 'la barra non resta piena sotto la sfumatura');
  assert.equal(full.fading, true);
  assert.equal(full.pass, 2);
  assert.equal(full.passes, OST_PASSES);
  // Una traccia senza durata non consuma tempo e non sfuma.
  const { player: bare, calls } = harness('once', { tracks: [{ id: 'x', name: 'X' }] });
  bare.play(0);
  bare.tick(1000);
  assert.equal(bare.progress().ratio, 0);
  assert.equal(calls.some(([kind]) => kind === 'fade'), false);
});

test('catalogo vuoto e indici sballati non rompono il player', () => {
  const empty = createOstPlayer({ tracks: [] });
  assert.equal(empty.play(0), null);
  assert.equal(empty.next(), null);
  assert.equal(empty.progress().id, null);
  const { player } = harness('once');
  player.play(99);
  assert.equal(player.state.index, tracks.length - 1, 'un indice oltre la lista deve fermarsi in fondo');
  player.play(-3);
  assert.equal(player.state.index, 0);
  assert.equal(player.setMode('boh'), 'once');
  assert.equal(player.select(2)?.id, 'c');
});

test('stop azzera il giro lasciando la traccia selezionata', () => {
  const { player, calls } = harness('all');
  player.play(1);
  player.tick(10);
  player.stop();
  assert.equal(player.state.playing, false);
  assert.equal(player.state.pass, 1);
  assert.equal(player.progress().elapsed, 0);
  assert.equal(player.state.index, 1);
  // Fermare quando è già fermo non chiama il motore.
  const before = calls.length;
  player.stop();
  assert.equal(calls.length, before);
});

console.log(`\n${passed} test del player OST passati`);
