// Sfondo dei menu: un solo palco, due motori, alternati per pannello.
//
// Il palco serve alla home a due porte e alle schede che si aprono da lì.
// Ha due modi, e sono davvero due:
//
// 1. `scene` — un livello vero, generato da `World` come in partita, con la
//    camera che gira piano attorno alla mappa. Non è un'immagine: sono le
//    stesse isole, gli stessi alberi, le stesse case che si giocano dieci
//    secondi dopo. Il renderer disegna a 320×180 e il CSS ingrandisce senza
//    interpolazione, quindi il risultato resta pixel art.
// 2. `shader` — un quad a schermo intero con un frammento GLSL: cielo a bande,
//    creste quantizzate, dither ordinato, stelle, scanline e vignettatura.
//    È pixel art perché la coordinata è arrotondata alla griglia logica prima
//    di calcolare il colore, non perché l'immagine è stata rimpicciolita.
//
// La scelta per pannello sta in `STAGE_PLAN`: la home e le schede pesanti
// (raccolta, ondate) mostrano la scena 3D, le schede di servizio (salvataggi,
// comandi) lo shader, e i due modi si alternano così nessuna pagina è uguale
// alla precedente. `tome` non accende il palco: lì lo sfondo è l'illustrazione.
//
// Come il resto dei moduli, il palco non tocca il DOM oltre ai due canvas che
// riceve: la visibilità la decide il CSS su `body[data-stage]`, e il tempo lo
// passa il ciclo di gioco. Così i test provano il piano, la matematica della
// camera e la costruzione della scena senza browser, e senza WebGL.

import * as THREE from 'three';
import { LEVELS } from './levels.js';
import { WAVE_LEVEL } from './waves.js';
import { World } from './world.js';

/** Risoluzione logica del palco: la stessa dei minigiochi e del fondale. */
export const STAGE_WIDTH = 320;
export const STAGE_HEIGHT = 180;
/** Oltre questo dt il tempo non avanza: dopo una pausa del browser non si salta. */
export const STAGE_MAX_STEP = 0.25;
/** Vento della camera: un giro completo in circa cinquanta secondi. */
export const STAGE_ORBIT_SPEED = 0.12;
/** La scena 3D del menu non ha bisogno di sessanta fotogrammi: trenta bastano. */
export const STAGE_SCENE_FPS = 30;
/** Quante mappe restano costruite in memoria: due, non una per pannello. */
export const STAGE_DIORAMA_CACHE = 2;

/** I modi del palco. `none` spegne tutto: si gioca, non si guarda il menu. */
export const STAGE_MODE = Object.freeze({ shader: 'shader', scene: 'scene', none: 'none' });

/**
 * Un pannello, un modo. La home e le schede pesanti guardano il mondo, le
 * schede di servizio guardano lo shader: due pannelli di fila non hanno mai
 * lo stesso sfondo.
 */
export const STAGE_PLAN = Object.freeze({
  home: Object.freeze({ mode: 'scene', level: 'carpaneto-1' }),
  hub: Object.freeze({ mode: 'scene', level: 'carpaneto-1' }),
  codex: Object.freeze({ mode: 'shader', seed: 11 }),
  collection: Object.freeze({ mode: 'scene', level: 'silicio-1' }),
  saves: Object.freeze({ mode: 'shader', seed: 23 }),
  waves: Object.freeze({ mode: 'scene', level: 'waves' }),
  commands: Object.freeze({ mode: 'shader', seed: 37 }),
  settings: Object.freeze({ mode: 'shader', seed: 51 }),
  tome: Object.freeze({ mode: 'none' }),
});

/** L'ordine dei pannelli che accendono il palco: serve ai test e al CSS. */
export const STAGE_PANELS = Object.freeze(Object.keys(STAGE_PLAN));

/**
 * Palette degli shader: il cielo cambia con il seme, quindi salvataggi e
 * comandi non si somigliano. Tre colori per pannello, in [0..1].
 */
export const STAGE_PALETTES = Object.freeze({
  11: Object.freeze({ sky0: [0.30, 0.55, 0.90], sky1: [0.85, 0.90, 0.98], hill: [0.28, 0.62, 0.38], ground: [0.16, 0.36, 0.24], accent: [1.0, 0.82, 0.22] }),
  23: Object.freeze({ sky0: [0.55, 0.30, 0.55], sky1: [0.98, 0.80, 0.72], hill: [0.40, 0.28, 0.45], ground: [0.22, 0.16, 0.28], accent: [1.0, 0.90, 0.55] }),
  37: Object.freeze({ sky0: [0.10, 0.20, 0.35], sky1: [0.30, 0.45, 0.62], hill: [0.14, 0.30, 0.28], ground: [0.07, 0.16, 0.16], accent: [0.42, 1.0, 0.55] }),
  51: Object.freeze({ sky0: [0.20, 0.12, 0.28], sky1: [0.95, 0.78, 0.52], hill: [0.44, 0.22, 0.30], ground: [0.20, 0.11, 0.18], accent: [1.0, 0.72, 0.30] }),
});

