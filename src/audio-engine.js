// Banco retro (boom bap per il menu) basato su Tone.js.
//
// Tone e @tonejs/midi arrivano per iniezione (createAudioEngine li riceve come
// argomenti) e non come import: così il modulo resta caricabile anche quando il
// bundler non ha le dipendenze e il bridge può fare fallback sul motore WebAudio
// già presente nel gioco.
//
// Niente file audio: i tamburi e i pad vengono da banchi campionati generati a
// runtime con DSP deterministico (audio-samples.js), il resto è sintesi vera.

import { buildSampleBank } from './audio-samples.js';
import { kitFor, DEFAULT_KIT } from './audio-kits.js';
import {
  LEGACY_PATTERNS,
  homeTheme,
  homeThemeDnb,
  legacyPatternToEvents,
  midiToEvents,
} from './audio-arranger.js';

/** Altezza in hertz di una nota MIDI: evita di dipendere da Tone.Frequency. */
const hz = (midi) => 440 * Math.pow(2, (Number(midi) - 69) / 12);

/** Nome della nota (es. 60 → C4) per mappare i campioni nel Sampler. */
const noteName = (midi) => {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const value = Math.round(Number(midi));
  return `${names[((value % 12) + 12) % 12]}${Math.floor(value / 12) - 1}`;
};

/**
 * Costruisce il motore audio retro.
 *
 * @param {object} options
 * @param {object} options.Tone modulo Tone.js (obbligatorio)
 * @param {object} [options.Midi] modulo @tonejs/midi, serve solo a playMidiLevel
 * @param {number} [options.sampleRate] usato solo se il contesto non lo espone
 */
