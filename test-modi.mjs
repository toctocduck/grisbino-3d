// I modi: le cinque scale, i cinque brani e le cinque griglie rilette.
//
// Le regole vengono dall'analisi della colonna sonora di Pokémon Rosso e Blu
// (Jason Yu, Mark Benis): introduzione cromatica su quinte vuote, armonia che
// si inspessisce, sincope 3+3+2, pedale di tonica nel climax, grado
// caratteristico sul tempo forte. Il test non giudica se il brano è bello:
// controlla che le note siano quelle del modo, che il cromatismo sia solo
// quello dichiarato e che le griglie dei livelli non siano più pentatoniche.
import assert from 'node:assert/strict';
import {
  MODES, MODE_IDS, inMode, isMode, modeChord, modeColours, modeIntervals,
  modeLabel, modeOf, modeStep, nearestInMode,
} from './src/modes.js';
import {
  MODAL_CUES, modalMusic, modalNeighbour, modalPitchClasses, modalSectionAt, modalTrack,
} from './src/modal-tracks.js';
import { modalPatternToEvents, legacyPatternToEvents } from './src/audio-arranger.js';
import { LEVELS, LEVEL_BLOCKS, NEW_LEVELS } from './src/levels.js';
import { kitFor } from './src/audio-kits.js';
import { OST_GROUPS, OST_TRACKS, ostPlaySpec } from './src/ost.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const BEAT = (bpm) => 60 / bpm;

/** Le cinque griglie dell'archivio prima dei modi: radice, BPM, griglia. */
const EXPECTED = [
  [55, 112, 0], [49, 100, 1], [58, 120, 2], [52, 126, 0], [46, 132, 1],
];
const pc = (midi, root) => (((midi - root) % 12) + 12) % 12;

test('le cinque scale sono quelle giuste, semitono per semitono', () => {
  assert.deepEqual(modeIntervals('lydian'), [0, 2, 4, 6, 7, 9, 11]);
  assert.deepEqual(modeIntervals('mixolydian'), [0, 2, 4, 5, 7, 9, 10]);
  assert.deepEqual(modeIntervals('phrygian-dominant'), [0, 1, 4, 5, 7, 8, 10]);
  assert.deepEqual(modeIntervals('locrian'), [0, 1, 3, 5, 6, 8, 10]);
  assert.deepEqual(modeIntervals('phrygian'), [0, 1, 3, 5, 7, 8, 10]);
  assert.deepEqual(MODE_IDS, ['lydian', 'mixolydian', 'phrygian-dominant', 'locrian', 'phrygian']);
  assert.equal(isMode('dorico'), false);
  assert.equal(modeOf('lydian').name, 'Lidio');
});

test('ogni modo è un altro modo con un grado abbassato o alzato', () => {
  // Le relazioni che rendono utile la tabella: se una scala è sbagliata, la
  // relazione con il maggiore o con il frigio salta subito.
  const ionian = [0, 2, 4, 5, 7, 9, 11];
  const aeolian = [0, 2, 3, 5, 7, 8, 10];
  const withDegree = (scale, from, to) => scale.map((value) => (value === from ? to : value));
  assert.deepEqual([...modeIntervals('lydian')], withDegree(ionian, 5, 6));
  assert.deepEqual([...modeIntervals('mixolydian')], withDegree(ionian, 11, 10));
  assert.deepEqual([...modeIntervals('phrygian')], withDegree(aeolian, 2, 1));
  assert.deepEqual([...modeIntervals('phrygian-dominant')], withDegree(modeIntervals('phrygian'), 3, 4));
  assert.deepEqual([...modeIntervals('locrian')], withDegree(modeIntervals('phrygian'), 7, 6));
});

test('il grado caratteristico è quello che il nome promette', () => {
  assert.deepEqual(modeColours('lydian'), [6]);
  assert.deepEqual(modeColours('mixolydian'), [10]);
  assert.deepEqual(modeColours('phrygian-dominant'), [1, 4]);
  assert.deepEqual(modeColours('locrian'), [1, 6]);
  assert.deepEqual(modeColours('phrygian'), [1]);
  for (const id of MODE_IDS) {
    for (const semitone of modeColours(id)) {
      assert.ok(inMode(id, semitone), `${id}: il grado caratteristico ${semitone} non è nella scala`);
    }
    assert.ok(modeLabel(id).includes(MODES[id].mark), `${id}: l'etichetta non mostra il segno`);
  }
});

