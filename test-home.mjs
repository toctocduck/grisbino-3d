import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import {
  MenuStage, STAGE_MODE, STAGE_PANELS, STAGE_PLAN, STAGE_WIDTH, STAGE_HEIGHT,
  buildDiorama, orbitPose, spreadOf, stageLevelFor, stageModeFor, stagePalette, stageSeedFor,
} from './src/menu-stage.js';
import { LEVELS } from './src/levels.js';
import { WAVE_LEVEL } from './src/waves.js';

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

/* ---------- il piano: che fondo tocca a ogni pannello ---------- */

test('ogni pannello del palco ha un piano, e i pannelli visivi si alternano', () => {
  // La richiesta era variare: due sezioni di fila non hanno mai lo stesso fondo.
  const order = ['hub', 'codex', 'collection', 'saves', 'waves', 'commands'];
  for (const panel of STAGE_PANELS) {
    assert.ok(STAGE_PLAN[panel], `manca il piano di ${panel}`);
    assert.ok(Object.keys(STAGE_MODE).includes(stageModeFor(panel)), `modo sconosciuto per ${panel}`);
  }
  const modes = new Set(order.map(stageModeFor));
  assert.ok(modes.has('scene'), 'nessun pannello mostra la scena 3D');
  assert.ok(modes.has('shader'), 'nessun pannello usa lo shader');
  for (let i = 1; i < order.length; i++) {
    if (order[i] === 'commands') continue; // i comandi arrivano dal menu, non dalla scheda prima
    assert.notEqual(stageModeFor(order[i]), stageModeFor(order[i - 1]),
      `${order[i - 1]} e ${order[i]} hanno lo stesso fondo`);
  }
});

test('home e hub guardano la zona Gossolombolo, la raccolta un\'altra mappa', () => {
  const gossolombolo = LEVELS.find((level) => level.id === 'carpaneto-1');
  assert.ok(gossolombolo, 'manca la prima tappa della zona Gossolombolo');
  assert.ok(gossolombolo.name.includes('Gossolombolo'), 'la zona non è Gossolombolo');
  for (const panel of ['home', 'hub']) {
    assert.equal(stageModeFor(panel), 'scene');
    assert.equal(stageLevelFor(panel).id, 'carpaneto-1');
  }
  assert.equal(stageLevelFor('collection').id, 'silicio-1');
  assert.equal(stageLevelFor('waves'), WAVE_LEVEL);
  // Le schede di servizio non hanno una mappa: shader e seme fisso.
  for (const panel of ['codex', 'saves', 'commands']) {
    assert.equal(stageModeFor(panel), 'shader');
    assert.equal(stageLevelFor(panel), null);
    assert.ok(Number.isFinite(stageSeedFor(panel)), `seme non numerico per ${panel}`);
  }
  assert.equal(stageModeFor('tome'), 'none', 'il tomo resta sull’illustrazione');
  assert.equal(stageModeFor('pannello-inventato'), 'none', 'un pannello sconosciuto spegne il palco');
});

test('le palette degli shader sono tre e diverse fra loro', () => {
  const seeds = ['codex', 'saves', 'commands'].map(stageSeedFor);
  assert.equal(new Set(seeds).size, 3, 'due pannelli condividono il seme');
  for (const seed of seeds) {
    const palette = stagePalette(seed);
    for (const key of ['sky0', 'sky1', 'hill', 'ground', 'accent']) {
      assert.equal(palette[key].length, 3, `${key} non è un colore RGB`);
      for (const channel of palette[key]) assert.ok(channel >= 0 && channel <= 1, `${key} fuori scala`);
    }
  }
  // Seme sconosciuto: si ricade sulla prima palette invece di disegnare nero.
  assert.deepEqual(stagePalette(9999), stagePalette(11));
});

/* ---------- camera e scena ---------- */

