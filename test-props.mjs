import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import { Player } from './src/player.js';
import { populate } from './src/entities.js';
import { World } from './src/world.js';
import { mulberry32 } from './src/util.js';
import { LEVELS, INTRO_LEVELS } from './src/levels.js';
import {
  AMP_CLEAR, PROP_FOOTPRINTS, SNAP_ROTATION, SOLID_PROP_KINDS,
  auditProps, boxesOverlap, circleHitsBox, colliderFor, footprintAt, footprintOf,
  insidePlatform, isSolidProp, propBox, quarterOf,
} from './src/props.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));
const idle = () => ({ movement: () => ({ x: 0, y: 0 }), hit: () => false, down: () => false, consume() {} });
const forward = () => ({ movement: () => ({ x: 0, y: 1 }), hit: () => false, down: () => false, consume() {} });

/** Costruisce un livello completo come fa main, senza renderer. */
function buildLevel(def) {
  const scene = new THREE.Scene();
  const world = new World(scene, def, {});
  const g = {
    scene, world, gems: [], crates: [], enemies: [], friends: [], checkpoints: [], springs: [], doors: [], decor: [], relics: [],
    progress: { minigames: {} }, ui: { toast() {} }, audio: { sfx() {} },
    fx: { burst() {}, ring() {}, sweep() {} },
  };
  populate(g, def, mulberry32(def.seed + 7));
  return { scene, world, g };
}

const levels = [...INTRO_LEVELS, ...LEVELS];
const built = levels.map((def) => ({ def, ...buildLevel(def) }));
const solidProp = (built) => {
  for (const entry of built) {
    for (const platform of entry.world.platforms) {
      for (const prop of platform.props || []) {
        if (isSolidProp(prop.kind)) return { ...entry, platform, prop };
      }
    }
  }
  return null;
};

test('ogni edificio ha un ingombro dichiarato, più alto del gradino che si sale', () => {
  for (const kind of SOLID_PROP_KINDS) {
    const f = PROP_FOOTPRINTS[kind];
    assert.ok(f, kind);
    assert.ok(f.w > 0.5 && f.d > 0.5, `${kind}: base troppo piccola`);
    assert.ok(f.h > 1.2, `${kind}: troppo basso per fare da muro`);
  }
  // Ogni tipo che compare nei livelli ha almeno un ingombro di ripiego sensato.
  for (const kind of levels.flatMap((def) => [...(def.props || []), ...(def.landmarks || [])])) {
    const f = footprintOf(kind);
    assert.ok(f.w > 0 && f.d > 0 && f.h > 0, kind);
  }
  assert.ok(SNAP_ROTATION.has('house') && SNAP_ROTATION.has('bookshelf'));
  assert.ok(!SNAP_ROTATION.has('tree'), 'gli alberi possono girare a caso');
});

test('la scala e il quarto di giro cambiano l’ingombro in modo prevedibile', () => {
  const plain = footprintAt('mansion', 1, 0);
  assert.deepEqual(plain, { w: 3.8, d: 3.0, h: 3.42 });
  assert.deepEqual(footprintAt('mansion', 1, 1), { w: 3.0, d: 3.8, h: 3.42 });
  assert.deepEqual(footprintAt('mansion', 0.5, 2), { w: 1.9, d: 1.5, h: 1.71 });
  assert.deepEqual(footprintAt('mansion', 1, 3), { w: 3.0, d: 3.8, h: 3.42 });
  assert.deepEqual(footprintAt('sconosciuto', 2, 0), { w: 2.4, d: 2.4, h: 2.0 });
});

test('quarterOf riporta un angolo sul quarto di giro più vicino', () => {
  assert.equal(quarterOf(0), 0);
  assert.equal(quarterOf(Math.PI / 2), 1);
  assert.equal(quarterOf(Math.PI), 2);
  assert.equal(quarterOf(-Math.PI / 2), 3);
  assert.equal(quarterOf(Math.PI * 1.1), 2);
  assert.equal(quarterOf(Math.PI * 1.6), 3);
  for (let i = 0; i < 24; i++) {
    const quarter = quarterOf((i / 24) * Math.PI * 2 - Math.PI);
    assert.ok(quarter >= 0 && quarter <= 3 && Number.isInteger(quarter));
  }
});

