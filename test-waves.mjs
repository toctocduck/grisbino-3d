import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import * as THREE from 'three';
import { World } from './src/world.js';
import { Enemy } from './src/entities.js';
import { Ally } from './src/allies.js';
import { createWavesScreen } from './src/main/waves.js';
import { findFriend } from './src/levels.js';
import { nearestFoe, advance, inReach } from './src/allies.js';
import { weaponFor } from './src/weapons.js';
import {
  WAVES_TITLE, WAVES_SQUAD_MAX, WAVES_ZONES, WAVES_ZONE_STEP, WAVES_ALLY_HEARTS,
  WAVES_BATCH_MAX, WAVES_SPAWN_SLOW, WAVES_SPAWN_FAST,
  WAVE_LEVEL, waveCount, waveKinds, waveSpec, zonesForWave, zoneOpenWave, waveFoe,
  waveDifficulty, wavesUnlocked, squadSelection, newWaveRun, activeHero, companions,
  squadAlive, heroDown, beginWave, registerSpawn, registerKill, pendingSpawns,
  waveCleared, waveStatus, allyDown,
} from './src/waves.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };
const read = (path) => readAll(new URL(path, import.meta.url));

const makeWorld = () => {
  const scene = new THREE.Scene();
  return new World(scene, WAVE_LEVEL, {});
};

test('le ondate hanno un numero chiuso di nemici, crescente di tre in tre', () => {
  assert.equal(waveCount(1), 4);
  assert.equal(waveCount(2), 7);
  assert.equal(waveCount(3), 10);
  assert.equal(waveCount(10), 31);
  // Il conto non torna indietro e non è mai zero.
  for (let n = 1; n <= 30; n++) assert.ok(waveCount(n + 1) > waveCount(n));
  assert.equal(waveCount(0), waveCount(1));
  assert.equal(waveCount('x'), waveCount(1));
});

test('la composizione dell’ondata è lunga quanto il conto e varia i tipi', () => {
  for (const n of [1, 2, 5, 12]) {
    const kinds = waveKinds(n);
    assert.equal(kinds.length, waveCount(n));
    assert.ok(new Set(kinds).size >= Math.min(3, waveCount(n)), `poca varietà nell’ondata ${n}`);
  }
});

test('una zona nuova ogni tre ondate, fino a quattro', () => {
  assert.equal(zonesForWave(1), 1);
  assert.equal(zonesForWave(3), 1);
  assert.equal(zonesForWave(4), 2);
  assert.equal(zonesForWave(7), 3);
  assert.equal(zonesForWave(10), 4);
  assert.equal(zonesForWave(60), 4);
  assert.equal(zoneOpenWave(1), 1);
  assert.equal(zoneOpenWave(2), 4);
  assert.equal(zoneOpenWave(3), 7);
  assert.equal(zoneOpenWave(4), 10);
  assert.equal(WAVES_ZONE_STEP, 3);
  assert.equal(WAVES_ZONES, 4);
  assert.equal(waveSpec(7).zones, 3);
});

test('la difficoltà cresce ma resta nei limiti', () => {
  const first = waveSpec(1), late = waveSpec(24);
  assert.equal(first.hp, 1);
  assert.ok(late.hp > first.hp);
  assert.ok(late.speed > first.speed && late.speed <= 6.2);
  assert.ok(late.batch >= first.batch && late.batch <= WAVES_BATCH_MAX);
  const foe = waveFoe('croc', 9);
  assert.equal(foe.kind, 'croc');
  assert.equal(foe.name, 'Coccodrillo in gonnella');
  assert.equal(foe.weak, 'slap');
  assert.ok(foe.hp >= 1);
  // Un tipo inventato ricade sulla guardia, non su un nemico vuoto.
  assert.equal(waveFoe('fantasma', 1).kind, 'guard');
});

