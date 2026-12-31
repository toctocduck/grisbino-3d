// Duello Mandello: regole, comandi, CPU, combattente e pannello.
//
// Cinque prove distinte: la regola pura (chi entra, chi è aperto, chi vince),
// i due canali di comando separati, la CPU che avanza e colpisce, il
// combattente che muore e sparisce dopo tre secondi, e il pannello vero con un
// DOM finto, cioè il giro completo clic → squadre → arena → via.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { install } from './test-dom.mjs';
import { LEVELS, LEVEL_BLOCKS } from './src/levels.js';
import {
  CORPSE_SECONDS, DUEL_HEALTH, DUEL_SIZE, DUEL_DIFFICULTIES, RING_OUT, duelArenas,
  duelArenaDef, duelArenaIsRing, duelControlsText, duelDefaultArena, duelDifficulty,
  duelIntroScript, duelPromote, duelRoster, duelSlotState, duelSplit, duelTeamAdd,
  duelTeamForCpu, duelTeamRandom, duelTeamRandomFill, duelTeamReady, duelTeamRemove,
  DUEL_BOARDS, duelTeamSquad, duelUsesSplit, duelWinner, duelWinScript, outOfRing,
} from './src/duel.js';
import { CpuPad } from './src/duel-cpu.js';
import { DuelPad, connectedPads, padActions, padStick } from './src/duel-input.js';
import { DuelFighter } from './src/duel-fighter.js';
import * as THREE from 'three';
import { World } from './src/world.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };
const read = (path) => readAll(new URL(path, import.meta.url));

/* ---------- i dati di prova ---------- */

// Una tappa con boss completata e una no: il salvataggio dice chi è aperto.
const bossLevel = LEVELS.findIndex((level, index) => level.boss?.name && index > 0);
const otherBoss = LEVELS.findIndex((level, index) => level.boss?.name && index > bossLevel && level.boss.name !== LEVELS[bossLevel].boss.name);
const PROGRESS = {
  friends: ['Alex', 'Joe', 'Tom'],
  best: { [LEVELS[bossLevel].id]: { done: true } },
};

const scene = { add() {}, remove() {} };
const world = {
  boxes: [], killY: -20, start: new THREE.Vector3(0, 0, 0),
  groundAt: () => 0, slipScaleAt: () => 1, iceAt: () => false, blockedAt: () => false,
};

/* ---------- la regola, senza pagina ---------- */

test('il roster è Grisbino, gli amici liberati e i boss già battuti', () => {
  const roster = duelRoster(PROGRESS);
  assert.equal(roster[0].name, 'Grisbino');
  for (const name of PROGRESS.friends) assert.ok(roster.some((card) => card.name === name), `manca ${name}`);
  assert.ok(roster.some((card) => card.name === LEVELS[bossLevel].boss.name), 'manca il boss già battuto');
  const names = roster.map((card) => card.name);
  assert.equal(new Set(names).size, names.length, 'un nome due volte nel roster');
  assert.ok(!roster.some((card) => card.name === 'Paolone' && !PROGRESS.friends.includes('Paolone')), 'entra un amico non liberato');
});

test('un boss non battuto non sale sul ring, e Grisbino c’è sempre', () => {
  assert.ok(otherBoss > 0, 'serve una seconda tappa col boss');
  const roster = duelRoster(PROGRESS).map((card) => card.name);
  assert.ok(!roster.includes(LEVELS[otherBoss].boss.name), 'entra un boss mai battuto');
  assert.deepEqual(duelRoster({}).map((card) => card.name), ['Grisbino']);
  assert.deepEqual(duelRoster(null).map((card) => card.name), ['Grisbino']);
});

test('le arene: quella dei boss sempre aperta, le tappe solo se completate', () => {
  const arenas = duelArenas(PROGRESS);
  assert.equal(arenas[0].index, duelDefaultArena());
  assert.equal(arenas[0].locked, false, 'l’arena dei boss si apre anche senza la zona bonus');
  const done = arenas.find((arena) => arena.index === bossLevel);
  assert.equal(done.locked, false, 'la tappa completata resta chiusa');
  const closed = arenas.filter((arena) => arena.index >= 0 && arena.locked).length;
  assert.ok(closed > 0, 'nessuna arena chiusa: il lucchetto non esiste');
  assert.ok(arenas.every((arena) => Array.isArray(arena.sky) && arena.sky.length === 2), 'manca il cielo della miniatura');
  assert.equal(duelArenas({}).filter((arena) => !arena.locked).length, 1, 'a partita nuova si apre solo la gabbia');
});

test('la squadra: fino a cinque, mai due volte lo stesso nome', () => {
  const roster = duelRoster(PROGRESS);
  let team = [];
  for (const name of ['Grisbino', 'Alex', 'Joe', 'Tom', 'Grisbino']) team = duelTeamAdd(team, name, roster);
  assert.deepEqual(team, ['Grisbino', 'Alex', 'Joe', 'Tom']);
  const full = ['Grisbino', 'Alex', 'Joe', 'Tom', dietro(roster, ['Grisbino', 'Alex', 'Joe', 'Tom'])];
  assert.equal(duelTeamSquad(full).length, DUEL_SIZE);
  assert.equal(duelTeamAdd(full, 'Luca', roster).length, DUEL_SIZE, 'il sesto posto non esiste');
  assert.deepEqual(duelTeamRemove(team, 'Joe'), ['Grisbino', 'Alex', 'Tom']);
  assert.equal(duelTeamReady([]), false);
  assert.equal(duelTeamReady(['Grisbino']), true);
});

