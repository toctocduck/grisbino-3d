export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.yaw = 0; this.pitch = 0;
    this.locked = false;
    this.wasLocked = false;
    this.onUnlock = () => {};
    const stop = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    addEventListener('keydown', (e) => {
      if (stop.includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('click', () => { if (!this.locked) canvas.requestPointerLock?.(); });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) this.wasLocked = true;
      else if (this.wasLocked) { this.wasLocked = false; this.onUnlock(); }
    });
    addEventListener('mousemove', (e) => {
      if (this.locked) { this.yaw -= e.movementX * 0.0025; this.pitch += e.movementY * 0.0025; }
      else if (e.buttons & 1) { this.yaw -= e.movementX * 0.005; this.pitch += e.movementY * 0.005; }
    });
    canvas.addEventListener('mousedown', (e) => { if (this.locked && e.button === 0) this.pressed.add('Mouse0'); });
  }
  down(...codes) { return codes.some((c) => this.keys.has(c)); }
  hit(...codes) { return codes.some((c) => this.pressed.has(c)); }
  endFrame() { this.pressed.clear(); this.yaw = 0; this.pitch = 0; }
}
