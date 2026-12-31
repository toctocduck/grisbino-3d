// La zona 7 è l'unica in cui chi gioca non è Grisbino.
//
// Il gattone è in gabbia nella prima tappa delle indagini e il caso lo porta
// avanti Stefano. Qui si controlla che la storia regga da sola, senza aprire il
// gioco: che l'eroe sia un dato del blocco e non un caso speciale sparso nel
// codice, che nessun'altra zona lo usi, che Grisbino non finisca due volte in
// scena, e che scenetta, cutscene e resoconto dicano il nome giusto.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import {
  LEVELS, NEW_LEVELS, LEVEL_BLOCKS, CHARACTERS, GRISBINO_PRISONER, findFriend,
} from './src/levels.js';
import { zoneHero } from './src/avatar.js';
import { versusScript } from './src/versus.js';
import { cutsceneFor, hasScriptedCutscene } from './src/cutscenes.js';
import { PANEL_ART } from './src/cutscene-art.js';

const read = (path) => readAll(new URL(path, import.meta.url));
let passed = 0;
function test(name, callback) {
  callback();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const zone7Index = LEVEL_BLOCKS.findIndex((block) => block.id === 'indagini');
const zone7 = NEW_LEVELS.filter((level) => level.blockIndex === zone7Index);
const others = NEW_LEVELS.filter((level) => level.blockIndex !== zone7Index);

test('la zona 7 è le indagini di Stefano, quinta e ultima delle cinque tappe', () => {
  assert.notEqual(zone7Index, -1, 'la zona delle indagini non esiste più');
  assert.equal(LEVEL_BLOCKS[zone7Index].name, 'Le indagini di Stefano');
  assert.deepEqual(zone7.map((level) => level.id),
    ['indagini-1', 'indagini-2', 'indagini-3', 'indagini-4', 'indagini-5']);
});

test('in tutta la zona 7 si gioca Stefano, in tutte le altre Grisbino', () => {
  for (const level of zone7) {
    assert.equal(zoneHero(level), 'Stefano', `${level.id}: l'eroe della zona`);
    assert.equal(level.hero, 'Stefano', `${level.id}: l'eroe non arriva al livello`);
  }
  for (const level of others) {
    assert.equal(zoneHero(level), 'Grisbino', `${level.id}: eroe inatteso`);
    // Il campo è sempre presente, vuoto fuori dalla zona 7: così l'eroe è un
    // dato del blocco e non un'assenza che si legge come Grisbino per caso.
    assert.equal(level.hero, null, `${level.id}: un livello fuori dalla zona 7 dichiara un eroe`);
  }
  // Una sola zona, quindi un solo nome vero: nessun altro livello può
  // reintrodurre un eroe di zona senza che questo test se ne accorga.
  assert.deepEqual([...new Set(NEW_LEVELS.map((level) => zoneHero(level)))].sort(), ['Grisbino', 'Stefano']);
});

test('Grisbino è in gabbia solo nella prima tappa, e nessuno libera Stefano', () => {
  const caged = NEW_LEVELS.filter((level) => (level.friends || []).some((friend) => friend.name === 'Grisbino'));
  assert.deepEqual(caged.map((level) => level.id), ['indagini-1'], 'chi tiene Grisbino in gabbia');
  // Stefano è chi gioca: se comparisse tra gli amici da liberare, la tappa
  // chiederebbe di salvare se stesso.
  for (const level of zone7) {
    for (const friend of level.friends || []) {
      assert.notEqual(friend.name, 'Stefano', `${level.id}: Stefano è un prigioniero`);
    }
  }
  // Il prigioniero ha la sua scheda ma non entra nella raccolta dei trenta.
  assert.equal(findFriend('Grisbino'), GRISBINO_PRISONER);
  // Grisbino non è un amico da liberare in nessuna zona: è chi gioca, e la
  // sua scheda non sta nella raccolta dei trenta.
  assert.equal(Object.values(CHARACTERS).some((character) => character.name === 'Grisbino'), false);
  // Trenta amici da gabbia più Gioppino, che è il premio della Gabbia dei Sette.
  assert.equal(Object.keys(CHARACTERS).length, 31, 'la raccolta ha cambiato numero di schede');
});

test('le cutscene della zona raccontano il caso di Stefano e la gabbia', () => {
  for (const level of zone7) {
    const cut = cutsceneFor(level);
    assert.ok(cut && cut.panels.length >= 2, `${level.id}: cutscene mancante`);
    assert.equal(hasScriptedCutscene(level.id), true, `${level.id}: cutscene non scritta, resta l intro`);
    const text = cut.panels.map((panel) => panel.text).join(' ');
    assert.ok(text.includes('Stefano'), `${level.id}: la cutscene non nomina il detective`);
    // Chi raccoglie gli indizi è chi gioca: il gattone è in gabbia.
    assert.equal(text.includes('Grisbino le raccolse'), false, `${level.id}: Grisbino raccoglie gli indizi al posto di Stefano`);
    assert.ok(text.length >= 160, `${level.id}: cutscene troppo corta per raccontare un caso`);
  }
  // La prima tappa apre sul gatto e chiude sulla gabbia: è il motivo della zona.
  const first = cutsceneFor(zone7[0]);
  assert.ok(first.panels[0].text.includes('Grisbino'), 'la prima cutscene non parte dal gatto');
  assert.ok(first.panels[first.panels.length - 1].text.includes('gabbia'), 'la prima cutscene non chiude sulla gabbia');
  assert.deepEqual(PANEL_ART['indagini-1'], ['gatto', 'gabbia']);
});

test('la scenetta di fine tappa dà la terza battuta all’eroe della zona', () => {
  // Le indagini saltano il boss, quindi la scenetta c'è solo dove il boss
  // esiste: l'ultima tappa. Le altre quattro non ne hanno una, ed è voluto.
  for (const level of zone7) {
    const script = versusScript(level);
    if (!script) {
      assert.notEqual(level.rules?.skipBoss, false, `${level.id}: scenetta mancante senza motivo`);
      continue;
    }
    assert.equal(script.beats[2].who, 'hero', `${level.id}: l'ultima battuta è di Grisbino`);
    assert.equal(script.beats[2].name, 'Stefano');
    assert.equal(script.heroName, 'Stefano');
    assert.equal(script.beats[2].shot, 'hero');
    for (const beat of script.beats) assert.equal(/Grisbino/.test(beat.name), false, `${level.id}: Grisbino parla al posto di Stefano`);
  }
  const withScene = zone7.filter((level) => versusScript(level));
  assert.deepEqual(withScene.map((level) => level.id), ['indagini-5'], 'dove parla Stefano');
  // Fuori dalla zona 7 la terza battuta resta del gattone.
  const normal = others.find((level) => versusScript(level));
  assert.equal(versusScript(normal).beats[2].who, 'grisbino', `${normal.id}: scenetta senza Grisbino`);
});

test('il gioco applica l’eroe di zona, il modello del gatto in gabbia e il resoconto', () => {
  const main = read('./src/main.js');
  assert.match(main, /const heroName = zoneHero\(def\);/, 'main.js non legge l eroe del livello');
  assert.match(main, /else if \(heroName !== 'Grisbino'\)/, 'manca il ramo che mette in campo l eroe di zona');
  assert.match(main, /g\.zoneAvatar = g\.zoneAvatar \|\| \(heroName !== 'Grisbino' \? heroName : null\);/);
  assert.match(main, /const hero = g\.player\?\.avatar \|\| zoneHero\(def\);/, 'il game over non sa chi è caduto');
  const models = read('./src/models.js');
  assert.match(models, /case 'Grisbino':/, 'buildFriend non sa costruire il gattone in gabbia');
  // I modelli dei nemici e degli amici non cambiano: il gatto è lo stesso.
  const ui = read('./src/ui.js');
  assert.match(ui, /const hero = typeof stats\.hero === 'string' && stats\.hero \? stats\.hero : 'Grisbino';/);
  assert.match(ui, /heroLives/, 'il resoconto non conosce le vite dell eroe');
});

test('la zona 7 suona, piove e si vede in bianco e nero; le altre no', () => {
  for (const level of zone7) {
    assert.equal(level.atmosphere?.weather, 'pioggia', `${level.id}: manca la pioggia`);
    assert.ok(level.noir && level.noir.amount === 1, `${level.id}: filtro noir assente`);
    assert.equal(level.music?.chart, 'gt-noir', `${level.id}: la tappa non usa il jazz noir`);
    assert.equal(level.music?.kit, 'noir', `${level.id}: banco sbagliato`);
  }
  for (const level of others) {
    assert.equal(level.noir, null, `${level.id}: il filtro è acceso fuori dalla zona 7`);
    assert.notEqual(level.music?.chart, 'gt-noir', `${level.id}: il jazz noir esce dalla zona 7`);
    assert.notEqual(level.atmosphere?.weather, 'pioggia', `${level.id}: la pioggia esce dalla zona 7`);
  }
  // Filtro e brano vanno insieme: una tappa in bianco e nero senza il jazz noir
  // resterebbe muta sul banco della zona.
  for (const level of LEVELS) {
    if (level.noir) assert.ok(level.music?.chart, `${level.id}: filtro senza brano`);
  }
});

console.log(`\n${passed} test sulla zona 7 superati`);
