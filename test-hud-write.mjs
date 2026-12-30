// L'HUD si aggiorna a ogni fotogramma, quindi ogni scrittura che non cambia
// niente è lavoro regalato: `textContent =` sostituisce il nodo di testo anche
// quando la stringa è identica, e il browser rifà stile e layout della pastiglia
// per un numero fermo. Qui si contano le scritture vere su un DOM finto: la
// seconda chiamata con lo stesso stato non deve toccare niente.
import assert from 'node:assert/strict';
import { FakeNode, install } from './test-dom.mjs';
import { hudScreen } from './src/ui/hud.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

// Il DOM finto serve a `element` e `hudIcon`, che creano nodi veri.
install();
FakeNode.prototype.setAttribute = ((original) => function patched(name, value) {
  if (this.__counted) writes.attr++;
  return original.call(this, name, value);
})(FakeNode.prototype.setAttribute);

const texts = new WeakMap();
Object.defineProperty(FakeNode.prototype, 'textContent', {
  configurable: true,
  get() { return texts.get(this) ?? ''; },
  set(value) {
    if (this.__counted) writes.text++;
    texts.set(this, String(value));
  },
});

FakeNode.prototype.querySelector = ((original) => function patched(selector) {
  if (this.__counted) writes.query++;
  return original.call(this, selector);
})(FakeNode.prototype.querySelector);

const writes = { text: 0, attr: 0, query: 0 };
const resetWrites = () => { writes.text = 0; writes.attr = 0; writes.query = 0; };

function makeHud() {
  const hud = new FakeNode('div');
  hud.__counted = true;
  hudScreen.hud = hud;
  hudScreen.streakEl = null;
  hudScreen.reticleEl = null;
  return hud;
}

function hudState(over = {}) {
  return {
    hp: 3, hpMax: 3, health: 4, healthMax: 4, robot: false,
    slices: 17, ammo: 12, ammoMax: 30, ammoInfinite: false, ammoLabel: 'Colpi: 12 su 30',
    powerups: [], friends: 2, friendsTotal: 5, level: 'La lezione di Marie Antoine',
    gemGoal: 5, goalCount: 2, timeLeft: 74, wind: 0.4, windEnabled: true,
    streak: { count: 0, live: false },
    ...over,
  };
}

const number = (hud, selector) => hud.querySelector(selector).querySelector('.hud-number');

test('la seconda chiamata con lo stesso stato non scrive niente', () => {
  const hud = makeHud();
  const state = hudState();
  hudScreen.setHud(state);
  // Le prime scritture sono la costruzione: da qui in poi lo stato è fermo.
  hud.__counted = false;
  hud.querySelector('.gems').__counted = true;
  hud.querySelector('.goal').__counted = true;
  hud.querySelector('.timer').__counted = true;
  hud.querySelector('.wind').__counted = true;
  resetWrites();
  for (let frame = 0; frame < 60; frame++) hudScreen.setHud(state);
  assert.equal(writes.text, 0, `sessanta fotogrammi fermi hanno scritto ${writes.text} testi`);
  assert.equal(writes.attr, 0, `sessanta fotogrammi fermi hanno scritto ${writes.attr} attributi`);
});

test('quando il valore cambia, si scrive una volta sola', () => {
  const hud = makeHud();
  hudScreen.setHud(hudState());
  const gems = number(hud, '.gems');
  gems.__counted = true;
  resetWrites();
  hudScreen.setHud(hudState({ slices: 18 }));
  assert.equal(gems.textContent, '18', 'il contatore delle fette non si è aggiornato');
  assert.ok(writes.text === 1, `un solo valore cambiato ha prodotto ${writes.text} scritture`);
  // Lo stesso valore una seconda volta non riscrive.
  resetWrites();
  hudScreen.setHud(hudState({ slices: 18 }));
  assert.equal(writes.text, 0);
});

test('il timer scrive quando cambia il secondo, non a ogni fotogramma', () => {
  const hud = makeHud();
  // Il tempo di gioco è frazionario: il testo mostra i secondi interi, quindi
  // deve cambiare quando cambia il secondo mostrato, non a ogni frazione.
  hudScreen.setHud(hudState({ timeLeft: 74.9 }));
  const timer = hud.querySelector('.timer');
  timer.__counted = true;
  resetWrites();
  for (let frame = 0; frame < 10; frame++) hudScreen.setHud(hudState({ timeLeft: 74.9 - frame * 0.01 }));
  assert.equal(writes.text, 0, 'la frazione di secondo non deve riscrivere il timer');
  hudScreen.setHud(hudState({ timeLeft: 73.9 }));
  assert.equal(writes.text, 1, 'al secondo nuovo il timer deve aggiornarsi');
  assert.equal(timer.textContent, 'Tempo 1:13');
});

test('la carica del robot scrive gli attributi solo quando cambia la percentuale', () => {
  const hud = makeHud();
  hudScreen.setHud(hudState({ robot: true, health: 2, healthMax: 3 }));
  const bar = hud.querySelector('.hp').querySelector('.charge');
  bar.__counted = true;
  resetWrites();
  for (let frame = 0; frame < 20; frame++) hudScreen.setHud(hudState({ robot: true, health: 2, healthMax: 3 }));
  assert.equal(writes.attr, 0, `venti fotogrammi uguali hanno scritto ${writes.attr} attributi`);
  hudScreen.setHud(hudState({ robot: true, health: 3, healthMax: 3 }));
  assert.equal(bar.getAttribute('aria-label'), 'Carica: 100 per cento, 3 su 3');
});

test('un HUD ricostruito rilegge i nodi nuovi e non scrive sui vecchi', () => {
  const first = makeHud();
  hudScreen.setHud(hudState());
  const oldGems = number(first, '.gems');
  // Un HUD nuovo (schermata ricostruita): la cache deve capirlo dal contenitore.
  const second = makeHud();
  hudScreen.setHud(hudState({ slices: 40 }));
  assert.equal(number(second, '.gems').textContent, '40');
  assert.equal(oldGems.textContent, '17', 'la scrittura è finita sull’HUD vecchio');
});

test('gli otto nodi dell’HUD si cercano una volta, non a ogni fotogramma', () => {
  const hud = makeHud();
  hudScreen.setHud(hudState());
  hud.__counted = true;
  resetWrites();
  for (let frame = 0; frame < 30; frame++) hudScreen.setHud(hudState({ slices: 20 + frame }));
  assert.equal(writes.query, 0, `trenta fotogrammi hanno cercato ${writes.query} nodi`);
});

console.log(`\n${passed} test sulle scritture dell’HUD superati.`);
