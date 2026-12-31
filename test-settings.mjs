// Impostazioni: caratteri, storage e pannello.
//
// Tre cose si provano qui. La tabella dei caratteri (undici famiglie, id unici,
// pesi che esistono davvero su Google Fonts, un rapporto d'altezza per ognuna).
// Lo storage, che deve tornare al carattere di serie con qualsiasi cosa rotta.
// Il pannello, su un DOM finto: pulsanti, selezione, anteprima, href del <link>
// e le due caselle della visuale che devono restare allineate a quelle della
// pausa.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readAll, importsFrom } from './test-source.mjs';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));

const fonts = await import('./src/fonts.js');
const { DEFAULT_FONT_ID, FONTS, FONT_IDS, fontById, fontCssUrl, fontStack, fontsCssUrl } = fonts;
const { SETTINGS_KEY, loadSettings, saveSettings, saveFont, loadFont, defaultSettings } = await import('./src/settings.js');

/* ---------- il DOM finto: solo quello che serve al pannello ---------- */

class MockStyle {
  constructor() { this.properties = new Map(); this.fontFamily = ''; this.fontSizeAdjust = ''; }
  setProperty(name, value) { this.properties.set(name, String(value)); }
  getPropertyValue(name) { return this.properties.get(name) ?? ''; }
}

class MockClassList {
  constructor() { this.set = new Set(); }
  add(...names) { for (const name of names) this.set.add(name); }
  remove(...names) { for (const name of names) this.set.delete(name); }
  contains(name) { return this.set.has(name); }
  toggle(name, on) { if (on === undefined) { if (this.set.has(name)) this.set.delete(name); else this.set.add(name); return this.set.has(name); } if (on) this.set.add(name); else this.set.delete(name); return Boolean(on); }
}

class MockNode {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.style = new MockStyle();
    this.dataset = {};
    this.classList = new MockClassList();
    this.attributes = new Map();
    this.listeners = new Map();
    this.textContent = '';
    this.id = '';
  }
  get className() { return [...this.classList.set].join(' '); }
  set className(value) { this.classList.set = new Set(String(value).split(/\s+/).filter(Boolean)); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); if (name === 'id') this.id = String(value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  addEventListener(type, handler) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(handler); }
  click() { for (const handler of this.listeners.get('click') || []) handler({ type: 'click' }); }
  append(...nodes) { for (const node of nodes) this.children.push(node); }
  appendChild(node) { this.children.push(node); return node; }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  blur() {}
  querySelector() { return null; }
  querySelectorAll(selector) {
    if (selector === '.settings-font') return this.children.filter((node) => node.classList?.contains('settings-font'));
    return [];
  }
}

const nodes = new Map();
// Solo i nodi che il pannello usa davvero: il resto della pagina non serve, e
// un getElementById che inventa nodi nasconderebbe proprio il caso da provare
// (il <link> delle anteprime che si aggiunge una volta sola).
for (const id of ['font-main', 'settings', 'settings-fonts', 'settings-preview',
  'settings-preview-title', 'settings-preview-text', 'settings-preview-note']) {
  const node = new MockNode('div');
  node.id = id;
  nodes.set(id, node);
}
const head = new MockNode('head');
// Il DOM vero ritrova per id quello che è stato aggiunto all'albero: senza
// questo, il <link> delle anteprime sembrerebbe sparito a ogni chiamata.
const appendChild = MockNode.prototype.appendChild;
MockNode.prototype.appendChild = function (node) {
  const added = appendChild.call(this, node);
  if (node?.id) nodes.set(node.id, node);
  return added;
};
globalThis.document = {
  documentElement: new MockNode('html'),
  head,
  getElementById(id) { return nodes.get(id) ?? null; },
  createElement(tag) { return new MockNode(tag); },
  createElementNS(namespace, tag) { return new MockNode(tag); },
  activeElement: null,
};

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => { store.set(key, String(value)); },
  removeItem: (key) => { store.delete(key); },
};

const { UI } = await import('./src/ui.js');
const ui = new UI();

/* ---------- la tabella dei caratteri ---------- */

