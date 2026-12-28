// Difficoltà dell'AI generale: i profili, lo storage, il pannello e i due punti
// in cui il profilo cambia il gioco (nemici comuni e boss).
//
// Le tre difficoltà non devono toccare l'aritmetica delle barre: cambiano
// quanto un nemico vede lontano, quanto stringe, quanto aspetta un boss. Qui si
// controlla la tabella, la sua applicazione su un Enemy e un Boss veri (con lo
// stub di three), il salvataggio e i pulsanti del pannello.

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

const {
  DEFAULT_DIFFICULTY, GAME_DIFFICULTIES, GAME_DIFFICULTY_IDS,
  difficultyLine, gameDifficulty, nextGameDifficulty, tuneFor,
} = await import('./src/difficulty.js');
const {
  SETTINGS_KEY, loadSettings, saveSettings, saveDifficulty, loadDifficulty, difficultyChoices,
} = await import('./src/settings.js');

/* ---------- la tabella ---------- */

test('tre difficoltà, un profilo per ognuna, con la solita di serie', () => {
  assert.deepEqual([...GAME_DIFFICULTY_IDS], ['facile', 'normale', 'duro']);
  assert.equal(DEFAULT_DIFFICULTY, 'normale');
  assert.deepEqual(difficultyChoices().map((preset) => preset.id), [...GAME_DIFFICULTY_IDS]);
  // Le etichette sono quelle che si leggono a schermo, non la chiave storica:
  // la terza si chiama «Difficile», e la chiave resta `duro` per non buttare
  // via le preferenze già salvate.
  assert.deepEqual(GAME_DIFFICULTY_IDS.map((id) => GAME_DIFFICULTIES[id].label), ['Facile', 'Normale', 'Difficile']);
  for (const id of GAME_DIFFICULTY_IDS) {
    const preset = GAME_DIFFICULTIES[id];
    assert.equal(preset.id, id, `${id}: id diverso dalla chiave`);
    assert.ok(preset.label && preset.label.length > 3, `${id}: etichetta inattesa (${preset.label})`);
    assert.ok(preset.note && preset.note.length > 40, `${id}: manca la nota che spiega cosa cambia`);
    for (const factor of ['sight', 'chase', 'speed', 'bossRest', 'bossSpeed', 'windup']) {
      assert.equal(typeof preset[factor], 'number', `${id}: manca il fattore ${factor}`);
      assert.ok(preset[factor] > 0.3 && preset[factor] < 2.5, `${id}: ${factor} fuori scala (${preset[factor]})`);
    }
  }
});

test('i profili sono in ordine: il duro vede e stringe più del facile', () => {
  const facile = GAME_DIFFICULTIES.facile, normale = GAME_DIFFICULTIES.normale, duro = GAME_DIFFICULTIES.duro;
  assert.ok(facile.sight < normale.sight && normale.sight < duro.sight, 'il raggio di vista non sale');
  assert.ok(facile.chase < normale.chase && normale.chase < duro.chase, 'l’inseguimento non sale');
  assert.ok(facile.speed < normale.speed && normale.speed < duro.speed, 'il passo non sale');
  // Tempi: più è difficile, meno aspetta il boss e meno dura l'avviso.
  assert.ok(facile.bossRest > normale.bossRest && normale.bossRest > duro.bossRest, 'la pausa del boss non scende');
  assert.ok(facile.windup > normale.windup && normale.windup > duro.windup, 'l’avviso del colpo non scende');
  // «Normale» è il gioco di sempre: nessun fattore diverso da uno.
  for (const factor of ['sight', 'chase', 'speed', 'bossRest', 'bossSpeed', 'windup']) {
    assert.equal(normale[factor], 1, `normale non è neutro su ${factor}`);
  }
});

test('un id assente o inventato non lascia il gioco senza difficoltà', () => {
  for (const id of ['', 'inventato', null, undefined, 42, 'DURO']) {
    assert.equal(gameDifficulty(id).id, DEFAULT_DIFFICULTY, `${id} non è tornato a normale`);
  }
  assert.equal(tuneFor({ difficulty: 'duro' }).id, 'duro', 'lo stato del gioco non viene letto');
  assert.equal(tuneFor('facile').id, 'facile');
  assert.equal(tuneFor(null).id, DEFAULT_DIFFICULTY);
  assert.equal(tuneFor({}).id, DEFAULT_DIFFICULTY);
});

