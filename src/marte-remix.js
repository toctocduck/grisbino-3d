// «Rosso Marte»: il tema di Grisbino suonato come thrash metal.
//
// La sorgente è «Grisbino's Theme» (lo slug `gt` di `midi-charts.js`):
// diciassette battute da otto battiti a 90 BPM, chitarra in 38-48, tastiere in
// 43-57, melodia in 57-79. Il brano non viene riscritto: si tengono le altezze
// e le posizioni del riff, e cambia il mestiere con cui vengono suonate. Il
// tema resta riconoscibile perché è lo stesso disegno, non perché è lo stesso
// suono.
//
// La differenza con i remix del tema del mago è la griglia. Il thrash non
// suona il gallop del power metal né il 303 del trance: suona sedicesimi
// stoppati di chitarra, cassa sul primo e sul terzo, rullante su due e quattro,
// doppia cassa nei passaggi. A 184 BPM i sedicesimi sono il passo del genere, e
// il riff di Grisbino cade su quella griglia con `castRiff`: il disegno
// melodico resta quello, la mano destra è un'altra.
//
// Due passate della forma, trentaquattro battute, 272 battiti. Una passata sola
// a 184 BPM dura 44 secondi, meno di metà delle altre tracce dell'OST; la
// seconda non è una ripetizione identica: entrano la doppia cassa nei
// passaggi, il raddoppio della melodia all'ottava sotto e i piatti più larghi.
//
// La chitarra suona all'ottava sopra la linea scritta (50-60 invece di 38-48):
// la nota scritta resta al basso, il riff prende il registro in cui una
// chitarra ritmica si sente. Nessun evento è casuale: due chiamate con lo
// stesso id danno lo stesso identico elenco.

import {
  MIDI_CHART_BARS, MIDI_CHART_BEATS_PER_BAR, MIDI_CHART_BPM, midiChartEvents,
} from './midi-charts.js';
import { DRUM_MAP } from './audio-samples.js';
import { castRiff } from './ma-remixes.js';

const DRUM = DRUM_MAP;

/** Le battute della sorgente: «Grisbino's Theme» ne ha diciassette. */
export const MARTE_SOURCE_BARS = MIDI_CHART_BARS;

/** Otto battiti per battuta (8/4), come il brano scritto. */
export const MARTE_BEATS_PER_BAR = MIDI_CHART_BEATS_PER_BAR;

/** Quattro battiti: mezza battuta, cioè una misura di 4/4. */
export const MARTE_HALF = MARTE_BEATS_PER_BAR / 2;

/** Due passate della forma: una sola sarebbe un estratto, non un brano. */
export const MARTE_PASSES = 2;

/** Trentaquattro battute in tutto. */
export const MARTE_BARS = MARTE_SOURCE_BARS * MARTE_PASSES;

/** I battiti del giro completo: la durata è una conseguenza di questo numero. */
export const MARTE_TOTAL_BEATS = MARTE_BARS * MARTE_BEATS_PER_BAR;

/** Quello che serve al catalogo e al motore. */
export const ROSSO_MARTE = Object.freeze({
  id: 'gt-marte',
  chart: 'gt',
  style: 'thrash metal',
  name: "Grisbino's Theme · thrash metal",
  bpm: 184,
  kit: 'thrash',
  timbres: Object.freeze({
    bass: Object.freeze({ wave: 'sine', cutoff: 200, decay: 0.45, q: 1, env: 1.2 }),
    top: Object.freeze({ wave: 'sawtooth', cutoff: 3100, decay: 0.11, q: 4, env: 2.8, drive: 0.85 }),
    lead: Object.freeze({ wave: 'sawtooth', drive: 0.55 }),
  }),
  note: 'sedicesimi stoppati di chitarra all\'ottava sopra, cassa sul primo e sul terzo, rullante su due e quattro, doppia cassa nei passaggi.',
});