test('undici caratteri, ognuno con id, famiglia, pila e rapporto d\'altezza', () => {
  assert.equal(FONTS.length, 11, 'il pannello deve proporre undici famiglie');
  assert.deepEqual([...FONT_IDS], FONTS.map((font) => font.id));
  assert.equal(new Set(FONT_IDS).size, 11, 'due caratteri con lo stesso id');
  assert.ok(FONT_IDS.includes(DEFAULT_FONT_ID), 'il carattere di serie non è nell\'elenco');
  for (const font of FONTS) {
    assert.match(font.id, /^[a-z0-9]+$/, `${font.id}: id non usabile come attributo`);
    assert.ok(font.label && font.family, `${font.id} senza nome o famiglia`);
    assert.ok(fontStack(font).includes(`"${font.family}"`), `${font.id}: la pila non nomina la famiglia`);
    assert.ok(fontStack(font).includes('monospace'), `${font.id}: manca la pila di riserva`);
    assert.ok(font.adjust > 0.4 && font.adjust < 0.7, `${font.id}: rapporto d'altezza fuori scala (${font.adjust})`);
    assert.ok(font.note && font.note.length > 12, `${font.id} senza una nota che dica per cosa rende`);
  }
});

test('le richieste a Google Fonts chiedono solo i pesi che il gioco disegna', () => {
  for (const font of FONTS) {
    const url = fontCssUrl(font);
    assert.ok(url.startsWith('https://fonts.googleapis.com/css2?family='), `${font.id}: indirizzo inatteso`);
    assert.ok(url.includes('&display=swap'), `${font.id}: senza swap il testo resta invisibile mentre carica`);
    assert.equal(url.includes(' '), false, `${font.id}: gli spazi vanno codificati come +`);
    if (font.weights) {
      assert.match(font.weights, /^wght@[\d.;]+$/, `${font.id}: asse del peso scritto male`);
    }
  }
  // Press Start 2P e i caratteri decorativi hanno un solo peso: chiederne altri
  // sarebbe una richiesta che Google rifiuta, non un peso in più.
  const single = FONTS.filter((font) => !font.weights).map((font) => font.id);
  assert.ok(single.includes('pressstart') && single.includes('tiny5'), 'i caratteri a peso unico non sono dichiarati tali');
  const combined = fontsCssUrl();
  for (const font of FONTS) assert.ok(combined.includes(font.family.replace(/ /g, '+')), `l'anteprima non carica ${font.family}`);
});

test('un id sconosciuto non rompe il pannello: torna il carattere di serie', () => {
  for (const id of ['', 'inventato', null, undefined, 42, 'SILKSCREEN']) {
    assert.equal(fontById(id).id, DEFAULT_FONT_ID, `${id} non è tornato al carattere di serie`);
  }
  assert.equal(fontById('silkscreen').id, 'silkscreen', 'un id valido deve restare quello');
});

/* ---------- lo storage ---------- */

test('le impostazioni partono dal carattere di serie e restano separate dal resto', () => {
  store.clear();
  assert.deepEqual(loadSettings(), defaultSettings());
  assert.equal(loadSettings().font, DEFAULT_FONT_ID);
  assert.equal(SETTINGS_KEY, 'grisbino3d:settings');
  assert.equal(saveFont('tiny5'), 'tiny5');
  assert.equal(loadFont(), 'tiny5');
  assert.equal(JSON.parse(store.get(SETTINGS_KEY)).font, 'tiny5');
});

test('storage rotto, negato o con un carattere sparito non fermano il gioco', () => {
  store.clear();
  store.set(SETTINGS_KEY, '{ questo non è json');
  assert.equal(loadSettings().font, DEFAULT_FONT_ID, 'un file rotto deve tornare al carattere di serie');
  store.set(SETTINGS_KEY, JSON.stringify({ font: 'carattere-che-non-esiste' }));
  assert.equal(loadSettings().font, DEFAULT_FONT_ID, 'un carattere sparito deve tornare al carattere di serie');
  const denied = { getItem() { throw new Error('negato'); }, setItem() { throw new Error('pieno'); } };
  assert.equal(loadSettings(denied).font, DEFAULT_FONT_ID);
  assert.equal(saveSettings({ font: 'dynapuff' }, denied).font, 'dynapuff', 'lo stato della sessione vale anche senza storage');
  const state = saveSettings({ font: 'inventato' });
  assert.equal(state.font, DEFAULT_FONT_ID, 'non si salva un carattere che non esiste');
});

