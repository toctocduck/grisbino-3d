import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';

import { World, FIRE_BAND } from './src/world.js';
import { Player, PHYSICS, WIND_PEAK, ICE_ACCEL } from './src/player.js';
import { Enemy, populateDaily } from './src/entities.js';
import { auditProps, isSolidProp } from './src/props.js';
import { mulberry32 } from './src/util.js';
import { LEVELS } from './src/levels.js';
import {
  DAILY_ENEMY_COUNT, DAILY_ENEMY_DENSITY, dailyDef, dailyRoster, safeDailyDef, validatePlan, worldPlan,
} from './src/daily.js';
import {
  FIRE_CYCLE, HAZARD_COUNT, HAZARD_IDS, HAZARD_NAMES, PSYCHE_RANGE, WIND_RANGE,
  hazardLabel, hazardRules, hazardSeed, pickHazards,
} from './src/daily-hazards.js';

const read = (path) => readAll(new URL(path, import.meta.url));
const probe = (def) => worldPlan(new World(new THREE.Scene(), def, { lowPower: true }));
const build = (def) => new World(new THREE.Scene(), def, { lowPower: true });
const codeOf = (day) => {
  const date = new Date(2027, 2, 1 + day);
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
};

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

const idle = () => ({ movement: () => ({ x: 0, y: 0 }), hit: () => false, down: () => false, consume() {} });
const forward = () => ({ movement: () => ({ x: 0, y: 1 }), hit: () => false, down: () => false, consume() {} });
const fakeGame = (overrides = {}) => ({
  scene: new THREE.Scene(), gems: [], crates: [], enemies: [], friends: [], checkpoints: [],
  springs: [], doors: [], decor: [], relics: [], bosses: [], kills: 0, slices: 0, goalCount: 0,
  audio: { sfx() {} }, hintOnce() {}, fx: { burst() {}, ring() {}, sweep() {} },
  gainAmmo() {}, ui: { toast() {} }, progress: { minigames: {} }, ...overrides,
});

/* ---------- sorteggio degli ostacoli ---------- */

test('gli ostacoli del giorno sono ripetibili e mai assenti', () => {
  const first = pickHazards('20261223', 0);
  const again = pickHazards('20261223', 0);
  assert.deepEqual(first, again, 'stessa data, stessi ostacoli');
  assert.notDeepEqual(pickHazards('20261223', 1), first, 'il tentativo cambia gli ostacoli');
  assert.ok(first.ids.length >= HAZARD_COUNT.min, 'una corsa senza ostacoli non è una corsa');
  assert.ok(first.ids.length <= HAZARD_COUNT.max);
  for (const id of first.ids) assert.ok(HAZARD_IDS.includes(id), `ostacolo sconosciuto: ${id}`);
  assert.equal(new Set(first.ids).size, first.ids.length, 'un ostacolo non si ripete');
  assert.ok(Number.isInteger(hazardSeed('20261223', 0)) && hazardSeed('20261223', 0) > 0);
});

test('in un anno di corse escono tutti gli ostacoli e la combo peggiore', () => {
  const seen = { vento: 0, ghiaccio: 0, fiamme: 0, crollo: 0 };
  let psyche = 0;
  let total = 0;
  for (let day = 0; day < 365; day++) {
    const hazards = pickHazards(codeOf(day), day % 3);
    total += 1;
    for (const id of hazards.ids) seen[id] += 1;
    if (hazards.psyche > 0) {
      psyche += 1;
      // «Troppa sbobbapizza» è vento e/o ghiaccio più lo shader, mai lo shader da solo.
      assert.ok(hazards.ids.includes('vento') || hazards.ids.includes('ghiaccio'), 'shader senza vento né ghiaccio');
      assert.ok(hazards.psyche >= PSYCHE_RANGE.min && hazards.psyche <= PSYCHE_RANGE.max);
    }
    if (hazards.wind > 0) {
      assert.ok(hazards.wind >= WIND_RANGE.min && hazards.wind <= WIND_RANGE.max, `vento ${hazards.wind}`);
    }
    assert.equal(hazards.on, FIRE_CYCLE.on);
    assert.equal(hazards.off, FIRE_CYCLE.off);
    assert.ok(hazards.label.length > 0, 'manca l’etichetta degli ostacoli');
  }
  for (const id of HAZARD_IDS) assert.ok(seen[id] > 0, `${id} non esce mai in un anno`);
  assert.ok(psyche > 0 && psyche < total, 'lo shader deve essere un caso, non la regola');
  assert.ok(psyche / total > 0.1, 'la combo peggiore esce troppo di rado');
});