/** La palette di un seme, con un grigio di riserva se il seme è nuovo. */
export function stagePalette(seed) {
  return STAGE_PALETTES[seed] || STAGE_PALETTES[11];
}

/** Il piano di un pannello. Qualunque nome sconosciuto spegne il palco. */
export function stagePlanFor(panel) {
  return Object.freeze(STAGE_PLAN[panel] || STAGE_PLAN.none || { mode: 'none' });
}

/** Il modo di un pannello, senza dover leggere il piano intero. */
export function stageModeFor(panel) {
  return stagePlanFor(panel).mode || 'none';
}

/** Il livello da costruire per un pannello, oppure null per gli shader. */
export function stageLevelFor(panel, levels = LEVELS, arena = WAVE_LEVEL) {
  const plan = stagePlanFor(panel);
  if (plan.mode !== 'scene') return null;
  if (plan.level === 'waves') return arena;
  return levels.find((level) => level.id === plan.level) || levels[0] || null;
}

/** Il seme di uno shader: quello del piano, altrimenti un numero dal nome. */
export function stageSeedFor(panel) {
  const plan = stagePlanFor(panel);
  if (Number.isFinite(plan.seed)) return plan.seed;
  let hash = 0;
  for (const char of String(panel)) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return hash;
}

/** L'ampiezza di una mappa, misurata sui punti che il mondo espone. */
export function spreadOf(points) {
  if (!Array.isArray(points) || points.length === 0) return 40;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const point of points) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.z)) continue;
    minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x);
    minZ = Math.min(minZ, point.z); maxZ = Math.max(maxZ, point.z);
  }
  if (!Number.isFinite(minX)) return 40;
  return Math.max(12, Math.max(maxX - minX, maxZ - minZ));
}

/**
 * Dove sta la camera al tempo `time`, per una mappa larga `spread`. Gira
 * attorno all'origine e respira in altezza: nessuna inquadratura è ferma.
 * @returns {{x:number, y:number, z:number, lookX:number, lookY:number, lookZ:number}}
 */
export function orbitPose(time, spread = 40) {
  const seconds = Number(time) || 0;
  const width = Math.max(12, Number(spread) || 40);
  const radius = width * 0.62;
  const angle = seconds * STAGE_ORBIT_SPEED + 0.9;
  const height = width * 0.34 + Math.sin(seconds * 0.23) * width * 0.03;
  return {
    x: Math.cos(angle) * radius,
    y: height,
    z: Math.sin(angle) * radius,
    lookX: 0,
    lookY: Math.max(0, width * 0.02),
    lookZ: 0,
  };
}

/** Vertice del quad: due triangoli in una striscia, coordinate già in clip space. */
export const STAGE_VERTEX_SHADER = `attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

/**
 * Frammento del fondale. Ogni coordinata è arrotondata alla griglia 320×180
 * prima di scegliere il colore: le bande non hanno sfumature, i bordi delle
 * creste sono a scalini e il dither è un reticolo di due pixel.
 */
export const STAGE_FRAGMENT_SHADER = `precision mediump float;

uniform vec2 u_view;
uniform float u_time;
uniform float u_seed;
uniform vec3 u_sky0;
uniform vec3 u_sky1;
uniform vec3 u_hill;
uniform vec3 u_ground;
uniform vec3 u_accent;

const vec2 GRID = vec2(320.0, 180.0);

float hash(vec2 p) {
  return fract(sin(p.x * 41.0 + p.y * 289.0 + u_seed) * 43758.5453);
}

