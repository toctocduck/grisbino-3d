import { touchUi } from './device.js';

export const GAMEPAD_DEADZONE = 0.18;
// Levetta destra come il mouse: rad/s di imbardata e di inclinazione a fondo
// corsa. Il giro completo dura circa un secondo e un quinto.
export const GAMEPAD_LOOK_YAW = 5;
export const GAMEPAD_LOOK_PITCH = 2.2;

const GAMEPAD_BUTTONS = new Map([
  [0, 'Space'],
  [1, 'KeyE'],
  [2, 'ShiftLeft'],
  [3, 'KeyQ'],
  [4, 'Digit1'],
  [5, 'Digit2'],
  [6, 'Digit3'],
  [8, 'GamepadSelect'],
  [9, 'GamepadStart'],
  [12, 'KeyW'],
  [13, 'KeyS'],
  [14, 'KeyA'],
  [15, 'KeyD'],
]);

/**
 * Levetta destra della camera: stessa visuale del mouse, ma a velocità invece
 * che a spostamento. La risposta è quadratica, quindi al centro si mira piano e
 * a fondo corsa si gira in fretta, e i valori restituiti hanno già i segni dei
 * delta del mouse: `yaw` negativo quando la levetta va a destra, `pitch`
 * positivo quando va in basso.
 */
export function stickLook(axisX, axisY) {
  const length = Math.hypot(axisX, axisY);
  if (!(length > 0)) return { yaw: 0, pitch: 0 };
  const clamped = Math.min(1, length);
  const factor = (clamped * clamped) / length;
  return { yaw: (-axisX * factor * GAMEPAD_LOOK_YAW) || 0, pitch: (axisY * factor * GAMEPAD_LOOK_PITCH) || 0 };
}

