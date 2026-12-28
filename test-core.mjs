import assert from 'node:assert/strict';
import { LEVELS, NEW_LEVELS, LEGACY_LEVELS, LEVEL_BLOCKS, NEW_LEVEL_COUNT, INTRO_LEVELS, INTRO_LEVEL_COUNT, NEW_START, ARCHIVE_START } from './src/levels.js';
import { normalizeProgress, levelLock, nextLevelIndex, completedNewCount, currentBlockIndex, portalStatus, portalStatusText, recordMinigameStart, recordMinigameResult } from './src/progression.js';
import { createMinigame, MINIGAMES } from './src/minigame-core.js';

let tests = 0;
function test(name, fn) { fn(); tests++; console.log(`ok ${tests} - ${name}`); }
const complete = (progress, level) => { progress.best[level.id] = { ...(progress.best[level.id] || {}), done: true }; };
const empty = () => normalizeProgress(null);

test('60 livelli totali: 5 lezioni, 50 nuovi e 5 originali', () => {
  assert.equal(INTRO_LEVEL_COUNT, 5);
  assert.equal(NEW_LEVEL_COUNT, 50);
  assert.equal(NEW_LEVELS.length, 50);
  assert.equal(LEGACY_LEVELS.length, 5);
  assert.equal(LEVELS.length, 60);
  assert.equal(NEW_START, 5);
  assert.equal(ARCHIVE_START, 55);
  assert.deepEqual(INTRO_LEVELS.map((l) => l.id), ['intro-1', 'intro-2', 'intro-3', 'intro-4', 'intro-5']);
  assert.deepEqual(LEGACY_LEVELS.map((l) => l.id), ['gossolombolo', 'carpaneto', 'pittolo', 'rapanui', 'marte']);
});

test('10 blocchi da cinque livelli, id e nomi nuovi univoci', () => {
  assert.equal(LEVEL_BLOCKS.length, 10);
  for (const block of LEVEL_BLOCKS) assert.equal(block.levels.length, 5);
  assert.equal(new Set(NEW_LEVELS.map((l) => l.id)).size, 50);
  assert.equal(new Set(NEW_LEVELS.map((l) => l.name)).size, 50);
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, 60);
});

test('titoli, sottotitoli e landmark corrispondono alle ambientazioni', () => {
  const band = LEVEL_BLOCKS[0].levels;
  const lodigiani = LEVEL_BLOCKS[1].levels;
  assert.equal(band[1].name, 'Furto a Borgotrebbia');
  assert.ok(band[1].intro.includes('Borgotrebbia'));
  assert.ok(band.every((level) => !level.name.includes('Lodigiani')));
  assert.equal(lodigiani[1].name, 'Il colpo a palazzo Lodigiani');
  assert.ok(!lodigiani[1].name.startsWith('Furto a '));
  assert.ok(lodigiani[1].sub.includes('magione'));
  assert.ok(lodigiani[1].intro.includes('palazzo Lodigiani'));
  assert.deepEqual(band[2].landmarks, ['hamburger', 'restaurant']);
  assert.deepEqual(band[4].landmarks, ['hamburger']);
  assert.ok(lodigiani.every((level) => level.landmarks.includes('mansion')));
  for (const level of band) {
    assert.equal(level.enemy.name, 'Guardia');
    assert.ok(!level.boss.name.includes('della band'));
  }
  for (const level of LEVELS) {
    assert.ok(Array.isArray(level.landmarks) && level.landmarks.length > 0, level.id);
    assert.ok(level.landmarks.length <= 4, level.id);
    assert.equal(new Set(level.landmarks).size, level.landmarks.length, level.id);
  }
});

