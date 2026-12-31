// Schermata: Livelli. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import * as THREE from 'three';
import { World } from '../world.js';
import { Player } from '../player.js';
import { audioBridge } from '../audio-bridge.js';
import { ARCHIVE_START, INTRO_BLOCK, INTRO_LEVEL_COUNT, LEVELS, LEVEL_BLOCKS, findFriend } from '../levels.js';
import { BootPickup, populate } from '../entities.js';
import { addSlices, sliceStreakReset } from '../slices.js';
import { emptyActive } from '../powerups.js';
import { buildFriendAvatar } from '../models.js';
import { BASS_WEAPON, weaponFor } from '../weapons.js';
import { entryUsedAvatars, nextLevelLives, reserveCount, zoneEntry, zoneFriendNames, zoneHero } from '../avatar.js';
import { PLAYER_RADIUS, bodyRadius, crowdMove } from '../colliders.js';
import { levelLock } from '../progression.js';
import { mulberry32 } from '../util.js';
import { touchDevice } from '../device.js';
import { applyRemaster } from '../remaster.js';
import { setNoirStyle } from '../noir.js';
import { applyDreamMood, bootSlotFor, bootsShownFor } from '../intro.js';
import { dailyCode } from '../daily.js';
import { LoadingScreen } from '../loading-screen.js';
import { pickLoadingTip } from '../loading-tips.js';
import { showcaseFor } from '../loading-showcase.js';
import { applyCheatMods } from '../cheats.js';
import { teamSquad } from '../team.js';
import { WAVES_SQUAD_MAX } from '../waves.js';
import { loadDifficulty } from '../settings.js';

export function createLevelScreen(api) {
  const { canvas, cheats, g, hemi, hint, input, persist, playerLight, progress, scene, sun, ui, fx, minigames } = api;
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
  // La difficoltà dell'AI si legge qui, all'inizio di ogni partita: una tappa,
  // un'ondata, la gabbia, la corsa. Cambiarla nel pannello non riscrive le
  // regole sotto ai piedi di chi sta già combattendo.
  g.difficulty = loadDifficulty();
  ui.clearDamage();
  // La lezione di una tappa non vive in quella dopo: contatore e avviso spariti
  // finché non si entra in una lezione nuova.
  ui.hideTutorial(); ui.setTutorialGoal(null);
  g.tutorial = null; g.tutorialQueue = []; g.tutorialGuards = []; g.tutorialPrompt = null;
  g.trainingPowers = false;
  for (const key of ['gems', 'crates', 'enemies', 'friends', 'checkpoints', 'springs', 'doors', 'thrown', 'relics', 'shots']) {
    g[key].forEach((entity) => entity.dispose?.(g)); g[key] = [];
  }
  // Le ondate hanno anche alleati CPU: vanno tolti dalla scena come il resto.
  for (const ally of g.allies || []) ally.dispose?.(g);
  g.allies = []; g.waveRun = null; g.rushRun = null; g.mode = 'campaign';
  g.dailyCode = ''; g.dailyDef = null; g.dailyPlan = null; g.dailyWin = false; g.dailyHazards = null;
  g.noGemDrops = false;
  g.bosses = []; g.boss = null;
  api.plates.clear();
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
  return withLoading({ id: `daily-${dailyCode(new Date())}` }, () => api.startDaily());
}

