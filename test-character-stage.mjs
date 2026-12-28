// Il palco del personaggio in evidenza: il modello che si guarda e si gira.
//
// La ricetta è quella della skill di selezione dei personaggi (MengTo/Skills,
// build-3d-character-selector): un solo contesto, il modello ricostruito solo al
// cambio scheda, il disegno alla densità dello schermo con un tetto, i quattro
// lati da controllare, il giro che ubbidisce al dito e alla tastiera e il giro
// lento che riparte solo dopo la quiete. Qui si prova ognuno di quei punti senza
// un browser vero: i pixel non si guardano, si guarda cosa il palco fa.
import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';
import { install } from './test-dom.mjs';
import {
  CharacterStage, STAGE_BASE_YAW, STAGE_FPS, STAGE_HEIGHT, STAGE_IDLE, STAGE_RESUME, STAGE_TURN,
  STAGE_WIDTH,
} from './src/character-stage.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };
const read = (path) => readAll(new URL(path, import.meta.url));

install();

const GRISBINO = { name: 'Grisbino', color: 0x8d939c, boss: null };
const JOE = { name: 'Alex', color: 0x2a2f3a, boss: null };
const BOSS = { name: 'AntiRazzoPupazzo', color: 0xc0392b, boss: { kind: 'magnate', name: 'AntiRazzoPupazzo', color: 0xc0392b } };

/** Un palco pronto, con la sua tela come la pagina la dà. */
function stageWith(dpr = 1) {
  const stage = new CharacterStage({ dpr });
  const canvas = document.createElement('canvas');
  const attached = stage.attach(canvas);
  return { stage, canvas, attached };
}

test('la tela è alla densità dello schermo, con il tetto di due', () => {
  const one = stageWith(1);
  assert.equal(one.attached, true, 'il palco non si è montato');
  assert.equal(one.canvas.width, STAGE_WIDTH);
  assert.equal(one.canvas.height, STAGE_HEIGHT);
  const two = stageWith(2);
  assert.equal(two.canvas.width, STAGE_WIDTH * 2, 'a due densità il disegno resta piccolo');
  assert.equal(two.canvas.height, STAGE_HEIGHT * 2);
  assert.equal(two.stage.dpr, 2);
  // Oltre il due non si va: quattro volte i pixel non servono a nessuno.
  assert.equal(new CharacterStage({ dpr: 3.4 }).dpr, 2);
  assert.equal(new CharacterStage({ dpr: 0.4 }).dpr, 1);
});

test('il primo personaggio si disegna e torna la tela', () => {
  const { stage, canvas } = stageWith();
  assert.equal(stage.card, null, 'il palco parte con un personaggio in scena');
  const painted = stage.show(GRISBINO);
  assert.equal(painted, canvas, 'il disegno non torna');
  assert.equal(stage.card, GRISBINO);
  assert.equal(stage.paints, 1);
});

test('lo stesso personaggio non si ricostruisce a ogni disegno', () => {
  const { stage } = stageWith();
  stage.show(GRISBINO);
  const model = stage.model;
  const inScene = stage.scene.children.length;
  stage.show(GRISBINO);
  assert.equal(stage.model, model, 'il modello è stato rifatto');
  assert.equal(stage.scene.children.length, inScene, 'la scena è cresciuta');
  assert.equal(stage.paints, 2, 'la seconda volta non ha disegnato');
  // Cambio scheda: modello nuovo, e il giro riparte da capo.
  stage.turnBy(1);
  const turned = stage.yaw;
  stage.show(JOE);
  assert.notEqual(stage.model, model, 'il modello vecchio è rimasto in scena');
  assert.equal(stage.yaw, 0, 'il giro non è ripartito da capo');
  assert.notEqual(turned, 0);
});

test('la tela si pulisce prima di ogni copia: i personaggi non si accatastano', () => {
  // Il render ha lo sfondo trasparente e la copia è in source-over: senza la
  // pulizia i pixel vuoti lasciano intatto il disegno precedente, e il riquadro
  // diventa un mucchio di avatar uno sopra l'altro.
  const { stage, canvas } = stageWith();
  const calls = [];
  stage.ctx = {
    canvas,
    clearRect: () => calls.push('clear'),
    drawImage: () => calls.push('draw'),
  };
  stage.show(GRISBINO);
  stage.show(JOE);
  stage.show(BOSS);
  assert.deepEqual(calls, ['clear', 'draw', 'clear', 'draw', 'clear', 'draw'], 'la copia non è preceduta dalla pulizia');
  // Un contesto senza `clearRect` (test, browser strani) non deve rompere il disegno.
  const only = [];
  stage.ctx = { canvas, drawImage: () => only.push('draw') };
  assert.equal(stage.show(GRISBINO), canvas, 'senza clearRect il disegno si è fermato');
  assert.deepEqual(only, ['draw']);
  const code = read('./src/character-stage.js');
  assert.ok(code.indexOf('clearRect') < code.indexOf('ctx.drawImage'), 'la pulizia arriva dopo la copia');
});

test('un boss ha il suo modello e la sua inquadratura', () => {
  const { stage } = stageWith();
  stage.show(BOSS);
  const bossModel = stage.model;
  const frame = stage.applyFrame(true);
  stage.show(GRISBINO);
  stage.show(BOSS);
  assert.notEqual(stage.model, bossModel, 'il boss non si ricostruisce al ritorno');
  assert.equal(frame.fov, 34);
  assert.ok(frame.position[2] > 5, 'la camera del boss non arretra');
});

