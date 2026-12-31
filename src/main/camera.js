// Schermata: Telecamera. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import * as THREE from 'three';
import { ThirdPersonCamera, scaleFraming } from '../camera.js';
import { StickyAim } from '../camera-sticky.js';
import { loadCameraMode, loadCameraSticky, saveCameraMode, saveCameraSticky } from '../camera-prefs.js';
import { dampYaw, orbitYaw, topHeightFor, topPose, topViewYaw } from '../camera-top.js';
import {
  VIEW_IDS, isoPose, levelSpan, normalizeViewMode, orthoFrame, portalYawFor,
  sideDistanceFor, sidePose, viewCenteringAllowed, viewInputYaw, viewIsOrtho, viewSpec,
} from '../camera-views.js';
import { reticlePoint, reticleScreen, reticleVisible } from '../reticle.js';

export function createCameraScreen(api) {
  const { camera, g, input, playerLight, progress, sun, ui } = api;
const cameraRig = new ThirdPersonCamera(camera);
// Un vettore solo per il mirino: riusarlo evita un'allocazione per fotogramma.
const reticleVector = new THREE.Vector3();
// Idem per il tremolio dei colpi nelle viste tecniche: due assi dello schermo.
const shakeRight = new THREE.Vector3();
const shakeUp = new THREE.Vector3();
const cameraHeight = cameraRig.options.height;

/* ---------- la telecamera delle due viste tecniche ---------- */
// Ortografica e separata da quella di gioco: la prospettiva e l'ortografica non
// si raggiungono cambiando un parametro, sono due proiezioni diverse. Tenerle
// in vita entrambe evita di ricreare la camera a ogni cambio di vista, e il
// disegno sceglie quale delle due usare (`drawCamera`).
// Piano vicino e lontano: le piattaforme non stanno mai a meno di dieci unità
// dalla telecamera in laterale, e il lontano deve arrivare oltre i piani d'acqua
// da cinquecento unità che alcune tappe hanno, altrimenti si vede il taglio del
// piano là dove finisce il frustum. In ortografica la profondità è lineare,
// quindi allargare il lontano non costa precisione.
const orthoCamera = new THREE.OrthographicCamera(-11, 11, 11, -11, 0.5, 1500);
orthoCamera.position.set(0, 20, 20);
// Stati in cui una vista tecnica vale: quelli in cui si vede il livello. Il
// cinema resta fuori apposta, perché lì la telecamera la muove il copione, e i
// minigiochi hanno una scena loro.
const ORTHO_STATES = new Set([
  'play', 'paused', 'saves', 'complete', 'failed', 'gameover',
  'waves', 'wavesover', 'bossrush', 'bossrushover', 'dailyover',
]);

/**
 * Ingombro del livello, letto una volta per mondo: le piattaforme non si
 * spostano, e ricalcolarlo a ogni fotogramma sarebbe lavoro inutile su una
 * lista che cambia solo quando si cambia tappa.
 */
let spanWorld = null;
let spanCache = levelSpan([]);
function levelSpanCached() {
  if (spanWorld !== g.world) { spanWorld = g.world; spanCache = levelSpan(g.world?.platforms || []); }
  return spanCache;
}

/**
 * Le due viste ortografiche hanno un'altezza visibile fissa: la finestra dice
 * solo quante unità di mondo ci stanno in orizzontale. L'ingrandimento del
 * personaggio (i codici gigante e piccolo) scala anche questa, altrimenti con
 * «gigante» la testa uscirebbe dal campo come nella vista dall'alto.
 */
function applyOrthoFrame(scale = 1) {
  const frame = orthoFrame(cameraMode.id, camera.aspect, scale);
  if (orthoCamera.left === -frame.halfWidth && orthoCamera.top === frame.halfHeight) return frame;
  orthoCamera.left = -frame.halfWidth; orthoCamera.right = frame.halfWidth;
  orthoCamera.top = frame.halfHeight; orthoCamera.bottom = -frame.halfHeight;
  orthoCamera.updateProjectionMatrix();
  return frame;
}

/**
 * La nebbia del livello è tarata per una telecamera a pochi metri di distanza:
 * nelle viste tecniche la camera sta decine di unità indietro e il livello
 * sarebbe tutto grigio. Invece di riscrivere le distanze a ogni tappa, la
 * nebbia del livello vive in `g.worldFog` (la scrivono `main/level.js`,
 * `main/waves.js`, `main/daily.js`, `main/bossrush.js` e `main/duel.js`) e qui
 * si decide se il disegno la vede o no.
 *
 * Prima la nebbia si «parcheggiava» in una variabile e si rimetteva al ritorno:
 * due difetti, entrambi chiusi da questo schema. Se il livello cambiava nebbia
 * mentre era in parcheggio, quella vecchia tornava al ritorno; e `scene.fog`
 * restava l'unica verità, quindi il cinema, che la nebbia la anima, la trovava
 * a null senza sapere perché. Adesso la nebbia è sempre quella giusta per il
 * livello, e la vista decide solo se mostrarla.
 */
function syncFog(ortho) {
  if (!g.scene) return null;
  const wanted = ortho ? null : (g.worldFog || null);
  if (g.scene.fog !== wanted) g.scene.fog = wanted;
  return wanted;
}

/**
 * Il portale (e le porte dei minigiochi) si girano verso la telecamera nelle due
 * viste tecniche: un anello guardato di fianco è una barretta, e l'uscita del
 * livello deve leggersi da lontano. Nelle viste 3D restano come sono modellati,
 * perché lì il giocatore arriva dal lato giusto.
 */
function orientPortals(cam) {
  const targets = [g.portal, ...(g.doors || [])];
  for (const entity of targets) {
    const mesh = entity?.mesh;
    if (!mesh?.position || !mesh.rotation) continue;
    const yaw = portalYawFor(cameraMode.id, mesh.position, cam.position);
    mesh.rotation.y = yaw === null ? 0 : yaw;
  }
}

/* ---------- la posa delle viste tecniche, in un posto solo ---------- */
// Fase dello scorrimento lento che tiene viva la scena dietro il pannello: la
// avanza driftPanelCamera, così la pausa non è un fotogramma congelato
// nemmeno nelle viste tecniche.
let panelPhase = 0;
// Il promemoria «qui la telecamera non gira» si dà una volta per partita.
let rotateHinted = false;

/**
 * Il segnaposto sopra la testa, disegnato sopra ogni cosa, per le viste
 * tecniche. Serve perché in proiezione ortografica l'occlusione non dipende
 * dalla distanza: la telecamera è un cilindro di raggi paralleli, quindi l'unica
 * leva contro un prop alto fra camera e personaggio è l'inclinazione, e
 * abbassarla (per non far sembrare un salto la profondità) peggiora il problema.
 * Il segnaposto chiude il cerchio: si sa sempre dove si è, anche dietro una casa.
 */
let locator = null;
function locatorFor() {
  if (!g.scene) return null;
  // Se la scena è cambiata il segnaposto si riaggancia: la variabile è una per
  // tutta la partita, il padre no.
  if (locator) {
    if (locator.parent !== g.scene) g.scene.add(locator);
    return locator;
  }
  const mesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.34, 4),
    new THREE.MeshBasicMaterial({ color: 0xf8d800, depthTest: false, depthWrite: false }),
  );
  mesh.rotation.x = Math.PI; // la punta guarda i piedi
  mesh.renderOrder = 12;
  mesh.frustumCulled = false;
  mesh.visible = false;
  g.scene.add(mesh);
  locator = mesh;
  return locator;
}

