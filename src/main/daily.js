// Schermata: Corsa del giorno. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import * as THREE from 'three';
import { World } from '../world.js';
import { Player } from '../player.js';
import { audioBridge } from '../audio-bridge.js';
import { LEVELS } from '../levels.js';
import { fartAttack, populateDaily, sweepDead } from '../entities.js';
import { sliceStreakReset } from '../slices.js';
import { emptyActive, powerupHud } from '../powerups.js';
import { BASS_WEAPON } from '../weapons.js';
import { GRISBINO_LIVES } from '../avatar.js';
import { WAVE_LEVEL } from '../waves.js';
import { BOSS_RUSH_LEVEL } from '../boss-rush.js';
import { mulberry32 } from '../util.js';
import { touchDevice } from '../device.js';
import { dailyCode, dailyLabel, dailyRecordFor, dailyTime, planDaily, recordDailyRun, worldPlan } from '../daily.js';
import { applyCheatMods } from '../cheats.js';

export function createDailyScreen(api) {
  const { cheats, g, hemi, hint, input, persist, playerLight, progress, scene, sun, ui, audio, fx } = api;
/* ---------- corsa del giorno ---------- */

/**
 * La traccia della modalità in corso: la corsa del giorno porta la sua, pescata
 * insieme allo scenario, e senza pista resta quella dell'ultima tappa.
 */
function modeMusic() {
  if (g.mode === 'daily') return g.dailyDef?.music;
  if (g.mode === 'waves') return WAVE_LEVEL.music;
  if (g.mode === 'bossrush') return BOSS_RUSH_LEVEL.music;
  return LEVELS[g.levelIndex]?.music;
}

/**
 * Il validatore lavora su un mondo vero, non su una copia del generatore: si
 * costruisce il candidato in una scena usa e getta, si legge la catena delle
 * isole e la si butta. Nessuna geometria di questi mondi arriva mai al
 * renderer, quindi non costa memoria di scheda video.
 */
function probeDailyWorld(def) {
  return worldPlan(new World(new THREE.Scene(), def, { lowPower: true }));
}

/** Le isole della pista, compresa la partenza, per il pannello di fine corsa. */
function dailyIslandCount() {
  return Math.max(0, (g.dailyPlan?.plan?.islands || []).length);
}

/**
 * Regole della corsa: quelle del giorno più la direzione del vento, che soffia
 * dalla partenza verso il punto di arrivo, cioè contro chi corre.
 */
function dailyPlayerRules(def, world) {
  const rules = { ...(def.rules || {}) };
  const start = world?.start;
  const arena = world?.arena;
  if (Number(rules.wind) > 0 && start && arena) {
    rules.windDir = Math.atan2(start.x - arena.x, start.z - arena.z);
  }
  return rules;
}

/**
 * Ingresso nella corsa del giorno: pista generata dalla data, validata prima di
 * giocarla, nessun amico, nessun boss, nessuna fetta. Il traguardo è l'arena.
 */
function startDaily() {
  clearTimeout(api.hintTimer); audioBridge.menuMusic(false); api.primeAudio(); input.reset(); api.clearLevel();
  const code = dailyCode(new Date());
  const planned = planDaily({ code, probe: probeDailyWorld });
  const def = planned.def;
  g.mode = 'daily'; g.state = 'play'; g.levelIndex = -1;
  g.dailyCode = code; g.dailyDef = def; g.dailyPlan = planned; g.dailyWin = false;
  g.dailyHazards = def.hazards || null; g.noGemDrops = true;
  g.slices = 0; g.goalCount = 0; g.gemTotal = 0; g.gemGoal = 0; g.kills = 0; g.time = 0; g.freedNow = 0;
  g.hints = new Set(); g.noShotT = 0; g.throwCd = 0; g.ammo = {}; sliceStreakReset(g.streak);
  g.activePowers = emptyActive(); g.shieldNoise = 0; g.powerHint = null;
  g.enemies = []; g.gems = []; g.doors = []; g.friends = []; g.bosses = []; g.relics = []; g.shots = [];
  if (scene.background?.isTexture) scene.background.dispose();
  scene.background = api.skyTexture(def.sky[0], def.sky[1]);
  const mood = def.atmosphere || {};
  g.worldFog = new THREE.Fog(def.fog, mood.fogNear ?? 36, mood.fogFar ?? 130); scene.fog = g.worldFog;
  g.levelHemi = mood.hemi ?? 0xffffff;
  hemi.color.setHex(g.levelHemi); hemi.intensity = 0.9; sun.intensity = 1.2; playerLight.intensity = 0;
  g.world = new World(scene, def, { lowPower: touchDevice });
  // Il vento della corsa soffia contro il senso della pista: la direzione si
  // ricava dalla partenza e dall'arena, non da un asse fisso.
  g.player = new Player(g.world, {
    rules: dailyPlayerRules(def, g.world),
    hpMax: GRISBINO_LIVES, onHurt: api.playerHurt, onShield: api.shieldBlock,
    boots: progress.boots, bass: progress.kit.bass,
  });
  g.player.weapon = BASS_WEAPON;
  applyCheatMods(g.player, cheats);
  scene.add(g.player.mesh);
  g.player.reset(g.world.start);
  const firstDaily = g.world.path?.[1];
  if (firstDaily) {
    g.player.facing = Math.atan2(firstDaily.x - g.player.p.x, firstDaily.z - g.player.p.z);
    g.player.mesh.rotation.y = g.player.facing;
  }
  // Edifici, trampolini e nemici assortiti: i collider dei prop li aveva già il
  // mondo, i modelli nascono qui (senza questo passo erano muri invisibili).
  populateDaily(g, def, mulberry32(def.seed + 7));
  api.cameraRig.options.distance = api.camDistance;
  api.resetCameraBehind();
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.done, false); ui.show(ui.gameover, false);
  ui.show(ui.teamPanel, false); ui.show(ui.wavesover, false); ui.show(ui.bossrush, false); ui.show(ui.bossrushover, false);
  ui.setRule(def.hazards?.label
    ? `Corsa del giorno: raggiungi l’arena. Oggi: ${def.hazards.label}`
    : 'Corsa del giorno: raggiungi l’arena');
  ui.show(ui.hud, true); ui.show(hint, true);
  ui.setBoss(null);
  const fallbackLine = planned.fallback ? ' Pista di riserva: il generatore ha fatto i capricci.' : '';
  const hazardLine = def.hazards?.label ? ` Ostacoli di oggi: ${def.hazards.label}.` : '';
  ui.toast(`Corsa del ${dailyLabel(code)}. ${dailyIslandCount()} isole fino all’arena.${hazardLine}${fallbackLine}`, 4200);
  api.startMusic(def.music);
  api.hintTimer = setTimeout(() => ui.show(hint, false), 9000);
}

