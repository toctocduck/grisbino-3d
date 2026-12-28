// Le immagini delle arene del duello: il ring in tre dimensioni, visto di
// fianco, col cielo della tappa dietro.
//
// Perché non una miniatura del mondo vero: il duello costruisce l'arena con
// `World` in src/world.js, che monta cielo, nebbia, prop e piattaforme di una
// tappa intera. Per una tessera da 320×180 sarebbe come accendere il motore per
// spostare l'auto di un metro. Qui c'è un diorama: pedana, quattro pali, tre
// giri di corde, bandiere e una tribuna, con i tre colori della tappa (ring,
// piazza, accento) che sono gli stessi che `ringDef` passa al mondo in campo.
//
// Un contesto WebGL solo, come per i ritratti: si disegna una volta per arena,
// il disegno si copia in un canvas 2D con il cielo già dipinto sotto e il
// contesto torna libero. Senza WebGL il pannello resta sulla sfumatura di cielo,
// che è la stessa informazione senza il disegno.

import * as THREE from 'three';

export const ARENA_SHOT_WIDTH = 320;
export const ARENA_SHOT_HEIGHT = 180;

/** Colori fissi del diorama: quello che cambia con la tappa sono gli altri. */
const INK = 0x2a2232;
const ROPE = 0xf4f0e8;
const STAND = 0x3a3440;
const STAND_BACK = 0x4a4050;

const hex = (value) => `#${(Number(value) || 0).toString(16).padStart(6, '0').slice(-6)}`;

/**
 * Il cielo della tappa come sfumatura CSS: due colori, uno in alto e uno in
 * basso, come `skyTexture` in campo. Serve sia al canvas sia al ripiego.
 */
export function arenaSkyCss(arena, angle = 180) {
  const sky = Array.isArray(arena?.sky) ? arena.sky : [];
  return `linear-gradient(${angle}deg, ${hex(sky[0] ?? 0x7fc8ff)}, ${hex(sky[1] ?? 0xffe9b8)})`;
}

/**
 * Il diorama: una piazza tonda, la pedana del ring, i pali agli angoli, tre
 * giri di corde, le bandiere color accento e due gradoni di tribuna dietro.
 * Sta tutto dentro 12 unità, così la camera laterale lo prende intero.
 */
export function buildArenaDiorama(arena = {}) {
  const def = arena || {};
  const ring = Number(def.ring) || 0xe8dfc8;
  const plaza = Number(def.plaza) || 0x93a08a;
  const accent = Number(def.accent) || 0xd8b23a;
  const g = new THREE.Group();
  const cache = new Map();
  const matOf = (color) => {
    if (!cache.has(color)) cache.set(color, new THREE.MeshLambertMaterial({ color }));
    return cache.get(color);
  };
  const put = (geometry, color, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, matOf(color));
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  const box = (w, h, d, color, x, y, z) => put(new THREE.BoxGeometry(w, h, d), color, x, y, z);
  const cyl = (r, h, color, x, y, z, segments = 12) => put(new THREE.CylinderGeometry(r, r, h, segments), color, x, y, z);
  // Piazza e pedana: due cilindri, il gradino sotto e il tappeto sopra.
  cyl(5.6, 0.24, plaza, 0, -0.12, 0, 16);
  cyl(3.1, 0.16, STAND, 0, 0.08, 0, 16);
  cyl(2.9, 0.2, ring, 0, 0.26, 0, 16);
  // Pali e corde. Tre giri per lato, come un ring vero.
  for (const x of [-2.6, 2.6]) {
    for (const z of [-2.2, 2.2]) box(0.16, 1.9, 0.16, INK, x, 1.2, z);
  }
  for (const y of [0.86, 1.26, 1.66]) {
    for (const z of [-2.2, 2.2]) box(5.36, 0.07, 0.07, ROPE, 0, y, z);
    for (const x of [-2.6, 2.6]) box(0.07, 0.07, 4.48, ROPE, x, y, 0);
  }
  // Bandiere color accento sui due pali davanti, una per lato.
  for (const x of [-2.6, 2.6]) {
    cyl(0.045, 1.0, INK, x, 2.55, 2.2, 6);
    const flag = box(0.46, 0.3, 0.05, accent, x, 2.85, 2.2);
    flag.rotation.y = x < 0 ? 0.4 : -0.4;
  }
  // Tribuna dietro: due gradoni, il più alto più scuro, per dare fondo alla scena.
  box(9.6, 0.7, 0.9, STAND, 0, 0.35, -4.2);
  box(10.6, 0.5, 0.8, STAND_BACK, 0, 0.75, -4.9);
  return g;
}

export class ArenaThumbs {
  constructor({ width = ARENA_SHOT_WIDTH, height = ARENA_SHOT_HEIGHT, document: doc = null } = {}) {
    this.width = Math.max(32, Math.floor(Number(width) || ARENA_SHOT_WIDTH));
    this.height = Math.max(32, Math.floor(Number(height) || ARENA_SHOT_HEIGHT));
    this.doc = doc;
    this.cache = new Map();
    this.sprites = new Map();
    this.renderer = null; this.scene = null; this.camera = null;
    this.ok = false;
  }

