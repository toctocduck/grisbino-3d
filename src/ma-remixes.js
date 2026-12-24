// Cinque riletture del tema di Marie Antoine, una per genere.
//
// Il materiale è quello vero: le note di `midi-charts.js` per il brano «ma»
// (basso, due tastiere, acuto, batteria), ricondotte a un tempo interno in
// battiti invece che in secondi. Da lì ogni remix cambia tre cose e lascia
// stare la quarta: il tempo, la batteria, l'articolazione delle parti e i
// timbri. La melodia e gli accordi restano quelli del mago, altrimenti non
// sarebbe un remix ma un altro pezzo.
//
// La misura del brano è 8/4: ventisei battute da otto battiti, quindi 208
// battiti in tutto. Ogni remix suona gli stessi 208 battiti a un BPM diverso,
// e la durata è una conseguenza: 208 * 60 / BPM. Nessun evento è casuale: due
// chiamate con lo stesso id danno lo stesso identico elenco, e i test lo
// verificano.
//
// Formato degli eventi: quello che vuole `scheduleTrack`, cioè secondi e non
// battiti, come per gli altri brani del gioco.

import {
  MA_CHART_BARS, MA_CHART_BEATS_PER_BAR, MA_CHART_BPM, liftToAudible, midiChartEvents,
} from './midi-charts.js';
import { DRUM_MAP } from './audio-samples.js';
import { dnbHits } from './dnb.js';

/** Il tempo da cui parte tutto: il tema del mago. */
export const MA_SOURCE_BPM = MA_CHART_BPM;

/** Otto battiti per battuta (8/4): la misura del brano, non un 4/4. */
export const MA_BEATS_PER_BAR = MA_CHART_BEATS_PER_BAR;

/** Ventisei battute, come il MIDI. */
export const MA_BARS = MA_CHART_BARS;

/** Battiti totali del giro: la lunghezza non cambia mai fra i remix. */
export const MA_TOTAL_BEATS = MA_BARS * MA_BEATS_PER_BAR;

/** Le cinque riletture, con quello che serve al catalogo e al motore. */
export const MA_REMIXES = Object.freeze([
  Object.freeze({
    id: 'ma-reggaeton',
    style: 'reggaeton',
    name: "Marie Antoine's Theme · reggaeton",
    bpm: 96,
    kit: 'paese',
    timbres: Object.freeze({ bass: Object.freeze({ wave: 'sine' }), lead: Object.freeze({ wave: 'triangle' }) }),
    note: 'dembow: tresillo di cassa, rullante in levare, accordi in skank e basso corto.',
  }),
  Object.freeze({
    id: 'ma-metal',
    style: 'epic metal',
    name: "Marie Antoine's Theme · epic metal",
    bpm: 150,
    kit: 'epico',
    timbres: Object.freeze({ bass: Object.freeze({ wave: 'sawtooth' }), lead: Object.freeze({ wave: 'sawtooth' }) }),
    note: "cassa in sedicesimi, accordi di quinta, melodia raddoppiata all'ottava.",
  }),
  Object.freeze({
    id: 'ma-trance',
    style: 'tech trance',
    name: "Marie Antoine's Theme · tech trance",
    bpm: 140,
    kit: 'digitale',
    timbres: Object.freeze({ bass: Object.freeze({ wave: 'square' }), lead: Object.freeze({ wave: 'sawtooth' }) }),
    note: 'cassa su ogni battito, basso in levare, melodia a gate di sedicesimi.',
  }),
  Object.freeze({
    id: 'ma-dnb',
    style: 'drum and bass',
    name: "Marie Antoine's Theme · drum and bass",
    bpm: 174,
    kit: 'ring',
    timbres: Object.freeze({ bass: Object.freeze({ wave: 'sine' }), lead: Object.freeze({ wave: 'triangle' }) }),
    note: 'due passi e rolling, sub lungo e galoppo di basso.',
  }),
  Object.freeze({
    id: 'ma-chip',
    style: 'chiptune',
    name: "Marie Antoine's Theme · chiptune",
    bpm: 152,
    kit: 'digitale',
    timbres: Object.freeze({ bass: Object.freeze({ wave: 'square' }), lead: Object.freeze({ wave: 'square' }) }),
    note: 'onde quadre, note corte, arpeggio di sedicesimi sugli accordi.',
  }),
]);

/** Il remix richiesto, o null. */
export function maRemix(id = '') {
  return MA_REMIXES.find((remix) => remix.id === id) || null;
}

/** Gli id dei remix, comodi per i test e per il catalogo. */
export function maRemixIds() {
  return MA_REMIXES.map((remix) => remix.id);
}

