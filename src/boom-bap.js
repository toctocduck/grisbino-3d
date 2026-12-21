// Batteria boom bap per la home, scritta a mano in griglia di sedicesimi.
//
// Niente file MIDI né campioni esterni: i pattern stanno qui come testo
// leggibile e l'arrangiatore li converte in eventi. Ogni battuta è una mappa
// passo → glifo, con "." sul vuoto; i passi possono essere anche frazionari
// (6.6, 11.4), perché il groove hip hop vive di colpi appena fuori griglia e non
// di una quantizzazione perfetta.
//
// Il riferimento è il boom bap lento e polveroso dei primi Boards of Canada:
// cassa rada, rullante sul due e sul quattro, hi-hat swingati, fantasmi in
// levare, niente fill virtuosistici. Il pattern alterna quattro battute, poi
// cambia giro: il menu non sente mai due volte di fila la stessa misura.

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

/** Il tempo del tema: boom bap sta fra 85 e 90, non a 174. */
export const BOOM_BAP_BPM = 88;
/**
 * Swing in frazioni di passo: i colpi morbidi che non stanno sul battito
 * cadono dopo la griglia. 0,18 è un ritardo percepibile ma non sbilenco, il
 * tipo di trascinamento che si sente nei break campionati.
 */
export const BOOM_BAP_SWING = 0.18;

/** Velocity per glifo: le maiuscole sono accenti, le minuscole colpi morbidi. */
const VELOCITY = {
  K: 1, k: 0.8, S: 0.96, s: 0.8, G: 0.46, g: 0.3,
  H: 0.38, h: 0.24, P: 0.2, p: 0.15, O: 0.32, o: 0.24,
  C: 0.62, c: 0.5, R: 0.3, r: 0.2,
};

/** Tamburi che subiscono lo swing: cassa e rullante restano invece dritti. */
const SWUNG = new Set(['snareGhost', 'hatClosed', 'hatPedal', 'hatOpen', 'ride', 'clap']);

/** Battuta da mappa passo → glifo, con i passi controllati. */
function bar(hits) {
  const slots = new Map();
  for (const [step, glyph] of Object.entries(hits)) {
    const index = Number(step);
    if (!Number.isFinite(index) || index < 0 || index >= 16) throw new Error(`boom-bap: passo fuori griglia ${step}`);
    if (!DRUM_GLYPHS[glyph]) throw new Error(`boom-bap: glifo sconosciuto ${glyph}`);
    slots.set(index, glyph);
  }
  return slots;
}

/**
 * Giro principale: cassa sul primo e sul terzo, rullante sul due e sul quattro,
 * hi-hat in levare. Le quattro battute cambiano solo il dettaglio, come un loop
 * suonato a mano.
 */
export const DUST = [
  bar({ 0: 'K', 2: 'h', 4: 'S', 6: 'g', 10: 'h', 12: 'S', 14: 'h' }),
  bar({ 0: 'K', 2: 'h', 4: 'S', 7: 'k', 10: 'h', 12: 'S', 14: 'h', 15: 'g' }),
  bar({ 0: 'K', 2: 'h', 4: 'S', 8: 'K', 10: 'h', 12: 'S', 13: 'g' }),
  bar({ 0: 'K', 2: 'h', 4: 'S', 6: 'g', 10: 'h', 12: 'S', 14: 'O' }),
];

/** Secondo giro: cassa in levare, fantasmi prima del ritorno, un passo fuori griglia. */
export const GHOST = [
  bar({ 0: 'K', 3: 'k', 4: 'S', 6: 'h', 9: 'g', 10: 'h', 12: 'S', 14: 'h' }),
  bar({ 0: 'K', 2: 'h', 4: 'S', 5: 'g', 10: 'K', 11: 'h', 12: 'S', 14: 'h', 15: 'g' }),
  bar({ 0: 'K', 2: 'h', 4: 'S', 6.6: 'k', 8: 'g', 10: 'h', 12: 'S', 14: 'h' }),
  bar({ 0: 'K', 2: 'h', 3: 'g', 4: 'S', 10: 'h', 12: 'S', 14: 'C' }),
];

