import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BACKDROP_FRAGMENT_SHADER, BACKDROP_VERTEX_SHADER, BACKDROP_PALETTES,
  BACKDROP_WIDTH, BACKDROP_HEIGHT, BACKDROP_FPS, BACKDROP_MODES, BACKDROP_COLOR_LEVELS,
  Backdrop, backdropScreenFor, backdropModeFor,
} from './src/backdrop.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

/** Canvas finto: solo quello che il fondale usa davvero. */
class FakeCanvas {
  constructor() { this.classes = new Set(); this.classList = { add: (c) => this.classes.add(c), remove: (c) => this.classes.delete(c), contains: (c) => this.classes.has(c) }; }
}

/** Renderer finto: conta i disegni e registra la dimensione richiesta. */
function fakeRenderer() {
  const calls = { renders: 0, sizes: [] };
  const renderer = {
    setPixelRatio() {}, setSize(width, height) { calls.sizes.push([width, height]); },
    render() { calls.renders += 1; }, dispose() {}, calls,
  };
  return renderer;
}

const makeBackdrop = (screen = null) => {
  const canvas = new FakeCanvas();
  const renderer = fakeRenderer();
  const backdrop = new Backdrop({ canvas, palettes: BACKDROP_PALETTES, createRenderer: () => renderer });
  if (screen) backdrop.show(screen);
  return { backdrop, canvas, renderer };
};

test('lo shader del fondale è pixel art: nessun campione, colore quantizzato', () => {
  const fragment = BACKDROP_FRAGMENT_SHADER;
  assert.match(BACKDROP_VERTEX_SHADER, /void main\(\)/);
  assert.match(fragment, /void main\(\)/);
  assert.match(fragment, /gl_FragColor = vec4/);
  assert.equal(fragment.includes('texture2D'), false, 'il fondale non campiona immagini');
  assert.equal(fragment.includes('#version'), false, 'ShaderMaterial non vuole il preambolo');
  for (const uniform of ['uTime', 'uMode', 'uResolution', 'uSky0', 'uSky1', 'uHill', 'uGround', 'uInk', 'uAccent']) {
    assert.ok(fragment.includes(`uniform`) && fragment.includes(uniform), uniform);
  }
  // La griglia dei pixel e la quantizzazione sono il patto con lo stile PS1.
  assert.match(fragment, /floor\(vUv \* grid\)/);
  assert.ok(fragment.includes(`floor(color * ${(BACKDROP_COLOR_LEVELS - 1).toFixed(1)}`), 'manca la quantizzazione');
  assert.match(fragment, /mod\(px\.y, 3\.0\)/, 'mancano le scanline');
  // Nomi che i compilatori GLSL trattano come parole riservate o ambigue.
  assert.equal(/\b(near|far|input|output|sample|active)\b/.test(fragment), false, 'identificatore riservato');
  // Parentesi bilanciate: un errore qui spegnerebbe il fondale senza avvisi.
  const open = (fragment.match(/\{/g) || []).length, close = (fragment.match(/\}/g) || []).length;
  assert.equal(open, close, `graffe: ${open}/${close}`);
  const paren = (fragment.match(/\(/g) || []).length, parenClose = (fragment.match(/\)/g) || []).length;
  assert.equal(paren, parenClose, `parentesi: ${paren}/${parenClose}`);
});