/* ---------- il pannello ---------- */

test('applicare un carattere scrive la pila su <html> e cambia il link caricato', () => {
  const root = globalThis.document.documentElement;
  const link = globalThis.document.getElementById('font-main');
  assert.equal(ui.applyFont('pressstart'), 'pressstart');
  assert.equal(root.dataset.font, 'pressstart');
  assert.ok(root.style.getPropertyValue('--font-ui').includes('Press Start 2P'), 'la variabile CSS non nomina la famiglia');
  assert.equal(Number(root.style.getPropertyValue('--font-adjust')), 0.6);
  assert.ok(String(link.getAttribute('href')).includes('family=Press+Start+2P'));
  assert.ok(String(link.getAttribute('href')).includes('display=swap'));
  // Torna al carattere di serie: l'href si riscrive, non si accumula.
  ui.applyFont(DEFAULT_FONT_ID);
  assert.equal(root.dataset.font, DEFAULT_FONT_ID);
  assert.ok(String(link.getAttribute('href')).includes('Pixelify+Sans'));
});

test('le famiglie dell\'anteprima si caricano una volta sola', () => {
  const before = head.children.length;
  const first = ui.ensurePreviewFonts();
  const second = ui.ensurePreviewFonts();
  assert.equal(head.children.length, before + 1, 'il secondo giro ha aggiunto un altro link');
  assert.equal(first, second);
  assert.equal(first.id, 'font-previews');
  assert.ok(String(first.href).includes('Jacquard+24'), 'l\'anteprima non carica tutti i caratteri');
});

test('la griglia ha un pulsante per carattere, disegnato nel carattere che propone', () => {
  const ids = ui.renderSettingsFonts('dynapuff');
  assert.equal(ids.length, 11);
  const host = globalThis.document.getElementById('settings-fonts');
  assert.equal(host.children.length, 11);
  for (const button of host.children) {
    assert.equal(button.getAttribute('role'), 'radio');
    const font = FONTS.find((entry) => entry.id === button.dataset.font);
    assert.ok(button.style.fontFamily.includes(font.family), `${button.dataset.font}: il pulsante non usa la sua pila`);
    const sample = button.children.find((node) => node.classList.contains('settings-font-sample'));
    assert.ok(sample, `${button.dataset.font}: manca il campione disegnato`);
    assert.ok(sample.style.fontFamily.includes(font.family), `${button.dataset.font}: il campione non usa la sua famiglia`);
    assert.equal(Number(sample.style.fontSizeAdjust), font.adjust, `${button.dataset.font}: il campione non ha il rapporto d'altezza della tabella`);
    const active = button.getAttribute('aria-checked') === 'true';
    assert.equal(active, button.dataset.font === 'dynapuff', 'spuntato il carattere sbagliato');
    assert.equal(button.classList.contains('active'), active);
  }
  const note = globalThis.document.getElementById('settings-preview-note');
  assert.ok(note.textContent.startsWith('DynaPuff'), 'la nota non dice cosa si sta guardando');
});

test('scegliere un carattere lo applica, lo salva e sposta la spunta', () => {
  store.clear();
  ui.renderSettingsFonts('pixelify');
  const host = globalThis.document.getElementById('settings-fonts');
  const tiny = host.children.find((node) => node.dataset.font === 'tiny5');
  tiny.click();
  assert.equal(globalThis.document.documentElement.dataset.font, 'tiny5');
  assert.equal(loadFont(), 'tiny5', 'la scelta non è stata salvata');
  assert.equal(tiny.getAttribute('aria-checked'), 'true');
  assert.ok(tiny.classList.contains('active'));
  const others = host.children.filter((node) => node.dataset.font !== 'tiny5');
  assert.equal(others.some((node) => node.classList.contains('active')), false, 'due caratteri accesi insieme');
  const preview = globalThis.document.getElementById('settings-preview-text');
  assert.ok(preview.style.fontFamily.includes('Tiny5'), 'l\'anteprima grande non segue la scelta');
});

