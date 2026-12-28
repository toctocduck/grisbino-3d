// Gli angoli di tutto il sito: due livelli e nient'altro.
//
// `--r-panel` per la superficie di un dialogo o di un pannello, `--r-control`
// per tutto quello che ci sta dentro. Cerchi e pillole restano forme (50%,
// 999px) e non sono livelli. Il test legge il foglio come farebbe il browser
// per l'ultima regola che vince, e controlla anche che nessun riquadro
// arrotondato tagli quello che contiene.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readAll } from './test-source.mjs';
import { MAP_REGIONS, MAP_VIEWBOX } from './src/map.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const css = readAll(new URL('./src/style.css', import.meta.url));
const html = readAll(new URL('./index.html', import.meta.url));

/** Le regole in ordine di file, con i selettori separati. `@media` appiattita. */
function rules(source) {
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = re.exec(source))) {
    const selector = match[1].replace(/\/\*[\s\S]*?\*\//g, ' ').split('\n').pop().trim();
    if (!selector || selector.startsWith('@')) continue;
    const decls = match[2];
    out.push({
      selector,
      list: selector.split(',').map((part) => part.trim()).filter(Boolean),
      decls,
    });
  }
  return out;
}

const RULES = rules(css);
const value = (decls, prop) => {
  const all = [...decls.matchAll(new RegExp(`(?:^|;|\\s)${prop}:\\s*([^;]+)`, 'g'))];
  return all.length ? all[all.length - 1][1].trim() : null;
};
/** L'ultima dichiarazione che il browser userebbe per quel selettore. */
function radiusFor(selector) {
  let found = null;
  for (const rule of RULES) {
    if (!rule.list.includes(selector)) continue;
    const radius = value(rule.decls, 'border-radius');
    if (radius) found = { radius, rule };
  }
  return found;
}
const num = (value) => Number(String(value).replace('px', ''));
/** `var(--r-control)` vale 10, `0` vale 0: il test ragiona in pixel. */
const TOKEN = { 'var(--r-panel)': 16, 'var(--r-control)': 10 };
const px = (value) => {
  const text = String(value).trim();
  if (text in TOKEN) return TOKEN[text];
  const found = text.match(/-?\d+/);
  return found ? Number(found[0]) : 0;
};

test('i due raggi sono token, definiti una volta sola in :root', () => {
  const root = RULES.find((rule) => rule.selector === ':root');
  assert.ok(root, 'manca :root');
  assert.equal(value(root.decls, '--r-panel'), '16px');
  assert.equal(value(root.decls, '--r-control'), '10px');
  const declared = [...css.matchAll(/--r-[a-z-]+:/g)].map((match) => match[0]);
  assert.deepEqual(declared, ['--r-panel:', '--r-control:'], 'un terzo livello di raggi');
});

test('nessun raggio numerico sparso: solo token, cerchi, pillole e il riquadro a tutto schermo', () => {
  const found = [...css.matchAll(/border-radius:\s*([^;]+);/g)].map((match) => match[1].trim());
  const allowed = new Set(['var(--r-panel)', 'var(--r-control)', '50%', 'inherit']);
  const zero = [];
  for (const entry of found) {
    if (entry === '0') { zero.push(entry); continue; }
    assert.ok(allowed.has(entry), `raggio fuori dai due livelli: ${entry}`);
  }
  // `0` resta solo sulle porte della home, che sono schermate intere senza angoli.
  assert.equal(zero.length, 1);
  const door = RULES.filter((rule) => rule.list.includes('.door') && value(rule.decls, 'border-radius') === '0');
  assert.equal(door.length, 1, 'lo zero non appartiene più alla porta');
  assert.match(door[0].decls, /overflow: hidden/);
});

test('i dialoghi e i pannelli usano tutti lo stesso raggio', () => {
  const panels = ['.panel', '#dialog', '#toast', '.touch-device .panel', '.map-world-panel', '.map-region-detail', '#mobile-gate .mobile-gate-panel', '.loading-frame'];
  for (const selector of panels) {
    const found = radiusFor(selector);
    assert.ok(found, `${selector}: nessun raggio`);
    assert.equal(found.radius, 'var(--r-panel)', `${selector}: ${found.radius}`);
  }
});

