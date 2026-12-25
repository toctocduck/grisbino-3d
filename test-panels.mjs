import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';

class MockClassList {
  constructor(element) { this.element = element; }
  values() { return new Set(this.element.className.split(/\s+/).filter(Boolean)); }
  write(values) { this.element.className = [...values].join(' '); }
  add(...names) { const values = this.values(); names.forEach((name) => values.add(name)); this.write(values); }
  remove(...names) { const values = this.values(); names.forEach((name) => values.delete(name)); this.write(values); }
  contains(name) { return this.values().has(name); }
  toggle(name, force) {
    const values = this.values();
    const enabled = force === undefined ? !values.has(name) : Boolean(force);
    if (enabled) values.add(name); else values.delete(name);
    this.write(values);
    return enabled;
  }
}

class MockElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.className = ''; this.children = []; this.attributes = new Map();
    this.style = {}; this.dataset = {}; this.parentNode = null; this.title = '';
    this.innerHTML = ''; this._textContent = ''; this.classList = new MockClassList(this);
  }
  set textContent(value) { this._textContent = String(value); this.children = []; }
  get textContent() { return this._textContent; }
  appendChild(node) { this.children.push(node); node.parentNode = this; this._textContent = ''; return node; }
  replaceChildren(...nodes) { this.children = []; this._textContent = ''; nodes.forEach((node) => this.appendChild(node)); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); if (name === 'class') this.className = String(value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  matches(selector) { return selector.startsWith('.') ? this.classList.contains(selector.slice(1)) : this.tagName.toLowerCase() === selector.toLowerCase(); }
  addEventListener(type, handler) { if (!this.listeners) this.listeners = new Map(); this.listeners.set(type, handler); }
  click() { this.listeners?.get('click')?.(); }
  blur() { this.focus = () => {}; }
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
    for (const child of this.children) {
      if (child.matches(selector)) found.push(child);
      found.push(...child.querySelectorAll(selector));
    }
    return found;
  }
}

const elements = new Map();
globalThis.document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, new MockElement('div'));
    return elements.get(id);
  },
  createElement(tag) { return new MockElement(tag); },
  createElementNS(namespace, tag) { return new MockElement(tag); },
  activeElement: null,
};

const { UI } = await import('./src/ui.js');
const { normalizeProgress } = await import('./src/progression.js');
const { COMMANDS } = await import('./src/commands.js');
const { LEVELS, CHARACTERS } = await import('./src/levels.js');
const { cutsceneFor } = await import('./src/cutscenes.js');
const { versusScript } = await import('./src/versus.js');
const { cinemaScript, cinemaAt } = await import('./src/cinema.js');
const { SPRITES, PANEL_ART } = await import('./src/cutscene-art.js');
const { CREDITS } = await import('./src/credits.js');
const { COLLECTIBLES } = await import('./src/collectibles.js');

const ui = new UI();
const progress = normalizeProgress({
  friends: ['Alex', 'Joe'],
  collectibles: { 'band/plettro': true, 'west/distintivo': true },
});
const read = (path) => readAll(new URL(path, import.meta.url));
const flatText = (node) => [node._textContent, ...node.children.map(flatText)].join(' ');

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

