// Kit di suoni per zona. La struttura delle musiche di livello resta quella
// ({root, bpm, pat} e le tre griglie melodiche), ma il banco campionato cambia:
// tamburi, pad, basso e melodia prendono il carattere del posto in cui si suona.
//
// I kit non sono file audio: sono parametri per il DSP deterministico di
// `audio-samples.js` (cassa, rullante, charleston, pad) e per i synth del motore
// Tone.js (forma d'onda e filtro di basso e melodia). Cambiare kit costa la
// rigenerazione di otto campioni, una volta per zona, non per livello.

/** Parametri di partenza: il paese della band, kit caldo e neutro. */
const BASE = {
  kick: { start: 120, end: 48, decay: 0.34, click: 0.35 },
  snare: { tone: 185, decay: 0.17, noiseMix: 0.7 },
  ghost: { tone: 210, decay: 0.07, noiseMix: 0.9 },
  hat: { decay: 0.03, cutoff: 6800 },
  openHat: { decay: 0.13, cutoff: 6800 },
  clap: { decay: 0.11 },
  ride: { decay: 0.26, base: 520 },
  pad: { bright: 0.55, duration: 1.7 },
  // Il basso ha due voci: `bass` è il sub, `top` è la parte che si sente
  // davvero sulle casse piccole (la chitarra baritona, il 303, il pluck).
  // `q` è la risonanza del filtro, `env` quante ottave apre l'inviluppo,
  // `drive` quanto satura il bus: a zero il kit suona come prima.
  bass: { wave: 'triangle', cutoff: 320, decay: 0.25, q: 1, env: 2.2, drive: 0 },
  top: { wave: 'sawtooth', cutoff: 1100, decay: 0.18, q: 1.2, env: 1.4, drive: 0 },
  lead: { wave: 'triangle', drive: 0 },
};

const kit = (id, zone, name, mood, overrides) => ({
  id,
  zone,
  name,
  mood,
  kick: { ...BASE.kick, ...(overrides.kick || {}) },
  snare: { ...BASE.snare, ...(overrides.snare || {}) },
  ghost: { ...BASE.ghost, ...(overrides.ghost || {}) },
  hat: { ...BASE.hat, ...(overrides.hat || {}) },
  openHat: { ...BASE.openHat, ...(overrides.openHat || {}) },
  clap: { ...BASE.clap, ...(overrides.clap || {}) },
  ride: { ...BASE.ride, ...(overrides.ride || {}) },
  pad: { ...BASE.pad, ...(overrides.pad || {}) },
  bass: { ...BASE.bass, ...(overrides.bass || {}) },
  top: { ...BASE.top, ...(overrides.top || {}) },
  lead: { ...BASE.lead, ...(overrides.lead || {}) },
});

