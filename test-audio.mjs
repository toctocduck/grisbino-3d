import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { buildSampleBank, DRUM_MAP } from './src/audio-samples.js';
import {
  LEGACY_PATTERNS,
  homeSectionAt,
  homeTheme,
  legacyPatternToEvents,
  midiToEvents,
  routeForTrack,
} from './src/audio-arranger.js';
import { BOOM_BAP_BPM, BOOM_BAP_SWING, DRUM_GLYPHS, GROOVES, GROOVE_DRUMS, boomBapHits } from './src/boom-bap.js';
import { createAudioEngine } from './src/audio-engine.js';
import { midiChartMusic } from './src/midi-charts.js';
import { audioBridge } from './src/audio-bridge.js';

let passed = 0;
const test = async (name, callback) => {
  await callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
};
const read = (path) => readAll(new URL(path, import.meta.url));

/* ---------- finto Tone.js: registra le chiamate, non suona ---------- */

function makeFakeTone(sampleRate = 44100) {
  const log = { synths: [], synthsCreated: [], distortions: [], samplers: [], players: [], filters: [], voices: [], buffers: [], created: [], analysers: [], started: 0 };

  class FakeNode {
    constructor() {
      this.disposed = 0;
      this.gain = { value: 0, rampTo: (v) => { this.gain.value = v; } };
      this.frequency = { value: 16000, rampTo: (v) => { this.frequency.value = v; } };
      this.volume = { value: 0 };
      this.wet = { value: 0 };
    }
    connect(next) { return next; }
    chain(...nodes) { return nodes[nodes.length - 1]; }
    dispose() { this.disposed += 1; }
  }
  class FakeSynth extends FakeNode {
    constructor(options = {}) {
      super();
      this.oscillator = { type: options?.oscillator?.type ?? 'sine' };
      this.filter = {
        frequency: { value: options?.filter?.frequency ?? 800 },
        Q: { value: options?.filter?.Q ?? 1 },
      };
      this.envelope = { decay: { value: options?.envelope?.decay ?? 0.1 } };
      this.filterEnvelope = { octaves: { value: options?.filterEnvelope?.octaves ?? 1 } };
      log.synthsCreated.push(this);
    }
    triggerAttackRelease(...args) { log.synths.push(args); }
  }
  class FakeDistortion extends FakeNode {
    constructor(options = {}) { super(); this.options = options; log.distortions.push(this); }
  }
  class FakeSampler extends FakeNode {
    constructor(options = {}) { super(); log.created.push(this); this.options = options; }
    triggerAttackRelease(...args) { log.samplers.push(args); }
  }
  class FakePlayer extends FakeNode {
    constructor(options = {}) { super(); log.created.push(this); this.options = options; }
    start(time) { log.players.push(time); }
  }
  class FakeFilter extends FakeNode {
    constructor(options = {}) {
      super();
      this.frequency.value = options.frequency ?? 16000;
      this.type = options.type;
      log.filters.push(this);
    }
  }
  class FakePolySynth extends FakeSynth {
    constructor(voice, options) { super(); log.voices.push({ voice, options }); }
  }
  class FakeGain extends FakeNode {
    constructor(value = 1) { super(); this.gain.value = value; }
  }
  // Presa dello spettro: restituisce quello che il test le mette dentro.
  class FakeAnalyser extends FakeNode {
    constructor(options = {}) {
      super();
      this.options = options;
      this.value = [];
      log.analysers.push(this);
    }
    getValue() { return this.value; }
  }

  const transport = {
    bpm: { value: 120 },
    loop: false,
    loopStart: 0,
    loopEnd: 0,
    position: 0,
    started: 0,
    stopped: 0,
    cancelled: 0,
    events: [],
    schedule(callback, time) { this.events.push({ callback, time }); return this.events.length; },
    cancel() { this.cancelled += 1; this.events = []; },
    start() { this.started += 1; },
    stop() { this.stopped += 1; },
  };

  const Tone = {
    start: async () => { log.started += 1; return true; },
    now: () => 0,
    getContext: () => ({
      sampleRate,
      rawContext: {
        createBuffer: (channels, length, rate) => ({
          length,
          sampleRate: rate,
          channels,
          copyToChannel(data) { this.data = data; log.buffers.push(data.length); },
          getChannelData() { return { set() {} }; },
        }),
      },
    }),
    getDestination: () => new FakeNode(),
    getTransport: () => transport,
    Gain: FakeGain,
    Filter: FakeFilter,
    Compressor: FakeNode,
    Analyser: FakeAnalyser,
    Reverb: FakeNode,
    PingPongDelay: FakeNode,
    MembraneSynth: FakeSynth,
    NoiseSynth: FakeSynth,
    MonoSynth: FakeSynth,
    Distortion: FakeDistortion,
    Synth: FakeSynth,
    PolySynth: FakePolySynth,
    Sampler: FakeSampler,
    Player: FakePlayer,
    ToneAudioBuffer: class { constructor(buffer) { this.buffer = buffer; } },
    FMSynth: function FMSynth() { this.name = 'FMSynth'; },
  };
  return { Tone, log, transport };
}