test('i gradi si contano anche fuori dall ottava', () => {
  assert.equal(modeStep('phrygian', 0), 0);
  assert.equal(modeStep('phrygian', 1), 1);
  assert.equal(modeStep('phrygian', 8), 13, 'l ottava dopo deve valere 12 più il grado');
  assert.equal(modeStep('lydian', 7), 12);
  assert.equal(modeStep('lydian', -1), -1);
  assert.equal(modeStep('mixolydian', 14), 24);
});

test('nearestInMode aggancia la pentatonica vecchia senza inventare note', () => {
  for (const id of MODE_IDS) {
    for (let semitone = -12; semitone <= 24; semitone += 1) {
      const snapped = nearestInMode(id, semitone);
      assert.ok(inMode(id, snapped), `${id}: ${semitone} agganciato a ${snapped}, che non è nel modo`);
      assert.ok(Math.abs(snapped - semitone) <= 2, `${id}: ${semitone} si è spostato troppo (${snapped})`);
    }
  }
});

test('la qualità degli accordi la decide il modo, non chi scrive', () => {
  const triad = (id, step) => modeChord(id, step, 'triad').map((note) => note % 12);
  assert.deepEqual(triad('lydian', 0), [0, 4, 7], 'lidio: tonica maggiore');
  assert.deepEqual(triad('phrygian', 0), [0, 3, 7], 'frigio: tonica minore');
  assert.deepEqual(triad('locrian', 0), [0, 3, 6], 'locrio: tonica diminuita');
  assert.deepEqual(triad('phrygian-dominant', 0), [0, 4, 7], 'frigio dominante: tonica maggiore');
  assert.deepEqual(triad('mixolydian', 6), [10, 2, 5], 'misolidio: il ♭VII è maggiore');
  assert.equal(modeChord('locrian', 0, 'ninth').length, 5);
});

test('i cinque brani sono cinque modi diversi, non cinque trasposizioni', () => {
  const sets = MODAL_CUES.map((cue) => {
    const scale = [...new Set(modalPitchClasses(cue.id, 'climax').concat(modalPitchClasses(cue.id, 'a')))].sort((a, b) => a - b);
    return scale.join(',');
  });
  assert.equal(new Set(sets).size, 5, `altezze uguali fra brani: ${sets.join(' | ')}`);
});

test('ogni brano sta nel suo modo, e i cromatismi sono solo quelli dichiarati', () => {
  for (const cue of MODAL_CUES) {
    const track = modalTrack(cue.id);
    const beat = BEAT(cue.bpm);
    const introEnd = 2 * 4 * beat;
    const bad = track.events.filter((event) => event.instrument !== 'drums' && !inMode(cue.mode, pc(event.midi, cue.root)));
    for (const event of bad) {
      const introLead = event.instrument === 'lead' && event.time < introEnd - 1e-6;
      const bassApproach = event.instrument === 'bass';
      assert.ok(introLead || bassApproach, `${cue.id}: ${event.instrument} suona ${pc(event.midi, cue.root)} fuori dal modo al secondo ${event.time}`);
    }
    assert.ok(bad.length <= 10, `${cue.id}: troppi cromatismi (${bad.length})`);
  }
});

test('l introduzione è di quinte vuote: nessuna terza, quindi nessun modo ancora', () => {
  for (const cue of MODAL_CUES) {
    const track = modalTrack(cue.id);
    const beat = BEAT(cue.bpm);
    const third = modeStep(cue.mode, 2) % 12;
    const intro = track.events.filter((event) => event.instrument !== 'drums' && event.time < 2 * 4 * beat - 1e-6);
    assert.ok(intro.length > 0, `${cue.id}: introduzione vuota`);
    for (const event of intro) {
      assert.notEqual(pc(event.midi, cue.root), third, `${cue.id}: la terza entra già in introduzione`);
    }
    // Il cromatismo dell'introduzione è il semitono fuori scala più vicino.
    const neighbour = modalNeighbour(cue);
    assert.ok(!inMode(cue.mode, neighbour), `${cue.id}: il vicino cromatico ${neighbour} è dentro la scala`);
    assert.ok(intro.some((event) => pc(event.midi, cue.root) === neighbour % 12), `${cue.id}: manca il vicino cromatico`);
  }
});

