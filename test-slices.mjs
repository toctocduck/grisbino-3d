import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { addSlices, spendSlice, sliceLabel } from './src/slices.js';
import { Enemy, ThrownSlice } from './src/entities.js';
import { buildThrownSlice } from './src/models.js';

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

test('il contatore delle fette è uno solo e non ha tetto', () => {
  assert.equal(addSlices(0), 1);
  assert.equal(addSlices(4, 3), 7);
  assert.equal(addSlices(30, 5), 35, 'nessun tetto: le fette sono le munizioni');
  assert.equal(addSlices(120, 25), 145);
  assert.equal(addSlices(-3, 2), 2);
  assert.equal(addSlices(NaN, 2), 2);
  assert.equal(addSlices(2, NaN), 2);
});

test('lanciare consuma la fetta raccolta e a zero non si tira', () => {
  const empty = spendSlice(0);
  assert.equal(empty.fired, false);
  assert.equal(empty.slices, 0);
  assert.equal(empty.missing, 1);
  assert.equal(spendSlice(-2).fired, false);
  assert.equal(spendSlice(1).fired, true);
  assert.equal(spendSlice(1).slices, 0);
  assert.equal(spendSlice(7).slices, 6);
  assert.equal(spendSlice(0.4).fired, false);
  assert.equal(spendSlice(2, 3).fired, false);
  assert.equal(spendSlice(5, 3).slices, 2);
});

test('l’etichetta dell’HUD è quella dell’unico contatore', () => {
  assert.equal(sliceLabel(0), 'Fette di sbvrropizza: 0');
  assert.equal(sliceLabel(7), 'Fette di sbvrropizza: 7');
  assert.equal(sliceLabel(40), 'Fette di sbvrropizza: 40');
  assert.equal(sliceLabel('x'), 'Fette di sbvrropizza: 0');
  assert.equal(sliceLabel(0, true), 'Fette di sbvrropizza illimitate');
});

test('la fetta vola in avanti, colpisce nemici di qualsiasi debolezza e si consuma', () => {
  const { g, bursts } = makeGame();
  const tough = makeEnemy(g, 0, 4, 'charge');
  g.enemies = [tough];
  const slice = new ThrownSlice(g, playerAt(0, 0, 0));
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
  const slice = new ThrownSlice(g, playerAt(0, 0, 0));
  for (let i = 0; i < 20 && !slice.dead; i++) slice.update(0.05, g);
  assert.equal(slice.dead, true);
  assert.ok(slice.pos.z < 2, 'si ferma sul muro');
  const open = makeGame();
  const flying = new ThrownSlice(open.g, playerAt(0, 0, 0));
  for (let i = 0; i < 40 && !flying.dead; i++) flying.update(0.05, open.g);
  assert.equal(flying.dead, true, 'senza bersagli scade');
  assert.ok(flying.pos.z > 15 && flying.pos.z < 40);
});

test('la fetta esce di scena e libera la mesh', () => {
  const { g } = makeGame();
  const slice = new ThrownSlice(g, playerAt(0, 0, 0));
  assert.equal(g.scene.children.length, 1);
  const mesh = slice.mesh;
  slice.dead = true; slice.dispose(g);
  assert.equal(g.scene.children.includes(mesh), false);
});

test('il modello è una fetta di pizza piatta con crosta e pomodoro', () => {
  const mesh = buildThrownSlice();
  assert.ok(mesh.userData.disc);
  assert.equal(mesh.children.length, 1);
  assert.equal(mesh.userData.disc.children.length, 4);
});

test('raccogliere e lanciare usano lo stesso contatore, senza riserve separate', () => {
  const main = read('./src/main.js'), slices = read('./src/slices.js'), html = read('./index.html'), css = read('./src/style.css');
  assert.match(main, /import \{ addSlices, spendSlice,[^}]*\} from '\.\/slices\.js';/);
  assert.ok(main.includes('g.slices = addSlices(g.slices, gem.value);'), 'la raccolta entra nel contatore delle fette');
  assert.ok(main.includes('const spent = spendSlice(g.slices);'), 'il tiro spende lo stesso contatore');
  assert.ok(main.includes('g.slices = spent.slices;'));
  assert.ok(main.includes('new ThrownSlice(g, g.player)'));
  assert.ok(main.includes('const THROW_COOLDOWN = 0.45;'));
  assert.ok(main.includes('if (!g.player || g.throwCd > 0) return;'));
  assert.ok(main.includes("ui.toast('Nessuna fetta in mano: raccoglile in giro.', 1800);"));
  assert.ok(main.includes('slices: g.slices, slicesInfinite: powers.infiniteAmmo || cheats.infiniteAmmo'));
  assert.ok(main.includes('hintThrowOnce();'));
  assert.ok(main.includes("touchUi ? 'FETTA lancia una fetta che hai raccolto: ogni tiro ne consuma una.' : 'Q lancia una fetta di sbvrropizza raccolta: ogni tiro ne consuma una.'"));
  assert.ok(slices.includes('export function addSlices'));
  assert.ok(slices.includes('export function spendSlice'));
  assert.ok(!main.includes('gemCount'), 'il doppio contatore non esiste più');
  assert.ok(!main.includes('ammo: g.'), 'nessuna munizione separata');
  assert.ok(!main.includes('Shuriken'), 'nessuno shuriken nel gioco');
  assert.equal(html.includes('class="ammo hud-stat"'), false, 'un solo contatore nell’HUD');
  assert.ok(html.includes('class="gems hud-stat"'));
  assert.equal(html.includes('data-code="KeyQ"'), false, 'il pulsante FETTA touch è uscito dal sito web');
  assert.equal(html.includes('>FETTA</button>'), false, 'il pulsante FETTA touch è uscito dal sito web');
  assert.ok(read('./src/commands.js').includes('lancia una fetta raccolta'), 'i comandi dicono cosa lancia Q');
  assert.ok(!html.includes('shuriken'), 'la parola shuriken esce dall’interfaccia');
  assert.ok(css.includes('.gameboy-fetta'));
  assert.ok(read('./src/input.js').includes("[3, 'KeyQ']"));
});

test('nessun file del gioco parla più di shuriken', () => {
  for (const path of ['./src/ui.js', './src/main.js', './src/models.js', './src/entities.js', './src/commands.js', './src/powerups.js', './src/cheats.js']) {
    assert.equal(/shuriken/i.test(read(path)), false, `${path} nomina ancora gli shuriken`);
  }
});

console.log(`\n${passed} test sulle fette come munizioni superati.`);
