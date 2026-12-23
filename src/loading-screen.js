// Schermata di caricamento: cinque secondi davanti a un modello che si muove.
//
// Tre cose succedono qui, e nessuna è decorativa:
// 1. la barra dice a che punto è il caricamento e non arriva mai al 100% prima
//    del tempo minimo, quindi non lampeggia;
// 2. un consiglio utile, scelto in base al livello che sta per cominciare,
//    spiega un tasto o una regola con parole da ragazzino (src/loading-tips.js);
// 3. un modello vero del gioco (amico, nemico, cimelio) attraversa lo spazio al
//    centro, alto il 50% dello schermo, con uno zoom lento di più o meno il 5%:
//    gira piano su se stesso e insieme si sposta, così la sala d'attesa non è
//    una statuina inchiodata al centro (Skyrim, Fallout).
//
// Il livello vero parte solo dopo la conferma: a barra piena la barra non fa
// scattare niente da sola, compare «premi un tasto per continuare» (o «tocca
// per continuare» sul telefono) e `onReady` aspetta quel gesto. Così la cutscene
// non scorre dietro l'overlay e nessuno entra in partita con un tasto già
// premuto per sbaglio. La schermata ha un suo renderer, piccolo (320x180): è un
// contesto WebGL in più, creato una volta e riusato, perché il canvas del gioco
// sta sotto i pannelli e non si può mostrare mentre l'overlay è opaco.
//
// La matematica dell'inquadratura e della barra è in funzioni pure, così i test
// girano senza browser e senza WebGL.

import * as THREE from 'three';

/** Tempo minimo a schermo. Sotto i cinque secondi non si chiude. */
export const LOADING_MIN_MS = 5000;
/** Quanto deve essere alto il modello: 50% dell'altezza dello schermo. */
export const LOADING_HEIGHT = 0.5;
/** Ampiezza dello zoom lento, in più o in meno: cinque per cento. */
export const LOADING_ZOOM = 0.05;
/** Un giro di zoom completo in circa venti secondi: si nota, non disturba. */
export const LOADING_ZOOM_PERIOD = 20;
/** Campo visivo della camera della vetrina: stretto, da ritratto. */
export const LOADING_FOV = 38;
/** Velocità di rotazione: un giro ogni undici secondi circa. */
export const LOADING_SPIN = 2 * Math.PI / 11;
/**
 * Lo spostamento lento nello spazio: tre periodi diversi e primi fra loro,
 * così il modello non ripassa due volte per lo stesso punto e non sembra su un
 * binario. Le ampiezze sono frazioni di quel che si vede a quella distanza
 * (larghezza visibile per l'asse X, altezza per la Y, distanza per la Z),
 * quindi il movimento resta lo stesso percepito su un cimelio alto sessanta
 * centimetri e su un amico alto due metri, e su uno schermo stretto il modello
 * non esce di lato.
 */
export const LOADING_DRIFT = Object.freeze({
  xPeriod: 19,
  yPeriod: 13,
  depthPeriod: 27,
  x: 0.13,
  y: 0.1,
  depth: 0.05,
});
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
  Object.freeze({ at: 0.9, label: 'Pronto' }),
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
 * Lo spostamento normalizzato del modello, in [-1, 1] per asse. Tre sinusoidi
 * con periodi primi fra loro: il movimento non torna mai uguale a se stesso
 * nello stesso istante, quindi non si vede il giro.
 */
export function driftAt(seconds) {
  const time = Math.max(0, Number(seconds) || 0);
  const wave = (period) => Math.sin((time / period) * 2 * Math.PI);
  return { x: wave(LOADING_DRIFT.xPeriod), y: wave(LOADING_DRIFT.yPeriod), z: wave(LOADING_DRIFT.depthPeriod) };
}

/**
 * Lo spostamento in unità di mondo, per un certo inquadramento. L'ampiezza
 * cresce con quel che si vede a quella distanza, quindi il modello attraversa
 * sempre la stessa porzione di schermo, che sia un cimelio o un boss, e su una
 * finestra stretta si sposta di meno in orizzontale invece di uscire di lato.
 */
