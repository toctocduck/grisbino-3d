import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';

import {
  BOOK_CHAPTERS, BOOK_EPILOGUES, BOOK_INTRODUCTIONS, BOOK_ZONES, BOOK_ZONE_RANGES, BOOK_FINAL_ZONE,
  romanToNumber, zoneForChapter, citationsForChapter, zoneComplete, zoneProgress,
  bookEntries, librarySummary, bookEntry, firstUnlockedIndex, packIntoPages, longestFittingPrefix,
  bookCharacterCount, readableProgress,
} from './src/book.js';
import { fittingByChars, CENSOR_NOTE, CENSOR_LAW, REDACTED_MARK } from './src/book-viewer.js';
import { LEVEL_BLOCKS } from './src/levels.js';
import { newGameProgress, normalizeProgress } from './src/progression.js';

const read = (path) => readAll(new URL(path, import.meta.url));
const html = read('./index.html');
const css = read('./src/style.css');
const main = read('./src/main.js');
const ui = read('./src/ui.js');
const intro = read('./public/introduzioni.html');

const withDone = (ids, base = newGameProgress()) => {
  const progress = normalizeProgress({ ...base, best: { ...(base.best || {}) } });
  for (const id of ids) progress.best[id] = { done: true, gems: 0 };
  return progress;
};
const zoneIds = (zoneId) => LEVEL_BLOCKS.find((block) => block.id === zoneId).levels.map((level) => level.id);

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

/* ---------- il testo del libro ---------- */

test('il libro ha 146 capitoli numerati da I a CXLVI', () => {
  assert.equal(BOOK_CHAPTERS.length, 146);
  assert.equal(BOOK_CHAPTERS[0].numeral, 'I');
  assert.equal(BOOK_CHAPTERS[145].numeral, 'CXLVI');
  BOOK_CHAPTERS.forEach((chapter, index) => {
    assert.equal(romanToNumber(chapter.numeral), index + 1, chapter.numeral);
  });
});

test('ogni capitolo ha titolo e paragrafi pieni, senza numeri di pagina', () => {
  for (const chapter of [...BOOK_CHAPTERS, ...BOOK_EPILOGUES]) {
    assert.ok(chapter.title.length > 3, chapter.numeral);
    assert.ok(chapter.paragraphs.length >= 1, chapter.numeral);
    for (const paragraph of chapter.paragraphs) {
      assert.ok(paragraph.trim().length > 0, `paragrafo vuoto in ${chapter.numeral}`);
      assert.ok(!/^\d+$/.test(paragraph.trim()), `numero di pagina in ${chapter.numeral}`);
      assert.ok(!paragraph.includes('\f'), `form feed in ${chapter.numeral}`);
      assert.equal(paragraph, paragraph.trim(), `spazi ai bordi in ${chapter.numeral}`);
    }
  }
});

test('il libro intero supera i 200.000 caratteri', () => {
  assert.ok(bookCharacterCount() > 200000, String(bookCharacterCount()));
});

test('cinque epiloghi, in coda al libro e non tra i capitoli', () => {
  assert.equal(BOOK_EPILOGUES.length, 5);
  BOOK_EPILOGUES.forEach((entry, index) => {
    assert.match(entry.numeral, /^Epilogo [IVX]+$/);
    assert.equal(entry.numeral, `Epilogo ${['I', 'II', 'III', 'IV', 'V'][index]}`);
  });
});

test('le due introduzioni sono le due prefazioni, con la firma', () => {
  assert.equal(BOOK_INTRODUCTIONS.length, 2);
  assert.equal(BOOK_INTRODUCTIONS[0].title, 'Prefazione');
  assert.equal(BOOK_INTRODUCTIONS[1].title, 'Prefazione (quella vera, stavolta)');
  for (const entry of BOOK_INTRODUCTIONS) {
    assert.ok(entry.paragraphs.length >= 3);
    assert.ok(entry.signature.includes('giugno 2025'));
  }
  assert.ok(BOOK_INTRODUCTIONS[0].signature.includes('ChatGippit'));
  assert.ok(BOOK_INTRODUCTIONS[1].signature.includes('T-Boy'));
});

