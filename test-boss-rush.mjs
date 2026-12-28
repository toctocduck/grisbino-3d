import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import { World } from './src/world.js';
import { portalStatus } from './src/progression.js';

import { BOSS_KINDS } from './src/boss-attacks.js';
import { FINAL_LEVEL } from './src/credits.js';
import { normalizeProgress } from './src/progression.js';
import { canonicalProgress } from './src/savefile.js';
import {
  BOSS_RUSH_TITLE, BOSS_RUSH_ZONE_ID, BOSS_RUSH_ZONE, BOSS_RUSH_LEVEL, BOSS_RUSH_BOSSES, BOSS_RUSH_DECK,
  BOSS_RUSH_MUTATORS, drawMutators, mutatorSummary, mutatorEffects, bossRushFoe,
  newBossRushRun, currentBoss, beginBoss, bossPoints, registerBossDown, nextBoss,
  bossTimeout, endBossRush, bossRushStatus, bossRushWon, bossRushUnlocked,
  normalizeBossRushRecord,
} from './src/boss-rush.js';

const read = (path) => readAll(new URL(path, import.meta.url));

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

test('la zona extra ha un nome, una posizione e sette boss veri', () => {
  assert.equal(BOSS_RUSH_ZONE_ID, 'bossrush');
  assert.ok(BOSS_RUSH_TITLE.length > 3);
  assert.equal(BOSS_RUSH_ZONE.id, BOSS_RUSH_ZONE_ID);
  assert.equal(BOSS_RUSH_ZONE.bonus, true);
  assert.ok(BOSS_RUSH_ZONE.x >= 0 && BOSS_RUSH_ZONE.y >= 0);
  assert.equal(BOSS_RUSH_BOSSES.length, 7);
  const names = BOSS_RUSH_BOSSES.map((boss) => boss.name);
  assert.equal(new Set(names).size, 7, 'due boss con lo stesso nome');
  for (const boss of BOSS_RUSH_BOSSES) {
    assert.ok(BOSS_KINDS.includes(boss.kind), `tipo di boss sconosciuto: ${boss.kind}`);
    assert.ok(Number.isInteger(boss.hp) && boss.hp >= 1, boss.name);
    assert.ok(Number.isInteger(boss.color), boss.name);
  }
  // La fila sale: nessun boss successivo è più facile del precedente.
  for (let i = 1; i < BOSS_RUSH_BOSSES.length; i++) {
    assert.ok(BOSS_RUSH_BOSSES[i].hp > BOSS_RUSH_BOSSES[i - 1].hp, `hp non crescente al boss ${i + 1}`);
  }
});

test('il mazzo dei mutatori è chiuso e ognuno ha effetti numerici', () => {
  assert.equal(BOSS_RUSH_DECK.length, 5);
  assert.equal(new Set(BOSS_RUSH_DECK.map((mutator) => mutator.id)).size, 5);
  assert.equal(BOSS_RUSH_MUTATORS, 3);
  for (const mutator of BOSS_RUSH_DECK) {
    assert.ok(mutator.name && mutator.blurb, mutator.id);
    assert.ok(Number(mutator.speed) >= 1, mutator.id);
    assert.ok(Number(mutator.hp) >= 0, mutator.id);
    assert.ok(Number(mutator.time) >= 0, mutator.id);
    assert.equal(typeof mutator.refill, 'boolean', mutator.id);
  }
});

test('i mutatori si pescano sempre uguali dallo stesso seme, mai uguali da semi vicini', () => {
  const first = drawMutators(1).map((mutator) => mutator.id);
  assert.deepEqual(drawMutators(1).map((mutator) => mutator.id), first, 'stesso seme, stessa mano');
  assert.equal(first.length, 3);
  assert.equal(new Set(first).size, 3, 'un mutatore pescato due volte');
  const hands = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const ids = drawMutators(seed).map((mutator) => mutator.id);
    assert.equal(ids.length, 3, `seme ${seed}`);
    assert.equal(new Set(ids).size, 3, `seme ${seed}: doppione`);
    for (const id of ids) assert.ok(BOSS_RUSH_DECK.some((mutator) => mutator.id === id), id);
    hands.add(ids.slice().sort().join('+'));
  }
  // Con venti tentativi le mani possibili sono dieci: almeno otto devono uscire.
  assert.ok(hands.size >= 8, `mani troppo ripetute: ${[...hands].join(' ')}`);
});

