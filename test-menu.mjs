import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import { LEVELS, INTRO_LEVELS, NEW_START } from './src/levels.js';
import { normalizeProgress, newGameProgress, levelLock, resumeLevelIndex } from './src/progression.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));
const html = read('./index.html');
const css = read('./src/style.css');
const main = read('./src/main.js');
const ui = read('./src/ui.js');

const withDone = (ids, base = newGameProgress()) => {
  const progress = normalizeProgress({ ...base });
  for (const id of ids) progress.best[id] = { done: true, gems: 0 };
  return progress;
};

test('a partita nuova il pulsante porta alla prima lezione', () => {
  assert.equal(resumeLevelIndex(newGameProgress()), 0);
  assert.equal(LEVELS[0].id, 'intro-1');
});

test('il pulsante salta le lezioni già fatte', () => {
  assert.equal(resumeLevelIndex(withDone(['intro-1'])), 1);
  assert.equal(resumeLevelIndex(withDone(['intro-1', 'intro-2'])), 2);
  assert.equal(resumeLevelIndex(withDone(['intro-1', 'intro-2', 'intro-3'])), 3);
});

test('chi ha finito la zona 0 riparte dalla prima tappa aperta', () => {
  const progress = withDone(INTRO_LEVELS.map((level) => level.id));
  const index = resumeLevelIndex(progress);
  assert.equal(index, LEVELS.findIndex((level) => level.id === 'band-1'));
  assert.equal(levelLock(index, progress).locked, false);
});

test('un salvataggio vecchio non viene rispedito alla zona 0', () => {
  // Zona 0 vuota ma zone avanti: il tutorial conta come superato.
  const partial = withDone(['band-1']);
  const index = resumeLevelIndex(partial);
  assert.ok(index >= NEW_START, `atteso una tappa di zona 1, ricevuto ${LEVELS[index].id}`);
  assert.equal(LEVELS[index].tutorial, undefined);
  assert.equal(LEVELS[index].id, 'band-2');
  // Con la prima zona chiusa si riparte dalla seconda.
  const block = LEVELS.slice(NEW_START, NEW_START + 5).map((level) => level.id);
  assert.equal(resumeLevelIndex(withDone(block)), NEW_START + 5);
});

test('chi ha completato tutto resta sull’ultima tappa', () => {
  const all = LEVELS.map((level) => level.id);
  const base = { ...newGameProgress(), friends: ['Sbobburza', 'Brisé', 'Luca', 'Anna', 'Nino'] };
  assert.equal(resumeLevelIndex(withDone(all, base)), LEVELS.length - 1);
  // Senza gli amici l’ultima tappa resta chiusa: si riapre l’ultima accessibile.
  const noFriends = resumeLevelIndex(withDone(all));
  assert.equal(levelLock(noFriends, withDone(all)).locked, false);
  assert.notEqual(noFriends, LEVELS.length - 1);
});

test('la tappa proposta è sempre aperta, mai bloccata', () => {
  // Unisco i completamenti a blocchi interi, come farebbe una partita vera.
  const states = [
    [],
    ['intro-1'],
    INTRO_LEVELS.map((level) => level.id),
    LEVELS.slice(0, 9).map((level) => level.id),
    LEVELS.slice(0, 24).map((level) => level.id),
    LEVELS.map((level) => level.id).slice(0, 58),
  ];
  for (const ids of states) {
    const progress = withDone(ids);
    const index = resumeLevelIndex(progress);
    assert.ok(index >= 0 && index < LEVELS.length, `indice fuori scala: ${index}`);
    assert.equal(levelLock(index, progress).locked, false, `${LEVELS[index].id} è bloccata`);
  }
});

test('il menu ha un pulsante di avvio con etichetta e prossima tappa', () => {
  assert.ok(html.includes('id="btn-play"'), 'manca il pulsante principale');
  assert.ok(html.includes('id="play-label"'), 'manca l’etichetta Gioca/Continua');
  assert.ok(html.includes('id="play-next"'), 'manca la riga con la prossima tappa');
  assert.equal((html.match(/id="btn-play"/g) || []).length, 1, 'un solo pulsante principale');
});

