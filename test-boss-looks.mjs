// L'aspetto dei boss: una scheda per nome, e nessuno che somigli alla truppa.
//
// Fino alla 0.97.0 i boss delle tappe 1-4 di ogni zona erano la truppa di zona
// con un altro nome: stesso corpo, stesso colore, stessa faccia. Qui si verifica
// che ogni boss del gioco abbia la sua scheda in src/boss-looks.js, che nessuna
// scheda sia la copia di un'altra, che ogni accessorio nominato esista davvero
// in src/boss-parts.js e che il modello lo monti senza rompere la scala del boss.
import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';

import { LEVELS, LEVEL_BLOCKS } from './src/levels.js';
import { BOSS_RUSH_BOSSES } from './src/boss-rush.js';
import { bossKit } from './src/boss-attacks.js';
import { BOSS_MODEL_SCALE, buildBossModel, buildCreature, NOCI_BOSS } from './src/models.js';
import {
  BOSS_LOOKS,
  BOSS_LOOK_PARTS,
  BOSS_OWN_FIGURES,
  bossLook,
  bossLookSignature,
} from './src/boss-looks.js';
import { BOSS_PART_BUILDERS } from './src/boss-parts.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };
const read = (path) => readAll(new URL(path, import.meta.url));

const meshesOf = (root) => {
  const list = [];
  root.traverse((object) => { if (object.isMesh) list.push(object); });
  return list;
};
const colorsOf = (model) => meshesOf(model).map((mesh) => {
  const color = mesh?.material?.color;
  if (!color) return null;
  return typeof color.getHex === 'function' ? color.getHex() : color.value;
});
const bossNames = () => {
  const names = new Set();
  for (const level of LEVELS) if (level.boss?.name) names.add(level.boss.name);
  for (const boss of BOSS_RUSH_BOSSES) if (boss.name) names.add(boss.name);
  return [...names];
};

test('ogni boss del gioco ha una scheda d aspetto', () => {
  const missing = bossNames().filter((name) => !bossLook(name));
  assert.deepEqual(missing, [], `boss senza scheda: ${missing.join(', ')}`);
});

test('due boss non hanno la stessa firma', () => {
  const seen = new Map();
  for (const name of bossNames()) {
    const signature = bossLookSignature(bossLook(name));
    assert.ok(!seen.has(signature), `${name} è identico a ${seen.get(signature)} (${signature})`);
    seen.set(signature, name);
  }
});

test('nessun boss di tappa è la truppa di zona senza segni', () => {
  // Le tappe 1-4 sono il posto dove il difetto si vedeva: quattro boss per zona
  // con il corpo e il colore del nemico. Ora ognuno ha almeno un accessorio.
  for (const block of LEVEL_BLOCKS) {
    for (const level of block.levels.slice(0, 4)) {
      if (BOSS_OWN_FIGURES.includes(level.boss.name)) continue;   // corpo suo, non accessori
      const spec = bossLook(level.boss.name);
      assert.ok(spec, `${level.id}: manca la scheda`);
      assert.ok(spec.parts.length >= 1, `${level.id}: ${level.boss.name} è ancora nudo`);
    }
  }
});

test('dentro una zona i quattro boss di tappa si distinguono fra loro', () => {
  for (const block of LEVEL_BLOCKS) {
    const signatures = block.levels.slice(0, 4).map((level) => bossLookSignature(bossLook(level.boss.name)));
    assert.equal(new Set(signatures).size, 4, `${block.id}: ${signatures.join(' / ')}`);
  }
});

test('gli accessori nominati esistono e hanno un costruttore', () => {
  for (const [name, spec] of Object.entries(BOSS_LOOKS)) {
    for (const part of spec.parts) {
      assert.ok(BOSS_LOOK_PARTS.includes(part), `${name}: pezzo non in elenco (${part})`);
      assert.equal(typeof BOSS_PART_BUILDERS[part], 'function', `${name}: pezzo senza costruttore (${part})`);
    }
  }
  for (const part of BOSS_LOOK_PARTS) {
    assert.equal(typeof BOSS_PART_BUILDERS[part], 'function', `nessun costruttore per ${part}`);
  }
});

