import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import {
  BACKDROP_PALETTES, BACKDROP_WIDTH, BACKDROP_HEIGHT, BACKDROP_FPS, BACKDROP_MODES,
  BACKDROP_COLOR_LEVELS, BACKDROP_SKY_BANDS, Backdrop, backdropModeFor, backdropScreenFor,
  paintBackdrop,
} from './src/backdrop.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));

/** Un fotogramma completo del fondale, come lo vede il canvas. */
const frame = (options = {}) => {
  const data = new Uint8ClampedArray(BACKDROP_WIDTH * BACKDROP_HEIGHT * 4);
  paintBackdrop(data, options);
  return data;
};

const pixel = (data, x, y) => {
  const index = (y * BACKDROP_WIDTH + x) * 4;
  return [data[index], data[index + 1], data[index + 2], data[index + 3]];
};
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** I canali possono valere solo i sedici livelli della tavolozza. */
const LEVELS = new Set(Array.from({ length: BACKDROP_COLOR_LEVELS }, (_, k) => Math.round((k / (BACKDROP_COLOR_LEVELS - 1)) * 255)));

/** Canvas finto: solo quello che il fondale usa davvero. */
class FakeCanvas {
  constructor() {
    this.classes = new Set();
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      contains: (name) => this.classes.has(name),
    };
  }
}

/** Contesto 2D finto: crea il buffer e conta i disegni. */
function fakeContext() {
  const calls = { paints: 0, buffers: 0 };
  const context = {
    createImageData(width, height) {
      calls.buffers += 1;
      return { data: new Uint8ClampedArray(width * height * 4), width, height };
    },
    putImageData() { calls.paints += 1; },
    calls,
  };
  return context;
}

const makeBackdrop = (screen = null) => {
  const canvas = new FakeCanvas();
  const context = fakeContext();
  const backdrop = new Backdrop({ canvas, palettes: BACKDROP_PALETTES, createContext: () => context });
  if (screen) backdrop.show(screen);
  return { backdrop, canvas, context };
};

test('il fondale è pixel art: sedici livelli per canale, pixel opachi', () => {
  const data = frame();
  assert.equal(data.length, BACKDROP_WIDTH * BACKDROP_HEIGHT * 4);
  const unknown = new Set();
  for (let index = 0; index < data.length; index += 4) {
    for (let channel = 0; channel < 3; channel++) {
      if (!LEVELS.has(data[index + channel])) unknown.add(data[index + channel]);
    }
    assert.equal(data[index + 3], 255, 'ogni pixel è opaco');
  }
  assert.equal(unknown.size, 0, `colori fuori tavolozza: ${[...unknown].slice(0, 6).join(',')}`);
});

test('stesso istante, stesso disegno: il fondale è deterministico', () => {
  const a = frame({ time: 1.25 });
  const b = frame({ time: 1.25 });
  assert.deepEqual(Array.from(a), Array.from(b));
  const later = frame({ time: 2.5 });
  assert.notDeepEqual(Array.from(a), Array.from(later), 'il tempo deve cambiare il disegno');
});

test('cielo a bande piatte, nessuna sfumatura continua', () => {
  // Le colline arrivano a metà altezza: le prime cinquanta righe sono solo cielo.
  const data = frame();
  const column = 96;
  const colors = [];
  // Una riga per banda circa: 180 righe diviso dodici bande fa quindici righe a banda.
  for (let y = 0; y < 90; y++) if (y % 3 === 1) colors.push(pixel(data, column, y).slice(0, 3).join(','));
  const transitions = colors.reduce((count, color, index) => (index && color !== colors[index - 1] ? count + 1 : count), 0);
  assert.ok(transitions >= 3, `troppo uniforme: ${transitions} cambi`);
  assert.ok(transitions <= BACKDROP_SKY_BANDS, `sembra una sfumatura: ${transitions} cambi`);
  // In alto il cielo è azzurro: il blu batte il rosso.
  assert.ok(pixel(data, column, 2)[2] > pixel(data, column, 2)[0], 'il cielo in alto non è azzurro');
});

