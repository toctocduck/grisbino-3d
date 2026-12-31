import * as THREE from 'three';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { audioBridge } from './audio-bridge.js';
import { UI } from './ui.js';
import { LEVELS, GIFT_LESSON } from './levels.js';
import { Boss, Fx, Gem, fartAttack, sweepDead } from './entities.js';
import { addSlices, createSliceStreak, sliceStreakCollect, sliceStreakLive, sliceStreakTick } from './slices.js';
import { frameSeconds, substeps } from './tick.js';
import { AMMO_MAX, shotFor, gainAmmo as addAmmo, ammoLabel } from './projectiles.js';
import { voiceFor } from './voices.js';
import { loadSettings } from './settings.js';
import { loadSave } from './save-load.js';
import { emptyActive, effectState, powerupHud } from './powerups.js';
import { recordCollectible } from './collectibles.js';
import { creditsFor } from './credits.js';
import { MinigameUI } from './minigames.js';
import {
  nextLevelIndex,
  portalStatus,
  portalStatusText as formatPortalStatus,
} from './progression.js';
import { touchDevice, touchUi, tabletDevice, safari } from './device.js';
import { RetroRenderer } from './retro.js';
import { setDreamTime } from './dream.js';
import { setNoirTime } from './noir.js';
import { bootsAfterPickup } from './intro.js';
import { tickShimmer } from './shimmer.js';
import { dailyCode } from './daily.js';
import { windScreenWordFor } from './wind-screen.js';
import { Backdrop, backdropScreenFor } from './backdrop.js';
import { MenuStage } from './menu-stage.js';
// Schermata di caricamento: cinque secondi, barra, consiglio e un modello che gira.
import { applyCheatMods, cheatTimeScale, createCheatState } from './cheats.js';
import { createAudioScreen } from './main/audio.js';
import { createNamesScreen } from './main/names.js';
import { fieldOfViewFor, followDistanceFor } from './camera.js';
import { createCameraScreen } from './main/camera.js';
import { createSaveScreen } from './main/save.js';
import { createScreensScreen } from './main/screens.js';
import { createConsoleScreen } from './main/console.js';
import { createLevelScreen } from './main/level.js';
import { createMinigameScreen } from './main/minigame.js';
import { createPanelsScreen } from './main/panels.js';
import { createSystemScreen } from './main/system.js';
import { createCombatScreen } from './main/combat.js';
import { createCinemaScreen } from './main/cinema.js';
import { createCreditsScreen } from './main/credits.js';
import { createGameoverScreen } from './main/gameover.js';
import { createWavesScreen } from './main/waves.js';
import { createDailyScreen } from './main/daily.js';
import { createBossrushScreen } from './main/bossrush.js';
import { createTutorialScreen } from './main/tutorial.js';
import { createDuelScreen } from './main/duel.js';

const canvas = document.getElementById('c');
const hint = document.getElementById('hint');
// In modalità app il mouse non c'è: la riga in fondo dice i comandi del pollice.
if (hint && touchUi) hint.textContent = 'Levetta: muoviti · Swipe: camera · SALTO tiene la planata · START: pausa';
document.documentElement?.classList.toggle('touch-device', touchDevice);
document.documentElement?.classList.toggle('tablet-device', tabletDevice);
document.documentElement?.classList.toggle('safari', safari);
// Modalità app (?app=1): accende il pad touch in pagina. Sul sito la classe non
// arriva mai, quindi il pad resta spento e invisibile.
document.documentElement?.classList.toggle('touch-ui', touchUi);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = false;
const retro = new RetroRenderer(renderer);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
const hemi = new THREE.HemisphereLight(0xffffff, 0x6a5a4a, 0.75); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.15);
sun.castShadow = false;
scene.add(sun); scene.add(sun.target);
const playerLight = new THREE.PointLight(0xffd23a, 0, 22, 2); scene.add(playerLight);

const input = new Input(canvas), audio = new Sound(), ui = new UI(), minigames = new MinigameUI(audio), fx = new Fx(scene, touchDevice);
// Fondale animato dei pannelli che non hanno una scena 3D da mostrare: uno solo
// per tutta la partita, agganciato al canvas che sta sotto i pannelli. Disegna
// in Canvas 2D, quindi non toglie un contesto WebGL al modello della raccolta.
const backdrop = new Backdrop({ canvas: document.getElementById('backdrop') });
let backdropOff = !backdrop.ok;
// Senza canvas 2D il fondale non esiste: i pannelli tornano al fondo statico in CSS.
if (backdropOff) document.body.classList.add('no-backdrop');
// Palco dei menu: due tele (shader GLSL e scena 3D vera) che si alternano per
// pannello. Vive fuori dal loop del gioco perché serve solo quando si è fermi
// in un menu, e non solleva mai: se WebGL manca, il dataset resta "none" e i
// pannelli si arrangiano col fondo CSS.
const stage = new MenuStage({
  shaderCanvas: document.getElementById('stage-shader'),
  sceneCanvas: document.getElementById('stage-3d'),
});
document.body.dataset.stage = 'none';
/** Pannello del palco per uno stato: home e hub condividono "menu". */

