import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import {
  RETRO_COLOR_LEVELS, retroUniforms, retroResolution,
  applyVertexSnap, RetroRenderer, psychedelicUniforms, clampPsychedelic,
} from './src/retro.js';
import { mat, sph, cyl, cone } from './src/models.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

class FakeRenderer {
  constructor() {
    this.canvas = {}; this.pixelRatio = 1; this.renderTarget = null;
    this.targets = []; this.renders = []; this.clears = [];
    this.viewports = []; this.scissors = []; this.scissorStates = [];
  }
  setViewport(x, y, width, height) { this.viewports.push({ x, y, width, height }); }
  setScissor(x, y, width, height) { this.scissors.push({ x, y, width, height }); }
  setScissorTest(on) { this.scissorStates.push(Boolean(on)); }
  setPixelRatio(value) { this.pixelRatio = value; }
  setSize(width, height, updateStyle = true) {
    this.canvas.width = Math.floor(width * this.pixelRatio);
    this.canvas.height = Math.floor(height * this.pixelRatio);
    this.updateStyle = updateStyle;
  }
  setRenderTarget(target) { this.renderTarget = target; this.targets.push(target); }
  render(scene, camera) {
    this.renders.push({ scene, camera, target: this.renderTarget, viewport: this.viewports[this.viewports.length - 1] || null });
  }
  clear() { this.clears.push(this.renderTarget); }
}

test('risoluzione interna limitata a 272×544 con aspect ratio conservato', () => {
  assert.deepEqual(retroResolution(1280, 720), { width: 484, height: 272 });
  assert.deepEqual(retroResolution(3440, 1440), { width: 544, height: 228 });
  assert.deepEqual(retroResolution(390, 844), { width: 251, height: 544 });
  assert.deepEqual(retroResolution(1000, 1000), { width: 272, height: 272 });
  assert.deepEqual(retroResolution(0, Number.NaN), { width: 1, height: 1 });
});

test('materiali Lambert flat e geometrie a bassa complessità', () => {
  const material = mat(0x123456);
  assert.ok(material instanceof THREE.MeshLambertMaterial);
  assert.equal(material.flatShading, true);
  assert.equal(material.roughness, undefined);
  assert.equal(material.metalness, undefined);
  const sphere = sph(1, 0xffffff).geometry.parameters;
  assert.equal(sphere.widthSegments, 8); assert.equal(sphere.heightSegments, 6);
  assert.equal(cyl(1, 1, 1, 0xffffff, 14).geometry.parameters.radialSegments, 8);
  assert.equal(cone(1, 1, 0xffffff, 12).geometry.parameters.radialSegments, 8);
  assert.equal(cone(1, 1, 0xffffff, 4).geometry.parameters.radialSegments, 4);
});

test('vertex snapping iniettato dopo project_vertex e applicato una sola volta', () => {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  applyVertexSnap(material);
  const compile = material.onBeforeCompile;
  applyVertexSnap(material);
  assert.equal(material.onBeforeCompile, compile);
  const shader = { uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n}' };
  material.onBeforeCompile(shader, {});
  assert.equal(shader.uniforms.uRetroResolution, retroUniforms.uRetroResolution);
  assert.ok(shader.vertexShader.includes('uniform vec2 uRetroResolution;'));
  // Il sogno non tocca la geometria: l'unico spostamento è lo snap della PS1.
  assert.ok(shader.vertexShader.includes('#include <project_vertex>'));
  assert.equal(shader.vertexShader.includes('uDreamWave'), false, 'la vecchia onda del sogno è ancora nei materiali');
  assert.equal(shader.vertexShader.includes('dreamSway'), false, 'il sogno muove ancora i vertici');
  assert.ok(shader.vertexShader.includes('floor(retroNdc * retroGrid + 0.5)'));
  // Lo snap resta nel codice ma è dosabile: a 1 il vertice non si muove.
  assert.equal(shader.uniforms.uSnapMix, retroUniforms.uSnapMix);
  assert.ok(shader.vertexShader.includes('uniform float uSnapMix;'));
  assert.ok(shader.vertexShader.includes('mix(retroSnapped, retroNdc, clamp(uSnapMix, 0.0, 1.0))'));
  assert.equal(material.customProgramCacheKey(), 'grisbino-retro-vertex-v4');
});

