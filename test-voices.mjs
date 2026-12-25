import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { CHARACTERS } from './src/levels.js';
import { Sound } from './src/audio.js';
import {
  CHARACTER_VOICES,
  GENDER_SHIFT,
  SPECIES,
  VOICE_KINDS,
  voiceFor,
  voiceSeed,
} from './src/voices.js';

let passed = 0;
const test = (name, callback) => { callback(); passed++; console.log(`ok ${passed} - ${name}`); };
const read = (path) => readAll(new URL(path, import.meta.url));

const names = Object.values(CHARACTERS).map((character) => character.name);

test('ogni amico e Grisbino hanno un verso, e nessun verso è orfano', () => {
  assert.equal(names.length, 30);
  for (const name of ['Grisbino', ...names]) {
    assert.ok(CHARACTER_VOICES[name], `manca il profilo vocale di ${name}`);
  }
  assert.deepEqual(Object.keys(CHARACTER_VOICES).sort(), ['Grisbino', ...names].sort());
  for (const [name, entry] of Object.entries(CHARACTER_VOICES)) {
    assert.ok(SPECIES[entry.species], `${name}: specie sconosciuta ${entry.species}`);
    assert.ok(['m', 'f', 'n'].includes(entry.gender), `${name}: genere non valido ${entry.gender}`);
  }
});

test('le specie seguono i modelli: gatti, papera, corvo, canarina, lumaca e gli altri', () => {
  const speciesOf = (name) => voiceFor(name).species;
  assert.equal(speciesOf('Grisbino'), 'cat');
  assert.equal(speciesOf('Brisé'), 'cat');
  assert.equal(speciesOf('Paolone'), 'cat');
  assert.equal(speciesOf('Joe'), 'duck');
  assert.equal(speciesOf('Luca'), 'crow');
  assert.equal(speciesOf('Susina'), 'canary');
  assert.equal(speciesOf('Padre Picchio'), 'woodpecker');
  assert.equal(speciesOf('Gian'), 'rabbit');
  assert.equal(speciesOf('Ciriaco'), 'snail');
  assert.equal(speciesOf('Didino'), 'turnip');
  assert.equal(speciesOf('Jacopo'), 'tree');
  assert.equal(speciesOf('Alexa'), 'bush');
  assert.equal(speciesOf('ChatGippitì'), 'android');
  assert.equal(speciesOf('Matteo'), 'truck');
  assert.equal(speciesOf('Alex'), 'human');
});

test('il verso cambia con la specie: testo, forma e altezza', () => {
  assert.equal(voiceFor('Brisé').text, 'mau');
  assert.equal(voiceFor('Joe').text, 'qua');
  assert.equal(voiceFor('Susina').text, 'squit');
  assert.equal(voiceFor('Alex').text, 'aaam');
  assert.equal(voiceFor('ChatGippitì').text, 'bip');
  const kinds = new Set(names.map((name) => voiceFor(name).kind));
  assert.ok(kinds.size >= 10, `troppe poche forme di verso: ${kinds.size}`);
  // Il gatto non suona come un umano né come un androide.
  assert.notEqual(voiceFor('Brisé').kind, voiceFor('Alex').kind);
  assert.notEqual(voiceFor('Brisé').kind, voiceFor('ChatGippitì').kind);
  // Ogni profilo è suonabile: altezza, durata e formanti sensati.
  for (const name of names) {
    const voice = voiceFor(name);
    assert.ok(voice.pitch >= 60 && voice.pitch <= 2600, `${name}: altezza fuori scala ${voice.pitch}`);
    assert.ok(voice.duration >= 0.1 && voice.duration <= 0.6);
    assert.equal(voice.formants.length, 2);
    assert.ok(voice.formants[0] < voice.formants[1]);
  }
});

