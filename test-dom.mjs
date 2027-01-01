// DOM finto per far partire src/main.js in node. Non è un test: è il palco che
// test-boot.mjs usa per eseguire il bootstrap vero. Copre quello che serve al
// gioco (nodi, classi, dataset, canvas 2D e WebGL, audio, localStorage) e
// niente di più: se il gioco tocca altro, il test lo scopre.

class FakeClassList {
  // `owner` serve a tenere allineati classList e className come nel browser: chi
  // scrive `node.className = 'a b'` deve poter chiedere `classList.contains('a')`
  // e viceversa, altrimenti i test passano per il motivo sbagliato.
  constructor(owner = null) { this.owner = owner; this.set = new Set(); }
  sync() { if (this.owner) this.owner._className = [...this.set].join(' '); }
  add(...names) { names.forEach((name) => name && this.set.add(name)); this.sync(); }
  remove(...names) { names.forEach((name) => this.set.delete(name)); this.sync(); }
  toggle(name, on) {
    const value = on === undefined ? !this.set.has(name) : Boolean(on);
    if (value) this.set.add(name); else this.set.delete(name);
    this.sync();
    return value;
  }
  contains(name) { return this.set.has(name); }
  get value() { return [...this.set].join(' '); }
  replace(from, to) { if (this.set.delete(from)) this.set.add(to); this.sync(); }
}

/**
 * Costanti WebGL che three legge quando costruisce il renderer: senza i valori
 * veri il confronto `getParameter(gl.VERSION)` riceve una funzione e il
 * costruttore lancia. Le altre diventano un numero stabile, così due letture
 * della stessa costante danno lo stesso valore.
 */
const GL_CONSTANTS = {
  VERSION: 7938, VIEWPORT: 2978, SCISSOR_BOX: 3088,
  MAX_TEXTURE_SIZE: 3379, MAX_CUBE_MAP_TEXTURE_SIZE: 34076,
  MAX_TEXTURE_IMAGE_UNITS: 34930, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 35660,
  MAX_COMBINED_TEXTURE_IMAGE_UNITS: 35661, MAX_VERTEX_ATTRIBS: 34921,
  MAX_VERTEX_UNIFORM_VECTORS: 36347, MAX_VARYING_VECTORS: 36348,
  MAX_FRAGMENT_UNIFORM_VECTORS: 36349, MAX_SAMPLES: 36183,
  MAX_UNIFORM_BUFFER_BINDINGS: 35375,
  IMPLEMENTATION_COLOR_READ_FORMAT: 35739, IMPLEMENTATION_COLOR_READ_TYPE: 35738,
  // Quanti uniform e attributi attivi: a zero three non chiede i nomi.
  ACTIVE_UNIFORMS: 35718, ACTIVE_ATTRIBUTES: 35721,
  // Compilazione e link: veri, altrimenti three legge i log e si arrende.
  COMPILE_STATUS: 35713, LINK_STATUS: 35714, VALIDATE_STATUS: 35715,
  CURRENT_PROGRAM: 35725,
};
const glConstant = (name) => {
  if (name in GL_CONSTANTS) return GL_CONSTANTS[name];
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) % 8000;
  return 0x9000 + hash;
};

/**
 * Limiti che three legge con `getParameter`: vanno dati piccoli ma veri. Con un
 * numero gonfio per tutti (4096 andava bene come segnaposto) three alloca
 * tabelle grandi quanto il limite, e un pannello finisce per mangiarsi la
 * memoria del processo.
 */
const GL_LIMITS = new Map(Object.entries({
  MAX_TEXTURE_SIZE: 2048, MAX_CUBE_MAP_TEXTURE_SIZE: 1024, MAX_RENDERBUFFER_SIZE: 2048,
  MAX_TEXTURE_IMAGE_UNITS: 16, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 4, MAX_COMBINED_TEXTURE_IMAGE_UNITS: 20,
  MAX_VERTEX_ATTRIBS: 16, MAX_VERTEX_UNIFORM_VECTORS: 256, MAX_VARYING_VECTORS: 30,
  MAX_FRAGMENT_UNIFORM_VECTORS: 256, MAX_SAMPLES: 4, MAX_UNIFORM_BUFFER_BINDINGS: 12,
  MAX_ARRAY_TEXTURE_LAYERS: 256, MAX_3D_TEXTURE_SIZE: 256, MAX_DRAW_BUFFERS: 8,
}).map(([name, value]) => [glConstant(name), value]));