test('tre modi distinti: cielo, flashback seppia, console verde', () => {
  assert.deepEqual(Object.keys(BACKDROP_MODES), ['shader', 'flashback', 'console']);
  assert.equal(BACKDROP_MODES.shader, 0);
  assert.equal(BACKDROP_MODES.flashback, 1);
  assert.equal(BACKDROP_MODES.console, 2);
  assert.ok(BACKDROP_FRAGMENT_SHADER.includes('uMode > 0.5 && uMode < 1.5'), 'manca il ramo flashback');
  assert.ok(BACKDROP_FRAGMENT_SHADER.includes('uMode > 1.5'), 'manca il ramo console');
  for (const [name, palette] of Object.entries(BACKDROP_PALETTES)) {
    for (const key of ['sky0', 'sky1', 'hill', 'ground', 'ink', 'accent']) {
      assert.match(palette[key], /^#[0-9a-f]{6}$/, `${name}.${key}`);
    }
    if (name !== 'shader') assert.notDeepEqual(palette, BACKDROP_PALETTES.shader, `${name} ricopia la palette base`);
  }
});

test('ogni stato sa che sfondo vuole, e salvataggi preferisce la scena vera', () => {
  assert.equal(backdropScreenFor('codex'), 'shader');
  assert.equal(backdropScreenFor('credits'), 'flashback');
  assert.equal(backdropScreenFor('console'), 'console');
  assert.equal(backdropScreenFor('saves', { hasWorld: true }), null, 'con un mondo si guarda il mondo');
  assert.equal(backdropScreenFor('saves', { hasWorld: false }), 'shader');
  assert.equal(backdropScreenFor('paused', { hasWorld: true }), null);
  assert.equal(backdropScreenFor('paused', { hasWorld: false }), 'shader');
  // La collezione e il menu non usano il canvas: uno ha il CSS, l'altro l'illustrazione.
  for (const state of ['collection', 'menu', 'play', 'cinema', 'gameover', 'complete', 'minigame', 'codex']) {
    if (state === 'codex') continue;
    assert.equal(backdropScreenFor(state, { hasWorld: true }), null, state);
  }
  assert.equal(backdropModeFor('codex'), 0);
  assert.equal(backdropModeFor('credits'), 1);
  assert.equal(backdropModeFor('console'), 2);
  assert.equal(backdropModeFor('menu'), null);
});

test('il canvas nasce a 320×180 e resta alla stessa risoluzione logica', () => {
  const { renderer } = makeBackdrop();
  assert.deepEqual(renderer.calls.sizes[0], [BACKDROP_WIDTH, BACKDROP_HEIGHT]);
  assert.equal(BACKDROP_WIDTH / BACKDROP_HEIGHT, 16 / 9);
});

test('mostrare un pannello accende la classe e disegna subito', () => {
  const { backdrop, canvas, renderer } = makeBackdrop();
  assert.equal(canvas.classes.has('on'), false);
  assert.equal(backdrop.show('codex'), true);
  assert.equal(canvas.classes.has('on'), true);
  assert.equal(backdrop.screen, 'codex');
  assert.equal(renderer.calls.renders, 1, 'il primo fotogramma non aspetta il loop');
  assert.deepEqual(backdrop.material.uniforms.uMode.value, BACKDROP_MODES.shader);
  assert.equal(backdrop.palette.sky0, '#8fd0ff');
  // Stesso pannello due volte: nessun ridisegno inutile.
  const before = renderer.calls.renders;
  backdrop.show('codex');
  assert.equal(renderer.calls.renders, before);
});

test('cambiare pannello cambia palette e riparte dal tempo zero', () => {
  const { backdrop } = makeBackdrop('codex');
  backdrop.update(0.4);
  const later = backdrop.clock;
  assert.ok(later > 0);
  backdrop.show('flashback');
  assert.equal(backdrop.clock, 0, 'ogni pannello riparte da zero');
  assert.equal(backdrop.material.uniforms.uMode.value, BACKDROP_MODES.flashback);
  assert.equal(backdrop.palette.sky0, '#c8b18a');
  backdrop.show('console');
  assert.equal(backdrop.material.uniforms.uMode.value, BACKDROP_MODES.console);
  assert.equal(backdrop.palette.accent, '#6bff8a');
});

test('il tempo avanza a scatti: dodici disegni al secondo, non uno per frame', () => {
  const { backdrop, renderer } = makeBackdrop('codex');
  const start = renderer.calls.renders;
  for (let i = 0; i < 60; i++) backdrop.update(1 / 60);
  const drawn = renderer.calls.renders - start;
  assert.ok(drawn >= BACKDROP_FPS - 2 && drawn <= BACKDROP_FPS + 2, `disegni in un secondo: ${drawn}`);
  assert.ok(backdrop.material.uniforms.uTime.value >= 0.9, `tempo: ${backdrop.material.uniforms.uTime.value}`);
});

test('un dt enorme non fa saltare l’animazione', () => {
  const { backdrop } = makeBackdrop('credits');
  backdrop.update(30);
  assert.ok(backdrop.clock <= 0.25, `clock: ${backdrop.clock}`);
  assert.ok(backdrop.material.uniforms.uTime.value <= 0.25);
});

test('a pannello chiuso non si disegna nulla', () => {
  const { backdrop, canvas, renderer } = makeBackdrop('credits');
  const before = renderer.calls.renders;
  assert.equal(backdrop.hide(), true);
  assert.equal(canvas.classes.has('on'), false);
  backdrop.update(1);
  assert.equal(renderer.calls.renders, before, 'con il pannello chiuso il fondale è fermo');
  assert.equal(backdrop.hide(), false, 'la seconda chiusura non è un evento');
  assert.equal(backdrop.update(1), -1);
});

test('senza WebGL il pannello resta vivo, solo senza fondale', () => {
  const canvas = new FakeCanvas();
  const failing = new Backdrop({ canvas, createRenderer: () => { throw new Error('no webgl'); } });
  assert.equal(failing.ok, false);
  assert.equal(failing.show('codex'), false);
  assert.equal(failing.update(0.2), -1);
  assert.equal(canvas.classes.has('on'), false);
});

test('la pagina ha il canvas del fondale e lo collega agli stati giusti', () => {
  const html = read('./index.html');
  assert.ok(html.includes('id="backdrop"'), 'manca #backdrop');
  assert.ok(html.includes('aria-hidden="true"') && html.indexOf('id="backdrop"') < html.indexOf('id="menu"'), 'il fondale sta sotto i pannelli');
  const source = read('./src/main.js');
  const css = read('./src/style.css');
  assert.match(source, /import \{ Backdrop, backdropScreenFor \} from '\.\/backdrop\.js';/);
  assert.match(source, /new Backdrop\(\{ canvas: document\.getElementById\('backdrop'\) \}\)/);
  assert.match(source, /backdrop\.show\(backdropScreen\)/);
  assert.match(source, /backdrop\.update\(dt\)/);
  // La scena continua a girare dietro pausa e salvataggi: la camera non si ferma.
  assert.match(source, /function driftPanelCamera\(dt\)/);
  assert.match(source, /g\.state === 'paused' \|\| g\.state === 'saves'/);
  // Senza WebGL i pannelli restano leggibili: fondo statico, non nero.
  assert.match(source, /document\.body\.classList\.add\('no-backdrop'\)/);
  assert.match(css, /\.no-backdrop #codex, \.no-backdrop #credits/);
});

test('gli stili danno un fondo a ogni pannello, senza coprire la scena', () => {
  const css = read('./src/style.css');
  assert.match(css, /#backdrop \{[^}]*position: fixed/);
  assert.match(css, /#backdrop \{[^}]*image-rendering: pixelated/);
  assert.match(css, /#backdrop\.on \{ display: block; \}/);
  // Il fondale non deve rubare i click ai pannelli che stanno sopra.
  assert.match(css, /#backdrop \{[^}]*pointer-events: none/);
  // Pannelli col fondale shader: velo leggero, il fondale è già scuro.
  assert.match(css, /#codex, #credits, #cheat-console \{[^}]*background: rgba\(10, 7, 16, \.34\)/);
  // Pannelli con la scena 3D: trasparenti abbastanza da vederla girare.
  assert.match(css, /#saves \{[^}]*background: rgba\(12, 9, 18, \.34\)/);
  assert.match(css, /#pause \{[^}]*background: rgba\(24, 16, 24, \.74\)/);
  // Collezionabili: pixel art animata in CSS, senza canvas.
  assert.match(css, /#collection\.overlay \{[^}]*animation: collection-scroll/);
  assert.match(css, /@keyframes collection-scroll/);
  // Il racconto ha il flashback sopra la pixel art.
  assert.match(css, /\.cinema-art::after \{[^}]*flashback-grain/);
  assert.match(css, /@keyframes flashback-grain/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*collection-scroll/);
});

console.log(`\n${passed} test sul fondale animato superati`);