test('il profilo successivo gira in tondo, e la riga del pannello nomina la scelta', () => {
  assert.equal(nextGameDifficulty('facile'), 'normale');
  assert.equal(nextGameDifficulty('normale'), 'duro');
  assert.equal(nextGameDifficulty('duro'), 'facile');
  assert.equal(nextGameDifficulty('inventato'), 'duro');
  for (const id of GAME_DIFFICULTY_IDS) {
    const line = difficultyLine(id);
    assert.ok(line.startsWith(GAME_DIFFICULTIES[id].label), `${id}: la riga non parte dal nome`);
    assert.ok(line.includes(GAME_DIFFICULTIES[id].note), `${id}: la riga non riporta la nota`);
  }
});

/* ---------- lo storage ---------- */

const store = new Map();
const storage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => { store.set(key, String(value)); },
  removeItem: (key) => { store.delete(key); },
};

test('la difficoltà vive nella stessa chiave del carattere e parte da normale', () => {
  store.clear();
  assert.equal(loadSettings(storage).difficulty, DEFAULT_DIFFICULTY);
  assert.equal(loadDifficulty(storage), DEFAULT_DIFFICULTY);
  assert.equal(saveDifficulty('duro', storage), 'duro');
  assert.equal(loadDifficulty(storage), 'duro');
  assert.equal(JSON.parse(store.get(SETTINGS_KEY)).difficulty, 'duro');
});

test('cambiare difficoltà non riscrive il carattere, e viceversa', () => {
  store.clear();
  saveSettings({ font: 'tiny5', difficulty: 'normale' }, storage);
  assert.equal(saveDifficulty('facile', storage), 'facile');
  assert.equal(loadSettings(storage).font, 'tiny5', 'la difficoltà ha portato via il carattere');
  saveSettings({ ...loadSettings(storage), font: 'silkscreen' }, storage);
  assert.equal(loadDifficulty(storage), 'facile', 'il carattere ha portato via la difficoltà');
});

test('salvataggi vecchi, rotti o negati restano su normale senza fermare il gioco', () => {
  store.clear();
  // Scritto prima che la difficoltà esistesse: c'è solo il carattere.
  store.set(SETTINGS_KEY, JSON.stringify({ font: 'pixelify' }));
  assert.equal(loadDifficulty(storage), 'normale', 'un salvataggio vecchio non parte da normale');
  store.set(SETTINGS_KEY, JSON.stringify({ difficulty: 'impossibile' }));
  assert.equal(loadDifficulty(storage), 'normale', 'una difficoltà sparita non torna a normale');
  store.set(SETTINGS_KEY, '{ rotto');
  assert.equal(loadDifficulty(storage), 'normale', 'un file rotto non torna a normale');
  const denied = { getItem() { throw new Error('negato'); }, setItem() { throw new Error('pieno'); } };
  assert.equal(loadDifficulty(denied), 'normale');
  assert.equal(saveDifficulty('duro', denied), 'duro', 'senza storage la scelta deve valere per la sessione');
  assert.equal(saveDifficulty('inventato', storage), 'normale', 'non si salva una difficoltà che non esiste');
});

/* ---------- nemici veri ---------- */

const THREE = await import('three');
const { Enemy, Boss } = await import('./src/entities.js');

const scene = { add() {}, remove() {} };
const makeGame = (difficulty, playerX) => ({
  scene,
  difficulty,
  gems: [], kills: 0, shots: [], enemies: [],
  world: { groundAt: () => 0, blockedAt: () => false, killY: -20, arena: { x: 0, y: 0, z: 0, w: 60, d: 60 } },
  audio: { played: [], sfx(name) { this.played.push(name); } },
  fx: { burst() {}, ring() {}, sweep() {} },
  ui: { names: [], setBoss(name) { this.names.push(name); }, shake() {}, toast() {} },
  hintOnce() {},
  player: { p: new THREE.Vector3(playerX, 0, 0), grounded: true, charging: 0, untargetable: false, hurt() { return true; } },
});

const makeEnemy = (g) => new Enemy(g, { kind: 'guard', color: 0x3e6ab8, weak: 'both', hp: 2, speed: 2 }, new THREE.Vector3(0, 0, 0));