export const KITS = {
  paese: kit('paese', 'band', 'Paese e palco', 'caldo, di casa: la band che prova nel bar', {}),
  salotto: kit('salotto', 'lodigiani', 'Salotto della magione', 'elegante e brillante, da biblioteca con lampadario', {
    kick: { start: 110, end: 52, decay: 0.3, click: 0.28 },
    snare: { tone: 212, decay: 0.14, noiseMix: 0.55 },
    hat: { decay: 0.045, cutoff: 7600 },
    openHat: { decay: 0.18, cutoff: 7800 },
    pad: { bright: 0.8, duration: 2 },
    bass: { wave: 'sine', cutoff: 260, decay: 0.4 },
    lead: { wave: 'sine' },
  }),
  campanelle: kit('campanelle', 'natale', 'Campanelle e neve', 'cristallino, con charleston da campanello', {
    kick: { start: 132, end: 56, decay: 0.26, click: 0.3 },
    snare: { tone: 242, decay: 0.12, noiseMix: 0.6 },
    hat: { decay: 0.09, cutoff: 9400 },
    openHat: { decay: 0.24, cutoff: 9000 },
    ride: { decay: 0.34, base: 720 },
    pad: { bright: 0.95, duration: 1.4 },
    bass: { wave: 'sine', cutoff: 240, decay: 0.3 },
    lead: { wave: 'triangle' },
  }),
  onirico: kit('onirico', 'sogni', 'Bosco dei sogni', 'ovattato e profondo, senza bordi netti', {
    kick: { start: 92, end: 40, decay: 0.52, click: 0.2 },
    snare: { tone: 162, decay: 0.24, noiseMix: 0.45 },
    ghost: { tone: 180, decay: 0.12, noiseMix: 0.7 },
    hat: { decay: 0.05, cutoff: 5000 },
    openHat: { decay: 0.2, cutoff: 4800 },
    pad: { bright: 0.38, duration: 2.7 },
    bass: { wave: 'sine', cutoff: 200, decay: 0.7 },
    lead: { wave: 'sine' },
  }),
  // Deserto e Dream Saloon: spaghetti western, non pianoforte da saloon. Il
  // carattere viene dalla povertà del banco: tonfo sordo senza click, rullante
  // di legno (più corpo che fruscio), bacchetta sul legno al posto del fantasma,
  // spazzole asciutte, ride scuro, pad lungo e buio per l'aria del deserto,
  // contrabbasso tondo e melodia di fischio.
  saloon: kit('saloon', 'west', 'Deserto e Dream Saloon', 'spaghetti western: legno secco, frusta, fischio e chitarra tremolante', {
    kick: { start: 94, end: 40, decay: 0.3, click: 0.1 },
    snare: { tone: 268, decay: 0.1, noiseMix: 0.38 },
    ghost: { tone: 302, decay: 0.045, noiseMix: 0.62 },
    hat: { decay: 0.02, cutoff: 4800 },
    openHat: { decay: 0.11, cutoff: 5000 },
    clap: { decay: 0.09 },
    ride: { decay: 0.3, base: 372 },
    pad: { bright: 0.3, duration: 2.6 },
    bass: { wave: 'sine', cutoff: 210, decay: 0.46 },
    lead: { wave: 'sine' },
  }),
  ring: kit('ring', 'torneo', 'Torneo e night club', 'grosso e aggressivo, cassa da impatto', {
    kick: { start: 142, end: 36, decay: 0.46, click: 0.5 },
    snare: { tone: 148, decay: 0.22, noiseMix: 0.6 },
    clap: { decay: 0.16 },
    hat: { decay: 0.028, cutoff: 7200 },
    pad: { bright: 0.72, duration: 1.5 },
    bass: { wave: 'square', cutoff: 430, decay: 0.28 },
    lead: { wave: 'square' },
  }),
  noir: kit('noir', 'indagini', 'Indagini e cabaret', 'jazz da ufficio in penombra: spazzole e contrabbasso', {
    kick: { start: 98, end: 50, decay: 0.28, click: 0.22 },
    snare: { tone: 224, decay: 0.1, noiseMix: 0.92 },
    ghost: { tone: 232, decay: 0.06, noiseMix: 1 },
    hat: { decay: 0.04, cutoff: 8200 },
    ride: { decay: 0.42, base: 470 },
    pad: { bright: 0.46, duration: 2.2 },
    bass: { wave: 'sine', cutoff: 250, decay: 0.22 },
    lead: { wave: 'triangle' },
  }),
  digitale: kit('digitale', 'silicio', 'Silicio e 5G', 'freddo e metallico, tutto attacco e niente coda', {
    kick: { start: 154, end: 44, decay: 0.2, click: 0.55 },
    snare: { tone: 326, decay: 0.09, noiseMix: 0.95 },
    ghost: { tone: 340, decay: 0.05, noiseMix: 1 },
    hat: { decay: 0.018, cutoff: 9800 },
    openHat: { decay: 0.09, cutoff: 9600 },
    clap: { decay: 0.07 },
    ride: { decay: 0.2, base: 860 },
    pad: { bright: 0.28, duration: 1.2 },
    bass: { wave: 'square', cutoff: 390, decay: 0.18 },
    lead: { wave: 'square' },
  }),
  agreste: kit('agreste', 'carpaneto', 'Campagna e monastero', 'rurale, cassa di legno e organo di paese', {
    kick: { start: 116, end: 52, decay: 0.36, click: 0.42 },
    snare: { tone: 192, decay: 0.18, noiseMix: 0.82 },
    hat: { decay: 0.03, cutoff: 5400 },
    pad: { bright: 0.44, duration: 2 },
    bass: { wave: 'triangle', cutoff: 280, decay: 0.55 },
    lead: { wave: 'triangle' },
  }),
  epico: kit('epico', 'finale', 'Marte e il Benaco', 'ampio e profondo, coda lunga da ultima corsa', {
    kick: { start: 88, end: 34, decay: 0.58, click: 0.26 },
    snare: { tone: 172, decay: 0.22, noiseMix: 0.65 },
    hat: { decay: 0.065, cutoff: 8800 },
    openHat: { decay: 0.28, cutoff: 8400 },
    ride: { decay: 0.5, base: 600 },
    pad: { bright: 0.88, duration: 2.8 },
    bass: { wave: 'sine', cutoff: 210, decay: 0.8 },
    lead: { wave: 'sawtooth' },
  }),
  // I quattro banchi dei remix del tema del mago. Non sono zone del gioco:
  // vivono qui perché il banco campionato è la metà del carattere di un genere,
  // e un remix suonato con i tamburi della zona non è quel genere.
  reggaeton: kit('reggaeton', 'remix', 'Dembow e rim', 'secco e ballabile: rim in levare, basso corto, niente coda', {
    kick: { start: 138, end: 46, decay: 0.26, click: 0.42 },
    snare: { tone: 296, decay: 0.08, noiseMix: 0.86 },
    ghost: { tone: 322, decay: 0.05, noiseMix: 0.95 },
    hat: { decay: 0.022, cutoff: 9200 },
    openHat: { decay: 0.12, cutoff: 9000 },
    clap: { decay: 0.09 },
    ride: { decay: 0.22, base: 640 },
    pad: { bright: 0.66, duration: 1.2 },
    bass: { wave: 'sine', cutoff: 240, decay: 0.2, q: 2, env: 1.6 },
    top: { wave: 'square', cutoff: 900, decay: 0.12, q: 3, env: 1.2 },
    lead: { wave: 'triangle', drive: 0.1 },
  }),
  metal: kit('metal', 'remix', 'Metallo e doppia cassa', 'chitarra baritona satura, cassa in sedicesimi, coda lunga', {
    kick: { start: 130, end: 34, decay: 0.38, click: 0.66 },
    snare: { tone: 186, decay: 0.26, noiseMix: 0.55 },
    ghost: { tone: 204, decay: 0.06, noiseMix: 0.8 },
    hat: { decay: 0.03, cutoff: 8600 },
    openHat: { decay: 0.2, cutoff: 8200 },
    clap: { decay: 0.12 },
    ride: { decay: 0.46, base: 560 },
    pad: { bright: 0.6, duration: 2.4 },
    bass: { wave: 'sine', cutoff: 190, decay: 0.6, q: 1, env: 1.2 },
    top: { wave: 'sawtooth', cutoff: 2600, decay: 0.16, q: 4, env: 2.6, drive: 0.65 },
    lead: { wave: 'sawtooth', drive: 0.45 },
  }),
  acido: kit('acido', 'remix', 'Acido e 303', 'squelch risonante, cassa dritta, clap sul due e sul quattro', {
    kick: { start: 148, end: 42, decay: 0.3, click: 0.5 },
    snare: { tone: 242, decay: 0.11, noiseMix: 0.9 },
    ghost: { tone: 262, decay: 0.05, noiseMix: 0.95 },
    hat: { decay: 0.016, cutoff: 10200 },
    openHat: { decay: 0.1, cutoff: 9800 },
    clap: { decay: 0.13 },
    ride: { decay: 0.24, base: 780 },
    pad: { bright: 0.5, duration: 1.6 },
    bass: { wave: 'sine', cutoff: 210, decay: 0.35, q: 1, env: 1.2 },
    top: { wave: 'sawtooth', cutoff: 760, decay: 0.14, q: 13, env: 3.4, drive: 0.35 },
    lead: { wave: 'sawtooth', drive: 0.15 },
  }),
  passi: kit('passi', 'remix', 'Due passi e sub', 'cassa secca, rullante in levare, sub lungo e galoppo', {
    kick: { start: 132, end: 40, decay: 0.3, click: 0.48 },
    snare: { tone: 208, decay: 0.13, noiseMix: 0.82 },
    ghost: { tone: 232, decay: 0.06, noiseMix: 0.9 },
    hat: { decay: 0.024, cutoff: 9600 },
    openHat: { decay: 0.14, cutoff: 9000 },
    clap: { decay: 0.08 },
    ride: { decay: 0.3, base: 700 },
    pad: { bright: 0.42, duration: 1.8 },
    bass: { wave: 'sine', cutoff: 180, decay: 0.7, q: 1, env: 1.2 },
    top: { wave: 'square', cutoff: 620, decay: 0.13, q: 6, env: 1.8, drive: 0.25 },
    lead: { wave: 'triangle', drive: 0 },
  }),
  // Il banco di «Rosso Marte»: il thrash vuole un rullante in faccia e niente
  // coda, perché i sedicesimi di chitarra riempiono già tutto lo spettro.
  thrash: kit('thrash', 'remix', 'Thrash e doppia cassa', 'cassa secca, rullante in faccia, chitarra satura e nessuna coda', {
    kick: { start: 142, end: 40, decay: 0.24, click: 0.78 },
    snare: { tone: 196, decay: 0.13, noiseMix: 0.78 },
    ghost: { tone: 216, decay: 0.055, noiseMix: 0.86 },
    hat: { decay: 0.022, cutoff: 9400 },
    openHat: { decay: 0.12, cutoff: 9000 },
    clap: { decay: 0.08 },
    ride: { decay: 0.3, base: 820 },
    pad: { bright: 0.5, duration: 1.4 },
    bass: { wave: 'sine', cutoff: 200, decay: 0.45, q: 1, env: 1.2 },
    top: { wave: 'sawtooth', cutoff: 3100, decay: 0.11, q: 4, env: 2.8, drive: 0.85 },
    lead: { wave: 'sawtooth', drive: 0.55 },
  }),
  // Il banco dell'assalto finale: timpani al posto della cassa secca, rullante
  // con la coda lunga da marcia, pad ampio da coro. Serve a un brano solo, ma il
  // carattere del brano è metà banco.
  battaglia: kit('battaglia', 'remix', 'Timpani e coro', 'profondo e largo: timpani, rullante da marcia, pad da coro', {
    kick: { start: 82, end: 30, decay: 0.7, click: 0.2 },
    snare: { tone: 168, decay: 0.32, noiseMix: 0.7 },
    ghost: { tone: 186, decay: 0.08, noiseMix: 0.8 },
    hat: { decay: 0.05, cutoff: 7600 },
    openHat: { decay: 0.22, cutoff: 7200 },
    clap: { decay: 0.12 },
    ride: { decay: 0.6, base: 640 },
    pad: { bright: 0.92, duration: 3.4 },
    bass: { wave: 'sine', cutoff: 170, decay: 0.9, q: 1, env: 1.2 },
    top: { wave: 'sawtooth', cutoff: 1600, decay: 0.3, q: 2, env: 2, drive: 0.45 },
    lead: { wave: 'sawtooth', drive: 0.35 },
  }),
};

