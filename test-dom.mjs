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

/** Contesto 2D/WebGL: qualunque metodo è un no-op, i create* tornano un oggetto. */
function contextStub(canvas) {
  const base = { canvas, drawingBufferWidth: 320, drawingBufferHeight: 180, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', globalAlpha: 1, globalCompositeOperation: 'source-over' };
  return new Proxy(base, {
    get(target, key) {
      if (key in target) return target[key];
      if (typeof key === 'symbol') return undefined;
      const stub = () => {
        const name = String(key);
        if (name.startsWith('create') || name === 'getImageData' || name === 'measureText') return { data: new Uint8Array(4), width: 10, height: 10 };
        if (name === 'getExtension') return () => null;
        return undefined;
      };
      target[key] = stub;
      return stub;
    },
    set(target, key, value) { target[key] = value; return true; },
  });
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
    this.context = null;
  }
  get className() { return this._className; }
  set className(value) {
    this._className = String(value ?? '');
    this.classList.set = new Set(this._className.split(/\s+/).filter(Boolean));
  }
  getContext() { if (!this.context) this.context = contextStub(this); return this.context; }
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
    window, document, requestAnimationFrame, cancelAnimationFrame() {},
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