test('render target Nearest, post-processing colore e doppia passata', () => {
  assert.equal(RETRO_COLOR_LEVELS, 31);
  const renderer = new FakeRenderer();
  const retro = new RetroRenderer(renderer);
  assert.equal(renderer.outputColorSpace, THREE.SRGBColorSpace);
  assert.equal(renderer.toneMapping, THREE.NoToneMapping);
  assert.equal(retro.target.texture.minFilter, THREE.NearestFilter);
  assert.equal(retro.target.texture.magFilter, THREE.NearestFilter);
  assert.equal(retro.target.texture.colorSpace, THREE.LinearSRGBColorSpace);
  assert.equal(retro.postMaterial.uniforms.tDiffuse.value, retro.target.texture);
  assert.equal(retro.postMaterial.depthTest, false);
  assert.equal(retro.postMaterial.toneMapped, false);
  assert.ok(retro.postMaterial.fragmentShader.includes('#include <colorspace_fragment>'));
  assert.ok(retro.postMaterial.fragmentShader.includes('retroDither'));
  assert.ok(retro.postMaterial.fragmentShader.includes('uRetroColorLevels'));
  // Il remaster spegne la quantizzazione dal frammento, non dalla CPU.
  assert.ok(retro.postMaterial.fragmentShader.includes('uniform float uRetroDetail;'));
  assert.ok(retro.postMaterial.fragmentShader.includes('mix(quantized, gl_FragColor.rgb, clamp(uRetroDetail, 0.0, 1.0))'));
  assert.equal(retro.postMaterial.uniforms.uRetroDetail, retroUniforms.uRetroDetail);
  assert.equal(retro.remaster, false, 'il filtro PS1 è la resa di serie');

  retro.setSize(1280, 720);
  assert.equal(retro.target.width, 484); assert.equal(retro.target.height, 272);
  assert.equal(retroUniforms.uRetroResolution.value.x, 484);
  assert.equal(retroUniforms.uRetroResolution.value.y, 272);
  assert.equal(renderer.pixelRatio, 1);
  assert.equal(renderer.canvas.width, 1280); assert.equal(renderer.canvas.height, 720);
  assert.equal(renderer.updateStyle, false);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 16 / 9);
  retro.render(scene, camera);
  assert.equal(renderer.renders.length, 2);
  assert.equal(renderer.renders[0].scene, scene);
  assert.equal(renderer.renders[0].target, retro.target);
  assert.equal(renderer.renders[1].scene, retro.postScene);
  assert.equal(renderer.renders[1].camera, retro.postCamera);
  assert.equal(renderer.renders[1].target, null);
  retro.clear();
  assert.deepEqual(renderer.clears, [retro.target, null]);

  retro.setSize(3440, 1440);
  assert.equal(retro.target.width, 544); assert.equal(retro.target.height, 228);
});

test('integrazione PSX, font SNES, canvas 320×180 e layout scorrevole', () => {
  const read = (path) => readAll(new URL(path, import.meta.url));
  const html = read('./index.html'), css = read('./src/style.css'), main = read('./src/main.js');
  const minigames = read('./src/minigames.js'), ui = read('./src/ui.js');
  // Il carattere di serie è uno solo, e sta nel <link> con l'id: gli altri
  // dieci arrivano dalle impostazioni, non dall'HTML.
  assert.ok(html.includes('family=Pixelify+Sans:wght@400..700'));
  assert.ok(html.includes('id="font-main"'));
  assert.ok(!html.includes('Press+Start+2P'));
  assert.ok(html.includes('id="minigame-canvas" width="320" height="180"'));
  assert.ok(main.includes('antialias: false'));
  assert.ok(main.includes('renderer.shadowMap.enabled = false'));
  assert.ok(main.includes('retro.setSize(width, height)'));
  // Il disegno e i cartellini leggono la camera del fotogramma, che nelle viste
  // tecniche è l'ortografica: `drawCamera()` sceglie quale delle due.
  assert.ok(main.includes('const view = drawCamera();'));
  assert.ok(main.includes('retro.render(scene, view, { psychedelic: psyche, time: psycheTime })'));
  assert.ok(main.includes('plates.update(view'));
  assert.ok(main.includes('tickShimmer(dt)'));
  assert.ok(main.includes('texture.magFilter = THREE.NearestFilter'));
  assert.ok(minigames.includes('this.ctx.scale(MINIGAME_CONTEXT_SCALE, MINIGAME_CONTEXT_SCALE)'));
  assert.ok(!minigames.includes('sans-serif'));
  assert.ok(ui.includes("hudIcon('heart'"));
  assert.ok(ui.includes("_setIconStat('.gems', 'pizza'"));
  assert.ok(ui.includes("_setIconStat('.friends', 'friends'"));
  assert.ok(!/[♥♡🍕👥⏱]/u.test(ui));
  assert.ok(css.includes('align-items: safe center'));
  assert.ok(css.includes('image-rendering: pixelated'));
  assert.ok(css.includes('.touch-system, .gameboy-action, .joystick-ring, #joystick-knob { border-radius: 50%; }'));
});

