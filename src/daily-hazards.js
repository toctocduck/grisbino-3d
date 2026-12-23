/**
 * Ostacoli della corsa del giorno.
 *
 * La pista generata dalla data non deve essere una passeggiata: ogni giorno ne
 * pesca almeno uno fra vento contrario, ghiaccio scivoloso, muro di fiamme sul
 * bordo e isole che cadono. Il caso peggiore è «troppa sbobbapizza»: vento e/o
 * ghiaccio insieme allo shader psichedelico della conferma di fine livello.
 *
 * Tutto qui dentro è puro e ripetibile: stesso codice della corsa e stesso
 * tentativo danno sempre gli stessi ostacoli, quindi due giocatori dello stesso
 * giorno corrono la stessa pista con le stesse difficoltà. Il seme è separato da
 * quello della geometria, così accendere un ostacolo non cambia il percorso.
 *
 * Il modulo non tocca three.js né il mondo: produce solo numeri e bandiere che
 * finiscono in `def.rules` e nella definizione del livello.
 */

import { mulberry32 } from './util.js';

/** Gli ostacoli che si possono pescare. */
export const HAZARD_IDS = Object.freeze(['vento', 'ghiaccio', 'fiamme', 'crollo']);

/** Nome leggibile di ogni ostacolo, al singolare. */
export const HAZARD_NAMES = Object.freeze({
  vento: 'vento contrario',
  ghiaccio: 'ghiaccio scivoloso',
  fiamme: 'muro di fiamme sul bordo',
  crollo: 'isole che cadono',
});

/** Intensità del vento: frazione della corsa piena che la raffica contrasta. */
export const WIND_RANGE = Object.freeze({ min: 1.4, max: 2 });
/** Ciclo del muro di fiamme, in secondi: acceso tre, spento due. */
export const FIRE_CYCLE = Object.freeze({ on: 3, off: 2 });
/** Intensità dello shader psichedelico quando arriva «troppa sbobbapizza». */
export const PSYCHE_RANGE = Object.freeze({ min: 0.4, max: 0.62 });
/** Quanti ostacoli pesca una corsa: almeno uno, mai tutti e quattro. */
export const HAZARD_COUNT = Object.freeze({ min: 1, max: 3 });

const round2 = (value) => Math.round(value * 100) / 100;

/** Seme degli ostacoli: separato da quello della geometria. */
export function hazardSeed(code, attempt = 0) {
  const text = `${code}:${attempt}:ostacoli`;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return ((hash >>> 0) % 1000000) + 1;
}

/** Etichetta in lingua: «vento contrario, ghiaccio scivoloso e troppa sbobbapizza». */
export function hazardLabel(ids = [], psyche = 0) {
  const names = ids.filter((id) => HAZARD_NAMES[id]).map((id) => HAZARD_NAMES[id]);
  if (psyche > 0) names.push('troppa sbobbapizza');
  if (!names.length) return '';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/**
 * Le regole che il mondo e il giocatore leggono: `rules.wind` per la spinta,
 * `rules.ice` per il ghiaccio, `rules.fireWall` per il ciclo di fiamme e
 * `rules.crumblingPlatforms` per le isole che cedono.
 */
export function hazardRules(hazards) {
  const rules = {};
  if (hazards?.wind > 0) {
    rules.wind = hazards.wind;
    // `windContrary` dice al validatore che questa raffica va contro il senso
    // della pista, quindi che i salti vanno misurati a velocità ridotta. Il
    // vento laterale delle tappe della storia non porta questa bandiera.
    rules.windContrary = true;
  }
  if (hazards?.ice === true) rules.ice = true;
  if (hazards?.fire === true) rules.fireWall = { on: hazards.on, off: hazards.off };
  if (hazards?.crumble === true) rules.crumblingPlatforms = true;
  return rules;
}

/**
 * Pesca gli ostacoli del giorno. Ordine dei sorteggi fisso, così la stessa
 * coppia (codice, tentativo) dà sempre lo stesso risultato.
 *
 * Regola della combo: «troppa sbobbapizza» non arriva mai da sola, perché è
 * vento e/o ghiaccio più lo shader; se lo shader esce quando in pista non c'è
 * né vento né ghiaccio, uno dei due viene aggiunto.
 */
export function pickHazards(code, attempt = 0) {
  const rng = mulberry32(hazardSeed(code, attempt) + 7);
  const pool = [...HAZARD_IDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const roll = rng();
  const wanted = roll < 0.45 ? 1 : roll < 0.85 ? 2 : 3;
  const count = Math.max(HAZARD_COUNT.min, Math.min(HAZARD_COUNT.max, wanted));
  const ids = pool.slice(0, count);
  const wind = round2(WIND_RANGE.min + rng() * (WIND_RANGE.max - WIND_RANGE.min));
  const psycheRoll = rng();
  let psyche = 0;
  if (ids.includes('vento') || ids.includes('ghiaccio')) {
    if (psycheRoll < 0.4) psyche = round2(PSYCHE_RANGE.min + rng() * (PSYCHE_RANGE.max - PSYCHE_RANGE.min));
  } else if (psycheRoll < 0.25) {
    // Combo peggiore: lo shader si porta dietro vento o ghiaccio.
    ids.push(rng() < 0.5 ? 'vento' : 'ghiaccio');
    psyche = round2(PSYCHE_RANGE.min + rng() * (PSYCHE_RANGE.max - PSYCHE_RANGE.min));
  }
  const hazards = {
    code: String(code ?? ''),
    attempt,
    ids,
    wind: ids.includes('vento') ? wind : 0,
    ice: ids.includes('ghiaccio'),
    fire: ids.includes('fiamme'),
    crumble: ids.includes('crollo'),
    on: FIRE_CYCLE.on,
    off: FIRE_CYCLE.off,
    psyche,
    label: '',
    rules: {},
  };
  hazards.label = hazardLabel(hazards.ids, hazards.psyche);
  hazards.rules = hazardRules(hazards);
  return hazards;
}
