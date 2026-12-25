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
  const canvas = { width: 0, height: 0, clientWidth: 240, clientHeight: 260 };
  const viewer = new PanelViewer();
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