function dietro(roster, presi) {
  return roster.map((card) => card.name).find((name) => !presi.includes(name)) || 'Nessuno';
}

test('la carta «?» pesca solo nomi liberi, e la CPU evita i nomi umani', () => {
  const roster = duelRoster(PROGRESS);
  let team = ['Grisbino'];
  for (let i = 0; i < 10; i++) team = duelTeamRandom(team, roster);
  assert.equal(team.length, DUEL_SIZE);
  assert.equal(new Set(team).size, team.length);
  const cpu = duelTeamForCpu(roster, ['Grisbino', 'Alex'], () => 0.5);
  assert.ok(!cpu.includes('Grisbino'));
  assert.ok(!cpu.includes('Alex'));
  assert.equal(cpu.length, Math.min(DUEL_SIZE, roster.length - 2));
  const empty = duelTeamRandomFill([], roster, () => 0.1);
  assert.equal(empty.length, Math.min(DUEL_SIZE, roster.length));
});

test('il vincitore è chi ha ancora qualcuno, e senza avversari non c’è partita', () => {
  assert.equal(duelWinner({ alive: true, bench: [] }, { alive: true, bench: [] }), null);
  assert.equal(duelWinner({ alive: true, bench: [] }, { alive: false, bench: [] }), 'a');
  assert.equal(duelWinner({ alive: false, bench: ['Joe'] }, { alive: false, bench: [] }), 'a');
  assert.equal(duelWinner({ alive: false, bench: [] }, { alive: false, bench: [] }), null);
  assert.equal(duelWinner(null, { alive: true, bench: [] }), 'b');
});

test('lo schermo si divide in due colonne esatte, anche con pixel dispari', () => {
  const even = duelSplit(1920, 1080);
  assert.deepEqual([even.left.width, even.right.width], [960, 960]);
  assert.equal(even.left.aspect, 960 / 1080);
  const odd = duelSplit(101, 50);
  assert.deepEqual([odd.left.x, odd.right.x, odd.left.width, odd.right.width], [0, 50, 50, 51]);
  assert.equal(odd.left.width + odd.right.width, 101, 'un pixel perso');
  const tiny = duelSplit(1, 1);
  assert.ok(tiny.left.width >= 1 && tiny.right.width >= 1);
});

test('i comandi raccontano chi usa cosa, con zero, uno o due pad', () => {
  assert.match(duelControlsText({ pads: 0, mode: 'cpu' }), /WASD/);
  assert.match(duelControlsText({ pads: 1, mode: 'pvp' }), /frecce/);
  assert.match(duelControlsText({ pads: 2, mode: 'pvp' }), /pad 1.*pad 2/);
  for (const id of Object.keys(DUEL_DIFFICULTIES)) assert.equal(duelDifficulty(id).id, id);
  assert.equal(duelDifficulty('inesistente').id, 'normale');
  assert.ok(DUEL_DIFFICULTIES.duro.attack < DUEL_DIFFICULTIES.facile.attack, 'il duro deve colpire più spesso');
});

test('la regia d’apertura ha una battuta per lato e il cartello VS', () => {
  const script = duelIntroScript({ a: { team: ['Grisbino', 'Alex'] }, b: { team: ['Joe'] } });
  assert.equal(script.beats.length, 2);
  assert.deepEqual(script.beats.map((beat) => beat.side), ['a', 'b']);
  assert.equal(script.beats[0].name, 'Grisbino');
  assert.ok(script.beats.every((beat) => beat.text.length > 20), 'battuta troppo corta');
  assert.equal(script.vs.label, 'VS');
  const again = duelIntroScript({ a: { team: ['Grisbino', 'Alex'] }, b: { team: ['Joe'] } });
  assert.deepEqual(again, script, 'la regia non è ripetibile');
  assert.notDeepEqual(duelIntroScript({ a: { team: ['Tom'] }, b: { team: ['Joe'] } }).beats, script.beats);
});

test('la frase del vincitore cambia col vincitore e non è mai vuota', () => {
  const one = duelWinScript({ name: 'Alex', team: ['Alex', 'Joe'] });
  assert.equal(one.name, 'Alex');
  assert.ok(one.text.length > 20);
  assert.deepEqual(duelWinScript({ name: 'Alex', team: ['Alex', 'Joe'] }).text, one.text);
  assert.notEqual(duelWinScript({ name: 'Tom', team: ['Tom'] }).text, one.text);
});

test('chi esce lascia il posto al primo della panchina', () => {
  const promo = duelPromote({ bench: ['Joe', 'Tom'] });
  assert.equal(promo.next, 'Joe');
  assert.deepEqual(promo.bench, ['Tom']);
  assert.equal(promo.empty, false);
  assert.equal(duelPromote({ bench: [] }).next, null);
  assert.equal(duelPromote(null).next, null);
  const side = { name: 'Alex', alive: true, bench: ['Joe'] };
  assert.equal(duelSlotState(side, 'Alex'), 'active');
  assert.equal(duelSlotState(side, 'Joe'), 'bench');
  assert.equal(duelSlotState(side, 'Tom'), 'out');
});