test('il gruppo in scena cresce con le ondate invece di fermarsi a sette', () => {
  assert.equal(waveDifficulty(1).batch, 2);
  assert.equal(WAVES_BATCH_MAX, 12);
  // Cresce, non torna indietro e si ferma al tetto.
  let previous = 0;
  for (let n = 1; n <= 40; n++) {
    const batch = waveDifficulty(n).batch;
    assert.ok(batch >= previous, `il gruppo cala all’ondata ${n}`);
    assert.ok(batch <= WAVES_BATCH_MAX, `troppi nemici all’ondata ${n}`);
    previous = batch;
  }
  assert.equal(waveDifficulty(10).batch, 10);
  assert.equal(waveDifficulty(12).batch, 12);
  assert.equal(waveDifficulty(30).batch, 12, 'oltre il tetto non sale più');
  // L’ondata 12 ha 37 nemici e ne mostra 12: prima ne mostrava 7 in eterno.
  assert.equal(waveSpec(12).total, 37);
  assert.ok(waveSpec(12).batch > waveSpec(6).batch);
});

test('le comparse si stringono con le ondate, da 1,15 a 0,45 secondi', () => {
  assert.equal(WAVES_SPAWN_SLOW, 1.15);
  assert.equal(WAVES_SPAWN_FAST, 0.45);
  assert.equal(waveDifficulty(1).interval, 1.15);
  assert.equal(waveDifficulty(15).interval, 0.45);
  assert.equal(waveDifficulty(40).interval, 0.45, 'sotto 0,45 non scende');
  let previous = 2;
  for (let n = 1; n <= 15; n++) {
    const interval = waveDifficulty(n).interval;
    assert.ok(interval <= previous, `l’intervallo risale all’ondata ${n}`);
    previous = interval;
  }
  // Il piano dell’ondata porta l’intervallo con sé: la schermata non lo inventa.
  assert.equal(waveSpec(10).interval, waveDifficulty(10).interval);
  assert.equal(waveSpec(10).batch, waveDifficulty(10).batch);
  assert.ok(waveSpec(10).interval < waveSpec(1).interval);
});

test('in arena i nemici cercano il giocatore in tutta la mappa, nelle tappe no', () => {
  const scene = new THREE.Scene();
  const world = new World(scene, WAVE_LEVEL, {});
  const player = { p: new THREE.Vector3(-24, 0.05, -10), charging: 0, untargetable: false, hurt: () => false };
  const make = (def, at) => {
    const g = {
      scene, world, kills: 0, gems: [], enemies: [], player,
      audio: { sfx() {} }, fx: { burst() {}, sweep() {} }, gainAmmo() {}, collectGem() {}, hintOnce() {},
    };
    const enemy = new Enemy(g, def, at);
    return { g, enemy };
  };
  // Dieci unità di distanza: oltre i nove in cui il nemico delle tappe si accorge
  // del giocatore, dentro la stessa stanza e con il pavimento libero.
  const start = new THREE.Vector3(-14, 0.45, -10);
  const hunter = make(waveFoe('guard', 1), start.clone());
  assert.equal(hunter.enemy.def.hunt, true);
  for (let i = 0; i < 120; i++) hunter.enemy.update(1 / 60, hunter.g);
  const closed = Math.hypot(hunter.enemy.pos.x - player.p.x, hunter.enemy.pos.z - player.p.z);
  assert.ok(closed < 6, `il nemico dell’arena deve avvicinarsi, distanza ${closed.toFixed(1)}`);

  const plain = make({ kind: 'guard', name: 'Guardia', color: 0x3e6ab8, weak: 'both', speed: 2.4, hp: 1, density: 0 }, start.clone());
  assert.equal(plain.enemy.def.hunt, undefined);
  for (let i = 0; i < 120; i++) plain.enemy.update(1 / 60, plain.g);
  const home = Math.hypot(plain.enemy.pos.x - start.x, plain.enemy.pos.z - start.z);
  assert.ok(home <= 6, `fuori dall’arena il nemico resta a gironzolare vicino a casa, ${home.toFixed(1)}`);
  const away = Math.hypot(plain.enemy.pos.x - player.p.x, plain.enemy.pos.z - player.p.z);
  assert.ok(away > 4, 'una guardia di tappa non deve inseguire da dieci unità');
});

