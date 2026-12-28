// Zona 0: quattro lezioni, uno stivale per lezione, TURBO dal secondo, basso e
// fondina alla consegna finale. Questi test coprono dati, sblocchi, salvataggio,
// modello, fisica del giocatore e i punti di aggancio in main.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readAll } from './test-source.mjs';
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
import { bootSlotFor, bootsShownFor, bootsAfterPickup, bootStageLabel, applyDreamMood } from './src/intro.js';
import { dreamUniforms, DREAM_FRAGMENT, setDreamStyle } from './src/dream.js';
import { buildBoot, BOOT_PIECES } from './src/models.js';

let tests = 0;
function test(name, callback) { callback(); tests++; console.log(`ok ${tests} - ${name}`); }
const main = readAll(new URL('./src/main.js', import.meta.url));
const uiSource = readAll(new URL('./src/ui.js', import.meta.url));
const done = (progress, level) => { progress.best[level.id] = { gems: 0, friends: 0, done: true }; };

test('cinque lezioni in fila, quattro stivali e una prova generale senza regalo', () => {
  assert.equal(INTRO_LEVEL_COUNT, 5);
  assert.equal(INTRO_BLOCK.id, 'intro');
  assert.equal(INTRO_BLOCK.levels, INTRO_LEVELS);
  assert.deepEqual(INTRO_LEVELS.map((level) => level.id), ['intro-1', 'intro-2', 'intro-3', 'intro-4', 'intro-5']);
  assert.deepEqual(INTRO_LEVELS.map((level) => level.tutorial), [true, true, true, true, true]);
  assert.deepEqual(INTRO_LEVELS.map((level) => level.levelInBlock), [1, 2, 3, 4, 5]);
  // Quattro stivali nelle prime quattro lezioni, nessuno nella quinta.
  assert.deepEqual(INTRO_LEVELS.map((level) => Number(level.rules.boot) || 0), [1, 2, 3, 4, 0]);
  assert.deepEqual(INTRO_LEVELS.slice(0, 4).map((level) => level.bootLine.length > 40), [true, true, true, true]);
  assert.equal(INTRO_LEVELS[4].bootLine, undefined, 'la prova generale non regala stivali');
  for (const level of INTRO_LEVELS) {
    assert.equal(level.blockIndex, -1);
    assert.equal(level.legacy, false);
    assert.equal(level.bossMap, false);
    assert.deepEqual(level.friends, []);
    assert.equal(level.minigame, null);
    assert.ok(level.chapter.startsWith('Lezione'));
    // Lo stivale sta sull'ultima piattaforma prima del portale, non a meta strada.
    if (level.rules.boot) assert.equal(level.rules.bootAt, 'last', `${level.id}: stivale non sull'ultima piattaforma`);
    // Il sogno è uno dei quattro modi dello shader: il quinto riusa il primo.
    assert.ok(level.dream && level.dream.mode >= 0 && level.dream.mode <= 3, `${level.id}: sogno mancante`);
    assert.ok(level.music.kit, level.id);
    assert.ok(level.atmosphere.weather, level.id);
    assert.ok(level.name && level.sub && level.intro && level.ruleName, level.id);
  }
  // La quinta è il palco: boss amichevole e invincibile, niente nemici di trama.
  const trial = INTRO_LEVELS[4];
  assert.equal(trial.rules.noEnemies, true);
  assert.equal(trial.rules.skipBoss, undefined, 'la prova generale ha il suo boss');
  assert.equal(trial.boss.kind, 'mago');
  assert.equal(trial.boss.name, 'Marie Antoine');
  assert.equal(trial.boss.harmless, true, 'il boss di prova non fa danno');
  assert.equal(trial.boss.invincible, true, 'il boss di prova non si abbatte');
  assert.equal(trial.music.variant, 4, 'la quinta lezione usa la variazione boss');
});

test('la difficoltà cresce: più isole, più guardie, più trappole', () => {
  const islands = INTRO_LEVELS.map((level) => level.islands);
  const guarded = INTRO_LEVELS.filter((level) => level.rules.noEnemies !== true);
  const density = guarded.map((level) => level.enemy.density);
  const traps = INTRO_LEVELS.map((level) => level.traps.length);
  for (let i = 1; i < INTRO_LEVELS.length; i++) {
    assert.ok(islands[i] > islands[i - 1], `isole non crescenti a ${INTRO_LEVELS[i].id}`);
  }
  // Le trappole crescono fino alla quarta; la quinta è un palco e non ne ha.
  for (let i = 1; i < 4; i++) {
    assert.ok(traps[i] >= traps[i - 1], `trappole non crescenti a ${INTRO_LEVELS[i].id}`);
  }
  for (let i = 1; i < density.length; i++) {
    assert.ok(density[i] >= density[i - 1], `guardie non crescenti a ${guarded[i].id}`);
  }
  assert.equal(INTRO_LEVELS[0].rules.noEnemies, true);
  assert.equal(INTRO_LEVELS[1].rules.noEnemies, true);
  // La quinta non ha trappole: è un palco, non un sentiero.
  assert.deepEqual(traps, [0, 0, 1, 2, 0]);
  for (const level of INTRO_LEVELS) assert.equal(level.enemy.weak, 'charge');
  // Nel cortile delle prove le guardie le genera la lezione, non il generatore.
  assert.equal(INTRO_LEVELS[4].rules.noEnemies, true);
});