test('il raggio di vista è quello del profilo: a sette passi il facile non ti vede', () => {
  // Sette unità: dentro i nove di «normale» e «duro», fuori dai 5,85 del facile.
  // Direzione di partenza fissata (verso +z): la ronda parte dal lato opposto al
  // giocatore, così se il nemico lo punta è perché l'ha visto davvero.
  const probe = (difficulty) => {
    const g = makeGame(difficulty, 7);
    const enemy = makeEnemy(g);
    enemy.dir = 0;
    enemy.update(1 / 60, g);
    return enemy;
  };
  const normale = probe('normale');
  const duro = probe('duro');
  const facile = probe('facile');
  // Verso il giocatore significa dir = π/2: il giocatore sta sull'asse x.
  const towardPlayer = (enemy) => Math.abs(Math.atan2(Math.sin(enemy.dir - Math.PI / 2), Math.cos(enemy.dir - Math.PI / 2)));
  assert.ok(towardPlayer(normale) < 0.01, 'a sette passi «normale» deve già puntare il giocatore');
  assert.ok(towardPlayer(duro) < 0.01, 'a sette passi «duro» deve già puntare il giocatore');
  assert.ok(towardPlayer(facile) > 0.2, 'a sette passi «facile» non deve averlo visto');
});

test('chi ti ha visto ti sta addosso più forte nella difficoltà alta', () => {
  const run = (difficulty) => {
    const g = makeGame(difficulty, 4);
    const enemy = makeEnemy(g);
    for (let i = 0; i < 10; i++) enemy.update(1 / 60, g);
    return Math.hypot(enemy.pos.x, enemy.pos.z);
  };
  const facile = run('facile'), normale = run('normale'), duro = run('duro');
  assert.ok(duro > normale, `il duro si muove come il normale (${duro.toFixed(2)} contro ${normale.toFixed(2)})`);
  assert.ok(normale > facile, `il normale si muove come il facile (${normale.toFixed(2)} contro ${facile.toFixed(2)})`);
});

const makeBoss = (difficulty) => {
  const g = makeGame(difficulty, 6);
  const boss = new Boss(g, { kind: 'guard', name: 'Prova', color: 0x3e6ab8, hp: 3 }, new THREE.Vector3(0, 0, 0));
  g.boss = boss;
  return { g, boss };
};

test('il boss aspetta e avvisa secondo il profilo, non secondo il caso', () => {
  const rest = (id) => {
    const { g, boss } = makeBoss(id);
    boss.hit(g, 'both');
    return boss.timer;
  };
  assert.ok(rest('facile') > rest('normale'), 'il boss facile non riposa di più');
  assert.ok(rest('normale') > rest('duro'), 'il boss duro non riparte prima');
  const windup = (id) => {
    const { g, boss } = makeBoss(id);
    boss.startAttack(g);
    return boss.timer / boss.attack.windup;
  };
  assert.ok(windup('facile') > 1, 'il facile non allunga l’avviso');
  assert.equal(Math.round(windup('normale') * 100) / 100, 1, 'il normale ha cambiato la posa');
  assert.ok(windup('duro') < 1, 'il duro non accorcia l’avviso');
});

test('senza profilo in partita i nemici si comportano come sempre', () => {
  const run = (difficulty) => {
    const g = makeGame(difficulty, 4);
    if (difficulty === null) delete g.difficulty;
    const enemy = makeEnemy(g);
    for (let i = 0; i < 6; i++) enemy.update(1 / 60, g);
    return `${enemy.pos.x.toFixed(9)}:${enemy.pos.z.toFixed(9)}`;
  };
  assert.equal(run(null), run('normale'), 'senza difficoltà il nemico non si muove come il profilo di serie');
  assert.notEqual(run('duro'), run('normale'), 'il profilo duro non cambia niente');
});

/* ---------- il pannello ---------- */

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
  toggle(name, on) { if (on) this.set.add(name); else this.set.delete(name); return Boolean(on); }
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
  set className(value) { this.classList.set = new Set(String(value ?? '').split(/\s+/).filter(Boolean)); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); if (name === 'id') this.id = String(value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  addEventListener(type, handler) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(handler); }
  click() { for (const handler of this.listeners.get('click') || []) handler({ type: 'click' }); }
  append(...nodes) { for (const node of nodes) this.children.push(node); }
  appendChild(node) { this.children.push(node); return node; }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  blur() {}
  querySelectorAll(selector) {
    if (selector === '.settings-diff-choice') return this.children.filter((node) => node.classList?.contains('settings-diff-choice'));
    return [];
  }
}