test('personaggi e avversari citati dai titoli sono presenti nei dati del livello', () => {
  const byId = (id) => LEVELS.find((level) => level.id === id);
  assert.equal(byId('band-4').boss.kind, 'principal');
  assert.equal(byId('band-4').boss.name, 'Il preside');
  assert.equal(byId('sogni-2').enemy.kind, 'mantis');
  assert.equal(byId('sogni-2').boss.name, 'La mantide col rossetto');
  assert.equal(byId('natale-3').boss.name, 'Il Fantasma del Natale glassato');
  assert.equal(byId('sogni-4').boss.kind, 'tree');
  assert.equal(byId('torneo-4').enemy.kind, 'croc');
  assert.deepEqual(byId('natale-4').friends.map((friend) => friend.name), ['Joe', 'Susina']);
  assert.deepEqual(byId('carpaneto-4').friends.map((friend) => friend.name), ['Alex', 'Frate Ivan']);
  assert.equal(byId('finale-2').name, 'Il gioco di ChatGippitì');
  // I due titoli di Natale restano agganciati al film e al racconto: la
  // poltrona è «una» e il fantasma è quello «del Natale», non un glassato qualsiasi.
  assert.equal(byId('natale-4').name, 'Una poltrona per due pennuti');
  assert.equal(byId('natale-3').name, 'Il fantasma del Natale glassato');
  assert.ok(!/^La poltrona/.test(byId('natale-4').name), 'niente articolo determinativo: è il film');
  assert.ok(!/^Il fantasma glassato/.test(byId('natale-3').name), 'il titolo cita il racconto di Natale');
  assert.equal(byId('finale-2').friends[0].name, 'ChatGippitì');
});

test('ogni livello nuovo ha dati completi e amici validi', () => {
  for (const level of NEW_LEVELS) {
    assert.ok(level.id && level.name && level.sub && level.intro && level.ruleName, level.id);
    assert.ok(Number.isFinite(level.seed) && Number.isFinite(level.islands), level.id);
    assert.ok(level.friends.length >= 1 && level.friends.every((f) => f?.name && f?.line), level.id);
    assert.ok(level.enemy && level.boss && level.music, level.id);
    assert.equal(typeof level.rules, 'object');
  }
});

test('20 porte bonus solo nei livelli 2 e 4', () => {
  const doors = NEW_LEVELS.filter((l) => l.minigame);
  assert.equal(doors.length, 20);
  assert.ok(doors.every((l) => l.levelInBlock === 2 || l.levelInBlock === 4));
  assert.ok(NEW_LEVELS.filter((l) => !l.minigame).every((l) => l.levelInBlock !== 2 && l.levelInBlock !== 4));
  for (const block of LEVEL_BLOCKS) {
    assert.ok(block.levels[1].minigame && block.levels[3].minigame);
    assert.equal(block.levels.filter((l) => l.minigame).length, 2);
  }
});

test('rotazione dei sette minigiochi: 3/3/3/3/3/3/2 e tier 1-3', () => {
  const doors = NEW_LEVELS.filter((l) => l.minigame).map((l) => l.minigame);
  const types = Object.keys(MINIGAMES);
  assert.equal(types.length, 7, 'sette minigiochi diversi in rotazione');
  const counts = {};
  for (const type of types) counts[type] = 0;
  doors.forEach((door, index) => {
    counts[door.type]++;
    assert.equal(door.type, types[index % types.length]);
    assert.equal(door.tier, Math.floor(index / types.length) + 1);
  });
  assert.deepEqual(counts, { quick: 3, bomb: 3, air: 3, catch: 3, echo: 3, shell: 3, tug: 2 });
  assert.equal(doors.at(-1).tier, 3);
});

test('quinti livelli boss e meccaniche speciali presenti', () => {
  for (const block of LEVEL_BLOCKS) assert.notEqual(block.levels[4].rules.skipBoss, true, block.id);
  assert.equal(LEVEL_BLOCKS[5].levels[4].rules.bossCount, 3);
  assert.ok(LEVEL_BLOCKS[6].levels.slice(0, 4).every((l) => l.rules.skipBoss && l.rules.gemGoal > 0));
  assert.equal(LEVEL_BLOCKS[6].levels[4].rules.skipBoss, false);
  assert.ok(LEVEL_BLOCKS[2].levels.every((l) => l.rules.movingPlatforms));
  assert.ok(LEVEL_BLOCKS[4].levels.every((l) => l.rules.timeLimit > 0));
  assert.ok(LEVEL_BLOCKS[7].levels.every((l) => l.rules.wind > 0));
  assert.ok(LEVEL_BLOCKS[8].levels.every((l) => l.rules.crumblingPlatforms));
});