export const DEFAULT_KIT = 'paese';

/** I banchi che non appartengono a una zona: li usano solo i remix dell OST. */
export const REMIX_KITS = ['reggaeton', 'metal', 'acido', 'passi', 'thrash', 'battaglia'];

/** Zona → kit. Le cinque tappe legacy riusano il kit della zona che le somiglia. */
export const ZONE_KITS = {
  band: 'paese',
  lodigiani: 'salotto',
  natale: 'campanelle',
  sogni: 'onirico',
  west: 'saloon',
  torneo: 'ring',
  indagini: 'noir',
  silicio: 'digitale',
  carpaneto: 'agreste',
  finale: 'epico',
  gossolombolo: 'paese',
  pittolo: 'saloon',
  rapanui: 'digitale',
  marte: 'epico',
};

/**
 * Risolve un kit da id, da zona o da oggetto già risolto.
 * Un id sconosciuto non inventa niente: torna il kit di default.
 */
export function kitFor(source) {
  if (source && typeof source === 'object' && source.kick) return source;
  const value = typeof source === 'string' ? source : '';
  if (KITS[value]) return KITS[value];
  const mapped = ZONE_KITS[value];
  if (mapped && KITS[mapped]) return KITS[mapped];
  return KITS[DEFAULT_KIT];
}

/** Elenco dei kit nell'ordine di dichiarazione, utile a test e documentazione. */
export const KIT_LIST = Object.values(KITS);