/* ---------- i due canali di comando ---------- */

test('ogni giocatore ascolta i suoi tasti e ignora quelli dell’altro', () => {
  const p1 = new DuelPad({ board: 'p1' }), p2 = new DuelPad({ board: 'p2' });
  assert.equal(p1.accepts('KeyW'), true);
  assert.equal(p1.accepts('ArrowUp'), false, 'P1 non deve muoversi con le frecce');
  assert.equal(p2.accepts('ArrowUp'), true);
  assert.equal(p2.accepts('KeyL'), true);
  assert.equal(p1.accepts('KeyL'), false, 'P2 attacca con L, non con E');
  assert.equal(p1.press('KeyL'), false, 'un tasto dell’altro non entra');
});

test('premere e rilasciare: il gesto vale un fotogramma, il tasto resta giù', () => {
  const pad = new DuelPad({ board: 'p1' });
  pad.press('Space');
  assert.equal(pad.hit('Space'), true);
  assert.equal(pad.down('Space'), true);
  pad.endFrame();
  assert.equal(pad.hit('Space'), false, 'il gesto è già stato consumato');
  assert.equal(pad.down('Space'), true, 'il tasto è ancora premuto');
  pad.release('Space');
  assert.equal(pad.down('Space'), false);
  assert.equal(pad.press('Space'), true);
  assert.equal(pad.press('Space'), false, 'la stessa pressione due volte non conta');
  pad.press('KeyE');
  assert.equal(pad.down('KeyE'), true);
  pad.release('Space');
  assert.equal(pad.down('KeyE'), true, 'il rilascio del salto non spegne l’attacco');
  pad.release('KeyE');
  assert.equal(pad.down('KeyE'), false);
});

test('la levetta si legge in coordinate di gioco e con la zona morta', () => {
  assert.deepEqual(padStick([0, 0]), { x: 0, y: 0 });
  assert.deepEqual(padStick([0.1, -0.1]), { x: 0, y: 0 }, 'la zona morta non passa');
  const up = padStick([0, -1]);
  assert.ok(Math.abs(up.y - 1) < 1e-9, 'levetta in alto = avanti');
  const right = padStick([1, 0]);
  assert.ok(Math.abs(right.x - 1) < 1e-9);
});

test('i tasti della tastiera si sommano alla direzione e si normalizzano', () => {
  const pad = new DuelPad({ board: 'p1' });
  pad.press('KeyW');
  assert.deepEqual(pad.movement(), { x: 0, y: 1 });
  pad.press('KeyD');
  const diagonal = pad.movement();
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-9, 'la diagonale corre come il lato');
  const arrows = new DuelPad({ board: 'p2' });
  arrows.press('ArrowUp'); arrows.press('ArrowLeft');
  const move = arrows.movement();
  assert.ok(move.y > 0 && move.x < 0);
});

test('il pad collegato si legge per indice, e i bottoni sono A salta, X attacca, B scatta', () => {
  const buttons = [];
  for (let i = 0; i < 16; i++) buttons.push({ pressed: false, value: 0 });
  const fake = { index: 1, axes: [0, -1], buttons };
  const pad = new DuelPad({ board: 'p1', index: 1 });
  pad.poll([null, fake]);
  assert.ok(pad.movement().y > 0.9, 'la levetta non arriva');
  buttons[2].pressed = true;
  pad.poll([null, fake]);
  assert.equal(pad.hit('KeyE'), true, 'X non attacca');
  assert.equal(pad.press('KeyW'), true, 'la tastiera resta disponibile accanto al pad');
  buttons[0].pressed = true;
  assert.deepEqual([...padActions(fake)].sort(), ['attack', 'jump']);
  assert.equal(connectedPads(), 0, 'senza navigator non ci sono pad');
});

test('senza pad collegati il duello resta sulla tastiera', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const stub = (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true });
  try {
    stub({ getGamepads: () => [null, { index: 1, axes: [0, 0], buttons: [] }] });
    assert.equal(connectedPads(), 1);
    stub({ getGamepads: () => [{ index: 0, axes: [0, 0], buttons: [] }, { index: 1, axes: [0, 0], buttons: [] }] });
    assert.equal(connectedPads(), 2);
    stub({});
    assert.equal(connectedPads(), 0);
    stub({ getGamepads: () => { throw new Error('permesso negato'); } });
    assert.equal(connectedPads(), 0, 'un getGamepads che esplode non deve rompere il pannello');
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor);
  }
});

/* ---------- la CPU ---------- */