/**
 * Posa dell'ortografica, una volta sola per tutte le schermate che la mostrano.
 *
 * `drift` è lo scarto lento lungo Z che tiene viva la scena dietro il pannello.
 * La chiamano updateCamera durante il gioco e drawCamera in ogni altro stato che
 * disegna il livello: prima la posa esisteva solo nel ramo di gioco, quindi in
 * pausa e nei salvataggi il disegno restava fermo sull'ultimo fotogramma (o
 * sulla posa di costruzione, la prima volta che si sceglieva una vista tecnica)
 * e cambiare visuale dalla tendina non si vedeva fino alla ripresa. Lo stesso
 * valeva per il ridimensionamento della finestra, che ricalcola l'aspetto della
 * cornice solo qui.
 */
function poseOrthoCamera(drift = 0) {
  const player = g.player; if (!player) return null;
  const span = levelSpanCached();
  const z = player.p.z + drift;
  const pose = cameraMode.id === 'due-d'
    ? sidePose(
      { x: player.p.x, y: player.p.y, z, anchorX: span.centerX },
      { distance: sideDistanceFor(span.halfSpanX) },
    )
    : isoPose({ x: player.p.x, y: player.p.y, z });
  orthoCamera.position.set(pose.position.x, pose.position.y, pose.position.z);
  orthoCamera.up.set(pose.up.x, pose.up.y, pose.up.z);
  orthoCamera.lookAt(pose.target.x, pose.target.y, pose.target.z);
  applyOrthoFrame(scaleFraming(player.cheatScale).top);
  // Il portale si gira verso questa telecamera: da qui l'anello si vedrebbe di
  // taglio.
  orientPortals(orthoCamera);
  const yaw = viewInputYaw(cameraMode.id);
  if (Number.isFinite(yaw)) api.camYaw = yaw;
  const marker = locatorFor();
  if (marker) {
    marker.position.set(player.p.x, player.p.y + 2.05, player.p.z);
    marker.visible = true;
  }
  return pose;
}

