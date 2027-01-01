import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import {
  REMASTER_MAX_SCALE, REMASTER_PIXELS_BUDGET,
  applyRemaster, remasterResolution, remasterScale, setSmoothShading,
} from './src/remaster.js';
import { RetroRenderer, retroUniforms } from './src/retro.js';
import { createCheatState, runCheat } from './src/cheats.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));

class FakeRenderer {
  constructor() {
    this.canvas = {}; this.pixelRatio = 1; this.renderTarget = null;
    this.targets = []; this.renders = []; this.clears = [];
    this.viewports = []; this.scissors = [];
  }
  setViewport(x, y, width, height) { this.viewports.push({ x, y, width, height }); }
  setScissor(x, y, width, height) { this.scissors.push({ x, y, width, height }); }
  setScissorTest(on) { this.scissorTest = Boolean(on); }
  setPixelRatio(value) { this.pixelRatio = value; }
  setSize(width, height, updateStyle = true) {
    this.canvas.width = Math.floor(width * this.pixelRatio);
    this.canvas.height = Math.floor(height * this.pixelRatio);
    this.updateStyle = updateStyle;
  }
  setRenderTarget(target) { this.renderTarget = target; this.targets.push(target); }
  render(scene, camera) { this.renders.push({ scene, camera, target: this.renderTarget }); }
  clear() { this.clears.push(this.renderTarget); }
}

test('la scala del remaster resta fra 1 e 2 e sotto il tetto di pixel', () => {
  assert.equal(REMASTER_MAX_SCALE, 2);
  assert.equal(REMASTER_PIXELS_BUDGET, 4200000);
  // 1280×720 ha margine: il doppio pieno.
  assert.equal(remasterScale(1280, 720), 2);
  // 1920×1080 non arriva al doppio: 1.42 è il massimo che sta nel tetto.
  assert.equal(remasterScale(1920, 1080), 1.42);
  // Uno schermo grande non si sovracampiona: si disegna 1:1.
  assert.equal(remasterScale(3440, 1440), 1);
  assert.equal(remasterScale(3840, 2160), 1);
  // Misure impossibili non fanno saltare il conto: si resta a 1.
  assert.equal(remasterScale(0, 720), 1);
  assert.equal(remasterScale(Number.NaN, 720), 1);
  assert.equal(remasterScale('largo', 720), 1);
  // I due limiti si possono stringere, per provarli senza cambiare la tela.
  assert.equal(remasterScale(1280, 720, { maxScale: 1.5 }), 1.5);
  assert.equal(remasterScale(1280, 720, { maxPixels: 1000000 }), 1.04);
  assert.equal(remasterScale(1280, 720, { maxScale: 0 }), 2);
  assert.equal(remasterScale(1280, 720, { maxPixels: -1 }), 2);
});

test('le misure del disegno restano sotto il tetto quando c e margine', () => {
  assert.deepEqual(remasterResolution(1280, 720), { width: 2560, height: 1440, scale: 2 });
  assert.deepEqual(remasterResolution(1920, 1080), { width: 2726, height: 1534, scale: 1.42 });
  assert.deepEqual(remasterResolution(3440, 1440), { width: 3440, height: 1440, scale: 1 });
  assert.deepEqual(remasterResolution(0, 0), { width: 1, height: 1, scale: 1 });
  assert.deepEqual(remasterResolution(Number.NaN, 1080), { width: 1, height: 1, scale: 1 });
  // Il tetto vale per tutte le tele che hanno margine: sopra non si va.
  for (const [width, height] of [[640, 360], [800, 600], [1024, 768], [1280, 720], [1600, 900], [1920, 1080]]) {
    const drawn = remasterResolution(width, height);
    assert.ok(drawn.scale > 1, `${width}×${height} dovrebbe avere margine`);
    assert.ok(drawn.width * drawn.height <= REMASTER_PIXELS_BUDGET * 1.01,
      `${width}×${height} sfora il tetto: ${drawn.width * drawn.height}`);
    assert.ok(drawn.width >= width, 'il remaster non rimpicciolisce mai la tela');
  }
});