const nodes = new Map();
for (const id of ['settings', 'settings-fonts', 'settings-diff', 'settings-diff-note', 'font-main',
  'settings-preview', 'settings-preview-title', 'settings-preview-text', 'settings-preview-note']) {
  const node = new MockNode('div');
  node.id = id;
  nodes.set(id, node);
}
const head = new MockNode('head');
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

const store2 = new Map();
globalThis.localStorage = {
  getItem: (key) => (store2.has(key) ? store2.get(key) : null),
  setItem: (key, value) => { store2.set(key, String(value)); },
  removeItem: (key) => { store2.delete(key); },
};

const { UI } = await import('./src/ui.js');
const ui = new UI();

test('il pannello ha tre scelte, quella salvata accesa e nessun’altra', () => {
  store2.clear();
  const ids = ui.renderSettingsDifficulty('duro');
  assert.deepEqual(ids, [...GAME_DIFFICULTY_IDS]);
  const host = nodes.get('settings-diff');
  assert.equal(host.children.length, 3);
  for (const button of host.children) {
    assert.equal(button.getAttribute('role'), 'radio', 'un pulsante non è una scelta');
    const preset = GAME_DIFFICULTIES[button.dataset.diff];
    assert.ok(preset, `${button.dataset.diff}: profilo sconosciuto`);
    const on = button.getAttribute('aria-checked') === 'true';
    assert.equal(on, button.dataset.diff === 'duro', 'spuntata la difficoltà sbagliata');
    assert.equal(button.classList.contains('active'), on);
    assert.ok(button.title && button.title.length > 20, `${button.dataset.diff}: manca la spiegazione al passaggio`);
    const name = button.children.find((node) => node.classList.contains('settings-diff-name'));
    assert.equal(name.textContent, preset.label);
  }
  assert.ok(nodes.get('settings-diff-note').textContent.startsWith(GAME_DIFFICULTIES.duro.label), 'la nota non dice cosa si sta guardando');
});

test('scegliere una difficoltà la salva e sposta la spunta', () => {
  store2.clear();
  ui.renderSettingsDifficulty('normale');
  const host = nodes.get('settings-diff');
  const duro = host.children.find((node) => node.dataset.diff === 'duro');
  duro.click();
  assert.equal(loadDifficulty(), 'duro', 'la scelta non è stata salvata');
  assert.equal(duro.getAttribute('aria-checked'), 'true');
  assert.ok(duro.classList.contains('active'));
  assert.equal(host.children.filter((node) => node.classList.contains('active')).length, 1, 'due difficoltà accese insieme');
  assert.ok(nodes.get('settings-diff-note').textContent.startsWith(GAME_DIFFICULTIES.duro.label));
});

test('aprire le impostazioni disegna la difficoltà salvata', () => {
  store2.set(SETTINGS_KEY, JSON.stringify({ font: 'pixelify', difficulty: 'facile' }));
  ui.openSettings();
  const host = nodes.get('settings-diff');
  assert.equal(host.children.length, 3, 'il pannello non ha disegnato le difficoltà');
  const on = host.children.filter((node) => node.getAttribute('aria-checked') === 'true');
  assert.equal(on.length, 1);
  assert.equal(on[0].dataset.diff, 'facile');
});

/* ---------- i fili nel gioco ---------- */

test('il gioco applica il profilo a nemici e boss e lo legge a ogni partita', () => {
  const entities = read('./src/entities.js');
  assert.ok(importsFrom(entities, 'tuneFor', './difficulty.js'), 'entities.js non conosce i profili');
  assert.ok(entities.includes('const tune = tuneFor(g);'), 'il profilo non viene letto né dai nemici né dai boss');
  assert.ok(entities.includes('ENEMY_SIGHT * tune.sight'), 'il raggio di vista non segue il profilo');
  assert.ok(entities.includes('spd *= 1.25 * tune.chase'), 'l’inseguimento non segue il profilo');
  assert.ok(entities.includes('BOSS_REST * tune.bossRest'), 'la pausa del boss non segue il profilo');
  assert.ok(entities.includes('this.attack.windup * tuneFor(g).windup'), 'l’avviso del colpo non segue il profilo');
  assert.ok(entities.includes('this.def.speed * tune.bossSpeed'), 'il passo del boss non segue il profilo');

  const level = read('./src/main/level.js');
  assert.ok(importsFrom(level, 'loadDifficulty', '../settings.js'), 'la partita non legge la difficoltà salvata');
  assert.ok(level.includes('g.difficulty = loadDifficulty();'), 'lo stato del gioco non riceve la difficoltà');
});

