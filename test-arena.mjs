import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  World, TRAP_BAIT_Z, TRAP_BOARD, TRAP_HAMMER_PIVOT_Z, TRAP_HAMMER_RADIUS, TRAP_SNAP_ANGLE,
} from './src/world.js';
import { LEVELS } from './src/levels.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const colorHex = (material) => typeof material.color.getHex === 'function' ? material.color.getHex() : material.color.value;
const WEATHER_KEYS = ['petali', 'foglie', 'neve', 'sabbia', 'braci', 'spore', 'scintille', 'pioggia', 'polvere'];
const bossLevels = LEVELS.filter((level) => level.bossMap === true);
const normalLevels = LEVELS.filter((level) => level.bossMap !== true);
const build = (def, options = {}) => new World(new THREE.Scene(), def, options);
const fakeGame = (overrides = {}) => ({
  scene: new THREE.Scene(), gems: [], crates: [], enemies: [], friends: [], checkpoints: [],
  springs: [], doors: [], decor: [], audio: { sfx() {} }, hintOnce() {}, ...overrides,
});

test('i livelli con boss usano mappe-arena in altezza, non catene di isole', () => {
  assert.ok(bossLevels.length >= 15, `trovati ${bossLevels.length} livelli boss`);
  for (const def of bossLevels) {
    const world = build(def);
    assert.ok(world.arena, `${def.id} senza arena`);
    assert.ok(world.arena.w >= 24 && world.arena.d >= 24, `${def.id}: arena troppo piccola`);
    assert.equal(world.path[0].role, 'start', `${def.id}: il primo tratto non è la partenza`);
    // Partenza, due o tre gradoni, piazza e terrazze: la mappa sale davvero.
    assert.ok(world.path.length >= 4, `${def.id}: percorso lungo ${world.path.length}`);
    assert.ok(world.arena.y >= 1.5, `${def.id}: piazza a quota ${world.arena.y}`);
    assert.ok(world.platforms.length <= 18, `${def.id}: ${world.platforms.length} piattaforme`);
    assert.ok(world.friendSpots.length >= 1, `${def.id}: nessun posto per gli amici`);
    // I prigionieri stanno su una terrazza, più in alto della piazza.
    for (const spot of world.friendSpots) {
      const host = world.platforms.find((p) => Math.abs(spot.x - p.x) < 0.01 && Math.abs(spot.z - p.z) < 0.01);
      assert.ok(host, `${def.id}: posto amico senza piattaforma`);
      assert.ok(host.y >= world.arena.y + 0.9, `${def.id}: terrazza a quota ${host.y}, piazza a ${world.arena.y}`);
    }
    assert.equal(world.lifts.length, 0, `${def.id}: un boss non deve ballare sui lift`);
  }
});

test('le cinque tappe di una zona boss non sono la stessa mappa', () => {
  const groups = new Map();
  for (const def of LEVELS) {
    if (def.bossMap !== true || def.tutorial) continue;
    const key = def.blockIndex;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(def);
  }
  for (const [blockIndex, defs] of groups) {
    if (defs.length < 2) continue;
    const shapes = defs.map((def) => {
      const world = build(def);
      return world.platforms.map((p) => `${p.role}:${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`).join('|');
    });
    assert.equal(new Set(shapes).size, shapes.length, `zona ${blockIndex + 1}: mappe identiche`);
  }
  // Il torneo è il caso che l'utente ha segnalato: cinque tappe, cinque mappe.
  const torneo = LEVELS.filter((level) => level.blockIndex === 5 && level.levelInBlock);
  const shapes = torneo.map((def) => build(def).platforms.map((p) => `${p.y.toFixed(1)}`).join(','));
  assert.equal(new Set(shapes).size, 5, 'torneo: mappe ancora uguali');
});

test('le mappe senza acqua hanno terreno solido, quelle con acqua restano sul pelo dell’acqua', () => {
  for (const def of bossLevels) {
    const world = build(def);
    const ground = world.platforms.find((p) => p.role === 'ground');
    if (def.water) {
      assert.equal(ground, undefined, `${def.id}: terra sotto un livello acquatico`);
      assert.equal(world.waterY, Math.min(...world.platforms.map((p) => p.y)) - 2);
    } else {
      assert.ok(ground, `${def.id}: nessun terreno sotto l’arena`);
      assert.ok(ground.y < world.arena.y, `${def.id}: terreno sopra l’arena`);
      // La piazza è sopraelevata: il terreno resta il paracadute di sotto.
      assert.ok(world.arena.y - ground.y <= 6, `${def.id}: piazza troppo alta sul terreno`);
      assert.equal(world.waterY, null);
    }
  }
});