test('aprire il pannello parte dal carattere salvato e accende la finestra', () => {
  store.set(SETTINGS_KEY, JSON.stringify({ font: 'silkscreen' }));
  assert.equal(ui.openSettings(), 'silkscreen');
  const panel = globalThis.document.getElementById('settings');
  assert.equal(panel.classList.contains('hidden'), false, 'il pannello è rimasto chiuso');
  assert.equal(ui.settings, panel, 'la UI non conosce il nodo del pannello');
  const host = globalThis.document.getElementById('settings-fonts');
  assert.equal(host.children.filter((node) => node.getAttribute('aria-checked') === 'true').length, 1);
});

/* ---------- la pagina e i collegamenti ---------- */

test('la pagina carica Pixelify Sans e ha il pannello con i suoi nodi', () => {
  const html = read('./index.html');
  assert.ok(html.includes('id="font-main"'), 'il link del carattere non ha un id da riscrivere');
  assert.ok(html.includes('family=Pixelify+Sans'), 'il carattere di serie non è Pixelify Sans');
  assert.equal(html.includes('family=Silkscreen'), false, 'la pagina carica ancora Silkscreen come principale');
  for (const id of ['settings', 'settings-title', 'settings-fonts', 'settings-preview',
    'settings-preview-title', 'settings-preview-text', 'settings-preview-note',
    'btn-settings-close', 'btn-settings-home', 'btn-settings-hub',
    'set-camera-sticky', 'set-camera-view', 'set-camera-view-note', 'set-view-row']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  assert.ok(html.includes('panel settings-panel'), 'il pannello non ha la sua classe');
  assert.ok(html.includes('role="radiogroup"'), 'la griglia dei caratteri non è un gruppo di scelte');
  // La voce sta nell'hub, che è il menu del gioco, e la label nella home.
  const menu = html.slice(html.indexOf('class="hub-nav"'), html.indexOf('</nav>'));
  assert.ok(menu.includes('id="btn-settings-hub"'), 'manca la voce nell\'hub');
  assert.ok(menu.includes('Impostazioni'), 'la voce non si chiama Impostazioni');
  assert.ok(html.includes('id="btn-settings-home"'), 'manca la label nella home');
});

test('il pannello si apre dalla home e dall\'hub e si chiude da tutti i ritorni', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'loadSettings', './settings.js'), 'il bootstrap non legge il carattere salvato');
  assert.ok(main.includes('ui.applyFont(loadSettings().font)'), 'il carattere salvato non vale all\'avvio');
  assert.ok(main.includes("'settings', 'team'].includes(g.state)"), 'Escape non chiude le impostazioni');
  assert.ok(main.includes("openPanel('settings')"), 'manca l\'apertura del pannello');
  assert.ok(main.includes("getElementById('btn-settings-home')"), 'la label della home non è collegata');
  assert.ok(main.includes("getElementById('btn-settings-hub')"), 'la voce dell\'hub non è collegata');
  assert.ok(main.includes("getElementById('btn-settings-close')"), 'manca la chiusura');
  assert.ok(main.includes("getElementById('set-camera-sticky')"), 'la casella dell\'aggancio non è collegata');
  assert.ok(main.includes("getElementById('set-camera-view')"), 'la tendina della visuale non è collegata');
  assert.ok(main.includes("ui.show(ui.settings, false)"), 'il pannello non si richiude tornando indietro');
  assert.ok(main.includes("settings: 'settings'"), 'il palco non conosce lo stato delle impostazioni');
});

