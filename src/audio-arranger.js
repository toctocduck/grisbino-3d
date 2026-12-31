// Arrangiatore puro: trasforma dati musicali in eventi con tempo in secondi,
// strumento e nota. Non conosce Tone.js, quindi si può provare in Node senza
// audio. L'engine si limita a schedare questi eventi sul Transport.

import { DRUM_MAP } from './audio-samples.js';
import { isMode, modeChord, modeOf, modeStep, nearestInMode } from './modes.js';
import { BOOM_BAP_BPM, boomBapHits } from './boom-bap.js';
import { DNB_BPM, dnbHits } from './dnb.js';

const BEAT = (bpm) => 60 / Math.max(20, Number(bpm) || BOOM_BAP_BPM);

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
  const bpm = Number(header.bpm ?? midi?.bpm ?? BOOM_BAP_BPM) || BOOM_BAP_BPM;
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

/** Piano della home: intro, salita, giro dust, giro ghost, break, build, drop. */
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

/**
 * Tema della home: boom bap lento e polveroso.
 *
 * Trentadue battute a 88 BPM: intro, salita, due giri di batteria, break, build
 * e drop, così il menu non ripete lo stesso giro di continuo. Batteria hip hop
 * astratta (cassa rada, rullante sul due e sul quattro, hi-hat swingati,
 * fantasmi in levare, qualche colpo fuori griglia), basso hip hop e motivo
 * melodico di due battute che si ripete sulle sezioni dispari.
 *
 * @param {{bars?:number, bpm?:number, root?:number}} [options]
 */
