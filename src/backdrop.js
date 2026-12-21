// Sfondi animati dei pannelli che non hanno una scena 3D da mostrare.
//
// Tre pannelli non possono vivere sul mondo di gioco: la raccolta amici si apre
// anche dal menu (dove il mondo non c'è), i titoli di coda arrivano dopo che il
// livello è chiuso, la console dei codici sta sopra tutto. Per loro c'è un solo
// canvas a bassa risoluzione (320×180, ingrandito senza interpolazione) con uno
// shader che disegna un fondale in pixel art: cielo a bande piatte, colline
// quantizzate, grana, scanline e vignettatura. Il tempo avanza a 12 fotogrammi al
// secondo e solo quando il pannello è aperto: uno sfondo fermo costa zero.
//
// Come shimmer.js, il modulo non tocca il DOM oltre al canvas che riceve: il
// renderer si può iniettare, così i test girano la macchina a stati senza WebGL.

import * as THREE from 'three';

/** Risoluzione logica: la stessa dei minigiochi, così i pixel sono gli stessi. */
export const BACKDROP_WIDTH = 320;
export const BACKDROP_HEIGHT = 180;
/** Il fondale è fermo come un fondale dipinto: dodici passi al secondo bastano. */
export const BACKDROP_FPS = 12;
/** Sedici livelli per canale: la quantizzazione che tiene attaccato il disegno ai pixel. */
export const BACKDROP_COLOR_LEVELS = 16;
/** Oltre questo dt il tempo non avanza: dopo una pausa del browser non si salta. */
export const BACKDROP_MAX_STEP = 0.25;

/** I tre modi dello shader, in ordine di uniforme. */
export const BACKDROP_MODES = { shader: 0, flashback: 1, console: 2 };

export const BACKDROP_VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * Frammento del fondale: nessuna texture, nessun campione esterno.
 * `uMode` sceglie il trattamento (0 cielo, 1 flashback seppia, 2 console verde).
 */