function gamepadAxis(pad, index) {
  const value = Number(pad?.axes?.[index]) || 0;
  const magnitude = Math.abs(value);
  if (magnitude <= GAMEPAD_DEADZONE) return 0;
  return Math.sign(value) * (magnitude - GAMEPAD_DEADZONE) / (1 - GAMEPAD_DEADZONE);
}

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.touchKeys = new Set();
    this.gamepadKeys = new Set();
    this.gamepadPrevious = new Set();
    this.gamepadMove = { x: 0, y: 0 };
    this.gamepadSupported = typeof globalThis.navigator?.getGamepads === 'function';
    this.gamepadConnected = false;
    this.gamepadId = '';
    this.gamepadIndex = null;
    this.onGamepadChange = () => {};
    this.pressed = new Set();
    this.yaw = 0;
    this.pitch = 0;
    this.locked = false;
    this.wasLocked = false;
    this.onUnlock = () => {};
    this.touch = touchUi;
    this.freeMouseLook = !this.touch;
    this.cameraPointer = null;
    this.gameboyPointers = new Map();
    this.virtualMove = { x: 0, y: 0 };
    this.joystick = document.getElementById('gameboy-joystick');
    this.joystickRing = this.joystick?.querySelector('.joystick-ring');
    this.joystickKnob = document.getElementById('joystick-knob');
    this.joystickPointer = null;
    this.gameboyButtons = [...document.querySelectorAll('.gameboy-key[data-code]')];

    const stop = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    // Chi scrive nella console dei codici non sta giocando: niente tasti al
    // gioco e niente preventDefault, altrimenti lo spazio non si può digitare.
    const typing = (target) => {
      const tag = target?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable === true;
    };
    addEventListener('keydown', (event) => {
      if (typing(event.target)) return;
      if (stop.includes(event.code)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    addEventListener('keyup', (event) => {
      if (typing(event.target)) return;
      this.keys.delete(event.code);
    });
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });

    canvas.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') {
        if (event.button !== 0) return;
        this.freeMouseLook = true;
        if (!this.locked) canvas.requestPointerLock?.();
        else this.pressed.add('Mouse0');
        return;
      }
      this.freeMouseLook = false;
      if (this.cameraPointer) return;
      this.cameraPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    canvas.addEventListener('pointermove', (event) => {
      const pointer = this.cameraPointer;
      if (!pointer || pointer.id !== event.pointerId) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      this.yaw -= dx * 0.003;
      this.pitch += dy * 0.002;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      event.preventDefault();
    });
    const endCamera = (event) => {
      if (this.cameraPointer?.id === event.pointerId) this.cameraPointer = null;
    };
    canvas.addEventListener('pointerup', endCamera);
    canvas.addEventListener('pointercancel', endCamera);
    canvas.addEventListener('lostpointercapture', endCamera);
    canvas.addEventListener('contextmenu', (event) => { if (this.touch) event.preventDefault(); });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) this.wasLocked = true;
      else if (this.wasLocked) {
        this.wasLocked = false;
        this.onUnlock();
      }
    });
    addEventListener('mousemove', (event) => {
      if (this.locked) {
        this.freeMouseLook = true;
        this.yaw -= event.movementX * 0.0025;
        this.pitch += event.movementY * 0.0025;
      } else if (!this.touch && (event.buttons & 1)) {
        this.freeMouseLook = true;
        this.yaw -= event.movementX * 0.005;
        this.pitch += event.movementY * 0.003;
      }
    });

    this._setupGameboyButtons();
    this._setupJoystick();
  }

  _setupJoystick() {
    if (!this.joystickRing || !this.joystickKnob) return;
    const update = (event) => {
      const rect = this.joystickRing.getBoundingClientRect();
      const radius = rect.width * 0.34;
      let dx = event.clientX - (rect.left + rect.width / 2);
      let dy = event.clientY - (rect.top + rect.height / 2);
      const distance = Math.hypot(dx, dy);
      if (distance > radius) { dx = dx / distance * radius; dy = dy / distance * radius; }
      this.virtualMove.x = dx / radius;
      this.virtualMove.y = -dy / radius;
      this.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    this.joystickRing.addEventListener('pointerdown', (event) => {
      this._stopEvent(event);
      if (this.joystickPointer !== null) return;
      this.joystickPointer = event.pointerId;
      this.joystickRing.setPointerCapture?.(event.pointerId);
      this.joystick.classList.add('active');
      update(event);
    });
    this.joystickRing.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.joystickPointer) return;
      this._stopEvent(event);
      update(event);
    });
    const release = (event) => {
      if (event.pointerId !== this.joystickPointer) return;
      this._stopEvent(event);
      this.joystickPointer = null;
      this.virtualMove.x = 0;
      this.virtualMove.y = 0;
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
      this.joystick.classList.remove('active');
    };
    this.joystickRing.addEventListener('pointerup', release);
    this.joystickRing.addEventListener('pointercancel', release);
    this.joystickRing.addEventListener('lostpointercapture', release);
  }

  _pressTouch(code) {
    if (!this.down(code)) this.pressed.add(code);
    this.touchKeys.add(code);
  }

  _releaseTouch(code) {
    const stillDown = [...this.gameboyPointers.values()].some((action) => action.codes.includes(code));
    if (!stillDown) this.touchKeys.delete(code);
  }

  _updateActive(button) {
    const active = [...this.gameboyPointers.values()].some((action) => action.button === button);
    button.classList.toggle('active', active);
    button.setAttribute?.('aria-pressed', String(active));
  }

  _stopEvent(event) {
    event.preventDefault();
    event.stopPropagation();
  }

  _setupGameboyButtons() {
    for (const button of this.gameboyButtons) {
      const code = button.dataset.code;
      button.setAttribute?.('aria-pressed', 'false');
      button.addEventListener('pointerdown', (event) => {
        this._stopEvent(event);
        if (this.gameboyPointers.has(event.pointerId)) return;
        button.setPointerCapture?.(event.pointerId);
        this.gameboyPointers.set(event.pointerId, { button, codes: [code], kind: 'key' });
        this._pressTouch(code);
        this._updateActive(button);
      });
      const release = (event, cancelled) => {
        const action = this.gameboyPointers.get(event.pointerId);
        if (!action || action.kind !== 'key') return;
        this._stopEvent(event);
        this.gameboyPointers.delete(event.pointerId);
        for (const releasedCode of action.codes) {
          this._releaseTouch(releasedCode);
          if (cancelled && !this.down(releasedCode)) this.pressed.delete(releasedCode);
        }
        this._updateActive(button);
      };
      button.addEventListener('pointerup', (event) => release(event, false));
      button.addEventListener('pointercancel', (event) => release(event, true));
      button.addEventListener('lostpointercapture', (event) => release(event, true));
      button.addEventListener('click', (event) => this._stopEvent(event));
      button.addEventListener('contextmenu', (event) => event.preventDefault());
    }

  }

  pollGamepads(dt = 0) {
    const pads = globalThis.navigator?.getGamepads?.() || [];
    let pad = null;
    if (this.gamepadIndex !== null) {
      pad = [...pads].find((candidate) => candidate && candidate.index === this.gamepadIndex) || null;
    }
    if (!pad) pad = [...pads].find(Boolean) || null;
    const connected = Boolean(pad);
    const id = pad?.id || '';
    if (connected !== this.gamepadConnected || (connected && id !== this.gamepadId)) {
      this.gamepadConnected = connected;
      this.gamepadId = id;
      this.gamepadIndex = pad ? Number(pad.index) || 0 : null;
      this.onGamepadChange(connected, id);
    } else if (connected) {
      this.gamepadIndex = Number(pad.index) || 0;
    }

    if (!pad) {
      this.gamepadKeys.clear();
      this.gamepadPrevious.clear();
      this.gamepadMove.x = 0;
      this.gamepadMove.y = 0;
      return;
    }

    const current = new Set();
    for (const [index, code] of GAMEPAD_BUTTONS) {
      const button = pad.buttons?.[index];
      if (button?.pressed || (Number(button?.value) || 0) > 0.5) current.add(code);
    }
    for (const code of current) {
      if (!this.gamepadPrevious.has(code)) this.pressed.add(code);
    }
    this.gamepadPrevious = current;
    this.gamepadKeys.clear();
    for (const code of current) this.gamepadKeys.add(code);

    let x = Number(pad.axes?.[0]) || 0;
    let y = -(Number(pad.axes?.[1]) || 0);
    const length = Math.hypot(x, y);
    if (length <= GAMEPAD_DEADZONE) {
      x = 0;
      y = 0;
    } else {
      const scaled = Math.min(1, (length - GAMEPAD_DEADZONE) / (1 - GAMEPAD_DEADZONE)) / length;
      x *= scaled;
      y *= scaled;
    }
    this.gamepadMove.x = x;
    this.gamepadMove.y = y;
    // Stick destro: entra nello stesso canale del mouse e tiene la camera dove
    // la metti, senza riallineamento automatico dietro al personaggio.
    const look = stickLook(gamepadAxis(pad, 2), gamepadAxis(pad, 3));
    if (look.yaw !== 0 || look.pitch !== 0) {
      this.freeMouseLook = true;
      this.yaw += look.yaw * dt;
      this.pitch += look.pitch * dt;
    }
  }

  movement() {
    let x = (this.down('KeyD') ? 1 : 0) - (this.down('KeyA') ? 1 : 0);
    let y = (this.down('KeyW') ? 1 : 0) - (this.down('KeyS') ? 1 : 0);
    x += this.gamepadMove.x + this.virtualMove.x;
    y += this.gamepadMove.y + this.virtualMove.y;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  down(...codes) {
    return codes.some((code) => this.keys.has(code) || this.touchKeys.has(code) || this.gamepadKeys.has(code));
  }

  hit(...codes) {
    return codes.some((code) => this.pressed.has(code));
  }

  consume(...codes) {
    for (const code of codes) this.pressed.delete(code);
  }

  endFrame() {
    this.pressed.clear();
    this.yaw = 0;
    this.pitch = 0;
  }

  reset() {
    this.gameboyPointers.clear();
    this.keys.clear();
    this.touchKeys.clear();
    this.gamepadKeys.clear();
    this.gamepadMove.x = 0;
    this.gamepadMove.y = 0;
    this.virtualMove.x = 0;
    this.virtualMove.y = 0;
    this.joystickPointer = null;
    if (this.joystickKnob) this.joystickKnob.style.transform = 'translate(0px, 0px)';
    this.joystick?.classList.remove('active');
    this.pressed.clear();
    this.yaw = 0;
    this.pitch = 0;
    this.cameraPointer = null;
    for (const button of this.gameboyButtons) {
      button?.classList.remove('active');
      button?.setAttribute?.('aria-pressed', 'false');
    }
  }
}
