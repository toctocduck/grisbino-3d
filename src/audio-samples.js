// Campioni procedurali del banco audio: nessun WAV, MP3 o SoundFont nel
// repository. Ogni timbro nasce da un buffer calcolato a runtime con DSP minimo,
// quindi ha attacco, corpo e coda come un campione di console, non una forma
// d'onda nuda tenuta aperta. Tutto deterministico: il rumore usa un generatore
// con seme, così due esecuzioni producono lo stesso campione e i test possono
// confrontare le forme.

import { kitFor } from './audio-kits.js';

const TAU = Math.PI * 2;

/** Generatore pseudo-casuale deterministico: serve al rumore dei tamburi. */
export function seededRandom(seed = 1) {
  let state = (Math.floor(seed) || 1) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const fade = (i, total, tail = 0.004) => {
  const out = total - i;
  return out < tail * total ? Math.max(0, out / (tail * total)) : 1;
};

/** Filtro a un polo: passa-basso e passa-alto ricavati per differenza. */
function onePole(data, sampleRate, cutoff, highpass = false) {
  const k = 1 - Math.exp((-TAU * cutoff) / sampleRate);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last += (data[i] - last) * k;
    data[i] = highpass ? data[i] - last : last;
  }
  return data;
}

/** Cassa liquida: sinusoide che scende di tono, click iniziale, coda corta. */
export function renderKick(sampleRate = 44100, { start = 120, end = 48, decay = 0.36, click = 0.35, seed = 7 } = {}) {
  const length = Math.floor(sampleRate * (decay * 2.6));
  const data = new Float32Array(length);
  const noise = seededRandom(seed);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const freq = end + (start - end) * Math.exp(-t * 26);
    phase += (TAU * freq) / sampleRate;
    const body = Math.sin(phase) * Math.exp(-t / decay);
    const snap = i < sampleRate * 0.012 ? (noise() * 2 - 1) * click * (1 - i / (sampleRate * 0.012)) : 0;
    data[i] = (body * 0.92 + snap) * fade(i, length, 0.02);
  }
  return data;
}

/**
 * Livello di picco uniforme: i tamburi si confrontano per timbro, non per
 * fortuna della forma d'onda.
 */
function normalizePeak(data, target = 0.85) {
  let peak = 0;
  for (const value of data) peak = Math.max(peak, Math.abs(value));
  if (peak > 0) {
    const gain = target / peak;
    for (let i = 0; i < data.length; i++) data[i] *= gain;
  }
  return data;
}

/**
 * Rullante drum and bass: crack di rumore filtrato più un corpo di pelle
 * cortissimo. Il corpo dura pochi millisecondi apposta: una sinusoide lunga
 * sulla fondamentale del tamburo si sente come una nota fissa, e il vecchio
 * 185 Hz era un fa diesis che stonava con gli accordi in la minore della home.
 */
export function renderSnare(sampleRate = 44100, { tone = 185, decay = 0.17, noiseMix = 0.7, seed = 11 } = {}) {
  const hissDecay = Math.max(0.02, decay * 0.75);
  const length = Math.floor(sampleRate * Math.max(0.14, hissDecay * 3.2));
  const data = new Float32Array(length);
  const noise = seededRandom(seed);
  const bodyDecay = Math.max(0.008, Math.min(0.045, decay * 0.16));
  let low = 0;
  let high = 0;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    low += (TAU * tone) / sampleRate;
    high += (TAU * tone * 1.7) / sampleRate;
    // Due parziali ravvicinate e smorzate subito: il "tok" della pelle.
    const shell = (Math.sin(low) * 0.72 + Math.sin(high) * 0.28) * Math.exp(-t / bodyDecay);
    const hiss = (noise() * 2 - 1) * Math.exp(-t / hissDecay);
    data[i] = (shell * (1 - noiseMix) * 1.4 + hiss * noiseMix) * fade(i, length, 0.02);
  }
  // Passa-banda del crack: via il sub che litiga con la cassa, via il fritto.
  onePole(data, sampleRate, 150, true);
  onePole(data, sampleRate, 6200);
  return normalizePeak(data, 0.84);
}