test('le facce lisce si mettono e si rimettono esattamente come erano', () => {
  const scene = new THREE.Scene();
  // Come i materiali veri del gioco, che nascono piatti (src/models.js).
  const first = new THREE.MeshLambertMaterial({ color: 0x112233 });
  const second = new THREE.MeshLambertMaterial({ color: 0x445566 });
  first.flatShading = true;
  second.flatShading = true;
  const smooth = new THREE.MeshBasicMaterial({ color: 0x778899 });
  smooth.flatShading = false;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.BoxGeometry(), first));
  group.add(new THREE.Mesh(new THREE.SphereGeometry(), [second, smooth]));
  scene.add(group);
  // Un nodo senza materiale non deve far saltare il giro.
  scene.add(new THREE.Object3D());

  const versionBefore = first.version;
  assert.equal(setSmoothShading(scene, true), 2, 'solo i due materiali piatti vanno lisciati');
  assert.equal(first.flatShading, false);
  assert.equal(second.flatShading, false);
  // `needsUpdate` in three è solo un setter: la prova vera è la versione del
  // materiale che sale, cioè la scheda che si ricompila.
  assert.equal(first.version, versionBefore + 1, 'senza needsUpdate la scheda non ricompila');
  // Secondo giro: niente da fare, e non si conta due volte.
  assert.equal(setSmoothShading(scene, true), 0, 'la lisciatura è idempotente');
  assert.equal(setSmoothShading(scene, false), 2);
  assert.equal(first.flatShading, true);
  assert.equal(second.flatShading, true);
  // Il materiale che era già liscio resta liscio: non era nostro.
  assert.equal(smooth.flatShading, false);
  assert.equal(setSmoothShading(scene, false), 0);
  // Scene finte o vuote non lanciano.
  assert.equal(setSmoothShading(null, true), 0);
  assert.equal(setSmoothShading({}, true), 0);
  assert.equal(setSmoothShading(new THREE.Scene(), true), 0);
});

test('applyRemaster tiene allineati interruttore, renderer e materiali', () => {
  const scene = new THREE.Scene();
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  material.flatShading = true;
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), material));
  const calls = [];
  const retro = {
    surface: { width: 1280, height: 720 },
    size: { width: 2560, height: 1440 },
    setRemaster(on) { calls.push(on); this.on = on; return on; },
  };
  const cheats = { remaster: false };
  const info = applyRemaster({ retro, scene, cheats, on: true });
  assert.deepEqual(calls, [true]);
  assert.equal(cheats.remaster, true);
  assert.equal(info.on, true);
  assert.equal(info.scaled, true);
  assert.equal(info.materials, 1);
  assert.deepEqual(info.surface, { width: 1280, height: 720 });
  assert.deepEqual(info.drawn, { width: 2560, height: 1440 });
  assert.equal(material.flatShading, false);

  const off = applyRemaster({ retro, scene, cheats, on: false });
  assert.deepEqual(calls, [true, false]);
  assert.equal(cheats.remaster, false);
  assert.equal(off.materials, 1);
  assert.equal(material.flatShading, true);
  // Senza scena e senza renderer non lancia, e lo stato resta coerente.
  const bare = { remaster: false };
  const empty = applyRemaster({ cheats: bare, on: true });
  assert.equal(empty.scaled, false);
  assert.equal(empty.materials, 0);
  assert.equal(empty.surface, null);
  assert.equal(bare.remaster, true);
  // Il valore conta solo se è il booleano vero: 1 non accende niente.
  assert.equal(applyRemaster({ cheats: {}, on: 1 }).on, false);
});