void main() {
  vec2 cell = floor(gl_FragCoord.xy * GRID / u_view);
  vec2 uv = cell / GRID;
  float t = u_time;

  float band = floor(uv.y * 12.0) / 12.0;
  vec3 color = mix(u_sky1, u_sky0, band);

  float ridge1 = 0.52 + 0.06 * sin(uv.x * 9.4248 + t * 0.15 + u_seed * 0.1);
  float ridge2 = 0.40 + 0.05 * sin(uv.x * 16.336 - t * 0.22 + u_seed * 0.2);
  if (uv.y < ridge1) color = u_hill;
  if (uv.y < ridge2) color = u_hill * 0.78;

  float shore = 0.18 + 0.02 * sin(uv.x * 25.132 + t * 0.4);
  if (uv.y < shore) color = u_ground;

  float edge = abs(uv.y - ridge1) + abs(uv.y - ridge2);
  float bayer = mod(cell.x, 2.0) * 0.5 + mod(cell.y, 2.0) * 0.25;
  if (edge < 0.014) color = mix(color, u_accent, step(0.5, bayer));

  vec2 starCell = floor(uv * 96.0 + vec2(t * 0.5, t * 0.2));
  if (hash(starCell) > 0.994) color = u_accent;

  if (mod(cell.y, 2.0) < 1.0) color = color * 0.94;

  vec2 dist = uv - 0.5;
  color = color * (1.0 - dot(dist, dist) * 0.55);

  gl_FragColor = vec4(color, 1.0);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('shader non creato');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
  if (!ok) throw new Error(gl.getShaderInfoLog(shader) || 'compilazione fallita');
  return shader;
}

/**
 * Costruisce la scena di un livello per il palco: mondo vero, luci, nebbia.
 * Restituisce anche l'ampiezza della mappa, che serve alla camera.
 * @returns {{scene:object, world:object, spread:number}}
 */
export function buildDiorama(level, createWorld = (scene, def, options) => new World(scene, def, options)) {
  const scene = new THREE.Scene();
  const sky = Array.isArray(level?.sky) ? level.sky[0] : 0x141821;
  scene.background = new THREE.Color(sky ?? 0x141821);
  const fog = level?.fog ?? 0xcfd8e8;
  scene.fog = new THREE.Fog(fog, 40, 190);
  const hemi = new THREE.HemisphereLight(level?.atmosphere?.hemi ?? 0xffffff, 0x445566, 1.05);
  const sun = new THREE.DirectionalLight(0xffffff, 1.15);
  sun.position.set(22, 38, 14);
  scene.add(hemi, sun);
  const world = createWorld(scene, level, { lowPower: true });
  return { scene, world, spread: spreadOf(world?.path || []) };
}

/**
 * Il palco. Non solleva mai: se WebGL manca, `ok` resta false e la pagina
 * vive sul fondo CSS, come fa il fondale dei pannelli.
 */
export class MenuStage {
  constructor({ shaderCanvas = null, sceneCanvas = null, levels = LEVELS, arena = WAVE_LEVEL, renderer = null } = {}) {
    this.shaderCanvas = shaderCanvas;
    this.sceneCanvas = sceneCanvas;
    this.levels = levels;
    this.arena = arena;
    this.ok = false;
    this.panel = 'none';
    this.mode = STAGE_MODE.none;
    this.time = 0;
    this.seed = 0;
    this.error = null;
    this.shaderError = null;
    this.sceneError = null;
    this.gl = null;
    this.program = null;
    this.buffer = null;
    this.uniforms = null;
    // Il renderer si può iniettare: i test contano i disegni senza WebGL,
    // altrimenti l'unico modo di provare il palco sarebbe una GPU.
    this.renderer = renderer;
    this.camera = null;
    this.dioramas = new Map();
    this.current = null;
    this._sceneAcc = 0;
  }

  /** Accende un pannello. Il CSS fa il resto su `body[data-stage]`. */
  show(panel) {
    const name = String(panel || 'none');
    const mode = stageModeFor(name);
    this.panel = name;
    this.mode = mode;
    this.error = null;
    this.ok = false;
    if (mode === STAGE_MODE.none) { this.current = null; return this.mode; }
    if (mode === STAGE_MODE.shader) {
      this.seed = stageSeedFor(name);
      this._initShader();
      this.ok = Boolean(this.gl && this.program);
      if (this.shaderError) this.error = this.shaderError;
      return this.mode;
    }
    this._initScene();
    const level = stageLevelFor(name, this.levels, this.arena);
    if (!level) { this.mode = STAGE_MODE.none; this.current = null; return this.mode; }
    this.current = this._dioramaFor(level);
    this.ok = Boolean(this.renderer && this.current);
    if (this.sceneError) this.error = this.sceneError;
    return this.mode;
  }

  /** Un passo di tempo: aggiorna il mondo e disegna, solo per il modo attivo. */
  update(dt) {
    if (!this.ok) return false;
    const step = Math.min(STAGE_MAX_STEP, Math.max(0, Number(dt) || 0));
    this.time += step;
    if (this.mode === STAGE_MODE.shader) return this._drawShader();
    if (this.mode === STAGE_MODE.scene) return this._drawScene(step);
    return false;
  }