/** La camera con cui si disegna: quella di gioco o l'ortografica della vista. */
function drawCamera() {
  const ortho = viewIsOrtho(cameraMode.id) && ORTHO_STATES.has(g.state);
  // Fuori dal gioco la posa non la scrive nessun altro: qui si posa a ogni
  // fotogramma, così il cambio di vista dalla pausa e il ridimensionamento si
  // vedono subito invece di aspettare la ripresa.
  if (ortho && g.state !== 'play') poseOrthoCamera(Math.sin(panelPhase) * 1.6);
  syncFog(ortho);
  if (locator) locator.visible = ortho;
  return ortho ? orthoCamera : camera;
}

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
// Quattro inquadrature sullo stesso gioco, non quattro giochi: «spalla» è quella
// storica, «alto» guarda il personaggio dal cielo con l'avanti verso l'alto
// dello schermo come in GTA 2, «due-d» guarda il livello di fianco e la
// «iso» lo guarda di tre quarti. Le ultime due sono ortografiche. La scelta vale
// per tutti i livelli e si salva accanto alla centratura, in
// src/camera-prefs.js; la matematica delle due nuove sta in
// src/camera-views.js.
const cameraMode = {
  id: normalizeViewMode(loadCameraMode()),
  get ortho() { return viewIsOrtho(this.id); },
  get spec() { return viewSpec(this.id); },
};

/**
 * La centratura automatica vale solo nella vista da dietro: nelle altre non
 * c'è un «dietro» da inseguire. La preferenza salvata resta, quindi tornando
 * alla 3D da dietro si ritrova la scelta di prima invece di doverla rifare.
 */
function stickyOn() {
  return cameraSticky.on === true && viewCenteringAllowed(cameraMode.id);
}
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
  if (!stickyOn() && cameraMode.id !== 'alto') return api.camYaw;
  return stickyAim.yawFor(api.camYaw, input.movement());
}

/** Camera dietro al personaggio: al via, al respawn, a fine regia e al cambio modo. */
function resetCameraBehind(position = g.player?.p, facing = g.player?.facing ?? 0) {
  topYaw = Number(facing) || 0;
  topOrbit = 0;
  if (!position) { api.camYaw = 0; topYaw = 0; stickyAim.reset(api.camYaw); return api.camYaw; }
  cameraRig.reset(position, facing, stickyOn());
  api.camYaw = cameraRig.baseYaw;
  stickyAim.reset(api.camYaw);
  return api.camYaw;
}

/**
 * Le due tendine della visuale (pausa e impostazioni) e la riga della
 * centratura: spuntata quando è accesa, spenta e bloccata quando la vista non
 * la prevede, nascosta nella pausa dei minigiochi, dove la camera è un'altra.
 * Se l'HTML è di una versione vecchia e i nodi mancano, non succede nulla: la
 * vista si cambia lo stesso col tasto V.
 */
function syncCameraModeRow(visible = true) {
  const spec = cameraMode.spec;
  ui.setCameraView?.(cameraMode.id, { note: spec.note });
  ui.setCameraSticky?.(stickyOn(), visible, !viewCenteringAllowed(cameraMode.id));
  for (const [boxId, rowId] of [['btn-pause-camera-view', 'pause-view-row'], ['set-camera-view', 'set-view-row']]) {
    const box = document.getElementById(boxId);
    if (!box) continue;
    const row = document.getElementById(rowId) || box;
    row.classList.toggle('hidden', visible === false);
  }
  return cameraMode.id;
}

/**
 * Il cambio di vista è immediato: la posizione non viene interpolata, perché una
 * telecamera che si ferma a metà fra due proiezioni diverse guarderebbe il
 * personaggio di sbieco senza mostrare né una cosa né l'altra.
 */
