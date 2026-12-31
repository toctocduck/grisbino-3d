// Versi dei personaggi alla raccolta delle fette: un timbro per specie, un
// registro per genere, una piccola differenza per persona.
//
// Questo modulo è puro: descrive il verso (forma, altezza, formanti, durata,
// onomatopea) e non tocca WebAudio. `audio.js` interpreta la descrizione con i
// suoi oscillatori, così i test possono controllare i dati senza un browser.

/**
 * Specie riconosciute. `kind` sceglie la sintesi, `pitch` è l'altezza base in
 * hertz, `text` l'onomatopea che il personaggio direbbe.
 */
export const SPECIES = {
  cat: { kind: 'cat', pitch: 520, text: 'mau', muted: 'm', duration: 0.34 },
  duck: { kind: 'duck', pitch: 330, text: 'qua', muted: 'q', duration: 0.3 },
  rabbit: { kind: 'rabbit', pitch: 760, text: 'fii', muted: 'f', duration: 0.22 },
  crow: { kind: 'crow', pitch: 250, text: 'cra', muted: 'c', duration: 0.36 },
  woodpecker: { kind: 'woodpecker', pitch: 880, text: 'tic', muted: 't', duration: 0.2 },
  canary: { kind: 'canary', pitch: 1850, text: 'squit', muted: 's', duration: 0.26 },
  snail: { kind: 'snail', pitch: 175, text: 'slurp', muted: 's', duration: 0.42 },
  turnip: { kind: 'turnip', pitch: 140, text: 'blub', muted: 'b', duration: 0.3 },
  tree: { kind: 'tree', pitch: 95, text: 'grr', muted: 'g', duration: 0.44 },
  bush: { kind: 'bush', pitch: 300, text: 'shh', muted: 's', duration: 0.36 },
  android: { kind: 'android', pitch: 1240, text: 'bip', muted: 'b', duration: 0.2 },
  truck: { kind: 'truck', pitch: 430, text: 'bip bip', muted: 'b', duration: 0.34 },
  human: { kind: 'human', pitch: 112, text: 'aaam', muted: 'm', duration: 0.34 },
};

/**
 * Chi è chi: specie e genere. Il genere conta solo per gli umani, dove sposta
 * l'altezza di un'ottava; per le altre specie resta come informazione.
 */
export const CHARACTER_VOICES = {
  Grisbino: { species: 'cat', gender: 'm' },
  Alex: { species: 'human', gender: 'm' },
  Joe: { species: 'duck', gender: 'm' },
  Tom: { species: 'human', gender: 'm' },
  Ciriaco: { species: 'snail', gender: 'm' },
  Luca: { species: 'crow', gender: 'm' },
  'Frate Ivan': { species: 'human', gender: 'm' },
  Brisé: { species: 'cat', gender: 'm' },
  Didino: { species: 'turnip', gender: 'm' },
  ChatGippitì: { species: 'android', gender: 'n' },
  Paolone: { species: 'cat', gender: 'm' },
  Giorgio: { species: 'human', gender: 'm' },
  Gian: { species: 'rabbit', gender: 'm' },
  'Marie Antoine': { species: 'human', gender: 'm' },
  Balthazar: { species: 'human', gender: 'f' },
  Susina: { species: 'canary', gender: 'f' },
  Jacopo: { species: 'tree', gender: 'm' },
  Alexa: { species: 'bush', gender: 'f' },
  Matteo: { species: 'truck', gender: 'm' },
  Sbobburza: { species: 'human', gender: 'f' },
  Arlecchino: { species: 'human', gender: 'm' },
  Sandrone: { species: 'human', gender: 'm' },
  Stefano: { species: 'human', gender: 'm' },
  Elena: { species: 'human', gender: 'f' },
  Bepi: { species: 'human', gender: 'm' },
  Pierre: { species: 'human', gender: 'm' },
  'Padre Picchio': { species: 'woodpecker', gender: 'm' },
  Eustachio: { species: 'human', gender: 'm' },
  Rosa: { species: 'human', gender: 'f' },
  Lucinda: { species: 'human', gender: 'f' },
  Povia: { species: 'human', gender: 'm' },
  // Gioppino parla di pancia, da burattino di legno: uomo, registro basso.
  Gioppino: { species: 'human', gender: 'm' },
};

/** Rapporto di altezza fra voce femminile e maschile nella stessa specie. */
export const GENDER_SHIFT = { m: 1, f: 1.78, n: 1 };

/** Formanti della vocale "a" seguita da nasale, per uomini e donne. */
const FORMANTS = { m: [520, 1180], f: [760, 1520], n: [620, 1350] };

/** Hash stabile del nome: dà a ogni persona una piccola differenza di timbro. */
export function voiceSeed(name = '') {
  let hash = 2166136261;
  for (const char of String(name)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Variazione di altezza per persona, entro più o meno il cinque per cento. */
function personPitch(name) {
  const spread = (voiceSeed(name) % 10000) / 10000 - 0.5;
  return 1 + spread * 0.1;
}

/**
 * Profilo completo del verso di un personaggio.
 * @param {string} name nome del personaggio, per esempio 'Brisé'
 * @param {{species?:string, gender?:'m'|'f'|'n'}} [fallback] usato per nomi sconosciuti
 */
export function voiceFor(name, fallback = { species: 'human', gender: 'm' }) {
  const safeFallback = fallback && SPECIES[fallback.species] ? fallback : { species: 'human', gender: 'm' };
  const entry = CHARACTER_VOICES[name] || safeFallback;
  const species = SPECIES[entry.species] || SPECIES.human;
  const gender = entry.gender === 'f' ? 'f' : entry.gender === 'n' ? 'n' : 'm';
  const shift = gender === 'f' ? GENDER_SHIFT.f : 1;
  // Un decimo di hertz di risoluzione: due persone non finiscono sulla stessa nota.
  const pitch = Math.round((species.kind === 'human' ? species.pitch * shift : species.pitch) * personPitch(name) * 10) / 10;
  const formants = FORMANTS[gender];
  return {
    name: String(name),
    species: entry.species in SPECIES ? entry.species : 'human',
    kind: species.kind,
    gender,
    text: species.text,
    pitch,
    formants: [...formants],
    duration: species.duration,
    muted: species.muted,
  };
}

/** Il verso cambia con la specie: elenco usato dai test e dalla documentazione. */
export const VOICE_KINDS = [...new Set(Object.values(SPECIES).map((entry) => entry.kind))];
