// La porta dei minigiochi si aggiorna dentro il ciclo di gioco, quindi ogni
// lavoro che non cambia niente è lavoro regalato. Due casi, misurati qui:
//
//   - la riga di stato riscriveva `textContent` a ogni fotogramma, anche con lo
//     stesso punteggio: sostituire il nodo di testo a stringa identica costa
//     stile e disposizione sessanta volte al secondo;
//   - a partita finita il riquadro continuava a ridisegnarsi a ogni fotogramma,
//     per mostrare sempre la stessa scritta «VITTORIA», con la partita ferma.
//
// Il canvas qui è un finto contesto 2D che conta `clearRect`, il nodo di stato
// conta le scritture: nessun browser, ma le due quantità sono quelle vere.
import assert from 'node:assert/strict';
import { install, FakeNode } from './test-dom.mjs';

// Serve per `element` e per i nodi veri della porta (pulsanti, riquadro).
install();

const { MinigameUI } = await import('./src/minigames.js');

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

/** Contesto 2D contato: ogni disegno passa di qui. */
function makeContext() {
  const counts = { clear: 0, fill: 0, text: 0 };
  const base = { createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) };
  const ctx = new Proxy(base, {
    get(target, key) {
      if (key in target) return target[key];
      if (typeof key === 'symbol') return undefined;
      const call = () => {
        if (key === 'clearRect') counts.clear++;
        else if (key === 'fillRect') counts.fill++;
        else if (key === 'fillText') counts.text++;
      };
      target[key] = call;
      return call;
    },
    set(target, key, value) { target[key] = value; return true; },
  });
  return { ctx, counts };
}

/** La riga di stato: conta quante volte qualcuno le assegna un testo. */
function makeStatus() {
  const node = { writes: 0, text: '' };
  Object.defineProperty(node, 'textContent', {
    configurable: true,
    get() { return node.text; },
    set(value) { node.writes++; node.text = String(value); },
  });
  return node;
}

/** Un minigioco finto: la porta gli chiede solo queste quattro cose. */
function makeGame(line = 'Fette 3') {
  return {
    updates: 0,
    done: false,
    won: false,
    score: 0,
    line,
    statusText() { return this.line; },
    update() { this.updates++; },
    drainEvents() { return []; },
  };
}

const noInput = () => ({ movement: () => ({ x: 0, y: 0 }), down: () => false, hit: () => false });

function makeUI(game = makeGame()) {
  const { ctx, counts } = makeContext();
  const ui = Object.create(MinigameUI.prototype);
  ui.audio = { sfx() {} };
  ui.ctx = ctx;
  ui.counts = counts;
  ui.status = makeStatus();
  ui.retryButton = new FakeNode('button');
  ui.quitButton = new FakeNode('button');
  ui.active = true;
  ui.finished = false;
  ui.reward = '';
  ui.jumpAxisHeld = false;
  ui.def = { id: 'quick-1', type: 'quick', tier: 1 };
  ui.game = game;
  ui.callbacks = { onFinish: () => '12 fette nel prossimo livello' };
  return ui;
}

const nudge = (ui, frames) => { for (let frame = 0; frame < frames; frame++) ui.update(1 / 60, noInput()); };

test('sessanta fotogrammi con lo stesso punteggio scrivono la riga una volta', () => {
  const ui = makeUI();
  nudge(ui, 60);
  assert.equal(ui.status.writes, 1, `sessanta fotogrammi uguali hanno scritto ${ui.status.writes} volte`);
  assert.equal(ui.status.textContent, 'Fette 3', 'la riga di stato è quella del gioco');
  assert.equal(ui.game.updates, 60, 'la partita deve avanzare a ogni fotogramma');
});

test('finché la partita corre il riquadro si disegna a ogni fotogramma', () => {
  const ui = makeUI();
  nudge(ui, 12);
  assert.equal(ui.counts.clear, 12, 'ogni fotogramma di gioco deve avere il suo disegno');
  assert.equal(ui.finished, false);
});

test('un punteggio nuovo si scrive una volta sola', () => {
  const ui = makeUI();
  nudge(ui, 5);
  ui.game.line = 'Fette 4';
  nudge(ui, 5);
  assert.equal(ui.status.writes, 2, `il cambio di punteggio ha prodotto ${ui.status.writes} scritture`);
  assert.equal(ui.status.textContent, 'Fette 4');
});

test('a partita finita il riquadro si disegna una volta e poi sta fermo', () => {
  const ui = makeUI();
  nudge(ui, 3);
  const before = ui.counts.clear;
  ui.game.done = true;
  ui.game.won = true;
  ui.game.score = 42;
  ui.game.line = 'Punteggio 42';
  // Il fotogramma che chiude la partita disegna la scritta finale.
  nudge(ui, 1);
  assert.equal(ui.finished, true, 'la porta non ha capito che la partita è chiusa');
  assert.equal(ui.counts.clear, before + 1, 'il disegno finale deve esserci');
  assert.ok(ui.status.textContent.includes('Vittoria!'), `riga di stato: ${ui.status.textContent}`);
  assert.ok(ui.status.textContent.includes('12 fette'), 'la ricompensa deve arrivare nella riga');
  // Da qui in poi il gioco è fermo: trenta fotogrammi non devono disegnare.
  const afterFinish = ui.counts.clear;
  nudge(ui, 30);
  assert.equal(ui.counts.clear, afterFinish, `la partita ferma ha ridisegnato ${ui.counts.clear - afterFinish} volte`);
  assert.equal(ui.status.writes, 2, `la riga ferma è stata scritta ${ui.status.writes} volte in tutto`);
  assert.equal(ui.game.updates, 4, 'una partita chiusa non deve avanzare');
});

test('stop non disegna e start riapre la cache della riga', () => {
  const ui = makeUI();
  ui.overlay = new FakeNode('div');
  ui.title = new FakeNode('h2');
  ui.help = new FakeNode('p');
  ui.chargeButton = new FakeNode('button');
  ui.touchDevice = false;
  ui.callbacks = { plays: 0, onFinish: () => '' };
  ui.start({ id: 'quick-1', type: 'quick', tier: 1 }, ui.callbacks);
  const afterStart = ui.status.writes;
  assert.equal(afterStart, 1, 'la prima riga del minigioco deve finire a schermo');
  nudge(ui, 5);
  assert.equal(ui.status.writes, 1, 'la stessa riga non si riscrive');
  // Un secondo minigioco con lo stesso punteggio di partenza deve comunque
  // scrivere: la cache è della porta, non della partita.
  ui.finished = true;
  ui.start({ id: 'quick-2', type: 'quick', tier: 1 }, ui.callbacks);
  assert.equal(ui.status.writes, 2, 'la cache non è stata azzerata dal nuovo minigioco');
  assert.equal(ui.finished, false);
  ui.stop();
  assert.equal(ui.active, false);
});

console.log(`\n${passed} test sul riquadro dei minigiochi superati.`);
