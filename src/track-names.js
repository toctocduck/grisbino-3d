// I titoli dei brani scritti, in un posto solo.
//
// Servono al catalogo dell'OST e ai titoli di coda: due elenchi che devono
// dire la stessa cosa. Se il titolo cambia qui, cambia in entrambi, e il test
// dei crediti confronta le due liste invece di fidarsi della memoria.

/** Il brano di apertura, quello delle lezioni e delle tappe che lo usano. */
export const OPENING_TUNE = 'Jingle Balls';

/** I tre brani scritti, per sigla del file MIDI. */
export const TRACK_TITLES = {
  gto: "Grisbino's Theme/Olson",
  gt: "Grisbino's Theme",
  ma: "Marie Antoine's Theme",
};

/** Il titolo di una sigla, o la sigla stessa se non è un brano scritto. */
export function trackTitle(slug = '') {
  return TRACK_TITLES[slug] || String(slug);
}

/** Tutti i titoli in fila: comodo per i test e per chi li deve elencare. */
export function trackTitles() {
  return Object.values(TRACK_TITLES);
}
