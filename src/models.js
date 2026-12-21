import * as THREE from 'three';
import { applyVertexSnap } from './retro.js';

const cache = new Map();
export function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!cache.has(k)) {
    const material = new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
    cache.set(k, applyVertexSnap(material));
  }
  return cache.get(k);
}
const shadow = (m) => { m.castShadow = true; return m; };
const lowSegments = (value, fallback = 8) => Math.max(3, Math.min(8, Math.round(Number.isFinite(value) ? value : fallback)));
export const sph = (r, c, sx = 1, sy = 1, sz = 1, o) => { const m = shadow(new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat(c, o))); m.scale.set(sx, sy, sz); return m; };
export const box = (w, h, d, c, o) => shadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)));
export const cyl = (rt, rb, h, c, seg = 8, o) => shadow(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, lowSegments(seg)), mat(c, o)));
export const cone = (r, h, c, seg = 8, o) => shadow(new THREE.Mesh(new THREE.ConeGeometry(r, h, lowSegments(seg)), mat(c, o)));
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };

function addEyes(g, y, z, spread, size = 0.09, iris = 0x111111) {
  for (const s of [-1, 1]) {
    g.add(at(sph(size, 0xffffff), s * spread, y, z));
    g.add(at(sph(size * 0.55, iris), s * spread, y, z + size * 0.7));
  }
}

/** Grisbino: gatto con gli stivali, cappello piumato e basso sulle spalle. */
export function buildCat({ fur = 0x8d939c, boots = 0x7a4a22, gloves = null, hat = 0x6b2d8a, bass = true, belly = null } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  body.add(at(sph(0.38, fur, 1, 0.95, 1.2), 0, 0.58, 0));
  let bellyPatch = null;
  if (belly !== null) {
    // Una chiazza chiara sul davanti, senza cambiare il pelo degli altri gatti.
    bellyPatch = at(sph(0.25, belly, 0.82, 1.05, 0.18), 0, 0.52, 0.415);
    body.add(bellyPatch);
  }
  const head = new THREE.Group(); head.position.set(0, 0.98, 0.3); body.add(head);
  head.add(sph(0.3, fur));
  for (const s of [-1, 1]) {
    head.add(at(cone(0.11, 0.24, fur, 4), s * 0.19, 0.27, -0.03));
    head.add(at(cone(0.06, 0.14, 0xe8a0a8, 4), s * 0.19, 0.26, 0.0));
  }
  addEyes(head, 0.05, 0.24, 0.12, 0.075, 0x2a9a3a);
  head.add(at(sph(0.05, 0xe58aa0), 0, -0.04, 0.3));
  const h = cyl(0.2, 0.2, 0.05, hat, 12); h.position.set(0, 0.3, 0.02); head.add(h);
  const crown = cyl(0.12, 0.16, 0.14, hat, 12); crown.position.set(0, 0.38, 0.02); head.add(crown);
  const feather = box(0.04, 0.04, 0.3, 0xd23a3a); feather.position.set(0.12, 0.42, -0.08); feather.rotation.x = -0.5; head.add(feather);
  const legs = [];
  for (const [x, z] of [[-0.2, 0.3], [0.2, 0.3], [-0.2, -0.22], [0.2, -0.22]]) {
    const leg = new THREE.Group(); leg.position.set(x, 0.38, z);
    leg.add(at(cyl(0.09, 0.09, 0.2, gloves && z > 0 ? gloves : fur), 0, -0.02, 0));
    leg.add(at(cyl(0.13, 0.1, 0.26, boots), 0, -0.2, 0));
    leg.add(at(box(0.2, 0.08, 0.3, boots), 0, -0.34, 0.05));
    body.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.62, -0.42); body.add(tail);
  tail.add(at(sph(0.1, fur), 0, 0.05, -0.08));
  tail.add(at(sph(0.09, fur), 0, 0.2, -0.16));
  tail.add(at(sph(0.08, fur), 0, 0.34, -0.2));
  if (bass) {
    const b = new THREE.Group(); b.position.set(0, 0.72, -0.12); b.rotation.set(0.5, 0, -0.5); body.add(b);
    b.add(box(0.42, 0.3, 0.07, 0xd9781e));
    b.add(at(box(0.07, 0.62, 0.05, 0x4a2a12), 0, 0.42, 0));
    b.add(at(box(0.12, 0.1, 0.05, 0x4a2a12), 0, 0.76, 0));
  }
  g.userData = { body, legs, tail, head, belly: bellyPatch };
  return g;
}

