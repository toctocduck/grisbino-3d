// Il palco del personaggio in evidenza: il modello vero, in piedi, che gira.
//
// Serve alla selezione del duello. I ritratti delle schede sono fermi (un
// disegno per personaggio, preso una volta); qui invece il modello si guarda da
// davanti, di tre quarti e da dietro, perché è così che si sceglie: prima la
// faccia, poi la sagoma di spalle.
//
// Le regole che questo file tiene:
// - un solo contesto WebGL, come i ritratti: il canvas nascosto del renderer è
//   uno, e la tela visibile è un canvas 2D che ne copia il disegno;
// - il modello si costruisce una volta per personaggio, non a ogni fotogramma
//   (ventiquattro al secondo con le geometrie ricostruite sarebbero uno spreco);
// - il disegno è alla densità dello schermo, con un tetto di due: su un monitor
//   normale è 1, su un pannello Retina 2, e non oltre;
// - il giro lento riparte solo dopo qualche secondo di quiete: chi sta
//   trascinando comanda lui, e il modello non gli scappa sotto le dita;
// - se WebGL manca non si disegna niente: il pannello tiene il ritratto fermo e
//   la sagoma, e la selezione funziona lo stesso.

import * as THREE from 'three';
import { buildBossModel, buildFriendAvatar } from './models.js';
import { PORTRAIT_FRAMES } from './team-portraits.js';
import { weaponFor } from './weapons.js';

/** Misura logica del palco: la stessa proporzione dei ritratti, in grande. */
export const STAGE_WIDTH = 320;
export const STAGE_HEIGHT = 400;
/** La posa di partenza, di tre quarti, come i ritratti delle schede. */
export const STAGE_BASE_YAW = 0.42;
/** Un tocco o una freccia girano di tanto. */
export const STAGE_TURN = 0.62;
/** Giro lento: radianti al secondo, e quanta quiete prima che riparta. */
export const STAGE_IDLE = 0.26;
export const STAGE_RESUME = 2.2;
/** Fotogrammi al secondo del palco: sopra i ventiquattro non si vede la differenza. */
export const STAGE_FPS = 24;

/** La densità del disegno: intera, da uno a due. Oltre il due non serve. */
function pixelRatio(value) {
  const wanted = Number(value);
  if (!Number.isFinite(wanted) || wanted <= 0) return 1;
  return Math.max(1, Math.min(2, Math.round(wanted)));
}

export class CharacterStage {
  constructor({ width = STAGE_WIDTH, height = STAGE_HEIGHT, document: doc = null, dpr = 0 } = {}) {
    this.width = Math.max(64, Math.floor(Number(width) || STAGE_WIDTH));
    this.height = Math.max(64, Math.floor(Number(height) || STAGE_HEIGHT));
    this.doc = doc;
    this.dpr = pixelRatio(dpr || (typeof devicePixelRatio === 'undefined' ? 1 : devicePixelRatio));
    this.renderer = null; this.scene = null; this.camera = null;
    this.ok = false;
    this.card = null; this.model = null; this.modelKey = '';
    this.yaw = 0; this.quiet = 0; this.acc = 0;
    this.canvas = null; this.ctx = null;
    this.paints = 0;
  }

  /** Il documento da usare: quello iniettato (test) o quello della pagina. */
  owner() {
    if (this.doc) return this.doc;
    return typeof document === 'undefined' ? null : document;
  }

  /** Renderer, scena e luci una volta sola. Idempotente. */
  ensure() {
    if (this.renderer) return this.ok;
    const doc = this.owner();
    if (!doc?.createElement) return false;
    try {
      const canvas = doc.createElement('canvas');
      canvas.width = this.width * this.dpr;
      canvas.height = this.height * this.dpr;
      this.renderer = new THREE.WebGLRenderer({
        canvas, antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power',
      });
      this.renderer.setPixelRatio?.(1);
      this.renderer.setSize?.(this.width * this.dpr, this.height * this.dpr, false);
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(PORTRAIT_FRAMES.friend.fov, this.width / this.height, 0.1, 80);
      this.scene.add(new THREE.HemisphereLight(0xfff8dc, 0x6a5a4a, 1.15));
      // Una chiave calda sul davanti e una luce fredda di riempimento dietro:
      // la faccia si legge, la schiena non sparisce nel buio quando si gira.
      const key = new THREE.DirectionalLight(0xffffff, 1.05);
      key.position.set?.(2.4, 4.2, 3.2);
      this.scene.add(key);
      const fill = new THREE.DirectionalLight(0xbfd4ff, 0.55);
      fill.position.set?.(-2.6, 2.4, -3.4);
      this.scene.add(fill);
      this.ok = true;
    } catch {
      this.renderer = null; this.scene = null; this.camera = null; this.ok = false;
    }
    return this.ok;
  }

  /**
   * Prende la tela visibile: da qui in poi il palco disegna lì dentro. La tela
   * è alla densità dello schermo, il CSS la tiene grande quanto il riquadro.
   */
  attach(canvas) {
    if (!canvas) return false;
    this.canvas = canvas;
    canvas.width = this.width * this.dpr;
    canvas.height = this.height * this.dpr;
    this.ctx = canvas.getContext?.('2d') || null;
    if (!this.ctx) { this.ok = false; return false; }
    // Il palco è pronto anche prima di sapere chi mostrare: il primo disegno
    // arriva con la prima scheda, non con il montaggio della tela.
    this.ensure();
    return Boolean(this.ctx && this.ok);
  }

