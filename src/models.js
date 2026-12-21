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

/**
 * Gronda dei tetti: quanto il tetto sporge oltre il muro su ogni lato.
 * Tenuta uguale su tutti i lati, così il tetto non sembra appoggiato storto.
 */
export const ROOF_EAVE = 0.16;

/**
 * Tetto a due falde: prisma triangolare con colmo sull'asse lungo della casa.
 * Il gruppo ha l'origine sulla base, quindi si appoggia esattamente sulla cima dei muri.
 * `wallW` × `wallD` sono i muri; la gronda viene aggiunta su ogni lato.
 */
export function gableRoof(wallW, wallD, h, color, eave = ROOF_EAVE) {
  const w = wallW + eave * 2, d = wallD + eave * 2;
  const alongX = w >= d;
  const across = alongX ? d : w, length = alongX ? w : d;
  // Triangolo equilatero di lato 1: base larga r*√3, altezza 1.5*r.
  // CylinderGeometry mette il primo spigolo verso +Z, quindi la punta va ruotata in su.
  const r = 1 / Math.sqrt(3);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 3), mat(color));
  mesh.rotation.x = -Math.PI / 2;              // punta del triangolo verso l'alto
  mesh.scale.set(across / (r * Math.sqrt(3)), length, h / (1.5 * r));
  mesh.position.y = h / 3;                     // base a y = 0, colmo a y = h
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  if (alongX) group.rotation.y = Math.PI / 2;  // colmo lungo X per le case larghe
  group.userData.roof = 'gable';
  group.userData.roofSize = { width: w, height: h, depth: d };
  return group;
}

/** Tetto a padiglione (piramide) su base rettangolare, origine sulla base. */
export function pyramidRoof(wallW, wallD, h, color, eave = ROOF_EAVE) {
  const w = wallW + eave * 2, d = wallD + eave * 2;
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4), mat(color));
  mesh.rotation.y = Math.PI / 4;               // spigoli paralleli ai muri
  mesh.position.y = 0.5;                       // base a 0 prima della scala del gruppo
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  group.scale.set(w, h, d);                    // scala dopo la rotazione: base w × d
  group.userData.roof = 'pyramid';
  group.userData.roofSize = { width: w, height: h, depth: d };
  return group;
}

