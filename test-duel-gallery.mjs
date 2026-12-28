// Duello Mandello: la vetrina dei personaggi e l'ordine d'ingresso.
//
// Due richieste, due prove. La prima: chi non è ancora sbloccato compare nella
// griglia come sagoma nera con tre punti interrogativi, spento e senza nome,
// come nella collezione degli amici; e nessuna tessera è più un riquadro,
// perché il personaggio sta nudo sulla griglia. La seconda: la squadra si
// riordina dalla manopola sul fianco del posto, trascinando o con le frecce, e
// l'ordine dei posti è l'ordine con cui si entra sul ring.
//
// Le regole pure si provano senza pagina; il pannello si prova con il DOM finto
// di test-dom.mjs, cioè il giro completo manopola → squadra → via.

import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';
import { install } from './test-dom.mjs';
import { CHARACTERS, LEVELS } from './src/levels.js';
import {
  DUEL_SIZE, duelGallery, duelRoster, duelTeamAdd, duelTeamMove,
} from './src/duel.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));

const BOSS_LEVEL = LEVELS.findIndex((level) => level.boss?.name);
const PROGRESS = { friends: ['Alex', 'Joe', 'Tom'], best: { [LEVELS[BOSS_LEVEL].id]: { done: true } } };

/* ---------- la vetrina ---------- */

test('la vetrina elenca tutti i personaggi, i chiusi compresi', () => {
  const gallery = duelGallery({});
  const names = gallery.map((card) => card.name);
  for (const character of Object.values(CHARACTERS)) {
    assert.ok(names.includes(character.name), `manca ${character.name} dalla vetrina`);
  }
  assert.equal(new Set(names).size, names.length, 'un nome due volte in vetrina');
  assert.equal(gallery[0].name, 'Grisbino');
  assert.equal(gallery[0].locked, false, 'Grisbino non può essere chiuso');
  const alex = gallery.find((card) => card.name === 'Alex');
  assert.ok(alex, 'manca Alex dalla vetrina');
  assert.equal(alex.locked, true, 'Alex è aperto senza essere stato liberato');
  const freed = duelGallery(PROGRESS).find((card) => card.name === 'Alex');
  assert.equal(freed.locked, false, 'chi è liberato resta chiuso in vetrina');
});

test('il roster aperto resta la sola lista che si può schierare', () => {
  const gallery = duelGallery({});
  const roster = duelRoster({});
  assert.deepEqual(roster.map((card) => card.name), ['Grisbino']);
  assert.ok(roster.every((card) => card.locked === undefined), 'il roster porta ancora il segno dei chiusi');
  assert.deepEqual(duelTeamAdd(['Grisbino'], 'Alex', gallery), ['Grisbino'], 'un chiuso entra in squadra dalla vetrina');
  assert.deepEqual(duelTeamAdd(['Grisbino'], 'Alex', duelRoster(PROGRESS)), ['Grisbino', 'Alex']);
});

test('i boss entrano in vetrina tutti, col loro modello', () => {
  const fresh = duelGallery({});
  const bosses = fresh.filter((card) => card.boss);
  const names = new Set(LEVELS.filter((level) => level.boss?.name).map((level) => level.boss.name));
  const inGallery = new Set(fresh.map((card) => card.name));
  for (const name of names) assert.ok(inGallery.has(name), `manca ${name} dalla vetrina`);
  // Chi è già una scheda (Marie Antoine) resta una voce sola, senza il modello
  // del boss: in quei casi la tessera è quella dell'amico.
  const merged = [...names].filter((name) => Object.values(CHARACTERS).some((entry) => entry.name === name)).length;
  assert.equal(bosses.length, names.size - merged, 'la vetrina non elenca tutti i boss della storia');
  assert.equal(new Set(bosses.map((card) => card.name)).size, bosses.length, 'un boss due volte in vetrina');
  // Ogni voce porta il tipo del modello: senza `kind` il pannello non sa che
  // creatura disegnare e resta il cerchio grigio.
  assert.ok(bosses.every((card) => card.boss.kind), 'una voce di boss non porta il tipo del modello');
  assert.ok(bosses.every((card) => card.locked), 'un boss mai battuto si può già schierare');
  // In fondo, dopo i personaggi: la compagnia prima, la gabbia poi.
  const firstBoss = fresh.findIndex((card) => card.boss);
  assert.ok(firstBoss > 0, 'i boss stanno in testa alla vetrina');
  assert.ok(fresh.slice(firstBoss).every((card) => card.boss), 'un personaggio finisce fra i boss');
  const beaten = LEVELS[BOSS_LEVEL].boss.name;
  const later = duelGallery(PROGRESS);
  const card = later.find((entry) => entry.name === beaten);
  assert.ok(card, 'il boss battuto non entra in vetrina');
  assert.equal(card.locked, false, 'il boss battuto resta al buio');
  assert.equal(card.boss.kind, LEVELS[BOSS_LEVEL].boss.kind, 'il boss battuto non porta il suo tipo');
  assert.ok(duelRoster(PROGRESS).some((entry) => entry.name === beaten), 'il boss battuto non si può schierare');
  assert.ok(!duelRoster({}).some((entry) => entry.boss), 'un boss mai battuto entra nel roster');
});