// Audio a due motori: il banco retro Tone.js (audio-bridge) fa musica e alcuni
// effetti, il sintetizzatore WebAudio di audio.js resta come riserva immediata.
// Se il motore retro arriva dopo l'inizio del livello, prende il sopravvento e
// il vecchio motore viene zittito.

ui.onPower = (id) => tryActivatePower(id);
// Le icone dell'audio in home, hub e tomo non hanno uno stato proprio:
// chiamano la stessa funzione del tasto M, e il motore audio dice com'è
// messo. Così i tre pulsanti e la tastiera non possono divergere.
ui.onAudio = () => toggleMute();
ui.mountAudioToggles();
// I tre comandi della home passano dal player: il clic è anche un gesto
// utente, quindi è il posto giusto per accendere il motore audio.
ui.mountHomePlayer({
  onToggle: () => { primeAudio(); homePlayer.toggle(); },
  onNext: () => { primeAudio(); homePlayer.next(); },
  onSeek: (ratio) => { homePlayer.seekRatio(ratio); },
});
ui.setAudioMuted(audio.muted);

if (touchDevice) {
  for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
    document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  }
}

// Salvataggio rapido e partita: la lettura sta in src/save-load.js, che dice
// anche quando il dato in memoria non si legge invece di ripartire in silenzio.
const { progress, issue: saveIssue } = loadSave();
const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(progress)); } catch { /* storage non disponibile */ } };

