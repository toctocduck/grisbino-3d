import * as THREE from 'three';
import { DREAM_FRAGMENT, dreamUniforms } from './dream.js';
import { NOIR_FRAGMENT, noirUniforms } from './noir.js';
import { remasterResolution } from './remaster.js';

export const RETRO_COLOR_LEVELS = 31;
// Griglia di rasterizzazione: il lato corto in pixel interni. A 240 i nomi dei
// personaggi diventavano macchie di quadretti; a 272 le lettere si leggono e i
// bordi restano scalettati. Non salire ancora: sopra i 300 il filtro PS1 sparisce.
export const RETRO_SHORT_SIDE = 272;
export const RETRO_LONG_SIDE = 544;
export const retroUniforms = {
  uRetroResolution: { value: new THREE.Vector2(320, 240) },
  uRetroColorLevels: { value: RETRO_COLOR_LEVELS },
  // A 1 il colore non passa più dalla tavolozza a 31 livelli: è il remaster.
  uRetroDetail: { value: 0 },
  // A 1 i vertici restano dove sono invece di essere arrotondati alla griglia.
  uSnapMix: { value: 0 },
};

/** Effetto psichedelico di fine livello: a 0 lo shader si comporta come prima. */
export const psychedelicUniforms = {
  uPsyAmount: { value: 0 },
  uPsyTime: { value: 0 },
};