function startLevel(index, options = {}) {
  if (!Number.isInteger(index) || index < 0 || index >= LEVELS.length) { api.toMenu(); return; }
  const lock = levelLock(index, progress);
  // Il codice «vai» entra anche nelle tappe chiuse: è il suo mestiere.
  if (lock.locked && options.force !== true) { ui.toast(lock.reason, 3500); api.toMenu(); return; }
  if (minigames.active) minigames.stop();
  clearTimeout(api.hintTimer); audioBridge.menuMusic(false); api.primeAudio(); input.reset(); clearLevel();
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
  // Elenco provvisorio: i caduti. L'avatar che scende in campo si aggiunge più
  // sotto, quando si sa chi è (può essere l'amico portato dalla tappa prima).
  g.usedAvatars = [...g.fallenAvatars];
  // Ogni zona ricomincia senza squadra e con le sette vite del gatto: al primo
  // livello non c'è nessuno in panchina, e i liberati entrano man mano che si
  // aprono le gabbie.
  if (zone.reset) { g.zoneFreed = []; g.zoneAvatar = null; g.zoneLives = null; }
  // La squadra scelta dal pannello (solo a partita finita, vedi playLevel in
  // src/main/panels.js) viaggia con la tappa e con quella dopo: i quattro
  // amici sono le riserve della partita anche se non appartengono alla zona, e
  // la scelta si eredita finché qualcuno non ne fa un'altra. Senza scelta e
  // senza eredità il campo torna pulito, come sempre: la home e il «nuovo giro»
  // passano da qui e non devono trascinarsi la squadra di una rigiocata.
  if (Array.isArray(options.team)) {
    g.teamPick = [...new Set(teamSquad(options.team))].slice(0, WAVES_SQUAD_MAX);
  } else if (options.keepTeam !== true) {
    g.teamPick = [];
  }
  // I liberati della zona restano quelli delle gabbie: la squadra scelta non
  // entra in `zoneFreed`, altrimenti toglierla dal pannello non la toglierebbe
  // dalle riserve. Chi legge le riserve somma i due elenchi (availableFriends
  // in src/main/gameover.js).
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
  g.worldFog = new THREE.Fog(def.fog, darkness ? 10 : (mood.fogNear ?? 36), darkness ? 52 : (mood.fogFar ?? 130)); scene.fog = g.worldFog;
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
    rules, hpMax: grisbinoLives, onHurt: api.playerHurt, onShield: api.shieldBlock,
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
  // Chi scende in campo è già speso: senza questa riga l'amico portato dalla
  // tappa prima poteva sostituire se stesso alla propria morte, e il conto delle
  // riserve lo includeva mentre era in campo (src/avatar.js, entryUsedAvatars).
  g.usedAvatars = entryUsedAvatars(g.fallenAvatars, g.player?.avatar);
  applyCheatMods(g.player, cheats);
  // L'etichetta del tasto attacco segue l'arma in mano: in zona 7 è l'armonica
  // di Stefano, non il basso di Grisbino.
  api.announceWeapon(g.player.weapon || BASS_WEAPON);
  // Il primo tratto del percorso è la direzione iniziale, non un asse fisso.
  const firstPath = g.world.path?.[1];
  if (firstPath) {
    g.player.facing = Math.atan2(firstPath.x - g.player.p.x, firstPath.z - g.player.p.z);
    g.player.mesh.rotation.y = g.player.facing;
  }
  scene.add(g.player.mesh);
  populate(g, def, mulberry32(def.seed + 7));
  spawnBoot(def, rules);
  api.trackNameplates();
  // La tappa nuova nasce coi materiali PS1: se il remaster è acceso, la
  // lisciatura delle facce va rifatta su questa scena (i materiali di ieri sono
  // stati buttati con il mondo di ieri).
  if (cheats.remaster === true) applyRemaster({ retro: api.retro, scene, cheats, on: true });
  g.gemTotal = g.gems.reduce((sum, gem) => sum + gem.value, 0);
  g.gemGoal = Math.min(Math.max(0, Math.floor(rules.gemGoal || 0)), g.gemTotal);
  g.bossDone = g.bosses.length === 0;
  const bank = Math.max(0, Math.floor(Number(progress.bonus.pizzaBank) || 0));
  if (bank > 0) { g.slices = addSlices(0, bank); progress.bonus.pizzaBank = 0; persist(); }
  api.cameraRig.options.distance = api.camDistance;
  api.resetCameraBehind();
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
    const reserves = reserveCount(api.availableFriends(), g.usedAvatars, api.cagedFriends());
    const roster = zoneFriendNames(LEVELS, def);
    if (zone.reset && roster.length && reserves > 0) {
      ui.toast(`Zona nuova: ${reserves === 1 ? 'un amico disponibile' : `${reserves} amici disponibili`} come riserva. Chi va ko resta fuori per tutta la zona.`, 5200);
    } else if (zone.reset && roster.length) {
      ui.toast('Zona nuova: si parte senza amici in panchina. Quelli liberati qui restano in squadra fino alla fine della zona.', 5200);
    }
    api.startMusic(def.music); g.state = 'play'; g.tryOpenPortal(false);
    // Zona 0: la prima prova si apre subito, con il gioco fermo. Fuori dalla
    // zona 0 questa chiamata spegne soltanto gli avvisi rimasti.
    api.startTutorial(def);
    api.hintTimer = setTimeout(() => ui.show(hint, false), 9000);
  };
  // Apertura: racconto, battute e cartello VS sono un'unica regia, con la
  // camera dentro la scena vera e i personaggi che si muovono.
  api.startCinema(def, beginPlay);
}
function failLevel(reason) {
  if (g.state !== 'play') return;
  g.state = 'failed'; input.reset(); api.stopMusic(); document.exitPointerLock?.();
  // La lezione non sopravvive alla sconfitta: al riavvio riparte da capo, e
  // l'avviso aperto non deve restare sopra la schermata di game over.
  ui.hideTutorial(); ui.setTutorialGoal(null);
  ui.clearDamage();
  ui.show(hint, false); ui.setBoss(null);
  ui.renderFailure(reason, () => { ui.show(ui.done, false); launchLevel(g.levelIndex, { keepTeam: true }); }, () => { ui.show(ui.done, false); api.toMenu(); });
  ui.show(ui.done, true);
}

  return { clearLevel, failLevel, launchDaily, launchLevel, loading, recentTips, settleCrowd, skyTexture, spawnBoot, startLevel, tipForLevel, withLoading };
}