test('le donne umane stanno sopra gli uomini, e ogni persona ha il suo timbro', () => {
  const women = Object.entries(CHARACTER_VOICES).filter(([, entry]) => entry.gender === 'f' && entry.species === 'human').map(([name]) => name);
  const men = Object.entries(CHARACTER_VOICES).filter(([, entry]) => entry.gender === 'm' && entry.species === 'human').map(([name]) => name);
  assert.deepEqual(women.sort(), ['Balthazar', 'Elena', 'Lucinda', 'Rosa', 'Sbobburza']);
  assert.ok(men.length >= 10);
  const lowestWoman = Math.min(...women.map((name) => voiceFor(name).pitch));
  const highestMan = Math.max(...men.map((name) => voiceFor(name).pitch));
  assert.ok(lowestWoman > highestMan, `registri sovrapposti: ${lowestWoman} <= ${highestMan}`);
  assert.ok(GENDER_SHIFT.f > 1.4);
  // Due uomini non hanno la stessa altezza: il nome sposta il timbro.
  const pitches = new Set(men.map((name) => voiceFor(name).pitch));
  assert.ok(pitches.size >= men.length - 1, 'troppi uomini identici');
  assert.equal(voiceSeed('Alex'), voiceSeed('Alex'));
  assert.notEqual(voiceSeed('Alex'), voiceSeed('Stefano'));
});

test('un nome sconosciuto ricade su una voce umana invece di rompere', () => {
  const voice = voiceFor('Fantasma');
  assert.equal(voice.kind, 'human');
  assert.equal(voice.text, 'aaam');
  assert.equal(voiceFor('Fantasma', { species: 'cat', gender: 'm' }).kind, 'cat');
  assert.equal(voiceFor('', undefined).kind, 'human');
  assert.equal(voiceFor(null, null).kind, 'human');
});

test('la raccolta fette usa il verso del personaggio in campo', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes("import { voiceFor } from './voices.js';"));
  assert.ok(main.includes("audio.voice?.(voiceFor(g.player?.avatar || 'Grisbino'));"));
});

test('ogni forma di verso ha la sua sintesi nel motore WebAudio', () => {
  const audio = read('./src/audio.js');
  assert.ok(audio.includes('voice(profile)'), 'manca il metodo voice');
  for (const kind of VOICE_KINDS) {
    assert.ok(audio.includes(`case '${kind}'`), `manca la sintesi per ${kind}`);
  }
  assert.ok(audio.includes("default: {"), 'gli umani vivono nel ramo default');
  assert.ok(audio.includes('lastVoiceAt'), 'manca il throttle dei versi');
});


test('tutti i versi si costruiscono su un contesto audio finto', () => {
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
    linearRampToValueAtTime() {},
  });
  class FakeContext {
    constructor() { this.currentTime = 0; this.sampleRate = 44100; this.destination = {}; this.created = 0; }
    node(extra = {}) {
      this.created += 1;
      return { connect() {}, start() {}, stop() {}, disconnect() {}, ...extra };
    }
    createOscillator() { return this.node({ frequency: param(), type: 'sine' }); }
    createGain() { return this.node({ gain: param() }); }
    createBiquadFilter() { return this.node({ frequency: param(), Q: param(), type: 'lowpass' }); }
    createBufferSource() { return this.node({ buffer: null }); }
    createBuffer() { return { getChannelData: () => new Float32Array(64) }; }
  }
  const sound = new Sound();
  const ctx = new FakeContext();
  sound.ctx = ctx;
  sound.master = ctx.createGain();
  for (const name of ['Grisbino', ...names]) {
    ctx.currentTime += 1;
    const before = ctx.created;
    assert.equal(sound.voice(voiceFor(name)), true, `${name}: verso non suonato`);
    assert.ok(ctx.created > before, `${name}: nessun nodo creato`);
  }
  // Il throttle ferma due versi nello stesso istante.
  ctx.currentTime += 1;
  sound.voice(voiceFor('Alex'));
  assert.equal(sound.voice(voiceFor('Alex')), false);
  // Senza contesto il motore non esplode.
  const dormant = new Sound();
  assert.equal(dormant.voice(voiceFor('Alex')), false);
  assert.equal(sound.voice(null), false);
});

console.log(`\n${passed} test versi superati.`);
