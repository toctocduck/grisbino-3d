export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.yaw = 0; this.pitch = 0;
    this.locked = false;
    this.wasLocked = false;
    this.onUnlock = () => {};
    this.touch = globalThis.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    this.moveX = 0; this.moveY = 0;
    this.cameraPointer = null;
    this.joystickPointer = null;
    this.actionPointers = new Map();
    this.joystick = document.getElementById('joystick');
    this.knob = document.getElementById('joystick-knob');
    this.actionButtons = [...document.querySelectorAll('[data-code]')];

    const stop = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    addEventListener('keydown', (e) => {
      if (stop.includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        if (e.button !== 0) return;
        if (!this.locked) canvas.requestPointerLock?.();
        else this.pressed.add('Mouse0');
        return;
      }
      if (this.cameraPointer) return;
      this.cameraPointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = this.cameraPointer;
      if (!p || p.id !== e.pointerId) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      this.yaw -= dx * 0.005;
      this.pitch += dy * 0.005;
      p.x = e.clientX; p.y = e.clientY;
      e.preventDefault();
    });
    const endCamera = (e) => {
      if (this.cameraPointer?.id === e.pointerId) this.cameraPointer = null;
    };
    canvas.addEventListener('pointerup', endCamera);
    canvas.addEventListener('pointercancel', endCamera);
    canvas.addEventListener('lostpointercapture', endCamera);
    canvas.addEventListener('contextmenu', (e) => { if (this.touch) e.preventDefault(); });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) this.wasLocked = true;
      else if (this.wasLocked) { this.wasLocked = false; this.onUnlock(); }
    });
    addEventListener('mousemove', (e) => {
      if (this.locked) { this.yaw -= e.movementX * 0.0025; this.pitch += e.movementY * 0.0025; }
      else if (!this.touch && (e.buttons & 1)) { this.yaw -= e.movementX * 0.005; this.pitch += e.movementY * 0.005; }
    });

    this._setupJoystick();
    this._setupActionButtons();
  }

  _setupJoystick() {
    if (!this.joystick || !this.knob) return;
    const update = (e) => {
      const rect = this.joystick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const max = rect.width * 0.34;
      const distance = Math.hypot(dx, dy);
      if (distance > max) { dx *= max / distance; dy *= max / distance; }
      this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      const length = Math.hypot(dx, dy);
      const magnitude = length / max;
      if (magnitude < 0.16) { this.moveX = 0; this.moveY = 0; return; }
      const response = (magnitude - 0.16) / (1 - 0.16);
      this.moveX = (dx / (length || 1)) * response;
      this.moveY = -(dy / (length || 1)) * response;
    };
    this.joystick.addEventListener('pointerdown', (e) => {
      if (this.joystickPointer !== null) return;
      this.joystickPointer = e.pointerId;
      this.joystick.setPointerCapture?.(e.pointerId);
      update(e);
      e.preventDefault(); e.stopPropagation();
    });
    this.joystick.addEventListener('pointermove', (e) => {
      if (this.joystickPointer !== e.pointerId) return;
      update(e);
      e.preventDefault(); e.stopPropagation();
    });
    const release = (e) => {
      if (this.joystickPointer !== e.pointerId) return;
      this.joystickPointer = null;
      this.moveX = 0; this.moveY = 0;
      this.knob.style.transform = '';
      e.preventDefault(); e.stopPropagation();
    };
    this.joystick.addEventListener('pointerup', release);
    this.joystick.addEventListener('pointercancel', release);
    this.joystick.addEventListener('lostpointercapture', release);
    this.joystick.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _setupActionButtons() {
    for (const button of this.actionButtons) {
      const code = button.dataset.code;
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        button.setPointerCapture?.(e.pointerId);
        if (!this.keys.has(code)) this.pressed.add(code);
        this.keys.add(code);
        this.actionPointers.set(e.pointerId, { button, code });
        button.classList.add('active');
      });
      const release = (e) => {
        const action = this.actionPointers.get(e.pointerId);
        if (!action) return;
        this.actionPointers.delete(e.pointerId);
        const stillDown = [...this.actionPointers.values()].some((a) => a.code === code);
        if (!stillDown) this.keys.delete(code);
        button.classList.toggle('active', stillDown);
        e.preventDefault(); e.stopPropagation();
      };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
      button.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  movement() {
    let x = (this.down('KeyD') ? 1 : 0) - (this.down('KeyA') ? 1 : 0);
    let y = (this.down('KeyW') ? 1 : 0) - (this.down('KeyS') ? 1 : 0);
    x += this.moveX; y += this.moveY;
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    return { x, y };
  }

  down(...codes) { return codes.some((c) => this.keys.has(c)); }
  hit(...codes) { return codes.some((c) => this.pressed.has(c)); }
  endFrame() { this.pressed.clear(); this.yaw = 0; this.pitch = 0; }

  reset() {
    this.keys.clear(); this.pressed.clear();
    this.yaw = 0; this.pitch = 0;
    this.moveX = 0; this.moveY = 0;
    this.cameraPointer = null;
    this.joystickPointer = null;
    if (this.knob) this.knob.style.transform = '';
    this.actionPointers.clear();
    for (const button of this.actionButtons) button.classList.remove('active');
  }
}
