import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';

import { FINAL_LEVEL } from './src/credits.js';
import { normalizeProgress } from './src/progression.js';
import { canonicalProgress } from './src/savefile.js';
import { BOSS_RUSH_BOSSES, bossRushCodexUnlocked, normalizeBossRushRecord } from './src/boss-rush.js';
import { BOSS_CODEX_SLUGS, BOSS_LORE, bossCodexEntries } from './src/codex.js';
import { bossKit } from './src/boss-attacks.js';
import { BOSS_MODEL_SCALE, buildBossModel } from './src/models.js';
import { PanelViewer, VIEWER_FRAMES } from './src/panel-viewer.js';
import { fakeCanvas, fakeRenderer } from './test-dom.mjs';

const read = (path) => readAll(new URL(path, import.meta.url));

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

/** Una partita chiusa, con la gabbia svuotata o ferma al boss indicato. */
const cleared = (bosses = BOSS_RUSH_BOSSES.length) => normalizeProgress({
  best: { [FINAL_LEVEL.id]: { gems: 0, friends: 0, done: true } },
  bossrush: { best: 4200, cleared: bosses, runs: 3 },
});

const meshesOf = (root) => { const list = []; root.traverse((o) => { if (o.isMesh) list.push(o); }); return list; };

test('ogni boss della gabbia ha una scheda con titolo, mondo e descrizione', () => {
  assert.equal(BOSS_CODEX_SLUGS.length, BOSS_RUSH_BOSSES.length);
  assert.equal(new Set(BOSS_CODEX_SLUGS).size, BOSS_CODEX_SLUGS.length, 'due boss con lo stesso slug');
  assert.equal(Object.keys(BOSS_LORE).length, BOSS_CODEX_SLUGS.length, 'schede orfane o mancanti');
  BOSS_RUSH_BOSSES.forEach((boss, index) => {
    const slug = BOSS_CODEX_SLUGS[index];
    const lore = BOSS_LORE[slug];
    assert.ok(lore, `manca la scheda di ${boss.name}`);
    // Il nome vero sta nella tabella dei boss e la scheda lo mostra accanto: il
    // titolo può ripeterlo (Brisé) o descrivere il mestiere (Sindaca di
    // Gossolombolo), ma deve stare in una riga.
    assert.ok(lore.title.length >= 3 && lore.title.length <= 60, `titolo fuori misura per ${boss.name}: ${lore.title}`);
    assert.ok(lore.world && lore.world.length >= 3, `mondo mancante per ${boss.name}`);
    assert.ok(lore.lore.length >= 200, `scheda troppo corta per ${boss.name}: ${lore.lore.length}`);
    assert.ok(lore.line && lore.line.length <= 90, `battuta fuori misura per ${boss.name}`);
  });
});

test('le schede dei boss restano chiuse finché la gabbia non è vuota', () => {
  assert.equal(bossRushCodexUnlocked({}), false);
  assert.deepEqual(bossCodexEntries({}), []);
  // Partita finita ma gabbia ferma al quarto boss: niente schede.
  assert.equal(bossRushCodexUnlocked(cleared(4)), false);
  assert.deepEqual(bossCodexEntries(cleared(4)), []);
  // Un record più alto di sette non deve sbloccare più di sette schede.
  assert.equal(bossRushCodexUnlocked(normalizeProgress({ bossrush: { cleared: 99 } })), false, 'serve la partita chiusa');
  assert.equal(bossRushCodexUnlocked(cleared()), true);
  assert.equal(bossCodexEntries(cleared()).length, BOSS_RUSH_BOSSES.length);
});

test('lo sblocco sopravvive al salvataggio esportato', () => {
  const progress = cleared(7);
  assert.deepEqual(progress.bossrush, { best: 4200, cleared: 7, runs: 3 });
  const exported = canonicalProgress(progress);
  assert.equal(bossRushCodexUnlocked(exported), true);
  assert.equal(bossCodexEntries(exported).length, 7);
  assert.equal(normalizeBossRushRecord({ cleared: 7 }).cleared, 7);
});