/* ---------- banco campioni ---------- */

await test('il banco campioni è deterministico e copre i tamburi GM', () => {
  const a = buildSampleBank(44100);
  const b = buildSampleBank(44100);
  assert.equal(a.sampleRate, 44100);
  for (const midi of [36, 38, 39, 40, 42, 44, 46, 51]) {
    assert.ok(a.drums[midi], `manca il tamburo ${midi}`);
    assert.ok(a.drums[midi].length > 200, `campione ${midi} troppo corto`);
    assert.deepEqual(Array.from(a.drums[midi].slice(0, 32)), Array.from(b.drums[midi].slice(0, 32)));
  }
  assert.equal(DRUM_MAP.kick, 36);
  assert.equal(DRUM_MAP.snare, 38);
  assert.equal(DRUM_MAP.hatClosed, 42);
  assert.equal(DRUM_MAP.clap, 39);
  assert.equal(DRUM_MAP.ride, 51);
  assert.ok(a.keys[48] && a.keys[60] && a.keys[72], 'mancano i pad');
  for (const name of ['jump', 'collect', 'damage']) assert.ok(a.sfx[name]?.length > 100, `manca ${name}`);
});

await test('il rullante è un colpo, non una nota intonata', () => {
  const bank = buildSampleBank(44100);
  const snare = bank.drums[DRUM_MAP.snare];
  const ghost = bank.drums[DRUM_MAP.snareGhost];
  const seconds = snare.length / 44100;
  assert.ok(seconds > 0.2 && seconds < 0.5, `coda del rullante fuori misura: ${seconds.toFixed(3)} s`);
  assert.ok(ghost.length < snare.length, 'il fantasma deve essere più corto del rullante');
  const goertzel = (data, frequency) => {
    let sin = 0;
    let cos = 0;
    const w = (2 * Math.PI * frequency) / 44100;
    for (let i = 0; i < data.length; i++) { sin += data[i] * Math.sin(w * i); cos += data[i] * Math.cos(w * i); }
    return Math.hypot(sin, cos) / data.length;
  };
  const rms = (data) => Math.sqrt(data.reduce((sum, value) => sum + value * value, 0) / data.length);
  const window = snare.subarray(0, 2048);
  // Il vecchio corpo a 185 Hz restava una nota fissa: rapporto tono/rms 0,9.
  const tonal = goertzel(window, 185) / rms(window);
  assert.ok(tonal < 0.5, `il corpo del rullante è ancora una nota: ${tonal.toFixed(2)}`);
  const peak = Math.max(...snare.map(Math.abs));
  assert.ok(peak > 0.8 && peak <= 0.85, `picco del rullante fuori scala: ${peak.toFixed(2)}`);
  const tail = Math.max(...snare.slice(snare.length - 200).map(Math.abs));
  assert.ok(tail < 0.02, `coda tagliata a metà: ${tail.toFixed(3)}`);
});

/* ---------- routing e arrangiatore ---------- */

await test('il routing manda il canale 10 e i nomi di traccia allo strumento giusto', () => {
  assert.equal(routeForTrack({ channel: 9 }), 'drums', 'canale 10 GM, indice 9');
  assert.equal(routeForTrack({ channel: 10 }), 'drums');
  assert.equal(routeForTrack({ channel: 2, name: 'Sub Bass' }), 'bass');
  assert.equal(routeForTrack({ channel: 3, name: 'Rhodes Keys' }), 'keys');
  assert.equal(routeForTrack({ channel: 4, name: 'Lead Melody' }), 'lead');
  assert.equal(routeForTrack({ channel: 4, name: 'Batteria break' }), 'drums');
  assert.equal(routeForTrack({ channel: 5, name: 'voce strana' }), 'lead');
});