test('gli effetti dei mutatori si sommano senza sorprese', () => {
  const none = mutatorEffects([]);
  assert.deepEqual(none, { speed: 1, hp: 0, time: 0, refill: true });
  const turbo = BOSS_RUSH_DECK.find((mutator) => mutator.id === 'turbo');
  const corazza = BOSS_RUSH_DECK.find((mutator) => mutator.id === 'corazza');
  const combined = mutatorEffects([turbo, corazza, turbo]);
  assert.equal(combined.speed, 1.25 * 1.25);
  assert.equal(combined.hp, 2);
  assert.equal(combined.refill, true);
  const secco = BOSS_RUSH_DECK.find((mutator) => mutator.id === 'secco');
  assert.equal(mutatorEffects([secco]).refill, false);
  assert.match(mutatorSummary([corazza]), /Corazza: /);
  assert.match(mutatorSummary([]), /Nessun mutatore/);
});

test('il boss della fila prende cuori, velocità e cronometro dai mutatori', () => {
  const base = bossRushFoe(0, []);
  assert.equal(base.name, BOSS_RUSH_BOSSES[0].name);
  assert.equal(base.hp, BOSS_RUSH_BOSSES[0].hp);
  assert.equal(base.timeLimit, 0);
  const turbo = BOSS_RUSH_DECK.find((mutator) => mutator.id === 'turbo');
  const corazza = BOSS_RUSH_DECK.find((mutator) => mutator.id === 'corazza');
  const cronometro = BOSS_RUSH_DECK.find((mutator) => mutator.id === 'cronometro');
  const buffed = bossRushFoe(0, [turbo, corazza, cronometro]);
  assert.equal(buffed.hp, BOSS_RUSH_BOSSES[0].hp + 2);
  assert.ok(buffed.speed > base.speed);
  assert.equal(buffed.timeLimit, 120);
  // Indice fuori scala: si resta dentro la fila, mai un boss inesistente.
  assert.equal(bossRushFoe(99, []).name, BOSS_RUSH_BOSSES[6].name);
  assert.equal(bossRushFoe(-5, []).name, BOSS_RUSH_BOSSES[0].name);
});

test('la partita parte in attesa e il primo boss è SindaKa', () => {
  const run = newBossRushRun({ seed: 1 });
  assert.equal(run.phase, 'ready');
  assert.equal(run.index, 0);
  assert.equal(run.cleared, 0);
  assert.equal(run.score, 0);
  assert.equal(run.total, 7);
  assert.equal(run.mutators.length, 3);
  assert.equal(currentBoss(run).name, BOSS_RUSH_BOSSES[0].name);
  const fighting = beginBoss(run);
  assert.equal(fighting.phase, 'fight');
  assert.equal(fighting.bossTime, 0);
});

test('un boss cade una volta sola e paga i punti dell’indice e del tempo', () => {
  const run = beginBoss(newBossRushRun({ seed: 2 }));
  assert.equal(bossPoints(0, 0), 690);
  assert.ok(bossPoints(6, 0) > bossPoints(0, 0), 'il settimo deve pagare più del primo');
  assert.ok(bossPoints(0, 0) > bossPoints(0, 200), 'il tempo perso toglie punti');
  assert.ok(bossPoints(0, 9999) > 0, 'il bonus tempo non va mai sotto zero');
  const down = registerBossDown(run, 30);
  assert.equal(down.phase, 'cleared');
  assert.equal(down.cleared, 1);
  assert.ok(down.score > 0);
  assert.equal(down.lastPoints, down.score);
  // Doppio conteggio: la seconda chiamata non cambia niente.
  assert.equal(registerBossDown(down, 30).score, down.score);
  const next = nextBoss(down);
  assert.equal(next.index, 1);
  assert.equal(next.phase, 'fight');
  assert.equal(next.bossTime, 0);
});

test('sette boss battuti chiudono la gabbia con la vittoria', () => {
  let run = beginBoss(newBossRushRun({ seed: 3 }));
  for (let i = 0; i < 6; i++) {
    run = registerBossDown(run, 20);
    run = nextBoss(run);
    run = beginBoss(run);
  }
  assert.equal(run.cleared, 6);
  run = registerBossDown(run, 20);
  run = nextBoss(run);
  assert.equal(run.phase, 'over');
  const closed = endBossRush(run, 'won');
  assert.equal(closed.phase, 'over');
  assert.equal(closed.reason, 'won');
  assert.equal(bossRushWon(closed), true);
  assert.equal(currentBoss(closed), null);
  assert.equal(bossRushStatus(closed).number, 7);
});