export const BACKDROP_FRAGMENT_SHADER = `
uniform float uTime;
uniform float uMode;
uniform vec2 uResolution;
uniform vec3 uSky0;
uniform vec3 uSky1;
uniform vec3 uHill;
uniform vec3 uGround;
uniform vec3 uInk;
uniform vec3 uAccent;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(41.0, 289.0))) * 43758.5453);
}

void main() {
  vec2 grid = max(uResolution, vec2(1.0));
  vec2 px = floor(vUv * grid);
  vec2 uv = (px + 0.5) / grid;

  // Cielo a dodici bande piatte: nessuna sfumatura continua.
  float band = floor(uv.y * 12.0);
  float shade = clamp(band / 11.0, 0.0, 1.0);
  vec3 color = mix(uSky1, uSky0, shade);
  color = mix(color, uSky1, step(0.5, fract(band * 0.5)) * 0.18);

  // Colline: due onde quantizzate, ferme, appoggiate sopra il prato.
  // uv.y vale 0 in basso e 1 in alto: sotto la cresta si colora, sopra resta cielo.
  float farHill = 0.42 + 0.06 * sin(uv.x * 6.2831 * 1.5 + uTime * 0.15);
  float nearHill = 0.30 + 0.05 * sin(uv.x * 6.2831 * 2.3 - uTime * 0.21);
  color = mix(color, uHill, 1.0 - step(farHill, uv.y));
  color = mix(color, uGround, 1.0 - step(nearHill, uv.y));
  color = mix(color, uHill, step(nearHill - 0.06, uv.y) * (1.0 - step(nearHill - 0.02, uv.y)) * 0.35);

  // Pulviscolo: pixel sparsi che scorrono lenti, deterministici nel tempo.
  float step12 = floor(uTime * 6.0);
  float dust = hash(px + vec2(step12, 0.0));
  float drift = fract(uv.y * 3.0 + uTime * 0.05);
  color = mix(color, uAccent, step(0.995, dust) * step(0.4, drift) * 0.85);

  // Flashback: seppia, grana grossa e lampo del proiettore.
  if (uMode > 0.5 && uMode < 1.5) {
    float sepia = dot(color, vec3(0.34, 0.5, 0.16));
    color = mix(color, vec3(sepia) * vec3(1.14, 0.98, 0.74), 0.55);
    float grain = hash(px + vec2(floor(uTime * 12.0) * 13.0, 7.0));
    color += (grain - 0.5) * 0.10;
    color *= 0.93 + 0.07 * sin(uTime * 8.5);
  }

  // Console: fondo scuro, righe che salgono come un terminale.
  if (uMode > 1.5) {
    color = mix(color, uGround, 0.72);
    float rows = step(0.5, fract(uv.y * 45.0 + uTime * 0.6));
    color += vec3(0.06, 0.16, 0.08) * rows;
    color = mix(color, uAccent, 0.12);
    float caret = step(0.985, fract(uv.x * 46.0)) * step(0.5, fract(uTime * 1.6));
    color = mix(color, uAccent, caret * step(0.82, uv.y) * 0.8);
  }

  // Scanline e vignettatura: chiudono il disegno, non lo riempiono.
  color *= 1.0 - step(1.0, mod(px.y, 3.0)) * 0.07;
  float radius = length((uv - 0.5) * vec2(1.0, 1.25));
  float vignette = 1.0 - smoothstep(0.34, 0.92, radius);
  color *= 0.78 + 0.30 * vignette;
  color = mix(color, uInk, 0.05);

  // Quantizzazione finale: nessun valore intermedio, come su una tavolozza.
  color = floor(color * ${(BACKDROP_COLOR_LEVELS - 1).toFixed(1)} + 0.5) / ${(BACKDROP_COLOR_LEVELS - 1).toFixed(1)};
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

/** Palette dei modi: i colori del borgo, declinati per seppia e terminale. */
export const BACKDROP_PALETTES = {
  shader: { sky0: '#8fd0ff', sky1: '#ffe7bd', hill: '#7fc06a', ground: '#4f8a48', ink: '#181018', accent: '#ffd23a' },
  flashback: { sky0: '#c8b18a', sky1: '#f0dcb4', hill: '#8a7a52', ground: '#5d5138', ink: '#1a140c', accent: '#ffe0a0' },
  console: { sky0: '#0d1a12', sky1: '#122a1a', hill: '#16301f', ground: '#0a120c', ink: '#040806', accent: '#6bff8a' },
};

const SCREEN_MODES = {
  codex: 'shader',
  credits: 'flashback',
  console: 'console',
};

/**
 * Che sfondo vuole uno stato di gioco, se ne vuole uno.
 * Salvataggi e pausa preferiscono la scena 3D vera: il fondale shader entra
 * solo quando un mondo non c'è (pannello aperto dal menu, prima partita).
 */
export function backdropScreenFor(state, { hasWorld = false } = {}) {
  if (state === 'saves' || state === 'paused') return hasWorld ? null : 'shader';
  return SCREEN_MODES[state] || null;
}

/** Nome del modo per uno stato, utile anche ai test e al CSS. */
export function backdropModeFor(state, options) {
  const screen = backdropScreenFor(state, options);
  return screen ? BACKDROP_MODES[screen] : null;
}

const colorOf = (value) => new THREE.Color(value || '#000000');

/** Fondale animato: un canvas, un piano, un materiale, un orologio a scatti. */
export class Backdrop {
  constructor({ canvas = null, palettes = BACKDROP_PALETTES, createRenderer = null } = {}) {
    this.canvas = canvas;
    this.palettes = palettes;
    this.createRenderer = createRenderer;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.material = null;
    this.ok = false;
    this.screen = null;
    this.palette = null;
    this.clock = 0;
    this.painted = -1;
    this.frames = 0;
    if (canvas) this.attach(canvas);
  }

  /** Prepara renderer e piano. Idempotente e senza WebGL nei test. */
  attach(canvas = this.canvas) {
    if (this.renderer || !canvas) return this.ok;
    this.canvas = canvas;
    try {
      const factory = this.createRenderer || ((target) => new THREE.WebGLRenderer({
        canvas: target, antialias: false, alpha: false, powerPreference: 'low-power',
      }));
      this.renderer = factory(canvas);
      this.renderer.setPixelRatio?.(1);
      this.renderer.setSize?.(BACKDROP_WIDTH, BACKDROP_HEIGHT, false);
      this.scene = new THREE.Scene();
      this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.material = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uMode: { value: BACKDROP_MODES.shader },
          uResolution: { value: new THREE.Vector2(BACKDROP_WIDTH, BACKDROP_HEIGHT) },
          uSky0: { value: colorOf('#8fd0ff') },
          uSky1: { value: colorOf('#ffe7bd') },
          uHill: { value: colorOf('#7fc06a') },
          uGround: { value: colorOf('#4f8a48') },
          uInk: { value: colorOf('#181018') },
          uAccent: { value: colorOf('#ffd23a') },
        },
        vertexShader: BACKDROP_VERTEX_SHADER,
        fragmentShader: BACKDROP_FRAGMENT_SHADER,
        depthTest: false,
        depthWrite: false,
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
      quad.frustumCulled = false;
      this.scene.add(quad);
      this.ok = true;
      // Senza pannello aperto non c'è niente da mostrare: si disegna al primo show().
      if (this.screen) this.paint();
    } catch {
      this.ok = false;
    }
    return this.ok;
  }

  /** Passa i colori della palette al materiale. */
  applyPalette(screen) {
    const palette = this.palettes[screen] || this.palettes.shader;
    this.palette = palette || null;
    const uniforms = this.material?.uniforms;
    if (!uniforms || !palette) return palette || null;
    uniforms.uSky0.value.set(palette.sky0);
    uniforms.uSky1.value.set(palette.sky1);
    uniforms.uHill.value.set(palette.hill);
    uniforms.uGround.value.set(palette.ground);
    uniforms.uInk.value.set(palette.ink);
    uniforms.uAccent.value.set(palette.accent);
    uniforms.uMode.value = BACKDROP_MODES[screen] ?? BACKDROP_MODES.shader;
    return palette;
  }

  /** Accende il fondale su un pannello. Stesso pannello, nessun lavoro in più. */
  show(screen) {
    if (!screen) return this.hide();
    if (!this.renderer && !this.attach(this.canvas)) return false;
    if (this.screen === screen) return true;
    this.screen = screen;
    this.applyPalette(screen);
    this.canvas?.classList?.add?.('on');
    // Ogni pannello riparte dal suo istante zero: il flashback non eredita il
    // tempo della console e viceversa.
    this.clock = 0;
    this.painted = -1;
    this.paint();
    return true;
  }

  hide() {
    if (this.screen === null) return false;
    this.screen = null;
    this.canvas?.classList?.remove?.('on');
    return true;
  }

  /** Un passo di tempo, quantizzato: sotto i 12 fps il disegno non cambia. */
  update(dt) {
    // Pannello chiuso o niente WebGL: nessun passo, nessun disegno.
    if (!this.screen || !this.ok) return -1;
    const step = Math.min(BACKDROP_MAX_STEP, Math.max(0, Number(dt) || 0));
    this.clock += step;
    return this.paint();
  }

  /** Disegna solo se è cambiato il passo: un fondale fermo non costa frame. */
  paint() {
    if (!this.material || !this.renderer || !this.scene || !this.camera) return this.painted;
    const stepped = Math.floor(this.clock * BACKDROP_FPS) / BACKDROP_FPS;
    if (stepped === this.painted) return this.painted;
    this.painted = stepped;
    this.material.uniforms.uTime.value = stepped;
    this.renderer.render?.(this.scene, this.camera);
    this.frames += 1;
    return this.painted;
  }

  dispose() {
    this.material?.dispose?.();
    this.renderer?.dispose?.();
    this.renderer = null;
    this.material = null;
    this.scene = null;
    this.ok = false;
    this.screen = null;
    this.palette = null;
    this.canvas?.classList?.remove?.('on');
    return false;
  }
}