await test('i groove boom bap stanno in sedici passi con swing e velocità distinte', () => {
  assert.deepEqual(Object.keys(GROOVES).sort(), ['drift', 'dust', 'ghost', 'space']);
  assert.equal(BOOM_BAP_BPM, 88);
  for (const [name, bank] of Object.entries(GROOVES)) {
    assert.equal(bank.length, 4, `${name}: quattro battute`);
    for (const pattern of bank) {
      assert.ok(pattern instanceof Map, `${name}: la battuta è una mappa passo-glifo`);
      for (const [step, glyph] of pattern) {
        assert.ok(step >= 0 && step < 16, `${name}: passo ${step}`);
        assert.ok(DRUM_GLYPHS[glyph], `${name}: glifo ${glyph}`);
      }
    }
    const hits = boomBapHits(name, 0);
    // Il break resta volutamente quasi vuoto: due colpi bastano.
    assert.ok(hits.length >= (name === 'space' ? 2 : 4), `${name}: batteria troppo rada`);
    for (const hit of hits) {
      assert.ok(hit.step >= 0 && hit.step < 16.4, `${name}: passo fuori griglia ${hit.step}`);
      assert.ok(GROOVE_DRUMS.includes(hit.drum), `${name}: tamburo ${hit.drum}`);
      assert.ok(hit.velocity > 0 && hit.velocity <= 1, `${name}: velocity ${hit.velocity}`);
    }
  }
  // Il ciclo di quattro battute si richiude su sé stesso: la quinta battuta
  // riusa il pattern della prima, l'umanizzazione cambia solo di millesimi.
  assert.deepEqual(boomBapHits('dust', 4, { humanize: false }), boomBapHits('dust', 0, { humanize: false }));
  assert.notDeepEqual(boomBapHits('dust', 4), boomBapHits('dust', 0), 'l’umanizzazione cambia a ogni giro');
  // L'umanizzazione è deterministica: due chiamate danno gli stessi eventi.
  assert.deepEqual(boomBapHits('ghost', 1), boomBapHits('ghost', 1));
  // Swing: l'hi-hat in levare cade dopo la griglia, la cassa resta ferma.
  const straight = boomBapHits('dust', 0, { humanize: false });
  const hat = straight.find((hit) => hit.drum === 'hatClosed');
  const kick = straight.find((hit) => hit.drum === 'kick');
  assert.ok(Math.abs(hat.step - (2 + BOOM_BAP_SWING)) < 1e-9, `swing assente: ${hat.step}`);
  assert.equal(kick.step, 0, 'la cassa non si sposta con lo swing');
  // Senza swing e senza umanizzazione i passi sono quelli scritti a mano.
  const exact = boomBapHits('dust', 0, { swing: 0, humanize: false });
  assert.deepEqual(exact.map((hit) => hit.step), [...GROOVES.dust[0].keys()].sort((a, b) => a - b));
  // L'umanizzazione è deterministica ma sposta i colpi di pochi millesimi.
  const humanized = boomBapHits('ghost', 2);
  assert.ok(humanized.some((hit) => !Number.isInteger(hit.step)), 'nessun colpo fuori griglia');
  const ghostStraight = boomBapHits('ghost', 2, { humanize: false });
  assert.equal(humanized.length, ghostStraight.length);
  humanized.forEach((hit, index) => {
    assert.ok(Math.abs(hit.step - ghostStraight[index].step) < 0.06, 'umanizzazione fuori scala');
    assert.ok(Math.abs(hit.velocity - ghostStraight[index].velocity) < 0.06, 'velocity fuori scala');
  });
  // Il secondo giro ha un colpo frazionario scritto a mano.
  assert.ok([...GROOVES.ghost[2].keys()].some((step) => !Number.isInteger(step)), 'manca il passo frazionario');
  // Il passo frazionario sopravvive alla conversione in secondi del tema.
  const loop = homeTheme({});
  const beat = 60 / 88;
  const offBeat = loop.events.filter((event) => event.instrument === 'drums')
    .map((event) => (event.time / beat) * 4)
    .filter((step) => Math.abs(step - Math.round(step)) > 0.02);
  assert.ok(offBeat.length > 20, `pochi colpi fuori griglia: ${offBeat.length}`);
  assert.throws(() => boomBapHits('swing', 0), 'groove sconosciuto');
});

