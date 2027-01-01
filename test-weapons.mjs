import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import * as THREE from 'three';
import { BASS_WEAPON, GENERIC_WEAPON, WEAPONS, weaponFor, weaponOwners, withinWeapon, weaponArc } from './src/weapons.js';
import { CHARACTERS } from './src/levels.js';
import { buildFriendAvatar, buildWeaponProp } from './src/models.js';
import { Player } from './src/player.js';
import { codexEntry } from './src/codex.js';
import { Fx } from './src/entities.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));
const makeWorld = () => ({ start: new THREE.Vector3(0, 0, 0), boxes: [], killY: -20 });
const idleInput = (press = false) => {
  let armed = press;
  return {
    movement: () => ({ x: 0, y: 0 }),
    hit: (...codes) => (codes.includes('KeyE') && armed ? (armed = false, true) : false),
    down: () => false,
  };
};
const point = (x, y, z) => ({ x, y, z });

test('Grisbino conserva il Colpo di basso, anche quando l’arma non è indicata', () => {
  assert.equal(weaponFor(null), BASS_WEAPON);
  assert.equal(weaponFor('Grisbino'), BASS_WEAPON);
  assert.equal(BASS_WEAPON.name, 'Colpo di basso');
  assert.equal(BASS_WEAPON.full, true);
  assert.equal(BASS_WEAPON.range, 3.4);
  assert.equal(BASS_WEAPON.cooldown, 0.7);
});

test('ogni amico giocabile ha un’arma dedicata, con nome unico', () => {
  const names = Object.values(CHARACTERS).map((character) => character.name);
  assert.equal(names.length, 31);
  const weapons = names.map((name) => weaponFor(name));
  assert.ok(weapons.every((weapon) => weapon.id !== 'generic'), 'nessun amico deve ricadere sull’arma generica');
  assert.equal(new Set(weapons.map((weapon) => weapon.name)).size, names.length);
  assert.equal(weapons.find((weapon) => weapon.owner === 'Luca').name, 'Badilata');
  assert.equal(weapons.find((weapon) => weapon.owner === 'Joe').name, 'Cacofonia');
  assert.equal(weaponOwners().length, Object.keys(WEAPONS).length);
  assert.deepEqual([...weaponOwners()].sort(), [...names].sort());
});

test('nomi sconosciuti non lasciano il giocatore disarmato', () => {
  assert.equal(weaponFor('Fantasma'), GENERIC_WEAPON);
  assert.ok(GENERIC_WEAPON.range > 0 && GENERIC_WEAPON.cooldown > 0);
  assert.equal(weaponFor('  luca ').name, 'Badilata');
  assert.equal(weaponFor('ChatGippitì').owner, 'ChatGippitì');
  assert.equal(weaponFor('chatgippiti').id, 'chat');
});

test('ogni arma ha valori validi e un suono dedicato', () => {
  const audio = read('./src/audio.js');
  const all = [BASS_WEAPON, GENERIC_WEAPON, ...Object.values(WEAPONS)];
  for (const weapon of all) {
    assert.ok(weapon.range > 0, `${weapon.name}: gittata`);
    assert.ok(weapon.cooldown >= 0.25, `${weapon.name}: recupero minimo`);
    assert.ok(weapon.halfAngle > 0 && weapon.halfAngle <= Math.PI, `${weapon.name}: apertura`);
    assert.ok(weapon.height > 0, `${weapon.name}: altezza`);
    assert.ok(weapon.prop && weapon.color >= 0 && weapon.verb, `${weapon.name}: prop`);
    assert.ok(audio.includes(`case '${weapon.sfx}':`), `${weapon.name}: suono ${weapon.sfx} mancante`);
  }
});

test('il colpo stretto manca chi è dietro e chi è fuori gittata', () => {
  const badile = weaponFor('Luca');
  assert.equal(withinWeapon(badile, point(0, 0, 0), 0, point(0, 0, 3)), true);
  assert.equal(withinWeapon(badile, point(0, 0, 0), 0, point(0, 0, -3)), false);
  assert.equal(withinWeapon(badile, point(0, 0, 0), 0, point(0, 0, 3.9)), false);
  assert.equal(withinWeapon(badile, point(0, 0, 0), 0, point(0, 3, 2)), false);
  assert.equal(withinWeapon(badile, point(0, 0, 0), 0, point(0, 1.5, 2)), true);
});