export function homeTheme({ bars = 32, bpm = BOOM_BAP_BPM, root = 45 } = {}) {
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
    for (const hit of boomBapHits(name, bar)) {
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
      // Ingresso boom bap: cassa, pedaliera in levare, un fantasma che chiude.
      push('drums', DRUM_MAP.kick, base, 0.08, 0.9);
      for (let step = 2; step < 16; step += 4) {
        push('drums', DRUM_MAP.hatPedal, base + step * 0.25, 0.08, 0.22);
      }
      if (bar % 2 === 1) push('drums', DRUM_MAP.snareGhost, base + 3.75, 0.08, 0.24);
    } else if (kind === 'a') {
      drums(bar, 'dust');
    } else if (kind === 'b') {
      drums(bar, 'ghost');
    } else if (kind === 'break') {
      drums(bar, 'space');
    } else if (kind === 'build') {
      // Rullante in sedicesimi che sale, cassa ferma sul battito.
      push('drums', DRUM_MAP.kick, base, 0.08, 1);
      push('drums', DRUM_MAP.kick, base + 2.5, 0.08, 0.86);
      for (let step = 0; step < 16; step++) {
        const rise = 0.18 + step * 0.05;
        push('drums', step % 4 === 0 ? DRUM_MAP.snare : DRUM_MAP.snareGhost, base + step * 0.25, 0.08, rise);
      }
    } else {
      drums(bar, 'drift');
    }

    // Fill di chiusura del giro ghost, per non entrare nel break a taglio netto.
    if (kind === 'b' && bar % 4 === 3) {
      push('drums', DRUM_MAP.snare, base + 3.5, 0.08, 0.72);
      push('drums', DRUM_MAP.snare, base + 3.75, 0.08, 0.88);
    }

    /* ---------- basso ---------- */
    if (kind === 'intro') {
      if (bar % 2 === 0) push('bass', bassRoot, base, 7.6, 0.8);
    } else if (kind === 'lift') {
      push('bass', bassRoot, base, 2.2, 0.85);
      push('bass', bassRoot + 7, base + 2.75, 0.6, 0.55);
    } else if (kind === 'a') {
      // Basso hip hop: fondamentale lunga, quinta di risposta, ottava in chiusura.
      push('bass', bassRoot, base, 2, 0.95);
      push('bass', bassRoot + 7, base + 2.5, 0.5, 0.6);
      push('bass', bassRoot + 12, base + 3.5, 0.3, 0.5);
    } else if (kind === 'b') {
      push('bass', bassRoot, base, 1.2, 0.92);
      push('bass', bassRoot + 12, base + 1.5, 0.5, 0.62);
      push('bass', bassRoot, base + 2.5, 0.9, 0.88);
      push('bass', bassRoot + 7, base + 3.5, 0.4, 0.58);
    } else if (kind === 'break') {
      push('bass', bassRoot, base, 3.9, 0.7);
    } else if (kind === 'build') {
      push('bass', bassRoot, base, 1.9, 0.8);
      push('bass', bassRoot, base + 2.5, 1.4, 0.9);
    } else {
      push('bass', bassRoot, base, 1.2, 0.98);
      push('bass', bassRoot + 12, base + 1.5, 0.4, 0.66);
      push('bass', bassRoot + 7, base + 2.5, 0.7, 0.72);
      push('bass', bassRoot + 12, base + 3.5, 0.35, 0.55);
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

/**
 * Remix drum and bass dello stesso tema: stesso giro armonico, stesso motivo,
 * altra batteria e altro tempo.
 *
 * Trentadue battute a 174 BPM, quindi la metà del boom bap in durata: intro,
 * build, due passi, rolling, break, secondo build e drop. Il motivo melodico
 * viaggia a metà dei valori in battiti, così le note cadono nello stesso tempo
 * assoluto del tema originale: non è un'altra melodia, è la stessa su un altro
 * passo. Il basso è un sub che rolla in sedicesimi, la firma del genere.
 *
 * @param {{bars?:number, bpm?:number, root?:number}} [options]
 */
export function homeThemeDnb({ bars = 32, bpm = DNB_BPM, root = 45 } = {}) {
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
  const drums = (bar, name) => {
    for (const hit of dnbHits(name, bar)) {
      push('drums', DRUM_MAP[hit.drum] ?? DRUM_MAP.snare, bar * 4 + hit.step * 0.25, 0.08, hit.velocity);
    }
  };

  for (let bar = 0; bar < total; bar++) {
    const kind = dnbSectionAt(bar);
    const base = bar * 4;
    const chord = HOME_CHORDS[bar % HOME_CHORDS.length];
    const bassRoot = root - 12 + chord.bass;

    /* ---------- batteria ---------- */
    if (kind === 'intro') {
      // Tappeto di sedicesimi e un ride: il tema entra senza cassa.
      for (let step = 0; step < 16; step++) push('drums', DRUM_MAP.hatClosed, base + step * 0.25, 0.08, step % 4 === 0 ? 0.28 : 0.16);
      if (bar % 2 === 0) push('drums', DRUM_MAP.ride, base, 0.08, 0.18);
    } else if (kind === 'build') {
      // Rullante in trentaduesimi che sale, cassa ferma sul primo.
      push('drums', DRUM_MAP.kick, base, 0.08, 1);
      for (let step = 0; step < 32; step++) {
        const rise = 0.16 + step * 0.026;
        push('drums', step % 8 === 0 ? DRUM_MAP.snare : DRUM_MAP.snareGhost, base + step * 0.125, 0.08, rise);
      }
    } else if (kind === 'a') {
      drums(bar, 'twoStep');
    } else if (kind === 'b') {
      drums(bar, 'rolling');
    } else if (kind === 'break') {
      drums(bar, 'break');
    } else {
      drums(bar, 'drop');
    }

    /* ---------- basso: sub che rolla in sedicesimi ---------- */
    if (kind === 'intro') {
      push('bass', bassRoot, base, 3.9, 0.72);
    } else if (kind === 'build') {
      push('bass', bassRoot, base, 2, 0.82);
      push('bass', bassRoot, base + 2.5, 1.4, 0.9);
    } else if (kind === 'break') {
      push('bass', bassRoot, base, 3.8, 0.7);
    } else if (kind === 'a') {
      push('bass', bassRoot, base, 0.45, 0.95);
      push('bass', bassRoot, base + 0.75, 0.2, 0.7);
      push('bass', bassRoot + 12, base + 1.5, 0.35, 0.72);
      push('bass', bassRoot, base + 2, 0.45, 0.92);
      push('bass', bassRoot + 7, base + 2.5, 0.3, 0.68);
      push('bass', bassRoot, base + 3.25, 0.55, 0.86);
    } else {
      push('bass', bassRoot, base, 0.4, 0.98);
      push('bass', bassRoot, base + 0.5, 0.2, 0.74);
      push('bass', bassRoot, base + 1, 0.4, 0.9);
      push('bass', bassRoot + 12, base + 1.5, 0.35, 0.78);
      push('bass', bassRoot, base + 2, 0.4, 0.94);
      push('bass', bassRoot + 7, base + 2.5, 0.25, 0.7);
      push('bass', bassRoot, base + 3, 0.4, 0.9);
      push('bass', bassRoot + 12, base + 3.5, 0.3, 0.64);
    }

    /* ---------- pad: accordi corti, il drum and bass non li tiene lunghi ---------- */
    const voicing = kind === 'drop' ? chord.notes : chord.notes.slice(0, 4);
    if (kind === 'intro') {
      if (bar % 2 === 0) for (const n of chord.notes) push('keys', root + n, base, 7.6, 0.28);
    } else if (kind === 'break') {
      for (const n of chord.notes) push('keys', root + n, base, 3.8, 0.36);
    } else {
      for (const n of voicing) push('keys', root + n, base, 1.1, 0.3);
      for (const n of voicing) push('keys', root + n, base + 2, 0.9, 0.24);
    }

    /* ---------- motivo melodico: la stessa melodia, sui suoi accordi ---------- */
    // Il motivo copre due battute: la prima metà sta sull'accordo di questa
    // battuta, la seconda su quello della successiva, perché è così che è
    // armonizzato nel tema. Comprimerlo in una battuta (offset e durate a metà)
    // lo faceva suonare contro l'accordo sbagliato per metà delle note, e a
    // orecchio il lead risultava leggermente calante. Il remix è più veloce
    // perché le battute sono più corte, non perché le note sono più strette.
    if (kind === 'a' || kind === 'drop') {
      const octave = kind === 'drop' ? 24 : 12;
      if (bar % 2 === 0) {
        for (const [offset, degree, duration, velocity] of MOTIF) {
          const lift = root + octave + chord.bass + degree;
          push('lead', lift, base + offset, duration, Math.min(0.42, velocity));
          // Coda a specchio: la nota torna un ottavo dopo, più piano.
          if (kind === 'drop') {
            push('lead', lift, base + offset + 0.75, duration * 0.7, Math.min(0.2, velocity * 0.5));
          }
        }
      }
    }
  }
  events.sort((a, b) => a.time - b.time);
  return { bpm, bars: total, duration: total * 4 * beat, events };
}

/** Piano del remix: intro, build, due passi, rolling, break, secondo build, drop. */
const DNB_SECTIONS = [
  { until: 2, kind: 'intro' },
  { until: 4, kind: 'build' },
  { until: 12, kind: 'a' },
  { until: 16, kind: 'b' },
  { until: 18, kind: 'break' },
  { until: 20, kind: 'build' },
  { until: Infinity, kind: 'drop' },
];

/** Nome della sezione del remix per una battuta, esposto per i test. */
export function dnbSectionAt(bar) {
  const index = Math.max(0, Math.floor(Number(bar) || 0));
  for (const section of DNB_SECTIONS) if (index < section.until) return section.kind;
  return 'drop';
}

/** Le tre griglie melodiche a sedici passi usate dai livelli. */
export const LEGACY_PATTERNS = [
  [0, null, 0, 12, null, 0, 7, null, 5, null, 5, 12, null, 3, 5, 7],
  [0, null, null, 0, 7, null, 5, null, 0, null, 10, null, 7, null, 5, 3],
  [0, 0, null, 7, 0, null, 12, 7, 5, null, 5, 3, null, 0, 3, 5],
];

/**
 * Un giro procedurale: otto battute da sedici passi. La costante sta qui e non
 * in due posti, perché il motore che suona la griglia e il catalogo OST che ne
 * dichiara la durata devono contare gli stessi secondi: se il catalogo tace, il
 * pannello non sa quando il giro finisce e non passa alla traccia dopo.
 */
export const PATTERN_LOOPS = 8;

/** Passi per battuta della griglia procedurale. */
export const PATTERN_STEPS = 16;

/** Un sedicesimo in battiti. */
export const PATTERN_STEP_BEATS = 0.25;

/** Secondi di un giro procedurale a un dato BPM: la durata che usa il motore. */
export function patternPassSeconds(bpm, loops = PATTERN_LOOPS) {
  const beat = BEAT(bpm);
  const count = Math.max(0, Math.trunc(Number(loops) || 0));
  return count * PATTERN_STEPS * PATTERN_STEP_BEATS * beat;
}

/**
 * Adattatore per le musiche procedurali già nel gioco ({root, bpm, pat}):
 * stessa griglia a sedici passi, suonata col banco campionato invece che con
 * le forme d'onda. Serve a portare i livelli sul nuovo motore senza riscrivere
 * i dati musicali.
 */
export function legacyPatternToEvents(music = {}, { loops = PATTERN_LOOPS, patterns = LEGACY_PATTERNS } = {}) {
  // Una griglia che dichiara un modo non è più la pentatonica minore del 2016:
  // la rilegge `modalPatternToEvents`, che i modi li conosce.
  if (isMode(music.mode)) return modalPatternToEvents(music, { loops });
  const bpm = Number(music.bpm) || 120;
  const root = Number(music.root) || 57;
  // Nel gioco `pat` è l'indice della griglia, non l'array: si accettano entrambi.
  const pattern = Array.isArray(music.pat)
    ? music.pat
    : patterns[Number(music.pat) || 0] ?? patterns[0] ?? null;
  const beat = BEAT(bpm);
  const stepBeats = PATTERN_STEP_BEATS;
  const events = [];
  for (let loop = 0; loop < loops; loop++) {
    const baseBeats = loop * PATTERN_STEPS * stepBeats;
    const bar = loop % 4;
    events.push({ instrument: 'drums', midi: DRUM_MAP.kick, time: baseBeats * beat, duration: 0.12, velocity: 0.9 });
    events.push({ instrument: 'drums', midi: DRUM_MAP.snare, time: (baseBeats + 4) * beat, duration: 0.12, velocity: 0.9 });
    events.push({ instrument: 'drums', midi: DRUM_MAP.snare, time: (baseBeats + 12) * beat, duration: 0.12, velocity: 0.9 });
    for (let step = 0; step < PATTERN_STEPS; step += 2) {
      events.push({ instrument: 'drums', midi: DRUM_MAP.hatClosed, time: (baseBeats + step * stepBeats) * beat, duration: 0.08, velocity: step % 4 === 0 ? 0.4 : 0.22 });
    }
    const bassMidi = root - 24 + [0, -5, 3, -2][bar];
    events.push({ instrument: 'bass', midi: bassMidi, time: baseBeats * beat, duration: 2 * beat, velocity: 0.9 });
    if (pattern && pattern.length) {
      pattern.forEach((offset, step) => {
        if (offset === null || offset === undefined) return;
        events.push({ instrument: 'lead', midi: root + offset, time: (baseBeats + step * stepBeats) * beat, duration: 0.35 * beat, velocity: 0.35 });
      });
      for (let step = 0; step < PATTERN_STEPS; step += 8) {
        const offset = pattern[step % pattern.length] ?? 0;
        events.push({ instrument: 'keys', midi: root + offset, time: (baseBeats + step * stepBeats) * beat, duration: 1.6 * beat, velocity: 0.3 });
      }
    }
  }
  events.sort((a, b) => a.time - b.time);
  return { bpm, bars: loops, duration: patternPassSeconds(bpm, loops), events };
}

/** Grado della scala su cui sta il basso, battuta per battuta: I, V, ♭VII, ♭III
 * letti nel modo, quindi con i semitoni che il modo ha davvero. */
export const MODAL_PATTERN_BASS = [0, 4, 6, 1];

/**
 * La stessa griglia a sedici passi dei livelli, riletta in un modo.
 *
 * Non è una trasposizione: cambiano le note del basso (i gradi del modo, non la
 * pentatonica), cambia la melodia (le distanze della griglia vecchia vengono
 * agganciate al grado più vicino del modo) e cambia il battere, che prende il
 * 3+3+2 dell'analisi di Pokémon invece della cassa dritta. Il grado
 * caratteristico cade sul primo passo delle battute dispari, e senza quello il
 * modo non si sentirebbe: è la nota per cui esiste tutta la faccenda.
 */
export function modalPatternToEvents(music = {}, { loops = PATTERN_LOOPS } = {}) {
  const bpm = Number(music.bpm) || 120;
  const root = Number(music.root) || 57;
  const mode = isMode(music.mode) ? music.mode : 'lydian';
  const scale = k => modeStep(mode, k);
  const colour = modeOf(mode)?.characteristic?.[0] ?? 0;
  const grid = Array.isArray(music.pat)
    ? music.pat
    : LEGACY_PATTERNS[Number(music.pat) || 0] ?? LEGACY_PATTERNS[0];
  const beat = BEAT(bpm);
  const stepBeats = PATTERN_STEP_BEATS;
  const events = [];
  for (let loop = 0; loop < loops; loop += 1) {
    const baseBeats = loop * PATTERN_STEPS * stepBeats;
    const degree = MODAL_PATTERN_BASS[loop % MODAL_PATTERN_BASS.length];
    // 3+3+2 sugli ottavi: cassa al primo e al quarto ottavo, rullante sul
    // terzo e sul settimo. È lo stesso passo dei brani scritti, così la zona
    // suona come i pezzi del catalogo invece che come un metronomo.
    events.push({ instrument: 'drums', midi: DRUM_MAP.kick, time: baseBeats * beat, duration: 0.12, velocity: 0.9 });
    events.push({ instrument: 'drums', midi: DRUM_MAP.kick, time: (baseBeats + 3 * stepBeats) * beat, duration: 0.12, velocity: 0.78 });
    events.push({ instrument: 'drums', midi: DRUM_MAP.snare, time: (baseBeats + 4) * beat, duration: 0.12, velocity: 0.86 });
    events.push({ instrument: 'drums', midi: DRUM_MAP.snare, time: (baseBeats + 12) * beat, duration: 0.12, velocity: 0.8 });
    for (let step = 0; step < PATTERN_STEPS; step += 2) {
      events.push({ instrument: 'drums', midi: DRUM_MAP.hatClosed, time: (baseBeats + step * stepBeats) * beat, duration: 0.08, velocity: step % 6 === 0 ? 0.28 : 0.16 });
    }
    // Basso: la fondamentale del grado, un'ottava sotto la tonica, più la
    // quinta del modo a metà battuta.
    events.push({ instrument: 'bass', midi: root - 24 + scale(degree), time: baseBeats * beat, duration: 2 * beat, velocity: 0.9 });
    events.push({ instrument: 'bass', midi: root - 24 + scale(degree + 4), time: (baseBeats + 8) * beat, duration: 1.6 * beat, velocity: 0.7 });
    // Accordi: la triade del grado, tenuta per metà battuta.
    for (const interval of modeChord(mode, degree, 'triad')) {
      const midi = root + interval;
      events.push({ instrument: 'keys', midi, time: baseBeats * beat, duration: 1.8 * beat, velocity: 0.24 });
      events.push({ instrument: 'keys', midi, time: (baseBeats + 8) * beat, duration: 1.4 * beat, velocity: 0.2 });
    }
    // Melodia: la griglia vecchia agganciata al modo. Le altezze restano quelle
    // della griglia, le distanze no: è il modo a decidere dove cadono.
    grid.forEach((offset, step) => {
      if (offset === null || offset === undefined) return;
      const semitone = nearestInMode(mode, offset);
      events.push({ instrument: 'lead', midi: root + semitone, time: (baseBeats + step * stepBeats) * beat, duration: 0.35 * beat, velocity: 0.35 });
    });
    // Il grado caratteristico, sul tempo forte delle battute dispari del giro.
    if (loop % 2 === 1) {
      events.push({ instrument: 'lead', midi: root + colour + 12, time: baseBeats * beat, duration: 1.5 * beat, velocity: 0.4 });
    }
  }
  events.sort((a, b) => a.time - b.time || a.midi - b.midi || a.instrument.localeCompare(b.instrument));
  return { bpm, bars: loops, duration: patternPassSeconds(bpm, loops), events };
}
