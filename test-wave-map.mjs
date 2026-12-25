import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import { World } from './src/world.js';
import { PHYSICS } from './src/player.js';
import { WAVE_LEVEL } from './src/waves.js';
import {
  buildWaveMap, solidAt, waveMapProblems, waveSolids, waveZoneAt,
  WAVE_MAP_ROOMS, WAVE_DOOR_WIDTH, WAVE_SILL_HEIGHT, WAVE_WALL_HEIGHT,
} from './src/wave-map.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };
const plan = buildWaveMap();
const read = (path) => readAll(new URL(path, import.meta.url));
const build = () => new World(new THREE.Scene(), WAVE_LEVEL, {});

const STEP = 0.5;
const N = Math.round((plan.bounds.x1 - plan.bounds.x0) / STEP) + 1;
const cellOf = (x, z) => [
  Math.round((x - plan.bounds.x0) / STEP),
  Math.round((z - plan.bounds.z0) / STEP),
];
const pointOf = (i, j) => [plan.bounds.x0 + i * STEP, plan.bounds.z0 + j * STEP];

/** Griglia di passaggio: un punto è libero se nessun ingombro lo copre. */
function grid(open) {
  const solids = waveSolids(plan, open);
  const walk = new Uint8Array(N * N);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const [x, z] = pointOf(i, j);
      walk[j * N + i] = solids.some((solid) => solidAt(solid, x, z, 0.4)) ? 0 : 1;
    }
  }
  return walk;
}

/** Cammino minimo in celle da un punto all'altro: null se non si arriva. */
function path(open, from, to) {
  const walk = grid(open);
  const [si, sj] = cellOf(from.x, from.z);
  const [ti, tj] = cellOf(to.x, to.z);
  const seen = new Int32Array(N * N).fill(-1);
  const queue = [sj * N + si];
  seen[sj * N + si] = 0;
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head];
    const i = index % N;
    const j = (index - i) / N;
    if (i === ti && j === tj) return seen[index];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di; const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
      const next = nj * N + ni;
      if (!walk[next] || seen[next] >= 0) continue;
      seen[next] = seen[index] + 1;
      queue.push(next);
    }
  }
  return null;
}

/** Stanze raggiungibili dalla partenza con un certo numero di cancelli aperti. */
function roomsReached(open) {
  const walk = grid(open);
  const [si, sj] = cellOf(plan.start.x, plan.start.z);
  const seen = new Uint8Array(N * N);
  const queue = [sj * N + si];
  seen[sj * N + si] = 1;
  const rooms = new Set();
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head];
    const i = index % N;
    const j = (index - i) / N;
    const [x, z] = pointOf(i, j);
    rooms.add(plan.roomAt(x, z).id);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di; const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
      const next = nj * N + ni;
      if (!walk[next] || seen[next]) continue;
      seen[next] = 1;
      queue.push(next);
    }
  }
  return { rooms, seen };
}

test('la mappa è di quattro stanze, una per zona, e non ha difetti di pianta', () => {
  // La tabella delle stanze viene da WAVE_MAP_ROOMS: quattro, una per zona.
  assert.equal(plan.rooms.length, 4);
  assert.deepEqual(plan.rooms.map((room) => room.zone).sort(), [1, 2, 3, 4]);
  assert.deepEqual(plan.rooms.map((room) => room.id), WAVE_MAP_ROOMS.map((room) => room.id));
  assert.deepEqual(waveMapProblems(plan), [], 'la pianta deve essere coerente');
  // Nessuna stanza è una cella: il lato corto sta sopra i 14.
  for (const room of plan.rooms) {
    assert.ok(Math.min(room.x1 - room.x0, room.z1 - room.z0) >= 14, `${room.id} è una cella`);
  }
  // Il lotto è coperto: le quattro stanze riempiono il quadrato, niente sabbia
  // in mezzo alle pareti.
  const area = plan.rooms.reduce((sum, room) => sum + (room.x1 - room.x0) * (room.z1 - room.z0), 0);
  assert.equal(area, 62 * 62);
});