  _initShader() {
    if (this.gl || this.shaderError) return;
    const canvas = this.shaderCanvas;
    if (!canvas || typeof canvas.getContext !== 'function') return;
    try {
      const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' })
        || canvas.getContext('experimental-webgl', { alpha: false, antialias: false, depth: false });
      if (!gl) { this.shaderError = 'webgl assente'; return; }
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, STAGE_VERTEX_SHADER));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, STAGE_FRAGMENT_SHADER));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'link fallito');
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const attribute = gl.getAttribLocation(program, 'a_pos');
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
      const uniform = (name) => gl.getUniformLocation(program, name);
      this.gl = gl;
      this.program = program;
      this.buffer = buffer;
      this.uniforms = {
        view: uniform('u_view'), time: uniform('u_time'), seed: uniform('u_seed'),
        sky0: uniform('u_sky0'), sky1: uniform('u_sky1'), hill: uniform('u_hill'),
        ground: uniform('u_ground'), accent: uniform('u_accent'),
      };
    } catch (error) {
      this.shaderError = String(error?.message || error);
      this.gl = null; this.program = null;
    }
  }

  _drawShader() {
    const { gl, program, uniforms } = this;
    if (!gl || !program || !uniforms) return false;
    const palette = stagePalette(this.seed);
    gl.viewport(0, 0, this.shaderCanvas.width || STAGE_WIDTH, this.shaderCanvas.height || STAGE_HEIGHT);
    gl.useProgram(program);
    gl.uniform2f(uniforms.view, this.shaderCanvas.width || STAGE_WIDTH, this.shaderCanvas.height || STAGE_HEIGHT);
    gl.uniform1f(uniforms.time, this.time);
    gl.uniform1f(uniforms.seed, this.seed);
    gl.uniform3fv(uniforms.sky0, palette.sky0);
    gl.uniform3fv(uniforms.sky1, palette.sky1);
    gl.uniform3fv(uniforms.hill, palette.hill);
    gl.uniform3fv(uniforms.ground, palette.ground);
    gl.uniform3fv(uniforms.accent, palette.accent);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }

  _initScene() {
    if (this.camera || this.sceneError) return;
    const canvas = this.sceneCanvas;
    if (!canvas) return;
    try {
      this.renderer = this.renderer || new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(STAGE_WIDTH, STAGE_HEIGHT, false);
      this.camera = new THREE.PerspectiveCamera(54, STAGE_WIDTH / STAGE_HEIGHT, 0.5, 420);
      this.camera.updateProjectionMatrix?.();
    } catch (error) {
      this.sceneError = String(error?.message || error);
      this.renderer = null;
    }
  }

  _dioramaFor(level) {
    const key = String(level?.id || 'level');
    if (this.dioramas.has(key)) return this.dioramas.get(key);
    // Due mappe al massimo: una per il giro home/hub, una per la scheda. Una
    // terza significa che la prima non serve più e si butta, altrimenti ogni
    // pannello visitato lascerebbe una mappa in memoria.
    while (this.dioramas.size >= STAGE_DIORAMA_CACHE) {
      const oldest = this.dioramas.keys().next().value;
      this.dioramas.get(oldest)?.world?.dispose?.();
      this.dioramas.delete(oldest);
    }
    let built = null;
    try {
      built = buildDiorama(level);
    } catch (error) {
      this.sceneError = String(error?.message || error);
      built = null;
    }
    this.dioramas.set(key, built);
    return built;
  }

  _drawScene(step) {
    const diorama = this.current;
    if (!this.renderer || !this.camera || !diorama) return false;
    // Trenta passi al secondo: la camera gira piano, il resto è una scena
    // ferma, e un menu non deve costare quanto una partita.
    this._sceneAcc += step;
    if (this._sceneAcc < 1 / STAGE_SCENE_FPS) return true;
    const sceneStep = this._sceneAcc;
    this._sceneAcc = 0;
    try {
      diorama.world?.update?.(sceneStep, {});
      const pose = orbitPose(this.time, diorama.spread);
      this.camera.position.set(pose.x, pose.y, pose.z);
      this.camera.lookAt(pose.lookX, pose.lookY, pose.lookZ);
      this.renderer.render(diorama.scene, this.camera);
      return true;
    } catch (error) {
      this.sceneError = String(error?.message || error);
      this.ok = false;
      return false;
    }
  }

  dispose() {
    for (const diorama of this.dioramas.values()) {
      diorama?.world?.dispose?.();
    }
    this.dioramas.clear();
    this.current = null;
    this.renderer?.dispose?.();
    this.renderer = null;
    this.gl = null;
    this.program = null;
    this.ok = false;
    this.mode = STAGE_MODE.none;
  }
}