/** Tetto scelto dalla pianta: piramide se quasi quadrata, altrimenti due falde. */
export function roofFor(wallW, wallD, h, color, eave = ROOF_EAVE) {
  const square = Math.abs(wallW - wallD) <= 0.2;
  return square ? pyramidRoof(wallW, wallD, h, color, eave) : gableRoof(wallW, wallD, h, color, eave);
}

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
    case 'principal':
      top(box(0.65, 0.08, 0.65, 0x2a2a3a), 0, 1.05);
      top(box(0.35, 0.25, 0.35, 0x2a2a3a), 0, 1.2);
      for (const x of [-0.17, 0.17]) part(cyl(0.11, 0.11, 0.035, 0x2a2a2a, 10), x, 0.64, 0.43, 0, Math.PI / 2);
      top(box(0.14, 0.035, 0.035, 0x2a2a2a), 0, 0.64, 0.45);
      top(box(0.45, 0.3, 0.12, 0x8a3a3a), 0, 0.35, 0.52);
      break;
    case 'cultist': top(cone(0.5, 0.8, 0x3a1a5a, 8), 0, 1.15); top(cyl(0.04, 0.04, 0.5, 0xbbbbbb), 0.3, 1.2); top(sph(0.08, 0xff3bd1), 0.3, 1.5); break;
    case 'coyote': top(cone(0.13, 0.4, color, 4), -0.26, 1.05); top(cone(0.13, 0.4, color, 4), 0.26, 1.05); top(box(0.28, 0.2, 0.35, color), 0, 0.5, 0.55); top(sph(0.06, 0x111111), 0, 0.58, 0.74); break;
    case 'bigot': top(cyl(0.6, 0.6, 0.05, 0x111111, 14), 0, 1.0); top(cyl(0.3, 0.3, 0.3, 0x111111, 12), 0, 1.18); break;
    case 'drone': hover = true; top(cyl(0.03, 0.03, 0.6, 0xcccccc), 0, 1.2); top(sph(0.09, 0xff4040), 0, 1.55); top(cyl(0.7, 0.7, 0.04, 0x9aa0aa, 14), 0, 0.5); break;
    case 'sindaca': top(sph(0.3, 0x3a2a1a), 0, 1.08); top(sph(0.16, 0x3a2a1a), 0, 1.4); top(box(0.9, 0.12, 0.62, 0xe8d23a), 0, 0.5, 0.05); top(cyl(0.07, 0.07, 1.1, 0x222222, 8), 0.75, 0.9, 0.2); top(sph(0.28, 0xff3b6a), 0.75, 1.55, 0.2); break;
    case 'rapajoe': top(cone(0.11, 0.55, 0x3aa84a, 5), -0.15, 1.2); top(cone(0.11, 0.6, 0x3aa84a, 5), 0.15, 1.2); top(cone(0.11, 0.5, 0x3aa84a, 5), 0, 1.22, 0.15); top(cyl(0.05, 0.05, 0.8, 0xdddddd), 0.6, 0.9, 0); top(sph(0.12, 0x44ffd6), 0.6, 1.35); break;
    case 'magnate': top(sph(0.46, 0x99ddff, 1, 1, 1, { transparent: true, opacity: 0.35 }), 0, 0.66, 0.02); top(cyl(0.03, 0.03, 0.7, 0xdddddd), 0, 1.35); top(sph(0.09, 0xff7a2a), 0, 1.75); top(box(0.95, 0.7, 0.4, 0xdadde4), 0, 0.2, -0.45); break;
    case 'croc': top(box(0.65, 0.22, 0.65, color), 0, 0.42, 0.55); for (const x of [-0.22, 0.22]) part(cone(0.07, 0.18, 0xffffff, 4), x, 0.34, 0.82, 0, Math.PI); top(box(0.7, 0.18, 0.5, 0x6a3a5a), 0, 0.92, -0.05); break;
    case 'magic': top(cone(0.48, 0.75, 0x3a1a5a, 8), 0, 1.18); top(cyl(0.035, 0.035, 0.9, 0x8a5a2a), 0.55, 0.75); top(sph(0.11, 0xff7ae8, 1, 1, 1, { emissive: 0xff3bd1, emissiveIntensity: 0.7 }), 0.55, 1.22); break;
    case 'mantis':
      part(cyl(0.035, 0.045, 0.55, color, 6), -0.16, 1.15, 0, -0.35);
      part(cyl(0.035, 0.045, 0.55, color, 6), 0.16, 1.15, 0, 0.35);
      part(cyl(0.06, 0.08, 0.65, color, 6), -0.48, 0.65, 0.25, -0.8, 0.5);
      part(cyl(0.06, 0.08, 0.65, color, 6), 0.48, 0.65, 0.25, 0.8, 0.5);
      top(box(0.3, 0.09, 0.07, 0xd23a5a), 0, 0.45, 0.52);
      break;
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
      // Papera gialla: becco largo e piatto da anatra (due mandibole
      // schiacciate, non un cono da pulcino), cappello peruviano con paraorecchie
      // e pon pon, flauto dolce ben visibile.
      b(sph(0.45, 0xffd83a, 1, 1.05, 1.1), 0, 0.5, 0);
      const billTop = b(sph(0.18, 0xff9a2a, 1.5, 0.34, 1.15), 0, 0.565, 0.5); billTop.name = 'becco';
      const billLow = b(sph(0.15, 0xff8a1a, 1.4, 0.26, 1.05), 0, 0.5, 0.48); billLow.name = 'becco';
      for (const side of [-1, 1]) b(sph(0.018, 0x8a5a2a), side * 0.065, 0.61, 0.675);
      addEyes(g, 0.72, 0.34, 0.15);
      // Chullo: calotta rossa a righe, fascia chiara, paraorecchie e pon pon.
      const hat = 0xc0392b, band = 0xe8e0d0, stripe = 0x2f7a4a;
      const dome = b(sph(0.32, hat, 1, 0.8, 1), 0, 0.92, -0.02); dome.name = 'cappello';
      b(cyl(0.4, 0.42, 0.1, band, 12), 0, 0.82, -0.02).name = 'cappello';
      b(cyl(0.315, 0.315, 0.04, band, 12), 0, 0.99, -0.02).name = 'cappello';
      b(cyl(0.28, 0.29, 0.035, stripe, 12), 0, 1.06, -0.02).name = 'cappello';
      for (const side of [-1, 1]) {
        b(box(0.1, 0.3, 0.08, hat), side * 0.4, 0.7, -0.02).rotation.z = side * 0.05;
        b(sph(0.045, band), side * 0.46, 0.55, -0.02);
      }
      b(cyl(0.018, 0.018, 0.1, band, 6), 0, 1.19, -0.02);
      b(sph(0.075, band), 0, 1.28, -0.02).name = 'ponpon';
      const flute = b(cyl(0.035, 0.035, 0.85, 0xe8e0c8, 8), 0.4, 0.42, 0.32); flute.rotation.set(0.4, 0, -0.65); flute.name = 'flauto';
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
      // Alex, informatico cinico: capelli biondi col ciuffo, barba, occhiali da
      // vista e chitarra elettrica. La chitarra è un gruppo unico: corpo, manico
      // e paletta si toccano, altrimenti sembra smontata in mano.
      b(cyl(0.32, 0.38, 0.8, 0x2a2f3a), 0, 0.55, 0);
      b(sph(0.28, 0xf0c9a0), 0, 1.15, 0);
      addEyes(g, 1.17, 0.245, 0.105, 0.05);
      // Calotta bionda dietro, ciuffo davanti e basette: il ciuffo è la parte
      // che si deve vedere di profilo, quindi sporge sul lato del viso.
      b(sph(0.3, 0xf0c85a, 1.04, 0.74, 1), 0, 1.29, -0.06);
      b(sph(0.17, 0xf0c85a, 1.45, 0.52, 0.55), 0, 1.32, 0.19).rotation.x = -0.28;
      for (const s of [-1, 1]) b(box(0.07, 0.2, 0.07, 0xf0c85a), s * 0.255, 1.19, 0.15);
      // Barba sulla mascella, baffi e ciuffo di mento. La barba sta sotto il
      // livello degli occhi, altrimenti se li mangia.
      b(sph(0.27, 0xcfa042, 1, 0.5, 0.85), 0, 0.96, 0.05);
      b(sph(0.1, 0xcfa042, 1.3, 1, 0.75), 0, 0.9, 0.2);
      b(box(0.2, 0.05, 0.06, 0xbf9038), 0, 1.1, 0.26);
      // Occhiali da vista: lenti tonde a cerchio, ponte e stanghette. Le lenti
      // stanno davanti agli occhi, non dentro la testa.
      for (const s of [-1, 1]) {
        b(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 4, 10), mat(0x2a2a2a)), s * 0.12, 1.17, 0.3);
        b(box(0.03, 0.03, 0.27, 0x2a2a2a), s * 0.235, 1.18, 0.17);
      }
      b(box(0.055, 0.025, 0.03, 0x2a2a2a), 0, 1.17, 0.3);
      const guitar = new THREE.Group();
      guitar.name = 'chitarra';
      guitar.position.set(0.1, 0.55, 0.4);
      guitar.rotation.set(0.1, 0, -0.85);
      guitar.scale.setScalar(0.85);
      g.add(guitar);
      const bodyLow = at(sph(0.21, 0xc0392b, 1.15, 1, 0.34), 0, -0.04, 0); bodyLow.name = 'corpo';
      const bodyHigh = at(sph(0.15, 0xc0392b, 1.05, 0.95, 0.34), 0, 0.2, 0); bodyHigh.name = 'corpo';
      const neck = at(box(0.07, 0.56, 0.06, 0x6a4528), 0, 0.58, 0.01); neck.name = 'manico';
      const board = at(box(0.075, 0.5, 0.02, 0x2a1a12), 0, 0.58, 0.05); board.name = 'manico';
      const headstock = at(box(0.12, 0.16, 0.05, 0x2a1a12), 0, 0.92, 0.01); headstock.name = 'paletta';
      for (const mesh of [bodyLow, bodyHigh, neck, board, headstock]) guitar.add(mesh);
      // Ponte, corde e tasti: pochi pezzi, ma tengono insieme la lettura.
      // Le corde stanno davanti alla tastiera, altrimenti spariscono nel legno.
      guitar.add(at(box(0.19, 0.05, 0.04, 0xd8d8d8), 0, 0.03, 0.085));
      for (const x of [-0.012, 0.012]) guitar.add(at(box(0.008, 0.74, 0.008, 0xe8e8e8), x, 0.47, 0.09));
      for (let i = 0; i < 4; i++) guitar.add(at(box(0.075, 0.012, 0.022, 0xe8e0d0), 0, 0.4 + i * 0.08, 0.062));
      for (const y of [-0.04, 0.1]) guitar.add(at(box(0.11, 0.035, 0.012, 0x1f1f24), 0, y, 0.09));
      guitar.add(at(sph(0.022, 0xd8d8d8), 0.14, -0.14, 0.09));
      break;
    }
    case 'Brisé': {
      // Brisé, gatto con gli stivali: orecchie, coda e due stivali in evidenza.
      b(sph(0.42, color, 1, 1.15, 1), 0, 0.75, 0);
      b(sph(0.33, color), 0, 1.35, 0.05);
      for (const s of [-1, 1]) b(cone(0.13, 0.3, color, 4), s * 0.19, 1.62, 0.02);
      addEyes(g, 1.4, 0.3, 0.13, 0.075, 0x2a9a3a);
      b(sph(0.11, 0xf0e0d0, 1.3, 0.8, 0.7), 0, 1.26, 0.3);
      b(cyl(0.055, 0.035, 0.7, color, 6), 0.3, 0.95, -0.36).rotation.x = 0.6;
      for (const s of [-1, 1]) {
        b(box(0.26, 0.42, 0.44, 0x8a5a22), s * 0.2, 0.21, 0.04);
        b(box(0.3, 0.1, 0.48, 0xc8a45a), s * 0.2, 0.42, 0.04);
      }
      break;
    }
    case 'Didino': b(sph(0.5, 0xe6d6f2, 1, 1.15, 1), 0, 0.65, 0); b(cone(0.12, 0.5, 0x3aa84a, 5), -0.12, 1.5, 0); b(cone(0.12, 0.55, 0x3aa84a, 5), 0.12, 1.5, 0); b(cone(0.3, 0.45, 0x5a3a2a, 6), 0, 0.5, 0.35).rotation.x = Math.PI; for (const s of [-1, 1]) b(cyl(0.12, 0.12, 0.03, 0x222222, 10), s * 0.18, 0.85, 0.46).rotation.x = Math.PI / 2; break;
    case 'ChatGippitì': b(box(0.7, 0.7, 0.7, 0xf2f2f2), 0, 0.6, 0); b(box(0.12, 0.12, 0.05, 0x44ffd6), -0.15, 0.7, 0.36); b(box(0.12, 0.12, 0.05, 0x44ffd6), 0.15, 0.7, 0.36); b(cyl(0.03, 0.03, 0.3, 0xaaaaaa), 0, 1.1, 0); b(sph(0.07, 0xff4040), 0, 1.3, 0); b(cyl(0.3, 0.3, 0.1, 0x8a8a8a, 8), 0, 0.98, 0); break;
    default: b(sph(0.42, color, 1, 1.05, 1), 0, 0.55, 0); b(sph(0.32, color), 0, 1.08, 0.08); b(cone(0.11, 0.28, color, 4), -0.2, 1.36, 0.02); b(cone(0.11, 0.28, color, 4), 0.2, 1.36, 0.02); addEyes(g, 1.12, 0.34, 0.13, 0.07); b(sph(0.24, 0xf0c9a0, 1, 0.65, 0.35), 0, 0.55, 0.38); break;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/**
 * Fetta-shuriken: un cuneo di pizza con la crosta su un lato e due ritagli di
 * pomodoro. Gira su se stessa, quindi resta leggibile anche di profilo.
 */
