// Schermata di caricamento: cinque secondi davanti a un modello che gira.
//
// Tre cose succedono qui, e nessuna è decorativa:
// 1. la barra dice a che punto è il caricamento e non arriva mai al 100% prima
//    del tempo minimo, quindi non lampeggia;
// 2. un consiglio utile, scelto in base al livello che sta per cominciare,
//    spiega un tasto o una regola con parole da ragazzino (src/loading-tips.js);
// 3. un modello vero del gioco (amico, nemico, cimelio) ruota al centro, alto
//    il 75% dello schermo, con uno zoom lento di più o meno il 5% (Skyrim,
//    Fallout: quel respiro lento che fa sembrare la sala d'attesa un posto).
//
// Il livello vero parte solo alla fine dei cinque secondi: `onReady` viene
// chiamato quando la barra è piena, non prima, così la cutscene non scorre
// dietro l'overlay. La schermata ha un suo renderer, piccolo (320x180): è un
// contesto WebGL in più, creato una volta e riusato, perché il canvas del gioco
// sta sotto i pannelli e non si può mostrare mentre l'overlay è opaco.
//
// La matematica dell'inquadratura e della barra è in funzioni pure, così i test
// girano senza browser e senza WebGL.

import * as THREE from 'three';

/** Tempo minimo a schermo. Sotto i cinque secondi non si chiude. */
export const LOADING_MIN_MS = 5000;
/** Quanto deve essere alto il modello: 75% dell'altezza dello schermo. */
export const LOADING_HEIGHT = 0.75;
/** Ampiezza dello zoom lento, in più o in meno: cinque per cento. */
export const LOADING_ZOOM = 0.05;
/** Un giro di zoom completo in circa venti secondi: si nota, non disturba. */
export const LOADING_ZOOM_PERIOD = 20;
/** Campo visivo della camera della vetrina: stretto, da ritratto. */
export const LOADING_FOV = 38;
/** Velocità di rotazione: un giro ogni undici secondi circa. */
export const LOADING_SPIN = 2 * Math.PI / 11;
/** Risoluzione di partenza della vetrina: la stessa dei minigiochi e del palco. */
export const LOADING_WIDTH = 320;
export const LOADING_HEIGHT_PX = 180;
/**
 * Quanti pixel disegna la vetrina, in tutto. Pochi di proposito: il modello è
 * piatto e sfaccettato, e una tele piccola ingrandita dal CSS resta coerente
 * col resto del gioco. La forma della tele segue quella dello schermo, così il
 * modello non si stira su finestre larghe o alte.
 */
export const LOADING_PIXELS = LOADING_WIDTH * LOADING_HEIGHT_PX;
/** Durata della dissolvenza in uscita, in millisecondi. */
export const LOADING_FADE_MS = 260;

/** Le righe della barra: dicono che cosa sta succedendo, senza mentire. */
export const LOADING_STEPS = Object.freeze([
  Object.freeze({ at: 0, label: 'Preparo le isole' }),
  Object.freeze({ at: 0.34, label: 'Porto gli amici in gabbia' }),
  Object.freeze({ at: 0.66, label: 'Accendo la musica' }),
  Object.freeze({ at: 0.9, label: 'Quasi pronti' }),
]);

/** Distanza a cui un modello alto `height` occupa `fraction` dello schermo. */
export function frameDistance(height, fovDeg = LOADING_FOV, fraction = LOADING_HEIGHT) {
  const tall = Math.max(0.0001, Number(height) || 0.0001);
  const cover = Math.min(0.99, Math.max(0.05, Number(fraction) || LOADING_HEIGHT));
  const tan = Math.tan(((Number(fovDeg) || LOADING_FOV) * Math.PI) / 360);
  return tall / (2 * cover * tan);
}

/** Che frazione dello schermo occupa il modello a una certa distanza. */
export function frameFraction(height, distance, fovDeg = LOADING_FOV) {
  const tall = Math.max(0, Number(height) || 0);
  const far = Math.max(0.0001, Number(distance) || 0.0001);
  const tan = Math.tan(((Number(fovDeg) || LOADING_FOV) * Math.PI) / 360);
  return tall / (2 * far * tan);
}

/** Rotazione del modello, in radianti, sempre dentro un giro. */
export function spinAt(seconds) {
  const time = Math.max(0, Number(seconds) || 0);
  const full = 2 * Math.PI;
  return (time * LOADING_SPIN) % full;
}

/** Fattore di zoom della camera: sta in [0.95, 1.05]. */
export function zoomAt(seconds) {
  const time = Math.max(0, Number(seconds) || 0);
  const wave = Math.sin((time / LOADING_ZOOM_PERIOD) * 2 * Math.PI);
  return 1 + LOADING_ZOOM * wave;
}