test('le colline stanno in basso e sono verdi', () => {
  const data = frame();
  const bottom = pixel(data, 160, BACKDROP_HEIGHT - 1);
  assert.ok(bottom[1] > bottom[0] && bottom[1] > bottom[2], `prato non verde: ${bottom.slice(0, 3)}`);
  // Il cielo sopra la cresta resta cielo anche al centro dell’immagine.
  const center = pixel(data, 160, 10);
  assert.ok(center[2] > center[1], `cielo sporcato dalle colline: ${center.slice(0, 3)}`);
  // Ogni colonna ha la sua cresta: il profilo non è una riga dritta.
  const crests = new Set();
  for (let x = 0; x < BACKDROP_WIDTH; x += 8) {
    for (let y = 60; y < BACKDROP_HEIGHT; y++) {
      const [r, g, b] = pixel(data, x, y);
      if (g > r && g > b) { crests.add(`${x}:${y}`); break; }
    }
  }
  const heights = new Set([...crests].map((entry) => entry.split(':')[1]));
  assert.ok(heights.size > 1, 'le due creste sono piatte');
});

test('scanline: una riga su tre è più scura, senza spezzare le bande', () => {
  const data = frame();
  let found = 0;
  for (let x = 0; x < 40; x++) {
    for (let y = 3; y < 40; y++) {
      if (y % 3 !== 0) continue;
      const dark = luma(pixel(data, x, y).slice(0, 3));
      const light = luma(pixel(data, x, y + 1).slice(0, 3));
      if (light > 0 && Math.abs(dark / light - 0.93) < 0.02) found++;
    }
  }
  assert.ok(found > 20, `scanline non riconoscibili: ${found}`);
});

test('vignettatura: i bordi sono più scuri del centro', () => {
  const data = frame();
  // Stessa riga, stessa banda, stessa scanline: cambia solo la distanza dal centro.
  assert.ok(luma(pixel(data, 0, 30).slice(0, 3)) < luma(pixel(data, 160, 30).slice(0, 3)), 'bordo non più scuro');
  assert.ok(luma(pixel(data, BACKDROP_WIDTH - 1, 30).slice(0, 3)) < luma(pixel(data, 160, 30).slice(0, 3)));
});

test('flashback seppia e console verde: due trattamenti distinti', () => {
  const shader = frame({ mode: BACKDROP_MODES.shader });
  const flashback = frame({ mode: BACKDROP_MODES.flashback });
  const consoleFrame = frame({ mode: BACKDROP_MODES.console });
  assert.notDeepEqual(Array.from(flashback), Array.from(shader));
  assert.notDeepEqual(Array.from(consoleFrame), Array.from(shader));

  const mean = (data) => {
    const sum = [0, 0, 0];
    let count = 0;
    for (let index = 0; index < data.length; index += 4) {
      sum[0] += data[index]; sum[1] += data[index + 1]; sum[2] += data[index + 2];
      count++;
    }
    return sum.map((value) => value / count);
  };
  const sepia = mean(flashback);
  assert.ok(sepia[0] > sepia[2], `flashback non caldo: ${sepia.map(Math.round)}`);
  const term = mean(consoleFrame);
  assert.ok(term[1] > term[0] && term[1] > term[2], `terminale non verde: ${term.map(Math.round)}`);
  assert.ok(luma(term) < 90, `terminale troppo chiaro: ${luma(term).toFixed(0)}`);
});

test('il pulviscolo è raro e non copre il disegno', () => {
  const data = frame({ time: 3 });
  let dust = 0;
  for (let y = 0; y < 90; y++) {
    for (let x = 0; x < BACKDROP_WIDTH; x++) {
      const [r, g, b] = pixel(data, x, y);
      if (r > 200 && g > 180 && b < 110) dust++;
    }
  }
  const share = dust / (BACKDROP_WIDTH * 90);
  assert.ok(dust > 0, 'manca il pulviscolo');
  assert.ok(share < 0.02, `pulviscolo troppo fitto: ${(share * 100).toFixed(1)}%`);
});