test('il cono segue lo sguardo e i boss allargano la gittata', () => {
  const badile = weaponFor('Luca');
  assert.equal(withinWeapon(badile, point(0, 0, 0), Math.PI / 2, point(3, 0, 0)), true);
  assert.equal(withinWeapon(badile, point(0, 0, 0), Math.PI / 2, point(0, 0, 3)), false);
  assert.equal(withinWeapon(badile, point(0, 0, 0), 0, point(0, 0, 5.4)), false);
  assert.equal(withinWeapon(badile, point(0, 0, 0), 0, point(0, 0, 5.4), { range: badile.range * 1.5 }), true);
});

test('le armi a 360° prendono anche alle spalle, il colpo d’archetto è stretto', () => {
  const cacofonia = weaponFor('Joe');
  assert.equal(cacofonia.full, true);
  assert.equal(withinWeapon(cacofonia, point(0, 0, 0), 0, point(0, 0, -2.9)), true);
  const archetto = weaponFor('Elena');
  assert.equal(weaponArc(archetto), 57);
  const near = { x: Math.sin(0.35) * 3, y: 0, z: Math.cos(0.35) * 3 };
  const far = { x: Math.sin(1.2) * 3, y: 0, z: Math.cos(1.2) * 3 };
  assert.equal(withinWeapon(archetto, point(0, 0, 0), 0, near), true);
  assert.equal(withinWeapon(archetto, point(0, 0, 0), 0, far), false);
});

test('il recupero dell’attacco viene dall’arma dell’avatar', () => {
  const elena = weaponFor('Elena');
  const player = new Player(makeWorld(), { weapon: elena });
  player.grounded = true;
  const input = idleInput(true);
  const first = player.update(1 / 60, input, 0);
  assert.equal(first.slap, true);
  assert.ok(Math.abs(player.slapCd - elena.cooldown) < 1e-9);
  const second = player.update(1 / 60, input, 0);
  assert.equal(second.slap, false);
  assert.ok(player.slapCd > 0);
});

test('con un’arma lenta il secondo colpo arriva più tardi rispetto a Grisbino', () => {
  const slow = new Player(makeWorld(), { weapon: weaponFor('Ciriaco') });
  slow.grounded = true;
  slow.update(1 / 60, idleInput(true), 0);
  assert.ok(Math.abs(slow.slapCd - 1.15) < 1e-9);
  const fast = new Player(makeWorld(), { weapon: weaponFor('Didino') });
  fast.grounded = true;
  fast.update(1 / 60, idleInput(true), 0);
  assert.ok(fast.slapCd < slow.slapCd);
});

test('l’avatar impugna il prop dell’arma e lo anima nel colpo', () => {
  const archetto = weaponFor('Elena');
  const mesh = buildFriendAvatar('Elena', 0xc85a7a, archetto);
  assert.equal(mesh.children.length, 1);
  assert.ok(mesh.userData.weaponProp);
  assert.equal(mesh.userData.weapon, 'elena');
  assert.ok(mesh.children[0].children.includes(mesh.userData.weaponProp));
  const player = new Player(makeWorld(), { weapon: archetto });
  player.setAvatar(mesh, 'Elena');
  player.grounded = true;
  const before = mesh.userData.weaponProp.rotation.x;
  player.update(1 / 60, idleInput(true), 0);
  player.update(1 / 30, idleInput(false), 0);
  assert.notEqual(mesh.userData.weaponProp.rotation.x, before);
});

test('chi ha già lo strumento nel modello non riceve un doppione in mano', () => {
  for (const name of ['Joe', 'Luca', 'Tom', 'Alex', 'Ciriaco', 'Brisé']) {
    const weapon = weaponFor(name);
    const mesh = buildFriendAvatar(name, weapon.color, weapon);
    assert.equal(mesh.userData.weaponProp, null, `${name}: prop doppio`);
    assert.equal(mesh.userData.weapon, weapon.id, `${name}: arma persa`);
  }
  const didino = buildFriendAvatar('Didino', 0xe6d6f2, weaponFor('Didino'));
  assert.ok(didino.userData.weaponProp, 'gli altri amici devono avere il prop');
});

