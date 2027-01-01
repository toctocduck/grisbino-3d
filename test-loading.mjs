// La schermata di caricamento: barra vera, consiglio utile, modello che gira.
//
// Tre cose si provano senza browser: la matematica dell'inquadratura e della
// barra, la scelta dei consigli, e il ciclo della schermata con un DOM finto.
// Quello che non si può provare qui è il disegno vero con WebGL: il modello in
// scena lo si guarda nel gioco.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
// Il contesto WebGL finto basta a montare il renderer della vetrina: senza
// context three non costruisce niente e la prova del modello non direbbe nulla.
import { glContext } from './test-dom.mjs';

const read = (path) => readAll(new URL(path, import.meta.url));
let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const screen = await import('./src/loading-screen.js');
const tips = await import('./src/loading-tips.js');
const showcase = await import('./src/loading-showcase.js');
const { LEVELS } = await import('./src/levels.js');

/* ---------- costanti: cinque secondi, 75%, 5% ---------- */

test('l’attesa minima è di cinque secondi', () => {
  assert.ok(screen.LOADING_MIN_MS >= 5000, 'sotto i cinque secondi non è una schermata di caricamento');
  assert.equal(screen.LOADING_HEIGHT, 0.5, 'il modello deve stare al 50% dell’altezza');
  assert.equal(screen.LOADING_ZOOM, 0.05, 'lo zoom lento è del 5%');
  assert.ok(screen.LOADING_FOV > 20 && screen.LOADING_FOV < 60, 'campo visivo fuori scala');
  assert.ok(screen.LOADING_SPIN > 0, 'senza rotazione la schermata è una foto');
});

/* ---------- inquadratura ---------- */

test('la camera mette il modello al 50% dell’altezza, qualunque altezza abbia', () => {
  for (const height of [0.3, 0.62, 1.6, 2.2, 4.5]) {
    const distance = screen.frameDistance(height);
    assert.ok(distance > height, `a ${distance} la camera sarebbe dentro il modello`);
    const fraction = screen.frameFraction(height, distance);
    assert.ok(Math.abs(fraction - 0.5) < 1e-9, `modello alto ${height}: occupa ${fraction}`);
  }
});

test('un modello più alto si guarda da più lontano', () => {
  const small = screen.frameDistance(1);
  const big = screen.frameDistance(3);
  assert.ok(big > small * 2.9, 'la distanza non cresce con l’altezza');
  // Un obiettivo più stretto allontana: serve a riempire lo schermo con meno distorsione.
  assert.ok(screen.frameDistance(2, 24) > screen.frameDistance(2, 58), 'il campo visivo non conta');
});

/* ---------- zoom e rotazione ---------- */

