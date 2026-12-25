import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';

import { GATE_CLASS, isMobileOs } from './src/mobile-gate.js';

const read = (path) => readAll(new URL(path, import.meta.url));

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

// User agent veri, presi dai browser che girano su quei sistemi.
const ANDROID_PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Mobile Safari/537.36';
const ANDROID_TABLET = 'Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1';
const IPAD_AS_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15';
const WINDOWS_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36';
const WINDOWS_TOUCH = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36 Edg/121.0.0.0';
const LINUX_FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:122.0) Gecko/20100101 Firefox/122.0';
const ANDROID_DESKTOP_MODE = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36';

await test('telefoni e tablet Android o iOS restano fuori dal gioco', () => {
  assert.equal(isMobileOs(ANDROID_PHONE, 5, 'Android'), true);
  assert.equal(isMobileOs(ANDROID_TABLET, 10, 'Android'), true);
  assert.equal(isMobileOs(IPHONE, 5, 'iPhone'), true);
  assert.equal(isMobileOs(IPAD_AS_MAC, 5, 'MacIntel'), true);
});

await test('un PC resta un PC, anche con il touch', () => {
  assert.equal(isMobileOs(WINDOWS_CHROME, 0, 'Win32'), false);
  assert.equal(isMobileOs(LINUX_FIREFOX, 0, 'Linux x86_64'), false);
  // Portatile touch o all-in-one: schermo tattile ma tastiera e mouse ci sono.
  assert.equal(isMobileOs(WINDOWS_TOUCH, 10, 'Win32'), false);
});

await test('lo user agent desktop non salva Android: comanda la piattaforma', () => {
  assert.equal(isMobileOs(ANDROID_DESKTOP_MODE, 5, 'Android'), true);
  assert.equal(isMobileOs(ANDROID_DESKTOP_MODE, 5, 'Linux x86_64'), false);
});

await test('Mac con touch è iPadOS, ma un browser iOS dichiarato non inganna', () => {
  assert.equal(isMobileOs(IPAD_AS_MAC, 5, 'MacIntel'), true);
  // Un solo punto di contatto non basta: è un Mac con trackpad.
  assert.equal(isMobileOs(IPAD_AS_MAC, 1, 'MacIntel'), false);
  const crios = IPAD_AS_MAC.replace('Version/17.2 ', 'CriOS/121.0.0.0 ');
  assert.equal(isMobileOs(crios, 5, 'MacIntel'), false);
});

await test('senza dati il controllo non blocca nessuno', () => {
  assert.equal(isMobileOs(), false);
  assert.equal(isMobileOs('', 0, ''), false);
  assert.equal(GATE_CLASS, 'mobile-gate');
});

