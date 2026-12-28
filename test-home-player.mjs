// Il player in alto nella home: due tracce, play/stop, avanti, barra cliccabile
// e titolo che scorre sotto, accanto all'icona dell'audio.
//
// Qui non c'è browser né audio: la coda è quella dell'OST, il tempo arriva da
// `tick` e i comandi chiamano callback. Il DOM dei pulsanti è finto, come negli
// altri test dei pannelli, così il montaggio e lo stato della barra si provano
// davvero e non solo leggendo il testo.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import {
  HOME_PLAYER_MODE, HOME_MARQUEE, homeMarqueeSeconds, homeTitle, homePlayerView, createHomePlayer,
} from './src/home-player.js';
import { MENU_TRACKS, OST_GROUPS } from './src/ost.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));

/* ---------- le due tracce della home ---------- */

test('la home ha due tracce, le sue, con una durata vera', () => {
  assert.equal(MENU_TRACKS.length, 2);
  assert.deepEqual(MENU_TRACKS.map((track) => track.id), ['home', 'home-remix']);
  assert.equal(MENU_TRACKS[0].name, 'Tema della home');
  assert.ok(MENU_TRACKS[1].name.includes('remix'), 'la seconda è il remix');
  for (const track of MENU_TRACKS) {
    assert.ok(track.seconds > 20, `durata assurda per ${track.id}: ${track.seconds}`);
    assert.ok(track.bpm >= 60 && track.bpm <= 200, `tempo assurdo per ${track.id}`);
  }
  // Sono le stesse del catalogo, gruppo «menu»: una sola verità, non due.
  assert.deepEqual(MENU_TRACKS.map((track) => track.id), OST_GROUPS[0].tracks.map((track) => track.id));
  assert.equal(MENU_TRACKS[0].group, 'menu');
});

test('il player della home gira in tondo e non ha altri modi', () => {
  assert.equal(HOME_PLAYER_MODE, 'single');
  const player = createHomePlayer({ onPlay: () => {}, onStop: () => {}, onSeek: () => {} });
  player.play(0);
  // Venticinque secondi su un tema di ottantasette: il cursore resta dentro,
  // il giro invece si è spostato di venticinque.
  for (let i = 0; i < 25; i += 1) player.tick(1);
  assert.ok(player.progress().elapsed > 24.5, 'il tempo non avanza');
  // In loop singolo nessun giro finisce: la traccia resta quella.
  assert.equal(player.current().id, 'home');
  assert.equal(player.progress().pass, 1);
});

/* ---------- il titolo che scorre ---------- */

test('la durata dello scorrimento cresce col titolo, con un minimo e un massimo', () => {
  assert.equal(homeTitle(null), 'Nessun brano');
  assert.equal(homeTitle(MENU_TRACKS[1]), MENU_TRACKS[1].name);
  const short = homeMarqueeSeconds('Tema della home');
  const long = homeMarqueeSeconds(MENU_TRACKS[1].name);
  assert.ok(short >= HOME_MARQUEE.minSeconds, `sotto il minimo: ${short}`);
  assert.ok(long > short, 'un titolo lungo deve scorrere più lento');
  assert.ok(long <= HOME_MARQUEE.maxSeconds, `sopra il massimo: ${long}`);
  // Un testo lunghissimo non fa durare il giro mezz'ora, uno vuoto non fa zero.
  assert.equal(homeMarqueeSeconds('x'.repeat(400)), HOME_MARQUEE.maxSeconds);
  assert.equal(homeMarqueeSeconds(''), HOME_MARQUEE.minSeconds);
  assert.ok(Number.isFinite(homeMarqueeSeconds(null)));
  // Gli spazi in mezzo non contano come caratteri: due titoli uguali scorrono
  // uguale anche se uno è scritto con spazi doppi.
  assert.equal(homeMarqueeSeconds('Tema   della    home'), homeMarqueeSeconds('Tema della home'));
});

/* ---------- trasporto: play/stop, avanti, spostamento ---------- */

function harness(options = {}) {
  const calls = [];
  const player = createHomePlayer({
    ...options,
    onPlay: (track) => calls.push(['play', track.id]),
    onStop: () => calls.push(['stop']),
    onSeek: (track, seconds) => calls.push(['seek', track.id, Number(seconds.toFixed(3))]),
  });
  return { player, calls };
}

test('il pulsante avvia e ferma, senza passare dalla pausa', () => {
  const { player, calls } = harness();
  assert.equal(player.state.playing, false);
  player.toggle();
  assert.equal(player.state.playing, true);
  assert.equal(player.progress().paused, false);
  player.toggle();
  assert.equal(player.state.playing, false, 'il secondo clic ferma');
  assert.deepEqual(calls, [['play', 'home'], ['stop']]);
});