test('le lezioni stanno davanti a tutto e non spostano i numeri delle zone', () => {
  assert.equal(NEW_START, 5);
  assert.equal(ARCHIVE_START, 55);
  assert.equal(NEW_LEVEL_COUNT, 50);
  assert.equal(LEVELS.length, 60);
  assert.equal(LEVELS.slice(0, 5).every((level) => level.tutorial === true), true);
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
  assert.equal(introDoneCount(progress), 5);
  // Dopo la zona 0 si apre solo la tappa 1: le altre arrivano una alla volta.
  assert.equal(levelLock(NEW_START, progress).locked, false);
  for (let index = NEW_START + 1; index < NEW_START + 5; index++) {
    assert.equal(levelLock(index, progress).locked, true, `zona 1 tappa ${index} aperta`);
  }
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
  assert.equal(nextLevelIndex(3, progress), 4);
  done(progress, INTRO_LEVELS[4]);
  assert.equal(nextLevelIndex(4, progress), NEW_START);
  assert.equal(completedNewCount(progress), 0);
});


/** Dove finisce lo stivale: l'ultima piattaforma del sentiero, prima dell'arena. */
const spawnSlotOf = (def, world) => bootSlotFor(def.rules, world.path.length);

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
  assert.match(main, /boots: bootsShownFor\(def, progress\), bass: progress\.kit\.bass/);
  assert.match(main, /g\.player\?\.setBootCount\(bootsAfterPickup\(def, progress, order\)\)/);
  assert.match(main, /const gate = g\.getPortalStatus\(\);/);
  assert.match(main, /const slot = bootSlotFor\(rules, path\.length\);/);
  assert.match(main, /applyDreamMood\(def\);/);
  assert.match(main, /progress\.kit\.slices !== true/);
  // La consegna arriva alla quarta lezione, non all'ultima: la quinta prova
  // proprio il basso e la fondina.
  assert.match(main, /const gift = def\.tutorial === true && Number\(def\.levelInBlock\) === GIFT_LESSON/);
  assert.match(main, /import \{ LEVELS, GIFT_LESSON \} from '\.\/levels\.js';/);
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
    if (def.water) assert.ok(world.waterY !== null, `${def.id}: acqua annunciata ma assente`);
    else assert.equal(world.waterY, null, `${def.id}: acqua non prevista`);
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
    // Lo stivale è sempre sull'ultimo tratto, cioè dopo le guardie e prima
    // dell'arena: il TURBO serve a battere il guardiano, quindi arriva prima.
    assert.equal(spawnSlotOf(def, world), world.path.length - 1, `${def.id}: stivale non sull'ultimo tratto`);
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

test('all’inizio di ogni lezione gli stivali addosso sono N-1', () => {
  const fresh = newGameProgress();
  // Partita appena cominciata: nessuna lezione fatta, nessuno stivale addosso.
  assert.deepEqual(INTRO_LEVELS.map((def) => bootsShownFor(def, fresh)), [0, 0, 0, 0, 0]);
  // Percorso normale: chi ha finito le lezioni precedenti ne porta N-1.
  const walked = { boots: 3 };
  assert.deepEqual(INTRO_LEVELS.map((def) => bootsShownFor(def, walked)), [0, 1, 2, 3, 3]);
  // Profilo vecchio o codice che dà tutti gli stivali: fino alla quarta la
  // lezione resta scalza, la quinta si gioca con tutti e quattro.
  assert.deepEqual(INTRO_LEVELS.map((def) => bootsShownFor(def, { boots: 4 })), [0, 1, 2, 3, 4]);
  // Dopo la raccolta la lezione N ne mostra N. La quinta non ne dà: resta a 4.
  const withBoot = INTRO_LEVELS.slice(0, 4);
  assert.deepEqual(withBoot.map((def) => bootsAfterPickup(def, fresh, def.rules.boot)), [1, 2, 3, 4]);
  assert.deepEqual(withBoot.map((def) => bootsAfterPickup(def, { boots: 4 }, def.rules.boot)), [1, 2, 3, 4]);
  assert.equal(bootsAfterPickup(INTRO_LEVELS[4], { boots: 3 }, 1), 4);
  // Fuori dalla zona 0 il conteggio resta quello del salvataggio.
  const normal = { rules: {}, levelInBlock: 3 };
  assert.equal(bootsShownFor(normal, { boots: 2 }), 2);
  assert.equal(bootsAfterPickup(normal, { boots: 2 }, 1), 2);
  assert.deepEqual([0, 1, 2, 3, 4].map(bootStageLabel), [
    'Scalzo',
    'Uno stivale: per ora è solo moda',
    'Due stivali: TURBO attivo',
    'Tre stivali: manca un piede',
    'Quattro stivali: completo',
  ]);
});

