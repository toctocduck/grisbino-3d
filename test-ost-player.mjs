// Il player dell'OST: coda, ripetizioni e modalità di loop.
//
// Qui non c'è browser né audio: il player riceve il tempo da `tick` e chiama
// callback. Si prova la regola richiesta: una traccia suona un giro solo, senza
// dissolvenza, e ripete senza fine solo in «loop singolo». Le altre modalità
// decidono cosa succede a fine giro.

import assert from 'node:assert/strict';
import {
  OST_MODES, OST_MODE_DEFAULT, OST_PASSES, OST_FALLBACK_PASS,
  ostMode, ostNextIndex, ostPrevIndex, ostPassSeconds, ostClock, ostSeekRatio, createOstPlayer,
} from './src/ost-player.js';
import { OST_TRACKS } from './src/ost.js';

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
    onPass: (track, pass) => calls.push(['pass', track.id, pass]),
    onSeek: (track, seconds) => calls.push(['seek', track.id, seconds]),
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

test('una volta: un giro, poi si ferma senza sfumare', () => {
  assert.equal(OST_PASSES, 1, 'una traccia suona un giro solo');
  const { player, calls } = harness('once');
  player.play(0);
  assert.deepEqual(calls, [['play', 'a']]);
  player.tick(5);
  assert.equal(player.state.playing, true, 'a metà giro si suona ancora');
  assert.equal(calls.some(([kind]) => kind === 'pass'), false, 'non c è un secondo giro da annunciare');
  player.tick(5);
  assert.equal(player.state.playing, false, 'a fine giro la modalità «una volta» si ferma');
  assert.deepEqual(calls.at(-1), ['stop']);
  assert.equal(calls.some(([kind]) => kind === 'fade'), false, 'non si sfuma');
  assert.equal(player.state.index, 0, 'la traccia scelta deve restare selezionata');
  assert.equal(player.state.pass, 1);
});

test('nessuna modalità sfuma: la dissolvenza non esiste più', () => {
  for (const mode of ['once', 'sequence', 'all', 'shuffle', 'single']) {
    const { player, calls } = harness(mode);
    player.play(0);
    for (let step = 0; step < 40; step += 1) player.tick(3);
    assert.equal(calls.some(([kind]) => kind === 'fade'), false, `${mode}: è rimasta una sfumatura`);
    assert.equal('fading' in player.state, false, `${mode}: resta lo stato di sfumatura`);
    assert.equal('fade' in player.progress(), false, `${mode}: la barra espone ancora la sfumatura`);
  }
});

test('in sequenza passa alla traccia dopo a fine giro e si ferma in fondo', () => {
  const { player, calls } = harness('sequence');
  player.play(0);
  player.tick(10);
  assert.deepEqual(calls.at(-1), ['play', 'b'], 'la sequenza non è avanzata');
  assert.equal(player.state.playing, true);
  player.play(2);
  player.tick(10);
  assert.deepEqual(calls.at(-1), ['stop'], 'in fondo alla lista deve fermarsi');
});

test('loop sequenza: in fondo riparte dalla prima', () => {
  const { player, calls } = harness('all');
  player.play(2);
  player.tick(10);
  assert.deepEqual(calls.at(-1), ['play', 'a']);
});

test('in sequenza una traccia senza durata non ferma la coda', () => {
  // Il caso vero era questo: la griglia procedurale non dichiarava la durata,
  // il player non consumava tempo, e la coda restava ferma per sempre sulla
  // stessa traccia mentre l'audio continuava a girare.
  const calls = [];
  const player = createOstPlayer({
    tracks: [{ id: 'x', name: 'X' }, { id: 'y', name: 'Y', seconds: 10 }],
    mode: 'sequence',
    onPlay: (track) => calls.push(['play', track.id]),
    onFade: () => calls.push(['fade']),
    onStop: () => calls.push(['stop']),
  });
  player.play(0);
  player.tick(OST_FALLBACK_PASS);
  assert.deepEqual(calls.at(-1), ['play', 'y'], 'la coda è rimasta appesa alla traccia senza durata');
  assert.equal(player.state.playing, true);
});

test('in sequenza il catalogo vero arriva in fondo senza fermarsi', () => {
  // Le griglie procedurali sono la maggioranza delle tracce: se una sola non
  // dichiara la durata, la sequenza si pianta lì.
  const played = [];
  const player = createOstPlayer({
    tracks: OST_TRACKS,
    mode: 'sequence',
    onPlay: (track) => played.push(track.id),
    onFade: () => {},
    onStop: () => played.push('#stop'),
  });
  player.play(0);
  let steps = 0;
  while (player.state.playing && steps < 60000) { player.tick(1); steps += 1; }
  assert.equal(steps < 60000, true, 'la sequenza non è arrivata in fondo');
  assert.equal(played[0], OST_TRACKS[0].id);
  assert.equal(played.at(-1), '#stop', 'la coda non si è chiusa');
  assert.deepEqual(
    played.filter((id) => id !== '#stop'),
    OST_TRACKS.map((track) => track.id),
    'la sequenza ha saltato o ripetuto una traccia',
  );
});

test('loop singolo: nessuna fine e nessuna ripetizione doppia da annunciare', () => {
  const { player, calls } = harness('single');
  player.play(1);
  for (let step = 0; step < 60; step += 1) player.tick(10);
  assert.equal(player.state.playing, true);
  assert.equal(calls.some(([kind]) => kind === 'stop'), false, 'in loop singolo non si ferma');
  assert.equal(calls.filter(([kind, , pass]) => kind === 'pass' && pass === 2).length, 1,
    'il primo giro ripete e si conta una volta');
  assert.ok(player.state.pass > OST_PASSES, 'il conteggio dei giri non sale');
  assert.equal(player.progress().mode, 'single');
  assert.equal(player.progress().passes, 1, 'la barra dichiara un giro per traccia');
});