test('la posa di partenza è di tre quarti, come i ritratti', () => {
  const { stage } = stageWith();
  stage.show(GRISBINO);
  assert.equal(stage.model.rotation.y, STAGE_BASE_YAW);
  stage.turnBy(STAGE_TURN);
  assert.ok(Math.abs(stage.model.rotation.y - (STAGE_BASE_YAW + STAGE_TURN)) < 1e-9);
});

test('i quattro lati si possono guardare tutti', () => {
  const { stage } = stageWith();
  stage.show(GRISBINO);
  const before = stage.paints;
  const angles = [Math.PI / 2, Math.PI, (Math.PI * 3) / 2, 0];
  for (const angle of angles) stage.turnBy(angle - stage.yaw);
  assert.equal(stage.paints, before + angles.length, 'qualche lato non è stato disegnato');
  // Il giro è un cerchio: dopo un giro intero si torna al punto di partenza.
  stage.turnBy(Math.PI * 2);
  assert.ok(Math.abs(stage.yaw) < 1e-9, `angolo dopo il giro: ${stage.yaw}`);
});

test('il dito trascina: i pixel diventano radianti, senza scatti', () => {
  const { stage } = stageWith();
  stage.show(GRISBINO);
  stage.turnBy(0.8);
  const start = stage.yaw;
  stage.dragBy(100);
  assert.ok(Math.abs(stage.yaw - (start + 1.1)) < 1e-9, `angolo dopo il trascinamento: ${stage.yaw}`);
  stage.dragBy(-100);
  assert.ok(Math.abs(stage.yaw - start) < 1e-9, 'il trascinamento indietro non torna al punto di partenza');
  assert.equal(stage.dragBy('x'), null, 'un trascinamento senza numero passa');
});

test('il giro lento parte solo dopo la quiete e va a ventiquattro al secondo', () => {
  const { stage } = stageWith();
  stage.show(GRISBINO);
  const before = stage.paints;
  assert.equal(stage.advance(1), false, 'il giro è partito subito');
  assert.equal(stage.paints, before);
  // Arrivare al limite della quiete non conta come tempo di giro.
  stage.advance(1.2);
  assert.equal(stage.advance(1 / STAGE_FPS), true, 'il giro lento non disegna');
  assert.ok(stage.yaw > 0, 'il giro lento non gira');
  assert.ok(Math.abs(stage.yaw - STAGE_IDLE * (1 / STAGE_FPS)) < 1e-6, `passo del giro: ${stage.yaw}`);
  // Sotto il ventiquattresimo il secondo passo non ridisegna.
  const painted = stage.paints;
  assert.equal(stage.advance(1 / 120), false, 'disegna più di ventiquattro volte al secondo');
  assert.equal(stage.paints, painted);
  // Toccare il modello azzera la quiete: il giro si ferma e aspetta.
  stage.turnBy(0.3);
  assert.equal(stage.advance(0.2), false);
});

test('senza schede o senza WebGL non si disegna niente', () => {
  const { stage } = stageWith();
  assert.equal(stage.show(null), null, 'disegna senza un personaggio');
  assert.equal(stage.advance(3), false, 'il giro parte senza personaggio');
  const blind = new CharacterStage({ document: {} });
  assert.equal(blind.attach(document.createElement('canvas')), false, 'senza WebGL il palco si monta lo stesso');
  assert.equal(blind.show(GRISBINO), null);
  assert.equal(blind.ok, false);
});

test('reset butta via contesto, modello e giro', () => {
  const { stage } = stageWith();
  stage.show(GRISBINO);
  stage.turnBy(1);
  stage.reset();
  assert.equal(stage.renderer, null);
  assert.equal(stage.model, null);
  assert.equal(stage.yaw, 0);
  assert.equal(stage.ok, false);
  assert.equal(stage.advance(3), false);
});

test('il palco non possiede il ciclo: lo guida la pagina', () => {
  // Il giro lento avanza solo se qualcuno chiama `advance(dt)`: niente timer
  // propri, che resterebbero accesi a pannello chiuso.
  const code = read('./src/character-stage.js');
  assert.ok(!code.includes('requestAnimationFrame'), 'il palco si è messo a girare da solo');
  assert.ok(!code.includes('setInterval'), 'il palco possiede un timer');
  assert.ok(!code.includes('setTimeout'), 'il palco possiede un timer');
  const ui = read('./src/ui/duel-stage.js');
  assert.ok(ui.includes('dvStageLoop()'), 'la pagina non ha il ciclo del palco');
  assert.ok(ui.includes('dvStageStop()'), 'la pagina non ferma il ciclo');
});

test('la ricetta della selezione è rispettata: schiera, gira, conferma una volta', () => {
  const ui = read('./src/ui/duel.js');
  assert.ok(ui.includes('if (this.duelStarting) return false;'), 'il via si può premere due volte');
  assert.ok(ui.includes('const last = this.duelLast?.teams?.a?.[0];'), 'il pannello non si riapre sulla scelta confermata');
  assert.ok(ui.includes('this.duelFocus = known ? last : \'\';'), 'la scelta confermata non torna in evidenza');
  const html = read('./index.html');
  assert.ok(html.includes('id="duel-preview-canvas"'), 'manca la tela del palco');
  assert.ok(html.includes('id="duel-preview-left"') && html.includes('id="duel-preview-right"'), 'mancano i comandi per girare');
  assert.ok(html.includes('aria-live="polite"'), 'il nome in evidenza non viene annunciato');
  assert.ok(html.includes('tabindex="0"'), 'il palco non si raggiunge da tastiera');
});

console.log(`\n${passed} test sul palco del personaggio passati.`);