test('ko e cronometro chiudono la partita senza vittoria', () => {
  const run = beginBoss(newBossRushRun({ seed: 4 }));
  const ko = endBossRush(run, 'ko');
  assert.equal(ko.phase, 'over');
  assert.equal(bossRushWon(ko), false);
  assert.equal(ko.reason, 'ko');
  // Chiusa una volta, la partita non si riapre.
  assert.equal(endBossRush(ko, 'won').reason, 'ko');
  const timed = bossTimeout(run);
  assert.equal(timed.phase, 'over');
  assert.equal(timed.reason, 'timeout');
  assert.equal(bossRushWon(timed), false);
  // Il cronometro non chiude una partita già chiusa o non ancora cominciata.
  assert.equal(bossTimeout(newBossRushRun({ seed: 4 })).phase, 'ready');
});

test('il riepilogo per l’interfaccia resta coerente a ogni passo', () => {
  const run = newBossRushRun({ seed: 5 });
  const status = bossRushStatus(run);
  assert.equal(status.number, 1);
  assert.equal(status.total, 7);
  assert.equal(status.name, BOSS_RUSH_BOSSES[0].name);
  assert.equal(status.phase, 'ready');
  const fighting = beginBoss(run);
  assert.equal(bossRushStatus(fighting).phase, 'fight');
  assert.equal(bossRushStatus(null).total, 7);
  assert.equal(bossRushStatus(null).number, 1);
});

test('la gabbia si apre solo con l’ultima tappa delle dieci zone fatta', () => {
  assert.equal(bossRushUnlocked(null), false);
  assert.equal(bossRushUnlocked({ best: {} }), false);
  assert.equal(bossRushUnlocked({ best: { 'band-5': { done: true } } }), false);
  assert.equal(bossRushUnlocked({ best: { [FINAL_LEVEL.id]: { done: true } } }), true);
  // Un salvataggio vero passa dalla normalizzazione senza perdere lo sblocco.
  const progress = normalizeProgress({ best: { [FINAL_LEVEL.id]: { gems: 0, friends: 0, done: true } } });
  assert.equal(bossRushUnlocked(progress), true);
});

test('il record non si gonfia e resta nel salvataggio esportato', () => {
  assert.deepEqual(normalizeBossRushRecord(null), { best: 0, cleared: 0, runs: 0 });
  assert.deepEqual(normalizeBossRushRecord({ best: -5, cleared: 99, runs: 'x' }), { best: 0, cleared: 7, runs: 0 });
  assert.deepEqual(normalizeBossRushRecord({ best: '5200', cleared: 3.7, runs: 12.9 }), { best: 5200, cleared: 3, runs: 12 });
  const progress = normalizeProgress({ bossrush: { best: 4200, cleared: 4, runs: 9 } });
  assert.deepEqual(progress.bossrush, { best: 4200, cleared: 4, runs: 9 });
  assert.deepEqual(canonicalProgress(progress).bossrush, { best: 4200, cleared: 4, runs: 9 });
});

