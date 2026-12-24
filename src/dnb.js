// Batteria drum and bass per il remix del tema della home, in griglia di
// sedicesimi come i groove boom bap: stesse regole, altro tempo.
//
// Il due passi a 174 BPM è il vocabolario classico del genere: cassa sul primo
// e sul terzo movimento spostato, rullante su due e quattro, sedicesimi di
// hi-hat che fanno il tappeto, fantasmi di rullante in levare. Nessun campione
// e nessun file: i glifi stanno qui come testo e l'arrangiatore li converte.

export const DNB_BPM = 174;

/** Lo swing del drum and bass è zero: il genere vive di sedicesimi dritti. */
export const DNB_SWING = 0;

export const DNB_GLYPHS = {
  K: 'kick', k: 'kick',
  S: 'snare', s: 'snare',
  G: 'snareGhost', g: 'snareGhost',
  H: 'hatClosed', h: 'hatClosed',
  O: 'hatOpen', o: 'hatOpen',
  C: 'clap', c: 'clap',
  R: 'ride', r: 'ride',
};

/** Velocity per glifo: maiuscole accentate, minuscole morbide. */
const VELOCITY = {
  K: 1, k: 0.82, S: 0.98, s: 0.82, G: 0.44, g: 0.3,
  H: 0.36, h: 0.22, O: 0.3, o: 0.22, C: 0.6, c: 0.48, R: 0.28, r: 0.2,
};

function bar(hits) {
  const slots = new Map();
  for (const [step, glyph] of Object.entries(hits)) {
    const index = Number(step);
    if (!Number.isFinite(index) || index < 0 || index >= 16) throw new Error(`dnb: passo fuori griglia ${step}`);
    if (!DNB_GLYPHS[glyph]) throw new Error(`dnb: glifo sconosciuto ${glyph}`);
    slots.set(index, glyph);
  }
  return slots;
}

/** Due passi: cassa sull'uno, rullante sul due e sul quattro, cassa di risposta. */
export const TWO_STEP = [
  bar({ 0: 'K', 4: 'S', 8: 'h', 10: 'K', 12: 'S', 15: 'G' }),
  bar({ 0: 'K', 4: 'S', 6: 'h', 7: 'G', 10: 'K', 12: 'S', 14: 'O' }),
  bar({ 0: 'K', 3: 'k', 4: 'S', 10: 'K', 11: 'h', 12: 'S', 15: 'g' }),
  bar({ 0: 'K', 4: 'S', 6: 'g', 10: 'K', 12: 'S', 13: 'S', 14: 'h' }),
];

/** Rolling: più cassa, fantasmi fitti, hi-hat aperto che allarga il giro. */
export const ROLLING = [
  bar({ 0: 'K', 3: 'K', 4: 'S', 7: 'G', 10: 'K', 12: 'S', 14: 'O' }),
  bar({ 0: 'K', 3: 'K', 4: 'S', 6: 'g', 8: 'K', 10: 'K', 12: 'S', 15: 'G' }),
  bar({ 0: 'K', 2: 'k', 4: 'S', 7: 'G', 10: 'K', 11: 'k', 12: 'S', 14: 'o' }),
  bar({ 0: 'K', 3: 'K', 4: 'S', 6: 'g', 10: 'K', 12: 'S', 13: 'g', 15: 'C' }),
];

/** Break: la batteria si apre, restano il ride e due colpi. */
export const BREAK = [
  bar({ 0: 'R', 4: 'S', 8: 'r', 12: 'S', 14: 'G' }),
  bar({ 0: 'R', 6: 'S', 8: 'r', 10: 'K', 12: 'S', 15: 'g' }),
];

/** Drop: due passi con cassa doppia e clap che raddoppia il rullante. */
export const DROP = [
  bar({ 0: 'K', 2: 'k', 4: 'S', 6: 'G', 8: 'h', 10: 'K', 12: 'S', 14: 'C' }),
  bar({ 0: 'K', 2: 'k', 4: 'S', 7: 'g', 10: 'K', 12: 'S', 13: 's', 15: 'G' }),
  bar({ 0: 'K', 3: 'k', 4: 'S', 6: 'G', 8: 'h', 10: 'K', 12: 'S', 14: 'O' }),
  bar({ 0: 'K', 2: 'k', 4: 'S', 6: 'g', 10: 'K', 11: 'k', 12: 'S', 15: 'C' }),
];

export const DNB_GROOVES = { twoStep: TWO_STEP, rolling: ROLLING, break: BREAK, drop: DROP };

/** Hash deterministico: umanizza senza Math.random, come i groove boom bap. */
function drift(seed) {
  let state = (Math.floor(seed * 1000) ^ 0x85ebca6b) >>> 0;
  state = (state ^ (state >>> 16)) >>> 0;
  state = (state * 2246822519) >>> 0;
  state = (state ^ (state >>> 13)) >>> 0;
  state = (state * 3266489917) >>> 0;
  return ((state ^ (state >>> 16)) >>> 0) / 4294967296;
}

/**
 * Colpi di una battuta pronti per l'arrangiatore.
 *
 * @param {'twoStep'|'rolling'|'break'|'drop'} name
 * @param {number} index numero di battuta, ridotto sul ciclo del groove
 * @param {{humanize?:boolean}} [options]
 * @returns {{step:number, drum:string, velocity:number}[]}
 */
export function dnbHits(name, index = 0, { humanize = true } = {}) {
  const bank = DNB_GROOVES[name];
  if (!bank) throw new Error(`dnb: groove sconosciuto ${name}`);
  const barIndex = Math.floor(Number(index) || 0);
  const pattern = bank[((barIndex % bank.length) + bank.length) % bank.length];
  const hits = [];
  for (const [step, glyph] of pattern) {
    const drum = DNB_GLYPHS[glyph];
    const wobble = humanize ? (drift(barIndex * 89 + step * 17 + glyph.charCodeAt(0)) - 0.5) * 0.03 : 0;
    const bend = humanize ? 0.96 + drift(barIndex * 23 + step * 11 + 7) * 0.08 : 1;
    hits.push({
      step: Math.max(0, step + wobble),
      drum,
      velocity: Number(Math.min(1, Math.max(0.05, (VELOCITY[glyph] ?? 0.5) * bend)).toFixed(3)),
    });
  }
  hits.sort((a, b) => a.step - b.step);
  return hits;
}

/** I tamburi usati dai groove: servono ai test e alla mappa dei campioni. */
export const DNB_DRUMS = [...new Set(Object.values(DNB_GLYPHS))];
