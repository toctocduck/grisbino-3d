import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
const { versusScript, versusAt } = await import('./src/versus.js');
const { CREDITS } = await import('./src/credits.js');
const { COLLECTIBLES } = await import('./src/collectibles.js');

const ui = new UI();
const progress = normalizeProgress({
  friends: ['Alex', 'Joe'],
  collectibles: { 'band/plettro': true, 'west/distintivo': true },
});
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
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
  for (const id of ['codex', 'collection', 'saves', 'cutscene', 'pause-commands']) assert.ok(html.includes(`id="${id}"`), id);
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

test('su touch la pausa mostra i comandi touch al posto della tastiera', () => {
  ui.touchDevice = true;
  const groups = ui.renderPauseCommands();
  assert.equal(groups[0].id, 'touch');
  const host = document.getElementById('pause-commands');
  const text = flatText(host);
  assert.ok(text.includes('Levetta'));
  assert.equal(text.includes('WASD'), false);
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

test('la cutscene avanza pannello per pannello e chiude con il callback', () => {
  const cut = cutsceneFor(LEVELS[0]);
  let done = 0;
  ui.renderCutscene(cut, null, () => { done++; });
  assert.equal(document.getElementById('cutscene-text').textContent, cut.panels[0].text);
  assert.match(document.getElementById('cutscene-art').innerHTML, /^<svg /);
  assert.equal(document.getElementById('cutscene-dots').children.length, cut.panels.length);
  assert.equal(document.getElementById('cutscene-next').textContent, 'Avanti');
  const next = document.getElementById('cutscene-next');
  for (let i = 1; i < cut.panels.length; i++) {
    next.onclick();
    assert.equal(document.getElementById('cutscene-text').textContent, cut.panels[i].text);
  }
  assert.equal(document.getElementById('cutscene-next').textContent, 'Gioca');
  assert.equal(done, 0);
  next.onclick();
  assert.equal(done, 1);
  document.getElementById('cutscene-skip').onclick();
  assert.equal(done, 2);
});

test('lo stato dei salvataggi distingue esito buono e rifiuto', () => {
  ui.setSaveStatus('Salvataggio scaricato.', 'ok');
  const node = document.getElementById('save-status');
  assert.equal(node.textContent, 'Salvataggio scaricato.');
  assert.ok(node.classList.contains('ok'));
  ui.setSaveStatus('Hash non corrispondente.', 'bad');
  assert.ok(node.classList.contains('bad'));
});

test('il versus riempie nomi, battute e pulsante di salto', () => {
  const script = versusScript(LEVELS.find((level) => level.id === 'band-5'));
  assert.ok(script);
  let skipped = 0;
  assert.equal(ui.renderVersus(script, () => { skipped++; }), script);
  assert.equal(document.getElementById('versus-title').textContent, `${script.name} · ${script.bossName}`);
  assert.equal(document.getElementById('versus-hero').textContent, 'Grisbino');
  assert.equal(document.getElementById('versus-boss').textContent, script.bossName);
  assert.equal(document.getElementById('versus-line').textContent, '');
  for (const beat of script.beats) {
    const frame = versusAt(script, script.beats.slice(0, script.beats.indexOf(beat)).reduce((sum, entry) => sum + entry.seconds, 0) + 0.1);
    ui.paintVersus(frame);
    assert.equal(document.getElementById('versus-who').textContent, beat.name);
    assert.equal(document.getElementById('versus-line').textContent, beat.text);
    assert.ok(ui.versus.className.includes(`shot-${beat.shot}`), ui.versus.className);
  }
  ui.paintVersus(versusAt(script, script.seconds - 0.2));
  assert.equal(document.getElementById('versus-who').textContent, 'VS');
  assert.match(document.getElementById('versus-line').textContent, /Grisbino contro/);
  // La stessa battuta non viene riscritta a ogni fotogramma.
  const before = document.getElementById('versus-line').textContent;
  ui.paintVersus(versusAt(script, script.seconds - 0.1));
  assert.equal(document.getElementById('versus-line').textContent, before);
  document.getElementById('versus-skip').onclick();
  assert.equal(skipped, 1);
  assert.equal(ui.renderVersus(null, () => {}), null);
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