export function clampPsychedelic(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function retroResolution(width, height, shortSide = RETRO_SHORT_SIDE, longSide = RETRO_LONG_SIDE) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: 1, height: 1 };
  }
  const w = width, h = height;
  const scale = Math.min(shortSide / Math.min(w, h), longSide / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

const snappedMaterials = new WeakSet();

export function applyVertexSnap(material) {
  if (snappedMaterials.has(material)) return material;
  snappedMaterials.add(material);
  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previousCompile?.call(material, shader, renderer);
    shader.uniforms.uRetroResolution = retroUniforms.uRetroResolution;
    shader.uniforms.uSnapMix = retroUniforms.uSnapMix;
    shader.vertexShader = `uniform vec2 uRetroResolution;\nuniform float uSnapMix;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      // Il sogno non tocca la geometria: qui l'unica cosa che sposta i vertici è
      // lo snap della PS1, che li arrotonda alla griglia di rasterizzazione.
      `#include <project_vertex>
      if (gl_Position.w > 0.0) {
        vec2 retroGrid = max(uRetroResolution * 0.5, vec2(1.0));
        vec2 retroNdc = gl_Position.xy / gl_Position.w;
        // Il remaster non arrotonda: uSnapMix a 1 lascia il vertice dove è.
        vec2 retroSnapped = floor(retroNdc * retroGrid + 0.5) / retroGrid;
        gl_Position.xy = mix(retroSnapped, retroNdc, clamp(uSnapMix, 0.0, 1.0)) * gl_Position.w;
      }`,
    );
  };
  material.customProgramCacheKey = () => 'grisbino-retro-vertex-v4';
  material.needsUpdate = true;
  return material;
}

const POST_VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Il frammento del post è montato da tre pezzi: prelude comune, sogno (che è
// il solo a cambiare fra le due versioni) e corpo finale. Tenerli separati
// vuol dire che lo shader senza sogno resta disponibile come ripiego, senza
// copiare a mano la metà che non c'entra.
const POST_FRAGMENT_PRELUDE = `
uniform sampler2D tDiffuse;
uniform vec2 uRetroResolution;
uniform float uRetroColorLevels;
uniform float uRetroDetail;
uniform float uPsyAmount;
uniform float uPsyTime;
varying vec2 vUv;

float retroDither(vec2 pixel) {
  vec2 p = mod(floor(pixel), 2.0);
  return mod(2.0 * p.x + 3.0 * p.y, 4.0) / 4.0;
}

vec3 hueRotate(vec3 color, float angle) {
  const vec3 k = vec3(0.57735);
  float c = cos(angle);
  float s = sin(angle);
  return color * c + cross(k, color) * s + k * dot(k, color) * (1.0 - c);
}

// Aberrazione cromatica radiale + onda e rotazione di tinta.
vec3 psychedelic(vec2 uv) {
  vec2 centered = uv - 0.5;
  float wobble = sin(uPsyTime * 2.1 + uv.y * 22.0) * cos(uPsyTime * 1.3 + uv.x * 14.0);
  vec2 warped = uv + centered * wobble * 0.02 * uPsyAmount;
  vec2 direction = normalize(centered + vec2(0.0001));
  float amount = (0.0025 + 0.01 * dot(centered, centered)) * uPsyAmount;
  vec3 color = vec3(
    texture2D(tDiffuse, warped + direction * amount).r,
    texture2D(tDiffuse, warped).g,
    texture2D(tDiffuse, warped - direction * amount).b
  );
  color = hueRotate(color, uPsyAmount * 0.9 * sin(uPsyTime * 0.9 + uv.y * 3.0));
  color *= 1.0 + 0.14 * uPsyAmount * sin(uPsyTime * 3.3 + (uv.x + uv.y) * 9.0);
  return color;
}
${NOIR_FRAGMENT}`;

const POST_FRAGMENT_TAIL = `
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
  // Il bianco e nero arriva dopo la conversione in sRGB: il contrasto si misura
  // sui valori che si vedono, non su quelli lineari in cui la scena è calcolata.
  // A intensità zero la funzione restituisce il colore intatto.
  gl_FragColor.rgb = noirGrade(gl_FragColor.rgb, vUv);
  gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 1.0);
  float dither = retroDither(vUv * uRetroResolution);
  vec3 quantized = floor(gl_FragColor.rgb * uRetroColorLevels + dither) / uRetroColorLevels;
  // Remaster: il colore calcolato passa così com'è, senza tavolozza né trama.
  gl_FragColor.rgb = mix(quantized, gl_FragColor.rgb, clamp(uRetroDetail, 0.0, 1.0));
}
`;

/** Post senza sogno: la scena com'era prima della zona 0. */
export const POST_FRAGMENT_PLAIN = `${POST_FRAGMENT_PRELUDE}
void main() {
  vec3 color = uPsyAmount > 0.001 ? psychedelic(vUv) : texture2D(tDiffuse, vUv).rgb;
${POST_FRAGMENT_TAIL}`;

const POST_FRAGMENT_SHADER = `${POST_FRAGMENT_PRELUDE}${DREAM_FRAGMENT}
void main() {
  // Il sogno passa dalla stessa strada della psico: prima si colora, poi si
  // quantizza, così la tavolozza resta quella della PS1 anche dentro la zona 0.
  vec3 color = uPsyAmount > 0.001 ? psychedelic(vUv) : dreamLook(vUv);
${POST_FRAGMENT_TAIL}`;

export class RetroRenderer {
  constructor(renderer, { shortSide = RETRO_SHORT_SIDE, longSide = RETRO_LONG_SIDE } = {}) {
    this.renderer = renderer;
    this.shortSide = shortSide;
    this.longSide = longSide;
    this.size = { width: 1, height: 1 };
    // Il disegno sullo schermo, in pixel del buffer (il pixel ratio è 1): serve
    // a rimettere il viewport intero dopo lo schermo diviso e a misurare il
    // bersaglio del remaster.
    this.surface = { width: 1, height: 1 };
    // Remaster spento di serie: il filtro PS1 è la resa normale del gioco.
    this.remaster = false;
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.target.texture.colorSpace = THREE.LinearSRGBColorSpace;
    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uRetroResolution: retroUniforms.uRetroResolution,
        uRetroColorLevels: retroUniforms.uRetroColorLevels,
        uRetroDetail: retroUniforms.uRetroDetail,
        uPsyAmount: psychedelicUniforms.uPsyAmount,
        uPsyTime: psychedelicUniforms.uPsyTime,
        ...dreamUniforms,
        ...noirUniforms,
      },
      vertexShader: POST_VERTEX_SHADER,
      fragmentShader: POST_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial);
    quad.frustumCulled = false;
    this.postScene.add(quad);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
  }

  /**
   * Le misure del bersaglio, secondo la modalità: 272 pixel sul lato corto con
   * il filtro PS1, la tela (fino al doppio) in remaster. Una funzione sola
   * perché anche `setRemaster` deve rifare il conto a modalità cambiata.
   */
  applyTargetSize() {
    this.size = this.remaster
      ? remasterResolution(this.surface.width, this.surface.height)
      : retroResolution(this.surface.width, this.surface.height, this.shortSide, this.longSide);
    this.target.setSize(this.size.width, this.size.height);
    retroUniforms.uRetroResolution.value.set(this.size.width, this.size.height);
    return this.size;
  }

  setSize(width, height) {
    this.surface = {
      width: Math.max(1, Math.round(Number(width) || 1)),
      height: Math.max(1, Math.round(Number(height) || 1)),
    };
    this.applyTargetSize();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
  }

  /**
   * Remaster acceso o spento. Non crea niente: cambia le tre uniformi che
   * facevano il look PS1, il filtro del bersaglio (lineare per ridurre con
   * grazia, Nearest per ingrandire a quadretti) e le misure del bersaglio.
   * Ritorna lo stato vero, non quello chiesto: chi chiama può dire cosa è
   * successo invece di quello che sperava.
   */
  setRemaster(on = true) {
    const next = on === true;
    if (next === this.remaster) return this.remaster;
    this.remaster = next;
    retroUniforms.uRetroDetail.value = next ? 1 : 0;
    retroUniforms.uSnapMix.value = next ? 1 : 0;
    const filter = next ? THREE.LinearFilter : THREE.NearestFilter;
    this.target.texture.minFilter = filter;
    this.target.texture.magFilter = filter;
    this.target.texture.needsUpdate = true;
    this.applyTargetSize();
    return this.remaster;
  }

  /**
   * Rimette il viewport su tutto lo schermo.
   *
   * Serve perché il viewport non si azzera da solo: `renderSplit` lo stringe
   * all'ultima colonna, e il passaggio finale del filtro è un quad a schermo
   * intero disegnato dentro il viewport ancora attivo. Senza questa chiamata il
   * fotogramma usciva solo nel rettangolo dell'ultima camera, in basso a
   * sinistra, e tutto il resto del canvas restava nero: è il difetto visto nel
   * duello, dove il campo sembrava spento e si vedeva solo un riquadro.
   */
  fullViewport() {
    const width = this.surface.width || 1;
    const height = this.surface.height || 1;
    this.renderer.setViewport?.(0, 0, width, height);
    return { width, height };
  }

  /**
   * Toglie o rimette il sogno dal frammento (default: rimesso). È il ripiego a
   * mano: se il sogno desse problemi su una macchina, `setDreamShader(false)`
   * riporta il post a prima senza ricaricare la pagina.
   */
  setDreamShader(enabled = true) {
    const next = enabled ? POST_FRAGMENT_SHADER : POST_FRAGMENT_PLAIN;
    if (this.postMaterial.fragmentShader === next) return enabled === true;
    this.postMaterial.fragmentShader = next;
    this.postMaterial.needsUpdate = true;
    return enabled === true;
  }

  /** Imposta l'intensità dell'effetto psichedelico (0 = spento). */
  setPsychedelic(amount = 0, time = null) {
    psychedelicUniforms.uPsyAmount.value = clampPsychedelic(amount);
    if (Number.isFinite(time)) psychedelicUniforms.uPsyTime.value = Number(time);
    return psychedelicUniforms.uPsyAmount.value;
  }

  render(scene, camera, options = {}) {
    if (options.psychedelic != null) this.setPsychedelic(options.psychedelic, options.time);
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    // Anche qui: dopo uno schermo diviso il viewport resterebbe quello stretto.
    this.fullViewport();
    this.renderer.render(this.postScene, this.postCamera);
  }

  /**
   * Schermo diviso: una camera per colonna, tutte sullo stesso fotogramma, poi
   * il filtro retro sopra. Il disegno va nel target una metà alla volta, con
   * viewport e scissor; il passaggio finale resta uno solo, quindi il filtro
   * costa quanto prima e le due metà non si scuriscono a vicenda.
   * @param {THREE.Scene} scene
   * @param {THREE.PerspectiveCamera[]} cameras da sinistra a destra
   * @param {{psychedelic?:number, time?:number}} options
   */
  renderSplit(scene, cameras = [], options = {}) {
    if (options.psychedelic != null) this.setPsychedelic(options.psychedelic, options.time);
    const width = this.size.width, height = this.size.height;
    const count = Math.max(1, cameras.length);
    const step = Math.max(1, Math.floor(width / count));
    const r = this.renderer;
    r.setRenderTarget(this.target);
    r.setScissorTest(true);
    cameras.forEach((camera, index) => {
      const slice = index === count - 1 ? Math.max(1, width - step * (count - 1)) : step;
      const x = step * index;
      if (camera) {
        camera.aspect = slice / height;
        camera.updateProjectionMatrix?.();
      }
      r.setViewport(x, 0, slice, height);
      r.setScissor(x, 0, slice, height);
      r.clear?.(true, true, true);
      if (camera) r.render(scene, camera);
    });
    r.setScissorTest(false);
    r.setRenderTarget(null);
    // Il passaggio finale è un quad a schermo intero: prima di disegnarlo il
    // viewport torna a tutta la tela, altrimenti resta quello dell'ultima
    // colonna (in pixel del bersaglio, non della tela) e il resto è nero.
    this.fullViewport();
    r.render(this.postScene, this.postCamera);
  }

  clear() {
    this.renderer.setRenderTarget(this.target);
    this.renderer.clear();
    this.renderer.setRenderTarget(null);
    this.renderer.clear();
  }
}
