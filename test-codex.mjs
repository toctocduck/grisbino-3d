import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { CHARACTERS, GRISBINO_PRISONER } from './src/levels.js';
import { PanelViewer } from './src/panel-viewer.js';
import { fakeCanvas, fakeRenderer } from './test-dom.mjs';
import { FRIEND_LORE, HIDDEN_TEXT, codexEntry, codexComplete, hiddenCodexEntry } from './src/codex.js';
import { SHOTS } from './src/projectiles.js';
import { LEVELS } from './src/levels.js';

const read = (path) => readAll(new URL(path, import.meta.url));

// Visore senza WebGL: il renderer finto conta i disegni, il canvas finto basta
// a `resize` e ai listener sul contesto.
const makeViewer = () => {
  const renderer = fakeRenderer();
  return { viewer: new PanelViewer({ renderer }), renders: renderer.renders };
};

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

test('tutti i 30 amici hanno una scheda scritta', () => {
  assert.equal(Object.keys(CHARACTERS).length, 31);
  assert.equal(codexComplete(CHARACTERS), true);
  for (const [key, character] of Object.entries(CHARACTERS)) {
    const lore = FRIEND_LORE[key];
    assert.ok(lore, `manca la scheda di ${key}`);
    assert.ok(lore.lore.length >= 200, `scheda troppo corta per ${key}: ${lore.lore.length}`);
    assert.ok(lore.world && lore.world.length >= 3, `mondo mancante per ${key}`);
    assert.ok(character.name && character.title && character.line);
  }
});

test('nessuna scheda orfana o riferita a un amico inesistente', () => {
  for (const key of Object.keys(FRIEND_LORE)) {
    assert.ok(CHARACTERS[key], `scheda senza personaggio: ${key}`);
  }
});

test('Marie Antoine è un mago e conserva il nome doppio', () => {
  const lore = FRIEND_LORE.marie.lore;
  assert.ok(lore.startsWith('Marie Antoine è il mago spaziale'), lore.slice(0, 60));
  assert.ok(!/\bla maga\b|impigliata/.test(lore), 'genere sbagliato nella scheda');
  assert.equal(CHARACTERS.marie.name, 'Marie Antoine');
  assert.equal(CHARACTERS.marie.title, 'Marie Antoine, mago spaziale');
});

test('Luca è archeologo per passione e la sua battuta parla di scavi', () => {
  const entry = codexEntry(CHARACTERS.luca, 'luca');
  assert.ok(entry.lore.includes('archeolog'), 'la passione manca dalla scheda');
  assert.ok(entry.lore.includes('per passione'));
  assert.ok(entry.lore.includes('siti'), 'le buche devono diventare siti');
  assert.ok(entry.line.includes('archeologia'));
  assert.ok(entry.line.includes('sito'));
  assert.ok(entry.line.includes('badile'), 'il badile resta il suo chiodo fisso');
  assert.equal(entry.line, CHARACTERS.luca.line);
  assert.ok(entry.line.length <= 90, `battuta troppo lunga per il fumetto: ${entry.line.length}`);
});

test('Alexa è un arbusto di capperi e basta, non un ruolo nella band', () => {
  const entry = codexEntry(CHARACTERS.alexa, 'alexa');
  assert.ok(entry.lore.includes('arbusto di capperi'), 'Alexa è un arbusto di capperi');
  assert.ok(!/arbusto di capperi della band/.test(entry.lore), 'non è l’arbusto di capperi della band');
  assert.ok(/nessun ruolo nella band/.test(entry.lore), 'il testo deve escludere il ruolo');
  assert.ok(!/musicista|chitarrista|percussionista|corista/.test(entry.lore), 'non suona in un ruolo da band');
  assert.ok(entry.line.length <= 90, `battuta troppo lunga per il fumetto: ${entry.line.length}`);
});

