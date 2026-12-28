// I colpi a distanza dei personaggi (src/projectiles.js) e il loro uso in
// src/entities.js. Qui si prova che ogni personaggio ha il suo colpo, che i
// comportamenti sono davvero diversi, che i colpi restano universali come la
// vecchia fetta e che le munizioni sono una risorsa separata dal punteggio.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import { CHARACTERS } from './src/levels.js';
import {
  AMMO_MAX, SHOT_BEHAVIORS, SHOTS, GENERIC_SHOT, shotFor, shotOwners, normalizeShot,
  spendAmmo, gainAmmo, refillAmmo, ammoLabel,
} from './src/projectiles.js';
import { Enemy, Shot, SHOT_FADE, SHOT_FADE_MAX } from './src/entities.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));
const fold = (value) => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function makeGame() {
  const bursts = [];
  const rings = [];
  const g = {
    scene: new THREE.Scene(), gems: [], kills: 0, enemies: [],
    world: { boxes: [], killY: -20, groundAt: () => 0 },
    audio: { sfx() {} },
    fx: { burst: (pos) => bursts.push(pos), ring: (pos) => rings.push(pos) },
    hintOnce() {}, onBossDefeated() {}, gainAmmo() {},
  };
  return { g, bursts, rings };
}
const makeEnemy = (g, x, z, weak = 'slap', y = 0) => new Enemy(g,
  { kind: 'guard', color: 0x3e6ab8, weak, hp: 3, speed: 0 }, new THREE.Vector3(x, y, z));
const playerAt = (x, z, facing = 0, avatar = 'Grisbino') => ({ p: new THREE.Vector3(x, 0, z), facing, avatar });

test('ogni personaggio del gioco ha il suo colpo, Grisbino compreso', () => {
  const names = new Set([...Object.values(CHARACTERS).map((character) => fold(character.name)), 'grisbino']);
  const owners = new Set(shotOwners().map(fold));
  assert.equal(owners.size, shotOwners().length, 'due personaggi con lo stesso nome');
  for (const name of names) {
    assert.ok(owners.has(name), `${name}: nessun colpo dedicato`);
    assert.notEqual(shotFor(name), GENERIC_SHOT, `${name}: ricade sul colpo di riserva`);
  }
  assert.equal(shotOwners().length, names.size, 'colpi in più rispetto ai personaggi');
  assert.equal(Object.keys(SHOTS).length, names.size);
});

test('i colpi hanno nome, modello e comportamento leggibile', () => {
  for (const shot of Object.values(SHOTS)) {
    assert.ok(shot.name.length > 2, `${shot.owner}: colpo senza nome`);
    assert.ok(SHOT_BEHAVIORS.includes(shot.behavior), `${shot.owner}: comportamento sconosciuto`);
    assert.ok(shot.prop.length > 1, `${shot.owner}: colpo senza modello`);
    assert.ok(shot.speed >= 4 && shot.speed <= 40, `${shot.owner}: velocità fuori scala`);
    assert.ok(shot.life >= 0.3 && shot.life <= 3, `${shot.owner}: vita fuori scala`);
    assert.ok(shot.radius > 0 && shot.radius <= 2.4, `${shot.owner}: ingombro fuori scala`);
    // Il colpo non può essere una skin con lo stesso identico volo di tutti.
    assert.equal(shot.damage, 1, `${shot.owner}: il colpo universale toglie un punto`);
  }
  const behaviors = new Set(Object.values(SHOTS).map((shot) => shot.behavior));
  assert.equal(behaviors.size, SHOT_BEHAVIORS.length, 'qualche comportamento non è usato');
  // Grisbino sputa la palla di pelo: parabola, non raggio.
  assert.equal(SHOTS.grisbino.name, 'Palla di pelo');
  assert.equal(SHOTS.grisbino.behavior, 'arc');
  // Il camioncino lascia la chiazza d'olio a terra.
  assert.equal(SHOTS.matteo.behavior, 'splash');
});