test('shuffle: a fine giro salta a una traccia diversa', () => {
  const { player, calls } = harness('shuffle');
  player.play(0);
  player.tick(10);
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

test('da fermo il trasporto parte dalla prima traccia, nei due versi', () => {
  // Prima «avanti» da fermo saltava la prima riga: con l'indice a -1 il salto
  // partiva da 0 e poi aggiungeva uno. Un trasporto appena aperto deve
  // cominciare dall'inizio, non dalla seconda traccia.
  const forward = harness('sequence');
  forward.player.next();
  assert.deepEqual(forward.calls.at(-1), ['play', 'a'], 'avanti da fermo ha saltato la prima traccia');
  const backward = harness('sequence');
  backward.player.back();
  assert.deepEqual(backward.calls.at(-1), ['play', 'a'], 'indietro da fermo non parte dalla prima');
});

test('in «a caso» anche l avanti sorteggia, non va in ordine', () => {
  // Il sorteggio di prova cade sempre su «c»: dalla prima traccia l'avanti in
  // ordine darebbe «b», quindi il confronto dice se ha mescolato davvero.
  const { player } = harness('shuffle');
  player.play(0);
  player.next();
  assert.equal(player.state.index, 2, 'avanti in «a caso» è andato in ordine');
  player.play(1);
  player.back();
  assert.equal(player.state.index, 2, 'indietro in «a caso» non sorteggia');
});

test('la barra: rapporto fra 0 e 1, durata dichiarata, un giro solo', () => {
  const { player } = harness('once');
  player.play(0);
  player.tick(5);
  const half = player.progress();
  assert.equal(half.ratio, 0.5);
  assert.equal(half.elapsed, 5);
  assert.equal(half.duration, 10);
  assert.equal(half.pass, 1);
  assert.equal(half.passes, OST_PASSES);
  // A fine giro «una volta» si ferma: la barra torna a zero con la traccia
  // ancora selezionata.
  player.tick(5);
  assert.equal(player.state.playing, false);
  assert.equal(player.progress().ratio, 0);
  // Una traccia senza durata non ferma la coda: dopo la durata di ripiego la
  // modalità decide, senza restare appesa per sempre.
  const { player: bare, calls: bareCalls } = harness('once', { tracks: [{ id: 'x', name: 'X' }] });
  bare.play(0);
  bare.tick(OST_FALLBACK_PASS);
  assert.equal(bare.progress().duration, OST_FALLBACK_PASS);
  assert.deepEqual(bareCalls.at(-1), ['stop']);
});

test('la barra si sposta: un clic dà un secondo, le frecce danno un rapporto', () => {
  const { player, calls } = harness('once');
  player.play(0);
  player.tick(4);
  player.seek(2.5);
  assert.equal(player.state.elapsed, 2.5, 'il salto non ha cambiato il tempo');
  assert.deepEqual(calls.at(-1), ['seek', 'a', 2.5], 'il motore non sa dove andare');
  // Il rapporto della barra: metà di dieci secondi sono cinque.
  player.seekRatio(0.5);
  assert.equal(player.state.elapsed, 5);
  assert.deepEqual(calls.at(-1), ['seek', 'a', 5]);
  // Oltre i bordi si ferma, e l'ultimo istante del giro non si tocca.
  player.seekRatio(3);
  assert.ok(player.state.elapsed <= 10, 'il cursore è uscito dal giro');
  assert.ok(player.state.elapsed > 9.9, 'la fine del giro non è raggiungibile');
  player.seekRatio(-2);
  assert.equal(player.state.elapsed, 0);
  player.seek(999);
  assert.ok(player.state.elapsed < 10, 'a durata piena il loop salterebbe alla traccia dopo');
  // Il salto non cambia la traccia, il giro né la modalità.
  assert.equal(player.state.index, 0);
  assert.equal(player.state.pass, 1);
  assert.equal(player.state.mode, 'once');
  assert.equal(player.state.playing, true, 'spostarsi non deve fermare la riproduzione');
});

test('senza traccia in riproduzione il cursore non fa niente', () => {
  const { player, calls } = harness('once');
  const before = calls.length;
  player.seek(5);
  player.seekRatio(0.5);
  assert.equal(player.state.elapsed, 0);
  assert.equal(calls.length, before, 'fermo il player non deve chiamare il motore');
  // In pausa invece si sposta: il trasporto è solo fermo, non finito.
  player.play(0);
  player.pause();
  player.seek(3);
  assert.equal(player.state.elapsed, 3);
  assert.equal(calls.at(-1)[0], 'seek');
});

test('il rapporto del clic sulla barra sta fra 0 e 1', () => {
  assert.equal(ostSeekRatio(0, 0, 200), 0);
  assert.equal(ostSeekRatio(100, 0, 200), 0.5);
  assert.equal(ostSeekRatio(200, 0, 200), 1);
  assert.equal(ostSeekRatio(250, 0, 200), 1, 'oltre il bordo destro');
  assert.equal(ostSeekRatio(-10, 0, 200), 0, 'oltre il bordo sinistro');
  assert.equal(ostSeekRatio(150, 100, 200), 0.25, 'barra che comincia a metà schermo');
  assert.equal(ostSeekRatio(50, 0, 0), 0, 'una barra senza larghezza non divide per zero');
  assert.equal(ostSeekRatio('boh', 0, 200), 0);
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
  player.tick(4);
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