await test('il tema della home è di trentadue battute a 88 BPM con sezioni distinte', () => {
  const loop = homeTheme({});
  assert.equal(loop.bpm, 88);
  assert.equal(loop.bars, 32);
  assert.ok(Math.abs(loop.duration - (32 * 4 * 60) / 88) < 0.001);
  const counts = loop.events.reduce((acc, event) => ({ ...acc, [event.instrument]: (acc[event.instrument] ?? 0) + 1 }), {});
  assert.ok(counts.drums > 220, `batteria troppo rada: ${counts.drums}`);
  assert.ok(counts.bass > 85, `basso troppo fermo: ${counts.bass}`);
  assert.ok(counts.keys > 200, `pad troppo rado: ${counts.keys}`);
  assert.ok(counts.lead > 50, `motivo troppo rado: ${counts.lead}`);
  for (const event of loop.events) {
    assert.ok(Number.isFinite(event.midi) && Number.isFinite(event.time) && event.time >= 0);
    assert.ok(event.time < loop.duration + 0.001);
    assert.ok(event.velocity > 0 && event.velocity <= 1);
    assert.ok(event.duration > 0);
  }
  const times = loop.events.map((event) => event.time);
  assert.deepEqual(times, [...times].sort((a, b) => a - b), 'gli eventi devono essere ordinati');
  // Sezioni: intro senza cassa, break quasi vuoto, drop più denso.
  assert.equal(homeSectionAt(0), 'intro');
  assert.equal(homeSectionAt(3), 'lift');
  assert.equal(homeSectionAt(8), 'a');
  assert.equal(homeSectionAt(14), 'b');
  assert.equal(homeSectionAt(16), 'break');
  assert.equal(homeSectionAt(20), 'drop');
  const beat = 60 / 88;
  const drumAt = (bar) => loop.events.filter((event) => event.instrument === 'drums' && event.time >= bar * 4 * beat && event.time < (bar + 1) * 4 * beat).length;
  assert.ok(drumAt(20) > drumAt(16), 'il drop deve essere più denso del break');
  assert.ok(drumAt(8) <= 10, 'il giro boom bap deve restare rado');
  assert.equal(drumAt(0) <= 1, true, 'intro senza break');
  // Velocity diverse: il break non è una griglia piatta.
  const drumVelocities = new Set(loop.events.filter((event) => event.instrument === 'drums').map((event) => event.velocity));
  assert.ok(drumVelocities.size >= 5, `velocity troppo uniformi: ${drumVelocities.size}`);
  // Il tema conserva il ritardo di swing: qualche colpo non cade sul sedicesimo esatto.
  const offGrid = loop.events.filter((event) => event.instrument === 'drums')
    .some((event) => Math.abs((event.time / beat) * 4 - Math.round((event.time / beat) * 4)) > 0.02);
  assert.ok(offGrid, 'nessun colpo fuori griglia nel tema');
  assert.equal(homeTheme({ bars: 8 }).events.length < loop.events.length, true, 'meno battute, meno eventi');
});

await test('le musiche di livello passano dall’indice pat alle griglie condivise', () => {
  const a = legacyPatternToEvents({ root: 55, bpm: 112, pat: 0 }, { loops: 2 });
  const b = legacyPatternToEvents({ root: 55, bpm: 112, pat: 1 }, { loops: 2 });
  const leadA = a.events.filter((event) => event.instrument === 'lead').map((event) => event.midi);
  const leadB = b.events.filter((event) => event.instrument === 'lead').map((event) => event.midi);
  assert.ok(leadA.length > 0 && leadB.length > 0);
  assert.notDeepEqual(leadA, leadB, 'pat diverso, melodia diversa');
  assert.equal(LEGACY_PATTERNS.length, 3);
  assert.ok(Math.abs(a.duration - (2 * 16 * 0.25 * 60) / 112) < 0.001);
  const explicit = legacyPatternToEvents({ root: 60, bpm: 90, pat: [0, 12] }, { loops: 1 });
  assert.deepEqual(explicit.events.filter((event) => event.instrument === 'lead').map((event) => event.midi).slice(0, 2), [60, 72]);
});

await test('un file MIDI diventa eventi, senza trasporre la batteria', () => {
  const midi = {
    header: { bpm: 172 },
    duration: 4,
    tracks: [
      { channel: 9, notes: [{ midi: 36, time: 0, duration: 0.1, velocity: 1 }, { midi: 38, time: 1, duration: 0.1 }] },
      { name: 'Sub Bass', channel: 1, notes: [{ midi: 33, time: 0.5, duration: 0.8, velocity: 0.9 }] },
      { name: 'Rhodes', channel: 2, notes: [] },
    ],
  };
  const parsed = midiToEvents(midi, { transpose: 12 });
  assert.equal(parsed.bpm, 172);
  assert.equal(parsed.events.length, 3);
  assert.equal(parsed.routes.includes('drums') && parsed.routes.includes('bass'), true);
  const drums = parsed.events.filter((event) => event.instrument === 'drums');
  assert.deepEqual(drums.map((event) => event.midi), [36, 38], 'la batteria resta sui numeri GM');
  assert.equal(parsed.events.find((event) => event.instrument === 'bass').midi, 45, 'il basso viene trasposto');
  assert.equal(parsed.duration, 4);
});

/* ---------- motore ---------- */