export function buildShuriken() {
  const g = new THREE.Group();
  const disc = new THREE.Group();
  g.add(disc);
  disc.add(at(cone(0.34, 0.09, 0xffd23a, 3), 0, 0, 0));
  disc.add(at(box(0.42, 0.06, 0.1, 0xd98a3a), 0, 0.02, -0.2));
  disc.add(at(sph(0.055, 0xc83232, 1, 0.5, 1), 0.07, 0.06, 0.02));
  disc.add(at(sph(0.045, 0xc83232, 1, 0.5, 1), -0.06, 0.06, 0.08));
  g.userData = { disc };
  return g;
}

/**
 * Arma in mano dell'avatar. Poche forme riusate con il colore dell'arma: il
 * badile di Luca resta un badile, il flauto di Joe un flauto, la padella di
 * Paolone una padella, senza un modello dedicato per ogni amico.
 */
export function buildWeaponProp(kind = 'orb', color = 0xffd23a) {
  const g = new THREE.Group();
  const b = (m, x, y, z) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  switch (kind) {
    case 'shovel':
      b(cyl(0.035, 0.035, 0.9, 0x7a4a22, 8), 0, 0.16, 0);
      b(box(0.26, 0.34, 0.05, 0x9aa0a8), 0, -0.32, 0.02);
      break;
    case 'flute':
      b(cyl(0.03, 0.035, 0.7, 0xe8e0c8, 8), 0, 0, 0).rotation.x = Math.PI / 2;
      for (let i = 0; i < 3; i++) b(sph(0.016, 0x6a5a45), 0.02, 0.06, -0.18 + i * 0.16);
      break;
    case 'guitar':
      b(sph(0.2, color, 1.15, 0.75, 0.35), 0, -0.1, 0);
      b(box(0.06, 0.52, 0.07, 0x6a4528), 0, 0.28, 0);
      b(box(0.09, 0.1, 0.08, 0xd8d8d8), 0, 0.56, 0);
      break;
    case 'bass':
      b(sph(0.17, color, 1.1, 0.8, 0.35), 0, -0.1, 0);
      b(cyl(0.025, 0.025, 0.66, 0x4a3018, 6), 0, 0.3, 0);
      b(box(0.08, 0.1, 0.08, 0x2a2a2a), 0, 0.64, 0);
      break;
    case 'drum':
      b(cyl(0.2, 0.2, 0.22, color, 12), 0, 0, 0);
      b(cyl(0.18, 0.18, 0.03, 0xf0e8d8, 12), 0, 0.12, 0);
      break;
    case 'keys':
      b(box(0.42, 0.08, 0.22, 0x29252a), 0, 0, 0);
      for (let i = 0; i < 6; i++) b(box(0.055, 0.03, 0.16, 0xf4f0e8), -0.16 + i * 0.065, 0.05, 0.02);
      break;
    case 'staff':
      b(cyl(0.03, 0.035, 0.9, 0x6a4a2a, 7), 0, 0, 0);
      b(sph(0.1, color, 1, 1, 1, { emissive: color, emissiveIntensity: 0.6 }), 0, 0.46, 0);
      break;
    case 'pan':
      b(cyl(0.19, 0.19, 0.05, 0x3a3a3a, 12), 0, 0, 0).rotation.x = Math.PI / 2;
      b(box(0.05, 0.42, 0.05, 0x3a3a3a), 0, -0.2, 0);
      break;
    case 'horn':
      b(cyl(0.05, 0.05, 0.36, 0xb8b8c0, 8), 0, -0.1, 0).rotation.z = Math.PI / 2;
      b(cone(0.14, 0.26, color, 8), 0.24, -0.1, 0).rotation.z = -Math.PI / 2;
      break;
    case 'trumpet':
      b(cyl(0.04, 0.04, 0.42, 0xd9b23a, 8), 0, 0, 0).rotation.x = Math.PI / 2;
      b(cone(0.11, 0.22, color, 8), 0, 0, 0.28).rotation.x = -Math.PI / 2;
      break;
    case 'rocket':
      b(cyl(0.09, 0.09, 0.4, 0xe8e4ea, 10), 0, 0, 0);
      b(cone(0.09, 0.2, color, 10), 0, 0.3, 0);
      for (const side of [-1, 1]) b(box(0.03, 0.14, 0.12, 0xffd23a), side * 0.1, -0.12, 0);
      break;
    case 'bubble':
      b(sph(0.17, color, 1, 1, 1, { transparent: true, opacity: 0.55 }), 0, 0, 0);
      b(sph(0.08, 0xffffff, 1, 1, 1, { transparent: true, opacity: 0.4 }), 0.08, 0.08, 0.02);
      break;
    case 'cube':
      b(box(0.17, 0.17, 0.17, color, { emissive: color, emissiveIntensity: 0.5 }), 0, 0, 0);
      b(box(0.2, 0.02, 0.2, 0x222222), 0, 0.11, 0);
      break;
    case 'chair':
      b(box(0.3, 0.05, 0.3, color), 0, 0, 0);
      for (const x of [-0.12, 0.12]) for (const z of [-0.12, 0.12]) b(cyl(0.025, 0.025, 0.36, 0x6a4a2a, 6), x, -0.18, z);
      break;
    case 'harmonica':
      b(box(0.28, 0.07, 0.08, 0xb8b8c0), 0, 0, 0);
      for (let i = 0; i < 4; i++) b(box(0.03, 0.04, 0.02, 0x3a3a3a), -0.09 + i * 0.06, 0, 0.05);
      break;
    case 'violin':
      b(sph(0.16, 0xb85a2a, 1, 1.3, 0.4), 0, -0.05, 0);
      b(box(0.05, 0.4, 0.05, 0x4a2a12), 0, 0.24, 0);
      b(cyl(0.012, 0.012, 0.5, 0xe8e0c8, 4), 0.12, 0.14, 0).rotation.z = 0.34;
      break;
    case 'bell':
      b(cone(0.13, 0.2, color, 10), 0, 0.02, 0);
      b(sph(0.04, 0xffe9a0), 0, -0.12, 0);
      b(cyl(0.02, 0.02, 0.18, 0x6a4a2a, 6), 0, 0.2, 0);
      break;
    case 'mic':
      b(cyl(0.035, 0.035, 0.3, 0x333333, 8), 0, -0.1, 0);
      b(sph(0.09, color, 1, 1, 1, { emissive: color, emissiveIntensity: 0.35 }), 0, 0.12, 0);
      break;
    case 'beak':
      b(cone(0.1, 0.3, color, 6), 0, 0, 0.1).rotation.x = Math.PI / 2;
      b(box(0.16, 0.14, 0.18, 0x3a2a1a), 0, 0, -0.12);
      break;
    case 'bow':
      b(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 6, 12, Math.PI), mat(0x8a5a2a)), 0, 0, 0).rotation.z = Math.PI / 2;
      b(cyl(0.01, 0.01, 0.4, 0xe8e0c8, 4), 0, 0, 0).rotation.z = Math.PI / 2;
      break;
    case 'accordion':
      b(box(0.24, 0.3, 0.14, color), 0, 0, 0);
      b(box(0.06, 0.3, 0.16, 0x2a2a2a), -0.15, 0, 0);
      b(box(0.06, 0.3, 0.16, 0x2a2a2a), 0.15, 0, 0);
      break;
    default:
      b(sph(0.13, color, 1, 1, 1, { emissive: color, emissiveIntensity: 0.4 }), 0, 0, 0);
      break;
  }
  g.userData = { swingBase: -0.25, weaponProp: kind };
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/**
 * Avatar giocabile di un amico liberato. Riusa il modello da gabbia, ma lo chiude
 * in un gruppo con il rig minimo che Player._animate si aspetta di trovare.
 * Con un'arma personale il modello tiene in mano il prop corrispondente.
 */