test('le regole degli ostacoli sono quelle che leggono mondo e giocatore', () => {
  const wind = { wind: 1.6, ice: true, fire: true, crumble: true, on: 3, off: 2 };
  assert.deepEqual(hazardRules(wind), {
    wind: 1.6, windContrary: true, ice: true, fireWall: { on: 3, off: 2 }, crumblingPlatforms: true,
  });
  assert.deepEqual(hazardRules({ wind: 0, ice: false, fire: false, crumble: false, on: 3, off: 2 }), {});
  assert.equal(hazardRules(null).wind, undefined);
  assert.equal(hazardLabel(['vento'], 0), 'vento contrario');
  assert.equal(hazardLabel(['vento', 'ghiaccio'], 0), 'vento contrario e ghiaccio scivoloso');
  assert.equal(hazardLabel(['vento', 'ghiaccio'], 0.5), 'vento contrario, ghiaccio scivoloso e troppa sbobbapizza');
  assert.equal(hazardLabel([], 0), '');
  for (const id of HAZARD_IDS) assert.ok(HAZARD_NAMES[id], `manca il nome di ${id}`);
});

test('la definizione della corsa porta ostacoli e nemici, la riserva no', () => {
  const def = dailyDef('20261223', 0);
  assert.ok(def.hazards, 'manca il sorteggio degli ostacoli');
  assert.equal(def.hazardLabel, def.hazards.label);
  assert.deepEqual(Object.keys(def.rules).length > 0, true, 'gli ostacoli non arrivano nelle regole');
  assert.ok(Array.isArray(def.enemyRoster) && def.enemyRoster.length >= DAILY_ENEMY_COUNT.min);
  assert.ok(def.enemyRoster.length <= DAILY_ENEMY_COUNT.max);
  for (const entry of def.enemyRoster) {
    assert.ok(entry.kind && entry.name, 'nemico senza nome');
    assert.equal(entry.hp, 1, 'un nemico della corsa deve cadere con un colpo');
    assert.ok(['both', 'slap', 'charge'].includes(entry.weak), `debolezza strana: ${entry.weak}`);
    assert.ok(entry.speed >= 2.2 && entry.speed <= 3.4, `velocità fuori scala: ${entry.speed}`);
  }
  const kinds = new Set(def.enemyRoster.map((entry) => entry.kind));
  assert.equal(kinds.size, def.enemyRoster.length, 'due nemici uguali nello stesso giorno');
  assert.equal(def.enemyDensity, DAILY_ENEMY_DENSITY);
  assert.equal(def.boss, undefined, 'nella corsa non c’è boss');
  const safe = safeDailyDef('20261223');
  assert.equal(safe.hazards, null, 'la riserva non deve avere ostacoli');
  assert.deepEqual(safe.enemyRoster, []);
  assert.deepEqual(safe.rules, {});
  // Il mazzo dei nemici cambia col giorno e resta ripetibile.
  assert.deepEqual(dailyRoster('20261223', 0), dailyRoster('20261223', 0));
  const other = dailyRoster('20261224', 0).map((entry) => entry.kind).join();
  const first = dailyRoster('20261223', 0).map((entry) => entry.kind).join();
  assert.notEqual(other, first);
});

/* ---------- validatore ---------- */