await test('il motore costruisce la catena e suona la home in loop', async () => {
  const { Tone, log, transport } = makeFakeTone();
  const engine = createAudioEngine({ Tone });
  await engine.initAudio();
  assert.equal(log.started, 1);
  assert.ok(log.filters.length >= 3, 'filtro master, filtro pad e passa-alto hi-hat');
  const state0 = engine.getState();
  assert.equal(state0.playing, false);

  const info = engine.playMenuMusic();
  assert.equal(info.track, 'menu');
  assert.equal(info.bpm, 88);
  assert.equal(transport.bpm.value, 88);
  assert.equal(transport.loop, true);
  assert.equal(transport.loopStart, 0);
  assert.ok(Math.abs(transport.loopEnd - (32 * 4 * 60) / 88) < 0.01);
  assert.equal(transport.events.length, info.events);
  assert.ok(info.events > 550);
  assert.equal(transport.started, 1);
  assert.equal(engine.getState().playing, true);

  // Gli eventi schedati devono suonare davvero quando il trasporto li chiama.
  const before = log.synths.length + log.players.length + log.samplers.length;
  for (const entry of transport.events.slice(0, 40)) entry.callback(entry.time ?? 0);
  assert.ok(log.synths.length + log.players.length + log.samplers.length > before, 'nessun trigger');
  assert.ok(log.players.length > 0, 'la batteria usa i campioni');
  assert.ok(log.samplers.length > 0, 'i pad usano il campionatore');
});

await test('i timbri del banco arrivano al motore: onda, risonanza, inviluppo e saturazione', async () => {
  const { Tone, log } = makeFakeTone();
  const engine = createAudioEngine({ Tone });
  await engine.initAudio();
  const track = {
    bpm: 138,
    duration: 4,
    events: [
      { instrument: 'bass', midi: 28, time: 0, duration: 0.2, velocity: 0.9 },
      { instrument: 'bass-top', midi: 52, time: 0, duration: 0.2, velocity: 0.8 },
      { instrument: 'lead', midi: 67, time: 0.5, duration: 0.2, velocity: 0.7 },
    ],
  };
  // Il banco acido chiede un 303: dente di sega, risonanza alta, saturazione.
  engine.playChartLevel(track, {
    kit: 'acido',
    timbres: { top: { wave: 'sawtooth', cutoff: 760, q: 13, env: 3.4, drive: 0.35 }, lead: { wave: 'sawtooth', drive: 0.2 } },
  });
  const guitar = log.synthsCreated.find((synth) => synth.oscillator.type === 'sawtooth');
  assert.ok(guitar, 'la voce della chitarra non ha preso l onda del timbro');
  assert.equal(guitar.filter.frequency.value, 760, 'il filtro non è quello del 303');
  assert.equal(guitar.filter.Q.value, 13, 'la risonanza non arriva al filtro');
  assert.equal(guitar.filterEnvelope.octaves.value, 3.4, 'l inviluppo del filtro non arriva');
  assert.equal(log.distortions.length, 2, 'mancano i due saturatori, basso e melodia');
  assert.ok(Math.abs(log.distortions[0].wet.value - 0.35) < 1e-6, 'la saturazione del basso non è quella chiesta');
  assert.ok(Math.abs(log.distortions[1].wet.value - 0.2) < 1e-6, 'la saturazione della melodia non è quella chiesta');
});

await test('un Tone senza Distortion non ferma il motore: le voci vanno dritte al bus', async () => {
  const { Tone, log } = makeFakeTone();
  delete Tone.Distortion;
  const engine = createAudioEngine({ Tone });
  await engine.initAudio();
  assert.equal(log.distortions.length, 0);
  const info = engine.playChartLevel(
    { bpm: 120, duration: 2, events: [{ instrument: 'bass-top', midi: 52, time: 0, duration: 0.2, velocity: 0.8 }] },
    { kit: 'metal', timbres: { top: { drive: 0.65 } } },
  );
  assert.equal(info.events, 1);
});

await test('il tema del mago suona il basso e il suo raddoppio su due voci distinte', async () => {
  const { Tone, log, transport } = makeFakeTone();
  const engine = createAudioEngine({ Tone });
  await engine.initAudio();
  const { track } = midiChartMusic('ma');
  engine.playChartLevel(track, {});
  const bassMidi = track.events.find((event) => event.instrument === 'bass').midi;
  const topMidi = track.events.find((event) => event.instrument === 'bass-top').midi;
  assert.ok(bassMidi < 40, `il basso scritto resta grave: ${bassMidi}`);
  assert.ok(topMidi >= 48 && topMidi > bassMidi, `il raddoppio sta sopra: ${topMidi}`);
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  // Il primo istante del giro: devono partire tutte e due le voci, sulla stessa
  // nota scritta e sulla sua ottava.
  log.synths.length = 0;
  for (const entry of transport.events.filter((event) => event.time <= 0.02)) {
    entry.callback(entry.time ?? 0);
  }
  const frequencies = new Set(log.synths.map((args) => Math.round(args[0] * 100) / 100));
  assert.ok(frequencies.has(Math.round(hz(bassMidi) * 100) / 100), `manca il sub a ${hz(bassMidi).toFixed(1)} Hz`);
  assert.ok(frequencies.has(Math.round(hz(topMidi) * 100) / 100), `manca il raddoppio a ${hz(topMidi).toFixed(1)} Hz`);
  assert.equal(engine.getState().playing, true);
});

