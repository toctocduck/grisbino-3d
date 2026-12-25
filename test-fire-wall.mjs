// Il muro di fiamme: lingue sui bordi, scarto fra le lingue, movimento e
// montaggio nel mondo. Il renderer non c'è, quindi qui si guardano i numeri che
// il renderer riceve: dove stanno le lingue, quanto sono alte, come cambiano
// nel tempo, e che il mondo non sia tornato alle quattro travi di prima.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';

import {
  FIRE_LOOK,
  VERTS_PER_TONGUE,
  buildFireGeometryData,
  flameTongues,
  tongueShape,
  updateFirePositions,
} from './src/fire-wall.js';

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
};

const read = (path) => readAll(new URL(path, import.meta.url));

const ISLAND = { x: 2, y: 3, z: -1, w: 4, d: 3 };
const TAU = Math.PI * 2;

await test('le lingue stanno sui quattro bordi e non al centro', () => {
  const tongues = flameTongues(ISLAND, { seed: 7 });
  assert.ok(tongues.length >= 8, `lingue: ${tongues.length}`);
  const sides = new Set();
  for (const tongue of tongues) {
    const dx = Math.abs(tongue.x - ISLAND.x);
    const dz = Math.abs(tongue.z - ISLAND.z);
    const onX = Math.abs(dx - ISLAND.w / 2) < 0.001;
    const onZ = Math.abs(dz - ISLAND.d / 2) < 0.001;
    assert.ok(onX || onZ, `lingua fuori dai bordi: ${tongue.x - ISLAND.x}, ${tongue.z - ISLAND.z}`);
    assert.ok(dx <= ISLAND.w / 2 + 0.001 && dz <= ISLAND.d / 2 + 0.001, 'lingua oltre lo spigolo');
    assert.equal(tongue.y, ISLAND.y, 'la lingua non nasce dal piano dell’isola');
    sides.add(`${Math.round(tongue.nx)},${Math.round(tongue.nz)}`);
  }
  assert.equal(sides.size, 4, `lati coperti: ${[...sides].join(' ')}`);
});

await test('la stessa isola dà sempre le stesse fiamme, semi diversi le cambiano', () => {
  const a = flameTongues(ISLAND, { seed: 12 });
  const b = flameTongues(ISLAND, { seed: 12 });
  const c = flameTongues(ISLAND, { seed: 13 });
  assert.deepEqual(a, b, 'due chiamate con lo stesso seme devono coincidere');
  assert.notDeepEqual(a, c, 'semi diversi devono dare fiamme diverse');
  // Una lingua ogni `spacing`, ma non troppe su un lato lungo.
  assert.ok(a.length <= 4 * FIRE_LOOK.maxPerSide, `troppe lingue: ${a.length}`);
  const huge = flameTongues({ x: 0, y: 0, z: 0, w: 40, d: 40 }, { seed: 3 });
  assert.equal(huge.length, 4 * FIRE_LOOK.maxPerSide, 'su un lato lunghissimo il tetto non tiene');
  const tiny = flameTongues({ x: 0, y: 0, z: 0, w: 0.5, d: 0.5 }, { seed: 3 });
  assert.equal(tiny.length, 4 * FIRE_LOOK.minPerSide, 'su un’isola minuscola le lingue spariscono');
});

await test('le lingue non sono tutte alte uguali né in fase', () => {
  const tongues = flameTongues(ISLAND, { seed: 5 });
  const heights = tongues.map((tongue) => tongue.height);
  const phases = tongues.map((tongue) => tongue.phase);
  const widths = tongues.map((tongue) => tongue.width);
  assert.ok(Math.max(...heights) / Math.min(...heights) > 1.3, 'altezze troppo simili: sembra un muretto');
  assert.ok(Math.max(...widths) / Math.min(...widths) > 1.2, 'larghezze troppo simili');
  assert.equal(new Set(phases.map((phase) => Math.round(phase * 1000))).size, phases.length, 'due lingue con la stessa fase');
  for (const phase of phases) assert.ok(phase >= 0 && phase < TAU + 0.0001, `fase fuori giro: ${phase}`);
});

