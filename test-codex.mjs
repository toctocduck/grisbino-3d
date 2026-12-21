import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHARACTERS } from './src/levels.js';
import { CodexViewer } from './src/codex-viewer.js';
import { FRIEND_LORE, codexEntry, codexComplete } from './src/codex.js';
import { LEVELS } from './src/levels.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

test('tutti i 29 amici hanno una scheda scritta', () => {
  assert.equal(Object.keys(CHARACTERS).length, 29);
  assert.equal(codexComplete(CHARACTERS), true);
  for (const [key, character] of Object.entries(CHARACTERS)) {
    const lore = FRIEND_LORE[key];
    assert.ok(lore, `manca la scheda di ${key}`);
    assert.ok(lore.lore.length >= 200, `scheda troppo corta per ${key}: ${lore.lore.length}`);
    assert.ok(lore.world && lore.world.length >= 3, `mondo mancante per ${key}`);
    assert.ok(character.name && character.title && character.line);
  }
});

test('nessuna scheda orfana o riferita a un amico inesistente', () => {
  for (const key of Object.keys(FRIEND_LORE)) {
    assert.ok(CHARACTERS[key], `scheda senza personaggio: ${key}`);
  }
});

test('Marie Antoine è un mago e conserva il nome doppio', () => {
  const lore = FRIEND_LORE.marie.lore;
  assert.ok(lore.startsWith('Marie Antoine è il mago spaziale'), lore.slice(0, 60));
  assert.ok(!/\bla maga\b|impigliata/.test(lore), 'genere sbagliato nella scheda');
  assert.equal(CHARACTERS.marie.name, 'Marie Antoine');
  assert.equal(CHARACTERS.marie.title, 'Marie Antoine, mago spaziale');
});

test('codexEntry restituisce i campi usati dalla vista', () => {
  const entry = codexEntry(CHARACTERS.joe, 'joe');
  assert.equal(entry.name, 'Joe');
  assert.equal(entry.key, 'joe');
  assert.equal(entry.title, CHARACTERS.joe.title);
  assert.equal(entry.instrument, 'flauto dolce');
  assert.ok(entry.lore.includes('papera'));
  assert.equal(codexEntry(null, 'x'), null);
});

test('un amico senza scheda non rompe la vista', () => {
  const entry = codexEntry({ name: 'Ignoto', title: 'Ignoto', color: 0x123456, line: 'Ciao.' }, 'ignoto');
  assert.equal(entry.world, 'Furryland');
  assert.equal(entry.instrument, null);
  assert.ok(entry.lore.includes('Ignoto'));
});

test('ogni amico liberabile nei livelli compare nella raccolta', () => {
  const names = new Set(Object.values(CHARACTERS).map((character) => character.name));
  const used = new Set();
  for (const level of LEVELS) for (const friend of level.friends || []) used.add(friend.name);
  for (const name of used) assert.ok(names.has(name), `amico non in raccolta: ${name}`);
  assert.ok(used.size >= 20, `pochi amici usati: ${used.size}`);
});

test('il visore della raccolta disegna e ruota il modello', () => {
  const canvas = { width: 0, height: 0, clientWidth: 240, clientHeight: 260 };
  const viewer = new CodexViewer();
  assert.equal(viewer.attach(canvas), true);
  assert.equal(viewer.show({ name: 'Elena', color: 0xc85a7a }), true);
  assert.ok(viewer.model);
  assert.ok(viewer.renderer.renders.length >= 1, 'nessun render al primo frame');
  assert.ok(viewer.model.userData.weaponProp, 'prop dell’arma assente nel visore');
  viewer.update(0.5);
  assert.ok(viewer.model.rotation.y > 0);
  assert.equal(viewer.show(null), false);
  assert.equal(viewer.attach(null), true);
});

test('il visore si aggiorna anche fuori dal play e mostra la sagoma dei bloccati', () => {
  const main = read('./src/main.js');
  assert.equal(main.split('ui.updateCodex(dt)').length - 1, 1);
  const loop = main.slice(main.indexOf('function loop(now)'));
  assert.ok(loop.includes('ui.updateCodex(dt);'));
  const ui = read('./src/ui.js');
  assert.ok(ui.includes('viewer.show(entry);'));
  assert.ok(!ui.includes('else viewer.stop();'));
  assert.ok(ui.includes('this.viewer?.update(0);'));
});

console.log(`\n${passed} test sulla raccolta amici superati`);