test('nome assente o sconosciuto non lascia il personaggio disarmato', () => {
  assert.equal(shotFor(null), SHOTS.grisbino);
  assert.equal(shotFor(''), SHOTS.grisbino);
  assert.equal(shotFor('Piovra inventata'), GENERIC_SHOT);
  assert.equal(shotFor('grisbino'), SHOTS.grisbino);
  assert.equal(shotFor('BRISÉ'), SHOTS.brise, 'gli accenti e le maiuscole non contano');
});

test('un colpo scritto male viene riportato nei limiti', () => {
  const shot = normalizeShot({ behavior: 'teletrasporto', speed: 900, lift: -4, gravity: 99, life: 0, radius: 0.01, height: 0, damage: 0, scale: 9 });
  assert.equal(shot.behavior, 'arc');
  assert.equal(shot.speed, 40);
  assert.equal(shot.lift, 0);
  assert.equal(shot.gravity, 30);
  assert.ok(Math.abs(shot.life - 0.3) < 1e-9);
  assert.ok(Math.abs(shot.radius - 0.3) < 1e-9);
  assert.ok(Math.abs(shot.height - 0.4) < 1e-9);
  assert.equal(shot.damage, 1);
  assert.equal(shot.scale, 2.5);
  assert.equal(normalizeShot({}).owner, 'Amico');
});

test('le munizioni sono trenta, si spendono uno alla volta e non vanno sotto zero', () => {
  assert.equal(AMMO_MAX, 30);
  assert.equal(refillAmmo(), 30);
  assert.equal(spendAmmo(30).ammo, 29);
  assert.equal(spendAmmo(5).fired, true);
  const empty = spendAmmo(0);
  assert.equal(empty.fired, false);
  assert.equal(empty.ammo, 0);
  assert.equal(empty.missing, 1);
  assert.equal(spendAmmo(-4).fired, false);
  // Un nome mai visto parte pieno: le munizioni si scrivono solo quando servono.
  assert.equal(spendAmmo(undefined).ammo, 29);
  assert.equal(gainAmmo(29), 30, 'un colpo guadagnato non supera il tetto');
  assert.equal(gainAmmo(12, 5), 17);
  assert.equal(gainAmmo(0, 0), 0);
  assert.equal(ammoLabel(shotFor('Grisbino'), 12), 'Palla di pelo: 12 su 30');
  assert.equal(ammoLabel(null, 0), 'Colpo: 0 su 30');
});

test('la palla di pelo vola in avanti, cade e colpisce chiunque', () => {
  const { g, bursts } = makeGame();
  const tough = makeEnemy(g, 0, 4, 'charge');
  g.enemies = [tough];
  const shot = new Shot(g, playerAt(0, 0, 0));
  assert.ok(shot.pos.z > 0);
  const startY = shot.pos.y;
  shot.update(0.1, g);
  assert.ok(shot.pos.y > startY, 'il colpo parte verso l’alto');
  for (let i = 0; i < 4; i++) shot.update(0.05, g);
  assert.ok(shot.pos.y < startY + 0.3, 'poi la parabola scende');
  for (let i = 0; i < 20 && !shot.dead; i++) shot.update(0.02, g);
  assert.equal(tough.hp, 2, 'il colpo ferisce anche chi chiede il TURBO');
  assert.equal(shot.dead, true);
  assert.equal(bursts.length, 1);
});