test('avanti è ciclico: dal tema al remix e poi di nuovo al tema', () => {
  const { player, calls } = harness();
  player.next();
  assert.equal(player.current().id, 'home');
  player.next();
  assert.equal(player.current().id, 'home-remix', 'il secondo avanti passa al remix');
  player.next();
  assert.equal(player.current().id, 'home', 'dopo il remix si torna al tema');
  assert.deepEqual(calls.map((call) => call[1]), ['home', 'home-remix', 'home']);
});

test('la barra sposta dentro il giro della traccia corrente', () => {
  const { player, calls } = harness();
  player.play(0);
  player.seekRatio(0.5);
  const half = player.progress().duration / 2;
  assert.ok(Math.abs(player.state.elapsed - half) < 0.06, `elapsed ${player.state.elapsed} contro ${half}`);
  assert.equal(calls.at(-1)[0], 'seek');
  assert.equal(calls.at(-1)[1], 'home');
  // Il fondo del giro non si supera: a durata piena il loop ripartirebbe.
  player.seekRatio(1);
  assert.ok(player.state.elapsed <= player.progress().duration, 'il cursore è uscito dal giro');
  // Da fermo non c'è niente da spostare e nessun secondo da mandare in giro.
  player.stop();
  const before = calls.length;
  player.seekRatio(0.25);
  assert.equal(calls.length, before, 'la barra ferma ha spostato lo stesso');
});

test('il tempo avanza solo quando suona, e il cursore lo segue', () => {
  const { player } = harness();
  player.tick(1);
  assert.equal(player.progress().elapsed, 0, 'fermo non consuma tempo');
  player.play(0);
  player.tick(2);
  const first = player.progress();
  assert.ok(first.elapsed > 1.9, 'con il play il tempo avanza');
  assert.ok(first.ratio > 0 && first.ratio < 0.1, `rapporto sbagliato: ${first.ratio}`);
});

test('il catalogo vuoto non rompe il player', () => {
  const player = createHomePlayer({ tracks: [] });
  assert.equal(player.current(), null);
  assert.equal(player.play(0), null);
  player.next();
  player.tick(1);
  player.seekRatio(0.5);
  assert.equal(player.progress().playing, false);
  assert.equal(player.view().title, 'Nessun brano');
});

/* ---------- quello che la UI disegna ---------- */

test('la vista porta titolo, orologi, rapporto e etichetta del pulsante', () => {
  const idle = homePlayerView({ playing: false, duration: 87.27, elapsed: 0 });
  assert.equal(idle.title, 'Nessun brano');
  assert.equal(idle.totalLabel, '1:27');
  assert.equal(idle.elapsedLabel, '0:00');
  assert.equal(idle.state, 'idle');
  assert.equal(idle.playLabel, 'Riproduci Nessun brano');
  assert.ok(idle.marqueeSeconds >= HOME_MARQUEE.minSeconds);

  const playing = homePlayerView(
    { id: 'home-remix', playing: true, elapsed: 44.1, duration: 44.14, ratio: 0.99 },
    { track: MENU_TRACKS[1], nextTitle: 'Tema della home' },
  );
  assert.equal(playing.title, MENU_TRACKS[1].name);
  assert.equal(playing.nextTitle, 'Tema della home');
  assert.equal(playing.state, 'playing');
  assert.equal(playing.playLabel, `Ferma ${MENU_TRACKS[1].name}`);
  assert.equal(playing.elapsedLabel, '0:44');
  // Valori storti non escono dai bordi.
  const junk = homePlayerView({ ratio: 4, elapsed: -3, duration: -1 });
  assert.equal(junk.ratio, 1);
  assert.equal(junk.elapsed, 0);
  assert.equal(junk.duration, 0);
});

test('la vista del player vero dice qual è la traccia dopo', () => {
  const { player } = harness();
  const view = player.view();
  // Da fermo non c'è una traccia corrente, ma l'avanti ha già una meta.
  assert.equal(view.title, 'Nessun brano');
  assert.equal(view.nextTitle, 'Tema della home');
  player.play(0);
  assert.equal(player.view().title, 'Tema della home');
  assert.equal(player.view().nextTitle, 'Tema della home · remix drum and bass');
  player.next();
  assert.equal(player.view().title, 'Tema della home · remix drum and bass');
  assert.equal(player.view().nextTitle, 'Tema della home', 'dal remix si torna al tema');
});

/* ---------- la pagina: barra in alto, accanto all'icona dell'audio ---------- */