const cheats = createCheatState();
const g = {
  scene, ui, audio, fx, input, touchDevice, tabletDevice, progress, cheats, state: 'menu', levelIndex: 0, world: null, player: null,
  gems: [], crates: [], enemies: [], friends: [], checkpoints: [], springs: [], decor: [], doors: [], thrown: [], relics: [],
  portal: null, boot: null, boss: null, bosses: [], shots: [],
  goalCount: 0, gemTotal: 0, gemGoal: 0, kills: 0, time: 0, hints: new Set(), freedNow: 0, bossDone: false, relicTotal: 0,
  usedAvatars: [], fallenAvatars: [], zoneKey: '', zoneFreed: [], teamPick: [], slices: 0, throwCd: 0,
  // Colpi per personaggio: un nome assente vale il tetto pieno, quindi si parte
  // con tutte le munizioni e si scrivono solo i personaggi che hanno sparato.
  ammo: {}, noShotT: 0,
  // Serie di fette in corso: il pannello laterale conta questo, non il totale.
  streak: createSliceStreak(),
  // Avatar con cui si è chiusa l'ultima tappa della zona, e le vite che gli
  // restavano: la tappa dopo parte da quelle più una, con la barra piena.
  zoneAvatar: null, zoneLives: null,
  // Modalità a ondate: stato della partita, alleati CPU e contatori di comparsa.
  mode: 'campaign', allies: [], waveRun: null, waveSpawnT: 0, waveTimer: 0,
  // Zona extra: la fila dei sette boss, il respiro fra un boss e l'altro.
  rushRun: null, rushTimer: 0,
  // Corsa del giorno: la pista, il suo piano validato e il codice della data.
  dailyCode: '', dailyDef: null, dailyPlan: null, dailyWin: false, dailyHazards: null,
  // Nella corsa le gemme non si contano: i nemici non ne lasciano.
  noGemDrops: false,
  activePowers: emptyActive(), shieldNoise: 0, powerHint: null,
  /** Colpi rimasti al personaggio in campo: nome assente vuol dire tetto pieno. */
  ammoOf(name) {
    const value = g.ammo[name];
    return Number.isFinite(value) ? Math.max(0, Math.min(AMMO_MAX, value)) : AMMO_MAX;
  },
  setAmmoOf(name, value) { g.ammo[name] = Math.max(0, Math.min(AMMO_MAX, Math.floor(Number(value) || 0))); },
  /** Un nemico abbattuto ricarica di un colpo chi lo ha abbattuto. */
  gainAmmo(amount = 1) {
    const name = g.player?.avatar || 'Grisbino';
    if (effectState(g.activePowers).infiniteAmmo || cheats.infiniteAmmo) return;
    g.setAmmoOf(name, addAmmo(g.ammoOf(name), amount));
  },
  /** Checkpoint e boss: si torna con le munizioni piene, per tutti. */
  refillAmmo() { g.ammo = {}; },
  collectGem(gem) {
    // Le fette sono punteggio: si raccolgono e non si spendono. Le munizioni
    // sono un'altra cosa, vivono per personaggio in g.ammo.
    g.slices = addSlices(g.slices, gem.value); g.goalCount += gem.value;
    sliceStreakCollect(g.streak, gem.value);
    hintThrowOnce();
    audio.sfx('gem');
    // Verso del personaggio in campo: Grisbino o l'amico che ha preso il suo posto.
    audio.voice?.(voiceFor(g.player?.avatar || 'Grisbino'));
    g.tryOpenPortal();
  },
  collectRelic(relic) {
    const fresh = recordCollectible(progress, relic.def.id);
    audio.sfx('gem');
    if (fresh) {
      ui.dialog(relic.def.name, relic.def.desc, 4600);
      ui.toast(`Cimelio in raccolta: ${relic.def.name}`, 2800);
      persist();
    } else ui.toast('Cimelio già in raccolta.', 1600);
  },
  hintOnce(text) { if (!g.hints.has(text)) { g.hints.add(text); ui.toast(text); } },
  onFriendFreed(friend) {
    g.freedNow++;
    if (!progress.friends.includes(friend.def.name)) progress.friends.push(friend.def.name);
    // La squadra della zona si costruisce qui: solo chi è liberato in questa
    // zona può entrare in campo, e chi viene da altre zone resta a casa.
    if (!g.zoneFreed.includes(friend.def.name)) g.zoneFreed.push(friend.def.name);
    persist();
    ui.dialog(friend.def.title, friend.def.line); ui.toast(`${friend.def.name} è libero!`);
    for (let i = 0; i < 6; i++) g.gems.push(new Gem(g, friend.pos.clone().setY(friend.pos.y + 1.5), 5, true));
    g.tryOpenPortal();
  },
  getPortalStatus() {
    const def = LEVELS[g.levelIndex];
    const wanted = Math.max(0, Math.floor(Number(def?.rules?.boot) || 0));
    return portalStatus(def, {
      // Un boss amichevole non si abbatte: contarlo terrebbe il portale chiuso
      // per sempre. Conta solo chi va davvero sconfitto.
      bossesLeft: g.bosses.filter((boss) => !boss.dead && boss.harmless !== true).length,
      tutorialLeft: tutorialLeft() ? 1 : 0,
      friendsLeft: g.friends.filter((friend) => !friend.freed).length,
      collected: g.goalCount, gemGoal: g.gemGoal,
      bootLeft: wanted > 0 && progress.boots < wanted ? 1 : 0,
    });
  },
  collectBoot(pickup) {
    const order = Math.min(4, Math.max(Math.floor(Number(pickup?.order) || 1), progress.boots));
    progress.boots = order;
    persist();
    const def = LEVELS[g.levelIndex];
    // In zona 0 il modello conta gli stivali della lezione: chi arriva con un
    // salvataggio vecchio pieno non deve saltare da zero a quattro in un colpo.
    g.player?.setBootCount(bootsAfterPickup(def, progress, order));
    audio.sfx('powerup');
    if (g.player) {
      fx.ring(g.player.p.clone().setY(g.player.p.y + 0.9), 0xffd23a, 2.6, 0.34);
      fx.burst(g.player.p.clone().setY(g.player.p.y + 1.1), 0xd9a35c, touchDevice ? 8 : 14, 5);
    }
    ui.toast(`Stivale ${order}/4 ${order >= 2 ? '· TURBO attivo' : '· per ora è solo moda'}`, 3200);
    if (def?.bootLine) ui.dialog('Marie Antoine', def.bootLine, 5600);
    g.tryOpenPortal();
  },
  portalStatusText() { return formatPortalStatus(g.getPortalStatus()); },
  tryOpenPortal(announce = true) {
    // Ondate, gabbia e corsa del giorno non hanno portale e non hanno un
    // livello in LEVELS: qui `getPortalStatus` leggerebbe un undefined.
    if (g.mode === 'waves' || g.mode === 'bossrush' || g.mode === 'daily') return { ready: false };
    const status = g.getPortalStatus();
    if (status.ready && g.portal && !g.portal.active) {
      g.portal.show(); audio.sfx('win');
      if (announce) ui.toast('Portale aperto. Entraci per finire il livello.', 4000);
    }
    return status;
  },
  onBossDefeated() {
    // Il pubblico del ring esulta: fuori dal ring non c'è folla e la chiamata
    // non fa niente.
    g.world?.cheerCrowd?.(1);
    const left = g.bosses.filter((boss) => !boss.dead).length;
    if (left > 0) { audio.sfx('free'); ui.toast(`Boss sconfitto. ${left === 1 ? 'Ne resta' : 'Ne restano'} ${left}.`, 3000); return; }
    // Nella gabbia il portale non esiste: la fila la fa andare avanti
    // updateBossRush, e prima questa riga leggeva LEVELS[-1] e buttava giù il
    // gioco appena cadeva il primo boss.
    if (g.mode === 'bossrush' || g.mode === 'waves' || g.mode === 'daily') {
      if (g.mode === 'bossrush' && g.rushRun?.refill !== false) g.refillAmmo();
      return;
    }
    g.bossDone = true;
    // Il boss abbattuto è un premio: munizioni piene per chi è in campo.
    g.refillAmmo();
    const status = g.tryOpenPortal();
    if (!status.ready) { audio.sfx('free'); ui.toast(formatPortalStatus(status), 4200); }
  },
  startMinigame(def, returnTo) { launchMinigame(def, returnTo); },
  complete() {
    if (g.state !== 'play' || !g.portal?.active) return;
    // Doppia serratura: il portale si apre solo con lo stivale raccolto, ma se
    // qualcuno lo aprisse lo stesso (codice, bug, futuro cambio) il passaggio
    // resta chiuso qui, dove si consuma il livello.
    const gate = g.getPortalStatus();
    if (!gate.ready) { ui.toast(formatPortalStatus(gate), 4200); return; }
    g.state = 'complete'; input.reset(); audio.sfx('win'); stopMusic(); document.exitPointerLock?.();
    ui.clearDamage();
    ui.show(hint, false); ui.setBoss(null);
    const def = LEVELS[g.levelIndex];
    const previous = progress.best[def.id] || { gems: 0, friends: 0 };
    progress.best[def.id] = {
      gems: Math.max(Number(previous.gems) || 0, g.goalCount),
      friends: Math.max(Number(previous.friends) || 0, g.freedNow),
      done: true,
    };
    // Lezione della consegna: Marie Antoine dà basso e fondina, quindi Colpo di
    // basso e colpo a distanza si accendono per tutte le zone successive. È la
    // quarta lezione, non l'ultima: la quinta serve a provare proprio questi.
    const gift = def.tutorial === true && Number(def.levelInBlock) === GIFT_LESSON && progress.kit.bass !== true;
    if (gift) {
      progress.kit = { bass: true, slices: true };
      g.player?.setBass(true);
    }
    // L'avatar in campo resta quello con cui si è chiusa la tappa, e porta con
    // sé le vite che gli restano: la tappa dopo ne restituisce una (mai oltre il
    // massimo della specie) e riparte con la barra piena.
    g.zoneAvatar = g.player?.avatar || null;
    g.zoneLives = g.player ? { name: g.zoneAvatar || 'Grisbino', lives: Math.max(0, g.player.hp) } : null;
    persist();
    const seconds = Math.floor(g.time), time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    const stats = { name: def.name, gems: g.goalCount, gemTotal: g.gemTotal, friends: g.freedNow, friendsTotal: def.friends.length, time, ruleName: def.ruleName };
    // Ultima tappa: il portale finale non porta a una schermata di riepilogo,
    // porta ai titoli di coda. La conferma normale resta per le altre 58.
    const credits = creditsFor(def);
    if (credits) { openCredits(credits, stats); return; }
    const next = nextLevelIndex(g.levelIndex, progress);
    ui.renderComplete(stats, next >= 0,
      () => { ui.show(ui.done, false); launchLevel(next, { keepTeam: true }); },
      () => { ui.show(ui.done, false); toMenu(); });
    ui.show(ui.done, true);
  },
};