function setCameraMode(id) {
  const next = normalizeViewMode(id);
  if (next === cameraMode.id) { syncCameraModeRow(); return cameraMode.id; }
  cameraMode.id = next;
  saveCameraMode(next);
  const spec = cameraMode.spec;
  if (next === 'alto') {
    topYaw = Number(g.player?.facing) || 0;
    topOrbit = 0;
    api.camYaw = topYaw;
    stickyAim.reset(api.camYaw);
  } else if (viewIsOrtho(next)) {
    // Nelle viste tecniche l'imbardata non insegue niente: è quella che legge i
    // comandi, e resta fissa finché si resta nella vista.
    api.camYaw = viewInputYaw(next);
    stickyAim.reset(api.camYaw);
  } else {
    resetCameraBehind();
  }
  // Il portale cambia padrone subito, non al primo fotogramma della nuova
  // vista: passando da una vista tecnica alla 3D deve rigirarsi all'istante.
  orientPortals(viewIsOrtho(next) ? orthoCamera : camera);
  syncCameraModeRow();
  const suffix = viewCenteringAllowed(next) ? '' : ' La centratura automatica resta salvata e torna con la vista da dietro le spalle.';
  ui.toast(`Visuale ${spec.short}: ${spec.note}${suffix}`, 3600);
  return cameraMode.id;
}

/** Il tasto V: gira fra le quattro viste nell'ordine dell'elenco. */
function toggleCameraMode() {
  const index = Math.max(0, VIEW_IDS.indexOf(cameraMode.id));
  return setCameraMode(VIEW_IDS[(index + 1) % VIEW_IDS.length]);
}

/**
 * Accende o spegne la centratura automatica. Il pulsante della pausa mostra lo
 * stato, e con il controller si raggiunge con la croce direzionale e si
 * conferma con A: è l'unico modo che ha chi gioca senza stick destro.
 *
 * Fuori dalla vista da dietro non c'è niente da centrare: la richiesta viene
 * rifiutata con una riga che spiega perché, invece di accendere una preferenza
 * che non avrebbe effetto.
 */
