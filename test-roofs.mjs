import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildProp, gableRoof, pyramidRoof, roofFor, ROOF_EAVE } from './src/models.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const rngOf = (value) => () => value;
const boxOf = (mesh) => {
  const parameters = mesh.geometry.parameters || {};
  const args = mesh.geometry.args || [];
  return {
    width: parameters.width ?? args[0],
    height: parameters.height ?? args[1],
    depth: parameters.depth ?? args[2],
  };
};

test('tetto a due falde: stessa gronda sui quattro lati e base a y = 0', () => {
  const roof = gableRoof(2, 3, 1, 0x884422);
  assert.equal(roof.userData.roof, 'gable');
  assert.deepEqual(roof.userData.roofSize, { width: 2 + ROOF_EAVE * 2, height: 1, depth: 3 + ROOF_EAVE * 2 });
  const mesh = roof.children[0];
  assert.ok(Math.abs(mesh.rotation.x + Math.PI / 2) < 1e-9, 'la punta del prisma guarda in alto');
  assert.ok(Math.abs(mesh.position.y - 1 / 3) < 1e-9, 'la base del prisma deve cadere a y = 0');
  const across = 2 + ROOF_EAVE * 2;
  assert.ok(Math.abs(mesh.scale.x - across) < 1e-9, 'base del prisma larga quanto il tetto');
  assert.ok(Math.abs(mesh.scale.y - (3 + ROOF_EAVE * 2)) < 1e-9, 'colmo lungo tutto il lato lungo');
  assert.ok(Math.abs(mesh.scale.z - 1 / (1.5 / Math.sqrt(3))) < 1e-9, 'altezza del colmo pari a h');
});

test('colmo lungo l’asse lungo: ruota solo la casa larga', () => {
  assert.ok(Math.abs(gableRoof(3, 2, 1, 0xffffff).rotation.y - Math.PI / 2) < 1e-9);
  assert.equal(gableRoof(2, 3, 1, 0xffffff).rotation.y, 0);
});

test('tetto a padiglione: piramide con spigoli paralleli ai muri', () => {
  const roof = pyramidRoof(4, 2.5, 0.9, 0x884422);
  assert.equal(roof.userData.roof, 'pyramid');
  const mesh = roof.children[0];
  assert.ok(Math.abs(mesh.rotation.y - Math.PI / 4) < 1e-9);
  assert.equal(mesh.position.y, 0.5);
  assert.ok(Math.abs(roof.scale.x - (4 + ROOF_EAVE * 2)) < 1e-9);
  assert.ok(Math.abs(roof.scale.y - 0.9) < 1e-9);
  assert.ok(Math.abs(roof.scale.z - (2.5 + ROOF_EAVE * 2)) < 1e-9);
});

test('roofFor sceglie la piramide solo per le piante quasi quadrate', () => {
  assert.equal(roofFor(2, 2, 1, 0xffffff).userData.roof, 'pyramid');
  assert.equal(roofFor(2, 2.1, 1, 0xffffff).userData.roof, 'pyramid');
  assert.equal(roofFor(3, 2, 1, 0xffffff).userData.roof, 'gable');
});

test('case, magione, scuola e convento: tetto appoggiato sulla cima dei muri', () => {
  const cases = [
    { kind: 'house', top: 1.6, wallWidth: 2, wallDepth: 2, eave: ROOF_EAVE },
    { kind: 'mansion', top: 2.5, wallWidth: 3.8, wallDepth: 3, eave: 0.14 },
    { kind: 'school', top: 1.8, wallWidth: 3.0, wallDepth: 2.2, eave: ROOF_EAVE },
    { kind: 'convent', top: 1.9, wallWidth: 3.2, wallDepth: 2.4, eave: 0.15 },
  ];
  for (const item of cases) {
    const prop = buildProp(item.kind, rngOf(0.4));
    const wall = boxOf(prop.children[0]);
    assert.equal(wall.height, item.kind === 'mansion' ? 2.2 : item.top, `${item.kind}: muri attesi`);
    const roof = prop.children.find((child) => child.userData.roof);
    assert.ok(roof, `${item.kind}: tetto presente`);
    assert.ok(Math.abs(roof.position.y - item.top) < 1e-9, `${item.kind}: tetto sulla cima dei muri`);
    assert.ok(Math.abs(roof.userData.roofSize.width - (item.wallWidth + item.eave * 2)) < 1e-9, `${item.kind}: gronda in larghezza`);
    assert.ok(Math.abs(roof.userData.roofSize.depth - (item.wallDepth + item.eave * 2)) < 1e-9, `${item.kind}: gronda in profondità`);
  }
});

test('nessun edificio è ruotato a caso: solo quarti di giro', () => {
  for (const kind of ['house', 'mansion', 'school', 'convent', 'monastery', 'restaurant']) {
    for (const value of [0.03, 0.27, 0.51, 0.79, 0.96]) {
      const prop = buildProp(kind, rngOf(value));
      const quarters = prop.rotation.y / (Math.PI / 2);
      assert.ok(Math.abs(quarters - Math.round(quarters)) < 1e-9, `${kind} a ${value}: rotazione ${prop.rotation.y}`);
    }
  }
});

test('i prop non edificio mantengono la rotazione libera', () => {
  const tree = buildProp('tree', rngOf(0.27));
  assert.ok(Math.abs(tree.rotation.y - 0.27 * Math.PI * 2) < 1e-9);
});

test('il tetto non sposta più il gruppo della casa (bug della rotazione a 45°)', () => {
  const house = buildProp('house', rngOf(0.4));
  const roof = house.children.find((child) => child.userData.roof);
  assert.ok(roof.children.length >= 1);
  assert.ok(!house.children.some((child) => child.isMesh && child.userData.roof === 'pyramid' && Math.abs(child.rotation.y - Math.PI / 4) < 1e-9));
});

test('le geometrie del tetto restano a basso numero di segmenti', () => {
  const geometry = gableRoof(2, 2, 1, 0xffffff).children[0].geometry;
  const segments = geometry.parameters?.radialSegments ?? geometry.args?.[3];
  assert.equal(segments, 3);
  assert.ok(new THREE.Mesh(geometry, gableRoof(2, 2, 1, 0xffffff).children[0].material));
});

console.log(`\n${passed} test sui tetti superati.`);
