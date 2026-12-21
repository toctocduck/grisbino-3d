// Arrangiatore puro: trasforma dati musicali in eventi con tempo in secondi,
// strumento e nota. Non conosce Tone.js, quindi si può provare in Node senza
// audio. L'engine si limita a schedare questi eventi sul Transport.

import { DRUM_MAP } from './audio-samples.js';
import { breakHits } from './dnb-break.js';

const BEAT = (bpm) => 60 / Math.max(20, Number(bpm) || 174);

/** Nome dello strumento dell'engine a cui va una traccia MIDI. */
export function routeForTrack(track = {}) {
  const channel = Number(track.channel);
  // Canale 10 General MIDI: nei file MIDI è l'indice 9, perché si conta da zero.
  if (channel === 9 || channel === 10) return 'drums';
  const label = `${track.name || ''} ${track.instrument?.name || ''} ${track.instrument?.family || ''}`.toLowerCase();
  if (/drum|kick|snare|hat|perc|batteria|break/.test(label)) return 'drums';
  if (/bass|basso|sub/.test(label)) return 'bass';
  if (/piano|key|rhodes|organ|pad|tastier|e\.p\.|electric/.test(label)) return 'keys';
  if (/lead|melod|synth|flute|violin|voice|voce/.test(label)) return 'lead';
  return 'keys';
}

const noteOf = (note = {}) => ({
  midi: Number(note.midi ?? note.noteNumber ?? 60),
  time: Number(note.time ?? 0),
  duration: Math.max(0.02, Number(note.duration ?? 0.25)),
  velocity: Math.min(1, Math.max(0.15, Number(note.velocity ?? 0.8))),
});

/**
 * Converte un file MIDI (istanza @tonejs/midi o il suo JSON) in eventi pronti
 * per il Transport. Il canale 10 e i nomi delle tracce decidono la batteria.
 */
export function midiToEvents(midi, { transpose = 0 } = {}) {
  const header = midi?.header || {};
  const bpm = Number(header.bpm ?? midi?.bpm ?? 174) || 174;
  const rawTracks = Array.isArray(midi?.tracks) ? midi.tracks : [];
  const events = [];
  const usedRoutes = new Map();
  rawTracks.forEach((track, index) => {
    const notes = Array.isArray(track?.notes) ? track.notes : [];
    if (!notes.length) return;
    const route = routeForTrack({ ...track, channel: track.channel ?? index });
    usedRoutes.set(index, route);
    for (const raw of notes) {
      const note = noteOf(raw);
      events.push({
        instrument: route,
        // Alla batteria la nota è già il numero GM: non si traspone mai.
        midi: route === 'drums' ? note.midi : note.midi + transpose,
        time: note.time,
        duration: route === 'drums' ? 0.08 : note.duration,
        velocity: note.velocity,
      });
    }
  });
  events.sort((a, b) => a.time - b.time);
  const duration = Math.max(
    Number(midi?.duration ?? 0) || 0,
    events.reduce((end, event) => Math.max(end, event.time + event.duration), 0),
  );
  return { bpm, duration, events, routes: [...usedRoutes.values()] };
}

/**
 * Accordi della home, uno per battuta su un giro di quattro: la minore con
 * nona, fa maggiore con nona, do con nona, sol sei-nove. Il basso suona la
 * fondamentale un'ottava sotto; il pad prende le voci del accordo.
 */
const HOME_CHORDS = [
  { bass: 0, notes: [0, 3, 7, 10, 14] },
  { bass: -4, notes: [-4, 0, 3, 7, 10] },
  { bass: 3, notes: [3, 7, 10, 14, 17] },
  { bass: -2, notes: [-2, 2, 5, 7, 9] },
];

/** Motivo di due battute: [battito, grado, durata in battiti, velocity]. */
const MOTIF = [
  [0.5, 0, 0.75, 0.34],
  [1.5, 3, 0.5, 0.3],
  [2.5, 7, 0.9, 0.33],
  [3.5, 10, 0.5, 0.28],
  [4.5, 7, 0.75, 0.3],
  [5.5, 12, 1.5, 0.34],
  [7, 10, 0.5, 0.26],
];

