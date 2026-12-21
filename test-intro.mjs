// Zona 0: quattro lezioni, uno stivale per lezione, TURBO dal secondo, basso e
// fondina alla consegna finale. Questi test coprono dati, sblocchi, salvataggio,
// modello, fisica del giocatore e i punti di aggancio in main.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  LEVELS, LEVEL_BLOCKS, INTRO_LEVELS, INTRO_LEVEL_COUNT, INTRO_BLOCK,
  NEW_START, ARCHIVE_START, NEW_LEVEL_COUNT,
} from './src/levels.js';
import {
  normalizeProgress, newGameProgress, levelLock, nextLevelIndex, completedNewCount,
  introComplete, introDoneCount, portalStatus, portalStatusText,
} from './src/progression.js';
import { canonicalProgress, validateProgress, buildSaveFile, parseSaveFile } from './src/savefile.js';
import { buildCat, setCatBoots, setCatBass } from './src/models.js';
import { Player } from './src/player.js';
import { World } from './src/world.js';
import { populate } from './src/entities.js';

let tests = 0;
function test(name, callback) { callback(); tests++; console.log(`ok ${tests} - ${name}`); }
const main = readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');
const uiSource = readFileSync(new URL('./src/ui.js', import.meta.url), 'utf8');
const done = (progress, level) => { progress.best[level.id] = { gems: 0, friends: 0, done: true }; };

test('quattro lezioni in fila, uno stivale ciascuna, senza amici né porte', () => {
  assert.equal(INTRO_LEVEL_COUNT, 4);
  assert.equal(INTRO_BLOCK.id, 'intro');
  assert.equal(INTRO_BLOCK.levels, INTRO_LEVELS);
  assert.deepEqual(INTRO_LEVELS.map((level) => level.id), ['intro-1', 'intro-2', 'intro-3', 'intro-4']);
  assert.deepEqual(INTRO_LEVELS.map((level) => level.tutorial), [true, true, true, true]);
  assert.deepEqual(INTRO_LEVELS.map((level) => level.levelInBlock), [1, 2, 3, 4]);
  assert.deepEqual(INTRO_LEVELS.map((level) => level.rules.boot), [1, 2, 3, 4]);
  assert.deepEqual(INTRO_LEVELS.map((level) => level.bootLine.length > 40), [true, true, true, true]);
  for (const level of INTRO_LEVELS) {
    assert.equal(level.blockIndex, -1);
    assert.equal(level.legacy, false);
    assert.equal(level.bossMap, false);
    assert.deepEqual(level.friends, []);
    assert.equal(level.minigame, null);
    assert.ok(level.chapter.startsWith('Lezione'));
    assert.ok(level.rules.bootAt > 0 && level.rules.bootAt <= 1, level.id);
    assert.ok(level.music.kit, level.id);
    assert.ok(level.atmosphere.weather, level.id);
    assert.ok(level.name && level.sub && level.intro && level.ruleName, level.id);
  }
});

test('la difficoltà cresce: più isole, più guardie, più trappole', () => {
  const islands = INTRO_LEVELS.map((level) => level.islands);
  const density = INTRO_LEVELS.map((level) => level.enemy.density);
  const traps = INTRO_LEVELS.map((level) => level.traps.length);
  for (let i = 1; i < INTRO_LEVELS.length; i++) {
    assert.ok(islands[i] > islands[i - 1], `isole non crescenti a ${INTRO_LEVELS[i].id}`);
    assert.ok(density[i] >= density[i - 1], `guardie non crescenti a ${INTRO_LEVELS[i].id}`);
    assert.ok(traps[i] >= traps[i - 1], `trappole non crescenti a ${INTRO_LEVELS[i].id}`);
  }
  assert.equal(INTRO_LEVELS[0].rules.noEnemies, true);
  assert.equal(INTRO_LEVELS[1].rules.noEnemies, true);
  assert.deepEqual(traps, [0, 0, 1, 2]);
  for (const level of INTRO_LEVELS) assert.equal(level.enemy.weak, 'charge');
});

test('le lezioni stanno davanti a tutto e non spostano i numeri delle zone', () => {
  assert.equal(NEW_START, 4);
  assert.equal(ARCHIVE_START, 54);
  assert.equal(NEW_LEVEL_COUNT, 50);
  assert.equal(LEVELS.length, 59);
  assert.equal(LEVELS.slice(0, 4).every((level) => level.tutorial === true), true);
  assert.equal(LEVELS[NEW_START].id, 'band-1');
  assert.equal(LEVELS[NEW_START].blockIndex, 0);
  assert.equal(LEVELS[ARCHIVE_START].legacy, true);
  assert.equal(LEVEL_BLOCKS.length, 10);
  for (const block of LEVEL_BLOCKS) assert.equal(block.levels.length, 5);
});