/** Quanti secondi dura un remix: 208 battiti al suo BPM. */
export function maRemixSeconds(id = '') {
  const remix = maRemix(id);
  if (!remix) return 0;
  return Number(((MA_TOTAL_BEATS * 60) / remix.bpm).toFixed(3));
}

/* ---------- il materiale di partenza, letto una volta sola ---------- */

const DRUM = DRUM_MAP;

/** Sezione di una battuta: serve all'arrangiamento, non alla melodia. */
export function maSectionAt(bar = 0) {
  const index = Math.max(0, Math.trunc(Number(bar) || 0));
  if (index < 2) return 'intro';
  if (index < 10) return 'a';
  if (index < 18) return 'b';
  if (index < 20) return 'break';
  return 'c';
}

let analysis = null;

/**
 * Il brano ridotto a battute: per ognuna la fondamentale del basso, gli accordi
 * delle tastiere e le note dell'acuto con il loro inizio in battiti. Così i
 * remix lavorano su una griglia musicale e non su millisecondi sparsi.
 *
 * Basso e accordi passano da `liftToAudible`, quindi entrano nel remix già nel
 * registro in cui si sentono. Il tema è scritto su E1 e sulle ottave basse delle
 * tastiere, dove un remix elettronico non ha niente da suonare: su casse piccole
 * resterebbe solo la batteria, come nel brano originale. L'acuto invece sta già
 * fra 349 e 784 Hz e resta com'è scritto.
 */
export function maBars() {
  if (analysis) return analysis;
  const sourceBeat = 60 / MA_SOURCE_BPM;
  const bars = Array.from({ length: MA_BARS }, () => ({ root: null, chord: [], melody: [] }));
  for (const event of midiChartEvents('ma')) {
    const beats = event.time / sourceBeat;
    const bar = Math.min(MA_BARS - 1, Math.max(0, Math.floor(beats / MA_BEATS_PER_BAR)));
    const at = beats - bar * MA_BEATS_PER_BAR;
    const duration = event.duration / sourceBeat;
    const slot = bars[bar];
    if (event.instrument === 'bass') {
      // La fondamentale è la nota più grave della battuta, non l'ultima: il
      // brano alterna passaggi e ritorni, e il grave resta il centro.
      const note = liftToAudible(event.midi);
      if (slot.root === null || note < slot.root) slot.root = note;
    } else if (event.instrument === 'keys') {
      const note = liftToAudible(event.midi);
      if (!slot.chord.includes(note)) slot.chord.push(note);
    } else if (event.instrument === 'lead') {
      slot.melody.push({ at, midi: event.midi, duration, velocity: event.velocity });
    }
  }
  // Una battuta senza basso o senza accordi prende il valore della precedente,
  // così non si apre un buco armonico di un battito.
  let root = liftToAudible(45);
  let chord = [...new Set([45, 52, 57].map((note) => liftToAudible(note)))].sort((a, b) => a - b);
  for (const slot of bars) {
    if (slot.root === null) slot.root = root;
    else root = slot.root;
    if (!slot.chord.length) slot.chord = chord.slice();
    else {
      slot.chord.sort((a, b) => a - b);
      chord = slot.chord.slice(0, 4);
    }
    slot.melody.sort((a, b) => a.at - b.at);
  }
  analysis = bars;
  return analysis;
}

/** Solo per i test: rilegge il materiale dalla sorgente. */
export function resetMaRemixCache() {
  analysis = null;
  built.clear();
}

/* ---------- le batterie ---------- */

function dembow(bar, section, push) {
  const base = bar * MA_BEATS_PER_BAR;
  for (const offset of [0, 4]) {
    push('drums', DRUM.kick, base + offset, 0.08, 1);
    push('drums', DRUM.kick, base + offset + 1.5, 0.08, 0.86);
    push('drums', DRUM.kick, base + offset + 3, 0.08, 0.92);
    if (section !== 'break' && section !== 'intro') {
      push('drums', DRUM.snare, base + offset + 2, 0.08, 0.92);
      push('drums', DRUM.snare, base + offset + 3.5, 0.08, 0.6);
    }
    for (let step = 0; step < 8; step += 1) {
      push('drums', DRUM.hatClosed, base + offset + step * 0.5, 0.06, step % 2 ? 0.26 : 0.4);
    }
  }
}