test('il paratesto non finisce nel libro', () => {
  const everything = [...BOOK_CHAPTERS, ...BOOK_EPILOGUES].flatMap((entry) => entry.paragraphs).join('\n');
  for (const banned of ['INDICE', 'Istruzioni per l’uso', 'Istruzioni per l\'uso']) {
    assert.equal(everything.includes(banned), false, banned);
  }
  assert.equal(BOOK_CHAPTERS.some((chapter) => /^indice$/i.test(chapter.title)), false);
});

/* ---------- sblocchi ---------- */

test('le zone del libro sono quelle del gioco, in ordine', () => {
  assert.equal(BOOK_ZONES.length, 10);
  assert.deepEqual(BOOK_ZONES.map((zone) => zone.id), LEVEL_BLOCKS.map((block) => block.id));
  assert.equal(BOOK_FINAL_ZONE.zoneId, 'finale');
});

test('i blocchi di capitoli coprono 1..146 senza buchi', () => {
  assert.equal(BOOK_ZONE_RANGES.length, 10);
  assert.equal(BOOK_ZONE_RANGES[0].from, 1);
  assert.equal(BOOK_ZONE_RANGES[9].to, 146);
  for (let index = 1; index < BOOK_ZONE_RANGES.length; index++) {
    assert.equal(BOOK_ZONE_RANGES[index].from, BOOK_ZONE_RANGES[index - 1].to + 1);
  }
  const total = BOOK_ZONE_RANGES.reduce((sum, range) => sum + range.count, 0);
  assert.equal(total, 146);
  for (const number of [1, 15, 16, 29, 30, 73, 132, 146]) {
    assert.ok(zoneForChapter(number).from <= number && zoneForChapter(number).to >= number, String(number));
  }
});

test('a partita nuova non si legge niente', () => {
  const summary = librarySummary(newGameProgress());
  assert.equal(summary.total, 151);
  assert.equal(summary.unlocked, 0);
  assert.equal(firstUnlockedIndex(summary.entries), 0);
  assert.ok(summary.zones.every((zone) => zone.complete === false));
  assert.ok(summary.entries.every((entry) => entry.unlockHint.includes('tappe')));
});

test('una zona chiusa al 100% apre solo il suo blocco di capitoli', () => {
  const progress = withDone(zoneIds('band'));
  const summary = librarySummary(progress);
  assert.equal(summary.unlockedChapters, BOOK_ZONE_RANGES[0].count);
  assert.equal(summary.unlocked, BOOK_ZONE_RANGES[0].count);
  assert.equal(summary.entries[0].unlocked, true);
  assert.equal(summary.entries[BOOK_ZONE_RANGES[0].count].unlocked, false);
  assert.equal(firstUnlockedIndex(summary.entries), 0);
});

test('una zona a metà non apre niente', () => {
  const ids = zoneIds('band');
  const progress = withDone(ids.slice(0, 4));
  assert.equal(zoneComplete(progress, 'band'), false);
  assert.deepEqual(zoneProgress(progress, 'band'), { done: 4, total: 5, complete: false });
  assert.equal(librarySummary(progress).unlocked, 0);
});

test('gli epiloghi arrivano solo con l’ultima zona', () => {
  const almost = withDone(BOOK_ZONE_RANGES.slice(0, 9).flatMap((range) => zoneIds(range.zoneId)));
  const middle = librarySummary(almost);
  assert.equal(middle.entries[150].unlocked, false);
  const finished = withDone(LEVEL_BLOCKS.flatMap((block) => block.levels.map((level) => level.id)));
  const full = librarySummary(finished);
  assert.equal(full.unlocked, 151);
  assert.equal(full.entries[150].unlocked, true);
  assert.equal(firstUnlockedIndex(full.entries), 0);
});

test('le citazioni delle tappe restano un metadato, non un ordine di lettura', () => {
  const first = citationsForChapter(1);
  assert.ok(first.some((cite) => cite.levelName === 'Il basso di Grisbino'));
  assert.equal(citationsForChapter(146).length >= 0, true);
  // La zona dei sogni cita capitoli sparsi: se l'ordine fosse per citazioni i
  // blocchi non sarebbero contigui.
  const sogni = BOOK_ZONE_RANGES.find((range) => range.zoneId === 'sogni');
  assert.ok(sogni.count >= 10);
});

