// Le cinque varianti modali dell'OST: un brano per modo.
//
// Le regole non sono inventate qui. Vengono da due letture: l'analisi del tema
// di battaglia di Pokémon Rosso e Blu di Jason Yu e la trascrizione completa di
// Mark Benis. Quello che serve alla composizione, tolta la parte sul timbro del
// Game Boy che non ci riguarda:
//
//  1. introduzione cromatica: un semitono fuori scala accanto alla tonica
//     (il ♭2 di «Opening Battle!»), su un'armonia che è solo tonica e quinta;
//  2. l'armonia si inspessisce per gradi: quinte vuote, poi triadi, poi
//     settime, poi nona con pedale e ritardi nel climax;
//  3. sincope 3+3+2 come motore ritmico, che si allarga a 3+3+1 nell'uscita;
//  4. il grado caratteristico del modo su un tempo forte, tenuto: è la nota
//     senza la quale il modo non si riconosce;
//  5. pedale di tonica nel climax, con la nona che ritarda e risolve.
//
// Il modo lo decide `src/modes.js`: qui non si scrive nessun semitono a mano,
// si scrivono gradi della scala. Così il ♯4 del lidio e il ♭5 del locrio non
// possono finire nel brano sbagliato.
//
// Come gli altri brani di tappa, nessun evento è casuale: due chiamate danno lo
// stesso identico elenco.

import { DRUM_MAP } from './audio-samples.js';
import { modeChord, modeOf, modeStep } from './modes.js';

const DRUM = DRUM_MAP;

/** Quattro quarti: la forma è la stessa nei cinque brani. */
export const MODAL_BEATS_PER_BAR = 4;

/** Introduzione, A, B, climax, uscita. */
export const MODAL_INTRO_BARS = 2;
export const MODAL_A_BARS = 4;
export const MODAL_B_BARS = 4;
export const MODAL_CLIMAX_BARS = 4;
export const MODAL_OUT_BARS = 2;
export const MODAL_BARS = MODAL_INTRO_BARS + MODAL_A_BARS + MODAL_B_BARS + MODAL_CLIMAX_BARS + MODAL_OUT_BARS;
export const MODAL_TOTAL_BEATS = MODAL_BARS * MODAL_BEATS_PER_BAR;

/**
 * I cinque brani. `progA` e `progB` sono gradi della scala (0 è la tonica) uno
 * per battuta, `motifA` e `motifB` sono [battito, grado, durata, velocity] su
 * otto battiti, cioè due battute, e `pedal` è il grado che tiene il basso nel
 * climax. Il resto lo decide il modo.
 */