/**
 * Contesto 2D: qualunque metodo è un no-op, i create* tornano un oggetto. Non
 * porta le costanti WebGL: `lineWidth` qui è un numero, mentre sul contesto GL
 * è una funzione, e i due non possono stare nello stesso finto oggetto.
 */
export function canvas2d(canvas) {
  const base = {
    canvas, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '10px sans-serif',
    globalAlpha: 1, globalCompositeOperation: 'source-over', textAlign: 'start', textBaseline: 'alphabetic',
    lineCap: 'butt', lineJoin: 'miter', miterLimit: 10, shadowBlur: 0, shadowColor: 'transparent',
    imageSmoothingEnabled: true,
  };
  return new Proxy(base, {
    get(target, key) {
      if (key in target) return target[key];
      if (typeof key === 'symbol') return undefined;
      const stub = (...args) => {
        const name = String(key);
        if (name.startsWith('create')) {
          const gradient = name === 'createLinearGradient' || name === 'createRadialGradient' || name === 'createConicGradient';
          return gradient ? { addColorStop() {} } : {};
        }
        if (name === 'getImageData') return { data: new Uint8Array(4), width: 1, height: 1 };
        if (name === 'measureText') return { width: 10 };
        if (name === 'isPointInPath' || name === 'isPointInStroke') return false;
        return undefined;
      };
      target[key] = stub;
      return stub;
    },
    set(target, key, value) { target[key] = value; return true; },
  });
}

/** Contesto WebGL: costanti vere, qualunque metodo è un no-op. */
export function glContext(canvas) {
  const base = { canvas, drawingBufferWidth: 320, drawingBufferHeight: 180 };
  return new Proxy(base, {
    get(target, key) {
      if (key in target) return target[key];
      if (typeof key === 'symbol') return undefined;
      if (/^[A-Z][A-Z0-9_]*$/.test(String(key))) return glConstant(String(key));
      const stub = (...args) => {
        const name = String(key);
        if (name.startsWith('create') || name === 'getImageData' || name === 'measureText') return { data: new Uint8Array(4), width: 10, height: 10 };
        if (name === 'getExtension') return null;
        if (name === 'getSupportedExtensions') return [];
        if (name === 'getShaderPrecisionFormat') return { precision: 23, rangeMin: 127, rangeMax: 127 };
        if (name === 'getParameter') {
          // three legge la versione come stringa e i limiti come numeri: un solo
          // valore per tutti non basta a nessuno dei due.
          const pname = Number(args[0]);
          if (pname === GL_CONSTANTS.VERSION) return 'WebGL 2.0 (finto)';
          if (pname === GL_CONSTANTS.VIEWPORT || pname === GL_CONSTANTS.SCISSOR_BOX) return [0, 0, 320, 180];
          if (pname === GL_CONSTANTS.ACTIVE_UNIFORMS || pname === GL_CONSTANTS.ACTIVE_ATTRIBUTES) return 0;
          if (GL_LIMITS.has(pname)) return GL_LIMITS.get(pname);
          return 0;
        }
        // three chiude il programma e legge i log: senza stringhe vere il
        // `.trim()` del primo disegno esplode.
        if (name === 'getProgramInfoLog' || name === 'getShaderInfoLog' || name === 'getShaderSource') return '';
        // Compilato e collegato: a three basta un sì, e così non si mette a
        // leggere i log di un programma che non esiste.
        if (name === 'getProgramParameter' || name === 'getShaderParameter') {
          const pname = Number(args[1]);
          if (pname === GL_CONSTANTS.LINK_STATUS || pname === GL_CONSTANTS.COMPILE_STATUS || pname === GL_CONSTANTS.VALIDATE_STATUS) return true;
          return 0;
        }
        if (name === 'checkFramebufferStatus') return 36053;
        if (name === 'getContextAttributes') return { alpha: true, antialias: false, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false };
        if (/^is[A-Z]/.test(name)) return false;
        return undefined;
      };
      target[key] = stub;
      return stub;
    },
    set(target, key, value) { target[key] = value; return true; },
  });
}

