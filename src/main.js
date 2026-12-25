import * as THREE from 'three';
import { Input } from './input.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Sound } from './audio.js';
import { audioBridge } from './audio-bridge.js';
import { UI } from './ui.js';
import { LEVELS, LEVEL_BLOCKS, INTRO_BLOCK, INTRO_LEVEL_COUNT, ARCHIVE_START, CHARACTERS, findFriend } from './levels.js';
import { Boss, Enemy, Fx, Gem, populate, populateDaily, fartAttack, Shot, BootPickup } from './entities.js';
import { zone0Music } from './zone0-chart.js';
import { midiChartMusic } from './midi-charts.js';
import { maRemixMusic } from './ma-remixes.js';
import { marteMusic } from './marte-remix.js';
import { epicMusic } from './finale-epic.js';
import { noirMusic } from './noir-jazz.js';
import { ostPlaySpec, OST_TRACKS } from './ost.js';
import { createOstPlayer } from './ost-player.js';
import { createHomePlayer } from './home-player.js';
import { OST_VIS_BARS } from './ost-visualizer.js';
import { addSlices, createSliceStreak, sliceStreakCollect, sliceStreakLive, sliceStreakReset, sliceStreakTick } from './slices.js';
import { AMMO_MAX, shotFor, spendAmmo, gainAmmo as addAmmo, ammoLabel } from './projectiles.js';
import { voiceFor } from './voices.js';
import { POWERUPS, POWERUP_IDS, emptyActive, tickPowerups, effectState, activatePower as usePower, awardPower, powerupHud } from './powerups.js';
import { buildFriendAvatar, buildCat } from './models.js';
import { BASS_WEAPON, weaponFor, withinWeapon } from './weapons.js';
import { recordCollectible } from './collectibles.js';
import { cutsceneFor } from './cutscenes.js';
import { versusScript } from './versus.js';
import { cinemaScript, createCinemaRunner } from './cinema.js';
import { CREDITS, creditsFor } from './credits.js';
import { buildSaveFile, parseSaveFile, saveFileName } from './savefile.js';
import { GRISBINO_LIVES, livesFor, isRobot, deathOutcome, zoneEntry, reserveCount, zoneFriendNames, zonePool, zoneFirstLevelIndex, nextLevelLives, zoneHero } from './avatar.js';
import { bodyRadius, crowdMove, PLAYER_RADIUS } from './colliders.js';
import { affinityMultiplier, natureLabel, natureSummary } from './affinity.js';
import { Ally } from './allies.js';
import {
  WAVES_TITLE, WAVES_SQUAD_MAX, WAVES_ALLY_HEARTS, WAVE_LEVEL,
  waveSpec, zonesForWave, waveFoe, wavesUnlocked, squadSelection, newWaveRun,
  activeHero, companions, squadAlive, heroDown, beginWave, registerSpawn,
  registerKill, pendingSpawns, waveCleared, waveStatus, allyDown,
} from './waves.js';
import {
  BOSS_RUSH_TITLE, BOSS_RUSH_LEVEL, bossRushUnlocked, drawMutators, newBossRushRun, beginBoss, mutatorSummary,
  currentBoss, registerBossDown, nextBoss, bossTimeout, endBossRush as closeBossRush,
  bossRushStatus, bossRushWon, normalizeBossRushRecord,
} from './boss-rush.js';
import { MinigameUI } from './minigames.js';
import { normalizeProgress, newGameProgress, levelLock, nextLevelIndex, resumeLevelIndex, portalStatus, portalStatusText as formatPortalStatus, recordMinigameStart, recordMinigameResult } from './progression.js';
import { mulberry32 } from './util.js';
import { touchDevice, touchUi, tabletDevice, safari } from './device.js';
import { ThirdPersonCamera } from './camera.js';
import { StickyAim } from './camera-sticky.js';
import { loadCameraMode, loadCameraSticky, saveCameraMode, saveCameraSticky } from './camera-prefs.js';
import { CAMERA_MODES, dampYaw, normalizeCameraMode, orbitYaw, topHeightFor, topPose, topViewYaw } from './camera-top.js';
import { RetroRenderer } from './retro.js';
import { setDreamTime } from './dream.js';
import { setNoirStyle, setNoirTime } from './noir.js';
import { applyDreamMood, bootSlotFor, bootsAfterPickup, bootsShownFor } from './intro.js';
import { damageDirection } from './damage.js';
import { Nameplates } from './labels.js';
import { tickShimmer } from './shimmer.js';
import { dailyCode, dailyLabel, dailyTime, dailyRecordFor, planDaily, recordDailyRun, worldPlan } from './daily.js';
import { Backdrop, backdropScreenFor } from './backdrop.js';
import { MenuStage } from './menu-stage.js';
// Schermata di caricamento: cinque secondi, barra, consiglio e un modello che gira.
import { LoadingScreen } from './loading-screen.js';
import { pickLoadingTip } from './loading-tips.js';
import { showcaseFor } from './loading-showcase.js';
import { allFriendNames, applyCheatMods, cheatTimeScale, createCheatState, runCheat } from './cheats.js';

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
const STAGE_STATES = {
  codex: 'codex', collection: 'collection', saves: 'saves',
  waves: 'waves', library: 'tome', commands: 'commands',
};
function stagePanelFor(state) {
  if (state === 'menu') return ui.screen === 'home' ? 'home' : 'hub';
  return STAGE_STATES[state] || 'none';
}

// Audio a due motori: il banco retro Tone.js (audio-bridge) fa musica e alcuni
// effetti, il sintetizzatore WebAudio di audio.js resta come riserva immediata.
// Se il motore retro arriva dopo l'inizio del livello, prende il sopravvento e
// il vecchio motore viene zittito.
const primeAudio = () => { audio.init(); audioBridge.warmUp(); audioBridge.resume(); };
audio.toneSfx = (name) => audioBridge.sfxName(name);
audioBridge.onEngineReady = () => { audio.stopMusic(); };
// Se Tone non si carica dalla CDN (rete assente o bloccata), il livello suona
// la musica di riserva: meglio dirlo, invece di lasciare credere che il brano
// della zona 0 sia rotto.
audioBridge.onEngineFailed = () => {
  ui.toast('Audio: il motore retro non si carica, resta la musica di riserva.', 5200);
};
function startMusic(track) {
  // I brani scritti da Tommaso arrivano con le note già in secondi: al motore
  // serve il giro calcolato. Quello di zona 0 porta i timbri della variazione
  // del livello, i due MIDI della zona 1 no: suonano con il banco della zona.
  if (track?.chart) {
    // Tre famiglie di brani: il giro di apertura, il thrash di «Rosso Marte»
    // (che non è un MIDI e non è in `midi-charts.js`) e i MIDI trascritti.
    const charted = track.chart === 'zone0'
      ? zone0Music(track.variant ?? 0)
      : (marteMusic(track.chart) || epicMusic(track.chart) || noirMusic(track.chart) || midiChartMusic(track.chart));
    if (charted && audioBridge.playChartLevel(charted.track, { kit: track.kit, timbres: charted.timbres })) {
      audio.stopMusic();
      return;
    }
  } else if (audioBridge.playPatternLevel(track)) { audio.stopMusic(); return; }
  audio.startMusic(track);
}
function stopMusic() { audio.stopMusic(); audioBridge.stopMusic(); }

/* ---------- OST del pannello: le stesse tracce, una per volta ---------- */
/**
 * Lo spettro per lo schermo dell'OST: prima il banco retro (che è quello che
 * suona le tracce), poi il sintetizzatore di riserva. Null se nessuno dei due
 * ha un analyser, e allora il visualizer disegna il segnale assente.
 */
const ostSpectrum = () => audioBridge.spectrum(OST_VIS_BARS) || audio.spectrum(OST_VIS_BARS) || null;

/**
 * Fa suonare una traccia del catalogo. Le tre strade sono quelle del gioco:
 * tema della home, brano trascritto, griglia procedurale. Se il motore retro
 * non è pronto lo si carica; se non arriva, il pannello lo dice invece di far
 * credere che la traccia sia rotta.
 */
async function playOstTrack(track) {
  const spec = ostPlaySpec(track);
  if (!spec) return false;
  primeAudio();
  if (!audioBridge.isReady()) await audioBridge.warmUp();
  if (!audioBridge.isReady()) {
    ui.setOstPlaying(null);
    ui.setOstNote('Il banco retro non è disponibile: senza Tone.js le tracce dell\'OST non partono. Il gioco resta giocabile con la musica di riserva.');
    return false;
  }
  ui.setOstNote('');
  // Il tema della home vuole il suo interruttore: menuMusic(true) è la stessa
  // via della home, quindi OST e menu non possono divergere.
  audioBridge.menuMusic(false);
  if (spec.kind === 'home') {
    audio.stopMusic();
    audioBridge.menuMusic(true);
  } else if (spec.kind === 'remix') {
    // Il remix non passa da menuMusic: quello è il tema boom bap della home.
    audio.stopMusic();
    audioBridge.menuRemix(true);
  } else if (spec.kind === 'chart') {
    // Tre famiglie di brani: il giro di apertura, i remix del tema del mago e
    // i MIDI trascritti. I remix si provano prima degli altri perché il loro id
    // non esiste in `midi-charts.js`.
    const charted = spec.chart === 'zone0'
      ? zone0Music(spec.variant ?? 0)
      : (maRemixMusic(spec.chart) || marteMusic(spec.chart) || epicMusic(spec.chart) || noirMusic(spec.chart) || midiChartMusic(spec.chart));
    if (!charted) return false;
    audio.stopMusic();
    audioBridge.playChartLevel(charted.track, { kit: spec.kit, timbres: charted.timbres });
  } else {
    audio.stopMusic();
    audioBridge.playPatternLevel(spec.music);
  }
  ui.setOstPlaying(spec.id);
  return true;
}

/** Ferma la traccia dell'OST senza far ripartire la musica del menu. */
function stopOstTrack() {
  stopMusic();
  audioBridge.menuMusic(false);
  ui.setOstPlaying(null);
}

/** Posizione della traccia nel catalogo: il player ragiona per indici. */
function ostIndexOf(track) {
  const id = typeof track === 'string' ? track : track?.id;
  return OST_TRACKS.findIndex((entry) => entry.id === id);
}

/**
 * Il player del pannello. La logica di coda, ripetizioni e modalità sta in
 * `src/ost-player.js`; qui si collegano il motore audio e la UI. Il tempo lo
 * porta il loop del gioco, quindi il pannello non ha timer da spegnere.
 */
const ostPlayer = createOstPlayer({
  tracks: OST_TRACKS,
  onPlay: (track) => {
    playOstTrack(track).then((ok) => { if (!ok) ostPlayer.stop(); });
  },
  onStop: () => stopOstTrack(),
  onSeek: (track, seconds) => { audioBridge.seekMusic(seconds); },
  onPause: () => { audioBridge.pauseMusic(); },
  onResume: () => { audioBridge.resumeMusic(); },
});

/* ---------- player della home: due tracce, sempre in tondo ---------- */
/**
 * Fa suonare una delle due tracce del menu. Non carica Tone: la richiesta
 * resta scritta nel bridge (`wantMenu` / `wantRemix`) e parte al primo gesto
 * utente, che è l'unico momento in cui il browser lascia partire l'audio.
 * Così la home non scarica il motore retro a pagina ferma.
 */
function playMenuTrack(track) {
  if (!track) return false;
  audio.stopMusic();
  audioBridge.menuMusic(false);
  return track.kind === 'remix' ? audioBridge.menuRemix(true) : audioBridge.menuMusic(true);
}

/**
 * Il trasporto compatto della barra in alto: play e stop, avanti ciclico,
 * barra che sposta dentro il giro. La coda e il tempo stanno in
 * `src/home-player.js`; qui si collegano il bridge audio e la UI.
 */
const homePlayer = createHomePlayer({
  onPlay: (track) => { playMenuTrack(track); },
  onStop: () => { audioBridge.menuMusic(false); audioBridge.menuRemix(false); },
  onSeek: (track, seconds) => { audioBridge.seekMusic(seconds); },
});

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

const SAVE = 'grisbino3d:v1';
const loadSave = () => {
  // Nessun salvataggio vuol dire partita nuova: Grisbino scalzo, senza basso e
  // senza fondina, come nella prima lezione di Marie Antoine. La fondina non
  // contiene più fette: sblocca il colpo a distanza del personaggio.
  try {
    const stored = localStorage.getItem(SAVE);
    if (!stored) return newGameProgress();
    return normalizeProgress(JSON.parse(stored));
  } catch { return newGameProgress(); }
};
const progress = loadSave();
const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(progress)); } catch { /* storage non disponibile */ } };

const cheats = createCheatState();
const g = {
  scene, ui, audio, fx, input, touchDevice, tabletDevice, progress, cheats, state: 'menu', levelIndex: 0, world: null, player: null,
  gems: [], crates: [], enemies: [], friends: [], checkpoints: [], springs: [], decor: [], doors: [], thrown: [], relics: [],
  portal: null, boot: null, boss: null, bosses: [], shots: [],
  goalCount: 0, gemTotal: 0, gemGoal: 0, kills: 0, time: 0, hints: new Set(), freedNow: 0, bossDone: false, relicTotal: 0,
  usedAvatars: [], fallenAvatars: [], zoneKey: '', zoneFreed: [], slices: 0, throwCd: 0,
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
      bossesLeft: g.bosses.filter((boss) => !boss.dead).length,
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
    // Ultima lezione: Marie Antoine consegna basso e fondina, quindi Colpo di
    // basso e colpo a distanza del personaggio si accendono per tutte le zone
    // successive.
    const gift = def.tutorial === true && Number(def.levelInBlock) === INTRO_LEVEL_COUNT && progress.kit.bass !== true;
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
      () => { ui.show(ui.done, false); launchLevel(next); },
      () => { ui.show(ui.done, false); toMenu(); });
    ui.show(ui.done, true);
  },
};

