import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import { Player, LIFE_HEALTH } from './src/player.js';
import { ROBOT_CHARGE } from './src/avatar.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));
const makeWorld = () => ({ start: new THREE.Vector3(0, 0, 0), boxes: [], killY: -20 });
const fresh = (options) => new Player(makeWorld(), options);
// L'invulnerabilità dopo un colpo dura 1.6s: nei test si azzera per colpire a raffica.
const hit = (player) => { player.invuln = 0; return player.hurt(5, 0); };

test('i cuori sono le vite e la barra è la salute della vita in corso', () => {
  assert.equal(LIFE_HEALTH, 3);
  const player = fresh();
  assert.equal(player.hpMax, 7, 'Grisbino comincia con sette vite');
  assert.equal(player.hp, 7);
  assert.equal(player.healthMax, LIFE_HEALTH, 'la barra vale tre punti, non le sette vite');
  assert.equal(player.health, player.healthMax);
  assert.notEqual(player.hpMax, player.healthMax, 'vite e barra non sono lo stesso numero');
  // La barra è una regola, non un parametro: tre punti e basta.
  assert.equal(player.applySpecies('Grisbino').charge, LIFE_HEALTH);
  // La specie decide i cuori: i gatti sette, gli altri amici tre, i robot una carica.
  const cat = fresh();
  assert.equal(cat.applySpecies('Brisé').lives, 7);
  assert.equal(cat.applySpecies('Paolone').lives, 7);
  assert.equal(cat.applySpecies('Luca').lives, 3);
  assert.equal(cat.applySpecies('ChatGippitì').robot, true);
});

test('tre colpi nella stessa vita: la barra scende, i cuori restano', () => {
  const player = fresh();
  assert.equal(hit(player), true);
  assert.equal(player.health, 2);
  assert.equal(player.hp, 7, 'un colpo non costa un cuore');
  assert.equal(hit(player), true);
  assert.equal(player.health, 1);
  assert.equal(player.hp, 7);
  assert.equal(player.lifeLost, false);
});

test('barra a zero: si perde un cuore, la barra torna piena e si continua', () => {
  const player = fresh();
  hit(player); hit(player); hit(player);
  assert.equal(player.health, player.healthMax, 'la barra riparte piena sulla vita nuova');
  assert.equal(player.hp, 6, 'un cuore in meno');
  assert.equal(player.lifeLost, true);
  // Con altre vite in piedi la barra vuota non esiste più: si riempie subito.
  assert.ok(player.hp > 0 && player.health > 0);
});

test('la vita persa si annuncia una volta sola', () => {
  const player = fresh();
  hit(player); hit(player); hit(player);
  assert.equal(player.consumeLifeLost(), true);
  assert.equal(player.consumeLifeLost(), false, 'il cartello non deve ripetersi a ogni frame');
  assert.equal(player.lifeLost, false);
});

test('sette vite per tre punti: ventuno colpi prima di restare a secco', () => {
  const player = fresh();
  let blows = 0;
  while (player.hp > 0) {
    hit(player);
    blows++;
    if (blows > 40) break;
  }
  assert.equal(blows, 7 * LIFE_HEALTH);
  assert.equal(player.hp, 0);
  assert.equal(player.health, 0, 'sull\'ultima vita la barra resta vuota: la morte la gestisce main');
});

test('la caduta costa la vita intera e riporta la barra piena', () => {
  const player = fresh({ hpMax: 5 });
  player.health = 1;
  assert.equal(player.loseLife(), 4);
  assert.equal(player.hp, 4);
  assert.equal(player.health, player.healthMax, 'si riparte con la barra piena');
  assert.equal(player.lifeLost, true);
});

test('loseLife sull\'ultima vita lascia la barra vuota', () => {
  const player = fresh({ hpMax: 1 });
  assert.equal(player.loseLife(), 0);
  assert.equal(player.health, 0);
  assert.equal(player.heal(), 0, 'senza vite la cura non ha niente da riempire');
});

test('heal ricarica la barra e non tocca i cuori', () => {
  const player = fresh();
  hit(player); hit(player);
  const lives = player.hp;
  assert.equal(player.health, 1);
  assert.equal(player.heal(), player.healthMax);
  assert.equal(player.hp, lives, 'le vite non tornano con la cura');
});