test('migrazione preserva il vecchio salvataggio e deduplica gli amici', () => {
  const old = { best: { gossolombolo: { done: true, score: 123 } }, friends: ['Alex', 'Alex', 4], muted: true };
  const progress = normalizeProgress(old);
  assert.equal(progress.version, 3);
  assert.deepEqual(progress.collectibles, {});
  assert.equal(progress.best.gossolombolo.score, 123);
  assert.deepEqual(progress.friends, ['Alex']);
  assert.equal(progress.muted, true);
  assert.deepEqual(progress.minigames, {});
  assert.deepEqual(progress.bonus, {});
  assert.deepEqual(normalizeProgress([]).friends, []);
});

test('i contenuti usano sbobba e il vecchio nome nei salvataggi viene migrato', () => {
  assert.ok(!/sbur/i.test(JSON.stringify(LEVELS)));
  assert.ok(!/sbur/i.test(JSON.stringify(MINIGAMES)));
  const progress = normalizeProgress({ friends: ['Sburzia', 'Sbvrzia', 'Sbobburza', 'Alex'] });
  assert.deepEqual(progress.friends, ['Sbobburza', 'Alex'], 'i due nomi vecchi finiscono nello stesso amico');
});

test('il vecchio Majin Magi diventa Brisé nei salvataggi, senza doppioni', () => {
  assert.ok(!/Majin/i.test(JSON.stringify(LEVELS)));
  const progress = normalizeProgress({ friends: ['Majin Magi', 'Alex'] });
  assert.deepEqual(progress.friends, ['Brisé', 'Alex']);
  assert.deepEqual(normalizeProgress({ friends: ['Majin Magi', 'Majin Magi', 'Brisé'] }).friends, ['Brisé']);
});

test('dopo la zona 0 si apre una tappa alla volta, non quattro su cinque', () => {
  const progress = empty();
  for (const level of INTRO_LEVELS) complete(progress, level);
  assert.equal(levelLock(NEW_START, progress).locked, false);
  for (let i = 1; i < 5; i++) {
    const lock = levelLock(NEW_START + i, progress);
    assert.equal(lock.locked, true, `tappa ${i + 1} già aperta`);
    assert.match(lock.reason, /tappa precedente|Prima/);
  }
  // Ogni tappa chiusa apre soltanto quella dopo.
  for (let i = 0; i < 4; i++) {
    complete(progress, NEW_LEVELS[i]);
    assert.equal(levelLock(NEW_START + i + 1, progress).locked, false, `tappa ${i + 2} non aperta`);
    if (i < 3) assert.equal(levelLock(NEW_START + i + 2, progress).locked, true, `tappa ${i + 3} aperta troppo presto`);
  }
  assert.deepEqual(levelLock(NEW_START + 4, progress), { locked: false, reason: '' });
});

test('blocco successivo richiede il quinto livello precedente', () => {
  const progress = empty();
  for (const level of INTRO_LEVELS) complete(progress, level);
  assert.equal(levelLock(NEW_START + 5, progress).locked, true);
  for (let i = 0; i < 4; i++) complete(progress, NEW_LEVELS[i]);
  assert.equal(levelLock(NEW_START + 5, progress).locked, true);
  complete(progress, NEW_LEVELS[4]);
  assert.equal(levelLock(NEW_START + 5, progress).locked, false);
  assert.equal(levelLock(NEW_START + 9, progress).locked, true);
});

test('il requisito originale di Marte resta basato su cinque amici', () => {
  const progress = empty();
  const marte = LEVELS.length - 1;
  assert.equal(LEVELS[marte].id, 'marte');
  assert.equal(levelLock(marte, progress).locked, true);
  progress.friends = ['A', 'B', 'C', 'D', 'E'];
  assert.equal(levelLock(marte, progress).locked, false);
});