  /** Il modello, uno per personaggio: cambio di scheda, cambio di modello. */
  ensureModel(card) {
    const boss = card?.boss || null;
    const key = boss ? `boss:${boss.kind || ''}:${boss.name || card?.name}` : `friend:${card?.name}`;
    if (this.model && this.modelKey === key) return this.model;
    if (this.model) { this.scene?.remove?.(this.model); this.model = null; this.modelKey = ''; }
    if (!card?.name) return null;
    let model = null;
    try {
      model = boss
        ? buildBossModel({ kind: boss.kind, name: boss.name || card.name, color: boss.color ?? card.color })
        : buildFriendAvatar(card.name, card.color, weaponFor(card.name));
    } catch {
      model = null;
    }
    if (!model) return null;
    model.position?.set?.(0, 0, 0);
    this.scene?.add?.(model);
    this.model = model; this.modelKey = key;
    return model;
  }

  /** La camera: la stessa inquadratura dei ritratti, che già tiene testa e piedi. */
  applyFrame(boss) {
    const frame = boss ? PORTRAIT_FRAMES.boss : PORTRAIT_FRAMES.friend;
    if (!this.camera) return frame;
    this.camera.fov = frame.fov;
    this.camera.position.set?.(frame.position[0], frame.position[1], frame.position[2]);
    this.camera.lookAt?.(frame.target[0], frame.target[1], frame.target[2]);
    this.camera.updateProjectionMatrix?.();
    return frame;
  }

  /** Un disegno: modello girato di `yaw`, un render, copia nella tela visibile. */
  paint() {
    if (!this.ok || !this.canvas) return null;
    const model = this.ensureModel(this.card);
    if (!model) return null;
    this.applyFrame(Boolean(this.card?.boss));
    model.rotation?.set?.(0, STAGE_BASE_YAW + this.yaw, 0);
    try {
      this.renderer.render(this.scene, this.camera);
    } catch {
      return null;
    }
    const source = this.renderer.domElement || this.renderer.canvas;
    try {
      // La copia è in source-over: il render ha lo sfondo trasparente, e i suoi
      // pixel vuoti lascerebbero intatto il disegno di prima. Senza questa
      // pulizia ogni scheda su cui passa il puntatore resta appesa sopra la
      // precedente, e il riquadro diventa un mucchio di personaggi.
      this.ctx.clearRect?.(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.drawImage(source, 0, 0, this.canvas.width, this.canvas.height);
    } catch {
      return null;
    }
    this.paints += 1;
    return this.canvas;
  }

  /**
   * Il personaggio in evidenza. Chi arriva qui ha già scelto: il giro riparte
   * da capo, in posa di tre quarti, e il modello vecchio si butta via.
   */
  show(card) {
    const name = card?.name || '';
    const boss = card?.boss || null;
    const key = boss ? `boss:${boss.kind || ''}:${boss.name || name}` : `friend:${name}`;
    const same = key === this.modelKey && this.card?.name === name;
    this.card = card || null;
    if (!same) { this.yaw = 0; this.quiet = 0; this.acc = 0; }
    if (this.canvas) return this.paint();
    return null;
  }

  /** Gira di tanto, a scatti: frecce, pulsanti, rotella. */
  turnBy(delta) {
    const step = Number(delta);
    if (!Number.isFinite(step)) return null;
    this.yaw = (this.yaw + step) % (Math.PI * 2);
    this.quiet = 0;
    return this.paint();
  }

  /**
   * Il puntatore trascina: i pixel diventano radianti. Si parte sempre
   * dall'angolo mostrato, quindi il modello non torna mai indietro di scatto.
   */
  dragBy(pixels) {
    const dx = Number(pixels);
    if (!Number.isFinite(dx)) return null;
    return this.turnBy(dx * 0.011);
  }

  /**
   * Un passo del giro lento. Torna vero solo quando ha davvero disegnato:
   * il pannello chiama questo a ogni fotogramma e il palco decide se tocca.
   */
  advance(dt) {
    if (!this.ok || !this.card) return false;
    const delta = Number(dt);
    if (!Number.isFinite(delta) || delta <= 0) return false;
    const before = this.quiet;
    this.quiet += delta;
    if (this.quiet < STAGE_RESUME) { this.acc = 0; return false; }
    // Il tempo passato ad aspettare non è tempo di giro: il primo fotogramma
    // dopo la pausa gira solo per la sua parte, senza saltare in avanti.
    this.acc += Math.max(0, this.quiet - Math.max(before, STAGE_RESUME));
    // Il confronto tollera il pelo di virgola mobile di un dt accumulato.
    if (this.acc + 1e-9 < 1 / STAGE_FPS) return false;
    const step = this.acc;
    this.acc = 0;
    this.yaw = (this.yaw + STAGE_IDLE * step) % (Math.PI * 2);
    this.paint();
    return true;
  }

  /** Butta via contesto e modello: la prossima apertura ricostruisce tutto. */
  reset() {
    if (this.model) this.scene?.remove?.(this.model);
    this.renderer?.dispose?.();
    this.renderer = null; this.scene = null; this.camera = null;
    this.model = null; this.modelKey = ''; this.card = null;
    this.yaw = 0; this.quiet = 0; this.acc = 0;
    this.ok = false;
    return false;
  }
}