test('invulnerabilità, scudo e modalità dio non consumano salute', () => {
  const player = fresh();
  player.invuln = 0;
  player.hurt(5, 0);
  assert.equal(player.health, 2);
  // Il secondo colpo arriva dentro l'invulnerabilità: non toglie niente.
  assert.equal(player.hurt(5, 0), false);
  assert.equal(player.health, 2);
  player.invuln = 0; player.shielded = true;
  assert.equal(player.hurt(5, 0), false);
  assert.equal(player.health, 2);
  player.shielded = false; player.godMode = true;
  assert.equal(player.hurt(5, 0), false);
  assert.equal(player.health, 2);
  player.loseLife();
  assert.equal(player.hp, 7, 'in modalità dio non si perdono nemmeno le vite');
});

test('il cambio avatar azzera la barra sulla vita nuova', () => {
  const calls = [];
  const player = fresh({ onHurt: () => calls.push('hurt') });
  hit(player); hit(player); hit(player);
  assert.deepEqual(calls, ['hurt', 'hurt', 'hurt']);
  player.hp = 2; player.hpMax = 3;
  assert.equal(player.heal(), player.healthMax);
  assert.equal(player.health, 3);
  assert.equal(player.hp, 2);
});

test('main legge la barra, non i cuori, per il cartellino e per il HUD', () => {
  const main = read('./src/main.js');
  assert.match(main, /hp:\s*g\.player\.health,\s*hpMax:\s*g\.player\.healthMax/, 'cartellino sopra la testa');
  const hudCalls = main.match(/hp:\s*player\.hp, hpMax: player\.hpMax, health: player\.health, healthMax: player\.healthMax/g) || [];
  assert.ok(hudCalls.length >= 2, 'HUD aggiornato sia in zona sia nelle ondate');
  assert.match(main, /announceLifeLost\(player\);\s*if \(player\.hp <= 0\) handleDeath\(\)/);
  assert.match(main, /announceLifeLost\(player\);\s*if \(player\.hp <= 0\) wavesHeroDown\(\)/);
  assert.match(main, /player\.loseLife\(\); audio\.sfx\('hurt'\)/, 'la caduta costa una vita');
  assert.match(main, /if \(player\.hp <= 0\) handleDeath\(\); else player\.respawn\(\)/);
  assert.match(main, /player\.applySpecies\(reserve\.name, hearts\)/, 'il compagno entra con le vite della sua specie e barra piena');
});

test('checkpoint e pranzo del Gattone curano la barra', () => {
  assert.match(read('./src/entities.js'), /g\.player\.spawn\.copy\(this\.pos\).*g\.player\.heal\(\)/);
  const cheats = read('./src/cheats.js');
  assert.match(cheats, /ctx\.player\.heal\(\)/);
  assert.doesNotMatch(cheats, /hp = hpMax/, 'il pranzo non deve restituire le vite');
});

