// Arrangiatore puro: trasforma dati musicali in eventi con tempo in secondi,
// strumento e nota. Non conosce Tone.js, quindi si può provare in Node senza
// audio. L'engine si limita a schedare questi eventi sul Transport.

import { DRUM_MAP } from './audio-samples.js';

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

/** Accordi della traccia liquida: minore con nona, poi le altre posizioni. */
const PROGRESSION = [
  { bass: 0, chord: [0, 7, 14, 17] },
  { bass: -4, chord: [-4, 3, 10, 14] },
  { bass: 3, chord: [3, 10, 15, 19] },
  { bass: -2, chord: [-2, 5, 12, 15] },
];

/**
 * Traccia liquid drum and bass procedurale per la home: 174 BPM, break con
 * fantasmi, sub che segue la progressione, pad con settime e nona, melodia
 * rada. Struttura fissa, quindi due partite suonano lo stesso giro di otto
 * battute: la variazione sta nel numero di battute, non nel caso.
 */
export function liquidDnbLoop({ bars = 8, bpm = 174, root = 45 } = {}) {
  const beat = BEAT(bpm);
  const events = [];
  const push = (instrument, midi, timeBeats, durationBeats, velocity) => {
    events.push({
      instrument,
      midi: Math.round(midi),
      time: Number((timeBeats * beat).toFixed(6)),
      duration: Math.max(0.02, Number((durationBeats * beat).toFixed(6))),
      velocity,
    });
  };
  const hats = [DRUM_MAP.hatClosed, DRUM_MAP.hatPedal];
  for (let bar = 0; bar < bars; bar++) {
    const base = bar * 4;
    const second = bar % 2 === 1;
    const last = bar === bars - 1;
    // Break: cassa in levare, rullante su due e quattro, fantasma in coda.
    push('drums', DRUM_MAP.kick, base + 0, 0.25, 1);
    push('drums', DRUM_MAP.kick, base + 1.75, 0.25, 0.72);
    if (!last) push('drums', DRUM_MAP.kick, base + 2.5, 0.25, 0.85);
    push('drums', DRUM_MAP.snare, base + 1, 0.25, 0.95);
    push('drums', DRUM_MAP.snare, base + 3, 0.25, 1);
    if (second) push('drums', DRUM_MAP.snareGhost, base + 3.75, 0.2, 0.35);
    for (let step = 0; step < 16; step += 1) {
      const accent = step % 4 === 2 ? 0.55 : step % 2 === 0 ? 0.32 : 0.2;
      push('drums', hats[step % 4 === 3 ? 1 : 0], base + step * 0.25, 0.1, accent);
    }
    if (second) push('drums', DRUM_MAP.hatOpen, base + 3.5, 0.4, 0.42);
    // Basso: fondamentale lunga, poi la quinta in levare che riporta al giro.
    const step = PROGRESSION[bar % PROGRESSION.length];
    const bassRoot = root - 12 + step.bass;
    push('bass', bassRoot, base, 1.6, 0.95);
    push('bass', bassRoot + 7, base + 1.75, 0.9, 0.6);
    push('bass', bassRoot, base + 2.5, 1.2, 0.8);
    // Pad: accordo tenuto per metà battuta, secondo attacco a metà giro.
    for (const interval of step.chord) push('keys', root + interval, base, 1.9, 0.5);
    for (const interval of step.chord) push('keys', root + interval, base + 2.5, 1.4, 0.32);
    // Melodia rada: solo nelle battute pari, con note lunghe.
    if (bar % 2 === 0) {
      const degree = [0, 3, 7, 10, 14][(bar / 2) % 5];
      push('lead', root + 12 + step.bass + degree, base + 2.75, 1.1, 0.38);
    }
  }
  events.sort((a, b) => a.time - b.time);
  return { bpm, bars, duration: bars * 4 * beat, events };
}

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
