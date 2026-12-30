import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import {
  ThirdPersonCamera, CAMERA_DEFAULTS, fieldOfViewFor, followDistanceFor, rampBetween, scaleFraming,
  shortestAngle, wrapAngle,
} from './src/camera.js';

let tests = 0;
function test(name, callback) {
  callback();
  tests++;
  console.log(`ok ${tests} - ${name}`);
}

const close = (actual, expected, tolerance = 1e-6) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} non è vicino a ${expected}`);
};
const makeRig = () => {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  return { camera, rig: new ThirdPersonCamera(camera) };
};
const position = () => new THREE.Vector3(1, 2, 3);
const noSwipe = { yaw: 0, pitch: 0 };
const still = { x: 0, y: 0 };

test('shortestAngle attraversa il confine -pi/pi dal lato più breve', () => {
  const from = Math.PI * 170 / 180;
  const to = -Math.PI * 170 / 180;
  close(shortestAngle(from, to), Math.PI * 20 / 180);
  close(shortestAngle(to, from), -Math.PI * 20 / 180);
});

test('reset colloca la camera dietro al player rivolto verso +Z e guarda il suo busto', () => {
  const { camera, rig } = makeRig();
  const player = position();
  rig.reset(player, 0);
  assert.ok(camera.position.z < player.z, 'con heading 0 (+Z), la camera deve stare dietro sul lato -Z');
  close(camera.position.x, player.x);
  assert.ok(camera.position.y > player.y + CAMERA_DEFAULTS.height);
  close(rig.target.x, player.x);
  close(rig.target.y, player.y + 1.25);
  close(rig.target.z, player.z);
  assert.equal(rig.manualYaw, 0);
  assert.equal(rig.manualPitch, 0);
});

test('swipe limita yaw e pitch invece di accumulare una rotazione libera', () => {
  const { rig } = makeRig();
  rig.reset(position(), 0);
  rig.update(position(), 0, still, 0.016, { yaw: 20, pitch: -20 }, false);
  close(rig.manualYaw, CAMERA_DEFAULTS.yawLimit);
  close(rig.manualPitch, CAMERA_DEFAULTS.pitchMin);
  rig.update(position(), 0, still, 0.016, { yaw: -20, pitch: 20 }, false);
  close(rig.manualYaw, -CAMERA_DEFAULTS.yawLimit);
  close(rig.manualPitch, CAMERA_DEFAULTS.pitchMax);
});

test('offset manuale resta durante la pausa e poi torna gradualmente al centro', () => {
  const { rig } = makeRig();
  rig.reset(position(), 0);
  rig.update(position(), 0, still, 0.016, { yaw: 0.4, pitch: 0.1 }, false);
  rig.update(position(), 0, still, 0.5, noSwipe, false);
  close(rig.manualYaw, 0.4);
  close(rig.manualPitch, 0.1);
  rig.update(position(), 0, still, CAMERA_DEFAULTS.manualPause + 0.1, noSwipe, false);
  assert.ok(Math.abs(rig.manualYaw) < 0.001);
  assert.ok(Math.abs(rig.manualPitch) < 0.001);
});

test('il ritorno dello swipe avviene anche durante l’avanzamento', () => {
  const { rig } = makeRig();
  rig.reset(position(), 0);
  rig.update(position(), 0.5, { x: 0, y: 1 }, 0.016, { yaw: 0.4, pitch: 0.1 }, false);
  rig.update(position(), 0.5, { x: 0, y: 1 }, CAMERA_DEFAULTS.manualPause + 0.1, noSwipe, false);
  assert.ok(Math.abs(rig.manualYaw) < 0.001);
  assert.ok(Math.abs(rig.manualPitch) < 0.001);
});

test('avanzamento allinea la base sull’angolo più breve', () => {
  const { rig } = makeRig();
  const from = Math.PI * 170 / 180;
  const to = -Math.PI * 170 / 180;
  rig.reset(position(), from);
  const before = Math.abs(shortestAngle(rig.baseYaw, to));
  rig.update(position(), to, { x: 0, y: 1 }, 0.1, noSwipe, false);
  const after = Math.abs(shortestAngle(rig.baseYaw, to));
  assert.ok(after < before);
  assert.ok(after > 0, 'l’allineamento è graduale, non uno scatto');
});

test('movimento laterale non provoca una rotazione a spirale', () => {
  const { rig } = makeRig();
  rig.reset(position(), 0);
  for (let i = 0; i < 120; i++) {
    rig.update(position(), -Math.PI / 2, { x: -1, y: 0 }, 1 / 60, noSwipe, false);
  }
  close(rig.baseYaw, 0);
});

test('TURBO allinea anche senza input di movimento; swipe manuale ha priorità', () => {
  const { rig } = makeRig();
  rig.reset(position(), 0);
  rig.update(position(), 1, still, 0.1, noSwipe, true);
  assert.ok(rig.baseYaw > 0);
  const base = rig.baseYaw;
  rig.update(position(), 2, { x: 0, y: 1 }, 0.1, { yaw: 0.1, pitch: 0 }, true);
  close(rig.baseYaw, base);
  close(rig.manualYaw, 0.1);
});

test('mouse free look supera il limite ed esegue un giro completo senza accumulo illimitato', () => {
  const { camera, rig } = makeRig();
  rig.reset(position(), 0);
  for (let index = 0; index < 8; index++) {
    const expected = (index + 1) * Math.PI / 4;
    const view = rig.update(position(), 0, still, 1 / 60, { yaw: Math.PI / 4, pitch: 0 }, false, true);
    close(Math.sin(view.yaw), Math.sin(expected));
    close(Math.cos(view.yaw), Math.cos(expected));
    assert.ok(Math.abs(rig.manualYaw) <= Math.PI);
    assert.ok(Number.isFinite(camera.position.x + camera.position.y + camera.position.z));
  }
  close(wrapAngle(Math.PI * 3), -Math.PI);
});

test('mouse free look non torna al centro e non si riallinea durante movimento o TURBO', () => {
  const { rig } = makeRig();
  rig.reset(position(), 0);
  rig.update(position(), 0, still, 0.016, { yaw: 2, pitch: 0.1 }, false, true);
  close(rig.manualYaw, 2);
  assert.ok(rig.manualYaw > CAMERA_DEFAULTS.yawLimit);
  const base = rig.baseYaw;
  const view = rig.update(position(), 1.2, { x: 0, y: 1 }, 10, noSwipe, true, true);
  close(rig.baseYaw, base);
  close(rig.manualYaw, 2);
  close(rig.manualPitch, 0.1);
  close(view.yaw, 2);
});

test('camera agganciata: la base insegue la faccia anche da fermo', () => {
  const { rig } = makeRig();
  rig.reset(position(), 0, true);
  for (let index = 0; index < 120; index++) rig.update(position(), 1.2, still, 1 / 60, noSwipe, false, false, true);
  close(rig.baseYaw, 1.2, 1e-3);
  // Senza la modalità agganciata, da fermo la base non si muove.
  const free = makeRig();
  free.rig.reset(position(), 0);
  for (let index = 0; index < 120; index++) free.rig.update(position(), 1.2, still, 1 / 60, noSwipe, false, false, false);
  close(free.rig.baseYaw, 0);
});

test('camera agganciata: reset mette subito la camera alle spalle', () => {
  const { camera, rig } = makeRig();
  const player = position();
  const heading = Math.PI / 2;
  rig.reset(player, heading, true);
  close(rig.baseYaw, heading);
  // Con la faccia verso +X la camera sta dal lato -X, dietro al personaggio.
  assert.ok(camera.position.x < player.x, 'camera dietro sul lato opposto alla faccia');
  close(rig.target.z, player.z);
});

test('camera agganciata: nessun ingresso manuale di imbardata da swipe o stick', () => {
  const { rig } = makeRig();
  rig.reset(position(), 0, true);
  const view = rig.update(position(), 0, still, 1 / 60, { yaw: 2, pitch: 0 }, false, true, true);
  assert.ok(Math.abs(rig.manualYaw) < 0.02);
  close(view.yaw, rig.baseYaw, 1e-9, 'la visuale è la base, senza offset');
});

test('main passa al rig la modalità mouse libera e persistente', () => {
  const main = readAll(new URL('./src/main.js', import.meta.url));
  assert.ok(main.includes('player.charging > 0, input.freeMouseLook'));
});

test('update produce una posizione finita anche con dt nullo', () => {
  const { camera, rig } = makeRig();
  rig.reset(position(), 0);
  const view = rig.update(position(), 0, still, 0, { yaw: 0.2, pitch: 0.1 }, false);
  assert.ok(Number.isFinite(view.yaw) && Number.isFinite(view.pitch));
  assert.ok(Number.isFinite(camera.position.x + camera.position.y + camera.position.z));
});

test('campo visivo e distanza sono una regola sola, per il gioco e per il duello', () => {
  // Strette le finestre del telefono, largo lo schermo del computer: i tre
  // gradini stanno in un posto solo, perché il duello deve guardare come un
  // livello e due copie degli stessi numeri divergono al primo ritocco.
  assert.equal(fieldOfViewFor(0.5), 74);
  assert.equal(fieldOfViewFor(1), 66);
  assert.equal(fieldOfViewFor(2), 60);
  close(followDistanceFor(0.5), 8.2);
  close(followDistanceFor(1), 7.2);
  close(followDistanceFor(2), CAMERA_DEFAULTS.distance);
  // Un aspetto che non è un numero non deve produrre un campo visivo NaN.
  assert.equal(fieldOfViewFor(null), 60);
  assert.equal(fieldOfViewFor(0), 60);
  close(followDistanceFor(undefined), CAMERA_DEFAULTS.distance);
});

test('campo visivo e distanza cambiano senza gradini, anche alle vecchie soglie', () => {
  // Prima erano tre scalini: attraversare 0,8 o 1,2 di aspetto faceva saltare
  // l'obiettivo di 8 gradi e di un'unità di distanza, e il salto si vedeva come
  // uno scatto ogni volta che la finestra cambiava forma. Ora la regola è una
  // spezzata: un aspetto che si muove di poco muove poco anche la telecamera.
  const step = 0.001;
  let lastFov = fieldOfViewFor(0.4);
  let lastDistance = followDistanceFor(0.4);
  for (let aspect = 0.4 + step; aspect <= 2.4; aspect += step) {
    const fov = fieldOfViewFor(aspect);
    const distance = followDistanceFor(aspect);
    assert.ok(Math.abs(fov - lastFov) < 0.1, `il campo visivo salta a ${aspect.toFixed(3)}: ${lastFov} -> ${fov}`);
    assert.ok(Math.abs(distance - lastDistance) < 0.02, `la distanza salta a ${aspect.toFixed(3)}: ${lastDistance} -> ${distance}`);
    assert.ok(fov <= lastFov + 1e-9, 'il campo visivo non deve allargarsi quando lo schermo si allarga');
    assert.ok(distance <= lastDistance + 1e-9, 'la distanza non deve crescere quando lo schermo si allarga');
    lastFov = fov; lastDistance = distance;
  }
  // Ai bordi valgono ancora i numeri di prima: il telefono stretto e il desktop.
  close(fieldOfViewFor(0.4), 74);
  close(fieldOfViewFor(2.4), 60);
  close(followDistanceFor(0.4), 8.2);
  close(followDistanceFor(2.4), CAMERA_DEFAULTS.distance);
});

test('la spezzata legge i punti e resta piatta fuori dagli estremi', () => {
  const stops = [[0.5, 10], [1, 20]];
  close(rampBetween(0.2, stops), 10);
  close(rampBetween(1.5, stops), 20);
  // A metà strada la curva addolcita passa esattamente per il punto medio.
  close(rampBetween(0.75, stops), 15);
  // Due punti alla stessa x non devono dividere per zero: vince il primo.
  close(rampBetween(1, [[1, 5], [1, 7]]), 5);
  assert.equal(Number.isFinite(rampBetween(NaN, stops)), true, 'un valore non numerico non deve dare NaN');
});

test('gigante e piccolo seguono la taglia senza scalini', () => {
  // Codici accesi: 2,4 per gigante e 0,34 per piccolo. A taglia normale non
  // deve cambiare niente, altrimenti la telecamera si sposta anche senza codici.
  const normal = scaleFraming(1);
  close(normal.top, 1); close(normal.distance, 1); close(normal.height, 1);
  const giant = scaleFraming(2.4);
  close(giant.top, 1.35); close(giant.distance, 1.55); close(giant.height, 1.7);
  const tiny = scaleFraming(0.34);
  close(tiny.top, 0.8); close(tiny.distance, 0.95); close(tiny.height, 1);
  // La taglia passa da 0,34 a 2,4: fra un passo e l'altro i fattori si muovono
  // di poco, e le vecchie soglie 0,8 e 1,2 non sono più un gradino.
  let previous = scaleFraming(0.34);
  for (let scale = 0.35; scale <= 2.4; scale += 0.005) {
    const framing = scaleFraming(scale);
    for (const key of ['top', 'distance', 'height']) {
      assert.ok(Math.abs(framing[key] - previous[key]) < 0.02, `${key} salta a taglia ${scale.toFixed(3)}`);
    }
    previous = framing;
  }
  // Un valore assente vale taglia normale: nessun NaN dentro la camera.
  const fallback = scaleFraming(undefined);
  close(fallback.top, 1); close(fallback.distance, 1); close(fallback.height, 1);
});

test('il bootstrap non tiene più i suoi tre gradini di campo visivo', () => {
  const main = readAll(new URL('./src/main.js', import.meta.url));
  assert.ok(main.includes('camera.fov = fieldOfViewFor(camera.aspect)'), 'il bootstrap non usa la regola condivisa');
  assert.ok(main.includes('camDistance = followDistanceFor(camera.aspect)'), 'la distanza non viene dalla regola condivisa');
  assert.equal(/fov = .*\? 74/.test(main), false, 'restano i gradini scritti a mano');
});

console.log(`\n${tests} test camera superati.`);