test('Brisé è il gatto coi guanti del capitolo LX, non un gatto con gli stivali', () => {
  const entry = codexEntry(CHARACTERS.brise, 'brise');
  assert.ok(entry.lore.includes('gatto coi guanti'), 'il canone è il gatto coi guanti');
  assert.ok(entry.lore.includes('capitolo LX'), 'la scheda cita il capitolo del libro');
  assert.ok(entry.lore.includes('rivale'), 'Brisé è il rivale di Grisbino');
  assert.ok(/rivincita|vendetta/.test(entry.lore), 'vuole vendicarsi della sconfitta');
  assert.equal(entry.instrument, 'guanti');
  assert.ok(!/stival/i.test(entry.lore + entry.title + entry.line), 'gli stivali non fanno parte del canone');
  assert.ok(entry.line.includes('rivincita'));
  assert.ok(entry.line.length <= 90, `battuta troppo lunga per il fumetto: ${entry.line.length}`);
  assert.equal(CHARACTERS.brise.title, 'Brisé, gatto coi guanti');
  const rapanui = LEVELS.find((level) => level.id === 'rapanui');
  const cage = rapanui.friends.find((friend) => friend.name === 'Brisé');
  assert.equal(cage.title, 'Brisé, gatto coi guanti');
  assert.ok(!/stival/i.test(cage.line), 'anche la gabbia di Rapa Nui parla di guanti');
});

test('codexEntry restituisce i campi usati dalla vista', () => {
  const entry = codexEntry(CHARACTERS.joe, 'joe');
  assert.equal(entry.name, 'Joe');
  assert.equal(entry.key, 'joe');
  assert.equal(entry.title, CHARACTERS.joe.title);
  assert.equal(entry.instrument, 'flauto dolce');
  assert.ok(entry.lore.includes('papera'));
  assert.equal(codexEntry(null, 'x'), null);
});

test('un amico senza scheda non rompe la vista', () => {
  const entry = codexEntry({ name: 'Ignoto', title: 'Ignoto', color: 0x123456, line: 'Ciao.' }, 'ignoto');
  assert.equal(entry.world, 'Furryland');
  assert.equal(entry.instrument, null);
  assert.ok(entry.lore.includes('Ignoto'));
});

test('ogni amico liberabile nei livelli compare nella raccolta', () => {
  const names = new Set(Object.values(CHARACTERS).map((character) => character.name));
  const used = new Set();
  for (const level of LEVELS) for (const friend of level.friends || []) used.add(friend.name);
  // Grisbino in gabbia non è un amico da liberare: è lui quello da salvare, e
  // nella zona 7 la scheda della raccolta resta la sua, senza doppioni.
  assert.ok(used.has(GRISBINO_PRISONER.name), 'nessun livello ha Grisbino in gabbia');
  used.delete(GRISBINO_PRISONER.name);
  for (const name of used) assert.ok(names.has(name), `amico non in raccolta: ${name}`);
  assert.ok(used.size >= 20, `pochi amici usati: ${used.size}`);
});

test('il Grisbino in gabbia sta solo nella prima tappa delle indagini', () => {
  const caged = LEVELS.filter((level) => (level.friends || []).some((friend) => friend.name === GRISBINO_PRISONER.name));
  assert.deepEqual(caged.map((level) => level.id), ['indagini-1'], 'chi tiene Grisbino in gabbia');
  assert.equal(Object.values(CHARACTERS).some((character) => character.name === GRISBINO_PRISONER.name), false, 'il prigioniero è entrato nella raccolta');
});

test('il visore della raccolta disegna e ruota il modello', () => {
  const canvas = fakeCanvas({ width: 240, height: 260 });
  const { viewer, renders } = makeViewer();
  assert.equal(viewer.attach(canvas), true);
  assert.equal(viewer.show({ name: 'Elena', color: 0xc85a7a }), true);
  assert.ok(viewer.model);
  assert.ok(renders.length >= 1, 'nessun render al primo frame');
  assert.ok(viewer.model.userData.weaponProp, 'prop dell’arma assente nel visore');
  viewer.update(0.5);
  assert.ok(viewer.model.rotation.y > 0);
  assert.equal(viewer.show(null), false);
  assert.equal(viewer.attach(null), true);
});

const colorOf = (mesh) => {
  const color = mesh.material?.color;
  if (!color) return -1;
  return Number(typeof color.getHex === 'function' ? color.getHex() : color.value);
};
const meshesOf = (root) => { const list = []; root.traverse((o) => { if (o.isMesh) list.push(o); }); return list; };

