import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import { bodyRadius, crowdMove, pairPush, CROWD_GAP, CROWD_HEIGHT, CROWD_STEP, PLAYER_RADIUS } from './src/colliders.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('il raggio del corpo viene dalla scala del modello', () => {
  assert.equal(bodyRadius({ mesh: { scale: { x: 1 } } }), 0.42);
  assert.ok(Math.abs(bodyRadius({ mesh: { scale: { x: 2 } } }) - 0.84) < 1e-9, 'un boss grande due volte occupa il doppio');
  // Senza modello o con una scala rotta non si inventa un raggio enorme.
  assert.equal(bodyRadius({}), 0.42);
  assert.equal(bodyRadius({ mesh: { scale: { x: 0 } } }), 0.42 * 0.3);
  assert.ok(PLAYER_RADIUS > 0 && PLAYER_RADIUS < 1);
});

test('due cerchi sovrapposti si separano, il corpo fermo non si sposta', () => {
  const a = { x: 0, z: 0, r: 0.4, weight: 1 };
  const b = { x: 0.1, z: 0, r: 0.4, weight: 1 };
  const push = pairPush(a, b);
  assert.ok(push.depth > 0, 'c’è sovrapposizione');
  assert.ok(push.ax < 0 && push.bx > 0, 'si allontanano lungo la congiungente');
  // Sovrapposti al millimetro: serve comunque un verso per separarli.
  const stacked = pairPush({ x: 1, z: 1, r: 0.4 }, { x: 1, z: 1, r: 0.4 });
  assert.ok(Math.abs(stacked.ax) + Math.abs(stacked.bx) > 0, 'niente coppie incastrate');
  // Il giocatore pesa zero: prende tutto l'altro.
  const player = { x: 0, z: 0, r: PLAYER_RADIUS, weight: 0 };
  const enemy = { x: 0.2, z: 0, r: 0.42, weight: 1 };
  const withPlayer = pairPush(player, enemy);
  assert.ok(withPlayer.ax === 0 && withPlayer.az === 0, 'il giocatore resta dov’è');
  assert.ok(withPlayer.bx > 0, 'il nemico si sposta');
  // Piani diversi non si toccano.
  assert.equal(pairPush({ x: 0, z: 0, y: 0, r: 0.4 }, { x: 0, z: 0, y: CROWD_HEIGHT + 1, r: 0.4 }).depth, 0);
});

test('il gruppo si apre: nessun nemico resta sopra un altro', () => {
  const nodes = [
    { x: 0, z: 0, r: 0.42, weight: 1 },
    { x: 0.05, z: 0, r: 0.42, weight: 1 },
    { x: 0, z: 0.05, r: 0.42, weight: 1 },
    { x: 0, z: 0, r: PLAYER_RADIUS, weight: 0 },
  ];
  const moved = crowdMove(nodes, { passes: 6, step: 5 });
  assert.equal(moved.length, 4);
  const min = (0.42 + 0.42) * CROWD_GAP;
  for (let i = 0; i < 3; i++) {
    for (let j = i + 1; j < 3; j++) {
      assert.ok(gap(moved[i], moved[j]) >= min - 1e-6, `coppia ${i}-${j} ancora sovrapposta`);
    }
  }
  for (let i = 0; i < 3; i++) {
    assert.ok(gap(moved[i], moved[3]) >= (0.42 + PLAYER_RADIUS) * CROWD_GAP - 1e-6, 'nessun nemico dentro il giocatore');
  }
});

test('nessuno viene teletrasportato: lo spostamento è limitato', () => {
  const moved = crowdMove([
    { x: 0, z: 0, r: 0.42, weight: 1 },
    { x: 0.01, z: 0, r: 0.42, weight: 1 },
  ]);
  assert.ok(Math.abs(moved[0].x) <= CROWD_STEP + 1e-9);
  assert.ok(Math.abs(moved[1].x - 0.01) <= CROWD_STEP + 1e-9);
  // Chi è già distante non si muove di un millimetro.
  const far = crowdMove([{ x: 0, z: 0, r: 0.42 }, { x: 40, z: 0, r: 0.42 }]);
  assert.deepEqual(far, [{ x: 0, z: 0 }, { x: 40, z: 0 }]);
});

test('main separa i corpi davvero, in zona e nelle ondate', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'crowdMove', './colliders.js') && importsFrom(main, 'PLAYER_RADIUS', './colliders.js'), 'main deve usare i colliders');
  assert.ok(main.includes('function settleCrowd()'), 'manca la separazione dei corpi');
  const calls = main.match(/settleCrowd\(\);/g) || [];
  assert.equal(calls.length, 3, 'un giro in campagna, uno nelle ondate e uno nella gabbia');
  // I boss stanno in due liste: senza deduplica occuperebbero lo stesso punto due volte.
  assert.ok(main.includes('new Set([...g.enemies, ...g.bosses'), 'boss contati una volta sola');
  assert.ok(main.includes('r: PLAYER_RADIUS, weight: 0'), 'il giocatore non viene spostato dalla folla');
  // La spinta non deve portare nessuno dentro un muro o nel vuoto.
  assert.ok(main.includes('g.world?.blockedAt?.(spot.x, spot.z, entity.pos.y) === true'), 'la spinta rispetta i muri');
  assert.ok(main.includes('if (!(ground > -Infinity)) continue;'), 'la spinta non butta nessuno nel vuoto');
});

test('il danno da contatto resta possibile anche con i corpi separati', () => {
  const entities = read('./src/entities.js');
  assert.ok(entities.includes('d > 0.95 * this.mesh.scale.x'), 'soglia di contatto invariata');
  // Separazione sotto la soglia di danno: un nemico addosso continua a fare male.
  const separation = (0.42 + PLAYER_RADIUS) * CROWD_GAP;
  assert.ok(separation < 0.95, 'la separazione deve stare dentro il raggio di contatto');
});

console.log(`\n${passed} test sui colliders dei personaggi superati.`);