test('il colpo dritto non cade e quello perforante passa oltre', () => {
  const { g } = makeGame();
  const first = makeEnemy(g, 0, 3), second = makeEnemy(g, 0, 6);
  g.enemies = [first, second];
  const straight = new Shot(g, playerAt(0, 0, 0, 'Alex'));
  const startY = straight.pos.y;
  straight.update(0.1, g);
  assert.equal(Math.abs(straight.pos.y - startY) < 1e-9, true, 'il colto dritto tiene la quota');
  for (let i = 0; i < 20 && !straight.dead; i++) straight.update(0.02, g);
  assert.equal(first.hp, 2, 'il primo bersaglio cade');
  assert.equal(second.hp, 3, 'il colpo dritto si ferma sul primo');

  const pierceGame = makeGame();
  const a = makeEnemy(pierceGame.g, 0, 3), b = makeEnemy(pierceGame.g, 0, 6);
  pierceGame.g.enemies = [a, b];
  const pierce = new Shot(pierceGame.g, playerAt(0, 0, 0, 'Balthazar'));
  assert.equal(pierce.spec.behavior, 'pierce');
  for (let i = 0; i < 40 && !pierce.dead; i++) pierce.update(0.02, pierceGame.g);
  assert.equal(a.hp, 2);
  assert.equal(b.hp, 2, 'il perforante prende anche il secondo');
});

test('l’onda sonora va dritta davanti, passa oltre e non prende chi è alle spalle', () => {
  const { g } = makeGame();
  // Un tiro solo, tre bersagli: davanti vicino, davanti lontano, dietro. Il
  // quarto sta di fianco, dentro l'ingombro ma fuori dal cono del canto.
  const near = makeEnemy(g, 0, 4), far = makeEnemy(g, 0, 8);
  const behind = makeEnemy(g, 0, -3), side = makeEnemy(g, 1.5, 0.4);
  g.enemies = [near, far, behind, side];
  const wave = new Shot(g, playerAt(0, 0, 0, 'Povia'));
  assert.equal(wave.spec.behavior, 'wave');
  assert.equal(wave.spec.name, 'Acuto del piccione');
  const startY = wave.pos.y;
  wave.update(0.02, g);
  const startSpread = wave.spread;
  for (let i = 0; i < 40 && !wave.dead; i++) wave.update(0.02, g);
  assert.equal(near.hp, 2, 'chi ha davanti lo prende');
  assert.equal(far.hp, 2, 'l’onda non si ferma sul primo');
  assert.equal(behind.hp, 3, 'chi sta alle spalle non sente niente');
  assert.equal(side.hp, 3, 'chi sta di fianco, fuori dal cono, resta intatto');
  assert.equal(wave.spread >= startSpread, true, 'il fronte si allarga mentre avanza');
  assert.equal(Math.abs(wave.pos.y - startY) < 0.3, true, 'l’onda non cade a terra');
  assert.equal(wave.dead, true, 'a fine corsa si spegne');
});

test('la chiazza colpisce chi sta intorno al punto d’arrivo', () => {
  const { g, bursts, rings } = makeGame();
  // I nemici stanno dove la padella atterra, non sulla traiettoria: la chiazza
  // conta per il punto d'arrivo.
  const near = makeEnemy(g, 0.6, 10.5), far = makeEnemy(g, 8, 10.5);
  g.enemies = [near, far];
  const splash = new Shot(g, playerAt(0, 0, 0, 'Matteo'));
  assert.equal(splash.spec.behavior, 'splash');
  for (let i = 0; i < 60 && !splash.dead; i++) splash.update(0.02, g);
  assert.equal(near.hp, 2, 'chi è nella chiazza lo prende');
  assert.equal(far.hp, 3, 'chi è lontano resta intatto');
  assert.ok(bursts.length >= 1);
  assert.equal(rings.length, 1, 'la chiazza si vede arrivare');
});

test('il colpo non attraversa i muri e si spegne da solo', () => {
  const { g } = makeGame();
  g.world.boxes = [{ x0: -1, x1: 1, y0: 0, y1: 3, z0: 1, z1: 2, solid: true }];
  const shot = new Shot(g, playerAt(0, 0, 0));
  for (let i = 0; i < 20 && !shot.dead; i++) shot.update(0.05, g);
  assert.equal(shot.dead, true);
  assert.ok(shot.pos.z < 2, 'si ferma sul muro');
  const open = makeGame();
  const flying = new Shot(open.g, playerAt(0, 0, 0));
  for (let i = 0; i < 60 && !flying.dead; i++) flying.update(0.05, open.g);
  assert.equal(flying.dead, true, 'senza bersagli si spegne');
});

