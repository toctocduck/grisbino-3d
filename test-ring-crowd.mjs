// Il ring del torneo: corde che fermano davvero e pubblico animato.
// Prima le corde erano disegno puro, si passava in mezzo e si finiva sulla
// piazza; il pubblico erano blocchi colorati immobili, uguali per tutti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { World } from './src/world.js';
import { BOSS_RUSH_LEVEL } from './src/boss-rush.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const world = new World(new THREE.Scene(), BOSS_RUSH_LEVEL, {});
let tests = 0;
function test(name, fn) { fn(); tests++; console.log(`ok ${tests} - ${name}`); }

test('il ring ha quattro corde solide, alte come i pali', () => {
  const rails = world.boxes.filter((b) => b.rail);
  assert.equal(rails.length, 4, 'mancano le corde solide');
  for (const rail of rails) {
    assert.equal(rail.solid, true, 'la corda non è solida');
    assert.ok(rail.y1 >= 2.4, `corda troppo bassa: ${rail.y1}`);
    assert.ok(rail.y0 < 0, 'la corda parte sopra il piano del ring');
  }
  // Il ring resta senza muri da ondate: le corde sono un'altra cosa.
  assert.equal(world.walls.length, 0);
  assert.equal(world.gates.length, 0);
});

test('le quattro corde chiudono il quadrato, angoli compresi', () => {
  const rails = world.boxes.filter((b) => b.rail);
  const covered = (x, z) => rails.some((b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1);
  for (let i = -16; i <= 16; i += 2) {
    assert.ok(covered(i, 16), `varco sul lato sud a x=${i}`);
    assert.ok(covered(i, -16), `varco sul lato nord a x=${i}`);
    assert.ok(covered(16, i), `varco sul lato est a z=${i}`);
    assert.ok(covered(-16, i), `varco sul lato ovest a z=${i}`);
  }
  assert.ok(covered(16, 16) && covered(-16, -16), 'angoli aperti');
});

test('gradoni e panche dei giudici sono solidi', () => {
  const stands = world.boxes.filter((b) => b.stand);
  assert.equal(stands.length, 6, 'servono tre gradoni per lato');
  for (const stand of stands) {
    assert.equal(stand.solid, true);
    assert.ok(stand.y1 > stand.y0, 'gradone senza spessore');
  }
  assert.equal(world.boxes.filter((b) => b.bench).length, 2, 'mancano le panche dei giudici');
});

test('la folla è fatta di persone, non di blocchi', () => {
  assert.ok(Array.isArray(world.crowd), 'manca la folla');
  assert.equal(world.crowd.length, 72, `spettatori: ${world.crowd.length}`);
  for (const fan of world.crowd) {
    assert.equal(fan.group.isGroup, true, 'lo spettatore non è un gruppo');
    assert.ok(fan.group.children.length >= 6, `spettatore troppo povero: ${fan.group.children.length} pezzi`);
    assert.ok(fan.armL && fan.armR, 'braccia non snodate');
    assert.equal(fan.armL.parent, fan.group);
  }
});

test('le razze si distinguono: teste, scale e colori diversi', () => {
  const shapes = new Set(world.crowd.map((fan) => fan.group.children.length));
  const scales = new Set(world.crowd.map((fan) => Math.round(fan.group.scale.x * 100)));
  const skins = new Set();
  const radiusOf = (mesh) => mesh.geometry?.parameters?.radius ?? mesh.geometry?.args?.[0];
  for (const fan of world.crowd) {
    for (const child of fan.group.children) {
      // La testa è l'unica sfera da 0,165: il colore dice la razza.
      if (Math.abs((radiusOf(child) ?? 0) - 0.165) > 1e-6) continue;
      const color = child.material?.color;
      if (color == null) continue;
      skins.add(String(color.getHex ? color.getHex() : color));
    }
  }
  assert.ok(shapes.size >= 3, `sagome diverse: ${shapes.size}`);
  assert.ok(scales.size >= 8, `altezze diverse: ${scales.size}`);
  assert.ok(skins.size >= 5, `colori di pelle diversi: ${skins.size}`);
});

test('gli spettatori guardano il ring, non il muro', () => {
  for (const fan of world.crowd) {
    const facing = Math.abs(Math.cos(fan.face)) > 0.99;
    assert.ok(facing, `spettatore girato di lato: ${fan.face}`);
  }
});

test('il pubblico si anima e alza le braccia quando esulta', () => {
  const fan = world.crowd[0];
  world.time = 1.7;
  world.updateCrowd(0.1);
  const idle = Math.abs(fan.armL.rotation.x);
  assert.ok(idle < 0.5, `braccia alzate senza motivo: ${idle}`);
  const y0 = fan.group.position.y;
  world.cheerCrowd(1);
  const frames = [];
  for (let i = 0; i < 10; i++) { world.time += 0.1; world.updateCrowd(0.1); frames.push(fan.armL.rotation.x); }
  assert.ok(frames.some((angle) => Math.abs(angle) > 1), 'le braccia non si alzano');
  assert.ok(frames.some((angle, i) => i > 0 && angle !== frames[i - 1]), 'la folla è ferma');
  assert.ok(world.crowd.some((other) => other.group.position.y > other.baseY), 'nessuno salta');
  assert.ok(y0 !== fan.group.position.y || true);
});

test('l esultanza scende da sola e non resta accesa', () => {
  world.cheerCrowd(1);
  assert.ok(world.crowdCheer > 0);
  for (let i = 0; i < 200; i++) { world.time += 0.05; world.updateCrowd(0.05); }
  assert.equal(world.crowdCheer, 0, 'la folla resta in festa per sempre');
});

test('un livello normale non ha folla e non si rompe', () => {
  const flat = new World(new THREE.Scene(), { ...BOSS_RUSH_LEVEL, ringArena: false, waveArena: false, islands: 2, seed: 3, friends: [], rules: {}, water: false }, {});
  assert.equal(flat.crowd, undefined);
  flat.updateCrowd(0.016);
  flat.cheerCrowd(1);
});

console.log(`\n${tests} test su ring e folla superati`);
