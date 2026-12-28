import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readAll } from './test-source.mjs';

let gamepads = [];
Object.defineProperty(globalThis, 'navigator', {
  value: {
    maxTouchPoints: 5,
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Version/17.0 Safari/605.1.15',
    getGamepads: () => gamepads,
  },
  configurable: true,
});
globalThis.matchMedia = () => ({ matches: true });

const { detectTouchDevice, detectTabletDevice, detectSafari, touchDevice, tabletDevice } = await import('./src/device.js');
const { Input, GAMEPAD_DEADZONE, stickLook, GAMEPAD_LOOK_YAW, GAMEPAD_LOOK_PITCH } = await import('./src/input.js');
const THREE = await import('three');
const { ThirdPersonCamera } = await import('./src/camera.js');
const { MinigameUI, MINIGAME_DIRECTION_THRESHOLD, MINIGAME_JUMP_THRESHOLD } = await import('./src/minigames.js');
const { createMinigame } = await import('./src/minigame-core.js');

class ClassList {
  constructor() { this.values = new Set(); }
  add(...names) { names.forEach((name) => this.values.add(name)); }
  remove(...names) { names.forEach((name) => this.values.delete(name)); }
  contains(name) { return this.values.has(name); }
  toggle(name, force) {
    const enabled = force === undefined ? !this.values.has(name) : Boolean(force);
    enabled ? this.values.add(name) : this.values.delete(name);
    return enabled;
  }
}

class EventTarget {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, callback) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(callback);
  }
  emit(type, properties = {}) {
    const event = {
      type, target: this, pointerId: 0, pointerType: 'touch', button: 0,
      clientX: 0, clientY: 0, movementX: 0, movementY: 0, buttons: 0,
      defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.propagationStopped = true; },
      ...properties,
    };
    for (const callback of this.listeners.get(type) || []) callback(event);
    return event;
  }
}

class Element extends EventTarget {
  constructor(id, code) {
    super();
    this.id = id;
    this.dataset = code ? { code } : {};
    this.classList = new ClassList();
    this.style = {};
    this.attributes = {};
  }
  setPointerCapture() {}
  requestPointerLock() { this.lockRequested = true; }
  setAttribute(name, value) { this.attributes[name] = value; }
}

class Document extends EventTarget {
  constructor(buttons, joystick, joystickKnob) {
    super();
    this.buttons = buttons;
    this.joystick = joystick;
    this.joystickKnob = joystickKnob;
    this.hidden = false;
    this.pointerLockElement = null;
  }
  getElementById(id) {
    if (id === 'gameboy-joystick') return this.joystick;
    if (id === 'joystick-knob') return this.joystickKnob;
    return null;
  }
  querySelectorAll(selector) {
    assert.equal(selector, '.gameboy-key[data-code]');
    return this.buttons;
  }
}

const joystick = new Element('gameboy-joystick');
const joystickRing = new Element('joystick-ring');
const joystickKnob = new Element('joystick-knob');
joystick.querySelector = (selector) => selector === '.joystick-ring' ? joystickRing : null;
joystickRing.getBoundingClientRect = () => ({ left: 100, top: 200, width: 150, height: 150 });
const a = new Element('gameboy-a', 'Space');
const b = new Element('gameboy-b', 'KeyE');
const charge = new Element('gameboy-charge', 'ShiftLeft');
const fetta = new Element('gameboy-fetta', 'KeyQ');
const buttons = [a, b, charge, fetta];
const document = new Document(buttons, joystick, joystickKnob);
const canvas = new Element('c');
globalThis.document = document;

const globalListeners = new Map();
globalThis.addEventListener = (type, callback) => {
  if (!globalListeners.has(type)) globalListeners.set(type, []);
  globalListeners.get(type).push(callback);
};
const key = (type, code) => {
  for (const callback of globalListeners.get(type) || []) callback({ code, repeat: false, preventDefault() {} });
};

