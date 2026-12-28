// I cinque boss della zona 1 sono figure costruite a mano, una per nome: non la
// creatura della truppa con un cappello o una fascia appoggiati davanti alla
// faccia. Questo test blinda le tre cose che si sono rotte nella 0.98.0:
// la testa sta sopra il tronco, gli occhi restano scoperti, e le cinque sagome
// si distinguono fra loro per proporzioni e colori.
import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';
import { BOSS_MODEL_SCALE, buildBossModel } from './src/models.js';
import { LEVELS } from './src/levels.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const ZONA1 = [
  'Sergio, la Guardia Semplice',
  'Il Buttafuori in Ferie',
  'Norberto del Terzo Piano',
  'Il preside',
  'Il Capobanda dei Bravi',
];

// Colore del materiale: nello stub di three è un numero o { value }, in three
// vero è un Color con getHex(). Il test non deve dipendere dall'uno o l'altro.
const hex = (mesh) => {
  const color = mesh.material && mesh.material.color;
  if (typeof color === 'number') return color;
  if (color && typeof color.value === 'number') return color.value;
  if (color && typeof color.getHex === 'function') return color.getHex();
  return -1;
};
// Raggio di una sfera: è l'unica primitiva con `parameters.radius` sia nello
// stub sia in three. Scatole e cilindri non ce l'hanno.
const radius = (mesh) => {
  const params = mesh.geometry && mesh.geometry.parameters;
  return params && typeof params.radius === 'number' ? params.radius : null;
};

const levelOf = (name) => LEVELS.find((level) => level.boss && level.boss.name === name);
const modelOf = (name) => {
  const level = levelOf(name);
  assert.ok(level, `${name}: nessuna tappa usa questo nome, la tabella delle figure è codice morto`);
  return buildBossModel({ kind: level.boss.kind, name, color: level.boss.color });
};

const meshesOf = (model) => {
  const out = [];
  model.traverse((node) => { if (node.isMesh) out.push(node); });
  return out;
};

test('i cinque nomi della zona 1 sono boss veri nelle tappe', () => {
  for (const name of ZONA1) assert.ok(levelOf(name), name);
  assert.equal(levelOf('Il preside').boss.kind, 'principal');
  for (const name of ZONA1.filter((n) => n !== 'Il preside')) {
    assert.equal(levelOf(name).boss.kind, 'guard', name);
  }
});

test('i cinque modelli si costruiscono, con corpo, arma e scala dei boss', () => {
  for (const name of ZONA1) {
    const model = modelOf(name);
    assert.equal(model.scale.x, BOSS_MODEL_SCALE, `${name}: scala`);
    assert.equal(model.scale.y, BOSS_MODEL_SCALE, `${name}: scala`);
    assert.equal(model.userData.hover, false, `${name}: un boss non ondeggia come un raccoglibile`);
    assert.ok(model.userData.inner && model.userData.inner.isGroup, `${name}: manca il corpo interno`);
    const meshes = meshesOf(model);
    assert.ok(meshes.length >= 25, `${name}: ${meshes.length} pezzi, troppo pochi per una figura`);
    // Due figli: il corpo e l'arma appesa alla presa.
    assert.equal(model.children.length, 2, `${name}: ${model.children.length} figli`);
  }
});

test('ogni figura ha una testa sua, sopra il tronco e non dentro', () => {
  for (const name of ZONA1) {
    const model = modelOf(name);
    const heads = meshesOf(model).filter((mesh) => {
      const r = radius(mesh);
      return r !== null && r >= 0.19 && mesh.position.y > 1.1 && Math.abs(mesh.position.x) < 0.06;
    });
    assert.ok(heads.length >= 1, `${name}: nessuna testa sopra il tronco`);
    const head = heads[0];
    const bottom = head.position.y - radius(head);
    assert.ok(bottom > 0.85, `${name}: la testa affonda nel busto (${bottom.toFixed(2)})`);
  }
});