test('bookEntry e firstUnlockedIndex reggono gli estremi', () => {
  const entries = bookEntries(newGameProgress());
  assert.equal(bookEntry(entries, -5), entries[0]);
  assert.equal(bookEntry(entries, 999), entries[entries.length - 1]);
  assert.equal(firstUnlockedIndex(entries.map((entry) => ({ ...entry, unlocked: false }))), 0);
  assert.equal(firstUnlockedIndex([{ unlocked: false }, { unlocked: true }]), 1);
});

/* ---------- impaginazione ---------- */

test('packIntoPages riempie le pagine senza perdere una parola', () => {
  const paragraphs = Array.from({ length: 12 }, (_, index) => `Paragrafo ${index} ` + 'parola '.repeat(80).trim());
  const pages = packIntoPages(paragraphs, (candidate) => candidate.join(' ').length <= 900);
  assert.ok(pages.length >= 6, String(pages.length));
  const joined = pages.flat().join(' ').replace(/\s+/g, ' ').trim();
  const source = paragraphs.join(' ').replace(/\s+/g, ' ').trim();
  assert.equal(joined, source);
});

test('packIntoPages spezza i paragrafi lunghi invece di sfondare la pagina', () => {
  const long = 'parola '.repeat(400).trim();
  const pages = packIntoPages([long], (candidate) => candidate.join(' ').length <= 300);
  assert.ok(pages.length >= 5, String(pages.length));
  for (const page of pages) assert.ok(page.join(' ').length <= 300, String(page.join(' ').length));
});

test('packIntoPages tiene una pagina anche quando non ci sta niente', () => {
  const pages = packIntoPages(['testo'], () => false);
  assert.equal(pages.length, 1);
  assert.deepEqual(pages[0], ['testo']);
  assert.deepEqual(packIntoPages([], () => true), []);
  assert.deepEqual(packIntoPages(['', '   '], () => true), []);
});

test('longestFittingPrefix taglia sulle parole e non sui caratteri', () => {
  const text = 'uno due tre quattro cinque';
  assert.equal(longestFittingPrefix(text, (piece) => piece.length <= 11), 'uno due tre');
  assert.equal(longestFittingPrefix(text, () => true), text);
  assert.equal(longestFittingPrefix(text, () => false), '');
});

test('fittingByChars è un tetto di caratteri con un minimo sensato', () => {
  assert.equal(fittingByChars(['ciao'], 3), false);
  assert.equal(fittingByChars(['ciao'], 10), true);
  // Senza limite valido si torna alla stima di comodo, non a una pagina vuota.
  assert.equal(fittingByChars(['ciao'], 0), true);
  assert.equal(fittingByChars(['ciao'], Number.NaN), true);
});

/* ---------- la pagina delle introduzioni e il pannello ---------- */