/* ---------- confine fra bootstrap e schermate ---------- */
// Ogni schermata vive in src/main/<nome>.js, una per file, e riceve questo
// oggetto. Dentro ci sono i contenitori della scena, le poche variabili
// condivise (con accessori, perché sono scalari e vanno scritti da più
// schermate) e, man mano che vengono create, le funzioni delle altre
// schermate. Le schermate non si importano fra loro: passano tutte da qui.
// Stato condiviso fra più schermate: vive nel bootstrap, che ne espone una
// coppia get/set. Chi lo legge o lo scrive lo fa sempre attraverso `api`,
// quindi non esistono due copie dello stesso numero.
let camYaw = 0;
let camDistance = 0;
let hintTimer = 0;
let cinema = null;
let creditsReturn = null;
let panelYaw = null;
let discoPhase = 0;
let discoWas = false;

const api = {};

// Accessori espliciti, uno per variabile: niente eval, niente chiavi a runtime.
Object.defineProperties(api, {
  camYaw: {
    enumerable: true,
    get: () => camYaw,
    set: (value) => { camYaw = value; },
  },
  camDistance: {
    enumerable: true,
    get: () => camDistance,
    set: (value) => { camDistance = value; },
  },
  hintTimer: {
    enumerable: true,
    get: () => hintTimer,
    set: (value) => { hintTimer = value; },
  },
  cinema: {
    enumerable: true,
    get: () => cinema,
    set: (value) => { cinema = value; },
  },
  creditsReturn: {
    enumerable: true,
    get: () => creditsReturn,
    set: (value) => { creditsReturn = value; },
  },
  panelYaw: {
    enumerable: true,
    get: () => panelYaw,
    set: (value) => { panelYaw = value; },
  },
  discoPhase: {
    enumerable: true,
    get: () => discoPhase,
    set: (value) => { discoPhase = value; },
  },
  discoWas: {
    enumerable: true,
    get: () => discoWas,
    set: (value) => { discoWas = value; },
  },
});

Object.assign(api, {
  THREE, canvas, hint, renderer, retro, scene, camera, hemi, sun, playerLight,
  input, audio, ui, minigames, fx, backdrop, stage, g, cheats, progress, loadSave, saveIssue, persist,
});

