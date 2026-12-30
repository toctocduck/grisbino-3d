// GAME OVER: la fine della catena (sette vite del gatto, poi gli amici della
// zona), la schermata con i suoi due pulsanti e il riavvio della zona. I test
// sulla catena di morte leggono il sorgente, perché main.js richiede three, DOM
// e un canvas vero.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';

import { deathOutcome, pickReserve } from './src/avatar.js';

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
};
const read = (path) => readAll(new URL(path, import.meta.url));

await test('la catena finisce quando non resta nessun amico da schierare', () => {
  // Nessun amico liberato: dopo le sette vite del gatto non c’è sostituto.
  assert.equal(deathOutcome([], []).reserve, null);
  assert.equal(deathOutcome([], []).hearts, 0);
  // Un amico liberato e non ancora sceso in campo prende il comando.
  assert.equal(deathOutcome(['Joe'], []).reserve.name, 'Joe');
  assert.equal(pickReserve(['Joe', 'Alex'], ['Joe'])?.name, 'Alex');
  // Amici liberati ma rinchiusi in questa tappa: non sono riserve.
  assert.equal(deathOutcome(['Joe', 'Alex'], ['Joe'], ['Alex']).reserve, null);
  // Un nome sconosciuto nell’elenco degli usati non brucia un amico disponibile.
  assert.equal(deathOutcome(['Joe'], ['Nessuno'], []).reserve.name, 'Joe');
  // Non tocca gli argomenti che riceve.
  const used = ['Joe'];
  deathOutcome(['Joe'], used, []);
  assert.deepEqual(used, ['Joe']);
});

await test('la schermata GAME OVER ha titolo, testo e due pulsanti', () => {
  const html = read('./index.html');
  const start = html.indexOf('<div id="gameover"');
  assert.ok(start > 0, 'manca il contenitore #gameover');
  const block = html.slice(start, html.indexOf('</div>\n  </div>\n\n  <div id="minigame"', start));
  assert.ok(block.includes('class="overlay hidden"'), 'la schermata parte nascosta');
  assert.ok(block.includes('role="dialog"') && block.includes('aria-modal="true"'), 'serve un dialogo modale');
  assert.ok(block.includes('aria-labelledby="gameover-title"'), 'il dialogo deve puntare al titolo');
  assert.ok(block.includes('GAME OVER!'), 'manca il titolo con il punto esclamativo');
  assert.ok(block.includes('id="gameover-body"'), 'manca il corpo con i dettagli');
  assert.equal((block.match(/<button/g) || []).length, 2, 'due pulsanti: ricomincia la zona o torna al menu');
  assert.ok(block.includes('id="btn-gameover-retry"'), 'manca il pulsante che ricomincia la zona');
  assert.ok(block.includes('>Ricomincia la zona</button>'), 'il pulsante deve dire «Ricomincia la zona»');
  assert.ok(block.includes('id="btn-gameover-menu"'), 'manca il pulsante del menu');
  assert.ok(block.includes('>Torna al menu</button>'), 'il pulsante deve dire «Torna al menu»');
  assert.ok(block.includes('gameover-actions'), 'i due pulsanti devono stare in una riga sola');
});

await test('la UI sa disegnare la schermata e collegare i due pulsanti', () => {
  const ui = read('./src/ui.js');
  assert.ok(ui.includes("this.gameover = $('gameover');"), 'la UI non aggancia #gameover');
  assert.ok(ui.includes('renderGameOver(stats = {}, onRestart, onMenu)'), 'manca renderGameOver con il riavvio');
  assert.ok(ui.includes('btn-gameover-retry'), 'il pulsante di riavvio non viene collegato');
  assert.ok(ui.includes('btn-gameover-menu'), 'il pulsante del menu non viene collegato');
  assert.ok(ui.includes('gameover-restart'), 'manca la riga che dice da dove si riparte');
  assert.ok(ui.includes('gameover-caged'), 'gli amici in gabbia non vengono spiegati');
  assert.ok(ui.includes("$('gameover-body')"), 'il corpo non viene riempito');
  // La schermata non riusa il pulsante di fine livello.
  const method = ui.slice(ui.indexOf('renderGameOver(stats'), ui.indexOf('renderFailure(reason'));
  assert.ok(method.length > 200, 'metodo renderGameOver non trovato');
  assert.ok(!method.includes('btn-next'), 'GAME OVER non deve riusare il pulsante «Prossimo livello»');
  assert.ok(!method.includes('failLevel'), 'GAME OVER non deve passare dal livello fallito');
});