/**
 * Avanzamento della barra: 0 all'inizio, 1 solo al tempo minimo. La curva è
 * più rapida all'inizio (il lavoro grosso è il primo) e si assesta alla fine.
 */
export function loadingProgress(elapsedMs, minMs = LOADING_MIN_MS) {
  const total = Math.max(1, Number(minMs) || LOADING_MIN_MS);
  const done = Math.min(1, Math.max(0, (Number(elapsedMs) || 0) / total));
  const curved = 1 - (1 - done) ** 1.6;
  return Math.min(1, Math.round(curved * 1000) / 1000);
}

/** La riga di testo sotto la barra, per un avanzamento qualsiasi. */
export function loadingStep(progress) {
  const value = Math.min(1, Math.max(0, Number(progress) || 0));
  let label = LOADING_STEPS[0].label;
  for (const step of LOADING_STEPS) if (value >= step.at) label = step.label;
  return label;
}

/**
 * Le misure della tele di disegno per un certo rapporto d'aspetto: stesso
 * numero di pixel, forma dello schermo. Serve a non stirare il modello.
 */
export function stageSize(aspect = 16 / 9, pixels = LOADING_PIXELS) {
  const ratio = Math.min(3.4, Math.max(0.55, Number(aspect) || 16 / 9));
  const total = Math.max(9000, Number(pixels) || LOADING_PIXELS);
  const tall = Math.round(Math.sqrt(total / ratio));
  const wide = Math.round(tall * ratio);
  return { width: Math.max(2, wide), height: Math.max(2, tall) };
}

/** Il tempo corrente, in millisecondi, con la fonte più precisa disponibile. */
function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') return performance.now();
  return Date.now();
}

/**
 * La schermata. Non solleva mai: se il DOM o WebGL mancano, `play` risponde
 * false e chi chiama parte lo stesso, senza attesa.
 */
export class LoadingScreen {
  constructor(options = {}) {
    this.doc = options.doc || (typeof document !== 'undefined' ? document : null);
    this.width = Number(options.width) || LOADING_WIDTH;
    this.height = Number(options.height) || LOADING_HEIGHT_PX;
    this.onReady = null;
    this.openedAt = 0;
    this.ready = false;
    this.open = false;
    this.minMs = LOADING_MIN_MS;
    this.now = options.now || nowMs;
    this.raf = null;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.model = null;
    this.exhibit = null;
    this.tip = null;
    this.failed = false;
    this.rafCount = 0;
    this.el = null;
    this.parts = {};
  }

  /** Aggancia gli elementi della pagina. Restituisce false se il markup manca. */
  attach() {
    const doc = this.doc;
    if (!doc || typeof doc.getElementById !== 'function') return false;
    this.el = doc.getElementById('loading');
    if (!this.el) return false;
    this.parts = {
      canvas: doc.getElementById('loading-canvas'),
      percent: doc.getElementById('loading-percent'),
      fill: doc.getElementById('loading-bar-fill'),
      step: doc.getElementById('loading-step'),
      tipTitle: doc.getElementById('loading-tip-title'),
      tipLine: doc.getElementById('loading-tip-line'),
      tipKeys: doc.getElementById('loading-tip-keys'),
      caption: doc.getElementById('loading-caption'),
      label: doc.getElementById('loading-label'),
    };
    return true;
  }

  isOpen() {
    return this.open === true;
  }

  /** Il consiglio a schermo, per i test. */
  tipShown() {
    return this.tip;
  }

  /** Il soggetto a schermo, per i test. */
  exhibitShown() {
    return this.exhibit;
  }

  /**
   * Apre la schermata. `onReady` viene chiamato una volta sola, quando il tempo
   * minimo è passato; subito dopo la schermata si chiude da sola.
   */
  play({ tip = null, exhibit = null, minMs = LOADING_MIN_MS, onReady = null } = {}) {
    if (this.open) return false;
    if (!this.el && !this.attach()) return false;
    this.open = true;
    this.ready = false;
    this.failed = false;
    this.minMs = Math.max(0, Number(minMs) || 0);
    this.onReady = typeof onReady === 'function' ? onReady : null;
    this.openedAt = this.now();
    this.tip = tip || null;
    this.exhibit = exhibit || null;
    this.el.classList.remove('hidden', 'loading-out', 'loading-full');
    this.el.classList.add('loading-in');
    this.paintTip();
    this.paintBar(0);
    this.buildStage();
    this.schedule();
    return true;
  }

