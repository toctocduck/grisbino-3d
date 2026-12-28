// Ritratti dei personaggi per il pannello della squadra: il modello 3D vero,
// disegnato una volta per scheda.
//
// Un contesto WebGL solo, su un canvas che non sta in pagina: si costruisce il
// modello, si disegna, si copia il disegno dentro un canvas 2D da mettere nella
// scheda e il contesto torna libero. Così trenta schede non sono trenta
// contesti WebGL, che il browser chiuderebbe a metà griglia.
//
// Se WebGL manca (o il browser lo rifiuta) non si disegna niente: il pannello
// mette la sagoma col colore del personaggio e va avanti.

import * as THREE from 'three';
import { buildFriendAvatar } from './models.js';
import { weaponFor } from './weapons.js';

/** Ritratto di una scheda: verticale, come il riquadro del modello. */
export const PORTRAIT_WIDTH = 132;
export const PORTRAIT_HEIGHT = 168;

export class TeamPortraits {
  constructor({ width = PORTRAIT_WIDTH, height = PORTRAIT_HEIGHT, document: doc = null } = {}) {
    this.width = Math.max(32, Math.floor(Number(width) || PORTRAIT_WIDTH));
    this.height = Math.max(32, Math.floor(Number(height) || PORTRAIT_HEIGHT));
    this.doc = doc;
    this.cache = new Map();
    this.renderer = null; this.scene = null; this.camera = null;
    this.ok = false;
  }

  /** Il documento da usare: quello iniettato (test) o quello della pagina. */
  owner() {
    if (this.doc) return this.doc;
    return typeof document === 'undefined' ? null : document;
  }

  /** Prepara renderer, scena e luci una volta sola. Idempotente. */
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
      this.camera = new THREE.PerspectiveCamera(34, this.width / this.height, 0.1, 40);
      this.camera.position.set?.(0, 1.5, 3.4);
      this.camera.lookAt?.(0, 0.98, 0);
      this.scene.add(new THREE.HemisphereLight(0xfff8dc, 0x6a5a4a, 1.2));
      const key = new THREE.DirectionalLight(0xffffff, 1.05);
      key.position.set?.(2.2, 4, 3);
      this.scene.add(key);
      this.ok = true;
    } catch {
      this.renderer = null; this.scene = null; this.camera = null; this.ok = false;
    }
    return this.ok;
  }

  /**
   * Il ritratto di un personaggio, costruito la prima volta e poi riusato: la
   * scheda che si ridisegna rimette lo stesso canvas, non un disegno nuovo.
   * @param {{name:string,color:number}|string} character personaggio o suo nome
   * @returns {HTMLCanvasElement|null} null se WebGL non c'è
   */
  portrait(character) {
    const name = typeof character === 'string' ? character : character?.name;
    if (!name) return null;
    if (this.cache.has(name)) return this.cache.get(name);
    const canvas = this.draw(name, typeof character === 'string' ? null : character);
    if (canvas) this.cache.set(name, canvas);
    return canvas;
  }

  /** Un disegno: modello in posa, un render, copia nel canvas della scheda. */
  draw(name, character = null) {
    if (!this.ensure()) return null;
    const doc = this.owner();
    const target = doc.createElement('canvas');
    target.width = this.width; target.height = this.height;
    const ctx = target.getContext?.('2d');
    if (!ctx) return null;
    let model = null;
    try {
      model = buildFriendAvatar(name, character?.color ?? character?.colorHex, weaponFor(name));
    } catch {
      return null;
    }
    model.position?.set?.(0, 0, 0);
    model.rotation?.set?.(0, 0.42, 0);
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
      ctx.drawImage(source, 0, 0, this.width, this.height);
    } catch {
      return null;
    }
    return target;
  }

  /** Butta via tutto: la prossima apertura ricostruisce renderer e ritratti. */
  reset() {
    this.renderer?.dispose?.();
    this.renderer = null; this.scene = null; this.camera = null;
    this.cache.clear();
    this.ok = false;
    return false;
  }
}
