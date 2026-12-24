// «Notturno per un gattone scomparso»: il jazz della zona 7.
//
// La zona delle indagini non è una zona di corsa. Grisbino è in gabbia al primo
// livello, chi gioca è Stefano, e la scena è un film del 1947: pioggia, bianco e
// nero, un ufficio con la persiana abbassata. La musica doveva cambiare con la
// stessa decisione, quindi qui non c'è un remix del tema, c'è un brano nuovo:
// contrabbasso che cammina, spazzole sul rullante, accordi di settima lasciati
// cadere in levare e una melodia di tromba sorda che non alza mai la voce.
//
// A differenza di «Rosso Marte» e de «La gara di bob», che rileggono il tema di
// Grisbino, questo brano non cita il tema. Un motivo da sedici battiti non
// regge il confronto con «L.A. Confidential», e il tema di Grisbino in minore
// con lo swing suonava come un cartone animato triste. Il materiale è nuovo, ed
// è scritto per stare sotto i piedi di chi salta: niente fill roboanti, niente
// accelerazioni.
//
// La forma è di trentadue battute in 4/4 a 92 BPM: quattro di introduzione
// (contrabbasso e spazzole, il pianoforte entra alla terza), otto di tema, otto
// di ponte, otto di ripresa del tema con la melodia una terza sotto, quattro di
// uscita che chiudono sull'accordo di re minore. Sono 128 battiti, 83,5 secondi:
// un giro che non stanca, perché in una tappa si sente una volta e mezza.
//
// Lo swing non è un effetto: l'ottavo in levare vale i due terzi del battito,
// non la metà. Lo calcola `noirSwing`, e vale per ogni evento del brano, motivo
// compreso. Senza quello, la stessa linea suona marcia e non jazz.
//
// Nessun evento è casuale: due chiamate danno lo stesso identico elenco.

import { DRUM_MAP } from './audio-samples.js';

const DRUM = DRUM_MAP;

/** Quattro quarti per battuta: il jazz non ha bisogno di altro. */
export const NOIR_BEATS_PER_BAR = 4;

/** Il passo del brano: lento da fumetteria, non da funerale. */
export const NOIR_BPM = 92;

/** Introduzione, tema, ponte, ripresa, uscita. */
export const NOIR_INTRO_BARS = 4;
export const NOIR_THEME_BARS = 8;
export const NOIR_BRIDGE_BARS = 8;
export const NOIR_REPRISE_BARS = 8;
export const NOIR_OUT_BARS = 4;
export const NOIR_BARS = NOIR_INTRO_BARS + NOIR_THEME_BARS + NOIR_BRIDGE_BARS
  + NOIR_REPRISE_BARS + NOIR_OUT_BARS;

/** I battiti del giro: la durata è una conseguenza di questo numero. */
export const NOIR_TOTAL_BEATS = NOIR_BARS * NOIR_BEATS_PER_BAR;

/** Quello che serve al catalogo e al motore. */
export const NOIR_CUE = Object.freeze({
  id: 'gt-noir',
  chart: 'gt-noir',
  style: 'jazz noir 1947',
  name: 'Notturno per un gattone scomparso',
  bpm: NOIR_BPM,
  kit: 'noir',
  timbres: Object.freeze({
    // Contrabbasso pizzicato: seno con il filtro basso, coda media. Il sub del
    // motore è già pieno: alzare il taglio qui vuol dire solo fango.
    bass: Object.freeze({ wave: 'sine', cutoff: 240, decay: 0.55, q: 1, env: 1.4, drive: 0 }),
    // Il pianoforte è il pad campionato più il triangolo: accordi corti.
    top: Object.freeze({ wave: 'triangle', cutoff: 1400, decay: 0.28, q: 1, env: 1, drive: 0 }),
    // Tromba con la sordina: triangolo, senza distorsione, senza attacco duro.
    lead: Object.freeze({ wave: 'triangle', drive: 0 }),
  }),
  note: 'contrabbasso che cammina, spazzole sul rullante, accordi di settima in levare, tromba sorda; ottavi swing, 32 battute a 92 BPM.',
});

/** I secondi del giro: 128 battiti a 92 BPM. */
export function noirSeconds() {
  return Number(((NOIR_TOTAL_BEATS * 60) / NOIR_BPM).toFixed(3));
}

/** Metadati per la riga dell'OST: niente eventi, solo misure e durata. */
export const NOIR_FACTS = Object.freeze({
  bpm: NOIR_BPM,
  bars: NOIR_BARS,
  beatsPerBar: NOIR_BEATS_PER_BAR,
  seconds: noirSeconds(),
});

/* ---------- lo swing ---------- */

