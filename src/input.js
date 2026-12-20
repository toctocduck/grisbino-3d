import { touchDevice } from './device.js';

export const GAMEBOY_CHARGE_DELAY = 250;

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.touchKeys = new Set();
    this.pressed = new Set();
    this.yaw = 0; this.pitch = 0;
    this.locked = false;
    this.wasLocked = false;
    this.onUnlock = () => {};
    this.touch = touchDevice;
    this.cameraPointer = null;
    this.gameboyPointers = new Map();
    this.gameboyButtons = [...document.querySelectorAll('.gameboy-key[data-code]')];
    this.gameboyB = document.getElementById('gameboy-b');

    const stop = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    addEventListener('keydown', (event) => {
      if (stop.includes(event.code)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    addEventListener('keyup', (event) => this.keys.delete(event.code));
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });

    canvas.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') {
        if (event.button !== 0) return;
        if (!this.locked) canvas.requestPointerLock?.();
        else this.pressed.add('Mouse0');
        return;
      }
      if (this.cameraPointer) return;
      this.cameraPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    canvas.addEventListener('pointermove', (event) => {
      const pointer = this.cameraPointer;
      if (!pointer || pointer.id !== event.pointerId) return;
      const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
      this.yaw -= dx * 0.005;
      this.pitch += dy * 0.005;
      pointer.x = event.clientX; pointer.y = event.clientY;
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
      else if (this.wasLocked) { this.wasLocked = false; this.onUnlock(); }
    });
    addEventListener('mousemove', (event) => {
      if (this.locked) { this.yaw -= event.movementX * 0.0025; this.pitch += event.movementY * 0.0025; }
      else if (!this.touch && (event.buttons & 1)) { this.yaw -= event.movementX * 0.005; this.pitch += event.movementY * 0.005; }
    });

    this._setupGameboyButtons();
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
  }

  _stopEvent(event) {
    event.preventDefault();
    event.stopPropagation();
  }

  _setupGameboyButtons() {
    for (const button of this.gameboyButtons) {
      const code = button.dataset.code;
      button.addEventListener('pointerdown', (event) => {
        this._stopEvent(event);
        if (this.gameboyPointers.has(event.pointerId)) return;
        button.setPointerCapture?.(event.pointerId);
        this.gameboyPointers.set(event.pointerId, { button, codes: [code], kind: 'key', timer: null });
        this._pressTouch(code);
        button.classList.add('active');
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

    const button = this.gameboyB;
    if (!button) return;
    button.addEventListener('pointerdown', (event) => {
      this._stopEvent(event);
      if (this.gameboyPointers.has(event.pointerId)) return;
      button.setPointerCapture?.(event.pointerId);
      const pointerId = event.pointerId;
      const action = { button, codes: [], kind: 'b', timer: null, chargeSent: false };
      this.gameboyPointers.set(pointerId, action);
      button.classList.add('active');
      action.timer = setTimeout(() => {
        action.timer = null;
        if (this.gameboyPointers.get(pointerId) !== action) return;
        action.chargeSent = true;
        action.codes = ['ShiftLeft'];
        this._pressTouch('ShiftLeft');
      }, GAMEBOY_CHARGE_DELAY);
    });
    const releaseB = (event, cancelled) => {
      const action = this.gameboyPointers.get(event.pointerId);
      if (!action || action.kind !== 'b') return;
      this._stopEvent(event);
      this.gameboyPointers.delete(event.pointerId);
      if (action.timer !== null) { clearTimeout(action.timer); action.timer = null; }
      for (const code of action.codes) {
        this._releaseTouch(code);
        if (cancelled && !this.down(code)) this.pressed.delete(code);
      }
      this._updateActive(button);
      if (!cancelled && !action.chargeSent && !this.down('KeyE')) this.pressed.add('KeyE');
    };
    button.addEventListener('pointerup', (event) => releaseB(event, false));
    button.addEventListener('pointercancel', (event) => releaseB(event, true));
    button.addEventListener('lostpointercapture', (event) => releaseB(event, true));
    button.addEventListener('click', (event) => this._stopEvent(event));
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  movement() {
    let x = (this.down('KeyD') ? 1 : 0) - (this.down('KeyA') ? 1 : 0);
    let y = (this.down('KeyW') ? 1 : 0) - (this.down('KeyS') ? 1 : 0);
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    return { x, y };
  }

  down(...codes) { return codes.some((code) => this.keys.has(code) || this.touchKeys.has(code)); }
  hit(...codes) { return codes.some((code) => this.pressed.has(code)); }
  endFrame() { this.pressed.clear(); this.yaw = 0; this.pitch = 0; }

  reset() {
    for (const action of this.gameboyPointers.values()) {
      if (action.timer !== null) clearTimeout(action.timer);
    }
    this.gameboyPointers.clear();
    this.keys.clear(); this.touchKeys.clear(); this.pressed.clear();
    this.yaw = 0; this.pitch = 0;
    this.cameraPointer = null;
    for (const button of [...this.gameboyButtons, this.gameboyB]) button?.classList.remove('active');
  }
}