test('Marie Antoine, scheda e boss insieme, resta una voce sola', () => {
  const level = LEVELS.findIndex((entry) => entry.boss?.name === 'Marie Antoine');
  assert.ok(level > 0, 'serve la tappa della sfida del cortile');
  const fresh = duelGallery({}).find((card) => card.name === 'Marie Antoine');
  assert.ok(fresh, 'Marie Antoine non è in vetrina');
  assert.equal(fresh.locked, true, 'Marie Antoine è aperta senza essere liberata');
  const beaten = duelGallery({ best: { [LEVELS[level].id]: { done: true } } })
    .filter((card) => card.name === 'Marie Antoine');
  assert.equal(beaten.length, 1, 'Marie Antoine compare due volte');
  assert.equal(beaten[0].locked, false, 'chi si è battuto sul ring resta al buio in vetrina');
});

/* ---------- l'ordine d'ingresso, senza pagina ---------- */

test('duelTeamMove sposta un nome e non tocca la lista di partenza', () => {
  const team = ['Grisbino', 'Alex', 'Joe'];
  assert.deepEqual(duelTeamMove(team, 0, 2), ['Alex', 'Joe', 'Grisbino']);
  assert.deepEqual(duelTeamMove(team, 2, 0), ['Joe', 'Grisbino', 'Alex']);
  assert.deepEqual(duelTeamMove(team, 1, 1), ['Grisbino', 'Alex', 'Joe']);
  assert.deepEqual(team, ['Grisbino', 'Alex', 'Joe'], 'la lista di partenza è stata modificata');
});

test('duelTeamMove non inventa posti né nomi', () => {
  const team = ['Grisbino', 'Alex'];
  assert.deepEqual(duelTeamMove(team, 5, 0), team, 'un indice fuori lista ha spostato qualcosa');
  assert.deepEqual(duelTeamMove(team, -1, 0), team);
  assert.deepEqual(duelTeamMove(team, 0, 99), ['Alex', 'Grisbino'], 'la destinazione fuori lista non si arrotonda');
  assert.deepEqual(duelTeamMove(team, 0, 0.5), team, 'una destinazione non intera ha spostato qualcosa');
  assert.deepEqual(duelTeamMove(null, 0, 1), []);
  assert.deepEqual(duelTeamMove(['Grisbino', 7, null, 'Alex'], 0, 3), ['Alex', 'Grisbino']);
});

/* ---------- il pannello, con un DOM finto ---------- */

install();
const { UI } = await import('./src/ui.js');

const fire = (node, type = 'click', event = {}) => {
  for (const handler of node?.listeners?.get(type) || []) handler(event);
};
const slotsOf = (side) => document.getElementById(`duel-slots-${side}`).children;
const gripOf = (side, index) => slotsOf(side)[index]?.children?.find((node) => node.className?.includes('duel-slot-grip')) || null;
const gridOf = () => document.getElementById('duel-grid').children;