test('nextLevelIndex salta i bloccati e non mescola Archivio e avventura', () => {
  const fresh = empty();
  // Zona 0: ogni lezione apre la successiva solo quando è completata.
  assert.equal(nextLevelIndex(0, fresh), -1);
  const progress = empty();
  complete(progress, INTRO_LEVELS[0]);
  assert.equal(nextLevelIndex(0, progress), 1);
  complete(progress, INTRO_LEVELS[1]);
  assert.equal(nextLevelIndex(1, progress), 2);
  complete(progress, INTRO_LEVELS[2]);
  assert.equal(nextLevelIndex(2, progress), 3);
  complete(progress, INTRO_LEVELS[3]);
  assert.equal(nextLevelIndex(3, progress), 4);
  complete(progress, INTRO_LEVELS[4]);
  assert.equal(nextLevelIndex(4, progress), NEW_START);
  for (let i = 0; i < 4; i++) complete(progress, NEW_LEVELS[i]);
  assert.equal(nextLevelIndex(NEW_START + 3, progress), NEW_START + 4);
  complete(progress, NEW_LEVELS[4]);
  assert.equal(nextLevelIndex(NEW_START + 4, progress), NEW_START + 5);
  assert.equal(nextLevelIndex(NEW_START + 49, progress), -1);
  assert.equal(nextLevelIndex(ARCHIVE_START, progress), ARCHIVE_START + 1);
});

test('contatori di progressione corretti', () => {
  const progress = empty();
  assert.equal(completedNewCount(progress), 0);
  assert.equal(currentBlockIndex(progress), 0);
  for (const level of NEW_LEVELS.slice(0, 5)) complete(progress, level);
  assert.equal(completedNewCount(progress), 5);
  assert.equal(currentBlockIndex(progress), 1);
  for (const level of NEW_LEVELS) complete(progress, level);
  assert.equal(completedNewCount(progress), 50);
  assert.equal(currentBlockIndex(progress), 9);
});

test('Duello lampo: vittoria dopo due round e punteggio', () => {
  const game = createMinigame('quick', 1, 42);
  const winRound = () => {
    let guard = 0;
    while (game.phase === 'wait' && guard++ < 200) game.update(0.05, {});
    assert.equal(game.phase, 'go');
    game.update(0.016, { action: true });
    assert.equal(game.phase, 'roundEnd');
    game.update(1, {});
  };
  winRound();
  assert.equal(game.playerWins, 1);
  winRound();
  assert.equal(game.done, true);
  assert.equal(game.won, true);
  assert.ok(game.score > 500);
});

test('Duello lampo: due partenze anticipate fanno perdere', () => {
  const game = createMinigame('quick', 2, 7);
  for (let round = 0; round < 2; round++) {
    game.update(0.016, { action: true });
    assert.equal(game.cpuWins, round + 1);
    game.update(1.1, {});
  }
  assert.equal(game.done, true);
  assert.equal(game.won, false);
});

test('Rally Sbobba-bombe: respinta dal corpo, punti e vittoria a cinque', () => {
  const game = createMinigame('bomb', 1, 11);
  game.serveTimer = 0;
  game.ball = { x: game.playerX, y: 265, vx: 0, vy: 200, r: 11 };
  // Nessun tasto: la racchetta è il gatto, quindi basta essere lì.
  game.update(0.016, {});
  assert.equal(game.rally, 1);
  assert.ok(game.ball.vy < 0);
  game.ball = { x: 320, y: 41, vx: 0, vy: -200, r: 11 };
  game.update(0.016, {});
  assert.equal(game.playerPoints, 1);
  game.playerPoints = 4;
  game.serveTimer = 0;
  game.ball = { x: 320, y: 41, vx: 0, vy: -200, r: 11 };
  game.update(0.016, {});
  assert.equal(game.done, true);
  assert.equal(game.won, true);
});

test('Rally Sbobba-bombe: cinque errori fanno perdere', () => {
  const game = createMinigame('bomb', 1, 11);
  game.cpuPoints = 4;
  game.serveTimer = 0;
  // Bomba lontana dal corpo: passa sotto il gatto e la CPU fa punto.
  game.playerX = 120;
  game.ball = { x: 520, y: 330, vx: 0, vy: 200, r: 11 };
  for (let frame = 0; frame < 12 && !game.done; frame++) game.update(1 / 60, {});
  assert.equal(game.cpuPoints, 5);
  assert.equal(game.done, true);
  assert.equal(game.won, false);
});