test('chi ha un corpo suo non riceve accessori appesi', () => {
  for (const name of BOSS_OWN_FIGURES) {
    const spec = bossLook(name);
    assert.ok(spec, `${name}: manca la riga`);
    assert.deepEqual(spec.parts, [], `${name} è una figura: aggiunge pezzi solo il suo costruttore`);
  }
  // E viceversa: chi non è una figura non può restare senza.
  for (const name of bossNames()) {
    if (BOSS_OWN_FIGURES.includes(name)) continue;
    assert.ok(bossLook(name).parts.length >= 1, `${name}: nessun accessorio e nessuna figura`);
  }
});

test('il modello monta gli accessori e il colore dei dettagli si vede', () => {
  const plain = buildCreature('guard', 0x3e6ab8, BOSS_MODEL_SCALE);
  const sergio = buildBossModel({ kind: 'guard', name: 'Sergio, la Guardia Semplice', color: 0x3e6ab8 });
  const maresciallo = buildBossModel({ kind: 'guard', name: 'Gedeone, Maresciallo Bombardino', color: 0x3e6ab8 });
  assert.ok(meshesOf(plain).length >= 6);
  assert.deepEqual(sergio.userData.lookParts, ['clipboard'], 'la tavoletta non è stata montata');
  assert.ok(meshesOf(maresciallo).length > meshesOf(sergio).length, 'i due marescialli hanno lo stesso modello');
  // L'oro della corona del campione non esiste sulla guardia generica: se salta
  // fuori anche lì, un accessorio è finito sulla truppa. La guardia ha già una
  // mostrina gialla sua, quindi il colore di prova non può essere il giallo.
  const champion = buildBossModel({ kind: 'guard', name: 'Il Campione delle Quattro Ganasce', color: 0xd23a3a });
  assert.ok(colorsOf(champion).includes(0xd9b23a), 'manca l oro di cintura e corona');
  assert.ok(!colorsOf(plain).includes(0xd9b23a), 'il colore del boss è finito sulla truppa');
});

test('la truppa resta la truppa: nessun accessorio sui nemici', () => {
  const enemy = buildCreature('croc', 0x5a9a5a, 2.1);
  assert.equal(enemy.userData.lookParts, undefined, 'la creatura generica ha preso una scheda');
  const boss = buildBossModel({ kind: 'croc', name: 'Il Coccodrillo Premuroso', color: 0x5a9a5a });
  assert.ok(boss.userData.lookParts.includes('apron'), 'il grembiule non è stato montato');
});

test('l ingrandimento del boss sta nell interno, non nella radice', () => {
  for (const level of LEVELS) {
    if (!level.boss) continue;
    const model = buildBossModel({ kind: level.boss.kind, name: level.boss.name, color: level.boss.color });
    assert.equal(model.scale.x, BOSS_MODEL_SCALE, `${level.boss.name}: radice riscalata`);
  }
  const champion = buildBossModel({ kind: 'guard', name: 'Il Campione delle Quattro Ganasce', color: 0xd23a3a });
  assert.equal(champion.userData.inner.scale.x, 1.25, 'il campione non è più grosso degli altri');
  const sergio = buildBossModel({ kind: 'guard', name: 'Sergio, la Guardia Semplice', color: 0x3e6ab8 });
  assert.equal(sergio.userData.inner.scale.x, 1, 'una guardia normale è stata ingrandita');
});

test('il colore del corpo cambia solo dove lo chiede la scheda', () => {
  const panettone = buildBossModel({ kind: 'croc', name: 'Il Panettone Traditore', color: 0x5a9a5a });
  assert.ok(colorsOf(panettone).includes(0xd9a24a), 'il panettone non è dorato');
  assert.ok(!colorsOf(panettone).includes(0x5a9a5a), 'il panettone ha ancora il verde del coccodrillo');
  const premuroso = buildBossModel({ kind: 'croc', name: 'Il Coccodrillo Premuroso', color: 0x5a9a5a });
  assert.ok(colorsOf(premuroso).includes(0x5a9a5a), 'il coccodrillo di zona ha perso il suo colore');
});