await test('il remix drum and bass esiste, è a 174 e dura la metà', async () => {
  const { Tone, transport } = makeFakeTone();
  const engine = createAudioEngine({ Tone });
  const info = engine.playMenuRemix();
  assert.equal(info.track, 'menu');
  assert.equal(info.bpm, 174);
  assert.equal(transport.bpm.value, 174);
  assert.equal(transport.loop, true);
  assert.ok(Math.abs(transport.loopEnd - (32 * 4 * 60) / 174) < 0.02, `loop: ${transport.loopEnd}`);
  assert.equal(transport.events.length, info.events);
  assert.ok(info.events > 700, `eventi: ${info.events}`);
  // Stessa strada del tema: gli eventi partono quando il trasporto li chiama.
  for (const entry of transport.events.slice(0, 32)) entry.callback(entry.time ?? 0);
  assert.ok(transport.started >= 1);
});

await test('il cambio di traccia cancella gli eventi precedenti', async () => {
  const { Tone, transport } = makeFakeTone(48000);
  const engine = createAudioEngine({ Tone });
  const first = engine.playMenuMusic();
  assert.equal(transport.events.length, first.events);
  const second = engine.playPatternLevel({ root: 55, bpm: 112, pat: 0 });
  assert.ok(transport.cancelled >= 1, 'Transport.cancel non chiamato');
  assert.equal(transport.events.length, second.events);
  assert.equal(transport.bpm.value, 112);
  assert.equal(engine.getState().track, 'level');
  engine.playMidiLevel({
    header: { bpm: 150 },
    tracks: [{ channel: 9, notes: [{ midi: 36, time: 0, duration: 0.1, velocity: 1 }] }],
  });
  assert.equal(transport.bpm.value, 150);
  assert.equal(transport.events.length, 1);
  engine.stopMusic();
  assert.equal(transport.events.length, 0);
  assert.equal(transport.stopped >= 1, true);
  assert.equal(engine.isPlayingMusic(), false);
});

await test('lo spettro per il visualizer è normalizzato e non tocca il suono', async () => {
  const { Tone, log } = makeFakeTone();
  const engine = createAudioEngine({ Tone });
  assert.equal(log.analysers.length, 1, 'manca la presa dell analyser');
  const analyser = log.analysers[0];
  assert.equal(analyser.options.type, 'fft');
  assert.equal(analyser.options.size, 64);
  assert.equal(analyser.disposed, 0);

  // FFT finta: la continua si salta, il fondo -70 dB vale 0, 0 dB vale 1, i
  // valori rotti non fanno NaN.
  analyser.value = [-100, -70, -35, 0, -10, NaN, -140, -70];
  const spectrum = engine.getSpectrum(4);
  assert.equal(spectrum.length, 4);
  assert.ok(Math.abs(spectrum[0] - 0.5) < 1e-6, `prima barra: ${spectrum[0]}`);
  assert.equal(spectrum[1], 1);
  assert.equal(spectrum[2], 0);
  assert.equal(spectrum[3], 0);
  for (const value of spectrum) assert.ok(Number.isFinite(value) && value >= 0 && value <= 1);

  // Spettro vuoto o rotto: null, così il visualizer sa che non c'è segnale.
  analyser.value = [];
  assert.equal(engine.getSpectrum(4), null);

  // Senza Tone.Analyser il motore resta valido e lo spettro è null.
  const plain = makeFakeTone();
  delete plain.Tone.Analyser;
  const bare = createAudioEngine({ Tone: plain.Tone });
  assert.equal(plain.log.analysers.length, 0);
  assert.equal(bare.getSpectrum(8), null);
  assert.equal(bare.isPlayingMusic(), false);

  // Il dispose libera anche la presa, altrimenti resta agganciata al master.
  engine.dispose();
  assert.ok(analyser.disposed >= 1, 'analyser non rilasciato');
});

