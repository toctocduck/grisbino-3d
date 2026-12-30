import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import * as THREE from 'three';
import { Player } from './src/player.js';
import { buildFriend, buildFriendAvatar } from './src/models.js';
import { findFriend } from './src/levels.js';
import { pickReserve, deathOutcome, AVATAR_HEARTS, GRISBINO_LIVES, nextLevelLives, healthFor } from './src/avatar.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));
const makeWorld = () => ({ start: new THREE.Vector3(0, 0, 0), boxes: [], killY: -20 });
const idleInput = () => ({
  movement: () => ({ x: 0, y: 0 }),
  hit: () => false,
  down: () => false,
});

test('la riserva è l’ultimo amico liberato non ancora sceso in campo', () => {
  assert.equal(pickReserve([], []), null);
  assert.equal(pickReserve(['Joe'], []).name, 'Joe');
  assert.equal(pickReserve(['Joe', 'Alex'], []).name, 'Alex');
  assert.equal(pickReserve(['Joe', 'Alex'], ['Alex']).name, 'Joe');
  assert.equal(pickReserve(['Joe', 'Alex'], ['Alex', 'Joe']), null);
  assert.equal(pickReserve(['Joe', 'Alex'], []).title, 'Alex, genio informatico');
});

test('nomi sconosciuti o elenchi non validi non inventano una riserva', () => {
  assert.equal(pickReserve(['Fantasma'], []), null);
  assert.equal(pickReserve(['Fantasma', 'Joe'], []).name, 'Joe');
  assert.equal(pickReserve(null, null), null);
  assert.equal(pickReserve(undefined), null);
  assert.equal(pickReserve(['Joe'], ['Joe']), null);
});

test('chi è in gabbia in questa tappa non può essere la riserva di se stesso', () => {
  assert.equal(pickReserve(['Joe', 'Alex'], [], ['Alex']).name, 'Joe');
  assert.equal(pickReserve(['Joe', 'Alex'], [], ['Alex', 'Joe']), null);
  assert.equal(pickReserve(['Joe'], [], ['Joe']), null);
  assert.equal(pickReserve(['Joe'], [], null).name, 'Joe');
  const locked = deathOutcome(['Joe'], [], ['Joe']);
  assert.equal(locked.reserve, null, 'l’unico liberato è ancora in gabbia');
  assert.equal(locked.hearts, 0);
  // il prigioniero liberato torna selezionabile appena esce dalla lista dei nomi in gabbia
  assert.equal(pickReserve(['Joe'], [], []).name, 'Joe');
});

test('la morte per danno sceglie la riserva con tre cuori, altrimenti chiude la partita', () => {
  const withReserve = deathOutcome(['Joe'], []);
  assert.equal(withReserve.reserve.name, 'Joe');
  assert.equal(withReserve.hearts, AVATAR_HEARTS);
  assert.equal(withReserve.hearts, 3);
  // Senza riserve non c’è ritorno del gatto: il comando non passa a nessuno.
  const alone = deathOutcome([], []);
  assert.equal(alone.reserve, null);
  assert.equal(alone.hearts, 0);
  assert.equal(deathOutcome([], [], ['Joe']).hearts, 0);
  assert.equal(GRISBINO_LIVES, 7, 'Grisbino è un gatto');
});

test('quando tutti gli amici sono scesi in campo non resta nessuno', () => {
  const outcome = deathOutcome(['Joe', 'Alex'], ['Joe', 'Alex']);
  assert.equal(outcome.reserve, null);
  assert.equal(outcome.hearts, 0);
  assert.equal(outcome.grisbino, undefined, 'il vecchio ritorno del gatto non esiste più');
});

test('findFriend ritrova i personaggi liberabili per nome', () => {
  assert.equal(findFriend('Joe').color, 0xffd83a);
  assert.equal(findFriend('Frate Ivan').name, 'Frate Ivan');
  assert.equal(findFriend('Nessuno'), null);
});

test('buildFriendAvatar espone il rig minimo usato dall’animazione', () => {
  const mesh = buildFriendAvatar('Joe', 0xffd83a);
  assert.ok(mesh.userData.body);
  assert.equal(mesh.userData.friend, 'Joe');
  assert.ok(Array.isArray(mesh.userData.legs));
  assert.equal(mesh.userData.legs.length, 0);
  assert.ok(mesh.userData.tail && mesh.userData.tail.rotation);
  assert.equal(mesh.children.length, 1);
});

