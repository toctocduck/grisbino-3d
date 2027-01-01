// Visore 3D dei pannelli: un secondo contesto WebGL, piccolo e isolato, per far
// girare un modello nella scheda. Serve a due pannelli con lo stesso canvas:
// la raccolta amici (avatar degli amici) e i collezionabili (i cimeli).
//
// Il canvas è uno solo e viaggia fra i due pannelli: `ui.js` lo sposta nel
// contenitore del pannello aperto. Così la pagina tiene due contesti WebGL in
// tutto, quello del gioco e questo, e non ne crea un terzo per ogni scheda.
//
// Se WebGL non è disponibile il visore resta spento e la scheda usa il ritratto
// statico in CSS.

import * as THREE from 'three';
import { buildFriendAvatar, buildBossModel } from './models.js';
import { buildRelicModel } from './relic-models.js';
import { weaponFor } from './weapons.js';

/** Inquadrature: un amico è alto due metri, un cimelio sta in mezzo metro. */
export const VIEWER_FRAMES = {
  friend: { fov: 36, position: [0, 1.7, 4.6], target: [0, 1, 0], bob: 0.04 },
  // Il boss è alto più del doppio di un amico (scala 2.1): la camera arretra e
  // alza il bersaglio, altrimenti nella scheda si vedrebbe solo il tronco.
  boss: { fov: 36, position: [0, 1.9, 6.4], target: [0, 1.5, 0], bob: 0.05 },
  relic: { fov: 34, position: [0, 0.62, 1.48], target: [0, 0.12, 0], bob: 0.02 },
};

export class PanelViewer {
  constructor({ renderer = null } = {}) {
    // Il renderer si può iniettare: i test contano i disegni senza WebGL.
    this.renderer = renderer; this.scene = null; this.camera = null;
    this.model = null; this.canvas = null; this.ok = false; this.t = 0; this.width = 0; this.height = 0;
    this.silhouette = false; this.silhouetteMaterial = null; this.kind = 'friend';
  }

  /** Collega il canvas e prepara scena, luci e camera. Idempotente. */
  attach(canvas) {
    // Tentativo precedente andato storto (contesto rifiutato o perso): si
    // riparte da zero invece di restare spenti per sempre.
    if (this.renderer && this.canvas && !this.ok) this.reset();
    if (this.scene || !canvas) return this.ok;
    this.canvas = canvas;
    try {
      this.renderer = this.renderer || new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'low-power' });
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(VIEWER_FRAMES.friend.fov, 1, 0.1, 60);
      this.applyFrame('friend');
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

  /** Avvicina o allontana la camera secondo il tipo di modello. */
  applyFrame(kind = 'friend') {
    const frame = VIEWER_FRAMES[kind] || VIEWER_FRAMES.friend;
    this.kind = VIEWER_FRAMES[kind] ? kind : 'friend';
    if (!this.camera) return frame;
    this.camera.fov = frame.fov;
    this.camera.position.set(...frame.position);
    this.camera.lookAt?.(frame.target[0], frame.target[1], frame.target[2]);
    this.camera.updateProjectionMatrix?.();
    return frame;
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

  /** Mette in scena un modello già costruito, con l'inquadratura giusta. */
  place(model, kind, { silhouette = false } = {}) {
    if (!this.ok) return false;
    if (this.model) { this.scene.remove(this.model); this.model = null; }
    this.applyFrame(kind);
    this.model = model || null;
    if (!this.model) return false;
    this.model.position.set(0, 0, 0);
    this.model.rotation.set?.(0, 0, 0);
    this.model.position.y = 0;
    this.silhouette = Boolean(silhouette);
    if (this.silhouette) this.paintSilhouette();
    this.scene.add(this.model);
    this.t = 0;
    // Primo frame immediato: la scheda non deve restare vuota fino al loop.
    this.update(0);
    return true;
  }

  /**
   * Mostra l'avatar di un amico. Con `silhouette` il modello resta nero e
   * senza luci, così un amico non liberato si vede solo come profilo.
   * Restituisce false se il visore è spento.
   */
  showFriend(character, { silhouette = false } = {}) {
    if (!this.ok || !character?.name) return false;
    let model = null;
    try {
      model = buildFriendAvatar(character.name, character.color, weaponFor(character.name));
    } catch {
      return false;
    }
    return this.place(model, 'friend', { silhouette });
  }

  /**
   * Mostra un boss della gabbia. Il modello è quello che si combatte in campo
   * (`buildBossModel` in models.js), quindi la scheda non può mostrare un boss
   * diverso da quello che il giocatore ha davanti: stesso tipo, stesso colore,
   * stessa arma in mano.
   */
  showBoss(boss) {
    if (!this.ok || !boss?.name) return false;
    let model = null;
    try {
      model = buildBossModel(boss);
    } catch {
      return false;
    }
    return this.place(model, 'boss');
  }

  /** Mostra un cimelio della raccolta, con lo stesso trattamento dei bloccati. */
  showRelic(item, { silhouette = false } = {}) {
    if (!this.ok || !item) return false;
    let model = null;
    try {
      model = buildRelicModel(item);
    } catch {
      return false;
    }
    return this.place(model, 'relic', { silhouette });
  }

  /** Nome storico: la raccolta amici chiamava così il suo show. */
  show(character, options) {
    return this.showFriend(character, options);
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
    const bob = (VIEWER_FRAMES[this.kind] || VIEWER_FRAMES.friend).bob;
    this.model.position.y = Math.sin(this.t * 1.6) * bob;
    if (!this.width || !this.height) this.resize(this.canvas?.clientWidth || 240, this.canvas?.clientHeight || 260);
    // Un disegno che fallisce non deve fermare il loop del gioco: il visore si
    // spegne e il prossimo pannello prova a ricostruirlo.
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
