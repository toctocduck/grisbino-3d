import assert from 'node:assert/strict';
import {
  PLATE_WIDTH, PLATE_HEIGHT, PLATE_MAX_WIDTH, PLATE_SCALE, PLATE_MAX_DISTANCE, PLATE_SUPERSAMPLE,
  PLATE_NAME_MAX, PLATE_FONT, PLATE_MIN_FONT, PLATE_COMPACT_WIDTH, PLATE_BAR_HEIGHT,
  hpRatio, hpColor, plateName, plateKey, plateVisible, drawPlate, Nameplates,
  plateWidthFor, plateWidthForText, plateScaleFor, plateFontSize,
} from './src/labels.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

function fakeContext(withMeasure = false) {
  const calls = [];
  const record = (name) => (...args) => calls.push({ name, args });
  const context = {
    calls,
    state: { font: '10px sans-serif' },
    clearRect: record('clearRect'), fillRect: record('fillRect'), strokeRect: record('strokeRect'),
    fillText: record('fillText'), strokeText: record('strokeText'),
    set font(value) { context.state.font = value; calls.push({ name: 'font', args: [value] }); },
    get font() { return context.state.font; },
    set fillStyle(value) { calls.push({ name: 'fillStyle', args: [value] }); },
    set strokeStyle(value) { calls.push({ name: 'strokeStyle', args: [value] }); },
    set lineWidth(value) { calls.push({ name: 'lineWidth', args: [value] }); },
    set lineJoin(value) { calls.push({ name: 'lineJoin', args: [value] }); },
    set textAlign(value) { calls.push({ name: 'textAlign', args: [value] }); },
    set textBaseline(value) { calls.push({ name: 'textBaseline', args: [value] }); },
  };
  if (withMeasure) {
    // Silkscreen è un pixel font quasi monospaziato: 0,62 caratteri per corpo.
    context.measureText = (text) => {
      const size = Number(/(\d+(?:\.\d+)?)px/.exec(context.state.font)?.[1]) || 0;
      return { width: String(text ?? '').length * size * 0.62 };
    };
  }
  return context;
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

test('i nomi veri restano interi, i puntini solo oltre il limite di sicurezza', () => {
  assert.equal(plateName('Grisbino'), 'Grisbino');
  assert.equal(plateName('  Tom  '), 'Tom');
  assert.equal(plateName(''), '???');
  assert.equal(plateName(null), '???');
  // Il nome più lungo del gioco: trentatré caratteri, prima tagliato a sedici.
  const longest = 'Il Campione delle Quattro Ganasce';
  assert.equal(plateName(longest), longest);
  assert.equal(plateName(longest).includes('…'), false);
  assert.equal(plateName('Il Capobanda del Gattone'), 'Il Capobanda del Gattone');
  const absurd = 'x'.repeat(PLATE_NAME_MAX + 10);
  assert.equal(plateName(absurd).length, PLATE_NAME_MAX);
  assert.ok(plateName(absurd).endsWith('…'));
});

test('tessera elastica: si allarga per il nome, mai oltre il tetto', () => {
  assert.equal(plateWidthFor(0), PLATE_WIDTH);
  assert.equal(plateWidthFor(-5), PLATE_WIDTH);
  assert.equal(plateWidthFor(20), PLATE_WIDTH);
  assert.equal(plateWidthFor('x'), PLATE_WIDTH);
  const wide = plateWidthFor(300);
  assert.ok(wide > PLATE_WIDTH && wide <= PLATE_MAX_WIDTH);
  assert.equal(plateWidthFor(10000), PLATE_MAX_WIDTH);
  // Lo sprite cresce in larghezza e resta alto uguale: il 4:1 non si deforma.
  const scale = plateScaleFor(PLATE_WIDTH * 2);
  assert.equal(scale.x, PLATE_SCALE.x * 2);
  assert.equal(scale.y, PLATE_SCALE.y);
  assert.deepEqual(plateScaleFor(0), { x: PLATE_SCALE.x, y: PLATE_SCALE.y });
  assert.deepEqual(plateScaleFor(PLATE_WIDTH), { x: PLATE_SCALE.x, y: PLATE_SCALE.y });
});

test('larghezza dallo stato: nome corto sulla base, nome lungo più larga', () => {
  const measure = (text, size) => String(text ?? '').length * size * 0.62;
  assert.equal(plateWidthForText(measure, { name: 'Tom' }), PLATE_WIDTH);
  const wide = plateWidthForText(measure, { name: 'Il Campione delle Quattro Ganasce' });
  assert.ok(wide > PLATE_WIDTH, 'il nome lungo deve allargare la tessera');
  assert.ok(wide <= PLATE_MAX_WIDTH);
  // Anche la nota conta: un amico non deve avere il testo dello stato tagliato.
  const note = plateWidthForText(measure, { name: 'Tom', note: 'in gabbia' });
  assert.equal(note, PLATE_WIDTH);
  assert.equal(plateWidthForText(null, { name: 'Tom' }), PLATE_WIDTH);
});

test('corpo del nome: scende solo se serve, mai sotto il minimo', () => {
  const measure = (size) => 33 * size * 0.62;
  // 33 caratteri a 448 di tessera: 404 px utili, quindi un corpo più piccolo di 22.
  const size = plateFontSize(measure, 'x'.repeat(33), PLATE_MAX_WIDTH);
  assert.ok(size < PLATE_FONT && size >= PLATE_MIN_FONT, `corpo inatteso: ${size}`);
  assert.equal(plateFontSize((s) => 3 * s, 'Tom', PLATE_WIDTH), PLATE_FONT);
  assert.equal(plateFontSize((s) => 99 * s, 'x'.repeat(200), PLATE_MAX_WIDTH), PLATE_MIN_FONT);
  assert.equal(plateFontSize(null, 'Tom', PLATE_WIDTH), PLATE_FONT);
  assert.equal(plateFontSize((s) => 3 * s, '', PLATE_WIDTH), PLATE_FONT);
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

test('disegno su tessera larga: nome centrato e barra più lunga', () => {
  const context = fakeContext(true);
  drawPlate(context, { name: 'Il Campione delle Quattro Ganasce', hp: 4, hpMax: 8 }, 400);
  const text = context.calls.find((call) => call.name === 'fillText');
  assert.equal(text.args[0], 'Il Campione delle Quattro Ganasce');
  assert.equal(text.args[1], 200, 'il nome resta al centro della tessera larga');
  const bars = context.calls.filter((call) => call.name === 'fillRect' && call.args[1] === 42);
  assert.ok(bars.some((call) => Math.round(call.args[2]) === Math.round((400 - 48) * 0.5)), 'barra al 50% su 400');
  // Oltre il tetto non si va: il canvas resta quello massimo.
  const clamped = fakeContext(true);
  drawPlate(clamped, { name: 'Tom' }, 4000);
  const centered = clamped.calls.find((call) => call.name === 'fillText');
  assert.equal(centered.args[1], PLATE_MAX_WIDTH / 2);
  // Il nome più lungo del gioco entra nella tessera massima senza essere accorciato.
  assert.equal(clamped.calls.some((call) => call.name === 'fillText' && call.args[0].includes('…')), false);
});

test('senza nome la tessera è compatta, senza testo e con la barra al centro', () => {
  const context = fakeContext();
  drawPlate(context, { names: false, name: 'Grisbino', hp: 1, hpMax: 4 });
  assert.equal(context.calls.some((call) => call.name === 'fillText'), false, 'nessun nome disegnato');
  assert.equal(context.calls.some((call) => call.name === 'strokeText'), false, 'nemmeno il contorno');
  // La tessera resta 4:1 ma larga la metà: sopra la testa non è un mattone.
  const background = context.calls.find((call) => call.name === 'fillRect' && call.args[1] === 2);
  assert.equal(background.args[2], PLATE_COMPACT_WIDTH - 4);
  const y = (PLATE_HEIGHT - PLATE_BAR_HEIGHT) / 2;
  const bars = context.calls.filter((call) => call.name === 'fillRect' && call.args[1] === y);
  const inner = PLATE_COMPACT_WIDTH - 32;
  assert.ok(bars.some((call) => Math.round(call.args[2]) === Math.round(inner * 0.25)), 'barra al 25%, centrata');
  // Nessuna vita: non c'è niente da mostrare, ma nemmeno un errore.
  const empty = fakeContext();
  drawPlate(empty, { names: false, name: 'Tom', hp: null });
  assert.equal(empty.calls.some((call) => call.name === 'fillRect' && call.args[1] === y), false);
  // La tessera normale continua a disegnare il nome: il default non cambia.
  const named = fakeContext();
  drawPlate(named, { name: 'Tom', hp: 3, hpMax: 3 });
  assert.ok(named.calls.some((call) => call.name === 'fillText' && call.args[0] === 'Tom'));
});

test('la chiave separa il cartellino con nome da quello anonimo', () => {
  const named = plateKey({ name: 'Grisbino', hp: 3, hpMax: 3 });
  const anon = plateKey({ names: false, name: 'Grisbino', hp: 3, hpMax: 3 });
  assert.notEqual(named, anon, 'due disegni diversi, due chiavi');
  assert.equal(anon, plateKey({ names: false, name: 'Grisbino', hp: 3, hpMax: 3 }));
});

test('cartellini: hideNames toglie il testo e lascia la barra', () => {
  const created = [];
  const plates = new Nameplates({ createPlate: () => { const plate = fakePlate(); created.push(plate); return plate; } });
  const player = { x: 0, y: 0, z: 0 };
  plates.track({ name: 'Grisbino', position: () => player, state: () => ({ name: 'Grisbino', hp: 2, hpMax: 3 }) });
  const camera = { position: { x: 0, y: 20, z: 0 } };
  plates.update(camera, true, { hideNames: true });
  assert.equal(created[0].state.names, false, 'la barra resta, il nome no');
  assert.equal(created[0].state.hp, 2, 'la vita continua ad arrivare');
  assert.equal(plates.hideNames, true);
  plates.update(camera, true);
  assert.equal(created[0].state.names, true, 'tornando dietro le spalle il nome riappare');
  assert.equal(plates.hideNames, false);
  // Un aggiornamento senza opzioni non deve lasciare la modalità appesa.
  plates.update(camera, true, {});
  assert.equal(created[0].state.names, true);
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
