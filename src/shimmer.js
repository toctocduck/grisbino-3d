import * as THREE from 'three';

/** Vertex: passa uv, normale e direzione di vista per il fresnel. */
export const SHIMMER_VERTEX_SHADER = `
varying vec2 vUv;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPosition = world.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/**
 * Frammento olografico: tinta che scorre con il tempo, bande orizzontali e
 * bordo luminoso (fresnel). Additivo, quindi si accende sopra l'oggetto.
 */
export const SHIMMER_FRAGMENT_SHADER = `
uniform float uTime;
uniform float uSeed;
uniform vec3 uTint;
uniform float uIntensity;
varying vec2 vUv;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  vec3 normal = normalize(vWorldNormal);
  // Direzione di vista. In prospettiva è quella vera, dal punto all'occhio. In
  // ortografica tutti i raggi sono paralleli e cameraPosition sta decine di
  // unità indietro: prendendo quella, il bordo luminoso si appiattisce e gli
  // oggetti olografici diventano piatti. Il test è sul tipo di proiezione,
  // ricavato dalla matrice (1 nell'ultimo elemento solo per l'ortografica):
  // così non serve nessuna uniforme da aggiornare e nessuno stato da azzerare.
  float parallel = step(0.5, projectionMatrix[3][3]);
  // viewMatrix[2].xyz è l'asse che esce dallo schermo, cioè la direzione
  // verso l'osservatore: in ortografica si finge un occhio a otto unità, la
  // stessa distanza media della vista da dietro le spalle.
  vec3 flatEye = viewMatrix[2].xyz * 8.0;
  vec3 view = normalize(mix(cameraPosition - vWorldPosition, flatEye, parallel));
  float fresnel = pow(1.0 - clamp(abs(dot(normal, view)), 0.0, 1.0), 2.0);
  float hue = fract(uSeed + vUv.y * 0.75 + uTime * 0.17);
  float bands = 0.5 + 0.5 * sin(vUv.y * 34.0 - uTime * 3.4 + uSeed * 8.0);
  vec3 iridescent = hsv2rgb(vec3(hue, 0.62, 1.0));
  float alpha = (0.15 + fresnel * 0.6) * (0.5 + 0.5 * bands) * uIntensity;
  gl_FragColor = vec4(mix(iridescent, uTint, 0.35) * (0.75 + fresnel), clamp(alpha, 0.0, 1.0));
}
`;

/** Materiali vivi: il tempo dello shader avanza una volta sola per frame. */
const liveMaterials = new Set();
let shimmerTime = 0;

export function createShimmerMaterial({ tint = 0x9ad4ff, seed = 0, intensity = 1 } = {}) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: shimmerTime },
      uSeed: { value: seed },
      uTint: { value: new THREE.Color(tint) },
      uIntensity: { value: intensity },
    },
    vertexShader: SHIMMER_VERTEX_SHADER,
    fragmentShader: SHIMMER_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  liveMaterials.add(material);
  return material;
}

/** Avanza il tempo di tutti i materiali cangianti (una chiamata per frame). */
export function tickShimmer(dt) {
  const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
  shimmerTime += step;
  for (const material of liveMaterials) material.uniforms.uTime.value = shimmerTime;
  return shimmerTime;
}

export function releaseShimmer(material) { liveMaterials.delete(material); }

/** Stacca un gruppo cangiante dalla scena e libera materiali e geometrie. */
export function disposeShimmer(group) {
  if (!group) return;
  group.traverse?.((object) => {
    if (!object.material) return;
    releaseShimmer(object.material);
    object.material.dispose?.();
    object.geometry?.dispose?.();
  });
  group.parent?.remove?.(group);
}
export function shimmerMaterialCount() { return liveMaterials.size; }
export function shimmerClock() { return shimmerTime; }

/** Aura cilindrica + anelli cangianti intorno alla gabbia di un amico. */
export function cageShimmer(seed = 0.13) {
  const group = new THREE.Group();
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.12, 2.05, 14, 1, true),
    createShimmerMaterial({ tint: 0x9ad4ff, seed, intensity: 0.85 }),
  );
  aura.position.y = 1.02;
  group.add(aura);
  const top = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.045, 6, 18),
    createShimmerMaterial({ tint: 0xffe14a, seed: seed + 0.4, intensity: 1 }),
  );
  top.position.y = 1.95; top.rotation.x = Math.PI / 2;
  group.add(top);
  const bottom = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.045, 6, 18),
    createShimmerMaterial({ tint: 0xffe14a, seed: seed + 0.7, intensity: 0.8 }),
  );
  bottom.position.y = 0.08; bottom.rotation.x = Math.PI / 2;
  group.add(bottom);
  group.userData.kind = 'cage';
  return group;
}

/** Anello cangiante sopra il portale: segnala l'uscita come oggetto di missione. */
export function portalShimmer(seed = 0.55) {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.52, 0.075, 6, 20),
    createShimmerMaterial({ tint: 0xff3bd1, seed, intensity: 1 }),
  );
  ring.position.y = 1.8;
  group.add(ring);
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(1.42, 18),
    createShimmerMaterial({ tint: 0xffe14a, seed: seed + 0.25, intensity: 0.5 }),
  );
  halo.position.y = 1.8;
  group.add(halo);
  group.userData.kind = 'portal';
  return group;
}
