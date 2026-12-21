import assert from 'node:assert/strict';
import { LEVELS, NEW_START, ARCHIVE_START } from './src/levels.js';
import { SCENES, cutsceneFor, hasScriptedCutscene, sceneMarkup } from './src/cutscenes.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

test('esistono scene grafiche con palette completa', () => {
  const keys = Object.keys(SCENES);
  assert.ok(keys.length >= 10, `scene: ${keys.length}`);
  for (const key of keys) {
    const scene = SCENES[key];
    assert.ok(scene.name && scene.motif && scene.ink && scene.accent, key);
    assert.equal(scene.sky.length, 2, key);
    assert.equal(scene.hills.length, 2, key);
    assert.ok(scene.vignette >= 0 && scene.vignette <= 1, key);
  }
});

test('tutti i 59 livelli hanno una cutscene scritta con almeno due pannelli', () => {
  assert.equal(LEVELS.length, 59);
  for (const level of LEVELS) {
    assert.equal(hasScriptedCutscene(level.id), true, `manca il testo di ${level.id}`);
    const cut = cutsceneFor(level);
    assert.ok(cut, `cutscene assente per ${level.id}`);
    assert.ok(cut.panels.length >= 2, `pannelli insufficienti per ${level.id}`);
    assert.equal(cut.id, level.id);
    for (const panel of cut.panels) {
      assert.ok(panel.text.length >= 80, `testo corto in ${level.id}: ${panel.text.length}`);
      assert.ok(SCENES[panel.scene], `scena sconosciuta in ${level.id}: ${panel.scene}`);
      assert.equal(panel.palette, SCENES[panel.scene]);
    }
    const finale = level.legacy || (level.levelInBlock === 5);
    if (finale) assert.ok(cut.panels.length >= 3, `il finale di ${level.id} vuole tre pannelli`);
  }
});

test('le tappe nuove usano una scena della loro regione', () => {
  const regionScenes = {
    band: ['borgo', 'bosco'], lodigiani: ['magione', 'monastero'], natale: ['neve'], sogni: ['bosco'],
    west: ['deserto'], torneo: ['ring'], indagini: ['notturno', 'server'], silicio: ['server'],
    carpaneto: ['monastero', 'isola'], finale: ['spazio'],
  };
  for (const level of LEVELS.slice(NEW_START, ARCHIVE_START)) {
    const allowed = regionScenes[level.id.replace(/-\d+$/, '')];
    const cut = cutsceneFor(level);
    assert.ok(allowed.includes(cut.panels[0].scene), `${level.id} usa ${cut.panels[0].scene}, attese ${allowed.join('/')}`);
  }
});

test('i testi mantengono il tono del libro: grottesco, non per bambini', () => {
  const banned = /cari bambini|morale della favola|lieti e contenti/i;
  let harsh = 0;
  for (const level of LEVELS) {
    const cut = cutsceneFor(level);
    const text = cut.panels.map((panel) => panel.text).join(' ');
    assert.equal(banned.test(text), false, `tono sbagliato in ${level.id}`);
    if (/morte|sangue|veleno|vendetta|sesso|scandalo|bestemmi|ubriac/i.test(text)) harsh++;
  }
  assert.ok(harsh >= 4, `il tono resta troppo tenero: ${harsh}`);
});

test('sceneMarkup produce un SVG deterministico e distinto per pannello', () => {
  const cut = cutsceneFor(LEVELS[0]);
  const a = sceneMarkup(cut.panels[0]);
  const b = sceneMarkup(cut.panels[0]);
  assert.equal(a, b);
  assert.match(a, /^<svg /);
  assert.match(a, /viewBox="0 0 320 200"/);
  assert.ok(a.includes(SCENES[cut.panels[0].scene].sky[0]));
  const other = sceneMarkup(cut.panels[1]);
  assert.notEqual(a, other);
  const long = sceneMarkup({ key: 'prova', text: 'x'.repeat(300), palette: SCENES.spazio });
  assert.ok(long.includes('url(#cs-'));
});

test('il fallback usa l’intro quando il livello non ha un testo scritto', () => {
  const level = { id: 'livello-nuovo', name: 'Prova', intro: 'Una prova con testo di intro abbastanza lungo per il pannello.' };
  assert.equal(hasScriptedCutscene(level.id), false);
  const cut = cutsceneFor(level);
  assert.equal(cut.panels.length, 1);
  assert.equal(cut.panels[0].text, level.intro);
  assert.equal(cutsceneFor({ name: 'senza id' }), null);
  assert.equal(cutsceneFor({ id: 'vuoto', intro: '' }), null);
});

test('i testi non vengono iniettati come markup', () => {
  const markup = sceneMarkup({ key: 'k<script>', text: 'testo', palette: SCENES.borgo });
  assert.equal(markup.includes('<script'), false);
  assert.ok(markup.includes('&lt;script&gt;') || !markup.includes('script'));
});

console.log(`\n${passed} test sulle cutscene superati`);