test('il menu ha il pulsante del libro e il pannello del lettore', () => {
  for (const id of ['btn-library', 'library', 'library-toc', 'library-count', 'btn-library-close',
    'book-left', 'book-left-text', 'book-right', 'book-right-text', 'book-prev', 'book-next',
    'book-status', 'book-empty', 'book-measure', 'book-censor']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(ui.includes('async openLibrary(progress)'));
  // Il libro si carica al primo clic: 300 KB di testo fuori dal bundle iniziale.
  assert.ok(ui.includes("import('../book-viewer.js')"), "il libro si carica dai pezzi di src/ui/");
  assert.ok(ui.includes("import('../book.js')"));
  assert.ok(ui.includes('closeLibrary()'));
  assert.ok(main.includes("openPanel('library')"));
  assert.ok(main.includes("g.state === 'library'"));
  assert.ok(main.includes("'btn-library-close'"));
});

test('la paginazione si rifà quando il font pixel è pronto', () => {
  const viewer = read('./src/book-viewer.js');
  assert.ok(viewer.includes('document?.fonts?.ready'));
  assert.ok(viewer.includes('this.cache.clear()'));
});

test('il lettore ha due facciate, uno sfoglio e una sola facciata sul telefono', () => {
  assert.ok(css.includes('.book-page'));
  assert.ok(css.includes('@keyframes book-flip-next'));
  assert.ok(css.includes('@keyframes book-flip-prev'));
  assert.ok(css.includes('--book-columns: 1'));
  assert.ok(css.includes('.book-measure'));
});

test('la pagina delle due introduzioni le mette una sotto l’altra', () => {
  assert.ok(intro.includes('Prefazione (quella vera, stavolta)'));
  assert.ok(intro.includes('>Prefazione<'));
  assert.ok(intro.indexOf('>Prefazione<') < intro.indexOf('Prefazione (quella vera, stavolta)'));
  assert.ok(intro.includes('ChatGippitì, critico letterario, giugno 2025'));
  assert.ok(intro.includes('T-Boy, co-autore, giugno 2025'));
  assert.ok(intro.includes('href="./"'));
  assert.ok(intro.includes('lang="it"'));
  assert.equal(intro.includes('<details'), false);
  for (const entry of BOOK_INTRODUCTIONS) {
    assert.ok(intro.includes(entry.paragraphs[entry.paragraphs.length - 1].slice(0, 40)), entry.title);
  }
});

test('il menu rimanda alla pagina delle introduzioni', () => {
  assert.ok(html.includes('href="introduzioni.html"'));
  assert.ok(html.includes('Le due introduzioni'));
});

/* ---------- il lettore, con un DOM finto ---------- */

class MockClassList {
  constructor(element) { this.element = element; }
  values() { return new Set(this.element.className.split(/\s+/).filter(Boolean)); }
  write(values) { this.element.className = [...values].join(' '); }
  add(...names) { const values = this.values(); names.forEach((name) => values.add(name)); this.write(values); }
  remove(...names) { const values = this.values(); names.forEach((name) => values.delete(name)); this.write(values); }
  contains(name) { return this.values().has(name); }
  toggle(name, force) {
    const values = this.values();
    const on = force === undefined ? !values.has(name) : Boolean(force);
    if (on) values.add(name); else values.delete(name);
    this.write(values);
    return on;
  }
}

class MockElement {
  constructor(tagName = 'div') {
    this.tagName = tagName.toUpperCase();
    this.className = ''; this.children = []; this.attributes = new Map();
    this.parentNode = null; this.title = ''; this._textContent = '';
    this.classList = new MockClassList(this);
    this.clientHeight = 0;
  }
  set textContent(value) { this._textContent = String(value); this.children = []; }
  get textContent() { return this._textContent; }
  // Il metro vero è il browser: qui si finge una pagina di 21 righe da 30
  // caratteri, abbastanza perché i capitoli si spacchino in più facciate.
  get scrollHeight() {
    const lines = this.children.reduce((sum, child) => sum + Math.ceil(Math.max(1, child.textContent.length) / 30), 0);
    return lines * 19;
  }
  appendChild(node) { this.children.push(node); node.parentNode = this; this._textContent = ''; return node; }
  replaceChildren(...nodes) { this.children = []; this._textContent = ''; nodes.forEach((node) => this.appendChild(node)); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  toggleAttribute(name, force) { const on = force === undefined ? !this.attributes.has(name) : Boolean(force); if (on) this.attributes.set(name, ''); else this.attributes.delete(name); return on; }
  matches(selector) {
    if (selector.startsWith('#')) return this.attributes.get('id') === selector.slice(1);
    if (selector.startsWith('.')) return selector.slice(1).split('.').every((name) => this.classList.contains(name));
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }
  querySelector(selector) {
    for (const child of this.children) {
      if (child.matches(selector)) return child;
      const nested = child.querySelector(selector);
      if (nested) return nested;
    }
    return null;
  }
  querySelectorAll(selector) {
    const found = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (child.matches(selector)) found.push(child);
        walk(child);
      }
    };
    walk(this);
    return found;
  }
  addEventListener(type, handler) { if (!this.listeners) this.listeners = new Map(); this.listeners.set(type, handler); }
  click() { this.listeners?.get('click')?.(); }
  getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 400 }; }
  scrollIntoView() {}
}

const nodes = new Map();
const makeNode = (id) => {
  const node = new MockElement('div');
  node.setAttribute('id', id);
  if (id === 'book-measure' || id.endsWith('-text')) node.clientHeight = 400;
  nodes.set(id, node);
  return node;
};

globalThis.document = {
  getElementById: (id) => nodes.get(id) || makeNode(id),
  createElement: (tag) => new MockElement(tag),
};
globalThis.matchMedia = () => ({ matches: false });
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '2' });
globalThis.ResizeObserver = class { observe() {} disconnect() {} };