test('la CPU accorcia la distanza e colpisce quando è a portata', () => {
  const cpu = new CpuPad('normale');
  let self = { pos: { x: 0, z: 0 }, reach: 2.4 };
  let foe = { pos: { x: 0, z: 9 }, dead: false };
  cpu.think(1 / 60, self, foe);
  assert.ok(cpu.movement().y > 0.5, 'la CPU non avanza');
  // A portata: entro un secondo il colpo parte.
  foe = { pos: { x: 0, z: 1.2 }, dead: false };
  let attacks = 0;
  for (let frame = 0; frame < 90; frame++) {
    cpu.think(1 / 60, self, foe);
    if (cpu.hit('KeyE')) attacks += 1;
    cpu.endFrame();
  }
  assert.ok(attacks >= 1, 'la CPU non attacca mai');
});

test('la CPU parla in coordinate di camera, non del mondo', () => {
  // Avversario a est, camera che guarda a est (imbardata π/2): per la CPU quel
  // nemico è dritto davanti, quindi il comando è «avanti», non «a destra».
  const cpu = new CpuPad('normale');
  cpu.think(1 / 60, { pos: { x: 0, z: 0 }, reach: 2.4, yaw: Math.PI / 2 }, { pos: { x: 9, z: 0 }, dead: false });
  const east = cpu.movement();
  assert.ok(east.y > 0.5, 'la CPU non avanza verso l’avversario davanti');
  assert.ok(Math.abs(east.x) < Math.abs(east.y), 'la CPU corre di traverso invece che addosso');
  // Stessa scena con camera verso nord: il nemico è a destra schermo.
  const side = new CpuPad('normale');
  side.think(1 / 60, { pos: { x: 0, z: 0 }, reach: 2.4, yaw: 0 }, { pos: { x: 9, z: 0 }, dead: false });
  const right = side.movement();
  assert.ok(right.x < -0.5, 'a camera verso nord il nemico a est deve stare a destra schermo (x negativo)');
  assert.ok(Math.abs(right.y) < Math.abs(right.x), 'la conversione ha perso la direzione');
});

test('la difficoltà cambia i tempi, non le regole', () => {
  const count = (id) => {
    const cpu = new CpuPad(id);
    const self = { pos: { x: 0, z: 0 }, reach: 2.4 }, foe = { pos: { x: 0, z: 1.2 }, dead: false };
    let attacks = 0;
    for (let frame = 0; frame < 120; frame++) {
      cpu.think(1 / 60, self, foe);
      if (cpu.hit('KeyE')) attacks += 1;
      cpu.endFrame();
    }
    return attacks;
  };
  assert.ok(count('duro') >= count('facile'), 'il duro deve attaccare almeno quanto il facile');
  const idle = new CpuPad('normale');
  idle.think(1 / 60, { pos: { x: 0, z: 0 }, reach: 2 }, { pos: { x: 0, z: 2 }, dead: true });
  assert.deepEqual(idle.movement(), { x: 0, y: 0 });
});

/* ---------- il combattente ---------- */

test('il combattente ha una barra sola e non è un robot immortale', () => {
  const fighter = new DuelFighter({
    world, scene, api: {},
    card: { name: 'Grisbino', title: 'Grisbino', color: 0x8d939c, boss: null },
    spawn: new THREE.Vector3(0, 0, 0),
  });
  assert.equal(fighter.player.healthMax, DUEL_HEALTH);
  assert.equal(fighter.player.hpMax, 1);
  assert.equal(fighter.healthRatio(), 1);
  const robot = new DuelFighter({
    world, scene, api: {},
    card: { name: 'ChatGippitì', title: 'ChatGippitì', color: 0xf2f2f2, boss: null },
    spawn: new THREE.Vector3(1, 0, 0),
  });
  assert.equal(robot.player.robot, false, 'un robot in duello deve poter perdere');
});

test('un colpo a portata toglie salute, uno fuori portata no', () => {
  const a = new DuelFighter({
    world, scene, api: {},
    card: { name: 'Grisbino', title: 'Grisbino', color: 0x8d939c, boss: null },
    spawn: new THREE.Vector3(0, 0, 0),
  });
  const b = new DuelFighter({
    world, scene, api: {},
    card: { name: 'Alex', title: 'Alex', color: 0x2a2f3a, boss: null },
    spawn: new THREE.Vector3(0, 0, 1.2),
  });
  a.player.facing = 0;
  assert.equal(a.strike(b), true, 'il colpo a un metro non entra');
  assert.equal(b.player.health, DUEL_HEALTH - 1);
  b.player.invuln = 0;
  b.player.p.z = 12;
  assert.equal(a.strike(b), false, 'il colpo a dodici metri entra');
});

test('a salute zero il corpo cade, resta tre secondi e poi sparisce', () => {
  const fighter = new DuelFighter({
    world, scene, api: {},
    card: { name: 'Grisbino', title: 'Grisbino', color: 0x8d939c, boss: null },
    spawn: new THREE.Vector3(0, 0, 0),
  });
  fighter.player.health = 1;
  fighter.hurt({ pos: { x: 1, z: 0 } });
  assert.equal(fighter.dead, true, 'la barra a zero non uccide');
  assert.equal(fighter.corpse, CORPSE_SECONDS);
  let gone = false;
  for (let t = 0; t < CORPSE_SECONDS - 0.1; t += 0.1) gone = fighter.tickCorpse(0.1) || gone;
  assert.equal(gone, false, 'il corpo sparisce troppo presto');
  gone = false;
  for (let t = 0; t < 1; t += 0.1) gone = fighter.tickCorpse(0.1) || gone;
  assert.equal(gone, true, 'il corpo non sparisce');
});