/** Rullante fantasma: più corto e più chiuso, per il groove. */
export function renderGhostSnare(sampleRate = 44100, { seed = 13, tone = 210, decay = 0.07, noiseMix = 0.9 } = {}) {
  return renderSnare(sampleRate, { tone, decay, noiseMix, seed });
}

/** Charleston chiuso: rumore passa-alto con inviluppo a punta. */
export function renderHat(sampleRate = 44100, { decay = 0.035, cutoff = 6800, seed = 17 } = {}) {
  const length = Math.floor(sampleRate * (decay * 6));
  const data = new Float32Array(length);
  const noise = seededRandom(seed);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    data[i] = (noise() * 2 - 1) * Math.exp(-t / decay) * fade(i, length, 0.03);
  }
  onePole(data, sampleRate, cutoff, true);
  onePole(data, sampleRate, cutoff * 0.8, true);
  return data;
}

/** Clap drum and bass: tre colpi di rumore ravvicinati, non un rullante più forte. */
export function renderClap(sampleRate = 44100, { decay = 0.11, seed = 31 } = {}) {
  const length = Math.floor(sampleRate * (decay * 4));
  const data = new Float32Array(length);
  const noise = seededRandom(seed);
  const bursts = [0, 0.011, 0.023];
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let env = 0;
    for (const offset of bursts) {
      if (t >= offset) env += Math.exp(-(t - offset) / (decay * 0.5));
    }
    data[i] = (noise() * 2 - 1) * env * 0.5 * fade(i, length, 0.05);
  }
  onePole(data, sampleRate, 1500);
  onePole(data, sampleRate, 5200, true);
  return data;
}

/** Ride: parziali inarmonici più rumore alto, coda lunga per il flow del drop. */
export function renderRide(sampleRate = 44100, { decay = 0.26, base = 520, seed = 37 } = {}) {
  const length = Math.floor(sampleRate * (decay * 4.4));
  const data = new Float32Array(length);
  const noise = seededRandom(seed);
  const partials = [[1, 1], [1.73, 0.62], [2.41, 0.45], [3.17, 0.3], [4.09, 0.2]];
  // La fondamentale del metallo arriva dal kit: 520 è il riferimento storico,
  // un valore più basso dà un ride scuro (il deserto), uno più alto metallico.
  const root = Number.isFinite(Number(base)) && base >= 80 ? Number(base) : 520;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let metal = 0;
    for (const [ratio, amp] of partials) metal += Math.sin(TAU * root * ratio * t) * amp;
    const env = Math.exp(-t / decay) + 0.3 * Math.exp(-t / (decay * 0.25));
    data[i] = (metal * 0.16 + (noise() * 2 - 1) * 0.35) * env * fade(i, length, 0.05);
  }
  onePole(data, sampleRate, 4200, true);
  return data;
}

/**
 * Pad campionato per il banco tastiere: accordo additivo con attacco lento e
 * leggera desafinazione, così il campione suona come un preset di console
 * campionato invece di un oscillatore acceso a caso.
 */
export function renderPad(sampleRate = 44100, { frequency = 261.63, duration = 1.7, bright = 0.55 } = {}) {
  const length = Math.floor(sampleRate * duration);
  const data = new Float32Array(length);
  const partials = [[1, 1], [2, 0.42 * bright], [3, 0.22 * bright], [4, 0.12 * bright], [5, 0.07 * bright], [7, 0.04 * bright]];
  const detune = [0.9985, 1, 1.0015];
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const attack = Math.min(1, t / 0.14);
    const body = Math.exp(-t / (duration * 0.75));
    let value = 0;
    for (const ratio of detune) {
      for (const [mult, amp] of partials) {
        value += Math.sin(TAU * frequency * mult * ratio * t) * amp;
      }
    }
    data[i] = (value / (partials.length * detune.length)) * attack * body * fade(i, length, 0.08);
  }
  return data;
}