test('i muri nascono dalle stanze: nessuna fessura lungo i lati', () => {
  // Ogni punto del perimetro di ogni stanza è coperto da un muro o da un
  // davanzale: le uniche interruzioni sono le aperture dei cancelli.
  const solids = [...plan.walls, ...plan.sills];
  for (const room of plan.rooms) {
    const sides = [
      { fixed: 'z', at: room.z0, from: room.x0, to: room.x1 },
      { fixed: 'z', at: room.z1, from: room.x0, to: room.x1 },
      { fixed: 'x', at: room.x0, from: room.z0, to: room.z1 },
      { fixed: 'x', at: room.x1, from: room.z0, to: room.z1 },
    ];
    for (const side of sides) {
      for (let t = side.from + 0.1; t < side.to - 0.1; t += 0.5) {
        const x = side.fixed === 'x' ? side.at : t;
        const z = side.fixed === 'z' ? side.at : t;
        const hole = plan.gates.some((gate) => (gate.axis === 'z' ? Math.abs(gate.x - x) < 0.01 && Math.abs(gate.z - z) < 3.25 : Math.abs(gate.z - z) < 0.01 && Math.abs(gate.x - x) < 3.25));
        if (hole) continue;
        assert.ok(solids.some((solid) => solidAt(solid, x, z)), `buco in ${room.id} a ${x.toFixed(1)},${z.toFixed(1)}`);
      }
    }
  }
  // Un'altezza sola, esterna e interna, e sopra quello che si può scavalcare:
  // la copertura più alta calpestabile più il salto del gatto.
  const apex = (PHYSICS.jump ** 2) / (2 * PHYSICS.gravity);
  const climbable = Math.max(...plan.cover.filter((piece) => piece.height < apex).map((piece) => piece.height));
  assert.ok(WAVE_WALL_HEIGHT > climbable + apex, `muro ${WAVE_WALL_HEIGHT}, scavalcabile da ${climbable} + ${apex.toFixed(2)}`);
  assert.deepEqual([...new Set(plan.walls.map((wall) => wall.height))], [WAVE_WALL_HEIGHT]);
  assert.ok(plan.walls.length < 40, `${plan.walls.length} pezzi di muro: non è più un labirinto`);
  assert.ok(plan.walls.some((wall) => wall.kind === 'shell'));
  assert.ok(plan.walls.some((wall) => wall.kind === 'wall'));
});

test('le finestre non sono passaggi: davanzale basso e comparsa dentro la stanza', () => {
  assert.equal(plan.sills.length, 15);
  // L'ingombro della finestra supera il salto del gatto: il davanzale da solo
  // sarebbe un gradino per uscire dall'arena.
  const apex = (PHYSICS.jump ** 2) / (2 * PHYSICS.gravity);
  const world = build();
  const sillBoxes = world.boxes.filter((box) => box.kind === 'sill');
  assert.equal(sillBoxes.length, plan.sills.length);
  assert.ok(sillBoxes.every((box) => box.y1 > apex), `le assi stanno sotto il salto di ${apex.toFixed(2)}`);
  for (const sill of plan.sills) {
    assert.ok(sill.height <= WAVE_SILL_HEIGHT + 0.001, 'il davanzale resta basso');
    assert.equal(solidAt({ x: sill.x, z: sill.z, w: sill.w, d: sill.d }, sill.x, sill.z), true, 'la finestra è ingombro');
    const box = sillBoxes.find((entry) => Math.abs(entry.x0 - (sill.x - sill.w / 2)) < 0.01 && Math.abs(entry.z0 - (sill.z - sill.d / 2)) < 0.01);
    assert.ok(box, `finestra ${sill.room} senza collider`);
    assert.equal(box.y1, sill.block);
    const room = plan.rooms.find((entry) => entry.id === sill.room);
    assert.ok(room, `finestra senza stanza: ${sill.room}`);
    // La comparsa della finestra sta dentro la stanza, a un passo dal muro.
    const spawn = plan.spawns.filter((spot) => spot.kind === 'window' && spot.zone === room.zone)
      .some((spot) => Math.hypot(spot.x - sill.x, spot.z - sill.z) < 3);
    assert.ok(spawn, `finestra ${sill.room} senza comparsa`);
  }
});