const screens = {
  audio: createAudioScreen(api),
  names: createNamesScreen(api),
  camera: createCameraScreen(api),
  save: createSaveScreen(api),
  screens: createScreensScreen(api),
  console: createConsoleScreen(api),
  level: createLevelScreen(api),
  minigame: createMinigameScreen(api),
  panels: createPanelsScreen(api),
  system: createSystemScreen(api),
  combat: createCombatScreen(api),
  cinema: createCinemaScreen(api),
  credits: createCreditsScreen(api),
  gameover: createGameoverScreen(api),
  waves: createWavesScreen(api),
  daily: createDailyScreen(api),
  bossrush: createBossrushScreen(api),
  tutorial: createTutorialScreen(api),
  duel: createDuelScreen(api),
};
for (const screen of Object.values(screens)) Object.assign(api, screen);
// Le schermate si vedono solo adesso: le poche cose che una deve dire a
// un'altra alla partenza si fanno qui, non dentro create*Screen.
api.syncCameraModeRow();
// Il carattere scelto in una sessione precedente vale già dal primo disegno,
// non solo dopo che qualcuno apre le impostazioni: la pila e la dimensione
// stanno su <html>, e il <link> di serie cambia href.
ui.applyFont(loadSettings().font);

// Il bootstrap lavora con i nomi delle schermate come se fossero suoi: sono
// const, non cambiano mai, e il resto del file resta leggibile senza prefissi.
const {
  BOSS_RUSH_CLEAR_DELAY, BOSS_RUSH_READY_DELAY, STAGE_STATES, THROW_COOLDOWN, WAVES_CLEAR_DELAY,
  WAVES_READY_DELAY, animateCinemaCast, announceLifeLost, announceWave,
  announceWeapon, applyPowerEffects, availableFriends, bossRushOpen, bossRushRecord, cagedFriends,
  cameraHeight, cameraMode, cameraRig, cameraSticky, chargeCollisions, cheatActions, cheatContext,
  clearLevel, clearScreens, closeConsole, closeCreditsPanel, closePanel, completedCount,
  controllerStatus, currentWeapon, dailyGoalReached, dailyIslandCount, dailyPlayerRules, drawCamera,
  downloadSave, driftPanelCamera, endWaves, failLevel, finishBossRush, finishDaily,
  gameOver, handleDeath, handleSystemInput, hintThrowOnce, homePlayer, launchDaily, launchLevel,
  launchMinigame, loading, mapCenter, modeMusic, movementYaw, openBossRushPanel, openConsole,
  openCredits, openCreditsPanel, openPanel, ostIndexOf, ostPlayer, ostSpectrum, plates,
  playMenuTrack, playerHurt, primeAudio, probeDailyWorld, recentTips, refreshControllerStatus,
  resetCameraBehind, restartZone, saveBossRushRecord, saveFileInput, seenCutscenes, seenVersus,
  setPause, settleCrowd, shieldBlock, showHome, showTome, skyTexture, spawnBoot, spawnRushBoss, updateReticle,
  spawnWaveFoe, stagePanelFor, startBossRush, startCinema, startDaily, startLevel, startMusic,
  startWaves, stepBossRush, stepDaily, stepWaves, stickyAim, stopMusic, stopOstTrack, submitCheat,
  swapToReserve, syncCameraModeRow, throwShot, tipForLevel, toMenu, toggleCameraMode,
  toggleCameraSticky, toggleMute, trackNameplates, tryActivatePower, updateBossRush, updateCamera,
  tutorialBlocking, tutorialEvent, tutorialLeft, updateCinema, updatePowers, updateTutorial, updateWaves,
  wavesBest, wavesHeroDown, wavesOpen, wavesSpawnPoint, wavesTotalLevels, weaponStrike, withLoading, zoneLabel,
} = api;

