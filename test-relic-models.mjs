import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { COLLECTIBLES } from './src/collectibles.js';
import {
  RELIC_PARTS, RELIC_TWEAKS, RELIC_FALLBACK_SLUG, RELIC_BASE_Y, RELIC_TARGET_SIZE,
  RELIC_SCALE_MIN, RELIC_SCALE_MAX, buildRelicModel, hasRelicModel, relicExtent, relicParts, relicSlug,
} from './src/relic-models.js';
import { PanelViewer, VIEWER_FRAMES } from './src/panel-viewer.js';
import { fakeCanvas, fakeRenderer } from './test-dom.mjs';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));

const TYPES = new Set(['box', 'cyl', 'cone', 'ball', 'ring', 'gem']);

/** Ingombro dei pezzi, senza three: serve a capire se un modello è vuoto o enorme. */
function bounds(parts) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const part of parts) {
    const s = part.s || [], p = part.p || [0, 0, 0];
    const half = [
      part.t === 'box' ? s[0] / 2 : part.t === 'cyl' ? Math.max(s[0], s[1]) : part.t === 'cone' ? s[0] : part.t === 'ball' || part.t === 'gem' ? s[0] : s[0] + s[1],
      part.t === 'box' ? s[1] / 2 : part.t === 'cyl' ? s[2] / 2 : part.t === 'cone' ? s[1] / 2 : part.t === 'ball' ? s[0] : part.t === 'gem' ? s[0] : s[1],
      part.t === 'box' ? s[2] / 2 : part.t === 'cyl' ? Math.max(s[0], s[1]) : part.t === 'cone' ? s[0] : part.t === 'ball' || part.t === 'gem' ? s[0] : s[0] + s[1],
    ];
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i] - half[i]);
      max[i] = Math.max(max[i], p[i] + half[i]);
    }
  }
  return { min, max, size: max.map((value, i) => value - min[i]) };
}

test('tutti e sessanta i cimeli hanno un modello, nessuno usa il ripiego', () => {
  assert.equal(COLLECTIBLES.length, 60);
  const missing = COLLECTIBLES.filter((item) => !hasRelicModel(item)).map((item) => item.id);
  assert.deepEqual(missing, [], `senza modello: ${missing.join(', ')}`);
  for (const item of COLLECTIBLES) assert.notEqual(relicSlug(item), RELIC_FALLBACK_SLUG, item.id);
});

test('sessanta cimeli, sessanta modelli diversi', () => {
  const signatures = new Map();
  for (const item of COLLECTIBLES) {
    const key = JSON.stringify(relicParts(item));
    assert.equal(signatures.has(key), false, `${item.id} è identico a ${signatures.get(key)}`);
    signatures.set(key, item.id);
  }
  assert.equal(signatures.size, COLLECTIBLES.length);
});

test('ogni modello è fatto di pochi pezzi grossi, tutti dentro mezzo metro', () => {
  for (const item of COLLECTIBLES) {
    const parts = relicParts(item);
    assert.ok(parts.length >= 2, `${item.id}: un pezzo solo non è un oggetto`);
    assert.ok(parts.length <= 10, `${item.id}: ${parts.length} pezzi, troppo per una lettura a distanza`);
    for (const part of parts) {
      assert.ok(TYPES.has(part.t), `${item.id}: primitiva sconosciuta ${part.t}`);
      assert.ok(Array.isArray(part.p) && part.p.length === 3, `${item.id}: posizione mancante`);
      assert.equal(Number.isInteger(part.c), true, `${item.id}: colore mancante`);
      assert.ok(part.c >= 0 && part.c <= 0xffffff, `${item.id}: colore fuori scala`);
      assert.ok((part.s || []).every((value) => Number.isFinite(value) && value > 0), `${item.id}: misura non valida`);
    }
    const box = bounds(parts);
    const size = [...box.size].sort((a, b) => b - a);
    assert.ok(size[0] >= 0.2, `${item.id}: troppo piccolo (${size[0].toFixed(2)})`);
    assert.ok(size[0] <= 0.62, `${item.id}: ingombro ${size[0].toFixed(2)}`);
    // Due assi larghi: un foglio è sottile per natura, un oggetto non è un filo.
    assert.ok(size[1] >= 0.12, `${item.id}: secondo asse ${size[1].toFixed(2)}`);
    // Appoggiati a terra: la base sta vicino allo zero, non sotto il pavimento.
    assert.ok(box.min[1] > -0.16, `${item.id}: sprofonda (${box.min[1].toFixed(2)})`);
  }
});

