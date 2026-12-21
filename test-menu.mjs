import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, INTRO_LEVELS, NEW_START } from './src/levels.js';
import { normalizeProgress, newGameProgress, levelLock, resumeLevelIndex } from './src/progression.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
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
  const base = { ...newGameProgress(), friends: ['Sbvrzia', 'Brisé', 'Luca', 'Anna', 'Nino'] };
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

test('i comandi sono richiusi in un details, non un muro di testo', () => {
  const details = html.match(/<details class="help">([\s\S]*?)<\/details>/);
  assert.ok(details, 'manca il details dei comandi');
  assert.ok(details[1].includes('<summary>Comandi e controller</summary>'), 'summary assente');
  assert.ok(details[1].includes('class="controls"'), 'manca il blocco desktop');
  assert.ok(details[1].includes('class="controls controller-help"'), 'manca il blocco controller');
  assert.equal(details[1].includes('touch'), false, 'il blocco dei comandi touch è ancora nel menu');
  assert.equal(details[1].includes('desktop-only'), false, 'la classe desktop-only è rimasta nel menu');
  assert.ok(details[1].includes('id="controller-status"'), 'manca lo stato del controller');
  assert.equal((html.match(/<details/g) || []).length, 1, 'un solo details nel menu');
  // Il link al progetto del menu resta fuori dal pannello richiudibile (la
  // pagina per telefono ha i suoi, prima del menu: si guarda solo dentro #menu).
  const menu = html.slice(html.indexOf('id="menu"'));
  assert.ok(menu.indexOf('class="project-link"') > menu.indexOf('</details>'), 'link progetto fuori dal details');
});

test('il pulsante chiama la ripresa, non un indice fisso', () => {
  assert.ok(main.includes("import { normalizeProgress, newGameProgress, levelLock, nextLevelIndex, resumeLevelIndex"),
    'main.js deve importare resumeLevelIndex');
  const handler = main.match(/getElementById\('btn-play'\)[\s\S]{0,220}?\}\);/);
  assert.ok(handler, 'manca il listener del pulsante');
  assert.ok(handler[0].includes('g.state !== \'menu\''), 'il pulsante deve agire solo dal menu');
  assert.ok(handler[0].includes('startLevel(resumeLevelIndex(progress))'), 'il pulsante deve riprendere la tappa giusta');
  assert.ok(ui.includes('updatePlayButton(progress)'), 'ui.js non aggiorna il pulsante');
  assert.ok(ui.includes("label.textContent = started ? 'Continua' : 'Gioca'"), 'etichette Gioca/Continua assenti');
  assert.ok(ui.includes("`${level.tutorial ? 'Lezione' : 'Tappa'} ${level.levelInBlock} · ${level.name}`"),
    'la riga sotto il pulsante deve usare la numerazione della mappa');
});

test('il foglio di stile copre hero, emblema e pulsante', () => {
  for (const selector of ['.menu-hero', '.logo-mark', '.logo-kicker', '.btn-play', '.btn-play-label', '.btn-play-next', '.help summary']) {
    assert.ok(css.includes(selector), `manca ${selector}`);
  }
  assert.ok(css.includes('.btn-play:focus-visible'), 'manca il focus visibile del pulsante');
  assert.ok(css.includes('.touch-device .logo-mark'), 'manca la misura touch dell’emblema');
});