test('la camera gira attorno alla mappa senza mai stare ferma', () => {
  const start = orbitPose(0, 60);
  const later = orbitPose(10, 60);
  assert.notEqual(start.x, later.x, 'la camera non si è mossa');
  assert.ok(start.y > 0 && later.y > 0, 'altezza negativa: si guarderebbe da sotto');
  assert.equal(start.lookX, 0);
  assert.equal(start.lookZ, 0);
  // Il raggio cresce con la mappa: una mappa grande si guarda da più lontano.
  const near = Math.hypot(orbitPose(3, 20).x, orbitPose(3, 20).z);
  const far = Math.hypot(orbitPose(3, 120).x, orbitPose(3, 120).z);
  assert.ok(far > near * 3, 'il raggio non segue l’ampiezza della mappa');
  // Tempo assente o sporco: nessun NaN.
  assert.ok(Number.isFinite(orbitPose(undefined, undefined).x));
});

test('lo spread misura i punti e non si spaventa se mancano', () => {
  assert.equal(spreadOf([{ x: 0, z: 0 }, { x: 30, z: 0 }]), 30);
  assert.ok(spreadOf([{ x: 0, z: 0 }, { x: 0, z: -12 }]) >= 12);
  assert.equal(spreadOf([]), 40);
  assert.equal(spreadOf(null), 40);
  assert.equal(spreadOf([{ nope: true }]), 40);
  assert.ok(spreadOf([{ x: 1, z: 1 }]) >= 12, 'una mappa puntiforme resta guardabile');
});

test('il diorama è il mondo vero, con luci e nebbia del livello', () => {
  const level = LEVELS.find((entry) => entry.id === 'carpaneto-1');
  const diorama = buildDiorama(level);
  assert.ok(diorama.scene && diorama.world, 'manca scena o mondo');
  assert.ok(diorama.scene.children.length >= 3, 'mancano le luci');
  assert.ok(diorama.spread >= 12, 'ampiezza non calcolata');
  assert.ok(Array.isArray(diorama.world.path) && diorama.world.path.length > 2, 'manca il percorso della mappa');
  assert.ok(diorama.scene.fog, 'manca la nebbia: il fondo non si stacca');
  // Un livello rotto non deve far cadere il menu.
  const fake = buildDiorama({ id: 'finto', sky: [0x112233, 0x445566] }, () => ({ path: [] }));
  assert.ok(fake.scene, 'il diorama di riserva non si costruisce');
});

test('senza canvas il palco non solleva e resta spento', () => {
  const stage = new MenuStage();
  assert.equal(stage.ok, false);
  assert.equal(stage.mode, 'none');
  assert.equal(stage.show('home'), 'scene', 'il piano resta leggibile anche senza GPU');
  assert.equal(stage.ok, false, 'senza tele il palco non può accendersi');
  assert.equal(stage.update(0.016), false);
  // Canvas che rifiuta il contesto: si annota l’errore e si va avanti.
  const dead = { width: STAGE_WIDTH, height: STAGE_HEIGHT, getContext: () => null };
  const broken = new MenuStage({ shaderCanvas: dead, sceneCanvas: dead });
  assert.equal(broken.show('codex'), 'shader');
  assert.equal(broken.ok, false);
  assert.ok(typeof broken.error === 'string');
  // Spegnere il palco azzera tutto senza errori.
  assert.equal(broken.show('none'), 'none');
  assert.equal(broken.update(0.016), false);
});

/* ---------- home, porte, palco nel documento ---------- */

