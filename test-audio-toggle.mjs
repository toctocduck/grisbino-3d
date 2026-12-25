// L'icona dell'audio nelle schermate ferme: un pulsante in home, uno nell'hub e
// uno nel tomo, tutti con lo stesso disegno e lo stesso stato. Il test usa un
// DOM finto come gli altri test dei pannelli, quindi non serve un browser.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';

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

const buttons = [new MockElement('button'), new MockElement('button'), new MockElement('button')];
buttons.forEach((button, index) => { button.dataset.audioMounted = undefined; button.className = 'audio-toggle'; button.audioIndex = index; });

const elements = new Map();
globalThis.document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, new MockElement('div'));
    return elements.get(id);
  },
  createElement(tag) { return new MockElement(tag); },
  createElementNS(namespace, tag) { return new MockElement(tag); },
  querySelectorAll(selector) { return selector === '[data-audio-toggle]' ? buttons : []; },
  activeElement: null,
};

const { UI } = await import('./src/ui.js');
const ui = new UI();
const read = (path) => readAll(new URL(path, import.meta.url));

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

test('il disegno arriva nel pulsante, una volta sola', () => {
  assert.equal(ui.mountAudioToggles(), 3, 'tre pulsanti montati');
  for (const button of buttons) {
    assert.equal(button.children.length, 1, 'un solo figlio: l’icona');
    const icon = button.children[0];
    assert.equal(icon.tagName, 'SVG');
    assert.equal(icon.getAttribute('viewBox'), '0 0 24 24');
    assert.equal(icon.getAttribute('aria-hidden'), 'true', 'l’icona non si legge due volte');
    const classes = icon.children.map((child) => child.className);
    assert.deepEqual(classes, ['audio-body', 'audio-wave audio-wave-near', 'audio-wave audio-wave-far', 'audio-slash']);
  }
  // Una seconda passata non raddoppia niente e non riaggancia il clic.
  assert.equal(ui.mountAudioToggles(), 3);
  for (const button of buttons) assert.equal(button.children.length, 1);
});

test('il clic chiama la stessa funzione del tasto M', () => {
  let calls = 0;
  ui.onAudio = () => { calls++; };
  buttons.forEach((button) => button.click());
  assert.equal(calls, 3, 'uno per pulsante');
  assert.ok(buttons.every((button) => button.blurred), 'il fuoco torna al gioco dopo il clic');
});

test('spento: classe, aria-pressed ed etichetta su tutti e tre', () => {
  assert.equal(ui.setAudioMuted(true), false, 'restituisce se l’audio è acceso');
  for (const button of buttons) {
    assert.ok(button.classList.contains('is-muted'), 'la classe che spegne le onde nel CSS');
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    assert.equal(button.getAttribute('aria-label'), 'Audio spento, premi per accendere');
    assert.equal(button.title, 'Audio spento, premi per accendere');
  }
  assert.equal(ui.audioMuted, true);
});

test('acceso: torna com’era, senza restare bloccato su spento', () => {
  assert.equal(ui.setAudioMuted(false), true);
  for (const button of buttons) {
    assert.ok(!button.classList.contains('is-muted'));
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    assert.equal(button.getAttribute('aria-label'), 'Audio attivo, premi per spegnere');
  }
  assert.equal(ui.setAudioMuted(0), true, 'i valori storti valgono acceso');
  assert.equal(ui.setAudioMuted('sì'), false, 'una stringa non vuota vale spento');
  ui.setAudioMuted(false);
});