  /** Chiude senza far partire niente: serve a chi torna al menu. */
  cancel() {
    if (!this.open) return false;
    this.open = false;
    this.ready = true;
    this.onReady = null;
    this.stopLoop();
    this.teardown();
    if (this.el) this.el.classList.add('hidden');
    return true;
  }

  /**
   * Chiude con la dissolvenza. Il modello se ne va subito (la memoria non
   * aspetta l'animazione), l'overlay si nasconde a dissolvenza finita.
   */
  end() {
    if (!this.open) return false;
    this.open = false;
    this.stopLoop();
    this.clearModel();
    this.scene = null;
    this.camera = null;
    this.exhibit = null;
    this.tip = null;
    const el = this.el;
    if (el) {
      el.classList.remove('loading-in', 'loading-full');
      el.classList.add('loading-out');
      const hide = () => {
        // Se nel frattempo è ripartito un caricamento, questo non lo nasconde.
        if (!this.open && el === this.el) el.classList.add('hidden');
        el.classList.remove('loading-out');
      };
      if (typeof setTimeout === 'function') setTimeout(hide, LOADING_FADE_MS);
      else hide();
    }
    return true;
  }

  /** Scrive il consiglio: titolo, riga, tasti. */
  paintTip() {
    const { tipTitle, tipLine, tipKeys } = this.parts;
    if (!tipTitle) return;
    const tip = this.tip || {};
    tipTitle.textContent = tip.title || 'Preparati';
    if (tipLine) tipLine.textContent = tip.line || '';
    if (tipKeys) {
      const keys = Array.isArray(tip.keys) ? tip.keys : [];
      tipKeys.textContent = keys.length ? `Tasti: ${keys.join(' + ')}` : '';
      tipKeys.classList.toggle('hidden', keys.length === 0);
    }
  }

  /** Aggiorna barra, percentuale e riga di stato. */
  paintBar(progress) {
    const value = Math.min(1, Math.max(0, Number(progress) || 0));
    const { fill, percent, step } = this.parts;
    if (fill) fill.style.width = `${(value * 100).toFixed(1)}%`;
    if (percent) percent.textContent = `${Math.round(value * 100)}%`;
    if (step) step.textContent = loadingStep(value);
  }

  /**
   * Camera, luci e modello. Se three non ha Box3 (o il contesto WebGL non
   * arriva), la vetrina resta senza modello e la schermata funziona lo stesso.
   */
  /** Il rapporto d'aspetto dello schermo: la tele lo segue. */
  aspect() {
    const canvas = this.parts.canvas;
    try {
      const box = canvas?.getBoundingClientRect?.();
      if (box && box.width > 8 && box.height > 8) return box.width / box.height;
      if (typeof window !== 'undefined' && window.innerWidth > 8 && window.innerHeight > 8) {
        return window.innerWidth / window.innerHeight;
      }
    } catch (error) {
      return 16 / 9;
    }
    return 16 / 9;
  }