test('la modalità si apre solo a storia finita', () => {
  assert.equal(wavesUnlocked(0, 59), false);
  assert.equal(wavesUnlocked(58, 59), false);
  assert.equal(wavesUnlocked(59, 59), true);
  assert.equal(wavesUnlocked(60, 59), true);
  assert.equal(wavesUnlocked(0, 0), false);
  assert.equal(wavesUnlocked('x', 'y'), false);
});

test('la squadra accetta solo amici validi, senza doppioni e fino a quattro', () => {
  const freed = ['Alex', 'Joe', 'Tom', 'Luca', 'Elena'];
  assert.deepEqual(squadSelection(freed, ['Alex', 'Joe']), ['Alex', 'Joe']);
  assert.deepEqual(squadSelection(freed, ['Alex', 'Alex', 'Joe']), ['Alex', 'Joe']);
  assert.deepEqual(squadSelection(freed, ['Fantasma', 'Joe']), ['Joe']);
  assert.equal(squadSelection(freed, freed).length, WAVES_SQUAD_MAX);
  assert.deepEqual(squadSelection(freed, []), []);
  assert.deepEqual(squadSelection(null, ['Alex']), []);
});

test('la fila dei giocabili parte da Grisbino e passa al compagno successivo', () => {
  let run = newWaveRun({ squad: ['Elena', 'Alex', 'Joe'] });
  assert.deepEqual(run.order, ['Grisbino', 'Elena', 'Alex', 'Joe']);
  assert.equal(activeHero(run), 'Grisbino');
  assert.deepEqual(companions(run), ['Elena', 'Alex', 'Joe']);
  assert.equal(squadAlive(run), 4);
  assert.equal(run.hearts, WAVES_ALLY_HEARTS);

  let step = heroDown(run);
  assert.equal(step.next, 'Elena');
  assert.equal(step.over, false);
  run = step.run;
  assert.equal(activeHero(run), 'Elena');
  assert.deepEqual(companions(run), ['Alex', 'Joe']);
  assert.equal(squadAlive(run), 3);

  step = heroDown(run); run = step.run;
  assert.equal(activeHero(run), 'Alex');
  step = heroDown(run); run = step.run;
  assert.equal(activeHero(run), 'Joe');
  step = heroDown(run);
  assert.equal(step.next, null);
  assert.equal(step.over, true);
  assert.equal(squadAlive(step.run), 0);
});

test('un compagno caduto esce dalla fila e non viene resuscitato dal cambio comando', () => {
  let run = newWaveRun({ squad: ['Elena', 'Alex', 'Joe'] });
  run = allyDown(run, 'Elena');
  assert.deepEqual(companions(run), ['Alex', 'Joe']);
  assert.equal(squadAlive(run), 3);
  assert.equal(allyDown(run, 'Elena'), run, 'chi è già a terra non cade due volte');
  assert.equal(allyDown(run, 'Nessuno'), run);
  let step = heroDown(run);
  assert.equal(step.next, 'Alex', 'il comando salta chi è già a terra');
  // Cadere durante l'intermezzo non rimette in moto l'ondata chiusa.
  const paused = { ...beginWave(step.run, 1), phase: 'cleared' };
  step = heroDown(paused);
  assert.equal(step.next, 'Joe');
  assert.equal(step.run.phase, 'cleared');
  // Ultimo della fila: la partita si chiude.
  step = heroDown(step.run);
  assert.equal(step.next, null);
  assert.equal(step.over, true);
  assert.equal(step.run.phase, 'over');
  assert.deepEqual(step.run.lost, ['Elena', 'Grisbino', 'Alex', 'Joe']);
});

test('senza squadra la prima morte chiude subito la partita', () => {
  const run = newWaveRun({ squad: [] });
  assert.deepEqual(run.order, ['Grisbino']);
  const step = heroDown(run);
  assert.equal(step.over, true);
  assert.equal(step.next, null);
});