test('il vento contro accorcia i salti che il validatore accetta', () => {
  const base = { x: 0, y: 0, z: 0, w: 6, d: 6 };
  // Un vuoto che a corsa piena si salta e con la raffica contro no.
  const gap = 6.4;
  const island = { ...base, x: 6 + gap };
  const plan = { islands: [base, island], arena: { ...island, x: island.x + 12 } };
  const calm = validatePlan(plan, { timeRange: false, rules: {} });
  assert.equal(calm.ok, true, `senza vento il salto deve passare: ${calm.reasons.join(' ')}`);
  const windy = validatePlan(plan, { timeRange: false, rules: { wind: 2, windContrary: true } });
  assert.equal(windy.ok, false, 'col vento contro lo stesso salto deve essere rifiutato');
  assert.ok(windy.reasons.some((line) => line.includes('vuoto')), windy.reasons.join(' '));
  // Il vento laterale della storia non porta la bandiera e non viene scalato.
  const lateral = validatePlan(plan, { timeRange: false, rules: { wind: 2 } });
  assert.equal(lateral.ok, true, 'il vento laterale non deve cambiare i salti');
  assert.ok(WIND_PEAK > 1 && WIND_PEAK < 1.6, `picco del vento inatteso: ${WIND_PEAK}`);
});

test('ghiaccio e fiamme stringono il margine dei salti', () => {
  const base = { x: 0, y: 0, z: 0, w: 6, d: 6 };
  const island = { ...base, x: 12.6 };
  const plan = { islands: [base, island], arena: { ...island, x: island.x + 12 } };
  const plain = validatePlan(plan, { timeRange: false, rules: {} });
  const icy = validatePlan(plan, { timeRange: false, rules: { ice: true } });
  const fire = validatePlan(plan, { timeRange: false, rules: { fireWall: { on: 3, off: 2 } } });
  assert.equal(plain.ok, true);
  assert.ok(icy.slack < plain.slack, 'il ghiaccio non stringe il margine');
  assert.ok(fire.slack < plain.slack, 'le fiamme non stringono il margine');
});

test('sessanta giorni ostili restano tutti percorribili', () => {
  const seen = new Set();
  let psyche = 0;
  for (let day = 0; day < 60; day++) {
    const code = codeOf(day);
    const planned = probeSafe(code);
    assert.equal(planned.ok, true, `${code}: ${planned.reasons.join(' ')}`);
    const def = dailyDef(code, 0);
    for (const id of def.hazards.ids) seen.add(id);
    if (def.hazards.psyche > 0) psyche++;
  }
  assert.ok(seen.size >= 3, `ostacoli visti: ${[...seen].join(', ')}`);
  assert.ok(psyche > 0, 'nessun giorno con lo shader');
});

/** Il piano del primo candidato, validato con le sue stesse regole. */
function probeSafe(code) {
  const def = dailyDef(code, 0);
  const plan = probe(def);
  return validatePlan(plan, { rules: def.rules });
}

/* ---------- vento e ghiaccio sul giocatore ---------- */

test('il vento spinge dove dice la direzione, non solo lungo X', () => {
  const world = build(LEVELS[0]);
  const push = (rules) => {
    const player = new Player(world, { rules, hpMax: 7, boots: 4, bass: true });
    player.reset(world.start); player.t = 1;
    for (let i = 0; i < 12; i++) player.update(1 / 60, idle(), 0);
    return player.v;
  };
  const east = push({ wind: 2, windDir: Math.PI / 2 });
  const west = push({ wind: 2, windDir: -Math.PI / 2 });
  const north = push({ wind: 2, windDir: 0 });
  assert.ok(east.x > 0.2, `il vento verso +X non spinge: ${east.x.toFixed(2)}`);
  assert.ok(west.x < -0.2, `il vento verso -X non spinge: ${west.x.toFixed(2)}`);
  assert.ok(north.z > 0.2, `il vento verso +Z non spinge: ${north.z.toFixed(2)}`);
  assert.ok(Math.abs(north.x) < 0.2, 'il vento verso +Z non deve spostare su X');
  // Senza vento non si muove da fermo.
  const still = push({});
  assert.ok(Math.hypot(still.x, still.z) < 0.05, 'senza vento il gatto scivola da solo');
});