test('il percorso delle arene resta saltabile, gradone per gradone', () => {
  // Ogni forma ha la sua scalinata: la regola vale per tutte, non solo per la
  // scalinata classica (vedi test-arena-layout.mjs per le altre strutture).
  for (const def of bossLevels) {
    const world = build(def);
    assert.ok(world.layoutId, `${def.id}: forma dell'arena non registrata`);
    const chain = world.path.filter((p) => p.role === 'start' || p.role === 'path' || p.role === 'arena');
    for (let i = 1; i < chain.length; i++) {
      const a = chain[i - 1], b = chain[i];
      // Distanza reale fra i bordi: se i due gradoni si sovrappongono su un asse
      // basta il salto sull'altro.
      const gapX = Math.abs(b.x - a.x) - (a.w + b.w) / 2;
      const gapZ = Math.abs(b.z - a.z) - (a.d + b.d) / 2;
      const gap = gapX <= 0 ? Math.max(0, gapZ) : gapZ <= 0 ? Math.max(0, gapX) : Math.hypot(gapX, gapZ);
      const rise = b.y - a.y;
      assert.ok(rise <= 1.7, `${def.id}: scalino di ${rise.toFixed(2)}`);
      assert.ok(gap <= 4.2, `${def.id}: buco di ${gap.toFixed(2)} tra due gradoni`);
    }
    assert.ok(world.arena.y > world.path[0].y, `${def.id}: piazza non rialzata`);
  }
});

test('ogni livello normale ha una o due piattaforme che si alzano e si abbassano', () => {
  for (const def of normalLevels) {
    const world = build(def);
    assert.ok(world.lifts.length >= 1 && world.lifts.length <= 2, `${def.id}: ${world.lifts.length} lift`);
    for (const lift of world.lifts) {
      assert.equal(lift.motion.axis, 'y');
      assert.equal(lift.motion.amplitude, 0, 'il lift non deve spostarsi di lato');
      assert.ok(lift.motion.yAmplitude >= 0.85 && lift.motion.yAmplitude <= 1.5);
      assert.ok(world.moving.includes(lift));
      assert.ok(lift.role === 'path' && !lift.crumble);
    }
  }
});

test('il lift sale e scende e porta con sé chi ci sta sopra', () => {
  const def = normalLevels[0];
  const world = build(def);
  const lift = world.lifts[0];
  const player = { p: new THREE.Vector3(lift.x, lift.y, lift.z), grounded: true, groundBox: lift.box, spawn: new THREE.Vector3() };
  const g = fakeGame({ player });
  const startY = lift.y, startPlayerY = player.p.y, baseY = lift.baseY;
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < 60; i++) {
    world.update(0.12, g);
    low = Math.min(low, lift.y);
    high = Math.max(high, lift.y);
    assert.ok(Math.abs((player.p.y - startPlayerY) - (lift.y - startY)) < 1e-6, 'il giocatore non segue il lift');
  }
  assert.ok(low < baseY - 0.4, `discesa troppo corta: ${(baseY - low).toFixed(2)}`);
  assert.ok(high > baseY + 0.4, `salita troppo corta: ${(high - baseY).toFixed(2)}`);
  assert.equal(player.grounded, true);
});

test('le trappole stanno su una o due piattaforme e restano evitabili', () => {
  for (const def of LEVELS) {
    const world = build(def);
    const minTraps = def.tutorial ? 0 : 1;
    assert.ok(world.traps.length >= minTraps && world.traps.length <= 2, `${def.id}: ${world.traps.length} trappole`);
    const hosts = new Set(world.traps.map((t) => t.platform));
    assert.equal(hosts.size, world.traps.length, `${def.id}: due trappole sulla stessa piattaforma`);
    for (const trap of world.traps) {
      assert.ok(trap.platform.role === 'path', `${def.id}: trappola su ${trap.platform.role}`);
      assert.ok(['latte', 'topo'].includes(trap.kind), `${def.id}: tipo ${trap.kind}`);
      // Deve restare un corridoio libero sul lato opposto della piattaforma.
      const corridor = trap.platform.w / 2 - trap.r + Math.abs(trap.x - trap.platform.x);
      assert.ok(corridor >= 1.8, `${def.id}: corridoio di ${corridor.toFixed(2)} accanto alla trappola`);
      assert.ok(trap.r <= Math.min(trap.platform.w, trap.platform.d) * 0.3, `${def.id}: trappola più larga dell’isola`);
      assert.ok(trap.group.position.y === trap.platform.y);
    }
  }
});

test('la chiazza di sbvrrolatte rallenta solo chi ci cammina dentro', () => {
  const def = LEVELS.find((level) => level.traps?.includes('latte')) || LEVELS[0];
  const world = build(def);
  const trap = world.buildTrap('latte', world.path[1], world.path[1].x, world.path[1].z);
  world.traps.push(trap);
  const y = trap.platform.y;
  assert.equal(world.slipScaleAt(trap.x, trap.z, y), 0.55);
  assert.equal(world.slipScaleAt(trap.x + trap.r * 0.9, trap.z, y), 0.55);
  assert.equal(world.slipScaleAt(trap.x + trap.r + 0.5, trap.z, y), 1);
  assert.equal(world.slipScaleAt(trap.x, trap.z, y + 3), 1, 'la chiazza non rallenta in volo');
});