test('i riquadri dentro i pannelli usano tutti lo stesso raggio', () => {
  const controls = [
    '.card', 'button', 'kbd', '.btn-play', '.menu-summary', '.menu-stats', '.world-map-scroll',
    '.world-map', '.zone-map', '.map-region', '.zone-stop-card', '.door-undiscovered',
    '#minigame-canvas', '.saves-confirm', '.console-log', '.console-input', '.bossrush-mutator',
    '.book-spread', '#mobile-gate .gate-btn', '#mobile-gate code', '.loading-bar',
    '.audio-toggle', '.home-player', '.home-player-btn', '.home-player-bar',
    '.settings-font', '.settings-preview', '#hud .hud-stat', '#hud .power',
    '.touch-device #hud .hud-stat',
  ];
  for (const selector of controls) {
    const found = radiusFor(selector);
    assert.ok(found, `${selector}: nessun raggio`);
    assert.equal(found.radius, 'var(--r-control)', `${selector}: ${found.radius}`);
  }
});

test('niente più raggi azzerati per far tornare il conto: era la giostra di prima', () => {
  // La vecchia regola "finestre SNES squadrate" rimetteva a zero pannelli,
  // schede, mappa e barre: se qualcuno la ricopia, i due livelli spariscono.
  assert.equal(/border-radius:\s*0;/.test(css.replace(/\.door \{[^}]*\}/, '')), false, 'uno zero è tornato nel foglio');
  assert.ok(css.includes('.panel, .touch-device .panel, .tablet-device .panel {'), 'il bordo bianco dei pannelli è sparito');
  assert.ok(css.includes('box-shadow: 0 0 0 4px var(--ink), 8px 8px 0 rgba(24, 16, 24, .55);'), 'il contorno dei pannelli non segue più il raggio');
});

test('il contorno ink resta anche sui pannelli che cambiano ombra', () => {
  // Il contorno è un anello di ombra: chi riscrive `box-shadow` per il pannello
  // (game over, console, titoli di coda) deve ricopiarlo, se no resta il solo
  // bordo bianco e il pannello sembra sbiadito.
  const variants = ['.panel', '.touch-device .panel', '#gameover .gameover-panel', '.console-panel', '.credits-panel'];
  for (const selector of variants) {
    let shadow = null;
    for (const rule of RULES) {
      if (!rule.list.includes(selector)) continue;
      const value = rule.decls.match(/box-shadow:[^;]+/);
      if (value) shadow = value[0];
    }
    assert.ok(shadow, `${selector}: nessuna ombra`);
    assert.ok(shadow.includes('0 0 0 4px var(--ink)'), `${selector}: contorno ink perso (${shadow})`);
  }
});

test('cerchi e pillole restano forme dichiarate, non angoli', () => {
  for (const selector of ['.gameboy-action', '.joystick-ring', '#joystick-knob', '.map-region-number', '.stop-marker', '.intro-lesson-number', '.home-player-thumb', '.ost-progress-thumb']) {
    const found = radiusFor(selector);
    assert.ok(found, `${selector}: nessun raggio`);
    assert.equal(found.radius, '50%', `${selector}: ${found.radius}`);
  }
  assert.equal(radiusFor('.touch-system').radius, '50%');
});

test('il cursore della barra copia il raggio della barra, non uno suo', () => {
  assert.equal(radiusFor('.home-player-fill').radius, 'inherit');
  assert.equal(radiusFor('.home-player-bar').radius, 'var(--r-control)');
});

test('nessun elemento HTML o JS scrive raggi per conto suo', () => {
  assert.equal(/border-radius/.test(html), false, 'index.html scrive un raggio');
  const js = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) { walk(path); continue; }
      if (!entry.name.endsWith('.js')) continue;
      const text = readFileSync(path, 'utf8');
      if (/border-radius|borderRadius/.test(text)) js.push(path);
    }
  };
  walk(fileURLToPath(new URL('./src', import.meta.url)));
  assert.deepEqual(js, [], 'un file JS scrive un raggio');
});