await test('la pagina ha la scheda per telefono e il pad touch spento', () => {
  const html = read('./index.html');
  assert.ok(html.includes('id="mobile-gate"'), 'manca la scheda per telefono');
  assert.ok(html.includes('class="overlay hidden"'), 'la scheda deve partire nascosta');
  assert.ok(html.includes('Gioco non disponibile su mobile'), 'manca il titolo della scheda');
  assert.ok(html.includes('Serve un computer'), 'la scheda deve dire cosa serve');
  assert.ok(html.includes('toctocduck.github.io/grisbino-3d'), 'la scheda deve dire dove andare');
  // Lingua da giocatore, non da sviluppatore: la scheda non nomina tecnologie,
  // repository né pacchetti da scaricare a mano.
  const gate = html.slice(html.indexOf('id="mobile-gate"'), html.indexOf('id="home"'));
  for (const jargon of ['WebGL', 'Actions', 'repository', 'APK', 'GitHub', 'three.js', '?app=1']) {
    assert.equal(gate.includes(jargon), false, `gergo da sviluppatore nella scheda: ${jargon}`);
  }
  // Tre inviti, non uno: libro, colonna sonora con il player, introduzioni.
  assert.ok(gate.includes('id="gate-book"'), 'dal telefono il libro deve essere raggiungibile');
  assert.ok(gate.includes('id="gate-ost"'), 'dal telefono l’OST deve essere raggiungibile');
  assert.ok(gate.includes('Ascolta O.S.T.'), 'il pulsante dell’OST deve dire cosa si fa');
  // La riga vecchia era gergo da pannello («con il player»): non deve tornare.
  assert.equal(gate.includes('con il player'), false, 'la scheda è tornata a parlare di «player»');
  assert.ok(gate.includes('Le due introduzioni'), 'manca il collegamento alle introduzioni');
  assert.equal((gate.match(/<button/g) || []).length, 2, 'la scheda deve avere due pulsanti e un collegamento');
  // Il messaggio si dice una volta sola: «computer» compare in una riga, non tre.
  const repeats = (gate.match(/computer/gi) || []).length;
  assert.equal(repeats, 1, `la scheda ripete la stessa cosa ${repeats} volte`);
  assert.equal(gate.includes('Solo da computer'), false, 'il nastro ripeteva il messaggio');
  // La scheda è un manifesto, non un manuale: marchio, tre righe, due pulsanti.
  for (const piece of ['gate-mark', 'mobile-gate-lead', 'gate-addr', 'gate-actions', 'gate-btn']) {
    assert.ok(html.includes(piece), `manca il pezzo grafico della scheda: ${piece}`);
  }
  assert.equal(html.includes('mobile-gate-controls'), false, 'i comandi per esteso sono usciti dalla scheda');
  assert.equal(html.includes('mobile-gate-list'), false, 'l’elenco lungo è uscito dalla scheda');
  assert.equal(html.includes('Da Android e iOS il gioco non è utilizzabile'), false, 'il pistolotto è rimasto');
  // Niente elenchi: chi arriva da telefono legge un titolo, una riga e un invito.
  assert.equal(gate.includes('gate-facts'), false, 'la scheda non ha più elenchi di fatti');
  assert.equal((gate.match(/<li>/g) || []).length, 0, 'la scheda è tornata a fare elenchi');
  assert.ok(gate.length < 4200, 'la scheda si sta riallungando');
  // Il pad touch resta in pagina per la modalità app (?app=1), ma parte spento:
  // sul sito la classe touch-ui non viene mai messa su <html>.
  assert.ok(html.includes('id="touch-controls"'), 'manca il pad touch della modalità app');
  const css = read('./src/style.css');
  const rule = css.slice(css.indexOf('#touch-controls {'), css.indexOf('}', css.indexOf('#touch-controls {')));
  assert.ok(rule.includes('display: none'), 'il pad deve partire spento');
  assert.ok(css.includes('html.touch-ui #touch-controls { display: block; }'), 'manca l’accensione in modalità app');
  for (const gone of ['touch-only', 'desktop-only', 'mobile-web-app-capable', 'apple-mobile-web-app-capable']) {
    assert.equal(html.includes(gone), false, `riferimento mobile ancora in pagina: ${gone}`);
  }
  // I comandi del controller restano, ma in src/commands.js: la scheda per
  // telefono non è più il posto dove si leggono.
  const commands = read('./src/commands.js');
  assert.ok(commands.includes("id: 'controller'"), 'i comandi del controller restano');
  assert.ok(html.includes('id="commands-body"'), 'la finestra dei comandi c’è');
});

await test('senza modalità app la pausa mostra tre gruppi, senza touch', async () => {
  const commands = await import('./src/commands.js');
  assert.deepEqual(commands.commandGroups().map((group) => group.id), ['desktop', 'controller', 'menu']);
});

await test('il sito carica il doorman, non direttamente il gioco', () => {
  const html = read('./index.html');
  assert.ok(html.includes('src="/src/boot.js"'), 'index.html deve puntare a boot.js');
  assert.equal(html.includes('/src/main.js'), false, 'main.js non si importa più da index.html');
  const boot = read('./src/boot.js');
  assert.ok(boot.includes("import { GATE_CLASS, isMobileOs } from './mobile-gate.js';"));
  assert.ok(boot.includes("import('./main.js')"), 'su PC il gioco parte come prima');
  assert.ok(boot.includes('classList.add(GATE_CLASS)'), 'su telefono si marca <html>');
  assert.ok(boot.includes("getElementById('mobile-gate')"), 'su telefono si scopre la scheda');
  // Sul telefono si carica la pagina dei pannelli, non il gioco.
  assert.ok(boot.includes("import('./mobile.js')"), 'dal telefono deve partire mobile.js');
  const mobile = read('./src/mobile.js');
  assert.equal(mobile.includes("from './main.js'"), false, 'mobile.js non deve importare il gioco');
  assert.equal(mobile.includes('three'), false, 'mobile.js non deve nominare three');
  assert.ok(mobile.includes("import('./book.js')"), 'il libro si carica al primo clic');
  assert.ok(mobile.includes('createOstPlayer'), 'manca il player dell’OST');
  // Dal telefono lo schermo dello spettro non si costruisce e non si disegna:
  // occupava metà pannello e l'elenco restava schiacciato.
  assert.equal(mobile.includes('paintOst'), false, 'la pagina da telefono disegna ancora il visualizer');
  assert.equal(mobile.includes('OST_VIS_BARS'), false, 'la pagina da telefono chiede ancora lo spettro');
  assert.equal(mobile.includes('ost-visualizer'), false, 'la pagina da telefono importa il visualizer');
  assert.match(mobile, /openOst\(\{[\s\S]{0,700}?\}, \{ visualizer: false \}\)/, 'il pannello da telefono deve aprire senza visualizer');
  assert.ok(mobile.includes('readableProgress'), 'i capitoli devono essere tutti leggibili');
});

