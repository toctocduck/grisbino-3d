// Schermata: Gabbia dei Sette. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import * as THREE from 'three';
import { World } from '../world.js';
import { Player } from '../player.js';
import { audioBridge } from '../audio-bridge.js';
import { Boss, fartAttack, sweepDead } from '../entities.js';
import { sliceStreakReset } from '../slices.js';
import { emptyActive, powerupHud } from '../powerups.js';
import { BASS_WEAPON } from '../weapons.js';
import { GRISBINO_LIVES } from '../avatar.js';
import { BOSS_RUSH_LEVEL, BOSS_RUSH_TITLE, RUSH_FRIEND, beginBoss, bossRushStatus, bossRushUnlocked, bossRushWon, bossTimeout, endBossRush as closeBossRush, currentBoss, grantBossRushFriend, mutatorSummary, newBossRushRun, nextBoss, normalizeBossRushRecord, registerBossDown } from '../boss-rush.js';
import { touchDevice } from '../device.js';
import { applyCheatMods } from '../cheats.js';

export function createBossrushScreen(api) {
  const { cheats, g, hemi, hint, input, persist, playerLight, progress, scene, sun, ui, fx, audio } = api;
/* ---------- zona extra: «La Gabbia dei Sette» ---------- */

const BOSS_RUSH_READY_DELAY = 1.6;
const BOSS_RUSH_CLEAR_DELAY = 2.6;

/** Record della gabbia: punti, boss in fila, tentativi fatti. */
function bossRushRecord() {
  return normalizeBossRushRecord(progress.bossrush);
}

/** La zona esiste solo a partita finita: prima dei titoli di coda non c'è. */
function bossRushOpen() {
  return bossRushUnlocked(progress);
}

function openBossRushPanel() { api.openPanel('bossrush'); }

/** Il record si aggiorna a fine partita, mai durante: si scrive una volta sola. */
function saveBossRushRecord(run) {
  const record = bossRushRecord();
  const best = Math.max(record.best, Math.max(0, Math.floor(Number(run?.score) || 0)));
  const cleared = Math.max(record.cleared, Math.max(0, Math.floor(Number(run?.cleared) || 0)));
  const runs = Math.max(record.runs, Math.max(0, Math.floor(Number(run?.seed) || 0)));
  progress.bossrush = normalizeBossRushRecord({ best, cleared, runs });
  persist();
  return progress.bossrush;
}

/**
 * Ingresso nella gabbia: un piano solo, quello dell'arena delle ondate, nessun
 * alleato, sette boss in fila e tre mutatori pescati dal numero di tentativi.
 * I cuori sono quelli del gatto: qui non si comprano.
 */
function startBossRush() {
  if (!bossRushOpen()) {
    ui.toast('La gabbia si apre a partita finita: chiudi l’ultima tappa delle dieci zone.', 4200);
    return;
  }
  clearTimeout(api.hintTimer); audioBridge.menuMusic(false); api.primeAudio(); input.reset(); api.clearLevel();
  // Il ring del torneo, non l'arena a stanze delle ondate: qui si combatte a
  // viso aperto e il piano è una piazza con la pedana in mezzo.
  const def = BOSS_RUSH_LEVEL;
  const record = bossRushRecord();
  const seed = record.runs + 1;
  g.mode = 'bossrush'; g.state = 'play'; g.levelIndex = -1;
  g.slices = 0; g.goalCount = 0; g.gemTotal = 0; g.gemGoal = 0; g.kills = 0; g.time = 0; g.freedNow = 0;
  g.hints = new Set(); g.noShotT = 0; g.throwCd = 0; g.ammo = {}; sliceStreakReset(g.streak);
  g.activePowers = emptyActive(); g.shieldNoise = 0; g.powerHint = null;
  g.enemies = []; g.gems = []; g.doors = []; g.friends = []; g.bosses = []; g.relics = []; g.shots = [];
  g.allies = []; g.waveRun = null;
  g.rushRun = newBossRushRun({ seed, hearts: GRISBINO_LIVES });
  g.rushTimer = BOSS_RUSH_READY_DELAY;
  progress.bossrush = normalizeBossRushRecord({ ...record, runs: seed });
  persist();
  scene.background = api.skyTexture(def.sky[0], def.sky[1]);
  g.worldFog = new THREE.Fog(def.fog, def.atmosphere.fogNear, def.atmosphere.fogFar); scene.fog = g.worldFog;
  g.levelHemi = def.atmosphere.hemi;
  hemi.color.setHex(g.levelHemi); hemi.intensity = 0.9; sun.intensity = 1.2; playerLight.intensity = 0;
  g.world = new World(scene, def, { lowPower: touchDevice });
  g.player = new Player(g.world, {
    rules: def.rules, hpMax: GRISBINO_LIVES, onHurt: api.playerHurt, onShield: api.shieldBlock,
    boots: progress.boots, bass: progress.kit.bass,
  });
  g.player.weapon = BASS_WEAPON;
  applyCheatMods(g.player, cheats);
  api.announceWeapon(BASS_WEAPON);
  scene.add(g.player.mesh);
  g.player.reset(g.world.start);
  api.cameraRig.options.distance = api.camDistance;
  api.resetCameraBehind();
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.done, false); ui.show(ui.gameover, false);
  ui.show(ui.wavesover, false); ui.show(ui.teamPanel, false);
  ui.show(ui.bossrush, false); ui.show(ui.bossrushover, false);
  ui.setRule('Sette boss, cuori che non tornano');
  ui.show(ui.hud, true); ui.show(hint, true);
  ui.setBoss(null);
  ui.toast(BOSS_RUSH_TITLE, 3200);
  ui.dialog(BOSS_RUSH_TITLE, mutatorSummary(g.rushRun.mutators), 5200);
  api.startMusic(def.music);
  api.hintTimer = setTimeout(() => ui.show(hint, false), 9000);
}