function metalDrums(bar, section, push) {
  const base = bar * MA_BEATS_PER_BAR;
  // Cassa in sedicesimi: è il marchio del genere, e negli stacchi si dirada.
  const steps = section === 'break' ? 8 : 32;
  for (let step = 0; step < steps; step += 1) {
    const accent = step % 8 === 0 ? 1 : step % 4 === 0 ? 0.82 : 0.58;
    push('drums', DRUM.kick, base + step * 0.25, 0.08, accent);
  }
  for (const offset of [0, 4]) {
    push('drums', DRUM.snare, base + offset + 1, 0.08, 1);
    push('drums', DRUM.snare, base + offset + 3, 0.08, 1);
    push('drums', DRUM.ride, base + offset, 0.08, 0.46);
  }
  if (bar % 8 === 0) push('drums', DRUM.ride, base, 0.08, 0.9);
}

function tranceDrums(bar, section, push) {
  const base = bar * MA_BEATS_PER_BAR;
  if (section !== 'break') {
    for (let beat = 0; beat < MA_BEATS_PER_BAR; beat += 1) {
      push('drums', DRUM.kick, base + beat, 0.08, beat % 4 === 0 ? 1 : 0.9);
    }
  }
  for (const offset of [0, 4]) {
    push('drums', DRUM.hatOpen, base + offset + 0.5, 0.08, 0.36);
    push('drums', DRUM.hatOpen, base + offset + 2.5, 0.08, 0.36);
    push('drums', DRUM.clap, base + offset + 1, 0.08, 0.7);
    push('drums', DRUM.clap, base + offset + 3, 0.08, 0.7);
  }
  for (let step = 0; step < 16; step += 1) {
    push('drums', DRUM.hatClosed, base + step * 0.5, 0.05, step % 2 ? 0.16 : 0.24);
  }
}

function dnbDrums(bar, section, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const name = section === 'break' ? 'break' : section === 'b' || section === 'c' ? 'rolling' : 'twoStep';
  for (const offset of [0, 4]) {
    const index = bar * 2 + (offset ? 1 : 0);
    for (const hit of dnbHits(name, index)) {
      push('drums', DRUM[hit.drum] ?? DRUM.snare, base + offset + hit.step * 0.25, 0.08, hit.velocity);
    }
  }
}

function chipDrums(bar, section, push) {
  const base = bar * MA_BEATS_PER_BAR;
  for (const offset of [0, 4]) {
    push('drums', DRUM.kick, base + offset, 0.06, 1);
    push('drums', DRUM.kick, base + offset + 2, 0.06, 0.8);
    if (section !== 'break') {
      push('drums', DRUM.snare, base + offset + 1, 0.06, 0.9);
      push('drums', DRUM.snare, base + offset + 3, 0.06, 0.9);
    }
    for (let step = 0; step < 8; step += 1) {
      push('drums', DRUM.hatClosed, base + offset + step * 0.5, 0.04, step % 2 ? 0.2 : 0.32);
    }
  }
  if (bar % 4 === 3) push('drums', DRUM.ride, base + 7.5, 0.06, 0.5);
}

/* ---------- le parti suonate ---------- */

function reggaetonTones(bar, section, slot, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const { root, chord, melody } = slot;
  const bass = [0, 1.5, 3, 4, 5.5, 7];
  bass.forEach((at, index) => {
    push('bass', index === 5 ? root + 7 : root, base + at, 0.42, index === 0 ? 0.95 : 0.78);
  });
  for (const at of [0.5, 2.5, 4.5, 6.5]) {
    for (const note of chord) push('keys', note, base + at, 0.16, 0.55);
  }
  if (section === 'intro') return;
  for (const note of melody) {
    push('lead', note.midi, base + note.at, Math.min(note.duration, 0.5), 0.7);
  }
}

function metalTones(bar, section, slot, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const { root, melody } = slot;
  const steps = section === 'break' ? 8 : 32;
  for (let step = 0; step < steps; step += 1) {
    push('bass', root, base + step * 0.25, 0.12, step % 4 === 0 ? 0.95 : 0.68);
  }
  const chords = section === 'break' ? 1 : 4;
  for (let index = 0; index < chords; index += 1) {
    const at = base + index * 2;
    for (const interval of [0, 7, 12]) push('keys', root + interval, at, 0.5, 0.85);
  }
  for (const note of melody) {
    const length = Math.min(note.duration, 0.6);
    push('lead', note.midi + 12, base + note.at, length, 0.92);
    push('lead', note.midi, base + note.at, length, 0.62);
  }
}

function tranceTones(bar, section, slot, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const { root, chord, melody } = slot;
  for (const at of [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5]) {
    push('bass', root, base + at, 0.28, 0.88);
  }
  for (const at of [1, 3, 5, 7]) {
    for (const note of chord) push('keys', note, base + at, 0.12, 0.45);
  }
  if (section === 'intro') return;
  for (const note of melody) {
    const window = Math.min(Math.max(note.duration, 0.25), 1.5);
    for (let gate = 0; gate * 0.25 < window; gate += 1) {
      push('lead', note.midi, base + note.at + gate * 0.25, 0.11, gate === 0 ? 0.9 : 0.7);
    }
  }
}

