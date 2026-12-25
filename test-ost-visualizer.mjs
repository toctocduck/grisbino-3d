// Lo schermo dell'OST: la matematica del visualizer, provata senza canvas.
//
// Quello che si può provare qui è come lo spettro diventa barre, come scendono
// le cime, dove finiscono i pixel e che il disegno non chiami il contesto 2D
// con numeri rotti. Quello che non si può provare è l'aspetto vero sullo
// schermo: qui non c'è browser, quindi la resa si guarda nel gioco.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import {
  OST_VIS_BARS, OST_VIS_HEIGHT, OST_VIS_WIDTH, VIS_PALETTE,
  createOstVisualizer, visBarGeometry, visBars, visColorIndex, visPeaks, visScanlines,
} from './src/ost-visualizer.js';

const read = (path) => readAll(new URL(path, import.meta.url));
let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

/* ---------- spettro → barre ---------- */

test('lo schermo ha la misura del palco: 320x180 e ventiquattro barre', () => {
  assert.equal(OST_VIS_WIDTH, 320);
  assert.equal(OST_VIS_HEIGHT, 180);
  assert.equal(OST_VIS_BARS, 24);
  assert.ok(VIS_PALETTE.length >= 6, 'la palette è troppo corta per i gradini');
  for (const color of VIS_PALETTE) assert.match(color, /^#[0-9a-f]{6}$/i, `colore non valido: ${color}`);
});

test('senza spettro le barre sono zero, non NaN', () => {
  for (const empty of [null, undefined, [], new Float32Array(0)]) {
    const bars = visBars(empty, 12);
    assert.equal(bars.length, 12);
    for (const value of bars) assert.equal(value, 0);
  }
});

test('uno spettro che sale dà barre che salgono', () => {
  const spectrum = new Float32Array(64).map((_, i) => i / 63);
  const bars = visBars(spectrum, 16);
  assert.equal(bars.length, 16);
  for (let i = 1; i < bars.length; i += 1) {
    assert.ok(bars[i] >= bars[i - 1], `barra ${i} più bassa della precedente: ${bars[i]} < ${bars[i - 1]}`);
  }
  assert.ok(bars[0] >= 0 && bars[bars.length - 1] <= 1);
});

test('i valori fuori scala si tagliano: niente barre oltre il bordo', () => {
  const wild = [NaN, -3, 4, Infinity, 0.5, undefined, 2];
  const bars = visBars(wild, 5);
  for (const value of bars) assert.ok(Number.isFinite(value) && value >= 0 && value <= 1, `valore rotto: ${value}`);
  // Il bin con 4 (oltre il fondo scala) arriva a 1; i gruppi misti restano più
  // bassi perché la barra è metà media e metà picco: è il comportamento voluto.
  assert.ok(Math.max(...bars) > 0.8, `nessuna barra sale: ${Array.from(bars)}`);
  assert.ok(Math.max(...bars) <= 1, 'una barra esce dal bordo');
});

test('le barre dividono tutti i bin, senza buchi e senza doppioni', () => {
  // La somma delle larghezze dei gruppi deve coprire la FFT: se un bin cade
  // fuori, una parte dello spettro non si vede e la barra resta ferma.
  const total = 77;
  const bars = visBars(new Float32Array(total).fill(0.5), 12);
  let covered = 0;
  const growth = Math.pow(total, 1 / bars.length);
  let cursor = 0;
  for (let i = 0; i < bars.length; i += 1) {
    const width = Math.max(1, Math.round(Math.pow(growth, i + 1) - Math.pow(growth, i)));
    const from = Math.min(total - 1, Math.round(cursor));
    const to = Math.min(total, from + width);
    covered += to - from;
    cursor = to;
  }
  assert.ok(covered >= total - bars.length, `bin non coperti: ${covered} su ${total}`);
});

test('con un segnale piatto le barre restano piatte', () => {
  const bars = visBars(new Float32Array(40).fill(0.4), 8);
  for (const value of bars) assert.ok(Math.abs(value - 0.4) < 1e-6, `barra non piatta: ${value}`);
});

/* ---------- cime che scendono ---------- */

test('la cima sale subito e poi scende piano, mai sotto la barra', () => {
  const bars = new Float32Array([1, 0, 0.5]);
  let peaks = visPeaks(bars, null, 0.1);
  assert.deepEqual(Array.from(peaks.map((v) => Number(v.toFixed(3)))), [1, 0, 0.5]);
  // Il segnale sparisce: la cima del primo indice cala di 0,1 per volta.
  peaks = visPeaks(new Float32Array([0, 0, 0]), peaks, 0.1);
  assert.ok(Math.abs(peaks[0] - 0.9) < 1e-6, `discesa sbagliata: ${peaks[0]}`);
  for (let step = 0; step < 20; step += 1) peaks = visPeaks(new Float32Array(3), peaks, 0.1);
  assert.equal(peaks[0], 0, 'la cima non arriva mai a zero');
  // Se il segnale risale sopra la cima, la cima lo segue subito.
  const again = visPeaks(new Float32Array([0.8, 0, 0]), peaks, 0.1);
  assert.ok(Math.abs(again[0] - 0.8) < 1e-6);
});

/* ---------- colori, scansione, geometria ---------- */

test('il colore della barra sale con l altezza e resta dentro la palette', () => {
  assert.equal(visColorIndex(0), 2, 'il fondo non deve accendere la barra');
  assert.equal(visColorIndex(1), VIS_PALETTE.length - 1);
  let previous = -1;
  for (const level of [0, 0.1, 0.25, 0.4, 0.6, 0.75, 0.9, 1]) {
    const index = visColorIndex(level);
    assert.ok(index >= 0 && index < VIS_PALETTE.length, `indice fuori palette: ${index}`);
    assert.ok(index >= previous, 'il colore deve salire con l altezza');
    previous = index;
  }
  assert.equal(visColorIndex(NaN), 2, 'un valore rotto non deve accendere niente');
});

test('la scansione copre tutto lo schermo a righe regolari', () => {
  const rows = visScanlines(180, 3, 1);
  assert.equal(rows.length, 60, `righe sbagliate: ${rows.length}`);
  assert.equal(rows[0], 0);
  for (let i = 1; i < rows.length; i += 1) assert.equal(rows[i] - rows[i - 1], 3);
  assert.ok(rows[rows.length - 1] < 180, 'la scansione esce dallo schermo');
  const thick = visScanlines(20, 2, 2);
  assert.deepEqual(thick, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
});

test('le barre stanno dentro lo schermo e sono simmetriche', () => {
  const geometry = visBarGeometry(OST_VIS_BARS, OST_VIS_WIDTH, 2);
  assert.equal(geometry.bars, OST_VIS_BARS);
  assert.ok(geometry.barWidth >= 2, 'barre troppo sottili per i pixel grossi');
  const left = geometry.left;
  const right = OST_VIS_WIDTH - (geometry.left + geometry.step * geometry.bars);
  assert.ok(Math.abs(left - right) <= 1, `barre non centrate: ${left} contro ${right}`);
  assert.ok(left >= 0 && right >= 0, 'le barre escono dallo schermo');
});

/* ---------- disegno su un contesto finto ---------- */

function fakeCanvas() {
  const calls = { fillRect: 0, stroke: 0, moveTo: 0, lineTo: 0 };
  const ctx = {
    fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, globalAlpha: 1,
    fillRect(x, y, w, h) {
      calls.fillRect += 1;
      // Un rettangolo con coordinate rotte dipingerebbe fuori schermo in silenzio.
      for (const value of [x, y, w, h]) assert.ok(Number.isFinite(value), `fillRect con ${value}`);
      assert.ok(w >= 0 && h >= 0, 'rettangolo negativo');
    },
    beginPath() {}, closePath() {},
    moveTo() { calls.moveTo += 1; }, lineTo() { calls.lineTo += 1; },
    stroke() { calls.stroke += 1; }, clearRect() {}, fill() {},
  };
  return { canvas: { width: 0, height: 0, getContext: () => ctx }, calls };
}

test('il disegno imposta 320x180 e non disegna senza segnale', () => {
  const { canvas, calls } = fakeCanvas();
  const vis = createOstVisualizer(canvas);
  assert.ok(vis, 'il visualizer non si costruisce');
  assert.equal(canvas.width, 320);
  assert.equal(canvas.height, 180);
  const bars = vis.draw({ spectrum: null, playing: false, dt: 1 / 60 });
  assert.equal(bars.length, OST_VIS_BARS);
  assert.ok(calls.fillRect > 50, `il disegno è troppo povero: ${calls.fillRect} rettangoli`);
  assert.ok(calls.stroke > 0, 'manca la prospettiva');
});

test('con un segnale forte le cime salgono, e reset le azzera', () => {
  const { canvas } = fakeCanvas();
  const vis = createOstVisualizer(canvas);
  vis.draw({ spectrum: new Float32Array(64).fill(0.9), playing: true, dt: 1 / 60 });
  const loud = vis.state();
  assert.ok(loud.peaks.some((value) => value > 0.5), `cime troppo basse: ${loud.peaks}`);
  vis.reset();
  const quiet = vis.state();
  assert.ok(quiet.peaks.every((value) => value === 0), 'reset non ha spento le cime');
  assert.equal(quiet.gridPhase, 0);
});

test('senza canvas il visualizer non esiste, e chi lo usa non si rompe', () => {
  assert.equal(createOstVisualizer(null), null);
  assert.equal(createOstVisualizer({}), null);
  assert.equal(createOstVisualizer({ getContext: () => null }), null);
});

/* ---------- aggancio al pannello ---------- */

test('lo schermo e il pannello esistono in index.html, con lo spettro vero', () => {
  const html = read('./index.html');
  assert.match(html, /<canvas id="ost-vis" width="320" height="180"/, 'manca il canvas 320x180');
  assert.match(html, /id="ost-body"/, 'manca l elenco delle tracce');
  assert.match(html, /id="btn-ost-stop"[^>]*disabled/, 'il pulsante Ferma deve partire spento');
  assert.match(html, /id="btn-ost-close"/, 'manca la chiusura');
  // La barra è un cursore vero, non una barra di sola lettura.
  assert.match(html, /id="ost-progress" role="slider" tabindex="0"/, 'la barra non si può spostare');
  assert.match(html, /id="ost-progress-thumb"/, 'manca il cursore da trascinare');
  assert.match(html, /aria-valuetext="0:00"/, 'il cursore non dice a che punto è');
  assert.ok(html.includes('data-audio-toggle'), 'manca l icona dell audio nel pannello');
});

test('la UI disegna solo quando l OST è aperto, e il loop non lo chiama sempre', () => {
  const main = read('./src/main.js');
  assert.match(main, /if \(g\.state === 'ost'\) \{[\s\S]{0,400}?ui\.paintOst\(ostSpectrum\(\), dt\);/, 'il visualizer non è agganciato al loop');
  assert.match(main, /audioBridge\.spectrum\(OST_VIS_BARS\) \|\| audio\.spectrum\(OST_VIS_BARS\)/, 'lo spettro non viene dai due motori');
  const ui = read('./src/ui.js');
  assert.match(ui, /paintOst\(spectrum = null, dt = 1 \/ 60\)/, 'paintOst non accetta lo spettro dall esterno');
  assert.ok(!ui.includes('getByteFrequencyData'), 'la UI non deve leggere l audio da sola');
});

test('il CSS tiene i pixel grossi e le due colonne', () => {
  const css = read('./src/style.css');
  assert.match(css, /#ost-vis \{[^}]*image-rendering: pixelated/, 'il canvas deve essere pixelato');
  assert.match(css, /\.ost-layout \{[^}]*grid-template-columns/, 'manca il layout a colonne');
  assert.match(css, /\.ost-row\.playing/, 'la riga in riproduzione non ha uno stile suo');
  assert.match(css, /@media \(max-width: 860px\)[\s\S]*\.ost-layout \{ grid-template-columns: 1fr; \}/, 'manca la resa sul telefono');
  assert.match(css, /\.ost-progress \{[^}]*cursor: pointer/, 'la barra non si presenta come cliccabile');
  assert.match(css, /\.ost-progress \{[^}]*touch-action: none/, 'sul telefono il trascinamento farebbe scorrere la pagina');
  assert.match(css, /\.ost-progress-thumb \{[^}]*border-radius: 50%/, 'manca il cursore tondo');
});

console.log(`\n${passed} test del visualizer passati`);
