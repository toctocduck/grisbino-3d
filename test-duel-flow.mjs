// Il pannello del Duello Mandello in tre pagine: squadre, scenario, conferma.
//
// Le prove seguono il giro vero con un DOM finto: si aprono le squadre, si
// sceglie chi sale sul ring, si passa allo scenario, si guarda l'immagine
// dell'arena, si conferma e si parte. In più il testo: nessun nome tagliato e
// nessuna misura fissa sulle righe che crescono.
import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';
import { install } from './test-dom.mjs';
import { LEVELS } from './src/levels.js';
import { duelArenas } from './src/duel.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };
const read = (path) => readAll(new URL(path, import.meta.url));

install();
const { UI } = await import('./src/ui.js');

const bossLevel = LEVELS.findIndex((level, index) => level.boss?.name && index > 0);
const PROGRESS = { friends: ['Alex', 'Joe'], best: { [LEVELS[bossLevel].id]: { done: true } } };

const fire = (node, type = 'click', payload = {}) => { for (const handler of node?.listeners?.get(type) || []) handler(payload); };
const cardIn = (grid, name) => grid.children.find((node) => node.dataset?.name === name) || null;
const hidden = (id) => document.getElementById(id).classList.contains('hidden');
const text = (id) => document.getElementById(id).textContent;

/** Un pannello aperto con le due squadre già in piedi, al primo passo. */
function readyPanel(options = {}) {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0, ...options });
  const grid = document.getElementById('duel-grid');
  fire(cardIn(grid, 'Grisbino'));
  if (ui.duelInfo.mode === 'pvp') {
    fire(document.getElementById('btn-duel-swap'));
    fire(cardIn(document.getElementById('duel-grid'), 'Joe'));
    fire(document.getElementById('btn-duel-swap'));
  }
  return ui;
}

test('il pannello si apre sulle squadre, le altre due pagine chiuse', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  assert.equal(ui.duelStage, 'teams');
  assert.equal(hidden('duel-page-teams'), false);
  assert.equal(hidden('duel-page-arena'), true, 'lo scenario è già aperto');
  assert.equal(hidden('duel-page-confirm'), true, 'la conferma è già aperta');
});

test('senza le due squadre non si passa avanti', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  const next = document.getElementById('btn-duel-next');
  assert.equal(next.disabled, true, 'il passo avanti è acceso senza squadre');
  fire(next);
  assert.equal(ui.duelStage, 'teams', 'si è passati avanti senza squadre');
  assert.equal(ui.duelGoStep('arena'), false, 'la regola non ferma il passo a mano');
  assert.equal(ui.duelStage, 'teams');
});

test('con le squadre pronte il passo avanti apre lo scenario', () => {
  const ui = readyPanel();
  const next = document.getElementById('btn-duel-next');
  assert.equal(next.disabled, false, 'il passo avanti resta spento');
  fire(next);
  assert.equal(ui.duelStage, 'arena');
  assert.equal(hidden('duel-page-teams'), true);
  assert.equal(hidden('duel-page-arena'), false);
});

