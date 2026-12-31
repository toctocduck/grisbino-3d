import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import * as THREE from 'three';
import { damageScreenVector, damageDirection } from './src/damage.js';
import { WIND_WORDS, windScreenVector, windScreenWord, windScreenWordFor } from './src/wind-screen.js';
import { Player, cameraRelativeMovement } from './src/player.js';
import { UI } from './src/ui.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `expected ${expected}, got ${actual}`);
const read = (path) => readAll(new URL(path, import.meta.url));
const makeWorld = () => ({ start: new THREE.Vector3(0, 0, 0), boxes: [], killY: -20 });

test('le quattro sorgenti cardinali sono corrette con camera a yaw zero', () => {
  assert.equal(damageDirection(0, 10, 0, 0, 0), 'top');
  assert.equal(damageDirection(10, 0, 0, 0, 0), 'left');
  assert.equal(damageDirection(0, -10, 0, 0, 0), 'bottom');
  assert.equal(damageDirection(-10, 0, 0, 0, 0), 'right');
  const vector = damageScreenVector(3, 4, 0, 0, 0);
  close(vector.x, -0.6);
  close(vector.y, 0.8);
  close(Math.hypot(vector.x, vector.y), 1);
});

test('la direzione ruota con la camera di novanta gradi', () => {
  const yaw = Math.PI / 2;
  assert.equal(damageDirection(10, 0, 0, 0, yaw), 'top');
  assert.equal(damageDirection(0, 10, 0, 0, yaw), 'right');
  assert.equal(damageDirection(-10, 0, 0, 0, yaw), 'bottom');
  assert.equal(damageDirection(0, -10, 0, 0, yaw), 'left');
});

test('il vettore danno usa gli stessi assi del movimento relativo alla camera', () => {
  const yaw = 0.73, fromX = 4, fromZ = -3, playerX = -1, playerZ = 2;
  const dx = fromX - playerX, dz = fromZ - playerZ, distance = Math.hypot(dx, dz);
  const right = cameraRelativeMovement({ x: 1, y: 0 }, yaw);
  const forward = cameraRelativeMovement({ x: 0, y: 1 }, yaw);
  const vector = damageScreenVector(fromX, fromZ, playerX, playerZ, yaw);
  close(vector.x, (dx * right.x + dz * right.z) / distance);
  close(vector.y, (dx * forward.x + dz * forward.z) / distance);
});

test('input non finiti e sorgenti coincidenti non producono direzioni casuali', () => {
  assert.equal(damageDirection(0, 0, 0, 0, 0), null);
  assert.equal(damageDirection(0.00001, 0, 0, 0, 0), null);
  assert.equal(damageDirection(NaN, 1, 0, 0, 0), null);
  assert.equal(damageDirection(1, Infinity, 0, 0, 0), null);
  assert.equal(damageDirection(1, 0, 0, 0, NaN), null);
  assert.equal(damageScreenVector(0, 0, 0, 0, 0), null);
  assert.equal(damageDirection(-1, 1, 0, 0, 0), 'top');
  assert.equal(damageDirection(-1, -1, 0, 0, 0), 'bottom');
});

test('Player notifica la sorgente solo quando il danno viene applicato', () => {
  const calls = [];
  const player = new Player(makeWorld(), { onHurt: (x, z) => calls.push([x, z]) });
  const initialHp = player.hp, initialHealth = player.health;
  assert.equal(player.hurt(2, -3), true);
  assert.equal(player.health, initialHealth - 1, 'il colpo toglie salute');
  assert.equal(player.hp, initialHp, 'il colpo non toglie una vita');
  assert.deepEqual(calls, [[2, -3]]);
  assert.equal(player.hurt(4, 5), false, 'invulnerabilità');
  assert.equal(player.health, initialHealth - 1);
  assert.equal(calls.length, 1);
});

class ClassList {
  constructor() { this.values = new Set(); }
  add(...names) { names.forEach((name) => this.values.add(name)); }
  remove(...names) { names.forEach((name) => this.values.delete(name)); }
  contains(name) { return this.values.has(name); }
  toggle(name, force) {
    const enabled = force === undefined ? !this.values.has(name) : Boolean(force);
    if (enabled) this.values.add(name); else this.values.delete(name);
    return enabled;
  }
}

test('UI attiva un solo bordo, lo sostituisce e lo spegne allo scadere', () => {
  const edges = ['top', 'right', 'bottom', 'left'].map((side) => ({ dataset: { side }, classList: new ClassList() }));
  const damageEl = {
    classList: new ClassList(), attributes: {},
    setAttribute(name, value) { this.attributes[name] = String(value); },
    querySelectorAll(selector) { assert.equal(selector, '.damage-edge'); return edges; },
  };
  const ui = Object.create(UI.prototype);
  ui.damageEl = damageEl; ui.damageT = 0; ui.damageSide = null;
  ui.showDamage('left');
  assert.equal(ui.damageSide, 'left');
  assert.equal(ui.damageT, 0.72);
  assert.equal(damageEl.classList.contains('active'), true);
  assert.equal(damageEl.attributes['data-active-side'], 'left');
  assert.deepEqual(edges.filter((edge) => edge.classList.contains('active')).map((edge) => edge.dataset.side), ['left']);
  ui.updateDamage(0.3);
  close(ui.damageT, 0.42);
  ui.showDamage('top', 0.2);
  assert.deepEqual(edges.filter((edge) => edge.classList.contains('active')).map((edge) => edge.dataset.side), ['top']);
  ui.updateDamage(0.1);
  assert.equal(damageEl.classList.contains('active'), true);
  ui.updateDamage(0.1);
  assert.equal(ui.damageT, 0);
  assert.equal(ui.damageSide, null);
  assert.equal(damageEl.classList.contains('active'), false);
  assert.equal(damageEl.attributes['data-active-side'], '');
  assert.ok(edges.every((edge) => !edge.classList.contains('active')));
  ui.showDamage('invalid');
  assert.equal(damageEl.classList.contains('active'), false);
  ui.showDamage('bottom');
  ui.clearDamage();
  assert.equal(damageEl.classList.contains('active'), false);
});

