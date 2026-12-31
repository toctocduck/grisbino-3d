// Gioppino: la maschera di Zanica come premio della Gabbia dei Sette.
//
// Cose da tenere ferme, tutte verificabili senza browser:
// - non sta in nessuna gabbia delle tappe, non si sblocca con i codici e non
//   entra nella raccolta da solo: solo svuotando la fila dei sette boss;
// - ha la sua arma (la bastonata) e il suo colpo (le fette di polenta taragna),
//   con modello, nome e comportamento;
// - la scheda della raccolta è scritta, con titolo, mondo e provenienza;
// - il record dei sette boss basta a riparare un salvataggio vecchio, che il
//   premio non ce l'ha perché è stato scritto prima che esistesse;
// - il pannello di fine partita lo dice solo a gabbia vuota.
import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';
import { buildFriend, buildFriendAvatar, buildWeaponProp } from './src/models.js';
import { CHARACTERS, LEVELS, findFriend } from './src/levels.js';
import { WEAPONS, weaponFor } from './src/weapons.js';
import { SHOTS, shotFor, SHOT_BEHAVIORS } from './src/projectiles.js';
import { FRIEND_NATURES, natureOf } from './src/affinity.js';
import { codexComplete, codexEntry } from './src/codex.js';
import {
  BOSS_RUSH_BOSSES, RUSH_FRIEND, bossRushWon, grantBossRushFriend, normalizeBossRushRecord, rushFriendEarned,
} from './src/boss-rush.js';
import { newGameProgress, normalizeProgress } from './src/progression.js';
import { teamCharacters, teamPool } from './src/team.js';
import { allFriendNames } from './src/cheats.js';
import { wavesScreen } from './src/ui/waves.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));

const colorOf = (mesh) => {
  const color = mesh.material?.color;
  if (!color) return -1;
  return Number(typeof color.getHex === 'function' ? color.getHex() : color.value);
};
const meshesOf = (root) => { const list = []; root.traverse((o) => { if (o.isMesh) list.push(o); }); return list; };
const geometryOf = (mesh) => {
  const geometry = mesh.geometry || {};
  const type = geometry.type || geometry.constructor?.name || '';
  const parameters = geometry.parameters || {};
  const args = geometry.args || [];
  return {
    type,
    radius: parameters.radius ?? args[0],
    width: parameters.width ?? args[0],
    height: parameters.height ?? (type.includes('Box') ? args[1] : args[2]),
    depth: parameters.depth ?? args[2],
  };
};
const isSphere = (mesh) => geometryOf(mesh).type.includes('Sphere');
const isCyl = (mesh) => geometryOf(mesh).type.includes('Cylinder');
const isBox = (mesh) => geometryOf(mesh).type.includes('Box');

const GOZZO = 0xd06a72;
const CLOTH = 0x2f7a4a;
const TRIM = 0xb23a3a;

/* ---------- la scheda ---------- */

test('la scheda è quella di una maschera bergamasca, non di un musicista', () => {
  const gioppino = CHARACTERS.gioppino;
  assert.ok(gioppino, 'manca la scheda di Gioppino');
  assert.equal(gioppino.name, 'Gioppino');
  assert.equal(gioppino.title, 'Gioppino, maschera di Zanica');
  assert.equal(gioppino.color, CLOTH, 'il colore è quello del panno verde');
  assert.ok(gioppino.line.includes('gozzi'), gioppino.line);
  assert.ok(gioppino.line.includes('bastone'), gioppino.line);
  assert.equal(findFriend('Gioppino'), gioppino, 'la raccolta non lo ritrova per nome');
});

test('non compare in nessuna gabbia delle tappe, e nessun codice lo regala', () => {
  const caged = new Set();
  for (const level of LEVELS) for (const friend of level.friends) caged.add(friend.name);
  assert.equal(caged.has('Gioppino'), false, 'Gioppino non deve stare in gabbia');
  assert.equal(allFriendNames().includes('Gioppino'), false, 'i codici non devono poterlo sbloccare');
  assert.equal(allFriendNames().length, Object.keys(CHARACTERS).length - 1);
});