function step(dt) {
  ui.updateDamage(dt);
  // Zona 0: l'avviso della prova si legge e si chiude prima che il gioco riparta.
  updateTutorial(dt);
  if (tutorialBlocking()) return;
  const player = g.player, def = LEVELS[g.levelIndex], rules = def.rules || {};
  // I codici valgono un frame alla volta: cambiare un interruttore dalla
  // console basta, non serve ricreare il giocatore.
  applyCheatMods(player, cheats);
  g.time += dt;
  if (rules.timeLimit && g.time >= rules.timeLimit) { failLevel('Tempo scaduto. Riprova.'); return; }
  g.world.update(dt, g);
  if (g.state !== 'play') return;
  updatePowers(dt);
  if (g.state !== 'play') return;
  for (const door of g.doors) door.update(dt, g);
  if (g.state !== 'play') return;
  const events = player.update(dt, input, movementYaw());
  if (events.jumped) audio.sfx(events.jumped === 'double' ? 'double' : 'jump');
  // Segnali della lezione: chi si muove, salta, plana, scatta; il resto arriva
  // da combattimento (colpi, poteri, tiri) e dal boss amichevole.
  if (events.jumped) tutorialEvent(events.jumped);
  if (events.jumped && effectState(g.activePowers).jump > 1) tutorialEvent('boostJump');
  if (player.gliding) tutorialEvent('glide');
  if (Math.hypot(player.v.x, player.v.z) > 1.2) tutorialEvent('move');
  if (events.landed) audio.sfx('land');
  if (events.charge) { audio.sfx('fart'); fx.fart(player.p, player.facing); fartAttack(g, player); }
  if (events.chargeBlocked) {
    audio.sfx('clang');
    ui.toast(player.bootCount < 2
      ? 'Il TURBO è un calcio: serve il secondo stivale. Marie Antoine lo nasconde più avanti.'
      : 'Il TURBO non risponde: qui non si può calciare.', 2400);
  }
  if (events.slapBlocked) {
    audio.sfx('clang');
    ui.toast('Grisbino non ha ancora il basso: Marie Antoine lo consegna dopo l’ultimo stivale.', 2600);
  }
  if (events.slap && weaponStrike() > 0) tutorialEvent('slap');
  if (g.noShotT > 0) g.noShotT -= dt;
  sliceStreakTick(g.streak, dt);
  if (g.throwCd > 0) g.throwCd -= dt;
  if (input.hit('KeyQ', 'Mouse0')) throwShot();
  chargeCollisions();
  if (events.fell) {
    // Caduta nel vuoto: si torna al checkpoint con lo stesso personaggio.
    if (cheats.god) { ui.toast('Modalità dio: caduta senza danni.', 1500); player.respawn(); }
    else {
      ui.showDamage('bottom');
      player.loseLife(); audio.sfx('hurt');
      // La caduta costa una vita ma non cambia avatar: se le vite sono finite
      // si passa al compagno, come per un colpo subito.
      if (player.hp <= 0) handleDeath(); else player.respawn();
    }
  }
  if (g.state !== 'play') return;
  announceLifeLost(player);
  if (player.hp <= 0) handleDeath();
  if (g.state !== 'play') return;
  for (const key of ['gems', 'crates', 'enemies', 'friends', 'checkpoints', 'springs', 'thrown', 'relics', 'shots']) {
    // «Congelati» ferma solo i nemici: le fette e i portali devono continuare.
    g[key].forEach((entity) => { if (cheats.freeze && key === 'enemies') return; entity.update?.(dt, g); });
    g[key] = sweepDead(g[key], g);
  }
  // I personaggi si separano dopo essersi mossi: nessuno finisce dentro un altro.
  settleCrowd();
  if (g.boot) {
    g.boot.update(dt, g);
    if (g.boot?.dead) { g.boot.dispose(g); g.boot = null; }
  }
  fx.update(dt);
  if (g.state !== 'play') return;
  g.portal.update(dt, g);
  if (g.state !== 'play') return;

  const arena = g.world.arena;
  const visibleBoss = g.bosses.filter((boss) => !boss.dead && Math.abs(player.p.x - arena.x) < arena.w / 2 + 6 && Math.abs(player.p.z - arena.z) < arena.d / 2 + 6 && Math.abs(player.p.y - arena.y) < 6)
    .sort((a, b) => a.pos.distanceToSquared(player.p) - b.pos.distanceToSquared(player.p))[0];
  if (visibleBoss) ui.setBoss(visibleBoss.name, visibleBoss.hp / visibleBoss.hpMax); else ui.setBoss(null);
  const powers = effectState(g.activePowers);
  ui.setHud({
    hp: player.hp, hpMax: player.hpMax, health: player.health, healthMax: player.healthMax,
    robot: player.robot, stall: player.chargeStall, stallMax: player.stallMax,
    slices: g.slices,
    ammo: g.ammoOf(player.avatar || 'Grisbino'), ammoMax: AMMO_MAX,
    ammoInfinite: powers.infiniteAmmo || cheats.infiniteAmmo,
    ammoLabel: ammoLabel(shotFor(player.avatar || 'Grisbino'), g.ammoOf(player.avatar || 'Grisbino')),
    ammoShot: shotFor(player.avatar || 'Grisbino').name,
    powerups: powerupHud(progress, g.activePowers, { training: g.trainingPowers === true }),
    friends: g.freedNow, friendsTotal: def.friends.length,
    level: def.name, gemGoal: g.gemGoal, goalCount: g.goalCount, timeLeft: rules.timeLimit ? Math.max(0, rules.timeLimit - g.time) : undefined,
    wind: events.wind, windEnabled: Boolean(rules.wind), windWord: windScreenWordFor(rules, camYaw, events.wind),
    streak: { count: g.streak.count, live: sliceStreakLive(g.streak) },
  });
}

function resize() {
  const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
  retro.setSize(width, height); camera.aspect = width / height;
  camera.fov = fieldOfViewFor(camera.aspect); camDistance = followDistanceFor(camera.aspect);
  cameraRig.options.distance = camDistance;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 150));