/** Deltaplano a bassa complessità: compare soltanto durante la planata. */
export function buildHangGlider() {
  const g = new THREE.Group();
  const wing = new THREE.Group(); wing.position.set(0, 1.72, -0.08); g.add(wing);
  const sail = at(cone(1.28, 0.08, 0xe85d3a, 3), 0, 0, 0);
  sail.scale.z = 1.35; sail.rotation.y = Math.PI / 6; wing.add(sail);
  wing.add(at(box(0.08, 0.1, 1.55, 0xffd23a), 0, 0.07, 0.08));
  const spine = at(cyl(0.035, 0.035, 1.8, 0x293038, 6), 0, 0.02, 0.08);
  spine.rotation.x = Math.PI / 2; wing.add(spine);
  for (const side of [-1, 1]) {
    const edge = at(box(0.06, 0.06, 1.55, 0x293038), side * 0.48, 0.02, 0.05);
    edge.rotation.y = side * 0.55; wing.add(edge);
    const strap = at(cyl(0.025, 0.025, 0.95, 0x293038, 6), side * 0.24, 1.18, 0.03);
    strap.rotation.z = side * 0.35; g.add(strap);
  }
  g.add(at(box(0.52, 0.08, 0.12, 0x293038), 0, 0.78, 0.28));
  g.userData = { wing };
  g.visible = false;
  return g;
}