test('ha una natura registrata come tutti gli altri', () => {
  assert.equal(natureOf('Gioppino'), 'guardia');
  assert.ok(FRIEND_NATURES.Gioppino);
});

/* ---------- arma e colpo ---------- */

test('il colpo da vicino è la bastonata, con il suo bastone in mano', () => {
  const weapon = WEAPONS.gioppino;
  assert.ok(weapon, 'manca l’arma di Gioppino');
  assert.equal(weapon.owner, 'Gioppino');
  assert.equal(weapon.name, 'Bastonata');
  assert.equal(weapon.verb, 'bastonata');
  assert.equal(weapon.prop, 'stick');
  assert.equal(weaponFor('Gioppino'), weapon);
  assert.ok(weapon.range <= 3, 'il bastone non arriva da lontano');
  assert.ok(weapon.halfAngle < 1, 'la bastonata è stretta, non un cerchio');
  assert.equal(weapon.full, false);
});

test('il colpo a distanza sono le fette di polenta taragna', () => {
  const shot = SHOTS.gioppino;
  assert.ok(shot, 'manca il colpo di Gioppino');
  assert.equal(shot.owner, 'Gioppino');
  assert.equal(shot.name, 'Fette di polenta taragna');
  assert.equal(shot.prop, 'polenta');
  assert.equal(shot.behavior, 'arc', 'una fetta lanciata a mano cade, non viaggia dritta');
  assert.ok(SHOT_BEHAVIORS.includes(shot.behavior));
  assert.equal(shotFor('Gioppino'), shot);
  assert.equal(shot.damage, 1);
});

test('i due modelli nuovi si costruiscono: bastone nodoso e fetta con la crosta', () => {
  const stick = buildWeaponProp('stick', CLOTH);
  const stickParts = meshesOf(stick);
  assert.ok(stickParts.length >= 3, 'il bastone è troppo povero');
  assert.ok(stickParts.some((mesh) => isCyl(mesh) && geometryOf(mesh).height >= 0.7), 'manca il fusto del bastone');
  assert.ok(stickParts.filter(isSphere).length >= 2, 'mancano i nodi e il manico');

  const polenta = buildWeaponProp('polenta', 0xe8c05a);
  const sliceParts = meshesOf(polenta);
  assert.ok(sliceParts.length >= 4, 'la fetta è troppo povera');
  assert.ok(sliceParts.some((mesh) => isBox(mesh) && colorOf(mesh) === 0x8a5a2a), 'manca la crosta scura');
  assert.ok(sliceParts.some((mesh) => isBox(mesh) && colorOf(mesh) === 0x5a4a2a), 'mancano i grani scuri');
  assert.ok(sliceParts.some((mesh) => isBox(mesh) && colorOf(mesh) === 0xf4e8c0), 'manca la vena di formaggio');
});

/* ---------- il modello ---------- */