/**
 * Un canvas minimo per i test che provano un modulo solo: `getContext` finto e
 * gli ascoltatori che three cerca sul canvas. Serve dove montare tutto il DOM
 * sarebbe sproporzionato (test-codex, per esempio).
 */
export function fakeCanvas({ width = 320, height = 180 } = {}) {
  const canvas = {
    width, height, clientWidth: width, clientHeight: height,
    style: {}, listeners: new Map(),
    addEventListener(type, handler) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(handler);
    },
    removeEventListener(type) { this.listeners.delete(type); },
    setAttribute() {},
  };
  canvas.getContext = () => glContext(canvas);
  return canvas;
}

/**
 * Renderer finto per i visori dei pannelli: conta i disegni e accetta le
 * chiamate che il visore farebbe sul contesto vero. Serve a provare i modelli
 * senza una GPU.
 */
export function fakeRenderer() {
  const renders = [];
  return {
    renders,
    setPixelRatio() {},
    setSize() {},
    render() { renders.push(1); },
    dispose() {},
  };
}

export class FakeNode {
  constructor(tag = 'div', namespace = null) {
    this.tagName = String(tag).toUpperCase();
    this.namespace = namespace;
    this.classList = new FakeClassList(this);
    this.dataset = {};
    this.style = new Proxy({}, { get: (bag, key) => (key in bag ? bag[key] : ''), set: (bag, key, value) => { bag[key] = value; return true; } });
    this.children = [];
    this.childNodes = [];
    this.attributes = {};
    this.textContent = '';
    this.innerHTML = '';
    this.value = '';
    this.checked = false;
    this.hidden = false;
    this.disabled = false;
    this.id = '';
    this._className = '';
    this.width = 320;
    this.height = 180;
    this.clientWidth = 320;
    this.clientHeight = 180;
    this.offsetWidth = 320;
    this.offsetHeight = 180;
    this.parentNode = null;
    this.listeners = new Map();
    this.contexts = new Map();
    this.context = null;
  }
  get className() { return this._className; }
  set className(value) {
    this._className = String(value ?? '');
    this.classList.set = new Set(this._className.split(/\s+/).filter(Boolean));
  }
  getContext(kind = '2d') {
    // Un canvas ha un contesto solo, e il tipo conta: il 2D dei ritratti non è
    // il WebGL di chi disegna.
    const key = String(kind);
    if (!this.contexts.has(key)) this.contexts.set(key, key.startsWith('webgl') ? glContext(this) : canvas2d(this));
    this.context = this.contexts.get(key);
    return this.context;
  }
  get firstChild() { return this.children[0] || null; }
  appendChild(node) { node.parentNode = this; this.children.push(node); this.childNodes.push(node); return node; }
  append(...nodes) { nodes.forEach((node) => { if (node && typeof node === 'object') this.appendChild(node); }); }
  insertBefore(node) { return this.appendChild(node); }
  removeChild(node) { this.children = this.children.filter((child) => child !== node); return node; }
  replaceChildren(...nodes) { this.children = []; this.childNodes = []; this.append(...nodes); }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  querySelector(selector) { const key = `q:${selector}`; this[key] = this[key] || new FakeNode('div'); return this[key]; }
  querySelectorAll() { return []; }
  closest() { return null; }
  contains() { return false; }
  matches() { return false; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  removeAttribute(name) { delete this.attributes[name]; }
  hasAttribute(name) { return name in this.attributes; }
  addEventListener(type, handler) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(handler); }
  removeEventListener() {}
  dispatchEvent() { return true; }
  focus() {}
  blur() {}
  click() {}
  scrollIntoView() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 180, right: 320, bottom: 180, x: 0, y: 0 }; }
  getElementsByTagName() { return []; }
  getElementsByClassName() { return []; }
  animate() { return { cancel() {}, finished: Promise.resolve() }; }
  setPointerCapture() {}
  releasePointerCapture() {}
  toDataURL() { return 'data:,'; }
}

let queue = [];

