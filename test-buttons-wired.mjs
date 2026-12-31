// I pulsanti del menu devono avere un gestore, non un undefined.
//
// Il difetto della 0.105.0: in src/main/panels.js due ascoltatori passavano la
// funzione per valore (`api.showHome`, `api.openCreditsPanel`) mentre le
// schermate non erano ancora state assegnate ad api. addEventListener con un
// gestore undefined non solleva niente e non registra niente: "Home" nell'hub e
// "Titoli di coda e crediti" nella home erano morti, in silenzio. Il gemello
// nell'hub funzionava solo perché era già dentro una lambda.
//
// Questo test guarda il bootstrap vero: monta il DOM finto, intercetta ogni
// addEventListener, importa src/main.js e poi preme i due pulsanti.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FakeNode, install, runFrames } from './test-dom.mjs';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const dom = install();
const registrations = [];
const originalAdd = FakeNode.prototype.addEventListener;
FakeNode.prototype.addEventListener = function addEventListener(type, handler) {
  registrations.push({ node: this, type, handler });
  return originalAdd.call(this, type, handler);
};

await import('./src/main.js');
FakeNode.prototype.addEventListener = originalAdd;

const game = dom.window.__grisbino;
const ui = game?.ui;
const id = (name) => dom.document.getElementById(name);
const visible = (node) => Boolean(node) && !node.classList.contains('hidden');
const fire = (node, type) => {
  const handlers = node.listeners.get(type) || [];
  for (const handler of handlers) {
    assert.equal(typeof handler, 'function', `#${node.id || '?'} ha un gestore ${typeof handler} per ${type}`);
    handler({ preventDefault() {}, target: node, currentTarget: node });
  }
  return handlers.length;
};

runFrames(3);

test('nessun ascoltatore registrato al via è undefined', () => {
  const broken = registrations.filter((entry) => typeof entry.handler !== 'function');
  const where = broken.map((entry) => `#${entry.node.id || '(senza id)'} ${entry.type}: ${String(entry.handler)}`);
  assert.deepEqual(where, [], `ascoltatori senza funzione: ${where.join(', ')}`);
  assert.ok(registrations.length > 20, `solo ${registrations.length} ascoltatori intercettati: il test non sta guardando il gioco`);
});

test('il codice non passa i membri di api per valore a un ascoltatore', () => {
  const offenders = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) { walk(path); continue; }
      if (!name.endsWith('.js')) continue;
      const source = readFileSync(path, 'utf8');
      const patterns = [
        /addEventListener\(\s*'[^']+'\s*,\s*api\.[\w$]+\s*\)/g,
        /\.(?:onclick|onchange|oninput|onsubmit)\s*=\s*api\.[\w$]+\s*;/g,
      ];
      for (const pattern of patterns) {
        for (const match of source.match(pattern) || []) offenders.push(`${path}: ${match.trim()}`);
      }
    }
  };
  walk('src');
  assert.deepEqual(offenders, [], `gestori legati per valore (vanno dentro una lambda: su api arrivano dopo): ${offenders.join(' | ')}`);
});

test('dalla home la label dei crediti apre i titoli di coda', () => {
  assert.equal(visible(ui.home), true, 'la home non è a schermo all\'avvio');
  assert.ok(fire(id('btn-credits-home'), 'click') > 0, '#btn-credits-home non ha ascoltatori');
  runFrames(1);
  assert.equal(game.state, 'credits', `cliccando i crediti lo stato è ${game.state}`);
  assert.equal(visible(ui.credits), true, 'lo schermo dei titoli è rimasto nascosto');
  assert.equal(visible(ui.home), false, 'la home è rimasta sotto i titoli');
});

test('chiudendo i titoli aperti dalla home si torna alla home, non all\'hub', () => {
  const close = id('btn-credits-menu').onclick;
  assert.equal(typeof close, 'function', 'il pulsante di chiusura dei titoli non ha gestore');
  close();
  runFrames(1);
  assert.equal(game.state, 'menu');
  assert.equal(ui.screen, 'home', `si è tornati su ${ui.screen}`);
  assert.equal(visible(ui.home), true, 'la home non è tornata a schermo');
  assert.equal(visible(ui.credits), false, 'i titoli sono rimasti aperti');
});

test('dall\'hub il pulsante Home riporta alla home', () => {
  fire(id('door-game'), 'click');
  runFrames(1);
  assert.equal(ui.screen, 'hub', `la porta del gioco porta su ${ui.screen}`);
  assert.ok(fire(id('btn-home'), 'click') > 0, '#btn-home non ha ascoltatori');
  runFrames(1);
  assert.equal(game.state, 'menu');
  assert.equal(ui.screen, 'home', `Home porta su ${ui.screen}`);
  assert.equal(visible(ui.home), true, 'la home non è a schermo');
  assert.equal(visible(ui.menu), false, 'l\'hub è rimasto acceso sotto la home');
});

test('la label dei crediti nell\'hub continua ad aprirli e a chiuderli', () => {
  fire(id('door-game'), 'click');
  runFrames(1);
  fire(id('btn-credits-hub'), 'click');
  runFrames(1);
  assert.equal(game.state, 'credits', `i crediti dall'hub portano a ${game.state}`);
  assert.equal(visible(ui.credits), true);
  id('btn-credits-menu').onclick();
  runFrames(1);
  assert.equal(game.state, 'menu');
  assert.equal(ui.screen, 'hub', `dai crediti dell'hub si torna su ${ui.screen}`);
});

console.log(`\n${passed} test superati`);