test('ogni voce dell’arena porta il disegno del ring, non una barra di colore', () => {
  const ui = readyPanel();
  ui.duelGoStep('arena');
  const grid = document.getElementById('duel-arenas');
  assert.ok(grid.children.length > 1, 'poche arene');
  for (const card of grid.children) {
    const thumb = card.children.find((node) => node.classList?.contains?.('duel-arena-thumb'));
    assert.ok(thumb, `${card.dataset.index}: manca la miniatura`);
    assert.match(thumb.style.background, /^linear-gradient\(/, `${card.dataset.index}: manca il cielo`);
    assert.equal(thumb.classList.contains('drawn'), true, `${card.dataset.index}: manca il disegno`);
    const shot = thumb.children[0];
    assert.equal(shot?.className, 'duel-shot-canvas', `${card.dataset.index}: il disegno non è un canvas`);
  }
});

test('scegliere l’arena aggiorna l’immagine grande e la sua scheda', () => {
  const ui = readyPanel();
  ui.duelGoStep('arena');
  const grid = document.getElementById('duel-arenas');
  const open = grid.children.find((node) => !node.classList.contains('locked') && Number(node.dataset.index) >= 0);
  assert.ok(open, 'serve una tappa completata per provare la scelta');
  fire(open);
  const arena = duelArenas(PROGRESS).find((entry) => entry.index === Number(open.dataset.index));
  assert.equal(ui.duelInfo.arena, arena.index);
  assert.equal(text('duel-arena-name'), arena.name);
  assert.equal(text('duel-arena-zone'), arena.zone);
  assert.equal(text('duel-arena-sub'), arena.sub);
  assert.match(text('duel-arena-line'), /colori/);
  const shot = document.getElementById('duel-arena-shot');
  const big = shot.children[0];
  assert.equal(big?.className, 'duel-shot-canvas');
  assert.equal(big.width, 640, 'l’immagine grande non è il doppio');
  assert.equal(big.height, 360);
});

test('la conferma elenca le due squadre in ordine e ripete la scelta', () => {
  const ui = readyPanel();
  ui.duelGoStep('arena');
  fire(document.getElementById('btn-duel-next-confirm'));
  assert.equal(ui.duelStage, 'confirm');
  assert.equal(hidden('duel-page-confirm'), false);
  const listA = document.getElementById('duel-confirm-a');
  assert.equal(listA.children.length, ui.duelInfo.teams.a.length);
  const first = listA.children[0];
  assert.equal(first.children[0].textContent, '1', 'manca il numero del posto');
  assert.equal(first.children[1].textContent, ui.duelInfo.teams.a[0]);
  const listB = document.getElementById('duel-confirm-b');
  assert.equal(listB.children.length, ui.duelInfo.teams.b.length);
  const arena = duelArenas(PROGRESS).find((entry) => entry.index === ui.duelInfo.arena);
  assert.ok(text('duel-confirm-arena').includes(arena.name), 'la conferma non dice l’arena');
  assert.match(text('duel-confirm-line'), /PLAYER vs CPU/);
  assert.match(text('duel-confirm-line'), /Normale/);
  assert.match(text('duel-confirm-line'), /ordine d'ingresso/);
  assert.equal(document.getElementById('duel-confirm-shot').children.length, 1, 'manca il disegno dell’arena');
});

test('indietro riporta allo scenario e poi alle squadre', () => {
  const ui = readyPanel();
  ui.duelGoStep('confirm');
  fire(document.getElementById('btn-duel-back-arena'));
  assert.equal(ui.duelStage, 'arena');
  fire(document.getElementById('btn-duel-back-teams'));
  assert.equal(ui.duelStage, 'teams');
  assert.equal(hidden('duel-page-teams'), false);
});

test('dalla conferma si parte con l’arena scelta e il pannello si chiude', () => {
  let started = null;
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0, onStart: (config) => { started = config; } });
  fire(cardIn(document.getElementById('duel-grid'), 'Grisbino'));
  ui.setDuelArena(bossLevel);
  ui.duelGoStep('confirm');
  fire(document.getElementById('btn-duel-start'));
  assert.ok(started, 'il via non ha chiamato il combattimento');
  assert.equal(started.arena, bossLevel, 'l’arena scelta non arriva al ring');
  assert.deepEqual(started.teams.a, ['Grisbino']);
  assert.equal(document.getElementById('duel').classList.contains('hidden'), true, 'il pannello resta aperto');
});

test('il personaggio sotto il puntatore finisce nel riquadro grande', () => {
  const ui = readyPanel();
  const grid = document.getElementById('duel-grid');
  const card = cardIn(grid, 'Alex');
  assert.ok(card, 'manca la scheda di Alex');
  fire(card, 'mouseenter');
  assert.equal(ui.duelFocus, 'Alex');
  assert.equal(text('duel-preview-name'), 'Alex');
  assert.equal(card.classList.contains('focused'), true, 'la scheda in evidenza non si segna');
  // Il palco disegna nella sua tela: niente ritratto fermo appeso al riquadro.
  assert.equal(document.getElementById('duel-preview-canvas').classList.contains('hidden'), false, 'la tela del palco resta nascosta');
  assert.equal(document.getElementById('duel-preview-empty').classList.contains('hidden'), true, 'la sagoma copre il modello');
  // Il puntatore su un’altra scheda spegne la prima.
  fire(cardIn(grid, 'Grisbino'), 'mouseenter');
  assert.equal(card.classList.contains('focused'), false);
  assert.equal(text('duel-preview-name'), 'Grisbino');
});