test('sul ghiaccio si accelera meno che sull’erba', () => {
  const quiet = build(LEVELS[0]);
  const icy = build({ ...LEVELS[0], id: 'prova-ghiaccio', seed: LEVELS[0].seed + 5, rules: { ice: true } });
  assert.equal(icy.iceAt(icy.start.x, icy.start.z, 0.05), true, 'la partenza non è ghiacciata');
  assert.equal(quiet.iceAt(quiet.start.x, quiet.start.z, 0.05), false);
  const slide = (world) => {
    const player = new Player(world, { rules: {}, hpMax: 7, boots: 4, bass: true });
    player.reset(world.start);
    for (let i = 0; i < 10; i++) player.update(1 / 60, forward(), 0);
    return Math.hypot(player.v.x, player.v.z);
  };
  const grass = slide(quiet);
  const ice = slide(icy);
  assert.ok(grass > 1, `sull’erba il gatto non parte: ${grass.toFixed(2)}`);
  assert.ok(ice < grass * 0.75, `sul ghiaccio va quanto sull’erba: ${ice.toFixed(2)} contro ${grass.toFixed(2)}`);
  assert.ok(ICE_ACCEL > 0 && ICE_ACCEL < 1);
});

/* ---------- muro di fiamme ---------- */

test('il muro di fiamme si accende tre secondi e si spegne due', () => {
  const base = dailyDef('20261223', 0);
  const def = { ...base, rules: { ...base.rules, ice: false, fireWall: { on: 3, off: 2 } }, seed: base.seed + 31 };
  const world = build(def);
  assert.ok(world.fireWalls, 'manca il ciclo delle fiamme');
  assert.equal(world.fireWalls.on, 3);
  assert.equal(world.fireWalls.off, 2);
  assert.equal(world.fireWalls.active, true, 'il primo giro parte acceso');
  const rings = world.platforms.filter((platform) => platform.fire);
  assert.ok(rings.length >= 2, `solo ${rings.length} isole con le fiamme`);
  // Le fiamme sono lingue appuntite sui quattro lati, non quattro travi: il
  // conto vero delle lingue lo fa test-fire-wall, qui basta che il bordo sia
  // coperto e che il disegno non sia più il gruppo delle quattro scatole.
  const tongues = rings[0].fire.userData.tongues;
  assert.ok(tongues.length >= 8, `solo ${tongues.length} lingue di fuoco sul bordo`);
  assert.equal(rings[0].fire.geometry.attributes.position.count, tongues.length * 12);
  const g = fakeGame();
  world.update(2.9, g);
  assert.equal(world.fireWalls.active, true);
  world.update(0.2, g);
  assert.equal(world.fireWalls.active, false, 'le fiamme non si spengono');
  assert.equal(rings[0].fire.visible, false);
  world.update(2.1, g);
  assert.equal(world.fireWalls.active, true, 'le fiamme non si riaccendono');
  assert.equal(rings[0].fire.visible, true);
});

test('le fiamme bruciano solo sul bordo e non due volte di fila', () => {
  const base = dailyDef('20261223', 0);
  const def = { ...base, rules: { ice: false, fireWall: { on: 3, off: 2 } }, seed: base.seed + 77 };
  const world = build(def);
  const host = world.path[1];
  const hits = [];
  const player = {
    p: new THREE.Vector3(host.x + host.w / 2 - FIRE_BAND * 0.4, host.y, host.z),
    grounded: true,
    hurt: (x, z) => { hits.push({ x, z }); return true; },
  };
  const g = fakeGame({ player });
  world.update(0.1, g);
  assert.equal(hits.length, 1, 'il bordo acceso non brucia');
  // La spinta va verso il centro dell'isola.
  assert.ok(hits[0].x > player.p.x, 'la spinta porta verso il bordo');
  world.update(0.1, g);
  assert.equal(hits.length, 1, 'le fiamme bruciano due volte di fila');
  player.p.set(host.x, host.y, host.z);
  world.update(2, g);
  assert.equal(hits.length, 1, 'al centro dell’isola si brucia comunque');
  // Spente: nemmeno sul bordo.
  player.p.set(host.x + host.w / 2 - FIRE_BAND * 0.4, host.y, host.z);
  world.update(1.4, g);
  assert.equal(world.fireWalls.active, false);
  world.update(0.1, g);
  assert.equal(hits.length, 1, 'le fiamme spente continuano a bruciare');
});

/* ---------- isole che cadono ---------- */