export const MODAL_CUES = [
  {
    id: 'modo-lidio',
    mode: 'lydian',
    name: 'Il faro senza guardiano',
    style: 'lidio, ♯4 tenuto',
    note: 'La quarta aumentata non risolve mai: il faro gira e la luce non trova la costa.',
    bpm: 100,
    root: 50,
    progA: [0, 1, 0, 4],
    progB: [3, 1, 4, 1],
    pedal: 0,
    motifA: [
      [0, 3, 1.4, 0.5], [1.5, 4, 0.9, 0.42], [3, 2, 1.4, 0.48], [4.5, 3, 0.9, 0.4],
      [6, 4, 1.6, 0.52], [7.25, 5, 0.6, 0.36],
    ],
    motifB: [
      [0, 5, 1.2, 0.46], [1.5, 4, 0.9, 0.4], [3, 3, 1.8, 0.5], [5.5, 2, 0.9, 0.4], [6.5, 1, 1.2, 0.44],
    ],
    motifOut: [
      [0, 3, 0.9, 0.44], [1, 2, 0.9, 0.4], [2, 1, 0.9, 0.38], [3, 0, 3.4, 0.5],
    ],
    timbres: { bass: { wave: 'sine', cutoff: 230, decay: 0.5 }, lead: { wave: 'triangle' } },
  },
  {
    id: 'modo-misolidio',
    mode: 'mixolydian',
    name: 'La strada di casa',
    style: 'misolidio, I - ♭VII',
    note: 'Il giro che il gioco usa dappertutto: tonica, settima abbassata, tonica. Qui è il centro del brano, non un passaggio.',
    bpm: 112,
    root: 48,
    progA: [0, 6, 0, 6],
    progB: [3, 6, 4, 6],
    pedal: 0,
    motifA: [
      [0, 0, 0.9, 0.52], [1, 4, 0.6, 0.44], [1.5, 6, 0.9, 0.48], [3, 5, 1.4, 0.5],
      [4.5, 4, 0.6, 0.42], [5, 2, 1.2, 0.46], [6.5, 0, 1.4, 0.5],
    ],
    motifB: [
      [0, 4, 1.2, 0.48], [1.5, 5, 0.9, 0.42], [3, 6, 1.6, 0.5], [5, 4, 0.9, 0.44], [6, 2, 1.6, 0.46],
    ],
    motifOut: [
      [0, 4, 0.9, 0.44], [1, 2, 0.9, 0.4], [2, 1, 0.9, 0.4], [3, 0, 3.4, 0.52],
    ],
    timbres: { bass: { wave: 'triangle', cutoff: 300, decay: 0.3 }, lead: { wave: 'triangle' } },
  },
  {
    id: 'modo-frigio-dominante',
    mode: 'phrygian-dominant',
    name: 'La processione di Carpaneto',
    style: 'frigio dominante, ♭II - I',
    note: 'Due accordi soli, il ♭II maggiore e la tonica, e la processione non ha bisogno di altro.',
    bpm: 126,
    root: 45,
    progA: [1, 0, 1, 0],
    progB: [3, 1, 4, 1],
    pedal: 0,
    motifA: [
      [0, 1, 0.9, 0.55], [1, 0, 0.6, 0.5], [1.5, 3, 0.9, 0.48], [3, 1, 1.4, 0.52],
      [4.5, 0, 0.6, 0.46], [5, 4, 1.2, 0.5], [6.5, 3, 1.4, 0.48],
    ],
    motifB: [
      [0, 4, 1.2, 0.5], [1.5, 3, 0.9, 0.46], [3, 1, 1.8, 0.55], [5.5, 0, 0.9, 0.46], [6.5, 1, 1.2, 0.5],
    ],
    motifOut: [
      [0, 3, 0.9, 0.46], [1, 4, 0.9, 0.44], [2, 1, 0.9, 0.42], [3, 0, 3.4, 0.52],
    ],
    timbres: { bass: { wave: 'sawtooth', cutoff: 340, decay: 0.24 }, lead: { wave: 'sawtooth' } },
  },
  {
    id: 'modo-locrio',
    mode: 'locrian',
    name: 'La botola sotto il palco',
    style: 'locrio, ♭5',
    note: 'Nessuna quinta giusta: la tonica è un pedale, non una casa. La quinta diminuita resta scoperta, senza settima che la copra.',
    bpm: 88,
    root: 47,
    progA: [0, 4, 0, 1],
    progB: [4, 1, 3, 4],
    pedal: 0,
    motifA: [
      [0, 0, 1.4, 0.46], [1.5, 1, 0.9, 0.4], [3, 4, 1.4, 0.5], [4.5, 3, 0.9, 0.4],
      [6, 4, 1.6, 0.48], [7.25, 1, 0.6, 0.34],
    ],
    motifB: [
      [0, 3, 1.2, 0.42], [1.5, 4, 1.2, 0.48], [3.5, 1, 1.4, 0.44], [5.5, 0, 0.9, 0.42], [6.5, 4, 1.2, 0.46],
    ],
    motifOut: [
      [0, 4, 1.2, 0.44], [1.5, 1, 1.2, 0.4], [3, 0, 3.4, 0.46],
    ],
    timbres: { bass: { wave: 'sine', cutoff: 190, decay: 0.6 }, lead: { wave: 'sine' } },
  },
  {
    id: 'modo-frigio',
    mode: 'phrygian',
    name: 'La cripta dei Lodigiani',
    style: 'frigio, ♭2 che scende',
    note: 'Il semitono sopra la tonica è qui dentro la scala: non è più un colore preso in prestito, è la porta che scricchiola a ogni giro.',
    bpm: 96,
    root: 43,
    progA: [0, 1, 0, 6],
    progB: [1, 3, 1, 0],
    pedal: 0,
    motifA: [
      [0, 0, 1.2, 0.5], [1.5, 1, 0.9, 0.46], [3, 3, 1.4, 0.48], [4.5, 1, 0.9, 0.44],
      [6, 0, 1.8, 0.5], [7.5, 1, 0.5, 0.36],
    ],
    motifB: [
      [0, 3, 1.2, 0.46], [1.5, 4, 0.9, 0.42], [3, 3, 1.6, 0.48], [5, 1, 0.9, 0.44], [6, 0, 1.6, 0.5],
    ],
    motifOut: [
      [0, 3, 0.9, 0.44], [1.5, 1, 0.9, 0.42], [3, 0, 3.4, 0.5],
    ],
    timbres: { bass: { wave: 'square', cutoff: 260, decay: 0.4 }, lead: { wave: 'triangle' } },
  },
];