/** I secondi del giro: 272 battiti a 184 BPM. */
export function marteSeconds() {
  return Number(((MARTE_TOTAL_BEATS * 60) / ROSSO_MARTE.bpm).toFixed(3));
}

/** Metadati per la riga dell'OST: niente eventi, solo misure e durata. */
export const MARTE_FACTS = Object.freeze({
  bpm: ROSSO_MARTE.bpm,
  bars: MARTE_BARS,
  beatsPerBar: MARTE_BEATS_PER_BAR,
  seconds: marteSeconds(),
});

/* ---------- la forma ---------- */

/**
 * Sezione di una battuta della sorgente. La forma è quella del brano scritto:
 * due battute di tastiere, il giro, la seconda parte, la coda, lo stacco
 * strumentale e l'uscita.
 */
export function marteSectionAt(bar = 0) {
  const index = Math.max(0, Math.trunc(Number(bar) || 0)) % MARTE_SOURCE_BARS;
  if (index < 2) return 'intro';
  if (index < 6) return 'a';
  if (index < 10) return 'b';
  if (index < 12) return 'c';
  if (index < 15) return 'break';
  return 'outro';
}

/** Prima o seconda passata: 0 il brano, 1 la ripresa più forte. */
export function martePassAt(bar = 0) {
  const index = Math.max(0, Math.trunc(Number(bar) || 0));
  return Math.floor(index / MARTE_SOURCE_BARS);
}

/* ---------- il materiale di partenza ---------- */

let analysis = null;

/**
 * Il brano ridotto a diciassette battute: per ognuna il riff con i suoi tempi,
 * le altezze delle tastiere con i loro, gli accordi, la melodia e la
 * fondamentale del basso. `at` è in battiti dentro la battuta (0-8), non in
 * secondi: così la griglia del genere si stende sopra l'armonia senza toccarla.
 *
 * A differenza del tema del mago qui non c'è nessun `liftToAudible`: il tema di
 * Grisbino non è un brano da casse piccole, e alzarlo di un'ottava lo
 * snaturerebbe. Il registro lo decide la chitarra, che suona +12.
 */
export function marteBars() {
  if (analysis) return analysis;
  const sourceBeat = 60 / MIDI_CHART_BPM;
  const bars = Array.from({ length: MARTE_SOURCE_BARS }, () => ({
    root: null, sub: null, riff: [], keys: [], chord: [], melody: [],
  }));
  for (const event of midiChartEvents('gt')) {
    const beats = event.time / sourceBeat;
    const bar = Math.min(MARTE_SOURCE_BARS - 1, Math.max(0, Math.floor(beats / MARTE_BEATS_PER_BAR)));
    const at = Number((beats - bar * MARTE_BEATS_PER_BAR).toFixed(4));
    const duration = Math.max(0.2, Number((event.duration / sourceBeat).toFixed(4)));
    const slot = bars[bar];
    if (event.instrument === 'bass') {
      slot.riff.push({ at, midi: event.midi, duration });
      slot.sub = slot.sub === null ? event.midi : Math.min(slot.sub, event.midi);
    } else if (event.instrument === 'keys') {
      slot.keys.push({ at, midi: event.midi, duration });
    } else if (event.instrument === 'lead') {
      slot.melody.push({ at, midi: event.midi, duration, velocity: event.velocity });
    }
  }
  for (const slot of bars) {
    slot.riff.sort((a, b) => a.at - b.at);
    slot.keys.sort((a, b) => a.at - b.at);
    slot.melody.sort((a, b) => a.at - b.at);
    for (const note of slot.keys) {
      if (!slot.chord.includes(note.midi)) slot.chord.push(note.midi);
    }
    slot.chord.sort((a, b) => a - b);
    // Le tastiere del brano sono già un accordo: quattro altezze bastano, oltre
    // è uno strato e non uno stacco.
    slot.chord = slot.chord.slice(0, 4);
    slot.root = slot.riff.length ? Math.min(...slot.riff.map((note) => note.midi)) : null;
    slot.sub = slot.sub === null ? slot.root : slot.sub;
    if (!slot.chord.length) slot.chord = [45, 49, 52];
  }
  analysis = bars;
  return analysis;
}