test('chi è chiuso è una sagoma nera con tre punti interrogativi, e non si clicca', () => {
  const ui = new UI();
  ui.openDuel({ friends: [], best: {} }, { pads: 0 });
  const locked = gridOf().filter((node) => node.dataset?.locked === '1');
  assert.ok(locked.length > 10, `poche sagome in griglia: ${locked.length}`);
  assert.ok(gridOf().length > 20, 'la vetrina non mostra la compagnia');
  for (const node of locked.slice(0, 6)) {
    assert.equal(node.disabled, true, 'una sagoma chiusa si può cliccare');
    assert.equal(node.dataset.name, undefined, 'la sagoma porta il nome vero nel DOM');
    const name = node.children.find((child) => child.className === 'duel-card-name');
    assert.equal(name.textContent, '???', 'il nome del chiuso non è nascosto');
    // Due strade, una sola sagoma: col ritratto vero il riquadro porta la
    // classe `silhouette` e il CSS annerisce il modello; senza WebGL resta il
    // cerchio nero di riserva.
    const frame = node.children[0];
    const blob = frame?.children?.find((child) => child.className?.includes('duel-card-silhouette'));
    const masked = frame?.classList?.contains('silhouette');
    assert.ok(blob || masked, 'manca la sagoma');
    if (blob) assert.ok(blob.className.includes('locked'), 'la sagoma del chiuso non è quella nera');
  }
  const before = [...ui.duelInfo.teams.a];
  fire(locked[0]);
  assert.deepEqual(ui.duelInfo.teams.a, before, 'cliccare una sagoma ha schierato qualcuno');
});

test('chi è aperto si clicca e si vede col suo nome', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  const grisbino = gridOf().find((node) => node.dataset?.name === 'Grisbino');
  assert.ok(grisbino, 'manca Grisbino dalla vetrina');
  assert.ok(!grisbino.className.includes('locked'));
  fire(grisbino);
  assert.deepEqual(ui.duelInfo.teams.a, ['Grisbino']);
  const again = gridOf().find((node) => node.dataset?.name === 'Grisbino');
  assert.equal(again.classList.contains('picked'), true, 'il posto scelto non si segna');
});

test('la griglia chiede il modello del boss, chiuso o aperto', () => {
  const ui = new UI();
  ui.openDuel({ friends: [], best: {} }, { pads: 0 });
  const asked = [];
  ui.duelPortraits = { portrait: (card) => { asked.push(card); return null; } };
  ui.renderDuelPanel();
  const bosses = asked.filter((card) => card.boss);
  const expected = duelGallery({}).filter((card) => card.boss).length;
  assert.equal(bosses.length, expected, `la griglia salta i boss: ${bosses.length} su ${expected}`);
  // I chiusi di ogni tipo passano di lì: il boss mai battuto mostra la sua
  // sagoma, non un cerchio grigio con la scritta boss.
  assert.ok(bosses.every((card) => card.boss.kind), 'la scheda chiede un boss senza tipo di modello');
  assert.equal(asked.length, gridOf().length - 1, 'una tessera non chiede il ritratto');
  // Chi è chiuso non porta il nome nel DOM, ma il modello sì.
  const lockedBoss = duelGallery({}).find((card) => card.locked && card.boss);
  const card = asked.find((entry) => entry.name === lockedBoss.name);
  assert.ok(card?.boss, `manca la sagoma del boss chiuso ${lockedBoss.name}`);
});

test('il boss in squadra ha la sua faccia anche in HUD', () => {
  const ui = new UI();
  const beaten = LEVELS[BOSS_LEVEL].boss.name;
  ui.openDuel(PROGRESS, { pads: 0 });
  ui.toggleDuelPick(beaten);
  const asked = [];
  ui.duelPortraits = { portrait: (card) => { asked.push(card); return null; } };
  ui.duelHud({
    a: { name: beaten, ratio: 1, slots: [{ name: beaten, state: 'active' }] },
    b: { name: 'Nessuno', ratio: 1, slots: [{ name: 'Nessuno', state: 'active' }] },
  });
  const pip = asked.find((card) => card.name === beaten);
  assert.ok(pip?.boss, 'il posto del boss in HUD chiede un ritratto senza modello');
});

