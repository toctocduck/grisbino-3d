import assert from 'node:assert/strict';
import { cameraRelativeMovement } from './src/player.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `expected ${expected}, got ${actual}`);

// Camera at yaw 0 is behind the player on -Z and looks toward +Z.
let move = cameraRelativeMovement({ x: 1, y: 0 }, 0);
close(move.x, -1); close(move.z, 0); // screen-right
move = cameraRelativeMovement({ x: -1, y: 0 }, 0);
close(move.x, 1); close(move.z, 0); // screen-left
move = cameraRelativeMovement({ x: 0, y: 1 }, 0);
close(move.x, 0); close(move.z, 1); // forward, away from camera
move = cameraRelativeMovement({ x: 0, y: -1 }, 0);
close(move.x, 0); close(move.z, -1); // backward, toward camera

// Rotating the camera by 90 degrees rotates both movement axes consistently.
move = cameraRelativeMovement({ x: 1, y: 0 }, Math.PI / 2);
close(move.x, 0); close(move.z, 1);
move = cameraRelativeMovement({ x: 0, y: 1 }, Math.PI / 2);
close(move.x, 1); close(move.z, 0);

console.log('6 test movimento relativi alla camera superati.');