await test('il cambio di zona ricarica tamburi e pad una volta per kit', async () => {
  const { Tone, log, transport } = makeFakeTone();
  const engine = createAudioEngine({ Tone });
  const initial = log.created.length;
  assert.ok(initial >= 9, `banco iniziale incompleto: ${initial}`);
  assert.equal(engine.getState().kit, 'paese');

  engine.playPatternLevel({ root: 55, bpm: 112, pat: 0, kit: 'sogni' });
  assert.equal(engine.getState().kit, 'onirico');
  assert.equal(transport.events.length > 0, true);
  const reloaded = log.created.length - initial;
  assert.ok(reloaded >= 9, `kit non ricaricato: ${reloaded}`);
  const freed = log.created.slice(0, initial).filter((node) => node.disposed >= 1).length;
  assert.ok(freed >= 9, `vecchi campioni non liberati: ${freed}`);

  // Stesso kit due volte: nessuna ricostruzione, nessun campione duplicato.
  const steady = log.created.length;
  engine.playPatternLevel({ root: 57, bpm: 115, pat: 1, kit: 'sogni' });
  assert.equal(log.created.length, steady, 'kit già caricato ricostruito inutilmente');

  // Kit sconosciuto: si torna al paese, senza errori.
  engine.playPatternLevel({ root: 55, bpm: 112, pat: 0, kit: 'gondor' });
  assert.equal(engine.getState().kit, 'paese');
  assert.ok(log.created.length > steady, 'il ritorno al paese deve ricaricare il banco');
});

await test('setUnderwaterMode porta il master a 400 Hz e lo riapre', async () => {
  const { Tone, log } = makeFakeTone();
  const engine = createAudioEngine({ Tone });
  const masterFilter = log.filters[0];
  assert.equal(masterFilter.frequency.value, 16000);
  assert.equal(engine.setUnderwaterMode(true), true);
  assert.equal(masterFilter.frequency.value, 400);
  assert.equal(engine.setUnderwaterMode(true), true, 'idempotente');
  assert.equal(engine.setUnderwaterMode(false), false);
  assert.equal(masterFilter.frequency.value, 16000);
  assert.equal(engine.getState().underwater, false);
});

await test('gli effetti retro coprono salto, raccolta e danno', async () => {
  const { Tone, log } = makeFakeTone();
  const engine = createAudioEngine({ Tone });
  assert.equal(engine.playSfx('jump'), true);
  assert.equal(engine.playSfx('collect'), true);
  assert.equal(engine.playSfx('damage'), true);
  assert.equal(engine.playSfx('inesistente'), false);
  assert.equal(log.players.length, 3);
});

await test('ogni tamburo ha più voci, così i sedicesimi non tagliano le code', () => {
  const { Tone, log } = makeFakeTone();
  createAudioEngine({ Tone });
  const perDrum = new Map();
  for (const player of log.created) {
    // I tamburi sono i Player creati con volume -6; i pad sono Sampler.
    if (player.options?.volume !== -6) continue;
    const buffer = player.options.url;
    perDrum.set(buffer, (perDrum.get(buffer) || 0) + 1);
  }
  const sizes = [...perDrum.values()];
  assert.ok(sizes.length >= 8, `tamburi caricati: ${sizes.length}`);
  for (const size of sizes) assert.equal(size, 6, `voci per tamburo: ${size}`);
});

await test('mute e volume agiscono sul master, dispose libera i nodi', async () => {
  const { Tone, log } = makeFakeTone();
  const engine = createAudioEngine({ Tone });
  const master = log.filters[0];
  engine.setMuted(true);
  assert.equal(engine.getState().muted, true);
  engine.setMuted(false);
  assert.equal(engine.getState().muted, false);
  assert.equal(engine.setVolume(0.4), 0.4);
  assert.equal(engine.setVolume(-2), 0);
  assert.ok(master.frequency, 'il filtro master è ancora in piedi');
  engine.dispose();
  assert.equal(engine.getState().playing, false);
  assert.ok(log.filters[0].disposed >= 1, 'i nodi non vengono liberati');
});

/* ---------- bridge ---------- */

await test('il bridge non lancia mai e lascia il fallback al vecchio motore', async () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(audioBridge.isReady(), false);
    assert.equal(audioBridge.sfxName('jump'), false);
    assert.equal(audioBridge.menuMusic(true), false);
    assert.equal(audioBridge.playPatternLevel({ root: 55, bpm: 112, pat: 0 }), false);
    assert.deepEqual(audioBridge.pending, { kind: 'level', music: { root: 55, bpm: 112, pat: 0 } });
    // Senza rete il caricamento da CDN fallisce: lo stato deve solo degradare.
    const ready = await audioBridge.warmUp();
    assert.equal(typeof ready, 'boolean');
    if (!ready) assert.equal(audioBridge.status, 'failed');
    assert.equal(audioBridge.isReady(), false);
    audioBridge.pauseMuffle(true);
    audioBridge.setMuted(true);
    assert.equal(audioBridge.getState().muted, true);
    audioBridge.stopMusic();
    assert.equal(audioBridge.pending, null);
    audioBridge.sfxName('gem');
  } finally {
    console.warn = warn;
  }
});