const plates = new Nameplates({ scene });

/** Cartellini sopra la testa: nome per tutti, barra vita per chi ne ha una. */
function trackNameplates() {
  plates.clear();
  if (!g.player) return;
  plates.track({
    name: 'Grisbino', offset: 2.2, maxDistance: 42, tone: 'hero',
    position: () => (g.player ? g.player.p : null),
    state: () => (g.player
      ? { name: g.player.avatar || 'Grisbino', hp: g.player.health, hpMax: g.player.healthMax, dead: g.player.hp <= 0 }
      : { dead: true }),
  });
  for (const friend of g.friends) {
    plates.track({
      name: friend.def.name, offset: 2.85, maxDistance: 36,
      position: () => friend.pos,
      state: () => ({ name: friend.def.name, note: friend.freed ? 'libero' : 'in gabbia', dead: friend.dead === true }),
    });
  }
  for (const enemy of g.enemies) {
    if (enemy.boss) continue; // i boss hanno già il loro cartellino, più in alto
    plates.track({
      name: enemy.def.name, offset: 1.95, maxDistance: 30, removeOnDeath: true,
      position: () => enemy.pos,
      state: () => ({ name: enemy.def.name, hp: enemy.hp, hpMax: enemy.hpMax ?? enemy.def.hp, dead: enemy.dead === true }),
    });
  }
  for (const boss of g.bosses) {
    plates.track({
      name: boss.name, offset: 3.5, maxDistance: 44, tone: 'boss', removeOnDeath: true,
      position: () => boss.pos,
      state: () => ({ name: boss.name, hp: boss.hp, hpMax: boss.hpMax, dead: boss.dead === true, tone: 'boss' }),
    });
  }
}

/**
 * La barra della salute si è svuotata: si è persa una vita. Il messaggio compare
 * solo se restano vite, perché sull'ultima ci pensa la morte (cambio avatar o
 * schermata di fine). Il flag si consuma sempre, così non resta appeso.
 */
function announceLifeLost(player) {
  if (!player || !player.consumeLifeLost?.()) return false;
  if (player.hp > 0) {
    ui.toast(`Vita persa: barra di nuovo piena, restano ${player.hp} ${player.hp === 1 ? 'vita' : 'vite'}.`, 2600);
  }
  return true;
}

const THROW_COOLDOWN = 0.45;
let throwHintShown = false;
function hintThrowOnce() {
  if (throwHintShown) return;
  throwHintShown = true;
  const shot = shotFor(g.player?.avatar || 'Grisbino');
  ui.toast(touchUi
    ? `COLPO lancia ${shot.name}. Le fette restano punti. I colpi si ricaricano ai checkpoint.`
    : `Q lancia ${shot.name}. Le fette restano punti. I colpi si ricaricano ai checkpoint.`, 2800);
}

const cameraRig = new ThirdPersonCamera(camera);
const cameraHeight = cameraRig.options.height;
let camYaw = 0;
let camDistance = cameraRig.options.distance;
let hintTimer = 0;

/* ---------- camera agganciata ---------- */
// La preferenza vive fuori da g: vale per ogni livello e per le ondate, e si
// accende solo dalla pausa (dove arriva anche la croce direzionale). Nei
// minigiochi la camera è un'altra e il pulsante si nasconde. Senza storage
// resta spenta, come prima di questa opzione.
const cameraSticky = { on: loadCameraSticky() };
// Ancora fra croce e camera: impedisce che il personaggio giri in tondo quando
// la camera insegue la faccia mentre la faccia insegue la camera.
const stickyAim = new StickyAim();

/* ---------- modalità della camera ---------- */
// Due inquadrature sullo stesso gioco, non due giochi: «spalla» è quella
// storica, «alto» guarda il personaggio dall'alto con l'avanti verso l'alto
// dello schermo, come in GTA 2. La scelta vale per tutti i livelli e si salva
// accanto all'aggancio, in src/camera-prefs.js.
const cameraMode = { id: normalizeCameraMode(loadCameraMode()) };
// Imbardata della camera dall'alto: insegue quella del personaggio, smorzata.
// Con la mappa delle collisioni non c'entra nulla: è solo un angolo.
let topYaw = 0;
// Scarto del mouse sopra quell'imbardata: il mouse gira l'inquadratura intorno
// al personaggio, che resta il perno. Senza scarto la vista è quella di prima.
let topOrbit = 0;

/**
 * Imbardata con cui leggere i comandi.
 *
 * Anche dall'alto l'input passa dall'ancora: con la camera che insegue la
 * faccia, leggere le direzioni sulla camera cruda farebbe curvare il
 * personaggio in tondo a ogni cambio di direzione, perché il movimento
 * inseguirebbe la visuale che insegue il movimento. Con l'ancora la direzione
 * premuta resta ferma finché non cambia il settore della croce.
 */
function movementYaw() {
  if (!cameraSticky.on && cameraMode.id !== 'alto') return camYaw;
  return stickyAim.yawFor(camYaw, input.movement());
}

/** Camera dietro al personaggio: al via, al respawn, a fine regia e al cambio modo. */
function resetCameraBehind(position = g.player?.p, facing = g.player?.facing ?? 0) {
  topYaw = Number(facing) || 0;
  topOrbit = 0;
  if (!position) { camYaw = 0; topYaw = 0; stickyAim.reset(camYaw); return camYaw; }
  cameraRig.reset(position, facing, cameraSticky.on);
  camYaw = cameraRig.baseYaw;
  stickyAim.reset(camYaw);
  return camYaw;
}

/**
 * Riga della pausa per la vista dall'alto: spuntata quando è accesa, nascosta
 * nella pausa dei minigiochi, dove la camera è un'altra. Se il pannello non ha
 * la riga (una versione vecchia dell'HTML) non succede nulla: la modalità si
 * cambia lo stesso con il tasto.
 */
function syncCameraModeRow(visible = true) {
  const box = document.getElementById('btn-pause-camera-top');
  if (!box) return cameraMode.id;
  const on = cameraMode.id === 'alto';
  box.checked = on;
  box.setAttribute('aria-checked', on ? 'true' : 'false');
  const row = document.getElementById('pause-topdown-row') || box;
  row.classList.toggle('active', on);
  row.classList.toggle('hidden', visible === false);
  return cameraMode.id;
}

/**
 * Passa da «spalla» ad «alto» e viceversa. Il cambio è immediato: la posizione
 * non viene interpolata, perché una telecamera che scende a metà fra i due assi
 * guarderebbe il personaggio di sbieco senza mostrare né il davanti né l'alto.
 */
function toggleCameraMode() {
  const index = Math.max(0, CAMERA_MODES.indexOf(cameraMode.id));
  cameraMode.id = normalizeCameraMode(CAMERA_MODES[(index + 1) % CAMERA_MODES.length]);
  saveCameraMode(cameraMode.id);
  syncCameraModeRow();
  if (cameraMode.id === 'alto') {
    topYaw = Number(g.player?.facing) || 0;
    topOrbit = 0;
    camYaw = topYaw;
    stickyAim.reset(camYaw);
    ui.toast('Vista dall\'alto: la telecamera guarda il personaggio dal cielo, e il mouse le gira intorno restando su di lui. Le direzioni restano quelle dello schermo. Si torna indietro con V o dalla pausa.', 3400);
  } else {
    resetCameraBehind();
    ui.toast('Vista da dietro le spalle: la telecamera torna a filo del personaggio.', 3000);
  }
  return cameraMode.id;
}

/**
 * Accende o spegne la camera agganciata. Il pulsante della pausa mostra lo
 * stato, e con il controller si raggiunge con la croce direzionale e si
 * conferma con A: è l'unico modo che ha chi gioca senza stick destro.
 */
function toggleCameraSticky() {
  cameraSticky.on = !cameraSticky.on;
  saveCameraSticky(cameraSticky.on);
  ui.setCameraSticky(cameraSticky.on);
  // Accesa o spenta, si riparte dalla visuale che si sta guardando: nessuna
  // giravolta improvvisa al momento del cambio.
  stickyAim.reset(camYaw);
  ui.toast(cameraSticky.on
    ? 'Camera agganciata: le direzioni girano il personaggio e la visuale gli resta dietro. È la modalità per frecce e croce del controller.'
    : 'Camera libera: si inclina con il mouse o con lo stick destro.', 3200);
  return cameraSticky.on;
}

function playerHurt(fromX, fromZ) {
  if (!g.player) return;
  const side = damageDirection(fromX, fromZ, g.player.p.x, g.player.p.z, camYaw);
  if (side) ui.showDamage(side);
}

/**
 * Lo stivale di una lezione sta sull'ultima piattaforma prima del portale, mai
 * dentro l'arena: `rules.boot` dice quale stivale, `bootAt: 'last'` dice dove
 * (`bootSlotFor` in src/intro.js).
 */
function spawnBoot(def, rules) {
  g.boot = null;
  const order = Math.max(0, Math.floor(Number(rules.boot) || 0));
  if (!order) return;
  const path = Array.isArray(g.world?.path) ? g.world.path : [];
  if (!path.length) return;
  const slot = bootSlotFor(rules, path.length);
  if (slot < 0) return;
  const platform = path[slot];
  g.boot = new BootPickup(g, new THREE.Vector3(platform.x, platform.y, platform.z), order);
}

/**
 * Corpi che non si sovrappongono. Nemici, boss e compagni occupano un cerchio
 * sul piano e si respingono fra loro; il giocatore è un cerchio fermo, quindi
 * sono gli altri a spostarsi. Il terreno ha l'ultima parola: nessuna spinta
 * dentro un muro, sopra un blocco diverso o nel vuoto.
 */
function settleCrowd() {
  const player = g.player;
  if (!player) return;
  // I boss stanno anche in g.enemies (li aggiorna lo stesso ciclo): senza il
  // Set finirebbero nel gruppo due volte, occupando lo stesso punto.
  const crowd = [...new Set([...g.enemies, ...g.bosses, ...(g.allies || [])])]
    .filter((entity) => entity && entity.dead !== true && entity.alive !== false);
  if (!crowd.length) return;
  const nodes = crowd.map((entity) => ({
    x: entity.pos.x, z: entity.pos.z, y: entity.pos.y,
    r: bodyRadius(entity),
    // Il boss è grande e pesante: si sposta meno degli altri.
    weight: entity.boss ? 0.45 : 1,
  }));
  nodes.push({ x: player.p.x, z: player.p.z, y: player.p.y, r: PLAYER_RADIUS, weight: 0 });
  const moved = crowdMove(nodes);
  for (let i = 0; i < crowd.length; i++) {
    const entity = crowd[i], spot = moved[i];
    if (!spot) continue;
    if (Math.abs(spot.x - entity.pos.x) < 1e-4 && Math.abs(spot.z - entity.pos.z) < 1e-4) continue;
    const ground = g.world?.groundAt?.(spot.x, spot.z, entity.pos.y + 0.7);
    if (!(ground > -Infinity)) continue;
    if (Math.abs(ground - entity.pos.y) > 0.8) continue;
    if (g.world?.blockedAt?.(spot.x, spot.z, entity.pos.y) === true) continue;
    if (entity.boss) { entity.moveTo(g, spot.x, spot.z); entity.place?.(0); }
    else if (typeof entity.animate === 'function') { entity.pos.x = spot.x; entity.pos.z = spot.z; entity.animate(0); }
    else { entity.pos.x = spot.x; entity.pos.z = spot.z; entity.mesh?.position.copy(entity.pos); }
  }
}

function clearLevel() {
  ui.clearDamage();
  for (const key of ['gems', 'crates', 'enemies', 'friends', 'checkpoints', 'springs', 'doors', 'thrown', 'relics', 'shots']) {
    g[key].forEach((entity) => entity.dispose?.(g)); g[key] = [];
  }
  // Le ondate hanno anche alleati CPU: vanno tolti dalla scena come il resto.
  for (const ally of g.allies || []) ally.dispose?.(g);
  g.allies = []; g.waveRun = null; g.rushRun = null; g.mode = 'campaign';
  g.dailyCode = ''; g.dailyDef = null; g.dailyPlan = null; g.dailyWin = false; g.dailyHazards = null;
  g.noGemDrops = false;
  g.bosses = []; g.boss = null;
  plates.clear();
  g.decor.forEach((object) => scene.remove(object)); g.decor = [];
  if (g.portal) { g.portal.dispose(); g.portal = null; }
  if (g.boot) { g.boot.dispose(g); g.boot = null; }
  if (g.player) { scene.remove(g.player.mesh); g.player = null; }
  if (g.world) { g.world.dispose(); g.world = null; }
  fx.clear();
}