await test('main.js chiude la partita solo quando finisce la fila della zona', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'deathOutcome', './avatar.js'), 'main deve leggere le regole degli avatar');
  assert.ok(!main.includes('function noTeamLeft()'), 'il vecchio controllo non deve restare');
  assert.ok(main.includes('function gameOver()'), 'manca la funzione del game over');
  assert.ok(main.includes("g.state = 'gameover';"), 'lo stato di gioco non cambia');
  assert.ok(main.includes("level: def?.name || ''"), 'la schermata non riceve la tappa');
  assert.ok(main.includes('zone: zoneLabel()'), 'la schermata non riceve la zona');
  assert.ok(main.includes('ui.show(ui.gameover, true);'), 'la schermata non viene mostrata');
  assert.ok(main.includes('ui.show(ui.gameover, false)'), 'la schermata non viene mai chiusa');
  assert.ok(main.includes("else if (g.state === 'gameover') overlay = ui.gameover;"), 'tastiera e gamepad non raggiungono i pulsanti');
  assert.ok(main.includes('stopMusic()'), 'la musica deve fermarsi');

  // Dentro handleDeath: si registra il caduto, poi si cerca il sostituto, e solo
  // se non c’è si chiude la partita.
  // handleDeath è l'ultima funzione della schermata game over: il ritaglio
  // arriva fino alla fine del modulo invece che alla funzione successiva.
  const death = main.slice(main.indexOf('function handleDeath()'), main.indexOf('return { availableFriends'));
  const outcomeAt = death.indexOf('deathOutcome(availableFriends(), spent, cagedFriends())');
  const overAt = death.indexOf('gameOver();');
  assert.ok(outcomeAt > 0, 'handleDeath non chiede il sostituto');
  assert.ok(death.includes('const spent = entryUsedAvatars([...g.usedAvatars, ...g.fallenAvatars]);'),
    'il sostituto va cercato fra chi non è già speso');
  assert.ok(overAt > outcomeAt, 'il game over deve arrivare solo dopo il fallimento della riserva');
  assert.ok(death.indexOf('g.fallenAvatars.push(fallenNow)') < outcomeAt, 'il caduto va registrato prima');
  assert.ok(!death.includes('refillAtCheckpoint'), 'il checkpoint non deve più resuscitare nessuno');

  // La caduta nel vuoto costa una vita e, se sono finite, passa al compagno.
  const fallStart = main.indexOf('if (events.fell) {');
  const fallEnd = main.indexOf('\n', main.indexOf('if (player.hp <= 0) handleDeath();', fallStart));
  const fall = main.slice(fallStart, fallEnd);
  assert.ok(fall.includes('if (player.hp <= 0) handleDeath(); else player.respawn();'), 'la caduta non chiude la partita da sola');

  // Dopo la morte il frame si ferma: niente collisioni o HUD di un gioco finito.
  assert.ok(main.includes('if (player.hp <= 0) handleDeath();\n  if (g.state !== \'play\') return;'));
});