test('i riquadri arrotondati che ritagliano hanno spazio per il raggio', () => {
  // Un contenitore con `overflow` nascosto taglia sulla curva del padding box:
  // se il padding è più stretto del raggio, il testo perde gli angoli.
  // Solo il registro della console è testo che scorre dentro un riquadro tondo:
  // mappa e canvas hanno contenuti disegnati, controllati dai loro test.
  for (const selector of ['.console-log']) {
    const rule = RULES.filter((item) => item.list.includes(selector)).pop();
    assert.ok(/overflow(-x|-y)?:\s*(auto|hidden|scroll)/.test(rule.decls), `${selector}: non ritaglia`);
    const radius = px(value(rule.decls, 'border-radius'));
    const border = px(value(rule.decls, 'border'));
    const pads = (value(rule.decls, 'padding') || '0').split(/\s+/).map(px);
    const minPad = Math.min(...pads);
    // Il taglio parte dal bordo interno: raggio meno bordo deve stare nel padding.
    assert.ok(minPad >= Math.max(0, radius - border), `${selector}: padding ${minPad} contro raggio ${radius} e bordo ${border}`);
  }
  // Il riquadro della mappa non ha padding: i segnaposti sono figli assoluti,
  // e il test dedicato qui sotto misura gli angoli.
  const map = RULES.filter((rule) => rule.list.includes('.world-map')).pop();
  assert.equal(value(map.decls, 'padding'), null);
});

test('il libro è concentrico: copertina, bordo e carta combaciano', () => {
  const spread = RULES.filter((rule) => rule.list.includes('.book-spread')).pop();
  const radius = px(value(spread.decls, 'border-radius'));
  const border = px(value(spread.decls, 'border'));
  const pad = px(value(spread.decls, 'padding'));
  assert.equal(radius, border + pad, `copertina ${radius}, bordo ${border}, carta ${pad}`);
  // La carta ha il padding in un token, che cambia sul telefono: conta il più stretto.
  const pads = [...css.matchAll(/--book-pad:\s*(\d+)px/g)].map((match) => Number(match[1]));
  assert.ok(pads.length >= 2, 'manca --book-pad');
  assert.ok(Math.min(...pads) >= radius, `carta con ${Math.min(...pads)}px di margine contro ${radius} di raggio`);
});

test('la mappa del mondo non taglia nessun segnaposto negli angoli', () => {
  // Il riquadro della mappa ritaglia (overflow hidden) e ha gli angoli tondi:
  // un segnaposto appoggiato all'angolo perderebbe lo spicchio. Le coordinate
  // sono nel viewBox, il caso peggiore è la larghezza minima di 640px.
  const map = RULES.filter((rule) => rule.list.includes('.world-map')).pop();
  const radius = px(value(map.decls, 'border-radius'));
  const border = px(value(map.decls, 'border'));
  const inner = radius - border;
  const width = px(value(map.decls, 'min-width'));
  const height = width * MAP_VIEWBOX.height / MAP_VIEWBOX.width;
  const card = RULES.filter((rule) => rule.list.includes('.map-region')).pop();
  const w = px(value(card.decls, 'width'));
  const h = px(value(card.decls, 'min-height'));
  for (const region of MAP_REGIONS) {
    const cx = region.x / MAP_VIEWBOX.width * width;
    const cy = region.y / MAP_VIEWBOX.height * height;
    const corners = [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx - w / 2, cy + h / 2], [cx + w / 2, cy + h / 2]];
    for (const [x, y] of corners) {
      // Centro dell'arco più vicino, poi la distanza dal centro.
      const ax = Math.min(Math.max(x, inner), width - inner);
      const ay = Math.min(Math.max(y, inner), height - inner);
      const out = Math.hypot(x - ax, y - ay);
      assert.ok(out <= inner + 0.01, `${region.id}: angolo tagliato di ${(out - inner).toFixed(1)}px`);
    }
  }
});

test('i due livelli arrivano al foglio davvero, non solo nei token', () => {
  const used = new Set([...css.matchAll(/border-radius:\s*var\((--r-[a-z]+)\)/g)].map((match) => match[1]));
  assert.deepEqual([...used].sort(), ['--r-control', '--r-panel']);
  const panelUse = [...css.matchAll(/border-radius:\s*var\(--r-panel\)/g)].length;
  const controlUse = [...css.matchAll(/border-radius:\s*var\(--r-control\)/g)].length;
  // Sette superfici di sempre più le sei del Duello Mandello: HUD dei due lati,
  // cartello della regia, avviso centrale, riga della battuta e i due riquadri
  // grandi, quello dello scenario e quello della conferma.
  assert.equal(panelUse, 13, `pannelli col token: ${panelUse}`);
  assert.ok(controlUse >= 28, `controlli col token: ${controlUse}`);
});

console.log(`\n${passed} test sugli angoli superati.`);
