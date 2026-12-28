// Dettagli dipinti nella texture dell'oggetto, mai mesh appoggiate sopra.
//
// Qui si finge un canvas 2D e si registra cosa viene disegnato: fori del flauto,
// corde e tasti della chitarra devono finire dentro il disegno dell'oggetto.
// Senza canvas (Node puro) il materiale resta pieno ma dichiara lo stesso il
// dettaglio in `userData.paint`, così il modello si costruisce comunque.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  paintedMat, drawFluteHoles, drawGuitarBoard, drawPoviaGuitar, drawKeyboardKeys,
  drawHarmonicaSlots, buildWeaponProp,
} from './src/models.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

// Canvas finto: ogni chiamata di disegno lascia una traccia con lo stile usato.
function fakeCanvas() {
  const calls = [];
  const context = {
    fillStyle: '#000000',
    fillRect: (x, y, w, h) => calls.push({ op: 'rect', x, y, w, h, fill: context.fillStyle }),
    beginPath: () => calls.push({ op: 'begin' }),
    ellipse: (x, y, rx, ry) => calls.push({ op: 'ellipse', x, y, rx, ry, fill: context.fillStyle }),
    fill: () => calls.push({ op: 'fill', fill: context.fillStyle }),
  };
  const canvas = { width: 0, height: 0, getContext: (kind) => (kind === '2d' ? context : null), calls };
  return canvas;
}
function withCanvas(callback) {
  let last = null;
  globalThis.document = {
    createElement: (tag) => {
      assert.equal(tag, 'canvas');
      last = fakeCanvas();
      return last;
    },
  };
  try {
    callback(() => last);
  } finally {
    delete globalThis.document;
  }
}

withCanvas((canvasOf) => {
  test('paintedMat dipinge lo sfondo col colore dell’oggetto e mette la mappa', () => {
    const material = paintedMat('prova-sfondo', 0x123456, (context, w, h) => {
      context.fillStyle = '#ffffff';
      context.fillRect(2, 2, w - 4, h - 4);
    });
    assert.ok(material.map, 'il materiale deve avere una texture');
    assert.equal(material.map.image, canvasOf(), 'la texture è il canvas appena disegnato');
    assert.equal(material.map.magFilter, THREE.NearestFilter, 'pixel netti, stile PSX');
    assert.equal(material.userData.paint.key, 'paint:prova-sfondo');
    assert.equal(material.userData.paint.color, 0x123456);
    const [background, detail] = canvasOf().calls;
    assert.deepEqual(background, { op: 'rect', x: 0, y: 0, w: 64, h: 64, fill: '#123456' });
    assert.equal(detail.fill, '#ffffff');
  });

  test('i fori del flauto sono disegnati in fila, doppi sul bordo del canvas', () => {
    paintedMat('prova-flauto', 0xe8e0c8, drawFluteHoles(0));
    const calls = canvasOf().calls;
    const holes = calls.filter((call) => call.op === 'ellipse');
    assert.equal(holes.length, 10, 'cinque fori per due lati: il canvas si chiude in tondo');
    assert.equal(new Set(holes.map((hole) => hole.y)).size, 5, 'cinque quote distinte');
    const xs = holes.map((hole) => hole.x);
    assert.equal(Math.max(...xs), 64, 'un giro di fori sul bordo destro');
    assert.ok(holes.every((hole) => hole.ry > hole.rx), 'fori ovali, non tondi');
    const notch = calls.filter((call) => call.op === 'rect' && call.h < 4);
    assert.equal(notch.length, 2, 'tacca della bocca sui due bordi');
  });

  test('la tavola della chitarra ha sei corde e sei tasti dipinti', () => {
    paintedMat('prova-chitarra', 0x2a1a12, drawGuitarBoard, [64, 512]);
    const calls = canvasOf().calls;
    assert.deepEqual(calls[0], { op: 'rect', x: 0, y: 0, w: 64, h: 512, fill: '#2a1a12' });
    const strings = calls.filter((call) => call.op === 'rect' && call.h === 512 && call.w < 64);
    assert.equal(strings.length, 6, 'sei corde da cima a fondo');
    assert.ok(strings.every((cord) => cord.w >= 1 && cord.w <= 6), 'corde sottili, non assi');
    assert.equal(new Set(strings.map((cord) => cord.x)).size, 6, 'ogni corda a una x diversa');
    const frets = calls.filter((call) => call.op === 'rect' && call.h < 512 && call.w >= 40);
    assert.equal(frets.length, 6, 'sei tasti in orizzontale');
    assert.ok(frets.every((fret) => fret.y > 0 && fret.y < 512), 'tasti dentro la tavola');
  });

  test('la cassa di Povia ha buca e quattro corde dipinte', () => {
    paintedMat('prova-povia', 0xd8a25a, drawPoviaGuitar, [128, 128]);
    const calls = canvasOf().calls;
    const hole = calls.filter((call) => call.op === 'ellipse');
    assert.equal(hole.length, 1, 'una buca sola, tonda');
    assert.equal(hole[0].rx, hole[0].ry, 'buca rotonda, non ovale');
    const strings = calls.filter((call) => call.op === 'rect' && call.h > 100 && call.w < 5);
    assert.equal(strings.length, 4, 'quattro corde lungo la cassa');
    const bridge = calls.filter((call) => call.op === 'rect' && call.w > 30 && call.w < 60 && call.h < 10);
    assert.equal(bridge.length, 1, 'ponte sotto la buca');
  });

  test('i tasti del piano sono bianchi e neri dipinti sul coperchio', () => {
    paintedMat('prova-tasti', 0x29252a, drawKeyboardKeys, [192, 96]);
    const calls = canvasOf().calls;
    const white = calls.filter((call) => call.op === 'rect' && call.fill === '#f4f0e8');
    const black = calls.filter((call) => call.op === 'rect' && call.fill === '#1a1a1e');
    assert.equal(white.length, 6, 'sei tasti bianchi');
    assert.equal(black.length, 5, 'cinque neri fra i bianchi');
    assert.ok(white.every((key) => key.h === 96), 'i bianchi corrono per tutta la profondità');
    assert.ok(black.every((key) => key.h < 96), 'i neri sono più corti');
  });

  test('le feritoie dell’armonica sono quattro rettangoli sulla piastra', () => {
    paintedMat('prova-armonica', 0xb8b8c0, drawHarmonicaSlots, [128, 32]);
    const slots = canvasOf().calls.filter((call) => call.op === 'rect' && call.fill === '#3a3a3a');
    assert.equal(slots.length, 4);
    assert.equal(new Set(slots.map((slot) => slot.x)).size, 4, 'in fila, mai sovrapposte');
  });

  test('la stessa chiave restituisce lo stesso materiale, senza ridisegnare', () => {
    const first = paintedMat('prova-cache', 0xff0000, () => {});
    const drawnOnce = canvasOf().calls.length;
    const second = paintedMat('prova-cache', 0xff0000, () => {});
    assert.equal(second, first, 'materiale condiviso: niente texture doppie');
    assert.equal(canvasOf().calls.length, drawnOnce, 'il disegno non viene rifatto');
  });
});