test('ondata, comparse e uccisioni: la fase cambia solo a conto chiuso', () => {
  let run = newWaveRun({ squad: ['Elena'] });
  assert.equal(run.phase, 'ready');
  run = beginWave(run, 1);
  assert.equal(run.wave, 1);
  assert.equal(run.phase, 'play');
  assert.equal(run.total, 4);
  assert.equal(run.remaining, 4);
  assert.equal(pendingSpawns(run), 4);

  run = registerSpawn(run, 2);
  assert.equal(pendingSpawns(run), 2);
  assert.equal(run.remaining, 4);
  run = registerSpawn(run, 5);
  assert.equal(pendingSpawns(run), 0);

  run = registerKill(run, 3);
  assert.equal(run.remaining, 1);
  assert.equal(run.phase, 'play');
  assert.equal(waveCleared(run), false);
  run = registerKill(run, 1);
  assert.equal(run.remaining, 0);
  assert.equal(run.phase, 'cleared');
  assert.equal(waveCleared(run), true);
  assert.equal(run.kills, 4);

  run = beginWave(run);
  assert.equal(run.wave, 2, 'la successiva riparte dal numero dopo');
  assert.equal(run.total, 7);
  assert.equal(run.phase, 'play');
  assert.equal(waveStatus(run).alive, 7);
  assert.equal(waveStatus(run).hero, 'Grisbino');
});

test('l’arena ha quattro stanze, un piano e tre cancelli', () => {
  const world = makeWorld();
  assert.equal(world.waveArena, true);
  assert.equal(world.platforms.length, 1, 'un solo piano, non isole');
  // Quattro stanze, una per zona: ogni stanza ha le sue comparse, ma non sono
  // più una per quadretto. I dettagli della pianta stanno in test-wave-map.mjs.
  const perZone = [1, 2, 3, 4].map((zone) => world.spawnPoints.filter((point) => point.zone === zone).length);
  assert.ok(perZone.every((count) => count >= 2), `comparse per zona: ${perZone.join(',')}`);
  assert.ok(world.spawnPoints.length < 40, `${world.spawnPoints.length} comparse: troppe per quattro stanze`);
  assert.equal(world.gates.length, 3);
  assert.ok(world.walls.length > 20, 'servono muri veri');
  // Tutti gli ingombri sono solidi e nessuno tocca il punto di partenza.
  assert.ok(world.walls.every((wall) => wall.solid === true && wall.y1 > 0.9));
  assert.equal(world.blockedAt(world.start.x, world.start.z, 0), false);
  // Un muro, preso dentro, blocca il passaggio; lo stesso punto senza muro no.
  const wall = world.walls.find((entry) => entry.y1 > 2.5);
  assert.equal(world.blockedAt((wall.x0 + wall.x1) / 2, (wall.z0 + wall.z1) / 2, 0), true);
});

test('i cancelli si aprono con le zone e restano muri finché sono chiusi', () => {
  const world = makeWorld();
  assert.deepEqual(world.gates.map((gate) => gate.open), [false, false, false]);
  assert.ok(world.gates.every((gate) => gate.box.solid === true));
  world.updateWaveGates(1);
  assert.deepEqual(world.gates.map((gate) => gate.open), [false, false, false]);
  world.updateWaveGates(2);
  assert.equal(world.gates[0].open, true);
  assert.equal(world.gates[0].box.solid, false);
  assert.equal(world.gates[0].mesh.visible, false);
  world.updateWaveGates(4);
  assert.ok(world.gates.every((gate) => gate.open && gate.box.solid === false));
  // Tornare indietro richiude: lo stato non è definitivo.
  world.updateWaveGates(1);
  assert.ok(world.gates.every((gate) => !gate.open && gate.box.solid === true));
});

