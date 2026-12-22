// Shader del sogno della zona 0: si controlla quello che una GPU direbbe solo
// compilando, cioè che il codice GLSL sia coerente (uniformi dichiarate, graffe
// chiuse, nessun include nel frammento) e che il resto della pipeline non
// cambi quando il sogno è spento. Il sogno è "memoria dell'infanzia": qui si
// verifica anche che le cose che lo rendevano fastidioso, cioè l'onda dei
// vertici e il pulviscolo di puntini, siano sparite davvero.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  DREAM_FRAGMENT, dreamUniforms,
  setDreamStyle, setDreamTime, clampDreamAmount, clampDreamMode, clampDreamGlow,
} from './src/dream.js';
import * as dream from './src/dream.js';
import { RetroRenderer, POST_FRAGMENT_PLAIN } from './src/retro.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

/** Toglie i commenti: un `//` dentro un conteggio di graffe falsa tutto. */
const stripComments = (source) => source.replace(/\/\/[^\n]*/g, '');

const count = (text, needle) => text.split(needle).length - 1;

function balanced(source, what) {
  const code = stripComments(source);
  assert.equal(count(code, '{'), count(code, '}'), `${what}: graffe sbilanciate`);
  assert.equal(count(code, '('), count(code, ')'), `${what}: parentesi sbilanciate`);
  assert.equal(count(code, '/*'), count(code, '*/'), `${what}: commenti aperti`);
}

test('il frammento del sogno è GLSL coerente', () => {
  balanced(DREAM_FRAGMENT, 'DREAM_FRAGMENT');
  const code = stripComments(DREAM_FRAGMENT);
  // Ogni uniforme usata deve essere dichiarata qui dentro: il frammento viene
  // innestato in un altro shader e non può contare su prestiti.
  const used = new Set(code.match(/\buDream[A-Za-z]*/g) || []);
  const declared = new Set((code.match(/uniform\s+\w+\s+(uDream[A-Za-z]*)\s*;/g) || [])
    .map((line) => line.replace(/uniform\s+\w+\s+/, '').replace(';', '').trim()));
  assert.deepEqual([...used].filter((name) => !declared.has(name)), []);
  assert.deepEqual([...declared].sort(), Object.keys(dreamUniforms).sort());
  // Nel frammento non si possono innestare include di three: il codice è nostro.
  assert.equal(code.includes('#include'), false);
  // La funzione principale del sogno restituisce sempre un colore.
  assert.equal(count(code, 'vec3 dreamLook('), 1);
  assert.ok(code.includes('return texture2D(tDiffuse, uv).rgb;'));
});

test('niente onda nei vertici e niente pulviscolo: il ricordo è fermo', () => {
  const code = stripComments(DREAM_FRAGMENT);
  // L'onda dei vertici non esiste più: il modulo non esporta nulla che tocchi la
  // geometria, quindi il vertex shader della PS1 resta l'unico a spostare punti.
  assert.equal('DREAM_WAVE_VERTEX' in dream, false, 'la vecchia onda dei vertici è ancora esportata');
  assert.equal('dreamWaveUniforms' in dream, false, 'le uniformi della vecchia onda sono ancora esportate');
  assert.equal('clampDreamWave' in dream, false, 'clampDreamWave è ancora esportata');
  assert.equal('DREAM_WAVE_MAX' in dream, false, 'DREAM_WAVE_MAX è ancora esportato');
  // Nel frammento: nessun campionamento spostato, nessun puntino acceso.
  assert.equal(code.includes('uDreamWave'), false, 'il frammento legge ancora la vecchia onda');
  assert.equal(code.includes('sparkle'), false, 'il pulviscolo è ancora nel frammento');
  assert.equal(code.includes('smoothstep(0.986'), false, 'la soglia del pulviscolo è ancora nel frammento');
  assert.equal(/warped|centered \* breathe/iu.test(code), false, 'la lente che deforma i bordi è ancora lì');
  // Quello che invece deve esserci: il pixel letto dritto, la grana tenue, i neri alzati.
  assert.ok(code.includes('vec3 color = dreamTexel(uv);'), 'il pixel va letto senza spostamenti');
  assert.ok(code.includes('vec3(0.90)'), 'esposizione alzata: e il carattere del ricordo');
  assert.ok(code.includes('* 0.02 * amount'), 'la grana deve restare al due per cento');
  assert.ok(code.includes('clamp(color, vec3(0.0), vec3(1.0))'), 'il colore deve uscire nei limiti');
});