const colorOf = (mesh) => {
  // Con la texture dipinta il colore del materiale è bianco: quello vero è
  // quello salvato accanto al disegno.
  const painted = mesh.material?.userData?.paint?.color;
  if (painted !== undefined) return painted;
  const color = mesh.material?.color;
  if (!color) return -1;
  return Number(typeof color.getHex === 'function' ? color.getHex() : color.value);
};
const meshesOf = (root) => { const list = []; root.traverse((o) => { if (o.isMesh) list.push(o); }); return list; };
// three vero espone geometry.parameters, il finto three dei test geometry.args:
// la stessa asserzione deve valere in CI e in locale.
const geometryOf = (mesh) => {
  const geometry = mesh.geometry || {};
  const type = geometry.type || geometry.constructor?.name || '';
  const parameters = geometry.parameters || {};
  const args = geometry.args || [];
  return {
    type,
    radius: parameters.radius ?? args[0],
    width: parameters.width ?? args[0],
    tube: parameters.tube ?? args[1],
    height: parameters.height ?? (type.includes('Box') ? args[1] : args[2]),
    depth: parameters.depth ?? args[2],
  };
};

test('Alex è biondo col ciuffo, la barba e gli occhiali da vista', () => {
  const body = buildFriend('Alex', 0x2a2f3a);
  const meshes = meshesOf(body);
  const blond = meshes.filter((mesh) => colorOf(mesh) === 0xf0c85a);
  assert.ok(blond.length >= 4, `capelli e ciuffo devono essere biondi: ${blond.length}`);
  const beard = meshes.filter((mesh) => [0xcfa042, 0xbf9038].includes(colorOf(mesh)));
  assert.ok(beard.length >= 3, 'barba, mento e baffi devono esserci');
  const rims = meshes.filter((mesh) => geometryOf(mesh).type.includes('Torus'));
  assert.equal(rims.length, 2, 'due lenti tonde');
  assert.ok(rims.every((mesh) => mesh.position.y > 1.1 && mesh.position.z > 0.25), 'le lenti stanno sul viso');
  const temples = meshes.filter((mesh) => colorOf(mesh) === 0x2a2a2a && geometryOf(mesh).type.includes('Box'));
  assert.ok(temples.length >= 3, 'ponte e stanghette degli occhiali');
});

test('la chitarra di Alex è un pezzo solo: corpo, manico e paletta si toccano', () => {
  const body = buildFriend('Alex', 0x2a2f3a);
  const guitar = body.children.find((child) => child.name === 'chitarra');
  assert.ok(guitar, 'la chitarra deve essere un gruppo unico');
  const pieces = meshesOf(guitar);
  assert.ok(pieces.length >= 9, `chitarra troppo povera: ${pieces.length}`);
  const vertical = (mesh) => {
    const info = geometryOf(mesh);
    const half = info.type.includes('Sphere') ? (info.radius || 0) * (mesh.scale?.y ?? 1) : (info.height || 0) / 2;
    return { bottom: mesh.position.y - half, top: mesh.position.y + half, x: mesh.position.x };
  };
  const bodies = guitar.children.filter((child) => child.name === 'corpo').map(vertical);
  const necks = guitar.children.filter((child) => child.name === 'manico').map(vertical);
  const head = guitar.children.filter((child) => child.name === 'paletta').map(vertical);
  assert.equal(bodies.length, 2, 'due lobi del corpo');
  assert.ok(necks.length >= 1 && head.length === 1);
  const bodyTop = Math.max(...bodies.map((part) => part.top));
  const neckBottom = Math.min(...necks.map((part) => part.bottom));
  const neckTop = Math.max(...necks.map((part) => part.top));
  assert.ok(neckBottom <= bodyTop + 0.01, `manico staccato dal corpo: ${neckBottom.toFixed(3)} > ${bodyTop.toFixed(3)}`);
  assert.ok(head[0].bottom <= neckTop + 0.01, 'paletta staccata dal manico');
  for (const part of [...bodies, ...necks, ...head]) assert.ok(Math.abs(part.x) < 0.02, 'corpo e manico sullo stesso asse');
  const low = Math.min(...pieces.map(vertical).map((part) => part.bottom));
  const high = Math.max(...pieces.map(vertical).map((part) => part.top));
  assert.ok(high - low > 1.1, `chitarra troppo corta: ${(high - low).toFixed(2)}`);
});