test('la trappola per topi toglie un cuore, scatta una volta e si riarma', () => {
  const def = LEVELS[0];
  const world = build(def);
  world.traps.length = 0;
  const host = world.path[1];
  const trap = world.buildTrap('topo', host, host.x, host.z);
  world.traps.push(trap);
  let hurts = 0, sounds = [];
  const player = { p: new THREE.Vector3(trap.x, host.y, trap.z), grounded: true, hurt: () => { hurts++; return true; } };
  const g = fakeGame({ player, audio: { sfx: (name) => sounds.push(name) } });
  // Chi salta sopra la trappola non la fa scattare.
  player.grounded = false; player.p.y = host.y + 1.1;
  world.update(0.05, g);
  assert.equal(hurts, 0, 'la trappola scatta anche in volo');
  assert.equal(trap.armed, true);
  player.grounded = true; player.p.y = host.y;
  world.update(0.05, g);
  assert.equal(hurts, 1, 'la trappola non ha colpito');
  assert.equal(trap.armed, false);
  assert.ok(sounds.includes('clang'));
  assert.ok(trap.wire.rotation.x > 0, 'la sbarra non è scattata in avanti');
  player.p.z = trap.z + 5;
  world.update(0.05, g);
  assert.equal(hurts, 1, 'la trappola colpisce due volte di fila');
  for (let i = 0; i < 40; i++) world.update(0.1, g);
  assert.equal(trap.armed, true, 'la trappola non si riarma');
  assert.equal(trap.wire.rotation.x, 0);
  player.p.z = trap.z;
  world.update(0.05, g);
  assert.equal(hurts, 2, 'la trappola non richiude');
});

test("la trappola per topi scatta lungo il lato lungo, verso l'esca", () => {
  assert.ok(TRAP_BOARD.length > TRAP_BOARD.width, 'la tavoletta non è più lunga che larga');
  assert.ok(TRAP_HAMMER_RADIUS * 2 <= TRAP_BOARD.width, 'la sbarra sborda dalla larghezza');
  // La cerniera sta dietro, l'esca davanti: la sbarra cade verso l'esca.
  assert.ok(TRAP_HAMMER_PIVOT_Z < 0, 'la cerniera non è sul fondo');
  assert.ok(TRAP_BAIT_Z > 0, "l'esca non è davanti alla cerniera");
  assert.ok(TRAP_SNAP_ANGLE > 0, 'angolo di scatto non positivo');
  // Rotazione su X di un punto sull'asse +Y: y' = y cos, z' = y sin.
  const tipZ = TRAP_HAMMER_PIVOT_Z + TRAP_HAMMER_RADIUS * Math.sin(TRAP_SNAP_ANGLE);
  const tipY = TRAP_HAMMER_RADIUS * Math.cos(TRAP_SNAP_ANGLE);
  assert.ok(tipZ > 0, 'la sbarra non arriva davanti alla cerniera');
  assert.ok(tipZ < TRAP_BOARD.length / 2, 'la sbarra esce dalla tavoletta');
  assert.ok(TRAP_BAIT_Z - tipZ < 0.35, "la sbarra si ferma lontano dall'esca");
  assert.ok(tipY > 0, 'la sbarra finisce sotto la tavoletta');
  const source = readFileSync(new URL('./src/world.js', import.meta.url), 'utf8');
  assert.ok(!/rotation\.x = -\s*TRAP_SNAP_ANGLE/.test(source), "lo scatto è ancora all'indietro");
});

test("la trappola per topi ha la bocca verso il centro dell'isola", () => {
  let checked = 0;
  for (const def of LEVELS) {
    const world = build(def);
    for (const trap of world.traps) {
      if (trap.kind !== 'topo') continue;
      checked++;
      // Il +Z locale ruotato di rotation.y vale (sin, cos) in coordinate mondo.
      const mouthX = Math.sin(trap.group.rotation.y);
      const mouthZ = Math.cos(trap.group.rotation.y);
      const dot = mouthX * (trap.platform.x - trap.x) + mouthZ * (trap.platform.z - trap.z);
      assert.ok(dot > 0, 'la sbarra cade verso il bordo invece che verso il passaggio');
      // La tavoletta resta dentro il cerchio in cui fa danno, anche quando il
      // raggio si riduce sulle isole strette.
      const scale = trap.group.scale.x;
      assert.ok(scale > 0 && scale <= 1, 'scala fuori intervallo');
      assert.ok(TRAP_BOARD.length / 2 * scale <= trap.r + 1e-9, 'tavoletta fuori dal cerchio');
      assert.ok(TRAP_BOARD.width / 2 * scale <= trap.r + 1e-9, 'tavoletta fuori in larghezza');
    }
  }
  assert.ok(checked > 0, 'nessun livello costruisce trappole per topi');
});

