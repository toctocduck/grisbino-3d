import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';

import { isAppMode } from './src/app-mode.js';
import { isMobileOs } from './src/mobile-gate.js';

const read = (path) => readAll(new URL(path, import.meta.url));

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

const ANDROID_PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Mobile Safari/537.36; wv';

await test('il parametro app accende la modalità app, i valori storti no', () => {
  assert.equal(isAppMode('?app=1'), true);
  assert.equal(isAppMode('?app'), true);
  assert.equal(isAppMode('?app=touch'), true);
  assert.equal(isAppMode('?app=TRUE'), true);
  assert.equal(isAppMode('?foo=1&app=1'), true);
  assert.equal(isAppMode('?app=0'), false);
  assert.equal(isAppMode('?app=web'), false);
  assert.equal(isAppMode('?application=1'), false);
  assert.equal(isAppMode('?app=1x'), false);
  assert.equal(isAppMode(''), false);
  assert.equal(isAppMode('?'), false);
  assert.equal(isAppMode('?app=%E0%A4%A'), false);
});

await test('senza query string la modalità app resta spenta', () => {
  assert.equal(isAppMode(), false);
});

await test('l’APK è un telefono: senza deroga il gioco non parte, con ?app=1 sì', () => {
  const mobile = isMobileOs(ANDROID_PHONE, 5, 'Android');
  assert.equal(mobile, true);
  const boot = read('./src/boot.js');
  assert.ok(boot.includes("import { isAppMode } from './app-mode.js';"), 'boot.js non legge il parametro');
  assert.ok(boot.includes('if (mobile && !appMode)'), 'boot.js non deroga al gate in modalità app');
  assert.ok(boot.includes("import('./main.js')"), 'boot.js non carica il gioco');
});

await test('il dispositivo dichiara appMode e touchUi insieme', async () => {
  const plain = await import('./src/device.js?senza-app');
  assert.equal(plain.appMode, false);
  assert.equal(plain.touchUi, false);

  Object.defineProperty(globalThis, 'location', { value: { search: '?app=1' }, configurable: true });
  try {
    const app = await import('./src/device.js?con-app');
    assert.equal(app.appMode, true);
    assert.equal(app.touchUi, true);
  } finally {
    delete globalThis.location;
  }
});

await test('in modalità app i comandi touch vanno in cima alla pausa', async () => {
  // L'ordine senza modalità app lo controlla test-mobile.mjs: qui il modulo
  // src/device.js è già stato valutato in un processo separato per ogni caso.
  Object.defineProperty(globalThis, 'location', { value: { search: '?app=1' }, configurable: true });
  try {
    const app = await import('./src/commands.js?con-app');
    assert.equal(app.commandGroups()[0].id, 'touch');
    assert.equal(app.commandGroups().length, 4);
    assert.ok(app.COMMANDS.touch.length >= 8, 'il gruppo touch resta dichiarato');
  } finally {
    delete globalThis.location;
  }
});

await test('il pad touch sta in pagina, spento, e ogni pulsante ha il suo tasto', () => {
  const html = read('./index.html');
  const css = read('./src/style.css');
  for (const id of ['touch-controls', 'gameboy-joystick', 'joystick-knob', 'gameboy-a', 'gameboy-b', 'gameboy-charge', 'gameboy-fetta', 'touch-pause', 'touch-mute']) {
    assert.ok(html.includes(`id="${id}"`), `manca il pad touch: ${id}`);
  }
  assert.ok(html.includes('class="joystick-ring"'), 'manca la levetta');
  // I pulsanti portano i codici tasto che src/input.js e src/main.js leggono.
  const expected = { 'gameboy-a': 'Space', 'gameboy-b': 'KeyE', 'gameboy-charge': 'ShiftLeft', 'gameboy-fetta': 'KeyQ', 'touch-pause': 'Escape', 'touch-mute': 'KeyM' };
  for (const [id, code] of Object.entries(expected)) {
    const tag = html.slice(html.indexOf(`id="${id}"`));
    assert.ok(tag.slice(0, 400).includes(`data-code="${code}"`), `${id} senza data-code ${code}`);
  }
  // Spento di default, acceso dalla classe che mette main.js in modalità app.
  assert.ok(css.includes('html.touch-ui #touch-controls { display: block; }'));
  const rule = css.slice(css.indexOf('#touch-controls {'), css.indexOf('}', css.indexOf('#touch-controls {')));
  assert.ok(rule.includes('display: none'), 'il pad deve partire spento');
  assert.ok(rule.includes('pointer-events: none'), 'il contenitore non deve mangiarsi i tocchi della camera');
  const main = read('./src/main.js');
  assert.ok(main.includes("classList.toggle('touch-ui', touchUi)"), 'main.js non accende la classe touch-ui');
});

await test('la scheda per telefono non promette un branch che non esiste', () => {
  const html = read('./index.html');
  assert.equal(html.includes('branch <code>apk</code>'), false, 'la scheda cita ancora il branch apk');
  assert.ok(html.includes('APK'), 'la scheda deve dire che su Android serve l’APK');
});

console.log(`\n${passed} test passati`);