test('corde e tasti stanno dipinti sulla tavola, non appoggiati davanti', () => {
  const body = buildFriend('Alex', 0x2a2f3a);
  const guitar = body.children.find((child) => child.name === 'chitarra');
  const pieces = meshesOf(guitar).map((mesh) => ({ mesh, info: geometryOf(mesh) }));
  // Le vecchie corde erano due scatole da 0,008 di larghezza e i tasti quattro
  // scatole da 0,012 di altezza: se ricompaiono, il dettaglio è tornato 3D.
  const thin = pieces.filter(({ info }) => info.type.includes('Box') && (info.width || 1) <= 0.01);
  assert.equal(thin.length, 0, `corde 3D rimaste: ${thin.length}`);
  const frets = pieces.filter(({ info }) => info.type.includes('Box') && (info.height || 1) <= 0.015 && (info.width || 0) >= 0.06);
  assert.equal(frets.length, 0, `tasti 3D rimasti: ${frets.length}`);
  const board = guitar.children.find((child) => child.name === 'manico' && (geometryOf(child).height || 0) > 0.7);
  assert.ok(board, 'la tavola deve arrivare dal ponte alla paletta');
  assert.equal(board.material.userData?.paint?.key, 'paint:guitar-board');
  assert.equal(colorOf(board), 0x2a1a12);
  // Ponte, pick-up e manopola restano pezzi veri: sporgono davanti alla tavola.
  const protruding = pieces
    .filter(({ mesh }) => !mesh.material.userData?.paint && mesh.position.z > 0.045)
    .map(({ mesh, info }) => ({ mesh, type: info.type }));
  assert.equal(protruding.length, 4, 'ponte, due pick-up e manopola');
  assert.equal(protruding.filter(({ type }) => type.includes('Box')).length, 3);
  assert.equal(protruding.filter(({ type }) => type.includes('Sphere')).length, 1);
});

test('i fori del flauto sono dipinti sulla canna, non sfere appoggiate', () => {
  const body = buildFriend('Joe', 0xffd83a);
  const flute = body.children.find((child) => child.name === 'flauto');
  assert.ok(flute, 'il flauto resta');
  assert.equal(colorOf(flute), 0xe8e0c8);
  assert.ok((geometryOf(flute).height || 0) >= 0.8, 'canna lunga');
  assert.equal(flute.material.userData?.paint?.key, 'paint:flute-holes-front');
  const holes = meshesOf(body).filter((mesh) => colorOf(mesh) === 0x6a5a45);
  assert.equal(holes.length, 0, `fori 3D rimasti: ${holes.length}`);
});

test('la chitarra di Povia ha buca e corde dipinte sulla cassa', () => {
  const body = buildFriend('Povia', 0xffd83a);
  const guitar = body.children.find((child) => child.name === 'chitarra');
  assert.ok(guitar, 'Povia suona una chitarra');
  assert.equal(guitar.material.userData?.paint?.key, 'paint:guitar-povia');
  assert.equal(colorOf(guitar), 0xd8a25a);
  const meshes = meshesOf(body);
  // La buca era una sfera scura appoggiata davanti alla cassa, le corde una
  // barretta chiara: due pezzi che di profilo si staccavano.
  assert.equal(meshes.filter((mesh) => colorOf(mesh) === 0x2a1a0a).length, 0, 'buca 3D rimasta');
  assert.equal(meshes.filter((mesh) => colorOf(mesh) === 0xe8e0d0 && geometryOf(mesh).type.includes('Box')).length, 0, 'corde 3D rimaste');
  assert.ok(meshes.some((mesh) => geometryOf(mesh).type.includes('Cylinder')), 'il manico resta un pezzo vero');
});