test('la tessera non è più un riquadro', () => {
  const css = read('./src/style.css');
  // La regola deve cominciare la riga: `.duel-card` non deve leggere dentro
  // `.duel-card.picked .duel-card-name`.
  const rule = (selector) => {
    const found = css.match(new RegExp(`(?:^|\\n)\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`));
    assert.ok(found, `manca la regola ${selector}`);
    return found[1];
  };
  const card = rule('.duel-card');
  assert.ok(/border: 0;/.test(card), 'la tessera ha ancora un bordo');
  assert.ok(/background: none;/.test(card), 'la tessera ha ancora un fondo');
  assert.ok(/box-shadow: none;/.test(card), 'la tessera ha ancora un ombra');
  assert.ok(!/border-radius/.test(card), 'la tessera ha ancora un angolo');
  const frame = rule('.duel-card-frame');
  assert.ok(/border: 0;/.test(frame), 'il ritratto è ancora dentro un riquadro');
  assert.ok(/background: none;/.test(frame), 'il ritratto ha ancora il fondo a carta');
  assert.match(rule('.duel-card-silhouette.locked'), /background: #0b0b0b/, 'la sagoma dei chiusi non è nera');
  // Con WebGL il chiuso mostra il suo modello, annerito dal filtro: la sagoma
  // è la sua, non un cerchio.
  assert.match(css, /\.duel-card-frame\.silhouette canvas \{ filter: brightness\(0\)/, 'il ritratto dei chiusi non viene annerito');
  assert.match(css, /\.duel-card\.picked \.duel-card-name \{[^}]*background: var\(--y\)/, 'il posto scelto non si riconosce più');
});

test('la manopola sta sui posti pieni della squadra e non sul lato della CPU', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  ui.toggleDuelPick('Grisbino');
  ui.toggleDuelPick('Alex');
  const list = slotsOf('a');
  assert.equal(list.length, DUEL_SIZE);
  for (let i = 0; i < 2; i++) assert.ok(gripOf('a', i), `manca la manopola del posto ${i}`);
  assert.equal(gripOf('a', 2), null, 'la manopola sta anche sui posti vuoti');
  const cpu = slotsOf('b');
  const filled = [...cpu].filter((item) => item.className.includes('filled'));
  assert.ok(filled.length > 0, 'la CPU deve avere una squadra');
  for (const item of filled) {
    assert.ok(!item.children.some((node) => node.className?.includes('duel-slot-grip')), 'la CPU si riordina da sola');
  }
  const grip = gripOf('a', 0);
  assert.equal(grip.getAttribute('aria-label'), 'Sposta Grisbino: trascina, o frecce su e giù');
  assert.equal(grip.getAttribute('aria-roledescription'), 'manopola del riordino');
  // Il disegno è un SVG: la classe è un attributo, non un campo.
  assert.ok(grip.children.some((node) => node.getAttribute('class') === 'duel-grip-dots'), 'la manopola è vuota');
});

test('le frecce spostano un posto, Home ed End portano ai bordi', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  for (const name of ['Grisbino', 'Alex', 'Joe']) ui.toggleDuelPick(name);
  assert.deepEqual(ui.duelInfo.teams.a, ['Grisbino', 'Alex', 'Joe']);
  fire(gripOf('a', 0), 'keydown', { key: 'ArrowDown' });
  assert.deepEqual(ui.duelInfo.teams.a, ['Alex', 'Grisbino', 'Joe'], 'la freccia giù non ha spostato');
  fire(gripOf('a', 2), 'keydown', { key: 'ArrowUp' });
  assert.deepEqual(ui.duelInfo.teams.a, ['Alex', 'Joe', 'Grisbino']);
  fire(gripOf('a', 2), 'keydown', { key: 'Home' });
  assert.deepEqual(ui.duelInfo.teams.a, ['Grisbino', 'Alex', 'Joe']);
  fire(gripOf('a', 0), 'keydown', { key: 'End' });
  assert.deepEqual(ui.duelInfo.teams.a, ['Alex', 'Joe', 'Grisbino']);
  fire(gripOf('a', 0), 'keydown', { key: 'Tab' });
  assert.deepEqual(ui.duelInfo.teams.a, ['Alex', 'Joe', 'Grisbino'], 'un tasto qualunque ha spostato');
});

test('trascinare la manopola porta il personaggio dove si lascia', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  for (const name of ['Grisbino', 'Alex', 'Joe']) ui.toggleDuelPick(name);
  const grip = gripOf('a', 0);
  fire(grip, 'pointerdown', { currentTarget: grip, pointerId: 1 });
  assert.ok(ui.duelDrag, 'la presa non ha aperto il trascinamento');
  assert.equal(grip.classList.contains('dragging'), true, 'la manopola non si segna come presa');
  // Le righe finte misurano tutte 180 pixel, una sopra l'altra: un puntatore a
  // 170 sta sotto ogni metà, quindi la destinazione è l'ultimo posto.
  ui.duelSlotDragMove({ clientY: 170 });
  assert.equal(ui.duelDrag.target, 2, 'il posto di destinazione non si misura');
  const marked = slotsOf('a').filter((item) => item.className.includes('drop-target'));
  assert.equal(marked.length, 1, 'il posto di destinazione non si segna');
  ui.duelSlotDrop();
  assert.deepEqual(ui.duelInfo.teams.a, ['Alex', 'Joe', 'Grisbino'], 'il rilascio non ha spostato');
  assert.equal(ui.duelDrag, null, 'il trascinamento è rimasto aperto');
  assert.equal(slotsOf('a').some((item) => item.className.includes('drop-target')), false);
});