/** Drop: stesso vocabolario, più colpi e un hi-hat aperto che allarga la cassa. */
export const DRIFT = [
  bar({ 0: 'K', 2: 'h', 4: 'S', 6: 'g', 8: 'K', 10: 'h', 11: 'k', 12: 'S', 14: 'h', 15: 'g' }),
  bar({ 0: 'K', 2: 'h', 4: 'S', 6: 'O', 8: 'K', 10: 'h', 12: 'S', 13: 'g', 14: 'h' }),
  bar({ 0: 'K', 3: 'k', 4: 'S', 6: 'g', 8: 'K', 10: 'h', 12: 'S', 14: 'O', 15: 'g' }),
  bar({ 0: 'K', 2: 'h', 4: 'S', 6: 'g', 8: 'K', 10: 'h', 11.4: 'k', 12: 'S', 14: 'h', 15: 'G' }),
];

/** Break: la batteria quasi sparisce, restano pedaliera e un ride lontano. */
export const SPACE = [
  bar({ 2: 'P', 10: 'P' }),
  bar({ 6: 'P', 14: 'R' }),
  bar({ 2: 'P', 10: 'P' }),
  bar({ 6: 'P', 12: 'P' }),
];

export const GROOVES = { dust: DUST, ghost: GHOST, drift: DRIFT, space: SPACE };

/** Hash deterministico: umanizza senza Math.random, così i test sono stabili. */
function drift(seed) {
  let state = (Math.floor(seed * 1000) ^ 0x9e3779b9) >>> 0;
  state = (state ^ (state >>> 15)) >>> 0;
  state = (state * 2246822519) >>> 0;
  state = (state ^ (state >>> 13)) >>> 0;
  state = (state * 3266489917) >>> 0;
  return ((state ^ (state >>> 16)) >>> 0) / 4294967296;
}

/**
 * Colpi di una battuta pronti per l'arrangiatore.
 *
 * Lo swing sposta i colpi morbidi fuori dal battito, l'umanizzazione aggiunge
 * pochi millesimi di passo (deterministici) e ritocca la velocity: il loop non
 * suona come una griglia, ma due esecuzioni danno gli stessi eventi.
 *
 * @param {'dust'|'ghost'|'drift'|'space'} name
 * @param {number} index numero di battuta, ridotto sul ciclo di quattro
 * @param {{swing?:number, humanize?:boolean}} [options]
 * @returns {{step:number, drum:string, velocity:number}[]}
 */
export function boomBapHits(name, index = 0, { swing = BOOM_BAP_SWING, humanize = true } = {}) {
  const bank = GROOVES[name];
  if (!bank) throw new Error(`boom-bap: groove sconosciuto ${name}`);
  const barIndex = Math.floor(Number(index) || 0);
  const pattern = bank[((barIndex % bank.length) + bank.length) % bank.length];
  const hits = [];
  for (const [step, glyph] of pattern) {
    const drum = DRUM_GLYPHS[glyph];
    if (!drum) throw new Error(`boom-bap: glifo sconosciuto ${glyph}`);
    // Lo swing ritarda i colpi morbidi fuori dal battito: gli hi-hat in levare,
    // i fantasmi, il ride. Cassa e rullante restano dove sono, se no il groove
    // perde il riferimento e suona solo in ritardo.
    const swung = SWUNG.has(drum) && step % 4 !== 0 ? step + swing : step;
    const wobble = humanize ? (drift(barIndex * 97 + step * 13 + glyph.charCodeAt(0)) - 0.5) * 0.05 : 0;
    const bend = humanize ? 0.96 + drift(barIndex * 31 + step * 7 + 5) * 0.09 : 1;
    hits.push({
      step: Math.max(0, swung + wobble),
      drum,
      velocity: Number(Math.min(1, Math.max(0.05, (VELOCITY[glyph] ?? 0.5) * bend)).toFixed(3)),
    });
  }
  hits.sort((a, b) => a.step - b.step);
  return hits;
}

/** Nomi dei tamburi usati dai groove, utili ai test e alla mappa dei campioni. */
export const GROOVE_DRUMS = [...new Set(Object.values(DRUM_GLYPHS))];
