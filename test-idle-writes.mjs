// La regola che la 0.102.0 ha lasciato dietro di sé, messa alla prova sul gioco
// intero e non su un pezzo: con niente da dire, il ciclo di gioco non deve
// scrivere nel DOM.
//
// Qui si monta il DOM finto, si importa `src/main.js` per davvero, si lasciano
// passare i primi fotogrammi (home appena disegnata, player appena riempito) e
// poi si contano le scritture di trenta fotogrammi fermi. Testo, attributi e
// classi devono restare a zero: una sola scrittura per fotogramma sono
// millesettecento nodi di testo sostituiti al minuto su una schermata che non
// cambia. Il contatore è provato dal bootstrap stesso: se il patch alle
// proprietà non funzionasse, le prime scritture non si vedrebbero e il test si
// accorgerebbe di essere cieco invece di passare per il motivo sbagliato.
import assert from 'node:assert/strict';
import { FakeNode, install, runFrames, pendingFrames } from './test-dom.mjs';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const writes = { text: 0, attr: 0, class: 0 };
const texts = new WeakMap();
Object.defineProperty(FakeNode.prototype, 'textContent', {
  configurable: true,
  get() { return texts.get(this) ?? ''; },
  set(value) { writes.text++; texts.set(this, String(value)); },
});
const originalSetAttribute = FakeNode.prototype.setAttribute;
FakeNode.prototype.setAttribute = function patched(name, value) {
  writes.attr++;
  return originalSetAttribute.call(this, name, value);
};
const classListProto = Object.getPrototypeOf(new FakeNode('div').classList);
for (const method of ['add', 'remove', 'toggle', 'replace']) {
  const original = classListProto[method];
  classListProto[method] = function counted(...args) {
    writes.class++;
    return original.apply(this, args);
  };
}

const dom = install();
const reset = () => { writes.text = 0; writes.attr = 0; writes.class = 0; };

let bootError = null;
const originalError = console.error;
console.error = () => {};
try { await import('./src/main.js'); } catch (error) { bootError = error; }
console.error = originalError;

test('il gioco si avvia e disegna la home: il contatore vede le scritture del bootstrap', () => {
  assert.equal(bootError, null, bootError && bootError.stack ? bootError.stack.split('\n').slice(0, 6).join('\n') : String(bootError));
  assert.ok(writes.text > 0, 'nessuna scrittura contata durante l’avvio: il contatore è cieco');
});

const game = dom.window.__grisbino;

test('la home ferma non scrive niente per trenta fotogrammi', () => {
  // Due fotogrammi per assestare il primo riempimento del player, poi la misura.
  runFrames(2);
  reset();
  runFrames(30);
  assert.equal(game.state, 'menu', `lo stato è ${game.state}, non menu: il test misura un’altra schermata`);
  assert.equal(writes.text, 0, `trenta fotogrammi fermi hanno scritto ${writes.text} testi`);
  assert.equal(writes.attr, 0, `trenta fotogrammi fermi hanno scritto ${writes.attr} attributi`);
  assert.equal(writes.class, 0, `trenta fotogrammi fermi hanno cambiato ${writes.class} classi`);
});

test('il ciclo continua a girare anche senza scritture', () => {
  assert.ok(pendingFrames() >= 1, 'il ciclo si è fermato: il test non sta misurando niente');
});

test('il contatore vede una scrittura fatta apposta', () => {
  // Prova del contrario: se il patch alle proprietà non contasse, i tre zeri
  // qui sopra non vorrebbero dire niente.
  const node = dom.document.createElement('div');
  reset();
  node.textContent = 'prova';
  node.setAttribute('aria-hidden', 'true');
  node.classList.add('prova');
  assert.equal(writes.text, 1);
  assert.equal(writes.attr, 1);
  assert.equal(writes.class, 1);
});

console.log(`\n${passed} test sulle scritture a schermo fermo superati.`);
