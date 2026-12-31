// Vista dall'alto in stile GTA 2: la matematica della posa, lo smorzamento
// dell'imbardata, la preferenza salvata e i quattro punti in cui la modalità si
// aggancia al resto del gioco (main.js, index.html, commands.js).
//
// Il file legge i sorgenti con readAll: main.js e le sue schermate sono un
// unico contratto, quindi il test guarda l'insieme.
import assert from 'node:assert/strict';
import { importsFrom, readAll } from './test-source.mjs';
import {
  CAMERA_MODES, TOP_DEFAULTS, dampYaw, normalizeCameraMode, orbitYaw, topHeightFor, topPose, topViewYaw,
} from './src/camera-top.js';
import {
  CAMERA_PREF_KEY, loadCameraMode, loadCameraPrefs, loadCameraSticky,
  saveCameraMode, saveCameraPrefs, saveCameraSticky,
} from './src/camera-prefs.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));
const close = (actual, expected, tolerance = 1e-9) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} non è vicino a ${expected}`);
};
const fakeStorage = (initial = null) => {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_key, next) => { value = String(next); },
    get written() { return value; },
  };
};

/* ---------- posa ---------- */

test('la telecamera sta sopra il personaggio e guarda dritto in basso', () => {
  const pose = topPose({ x: 0, y: 0, z: 0, yaw: 0 });
  assert.equal(pose.position.y, TOP_DEFAULTS.height, 'quota sopra i piedi');
  assert.equal(pose.target.y, 0, 'il bersaglio sono i piedi');
  // Vista verticale: posizione e bersaglio hanno la stessa x e la stessa z.
  close(pose.position.x, pose.target.x);
  close(pose.position.z, pose.target.z);
  assert.equal(pose.up.y, 0, 'l’alto dello schermo è orizzontale, altrimenti lookAt non sa dove appoggiarsi');
  assert.equal(pose.height, TOP_DEFAULTS.height);
});

test('con imbardata zero l’avanti è +Z e lo schermo lo mostra in alto', () => {
  const pose = topPose({ x: 4, y: 1, z: -2, yaw: 0 });
  close(pose.up.x, 0);
  close(pose.up.z, 1);
  close(pose.forward.z, 1);
  // Il bersaglio è spostato in avanti di `lead`: il personaggio sta sotto il
  // centro dello schermo e si vede di più dove si va.
  close(pose.target.z, -2 + TOP_DEFAULTS.lead);
  close(pose.position.z, -2 + TOP_DEFAULTS.lead);
  close(pose.position.x, 4);
  close(pose.position.y, 1 + TOP_DEFAULTS.height);
});

test('girando di 90° ruota anche l’alto dello schermo', () => {
  const pose = topPose({ yaw: Math.PI / 2 });
  close(pose.up.x, 1);
  close(pose.up.z, 0);
  close(pose.target.x, TOP_DEFAULTS.lead);
});

test('l’alto dello schermo è un versore orizzontale, quindi perpendicolare alla vista', () => {
  for (const yaw of [0, 0.7, -1.3, Math.PI / 2, Math.PI, -2.9]) {
    const { up, position, target } = topPose({ yaw });
    close(Math.hypot(up.x, up.y, up.z), 1, 1e-12);
    assert.equal(up.y, 0);
    // Vista = bersaglio - posizione: (0, -h, 0). Il prodotto scalare con l'alto
    // deve essere zero, altrimenti three.js costruisce una base storta.
    const view = { x: target.x - position.x, y: target.y - position.y, z: target.z - position.z };
    close(view.x * up.x + view.y * up.y + view.z * up.z, 0, 1e-12);
    close(view.x, 0, 1e-12);
    close(view.z, 0, 1e-12);
    assert.ok(view.y < 0, 'guarda in basso');
  }
});

test('altezza e anticipo restano dentro limiti sensati', () => {
  assert.equal(topPose({ height: 1 }).height, TOP_DEFAULTS.minHeight);
  assert.equal(topPose({ height: 999 }).height, TOP_DEFAULTS.maxHeight);
  assert.equal(topPose({ height: Number.NaN }).height, TOP_DEFAULTS.height);
  assert.equal(topPose({ height: '24' }).height, 24, 'una stringa numerica vale il numero');
  // Anticipo zero: il bersaglio sono i piedi del personaggio.
  const noLead = topPose({ x: 3, z: 5, yaw: 1.2, lead: 0 });
  close(noLead.target.x, 3);
  close(noLead.target.z, 5);
  assert.equal(topPose({ lead: -5 }).target.z, 0, 'un anticipo negativo non porta la camera indietro');
});

test('input assenti o rotti non producono NaN', () => {
  const pose = topPose({ x: 'a', y: null, z: undefined, yaw: 'b', height: 'c' });
  for (const value of [pose.position.x, pose.position.y, pose.position.z, pose.target.x, pose.target.y, pose.target.z, pose.up.x, pose.up.z]) {
    assert.ok(Number.isFinite(value), `valore non finito: ${value}`);
  }
  assert.deepEqual(Object.keys(topPose()), ['position', 'target', 'up', 'forward', 'height']);
});

test('premendo a destra si va a destra sullo schermo, non a sinistra', () => {
  // La base di three.js per lookAt: z = normalize(occhio - bersaglio),
  // x = normalize(alto × z), y = z × x. Il vettore x è la destra dello schermo.
  const basis = (pose) => {
    const z = { x: pose.position.x - pose.target.x, y: pose.position.y - pose.target.y, z: pose.position.z - pose.target.z };
    const zl = Math.hypot(z.x, z.y, z.z);
    z.x /= zl; z.y /= zl; z.z /= zl;
    const r = {
      x: pose.up.y * z.z - pose.up.z * z.y,
      y: pose.up.z * z.x - pose.up.x * z.z,
      z: pose.up.x * z.y - pose.up.y * z.x,
    };
    const rl = Math.hypot(r.x, r.y, r.z);
    return { x: r.x / rl, y: r.y / rl, z: r.z / rl };
  };
  // cameraRelativeMovement di src/player.js: destra schermo = (-cos, 0, sin).
  const inputRight = (yaw) => ({ x: -Math.cos(yaw), z: Math.sin(yaw) });
  for (const yaw of [0, 0.9, -2.1, Math.PI]) {
    const right = basis(topPose({ yaw }));
    const wanted = inputRight(yaw);
    close(right.x, wanted.x, 1e-12);
    close(right.z, wanted.z, 1e-12);
    // E la destra dello schermo resta orizzontale: nessun rullo laterale.
    close(right.y, 0, 1e-12);
  }
});

test('la quota scende quando il campo visivo si allarga, così la scala resta la stessa', () => {
  // Sul desktop il gioco usa 60°, sul telefono 74° (src/main.js, resize).
  const desktop = topHeightFor(60);
  const tablet = topHeightFor(66);
  const phone = topHeightFor(74);
  assert.ok(desktop > tablet && tablet > phone, 'più campo visivo, meno quota');
  close(desktop, TOP_DEFAULTS.height, 0.05);
  // L'area inquadrata in verticale è la stessa: 2 × quota × tan(fov/2).
  const seen = (fov) => 2 * topHeightFor(fov) * Math.tan((fov * Math.PI) / 360);
  close(seen(60), TOP_DEFAULTS.reach, 0.02);
  close(seen(66), TOP_DEFAULTS.reach, 0.02);
  close(seen(74), TOP_DEFAULTS.reach, 0.02);
  // Limiti: un fov assurdo non porta la telecamera dentro la testa.
  assert.equal(topHeightFor(5), TOP_DEFAULTS.maxHeight);
  assert.equal(topHeightFor(170), TOP_DEFAULTS.minHeight);
  assert.equal(topHeightFor(undefined), topHeightFor(60), 'senza fov si usa quello del desktop');
  assert.equal(topHeightFor(Number.NaN), topHeightFor(60));
});

test('la vista è più stretta di prima: il personaggio occupa più schermo', () => {
  // Era reach 27,7 e quota 24: la vista sembrava tirata indietro. Il taglio è
  // di circa un terzo, e l'anticipo scala con l'area per non spingere il gatto
  // verso il bordo.
  assert.ok(TOP_DEFAULTS.reach <= 20, `reach ancora larga: ${TOP_DEFAULTS.reach}`);
  assert.ok(TOP_DEFAULTS.height < 20, `quota ancora alta: ${TOP_DEFAULTS.height}`);
  const ratio = TOP_DEFAULTS.lead / TOP_DEFAULTS.reach;
  close(ratio, 3.2 / 27.7, 0.005);
  // Il telefono non deve vedere un'area più larga: la quota scende col fov.
  const seen = (fov) => 2 * topHeightFor(fov) * Math.tan((fov * Math.PI) / 360);
  close(seen(74), TOP_DEFAULTS.reach, 0.02);
});

test('main.js chiede la quota al modulo invece di scriverla a mano', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes('topHeightFor(camera.fov)'), 'la quota segue il campo visivo della camera');
  assert.equal(main.includes('TOP_DEFAULTS.height'), false, 'nessuna quota fissa rimasta nel gioco');
});

/* ---------- giro col mouse ---------- */

test('il mouse accumula uno scarto di imbardata e lo riporta in [-π, π]', () => {
  close(orbitYaw(0, 0.4), 0.4);
  close(orbitYaw(0.4, 0.4), 0.8);
  close(orbitYaw(0, 0), 0, 1e-12);
  // Un giro intero non lascia l'angolo a 6,28: l'accumulo si richiude.
  close(orbitYaw(3.1, 0.2), 3.3 - Math.PI * 2, 1e-9);
  assert.equal(orbitYaw(Number.NaN, 'a'), 0, 'input rotto: nessuno scarto');
  close(orbitYaw(0, 9), 9 - Math.PI * 2, 1e-9);
});

test('lo scarto del mouse si somma all’imbardata inseguita, senza perdere il perno', () => {
  close(topViewYaw(0.5, 0.25), 0.75);
  close(topViewYaw(0, 0), 0, 1e-12);
  assert.equal(topViewYaw(0.5, Number.NaN), 0.5, 'delta rotto: resta l’imbardata');
  // Girare intorno al personaggio non lo sposta: il bersaglio resta alla
  // distanza `lead` dai piedi, qualunque sia lo scarto.
  const player = { x: 6, y: 2, z: -3 };
  for (const orbit of [0, 0.6, -1.4, Math.PI]) {
    const pose = topPose({ ...player, yaw: topViewYaw(0.3, orbit) });
    const dx = pose.target.x - player.x;
    const dz = pose.target.z - player.z;
    close(Math.hypot(dx, dz), TOP_DEFAULTS.lead, 1e-9);
    close(pose.position.x, pose.target.x);
    close(pose.position.z, pose.target.z);
    close(pose.position.y, player.y + TOP_DEFAULTS.height);
  }
});

/* ---------- smorzamento dell’imbardata ---------- */

test('l’imbardata insegue con un tetto di velocità, senza superare il bersaglio', () => {
  const first = dampYaw(0, Math.PI / 2, 0.05);
  close(first, 0.35, 1e-9); // 7 rad/s per 0,05 s
  let yaw = 0;
  for (let i = 0; i < 40; i++) yaw = dampYaw(yaw, Math.PI / 2, 1 / 60);
  close(yaw, Math.PI / 2, 1e-6);
  // Nessun superamento: il giro si ferma sul bersaglio, non oscilla.
  for (let i = 0; i < 10; i++) {
    yaw = dampYaw(yaw, Math.PI / 2, 1 / 30);
    assert.ok(yaw <= Math.PI / 2 + 1e-9, 'non oltrepassa');
  }
});

test('un quarto di giro costa circa un quinto di secondo', () => {
  let yaw = 0;
  let frames = 0;
  while (Math.abs(yaw - Math.PI / 2) > 0.01 && frames < 600) {
    yaw = dampYaw(yaw, Math.PI / 2, 1 / 60);
    frames++;
  }
  const seconds = frames / 60;
  assert.ok(seconds > 0.15 && seconds < 0.3, `tempo di un quarto di giro: ${seconds.toFixed(3)} s`);
});

test('il giro passa dal lato corto, non attraverso mezzo mondo', () => {
  const from = Math.PI - 0.05;
  const to = -Math.PI + 0.05;
  const next = dampYaw(from, to, 1 / 60);
  // Il lato corto sono 0,1 radianti: in un fotogramma il passo massimo è 7/60,
  // quindi ci si arriva e si resta lì, senza traversare il giro intero.
  close(Math.abs(next - to), 0, 1e-9);
  assert.ok(next < 0 && next > -Math.PI, 'risultato normalizzato in [-π, π]');
});

test('dt nullo o assurdo non muove e non esplode', () => {
  assert.equal(dampYaw(1, 2, 0), 1);
  assert.equal(dampYaw(1, 2, -1), 1);
  assert.equal(dampYaw(1, 2), 1, 'senza dt non si muove');
  const jump = dampYaw(0, Math.PI, 10);
  close(jump, 1.75, 1e-9); // il dt si ferma a 0,25 s
  assert.equal(dampYaw(Number.NaN, 0, 0.016), dampYaw(0, 0, 0.016));
});

/* ---------- nomi delle modalità ---------- */

test('le modalità sono quattro e tutto il resto vale «spalla»', () => {
  // Le due nuove arrivano da src/camera-views.js, e camera-top.js le ripete
  // come CAMERA_MODES: chi importava da qui continua a funzionare.
  assert.deepEqual([...CAMERA_MODES], ['spalla', 'alto', 'due-d', 'iso']);
  assert.equal(normalizeCameraMode('alto'), 'alto');
  assert.equal(normalizeCameraMode('spalla'), 'spalla');
  // I nomi si leggono anche scritti a mano, in maiuscolo o con uno spazio:
  // una preferenza scritta male non deve ribaltare l'inquadratura.
  assert.equal(normalizeCameraMode('ALTO'), 'alto');
  assert.equal(normalizeCameraMode(' spalla '), 'spalla');
  assert.equal(normalizeCameraMode('2d'), 'due-d');
  assert.equal(normalizeCameraMode('iso'), 'iso');
  assert.equal(normalizeCameraMode(undefined), 'spalla');
  assert.equal(normalizeCameraMode(null), 'spalla');
  assert.equal(normalizeCameraMode({ mode: 'alto' }), 'spalla');
  assert.equal(normalizeCameraMode('sottosopra'), 'spalla');
});

/* ---------- preferenza salvata ---------- */

test('le due preferenze si salvano insieme e non si pestano i piedi', () => {
  const storage = fakeStorage();
  assert.deepEqual(loadCameraPrefs(storage), { sticky: false, mode: 'spalla' }, 'al primo avvio tutto spento');
  assert.equal(saveCameraMode('alto', storage), 'alto');
  assert.equal(loadCameraMode(storage), 'alto');
  // Accendere l'aggancio non deve spegnere la vista dall'alto.
  saveCameraSticky(true, storage);
  assert.deepEqual(JSON.parse(storage.written), { sticky: true, mode: 'alto' });
  assert.equal(loadCameraMode(storage), 'alto');
  // E viceversa.
  saveCameraMode('spalla', storage);
  assert.deepEqual(JSON.parse(storage.written), { sticky: true, mode: 'spalla' });
  assert.equal(loadCameraSticky(storage), true);
  saveCameraPrefs({ sticky: false, mode: 'alto' }, storage);
  assert.deepEqual(JSON.parse(storage.written), { sticky: false, mode: 'alto' });
  assert.equal(CAMERA_PREF_KEY, 'grisbino3d:camera', 'la chiave resta quella: chi aggiorna non perde l’aggancio');
});

test('un salvataggio della versione precedente resta valido', () => {
  const old = fakeStorage(JSON.stringify({ sticky: true }));
  assert.deepEqual(loadCameraPrefs(old), { sticky: true, mode: 'spalla' }, 'senza «mode» si resta dietro le spalle');
  assert.equal(loadCameraMode(old), 'spalla');
});

test('preferenza rotta o assente non rompe il gioco', () => {
  assert.deepEqual(loadCameraPrefs(fakeStorage('{rotto')), { sticky: false, mode: 'spalla' });
  assert.deepEqual(loadCameraPrefs(fakeStorage('null')), { sticky: false, mode: 'spalla' });
  assert.deepEqual(loadCameraPrefs(fakeStorage('{"mode":"sottosopra"}')), { sticky: false, mode: 'spalla' });
  assert.equal(loadCameraMode(undefined), 'spalla', 'senza localStorage');
  assert.equal(saveCameraMode('alto', undefined), 'alto', 'senza localStorage la scelta vale per la sessione');
  assert.equal(saveCameraPrefs({ mode: 'sottosopra' }).mode, 'spalla');
});

/* ---------- aggancio al gioco ---------- */

test('main.js importa il modulo e usa la posa calcolata, non una camera a mano', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'topPose', './camera-top.js'), 'import del modulo');
  assert.ok(main.includes('loadCameraMode'), 'legge la preferenza');
  assert.ok(main.includes('saveCameraMode'), 'la salva');
  assert.ok(main.includes('cameraMode.id === \'alto\'') || main.includes("cameraMode.id === 'alto'"), 'c\'è un ramo per la modalità');
  assert.ok(main.includes('topPose({'), 'la posizione viene da topPose');
  assert.ok(main.includes('dampYaw(topYaw, player.facing, dt)'), 'l’imbardata insegue la faccia');
  assert.ok(main.includes('camera.up.set(pose.up.x, pose.up.y, pose.up.z)'), 'l’alto dello schermo è l’avanti del personaggio');
  assert.ok(main.includes('camera.up.set(0, 1, 0)'), 'tornando dietro le spalle l’alto torna il cielo');
});

test('in modalità alta la camera non passa dal rig e i comandi restano sull’ancora', () => {
  const main = read('./src/main.js');
  const body = main.slice(main.indexOf('function updateCamera(dt)'), main.indexOf('function swapToReserve'));
  const topIndex = body.indexOf("cameraMode.id === 'alto'");
  const rigIndex = body.indexOf('cameraRig.update');
  assert.ok(topIndex > 0 && topIndex < rigIndex, 'il ramo dall’alto esce prima del rig');
  assert.ok(body.slice(topIndex, rigIndex).includes('return;'), 'il ramo dall’alto chiude il fotogramma');
  // Dall'alto la camera insegue la faccia: senza ancora l'input inseguirebbe la
  // visuale che insegue l'input, e si girerebbe in tondo.
  const movement = main.slice(main.indexOf('function movementYaw'), main.indexOf('function resetCameraBehind'));
  assert.ok(movement.includes("cameraMode.id !== 'alto'"), 'l’ancora vale anche dall’alto');
  assert.ok(movement.includes('stickyAim.yawFor'), 'le direzioni si leggono dall’ancora');
});

test('il tasto, la tendina della pausa e il riavvio della telecamera sono collegati', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes("event.code === 'KeyV'"), 'tasto V');
  assert.ok(main.includes("input.hit('KeyC')"), 'tasto C');
  assert.ok(main.includes("document.getElementById('btn-pause-camera-view')?.addEventListener('change'"), 'la tendina è collegata al cambio');
  assert.ok(main.includes('api.setCameraMode?.(event.target?.value)'), 'la tendina passa la voce scelta, non un acceso/spento');
  // Il tasto V gira fra tutte e quattro le viste, non fra due.
  assert.ok(main.includes('VIEW_IDS[(index + 1) % VIEW_IDS.length]'), 'il tasto non cicla sulle quattro viste');
  assert.ok(main.includes('function toggleCameraMode()'));
  assert.ok(main.includes('syncCameraModeRow();'), 'all’avvio la riga mostra lo stato salvato');
  assert.ok(main.includes('resetCameraBehind()'), 'tornando dietro le spalle si riparte da lì');
  assert.ok(main.includes('function resetCameraBehind'), 'la funzione esiste ancora');
  assert.ok(main.includes('topYaw = Number(facing) || 0'), 'al via la camera dall’alto parte girata come il personaggio');
  // Nella pausa dei minigiochi la camera è un'altra: la riga si nasconde.
  assert.ok(main.includes('syncCameraModeRow(false)'), 'nascosta nel minigioco');
  // Il tasto non deve rubare V al campo di testo dei codici.
  assert.ok(main.includes("g.state === 'play' || g.state === 'paused'"), 'il tasto vale solo in gioco e in pausa');
});

test('index.html ha la tendina della visuale nella pausa, fuori dai pulsanti', () => {
  const html = read('./index.html');
  // Quattro viste non stanno in una casella acceso/spento: la scelta è una
  // tendina, e la spiegazione della voce sta sotto.
  assert.ok(html.includes('id="btn-pause-camera-view" class="pause-select"'), 'manca la tendina della pausa');
  assert.ok(html.includes('for="btn-pause-camera-view"'), 'l’etichetta punta alla tendina');
  assert.ok(html.includes('id="pause-view-row"'), 'la riga si può nascondere');
  assert.ok(html.includes('id="pause-camera-view-note"'), 'manca la riga che spiega la vista scelta');
  assert.ok(html.includes('>Visuale</label>'), 'la tendina si chiama Visuale');
  const gridStart = html.indexOf('class="pause-buttons"');
  const viewRow = html.indexOf('id="pause-view-row"');
  const stickyRow = html.indexOf('id="pause-camera-row"');
  assert.ok(gridStart > 0 && viewRow > gridStart, 'la tendina sta sotto i pulsanti');
  assert.ok(stickyRow > viewRow, 'la centratura sta sotto la scelta della visuale');
  const grid = html.slice(gridStart, viewRow);
  assert.equal(grid.split('<button').length - 1, 5, 'i pulsanti restano cinque');
  assert.equal(grid.includes('pause-select'), false, 'la tendina sta fuori dai pulsanti');
});

test('i comandi dichiarano il tasto e le vie senza tastiera', () => {
  const src = read('./src/commands.js');
  assert.ok(src.includes("keys: ['V']"), 'V è dichiarato');
  assert.ok(src.includes('gira fra le quattro visuali'), 'il testo dice cosa fa');
  // Chi gioca col dito o con la croce direzionale non ha V: la pausa è la via.
  assert.ok(src.includes("keys: ['Tendina pausa']"), 'il touch cambia vista dalla pausa');
  assert.ok(src.includes("in pausa: la tendina della visuale"), 'la croce direzionale passa dalla pausa');
  assert.ok(src.includes("keys: ['Casella pausa']"), 'il touch ha anche la centratura');
});

test('il giro del mouse è agganciato in main.js e parte da zero a ogni riavvio', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes('orbitYaw(topOrbit, input.yaw)'), 'lo scarto del mouse si accumula');
  assert.ok(main.includes('topViewYaw(topYaw, topOrbit)'), 'lo scarto entra nell’imbardata della vista');
  assert.ok(main.includes('camYaw = viewYaw'), 'i comandi si leggono sulla vista girata, non su quella inseguita');
  // Il perno: la posa parte dai piedi del personaggio, non dall'origine.
  assert.ok(main.includes('x: player.p.x,'), 'la posa parte dal personaggio');
  // Cambiando modo e tornando dietro le spalle lo scarto non deve restare appeso.
  const resets = (main.match(/topOrbit = 0;/g) || []).length;
  assert.ok(resets >= 2, `lo scarto si azzera al riavvio e al cambio modo: ${resets}`);
});

test('fuori dalla vista da dietro i cartellini perdono il nome e tengono la barra vita', () => {
  const main = read('./src/main.js');
  assert.ok(
    main.includes("plates.update(view, g.state === 'play', { hideNames: cameraMode.id !== 'spalla'"),
    'le viste larghe passano hideNames al gestore dei cartellini',
  );
  // L'alto è largo, le due ortografiche inquadrano un’intera fetta di livello:
  // il testo dei nomi diventa un muro in tutte e tre, la barra vita no.
  assert.equal(main.includes("hideNames: cameraMode.id === 'alto'"), false,
    'la regola è rimasta alla sola vista dall’alto');
  // Nelle viste ortografiche la telecamera sta molto più lontana: senza un
  // limite più alto non si vedrebbe il nome di nessuno.
  assert.ok(main.includes('maxDistance: cameraMode.ortho ? 400 : undefined'), 'manca il limite di distanza delle viste tecniche');
});

test('il modulo della vista dall’alto resta matematica pura, senza three.js', () => {
  const src = read('./src/camera-top.js');
  assert.equal(src.includes("from 'three'"), false, 'niente scena dentro la matematica');
  assert.ok(src.includes("from './camera.js'"), 'riusa shortestAngle e wrapAngle invece di riscriverli');
});

console.log(`\n${passed} test della vista dall'alto passati`);