test('main collega sorgenti, yaw camera, caduta e pulizia dell’indicatore', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'damageDirection', './damage.js'));
  assert.ok(main.includes('onHurt: api.playerHurt'));
  assert.ok(main.includes('damageDirection(fromX, fromZ, g.player.p.x, g.player.p.z, api.camYaw)'));
  assert.ok(main.includes('if (side) ui.showDamage(side);'));
  assert.ok(main.includes('ui.updateDamage(dt);'));
  assert.ok(main.includes("ui.showDamage('bottom');"));
  assert.ok(main.includes('if (on) ui.clearDamage();'));
  assert.ok(main.includes("g.state = 'minigame'; document.exitPointerLock?.();"));
  assert.ok(main.includes('primeAudio(); input.reset(); api.stopMusic(); ui.clearDamage();'));
});

test('HTML e CSS definiscono quattro gradienti leggeri senza intercettare input', () => {
  const html = read('./index.html'), css = read('./src/style.css');
  assert.ok(html.includes('id="damage-indicator" aria-hidden="true"'));
  assert.equal((html.match(/class="damage-edge damage-/g) || []).length, 4);
  for (const side of ['top', 'right', 'bottom', 'left']) {
    assert.ok(html.includes(`data-side="${side}"`));
    assert.ok(css.includes(`.damage-${side}`));
  }
  assert.ok(css.includes('#damage-indicator { position: fixed; inset: 0; z-index: 4; overflow: hidden; pointer-events: none; }'));
  assert.ok(css.includes('#damage-indicator.active .damage-edge.active { opacity: 1; }'));
  assert.ok(css.includes('rgba(255, 92, 92, .34)'));
  assert.ok(css.includes('rgba(255, 92, 92, 0)'));
});

test('un colpo può pesare più di un punto, mai meno', () => {
  const fresh = () => new Player(makeWorld(), {});
  const player = fresh();
  assert.equal(player.healthMax, 3);
  assert.equal(player.hurt(5, 0, 2), true);
  assert.equal(player.health, 1, 'un colpo da due punti deve togliere due punti');
  // Un chiamante distratto non rende il colpo innocuo: il minimo resta uno.
  const odd = fresh();
  assert.equal(odd.hurt(5, 0, 'x'), true);
  assert.equal(odd.health, 2);
  const zero = fresh();
  assert.equal(zero.hurt(5, 0, 0), true);
  assert.equal(zero.health, 2);
  const over = fresh();
  assert.equal(over.hurt(5, 0, 9), true);
  assert.equal(over.hp, 6, 'esaurita la barra si perde una vita, non più di una');
  assert.equal(over.health, over.healthMax, 'la barra riparte piena, non in negativo');
  // Un colpo che svuota la barra non porta via più di una vita, anche se pesa
  // più della barra intera.
  assert.equal(over.hpMax - over.hp, 1);
});

/* ---------- il vento, letto sullo schermo ---------- */

test('il vento delle tappe spinge lungo X, e la parola lo dice a schermo', () => {
  // Senza camYaw, +X è a sinistra (la telecamera guarda +Z): è la stessa
  // convenzione dell'indicatore di danno.
  assert.equal(windScreenWord(1, 0, 0), WIND_WORDS.left);
  // Nella laterale la telecamera guarda +X: la stessa spinta arriva in alto, ed
  // è il caso che prima restava muto (una deriva verticale senza spiegazione).
  assert.equal(windScreenWord(1, 0, Math.PI / 2), WIND_WORDS.up);
  // Isometrica: +X cade sulla diagonale destra e bassa. Sul diagonale esatto il
  // pari si risolve in verticale, come nell'indicatore di danno; appena fuori
  // dal 45 gradi vince la componente orizzontale.
  assert.equal(windScreenWord(1, 0, -Math.PI * 3 / 4), WIND_WORDS.down);
  assert.equal(windScreenWord(1, 0, -2.8), WIND_WORDS.right);
  // Il vento della corsa del giorno ha una direzione scelta: +Z è in alto con
  // camYaw zero, e a destra con la camera di lato.
  assert.equal(windScreenWord(0, 1, 0), WIND_WORDS.up);
  assert.equal(windScreenWord(0, 1, Math.PI / 2), WIND_WORDS.right);
  // Una raffica negativa spinge dall'altra parte, e la parola cambia.
  assert.equal(windScreenWord(1, 0, Math.PI / 2, -1), WIND_WORDS.down);
  // Vento fermo o numeri rotti: nessuna parola, nessun versore.
  assert.equal(windScreenWord(0, 0, 0), '');
  assert.equal(windScreenVector(Number.NaN, 0, 0), null);
  assert.equal(windScreenWordFor({ wind: 2 }, Math.PI / 2), WIND_WORDS.up);
  assert.equal(windScreenWordFor({ wind: 2, windDir: 0 }, Math.PI / 2), WIND_WORDS.right);
  close(Math.hypot(...Object.values(windScreenVector(3, 4, 0.7))), 1);
});

console.log(`\n${passed} test indicatore di danno superati.`);