test('nessuna trappola sotto amici o checkpoint', () => {
  for (const def of LEVELS) {
    const world = build(def);
    for (const trap of world.traps) {
      for (const spot of world.friendSpots) {
        const onSame = Math.abs(spot.x - trap.platform.x) <= trap.platform.w / 2 && Math.abs(spot.z - trap.platform.z) <= trap.platform.d / 2;
        assert.equal(onSame, false, `${def.id}: trappola sotto un amico`);
      }
      const cp = world.checkpointSpot;
      const onCheckpoint = Math.abs(cp.y - trap.platform.y) < 0.5
        && Math.abs(cp.x - trap.platform.x) <= trap.platform.w / 2 && Math.abs(cp.z - trap.platform.z) <= trap.platform.d / 2;
      assert.equal(onCheckpoint, false, `${def.id}: trappola sul checkpoint`);
    }
  }
});

test('ogni livello ha la sua atmosfera, con particelle proporzionate', () => {
  for (const def of LEVELS) {
    assert.ok(def.atmosphere, `${def.id}: nessuna atmosfera`);
    const atmo = def.atmosphere;
    assert.ok(WEATHER_KEYS.includes(atmo.weather), `${def.id}: clima ${atmo.weather}`);
    assert.ok(Number.isInteger(atmo.hemi) && atmo.hemi >= 0 && atmo.hemi <= 0xffffff, `${def.id}: colore luce ${atmo.hemi}`);
    assert.ok(atmo.fogNear > 0 && atmo.fogFar > atmo.fogNear, `${def.id}: nebbia ${atmo.fogNear}/${atmo.fogFar}`);
    // La zona 0 è un tutorial: le prime due lezioni non hanno trappole.
    const wantedTraps = def.tutorial ? 0 : 1;
    assert.ok(Array.isArray(def.traps) && def.traps.length >= wantedTraps, `${def.id}: nessun tipo di trappola`);
    const full = build(def);
    const light = build(def, { lowPower: true });
    assert.ok(full.weather && full.weather.count > 0, `${def.id}: nessuna particella`);
    assert.ok(light.weather.count < full.weather.count, `${def.id}: particelle non ridotte in low-power`);
    assert.equal(colorHex(full.weather.points.material), full.weather.spec.color);
  }
});

test('le atmosfere sono differenziate tra le zone', () => {
  const kinds = new Set(LEVELS.map((level) => level.atmosphere.weather));
  assert.ok(kinds.size >= 6, `solo ${kinds.size} climi diversi`);
  const blocks = new Map();
  for (const level of LEVELS) {
    const key = level.blockIndex ?? `legacy-${level.id}`;
    if (!blocks.has(key)) blocks.set(key, level.atmosphere);
  }
  const dupes = [];
  for (const [key, atmo] of blocks) {
    if (dupes.some((other) => other.weather === atmo.weather && other.hemi === atmo.hemi && other.fogFar === atmo.fogFar)) dupes.push({ key, ...atmo });
  }
  assert.deepEqual(dupes, [], `zone identiche: ${dupes.map((d) => d.key).join(', ')}`);
});

test('nebbia e luce leggono l’atmosfera, il giocatore legge lo scivolamento', () => {
  const main = readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');
  assert.match(main, /def\.atmosphere/);
  assert.match(main, /mood\.fogNear/);
  assert.match(main, /mood\.fogFar/);
  assert.match(main, /hemi\.color\.setHex\(g\.levelHemi\)/);
  assert.match(main, /hemi\.color\.setHex\(g\.levelHemi \?\? 0xffffff\)/);
  const player = readFileSync(new URL('./src/player.js', import.meta.url), 'utf8');
  assert.match(player, /slipScaleAt/);
  const world = readFileSync(new URL('./src/world.js', import.meta.url), 'utf8');
  assert.match(world, /buildBossMap/);
  assert.match(world, /setupLifts/);
  assert.match(world, /setupTraps/);
});

test('i livelli normali conservano il percorso a isole', () => {
  for (const def of normalLevels) {
    const world = build(def);
    assert.ok(world.path.length >= 3, `${def.id}: percorso troppo corto`);
    assert.equal(world.platforms.find((p) => p.role === 'ground'), undefined, `${def.id}: terreno in un livello a isole`);
    assert.ok(world.platforms.length >= def.islands, `${def.id}: isole mancanti`);
  }
});

console.log(`\n${passed} test su arene, lift, trappole e atmosfere superati.`);
