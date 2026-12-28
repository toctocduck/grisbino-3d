// Il contatore laterale della serie di fette: pura aritmetica sulla serie
// (finestra, chiusura, azzeramento) e un HUD finto per vedere cosa compare.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import {
  createSliceStreak, sliceStreakCollect, sliceStreakTick, sliceStreakLive,
  sliceStreakShown, sliceStreakReset, sliceStreakLabel,
  STREAK_WINDOW, STREAK_LINGER, STREAK_MIN_SHOWN,
} from './src/slices.js';

const read = (path) => readAll(new URL(path, import.meta.url));

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

/* ---------- HUD finto, lo stesso modello di test-hud.mjs ---------- */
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
    this._textContent = ''; this.classList = new MockClassList(this);
  }
  set textContent(value) { this._textContent = String(value); this.children = []; }
  get textContent() { return this._textContent; }
  appendChild(node) { this.children.push(node); node.parentNode = this; this._textContent = ''; return node; }
  replaceChildren(...nodes) { this.children = []; this._textContent = ''; nodes.forEach((node) => this.appendChild(node)); }
  setAttribute(name, value) {
    const text = String(value);
    this.attributes.set(name, text);
    if (name === 'class') this.className = text;
    if (name === 'id') this.id = text;
  }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  matches(selector) {
    if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }
  addEventListener() {}
  click() {}
  blur() {}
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
};

const hud = document.getElementById('hud');
const stats = new MockElement('div'); stats.className = 'hud-stats';
for (const className of ['hp hud-stat', 'gems hud-stat', 'friends hud-stat']) {
  const node = new MockElement('span'); node.className = className; stats.appendChild(node);
}
hud.appendChild(stats);
const extras = new MockElement('div'); extras.className = 'hud-extras';
for (const className of ['rule hud-extra hidden', 'goal hud-extra hidden', 'timer hud-extra hidden', 'wind hud-extra hidden']) {
  const node = new MockElement('span'); node.className = className; extras.appendChild(node);
}
hud.appendChild(extras);
const powers = new MockElement('div'); powers.className = 'powerups hidden'; hud.appendChild(powers);
const level = new MockElement('div'); level.className = 'lvl'; hud.appendChild(level);

// Il pannello della serie, con i tre pezzi che il markup vero contiene.
const streakEl = document.getElementById('streak');
streakEl.className = 'hidden';
for (const className of ['streak-tag', 'streak-num', 'streak-sub']) {
  const node = new MockElement('span'); node.className = className; streakEl.appendChild(node);
}

const { UI } = await import('./src/ui.js');
const ui = new UI();
const baseState = {
  hp: 3, hpMax: 3, health: 3, healthMax: 3, slices: 0, friends: 0, friendsTotal: 2,
  level: 'Il colpo a palazzo Lodigiani', gemGoal: 0, goalCount: 0,
  timeLeft: undefined, wind: 0, windEnabled: false,
};
const streakNum = () => streakEl.querySelector('.streak-num');

/* ---------- serie: aritmetica ---------- */

test('la serie parte vuota e si accende solo con le fette raccolte', () => {
  const streak = createSliceStreak();
  assert.equal(streak.count, 0);
  assert.equal(sliceStreakLive(streak), false);
  assert.equal(sliceStreakShown(streak), false);
  sliceStreakCollect(streak, 1);
  assert.equal(streak.count, 1);
  assert.equal(sliceStreakLive(streak), true, 'una fetta apre la serie');
  assert.equal(sliceStreakShown(streak), false, 'ma sotto la soglia il pannello resta chiuso');
});

test('le fette raccolte di seguito si sommano e rinfrescano la finestra', () => {
  const streak = createSliceStreak();
  for (let i = 0; i < 5; i++) {
    sliceStreakCollect(streak, 1);
    sliceStreakTick(streak, STREAK_WINDOW * 0.5);
  }
  assert.equal(streak.count, 5);
  assert.ok(streak.timer > STREAK_WINDOW * 0.4, 'ogni fetta riporta la finestra quasi al massimo');
  assert.equal(sliceStreakLive(streak), true);
  assert.equal(sliceStreakShown(streak), true);
  sliceStreakCollect(streak, 5);
  assert.equal(streak.count, 10, 'una gemma da cinque conta cinque');
  assert.equal(streak.best, 10);
});

