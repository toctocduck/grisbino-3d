import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import { World } from './src/world.js';
import { LEVELS } from './src/levels.js';
import { mulberry32 } from './src/util.js';
import {
  ARENA_DRESSING, ARENA_LAYOUTS, MAX_ARENA_PLATFORMS, MAX_SPINE_GAP, MAX_SPINE_RISE,
  buildArenaPlan, edgeGap, layoutIdFor, planProblems,
} from './src/arena-layout.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const bossLevels = LEVELS.filter((level) => level.bossMap === true);
const build = (def, options = {}) => new World(new THREE.Scene(), def, options);
const shapeOf = (world) => world.platforms
  .map((p) => `${p.role}:${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)},${p.w.toFixed(1)}x${p.d.toFixed(1)}`)
  .join('|');

test('la forma della tappa viene da una tabella, non dal caso', () => {
  // Stessa tappa, stesso piano: due chiamate devono dare lo stesso risultato.
  for (const def of bossLevels) {
    const id = layoutIdFor(def);
    assert.ok(ARENA_LAYOUTS.includes(id), `${def.id}: forma ${id}`);
    const a = buildArenaPlan(id, mulberry32(def.seed), def);
    const b = buildArenaPlan(id, mulberry32(def.seed), def);
    assert.deepEqual(a.platforms, b.platforms, `${def.id}: piano non deterministico`);
  }
  // Ogni zona con più di una tappa boss non ripete la forma due volte.
  const blocks = new Map();
  for (const def of bossLevels) {
    const key = def.blockIndex;
    if (!blocks.has(key)) blocks.set(key, []);
    blocks.get(key).push(def);
  }
  for (const [blockIndex, defs] of blocks) {
    const ids = defs.map((def) => `${def.levelInBlock}:${layoutIdFor(def)}`);
    if (defs.length > 1) assert.equal(new Set(ids.map((e) => e.split(':')[1])).size, defs.length, `zona ${blockIndex + 1}: ${ids.join(' ')}`);
  }
  // Il torneo è il caso segnalato: cinque tappe, cinque strutture diverse.
  const torneo = LEVELS.filter((level) => level.blockIndex === 5 && level.levelInBlock).map((def) => layoutIdFor(def));
  assert.equal(torneo.length, 5);
  assert.equal(new Set(torneo).size, 5, `torneo: ${torneo.join(', ')}`);
});

test('una mappa sciolta fuori campagna prende comunque una forma', () => {
  const legacy = { id: 'pittolo', seed: 1 };
  const first = layoutIdFor(legacy);
  assert.ok(ARENA_LAYOUTS.includes(first));
  assert.equal(layoutIdFor({ ...legacy }), first, 'la forma di un livello sciolto non cambia');
  const spread = new Set(['pittolo', 'rapanui', 'marte', 'carpaneto', 'gossolombolo'].map((id) => layoutIdFor({ id, seed: 1 })));
  assert.ok(spread.size >= 3, `poche forme fra i livelli sciolti: ${[...spread].join(', ')}`);
});

test('tutte le otto strutture rispettano i vincoli di percorrenza', () => {
  for (const id of ARENA_LAYOUTS) {
    for (let seed = 1; seed <= 12; seed++) {
      const plan = buildArenaPlan(id, mulberry32(seed), { friends: [{}, {}] });
      const problems = planProblems(plan, { friends: [{}, {}] });
      assert.deepEqual(problems, [], `${id} (seme ${seed})`);
      assert.ok(plan.platforms.length <= MAX_ARENA_PLATFORMS, `${id}: ${plan.platforms.length} piattaforme`);
    }
  }
});

