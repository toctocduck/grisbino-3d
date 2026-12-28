// I comandi del duello: due canali separati, uno per giocatore.
//
// L'Input del gioco unisce tastiera, touch e un solo pad in un flusso solo:
// va benissimo per Grisbino, non per due persone sullo stesso PC. Qui ogni
// giocatore ha il suo stato: una mappa di tasti oppure un indice di pad.
//
// Il modulo non tocca il DOM: la schermata gli passa `keydown`/`keyup` e i pad
// letti da `navigator.getGamepads()`. Espone la stessa interfaccia minima che
// Player.update si aspetta (`movement`, `hit`, `down`), così il personaggio del
// duello è lo stesso Player del gioco e non una copia che si comporta diverso.

import { DUEL_BOARDS } from './duel.js';

/** Codice della tastiera → gesto. Sono i codici che chiede Player.update. */
const CODE_ACTION = Object.freeze({
  Space: 'jump', KeyK: 'jump',
  KeyE: 'attack', KeyL: 'attack',
  ShiftLeft: 'dash', KeyJ: 'dash', ShiftRight: 'dash',
});

/** Bottone del pad → gesto: A salta, B scatta, X attacca. */
const BUTTON_ACTION = Object.freeze({ 0: 'jump', 1: 'dash', 2: 'attack' });
export const DUEL_PAD_DEADZONE = 0.2;

/** Levetta sinistra con zona morta, in coordinate di gioco (y avanti positivo). */
export function padStick(axes = []) {
  const rawX = Number(axes?.[0]) || 0;
  const rawY = Number(axes?.[1]) || 0;
  const clean = (value) => {
    const magnitude = Math.abs(value);
    if (magnitude <= DUEL_PAD_DEADZONE) return 0;
    return Math.sign(value) * (magnitude - DUEL_PAD_DEADZONE) / (1 - DUEL_PAD_DEADZONE);
  };
  const forward = -clean(rawY);
  return { x: clean(rawX), y: forward === 0 ? 0 : forward };
}

/** I gesti premuti in questo fotogramma su un pad, senza tastiera. */
export function padActions(pad) {
  const actions = new Set();
  const buttons = pad?.buttons || [];
  for (const [index, action] of Object.entries(BUTTON_ACTION)) {
    const button = buttons[Number(index)];
    const pressed = typeof button === 'object' && button !== null ? button.pressed === true || Number(button.value) > 0.5 : false;
    if (pressed) actions.add(action);
  }
  return actions;
}

/** Quanti controller risultano collegati adesso (0, 1 o 2). */
export function connectedPads() {
  let pads = null;
  try { pads = globalThis.navigator?.getGamepads?.() || null; } catch { return 0; }
  if (!pads) return 0;
  let count = 0;
  for (const pad of pads) if (pad) count += 1;
  return Math.min(2, count);
}

export class DuelPad {
  /**
   * @param {{board?:'p1'|'p2'|null, index?:number|null, name?:string}} options
   *   `board` è la mappa di tasti della tastiera, `index` l'indice del pad. Un
   *   giocatore può avere l'uno, l'altro o tutti e due.
   */
  constructor({ board = 'p1', index = null, name = 'Giocatore' } = {}) {
    this.name = name;
    this.board = DUEL_BOARDS[board] ? board : 'p1';
    this.keys = DUEL_BOARDS[this.board];
    this.index = Number.isInteger(index) && index >= 0 ? index : null;
    this.held = new Set();
    this.pressed = new Set();
    this.codes = new Set();
    this.stick = { x: 0, y: 0 };
    this.padHeld = new Set();
    this.padPressed = new Set();
    this.enabled = true;
  }

  /** I tasti che questo giocatore ascolta: tutto il resto è dell'altro. */
  get bound() {
    return new Set([this.keys.up, this.keys.down, this.keys.left, this.keys.right, this.keys.jump, this.keys.attack, this.keys.dash]);
  }

  accepts(code) {
    return this.enabled && this.bound.has(code);
  }

  press(code) {
    if (!this.accepts(code) || this.codes.has(code)) return false;
    this.codes.add(code);
    const action = CODE_ACTION[code];
    if (action) { this.held.add(action); this.pressed.add(action); }
    return true;
  }

  release(code) {
    if (!this.codes.delete(code)) return false;
    const action = CODE_ACTION[code];
    if (action && ![...this.codes].some((other) => CODE_ACTION[other] === action)) this.held.delete(action);
    return true;
  }

  /** Toglie i tasti rimasti premuti: cambio schermata, pausa, morte. */
  clear() {
    this.codes.clear(); this.held.clear(); this.pressed.clear();
    this.padHeld.clear(); this.padPressed.clear();
    this.stick.x = 0; this.stick.y = 0;
  }

  /**
   * Legge il pad di questo giocatore. `pads` è la lista di
   * `navigator.getGamepads()`; senza `index` non tocca niente.
   */
  poll(pads = []) {
    if (!this.enabled || this.index === null) { this.stick = { x: 0, y: 0 }; this.padHeld.clear(); return this; }
    const list = Array.isArray(pads) ? pads : [...pads];
    const pad = list.find((candidate) => candidate && Number(candidate.index) === this.index) || null;
    if (!pad) { this.stick = { x: 0, y: 0 }; this.padHeld.clear(); this.padPressed.clear(); return this; }
    this.stick = padStick(pad.axes);
    const actions = padActions(pad);
    this.padPressed.clear();
    for (const action of actions) if (!this.padHeld.has(action)) this.padPressed.add(action);
    this.padHeld = actions;
    return this;
  }

  /** Direzione voluta: pad se c'è, altrimenti tastiera. y positivo è avanti. */
  movement() {
    if (this.index !== null && (this.stick.x !== 0 || this.stick.y !== 0)) return { ...this.stick };
    let x = 0, y = 0;
    if (this.codes.has(this.keys.left)) x -= 1;
    if (this.codes.has(this.keys.right)) x += 1;
    if (this.codes.has(this.keys.up)) y += 1;
    if (this.codes.has(this.keys.down)) y -= 1;
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    return { x, y };
  }

  /** `hit('Space')` significa «il gesto di Space premuto adesso». */
  hit(...codes) {
    for (const code of codes) {
      const action = CODE_ACTION[code];
      if (!action) continue;
      if (this.pressed.has(action) || this.padPressed.has(action)) return true;
    }
    return false;
  }

  down(...codes) {
    for (const code of codes) {
      const action = CODE_ACTION[code];
      if (!action) continue;
      if (this.held.has(action) || this.padHeld.has(action)) return true;
    }
    return false;
  }

  endFrame() {
    this.pressed.clear();
    this.padPressed.clear();
  }
}