  /** Il documento da usare: quello iniettato (test) o quello della pagina. */
  owner() {
    if (this.doc) return this.doc;
    return typeof document === 'undefined' ? null : document;
  }

  /** Renderer, scena, luci e camera laterale. Idempotente. */
  ensure() {
    if (this.renderer) return this.ok;
    const doc = this.owner();
    if (!doc?.createElement) return false;
    try {
      const canvas = doc.createElement('canvas');
      canvas.width = this.width; canvas.height = this.height;
      this.renderer = new THREE.WebGLRenderer({
        canvas, antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power',
      });
      this.renderer.setSize?.(this.width, this.height, false);
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(32, this.width / this.height, 0.1, 60);
      // Inquadratura laterale: la camera sta a destra del ring, un po' alta,
      // e guarda il centro della pedana. Le corde si vedono di taglio, quindi
      // il disegno dice subito che è un ring e non una piazza qualunque.
      this.camera.position.set?.(7.4, 3.0, 2.6);
      this.camera.lookAt?.(0, 1.05, 0);
      this.scene.add(new THREE.HemisphereLight(0xfff8dc, 0x4a4050, 1.2));
      const sun = new THREE.DirectionalLight(0xffffff, 1.05);
      sun.position.set?.(4, 6, 3);
      this.scene.add(sun);
      this.ok = true;
    } catch {
      this.renderer = null; this.scene = null; this.camera = null; this.ok = false;
    }
    return this.ok;
  }

  /**
   * Il disegno di un'arena, costruito la prima volta e poi riusato. La chiave è
   * l'indice della tappa: la stessa arena richiesta due volte non si ridisegna.
   * @param {{index?:number,id?:string,sky?:number[],ring?:number,plaza?:number,accent?:number}} arena
   * @returns {HTMLCanvasElement|null} null se WebGL non c'è
   */
  image(arena) {
    const key = String(arena?.index ?? arena?.id ?? '');
    if (this.cache.has(key)) return this.cache.get(key);
    const canvas = this.draw(arena);
    if (canvas) this.cache.set(key, canvas);
    return canvas;
  }

  /** Cielo, diorama, un render, e il disegno copiato nel canvas della tessera. */
  draw(arena) {
    if (!this.ensure()) return null;
    const doc = this.owner();
    const target = doc.createElement('canvas');
    target.width = this.width; target.height = this.height;
    const ctx = target.getContext?.('2d');
    if (!ctx) return null;
    const sky = Array.isArray(arena?.sky) ? arena.sky : [];
    let paint = hex(sky[0] ?? 0x7fc8ff);
    const gradient = ctx.createLinearGradient?.(0, 0, 0, this.height);
    if (gradient && typeof gradient.addColorStop === 'function') {
      gradient.addColorStop(0, hex(sky[0] ?? 0x7fc8ff));
      gradient.addColorStop(1, hex(sky[1] ?? 0xffe9b8));
      paint = gradient;
    }
    ctx.fillStyle = paint;
    ctx.fillRect?.(0, 0, this.width, this.height);
    let model = null;
    try {
      model = buildArenaDiorama(arena);
    } catch {
      return null;
    }
    this.scene.add(model);
    try {
      this.renderer.render(this.scene, this.camera);
    } catch {
      this.scene.remove(model);
      return null;
    }
    this.scene.remove(model);
    const source = this.renderer.domElement || this.renderer.canvas;
    try {
      ctx.drawImage?.(source, 0, 0, this.width, this.height);
    } catch {
      return null;
    }
    return target;
  }

  /**
   * Lo stesso disegno ingrandito per la pagina dello scenario: `scale` 2 dà un
   * canvas del doppio, senza un secondo contesto WebGL e senza sgranare.
   */
  sprite(arena, scale = 2) {
    const factor = Math.max(1, Math.min(4, Math.floor(Number(scale) || 1)));
    const key = `${String(arena?.index ?? arena?.id ?? '')}|${factor}`;
    if (this.sprites.has(key)) return this.sprites.get(key);
    const image = this.image(arena);
    if (!image) return null;
    const doc = this.owner();
    const target = doc.createElement('canvas');
    target.width = this.width * factor; target.height = this.height * factor;
    const ctx = target.getContext?.('2d');
    if (!ctx) return null;
    try {
      ctx.drawImage?.(image, 0, 0, target.width, target.height);
    } catch {
      return null;
    }
    this.sprites.set(key, target);
    return target;
  }

  /** Butta via tutto: la prossima apertura ricostruisce renderer e disegni. */
  reset() {
    this.renderer?.dispose?.();
    this.renderer = null; this.scene = null; this.camera = null;
    this.cache.clear(); this.sprites.clear();
    this.ok = false;
    return false;
  }
}
