// Il mirino del colpo a distanza: dove sta nel mondo, dove finisce sullo
// schermo e quando non si vede. La forma è nel CSS, quindi qui si controllano
// i numeri, le regole di visibilità e i punti in cui il mirino si aggancia al
// gioco (index.html, camera, HUD).
import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';
import {
  RETICLE_DISTANCE, RETICLE_HEIGHT, reticlePoint, reticleScreen, reticleVisible,
} from './src/reticle.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));

test('il mirino sta davanti al personaggio, all’altezza del tiro', () => {
  const ahead = reticlePoint({ p: { x: 0, y: 2, z: 0 }, facing: 0 });
  assert.ok(Math.abs(ahead.z - RETICLE_DISTANCE) < 1e-9, 'con la faccia su Z il mirino va su Z');
  assert.ok(Math.abs(ahead.x) < 1e-9, 'niente scarto laterale a faccia dritta');
  assert.equal(ahead.y, 2 + RETICLE_HEIGHT, 'il mirino sale con il terreno, non resta al suolo');
  // Faccia a destra: il gioco misura l’angolo da Z verso X, come i colpi.
  const right = reticlePoint({ p: { x: 0, y: 0, z: 0 }, facing: Math.PI / 2 });
  assert.ok(Math.abs(right.x - RETICLE_DISTANCE) < 1e-9, 'a novanta gradi il mirino va su X');
  assert.ok(Math.abs(right.z) < 1e-9, 'e non resta anche su Z');
  const back = reticlePoint({ p: { x: 0, y: 0, z: 0 }, facing: Math.PI });
  assert.ok(back.z < 0, 'chi si gira ha il mirino alle spalle');
});

test('il mirino segue la posizione del personaggio e i suoi parametri', () => {
  const spot = reticlePoint({ p: { x: 4, y: 1, z: -3 }, facing: 0 }, { distance: 2, height: 0.5 });
  assert.deepEqual(spot, { x: 4, y: 1.5, z: -1 });
  // Senza personaggio non c’è mirino: la partita non è ancora cominciata.
  assert.equal(reticlePoint(null), null);
  assert.equal(reticlePoint({ facing: 0 }), null);
  assert.deepEqual(reticlePoint({ p: { x: 0, y: 0, z: 0 } }), reticlePoint({ p: { x: 0, y: 0, z: 0 }, facing: 0 }), 'la faccia assente vale zero');
});

test('il centro dello schermo si calcola dalle coordinate della camera', () => {
  assert.deepEqual(reticleScreen({ x: 0, y: 0, z: 0.5 }, 800, 600), { x: 400, y: 300 });
  assert.deepEqual(reticleScreen({ x: -1, y: 1, z: 0 }, 800, 600), { x: 0, y: 0 }, 'angolo in alto a sinistra');
  assert.deepEqual(reticleScreen({ x: 1, y: -1, z: 0 }, 800, 600), { x: 800, y: 600 }, 'angolo in basso a destra');
  assert.deepEqual(reticleScreen({ x: 0.5, y: 0.5, z: 0 }, 100, 100), { x: 75, y: 25 }, 'i pixel si arrotondano');
});

test('fuori campo o dietro la camera il mirino si spegne invece di incollarsi al bordo', () => {
  assert.equal(reticleScreen({ x: 0, y: 0, z: 1 }, 800, 600), null, 'oltre il piano lontano');
  assert.equal(reticleScreen({ x: 0, y: 0, z: 1.4 }, 800, 600), null, 'dietro la camera');
  assert.equal(reticleScreen({ x: 0, y: 0, z: -1 }, 800, 600), null, 'davanti al piano vicino');
  assert.equal(reticleScreen({ x: 1.2, y: 0, z: 0 }, 800, 600), null, 'fuori a destra');
  assert.equal(reticleScreen({ x: 0, y: -1.05, z: 0 }, 800, 600), null, 'fuori in basso');
  assert.equal(reticleScreen({ x: 0, y: 0, z: 0 }, 0, 600), null, 'schermo senza larghezza');
  assert.equal(reticleScreen(null, 800, 600), null);
  assert.equal(reticleScreen({ x: NaN, y: 0, z: 0 }, 800, 600), null);
});

test('il mirino si vede solo in partita, con la fondina e senza blocchi', () => {
  assert.equal(reticleVisible({ playing: true, hasShot: true }), true);
  assert.equal(reticleVisible({ playing: true, hasShot: true, blocked: false }), true);
  assert.equal(reticleVisible({ playing: true, hasShot: false }), false, 'prima della fondina non c’è niente da mirare');
  assert.equal(reticleVisible({ playing: false, hasShot: true }), false, 'in menu e in pausa il mirino non c’entra');
  assert.equal(reticleVisible({ playing: true, hasShot: true, blocked: true }), false);
  assert.equal(reticleVisible(), false);
});