/** Piano della home: intro, salita, giro roller, giro amen, break, build, drop. */
const HOME_SECTIONS = [
  { until: 2, kind: 'intro' },
  { until: 4, kind: 'lift' },
  { until: 12, kind: 'a' },
  { until: 16, kind: 'b' },
  { until: 18, kind: 'break' },
  { until: 20, kind: 'build' },
  { until: Infinity, kind: 'drop' },
];

/** Nome della sezione della home per una battuta, esposto per i test. */
export function homeSectionAt(bar) {
  const index = Math.max(0, Math.floor(Number(bar) || 0));
  for (const section of HOME_SECTIONS) if (index < section.until) return section.kind;
  return 'drop';
}

/** Break usato dal drop: quattro battute di roller, quattro di steppa. */
function dropBreakName(bar) {
  return Math.floor((bar - 20) / 4) % 2 === 0 ? 'roller' : 'steppa';
}

/**
 * Tema drum and bass della home. Sedici battute di giro? No: trentadue, con
 * intro, salita, due giri armonici, break, build e drop, così il loop non
 * ripete lo stesso identico giro per tutto il menu.
 *
 * I tamburi vengono dai break scritti a mano in `dnb-break.js`, il basso è un
 * rolling che cambia figura a ogni sezione, pad e motivo seguono gli accordi.
 *
 * @param {{bars?:number, bpm?:number, root?:number}} [options]
 */