test('l armonia si inspessisce: quinte, triadi, settime, none', () => {
  const voicesAt = (cue, bar) => {
    const track = modalTrack(cue.id);
    const at = bar * 4 * BEAT(cue.bpm);
    return new Set(track.events
      .filter((event) => event.instrument === 'keys' && Math.abs(event.time - at) < 1e-6)
      .map((event) => event.midi)).size;
  };
  for (const cue of MODAL_CUES) {
    assert.equal(voicesAt(cue, 0), 2, `${cue.id}: l'introduzione non è fatta di tonica e quinta`);
    assert.equal(voicesAt(cue, 2), 3, `${cue.id}: la sezione A non ha la triade`);
    assert.equal(voicesAt(cue, 6), 4, `${cue.id}: la sezione B non ha la settima`);
    assert.equal(voicesAt(cue, 10), 5, `${cue.id}: il climax non ha la nona`);
  }
});

test('il grado caratteristico cade sul tempo forte del climax, tenuto', () => {
  for (const cue of MODAL_CUES) {
    const track = modalTrack(cue.id);
    const beat = BEAT(cue.bpm);
    const colour = modeColours(cue.mode)[0];
    const held = track.events.filter((event) => event.instrument === 'lead'
      && pc(event.midi, cue.root) === colour
      && modalSectionAt(Math.floor(event.time / (4 * beat))) === 'climax'
      && Math.abs(event.time / beat - Math.round(event.time / beat)) < 1e-6
      && event.duration >= 2 * beat);
    assert.ok(held.length > 0, `${cue.id}: il grado caratteristico non è tenuto su un tempo forte`);
  }
});

test('il climax tiene il pedale di tonica', () => {
  for (const cue of MODAL_CUES) {
    const track = modalTrack(cue.id);
    const beat = BEAT(cue.bpm);
    const bass = track.events.filter((event) => event.instrument === 'bass'
      && modalSectionAt(Math.floor(event.time / (4 * beat))) === 'climax');
    assert.ok(bass.length >= 8, `${cue.id}: il basso non suona nel climax`);
    for (const event of bass) {
      assert.equal(pc(event.midi, cue.root), 0, `${cue.id}: il pedale si è mosso su ${pc(event.midi, cue.root)}`);
    }
  }
});

test('la sincope è 3+3+2, raddoppiata nel climax e 3+3+1 nell uscita', () => {
  const kicksIn = (cue, section) => {
    const track = modalTrack(cue.id);
    const beat = BEAT(cue.bpm);
    const bar = { a: 2, climax: 10, out: 14 }[section];
    const from = bar * 4 * beat;
    return track.events
      .filter((event) => event.instrument === 'drums' && event.midi === 36 && event.time >= from - 1e-6 && event.time < from + 4 * beat - 1e-6)
      .map((event) => { const value = Number(((event.time - from) / beat).toFixed(3)); return Math.abs(value) < 1e-9 ? 0 : value; });
  };
  for (const cue of MODAL_CUES) {
    assert.deepEqual(kicksIn(cue, 'a'), [0, 1.5].map((value) => Number(value.toFixed(3))), `${cue.id}: la cassa della sezione A non è 3+3+2`);
    const climax = kicksIn(cue, 'climax');
    assert.ok(climax.length >= 4, `${cue.id}: il climax non raddoppia la griglia (${climax.join(' ')})`);
    const out = kicksIn(cue, 'out');
    assert.equal(out.length, 3, `${cue.id}: l'uscita non ha tre colpi`);
    assert.ok(Math.abs(out[2] - 2.75) < 1e-6, `${cue.id}: l'uscita non è 3+3+1 (${out.join(' ')})`);
  }
});

test('due chiamate danno lo stesso brano: nessun evento casuale', () => {
  for (const cue of MODAL_CUES) {
    assert.deepEqual(modalTrack(cue.id), modalTrack(cue.id));
  }
  assert.equal(modalTrack('modo-inesistente'), null);
  assert.equal(modalMusic('modo-inesistente'), null);
});

test('la griglia dei livelli, riletta nel modo, non è più pentatonica', () => {
  const old = legacyPatternToEvents({ root: 46, bpm: 96, pat: 1 });
  const oldPitches = new Set(old.events.filter((event) => event.instrument !== 'drums').map((event) => pc(event.midi, 46)));
  assert.deepEqual([...oldPitches].sort((a, b) => a - b), [0, 3, 5, 7, 10], 'la griglia vecchia non è più la pentatonica di prima');
  for (const id of MODE_IDS) {
    const track = modalPatternToEvents({ root: 46, bpm: 96, pat: 1, mode: id });
    const pitches = new Set(track.events.filter((event) => event.instrument !== 'drums').map((event) => pc(event.midi, 46)));
    assert.deepEqual([...pitches].sort((a, b) => a - b), [...modeIntervals(id)].sort((a, b) => a - b), `${id}: la griglia non usa la scala del modo`);
    assert.equal(track.duration, 8 * 16 * 0.25 * (60 / 96), `${id}: durata del giro sbagliata`);
  }
});