test('le piattaforme di una mappa si raggiungono a piedi, salto per salto', () => {
  const DROP = 2.6; // si scende saltando, non si plana
  for (const id of ARENA_LAYOUTS) {
    for (let seed = 1; seed <= 8; seed++) {
      const plan = buildArenaPlan(id, mulberry32(seed), { friends: [{}, {}] });
      const nodes = plan.platforms.map((p, index) => ({ p, index })).filter((e) => e.p.role !== 'ground');
      const from = nodes.findIndex((e) => e.index === 0);
      const seen = new Set([from]);
      const queue = [from];
      while (queue.length) {
        const current = nodes[queue.shift()];
        nodes.forEach((other, index) => {
          if (seen.has(index)) return;
          const rise = other.p.y - current.p.y;
          if (rise > MAX_SPINE_RISE || rise < -DROP) return;
          if (edgeGap(current.p, other.p) > MAX_SPINE_GAP) return;
          seen.add(index);
          queue.push(index);
        });
      }
      const missed = nodes.filter((entry, index) => !seen.has(index)).map((entry) => entry.p.role);
      assert.deepEqual(missed, [], `${id} (seme ${seed}): piattaforme irraggiungibili`);
      const arena = plan.platforms[plan.arenaIndex];
      const arenaNode = nodes.findIndex((entry) => entry.p === arena);
      assert.ok(seen.has(arenaNode), `${id}: la piazza non si raggiunge`);
    }
  }
});

test('le diciotto mappe con boss hanno tutte una struttura diversa', () => {
  const shapes = new Map();
  for (const def of bossLevels) {
    const world = build(def);
    const shape = shapeOf(world);
    assert.ok(!shapes.has(shape), `${def.id} ha la stessa mappa di ${shapes.get(shape)}`);
    shapes.set(shape, def.id);
  }
  const kinds = new Set(bossLevels.map((def) => layoutIdFor(def)));
  assert.ok(kinds.size >= 7, `solo ${kinds.size} strutture su ${bossLevels.length} mappe`);
  // Zone consecutive: non si chiude una zona con la forma con cui si apre la dopo.
  const ordered = LEVELS.filter((level) => level.bossMap === true);
  for (let i = 1; i < ordered.length; i++) {
    const before = ordered[i - 1], after = ordered[i];
    if (before.blockIndex === after.blockIndex) continue;
    assert.notEqual(layoutIdFor(before), layoutIdFor(after), `${before.id} e ${after.id} hanno la stessa forma`);
  }
});

test('il mondo costruisce quello che il piano disegna', () => {
  for (const def of bossLevels) {
    const world = build(def);
    const plan = buildArenaPlan(layoutIdFor(def), mulberry32(def.seed), def);
    assert.equal(world.layoutId, plan.id, `${def.id}: forma non registrata`);
    assert.equal(world.platforms.length, plan.platforms.length + (def.water ? 0 : 1), `${def.id}: piattaforme in più o in meno`);
    assert.equal(world.path.length, plan.spine.length, `${def.id}: percorso diverso dal piano`);
    assert.equal(world.path[0].role, 'start');
    assert.equal(world.arena.role, 'arena');
    assert.ok(world.arena.w >= 24 && world.arena.d >= 24, `${def.id}: piazza ${world.arena.w}x${world.arena.d}`);
    assert.equal(world.start.y, plan.platforms[0].y + 0.05, `${def.id}: partenza spostata`);
    // Il checkpoint sta sull'ultimo tratto prima della piazza, non sulla partenza:
    // sulla partenza l'amplificatore si accendeva subito e non serviva a niente.
    const start = world.path[0];
    const cp = world.checkpointSpot;
    const onStart = Math.abs(cp.x - start.x) <= start.w / 2 && Math.abs(cp.z - start.z) <= start.d / 2;
    assert.equal(onStart, false, `${def.id}: checkpoint ancora sulla partenza`);
    assert.ok(Math.hypot(cp.x - start.x, cp.z - start.z) > 8, `${def.id}: checkpoint a due passi dallo spawn`);
    const host = world.platforms.find((p) => Math.abs(cp.y - p.y) < 0.01
      && Math.abs(cp.x - p.x) <= p.w / 2 && Math.abs(cp.z - p.z) <= p.d / 2);
    assert.ok(host, `${def.id}: checkpoint in aria`);
    assert.equal(host.role, 'path', `${def.id}: checkpoint su ${host.role}`);
    // Il checkpoint deve stare sul tratto subito prima dell'arena.
    const porch = world.path[world.path.length - 2];
    assert.equal(host, porch, `${def.id}: il checkpoint non è sul tratto prima della piazza`);
    // Il risveglio è a 1,5 in avanti: se il checkpoint fosse sul bordo si
    // ricomincerebbe cadendo nel vuoto.
    assert.ok(Math.abs(cp.z + 1.5 - host.z) <= host.d / 2, `${def.id}: si risveglia fuori dalla piastra`);
    assert.ok(Math.abs(cp.x - host.x) <= host.w / 2, `${def.id}: si risveglia fuori dalla piastra`);
    // E niente trappole sul tratto del checkpoint: ci pensa actorHosts().
    for (const trap of world.traps) {
      assert.notEqual(trap.platform, host, `${def.id}: trappola sul checkpoint`);
    }
  }
});