test('il renderer passa da 272 pixel al disegno pieno e torna indietro', () => {
  const renderer = new FakeRenderer();
  const retro = new RetroRenderer(renderer);
  retro.setSize(1280, 720);
  assert.deepEqual(retro.size, { width: 484, height: 272 });
  assert.equal(renderer.canvas.width, 1280);
  assert.equal(retroUniforms.uRetroDetail.value, 0);
  assert.equal(retroUniforms.uSnapMix.value, 0);

  assert.equal(retro.setRemaster(true), true);
  assert.equal(retro.size.width, 2560);
  assert.equal(retro.size.height, 1440);
  assert.equal(retro.size.scale, 2);
  assert.equal(retro.target.width, 2560);
  assert.equal(retro.target.height, 1440);
  assert.equal(retroUniforms.uRetroDetail.value, 1, 'la tavolozza a 31 livelli deve spegnersi');
  assert.equal(retroUniforms.uSnapMix.value, 1, 'i vertici devono restare dove sono');
  assert.equal(retroUniforms.uRetroResolution.value.x, 2560);
  assert.notEqual(retro.target.texture.minFilter, THREE.NearestFilter, 'il filtro di riduzione deve essere liscio');
  assert.equal(retro.target.texture.minFilter, retro.target.texture.magFilter);
  // Chiamare due volte non rimisura niente e non cambia stato.
  assert.equal(retro.setRemaster(true), true);

  // Cambiando finestra in remaster il conto si rifà sulla nuova tela.
  retro.setSize(800, 600);
  assert.equal(retro.size.width, 1600);
  assert.equal(retro.size.height, 1200);

  assert.equal(retro.setRemaster(false), false);
  assert.deepEqual(retro.size, { width: 363, height: 272 });
  assert.equal(retro.target.texture.minFilter, THREE.NearestFilter);
  assert.equal(retro.target.texture.magFilter, THREE.NearestFilter);
  assert.equal(retroUniforms.uRetroDetail.value, 0);
  assert.equal(retroUniforms.uSnapMix.value, 0);

  // Uno schermo oltre il tetto si disegna 1:1, non a metà.
  retro.setRemaster(true);
  retro.setSize(3440, 1440);
  assert.equal(retro.size.width, 3440);
  assert.equal(retro.size.height, 1440);
  assert.equal(retro.size.scale, 1);
  retro.setRemaster(false);
  assert.deepEqual(retro.size, { width: 544, height: 228 });
  retro.setSize(1280, 720);
});

test('il codice remastered accende, rispegne e non sopravvive a esorcismo', () => {
  const state = createCheatState();
  const calls = [];
  const ctx = {
    state,
    actions: {
      setRemaster(on) {
        calls.push(on);
        return {
          on, scaled: on, materials: on ? 42 : 42,
          surface: { width: 1280, height: 720 },
          drawn: { width: 2560, height: 1440 },
        };
      },
    },
  };
  const on = runCheat('remastered', ctx);
  assert.equal(on.ok, true);
  assert.equal(state.remaster, true);
  assert.deepEqual(calls, [true]);
  assert.ok(on.text.includes('2560×1440'), 'il messaggio deve dire a che misura si disegna');
  assert.ok(on.text.includes('1280×720'), 'e su che tela');
  assert.ok(on.text.includes('42'), 'e quanti materiali ha lisciato');
  assert.equal(on.text.includes('272'), false, 'acceso non si parla di 272 pixel');

  const off = runCheat('remastered', ctx);
  assert.equal(off.ok, true);
  assert.equal(state.remaster, false);
  assert.deepEqual(calls, [true, false]);
  assert.ok(off.text.includes('272'), 'spento si torna a dire la risoluzione PS1');

  runCheat('remastered', ctx);
  assert.equal(state.remaster, true);
  const reset = runCheat('esorcismo', ctx);
  assert.equal(state.remaster, false, 'esorcismo spegne anche il remaster');
  assert.deepEqual(calls, [true, false, true, false]);
  assert.ok(reset.text.includes('remaster'));

  // Gli alias sono gli stessi del comando.
  for (const alias of ['remaster', 'nitido', 'hd', 'pulito']) {
    const fresh = createCheatState();
    runCheat(alias, { state: fresh });
    assert.equal(fresh.remaster, true, `l'alias ${alias} non accende niente`);
  }
  // Senza azioni (contesto di prova) l'interruttore si muove lo stesso.
  const lonely = createCheatState();
  assert.equal(runCheat('remastered', { state: lonely }).ok, true);
  assert.equal(lonely.remaster, true);
});