function dnbTones(bar, section, slot, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const { root, chord, melody } = slot;
  if (section === 'intro') {
    push('bass', root, base, 7.4, 0.8);
  } else {
    push('bass', root, base, 2.2, 0.92);
    for (const offset of [0, 4]) {
      for (const at of [0.75, 1.5, 2.5, 3.25]) {
        push('bass', root, base + offset + at, 0.25, 0.7);
      }
    }
  }
  for (const at of [0.5, 2.5, 4.5, 6.5]) {
    for (const note of chord) push('keys', note, base + at, 0.14, 0.5);
  }
  for (const note of melody) {
    push('lead', note.midi, base + note.at, Math.min(note.duration, 0.3), 0.8);
  }
}

function chipTones(bar, section, slot, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const { root, chord, melody } = slot;
  for (let step = 0; step < 16; step += 1) {
    push('bass', root, base + step * 0.5, 0.14, step % 2 ? 0.66 : 0.85);
  }
  for (let step = 0; step < 32; step += 1) {
    const note = chord[step % chord.length] + 12;
    push('keys', note, base + step * 0.25, 0.08, 0.38);
  }
  if (section === 'intro') return;
  const quantize = (value) => Math.round(value * 4) / 4;
  for (const note of melody) {
    const length = Math.max(0.25, Math.min(quantize(note.duration), 0.5));
    push('lead', note.midi, base + quantize(note.at), length, 0.85);
    push('lead', note.midi + 12, base + quantize(note.at), length, 0.55);
  }
}

/** Chi suona la batteria e chi le altre parti, per id. */
const PARTS = {
  'ma-reggaeton': { drums: dembow, tones: reggaetonTones },
  'ma-metal': { drums: metalDrums, tones: metalTones },
  'ma-trance': { drums: tranceDrums, tones: tranceTones },
  'ma-dnb': { drums: dnbDrums, tones: dnbTones },
  'ma-chip': { drums: chipDrums, tones: chipTones },
};

const built = new Map();

/**
 * Il giro completo di un remix: bpm, durata in secondi ed eventi già ordinati.
 * Si costruisce una volta sola e resta in memoria: il catalogo dell'OST lo
 * chiede solo quando qualcuno preme la traccia.
 */
export function maRemixTrack(id = '') {
  const remix = maRemix(id);
  const parts = PARTS[id];
  if (!remix || !parts) return null;
  if (built.has(id)) return built.get(id);
  const beat = 60 / remix.bpm;
  const events = [];
  const push = (instrument, midi, at, duration, velocity) => {
    events.push({
      instrument,
      midi: Math.min(127, Math.max(0, Math.round(midi))),
      time: Number((at * beat).toFixed(6)),
      duration: Math.max(0.02, Number((duration * beat).toFixed(6))),
      velocity: Number(Math.min(1, Math.max(0.05, velocity)).toFixed(3)),
    });
  };
  const bars = maBars();
  for (let bar = 0; bar < MA_BARS; bar += 1) {
    const section = maSectionAt(bar);
    const slot = bars[bar];
    parts.drums(bar, section, push);
    parts.tones(bar, section, slot, push);
  }
  events.sort((a, b) => a.time - b.time || a.midi - b.midi || a.instrument.localeCompare(b.instrument));
  const track = {
    bpm: remix.bpm,
    duration: maRemixSeconds(id),
    events,
  };
  built.set(id, track);
  return track;
}

/**
 * Quello che serve a `playChartLevel`: il giro e i timbri del genere. `null`
 * per un id che non è un remix, così chi chiama può ripiegare sul brano MIDI.
 */
export function maRemixMusic(id = '') {
  const remix = maRemix(id);
  const track = maRemixTrack(id);
  if (!remix || !track) return null;
  return {
    name: remix.id,
    label: remix.style,
    track,
    // Copia anche gli oggetti interni: il catalogo è congelato, il motore no.
    timbres: {
      bass: { ...remix.timbres.bass },
      lead: { ...remix.timbres.lead },
    },
  };
}

/** Per i test: quali celle di batteria tocca ogni stile in una battuta. */
export function maRemixDrumGrid(id = '', bar = 4) {
  const parts = PARTS[id];
  if (!parts) return [];
  const hits = [];
  const base = bar * MA_BEATS_PER_BAR;
  parts.drums(bar, maSectionAt(bar), (instrument, drum, at, duration, velocity) => {
    hits.push({ instrument, drum, at: Number((at - base).toFixed(4)), velocity });
  });
  return hits;
}