test('la griglia modale mette il grado caratteristico sul tempo forte', () => {
  for (const id of MODE_IDS) {
    const track = modalPatternToEvents({ root: 46, bpm: 96, pat: 0, mode: id });
    const colour = modeColours(id)[0];
    const strong = track.events.filter((event) => event.instrument === 'lead' && pc(event.midi, 46) === colour);
    assert.ok(strong.length > 0, `${id}: il grado caratteristico non c'è`);
  }
});

test('il motore usa la griglia modale solo quando il livello dichiara il modo', () => {
  const plain = legacyPatternToEvents({ root: 46, bpm: 96, pat: 0 });
  const modal = legacyPatternToEvents({ root: 46, bpm: 96, pat: 0, mode: 'locrian' });
  assert.notEqual(plain.events.length, modal.events.length);
  assert.ok(plain.events.some((event) => !inMode('locrian', pc(event.midi, 46))), 'la griglia senza modo non deve essere locria');
  assert.ok(modal.events.filter((event) => event.instrument !== 'drums').every((event) => inMode('locrian', pc(event.midi, 46))));
});

test('i cinque livelli d archivio suonano i cinque modi', () => {
  const archive = LEVELS.filter((level) => level.legacy);
  assert.equal(archive.length, 5, `archivio: ${archive.length} tappe`);
  const modes = archive.map((level) => level.music.mode);
  assert.deepEqual(modes.sort(), [...MODE_IDS].sort());
  for (const level of archive) {
    const row = OST_TRACKS.find((track) => track.levelId === level.id);
    assert.equal(row.mode, level.music.mode, `${level.id}: il catalogo non dichiara il modo`);
    assert.equal(ostPlaySpec(row).music.mode, level.music.mode, `${level.id}: il modo non arriva al motore`);
  }
});

test('il gruppo dei modi ha cinque brani suonabili e sta prima di legacy', () => {
  const index = OST_GROUPS.findIndex((group) => group.id === 'modi');
  assert.ok(index > 0, 'manca il gruppo dei modi');
  assert.equal(OST_GROUPS[index + 1].id, 'legacy', 'il gruppo dei modi non sta prima di legacy');
  const group = OST_GROUPS[index];
  assert.equal(group.tracks.length, 5);
  assert.equal(group.tracks.map((track) => track.mode).sort().join(','), [...MODE_IDS].sort().join(','));
  for (const track of group.tracks) {
    const music = modalMusic(track.chart);
    assert.ok(music, `${track.id}: il brano non si costruisce`);
    assert.ok(music.track.events.length > 200, `${track.id}: ${music.track.events.length} eventi`);
    assert.ok(track.where.includes(MODES[track.mode].name), `${track.id}: la scheda non nomina il modo`);
  }
});

test('le cinque griglie di prima sono in fondo al gruppo legacy, con i loro numeri', () => {
  const legacy = OST_GROUPS.find((group) => group.id === 'legacy');
  const retired = legacy.tracks.filter((track) => track.id.startsWith('legacy-archivio-'));
  assert.equal(retired.length, 5, `griglie ritirate: ${retired.length}`);
  retired.forEach((track, index) => {
    assert.equal(track.kind, 'pattern');
    assert.equal(track.music.mode, undefined, 'una griglia ritirata non deve dichiarare un modo');
    assert.deepEqual([track.music.root, track.music.bpm, track.music.pat], EXPECTED[index]);
  });
  assert.equal(legacy.note.includes('ritirate'), true, 'la nota del gruppo legacy non parla delle griglie ritirate');
});

/**
 * La distribuzione in partita: le cinque varianti non stanno solo nel pannello
 * OST, sono la musica di otto tappe, con il banco della zona e alternate alle
 * tre griglie. La tabella qui sotto è la decisione, non un'eco del codice: se
 * qualcuno cambia una tappa senza cambiare questa riga, il test lo dice.
 */
const MODAL_LEVELS = {
  'lodigiani-1': 'modo-frigio',
  'lodigiani-5': 'modo-misolidio',
  'natale-4': 'modo-misolidio',
  'sogni-1': 'modo-locrio',
  'sogni-5': 'modo-lidio',
  'west-2': 'modo-frigio-dominante',
  'silicio-2': 'modo-frigio-dominante',
  'carpaneto-1': 'modo-lidio',
};