test('l’HTML ha quattro icone, una per schermata, e nessuna dentro un altro pulsante', () => {
  const html = read('./index.html');
  // Home, hub, tomo e OST: ogni schermata in cui si sente la musica ha la sua.
  assert.equal((html.match(/data-audio-toggle/g) || []).length, 4);
  assert.equal((html.match(/class="audio-toggle"/g) || []).length, 4);
  assert.equal((html.match(/aria-pressed="false"/g) || []).length >= 3, true, 'partono dichiarate accese');
  // Home: dentro la sezione, dopo le due porte.
  const home = html.slice(html.indexOf('<section id="home"'), html.indexOf('<div id="menu"'));
  assert.ok(home.includes('data-audio-toggle'), 'la home ha la sua icona');
  assert.ok(home.indexOf('home-doors') < home.indexOf('data-audio-toggle'), 'dopo le porte, non dentro');
  // Hub: nella testata, accanto al pulsante Home.
  const hub = html.slice(html.indexOf('<div id="menu"'), html.indexOf('<div id="commands"'));
  assert.ok(hub.includes('id="btn-home"') && hub.includes('data-audio-toggle'));
  assert.ok(hub.indexOf('id="btn-home"') < hub.indexOf('data-audio-toggle'), 'a destra del pulsante Home');
  // Tomo: nella testata del libro, prima della chiusura.
  const library = html.slice(html.indexOf('<div id="library"'), html.indexOf('<div id="waves"'));
  assert.ok(library.includes('data-audio-toggle'));
  assert.ok(library.indexOf('data-audio-toggle') < library.indexOf('btn-library-close'), 'prima di Chiudi');
  assert.ok(library.indexOf('library-intro-link') < library.indexOf('data-audio-toggle'), 'dopo il collegamento alle introduzioni');
  // OST: nella testata del pannello, prima della chiusura, così si spegne
  // l'audio mentre una traccia suona.
  const ost = html.slice(html.indexOf('<div id="ost"'), html.indexOf('<div id="saves"'));
  assert.ok(ost.includes('data-audio-toggle'), 'manca l icona dell audio nell OST');
  assert.ok(ost.indexOf('data-audio-toggle') < ost.indexOf('btn-ost-close'), 'nell OST l icona va prima di Chiudi');
  // Mai annidato in un altro pulsante: <button> dentro <button> è HTML rotto.
  assert.ok(!/<button[^>]*>[^<]*<button/.test(html), 'nessun pulsante dentro un pulsante');
});

test('il gioco aggancia le icone e le tiene allineate al motore audio', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes('ui.onAudio = () => toggleMute();'), 'il clic passa dalla stessa funzione del tasto M');
  assert.ok(main.includes('ui.mountAudioToggles();'), 'le icone si montano all’avvio');
  assert.ok(main.includes('ui.setAudioMuted(audio.muted);'), 'e partono con lo stato vero del motore');
  const toggle = main.slice(main.indexOf('function toggleMute()'), main.indexOf('function toggleMute()') + 460);
  assert.ok(toggle.includes('ui.setAudioMuted(muted);'), 'tasto M e clic aggiornano gli stessi pulsanti');
  assert.ok(main.includes("if (event.code === 'KeyM' && !event.repeat) toggleMute();"), 'il tasto M resta il padrone');
});

test('il CSS distingue acceso e spento e nasconde la croce quand’è acceso', () => {
  const css = read('./src/style.css');
  assert.ok(css.includes('.audio-toggle {'), 'esiste lo stile del pulsante');
  assert.ok(css.includes('min-width: 44px'), '44 pixel: si prende col dito e col mouse');
  assert.ok(css.includes('.audio-toggle:not(.is-muted) .audio-slash { display: none; }'), 'acceso: niente croce');
  assert.ok(css.includes('.audio-toggle.is-muted .audio-wave { display: none; }'), 'spento: niente onde');
  assert.ok(css.includes('.audio-toggle.is-muted {'), 'spento: fondo scuro');
  // Sulla home l'icona non è più sola nell'angolo: divide la barra in alto con
  // il player della musica, e l'ancora è il contenitore.
  assert.ok(css.includes('#home .home-top {\n  position: absolute;'), 'sulla home la barra in alto sta nell’angolo');
  assert.ok(css.includes('#home .home-top .audio-toggle { position: static; }'), 'dentro la barra l’icona non si sposta da sola');
  assert.ok(css.includes('.hub-hero .audio-toggle'), 'nell’hub sta nella testata');
  assert.ok(css.includes('.collection-head .audio-toggle'), 'nel tomo sta nella testata del libro');
  // Sul telefono restano il tomo e l'OST: lì l'icona serve, perché è l'unico
  // modo di zittire una traccia senza chiudere il pannello. Home e hub no.
  assert.ok(css.includes('html.mobile-gate #home .audio-toggle'), 'sulla scheda dei telefoni la home si nasconde');
  assert.ok(css.includes('html.mobile-gate #menu .audio-toggle'), 'sulla scheda dei telefoni l’hub si nasconde');
  assert.equal(css.includes('html.mobile-gate .audio-toggle { display: none; }'), false, 'l’icona sparisce anche dal tomo e dall’OST');
});

console.log(`\n${passed} test sull'icona dell'audio superati.`);