test('le lezioni si aprono una alla volta; la zona 1 aspetta la consegna', () => {
  const progress = newGameProgress();
  assert.equal(levelLock(0, progress).locked, false);
  assert.equal(levelLock(1, progress).locked, true);
  assert.equal(levelLock(1, progress).tutorial, true);
  assert.match(levelLock(1, progress).reason, /Scalzo nel cortile/);
  assert.equal(levelLock(NEW_START, progress).locked, true);
  assert.match(levelLock(NEW_START, progress).reason, /zona 0/i);
  for (let index = 0; index < INTRO_LEVEL_COUNT; index++) {
    assert.equal(levelLock(index, progress).locked, false, `lezione ${index + 1}`);
    done(progress, INTRO_LEVELS[index]);
  }
  assert.equal(introComplete(progress), true);
  assert.equal(introDoneCount(progress), 4);
  for (let index = NEW_START; index < NEW_START + 4; index++) {
    assert.equal(levelLock(index, progress).locked, false, `zona 1 tappa ${index}`);
  }
  assert.equal(levelLock(NEW_START + 4, progress).locked, true);
});

test('un salvataggio vecchio non si trova la zona 1 chiusa', () => {
  const old = normalizeProgress({ best: { 'band-2': { gems: 3, friends: 1, done: true } } });
  assert.equal(old.boots, 4);
  assert.deepEqual(old.kit, { bass: true, slices: true });
  assert.equal(introComplete(old), true);
  assert.equal(levelLock(NEW_START + 1, old).locked, false);
  const untouched = normalizeProgress(null);
  assert.equal(introComplete(untouched), false);
});

test('nextLevelIndex cuce zona 0 e zona 1 senza saltare la consegna', () => {
  const progress = newGameProgress();
  assert.equal(nextLevelIndex(0, progress), -1);
  done(progress, INTRO_LEVELS[0]);
  assert.equal(nextLevelIndex(0, progress), 1);
  done(progress, INTRO_LEVELS[1]);
  done(progress, INTRO_LEVELS[2]);
  assert.equal(nextLevelIndex(2, progress), 3);
  done(progress, INTRO_LEVELS[3]);
  assert.equal(nextLevelIndex(3, progress), NEW_START);
  assert.equal(completedNewCount(progress), 0);
});


/** Stessa formula di spawnBoot in main.js: serve a controllare dove finisce lo stivale. */
function spawnSlotOf(def, world) {
  const order = Math.max(0, Math.floor(Number(def.rules.boot) || 0));
  if (!order) return -1;
  const at = Math.min(1, Math.max(0, Number(def.rules.bootAt) || 0.8));
  return Math.min(world.path.length - 1, Math.max(0, Math.round(at * (world.path.length - 1))));
}

test('il portale della lezione resta chiuso finché lo stivale non è raccolto', () => {
  const def = INTRO_LEVELS[0];
  const locked = portalStatus(def, { bossesLeft: 0, friendsLeft: 0, collected: 0, gemGoal: 0, bootLeft: 1 });
  assert.equal(locked.ready, false);
  assert.equal(locked.bootLeft, 1);
  assert.match(portalStatusText(locked), /stivale/);
  const open = portalStatus(def, { bossesLeft: 0, friendsLeft: 0, collected: 0, gemGoal: 0, bootLeft: 0 });
  assert.equal(open.ready, true);
  assert.equal(portalStatusText(open), 'Portale aperto!');
  // Fuori dalla zona 0 il vincolo non esiste, anche se arriva bootLeft.
  const normal = portalStatus({ rules: {} }, { bossesLeft: 0, bootLeft: 1 });
  assert.equal(normal.ready, true);
  assert.equal(normal.bootLeft, 0);
});

