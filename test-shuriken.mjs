import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { addAmmo, spendAmmo, ammoLabel, AMMO_MAX } from './src/ammo.js';
import { Enemy, Shuriken } from './src/entities.js';
import { buildShuriken } from './src/models.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

const makeGame = () => {
  const sounds = [];
  const bursts = [];
  const g = {
    scene: new THREE.Scene(), gems: [], kills: 0, enemies: [],
    world: { boxes: [], killY: -20 },
    audio: { sfx: (sound) => sounds.push(sound) },
    fx: { burst: (pos) => bursts.push(pos) },
    hintOnce() {}, onBossDefeated() {},
  };
  return { g, sounds, bursts };
};
const makeEnemy = (g, x, z, weak = 'slap', y = 0) => new Enemy(g,
  { kind: 'guard', color: 0x3e6ab8, weak, hp: 2, speed: 0 }, new THREE.Vector3(x, y, z));
const playerAt = (x, z, facing) => ({ p: new THREE.Vector3(x, 0, z), facing });

test('le munizioni crescono con le fette raccolte e si fermano al tetto', () => {
  assert.equal(addAmmo(0), 1);
  assert.equal(addAmmo(4, 3), 7);
  assert.equal(addAmmo(AMMO_MAX, 5), AMMO_MAX);
  assert.equal(addAmmo(-3, 2), 2);
  assert.equal(addAmmo(NaN, 2), 2);
  assert.equal(addAmmo(2, NaN), 2);
  assert.equal(addAmmo(2, 3, 4), 4);
});

test('a zero fette non si lancia e il contatore non va sotto zero', () => {
  const empty = spendAmmo(0);
  assert.equal(empty.fired, false);
  assert.equal(empty.ammo, 0);
  assert.equal(empty.missing, 1);
  assert.equal(spendAmmo(-2).fired, false);
  assert.equal(spendAmmo(1).fired, true);
  assert.equal(spendAmmo(1).ammo, 0);
  assert.equal(spendAmmo(0.4).fired, false);
  assert.equal(spendAmmo(2, 3).fired, false);
  assert.equal(spendAmmo(2, 3).missing, 1);
  assert.equal(spendAmmo(5, 3).ammo, 2);
});

test('l’etichetta HUD riporta il conteggio delle munizioni', () => {
  assert.equal(ammoLabel(0), 'Fette-shuriken: 0');
  assert.equal(ammoLabel(7), 'Fette-shuriken: 7');
  assert.equal(ammoLabel(AMMO_MAX + 12), `Fette-shuriken: ${AMMO_MAX}`);
  assert.equal(ammoLabel('x'), 'Fette-shuriken: 0');
});

test('la fetta vola in avanti, colpisce nemici di qualsiasi debolezza e si consuma', () => {
  const { g, bursts } = makeGame();
  const tough = makeEnemy(g, 0, 4, 'charge');
  g.enemies = [tough];
  const slice = new Shuriken(g, playerAt(0, 0, 0));
  assert.ok(slice.pos.z > 0);
  slice.update(0.1, g);
  assert.equal(tough.hp, 2, 'a 0,1 secondi è ancora in volo');
  for (let i = 0; i < 10 && !slice.dead; i++) slice.update(0.05, g);
  assert.equal(tough.hp, 1, 'la fetta ferisce anche chi chiede il TURBO');
  assert.equal(slice.dead, true);
  assert.equal(bursts.length, 1);
});

test('la fetta non attraversa i muri e scade dopo un volo corto', () => {
  const { g } = makeGame();
  g.world.boxes = [{ x0: -1, x1: 1, y0: 0, y1: 3, z0: 1, z1: 2, solid: true }];
  const slice = new Shuriken(g, playerAt(0, 0, 0));
  for (let i = 0; i < 20 && !slice.dead; i++) slice.update(0.05, g);
  assert.equal(slice.dead, true);
  assert.ok(slice.pos.z < 2, 'si ferma sul muro');
  const open = makeGame();
  const flying = new Shuriken(open.g, playerAt(0, 0, 0));
  for (let i = 0; i < 40 && !flying.dead; i++) flying.update(0.05, open.g);
  assert.equal(flying.dead, true, 'senza bersagli scade');
  assert.ok(flying.pos.z > 15 && flying.pos.z < 40);
});

test('la fetta esce di scena e libera la mesh', () => {
  const { g } = makeGame();
  const slice = new Shuriken(g, playerAt(0, 0, 0));
  assert.equal(g.scene.children.length, 1);
  const mesh = slice.mesh;
  slice.dead = true; slice.dispose(g);
  assert.equal(g.scene.children.includes(mesh), false);
});

test('il modello è una fetta piatta con crosta e pomodoro', () => {
  const mesh = buildShuriken();
  assert.ok(mesh.userData.disc);
  assert.equal(mesh.children.length, 1);
  assert.equal(mesh.userData.disc.children.length, 4);
});

test('main legge Q, spende una fetta e mostra le munizioni nell’HUD', () => {
  const main = read('./src/main.js'), ui = read('./src/ui.js'), html = read('./index.html'), css = read('./src/style.css');
  assert.match(main, /import \{[^}]*addAmmo[^}]*spendAmmo[^}]*\} from '\.\/ammo\.js';/);
  assert.ok(main.includes('new Shuriken(g, g.player)'));
  assert.ok(main.includes('const THROW_COOLDOWN = 0.45;'));
  assert.ok(main.includes('if (!g.player || g.throwCd > 0) return;'));
  assert.ok(main.includes('g.ammo = spent.ammo;'));
  assert.ok(main.includes('g.throwCd = THROW_COOLDOWN;'));
  assert.ok(main.includes('if (g.throwCd > 0) g.throwCd -= dt;'));
  assert.ok(main.includes("if (input.hit('KeyQ')) throwSlice();"));
  assert.ok(main.includes("ui.toast('Fette finite: raccoglile in giro.', 1800);"));
  assert.ok(main.includes('g.ammo = addAmmo(g.ammo, 1);'));
  assert.ok(main.includes('ammo: g.ammo, ammoInfinite: powers.infiniteAmmo || cheats.infiniteAmmo'));
  assert.ok(main.includes('hintShurikenOnce();'));
  assert.ok(main.includes("touchDevice ? 'FETTA lancia una fetta-shuriken: una fetta per lancio.' : 'Q lancia una fetta-shuriken: una fetta per lancio.'"));
  assert.ok(ui.includes("this._setIconStat('.ammo', 'shuriken', ammoInfinite ? '∞' : ammo"));
  assert.ok(html.includes('<span class="ammo hud-stat"></span>'));
  assert.ok(html.includes('data-code="KeyQ"'));
  assert.ok(html.includes('>FETTA</button>'));
  assert.ok(css.includes('.gameboy-fetta'));
  assert.ok(read('./src/input.js').includes("[3, 'KeyQ']"));
});

console.log(`\n${passed} test fette-shuriken superati.`);