function skyTexture(top, bottom) {
  const bands = 16;
  const canvas = document.createElement('canvas'); canvas.width = 2; canvas.height = bands;
  const context = canvas.getContext('2d');
  const channels = (color) => [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  const from = channels(top), to = channels(bottom);
  for (let y = 0; y < bands; y++) {
    const t = y / (bands - 1);
    const rgb = from.map((value, index) => Math.round(value + (to[index] - value) * t));
    context.fillStyle = `rgb(${rgb.join(',')})`; context.fillRect(0, y, 2, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

// Il caricamento davanti a ogni tappa. Vive fuori dal loop del gioco: si
// disegna da solo, e il loop si ferma finché è aperto (vedi `loop`).
const loading = new LoadingScreen();
// Gli ultimi quattro consigli visti: il prossimo non li ripete.
const recentTips = [];
/** Un consiglio per questa tappa, mai uno degli ultimi quattro. */
function tipForLevel(def) {
  const tip = pickLoadingTip(def || {}, { recent: recentTips });
  if (tip) {
    recentTips.push(tip.id);
    if (recentTips.length > 4) recentTips.shift();
  }
  return tip;
}
/**
 * Cinque secondi di caricamento, poi il gesto di conferma, poi `start`. Sul
 * telefono la riga del via chiede un tocco, sul computer un tasto. Se la
 * schermata non può aprirsi (niente DOM, niente WebGL) si parte subito:
 * l'attesa non è un requisito.
 */
function withLoading(def, start) {
  const opened = loading.play({
    tip: tipForLevel(def),
    exhibit: showcaseFor(def),
    touch: touchDevice,
    onReady: start,
  });
  if (!opened) start();
  return opened;
}
/** Una tappa con il suo caricamento davanti. */
function launchLevel(index, options = {}) {
  const def = LEVELS[index];
  if (!def) {
    startLevel(index, options);
    return false;
  }
  return withLoading(def, () => startLevel(index, options));
}
/** La corsa del giorno: la pista si conosce solo dopo il sorteggio. */
function launchDaily() {
  return withLoading({ id: `daily-${dailyCode(new Date())}` }, () => startDaily());
}

function startLevel(index, options = {}) {
  if (!Number.isInteger(index) || index < 0 || index >= LEVELS.length) { toMenu(); return; }
  const lock = levelLock(index, progress);
  // Il codice «vai» entra anche nelle tappe chiuse: è il suo mestiere.
  if (lock.locked && options.force !== true) { ui.toast(lock.reason, 3500); toMenu(); return; }
  if (minigames.active) minigames.stop();
  clearTimeout(hintTimer); audioBridge.menuMusic(false); primeAudio(); input.reset(); clearLevel();
  const def = LEVELS[index], rules = def.rules || {}, darkness = Boolean(rules.darkness);
  g.mode = 'campaign';
  ui.selectedRegionId = def.tutorial ? 'intro' : def.legacy ? 'archive' : LEVEL_BLOCKS[def.blockIndex].id;
  ui.mapMode = 'zone';
  g.relics = []; g.relicTotal = 0;
  g.levelIndex = index; g.slices = 0; g.goalCount = 0; g.kills = 0; g.time = 0; g.freedNow = 0; g.bossDone = false; g.hints = new Set(); g.noShotT = 0; g.throwCd = 0; g.ammo = {}; sliceStreakReset(g.streak);
  // Gli amici sono della zona, non della tappa: chi è caduto resta fuori per
  // tutte e cinque le tappe e torna solo entrando in una zona nuova.
  const zone = zoneEntry({ level: def, previousKey: g.zoneKey, fallen: g.fallenAvatars });
  g.zoneKey = zone.key; g.fallenAvatars = zone.fallen;
  g.usedAvatars = [...g.fallenAvatars];
  // Ogni zona ricomincia senza squadra e con le sette vite del gatto: al primo
  // livello non c'è nessuno in panchina, e i liberati entrano man mano che si
  // aprono le gabbie.
  if (zone.reset) { g.zoneFreed = []; g.zoneAvatar = null; g.zoneLives = null; }
  // Vite in ingresso: dotazione piena della specie all'ingresso in zona, poi una
  // in più rispetto a quelle rimaste alla fine della tappa precedente (chi chiude
  // la tappa 1 con tre vite comincia la 2 con quattro e la barra piena).
  const carried = zone.reset ? null : g.zoneLives;
  const carriedFor = (name) => (carried && carried.name === (name || 'Grisbino') ? carried.lives : null);
  const grisbinoLives = nextLevelLives(carriedFor(null), 'Grisbino', { fresh: zone.reset });
  g.activePowers = emptyActive(); g.shieldNoise = 0; g.powerHint = null;
  if (scene.background?.isTexture) scene.background.dispose();
  scene.background = skyTexture(def.sky[0], def.sky[1]);
  // Ogni zona ha la sua aria: colore della luce e distanza della nebbia.
  const mood = def.atmosphere || {};
  scene.fog = new THREE.Fog(def.fog, darkness ? 10 : (mood.fogNear ?? 36), darkness ? 52 : (mood.fogFar ?? 130));
  // Zona 0: la lezione accende il suo sogno (src/dream.js). Tutte le altre
  // tappe lo spengono, quindi lo shader resta un ramo mai preso. Con il sogno
  // acceso la luce si ammorbidisce davvero, non solo sullo schermo: più ambiente
  // e meno sole direzionale, quindi ombre larghe e nessun controluce duro. Le
  // altre tappe restano con la loro luce di sempre.
  applyDreamMood(def);
  // Zona 7: il filtro bianco e nero (src/noir.js) prende il posto del sogno.
  // `setNoirStyle(null)` spegne tutto nelle altre zone: il frammento del post
  // salta la funzione con un `if`, quindi nessun ramo nuovo nel gioco normale.
  const noirMood = setNoirStyle(def.noir || null);
  const noirOn = noirMood.amount > 0;
  const dreamMood = Boolean(def.tutorial === true && def.dream);
  g.levelHemi = mood.hemi ?? 0xffffff;
  hemi.color.setHex(g.levelHemi);
  // Il bianco e nero mangia il colore, non la luce: la zona 7 alza l'ambiente e
  // il sole e accende una luce addosso al giocatore, così la sagoma del
  // detective si stacca dal grigio del prato e la pioggia non diventa rumore.
  hemi.intensity = darkness ? 0.28 : noirOn ? 0.92 : dreamMood ? 1.0 : 0.75;
  sun.intensity = darkness ? 0.35 : noirOn ? 1.22 : dreamMood ? 0.82 : 1.15;
  playerLight.intensity = darkness ? 1.6 : noirOn ? 0.8 : 0;
  g.world = new World(scene, def, { lowPower: touchDevice });
  g.player = new Player(g.world, {
    rules, hpMax: grisbinoLives, onHurt: playerHurt, onShield: shieldBlock,
    boots: bootsShownFor(def, progress), bass: progress.kit.bass,
  });
  g.player.weapon = BASS_WEAPON;
  // La barra parte sempre piena: è la salute della vita in corso, non il conto
  // delle vite. I cuori sono le vite, e quelle si trascinano fra le tappe della
  // zona con il +1 dell'ingresso (src/avatar.js, nextLevelLives).
  g.player.applySpecies('Grisbino', grisbinoLives);
  // L'eroe della zona: Grisbino ovunque, Stefano in zona 7. All'ingresso in zona
  // (o dopo un game over) si comincia con lui e con le vite della sua specie;
  // se la zona è già in corso vince l'avatar con cui si è chiusa la tappa prima.
  const heroName = zoneHero(def);
  if (g.zoneAvatar) {
    const character = findFriend(g.zoneAvatar);
    if (character) {
      const weapon = weaponFor(character.name);
      g.player.setAvatar(buildFriendAvatar(character.name, character.color, weapon), character.name);
      g.player.weapon = weapon;
      // L'avatar in campo resta quello della tappa precedente e porta le sue
      // vite: rimaste più una, mai oltre il massimo della specie.
      g.player.applySpecies(character.name, nextLevelLives(carriedFor(character.name), character.name, { fresh: zone.reset }));
      g.player.mesh.position.copy(g.player.p);
    } else { g.zoneAvatar = null; }
  } else if (heroName !== 'Grisbino') {
    const character = findFriend(heroName);
    if (character) {
      const weapon = weaponFor(character.name);
      g.player.setAvatar(buildFriendAvatar(character.name, character.color, weapon), character.name);
      g.player.weapon = weapon;
      g.player.applySpecies(character.name, nextLevelLives(carriedFor(character.name), character.name, { fresh: zone.reset }));
      g.player.mesh.position.copy(g.player.p);
    }
  }
  // Il nome sopra la testa parte dall'eroe della zona: senza questo, la prima
  // tappa della zona 7 chiamerebbe «Grisbino» un detective in impermeabile.
  g.zoneAvatar = g.zoneAvatar || (heroName !== 'Grisbino' ? heroName : null);
  applyCheatMods(g.player, cheats);
  // L'etichetta del tasto attacco segue l'arma in mano: in zona 7 è l'armonica
  // di Stefano, non il basso di Grisbino.
  announceWeapon(g.player.weapon || BASS_WEAPON);
  // Il primo tratto del percorso è la direzione iniziale, non un asse fisso.
  const firstPath = g.world.path?.[1];
  if (firstPath) {
    g.player.facing = Math.atan2(firstPath.x - g.player.p.x, firstPath.z - g.player.p.z);
    g.player.mesh.rotation.y = g.player.facing;
  }
  scene.add(g.player.mesh);
  populate(g, def, mulberry32(def.seed + 7));
  spawnBoot(def, rules);
  trackNameplates();
  g.gemTotal = g.gems.reduce((sum, gem) => sum + gem.value, 0);
  g.gemGoal = Math.min(Math.max(0, Math.floor(rules.gemGoal || 0)), g.gemTotal);
  g.bossDone = g.bosses.length === 0;
  const bank = Math.max(0, Math.floor(Number(progress.bonus.pizzaBank) || 0));
  if (bank > 0) { g.slices = addSlices(0, bank); progress.bonus.pizzaBank = 0; persist(); }
  cameraRig.options.distance = camDistance;
  resetCameraBehind();
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.done, false); ui.show(ui.gameover, false);
  ui.setRule(def.ruleName);
  ui.show(ui.hud, true); ui.show(hint, true);
  ui.setBoss(null); ui.toast(def.name, 2800);
  const label = def.tutorial
    ? `${INTRO_BLOCK.name} · lezione ${def.levelInBlock}/${INTRO_LEVEL_COUNT}`
    : def.legacy ? `Archivio · livello ${index - ARCHIVE_START + 1}` : `${LEVEL_BLOCKS[def.blockIndex].name} · tappa ${def.levelInBlock}/5`;
  const beginPlay = () => {
    ui.closeCinema();
    ui.dialog(label, `${def.intro}${def.ruleName ? ` Regola: ${def.ruleName}.` : ''}`, 6500);
    // Dotazione della zona: gli amici caduti tornano disponibili solo qui,
    // quando la zona riparte piena.
    const reserves = reserveCount(availableFriends(), g.usedAvatars, cagedFriends());
    const roster = zoneFriendNames(LEVELS, def);
    if (zone.reset && roster.length && reserves > 0) {
      ui.toast(`Zona nuova: ${reserves === 1 ? 'un amico disponibile' : `${reserves} amici disponibili`} come riserva. Chi va ko resta fuori per tutta la zona.`, 5200);
    } else if (zone.reset && roster.length) {
      ui.toast('Zona nuova: si parte senza amici in panchina. Quelli liberati qui restano in squadra fino alla fine della zona.', 5200);
    }
    startMusic(def.music); g.state = 'play'; g.tryOpenPortal(false);
    hintTimer = setTimeout(() => ui.show(hint, false), 9000);
  };
  // Apertura: racconto, battute e cartello VS sono un'unica regia, con la
  // camera dentro la scena vera e i personaggi che si muovono.
  startCinema(def, beginPlay);
}

/* ---------- regia dell'apertura: racconto, personaggi, VS ---------- */
let cinema = null;
const seenCutscenes = new Set();
const seenVersus = new Set();

/** Punto medio dell'area giocabile: è lì che guarda la ripresa aerea. */
function mapCenter() {
  const points = [];
  for (const point of g.world?.path || []) points.push(point);
  for (const friend of g.friends || []) points.push(friend.pos);
  for (const boss of g.bosses || []) points.push(boss.pos);
  if (!points.length) return { pos: { x: 0, y: 0, z: 0 }, facing: 0 };
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, sumY = 0;
  for (const point of points) {
    minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x);
    minZ = Math.min(minZ, point.z); maxZ = Math.max(maxZ, point.z);
    sumY += point.y;
  }
  return {
    pos: { x: (minX + maxX) / 2, y: sumY / points.length, z: (minZ + maxZ) / 2 },
    facing: 0,
    // Ampiezza della mappa: la ripresa aerea si allarga se serve.
    spread: Math.max(maxX - minX, maxZ - minZ),
  };
}

/**
 * Prepara la regia usando i modelli già in scena: Grisbino alla partenza,
 * l'amico in gabbia e il boss nell'arena. Nessun duplicato, quindi quello che
 * si vede nel filmato è esattamente quello che si combatte dopo.
 * Il racconto e il versus non sono più due schermate: sono due parti della
 * stessa timeline, quindi non possono sovrapporsi.
 */
function startCinema(def, onDone) {
  const cut = seenCutscenes.has(def.id) ? null : cutsceneFor(def);
  const boss = g.bosses?.find((entry) => !entry.dead) || g.bosses?.[0] || null;
  const friend = g.friends?.find((entry) => !entry.freed) || g.friends?.[0] || null;
  const versus = seenVersus.has(def.id) ? null : versusScript(def);
  const script = cinemaScript(def, { cut, versus: friend && boss ? versus : null });
  if (!script || !g.player) { onDone?.(); return false; }
  if (cut) seenCutscenes.add(def.id);
  if (versus && friend && boss) seenVersus.add(def.id);
  const point = (entity) => ({ x: entity.pos.x, y: entity.pos.y, z: entity.pos.z });
  const lookAtPlayer = (entity) => Math.atan2(g.player.p.x - entity.pos.x, g.player.p.z - entity.pos.z);
  const hero = { pos: { x: g.player.p.x, y: g.player.p.y, z: g.player.p.z }, facing: g.player.facing };
  const friendTarget = friend ? { pos: point(friend), facing: lookAtPlayer(friend) } : hero;
  const bossTarget = boss ? { pos: point(boss), facing: lookAtPlayer(boss) } : hero;
  const wide = {
    pos: {
      x: (hero.pos.x + bossTarget.pos.x) / 2,
      y: Math.max(hero.pos.y, bossTarget.pos.y) + 0.8,
      z: (hero.pos.z + bossTarget.pos.z) / 2,
    },
    facing: hero.facing,
  };
  const targets = {
    hero,
    friend: friendTarget,
    boss: bossTarget,
    wide,
    vs: wide,
    aerial: mapCenter(),
    sweep: friendTarget,
  };
  // La nebbia dei livelli è tarata per la visuale bassa: dall'alto taglierebbe
  // via mezza mappa, quindi durante l'aereo si allarga e dopo torna com'era.
  const fog = scene.fog ? { near: scene.fog.near, far: scene.fog.far } : null;
  const runner = createCinemaRunner({ script, targets, camera, ui, onDone: () => finishCinema() });
  cinema = { script, onDone, targets, runner, fog };
  g.state = 'cinema'; input.reset();
  document.exitPointerLock?.();
  ui.show(hint, false); ui.show(ui.hud, false); ui.setBoss(null);
  ui.renderCinema(script, { onNext: () => advanceCinema(), onSkip: () => finishCinema() });
  ui.show(ui.cinema, true);
  cinema.runner.update(0);
  return true;
}

/** Chiude la regia, riporta la camera dietro Grisbino e fa partire il livello. */
function finishCinema() {
  if (!cinema) return;
  const onDone = cinema.onDone;
  const fog = cinema.fog;
  cinema = null;
  ui.closeCinema(); ui.show(ui.cinema, false);
  if (scene.fog && fog) { scene.fog.near = fog.near; scene.fog.far = fog.far; }
  // Il tasto che ha saltato il filmato non deve far saltare anche Grisbino.
  input.reset();
  // Comandi a schermo e suggerimento erano stati spenti per il filmato: tornano
  // con il gioco, altrimenti sul telefono si resta senza pulsanti.
  ui.show(ui.hud, true); ui.show(hint, true);
  // Camera di nuovo dietro Grisbino: la regia finisce dove comincia il gioco.
  if (g.player) resetCameraBehind();
  onDone?.();
}

/** Personaggi vivi sotto la regia: Grisbino respira, gli altri fanno il giro. */
function animateCinemaCast(dt) {
  g.player?.idle?.(dt);
  const seen = new Set();
  for (const enemy of g.enemies || []) {
    if (enemy.dead) continue;
    seen.add(enemy);
    if (enemy.patrol) enemy.patrol(dt, g); else enemy.update(dt, g);
  }
  for (const boss of g.bosses || []) {
    if (boss.dead || seen.has(boss)) continue;
    if (boss.patrol) boss.patrol(dt, g); else boss.update(dt, g);
  }
  for (const friend of g.friends || []) friend.update(dt, g);
}

/** Un fotogramma della regia: camera, testo, nebbia e comparse. */
function updateCinema(dt) {
  const active = cinema;
  if (!active) return;
  const frame = active.runner.update(dt);
  // L'ultimo fotogramma chiude la regia e fa partire il livello: da qui in poi
  // il mondo si muove con le sue regole, non con quelle del filmato.
  if (cinema !== active) return;
  animateCinemaCast(dt);
  if (scene.fog && active.fog) {
    const aerial = frame?.shot === 'aerial';
    scene.fog.near = aerial ? Math.max(active.fog.near, 45) : active.fog.near;
    scene.fog.far = aerial ? Math.max(active.fog.far, 220) : active.fog.far;
  }
}

/** Spazio/Invio: si passa alla riga dopo senza aspettare il tempo di lettura. */
function advanceCinema() {
  cinema?.runner?.advance();
}

/* ---------- titoli di coda ---------- */
/** Dopo l'ultima tappa il gioco non torna al menu da solo: mostra i crediti. */
function openCredits(credits, stats = {}) {
  creditsReturn = null;
  g.state = 'credits'; input.reset(); stopMusic(); document.exitPointerLock?.();
  ui.clearDamage();
  ui.show(hint, false); ui.show(ui.hud, false);
  ui.show(ui.done, false); ui.setBoss(null);
  audio.sfx('win');
  ui.renderCredits(credits, { ...stats, travelled: completedCount() }, () => {
    ui.show(ui.credits, false);
    toMenu();
  });
  ui.show(ui.credits, true);
  return credits;
}

/**
 * Titoli di coda aperti dal menu: stessi contenuti della fine dell'avventura,
 * ma il sottotitolo dice cosa si sta leggendo e non nomina una partita che non
 * è stata giocata, e alla chiusura si torna da dove si è arrivati.
 */
function openCreditsPanel() {
  creditsReturn = (g.state === 'menu' && ui.screen === 'home') ? 'home' : 'menu';
  g.state = 'credits'; input.reset(); document.exitPointerLock?.();
  stopMusic(); audioBridge.menuMusic(false);
  ui.clearDamage();
  ui.show(ui.menu, false); ui.show(ui.home, false); ui.show(ui.done, false);
  ui.show(hint, false); ui.show(ui.hud, false); ui.setBoss(null); ui.closeCinema();
  ui.renderCredits(CREDITS, {
    subtitle: 'Chi ha fatto il gioco, la musica e il libro.',
    travelled: completedCount(),
  }, () => closeCreditsPanel());
  ui.show(ui.credits, true);
}

function closeCreditsPanel() {
  ui.show(ui.credits, false);
  const back = creditsReturn;
  creditsReturn = null;
  if (back === 'home') { showHome(); return; }
  toMenu();
}

/**
 * Chiude tutto quello che sta sopra il gioco e riporta allo stato "menu", che
 * è lo stato di qualunque schermata ferma: home a due porte, hub, pannelli.
 * La differenza tra le schermate la fanno gli overlay accesi e ui.screen, non
 * una macchina a stati parallela.
 */
function clearScreens() {
  clearTimeout(hintTimer);
  if (minigames.active) minigames.stop();
  g.state = 'menu'; input.reset(); stopMusic(); document.exitPointerLock?.();
  // Uscendo dalla home il suo trasporto si ferma con lei: chi vuole la musica
  // del menu la richiede per nome, come fanno l'hub e il tomo.
  homePlayer.stop();
  ui.clearDamage();
  ui.show(ui.hud, false); ui.show(hint, false); ui.show(ui.done, false); ui.show(ui.pause, false);
  ui.show(ui.gameover, false); ui.show(ui.wavesover, false); ui.show(ui.waves, false);
  ui.show(ui.codex, false); ui.show(ui.collection, false); ui.show(ui.saves, false);
  ui.show(ui.commands, false);
  ui.closeCinema(); ui.show(ui.credits, false); ui.closeLibrary();
  ui.setBoss(null);
}

/** Home del sito: le due porte. Nessuna scena da preparare, solo il palco. */
function showHome() {
  clearScreens();
  ui.show(ui.menu, false); ui.show(ui.home, true);
  ui.setScreen('home');
  // La musica della home la decide il suo player: parte dal tema, e la barra
  // in alto è la stessa cosa che si sente. Il titolo si scrive subito, senza
  // aspettare il primo fotogramma: la pagina ferma non deve dire «Nessun
  // brano» mentre il tema sta partendo.
  homePlayer.play(0);
  ui.setHomePlayer(homePlayer.view());
  ui.setHomePlayerProgress(homePlayer.view());
}

/** Hub del gioco: l'elenco verticale con mappa, raccolte e salvataggi. */
function toMenu() {
  // Un caricamento in corso non deve sopravvivere al ritorno al menu.
  loading.cancel();
  // Uscire al menu chiude la corsa: le vite trasportate non sopravvivono a un
  // giro fuori dal gioco, altrimenti riprendere una tappa le gonfierebbe.
  g.zoneLives = null;
  clearScreens();
  ui.show(ui.home, false); ui.show(ui.menu, true);
  ui.setScreen('hub');
  ui.renderMenu(progress, launchLevel, launchMinigame, openBossRushPanel);
  // Musica procedurale della home: parte al primo gesto utente, che sblocca
  // il contesto audio. Fino a quel momento resta il menu silenzioso.
  audioBridge.menuMusic(true);
}

/** La pagina del tomo: il libro, con le due introduzioni in evidenza. */
function showTome() {
  openPanel('library', 'home');
}

function setPause(on) {
  const minigamePause = g.state === 'minigame' || g.state === 'minigame-paused';
  if (!minigamePause && g.state !== 'play' && g.state !== 'paused') return;
  input.reset();
  if (on) ui.clearDamage();
  const quitButton = document.getElementById('btn-quit');
  if (minigamePause) {
    g.state = on ? 'minigame-paused' : 'minigame';
    ui.show(ui.pause, on);
    audioBridge.pauseMuffle(on);
    if (on) {
      ui.show(hint, false); stopMusic();
      ui.setCameraSticky(cameraSticky.on, false);
      syncCameraModeRow(false);
      quitButton.textContent = 'Esci dal minigioco';
      quitButton.onclick = () => { setPause(false); minigames.requestExit(); };
    } else primeAudio();
    return;
  }
  g.state = on ? 'paused' : 'play';
  if (on) { ui.renderPauseCommands(); ui.setCameraSticky(cameraSticky.on, true); syncCameraModeRow(true); }
  ui.show(ui.pause, on);
  quitButton.textContent = 'Menu'; quitButton.onclick = toMenu;
  audioBridge.pauseMuffle(on);
  if (on) { ui.show(hint, false); document.exitPointerLock?.(); stopMusic(); }
  else { primeAudio(); startMusic(modeMusic()); }
}

/* ---------- console dei codici ---------- */
// La console è volutamente una riga di comando e non una sequenza di tasti:
// si apre con \ , mette in pausa e legge un codice per riga. Gli effetti
// strampalati passano da applyCheatMods; quelli sul mondo da cheatActions.

let cheatReturn = 'play';
let cheatHintWasVisible = false;
let discoPhase = 0;
let discoWas = false;

const cheatActions = {
  addPizza(amount) {
    const before = g.slices;
    g.slices = addSlices(g.slices, amount);
    g.goalCount += amount;
    g.tryOpenPortal(false);
    return g.slices - before;
  },
  jumpToLevel(index) {
    closeConsole();
    startLevel(index, { force: true });
  },
  rainSlices(amount) {
    if (!g.player) return 0;
    const base = g.player.p;
    for (let i = 0; i < amount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.5 + Math.random() * 6;
      const pos = new THREE.Vector3(
        base.x + Math.sin(angle) * radius,
        base.y + 6 + Math.random() * 5,
        base.z + Math.cos(angle) * radius,
      );
      g.gems.push(new Gem(g, pos, 1));
    }
    g.gemTotal += amount;
    audio.sfx('gem');
    return amount;
  },
  swapAvatar(name) {
    const character = findFriend(name) || Object.values(CHARACTERS).find((entry) => entry.name === name);
    if (!character || !g.player) return false;
    const player = g.player;
    const weapon = weaponFor(character.name);
    scene.remove(player.mesh);
    player.setAvatar(buildFriendAvatar(character.name, character.color, weapon), character.name);
    player.weapon = weapon;
    player.mesh.position.copy(player.p);
    scene.add(player.mesh);
    announceWeapon(weapon, character.name);
    audio.sfx('free');
    fx.burst(player.p.clone().setY(player.p.y + 1.1), character.color, touchDevice ? 10 : 18, 5);
    ui.toast(`${character.name} in campo: ordine della console.`, 2600);
    return true;
  },
  refill() {
    if (!g.player) return false;
    g.player.heal();
    g.slices = addSlices(g.slices, 30);
    // Trenta fette sono punteggio; le munizioni si ricaricano a parte.
    g.refillAmmo();
    audio.sfx('powerup');
    return true;
  },
};

function cheatContext() {
  return { state: cheats, progress, persist, player: g.player, game: g, actions: cheatActions };
}

function openConsole() {
  if (g.state === 'console') return true;
  if (!['play', 'paused', 'minigame-paused', 'menu'].includes(g.state)) return false;
  cheatReturn = ['play', 'menu', 'minigame-paused'].includes(g.state) ? g.state : 'paused';
  const wasPlay = g.state === 'play';
  cheatHintWasVisible = Boolean(hint && !hint.classList.contains('hidden'));
  input.reset(); document.exitPointerLock?.();
  g.state = 'console';
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.done, false); ui.show(hint, false);
  if (wasPlay) stopMusic();
  ui.openConsole();
  if (!ui.consoleLog?.children.length) ui.consoleWrite('Console dei codici. «bignamino» elenca tutto, «nanna» o Esc per uscire.', 'out');
  applyCheatMods(g.player, cheats);
  return true;
}

function closeConsole() {
  if (g.state !== 'console') return;
  ui.closeConsole();
  if (cheatReturn === 'minigame-paused') { g.state = 'minigame-paused'; ui.show(ui.pause, true); return; }
  if (cheatReturn === 'paused') { g.state = 'paused'; ui.renderPauseCommands(); syncCameraModeRow(true); ui.show(ui.pause, true); return; }
  if (cheatReturn === 'menu') {
    g.state = 'menu';
    ui.renderMenu(progress, launchLevel, launchMinigame, openBossRushPanel);
    ui.show(ui.menu, ui.screen !== 'home');
    ui.show(ui.home, ui.screen === 'home');
    return;
  }
  g.state = 'play';
  // La riga dei comandi torna visibile solo se lo era: la console non deve
  // resuscitare un suggerimento che il timer aveva già ritirato.
  ui.show(hint, cheatHintWasVisible);
  primeAudio(); startMusic(LEVELS[g.levelIndex].music);
}

function submitCheat(line) {
  if (g.state !== 'console') return;
  const raw = String(line ?? '').trim();
  if (!raw) { ui.consoleWrite('Riga vuota. Scrivi un codice, oppure «bignamino».', 'err'); return; }
  ui.consoleRemember(raw);
  ui.consoleWrite(raw, 'in');
  const result = runCheat(raw, cheatContext());
  if (result.text) ui.consoleWrite(result.text, result.ok ? 'out' : 'err');
  // Solo i codici che toccano l'avanzamento scrivono su disco.
  if (result.save) persist();
  applyCheatMods(g.player, cheats);
  if (result.close) closeConsole();
  else if (g.state === 'menu') ui.renderMenu(progress, launchLevel, launchMinigame, openBossRushPanel);
}

function failLevel(reason) {
  if (g.state !== 'play') return;
  g.state = 'failed'; input.reset(); stopMusic(); document.exitPointerLock?.();
  ui.clearDamage();
  ui.show(hint, false); ui.setBoss(null);
  ui.renderFailure(reason, () => { ui.show(ui.done, false); launchLevel(g.levelIndex); }, () => { ui.show(ui.done, false); toMenu(); });
  ui.show(ui.done, true);
}

function launchMinigame(def, returnTo = 'play') {
  if (!def?.id) return;
  const returnState = returnTo === 'menu' ? 'menu' : 'play';
  if (returnState === 'play' && (!g.world || !g.player || !['play', 'minigame'].includes(g.state))) return;
  if (minigames.active) minigames.stop();
  primeAudio(); input.reset(); stopMusic(); ui.clearDamage();
  g.state = 'minigame'; document.exitPointerLock?.();
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.done, false);
  ui.show(ui.hud, false); ui.show(hint, false); ui.setBoss(null);
  const record = recordMinigameStart(progress, def); persist();
  minigames.start(def, {
    plays: record.plays,
    onFinish(result) {
      const reward = recordMinigameResult(progress, def, result);
      const messages = [];
      if (reward.pizza > 0) {
        if (returnState === 'play') {
          g.slices = addSlices(g.slices, reward.pizza);
          // La vincita del minigioco ricarica anche i colpi: le fette sono
          // punteggio, le munizioni arrivano dallo stesso premio.
          g.refillAmmo();
          g.tryOpenPortal(false);
          messages.push(`+${reward.pizza} fette bonus, colpi ricaricati`);
        }
        else { progress.bonus.pizzaBank = (Number(progress.bonus.pizzaBank) || 0) + reward.pizza; messages.push(`+${reward.pizza} fette nel prossimo livello`); }
      }
      // Le cariche si guadagnano solo vincendo: una sconfitta non sblocca nulla.
      const power = result.won === true ? awardPower(progress, def.type, def.tier) : null;
      if (power) {
        if (power.gained > 0) messages.push(power.first ? `Potere sbloccato: ${power.name} ×${power.gained}` : `${power.name} +${power.gained} (${power.charges})`);
        else messages.push(`${power.name} già al massimo`);
        if (power.first) g.powerHint = power.id;
      }
      persist();
      return messages.join(' · ');
    },
    onRetry() { launchMinigame(def, returnState); },
    onExit() {
      minigames.stop();
      const hintPower = g.powerHint; g.powerHint = null;
      if (returnState === 'play' && g.world && g.player) {
        g.state = 'play'; input.reset(); ui.show(ui.pause, false); ui.show(ui.hud, true);
        primeAudio(); startMusic(LEVELS[g.levelIndex].music);
        if (hintPower) {
          const def = POWERUPS[hintPower];
          const how = touchUi ? 'Tocca la sua icona nel HUD per attivarlo.' : `Tasto ${def.keyLabel} per attivarlo.`;
          ui.dialog(def.name, `${def.line} ${how} Le cariche restano anche tra un livello e l'altro.`, 7000);
        }
      } else toMenu();
    },
  });
}