test('i cancelli riempiono l’apertura e si aprono uno per volta', () => {
  assert.equal(plan.gates.length, 3);
  assert.deepEqual(plan.gates.map((gate) => gate.zone), [2, 3, 4]);
  for (const gate of plan.gates) {
    assert.equal(gate.width, WAVE_DOOR_WIDTH);
    // Il passaggio non è murato: sopra il cancello c'è il buco, non un muro.
    const walled = plan.walls.some((wall) => (gate.axis === 'z'
      ? Math.abs(wall.x - gate.x) < 0.01 && Math.abs(wall.z - gate.z) < 3.2
      : Math.abs(wall.z - gate.z) < 0.01 && Math.abs(wall.x - gate.x) < 3.2));
    assert.equal(walled, false, `il cancello ${gate.zone} è murato`);
  }
  const world = build();
  assert.deepEqual(world.gates.map((gate) => gate.zone), [2, 3, 4]);
  world.gates.forEach((gate, index) => {
    const source = plan.gates[index];
    assert.equal(gate.x, source.x);
    assert.equal(gate.z, source.z);
    assert.equal(world.blockedAt(gate.x, gate.z, 0), false, 'il cancello non è un muro interno');
  });
});

test('con un cancello aperto si gira una stanza in più, non tutta la mappa', () => {
  assert.deepEqual([...roomsReached(1).rooms], ['officina']);
  assert.deepEqual([...roomsReached(2).rooms].sort(), ['officina', 'sala']);
  assert.deepEqual([...roomsReached(3).rooms].sort(), ['magazzino', 'officina', 'sala']);
  const all = roomsReached(4);
  assert.deepEqual([...all.rooms].sort(), ['caldaia', 'magazzino', 'officina', 'sala']);
  // Nessuna cella raggiungibile sta fuori dalle stanze: dall'arena non si esce,
  // nemmeno passando da una finestra.
  // Le soglie dei cancelli stanno sulla linea del muro e non appartengono a
  // nessuna stanza: sono passaggi, non esterno.
  const inDoorway = (x, z) => plan.gates.some((gate) => (gate.axis === 'z'
    ? Math.abs(x - gate.x) <= 0.5 && Math.abs(z - gate.z) <= gate.width / 2
    : Math.abs(z - gate.z) <= 0.5 && Math.abs(x - gate.x) <= gate.width / 2));
  let outside = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      if (!all.seen[j * N + i]) continue;
      const [x, z] = pointOf(i, j);
      const inside = plan.rooms.some((room) => x > room.x0 && x < room.x1 && z > room.z0 && z < room.z1);
      if (!inside && !inDoorway(x, z)) outside += 1;
    }
  }
  assert.equal(outside, 0, `${outside} celle raggiungibili fuori dall'arena`);
  // Con tutto aperto ogni punto di comparsa è raggiungibile a piedi.
  for (const spawn of plan.spawns) {
    const [i, j] = cellOf(spawn.x, spawn.z);
    assert.equal(all.seen[j * N + i], 1, `comparsa irraggiungibile a ${spawn.x},${spawn.z}`);
  }
  assert.ok(plan.spawns.length >= 8 && plan.spawns.length <= 40, `${plan.spawns.length} punti di comparsa`);
});

test('ogni stanza ha spazio per correre: si gira intorno agli ingombri', () => {
  for (const room of plan.rooms) {
    const solids = waveSolids(plan, 4);
    let free = 0;
    let total = 0;
    for (let x = room.x0 + 1; x < room.x1 - 1; x += 1) {
      for (let z = room.z0 + 1; z < room.z1 - 1; z += 1) {
        total += 1;
        if (!solids.some((solid) => solidAt(solid, x, z, 0.4))) free += 1;
      }
    }
    assert.ok(free / total > 0.6, `${room.id}: solo ${Math.round((100 * free) / total)}% libero`);
  }
  // La sala macchine si gira intorno alla macchina: la linea dritta è chiusa,
  // il cammino vero la aggira.
  const straight = { x: 0, z: -15 };
  assert.equal(solidAt({ x: 0, z: -15, w: 8, d: 7 }, straight.x, straight.z), true);
  const around = path(4, { x: 0, z: -25 }, { x: 0, z: -5 });
  assert.ok(around !== null, 'la macchina chiude la sala');
  // In linea dritta sono 20 unità: il giro vero è più lungo di almeno tre.
  assert.ok(around * STEP > 23, `il giro è lungo ${(around * STEP).toFixed(1)}, troppo corto per aggirare la macchina`);
});