test('passata la finestra la serie si chiude, resta un attimo e poi si azzera', () => {
  const streak = createSliceStreak();
  sliceStreakCollect(streak, 4);
  sliceStreakTick(streak, STREAK_WINDOW - 0.1);
  assert.equal(sliceStreakLive(streak), true, 'dentro la finestra la serie è ancora viva');
  sliceStreakTick(streak, 0.2);
  assert.equal(sliceStreakLive(streak), false, 'scaduta la finestra la serie è chiusa');
  assert.equal(streak.count, 4, 'il totale resta a schermo durante la coda');
  assert.equal(sliceStreakShown(streak), true);
  sliceStreakTick(streak, STREAK_LINGER - 0.1);
  assert.equal(streak.count, 4, 'la coda non è ancora finita');
  sliceStreakTick(streak, 0.2);
  assert.equal(streak.count, 0, 'finita la coda il contatore si azzera');
  assert.equal(streak.linger, 0);
  assert.equal(sliceStreakShown(streak), false);
  assert.equal(streak.best, 4, 'il record della serie resta in memoria');
});

test('dopo l’azzeramento la serie riparte da capo, non somma due giri', () => {
  const streak = createSliceStreak();
  sliceStreakCollect(streak, 6);
  sliceStreakTick(streak, STREAK_WINDOW);
  sliceStreakTick(streak, STREAK_LINGER);
  assert.equal(streak.count, 0);
  sliceStreakCollect(streak, 2);
  assert.equal(streak.count, 2, 'il secondo giro conta solo le sue fette');
});

test('una fetta raccolta durante la coda chiude il giro vecchio e apre il nuovo', () => {
  const streak = createSliceStreak();
  sliceStreakCollect(streak, 9);
  sliceStreakTick(streak, STREAK_WINDOW + 0.01);
  assert.equal(sliceStreakLive(streak), false);
  assert.equal(streak.count, 9);
  sliceStreakCollect(streak, 1);
  assert.equal(streak.count, 1, 'il numero non prosegue la serie chiusa');
  assert.equal(sliceStreakLive(streak), true);
});

test('la finestra non va in negativo e i valori storti non rompono il conto', () => {
  const streak = createSliceStreak();
  sliceStreakCollect(streak, 3);
  sliceStreakTick(streak, 99);
  assert.equal(streak.timer, 0);
  sliceStreakTick(streak, -5);
  assert.equal(streak.count, 3, 'un dt negativo non consuma la coda');
  sliceStreakCollect(streak, -4);
  assert.equal(streak.count, 3, 'una raccolta negativa non toglie niente');
  sliceStreakCollect(streak, NaN);
  assert.equal(streak.count, 3);
  assert.equal(sliceStreakTick(null, 1), null, 'senza stato non succede niente');
  assert.equal(sliceStreakCollect(null, 1), null);
});

test('il reset azzera la serie ma tiene il record, e l’etichetta dice il numero', () => {
  const streak = createSliceStreak();
  sliceStreakCollect(streak, 7);
  sliceStreakReset(streak);
  assert.equal(streak.count, 0);
  assert.equal(sliceStreakLive(streak), false);
  assert.equal(streak.best, 7);
  assert.equal(sliceStreakLabel({ count: 7 }), 'Fette di fila: 7');
  assert.equal(sliceStreakLabel({ count: 0 }), 'Fette di fila: 0');
  assert.equal(sliceStreakLabel(undefined), 'Fette di fila: 0');
  assert.ok(STREAK_MIN_SHOWN >= 2, 'una fetta sola non merita un pannello');
  assert.ok(STREAK_WINDOW > 0 && STREAK_WINDOW < 10, 'la finestra si misura in secondi di gioco');
});

/* ---------- HUD: cosa compare a schermo ---------- */

test('il pannello resta chiuso finché la serie è corta', () => {
  ui.setStreak({ count: 0, live: false });
  assert.equal(streakEl.classList.contains('hidden'), true);
  ui.setStreak({ count: STREAK_MIN_SHOWN - 1, live: true });
  assert.equal(streakEl.classList.contains('hidden'), true, 'sotto la soglia non compare');
  ui.setStreak({ count: STREAK_MIN_SHOWN, live: true });
  assert.equal(streakEl.classList.contains('hidden'), false);
  assert.equal(streakNum().textContent, String(STREAK_MIN_SHOWN));
  assert.equal(streakEl.classList.contains('cooling'), false);
  assert.equal(streakEl.getAttribute('aria-label'), `Fette di fila: ${STREAK_MIN_SHOWN}`);
});