test('la difficoltà del duello resta un’altra cosa', () => {
  const settings = read('./src/settings.js');
  assert.equal(settings.includes('DUEL_DIFFICULTIES'), false, 'la difficoltà del duello è finita nelle impostazioni generali');
  const uiSettings = read('./src/ui/settings.js');
  assert.equal(uiSettings.includes('duelDifficulty'), false, 'il pannello delle impostazioni tocca i profili del duello');
  const duel = read('./src/duel.js');
  assert.ok(duel.includes('DUEL_DIFFICULTIES'), 'il duello ha perso la sua tabella');
});

test('la pagina ha la sezione, i suoi nodi e il CSS dei pulsanti', () => {
  const html = read('./index.html');
  for (const id of ['settings-diff-title', 'settings-diff', 'settings-diff-note']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  assert.ok(html.includes('>Difficoltà dell\'AI</h3>'), 'il titolo della sezione non è quello richiesto');
  assert.ok(html.includes('Il Duello Mandello ha la sua difficoltà'), 'la sezione non dice che il duello è separato');
  const css = read('./src/style.css');
  for (const rule of ['.settings-diff', '.settings-diff-choice', '.settings-diff-name', '.settings-diff-note']) {
    assert.ok(css.includes(`${rule} {`) || css.includes(`${rule}.`), `manca la regola ${rule}`);
  }
});

test('il bootstrap non è cresciuto: la difficoltà vive nella schermata dei livelli', () => {
  // Il file, non il contratto: readAll somma anche src/main/*.js, dove la
  // lettura deve esserci.
  const boot = readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');
  assert.equal(boot.includes('loadDifficulty'), false, 'la lettura della difficoltà è finita nel bootstrap');
  assert.ok(boot.split('\n').length < 700, 'main.js ha superato il tetto di righe');
  const level = read('./src/main/level.js');
  assert.ok(level.includes('g.difficulty = loadDifficulty();'), 'la schermata dei livelli non applica la difficoltà');
});

test('il terzo profilo si chiama Difficile, non Duro', () => {
  // In italiano il gradino sopra «normale» è «difficile». «Duro» era una
  // traduzione pigra dell'inglese, e va bene per un pane, non per un livello.
  const labels = difficultyChoices().map((preset) => preset.label);
  assert.deepEqual(labels, ['Facile', 'Normale', 'Difficile']);
  assert.equal(GAME_DIFFICULTIES.duro.label, 'Difficile');
  assert.ok(difficultyLine('duro').startsWith('Difficile'), 'la riga del pannello non usa il nome nuovo');
  // La chiave resta `duro`: una preferenza già salvata deve continuare a valere.
  const saved = new Map([['grisbino3d:settings', JSON.stringify({ difficulty: 'duro' })]]);
  const storage = { getItem: (key) => (saved.has(key) ? saved.get(key) : null) };
  assert.equal(loadDifficulty(storage), 'duro', 'una preferenza salvata come «duro» non si legge più');
  const html = read('./index.html');
  assert.ok(html.includes('data-diff="duro">Difficile<'), 'il pulsante del duello dice ancora Duro');
  assert.ok(!html.includes('>Duro<'), 'resta un pulsante «Duro» nella pagina');
  const duel = read('./src/duel.js');
  assert.ok(duel.includes("label: 'Difficile'"), 'la difficoltà della CPU del duello dice ancora Duro');
  assert.ok(!/label: 'Duro'/.test(duel), 'resta un’etichetta «Duro» nel duello');
  assert.ok(!/label: 'Duro'/.test(read('./src/difficulty.js')), 'resta un’etichetta «Duro» nei profili');
});

console.log(`\n${passed} test sulla difficoltà dell’AI passati.`);