/** Il boss della fila entra al centro dell'arena, con i suoi cuori pieni. */
function spawnRushBoss() {
  const run = g.rushRun;
  if (!run) return false;
  const foe = currentBoss(run);
  if (!foe) return false;
  const arena = g.world?.arena;
  const pos = arena
    ? new THREE.Vector3(arena.x, arena.y, arena.z)
    : new THREE.Vector3(g.world?.start?.x || 0, g.world?.start?.y || 0, g.world?.start?.z || 0);
  const boss = new Boss(g, { kind: foe.kind, name: foe.name, color: foe.color, hp: foe.hp }, pos);
  // La classe Boss fissa la velocità a 3.4: i mutatori la cambiano qui, senza
  // toccare il resto del repertorio.
  boss.speed = foe.speed;
  g.bosses.push(boss); g.enemies.push(boss); g.boss = boss;
  g.rushRun = beginBoss(run);
  if (foe.timeLimit) g.rushRun.timeLimit = foe.timeLimit;
  g.rushTimer = 0;
  const status = bossRushStatus(g.rushRun);
  ui.setBoss(foe.name, 1);
  ui.dialog(foe.name, `Boss ${status.number} di ${status.total}.${foe.timeLimit ? ` Cronometro: ${foe.timeLimit} secondi.` : ''}`, 3800);
  ui.toast(`Boss ${status.number} di ${status.total}: ${foe.name}`, 2600);
  fx.burst(pos.clone().setY(pos.y + 1.5), foe.color, 20, 6);
  audio.sfx('powerup');
  return true;
}

/** Orologio della gabbia: attesa, boss in campo, caduta, respiro, prossimo. */
function updateBossRush(dt) {
  const run = g.rushRun;
  if (!run) return;
  if (run.phase === 'ready') {
    g.rushTimer -= dt;
    if (g.rushTimer <= 0) spawnRushBoss();
    return;
  }
  if (run.phase === 'fight') {
    g.rushRun = { ...run, bossTime: (run.bossTime || 0) + dt };
    const foe = currentBoss(g.rushRun);
    if (foe?.timeLimit && g.rushRun.bossTime >= foe.timeLimit) {
      g.rushRun = bossTimeout(g.rushRun);
      finishBossRush('timeout');
      return;
    }
    if (g.bosses.some((boss) => !boss.dead)) return;
    g.rushRun = registerBossDown(g.rushRun, g.rushRun.bossTime);
    const points = g.rushRun.lastPoints || 0;
    // Il mutatore «Secco» toglie la ricarica: le munizioni restano quelle che
    // erano quando il boss è caduto.
    if (g.rushRun.refill === false) g.ammo = {};
    g.rushTimer = BOSS_RUSH_CLEAR_DELAY;
    ui.setBoss(null);
    ui.toast(`Boss battuto: +${points} punti.`, 2600);
    ui.dialog('Boss battuto', `+${points} punti. Punteggio ${g.rushRun.score}. ${g.rushRun.cleared === g.rushRun.total ? 'La gabbia è vuota.' : 'Arriva il prossimo.'}`, 3000);
    audio.sfx('powerup');
    return;
  }
  if (run.phase === 'cleared') {
    g.rushTimer -= dt;
    if (g.rushTimer > 0) return;
    const moved = nextBoss(g.rushRun);
    g.rushRun = moved;
    if (moved.phase === 'over') { finishBossRush('won'); return; }
    spawnRushBoss();
  }
}