test('il mirino è quattro tacche di pixel nel markup, dentro l’HUD', () => {
  const html = read('./index.html');
  const hud = html.slice(html.indexOf('id="hud"'), html.indexOf('id="toast"'));
  assert.ok(hud.includes('id="reticle"'), 'il mirino vive dentro #hud, così sparisce con lui');
  assert.ok(hud.includes('<div id="reticle" class="hidden" aria-hidden="true">'), 'parte spento e non si legge agli screen reader');
  const node = hud.slice(hud.indexOf('id="reticle"'), hud.indexOf('</div>', hud.indexOf('id="reticle"')));
  assert.equal((node.match(/<span><\/span>/g) || []).length, 4, 'una tacca per lato');
  assert.equal(html.includes('id="reticle"', html.indexOf('id="reticle"') + 1), false, 'un mirino solo');
});

test('il CSS disegna le quattro tacche e niente cerchi', () => {
  const css = read('./src/style.css');
  const block = css.slice(css.lastIndexOf('#reticle {'));
  assert.ok(block.includes('position: fixed'), 'il mirino sta sopra il gioco, non nel flusso');
  assert.ok(block.includes('pointer-events: none'), 'il mirino non ruba il click');
  assert.ok(block.includes('margin: -5px 0 0 -5px'), 'il transform segna il centro della croce');
  assert.ok(block.includes('drop-shadow'), 'senza bordo scuro il mirino sparisce sui muri chiari');
  for (const nth of [1, 2, 3, 4]) assert.ok(block.includes(`#reticle span:nth-child(${nth})`), `manca la tacca ${nth}`);
  assert.equal(block.includes('border-radius'), false, 'il mirino è di pixel, non di cerchi');
  assert.ok(!/animation|transition/.test(block), 'il mirino non si muove da solo');
});

test('la posizione arriva dalla camera, dopo il disegno', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes('updateReticle();'), 'il ciclo non disegna il mirino');
  const render = main.indexOf('retro.render(scene, view');
  assert.ok(render > 0 && main.indexOf('const view = drawCamera();') < render, 'il disegno non usa la camera del fotogramma');
  assert.ok(main.indexOf('updateReticle();') > render, 'il mirino va proiettato con la matrice appena usata dal render');
  assert.ok(main.includes('updateReticle,'), 'la schermata della camera non è destrutturata');

  const camera = read('./src/main/camera.js');
  assert.ok(camera.includes("from '../reticle.js'"), 'la camera non conosce il mirino');
  // Anche il mirino passa da `drawCamera()`: nelle viste ortografiche la
  // proiezione è quella della telecamera che ha appena disegnato, non della
  // prospettica di gioco.
  assert.ok(camera.includes('.project(drawCamera())'), 'la posizione va proiettata con la camera del disegno');
  // Il duello non ha mirino: i combattenti colpiscono con l'arma in mano, non
  // sparano, e la croce indicava un colpo che non esiste.
  assert.equal(camera.includes('duel-fight'), false, 'la camera chiede ancora il mirino del duello');
  assert.ok(camera.includes('reticleScreen(reticleVector, innerWidth, innerHeight)'), 'i pixel sono quelli della finestra');
  assert.ok(camera.includes("playing: g.state === 'play'"), 'il mirino non guarda lo stato');
  assert.ok(camera.includes('progress.kit?.slices === true'), 'prima della fondina il mirino non ha senso');
  assert.ok(camera.includes('ui.setReticle(spot.x, spot.y, true)'), 'la posizione non arriva all’HUD');
  // Un vettore solo, fuori dalla funzione: nessuna allocazione per fotogramma.
  assert.ok(camera.includes('const reticleVector = new THREE.Vector3()'), 'il vettore del mirino non è dichiarato una volta sola');
  const start = camera.indexOf('function updateReticle(');
  const body = camera.slice(start, camera.indexOf('\n}\n', start));
  assert.equal(body.includes('new THREE.Vector3()'), false, 'nessuna allocazione per fotogramma');
});

test('l’HUD accende, spegne e sposta il mirino senza ridisegnarlo a vuoto', () => {
  const hud = read('./src/ui/hud.js');
  assert.ok(hud.includes('setReticle(x, y, on) {'), 'manca il metodo del mirino');
  assert.ok(hud.includes("node.classList.toggle('hidden', !show)"), 'il mirino non si spegne');
  assert.ok(hud.includes('translate3d(${left}px, ${top}px, 0)'), 'il mirino non si sposta col transform');
  assert.ok(hud.includes('this._reticleX === left && this._reticleY === top'), 'riscrive il transform anche da fermo');
  const core = read('./src/ui/core.js');
  assert.ok(core.includes("this.reticleEl = $('reticle')"), 'il nodo del mirino non viene letto');
  // Il mirino non importa niente: è matematica, e si prova senza DOM né three.
  const source = read('./src/reticle.js');
  assert.equal(/^import /m.test(source), false, 'reticle.js non deve importare altro');
  assert.equal(source.includes('document.'), false, 'reticle.js non tocca il DOM');
});

console.log(`\n${passed} test sul mirino superati.`);
