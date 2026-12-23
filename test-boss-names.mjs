import assert from 'node:assert/strict';
import { LEVELS, LEVEL_BLOCKS } from './src/levels.js';
import { versusScript } from './src/versus.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

test('nessun boss si chiama più «Alpha»', () => {
  for (const level of LEVELS) {
    assert.ok(level.boss && typeof level.boss.name === 'string' && level.boss.name.length > 2, `${level.id}: nome mancante`);
    assert.ok(!/Alpha/.test(level.boss.name), `${level.id}: ${level.boss.name}`);
    assert.ok(level.boss.name.length <= 40, `${level.id}: nome troppo lungo per il cartello`);
  }
});

test('ogni zona ha quattro boss di tappa con nomi diversi', () => {
  for (const block of LEVEL_BLOCKS) {
    const names = block.levels.slice(0, 4).map((level) => level.boss.name);
    assert.equal(new Set(names).size, 4, `${block.id}: ${names.join(' / ')}`);
  }
});

test('i nomi fissi restano: il preside, la mantide, i boss finali', () => {
  assert.equal(LEVELS.find((level) => level.id === 'band-4').boss.name, 'Il preside');
  assert.equal(LEVELS.find((level) => level.id === 'sogni-2').boss.name, 'La mantide col rossetto');
  assert.equal(LEVELS.find((level) => level.id === 'band-5').boss.name, 'Il Capobanda del Gattone');
});

test('la battuta del versus usa il nome nuovo, non «la Guardia Alpha»', () => {
  const script = versusScript(LEVELS.find((level) => level.id === 'band-1'));
  assert.equal(script.beats[1].name, 'Sergio, la Guardia Semplice');
  assert.ok(!script.beats[1].text.includes('Alpha'), script.beats[1].text);
});

console.log(`\n${passed} test sui nomi dei boss superati.`);