test('lo zoom resta dentro il 5% e tocca entrambi gli estremi', () => {
  let low = Infinity, high = -Infinity;
  for (let step = 0; step <= 400; step += 1) {
    const value = screen.zoomAt(step * 0.1);
    assert.ok(value >= 1 - screen.LOADING_ZOOM - 1e-9 && value <= 1 + screen.LOADING_ZOOM + 1e-9,
      `zoom fuori intervallo: ${value}`);
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  assert.ok(low <= 1 - screen.LOADING_ZOOM + 1e-6, 'lo zoom non si allontana mai');
  assert.ok(high >= 1 + screen.LOADING_ZOOM - 1e-6, 'lo zoom non si avvicina mai');
  assert.equal(screen.zoomAt(0), 1, 'a tempo zero la camera sta in posizione');
});

test('il modello gira su se stesso e resta dentro un giro', () => {
  assert.equal(screen.spinAt(0), 0);
  let previous = -1;
  for (let step = 1; step <= 60; step += 1) {
    const angle = screen.spinAt(step * 0.1);
    assert.ok(angle >= 0 && angle < Math.PI * 2 + 1e-9, `angolo fuori giro: ${angle}`);
    previous = angle;
  }
  assert.ok(previous >= 0, 'la rotazione non avanza');
  // Un giro completo in circa undici secondi: né fermo né una trottola.
  const lap = (Math.PI * 2) / screen.LOADING_SPIN;
  assert.ok(lap > 6 && lap < 20, `un giro ogni ${lap} secondi è troppo`);
});

test('il modello attraversa lo spazio piano, restando in quadro', () => {
  // Lo spostamento è normalizzato e non supera mai i limiti dichiarati.
  for (let step = 0; step <= 600; step += 1) {
    const drift = screen.driftAt(step * 0.1);
    for (const axis of ['x', 'y', 'z']) {
      assert.ok(Math.abs(drift[axis]) <= 1 + 1e-9, `spostamento fuori scala su ${axis}`);
    }
  }
  // Lento: nessun asse compie un giro in meno di dieci secondi.
  for (const period of [screen.LOADING_DRIFT.xPeriod, screen.LOADING_DRIFT.yPeriod, screen.LOADING_DRIFT.depthPeriod]) {
    assert.ok(period >= 10, `un giro ogni ${period} secondi è troppo in fretta`);
  }
  // A tempo zero parte dal centro e il modello non è mai fuori quadro: mezzo
  // modello (25% sopra) più lo scostamento verticale resta dentro il bordo.
  const rest = screen.driftAt(0);
  assert.equal(rest.x, 0);
  assert.equal(rest.y, 0);
  for (const height of [0.62, 2.2]) {
    const distance = screen.frameDistance(height);
    let worst = 0;
    for (let step = 0; step <= 600; step += 1) {
      const offset = screen.driftOffset(step * 0.1, distance);
      const fraction = screen.frameFraction(height, distance);
      const edge = Math.abs(offset.y) / (2 * distance * Math.tan((screen.LOADING_FOV * Math.PI) / 360)) + fraction / 2;
      worst = Math.max(worst, edge);
    }
    assert.ok(worst < 0.5, `il modello esce dal quadro: arriva a ${worst} dell’altezza`);
  }
  // L'ampiezza scala con l'inquadratura, non è fissa in unità di mondo.
  const small = screen.driftOffset(4.75, screen.frameDistance(0.62));
  const big = screen.driftOffset(4.75, screen.frameDistance(2.2));
  assert.ok(Math.abs(big.x) > Math.abs(small.x) * 3, 'lo spostamento non segue la misura del modello');
  // Schermo stretto, da telefono in verticale: in orizzontale si sposta meno,
  // altrimenti uscirebbe di lato invece di attraversare lo spazio.
  const far = screen.frameDistance(2.2);
  const narrow = screen.driftOffset(4.75, far, screen.LOADING_FOV, 0.55);
  const wide = screen.driftOffset(4.75, far, screen.LOADING_FOV, 16 / 9);
  assert.ok(Math.abs(narrow.x) < Math.abs(wide.x) / 2, 'su schermo stretto il modello esce di lato');
});

test('il via si scrive per il dispositivo che ce l’ha davanti', () => {
  assert.equal(screen.goLabel(), 'Premi un tasto per continuare');
  assert.equal(screen.goLabel({ touch: true }), 'Tocca per continuare');
});

/* ---------- barra ---------- */

test('la barra parte da zero, sale sempre e arriva a uno solo alla fine', () => {
  assert.equal(screen.loadingProgress(0, 5000), 0, 'la barra non parte da zero');
  assert.equal(screen.loadingProgress(5000, 5000), 1, 'la barra non si riempie al tempo minimo');
  assert.equal(screen.loadingProgress(9000, 5000), 1, 'la barra supera il pieno');
  let previous = 0;
  for (let ms = 0; ms <= 5000; ms += 50) {
    const value = screen.loadingProgress(ms, 5000);
    assert.ok(value >= previous, 'la barra torna indietro');
    assert.ok(value < 1 || ms === 5000, `barra piena troppo presto: ${ms} ms`);
    previous = value;
  }
  assert.ok(screen.loadingProgress(2500, 5000) > 0.5, 'a metà tempo la barra è troppo indietro');
});

test('le righe sotto la barra cambiano e non restano vuote', () => {
  const seen = new Set();
  for (let progress = 0; progress <= 1; progress += 0.05) {
    const label = screen.loadingStep(progress);
    assert.ok(label && label.length > 3, 'riga di stato vuota');
    seen.add(label);
  }
  assert.ok(seen.size >= 3, 'la riga di stato non cambia mai');
  assert.equal(screen.loadingStep(0), screen.LOADING_STEPS[0].label, 'la prima riga non è quella d’ingresso');
});

test('la tele di disegno segue lo schermo senza stirare', () => {
  for (const aspect of [16 / 9, 21 / 9, 4 / 3, 1, 9 / 16]) {
    const size = screen.stageSize(aspect, 57600);
    const got = size.width / size.height;
    assert.ok(Math.abs(got - aspect) < 0.02, `aspetto ${aspect} diventa ${got}`);
    assert.ok(size.width * size.height > 30000 && size.width * size.height < 80000, 'pixel fuori budget');
    assert.ok(size.width >= 2 && size.height >= 2, 'tele degenere');
  }
});

/* ---------- consigli ---------- */

const REAL_KEYS = new Set(['Spazio', 'E', 'Q', 'Shift', '1', '2', '3', 'P', 'C']);
const REAL_TAGS = new Set(['movement', 'combat', 'boss', 'pickup', 'meta', 'power', 'waves']);

test('i consigli esistono, sono unici e parlano di tasti veri', () => {
  const list = tips.LOADING_TIPS;
  assert.ok(list.length >= 15, `solo ${list.length} consigli`);
  const ids = new Set();
  for (const tip of list) {
    assert.ok(!ids.has(tip.id), `consiglio ripetuto: ${tip.id}`);
    ids.add(tip.id);
    assert.ok(tip.title && tip.title.length > 3, `titolo mancante in ${tip.id}`);
    assert.ok(tip.line && tip.line.length > 20, `riga mancante in ${tip.id}`);
    assert.ok(!/[<>]/.test(tip.line), `marcatura dentro un consiglio: ${tip.id}`);
    for (const tag of tip.tags || []) assert.ok(REAL_TAGS.has(tag), `tag sconosciuto ${tag} in ${tip.id}`);
    for (const key of tip.keys || []) assert.ok(REAL_KEYS.has(key), `tasto inesistente ${key} in ${tip.id}`);
  }
});

test('i consigli sui boss compaiono nei livelli coi boss', () => {
  const bossLevel = LEVELS.find((level) => level.rules?.bossCount) || { id: 'x', rules: { bossCount: 2 } };
  const tags = tips.tipTagsFor(bossLevel);
  assert.equal(tags[0], 'boss', 'un livello coi boss non chiede consigli sui boss');
  const first = tips.tipCandidates(bossLevel)[0];
  assert.ok((first.tags || []).includes('boss'), `il primo consiglio è ${first.id}`);
  // Un livello di sole fette chiede i consigli sui raccoglibili.
  const gemLevel = LEVELS.find((level) => level.rules?.gemGoal) || { id: 'y', rules: { gemGoal: 20 } };
  assert.equal(tips.tipTagsFor(gemLevel)[0], 'pickup', 'un livello a fette non chiede consigli sulle fette');
});

test('il consiglio è stabile per tappa e non ripete gli ultimi quattro', () => {
  const level = LEVELS[0];
  const first = tips.pickLoadingTip(level, { recent: [] });
  const again = tips.pickLoadingTip(level, { recent: [] });
  assert.equal(first.id, again.id, 'la stessa tappa cambia consiglio a ogni caricamento');
  const recent = [first.id];
  const second = tips.pickLoadingTip(level, { recent });
  assert.notEqual(second.id, first.id, 'il consiglio appena visto torna subito');
  // Con quattro recenti il quinto è comunque fuori da quelli.
  const ordered = tips.tipCandidates(level).map((tip) => tip.id);
  const four = ordered.slice(0, 4);
  const fifth = tips.pickLoadingTip(level, { recent: four });
  assert.ok(!four.includes(fifth.id), 'la schermata ha ripetuto uno degli ultimi quattro consigli');
  // Se il gruppo è finito, meglio ripetere che restare senza consiglio.
  const only = tips.pickLoadingTip(level, { tips: [tips.LOADING_TIPS[0]], recent: [tips.LOADING_TIPS[0].id] });
  assert.equal(only.id, tips.LOADING_TIPS[0].id, 'senza alternative il consiglio sparisce');
});

/* ---------- i testi: un fatto per frase ---------- */

// Le formule che erano sbagliate o che facevano il verso allo slop. Se
// ricompaiono, il test le prende: la trappola per topi è una trappola, il latte
// è una chiazza su cui si scivola, e nessuna frase appaia due metafore dopo i
// due punti per il gusto di farlo.
const BANNED = [
  'latte scivola',
  'chiazza scivola',
  'la chiazza bianca scivola',
  'topo morde',
  'topi mordono',
  'il latte che cola',
  'il baratro',
];

test('nessun consiglio racconta balle sul latte o sulle trappole', () => {
  for (const tip of tips.LOADING_TIPS) {
    const text = `${tip.title} ${tip.line}`.toLowerCase();
    for (const bad of BANNED) assert.ok(!text.includes(bad), `${tip.id} contiene «${bad}»`);
  }
  // La caduta costa una vita davvero: il consiglio lo dice, e la vecchia
  // formuletta «non toglie vite» non deve tornare.
  const caduta = tips.LOADING_TIPS.find((tip) => tip.id === 'caduta');
  assert.ok(caduta, 'manca il consiglio sulla caduta');
  assert.ok(caduta.line.includes('toglie una vita'), 'la caduta costa una vita');
  assert.ok(caduta.line.includes('checkpoint'), 'e riporta al checkpoint');
  assert.ok(caduta.line.includes('compagno'), 'se era l’ultima entra il compagno');
  assert.equal(/non toglie vite/.test(caduta.line), false, 'la vecchia bugia è tornata');
  const latte = tips.LOADING_TIPS.find((tip) => tip.id === 'latte');
  assert.ok(latte, 'manca il consiglio sul latte');
  assert.ok(latte.line.includes('sbobbalatte'), 'il consiglio sul latte non nomina la chiazza');
  assert.ok(latte.title.includes('si scivola'), 'il titolo deve dire che ci si scivola sopra');
  // Chi scivola è chi cammina, non il latte: il soggetto della frase è la chiazza che rallenta.
  assert.ok(latte.line.includes('rallenta'), 'manca l’effetto vero, il rallentamento');
});

test('i consigli tengono un fatto per frase', () => {
  for (const tip of tips.LOADING_TIPS) {
    const colons = (tip.line.match(/:/g) || []).length;
    assert.ok(colons <= 1, `due punti di troppo in ${tip.id}: ${tip.line}`);
    // Niente coppie «A, non B» a effetto nella stessa frase.
    assert.ok(!/,\s*non (?:il|la|lo|le|gli|i|un|una|del|della)\s/i.test(tip.line), `coppia a effetto in ${tip.id}`);
    assert.ok(!/;\s/.test(tip.line), `punto e virgola da elenco in ${tip.id}`);
  }
});

test('le didascalie della vetrina dicono cosa è il soggetto, senza metafore', () => {
  const roster = showcase.showcaseRoster();
  for (const exhibit of [roster.friends[0], roster.foes[0], roster.bosses?.[0] || roster.foes[roster.foes.length - 1], roster.relics[0]]) {
    assert.ok(exhibit, 'vetrina incompleta');
    assert.ok(exhibit.caption.length > 10, `didascalia troppo corta: ${exhibit.id}`);
    assert.ok(!/, non |: .*, .*/.test(exhibit.caption), `didascalia a due metafore: ${exhibit.caption}`);
  }
});

test('il gioco chiama la trappola per topi per quello che è', () => {
  const world = read('./src/world.js');
  assert.ok(world.includes('Trappola per topi: saltala.'), 'manca il suggerimento sulla trappola');
  assert.ok(world.includes("t.kind !== 'topo'"), 'la trappola per topi non ha il suo tipo');
  assert.ok(world.includes("t.kind !== 'latte'"), 'la chiazza di latte non ha il suo tipo');
  assert.ok(world.includes('scale = Math.min(scale, 0.55)'), 'la chiazza non rallenta più');
  // Il danno lo fa la trappola, non un topo: la funzione che ferisce sta lì.
  assert.ok(world.includes('pl.hurt(t.x, t.z)'), 'la trappola per topi non fa danno');
});

/* ---------- vetrina ---------- */

test('le tre famiglie hanno soggetti veri e costruibili', () => {
  const roster = showcase.showcaseRoster();
  assert.ok(roster.friends.length >= 20, `solo ${roster.friends.length} amici`);
  assert.ok(roster.foes.length >= 10, `solo ${roster.foes.length} nemici`);
  assert.ok(roster.relics.length >= 30, `solo ${roster.relics.length} cimeli`);
  for (const exhibit of roster.all) {
    assert.ok(exhibit.id && exhibit.name && exhibit.label, `soggetto senza nome: ${exhibit.id}`);
    assert.ok(exhibit.caption && exhibit.caption.length > 10, `soggetto senza didascalia: ${exhibit.id}`);
    assert.ok(exhibit.height > 0.1, `altezza assurda su ${exhibit.id}`);
    assert.equal(typeof exhibit.build, 'function', `manca il modello di ${exhibit.id}`);
    const model = exhibit.build();
    assert.ok(model && typeof model.add === 'function', `il modello di ${exhibit.id} non è un gruppo`);
  }
});

test('ogni tappa pesca lo stesso soggetto, e le tre famiglie si alternano', () => {
  const family = new Set();
  for (const level of LEVELS) {
    const first = showcase.showcaseFor(level);
    const again = showcase.showcaseFor(level);
    assert.equal(first.id, again.id, `la tappa ${level.id} cambia vetrina`);
    assert.ok(showcase.SHOWCASE_KINDS.includes(first.kind), `famiglia strana: ${first.kind}`);
    assert.ok(first.mood && first.mood.background >= 0, 'manca la tinta della scena');
    family.add(first.kind);
  }
  assert.deepEqual([...family].sort(), ['foe', 'friend', 'relic'], 'le tappe vedono sempre la stessa famiglia');
  const other = showcase.showcaseFor(LEVELS[0], { salt: 7 });
  assert.ok(other && other.id, 'il sale non pesca niente');
});

/* ---------- la schermata, con un DOM finto ---------- */

function fakeScreen({ minMs = 5000 } = {}) {
  const nodes = new Map();
  const make = (id) => ({
    id,
    textContent: '',
    classList: {
      list: new Set(),
      add(...names) { names.forEach((name) => this.list.add(name)); },
      remove(...names) { names.forEach((name) => this.list.delete(name)); },
      toggle(name, on) { if (on === undefined ? !this.list.has(name) : on) this.list.add(name); else this.list.delete(name); },
      contains(name) { return this.list.has(name); },
    },
    style: {},
  });
  for (const id of ['loading', 'loading-percent', 'loading-bar-fill', 'loading-step', 'loading-tip-title', 'loading-tip-line', 'loading-tip-keys', 'loading-label', 'loading-caption', 'loading-go']) {
    nodes.set(id, make(id));
  }
  // Il documento finto sa anche di eventi: serve a provare il tasto del via.
  const listeners = new Map();
  const doc = {
    getElementById: (id) => nodes.get(id) || null,
    addEventListener: (type, fn) => { listeners.set(type, fn); },
    removeEventListener: (type, fn) => { if (listeners.get(type) === fn) listeners.delete(type); },
  };
  let clock = 1000;
  const instance = new screen.LoadingScreen({ doc, now: () => clock });
  const advance = (ms) => { clock += ms; return clock; };
  const fire = (type, event = {}) => {
    const fn = listeners.get(type);
    if (!fn) return false;
    fn({ preventDefault() {}, stopPropagation() {}, ...event });
    return true;
  };
  return { instance, nodes, advance, listeners, fire, minMs };
}

test('si apre, resiste fino ai cinque secondi e poi aspetta il gesto', () => {
  const { instance, nodes, advance } = fakeScreen();
  let started = 0;
  const opened = instance.play({
    tip: tips.LOADING_TIPS[0],
    exhibit: showcase.showcaseFor(LEVELS[0]),
    onReady: () => { started += 1; },
  });
  assert.equal(opened, true, 'la schermata non si apre');
  instance.stopLoop();
  assert.equal(instance.isOpen(), true);
  assert.equal(nodes.get('loading').classList.contains('hidden'), false, 'la schermata resta nascosta');
  assert.equal(nodes.get('loading-tip-title').textContent, tips.LOADING_TIPS[0].title, 'il consiglio non arriva a schermo');
  // Nessun modello: qui non c'è WebGL, la schermata deve reggere lo stesso.
  assert.equal(instance.play({ tip: tips.LOADING_TIPS[1] }), false, 'la schermata si apre due volte');
  const start = 1000;
  instance.tick(start + 1000);
  assert.equal(started, 0, 'il livello è partito prima dei cinque secondi');
  assert.equal(instance.isOpen(), true, 'la schermata si è chiusa presto');
  instance.tick(start + 5000);
  assert.equal(started, 0, 'il livello è partito senza conferma');
  assert.equal(instance.isOpen(), true, 'la schermata si è chiusa da sola');
  assert.equal(instance.isArmed(), true, 'la barra piena non ha aperto l’attesa');
  assert.equal(nodes.get('loading-bar-fill').style.width, '100.0%', 'la barra non arriva al 100%');
  assert.equal(nodes.get('loading-percent').textContent, '100%', 'la percentuale non dice 100');
  assert.equal(nodes.get('loading-step').textContent, 'Pronto', 'la riga di stato non dice che è pronto');
  assert.equal(nodes.get('loading-go').textContent, 'Premi un tasto per continuare', 'manca la riga del via');
  assert.equal(nodes.get('loading-go').classList.contains('hidden'), false, 'la riga del via resta nascosta');
  assert.equal(nodes.get('loading').classList.contains('loading-armed'), true, 'la schermata non segnala l’attesa');
  // Chi non preme resta lì: la schermata continua a girare e la barra non si svuota.
  instance.tick(start + 12000);
  assert.equal(started, 0, 'il livello è partito da solo con il tempo che passa');
  assert.equal(instance.isOpen(), true, 'la schermata si chiude senza conferma');
  assert.equal(instance.go(), true, 'la conferma non fa partire il livello');
  assert.equal(started, 1, 'il livello non è partito alla conferma');
  assert.equal(instance.isOpen(), false, 'la schermata resta aperta dopo il via');
  assert.equal(nodes.get('loading-go').classList.contains('hidden'), true, 'la riga del via resta a schermo');
  // La dissolvenza parte subito, la classe che nasconde arriva a fine animazione.
  assert.equal(nodes.get('loading').classList.contains('loading-out'), true, 'la schermata non si chiude');
  assert.equal(nodes.get('loading').classList.contains('loading-in'), false, 'la schermata resta accesa');
  instance.tick(start + 13000);
  assert.equal(started, 1, 'il livello è partito due volte');
  assert.equal(instance.go(), false, 'la conferma funziona anche a schermata chiusa');
});

test('tornare al menu chiude la schermata senza far partire il livello', () => {
  const { instance, nodes } = fakeScreen();
  let started = 0;
  instance.play({ tip: tips.LOADING_TIPS[2], onReady: () => { started += 1; } });
  instance.stopLoop();
  instance.tick(1000 + 6000);
  assert.equal(instance.isArmed(), true, 'l’attesa non si apre');
  assert.equal(instance.cancel(), true, 'la schermata non si chiude');
  assert.equal(instance.isOpen(), false);
  assert.equal(instance.isArmed(), false, 'l’attesa sopravvive all’annullamento');
  assert.equal(nodes.get('loading').classList.contains('loading-armed'), false, 'la classe dell’attesa resta addosso');
  instance.tick(999999);
  assert.equal(started, 0, 'il livello è partito dopo l’annullamento');
  assert.equal(instance.go(), false, 'la conferma parte dopo l’annullamento');
});

test('il tasto premuto durante il caricamento non salta l’attesa', () => {
  const { instance, advance, fire, listeners } = fakeScreen();
  let started = 0;
  instance.play({ tip: tips.LOADING_TIPS[0], onReady: () => { started += 1; } });
  instance.stopLoop();
  // Prima dell’attesa non c’è nessun ascoltatore del via: la tastiera è del gioco.
  assert.equal(fire('keydown', { key: 'Space' }), false, 'il via ascolta la tastiera troppo presto');
  instance.tick(1000 + 1000);
  assert.equal(instance.isArmed(), false, 'l’attesa si apre prima del tempo');
  assert.equal(started, 0, 'un tasto a metà caricamento fa partire il livello');
  // A barra piena l’ascoltatore c’è e il tasto vale come conferma.
  instance.tick(advance(5000));
  assert.equal(instance.isArmed(), true, 'l’attesa non si apre');
  assert.equal(listeners.has('keydown'), true, 'manca l’ascoltatore della tastiera');
  assert.equal(listeners.has('pointerdown'), true, 'manca l’ascoltatore del tocco');
  assert.equal(fire('keydown', { key: 'Enter' }), true, 'il tasto non arriva alla schermata');
  assert.equal(started, 1, 'il tasto non fa partire il livello');
  assert.equal(listeners.has('keydown'), false, 'l’ascoltatore resta appeso dopo il via');
});

test('sul telefono la riga del via chiede un tocco', () => {
  const { instance, nodes } = fakeScreen();
  instance.play({ tip: tips.LOADING_TIPS[0], touch: true, onReady: () => {} });
  instance.stopLoop();
  instance.tick(1000 + 5000);
  assert.equal(nodes.get('loading-go').textContent, 'Tocca per continuare', 'il telefono riceve un invito alla tastiera');
});

test('un tempo minimo più corto si rispetta ma non si anticipa', () => {
  const { instance } = fakeScreen();
  let started = 0;
  instance.play({ tip: tips.LOADING_TIPS[0], minMs: 800, onReady: () => { started += 1; } });
  instance.stopLoop();
  instance.tick(1000 + 400);
  assert.equal(started, 0, 'partito prima del minimo dichiarato');
  instance.tick(1000 + 800);
  assert.equal(instance.isArmed(), true, 'l’attesa non si apre al minimo dichiarato');
  assert.equal(started, 0, 'partito senza conferma');
  instance.go();
  assert.equal(started, 1, 'non è partito alla conferma');
});

test('se il modello esplode la schermata funziona lo stesso', () => {
  const { instance } = fakeScreen();
  let started = 0;
  const broken = { id: 'rotto', name: 'Rotto', label: 'Rotto', caption: 'x', height: 1, build: () => { throw new Error('boom'); } };
  instance.play({ tip: tips.LOADING_TIPS[0], exhibit: broken, onReady: () => { started += 1; } });
  instance.stopLoop();
  instance.tick(6000);
  assert.equal(started, 0, 'partito senza conferma');
  instance.go();
  assert.equal(started, 1, 'un modello rotto blocca il livello');
});

test('con un palco finto la vetrina disegna, inquadra e libera il modello', () => {
  const nodes = new Map();
  const make = (id) => ({
    id,
    textContent: '',
    classList: { list: new Set(), add(...n) { n.forEach((x) => this.list.add(x)); }, remove(...n) { n.forEach((x) => this.list.delete(x)); }, toggle(n, on) { if (on === undefined ? !this.list.has(n) : on) this.list.add(n); else this.list.delete(n); }, contains(n) { return this.list.has(n); } },
    style: {},
  });
  for (const id of ['loading', 'loading-percent', 'loading-bar-fill', 'loading-step', 'loading-tip-title', 'loading-tip-line', 'loading-tip-keys', 'loading-label', 'loading-caption', 'loading-go', 'loading-canvas']) nodes.set(id, make(id));
  const canvasNode = nodes.get('loading-canvas');
  canvasNode.width = 0; canvasNode.height = 0;
  canvasNode.getBoundingClientRect = () => ({ width: 1600, height: 900 });
  canvasNode.addEventListener = () => {}; canvasNode.removeEventListener = () => {};
  canvasNode.getContext = () => glContext(canvasNode);
  const doc = { getElementById: (id) => nodes.get(id) || null };
  let clock = 0;
  const instance = new screen.LoadingScreen({ doc, now: () => clock });
  const exhibit = showcase.showcaseFor(LEVELS[5]);
  const opened = instance.play({ tip: tips.LOADING_TIPS[0], exhibit, onReady: () => { } });
  instance.stopLoop();
  assert.equal(opened, true, 'la schermata non si apre con un canvas');
  // La tele segue lo schermo: 16:9 resta 320x180, il modello non si stira.
  const size = screen.stageSize(1600 / 900);
  assert.equal(instance.width, size.width, 'larghezza della tele sbagliata');
  assert.equal(instance.height, size.height, 'altezza della tele sbagliata');
  assert.equal(instance.exhibitShown().id, exhibit.id, 'la vetrina non sa che soggetto mostra');
  assert.ok(instance.model, 'il modello non è in scena');
  assert.ok(instance.distance > 0, 'la camera non ha una distanza');
  assert.equal(instance.render(1.5), true, 'il fotogramma non si disegna');
  const expected = instance.distance * screen.zoomAt(1.5);
  assert.ok(Math.abs(instance.camera.position.z - expected) < 1e-6, 'lo zoom non è applicato alla camera');
  assert.ok(Math.abs(instance.model.rotation.y - screen.spinAt(1.5)) < 1e-6, 'il modello non ruota');
  // Lo spostamento arriva al modello, non alla camera: il fondo deve scorrere.
  const drift = screen.driftOffset(1.5, instance.distance);
  assert.ok(Math.abs(instance.model.position.x - drift.x) < 1e-6, 'il modello non si sposta di lato');
  assert.ok(Math.abs(instance.model.position.y - drift.y) < 1e-6, 'il modello non sale e scende');
  assert.ok(Math.abs(instance.model.position.z - drift.z) < 1e-6, 'il modello non va avanti e indietro');
  const before = instance.model.position.x;
  instance.render(9.5);
  assert.ok(Math.abs(instance.model.position.x - before) > 1e-3, 'il modello resta fermo nello spazio');
  clock = 6000;
  instance.tick(6000);
  assert.equal(instance.isArmed(), true, 'l’attesa non si apre sul palco finto');
  assert.ok(instance.model, 'il modello sparisce mentre si aspetta la conferma');
  instance.go();
  assert.equal(instance.model, null, 'alla chiusura il modello resta in memoria');
  assert.equal(nodes.get('loading-label').textContent, exhibit.label, 'il nome del soggetto non arriva a schermo');
  assert.ok(nodes.get('loading-caption').textContent.length > 10, 'la didascalia non arriva a schermo');
});

/* ---------- aggancio al gioco ---------- */

test('index.html ha la schermata con barra, percentuale e consiglio', () => {
  const html = read('./index.html');
  for (const id of ['loading', 'loading-canvas', 'loading-bar-fill', 'loading-percent', 'loading-step', 'loading-tip-title', 'loading-tip-line', 'loading-tip-keys', 'loading-label', 'loading-caption', 'loading-go']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  assert.ok(html.includes('class="overlay loading hidden"'), 'la schermata non parte nascosta');
});

test('style.css veste la schermata sopra tutto e rispetta chi non vuole animazioni', () => {
  const css = read('./src/style.css');
  assert.ok(css.includes('#loading {'), 'manca lo stile della schermata');
  assert.ok(/z-index: 80/.test(css), 'la schermata non sta sopra gli altri pannelli');
  assert.ok(css.includes('#loading-bar-fill'), 'manca la barra');
  assert.ok(css.includes('#loading.loading-flat #loading-canvas'), 'manca il ripiego senza WebGL');
  assert.ok(css.includes('prefers-reduced-motion'), 'manca il rispetto per chi riduce le animazioni');
  assert.ok(css.includes('.loading-go'), 'manca la riga del via');
  assert.ok(css.includes('loading-armed'), 'la schermata non segnala l’attesa');
});

test('main.js apre ogni tappa con il caricamento, non solo la prima', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'LoadingScreen', './loading-screen.js'), 'manca l’import della schermata');
  assert.ok(importsFrom(main, 'pickLoadingTip', './loading-tips.js'), 'manca l’import dei consigli');
  assert.ok(importsFrom(main, 'showcaseFor', './loading-showcase.js'), 'manca l’import della vetrina');
  assert.ok(main.includes('const loading = new LoadingScreen();'), 'la schermata non esiste');
  assert.ok(main.includes('function withLoading('), 'manca il giro con la barra');
  assert.ok(main.includes('function launchLevel('), 'manca l’ingresso con caricamento');
  assert.ok(main.includes('function launchDaily('), 'manca il caricamento della corsa del giorno');
  // Il ciclo si ferma mentre la schermata è aperta: niente due scene insieme.
  assert.ok(main.includes('if (loading.isOpen()) return;'), 'il ciclo non si ferma durante il caricamento');
  const stop = main.indexOf('if (loading.isOpen()) return;');
  assert.ok(main.indexOf('input.pollGamepads(dt)') > stop, 'il gioco consuma input durante il caricamento');
  // Tutti gli ingressi deliberati passano di lì.
  assert.ok(main.includes('launchLevel(resumeLevelIndex(progress))'), 'il pulsante Gioca salta la barra');
  // api.playLevel è il giro della mappa: a storia finita passa prima dalla
  // scelta della squadra, poi entra dal solito api.launchLevel, barra compresa.
  assert.ok(main.includes('ui.renderMenu(progress, api.playLevel, api.launchMinigame, api.openBossRushPanel)'), 'la mappa salta la barra');
  assert.ok(main.includes('ui.showWorldMap(progress, launchLevel, launchMinigame, openBossRushPanel)'), 'la scorciatoia mappa salta la barra');
  assert.ok(main.includes('launchLevel(g.levelIndex, { keepTeam: true })'), 'la riprova dopo il game over salta la barra');
  assert.ok(main.includes('launchDaily()'), 'la corsa del giorno salta la barra');
  // La zona che riparte dopo la morte non ricarica: si è già lì.
  assert.ok(main.includes('startLevel(index >= 0 ? index : g.levelIndex, { force: true, keepTeam: true });'), 'il riavvio della zona non deve ricaricare');
});