export function buildCreature(kind, color, scale = 1) {
  const g = new THREE.Group();
  const inner = new THREE.Group(); g.add(inner);
  let hover = false;
  if (kind === 'cat') {
    // Brisé è un gatto con i guanti, non una creatura sferica generica.
    inner.add(buildCat({ fur: 0x34343d, boots: 0x4a3024, gloves: 0xe8e8e8, hat: 0x333344, bass: false }));
  } else if (kind === 'scooter') {
    inner.add(at(box(0.9, 0.12, 0.35, 0x333840), 0, 0.22, 0));
    for (const z of [-0.35, 0.35]) inner.add(at(cyl(0.14, 0.14, 0.1, 0x111111, 12), 0, 0.14, z * 1.0)).rotation.z = 0;
    inner.add(at(cyl(0.04, 0.04, 0.9, 0x9aa0aa), 0, 0.7, 0.38));
    inner.add(at(sph(0.38, color, 1, 1.1, 1), 0, 0.85, -0.05));
    addEyes(inner, 1.0, 0.3, 0.14, 0.08);
    inner.add(at(box(0.5, 0.1, 0.1, 0xffe14a), 0, 0.45, 0.45));
  } else {
    inner.add(at(sph(0.5, color, 1, 0.92, 1), 0, 0.5, 0));
    addEyes(inner, 0.62, 0.38, 0.17, 0.1, kind === 'cultist' ? 0xff3bd1 : 0x111111);
    for (const s of [-1, 1]) inner.add(at(sph(0.14, color, 1, 0.6, 1.4), s * 0.25, 0.07, 0.1));
    inner.add(at(box(0.3, 0.06, 0.05, 0x222222), 0, 0.46, 0.5));
  }
  const top = (m, x = 0, y = 1, z = 0) => inner.add(at(m, x, y, z));
  const part = (m, x, y, z, rz = 0, rx = 0) => { const mesh = at(m, x, y, z); mesh.rotation.z = rz; mesh.rotation.x = rx; inner.add(mesh); return mesh; };
  switch (kind) {
    case 'guard': top(cyl(0.34, 0.4, 0.2, 0x1f3a7a, 12), 0, 1.02); top(box(0.5, 0.05, 0.25, 0x111111), 0, 0.98, 0.35); top(sph(0.06, 0xffd34a), 0, 1.12, 0.3); break;
    case 'cultist': top(cone(0.5, 0.8, 0x3a1a5a, 8), 0, 1.15); top(cyl(0.04, 0.04, 0.5, 0xbbbbbb), 0.3, 1.2); top(sph(0.08, 0xff3bd1), 0.3, 1.5); break;
    case 'coyote': top(cone(0.13, 0.4, color, 4), -0.26, 1.05); top(cone(0.13, 0.4, color, 4), 0.26, 1.05); top(box(0.28, 0.2, 0.35, color), 0, 0.5, 0.55); top(sph(0.06, 0x111111), 0, 0.58, 0.74); break;
    case 'bigot': top(cyl(0.6, 0.6, 0.05, 0x111111, 14), 0, 1.0); top(cyl(0.3, 0.3, 0.3, 0x111111, 12), 0, 1.18); break;
    case 'drone': hover = true; top(cyl(0.03, 0.03, 0.6, 0xcccccc), 0, 1.2); top(sph(0.09, 0xff4040), 0, 1.55); top(cyl(0.7, 0.7, 0.04, 0x9aa0aa, 14), 0, 0.5); break;
    case 'sindaca': top(sph(0.3, 0x3a2a1a), 0, 1.08); top(sph(0.16, 0x3a2a1a), 0, 1.4); top(box(0.9, 0.12, 0.62, 0xe8d23a), 0, 0.5, 0.05); top(cyl(0.07, 0.07, 1.1, 0x222222, 8), 0.75, 0.9, 0.2); top(sph(0.28, 0xff3b6a), 0.75, 1.55, 0.2); break;
    case 'rapajoe': top(cone(0.11, 0.55, 0x3aa84a, 5), -0.15, 1.2); top(cone(0.11, 0.6, 0x3aa84a, 5), 0.15, 1.2); top(cone(0.11, 0.5, 0x3aa84a, 5), 0, 1.22, 0.15); top(cyl(0.05, 0.05, 0.8, 0xdddddd), 0.6, 0.9, 0); top(sph(0.12, 0x44ffd6), 0.6, 1.35); break;
    case 'magnate': top(sph(0.46, 0x99ddff, 1, 1, 1, { transparent: true, opacity: 0.35 }), 0, 0.66, 0.02); top(cyl(0.03, 0.03, 0.7, 0xdddddd), 0, 1.35); top(sph(0.09, 0xff7a2a), 0, 1.75); top(box(0.95, 0.7, 0.4, 0xdadde4), 0, 0.2, -0.45); break;
    case 'croc': top(box(0.65, 0.22, 0.65, color), 0, 0.42, 0.55); for (const x of [-0.22, 0.22]) part(cone(0.07, 0.18, 0xffffff, 4), x, 0.34, 0.82, 0, Math.PI); top(box(0.7, 0.18, 0.5, 0x6a3a5a), 0, 0.92, -0.05); break;
    case 'magic': top(cone(0.48, 0.75, 0x3a1a5a, 8), 0, 1.18); top(cyl(0.035, 0.035, 0.9, 0x8a5a2a), 0.55, 0.75); top(sph(0.11, 0xff7ae8, 1, 1, 1, { emissive: 0xff3bd1, emissiveIntensity: 0.7 }), 0.55, 1.22); break;
    case 'tree': part(cyl(0.18, 0.25, 0.8, 0x6a4a2a, 7), -0.35, 1.1, 0, -0.5); part(cyl(0.18, 0.25, 0.8, 0x6a4a2a, 7), 0.35, 1.1, 0, 0.5); top(cone(0.65, 0.8, 0x3f9a3a, 7), 0, 1.45); break;
    case 'detective': top(cyl(0.55, 0.55, 0.06, 0x6a4a2a, 12), 0, 1.0); top(cyl(0.3, 0.34, 0.28, 0x6a4a2a, 12), 0, 1.16); part(cyl(0.16, 0.16, 0.05, 0xcccccc, 14), 0.55, 0.65, 0.35, 0, Math.PI / 2); part(cyl(0.035, 0.035, 0.45, 0x6a4a2a), 0.72, 0.43, 0.35, -0.5); break;
    case 'cat': break;
    case 'spider': for (const side of [-1, 1]) for (let i = 0; i < 3; i++) part(cyl(0.045, 0.045, 0.75, color, 6), side * 0.55, 0.35 + i * 0.15, (i - 1) * 0.25, side * 0.9); for (const x of [-0.12, 0.12]) top(sph(0.07, 0xff3b6a), x, 0.85, 0.42); break;
    default: break;
  }
  g.userData = { inner, hover };
  g.scale.setScalar(scale);
  return g;
}

