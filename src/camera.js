import * as THREE from 'three';

export const CAMERA_DEFAULTS = Object.freeze({
  distance: 6.2,
  height: 2.7,
  basePitch: 0.45,
  yawLimit: 0.55,
  pitchMin: -0.18,
  pitchMax: 0.22,
  manualPause: 2.2,
  alignSpeed: 2.4,
  returnSpeed: 3.2,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const damp = (current, target, speed, dt) => current + (target - current) * (1 - Math.exp(-speed * dt));

export function shortestAngle(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function wrapAngle(angle) {
  const turn = Math.PI * 2;
  return ((angle + Math.PI) % turn + turn) % turn - Math.PI;
}

export class ThirdPersonCamera {
  constructor(camera, options = {}) {
    this.camera = camera;
    this.options = { ...CAMERA_DEFAULTS, ...options };
    this.baseYaw = 0;
    this.manualYaw = 0;
    this.manualPitch = 0;
    this.idle = 0;
    this.position = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.initialized = false;
  }

  reset(playerPosition, heading = 0) {
    this.baseYaw = heading;
    this.manualYaw = 0;
    this.manualPitch = 0;
    this.idle = this.options.manualPause;
    this.initialized = false;
    this.update(playerPosition, heading, { x: 0, y: 0 }, 0, { yaw: 0, pitch: 0 }, false);
  }

  update(playerPosition, heading, movement, dt, swipe, charging = false, freeLook = false) {
    const options = this.options;
    const movingLongitudinally = Math.abs(movement.y) > 0.08;
    this.idle += dt;

    const hasSwipe = Math.abs(swipe.yaw) > 0.00001 || Math.abs(swipe.pitch) > 0.00001;
    if (hasSwipe) {
      this.manualYaw = freeLook
        ? wrapAngle(this.manualYaw + swipe.yaw)
        : clamp(this.manualYaw + swipe.yaw, -options.yawLimit, options.yawLimit);
      this.manualPitch = clamp(this.manualPitch + swipe.pitch, options.pitchMin, options.pitchMax);
      this.idle = 0;
    } else if (!freeLook && this.idle >= options.manualPause) {
      this.manualYaw = damp(this.manualYaw, 0, options.returnSpeed, dt);
      this.manualPitch = damp(this.manualPitch, 0, options.returnSpeed, dt);
    }

    // Mouse e stick destro tengono l'angolo scelto; il touch conserva il
    // riallineamento assistito, perché non ha un canale di look separato.
    if (!freeLook && (movingLongitudinally || charging) && !hasSwipe) {
      this.baseYaw += shortestAngle(this.baseYaw, heading) * (1 - Math.exp(-options.alignSpeed * dt));
    }
    const yaw = freeLook ? wrapAngle(this.baseYaw + this.manualYaw) : this.baseYaw + this.manualYaw;
    const pitch = clamp(options.basePitch + this.manualPitch, 0.12, 1.05);
    const horizontal = options.distance * Math.cos(pitch);
    const desired = new THREE.Vector3(
      playerPosition.x - Math.sin(yaw) * horizontal,
      playerPosition.y + options.height + Math.sin(pitch) * options.distance,
      playerPosition.z - Math.cos(yaw) * horizontal,
    );
    this.target.set(playerPosition.x, playerPosition.y + 1.25, playerPosition.z);
    if (!this.initialized) {
      this.position.copy(desired);
      this.initialized = true;
    } else {
      const follow = dt > 0 ? 1 - Math.exp(-8 * dt) : 1;
      this.position.lerp(desired, follow);
    }
    this.camera.position.copy(this.position);
    this.camera.lookAt(this.target);
    return { yaw, pitch, distance: options.distance };
  }
}