test('la home ha due porte verticali con titolo grande e cliccabile', () => {
  const home = html.slice(html.indexOf('id="home"'), html.indexOf('id="menu"'));
  for (const id of ['door-game', 'door-tome']) {
    assert.ok(home.includes(`id="${id}"`), `manca la porta ${id}`);
    assert.ok(home.includes(`<button id="${id}"`), `la porta ${id} non è un pulsante`);
  }
  assert.equal((home.match(/class="door-title"/g) || []).length, 2, 'servono due titoli');
  assert.ok(home.includes('>Il gioco<'), 'manca il titolo della porta del gioco');
  assert.ok(home.includes('>Il tomo<'), 'manca il titolo della porta del tomo');
  // L'illustrazione resta nella porta del tomo, animata dal CSS.
  assert.ok(home.includes('grisbino-sfondo-menu.svg'), 'manca l’illustrazione del tomo');
  assert.ok(css.includes('@keyframes tome-drift'), 'l’illustrazione non scorre');
  assert.ok(/\.door-title \{[^}]*clamp\(/s.test(css), 'il titolo non è proporzionato alla colonna');
  assert.ok(/\.door-art img \{[^}]*animation: tome-drift/s.test(css), 'l’animazione non è agganciata');
});

test('il palco ha due tele e il CSS ne mostra una sola', () => {
  assert.ok(html.includes('id="stage"'), 'manca il palco');
  assert.ok(html.includes('id="stage-3d"'), 'manca la tela 3D');
  assert.ok(html.includes('id="stage-shader"'), 'manca la tela dello shader');
  assert.ok(html.includes('width="320" height="180"'), 'le tele non sono a bassa risoluzione');
  assert.ok(/body\[data-stage="scene"\] #stage-3d/.test(css), 'il CSS non accende la tela 3D');
  assert.ok(/body\[data-stage="shader"\] #stage-shader/.test(css), 'il CSS non accende lo shader');
  assert.ok(/body\[data-screen="home"\] #stage \{ right: 50%/.test(css), 'sulla home il palco non è a mezza pagina');
  assert.ok(/html\.mobile-gate #stage \{ display: none/s.test(css), 'il palco non è spento su telefono');
  assert.ok(/#home \.home-doors \{[^}]*display: grid;[^}]*grid-template-columns: 1fr 1fr/s.test(css), 'le porte non sono due colonne');
  assert.ok(/image-rendering: pixelated/.test(css), 'le tele non sono pixel art');
});

test('l\'hub è un elenco verticale con tutti i contenuti del gioco', () => {
  const menu = html.slice(html.indexOf('id="menu"'), html.indexOf('id="commands"'));
  const nav = menu.slice(menu.indexOf('class="hub-nav"'), menu.indexOf('</nav>'));
  for (const id of ['btn-play', 'btn-codex', 'btn-collection', 'btn-saves', 'btn-waves', 'btn-commands', 'btn-library']) {
    assert.ok(nav.includes(`id="${id}"`), `manca ${id} nell’elenco`);
  }
  assert.equal((html.match(/id="btn-play"/g) || []).length, 1, 'un solo pulsante principale');
  assert.ok(menu.includes('id="cards"'), 'manca il riquadro della mappa');
  assert.ok(menu.includes('id="btn-home"'), 'manca il ritorno alla home');
  assert.ok(/\.hub-body \{[^}]*grid-template-columns/s.test(css), 'l’hub non è a due colonne');
  assert.ok(/\.hub-item \{[^}]*font-size: calc\(18px/s.test(css), 'le voci del menu non sono più grandi di prima');
});

test('la pagina del libro è il tomo, con le due introduzioni', () => {
  const library = html.slice(html.indexOf('id="library"'));
  assert.ok(library.includes('>Il tomo<'), 'manca il titolo del tomo');
  assert.ok(library.includes('introduzioni.html'), 'manca il link alle due introduzioni');
  assert.ok(library.includes('id="book-left"') && library.includes('id="book-right"'), 'manca il libro a due facciate');
  assert.ok(css.includes('#library.overlay'), 'il tomo non ha l’illustrazione dietro');
  assert.ok(css.includes('grisbino-sfondo-menu.svg'), 'manca l’illustrazione del tomo');
});

/* ---------- filo tra main.js, ui.js e il palco ---------- */

test('main.js accende il palco in un punto solo e spegne il fondale 2D', () => {
  assert.ok(main.includes("import { MenuStage } from './menu-stage.js';"), 'manca l’import del palco');
  assert.ok(main.includes('const stage = new MenuStage({'), 'manca l’istanza');
  assert.ok(main.includes('document.body.dataset.stage'), 'il modo non arriva al CSS');
  assert.ok(main.includes('function stagePanelFor(state)'), 'manca la mappatura stato → pannello');
  assert.ok(main.includes("if (state === 'menu') return ui.screen === 'home' ? 'home' : 'hub';"), 'home e hub non si distinguono');
  assert.ok(main.includes('if (stagePanel !== stage.panel) {'), 'il palco viene riacceso a ogni fotogramma');
  assert.ok(main.includes('const backdropScreen = stage.ok ? null : backdropScreenFor('), 'due fondi sullo stesso pannello');
});

test('le schermate: home, hub e tomo hanno ciascuna la sua porta', () => {
  assert.ok(main.includes('function showHome()'), 'manca showHome');
  assert.ok(main.includes('function toMenu()'), 'manca toMenu');
  assert.ok(main.includes("function showTome() {\n  api.openPanel('library', 'home');\n}"), 'la porta del tomo non apre il libro');
  assert.ok(main.includes("ui.setScreen('home')") && main.includes("ui.setScreen('hub')"), 'la schermata corrente non viene scritta');
  assert.ok(main.includes("document.getElementById('door-game')"), 'manca il listener della porta del gioco');
  assert.ok(main.includes("document.getElementById('door-tome')"), 'manca il listener della porta del tomo');
  assert.ok(main.includes("document.getElementById('btn-home')"), 'manca il ritorno alla home');
  assert.ok(main.includes('showHome(); requestAnimationFrame(loop);'), 'il sito non parte dalla home');
  // Dalla home si torna alla home, non all'hub.
  assert.ok(main.includes("if (back === 'home') { api.showHome(); return; }"), 'il ritorno alla home non è gestito');
  assert.ok(main.includes(": (g.state === 'menu' && ui.screen === 'home') ? 'home' : 'menu');"), 'il pannello non sa da dove arriva');
});

test('ui.js conosce home e comandi e sa che schermata è aperta', () => {
  assert.ok(main.includes('ui.show(ui.home, true)'), 'la home non viene mostrata da nessuno');
  const ui = read('./src/ui.js');
  assert.ok(ui.includes("this.home = $('home');"), 'ui.js non conosce la home');
  assert.ok(ui.includes("this.commands = $('commands');"), 'ui.js non conosce la finestra dei comandi');
  assert.ok(ui.includes('setScreen(name)'), 'manca setScreen');
  assert.ok(ui.includes('document.body.dataset.screen = screen;'), 'la schermata non arriva al CSS');
  assert.ok(ui.includes('renderCommands()'), 'manca il riempimento dei comandi');
});

test('la scena del palco disegna trenta volte al secondo e tiene due mappe', () => {
  // Il renderer è iniettato: senza GPU si contano i disegni lo stesso, e il
  // palco resta una cosa vera da provare invece di un ramo spento.
  const renders = [];
  const renderer = {
    renders,
    setPixelRatio() {},
    setSize() {},
    render() { renders.push(1); },
    dispose() { this.disposed = true; },
  };
  const fake = { width: STAGE_WIDTH, height: STAGE_HEIGHT, getContext: () => null };
  const stage = new MenuStage({ shaderCanvas: fake, sceneCanvas: fake, renderer });
  assert.equal(stage.show('home'), 'scene');
  assert.equal(stage.ok, true, 'il palco non si accende con il canvas finto');
  for (let frame = 0; frame < 30; frame++) stage.update(0.016);
  const drawn = stage.renderer.renders.length;
  assert.ok(drawn >= 10 && drawn <= 20, `attesi circa quindici disegni in mezzo secondo, ricevuti ${drawn}`);
  // Due mappe al massimo: la terza buttata via è la più vecchia.
  stage.show('collection');
  stage.show('waves');
  assert.ok(stage.dioramas.size <= 2, `mappe in memoria: ${stage.dioramas.size}`);
  assert.equal(stage.dioramas.has('carpaneto-1'), false, 'la mappa più vecchia non è stata liberata');
  stage.dispose();
  assert.equal(stage.ok, false);
  assert.equal(stage.mode, 'none');
});

console.log(`\n${passed} test sulla home e sul palco superati.`);
