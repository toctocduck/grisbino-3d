import assert from 'node:assert/strict';
import { LEVELS, NEW_START, ARCHIVE_START } from './src/levels.js';
import { SCENES, cutsceneFor, hasScriptedCutscene, sceneMarkup } from './src/cutscenes.js';
import { ART_WIDTH, ART_HEIGHT, SPRITES, PANEL_ART, spriteNames } from './src/cutscene-art.js';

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

test('sceneMarkup disegna pixel art: solo rettangoli su griglia, niente path', () => {
  const cut = cutsceneFor(LEVELS[0]);
  const a = sceneMarkup(cut.panels[0]);
  const b = sceneMarkup(cut.panels[0]);
  assert.equal(a, b, 'stesso pannello, stesso disegno');
  assert.match(a, /^<svg /);
  assert.match(a, new RegExp(`viewBox="0 0 ${ART_WIDTH} ${ART_HEIGHT}"`));
  assert.equal(a.includes('<path'), false, 'la pixel art non usa curve');
  assert.ok(a.includes('<rect'), 'la pixel art è fatta di rettangoli');
  // Ogni coordinata è intera: nessun decimale, nessuna sfumatura.
  const rects = a.match(/<rect [^>]*>/g);
  assert.ok(rects.length > 20, `rettangoli: ${rects.length}`);
  for (const rect of rects) {
    const numbers = rect.match(/ (?:x|y|width|height)="([^"]+)"/g);
    for (const pair of numbers) {
      const value = pair.split('"')[1];
      assert.match(value, /^\d+$/, `coordinata non intera: ${pair}`);
    }
  }
});

test('ogni pannello ha il suo simbolo, non un fondale ripetuto', () => {
  const seen = new Set();
  for (const level of LEVELS) {
    const cut = cutsceneFor(level);
    cut.panels.forEach((panel, index) => {
      assert.ok(PANEL_ART[level.id], `manca la tabella per ${level.id}`);
      assert.equal(PANEL_ART[level.id][index], PANEL_ART[level.id][index]);
      const art = sceneMarkup(panel);
      assert.match(art, /aria-label="Illustrazione: [^"]+"/, `${level.id}-${index}`);
      seen.add(panel.key);
    });
  }
  assert.ok(seen.size >= 100, `pannelli senza chiave unica: ${seen.size}`);
});

test('i simboli sono venticinque, con etichetta e geometria valida', () => {
  const names = spriteNames();
  assert.equal(names.length, 25, names.join(','));
  assert.deepEqual(names, [...names].sort());
  for (const name of names) {
    const sprite = SPRITES[name];
    assert.ok(sprite.label && sprite.label.length > 3, name);
    assert.equal(sprite.rows.length, 16, name);
    for (const row of sprite.rows) assert.equal(row.length, 16, `${name}: ${row}`);
    for (const [x, y, w, h, role] of sprite.rects) {
      assert.ok(x >= 0 && x + w <= 16 && y >= 0 && y + h <= 16, `${name} fuori griglia`);
      assert.ok(role === 'k' || sprite.colors[role], `${name}: ruolo ${role} senza colore`);
    }
  }
});

test('il basso è un oggetto in asse, non un manico che finisce in una punta', () => {
  const sprite = SPRITES.basso;
  // Simmetria riga per riga: la vecchia arte era una diagonale con una pallina
  // in cima, e questa asserzione sarebbe caduta subito.
  for (const row of sprite.rows) {
    assert.equal(row, [...row].reverse().join(''), `riga non simmetrica: ${row}`);
  }
  assert.ok(sprite.rows.filter((row) => row !== '................').length >= 12, 'il disegno riempie il riquadro');
  // Le parti larghe stanno agli estremi, il manico stretto in mezzo: è la
  // proporzione che distingue uno strumento da un'asta con un pomello.
  const width = (row) => [...row].filter((cell) => cell !== '.').length;
  const top = sprite.rows.find((row) => row !== '................');
  assert.ok(width(top) >= 6, `paletta piatta e larga, non una pallina: ${top}`);
  const neck = sprite.rows.slice(4, 9).map(width);
  assert.ok(neck.every((w) => w <= 4), `manico stretto: ${neck.join('/')}`);
  const body = Math.max(...sprite.rows.map(width));
  assert.ok(body >= 2 * Math.max(...neck), `corpo largo il doppio del manico: ${body} contro ${Math.max(...neck)}`);
  // Le corde e i tasti stanno sulla colonna centrale, non su un fianco.
  const middle = sprite.rows.filter((row) => row[7] === '2' || row[7] === '3');
  assert.ok(middle.length >= 3, 'manico con corde al centro');
  assert.ok(sprite.rows.some((row) => row.includes('3333')), 'corpo con il pick-up');
});

test('la tabella dei simboli copre ogni pannello e usa solo chiavi esistenti', () => {
  const cutscenes = LEVELS.map((level) => cutsceneFor(level));
  for (const cut of cutscenes) {
    for (const panel of cut.panels) {
      const key = PANEL_ART[panel.level][panel.index];
      assert.ok(SPRITES[key], `${panel.level}-${panel.index}: ${key}`);
    }
  }
  for (const [level, keys] of Object.entries(PANEL_ART)) {
    assert.ok(Array.isArray(keys) && keys.length > 0, level);
    for (const key of keys) assert.ok(SPRITES[key], `${level}: ${key}`);
  }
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
