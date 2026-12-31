import assert from 'node:assert/strict';
import {
  SHIMMER_VERTEX_SHADER, SHIMMER_FRAGMENT_SHADER,
  createShimmerMaterial, tickShimmer, releaseShimmer, shimmerMaterialCount, shimmerClock,
  cageShimmer, portalShimmer, disposeShimmer,
} from './src/shimmer.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const params = (geometry) => geometry.parameters || {};
const first = (geometry) => geometry.parameters?.radius ?? geometry.args?.[0];

test('shader cangiante: uv, normale di mondo e fresnel', () => {
  assert.ok(SHIMMER_VERTEX_SHADER.includes('vWorldNormal'));
  assert.ok(SHIMMER_VERTEX_SHADER.includes('cameraPosition') === false, 'la camera si usa nel frammento');
  assert.ok(SHIMMER_FRAGMENT_SHADER.includes('cameraPosition'));
  assert.ok(SHIMMER_FRAGMENT_SHADER.includes('fresnel'));
  assert.ok(SHIMMER_FRAGMENT_SHADER.includes('hsv2rgb'));
  assert.ok(SHIMMER_FRAGMENT_SHADER.includes('uTime'));
  assert.ok(SHIMMER_FRAGMENT_SHADER.includes('uSeed'));
  assert.ok(SHIMMER_FRAGMENT_SHADER.includes('uIntensity'));
  const open = (SHIMMER_FRAGMENT_SHADER.match(/{/g) || []).length;
  const close = (SHIMMER_FRAGMENT_SHADER.match(/}/g) || []).length;
  assert.equal(open, close, 'parentesi graffe bilanciate');
});

test('in ortografica il fresnel usa un occhio finto, non la camera prospettica', () => {
  // cameraPosition in ortografica sta decine di unità fuori scena: prendendola,
  // il bordo luminoso si appiattisce. Lo shader sceglie in base al tipo di
  // proiezione (projectionMatrix[3][3] vale 1 solo in ortografica).
  assert.ok(SHIMMER_FRAGMENT_SHADER.includes('projectionMatrix[3][3]'));
  assert.ok(SHIMMER_FRAGMENT_SHADER.includes('viewMatrix[2].xyz'));
  assert.ok(SHIMMER_FRAGMENT_SHADER.includes('mix(cameraPosition - vWorldPosition'));
  // Le uniformi non crescono: nessuno stato nuovo da aggiornare ogni frame.
  const material = createShimmerMaterial();
  assert.deepEqual(Object.keys(material.uniforms).sort(), ['uIntensity', 'uSeed', 'uTime', 'uTint']);
  releaseShimmer(material);
});

test('materiale: uniformi proprie, trasparente e senza scrittura di profondità', () => {
  const before = shimmerMaterialCount();
  const material = createShimmerMaterial({ tint: 0x112233, seed: 0.4, intensity: 0.7 });
  assert.equal(shimmerMaterialCount(), before + 1);
  assert.equal(material.uniforms.uSeed.value, 0.4);
  assert.equal(material.uniforms.uIntensity.value, 0.7);
  assert.equal(material.uniforms.uTime.value, shimmerClock());
  assert.equal(material.transparent, true);
  assert.equal(material.depthWrite, false);
  assert.equal(material.vertexShader, SHIMMER_VERTEX_SHADER);
  assert.equal(material.fragmentShader, SHIMMER_FRAGMENT_SHADER);
  releaseShimmer(material);
  assert.equal(shimmerMaterialCount(), before);
});

test('il tempo avanza per tutti i materiali vivi, con passo limitato', () => {
  const start = shimmerClock();
  const material = createShimmerMaterial();
  const time = tickShimmer(0.2);
  assert.ok(Math.abs(time - (start + 0.2)) < 1e-9);
  assert.equal(material.uniforms.uTime.value, time);
  const clamped = tickShimmer(5);
  assert.ok(Math.abs(clamped - (time + 0.25)) < 1e-9, 'un frame lungo non fa saltare l’animazione');
  const still = tickShimmer(Number.NaN);
  assert.equal(still, clamped);
  tickShimmer(-1);
  assert.equal(shimmerClock(), clamped);
  releaseShimmer(material);
});

test('gabbia: aura cilindrica aperta e due anelli orizzontali', () => {
  const group = cageShimmer();
  assert.equal(group.userData.kind, 'cage');
  assert.equal(group.children.length, 3);
  const [aura, top, bottom] = group.children;
  const cylinder = params(aura.geometry);
  assert.equal(cylinder.radiusTop, 1.12);
  assert.equal(cylinder.radiusBottom, 1.12);
  assert.equal(cylinder.height, 2.05);
  assert.equal(aura.position.y, 1.02);
  assert.ok(Math.abs(top.rotation.x - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(bottom.rotation.x - Math.PI / 2) < 1e-9);
  assert.equal(top.position.y, 1.95);
  assert.equal(bottom.position.y, 0.08);
  assert.equal(new Set([aura.material, top.material, bottom.material]).size, 3, 'materiali indipendenti');
  for (const child of group.children) assert.equal(child.material.transparent, true);
});

test('portale: anello e alone cangianti alla quota del disco', () => {
  const group = portalShimmer();
  assert.equal(group.userData.kind, 'portal');
  assert.equal(group.children.length, 2);
  assert.equal(group.children[0].position.y, 1.8);
  assert.equal(group.children[1].position.y, 1.8);
  assert.equal(first(group.children[0].geometry), 1.52);
  assert.equal(first(group.children[1].geometry), 1.42);
});

test('dispose: materiali staccati dal registro e gruppo rimosso', () => {
  const before = shimmerMaterialCount();
  const scene = { children: [], add(object) { this.children.push(object); object.parent = this; }, remove(object) { const i = this.children.indexOf(object); if (i >= 0) this.children.splice(i, 1); } };
  const group = cageShimmer();
  scene.add(group);
  assert.equal(shimmerMaterialCount(), before + 3);
  assert.equal(scene.children.length, 1);
  disposeShimmer(group);
  assert.equal(shimmerMaterialCount(), before, 'nessun materiale resta in vita');
  assert.equal(scene.children.length, 0, 'il gruppo lascia la scena');
  disposeShimmer(null);
});

console.log(`\n${passed} test sullo shader cangiante superati.`);