test('la scheda di un boss porta con sé tipo, colore e posto in fila', () => {
  const entries = bossCodexEntries(cleared());
  entries.forEach((entry, index) => {
    const boss = BOSS_RUSH_BOSSES[index];
    assert.equal(entry.boss, true);
    assert.equal(entry.freed, true, 'un boss sbloccato non ha sagoma nera');
    assert.equal(entry.order, index + 1);
    assert.equal(entry.name, boss.name);
    assert.equal(entry.kind, boss.kind);
    assert.equal(entry.color, boss.color);
    assert.equal(entry.hp, boss.hp);
    assert.equal(entry.key, `boss-${BOSS_CODEX_SLUGS[index]}`);
    assert.equal(entry.weapon, null, 'un boss non è un amico con un\'arma');
    assert.equal(entry.instrument, null);
    assert.ok(entry.lore.length >= 200);
  });
  assert.equal(new Set(entries.map((entry) => entry.key)).size, 7, 'chiavi ripetute');
});

test('il modello del boss è quello che si combatte: scala, tipo e arma', () => {
  assert.equal(BOSS_MODEL_SCALE, 2.1);
  for (const boss of BOSS_RUSH_BOSSES) {
    const model = buildBossModel(boss);
    const meshes = meshesOf(model);
    assert.ok(meshes.length >= 6, `modello vuoto per ${boss.name}`);
    assert.equal(model.scale.x, BOSS_MODEL_SCALE);
    assert.equal(model.userData.hover, false, 'un boss non fluttua');
    assert.ok(model.userData.inner, `manca l'oscillazione per ${boss.name}`);
    const weapon = bossKit(boss.kind).weapon;
    assert.equal(Boolean(model.userData.weaponProp), Boolean(weapon), `arma sbagliata per ${boss.name}`);
    if (weapon) assert.ok(model.children.includes(model.userData.weaponProp), 'arma fuori dal modello');
  }
});

/* ---------- le due figure, non creature ---------- */

/** Il colore di un materiale, sia con three vero sia con il finto dei test. */
const colorOf = (mesh) => {
  const color = mesh?.material?.color;
  if (!color) return null;
  return typeof color.getHex === 'function' ? color.getHex() : color.value;
};
const colorsOf = (model) => meshesOf(model).map(colorOf);

test('il Magnate di Marte è una figura col fez rosso, non una creatura', () => {
  const magnate = buildBossModel({ kind: 'magnate', name: 'Il Magnate di Marte', color: 0xe8e0d8 });
  const colors = colorsOf(magnate);
  assert.ok(meshesOf(magnate).length > 20, 'il Magnate è ancora la creatura sferica');
  assert.ok(colors.includes(0xc0392b), 'manca il fez rosso');
  assert.ok(colors.includes(0x14141a), 'manca la giacca scura');
  assert.ok(colors.includes(0xf0d2b4), 'manca la faccia');
  assert.ok(colors.includes(0xf4f4f0), 'manca la camicia bianca');
  // La nappa del fez e la spilla a razzo: i due dettagli che lo fanno leggere
  // come un padrone di casa marziano e non come un uomo qualunque.
  assert.ok(colors.includes(0x101010), 'manca la nappa nera');
  assert.ok(colors.includes(0xff7a2a), 'manca la spilla a razzo');
  // La figura oscilla dentro il gruppo, non con tutta l'inquadratura.
  assert.equal(magnate.userData.inner.parent, magnate, 'l oscillazione muove il modello intero');
  assert.equal(magnate.userData.hover, false);
  // L'AntiRazzoPupazzo ha lo stesso tipo e deve restare la creatura coi tentacoli.
  const pupazzo = buildBossModel({ kind: 'magnate', name: 'L’AntiRazzoPupazzo', color: 0xe8e0d8 });
  assert.ok(!colorsOf(pupazzo).includes(0xc0392b), 'il fez è finito anche all AntiRazzoPupazzo');
  assert.ok(!colorsOf(pupazzo).includes(0xf0d2b4), 'la faccia del Magnate è finita all AntiRazzoPupazzo');
});