/** Amici da liberare: forme semplici ma riconoscibili. */
export function buildFriend(name, color) {
  const g = new THREE.Group();
  const b = (m, x, y, z) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  switch (name) {
    case 'Joe': {
      // Papera gialla col becco arancione e il flauto dolce ben visibile.
      b(sph(0.45, 0xffd83a, 1, 1.05, 1.1), 0, 0.5, 0);
      b(cone(0.16, 0.35, 0xff8a1a, 4), 0, 0.48, 0.5).rotation.x = Math.PI / 2;
      addEyes(g, 0.72, 0.34, 0.15);
      const flute = b(cyl(0.035, 0.035, 0.85, 0xe8e0c8, 8), 0.4, 0.42, 0.32); flute.rotation.set(0.4, 0, -0.65);
      for (let i = 0; i < 4; i++) b(sph(0.018, 0x6a5a45), 0.4 + i * 0.07, 0.5 + i * 0.07, 0.34);
      break;
    }
    case 'Ciriaco': {
      // Lumachino sognatore: corpo verde, guscio, antenne e piccolo pianoforte.
      b(sph(0.3, 0x9ad48a, 1, 0.7, 1.7), 0, 0.25, 0); b(sph(0.5, 0xc79a4a), 0, 0.7, -0.2); b(sph(0.3, 0xe6c07a), 0, 0.72, -0.2);
      b(cyl(0.025, 0.025, 0.35, 0x9ad48a), -0.1, 0.65, 0.55); b(cyl(0.025, 0.025, 0.35, 0x9ad48a), 0.1, 0.65, 0.55);
      b(cone(0.2, 0.25, 0xffd34a, 6), 0, 1.15, -0.2);
      b(box(0.48, 0.16, 0.3, 0x29252a), 0, 0.16, 0.52);
      for (let i = 0; i < 7; i++) b(box(0.045, 0.035, 0.18, 0xf4f0e8), -0.19 + i * 0.063, 0.25, 0.59);
      break;
    }
    case 'Luca': b(sph(0.42, 0x1b1b24, 1, 1.1, 1), 0, 0.55, 0); b(cone(0.12, 0.35, 0x444444, 4), 0, 0.85, 0.45).rotation.x = Math.PI / 2; addEyes(g, 0.85, 0.3, 0.14); b(cyl(0.03, 0.03, 1.0, 0x7a4a22), 0.45, 0.6, 0); b(box(0.3, 0.35, 0.04, 0xaaaaaa), 0.45, 0.1, 0); break;
    case 'Frate Ivan': b(cone(0.55, 1.2, 0x7a5a38, 10), 0, 0.6, 0); b(sph(0.3, 0xf0c9a0), 0, 1.3, 0); addEyes(g, 1.34, 0.24, 0.1, 0.06); b(cyl(0.3, 0.32, 0.12, 0x7a5a38, 10), 0, 1.0, 0); b(cyl(0.34, 0.34, 0.05, 0xffffff, 10), 0, 0.2, 0); break;
    case 'Tom': {
      // Tom è il paladino percussionista: corazza, timpano e clave, non una spada.
      b(cyl(0.3, 0.36, 0.8, 0xc8ccd6), 0, 0.55, 0); b(sph(0.28, 0xf0c9a0), 0, 1.15, 0); addEyes(g, 1.2, 0.22, 0.1, 0.06); b(sph(0.3, 0xc8ccd6, 1, 0.6, 1), 0, 1.28, 0);
      b(cyl(0.2, 0.16, 0.24, 0xd9a21e, 12), 0.48, 0.62, 0.18); b(cyl(0.18, 0.18, 0.025, 0xf0e8d8, 12), 0.48, 0.75, 0.18);
      b(cyl(0.035, 0.035, 0.58, 0x9a5a22, 8), -0.42, 0.62, 0.28); b(cyl(0.035, 0.035, 0.58, 0x9a5a22, 8), -0.28, 0.62, 0.28);
      break;
    }
    case 'Alex': {
      // Alex, informatico cinico: abiti scuri, occhiali e chitarra elettrica.
      b(cyl(0.32, 0.38, 0.8, 0x2a2f3a), 0, 0.55, 0); b(sph(0.28, 0xf0c9a0), 0, 1.15, 0); b(sph(0.3, 0x3a2a1a, 1, 0.6, 1), 0, 1.3, -0.04);
      for (const s of [-1, 1]) b(cyl(0.09, 0.09, 0.04, 0x222222, 10), s * 0.11, 1.18, 0.25).rotation.x = Math.PI / 2;
      b(sph(0.23, 0xc0392b, 1.2, 0.7, 0.35), 0.22, 0.56, 0.42); b(box(0.07, 0.62, 0.06, 0x6a4528), 0.58, 0.78, 0.42);
      b(box(0.1, 0.1, 0.07, 0xd8d8d8), 0.58, 1.12, 0.42);
      break;
    }
    case 'Majin Magi': b(box(1.2, 0.7, 0.8, 0xd23a8a), 0, 0.65, 0); b(box(0.5, 0.5, 0.78, 0xf0a0cc), 0.45, 1.1, 0); for (const x of [-0.4, 0.4]) for (const z of [-0.42, 0.42]) b(cyl(0.22, 0.22, 0.15, 0x111111, 12), x, 0.25, z).rotation.x = Math.PI / 2; addEyes(g, 1.15, 0.45, 0.15); break;
    case 'Didino': b(sph(0.5, 0xe6d6f2, 1, 1.15, 1), 0, 0.65, 0); b(cone(0.12, 0.5, 0x3aa84a, 5), -0.12, 1.5, 0); b(cone(0.12, 0.55, 0x3aa84a, 5), 0.12, 1.5, 0); b(cone(0.3, 0.45, 0x5a3a2a, 6), 0, 0.5, 0.35).rotation.x = Math.PI; for (const s of [-1, 1]) b(cyl(0.12, 0.12, 0.03, 0x222222, 10), s * 0.18, 0.85, 0.46).rotation.x = Math.PI / 2; break;
    case 'ChatGippitì': b(box(0.7, 0.7, 0.7, 0xf2f2f2), 0, 0.6, 0); b(box(0.12, 0.12, 0.05, 0x44ffd6), -0.15, 0.7, 0.36); b(box(0.12, 0.12, 0.05, 0x44ffd6), 0.15, 0.7, 0.36); b(cyl(0.03, 0.03, 0.3, 0xaaaaaa), 0, 1.1, 0); b(sph(0.07, 0xff4040), 0, 1.3, 0); b(cyl(0.3, 0.3, 0.1, 0x8a8a8a, 8), 0, 0.98, 0); break;
    default: b(sph(0.42, color, 1, 1.05, 1), 0, 0.55, 0); b(sph(0.32, color), 0, 1.08, 0.08); b(cone(0.11, 0.28, color, 4), -0.2, 1.36, 0.02); b(cone(0.11, 0.28, color, 4), 0.2, 1.36, 0.02); addEyes(g, 1.12, 0.34, 0.13, 0.07); b(sph(0.24, 0xf0c9a0, 1, 0.65, 0.35), 0, 0.55, 0.38); break;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildCage() {
  const g = new THREE.Group();
  const bar = 0x3b3f4a;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.add(at(cyl(0.05, 0.05, 1.9, bar, 6), Math.cos(a) * 0.95, 0.95, Math.sin(a) * 0.95));
  }
  g.add(at(cyl(1.05, 1.05, 0.1, 0xd9a21e, 8), 0, 1.95, 0));
  g.add(at(cyl(1.05, 1.05, 0.1, 0xd9a21e, 8), 0, 0.05, 0));
  return g;
}

export function buildCrate() {
  const g = new THREE.Group();
  g.add(at(box(1.2, 1.2, 1.2, 0xe8c27a), 0, 0.6, 0));
  g.add(at(box(1.24, 0.12, 1.24, 0xc0392b), 0, 1.0, 0));
  g.add(at(box(1.24, 0.12, 1.24, 0xc0392b), 0, 0.2, 0));
  g.add(at(box(0.5, 0.5, 0.04, 0xffe14a), 0, 0.6, 0.61));
  return g;
}

export function buildAmp(active) {
  const g = new THREE.Group();
  const col = active ? 0x44ff88 : 0x888e99;
  g.add(at(box(0.9, 1.2, 0.6, 0x20232b), 0, 0.6, 0));
  g.add(at(cyl(0.28, 0.28, 0.06, col, 14), 0, 0.5, 0.31)).children.at(-1).rotation.x = Math.PI / 2;
  g.add(at(box(0.7, 0.1, 0.04, col), 0, 1.05, 0.31));
  g.userData.led = g.children.at(-1);
  return g;
}

export function buildPortal({ ringColor = 0xff3bd1, discColor = 0xffe14a, baseColor = 0x3a2a4a } = {}) {
  const g = new THREE.Group();
  const ring = shadow(new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.2, 6, 16), mat(ringColor, { emissive: ringColor, emissiveIntensity: 0.9 })));
  ring.position.y = 1.8; g.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), new THREE.MeshBasicMaterial({ color: discColor, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  disc.position.y = 1.8; g.add(disc);
  g.add(at(cyl(1.6, 1.8, 0.3, baseColor, 14), 0, 0.15, 0));
  g.userData = { ring, disc };
  return g;
}

export function buildGem(value) {
  const col = value >= 25 ? 0xb04aff : value >= 10 ? 0x3ac85a : value >= 5 ? 0xe23a2a : 0xffd23a;
  const g = new THREE.Group();
  const slice = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 3), mat(col, { emissive: col, emissiveIntensity: 0.35 })));
  slice.rotation.x = Math.PI / 2; g.add(slice);
  const crust = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.66, 6), mat(0xb8741f)));
  crust.rotation.z = Math.PI / 2; crust.position.set(0, -0.16, 0); g.add(crust);
  g.scale.setScalar(value >= 25 ? 1.5 : value >= 10 ? 1.25 : 1);
  return g;
}