/** Secondi di un brano modale: la durata è una conseguenza di battute e BPM. */
export function modalSeconds(id = '') {
  const cue = MODAL_CUES.find((entry) => entry.id === id);
  if (!cue) return 0;
  return (MODAL_TOTAL_BEATS * 60) / cue.bpm;
}

/** Quello che serve al catalogo OST: tempo, battute, durata, modo. */
export const MODAL_FACTS = MODAL_CUES.reduce((bag, cue) => {
  bag[cue.id] = {
    bpm: cue.bpm,
    bars: MODAL_BARS,
    beatsPerBar: MODAL_BEATS_PER_BAR,
    seconds: modalSeconds(cue.id),
    mode: cue.mode,
  };
  return bag;
}, {});

/** La sezione di una battuta: intro, a, b, climax, out. */
export function modalSectionAt(bar = 0) {
  const index = Math.max(0, Math.min(MODAL_BARS - 1, Math.trunc(Number(bar) || 0)));
  if (index < MODAL_INTRO_BARS) return 'intro';
  if (index < MODAL_INTRO_BARS + MODAL_A_BARS) return 'a';
  if (index < MODAL_INTRO_BARS + MODAL_A_BARS + MODAL_B_BARS) return 'b';
  if (index < MODAL_INTRO_BARS + MODAL_A_BARS + MODAL_B_BARS + MODAL_CLIMAX_BARS) return 'climax';
  return 'out';
}

/** Il grado della scala su cui sta l'accordo di una battuta. */
export function modalHarmonyStep(cue, bar = 0) {
  const section = modalSectionAt(bar);
  if (section === 'intro') return 0;
  if (section === 'a') return cue.progA[bar % cue.progA.length];
  if (section === 'b') return cue.progB[(bar - MODAL_INTRO_BARS - MODAL_A_BARS) % cue.progB.length];
  if (section === 'climax') {
    // Climax: il grado caratteristico alle battute dispari, tonica alle pari,
    // così la nona cade sempre sopra il pedale di tonica.
    const local = bar - MODAL_INTRO_BARS - MODAL_A_BARS - MODAL_B_BARS;
    return local % 2 === 0 ? modeOf(cue.mode)?.colourStep ?? 1 : 0;
  }
  return 0;
}

/** Quante voci ha l'accordo di una battuta. */
export function modalChordSize(section = 'a') {
  if (section === 'intro') return 'fifth';
  if (section === 'a') return 'triad';
  if (section === 'b') return 'seventh';
  return 'ninth';
}

/** Il semitono cromatico dell'introduzione: il più vicino alla tonica che il
 * modo non contiene. Nel frigio e nel frigio dominante il ♭2 è dentro la
 * scala, quindi il prestito è il semitono da sotto, la settima maggiore. */
export function modalNeighbour(cue) {
  const mode = cue.mode;
  const scale = modeOf(mode)?.intervals || [];
  return scale.includes(1) ? 11 : 1;
}

