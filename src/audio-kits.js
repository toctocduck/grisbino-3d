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
  bass: { wave: 'triangle', cutoff: 320, decay: 0.25 },
  lead: { wave: 'triangle' },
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
};

export const DEFAULT_KIT = 'paese';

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