/* ---------- il pannello, con un DOM finto ---------- */

install();
const { UI } = await import('./src/ui.js');

const fire = (node, type = 'click') => { for (const handler of node?.listeners?.get(type) || []) handler({}); };
const cardIn = (grid, name) => grid.children.find((node) => node.dataset?.name === name) || null;
const randomIn = (grid) => grid.children.find((node) => node.className.includes('duel-card-random')) || null;

test('senza pad si parte in PLAYER vs CPU e il PvP è spento', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  assert.equal(ui.duelInfo.mode, 'cpu');
  assert.equal(ui.duelInfo.teams.a.length, 0, 'in duello nessuno è prescelto');
  assert.ok(ui.duelInfo.teams.b.length > 0, 'la CPU deve arrivare con una squadra');
  assert.equal(document.getElementById('duel-mode-pvp').disabled, true, 'senza pad il PvP si spegne');
  const start = document.getElementById('btn-duel-start');
  assert.equal(start.disabled, true, 'senza squadra umana non si parte');
  fire(document.getElementById('duel-mode-pvp'));
  assert.equal(ui.duelInfo.mode, 'cpu', 'il PvP si è acceso senza pad');
});

test('con due pad il PvP si accende e ogni lato sceglie la sua squadra', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 2 });
  fire(document.getElementById('duel-mode-pvp'));
  assert.equal(ui.duelInfo.mode, 'pvp');
  assert.deepEqual(ui.duelInfo.teams.b, [], 'il PvP non deve ereditare la squadra della CPU');
  const grid = document.getElementById('duel-grid');
  fire(cardIn(grid, 'Grisbino'));
  fire(cardIn(grid, 'Alex'));
  assert.deepEqual(ui.duelInfo.teams.a, ['Grisbino', 'Alex']);
  fire(document.getElementById('btn-duel-swap'));
  assert.equal(ui.duelInfo.side, 'b');
  fire(cardIn(document.getElementById('duel-grid'), 'Joe'));
  assert.deepEqual(ui.duelInfo.teams.b, ['Joe']);
  const start = document.getElementById('btn-duel-start');
  assert.equal(start.disabled, false, 'due squadre da uno: si parte');
});

test('la carta «?» riempie da sola e la scheda già scelta si spegne al secondo clic', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  const grid = document.getElementById('duel-grid');
  fire(randomIn(grid));
  assert.equal(ui.duelInfo.teams.a.length, 1, 'la carta «?» non pesca');
  const picked = ui.duelInfo.teams.a[0];
  const node = cardIn(document.getElementById('duel-grid'), picked);
  assert.equal(node.classList.contains('picked'), true);
  fire(node);
  assert.equal(ui.duelInfo.teams.a.length, 0, 'il secondo clic non toglie');
});

test('le arene chiuse non si scelgono, quella dei boss è la partenza', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  assert.equal(ui.duelInfo.arena, -1, 'l’arena dei boss deve essere la predefinita');
  const grid = document.getElementById('duel-arenas');
  const locked = grid.children.find((node) => node.classList.contains('locked'));
  assert.ok(locked, 'nessuna arena chiusa nel pannello');
  assert.equal(locked.disabled, true, 'un’arena chiusa si può cliccare');
  assert.ok(locked.children.some((node) => node.className === 'duel-arena-name' && node.textContent === '???'), 'il nome chiuso non è nascosto');
  fire(locked);
  assert.equal(ui.duelInfo.arena, -1, 'una arena chiusa è entrata lo stesso');
  const open = grid.children.find((node) => !node.classList.contains('locked') && Number(node.dataset.index) >= 0);
  if (open) {
    fire(open);
    assert.equal(ui.duelInfo.arena, Number(open.dataset.index));
  }
});

test('il via consegna modalità, difficoltà, arena e due squadre', () => {
  const ui = new UI();
  let started = null;
  ui.openDuel(PROGRESS, { pads: 0, onStart: (config) => { started = config; } });
  ui.setDuelDifficulty('duro');
  fire(randomIn(document.getElementById('duel-grid')));
  assert.equal(ui.duelInfo.teams.a.length, 1);
  const start = document.getElementById('btn-duel-start');
  fire(start);
  assert.ok(started, 'il via non ha chiamato il combattimento');
  assert.equal(started.mode, 'cpu');
  assert.equal(started.difficulty, 'duro');
  assert.equal(started.arena, -1);
  assert.equal(started.teams.a.length, 1);
  assert.ok(started.teams.b.length >= 1);
  assert.ok(Array.isArray(started.cards) && started.cards.length > 1, 'le schede non viaggiano col duello');
  assert.equal(document.getElementById('duel').classList.contains('hidden'), true, 'il pannello resta aperto sul ring');
});