test('la mappa è deterministica: due piani identici', () => {
  assert.equal(JSON.stringify(buildWaveMap()), JSON.stringify(plan));
  const source = read('./src/wave-map.js');
  assert.ok(!/Math\.random|mulberry32/.test(source), 'la mappa non usa il caso');
  assert.ok(!/^import /m.test(source), 'il modulo della mappa resta puro');
});

test('il mondo consuma il piano: un piano, i muri, i cancelli, le comparse', () => {
  const world = build();
  assert.equal(world.waveArena, true);
  assert.equal(world.platforms.length, 1, 'un solo piano, non isole');
  const carried = plan.walls.length + plan.sills.length + plan.cover.length;
  assert.equal(world.walls.length, carried, 'muri, davanzali e mobili sono gli ingombri');
  assert.equal(world.boxes.length, carried + 1 + plan.gates.length, 'e i cancelli si sommano');
  assert.equal(world.spawnPoints.length, plan.spawns.length);
  assert.deepEqual(world.spawnPoints.map((spot) => spot.zone), plan.spawns.map((spot) => spot.zone));
  assert.equal(world.start.x, plan.start.x);
  assert.equal(world.start.z, plan.start.z);
  assert.equal(world.blockedAt(world.start.x, world.start.z, 0), false);
  // La zona viene dalla stanza, non dai quadranti del segno di x e z.
  for (const room of plan.rooms) {
    const center = { x: (room.x0 + room.x1) / 2, z: (room.z0 + room.z1) / 2 };
    assert.equal(world.zoneAt(center.x, center.z), room.zone, `${room.id} letto come zona sbagliata`);
    assert.equal(waveZoneAt(plan.rooms, center.x, center.z), room.zone);
  }
  // I mobili bassi fermano i nemici (blockedAt) e restano calpestabili
  // (groundAt li vede come terreno), che è quello che serve alla copertura.
  const crate = plan.cover.find((piece) => piece.kind === 'crate');
  assert.equal(world.blockedAt(crate.x, crate.z, 0), true);
  assert.equal(world.groundAt(crate.x, crate.z, crate.height + 0.2), crate.height);
  // Un muro, preso dentro, blocca il passaggio.
  const wall = plan.walls.find((entry) => entry.kind === 'shell');
  assert.equal(world.blockedAt((wall.x), wall.z, 0), true);
});

test('l’onda usa le stanze: la comparsa resta fuori dal muro e dalla partenza', () => {
  const world = build();
  const start = world.start;
  for (const spot of world.spawnPoints) {
    assert.equal(world.blockedAt(spot.x, spot.z, 0), false, `comparsa in un muro a ${spot.x},${spot.z}`);
    assert.ok(Math.hypot(spot.x - start.x, spot.z - start.z) >= 3, 'comparsa addosso alla partenza');
    assert.equal(world.groundAt(spot.x, spot.z, 1), 0, 'comparsa sopra il piano');
  }
  // Ogni stanza ha almeno due comparse: con una sola porta si entra da un posto solo.
  for (const room of plan.rooms) {
    assert.ok(world.spawnPoints.filter((spot) => spot.zone === room.zone).length >= 2, `${room.id} ha una comparsa sola`);
  }
});

test('l’arena delle ondate non è più fatta di cunicoli generati', () => {
  const world = read('./src/world.js');
  assert.ok(!/buildWaveQuadrant/.test(world), 'il generatore di labirinti non serve più');
  assert.ok(/from '\.\/wave-map\.js'/.test(world), 'il mondo legge la pianta dal suo modulo');
  assert.ok(/buildWaveArena\(\)/.test(world), 'la costruzione non consuma più il seme');
  // Il piano si legge senza costruire la scena: il test lo fa già sopra.
  const source = readFileSync(new URL('./src/wave-map.js', import.meta.url), 'utf8');
  assert.ok(source.includes('WAVE_MAP_ROOMS'), 'le stanze stanno in una tabella');
  assert.ok(source.includes('buildWaveMap'), 'e il piano si costruisce da lì');
});

console.log(`\n${passed} test della mappa delle ondate, tutti passati.`);