test('il collider nasce solo per gli edifici e sta a terra sull’isola', () => {
  const house = colliderFor({ kind: 'house', x: 2, y: 3, z: -1, scale: 1, rot: 0 });
  assert.equal(house.solid, true);
  assert.equal(house.prop, true);
  assert.equal(house.y0, 3);
  assert.ok(Math.abs(house.y1 - 5.45) < 1e-9);
  assert.ok(Math.abs(house.x0 - 0.95) < 1e-9 && Math.abs(house.x1 - 3.05) < 1e-9);
  assert.equal(colliderFor({ kind: 'tree', x: 0, y: 0, z: 0 }), null);
  assert.equal(colliderFor({ kind: 'lantern', x: 0, y: 0, z: 0 }), null);
  const shelf = colliderFor({ kind: 'bookshelf', x: 0, y: 0, z: 0, scale: 2, rot: 1 });
  assert.ok(Math.abs((shelf.x1 - shelf.x0) - 1.4) < 1e-9, 'un quarto di giro gira la profondità');
  assert.ok(Math.abs((shelf.z1 - shelf.z0) - 4.8) < 1e-9);
});

test('le prove geometriche di base rispondono come atteso', () => {
  const box = { x0: -1, x1: 1, z0: -1, z1: 1, y0: 0, y1: 2 };
  assert.equal(circleHitsBox(0, 0, 0.5, box), true);
  assert.equal(circleHitsBox(2.5, 0, 0.5, box), false);
  assert.equal(circleHitsBox(1.4, 0, 0.5, box), true);
  assert.equal(circleHitsBox(1.6, 0, 0.5, box), false);
  assert.equal(boxesOverlap(box, { x0: 0.5, x1: 2, z0: 0, z1: 1 }), true);
  assert.equal(boxesOverlap(box, { x0: 1.2, x1: 2, z0: 0, z1: 1 }), false);
  assert.equal(boxesOverlap(box, { x0: 1.2, x1: 2, z0: 0, z1: 1 }, 0.3), true);
  const platform = { x: 0, z: 0, w: 6, d: 4 };
  assert.equal(insidePlatform({ x0: -2, x1: 2, z0: -1, z1: 1 }, platform, 0.5), true);
  assert.equal(insidePlatform({ x0: -2.8, x1: 1.2, z0: -1, z1: 1 }, platform, 0.5), false);
  assert.equal(insidePlatform({ x0: -2, x1: 2, z0: -1.9, z1: 0.1 }, platform, 0.5), false);
});

test('tutti i livelli superano i controlli automatici sui prop', () => {
  let colliders = 0;
  for (const { def, world } of built) {
    const issues = auditProps(world);
    assert.deepEqual(issues, [], `${def.id}: ${JSON.stringify(issues.slice(0, 3))}`);
    colliders += world.propBoxes.length;
  }
  assert.ok(colliders > 100, `pochi collider costruiti: ${colliders}`);
});

test('anche con altri semi i prop restano al loro posto', () => {
  // Stessi modelli, generazione diversa: se una regola è fragile si vede qui.
  for (const def of levels.slice(0, 18)) {
    for (const shift of [7919, 15838]) {
      const variant = { ...def, seed: def.seed + shift };
      const { world, g } = buildLevel(variant);
      const issues = auditProps(world);
      assert.deepEqual(issues, [], `${def.id}+${shift}: ${JSON.stringify(issues.slice(0, 3))}`);
      for (const gem of g.gems) {
        if (!gem.platform) continue;
        assert.equal(world.propBoxAt(gem.pos.x, gem.pos.z, gem.pos.y, 0.3), null, `${def.id}+${shift}: gemma in un edificio`);
      }
      for (const crate of g.crates) assert.equal(world.propBoxAt(crate.pos.x, crate.pos.z, crate.pos.y, 0.5), null, `${def.id}+${shift}: cassa in un edificio`);
    }
  }
});