test('l’HUD mostra cinque posti per lato, con il cuore dello stato', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  ui.duelHud({
    a: { name: 'Grisbino', ratio: 1, slots: [{ name: 'Grisbino', state: 'active' }, { name: 'Alex', state: 'bench' }] },
    b: { name: 'Joe', ratio: 0.5, slots: [{ name: 'Joe', state: 'active' }] },
  });
  const pips = document.getElementById('duel-pips-a');
  assert.equal(pips.children.length, 2);
  assert.equal(pips.children[0].classList.contains('active'), true);
  assert.equal(pips.children[1].classList.contains('bench'), true, 'la panchina non si distingue');
  for (const pip of pips.children) {
    const frame = pip.children.find((node) => node.className === 'duel-pip-frame');
    assert.ok(frame, 'manca la cornice del ritratto');
    assert.ok(frame.children.some((node) => (node.getAttribute?.('class') || node.className).includes('duel-heart')), 'manca il cuore');
    assert.ok(frame.children.some((node) => node.tagName === 'CANVAS' || node.className === 'duel-pip-fallback'), 'manca il ritratto');
  }
  const bar = document.getElementById('duel-bar-b');
  assert.equal(bar.style.width, '50%');
  assert.equal(bar.classList.contains('low'), false);
  ui.duelHud({ a: { name: 'Grisbino', ratio: 0.1, slots: [] }, b: { name: 'Joe', ratio: 0.2, slots: [] } });
  assert.equal(document.getElementById('duel-bar-a').classList.contains('low'), true, 'la barra bassa non si accende');
});