test('il posto in squadra porta il suo personaggio nel riquadro e ce lo tiene', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  const grid = document.getElementById('duel-grid');
  fire(cardIn(grid, 'Grisbino'));
  fire(cardIn(grid, 'Alex'));
  const slots = document.getElementById('duel-slots-a');
  const slot = (name) => slots.children.find((node) => node.dataset?.name === name) || null;
  assert.ok(slot('Alex'), 'manca il posto di Alex');
  // Il puntatore sul posto: il personaggio passa nel riquadro grande.
  fire(slot('Alex'), 'mouseenter');
  assert.equal(ui.duelFocus, 'Alex');
  assert.equal(text('duel-preview-name'), 'Alex');
  assert.equal(cardIn(grid, 'Alex').classList.contains('focused'), true, 'la scheda non si segna');
  assert.equal(cardIn(grid, 'Grisbino').classList.contains('focused'), false);
  // Il clic ce lo lascia, e la squadra resta com'era.
  const remove = slot('Alex').children.find((node) => node.classList.contains('duel-slot-remove'));
  assert.ok(remove, 'manca la × del posto');
  fire(slot('Alex'));
  assert.equal(text('duel-preview-name'), 'Alex');
  assert.deepEqual(ui.duelInfo.teams.a, ['Grisbino', 'Alex'], 'il clic sul posto ha toccato la squadra');
  // Anche il secondo posto si guarda, e ci resta anche dopo un ridisegno.
  fire(slot('Grisbino'), 'mouseenter');
  fire(slot('Grisbino'));
  ui.dvRenderPreview();
  assert.equal(text('duel-preview-name'), 'Grisbino');
  // La × continua a togliere: il posto guardato non è diventato un pulsante solo.
  fire(remove);
  assert.deepEqual(ui.duelInfo.teams.a, ['Grisbino']);
  assert.equal(slot('Alex'), null, 'il posto di Alex è rimasto');
});

test('il riquadro grande dice anche cosa succede toccando la scheda', () => {
  const ui = readyPanel();
  const grid = document.getElementById('duel-grid');
  fire(cardIn(grid, 'Grisbino'), 'mouseenter');
  assert.match(text('duel-preview-line'), /posto 1/);
  fire(cardIn(grid, 'Alex'), 'mouseenter');
  assert.match(text('duel-preview-line'), /schierarlo/);
  fire(cardIn(grid, 'Alex'));
  assert.match(text('duel-preview-line'), /posto 2/);
});