document.getElementById('btn-resume').onclick = () => setPause(false);
document.getElementById('btn-quit').onclick = toMenu;

/* ---------- pannelli: raccolta amici, collezionabili, salvataggi ---------- */
let panelReturn = null; // 'menu' oppure 'pause'
// Da dove si torna chiudendo i titoli di coda aperti dal menu; null quando i
// titoli arrivano dalla fine dell'avventura.
let creditsReturn = null;

function openPanel(name, back = null) {
  const fromPause = g.state === 'paused';
  // Da dove si torna: la pausa se si arriva dal livello, la home se il pannello
  // è stato aperto dalla porta del tomo, altrimenti l'hub del gioco.
  panelReturn = back || (g.state === 'minigame-paused' ? 'minigame'
    : fromPause ? 'pause'
      : (g.state === 'menu' && ui.screen === 'home') ? 'home' : 'menu');
  if (fromPause) ui.show(ui.pause, false);
  ui.show(ui.menu, false); ui.show(ui.home, false); ui.show(ui.done, false); ui.closeCinema();
  if (name === 'codex') { g.state = 'codex'; ui.openCodex({ ...progress, friends: progress.friends }); }
  else if (name === 'collection') { g.state = 'collection'; ui.openCollection(progress); }
  else if (name === 'saves') { g.state = 'saves'; ui.openSaves(progress); }
  else if (name === 'library') { g.state = 'library'; ui.openLibrary(progress); }
  else if (name === 'commands') { g.state = 'commands'; ui.renderCommands(); ui.show(ui.commands, true); }
  else if (name === 'ost') {
    // L'OST non ha niente da sbloccare: si apre sempre. La musica del menu si
    // spegne prima, altrimenti la traccia scelta suonerebbe sopra quella.
    g.state = 'ost';
    stopMusic();
    audioBridge.menuMusic(false);
    ostPlayer.stop();
    // Il pannello ha il suo trasporto: il player della home non deve restare
    // convinto di suonare mentre l'OST fa altro.
    homePlayer.stop();
    ui.openOst({
      onPlay: (track) => { ostPlayer.play(ostIndexOf(track)); },
      onToggle: () => { ostPlayer.toggle(); },
      onStop: () => { ostPlayer.stop(); },
      onNext: () => { ostPlayer.next(); },
      onPrev: () => { ostPlayer.back(); },
      onMode: (id) => { ostPlayer.setMode(id); ui.setOstMode(id); },
      // La barra è il cursore: la UI manda il rapporto, il player il secondo.
      onSeek: (ratio) => { ostPlayer.seekRatio(ratio); },
    });
    ui.setOstMode(ostPlayer.state.mode);
    ui.setOstNote(audioBridge.isReady()
      ? 'Lo schermo disegna lo spettro della traccia scelta, la barra si trascina per spostarsi. Ogni riga è quello che il gioco suona in quella tappa.'
      : 'Il banco retro sta caricando: le tracce partono quando è pronto.');
  }
  else if (name === 'bossrush') {
    // La gabbia non si apre prima dei titoli di coda: il pannello lo dice, e
    // la zona sulla mappa non compare nemmeno.
    g.state = 'bossrush';
    const record = bossRushRecord();
    ui.openBossRush({
      record, open: bossRushOpen(), mutators: drawMutators(record.runs + 1),
      onStart: () => { ui.show(ui.bossrush, false); startBossRush(); },
    });
  }
  else if (name === 'waves') {
    // Solo a storia finita: il pannello lo dice anche quando il pulsante è
    // spento, così il lucchetto non resta un mistero.
    g.state = 'waves';
    ui.openWaves(progress, {
      best: wavesBest(), friends: progress.friends, open: wavesOpen(),
      onStart: (squad) => { ui.show(ui.waves, false); startWaves(squad); },
    });
  }
}