test('la home ha la barra del player accanto all’icona dell’audio', () => {
  const html = read('./index.html');
  const home = html.slice(html.indexOf('<section id="home"'), html.indexOf('<div id="menu"'));
  for (const id of ['home-player', 'btn-home-play', 'btn-home-next', 'home-progress', 'home-progress-fill', 'home-progress-thumb', 'home-time', 'home-total', 'home-title', 'home-title-marquee', 'home-title-a', 'home-title-b']) {
    assert.ok(home.includes(`id="${id}"`), `manca ${id}`);
  }
  // Il player e l'icona stanno nello stesso contenitore, il player prima.
  const top = home.slice(home.indexOf('class="home-top"'), home.indexOf('</section>'));
  assert.ok(top.includes('id="home-player"'), 'il player non è nella barra in alto');
  assert.ok(top.includes('data-audio-toggle'), 'l’icona dell’audio non è nella barra in alto');
  assert.ok(top.indexOf('id="home-player"') < top.indexOf('data-audio-toggle'), 'prima il player, poi l’icona');
  // La barra è un cursore vero, non un disegno.
  const bar = home.slice(home.indexOf('id="home-progress"') - 60, home.indexOf('id="home-progress"') + 240);
  assert.ok(bar.includes('role="slider"'), 'la barra non è un cursore');
  assert.ok(bar.includes('tabindex="0"'), 'la barra non si prende da tastiera');
  assert.ok(bar.includes('aria-valuemin="0"') && bar.includes('aria-valuemax="100"'));
  // Due copie del titolo: una entra mentre l'altra esce.
  assert.ok(home.includes('id="home-title-a"') && home.includes('id="home-title-b"'));
  assert.ok(/id="home-title-b"[^>]*aria-hidden="true"/.test(home), 'la copia di servizio va nascosta ai lettori');
  // Un pulsante dentro un pulsante romperebbe l'HTML: il player non lo fa.
  assert.ok(!/<button[^>]*>[^<]*<button/.test(html), 'pulsante dentro un pulsante');
});

test('il CSS fa scorrere il titolo e spegne lo scorrimento a chi lo chiede', () => {
  const css = read('./src/style.css');
  assert.ok(css.includes('#home .home-top {'), 'manca la barra in alto della home');
  assert.ok(css.includes('.home-player-bar {'), 'manca la barra di avanzamento');
  assert.ok(css.includes('@keyframes home-player-scroll'), 'il titolo non ha il suo scorrimento');
  assert.ok(css.includes('var(--home-marquee, 12s)'), 'la durata del giro non è regolabile');
  assert.ok(css.includes('.home-player-copy { padding-right:'), 'le due copie sarebbero attaccate');
  assert.ok(/@media \(prefers-reduced-motion: reduce\) \{\s*\.home-player-marquee \{ animation: none; \}/.test(css), 'lo scorrimento ignora chi chiede meno movimento');
  assert.ok(css.includes('html.mobile-gate #home .home-top { display: none; }'), 'sul telefono il player resterebbe appeso');
  assert.ok(css.includes('.home-player-main[data-state="idle"] .hp-icon-stop { display: none; }'), 'play e stop non si alternano');
  assert.ok(css.includes('.home-player-bar[aria-disabled="true"]'), 'la barra ferma non si distingue');
});

test('il gioco aggancia i tre comandi e accende il cursore solo quando suona', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'createHomePlayer', './home-player.js'), 'manca il modulo del player');
  assert.ok(main.includes('const homePlayer = createHomePlayer({'), 'il player non è costruito');
  assert.ok(main.includes('ui.mountHomePlayer({'), 'i comandi non sono agganciati');
  assert.ok(main.includes('onToggle: () => { primeAudio(); homePlayer.toggle(); }'), 'il play non sblocca l’audio');
  assert.ok(main.includes('onNext: () => { primeAudio(); homePlayer.next(); }'), 'l’avanti non è collegato');
  assert.ok(main.includes('onSeek: (ratio) => { homePlayer.seekRatio(ratio); }'), 'la barra non sposta');
  // La home parte dal tema e lo ferma quando se ne va.
  const showHome = main.slice(main.indexOf('function showHome()'), main.indexOf('function toMenu()'));
  assert.ok(showHome.includes('homePlayer.play(0);'), 'la home non fa partire il tema');
  // clearScreens vive nella schermata delle schermate (src/main/screens.js):
  // main.js la importa e basta.
  const screens = read('./src/main/screens.js');
  const clearScreens = screens.slice(screens.indexOf('function clearScreens()'), screens.indexOf('function clearScreens()') + 900);
  assert.ok(clearScreens.includes('api.homePlayer.stop();'), 'uscendo dalla home la musica resta accesa');
  // Il cursore avanza solo se il banco retro suona: prima del primo gesto la
  // barra non deve fingere.
  assert.ok(main.includes('if (audioBridge.isPlayingMusic()) homePlayer.tick(dt);'), 'il cursore corre anche senza musica');
  assert.ok(main.includes('ui.setHomePlayerProgress(view);') && main.includes('ui.setHomePlayer(view);'), 'la barra non viene disegnata');
  // Il ponte sa dire se suona, e sa tenere la richiesta del remix.
  const bridge = read('./src/audio-bridge.js');
  assert.ok(bridge.includes('isPlayingMusic() {'), 'il ponte non dice se sta suonando');
  assert.ok(bridge.includes('wantRemix: false,'), 'la richiesta del remix si perde al caricamento');
  assert.ok(bridge.includes('} else if (this.wantRemix) {'), 'il remix non riparte al primo gesto');
});