test('con l’ostacolo del crollo le isole cedono sotto i piedi', () => {
  const base = dailyDef('20261223', 0);
  const def = { ...base, rules: { crumblingPlatforms: true }, seed: base.seed + 13 };
  const world = build(def);
  assert.ok(world.crumbling.length >= 2, `solo ${world.crumbling.length} isole che cedono`);
  const host = world.crumbling[0];
  const player = { p: new THREE.Vector3(host.x, host.y, host.z), grounded: true, groundBox: host.box };
  const g = fakeGame({ player });
  world.update(0.05, g);
  assert.equal(host.crumble.state, 'shaking', 'l’isola non trema sotto i piedi');
  world.update(0.7, g);
  assert.equal(host.crumble.state, 'gone');
  // Chi resta sopra la piastra la fa crollare di nuovo: per vederla tornare
  // bisogna essere saltati via.
  player.grounded = false; player.p.set(host.x, host.y + 3, host.z);
  for (let i = 0; i < 40; i++) world.update(0.1, g);
  assert.equal(host.crumble.state, 'idle', 'l’isola non torna');
  assert.equal(host.box.solid, true, 'l’isola è tornata senza il suo piano d’appoggio');
  // Le isole con nemici, trappole o amici non cedono mai.
  assert.ok(!world.crumbling.includes(world.path[0]), 'la partenza non deve cedere');
});

/* ---------- popolamento della corsa ---------- */

test('i prop della corsa hanno il modello, non solo il collider', () => {
  const def = dailyDef('20261223', 0);
  const world = build(def);
  const g = fakeGame({ world });
  const solidProps = world.platforms.flatMap((platform) => (platform.props || []).filter((prop) => isSolidProp(prop.kind)));
  assert.ok(solidProps.length > 0, 'la pista non ha edifici da mostrare');
  assert.ok(world.propBoxes.length > 0, 'i collider degli edifici mancano');
  const before = g.scene.children.length;
  const count = populateDaily(g, def, mulberry32(def.seed + 7));
  assert.equal(count.decor, world.platforms.reduce((sum, platform) => sum + (platform.props || []).length, 0));
  assert.ok(g.decor.length > 0, 'nessun modello costruito');
  assert.ok(g.scene.children.length > before, 'la scena non è cambiata');
  for (const object of g.decor) assert.ok(g.scene.children.includes(object), 'modello fuori dalla scena');
  // Ogni edificio solido ha un modello nella sua posizione: niente muri invisibili.
  for (const prop of solidProps) {
    const mesh = g.decor.find((object) => Math.abs(object.position.x - prop.x) < 1e-6
      && Math.abs(object.position.z - prop.z) < 1e-6 && Math.abs(object.position.y - prop.y) < 1e-6);
    assert.ok(mesh, `edificio ${prop.kind} senza modello a ${prop.x.toFixed(1)},${prop.z.toFixed(1)}`);
    assert.equal(mesh.visible, true, 'il modello c’è ma è nascosto');
  }
  assert.deepEqual(auditProps(world), [], 'i prop della corsa non rispettano le regole di piazzamento');
});

test('la corsa schiera nemici assortiti e nessun boss', () => {
  let total = 0;
  let withEnemies = 0;
  for (let day = 0; day < 40; day++) {
    const code = codeOf(day);
    const def = dailyDef(code, 0);
    const world = build(def);
    const g = fakeGame({ world });
    populateDaily(g, def, mulberry32(def.seed + 7));
    total += g.enemies.length;
    if (g.enemies.length) withEnemies += 1;
    for (const enemy of g.enemies) {
      assert.ok(def.enemyRoster.some((entry) => entry.kind === enemy.def.kind), 'nemico fuori mazzo');
      assert.equal(enemy.boss, false, 'nella corsa non ci sono boss');
      assert.equal(enemy.hp, 1);
      assert.ok(['both', 'slap', 'charge'].includes(enemy.def.weak));
      // Nessuno nasce sulla prima isola: si atterra, poi si combatte.
      assert.notEqual(enemy.platform, world.path[0]);
      assert.notEqual(enemy.platform, world.path[1]);
    }
    assert.equal(g.bosses.length, 0, 'la corsa non deve avere boss');
    assert.equal(g.gems.length, 0, 'la corsa non conta gemme');
    assert.equal(g.friends.length, 0);
    assert.equal(g.portal, undefined, 'la corsa non ha portale');
  }
  assert.ok(total > 0, 'nessun nemico in quaranta giorni');
  assert.ok(withEnemies >= 30, `solo ${withEnemies} giorni su 40 hanno nemici`);
  assert.ok(total / 40 < 8, `troppi nemici per corsa: ${(total / 40).toFixed(1)}`);
});