test('tutti i cimeli hanno lo stesso peso in scena, con la base sul piedistallo', () => {
  for (const item of COLLECTIBLES) {
    const parts = relicParts(item);
    const extent = relicExtent(parts);
    const model = buildRelicModel(item);
    const scale = model.userData.relicScale;
    assert.ok(scale >= RELIC_SCALE_MIN && scale <= RELIC_SCALE_MAX, `${item.id}: scala ${scale}`);
    // Il disegno grezzo varia molto (0,20 il bottone, 0,92 il flauto): dopo la
    // misura comune l'ingombro più grande è lo stesso per tutti.
    const size = model.userData.relicSize;
    assert.ok(Math.abs(Math.max(...size) - RELIC_TARGET_SIZE) < 0.002, `${item.id}: ingombro ${Math.max(...size).toFixed(3)}`);
    // Lo spostamento dei pezzi deve portare il punto più basso su RELIC_BASE_Y
    // e il centro orizzontale sull'asse di rotazione, o il cimelio balla.
    const shift = [
      model.children[0].position.x - (parts[0].p?.[0] ?? 0),
      model.children[0].position.y - (parts[0].p?.[1] ?? 0),
      model.children[0].position.z - (parts[0].p?.[2] ?? 0),
    ];
    assert.ok(Math.abs((extent.min[1] + shift[1]) * scale - RELIC_BASE_Y) < 0.005, `${item.id}: base ${((extent.min[1] + shift[1]) * scale).toFixed(3)}`);
    assert.ok(Math.abs((extent.centre[0] + shift[0]) * scale) < 0.005, `${item.id}: centro x`);
    assert.ok(Math.abs((extent.centre[2] + shift[2]) * scale) < 0.005, `${item.id}: centro z`);
  }
  // Il bottone e il flauto partivano da ingombri cinque volte diversi.
  const smallest = relicExtent(relicParts('torneo/bottone')).size;
  const biggest = relicExtent(relicParts('band/flauto')).size;
  assert.ok(Math.max(...biggest) > Math.max(...smallest) * 2, 'la tabella deve restare grezza: la misura la fa il modello');
});

test('le varianti distinguono i cimeli che si ripetono in due regioni', () => {
  const doubles = [
    ['legacy-rapanui/flauto', 'flauto'],
    ['finale/badile', 'badile'],
    ['legacy-rapanui/antenna', 'antenna'],
    ['legacy-marte/bob', 'bob'],
    ['legacy-marte/brochure', 'brochure'],
  ];
  assert.equal(Object.keys(RELIC_TWEAKS).length, doubles.length);
  for (const [id, slug] of doubles) {
    const variante = relicParts(id);
    const base = relicParts(slug);
    assert.ok(RELIC_TWEAKS[id], `manca la variante ${id}`);
    assert.ok(variante.length > base.length, `${id} non aggiunge niente`);
    assert.equal(variante.slice(0, base.length).length, base.length, 'la variante deve partire dalla base');
  }
});

test('lo slug si ricava da id, slug o oggetto', () => {
  assert.equal(relicSlug('band/plettro'), 'plettro');
  assert.equal(relicSlug('plettro'), 'plettro');
  assert.equal(relicSlug({ id: 'finale/bob' }), 'bob');
  assert.equal(relicSlug({ slug: 'moai', id: 'x/y' }), 'moai');
  assert.equal(relicSlug(null), '');
  assert.equal(relicSlug({}), '');
});

test('un modello pronto è un gruppo di mesh con la sua memoria', () => {
  for (const item of COLLECTIBLES) {
    const model = buildRelicModel(item);
    assert.equal(model.isGroup, true, item.id);
    assert.equal(model.userData.relicSlug, relicSlug(item));
    assert.equal(model.userData.relicId, item.id);
    assert.equal(model.children.length, relicParts(item).length);
    for (const child of model.children) {
      assert.equal(child.isMesh, true, `${item.id}: figlio non mesh`);
      assert.ok(child.geometry, `${item.id}: geometria mancante`);
      assert.ok(child.material, `${item.id}: materiale mancante`);
      assert.equal(child.material.flatShading, true, `${item.id}: il cimelio deve avere facce piatte`);
    }
  }
});

test('uno slug sconosciuto non rompe niente: c’è il cimelio di riserva', () => {
  const model = buildRelicModel({ id: 'band/inventato', name: 'Boh' });
  assert.ok(model.children.length > 0);
  assert.equal(model.userData.relicSlug, 'inventato');
  assert.ok(RELIC_PARTS[RELIC_FALLBACK_SLUG].length > 0);
  const parts = relicParts('slug-inesistente');
  assert.equal(parts.length, RELIC_PARTS[RELIC_FALLBACK_SLUG].length);
});

