// Caratteri dell'interfaccia: dati puri, nessun accesso al DOM.
//
// Ogni voce descrive una famiglia servita da Google Fonts. La richiesta CSS2
// chiede solo i pesi che il gioco disegna davvero: un asse in più è un file in
// più che nessuno legge, e i caratteri pixel arrivano a quattro pesi ciascuno.
// Dove il peso è uno solo la stringa resta vuota, e il browser usa il 400 che
// esiste.
//
// `adjust` è il rapporto fra l'altezza della x e la dimensione del carattere
// che il pannello impone a tutti: è il numero che tiene la stessa dimensione
// apparente passando da un carattere all'altro, perché Press Start 2P pieno
// com'è e Jacquard 24 stretto e gotico non si somigliano per niente a parità di
// pixel. I valori sono una stima ragionata, non una misura fatta in un browser:
// il pannello li legge da qui, quindi si correggono in un punto solo.
//
// La pila di riserva è sempre «Courier New» e monospace: se Google non risponde
// il pannello resta leggibile invece di sparire.

/** Il carattere di serie: quello con cui il gioco nasce. */
export const DEFAULT_FONT_ID = 'pixelify';

/** La pila di riserva, uguale per tutti. */
const FALLBACK = '"Courier New", monospace';

/**
 * Le famiglie selezionabili. `weights` è la parte dopo i due punti nella query
 * CSS2: vuota quando la famiglia ha il solo 400.
 */
export const FONTS = Object.freeze([
  Object.freeze({ id: 'pixelify', label: 'Pixelify Sans', family: 'Pixelify Sans', weights: 'wght@400..700', adjust: 0.52, note: 'Tondo, leggibile anche nei testi lunghi: è il carattere di serie.' }),
  Object.freeze({ id: 'dynapuff', label: 'DynaPuff', family: 'DynaPuff', weights: 'wght@400;500;600;700', adjust: 0.54, note: 'Morbido e arrotondato, più da cartone animato che da cabinato.' }),
  Object.freeze({ id: 'pressstart', label: 'Press Start 2P', family: 'Press Start 2P', weights: '', adjust: 0.60, note: 'Tutto maiuscolo e molto grosso: rende al meglio solo nei titoli.' }),
  Object.freeze({ id: 'silkscreen', label: 'Silkscreen', family: 'Silkscreen', weights: 'wght@400;700', adjust: 0.52, note: 'Il carattere delle versioni precedenti: stretto, da insegna a cristalli liquidi.' }),
  Object.freeze({ id: 'geistpixel', label: 'Geist Pixel', family: 'Geist Pixel', weights: '', adjust: 0.52, note: 'Pixel pulito e neutro, senza grazie: il più vicino a un carattere di sistema.' }),
  Object.freeze({ id: 'coralpixels', label: 'Coral Pixels', family: 'Coral Pixels', weights: '', adjust: 0.52, note: 'Pixel con i bordi smussati, più decorativo che tecnico.' }),
  Object.freeze({ id: 'dotgothic16', label: 'DotGothic16', family: 'DotGothic16', weights: '', adjust: 0.54, note: 'A matrice di punti, con larghi e stretti da terminale giapponese.' }),
  Object.freeze({ id: 'handjet', label: 'Handjet', family: 'Handjet', weights: 'wght@100..900', adjust: 0.52, note: 'Variable: il peso cambia dentro la stessa famiglia, dal sottile al pieno.' }),
  Object.freeze({ id: 'jacquard24', label: 'Jacquard 24', family: 'Jacquard 24', weights: '', adjust: 0.48, note: 'Gotico a pixel: bello nei titoli, faticoso nei testi fitti.' }),
  Object.freeze({ id: 'tiny5', label: 'Tiny5', family: 'Tiny5', weights: '', adjust: 0.52, note: 'Minuscolo e quadrato, da schermo a otto bit.' }),
  Object.freeze({ id: 'jacquardabastarda9', label: 'Jacquarda Bastarda 9', family: 'Jacquarda Bastarda 9', weights: '', adjust: 0.48, note: 'Bastarda gotica a pixel, la più ornamentale del gruppo.' }),
]);

/** L'elenco degli id, nell'ordine in cui il pannello li mostra. */
export const FONT_IDS = Object.freeze(FONTS.map((font) => font.id));

/** Tutte le pile CSS, per chi vuole costruire un'anteprima senza il DOM. */
export function fontStack(font) {
  return `"${font.family}", ${FALLBACK}`;
}

/**
 * Un carattere per id. Un id sconosciuto (salvataggio vecchio, localStorage
 * manomesso) non deve rompere il pannello: torna il carattere di serie.
 */
export function fontById(id) {
  return FONTS.find((font) => font.id === id) || FONTS.find((font) => font.id === DEFAULT_FONT_ID) || FONTS[0];
}

/** La famiglia come la vuole la query: «Press Start 2P» diventa «Press+Start+2P». */
function familyParam(font) {
  return font.family.replace(/ /g, '+');
}

/** L'indirizzo CSS2 di una sola famiglia: è quello che carica il gioco. */
export function fontCssUrl(font) {
  const axis = font.weights ? `:${font.weights}` : '';
  return `https://fonts.googleapis.com/css2?family=${familyParam(font)}${axis}&display=swap`;
}

/**
 * L'indirizzo CSS2 con tutte le famiglie insieme: serve al pannello, dove ogni
 * pulsante si disegna col carattere che propone. Una richiesta sola invece di
 * undici.
 */
export function fontsCssUrl() {
  const families = FONTS.map((font) => `family=${familyParam(font)}${font.weights ? `:${font.weights}` : ''}`);
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}