/** Traguardo raggiunto: si è sopra l'arena, non solo vicini. */
function dailyGoalReached(player) {
  const arena = g.world?.arena;
  if (!arena || !player) return false;
  return Math.abs(player.p.y - arena.y) <= 3
    && Math.abs(player.p.x - arena.x) <= arena.w / 2 - 1
    && Math.abs(player.p.z - arena.z) <= arena.d / 2 - 1;
}

/**
 * Fine della corsa: il tempo entra nel record del giorno solo se si arriva
 * all'arena, i tentativi si contano sempre. La pista è la stessa della data:
 * rigiocare non cambia il percorso, cambia il tempo.
 */
function finishDaily(win, reason = '') {
  if (g.state !== 'play') return;
  g.state = 'dailyover'; g.dailyWin = win === true;
  input.reset(); api.stopMusic(); document.exitPointerLock?.();
  ui.clearDamage(); ui.show(ui.hud, false); ui.show(hint, false); ui.setBoss(null);
  const code = g.dailyCode || dailyCode(new Date());
  const time = Math.max(0, g.time);
  progress.daily = recordDailyRun(progress.daily, code, time, { done: win === true });
  persist();
  const record = dailyRecordFor(progress.daily, code);
  audio.sfx(win ? 'powerup' : 'die');
  ui.renderDaily({
    win: win === true, code, label: dailyLabel(code),
    time: dailyTime(time), best: record.best ? dailyTime(record.best) : '', runs: record.runs,
    islands: dailyIslandCount(), reason,
  }, () => { ui.show(ui.done, false); api.launchDaily(); }, () => { ui.show(ui.done, false); api.toMenu(); });
  ui.show(ui.done, true);
}

/**
 * Un fotogramma della corsa: la pista, i suoi ostacoli e i nemici assortiti.
 * Niente fette, niente amici, niente boss: il traguardo è l'arena.
 */
function stepDaily(dt) {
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
  // I nemici della corsa si abbattono con le armi di sempre: il basso davanti e
  // il TURBO dietro.
  if (events.charge) { audio.sfx('fart'); fx.fart(player.p, player.facing); fartAttack(g, player); }
  if (events.slapBlocked) { audio.sfx('clang'); ui.toast('Serve il basso: nella corsa arriva insieme agli stivali.', 2400); }
  if (events.slap) api.weaponStrike();
  if (events.fell) player.respawn();
  if (g.throwCd > 0) g.throwCd -= dt;
  // Nemici e trampolini: i nemici della corsa sono mostri normali, quindi
  // seguono, toccano e si abbattono come nelle tappe della storia.
  // Stesse chiavi della corsa: se in pista arrivano boss o colpi, devono
  // muoversi e uscire di scena come nella storia.
  for (const key of ['enemies', 'springs', 'thrown', 'shots']) {
    g[key].forEach((entity) => entity.update?.(dt, g));
    g[key] = sweepDead(g[key], g);
  }
  api.chargeCollisions();
  fx.update(dt);
  if (g.state !== 'play') return;
  if (player.hp <= 0) { finishDaily(false, 'Hai finito le sette vite. La pista resta la stessa.'); return; }
  if (dailyGoalReached(player)) { finishDaily(true); return; }
  ui.setHud({
    hp: player.hp, hpMax: player.hpMax, health: player.health, healthMax: player.healthMax,
    robot: player.robot, stall: player.chargeStall, stallMax: player.stallMax,
    slices: 0, friendsHidden: true,
    powerups: powerupHud(progress, g.activePowers), friends: 0, friendsTotal: 0,
    level: `Corsa ${dailyTime(g.time)}`, gemGoal: 0, goalCount: 0,
    wind: events.wind, windEnabled: Boolean(player.rules?.wind),
  });
  ui.setBoss(null);
}
  return { dailyGoalReached, dailyIslandCount, dailyPlayerRules, finishDaily, modeMusic, probeDailyWorld, startDaily, stepDaily };
}
