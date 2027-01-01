// Il pannello OST con un DOM finto: le righe si costruiscono davvero, il clic
// chiama il gestore giusto, i cinque modi di ripetizione si disegnano e il
// trasporto a simboli arriva ai gestori. Serve a scoprire un errore di runtime
// che la sola lettura del testo non vede: qui non c'è browser, quindi il DOM è
// finto come negli altri test dei pannelli.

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
  getBoundingClientRect() { return this.rect || { left: 0, width: 0, top: 0, height: 0 }; }
  fire(type, event = {}) { return this.listeners?.get(type)?.(event); }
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
// Il documento finto registra i gestori globali: servono a provare che Esc e
// lo scorrimento chiudono il fumetto della nota.
const docListeners = new Map();
globalThis.document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, new MockElement('div'));
    return elements.get(id);
  },
  createElement(tag) { return new MockElement(tag); },
  createElementNS(namespace, tag) { return new MockElement(tag); },
  querySelectorAll() { return []; },
  addEventListener(type, handler) { docListeners.set(type, handler); },
  removeEventListener(type) { docListeners.delete(type); },
  body: new MockElement('body'),
  activeElement: null,
};
function fireDocument(type, event = {}) {
  assert.ok(docListeners.has(type), `nessun gestore «${type}» sul documento`);
  docListeners.get(type)(event);
}
// La finestra finta è quella di un telefono stretto: il fumetto deve starci.
const winListeners = new Map();
globalThis.window = {
  innerWidth: 390,
  innerHeight: 780,
  addEventListener(type, handler) { winListeners.set(type, handler); },
  removeEventListener(type) { winListeners.delete(type); },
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

test('la traccia in riproduzione accende la riga, il titolo e il fermo', () => {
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

test('openOst con visualizer false non costruisce lo schermo dello spettro', () => {
  let built = 0;
  const real = ui.ensureOstVisualizer.bind(ui);
  ui.ensureOstVisualizer = () => { built += 1; return real(); };
  // Il telefono passa l'opzione: il canvas non deve nemmeno nascere.
  ui.openOst({ onPlay: () => {} }, { visualizer: false });
  assert.equal(built, 0, 'da telefono il visualizer viene costruito lo stesso');
  // Il desktop non passa niente e lo schermo si costruisce come prima.
  ui.openOst({ onPlay: () => {} });
  assert.equal(built, 1, 'il desktop ha perso lo schermo dello spettro');
  ui.ensureOstVisualizer = real;
});

test('la barra è un cursore: clic, trascinamento e frecce spostano la traccia', () => {
  const seeks = [];
  const bar = document.getElementById('ost-progress');
  bar.rect = { left: 100, width: 200, top: 0, height: 10 };
  ui.openOst({ onPlay: () => {}, onSeek: (ratio) => seeks.push(ratio) }, { visualizer: false });
  // Da fermo il cursore non risponde: non c'è niente da spostare.
  ui.setOstProgress({ ratio: 0, playing: false, mode: 'once' });
  bar.fire('pointerdown', { clientX: 200, pointerId: 1, preventDefault() {} });
  assert.deepEqual(seeks, [], 'da fermo il clic non deve spostare la traccia');
  // Con la traccia in riproduzione il clic a metà barra vale metà traccia.
  ui.setOstProgress({ ratio: 0.2, elapsed: 2, duration: 10, playing: true, pass: 1, passes: 1, mode: 'once' });
  assert.equal(bar.getAttribute('aria-disabled'), 'false');
  bar.fire('pointerdown', { clientX: 200, pointerId: 1, preventDefault() {} });
  assert.deepEqual(seeks, [0.5]);
  bar.fire('pointermove', { clientX: 300 });
  assert.equal(seeks.at(-1), 1, 'il trascinamento deve seguire il dito');
  bar.fire('pointerup', { clientX: 150 });
  assert.equal(seeks.length, 3);
  assert.equal(seeks.at(-1), 0.25, 'il rilascio chiude sul punto esatto');
  // Rilasciato il tasto, il movimento non sposta più.
  bar.fire('pointermove', { clientX: 120 });
  assert.equal(seeks.length, 3, 'il trascinamento è rimasto attaccato');
  // Tastiera: cinque punti per freccia, gli estremi su Home ed End.
  ui.setOstProgress({ ratio: 0.4, elapsed: 4, duration: 10, playing: true, pass: 1, passes: 1, mode: 'once' });
  bar.fire('keydown', { key: 'ArrowRight', preventDefault() {} });
  assert.equal(seeks.at(-1), 0.45);
  bar.fire('keydown', { key: 'Home', preventDefault() {} });
  assert.equal(seeks.at(-1), 0);
  bar.fire('keydown', { key: 'End', preventDefault() {} });
  assert.equal(seeks.at(-1), 1);
  bar.fire('keydown', { key: 'a', preventDefault() {} });
  assert.equal(seeks.at(-1), 1, 'un tasto qualsiasi non deve spostare');
});

test('il cursore segue il rapporto e lo legge anche chi usa un lettore di schermo', () => {
  ui.setOstProgress({ ratio: 0.5, elapsed: 5, duration: 10, playing: true, pass: 1, passes: 1, mode: 'once' });
  assert.equal(document.getElementById('ost-progress-thumb').style.left, '50.00%');
  assert.equal(document.getElementById('ost-progress').getAttribute('aria-valuenow'), '50');
  assert.equal(document.getElementById('ost-progress').getAttribute('aria-valuetext'), '0:05');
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

test('i cinque modi di ripetizione sono pulsanti con un premuto solo', () => {
  ui.renderOst({ onPlay: () => {} });
  const host = document.getElementById('ost-modes');
  const modes = host.querySelectorAll('.ost-mode');
  assert.equal(modes.length, 5, `pulsanti modalità: ${modes.length}`);
  assert.deepEqual(modes.map((button) => button.dataset.ostMode), ['once', 'sequence', 'single', 'all', 'shuffle']);
  assert.ok(modes.every((button) => button.textContent.length > 3), 'manca il testo del pulsante');
  assert.ok(modes.every((button) => button.getAttribute('aria-label').includes(':')), 'manca la spiegazione accessibile');
  const pressed = modes.filter((button) => button.getAttribute('aria-pressed') === 'true');
  assert.equal(pressed.length, 1, `modalità premute: ${pressed.length}`);
  assert.equal(pressed[0].dataset.ostMode, 'once', 'la modalità di serie non è «una volta»');
  assert.ok(pressed[0].classList.contains('active'));
});

test('il clic su un modo lo segnala e setOstMode sposta il premuto', () => {
  const chosen = [];
  ui.renderOst({ onPlay: () => {}, onMode: (id) => chosen.push(id) });
  const host = document.getElementById('ost-modes');
  host.querySelectorAll('.ost-mode')[2].click();
  assert.deepEqual(chosen, ['single'], 'il clic non arriva al gestore');
  assert.equal(ui.setOstMode('single'), 'single');
  const modes = host.querySelectorAll('.ost-mode');
  const pressed = modes.filter((button) => button.getAttribute('aria-pressed') === 'true');
  assert.equal(pressed.length, 1);
  assert.equal(pressed[0].dataset.ostMode, 'single');
  // Un id sconosciuto torna alla modalità di serie senza lasciare due premuti.
  assert.equal(ui.setOstMode('non-esiste'), 'once');
  const after = host.querySelectorAll('.ost-mode').filter((button) => button.getAttribute('aria-pressed') === 'true');
  assert.equal(after.length, 1);
  assert.equal(after[0].dataset.ostMode, 'once');
});

test('la modalità scelta si spiega nella riga di stato', () => {
  ui.renderOst({ onPlay: () => {} });
  const note = document.getElementById('ost-note');
  // Su un telefono il `title` del pulsante non si legge mai: la regola della
  // modalità deve stare a schermo, altrimenti i cinque nomi non dicono niente.
  ui.setOstModeNote('all');
  assert.ok(note.textContent.startsWith('Sequenza continua:'), `riga di stato: ${note.textContent}`);
  assert.ok(note.textContent.includes('riparte dalla prima'), 'manca la regola della modalità');
  ui.setOstModeNote('single');
  assert.ok(note.textContent.includes('senza fine'), 'la riga di stato non è cambiata');
  ui.setOstNote('');
});

test('i quattro comandi del trasporto chiamano i gestori', () => {
  const calls = [];
  ui.renderOst({
    onPlay: () => {},
    onPrev: () => calls.push('prev'),
    onNext: () => calls.push('next'),
    onToggle: () => calls.push('toggle'),
    onStop: () => calls.push('stop'),
  });
  document.getElementById('btn-ost-prev').onclick();
  document.getElementById('btn-ost-play').onclick();
  document.getElementById('btn-ost-stop').onclick();
  document.getElementById('btn-ost-next').onclick();
  assert.deepEqual(calls, ['prev', 'toggle', 'stop', 'next']);
});

test('la barra scrive rapporto, tempi e giro, e il play mostra lo stato', () => {
  ui.renderOst({ onPlay: () => {} });
  const fill = document.getElementById('ost-progress-fill');
  const bar = document.getElementById('ost-progress');
  const play = document.getElementById('btn-ost-play');
  const pass = document.getElementById('ost-pass');

  ui.setOstProgress({ ratio: 0.25, elapsed: 11, duration: 44.14, playing: true, pass: 1, passes: 1, mode: 'once' });
  assert.equal(fill.style.width, '25.00%');
  assert.equal(bar.getAttribute('aria-valuenow'), '25');
  assert.equal(document.getElementById('ost-time').textContent, '0:11');
  assert.equal(document.getElementById('ost-total').textContent, '0:44');
  assert.equal(pass.textContent, 'Un giro', 'un giro solo non si annuncia come ripetizione');
  assert.equal(play.dataset.state, 'playing');
  assert.equal(play.getAttribute('aria-label'), 'Metti in pausa');
  assert.equal(bar.classList.contains('fading'), false, 'la barra non ha più lo stato di sfumatura');

  ui.setOstProgress({ ratio: 1, elapsed: 44.14, duration: 44.14, playing: true, pause: false, paused: true, pass: 1, passes: 1, mode: 'once' });
  assert.equal(fill.style.width, '100.00%');
  assert.equal(bar.getAttribute('aria-valuenow'), '100');
  assert.equal(pass.textContent, 'In pausa');
  assert.equal(play.dataset.state, 'paused');
  assert.equal(play.getAttribute('aria-label'), 'Riprendi');

  ui.setOstProgress({ ratio: 0.5, elapsed: 5, duration: 10, playing: true, mode: 'single', pass: 7, passes: 2 });
  assert.equal(pass.textContent, 'Giro 7, senza fine', 'il loop singolo non dichiara di non finire');

  ui.setOstProgress({ ratio: 0, playing: false, mode: 'once' });
  assert.equal(pass.textContent, 'Fermo');
  assert.equal(play.dataset.state, 'idle');
  assert.equal(play.getAttribute('aria-label'), 'Riproduci');
});

test('aprire il pannello azzera la barra e riporta il play a fermo', () => {
  ui.setOstProgress({ ratio: 0.7, elapsed: 30, duration: 44, playing: true });
  assert.equal(document.getElementById('btn-ost-play').dataset.state, 'playing');
  ui.openOst({ onPlay: () => {}, onStop: () => {} });
  assert.equal(document.getElementById('btn-ost-play').dataset.state, 'idle');
  assert.equal(document.getElementById('ost-progress-fill').style.width, '0.00%');
  assert.equal(document.getElementById('ost-progress').getAttribute('aria-valuenow'), '0');
});

test('solo le tracce con descrizione hanno il pulsante «i», accanto alla riga', () => {
  ui.renderOst({ onPlay: () => {} });
  const noted = OST_TRACKS.filter((track) => track.note);
  assert.ok(noted.length >= 15, `tracce con nota: ${noted.length}`);
  const infoButtons = body.querySelectorAll('.ost-info');
  assert.equal(infoButtons.length, noted.length, `pulsanti «i»: ${infoButtons.length}`);
  // Il pulsante sta nello stesso contenitore della riga, non dentro la riga:
  // un pulsante dentro un pulsante non si preme.
  for (const button of infoButtons) {
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.textContent, 'i');
    const item = button.parentNode;
    assert.ok(item.classList.contains('ost-item'), 'il pulsante non ha il contenitore');
    assert.equal(item.children.length, 2, `elementi nel contenitore: ${item.children.length}`);
    const row = item.children.find((child) => child.classList.contains('ost-row'));
    assert.ok(row && row.tagName === 'BUTTON');
    assert.equal(row.parentNode, item, 'la riga è finita dentro un pulsante');
    assert.ok(row.querySelectorAll('.ost-info').length === 0, 'il pulsante «i» è dentro la riga');
    assert.ok(row.querySelectorAll('button').length === 0, 'la riga contiene un pulsante');
  }
});

test('il pulsante «i» dichiara lo stato e a quale brano appartiene', () => {
  ui.renderOst({ onPlay: () => {} });
  const track = OST_TRACKS.find((item) => item.note);
  const info = body.querySelector(`.ost-info[data-ost-note="${track.id}"]`)
    || body.querySelectorAll('.ost-info').find((button) => button.dataset.ostNote === track.id);
  assert.ok(info, `manca il pulsante di ${track.id}`);
  assert.equal(info.getAttribute('aria-expanded'), 'false');
  assert.ok(info.getAttribute('aria-label').includes(track.name), `etichetta: ${info.getAttribute('aria-label')}`);
  assert.ok(info.title.length > 3, 'manca il suggerimento del pulsante');
});

test('il clic sull «i» apre il fumetto e non fa partire la traccia', () => {
  const played = [];
  ui.renderOst({ onPlay: (item) => played.push(item.id) });
  const track = OST_TRACKS.find((item) => item.note);
  const info = body.querySelectorAll('.ost-info').find((button) => button.dataset.ostNote === track.id);
  info.rect = { left: 300, right: 326, top: 400, bottom: 426, width: 26, height: 26 };
  info.click();
  assert.deepEqual(played, [], 'il tocco sull «i» ha fatto partire la traccia');
  const bubble = document.body.querySelector('.ost-bubble');
  assert.ok(bubble, 'il fumetto non è nato in fondo al documento');
  assert.equal(bubble.getAttribute('role'), 'tooltip');
  assert.equal(bubble.hidden, false, 'il fumetto è rimasto chiuso');
  assert.equal(bubble.textContent, track.note);
  assert.equal(info.getAttribute('aria-expanded'), 'true');
  // Un solo fumetto acceso per volta: gli altri pulsanti sono chiusi.
  const open = body.querySelectorAll('.ost-info').filter((button) => button.getAttribute('aria-expanded') === 'true');
  assert.equal(open.length, 1, `pulsanti accesi: ${open.length}`);
  // Il secondo clic chiude.
  info.click();
  assert.equal(bubble.hidden, true, 'il secondo clic non ha chiuso il fumetto');
  assert.equal(info.getAttribute('aria-expanded'), 'false');
});

test('il fumetto resta dentro la finestra, anche su un telefono stretto', () => {
  ui.renderOst({ onPlay: () => {} });
  const track = OST_TRACKS.find((item) => item.note);
  const info = body.querySelectorAll('.ost-info').find((button) => button.dataset.ostNote === track.id);
  info.rect = { left: 360, right: 386, top: 200, bottom: 226, width: 26, height: 26 };
  info.click();
  const bubble = document.body.querySelector('.ost-bubble');
  const width = Number(String(bubble.style.width).replace('px', ''));
  const left = Number(String(bubble.style.left).replace('px', ''));
  const top = Number(String(bubble.style.top).replace('px', ''));
  assert.ok(width > 180 && width <= 320, `larghezza del fumetto: ${bubble.style.width}`);
  assert.ok(left >= 0 && left + width <= 390, `fumetto fuori a destra: ${left} + ${width}`);
  assert.ok(top > 226, `il fumetto non sta sotto il pulsante: ${top}`);
  // Il fumetto non si prende il tocco: la riga sotto resta cliccabile.
  assert.equal(bubble.classList.contains('ost-bubble'), true);
});

test('il passaggio del mouse apre e chiude il fumetto, il clic lo appunta', () => {
  ui.renderOst({ onPlay: () => {} });
  const track = OST_TRACKS.find((item) => item.note);
  const info = body.querySelectorAll('.ost-info').find((button) => button.dataset.ostNote === track.id);
  info.fire('pointerenter', {});
  const node = document.body.querySelector('.ost-bubble');
  assert.ok(node, 'il fumetto non esiste');
  assert.equal(node.hidden, false, 'il passaggio del mouse non ha aperto il fumetto');
  info.fire('pointerleave', {});
  assert.equal(node.hidden, true, 'il fumetto è rimasto aperto dopo il mouse fuori');
  // Appuntato col clic, il mouse fuori non lo chiude più.
  info.click();
  info.fire('pointerleave', {});
  assert.equal(node.hidden, false, 'il fumetto appuntato si è chiuso da solo');
  // Il fumetto è uno solo per tutto il pannello: le riaperture riusano il nodo.
  assert.equal(document.body.children.length, 1, `fumetti nel documento: ${document.body.children.length}`);
  ui.hideOstNote();
  assert.equal(node.hidden, true, 'hideOstNote non ha chiuso il fumetto');
});

test('un altro «i» prende il fumetto, e un tocco fuori lo chiude', () => {
  ui.renderOst({ onPlay: () => {} });
  const noted = OST_TRACKS.filter((track) => track.note);
  const buttons = body.querySelectorAll('.ost-info');
  const first = buttons.find((button) => button.dataset.ostNote === noted[0].id);
  const second = buttons.find((button) => button.dataset.ostNote === noted[1].id);
  first.fire('pointerenter', {});
  const bubble = document.body.querySelector('.ost-bubble');
  assert.equal(bubble.textContent, noted[0].note);
  // Il fumetto appuntato su un pulsante non deve restare lì mentre il mouse ne
  // guarda un altro: prima il passaggio era ignorato e sembrava rotto.
  second.fire('pointerenter', {});
  assert.equal(bubble.textContent, noted[1].note, 'il fumetto è rimasto sul primo pulsante');
  // Su un telefono Esc non c'è: un tocco fuori dal pulsante deve chiuderlo.
  second.click();
  assert.equal(bubble.hidden, false, 'il clic non ha aperto il fumetto');
  fireDocument('pointerdown', { target: body });
  assert.equal(bubble.hidden, true, 'il tocco fuori non ha chiuso il fumetto');
  // Il tocco sul pulsante stesso non lo chiude: ci pensa il clic, che alterna.
  first.fire('pointerenter', {});
  fireDocument('pointerdown', { target: first });
  assert.equal(bubble.hidden, false, 'il tocco sul pulsante ha chiuso il fumetto');
  ui.hideOstNote();
});

test('Esc, scorrimento e ridimensionamento chiudono il fumetto', () => {
  ui.renderOst({ onPlay: () => {} });
  const track = OST_TRACKS.find((item) => item.note);
  const info = body.querySelectorAll('.ost-info').find((button) => button.dataset.ostNote === track.id);
  info.click();
  const bubble = document.body.querySelector('.ost-bubble');
  assert.equal(bubble.hidden, false);
  fireDocument('keydown', { key: 'Escape' });
  assert.equal(bubble.hidden, true, 'Esc non ha chiuso il fumetto');
  // Un tasto qualsiasi non lo chiude.
  info.click();
  fireDocument('keydown', { key: 'a' });
  assert.equal(bubble.hidden, false, 'un tasto qualsiasi ha chiuso il fumetto');
  fireDocument('scroll', {});
  assert.equal(bubble.hidden, true, 'lo scorrimento non ha chiuso il fumetto');
  info.click();
  assert.ok(winListeners.has('resize'), 'manca il gestore del ridimensionamento');
  winListeners.get('resize')({});
  assert.equal(bubble.hidden, true, 'il ridimensionamento non ha chiuso il fumetto');
});

test('la riga tiene i dati e la nota non finisce nei suggerimenti', () => {
  ui.renderOst({ onPlay: () => {} });
  for (const track of OST_TRACKS) {
    const row = body.querySelectorAll('.ost-row').find((node) => node.dataset.ostId === track.id);
    assert.ok(row, `manca la riga di ${track.id}`);
    assert.equal(row.getAttribute('aria-label'), `${track.name}. ${track.where}. Premi per suonare.`);
    assert.equal(row.title, `${track.name} · ${track.where}`);
    if (track.note) {
      assert.equal(row.getAttribute('aria-label').includes(track.note.slice(0, 24)), false, `nota nell etichetta di ${track.id}`);
      assert.equal(row.title.includes(track.note.slice(0, 24)), false, `nota nel titolo di ${track.id}`);
    }
  }
});

test('la traccia in ascolto scrive la riga di dati, non la descrizione', () => {
  ui.renderOst({ onPlay: () => {} });
  const target = OST_TRACKS.find((track) => track.note);
  const meta = document.getElementById('ost-now-meta');
  ui.setOstPlaying(target.id);
  assert.equal(meta.textContent, target.where, `riga in ascolto: ${meta.textContent}`);
  assert.equal(meta.textContent.includes(target.note.slice(0, 24)), false);
  ui.setOstPlaying(null);
});

console.log(`\n${passed} test del pannello OST passati`);