await test('il foglio di stile spegne menu, raccolte e canvas sotto la scheda', () => {
  const css = read('./src/style.css');
  assert.ok(css.includes('html.mobile-gate .overlay:not(#mobile-gate)'), 'il menu resterebbe visibile');
  // Libro e OST sono gli unici pannelli che sopravvivono alla scheda.
  assert.ok(css.includes('html.mobile-gate .overlay:not(#mobile-gate):not(#library):not(#ost)'), 'libro e OST sparirebbero dal telefono');
  assert.ok(css.includes('html.mobile-gate #c'), 'il canvas resterebbe visibile');
  assert.ok(css.includes('html.mobile-gate #hud'), 'l’HUD resterebbe visibile');
  assert.ok(css.includes('#mobile-gate .mobile-gate-panel'), 'manca il pannello della scheda');
  assert.ok(css.includes('#mobile-gate .gate-btn'), 'mancano i pulsanti della scheda');
  assert.ok(css.includes('#mobile-gate .gate-btn-quiet'), 'il collegamento alle introduzioni ha bisogno del suo stile');
  // L'icona dell'audio resta nei pannelli che dal telefono esistono: è l'unico
  // modo di zittire una traccia senza chiudere l'OST.
  assert.ok(css.includes('html.mobile-gate #home .audio-toggle'), 'l’icona deve sparire solo da home e hub');
  // Lo schermo del visualizer non occupa spazio sul telefono, e l'elenco non
  // ha un secondo scorrimento dentro il pannello.
  assert.match(css, /html\.mobile-gate \.ost-vis-wrap \{ display: none; \}/, 'il canvas vuoto occuperebbe ancora metà pannello');
  assert.match(css, /html\.mobile-gate \.ost-body \{ max-height: none; \}/, 'l’elenco resta con lo scorrimento interno');
  assert.equal(/html\.mobile-gate \.audio-toggle \{ display: none; \}/.test(css), false, 'l’icona sparisce anche dal tomo e dall’OST');
  assert.equal(css.includes('gate-ribbon'), false, 'il nastro che ripeteva il messaggio è rimasto nel CSS');
  assert.ok(css.includes('@keyframes gate-bob'), 'il marchio non respira');
  assert.ok(css.includes('prefers-reduced-motion: no-preference'), 'l’animazione deve spegnersi su richiesta');
  assert.equal(css.includes('.touch-only {'), false, 'la classe touch-only è rimasta nel CSS');
});

await await test('le interfacce touch leggono un flag spento, l’hardware resta rilevato', async () => {
  const device = await import('./src/device.js');
  assert.equal(device.touchUi, false, 'il sito web non deve accendere i comandi touch');
  const deviceSource = read('./src/device.js');
  assert.ok(deviceSource.includes('export const touchDevice = detectTouchDevice();'), 'il rilevamento hardware resta');
  for (const path of ['./src/input.js', './src/ui.js', './src/minigames.js']) {
    const source = read(path);
    assert.match(source, /import \{[^}]*touchUi[^}]*\} from '[^']*device\.js';/, `${path} deve leggere touchUi`);
    assert.equal(source.includes('this.touch = touchDevice;'), false, `${path} usa ancora l’hardware`);
  }
  const main = read('./src/main.js');
  assert.ok(main.includes("ui.show(ui.hud, true); ui.show(hint, true);"), 'l’HUD si accende senza pad touch');
  assert.equal(main.includes('touchControls'), false, 'main.js non conosce più il pad touch');
  assert.equal(main.includes("getElementById('touch-pause')"), false, 'i pulsanti Start e Select touch sono usciti dal sito');
});

