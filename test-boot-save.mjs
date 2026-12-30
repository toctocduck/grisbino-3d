// Bootstrap vero con un salvataggio rotto in memoria.
//
// Il caso che la 0.101.0 doveva chiudere: dato illeggibile in localStorage. Le
// prove su src/save-load.js guardano la funzione, questa guarda il gioco: si
// monta il DOM finto, si scrive la partita rotta, si importa src/main.js e si
// controllano tre cose che il giocatore vedrebbe, cioè l'avviso a schermo, la
// partita ripartita da zero e la copia rotta ancora in memoria.
import assert from 'node:assert/strict';
import { install, runFrames } from './test-dom.mjs';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const dom = install();
const BROKEN = '{"boots":4,"kit":{"bass":true,"slices":true},"best":{"z0-1":';
dom.window.localStorage.setItem('grisbino3d:v1', BROKEN);

const errors = [];
const originalError = console.error;
console.error = (...args) => { errors.push(args.map(String).join(' ')); };
let bootError = null;
try {
  await import('./src/main.js');
} catch (error) {
  bootError = error;
}
console.error = originalError;

test('il gioco parte anche con il salvataggio rotto', () => {
  assert.equal(bootError, null, bootError && bootError.stack ? bootError.stack.split('\n').slice(0, 6).join('\n') : String(bootError));
  assert.deepEqual(errors, [], `la console ha scritto: ${errors.join(' | ')}`);
});

const game = dom.window.__grisbino;

test('la partita riparte dalla prima lezione invece di fidarsi del dato rotto', () => {
  assert.ok(game, 'main.js non espone window.__grisbino');
  assert.equal(game.progress.boots, 0, `i progressi partono da ${game.progress.boots} stivali`);
  assert.equal(game.progress.kit.slices, false, 'la fondina non deve arrivare da un salvataggio illeggibile');
  assert.deepEqual(game.progress.best, {});
});

test('la copia rotta resta in memoria, fuori dalla chiave che il gioco riscrive', () => {
  assert.equal(dom.window.localStorage.getItem('grisbino3d:v1:illeggibile'), BROKEN);
  runFrames(3);
  assert.equal(dom.window.localStorage.getItem('grisbino3d:v1:illeggibile'), BROKEN, 'la copia è stata sovrascritta');
});

test('il giocatore lo viene a sapere, invece di scoprirlo dopo', () => {
  const toast = dom.document.getElementById('toast');
  assert.match(toast.textContent, /illeggibile/, `il messaggio dice: ${toast.textContent}`);
  assert.match(toast.textContent, /copia rotta/, 'il messaggio non dice che la copia è al sicuro');
  assert.ok(toast.classList.contains('show'), 'l’avviso non è visibile');
});

console.log(`\n${passed} test sul salvataggio rotto all’avvio superati.`);