test('senza arma l’avatar resta senza prop, come prima', () => {
  const mesh = buildFriendAvatar('Joe', 0xffd83a);
  assert.equal(mesh.userData.weaponProp, null);
  assert.equal(mesh.children.length, 1);
});

test('ogni prop usato dalle armi si costruisce senza errori', () => {
  const kinds = new Set([BASS_WEAPON, GENERIC_WEAPON, ...Object.values(WEAPONS)].map((weapon) => weapon.prop));
  for (const kind of kinds) {
    const prop = buildWeaponProp(kind, 0xffd23a);
    assert.ok(prop.children.length > 0, `${kind}: prop vuoto`);
    assert.equal(prop.userData.weaponProp, kind);
  }
});

test('il gioco usa l’arma dell’avatar al posto del solo Colpo di basso', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'BASS_WEAPON', './weapons.js') && importsFrom(main, 'withinWeapon', './weapons.js'));
  assert.ok(main.includes('g.player.weapon = BASS_WEAPON;'));
  assert.ok(main.includes('function weaponStrike()'));
  assert.ok(main.includes('fx.sweep(pos, player.facing, weapon);'));
  assert.ok(main.includes("if (events.slap && weaponStrike() > 0) tutorialEvent('slap');"));
  assert.ok(main.includes('player.setAvatar(buildFriendAvatar(reserve.name, reserve.color, weapon), reserve.name);'));
  assert.ok(main.includes('player.weapon = weapon;'));
  assert.ok(main.includes('player.weapon = BASS_WEAPON;'));
  assert.ok(main.includes('const reach = (entity, scale = 1) => withinWeapon('));
  assert.ok(!main.includes('function slapEffect()'));
});

test('l’arco del colpo nasce, sfuma e libera geometria e materiale', () => {
  const fx = new Fx(new THREE.Scene(), false);
  fx.sweep(new THREE.Vector3(0, 0, 0), 0, weaponFor('Luca'));
  assert.equal(fx.items.length, 1);
  const item = fx.items[0];
  assert.equal(item.slip, true);
  assert.equal(item.mesh.material.color.getHex(), weaponFor('Luca').color, 'il colore del colpo non è quello dell’arma');
  // three non tiene un flag `disposed`: l'unica prova vera è l'evento che
  // parte quando la geometria e il materiale vengono liberati.
  let geometryFreed = false;
  let materialFreed = false;
  item.mesh.geometry.addEventListener('dispose', () => { geometryFreed = true; });
  item.mesh.material.addEventListener('dispose', () => { materialFreed = true; });
  fx.update(0.4);
  assert.equal(fx.items.length, 0);
  assert.equal(geometryFreed, true, 'la geometria non è stata liberata');
  assert.equal(materialFreed, true, 'il materiale non è stato liberato');
});

test('la scheda amico nomina l’arma personale', () => {
  assert.equal(codexEntry(CHARACTERS.luca, 'luca').weapon, 'Badilata');
  assert.equal(codexEntry(CHARACTERS.joe, 'joe').weapon, 'Cacofonia');
  assert.equal(codexEntry({ name: 'Ignoto', title: 'Ignoto' }, 'ignoto').weapon, 'Colpo di banda');
  assert.ok(read('./src/ui.js').includes('arma: ${entry.weapon}'));
});

test('l’arma di Brisé è la Guantata, non la stivalata', () => {
  const weapon = weaponFor('Brisé');
  assert.equal(weapon.name, 'Guantata');
  assert.equal(weapon.verb, 'guantata');
  assert.equal(weapon.instrument, 'guanti');
  assert.equal(weapon.sfx, 'punch');
  assert.equal(weapon.halfAngle, Math.PI, 'colpo a 360°');
  assert.ok(!/stival/i.test(`${weapon.name} ${weapon.verb} ${weapon.instrument}`));
});

test('il README documenta le armi personali', () => {
  const readme = read('./README.md');
  assert.ok(readme.includes('Badilata'));
  assert.ok(readme.includes('Cacofonia'));
  assert.ok(readme.includes('Guantata'));
  assert.ok(!readme.includes('Stivalata'), 'il README non deve parlare di stivali');
  assert.ok(readme.includes('armi personali'));
});

console.log(`\n${passed} test armi personali superati.`);
