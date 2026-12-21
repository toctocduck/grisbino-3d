// GAME OVER: la regola della squadra a terra, la schermata e il suo unico
// pulsante. I test sulla catena di morte leggono il sorgente, perché main.js
// richiede three, DOM e un canvas vero.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { teamWiped, pickReserve } from './src/avatar.js';

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
};
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

await test('teamWiped distingue la squadra a terra dall’assenza di squadra', () => {
  // Nessun amico è ancora caduto: non è un game over ma un ritorno al checkpoint.
  assert.equal(teamWiped({ used: [], freed: [], caged: [] }), false);
  assert.equal(teamWiped({ used: [], freed: ['Joe', 'Alex'] }), false);
  assert.equal(teamWiped({}), false, 'stato vuoto: nessuna squadra');
  assert.equal(teamWiped(), false, 'nessun argomento');
  // Un amico è caduto e nessuno può sostituirlo.
  assert.equal(teamWiped({ used: ['Joe'], freed: ['Joe'] }), true);
  assert.equal(teamWiped({ used: ['Joe', 'Alex'], freed: ['Joe', 'Alex'] }), true);
  // Un amico è caduto ma ne resta un altro libero: si continua.
  assert.equal(teamWiped({ used: ['Joe'], freed: ['Joe', 'Alex'] }), false);
  assert.equal(pickReserve(['Joe', 'Alex'], ['Joe'])?.name, 'Alex');
  // Amici liberati ma rinchiusi in questa tappa: non sono riserve.
  assert.equal(teamWiped({ used: ['Joe', 'Alex'], freed: ['Joe', 'Alex'], caged: ['Alex'] }), true);
  // Un nome sconosciuto nell'elenco degli usati non brucia un amico disponibile.
  assert.equal(teamWiped({ used: ['Nessuno'], freed: ['Joe'] }), false);
  // Non tocca gli argomenti che riceve.
  const used = ['Joe'];
  teamWiped({ used, freed: ['Joe'] });
  assert.deepEqual(used, ['Joe']);
});

await test('la schermata GAME OVER ha titolo, testo e un solo pulsante', () => {
  const html = read('./index.html');
  const start = html.indexOf('<div id="gameover"');
  assert.ok(start > 0, 'manca il contenitore #gameover');
  const block = html.slice(start, html.indexOf('</div>\n  </div>\n\n  <div id="minigame"', start));
  assert.ok(block.includes('class="overlay hidden"'), 'la schermata parte nascosta');
  assert.ok(block.includes('role="dialog"') && block.includes('aria-modal="true"'), 'serve un dialogo modale');
  assert.ok(block.includes('aria-labelledby="gameover-title"'), 'il dialogo deve puntare al titolo');
  assert.ok(block.includes('GAME OVER!'), 'manca il titolo con il punto esclamativo');
  assert.ok(block.includes('id="gameover-body"'), 'manca il corpo con i dettagli');
  assert.equal((block.match(/<button/g) || []).length, 1, 'un solo pulsante: niente «riprova»');
  assert.ok(block.includes('id="btn-gameover-menu"'), 'manca il pulsante del menu');
  assert.ok(block.includes('>Torna al menu</button>'), 'il pulsante deve dire «Torna al menu»');
});

await test('la UI sa disegnare la schermata e collegare il pulsante', () => {
  const ui = read('./src/ui.js');
  assert.ok(ui.includes("this.gameover = $('gameover');"), 'la UI non aggancia #gameover');
  assert.ok(ui.includes('renderGameOver(stats = {}, onMenu)'), 'manca renderGameOver');
  assert.ok(ui.includes('btn-gameover-menu'), 'il pulsante non viene collegato');
  assert.ok(ui.includes('la squadra è a terra'), 'manca la spiegazione della sconfitta');
  assert.ok(ui.includes('gameover-caged'), 'gli amici in gabbia non vengono spiegati');
  assert.ok(ui.includes("$('gameover-body')"), 'il corpo non viene riempito');
  // Niente escamotage: la schermata non offre una via diversa dal menu.
  const method = ui.slice(ui.indexOf('renderGameOver(stats'), ui.indexOf('renderFailure(reason'));
  assert.ok(method.length > 200, 'metodo renderGameOver non trovato');
  assert.ok(!method.includes('btn-next'), 'GAME OVER non deve riusare il pulsante «Prossimo livello»');
  assert.ok(!method.includes('onRetry'), 'GAME OVER non offre un «Riprova»');
});