test('ogni stato sa che sfondo vuole, e salvataggi preferisce la scena vera', () => {
  assert.equal(backdropScreenFor('codex'), 'shader');
  assert.equal(backdropScreenFor('credits'), 'flashback');
  assert.equal(backdropScreenFor('console'), 'console');
  assert.equal(backdropScreenFor('saves', { hasWorld: true }), null, 'con un mondo si guarda il mondo');
  assert.equal(backdropScreenFor('saves', { hasWorld: false }), 'shader');
  assert.equal(backdropScreenFor('paused', { hasWorld: true }), null);
  assert.equal(backdropScreenFor('paused', { hasWorld: false }), 'shader');
  for (const state of ['collection', 'menu', 'play', 'cinema', 'gameover', 'complete', 'minigame']) {
    assert.equal(backdropScreenFor(state, { hasWorld: true }), null, state);
  }
  assert.equal(backdropModeFor('codex'), 0);
  assert.equal(backdropModeFor('credits'), 1);
  assert.equal(backdropModeFor('console'), 2);
  assert.equal(backdropModeFor('menu'), null);
});

test('il canvas nasce a 320×180 e resta alla stessa risoluzione logica', () => {
  const { backdrop, context } = makeBackdrop();
  assert.equal(backdrop.ok, true);
  assert.equal(context.calls.buffers, 1, 'un solo buffer per tutta la partita');
  assert.equal(backdrop.image.width, BACKDROP_WIDTH);
  assert.equal(backdrop.image.height, BACKDROP_HEIGHT);
  assert.equal(BACKDROP_WIDTH / BACKDROP_HEIGHT, 16 / 9);
});

test('mostrare un pannello accende la classe e disegna subito', () => {
  const { backdrop, canvas, context } = makeBackdrop();
  assert.equal(canvas.classes.has('on'), false);
  assert.equal(backdrop.show('codex'), true);
  assert.equal(canvas.classes.has('on'), true);
  assert.equal(backdrop.screen, 'codex');
  assert.equal(context.calls.paints, 1, 'il primo fotogramma non aspetta il loop');
  assert.equal(backdrop.palette.sky0, '#8fd0ff');
  // Stesso pannello due volte: nessun ridisegno inutile.
  backdrop.show('codex');
  assert.equal(context.calls.paints, 1);
});

test('cambiare pannello cambia palette e riparte dal tempo zero', () => {
  const { backdrop, context } = makeBackdrop('codex');
  backdrop.update(0.4);
  assert.ok(backdrop.clock > 0);
  const paints = context.calls.paints;
  backdrop.show('flashback');
  assert.equal(backdrop.clock, 0, 'ogni pannello riparte da zero');
  assert.equal(backdrop.palette.sky0, '#c8b18a');
  assert.ok(context.calls.paints > paints, 'il cambio di pannello disegna');
  backdrop.show('console');
  assert.equal(backdrop.palette.accent, '#6bff8a');
});

test('il tempo avanza a scatti: dodici disegni al secondo, non uno per frame', () => {
  const { backdrop, context } = makeBackdrop('codex');
  const start = context.calls.paints;
  for (let i = 0; i < 60; i++) backdrop.update(1 / 60);
  const drawn = context.calls.paints - start;
  assert.ok(drawn >= BACKDROP_FPS - 2 && drawn <= BACKDROP_FPS + 2, `disegni in un secondo: ${drawn}`);
  assert.ok(backdrop.clock >= 0.9, `tempo: ${backdrop.clock}`);
});

test('un dt enorme non fa saltare l’animazione', () => {
  const { backdrop } = makeBackdrop('credits');
  backdrop.update(30);
  assert.ok(backdrop.clock <= 0.25, `clock: ${backdrop.clock}`);
});

test('a pannello chiuso non si disegna nulla', () => {
  const { backdrop, canvas, context } = makeBackdrop('credits');
  const before = context.calls.paints;
  assert.equal(backdrop.hide(), true);
  assert.equal(canvas.classes.has('on'), false);
  backdrop.update(1);
  assert.equal(context.calls.paints, before, 'con il pannello chiuso il fondale è fermo');
  assert.equal(backdrop.hide(), false, 'la seconda chiusura non è un evento');
  assert.equal(backdrop.update(1), -1);
});

