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
  assert.equal(LEVELS.find((level) => level.id === 'band-5').boss.name, 'Il Capobanda dei Bravi');
});

test('nessuna guardia si fregia di un titolo nobiliare', () => {
  // I boss delle tappe 1-4 partono dal corpo della truppa di zona (dalla 0.98.0
  // con la loro scheda d'aspetto, vedi test-boss-looks.mjs): una contessa, un
  // principe o un duca su quel corpo è un errore di registro, non un nome
  // grottesco. I titoli di servizio (custode, maggiordomo, bibliotecario) vanno
  // bene, quelli di sangue no.
  const titoli = /\b(Re|Regina|Conte|Contessa|Principe|Principessa|Duca|Duchessa|Marchese|Marchesa|Barone|Baronessa|Imperatore|Imperatrice)\b/;
  for (const level of LEVELS) {
    assert.ok(!titoli.test(level.boss.name), `${level.id}: ${level.boss.name}`);
  }
});

test('nessun boss si intesta la banda di un amico che deve liberare', () => {
  // Paolone, il Gattone, è il prigioniero della tappa: la banda che gli vuole
  // portare via l'hamburger non può chiamarsi sua. Il nome viene dal capitolo
  // del libro, dove la banda è di bravi e il capo è un uomo con la barba.
  const band = LEVELS.find((level) => level.id === 'band-5');
  assert.equal(band.boss.name, 'Il Capobanda dei Bravi');
  assert.ok(!/Gattone|Paolone/.test(band.boss.name), band.boss.name);
  assert.ok(!/Capobanda del Gattone/.test(`${band.sub} ${band.intro}`), 'la tappa intesta ancora la banda al Gattone');
  assert.ok(band.intro.includes('banda dei bravi'), band.intro);
});

test('la battuta del versus usa il nome nuovo, non «la Guardia Alpha»', () => {
  const script = versusScript(LEVELS.find((level) => level.id === 'band-1'));
  assert.equal(script.beats[1].name, 'Sergio, la Guardia Semplice');
  assert.ok(!script.beats[1].text.includes('Alpha'), script.beats[1].text);
});

console.log(`\n${passed} test sui nomi dei boss superati.`);
