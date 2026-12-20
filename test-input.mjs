import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

Object.defineProperty(globalThis, 'navigator', {
  value: { maxTouchPoints: 5, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Version/17.0 Safari/605.1.15' },
  configurable: true,
});
globalThis.matchMedia = () => ({ matches: true });

const { detectTouchDevice, detectSafari, touchDevice } = await import('./src/device.js');
const { Input, GAMEBOY_CHARGE_DELAY } = await import('./src/input.js');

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
  }
  setPointerCapture() {}
  requestPointerLock() {}
}

class Document extends EventTarget {
  constructor(buttons, b) {
    super();
    this.buttons = buttons;
    this.b = b;
    this.hidden = false;
    this.pointerLockElement = null;
  }
  getElementById(id) { return id === 'gameboy-b' ? this.b : null; }
  querySelectorAll(selector) {
    assert.equal(selector, '.gameboy-key[data-code]');
    return this.buttons;
  }
}

const up = new Element('dpad-up', 'KeyW');
const down = new Element('dpad-down', 'KeyS');
const left = new Element('dpad-left', 'KeyA');
const right = new Element('dpad-right', 'KeyD');
const a = new Element('gameboy-a', 'Space');
const b = new Element('gameboy-b');
const buttons = [up, down, left, right, a];
const document = new Document(buttons, b);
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
const runNextTimer = () => {
  const next = timers.entries().next().value;
  assert.ok(next, 'timer assente');
  const [id, timer] = next;
  timers.delete(id);
  timer.callback();
  return timer;
};

assert.equal(touchDevice, true);
const input = new Input(canvas);
let tests = 0;
function test(name, callback) {
  callback();
  input.reset();
  input.endFrame();
  timers.clear();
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

test('HTML e CSS contengono solo i controlli Game Boy e le safe-area', () => {
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('./src/style.css', import.meta.url), 'utf8');
  for (const id of ['gameboy-dpad', 'gameboy-a', 'gameboy-b', 'touch-pause', 'touch-mute']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(html.includes('>Start</button>'));
  assert.ok(html.includes('>Select</button>'));
  for (const old of ['id="joystick"', 'id="touch-slap"', 'id="touch-charge"', 'id="touch-jump"', 'id="minigame-touch"', 'data-mg=']) {
    assert.ok(!html.includes(old), old);
  }
  assert.ok(css.includes('.touch-device .touch-only'));
  assert.ok(css.includes('env(safe-area-inset-bottom)'));
  assert.ok(css.includes('touch-action: manipulation'));
  assert.ok(!css.includes('#joystick'));
  assert.ok(!css.includes('#minigame-touch'));
});

test('D-pad supporta diagonali senza ruotare la camera con le frecce', () => {
  left.emit('pointerdown', { pointerId: 1 });
  up.emit('pointerdown', { pointerId: 2 });
  assert.equal(input.down('KeyA', 'KeyW'), true);
  assert.equal(input.down('ArrowLeft', 'ArrowUp'), false);
  const movement = input.movement();
  assert.ok(Math.abs(movement.x + Math.SQRT1_2) < 1e-9);
  assert.ok(Math.abs(movement.y - Math.SQRT1_2) < 1e-9);
  left.emit('pointerup', { pointerId: 1 });
  assert.equal(input.down('KeyA'), false);
  assert.equal(input.down('KeyW'), true);
  up.emit('pointerup', { pointerId: 2 });
});

test('A emette un impulso e resta premuta per la planata', () => {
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

test('B breve emette Slap solo al rilascio e cancella il timer', () => {
  b.emit('pointerdown', { pointerId: 5 });
  assert.equal(input.hit('KeyE', 'ShiftLeft'), false);
  assert.equal(timers.size, 1);
  assert.equal([...timers.values()][0].delay, GAMEBOY_CHARGE_DELAY);
  b.emit('pointerup', { pointerId: 5 });
  assert.equal(input.hit('KeyE'), true);
  assert.equal(input.hit('ShiftLeft'), false);
  assert.equal(timers.size, 0);
});

test('B lungo emette solo Stivalata, anche se rilasciato prima del frame', () => {
  b.emit('pointerdown', { pointerId: 6 });
  runNextTimer();
  assert.equal(input.hit('ShiftLeft'), true);
  assert.equal(input.hit('KeyE'), false);
  assert.equal(input.down('ShiftLeft'), true);
  input.endFrame();
  assert.equal(input.down('ShiftLeft'), true);
  b.emit('pointerup', { pointerId: 6 });
  assert.equal(input.down('ShiftLeft'), false);
  assert.equal(input.hit('KeyE'), false);

  b.emit('pointerdown', { pointerId: 7 });
  runNextTimer();
  b.emit('pointerup', { pointerId: 7 });
  assert.equal(input.hit('ShiftLeft'), true);
  assert.equal(input.hit('KeyE'), false);
});

test('B annullato non emette comandi', () => {
  b.emit('pointerdown', { pointerId: 8 });
  b.emit('pointercancel', { pointerId: 8 });
  assert.equal(input.hit('KeyE', 'ShiftLeft'), false);
  assert.equal(input.down('ShiftLeft'), false);
  assert.equal(timers.size, 0);
});

test('il rilascio touch non cancella un tasto fisico ancora premuto', () => {
  key('keydown', 'Space');
  a.emit('pointerdown', { pointerId: 9 });
  a.emit('pointerup', { pointerId: 9 });
  assert.equal(input.down('Space'), true);
  key('keyup', 'Space');
  assert.equal(input.down('Space'), false);
});

test('D-pad, A e B lunga funzionano in multitouch', () => {
  left.emit('pointerdown', { pointerId: 10 });
  a.emit('pointerdown', { pointerId: 11 });
  b.emit('pointerdown', { pointerId: 12 });
  runNextTimer();
  assert.equal(input.down('KeyA'), true);
  assert.equal(input.down('Space'), true);
  assert.equal(input.down('ShiftLeft'), true);
  left.emit('pointerup', { pointerId: 10 });
  a.emit('pointerup', { pointerId: 11 });
  b.emit('pointerup', { pointerId: 12 });
  assert.equal(input.hit('KeyE'), false);
});

test('reset interrompe timer, tocchi e stati attivi', () => {
  b.emit('pointerdown', { pointerId: 13 });
  runNextTimer();
  assert.equal(input.down('ShiftLeft'), true);
  input.reset();
  assert.equal(input.down('ShiftLeft'), false);
  assert.equal(input.hit('KeyE', 'ShiftLeft'), false);
  assert.equal(timers.size, 0);
  assert.equal(b.classList.contains('active'), false);
});

console.log(`\n${tests} test input superati.`);