test('niente passa davanti agli occhi: né fasce, né lenti, né visiere', () => {
  // La regola nata dal disastro della 0.98.0: nella fascia degli occhi, davanti
  // alla faccia, ci stanno solo gli occhi (sfere piccole, fuori dall'asse) e i
  // tratti marcati come faccia (sopracciglia, bocca, occhiali appoggiati).
  for (const name of ZONA1) {
    const model = modelOf(name);
    const meshes = meshesOf(model);
    const whites = meshes.filter((mesh) => hex(mesh) === 0xffffff && radius(mesh) !== null && Math.abs(mesh.position.x) > 0.03 && mesh.position.y > 1);
    assert.equal(whites.length, 2, `${name}: ${whites.length} occhi bianchi invece di due`);
    const eyeY = whites[0].position.y;
    assert.equal(whites[0].position.y, whites[1].position.y, `${name}: occhi disallineati`);
    const intrusi = meshes.filter((mesh) => {
      const { x, y, z } = mesh.position;
      if (Math.abs(y - eyeY) > 0.1) return false;
      if (Math.abs(x) > 0.22) return false;
      if (z < 0.19) return false;
      const r = radius(mesh);
      const isEye = r !== null && r <= 0.08 && Math.abs(x) > 0.03;
      return !isEye && mesh.userData.face !== true;
    });
    assert.deepEqual(
      intrusi.map((mesh) => `${mesh.position.x.toFixed(2)},${mesh.position.y.toFixed(2)},${mesh.position.z.toFixed(2)}`),
      [],
      `${name}: qualcosa copre gli occhi`,
    );
  }
});

test('le cinque sagome si distinguono: altezze, pezzi e colori diversi', () => {
  const firme = ZONA1.map((name) => {
    const meshes = meshesOf(modelOf(name));
    const top = Math.max(...meshes.map((mesh) => mesh.position.y));
    const colors = [...new Set(meshes.map(hex))].sort((a, b) => a - b).join(',');
    return { name, top: Math.round(top * 100) / 100, count: meshes.length, colors };
  });
  const altezze = firme.map((f) => f.top);
  assert.equal(new Set(altezze).size, 5, `altezze uguali: ${altezze.join(' / ')}`);
  const estremi = Math.max(...altezze) - Math.min(...altezze);
  assert.ok(estremi >= 0.2, `sagome troppo simili: ${estremi.toFixed(2)} di differenza`);
  assert.equal(new Set(firme.map((f) => f.colors)).size, 5, 'due figure hanno la stessa tavolozza');
  // Chi e basso e chi e alto: Sergio e il piu basso, il preside il piu alto.
  assert.equal(firme[0].name, 'Sergio, la Guardia Semplice');
  assert.ok(firme[0].top < firme[3].top, 'Sergio deve stare sotto il preside');
});

test('la tabella delle figure e per nome, non per tipo', () => {
  const text = readAll(new URL('./src/models.js', import.meta.url));
  assert.ok(/const FIGURE_BUILDERS = Object\.freeze\(/.test(text), 'manca FIGURE_BUILDERS');
  assert.ok(/const FIGURE_NAMES = Object\.freeze\(/.test(text), 'manca FIGURE_NAMES');
  const builders = {
    sergio: 'buildSergioFigure',
    buttafuori: 'buildButtafuoriFigure',
    norberto: 'buildNorbertoFigure',
    preside: 'buildPresideFigure',
    capobanda: 'buildCapobandaFigure',
  };
  for (const [key, builder] of Object.entries(builders)) {
    assert.ok(new RegExp(`function ${builder}\\(`).test(text), `manca ${builder}`);
    assert.ok(new RegExp(`\\b${key}: \\([^)]*\\) => ${builder}\\(`).test(text), `${builder} non e registrato in FIGURE_BUILDERS`);
    assert.ok(new RegExp(`'[^']+': '${key}'`).test(text), `nessun nome porta alla figura ${key}`);
  }
  assert.ok(!/lookParts/.test(text), 'e rimasto il codice degli accessori appoggiati');
  assert.ok(!/boss-looks|boss-parts/.test(text), 'e rimasto un riferimento ai moduli ritirati');
});

test('un nome fuori tabella resta la creatura della truppa', () => {
  const anonimo = buildBossModel({ kind: 'guard', name: 'Gedeone, Maresciallo Bombardino', color: 0x3e6ab8 });
  const meshes = meshesOf(anonimo);
  assert.ok(meshes.length < 20, `una creatura anonima non deve diventare una figura (${meshes.length} pezzi)`);
  assert.equal(anonimo.children.length, 2, 'la creatura anonima porta comunque la sua arma');
});

console.log(`\n${passed} test ok`);
