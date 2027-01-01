// Le immagini delle arene del duello: la mappa vera, vista di tre quarti.
//
// Prima erano diorami, cioè un ring disegnato a mano con i colori della tappa:
// dieci tessere identiche nella forma e diverse solo nel colore, mentre in
// campo si combatteva su un ring comunque. Adesso la tessera mostra il campo che
// si combatte davvero, la mappa del boss della tappa 5 di zona, costruita con
// lo stesso `World` di src/world.js e inquadrata dall'alto: piattaforme, arena,
// prop e cielo sono quelli della tappa, e il torneo mostra il suo ring.
//
// Un contesto WebGL solo, come per i ritratti: si disegna una volta per arena,
// il disegno si copia in un canvas 2D con il cielo dipinto sotto e il contesto
// torna libero. Il mondo si smonta subito dopo il fotogramma, così dieci tessere
// non lasciano dieci mappe in memoria. Senza WebGL il pannello resta sulla
// sfumatura di cielo, che è la stessa informazione senza il disegno.

import * as THREE from 'three';
import { duelArenaDef } from './duel.js';
import { World } from './world.js';

export const ARENA_SHOT_WIDTH = 320;
export const ARENA_SHOT_HEIGHT = 180;

const hex = (value) => `#${(Number(value) || 0).toString(16).padStart(6, '0').slice(-6)}`;

/**
 * Il cielo della tappa come sfumatura CSS: due colori, uno in alto e uno in
 * basso, come `skyTexture` in campo. Serve sia al canvas sia al ripiego.
 */
export function arenaSkyCss(arena, angle = 180) {
  const sky = Array.isArray(arena?.sky) ? arena.sky : [];
  return `linear-gradient(${angle}deg, ${hex(sky[0] ?? 0x7fc8ff)}, ${hex(sky[1] ?? 0xffe9b8)})`;
}

/** Distanza e altezza della camera della tessera, in unità di mondo. */
export const ARENA_SHOT_OFFSET = Object.freeze({ x: 16, y: 24, z: 16 });

/**
 * Il punto di vista della tessera: di tre quarti sopra l'arena, sempre alla
 * stessa distanza dal centro, così due mappe diverse si confrontano davvero.
 */
export function arenaShotCamera(arena = {}) {
  const cx = Number(arena.x) || 0;
  const cy = Number(arena.y) || 0;
  const cz = Number(arena.z) || 0;
  return {
    position: [cx + ARENA_SHOT_OFFSET.x, cy + ARENA_SHOT_OFFSET.y, cz + ARENA_SHOT_OFFSET.z],
    target: [cx, cy + 1, cz],
  };
}

export class ArenaThumbs {
  constructor({ width = ARENA_SHOT_WIDTH, height = ARENA_SHOT_HEIGHT, document: doc = null, renderer = null } = {}) {
    this.width = Math.max(32, Math.floor(Number(width) || ARENA_SHOT_WIDTH));
    this.height = Math.max(32, Math.floor(Number(height) || ARENA_SHOT_HEIGHT));
    this.doc = doc;
    this.cache = new Map();
    this.sprites = new Map();
    // Il renderer si può iniettare: i test contano i disegni senza WebGL.
    this.renderer = renderer; this.scene = null; this.camera = null;
    this.ok = false;
  }

  /** Il documento da usare: quello iniettato (test) o quello della pagina. */
  owner() {
    if (this.doc) return this.doc;
    return typeof document === 'undefined' ? null : document;
  }

  /** Renderer, scena e luci. La camera si mette a posto per ogni arena. */
  ensure() {
    if (this.scene) return this.ok;
    const doc = this.owner();
    if (!doc?.createElement) return false;
    try {
      if (!this.renderer) {
        const canvas = doc.createElement('canvas');
        canvas.width = this.width; canvas.height = this.height;
        this.renderer = new THREE.WebGLRenderer({
          canvas, antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power',
        });
      }
      this.renderer.setSize?.(this.width, this.height, false);
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(40, this.width / this.height, 0.5, 400);
      // Le stesse luci della tappa in storia: cielo e sole, non un fondale.
      this.scene.add(new THREE.HemisphereLight(0xfff8dc, 0x4a4050, 0.95));
      const sun = new THREE.DirectionalLight(0xffffff, 1.15);
      sun.position.set?.(24, 40, 18);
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

  /**
   * Cielo, mappa vera, un render, e il disegno copiato nel canvas della tessera.
   * La mappa è quella che si combatte: `World` con la definizione della tappa,
   * inquadrata di tre quarti sul suo arena. Si smonta subito dopo il fotogramma.
   */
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
    let world = null;
    try {
      const def = duelArenaDef(arena?.index);
      world = new World(this.scene, def, { lowPower: true });
    } catch {
      return null;
    }
    const spot = world.arena || { x: 0, y: 0, z: 0 };
    const view = arenaShotCamera(spot);
    this.camera.position.set?.(view.position[0], view.position[1], view.position[2]);
    this.camera.lookAt?.(view.target[0], view.target[1], view.target[2]);
    try {
      this.renderer.render(this.scene, this.camera);
    } catch {
      this.dropModel(world);
      return null;
    }
    this.dropModel(world);
    const source = this.renderer.domElement || this.renderer.canvas;
    try {
      ctx.drawImage?.(source, 0, 0, this.width, this.height);
    } catch {
      return null;
    }
    return target;
  }

  /** Il mondo della tessera non resta in memoria: geometrie e materiali via. */
  dropModel(world) {
    if (!world?.group) return;
    world.group.traverse?.((object) => {
      if (!object.isMesh) return;
      object.geometry?.dispose?.();
      const material = object.material;
      if (Array.isArray(material)) material.forEach((entry) => entry?.dispose?.());
      else material?.dispose?.();
    });
    this.scene?.remove?.(world.group);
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
