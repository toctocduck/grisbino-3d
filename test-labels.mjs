import assert from 'node:assert/strict';
import {
  PLATE_WIDTH, PLATE_HEIGHT, PLATE_SCALE, PLATE_MAX_DISTANCE, PLATE_SUPERSAMPLE,
  hpRatio, hpColor, plateName, plateKey, plateVisible, drawPlate, Nameplates,
} from './src/labels.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

function fakeContext() {
  const calls = [];
  const record = (name) => (...args) => calls.push({ name, args });
  return {
    calls,
    clearRect: record('clearRect'), fillRect: record('fillRect'), strokeRect: record('strokeRect'),
    fillText: record('fillText'), strokeText: record('strokeText'),
    set font(value) { calls.push({ name: 'font', args: [value] }); },
    set fillStyle(value) { calls.push({ name: 'fillStyle', args: [value] }); },
    set strokeStyle(value) { calls.push({ name: 'strokeStyle', args: [value] }); },
    set lineWidth(value) { calls.push({ name: 'lineWidth', args: [value] }); },
    set lineJoin(value) { calls.push({ name: 'lineJoin', args: [value] }); },
    set textAlign(value) { calls.push({ name: 'textAlign', args: [value] }); },
    set textBaseline(value) { calls.push({ name: 'textBaseline', args: [value] }); },
  };
}

function fakePlate() {
  return {
    sprite: { visible: true, position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } } },
    state: null, disposed: false,
    set(state) { this.state = state; },
    dispose() { this.disposed = true; },
  };
}

const scene = () => {
  const added = [];
  return { added, add(object) { added.push(object); object.parent = this; }, remove(object) { const i = added.indexOf(object); if (i >= 0) added.splice(i, 1); } };
};

test('rapporto vita: limitato fra 0 e 1 e robusto ai dati sporchi', () => {
  assert.equal(hpRatio(3, 3), 1);
  assert.equal(hpRatio(0, 3), 0);
  assert.equal(hpRatio(2, 4), 0.5);
  assert.equal(hpRatio(9, 4), 1);
  assert.equal(hpRatio(-2, 4), 0);
  assert.equal(hpRatio(2, 0), 1);
  assert.equal(hpRatio('x', 4), 1);
});

test('colore barra: verde, giallo, rosso', () => {
  assert.equal(hpColor(1), '#4ac85a');
  assert.equal(hpColor(0.7), '#4ac85a');
  assert.equal(hpColor(0.6), '#e8c23a');
  assert.equal(hpColor(0.34), '#e8c23a');
  assert.equal(hpColor(0.2), '#d83a3a');
  assert.equal(hpColor(0), '#d83a3a');
});

test('nomi lunghi accorciati, nomi vuoti sostituiti', () => {
  assert.equal(plateName('Grisbino'), 'Grisbino');
  assert.equal(plateName('  Tom  '), 'Tom');
  assert.equal(plateName(''), '???');
  assert.equal(plateName(null), '???');
  assert.equal(plateName('Il Capobanda del Gattone').length, 16);
  assert.ok(plateName('Il Capobanda del Gattone').endsWith('…'));
});

test('chiave del cartellino cambia solo quando cambia lo stato', () => {
  const key = plateKey({ name: 'Grisbino', hp: 3, hpMax: 3 });
  assert.equal(key, plateKey({ name: 'Grisbino', hp: 3, hpMax: 3 }));
  assert.notEqual(key, plateKey({ name: 'Grisbino', hp: 2, hpMax: 3 }));
  assert.notEqual(plateKey({ name: 'Tom', note: 'in gabbia' }), plateKey({ name: 'Tom', note: 'libero' }));
});

test('visibilità del cartellino: attivo, vivo, entro la distanza', () => {
  assert.equal(plateVisible({}), true);
  assert.equal(plateVisible({ active: false }), false);
  assert.equal(plateVisible({ dead: true }), false);
  assert.equal(plateVisible({ distance: PLATE_MAX_DISTANCE }), true);
  assert.equal(plateVisible({ distance: PLATE_MAX_DISTANCE + 0.1 }), false);
  assert.equal(plateVisible({ distance: 100, maxDistance: 200 }), true);
});

test('disegno: nome centrato e barra proporzionale alla vita', () => {
  const context = fakeContext();
  drawPlate(context, { name: 'Grisbino', hp: 1, hpMax: 4 });
  const texts = context.calls.filter((call) => call.name === 'fillText');
  assert.equal(texts[0].args[0], 'Grisbino');
  const bars = context.calls.filter((call) => call.name === 'fillRect' && call.args[1] === 42);
  const width = PLATE_WIDTH - 48;
  assert.ok(bars.some((call) => Math.round(call.args[2]) === Math.round(width * 0.25)), 'barra al 25%');
  assert.ok(context.calls.some((call) => call.name === 'strokeText' && call.args[0] === 'Grisbino'), 'contorno del nome');

  const full = fakeContext();
  drawPlate(full, { name: 'Tom', hp: 3, hpMax: 3 });
  assert.ok(full.calls.some((call) => call.name === 'fillStyle' && call.args[0] === '#4ac85a'));

  const note = fakeContext();
  drawPlate(note, { name: 'Tom', hp: null, note: 'in gabbia' });
  assert.ok(note.calls.some((call) => call.name === 'fillText' && call.args[0] === 'in gabbia'));
  assert.ok(!note.calls.some((call) => call.name === 'fillRect' && call.args[1] === 42), 'senza vita niente barra');
  assert.equal(PLATE_HEIGHT, 64);
  // Le lettere hanno il doppio dei texel: il nome resta leggibile da lontano.
  assert.equal(PLATE_SUPERSAMPLE, 2);
  assert.ok(PLATE_SCALE.x > PLATE_SCALE.y);
});