test('il modello ha i tre gozzi, il panno verde orlato di rosso e il cappello rotondo', () => {
  const body = buildFriend('Gioppino', CLOTH);
  const parts = meshesOf(body);
  const gozzi = parts.filter((mesh) => isSphere(mesh) && colorOf(mesh) === GOZZO);
  assert.equal(gozzi.length, 3, 'i gozzi sono tre, non uno e non cinque');
  assert.ok(gozzi.every((mesh) => mesh.position.z > 0.1), 'i gozzi stanno davanti, sotto il mento');
  assert.ok(gozzi.every((mesh) => mesh.position.y > 0.9 && mesh.position.y < 1.15), 'i gozzi stanno sul collo');
  // I due laterali sono più alti del centrale: è la posizione della maschera.
  const ys = gozzi.map((mesh) => mesh.position.y).sort((a, b) => a - b);
  assert.ok(ys[1] - ys[0] < 0.02 + 0.1 && ys[2] - ys[0] > 0.04, 'i gozzi laterali stanno appena sopra quello centrale');

  const cloth = parts.filter((mesh) => colorOf(mesh) === CLOTH);
  assert.ok(cloth.some((mesh) => isCyl(mesh) && geometryOf(mesh).height >= 0.6), 'manca il giaccone di panno');
  const trim = parts.filter((mesh) => colorOf(mesh) === TRIM);
  assert.ok(trim.length >= 5, 'l’orlo rosso deve girare su fondo, colletto, polsini e davanti');
  assert.ok(trim.some((mesh) => isCyl(mesh) && mesh.position.y < 0.3), 'manca l’orlo del fondo');
  assert.ok(trim.some((mesh) => isCyl(mesh) && mesh.position.y > 0.85), 'manca il colletto');
  assert.ok(trim.some((mesh) => isBox(mesh) && Math.abs(mesh.position.x) > 0.2), 'manca la fettuccia che vola');

  const hat = parts.filter((mesh) => isCyl(mesh) && colorOf(mesh) === CLOTH && mesh.position.y > 1.4);
  assert.ok(hat.length >= 2, 'il cappello rotondo è tesa più cupola');
  const rim = parts.filter((mesh) => mesh.position.y > 1.3).sort((a, b) => a.position.y - b.position.y);
  assert.ok(rim.length >= 4, 'sopra la testa ci sono tesa, cupola, nastro e code');
});

test('l’avatar lo costruisce con il bastone in mano, senza doppioni', () => {
  const avatar = buildFriendAvatar('Gioppino', CLOTH, WEAPONS.gioppino);
  assert.equal(avatar.userData.friend, 'Gioppino');
  assert.ok(avatar.userData.weaponProp, 'manca il bastone in mano');
  assert.equal(avatar.userData.weapon, 'gioppino');
  assert.ok(meshesOf(avatar).length >= 12);
});

/* ---------- lo sblocco ---------- */

const rushWin = () => ({ phase: 'over', cleared: BOSS_RUSH_BOSSES.length, index: 0, score: 3000, mutators: [], seed: 1 });

test('prima della gabbia non c’è: perdere non lo regala', () => {
  const progress = newGameProgress();
  assert.equal(progress.friends.includes(RUSH_FRIEND), false);
  assert.equal(grantBossRushFriend(progress, { phase: 'over', cleared: 4 }), false);
  assert.equal(grantBossRushFriend(progress, null), false);
  assert.equal(progress.friends.includes(RUSH_FRIEND), false);
  assert.equal(bossRushWon({ phase: 'over', cleared: 6 }), false);
  assert.equal(rushFriendEarned({ cleared: 6 }), false);
});

test('svuotare la fila lo aggiunge una volta sola', () => {
  const progress = newGameProgress();
  assert.equal(grantBossRushFriend(progress, rushWin()), true);
  assert.ok(progress.friends.includes(RUSH_FRIEND));
  assert.equal(progress.friends.filter((name) => name === RUSH_FRIEND).length, 1);
  assert.equal(grantBossRushFriend(progress, rushWin()), false, 'la seconda vittoria non raddoppia');
  assert.equal(progress.friends.filter((name) => name === RUSH_FRIEND).length, 1);
});

test('il record dei sette boss ripara i salvataggi scritti prima del premio', () => {
  const old = normalizeProgress({ ...newGameProgress(), bossrush: { best: 4000, cleared: 7, runs: 3 } });
  assert.ok(old.friends.includes(RUSH_FRIEND), 'chi aveva svuotato la gabbia deve ritrovarselo');
  const empty = normalizeProgress({ ...newGameProgress(), bossrush: { best: 0, cleared: 6, runs: 1 } });
  assert.equal(empty.friends.includes(RUSH_FRIEND), false);
  assert.equal(rushFriendEarned(normalizeBossRushRecord({ cleared: 9 })), true, 'il record si ferma a sette');
});