test('il gioco rimette il filtro PS1 uscendo al menu e lo riaccende in tappa', () => {
  const screens = read('./src/main/screens.js');
  assert.ok(screens.includes("import { applyRemaster } from '../remaster.js';"), 'le schermate non conoscono il remaster');
  const clearStart = screens.indexOf('function clearScreens()');
  assert.ok(clearStart >= 0, 'manca clearScreens');
  const clear = screens.slice(clearStart, clearStart + 1200);
  assert.ok(clear.includes('applyRemaster({ retro, scene, cheats, on: false })'), 'uscendo al menu il remaster resta acceso');
  assert.ok(clear.indexOf('applyRemaster') < clear.indexOf("g.state = 'menu'"), 'il remaster va spento prima di tornare al menu');
  // La schermata deve avere retro e scene fra i suoi riferimenti, altrimenti la chiamata passa null.
  assert.ok(screens.includes('const { cheats'), 'clearScreens non ha i codici');
  assert.ok(/\bretro,/.test(screens.slice(0, 900)) && /\bscene,/.test(screens.slice(0, 900)), 'clearScreens non ha retro o scena');

  const level = read('./src/main/level.js');
  assert.ok(level.includes("import { applyRemaster } from '../remaster.js';"), 'la tappa non conosce il remaster');
  const remasterLines = level.split('\n').filter((line) => line.includes('applyRemaster({'));
  assert.equal(remasterLines.length, 1);
  assert.ok(remasterLines[0].includes('cheats.remaster === true'), 'la tappa non riapplica il remaster acceso');
  assert.ok(level.indexOf('api.trackNameplates();') < level.indexOf('applyRemaster({'), 'la lisciatura va dopo la costruzione del mondo');

  const consoleMain = read('./src/main/console.js');
  assert.ok(consoleMain.includes('setRemaster(on) {\n    return applyRemaster({ retro, scene, cheats, on });\n  },'), 'la console non passa dal modulo del remaster');
});

test('lo shader ha i due interruttori e la cache key li distingue', () => {
  const retroSource = read('./src/retro.js');
  assert.ok(retroSource.includes('uRetroDetail: { value: 0 }'), 'manca l uniforme del colore');
  assert.ok(retroSource.includes('uSnapMix: { value: 0 }'), 'manca l uniforme dei vertici');
  assert.ok(retroSource.includes('uniform float uSnapMix;'), 'il vertex shader non dichiara uSnapMix');
  assert.ok(retroSource.includes('mix(retroSnapped, retroNdc, clamp(uSnapMix, 0.0, 1.0))'), 'i vertici non si possono lasciare fermi');
  assert.ok(retroSource.includes('uniform float uRetroDetail;'), 'il frammento non dichiara uRetroDetail');
  assert.ok(retroSource.includes('mix(quantized, gl_FragColor.rgb, clamp(uRetroDetail, 0.0, 1.0))'), 'il colore non si può lasciare pieno');
  assert.ok(retroSource.includes("'grisbino-retro-vertex-v4'"), 'la cache dei programmi non conosce il nuovo vertex shader');
  // Con il remaster spento i due interruttori sono a zero: la resa PS1 è intatta.
  assert.equal(retroUniforms.uRetroDetail.value, 0);
  assert.equal(retroUniforms.uSnapMix.value, 0);
});

console.log(`\n${passed} test sul remaster, tutti passati.`);
