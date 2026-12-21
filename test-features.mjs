import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Player } from './src/player.js';
import { BonusDoor, Fx } from './src/entities.js';
import { buildFriend, buildPortal } from './src/models.js';
import { LEVELS } from './src/levels.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const colorHex = (material) => typeof material.color.getHex === 'function' ? material.color.getHex() : material.color.value;
const makeWorld = () => ({ start: new THREE.Vector3(0, 0, 0), boxes: [], killY: -20 });

test('Grisbino è grigio con pancia bianca e deltaplano inizialmente nascosto', () => {
  const player = new Player(makeWorld());
  const fur = player.mesh.userData.body.children[0].material;
  assert.equal(colorHex(fur), 0x8d939c);
  assert.equal(colorHex(player.mesh.userData.belly.material), 0xf4f0e8);
  assert.equal(player.glider.visible, false);
});

test('il deltaplano compare solo durante la planata attiva', () => {
  const player = new Player(makeWorld());
  player.gliding = true; player.grounded = false; player.charging = 0;
  player._animate(0.016, false);
  assert.equal(player.glider.visible, true);
  player.grounded = true;
  player._animate(0.016, false);
  assert.equal(player.glider.visible, false);
  player.grounded = false; player.charging = 0.2;
  player._animate(0.016, false);
  assert.equal(player.glider.visible, false);
  player.charging = 0; player.gliding = false;
  player._animate(0.016, false);
  assert.equal(player.glider.visible, false);
});

test('la puzzetta genera una scia dietro Grisbino e si dissipa', () => {
  const scene = new THREE.Scene(), fx = new Fx(scene, false);
  fx.fart(new THREE.Vector3(0, 0, 0), 0);
  assert.equal(fx.items.length, 7);
  assert.ok(fx.items.every((item) => item.fart && item.mesh.position.z < 0));
  const first = fx.items[0], oldZ = first.mesh.position.z;
  fx.update(0.1);
  assert.ok(first.mesh.position.z < oldZ);
  assert.ok(first.mesh.material.opacity < 0.72);
  fx.update(2);
  assert.equal(fx.items.length, 0);
  assert.equal(scene.children.length, 0);
});

test('TURBO è etichettato e collega il scatto a audio e nuvoletta', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const main = read('./src/main.js'), audio = read('./src/audio.js'), html = read('./index.html');
  assert.ok(main.includes("if (events.charge) { audio.sfx('fart'); fx.fart(player.p, player.facing); }"));
  assert.ok(audio.includes("case 'fart':"));
  assert.ok(html.includes('>TURBO</button>'));
  assert.ok(!html.includes('>SCATTA</button>'));
  assert.ok(!html.includes('>CARICA</button>'));
});

test('l’illustrazione del menu è locale, integra e non pixelata', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const css = read('./src/style.css');
  const svg = read('./src/assets/grisbino-sfondo-menu.svg');
  const menuCss = css.match(/#menu\.overlay\s*\{([^}]*)\}/)?.[1] || '';
  const encoded = svg.match(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/)?.[1] || '';
  const jpeg = Buffer.from(encoded, 'base64');
  assert.ok(jpeg.length > 100000);
  assert.equal(jpeg[0], 0xff);
  assert.equal(jpeg[1], 0xd8);
  assert.ok(menuCss.includes("url('./assets/grisbino-sfondo-menu.svg')"));
  assert.ok(menuCss.includes('image-rendering: auto'));
  assert.ok(!menuCss.includes('http'));
  assert.ok(css.includes('#menu .panel { background: rgba(255, 248, 220, .90); }'));
});

test('il menu rimanda al progetto GitHub con un link sicuro e accessibile', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const html = read('./index.html'), css = read('./src/style.css');
  const link = html.match(/<a href="https:\/\/github\.com\/toctocduck\/grisbino-3d"([^>]*)>([^<]+)<\/a>/);
  assert.ok(link);
  assert.ok(link[1].includes('target="_blank"'));
  assert.ok(link[1].includes('rel="noopener noreferrer"'));
  assert.equal(link[2], 'Progetto e codice su GitHub');
  assert.ok(html.includes('<p class="project-link">'));
  assert.ok(css.includes('#menu .project-link a:focus-visible'));
});

test('gli amici restano verticali e le rotazioni stanno sui singoli dettagli', () => {
  const names = [...new Set(LEVELS.flatMap((level) => (level.friends || []).map((friend) => friend.name)))];
  for (const name of ['Joe', 'Luca', 'Alex', 'Majin Magi', 'Didino']) assert.ok(names.includes(name), `${name} deve essere presente nei livelli`);
  for (const name of names) {
    const friend = buildFriend(name, 0x8d939c);
    assert.equal(friend.rotation.x, 0, `${name} non deve essere ruotato sull’asse X`);
    assert.equal(friend.rotation.z, 0, `${name} non deve essere ruotato sull’asse Z`);
  }
  const joe = buildFriend('Joe', 0xffd83a);
  assert.equal(joe.children[1].rotation.x, Math.PI / 2, 'il becco ruota rispetto al corpo');
  assert.equal(joe.children[6].rotation.x, 0.4, 'il flauto conserva la propria inclinazione X');
  assert.equal(joe.children[6].rotation.z, -0.65, 'il flauto conserva la propria inclinazione Z');
});

test('le porte bonus sono gialle in entrambi gli stati e il portale principale resta invariato', () => {
  const makeDoor = (won) => {
    const g = { scene: new THREE.Scene(), progress: { minigames: won ? { bonus: { won: true } } : {} } };
    return new BonusDoor(g, { id: 'bonus', type: 'quick', tier: 1 }, new THREE.Vector3());
  };
  const door = makeDoor(false), completed = makeDoor(true), exit = buildPortal();
  assert.equal(colorHex(door.mesh.userData.ring.material), 0xffd23a);
  assert.equal(colorHex(door.mesh.userData.disc.material), 0xffe14a);
  assert.equal(colorHex(door.mesh.children[2].material), 0x6a4a12);
  assert.equal(colorHex(completed.mesh.userData.ring.material), 0xfff0a0);
  assert.equal(colorHex(completed.mesh.userData.disc.material), 0xfff7d6);
  assert.equal(colorHex(exit.userData.ring.material), 0xff3bd1);
  assert.equal(colorHex(exit.userData.disc.material), 0xffe14a);
  assert.equal(colorHex(exit.children[2].material), 0x3a2a4a);
});

console.log(`\n${passed} test su Grisbino, TURBO, menu, portali e amici superati.`);
