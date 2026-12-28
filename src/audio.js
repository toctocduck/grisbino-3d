// Audio sintetizzato (WebAudio): nessun file da scaricare.
// Le griglie melodiche stanno nell'arrangiatore, condivise col motore retro.
//
// L'unica eccezione sono i campioni incorporati in `src/shot-samples.js`: un
// WAV in base64 dentro il bundle, decodificato una volta sola da
// `decodeSample`. Nessuna richiesta di rete, ma nemmeno più "tutto sintetizzato".
import { LEGACY_PATTERNS as PATTERNS } from './audio-arranger.js';

/** base64 in byte: `atob` c'è nel browser e in Node da anni. */
function base64Bytes(text) {
  const clean = String(text || '');
  if (typeof atob !== 'function' || !clean) return new Uint8Array(0);
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.timer = null; this.music = null; this.toneSfx = null; this.analyser = null; }
  init() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!this.ctx) {
      this.ctx = new AudioContextClass();
      this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.5; this.master.connect(this.ctx.destination);
    }
    try {
      const resuming = this.ctx.resume();
      resuming?.catch?.(() => {});
    } catch { /* il gesto utente potrebbe non essere disponibile */ }
  }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }
  /**
   * Presa per lo spettro dell'OST. L'AnalyserNode si aggancia al master la
   * prima volta che serve, quindi finché l'OST non si apre non costa niente.
   */
  ensureAnalyser(fftSize = 128) {
    if (this.analyser || !this.ctx || !this.master) return this.analyser || null;
    try {
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = fftSize;
      analyser.smoothingTimeConstant = 0.72;
      this.master.connect(analyser);
      this.analyser = analyser;
    } catch { this.analyser = null; }
    return this.analyser;
  }
  /**
   * Spettro 0..1 per il visualizer, dai byte già in scala dell'AnalyserNode.
   * Null se il contesto non esiste: chi disegna mostra il segnale assente.
   */
  spectrum(bars = 32) {
    const analyser = this.ensureAnalyser();
    if (!analyser || typeof analyser.getByteFrequencyData !== 'function') return null;
    const count = Math.max(1, Math.trunc(bars) || 32);
    const bins = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(bins);
    const out = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      const from = Math.floor((i / count) * bins.length);
      const to = Math.max(from + 1, Math.floor(((i + 1) / count) * bins.length));
      let peak = 0;
      for (let k = from; k < to && k < bins.length; k += 1) if (bins[k] > peak) peak = bins[k];
      out[i] = peak / 255;
    }
    return out;
  }
  tone(f, dur, type = 'square', vol = 0.12, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol = 0.1, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, n = Math.floor(this.ctx.sampleRate * dur), b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(this.master); s.start(t);
  }
  retroFart() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    // Attacco corto e discesa rapida: un "prut" secco, ancora sintetizzato in stile retro.
    o.type = 'square';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(65, t + 0.045);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.16);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.2);
    this.tone(80, 0.14, 'sawtooth', 0.07, -42, 0.018);
    this.noise(0.12, 0.06, 0.012);
  }
  /* ---------- campioni incorporati (src/shot-samples.js) ---------- */
  /**
   * Decodifica una volta il base64 di un campione e lo tiene in cache. Torna
   * l'ingresso della cache, che ha `buffer` solo quando il browser ha finito:
   * `decodeAudioData` è asincrono, quindi il primo tiro può ancora suonare la
   * sintesi e dal secondo parte il campione.
   */
  decodeSample(sample) {
    const id = sample?.id;
    if (!id || !sample.base64) return null;
    if (!this.samples) this.samples = new Map();
    const ready = this.samples.get(id);
    if (ready) return ready;
    if (!this.ctx) return null;
    const entry = { buffer: null };
    this.samples.set(id, entry);
    try {
      const bytes = base64Bytes(sample.base64);
      const decoded = this.ctx.decodeAudioData(bytes.buffer);
      decoded?.then?.((buffer) => { entry.buffer = buffer; });
      decoded?.catch?.((error) => { void error; this.samples.delete(id); });
    } catch {
      // Nessun decoder (contesto finto, browser senza WebAudio): si resta
      // sulla sintesi, il gioco non si ferma per un campione.
      this.samples.delete(id);
      return null;
    }
    return entry;
  }

  /** Precarica un campione senza suonarlo: falso se non c'è contesto. */
  preloadSample(sample) {
    return Boolean(this.decodeSample(sample));
  }

  /** Suona un campione; falso quando non è pronto, muto o senza contesto. */
  playSample(sample) {
    if (!sample || !this.ctx || this.muted) return false;
    const entry = this.decodeSample(sample);
    if (!entry?.buffer) return false;
    const source = this.ctx.createBufferSource();
    source.buffer = entry.buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, Number(sample.volume) || 0));
    source.connect(gain); gain.connect(this.master);
    source.start(this.ctx.currentTime);
    return true;
  }

  sfx(name) {
    // Se il banco retro ha già suonato l'effetto, qui non si fa nulla: evita
    // il doppio suono quando entrambi i motori sono attivi.
    if (this.toneSfx?.(name)) return;
    switch (name) {
      case 'jump': this.tone(300, 0.15, 'square', 0.1, 300); break;
      case 'double': this.tone(450, 0.15, 'square', 0.1, 400); break;
      case 'land': this.noise(0.08, 0.06); break;
      case 'gem': this.tone(880, 0.08, 'sine', 0.12); this.tone(1320, 0.1, 'sine', 0.1, 0, 0.05); break;
      case 'charge': this.noise(0.35, 0.12); this.tone(180, 0.3, 'sawtooth', 0.08, 200); break;
      case 'fart': this.retroFart(); break;
      case 'slap': this.tone(110, 0.3, 'sawtooth', 0.2, -60); this.noise(0.12, 0.08); break;
      // Armi personali degli amici: un timbro per strumento, sempre sintetizzato.
      case 'shovel': this.noise(0.14, 0.12); this.tone(140, 0.18, 'square', 0.1, -60, 0.04); this.tone(700, 0.1, 'triangle', 0.05, -300, 0.06); break;
      case 'guitar': this.tone(165, 0.24, 'sawtooth', 0.09, -30); this.tone(220, 0.24, 'sawtooth', 0.08, -20, 0.01); this.tone(330, 0.2, 'square', 0.05, -40, 0.02); break;
      case 'flute': this.tone(1046, 0.1, 'sine', 0.1); this.tone(1318, 0.09, 'sine', 0.09, 0, 0.07); this.tone(1568, 0.12, 'sine', 0.08, 0, 0.14); break;
      case 'drum': this.tone(72, 0.3, 'sine', 0.22, -30); this.noise(0.16, 0.1); break;
      case 'piano': [262, 330, 392].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.07, 0, i * 0.012)); break;
      case 'bell': this.tone(1200, 0.3, 'triangle', 0.09); this.tone(1800, 0.22, 'triangle', 0.05, 0, 0.03); break;
      case 'bubble': this.tone(240, 0.18, 'sine', 0.12, 260); this.tone(180, 0.12, 'sine', 0.08, 120, 0.06); break;
      case 'punch': this.tone(160, 0.12, 'square', 0.14, -80); this.noise(0.06, 0.07); break;
      case 'glitch': [1400, 320, 900, 180].forEach((f, i) => this.tone(f, 0.05, 'square', 0.07, 0, i * 0.035)); break;
      case 'sizzle': this.noise(0.24, 0.1); this.tone(520, 0.1, 'triangle', 0.05, -300, 0.02); break;
      case 'harpsichord': [523, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.07, 0, i * 0.02)); break;
      case 'deepbass': this.tone(65, 0.42, 'sawtooth', 0.2, -20); this.tone(98, 0.36, 'triangle', 0.08, 0, 0.02); break;
      case 'rocket': this.noise(0.3, 0.1); this.tone(300, 0.34, 'sawtooth', 0.08, 900, 0.02); break;
      case 'organ': [196, 247, 294, 392].forEach((f, i) => this.tone(f, 0.44, 'sine', 0.07, 0, i * 0.015)); break;
      case 'whistle': this.tone(1400, 0.18, 'sine', 0.09, 500); this.tone(1860, 0.14, 'sine', 0.06, 300, 0.09); break;
      case 'roots': this.noise(0.3, 0.1); this.tone(90, 0.26, 'triangle', 0.12, -40); break;
      case 'boot': this.noise(0.18, 0.14); this.tone(110, 0.2, 'square', 0.16, -70); this.tone(320, 0.1, 'triangle', 0.05, -160, 0.03); break;
      case 'harp': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.07, 0, i * 0.045)); break;
      case 'horn': this.tone(220, 0.24, 'sawtooth', 0.10, 160); this.tone(165, 0.2, 'sawtooth', 0.06, 90, 0.02); break;
      case 'squeeze': this.tone(300, 0.26, 'sawtooth', 0.08, 80); this.tone(320, 0.26, 'sawtooth', 0.07, -80, 0.015); break;
      case 'trumpet': this.tone(440, 0.18, 'square', 0.08, 120); this.tone(554, 0.16, 'square', 0.06, 80, 0.06); break;
      case 'wood': this.noise(0.1, 0.12); this.tone(140, 0.12, 'square', 0.1, -60); break;
      case 'harmonica': this.tone(392, 0.24, 'square', 0.07); this.tone(415, 0.24, 'square', 0.06, 0, 0.01); break;
      case 'violin': this.tone(880, 0.3, 'sawtooth', 0.07, 40); this.tone(1174, 0.24, 'triangle', 0.05, 0, 0.03); break;
      case 'ballad': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.07, 0, i * 0.06)); this.tone(196, 0.42, 'sine', 0.06, 0, 0.02); break;
      case 'mandolin': [659, 880, 659, 880].forEach((f, i) => this.tone(f, 0.09, 'triangle', 0.06, 0, i * 0.05)); break;
      case 'throw': this.noise(0.07, 0.05, 0.01); this.tone(1500, 0.07, 'triangle', 0.05, -800); break;
      case 'hit': this.tone(260, 0.12, 'square', 0.12, -150); break;
      case 'clang': this.tone(700, 0.12, 'triangle', 0.12, -400); break;
      case 'powerup': [392, 523, 784, 1047].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.11, 0, i * 0.055)); break;
      case 'hurt': this.tone(220, 0.3, 'sawtooth', 0.15, -160); break;
      case 'break': this.noise(0.2, 0.14); this.tone(200, 0.1, 'square', 0.08, -80); break;
      case 'spring': this.tone(250, 0.3, 'sine', 0.15, 700); break;
      case 'slam': this.tone(70, 0.5, 'sawtooth', 0.25, -40); this.noise(0.3, 0.15); break;
      case 'free': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.15, 'triangle', 0.14, 0, i * 0.08)); break;
      case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.2, 'square', 0.1, 0, i * 0.11)); break;
      case 'die': this.tone(300, 0.6, 'sawtooth', 0.15, -250); break;
      default: break;
    }
  }

  /* ---------- versi dei personaggi ---------- */
  /**
   * Un verso sintetizzato per ogni specie. Il profilo arriva da `voices.js`:
   * qui si decide solo come suonarlo. Il throttle evita che venti fette in fila
   * diventino una marmellata di versi sovrapposti.
   * @param {{kind:string,pitch:number,formants:number[],duration:number,gender:string}} profile
   */
  voice(profile) {
    if (!this.ctx || !profile) return false;
    const t = this.ctx.currentTime;
    if (t - (this.lastVoiceAt ?? -1) < 0.055) return false;
    this.lastVoiceAt = t;
    const pitch = Math.max(40, Number(profile.pitch) || 200);
    const dur = Math.max(0.06, Number(profile.duration) || 0.3);
    const kind = profile.kind || 'human';
    // Il gain del verso è basso: la raccolta ha già il suo ping, il verso è colore.
    const bus = this.ctx.createGain();
    bus.gain.value = 0.9;
    bus.connect(this.master);

    const tone = (type, freq, length = dur, volume = 0.12, slideTo = 0, delay = 0) => {
      const osc = this.ctx.createOscillator();
      const start = t + delay;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), start + length);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.03, length * 0.3));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain); gain.connect(bus);
      osc.start(start); osc.stop(start + length + 0.02);
    };
    const band = (freq, q, source) => {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
      source.connect(filter); filter.connect(bus);
      return filter;
    };
    const breath = (length, volume, cutoff, highpass = false, delay = 0) => {
      const rate = this.ctx.sampleRate;
      const size = Math.max(1, Math.floor(rate * length));
      const buffer = this.ctx.createBuffer(1, size, rate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
      const source = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      const start = t + delay;
      source.buffer = buffer;
      filter.type = highpass ? 'highpass' : 'lowpass';
      filter.frequency.value = cutoff;
      gain.gain.value = volume;
      source.connect(filter); filter.connect(gain); gain.connect(bus);
      source.start(start);
    };

    switch (kind) {
      case 'cat': {
        // Miao: dente di sega con calo di tono e nasale risonante.
        tone('sawtooth', pitch * 1.16, dur, 0.11, pitch * 0.82);
        tone('sine', pitch * 2.02, dur * 0.8, 0.05, pitch * 1.7);
        breath(dur * 0.5, 0.03, 1400);
        break;
      }
      case 'duck': {
        // Qua: quadra nasale, due colpi di filtro.
        tone('square', pitch * 1.25, dur * 0.55, 0.1, pitch * 0.9);
        tone('square', pitch * 1.1, dur * 0.4, 0.07, pitch * 0.85, dur * 0.45);
        breath(dur * 0.6, 0.04, 2200);
        break;
      }
      case 'rabbit': {
        // Fischio soffiato, con un colpo di glottide.
        tone('sine', pitch, dur * 0.7, 0.08, pitch * 1.45);
        breath(dur, 0.05, 3200, true);
        break;
      }
      case 'crow': {
        // Cra rauco: sega grave più rumore in banda.
        tone('sawtooth', pitch, dur, 0.1, pitch * 0.86);
        breath(dur * 0.9, 0.06, 1500);
        tone('sawtooth', pitch * 1.02, dur * 0.7, 0.06, pitch * 0.9, dur * 0.15);
        break;
      }
      case 'woodpecker': {
        // Tic secco, due colpi di becco.
        tone('square', pitch, 0.05, 0.1, pitch * 0.7);
        tone('square', pitch * 1.1, 0.05, 0.08, pitch * 0.75, 0.075);
        breath(0.04, 0.08, 2400, true);
        breath(0.04, 0.06, 2400, true, 0.075);
        break;
      }
      case 'canary': {
        // Squit: tre note acute con glissando verso l'alto.
        tone('sine', pitch, 0.07, 0.09, pitch * 1.2);
        tone('sine', pitch * 1.18, 0.07, 0.08, pitch * 1.4, 0.07);
        tone('sine', pitch * 1.05, 0.09, 0.07, pitch * 1.3, 0.14);
        break;
      }
      case 'snail': {
        // Slurp: sinusoide che scivola su e giù, rumore basso.
        tone('sine', pitch * 0.8, dur, 0.09, pitch * 1.5);
        tone('sine', pitch * 1.5, dur * 0.5, 0.05, pitch * 0.9, dur * 0.4);
        breath(dur * 0.7, 0.05, 700);
        break;
      }
      case 'turnip': {
        // Blub: due bolle gravi.
        tone('sine', pitch, dur * 0.4, 0.12, pitch * 0.7);
        tone('sine', pitch * 0.85, dur * 0.4, 0.09, pitch * 0.6, dur * 0.3);
        break;
      }
      case 'tree': {
        // Grr: scricchiolio di legno, grave e lungo.
        tone('sawtooth', pitch, dur, 0.1, pitch * 1.18);
        breath(dur, 0.07, 420);
        break;
      }
      case 'bush': {
        // Shh: solo fruscio, con un filo di tono.
        breath(dur, 0.09, 2600, true);
        tone('triangle', pitch, dur * 0.5, 0.03, pitch * 0.9);
        break;
      }
      case 'android': {
        // Tre bip quadri in discesa e di nuovo su: il saluto di un modem, non un
        // clacson. Così ChatGippitì non si confonde con il camioncino di Matteo.
        tone('square', pitch, dur * 0.28, 0.07);
        tone('square', pitch * 0.8, dur * 0.28, 0.06, 0, dur * 0.34);
        tone('square', pitch * 1.2, dur * 0.24, 0.05, pitch * 1.2, dur * 0.6);
        break;
      }
      case 'truck': {
        // Clacson: due note a distanza di quinta, entrambe tenute.
        tone('sawtooth', pitch, dur * 0.9, 0.06);
        tone('sawtooth', pitch * 1.5, dur * 0.9, 0.05);
        break;
      }
      case 'human':
      default: {
        // Umano: sorgente glottidale filtrata sulle due formanti, poi coda nasale.
        const [f1, f2] = Array.isArray(profile.formants) && profile.formants.length ? profile.formants : [520, 1180];
        const source = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        source.type = 'sawtooth';
        source.frequency.setValueAtTime(pitch, t);
        source.frequency.linearRampToValueAtTime(pitch * 0.94, t + dur);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.5, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        source.connect(gain);
        band(f1, 7, gain);
        band(f2, 9, gain);
        const low = this.ctx.createBiquadFilter();
        low.type = 'lowpass'; low.frequency.value = f1 * 0.9;
        gain.connect(low); low.connect(bus);
        source.start(t); source.stop(t + dur + 0.02);
        // Vibrato leggero e coda nasale: senza, il vocale suona da sintetizzatore.
        const vibrato = this.ctx.createOscillator();
        const depth = this.ctx.createGain();
        vibrato.frequency.value = 5.4;
        depth.gain.value = pitch * 0.012;
        vibrato.connect(depth); depth.connect(source.frequency);
        vibrato.start(t); vibrato.stop(t + dur + 0.02);
        tone('sine', pitch * 0.98, dur * 0.6, 0.035, pitch * 0.9, dur * 0.35);
        break;
      }
    }
    return true;
  }

  startMusic(m) {
    this.stopMusic(); if (!this.ctx) return;
    const pat = PATTERNS[m.pat], step = 60 / m.bpm / 4; let i = 0, next = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => {
      while (next < this.ctx.currentTime + 0.2) {
        const n = pat[i % 16], t = next;
        if (n !== null) {
          const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
          o.type = 'sawtooth'; o.frequency.value = m.root * Math.pow(2, n / 12); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(200, t + step * 1.8);
          g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + step * 1.9);
          o.connect(f); f.connect(g); g.connect(this.master); o.start(t); o.stop(t + step * 2);
        }
        if (i % 4 === 0) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.16); }
        if (i % 2 === 1) { const n2 = Math.floor(this.ctx.sampleRate * 0.04), b = this.ctx.createBuffer(1, n2, this.ctx.sampleRate), d = b.getChannelData(0); for (let k = 0; k < n2; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / n2); const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); g.gain.value = 0.05; s.buffer = b; s.connect(g); g.connect(this.master); s.start(t); }
        next += step; i++;
      }
    }, 50);
  }
  stopMusic() { if (this.timer) clearInterval(this.timer); this.timer = null; }
}