test('lo shader del post chiama il sogno solo quando la psico è spenta', () => {
  const fake = { setPixelRatio() {}, setSize() {}, setRenderTarget() {}, render() {}, clear() {}, outputColorSpace: 0, toneMapping: 0 };
  const retro = new RetroRenderer(fake);
  const fragment = retro.postMaterial.fragmentShader;
  balanced(fragment, 'post shader');
  assert.ok(fragment.includes('vec3 dreamLook(vec2 uv)'));
  assert.ok(fragment.includes('uDreamTint'));
  assert.match(fragment, /uPsyAmount > 0\.001 \? psychedelic\(vUv\) : dreamLook\(vUv\)/);
  // L'ordine conta: prima il sogno colora, poi la quantizzazione PS1 decide.
  assert.ok(fragment.indexOf('dreamLook(vUv)') < fragment.indexOf('retroDither(vUv * uRetroResolution)'));
  // Le uniformi del sogno finiscono davvero nel materiale, oggetto per oggetto.
  for (const name of Object.keys(dreamUniforms)) assert.equal(retro.postMaterial.uniforms[name], dreamUniforms[name], name);
  // Lo shader senza sogno resta in un pezzo a parte: se il sogno va tolto, si
  // rimette quello e la scena torna a prima, senza riscrivere il frammento.
  assert.ok(POST_FRAGMENT_PLAIN.includes('texture2D(tDiffuse, vUv)'));
  assert.equal(POST_FRAGMENT_PLAIN.includes('dreamLook'), false);
});

test('intensità, modo e luce restano nei limiti dichiarati', () => {
  assert.equal(clampDreamAmount(2), 1);
  assert.equal(clampDreamAmount(-3), 0);
  assert.equal(clampDreamAmount(Number.NaN), 0);
  assert.equal(clampDreamMode(2.6), 3);
  assert.equal(clampDreamMode(-1), 0);
  assert.equal(clampDreamMode(9), 3);
  assert.equal(clampDreamGlow(9), 1.5);
  assert.equal(clampDreamGlow(-1), 0);
  assert.equal(clampDreamGlow(Number.NaN), 0);
});

test('accendere e spegnere il sogno non lascia residui', () => {
  setDreamStyle({ mode: 3, amount: 0.6, glow: 1.2, tint: 0xe0d0ff });
  assert.equal(dreamUniforms.uDreamAmount.value, 0.6);
  assert.equal(dreamUniforms.uDreamMode.value, 3);
  assert.equal(dreamUniforms.uDreamGlow.value, 1.2);
  assert.ok(Math.abs(dreamUniforms.uDreamTint.value.x - 0xe0 / 255) < 0.002);
  // Oltre il limite: la luce si ferma, il velo non diventa bianco.
  setDreamStyle({ mode: 1, amount: 1, glow: 99, tint: 0xffffff });
  assert.equal(dreamUniforms.uDreamGlow.value, 1.5);
  // Spento: zero su tutto, anche la luce.
  const off = setDreamStyle(null);
  assert.deepEqual(off, { mode: 0, amount: 0, glow: 0 });
  assert.equal(dreamUniforms.uDreamAmount.value, 0);
  assert.equal(dreamUniforms.uDreamGlow.value, 0);
  assert.equal(dreamUniforms.uDreamTint.value.x, 1);
});

test('l’orologio del sogno è uno solo e non muove nulla', () => {
  const time = setDreamTime(12.5);
  assert.equal(time, 12.5);
  assert.equal(dreamUniforms.uDreamTime.value, 12.5);
  assert.equal(setDreamTime(Number.NaN), 0);
  assert.equal(setDreamTime(-4), 0);
});

test('main.js accende il sogno della lezione e lo spegne altrove', () => {
  const main = read('./src/main.js');
  assert.match(main, /import \{ applyDreamMood, bootSlotFor, bootsAfterPickup, bootsShownFor \} from '\.\/intro\.js';/);
  assert.match(main, /import \{ setDreamTime \} from '\.\/dream\.js';/);
  assert.match(main, /applyDreamMood\(def\);/);
  assert.match(main, /dreamClock \+= dt; setDreamTime\(dreamClock\);/);
  const intro = read('./src/intro.js');
  assert.match(intro, /export function applyDreamMood\(def\)/);
  assert.match(intro, /def\?\.tutorial === true && def\.dream \? def\.dream : null/);
  // Il sogno passa dal renderer retro, non da un secondo passaggio.
  assert.equal(count(main, 'new THREE.WebGLRenderer'), 1);
});

test('tre stivali nuovi e quattro lezioni: main.js non torna alla gemma unica', () => {
  const levels = read('./src/levels.js');
  assert.match(levels, /const INTRO_STYLES = \[/);
  assert.equal(count(levels, "bootAt: 'last'"), 4);
  assert.equal(levels.includes('INTRO_THEME'), false, 'la vecchia ambientazione unica è ancora lì');
});

console.log(`\n${passed} test sul sogno della zona 0 superati.`);