test('il colpo esce di scena e libera la mesh', () => {
  const { g } = makeGame();
  const shot = new Shot(g, playerAt(0, 0, 0));
  assert.equal(g.scene.children.length, 1);
  const mesh = shot.mesh;
  shot.dead = true; shot.dispose(g);
  assert.equal(g.scene.children.includes(mesh), false);
});

test('il colpo atterrato sfuma e sparisce, mai oltre due secondi', () => {
  const { g } = makeGame();
  const shot = new Shot(g, playerAt(0, 0, 0, 'Povia'));
  const mesh = shot.mesh;
  // Il giro del gioco, ridotto: update, poi il filtro che tiene in scena chi
  // sta sfumando e libera chi ha finito.
  const step = (dt) => {
    shot.update(dt, g);
    if (shot.dead && !shot.fading) shot.dispose(g);
  };
  let t = 0;
  while (!shot.dead && t < 5) { step(1 / 60); t += 1 / 60; }
  assert.equal(shot.dead, true, 'a terra il colpo ha finito');
  assert.equal(shot.fading, true, 'la mesh non sparisce di colpo');
  assert.ok(g.scene.children.includes(mesh), 'la mesh resta in scena mentre sfuma');
  assert.ok(Math.abs(shot.pos.y) < 1, 'si posa vicino al suolo');
  assert.equal(shot.fadeMats.length > 0, true, 'ci sono materiali da sfumare');

  // `dispose` azzera `fadeMats` a fine corsa: la lista va presa prima.
  const mats = shot.fadeMats;
  const first = mats[0].opacity;
  let fade = 0;
  while (shot.fading && fade < 5) { step(1 / 60); fade += 1 / 60; }
  assert.ok(fade > 0, 'la sfumatura dura qualcosa');
  assert.ok(fade <= SHOT_FADE_MAX + 1e-9, `la sfumatura supera i due secondi: ${fade}`);
  assert.ok(Math.abs(fade - Math.min(SHOT_FADE, SHOT_FADE_MAX)) < 1 / 30, 'la sfumatura dura il tempo dichiarato');
  assert.ok(mats[0].opacity < first, 'l opacità scende');
  assert.ok(mats[0].opacity <= 0.01, 'arriva a zero');
  assert.equal(g.scene.children.includes(mesh), false, 'a fine sfumatura la mesh esce di scena');
  assert.equal(SHOT_FADE_MAX, 2, 'il tetto è di due secondi');
});

test('la sfumatura non spegne gli altri oggetti dello stesso colore', () => {
  // `mat()` in src/models.js tiene una cache: se la sfumatura toccasse i
  // materiali condivisi, sparirebbe anche il colpo appena lanciato.
  const first = makeGame(), second = makeGame();
  const fading = new Shot(first.g, playerAt(0, 0, 0, 'Povia'));
  const twin = new Shot(second.g, playerAt(0, 0, 0, 'Povia'));
  const materialsOf = (mesh) => {
    const list = [];
    mesh.traverse((node) => {
      if (!node.material) return;
      for (const material of (Array.isArray(node.material) ? node.material : [node.material])) list.push(material.opacity);
    });
    return list;
  };
  const twinOpacity = materialsOf(twin.mesh);
  for (let i = 0; i < 200 && !fading.dead; i++) fading.update(1 / 60, first.g);
  for (let i = 0; i < 60 && fading.fading; i++) fading.update(1 / 60, first.g);
  assert.deepEqual(materialsOf(twin.mesh), twinOpacity, 'il colpo gemello resta opaco');
  assert.ok(fading.fadeMats.length > 0);
  assert.ok(fading.fadeMats.every((material) => material.opacity < 0.5), 'quello atterrato è sbiadito');
});