test('la stanza di partenza è chiusa ma il suo cancello è una porta, non un muro', () => {
  const world = makeWorld();
  // Il piano è unico e la partenza è sopra il terreno, non dentro un muro.
  const ground = world.groundAt(world.start.x, world.start.z, world.start.y + 1);
  assert.equal(ground, 0);
  assert.ok(Number.isFinite(world.killY));
  // Il primo cancello divide l'officina dalla sala macchine: le due zone si
  // leggono ai suoi lati, e il passaggio in sé non è murato.
  const gate = world.gates[0];
  assert.equal(world.blockedAt(gate.x, gate.z, 0), false, 'il cancello non è un muro interno');
  const across = gate.axis === 'z' ? 1.5 : 0;
  const along = gate.axis === 'z' ? 0 : 1.5;
  assert.equal(world.zoneAt(gate.x - across, gate.z - along), 1);
  assert.equal(world.zoneAt(gate.x + across, gate.z + along), 2);
  // Chiuso com'è all'inizio, il cancello è un collider pieno.
  assert.equal(gate.box.solid, true);
  assert.ok(world.boxes.includes(gate.box));
});

test('l’alleato sceglie il nemico più vicino e avanza evitando i muri', () => {
  const enemies = [
    { dead: false, pos: new THREE.Vector3(8, 0, 0), def: { kind: 'guard' } },
    { dead: false, pos: new THREE.Vector3(3, 0, 0), def: { kind: 'guard' } },
    { dead: true, pos: new THREE.Vector3(1, 0, 0), def: { kind: 'guard' } },
  ];
  const near = nearestFoe(enemies, new THREE.Vector3(0, 0, 0), 10);
  assert.equal(near.pos.x, 3);
  assert.equal(nearestFoe(enemies, new THREE.Vector3(0, 0, 0), 2), null);
  assert.equal(nearestFoe(null, new THREE.Vector3()), null);

  const straight = advance(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 10), 2, 0.5, null);
  assert.equal(Math.round(straight.z * 10) / 10, 1);
  // Con un muro davanti, scivola di lato invece di attraversarlo.
  const blocked = (x) => x > 0.5;
  const slipped = advance(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 0), 2, 0.5, blocked);
  assert.equal(slipped.x, 0);
  assert.equal(inReach(weaponFor('Elena'), new THREE.Vector3(0, 0, 0), 0, new THREE.Vector3(0, 0, 2)), true);
  assert.equal(inReach(weaponFor('Elena'), new THREE.Vector3(0, 0, 0), 0, new THREE.Vector3(0, 0, 30)), false);
});

test('in arena un compagno CPU abbatte un nemico e cade quando i cuori finiscono', () => {
  const scene = new THREE.Scene();
  const world = new World(scene, WAVE_LEVEL, {});
  const g = {
    scene, world, kills: 0, gems: [], enemies: [],
    audio: { sfx() {} }, fx: { burst() {}, sweep() {} },
    player: { p: new THREE.Vector3(-16, 0, -16) },
    onBossDefeated() {}, hintOnce() {},
  };
  const enemy = new Enemy(g, waveFoe('guard', 1), new THREE.Vector3(-12, 0, -16));
  g.enemies.push(enemy);
  const ally = new Ally(g, findFriend('Elena'));
  ally.place(new THREE.Vector3(-16, 0, -16));
  for (let step = 0; step < 300 && !enemy.dead; step++) ally.update(1 / 60, g);
  assert.equal(enemy.dead, true, 'il compagno deve poter abbattere un nemico da solo');
  assert.equal(g.kills, 1);
  assert.equal(ally.hp, WAVES_ALLY_HEARTS);
  // Un contatto toglie salute, non un cuore: la barra si svuota in tre punti.
  ally.hurtCooldown = 0; ally.hurt(g, 1);
  assert.equal(ally.hp, WAVES_ALLY_HEARTS, 'un colpo non costa un cuore');
  assert.equal(ally.health, 2);
  ally.hurtCooldown = 0; ally.hurt(g, 1);
  ally.hurtCooldown = 0; ally.hurt(g, 1);
  assert.equal(ally.hp, WAVES_ALLY_HEARTS - 1, 'barra vuota: scende un cuore');
  assert.equal(ally.health, ally.healthMax, 'e la barra riparte piena');
  // Una barra per cuore: servono sei punti ancora per buttarlo giù.
  for (let i = 0; i < 6; i++) { ally.hurtCooldown = 0; ally.hurt(g, 1); }
  assert.equal(ally.alive, false);
  assert.equal(ally.mesh.visible, false);
  assert.equal(ally.hp, 0);
});