test('senza canvas 2D il pannello resta vivo, solo senza fondale', () => {
  const canvas = new FakeCanvas();
  const failing = new Backdrop({ canvas, createContext: () => null });
  assert.equal(failing.ok, false);
  assert.equal(failing.show('codex'), false);
  assert.equal(failing.update(0.2), -1);
  assert.equal(canvas.classes.has('on'), false);
  // Un contesto che esplode non lascia il fondale a metà.
  const broken = new Backdrop({ canvas: new FakeCanvas(), createContext: () => { throw new Error('no canvas'); } });
  assert.equal(broken.ok, false);
  assert.equal(broken.context, null);
});

test('un disegno rotto spegne il fondale e si può riprovare', () => {
  const canvas = new FakeCanvas();
  const context = fakeContext();
  context.putImageData = () => { throw new Error('contesto perso'); };
  const backdrop = new Backdrop({ canvas, createContext: () => context });
  assert.equal(backdrop.ok, true);
  assert.throws(() => backdrop.show('codex'), /perso/);
  // La difesa sta nel loop, qui si verifica che il reset riparta pulito.
  assert.equal(backdrop.dispose(), false);
  assert.equal(backdrop.ok, false);
  assert.equal(canvas.classes.has('on'), false);
  const fresh = makeBackdrop('codex');
  assert.equal(fresh.backdrop.ok, true);
});

test('il fondale non consuma un contesto WebGL: è Canvas 2D', () => {
  const source = read('./src/backdrop.js');
  assert.equal(source.includes('WebGLRenderer'), false, 'il fondale non deve aprire un contesto WebGL');
  assert.equal(/from 'three'/.test(source), false, 'il fondale non deve importare three');
  assert.equal(/ShaderMaterial|gl_FragColor|gl_Position/.test(source), false, 'niente GLSL da compilare');
  assert.match(source, /getContext\('2d'/);
  assert.match(source, /createImageData/);
  assert.match(source, /putImageData/);
  // Il segno che la pagina tiene due contesti WebGL, non tre.
  const viewer = read('./src/panel-viewer.js');
  assert.match(viewer, /new THREE\.WebGLRenderer/);
  const main = read('./src/main.js');
  assert.equal((main.match(/new THREE\.WebGLRenderer/g) || []).length, 1, 'un solo renderer nel gioco');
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
  // Senza canvas 2D i pannelli restano leggibili: fondo statico, non nero.
  assert.match(source, /document\.body\.classList\.add\('no-backdrop'\)/);
  assert.match(css, /\.no-backdrop #codex, \.no-backdrop #credits/);
});

test('il modello della raccolta gira anche se il fondale si rompe', () => {
  const source = read('./src/main.js');
  const codex = source.indexOf('ui.updatePanelModel(dt)');
  const show = source.indexOf('backdrop.show(backdropScreen)');
  assert.ok(codex > 0 && show > 0, 'mancano le due chiamate nel loop');
  assert.ok(codex < show, 'il visore va aggiornato prima del fondale');
  // Il fondale è dentro un try/catch che lo spegne una volta sola.
  const block = source.slice(show - 400, show + 400);
  assert.match(block, /try \{/);
  assert.match(block, /catch \(error\)/);
  assert.match(block, /backdropOff = true/);
  assert.match(block, /backdrop\.dispose\(\)/);
  assert.match(block, /if \(!backdropOff\)/);
});

test('gli stili danno un fondo a ogni pannello, senza coprire la scena', () => {
  const css = read('./src/style.css');
  assert.match(css, /#backdrop \{[^}]*position: fixed/);
  assert.match(css, /#backdrop \{[^}]*image-rendering: pixelated/);
  assert.match(css, /#backdrop\.on \{ display: block; \}/);
  // Il fondale non deve rubare i click ai pannelli che stanno sopra.
  assert.match(css, /#backdrop \{[^}]*pointer-events: none/);
  // Pannelli col fondale: velo leggero, il fondale è già scuro.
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