test('cartellini: posizione sopra la testa e stato aggiornato', () => {
  const plateScene = scene();
  const created = [];
  const plates = new Nameplates({ scene: plateScene, createPlate: () => { const plate = fakePlate(); created.push(plate); return plate; } });
  const player = { x: 1, y: 2, z: 3, hp: 3, hpMax: 3 };
  plates.track({
    name: 'Grisbino', offset: 2.2,
    position: () => player,
    state: () => ({ name: 'Grisbino', hp: player.hp, hpMax: player.hpMax }),
  });
  assert.equal(plateScene.added.length, 1);
  const camera = { position: { x: 0, y: 0, z: 0 } };
  plates.update(camera, true);
  assert.equal(created[0].sprite.visible, true);
  assert.deepEqual([created[0].sprite.position.x, created[0].sprite.position.y, created[0].sprite.position.z], [1, 4.2, 3]);
  assert.equal(created[0].state.name, 'Grisbino');
  assert.equal(created[0].state.hp, 3);

  player.hp = 1;
  plates.update(camera, true);
  assert.equal(created[0].state.hp, 1, 'la barra segue i danni');

  plates.update(camera, false);
  assert.equal(created[0].sprite.visible, false, 'nascosti fuori dal gioco');
});

test('cartellini: morti e lontani non si vedono', () => {
  const created = [];
  const plates = new Nameplates({ createPlate: () => { const plate = fakePlate(); created.push(plate); return plate; } });
  let dead = false;
  plates.track({ name: 'Guardia', maxDistance: 10, position: () => ({ x: 0, y: 0, z: 8 }), state: () => ({ name: 'Guardia', hp: 1, hpMax: 1, dead }) });
  const camera = { position: { x: 0, y: 0, z: 0 } };
  plates.update(camera, true);
  assert.equal(created[0].sprite.visible, true);
  dead = true;
  plates.update(camera, true);
  assert.equal(created[0].sprite.visible, false);
  dead = false;
  created[0].sprite.visible = true;
  plates.update({ position: { x: 0, y: 0, z: 40 } }, true);
  assert.equal(created[0].sprite.visible, false, 'oltre la distanza massima');
});

test('cartellini: i morti con removeOnDeath spariscono dalla lista', () => {
  const created = [];
  const plates = new Nameplates({ createPlate: () => { const plate = fakePlate(); created.push(plate); return plate; } });
  let dead = false;
  plates.track({ name: 'Guardia', removeOnDeath: true, position: () => ({ x: 0, y: 0, z: 0 }), state: () => ({ name: 'Guardia', hp: 1, hpMax: 1, dead }) });
  plates.track({ name: 'Grisbino', position: () => ({ x: 0, y: 0, z: 0 }), state: () => ({ name: 'Grisbino', hp: 1, hpMax: 3, dead: false }) });
  const camera = { position: { x: 0, y: 0, z: 0 } };
  plates.update(camera, true);
  assert.equal(plates.entries.length, 2);
  dead = true;
  plates.update(camera, true);
  assert.equal(plates.entries.length, 1, 'resta solo Grisbino');
  assert.ok(created[0].disposed);
  assert.equal(created[1].sprite.visible, true);
});

test('cartellini: posizione assente non fa esplodere il loop', () => {
  const created = [];
  const plates = new Nameplates({ createPlate: () => { const plate = fakePlate(); created.push(plate); return plate; } });
  plates.track({ name: 'Spettro', position: () => null, state: () => ({ name: 'Spettro' }) });
  plates.update({ position: { x: 0, y: 0, z: 0 } }, true);
  assert.equal(created[0].sprite.visible, false);
});

test('cartellini: clear libera tutte le tessere', () => {
  const plateScene = scene();
  const created = [];
  const plates = new Nameplates({ scene: plateScene, createPlate: () => { const plate = fakePlate(); created.push(plate); return plate; } });
  plates.track({ position: () => ({ x: 0, y: 0, z: 0 }) });
  plates.track({ position: () => ({ x: 1, y: 0, z: 0 }) });
  assert.equal(plateScene.added.length, 2);
  assert.equal(plates.entries.length, 2);
  plates.clear();
  assert.equal(plates.entries.length, 0);
  assert.ok(created.every((plate) => plate.disposed));
  assert.equal(plates.track({ name: 'senza posizione' }), null);
});

console.log(`\n${passed} test sui cartellini superati.`);
