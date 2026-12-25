// Schermata: Ondate. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import * as THREE from 'three';
import { World } from '../world.js';
import { Player } from '../player.js';
import { audioBridge } from '../audio-bridge.js';
import { LEVELS, findFriend } from '../levels.js';
import { Enemy, fartAttack } from '../entities.js';
import { sliceStreakReset } from '../slices.js';
import { emptyActive, powerupHud } from '../powerups.js';
import { buildFriendAvatar } from '../models.js';
import { BASS_WEAPON, weaponFor } from '../weapons.js';
import { GRISBINO_LIVES, livesFor } from '../avatar.js';
import { natureSummary } from '../affinity.js';
import { Ally } from '../allies.js';
import { WAVES_ALLY_HEARTS, WAVES_TITLE, WAVE_LEVEL, activeHero, allyDown, beginWave, heroDown, newWaveRun, pendingSpawns, registerKill, registerSpawn, squadAlive, squadSelection, waveFoe, waveSpec, waveStatus, wavesUnlocked } from '../waves.js';
import { touchDevice } from '../device.js';
import { applyCheatMods } from '../cheats.js';

export function createWavesScreen(api) {
  const { cheats, g, hemi, hint, input, persist, playerLight, progress, scene, sun, ui, fx, audio } = api;
/* ---------- modalità «GRISBINO CI HAI ROTTO IL C4220!» ---------- */

const WAVES_READY_DELAY = 1.4;
const WAVES_CLEAR_DELAY = 3.2;

/** Le tappe che contano per la fine del gioco: l'Archivio resta un extra. */
function wavesTotalLevels() {
  return LEVELS.filter((level) => !level.legacy).length;
}

function wavesOpen() {
  return wavesUnlocked(api.completedCount(), wavesTotalLevels());
}

function wavesBest() {
  return Math.max(0, Math.floor(Number(progress.waves?.best) || 0));
}

/**
 * Ingresso nell'arena: un piano solo, quattro stanze, la squadra scelta e
 * la prima ondata dopo un respiro. Nessun portale, nessun cimelio, nessun boss:
 * qui si sopravvive e basta.
 */
function startWaves(squadNames = []) {
  if (!wavesOpen()) {
    ui.toast('Le ondate si aprono a partita finita: completa tutte le tappe della storia.', 4200);
    return;
  }
  const squad = squadSelection(progress.friends, squadNames);
  clearTimeout(api.hintTimer); audioBridge.menuMusic(false); api.primeAudio(); input.reset(); api.clearLevel();
  const def = WAVE_LEVEL;
  g.mode = 'waves'; g.state = 'play'; g.levelIndex = -1;
  g.slices = 0; g.goalCount = 0; g.gemTotal = 0; g.gemGoal = 0; g.kills = 0; g.time = 0; g.freedNow = 0;
  g.hints = new Set(); g.noShotT = 0; g.throwCd = 0; g.ammo = {}; sliceStreakReset(g.streak);
  g.activePowers = emptyActive(); g.shieldNoise = 0; g.powerHint = null;
  g.enemies = []; g.gems = []; g.doors = []; g.friends = []; g.bosses = []; g.relics = []; g.shots = [];
  g.waveRun = newWaveRun({ squad, hearts: WAVES_ALLY_HEARTS });
  g.waveSpawnT = 0; g.waveTimer = WAVES_READY_DELAY;
  scene.background = api.skyTexture(def.sky[0], def.sky[1]);
  scene.fog = new THREE.Fog(def.fog, def.atmosphere.fogNear, def.atmosphere.fogFar);
  g.levelHemi = def.atmosphere.hemi;
  hemi.color.setHex(g.levelHemi); hemi.intensity = 0.9; sun.intensity = 1.2; playerLight.intensity = 0;
  g.world = new World(scene, def, { lowPower: touchDevice });
  g.world.updateWaveGates(1);
  g.player = new Player(g.world, {
    rules: def.rules, hpMax: GRISBINO_LIVES, onHurt: api.playerHurt, onShield: api.shieldBlock,
    boots: progress.boots, bass: progress.kit.bass,
  });
  g.player.weapon = BASS_WEAPON;
  applyCheatMods(g.player, cheats);
  api.announceWeapon(BASS_WEAPON);
  scene.add(g.player.mesh);
  g.player.reset(g.world.start);
  // La squadra entra in scena intorno a Grisbino, mai dentro un muro: le
  // quattro posizioni sono a raggiera sul primo spiazzo del quadrante 1.
  const angles = [0.6, 2.2, 3.9, 5.4];
  squad.forEach((name, index) => {
    const character = findFriend(name);
    if (!character) return;
    const ally = new Ally(g, character);
    const angle = angles[index % angles.length];
    ally.place(new THREE.Vector3(
      g.world.start.x + Math.sin(angle) * 2.2, g.world.start.y + 0.1,
      g.world.start.z + Math.cos(angle) * 2.2,
    ));
    g.allies.push(ally);
  });
  api.cameraRig.options.distance = api.camDistance;
  api.resetCameraBehind();
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.done, false); ui.show(ui.gameover, false);
  ui.show(ui.wavesover, false); ui.show(ui.waves, false);
  ui.setRule('Sopravvivi alle ondate');
  ui.show(ui.hud, true); ui.show(hint, true);
  ui.setBoss(null);
  ui.toast(WAVES_TITLE, 3200);
  // Entrare soli è concesso: la squadra è un vantaggio, non un pedaggio.
  if (!squad.length && (progress.friends || []).length > 0) {
    setTimeout(() => ui.toast('Sei entrato da solo: scegli fino a quattro compagni nel pannello Ondate.', 4200), 3400);
  }
  api.startMusic(def.music);
  api.hintTimer = setTimeout(() => ui.show(hint, false), 9000);
}

