// Visore 3D della raccolta amici: un secondo contesto WebGL, piccolo e
// isolato, per far girare il modello nella scheda. Se WebGL non è disponibile
// il visore resta spento e la scheda usa il ritratto statico in CSS.

import * as THREE from 'three';
import { buildFriendAvatar } from './models.js';
import { weaponFor } from './weapons.js';

export class CodexViewer {
  constructor() {
    this.renderer = null; this.scene = null; this.camera = null;
    this.model = null; this.canvas = null; this.ok = false; this.t = 0; this.width = 0; this.height = 0;
    this.silhouette = false; this.silhouetteMaterial = null;
  }

  /** Collega il canvas e prepara scena, luci e camera. Idempotente. */
  attach(canvas) {
    // Tentativo precedente andato storto (contesto rifiutato o perso): si
    // riparte da zero invece di restare spenti per sempre.
    if (this.renderer && !this.ok) this.reset();
    if (this.renderer || !canvas) return this.ok;
    this.canvas = canvas;
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'low-power' });
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
      this.camera.position.set(0, 1.7, 4.6);
      this.camera.lookAt?.(0, 1, 0);
      this.scene.add(new THREE.HemisphereLight(0xfff8dc, 0x6a5a4a, 1.15));
      const key = new THREE.DirectionalLight(0xffffff, 1.05);
      key.position.set(2.4, 4.2, 3.2);
      this.scene.add(key);
      this.watchContext(canvas);
      this.ok = true;
    } catch {
      this.ok = false;
    }
    return this.ok;
  }

  /**
   * Un contesto WebGL si può perdere (troppi contesti, GPU che si riavvia,
   * scheda in background). Senza questo avviso il visore continuerebbe a
   * credersi vivo e la scheda resterebbe nera.
   */
  watchContext(canvas) {
    canvas.addEventListener?.('webglcontextlost', (event) => {
      event?.preventDefault?.();
      this.ok = false;
    });
    canvas.addEventListener?.('webglcontextrestored', () => {
      this.ok = Boolean(this.renderer);
    });
  }

  /** Dimentica tutto: il prossimo attach riparte con un contesto nuovo. */
  reset() {
    this.renderer?.dispose?.();
    this.renderer = null; this.scene = null; this.camera = null; this.model = null;
    this.silhouetteMaterial = null; this.ok = false; this.width = 0; this.height = 0;
    return false;
  }

  /**
   * Mostra il modello di un amico. Con `silhouette` il modello resta nero e
   * senza luci, così un amico non liberato si vede solo come profilo.
   * Restituisce false se il visore è spento.
   */
  show(character, { silhouette = false } = {}) {
    if (!this.ok || !character?.name) return false;
    if (this.model) { this.scene.remove(this.model); this.model = null; }
    try {
      this.model = buildFriendAvatar(character.name, character.color, weaponFor(character.name));
    } catch {
      this.model = null;
      return false;
    }
    this.model.position.set(0, 0, 0);
    this.model.rotation.y = 0;
    this.silhouette = Boolean(silhouette);
    if (this.silhouette) this.paintSilhouette();
    this.scene.add(this.model);
    this.t = 0;
    // Primo frame immediato: la scheda non deve restare vuota fino al loop.
    this.update(0);
    return true;
  }

  /**
   * Un solo materiale nero, non illuminato, su tutti i pezzi: il modello perde
   * colori, forme interne e riflessi e resta una macchia scura sul fondo chiaro.
   */
  paintSilhouette() {
    if (!this.model) return;
    if (!this.silhouetteMaterial) this.silhouetteMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const black = this.silhouetteMaterial;
    this.model.traverse((object) => {
      if (!object.isMesh) return;
      object.material = black;
      object.castShadow = false;
    });
  }

  resize(width, height) {
    if (!this.ok) return;
    const w = Math.max(1, Math.floor(width)), h = Math.max(1, Math.floor(height));
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix?.();
  }

  /** Un passo di rotazione e un render. Chiamato dal loop principale. */
  update(dt) {
    if (!this.ok || !this.model) return;
    this.t += dt;
    this.model.rotation.y = this.t * 0.7;
    this.model.position.y = Math.sin(this.t * 1.6) * 0.04;
    if (!this.width || !this.height) this.resize(this.canvas?.clientWidth || 240, this.canvas?.clientHeight || 260);
    // Un disegno che fallisce non deve fermare il loop del gioco: il visore si
    // spegne e il prossimo renderCodex prova a ricostruirlo.
    try {
      this.renderer.render(this.scene, this.camera);
    } catch {
      this.ok = false;
    }
  }

  stop() {
    if (this.model && this.scene) { this.scene.remove(this.model); this.model = null; }
    this.t = 0;
  }
}