test('in arena i gatti hanno sette cuori, gli altri tre, il robot la carica', () => {
  const scene = new THREE.Scene();
  const world = new World(scene, WAVE_LEVEL, {});
  const g = { scene, world, kills: 0, gems: [], enemies: [], audio: { sfx() {} }, fx: { burst() {}, sweep() {} } };
  const cat = new Ally(g, findFriend('Brisé'));
  assert.equal(cat.robot, false);
  assert.equal(cat.hpMax, 7, 'Brisé è un gatto: sette vite anche da CPU');
  const friend = new Ally(g, findFriend('Elena'));
  assert.equal(friend.hpMax, 3);
  const robot = new Ally(g, findFriend('ChatGippitì'));
  assert.equal(robot.robot, true);
  assert.equal(robot.hp, 1, 'una sola vita, che i colpi non spendono');
  assert.equal(robot.charge, 3, 'la carica è lunga quanto una barra della salute');
  for (let i = 0; i < 2; i++) { robot.hurtCooldown = 0; robot.hurt(g, 1); }
  assert.equal(robot.alive, true, 'il robot è immune ai colpi');
  assert.equal(robot.hp, 1);
  assert.equal(robot.charge, 1);
  robot.hurtCooldown = 0; robot.hurt(g, 1);
  assert.equal(robot.charge, 0);
  assert.equal(robot.stall, 5, 'batteria a zero: cinque secondi da fermo');
  assert.equal(robot.alive, true, 'scarico non vuol dire morto');
  // I secondi passano, la carica torna e il compagno riparte.
  for (let i = 0; i < 52; i++) robot.update(0.1, g);
  assert.equal(robot.stall, 0);
  assert.equal(robot.charge, robot.chargeMax);
  assert.equal(robot.alive, true);
  assert.equal(robot.mesh.visible, true);
});

test('main.js collega la modalità: comando, cambio avatar, fine e ritorno', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'waveSpec', './waves.js'));
  assert.ok(main.includes('function startWaves(squadNames = [])'));
  assert.ok(main.includes("g.mode = 'waves'"), 'la partita deve entrare in modalità ondate');
  assert.ok(main.includes('function stepWaves(dt)'));
  assert.ok(main.includes("g.mode === 'waves' ? stepWaves : g.mode === 'bossrush' ? stepBossRush : g.mode === 'daily' ? stepDaily : step"), 'il loop deve scegliere il passo giusto');
  assert.ok(main.includes('function wavesHeroDown()'));
  assert.ok(main.includes('heroDown(run)'), 'il cambio comando passa dalla regola pura');
  assert.ok(main.includes('ui.dialog(`${result.next} prende il comando`'));
  assert.ok(main.includes('function endWaves()'));
  assert.ok(main.includes('progress.waves = { best'));
  assert.ok(main.includes('ui.renderWavesOver('));
  assert.ok(main.includes('else { api.primeAudio(); api.startMusic(api.modeMusic()); }'), 'la pausa deve riprendere la musica giusta');
  assert.ok(main.includes("if (g.mode === 'waves') return WAVE_LEVEL.music;"), 'modeMusic deve riconoscere le ondate');
  assert.ok(main.includes("if (g.mode === 'bossrush') return BOSS_RUSH_LEVEL.music;"), 'modeMusic deve riconoscere la gabbia');
});