/** Un fotogramma per chiamata: il test decide quanti e quando. */
export function runFrames(count = 1, now = 16) {
  for (let i = 0; i < count; i += 1) {
    const pending = queue;
    queue = [];
    for (const callback of pending) callback(now + i * 16);
  }
  return queue.length;
}

/** Il numero di fotogrammi prenotati e non ancora eseguiti. */
export function pendingFrames() { return queue.length; }

export function install() {
  const nodes = new Map();
  const documentElement = new FakeNode('html');
  const body = new FakeNode('body');
  const head = new FakeNode('head');
  const document = {
    documentElement, body, head, readyState: 'complete',
    getElementById(id) { if (!nodes.has(id)) { const node = new FakeNode('div'); node.id = id; nodes.set(id, node); } return nodes.get(id); },
    createElement(tag) { return new FakeNode(tag); },
    createElementNS(namespace, tag) { return new FakeNode(tag, namespace); },
    createTextNode(text) { const node = new FakeNode('#text'); node.textContent = text; return node; },
    querySelector() { return new FakeNode('div'); },
    querySelectorAll() { return []; },
    addEventListener() {},
    removeEventListener() {},
    get activeElement() { return body; },
  };
  const requestAnimationFrame = (callback) => { queue.push(callback); return queue.length; };
  const storage = () => {
    const bag = new Map();
    return {
      getItem: (key) => (bag.has(key) ? bag.get(key) : null),
      setItem: (key, value) => { bag.set(key, String(value)); },
      removeItem: (key) => { bag.delete(key); },
      clear: () => bag.clear(),
    };
  };
  const localStorage = storage();
  const window = {
    document,
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    getComputedStyle: () => ({ getPropertyValue: () => '', width: '320px', height: '180px' }),
    requestAnimationFrame,
    cancelAnimationFrame() {},
    location: { href: 'https://toctocduck.github.io/grisbino-3d/', search: '', hash: '', pathname: '/grisbino-3d/' },
    localStorage,
    performance: { now: () => 0 },
  };
  const audioNode = () => new Proxy({}, {
    get: (target, key) => (key in target ? target[key] : () => audioNode()),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  class AudioContextStub {
    constructor() {
      this.currentTime = 0;
      this.sampleRate = 44100;
      this.state = 'running';
      this.destination = audioNode();
      this.listener = audioNode();
    }
    createGain() { return audioNode(); }
    createOscillator() { return audioNode(); }
    createBufferSource() { return audioNode(); }
    createBiquadFilter() { return audioNode(); }
    createDynamicsCompressor() { return audioNode(); }
    createAnalyser() { return audioNode(); }
    createBuffer() { return { getChannelData: () => new Float32Array(64), duration: 1, length: 64, numberOfChannels: 1 }; }
    decodeAudioData() { return Promise.resolve({ duration: 1, getChannelData: () => new Float32Array(64), numberOfChannels: 1, length: 64 }); }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
  }
  class ImageStub extends FakeNode {
    constructor() { super('img'); this.src = ''; this.onload = null; this.complete = true; this.naturalWidth = 64; this.naturalHeight = 64; }
  }
  class AudioStub extends FakeNode {
    constructor(src) { super('audio'); this.src = src; this.volume = 1; this.currentTime = 0; this.duration = 10; this.paused = true; }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
    load() {}
  }
  Object.assign(globalThis, {
    window, self: window, document, requestAnimationFrame, cancelAnimationFrame() {},
    localStorage, sessionStorage: localStorage,
    location: window.location, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720,
    matchMedia: window.matchMedia, getComputedStyle: window.getComputedStyle,
    AudioContext: AudioContextStub, webkitAudioContext: AudioContextStub,
    HTMLElement: FakeNode, HTMLCanvasElement: FakeNode, Element: FakeNode, Node: FakeNode,
    Image: ImageStub, Audio: AudioStub,
    addEventListener() {}, removeEventListener() {},
    alert() {},
    fetch: () => Promise.reject(new Error('rete assente nel test')),
  });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      maxTouchPoints: 0,
      platform: 'MacIntel',
      language: 'it-IT',
      languages: ['it-IT'],
    },
  });
  queue = [];
  return { document, window };
}