test('Volo radente: salto, ostacolo basso e sbarramento da abbassarsi', () => {
  const jump = createMinigame('air', 1, 5);
  jump.spawnTimer = 999;
  jump.update(0.016, { jump: true });
  assert.equal(jump.onGround, false);
  assert.ok(jump.vy < 0);

  const duck = createMinigame('air', 1, 5);
  duck.spawnTimer = 999;
  duck.obstacles = [{ type: 'bar', x: 90, y: 190, w: 32, h: 58, dead: false }];
  duck.update(0.001, { duck: true });
  assert.equal(duck.lives, 3);
  duck.obstacles = [{ type: 'bar', x: 90, y: 190, w: 32, h: 58, dead: false }];
  duck.invuln = 0;
  duck.update(0.001, {});
  assert.equal(duck.lives, 2);
});

test('Volo radente: fette, traguardo e sconfitta', () => {
  const game = createMinigame('air', 1, 5);
  game.spawnTimer = 999;
  game.obstacles = [{ type: 'gem', x: 90, y: 248, w: 22, h: 22, dead: false }];
  game.update(0.001, {});
  assert.equal(game.gems, 1);
  game.distance = game.target;
  game.update(0.016, {});
  assert.equal(game.done, true);
  assert.equal(game.won, true);

  const loss = createMinigame('air', 1, 5);
  loss.spawnTimer = 999;
  loss.lives = 1;
  loss.obstacles = [{ type: 'rock', x: 90, y: 244, w: 30, h: 36, dead: false }];
  loss.update(0.001, {});
  assert.equal(loss.done, true);
  assert.equal(loss.won, false);
});

test('factory valida tipo e seed deterministico', () => {
  assert.throws(() => createMinigame('unknown'), /sconosciuto/);
  const a = createMinigame('quick', 1, 123);
  const b = createMinigame('quick', 1, 123);
  assert.equal(a.timer, b.timer);
});

test('portale: boss multipli, amici obbligatori e obiettivo fette', () => {
  const def = { rules: { bossCount: 2, requireFriends: true, gemGoal: 35 } };
  let status = portalStatus(def, { bossesLeft: 2, friendsLeft: 2, collected: 10, gemGoal: 35 });
  assert.deepEqual(status, { ready: false, bossesLeft: 2, friendsLeft: 2, gemsLeft: 25, gemGoal: 35, bootLeft: 0, tutorialLeft: 0 });
  assert.match(portalStatusText(status), /2 boss/);
  status = portalStatus(def, { bossesLeft: 0, friendsLeft: 0, collected: 35, gemGoal: 35 });
  assert.equal(status.ready, true);
  assert.equal(portalStatusText(status), 'Portale aperto!');
});

test('portale: messaggio esplicito su cosa manca, con invito a salvare', () => {
  const text = (state) => portalStatusText(portalStatus({ rules: { requireFriends: true } }, state));
  assert.equal(text({ bossesLeft: 0, friendsLeft: 1, collected: 0, gemGoal: 0 }), 'Portale chiuso: ancora 1 amico da salvare!');
  assert.equal(text({ bossesLeft: 0, friendsLeft: 3, collected: 0, gemGoal: 0 }), 'Portale chiuso: ancora 3 amici da salvare!');
  assert.equal(text({ bossesLeft: 1, friendsLeft: 0, collected: 0, gemGoal: 0 }), 'Portale chiuso: ancora 1 boss da battere!');
  assert.equal(text({ bossesLeft: 0, friendsLeft: 0, collected: 2, gemGoal: 5 }), 'Portale chiuso: ancora 3 fette-indizio da raccogliere!');
  assert.equal(text({ bossesLeft: 2, friendsLeft: 1, collected: 0, gemGoal: 1 }),
    'Portale chiuso: ancora 1 amico da salvare, ancora 2 boss da battere, ancora 1 fetta-indizio da raccogliere!');
  assert.equal(text({ bossesLeft: 0, friendsLeft: 0, collected: 5, gemGoal: 5 }), 'Portale aperto!');
});