test('la pagina dello scenario e quella della conferma sono nella pagina', () => {
  const html = read('./index.html');
  for (const id of [
    'duel-steps', 'duel-page-teams', 'duel-page-arena', 'duel-page-confirm',
    'duel-preview-frame', 'duel-preview-name', 'duel-preview-line',
    'duel-arena-shot', 'duel-arena-zone', 'duel-arena-line',
    'duel-confirm-a', 'duel-confirm-b', 'duel-confirm-shot', 'duel-confirm-arena', 'duel-confirm-line',
    'btn-duel-next', 'btn-duel-back-teams', 'btn-duel-next-confirm', 'btn-duel-back-arena', 'btn-duel-start',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  for (const step of ['teams', 'arena', 'confirm']) {
    assert.ok(html.includes(`data-step="${step}"`), `manca il passo ${step}`);
  }
  // Il via sta nella pagina della conferma, dopo lo scenario: è l'ultimo passo.
  assert.ok(html.indexOf('id="duel-page-confirm"') < html.indexOf('id="btn-duel-start"'), 'il via non è nella conferma');
  assert.ok(html.indexOf('id="duel-page-arena"') < html.indexOf('id="btn-duel-next-confirm"'), 'la conferma non segue lo scenario');
});

test('nessuna scritta del duello si taglia: va a capo', () => {
  const css = read('./src/style.css');
  const ruleFor = (selector) => {
    const found = css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`));
    assert.ok(found, `manca la regola ${selector}`);
    return found[1];
  };
  for (const selector of [
    '.duel-slot-name', '.duel-card-name', '.duel-card-line', '.duel-arena-name',
    '.duel-arena-sub', '.duel-confirm-name', '.duel-preview-name', '.duel-preview-line',
  ]) {
    const decls = ruleFor(selector);
    assert.ok(!decls.includes('nowrap'), `${selector}: ancora una riga sola`);
    assert.ok(!decls.includes('ellipsis'), `${selector}: ancora i puntini`);
    assert.ok(decls.includes('overflow-wrap: anywhere') || selector === '.duel-preview-line', `${selector}: non va a capo`);
  }
  // I riquadri delle immagini non hanno altezze fisse: crescono con la pagina.
  for (const selector of ['.duel-arena-thumb', '.duel-arena-shot', '.duel-confirm-shot']) {
    const decls = ruleFor(selector);
    assert.ok(!/(^|;)\s*height:/.test(decls), `${selector}: altezza fissa`);
    assert.ok(decls.includes('aspect-ratio'), `${selector}: manca la proporzione`);
  }
  // Il nome in HUD può usare due righe invece di una sola mozzata.
  assert.match(ruleFor('.duel-pip-name'), /-webkit-line-clamp: 2|max-height/, 'il nome in HUD resta su una riga sola');
});

test('i tre passi e le tre pagine hanno il loro stile', () => {
  const css = read('./src/style.css');
  for (const selector of ['.duel-steps', '.duel-step.picked', '.duel-page', '.duel-browser', '.duel-preview', '.duel-arena-show', '.duel-confirm', '.duel-shot-canvas']) {
    assert.ok(css.includes(selector), `manca lo stile ${selector}`);
  }
  // Sotto i 760 pixel l'anteprima e la conferma tornano a una colonna sola.
  const mobile = css.slice(css.lastIndexOf('@media (max-width: 760px)'));
  for (const selector of ['.duel-browser', '.duel-arena-show', '.duel-confirm']) {
    assert.ok(mobile.includes(selector), `${selector} non ha il ripiego sul telefono`);
  }
});

test('il modello in evidenza si gira da tastiera, dai pulsanti e col dito', () => {
  const ui = readyPanel();
  const stage = ui.dvStage();
  assert.equal(ui.dvStageOk, true, 'il palco non si è montato');
  const frame = document.getElementById('duel-preview-frame');
  const start = stage.yaw;
  fire(frame, 'keydown', { key: 'ArrowLeft', preventDefault() {} });
  assert.ok(stage.yaw > start, 'la freccia sinistra non gira il modello');
  fire(document.getElementById('duel-preview-right'));
  assert.ok(Math.abs(stage.yaw - start) < 1e-9, 'il pulsante destro non riporta al punto di partenza');
  // Il trascinamento parte dall'angolo mostrato, non da zero.
  const before = stage.yaw;
  ui.dvStageGrab({ clientX: 100, currentTarget: frame, pointerId: 1 });
  ui.dvStageMove({ clientX: 160 });
  assert.ok(Math.abs(stage.yaw - (before + 60 * 0.011)) < 1e-9, `angolo dopo il trascinamento: ${stage.yaw}`);
  ui.dvStageRelease();
  assert.equal(ui.duelYawDrag, null, 'il trascinamento è rimasto appeso');
  // La tela del palco è quella accesa, non la sagoma.
  assert.equal(document.getElementById('duel-preview-canvas').classList.contains('hidden'), false);
});

test('il ritratto fermo si copia: la scheda non resta senza faccia', () => {
  // Senza WebGL il riquadro grande mostra il ritratto in cache, che è già dentro
  // una scheda: appeso così com'è si sposterebbe, e la scheda resterebbe vuota.
  const ui = new UI();
  const source = document.createElement('canvas');
  source.width = 132; source.height = 168;
  const copy = ui.dvStillCopy(source);
  assert.ok(copy, 'la copia non è stata fatta');
  assert.notEqual(copy, source, 'il riquadro si è preso il canvas della scheda');
  assert.equal(copy.width, 132);
  assert.equal(copy.height, 168);
  assert.equal(ui.dvStillCopy(null), null);
  assert.ok(read('./src/ui/duel-stage.js').includes('this.dvStillCopy('), 'il riquadro non usa la copia');
});

test('il via si preme una volta sola e la scelta confermata si ritrova', () => {
  let calls = 0;
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0, onStart: () => { calls += 1; } });
  fire(cardIn(document.getElementById('duel-grid'), 'Joe'));
  ui.duelGoStep('confirm');
  fire(document.getElementById('btn-duel-start'));
  assert.equal(calls, 1, 'il combattimento non è partito');
  assert.equal(ui.duelStarting, true, 'il via è rimasto aperto a un secondo clic');
  assert.equal(ui.startDuelFromPanel(), false, 'il secondo clic è entrato lo stesso');
  assert.equal(calls, 1, 'due partenze per un clic e mezzo');
  // Riaprendo il pannello si riparte dalla scelta confermata.
  ui.openDuel(PROGRESS, { pads: 0 });
  assert.equal(ui.duelStarting, false, 'il pannello riapre con il via bloccato');
  assert.equal(ui.duelFocus, 'Joe', 'la scelta confermata non torna in evidenza');
  assert.equal(text('duel-preview-name'), 'Joe');
});

console.log(`\n${passed} test sul giro a tre pagine del duello passati.`);