await test('il doorman marca la pagina quando il sistema è un telefono', async () => {
  // Documento finto: serve solo a vedere se boot.js aggiunge la classe e scopre
  // la scheda senza importare main.js (che su telefono non deve nemmeno partire).
  const classes = new Set();
  const gate = { classList: { removed: false, remove(name) { if (name === 'hidden') this.removed = true; } } };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: ANDROID_PHONE, platform: 'Linux armv8l', userAgentData: { platform: 'Android' }, maxTouchPoints: 5 },
    configurable: true,
  });
  globalThis.document = {
    documentElement: { classList: { add: (name) => classes.add(name) } },
    getElementById: (id) => (id === 'mobile-gate' ? gate : null),
  };
  const booted = await import('./src/boot.js?mobile=1');
  assert.equal(booted.mobile, true, 'boot.js deve riconoscere il telefono');
  assert.ok(classes.has('mobile-gate'), 'manca la classe su <html>');
  assert.equal(gate.classList.removed, true, 'la scheda è rimasta nascosta');
  // boot.js importa mobile.js in sottofondo: si lascia finire il montaggio
  // prima di togliere il documento finto.
  await new Promise((resolve) => setTimeout(resolve, 40));
  delete globalThis.document;
  if (previous) Object.defineProperty(globalThis, 'navigator', previous);
});

/* ---------- la pagina da telefono, montata su un DOM finto ---------- */
class MockNode {
  constructor(tagName = 'div', id = '') {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.className = '';
    this.classes = new Set();
    this.children = [];
    this.attributes = new Map();
    this.style = {};
    this.dataset = {};
    this.disabled = false;
    this.type = '';
    this.title = '';
    this.textContent = '';
    const classes = this.classes;
    this.classList = {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
      toggle: (name, force) => {
        const on = force === undefined ? !classes.has(name) : Boolean(force);
        if (on) classes.add(name); else classes.delete(name);
        return on;
      },
    };
  }
  appendChild(node) { this.children.push(node); node.parentNode = this; return node; }
  replaceChildren(...nodes) { this.children = []; nodes.forEach((node) => this.appendChild(node)); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  toggleAttribute(name, on) { if (on) this.attributes.set(name, ''); else this.attributes.delete(name); }
  addEventListener(type, handler) { if (!this.listeners) this.listeners = new Map(); this.listeners.set(type, handler); }
  click() { this.listeners?.get('click')?.(); }
  blur() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

function fakeDocument() {
  const nodes = new Map();
  const get = (id) => {
    if (!nodes.has(id)) nodes.set(id, new MockNode('div', id));
    return nodes.get(id);
  };
  return {
    nodes,
    getElementById: get,
    createElement: (tag) => new MockNode(tag),
    createElementNS: (namespace, tag) => new MockNode(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    visibilityState: 'visible',
    body: new MockNode('body'),
    documentElement: new MockNode('html'),
  };
}

await test('la pagina da telefono monta libro e OST senza avviare il gioco', async () => {
  globalThis.document = fakeDocument();
  const mobile = await import('./src/mobile.js?mount=1');
  const { OST_TRACKS } = await import('./src/ost.js');
  assert.ok(mobile.ostPlayer, 'manca il player dell’OST');
  assert.equal(mobile.ostPlayer.state.mode, 'once', 'il player parte da «una volta»');
  assert.equal(mobile.ostPlayer.progress().playing, false, 'niente deve suonare da solo');

  // Il tomo: la scheda si spegne e il pannello si accende.
  const gate = document.getElementById('mobile-gate');
  const library = document.getElementById('library');
  const ost = document.getElementById('ost');
  gate.classList.remove('hidden');
  document.getElementById('gate-book').click();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.ok(gate.classList.contains('hidden'), 'la scheda resta sopra al libro');
  assert.equal(library.classList.contains('hidden'), false, 'il libro non si è aperto');

  // L'OST: elenco costruito dal catalogo, player collegato, scheda spenta.
  document.getElementById('btn-library-close').click();
  assert.equal(library.classList.contains('hidden'), true, 'il libro non si è chiuso');
  assert.equal(gate.classList.contains('hidden'), false, 'la scheda non è tornata');
  document.getElementById('gate-ost').click();
  assert.equal(ost.classList.contains('hidden'), false, 'l’OST non si è aperto');
  const body = document.getElementById('ost-body');
  const rows = [];
  const walk = (node) => {
    if (node.className === 'ost-row') rows.push(node);
    node.children?.forEach(walk);
  };
  body.children.forEach(walk);
  assert.equal(rows.length, OST_TRACKS.length, `righe dell’OST: ${rows.length}`);
  assert.equal(document.getElementById('ost-modes').children.length, 5, 'mancano i modi di ripetizione');

  // Chiudere l'OST ferma tutto e riporta la scheda.
  document.getElementById('btn-ost-close').click();
  assert.equal(ost.classList.contains('hidden'), true, 'l’OST non si è chiuso');
  assert.equal(gate.classList.contains('hidden'), false, 'la scheda non è tornata dopo l’OST');
  delete globalThis.document;
});

console.log(`\n${passed} test sul blocco da telefono superati.`);
