// Il campione del colpo di Povia: il WAV arriva dentro il codice come base64,
// quindi qui si controlla che i byte siano davvero un WAV mono 24 kHz 16 bit,
// che il volume resti sotto il fondo scala, che la provenienza sia scritta nei
// crediti e che il colpo in gioco chieda il campione prima della sintesi.
import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';
import { Sound } from './src/audio.js';
import { SHOT_SAMPLES, SAMPLE_VOLUME_MAX, shotSampleFor, sampleById, allShotSamples, sampleBytes } from './src/shot-samples.js';
import { CREDITS } from './src/credits.js';
import { shotFor } from './src/projectiles.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));

const povia = SHOT_SAMPLES.povia;

test('il campione di Povia è un WAV vero, mono 24 kHz 16 bit', () => {
  const bytes = Buffer.from(povia.base64, 'base64');
  assert.ok(bytes.length > 20000, `campione troppo corto: ${bytes.length} byte`);
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 12), 'WAVE');
  assert.equal(bytes.toString('ascii', 12, 16), 'fmt ');
  assert.equal(bytes.readUInt16LE(20), 1, 'non è PCM');
  assert.equal(bytes.readUInt16LE(22), povia.channels, 'canali dichiarati e reali diversi');
  assert.equal(bytes.readUInt32LE(24), povia.rate, 'frequenza dichiarata e reale diversa');
  assert.equal(bytes.readUInt16LE(34), povia.bits, 'profondità dichiarata e reale diversa');
  assert.equal(bytes.readUInt32LE(4) + 8 <= bytes.length + 2, true, 'RIFF e file non tornano');
  const frames = bytes.readUInt32LE(40) / (povia.channels * (povia.bits / 8));
  const seconds = frames / povia.rate;
  assert.ok(Math.abs(seconds - povia.seconds) < 0.02, `durata: ${seconds.toFixed(3)} s su ${povia.seconds} dichiarati`);
  assert.equal(povia.mime, 'audio/wav');
});

test('il campione suona sotto il fondo scala e non copre la musica', () => {
  assert.ok(povia.volume > 0 && povia.volume < 1, `volume: ${povia.volume}`);
  assert.ok(povia.volume <= SAMPLE_VOLUME_MAX, 'volume oltre il tetto del banco');
  assert.equal(SAMPLE_VOLUME_MAX < 1, true, 'il tetto deve lasciare margine');
  assert.ok(povia.volume <= 0.6, `un attacco a ${povia.volume} è troppo forte`);
});

test('il banco dei campioni sa a chi appartiene cosa', () => {
  assert.equal(povia.shot, 'povia');
  assert.equal(povia.owner, 'Povia');
  assert.equal(povia.id, 'povia-acuto');
  assert.equal(shotSampleFor('Povia'), povia);
  assert.equal(shotSampleFor('povia'), povia);
  assert.equal(sampleById('povia-acuto'), povia);
  assert.equal(allShotSamples().length, Object.keys(SHOT_SAMPLES).length);
  for (const name of ['Grisbino', 'Alex', 'Matteo', '', null, undefined]) {
    assert.equal(shotSampleFor(name), null, `${name}: non deve avere campioni`);
  }
  // Ogni campione appartiene a un colpo che esiste davvero.
  for (const sample of allShotSamples()) {
    assert.equal(shotFor(sample.owner), shotFor(sample.shot), `${sample.id}: colpo inesistente`);
    assert.ok(sample.base64.length > 100, `${sample.id}: base64 vuoto`);
    assert.equal(sampleBytes(sample), Buffer.from(sample.base64, 'base64').length);
  }
});

test('la provenienza è dichiarata: autore, Freesound, CC0 e modifiche', () => {
  const credit = povia.credit;
  assert.equal(credit.author, 'maurolupo');
  assert.equal(credit.license, 'CC0 1.0');
  assert.match(credit.url, /^https:\/\/freesound\.org\/people\/maurolupo\/sounds\/213258\/$/);
  assert.ok(credit.title.length > 3, 'campione senza titolo');
  assert.ok(credit.edited.length > 20, 'campione senza nota sulle modifiche');
  assert.match(credit.edited, /mono|kHz|volume/i, 'la modifica non dice cosa è stato cambiato');
  for (const sample of allShotSamples()) {
    assert.ok(sample.credit?.url && sample.credit?.license && sample.credit?.author, `${sample.id}: credito incompleto`);
  }
});

test('i titoli di coda nominano il campione e la sua licenza', () => {
  const lines = CREDITS.sections.find((section) => /Musica e suoni/.test(section.title))?.lines || [];
  const all = lines.join(' ');
  assert.ok(all.includes('maurolupo'), 'manca l’autore del campione');
  assert.ok(all.includes('Freesound'), 'manca la fonte');
  assert.ok(all.includes('213258'), 'manca il numero del suono originale');
  assert.ok(all.includes('CC0 1.0'), 'manca la licenza');
  assert.ok(/Povia|piccione/.test(all), 'il campione non è ricondotto al colpo');
  assert.ok(all.includes('0,489'), 'manca la durata del ritaglio');
});

test('il suono decodifica una volta sola e resta sulla sintesi se non può', () => {
  const source = read('./src/audio.js');
  assert.ok(source.includes('decodeAudioData'), 'nessuna decodifica del WAV');
  assert.ok(source.includes('this.samples = new Map()'), 'nessuna cache dei campioni');
  assert.ok(source.includes('if (ready) return ready;'), 'il campione viene decodificato più volte');
  assert.equal(source.includes('fetch('), false, 'il campione non si scarica da un server');
  for (const method of ['decodeSample', 'preloadSample', 'playSample']) {
    assert.equal(typeof Sound.prototype[method], 'function', `manca Sound.${method}`);
  }
  // Contesto assente, campione assente o muto: falso, e il gioco resta in piedi.
  const sound = new Sound();
  assert.equal(sound.preloadSample(povia), false, 'senza contesto non si precarica');
  assert.equal(sound.playSample(povia), false, 'senza contesto non si suona');
  assert.equal(sound.playSample(null), false);
  sound.muted = true;
  assert.equal(sound.playSample(povia), false, 'muto vuol dire muto');
  assert.equal(sound.decodeSample({ id: 'x', base64: '' }), null);
});

test('il colpo di Povia chiede il campione, la sintesi resta il ripiego', () => {
  const combat = read('./src/main/combat.js');
  assert.ok(combat.includes("import { shotSampleFor } from '../shot-samples.js'"), 'combat.js non conosce i campioni');
  assert.ok(combat.includes('audio.preloadSample?.(shotSampleFor(owner))'), 'l’arma non precarica il campione');
  assert.match(combat, /const sample = shotSampleFor\(name\);/, 'lo sparo non cerca il campione');
  assert.match(combat, /if \(!\(sample && audio\.playSample\?\.\(sample\)\)\) audio\.sfx\('throw'\);/, 'la sintesi non è più il ripiego');
  const assets = read('./src/assets/povia-acuto.js');
  assert.ok(assets.includes('export const POVIA_ACUTO_WAV'), 'il base64 non è nel bundle');
  assert.ok(assets.length > 30000, 'campione incorporato sospettosamente corto');
  assert.ok(assets.includes('freesound.org'), 'il file del campione non cita la fonte');
});

console.log(`\n${passed} test sul campione del colpo superati.`);