/** Solo per i test: rilegge il materiale dalla sorgente. */
export function resetMarteCache() {
  analysis = null;
  built = null;
}

/** La riga di chitarra: il riff del brano un'ottava sopra. */
function guitarLine(riff = []) {
  return riff.map((note) => ({ ...note, midi: note.midi + 12 }));
}

/** I sedicesimi di mezza battuta: sedici colpi. */
const SIXTEENTHS = Array.from({ length: 16 }, (_, step) => Number((step * 0.25).toFixed(4)));

/** Gli ottavi di mezza battuta. */
const EIGHTHS = Array.from({ length: 8 }, (_, step) => step * 0.5);

/* ---------- la batteria ---------- */

/**
 * Thrash: cassa sul primo e sul terzo, rullante su due e quattro, chitarra e
 * piatti sopra. Nei passaggi la cassa raddoppia in sedicesimi, nello stacco va
 * in half time da mosh, e il piatto segna l'inizio della frase invece di ogni
 * battuta. L'intro della prima passata è sola: le tastiere aprono il brano e la
 * band entra con il riff, come dal vivo.
 */
function thrashDrums(bar, section, pass, push) {
  const base = bar * MARTE_BEATS_PER_BAR;
  const last = bar === MARTE_BARS - 1;
  const start = bar === 0 || marteSectionAt(bar - 1) !== section;
  if (section === 'intro' && pass === 0) {
    // Solo il charleston: la band non è ancora entrata.
    for (const offset of [0, MARTE_HALF]) {
      for (const [index, at] of EIGHTHS.entries()) {
        push('drums', DRUM.hatClosed, base + offset + at, 0.04, index % 2 === 0 ? 0.28 : 0.18);
      }
    }
    if (bar === 0) push('drums', DRUM.ride, base, 0.12, 0.42);
    return;
  }
  if (last) {
    // L'ultima battuta chiude: cassa, piatto e niente charleston, così la coda
    // della chitarra si sente.
    push('drums', DRUM.kick, base, 0.1, 1);
    push('drums', DRUM.ride, base, 0.16, 0.9);
    return;
  }
  const breakdown = section === 'break';
  const doubleKick = section === 'b' || (section === 'c' && pass > 0);
  for (const offset of [0, MARTE_HALF]) {
    if (breakdown) {
      // Half time da mosh pit: due colpi larghi e il rullante che raddoppia.
      push('drums', DRUM.kick, base + offset, 0.09, 1);
      push('drums', DRUM.kick, base + offset + 2.5, 0.07, 0.72);
      push('drums', DRUM.snare, base + offset + 2, 0.09, 1);
      push('drums', DRUM.snareGhost, base + offset + 2.75, 0.05, 0.5);
      for (const [index, at] of EIGHTHS.entries()) {
        push('drums', DRUM.ride, base + offset + at, 0.05, index % 2 === 0 ? 0.3 : 0.2);
      }
      continue;
    }
    push('drums', DRUM.kick, base + offset, 0.07, 1);
    push('drums', DRUM.kick, base + offset + 2, 0.07, 0.94);
    if (doubleKick) {
      for (const at of [0.25, 0.5, 0.75, 2.25, 2.5, 2.75, 3.25, 3.5, 3.75]) {
        push('drums', DRUM.kick, base + offset + at, 0.05, 0.66);
      }
    } else {
      // Il gallop di cassa chiude la misura: è il respiro del thrash.
      push('drums', DRUM.kick, base + offset + 3.5, 0.05, 0.74);
      push('drums', DRUM.kick, base + offset + 3.75, 0.05, 0.64);
    }
    push('drums', DRUM.snare, base + offset + 1, 0.08, 1);
    push('drums', DRUM.snare, base + offset + 3, 0.08, 1);
    if (section === 'a' || (section === 'intro' && pass > 0)) {
      for (const [index, at] of EIGHTHS.entries()) {
        push('drums', DRUM.hatClosed, base + offset + at, 0.04, index % 2 === 0 ? 0.3 : 0.2);
      }
    } else {
      // Nei passaggi il charleston lascia il posto al ride: più metallo, più
      // brillante, ed è quello che tiene il passo quando la cassa raddoppia.
      for (const [index, at] of EIGHTHS.entries()) {
        push('drums', DRUM.ride, base + offset + at, 0.06, index % 2 === 0 ? 0.34 : 0.22);
      }
    }
  }
  if (start) push('drums', DRUM.ride, base, 0.16, 0.86);
  if (bar % 8 === 4) push('drums', DRUM.ride, base + MARTE_HALF, 0.14, 0.6);
}