test('il bottone del duello vive nell’hub e il pannello è nella pagina', () => {
  const html = read('./index.html');
  assert.ok(html.includes('id="btn-duel"'), 'manca il bottone dell’hub');
  for (const id of ['duel', 'duel-hud', 'duel-cinema', 'duel-result', 'duel-pause', 'duel-grid', 'duel-arenas', 'btn-duel-start']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  assert.equal(html.includes('id="duel-hud"'), true);
  const css = read('./src/style.css');
  for (const selector of ['.duel-grid', '.duel-card.picked', '.duel-arena.locked', '.duel-hud-bar', '.duel-cinema-line']) {
    assert.ok(css.includes(selector), `manca lo stile ${selector}`);
  }
});

test('lo schermo diviso esiste nel renderer e il ciclo lo usa', () => {
  const retro = read('./src/retro.js');
  assert.ok(retro.includes('renderSplit(scene, cameras'), 'manca il disegno diviso');
  assert.ok(retro.includes('setScissorTest(true)'), 'senza scissor le due metà si sovrascrivono');
  const main = read('./src/main.js');
  assert.ok(main.includes("g.state === 'duel-fight') api.duelUpdate(dt)"), 'il ciclo non aggiorna il duello');
  assert.ok(main.includes('api.duelPaint(scene, view'), 'il ciclo non disegna il duello');
  assert.ok(main.includes('const view = drawCamera();'), 'il duello non usa la camera del fotogramma');
});

test('nessun pezzo dell’interfaccia si chiama come un campo del core', () => {
  // Un campo d'istanza con lo stesso nome di un metodo lo nasconde: è successo
  // con la cassa dell'HUD, e il duello si rompeva al primo fotogramma di lotta.
  const core = readFileSync(new URL('./src/ui/core.js', import.meta.url), 'utf8');
  const fields = new Set([...core.matchAll(/this\.([A-Za-z_][A-Za-z0-9_]*)\s*=/g)].map((hit) => hit[1]));
  const methods = new Set();
  for (const file of readdirSync(new URL('./src/ui/', import.meta.url))) {
    if (!file.endsWith('.js') || file === 'core.js') continue;
    const code = readFileSync(new URL(`./src/ui/${file}`, import.meta.url), 'utf8');
    for (const hit of code.matchAll(/^ {2}([A-Za-z_][A-Za-z0-9_]*)\s*\([^)]*\)\s*\{/gm)) methods.add(hit[1]);
  }
  const dupes = [...fields].filter((name) => methods.has(name));
  assert.deepEqual(dupes, [], `questi metodi sono coperti da un campo: ${dupes.join(', ')}`);
});

test('i pezzi del duello sono moduli separati e nessuno è un monolite', () => {
  for (const path of ['./src/duel.js', './src/duel-input.js', './src/duel-cpu.js', './src/duel-fighter.js', './src/ui/duel.js', './src/main/duel.js']) {
    const code = read(path);
    assert.ok(code.length > 2000, `${path} è vuoto`);
    assert.ok(code.split('\n').length < 700, `${path} è troppo lungo`);
  }
  const rules = read('./src/duel.js');
  assert.ok(!rules.includes('document.'), 'le regole toccano la pagina');
  assert.ok(!rules.includes("from 'three'"), 'le regole costruiscono modelli');
});


test('si combatte sulla mappa della tappa, e solo il torneo è un ring', () => {
  const arenas = duelArenas({});
  assert.ok(arenas.length > 4, 'poche arene');
  for (const arena of arenas) {
    const def = duelArenaDef(arena.index);
    const ring = duelArenaIsRing(arena.index);
    assert.equal(ring, arena.index === -1, `${arena.name}: ring o tappa?`);
    if (ring) {
      assert.equal(def.ringArena, true, 'il torneo deve avere il ring');
      continue;
    }
    // Una tappa porta la sua mappa così com'è: stesso oggetto, non una copia
    // ridipinta con `ringArena` acceso.
    assert.equal(def, LEVELS[arena.index], `${arena.name}: la mappa non è quella della tappa`);
    assert.notEqual(def.ringArena, true, `${arena.name}: ring aggiunto a una tappa`);
    assert.equal(def.id, arena.id, `${arena.name}: id diverso dalla tappa`);
  }
});

test('fuori dal ring si perde, e la misura è quella delle corde', () => {
  const ring = { x: 0, y: 0, z: 0, w: 34, d: 34 };
  assert.equal(RING_OUT, 16.6);
  // Dentro: centro, corde, un passo dentro il bordo.
  for (const pos of [{ x: 0, y: 0, z: 0 }, { x: 16.4, y: 0, z: -16.4 }, { x: 0.4, y: 0.3, z: 0.4 }]) {
    assert.equal(outOfRing(ring, pos), false, `dentro: ${JSON.stringify(pos)}`);
  }
  // Fuori: oltre le corde sui due assi, o giù dalla pedana.
  for (const pos of [{ x: 17, y: 0, z: 0 }, { x: 0, y: 0, z: -17 }, { x: 0, y: -1.1, z: 0 }]) {
    assert.equal(outOfRing(ring, pos), true, `fuori: ${JSON.stringify(pos)}`);
  }
  // Un ring spostato misura dal suo centro, non dall'origine del mondo.
  const moved = { x: 120, y: 6, z: -40 };
  assert.equal(outOfRing(moved, { x: 120, y: 6.1, z: -40 }), false);
  assert.equal(outOfRing(moved, { x: 140, y: 6.1, z: -40 }), true);
  assert.equal(outOfRing(null, { x: 0, y: 0, z: 0 }), false);
});

test('l\'uscita dal ring vale nel torneo e non nelle tappe', () => {
  const screen = read('./src/main/duel.js');
  assert.ok(screen.includes('duelArenaDef'), 'la schermata non chiede la mappa a duelArenaDef');
  assert.ok(!/ringArena: true/.test(screen), 'la schermata accende ancora un ring per ogni tappa');
  assert.ok(!/ringDef/.test(screen), 'resta il vecchio ringDef');
  // La regola dell'uscita è legata al torneo, non alla modalità.
  assert.match(screen, /run\.tournament && \(events\.fell \|\| outOfRing/)
  assert.ok(screen.includes("'Fuori dal ring!'"), 'manca l\'avviso dell\'uscita');
  // Il sostituto entra in pedana alla quota del campo, non a zero e non fuori.
  assert.ok(screen.includes('handoverSpot((Number(run.arena.y) || 0) + 0.06)'), 'il sostituto entra alla quota sbagliata');
  // Il combattente non ha più il limite assoluto a 34: le mappe dei boss stanno
  // anche a x 112, e quel limite lo avrebbe riportato in pedana a ogni passo.
  const fighter = read('./src/duel-fighter.js');
  assert.ok(!/Math\.abs\(this\.player\.p\.x\) > 34/.test(fighter), 'resta il limite assoluto a 34');
});

test('il duello guarda con la camera dei livelli, non con una sua', () => {
  const screen = read('./src/main/duel.js');
  // Lo stesso rig dei livelli e gli stessi numeri, presi dalle stesse funzioni:
  // due copie dello stesso obiettivo divergono al primo ritocco.
  assert.ok(screen.includes('new ThirdPersonCamera('), 'il duello non usa il rig dei livelli');
  assert.ok(screen.includes('fieldOfViewFor('), 'manca il campo visivo condiviso');
  assert.ok(screen.includes('followDistanceFor('), 'manca la distanza condivisa');
  assert.ok(screen.includes('rig.options.height = cameraHeight()'), 'l\'altezza non è quella della schermata');
  assert.ok(screen.includes('rig.reset(self.pos, heading, stickyCamera())'), 'manca la partenza dietro le spalle');
  assert.ok(!/CAM_BACK|CAM_RISE/.test(screen), 'resta la camera fatta in casa');
  assert.ok(!/length \* 0\.18/.test(screen), 'la camera si allarga ancora con la distanza');
  assert.ok(!/lookAt\(mid\)/.test(screen), 'la camera mira ancora al punto di mezzo');
  assert.ok(!/position\.y \+= t \* 1\.4/.test(screen), 'la regia alza ancora la camera da sola');
});

test('i colpi si consumano: il duello fa girare gli effetti e li smonta uscendo', () => {
  const screen = read('./src/main/duel.js');
  // Gli archi del colpo e le scintille sono meshes in scena e vivono in `Fx`,
  // che si consuma in `update`. Il duello non passa dal passo del gioco: senza
  // questa riga ogni fendente resta appeso al ring per sempre.
  assert.match(screen, /fx\?\.update\?\.\(/, 'il duello non fa girare gli effetti');
  assert.match(screen, /fx\?\.clear\?\.\(\)/, 'uscendo gli effetti restano in scena');
  const update = screen.indexOf('fx?.update?.(');
  assert.ok(update > screen.indexOf('function update('), 'gli effetti girano fuori dall\'aggiornamento');
});

test('il duello non ha mirino: i colpi sono a distanza d\'arma, non proiettili', () => {
  const screen = read('./src/main/duel.js');
  // Un mirino qui sarebbe una bugia: nel duello nessuno spara, si colpisce con
  // l'arma in mano entro il suo raggio (2,5-4,2 unità), e la croce stava dieci
  // unità davanti al personaggio. In PvP i due riquadri devono restare puliti:
  // il nome e la barra di ogni lato dicono già chi è chi.
  assert.equal(screen.includes('reticlePoint'), false, 'il duello si porta dietro il mirino dei livelli');
  assert.equal(screen.includes('reticleFor'), false, 'il duello espone ancora un mirino');
  assert.ok(screen.includes('duelPaint, duelStart'), 'le funzioni del duello non escono dal modulo');
  const hud = read('./src/main/camera.js');
  assert.equal(hud.includes('duel-fight'), false, 'la camera dei livelli chiede ancora il mirino del duello');
  // Il mirino si proietta con la camera che ha appena disegnato: nelle viste
  // ortografiche è quella, non la prospettica di gioco.
  assert.ok(hud.includes('.project(drawCamera())'), 'il mirino dei livelli va proiettato con la sua camera');
});

test('«Torna alla home» smonta il duello prima di uscire', () => {
  const screen = read('./src/main/duel.js');
  assert.match(screen, /onHome: \(\) => \{ cleanup\(\); api\.showHome\(\); \}/, 'la home non passa da cleanup');
  assert.ok(!/onHome: \(\) => api\.showHome\(\)/.test(screen), 'resta la home che lascia il duello in scena');
});


test('in una mappa di tappa il combattente si muove dove sta il campo', () => {
  // Le mappe dei boss stanno anche a x 112 e a y 6,6: con il vecchio limite
  // assoluto a 34 unità dall'origine, il primo passo avrebbe riportato il
  // combattente in pedana e la lotta sarebbe stata un teletrasporto continuo.
  const index = LEVELS.findIndex((level) => level?.boss?.name && level.bossMap === true);
  assert.ok(index >= 0, 'nessuna tappa con mappa boss');
  const arenaScene = new THREE.Scene();
  const arenaWorld = new World(arenaScene, LEVELS[index], {});
  assert.ok(Math.abs(arenaWorld.arena.x) > 34 || Math.abs(arenaWorld.arena.z) > 34, 'la tappa di prova è troppo vicina all\'origine');
  const spawn = new THREE.Vector3(arenaWorld.arena.x, arenaWorld.arena.y + 0.06, arenaWorld.arena.z);
  const fighter = new DuelFighter({
    world: arenaWorld, scene: arenaScene, api: {},
    card: { name: 'Grisbino', title: 'Grisbino', color: 0x8d939c, boss: null },
    spawn,
  });
  const foe = new DuelFighter({
    world: arenaWorld, scene: arenaScene, api: {},
    card: { name: 'Alex', title: 'Alex', color: 0x2a2f3a, boss: null },
    spawn: new THREE.Vector3(spawn.x + 2.5, spawn.y, spawn.z),
  });
  const go = new DuelPad({ board: 'p1', index: null, name: 'P1' });
  go.press(DUEL_BOARDS.p1.up);
  for (let step = 0; step < 18; step++) { fighter.update(1 / 60, go, foe); go.endFrame(); }
  go.release(DUEL_BOARDS.p1.up);
  const moved = Math.hypot(fighter.pos.x - spawn.x, fighter.pos.z - spawn.z);
  assert.ok(moved > 0.4, `il combattente è rimasto fermo (${moved.toFixed(2)})`);
  assert.ok(Math.abs(fighter.pos.y - spawn.y) < 1.2, 'il combattente è caduto dalla mappa');
  // E il sostituto entra alla quota del campo, non a zero.
  const spot = fighter.handoverSpot(arenaWorld.arena.y + 0.06);
  assert.ok(Math.abs(spot.y - (arenaWorld.arena.y + 0.06)) < 0.001, `quota sbagliata: ${spot.y}`);
});


test('lo schermo diviso è del PvP: in PvE la camera è una sola', () => {
  assert.equal(duelUsesSplit('pvp'), true, 'il PvP deve dividere lo schermo');
  assert.equal(duelUsesSplit('cpu'), false, 'il PvE non deve dividere lo schermo');
  assert.equal(duelUsesSplit(undefined), false, 'senza modalità non si divide');
  const screen = read('./src/main/duel.js');
  // Il disegno decide sul modo, non sul numero di camere disponibili.
  assert.match(screen, /if \(!duelUsesSplit\(run\.config\.mode\)\)/, 'il disegno non guarda la modalità');
  assert.match(screen, /retro\.render\(targetScene, solo, options\)/, 'in PvE non si disegna una camera sola');
  assert.match(screen, /retro\.renderSplit\(targetScene, \[run\.camA, run\.camB\], options\)/, 'in PvP manca lo schermo diviso');
  // Lo schermo diviso resta quello di prima, per quando serve.
  const halves = duelSplit(1919, 1080);
  assert.equal(halves.left.width + halves.right.width, 1919);
});

console.log(`\n${passed} test sul Duello Mandello passati.`);
