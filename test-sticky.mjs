import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import * as THREE from 'three';
import { STICK_IDLE, sectorOf, sectorHeading, StickyAim } from './src/camera-sticky.js';
import { CAMERA_PREF_KEY, loadCameraSticky, saveCameraSticky } from './src/camera-prefs.js';
import { ThirdPersonCamera } from './src/camera.js';
import { Player } from './src/player.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));
const close = (actual, expected, tolerance = 1e-6) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} non è vicino a ${expected}`);
};
const near = (actual, expected, tolerance) => Math.abs(actual - expected) <= tolerance;

/* ---------- settori della croce ---------- */

test('la croce produce otto settori distinti, con il fermo fuori da tutti', () => {
  assert.equal(sectorOf({ x: 0, y: 1 }), 0, 'avanti');
  assert.equal(sectorOf({ x: 1, y: 1 }), 1, 'avanti-destra');
  assert.equal(sectorOf({ x: 1, y: 0 }), 2, 'destra');
  assert.equal(sectorOf({ x: 1, y: -1 }), 3, 'indietro-destra');
  assert.equal(sectorOf({ x: 0, y: -1 }), 4, 'indietro');
  assert.equal(sectorOf({ x: -1, y: -1 }), 5, 'indietro-sinistra');
  assert.equal(sectorOf({ x: -1, y: 0 }), 6, 'sinistra');
  assert.equal(sectorOf({ x: -1, y: 1 }), 7, 'avanti-sinistra');
  assert.equal(sectorOf({ x: 0, y: 0 }), STICK_IDLE);
  assert.equal(sectorOf({ x: 0.1, y: 0.1 }), STICK_IDLE, 'sotto la zona morta non è una direzione');
  assert.equal(sectorOf(null), STICK_IDLE);
  assert.equal(sectorHeading(0), 0);
  assert.equal(sectorHeading(2), 90);
  assert.equal(sectorHeading(4), 180);
  assert.equal(sectorHeading(STICK_IDLE), null);
});

test('una levetta analogica a metà corsa resta nello stesso settore della croce', () => {
  assert.equal(sectorOf({ x: 0.42, y: 0.42 }), 1);
  assert.equal(sectorOf({ x: 0.42, y: -0.42 }), 3);
  assert.equal(sectorOf({ x: -0.9, y: 0.05 }), 6, 'a fondo corsa resta la sinistra');
});

/* ---------- ancora fra input e camera ---------- */

test('la direzione premuta si aggancia alla camera e non la insegue', () => {
  const aim = new StickyAim();
  aim.reset(0);
  // Croce a sinistra mentre la camera guarda verso +Z: si parte da 0.
  assert.equal(aim.yawFor(0, { x: -1, y: 0 }), 0);
  // La camera intanto è girata di 90°: l'ancora non si muove.
  assert.equal(aim.yawFor(Math.PI / 2, { x: -1, y: 0 }), 0);
  assert.equal(aim.yawFor(Math.PI, { x: -1, y: 0 }), 0);
  // Cambiare direzione re-aggancia alla visuale di quel momento.
  assert.equal(aim.yawFor(Math.PI, { x: 0, y: 1 }), Math.PI);
});

test('lasciare la croce e ripremerla rifà il punto sulla camera attuale', () => {
  const aim = new StickyAim();
  aim.reset(0);
  aim.yawFor(0, { x: 1, y: 0 });
  aim.yawFor(1.2, { x: 1, y: 0 });
  aim.yawFor(1.2, { x: 0, y: 0 }); // croce lasciata
  assert.equal(aim.yawFor(1.2, { x: 1, y: 0 }), 1.2, 'ripremendo, la destra è quella di adesso');
});

test('senza reset l’ancora non usa una camera mai vista', () => {
  const aim = new StickyAim();
  assert.equal(aim.ready, false);
  assert.equal(aim.yawFor(0.7, { x: 0, y: 1 }), 0.7);
  assert.equal(aim.ready, true);
  assert.equal(aim.offsetFrom(0.7), 0);
  close(aim.offsetFrom(-0.7 + Math.PI * 2), 1.4, 1e-9);
});

/* ---------- percorso dritto: il motivo dell'ancora ---------- */

const makeInput = (move) => ({ movement: () => move, down: () => false, hit: () => false });
const makeWorld = () => ({ start: new THREE.Vector3(0, 0, 0), boxes: [], killY: -50 });

function walk({ seconds = 3, move = { x: -1, y: 0 }, anchored = true } = {}) {
  const player = new Player(makeWorld());
  player.p.set(0, 0, 0);
  player.v.set(0, 0, 0);
  player.facing = 0;
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  const rig = new ThirdPersonCamera(camera);
  rig.reset(player.p, player.facing, true);
  let camYaw = rig.baseYaw;
  const aim = new StickyAim();
  aim.reset(camYaw);
  const input = makeInput(move);
  const frames = Math.round(seconds * 60);
  for (let index = 0; index < frames; index++) {
    const dt = 1 / 60;
    const yaw = anchored ? aim.yawFor(camYaw, input.movement()) : camYaw;
    player.update(dt, input, yaw);
    rig.update(player.p, player.facing, input.movement(), dt, { yaw: 0, pitch: 0 }, false, false, true);
    camYaw = rig.baseYaw;
  }
  return { player, camYaw, rig };
}

test('con l’ancora la croce a sinistra cammina dritto e la camera finisce dietro', () => {
  const { player, camYaw } = walk({ anchored: true });
  assert.ok(player.p.x > 6, `si è mosso: ${player.p.x.toFixed(2)}`);
  assert.ok(near(player.p.z, 0, 0.05), `niente curva: z = ${player.p.z.toFixed(3)}`);
  // La camera è girata verso la direzione di marcia e sta dietro al personaggio.
  assert.ok(near(camYaw, Math.PI / 2, 0.05), `camera a 90°: ${camYaw.toFixed(3)}`);
  assert.ok(near(player.facing, Math.PI / 2, 0.05), `faccia a 90°: ${player.facing.toFixed(3)}`);
});

test('senza ancora lo stesso input gira in tondo: è il motivo dell’ancora', () => {
  const { player } = walk({ anchored: false });
  // Il personaggio curverebbe a ogni fotogramma inseguendo la camera che
  // insegu e lui: la deviazione laterale diventa confrontabile con l'avanzata.
  assert.ok(Math.abs(player.p.z) > 1, `deriva laterale: z = ${player.p.z.toFixed(2)}`);
});

test('la camera agganciata non lascia l’offset manuale di imbardata', () => {
  const player = new Player(makeWorld());
  const rig = new ThirdPersonCamera(new THREE.PerspectiveCamera(60, 1, 0.1, 400));
  rig.reset(player.p, player.facing, true);
  // Un colpo di mouse o di stick destro non deve scostare la camera da dietro.
  for (let index = 0; index < 60; index++) {
    rig.update(player.p, player.facing, { x: 0, y: 0 }, 1 / 60, { yaw: 3, pitch: 0 }, false, true, true);
  }
  assert.ok(Math.abs(rig.manualYaw) < 0.02, `offset quasi spento: ${rig.manualYaw}`);
  // L'inclinazione resta possibile: è l'unico asse che la croce non usa.
  rig.update(player.p, player.facing, { x: 0, y: 0 }, 1 / 60, { yaw: 0, pitch: 0.05 }, false, true, true);
  assert.ok(rig.manualPitch > 0);
});

/* ---------- preferenza salvata ---------- */

const fakeStorage = (initial = null) => {
  const data = new Map(initial ? [[CAMERA_PREF_KEY, initial]] : []);
  return { getItem: (key) => (data.has(key) ? data.get(key) : null), setItem: (key, value) => { data.set(key, String(value)); }, data };
};

test('la preferenza della camera sopravvive al ricaricamento e all’assenza di storage', () => {
  const storage = fakeStorage();
  assert.equal(loadCameraSticky(storage), false, 'al primo avvio è spenta');
  assert.equal(saveCameraSticky(true, storage), true);
  assert.equal(loadCameraSticky(storage), true);
  saveCameraSticky(false, storage);
  assert.equal(loadCameraSticky(storage), false);
  assert.equal(loadCameraSticky(undefined), false, 'senza localStorage non si rompe');
  assert.equal(saveCameraSticky(true, undefined), true);
  assert.equal(loadCameraSticky(fakeStorage('{rotto')), false, 'JSON rotto vale spenta');
  assert.equal(loadCameraSticky(fakeStorage('{"sticky":"sì"}')), false, 'solo true accende');
  assert.ok(CAMERA_PREF_KEY.startsWith('grisbino3d:'), 'chiave separata dal salvataggio della partita');
});

/* ---------- pannello della pausa ---------- */

class MockClassList {
  constructor(element) { this.element = element; }
  values() { return new Set(this.element.className.split(/\s+/).filter(Boolean)); }
  write(values) { this.element.className = [...values].join(' '); }
  add(...names) { const values = this.values(); names.forEach((name) => values.add(name)); this.write(values); }
  remove(...names) { const values = this.values(); names.forEach((name) => values.delete(name)); this.write(values); }
  contains(name) { return this.values().has(name); }
  toggle(name, force) {
    const values = this.values();
    const enabled = force === undefined ? !values.has(name) : Boolean(force);
    if (enabled) values.add(name); else values.delete(name);
    this.write(values);
    return enabled;
  }
}

class MockElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.className = ''; this.children = []; this.attributes = new Map();
    this.style = {}; this.dataset = {}; this.parentNode = null;
    this._textContent = ''; this.classList = new MockClassList(this);
  }
  set textContent(value) { this._textContent = String(value); this.children = []; }
  get textContent() { return this._textContent; }
  appendChild(node) { this.children.push(node); node.parentNode = this; return node; }
  replaceChildren(...nodes) { this.children = []; nodes.forEach((node) => this.appendChild(node)); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  matches(selector) { return selector.startsWith('.') ? this.classList.contains(selector.slice(1)) : this.tagName.toLowerCase() === selector.toLowerCase(); }
  addEventListener() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

const elements = new Map();
globalThis.document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, new MockElement('div'));
    return elements.get(id);
  },
  createElement(tag) { return new MockElement(tag); },
  createElementNS(namespace, tag) { return new MockElement(tag); },
  activeElement: null,
};

const { UI } = await import('./src/ui.js');
const { COMMANDS } = await import('./src/commands.js');
const ui = new UI();

test('la casella della pausa dice sempre lo stato della camera', () => {
  const box = document.getElementById('btn-pause-camera');
  const row = document.getElementById('pause-camera-row');
  assert.equal(ui.setCameraSticky(true), true);
  assert.equal(box.checked, true, 'spuntata quando è accesa');
  assert.equal(box.getAttribute('aria-checked'), 'true');
  assert.ok(row.classList.contains('active'), 'evidenziata quando è accesa');
  assert.equal(ui.setCameraSticky(false), false);
  assert.equal(box.checked, false);
  assert.equal(box.getAttribute('aria-checked'), 'false');
  assert.equal(row.classList.contains('active'), false);
  // Nella pausa di un minigioco la camera del livello non c'entra: si nasconde.
  ui.setCameraSticky(true, false);
  assert.ok(row.classList.contains('hidden'), 'nascosta nel minigioco');
  ui.setCameraSticky(true, true);
  assert.equal(row.classList.contains('hidden'), false, 'di nuovo visibile nel livello');
});

test('il pannello della pausa ha una casella sotto i pulsanti, non un pulsante in più', () => {
  const html = read('./index.html');
  assert.ok(html.includes('<input id="btn-pause-camera" type="checkbox">'), 'è una casella');
  assert.ok(html.includes('id="pause-camera-row"'), 'la riga intera si nasconde');
  assert.ok(html.includes('for="btn-pause-camera"'), 'l’etichetta spunta la casella');
  assert.ok(html.includes('Togli la spunta per la camera libera'), 'dice come si sgancia');
  // Il motivo per cui esiste la modalità va detto dove si accende: senza
  // «frecce e croce del controller» la casella sembra un capriccio.
  assert.ok(html.includes('Centratura automatica, per frecce e croce del controller'), 'dice a chi serve');
  // Fuori dalla vista da dietro la casella non ha effetto: la spiegazione deve
  // dirlo dove si accende, e non solo nel fumetto di un rifiuto.
  assert.ok(html.includes('Si accende solo con la visuale 3D da dietro le spalle'), 'non dice quando vale');
  // La griglia dei pulsanti resta chiusa: sotto arrivano la tendina della
  // visuale e poi la casella, nell'ordine in cui si usano.
  const gridStart = html.indexOf('class="pause-buttons"');
  const viewRow = html.indexOf('id="pause-view-row"');
  const rowStart = html.indexOf('id="pause-camera-row"');
  assert.ok(gridStart > 0 && viewRow > gridStart, 'la tendina viene dopo la griglia');
  assert.ok(rowStart > viewRow, 'la casella viene dopo la tendina');
  const grid = html.slice(gridStart, viewRow);
  assert.equal(grid.includes('btn-pause-camera'), false, 'la casella sta fuori dai pulsanti');
  assert.equal(grid.includes('pause-select'), false, 'la tendina sta fuori dai pulsanti');
  assert.equal(grid.split('<button').length - 1, 5, 'i pulsanti restano cinque');
  const css = read('./src/style.css');
  assert.ok(css.includes('.pause-check input'), 'la casella è dimensionata');
  assert.ok(css.includes('.pause-check-note'), 'la spiegazione ha una regola sua, non eredita il maiuscolo');
  assert.ok(css.includes('accent-color: var(--y)'), 'accesa col giallo');
  assert.equal(css.includes('.pause-buttons button[aria-pressed'), false, 'la vecchia regola non serve più');
});

test('main legge l’ancora per il movimento e passa la modalità al rig', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'StickyAim', './camera-sticky.js'));
  assert.ok(main.includes("const cameraSticky = { on: loadCameraSticky() }"));
  assert.ok(main.includes('player.update(dt, input, movementYaw())'), 'il movimento usa l’ancora');
  assert.equal((main.match(/player\.update\(dt, input, camYaw\)/g) || []).length, 0, 'nessun passo resta sulla camera cruda');
  // Il rig riceve `stickyOn()`, non la preferenza cruda: la centratura vale
  // solo nella vista da dietro, e fuori da lì deve restare spenta anche se
  // l'utente l'aveva accesa.
  assert.ok(main.includes('input.freeMouseLook, stickyOn()'), 'il rig sa di essere agganciato');
  assert.ok(main.includes('cameraSticky.on === true && viewCenteringAllowed(cameraMode.id)'), 'la centratura non guarda la vista');
  assert.ok(main.includes('resetCameraBehind'), 'al via la camera si rimette dietro');
  assert.ok(main.includes("document.getElementById('btn-pause-camera')"), 'la casella è collegata');
  assert.ok(main.includes("addEventListener('change'"), 'ascolta il cambio, non il click');
  assert.ok(main.includes("input.hit('KeyC')"), 'scorciatoia da tastiera');
  assert.ok(main.includes('saveCameraSticky(cameraSticky.on)'), 'la scelta si salva');
});

test('la croce direzionale raggiunge anche le caselle, non solo i pulsanti', () => {
  const uiSource = read('./src/ui.js');
  assert.ok(uiSource.includes('input[type="checkbox"]:not(:disabled)'), 'le caselle entrano fra i focusabili');
  assert.ok(uiSource.includes('summary, input[type="checkbox"]'), 'insieme a pulsanti e riepiloghi');
});

test('i comandi della pausa spiegano la camera agganciata', () => {
  const keyboard = COMMANDS.desktop.map((item) => item.text).join(' ');
  const pad = COMMANDS.controller.map((item) => item.text).join(' ');
  assert.ok(keyboard.includes('centratura automatica'), 'la riga da tastiera esiste');
  assert.ok(pad.includes('centratura'), 'la riga del controller esiste');
  assert.ok(keyboard.includes('solo con la visuale da dietro le spalle'), 'la tastiera dice quando la casella vale');
  assert.ok(pad.includes('casella della centratura'), 'la croce arriva alla casella dalla pausa');
  assert.ok(COMMANDS.desktop.some((item) => item.keys.includes('C')), 'C è dichiarato');
  assert.ok(COMMANDS.controller.some((item) => item.keys.includes('D-pad')), 'la croce è nominata');
});


console.log(`\n${passed} test camera agganciata superati.`);