/* ---------- le parti suonate ---------- */

/**
 * Chitarra in sedicesimi stoppati sul riff del brano, all'ottava sopra, con la
 * quinta sui quarti: è una power chord, non una seconda voce. Il basso suona la
 * nota scritta. Le tastiere fanno stacco sul due e sul quattro invece di
 * raddoppiare la chitarra, perché il tema si riconosce dal riff.
 */
function thrashTones(bar, section, slot, pass, push) {
  const base = bar * MARTE_BEATS_PER_BAR;
  const { riff, sub, root, chord, melody } = slot;
  const guitar = guitarLine(riff);
  const intro = section === 'intro';
  const breakdown = section === 'break';

  if (bar === MARTE_BARS - 1) {
    // Ultima battuta: la chitarra tiene l'accordo e lascia suonare la coda,
    // invece di chiudere con altri sedicesimi sopra il piatto.
    if (root !== null) {
      push('bass-top', root + 12, base, 6.4, 0.95);
      push('bass-top', root + 19, base + 0.02, 6.3, 0.7);
      push('bass', sub, base, 7.2, 0.92);
    }
    if (chord.length) {
      for (const interval of [12, 19]) push('keys', chord[0] + interval, base, 6.2, 0.34);
    }
    for (const note of melody) {
      push('lead', note.midi, base + note.at, Math.min(Math.max(note.duration, 0.25), 1.2), 0.92);
      if (pass > 0) push('lead', note.midi - 12, base + note.at, Math.min(Math.max(note.duration, 0.25), 1.2), 0.4);
    }
    return;
  }

  if (breakdown) {
    // Stacco: la chitarra tiene accordi lunghi, il resto tace. La voce è
    // monofonica, quindi o accordi tenuti o sedicesimi, mai insieme.
    for (const offset of [0, MARTE_HALF]) {
      if (root === null) continue;
      push('bass-top', root + 12, base + offset, 3.4, 0.9);
      push('bass-top', root + 19, base + offset + 0.02, 3.3, 0.6);
      push('bass', sub, base + offset, 3.5, 0.9);
    }
    if (chord.length) {
      for (const interval of [12, 19, 24]) push('keys', chord[0] + interval, base, 3.2, 0.32);
    }
    return;
  }

  if (!intro) {
    // Sedicesimi continui con l'accento sui quarti: la mano destra del thrash.
    const onsets = [];
    for (const offset of [0, MARTE_HALF]) for (const at of SIXTEENTHS) onsets.push(Number((offset + at).toFixed(4)));
    const line = castRiff(guitar, onsets);
    for (const [index, note] of line.entries()) {
      const accent = index % 4 === 0 ? 1 : index % 4 === 2 ? 0.78 : 0.68;
      const length = index % 4 === 0 ? 0.16 : 0.1;
      push('bass-top', note.midi, base + note.at, length, accent);
      if (index % 4 === 0) push('bass-top', note.midi + 7, base + note.at, length + 0.04, 0.5);
    }
    // Il basso tiene le teste e chiude le misure con due colpi in levare.
    if (sub !== null) {
      for (const at of [0, 2, 4, 6]) push('bass', sub, base + at, 0.9, 0.92);
      push('bass', sub, base + 3.5, 0.3, 0.7);
      push('bass', sub, base + 7.5, 0.3, 0.7);
    }
    // Tastiere in stacco sul due e sul quattro: è l'unico posto in cui il
    // brano originale suona anche adesso.
    for (const at of [1, 3, 5, 7]) {
      // Ottava e quinta sulla fondamentale della battuta: due note che reggono
      // un accordo, non due gradi vicini che stridono.
      push('keys', chord[0] + 12, base + at, 0.22, 0.44);
      push('keys', chord[0] + 19, base + at, 0.2, 0.32);
    }
  } else {
    // Intro: le tastiere come sono scritte, nessuna chitarra.
    for (const note of slot.keys) {
      push('keys', note.midi, base + note.at, Math.min(note.duration, 0.5), 0.55);
    }
  }

  if (intro || !melody.length) return;
  for (const note of melody) {
    const length = Math.min(Math.max(note.duration, 0.25), 1.2);
    push('lead', note.midi, base + note.at, length, 0.9);
    // Nella ripresa la melodia è raddoppiata un'ottava sotto: è la chitarra
    // ritmica che la segue, non un secondo strumento che canta.
    if (pass > 0) push('lead', note.midi - 12, base + note.at, length, 0.4);
  }
}