function closePanel() {
  if (g.state === 'ost') ostPlayer.stop();
  ui.show(ui.ost, false);
  ui.show(ui.codex, false); ui.show(ui.collection, false); ui.show(ui.saves, false); ui.show(ui.waves, false);
  ui.show(ui.bossrush, false);
  ui.show(ui.commands, false);
  ui.closeLibrary();
  ui.viewer?.stop();
  const back = panelReturn; panelReturn = null;
  if (back === 'pause' && g.world && g.player) {
    g.state = 'paused'; ui.renderPauseCommands(); syncCameraModeRow(true); ui.show(ui.pause, true);
    return;
  }
  if (back === 'minigame') { g.state = 'minigame-paused'; ui.show(ui.pause, true); return; }
  if (back === 'home') { showHome(); return; }
  toMenu();
}

// Home: due porte grandi. La porta del gioco apre l'hub, quella del tomo il libro.
document.getElementById('door-game')?.addEventListener('click', () => { if (g.state === 'menu') toMenu(); });
document.getElementById('door-tome')?.addEventListener('click', () => { if (g.state === 'menu') showTome(); });
document.getElementById('btn-home')?.addEventListener('click', showHome);
document.getElementById('btn-commands')?.addEventListener('click', () => openPanel('commands'));
document.getElementById('btn-commands-close')?.addEventListener('click', closePanel);
document.getElementById('btn-codex')?.addEventListener('click', () => openPanel('codex'));
document.getElementById('btn-collection')?.addEventListener('click', () => openPanel('collection'));
document.getElementById('btn-saves')?.addEventListener('click', () => openPanel('saves'));
document.getElementById('btn-waves')?.addEventListener('click', () => openPanel('waves'));
// La corsa del giorno parte dritta dal suo pulsante: non c'è niente da scegliere.
document.getElementById('btn-daily')?.addEventListener('click', () => launchDaily());
document.getElementById('btn-library')?.addEventListener('click', () => openPanel('library'));
document.getElementById('btn-ost')?.addEventListener('click', () => openPanel('ost'));
// Crediti dal menu: la label della home e quella dell'hub aprono lo stesso pannello.
document.getElementById('btn-credits-home')?.addEventListener('click', openCreditsPanel);
document.getElementById('btn-credits-hub')?.addEventListener('click', () => { if (g.state === 'menu') openCreditsPanel(); });
// Pulsante principale: riprende la prima tappa non completata senza passare dalla mappa.
document.getElementById('btn-play')?.addEventListener('click', () => {
  if (g.state !== 'menu') return;
  launchLevel(resumeLevelIndex(progress));
});
document.getElementById('btn-pause-camera')?.addEventListener('change', () => toggleCameraSticky());
document.getElementById('btn-pause-camera-top')?.addEventListener('change', () => toggleCameraMode());
// All'avvio la riga dice cosa c'è salvato: se la preferenza è «alto», la si deve
// vedere spuntata prima di aprire la pausa, non dopo averla toccata.
syncCameraModeRow();
document.getElementById('btn-pause-codex')?.addEventListener('click', () => openPanel('codex'));
document.getElementById('btn-pause-saves')?.addEventListener('click', () => openPanel('saves'));
for (const id of ['btn-codex-close', 'btn-collection-close', 'btn-saves-close', 'btn-waves-close', 'btn-library-close', 'btn-bossrush-close', 'btn-ost-close']) {
  document.getElementById(id)?.addEventListener('click', closePanel);
}

/* ---------- salvataggi su file ---------- */
const saveFileInput = document.getElementById('save-file');
function completedCount() {
  return Object.values(progress.best || {}).filter((entry) => entry?.done === true).length;
}
function downloadSave() {
  const date = new Date();
  const text = buildSaveFile(progress, { date });
  const name = saveFileName(progress, date);
  try {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    ui.setSaveStatus(`Scaricato ${name}: ${completedCount()} livelli completati, ${progress.friends.length} amici, ${Object.keys(progress.collectibles || {}).length} cimeli.`, 'ok');
  } catch {
    ui.setSaveStatus('Download non riuscito in questo browser.', 'bad');
  }
}
async function importSaveFile(file) {
  if (!file) return;
  let text = '';
  try { text = await file.text(); } catch { ui.setSaveStatus('Lettura del file non riuscita.', 'bad'); return; }
  const result = parseSaveFile(text);
  if (!result.ok) { ui.setSaveStatus(`Salvataggio rifiutato: ${result.error}`, 'bad'); return; }
  for (const key of Object.keys(progress)) delete progress[key];
  Object.assign(progress, result.progress);
  persist();
  ui.setSaveStatus(`Caricato: ${completedCount()} livelli completati, ${progress.friends.length} amici, ${Object.keys(progress.collectibles || {}).length} cimeli.`, 'ok');
  if (g.state === 'saves') ui.renderMenu(progress, launchLevel, launchMinigame, openBossRushPanel);
}
document.getElementById('btn-save-download')?.addEventListener('click', downloadSave);
document.getElementById('btn-save-load')?.addEventListener('click', () => saveFileInput?.click());
saveFileInput?.addEventListener('change', () => {
  const file = saveFileInput.files?.[0];
  importSaveFile(file);
  saveFileInput.value = '';
});
input.onUnlock = () => { if (g.state === 'play') setPause(true); };
const controllerStatus = document.getElementById('controller-status');
const refreshControllerStatus = () => {
  if (!controllerStatus) return;
  if (!input.gamepadSupported) controllerStatus.textContent = 'Gamepad API non disponibile in questo browser: usa la tastiera.';
  else if (input.gamepadConnected) controllerStatus.textContent = `Controller connesso: ${input.gamepadId}`;
  else controllerStatus.textContent = 'Gamepad API disponibile. Premi un pulsante sul controller per renderlo visibile.';
};
refreshControllerStatus();
input.onGamepadChange = (connected) => {
  ui.toast(connected ? 'Controller connesso' : 'Controller disconnesso', 1800);
  refreshControllerStatus();
};

