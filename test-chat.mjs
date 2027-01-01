// ChatGippitì non è una cassa bianca: il modello deve avere visiera, antenna,
// getto di spinta e tre tasti, deve distinguersi dagli altri amici e deve usare
// un verso diverso dal camioncino di Matteo. Questi test girano in Node: three
// costruisce la geometria senza WebGL, quindi la sagoma si può misurare.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { buildFriend, buildFriendAvatar } from './src/models.js';
import { CHARACTERS } from './src/levels.js';
import { weaponFor } from './src/weapons.js';
import { voiceFor, SPECIES } from './src/voices.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));
const chat = CHARACTERS.chat;

// Gli ingombri si ricavano dai parametri delle geometrie e dalla posizione dei
// pezzi, che è quanto basta per misurare una sagoma fatta di scatole, cilindri e
// sfere: `Box3` c'è, ma su un modello procedurale i parametri dicono anche di
// che pezzo si tratta.
function halfSizes(mesh) {
  const geometry = mesh.geometry;
  const kind = geometry.constructor.name;
  const params = geometry.parameters || {};
  const args = geometry.args || [];
  if (kind === 'SphereGeometry') return { x: params.radius, y: params.radius, z: params.radius };
  if (kind === 'ConeGeometry' || kind === 'CylinderGeometry') {
    const radius = Math.max(params.radius || 0, params.radiusTop || 0, params.radiusBottom || 0);
    return { x: radius, y: params.height / 2, z: radius };
  }
  if (kind === 'BoxGeometry') {
    const width = params.width ?? args[0];
    const height = params.height ?? args[1];
    const depth = params.depth ?? args[2];
    return { x: (width || 0) / 2, y: (height || 0) / 2, z: (depth || 0) / 2 };
  }
  return { x: 0, y: 0, z: 0 };
}

function measure(model) {
  let meshes = 0;
  const colors = new Set();
  const names = new Set();
  const bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  model.traverse((object) => {
    if (!object.isMesh) return;
    meshes++;
    if (object.name) names.add(object.name);
    if (object.material?.color) colors.add(object.material.color.getHex());
    const half = halfSizes(object);
    const p = object.position;
    const s = object.scale;
    const hx = Math.abs(half.x * s.x), hy = Math.abs(half.y * s.y);
    bounds.minX = Math.min(bounds.minX, p.x - hx); bounds.maxX = Math.max(bounds.maxX, p.x + hx);
    bounds.minY = Math.min(bounds.minY, p.y - hy); bounds.maxY = Math.max(bounds.maxY, p.y + hy);
  });
  return {
    meshes, colors, names,
    height: bounds.maxY - bounds.minY,
    top: bounds.maxY,
    bottom: bounds.minY,
    width: bounds.maxX - bounds.minX,
  };
}

const model = buildFriend(chat.name, chat.color);
const shape = measure(model);

test('ChatGippitì è un personaggio vero, non una scatola', () => {
  assert.ok(shape.meshes >= 18, `solo ${shape.meshes} pezzi`);
  assert.ok(shape.height >= 1.4 && shape.height <= 1.9, `altezza ${shape.height.toFixed(2)}`);
  assert.ok(shape.width >= 0.6 && shape.width <= 1.1, `larghezza ${shape.width.toFixed(2)}`);
});

test('visiera ciano, antenna rossa e getto di spinta ci sono davvero', () => {
  assert.ok(shape.names.has('antenna'), 'manca la luce dell’antenna');
  assert.ok(shape.names.has('getto'), 'manca il getto di spinta');
  assert.ok(shape.colors.has(0x44ffd6), 'manca il ciano della visiera');
  assert.ok(shape.colors.has(0xff4040), 'manca il rosso dell’antenna');
  assert.ok(shape.colors.has(0x141018), 'manca il vetro scuro della visiera');
  assert.ok(shape.colors.has(0xf2f2f2), 'manca il bianco dello scafo');
});

test('fluttua: la base non tocca terra, il getto arriva sotto il piatto', () => {
  assert.ok(shape.bottom > 0.02, `il modello parte da ${shape.bottom.toFixed(2)}: sembra appoggiato`);
  assert.ok(shape.bottom < 0.2, `il getto resta troppo in alto: ${shape.bottom.toFixed(2)}`);
  let jet = null;
  model.traverse((object) => { if (object.name === 'getto') jet = object; });
  assert.ok(jet && jet.material.transparent, 'il getto deve essere traslucido');
  assert.ok(jet.rotation.x > 3, 'il cono del getto deve puntare in basso');
});

test('la sagoma non si confonde con nessun altro amico', () => {
  const mine = `${shape.meshes}:${shape.height.toFixed(2)}:${shape.width.toFixed(2)}`;
  for (const [key, friend] of Object.entries(CHARACTERS)) {
    if (key === 'chat') continue;
    const other = measure(buildFriend(friend.name, friend.color));
    const theirs = `${other.meshes}:${other.height.toFixed(2)}:${other.width.toFixed(2)}`;
    assert.notEqual(theirs, mine, `stessa sagoma di ${friend.name}`);
  }
});

test('nel ritratto del codex porta il suo glitch del prompt', () => {
  const weapon = weaponFor(chat.name);
  assert.equal(weapon.id, 'chat');
  const avatar = buildFriendAvatar(chat.name, chat.color, weapon);
  assert.ok(avatar.userData.weaponProp, 'manca l’arma nel ritratto');
  assert.equal(weapon.prop, 'cube');
  assert.ok(avatar.userData.weaponProp.children.length > 0, 'l’arma è vuota');
  assert.equal(avatar.userData.friend, chat.name);
  // Il ritratto ruota in una scena sua: usa lo stesso costruttore del gioco.
  const viewer = read('./src/panel-viewer.js');
  assert.match(viewer, /buildFriendAvatar\(character\.name, character\.color, weaponFor\(character\.name\)\)/);
});

test('il verso è un saluto da modem, diverso dal clacson di Matteo', () => {
  const voice = voiceFor(chat.name);
  const truck = voiceFor('Matteo');
  assert.equal(voice.kind, 'android');
  assert.equal(voice.text, SPECIES.android.text);
  assert.notEqual(voice.kind, truck.kind);
  assert.ok(Math.abs(voice.pitch - truck.pitch) > 200, `troppo vicini: ${voice.pitch} e ${truck.pitch}`);
  const audio = read('./src/audio.js');
  const block = audio.slice(audio.indexOf("case 'android'"), audio.indexOf("case 'truck'"));
  assert.equal((block.match(/tone\('/g) || []).length, 3, 'il verso android deve avere tre bip');
});

test('README e lore dicono la stessa cosa del modello', () => {
  const readme = read('./README.md');
  assert.match(readme, /ChatGippitì un androide bianco con visiera ciano/);
  assert.match(readme, /getto di spinta al posto delle gambe/);
  assert.match(readme, /tre bip quadri in discesa per ChatGippitì/);
  const lore = read('./LORE.md');
  assert.match(lore, /visiera ciano, antenna a luce rossa e getto di spinta/);
});

test('ChatGippitì è nei livelli giusti e non in altri', () => {
  const holders = Object.entries(CHARACTERS)
    .filter(([, friend]) => friend.name === 'ChatGippitì')
    .map(([key]) => key);
  assert.deepEqual(holders, ['chat']);
  assert.equal(chat.title, 'ChatGippitì, androide');
});

console.log(`\n${passed} test ChatGippitì superati.`);