/** Tutti gli eventi di un brano modale, in secondi. */
export function modalTrack(id = '') {
  const cue = MODAL_CUES.find((entry) => entry.id === id);
  if (!cue) return null;
  const beat = 60 / cue.bpm;
  const mode = cue.mode;
  const events = [];
  const push = (instrument, midi, beats, duration, velocity) => {
    events.push({
      instrument,
      midi: Math.round(midi),
      time: Number((beats * beat).toFixed(6)),
      duration: Math.max(0.02, Number((duration * beat).toFixed(6))),
      velocity: Math.min(1, Math.max(0.05, Number(Number(velocity).toFixed(3)))),
    });
  };
  const degree = (step) => cue.root + modeStep(mode, step);
  const chord = (step, size) => modeChord(mode, step, size === 'fifth' ? 'triad' : size);

  for (let bar = 0; bar < MODAL_BARS; bar += 1) {
    const section = modalSectionAt(bar);
    const base = bar * MODAL_BEATS_PER_BAR;
    const step = modalHarmonyStep(cue, bar);
    const size = modalChordSize(section);
    const nextStep = modalHarmonyStep(cue, bar + 1 < MODAL_BARS ? bar + 1 : bar);

    /* ---- basso ---- */
    if (section === 'intro') {
      // Solo tonica e quinta: nessuna terza, quindi nessun modo ancora.
      push('bass', degree(0) - 12, base, 2, 0.78);
      push('bass', degree(4) - 12, base + 2, 2, 0.7);
      if (bar === 1) push('bass', degree(0) - 12, base + 3.5, 0.5, 0.6);
    } else if (section === 'climax') {
      // Pedale: la tonica non si muove, l'armonia sì.
      push('bass', degree(cue.pedal) - 12, base, 2, 0.92);
      push('bass', degree(cue.pedal) - 12, base + 2, 1.4, 0.8);
      push('bass', degree(cue.pedal) - 12, base + 3.5, 0.5, 0.62);
    } else {
      push('bass', degree(step) - 12, base, 2, 0.86);
      push('bass', degree(step) - 12, base + 2.5, 1.1, 0.74);
      // Avvicinamento al grado della battuta dopo: un semitono da sotto.
      const approach = cue.root + modeStep(mode, nextStep) - 12 - 1;
      push('bass', approach, base + 3.5, 0.5, 0.66);
    }

    /* ---- accordi ---- */
    if (size === 'fifth') {
      push('keys', degree(0), base, 3.9, 0.3);
      push('keys', degree(4), base, 3.9, 0.26);
    } else {
      const notes = chord(step, size);
      for (const interval of notes) push('keys', cue.root + interval, base, 3.4, size === 'ninth' ? 0.28 : 0.24);
      // Il colpo in levare: la stessa armonia, corta, sul 2,5.
      for (const interval of notes.slice(0, 3)) push('keys', cue.root + interval, base + 2.5, 0.9, 0.18);
    }

    /* ---- melodia ---- */
    const motif = section === 'intro' ? null
      : section === 'a' ? (bar % 2 === 0 ? cue.motifA : null)
        : section === 'b' ? (bar % 2 === 0 ? cue.motifB : null)
          : section === 'out' ? (bar === MODAL_BARS - 2 ? cue.motifOut : null)
            : null;
    if (section === 'intro') {
      const neighbour = modalNeighbour(cue);
      if (bar === 0) {
        push('lead', cue.root + neighbour, base, 0.45, 0.42);
        push('lead', cue.root, base + 0.5, 0.45, 0.46);
        push('lead', cue.root + neighbour, base + 1, 0.45, 0.4);
        push('lead', cue.root, base + 1.5, 1.5, 0.48);
      } else {
        push('lead', cue.root + neighbour, base, 0.45, 0.38);
        push('lead', cue.root, base + 0.5, 2.5, 0.44);
      }
    }
    if (motif) {
      for (const [at, stepOfMotif, duration, velocity] of motif) {
        // Il B è una risposta: la stessa idea due gradi sopra, come l'imitazione
        // del professor Oak, e il grado caratteristico ci finisce dentro.
        const offset = section === 'b' ? 2 : 0;
        push('lead', degree(stepOfMotif + offset) + 12, base + at, duration, velocity);
        push('lead', degree(stepOfMotif + offset), base + at, duration, velocity * 0.5);
      }
    }
    if (section === 'climax' && bar % 2 === 1) {
      // Il grado caratteristico tenuto, sul tempo forte: la nota che dice in
      // che modo siamo, sopra il pedale.
      const colour = modeOf(mode)?.characteristic?.[0] ?? 0;
      push('lead', cue.root + colour + 24, base, 3.2, 0.5);
    }

    /* ---- batteria ---- */
    const drums = (at, name, velocity, duration = 0.08) => push('drums', DRUM[name] ?? DRUM.snare, base + at, duration, velocity);
    if (section === 'intro') {
      if (bar === 1) {
        for (let step8 = 0; step8 < 8; step8 += 1) drums(step8 * 0.5, step8 % 2 === 0 ? 'hatClosed' : 'hatPedal', step8 % 2 === 0 ? 0.24 : 0.16);
      }
      continue;
    }
    if (section === 'out') {
      // 3+3+1: l'ultimo colpo arriva mezzo ottavo dopo, e il primo battito
      // della battuta dopo se lo porta via la coda.
      drums(0, 'kick', 0.92);
      drums(1.5, 'kick', 0.8);
      drums(2.75, 'kick', 0.76);
      drums(2, 'snare', 0.82);
      if (bar === MODAL_BARS - 1) drums(0, 'ride', 0.4, 0.5);
      for (let step8 = 0; step8 < 8; step8 += 1) drums(step8 * 0.5, 'hatClosed', step8 % 3 === 0 ? 0.26 : 0.14);
      continue;
    }
    // 3+3+2: cassa sul battito e sul secondo terzo, rullante in battere e in
    // levare. Nel climax la griglia raddoppia, come nel tema della palestra.
    const doubled = section === 'climax';
    drums(0, 'kick', 0.94);
    drums(1.5, 'kick', 0.82);
    if (doubled) {
      drums(0.75, 'kick', 0.68);
      drums(2.25, 'kick', 0.62);
      drums(3, 'kick', 0.72);
    }
    drums(2, 'snare', 0.86);
    drums(3.5, 'snare', 0.7);
    for (let step8 = 0; step8 < 8; step8 += 1) {
      const accent = step8 % 3 === 0 ? 0.28 : 0.15;
      drums(step8 * 0.5, step8 % 4 === 3 ? 'hatOpen' : 'hatClosed', accent);
    }
    if (section === 'b' && bar % 2 === 1) drums(1.25, 'snareGhost', 0.26);
    if (section === 'climax' && bar % 2 === 1) drums(1.25, 'snareGhost', 0.3);
  }

  events.sort((a, b) => a.time - b.time || a.midi - b.midi || a.instrument.localeCompare(b.instrument));
  return { bpm: cue.bpm, bars: MODAL_BARS, duration: Number(((MODAL_TOTAL_BEATS * beat)).toFixed(6)), events };
}

