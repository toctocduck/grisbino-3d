// Chi si vede girare nella schermata di caricamento.
//
// Tre famiglie, le stesse che il giocatore incontra: gli amici in gabbia, i
// nemici che li tengono lì, i cimeli nascosti nelle isole. Il modello è quello
// vero del gioco, costruito dalla stessa funzione che lo mette in scena: se un
// amico cambia cappello, cambia anche qui.
//
// La scelta è deterministica per tappa (`showcaseFor`), così un caricamento
// ripetuto mostra sempre lo stesso soggetto, e non serve memoria fra sessioni.
// Un soggetto già sbloccato e uno ancora da trovare valgono uguale: la vetrina
// non è un premio, è una finestra sul gioco.

import { buildCreature, buildBossModel, buildFriendAvatar } from './models.js';
import { buildRelicModel } from './relic-models.js';
import { CHARACTERS, LEVELS } from './levels.js';
import { COLLECTIBLES } from './collectibles.js';

/** Le tre famiglie, nell'ordine in cui si alternano. */
export const SHOWCASE_KINDS = Object.freeze(['friend', 'foe', 'relic']);

/**
 * Altezza dichiarata, in unità di mondo, quando il modello non si può misurare
 * (il misuratore vero è il Box3 di three, che qui manca negli stub dei test).
 * Serve solo a inquadrare: la camera legge la misura reale quando può.
 */
export const SHOWCASE_HEIGHTS = Object.freeze({ friend: 2.2, foe: 1.6, boss: 3.4, relic: 0.62 });

/** Tinta della scena per famiglia: il fondo cambia, il soggetto resta leggibile. */
export const SHOWCASE_MOODS = Object.freeze({
  friend: Object.freeze({ background: 0x141226, accent: 0xffd23a }),
  foe: Object.freeze({ background: 0x1c0e16, accent: 0xff3bd1 }),
  relic: Object.freeze({ background: 0x0e1a18, accent: 0x44ffd6 }),
});

/** Nomi leggibili dei nemici, per non mostrare `coyote` a chi gioca. */
export const FOE_NAMES = Object.freeze({
  guard: 'Guardia',
  principal: 'Preside',
  cultist: 'Settario',
  coyote: 'Coyote',
  bigot: 'Bacchettone',
  drone: 'Drone',
  sindaca: 'Sindaca',
  rapajoe: 'Rapa Joe',
  magnate: 'Magnate',
  croc: 'Coccodrillo',
  magic: 'Stregone',
  mantis: 'Mantide',
  tree: 'Barbalbero',
  detective: 'Detective',
  cat: 'Gatto',
  spider: 'Ragno',
  scooter: 'Moto',
});

/** Le regioni dei cimeli, in parole: la chiave tecnica non arriva a schermo. */
const REGION_NAMES = Object.freeze({
  band: 'la banda',
  silicio: 'il silicio',
  dream: 'il sogno',
  carpaneto: 'Carpaneto',
  archive: 'l’Archivio',
});

function hashText(text) {
  let hash = 2166136261;
  const value = String(text ?? '');
  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  }
  return hash >>> 0;
}

function moodFor(kind) {
  return SHOWCASE_MOODS[kind] || SHOWCASE_MOODS.friend;
}

/** Un amico: quello che nel gioco si libera dalla gabbia. */
export function friendRoster() {
  return Object.values(CHARACTERS).map((character) => ({
    kind: 'friend',
    id: `friend-${character.name}`,
    name: character.name,
    label: character.title,
    caption: 'Amico: nel gioco è chiuso in una gabbia e si libera combattendo.',
    height: SHOWCASE_HEIGHTS.friend,
    accent: moodFor('friend').accent,
    build: () => buildFriendAvatar(character.name, character.color),
  }));
}

/**
 * I nemici, uno per tipo, più i boss di fine zona. Il conteggio nel sottotitolo
 * dice quanto è diffuso: un nemico che compare in venti tappe non è un caso.
 */
export function foeRoster() {
  const kinds = new Map();
  const bosses = new Map();
  for (const level of LEVELS) {
    const kind = level.enemy?.kind;
    if (kind) {
      const seen = kinds.get(kind) || { kind, color: level.enemy.color, count: 0 };
      seen.count += 1;
      kinds.set(kind, seen);
    }
    if (level.bossMap && level.boss?.name) {
      const seen = bosses.get(level.boss.name) || { name: level.boss.name, kind: level.boss.kind, color: level.boss.color };
      bosses.set(level.boss.name, seen);
    }
  }
  const foes = [...kinds.values()].map((foe) => ({
    kind: 'foe',
    id: `foe-${foe.kind}`,
    name: FOE_NAMES[foe.kind] || foe.kind,
    label: FOE_NAMES[foe.kind] || foe.kind,
    caption: `Nemico: lo incontri in ${foe.count} tappe.`,
    height: SHOWCASE_HEIGHTS.foe,
    accent: moodFor('foe').accent,
    build: () => buildCreature(foe.kind, foe.color),
  }));
  const bossList = [...bosses.values()].map((boss) => ({
    kind: 'foe',
    id: `boss-${boss.name}`,
    name: boss.name,
    label: boss.name,
    caption: 'Boss di fine zona: la barra in alto dice quanto gli resta.',
    height: SHOWCASE_HEIGHTS.boss,
    accent: moodFor('foe').accent,
    // Il modello del boss, non la creatura del suo tipo: dalla 0.98.0 ognuno ha
    // la sua scheda d'aspetto (`src/boss-looks.js`) e la vetrina del caricamento
    // deve mostrare la stessa cosa che si combatte.
    build: () => buildBossModel({ kind: boss.kind, name: boss.name, color: boss.color }),
  }));
  return [...foes, ...bossList];
}

/** I cimeli: sessanta oggetti veri, anche quelli mai raccolti. */
export function relicRoster() {
  return COLLECTIBLES.map((item) => ({
    kind: 'relic',
    id: `relic-${item.id}`,
    name: item.name,
    label: item.name,
    caption: `${item.desc} Cimelio di ${REGION_NAMES[item.region] || item.region}.`,
    height: SHOWCASE_HEIGHTS.relic,
    accent: moodFor('relic').accent,
    build: () => buildRelicModel(item),
  }));
}

/** Tutte le vetrine, raggruppate: comodo per i test e per il pannello. */
export function showcaseRoster() {
  const friends = friendRoster();
  const foes = foeRoster();
  const relics = relicRoster();
  return { friends, foes, relics, all: [...friends, ...foes, ...relics] };
}

/**
 * Il soggetto di questa tappa. Deterministico: stesso `def.id`, stesso
 * soggetto. `salt` cambia il pescaggio per chi vuole un'altra vetrina senza
 * cambiare livello (la corsa del giorno lo usa per variare nei tentativi).
 */
export function showcaseFor(def = {}, options = {}) {
  const salt = Number.isFinite(options.salt) ? Math.floor(options.salt) : 0;
  const key = String(def?.id || def?.code || 'livello');
  const roster = showcaseRoster();
  const buckets = [roster.friends, roster.foes, roster.relics];
  const bucket = buckets[hashText(`${key}:famiglia:${salt}`) % buckets.length];
  if (!bucket.length) return roster.all[0] || null;
  const exhibit = bucket[hashText(`${key}:soggetto:${salt}`) % bucket.length];
  return { ...exhibit, mood: moodFor(exhibit.kind) };
}

/** Il soggetto mostrato come una riga di testo: utile nei log e nei test. */
export function showcaseLine(exhibit) {
  if (!exhibit) return '';
  return `${exhibit.label} (${exhibit.kind})`;
}