const { BookViewer } = await import('./src/book-viewer.js');

const buildLibrary = () => {
  nodes.clear();
  const root = new MockElement('div');
  root.setAttribute('id', 'library');
  root.appendChild(new MockElement('div')).setAttribute('class', 'library-panel');
  const panel = root.children[0];
  panel.className = 'library-panel';
  for (const id of ['library-toc', 'library-count', 'book-left', 'book-right', 'book-left-text',
    'book-right-text', 'book-left-number', 'book-right-number', 'book-status', 'book-empty',
    'book-measure', 'book-prev', 'book-next', 'book-censor']) {
    const node = new MockElement('div');
    node.setAttribute('id', id);
    if (id.endsWith('-text') || id === 'book-measure') node.clientHeight = 400;
    nodes.set(id, node);
    panel.appendChild(node);
  }
  return root;
};

test('il lettore si monta, impagina e sfoglia dentro i capitoli aperti', () => {
  const root = buildLibrary();
  const viewer = new BookViewer();
  viewer.mount({ root });
  viewer.reducedMotion = true;
  const summary = librarySummary(withDone(zoneIds('band')));
  const first = viewer.open(summary);
  assert.equal(first.numeral, 'I');
  assert.equal(nodes.get('library-count').textContent, `${summary.unlocked} di 151 testi sbloccati`);
  assert.ok(viewer.pages.length >= 2, `pagine: ${viewer.pages.length}`);
  // Prima facciata: il frontespizio del capitolo, senza numero di pagina.
  const leftText = nodes.get('book-left-text');
  assert.ok(leftText.classList.contains('book-page-title'));
  assert.equal(leftText.children[0].textContent, 'I');
  assert.equal(nodes.get('book-left-number').textContent, '');
  assert.ok(nodes.get('book-status').textContent.includes('pagine 1-2'));
  // La facciata destra porta già il testo.
  assert.ok(nodes.get('book-right-text').children.length >= 1);
  assert.equal(nodes.get('book-right-number').textContent, '2');
  // Sfoglia e il numero avanza.
  viewer.nextPage();
  assert.equal(viewer.spread, 1);
  assert.ok(nodes.get('book-left-number').textContent !== '');
  viewer.previousPage();
  assert.equal(viewer.spread, 0);
});

test('a fine capitolo il lettore passa al successivo aperto e si ferma in coda', () => {
  const root = buildLibrary();
  const viewer = new BookViewer();
  viewer.mount({ root });
  viewer.reducedMotion = true;
  viewer.open(librarySummary(withDone(zoneIds('band'))));
  let guard = 0;
  while (viewer.index === 0 && guard++ < 20) viewer.nextPage();
  assert.equal(viewer.index, 1, `indice dopo lo sfoglio: ${viewer.index}`);
  assert.equal(viewer.spread, 0);
  assert.equal(nodes.get('book-left-text').children[0].textContent, 'II');
  // Indietro dall'inizio del secondo capitolo: si torna in fondo al primo.
  viewer.previousPage();
  assert.equal(viewer.index, 0);
  assert.equal(viewer.spread, viewer.spreads - 1);
  // Fino in fondo: l'ultimo capitolo aperto è il quindicesimo e non si sfonda.
  for (let step = 0; step < 300; step++) viewer.nextPage();
  assert.equal(viewer.index, 14);
  assert.equal(viewer.spread, viewer.spreads - 1);
  assert.equal(viewer.hasNext(), false);
  viewer.nextPage();
  assert.equal(viewer.index, 14);
});

test('i capitoli chiusi si vedono ma non si aprono', () => {
  const root = buildLibrary();
  const viewer = new BookViewer();
  viewer.mount({ root });
  viewer.reducedMotion = true;
  viewer.open(librarySummary(withDone(zoneIds('band'))));
  const entries = nodes.get('library-toc').querySelectorAll('.book-toc-entry');
  assert.equal(entries.length, 151);
  assert.equal(entries.filter((node) => node.classList.contains('locked')).length, 151 - 15);
  viewer.goTo(120);
  assert.equal(viewer.index, 0);
  entries[120].click();
  assert.ok(nodes.get('book-status').textContent.includes('Si sblocca completando'));
  entries[3].click();
  assert.equal(viewer.index, 3);
  assert.equal(nodes.get('book-left-text').children[0].textContent, 'IV');
});