export function buildSpring() {
  const g = new THREE.Group();
  g.add(at(cyl(0.7, 0.8, 0.25, 0x333840, 12), 0, 0.12, 0));
  const pad = cyl(0.6, 0.6, 0.12, 0xffe14a, 12); pad.position.y = 0.3; g.add(pad);
  g.userData.pad = pad;
  return g;
}

export function buildProp(kind, rng) {
  const g = new THREE.Group();
  const s = 0.85 + rng() * 0.6;
  const b = (m, x = 0, y = 0, z = 0) => g.add(at(m, x, y, z));
  switch (kind) {
    case 'tree': b(cyl(0.2, 0.28, 1.6, 0x7a4a22, 7), 0, 0.8); b(cone(1.0, 1.6, 0x3f9a3a, 7), 0, 2.2); b(cone(0.75, 1.3, 0x4ab04a, 7), 0, 3.0); break;
    case 'house': { const c = [0xf0d9a8, 0xe8b9a0, 0xc9d9a0][Math.floor(rng() * 3)]; b(box(2, 1.6, 2, c), 0, 0.8); b(cone(1.7, 1.1, 0xb4452d, 4), 0, 2.15).rotation.y = Math.PI / 4; b(box(0.45, 0.8, 0.05, 0x5a3a22), 0, 0.4, 1.02); b(box(0.4, 0.4, 0.05, 0x9ad4ff), 0.6, 1.0, 1.02); break; }
    case 'cactus': b(cyl(0.25, 0.3, 2.0, 0x3f9a5a, 8), 0, 1.0); b(cyl(0.16, 0.16, 0.8, 0x3f9a5a, 8), 0.5, 1.2).rotation.z = 0; b(cyl(0.16, 0.16, 0.5, 0x3f9a5a, 8), 0.5, 1.65); b(cyl(0.14, 0.14, 0.6, 0x3f9a5a, 8), -0.45, 1.0); break;
    case 'lantern': b(cyl(0.3, 0.4, 0.4, 0x8a8f98, 6), 0, 0.2); b(cyl(0.18, 0.22, 0.9, 0x9aa0aa, 6), 0, 0.85); b(box(0.5, 0.5, 0.5, 0xffe9a0, { emissive: 0xffc94a, emissiveIntensity: 0.5 }), 0, 1.5); b(cone(0.5, 0.35, 0x8a3a2a, 4), 0, 1.95).rotation.y = Math.PI / 4; break;
    case 'antenna': b(cyl(0.1, 0.22, 3.4, 0xcfd3dc, 6), 0, 1.7); for (const y of [2.4, 3.0]) b(box(1.1, 0.08, 0.08, 0xcfd3dc), 0, y); b(sph(0.16, 0xff3bd1, 1, 1, 1, { emissive: 0xff3bd1, emissiveIntensity: 0.8 }), 0, 3.5); break;
    case 'rock': b(new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), mat(0xb5532e)), 0, 0.6).castShadow = true; b(new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), mat(0xa04a2a)), 0.8, 0.3); break;
    case 'rapa': b(sph(0.8, 0xeadcf5, 1, 1.1, 1), 0, 0.8); b(cone(0.8, 0.5, 0x9a4ab0, 12), 0, 1.45).scale.set(1, 0.5, 1); for (const a of [-0.5, 0, 0.5]) b(cone(0.12, 0.8, 0x3aa84a, 5), a * 0.3, 1.9).rotation.z = a * 0.6; break;
    default: break;
  }
  g.scale.setScalar(s);
  g.rotation.y = rng() * Math.PI * 2;
  return g;
}