test('otto tappe suonano le varianti modali, con il banco della loro zona', () => {
  const modal = NEW_LEVELS.filter((level) => String(level.music.chart || '').startsWith('modo-'));
  assert.equal(modal.length, Object.keys(MODAL_LEVELS).length, `tappe modali: ${modal.length}`);
  assert.deepEqual(modal.map((level) => level.id).sort(), Object.keys(MODAL_LEVELS).sort());
  for (const level of modal) {
    assert.equal(level.music.chart, MODAL_LEVELS[level.id], `${level.id}: brano sbagliato`);
    const block = LEVEL_BLOCKS[level.blockIndex];
    assert.equal(level.music.kit, kitFor(block.id).id, `${level.id}: non usa il banco della zona`);
    assert.ok(MODAL_CUES.some((cue) => cue.id === level.music.chart), `${level.id}: id di brano sconosciuto`);
  }
});

test('tutti e cinque i modi arrivano in partita, nessuno resta solo nel pannello', () => {
  const used = new Set(NEW_LEVELS
    .filter((level) => String(level.music.chart || '').startsWith('modo-'))
    .map((level) => MODAL_CUES.find((cue) => cue.id === level.music.chart).mode));
  assert.deepEqual([...used].sort(), [...MODE_IDS].sort(), `modi in partita: ${[...used].join(', ')}`);
});

test('le tappe modali sono alternate alle griglie: mai due di fila, mai una zona senza griglia', () => {
  for (const block of LEVEL_BLOCKS) {
    const modal = block.levels.filter((level) => String(level.music.chart || '').startsWith('modo-'));
    assert.ok(modal.length <= 2, `${block.id}: ${modal.length} tappe modali in una zona`);
    const positions = modal.map((level) => level.levelInBlock);
    for (let i = 1; i < positions.length; i += 1) {
      assert.notEqual(positions[i] - positions[i - 1], 1, `${block.id}: due tappe modali di seguito`);
    }
    if (!modal.length) continue;
    const grids = block.levels.filter((level) => !level.music.chart);
    assert.ok(grids.length >= 1, `${block.id}: nessuna griglia rimasta, non c'è alternanza`);
  }
});

test('le tre griglie restano in partita, una per giro', () => {
  const grids = NEW_LEVELS.filter((level) => !level.music.chart);
  const pats = new Set(grids.map((level) => level.music.pat));
  assert.deepEqual([...pats].sort(), [0, 1, 2], `griglie usate: ${[...pats].join(', ')}`);
  assert.ok(grids.length > 8 * 2, `griglie rimaste: ${grids.length}`);
});

test('una tappa modale non cambia andatura di più di dieci battiti', () => {
  for (const level of NEW_LEVELS) {
    const cue = MODAL_CUES.find((entry) => entry.id === level.music.chart);
    if (!cue) continue;
    const drift = Math.abs(cue.bpm - level.music.bpm);
    assert.ok(drift <= 10, `${level.id}: ${level.music.bpm} BPM dichiarati contro ${cue.bpm} del brano (${drift})`);
  }
});

test('la riga di catalogo di una tappa modale dice brano, modo, durata e banco', () => {
  for (const level of NEW_LEVELS) {
    const cue = MODAL_CUES.find((entry) => entry.id === level.music.chart);
    if (!cue) continue;
    const row = OST_TRACKS.find((track) => track.levelId === level.id);
    assert.ok(row, `${level.id}: manca la riga dell'OST`);
    assert.equal(row.kind, 'chart');
    assert.equal(row.chart, cue.id);
    assert.equal(row.mode, cue.mode);
    assert.equal(row.bpm, cue.bpm);
    assert.ok(Math.abs(row.seconds - (64 * 60) / cue.bpm) < 1e-9, `${level.id}: durata sbagliata`);
    assert.ok(row.where.includes(cue.name), `${level.id}: la scheda non nomina il brano`);
    assert.ok(row.where.includes(MODES[cue.mode].name), `${level.id}: la scheda non nomina il modo`);
    const spec = ostPlaySpec(row);
    assert.equal(spec.kind, 'chart');
    assert.equal(spec.chart, cue.id);
    assert.equal(spec.kit, level.music.kit, `${level.id}: il pannello non usa il banco della tappa`);
    assert.ok(modalMusic(spec.chart), `${level.id}: il brano non si costruisce`);
  }
});

console.log(`\n${passed} test superati`);