test('il mondo usa i modelli: la gemma uguale per tutti non c’è più', () => {
  const entities = read('./src/entities.js');
  assert.match(entities, /import \{ buildRelicModel \} from '\.\/relic-models\.js';/);
  assert.match(entities, /const stone = buildRelicModel\(def\);/);
  assert.equal(entities.includes('new THREE.DodecahedronGeometry(0.32)'), false, 'la vecchia gemma è ancora lì');
});

test('il visore dei pannelli sa mostrare un cimelio, con la sua inquadratura', () => {
  const canvas = fakeCanvas({ width: 240, height: 240 });
  const viewer = new PanelViewer({ renderer: fakeRenderer() });
  assert.equal(viewer.attach(canvas), true);
  const item = COLLECTIBLES[0];
  assert.equal(viewer.showRelic(item), true);
  assert.ok(viewer.model, 'manca il modello');
  assert.equal(viewer.kind, 'relic');
  assert.equal(viewer.camera.position.z, VIEWER_FRAMES.relic.position[2]);
  assert.ok(viewer.camera.position.y < VIEWER_FRAMES.friend.position[1], 'la camera dei cimeli deve stare più vicina');
  assert.equal(viewer.model.userData.relicId, item.id);
  viewer.update(0.5);
  assert.ok(viewer.model.rotation.y > 0);
  // La sagoma dei non trovati è lo stesso trattamento degli amici bloccati.
  assert.equal(viewer.showRelic(item, { silhouette: true }), true);
  const black = viewer.model.children.every((mesh) => Number(mesh.material.color?.getHex?.() ?? mesh.material.color?.value) === 0);
  assert.equal(black, true, 'la sagoma non è nera');
  // Torna a un amico senza perdere il contesto.
  assert.equal(viewer.showFriend({ name: 'Elena', color: 0xc85a7a }), true);
  assert.equal(viewer.kind, 'friend');
  assert.equal(viewer.showRelic(null), false);
});

test('il pannello dei cimeli ha il suo riquadro e un solo canvas per due schede', () => {
  const html = read('./index.html');
  assert.ok(html.includes('id="collection-model-wrap"'), 'manca il riquadro del modello');
  assert.ok(html.includes('id="collection-detail"'), 'manca la scheda del cimelio');
  assert.ok(html.includes('class="collection-layout"'), 'manca il layout a due colonne');
  assert.equal((html.match(/id="codex-model"/g) || []).length, 1, 'il canvas del visore deve essere uno solo');
  const ui = read('./src/ui.js');
  assert.match(ui, /ensureViewer\('collection-model-wrap'\)/);
  assert.match(ui, /viewer\.showRelic\(item, \{ silhouette: !has \}\)/);
  assert.match(ui, /if \(canvas\.parentElement !== host\) \{/);
  assert.match(ui, /host\.insertBefore\(canvas, host\.firstChild \|\| null\);/);
  assert.match(ui, /this\.collectionButtons\[index\] = card;/);
  assert.match(ui, /updatePanelModel\(dt\)/);
  const main = read('./src/main.js');
  assert.match(main, /ui\.updatePanelModel\(dt\);/);
  assert.equal((main.match(/new THREE\.WebGLRenderer/g) || []).length, 1, 'un solo renderer di gioco');
  const css = read('./src/style.css');
  assert.match(css, /\.collection-layout \{[^}]*grid-template-columns/);
  assert.match(css, /\.collection-model-wrap \{[^}]*aspect-ratio/);
  assert.match(css, /\.collection-model-wrap\.locked/);
  assert.match(css, /\.relic\.active \{[^}]*outline/);
  assert.match(css, /@media \(max-width: 760px\) \{ \.collection-layout \{ grid-template-columns: 1fr; \} \}/);
});

test('la raccolta mostra nome, descrizione e stato del cimelio scelto', () => {
  const ui = read('./src/ui.js');
  assert.match(ui, /renderCollectionDetail\(progress = this\.collectionProgress\)/);
  assert.match(ui, /element\('h3', '', has \? item\.name : 'Cimelio non trovato'\)/);
  assert.match(ui, /Trovato: modello e scheda sbloccati\./);
  assert.match(ui, /Mancante: la sagoma mostra la forma, ma non i colori\./);
  assert.match(ui, /element\('button', `relic\$\{has \? ' found' : ''\}/);
  assert.match(ui, /this\.selectCollection\(index\)/);
  assert.match(ui, /this\.viewer\?\.resize\(canvas\?\.clientWidth \|\| 240, canvas\?\.clientHeight \|\| 220\);/);
});

console.log(`\n${passed} test sui modelli dei cimeli superati`);
