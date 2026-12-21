// Break di batteria drum and bass scritti a mano, in griglia di sedicesimi.
//
// Niente file MIDI nel repository: i pattern stanno qui come testo leggibile e
// l'arrangiatore li converte in eventi. Ogni battuta è una stringa di sedici
// caratteri, uno per sedicesimo, con "." sul vuoto. Le maiuscole sono accenti,
// le minuscole colpi morbidi: la differenza finisce nella velocity, quindi il
// groove non è piatto come una griglia quantizzata a un solo valore.
//
// I tre break coprono i ruoli dell'arrangiamento: roller per il due passi
// liquido, amen per le sincopi con fantasmi in coda, steppa per il drop dritto.

export const DRUM_GLYPHS = {
  K: 'kick', k: 'kick',
  S: 'snare', s: 'snare',
  G: 'snareGhost', g: 'snareGhost',
  H: 'hatClosed', h: 'hatClosed',
  P: 'hatPedal', p: 'hatPedal',
  O: 'hatOpen', o: 'hatOpen',
  C: 'clap', c: 'clap',
  R: 'ride', r: 'ride',
};

const VELOCITY = {
  K: 1, k: 0.78, S: 1, s: 0.8, G: 0.45, g: 0.28,
  H: 0.4, h: 0.26, P: 0.3, p: 0.2, O: 0.42, o: 0.3,
  C: 0.82, c: 0.62, R: 0.34, r: 0.22,
};

/** Sedici sedicesimi: le posizioni non elencate restano vuote. */
function bar(hits) {
  const slots = Array(16).fill('.');
  for (const [step, glyph] of Object.entries(hits)) {
    const index = Number(step);
    if (!Number.isInteger(index) || index < 0 || index > 15) throw new Error(`dnb-break: passo fuori griglia ${step}`);
    if (!DRUM_GLYPHS[glyph]) throw new Error(`dnb-break: glifo sconosciuto ${glyph}`);
    slots[index] = glyph;
  }
  return slots.join('');
}

const hats = (steps, glyph = 'h') => Object.fromEntries(steps.map((step) => [step, glyph]));

/** Roller: cassa su uno e tre e mezzo, rullante su due e quattro, ottavi ovunque. */
export const ROLLER = [
  bar({
    ...hats([0, 2, 6, 8, 10, 14]),
    0: 'K', 4: 'S', 12: 'S',
    3: 'h', 7: 'g', 11: 'p', 15: 'G',
    1: 'P', 9: 'P', 13: 'p',
    6: 'O',
  }),
  bar({
    ...hats([2, 4, 8, 14]),
    0: 'K', 6: 'k', 10: 'K', 12: 'S',
    1: 'h', 3: 'g', 5: 'h', 9: 'h', 11: 'p', 13: 'h', 15: 'G',
    7: 'O',
  }),
  bar({
    ...hats([0, 2, 4, 6, 8, 10, 12]),
    0: 'K', 4: 'S', 10: 'k', 12: 'S',
    1: 'p', 5: 'g', 7: 'P', 9: 'g', 13: 'g', 14: 'G', 15: 's',
  }),
  bar({
    ...hats([0, 2, 4, 8, 10]),
    0: 'K', 10: 'k', 4: 'S',
    3: 'g', 6: 'g', 11: 'S', 12: 's', 13: 's', 14: 'S', 15: 'S',
  }),
];

/** Amen: casse in sincope, rullante sul due e sul quattro, fantasmi prima del ritorno. */
export const AMEN = [
  bar({
    ...hats([0, 4, 8, 12]),
    0: 'K', 2: 'k', 10: 'K', 4: 'S', 12: 'S',
    6: 'g', 7: 'g', 14: 'g', 15: 'G',
  }),
  bar({
    ...hats([2, 6, 10, 14]),
    0: 'K', 3: 'k', 10: 'K', 11: 'k', 4: 'S', 12: 'S',
    5: 'g', 13: 'g', 15: 'g',
    7: 'o',
  }),
  bar({
    ...hats([0, 4, 6, 10, 12]),
    0: 'K', 2: 'k', 7: 'K', 4: 'S', 12: 'S',
    3: 'p', 5: 'G', 9: 'g', 13: 'g', 14: 'G',
  }),
  bar({
    ...hats([0, 4, 8]),
    0: 'K', 2: 'k', 10: 'K', 4: 'S', 12: 'S',
    6: 'g', 11: 'g', 13: 'g', 14: 'S', 15: 'C',
  }),
];

/** Steppa: cassa su uno e tre, clap sul due e sul quattro, spazio per il basso. */
export const STEPPA = [
  bar({
    ...hats([2, 6, 10, 14]),
    0: 'K', 8: 'K', 4: 'C', 12: 'C',
    3: 'g', 7: 'g', 11: 'g', 15: 'g',
    2: 'R',
  }),
  bar({
    ...hats([2, 6, 10, 14]),
    0: 'K', 8: 'K', 4: 'C', 12: 'C',
    1: 'g', 5: 'g', 9: 'g', 13: 'G',
    15: 's',
  }),
  bar({
    ...hats([0, 2, 6, 8, 10, 14]),
    0: 'K', 6: 'k', 8: 'K', 4: 'C', 12: 'C',
    3: 'g', 11: 'g', 15: 'g',
  }),
  bar({
    ...hats([2, 6, 10]),
    0: 'K', 8: 'K', 4: 'C', 12: 'C',
    5: 'g', 9: 'g', 13: 'G', 14: 'S', 15: 'S',
  }),
];

export const BREAKS = { roller: ROLLER, amen: AMEN, steppa: STEPPA };

/**
 * Colpi di una battuta pronta per l'arrangiatore.
 * @param {'roller'|'amen'|'steppa'} name
 * @param {number} index numero di battuta, ridotto sul ciclo di quattro
 * @returns {{step:number, drum:string, velocity:number}[]}
 */
export function breakHits(name, index = 0) {
  const bank = BREAKS[name];
  if (!bank) throw new Error(`dnb-break: break sconosciuto ${name}`);
  const pattern = bank[((Math.floor(Number(index) || 0) % bank.length) + bank.length) % bank.length];
  const hits = [];
  for (let step = 0; step < pattern.length; step++) {
    const glyph = pattern[step];
    if (glyph === '.') continue;
    const drum = DRUM_GLYPHS[glyph];
    if (!drum) throw new Error(`dnb-break: glifo sconosciuto ${glyph}`);
    hits.push({ step, drum, velocity: VELOCITY[glyph] ?? 0.5 });
  }
  return hits;
}

/** Nomi dei tamburi usati dai break, utili ai test e alla mappa dei campioni. */
export const BREAK_DRUMS = [...new Set(Object.values(DRUM_GLYPHS))];