window.visualViewport?.addEventListener('resize', resize);
resize();
addEventListener('keydown', (event) => {
  const typing = event.target?.tagName === 'INPUT' || event.target?.tagName === 'TEXTAREA' || event.target?.isContentEditable === true;
  // Il tasto della console è \ (e la variante delle tastiere internazionali).
  const consoleKey = event.code === 'Backslash' || event.code === 'IntlBackslash';
  if (g.state === 'console') {
    // Dentro la console Esc e \ chiudono, il resto è testo digitato.
    if ((consoleKey || event.code === 'Escape') && !event.repeat) { event.preventDefault(); closeConsole(); }
    return;
  }
  if (!typing && consoleKey && !event.repeat) { event.preventDefault(); openConsole(); return; }
  if (typing) return;
  if (event.code === 'KeyM' && !event.repeat) toggleMute();
  // La vista dall'alto vale dove c'è il personaggio: in menu e nei pannelli non
  // cambierebbe niente, quindi il tasto si limita al gioco e alla sua pausa.
  if (event.code === 'KeyV' && !event.repeat && (g.state === 'play' || g.state === 'paused')) toggleCameraMode();
  if (event.code === 'Escape' && g.state === 'menu' && ui.mapMode === 'zone' && !event.repeat) {
    event.preventDefault(); ui.showWorldMap(progress, launchLevel, launchMinigame, openBossRushPanel); return;
  }
  if (event.code === 'Escape' && g.state === 'minigame' && !event.repeat) { minigames.requestExit(); return; }
  if (event.code === 'Escape' && !event.repeat && g.state === 'credits' && creditsReturn) { closeCreditsPanel(); return; }
  if (event.code === 'Escape' && !event.repeat && ['codex', 'collection', 'saves', 'library', 'commands', 'ost', 'settings', 'team'].includes(g.state)) { closePanel(); return; }
  // Durante la regia il tasto lo consuma handleSystemInput, una volta sola: da
  // qui si blocca solo lo scorrimento della pagina.
  if (g.state === 'cinema' && !event.repeat && ['Space', 'Enter', 'Escape'].includes(event.code)) {
    event.preventDefault(); return;
  }
  if ((event.code === 'KeyP' || event.code === 'Escape') && !event.repeat) {
    if (g.state === 'play' || g.state === 'minigame') setPause(true);
    else if (g.state === 'paused' || g.state === 'minigame-paused') setPause(false);
  }
});

// La console dei codici si apre anche dal pannello pausa: sul telefono non
// esiste il tasto \ e senza questa via i codici resterebbero irraggiungibili.
document.getElementById('btn-pause-cheats')?.addEventListener('click', () => openConsole());
document.getElementById('cheat-close')?.addEventListener('click', () => closeConsole());
document.getElementById('cheat-form')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const field = document.getElementById('cheat-input'), line = field?.value || '';
  if (field) field.value = ''; submitCheat(line);
});
document.getElementById('cheat-input')?.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  event.preventDefault();
  const field = event.currentTarget;
  if (field) field.value = ui.consoleHistoryEntry(event.key === 'ArrowUp' ? -1 : 1); // frecce: cronologia
});