test('partita nuova: Grisbino scalzo, senza basso e senza fondina', () => {
  const fresh = newGameProgress();
  assert.equal(fresh.boots, 0);
  assert.deepEqual(fresh.kit, { bass: false, slices: false });
  // Il campo assente vale come salvataggio vecchio, cioè gatto completo.
  const legacy = normalizeProgress({});
  assert.equal(legacy.boots, 4);
  assert.deepEqual(legacy.kit, { bass: true, slices: true });
  // Gli stivali seguono le lezioni completate, anche se il campo mente.
  const half = normalizeProgress({ boots: 1, best: { 'intro-1': { done: true }, 'intro-2': { done: true } } });
  assert.equal(half.boots, 2);
  assert.deepEqual(half.kit, { bass: false, slices: false });
  const cheater = normalizeProgress({ boots: 2, kit: { bass: true, slices: true } });
  assert.equal(cheater.boots, 2);
  assert.deepEqual(cheater.kit, { bass: false, slices: false });
});

test('stivali e consegna entrano nel salvataggio e vengono validati', () => {
  const progress = newGameProgress();
  const canonical = canonicalProgress(progress);
  assert.equal(canonical.boots, 0);
  assert.deepEqual(canonical.kit, { bass: false, slices: false });
  const text = buildSaveFile(progress, { date: new Date('2026-12-21T10:00:00Z') });
  const parsed = parseSaveFile(text);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.progress.boots, 0);
  assert.deepEqual(parsed.progress.kit, { bass: false, slices: false });
  assert.deepEqual(validateProgress(canonical), []);
  assert.match(validateProgress({ ...canonical, boots: 9 }).join(' '), /Stivali/);
  assert.match(validateProgress({ ...canonical, boots: 2, kit: { bass: true, slices: false } }).join(' '), /senza i quattro stivali/);
  // Sequenza delle lezioni: la quarta non può esistere senza la terza.
  const jump = { ...canonical, boots: 4, best: { 'intro-4': { gems: 0, friends: 0, done: true } } };
  assert.match(validateProgress(jump).join(' '), /senza la lezione precedente/);
});

test('il modello mostra le zampe nude e cambia stivali a runtime', () => {
  const bare = buildCat({ bootCount: 0, bass: false });
  assert.equal(bare.userData.bootCount, 0);
  assert.equal(bare.userData.feet.length, 4);
  assert.ok(bare.userData.feet.every((foot) => foot.bootGroup.visible === false && foot.pawGroup.visible === true));
  const full = buildCat({ bootCount: 4 });
  assert.ok(full.userData.feet.every((foot) => foot.bootGroup.visible === true && foot.pawGroup.visible === false));
  const cat = buildCat({ bootCount: 1 });
  assert.equal(setCatBoots(cat, 3), 3);
  assert.deepEqual(cat.userData.feet.map((foot) => foot.bootGroup.visible), [true, true, true, false]);
  assert.deepEqual(cat.userData.feet.map((foot) => foot.pawGroup.visible), [false, false, false, true]);
  assert.equal(setCatBoots(cat, 9), 4);
  // Basso: prima della consegna il prop non esiste, dopo si accende.
  const withBass = buildCat({ bootCount: 4, bass: true });
  assert.ok(withBass.userData.bass);
  assert.equal(setCatBass(withBass, false), false);
  assert.equal(withBass.userData.bass.visible, false);
  assert.equal(setCatBass(withBass, true), true);
  assert.equal(withBass.userData.bass.visible, true);
  assert.equal(setCatBass(bare, true), false);
});

const makeWorld = () => ({ start: new THREE.Vector3(0, 0, 0), boxes: [], killY: -20 });
const idleInput = (hits = []) => ({
  movement: () => ({ x: 0, y: 0 }),
  hit: (...codes) => codes.some((code) => hits.includes(code)),
  down: () => false,
});

test('il TURBO parte dal secondo stivale e il basso senza modello non c’è', () => {
  const bare = new Player(makeWorld(), { boots: 0, bass: false });
  assert.equal(bare.turbo, false);
  assert.equal(bare.hasBass, false);
  let events = bare.update(0.016, idleInput(['ShiftLeft', 'KeyE']), 0);
  assert.equal(events.charge, false);
  assert.equal(events.chargeBlocked, true);
  assert.equal(events.slap, false);
  assert.equal(events.slapBlocked, true);

  const one = new Player(makeWorld(), { boots: 1, bass: false });
  assert.equal(one.turbo, false);
  one.setBootCount(2);
  assert.equal(one.turbo, true);
  events = one.update(0.016, idleInput(['ShiftLeft']), 0);
  assert.equal(events.charge, true);
  assert.equal(events.chargeBlocked, undefined);

  const armed = new Player(makeWorld(), { boots: 4, bass: true });
  assert.equal(armed.turbo, true);
  assert.equal(armed.hasBass, true);
  events = armed.update(0.016, idleInput(['KeyE']), 0);
  assert.equal(events.slap, true);
  assert.equal(armed.setBass(false), false);
  events = armed.update(1, idleInput(['KeyE']), 0);
  assert.equal(events.slapBlocked, true);
});

