// Schermata: Telecamera. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import * as THREE from 'three';
import { ThirdPersonCamera } from '../camera.js';
import { StickyAim } from '../camera-sticky.js';
import { loadCameraMode, loadCameraSticky, saveCameraMode, saveCameraSticky } from '../camera-prefs.js';
import { CAMERA_MODES, dampYaw, normalizeCameraMode, orbitYaw, topHeightFor, topPose, topViewYaw } from '../camera-top.js';
import { reticlePoint, reticleScreen, reticleVisible } from '../reticle.js';

export function createCameraScreen(api) {
  const { camera, g, input, playerLight, progress, sun, ui } = api;
const cameraRig = new ThirdPersonCamera(camera);
// Un vettore solo per il mirino: riusarlo evita un'allocazione per fotogramma.
const reticleVector = new THREE.Vector3();
const cameraHeight = cameraRig.options.height;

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
  if (!cameraSticky.on && cameraMode.id !== 'alto') return api.camYaw;
  return stickyAim.yawFor(api.camYaw, input.movement());
}

/** Camera dietro al personaggio: al via, al respawn, a fine regia e al cambio modo. */
function resetCameraBehind(position = g.player?.p, facing = g.player?.facing ?? 0) {
  topYaw = Number(facing) || 0;
  topOrbit = 0;
  if (!position) { api.camYaw = 0; topYaw = 0; stickyAim.reset(api.camYaw); return api.camYaw; }
  cameraRig.reset(position, facing, cameraSticky.on);
  api.camYaw = cameraRig.baseYaw;
  stickyAim.reset(api.camYaw);
  return api.camYaw;
}

/**
 * Riga della pausa per la vista dall'alto: spuntata quando è accesa, nascosta
 * nella pausa dei minigiochi, dove la camera è un'altra. Se il pannello non ha
 * la riga (una versione vecchia dell'HTML) non succede nulla: la modalità si
 * cambia lo stesso con il tasto.
 */
function syncCameraModeRow(visible = true) {
  // Due caselle per la stessa preferenza: la pausa e le impostazioni. Quella
  // che manca (HTML vecchio) si salta senza rompere niente.
  const on = cameraMode.id === 'alto';
  for (const [boxId, rowId] of [['btn-pause-camera-top', 'pause-topdown-row'], ['set-camera-top', 'set-topdown-row']]) {
    const box = document.getElementById(boxId);
    if (!box) continue;
    box.checked = on;
    box.setAttribute('aria-checked', on ? 'true' : 'false');
    const row = document.getElementById(rowId) || box;
    row.classList.toggle('active', on);
    row.classList.toggle('hidden', visible === false);
  }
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
    api.camYaw = topYaw;
    stickyAim.reset(api.camYaw);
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
  stickyAim.reset(api.camYaw);
  ui.toast(cameraSticky.on
    ? 'Camera agganciata: le direzioni girano il personaggio e la visuale gli resta dietro. È la modalità per frecce e croce del controller.'
    : 'Camera libera: si inclina con il mouse o con lo stick destro.', 3200);
  return cameraSticky.on;
}

/* Pausa e salvataggi non fermano il mondo: la camera ci gira attorno piano,
   così il pannello sta sopra una scena che continua a vivere invece di un
   fotogramma congelato. Appena si riprende, updateCamera rimette tutto a posto. */
function driftPanelCamera(dt) {
  const player = g.player;
  if (!player || !g.world) return null;
  const dx = camera.position.x - player.p.x;
  const dz = camera.position.z - player.p.z;
  if (api.panelYaw === null) api.panelYaw = Math.atan2(dx, dz) || 0;
  api.panelYaw += dt * 0.16;
  // La distanza resta quella dell'inquadratura di gioco, dentro limiti sensati.
  const distance = Math.max(6, Math.min(11, Math.hypot(dx, dz) || 7.5));
  // Dietro il pannello la scena si guarda di fianco anche se si arriva
  // dall'alto: con l'alto della camera messo di traverso la vista resterebbe
  // coricata, e il pannello sembrerebbe appoggiato su un mondo inclinato.
  camera.up.set(0, 1, 0);
  camera.position.set(
    player.p.x + Math.sin(api.panelYaw) * distance,
    player.p.y + 3.1,
    player.p.z + Math.cos(api.panelYaw) * distance,
  );
  camera.lookAt?.(player.p.x, player.p.y + 1.1, player.p.z);
  return api.panelYaw;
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
    api.camYaw = viewYaw;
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
  cameraRig.options.distance = api.camDistance * (cheatScale > 1.2 ? 1.55 : cheatScale < 0.8 ? 0.95 : 1);
  cameraRig.options.height = cameraHeight * (cheatScale > 1.2 ? 1.7 : 1);
  const swipe = {
    yaw: input.yaw + ((input.down('ArrowLeft') ? 1 : 0) - (input.down('ArrowRight') ? 1 : 0)) * dt * 1.8,
    pitch: input.pitch + ((input.down('ArrowUp') ? -1 : 0) + (input.down('ArrowDown') ? 1 : 0)) * dt * 1.2,
  };
  const view = cameraRig.update(player.p, player.facing, input.movement(), dt, swipe, player.charging > 0, input.freeMouseLook, cameraSticky.on);
  api.camYaw = view.yaw;
  if (ui.shakeT > 0) {
    ui.shakeT -= dt;
    camera.position.x += (Math.random() - 0.5) * ui.shakeT;
    camera.position.y += (Math.random() - 0.5) * ui.shakeT;
    camera.lookAt(cameraRig.target);
  }
  sun.position.set(player.p.x + 22, player.p.y + 40, player.p.z + 14); sun.target.position.copy(player.p);
  playerLight.position.copy(player.p).add(new THREE.Vector3(0, 3, 0));
}

/**
 * Il mirino del colpo a distanza, in pixel dello schermo.
 *
 * Si chiama dopo il disegno, non prima: è il render a lasciare aggiornata la
 * matrice della camera, e proiettare con quella del fotogramma prima farebbe
 * tremare la croce appena la telecamera si muove.
 */
function updateReticle() {
  // In duello il mirino è quello del combattente di turno, e la schermata del
  // duello dice anche con quale camera è stato disegnato: in PvE è una sola a
  // tutto schermo, quindi i pixel valgono come in partita; in PvP torna null,
  // perché il mirino è un nodo solo e i riquadri sono due.
  const duel = g.state === 'duel-fight' ? (api.reticleFor?.() || null) : null;
  let point = null;
  if (duel) point = duel.point;
  else if (reticleVisible({
    playing: g.state === 'play',
    // La fondina arriva alla fine della zona 0: prima il mirino non avrebbe
    // niente da indicare.
    hasShot: progress.kit?.slices === true,
  })) point = reticlePoint(g.player);
  if (!point) { ui.setReticle(null, null, false); return; }
  reticleVector.set(point.x, point.y, point.z).project(duel ? duel.camera : camera);
  const spot = reticleScreen(reticleVector, innerWidth, innerHeight);
  if (!spot) { ui.setReticle(null, null, false); return; }
  ui.setReticle(spot.x, spot.y, true);
}

  return { cameraHeight, cameraMode, cameraRig, cameraSticky, driftPanelCamera, movementYaw, resetCameraBehind, stickyAim, syncCameraModeRow, toggleCameraMode, toggleCameraSticky, updateCamera, updateReticle };
}