/** Fine della gabbia: record, pannello e ritorno al menu. */
function finishBossRush(reason = 'ko') {
  if (g.state !== 'play' || g.mode !== 'bossrush') return;
  g.rushRun = closeBossRush(g.rushRun, reason);
  const run = g.rushRun;
  g.state = 'bossrushover';
  input.reset(); api.stopMusic(); document.exitPointerLock?.();
  ui.clearDamage();
  ui.show(ui.hud, false); ui.show(hint, false);
  ui.setBoss(null);
  const record = saveBossRushRecord(run);
  // Il premio si scrive dopo il record, e solo se la fila è caduta tutta:
  // Gioppino non si prende altrove, quindi chi svuota la gabbia se lo tiene
  // anche nelle partite successive.
  const prize = grantBossRushFriend(progress, run);
  if (prize) persist();
  ui.renderBossRushOver({
    won: bossRushWon(run),
    reason: run?.reason || reason,
    reached: bossRushStatus(run).number,
    cleared: run?.cleared || 0,
    score: run?.score || 0,
    best: record.best,
    mutators: run?.mutators || [],
    friend: RUSH_FRIEND,
    friendNew: prize,
  }, () => { ui.show(ui.bossrushover, false); api.toMenu(); });
  if (prize) ui.toast(`${RUSH_FRIEND} entra nella banda: bastonata e fette di polenta taragna.`, 5200);
  ui.show(ui.bossrushover, true);
  audio.sfx('die');
}

/** Un fotogramma della gabbia: giocatore, boss di turno e orologio. */
function stepBossRush(dt) {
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
  if (events.slapBlocked) { audio.sfx('clang'); ui.toast('Serve il basso: nella gabbia arriva con i quattro stivali.', 2400); }
  if (events.slap) api.weaponStrike();
  if (g.throwCd > 0) g.throwCd -= dt;
  if (input.hit('KeyQ', 'Mouse0')) api.throwShot();
  api.chargeCollisions();
  if (events.fell) player.respawn();
  // Anche `thrown` e `shots` girano: prima i colpi del giocatore e quelli dei
  // boss, creati ma mai aggiornati qui, restavano fermi in scena per tutta la
  // gabbia. `fading` tiene un istante la mesh di un colpo atterrato, che deve
  // dissolversi invece di sparire di colpo.
  for (const key of ['gems', 'enemies', 'thrown', 'shots']) {
    g[key].forEach((entity) => { if (!(cheats.freeze && key === 'enemies')) entity.update?.(dt, g); });
    g[key] = sweepDead(g[key], g);
  }
  api.settleCrowd();
  fx.update(dt);
  if (g.state !== 'play') return;
  updateBossRush(dt);
  if (g.state !== 'play') return;
  api.announceLifeLost(player);
  if (player.hp <= 0) { finishBossRush('ko'); return; }
  if (g.state !== 'play') return;
  const status = bossRushStatus(g.rushRun);
  ui.setHud({
    hp: player.hp, hpMax: player.hpMax, health: player.health, healthMax: player.healthMax,
    robot: player.robot, stall: player.chargeStall, stallMax: player.stallMax,
    slices: 0,
    powerups: powerupHud(progress, g.activePowers), friends: 0, friendsTotal: 1,
    level: `Boss ${status.number}/${status.total}`, gemGoal: 0, goalCount: 0,
  });
}
  return { BOSS_RUSH_CLEAR_DELAY, BOSS_RUSH_READY_DELAY, bossRushOpen, bossRushRecord, finishBossRush, openBossRushPanel, saveBossRushRecord, spawnRushBoss, startBossRush, stepBossRush, updateBossRush };
}