test('Joe ha il becco da anatra, non da pulcino, e il cappello peruviano', () => {
  const body = buildFriend('Joe', 0xffd83a);
  const meshes = meshesOf(body);
  assert.equal(meshes.filter((mesh) => geometryOf(mesh).type.includes('Cone')).length, 0, 'niente becco a punta');
  const bill = body.children.filter((child) => child.name === 'becco');
  assert.equal(bill.length, 2, 'due mandibole');
  for (const part of bill) {
    const info = geometryOf(part);
    assert.ok(info.type.includes('Sphere'), 'mandibola schiacciata, non un cono');
    const width = info.radius * part.scale.x * 2;
    const height = info.radius * part.scale.y * 2;
    assert.ok(width / height >= 3, `mandibola troppo a punta: ${width.toFixed(2)} x ${height.toFixed(2)}`);
    assert.ok(part.position.z > 0.45, 'il becco deve sporgere davanti al corpo');
  }
  const hat = body.children.filter((child) => child.name === 'cappello');
  assert.equal(hat.length, 4, 'calotta, fascia e due righe');
  assert.ok(hat.some((part) => colorOf(part) === 0xc0392b && part.position.y >= 0.9), 'calotta rossa');
  assert.ok(hat.some((part) => colorOf(part) === 0xe8e0d0), 'fascia chiara');
  assert.ok(hat.some((part) => colorOf(part) === 0x2f7a4a), 'riga verde');
  const flaps = meshes.filter((mesh) => colorOf(mesh) === 0xc0392b && geometryOf(mesh).type.includes('Box'));
  assert.equal(flaps.length, 2, 'due paraorecchie');
  for (const flap of flaps) assert.ok(Math.abs(flap.position.x) > 0.3, 'paraorecchie ai lati');
  const pompom = body.children.find((child) => child.name === 'ponpon');
  assert.ok(pompom && pompom.position.y > 1.2, 'pon pon sopra la calotta');
  const flute = body.children.find((child) => child.name === 'flauto');
  assert.ok(flute && colorOf(flute) === 0xe8e0c8 && (geometryOf(flute).height || 0) >= 0.8, 'il flauto resta');
  assert.equal(flute.material.userData?.paint?.key, 'paint:flute-holes-front', 'il flauto porta i fori dipinti');
});

test('setAvatar sostituisce il corpo, conserva deltaplano e non azzera posizione né cuori', () => {
  const player = new Player(makeWorld(), { hpMax: 4 });
  player.p.set(3, 2, -4);
  const glider = player.glider;
  const oldMesh = player.mesh;
  assert.equal(player.avatar, null);
  assert.ok(oldMesh.children.includes(glider));
  const mesh = buildFriendAvatar('Alex', 0x2a2f3a);
  assert.equal(player.setAvatar(mesh, 'Alex'), true);
  assert.equal(player.mesh, mesh);
  assert.equal(player.avatar, 'Alex');
  assert.ok(mesh.children.includes(glider));
  assert.equal(mesh.userData.glider, glider);
  assert.equal(glider.visible, false);
  assert.equal(oldMesh.children.includes(glider), false);
  assert.deepEqual([player.p.x, player.p.y, player.p.z], [3, 2, -4]);
  assert.equal(player.hpMax, 4);
  assert.equal(player.setAvatar(null), false);
  assert.equal(player.mesh, mesh);
});

test('l’animazione gira su un avatar senza zampe e senza coda reale', () => {
  const player = new Player(makeWorld(), {});
  player.setAvatar(buildFriendAvatar('Ciriaco', 0x9ad48a), 'Ciriaco');
  player.grounded = true;
  player.v.set(2, 0, 0);
  for (let i = 0; i < 5; i++) player.update(1 / 60, idleInput(), 0);
  assert.equal(player.mesh.userData.body.position.y >= 0, true);
  player.gliding = true; player.grounded = false; player.v.set(0, -1, 0);
  player.update(1 / 60, idleInput(), 0);
  assert.ok(Number.isFinite(player.mesh.rotation.y));
});