/** Nota di basso campionata: sub tondo con un filo di armonica. */
export function renderSubNote(sampleRate = 44100, { frequency = 55, duration = 0.9 } = {}) {
  const length = Math.floor(sampleRate * duration);
  const data = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, t / 0.02) * Math.exp(-t / (duration * 0.6));
    const value = Math.sin(TAU * frequency * t) * 0.9 + Math.sin(TAU * frequency * 2 * t) * 0.12;
    data[i] = value * env * fade(i, length, 0.06);
  }
  return data;
}

/** One-shot per gli effetti: salto, raccolta, danno. */
export function renderBlip(sampleRate = 44100, { from = 420, to = 880, duration = 0.14, square = 0.35 } = {}) {
  const length = Math.floor(sampleRate * duration);
  const data = new Float32Array(length);
  let phase = 0, phase2 = 0;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const k = t / duration;
    const freq = from + (to - from) * k;
    phase += (TAU * freq) / sampleRate;
    phase2 += (TAU * freq * 2) / sampleRate;
    const env = Math.exp(-t / (duration * 0.45));
    const sine = Math.sin(phase);
    const hard = Math.sign(Math.sin(phase2)) * 0.6;
    data[i] = (sine * (1 - square) + hard * square) * env * fade(i, length, 0.05);
  }
  return data;
}

/** Colpo subito: rumore grave più calo di tono, per il danno. */
export function renderImpact(sampleRate = 44100, { duration = 0.28, seed = 23 } = {}) {
  const length = Math.floor(sampleRate * duration);
  const data = new Float32Array(length);
  const noise = seededRandom(seed);
  let phase = 0, last = 0;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    phase += (TAU * (150 * Math.exp(-t * 12) + 42)) / sampleRate;
    last += ((noise() * 2 - 1) - last) * 0.08;
    const env = Math.exp(-t / (duration * 0.35));
    data[i] = (Math.sin(phase) * 0.7 + last * 0.6) * env * fade(i, length, 0.05);
  }
  return data;
}

/** Note MIDI della batteria: mappatura standard General MIDI, come richiesto. */
export const DRUM_MAP = {
  kick: 36,
  snare: 38,
  clap: 39,
  snareGhost: 40,
  hatClosed: 42,
  hatPedal: 44,
  hatOpen: 46,
  ride: 51,
};

/**
 * Banco completo di campioni per un kit di zona: tamburi, ancoraggi del pad
 * (una nota ogni ottava, il resto lo aggiusta il campionatore) e one-shot degli
 * effetti. Gli effetti non cambiano con la zona; i tamburi e il pad sì.
 *
 * @param {number} [sampleRate]
 * @param {string|object} [source] id del kit, zona o oggetto già risolto
 */
export function buildSampleBank(sampleRate = 44100, source = undefined) {
  const kit = kitFor(source);
  const notes = { 48: 130.81, 60: 261.63, 72: 523.25 };
  const keys = {};
  for (const [midi, frequency] of Object.entries(notes)) {
    keys[midi] = renderPad(sampleRate, { frequency, bright: kit.pad.bright, duration: kit.pad.duration });
  }
  return {
    sampleRate,
    kit: kit.id,
    kitName: kit.name,
    drums: {
      [DRUM_MAP.kick]: renderKick(sampleRate, kit.kick),
      [DRUM_MAP.snare]: renderSnare(sampleRate, kit.snare),
      [DRUM_MAP.snareGhost]: renderGhostSnare(sampleRate, kit.ghost),
      [DRUM_MAP.hatClosed]: renderHat(sampleRate, kit.hat),
      [DRUM_MAP.hatPedal]: renderHat(sampleRate, { ...kit.hat, decay: kit.hat.decay * 0.6, seed: 19 }),
      [DRUM_MAP.hatOpen]: renderHat(sampleRate, { ...kit.openHat, seed: 29 }),
      [DRUM_MAP.clap]: renderClap(sampleRate, { decay: kit.clap.decay }),
      [DRUM_MAP.ride]: renderRide(sampleRate, kit.ride),
    },
    keys,
    sfx: {
      jump: renderBlip(sampleRate, { from: 320, to: 760, duration: 0.13 }),
      collect: renderBlip(sampleRate, { from: 760, to: 1320, duration: 0.1, square: 0.15 }),
      damage: renderImpact(sampleRate),
    },
  };
}