test('il terreno resta il paracadute delle mappe senz’acqua', () => {
  for (const def of bossLevels) {
    const world = build(def);
    const grounds = world.platforms.filter((p) => p.role === 'ground');
    assert.equal(grounds.length, def.water ? 0 : 1, `${def.id}: ${grounds.length} terreni`);
    if (def.water) continue;
    const ground = grounds[0];
    assert.ok(ground.y < world.arena.y, `${def.id}: terreno sopra la piazza`);
    assert.ok(world.arena.y - ground.y <= 6, `${def.id}: piazza troppo alta sul terreno`);
    // Il primo posto della lista resta la partenza: i landmark si appoggiano lì.
    assert.equal(world.platforms[0].role, 'start', `${def.id}: il terreno è finito davanti alla partenza`);
    assert.equal(world.platforms[1].role, 'ground', `${def.id}: il terreno non segue subito la partenza`);
  }
});

test('anche la bassa potenza costruisce la stessa mappa', () => {
  for (const def of bossLevels) {
    const full = build(def);
    const light = build(def, { lowPower: true });
    assert.equal(light.layoutId, full.layoutId, `${def.id}: forma diversa in low-power`);
    assert.deepEqual(
      light.platforms.map((p) => `${p.role}:${p.x.toFixed(1)},${p.y.toFixed(1)}`),
      full.platforms.map((p) => `${p.role}:${p.x.toFixed(1)},${p.y.toFixed(1)}`),
      `${def.id}: piattaforme diverse in low-power`,
    );
  }
});

test('l’addobbo della piazza cambia con la struttura', () => {
  for (const id of ARENA_LAYOUTS) {
    const dress = ARENA_DRESSING[id];
    assert.ok(dress, `${id}: nessun addobbo`);
    assert.ok(Number.isInteger(dress.poles) && dress.poles >= 4 && dress.poles <= 12, `${id}: ${dress.poles} aste`);
    assert.ok(dress.flag >= 1 && dress.flag <= 2, `${id}: bandiera ${dress.flag}`);
    assert.equal(typeof dress.pylons, 'boolean');
  }
  const poleCounts = new Set(Object.values(ARENA_DRESSING).map((dress) => dress.poles));
  assert.ok(poleCounts.size >= 4, `piazze troppo simili: ${[...poleCounts].join(', ')}`);
  for (const def of bossLevels) {
    const world = build(def);
    assert.equal(world.layoutId, layoutIdFor(def));
  }
});

test('il codice di riferimento è collegato: modulo, import e catena dei test', () => {
  const world = readAll(new URL('./src/world.js', import.meta.url));
  assert.match(world, /from '\.\/arena-layout\.js'/);
  assert.match(world, /buildArenaPlan\(layoutId, rng, def\)/);
  assert.match(world, /this\.layoutId = layoutId/);
  assert.match(world, /ARENA_DRESSING\[this\.layoutId\]/);
  const pkg = JSON.parse(readAll(new URL('./package.json', import.meta.url)));
  assert.match(pkg.scripts.test, /test-arena-layout\.mjs/);
  const readme = readAll(new URL('./README.md', import.meta.url));
  assert.match(readme, /arena-layout\.js/);
});

console.log(`\n${passed} test sulle forme delle mappe-arena superati.`);