export function homeTheme({ bars = 32, bpm = 174, root = 45 } = {}) {
  const beat = BEAT(bpm);
  const total = Math.max(4, Math.floor(Number(bars) || 32));
  const events = [];
  const push = (instrument, midi, timeBeats, durationBeats, velocity) => {
    events.push({
      instrument,
      midi: Math.round(midi),
      time: Number((timeBeats * beat).toFixed(6)),
      duration: Math.max(0.02, Number((durationBeats * beat).toFixed(6))),
      velocity: Math.min(1, Math.max(0.05, Number(velocity))),
    });
  };
  const drums = (bar, name, beatOffset = 0) => {
    for (const hit of breakHits(name, bar)) {
      push('drums', DRUM_MAP[hit.drum] ?? DRUM_MAP.snare, bar * 4 + beatOffset + hit.step * 0.25, 0.08, hit.velocity);
    }
  };

  for (let bar = 0; bar < total; bar++) {
    const kind = homeSectionAt(bar);
    const base = bar * 4;
    let chord = HOME_CHORDS[bar % HOME_CHORDS.length];
    if (kind === 'break') chord = HOME_CHORDS[(bar + 2) % HOME_CHORDS.length];
    const bassRoot = root - 12 + chord.bass;

    /* ---------- batteria ---------- */
    if (kind === 'intro') {
      // Nessun tamburo: solo un ride lontano ogni due battute, per non lasciare il vuoto.
      if (bar % 2 === 0) push('drums', DRUM_MAP.ride, base, 0.08, 0.16);
    } else if (kind === 'lift') {
      for (let step = 0; step < 16; step += 2) {
        push('drums', DRUM_MAP.hatClosed, base + step * 0.25, 0.08, step % 4 === 0 ? 0.28 : 0.2);
      }
      if (bar % 2 === 1) {
        push('drums', DRUM_MAP.snareGhost, base + 7 * 0.25, 0.08, 0.26);
        push('drums', DRUM_MAP.kick, base, 0.08, 0.8);
      }
    } else if (kind === 'a') {
      drums(bar, 'roller');
    } else if (kind === 'b') {
      drums(bar, 'amen');
    } else if (kind === 'break') {
      if (bar % 2 === 1) push('drums', DRUM_MAP.ride, base + 2, 0.08, 0.24);
    } else if (kind === 'build') {
      // Rullante in sedicesimi che sale, cassa ferma sul battito.
      push('drums', DRUM_MAP.kick, base, 0.08, 1);
      push('drums', DRUM_MAP.kick, base + 2, 0.08, 0.9);
      for (let step = 0; step < 16; step++) {
        const rise = 0.18 + step * 0.05;
        push('drums', step % 4 === 0 ? DRUM_MAP.snare : DRUM_MAP.snareGhost, base + step * 0.25, 0.08, rise);
      }
    } else {
      drums(bar, dropBreakName(bar));
    }

    // Fill di chiusura del giro amen, per non entrare nel break a taglio netto.
    if (kind === 'b' && bar % 4 === 3) {
      push('drums', DRUM_MAP.snare, base + 3.5, 0.08, 0.72);
      push('drums', DRUM_MAP.snare, base + 3.75, 0.08, 0.88);
    }

    /* ---------- basso ---------- */
    if (kind === 'intro') {
      if (bar % 2 === 0) push('bass', bassRoot, base, 7.6, 0.8);
    } else if (kind === 'lift') {
      push('bass', bassRoot, base, 3.5, 0.85);
      push('bass', bassRoot + 12, base + 3.5, 0.3, 0.5);
    } else if (kind === 'a') {
      push('bass', bassRoot, base, 1.6, 0.95);
      push('bass', bassRoot, base + 2.5, 0.5, 0.62);
      push('bass', bassRoot + 7, base + 3, 0.8, 0.72);
      push('bass', bassRoot + 12, base + 3.75, 0.25, 0.55);
    } else if (kind === 'b') {
      push('bass', bassRoot, base + 0.5, 0.35, 0.8);
      push('bass', bassRoot + 12, base + 1.5, 0.35, 0.7);
      push('bass', bassRoot, base + 2.5, 0.9, 0.9);
      push('bass', bassRoot + 7, base + 3.5, 0.35, 0.66);
    } else if (kind === 'break') {
      push('bass', bassRoot, base, 3.9, 0.7);
    } else if (kind === 'build') {
      push('bass', bassRoot, base, 1.9, 0.8);
      push('bass', bassRoot, base + 2.5, 1.4, 0.9);
    } else {
      push('bass', bassRoot, base, 0.9, 0.98);
      push('bass', bassRoot + 12, base + 1.5, 0.4, 0.7);
      push('bass', bassRoot, base + 2, 0.9, 0.92);
      push('bass', bassRoot + 7, base + 3.5, 0.4, 0.72);
      push('bass', bassRoot + 12, base + 3.75, 0.2, 0.6);
    }

    /* ---------- pad e tastiera ---------- */
    const voicing = kind === 'drop' ? chord.notes : chord.notes.slice(0, 4);
    if (kind === 'intro') {
      if (bar % 2 === 0) for (const n of chord.notes) push('keys', root + n, base, 7.6, 0.3);
    } else if (kind === 'lift') {
      for (const n of voicing) push('keys', root + n, base, 3.6, 0.24);
    } else if (kind === 'a') {
      for (const n of voicing) push('keys', root + n, base, 2.4, 0.3);
      for (const n of voicing) push('keys', root + n, base + 2.5, 1.3, 0.22);
    } else if (kind === 'b') {
      for (const n of voicing) push('keys', root + n, base + 0.5, 0.5, 0.26);
      for (const n of voicing) push('keys', root + n, base + 2.5, 0.9, 0.24);
    } else if (kind === 'break') {
      for (const n of chord.notes) push('keys', root + n, base, 3.9, 0.38);
    } else if (kind === 'build') {
      for (const n of voicing) push('keys', root + n, base, 1.9, 0.3);
      for (const n of voicing) push('keys', root + n, base + 2.5, 1.4, 0.24);
    } else {
      for (const n of voicing) push('keys', root + n, base, 1.4, 0.34);
      for (const n of voicing) push('keys', root + n, base + 2.5, 0.9, 0.26);
    }

    /* ---------- motivo melodico ---------- */
    const melodic = kind === 'a' || kind === 'drop' || kind === 'break';
    if (melodic && bar % 2 === 0) {
      const octave = kind === 'break' ? 12 : kind === 'a' ? 12 : 24;
      const slow = kind === 'break' ? 2 : 1;
      for (const [offset, degree, duration, velocity] of MOTIF) {
        if (kind === 'break' && offset % 2 === 1) continue;
        push('lead', root + octave + chord.bass + degree, base + offset, duration * slow, Math.min(0.42, velocity));
      }
    }
  }
  events.sort((a, b) => a.time - b.time);
  return { bpm, bars: total, duration: total * 4 * beat, events };
}