test('il marchio è un emblema disegnato, non solo testo', () => {
  const mark = html.match(/<svg class="logo-mark"[\s\S]*?<\/svg>/);
  assert.ok(mark, 'manca l’emblema');
  assert.ok(mark[0].includes('viewBox="0 0 96 96"'), 'serve un viewBox proprio');
  assert.ok(mark[0].includes('role="img"') && mark[0].includes('aria-label='), 'emblema senza descrizione');
  assert.ok(mark[0].includes('fill="#6b2d8a"'), 'manca il cilindro viola');
  assert.ok(mark[0].includes('fill="#ffd23a"'), 'manca la piuma gialla');
  // Geometria dentro il viewBox: nessuna coordinata fuori dal badge 96×96.
  const shapes = [...mark[0].matchAll(/\bd="([^"]+)"/g)].map((match) => match[1]).join(' ');
  const numbers = (shapes.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  assert.ok(Math.min(...numbers) >= 0, `coordinata negativa: ${Math.min(...numbers)}`);
  assert.ok(Math.max(...numbers) <= 96, `coordinata fuori dal badge: ${Math.max(...numbers)}`);
  // Ordine di disegno: testa, poi cilindro e piuma sopra.
  const head = mark[0].indexOf('<ellipse cx="48" cy="55"');
  const hat = mark[0].indexOf('fill="#6b2d8a"');
  const feather = mark[0].indexOf('M62 13 C70 4');
  assert.ok(head >= 0 && hat > head, 'il cilindro deve stare sopra la testa');
  assert.ok(feather > hat, 'la piuma deve chiudere il disegno');
  assert.ok(html.includes('<span class="logo-kicker">T-Boy\'s</span>'), 'manca il kicker');
  assert.ok(html.includes('<span class="l2">Adventures in Furryland</span>'), 'manca il sottotitolo');
});

test('la tagline del menu non c’è più, con le sue regole CSS', () => {
  // Tolta su richiesta: era un riassunto dei contenuti che nessuno leggeva.
  assert.equal(html.includes('class="tag"'), false, 'tagline ancora nel menu');
  assert.equal(html.includes('quattro lezioni, 50 tappe'), false, 'testo della tagline ancora in pagina');
  assert.equal(css.includes('.tag {'), false, 'regola .tag rimasta nel CSS');
  assert.equal(css.includes('.touch-device .tag'), false, 'regola .tag touch rimasta nel CSS');
});

test('i comandi vivono in una finestra a comparsa che scorre', () => {
  // Fuori dal menu: la parte dettagliata sta in #commands, aperta dal pulsante
  // «Comandi e controller» e chiusa con Esc come gli altri pannelli.
  assert.equal(html.includes('<details'), false, 'nel menu non ci sono più details');
  const overlay = html.slice(html.indexOf('id="commands"'), html.indexOf('id="pause"'));
  for (const piece of ['id="commands-body"', 'class="commands-scroll"', 'id="controller-status"', 'id="btn-commands-close"']) {
    assert.ok(overlay.includes(piece), `manca ${piece} nella finestra dei comandi`);
  }
  assert.ok(html.includes('id="btn-commands"'), 'manca il pulsante che apre i comandi');
  // Il contenuto lo scrive ui.renderCommands() da src/commands.js.
  assert.ok(ui.includes('renderCommands()'), 'ui.js non riempie la finestra dei comandi');
  assert.ok(ui.includes("this._fillCommands($('commands-body'))"), 'la finestra legge il contenitore giusto');
  assert.ok(main.includes("openPanel('commands')"), 'main.js non apre il pannello');
  assert.match(ui, /import \{[^}]*commandGroups[^}]*\} from '\.\.\/commands\.js';/, 'i comandi non arrivano da src/commands.js');
  // La finestra scorre davvero e non sfonda lo schermo.
  assert.ok(/\.commands-scroll \{[^}]*overflow-y: auto/s.test(css), 'la finestra dei comandi non scorre');
  assert.ok(/\.commands-scroll \{[^}]*max-height:/s.test(css), 'la finestra dei comandi non ha un tetto di altezza');
  // Il link al progetto resta nel menu, sotto la mappa.
  const menu = html.slice(html.indexOf('id="menu"'), html.indexOf('id="commands"'));
  assert.ok(menu.includes('class="project-link"'), 'link progetto sparito dal menu');
  assert.ok(menu.includes('id="cards"'), 'manca il pannello della mappa');
});

test('il pulsante chiama la ripresa, non un indice fisso', () => {
  assert.ok(importsFrom(main, 'resumeLevelIndex', './progression.js'), 'main.js deve importare resumeLevelIndex');
  const handler = main.match(/getElementById\('btn-play'\)[\s\S]{0,220}?\}\);/);
  assert.ok(handler, 'manca il listener del pulsante');
  assert.ok(handler[0].includes('g.state !== \'menu\''), 'il pulsante deve agire solo dal menu');
  // Il pulsante riprende la tappa giusta e la apre con il caricamento davanti.
  assert.ok(handler[0].includes('launchLevel(resumeLevelIndex(progress))'), 'il pulsante deve riprendere la tappa giusta');
  assert.ok(ui.includes('updatePlayButton(progress)'), 'ui.js non aggiorna il pulsante');
  assert.ok(ui.includes("label.textContent = started ? 'Continua' : 'Gioca'"), 'etichette Gioca/Continua assenti');
  assert.ok(ui.includes("`${level.tutorial ? 'Lezione' : 'Tappa'} ${level.levelInBlock} · ${level.name}`"),
    'la riga sotto il pulsante deve usare la numerazione della mappa');
});

test('il foglio di stile copre hero, emblema e pulsante', () => {
  for (const selector of ['.menu-hero', '.logo-mark', '.logo-kicker', '.btn-play', '.btn-play-label', '.btn-play-next', '.commands-scroll']) {
    assert.ok(css.includes(selector), `manca ${selector}`);
  }
  assert.ok(css.includes('.btn-play:focus-visible'), 'manca il focus visibile del pulsante');
  assert.ok(css.includes('.touch-device .logo-mark'), 'manca la misura touch dell’emblema');
});