/**
 * Un nemico delle ondate è caduto: il conto si aggiorna subito, non a fine
 * fotogramma. Prima si misurava la differenza di `g.kills` fra due punti del
 * fotogramma, ma il colpo di basso e la carica uccidono prima che quella
 * misura cominci: le uccisioni della mano del giocatore non entravano mai nel
 * conto, l'ondata restava aperta e la mappa vuota.
 */
function noteWaveKill() {
  const run = g.waveRun;
  if (!run || run.phase !== 'play') return;
  if (g.mode !== 'waves' || g.state !== 'play') return;
  const next = registerKill(run, 1);
  g.waveRun = next;
  // L'intermezzo parte quando l'ultimo nemico cade, non un fotogramma dopo.
  if (next.phase === 'cleared') g.waveTimer = 0;
}

/** Punto di comparsa in una zona aperta, lontano dal giocatore. */
function wavesSpawnPoint(zones) {
  const player = g.player;
  const points = (g.world?.spawnPoints || []).filter((point) => point.zone <= zones);
  const far = points.filter((point) => Math.hypot(point.x - player.p.x, point.z - player.p.z) > 7);
  const pool = far.length ? far : points;
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Un nemico dell'ondata: tipo dalla lista, difficoltà dal numero. */
function spawnWaveFoe() {
  const run = g.waveRun;
  if (!run || run.phase !== 'play' || pendingSpawns(run) <= 0) return false;
  const spec = waveSpec(run.wave);
  const alive = g.enemies.filter((enemy) => !enemy.dead).length;
  if (alive >= spec.batch) return false;
  const point = wavesSpawnPoint(spec.zones);
  if (!point) return false;
  const kind = spec.kinds[run.spawned % spec.kinds.length] || 'guard';
  const def = waveFoe(kind, run.wave);
  const pos = new THREE.Vector3(point.x, point.y + 0.4, point.z);
  g.enemies.push(new Enemy(g, def, pos));
  g.waveRun = registerSpawn(run, 1);
  fx.burst(pos.clone().setY(pos.y + 0.8), def.color, 6, 4);
  return true;
}

/** Apre l'ondata: conteggio chiuso, gruppi, zone nuove. */
function announceWave() {
  const run = g.waveRun;
  if (!run) return;
  g.waveRun = beginWave(run);
  const spec = waveSpec(g.waveRun.wave);
  g.waveSpawnT = 0.6; g.waveTimer = 0;
  const zones = g.world?.updateWaveGates(spec.zones) || spec.zones;
  ui.dialog(`Ondata ${spec.index}`, `${spec.total} nemici, ${spec.batch} alla volta. ${zones === 4 ? 'Tutte e quattro le zone sono aperte.' : `Zone aperte: ${zones} di 4.`}`, 3800);
  ui.toast(`Ondata ${spec.index}: ${spec.total} nemici.`, 2400);
  audio.sfx('powerup');
}

/** Orologio delle ondate: attesa, comparsa dei gruppi, chiusura e pausa. */
function updateWaves(dt) {
  const run = g.waveRun;
  if (!run) return;
  if (run.phase === 'ready') {
    g.waveTimer -= dt;
    if (g.waveTimer <= 0) announceWave();
    return;
  }
  if (run.phase === 'play') {
    g.waveSpawnT -= dt;
    if (g.waveSpawnT <= 0) {
      // Il passo fra due comparse arriva dall'ondata: si stringe con il salire
      // dei giri, mentre un tentativo fallito (gruppo pieno) riprova prima.
      g.waveSpawnT = spawnWaveFoe() ? waveSpec(run.wave).interval : 0.4;
    }
    return;
  }
  if (run.phase === 'cleared') {
    if (g.enemies.some((enemy) => !enemy.dead)) return;
    g.waveTimer += dt;
    if (g.waveTimer < WAVES_CLEAR_DELAY) return;
    // Il record si aggiorna a ondata chiusa, non alla morte: chi arriva in
    // fondo alla terza ha diritto alla terza.
    if ((run.wave || 0) > wavesBest()) { progress.waves = { best: run.wave }; persist(); }
    announceWave();
  }
}

/**
 * Chi è in campo esaurisce i cuori: il comando passa al compagno successivo,
 * che lascia la CPU e diventa il giocatore. Se non c'è nessuno, fine partita.
 */
function wavesHeroDown() {
  const run = g.waveRun;
  if (!run) return;
  const fallen = activeHero(run);
  const result = heroDown(run);
  g.waveRun = result.run;
  audio.sfx('die');
  if (!result.next) { endWaves(); return; }
  const character = findFriend(result.next);
  const allyIndex = g.allies.findIndex((ally) => ally.name === result.next);
  const ally = allyIndex >= 0 ? g.allies[allyIndex] : null;
  if (ally) {
    g.player.p.copy(ally.pos); g.player.v.set(0, 0, 0);
    g.allies.splice(allyIndex, 1);
    ally.dispose(g);
  }
  scene.remove(g.player.mesh);
  const weapon = weaponFor(result.next);
  g.player.setAvatar(buildFriendAvatar(result.next, character?.color ?? 0xffffff, weapon), result.next);
  g.player.weapon = weapon;
  g.player.mesh.position.copy(g.player.p);
  scene.add(g.player.mesh);
  g.player.applySpecies(result.next, livesFor(result.next));
  g.player.spawn.copy(g.player.p);
  g.player.respawn(); g.player.invuln = 2.2;
  api.announceWeapon(weapon, result.next);
  fx.burst(g.player.p.clone().setY(g.player.p.y + 1), character?.color ?? 0xffffff, 18, 6);
  ui.dialog(`${result.next} prende il comando`, `${fallen} è ko. ${natureSummary(result.next)} In squadra restano ${squadAlive(g.waveRun)} personaggi.`, 4200);
  ui.toast(`Comando a ${result.next}.`, 2600);
}

/** Fine partita a ondate: record, pannello e ritorno al menu. */
function endWaves() {
  if (g.state !== 'play') return;
  const run = g.waveRun;
  const reached = Math.max(0, Number(run?.wave) || 0);
  g.state = 'wavesover';
  input.reset(); api.stopMusic(); document.exitPointerLock?.();
  ui.clearDamage();
  ui.show(ui.hud, false); ui.show(hint, false);
  ui.setBoss(null);
  const best = Math.max(wavesBest(), reached);
  progress.waves = { best };
  persist();
  ui.renderWavesOver({ wave: reached, kills: Math.max(0, Number(run?.kills) || 0), best, squad: (run?.order || []).slice(1) }, () => {
    ui.show(ui.wavesover, false);
    api.toMenu();
  });
  ui.show(ui.wavesover, true);
  audio.sfx('die');
}

/** Un fotogramma dell'arena: giocatore, compagni, nemici e orologio. */
function stepWaves(dt) {
  ui.updateDamage(dt);
  const player = g.player;
  if (!player) return;
  applyCheatMods(player, cheats);
  g.time += dt;
  g.world.update(dt, g);
  if (g.state !== 'play') return;
  api.updatePowers(dt);
  if (g.state !== 'play') return;
  const events = player.update(dt, input, api.movementYaw());
  if (events.jumped) audio.sfx(events.jumped === 'double' ? 'double' : 'jump');
  if (events.landed) audio.sfx('land');
  if (events.charge) { audio.sfx('fart'); fx.fart(player.p, player.facing); fartAttack(g, player); }
  if (events.slapBlocked) { audio.sfx('clang'); ui.toast('Serve il basso: nell’arena arriva con i quattro stivali.', 2400); }
  if (events.slap) api.weaponStrike();
  if (g.throwCd > 0) g.throwCd -= dt;
  if (input.hit('KeyQ')) api.throwShot();
  api.chargeCollisions();
  if (events.fell) player.respawn();
  // Compagni CPU: attaccano, e i nemici che li toccano tolgono loro un cuore.
  for (const ally of [...g.allies]) {
    ally.update(dt, g);
    for (const enemy of g.enemies) {
      if (enemy.dead || !ally.alive) continue;
      if (Math.hypot(enemy.pos.x - ally.pos.x, enemy.pos.z - ally.pos.z) < 1.3
        && Math.abs(enemy.pos.y - ally.pos.y) < 1.7) ally.hurt(g, 1);
    }
    if (!ally.alive) {
      const index = g.allies.indexOf(ally);
      if (index >= 0) g.allies.splice(index, 1);
      // Il compagno cade davvero: esce anche dalla fila dei comandi, così il
      // cambio avatar non lo resuscita per sbaglio.
      g.waveRun = allyDown(g.waveRun, ally.name);
      ally.dispose(g);
      ui.toast(`${ally.name} è ko.`, 2200);
    }
  }
  // I colpi a distanza volano anche nell'arena: senza questa riga restavano
  // fermi a mezz'aria davanti al giocatore.
  for (const key of ['gems', 'enemies', 'thrown']) {
    g[key].forEach((entity) => { if (!(cheats.freeze && key === 'enemies')) entity.update?.(dt, g); });
    g[key] = g[key].filter((entity) => { if (entity.dead) entity.dispose?.(g); return !entity.dead; });
  }
  api.settleCrowd();
  fx.update(dt);
  if (g.state !== 'play') return;
  updateWaves(dt);
  api.announceLifeLost(player);
  if (player.hp <= 0) wavesHeroDown();
  if (g.state !== 'play') return;
  const status = waveStatus(g.waveRun);
  ui.setHud({
    hp: player.hp, hpMax: player.hpMax, health: player.health, healthMax: player.healthMax,
    robot: player.robot, stall: player.chargeStall, stallMax: player.stallMax,
    slices: 0, slicesInfinite: false,
    powerups: powerupHud(progress, g.activePowers), friends: status.squad,
    friendsTotal: Math.max(1, g.waveRun?.order?.length || 1),
    level: `Ondata ${status.wave || 1}`, gemGoal: 0, goalCount: 0,
  });
  ui.setBoss(status.wave ? `Ondata ${status.wave}` : null, g.waveRun?.total ? 1 - status.remaining / g.waveRun.total : 0);
}
  // Ascoltatore montato una volta sola: conta i nemici che cadono e resta
  // inerte quando l'arena non è in corso (`g.waveRun` è null).
  g.onEnemyKilled = noteWaveKill;
  return { WAVES_CLEAR_DELAY, WAVES_READY_DELAY, announceWave, endWaves, spawnWaveFoe, startWaves, stepWaves, updateWaves, wavesBest, wavesHeroDown, wavesOpen, wavesSpawnPoint, wavesTotalLevels };
}