test('i prop degli strumenti non portano più dettagli 3D appoggiati', () => {
  const meshesOf = (root) => { const list = []; root.traverse((o) => { if (o.isMesh) list.push(o); }); return list; };
  const paintOf = (mesh) => mesh.material?.userData?.paint?.key ?? null;
  const keys = meshesOf(buildWeaponProp('keys', 0xffd23a));
  assert.equal(keys.length, 1, 'il piano è una cassa sola');
  assert.equal(paintOf(keys[0]), 'paint:keyboard-keys');
  const harmonica = meshesOf(buildWeaponProp('harmonica', 0xffd23a));
  assert.equal(harmonica.length, 1, 'l’armonica è una piastra sola');
  assert.equal(paintOf(harmonica[0]), 'paint:harmonica-slots');
  const flute = meshesOf(buildWeaponProp('flute', 0xffd23a));
  assert.equal(flute.length, 1, 'il flauto è una canna sola');
  assert.equal(paintOf(flute[0]), 'paint:flute-holes-top');
});

test('senza canvas resta il colore pieno, ma il dettaglio è dichiarato', () => {
  assert.equal(typeof globalThis.document, 'undefined');
  const material = paintedMat('prova-ripiego', 0x2a1a12, drawGuitarBoard, [64, 512]);
  assert.equal(material.map, undefined, 'niente texture senza canvas');
  assert.equal(material.color.getHex(), 0x2a1a12);
  assert.equal(material.userData.paint.key, 'paint:prova-ripiego');
  assert.equal(material.userData.paint.pending, true, 'texture ancora da costruire');
  const again = paintedMat('prova-ripiego', 0x2a1a12, drawGuitarBoard, [64, 512]);
  assert.notEqual(again, material, 'il ripiego non entra in cache: un browser può ancora dipingere');
});

console.log(`# ${passed} test dei dettagli dipinti`);