test('Santa Bonarda in persona è la statua che cammina', () => {
  const santa = buildBossModel({ kind: 'bigot', name: 'Santa Bonarda in Persona', color: 0x6a4a5a });
  const colors = colorsOf(santa);
  // Gli stessi tre colori del cimelio: veste chiara, oro, e la pelle al posto
  // della pietra, perché qui è viva.
  assert.ok(colors.includes(0xe8e2d0), 'manca la veste chiara della statua');
  assert.ok(colors.includes(0xd9b23a), 'manca l oro della statua');
  assert.ok(colors.includes(0xf0d6bc), 'manca la pelle: è ancora di pietra');
  // L'aureola è un anello vero sopra la testa, come nel cimelio.
  const halo = meshesOf(santa).find((mesh) => mesh.geometry?.constructor?.name === 'TorusGeometry');
  assert.ok(halo, 'manca l aureola');
  assert.ok(halo.position.y > 1.6, 'l aureola non sta sopra la testa');
  // Più alta della creatura generica dello stesso tipo: è una figura, non un sasso.
  const bigot = buildBossModel({ kind: 'bigot', name: 'Il Gran Neo-bigotto', color: 0x4a3a5a });
  const top = (model) => Math.max(...meshesOf(model).map((mesh) => mesh.position.y));
  assert.ok(top(santa) > top(bigot), 'la santa non si distingue dalla creatura del suo tipo');
  assert.ok(!colorsOf(bigot).includes(0xe8e2d0), 'la veste della santa è finita al neo-bigotto');
});

test('Boss in campo e raccolta montano lo stesso modello, non due copie', () => {
  const entities = read('./src/entities.js');
  assert.ok(entities.includes('buildBossModel(base)'), 'il boss in campo non usa il modello condiviso');
  assert.equal(entities.includes("if (def.kind === 'cat')"), false, 'resta la copia del gatto nel costruttore');
  assert.ok(entities.includes('this.weaponProp = this.mesh.userData.weaponProp || null;'), 'l\'arma non esce dal modello');
  const models = read('./src/models.js');
  assert.ok(models.includes('export function buildBossModel('));
  assert.ok(models.includes('export const BOSS_MODEL_SCALE'));
});

test('il visore della raccolta ha un\'inquadratura per i boss', () => {
  assert.ok(VIEWER_FRAMES.boss, 'manca l\'inquadratura del boss');
  assert.ok(VIEWER_FRAMES.boss.position[2] > VIEWER_FRAMES.friend.position[2], 'la camera non arretra');
  assert.ok(VIEWER_FRAMES.boss.target[1] > VIEWER_FRAMES.friend.target[1], 'il bersaglio resta basso');
  const canvas = fakeCanvas({ width: 240, height: 260 });
  const viewer = new PanelViewer({ renderer: fakeRenderer() });
  assert.equal(viewer.attach(canvas), true);
  const boss = bossCodexEntries(cleared())[0];
  assert.equal(viewer.showBoss(boss), true);
  assert.equal(viewer.kind, 'boss');
  assert.ok(meshesOf(viewer.model).length >= 6);
  viewer.update(0.5);
  assert.ok(viewer.model.rotation.y > 0, 'il boss non gira nella scheda');
  assert.equal(viewer.showBoss(null), false);
});

test('la raccolta mostra i boss dopo gli amici e lo dice nel conteggio', () => {
  const ui = read('./src/ui.js');
  assert.ok(ui.includes('return [...friends, ...bossCodexEntries(progress)];'));
  assert.ok(ui.includes("`codex-card${entry.boss ? ' boss' : ''}"));
  assert.ok(ui.includes('if (entry.boss) viewer.showBoss(entry);'));
  assert.ok(ui.includes('boss della gabbia: ${bosses.length}'));
  assert.ok(ui.includes('${entry.world} · boss ${entry.order} di ${BOSS_RUSH_BOSSES.length} · ${entry.hp} cuori'));
  assert.ok(ui.includes("if (entry.freed && !entry.boss) detail.appendChild(element('p', 'codex-affinity', natureSummary(entry.name)));"), 'la natura di un boss non esiste');
  assert.ok(ui.includes('Battuto nella gabbia dei sette: scheda e modello sbloccati.'));
  assert.ok(ui.includes('I sette boss hanno ora una scheda e un modello nella Raccolta amici.'));
  const css = read('./src/style.css');
  assert.ok(css.includes('.codex-card.boss'), 'manca lo stacco visivo delle schede dei boss');
  const html = read('./index.html');
  assert.ok(html.includes('aria-label="Schede degli amici e dei boss della gabbia"'));
});

test('l\'ultimo boss non aggiunge una scheda in più del dovuto', () => {
  const entries = bossCodexEntries(cleared(6));
  assert.deepEqual(entries, [], 'sei boss battuti non bastano');
  const seven = bossCodexEntries(cleared(7));
  assert.equal(seven.at(-1).name, BOSS_RUSH_BOSSES.at(-1).name);
  assert.equal(seven.at(-1).order, 7);
});

console.log(`\n${passed} test sulle schede dei boss nella raccolta superati.`);