test('pagina, stile e gioco hanno i pezzi della gabbia', () => {
  const html = read('./index.html');
  for (const id of ['bossrush', 'bossrush-title', 'bossrush-record', 'bossrush-mutators', 'btn-bossrush-start', 'btn-bossrush-close', 'bossrushover', 'bossrushover-body', 'btn-bossrushover-menu']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  const ui = read('./src/ui.js');
  assert.ok(ui.includes('openBossRush(') && ui.includes('renderBossRush(') && ui.includes('renderBossRushOver('));
  assert.ok(ui.includes("classes.push('bonus')"), 'la zona extra non si distingue sulla mappa');
  assert.ok(ui.includes("if (getMapRegion(regionId).bonus) { onBonus?.(regionId); return; }"), 'il clic sulla gabbia non apre il pannello');
  const main = read('./src/main.js');
  for (const piece of ['startBossRush', 'stepBossRush', 'finishBossRush', 'updateBossRush', 'spawnRushBoss', 'openBossRushPanel']) {
    assert.ok(main.includes(`function ${piece}`) || main.includes(piece), `main.js non conosce ${piece}`);
  }
  assert.ok(main.includes("g.mode === 'bossrush' ? stepBossRush : g.mode === 'daily' ? stepDaily : step"), 'il ciclo non gioca la gabbia');
  assert.ok(main.includes("new Boss(g, { kind: foe.kind"), 'il boss della fila non viene creato');
  // La mappa passa da api.playLevel, che a storia finita apre la scelta della
  // squadra e altrimenti entra dritto nel livello: la gabbia arriva lo stesso.
  assert.ok(main.includes("ui.renderMenu(progress, api.playLevel, api.launchMinigame, api.openBossRushPanel)"), 'la mappa non riceve il pannello della gabbia');
  // Il clic sulla gabbia deve sopravvivere al giro mappa → zona → mappa.
  assert.equal((ui.match(/this\.renderMenu\(progress, onPlay, onMinigame, onBonus\);/g) || []).length, 2, 'la mappa perde il clic sulla gabbia');
  assert.ok(main.includes('ui.showWorldMap(progress, launchLevel, launchMinigame, openBossRushPanel)'), 'la scorciatoia della mappa non conosce la gabbia');
  const css = read('./src/style.css');
  assert.ok(css.includes('.map-region.bonus'), 'manca lo stile della zona extra');
  assert.ok(css.includes('.bossrush-mutator'), 'mancano gli stili dei mutatori');
});

test('il primo boss si chiama SindaKa, con la K maiuscola e senza mestiere', () => {
  assert.equal(BOSS_RUSH_BOSSES[0].name, 'SindaKa');
  const levels = read('./src/levels.js');
  assert.ok(levels.includes("name: 'SindaKa'"), 'la tappa di Gossolombolo chiama ancora il boss col mestiere');
  assert.equal(levels.includes('SindaKa, la sindaca'), false, 'il nome vecchio è rimasto nella zona');
  const codex = read('./src/codex.js');
  assert.equal(codex.includes('SindaKa, la sindaca di Gossolombolo'), false, 'la scheda ripete ancora il nome vecchio');
  // La grafia con la K resta quella del libro: il nome compare già così.
  assert.ok(codex.includes('SindaKa amministra Gossolombolo'), 'la scheda ha perso il nome');
});

test('la gabbia è un ring: piazza, pedana e nessun muro', () => {
  assert.equal(BOSS_RUSH_LEVEL.ringArena, true);
  assert.equal(BOSS_RUSH_LEVEL.waveArena, false, 'la gabbia usa ancora i cunicoli delle ondate');
  const world = new World(new THREE.Scene(), BOSS_RUSH_LEVEL, {});
  assert.equal(world.walls.length, 0, 'il ring ha muri: torna a essere una gabbia');
  assert.equal(world.gates.length, 0, 'il ring ha cancelli di zona');
  assert.equal(world.platforms.length, 2, 'il ring deve essere due lastre, non un labirinto');
  assert.equal(world.arena.w, 34);
  assert.equal(world.arena.d, 34);
  assert.ok(world.arena.w >= 30 && world.arena.d >= 30, 'il boss non ha spazio per girare intorno');
  // Pedana a zero, piazza un gradino sotto: chi esce dal ring risale con un salto.
  assert.equal(world.groundAt(0, 0, 1), 0);
  assert.equal(Math.round(world.groundAt(24, 0, 0.5) * 10) / 10, -1.1);
  assert.ok(Math.abs(world.start.x) <= 17 && Math.abs(world.start.z) <= 17, 'si parte fuori dal ring');
  assert.ok(world.killY < -1.1, 'si muore cadendo dalla pedana alla piazza');
});

test('il primo boss che cade non chiude il gioco: nella gabbia non c è portale', () => {
  // Il crash era questo: LEVELS[-1].rules letto mentre il primo boss cadeva.
  assert.equal(portalStatus(undefined, { bossesLeft: 0, friendsLeft: 0, collected: 0, gemGoal: 0 }).ready, false);
  assert.equal(portalStatus(null).ready, false);
  // Un livello vero continua a funzionare come prima.
  const level = { rules: {} };
  assert.equal(portalStatus(level, { bossesLeft: 0, friendsLeft: 0, collected: 0, gemGoal: 0 }).ready, true);
  assert.equal(portalStatus(level, { bossesLeft: 2 }).ready, false);
  const main = read('./src/main.js');
  assert.ok(main.includes('const def = BOSS_RUSH_LEVEL;'), 'la gabbia non usa il livello del ring');
  assert.ok(main.includes("if (g.mode === 'waves' || g.mode === 'bossrush' || g.mode === 'daily') return { ready: false };"), 'il portale non è spento nelle modalità senza livello');
  assert.ok(main.includes("if (g.mode === 'bossrush' && g.rushRun?.refill !== false) g.refillAmmo();"), 'il boss abbattuto non ricarica nella gabbia');
  // La fila invece va avanti: caduto il primo, entra il secondo.
  let run = beginBoss(newBossRushRun({ seed: 6 }));
  run = registerBossDown(run, 12);
  assert.equal(run.phase, 'cleared');
  const next = nextBoss(run);
  assert.equal(next.index, 1);
  assert.equal(currentBoss(next).name, BOSS_RUSH_BOSSES[1].name);
});

console.log(`\n${passed} test sulla gabbia dei sette superati.`);
