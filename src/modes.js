// I modi dell'OST: cinque scale, i loro gradi caratteristici e gli accordi che
// ne escono fuori.
//
// Serve a una cosa sola: nessuna nota di un brano modale deve essere scelta a
// orecchio e poi verificata a mano. Il grado caratteristico (il ♯4 del lidio,
// il ♭7 del misolidio, il ♭2 del frigio e del frigio dominante, il ♭5 del
// locrio) è dichiarato qui una volta, e chi compone lo chiede invece di
// riscriverlo. Una tabella sbagliata qui si vede in tutti i brani insieme, che
// è il motivo per cui `test-modi.mjs` la controlla semitono per semitono.
//
// Nessun suono e nessun DOM: solo numeri. Gli intervalli sono semitoni sopra la
// tonica, contati da 0 a 11.

/**
 * Le cinque scale. `intervals` è la scala dal basso, `characteristic` sono i
 * semitoni che la identificano: il grado che, suonato su un tempo forte, dice
 * all'ascoltatore in che modo siamo. `name` è il nome italiano, `mark` il segno
 * che si legge nelle schede.
 */
export const MODES = {
  lydian: {
    id: 'lydian',
    name: 'Lidio',
    mark: '♯4',
    intervals: [0, 2, 4, 6, 7, 9, 11],
    characteristic: [6],
    // Il II maggiore è l'accordo che il lidio regala: nel maggiore semplice
    // sarebbe minore, e con il ♯4 diventa un II7 con la quarta aumentata.
    colourStep: 1,
    colourSize: 'seventh',
  },
  mixolydian: {
    id: 'mixolydian',
    name: 'Misolidio',
    mark: '♭7',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    characteristic: [10],
    // I - ♭VII - I: la cadenza più usata di tutto il gioco, come racconta
    // l'analisi del tema del titolo di Pokémon Rosso e Blu.
    colourStep: 6,
    colourSize: 'triad',
  },
  'phrygian-dominant': {
    id: 'phrygian-dominant',
    name: 'Frigio dominante',
    mark: '♭2 e 3',
    intervals: [0, 1, 4, 5, 7, 8, 10],
    characteristic: [1, 4],
    // Il ♭II maggiore (napoletano) che risolve sulla tonica: due accordi, e il
    // modo si sente subito. È il modo del frigio con la terza maggiore.
    colourStep: 1,
    colourSize: 'seventh',
  },
  locrian: {
    id: 'locrian',
    name: 'Locrio',
    mark: '♭5',
    intervals: [0, 1, 3, 5, 6, 8, 10],
    characteristic: [1, 6],
    // Senza quinta giusta non c'è tonica stabile: l'accordo che regge il locrio
    // è il ♭V, e la tonica resta un pedale testardo più che una casa.
    colourStep: 4,
    colourSize: 'seventh',
  },
  phrygian: {
    id: 'phrygian',
    name: 'Frigio',
    mark: '♭2',
    intervals: [0, 1, 3, 5, 7, 8, 10],
    characteristic: [1],
    // Il ♭II ancora, ma su una tonica minore: la cadenza frigia classica, quella
    // che scende di un semitono e non rassicura nessuno.
    colourStep: 1,
    colourSize: 'seventh',
  },
};

/** Gli id dei cinque modi, nell'ordine in cui compaiono nell'OST. */
export const MODE_IDS = ['lydian', 'mixolydian', 'phrygian-dominant', 'locrian', 'phrygian'];

/** Una scala dal suo id, o null se l'id non è un modo. */
export function modeOf(id = '') {
  return MODES[id] || null;
}

/** Vero se l'id è uno dei cinque modi. */
export function isMode(id = '') {
  return Boolean(MODES[id]);
}

/** Gli intervalli di un modo, copiati: chi li modifica non tocca la tabella. */
export function modeIntervals(id = '') {
  return [...(modeOf(id)?.intervals || MODES.lydian.intervals)];
}

/** Il nome da leggere in una scheda: «Frigio dominante (♭2 e 3)». */
export function modeLabel(id = '') {
  const mode = modeOf(id);
  return mode ? `${mode.name} (${mode.mark})` : '—';
}

/** I gradi caratteristici del modo, in semitoni sopra la tonica. */
export function modeColours(id = '') {
  return [...(modeOf(id)?.characteristic || [])];
}

/** Il semitono di un grado della scala a partire dalla tonica, in qualunque
 * ottava: `modeStep('phrygian', 8)` è il ♭2 dell'ottava dopo (13), non 1. */
export function modeStep(id = '', step = 0) {
  const scale = modeIntervals(id);
  const index = Math.trunc(Number(step) || 0);
  const octave = Math.floor(index / scale.length);
  const at = ((index % scale.length) + scale.length) % scale.length;
  return scale[at] + octave * 12;
}

/** Vero se il semitono (in qualunque ottava) appartiene al modo. */
export function inMode(id = '', semitone = 0) {
  const scale = modeIntervals(id);
  const value = Math.trunc(Number(semitone) || 0);
  const pitch = ((value % 12) + 12) % 12;
  return scale.includes(pitch);
}

/**
 * Aggiusta un semitono sul grado più vicino del modo: serve alle griglie
 * procedurali vecchie, che sono fatte di pentatonica minore e vanno rilette in
 * un modo senza inventare note che il modo non ha. A pari distanza scende,
 * perché la nota più grave è quella che il basso regge.
 */
export function nearestInMode(id = '', semitone = 0) {
  const scale = modeIntervals(id);
  const value = Math.trunc(Number(semitone) || 0);
  for (let distance = 0; distance <= 6; distance += 1) {
    if (scale.includes((((value - distance) % 12) + 12) % 12)) return value - distance;
    if (scale.includes((((value + distance) % 12) + 12) % 12)) return value + distance;
  }
  return value;
}

/** Un accordo sul grado della scala, con la qualità che il modo gli dà: la
 * terza, la quinta e la settima escono dalla scala, quindi il maggiore e il
 * minore non si scelgono, si leggono. `size` dice quante voci aggiungere:
 * 'triad', 'seventh' o 'ninth'. */
export function modeChord(id = '', step = 0, size = 'triad') {
  const root = modeStep(id, step);
  const third = modeStep(id, step + 2) - root;
  const fifth = modeStep(id, step + 4) - root;
  const seventh = modeStep(id, step + 6) - root;
  const ninth = modeStep(id, step + 8) - root;
  const notes = [root];
  // Nel locrio la quinta è diminuita: si tiene comunque, è il colore.
  notes.push(root + third, root + fifth);
  if (size === 'seventh' || size === 'ninth') notes.push(root + seventh);
  if (size === 'ninth') notes.push(root + ninth);
  return notes;
}

/** Il grado caratteristico come lo si scrive in una scheda: ♯4, ♭7, ♭2. */
export function modeColourText(id = '') {
  const mode = modeOf(id);
  if (!mode) return '—';
  return `${mode.name}, ${mode.mark}`;
}
