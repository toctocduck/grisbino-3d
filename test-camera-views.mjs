// Le quattro visuali: la matematica delle due nuove e le due tendine.
//
// Prima parte: nessun DOM, nessun three. Le pose si controllano a numeri, con
// le stesse proprietà che deve avere una telecamera (avanti e alto ortogonali,
// destra dello schermo sull'asse giusto, niente NaN con input assurdi).
// Seconda parte: un DOM finto, come in test-ost-panel.mjs, per verificare che
// le tendine si riempiano davvero e che la centratura si blocchi fuori dalla
// vista da dietro.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ISO_DEFAULTS, ORTHO_FRAMES, SIDE_DEFAULTS, VIEW_IDS, VIEW_MODES,
  isoPose, levelSpan, normalizeViewMode, orthoFrame, portalYawFor,
  sideDistanceFor, sidePose, viewCenteringAllowed, viewInputYaw, viewIsOrtho, viewSpec,
} from './src/camera-views.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

const close = (actual, expected, tolerance = 1e-9) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} non è vicino a ${expected}`);
};
const length = (v) => Math.hypot(v.x, v.y, v.z);
/** Prodotto vettoriale: serve a leggere destra e alto della telecamera. */
const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const unit = (v) => {
  const len = length(v) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
};

/* ---------- le schede delle quattro viste ---------- */

test('le viste sono quattro, in ordine, ognuna con etichetta e spiegazione', () => {
  assert.deepEqual([...VIEW_IDS], ['spalla', 'alto', 'due-d', 'iso']);
  assert.deepEqual(VIEW_MODES.map((view) => view.id), [...VIEW_IDS]);
  for (const view of VIEW_MODES) {
    assert.ok(view.label.length > 6, `${view.id}: etichetta troppo corta`);
    assert.ok(view.short.length > 3, `${view.id}: nome breve mancante`);
    // La spiegazione finisce sotto la tendina: se è di due parole non spiega.
    assert.ok(view.note.length >= 80, `${view.id}: la nota è di ${view.note.length} caratteri`);
    assert.ok(!view.note.includes('\n'), `${view.id}: la nota va su una riga sola`);
  }
});

test('i nomi si leggono anche scritti a mano, il resto vale «spalla»', () => {
  assert.equal(normalizeViewMode('spalla'), 'spalla');
  assert.equal(normalizeViewMode('alto'), 'alto');
  assert.equal(normalizeViewMode('2d'), 'due-d');
  assert.equal(normalizeViewMode('due-d'), 'due-d');
  assert.equal(normalizeViewMode('laterale'), 'due-d');
  assert.equal(normalizeViewMode('ISO'), 'iso');
  assert.equal(normalizeViewMode('isometrica'), 'iso');
  assert.equal(normalizeViewMode('  alto  '), 'alto');
  assert.equal(normalizeViewMode(undefined), 'spalla');
  assert.equal(normalizeViewMode(null), 'spalla');
  assert.equal(normalizeViewMode(7), 'spalla');
  assert.equal(normalizeViewMode({ mode: 'iso' }), 'spalla');
  assert.equal(normalizeViewMode('sottosopra'), 'spalla');
});

test('ortografica e centratura: due cose diverse, e la centratura è una sola', () => {
  assert.equal(viewIsOrtho('spalla'), false);
  assert.equal(viewIsOrtho('alto'), false);
  assert.equal(viewIsOrtho('due-d'), true);
  assert.equal(viewIsOrtho('iso'), true);
  // La centratura automatica ha senso solo dove c'è un «dietro» da inseguire.
  assert.equal(viewCenteringAllowed('spalla'), true);
  for (const id of ['alto', 'due-d', 'iso']) {
    assert.equal(viewCenteringAllowed(id), false, `${id}: la centratura non deve valere`);
  }
  // Id sconosciuto: si ricade sulla vista storica, che è l'unica con la centratura.
  assert.equal(viewSpec('boh').id, 'spalla');
  assert.equal(viewIsOrtho('boh'), false);
  assert.equal(viewCenteringAllowed('boh'), true);
});

test('le viste tecniche leggono i comandi con l’imbardata giusta', () => {
  assert.equal(viewInputYaw('spalla'), null);
  assert.equal(viewInputYaw('alto'), null);
  // Laterale: la telecamera guarda verso +X, quindi la convenzione del gioco
  // (avanti = seno e coseno dell'imbardata) vuole un quarto di giro.
  close(viewInputYaw('due-d'), Math.PI / 2);
  // Isometrica: telecamera a 45° in pianta dalla parte di +X e +Z.
  close(viewInputYaw('iso'), -Math.PI * 3 / 4);
  // Con quell'imbardata, «destra» e «avanti» cadono dove devono.
  const right = (yaw) => ({ x: -Math.cos(yaw), z: Math.sin(yaw) });
  const forward = (yaw) => ({ x: Math.sin(yaw), z: Math.cos(yaw) });
  close(right(Math.PI / 2).x, 0);
  close(right(Math.PI / 2).z, 1); // +Z: la tappa avanza verso destra
  close(forward(Math.PI / 2).x, 1); // +X: nel fondo dello schermo
  close(forward(-Math.PI * 3 / 4).x, -Math.SQRT1_2);
  close(forward(-Math.PI * 3 / 4).z, -Math.SQRT1_2);
});

/* ---------- posa laterale ---------- */

test('la laterale guarda di fianco con un po’ di inclinazione, e la destra è +Z', () => {
  const pose = sidePose({ x: 0, y: 1, z: 10, anchorX: 0 });
  // Ortogonali fra loro: una telecamera con avanti e alto non perpendicolari
  // disegna il mondo storto.
  close(dot(pose.forward, pose.up), 0, 1e-9);
  close(length(pose.up), 1, 1e-9);
  close(length(pose.forward), 1, 1e-9);
  // La destra dello schermo è il prodotto vettoriale: deve cadere su +Z.
  const right = cross(pose.forward, pose.up);
  close(right.x, 0, 1e-9);
  close(right.y, 0, 1e-9);
  close(right.z, 1, 1e-9);
  // Il mondo sta davanti alla telecamera, non alle spalle.
  const toTarget = { x: pose.target.x - pose.position.x, y: pose.target.y - pose.position.y, z: pose.target.z - pose.position.z };
  assert.ok(dot(unit(toTarget), pose.forward) > 0.999, 'la telecamera non guarda il bersaglio');
  // Un po' sopra, non a picco: si vede la faccia superiore delle piattaforme.
  assert.ok(pose.position.y > pose.target.y, 'la telecamera non è sopra il bersaglio');
  assert.ok(pose.pitch > 0.1 && pose.pitch < 0.5, `inclinazione fuori scala: ${pose.pitch}`);
});

test('la profondità della laterale pesa poco sull’altezza dello schermo', () => {
  // L'alto dello schermo è (sen p, cos p, 0): un'unità di X sale di sen(p), un
  // gradone scende di cos(p). Con 0,34 il peso era 0,333 e attraversare un
  // livello largo ±14 spostava il personaggio di 4,7 unità su una cornice di 22,
  // cioè quasi metà schermo: camminare verso il fondo sembrava salire.
  const pose = sidePose({ x: 0, y: 0, z: 0, anchorX: 0 });
  const rise = Math.sin(pose.pitch);
  const fall = Math.cos(pose.pitch);
  // I numeri che il README dichiara: peso 0,218 per unità di X, cioè 3,05 unità
  // su una cornice di 22 quando il livello è largo ±14, e un gradone da 0,9 che
  // vale 4,0 unità di profondità. Si controllano qui perché la prosa non li
  // tiene onesti da sola.
  close(rise, 0.2182, 1e-3);
  close(rise * 14, 3.05, 0.02);
  close(fall / rise * 0.9, 4.02, 0.02);
  assert.ok(rise < 0.24, `la profondità pesa ancora troppo: ${rise}`);
  assert.ok(fall > 0.95, `un gradone si accorcia troppo: ${fall}`);
  // E la telecamera non scende al punto da nascondere il personaggio dietro i
  // prop: a distanza 24 sta almeno quattro unità sopra i piedi.
  assert.ok(Math.sin(pose.pitch) * SIDE_DEFAULTS.minDistance > 4, 'la telecamera è troppo bassa per vedere oltre i prop');
});

test('la laterale segue Z e Y del personaggio ma resta ferma in X', () => {
  const a = sidePose({ x: 0, y: 0, z: 0, anchorX: 0 });
  const b = sidePose({ x: 9, y: 0, z: 12, anchorX: 0 });
  // Camminare verso il fondo (X) non sposta l'inquadratura di lato: la
  // profondità si legge obliqua, altrimenti sarebbe invisibile.
  close(b.position.x, a.position.x);
  close(b.target.x, a.target.x);
  // Camminare lungo la tappa (Z) e saltare (Y) sì.
  close(b.target.z - a.target.z, 12);
  assert.equal(b.position.z - a.position.z, 12);
  const jump = sidePose({ x: 0, y: 3.5, z: 0, anchorX: 0 });
  close(jump.target.y - a.target.y, 3.5);
});

test('la laterale non perde il personaggio in nessuna combinazione assurda', () => {
  for (const input of [{}, { x: Number.NaN, y: Number.NaN, z: Number.NaN }, { x: 1e6, y: -1e6, z: 1e6 }]) {
    const pose = sidePose(input, { distance: Number.NaN, pitch: 99 });
    for (const value of [pose.position.x, pose.position.y, pose.position.z, pose.target.x, pose.up.x, pose.pitch, pose.distance]) {
      assert.ok(Number.isFinite(value), `valore non finito: ${value}`);
    }
    assert.ok(pose.pitch >= 0.05 && pose.pitch <= 0.9, `inclinazione fuori dai limiti: ${pose.pitch}`);
    assert.ok(pose.distance >= SIDE_DEFAULTS.minDistance && pose.distance <= SIDE_DEFAULTS.maxDistance);
  }
});

test('la distanza della laterale cresce col livello e resta nei limiti', () => {
  assert.equal(sideDistanceFor(0), SIDE_DEFAULTS.minDistance);
  assert.ok(sideDistanceFor(40) > sideDistanceFor(10), 'i livelli larghi non allontanano la telecamera');
  assert.equal(sideDistanceFor(1000), SIDE_DEFAULTS.maxDistance);
  assert.equal(sideDistanceFor(Number.NaN), SIDE_DEFAULTS.minDistance);
  close(sideDistanceFor(30), 40);
  // In ortografica la distanza non cambia la scala: il tetto può stare alto
  // senza avvicinare il piano vicino alle piattaforme, e un livello di 300 unità
  // di larghezza non finisce con una piattaforma davanti alla telecamera.
  assert.ok(SIDE_DEFAULTS.maxDistance >= 160, 'il tetto della distanza è troppo basso per i livelli larghi');
  close(sideDistanceFor(140), 150);
});

/* ---------- posa isometrica ---------- */

test('l’isometrica guarda di tre quarti, con l’alto del mondo dritto', () => {
  const pose = isoPose({ x: 2, y: 1, z: 3 });
  close(length(pose.forward), 1, 1e-9);
  // L'alto è quello del mondo, non una perpendicolare all'avanti: è tre.js a
  // ricavare l'alto della telecamera, e così l'orizzonte resta orizzontale.
  assert.deepEqual(pose.up, { x: 0, y: 1, z: 0 });
  // La destra dello schermo cade sulla diagonale +X -Z, perpendicolare in pianta
  // alla direzione di marcia: è quello che rende iso il disegno.
  const right = unit(cross(pose.forward, pose.up));
  close(right.x, Math.SQRT1_2, 1e-9);
  close(right.y, 0, 1e-9);
  close(right.z, -Math.SQRT1_2, 1e-9);
  // Avanti in diagonale, verso -X e -Z: le due direzioni di marcia cadono sulle
  // diagonali dello schermo, che è quello che rende leggibile un gioco isometrico.
  close(pose.forward.x, pose.forward.z, 1e-12);
  assert.ok(pose.forward.x < 0 && pose.forward.y < 0, 'l’avanti non punta in basso e in dentro');
  // Elevazione e pianta: 30° e 45°.
  close(pose.elevation, Math.PI / 6, 1e-12);
  close(pose.azimuth, Math.PI / 4, 1e-12);
  // La telecamera sta dalla parte opposta all'avanti, sopra il bersaglio.
  assert.ok(pose.position.x > pose.target.x && pose.position.z > pose.target.z, 'la telecamera non sta di tre quarti');
  assert.ok(pose.position.y > pose.target.y, 'la telecamera non è in alto');
});

test('l’isometrica segue il personaggio e tiene il bersaglio un filo sopra i piedi', () => {
  const pose = isoPose({ x: 7, y: 2, z: -4 });
  close(pose.target.x, 7);
  close(pose.target.z, -4);
  close(pose.target.y, 2 + ISO_DEFAULTS.leadY);
  const other = isoPose({ x: 7, y: 2, z: -4 }, { distance: Number.NaN, elevation: Number.NaN });
  close(other.distance, ISO_DEFAULTS.distance);
  close(other.elevation, ISO_DEFAULTS.elevation);
});

/* ---------- inquadratura ortografica ---------- */

test('l’inquadratura ortografica segue l’aspetto della finestra senza deformare', () => {
  const wide = orthoFrame('due-d', 1.777);
  close(wide.height, ORTHO_FRAMES['due-d'].height, 1e-9);
  close(wide.width / wide.height, 1.777, 1e-9);
  // Telefono in verticale: senza il minimo di larghezza si vedrebbero dieci
  // unità di livello e cinquanta di cielo.
  const tall = orthoFrame('due-d', 0.5);
  assert.ok(tall.width >= ORTHO_FRAMES['due-d'].minWidth - 1e-9, `larghezza minima persa: ${tall.width}`);
  close(tall.width / tall.height, 0.5, 1e-9);
  // L'isometrica inquadra un po' di più: l'altezza si comprime nel disegno.
  assert.ok(orthoFrame('iso', 1.6).height > wide.height);
  // Un aspetto assurdo non produce una finestra assurda.
  for (const aspect of [0, -3, Number.NaN, 1e6]) {
    const frame = orthoFrame('due-d', aspect, 0);
    assert.ok(Number.isFinite(frame.halfWidth) && frame.halfWidth > 0, `finestra rotta con aspetto ${aspect}`);
    assert.ok(frame.halfHeight > 0, `altezza rotta con aspetto ${aspect}`);
  }
});

test('l’ingrandimento del personaggio scala l’inquadratura ortografica', () => {
  const normal = orthoFrame('due-d', 1.6, 1);
  const giant = orthoFrame('due-d', 1.6, 2);
  close(giant.height, normal.height * 2, 1e-9);
  // Id sconosciuto: si usa l'inquadratura della laterale, non un buco.
  close(orthoFrame('boh', 1.6).height, normal.height, 1e-9);
});

/* ---------- ingombro del livello ---------- */

test('l’ingombro del livello si legge dalle piattaforme, centro compreso', () => {
  const span = levelSpan([
    { x: -6, z: 0, w: 4, d: 2 },
    { x: 6, z: 20, w: 8, d: 4 },
  ]);
  close(span.minX, -8);
  close(span.maxX, 10);
  close(span.centerX, 1);
  close(span.halfSpanX, 9);
  close(span.minZ, -1);
  close(span.maxZ, 22);
  close(span.halfSpanZ, 11.5);
  // Misure negative o mancanti non fanno saltare il conto.
  const rough = levelSpan([{ x: 0, z: 0, w: -4, d: -2 }, { x: 4, z: 4 }]);
  close(rough.minX, -2);
  close(rough.maxX, 4);
  // Senza piattaforme: tutto a zero, non a NaN.
  assert.deepEqual(levelSpan([]), { minX: 0, maxX: 0, minZ: 0, maxZ: 0, centerX: 0, centerZ: 0, halfSpanX: 0, halfSpanZ: 0 });
  assert.deepEqual(levelSpan(undefined).centerX, 0);
});

/* ---------- portale ---------- */

test('il portale si gira verso la telecamera solo nelle viste tecniche', () => {
  const portal = { x: 0, z: 30 };
  assert.equal(portalYawFor('spalla', portal, { x: 0, z: 0 }), null);
  assert.equal(portalYawFor('alto', portal, { x: 0, z: 0 }), null);
  // Laterale: la telecamera sta a -X, quindi l'anello guarda verso -X.
  close(portalYawFor('due-d', portal, { x: -40, z: 30 }), -Math.PI / 2);
  // Isometrica: telecamera a +X e +Z, l'anello si mette a 45°.
  close(portalYawFor('iso', portal, { x: 40, z: 70 }), Math.PI / 4);
  // Portale e telecamera sullo stesso punto: non c'è una direzione, e non si
  // inventa un angolo.
  assert.equal(portalYawFor('iso', portal, { x: 0, z: 30 }), null);
  assert.equal(portalYawFor('iso', {}, {}), null);
});

/* ---------- le due tendine, con un DOM finto ---------- */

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
    this.style = {}; this.dataset = {}; this.parentNode = null; this.title = '';
    this.disabled = false; this.checked = false; this.value = '';
    this._textContent = ''; this.classList = new MockClassList(this);
  }
  set textContent(value) { this._textContent = String(value); this.children = []; }
  get textContent() { return this._textContent; }
  appendChild(node) { this.children.push(node); node.parentNode = this; return node; }
  replaceChildren(...nodes) { this.children = []; this._textContent = ''; nodes.forEach((node) => this.appendChild(node)); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); if (name === 'class') this.className = String(value); }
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
  querySelectorAll() { return []; },
  activeElement: null,
};

const { UI } = await import('./src/ui.js');
const ui = new UI();

test('le due tendine si riempiono con le quattro viste', () => {
  const filled = ui.renderCameraViews();
  assert.deepEqual(filled, ['btn-pause-camera-view', 'set-camera-view']);
  for (const id of filled) {
    const select = document.getElementById(id);
    assert.equal(select.children.length, 4, `${id}: ${select.children.length} voci`);
    assert.deepEqual(select.children.map((option) => option.value), ['spalla', 'alto', 'due-d', 'iso']);
    assert.deepEqual(select.children.map((option) => option.textContent), VIEW_MODES.map((view) => view.label));
  }
  // Riempite due volte non si duplicano: le voci si rifanno da capo.
  ui.renderCameraViews();
  assert.equal(document.getElementById('set-camera-view').children.length, 4);
});

test('scegliere una vista la scrive in tutte e due le tendine, con la sua nota', () => {
  assert.equal(ui.setCameraView('iso'), 'iso');
  for (const id of ['btn-pause-camera-view', 'set-camera-view']) {
    const select = document.getElementById(id);
    assert.equal(select.value, 'iso', `${id}: la scelta non è rimasta`);
    assert.equal(select.dataset.view, 'iso');
    assert.equal(select.getAttribute('title'), viewSpec('iso').label);
  }
  for (const id of ['pause-camera-view-note', 'set-camera-view-note']) {
    assert.equal(document.getElementById(id).textContent, viewSpec('iso').note, `${id}: nota sbagliata`);
  }
  // Una nota già pronta vince su quella della scheda: serve ai messaggi del gioco.
  ui.setCameraView('due-d', { note: 'Nota su misura' });
  assert.equal(document.getElementById('pause-camera-view-note').textContent, 'Nota su misura');
  // Id sconosciuto: si ricade su «spalla» invece di lasciare la tendina vuota.
  assert.equal(ui.setCameraView('sottosopra'), 'spalla');
  assert.equal(document.getElementById('set-camera-view').value, 'spalla');
});

test('fuori dalla vista da dietro la centratura si spegne e si blocca', () => {
  const box = document.getElementById('btn-pause-camera');
  const row = document.getElementById('pause-camera-row');
  // Dentro la vista da dietro: accesa, spuntata, modificabile.
  assert.equal(ui.setCameraSticky(true, true, false), true);
  assert.equal(box.checked, true);
  assert.equal(box.disabled, false);
  assert.equal(box.getAttribute('aria-checked'), 'true');
  assert.ok(row.classList.contains('active'));
  assert.equal(row.classList.contains('locked'), false);
  // Fuori: spenta e bloccata, ma la riga resta al suo posto e lo dice.
  assert.equal(ui.setCameraSticky(true, true, true), false);
  assert.equal(box.checked, false, 'la casella resta spuntata fuori dalla vista da dietro');
  assert.equal(box.disabled, true, 'la casella non si blocca');
  assert.ok(row.classList.contains('locked'), 'la riga non mostra di essere bloccata');
  assert.equal(row.classList.contains('active'), false);
  // La scelta salvata non si perde: tornando alla spalla torna com'era.
  assert.equal(ui.setCameraSticky(true, true, false), true);
  assert.equal(box.checked, true);
  assert.equal(box.disabled, false);
  assert.equal(row.classList.contains('locked'), false);
  // Nella pausa di un minigioco la riga si nasconde, come prima.
  ui.setCameraSticky(true, false, false);
  assert.ok(row.classList.contains('hidden'));
  ui.setCameraSticky(true, true, false);
  assert.equal(row.classList.contains('hidden'), false);
});

test('il foglio di stile veste la tendina e la riga bloccata', () => {
  const css = readFileSync(new URL('./src/style.css', import.meta.url), 'utf8');
  for (const selector of ['.pause-view {', '.pause-view-label {', '.pause-select, .settings-select {',
    '.pause-view-note {', '.pause-check.locked {', '.settings-field {', '.settings-label {']) {
    assert.ok(css.includes(selector), `manca lo stile ${selector}`);
  }
  // Il dito vuole quarantaquattro pixel: è la stessa misura delle caselle.
  const select = css.slice(css.indexOf('.pause-select, .settings-select {'));
  assert.ok(select.slice(0, 400).includes('min-height: 44px'), 'la tendina è più bassa del dito');
  assert.ok(select.slice(0, 400).includes('border-radius: var(--r-control)'), 'la tendina non usa il raggio dei controlli');
  assert.ok(select.slice(0, 400).includes('font-size: calc(12px + var(--text-boost))'), 'la tendina non cresce col resto del testo');
  // Bloccare la casella non deve spegnere anche la spiegazione: il perché resta
  // leggibile, si spegne solo il titolo.
  const locked = css.slice(css.indexOf('.pause-check.locked {'));
  assert.ok(locked.includes('.pause-check.locked .pause-check-title'), 'si spegne tutto il testo della riga');
});

/* ---------- i numeri della posa, e dove viene calcolata ---------- */

test('a trenta gradi la piastrella è due a uno', () => {
  // Con la pianta a 45° la pendenza con cui un asse di marcia scende sullo
  // schermo vale sen(elevazione): il 2:1 vuole 0,5, cioè trenta gradi esatti. I
  // 26,57° che si leggono nei manuali sono l'arcotangente di 0,5, un'altra
  // grandezza, e a quella quota il rapporto sarebbe 2,236:1.
  const slope = (elevation) => {
    const pose = isoPose({ x: 0, y: 0, z: 0 }, { elevation });
    const right = unit(cross(pose.forward, pose.up));
    const up = unit(cross(right, pose.forward));
    const axis = { x: 1, y: 0, z: 0 };
    return Math.abs(dot(axis, up) / dot(axis, right));
  };
  close(slope(Math.PI / 6), 0.5, 1e-9);
  assert.ok(slope(26.565 * Math.PI / 180) > 0.44, 'a 26,57° la piastrella sarebbe già 2:1');
  close(ISO_DEFAULTS.elevation, Math.PI / 6, 1e-12);
});

test('in verticale la cornice non si gonfia e il personaggio resta leggibile', () => {
  // Il minimo di larghezza alzava anche l'altezza, e il minimo agisce sulla
  // larghezza: a un aspetto di 0,46 con il minimo di trenta la cornice diventava
  // di 65,2 unità, con un gatto da 1,6 alto il 2,5 per cento dello schermo.
  // Questi sono i numeri che il README dichiara, quindi si controllano qui.
  const portrait = orthoFrame('due-d', 0.46);
  close(portrait.height, 12 / 0.46, 1e-9);
  assert.ok(portrait.height < 65.2 / 2, `cornice verticale troppo alta: ${portrait.height}`);
  close(portrait.width / portrait.height, 0.46, 1e-9);
  // L'isometrica ha una cornice sua, più alta di sei unità: a 0,46 misura 30,4.
  close(orthoFrame('iso', 0.46).height, 14 / 0.46, 1e-9);
  // Il personaggio: 1,6 unità sono il sei per cento nella laterale e il cinque e
  // tre nell'isometrica.
  const catFraction = 1.6 / portrait.height;
  close(catFraction, 1.6 / (12 / 0.46), 1e-12);
  assert.ok(catFraction > 0.06, `personaggio troppo piccolo in verticale: ${(catFraction * 100).toFixed(1)}%`);
  assert.ok(1.6 / orthoFrame('iso', 0.46).height > 0.05, 'personaggio troppo piccolo nell\'isometrica');
  // Il minimo entra in gioco solo sotto un aspetto di 0,545, e sopra quella
  // soglia l'altezza è quella nominale della vista.
  close(orthoFrame('due-d', 0.6).height, 22, 1e-9);
  assert.ok(orthoFrame('due-d', 0.5).height > 22, 'il minimo non alza più l\'altezza sotto la soglia');
  const landscape = orthoFrame('due-d', 2.16);
  assert.ok(landscape.height < portrait.height, 'la verticale non deve essere più larga della orizzontale');
});

test('la posa ortografica si calcola anche fuori dal gioco, e la nebbia vive nel livello', () => {
  const code = readFileSync(new URL('./src/main/camera.js', import.meta.url), 'utf8');
  // La posa sta in una funzione sola, usata dal gioco e dal disegno di pausa,
  // salvataggi e schermate di fine livello: era la causa per cui cambiare
  // visuale dalla tendina non si vedeva e il ridimensionamento deformava.
  assert.match(code, /function poseOrthoCamera\(drift = 0\)/);
  assert.match(code, /if \(ortho && g\.state !== 'play'\) poseOrthoCamera\(/);
  const body = code.slice(code.indexOf('function poseOrthoCamera'), code.indexOf('function drawCamera'));
  for (const step of ['applyOrthoFrame(', 'orientPortals(orthoCamera)', 'lookAt(']) {
    assert.ok(body.includes(step), `la posa non fa ${step}`);
  }
  // La nebbia non si parcheggia più: la verità è quella del livello.
  assert.equal(code.includes('parkedFog'), false, 'la nebbia torna a essere parcheggiata');
  assert.ok(code.includes("const wanted = ortho ? null : (g.worldFog || null)"), 'la nebbia non legge g.worldFog');
  for (const file of ['level', 'waves', 'daily', 'bossrush', 'duel']) {
    const src = readFileSync(new URL(`./src/main/${file}.js`, import.meta.url), 'utf8');
    assert.ok(src.includes('g.worldFog = new THREE.Fog('), `${file}.js non deposita la nebbia in g.worldFog`);
  }
  // Il segnaposto del personaggio: sopra ogni cosa, solo nelle viste tecniche.
  assert.ok(code.includes('depthTest: false'), 'il segnaposto non passa sopra i prop');
  assert.ok(code.includes('locator.visible = ortho'), 'il segnaposto non si spegne nelle viste 3D');
  // Il mirino, nelle viste tecniche, sta sul primo tratto della traiettoria.
  assert.ok(code.includes('{ distance: 3.2 }'), 'il mirino resta a dieci unità anche in ortografica');
  // Il tremolio dei colpi viaggia sugli assi dello schermo, non su quelli del
  // mondo: nell'isometrica destra e alto sono diagonali, quindi un salto scritto
  // su X, Y o Z arrivava di traverso.
  assert.ok(code.includes('addScaledVector(right,'), 'il tremolio non usa la destra della posa');
  assert.ok(code.includes('addScaledVector(up,'), 'il tremolio non usa l\'alto della posa');
  assert.equal(code.includes('orthoCamera.position.z += ('), false, 'il tremolio torna su un asse del mondo');
});

console.log(`\n${passed} test sulle quattro visuali passati.`);