/**
 * Sposta un ottavo in levare sui due terzi del battito. È l'unica licenza
 * ritmica del brano: le posizioni sui quarti non si muovono, quelle a metà
 * battito vanno a 0,667, e tutto il resto (terzine interne) resta com'è.
 * @param {number} beat posizione in battiti dall'inizio del brano
 * @returns {number} posizione swingata in battiti
 */
export function noirSwing(beat) {
  const value = Number(beat) || 0;
  const base = Math.floor(value);
  const frac = value - base;
  // Solo l'ottavo esatto si sposta: un sedicesimo (0,25 o 0,75) resta dov'è.
  if (Math.abs(frac - 0.5) < 1e-6) return base + 2 / 3;
  return value;
}

/* ---------- l'armonia ---------- */

/** Gli intervalli di ogni qualità di accordo, in semitoni dalla fondamentale. */
const QUALITY = {
  min7: [0, 3, 7, 10],
  dom7: [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7b5: [0, 3, 6, 10],
};

/**
 * Gli accordi, battuta per battuta. È un giro di re minore con le cadenze al
 * posto giusto: ii-V-i continui, il si bemolle maggiore che apre il tema, il mi
 * semidiminuito che spinge verso il la di dominante.
 */
const CHORDS = {
  Dm7: { root: 38, quality: 'min7' },
  Gm7: { root: 43, quality: 'min7' },
  A7: { root: 45, quality: 'dom7' },
  BbMaj7: { root: 46, quality: 'maj7' },
  Bb7: { root: 46, quality: 'dom7' },
  Fmaj7: { root: 41, quality: 'maj7' },
  Em7b5: { root: 40, quality: 'm7b5' },
};

/** Le battute, nell'ordine in cui suonano. */
const PROGRESSION = [
  // introduzione
  'Dm7', 'Dm7', 'Gm7', 'A7',
  // tema
  'Dm7', 'Dm7', 'Gm7', 'A7', 'Dm7', 'BbMaj7', 'Em7b5', 'A7',
  // ponte
  'Fmaj7', 'Bb7', 'Em7b5', 'A7', 'Dm7', 'Gm7', 'Em7b5', 'A7',
  // ripresa
  'Dm7', 'Dm7', 'Gm7', 'A7', 'Dm7', 'BbMaj7', 'Em7b5', 'A7',
  // uscita
  'Dm7', 'Bb7', 'Em7b5', 'Dm7',
];

/** La sezione di una battuta: intro, a, b, a2, out. */
export function noirSectionAt(bar = 0) {
  const index = Math.max(0, Math.trunc(Number(bar) || 0));
  if (index < NOIR_INTRO_BARS) return 'intro';
  if (index < NOIR_INTRO_BARS + NOIR_THEME_BARS) return 'a';
  if (index < NOIR_INTRO_BARS + NOIR_THEME_BARS + NOIR_BRIDGE_BARS) return 'b';
  if (index < NOIR_BARS - NOIR_OUT_BARS) return 'a2';
  return 'out';
}

/** L'accordo di una battuta, con nome, fondamentale e intervalli. */
export function noirChordAt(bar = 0) {
  const index = Math.max(0, Math.trunc(Number(bar) || 0));
  const name = PROGRESSION[Math.min(index, PROGRESSION.length - 1)];
  const chord = CHORDS[name];
  return { name, root: chord.root, quality: chord.quality, intervals: QUALITY[chord.quality] };
}

/* ---------- il contrabbasso ---------- */

/**
 * La linea che cammina: fondamentale, quinta, settima, e l'approccio cromatico
 * alla fondamentale della battuta dopo. È il mestiere del contrabbasso in un
 * quartetto, e spiega perché la linea non suona mai uguale a se stessa.
 */
function walkingNotes(bar) {
  const chord = noirChordAt(bar);
  const next = noirChordAt(bar + 1);
  const [r, third, fifth, seventh] = chord.intervals;
  // L'approccio arriva da sotto se si sale, da sopra se si scende: un semitono,
  // sempre, che è quello che fa scattare l'accordo successivo.
  const approach = next.root >= chord.root ? next.root - 1 : next.root + 1;
  return [
    chord.root + r,
    // Nelle battute pari la quinta tiene il posto, nelle dispari entra la terza:
    // alternare evita che la linea diventi un arpeggio.
    chord.root + (bar % 2 === 0 ? fifth : third),
    chord.root + seventh,
    approach,
  ];
}

/* ---------- il pianoforte ---------- */

/**
 * Il voicing degli accordi: fondamentale all'ottava, terza, quinta e settima.
 * Quattro note, registro medio: sotto diventa fango con il contrabbasso, sopra
 * copre la tromba.
 */
function voicingOf(chord) {
  const [r, third, fifth, seventh] = chord.intervals;
  const base = chord.root + 12;
  return [base + r, base + third, base + fifth, base + seventh];
}

/* ---------- la melodia ---------- */

/**
 * Il tema: quattro battute che si ripetono con la coda diversa, come un chorus
 * di trentadue. Le posizioni sono in battiti dall'inizio della frase, le durate
 * in battiti.
 */
const THEME_PHRASE = [
  [0, 69, 1.5], [1.5, 72, 0.5], [2, 74, 1], [3, 72, 1],
  [4, 70, 1], [5, 69, 1], [6, 65, 2],
  [8, 67, 1.5], [9.5, 70, 0.5], [10, 72, 1], [11, 69, 1],
  [12, 74, 1], [13, 72, 0.75], [13.75, 71, 0.25], [14, 69, 2],
];

/** La coda della seconda metà del tema: chiude sulla dominante, non sulla tonica. */
const THEME_TAIL = [
  [0, 69, 1.5], [1.5, 72, 0.5], [2, 74, 1], [3, 72, 1],
  [4, 70, 1], [5, 69, 1], [6, 65, 2],
  [8, 67, 1], [9, 70, 1], [10, 74, 1], [11, 76, 1],
  [12, 77, 1.5], [13.5, 76, 0.5], [14, 73, 1], [15, 69, 1],
];

/** Il ponte: sale, si ferma, e torna giù per consegnare la ripresa. */
const BRIDGE_PHRASE = [
  [0, 72, 1], [1, 74, 1], [2, 77, 2],
  [4, 75, 1], [5, 74, 1], [6, 72, 2],
  [8, 70, 1], [9, 69, 1], [10, 65, 2],
  [12, 67, 1], [13, 69, 1], [14, 71, 1], [15, 72, 1],
  [16, 74, 1.5], [17.5, 72, 0.5], [18, 69, 1], [19, 67, 1],
  [20, 69, 1], [21, 72, 1], [22, 74, 2],
  [24, 77, 1], [25, 76, 1], [26, 74, 1], [27, 72, 1],
  [28, 71, 1], [29, 72, 1], [30, 69, 2],
];

/** L'uscita: poche note, lunghe, e l'accordo finale che lascia suonare. */
const OUT_PHRASE = [
  [0, 69, 2], [2, 65, 2],
  [4, 67, 2], [6, 71, 1.5], [7.5, 72, 0.5],
  [8, 74, 2], [10, 72, 1], [11, 69, 1],
  [12, 62, 3.5],
];

/** La melodia, battuta per battuta: [battuta, frase, trasposizione]. */
const MELODY_PLAN = [
  [NOIR_INTRO_BARS, THEME_PHRASE, 0],
  [NOIR_INTRO_BARS + 4, THEME_TAIL, 0],
  [NOIR_INTRO_BARS + 8, BRIDGE_PHRASE, 0],
  [NOIR_INTRO_BARS + 16, THEME_PHRASE, -3],
  [NOIR_INTRO_BARS + 20, THEME_TAIL, -3],
  [NOIR_BARS - NOIR_OUT_BARS, OUT_PHRASE, 0],
];

/* ---------- la batteria ---------- */

/**
 * Le spazzole. Il piatto tiene lo swing, il pedale dell'hi-hat segna i quarti
 * dispari, il rullante spazzolato fa il «tsk» sul due e sul quattro. La cassa
 * entra solo all'inizio di ogni quattro battute: in un brano così è un respiro,
 * non un colpo.
 */
function brushDrums(bar, section, push) {
  const base = bar * NOIR_BEATS_PER_BAR;
  const last = bar === NOIR_BARS - 1;
  const quiet = section === 'intro';

  // Il giro del piatto: quarto, ottavo in levare, quarto, ottavo in levare.
  for (const [at, velocity] of [[0, 0.5], [1.5, 0.3], [2, 0.44], [3.5, 0.3]]) {
    push('drums', DRUM.ride, base + at, 0.12, quiet ? velocity * 0.7 : velocity);
  }
  // Il pedale dell'hi-hat sui quarti in battere: è quello che fa camminare.
  for (const at of [0, 2]) push('drums', DRUM.hatPedal, base + at, 0.08, quiet ? 0.22 : 0.3);
  // Le spazzole sul rullante, sul due e sul quattro.
  for (const at of [1, 3]) push('drums', DRUM.snareGhost, base + at, 0.1, quiet ? 0.16 : 0.22);
  // La cassa all'inizio di ogni quattro battute, e mai dentro.
  if (bar % 4 === 0 && !quiet) push('drums', DRUM.kick, base, 0.16, 0.55);
  // Il colpo di spazzola che chiude le frasi da otto.
  if (bar % 8 === 7 && !quiet) {
    push('drums', DRUM.snare, base + 3.5, 0.1, 0.5);
    push('drums', DRUM.ride, base + 3.5, 0.14, 0.44);
  }
  if (last) {
    // Ultima battuta: un colpo secco e il silenzio, che è il modo in cui
    // finiscono i dischi gialli.
    push('drums', DRUM.kick, base, 0.18, 0.8);
    push('drums', DRUM.ride, base, 0.26, 0.62);
    push('drums', DRUM.snare, base + 2, 0.12, 0.4);
  }
}

/* ---------- il giro ---------- */

let built = null;

/**
 * Il giro completo: bpm, durata in secondi ed eventi già ordinati. Si costruisce
 * una volta sola e resta in memoria.
 */
export function noirTrack() {
  if (built) return built;
  const beat = 60 / NOIR_BPM;
  const events = [];
  const push = (instrument, midi, at, duration, velocity) => {
    events.push({
      instrument,
      midi: Math.min(127, Math.max(0, Math.round(midi))),
      time: Number((noirSwing(at) * beat).toFixed(6)),
      duration: Math.max(0.02, Number((duration * beat).toFixed(6))),
      velocity: Number(Math.min(1, Math.max(0.05, velocity)).toFixed(3)),
    });
  };

  for (let bar = 0; bar < NOIR_BARS; bar += 1) {
    const section = noirSectionAt(bar);
    const chord = noirChordAt(bar);
    const base = bar * NOIR_BEATS_PER_BAR;
    brushDrums(bar, section, push);

    // Contrabbasso: cammina sempre, anche in introduzione. È lui che tiene il
    // tempo quando la batteria è solo spazzole.
    const walk = walkingNotes(bar);
    walk.forEach((midi, index) => {
      const velocity = index === 0 ? 0.82 : index === 3 ? 0.6 : 0.7;
      push('bass', midi, base + index, 0.9, velocity);
    });

    // Pianoforte: due accordi in levare per battuta; l'introduzione si accontenta
    // del secondo, che è quello che entra come una tenda che si alza.
    const voicing = voicingOf(chord);
    const stabs = section === 'intro' ? [2.5] : [0.5, 2.5];
    for (const [index, at] of stabs.entries()) {
      const velocity = (section === 'intro' ? 0.34 : 0.44) + (index === 1 ? 0.06 : 0);
      for (const midi of voicing) push('keys', midi, base + at, 0.42, velocity);
    }
    // Sull'ultima battuta del giro l'accordo si tiene: è la cadenza.
    if (bar === NOIR_BARS - 1) {
      for (const midi of voicing) push('keys', midi, base + 2, 2.2, 0.5);
      push('keys', chord.root + 12, base + 2, 2.2, 0.42);
    }
  }

  // Melodia: le frasi della tabella, una dopo l'altra, con la trasposizione
  // della ripresa (una terza sotto, come si fa quando il tema torna).
  for (const [startBar, phrase, transpose] of MELODY_PLAN) {
    const base = startBar * NOIR_BEATS_PER_BAR;
    for (const [at, midi, duration] of phrase) {
      const velocity = 0.6 + Math.min(0.22, duration * 0.08);
      push('lead', midi + transpose, base + at, duration, velocity);
      // La linea grave raddoppia all'ottava sotto: è il clarinetto che suona
      // insieme alla tromba, non un coro.
      push('lead', midi + transpose - 12, base + at, duration, velocity * 0.42);
    }
  }

  events.sort((a, b) => a.time - b.time || a.midi - b.midi || a.instrument.localeCompare(b.instrument));
  built = {
    bpm: NOIR_BPM,
    duration: noirSeconds(),
    events,
  };
  return built;
}

/** Solo per i test: rilegge il materiale dalla tabella. */
export function resetNoirCache() {
  built = null;
}

/**
 * Quello che serve a `playChartLevel`: il giro e i timbri. `null` per un id che
 * non è «Notturno per un gattone scomparso».
 */
export function noirMusic(id = '') {
  if (id !== NOIR_CUE.id) return null;
  const track = noirTrack();
  return {
    name: NOIR_CUE.id,
    label: NOIR_CUE.style,
    track,
    timbres: {
      bass: { ...NOIR_CUE.timbres.bass },
      top: { ...NOIR_CUE.timbres.top },
      lead: { ...NOIR_CUE.timbres.lead },
    },
  };
}

/** Per i test: la linea del contrabbasso di una battuta, in midi. */
export function noirWalking(bar = 0) {
  return walkingNotes(Math.max(0, Math.trunc(Number(bar) || 0)));
}
