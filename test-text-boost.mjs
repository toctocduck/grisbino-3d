// La dimensione del testo dell'interfaccia: nessuna misura scritta a mano.
//
// Ogni `font-size` di src/style.css e di public/introduzioni.html passa da
// `calc(base + var(--text-boost))`: la base è il disegno originale, il token è
// quanto è stato chiesto in più. Qui si controlla che il token esista, che
// valga i punti richiesti, che nessuna regola sia rimasta fuori e che il testo
// disegnato nei canvas non sia stato toccato per sbaglio (quello vive nello
// spazio virtuale del disegno, non nell'interfaccia).

import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));

const css = read('./src/style.css');
const intro = read('./public/introduzioni.html');

const BOOST = 6;

test('il token del boost sta in :root e vale 6px', () => {
  const root = css.slice(0, css.indexOf('* { box-sizing'));
  assert.match(root, /--text-boost:\s*6px;/, 'manca --text-boost: 6px in :root');
  assert.ok(css.indexOf('--text-boost') < css.indexOf('--r-panel'), 'il token non sta con gli altri');
});

test('nessuna misura del testo resta scritta a mano nel foglio di stile', () => {
  const sizes = css.match(/font-size:[^;}]*/g) || [];
  assert.ok(sizes.length > 250, `poche misure trovate: ${sizes.length}`);
  const raw = sizes.filter((decl) => /\d+(\.\d+)?px/.test(decl) && !decl.includes('var(--text-boost)'));
  assert.deepEqual(raw, [], `misure fuori dal token: ${raw.slice(0, 3).join(' | ')}`);
});

test('anche i clamp usano il token su minimo e massimo', () => {
  const clamps = css.match(/font-size:\s*clamp\([^)]*\)[^;}]*/g) || [];
  assert.ok(clamps.length > 20, `pochi clamp: ${clamps.length}`);
  for (const decl of clamps) {
    const pxValues = decl.match(/\d+(\.\d+)?px/g) || [];
    const boosted = decl.match(/calc\(\d+(\.\d+)?px \+ var\(--text-boost\)\)/g) || [];
    assert.equal(pxValues.length, 2, `clamp con lati in px inattesi: ${decl}`);
    assert.equal(boosted.length, pxValues.length, `clamp non coperto dal token: ${decl}`);
  }
});

test('le misure valgono la base più i sei punti richiesti', () => {
  const effective = (decl) => {
    const boost = decl.includes('var(--text-boost)');
    const base = Number((decl.match(/(\d+(?:\.\d+)?)px/) || [])[1]);
    return boost ? base + BOOST : base;
  };
  const sizeOf = (selector) => {
    const found = css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`));
    assert.ok(found, `manca la regola ${selector}`);
    const decl = (found[1].match(/font-size:[^;}]*/) || [])[0];
    assert.ok(decl, `${selector} non dichiara una misura`);
    return effective(decl);
  };
  assert.equal(sizeOf('.hub-item'), 24, 'le voci del menu non sono 18 + 6');
  assert.equal(sizeOf('.codex-shot'), 18, 'la riga del colpo non è 12 + 6');
  assert.equal(sizeOf('#hint'), 19, 'il suggerimento in basso non è 13 + 6');
});

test('il pannello delle impostazioni cresce con il resto', () => {
  const panel = css.slice(css.indexOf('.settings-diff {'), css.indexOf("L'anteprima grande") + 20);
  assert.ok(panel.length > 100, 'manca il blocco della difficoltà');
  const sizes = panel.match(/font-size:[^;}]*/g) || [];
  assert.ok(sizes.length > 0, 'il blocco non dichiara misure');
  for (const decl of sizes) assert.ok(decl.includes('var(--text-boost)'), `misura fuori dal token: ${decl}`);
});

test('la pagina delle introduzioni segue lo stesso token', () => {
  assert.match(intro, /:root \{[^}]*--text-boost:\s*6px;/, 'manca il token nella pagina delle introduzioni');
  const sizes = intro.match(/font-size:[^;}]*/g) || [];
  assert.ok(sizes.length >= 9, `poche misure: ${sizes.length}`);
  for (const decl of sizes) {
    if (!/\d+(\.\d+)?px/.test(decl)) continue;
    assert.ok(decl.includes('var(--text-boost)'), `misura fuori dal token: ${decl}`);
  }
});

test('il testo disegnato nei canvas non passa dal token: vive nel suo spazio', () => {
  for (const path of ['./src/minigames.js', './src/labels.js']) {
    const src = read(path);
    assert.ok(!src.includes('text-boost'), `${path} usa il token dell'interfaccia`);
  }
  const minigames = read('./src/minigames.js');
  assert.ok(minigames.includes("ctx.font = 'bold 42px monospace'"), 'le scritte dei minigiochi sono cambiate');
});

test('il foglio di stile resta leggibile: nessun calc annidato per errore', () => {
  assert.ok(!/calc\(calc\(/.test(css), 'calc annidato');
  assert.ok(!/font-size:\s*calc\([^)]*\)\s*px/.test(css), 'px fuori dal calc');
  const lines = css.split('\n').filter((line) => line.includes('var(--text-boost)'));
  assert.ok(lines.length > 250, `poche righe toccate: ${lines.length}`);
  for (const line of lines) {
    const open = (line.match(/\(/g) || []).length;
    const close = (line.match(/\)/g) || []).length;
    assert.equal(open, close, `parentesi sbilanciate: ${line.slice(0, 80)}`);
  }
});

console.log(`\n${passed} test sul boost del testo passati.`);