test('la scheda di un amico non liberato è cieca: ogni testo diventa ???', () => {
  const entry = codexEntry(CHARACTERS.joe, 'joe');
  const hidden = hiddenCodexEntry(entry);
  for (const field of ['name', 'title', 'world', 'instrument', 'weapon', 'lore', 'line']) {
    assert.equal(hidden[field], HIDDEN_TEXT, `${field} non coperto`);
  }
  assert.equal(HIDDEN_TEXT, '???');
  assert.equal(hidden.key, 'joe', 'la chiave resta per il visore');
  assert.equal(hidden.color, CHARACTERS.joe.color, 'il colore serve alla sagoma');
  // La scheda vera non viene toccata: chi ha liberato l'amico la vede intera.
  assert.equal(entry.name, 'Joe');
  assert.ok(entry.lore.includes('papera'));
  assert.equal(hiddenCodexEntry(null), null);
  assert.equal(codexEntry(null, 'x'), null);
});

test('il visore dei bloccati è una sagoma nera, non un modello colorato', () => {
  const canvas = fakeCanvas({ width: 240, height: 260 });
  const { viewer } = makeViewer();
  assert.equal(viewer.attach(canvas), true);
  assert.equal(viewer.show({ name: 'Elena', color: 0xc85a7a }, { silhouette: true }), true);
  const meshes = meshesOf(viewer.model);
  assert.ok(meshes.length >= 6, 'sagoma vuota');
  for (const mesh of meshes) {
    assert.equal(colorOf(mesh), 0x000000, 'un pezzo conserva il colore');
    const type = mesh.material?.type || mesh.material?.constructor?.name || '';
    assert.ok(type.includes('Basic'), `materiale illuminato: ${type}`);
  }
  const first = meshes[0].material;
  assert.ok(meshes.every((mesh) => mesh.material === first), 'sagoma non uniforme: più materiali');
  // Tornando su un amico liberato il visore rimette i colori veri.
  assert.equal(viewer.show({ name: 'Elena', color: 0xc85a7a }), true);
  assert.ok(meshesOf(viewer.model).some((mesh) => colorOf(mesh) !== 0x000000), 'modello rimasto nero');
});

test('il visore si aggiorna anche fuori dal play e mostra la sagoma dei bloccati', () => {
  const main = read('./src/main.js');
  assert.equal(main.split('ui.updatePanelModel(dt)').length - 1, 1);
  const loop = main.slice(main.indexOf('function loop(now)'));
  assert.ok(loop.includes('ui.updatePanelModel(dt);'));
  const ui = read('./src/ui.js');
  assert.ok(ui.includes('viewer.showFriend(entry, { silhouette: !entry.freed });'));
  assert.ok(!ui.includes('else viewer.stop();'));
  assert.ok(ui.includes('this.viewer?.update(0);'));
});

test('la vista non stampa nome, mondo né scheda degli amici non liberati', () => {
  const ui = read('./src/ui.js');
  assert.match(ui, /import \{[^}]*codexEntry[^}]*\} from '\.\.\/codex\.js';/);
  assert.ok(ui.includes("const shown = entry.freed ? entry : hiddenCodexEntry(entry);"));
  assert.ok(ui.includes("element('span', 'codex-name', shown.name)"));
  assert.ok(ui.includes("detail.appendChild(element('h3', '', shown.title));"));
  assert.ok(ui.includes("element('p', 'codex-lore', shown.lore)"));
  assert.ok(ui.includes('«${shown.line}»'));
  assert.ok(ui.includes("'Amico non ancora liberato'"));
  assert.ok(ui.includes("swatch.style.background = entry.freed"));
  assert.ok(ui.includes(": '#1a1a1a';"));
  assert.ok(ui.includes("if (entry.freed && !entry.boss) card.dataset.friendKey = entry.key;"));
  assert.equal(ui.includes('Da liberare'), false, 'la scheda bloccata non deve dire Da liberare');
  const css = read('./src/style.css');
  assert.ok(css.includes('.codex-model-wrap.locked'));
  assert.equal(css.includes('grayscale(1) brightness(.28)'), false, 'la sagoma non è più il modello spento');
});

test('un contesto perso spegne il visore, il pannello dopo lo ricostruisce', () => {
  const canvas = fakeCanvas({ width: 240, height: 260 });
  const { viewer } = makeViewer();
  assert.equal(viewer.attach(canvas), true);
  const lost = canvas.listeners.get('webglcontextlost')?.[0];
  const back = canvas.listeners.get('webglcontextrestored')?.[0];
  assert.ok(lost && back, 'manca il controllo del contesto');
  const event = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
  lost(event);
  assert.equal(event.defaultPrevented, true, 'il contesto perso va dichiarato recuperabile');
  assert.equal(viewer.ok, false, 'senza contesto il visore non è vivo');
  assert.equal(viewer.show({ name: 'Elena', color: 0xc85a7a }), false, 'senza contesto non si mostra nulla');
  // Il pannello dopo riparte da zero invece di restare nero per sempre.
  const broken = viewer.renderer;
  assert.equal(viewer.attach(canvas), true);
  assert.notEqual(viewer.renderer, broken, 'il visore non deve riusare il contesto perso');
  assert.equal(viewer.show({ name: 'Elena', color: 0xc85a7a }), true);
  back();
  assert.equal(viewer.ok, true);
});