test('sbloccato entra nella squadra, prima no', () => {
  const before = newGameProgress();
  assert.equal(teamPool(before).includes('Gioppino'), false);
  assert.equal(teamCharacters(before).some((card) => card.name === 'Gioppino'), false);

  const after = newGameProgress();
  grantBossRushFriend(after, rushWin());
  assert.equal(teamPool(after).includes('Gioppino'), true);
  const card = teamCharacters(after).find((entry) => entry.name === 'Gioppino');
  assert.ok(card, 'manca la scheda in squadra');
  assert.equal(card.color, CLOTH);
  assert.equal(card.hero, false);
});

/* ---------- la raccolta ---------- */

test('la scheda della raccolta è scritta e porta arma e colpo', () => {
  assert.equal(codexComplete(CHARACTERS), true, 'una scheda su trentuno è senza lore');
  const entry = codexEntry(CHARACTERS.gioppino, 'gioppino');
  assert.equal(entry.name, 'Gioppino');
  assert.equal(entry.world, 'La Gabbia dei Sette');
  assert.equal(entry.instrument, 'bastone di nocciolo');
  assert.equal(entry.weapon, 'Bastonata');
  assert.equal(entry.shot, 'Fette di polenta taragna');
  for (const word of ['Zanica', 'gozzi', 'Margì', 'Bortolì', 'polenta']) {
    assert.ok(entry.lore.includes(word), `la scheda non nomina ${word}`);
  }
});

/* ---------- il pannello di fine partita ---------- */

/** Documento minimo: solo gli id che il pannello cerca, con i figli in ordine. */
function fakeDocument(ids) {
  const nodes = new Map();
  const make = (tag) => {
    const node = {
      tag, className: '', textContent: '', children: [],
      replaceChildren(...list) { node.children = list; },
      appendChild(child) { node.children.push(child); return child; },
      setAttribute() {},
    };
    return node;
  };
  for (const id of ids) nodes.set(id, make('div'));
  return {
    nodes,
    createElement: make,
    getElementById: (id) => nodes.get(id) || null,
    createTextNode: (text) => ({ tag: '#text', textContent: String(text) }),
  };
}

const paragraphs = (node) => (node?.children || []).map((child) => String(child.textContent || ''));

test('il pannello nomina il premio solo a gabbia vuota, e mai prima', () => {
  const doc = fakeDocument(['bossrushover-title', 'bossrushover-body', 'btn-bossrushover-menu']);
  const previous = globalThis.document;
  globalThis.document = doc;
  try {
    wavesScreen.renderBossRushOver({ won: false, cleared: 4, reached: 5, score: 900, best: 900, mutators: [] }, () => {});
    const lost = paragraphs(doc.nodes.get('bossrushover-body')).join(' ');
    assert.equal(lost.includes('Gioppino'), false, 'chi perde non deve leggere il premio');

    wavesScreen.renderBossRushOver({ won: true, cleared: 7, reached: 7, score: 3000, best: 3000, mutators: [], friend: RUSH_FRIEND, friendNew: true }, () => {});
    const won = paragraphs(doc.nodes.get('bossrushover-body')).join(' ');
    assert.ok(won.includes('Gioppino entra nella banda'), won);
    assert.ok(won.includes('polenta taragna'), 'il pannello deve dire anche il colpo');

    wavesScreen.renderBossRushOver({ won: true, cleared: 7, reached: 7, score: 3000, best: 3000, mutators: [], friend: RUSH_FRIEND, friendNew: false }, () => {});
    const again = paragraphs(doc.nodes.get('bossrushover-body')).join(' ');
    assert.ok(again.includes('era già nella banda'), again);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test('la pagina non anticipa il premio: la riga la scrive solo il gioco', () => {
  const html = read('./index.html');
  assert.equal(html.includes('Gioppino'), false, 'il premio non deve stare nell HTML');
  const waves = read('./src/ui/waves.js');
  assert.ok(waves.includes('bossrushover-friend'));
  const main = read('./src/main/bossrush.js');
  assert.ok(main.includes('grantBossRushFriend'), 'la fine della gabbia non assegna il premio');
  assert.ok(main.includes('friendNew: prize'));
});

console.log(`${passed} test su Gioppino superati.`);