let last = performance.now();
let psyche = 0, psycheTime = 0, dreamClock = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = frameSeconds((now - last) / 1000), dt = Math.min(raw, 1 / 30); last = now;
  // Schermata di caricamento aperta: disegna lei, il mondo resta fermo e non
  // consuma fotogrammi. Uscendo, `last` è già aggiornato: nessun salto di tempo.
  if (loading.isOpen()) return;
  input.pollGamepads(dt);
  handleSystemInput();
  tickShimmer(dt);
  // «Lento» rallenta il mondo, non l'interfaccia: il tempo passa solo per il gioco.
  const tick = raw * cheatTimeScale(cheats);
  if (g.state === 'play') {
    const stepFn = g.mode === 'waves' ? stepWaves : g.mode === 'bossrush' ? stepBossRush : g.mode === 'daily' ? stepDaily : step;
    // Passo fisso: sotto i 30 fps più passi corti, non uno lungo (tempo vero, niente buchi nei muri).
    for (const d of substeps(tick)) { if (g.state !== 'play') break; stepFn(d); updateCamera(d); }
  }
  else if (g.state === 'cinema') updateCinema(dt);
  else if (g.state === 'minigame') minigames.update(dt, input);
  else if (g.state === 'duel-fight') api.duelUpdate(dt);
  // «Disco» colora le luci esistenti: nessuna geometry in più, solo luce a caso.
  if (cheats.disco && g.world) {
    discoPhase += dt * 0.9; discoWas = true;
    hemi.color.setHSL(discoPhase % 1, 0.9, 0.62); sun.color.setHSL((discoPhase + 0.5) % 1, 0.92, 0.6);
  } else if (discoWas) {
    discoWas = false; hemi.color.setHex(g.levelHemi ?? 0xffffff); sun.color.setHex(0xffffff);
  }
  // Fine livello: lo sfondo va in aberrazione cromatica finché resta la conferma.
  // Nella corsa del giorno «troppa sbobbapizza» tiene acceso lo stesso shader
  // per tutta la partita, non solo alla conferma.
  const closing = g.state === 'complete' || g.state === 'failed';
  const dailyPsyche = g.mode === 'daily' && g.state === 'play' ? Number(g.dailyHazards?.psyche) || 0 : 0;
  const psycheTarget = Math.max(closing ? 1 : 0, dailyPsyche);
  psyche += (psycheTarget - psyche) * Math.min(1, dt * 2.4);
  if (!closing && psyche < 0.01) psyche = 0;
  psycheTime += dt;
  dreamClock += dt; setDreamTime(dreamClock); setNoirTime(dreamClock);
  if (g.world) {
    // Una camera sola per fotogramma: il disegno e i cartellini devono leggere
    // la stessa, altrimenti nelle viste tecniche i nomi restano attaccati alla
    // proiezione prospettica e finiscono fuori posto.
    const view = drawCamera();
    // Fuori dalla vista da dietro i nomi sopra la testa diventano un muro di
    // cartellini: resta la barra vita, che serve a capire chi è a terra, e il
    // testo sparisce, anche nelle viste ortografiche. Lì però la telecamera sta
    // molto più lontana, quindi il limite di distanza dei nomi si alza: se no
    // non se ne vedrebbe nessuno.
    plates.update(view, g.state === 'play', { hideNames: cameraMode.id !== 'spalla', maxDistance: cameraMode.ortho ? 400 : undefined });
    if (!api.duelPaint(scene, view, { psychedelic: psyche, time: psycheTime })) retro.render(scene, view, { psychedelic: psyche, time: psycheTime });
  } else retro.clear();
  // Il mirino legge la matrice della camera appena usata dal disegno.
  updateReticle();
  // I visori dei pannelli (amici e cimeli) hanno un loro contesto WebGL: vanno
  // aggiornati anche quando il gioco è in pausa o in un pannello, non solo
  // durante il play, e prima del fondale: se il fondale sbaglia qualcosa il
  // modello gira lo stesso.
  ui.updatePanelModel(dt);
  // Il player della home vive solo sulla home: altrove non consuma niente.
  // Il cursore avanza solo se il banco retro suona davvero, perché prima del
  // primo gesto il contesto è sospeso e la barra non deve fingere.
  if (g.state === 'menu' && ui.screen === 'home') {
    if (audioBridge.isPlayingMusic()) homePlayer.tick(dt);
    const view = homePlayer.view();
    ui.setHomePlayerProgress(view);
    ui.setHomePlayer(view);
  }
  // Lo schermo dell'OST si disegna solo quando l'OST è aperto: chiuso, il
  // visualizer non costa nemmeno un fotogramma.
  if (g.state === 'ost') {
    // Un giro per traccia e passaggio alla successiva: il player consuma il
    // tempo del loop, la barra legge il suo stato una volta per fotogramma.
    ostPlayer.tick(dt);
    ui.setOstProgress(ostPlayer.progress());
    ui.paintOst(ostSpectrum(), dt);
  }
  // Sfondi dei pannelli: il fondale Canvas 2D disegna dove la scena 3D non c'è
  // (raccolta, crediti, console) e da fermo non costa niente. Il palco dei menu
  // sceglie scena 3D o shader, e il dataset lo scrive qui una volta per cambio:
  // il CSS legge quello per sapere quale tela mostrare. Senza WebGL il valore è
  // "none" e i pannelli usano il fondo CSS.
  const stagePanel = stagePanelFor(g.state);
  if (stagePanel !== stage.panel) {
    const mode = stage.show(stagePanel);
    document.body.dataset.stage = stage.ok ? mode : 'none';
  }
  if (stagePanel !== 'none') stage.update(dt);
  // Un contesto perso a metà partita deve riportare i pannelli al fondo CSS
  // senza aspettare il cambio di schermata.
  if (!stage.ok && document.body.dataset.stage !== 'none') document.body.dataset.stage = 'none';
  if (!backdropOff) {
    // Con il palco acceso il fondale Canvas 2D sta zitto: due fondi sullo
    // stesso pannello sarebbero solo rumore.
    const backdropScreen = stage.ok ? null : backdropScreenFor(g.state, { hasWorld: Boolean(g.world) });
    try {
      if (backdropScreen) backdrop.show(backdropScreen); else backdrop.hide();
      backdrop.update(dt);
    } catch (error) {
      // Un fondale rotto non ferma il gioco: si spegne una volta sola e i
      // pannelli tornano al fondo statico in CSS.
      backdropOff = true;
      backdrop.dispose();
      document.body.classList.add('no-backdrop');
      console.warn('fondale spento:', error);
    }
  }
  if (g.state === 'paused' || g.state === 'saves') driftPanelCamera(dt); else panelYaw = null;
  input.endFrame();
}
showHome(); requestAnimationFrame(loop);
window.__grisbino = g;
