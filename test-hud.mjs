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
  addEventListener(type, handler) {
    if (!this.listeners) this.listeners = new Map();
    this.listeners.set(type, handler);
  }
  click() { this.listeners?.get('click')?.(); }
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

const { UI } = await import('./src/ui.js');
const ui = new UI();
const baseState = {
  hp: 3, hpMax: 3, health: 3, healthMax: 3, slices: 0, friends: 0, friendsTotal: 2,
  level: 'Il colpo a palazzo Lodigiani', gemGoal: 0, goalCount: 0,
  timeLeft: undefined, wind: 0, windEnabled: false,
};

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

test('i cuori mostrano le vite piene e vuote senza ricostruirli a ogni frame', () => {
  ui.setHud({ ...baseState, hp: 2, hpMax: 4 });
  const hp = hud.querySelector('.hp');
  const hearts = hp.querySelector('.hearts');
  assert.equal(hearts.children.length, 4);
  assert.deepEqual(hearts.children.map((icon) => icon.classList.contains('heart-full')), [true, true, false, false]);
  assert.deepEqual(hearts.children.map((icon) => icon.classList.contains('heart-empty')), [false, false, true, true]);
  assert.ok(hearts.children.every((icon) => icon.tagName === 'SVG'));
  assert.equal(hp.getAttribute('aria-label'), 'Vite rimaste: 2 su 4');
  ui.setHud({ ...baseState, hp: 2, hpMax: 4, slices: 9 });
  assert.equal(hp.querySelector('.hearts'), hearts);
  ui.setHud({ ...baseState, hp: 1, hpMax: 4 });
  // Il contenitore resta lo stesso: si ricostruiscono solo i cuori.
  const updatedHearts = hp.querySelector('.hearts');
  assert.equal(updatedHearts, hearts);
  assert.deepEqual(updatedHearts.children.map((icon) => icon.classList.contains('heart-full')), [true, false, false, false]);
});

test('la barra sotto i cuori è la salute di una vita, non il conto delle vite', () => {
  ui.setHud({ ...baseState, hp: 4, hpMax: 7, health: 2, healthMax: 3 });
  const hp = hud.querySelector('.hp');
  const bar = hp.querySelector('.health');
  assert.ok(bar, 'manca la barra della salute');
  assert.equal(bar.children.length, 3, 'una tacca per punto vita');
  assert.deepEqual(bar.children.map((pip) => pip.classList.contains('full')), [true, true, false]);
  assert.equal(bar.dataset.tone, 'warn');
  assert.equal(bar.getAttribute('aria-label'), 'Salute della vita in corso: 2 su 3');
  // Quattro cuori pieni con la barra a un terzo: le due cose non si confondono.
  assert.equal(hp.querySelector('.hearts').children.filter((icon) => icon.classList.contains('heart-full')).length, 4);
  ui.setHud({ ...baseState, hp: 4, hpMax: 7, health: 1, healthMax: 3 });
  assert.equal(bar.dataset.tone, 'bad');
  assert.deepEqual(bar.children.map((pip) => pip.classList.contains('full')), [true, false, false]);
  // Barra vuota e vite ancora in piedi: è il caso che prima non esisteva.
  ui.setHud({ ...baseState, hp: 3, hpMax: 7, health: 0, healthMax: 3 });
  assert.equal(bar.dataset.tone, 'empty');
  assert.deepEqual(bar.children.map((pip) => pip.classList.contains('full')), [false, false, false]);
  assert.equal(hp.querySelector('.hearts').children.filter((icon) => icon.classList.contains('heart-full')).length, 3);
  ui.setHud({ ...baseState, hp: 3, hpMax: 7, health: 3, healthMax: 3 });
  assert.equal(bar.dataset.tone, 'good');
});

test('fette e amici usano icone SVG, numeri visibili ed etichette accessibili', () => {
  ui.setHud({ ...baseState, slices: 27, friends: 1, friendsTotal: 3 });
  const gems = hud.querySelector('.gems'), friends = hud.querySelector('.friends');
  assert.ok(gems.children[0].classList.contains('hud-icon-pizza'));
  assert.equal(gems.querySelector('.hud-number').textContent, '27');
  assert.equal(gems.getAttribute('aria-label'), 'Fette di sbobbapizza: 27');
  assert.ok(friends.children[0].classList.contains('hud-icon-friends'));
  assert.equal(friends.querySelector('.hud-number').textContent, '1/3');
  assert.equal(friends.getAttribute('aria-label'), 'Amici liberati: 1 su 3');
});