let timerId = 0;
const timers = new Map();
globalThis.setTimeout = (callback, delay = 0) => {
  const id = ++timerId;
  timers.set(id, { callback, delay });
  return id;
};
globalThis.clearTimeout = (id) => timers.delete(id);

const makePad = () => ({
  index: 0,
  id: 'Controller standard di prova',
  mapping: 'standard',
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
});
const setButton = (pad, index, pressed) => {
  pad.buttons[index] = { pressed, value: pressed ? 1 : 0 };
};

assert.equal(touchDevice, true);
assert.equal(tabletDevice, true);
const input = new Input(canvas);
const joystickCenter = { x: 175, y: 275 };
const joystickRadius = 51;
const emitJoystick = (type, pointerId, x, y) => joystickRing.emit(type, { pointerId, clientX: x, clientY: y });
const makeMinigameUI = () => {
  const ui = Object.create(MinigameUI.prototype);
  ui.jumpAxisHeld = false;
  return ui;
};
let tests = 0;
function test(name, callback) {
  callback();
  input.reset();
  input.endFrame();
  input.locked = false;
  input.wasLocked = false;
  input.onGamepadChange = () => {};
  timers.clear();
  gamepads = [];
  input.pollGamepads(0);
  input.endFrame();
  tests++;
  console.log(`ok ${tests} - ${name}`);
}