test('un nemico abbattuto nella corsa non lascia gemme', () => {
  const def = dailyDef('20261223', 0);
  const world = build(def);
  const g = fakeGame({ world, noGemDrops: true });
  const enemy = new Enemy(g, { ...def.enemyRoster[0] }, new THREE.Vector3(0, 0, 0));
  enemy.die(g);
  assert.equal(g.gems.length, 0, 'le gemme non si contano nella corsa');
  const story = fakeGame({ world });
  const other = new Enemy(story, { ...LEVELS[0].enemy }, new THREE.Vector3(0, 0, 0));
  other.die(story);
  assert.ok(story.gems.length > 0, 'nella storia il nemico deve lasciare le sue gemme');
});

/* ---------- innesto nel gioco ---------- */

test('main.js popola la corsa, punta il vento contro e accende lo shader', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes('populateDaily(g, def, mulberry32(def.seed + 7))'), 'la corsa non costruisce i prop');
  assert.ok(main.includes('function dailyPlayerRules(def, world)'), 'manca la direzione del vento');
  assert.ok(main.includes('rules.windDir = Math.atan2(start.x - arena.x, start.z - arena.z)'), 'il vento non soffia contro la pista');
  assert.ok(main.includes('g.noGemDrops = true'), 'la corsa non spegne le gemme');
  assert.ok(main.includes('g.dailyHazards = def.hazards'), 'la corsa non conserva gli ostacoli');
  assert.ok(main.includes('const dailyPsyche = g.mode === \'daily\''), 'lo shader non tiene conto della corsa');
  assert.ok(main.includes('const psycheTarget = Math.max(closing ? 1 : 0, dailyPsyche)'));
  assert.ok(main.includes("for (const key of ['enemies', 'springs', 'thrown', 'shots'])"), 'la corsa non muove nemici e colpi');
  assert.ok(main.includes('Ostacoli di oggi:'), 'la corsa non annuncia gli ostacoli');
  assert.ok(main.includes('wind: events.wind, windEnabled: Boolean(player.rules?.wind)'), 'manca il vento nell’HUD');
  // I nemici della corsa si abbattono con le armi di sempre.
  const daily = main.slice(main.indexOf('function stepDaily(dt)'), main.indexOf('function stepDaily(dt)') + 2600);
  assert.ok(daily.includes('if (events.slap) api.weaponStrike()'), 'nella corsa il basso non colpisce');
  assert.ok(daily.includes('fartAttack(g, player)'), 'nella corsa il TURBO non colpisce');
  assert.ok(main.includes("g.player.weapon = BASS_WEAPON;"), 'la corsa non dà un’arma al gatto');
  const pkg = JSON.parse(read('./package.json'));
  assert.ok(pkg.scripts.test.includes('test-daily-hazards.mjs'), 'il file non è nella catena npm test');
  const entities = read('./src/entities.js');
  assert.ok(entities.includes('export function populateDaily'), 'manca populateDaily');
  assert.ok(entities.includes('g.noGemDrops === true'), 'i nemici della corsa lasciano gemme');
  const world = read('./src/world.js');
  assert.ok(world.includes('setupHazards()'), 'il mondo non costruisce gli ostacoli');
  assert.ok(world.includes('updateFireWalls(dt, g)'), 'il mondo non aggiorna le fiamme');
  assert.ok(world.includes('iceAt(x, z, y = 0)'), 'manca la lettura del ghiaccio');
});

test('le tappe della storia non hanno preso gli ostacoli del giorno', () => {
  for (const def of LEVELS) {
    const world = build(def);
    assert.equal(world.fireWalls, null, `${def.id}: fiamme accese in una tappa della storia`);
    assert.equal(world.platforms.some((platform) => platform.ice === true), false, `${def.id}: ghiaccio in una tappa`);
    assert.equal(world.iceAt(world.start.x, world.start.z, 0.05), false);
  }
});

console.log(`\n${passed} test sugli ostacoli della corsa del giorno superati.`);