test('chi lascia il dito dove l ha preso non cambia niente', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  for (const name of ['Grisbino', 'Alex']) ui.toggleDuelPick(name);
  const grip = gripOf('a', 1);
  fire(grip, 'pointerdown', { currentTarget: grip, pointerId: 2 });
  // Il dito resta sulla sua riga: la destinazione è quella di partenza.
  ui.duelSlotDragMove({ clientY: 100 });
  assert.equal(ui.duelDrag.target, 1);
  ui.duelSlotDrop();
  assert.deepEqual(ui.duelInfo.teams.a, ['Grisbino', 'Alex']);
});

test('il lato della CPU non si riordina a mano', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  const cpu = [...ui.duelInfo.teams.b];
  assert.equal(ui.duelMoveSlot('b', 0, 1), false);
  assert.deepEqual(ui.duelInfo.teams.b, cpu);
  assert.equal(ui.duelSlotGrab('b', 0, {}), false, 'la CPU si fa prendere dalla manopola');
});

test('l’ordine dei posti è quello che entra sul ring', () => {
  const ui = new UI();
  let started = null;
  ui.openDuel(PROGRESS, { pads: 0, onStart: (config) => { started = config; } });
  for (const name of ['Grisbino', 'Alex', 'Joe']) ui.toggleDuelPick(name);
  fire(gripOf('a', 2), 'keydown', { key: 'Home' });
  assert.deepEqual(ui.duelInfo.teams.a, ['Joe', 'Grisbino', 'Alex']);
  fire(document.getElementById('btn-duel-start'));
  assert.ok(started, 'il via non è partito');
  assert.deepEqual(started.teams.a, ['Joe', 'Grisbino', 'Alex'], 'il combattimento riceve un altro ordine');
});

test('la manopola è un presa, non un pulsante del gioco', () => {
  const css = read('./src/style.css');
  // La regola deve cominciare la riga: `.duel-card` non deve leggere dentro
  // `.duel-card.picked .duel-card-name`.
  const rule = (selector) => {
    const found = css.match(new RegExp(`(?:^|\\n)\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`));
    assert.ok(found, `manca la regola ${selector}`);
    return found[1];
  };
  const grip = rule('.duel-slot-grip');
  assert.match(grip, /cursor: grab/, 'la manopola non si presenta come una presa');
  assert.match(grip, /touch-action: none/, 'la manopola fa scorrere la pagina col dito');
  assert.match(grip, /border: 0/, 'la manopola è un pulsante con bordo');
  assert.match(rule('.duel-slot-grip.dragging'), /cursor: grabbing/, 'la presa non cambia aspetto');
  assert.match(rule('.duel-slot.drop-target'), /background: rgba\(248, 216, 0/, 'il posto di destinazione non si segna');
  const source = read('./src/ui/duel.js');
  for (const needle of ['manopola del riordino', 'duelSlotGrab', 'duelSlotDrop', 'duelSlotKey', 'duelMoveSlot']) {
    assert.ok(source.includes(needle), `manca ${needle} nel pannello`);
  }
  assert.ok(source.includes('duelTeamMove'), 'il pannello non passa dalla regola pura');
  assert.ok(!source.includes('draggable'), 'la griglia usa il trascinamento del browser');
});

test('la nota del pannello dice che l ordine è quello d ingresso', () => {
  const ui = new UI();
  ui.openDuel(PROGRESS, { pads: 0 });
  const note = document.getElementById('duel-note').textContent;
  assert.ok(note.includes('ordine dei posti è l’ordine d’ingresso'), `la nota non lo dice: ${note}`);
  assert.ok(note.includes('manopola'), 'la nota non dice dove sta la manopola');
});

console.log(`\n${passed} test sulla vetrina e sull’ordine d’ingresso passati.`);
