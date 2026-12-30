// Lettura del salvataggio rapido: i casi che prima finivano tutti nello stesso
// `catch` silenzioso. Un dato rotto non deve diventare una partita nuova senza
// dirlo, e non deve sparire al primo salvataggio successivo.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SAVE_BACKUP_KEY, SAVE_KEY, keepBrokenSave, loadSave, saveIssueText,
} from './src/save-load.js';
import { normalizeProgress } from './src/progression.js';
import { readAll } from './test-source.mjs';

let tests = 0;
function test(name, callback) {
  callback();
  tests++;
  console.log(`ok ${tests} - ${name}`);
}

/** Un localStorage finto: solo le quattro cose che il gioco usa. */
function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
  };
}

test('senza salvataggio si parte da una partita nuova, senza avvisi', () => {
  const result = loadSave(fakeStorage());
  assert.equal(result.issue, null);
  assert.equal(saveIssueText(result.issue), '');
  // La partita nuova è quella di sempre: Grisbino scalzo, senza basso e fondina.
  assert.equal(result.progress.boots, 0);
  assert.equal(result.progress.kit.slices, false);
});

test('un salvataggio leggibile torna com’è stato scritto', () => {
  const saved = { boots: 4, kit: { bass: true, slices: true }, best: { 'z0-1': { done: true } } };
  const storage = fakeStorage({ [SAVE_KEY]: JSON.stringify(saved) });
  const result = loadSave(storage);
  assert.equal(result.issue, null);
  assert.equal(result.progress.boots, 4);
  assert.equal(result.progress.best['z0-1'].done, true);
  // Un valore assente resta assente: la lettura non inventa progressi.
  assert.deepEqual(result.progress.friends, []);
  assert.deepEqual(loadSave(storage).progress, normalizeProgress(saved), 'la lettura non passa dalle regole di normalizzazione');
});

test('un salvataggio illeggibile si annuncia e resta in memoria', () => {
  const broken = '{"boots":4,"kit":';
  const storage = fakeStorage({ [SAVE_KEY]: broken });
  const result = loadSave(storage);
  assert.equal(result.issue?.kind, 'unreadable', 'il dato rotto passa per una partita nuova, in silenzio');
  assert.equal(result.progress.boots, 0, 'con un dato rotto si riparte dalla prima lezione');
  assert.match(saveIssueText(result.issue), /illeggibile/, 'il messaggio non dice cos’è successo');
  assert.match(saveIssueText(result.issue), /copia rotta/, 'il messaggio non rassicura sulla copia');
  // La copia sopravvive al primo salvataggio della partita nuova.
  storage.setItem(SAVE_KEY, JSON.stringify(result.progress));
  assert.equal(storage.getItem(SAVE_BACKUP_KEY), broken, 'la copia illeggibile è stata sovrascritta o persa');
});

test('la copia della partita rotta non cancella quella di un guasto precedente se non si può scrivere', () => {
  const storage = fakeStorage({ [SAVE_BACKUP_KEY]: 'vecchia copia' });
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.equal(keepBrokenSave(storage, '{"rotto":'), false, 'una scrittura fallita non deve dire di essere riuscita');
  // Una scrittura impossibile non deve far saltare la lettura: il gioco parte.
  const result = loadSave({ getItem: () => '{"rotto":', setItem: () => { throw new Error('pieno'); } });
  assert.equal(result.issue?.kind, 'unreadable');
  assert.equal(result.progress.boots, 0);
});

test('senza memoria il gioco lo dice invece di perdere i progressi in silenzio', () => {
  const result = loadSave(null);
  assert.equal(result.issue?.kind, 'storage');
  assert.match(saveIssueText(result.issue), /non lascia salvare/);
  // Una memoria che lancia in lettura (navigazione privata) è lo stesso caso.
  const blocked = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => {} };
  const second = loadSave(blocked);
  assert.equal(second.issue?.kind, 'storage');
  // Un valore non testuale non deve arrivare a JSON.parse come se fosse un file.
  assert.equal(keepBrokenSave(fakeStorage(), 42), false);
  assert.equal(keepBrokenSave(null, '{"a":'), false);
});

test('il bootstrap usa il modulo e non riparte più in silenzio', () => {
  const main = readAll(new URL('./src/main.js', import.meta.url));
  assert.ok(main.includes("import { loadSave } from './save-load.js'"), 'il bootstrap non importa la lettura');
  assert.ok(main.includes('const { progress, issue: saveIssue } = loadSave();'), 'il bootstrap non tiene l’esito della lettura');
  assert.equal(main.includes("localStorage.getItem(SAVE)"), false, 'la vecchia lettura silenziosa è ancora lì');
  assert.ok(main.includes('saveIssue,'), 'l’esito non arriva alle schermate');
  const screens = readFileSync(new URL('./src/main/screens.js', import.meta.url), 'utf8');
  assert.ok(screens.includes('saveIssueText(api.saveIssue)'), 'la home non annuncia il salvataggio perso');
  assert.ok(screens.includes('saveIssueTold'), 'l’avviso si ripete a ogni ritorno al menu');
  const panels = readFileSync(new URL('./src/main/panels.js', import.meta.url), 'utf8');
  assert.ok(panels.includes("ui.openSaves(progress, api.saveIssue ?"), 'il pannello dei salvataggi tace');
});

console.log(`\n${tests} test del salvataggio superati.`);
