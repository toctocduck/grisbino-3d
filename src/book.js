// Il libro dentro il gioco: capitoli, blocchi di sblocco e impaginazione.
//
// Questo modulo è puro: nessun DOM, nessun audio, nessun salvataggio scritto.
// Riceve il progresso della partita e dice quali capitoli sono leggibili, in
// quale zona si sbloccano e chi li cita. La resa a video sta in book-viewer.js,
// l'impaginazione misura il testo con un callback, così qui si può provare la
// divisione in pagine con una funzione di comodo.

import { LEVEL_BLOCKS } from './levels.js';
import { BOOK_CHAPTERS, BOOK_EPILOGUES, BOOK_INTRODUCTIONS, BOOK_SOURCE } from './book-data.js';

export { BOOK_CHAPTERS, BOOK_EPILOGUES, BOOK_INTRODUCTIONS, BOOK_SOURCE };

const ROMAN_VALUES = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

/** Valore di un numero romano scritto in maiuscolo. */
export function romanToNumber(roman) {
  const text = String(roman || '').toUpperCase();
  let total = 0;
  for (let index = 0; index < text.length; index++) {
    const value = ROMAN_VALUES[text[index]];
    if (!value) return 0;
    const next = ROMAN_VALUES[text[index + 1]] || 0;
    total += value < next ? -value : value;
  }
  return total;
}

/** Le zone del gioco, nell'ordine in cui si giocano. */
export const BOOK_ZONES = LEVEL_BLOCKS.map((block, index) => ({
  index,
  id: block.id,
  name: block.name,
  levels: block.levels.map((level) => ({
    id: level.id,
    name: level.name,
    chapter: level.chapter,
    chapterNumber: romanToNumber(level.chapter),
  })),
}));

export const BOOK_CHAPTER_COUNT = BOOK_CHAPTERS.length;
export const BOOK_EPILOGUE_COUNT = BOOK_EPILOGUES.length;

/**
 * I capitoli si aprono in ordine di lettura, un blocco per zona: la prima zona
 * porta i primi capitoli, l'ultima gli ultimi. Le citazioni delle tappe sono
 * tematiche (la zona dei sogni cita capitoli sparsi in tutto il libro), quindi
 * non possono decidere l'ordine di lettura: restano un'informazione.
 */
export const BOOK_ZONE_RANGES = BOOK_ZONES.map((zone, index) => {
  const from = Math.round((index * BOOK_CHAPTER_COUNT) / BOOK_ZONES.length) + 1;
  const to = Math.round(((index + 1) * BOOK_CHAPTER_COUNT) / BOOK_ZONES.length);
  return { zoneIndex: index, zoneId: zone.id, zoneName: zone.name, from, to, count: to - from + 1 };
});

/** Zona che sblocca un capitolo (1-based). */
export function zoneForChapter(number) {
  const index = Math.max(1, Math.min(BOOK_CHAPTER_COUNT, Math.floor(Number(number) || 1)));
  return BOOK_ZONE_RANGES.find((range) => index >= range.from && index <= range.to) || BOOK_ZONE_RANGES[0];
}

/** La zona dell'ultimo blocco: gli epiloghi arrivano con lei. */
export const BOOK_FINAL_ZONE = BOOK_ZONE_RANGES[BOOK_ZONE_RANGES.length - 1];

/** Quali tappe citano un capitolo: serve solo a mostrarlo nella scheda. */
const CITATIONS = new Map();
for (const zone of BOOK_ZONES) {
  for (const level of zone.levels) {
    if (!level.chapterNumber) continue;
    const list = CITATIONS.get(level.chapterNumber) || [];
    list.push({ levelId: level.id, levelName: level.name, zoneId: zone.id, zoneName: zone.name });
    CITATIONS.set(level.chapterNumber, list);
  }
}

export function citationsForChapter(number) {
  return CITATIONS.get(Math.floor(Number(number) || 0)) || [];
}

/** Una zona è al 100% quando tutte le sue cinque tappe risultano finite. */
export function zoneComplete(progress, zoneId) {
  const zone = BOOK_ZONES.find((entry) => entry.id === zoneId);
  if (!zone) return false;
  return zone.levels.every((level) => progress?.best?.[level.id]?.done === true);
}

/** Quante tappe della zona sono finite, per il lucchetto e per i conti. */
export function zoneProgress(progress, zoneId) {
  const zone = BOOK_ZONES.find((entry) => entry.id === zoneId);
  if (!zone) return { done: 0, total: 0, complete: false };
  const done = zone.levels.filter((level) => progress?.best?.[level.id]?.done === true).length;
  return { done, total: zone.levels.length, complete: done === zone.levels.length };
}

/**
 * Elenco completo del libro: capitoli e poi epiloghi, ognuno con la zona che
 * lo apre e lo stato di sblocco calcolato sul progresso passato.
 */