test('rilevamento touch e Safari include iPad con trackpad ed esclude Chrome', () => {
  assert.equal(detectTouchDevice({ maxTouchPoints: 5 }, false), true);
  assert.equal(detectTouchDevice({ maxTouchPoints: 0 }, true), true);
  assert.equal(detectTouchDevice({ maxTouchPoints: 0 }, false), false);
  assert.equal(detectSafari({ userAgent: 'Mozilla/5.0 Version/17.0 Safari/605.1.15' }), true);
  assert.equal(detectSafari({ userAgent: 'Mozilla/5.0 Chrome/120.0 Safari/537.36' }), false);
  assert.equal(detectSafari({ userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120.0 Mobile Safari/537.36' }), false);
});

test('rilevamento tablet distingue iPad, Android, desktop touch e phone landscape', () => {
  const screen = (width, height) => ({ width, height });
  assert.equal(detectTabletDevice({ maxTouchPoints: 5, userAgent: 'iPad Safari' }, false, screen(768, 1024)), true);
  assert.equal(detectTabletDevice({ maxTouchPoints: 2, userAgent: 'Macintosh Intel Mac OS X Safari' }, false, screen(1280, 800)), true);
  assert.equal(detectTabletDevice({ maxTouchPoints: 5, userAgent: 'Android 14 Safari' }, true, screen(800, 1280)), true);
  assert.equal(detectTabletDevice({ maxTouchPoints: 5, userAgent: 'Android 14 Mobile Safari' }, true, screen(400, 800)), false);
  assert.equal(detectTabletDevice({ maxTouchPoints: 1, userAgent: 'Windows Chrome' }, false, screen(1920, 1080)), false);
  assert.equal(detectTabletDevice({ maxTouchPoints: 0, userAgent: 'Browser' }, true, screen(800, 1280)), true);
  assert.equal(detectTabletDevice({ maxTouchPoints: 5, userAgent: 'Android Mobile' }, true, screen(800, 400)), false);
});

test('il pad touch sta in pagina ma spento: il CSS lo accende in modalità app', () => {
  const html = readAll(new URL('./index.html', import.meta.url));
  const css = readAll(new URL('./src/style.css', import.meta.url));
  // Il pad vive in pagina per la modalità app (?app=1), quella dell'APK: sul
  // sito la classe touch-ui non arriva e resta invisibile.
  for (const id of ['touch-controls', 'gameboy-joystick', 'joystick-knob', 'gameboy-a', 'gameboy-b', 'gameboy-charge', 'gameboy-fetta', 'touch-pause', 'touch-mute']) {
    assert.ok(html.includes(`id="${id}"`), `manca il pad touch: ${id}`);
  }
  assert.ok(html.includes('class="joystick-ring"'), 'manca la levetta');
  // Ogni pulsante porta il codice tasto che Input legge da .gameboy-key[data-code].
  for (const code of ['Space', 'KeyE', 'ShiftLeft', 'KeyQ', 'Escape', 'KeyM']) {
    assert.ok(html.includes(`data-code="${code}"`), `manca il tasto touch ${code}`);
  }
  assert.ok(html.includes('id="controller-status"'), 'manca lo stato del controller');
  // L'elenco dei comandi sta in src/commands.js, letto dalla finestra #commands.
  const commands = readAll(new URL('./src/commands.js', import.meta.url));
  assert.ok(commands.includes('Stick destro'), 'manca lo stick destro');
  assert.ok(commands.includes('Colpo di basso'));
  assert.ok(commands.includes('TURBO degli stivali'));
  assert.ok(commands.includes('COLPO'), 'manca il comando touch del colpo a distanza');
  // Il layout touch e le regole di visibilità del pad.
  assert.ok(css.includes('html.touch-ui #touch-controls { display: block; }'));
  const rule = css.slice(css.indexOf('#touch-controls {'), css.indexOf('}', css.indexOf('#touch-controls {')));
  assert.ok(rule.includes('display: none'), 'il pad deve partire spento');
  assert.ok(css.includes('.gameboy-charge'));
  assert.ok(css.includes('.gameboy-fetta'));
  assert.ok(css.includes('.tablet-device #gameboy-joystick'));
  assert.ok(css.includes('#joystick-knob'));
  assert.ok(css.includes('transform: none'));
  assert.ok(css.lastIndexOf('.tablet-device #minigame') > css.lastIndexOf('.touch-device #minigame'));
  assert.ok(css.includes('@media (orientation: landscape)'));
  assert.ok(css.includes('env(safe-area-inset-top)'));
  assert.ok(css.includes('env(safe-area-inset-bottom)'));
  assert.ok(css.includes('touch-action: manipulation'));
  assert.ok(!css.includes('#gameboy-dpad'));
  assert.ok(!css.includes('.dpad-button'));
  assert.ok(!css.includes('#minigame-touch'));
  // Le classi di visibilità del vecchio layout touch sono uscite dal CSS.
  assert.equal(css.includes('.touch-device .touch-only'), false);
  assert.equal(css.includes('.desktop-only'), false);
});

test('Levetta analogica supporta intensità, direzione a 360 gradi e clamp', () => {
  emitJoystick('pointerdown', 1, joystickCenter.x + joystickRadius / 2, joystickCenter.y);
  assert.ok(Math.abs(input.virtualMove.x - 0.5) < 1e-9);
  assert.ok(Math.abs(input.virtualMove.y) < 1e-9);
  assert.ok(Math.abs(input.movement().x - 0.5) < 1e-9);
  emitJoystick('pointermove', 1, joystickCenter.x, joystickCenter.y - joystickRadius * 2);
  assert.ok(Math.abs(input.virtualMove.x) < 1e-9);
  assert.ok(Math.abs(input.virtualMove.y - 1) < 1e-9);
  emitJoystick('pointermove', 1, joystickCenter.x - joystickRadius * 2, joystickCenter.y - joystickRadius * 2);
  assert.ok(Math.abs(Math.hypot(input.virtualMove.x, input.virtualMove.y) - 1) < 1e-9);
  assert.ok(input.virtualMove.x < 0 && input.virtualMove.y > 0);
  assert.ok(joystickKnob.style.transform.startsWith('translate('));
  emitJoystick('pointerup', 1);
  assert.deepEqual(input.virtualMove, { x: 0, y: 0 });
  assert.equal(joystickKnob.style.transform, 'translate(0px, 0px)');
  assert.equal(joystick.classList.contains('active'), false);
});

test('Levetta si azzera su cancel, lost capture e reset', () => {
  emitJoystick('pointerdown', 2, joystickCenter.x + joystickRadius, joystickCenter.y);
  emitJoystick('pointercancel', 2, joystickCenter.x + joystickRadius, joystickCenter.y);
  assert.deepEqual(input.virtualMove, { x: 0, y: 0 });
  emitJoystick('pointerdown', 3, joystickCenter.x + joystickRadius, joystickCenter.y);
  emitJoystick('lostpointercapture', 3, joystickCenter.x + joystickRadius, joystickCenter.y);
  assert.deepEqual(input.virtualMove, { x: 0, y: 0 });
  emitJoystick('pointerdown', 4, joystickCenter.x + joystickRadius, joystickCenter.y);
  input.reset();
  assert.deepEqual(input.virtualMove, { x: 0, y: 0 });
  assert.equal(input.joystickPointer, null);
  assert.equal(joystick.classList.contains('active'), false);
});

test('Levetta coesiste con tastiera e gamepad senza superare il modulo massimo', () => {
  input.keys.add('KeyD');
  input.virtualMove.x = 0.25;
  input.virtualMove.y = 0;
  assert.ok(Math.abs(input.movement().x - 1) < 1e-9);
  input.keys.clear();
  const pad = makePad();
  pad.axes[0] = 0.5;
  gamepads = [pad];
  input.pollGamepads(0.016);
  const movement = input.movement();
  assert.ok(movement.x > 0.25);
  assert.ok(Math.hypot(movement.x, movement.y) <= 1.0000001);
  gamepads = [];
  input.pollGamepads(0);
  input.virtualMove.x = 0;
});

test('SALTO/PLANA emette un impulso e resta premuto per la planata', () => {
  a.emit('pointerdown', { pointerId: 3 });
  assert.equal(input.hit('Space'), true);
  assert.equal(input.down('Space'), true);
  input.endFrame();
  assert.equal(input.hit('Space'), false);
  assert.equal(input.down('Space'), true);
  a.emit('pointerup', { pointerId: 3 });
  assert.equal(input.down('Space'), false);
  input.endFrame();
  a.emit('pointerdown', { pointerId: 4 });
  assert.equal(input.hit('Space'), true, 'secondo salto');
});

test('ATTACCA emette il colpo immediatamente senza timer', () => {
  b.emit('pointerdown', { pointerId: 5 });
  assert.equal(input.hit('KeyE'), true);
  assert.equal(input.down('KeyE'), true);
  assert.equal(input.hit('ShiftLeft'), false);
  assert.equal(timers.size, 0);
  input.endFrame();
  assert.equal(input.hit('KeyE'), false);
  assert.equal(input.down('KeyE'), true);
  b.emit('pointerup', { pointerId: 5 });
  assert.equal(input.down('KeyE'), false);
  input.endFrame();
  b.emit('pointerdown', { pointerId: 6 });
  assert.equal(input.hit('KeyE'), true, 'nuovo colpo a ogni pressione');
  b.emit('pointerup', { pointerId: 6 });
});

test('TURBO emette uno scatto separato senza attaccare', () => {
  charge.emit('pointerdown', { pointerId: 7 });
  assert.equal(input.hit('ShiftLeft'), true);
  assert.equal(input.hit('KeyE'), false);
  assert.equal(input.down('ShiftLeft'), true);
  assert.equal(timers.size, 0);
  input.endFrame();
  assert.equal(input.hit('ShiftLeft'), false, 'nessun TURBO ripetuto mentre resta premuto');
  assert.equal(input.down('ShiftLeft'), true);
  charge.emit('pointerup', { pointerId: 7 });
  assert.equal(input.down('ShiftLeft'), false);
});

test('ATTACCA annullato non emette comandi', () => {
  b.emit('pointerdown', { pointerId: 8 });
  b.emit('pointercancel', { pointerId: 8 });
  assert.equal(input.hit('KeyE', 'ShiftLeft'), false);
  assert.equal(input.down('KeyE'), false);
  assert.equal(timers.size, 0);
});

test('TURBO annullato non emette comandi', () => {
  charge.emit('pointerdown', { pointerId: 9 });
  charge.emit('pointercancel', { pointerId: 9 });
  assert.equal(input.hit('KeyE', 'ShiftLeft'), false);
  assert.equal(input.down('ShiftLeft'), false);
  assert.equal(timers.size, 0);
});

test('nei minigiochi ATTACCA resta immediato a ogni pressione', () => {
  b.emit('pointerdown', { pointerId: 10 });
  b.emit('pointerup', { pointerId: 10 });
  assert.equal(input.hit('KeyE'), true);
  assert.equal(input.hit('ShiftLeft'), false);
  assert.equal(timers.size, 0);
  input.endFrame();
  b.emit('pointerdown', { pointerId: 11 });
  b.emit('pointerup', { pointerId: 11 });
  assert.equal(input.hit('KeyE'), true);
  assert.equal(input.hit('ShiftLeft'), false);
});

test('i minigiochi nascondono TURBO e lo ripristinano alla chiusura', () => {
  const ui = makeMinigameUI();
  ui.chargeButton = new Element('gameboy-charge');
  ui.overlay = new Element('minigame');
  ui.title = new Element('minigame-title');
  ui.help = new Element('minigame-help');
  ui.status = new Element('minigame-status');
  ui.retryButton = new Element('minigame-retry');
  ui.quitButton = new Element('minigame-quit');
  ui.touchDevice = true;
  ui.render = () => {};
  ui.start({ id: 'bonus-test', type: 'quick', tier: 1 }, { plays: 0 });
  assert.equal(ui.chargeButton.classList.contains('hidden'), true);
  assert.equal(ui.overlay.classList.contains('hidden'), false);
  ui.stop();
  assert.equal(ui.chargeButton.classList.contains('hidden'), false);
  assert.equal(ui.overlay.classList.contains('hidden'), true);
});

test('i minigiochi ricevono direzioni e abbassamento dalla levetta', () => {
  const ui = makeMinigameUI();
  input.virtualMove.x = MINIGAME_DIRECTION_THRESHOLD / 2;
  input.virtualMove.y = 0;
  let controls = ui.controls(input);
  assert.equal(controls.left, false);
  assert.equal(controls.right, false);
  input.virtualMove.x = -MINIGAME_DIRECTION_THRESHOLD;
  controls = ui.controls(input);
  assert.equal(controls.left, true);
  assert.equal(controls.right, false);
  input.virtualMove.x = MINIGAME_DIRECTION_THRESHOLD;
  controls = ui.controls(input);
  assert.equal(controls.right, true);
  input.virtualMove.x = 0;
  input.virtualMove.y = -MINIGAME_DIRECTION_THRESHOLD;
  controls = ui.controls(input);
  assert.equal(controls.duck, true);
});

test('il salto analogico dei minigiochi è un impulso e non si ripete', () => {
  const ui = makeMinigameUI();
  input.virtualMove.x = 0;
  input.virtualMove.y = MINIGAME_JUMP_THRESHOLD;
  assert.equal(ui.controls(input).jump, true);
  input.endFrame();
  assert.equal(ui.controls(input).jump, false);
  input.virtualMove.y = 0;
  assert.equal(ui.controls(input).jump, false);
  input.virtualMove.y = MINIGAME_JUMP_THRESHOLD;
  assert.equal(ui.controls(input).jump, true);
});

test('Rally e Volo radente aggiornano lo stato con la levetta', () => {
  const ui = makeMinigameUI();
  const rally = createMinigame('bomb', 1, 1);
  rally.serveTimer = 100;
  const initialX = rally.playerX;
  input.virtualMove.x = -1;
  input.virtualMove.y = 0;
  rally.update(0.1, ui.controls(input));
  assert.ok(rally.playerX < initialX);
  const air = createMinigame('air', 1, 1);
  air.spawnTimer = 100;
  input.virtualMove.x = 0;
  input.virtualMove.y = -1;
  air.update(0.016, ui.controls(input));
  assert.equal(air.duck, true);
  input.virtualMove.y = 1;
  air.update(0.016, ui.controls(input));
  assert.equal(air.onGround, false);
});

test('il rilascio touch non cancella un tasto fisico ancora premuto', () => {
  key('keydown', 'Space');
  a.emit('pointerdown', { pointerId: 15 });
  a.emit('pointerup', { pointerId: 15 });
  assert.equal(input.down('Space'), true);
  key('keyup', 'Space');
  assert.equal(input.down('Space'), false);
});

test('Levetta e tre pulsanti funzionano in multitouch', () => {
  emitJoystick('pointerdown', 16, joystickCenter.x - joystickRadius, joystickCenter.y);
  a.emit('pointerdown', { pointerId: 17 });
  charge.emit('pointerdown', { pointerId: 18 });
  b.emit('pointerdown', { pointerId: 19 });
  assert.ok(input.virtualMove.x < 0);
  assert.equal(input.down('Space'), true);
  assert.equal(input.hit('ShiftLeft'), true);
  assert.equal(input.hit('KeyE'), true);
  emitJoystick('pointerup', 16, joystickCenter.x - joystickRadius, joystickCenter.y);
  a.emit('pointerup', { pointerId: 17 });
  charge.emit('pointerup', { pointerId: 18 });
  b.emit('pointerup', { pointerId: 19 });
  assert.deepEqual(input.virtualMove, { x: 0, y: 0 });
  assert.equal(input.down('Space'), false);
  assert.equal(input.down('ShiftLeft'), false);
  assert.equal(input.down('KeyE'), false);
});

test('reset interrompe tocchi e stati attivi senza timer residui', () => {
  a.emit('pointerdown', { pointerId: 20 });
  charge.emit('pointerdown', { pointerId: 21 });
  b.emit('pointerdown', { pointerId: 22 });
  input.reset();
  assert.equal(input.down('Space'), false);
  assert.equal(input.down('ShiftLeft'), false);
  assert.equal(input.down('KeyE'), false);
  assert.equal(input.hit('Space', 'KeyE', 'ShiftLeft'), false);
  assert.equal(timers.size, 0);
  assert.equal(charge.classList.contains('active'), false);
  assert.equal(b.classList.contains('active'), false);
  assert.equal(a.classList.contains('active'), false);
});

test('swipe touch ha sensibilità limitata e endFrame azzera il delta', () => {
  canvas.emit('pointerdown', { pointerId: 22, clientX: 10, clientY: 10 });
  canvas.emit('pointermove', { pointerId: 22, clientX: 110, clientY: 60 });
  assert.ok(Math.abs(input.yaw + 0.3) < 1e-9);
  assert.ok(Math.abs(input.pitch - 0.1) < 1e-9);
  input.endFrame();
  assert.equal(input.yaw, 0);
  assert.equal(input.pitch, 0);
  canvas.emit('pointerup', { pointerId: 22 });
});

test('mouse conservativo: primo click cattura il puntatore, il successivo attacca', () => {
  canvas.emit('pointerdown', { pointerId: 23, pointerType: 'mouse', button: 0 });
  assert.equal(canvas.lockRequested, true);
  assert.equal(input.hit('Mouse0'), false);
  input.locked = true;
  canvas.emit('pointerdown', { pointerId: 24, pointerType: 'mouse', button: 0 });
  assert.equal(input.hit('Mouse0'), true);
});

test('gamepad applica deadzone radiale e edge detection', () => {
  const pad = makePad();
  gamepads = [pad];
  pad.axes[0] = GAMEPAD_DEADZONE * 0.5;
  pad.axes[1] = -GAMEPAD_DEADZONE * 0.5;
  input.pollGamepads(0.016);
  assert.equal(input.gamepadSupported, true);
  assert.equal(input.gamepadConnected, true);
  assert.deepEqual(input.movement(), { x: 0, y: 0 });
  pad.axes[0] = 0.5;
  pad.axes[1] = -1;
  input.pollGamepads(0.016);
  const movement = input.movement();
  assert.ok(movement.x > 0 && movement.y > 0);
  assert.ok(Math.hypot(movement.x, movement.y) <= 1.0000001);
  setButton(pad, 0, true);
  input.pollGamepads(0.016);
  assert.equal(input.hit('Space'), true);
  assert.equal(input.down('Space'), true);
  input.endFrame();
  input.pollGamepads(0.016);
  assert.equal(input.hit('Space'), false, 'nessuna ripetizione mentre il bottone resta premuto');
  assert.equal(input.down('Space'), true);
});

test('gamepad mappa B, X, Y, LB/RB/LT, Start, Select, D-pad e stick destro con comandi immediati', () => {
  const pad = makePad();
  gamepads = [pad];
  setButton(pad, 1, true);
  input.pollGamepads(0.016);
  assert.equal(input.hit('KeyE'), true);
  assert.equal(input.hit('ShiftLeft'), false);
  assert.equal(timers.size, 0);
  input.endFrame();
  setButton(pad, 1, false);
  setButton(pad, 2, true);
  setButton(pad, 3, true);
  setButton(pad, 4, true);
  setButton(pad, 5, true);
  setButton(pad, 6, true);
  setButton(pad, 8, true);
  setButton(pad, 9, true);
  setButton(pad, 12, true);
  pad.axes[2] = 1;
  input.pollGamepads(0.1);
  assert.equal(input.hit('ShiftLeft'), true);
  assert.equal(input.hit('KeyQ'), true, 'Y/Triangolo lancia il colpo del personaggio');
  assert.equal(input.hit('Digit1'), true, 'LB attiva il primo potere');
  assert.equal(input.hit('Digit2'), true, 'RB attiva il secondo potere');
  assert.equal(input.hit('Digit3'), true, 'LT attiva il terzo potere');
  assert.equal(input.hit('GamepadSelect'), true);
  assert.equal(input.hit('GamepadStart'), true);
  assert.equal(input.down('KeyW'), true);
  assert.equal(input.down('ArrowUp'), false);
  assert.equal(input.movement().y, 1);
  assert.ok(input.yaw < 0);
});

test('reset non fa ripetere un bottone gamepad ancora tenuto', () => {
  const pad = makePad();
  gamepads = [pad];
  setButton(pad, 0, true);
  input.pollGamepads(0.016);
  assert.equal(input.hit('Space'), true);
  input.reset();
  assert.equal(input.hit('Space'), false);
  assert.equal(input.down('Space'), false);
  input.pollGamepads(0.016);
  assert.equal(input.hit('Space'), false);
  assert.equal(input.down('Space'), true);
  setButton(pad, 0, false);
  input.pollGamepads(0.016);
  assert.equal(input.down('Space'), false);
});

test('disconnessione del gamepad azzera movement e stati premuti', () => {
  const pad = makePad();
  gamepads = [pad];
  setButton(pad, 0, true);
  pad.axes[0] = 1;
  input.pollGamepads(0.016);
  assert.equal(input.down('Space'), true);
  gamepads = [];
  input.pollGamepads(0.016);
  assert.equal(input.gamepadConnected, false);
  assert.equal(input.down('Space'), false);
  assert.deepEqual(input.movement(), { x: 0, y: 0 });
});

test('stick destro e mouse usano lo stesso look libero persistente', () => {
  input.freeMouseLook = false;
  input.locked = true;
  for (const callback of globalListeners.get('mousemove') || []) {
    callback({ movementX: 40, movementY: -20, buttons: 0 });
  }
  assert.equal(input.freeMouseLook, true);
  assert.ok(input.yaw < 0);
  assert.ok(input.pitch < 0);
  input.endFrame();
  assert.equal(input.freeMouseLook, true);
  input.reset();
  assert.equal(input.freeMouseLook, true, 'pausa e reset non devono perdere la modalità mouse');
  input.locked = false;
  canvas.emit('pointerdown', { pointerId: 90, pointerType: 'touch', clientX: 10, clientY: 10 });
  assert.equal(input.freeMouseLook, false);
  canvas.emit('pointerup', { pointerId: 90, pointerType: 'touch' });
  const pad = makePad();
  pad.axes[2] = 1;
  gamepads = [pad];
  input.freeMouseLook = false;
  input.pollGamepads(0.1);
  assert.equal(input.freeMouseLook, true, 'lo stick destro deve accendere il look libero come il mouse');
  gamepads = [];
  input.pollGamepads(0.1);
  input.endFrame();
});

test('stickLook ha i segni del mouse e risposta quadratica', () => {
  assert.deepEqual(stickLook(0, 0), { yaw: 0, pitch: 0 });
  const right = stickLook(1, 0);
  assert.equal(right.yaw, -GAMEPAD_LOOK_YAW, 'levetta a destra: la camera gira come il mouse a destra');
  assert.equal(right.pitch, 0);
  const up = stickLook(0, -1);
  assert.equal(up.pitch, -GAMEPAD_LOOK_PITCH, 'levetta in alto: la camera scende e si guarda in su');
  assert.equal(up.yaw, 0);
  const down = stickLook(0, 1);
  assert.equal(down.pitch, GAMEPAD_LOOK_PITCH);
  // Metà deflessione vale un quarto della velocità: fine al centro, rapida a fondo corsa.
  assert.equal(stickLook(0.5, 0).yaw, -GAMEPAD_LOOK_YAW * 0.25);
  assert.equal(stickLook(-0.5, 0).yaw, GAMEPAD_LOOK_YAW * 0.25);
  assert.ok(Math.abs(stickLook(1, 1).yaw) <= GAMEPAD_LOOK_YAW, 'la diagonale non supera la velocità massima');
  assert.ok(Math.abs(stickLook(1, 1).pitch) <= GAMEPAD_LOOK_PITCH);
});

test('levetta destra sotto la deadzone non muove la camera', () => {
  const pad = makePad();
  pad.axes[2] = GAMEPAD_DEADZONE * 0.5;
  pad.axes[3] = -GAMEPAD_DEADZONE * 0.4;
  gamepads = [pad];
  input.freeMouseLook = false;
  input.pollGamepads(0.5);
  assert.equal(input.yaw, 0);
  assert.equal(input.pitch, 0);
  assert.equal(input.freeMouseLook, false, 'uno stick a riposo non deve spegnere il riallineamento');
});

test('la camera con lo stick resta dove la metti, come col mouse', () => {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  const rig = new ThirdPersonCamera(camera);
  const position = new THREE.Vector3(0, 0, 0);
  const forward = { x: 0, y: 1 };
  rig.reset(position, 0);
  const pad = makePad();
  gamepads = [pad];
  const frame = (seconds = 1 / 60) => {
    input.pollGamepads(seconds);
    const view = rig.update(position, 0, forward, seconds, { yaw: input.yaw, pitch: input.pitch }, false, input.freeMouseLook);
    input.endFrame();
    return view;
  };
  for (let i = 0; i < 10; i++) frame();
  assert.equal(rig.manualYaw, 0, 'stick a riposo: la camera resta dietro al personaggio');
  // Mezzo secondo di levetta a destra a fondo corsa: mezzo giro al secondo.
  pad.axes[2] = 1;
  for (let i = 0; i < 30; i++) frame();
  assert.ok(Math.abs(rig.manualYaw + GAMEPAD_LOOK_YAW * 0.5) < 0.06, `manualYaw ${rig.manualYaw}`);
  pad.axes[2] = 0;
  // Poi si corre in avanti per due secondi: l'angolo scelto non deve tornare indietro.
  for (let i = 0; i < 120; i++) frame();
  assert.ok(Math.abs(rig.manualYaw + GAMEPAD_LOOK_YAW * 0.5) < 0.06, 'il riallineamento assistito non deve mangiarsi la visuale scelta');
});

console.log(`\n${tests} test input superati.`);