await test('main.js usa la regola e apre la schermata solo con la squadra a terra', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes("import { deathOutcome, teamWiped, zoneEntry, reserveCount, zoneFriendNames, zonePool } from './avatar.js';"));
  assert.ok(main.includes('function noTeamLeft()'), 'manca il controllo della squadra');
  assert.ok(main.includes('function gameOver()'), 'manca la funzione del game over');
  assert.ok(main.includes("g.state = 'gameover';"), 'lo stato di gioco non cambia');
  assert.ok(main.includes('ui.renderGameOver({ level: def?.name'), 'la schermata non riceve la tappa');
  assert.ok(main.includes('ui.show(ui.gameover, true);'), 'la schermata non viene mostrata');
  assert.ok(main.includes('ui.show(ui.gameover, false)'), 'la schermata non viene mai chiusa');
  assert.ok(main.includes("else if (g.state === 'gameover') overlay = ui.gameover;"), 'tastiera e gamepad non raggiungono il pulsante');
  assert.ok(main.includes('stopMusic()'), 'la musica deve fermarsi');

  // Dentro handleDeath il game over viene prima del ritorno al checkpoint.
  const death = main.slice(main.indexOf('function handleDeath()'), main.indexOf('function backToGrisbino()'));
  const wipeAt = death.indexOf('if (teamWiped({ used: g.usedAvatars, freed: availableFriends(), caged })) { gameOver(); return; }');
  const refillAt = death.indexOf('refillAtCheckpoint();');
  assert.ok(wipeAt > 0, 'handleDeath non controlla la squadra a terra');
  assert.ok(refillAt > wipeAt, 'il checkpoint deve restare l’ultima risorsa');
  assert.ok(death.indexOf('backToGrisbino(); return;') < wipeAt, 'chi è in campo torna Grisbino prima del game over');

  // La caduta nel vuoto non chiama riserve ma può chiudere la partita.
  const fall = main.slice(main.indexOf('if (events.fell) {'), main.indexOf('if (player.hp <= 0) handleDeath();'));
  assert.ok(fall.includes('if (noTeamLeft()) gameOver(); else refillAtCheckpoint();'), 'la caduta non chiude la partita con la squadra a terra');

  // Dopo la morte il frame si ferma: niente collisioni o HUD di un gioco finito.
  assert.ok(main.includes('if (player.hp <= 0) handleDeath();\n  if (g.state !== \'play\') return;'));
});

await test('il game over non è un livello fallito e non cancella i progressi', () => {
  const main = read('./src/main.js');
  const fn = main.slice(main.indexOf('function gameOver()'), main.indexOf('function handleDeath()'));
  assert.ok(!fn.includes('failLevel'), 'il game over non passa dal livello fallito');
  assert.ok(!fn.includes('renderFailure'), 'il game over non riusa la schermata di sconfitta');
  assert.ok(!fn.includes('persist()'), 'il game over non deve riscrivere il salvataggio');
  assert.ok(!fn.includes('startLevel'), 'il game over non deve riavviare la tappa');
  assert.ok(!fn.includes('progress.best'), 'il game over non registra record');
  // Il pulsante chiude la schermata e torna al menu.
  assert.ok(/ui\.renderGameOver\([\s\S]{0,200}toMenu\(\)/.test(fn), 'il pulsante non torna al menu');
  // La pausa non deve sovrapporsi alla schermata di sconfitta.
  const pause = main.slice(main.indexOf('function setPause(on)'), main.indexOf('/* ---------- console dei codici'));
  assert.ok(pause.includes("if (!minigamePause && g.state !== 'play' && g.state !== 'paused') return;"), 'la pausa deve ignorare lo stato di game over');
});

await test('la schermata è leggibile e raggiungibile senza mouse', () => {
  const css = read('./src/style.css');
  assert.ok(css.includes('#gameover {'), 'manca lo stile di #gameover');
  assert.ok(css.includes('.gameover-title'), 'manca lo stile del titolo');
  assert.ok(/#gameover[^{]*\{[^}]*z-index/.test(css), 'la schermata deve stare sopra il gioco');
  assert.ok(css.includes('.gameover-panel button'), 'il pulsante deve avere una regola propria');
  // Il pulsante è dentro il pannello: la navigazione da tastiera passa da ui.focusStep.
  const html = read('./index.html');
  const block = html.slice(html.indexOf('<div id="gameover"'));
  assert.ok(block.indexOf('<button') < block.indexOf('</div>\n  </div>'), 'il pulsante deve stare nel pannello');
});

await test('renderGameOver scrive il pannello e collega il pulsante, su un DOM finto', async () => {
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
  let clicks = 0;
  ui.renderGameOver({ level: 'Il basso di Grisbino', friends: 2, caged: 1 }, () => { clicks += 1; });

  const body = document.getElementById('gameover-body');
  assert.equal(body.children.length, 4, 'riga, tappa, caduti e gabbia');
  assert.equal(body.children[0].className, 'gameover-line');
  assert.ok(body.children[0].textContent.includes('la squadra è a terra'));
  assert.equal(body.children[1].textContent, 'Tappa: Il basso di Grisbino');
  assert.equal(body.children[2].textContent, 'Amici caduti in questa zona: 2');
  assert.equal(body.children[3].textContent, 'Amici ancora in gabbia: 1, non possono entrare in campo.');

  const button = document.getElementById('btn-gameover-menu');
  assert.equal(typeof button.onclick, 'function', 'il pulsante non ha un gestore');
  button.onclick();
  assert.equal(clicks, 1, 'il pulsante non torna al menu');

  // Senza gabbie e senza caduti il corpo resta corto, senza righe a zero.
  ui.renderGameOver({ level: '', friends: 0, caged: 0 }, () => {});
  assert.equal(document.getElementById('gameover-body').children.length, 1);
});

console.log(`\n${passed} test game over superati`);