test('il pannello delle ondate esiste, si apre dal menu e dice il nome della modalità', () => {
  const html = read('./index.html');
  const ui = read('./src/ui.js');
  const css = read('./src/style.css');
  assert.ok(html.includes('id="btn-waves"'), 'manca il pulsante nel menu');
  // Il pulsante è disabilitato finché la storia non è chiusa: il motivo non può
  // stare solo nel `title`, che da tastiera non si raggiunge e sul telefono non
  // compare mai. La riga sotto lo scrive il menu.
  const menuSource = read('./src/ui/menu.js');
  assert.ok(html.includes('id="waves-note"'), 'manca la riga che spiega lo sblocco');
  assert.ok(menuSource.includes("$('waves-note')"), 'la riga non viene aggiornata dal menu');
  assert.ok(html.includes('id="wavesover"'), 'manca il finale');
  assert.ok(html.includes('id="btn-wavesover-menu"'));
  // La squadra non si compone più dentro il pannello delle ondate: a partita
  // finita si passa dal pannello #team, che serve anche alla rigiocata di una
  // tappa. Il nome della modalità resta, ma lo scrive la schermata della
  // squadra (src/ui/team.js).
  assert.ok(!html.includes('id="waves-list"'), 'la vecchia lista della squadra è rimasta in pagina');
  assert.ok(!html.includes('id="btn-waves-start"'), 'il vecchio via delle ondate è rimasto in pagina');
  assert.ok(html.includes('id="team"'), 'manca il pannello della squadra');
  assert.ok(ui.includes('openTeam(progress, info = {})'));
  assert.ok(ui.includes('WAVES_TITLE'), 'il nome della modalità deve comparire nel pannello della squadra');
  assert.ok(ui.includes('renderWavesOver(stats = {}, onMenu)'));
  assert.ok(ui.includes('wavesReady(progress)'));
  assert.ok(css.includes('.team-grid'));
  assert.ok(css.includes('.team-card.picked'));
});

test('il record delle ondate entra nei salvataggi senza rompere i vecchi file', () => {
  const progression = read('./src/progression.js');
  const savefile = read('./src/savefile.js');
  assert.ok(progression.includes('waves: { best: clampInt(value.waves?.best, 0, 9999, 0) }'));
  assert.ok(savefile.includes("waves: { best: clamp(normalized.waves?.best, 0, MAX_WAVES) }"));
  assert.ok(savefile.includes('Record delle ondate fuori intervallo'));
});

/** Banco di prova dell'arena: un fotogramma vero di stepWaves, senza browser. */
const arenaScreen = () => {
  const scene = new THREE.Scene();
  const world = new World(scene, WAVE_LEVEL, {});
  const fx = { burst() {}, sweep() {}, update() {}, clear() {}, ring() {}, fart() {} };
  const g = {
    mode: 'waves', state: 'play', scene, world, kills: 0, gems: [], enemies: [], thrown: [], allies: [],
    bosses: [], shots: [], crates: [], friends: [], doors: [], relics: [], hints: new Set(),
    time: 0, activePowers: {}, waveSpawnT: 0, waveTimer: 3, streak: {}, ammo: {},
    audio: { sfx() {} }, fx, hintOnce() {}, onBossDefeated() {}, gainAmmo() {}, collectGem() {},
    noShotT: 0, throwCd: 0,
  };
  g.player = {
    p: new THREE.Vector3(-16, 0.05, -16), facing: 0, charging: 0, hp: 3, hpMax: 3,
    health: 3, healthMax: 3, robot: false, chargeStall: 0, stallMax: 1,
    update() { return { slap: true }; },
  };
  const ui = { updateDamage() {}, clearDamage() {}, setHud() {}, setBoss() {}, toast() {}, show() {}, dialog() {} };
  const api = {
    g, scene, playerLight: { intensity: 0 }, sun: { intensity: 0 },
    hemi: { color: { setHex() {} }, intensity: 0 }, hint: {},
    input: { hit: () => false, reset() {} }, persist() {}, progress: {}, ui, fx, audio: g.audio, cheats: {},
    updatePowers() {}, movementYaw: () => 0, chargeCollisions() {}, settleCrowd() {},
    weaponStrike() {}, throwShot() {},
    announceLifeLost() {}, THROW_COOLDOWN: 0.4, clearLevel() {},
  };
  return { g, api, screen: createWavesScreen(api) };
};