test('anche il colpo dritto che si esaurisce sfuma invece di sparire', () => {
  const { g } = makeGame();
  const shot = new Shot(g, playerAt(0, 0, 0, 'Alex'));
  const mesh = shot.mesh;
  let t = 0;
  while (!shot.dead && t < 3) { shot.update(1 / 60, g); t += 1 / 60; }
  assert.equal(shot.dead, true);
  assert.equal(shot.fading, true, 'a fine vita la mesh si dissolve sul posto');
  assert.ok(g.scene.children.includes(mesh));
  for (let i = 0; i < 120 && shot.fading; i++) shot.update(1 / 60, g);
  assert.equal(shot.fading, false);
});

test('ogni modalità aggiorna i colpi lanciati e quelli dei boss', () => {
  // La gabbia del boss rush aggiornava solo fette e nemici: i colpi del
  // giocatore restavano appesi in scena per tutta la partita.
  for (const path of ['./src/main.js', './src/main/waves.js', './src/main/bossrush.js', './src/main/daily.js']) {
    const code = read(path);
    assert.ok(code.includes("'thrown'"), `${path}: i colpi del giocatore non vengono aggiornati`);
    assert.ok(code.includes("'shots'"), `${path}: i colpi dei boss non vengono aggiornati`);
    assert.ok(code.includes('sweepDead('), `${path}: chi sfuma viene tolto subito di scena`);
  }
});

test('main.js usa i colpi e le munizioni al posto delle fette', () => {
  const main = read('./src/main.js'), entities = read('./src/entities.js'), ui = read('./src/ui.js');
  assert.ok(main.includes("from './projectiles.js'"));
  assert.ok(main.includes('new Shot(g, g.player, shot)'));
  assert.ok(main.includes('const shot = shotFor(name);'), 'il colpo è quello del personaggio in campo');
  assert.ok(main.includes('const spent = spendAmmo(g.ammoOf(name));'));
  assert.ok(main.includes('g.setAmmoOf(name, spent.ammo);'));
  assert.ok(main.includes('function throwShot()'));
  assert.equal(main.includes('ThrownSlice'), false, 'la fetta lanciata è uscita dal gioco');
  const models = read('./src/models.js');
  assert.equal(models.includes('buildThrownSlice'), false, 'anche il modello della fetta lanciata è uscito');
  assert.equal(entities.includes("'slice'"), false, 'il danno del colpo non si chiama più come la fetta');
  assert.ok(entities.includes("enemy.hit(g, 'shot', this.spec.damage);"), 'il colpo arriva come «shot»');
  assert.ok(main.includes('ammo: g.ammoOf(player.avatar || \'Grisbino\')'), 'l’HUD riceve i colpi in campo');
  assert.ok(ui.includes("_setIconStat('.ammo', 'ammo'"), 'l’HUD mostra una pastiglia per i colpi');
  assert.ok(entities.includes('g.gainAmmo?.(1);'), 'un nemico abbattuto ricarica un colpo');
  assert.ok(entities.includes('g.refillAmmo?.();'), 'il checkpoint ricarica');
  assert.ok(main.includes('refillAmmo()'), 'il boss abbattuto ricarica');
  assert.equal(main.includes('spendSlice'), false);
});

test('il colpo a distanza parte da Q e dal tasto sinistro, mai dal colpo di basso', () => {
  // Stesso attacco, due modi di chiederlo: il tasto sinistro del mouse non è
  // più il colpo di basso.
  for (const name of ['main.js', 'main/waves.js', 'main/bossrush.js']) {
    const source = read(`./src/${name}`);
    assert.ok(source.includes("input.hit('KeyQ', 'Mouse0')"), `${name}: il tiro legge anche il tasto sinistro`);
    assert.equal(source.includes("input.hit('KeyQ')"), false, `${name}: il tiro non può restare solo su Q`);
  }
  const player = read('./src/player.js');
  assert.ok(player.includes("if (input.hit('KeyE', 'KeyF') && this.slapCd <= 0)"), 'il colpo di basso resta su E e F');
  assert.equal(player.includes("input.hit('KeyE', 'KeyF', 'Mouse0')"), false, 'il tasto sinistro non fa anche il colpo di basso');
});

console.log(`\n${passed} test sui colpi a distanza superati.`);