function toggleMute() {
  primeAudio();
  const muted = audio.toggleMute();
  audioBridge.setMuted(muted);
  // Icona e messaggio leggono lo stesso valore: se l'audio è spento, tutti e
  // tre i pulsanti lo dicono, anche quelli che in quel momento non si vedono.
  ui.setAudioMuted(muted);
  ui.toast(muted ? 'Audio spento' : 'Audio acceso', 1200);
}
document.addEventListener('pointerdown', () => primeAudio(), { passive: true, capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden && (g.state === 'play' || g.state === 'minigame')) setPause(true); });

function handleSystemInput() {
  // Durante la regia Spazio (o A del pad) passa avanti, Esc salta tutto: la
  // lettura non è obbligatoria, ma nemmeno un tasto qualsiasi chiude la scena.
  if (g.state === 'cinema') {
    if (input.hit('Space', 'Enter')) {
      input.consume('Space', 'Enter');
      advanceCinema();
      return;
    }
    if (input.hit('Escape', 'GamepadStart')) {
      input.consume('Escape', 'GamepadStart');
      finishCinema();
      return;
    }
  }
  if (input.hit('GamepadSelect')) {
    input.consume('GamepadSelect');
    toggleMute();
  }
  // Camera agganciata: si cambia dalla pausa, con il pulsante del pannello o
  // con C. Il pannello resta la strada principale, perché è l'unica che ha
  // anche la croce direzionale.
  if ((g.state === 'paused' || g.state === 'minigame-paused') && input.hit('KeyC')) {
    input.consume('KeyC');
    toggleCameraSticky();
  }
  if (input.hit('GamepadStart')) {
    input.consume('GamepadStart');
    if (g.state === 'play' || g.state === 'minigame') { setPause(true); return; }
    if (g.state === 'paused' || g.state === 'minigame-paused') { setPause(false); return; }
  }

  // Nel libro le frecce non spostano il fuoco: sfogliano. Il fuoco lo prende
  // il clic, perché l'indice ha 151 voci e la navigazione a passi sarebbe un
  // supplizio.
  if (g.state === 'library') {
    if (input.hit('ArrowRight', 'KeyD', 'ArrowDown', 'KeyS')) {
      input.consume('ArrowRight', 'KeyD', 'ArrowDown', 'KeyS');
      ui.bookViewer?.nextPage();
      return;
    }
    if (input.hit('ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW')) {
      input.consume('ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW');
      ui.bookViewer?.previousPage();
      return;
    }
    if (input.hit('Space')) {
      input.consume('Space');
      ui.bookViewer?.nextPage();
      return;
    }
    if (input.hit('GamepadStart')) { input.consume('GamepadStart'); closePanel(); return; }
    return;
  }

  let overlay = null;
  if (g.state === 'menu') overlay = ui.screen === 'home' ? ui.home : ui.menu;
  else if (g.state === 'commands') overlay = ui.commands;
  else if (g.state === 'paused' || g.state === 'minigame-paused') overlay = ui.pause;
  else if (g.state === 'complete' || g.state === 'failed') overlay = ui.done;
  else if (g.state === 'gameover') overlay = ui.gameover;
  else if (g.state === 'minigame' && minigames.finished) overlay = minigames.overlay;
  else if (g.state === 'codex') overlay = ui.codex;
  else if (g.state === 'collection') overlay = ui.collection;
  else if (g.state === 'saves') overlay = ui.saves;
  else if (g.state === 'ost') overlay = ui.ost;
  else if (g.state === 'credits') overlay = ui.credits;
  if (!overlay) return;

  const direction = (input.hit('KeyS', 'ArrowDown', 'KeyD', 'ArrowRight') ? 1 : 0)
    - (input.hit('KeyW', 'ArrowUp', 'KeyA', 'ArrowLeft') ? 1 : 0);
  if (direction) {
    input.consume('KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight');
    ui.focusStep(overlay, direction);
  }
  if (input.hit('Space')) {
    input.consume('Space');
    ui.activateFocus(overlay);
  }
}

// L'attacco personale sostituisce il Colpo di basso quando in campo c'è un
// amico: stessa debolezza "slap" dei nemici, ma gittata, apertura, recupero,
// suono e arco visibile vengono dall'arma dell'avatar.
function currentWeapon() {
  return g.player?.weapon || BASS_WEAPON;
}

function weaponStrike() {
  const player = g.player; if (!player) return;
  const weapon = currentWeapon();
  const pos = player.p.clone();
  audio.sfx(weapon.sfx);
  fx.sweep(pos, player.facing, weapon);
  fx.burst(pos.clone().setY(pos.y + 0.9), weapon.color, touchDevice ? 4 : 7, 4);
  const reach = (entity, scale = 1) => withinWeapon(weapon, player.p, player.facing, entity.pos, { range: weapon.range * scale });
  g.enemies.forEach((enemy) => {
    if (enemy.dead || !reach(enemy, enemy.boss ? 1.5 : 1)) return;
    // L'affinità vale solo per gli amici: Grisbino colpisce sempre duro uguale.
    const power = player.avatar ? affinityMultiplier(player.avatar, enemy.def?.kind) : 1;
    if (power > 1) g.hintOnce(`Affinità: ${natureSummary(player.avatar)} Contro questo nemico il colpo vale il doppio.`);
    enemy.hit(g, 'slap', power);
    // Ogni colpo andato a segno scalda il pubblico del ring.
    if (enemy.boss) g.world?.cheerCrowd?.(0.3);
  });
  g.crates.forEach((crate) => { if (!crate.dead && reach(crate, 0.95)) crate.smash(g); });
  g.friends.forEach((friend) => { if (!friend.freed && reach(friend)) friend.free(g); });
}

function announceWeapon(weapon, owner = null) {
  const button = document.getElementById('gameboy-b');
  const label = owner ? `Attacca: ${weapon.name} di ${owner}` : `Attacca con ${weapon.name}`;
  button?.setAttribute('aria-label', label);
  button?.setAttribute('title', label);
}

/**
 * Il colpo a distanza del personaggio in campo: palla di pelo, nota, badile,
 * chiazza d'olio. Non consuma fette: le fette sono punteggio. Consuma i colpi
 * del personaggio, che si ricaricano ai checkpoint, abbattendo nemici e dopo un
 * boss. Senza fondina il tiro non parte: la consegna di Marie Antoine chiude la
 * zona 0.
 */
function throwShot() {
  if (!g.player || g.throwCd > 0) return;
  if (progress.kit.slices !== true) {
    if (g.noShotT <= 0) { audio.sfx('clang'); ui.toast('La fondina arriva alla fine della zona 0: per ora il colpo a distanza non parte.', 2400); g.noShotT = 2.5; }
    return;
  }
  const name = g.player.avatar || 'Grisbino';
  const shot = shotFor(name);
  // Con «Colpi illimitati», o col codice «fette», le munizioni non scendono: il
  // potere resta lo stesso, è la risorsa che rende infinita a essere cambiata.
  if (!effectState(g.activePowers).infiniteAmmo && !cheats.infiniteAmmo) {
    const spent = spendAmmo(g.ammoOf(name));
    if (!spent.fired) {
      if (g.noShotT <= 0) {
        audio.sfx('clang');
        ui.toast(`Colpi finiti: ${shot.name} si ricarica ai checkpoint e abbattendo nemici.`, 2200);
        g.noShotT = 2.5;
      }
      return;
    }
    g.setAmmoOf(name, spent.ammo);
  }
  g.throwCd = THROW_COOLDOWN;
  g.thrown.push(new Shot(g, g.player, shot));
  audio.sfx('throw');
  fx.ring(g.player.p.clone().setY(g.player.p.y + 1), shot.color, 1.1, 0.22);
}
function chargeCollisions() {
  const player = g.player; if (player.charging <= 0) return;
  const near = (entity, radius) => Math.hypot(entity.pos.x - player.p.x, entity.pos.z - player.p.z) < radius && Math.abs(entity.pos.y - player.p.y) < 2.2;
  g.crates.forEach((crate) => { if (!crate.dead && near(crate, 1.9)) crate.smash(g); });
  g.friends.forEach((friend) => { if (!friend.freed && near(friend, 2.3)) friend.free(g); });
}

/* Pausa e salvataggi non fermano il mondo: la camera ci gira attorno piano,
   così il pannello sta sopra una scena che continua a vivere invece di un
   fotogramma congelato. Appena si riprende, updateCamera rimette tutto a posto. */
let panelYaw = null;
function driftPanelCamera(dt) {
  const player = g.player;
  if (!player || !g.world) return null;
  const dx = camera.position.x - player.p.x;
  const dz = camera.position.z - player.p.z;
  if (panelYaw === null) panelYaw = Math.atan2(dx, dz) || 0;
  panelYaw += dt * 0.16;
  // La distanza resta quella dell'inquadratura di gioco, dentro limiti sensati.
  const distance = Math.max(6, Math.min(11, Math.hypot(dx, dz) || 7.5));
  // Dietro il pannello la scena si guarda di fianco anche se si arriva
  // dall'alto: con l'alto della camera messo di traverso la vista resterebbe
  // coricata, e il pannello sembrerebbe appoggiato su un mondo inclinato.
  camera.up.set(0, 1, 0);
  camera.position.set(
    player.p.x + Math.sin(panelYaw) * distance,
    player.p.y + 3.1,
    player.p.z + Math.cos(panelYaw) * distance,
  );
  camera.lookAt?.(player.p.x, player.p.y + 1.1, player.p.z);
  return panelYaw;
}

function updateCamera(dt) {
  const player = g.player; if (!player) return;
  // Con «gigante» e «piccolo» la telecamera arretra e sale, altrimenti la testa
  // del modello finirebbe fuori campo: il codice cambia il modello, non le collisioni.
  const cheatScale = Math.max(0.3, Number(player.cheatScale) || 1);
  if (cameraMode.id === 'alto') {
    // Vista dall'alto: nessun rig, nessuno swipe, nessuna collisione. La quota
    // sale col personaggio gigante, altrimenti il modello esce dal campo visivo.
    topYaw = dampYaw(topYaw, player.facing, dt);
    // Il mouse sposta il punto di osservazione intorno al personaggio: lo scarto
    // si accumula e resta, come la camera libera da dietro le spalle. Il perno è
    // `player.p`, perché la posa parte da lì e non dall'origine del mondo.
    topOrbit = orbitYaw(topOrbit, input.yaw);
    const viewYaw = topViewYaw(topYaw, topOrbit);
    const pose = topPose({
      x: player.p.x,
      y: player.p.y,
      z: player.p.z,
      yaw: viewYaw,
      // La quota tiene conto del campo visivo: sul telefono è più larga, quindi
      // la telecamera scende e l'area inquadrata resta la stessa del desktop.
      height: topHeightFor(camera.fov) * (cheatScale > 1.2 ? 1.35 : cheatScale < 0.8 ? 0.8 : 1),
    });
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    // L'alto dello schermo è la direzione della vista: senza scarto del mouse
    // coincide con l'avanti del personaggio, ed è quello che rende la vista
    // leggibile dall'alto invece di un mondo che gira a caso.
    camera.up.set(pose.up.x, pose.up.y, pose.up.z);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    camYaw = viewYaw;
    if (ui.shakeT > 0) {
      ui.shakeT -= dt;
      camera.position.x += (Math.random() - 0.5) * ui.shakeT;
      camera.position.z += (Math.random() - 0.5) * ui.shakeT;
      camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    }
    sun.position.set(player.p.x + 22, player.p.y + 40, player.p.z + 14); sun.target.position.copy(player.p);
    playerLight.position.copy(player.p).add(new THREE.Vector3(0, 3, 0));
    return;
  }
  // Tornando dietro le spalle l'alto della camera deve essere di nuovo il cielo,
  // altrimenti la vista resta coricata su un fianco.
  camera.up.set(0, 1, 0);
  cameraRig.options.distance = camDistance * (cheatScale > 1.2 ? 1.55 : cheatScale < 0.8 ? 0.95 : 1);
  cameraRig.options.height = cameraHeight * (cheatScale > 1.2 ? 1.7 : 1);
  const swipe = {
    yaw: input.yaw + ((input.down('ArrowLeft') ? 1 : 0) - (input.down('ArrowRight') ? 1 : 0)) * dt * 1.8,
    pitch: input.pitch + ((input.down('ArrowUp') ? -1 : 0) + (input.down('ArrowDown') ? 1 : 0)) * dt * 1.2,
  };
  const view = cameraRig.update(player.p, player.facing, input.movement(), dt, swipe, player.charging > 0, input.freeMouseLook, cameraSticky.on);
  camYaw = view.yaw;
  if (ui.shakeT > 0) {
    ui.shakeT -= dt;
    camera.position.x += (Math.random() - 0.5) * ui.shakeT;
    camera.position.y += (Math.random() - 0.5) * ui.shakeT;
    camera.lookAt(cameraRig.target);
  }
  sun.position.set(player.p.x + 22, player.p.y + 40, player.p.z + 14); sun.target.position.copy(player.p);
  playerLight.position.copy(player.p).add(new THREE.Vector3(0, 3, 0));
}