export function driftOffset(seconds, distance, fovDeg = LOADING_FOV, aspect = 16 / 9) {
  const far = Math.max(0.0001, Number(distance) || 0.0001);
  const tan = Math.tan(((Number(fovDeg) || LOADING_FOV) * Math.PI) / 360);
  const ratio = Math.min(3.4, Math.max(0.4, Number(aspect) || 16 / 9));
  const tall = 2 * far * tan;
  const wide = tall * ratio;
  const drift = driftAt(seconds);
  return {
    x: drift.x * LOADING_DRIFT.x * wide,
    y: drift.y * LOADING_DRIFT.y * tall,
    z: drift.z * LOADING_DRIFT.depth * far,
  };
}

/**
 * La riga del via, scritta per il dispositivo che ce l'ha davanti: sul telefono
 * un tasto non c'è, quindi il gesto è il tocco.
 */
export function goLabel(options = {}) {
  return options.touch === true ? 'Tocca per continuare' : 'Premi un tasto per continuare';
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
    // Barra piena, in attesa del gesto che fa partire il livello.
    this.armed = false;
    this.touch = false;
    this.goHandlers = null;
    // Un pulsante già premuto all'arrivo della barra piena non vale come
    // conferma: prima va lasciato, altrimenti il tasto tenuto dal menu salta
    // l'attesa da solo.
    this.padLocked = false;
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
      go: doc.getElementById('loading-go'),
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
   * Apre la schermata. `onReady` viene chiamato una volta sola: prima il tempo
   * minimo, poi il gesto di conferma a barra piena (`go`), poi la chiusura.
   */
  play({ tip = null, exhibit = null, minMs = LOADING_MIN_MS, onReady = null, touch = false } = {}) {
    if (this.open) return false;
    if (!this.el && !this.attach()) return false;
    this.open = true;
    this.ready = false;
    this.failed = false;
    this.armed = false;
    this.touch = touch === true;
    this.minMs = Math.max(0, Number(minMs) || 0);
    this.onReady = typeof onReady === 'function' ? onReady : null;
    this.openedAt = this.now();
    this.tip = tip || null;
    this.exhibit = exhibit || null;
    this.el.classList.remove('hidden', 'loading-out', 'loading-full', 'loading-armed');
    this.el.classList.add('loading-in');
    this.paintTip();
    this.paintBar(0);
    this.paintGo(false);
    this.buildStage();
    this.schedule();
    return true;
  }

  /** Chiude senza far partire niente: serve a chi torna al menu. */
  cancel() {
    if (!this.open) return false;
    this.open = false;
    this.ready = true;
    this.armed = false;
    this.onReady = null;
    this.detachGo();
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
    this.armed = false;
    this.detachGo();
    this.stopLoop();
    this.clearModel();
    this.scene = null;
    this.camera = null;
    this.exhibit = null;
    this.tip = null;
    const el = this.el;
    if (el) {
      el.classList.remove('loading-in', 'loading-full', 'loading-armed');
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
   * La riga del via. Compare solo a barra piena: prima sarebbe una promessa che
   * il gioco non può mantenere. `paintGo(false)` la toglie.
   */
  paintGo(on, touch = this.touch) {
    const go = this.parts.go;
    if (!go) return false;
    go.textContent = on === true ? goLabel({ touch }) : '';
    // `loading-go` nasce nascosto nel markup: la classe `hidden` la governa.
    go.classList.toggle('hidden', on !== true);
    if (this.el) this.el.classList.toggle('loading-armed', on === true);
    return true;
  }

  /** Barra piena: si aspetta il gesto, senza far partire niente da soli. */
  arm() {
    if (this.armed || this.ready || !this.open) return false;
    this.armed = true;
    this.padLocked = this.padPressed();
    this.paintBar(1);
    this.paintGo(true);
    this.attachGo();
    return true;
  }

  /** È il momento della conferma? Serve ai test e a chi vuole mostrarlo. */
  isArmed() {
    return this.armed === true && this.ready !== true;
  }

  /**
   * Il gesto di conferma: tasto, tocco o pulsante del pad. Prima della conferma
   * non fa niente, quindi un tasto premuto durante i cinque secondi non salta
   * l'attesa e non fa partire il livello.
   */
  go() {
    if (!this.isArmed()) return false;
    this.armed = false;
    this.paintGo(false);
    this.detachGo();
    this.finish();
    return true;
  }

  /**
   * Ascoltatori del via. Sono agganciati solo mentre si aspetta: durante il
   * caricamento la tastiera resta al gioco, che comunque in quel momento non
   * legge niente. Il `capture` e lo `stopPropagation` servono a non lasciare il
   * tasto della conferma in coda all'input, dove diventerebbe un salto appena
   * parte il livello.
   */
  attachGo() {
    if (this.goHandlers) return false;
    const target = typeof window !== 'undefined' ? window : this.doc;
    const onKey = (event) => {
      if (!this.isArmed()) return;
      event?.preventDefault?.();
      event?.stopPropagation?.();
      this.go();
    };
    const onPointer = (event) => {
      if (!this.isArmed()) return;
      // Il tocco che conferma non deve arrivare anche ai pulsanti del pad
      // touch, che altrimenti diventerebbero un salto appena parte il livello.
      event?.preventDefault?.();
      event?.stopPropagation?.();
      this.go();
    };
    this.goHandlers = { target, onKey, onPointer };
    try {
      target?.addEventListener?.('keydown', onKey, true);
      target?.addEventListener?.('pointerdown', onPointer, true);
      this.el?.addEventListener?.('touchstart', onPointer, { passive: false });
    } catch (error) {
      // DOM senza eventi: resta il pad e il comando esplicito `go()`.
    }
    return true;
  }

  /** Via gli ascoltatori: chiusa la schermata non devono restare appesi. */
  detachGo() {
    const handlers = this.goHandlers;
    if (!handlers) return false;
    const { target, onKey, onPointer } = handlers;
    this.goHandlers = null;
    try {
      target?.removeEventListener?.('keydown', onKey, true);
      target?.removeEventListener?.('pointerdown', onPointer, true);
      this.el?.removeEventListener?.('touchstart', onPointer, { passive: false });
    } catch (error) {
      return false;
    }
    return true;
  }

  /**
   * Un pulsante del pad premuto vale come conferma, altrimenti chi gioca solo
   * col controller resterebbe fermo davanti alla barra piena. Gli assi no: uno
   * stick che deriva confermerebbe da solo senza che nessuno tocchi niente.
   */
  padPressed() {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return false;
      for (const pad of navigator.getGamepads() || []) {
        if (!pad) continue;
        for (const button of pad.buttons || []) {
          if (button && (button.pressed === true || (Number(button.value) || 0) > 0.6)) return true;
        }
      }
    } catch (error) {
      return false;
    }
    return false;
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

  /** Il modello scelto, centrato sull'origine e inquadrato al 50%. */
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

  /**
   * Un fotogramma della vetrina: rotazione, spostamento lento, zoom, disegno.
   * La camera guarda l'origine ferma, il modello attraversa lo spazio intorno a
   * lei: se si muovesse l'obiettivo il fondo non scorrerebbe e non si vedrebbe
   * nessuno spostamento, solo un rimpicciolimento.
   */
  render(seconds) {
    if (!this.renderer || !this.scene || !this.camera) return false;
    const distance = this.distance || frameDistance(this.modelHeight || 1);
    if (this.model) {
      const drift = driftOffset(seconds, distance, LOADING_FOV, this.width / this.height);
      this.model.position.set(drift.x, drift.y, drift.z);
      this.model.rotation.y = spinAt(seconds);
    }
    this.camera.aspect = this.width / this.height;
    this.camera.position.set(0, 0, distance * zoomAt(seconds));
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

  /**
   * Un passo del ciclo: barra, vetrina e, a tempo scaduto, l'attesa del gesto.
   * Il livello non parte qui: parte in `go()`, chiamata dal tasto, dal tocco o
   * dal pad. Chi non conferma resta sulla schermata, che continua ad animarsi.
   */
  tick(now = this.now()) {
    if (!this.open) return false;
    const elapsed = Math.max(0, now - this.openedAt);
    const progress = loadingProgress(elapsed, this.minMs);
    this.paintBar(progress);
    this.render(elapsed / 1000);
    if (elapsed + 0.001 >= this.minMs) {
      if (!this.armed) this.arm();
      else if (this.padLocked) {
        if (!this.padPressed()) this.padLocked = false;
      } else if (this.padPressed()) this.go();
    }
    return this.open;
  }

  /** Barra piena, livello avviato: `onReady` una volta sola, poi si chiude. */
  finish() {
    if (this.ready) return false;
    this.ready = true;
    this.armed = false;
    this.paintBar(1);
    this.paintGo(false);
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
      this.el.classList.remove('loading-in', 'loading-out', 'loading-full', 'loading-armed');
      this.el.classList.add('hidden');
    }
    this.paintGo(false);
  }
}