test('la UI monta una volta sola e scrive stato, titolo e tempi', () => {
  const ui = read('./src/ui.js');
  assert.ok(ui.includes('mountHomePlayer(handlers = {})'), 'manca il montaggio del player');
  assert.ok(ui.includes("play.dataset?.homeMounted !== 'yes'"), 'il clic si accumula a ogni montaggio');
  assert.ok(ui.includes('setHomePlayer(info = {})'), 'manca lo stato del player');
  assert.ok(ui.includes('setHomePlayerProgress(info = {})'), 'manca il disegno della barra');
  // Le due barre (OST e home) usano lo stesso cursore.
  assert.ok(ui.includes('mountSeekBar(id, key, handler = null)'), 'il cursore non è condiviso');
  assert.ok(ui.includes("return this.mountSeekBar('ost-progress', 'Ost', this.ostSeekHandler);"));
  assert.ok(ui.includes("return this.mountSeekBar('home-progress', 'Home', handler);"));
  // Le due copie del titolo ricevono lo stesso testo.
  assert.ok(ui.includes("for (const id of ['home-title-a', 'home-title-b'])"), 'la seconda copia resta vuota');
  assert.ok(ui.includes("marquee.style.setProperty('--home-marquee', value)"), 'la durata non arriva al CSS');
});