test('shader psichedelico: uniformi, clamp e percorso spento', () => {
  const renderer = new FakeRenderer();
  const retro = new RetroRenderer(renderer);
  const fragment = retro.postMaterial.fragmentShader;
  assert.ok(fragment.includes('uPsyAmount'));
  assert.ok(fragment.includes('uPsyTime'));
  assert.ok(fragment.includes('hueRotate'));
  assert.ok(fragment.includes('texture2D(tDiffuse, warped)'));
  assert.ok(retro.postMaterial.uniforms.uPsyAmount === psychedelicUniforms.uPsyAmount);
  assert.equal(psychedelicUniforms.uPsyAmount.value, 0);

  assert.equal(retro.setPsychedelic(1.5, 3.25), 1);
  assert.equal(psychedelicUniforms.uPsyAmount.value, 1);
  assert.equal(psychedelicUniforms.uPsyTime.value, 3.25);
  assert.equal(retro.setPsychedelic(-2), 0);
  assert.equal(retro.setPsychedelic(Number.NaN), 0);
  assert.equal(clampPsychedelic('0.4'), 0.4);

  retro.render(new THREE.Scene(), new THREE.PerspectiveCamera(), { psychedelic: 0.5, time: 7 });
  assert.equal(psychedelicUniforms.uPsyAmount.value, 0.5);
  assert.equal(psychedelicUniforms.uPsyTime.value, 7);
  assert.equal(renderer.renders.length, 2);
  assert.equal(renderer.renders[0].target, retro.target);
  assert.equal(renderer.renders[1].target, null);
});

test('schermo diviso: il filtro finale torna su tutta la tela, non sull\'ultima colonna', () => {
  // Il difetto visto nel duello: il viewport dell'ultima camera restava attivo
  // anche sul passaggio finale, che è un quad a schermo intero. Il fotogramma
  // usciva quindi in un rettangolo di 242x272 in basso a sinistra, in pixel del
  // bersaglio e non della tela, e il resto del canvas restava nero.
  const renderer = new FakeRenderer();
  const retro = new RetroRenderer(renderer);
  retro.setSize(1600, 900);
  assert.deepEqual(retro.surface, { width: 1600, height: 900 });
  assert.equal(retro.target.width, 484); assert.equal(retro.target.height, 272);

  const scene = new THREE.Scene();
  const camA = new THREE.PerspectiveCamera(62, 1), camB = new THREE.PerspectiveCamera(62, 1);
  retro.renderSplit(scene, [camA, camB]);
  // Due colonne dentro il bersaglio, poi un solo fotogramma sullo schermo.
  assert.deepEqual(renderer.viewports.slice(0, 2), [
    { x: 0, y: 0, width: 242, height: 272 },
    { x: 242, y: 0, width: 242, height: 272 },
  ]);
  assert.deepEqual(renderer.viewports[2], { x: 0, y: 0, width: 1600, height: 900 });
  assert.equal(renderer.viewports.length, 3, 'il viewport non è mai tornato intero');
  assert.equal(renderer.scissorStates.at(-1), false, 'lo scissor è rimasto acceso sul filtro');
  const post = renderer.renders.at(-1);
  assert.equal(post.scene, retro.postScene);
  assert.equal(post.target, null);
  assert.deepEqual(post.viewport, { x: 0, y: 0, width: 1600, height: 900 });
  assert.equal(renderer.renders.length, 3);

  // Una sola camera: metà schermo largo, comunque filtro intero.
  renderer.viewports.length = 0; renderer.renders.length = 0;
  retro.renderSplit(scene, [camA]);
  assert.deepEqual(renderer.viewports[0], { x: 0, y: 0, width: 484, height: 272 });
  assert.deepEqual(renderer.viewports.at(-1), { x: 0, y: 0, width: 1600, height: 900 });

  // Dopo un duello il campo torna a disegnarsi intero anche col render normale.
  renderer.viewports.length = 0;
  retro.render(scene, camA);
  assert.deepEqual(renderer.viewports.at(-1), { x: 0, y: 0, width: 1600, height: 900 });
});

console.log(`\n${passed} test rendering retro superati.`);