/* ---------- il giro ---------- */

let built = null;

/**
 * Il giro completo: bpm, durata in secondi ed eventi già ordinati. Si costruisce
 * una volta sola e resta in memoria: il catalogo lo chiede solo quando qualcuno
 * preme la traccia, il livello quando parte.
 */
export function marteTrack() {
  if (built) return built;
  const beat = 60 / ROSSO_MARTE.bpm;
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
  const bars = marteBars();
  for (let bar = 0; bar < MARTE_BARS; bar += 1) {
    const section = marteSectionAt(bar);
    const pass = martePassAt(bar);
    const slot = bars[bar % MARTE_SOURCE_BARS];
    thrashDrums(bar, section, pass, push);
    thrashTones(bar, section, slot, pass, push);
  }
  events.sort((a, b) => a.time - b.time || a.midi - b.midi || a.instrument.localeCompare(b.instrument));
  built = {
    bpm: ROSSO_MARTE.bpm,
    duration: marteSeconds(),
    events,
  };
  return built;
}

/**
 * Quello che serve a `playChartLevel`: il giro e i timbri. `null` per un id che
 * non è «Rosso Marte», così chi chiama può ripiegare sul brano MIDI.
 */
export function marteMusic(id = '') {
  if (id !== ROSSO_MARTE.id) return null;
  const track = marteTrack();
  return {
    name: ROSSO_MARTE.id,
    label: ROSSO_MARTE.style,
    track,
    // Copia anche gli oggetti interni: il catalogo è congelato, il motore no.
    timbres: {
      bass: { ...ROSSO_MARTE.timbres.bass },
      top: { ...ROSSO_MARTE.timbres.top },
      lead: { ...ROSSO_MARTE.timbres.lead },
    },
  };
}

/** Per i test: quali celle di batteria tocca una battuta. */
export function marteDrumGrid(bar = 2) {
  const index = Math.max(0, Math.trunc(Number(bar) || 0));
  const hits = [];
  const base = index * MARTE_BEATS_PER_BAR;
  thrashDrums(index, marteSectionAt(index), martePassAt(index), (instrument, drum, at, duration, velocity) => {
    hits.push({ instrument, drum, at: Number((at - base).toFixed(4)), velocity });
  });
  return hits;
}