await test('il game over non è un livello fallito e lascia ripartire la zona', () => {
  const main = read('./src/main.js');
  const fn = main.slice(main.indexOf('function gameOver()'), main.indexOf('function restartZone()'));
  assert.ok(!fn.includes('failLevel'), 'il game over non passa dal livello fallito');
  assert.ok(!fn.includes('renderFailure'), 'il game over non riusa la schermata di sconfitta');
  assert.ok(!fn.includes('persist()'), 'il game over non deve riscrivere il salvataggio');
  assert.ok(!fn.includes('startLevel'), 'il game over non deve riavviare la tappa da solo');
  assert.ok(!fn.includes('progress.best'), 'il game over non registra record');
  assert.ok(/ui\.renderGameOver\([\s\S]{0,400}restartZone\(\)/.test(fn), 'il primo pulsante non ricomincia la zona');
  assert.ok(/ui\.renderGameOver\([\s\S]{0,400}toMenu\(\)/.test(fn), 'il secondo pulsante non torna al menu');

  // La ripartenza è un ricominciamento pulito della zona.
  const again = main.slice(main.indexOf('function restartZone()'), main.indexOf('function handleDeath()'));
  assert.ok(again.includes('zoneFirstLevelIndex(LEVELS, current)'), 'manca la prima tappa della zona');
  assert.ok(again.includes('g.zoneAvatar = null;'), 'la zona deve ripartire dal gatto');
  assert.ok(again.includes('g.zoneFreed = []; g.fallenAvatars = []; g.usedAvatars = []; g.zoneKey = \'\';'), 'la squadra deve ripartire vuota');
  assert.ok(again.includes('{ force: true, keepTeam: true }'), 'il riavvio deve ignorare il blocco delle tappe e tenersi la squadra scelta');

  // La pausa non deve sovrapporsi alla schermata di sconfitta.
  // setPause chiude la schermata delle schermate: il ritaglio arriva alla
  // funzione successiva dello stesso modulo.
  const pause = main.slice(main.indexOf('function setPause(on)'), main.indexOf('function stagePanelFor(state)'));
  assert.ok(pause.includes("if (!minigamePause && g.state !== 'play' && g.state !== 'paused') return;"), 'la pausa deve ignorare lo stato di game over');
});

await test('la schermata è leggibile e raggiungibile senza mouse', () => {
  const css = read('./src/style.css');
  assert.ok(css.includes('#gameover {'), 'manca lo stile di #gameover');
  assert.ok(css.includes('.gameover-title'), 'manca lo stile del titolo');
  assert.ok(/#gameover[^{]*\{[^}]*z-index/.test(css), 'la schermata deve stare sopra il gioco');
  assert.ok(css.includes('.gameover-panel button'), 'i pulsanti devono avere una regola propria');
  assert.ok(css.includes('.gameover-actions'), 'i due pulsanti devono stare in una riga');
  // I pulsanti sono dentro il pannello: la navigazione da tastiera passa da ui.focusStep.
  const html = read('./index.html');
  const block = html.slice(html.indexOf('<div id="gameover"'));
  assert.ok(block.indexOf('<button') < block.indexOf('</div>\n  </div>'), 'i pulsanti devono stare nel pannello');
});

await test('renderGameOver scrive il pannello e collega i pulsanti, su un DOM finto', async () => {
  // DOM minimo: basta per istanziare la UI e disegnare la schermata, senza browser.
  const nodes = new Map();
  class Node {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase(); this.className = ''; this.textContent = '';
      this.children = []; this.style = {}; this.dataset = {};
      this.classList = {
        list: new Set(),
        add: (c) => this.classList.list.add(c),
        remove: (c) => this.classList.list.delete(c),
        toggle: (c, on) => { const next = on === undefined ? !this.classList.list.has(c) : Boolean(on); if (next) this.classList.list.add(c); else this.classList.list.delete(c); return next; },
        contains: (c) => this.classList.list.has(c),
      };
    }
    appendChild(child) { this.children.push(child); return child; }
    replaceChildren(...items) { this.children = items; }
    setAttribute() {} removeAttribute() {} addEventListener() {} blur() {} focus() {}
    querySelector() { return null; } querySelectorAll() { return []; }
  }
  globalThis.document = {
    getElementById: (id) => { if (!nodes.has(id)) nodes.set(id, new Node()); return nodes.get(id); },
    createElement: (tag) => new Node(tag), createElementNS: (ns, tag) => new Node(tag),
    querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {},
    body: new Node('body'), documentElement: new Node('html'),
  };
  globalThis.window = { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), devicePixelRatio: 1 };
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node', maxTouchPoints: 0 }, configurable: true });

  const { UI } = await import('./src/ui.js');
  const ui = new UI();
  let restarts = 0;
  let menus = 0;
  ui.renderGameOver({ zone: 'Zona 1 · Le colline', level: 'Il basso di Grisbino', friends: 2, caged: 1, first: 'Primo passo' },
    () => { restarts += 1; },
    () => { menus += 1; });

  const body = document.getElementById('gameover-body');
  assert.equal(body.children.length, 6, 'riga, zona, tappa, caduti, gabbia e ripartenza');
  assert.equal(body.children[0].className, 'gameover-line');
  assert.ok(body.children[0].textContent.includes('Le 7 vite di Grisbino'), body.children[0].textContent);
  assert.equal(body.children[1].textContent, 'Zona 1 · Le colline');
  assert.equal(body.children[2].textContent, 'Tappa: Il basso di Grisbino');
  assert.equal(body.children[3].textContent, 'Amici caduti in questa zona: 2');
  assert.equal(body.children[4].textContent, 'Amici ancora in gabbia: 1, non possono entrare in campo.');
  assert.ok(body.children[5].textContent.includes('«Primo passo»'), 'manca la tappa da cui si riparte');

  const retry = document.getElementById('btn-gameover-retry');
  assert.equal(typeof retry.onclick, 'function', 'il pulsante di riavvio non ha un gestore');
  retry.onclick();
  assert.equal(restarts, 1, 'il pulsante non ricomincia la zona');

  const button = document.getElementById('btn-gameover-menu');
  assert.equal(typeof button.onclick, 'function', 'il pulsante del menu non ha un gestore');
  button.onclick();
  assert.equal(menus, 1, 'il pulsante non torna al menu');

  // Nella zona 7 cade Stefano, non Grisbino: il resoconto deve dire il nome
  // dell'eroe della zona e le sue vite, non le sette del gattone.
  ui.renderGameOver({ zone: 'Zona 7 · Le indagini di Stefano', level: 'Il primo caso di Stefano', hero: 'Stefano', heroLives: 5, friends: 1, caged: 0, first: 'Il primo caso di Stefano' },
    () => {}, () => {});
  const noirBody = document.getElementById('gameover-body');
  assert.ok(noirBody.children[0].textContent.startsWith('Stefano è caduto'), noirBody.children[0].textContent);
  assert.equal(/Grisbino/.test(noirBody.children[0].textContent), false, 'il resoconto nomina ancora Grisbino');
  assert.ok(noirBody.children[0].textContent.includes('ultima vita'), 'la riga di Stefano parla di vite di Grisbino');
  assert.equal(noirBody.children.length, 5, 'riga, zona, tappa, caduti e ripartenza');
  const restart = noirBody.children[noirBody.children.length - 1];
  assert.ok(restart.textContent.includes('5 vite'), restart.textContent);

  // Senza gabbie e senza caduti il corpo resta corto, senza righe a zero.
  ui.renderGameOver({ level: '', friends: 0, caged: 0 }, () => {}, () => {});
  assert.equal(document.getElementById('gameover-body').children.length, 1);
});

console.log(`\n${passed} test game over superati`);
