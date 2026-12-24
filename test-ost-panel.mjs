// Il pannello OST con un DOM finto: le sessantotto righe si costruiscono
// davvero, il clic chiama il gestore giusto e la traccia in riproduzione si
// accende. Serve a scoprire un errore di runtime che la sola lettura del testo
// non vede: qui non c'è browser, quindi il DOM è finto come negli altri test
// dei pannelli.

import assert from 'node:assert/strict';

class MockClassList {
  constructor(element) { this.element = element; }
  values() { return new Set(this.element.className.split(/\s+/).filter(Boolean)); }
  write(values) { this.element.className = [...values].join(' '); }
  add(...names) { const values = this.values(); names.forEach((name) => values.add(name)); this.write(values); }
  remove(...names) { const values = this.values(); names.forEach((name) => values.delete(name)); this.write(values); }
  contains(name) { return this.values().has(name); }
  toggle(name, force) {
    const values = this.values();
    const enabled = force === undefined ? !values.has(name) : Boolean(force);
    if (enabled) values.add(name); else values.delete(name);
    this.write(values);
    return enabled;
  }
}

class MockElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.className = ''; this.children = []; this.attributes = new Map();
    this.style = {}; this.dataset = {}; this.parentNode = null; this.title = '';
    this.disabled = false; this.type = '';
    this._textContent = ''; this.classList = new MockClassList(this);
  }
  set textContent(value) { this._textContent = String(value); this.children = []; }
  get textContent() { return this._textContent; }
  appendChild(node) { this.children.push(node); node.parentNode = this; return node; }
  replaceChildren(...nodes) { this.children = []; this._textContent = ''; nodes.forEach((node) => this.appendChild(node)); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); if (name === 'class') this.className = String(value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  matches(selector) { return selector.startsWith('.') ? this.classList.contains(selector.slice(1)) : this.tagName.toLowerCase() === selector.toLowerCase(); }
  addEventListener(type, handler) { if (!this.listeners) this.listeners = new Map(); this.listeners.set(type, handler); }
  click() { this.listeners?.get('click')?.(); }
  blur() { this.blurred = true; }
  querySelector(selector) {
    for (const child of this.children) {
      if (child.matches(selector)) return child;
      const nested = child.querySelector(selector);
      if (nested) return nested;
    }
    return null;
  }
  querySelectorAll(selector) {
    const found = [];
    for (const child of this.children) {
      if (child.matches(selector)) found.push(child);
      found.push(...child.querySelectorAll(selector));
    }
    return found;
  }
}

const elements = new Map();
globalThis.document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, new MockElement('div'));
    return elements.get(id);
  },
  createElement(tag) { return new MockElement(tag); },
  createElementNS(namespace, tag) { return new MockElement(tag); },
  querySelectorAll() { return []; },
  body: new MockElement('body'),
  activeElement: null,
};

const { UI } = await import('./src/ui.js');
const { OST_GROUPS, OST_TRACKS, ostTrack } = await import('./src/ost.js');

const ui = new UI();
const body = document.getElementById('ost-body');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

test('il pannello costruisce una riga per traccia e una sezione per gruppo', () => {
  const tracks = ui.renderOst({ onPlay: () => {} });
  assert.equal(tracks.length, OST_TRACKS.length);
  const rows = body.querySelectorAll('.ost-row');
  assert.equal(rows.length, OST_TRACKS.length, `righe disegnate: ${rows.length}`);
  const sections = body.querySelectorAll('.ost-group');
  assert.equal(sections.length, OST_GROUPS.length);
  assert.ok(sections[0].querySelector('.ost-group-note'), 'la nota del gruppo non è stata scritta');
  // Ogni riga porta il nome della traccia e il dettaglio, non solo l'id.
  const first = rows[0];
  assert.equal(first.dataset.ostId, OST_TRACKS[0].id);
  assert.ok(first.querySelector('b').textContent.includes(OST_TRACKS[0].name), 'manca il nome nella riga');
  assert.ok(first.querySelector('small').textContent.length > 8, 'manca il dettaglio nella riga');
});

test('il clic su una riga chiede al gioco di suonare quella traccia', () => {
  const played = [];
  ui.renderOst({ onPlay: (track) => played.push(track.id) });
  const rows = body.querySelectorAll('.ost-row');
  rows[0].click();
  rows[rows.length - 1].click();
  assert.deepEqual(played, [OST_TRACKS[0].id, OST_TRACKS[OST_TRACKS.length - 1].id]);
});

test('la traccia in riproduzione accende la riga, il titolo e il pulsante Ferma', () => {
  ui.renderOst({ onPlay: () => {} });
  const stop = document.getElementById('btn-ost-stop');
  const now = document.getElementById('ost-now');
  const meta = document.getElementById('ost-now-meta');
  const target = ostTrack('chart-ma');
  ui.setOstPlaying('chart-ma');
  const rows = body.querySelectorAll('.ost-row');
  const lit = rows.filter((row) => row.classList.contains('playing'));
  assert.equal(lit.length, 1, `righe accese: ${lit.length}`);
  assert.equal(lit[0].dataset.ostId, 'chart-ma');
  assert.equal(now.textContent, target.name);
  assert.ok(meta.textContent.includes('Marie Antoine'), `dettaglio assente: ${meta.textContent}`);
  assert.equal(stop.disabled, false, 'Ferma deve accendersi con la traccia');

  ui.setOstPlaying(null);
  assert.equal(rows.filter((row) => row.classList.contains('playing')).length, 0, 'la riga è rimasta accesa');
  assert.equal(now.textContent, 'Niente in riproduzione');
  assert.equal(stop.disabled, true, 'Ferma deve rispegnersi');
});

test('un id sconosciuto non accende niente e non rompe il pannello', () => {
  ui.renderOst({ onPlay: () => {} });
  assert.equal(ui.setOstPlaying('non-esiste'), null);
  assert.equal(ui.ostPlayingId, null);
  assert.equal(document.getElementById('btn-ost-stop').disabled, true);
});

test('openOst apre il pannello, dipinge e non pretende il canvas', () => {
  document.getElementById('ost').className = 'overlay hidden';
  ui.openOst({ onPlay: () => {}, onStop: () => {} });
  assert.ok(!document.getElementById('ost').classList.contains('hidden'), 'il pannello è rimasto chiuso');
  // Il DOM finto non ha getContext: il visualizer non esiste e il disegno è null.
  assert.equal(ui.ensureOstVisualizer(), null);
  assert.equal(ui.paintOst(null, 1 / 60), null);
});

test('la riga di stato sotto i comandi si può scrivere e svuotare', () => {
  ui.setOstNote('il banco retro sta caricando');
  assert.equal(document.getElementById('ost-note').textContent, 'il banco retro sta caricando');
  ui.setOstNote('');
  assert.equal(document.getElementById('ost-note').textContent, '');
});

test('l elenco non si costruisce una seconda volta con le righe vecchie', () => {
  ui.renderOst({ onPlay: () => {} });
  ui.renderOst({ onPlay: () => {} });
  assert.equal(body.querySelectorAll('.ost-row').length, OST_TRACKS.length, 'le righe si sono duplicate');
});

console.log(`\n${passed} test del pannello OST passati`);