test('il Bandito delle Noci ha preso il posto della Cintura Vuota', () => {
  const torneo = LEVEL_BLOCKS.find((block) => block.id === 'torneo');
  const names = torneo.levels.map((level) => level.boss.name);
  assert.ok(names.includes(NOCI_BOSS), `il torneo non schiera ${NOCI_BOSS}`);
  assert.ok(!names.includes('La Cintura Vuota'), 'la cintura vuota è ancora in squadra');
  assert.equal(LEVELS.find((level) => level.id === 'torneo-4').boss.name, NOCI_BOSS);
  // La scimmia del libro: pelo scuro, muso chiaro, placca d'oro e noci in pugno.
  const model = buildBossModel({ kind: 'croc', name: NOCI_BOSS, color: 0x5a9a5a });
  const colors = colorsOf(model);
  assert.ok(meshesOf(model).length > 20, 'il Bandito è ancora la creatura sferica');
  assert.ok(colors.includes(0x4a3222), 'manca il pelo scuro');
  assert.ok(colors.includes(0xd8b48a), 'manca il muso');
  assert.ok(colors.includes(0xd9b23a), 'manca la placca della cintura');
  assert.ok(colors.includes(0x8a5a2a), 'mancano le noci');
  assert.equal(model.scale.x, BOSS_MODEL_SCALE);
  // Il repertorio resta quello che la tappa gli dà: carica e salto.
  assert.equal(bossKit('croc').attacks.length, 2);
});

test('il Bandito delle Noci esiste nel libro e non altrove: nessun doppione', () => {
  const book = read('./src/book-data.js');
  assert.ok(/Bandito delle Noci/.test(book), 'il nome non viene dal libro');
  const levels = read('./src/levels.js');
  assert.ok(!/La Cintura Vuota/.test(levels), 'il nome vecchio è rimasto nei livelli');
  const occurrences = bossNames().filter((name) => name === NOCI_BOSS).length;
  assert.equal(occurrences, 1, 'il Bandito è schierato due volte con nomi diversi');
});

test('ogni accessorio richiesto è appeso al modello, e non al centro del corpo', () => {
  // I pezzi si firmano (`userData.bossPart`): un costruttore che dimentica di
  // aggiungere la sua mesh non passa più per «fatto». Il controllo sul centro è
  // grossolano ma utile: una mesh lasciata a (0,0,0) finisce dentro le gambe.
  for (const level of LEVELS) {
    const boss = level.boss;
    if (!boss || BOSS_OWN_FIGURES.includes(boss.name)) continue;
    const spec = bossLook(boss.name);
    const model = buildBossModel({ kind: boss.kind, name: boss.name, color: boss.color });
    const parts = meshesOf(model).filter((mesh) => mesh.userData?.bossPart);
    const used = new Set(parts.map((mesh) => mesh.userData.bossPart));
    for (const part of spec.parts) assert.ok(used.has(part), `${boss.name}: ${part} non è stato appeso`);
    for (const mesh of parts) {
      const { x, y, z } = mesh.position;
      const away = Math.max(Math.hypot(x, z), y);
      assert.ok(away > 0.1, `${boss.name}: ${mesh.userData.bossPart} è al centro del corpo`);
    }
  }
});

test('le schede sono un dato, non una catena di if nel modello', () => {
  const models = read('./src/models.js');
  assert.ok(/bossLook\(def\.name\)/.test(models), 'il modello non legge la scheda');
  assert.ok(/buildBossParts\(/.test(models), 'il modello non monta gli accessori');
  assert.ok(models.includes('export const NOCI_BOSS'), 'manca il nome del Bandito');
  const looks = read('./src/boss-looks.js');
  assert.ok(!/THREE|three/.test(looks), 'la tabella tira dentro three.js');
});

console.log(`\n${passed} test sull aspetto dei boss passati.`);