test('esiste un contatore solo: le fette sono le munizioni, nessuna riserva separata', () => {
  ui.setHud({ ...baseState, slices: 6 });
  const gems = hud.querySelector('.gems');
  assert.equal(gems.querySelector('.hud-number').textContent, '6');
  assert.equal(gems.getAttribute('aria-label'), 'Fette di sbobbapizza: 6');
  assert.equal(hud.querySelector('.ammo'), null, 'niente secondo contatore');
  ui.setHud({ ...baseState, slices: -2 });
  assert.equal(gems.querySelector('.hud-number').textContent, '0');
  ui.setHud({ ...baseState, slices: undefined });
  assert.equal(gems.getAttribute('aria-label'), 'Fette di sbobbapizza: 0');
});

test('il nome del livello e gli indicatori secondari seguono lo stato', () => {
  ui.setHud({ ...baseState, gemGoal: 20, goalCount: 7, timeLeft: 25, windEnabled: true, wind: -1.2 });
  const title = hud.querySelector('.lvl');
  assert.equal(title.textContent, 'Il colpo a palazzo Lodigiani');
  assert.equal(title.title, 'Il colpo a palazzo Lodigiani');
  assert.equal(title.getAttribute('aria-label'), 'Livello: Il colpo a palazzo Lodigiani');
  assert.equal(hud.querySelector('.goal').textContent, 'Indizi 7/20');
  assert.equal(hud.querySelector('.goal').classList.contains('hidden'), false);
  assert.equal(hud.querySelector('.timer').textContent, 'Tempo 0:25');
  assert.equal(hud.querySelector('.timer').classList.contains('urgent'), true);
  assert.equal(hud.querySelector('.wind').textContent, 'Vento -1.2');
  // La parola della direzione arriva già ruotata sulla vista (src/wind-screen.js):
  // l'HUD la scrive accanto al numero, e senza parola il testo resta quello di prima.
  ui.setHud({ ...baseState, windEnabled: true, wind: -1.2, windWord: 'in alto' });
  assert.equal(hud.querySelector('.wind').textContent, 'Vento -1.2 in alto');
  ui.setHud({ ...baseState, windEnabled: true, wind: 0.03, windWord: 'a destra' });
  assert.equal(hud.querySelector('.wind').textContent, 'Vento: calma');
  ui.setHud({ ...baseState, level: 'Marte' });
  assert.equal(title.textContent, 'Marte');
  assert.equal(hud.querySelector('.goal').classList.contains('hidden'), true);
  assert.equal(hud.querySelector('.timer').classList.contains('hidden'), true);
  assert.equal(hud.querySelector('.wind').classList.contains('hidden'), true);
});

test('la regola della zona resta visibile tra un frame e l’altro e si nasconde senza regola', () => {
  ui.setRule('Il vento laterale spinge di lato');
  ui.setHud(baseState);
  const rule = hud.querySelector('.rule');
  assert.equal(rule.textContent, 'Regola: Il vento laterale spinge di lato');
  assert.equal(rule.title, 'Regola della zona: Il vento laterale spinge di lato');
  assert.equal(rule.getAttribute('aria-label'), 'Regola della zona: Il vento laterale spinge di lato');
  assert.equal(rule.classList.contains('hidden'), false);
  ui.setRule('Il vento laterale spinge di lato');
  ui.setHud({ ...baseState, slices: 12 });
  assert.equal(hud.querySelector('.rule'), rule);
  assert.equal(rule.textContent, 'Regola: Il vento laterale spinge di lato');
  assert.equal(rule.classList.contains('hidden'), false);
  ui.setRule('');
  ui.setHud(baseState);
  assert.equal(rule.classList.contains('hidden'), true);
  assert.equal(rule.textContent, '');
  assert.equal(rule.getAttribute('aria-label'), '');
});