function swapToReserve(reserve, hearts, fallen = null) {
  const player = g.player;
  const weapon = weaponFor(reserve.name);
  scene.remove(player.mesh);
  player.setAvatar(buildFriendAvatar(reserve.name, reserve.color, weapon), reserve.name);
  player.weapon = weapon;
  player.mesh.position.copy(player.p);
  scene.add(player.mesh);
  announceWeapon(weapon, reserve.name);
  // Se lo stesso amico è libero in questo livello, il suo modello non resta a mezz'aria.
  const freed = g.friends.find((friend) => friend.freed && friend.def.name === reserve.name);
  if (freed) freed.mesh.visible = false;
  // Il rimpiazzo entra con le vite della sua specie, non con un numero fisso.
  player.applySpecies(reserve.name, hearts);
  player.respawn(); player.invuln = 2.2;
  g.zoneAvatar = reserve.name;
  audio.sfx('free');
  fx.burst(player.p.clone().setY(player.p.y + 1.1), reserve.color || 0xffe14a, 20, 6);
  // Il rimpiazzo annuncia la sua specie: i gatti hanno sette vite, gli altri tre, il robot la carica.
  const presentazione = isRobot(reserve.name) ? 'con la batteria carica' : `con ${hearts} cuori`;
  ui.dialog(reserve.title, fallen
    ? `${reserve.name} prende il posto di ${fallen}, fuori per il resto della zona. Arma: ${weapon.name}. ${natureSummary(reserve.name)}`
    : `${reserve.name} prende il comando ${presentazione}. Arma: ${weapon.name}. ${natureSummary(reserve.name)}`, 4600);
  ui.toast(fallen
    ? `${fallen} è ko: fuori per il resto della zona. In campo ${reserve.name}, ${presentazione}.`
    : `${reserve.name} in campo ${presentazione}. Attacco: ${weapon.name}.`, 3800);
}

/**
 * Amici che possono entrare in campo nella zona corrente: solo quelli liberati
 * qui dentro, in questa zona. Chi è stato salvato in un'altra regione non è una
 * riserva valida, anche se il salvataggio lo ricorda. Il codice «amici» svela i
 * compagni della zona, non quelli del resto del gioco.
 */
function availableFriends() {
  const roster = zoneFriendNames(LEVELS, LEVELS[g.levelIndex]);
  if (cheats.revealFriends === true) return roster;
  return zonePool(g.zoneFreed, roster);
}

/** Nomi degli amici in gabbia nella tappa corrente: non sono riserve valide. */
function cagedFriends() {
  return g.friends.filter((friend) => !friend.freed).map((friend) => friend.def.name);
}

/** Etichetta della zona per il riepilogo di sconfitta. */
function zoneLabel() {
  const def = LEVELS[g.levelIndex];
  if (!def) return '';
  if (def.tutorial) return `Zona 0 · ${INTRO_BLOCK.name}`;
  if (def.legacy) return 'Archivio delle prime avventure';
  return `Zona ${def.blockIndex + 1} · ${LEVEL_BLOCKS[def.blockIndex].name}`;
}

/** GAME OVER: Grisbino e tutti gli amici sono ko. La zona riparte dalla tappa 1. */
function gameOver() {
  if (g.state !== 'play') return;
  g.state = 'gameover'; input.reset(); stopMusic(); document.exitPointerLock?.();
  ui.clearDamage();
  ui.show(ui.hud, false); ui.show(hint, false); ui.show(ui.pause, false);
  ui.setBoss(null);
  const def = LEVELS[g.levelIndex];
  const caged = g.friends.filter((friend) => !friend.freed).length;
  const hero = g.player?.avatar || zoneHero(def);
  ui.renderGameOver({
    level: def?.name || '', zone: zoneLabel(), friends: g.fallenAvatars.length, caged,
    hero, heroLives: livesFor(hero),
    lives: 0, first: LEVELS[zoneFirstLevelIndex(LEVELS, def)]?.name || '',
  },
  () => { ui.show(ui.gameover, false); restartZone(); },
  () => { ui.show(ui.gameover, false); toMenu(); });
  ui.show(ui.gameover, true);
  audio.sfx('die');
}

/**
 * Dopo il game over la zona riparte dalla sua prima tappa, con le sette vite
 * del gatto e senza amici in panchina: si ricomincia davvero, non si continua.
 */
function restartZone() {
  const current = LEVELS[g.levelIndex];
  const index = zoneFirstLevelIndex(LEVELS, current);
  g.zoneAvatar = null; g.zoneLives = null;
  g.zoneFreed = []; g.fallenAvatars = []; g.usedAvatars = []; g.zoneKey = '';
  startLevel(index >= 0 ? index : g.levelIndex, { force: true });
}

/**
 * Morte per danno: chi è in campo esaurisce i cuori e resta fuori per il resto
 * della zona. Il comando passa all'ultimo amico liberato; se non ce ne sono più
 * la partita è chiusa e si riparte dalla prima tappa della zona.
 */
function handleDeath() {
  if (!g.player) return;
  const inField = g.player.avatar;
  const fallenNow = inField && !g.fallenAvatars.includes(inField) ? inField : null;
  if (fallenNow) g.fallenAvatars.push(fallenNow);
  // Un robot caduto non respawna: si spegne e resta fuori per il resto della zona.
  if (fallenNow && isRobot(fallenNow)) ui.toast(`${fallenNow} è caduto: i robot non tornano in campo.`, 3400);
  // Chi è ancora in gabbia in questa tappa non può entrare in campo: sarebbe
  // prigioniero e soccorritore nello stesso momento.
  const outcome = deathOutcome(availableFriends(), g.usedAvatars, cagedFriends());
  if (outcome.reserve) {
    if (!g.usedAvatars.includes(outcome.reserve.name)) g.usedAvatars.push(outcome.reserve.name);
    swapToReserve(outcome.reserve, outcome.hearts, fallenNow || 'Grisbino');
    return;
  }
  gameOver();
}

function applyPowerEffects() {
  const powers = effectState(g.activePowers);
  if (g.player) {
    g.player.boost.speed = powers.speed;
    g.player.boost.jump = powers.jump;
    g.player.shielded = powers.shield;
  }
  return powers;
}

function updatePowers(dt) {
  const ticked = tickPowerups(g.activePowers, dt);
  g.activePowers = ticked.active;
  applyPowerEffects();
  for (const id of ticked.expired) ui.toast(`${POWERUPS[id].name} finito.`, 1500);
  if (g.shieldNoise > 0) g.shieldNoise -= dt;
  for (const id of POWERUP_IDS) {
    if (input.hit(POWERUPS[id].key)) tryActivatePower(id);
  }
}

/** Spende una carica e accende il potere; le cariche restano nel salvataggio. */
function tryActivatePower(id) {
  if (g.state !== 'play' || !g.player) return;
  const result = usePower(progress, id, g.activePowers);
  if (!result.ok) { ui.toast(result.reason, 1800); return; }
  g.activePowers = result.active;
  applyPowerEffects();
  persist();
  const def = POWERUPS[id];
  audio.sfx('powerup');
  fx.burst(g.player.p.clone().setY(g.player.p.y + 1), def.color, touchDevice ? 8 : 14, 5);
  ui.toast(`${def.name}: ${def.line}`, 3200);
}

function shieldBlock() {
  if (g.shieldNoise > 0) return;
  g.shieldNoise = 2.2;
  audio.sfx('clang');
  if (g.player) fx.ring(g.player.p.clone().setY(g.player.p.y + 1), 0xf4f0e8, 2.4, 0.3);
  ui.toast('Scudo di mozzarella: colpo assorbito.', 1400);
}

/* ---------- modalità «GRISBINO CI HAI ROTTO IL C4220!» ---------- */

const WAVES_READY_DELAY = 1.4;
const WAVES_CLEAR_DELAY = 3.2;

/** Le tappe che contano per la fine del gioco: l'Archivio resta un extra. */
function wavesTotalLevels() {
  return LEVELS.filter((level) => !level.legacy).length;
}

function wavesOpen() {
  return wavesUnlocked(completedCount(), wavesTotalLevels());
}

function wavesBest() {
  return Math.max(0, Math.floor(Number(progress.waves?.best) || 0));
}

/**
 * Ingresso nell'arena: un piano solo, quattro cunicoli, la squadra scelta e
 * la prima ondata dopo un respiro. Nessun portale, nessun cimelio, nessun boss:
 * qui si sopravvive e basta.
 */