/**
 * Quello che serve a `playChartLevel`: il giro e i timbri. `null` per un id
 * che non è uno dei cinque brani modali.
 */
export function modalMusic(id = '') {
  const cue = MODAL_CUES.find((entry) => entry.id === id);
  if (!cue) return null;
  const track = modalTrack(cue.id);
  return {
    name: cue.name,
    label: cue.style,
    track,
    timbres: {
      bass: { ...cue.timbres.bass },
      lead: { ...cue.timbres.lead },
    },
  };
}

/** Per i test: le altezze di una sezione, in semitoni sopra la tonica. */
export function modalPitchClasses(id = '', section = 'a') {
  const track = modalTrack(id);
  const cue = MODAL_CUES.find((entry) => entry.id === id);
  if (!track || !cue) return [];
  const bars = [];
  for (let bar = 0; bar < MODAL_BARS; bar += 1) if (modalSectionAt(bar) === section) bars.push(bar);
  const from = (bars[0] ?? 0) * MODAL_BEATS_PER_BAR * (60 / cue.bpm);
  const to = ((bars[bars.length - 1] ?? 0) + 1) * MODAL_BEATS_PER_BAR * (60 / cue.bpm);
  return track.events
    .filter((event) => event.instrument !== 'drums' && event.time >= from - 1e-6 && event.time < to - 1e-6)
    .map((event) => ((event.midi - cue.root) % 12 + 12) % 12);
}