test('cinque lezioni, cinque ambientazioni diverse', () => {
  const keys = (def) => [def.sky.join('-'), def.fog, def.grass, def.earth, def.props.join('+'), def.atmosphere.weather, def.atmosphere.hemi].join('|');
  const seen = new Set();
  for (const def of INTRO_LEVELS) {
    const key = keys(def);
    assert.equal(seen.has(key), false, `${def.id} ha la stessa ambientazione di un’altra lezione`);
    seen.add(key);
    assert.ok(def.dream.name && def.dream.id, `${def.id}: sogno senza nome`);
    assert.ok(def.dream.amount > 0 && def.dream.amount <= 1, `${def.id}: intensità del sogno fuori scala`);
    assert.ok(def.dream.glow > 0 && def.dream.glow <= 1.5, `${def.id}: luce del sogno fuori scala`);
    assert.equal('wave' in def.dream, false, `${def.id}: la vecchia onda dei vertici è ancora nei dati`);
    assert.ok(Number.isInteger(def.dream.tint), `${def.id}: tinta mancante`);
  }
  assert.deepEqual(INTRO_LEVELS.map((def) => def.dream.mode), [0, 1, 2, 3, 0]);
  assert.deepEqual(INTRO_LEVELS.map((def) => def.dream.id),
    ['cortile-pastello', 'giardino-mezzanotte', 'serra-zucchero', 'cielo-sogno', 'cortile-prove']);
  // Solo la quarta ha il mare di lavanda sotto le isole.
  assert.deepEqual(INTRO_LEVELS.map((def) => def.water !== null), [false, false, false, true, false]);
});

test('il sogno si accende sulla lezione e si spegne fuori dalla zona 0', () => {
  const normal = { id: 'band-1', tutorial: false };
  assert.equal(applyDreamMood(normal).amount, 0);
  assert.equal(dreamUniforms.uDreamAmount.value, 0);
  for (const def of INTRO_LEVELS) {
    const applied = applyDreamMood(def);
    assert.equal(applied.mode, def.dream.mode, def.id);
    assert.equal(dreamUniforms.uDreamAmount.value, def.dream.amount, def.id);
    assert.equal(dreamUniforms.uDreamGlow.value, def.dream.glow, def.id);
    assert.deepEqual(
      [dreamUniforms.uDreamTint.value.x, dreamUniforms.uDreamTint.value.y, dreamUniforms.uDreamTint.value.z],
      [((def.dream.tint >> 16) & 255) / 255, ((def.dream.tint >> 8) & 255) / 255, (def.dream.tint & 255) / 255],
      def.id,
    );
    // La luce cresce con il ricordo, non è un numero a caso; il sogno resta
    // fermo, quindi non c'è nessuna ampiezza da verificare.
    assert.ok(dreamUniforms.uDreamGlow.value > 0, def.id);
  }
  setDreamStyle(null);
  assert.equal(dreamUniforms.uDreamAmount.value, 0);
});

test('lo stivale è lo stesso modello addosso e a terra', () => {
  const boot = buildBoot();
  assert.equal(boot.children.length, BOOT_PIECES);
  assert.equal(boot.isGroup, true);
  // Un pezzo con la suola di colore diverso: la sagoma non è un blocco unico.
  const materials = boot.children.map((piece) => piece.material);
  assert.ok(new Set(materials).size >= 3, 'stivale troppo monocromo');
  const cat = buildCat({ bootCount: 2 });
  const worn = cat.userData.feet[0].bootGroup;
  assert.equal(worn.children.length, BOOT_PIECES);
  // Quattro modelli: scalzo, uno, due, tre stivali visibili.
  const counts = [0, 1, 2, 3, 4].map((n) => buildCat({ bootCount: n }).userData.feet.filter((foot) => foot.bootGroup.visible).length);
  assert.deepEqual(counts, [0, 1, 2, 3, 4]);
});

test('il posizionamento dello stivale accetta anche una frazione', () => {
  assert.equal(bootSlotFor({ bootAt: 'last' }, 6), 5);
  assert.equal(bootSlotFor({}, 6), 5);
  assert.equal(bootSlotFor({ bootAt: 0.5 }, 6), 3);
  assert.equal(bootSlotFor({ bootAt: 0.05 }, 6), 0);
  assert.equal(bootSlotFor({ bootAt: 'last' }, 0), -1);
  assert.equal(bootSlotFor({ bootAt: 9 }, 6), 5);
});

console.log(`${tests} test sulla zona 0 superati.`);