test('il contatore delle fette non ha un infinito, perché non si spende', () => {
  ui.setHud({ ...baseState, slices: 3 });
  const gems = hud.querySelector('.gems');
  assert.equal(gems.querySelector('.hud-number').textContent, '3');
  assert.equal(gems.getAttribute('aria-label'), 'Fette di sbobbapizza: 3');
  // Anche con i colpi illimitati il numero resta un numero: l'infinito è delle
  // munizioni, in un altro contatore, e il campo vecchio non lo sposta.
  ui.setHud({ ...baseState, slices: 3, slicesInfinite: true });
  assert.equal(gems.querySelector('.hud-number').textContent, '3');
  assert.equal(gems.getAttribute('aria-label'), 'Fette di sbobbapizza: 3');
});

const powerRow = (overrides = {}) => ({
  id: 'scudo', icon: 'shield', name: 'Scudo di mozzarella', keyLabel: '1',
  unlocked: true, charges: 2, remaining: 0, label: 'Scudo di mozzarella: 2 cariche, tasto 1', ...overrides,
});

test('i poteri sbloccati compaiono con cariche, secondi residui e si nascondono da soli', () => {
  const triggered = [];
  ui.onPower = (id) => triggered.push(id);
  ui.setHud({ ...baseState, powerups: [powerRow(), powerRow({ id: 'vento', icon: 'wind', unlocked: false, charges: 0 })] });
  assert.equal(powers.classList.contains('hidden'), false);
  assert.equal(powers.children.length, 1, 'i poteri non sbloccati non occupano spazio');
  const chip = powers.children[0];
  assert.equal(chip.dataset.power, 'scudo');
  assert.equal(chip.querySelector('.power-count').textContent, '2');
  assert.equal(chip.getAttribute('aria-label'), 'Scudo di mozzarella: 2 cariche, tasto 1');
  assert.ok(chip.children[0].classList.contains('hud-icon-shield'));
  chip.click();
  assert.deepEqual(triggered, ['scudo']);

  ui.setHud({ ...baseState, powerups: [powerRow()] });
  assert.equal(powers.children[0], chip, 'senza cambi la riga non viene ricostruita');

  ui.setHud({ ...baseState, powerups: [powerRow({ remaining: 6.4, label: 'Scudo di mozzarella attivo: 7 secondi' })] });
  const activeChip = powers.children[0];
  assert.equal(activeChip.querySelector('.power-count').textContent, '7s');
  assert.ok(activeChip.classList.contains('active'));

  ui.setHud({ ...baseState, powerups: [powerRow({ charges: 0, label: 'Scudo di mozzarella: nessuna carica' })] });
  assert.ok(powers.children[0].classList.contains('off'));
  assert.equal(powers.children[0].querySelector('.power-count').textContent, '0');

  ui.setHud({ ...baseState, powerups: [powerRow({ unlocked: false })] });
  assert.equal(powers.classList.contains('hidden'), true);
  assert.equal(powers.children.length, 0);
  ui.setHud(baseState);
  assert.equal(powers.classList.contains('hidden'), true, 'uno stato senza poteri nasconde la riga');
});

test('HTML, CSS e main collegano titolo, regola e layout touch senza icone esterne', () => {
  const read = (path) => readAll(new URL(path, import.meta.url));
  const html = read('./index.html'), css = read('./src/style.css'), main = read('./src/main.js'), source = read('./src/ui.js');
  const hudHtml = html.slice(html.indexOf('<div id="hud"'), html.indexOf('<div id="toast"'));
  assert.ok(hudHtml.includes('class="hud-stats"'));
  assert.ok(hudHtml.includes('class="lvl"'));
  assert.ok(hudHtml.includes('class="rule hud-extra hidden"'));
  assert.ok(hudHtml.includes('<div id="boss">'));
  assert.ok(hudHtml.includes('<div id="hint"'));
  assert.ok(main.includes('level: def.name'));
  assert.ok(main.includes('ui.setRule(def.ruleName)'));
  assert.ok(source.includes('setRule(ruleName)'));
  assert.ok(css.includes('#hud .hud-extra.rule'));
  assert.ok(css.includes('text-transform: uppercase'));
  assert.ok(css.includes('grid-template-areas: "stats title" "extras title" "goal goal" "boss boss" "hint hint"'));
  // La colonna di sinistra è un flusso: l'obiettivo della lezione è l'ultimo
  // figlio e non ha più un "top" fisso, quindi non può finire sopra i poteri.
  assert.ok(hudHtml.includes('class="hud-left"'));
  assert.ok(hudHtml.indexOf('class="hud-left"') < hudHtml.indexOf('id="tutorial-goal"'));
  assert.ok(hudHtml.indexOf('id="tutorial-goal"') < hudHtml.indexOf('class="lvl"'));
  const goalRule = css.slice(css.indexOf('#tutorial-goal {'), css.indexOf('#tutorial-goal {') + 260);
  assert.ok(!goalRule.includes('position: fixed'), 'l\'obiettivo della lezione resta nella colonna dell\'HUD');
  assert.ok(css.includes('.touch-device #hud .lvl'));
  assert.ok(css.includes('safe-area-inset-top'));
  assert.ok(!source.includes('<img'));
  assert.ok(!/[♥♡🍕👥⏱]/u.test(source));
});