function toggleCameraSticky() {
  if (!viewCenteringAllowed(cameraMode.id)) {
    ui.toast('La centratura automatica si accende solo con la visuale 3D da dietro le spalle: qui la telecamera è fissa sulla vista.', 3200);
    ui.setCameraSticky(stickyOn(), true, true);
    return cameraSticky.on;
  }
  cameraSticky.on = !cameraSticky.on;
  saveCameraSticky(cameraSticky.on);
  ui.setCameraSticky(stickyOn(), true, false);
  // Accesa o spenta, si riparte dalla visuale che si sta guardando: nessuna
  // giravolta improvvisa al momento del cambio.
  stickyAim.reset(api.camYaw);
  ui.toast(cameraSticky.on
    ? 'Centratura automatica accesa: le direzioni girano il personaggio e la visuale gli resta dietro. È la modalità per frecce e croce del controller.'
    : 'Centratura automatica spenta: la visuale si inclina con il mouse o con lo stick destro.', 3200);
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
  // Stessa fase per le viste tecniche: lì la telecamera non gira intorno al
  // personaggio (l'ancora in X è quella che rende leggibile la profondità), ma
  // la scena scivola piano di lato, così il pannello non sta su un fotogramma
  // fermo.
  panelPhase += dt * 0.2;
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
  // del modello finirebbe fuori campo: il codice cambia il modello, non le
  // collisioni. I fattori seguono la taglia senza gradini (src/camera.js), così
  // attraversare 0,8 o 1,2 non fa scattare l'inquadratura.
  const framing = scaleFraming(player.cheatScale);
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
      height: topHeightFor(camera.fov) * framing.top,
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
  // Viste tecniche: ortografica, nessun rig, nessuno swipe, nessuna collisione.
  // La camera segue il personaggio in Z e in Y (le due direzioni dello schermo)
  // e resta ferma in X, che è la profondità: se inseguisse anche quella, il
  // movimento verso il fondo non si vedrebbe più.
  if (viewIsOrtho(cameraMode.id)) {
    const pose = poseOrthoCamera(0);
    // In queste viste il mouse e lo stick destro non girano niente: la
    // telecamera è fissa per costruzione, e l'imbardata coi comandi non si
    // tocca. Meglio dirlo una volta che lasciare il gesto senza risposta.
    if (!rotateHinted && (input.yaw !== 0 || input.pitch !== 0)) {
      rotateHinted = true;
      ui.toast('In questa visuale la telecamera non gira: il tasto V passa alle altre.', 3200);
    }
    // Il tremolio dei colpi si applica alla posa ortografica, che è quella che
    // si vede: senza, i colpi non si sentirebbero con la camera. Lo scarto va
    // preso sugli assi dello schermo (destra e alto della posa), non su X, Y o Z
    // del mondo: nella laterale la Z è la destra e la Y l'alto, ma
    // nell'isometrica le due direzioni sono diagonali, quindi un tremolio scritto
    // sugli assi del mondo arrivava di traverso.
    if (pose && ui.shakeT > 0) {
      ui.shakeT -= dt;
      const right = shakeRight.set(
        pose.forward.y * pose.up.z - pose.forward.z * pose.up.y,
        pose.forward.z * pose.up.x - pose.forward.x * pose.up.z,
        pose.forward.x * pose.up.y - pose.forward.y * pose.up.x,
      );
      const up = shakeUp.set(pose.up.x, pose.up.y, pose.up.z);
      orthoCamera.position
        .addScaledVector(right, (Math.random() - 0.5) * ui.shakeT)
        .addScaledVector(up, (Math.random() - 0.5) * ui.shakeT);
      orthoCamera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    }
    sun.position.set(player.p.x + 22, player.p.y + 40, player.p.z + 14); sun.target.position.copy(player.p);
    playerLight.position.copy(player.p).add(new THREE.Vector3(0, 3, 0));
    return;
  }
  // Tornando dietro le spalle (o dall'alto) l'alto della camera deve essere di
  // nuovo il cielo, altrimenti la vista resta coricata su un fianco.
  camera.up.set(0, 1, 0);
  // Le due viste tecniche hanno lasciato il portale girato verso di loro: qui
  // torna come è modellato, cioè rivolto verso chi arriva dalla partenza.
  orientPortals(camera);
  cameraRig.options.distance = api.camDistance * framing.distance;
  cameraRig.options.height = cameraHeight * framing.height;
  const swipe = {
    yaw: input.yaw + ((input.down('ArrowLeft') ? 1 : 0) - (input.down('ArrowRight') ? 1 : 0)) * dt * 1.8,
    pitch: input.pitch + ((input.down('ArrowUp') ? -1 : 0) + (input.down('ArrowDown') ? 1 : 0)) * dt * 1.2,
  };
  const view = cameraRig.update(player.p, player.facing, input.movement(), dt, swipe, player.charging > 0, input.freeMouseLook, stickyOn());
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
 *
 * Nel duello non c'è: i combattenti non sparano, colpiscono con l'arma che
 * hanno in mano entro il suo raggio (2,5-4,2 unità), e la croce stava dieci
 * unità davanti al personaggio, quindi indicava un colpo che non esiste. La
 * barra dei nomi dice già chi è chi nei due riquadri del PvP.
 */
function updateReticle() {
  // Nelle viste tecniche la croce va presa sul primo tratto della traiettoria,
  // non a dieci unità: lì la profondità si comprime e il punto a dieci unità
  // finiva un terzo di schermo sopra il personaggio, come se si mirasse al
  // cielo. Il tiro è orizzontale, quindi ogni punto della traiettoria dà la
  // stessa direzione; questo resta vicino al gatto e si legge per quello che è.
  const ortho = viewIsOrtho(cameraMode.id);
  const point = reticleVisible({
    playing: g.state === 'play',
    // La fondina arriva alla fine della zona 0: prima il mirino non avrebbe
    // niente da indicare.
    hasShot: progress.kit?.slices === true,
  }) ? reticlePoint(g.player, ortho ? { distance: 3.2 } : undefined) : null;
  if (!point) { ui.setReticle(null, null, false); return; }
  reticleVector.set(point.x, point.y, point.z).project(drawCamera());
  const spot = reticleScreen(reticleVector, innerWidth, innerHeight);
  if (!spot) { ui.setReticle(null, null, false); return; }
  ui.setReticle(spot.x, spot.y, true);
}

  // Una riga sola: il contratto di api si legge a colpo d'occhio, e test-main-split
  // lo controlla con un'espressione che vuole il blocco intero su una riga.
  return { cameraHeight, cameraMode, cameraRig, cameraSticky, drawCamera, driftPanelCamera, movementYaw, orthoCamera, resetCameraBehind, setCameraMode, stickyAim, syncCameraModeRow, toggleCameraMode, toggleCameraSticky, updateCamera, updateReticle };
}