test('un disegno che esplode non ferma il loop: il visore si spegne', () => {
  const canvas = fakeCanvas({ width: 240, height: 260 });
  const { viewer } = makeViewer();
  assert.equal(viewer.attach(canvas), true);
  assert.equal(viewer.show({ name: 'Elena', color: 0xc85a7a }), true);
  viewer.renderer.render = () => { throw new Error('boom'); };
  viewer.update(0.1);
  assert.equal(viewer.ok, false);
  // Ricostruito, torna a girare senza portarsi dietro l'errore.
  assert.equal(viewer.attach(canvas), true);
  assert.equal(viewer.show({ name: 'Elena', color: 0xc85a7a }), true);
});

test('la scheda dice anche il colpo, con il nome che mostra l’HUD', () => {
  // Il colpo a distanza è un'altra cosa dall'arma da mischia: la scheda porta
  // tutti e due, e il nome del colpo è quello di `SHOTS`, lo stesso che l'HUD
  // stampa accanto alle munizioni.
  for (const [key, character] of Object.entries(CHARACTERS)) {
    const entry = codexEntry(character, key);
    assert.ok(entry.shot, `${key}: scheda senza colpo`);
    assert.equal(entry.shot, SHOTS[key].name, `${key}: il colpo della scheda non è quello in campo`);
    assert.ok(entry.weapon, `${key}: scheda senza arma`);
  }
  // Il colpo di Grisbino esiste anche se non ha una scheda: è l'esempio da cui
  // è partita la richiesta.
  assert.equal(SHOTS.grisbino.name, 'Palla di pelo');
  // Su una scheda bloccata il colpo sparisce come tutto il resto.
  const alex = codexEntry(CHARACTERS.alex, 'alex');
  assert.equal(alex.shot, 'Plettro sonico');
  assert.equal(hiddenCodexEntry(alex).shot, HIDDEN_TEXT);
  // La riga sta sotto la natura, solo per gli amici liberati e mai per i boss.
  const ui = read('./src/ui/codex.js');
  assert.ok(ui.includes("if (entry.freed && !entry.boss && shown.shot) detail.appendChild(element('p', 'codex-shot', `Colpo: ${shown.shot}`));"),
    'la scheda non stampa il colpo');
  const affinityAt = ui.indexOf("element('p', 'codex-affinity'");
  const shotAt = ui.indexOf("element('p', 'codex-shot'");
  assert.ok(affinityAt > 0 && shotAt > affinityAt, 'il colpo deve stare sotto la natura');
  const css = read('./src/style.css');
  assert.match(css, /\.codex-shot \{[^}]*font-size: calc\(12px/, 'manca lo stile della riga del colpo');
  assert.match(css, /\.codex-shot \{[^}]*font-weight: 800/, 'la riga del colpo non si distingue dal testo');
});

test('sui pannelli chiari il testo non è giallo: usa il rosso del ritaglio', () => {
  const css = read('./src/style.css');
  const ruleOf = (selector) => {
    const start = css.indexOf(`${selector} {`);
    assert.ok(start >= 0, `manca la regola ${selector}`);
    return css.slice(start, css.indexOf('}', start));
  };
  // Il giallo #ffe14a va bene sul buio, non sulla scheda chiara: lì sparisce.
  for (const selector of ['.codex-affinity', '.pause-check.active']) {
    const body = ruleOf(selector);
    assert.equal(/color:\s*(#ffe14a|var\(--y\))/.test(body), false, `${selector} ha ancora il testo giallo sul chiaro`);
    assert.match(body, /color: var\(--r\)/, `${selector} non usa il rosso leggibile`);
  }
  // Il rosso è quello che si vede già nel pannello, non un colore nuovo.
  assert.match(ruleOf('.codex-line'), /border-left: 4px solid var\(--r\)/, 'il ritaglio non ha più il bordo rosso');
});

console.log(`\n${passed} test sulla raccolta amici superati`);
