// Il bootstrap si esegue per davvero. I test sui confini leggono i sorgenti e
// non possono vedere un nome libero dentro una funzione, né una schermata che
// usa la funzione di un'altra prima che esista: quelli si vedono solo caricando
// il grafo e facendo partire il gioco. Qui si monta un DOM finto, si importa
// src/main.js e si guardano i primi fotogrammi.
import assert from 'node:assert/strict';
import { install, runFrames, pendingFrames } from './test-dom.mjs';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const dom = install();
const errors = [];
const originalError = console.error;
console.error = (...args) => { errors.push(args.map(String).join(' ')); };

let booted = null;
let bootError = null;
try {
  await import('./src/main.js');
  booted = 'ok';
} catch (error) {
  bootError = error;
}
console.error = originalError;

test('src/main.js si valuta senza errori', () => {
  assert.equal(bootError, null, bootError && bootError.stack ? bootError.stack.split('\n').slice(0, 6).join('\n') : String(bootError));
  assert.equal(booted, 'ok');
});

const game = dom.window.__grisbino;

test('il gioco si presenta con il suo stato e la home accesa', () => {
  assert.ok(game, 'main.js non espone window.__grisbino');
  assert.equal(game.state, 'menu', `lo stato di partenza è ${game.state}, non menu`);
  assert.ok(dom.document.body.dataset.stage, 'il palco dei menu non ha un dataset');
  assert.equal(dom.document.body.dataset.stage, 'none', 'senza WebGL il palco deve restare spento');
});

test('il primo fotogramma è già prenotato dal bootstrap', () => {
  assert.ok(pendingFrames() >= 1, 'il ciclo di gioco non è partito');
});

test('dieci fotogrammi girano senza eccezioni e senza errori in console', () => {
  runFrames(10);
  assert.deepEqual(errors, [], `la console ha scritto: ${errors.join(' | ')}`);
  assert.equal(game.state, 'menu');
  assert.ok(pendingFrames() >= 1, 'il ciclo si è fermato dopo il primo giro');
});

console.log(`\n${passed} test sul bootstrap vero passati.`);
