// Shader del sogno della zona 0: si controlla quello che una GPU direbbe solo
// compilando, cioè che il codice GLSL sia coerente (uniformi dichiarate, graffe
// chiuse, nessun include nel frammento) e che il resto della pipeline non
// cambi quando il sogno è spento.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  DREAM_FRAGMENT, DREAM_WAVE_VERTEX, DREAM_WAVE_MAX,
  dreamUniforms, dreamWaveUniforms,
  setDreamStyle, setDreamTime, clampDreamAmount, clampDreamMode, clampDreamWave,
} from './src/dream.js';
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

test('l’onda dei vertici sta nel vertex shader e non tocca il frammento', () => {
  balanced(DREAM_WAVE_VERTEX, 'DREAM_WAVE_VERTEX');
  const code = stripComments(DREAM_WAVE_VERTEX);
  assert.ok(code.includes('mvPosition'), 'serve la posizione in vista di project_vertex');
  assert.ok(code.includes('gl_Position.w'), 'lo spostamento deve essere indipendente dalla profondità');
  assert.ok(code.includes('uDreamWaveAmp > 0.0001'), 'senza guardia il costo è su ogni vertice di ogni tappa');
  const used = new Set(code.match(/\buDream[A-Za-z]*/g) || []);
  assert.deepEqual([...used].sort(), Object.keys(dreamWaveUniforms).sort());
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

test('intensità, modo e lente restano nei limiti dichiarati', () => {
  assert.equal(clampDreamAmount(2), 1);
  assert.equal(clampDreamAmount(-3), 0);
  assert.equal(clampDreamAmount(Number.NaN), 0);
  assert.equal(clampDreamMode(2.6), 3);
  assert.equal(clampDreamMode(-1), 0);
  assert.equal(clampDreamMode(9), 3);
  assert.equal(clampDreamWave(9), 2.5);
  assert.equal(clampDreamWave(-1), 0);
});

test('accendere e spegnere il sogno non lascia residui', () => {
  setDreamStyle({ mode: 3, amount: 0.7, wave: 1.6, tint: 0xc8b0ff });
  assert.equal(dreamUniforms.uDreamAmount.value, 0.7);
  assert.equal(dreamUniforms.uDreamMode.value, 3);
  assert.equal(dreamUniforms.uDreamWave.value, 1.6);
  assert.ok(Math.abs(dreamUniforms.uDreamTint.value.x - 0xc8 / 255) < 0.002);
  assert.ok(Math.abs(dreamWaveUniforms.uDreamWaveAmp.value - 1.6 * DREAM_WAVE_MAX) < 1e-9);
  // Oltre il limite: la lente si ferma, il vertice non si sposta all'infinito.
  setDreamStyle({ mode: 1, amount: 1, wave: 99, tint: 0xffffff });
  assert.equal(dreamUniforms.uDreamWave.value, 2.5);
  assert.equal(dreamWaveUniforms.uDreamWaveAmp.value, 2.5 * DREAM_WAVE_MAX);
  // Spento: zero su tutto, anche l'onda dei vertici.
  const off = setDreamStyle(null);
  assert.deepEqual(off, { mode: 0, amount: 0, wave: 0 });
  assert.equal(dreamUniforms.uDreamAmount.value, 0);
  assert.equal(dreamUniforms.uDreamWave.value, 0);
  assert.equal(dreamWaveUniforms.uDreamWaveAmp.value, 0);
  assert.equal(dreamUniforms.uDreamTint.value.x, 1);
});

test('l’orologio del sogno è uno solo per frammento e vertici', () => {
  const time = setDreamTime(12.5);
  assert.equal(time, 12.5);
  assert.equal(dreamUniforms.uDreamTime.value, 12.5);
  assert.equal(dreamWaveUniforms.uDreamWaveTime.value, 12.5);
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