  buildStage() {
    if (!this.parts.canvas) return false;
    const size = stageSize(this.aspect());
    this.width = size.width;
    this.height = size.height;
    try {
      if (!this.renderer) {
        this.renderer = new THREE.WebGLRenderer({ canvas: this.parts.canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
        this.renderer.setPixelRatio(1);
      }
      this.renderer.setSize(this.width, this.height, false);
    } catch (error) {
      this.failed = true;
      this.renderer = null;
      if (this.el) this.el.classList.add('loading-flat');
      return false;
    }
    this.scene = new THREE.Scene();
    const mood = this.exhibit?.mood || { background: 0x141226, accent: 0xffd23a };
    this.scene.background = new THREE.Color(mood.background);
    this.camera = new THREE.PerspectiveCamera(LOADING_FOV, this.width / this.height, 0.1, 80);
    const sky = new THREE.HemisphereLight(0xffffff, mood.background, 0.95);
    const key = new THREE.DirectionalLight(0xffffff, 1.25);
    key.position.set(2.4, 3.2, 3.6);
    const rim = new THREE.DirectionalLight(mood.accent, 0.75);
    rim.position.set(-3, 1.4, -2.4);
    this.scene.add(sky, key, rim);
    this.buildModel();
    this.paintCaption();
    return true;
  }

  /** Il modello scelto, centrato sull'origine e inquadrato al 75%. */
  buildModel() {
    this.clearModel();
    const exhibit = this.exhibit;
    if (!exhibit || typeof exhibit.build !== 'function') return null;
    let model = null;
    try {
      model = exhibit.build();
    } catch (error) {
      this.failed = true;
      return null;
    }
    if (!model) return null;
    const group = new THREE.Group();
    group.add(model);
    let height = Number(exhibit.height) || 1;
    let centred = false;
    // Il misuratore vero: se c'è, l'inquadratura è quella giusta per il modello.
    if (typeof THREE.Box3 === 'function') {
      try {
        const box = new THREE.Box3().setFromObject(model);
        const size = typeof box.getSize === 'function' ? box.getSize(new THREE.Vector3()) : null;
        if (size && size.y > 0.001 && Number.isFinite(size.y)) {
          height = size.y;
          model.position.x -= (box.min.x + box.max.x) / 2;
          model.position.y -= (box.min.y + box.max.y) / 2;
          model.position.z -= (box.min.z + box.max.z) / 2;
          centred = true;
        }
      } catch (error) {
        centred = false;
      }
    }
    // Senza misura, i modelli nascono con la base a zero: si alza di mezza altezza.
    if (!centred) model.position.y -= height / 2;
    this.model = group;
    this.modelHeight = height;
    this.distance = frameDistance(height);
    this.scene.add(group);
    return group;
  }

  /** Il nome del soggetto e la sua riga di spiegazione. */
  paintCaption() {
    const { caption, label } = this.parts;
    const exhibit = this.exhibit;
    if (label) label.textContent = exhibit ? exhibit.label || exhibit.name || '' : '';
    if (caption) caption.textContent = exhibit ? exhibit.caption || '' : '';
  }

  /** Un fotogramma della vetrina: rotazione, zoom lento, disegno. */
  render(seconds) {
    if (!this.renderer || !this.scene || !this.camera) return false;
    if (this.model) this.model.rotation.y = spinAt(seconds);
    this.camera.aspect = this.width / this.height;
    this.camera.position.set(0, 0, (this.distance || frameDistance(this.modelHeight || 1)) * zoomAt(seconds));
    this.camera.lookAt?.(0, 0, 0);
    this.camera.updateProjectionMatrix?.();
    try {
      this.renderer.render(this.scene, this.camera);
    } catch (error) {
      this.failed = true;
      return false;
    }
    return true;
  }

  /** Un passo del ciclo: barra, vetrina, e alla fine `onReady`. */
  tick(now = this.now()) {
    if (!this.open) return false;
    const elapsed = Math.max(0, now - this.openedAt);
    const progress = loadingProgress(elapsed, this.minMs);
    this.paintBar(progress);
    this.render(elapsed / 1000);
    if (elapsed + 0.001 >= this.minMs) {
      this.finish();
    }
    return this.open;
  }

  /** Tempo passato, barra piena, livello: poi la schermata si chiude. */
  finish() {
    if (this.ready) return false;
    this.ready = true;
    this.paintBar(1);
    const ready = this.onReady;
    this.onReady = null;
    if (this.el) this.el.classList.add('loading-full');
    if (ready) {
      try {
        ready();
      } catch (error) {
        // Un livello che non parte non deve lasciare la schermata appesa.
        this.end();
        throw error;
      }
    }
    this.end();
    return true;
  }

  schedule() {
    const raf = typeof requestAnimationFrame === 'function'
      ? (callback) => requestAnimationFrame(callback)
      : (callback) => setTimeout(() => callback(this.now()), 16);
    this.raf = raf((stamp) => {
      this.rafCount += 1;
      const now = Number.isFinite(stamp) ? stamp : this.now();
      if (!this.tick(now)) return;
      if (this.open) this.schedule();
    });
    return this.raf;
  }

  stopLoop() {
    if (this.raf === null) return;
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
    else clearTimeout(this.raf);
    this.raf = null;
  }

  /**
   * Via il modello e le sue geometrie: la vetrina non lascia memoria dietro.
   * I materiali no: `mat()` in src/models.js li tiene in una cache condivisa con
   * il gioco e con il visore della raccolta, e liberarli qui vorrebbe dire
   * ricaricarli altrove per niente.
   */
  clearModel() {
    if (!this.model) return false;
    const tray = [];
    this.model.traverse?.((node) => { if (node.isMesh) tray.push(node); });
    if (this.scene) this.scene.remove(this.model);
    for (const mesh of tray) mesh.geometry?.dispose?.();
    this.model = null;
    return true;
  }

  /** Fine della schermata: modello liberato e overlay nascosto. */
  teardown() {
    this.clearModel();
    this.scene = null;
    this.camera = null;
    this.exhibit = null;
    this.tip = null;
    if (this.el) {
      this.el.classList.remove('loading-in', 'loading-out', 'loading-full');
      this.el.classList.add('hidden');
    }
  }
}