export function createAudioEngine({ Tone, Midi, sampleRate = 44100 } = {}) {
  if (!Tone) throw new Error('audio-engine: serve il modulo Tone');

  const context = Tone.getContext ? Tone.getContext() : null;
  const rate = Number(context?.sampleRate ?? sampleRate) || 44100;
  const destination = Tone.getDestination ? Tone.getDestination() : Tone.Destination;
  const transport = Tone.getTransport ? Tone.getTransport() : Tone.Transport;
  if (!transport) throw new Error('audio-engine: Transport non disponibile');
  if (!destination) throw new Error('audio-engine: Destination non disponibile');

  // Banco campionato del kit corrente: si rigenera solo al cambio di zona.
  const bankCache = new Map();
  const bankFor = (kit) => {
    const id = kit?.id || DEFAULT_KIT;
    if (!bankCache.has(id)) bankCache.set(id, buildSampleBank(rate, kit));
    return bankCache.get(id);
  };
  let kit = kitFor(DEFAULT_KIT);
  let bank = bankFor(kit);

  // --- catena master: guadagno, filtro (per l'acqua), compressore ----------
  const master = new Tone.Gain(0.85);
  const masterFilter = new Tone.Filter({ type: 'lowpass', frequency: 16000, Q: 1 });
  const compressor = new Tone.Compressor({ threshold: -14, ratio: 3, attack: 0.01, release: 0.2 });
  master.connect(masterFilter);
  masterFilter.connect(compressor);
  compressor.connect(destination);
  // Presa per lo spettro dell'OST: l'analyser non ha uscita, quindi ascolta il
  // compressore senza toccare il suono. Se questa versione di Tone non ce l'ha
  // resta null, e il visualizer disegna il segnale assente invece di barre finte.
  const analyser = typeof Tone.Analyser === 'function'
    ? new Tone.Analyser({ type: 'fft', size: 64 })
    : null;
  if (analyser) { try { compressor.connect(analyser); } catch { /* presa facoltativa */ } }

  const bus = (volume) => {
    const gain = new Tone.Gain(volume);
    gain.connect(master);
    return gain;
  };
  const drumBus = bus(0.9);
  const bassBus = bus(0.8);
  const keysBus = bus(0.7);
  const leadBus = bus(0.5);
  const sfxBus = bus(0.9);

  // Un AudioBuffer di Tone partendo da un Float32Array del banco campioni.
  const toToneBuffer = (data) => {
    const raw = context?.rawContext ?? null;
    if (!raw?.createBuffer || !data?.length) return null;
    const buffer = raw.createBuffer(1, data.length, rate);
    if (typeof buffer.copyToChannel === 'function') buffer.copyToChannel(data, 0);
    else buffer.getChannelData(0).set(data);
    return new Tone.ToneAudioBuffer(buffer);
  };

  // --- batteria: campioni sul GM standard, synth per le note fuori mappa --
  // Un solo Player per tamburo non basta: nei sedicesimi di build e fantasmi
  // due colpi si accavallano e riavviare lo stesso Player taglia la coda del colpo
  // precedente a metà, cioè un "tac" secco sopra il groove. Sei voci per
  // tamburo lasciano suonare le code, poi si ricomincia dalla prima.
  const DRUM_VOICES = 6;
  const drumPlayers = new Map();
  function loadDrumKit(source) {
    for (const entry of drumPlayers.values()) {
      for (const player of entry.voices) player.dispose?.();
    }
    drumPlayers.clear();
    for (const [midi, data] of Object.entries(source.drums)) {
      const buffer = toToneBuffer(data);
      if (!buffer) continue;
      const voices = [];
      for (let voice = 0; voice < DRUM_VOICES; voice++) {
        const player = new Tone.Player({ url: buffer, volume: -6 });
        // Se la voce viene riusata mentre suona, la coda si chiude in 12 ms.
        player.fadeOut = 0.012;
        player.connect(drumBus);
        voices.push(player);
      }
      drumPlayers.set(Number(midi), { voices, next: 0 });
    }
  }
  loadDrumKit(bank);

  const kickSynth = new Tone.MembraneSynth({
    pitchDecay: 0.05,
    octaves: 6,
    envelope: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.1 },
  });
  kickSynth.connect(drumBus);

  const snareSynth = new Tone.NoiseSynth({
    noise: { type: 'pink' },
    envelope: { attack: 0.001, decay: 0.18, sustain: 0 },
  });
  snareSynth.connect(drumBus);

  const hatFilter = new Tone.Filter({ type: 'highpass', frequency: 7000, Q: 0.7 });
  const hatSynth = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.05, sustain: 0 },
  });
  hatSynth.connect(hatFilter);
  hatFilter.connect(drumBus);

  // --- basso, pad/tastiera, melodia ---------------------------------------
  // Saturazione del bus di basso: a zero è trasparente e nessun kit la alza.
  // La chiedono il metallo (chitarra baritona) e il 303 (squelch). Se il Tone in
  // uso non ha Distortion, le due voci si collegano dritte al bus.
  const bassDrive = typeof Tone.Distortion === 'function'
    ? new Tone.Distortion({ distortion: 0.7, oversample: '2x', wet: 0 })
    : null;
  if (bassDrive) bassDrive.connect(bassBus);
  const bassOut = bassDrive || bassBus;

  const subBass = new Tone.MonoSynth({
    oscillator: { type: 'triangle' },
    filter: { type: 'lowpass', frequency: 320, Q: 1 },
    filterEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.4, release: 0.4, baseFrequency: 90, octaves: 2.2 },
    envelope: { attack: 0.008, decay: 0.25, sustain: 0.7, release: 0.3 },
  });
  subBass.connect(bassOut);

  // La seconda voce del basso: suona solo il raddoppio all'ottava che il brano
  // chiede (`bass-top` in midi-charts.js), quindi sta sopra il filtro del sub e
  // si sente anche su casse piccole. Ha un synth suo perché subBass è
  // monofonico: sulla stessa voce le due note si ruberebbero il posto.
  const bassTop = new Tone.MonoSynth({
    oscillator: { type: 'sawtooth' },
    volume: -5,
    filter: { type: 'lowpass', frequency: 1100, Q: 1.2 },
    filterEnvelope: { attack: 0.004, decay: 0.16, sustain: 0.35, release: 0.2, baseFrequency: 420, octaves: 1.4 },
    envelope: { attack: 0.006, decay: 0.18, sustain: 0.55, release: 0.22 },
  });
  bassTop.connect(bassOut);

  const keysReverb = new Tone.Reverb({ decay: 2.6, preDelay: 0.02, wet: 0.3 });
  keysReverb.connect(keysBus);
  const keysFilter = new Tone.Filter({ type: 'lowpass', frequency: 3200, Q: 0.6 });
  keysFilter.connect(keysReverb);

  const retroKeys = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 2.5,
    modulationIndex: 5,
    oscillator: { type: 'sine' },
    envelope: { attack: 0.004, decay: 0.7, sustain: 0.22, release: 1.4 },
    modulation: { type: 'triangle' },
    modulationEnvelope: { attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.8 },
  });
  retroKeys.connect(keysFilter);

  // Pad campionato sovrapposto all'FMSynth: dà il timbro "console" ai bordoni.
  let padSampler = null;
  function loadPad(source) {
    padSampler?.dispose?.();
    padSampler = null;
    const buffers = {};
    for (const [midi, data] of Object.entries(source.keys)) {
      const buffer = toToneBuffer(data);
      if (buffer) buffers[noteName(Number(midi))] = buffer;
    }
    if (!Object.keys(buffers).length) return;
    padSampler = new Tone.Sampler({ urls: buffers, volume: -14, attack: 0.05, release: 1.2 });
    padSampler.connect(keysFilter);
  }
  loadPad(bank);

  const leadDelay = new Tone.PingPongDelay({ delayTime: '8n.', feedback: 0.22, wet: 0.18 });
  leadDelay.connect(leadBus);
  const leadDrive = typeof Tone.Distortion === 'function'
    ? new Tone.Distortion({ distortion: 0.5, oversample: '2x', wet: 0 })
    : null;
  const leadSynth = new Tone.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.01, decay: 0.3, sustain: 0.35, release: 0.6 },
  });
  leadSynth.connect(leadDrive || leadDelay);
  if (leadDrive) leadDrive.connect(leadDelay);

  // --- effetti sonori campionati ------------------------------------------
  const sfxPlayers = {};
  for (const [name, data] of Object.entries(bank.sfx)) {
    const buffer = toToneBuffer(data);
    if (!buffer) continue;
    const player = new Tone.Player({ url: buffer, volume: -4 });
    player.connect(sfxBus);
    sfxPlayers[name] = player;
  }
  const damageNoise = new Tone.NoiseSynth({
    noise: { type: 'brown' },
    envelope: { attack: 0.001, decay: 0.25, sustain: 0 },
  });
  damageNoise.connect(sfxBus);

  // --- stato --------------------------------------------------------------
  const state = {
    started: false,
    playing: false,
    track: null,
    bpm: 0,
    events: 0,
    kit: DEFAULT_KIT,
    underwater: false,
    muted: false,
    volume: 0.85,
    paused: false,
  };
  let scheduled = 0;

  const now = () => (typeof Tone.now === 'function' ? Tone.now() : Number(transport.seconds ?? 0));

  /** Il valore di un parametro Tone, se il nodo e il parametro esistono. */
  function setValue(param, value) {
    if (!param || typeof param !== 'object') return;
    if (value === undefined || value === null || !Number.isFinite(Number(value))) return;
    param.value = Number(value);
  }

  /** Applica una voce del kit a un MonoSynth: onda, filtro, risonanza, inviluppi. */
  function applyVoice(synth, spec) {
    if (!synth || !spec) return;
    const osc = synth.oscillator;
    if (osc && typeof osc === 'object' && spec.wave) osc.type = spec.wave;
    setValue(synth.filter?.frequency, spec.cutoff);
    setValue(synth.filter?.Q, spec.q);
    setValue(synth.envelope?.decay, spec.decay);
    setValue(synth.filterEnvelope?.octaves, spec.env);
  }

  /** Quanta saturazione manda il bus: 0 è trasparente, 1 tutto distorto. */
  function setDrive(node, amount) {
    if (!node || amount === undefined || amount === null || !Number.isFinite(Number(amount))) return;
    const wet = Math.min(1, Math.max(0, Number(amount)));
    if (node.wet && typeof node.wet === 'object') node.wet.value = wet;
  }

  /** Cambia forma d'onda e filtro dei synth melodici, se il motore li espone. */
  function applyKitTimbres(next) {
    if (!next) return;
    applyVoice(subBass, next.bass);
    applyVoice(bassTop, next.top);
    const leadOsc = leadSynth?.oscillator;
    if (leadOsc && typeof leadOsc === 'object' && next.lead?.wave) leadOsc.type = next.lead.wave;
    // Sub e chitarra passano dallo stesso saturatore: vale il più alto dei due.
    setDrive(bassDrive, Math.max(Number(next.bass?.drive ?? 0), Number(next.top?.drive ?? 0)));
    setDrive(leadDrive, next.lead?.drive ?? 0);
  }

  /**
   * Passa al kit di una zona: ricarica tamburi e pad (una volta per kit) e
   * ritocca i synth. Accetta id di kit, nome di zona o oggetto kit.
   */
  function applyKit(source) {
    const next = kitFor(source);
    if (next.id === kit.id && drumPlayers.size) return kit.id;
    kit = next;
    bank = bankFor(next);
    loadDrumKit(bank);
    loadPad(bank);
    applyKitTimbres(next);
    state.kit = kit.id;
    return kit.id;
  }

  function playDrum(midi, time, velocity) {
    const entry = drumPlayers.get(midi);
    if (entry) {
      const player = entry.voices[entry.next % entry.voices.length];
      entry.next = (entry.next + 1) % entry.voices.length;
      player.volume.value = -20 + 16 * velocity;
      player.start(time);
      return;
    }
    // Note GM senza campione dedicato: si ripiega sui synth ritmici.
    if (midi <= 36) kickSynth.triggerAttackRelease('C1', 0.3, time, velocity);
    else if (midi <= 40) snareSynth.triggerAttackRelease(0.2, time, velocity);
    else hatSynth.triggerAttackRelease(0.06, time, velocity * 0.7);
  }

  function trigger(instrument, event, time) {
    const velocity = Math.min(1, Math.max(0.05, event.velocity ?? 0.8));
    if (instrument === 'drums') {
      playDrum(event.midi, time, velocity);
      return;
    }
    const duration = Math.max(0.05, event.duration ?? 0.3);
    if (instrument === 'bass') {
      subBass.triggerAttackRelease(hz(event.midi), duration, time, velocity);
      return;
    }
    if (instrument === 'bass-top') {
      bassTop.triggerAttackRelease(hz(event.midi), duration, time, velocity);
      return;
    }
    if (instrument === 'keys') {
      const note = hz(event.midi);
      retroKeys?.triggerAttackRelease(note, duration, time, velocity);
      padSampler?.triggerAttackRelease(note, duration, time, velocity * 0.8);
      return;
    }
    leadSynth.triggerAttackRelease(hz(event.midi), duration, time, velocity);
  }

  /** Ferma il trasporto e cancella gli eventi schedati. */
  function stopMusic() {
    transport.cancel?.(0);
    transport.stop?.();
    if (transport.position !== undefined) transport.position = 0;
    // Il master torna al volume scelto, che è zero solo se l'audio è spento:
    // un guadagno rimasto basso non deve zittire la traccia successiva.
    const restore = Number(state.volume) || 0;
    if (typeof master.gain.rampTo === 'function') master.gain.rampTo(restore, 0.05);
    else master.gain.value = restore;
    state.paused = false;
    scheduled = 0;
    state.playing = false;
    state.track = null;
    state.events = 0;
  }

  function scheduleTrack({ bpm, duration, events }, track = 'custom') {
    stopMusic();
    const safeBpm = Number(bpm) || 88;
    if (transport.bpm) transport.bpm.value = safeBpm;
    for (const event of events) {
      transport.schedule((time) => trigger(event.instrument, event, time), event.time);
      scheduled += 1;
    }
    transport.loop = true;
    transport.loopStart = 0;
    // Il loop chiude sulla battuta esatta: mai oltre la durata dichiarata, così
    // un break che finisce prima del giro non si porta dietro il silenzio.
    const last = events.length ? events[events.length - 1].time : 0;
    transport.loopEnd = Math.max(0.5, Number(duration) || last + 0.01);
    if (transport.position !== undefined) transport.position = 0;
    transport.start('+0.1');
    state.playing = true;
    state.track = track;
    state.bpm = safeBpm;
    state.events = events.length;
    return { bpm: safeBpm, duration: transport.loopEnd, events: events.length, track };
  }

  const engine = {
    /** Avvia il contesto audio: da chiamare dentro un gesto utente. */
    async initAudio() {
      if (!state.started) {
        await Tone.start();
        state.started = true;
        // Il riverbero genera l'impulso in modo asincrono: senza attenderlo la
        // coda dei pad resta secca alla prima battuta.
        if (typeof keysReverb.generate === 'function') {
          try { await keysReverb.generate(); } catch { /* riverbero non pronto */ }
        }
      }
      return state.started;
    },

    /**
     * Musica della home: trentadue battute di boom bap procedurale a 88 BPM,
     * con intro, due giri, break, build e drop. Il loop chiude sul fill finale.
     */
    playMenuMusic({ bars = 32, bpm = 88, root = 45, kit: homeKit = DEFAULT_KIT } = {}) {
      applyKit(homeKit);
      const loop = homeTheme({ bars, bpm, root });
      return scheduleTrack(loop, 'menu');
    },

    /**
     * Remix drum and bass del tema della home: stesso giro, batteria a 174.
     * Stessa strada di playMenuMusic, arrangiamento diverso.
     */
    playMenuRemix({ bars = 32, bpm = 174, root = 45, kit: homeKit = DEFAULT_KIT } = {}) {
      applyKit(homeKit);
      const loop = homeThemeDnb({ bars, bpm, root });
      return scheduleTrack(loop, 'menu');
    },

    /**
     * Musica di un livello dai dati procedurali del gioco ({root, bpm, pat}).
     * Non è MIDI: la griglia interna viene riletta col banco campionato.
     */
    playPatternLevel(music = {}, { loops = 8 } = {}) {
      applyKit(music.kit);
      const track = legacyPatternToEvents(music, { loops, patterns: LEGACY_PATTERNS });
      return scheduleTrack(track, 'level');
    },

    /**
     * Musica di un livello da un giro già calcolato in secondi, con i timbri
     * ritoccabili. La usa il brano di zona 0: gli eventi arrivano da
     * zone0-chart.js, e ogni livello cambia l'onda del basso e del lead e
     * rimappa qualche tamburo, senza ricaricare il banco della zona.
     */
    playChartLevel(track, { kit: chartKit = DEFAULT_KIT, timbres = null } = {}) {
      if (!track || !Array.isArray(track.events)) return { bpm: 0, duration: 0, events: 0, track: 'level' };
      applyKit(chartKit);
      if (timbres) {
        applyKitTimbres({
          ...kit,
          bass: { ...kit.bass, ...(timbres.bass || {}) },
          top: { ...kit.top, ...(timbres.top || {}) },
          lead: { ...kit.lead, ...(timbres.lead || {}) },
        });
      }
      return scheduleTrack(track, 'level');
    },

    /**
     * Musica di un livello da file MIDI. Accetta un URL, un ArrayBuffer o un
     * oggetto già parsato con @tonejs/midi.
     */
    async playMidiLevel(source, { transpose = 0 } = {}) {
      let midi = source;
      if (typeof source === 'string' || (typeof ArrayBuffer !== 'undefined' && source instanceof ArrayBuffer)) {
        if (!Midi?.Midi?.fromUrl) throw new Error('audio-engine: @tonejs/midi non disponibile');
        midi = typeof source === 'string'
          ? await Midi.Midi.fromUrl(source)
          : new Midi.Midi(source);
      }
      if (!midi) throw new Error('audio-engine: MIDI non valido');
      const track = midiToEvents(midi, { transpose });
      return scheduleTrack(track, 'midi');
    },

    stopMusic,
    applyKit,

    /** Abbassa il master a 400 Hz in acqua o in pausa, come un filtro sub. */
    setUnderwaterMode(isUnderwater) {
      const on = Boolean(isUnderwater);
      if (on === state.underwater) return state.underwater;
      state.underwater = on;
      const target = on ? 400 : 16000;
      if (typeof masterFilter.frequency.rampTo === 'function') masterFilter.frequency.rampTo(target, 0.35);
      else masterFilter.frequency.value = target;
      return state.underwater;
    },

    /** Effetti retro: salto, raccolta, danno (più gli extra del banco). */
    playSfx(type = 'jump') {
      const name = sfxPlayers[type] ? type : null;
      if (name && sfxPlayers[name]) {
        const player = sfxPlayers[name];
        player.volume.value = -6;
        player.start(now());
        if (name === 'damage') damageNoise.triggerAttackRelease(0.2, now(), 0.5);
        return true;
      }
      if (type === 'jump') {
        // Il campione manca: salto sintetizzato, sempre senza file esterni.
        leadSynth.triggerAttackRelease(hz(69), 0.12, now(), 0.4);
        return true;
      }
      return false;
    },

    /** Volume master in [0, 1]; 0 equivale al mute. */
    setVolume(value) {
      const volume = Math.min(1, Math.max(0, Number(value) || 0));
      state.volume = volume;
      state.muted = volume === 0;
      if (state.muted) master.gain.value = 0;
      else if (typeof master.gain.rampTo === 'function') master.gain.rampTo(volume, 0.08);
      else master.gain.value = volume;
      return state.volume;
    },

    setMuted(isMuted) {
      return this.setVolume(isMuted ? 0 : 0.85);
    },

    /**
     * Sposta il trasporto a un secondo dentro il giro corrente. La usa il
     * cursore della barra dell'OST: gli eventi già schedati dopo quella
     * posizione suonano da lì, senza ricostruire il banco né riavviare la
     * traccia da capo.
     */
    seekMusic(seconds) {
      const wanted = Number(seconds);
      if (!Number.isFinite(wanted) || wanted < 0) return false;
      const end = Number(transport.loopEnd) || 0;
      // Il giro si chiude sull'ultimo istante utile: a fine loop il trasporto
      // ripartirebbe da zero e il cursore farebbe un salto all'indietro.
      const target = end > 0 ? Math.min(Math.max(0, wanted), Math.max(0, end - 0.05)) : wanted;
      if (transport.seconds !== undefined) transport.seconds = target;
      else if (transport.position !== undefined) transport.position = target;
      else return false;
      return target;
    },

    /** Pausa del solo trasporto musicale: il pannello OST la usa sul play. */
    pauseMusic() {
      if (!state.playing) return false;
      transport.pause?.();
      state.paused = true;
      return true;
    },

    /** Ripresa dopo pauseMusic, dallo stesso punto. */
    resumeMusic() {
      if (!state.playing) return false;
      transport.start?.();
      state.paused = false;
      return true;
    },

    isPlayingMusic() {
      return state.playing;
    },

    /**
     * Spettro normalizzato in 0..1 per il visualizer dell'OST.
     * La FFT di Tone torna in dB da -100 a 0: qui il fondo è -70 dB, perché
     * sotto quella soglia è il silenzio del contesto e non la musica. Se
     * l'analyser non esiste torna null, così chi disegna sa che non c'è segnale
     * invece di ricevere zeri indistinguibili da una pausa.
     */
    getSpectrum(bars = 32) {
      if (!analyser || typeof analyser.getValue !== 'function') return null;
      let raw = null;
      try { raw = analyser.getValue(); } catch { return null; }
      if (!raw || typeof raw.length !== 'number' || raw.length === 0) return null;
      const count = Math.max(1, Math.trunc(bars) || 32);
      const out = new Float32Array(count);
      const floorDb = -70;
      for (let i = 0; i < count; i += 1) {
        // Il primo bin è la continua: si parte da uno, altrimenti tiene su la
        // prima barra anche quando non suona niente.
        const from = Math.floor((i / count) * raw.length) + 1;
        const to = Math.max(from + 1, Math.floor(((i + 1) / count) * raw.length) + 1);
        let peak = floorDb;
        for (let k = from; k < to && k < raw.length; k += 1) {
          const value = Number(raw[k]);
          if (Number.isFinite(value) && value > peak) peak = value;
        }
        out[i] = Math.max(0, Math.min(1, (peak - floorDb) / -floorDb));
      }
      return out;
    },

    getState() {
      return { ...state, scheduled };
    },

    /** Rilascia nodi e trasporto: il motore non è riutilizzabile dopo. */
    dispose() {
      stopMusic();
      const nodes = [
        master, masterFilter, compressor, analyser, drumBus, bassBus, keysBus, leadBus, sfxBus,
        kickSynth, snareSynth, hatSynth, hatFilter, subBass, bassTop, bassDrive, leadDrive, retroKeys, keysFilter,
        keysReverb, padSampler, leadSynth, leadDelay, damageNoise,
        ...drumPlayers.values(), ...Object.values(sfxPlayers),
      ];
      for (const node of nodes) node?.dispose?.();
      drumPlayers.clear();
      state.playing = false;
      state.track = null;
    },
  };

  return engine;
}
