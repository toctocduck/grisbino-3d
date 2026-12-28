// I colpi con un campione registrato invece che sintetizzato.
//
// Il WAV non è un file da scaricare: arriva come base64 dentro `src/assets/`,
// lo decodifica il `Sound` una volta sola e resta in una Map. Il volume è del
// campione, non del gioco: si moltiplica per il master a 0,5, quindi un attacco
// a 0,55 suona a 0,27 del fondo scala e non copre la musica.
//
// Ogni voce dichiara la sua licenza e la sua modifica. Un campione senza
// provenienza non entra qui: lo chiede la pagina dei crediti.
import { POVIA_ACUTO_WAV } from './assets/povia-acuto.js';

/** Nessun campione suona a fondo scala: è un'attacco, non una traccia. */
export const SAMPLE_VOLUME_MAX = 0.9;

/**
 * Il banco dei campioni, uno per colpo. `shot` dice a quale colpo appartiene,
 * `credit` è quello che finisce nei titoli di coda.
 */
export const SHOT_SAMPLES = Object.freeze({
  povia: Object.freeze({
    id: 'povia-acuto',
    shot: 'povia',
    owner: 'Povia',
    mime: 'audio/wav',
    rate: 24000,
    channels: 1,
    bits: 16,
    seconds: 0.489,
    volume: 0.55,
    base64: POVIA_ACUTO_WAV,
    credit: Object.freeze({
      title: 'Man Sings "Looo"',
      author: 'maurolupo',
      source: 'Freesound',
      url: 'https://freesound.org/people/maurolupo/sounds/213258/',
      license: 'CC0 1.0',
      edited: 'tagliato a 0,489 secondi, ridotto a mono 24 kHz 16 bit e riprodotto a volume ridotto',
    }),
  }),
});

const fold = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

const BY_OWNER = (() => {
  const index = new Map();
  for (const sample of Object.values(SHOT_SAMPLES)) index.set(fold(sample.owner), sample);
  return index;
})();

/**
 * Il campione di un colpo, per nome del personaggio. Null quando il colpo è
 * sintetizzato, che è il caso normale: solo chi ha una registrazione la cita.
 */
export function shotSampleFor(name) {
  if (!name) return null;
  return BY_OWNER.get(fold(name)) || null;
}

/** Un campione per id, per chi lo ha già in mano. */
export function sampleById(id) {
  return Object.values(SHOT_SAMPLES).find((sample) => sample.id === id) || null;
}

/** Tutti i campioni, nell'ordine del banco: serve al precaricamento. */
export function allShotSamples() {
  return Object.values(SHOT_SAMPLES);
}

/** Quanti byte pesa un campione una volta decodificato il base64. */
export function sampleBytes(sample) {
  const text = String(sample?.base64 || '');
  if (!text) return 0;
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((text.length * 3) / 4) - padding);
}