await test('un bridge pronto riprende il contesto e avvia la musica voluta', () => {
  const calls = [];
  const fakeEngine = {
    started: 0,
    playing: false,
    async initAudio() { this.started += 1; return true; },
    playMenuMusic() { calls.push('menu'); this.playing = true; return { track: 'menu' }; },
    playMenuRemix() { calls.push('remix'); this.playing = true; return { track: 'menu' }; },
    playPatternLevel(music) { calls.push(`level:${music.bpm}`); this.playing = true; return { track: 'level' }; },
    stopMusic() { this.playing = false; calls.push('stop'); },
    isPlayingMusic() { return this.playing; },
    playSfx(type) { calls.push(`sfx:${type}`); return true; },
    setMuted(value) { calls.push(`muted:${value}`); },
    getSpectrum(size) { calls.push(`spectrum:${size}`); return new Float32Array(size).fill(0.25); },
  };
  audioBridge.status = 'ready';
  audioBridge.engine = fakeEngine;
  audioBridge.wantMenu = true;
  assert.equal(audioBridge.isReady(), true);
  assert.equal(audioBridge.resume(), true);
  assert.deepEqual(calls, ['menu']);
  assert.equal(fakeEngine.started, 1);
  calls.length = 0;
  // Con la musica già in corso non si riavvia il giro a ogni clic.
  audioBridge.resume();
  assert.deepEqual(calls, []);
  assert.equal(audioBridge.sfxName('gem'), true);
  assert.equal(audioBridge.sfxName('sconosciuto'), false);
  assert.deepEqual(calls, ['sfx:collect']);
  audioBridge.menuMusic(false);
  assert.equal(calls.includes('stop'), true);
  // Il remix passa dal ponte e spegne la richiesta del tema boom bap, se no il
  // prossimo gesto utente rimetterebbe il tema al posto del remix.
  calls.length = 0;
  audioBridge.wantMenu = true;
  assert.equal(audioBridge.menuRemix(true), true);
  assert.deepEqual(calls, ['remix']);
  assert.equal(audioBridge.wantMenu, false);
  // Lo spettro passa dal ponte e arriva già normalizzato; senza motore è null.
  calls.length = 0;
  const spectrum = audioBridge.spectrum(6);
  assert.equal(spectrum.length, 6);
  assert.equal(spectrum[0], 0.25);
  assert.deepEqual(calls, ['spectrum:6']);
  audioBridge.status = 'idle';
  audioBridge.engine = null;
  assert.equal(audioBridge.spectrum(6), null, 'senza motore lo spettro deve essere null');
});

/* ---------- vincoli di sorgente ---------- */

await test('nessun import diretto di Tone e nessun file audio nel repository', () => {
  const engine = read('./src/audio-engine.js');
  assert.equal(/from\s+['"]tone['"]/.test(engine), false, 'audio-engine.js non deve importare tone');
  assert.equal(/from\s+['"]@tonejs\/midi['"]/.test(engine), false, 'audio-engine.js non deve importare @tonejs/midi');
  const bridge = read('./src/audio-bridge.js');
  assert.ok(bridge.includes('@vite-ignore'), 'il bridge deve proteggere gli import da Vite');
  assert.ok(bridge.includes('cdn.jsdelivr.net/npm/tone@15'), 'manca la CDN di Tone');
  assert.ok(bridge.includes('@tonejs/midi@2'), 'manca la CDN di @tonejs/midi');
  assert.ok(bridge.includes('createAudioEngine'), 'il bridge deve costruire il motore');
  const main = read('./src/main.js');
  for (const hook of ['audioBridge.warmUp()', 'audioBridge.resume()', 'audioBridge.menuMusic(true)', 'audioBridge.pauseMuffle(on)', 'audioBridge.setMuted(muted)', 'audio.toneSfx']) {
    assert.ok(main.includes(hook), `main.js non collega ${hook}`);
  }
  assert.ok(read('./src/audio.js').includes('this.toneSfx?.(name)'), 'audio.js non lascia spazio al banco retro');

  const audioFiles = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === '.git' || name === 'dist') continue;
      const full = `${dir}/${name}`;
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(wav|mp3|ogg|sf2|flac|m4a)$/i.test(name)) audioFiles.push(full);
    }
  };
  walk('.');
  assert.deepEqual(audioFiles, [], `file audio trovati: ${audioFiles.join(', ')}`);
});

console.log(`\n${passed} test audio superati`);