test('il HUD mostra le due cose separate: cuori sopra, barra sotto', () => {
  const ui = read('./src/ui.js');
  assert.match(ui, /this\._setHearts\(state\.hp, state\.hpMax, robot\)/);
  assert.match(ui, /this\._setHealth\(state\.health, state\.healthMax\)/);
  assert.match(ui, /Salute della vita in corso/);
  assert.match(ui, /Vite rimaste/);
  const css = read('./src/style.css');
  assert.match(css, /#hud \.health \.pip/);
  assert.match(css, /#hud \.health\[data-tone="empty"\]/, 'barra vuota con stile proprio');
});

test('i robot non perdono cuori: si scarica la carica', () => {
  const player = fresh();
  const info = player.applySpecies('ChatGippitì');
  assert.deepEqual(info, { lives: 1, charge: LIFE_HEALTH, robot: true });
  assert.equal(player.hp, 1, 'una sola vita, che i colpi non spendono');
  assert.equal(player.health, LIFE_HEALTH, 'la barra del robot ha i punti di una barra, non quattro');
  hit(player);
  assert.equal(player.health, LIFE_HEALTH - 1);
  assert.equal(player.hp, 1, 'immune: la vita del robot non scende');
  assert.equal(player.chargeStall, 0, 'con carica residua resta operativo');
  hit(player); hit(player);
  assert.equal(player.health, 0, 'la terza botta svuota la batteria');
  assert.equal(player.hp, 1, 'e non lo uccide');
  assert.equal(player.chargeStall, 5, 'si spegne per cinque secondi');
});

test('carica a zero: cinque secondi da fermo, poi si riparte pieni', () => {
  const player = fresh();
  player.applySpecies('ChatGippitì');
  const run = { movement: () => ({ x: 1, y: 0 }), hit: () => false, down: () => false };
  for (let i = 0; i < LIFE_HEALTH; i++) hit(player);
  assert.equal(player.chargeStall, 5);
  const x0 = player.p.x;
  // Un secondo di levetta a destra: il robot è spento e non si sposta.
  for (let i = 0; i < 10; i++) player.update(0.1, run, 0);
  assert.ok(Math.abs(player.p.x - x0) < 0.001, 'da spento non deve muoversi');
  assert.ok(player.chargeStall > 3.9 && player.chargeStall < 4.1);
  assert.equal(player.health, 0, 'la batteria si riempie solo alla fine');
  // Altri quattro secondi e passa lo stallo: carica piena e comandi di nuovo attivi.
  for (let i = 0; i < 41; i++) player.update(0.1, run, 0);
  assert.equal(player.chargeStall, 0);
  assert.equal(player.health, player.healthMax, 'ricarica completa');
  player.update(0.1, run, 0);
  assert.ok(Math.abs(player.p.x - x0) > 0.01, 'finito lo stallo il robot riparte');
});

test('un robot che cade si spegne e non respawna', () => {
  const player = fresh();
  player.applySpecies('ChatGippitì');
  assert.equal(player.loseLife(), 0, 'la caduta costa la vita singola del robot');
  assert.equal(player.hp, 0);
  assert.equal(player.health, 0);
  assert.equal(player.heal(), 0, 'senza vita la cura non riempie niente');
  assert.equal(player.lifeLost, true);
  // Un gatto nella stessa situazione riparte con la barra piena.
  const cat = fresh();
  cat.hurt(1, 0); cat.hurt(1, 0); cat.hurt(1, 0);
  assert.equal(cat.loseLife(), 6);
  assert.equal(cat.health, cat.healthMax);
});

test('le specie arrivano fino a main: gatti, amici e robot', () => {
  const main = read('./src/main.js');
  // Fra le tappe si porta una vita in più, mai oltre il massimo della specie;
  // all'ingresso in zona si riparte con la dotazione piena.
  assert.ok(main.includes("nextLevelLives(carriedFor(null), 'Grisbino', { fresh: zone.reset })"), 'ingresso in zona di Grisbino');
  assert.ok(main.includes("g.player.applySpecies('Grisbino', grisbinoLives);"), 'Grisbino entra con le vite trasportate');
  assert.ok(main.includes("nextLevelLives(carriedFor(character.name), character.name, { fresh: zone.reset })"), 'anche l’amico in campo trasporta le vite');
  assert.ok(main.includes('g.zoneLives = g.player ? { name: g.zoneAvatar'), 'la tappa chiusa registra le vite rimaste');
  assert.equal(main.includes('zoneHp'), false, 'la tappa non deve ereditare i cuori persi');
  assert.match(main, /g\.player\.applySpecies\(result\.next, livesFor\(result\.next\)\)/, 'anche il comando nell’arena segue la specie');
  assert.match(main, /const spent = entryUsedAvatars\(\[\.\.\.g\.usedAvatars, \.\.\.g\.fallenAvatars\]\);/);
  assert.match(main, /deathOutcome\(availableFriends\(\), spent, cagedFriends\(\)\)/);
  assert.match(main, /if \(fallenNow && isRobot\(fallenNow\)\)/, 'il robot caduto va annunciato');
  const hud = main.match(/robot: player\.robot, stall: player\.chargeStall, stallMax: player\.stallMax/g) || [];
  assert.equal(hud.length, 4, 'HUD con la carica in zona, nelle ondate, nella gabbia e nella corsa del giorno');
});

test('gli altri gatti hanno sette vite ma una barra da due punti', () => {
  const player = fresh();
  const info = player.applySpecies('Brisé');
  assert.equal(info.lives, 7, 'sette vite anche per Brisé');
  assert.equal(info.charge, 2, 'ma la barra vale due punti: mezza vita per colpo');
  player.invuln = 0;
  assert.equal(player.hurt(5, 0), true);
  assert.equal(player.health, 1, 'un colpo normale toglie mezza vita');
  assert.equal(player.hp, 7, 'senza toccare i cuori');
  player.invuln = 0;
  assert.equal(player.hurt(5, 0, 2), true);
  assert.equal(player.hp, 6, 'un colpo da boss toglie la vita intera');
  // Paolone è un gatto come Brisé; gli amici non gatti restano a tre punti.
  assert.equal(player.applySpecies('Paolone').charge, 2);
  assert.equal(fresh().applySpecies('Luca').charge, 3);
  assert.equal(fresh().applySpecies('Grisbino').charge, 3, 'Grisbino resta il più solido');
});

test('il robot in ricarica non è un bersaglio: torna visibile solo se si muove', () => {
  const player = fresh();
  player.applySpecies('ChatGippitì');
  const run = { movement: () => ({ x: 1, y: 0 }), hit: () => false, down: () => false };
  const idle = { movement: () => ({ x: 0, y: 0 }), hit: () => false, down: () => false };
  for (let i = 0; i < LIFE_HEALTH; i++) { player.invuln = 0; player.hurt(5, 0); }
  assert.equal(player.chargeStall, 5);
  assert.equal(player.untargetable, true, 'spento: i nemici lo perdono di vista');
  player.invuln = 0;
  assert.equal(player.hurt(5, 0), false, 'da spento non prende colpi');
  // Carica piena e fermo nel punto in cui si era spento: ancora invisibile.
  for (let i = 0; i < 60; i++) player.update(0.1, idle, 0);
  assert.equal(player.chargeStall, 0);
  assert.equal(player.untargetable, true, 'fermo dov’era non viene individuato');
  player.invuln = 0;
  assert.equal(player.hurt(5, 0, 2), false, 'e non prende nemmeno i colpi dei boss');
  // Appena si muove davvero, torna individuabile e i colpi tornano a fare male.
  for (let i = 0; i < 20; i++) player.update(0.1, run, 0);
  assert.equal(player.untargetable, false, 'ripartito: torna visibile');
  player.invuln = 0;
  assert.equal(player.hurt(5, 0), true);
  // Un colpo che manda in stallo riaccende l'invisibilità.
  assert.equal(player.untargetable, player.chargeStall > 0);
});

test('il robot nel HUD sostituisce i cuori con la barra di carica', () => {
  const ui = read('./src/ui.js');
  assert.match(ui, /if \(robot\) this\._setCharge\(state\.health, state\.healthMax, state\.stall, state\.stallMax\)/);
  assert.match(ui, /Carica: \$\{percent\} per cento, \$\{current\} su \$\{max\}/);
  assert.match(ui, /Ricarica: \$\{percent\} per cento, \$\{seconds\} secondi al pieno/);
  // La ricarica va nel verso del telefono: la percentuale sale col tempo.
  assert.match(ui, /\(full - remaining\) \/ full/);
  assert.match(ui, /hudIcon\('battery'/);
  const css = read('./src/style.css');
  assert.match(css, /#hud \.hp\.robot \.hearts/, 'i cuori spariscono');
  assert.match(css, /#hud \.charge-fill/);
  assert.match(css, /#hud \.charge \.charge-battery/, 'la batteria sta accanto alla barra');
});

test('i compagni CPU seguono la specie: gatti sette, altri tre, robot a carica', () => {
  const allies = read('./src/allies.js');
  assert.match(allies, /this\.hpMax = this\.robot \? 1 : livesFor\(this\.name\)/);
  assert.match(allies, /this\.healthMax = this\.robot \? ROBOT_CHARGE : LIFE_HEALTH/);
  assert.match(allies, /this\.stall = ROBOT_STALL/);
});

test('una barra della salute intera vale un cuore, per il robot come per i gatti', () => {
  // La carica del robot è lunga quanto una barra: un cuore, cioè la sua vita.
  assert.equal(ROBOT_CHARGE, LIFE_HEALTH, 'la carica non è un numero a caso');
  const ally = read('./src/allies.js');
  assert.match(ally, /this\.hp = Math\.max\(0, this\.hp - 1\)/, 'il compagno perde un cuore solo a barra vuota');
  assert.match(ally, /if \(this\.health <= 0\) this\.loseHeart\(g\)/, 'il colpo consuma la barra, non il cuore');
  const main = read('./src/main.js');
  assert.match(main, /ally\.hurt\(g, 1\)/, 'un contatto vale un punto di barra');
});

console.log(`\n${passed} test superati`);