function startWaves(squadNames = []) {
  if (!wavesOpen()) {
    ui.toast('Le ondate si aprono a partita finita: completa tutte le tappe della storia.', 4200);
    return;
  }
  const squad = squadSelection(progress.friends, squadNames);
  clearTimeout(hintTimer); audioBridge.menuMusic(false); primeAudio(); input.reset(); clearLevel();
  const def = WAVE_LEVEL;
  g.mode = 'waves'; g.state = 'play'; g.levelIndex = -1;
  g.slices = 0; g.goalCount = 0; g.gemTotal = 0; g.gemGoal = 0; g.kills = 0; g.time = 0; g.freedNow = 0;
  g.hints = new Set(); g.noShotT = 0; g.throwCd = 0; g.ammo = {}; sliceStreakReset(g.streak);
  g.activePowers = emptyActive(); g.shieldNoise = 0; g.powerHint = null;
  g.enemies = []; g.gems = []; g.doors = []; g.friends = []; g.bosses = []; g.relics = []; g.shots = [];
  g.waveRun = newWaveRun({ squad, hearts: WAVES_ALLY_HEARTS });
  g.waveSpawnT = 0; g.waveTimer = WAVES_READY_DELAY;
  scene.background = skyTexture(def.sky[0], def.sky[1]);
  scene.fog = new THREE.Fog(def.fog, def.atmosphere.fogNear, def.atmosphere.fogFar);
  g.levelHemi = def.atmosphere.hemi;
  hemi.color.setHex(g.levelHemi); hemi.intensity = 0.9; sun.intensity = 1.2; playerLight.intensity = 0;
  g.world = new World(scene, def, { lowPower: touchDevice });
  g.world.updateWaveGates(1);
  g.player = new Player(g.world, {
    rules: def.rules, hpMax: GRISBINO_LIVES, onHurt: playerHurt, onShield: shieldBlock,
    boots: progress.boots, bass: progress.kit.bass,
  });
  g.player.weapon = BASS_WEAPON;
  applyCheatMods(g.player, cheats);
  announceWeapon(BASS_WEAPON);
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
  cameraRig.options.distance = camDistance;
  resetCameraBehind();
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
  startMusic(def.music);
  hintTimer = setTimeout(() => ui.show(hint, false), 9000);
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
    if (g.waveSpawnT <= 0) g.waveSpawnT = spawnWaveFoe() ? 1.05 : 0.4;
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
  announceWeapon(weapon, result.next);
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
  input.reset(); stopMusic(); document.exitPointerLock?.();
  ui.clearDamage();
  ui.show(ui.hud, false); ui.show(hint, false);
  ui.setBoss(null);
  const best = Math.max(wavesBest(), reached);
  progress.waves = { best };
  persist();
  ui.renderWavesOver({ wave: reached, kills: Math.max(0, Number(run?.kills) || 0), best, squad: (run?.order || []).slice(1) }, () => {
    ui.show(ui.wavesover, false);
    toMenu();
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
  updatePowers(dt);
  if (g.state !== 'play') return;
  const events = player.update(dt, input, movementYaw());
  if (events.jumped) audio.sfx(events.jumped === 'double' ? 'double' : 'jump');
  if (events.landed) audio.sfx('land');
  if (events.charge) { audio.sfx('fart'); fx.fart(player.p, player.facing); fartAttack(g, player); }
  if (events.slapBlocked) { audio.sfx('clang'); ui.toast('Serve il basso: nell’arena arriva con i quattro stivali.', 2400); }
  if (events.slap) weaponStrike();
  if (g.throwCd > 0) g.throwCd -= dt;
  if (input.hit('KeyQ')) throwShot();
  chargeCollisions();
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
  const before = g.kills;
  const wasCleared = g.waveRun?.phase === 'cleared';
  for (const key of ['gems', 'enemies']) {
    g[key].forEach((entity) => { if (!(cheats.freeze && key === 'enemies')) entity.update?.(dt, g); });
    g[key] = g[key].filter((entity) => { if (entity.dead) entity.dispose?.(g); return !entity.dead; });
  }
  settleCrowd();
  const killed = Math.max(0, g.kills - before);
  if (killed > 0 && g.waveRun) g.waveRun = registerKill(g.waveRun, killed);
  // L'intermezzo parte quando l'ultimo nemico cade, non un fotogramma dopo.
  if (g.waveRun && !wasCleared && g.waveRun.phase === 'cleared') g.waveTimer = 0;
  fx.update(dt);
  if (g.state !== 'play') return;
  updateWaves(dt);
  announceLifeLost(player);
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
  clearTimeout(hintTimer); audioBridge.menuMusic(false); primeAudio(); input.reset(); clearLevel();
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
  scene.background = skyTexture(def.sky[0], def.sky[1]);
  const mood = def.atmosphere || {};
  scene.fog = new THREE.Fog(def.fog, mood.fogNear ?? 36, mood.fogFar ?? 130);
  g.levelHemi = mood.hemi ?? 0xffffff;
  hemi.color.setHex(g.levelHemi); hemi.intensity = 0.9; sun.intensity = 1.2; playerLight.intensity = 0;
  g.world = new World(scene, def, { lowPower: touchDevice });
  // Il vento della corsa soffia contro il senso della pista: la direzione si
  // ricava dalla partenza e dall'arena, non da un asse fisso.
  g.player = new Player(g.world, {
    rules: dailyPlayerRules(def, g.world),
    hpMax: GRISBINO_LIVES, onHurt: playerHurt, onShield: shieldBlock,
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
  cameraRig.options.distance = camDistance;
  resetCameraBehind();
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.done, false); ui.show(ui.gameover, false);
  ui.show(ui.waves, false); ui.show(ui.wavesover, false); ui.show(ui.bossrush, false); ui.show(ui.bossrushover, false);
  ui.setRule(def.hazards?.label
    ? `Corsa del giorno: raggiungi l’arena. Oggi: ${def.hazards.label}`
    : 'Corsa del giorno: raggiungi l’arena');
  ui.show(ui.hud, true); ui.show(hint, true);
  ui.setBoss(null);
  const fallbackLine = planned.fallback ? ' Pista di riserva: il generatore ha fatto i capricci.' : '';
  const hazardLine = def.hazards?.label ? ` Ostacoli di oggi: ${def.hazards.label}.` : '';
  ui.toast(`Corsa del ${dailyLabel(code)}. ${dailyIslandCount()} isole fino all’arena.${hazardLine}${fallbackLine}`, 4200);
  startMusic(def.music);
  hintTimer = setTimeout(() => ui.show(hint, false), 9000);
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
  input.reset(); stopMusic(); document.exitPointerLock?.();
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
  }, () => { ui.show(ui.done, false); launchDaily(); }, () => { ui.show(ui.done, false); toMenu(); });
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
  updatePowers(dt);
  if (g.state !== 'play') return;
  const events = player.update(dt, input, movementYaw());
  if (events.jumped) audio.sfx(events.jumped === 'double' ? 'double' : 'jump');
  if (events.landed) audio.sfx('land');
  // I nemici della corsa si abbattono con le armi di sempre: il basso davanti e
  // il TURBO dietro.
  if (events.charge) { audio.sfx('fart'); fx.fart(player.p, player.facing); fartAttack(g, player); }
  if (events.slapBlocked) { audio.sfx('clang'); ui.toast('Serve il basso: nella corsa arriva insieme agli stivali.', 2400); }
  if (events.slap) weaponStrike();
  if (events.fell) player.respawn();
  if (g.throwCd > 0) g.throwCd -= dt;
  // Nemici e trampolini: i nemici della corsa sono mostri normali, quindi
  // seguono, toccano e si abbattono come nelle tappe della storia.
  for (const key of ['enemies', 'springs']) {
    g[key].forEach((entity) => entity.update?.(dt, g));
    g[key] = g[key].filter((entity) => { if (entity.dead) entity.dispose?.(g); return !entity.dead; });
  }
  chargeCollisions();
  fx.update(dt);
  if (g.state !== 'play') return;
  if (player.hp <= 0) { finishDaily(false, 'Hai finito le sette vite. La pista resta la stessa.'); return; }
  if (dailyGoalReached(player)) { finishDaily(true); return; }
  ui.setHud({
    hp: player.hp, hpMax: player.hpMax, health: player.health, healthMax: player.healthMax,
    robot: player.robot, stall: player.chargeStall, stallMax: player.stallMax,
    slices: 0, slicesInfinite: false, friendsHidden: true,
    powerups: powerupHud(progress, g.activePowers), friends: 0, friendsTotal: 0,
    level: `Corsa ${dailyTime(g.time)}`, gemGoal: 0, goalCount: 0,
    wind: events.wind, windEnabled: Boolean(player.rules?.wind),
  });
  ui.setBoss(null);
}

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

function openBossRushPanel() { openPanel('bossrush'); }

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
  clearTimeout(hintTimer); audioBridge.menuMusic(false); primeAudio(); input.reset(); clearLevel();
  // Il ring del torneo, non l'arena a cunicoli delle ondate: qui si combatte a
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
  scene.background = skyTexture(def.sky[0], def.sky[1]);
  scene.fog = new THREE.Fog(def.fog, def.atmosphere.fogNear, def.atmosphere.fogFar);
  g.levelHemi = def.atmosphere.hemi;
  hemi.color.setHex(g.levelHemi); hemi.intensity = 0.9; sun.intensity = 1.2; playerLight.intensity = 0;
  g.world = new World(scene, def, { lowPower: touchDevice });
  g.player = new Player(g.world, {
    rules: def.rules, hpMax: GRISBINO_LIVES, onHurt: playerHurt, onShield: shieldBlock,
    boots: progress.boots, bass: progress.kit.bass,
  });
  g.player.weapon = BASS_WEAPON;
  applyCheatMods(g.player, cheats);
  announceWeapon(BASS_WEAPON);
  scene.add(g.player.mesh);
  g.player.reset(g.world.start);
  cameraRig.options.distance = camDistance;
  resetCameraBehind();
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.done, false); ui.show(ui.gameover, false);
  ui.show(ui.wavesover, false); ui.show(ui.waves, false);
  ui.show(ui.bossrush, false); ui.show(ui.bossrushover, false);
  ui.setRule('Sette boss, cuori che non tornano');
  ui.show(ui.hud, true); ui.show(hint, true);
  ui.setBoss(null);
  ui.toast(BOSS_RUSH_TITLE, 3200);
  ui.dialog(BOSS_RUSH_TITLE, mutatorSummary(g.rushRun.mutators), 5200);
  startMusic(def.music);
  hintTimer = setTimeout(() => ui.show(hint, false), 9000);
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
  input.reset(); stopMusic(); document.exitPointerLock?.();
  ui.clearDamage();
  ui.show(ui.hud, false); ui.show(hint, false);
  ui.setBoss(null);
  const record = saveBossRushRecord(run);
  ui.renderBossRushOver({
    won: bossRushWon(run),
    reason: run?.reason || reason,
    reached: bossRushStatus(run).number,
    cleared: run?.cleared || 0,
    score: run?.score || 0,
    best: record.best,
    mutators: run?.mutators || [],
  }, () => { ui.show(ui.bossrushover, false); toMenu(); });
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
  updatePowers(dt);
  if (g.state !== 'play') return;
  const events = player.update(dt, input, movementYaw());
  if (events.jumped) audio.sfx(events.jumped === 'double' ? 'double' : 'jump');
  if (events.landed) audio.sfx('land');
  if (events.charge) { audio.sfx('fart'); fx.fart(player.p, player.facing); fartAttack(g, player); }
  if (events.slapBlocked) { audio.sfx('clang'); ui.toast('Serve il basso: nella gabbia arriva con i quattro stivali.', 2400); }
  if (events.slap) weaponStrike();
  if (g.throwCd > 0) g.throwCd -= dt;
  if (input.hit('KeyQ')) throwShot();
  chargeCollisions();
  if (events.fell) player.respawn();
  for (const key of ['gems', 'enemies']) {
    g[key].forEach((entity) => { if (!(cheats.freeze && key === 'enemies')) entity.update?.(dt, g); });
    g[key] = g[key].filter((entity) => { if (entity.dead) entity.dispose?.(g); return !entity.dead; });
  }
  settleCrowd();
  fx.update(dt);
  if (g.state !== 'play') return;
  updateBossRush(dt);
  if (g.state !== 'play') return;
  announceLifeLost(player);
  if (player.hp <= 0) { finishBossRush('ko'); return; }
  if (g.state !== 'play') return;
  const status = bossRushStatus(g.rushRun);
  ui.setHud({
    hp: player.hp, hpMax: player.hpMax, health: player.health, healthMax: player.healthMax,
    robot: player.robot, stall: player.chargeStall, stallMax: player.stallMax,
    slices: 0, slicesInfinite: false,
    powerups: powerupHud(progress, g.activePowers), friends: 0, friendsTotal: 1,
    level: `Boss ${status.number}/${status.total}`, gemGoal: 0, goalCount: 0,
  });
}

function step(dt) {
  ui.updateDamage(dt);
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
  if (events.slap) weaponStrike();
  if (g.noShotT > 0) g.noShotT -= dt;
  sliceStreakTick(g.streak, dt);
  if (g.throwCd > 0) g.throwCd -= dt;
  if (input.hit('KeyQ')) throwShot();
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
    g[key] = g[key].filter((entity) => { if (entity.dead) entity.dispose?.(g); return !entity.dead; });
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
    slices: g.slices, slicesInfinite: powers.infiniteAmmo || cheats.infiniteAmmo,
    ammo: g.ammoOf(player.avatar || 'Grisbino'), ammoMax: AMMO_MAX,
    ammoInfinite: powers.infiniteAmmo || cheats.infiniteAmmo,
    ammoLabel: ammoLabel(shotFor(player.avatar || 'Grisbino'), g.ammoOf(player.avatar || 'Grisbino')),
    ammoShot: shotFor(player.avatar || 'Grisbino').name,
    powerups: powerupHud(progress, g.activePowers), friends: g.freedNow, friendsTotal: def.friends.length,
    level: def.name, gemGoal: g.gemGoal, goalCount: g.goalCount, timeLeft: rules.timeLimit ? Math.max(0, rules.timeLimit - g.time) : undefined,
    wind: events.wind, windEnabled: Boolean(rules.wind),
    streak: { count: g.streak.count, live: sliceStreakLive(g.streak) },
  });
}

function resize() {
  const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
  retro.setSize(width, height); camera.aspect = width / height;
  camera.fov = camera.aspect < 0.8 ? 74 : camera.aspect < 1.2 ? 66 : 60;
  camDistance = camera.aspect < 0.8 ? 8.2 : camera.aspect < 1.2 ? 7.2 : 6.2;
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
  if (event.code === 'Escape' && !event.repeat && ['codex', 'collection', 'saves', 'library', 'commands', 'ost'].includes(g.state)) { closePanel(); return; }
  if (g.state === 'cinema' && !event.repeat && ['Space', 'Enter', 'Escape'].includes(event.code)) {
    event.preventDefault();
    if (event.code === 'Escape') finishCinema(); else advanceCinema();
    return;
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
  const field = document.getElementById('cheat-input');
  const line = field?.value || '';
  if (field) field.value = '';
  submitCheat(line);
});
document.getElementById('cheat-input')?.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  event.preventDefault();
  const field = event.currentTarget;
  if (field) field.value = ui.consoleHistoryEntry(event.key === 'ArrowUp' ? -1 : 1);
});

let last = performance.now();
let psyche = 0, psycheTime = 0, dreamClock = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
  // Schermata di caricamento aperta: disegna lei, il mondo resta fermo e non
  // consuma fotogrammi. Uscendo, `last` è già aggiornato: nessun salto di tempo.
  if (loading.isOpen()) return;
  input.pollGamepads(dt);
  handleSystemInput();
  tickShimmer(dt);
  // «Lento» rallenta il mondo, non l'interfaccia: il tempo passa solo per il gioco.
  const tick = dt * cheatTimeScale(cheats);
  if (g.state === 'play') { (g.mode === 'waves' ? stepWaves : g.mode === 'bossrush' ? stepBossRush : g.mode === 'daily' ? stepDaily : step)(tick); updateCamera(tick); }
  else if (g.state === 'cinema') updateCinema(dt);
  else if (g.state === 'minigame') minigames.update(dt, input);
  // «Disco» colora le luci esistenti: nessuna geometry in più, solo luce a caso.
  if (cheats.disco && g.world) {
    discoPhase += dt * 0.9; discoWas = true;
    hemi.color.setHSL(discoPhase % 1, 0.9, 0.62);
    sun.color.setHSL((discoPhase + 0.5) % 1, 0.92, 0.6);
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
    // Dall'alto i nomi sopra la testa diventano un muro di cartellini: resta la
    // barra vita, che serve a capire chi è a terra, e sparisce il testo.
    plates.update(camera, g.state === 'play', { hideNames: cameraMode.id === 'alto' });
    retro.render(scene, camera, { psychedelic: psyche, time: psycheTime });
  } else retro.clear();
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
  // Sfondi dei pannelli: disegno dove la scena 3D non c'è (raccolta, crediti,
  // console), scena viva dove c'è (pausa, salvataggi). Il fondale disegna solo
  // quando il passo di tempo cambia, quindi da fermo non costa niente.
  // Palco dei menu: scena 3D o shader a seconda del pannello. Il dataset lo
  // scrive qui, una volta per cambio, e il CSS sceglie la tela da mostrare.
  // Quando WebGL non c'è il valore è "none": i pannelli usano il fondo CSS.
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