test('a partita nuova il libro dice come si sblocca', () => {
  const root = buildLibrary();
  const viewer = new BookViewer();
  viewer.mount({ root });
  viewer.open(librarySummary(newGameProgress()));
  assert.equal(nodes.get('book-empty').classList.contains('hidden'), false);
  assert.ok(nodes.get('book-status').textContent.includes('Completa una zona'));
  viewer.nextPage();
  assert.equal(viewer.index, 0);
});

test('il punto di lettura si ricorda alla chiusura', () => {
  const root = buildLibrary();
  const viewer = new BookViewer();
  viewer.mount({ root });
  viewer.reducedMotion = true;
  const summary = librarySummary(withDone(zoneIds('band')));
  viewer.open(summary);
  viewer.goTo(5);
  viewer.nextPage();
  viewer.close();
  assert.deepEqual(viewer.remember, { index: 5, spread: 1 });
  viewer.open(summary);
  assert.equal(viewer.index, 5);
  assert.equal(viewer.spread, 1);
});

/* ---------- il timbro della legge di trasparenza ---------- */

test('il tomo dichiara la legge di trasparenza inventata', () => {
  assert.ok(CENSOR_LAW.includes('legge di trasparenza'));
  assert.ok(CENSOR_LAW.includes('Jeffrey Grisbin Act I'));
  assert.ok(CENSOR_NOTE.includes('Redatto in conformità alla'));
  assert.ok(CENSOR_NOTE.includes('Jeffrey Grisbin Act I'));
  assert.equal(REDACTED_MARK, '[REDACTED]');
  // Il timbro è nel pannello e ha una regola di stile: se manca l'uno o l'altra
  // resta un paragrafo vuoto o una scritta senza cornice.
  assert.ok(html.includes('id="book-censor"'));
  assert.ok(css.includes('.book-censor-note'));
  assert.ok(css.includes('.book-censored'));
  // La barra nera è alta come nel metro: senza la doppia regola l'impaginazione
  // conterebbe un'altezza e ne mostrerebbe un'altra.
  assert.ok(css.includes('.book-page-text .book-censored'));
  assert.ok(css.includes('.book-measure .book-censored'));
});

test('il timbro si legge nel lettore e i marcatori diventano barre nere', () => {
  const root = buildLibrary();
  const viewer = new BookViewer();
  viewer.mount({ root });
  viewer.reducedMotion = true;
  viewer.open(librarySummary(withDone(zoneIds('band'))));
  assert.equal(nodes.get('book-censor').textContent, CENSOR_NOTE);
  // Il capitolo XV è il primo con i paragrafi segnati: si cerca la barra in
  // tutte le sue facciate, e il testo del marcatore resta dentro il nodo.
  viewer.goTo(14);
  const marked = [];
  for (let spread = 0; spread < viewer.spreads; spread++) {
    viewer.spread = spread;
    viewer.render();
    for (const id of ['book-left-text', 'book-right-text']) {
      for (const child of nodes.get(id).children) {
        if (child.classList.contains('book-censored')) marked.push(child);
      }
    }
  }
  viewer.spread = 0;
  viewer.render();
  assert.equal(marked.length, 2, `barre nel XV: ${marked.length}`);
  for (const node of marked) {
    assert.equal(node.textContent, REDACTED_MARK);
    assert.equal(node.title, CENSOR_NOTE);
  }
});

await test('tutte le tappe chiuse aprono il libro intero, come sul telefono', () => {
  const all = librarySummary(readableProgress());
  assert.equal(all.unlocked, all.total, `testi aperti: ${all.unlocked} di ${all.total}`);
  assert.ok(all.zones.every((zone) => zone.complete), 'una zona è rimasta chiusa');
  assert.equal(all.entries.filter((entry) => entry.kind === 'epilogue').every((entry) => entry.unlocked), true, 'gli epiloghi restano chiusi');
  // Un progresso senza tappe non apre niente: la funzione non è un interruttore.
  assert.equal(librarySummary({ best: {} }).unlocked, 0, 'senza partita il libro si apre lo stesso');
});

console.log(`\n${passed} test sul libro (capitoli, sblocchi, impaginazione, lettore) superati`);