// Questi cinque amici hanno già lo strumento nel modello da gabbia: un secondo
// prop in mano sarebbe un doppione, quindi l'arma resta quella disegnata.
const HOLDS_INSTRUMENT = new Set(['Joe', 'Luca', 'Tom', 'Alex', 'Ciriaco', 'Brisé']);

export function buildFriendAvatar(name, color, weapon = null) {
  const g = new THREE.Group();
  const body = buildFriend(name, color);
  g.add(body);
  const weaponProp = weapon && !HOLDS_INSTRUMENT.has(name) ? buildWeaponProp(weapon.prop, weapon.color ?? color) : null;
  if (weaponProp) {
    weaponProp.position.set(0.46, 0.55, 0.28);
    weaponProp.rotation.set(-0.25, 0, -0.4);
    body.add(weaponProp);
  }
  g.userData = { body, legs: [], tail: new THREE.Object3D(), head: body, friend: name, weaponProp, weapon: weapon?.id || null };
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

/** Prop con una faccia riconoscibile (porta, vetrina): ruotati a quarti di giro. */
const SNAP_ROTATION = new Set(['house', 'mansion', 'school', 'convent', 'monastery', 'restaurant', 'bookshelf', 'stage']);

export function buildProp(kind, rng, scale = null) {
  const g = new THREE.Group();
  const randomScale = 0.85 + rng() * 0.6;
  const s = scale ?? randomScale;
  const b = (m, x = 0, y = 0, z = 0) => g.add(at(m, x, y, z));
  const part = (m, x = 0, y = 0, z = 0) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  switch (kind) {
    case 'tree': b(cyl(0.2, 0.28, 1.6, 0x7a4a22, 7), 0, 0.8); b(cone(1.0, 1.6, 0x3f9a3a, 7), 0, 2.2); b(cone(0.75, 1.3, 0x4ab04a, 7), 0, 3.0); break;
    case 'house': {
      const c = [0xf0d9a8, 0xe8b9a0, 0xc9d9a0][Math.floor(rng() * 3)];
      b(box(2, 1.6, 2, c), 0, 0.8);
      b(gableRoof(2, 2, 0.85, 0xb4452d), 0, 1.6);
      b(box(0.45, 0.8, 0.05, 0x5a3a22), 0, 0.4, 1.02);
      b(box(0.4, 0.4, 0.05, 0x9ad4ff), 0.6, 1.0, 1.02);
      break;
    }
    case 'cactus': b(cyl(0.25, 0.3, 2.0, 0x3f9a5a, 8), 0, 1.0); b(cyl(0.16, 0.16, 0.8, 0x3f9a5a, 8), 0.5, 1.2).rotation.z = 0; b(cyl(0.16, 0.16, 0.5, 0x3f9a5a, 8), 0.5, 1.65); b(cyl(0.14, 0.14, 0.6, 0x3f9a5a, 8), -0.45, 1.0); break;
    case 'lantern':
      b(cyl(0.3, 0.4, 0.4, 0x8a8f98, 6), 0, 0.2);
      b(cyl(0.18, 0.22, 0.9, 0x9aa0aa, 6), 0, 0.85);
      b(box(0.5, 0.5, 0.5, 0xffe9a0, { emissive: 0xffc94a, emissiveIntensity: 0.5 }), 0, 1.5);
      b(pyramidRoof(0.52, 0.52, 0.32, 0x8a3a2a, 0.04), 0, 1.75);
      break;
    case 'antenna': b(cyl(0.1, 0.22, 3.4, 0xcfd3dc, 6), 0, 1.7); for (const y of [2.4, 3.0]) b(box(1.1, 0.08, 0.08, 0xcfd3dc), 0, y); b(sph(0.16, 0xff3bd1, 1, 1, 1, { emissive: 0xff3bd1, emissiveIntensity: 0.8 }), 0, 3.5); break;
    case 'rock': b(new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), mat(0xb5532e)), 0, 0.6).castShadow = true; b(new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), mat(0xa04a2a)), 0.8, 0.3); break;
    case 'rapa': b(sph(0.8, 0xeadcf5, 1, 1.1, 1), 0, 0.8); b(cone(0.8, 0.5, 0x9a4ab0, 12), 0, 1.45).scale.set(1, 0.5, 1); for (const a of [-0.5, 0, 0.5]) b(cone(0.12, 0.8, 0x3aa84a, 5), a * 0.3, 1.9).rotation.z = a * 0.6; break;
    case 'hamburger': {
      b(cyl(1.05, 1.15, 0.3, 0xd98a3a, 12), 0, 0.2);
      b(cyl(1, 1, 0.22, 0x6a3a1a, 12), 0, 0.45);
      b(box(1.7, 0.12, 1.7, 0xffd23a), 0, 0.62);
      b(cyl(1.05, 1.05, 0.14, 0x4a9a3a, 12), 0, 0.75);
      b(sph(1, 0xe8a04a, 1, 0.42, 1), 0, 1.0);
      for (const [x, z] of [[-0.35, -0.2], [0.25, -0.3], [0, 0.25]]) b(sph(0.07, 0xfff0c0, 1, 0.35, 1), x, 1.36, z);
      break;
    }
    case 'mansion': {
      b(box(3.4, 2.2, 2.6, 0xe8cfa0), 0, 1.1);
      b(box(3.8, 0.3, 3, 0x8a4a3a), 0, 2.35);
      b(gableRoof(3.8, 3, 0.9, 0x8a4a3a, 0.14), 0, 2.5);
      for (const x of [-1.35, -0.45, 0.45, 1.35]) b(cyl(0.12, 0.15, 1.8, 0xfff0d0, 6), x, 1.0, 1.35);
      b(box(0.65, 1.1, 0.08, 0x5a3a22), 0, 0.55, 1.34);
      for (const x of [-1.1, 1.1]) b(box(0.45, 0.55, 0.08, 0x9ad4ff), x, 1.45, 1.34);
      break;
    }
    case 'stage': {
      b(box(3.2, 0.35, 2.2, 0x6a3a8a), 0, 0.18);
      for (const x of [-1.25, 1.25]) {
        b(box(0.55, 1.1, 0.55, 0x22232b), x, 0.9);
        part(cyl(0.18, 0.18, 0.05, 0x9aa0aa, 10), x, 1.0, 0.3).rotation.x = Math.PI / 2;
      }
      part(box(0.55, 0.38, 0.12, 0xd9781e), 0, 0.85, 0).rotation.z = -0.2;
      part(box(0.08, 1.25, 0.08, 0x4a2a12), 0.28, 1.35, 0).rotation.z = -0.2;
      break;
    }
    case 'loot': {
      b(sph(0.65, 0x9a6a3a, 1, 1.15, 0.85), 0, 0.7);
      b(cyl(0.18, 0.24, 0.25, 0x6a4522, 7), 0, 1.35);
      for (const [x, z] of [[-0.55, 0.35], [0.5, 0.4], [0.7, -0.25]]) b(sph(0.16, 0xffd23a, 1, 0.35, 1), x, 0.18, z);
      b(box(0.55, 0.35, 0.45, 0x6a3a8a), -0.65, 0.25, -0.35);
      b(sph(0.15, 0x9ad4ff, 1, 0.7, 1, { emissive: 0x9ad4ff, emissiveIntensity: 0.35 }), -0.65, 0.55, -0.35);
      break;
    }
    case 'restaurant': {
      b(box(2.8, 1.8, 2.2, 0xf0d9a8), 0, 0.9);
      b(box(3.1, 0.25, 2.5, 0x8a3a2a), 0, 1.9);
      b(box(0.55, 1.0, 0.08, 0x5a3a22), 0, 0.5, 1.14);
      for (let i = 0; i < 5; i++) b(box(0.5, 0.18, 0.75, i % 2 ? 0xfff0d0 : 0xc83a3a), -1 + i * 0.5, 1.35, 1.35);
      b(box(1.5, 0.45, 0.12, 0x6a3a8a), 0, 2.25, 0.8);
      b(sph(0.28, 0xe8a04a, 1.2, 0.55, 1), 0, 2.28, 0.9);
      break;
    }
    case 'school': {
      b(box(3.0, 1.8, 2.2, 0xe8c46a), 0, 0.9);
      b(gableRoof(3.0, 2.2, 0.95, 0x8a4a3a), 0, 1.8);
      b(box(0.75, 1.4, 0.75, 0xf0d9a8), 0, 2.45, -0.35);
      b(pyramidRoof(0.75, 0.75, 0.5, 0x8a4a3a, 0.05), 0, 3.15, -0.35);
      b(sph(0.18, 0xffd23a), 0, 2.75, 0.05);
      b(box(0.6, 1.0, 0.08, 0x5a3a22), 0, 0.5, 1.14);
      b(box(0.8, 0.5, 0.08, 0xfff0d0), 0.9, 1.1, 1.14);
      break;
    }
    case 'bookshelf': {
      b(box(2.4, 2.5, 0.45, 0x5a3a22), 0, 1.25);
      b(box(2.1, 2.2, 0.5, 0x2a2020), 0, 1.25, 0.05);
      for (const y of [0.45, 1.1, 1.75, 2.35]) b(box(2.25, 0.12, 0.65, 0x8a5a2a), 0, y, 0.15);
      for (let shelf = 0; shelf < 3; shelf++) for (let i = 0; i < 6; i++) {
        const colors = [0xc83a3a, 0x3a6ab8, 0x4a9a3a, 0xe8c46a, 0x8a4ab8];
        b(box(0.22, 0.48 + (i % 2) * 0.12, 0.35, colors[(i + shelf) % colors.length]), -0.85 + i * 0.34, 0.78 + shelf * 0.65, 0.38);
      }
      break;
    }
    case 'convent':
    case 'monastery': {
      b(box(3.2, 1.9, 2.4, 0xd8c8a0), 0, 0.95);
      b(gableRoof(3.2, 2.4, 0.85, 0x6a4a3a, 0.15), 0, 1.9);
      b(box(0.85, 2.8, 0.85, 0xe8d8b8), 0, 1.4, -0.45);
      b(pyramidRoof(0.85, 0.85, 0.6, 0x6a4a3a, 0.05), 0, 2.8, -0.45);
      b(box(0.12, 0.75, 0.12, 0x8a6a3a), 0, 3.75, -0.45);
      b(box(0.5, 0.12, 0.12, 0x8a6a3a), 0, 3.85, -0.45);
      b(box(0.65, 1.1, 0.08, 0x5a3a22), 0, 0.55, 1.24);
      for (const x of [-1.05, 1.05]) b(box(0.45, 0.65, 0.08, 0x9ad4ff), x, 1.1, 1.24);
      break;
    }
    case 'scaffold': {
      for (const x of [-1.1, 1.1]) for (const z of [-0.75, 0.75]) b(cyl(0.07, 0.07, 3.0, 0x9a6a3a, 6), x, 1.5, z);
      for (const y of [0.85, 1.85, 2.75]) {
        b(box(2.6, 0.14, 0.75, 0xc8925a), 0, y, 0.75);
        b(box(2.6, 0.14, 0.75, 0xc8925a), 0, y, -0.75);
      }
      part(box(0.12, 3.2, 0.12, 0x6a4a2a), 0, 1.5, 0.75).rotation.z = 0.65;
      break;
    }
    case 'cake': {
      b(cyl(1.25, 1.35, 0.16, 0xe8e0d8, 14), 0, 0.08);
      b(cyl(0.95, 1.0, 0.75, 0xd98a5a, 14), 0, 0.52);
      b(cyl(0.98, 0.98, 0.18, 0xfff0e0, 14), 0, 0.95);
      b(cyl(0.055, 0.055, 0.65, 0x6aa8d8, 7), 0, 1.35);
      b(sph(0.12, 0xffd23a, 0.75, 1.35, 0.75, { emissive: 0xff8a2a, emissiveIntensity: 0.9 }), 0, 1.78);
      for (const a of [0, 2.1, 4.2]) b(sph(0.12, 0xc83a5a), Math.cos(a) * 0.65, 1.12, Math.sin(a) * 0.65);
      break;
    }
    case 'candyGarland': {
      const colors = [0xff5a7a, 0xffd23a, 0x5ac8ff, 0x8ad84a, 0xb06aff];
      for (const z of [-0.45, 0.45]) {
        for (const x of [-1.45, 1.45]) b(cyl(0.07, 0.09, 2.2, 0x8a5a2a, 6), x, 1.1, z);
        part(box(3.0, 0.06, 0.06, 0xe8e0d8), 0, 1.85, z).rotation.z = 0.08;
        for (let i = 0; i < 5; i++) {
          const x = -1.1 + i * 0.55, y = 1.55 - Math.sin((i / 4) * Math.PI) * 0.35;
          b(sph(0.18, colors[i % colors.length], 1.25, 0.8, 0.8), x, y, z);
          b(box(0.12, 0.12, 0.12, 0xfff0d0), x - 0.22, y, z);
          b(box(0.12, 0.12, 0.12, 0xfff0d0), x + 0.22, y, z);
        }
      }
      break;
    }
    case 'baba': {
      b(cyl(1.0, 1.15, 0.18, 0xe8e0d8, 14), 0, 0.09);
      b(cyl(0.72, 0.9, 0.85, 0xb87332, 12), 0, 0.58);
      b(cyl(0.73, 0.73, 0.16, 0x6a3a1a, 12), 0, 1.03);
      b(sph(0.42, 0xfff0d0, 1, 0.65, 1), 0, 1.28);
      b(sph(0.13, 0xc83a3a), 0, 1.58);
      break;
    }
    case 'armchair': {
      b(box(1.5, 0.45, 1.35, 0x8a3a5a), 0, 0.65);
      b(box(1.5, 1.45, 0.35, 0x8a3a5a), 0, 1.35, -0.55);
      for (const x of [-0.85, 0.85]) b(box(0.35, 0.75, 1.4, 0xa84a6a), x, 0.95);
      for (const x of [-0.55, 0.55]) for (const z of [-0.45, 0.45]) b(cyl(0.08, 0.1, 0.45, 0x4a2a1a, 6), x, 0.23, z);
      b(box(1.0, 0.25, 0.9, 0xe8a0b8), 0, 0.98, 0.1);
      break;
    }
    case 'book': {
      b(box(1.8, 0.28, 1.25, 0x5a2a8a), 0, 0.35);
      b(box(1.65, 0.22, 1.15, 0xfff0d0), 0, 0.52);
      b(box(1.8, 0.16, 1.25, 0x8a4ab8), 0, 0.7);
      b(box(0.18, 0.05, 0.8, 0xffd23a), 0.45, 0.8, 0.35);
      b(sph(0.22, 0xff3bd1, 1, 0.25, 1, { emissive: 0xff3bd1, emissiveIntensity: 0.8 }), 0, 0.82);
      break;
    }
    case 'saloon':
    case 'bar':
    case 'nightclub': {
      const neon = kind === 'nightclub' ? 0xff3bd1 : kind === 'bar' ? 0x44ffd6 : 0xffd23a;
      b(box(3.2, 1.9, 2.3, kind === 'nightclub' ? 0x3a2a4a : 0x9a5a3a), 0, 0.95);
      b(box(3.5, 0.25, 2.6, 0x4a2a1a), 0, 2.0);
      b(box(0.65, 1.15, 0.08, 0x2a1a1a), 0, 0.58, 1.19);
      for (const x of [-1.05, 1.05]) b(box(0.55, 0.6, 0.08, 0x9ad4ff, { emissive: neon, emissiveIntensity: 0.25 }), x, 1.1, 1.19);
      b(box(2.1, 0.5, 0.15, 0x2a2020), 0, 2.35, 0.75);
      b(box(1.75, 0.12, 0.08, neon, { emissive: neon, emissiveIntensity: 0.9 }), 0, 2.35, 0.85);
      break;
    }
    case 'truck': {
      b(box(2.2, 1.0, 1.25, 0x8a3a3a), -0.55, 0.85);
      b(box(1.0, 1.25, 1.2, 0xd23a3a), 1.0, 0.95);
      b(box(0.75, 0.45, 0.08, 0x9ad4ff), 1.05, 1.25, 0.64);
      for (const x of [-1.2, 0.85]) for (const z of [-0.68, 0.68]) part(cyl(0.28, 0.28, 0.18, 0x17191f, 10), x, 0.35, z).rotation.x = Math.PI / 2;
      for (const [x, y] of [[-1.1, 1.55], [-0.45, 1.65], [0.15, 1.5]]) b(box(0.45, 0.45, 0.45, 0x9ad4ff, { emissive: 0x5a8aff, emissiveIntensity: 0.65 }), x, y);
      break;
    }
    case 'sheriffStar': {
      b(cyl(0.09, 0.12, 1.1, 0x6a4a2a, 6), 0, 0.55);
      part(cyl(0.62, 0.62, 0.14, 0xffd23a, 5), 0, 1.35).rotation.x = Math.PI / 2;
      part(cyl(0.25, 0.25, 0.16, 0xe8a04a, 10), 0, 1.35, 0.02).rotation.x = Math.PI / 2;
      break;
    }
    case 'mug': {
      b(cyl(0.55, 0.48, 0.9, 0xd8a24a, 12), 0, 0.5);
      b(cyl(0.58, 0.58, 0.12, 0x3a2a1a, 12), 0, 0.98);
      b(sph(0.5, 0xfff0d0, 1, 0.35, 1), 0, 1.08);
      part(new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.1, 6, 10), mat(0xd8a24a)), 0.58, 0.55).rotation.y = Math.PI / 2;
      break;
    }
    case 'ring': {
      b(box(4.0, 0.35, 3.2, 0x6a3a4a), 0, 0.18);
      b(box(3.6, 0.12, 2.8, 0xd8c8a0), 0, 0.42);
      for (const x of [-1.8, 1.8]) for (const z of [-1.4, 1.4]) b(cyl(0.08, 0.08, 1.5, 0xc8ccd6, 6), x, 1.0, z);
      for (const y of [0.85, 1.35]) {
        for (const z of [-1.4, 1.4]) b(box(3.7, 0.07, 0.07, 0xe8e0d8), 0, y, z);
        for (const x of [-1.8, 1.8]) b(box(0.07, 0.07, 2.9, 0xe8e0d8), x, y);
      }
      break;
    }
    case 'bottles': {
      for (const [x, color] of [[-0.45, 0x3a2a1a], [0.45, 0xf0e8d8]]) {
        b(cyl(0.28, 0.32, 0.85, color, 10), x, 0.48);
        b(cyl(0.13, 0.2, 0.45, color, 8), x, 1.08);
        b(cyl(0.15, 0.15, 0.12, 0xc83a3a, 8), x, 1.35);
        b(box(0.42, 0.3, 0.05, 0xffd23a), x, 0.55, 0.3);
      }
      break;
    }
    case 'chairs': {
      for (const [x, z, angle] of [[-0.85, 0, 0.25], [0.75, 0.35, -0.3], [0, -0.75, 0.1]]) {
        const chair = new THREE.Group();
        chair.add(at(box(0.85, 0.16, 0.8, 0x8a5a2a), 0, 0.65, 0));
        chair.add(at(box(0.85, 0.95, 0.14, 0x8a5a2a), 0, 1.15, -0.35));
        for (const lx of [-0.32, 0.32]) for (const lz of [-0.28, 0.28]) chair.add(at(cyl(0.055, 0.065, 0.6, 0x5a3a22, 6), lx, 0.3, lz));
        chair.position.set(x, 0, z); chair.rotation.y = angle; g.add(chair);
      }
      break;
    }
    case 'belt': {
      b(box(2.4, 0.35, 0.18, 0x5a2a1a), 0, 0.65);
      b(box(0.85, 0.75, 0.25, 0xffd23a), 0, 0.65, 0.08);
      b(box(0.55, 0.45, 0.08, 0xfff0a0, { emissive: 0xffd23a, emissiveIntensity: 0.35 }), 0, 0.65, 0.23);
      for (const x of [-0.85, 0.85]) part(cyl(0.22, 0.22, 0.12, 0xe8a04a, 10), x, 0.65, 0.12).rotation.x = Math.PI / 2;
      break;
    }
    case 'clueBoard': {
      for (const x of [-0.85, 0.85]) part(cyl(0.07, 0.08, 1.8, 0x6a4a2a, 6), x, 0.9).rotation.z = x * 0.12;
      b(box(2.4, 1.55, 0.18, 0x8a5a3a), 0, 1.55);
      for (const [x, y, color] of [[-0.65, 1.8, 0xfff0d0], [0.25, 1.85, 0x9ad4ff], [-0.2, 1.25, 0xffd23a], [0.7, 1.3, 0xff9ab8]]) b(box(0.65, 0.5, 0.05, color), x, y, 0.13);
      part(box(1.25, 0.035, 0.035, 0xc83a3a), 0, 1.55, 0.18).rotation.z = 0.35;
      break;
    }
    case 'letter': {
      b(box(1.8, 0.12, 1.15, 0xfff0d0), 0, 0.3);
      part(box(0.95, 0.05, 0.08, 0xc8b89a), 0, 0.38, 0).rotation.y = 0.65;
      part(box(0.95, 0.05, 0.08, 0xc8b89a), 0, 0.38, 0).rotation.y = -0.65;
      b(cyl(0.18, 0.18, 0.06, 0xc83a3a, 10), 0, 0.42, 0);
      break;
    }
    case 'server': {
      b(box(1.5, 2.4, 1.0, 0x252a35), 0, 1.2);
      for (let i = 0; i < 4; i++) {
        b(box(1.25, 0.4, 0.12, 0x4a5262), 0, 0.45 + i * 0.52, 0.56);
        for (const x of [-0.4, 0, 0.4]) b(sph(0.055, i % 2 ? 0x44ffd6 : 0xff5a5a, 1, 1, 0.5, { emissive: i % 2 ? 0x44ffd6 : 0xff5a5a, emissiveIntensity: 0.8 }), x, 0.45 + i * 0.52, 0.65);
      }
      b(cyl(0.04, 0.04, 0.8, 0x9aa0aa, 6), 0.55, 2.75);
      break;
    }
    case 'gondola': {
      b(box(2.8, 0.45, 0.85, 0x17191f), 0, 0.4);
      part(cone(0.48, 0.9, 0x17191f, 4), 1.65, 0.55).rotation.z = -Math.PI / 2;
      part(cone(0.48, 0.9, 0x17191f, 4), -1.65, 0.55).rotation.z = Math.PI / 2;
      b(box(2.4, 0.12, 0.9, 0xffd23a), 0, 0.68);
      b(box(0.9, 0.55, 0.65, 0xc83a3a), -0.25, 0.95);
      part(cyl(0.045, 0.045, 2.4, 0x8a5a2a, 6), 1.0, 1.25, 0.65).rotation.z = -0.35;
      break;
    }
    case 'ferrisWheel': {
      part(new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.09, 6, 16), mat(0xe8e0d8)), 0, 2.0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        part(box(0.055, 3.0, 0.055, 0x9aa0aa), 0, 2.0).rotation.z = a;
        b(box(0.38, 0.35, 0.38, i % 2 ? 0xff5a7a : 0xffd23a), Math.cos(a) * 1.55, 2.0 + Math.sin(a) * 1.55);
      }
      for (const x of [-0.85, 0.85]) part(cyl(0.09, 0.12, 2.2, 0x6a6a7a, 6), x, 0.9).rotation.z = x * 0.35;
      break;
    }
    case 'pizza': {
      b(cyl(1.25, 1.25, 0.16, 0xc8925a, 14), 0, 0.12);
      b(cyl(1.08, 1.08, 0.12, 0xffd23a, 14), 0, 0.23);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        b(cyl(0.14, 0.14, 0.08, 0xc83a3a, 8), Math.cos(a) * 0.65, 0.34, Math.sin(a) * 0.65);
      }
      for (const [x, z] of [[-0.25, 0.2], [0.3, -0.15], [0.1, 0.45]]) b(box(0.18, 0.08, 0.18, 0x4a9a3a), x, 0.35, z);
      break;
    }
    case 'tears': {
      const croc = buildCreature('croc', 0x5a9a5a, 0.9);
      g.add(croc);
      for (const x of [-0.17, 0.17]) for (let i = 0; i < 3; i++) {
        b(sph(0.075, 0x5ac8ff, 0.65, 1.25, 0.65, { emissive: 0x3a8aff, emissiveIntensity: 0.45 }), x, 0.48 - i * 0.18, 0.48 + i * 0.04);
      }
      break;
    }
    case 'statue': {
      b(box(1.4, 0.45, 1.4, 0x8a8a7a), 0, 0.23);
      b(cyl(0.55, 0.7, 0.55, 0xb8b8a8, 8), 0, 0.72);
      b(cone(0.48, 1.25, 0xd8d8c8, 8), 0, 1.55);
      b(sph(0.28, 0xd8d8c8), 0, 2.25);
      part(new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 6, 12), mat(0xffd23a, { emissive: 0xffd23a, emissiveIntensity: 0.35 })), 0, 2.48);
      break;
    }
    case 'scooter': {
      b(box(1.6, 0.16, 0.45, 0x3a8ab8), 0, 0.35);
      for (const x of [-0.7, 0.7]) part(cyl(0.22, 0.22, 0.16, 0x17191f, 10), x, 0.25).rotation.x = Math.PI / 2;
      part(cyl(0.055, 0.055, 1.25, 0x9aa0aa, 6), 0.65, 0.95).rotation.z = -0.2;
      b(box(0.75, 0.08, 0.08, 0x17191f), 0.52, 1.55);
      b(box(0.45, 0.3, 0.35, 0xffd23a, { emissive: 0xffd23a, emissiveIntensity: 0.3 }), -0.45, 0.6);
      break;
    }
    case 'boat': {
      b(box(3.4, 0.55, 1.25, 0xe8e0d8), 0, 0.45);
      part(cone(0.72, 1.1, 0xe8e0d8, 4), 2.0, 0.55).rotation.z = -Math.PI / 2;
      b(box(3.0, 0.12, 1.3, 0x3a6ab8), 0, 0.75);
      b(box(1.2, 0.75, 0.9, 0xf0d9a8), -0.45, 1.15);
      b(cyl(0.06, 0.08, 2.4, 0x6a4a2a, 6), 0.65, 1.85);
      part(cone(0.85, 1.5, 0xfff0d0, 3), 0.95, 2.25).rotation.z = -0.25;
      break;
    }
    case 'rocket': {
      b(cyl(0.55, 0.7, 2.8, 0xe8e0d8, 10), 0, 1.8);
      b(cone(0.56, 1.0, 0xc83a3a, 10), 0, 3.7);
      part(cyl(0.25, 0.25, 0.08, 0x9ad4ff, 12), 0, 2.35, 0.58).rotation.x = Math.PI / 2;
      for (const x of [-0.65, 0.65]) part(box(0.35, 1.0, 0.75, 0xc83a3a), x, 0.75).rotation.z = x * 0.35;
      part(cone(0.38, 1.0, 0xff8a2a, 8, { emissive: 0xff5a2a, emissiveIntensity: 0.8 }), 0, 0.0).rotation.x = Math.PI;
      break;
    }
    case 'shovel': {
      part(cyl(0.055, 0.055, 2.2, 0x8a5a2a, 6), 0, 1.25).rotation.z = -0.25;
      part(box(0.55, 0.12, 0.12, 0x6a4a2a), -0.28, 2.35).rotation.z = -0.25;
      part(box(0.75, 0.85, 0.16, 0xc8ccd6, { emissive: 0x9ad4ff, emissiveIntensity: 0.25 }), 0.3, 0.45).rotation.z = -0.25;
      break;
    }
    case 'bob': {
      for (const z of [-0.45, 0.45]) {
        b(box(2.8, 0.12, 0.12, 0x9aa0aa), 0, 0.18, z);
        part(box(0.12, 0.55, 0.12, 0x9aa0aa), 1.35, 0.42, z).rotation.z = -0.65;
      }
      b(box(1.8, 0.25, 0.9, 0xc83a3a), 0, 0.55);
      b(box(0.85, 0.5, 0.75, 0x3a6ab8), -0.35, 0.9);
      part(cyl(0.045, 0.045, 1.0, 0x6a4a2a, 6), 0.75, 1.0).rotation.z = -0.55;
      break;
    }
    case 'colony': {
      b(cyl(1.5, 1.65, 0.3, 0x8a8a9a, 12), 0, 0.15);
      b(sph(1.25, 0x9ad4ff, 1, 0.55, 1, { transparent: true, opacity: 0.65 }), 0, 0.55);
      b(box(0.65, 0.85, 0.08, 0x4a5262), 0, 0.55, 1.15);
      b(cyl(0.05, 0.07, 1.8, 0xc8ccd6, 6), 0.85, 1.25, -0.35);
      b(sph(0.12, 0xff5a5a, 1, 1, 1, { emissive: 0xff5a5a, emissiveIntensity: 0.8 }), 0.85, 2.2, -0.35);
      for (const x of [-1.65, 1.65]) b(box(0.85, 0.08, 0.65, 0x3a6ab8), x, 0.45);
      break;
    }
    default: break;
  }
  g.scale.setScalar(s);
  // Gli edifici restano allineati alla griglia dell'isola: quarti di giro, non angoli a caso.
  g.rotation.y = SNAP_ROTATION.has(kind) ? Math.floor(rng() * 4) * (Math.PI / 2) : rng() * Math.PI * 2;
  return g;
}