test('gemme, casse, cimeli e nemici non nascono dentro un edificio', () => {
  for (const { def, world, g } of built) {
    for (const gem of g.gems) {
      if (!gem.platform) continue; // le gemme in volo tra due isole non hanno padrone
      assert.equal(world.propBoxAt(gem.pos.x, gem.pos.z, gem.pos.y, 0.3), null, `${def.id}: gemma coperta`);
    }
    for (const crate of g.crates) assert.equal(world.propBoxAt(crate.pos.x, crate.pos.z, crate.pos.y, 0.5), null, `${def.id}: cassa coperta`);
    for (const relic of g.relics) assert.equal(world.propBoxAt(relic.pos.x, relic.pos.z, relic.pos.y, 0.5), null, `${def.id}: cimelio coperto`);
    for (const enemy of g.enemies) {
      if (!enemy.platform) continue; // i boss stanno al centro della piazza
      assert.equal(world.propBoxAt(enemy.pos.x, enemy.pos.z, enemy.pos.y, 0.5), null, `${def.id}: nemico dentro un muro`);
    }
  }
});

test('l’amplificatore non è più nascosto: nessun prop entro il raggio di attivazione', () => {
  for (const { def, world } of built) {
    assert.ok(world.checkpointSpot, def.id);
    const circle = world.reservedCircles.find((c) => c.what === 'amplificatore');
    assert.ok(circle, `${def.id}: zona dell'amplificatore non riservata`);
    assert.equal(circle.r, AMP_CLEAR);
    for (const platform of world.platforms) {
      for (const prop of platform.props || []) {
        const box = propBox(prop.kind, prop.x, prop.y, prop.z, prop.scale ?? 1, prop.rot ?? 0);
        if (Math.abs(prop.y - circle.y) > 3) continue;
        assert.equal(circleHitsBox(circle.x, circle.z, circle.r, box), false, `${def.id}: ${prop.kind} copre l'amplificatore`);
      }
    }
    // E nessun altro prop gli sta addosso col modello, anche senza collider.
    for (const platform of world.platforms) {
      for (const prop of platform.props || []) {
        assert.ok(Math.hypot(prop.x - circle.x, prop.z - circle.z) > 1.6, `${def.id}: ${prop.kind} sull'amplificatore`);
      }
    }
  }
});

test('trampolini, porta bonus e portale sono calcolati prima e rispettati', () => {
  for (const { def, world, g } of built) {
    assert.equal(g.springs.length, world.springSpots.length, `${def.id}: trampolini`);
    for (const spring of g.springs) {
      const spot = world.springSpots.find((s) => s.x === spring.pos.x && s.z === spring.pos.z && s.y === spring.pos.y);
      assert.ok(spot, `${def.id}: trampolino fuori posto`);
    }
    if (def.minigame) {
      assert.ok(world.doorSpot, `${def.id}: manca la posizione della porta`);
      assert.equal(g.doors.length, 1);
      assert.equal(g.doors[0].pos.x, world.doorSpot.x);
      assert.equal(g.doors[0].pos.z, world.doorSpot.z);
    } else {
      assert.equal(world.doorSpot, null);
    }
    for (const what of ['trampolino', 'porta', 'portale']) {
      for (const circle of world.reservedCircles.filter((c) => c.what === what)) {
        for (const platform of world.platforms) {
          if (Math.abs(platform.y - circle.y) > 3) continue;
          for (const prop of platform.props || []) {
            const box = propBox(prop.kind, prop.x, prop.y, prop.z, prop.scale ?? 1, prop.rot ?? 0);
            assert.equal(circleHitsBox(circle.x, circle.z, circle.r, box), false, `${def.id}: ${prop.kind} copre ${what}`);
          }
        }
      }
    }
  }
});

test('il gatto non attraversa più una casa', () => {
  const entry = solidProp(built);
  assert.ok(entry, 'nessun edificio in tutti i livelli');
  const { world } = entry;
  const box = world.propBoxes[0];
  const player = new Player(world, {});
  // Dentro il muro: il collider esiste e viene visto dalla fisica.
  player.p.set((box.x0 + box.x1) / 2, box.y0, (box.z0 + box.z1) / 2);
  assert.equal(player._overlap(box), true);
  player.p.set(box.x0 - 1.2, box.y0, (box.z0 + box.z1) / 2);
  assert.equal(player._overlap(box), false);

  // Cammina contro la faccia: resta fuori, non entra.
  player.p.set(box.x0 - 1.5, box.y0, (box.z0 + box.z1) / 2);
  player.v.set(0, 0, 0);
  player.grounded = true;
  for (let i = 0; i < 60; i++) player.update(1 / 60, forward(), Math.PI);
  assert.ok(player.p.x <= box.x0 + 0.01 || player.p.z <= box.z0 - 0.01 || player.p.z >= box.z1 + 0.01, 'entrato dentro la casa');
  assert.equal(world.propBoxAt(player.p.x, player.p.z, box.y0, 0.2), null);
});