test('la barra non mente: il livello parte a barra piena', () => {
  const main = read('./src/main.js');
  const block = main.slice(main.indexOf('function withLoading('), main.indexOf('function launchLevel('));
  assert.ok(block.includes('onReady: start'), 'il livello non è agganciato alla fine della barra');
  assert.ok(block.includes('if (!opened) start();'), 'senza schermata il livello non parte');
  assert.ok(block.includes('touch: touchDevice'), 'il telefono non riceve la riga del tocco');
  const schermata = read('./src/loading-screen.js');
  assert.ok(schermata.includes('this.paintBar(1);'), 'la barra non si riempie prima del via');
  assert.ok(schermata.indexOf('this.paintBar(1);') < schermata.indexOf('ready();'), 'il livello parte prima che la barra sia piena');
  // Il tempo scaduto apre l'attesa; `go()` è l'unica strada verso `onReady`.
  assert.ok(schermata.includes('if (!this.armed) this.arm();'), 'il tempo scaduto non apre l’attesa');
  const go = schermata.slice(schermata.indexOf('  go() {'), schermata.indexOf('  attachGo() {'));
  assert.ok(go.includes('this.finish();'), 'la conferma non fa partire il livello');
  const tick = schermata.slice(schermata.indexOf('  tick(now'), schermata.indexOf('  finish() {'));
  assert.ok(!tick.includes('this.finish('), 'il ciclo fa partire il livello da solo');
});

console.log(`\n${passed} test sul caricamento superati.`);