/** Ondata 1 con tutti e quattro i nemici già comparsi. */
const armedRun = (total = waveCount(1)) => {
  let run = beginWave(newWaveRun({ squad: [] }), 1);
  for (let i = 0; i < total; i++) run = registerSpawn(run, 1);
  return run;
};

test('in arena l’uccisione conta quando il nemico cade, anche col colpo di basso', () => {
  const { g, api, screen } = arenaScreen();
  g.waveRun = armedRun();
  assert.equal(pendingSpawns(g.waveRun), 0, 'l’ondata deve avere tutti i nemici in scena');
  const enemy = new Enemy(g, waveFoe('guard', 1), new THREE.Vector3(-15, 0.45, -16));
  g.enemies.push(enemy);
  // Il colpo di basso uccide dentro la fase di attacco, cioè prima che il
  // vecchio conteggio a differenza di g.kills cominciasse a misurare.
  api.weaponStrike = () => { enemy.hit(g, 'slap', 99); };
  screen.stepWaves(1 / 60);
  assert.equal(enemy.dead, true, 'il nemico deve cadere');
  assert.equal(g.kills, 1);
  assert.equal(g.waveRun.remaining, waveCount(1) - 1, 'l’uccisione deve entrare nel conto dell’ondata');
  assert.equal(g.waveRun.phase, 'play');
});

test('in arena l’ondata si chiude a conto esaurito e la successiva parte da sola', () => {
  const { g, api, screen } = arenaScreen();
  const total = waveCount(1);
  g.waveRun = armedRun(total);
  api.weaponStrike = () => {
    const target = g.enemies.find((enemy) => !enemy.dead);
    if (target) target.hit(g, 'slap', 99);
  };
  for (let i = 0; i < total; i++) {
    g.enemies.push(new Enemy(g, waveFoe('guard', 1), new THREE.Vector3(-15, 0.45, -16)));
    screen.stepWaves(1 / 60);
    assert.equal(g.waveRun.remaining, total - 1 - i, `restano ${total - 1 - i} nemici`);
    // Con la mappa vuota e il conto aperto la partita si bloccherebbe: qui il
    // conto si chiude insieme all’ultimo nemico.
    if (i === total - 1) {
      assert.equal(g.waveRun.phase, 'cleared', 'a conto zero l’ondata è chiusa');
      assert.equal(g.waveRun.remaining, 0);
    }
  }
  assert.equal(g.enemies.length, 0, 'in mappa non deve restare nessuno');
  // L’intermezzo: dopo la pausa parte l’ondata 2, più lunga di tre.
  for (let i = 0; i < 220 && g.waveRun.wave === 1; i++) screen.stepWaves(1 / 60);
  assert.equal(g.waveRun.wave, 2, 'la seconda ondata deve partire da sola');
  assert.equal(g.waveRun.remaining, waveCount(2));
  assert.equal(g.waveRun.phase, 'play');
});

test('in arena i colpi a distanza volano e si spengono come nelle tappe', () => {
  const { g, screen } = arenaScreen();
  g.waveRun = armedRun();
  const shot = { dead: false, frames: 0, update() { this.frames += 1; }, dispose() {} };
  g.thrown.push(shot);
  screen.stepWaves(1 / 60);
  assert.equal(shot.frames, 1, 'il colpo deve essere aggiornato anche nell’arena');
  shot.dead = true;
  screen.stepWaves(1 / 60);
  assert.equal(g.thrown.length, 0, 'un colpo spento va tolto dalla lista');
});

test('la comparsa usa il passo dell’ondata, non un numero fisso', () => {
  const { g, screen } = arenaScreen();
  g.waveRun = beginWave(newWaveRun({ squad: [] }), 1);
  screen.stepWaves(1 / 60);
  assert.equal(g.enemies.length, 1, 'il primo nemico deve comparire');
  assert.equal(g.waveSpawnT, waveSpec(1).interval, 'il passo viene dal piano dell’ondata');
  assert.notEqual(g.waveSpawnT, 1.05, 'il vecchio passo fisso non deve tornare');
});

console.log(`\n${passed} test sulla modalità a ondate superati`);