test('main.js aggancia stivale, portale, fondina e consegna', () => {
  assert.match(main, /function spawnBoot\(def, rules\)/);
  assert.match(main, /g\.boot = new BootPickup\(/);
  assert.match(main, /collectBoot\(pickup\)/);
  assert.match(main, /progress\.boots = order;/);
  assert.match(main, /bootLeft: wanted > 0 && progress\.boots < wanted \? 1 : 0/);
  assert.match(main, /boots: progress\.boots, bass: progress\.kit\.bass/);
  assert.match(main, /progress\.kit\.slices !== true/);
  assert.match(main, /const gift = def\.tutorial === true && Number\(def\.levelInBlock\) === INTRO_LEVEL_COUNT/);
  assert.match(main, /progress\.kit = \{ bass: true, slices: true \};/);
  assert.match(main, /if \(events\.chargeBlocked\)/);
  assert.match(main, /if \(events\.slapBlocked\)/);
  assert.match(main, /INTRO_BLOCK\.name/);
  assert.match(main, /if \(g\.boot\) \{ g\.boot\.dispose\(g\); g\.boot = null; \}/);
});

test('il menu mostra la zona 0 sopra la mappa, senza toccare le dieci regioni', () => {
  assert.match(uiSource, /_buildIntroPanel\(progress, onPlay\)/);
  assert.match(uiSource, /Zona 0 · \$\{INTRO_BLOCK\.name\}/);
  assert.match(uiSource, /intro-lessons/);
  assert.match(uiSource, /this\.cards\.appendChild\(this\._buildIntroPanel\(progress, onPlay\)\);/);
});

test('i quattro livelli si costruiscono davvero e restano facili', () => {
  const buildGame = () => ({
    scene: new THREE.Scene(), gems: [], crates: [], enemies: [], friends: [], checkpoints: [],
    springs: [], doors: [], decor: [], relics: [], audio: { sfx() {} }, hintOnce() {},
  });
  INTRO_LEVELS.forEach((def) => {
    const world = new World(new THREE.Scene(), def, { lowPower: true });
    assert.equal(world.waterY, null, `${def.id}: acqua non prevista`);
    assert.ok(world.path.length >= 3, `${def.id}: percorso troppo corto`);
    const g = buildGame();
    g.world = world;
    populate(g, def, () => 0.5);
    // Le prime due lezioni sono senza guardie: niente danni, solo casse e stivali.
    const guards = g.enemies.filter((enemy) => !g.bosses.includes(enemy));
    if (def.rules.noEnemies) assert.equal(guards.length, 0, `${def.id}: guardie in una lezione tranquilla`);
    else assert.ok(guards.length >= 1, `${def.id}: lezione senza guardie`);
    // La prima lezione non ha guardiano: senza TURBO nessuno potrebbe batterlo.
    assert.equal(g.bosses.length, def.rules.skipBoss ? 0 : 1, `${def.id}: guardiano del portale inatteso`);
    if (!def.rules.noEnemies) assert.equal(def.enemy.weak, 'charge', `${def.id}: guardie non sensibili al TURBO`);
    // Lezione II: il TURBO arriva con il secondo stivale, prima dell'arena.
    if (def.rules.boot >= 2) assert.ok(def.rules.bootAt < 0.9, `${def.id}: stivale troppo tardi per il guardiano`);
    assert.ok(g.crates.length >= 1, `${def.id}: nessuna cassa da aprire`);
    assert.equal(g.friends.length, 0, `${def.id}: amici in una lezione`);
    assert.ok(g.gemTotal !== undefined);
    // Distanze: nessun buco più alto di un salto tra un tratto e il successivo.
    for (let i = 1; i < world.path.length; i++) {
      const rise = world.path[i].y - world.path[i - 1].y;
      assert.ok(rise <= 3.2, `${def.id}: dislivello ${rise.toFixed(2)} al tratto ${i}`);
    }
    const boot = spawnSlotOf(def, world);
    assert.ok(boot >= 0 && boot < world.path.length, `${def.id}: stivale fuori percorso`);
  });
});

console.log(`${tests} test sulla zona 0 superati.`);