test('il numero cresce e il pannello si spegne quando la serie si chiude', () => {
  const streak = createSliceStreak();
  for (let i = 0; i < 4; i++) {
    sliceStreakCollect(streak, 1);
    sliceStreakTick(streak, 1);
    ui.setStreak({ count: streak.count, live: sliceStreakLive(streak) });
  }
  assert.equal(streakNum().textContent, '4');
  assert.ok(streakEl.classList.contains('bump'), 'il numero si anima a ogni fetta');
  sliceStreakTick(streak, STREAK_WINDOW);
  ui.setStreak({ count: streak.count, live: sliceStreakLive(streak) });
  assert.equal(streakNum().textContent, '4', 'la coda mostra ancora il totale');
  assert.equal(streakEl.classList.contains('cooling'), true, 'ma spento, come serie chiusa');
  sliceStreakTick(streak, STREAK_LINGER);
  ui.setStreak({ count: streak.count, live: sliceStreakLive(streak) });
  assert.equal(streakEl.classList.contains('hidden'), true, 'e poi sparisce');
});

test('setHud porta la serie nel pannello senza doppioni nel resto dell’HUD', () => {
  ui.setHud({ ...baseState, streak: { count: 6, live: true } });
  assert.equal(streakEl.classList.contains('hidden'), false);
  assert.equal(streakNum().textContent, '6');
  ui.setHud({ ...baseState });
  assert.equal(streakEl.classList.contains('hidden'), true, 'senza serie il pannello si chiude');
  // Il contatore delle fette in mano resta uno solo: il pannello è un altro numero.
  assert.equal(hud.querySelector('.gems').querySelector('.hud-number').textContent, '0');
});

/* ---------- sorgenti: il gioco passa davvero da qui ---------- */

test('raccogliere, scorrere il tempo e cambiare livello usano queste funzioni', () => {
  const main = read('./src/main.js'), slices = read('./src/slices.js');
  const html = read('./index.html'), css = read('./src/style.css');
  assert.ok(main.includes('streak: createSliceStreak(),'));
  assert.ok(main.includes('sliceStreakCollect(g.streak, gem.value);'), 'la raccolta entra nella serie');
  assert.ok(main.includes('sliceStreakTick(g.streak, dt);'), 'la finestra scorre nel ciclo di gioco');
  assert.ok(main.includes('sliceStreakReset(g.streak);'), 'cambiare livello azzera la serie');
  assert.ok(main.includes('streak: { count: g.streak.count, live: sliceStreakLive(g.streak) }'));
  assert.ok(slices.includes('export const STREAK_WINDOW'));
  assert.ok(slices.includes('export const STREAK_LINGER'));
  assert.ok(slices.includes('export function sliceStreakCollect'));
  assert.ok(html.includes('id="streak"'), 'il pannello esiste nel markup');
  assert.ok(html.includes('class="streak-num"'));
  // Dentro l'HUD: in menu e in pausa il pannello sparisce insieme al resto.
  const hudOpen = html.indexOf('id="hud"'), hudClose = html.indexOf('id="toast"');
  assert.ok(html.indexOf('id="streak"') > hudOpen && html.indexOf('id="streak"') < hudClose, 'il pannello sta nell’HUD');
  assert.ok(css.includes('position: fixed; right: max(12px, 2.2vw); top: 46%'), 'il pannello sta di lato, non al centro');
  assert.ok(css.includes('#streak .streak-num'));
  assert.ok(css.includes('@keyframes streak-bump'));
  assert.ok(css.includes('#streak.cooling'));
  // Il numero resta giallo con ogni carattere del pannello: il contorno è di
  // ombre, non di text-stroke, che si dipinge sopra il riempimento e con i
  // caratteri magri lo copriva tutto (numero nero).
  const numStart = css.indexOf('#streak .streak-num {\n');
  const num = css.slice(numStart, css.indexOf('\n}', numStart));
  assert.ok(num.includes('color: #ffd23a'), 'il numero ha perso il giallo');
  assert.ok(num.includes('-webkit-text-fill-color: #ffd23a'), 'il riempimento non è dichiarato a prova di carattere');
  assert.equal(/-webkit-text-stroke\s*:/.test(num), false, 'la traccia centrata torna a mangiarsi il riempimento');
  assert.ok(num.includes('0 2px 0 var(--ink)'), 'manca il contorno a ombre');
  assert.equal(css.includes('-webkit-text-stroke-width'), false, 'la larghezza della traccia è rimasta da qualche parte');
  // La serie non deve contare i lanci: spendere una fetta non è raccoglierla.
  assert.equal(/sliceStreakCollect\([^)]*spendSlice/.test(main), false);
});

console.log(`\n${passed} test sul contatore delle fette di fila superati.`);