test('la morte per danno passa dal cambio avatar, la caduta no', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'deathOutcome', './avatar.js'), 'main deve leggere le regole degli avatar');
  assert.ok(importsFrom(main, 'buildFriendAvatar', './models.js'), 'gli amici entrano in campo dal loro modello');
  assert.ok(main.includes('if (player.hp <= 0) handleDeath();'));
  // La caduta costa una vita ma non cambia avatar: se le vite sono finite si
  // passa al compagno, come per un colpo subito.
  const fallStart = main.indexOf('if (events.fell) {');
  const fallEnd = main.indexOf('\n', main.indexOf('if (player.hp <= 0) handleDeath();', fallStart));
  const fallBlock = main.slice(fallStart, fallEnd);
  assert.ok(fallBlock.length > 40, 'blocco della caduta non trovato');
  assert.ok(fallBlock.includes('player.loseLife(); audio.sfx(\'hurt\');'), 'la caduta deve costare una vita, non un punto salute');
  assert.ok(fallBlock.includes('if (player.hp <= 0) handleDeath(); else player.respawn();'), 'la caduta non cambia avatar finché restano vite');
  assert.ok(!fallBlock.includes('swapToReserve') && !fallBlock.includes('deathOutcome'), 'la caduta non deve cambiare avatar da sola');
  assert.ok(main.includes('function cagedFriends()'));
  // Gli "spesi" sono caduti e avatar in campo messi insieme: chi ha appena
  // ceduto è in `fallenAvatars` e non sempre in `usedAvatars`.
  assert.ok(main.includes('const spent = entryUsedAvatars([...g.usedAvatars, ...g.fallenAvatars]);'));
  assert.ok(main.includes('const outcome = deathOutcome(availableFriends(), spent, cagedFriends());'));
  assert.ok(!main.includes('backToGrisbino'), 'il gatto non torna in campo');
  assert.ok(main.includes('swapToReserve(outcome.reserve, outcome.hearts, fallenNow || \'Grisbino\');'));
  assert.ok(main.includes('player.applySpecies(reserve.name, hearts);'), 'la vita nuova riparte con le vite della specie e la barra piena');
  assert.ok(main.includes('player.respawn(); player.invuln = 2.2;'));
  assert.ok(main.includes('g.zoneAvatar = reserve.name;'), 'l’amico in campo resta quello della tappa dopo');
  assert.equal(main.includes('zoneHp'), false, 'via il vecchio contatore delle vite per tappa');
  // Le vite avanzano di una per tappa: chi chiude con tre comincia la tappa dopo con quattro.
  assert.ok(main.includes('g.zoneLives = g.player ? { name: g.zoneAvatar'), 'la tappa chiusa registra le vite rimaste');
  assert.ok(main.includes("nextLevelLives(carriedFor(null), 'Grisbino', { fresh: zone.reset })"), 'la tappa dopo parte da quelle rimaste più una');
  assert.ok(main.includes('g.usedAvatars = entryUsedAvatars(g.fallenAvatars, g.player?.avatar);'),
    'l’avatar in campo deve entrare fra gli spesi');
  assert.ok(main.includes('const inField = g.player.avatar;'));
  assert.ok(!main.includes('grisbinoDown'), 'non deve restare stato morto del gatto');
});

test('le vite passano alla tappa dopo con una in più, mai oltre il massimo', () => {
  assert.equal(nextLevelLives(3, 'Grisbino'), 4, 'chi chiude con tre comincia con quattro');
  assert.equal(nextLevelLives(6, 'Grisbino'), 7);
  assert.equal(nextLevelLives(7, 'Grisbino'), 7, 'il tetto resta sette');
  assert.equal(nextLevelLives(3, 'Grisbino', { fresh: true }), 7, 'in zona si riparte pieni');
  assert.equal(nextLevelLives(null, 'Grisbino'), 7, 'senza dati si entra pieni');
  assert.equal(nextLevelLives(0, 'Grisbino'), 7, 'a zero vite non si gioca: si riparte pieni');
  assert.equal(nextLevelLives(1, 'Luca'), 2);
  assert.equal(nextLevelLives(3, 'Luca'), 3);
  assert.equal(nextLevelLives(0, 'ChatGippitì'), 1);
});

test('le barre delle specie: Grisbino tre, gli altri gatti due, gli amici tre', () => {
  assert.equal(healthFor('Grisbino'), 3);
  assert.equal(healthFor(null), 3, 'senza nome vale Grisbino');
  assert.equal(healthFor('Brisé'), 2);
  assert.equal(healthFor('Paolone'), 2);
  assert.equal(healthFor('Luca'), 3);
  assert.equal(healthFor('ChatGippitì'), 3, 'la carica del robot ha i punti di una barra');
});

console.log(`\n${passed} test avatar di riserva superati.`);