await test('nessuna lingua balla insieme alle altre', () => {
  const tongues = flameTongues(ISLAND, { seed: 9 });
  const at = (tongue, time) => tongueShape(tongue, time).height / tongue.height;
  for (const time of [0, 0.4, 1.1, 2.7, 5.3]) {
    const ratios = tongues.map((tongue) => at(tongue, time));
    assert.ok(Math.max(...ratios) - Math.min(...ratios) > 0.1, `a ${time}s ballano tutti insieme`);
  }
  // Il movimento resta dentro il carattere dichiarato: né fermo né un elastico.
  for (const tongue of tongues) {
    let low = Infinity;
    let high = -Infinity;
    for (let time = 0; time < 4; time += 0.05) {
      const { height } = tongueShape(tongue, time);
      low = Math.min(low, height);
      high = Math.max(high, height);
    }
    assert.ok(low >= tongue.height * (1 - FIRE_LOOK.flicker / 2) - 0.001, 'la lingua si accorcia troppo');
    assert.ok(high <= tongue.height * (1 + FIRE_LOOK.flicker / 2) + 0.001, 'la lingua si allunga troppo');
    assert.ok(high - low > tongue.height * 0.1, 'la lingua è ferma');
  }
  // La piega va e viene, e resta dentro il valore dichiarato.
  const tongue = tongues[0];
  const sways = [];
  for (let time = 0; time < 4; time += 0.1) sways.push(tongueShape(tongue, time).sway);
  assert.ok(Math.min(...sways) < -0.02 && Math.max(...sways) > 0.02, 'le lingue non si piegano');
  assert.ok(Math.max(...sways.map(Math.abs)) <= FIRE_LOOK.sway + 0.001, 'la piega sfonda il carattere');
});

await test('la geometria ha dodici vertici per lingua e la punta è più chiara', () => {
  const tongues = flameTongues(ISLAND, { seed: 2 });
  const { positions, colors, count } = buildFireGeometryData(tongues);
  assert.equal(count, tongues.length * VERTS_PER_TONGUE);
  assert.equal(positions.length, count * 3);
  assert.equal(colors.length, count * 3);
  for (const value of colors) assert.ok(value >= 0 && value <= 1, `colore fuori scala: ${value}`);
  // Punta gialla: più verde e più blu della brace in basso.
  const base = colors.slice(0, 3);
  let tipIndex = 0;
  for (let i = 1; i < count; i += 1) if (colors[i * 3 + 2] > colors[tipIndex * 3 + 2]) tipIndex = i;
  const tip = colors.slice(tipIndex * 3, tipIndex * 3 + 3);
  assert.ok(tip[1] > base[1] && tip[2] > base[2], 'la punta non è più chiara della base');
  // A riposo la punta sta sopra la base di circa l'altezza della lingua.
  const first = tongues[0];
  let top = -Infinity;
  for (let i = 0; i < VERTS_PER_TONGUE; i += 1) top = Math.max(top, positions[i * 3 + 1]);
  assert.ok(Math.abs(top - (first.y + first.height)) < 0.001, `punta a ${top} contro ${first.y + first.height}`);
});

await test('le posizioni si riscrivono nel tempo, e la punta segue la piega', () => {
  const tongues = flameTongues(ISLAND, { seed: 4 });
  const { positions } = buildFireGeometryData(tongues);
  const rest = positions.slice();
  updateFirePositions(positions, tongues, 1.7);
  assert.notDeepEqual(Array.from(positions), Array.from(rest), 'le fiamme non si muovono');
  const first = tongues[0];
  const { height, sway } = tongueShape(first, 1.7);
  let top = -Infinity;
  for (let i = 0; i < VERTS_PER_TONGUE; i += 1) top = Math.max(top, positions[i * 3 + 1]);
  assert.ok(Math.abs(top - (first.y + height)) < 0.002, 'la punta non sta all’altezza del momento');
  // La punta si scosta dalla verticale lungo la normale della lingua.
  const tipX = positions[6];
  const tipZ = positions[8];
  const offset = (tipX - first.x) * first.nx + (tipZ - first.z) * first.nz;
  assert.ok(Math.abs(offset) > 0.001, 'la lingua non si piega di lato');
  assert.ok(Math.abs(Math.abs(sway) - Math.abs(offset)) < 0.25, `piega ${sway} contro scarto ${offset}`);
});

await test('il mondo monta le lingue, non quattro travi', () => {
  const world = read('./src/world.js');
  assert.ok(world.includes('flameTongues(p, { seed: seed * 1009 })'), 'il mondo non chiede le lingue');
  assert.ok(world.includes('blending: THREE.AdditiveBlending'), 'le fiamme non sono additive: restano cartone');
  assert.ok(world.includes('vertexColors: true'), 'manca la brace in basso e la punta chiara');
  assert.equal(world.includes('p.fire.scale.y'), false, 'è tornato il bordo che sale e scende tutto insieme');
  assert.equal(/const flame = mat\(0xff7a2a/.test(world), false, 'è tornata la trave unica arancione');
  assert.equal(/new THREE\.BoxGeometry\(w, h, d\)/.test(world), false, 'le fiamme sono tornate scatole');
  assert.ok(world.includes('updateFirePositions(positions, tongues, this.time)'), 'il mondo non anima le lingue');
  // La fascia di danno resta quella di prima: il disegno è cambiato, il gioco no.
  assert.ok(world.includes('export const FIRE_BAND = 0.55;'), 'la fascia di danno è cambiata');
});

console.log(`\n${passed} test sul muro di fiamme passati`);