test('il menu espone raccolta, collezionabili e salvataggi', () => {
  const html = read('./index.html');
  for (const id of ['btn-codex', 'btn-collection', 'btn-saves']) assert.ok(html.includes(`id="${id}"`), id);
  for (const id of ['codex', 'collection', 'saves', 'cinema', 'pause-commands']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(html.includes('id="btn-pause-codex"'));
  assert.ok(html.includes('id="btn-save-download"'));
  assert.ok(html.includes('accept=".grisb,text/plain"'));
});

test('la pausa riepiloga tutti i comandi da tastiera', () => {
  ui.touchDevice = false;
  const groups = ui.renderPauseCommands();
  assert.ok(groups.length >= 3);
  const host = document.getElementById('pause-commands');
  assert.equal(host.children.length, groups.length);
  const text = flatText(host);
  for (const command of COMMANDS.desktop) assert.ok(text.includes(command.text), command.text);
  for (const command of COMMANDS.controller) assert.ok(text.includes(command.text), command.text);
  assert.ok(text.includes('WASD'));
  assert.ok(text.includes('Start'));
});

test('la pausa non propone mai i comandi touch, nemmeno su touch', () => {
  ui.touchDevice = true;
  const groups = ui.renderPauseCommands();
  assert.deepEqual(groups.map((group) => group.id), ['desktop', 'controller', 'menu']);
  const host = document.getElementById('pause-commands');
  const text = flatText(host);
  assert.equal(text.includes('Levetta'), false, 'la levetta non è più un comando del sito');
  assert.ok(text.includes('WASD'));
  ui.touchDevice = false;
});

test('la raccolta amici mostra schede, scheda scelta e conteggio', () => {
  const entries = ui.renderCodex(progress);
  assert.equal(entries.length, 30);
  assert.equal(entries.filter((entry) => entry.freed).length, 2);
  const list = document.getElementById('codex-list');
  assert.equal(list.children.length, 30);
  assert.equal(list.children[0].classList.contains('active'), true);
  const lockedCard = list.children.find((card) => card.classList.contains('locked'));
  assert.ok(lockedCard);
  const detail = document.getElementById('codex-detail');
  assert.ok(detail.children.length >= 4);
  assert.equal(document.getElementById('codex-count').textContent, 'Amici liberati: 2/30');
  // Clic su una scheda: cambia la selezione e la scheda di dettaglio.
  const target = list.children[1];
  const before = flatText(detail);
  target.click();
  const after = flatText(document.getElementById('codex-detail'));
  assert.notEqual(before, after);
  assert.equal(document.getElementById('codex-list').children[1].classList.contains('active'), true);
});

test('un amico non liberato mostra ??? al posto di ogni testo, nome compreso', () => {
  ui.codexIndex = 0;
  ui.renderCodex(progress);
  const list = document.getElementById('codex-list');
  const locked = list.children.find((card) => card.classList.contains('locked'));
  assert.ok(locked, 'manca una scheda bloccata');
  assert.equal(locked.children[1].textContent, '???', 'il nome non è coperto');
  assert.equal(locked.children[2].textContent, '???', 'il mondo non è coperto');
  assert.equal(locked.getAttribute('aria-label'), 'Amico non ancora liberato');
  assert.equal(locked.dataset.friendKey, undefined, 'la chiave resta nel DOM');
  assert.equal(locked.children[0].style.background, '#1a1a1a', 'la striscia conserva il colore');
  locked.click();
  const detail = document.getElementById('codex-detail');
  const text = flatText(detail);
  assert.ok(text.includes('???'), 'scheda bloccata senza ???');
  assert.equal(text.includes('Liberato'), false);
  assert.equal(text.includes('Da liberare'), false);
  assert.equal(text.includes('Non ancora liberato'), true);
  // Nessun testo della scheda sopravvive: restano ???, i segni e la riga di stato.
  const stripped = text
    .replace('Non ancora liberato: scheda e sagoma restano al buio.', '')
    .replace('arma:', '');
  assert.match(stripped, /^[?·«»\s]+$/, `testo non coperto: ${stripped}`);
  for (const character of Object.values(CHARACTERS)) {
    assert.equal(text.includes(character.name), false, `nome visibile: ${character.name}`);
  }
  // Tornando su una scheda liberata i testi veri ricompaiono.
  list.children[0].click();
  const freed = flatText(document.getElementById('codex-detail'));
  assert.ok(freed.includes('Alex'));
  assert.ok(!freed.includes('??? · ???'));
});

test('i collezionabili elencano regioni, trovati e mancanti', () => {
  const summary = ui.renderCollection(progress);
  assert.equal(summary.total, COLLECTIBLES.length);
  assert.equal(summary.found, 2);
  const body = document.getElementById('collection-body');
  assert.ok(body.children.length >= 16);
  const text = flatText(body);
  assert.ok(text.includes('Cimeli trovati: 2/60'));
  const rows = [];
  const walk = (node) => { for (const child of node.children) { if (child.classList.contains('relic')) rows.push(child); walk(child); } };
  walk(body);
  assert.equal(rows.length, COLLECTIBLES.length);
  assert.equal(rows.filter((row) => row.classList.contains('found')).length, 2);
});

test('la regia mette in fila racconto e battute in una card sola', () => {
  const def = LEVELS.find((entry) => entry.id === 'band-5');
  const script = cinemaScript(def, { cut: cutsceneFor(def), versus: versusScript(def) });
  assert.ok(script);
  let nexts = 0, skips = 0;
  assert.equal(ui.renderCinema(script, { onNext: () => { nexts++; }, onSkip: () => { skips++; } }), script);
  const name = document.getElementById('cinema-name');
  const text = document.getElementById('cinema-text');
  assert.equal(text.textContent, script.segments[0].text);
  assert.equal(name.textContent, script.segments[0].name);
  assert.ok(ui.cinema.className.includes('shot-aerial'), ui.cinema.className);
  assert.ok(ui.cinema.className.includes('phase-narration'), ui.cinema.className);
  assert.equal(document.getElementById('cinema-dots').children.length, script.segments.length);
  assert.equal(document.getElementById('cinema-next').textContent, 'Avanti');
  // Ogni segmento ha il suo nome, la sua riga e la sua inquadratura.
  for (const segment of script.segments) {
    ui.paintCinema(cinemaAt(script, segment.start + 0.1));
    assert.equal(name.textContent, segment.name, segment.kind);
    assert.equal(text.textContent, segment.text, segment.kind);
    assert.ok(ui.cinema.className.includes(`shot-${segment.shot}`), ui.cinema.className);
    assert.ok(ui.cinema.className.includes(`phase-${segment.kind}`), ui.cinema.className);
  }
  // Il cartello finale prende la classe che accende i nomi ai lati.
  ui.paintCinema(cinemaAt(script, script.seconds - 0.2));
  assert.ok(ui.cinema.className.includes('phase-vs'), ui.cinema.className);
  assert.equal(document.getElementById('cinema-vs-right').textContent, script.bossName);
  document.getElementById('cinema-next').onclick();
  document.getElementById('cinema-skip').onclick();
  assert.equal(nexts, 1);
  assert.equal(skips, 1);
  assert.equal(ui.renderCinema(null, {}), null);
  ui.closeCinema();
  assert.equal(ui.cinema.className, 'cinema hidden');
});

test('la card della regia mostra l’illustrazione del pannello narrato', () => {
  const def = LEVELS.find((entry) => entry.id === 'band-5');
  const script = cinemaScript(def, { cut: cutsceneFor(def), versus: versusScript(def) });
  const art = document.getElementById('cinema-art');
  ui.renderCinema(script, {});
  const [first, second] = script.segments;
  const firstKey = PANEL_ART[def.id][first.index];
  assert.ok(art.innerHTML.includes('<svg'), 'illustrazione mancante');
  assert.ok(art.innerHTML.includes('viewBox="0 0 72 60"'), art.innerHTML.slice(0, 120));
  assert.ok(art.innerHTML.includes(`aria-label="Illustrazione: ${SPRITES[firstKey].label}"`), firstKey);
  assert.equal(art.innerHTML.includes('<path'), false);
  // Due pannelli consecutivi, due simboli diversi: non è un fondale ripetuto.
  ui.paintCinema(cinemaAt(script, second.start + 0.1));
  const secondKey = PANEL_ART[def.id][second.index];
  assert.notEqual(firstKey, secondKey);
  assert.ok(art.innerHTML.includes(`aria-label="Illustrazione: ${SPRITES[secondKey].label}"`), secondKey);
  assert.equal(art.innerHTML.includes(`aria-label="Illustrazione: ${SPRITES[firstKey].label}"`), false);
  // Le battute e il cartello VS non hanno illustrazione: lì si vede la partita.
  const line = script.segments.find((segment) => segment.kind === 'line');
  ui.paintCinema(cinemaAt(script, line.start + 0.1));
  assert.equal(art.innerHTML, '');
  ui.paintCinema(cinemaAt(script, script.seconds - 0.2));
  assert.equal(art.innerHTML, '');
  assert.ok(ui.cinema.className.includes('phase-vs'));
  ui.closeCinema();
});

test('lo stato dei salvataggi distingue esito buono e rifiuto', () => {
  ui.setSaveStatus('Salvataggio scaricato.', 'ok');
  const node = document.getElementById('save-status');
  assert.equal(node.textContent, 'Salvataggio scaricato.');
  assert.ok(node.classList.contains('ok'));
  ui.setSaveStatus('Hash non corrispondente.', 'bad');
  assert.ok(node.classList.contains('bad'));
});

test('i titoli di coda riempiono sezioni, righe, riepilogo e pulsante', () => {
  let back = 0;
  assert.equal(ui.renderCredits(CREDITS, { time: '1:24' }, () => { back++; }), CREDITS);
  assert.equal(document.getElementById('credits-title').textContent, CREDITS.title);
  assert.match(document.getElementById('credits-sub').textContent, /1:24/);
  const body = document.getElementById('credits-body');
  assert.equal(body.children.length, CREDITS.sections.length);
  const text = flatText(body);
  for (const line of CREDITS.sections.flatMap((section) => section.lines)) assert.ok(text.includes(line.slice(0, 40)), line);
  assert.equal(document.getElementById('credits-footer').textContent, CREDITS.footer);
  document.getElementById('btn-credits-menu').onclick();
  assert.equal(back, 1);
  assert.equal(ui.renderCredits(null, {}, () => {}), null);
});

console.log(`\n${passed} test sui pannelli (pausa, raccolta, collezionabili, cutscene) superati`);