test('un robot non ha cuori: la pastiglia diventa barra di carica', () => {
  ui.setHud({ ...baseState, robot: true, hp: 1, hpMax: 1, health: 4, healthMax: 4 });
  const hp = hud.querySelector('.hp');
  assert.equal(hp.classList.contains('robot'), true);
  assert.equal(hp.querySelector('.hearts').children.length, 0, 'nessun cuore disegnato');
  assert.equal(hp.getAttribute('aria-label'), 'Robot: nessun cuore, conta la carica');
  const charge = hp.querySelector('.charge');
  assert.ok(charge, 'manca la barra di carica');
  // L'icona della batteria sta accanto alla barra, come sul telefono.
  const battery = charge.querySelector('.charge-battery');
  assert.ok(battery, 'manca l’icona della batteria');
  assert.equal(battery.getAttribute('class').includes('hud-icon-battery'), true);
  assert.equal(charge.getAttribute('aria-label'), 'Carica: 100 per cento, 4 su 4');
  assert.equal(charge.dataset.tone, 'good');
  assert.equal(charge.querySelector('.charge-fill').style.width, '100%');
  assert.equal(charge.querySelector('.charge-value').textContent, '100%');
  assert.equal(battery.querySelector('.battery-level').getAttribute('width'), '17');
  ui.setHud({ ...baseState, robot: true, hp: 1, hpMax: 1, health: 1, healthMax: 4 });
  assert.equal(charge.querySelector('.charge-fill').style.width, '25%');
  assert.equal(charge.querySelector('.charge-value').textContent, '25%');
  assert.equal(charge.dataset.tone, 'bad');
  assert.equal(battery.querySelector('.battery-level').getAttribute('width'), '4.3');
  // Spento a ricaricare: la percentuale sale col tempo che passa, non scende.
  ui.setHud({ ...baseState, robot: true, hp: 1, hpMax: 1, health: 0, healthMax: 4, stall: 4, stallMax: 5 });
  assert.equal(charge.dataset.tone, 'stalled');
  assert.equal(charge.querySelector('.charge-value').textContent, '20%');
  const batteryLevel = Number(battery.querySelector('.battery-level').getAttribute('width'));
  ui.setHud({ ...baseState, robot: true, hp: 1, hpMax: 1, health: 0, healthMax: 4, stall: 3, stallMax: 5 });
  assert.equal(charge.querySelector('.charge-value').textContent, '40%');
  assert.ok(Number(battery.querySelector('.battery-level').getAttribute('width')) > batteryLevel, 'la batteria si riempie');
  assert.equal(charge.querySelector('.charge-fill').style.width, '40%', 'anche la barra si riempie');
  ui.setHud({ ...baseState, robot: true, hp: 1, hpMax: 1, health: 0, healthMax: 4, stall: 0.2, stallMax: 5 });
  assert.equal(charge.querySelector('.charge-value').textContent, '96%');
  assert.equal(charge.getAttribute('aria-label'), 'Ricarica: 96 per cento, 1 secondi al pieno');
  // Tornando a un gatto la barra sparisce e i cuori tornano.
  ui.setHud({ ...baseState, hp: 7, hpMax: 7, health: 3, healthMax: 3 });
  assert.equal(hp.classList.contains('robot'), false);
  assert.equal(hp.getAttribute('aria-label'), 'Vite rimaste: 7 su 7');
  assert.equal(hp.querySelector('.hearts').children.length, 7);
});

console.log(`\n${passed} test HUD a icone superati.`);