/* ---------- montaggio con un DOM finto ---------- */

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
    this.style = { setProperty(name, value) { this[name] = String(value); }, getPropertyValue(name) { return this[name]; } };
    this.dataset = {}; this.parentNode = null; this.title = '';
    this.disabled = false; this.type = '';
    this._textContent = ''; this.classList = new MockClassList(this);
    this.listeners = new Map();
  }
  set textContent(value) { this._textContent = String(value); this.children = []; }
  get textContent() { return this._textContent; }
  appendChild(node) { this.children.push(node); node.parentNode = this; return node; }
  replaceChildren(...nodes) { this.children = []; this._textContent = ''; nodes.forEach((node) => this.appendChild(node)); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); if (name === 'class') this.className = String(value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  matches(selector) { return selector.startsWith('.') ? this.classList.contains(selector.slice(1)) : this.tagName.toLowerCase() === selector.toLowerCase(); }
  addEventListener(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(handler);
  }
  fire(type, event = {}) { for (const handler of this.listeners.get(type) || []) handler(event); }
  click() { this.fire('click', {}); }
  blur() { this.blurred = true; }
  setPointerCapture() {}
  getBoundingClientRect() { return this.rect || { left: 0, width: 0, top: 0, height: 0 }; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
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
const { createHomePlayer: createForUi } = await import('./src/home-player.js');

const ui = new UI();
const events = [];
const player = createForUi({
  onPlay: (track) => events.push(['play', track.id]),
  onStop: () => events.push(['stop']),
  onSeek: (track, seconds) => events.push(['seek', track.id, Number(seconds.toFixed(2))]),
});
const handlers = { toggles: 0, nexts: 0, seeks: 0 };
ui.mountHomePlayer({
  onToggle: () => { handlers.toggles += 1; player.toggle(); },
  onNext: () => { handlers.nexts += 1; player.next(); },
  onSeek: (ratio) => { handlers.seeks += 1; player.seekRatio(ratio); },
});
// Secondo montaggio: i clic non devono raddoppiare.
ui.mountHomePlayer({
  onToggle: () => { handlers.toggles += 1; player.toggle(); },
  onNext: () => { handlers.nexts += 1; player.next(); },
  onSeek: (ratio) => { handlers.seeks += 1; player.seekRatio(ratio); },
});

const playBtn = document.getElementById('btn-home-play');
const nextBtn = document.getElementById('btn-home-next');
const bar = document.getElementById('home-progress');
const fill = document.getElementById('home-progress-fill');
const thumb = document.getElementById('home-progress-thumb');
const titleA = document.getElementById('home-title-a');
const titleB = document.getElementById('home-title-b');
const marquee = document.getElementById('home-title-marquee');
const clock = document.getElementById('home-time');
const total = document.getElementById('home-total');

const paint = () => {
  const view = player.view();
  ui.setHomePlayerProgress(view);
  ui.setHomePlayer(view);
  return view;
};

test('un clic solo sul play: niente gestori doppi dopo il secondo montaggio', () => {
  playBtn.click();
  assert.equal(handlers.toggles, 1, `clic contati: ${handlers.toggles}`);
  assert.equal(player.state.playing, true);
  paint();
  assert.equal(playBtn.dataset.state, 'playing');
  assert.equal(playBtn.getAttribute('aria-label'), 'Ferma Tema della home');
  assert.equal(titleA.textContent, 'Tema della home');
  assert.equal(titleB.textContent, 'Tema della home');
  assert.ok(Number.parseFloat(marquee.style.getPropertyValue('--home-marquee')) >= HOME_MARQUEE.minSeconds);
  assert.equal(bar.getAttribute('aria-disabled'), 'false');
});

test('la barra disegna il rapporto, gli orologi e il cursore', () => {
  player.tick(30);
  paint();
  assert.equal(clock.textContent, '0:30', `orologio: ${clock.textContent}`);
  assert.equal(total.textContent, '1:27', `durata: ${total.textContent}`);
  const width = fill.style.width;
  assert.ok(/^\d+(\.\d+)?%$/.test(width), `riempimento: ${width}`);
  assert.equal(thumb.style.left, width, 'cursore e riempimento devono dire la stessa cosa');
  assert.equal(bar.getAttribute('aria-valuetext'), '0:30');
  assert.ok(Number(bar.getAttribute('aria-valuenow')) > 0);
});

test('cliccare la barra sposta la traccia, e le frecce pure', () => {
  bar.rect = { left: 0, width: 200, top: 0, height: 14 };
  const before = player.state.elapsed;
  bar.fire('pointerdown', { clientX: 150, pointerId: 1, preventDefault() {} });
  assert.equal(handlers.seeks, 1, 'il clic non è arrivato al player');
  assert.ok(player.state.elapsed > before, 'il clic non ha spostato');
  assert.equal(events.at(-1)[0], 'seek');
  // Trascinamento: il cursore segue il dito.
  bar.fire('pointermove', { clientX: 20, pointerId: 1 });
  const dragged = player.state.elapsed;
  assert.ok(dragged < player.progress().duration * 0.2, `trascinamento: ${dragged}`);
  bar.fire('pointerup', { clientX: 20, pointerId: 1 });
  // Tastiera: End va al fondo del giro, Home all'inizio.
  bar.fire('keydown', { key: 'End', preventDefault() {} });
  assert.ok(player.state.elapsed > player.progress().duration * 0.9, 'End non arriva in fondo');
  bar.fire('keydown', { key: 'Home', preventDefault() {} });
  assert.equal(player.state.elapsed, 0);
  paint();
  assert.equal(clock.textContent, '0:00');
});

test('l’avanti cambia traccia e il titolo scorre con lei', () => {
  nextBtn.click();
  assert.equal(handlers.nexts, 1);
  const view = paint();
  assert.equal(view.title, 'Tema della home · remix drum and bass');
  assert.equal(titleA.textContent, view.title);
  assert.equal(titleB.textContent, view.title);
  assert.ok(view.marqueeSeconds > homeMarqueeSeconds('Tema della home'), 'il titolo lungo non scorre più lento');
  assert.equal(nextBtn.getAttribute('aria-label'), 'Traccia successiva: Tema della home');
});

test('fermare spegne il pulsante, blocca la barra e azzera i tempi', () => {
  playBtn.click();
  assert.equal(player.state.playing, false);
  paint();
  assert.equal(playBtn.dataset.state, 'idle');
  assert.equal(playBtn.getAttribute('aria-label'), 'Riproduci Tema della home · remix drum and bass', 'il fermo si legge dal vivo');
  playBtn.click();
  assert.equal(player.state.playing, true, 'il terzo clic riparte');
  assert.equal(events.filter((event) => event[0] === 'stop').length, 1);
  player.stop();
  paint();
  assert.equal(playBtn.dataset.state, 'idle');
  assert.equal(bar.getAttribute('aria-disabled'), 'true');
  assert.equal(clock.textContent, '0:00');
});

console.log(`\n${passed} test sul player della home superati.`);