/** Alias storico: l'engine chiamava così il tema della home. */
export const liquidDnbLoop = homeTheme;

/** Le tre griglie melodiche a sedici passi usate dai livelli. */
export const LEGACY_PATTERNS = [
  [0, null, 0, 12, null, 0, 7, null, 5, null, 5, 12, null, 3, 5, 7],
  [0, null, null, 0, 7, null, 5, null, 0, null, 10, null, 7, null, 5, 3],
  [0, 0, null, 7, 0, null, 12, 7, 5, null, 5, 3, null, 0, 3, 5],
];

/**
 * Adattatore per le musiche procedurali già nel gioco ({root, bpm, pat}):
 * stessa griglia a sedici passi, suonata col banco campionato invece che con
 * le forme d'onda. Serve a portare i livelli sul nuovo motore senza riscrivere
 * i dati musicali.
 */
export function legacyPatternToEvents(music = {}, { loops = 8, patterns = LEGACY_PATTERNS } = {}) {
  const bpm = Number(music.bpm) || 120;
  const root = Number(music.root) || 57;
  // Nel gioco `pat` è l'indice della griglia, non l'array: si accettano entrambi.
  const pattern = Array.isArray(music.pat)
    ? music.pat
    : patterns[Number(music.pat) || 0] ?? patterns[0] ?? null;
  const beat = BEAT(bpm);
  const stepBeats = 0.25;
  const events = [];
  for (let loop = 0; loop < loops; loop++) {
    const baseBeats = loop * 16 * stepBeats;
    const bar = loop % 4;
    events.push({ instrument: 'drums', midi: DRUM_MAP.kick, time: baseBeats * beat, duration: 0.12, velocity: 0.9 });
    events.push({ instrument: 'drums', midi: DRUM_MAP.snare, time: (baseBeats + 4) * beat, duration: 0.12, velocity: 0.9 });
    events.push({ instrument: 'drums', midi: DRUM_MAP.snare, time: (baseBeats + 12) * beat, duration: 0.12, velocity: 0.9 });
    for (let step = 0; step < 16; step += 2) {
      events.push({ instrument: 'drums', midi: DRUM_MAP.hatClosed, time: (baseBeats + step * stepBeats) * beat, duration: 0.08, velocity: step % 4 === 0 ? 0.4 : 0.22 });
    }
    const bassMidi = root - 24 + [0, -5, 3, -2][bar];
    events.push({ instrument: 'bass', midi: bassMidi, time: baseBeats * beat, duration: 2 * beat, velocity: 0.9 });
    if (pattern && pattern.length) {
      pattern.forEach((offset, step) => {
        if (offset === null || offset === undefined) return;
        events.push({ instrument: 'lead', midi: root + offset, time: (baseBeats + step * stepBeats) * beat, duration: 0.35 * beat, velocity: 0.35 });
      });
      for (let step = 0; step < 16; step += 8) {
        const offset = pattern[step % pattern.length] ?? 0;
        events.push({ instrument: 'keys', midi: root + offset, time: (baseBeats + step * stepBeats) * beat, duration: 1.6 * beat, velocity: 0.3 });
      }
    }
  }
  events.sort((a, b) => a.time - b.time);
  return { bpm, duration: loops * 16 * stepBeats * beat, events };
}