test('il tetto di una casa è calpestabile', () => {
  const entry = solidProp(built);
  const { world } = entry;
  const box = world.propBoxes[0];
  const player = new Player(world, {});
  player.p.set((box.x0 + box.x1) / 2, box.y1 + 0.6, (box.z0 + box.z1) / 2);
  player.v.set(0, -2, 0);
  for (let i = 0; i < 30; i++) player.update(1 / 60, idle(), 0);
  assert.ok(Math.abs(player.p.y - box.y1) < 0.05, `non si è posato sul tetto: ${player.p.y} vs ${box.y1}`);
});

test('placeProp rifiuta le isole troppo piccole invece di sporgere', () => {
  const { world } = built[0];
  const rng = mulberry32(11);
  const tiny = { x: 0, y: 0, z: 0, w: 1.2, d: 1.2, role: 'path' };
  assert.equal(world.placeProp(tiny, 'house', true, [], rng), null);
  const big = { x: 0, y: 4, z: 0, w: 16, d: 16, role: 'path' };
  const placed = world.placeProp(big, 'house', true, [], rng);
  assert.ok(placed, 'su un’isola grande la casa deve trovare posto');
  assert.equal(placed.solid, true);
  assert.ok(placed.scale >= 0.55 && placed.scale <= 1.5);
  const box = propBox(placed.kind, placed.x, placed.y, placed.z, placed.scale, placed.rot);
  assert.equal(insidePlatform(box, big, 0.5), true);
});

test('clearOfProps sposta le entità fuori dai muri e sa rinunciare', () => {
  const { world } = solidProp(built);
  const box = world.propBoxes[0];
  const platform = box.platform;
  const spot = world.clearOfProps({ x: (box.x0 + box.x1) / 2, y: box.y0, z: (box.z0 + box.z1) / 2 }, platform, 0.4);
  assert.ok(spot, 'nessuno spazio sull’isola');
  assert.equal(world.propBoxAt(spot.x, spot.z, box.y0, 0.4), null);
  assert.equal(world.propBoxAt(spot.x, spot.z, box.y0, 0), null);
  // Isola minuscola interamente coperta: nessuna posizione libera.
  const sealed = { x: 0, y: 0, z: 0, w: 3, d: 3, role: 'path' };
  world.propBoxes.push({ x0: -2, x1: 2, z0: -2, z1: 2, y0: 0, y1: 3, solid: true, prop: true, kind: 'house' });
  assert.equal(world.clearOfProps({ x: 0, y: 0, z: 0 }, sealed, 0.4), null);
  world.propBoxes.pop();
});

test('le gemme restano raccoglibili: nessun livello sotto il margine di sicurezza', () => {
  for (const { def, g } of built) {
    const goal = def.rules?.gemGoal || 0;
    assert.equal(typeof g.gemTotal, 'number');
    assert.ok(g.gemTotal >= goal + 40, `${def.id}: ${g.gemTotal} gemme per un obiettivo di ${goal}`);
  }
});

test('il codice di riferimento è collegato: modulo, import e catena dei test', () => {
  const source = read('./src/props.js');
  assert.ok(source.includes('export function auditProps'), 'manca auditProps');
  assert.ok(source.includes('export const PROP_FOOTPRINTS'));
  const world = read('./src/world.js');
  assert.ok(world.includes("from './props.js'"));
  assert.ok(world.includes('buildPropColliders'));
  assert.ok(world.includes('planProps'));
  const entities = read('./src/entities.js');
  assert.ok(entities.includes('clearSpot'), 'populate non ripulisce le entità dai collider');
  assert.ok(entities.includes('w.springSpots'));
  const pkg = JSON.parse(read('./package.json'));
  assert.ok(pkg.scripts.test.includes('test-props.mjs'), 'test-props.mjs non è nella catena npm test');
});

console.log(`\n${passed} test sui prop`);