test('portale: le prove aperte tengono chiusa la lezione, boss amichevoli esclusi', () => {
  const def = { rules: {} };
  const open = portalStatus(def, { bossesLeft: 0, friendsLeft: 0, collected: 0, gemGoal: 0, tutorialLeft: 1 });
  assert.equal(open.ready, false, 'un obiettivo ancora aperto non apre il portale');
  assert.match(portalStatusText(open), /ancora le prove della lezione/);
  assert.equal(portalStatus(def, { bossesLeft: 0, friendsLeft: 0, collected: 0, gemGoal: 0, tutorialLeft: 0 }).ready, true);
});

test('portale: skipBoss esclude i boss ma non gli indizi', () => {
  const def = { rules: { skipBoss: true, gemGoal: 20 } };
  assert.equal(portalStatus(def, { bossesLeft: 4, friendsLeft: 0, collected: 19, gemGoal: 20 }).ready, false);
  assert.equal(portalStatus(def, { bossesLeft: 4, friendsLeft: 0, collected: 20, gemGoal: 20 }).ready, true);
});

test('minigiochi: una sola ricompensa per porta, in fette e non in cuori', () => {
  const progress = empty();
  const first = NEW_LEVELS.find((l) => l.minigame).minigame;
  const second = NEW_LEVELS.filter((l) => l.minigame)[1].minigame;
  const third = NEW_LEVELS.filter((l) => l.minigame)[2].minigame;
  assert.equal(progress.maxHearts, 7, 'le sette vite del gatto');
  assert.equal(recordMinigameStart(progress, first).plays, 1);
  let reward = recordMinigameResult(progress, first, { won: true, score: 100 });
  assert.equal(reward.firstWin, true);
  assert.equal(reward.heartGained, false);
  assert.equal(reward.pizza, 25 * first.tier);
  assert.equal(progress.maxHearts, 7, 'il minigioco non allunga la vita');
  reward = recordMinigameResult(progress, first, { won: true, score: 200 });
  assert.equal(reward.firstWin, false);
  assert.equal(reward.pizza, 0);
  assert.equal(progress.minigames[first.id].best, 200);
  recordMinigameResult(progress, second, { won: true, score: 100 });
  assert.equal(progress.maxHearts, 7);
  reward = recordMinigameResult(progress, third, { won: true, score: 100 });
  assert.equal(reward.heartGained, false);
  assert.equal(progress.maxHearts, 7);
  assert.equal(reward.firstWin, true);
});

test('minigiochi: una sconfitta registra il punteggio senza ricompensa', () => {
  const progress = empty();
  const door = NEW_LEVELS.find((l) => l.minigame).minigame;
  recordMinigameStart(progress, door);
  const reward = recordMinigameResult(progress, door, { won: false, score: 90 });
  assert.equal(reward.firstWin, false);
  assert.equal(reward.pizza, 0);
  assert.equal(progress.maxHearts, 7);
  assert.equal(progress.minigames[door.id].best, 90);
  assert.equal(progress.minigames[door.id].won, false);
});

test('testi nuovi brevi e istruzioni touch complete', () => {
  for (const level of NEW_LEVELS) {
    assert.ok(level.intro.length <= 140, `${level.id}: intro troppo lunga`);
    assert.ok(level.sub.length <= 48, `${level.id}: sottotitolo troppo lungo`);
    assert.ok(level.ruleName.length <= 40, `${level.id}: regola troppo lunga`);
    for (const friend of level.friends) assert.ok(friend.line.length <= 90, `${level.id}: dialogo troppo lungo`);
  }
  for (const meta of Object.values(MINIGAMES)) {
    assert.ok(meta.help.length <= 150);
    assert.ok(meta.touchHelp.length <= 150);
    assert.doesNotMatch(meta.touchHelp, /Spazio|A\/D|\bW\b|\bE\b/);
  }
});

console.log(`\n${tests} test superati.`);