test('le due tendine e la centratura dicono la stessa cosa della pausa', () => {
  const html = read('./index.html');
  // Stesse preferenze, due punti: la pausa non deve perdere niente.
  for (const id of ['btn-pause-camera', 'btn-pause-camera-view', 'pause-camera-view-note', 'pause-view-row']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}: la pausa non deve perderla`);
  }
  const uiPanels = read('./src/ui/panels.js');
  assert.ok(uiPanels.includes("['btn-pause-camera', 'pause-camera-row'], ['set-camera-sticky', 'set-camera-row']"),
    'l\'aggancio non si riflette su tutte e due le caselle');
  // Una tendina per schermata, in un elenco solo: riempirne una e scordare
  // l'altra sarebbe un pannello che dice una cosa e ne salva un'altra.
  assert.ok(uiPanels.includes("['btn-pause-camera-view', 'set-camera-view']"), 'le due tendine non stanno in un elenco solo');
  const camera = read('./src/main/camera.js');
  assert.ok(camera.includes("['btn-pause-camera-view', 'pause-view-row'], ['set-camera-view', 'set-view-row']"),
    'la riga della visuale non si nasconde in tutte e due le schermate');
});

test('il CSS usa una variabile sola per il carattere e non ne nomina uno a mano', () => {
  const css = read('./src/style.css');
  assert.ok(css.includes('--font-ui: "Pixelify Sans"'), 'manca la variabile del carattere');
  assert.ok(css.includes('--font-adjust: 0.52'), 'manca il rapporto d\'altezza di partenza');
  assert.ok(css.includes('font-family: var(--font-ui)'), 'le regole non usano la variabile');
  assert.equal(css.includes('"Silkscreen", "Courier New"'), false, 'un blocco CSS è rimasto su Silkscreen a mano');
  assert.ok(css.includes('font-size-adjust: var(--font-adjust'), 'la dimensione non segue il carattere scelto');
  for (const rule of ['.settings-fonts', '.settings-font', '.settings-preview', '.settings-scroll']) {
    assert.ok(css.includes(`${rule} {`) || css.includes(`${rule} `), `manca la regola ${rule}`);
  }
  // Il font-name della griglia resta in Courier: è un'etichetta, non un campione.
  assert.ok(css.includes('.settings-font-name { font-family: "Courier New"'), 'l\'etichetta del pulsante segue il campione e diventa illeggibile');
});

test('i titoli stanno in minuscolo con l\'iniziale maiuscola, le etichette piccole no', () => {
  const css = read('./src/style.css');
  const rule = (selector) => {
    const start = css.indexOf(`${selector} {`);
    assert.ok(start >= 0, `manca la regola ${selector}`);
    // Ogni regola qui è un blocco solo: la prima graffa chiusa la termina.
    return css.slice(start, css.indexOf('}', start));
  };
  // Un titolo forzato in maiuscolo, con il pixel font, chiude le lettere una
  // sull'altra: la richiesta era leggere i titoli come sono scritti.
  for (const selector of ['.settings-h', '.pause-check', '.cmd-group h3', '.credits-section h3',
    '.saves-reset-title', '.bossrush-mutators-title', '.settings-preview-title']) {
    assert.equal(/text-transform:\s*uppercase/.test(rule(selector)), false, `${selector} torna in maiuscolo forzato`);
  }
  // Le etichette da dieci pixel restano come prima: lì la spaziatura larga basta.
  for (const selector of ['.settings-font-name', '.logo-kicker', '#streak .streak-tag', '.codex-meta']) {
    assert.ok(/text-transform:\s*uppercase/.test(rule(selector)), `${selector} ha perso il maiuscolo dell'etichetta`);
  }
  // Il testo arriva già scritto così: il CSS non deve inventarsi le maiuscole.
  const html = read('./index.html');
  assert.ok(html.includes('>Visuale</h3>'), 'la sezione della visuale non è più in minuscolo');
  assert.ok(html.includes(">Carattere dell'interfaccia</h3>"), 'il titolo del carattere non è più in minuscolo');
  assert.ok(html.includes('>Centratura automatica, per frecce e croce del controller</strong>'), 'la casella della camera è scritta in maiuscolo nell\'HTML');
  assert.ok(html.includes('>Inquadratura</label>'), 'la tendina della visuale non è più in minuscolo');
  assert.ok(html.includes('>Ricomincia da zero</p>'), 'il titolo del riavvio è scritto in maiuscolo nell\'HTML');
  assert.ok(html.includes('>Grisbino</p>'), 'l\'anteprima non parte più da una parola con l\'iniziale maiuscola');
  const commands = read('./src/commands.js'), credits = read('./src/credits.js');
  assert.ok(commands.includes("title: 'Tastiera e mouse'"), 'i gruppi dei comandi non sono in minuscolo');
  assert.ok(credits.includes("title: 'Titoli di coda'"), 'le sezioni dei crediti non sono in minuscolo');
});

console.log(`\n${passed} test sulle impostazioni passati.`);