export function bookEntries(progress) {
  const zones = new Map();
  const state = (zoneId) => {
    if (!zones.has(zoneId)) zones.set(zoneId, zoneProgress(progress, zoneId));
    return zones.get(zoneId);
  };
  const chapters = BOOK_CHAPTERS.map((chapter, index) => {
    const number = index + 1;
    const range = zoneForChapter(number);
    const status = state(range.zoneId);
    return {
      kind: 'chapter',
      number,
      numeral: chapter.numeral,
      title: chapter.title,
      paragraphs: chapter.paragraphs,
      zoneId: range.zoneId,
      zoneName: range.zoneName,
      zoneIndex: range.zoneIndex,
      unlocked: status.complete,
      unlockHint: `Si sblocca completando «${range.zoneName}» (${status.done}/${status.total} tappe).`,
      citations: citationsForChapter(number),
    };
  });
  const finale = state(BOOK_FINAL_ZONE.zoneId);
  const epilogues = BOOK_EPILOGUES.map((epilogue, index) => ({
    kind: 'epilogue',
    number: index + 1,
    numeral: epilogue.numeral,
    title: epilogue.title,
    paragraphs: epilogue.paragraphs,
    zoneId: BOOK_FINAL_ZONE.zoneId,
    zoneName: BOOK_FINAL_ZONE.zoneName,
    zoneIndex: BOOK_FINAL_ZONE.zoneIndex,
    unlocked: finale.complete,
    unlockHint: `Si sblocca completando «${BOOK_FINAL_ZONE.zoneName}» (${finale.done}/${finale.total} tappe).`,
    citations: [],
  }));
  return [...chapters, ...epilogues];
}

/** Riepilogo per l'intestazione del lettore e per i test. */
export function librarySummary(progress) {
  const entries = bookEntries(progress);
  const unlocked = entries.filter((entry) => entry.unlocked);
  return {
    total: entries.length,
    chapters: BOOK_CHAPTER_COUNT,
    epilogues: BOOK_EPILOGUE_COUNT,
    unlocked: unlocked.length,
    unlockedChapters: unlocked.filter((entry) => entry.kind === 'chapter').length,
    entries,
    zones: BOOK_ZONE_RANGES.map((range) => {
      const status = zoneProgress(progress, range.zoneId);
      return { ...range, ...status };
    }),
  };
}

/**
 * Progresso con tutte le tappe chiuse: serve alla pagina da telefono, dove il
 * gioco non parte e quindi non c'è niente da sbloccare. Il libro si legge
 * tutto, epiloghi compresi, invece di mostrare solo lucchetti.
 */
export function readableProgress() {
  const best = {};
  for (const zone of BOOK_ZONES) {
    for (const level of zone.levels) best[level.id] = { ...(best[level.id] || {}), done: true };
  }
  return { best };
}

/** Il capitolo che si sta leggendo, cercato per numero o per indice. */
export function bookEntry(entries, index) {
  return entries[Math.max(0, Math.min(entries.length - 1, Math.floor(Number(index) || 0)))] || null;
}

/** Indice del primo capitolo sbloccato: è lì che si apre il libro. */
export function firstUnlockedIndex(entries) {
  const index = entries.findIndex((entry) => entry.unlocked);
  return index < 0 ? 0 : index;
}

/**
 * Divide i paragrafi in pagine usando una funzione che dice se un testo entra.
 * `fits(paragrafi)` riceve l'elenco dei paragrafi della pagina candidata: la
 * usa il lettore con una misura vera, i test con un tetto di caratteri.
 * Il testo non si perde mai: se nemmeno una parola entra, la pagina la prende
 * lo stesso, meglio un rigo che esce dal bordo che una pagina muta.
 */
export function packIntoPages(paragraphs, fits) {
  const pages = [];
  let page = [];
  const close = () => { if (page.length) pages.push(page); page = []; };
  for (const paragraph of paragraphs) {
    const text = String(paragraph ?? '').trim();
    if (!text) continue;
    let rest = text;
    while (rest.length) {
      if (fits([...page, rest])) { page.push(rest); rest = ''; break; }
      const chunk = longestFittingPrefix(rest, (piece) => fits([...page, piece]));
      if (!chunk) {
        if (!page.length) { page.push(rest); rest = ''; break; }
        close();
        continue;
      }
      page.push(chunk);
      close();
      rest = rest.slice(chunk.length).trimStart();
    }
  }
  close();
  return pages;
}

/** Il pezzo più lungo di testo, tagliato sulle parole, che la pagina accetta. */
export function longestFittingPrefix(text, fits) {
  const words = String(text).split(' ');
  let low = 0;
  let high = words.length - 1;
  let best = '';
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const candidate = words.slice(0, middle + 1).join(' ');
    if (fits(candidate)) { best = candidate; low = middle + 1; } else high = middle - 1;
  }
  return best;
}

/** Lunghezza in caratteri del libro, utile ai test e alla scheda. */
export function bookCharacterCount() {
  const chapters = BOOK_CHAPTERS.reduce((total, chapter) => total + chapter.paragraphs.join(' ').length, 0);
  const epilogues = BOOK_EPILOGUES.reduce((total, entry) => total + entry.paragraphs.join(' ').length, 0);
  return chapters + epilogues;
}
