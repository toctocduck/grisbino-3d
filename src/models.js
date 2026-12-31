import * as THREE from 'three';
import { applyVertexSnap } from './retro.js';
import { SNAP_ROTATION } from './props.js';
import { bossKit } from './boss-attacks.js';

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

/* ---------- dettagli dipinti ---------- */
// Buchi di un flauto, corde e tasti di una chitarra: cose che stanno SULLA
// superficie di un oggetto e non hanno spessore. Non si modellano con mini-mesh
// appoggiati sopra (si vedono come pezzi volanti, e a distanza raddoppiano i
// vertici per niente): si disegnano nella texture dell'oggetto. La texture si
// costruisce una volta sola, in cache, e il materiale resta condiviso.
const painted = new Map();

function canvas2d(width, height) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const canvas = document.createElement('canvas');
  if (!canvas) return null;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext?.('2d') || null;
  return context ? { canvas, context } : null;
}

/**
 * Materiale con i dettagli dipinti sopra il colore di base.
 * `draw(context, width, height)` disegna solo i dettagli: lo sfondo lo mette la
 * funzione, col colore dell'oggetto. Senza canvas (Node, test, browser senza
 * 2d) resta il materiale pieno, così il modello non si rompe mai.
 */
export function paintedMat(key, color, draw, size = 64) {
  const [width, height] = Array.isArray(size) ? size : [size, size];
  const cacheKey = `paint:${key}`;
  if (painted.has(cacheKey)) return painted.get(cacheKey);
  const paint = canvas2d(width, height);
  let material;
  if (paint) {
    const { canvas, context } = paint;
    context.fillStyle = `#${(Number(color) >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
    context.fillRect(0, 0, width, height);
    draw?.(context, width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter ?? THREE.LinearFilter ?? THREE.NearestFilter;
    texture.generateMipmaps = true;
    texture.colorSpace = THREE.SRGBColorSpace;
    material = applyVertexSnap(new THREE.MeshLambertMaterial({ map: texture, flatShading: true }));
    material.userData = { ...(material.userData || {}), paint: { key: cacheKey, color } };
  } else {
    // Ripiego: la tinta piatta, senza buchi né corde. Non entra in cache, così
    // un browser che arriva dopo può ancora costruire la texture vera, e non
    // riusa mat() perché la cache dei materiali è condivisa da tutto il modello.
    material = applyVertexSnap(new THREE.MeshLambertMaterial({ color, flatShading: true }));
    material.userData = { paint: { key: cacheKey, color, pending: true } };
    return material;
  }
  painted.set(cacheKey, material);
  return material;
}

/**
 * Fori del flauto, in fila lungo la canna. Il canvas si chiude in tondo sulla
 * circonferenza: il primo meridiano (`u = 0`, cioè +Z) cade sul bordo, quindi i
 * fori si disegnano due volte, una per lato, e al taglio combaciano.
 */
export function drawFluteHoles(u = 0) {
  return (context, width, height) => {
    const x = u * width;
    const sides = u === 0 ? [0, width] : [x];
    const holes = [[0.16, 0.062], [0.34, 0.05], [0.5, 0.05], [0.66, 0.05], [0.82, 0.062]];
    context.fillStyle = '#4a3a2a';
    for (const [v, r] of holes) {
      const radius = r * width;
      for (const side of sides) {
        context.beginPath?.();
        context.ellipse?.(side, v * height, radius, radius * 1.2, 0, 0, Math.PI * 2);
        context.fill?.();
      }
    }
    // Bocca: una tacca squadrata sul lato del beccuccio.
    for (const side of sides) {
      context.fillRect?.(side - width * 0.045, height * 0.055, width * 0.09, height * 0.03);
    }
  };
}

/**
 * Tastiera della chitarra: corde chiare in verticale e tasti in orizzontale.
 * Il canvas è alto e stretto come la tavola (64×512), altrimenti le corde
 * verrebbero larghe quanto i tasti.
 */
export function drawGuitarBoard(context, width, height) {
  const strings = 6;
  const stringWidth = Math.max(1, Math.round(width * 0.05));
  context.fillStyle = '#e8e8e8';
  for (let i = 0; i < strings; i++) {
    const x = Math.round(width * (0.34 + (i / (strings - 1)) * 0.32) - stringWidth / 2);
    context.fillRect(x, 0, stringWidth, height);
  }
  context.fillStyle = '#d8cfb8';
  const fretHeight = Math.max(1, Math.round(height * 0.006));
  for (let i = 0; i < 6; i++) {
    const y = Math.round(height * (0.1 + i * 0.16));
    context.fillRect(Math.round(width * 0.08), y, Math.round(width * 0.84), fretHeight);
  }
}

/**
 * Chitarra acustica di Povia: buca e corde dipinte sulla cassa. Prima erano
 * una sfera scura e una barretta chiara appoggiate davanti, che di profilo
 * sembravano due pezzi volanti.
 */
export function drawPoviaGuitar(context, width, height) {
  context.fillStyle = '#3a2410';
  context.beginPath?.();
  context.ellipse?.(width * 0.5, height * 0.62, width * 0.11, width * 0.11, 0, 0, Math.PI * 2);
  context.fill?.();
  context.fillStyle = '#2a1a0a';
  context.fillRect?.(width * 0.34, height * 0.82, width * 0.32, height * 0.035);
  context.fillStyle = '#e8e0d0';
  const stringWidth = Math.max(1, Math.round(width * 0.018));
  for (let i = 0; i < 4; i++) {
    const x = Math.round(width * (0.4 + i * 0.066) - stringWidth / 2);
    context.fillRect?.(x, Math.round(height * 0.06), stringWidth, Math.round(height * 0.9));
  }
}

/**
 * Tastiera vista dall'alto: tasti bianchi larghi e neri corti fra loro. La
 * cassa è una scatola sola, quindi il disegno gira su tutte le facce: sugli
 * spigoli sottili non si nota, sul piano sì.
 */
export function drawKeyboardKeys(context, width, height) {
  context.fillStyle = '#f4f0e8';
  const keyWidth = width / 6;
  for (let i = 0; i < 6; i++) {
    context.fillRect?.(Math.round(i * keyWidth) + 1, 0, Math.max(1, Math.round(keyWidth) - 2), height);
  }
  context.fillStyle = '#1a1a1e';
  const blackWidth = Math.max(1, Math.round(width * 0.05));
  for (let i = 0; i < 5; i++) {
    const x = Math.round((i + 1) * keyWidth - blackWidth / 2);
    context.fillRect?.(x, 0, blackWidth, Math.round(height * 0.6));
  }
}

/** Fessure dell'armonica: quattro feritoie scure in fila sulla piastra. */
export function drawHarmonicaSlots(context, width, height) {
  context.fillStyle = '#3a3a3a';
  const slotWidth = Math.max(1, Math.round(width * 0.11));
  const slotHeight = Math.max(1, Math.round(height * 0.55));
  for (let i = 0; i < 4; i++) {
    const x = Math.round(width * (0.14 + i * 0.24));
    context.fillRect?.(x, Math.round((height - slotHeight) / 2), slotWidth, slotHeight);
  }
}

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
/* ---------- stivali ---------- */
// Uno stivale fatto di cinque pezzi invece di due: gambale, risvolto, tomaia,
// suola e fibbia. A due metri di distanza, cioè alla camera del gioco, i due
// pezzi di prima si leggevano come un blocco marrone; con la suola scura e il
// risvolto chiaro la sagoma dice "stivale" anche in controluce. Il pezzo è
// condiviso da Grisbino e dallo stivale raccoglibile, che così sono lo stesso
// oggetto visto da vicino e da lontano.

export const BOOT_PIECES = 5;
export const BOOT_SOLE = 0x3a2412;
export const BOOT_METAL = 0xffd23a;

/**
 * Gruppo di uno stivale, con l'origine sul collo del piede e la punta verso +Z.
 * `scale` serve allo stivale raccoglibile, che è più grande di quello indossato.
 */
export function buildBoot({ leather = 0x7a4a22, sole = BOOT_SOLE, metal = BOOT_METAL, scale = 1 } = {}) {
  const boot = new THREE.Group();
  boot.add(at(cyl(0.135, 0.105, 0.26, leather), 0, -0.2, 0));      // gambale
  boot.add(at(cyl(0.152, 0.152, 0.05, leather), 0, -0.085, 0));     // risvolto
  boot.add(at(box(0.2, 0.095, 0.3, leather), 0, -0.33, 0.05));      // tomaia
  boot.add(at(box(0.215, 0.04, 0.33, sole), 0, -0.39, 0.05));       // suola
  boot.add(at(box(0.07, 0.055, 0.04, metal), 0, -0.165, 0.15));     // fibbia
  if (scale !== 1) boot.scale.setScalar(scale);
  return boot;
}

export function buildCat({ fur = 0x8d939c, boots = 0x7a4a22, gloves = null, hat = 0x6b2d8a, bass = true, belly = null, bootCount = 4, paws = null } = {}) {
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
  const feet = [];
  // Il numero di stivali è un dato di gioco, non solo un colore: Grisbino
  // comincia scalzo e ne recupera uno per lezione. Il quarto piede scalzo
  // mostra la zampa nuda, così il conteggio si legge anche da lontano.
  const wanted = Math.max(0, Math.min(4, Math.floor(Number(bootCount)) || 0));
  const pawColor = paws === null ? fur : paws;
  for (const [i, [x, z]] of [[-0.2, 0.3], [0.2, 0.3], [-0.2, -0.22], [0.2, -0.22]].entries()) {
    const leg = new THREE.Group(); leg.position.set(x, 0.38, z);
    leg.add(at(cyl(0.09, 0.09, 0.2, gloves && z > 0 ? gloves : fur), 0, -0.02, 0));
    const shod = i < wanted;
    const bootGroup = buildBoot({ leather: boots });
    bootGroup.visible = shod;
    leg.add(bootGroup);
    const pawGroup = new THREE.Group();
    pawGroup.add(at(sph(0.115, pawColor, 1, 0.75, 1.15), 0, -0.26, 0.04));
    for (const toe of [-1, 0, 1]) pawGroup.add(at(sph(0.033, pawColor), toe * 0.055, -0.3, 0.16));
    pawGroup.visible = !shod;
    leg.add(pawGroup);
    body.add(leg); legs.push(leg);
    feet.push({ bootGroup, pawGroup, leg });
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.62, -0.42); body.add(tail);
  tail.add(at(sph(0.1, fur), 0, 0.05, -0.08));
  tail.add(at(sph(0.09, fur), 0, 0.2, -0.16));
  tail.add(at(sph(0.08, fur), 0, 0.34, -0.2));
  let bassProp = null;
  if (bass) {
    const b = new THREE.Group(); b.position.set(0, 0.72, -0.12); b.rotation.set(0.5, 0, -0.5); body.add(b);
    b.add(box(0.42, 0.3, 0.07, 0xd9781e));
    b.add(at(box(0.07, 0.62, 0.05, 0x4a2a12), 0, 0.42, 0));
    b.add(at(box(0.12, 0.1, 0.05, 0x4a2a12), 0, 0.76, 0));
    bassProp = b;
  }
  g.userData = { body, legs, tail, head, belly: bellyPatch, feet, bass: bassProp, bootCount: wanted };
  return g;
}

/**
 * Cambia al volo quanti stivali indossa un gatto già costruito.
 * @returns {number} stivali effettivamente indossati
 */
export function setCatBoots(cat, count) {
  const feet = Array.isArray(cat?.userData?.feet) ? cat.userData.feet : null;
  if (!feet) return 0;
  const wanted = Math.max(0, Math.min(feet.length, Math.floor(Number(count)) || 0));
  feet.forEach((foot, index) => {
    const shod = index < wanted;
    if (foot.bootGroup) foot.bootGroup.visible = shod;
    if (foot.pawGroup) foot.pawGroup.visible = !shod;
  });
  cat.userData.bootCount = wanted;
  return wanted;
}

/** Mostra o nasconde il basso: prima della consegna Grisbino non ce l'ha. */
export function setCatBass(cat, on) {
  const prop = cat?.userData?.bass;
  // Senza il modello del basso non c'è niente da accendere: il chiamante
  // riceve false e sa che la consegna non è ancora avvenuta.
  if (!prop) return false;
  prop.visible = on === true;
  return prop.visible;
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

/**
 * Ingrandimento dei boss in campo. Era scritto 2.1 in due punti di entities.js:
 * qui è una costante sola, perché il modello del boss è lo stesso oggetto in
 * campo e nella scheda della raccolta.
 */
export const BOSS_MODEL_SCALE = 2.1;

/** Il nome del boss che non è una creatura ma una santa in persona. */
export const BONARDA_BOSS = 'Santa Bonarda in Persona';
/** Il nome del boss che non è una creatura ma un padrone di casa marziano. */
export const MAGNATE_BOSS = 'Il Magnate di Marte';
/** Il nome del boss che nel libro è la scimmia del torneo, non un coccodrillo. */
export const NOCI_BOSS = 'Bandito delle Noci';

/**
 * Le figure: nomi, non tipi. Il tipo `magnate` è di due boss diversi, il Magnate
 * e l'AntiRazzoPupazzo, e il secondo deve restare la creatura con i tentacoli.
 * Il Bandito delle Noci è entrato qui nella 0.98.0 al posto della Cintura Vuota:
 * una cintura da campione non si modella leggibilmente, una scimmia coi guantoni
 * sì, e nel libro (capitolo LXIX) l'avversario del torneo è proprio lui.
 */
const FIGURE_NAMES = Object.freeze({
  [BONARDA_BOSS]: 'bonarda',
  [MAGNATE_BOSS]: 'magnate',
  [NOCI_BOSS]: 'bandito',
  // Zona 1, Borgotrebbia: cinque persone con un corpo loro, non la creatura
  // della truppa con un cappello in più.
  'Sergio, la Guardia Semplice': 'sergio',
  'Il Buttafuori in Ferie': 'buttafuori',
  'Norberto del Terzo Piano': 'norberto',
  'Il preside': 'preside',
  'Il Capobanda dei Bravi': 'capobanda',
});

/**
 * Un boss con la figura al posto della creatura: il corpo sta in un gruppo
 * interno, così l'oscillazione del boss (`Boss.animate`, `userData.inner`) muove
 * la figura e non l'inquadratura, e la scala del boss resta una sola.
 */
function bossFigure(body) {
  const g = new THREE.Group();
  g.add(body);
  g.scale.setScalar(BOSS_MODEL_SCALE);
  g.userData = { inner: body, hover: false };
  return g;
}

/**
 * Il Magnate di Marte: un padrone di casa in doppiopetto, con la faccia del
 * proprietario del pianeta e un fez rosso in testa. Non è un ritratto: è una
 * caricatura da boss, quindi testa larga, fronte alta, capelli corti scuri,
 * giacca nera, camicia bianca e cravatta, più una spilla a forma di razzo sul
 * bavero, che ricorda da dove viene. Il fez è un tronco di cono rosso con la
 * nappa nera sul fianco, e sta sopra tutto il resto perché è la cosa che si
 * deve vedere da lontano.
 */
function buildMagnateFigure() {
  const g = new THREE.Group();
  const b = (m, x, y, z) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  const skin = 0xf0d2b4, hair = 0x2a1f18, suit = 0x14141a, shirt = 0xf4f4f0;
  const headY = humanoid(b, g, { skin, top: suit, bottom: 0x22262e, shoes: 0x0d0d10, headY: 1.24 });
  // Camicia e cravatta: due lembi bianchi sul petto e una striscia scura in mezzo.
  b(box(0.16, 0.4, 0.04, shirt), 0, 0.78, 0.225);
  b(box(0.05, 0.34, 0.03, 0x101014), 0, 0.74, 0.245);
  for (const s of [-1, 1]) b(box(0.1, 0.12, 0.045, shirt), s * 0.1, 0.95, 0.225).rotation.z = s * -0.35;
  // Fronte alta: la calotta dei capelli si alza, si tira indietro e resta bassa,
  // così la testa legge come quella del padrone di Marte e non come un casco.
  b(sph(0.245, hair, 1.04, 0.66, 1), 0, headY + 0.17, -0.05);
  // Faccia: occhi rotondi e una piega della bocca appena storta.
  b(box(0.17, 0.02, 0.02, 0x8a4a3a), 0, headY - 0.11, 0.22);
  // Fez rosso: tronco di cono, fascia nera, nappa sul fianco destro.
  b(cyl(0.13, 0.185, 0.2, 0xc0392b, 10), 0, headY + 0.31, -0.01);
  b(cyl(0.188, 0.188, 0.035, 0x1a1a1a, 10), 0, headY + 0.22, -0.01);
  b(cyl(0.012, 0.012, 0.13, 0x101010), 0.16, headY + 0.3, 0).rotation.z = -0.7;
  b(sph(0.032, 0x101010), 0.21, headY + 0.24, 0.01);
  // Spilla a razzo sul bavero: corpo chiaro e punta arancione.
  b(box(0.035, 0.09, 0.02, 0xdadde4), -0.13, 0.86, 0.235);
  b(cone(0.03, 0.06, 0xff7a2a, 6), -0.13, 0.93, 0.235);
  return g;
}

/**
 * Santa Bonarda in persona: la statua che si è messa in cammino. La sagoma è
 * quella della statuetta (`statua` in relic-models.js): veste a cono chiara,
 * testa tonda, aureola d'oro sopra la testa. La differenza è che qui è viva e
 * la si riconosce: pelle al posto della pietra, occhi, un braccio alzato a
 * benedire, il manto color del boss sulle spalle e il megafono del repertorio
 * in mano. Resta rigida e simmetrica apposta: è una statua che cammina, e deve
 * fare un po' impressione.
 */
function buildBonardaFigure(color = 0x6a4a5a) {
  const g = new THREE.Group();
  const b = (m, x, y, z) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  const ivory = 0xe8e2d0, gold = 0xd9b23a, skin = 0xf0d6bc, mantle = Number(color) || 0x6a4a5a;
  // Veste a cono, orlo d'oro: la stessa forma del cimelio.
  b(cone(0.5, 1.0, ivory, 12), 0, 0.5, 0);
  b(cyl(0.5, 0.52, 0.06, gold, 12), 0, 0.03, 0);
  // Manto sulle spalle, color del boss: la pietra qui è stoffa.
  b(cone(0.44, 0.52, mantle, 12), 0, 1.1, 0);
  b(cyl(0.44, 0.44, 0.04, gold, 12), 0, 0.86, 0);
  // Braccio sinistro lungo il fianco, destro alzato a benedire.
  b(cyl(0.075, 0.09, 0.46, ivory, 7), -0.3, 1.0, 0).rotation.z = 0.35;
  b(sph(0.07, skin), -0.38, 0.75, 0);
  b(cyl(0.075, 0.09, 0.46, ivory, 7), 0.34, 1.2, 0).rotation.z = -1.05;
  b(sph(0.07, skin), 0.56, 1.33, 0);
  // Collo, testa, velo e aureola.
  b(cyl(0.07, 0.085, 0.12, skin, 7), 0, 1.32, 0);
  b(sph(0.21, skin), 0, 1.48, 0.01);
  b(cyl(0.23, 0.25, 0.07, ivory, 10), 0, 1.44, -0.03);
  b(box(0.34, 0.36, 0.09, ivory), 0, 1.28, -0.19);
  addEyes(g, 1.5, 0.2, 0.075, 0.045, 0x2a2028);
  b(box(0.1, 0.016, 0.02, 0x9a5a5a), 0, 1.39, 0.2);
  const halo = b(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.028, 4, 16), mat(gold)), 0, 1.76, -0.02);
  halo.rotation.x = Math.PI / 2;
  // Medaglione sul petto: l'unico ornamento che si permette.
  b(cyl(0.055, 0.055, 0.02, gold, 10), 0, 1.16, 0.2).rotation.x = Math.PI / 2;
  return g;
}

/**
 * Il Bandito delle Noci: la scimmia del capitolo LXIX, l'avversario che nel libro
 * contende a Brisé il titolo delle Quattro Ganasce. Non è una creatura sferica
 * con un cappello: è un gorilla da fiera, quindi spalle larghe, braccia lunghe
 * fino a terra, pugni grandi, muso chiaro, orecchie tonde e una cintura da
 * campione con la placca d'oro. Le noci stanno dove si vedono: due in pugno e
 * una collana al collo, perché il nome è «delle Noci» e deve dirlo il modello,
 * non il cartello. Il pelo è scuro e il muso chiaro: a due metri la sagoma legge
 * come una scimmia anche controluce.
 */
function buildBanditoFigure() {
  const g = new THREE.Group();
  const b = (m, x, y, z) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  const fur = 0x4a3222, furLight = 0x7a5638, muzzle = 0xd8b48a, nut = 0x8a5a2a, gold = 0xd9b23a;
  // Gambe corte e piedi larghi: la scimmia sta piantata, non in punta di piedi.
  for (const s of [-1, 1]) {
    b(cyl(0.15, 0.13, 0.44, fur, 8), s * 0.2, 0.24, 0);
    b(box(0.22, 0.11, 0.3, furLight), s * 0.2, 0.06, 0.05);
  }
  // Torso a botte, petto chiaro e spalle alte.
  b(sph(0.42, fur, 1, 1.15, 0.85), 0, 0.8, 0);
  b(sph(0.3, furLight, 1, 1, 0.5), 0, 0.82, 0.22);
  for (const s of [-1, 1]) b(sph(0.19, fur), s * 0.4, 1.0, 0);
  // Braccia lunghe con avambraccio e pugno; il pugno destro regge una noce.
  for (const s of [-1, 1]) {
    const upper = b(cyl(0.12, 0.11, 0.52, fur, 8), s * 0.46, 0.78, 0.02);
    upper.rotation.z = s * 0.22;
    const fore = b(cyl(0.11, 0.1, 0.46, fur, 8), s * 0.54, 0.4, 0.1);
    fore.rotation.z = s * 0.08;
    b(sph(0.17, furLight, 1, 1, 1), s * 0.56, 0.15, 0.16);
    b(sph(0.09, nut), s * 0.56, 0.25, 0.28);
  }
  // Cintura da campione: fascia scura, placca dorata e due borchie.
  b(cyl(0.36, 0.36, 0.12, 0x2a1a12, 12), 0, 0.5, 0);
  b(box(0.24, 0.18, 0.06, gold), 0, 0.5, 0.32);
  for (const s of [-1, 1]) b(sph(0.04, gold), s * 0.26, 0.5, 0.2);
  // Testa: cranio tondo, muso chiaro, sopracciglia aggrottate, orecchie.
  b(sph(0.29, fur, 1.02, 0.95, 1), 0, 1.32, 0.02);
  b(sph(0.2, muzzle, 1.25, 0.85, 1), 0, 1.22, 0.2);
  addEyes(g, 1.38, 0.24, 0.1, 0.05, 0x1a1208);
  for (const s of [-1, 1]) b(box(0.16, 0.04, 0.04, 0x2a1a12), s * 0.11, 1.46, 0.2).rotation.z = s * 0.22;
  b(box(0.16, 0.03, 0.04, 0x5a3a2a), 0, 1.15, 0.34);
  for (const s of [-1, 1]) b(sph(0.09, furLight, 1, 1, 0.6), s * 0.3, 1.34, -0.02);
  // Collana di noci: cinque gusci appesi sotto il mento.
  for (let i = 0; i < 5; i++) {
    const t = (i - 2) / 2;
    b(sph(0.055, nut), t * 0.24, 1.06 - Math.abs(t) * 0.05, 0.26 - Math.abs(t) * 0.06);
  }
  return g;
}

/**
 * I cinque boss della zona 1, uno per nome. Sono persone, non creature con un
 * cappello: la testa sta sopra il tronco, la faccia è disegnata su quella testa,
 * e quello che portano addosso è cucito sulla sagoma (divisa, canotta, camicia,
 * toga, gilet). Nessun pezzo passa davanti agli occhi: cappelli e visiere stanno
 * sopra la fronte, barbe e baveri sotto la bocca, gli occhiali sono lenti
 * appoggiate alla faccia. Le proporzioni cambiano da uno all'altro, perché a due
 * metri di distanza la sagoma è tutto: Sergio è basso e panciuto, il Buttafuori
 * è largo di spalle, Norberto è un filo, il preside è alto dentro la toga, il
 * Capobanda è un armadio con la barba.
 *
 * `face` segna i tratti della faccia (sopracciglia, bocca, occhiali): il test
 * `test-boss-figures.mjs` pretende che nella fascia degli occhi non ci sia altro
 * oltre agli occhi e a quello che è marcato così.
 */
const face = (mesh) => { if (mesh?.userData) mesh.userData.face = true; return mesh; };

/** Sergio: basso, panciuto, berretto con visiera e tavoletta in mano. */
function buildSergioFigure() {
  const g = new THREE.Group();
  const b = (m, x, y, z) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  const uniform = 0x3e6ab8, dark = 0x24304a, skin = 0xf0c9a0, gold = 0xd9b23a;
  const headY = humanoid(b, g, { skin, top: uniform, bottom: dark, shoes: 0x15151b, headY: 1.2, torsoH: 0.78 });
  // Pancia e cintura: la sagoma dice guardia di paese, non soldato.
  b(sph(0.26, uniform, 1, 0.82, 0.92), 0, 0.52, 0.02);
  b(cyl(0.265, 0.265, 0.07, dark, 10), 0, 0.3, 0);
  b(box(0.09, 0.07, 0.03, gold), 0, 0.3, 0.27);
  // Berretto: calotta sopra la fronte, visiera sopra le sopracciglia.
  b(cyl(0.235, 0.255, 0.1, 0x2a4a8a, 10), 0, headY + 0.21, 0);
  b(box(0.38, 0.03, 0.14, 0x11161f), 0, headY + 0.16, 0.19);
  b(sph(0.032, gold), 0, headY + 0.22, 0.235);
  // Sopracciglia dritte, bocca corta: l'espressione semplice del nome.
  for (const s of [-1, 1]) face(b(box(0.07, 0.018, 0.02, 0x3a2a1a), s * 0.085, headY + 0.08, 0.25));
  face(b(box(0.1, 0.016, 0.02, 0x7a3a3a), 0, headY - 0.12, 0.24));
  // Tavoletta in mano sinistra, con foglio e pinza.
  const board = b(box(0.26, 0.32, 0.025, 0x8a5a2a), -0.34, 0.62, 0.16);
  board.rotation.z = 0.12; board.rotation.x = -0.1;
  const sheet = b(box(0.21, 0.24, 0.015, 0xf4f0e8), -0.34, 0.63, 0.175);
  sheet.rotation.z = 0.12;
  b(box(0.08, 0.03, 0.02, 0x9aa0a8), -0.34, 0.76, 0.185);
  // Fischietto al collo: cordino sul petto e fischietto appeso, davanti alla divisa.
  b(box(0.012, 0.18, 0.012, 0xdddddd), 0, 0.86, 0.256);
  b(box(0.08, 0.06, 0.05, 0x9aa0a8), 0, 0.76, 0.272);
  return g;
}

/** Il Buttafuori in Ferie: largo, abbronzato, canotta, cappello di paglia e bottiglia. */
function buildButtafuoriFigure() {
  const g = new THREE.Group();
  const b = (m, x, y, z) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  const skin = 0xd8a878, vest = 0xf4f4f0, shorts = 0xc0392b, straw = 0xe8d8a8;
  const headY = humanoid(b, g, { skin, top: skin, bottom: skin, shoes: 0x2a2a2a, headY: 1.28, torsoH: 0.8 });
  // Canotta bianca sopra il busto nudo, spalle larghe e braccia grosse.
  b(cyl(0.285, 0.265, 0.56, vest, 12), 0, 0.66, 0);
  for (const s of [-1, 1]) b(box(0.07, 0.16, 0.05, vest), s * 0.13, 0.94, 0.19);
  for (const s of [-1, 1]) b(sph(0.15, skin, 1, 0.85, 1), s * 0.3, 0.95, 0);
  // Costume: pantaloncini rossi e ciabatte.
  b(cyl(0.27, 0.25, 0.3, shorts, 12), 0, 0.3, 0);
  for (const s of [-1, 1]) b(box(0.17, 0.04, 0.34, 0x2a6a8a), s * 0.13, 0.035, 0.06);
  // Cappello di paglia a tesa larga: la tesa sta sopra la fronte, gli occhi restano scoperti.
  b(cyl(0.44, 0.44, 0.03, straw, 14), 0, headY + 0.2, 0);
  b(cyl(0.2, 0.22, 0.14, straw, 12), 0, headY + 0.28, 0);
  b(cyl(0.222, 0.222, 0.035, shorts, 12), 0, headY + 0.22, 0);
  // Bottiglia nella mano sinistra, sorriso largo.
  b(cyl(0.045, 0.05, 0.18, 0x2a7a3a, 8), -0.34, 0.56, 0.1);
  b(cyl(0.018, 0.018, 0.06, 0x2a7a3a, 6), -0.34, 0.68, 0.1);
  face(b(box(0.14, 0.02, 0.02, 0x7a3a3a), 0, headY - 0.11, 0.235));
  return g;
}

/** Norberto: un filo, spalle strette, cravatta, occhiali e pratiche sotto il braccio. */
function buildNorbertoFigure() {
  const g = new THREE.Group();
  const b = (m, x, y, z) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  const skin = 0xf0c9a0, shirt = 0xd8d4c8, trouser = 0x33384a, hair = 0x5a4a3a, ink = 0x2a2a30;
  for (const s of [-1, 1]) {
    b(cyl(0.07, 0.065, 0.52, trouser, 7), s * 0.105, 0.28, 0);
    b(box(0.15, 0.07, 0.25, 0x1a1a22), s * 0.11, 0.035, 0.05);
  }
  // Busto sottile e un po' curvo in avanti: chi sta al terzo piano da vent'anni.
  const torso = b(cyl(0.185, 0.165, 0.72, shirt, 9), 0, 0.56, 0);
  torso.rotation.x = 0.06;
  for (const s of [-1, 1]) {
    const arm = b(cyl(0.06, 0.055, 0.46, shirt, 7), s * 0.235, 0.72, 0.02);
    arm.rotation.z = s * 0.08;
    b(sph(0.06, skin), s * 0.26, 0.5, 0.04);
  }
  // Colletto bianco, cravatta scura, nodo.
  for (const s of [-1, 1]) face(b(box(0.09, 0.11, 0.03, 0xf4f4f0), s * 0.06, 0.9, 0.185)).rotation.z = s * 0.35;
  b(box(0.05, 0.26, 0.03, 0x3a5a8a), 0, 0.73, 0.195);
  b(box(0.06, 0.05, 0.035, 0x2a4a6a), 0, 0.89, 0.2);
  b(cyl(0.06, 0.07, 0.1, skin, 7), 0, 0.96, 0);
  // Testa, capelli diradati, occhiali tondi appoggiati alla faccia.
  const headY = 1.16;
  b(sph(0.21, skin), 0, headY, 0.01);
  addEyes(g, headY + 0.01, 0.21, 0.075, 0.045, 0x111111);
  b(sph(0.215, hair, 1.02, 0.42, 1), 0, headY + 0.14, -0.04);
  for (const s of [-1, 1]) {
    const lens = b(new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.011, 4, 14), mat(ink)), s * 0.08, headY + 0.01, 0.235);
    lens.rotation.y = s * 0.12;
    face(lens);
    face(b(box(0.012, 0.012, 0.1, ink), s * 0.145, headY + 0.01, 0.18));
  }
  face(b(box(0.05, 0.012, 0.012, ink), 0, headY + 0.01, 0.24));
  face(b(box(0.08, 0.014, 0.02, 0x8a4a4a), 0, headY - 0.11, 0.21));
  // Pratiche sotto il braccio sinistro: tre cartelle e una penna.
  for (let i = 0; i < 3; i++) {
    const folder = b(box(0.26, 0.035, 0.2, i === 1 ? 0xc8b89a : 0xe8e2d0), -0.31, 0.66 + i * 0.04, 0.02);
    folder.rotation.z = 0.05;
  }
  b(box(0.012, 0.012, 0.12, 0x2a4a6a), -0.24, 0.76, 0.06).rotation.x = 0.3;
  return g;
}

/** Il preside: toga lunga, colletto, tocco con la nappa, occhiali tondi e registro. */
function buildPresideFigure(color = 0x6a4a8a) {
  const g = new THREE.Group();
  const b = (m, x, y, z) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  const skin = 0xf0d2b4, gown = 0x2a2a36, trim = Number(color) || 0x6a4a8a, grey = 0x9a9a96, ink = 0x1a1a20;
  // Toga a cono dal collo ai piedi, orlo color del boss.
  b(cyl(0.26, 0.44, 1.12, gown, 12), 0, 0.56, 0);
  b(cyl(0.44, 0.44, 0.05, trim, 12), 0, 0.03, 0);
  for (const s of [-1, 1]) {
    b(sph(0.17, gown, 1, 0.8, 1), s * 0.24, 1.06, 0);
    const arm = b(cyl(0.075, 0.07, 0.42, gown, 8), s * 0.32, 0.86, 0.02);
    arm.rotation.z = s * 0.22;
    b(sph(0.062, skin), s * 0.42, 0.66, 0.04);
  }
  // Colletto bianco a V.
  for (const s of [-1, 1]) face(b(box(0.12, 0.16, 0.03, 0xf4f4f0), s * 0.07, 1.07, 0.24)).rotation.z = s * 0.5;
  b(cyl(0.06, 0.07, 0.1, skin, 7), 0, 1.18, 0);
  const headY = 1.36;
  b(sph(0.22, skin), 0, headY, 0.01);
  addEyes(g, headY + 0.01, 0.22, 0.082, 0.045, 0x2a2028);
  // Calvo in cima, capelli solo ai lati.
  for (const s of [-1, 1]) b(sph(0.09, grey, 0.7, 1.05, 1), s * 0.19, headY + 0.02, -0.03);
  // Occhiali tondi scuri, appoggiati alla faccia.
  for (const s of [-1, 1]) {
    const lens = b(cyl(0.072, 0.072, 0.014, ink, 12), s * 0.085, headY + 0.01, 0.225);
    lens.rotation.x = Math.PI / 2;
    face(lens);
    face(b(box(0.012, 0.012, 0.1, ink), s * 0.15, headY + 0.01, 0.17));
  }
  face(b(box(0.05, 0.012, 0.012, ink), 0, headY + 0.01, 0.23));
  face(b(box(0.11, 0.014, 0.02, 0x8a4a3a), 0, headY - 0.12, 0.21));
  // Tocco: tavoletta quadrata sopra la testa, con la nappa sul fianco.
  b(box(0.5, 0.035, 0.5, 0x1f1f28), 0, headY + 0.26, 0).rotation.y = 0.2;
  b(box(0.26, 0.13, 0.26, 0x1f1f28), 0, headY + 0.19, 0);
  const tassel = b(cyl(0.009, 0.009, 0.17, trim, 5), 0.22, headY + 0.2, 0.12);
  tassel.rotation.z = 0.25;
  b(sph(0.03, trim), 0.26, headY + 0.12, 0.12);
  // Registro sotto il braccio sinistro.
  b(box(0.2, 0.05, 0.26, 0x8a3a3a), -0.34, 0.78, 0.02).rotation.z = 0.08;
  b(box(0.17, 0.02, 0.23, 0xe8e2d0), -0.34, 0.81, 0.02).rotation.z = 0.08;
  return g;
}

/** Il Capobanda dei Bravi: largo, gilet di cuoio, barba folta, stivali e cintura. */
function buildCapobandaFigure() {
  const g = new THREE.Group();
  const b = (m, x, y, z) => { const mesh = at(m, x, y, z); g.add(mesh); return mesh; };
  const skin = 0xe8b98a, shirt = 0x9a3a3a, leather = 0x4a3222, dark = 0x2a2018, gold = 0xd9b23a;
  for (const s of [-1, 1]) {
    b(box(0.19, 0.14, 0.3, dark), s * 0.13, 0.07, 0.04);
    b(cyl(0.1, 0.09, 0.45, 0x3a3a3a, 7), s * 0.13, 0.32, 0);
  }
  // Busto a botte, camicia rossa e gilet di cuoio aperto davanti.
  b(cyl(0.3, 0.28, 0.62, shirt, 12), 0, 0.72, 0);
  b(sph(0.28, shirt, 1, 0.85, 0.9), 0, 0.7, 0.02);
  for (const s of [-1, 1]) b(box(0.16, 0.54, 0.04, leather), s * 0.17, 0.74, 0.3);
  b(box(0.46, 0.54, 0.04, leather), 0, 0.74, -0.3);
  for (const s of [-1, 1]) b(sph(0.13, leather, 1, 0.85, 1), s * 0.32, 1.0, 0);
  for (const s of [-1, 1]) {
    const arm = b(cyl(0.085, 0.08, 0.5, shirt, 8), s * 0.36, 0.8, 0.02);
    arm.rotation.z = s * 0.18;
    b(sph(0.075, skin), s * 0.4, 0.56, 0.05);
  }
  // Cintura con placca e fodero.
  b(cyl(0.31, 0.31, 0.1, dark, 12), 0, 0.44, 0);
  b(box(0.12, 0.1, 0.03, gold), 0, 0.45, 0.32);
  b(box(0.05, 0.24, 0.04, 0x1a120c), 0.28, 0.32, 0.16).rotation.z = 0.1;
  b(cyl(0.055, 0.065, 0.09, skin, 7), 0, 1.04, 0);
  // Testa, capelli, sopracciglia, occhi e barba sotto la bocca.
  const headY = 1.26;
  b(sph(0.24, skin), 0, headY, 0.01);
  addEyes(g, headY + 0.01, 0.24, 0.09, 0.055, 0x1a120c);
  b(sph(0.245, dark, 1.02, 0.6, 1), 0, headY + 0.13, -0.03);
  for (const s of [-1, 1]) face(b(box(0.1, 0.025, 0.025, dark), s * 0.09, headY + 0.075, 0.245)).rotation.z = s * 0.16;
  // Barba: un cuscino sul mento, sotto la bocca, mai davanti agli occhi.
  b(sph(0.2, dark, 1.05, 0.65, 0.7), 0, 1.06, 0.09);
  for (const s of [-1, 1]) face(b(box(0.1, 0.03, 0.03, dark), s * 0.055, headY - 0.09, 0.235)).rotation.z = s * 0.25;
  return g;
}

/** Dove finisce l'arma in mano alle figure, in unità del modello (scala 2.1). */
const FIGURE_GRIPS = Object.freeze({
  magnate: Object.freeze([0.36, 0.5, 0.28]),
  bonarda: Object.freeze([0.55, 1.4, 0.28]),
  bandito: Object.freeze([0.56, 0.2, 0.3]),
  // La mano destra delle figure della zona 1, dove arriva l'arma del repertorio.
  sergio: Object.freeze([0.33, 0.5, 0.06]),
  buttafuori: Object.freeze([0.33, 0.5, 0.06]),
  norberto: Object.freeze([0.26, 0.5, 0.05]),
  preside: Object.freeze([0.42, 0.66, 0.05]),
  capobanda: Object.freeze([0.4, 0.56, 0.06]),
});

/** I costruttori delle figure, per chiave: il nome sceglie, non il tipo. */
const FIGURE_BUILDERS = Object.freeze({
  magnate: () => buildMagnateFigure(),
  bonarda: (color) => buildBonardaFigure(color),
  bandito: () => buildBanditoFigure(),
  sergio: () => buildSergioFigure(),
  buttafuori: () => buildButtafuoriFigure(),
  norberto: () => buildNorbertoFigure(),
  preside: (color) => buildPresideFigure(color),
  capobanda: () => buildCapobandaFigure(),
});

/**
 * Il modello di un boss: la creatura del suo tipo ingrandita, il gatto con i
 * guanti, la persona di Marie Antoine, e le figure con un corpo vero: il Magnate
 * di Marte, Santa Bonarda in persona e il Bandito delle Noci. In mano l'arma del
 * repertorio.
 * Lo usano `Boss` in entities.js, il visore della raccolta amici in
 * panel-viewer.js, la vetrina del caricamento, i ritratti della squadra e il
 * palco del duello, così ogni modalità mostra lo stesso boss che si combatte.
 */
export function buildBossModel(def = {}) {
  const kind = def.kind || 'guard';
  const color = Number.isFinite(Number(def.color)) ? Number(def.color) : 0x8a3a3a;
  // Due nomi hanno una figura loro, non una creatura: la scheda del boss e il
  // campo devono mostrare la stessa persona, quindi la scelta sta qui, sul nome.
  const figure = FIGURE_NAMES[def.name] || null;
  let g;
  if (kind === 'cat') {
    // Brisé combatte con i suoi guanti bianchi, non con i colori del nemico.
    g = buildCat({ fur: 0x3a3a46, boots: 0x222222, gloves: 0xffffff, hat: 0x222222, bass: false });
    g.scale.setScalar(BOSS_MODEL_SCALE);
    g.userData.inner = g.userData.body;
    g.userData.hover = false;
  } else if (kind === 'mago') {
    // Marie Antoine è il boss amichevole della lezione 5: qui si monta la stessa
    // persona della raccolta amici, non una creatura con la sua faccia. Il vento
    // del resto lo fa la scala del boss in `Boss.place`.
    g = buildFriend('Marie Antoine', color);
    g.scale.setScalar(BOSS_MODEL_SCALE);
    g.userData.inner = g;
    g.userData.hover = false;
  } else if (figure && FIGURE_BUILDERS[figure]) {
    // Le figure: corpi costruiti a mano, uno per nome, non accessori appoggiati
    // su una creatura. La sagoma, la testa e gli attrezzi sono il personaggio.
    g = bossFigure(FIGURE_BUILDERS[figure](color));
  } else {
    g = buildCreature(kind, color, BOSS_MODEL_SCALE);
    g.userData.hover = false;
  }
  const kit = bossKit(kind);
  if (kit.weapon) {
    const prop = buildWeaponProp(kit.weapon, color);
    const grip = FIGURE_GRIPS[figure] || [0.62, 0.55, 0.28];
    prop.position.set(grip[0], grip[1], grip[2]);
    prop.scale.setScalar(0.85);
    g.add(prop);
    g.userData.weaponProp = prop;
  }
  g.userData.boss = kind;
  return g;
}

/**
 * Corpo umano essenziale condiviso dagli amici: gambe, braccia, torso, collo e
 * testa. Il carattere di ognuno sta negli accessori del proprio case (cappello,
 * camice, barba, attrezzi), non in venti sagome diverse da mantenere a mano.
 */
function humanoid(b, g, { skin = 0xf0c9a0, top = 0x3a4a6a, bottom = 0x2a2f3a, shoes = 0x241a12, hair = null, headY = 1.22, torsoH = 0.74, iris = 0x111111 } = {}) {
  for (const s of [-1, 1]) {
    b(cyl(0.095, 0.085, 0.52, bottom, 7), s * 0.13, 0.26, 0);
    b(box(0.16, 0.09, 0.26, shoes), s * 0.13, 0.045, 0.05);
  }
  b(cyl(0.25, 0.23, torsoH, top, 8), 0, 0.57, 0);
  for (const s of [-1, 1]) {
    const arm = b(cyl(0.07, 0.06, 0.48, top, 7), s * 0.29, 0.72, 0);
    arm.rotation.z = s * 0.16;
    b(sph(0.075, skin), s * 0.33, 0.5, 0.02);
  }
  b(cyl(0.075, 0.085, 0.12, skin, 7), 0, 0.95, 0);
  b(sph(0.24, skin), 0, headY, 0.02);
  addEyes(g, headY + 0.01, 0.24, 0.085, 0.055, iris);
  if (hair) b(sph(0.245, hair, 1.04, 0.7, 1), 0, headY + 0.13, -0.03);
  return headY;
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
      // Il flauto è una canna sola: i fori sono dipinti sulla texture, non
      // quattro palline appoggiate accanto. La canna resta nella stessa posa,
      // con i fori sul lato che guarda avanti.
      const flute = b(new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.85, 8),
        paintedMat('flute-holes-front', 0xe8e0c8, drawFluteHoles(0)),
      ), 0.4, 0.42, 0.32);
      flute.rotation.set(0.4, 0, -0.65); flute.name = 'flauto'; flute.castShadow = true;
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
      const bodyLow = at(sph(0.21, 0xc0392b, 1.15, 1, 0.26), 0, -0.04, 0); bodyLow.name = 'corpo';
      const bodyHigh = at(sph(0.15, 0xc0392b, 1.05, 0.95, 0.26), 0, 0.2, 0); bodyHigh.name = 'corpo';
      const neck = at(box(0.07, 0.56, 0.06, 0x6a4528), 0, 0.58, 0.01); neck.name = 'manico';
      // Una tavola sola dal ponte alla paletta, con corde e tasti dipinti nella
      // sua texture: prima erano due barrette di corda e quattro tasti appesi
      // davanti al legno, che di profilo si vedevano staccati.
      const board = at(new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.8, 0.02),
        paintedMat('guitar-board', 0x2a1a12, drawGuitarBoard, [64, 512]),
      ), 0, 0.42, 0.05); board.name = 'manico'; board.castShadow = true;
      const headstock = at(box(0.12, 0.16, 0.05, 0x2a1a12), 0, 0.92, 0.01); headstock.name = 'paletta';
      for (const mesh of [bodyLow, bodyHigh, neck, board, headstock]) guitar.add(mesh);
      // Ponte, due pick-up e manopola: pezzi veri, che sporgono. Stanno appena
      // davanti alla tavola (z 0,06), non a mezz'aria.
      guitar.add(at(box(0.19, 0.05, 0.04, 0xd8d8d8), 0, 0.03, 0.075));
      for (const y of [-0.04, 0.1]) guitar.add(at(box(0.11, 0.035, 0.012, 0x1f1f24), 0, y, 0.068));
      guitar.add(at(sph(0.022, 0xd8d8d8), 0.14, -0.14, 0.05));
      break;
    }
    case 'Brisé': {
      // Brisé, gatto coi guanti: orecchie, coda, muso e baffi restano quelli del
      // gatto. Sulle zampe davanti porta due guanti chiari col polsino, tenuti
      // bassi come chi sta per schiaffeggiare: il suo vanto è il guanto, non lo stivale.
      b(sph(0.42, color, 1, 1.15, 1), 0, 0.75, 0);
      b(sph(0.33, color), 0, 1.35, 0.05);
      for (const s of [-1, 1]) b(cone(0.13, 0.3, color, 4), s * 0.19, 1.62, 0.02);
      addEyes(g, 1.4, 0.3, 0.13, 0.075, 0x2a9a3a);
      b(sph(0.11, 0xf0e0d0, 1.3, 0.8, 0.7), 0, 1.26, 0.3);
      b(sph(0.045, 0xd87a8a, 1.2, 0.8, 0.8), 0, 1.29, 0.4);
      for (const s of [-1, 1]) for (const y of [1.22, 1.29]) {
        b(box(0.16, 0.012, 0.012, 0xf4f0e8), s * 0.17, y, 0.34).rotation.y = -s * 0.45;
      }
      b(cyl(0.055, 0.035, 0.7, color, 6), 0.3, 0.95, -0.36).rotation.x = 0.6;
      for (const s of [-1, 1]) {
        b(sph(0.13, color, 1, 0.7, 1.25), s * 0.19, 0.1, 0.12);           // zampa di pelo
        const arm = b(cyl(0.075, 0.06, 0.36, color, 7), s * 0.35, 0.72, 0.06);
        arm.rotation.z = s * 0.5;
        b(cyl(0.105, 0.11, 0.1, 0xd8d2c4, 8), s * 0.44, 0.53, 0.08);      // polsino del guanto
        b(sph(0.125, 0xf0ece0, 1, 1.15, 0.95), s * 0.47, 0.4, 0.1);       // dorso del guanto
        b(sph(0.05, 0xf0ece0), s * 0.39, 0.37, 0.18);                     // pollice
      }
      break;
    }
    case 'Didino': b(sph(0.5, 0xe6d6f2, 1, 1.15, 1), 0, 0.65, 0); b(cone(0.12, 0.5, 0x3aa84a, 5), -0.12, 1.5, 0); b(cone(0.12, 0.55, 0x3aa84a, 5), 0.12, 1.5, 0); b(cone(0.3, 0.45, 0x5a3a2a, 6), 0, 0.5, 0.35).rotation.x = Math.PI; for (const s of [-1, 1]) b(cyl(0.12, 0.12, 0.03, 0x222222, 10), s * 0.18, 0.85, 0.46).rotation.x = Math.PI / 2; break;
    case 'ChatGippitì': {
      // Androide co-autore, non una cassa anonima: testa con visiera ciano,
      // antenna con luce rossa, tre tasti del sequencer sul petto e un getto di
      // spinta al posto delle gambe. Fluttua, perché nella colonia il suo corpo
      // è collegato alla rete e non tocca il suolo. La sagoma si legge anche a
      // pochi pixel: spalle squadrate, visiera larga, luce sopra la testa.
      const shell = 0xf2f2f2, trim = 0x9aa0aa, visor = 0x141018, led = 0x44ffd6, alarm = 0xff4040;
      b(box(0.5, 0.52, 0.34, shell), 0, 0.8, 0);              // torso
      b(box(0.54, 0.07, 0.38, trim), 0, 0.55, 0);             // cintura
      b(box(0.3, 0.18, 0.03, visor), 0, 0.85, 0.18);          // pannello del petto
      for (let i = 0; i < 3; i++) b(box(0.05, 0.05, 0.02, led), (i - 1) * 0.09, 0.85, 0.2);
      b(box(0.42, 0.34, 0.34, shell), 0, 1.24, 0);            // testa
      b(box(0.34, 0.16, 0.03, visor), 0, 1.27, 0.18);         // visiera
      for (const side of [-1, 1]) b(box(0.08, 0.08, 0.02, led), side * 0.09, 1.28, 0.2);
      b(box(0.14, 0.02, 0.02, led), 0, 1.15, 0.2);            // bocca a cursore
      b(cyl(0.02, 0.02, 0.24, trim, 6), 0.12, 1.53, -0.06);   // antenna
      b(sph(0.045, alarm), 0.12, 1.66, -0.06).name = 'antenna';
      b(cyl(0.012, 0.012, 0.1, trim, 6), -0.13, 1.44, -0.04);
      b(sph(0.03, led), -0.13, 1.5, -0.04);
      for (const side of [-1, 1]) {                           // braccia snodate
        const arm = b(cyl(0.05, 0.045, 0.34, shell, 6), side * 0.3, 0.88, 0.02);
        arm.rotation.z = side * 0.22;
        b(sph(0.055, trim), side * 0.34, 0.72, 0.02);
        b(box(0.09, 0.11, 0.09, trim), side * 0.36, 0.6, 0.04);
      }
      b(cyl(0.17, 0.2, 0.08, trim, 8), 0, 0.44, 0);           // piatto di spinta
      const jet = b(cone(0.16, 0.3, led, 8, { transparent: true, opacity: 0.45 }), 0, 0.24, 0);
      jet.name = 'getto'; jet.rotation.x = Math.PI;
      break;
    }
    case 'Paolone': {
      // Paolone è un gatto, e si deve vedere: orecchie, muso, baffi e coda.
      // Il resto è da oste: grembiule, fascia da cuoco e pancia piena.
      b(sph(0.44, color, 1, 1.12, 1), 0, 0.66, 0);
      b(sph(0.3, 0xfff0d8, 1, 1.05, 0.45), 0, 0.64, 0.24);
      b(box(0.4, 0.44, 0.05, 0xf4f0e8), 0, 0.52, 0.4);
      b(box(0.34, 0.05, 0.04, 0xf4f0e8), 0, 0.76, 0.4);
      for (const s of [-1, 1]) b(sph(0.13, color, 1, 0.7, 1.2), s * 0.17, 0.12, 0.1);
      b(sph(0.33, color), 0, 1.3, 0.04);
      for (const s of [-1, 1]) b(cone(0.13, 0.3, color, 4), s * 0.19, 1.62, 0.02);
      addEyes(g, 1.34, 0.3, 0.13, 0.06, 0x2a7a3a);
      b(sph(0.14, 0xfff0d8, 1.3, 0.8, 0.7), 0, 1.2, 0.28);
      b(sph(0.05, 0xd87a8a, 1.2, 0.8, 0.8), 0, 1.24, 0.4);
      for (const s of [-1, 1]) for (const y of [1.16, 1.24]) {
        b(box(0.18, 0.012, 0.012, 0xf4f0e8), s * 0.2, y, 0.34).rotation.y = -s * 0.4;
      }
      // Fascia da cuoco annodata dietro, con due lembi.
      b(cyl(0.3, 0.32, 0.1, 0xf4f0e8, 10), 0, 1.52, 0.02);
      b(sph(0.07, 0xf4f0e8), 0.24, 1.5, -0.2);
      b(box(0.07, 0.22, 0.04, 0xf4f0e8), 0.3, 1.4, -0.24).rotation.z = 0.3;
      // Coda a due tratti, attaccata al corpo.
      b(cyl(0.05, 0.04, 0.42, color, 6), 0.38, 0.72, -0.3).rotation.z = -0.7;
      b(cyl(0.04, 0.025, 0.34, color, 6), 0.56, 0.94, -0.32).rotation.z = -0.25;
      break;
    }
    case 'Giorgio': {
      // Nobiluomo decaduto, e umano: marsina viola con code, cilindro, capelli
      // corti castani e barba. Niente occhiali e niente monocolo: la faccia è
      // quella di un uomo massiccio, con la pancia da banchetto di famiglia.
      humanoid(b, g, { top: 0x8a6ab8, bottom: 0x3a3050, shoes: 0x1a1a22, hair: 0x6b4526 });
      for (const s of [-1, 1]) {
        b(box(0.15, 0.38, 0.05, 0x7a5aa8), s * 0.1, 0.42, -0.24).rotation.x = 0.18;
      }
      b(sph(0.26, 0x8a6ab8, 1.05, 0.85, 0.7), 0, 0.5, 0.13);              // pancia
      b(box(0.14, 0.3, 0.03, 0xf0ece0), 0, 0.78, 0.29);
      b(box(0.07, 0.18, 0.03, 0x9a2a4a), 0, 0.86, 0.32);
      b(sph(0.18, 0x6b4526, 1, 0.75, 0.8), 0, 1.03, 0.14);                 // barba corta, sotto la bocca
      b(cyl(0.27, 0.27, 0.03, 0x14141a, 12), 0, 1.44, 0.02);
      b(cyl(0.17, 0.18, 0.34, 0x14141a, 12), 0, 1.62, 0.02);
      b(box(0.24, 0.012, 0.24, 0x2a2a34), 0, 1.47, 0.02);
      break;
    }
    case 'Gian': {
      // Coniglio contabile: due orecchie lunghe, incisivi, occhiali e registro.
      b(sph(0.32, 0xe8e0d8, 1, 1.15, 1), 0, 0.6, 0);
      b(cyl(0.3, 0.34, 0.52, 0x7a5a38, 8), 0, 0.56, 0);
      for (let i = 0; i < 3; i++) b(sph(0.026, 0xe8d8a0), 0, 0.76 - i * 0.13, 0.3);
      b(sph(0.26, 0xe8e0d8), 0, 1.24, 0.04);
      for (const s of [-1, 1]) {
        b(box(0.13, 0.48, 0.09, 0xe8e0d8), s * 0.11, 1.56, 0.02).rotation.z = s * 0.1;
        b(box(0.07, 0.4, 0.02, 0xf0b8c0), s * 0.11, 1.56, 0.07).rotation.z = s * 0.1;
      }
      addEyes(g, 1.26, 0.28, 0.1, 0.055);
      b(sph(0.085, 0xf0b8c0, 1.2, 0.85, 0.9), 0, 1.14, 0.29);
      for (const s of [-1, 1]) b(box(0.045, 0.075, 0.03, 0xffffff), s * 0.028, 1.04, 0.28);
      for (const s of [-1, 1]) b(new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.016, 4, 10), mat(0x2a2a2a)), s * 0.1, 1.26, 0.31);
      b(box(0.05, 0.02, 0.03, 0x2a2a2a), 0, 1.26, 0.31);
      // Registro contabile aperto sotto il braccio.
      b(box(0.3, 0.34, 0.03, 0x2a5a8a), -0.34, 0.46, 0.28).rotation.z = 0.15;
      b(box(0.24, 0.28, 0.02, 0xf0ece0), -0.34, 0.46, 0.3).rotation.z = 0.15;
      break;
    }
    case 'Marie Antoine': {
      // Mago spaziale: cappa, cappello a punta con stella e barba bianca.
      humanoid(b, g, { top: 0x5a3a8a, bottom: 0x3a2a5a, shoes: 0x2a2030, hair: 0xd8d4e8 });
      b(box(0.5, 0.82, 0.05, 0x4a2f78), 0, 0.6, -0.27).rotation.x = 0.08;
      b(cyl(0.3, 0.3, 0.03, 0x4a2f78, 12), 0, 1.43, 0.02);
      b(cone(0.22, 0.44, 0x4a2f78, 8), 0, 1.64, 0.02).rotation.z = 0.1;
      b(box(0.1, 0.1, 0.02, 0xffd23a), 0.1, 1.62, 0.16).rotation.z = Math.PI / 4;
      b(sph(0.03, 0xffd23a), -0.06, 1.74, 0.1);
      b(cone(0.17, 0.42, 0xe8e8f0, 6), 0, 0.98, 0.2).rotation.x = Math.PI;
      b(box(0.2, 0.05, 0.04, 0xe8e8f0), 0, 1.12, 0.27);
      break;
    }
    case 'Balthazar': {
      // Strega del bosco: veste verde, cappello a punta, capelli lunghi e lanterna.
      b(cone(0.42, 1.0, 0x2f6a4a, 9), 0, 0.5, 0);
      b(cyl(0.4, 0.44, 0.06, 0x1f3a2a, 10), 0, 0.05, 0);
      b(sph(0.26, 0xd8c8a8), 0, 1.24, 0.04);
      addEyes(g, 1.26, 0.26, 0.09, 0.05, 0x2a6a3a);
      b(sph(0.08, 0xc89a7a, 1.1, 0.9, 0.9), 0, 1.16, 0.27);
      for (const s of [-1, 1]) b(box(0.1, 0.36, 0.09, 0xcfcac0), s * 0.2, 1.1, 0.04);
      b(cyl(0.37, 0.37, 0.03, 0x1f3a2a, 12), 0, 1.42, 0.02);
      b(cone(0.22, 0.46, 0x1f3a2a, 8), 0, 1.64, 0.02).rotation.z = -0.12;
      b(box(0.15, 0.16, 0.14, 0xffd76a, { emissive: 0xffd76a, emissiveIntensity: 0.45 }), 0.36, 0.5, 0.24);
      b(box(0.18, 0.03, 0.17, 0x3a3a3a), 0.36, 0.59, 0.24);
      b(box(0.18, 0.03, 0.17, 0x3a3a3a), 0.36, 0.41, 0.24);
      b(box(0.02, 0.2, 0.02, 0x3a3a3a), 0.36, 0.69, 0.24);
      break;
    }
    case 'Susina': {
      // Canarina: corpo giallo, becco corto da uccello, ali, coda e fiocco.
      b(sph(0.36, color, 1, 1.15, 1), 0, 0.6, 0);
      b(sph(0.25, 0xf0d84a), 0, 1.12, 0.04);
      b(cone(0.09, 0.22, 0xff9a2a, 6), 0, 1.1, 0.36).rotation.x = Math.PI / 2;
      addEyes(g, 1.16, 0.28, 0.09, 0.05);
      for (const s of [-1, 1]) b(sph(0.15, 0xe8c03a, 0.55, 1.15, 0.95), s * 0.33, 0.66, 0);
      for (let i = 0; i < 3; i++) {
        const tail = b(box(0.05, 0.34, 0.04, 0xd9a21e), (i - 1) * 0.09, 0.3, -0.38);
        tail.rotation.x = -0.8;
        tail.rotation.z = (i - 1) * 0.25;
      }
      b(sph(0.09, 0xd23a3a, 1.35, 0.75, 0.6), -0.07, 1.38, 0.02);
      b(sph(0.09, 0xd23a3a, 1.35, 0.75, 0.6), 0.07, 1.38, 0.02);
      b(sph(0.045, 0xb82a2a), 0, 1.38, 0.06);
      for (const s of [-1, 1]) b(cyl(0.02, 0.02, 0.14, 0xff9a2a, 5), s * 0.09, 0.07, 0.08);
      break;
    }
    case 'Jacopo': {
      // Barbalbero: tronco, rami al posto delle braccia, chioma e radici.
      b(cyl(0.23, 0.31, 1.0, 0x6a4a2a, 8), 0, 0.5, 0);
      for (const s of [-1, 1]) {
        b(cyl(0.06, 0.08, 0.5, 0x6a4a2a, 6), s * 0.3, 0.78, 0).rotation.z = s * 0.65;
        b(cyl(0.04, 0.05, 0.28, 0x6a4a2a, 5), s * 0.5, 0.95, 0.02).rotation.z = s * 0.35;
      }
      b(sph(0.22, 0x8a6a3a), 0, 1.05, 0.12);
      addEyes(g, 1.07, 0.32, 0.075, 0.05, 0x2a1a10);
      b(box(0.1, 0.02, 0.03, 0x3a2a1a), 0, 0.98, 0.33);
      b(sph(0.42, 0x3f9a3a, 1.25, 0.85, 1.15), 0, 1.5, -0.02);
      b(sph(0.24, 0x2f8a32), -0.34, 1.46, 0.08);
      b(sph(0.24, 0x2f8a32), 0.34, 1.46, 0.08);
      b(sph(0.18, 0x4aa83a), 0, 1.66, 0.05);
      for (let i = -1; i <= 1; i++) b(cone(0.07, 0.26, 0x2f8a32, 6), i * 0.14, 0.88, 0.2).rotation.x = Math.PI;
      for (const s of [-1, 1]) b(cone(0.1, 0.3, 0x6a4a2a, 6), s * 0.22, 0.12, 0.1).rotation.z = s * 1.3;
      break;
    }
    case 'Alexa': {
      // Arbusto di capperi: cespuglio, bacche e occhiali spessi ben in vista.
      b(sph(0.42, 0x5a9a3a, 1, 1.12, 1), 0, 0.6, 0);
      b(sph(0.27, 0x6aa84a, 1, 1, 1), 0, 1.05, 0.04);
      b(sph(0.24, 0x4a8a32), -0.32, 0.82, 0.06);
      b(sph(0.24, 0x4a8a32), 0.32, 0.82, 0.06);
      addEyes(g, 1.07, 0.29, 0.09, 0.05, 0x1a3a1a);
      for (const s of [-1, 1]) b(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 4, 10), mat(0x2a2a2a)), s * 0.11, 1.07, 0.32);
      b(box(0.06, 0.04, 0.05, 0x2a2a2a), 0, 1.07, 0.32);
      const capers = [[-0.3, 0.8, 0.28], [0.26, 0.72, 0.3], [-0.14, 0.42, 0.38], [0.34, 0.46, 0.22], [0.06, 0.86, 0.32], [-0.36, 0.5, 0.14]];
      for (const [x, y, z] of capers) b(sph(0.05, 0x6a7a2a), x, y, z);
      for (const s of [-1, 1]) b(box(0.06, 0.08, 0.26, 0x5a9a3a), s * 0.42, 0.46, 0.12).rotation.z = s * 0.35;
      break;
    }
    case 'Matteo': {
      // Camioncino parlante: cabina, cassone, quattro ruote e occhi sul vetro.
      b(box(0.7, 0.45, 0.75, color), 0, 0.72, -0.05);
      b(box(0.62, 0.6, 0.55, 0xc83232), 0, 0.75, 0.55);
      b(box(0.44, 0.3, 0.04, 0x9ad4e8), 0, 0.86, 0.83);
      addEyes(g, 0.9, 0.86, 0.12, 0.06);
      b(box(0.26, 0.05, 0.03, 0x2a2a2a), 0, 0.68, 0.86);
      for (const x of [-0.34, 0.34]) for (const z of [-0.28, 0.34]) {
        b(cyl(0.22, 0.22, 0.12, 0x1a1a1a, 10), x, 0.22, z).rotation.z = Math.PI / 2;
        b(cyl(0.1, 0.1, 0.14, 0xb8b8c0, 8), x, 0.22, z).rotation.z = Math.PI / 2;
      }
      b(cyl(0.045, 0.045, 0.2, 0x8a8a8a, 6), -0.26, 0.92, 0.5);
      b(box(0.44, 0.1, 0.02, 0xd9b23a), 0, 0.62, -0.44);
      break;
    }
    case 'Sbobburza': {
      // Speziale: camice viola, grembiule, occhialoni da laboratorio e fiala.
      humanoid(b, g, { top: 0x9a5ab8, bottom: 0x4a2a5a, shoes: 0x2a2030, hair: 0x3a2a3a });
      b(box(0.34, 0.5, 0.04, 0xf0ece0), 0, 0.52, 0.27);
      b(box(0.3, 0.06, 0.03, 0xf0ece0), 0, 0.78, 0.27);
      for (const s of [-1, 1]) b(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.024, 4, 10), mat(0x2a2a2a)), s * 0.09, 1.34, 0.24);
      b(box(0.05, 0.03, 0.04, 0x2a2a2a), 0, 1.34, 0.24);
      b(box(0.46, 0.03, 0.03, 0x2a2a2a), 0, 1.34, 0.06);
      b(sph(0.09, 0x9ad4e8, 1, 1.2, 1), -0.38, 0.52, 0.26);
      b(cyl(0.035, 0.045, 0.06, 0x9ad4e8, 7), -0.38, 0.64, 0.26);
      b(box(0.18, 0.16, 0.08, 0x5a3a2a), 0.22, 0.5, 0.18).rotation.z = -0.15;
      break;
    }
    case 'Arlecchino': {
      // Arlecchino mascherato: losanghe, maschera e cappello a due punte.
      humanoid(b, g, { top: 0xd23a8a, bottom: 0x2a5a8a, shoes: 0x1a1a22, hair: 0x1a1a22 });
      const losanghe = [[-0.13, 0.82, 0x2a5a8a], [0.13, 0.82, 0xf0d84a], [-0.13, 0.64, 0xf0d84a], [0.13, 0.64, 0x2a5a8a], [-0.13, 0.46, 0x2a5a8a], [0.13, 0.46, 0xf0d84a]];
      for (const [x, y, c] of losanghe) b(box(0.1, 0.1, 0.02, c), x, y, 0.26).rotation.z = Math.PI / 4;
      for (const s of [-1, 1]) b(new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.028, 4, 10), mat(0x1a1a22)), s * 0.1, 1.24, 0.28);
      b(box(0.06, 0.03, 0.04, 0x1a1a22), 0, 1.24, 0.28);
      b(cone(0.06, 0.16, 0x1a1a22, 6), 0, 1.16, 0.34).rotation.x = Math.PI / 2;
      b(cyl(0.26, 0.3, 0.07, 0xf0ece0, 10), 0, 0.96, 0.02);
      b(cyl(0.27, 0.27, 0.03, 0x2a5a8a, 10), 0, 1.45, 0.02);
      b(cone(0.11, 0.36, 0xd23a8a, 5), -0.16, 1.62, 0.02).rotation.z = 0.7;
      b(cone(0.11, 0.36, 0xf0d84a, 5), 0.16, 1.62, 0.02).rotation.z = -0.7;
      b(sph(0.04, 0xf0d84a), -0.28, 1.78, 0.02);
      b(sph(0.04, 0xd23a8a), 0.28, 1.78, 0.02);
      break;
    }
    case 'Sandrone': {
      // Burattino di legno, designer di sedie: bombetta, naso grosso, grembiule.
      humanoid(b, g, { skin: 0xc89a5a, top: 0xb87a4a, bottom: 0x7a5a32, shoes: 0x5a3a22, hair: 0x6a4a2a, iris: 0x2a1a10 });
      b(sph(0.09, 0xc89a5a, 1, 0.9, 1), 0, 1.18, 0.26);
      b(cyl(0.28, 0.28, 0.03, 0x3a2a1a, 12), 0, 1.44, 0.02);
      b(sph(0.2, 0x3a2a1a, 1, 0.85, 1), 0, 1.56, 0.02);
      b(box(0.34, 0.48, 0.04, 0xd8b88a), 0, 0.54, 0.27);
      b(box(0.05, 0.34, 0.02, 0xf0d84a), 0.2, 0.5, 0.29).rotation.z = 0.2;
      for (let i = 0; i < 3; i++) b(box(0.04, 0.01, 0.02, 0x6a4a2a), 0.2, 0.58 - i * 0.06, 0.3);
      for (const s of [-1, 1]) b(sph(0.09, 0x6a4a2a), s * 0.29, 0.72, 0);
      break;
    }
    case 'Gioppino': {
      // Maschera bergamasca di Zanica: faccione rubicondo, giaccone di grosso
      // panno verde orlato di rosso, pantaloni scuri da contadino e cappello
      // rotondo con la fettuccia che vola. I tre gozzi sul collo sono il
      // blasone: nel copione li chiama «le sue granate» e li mostra come
      // gioielli, quindi stanno davanti, sotto il mento, e si vedono.
      const cloth = 0x2f7a4a, trim = 0xb23a3a, gozzo = 0xd06a72;
      humanoid(b, g, { skin: 0xe8b89a, top: cloth, bottom: 0x2a2732, shoes: 0x241a12, iris: 0x2a1a10 });
      // Orli: fondo della giacca, colletto, polsini e due lembi sul davanti.
      b(cyl(0.27, 0.25, 0.07, trim, 8), 0, 0.23, 0);
      b(cyl(0.27, 0.27, 0.05, trim, 8), 0, 0.92, 0);
      for (const s of [-1, 1]) b(box(0.055, 0.66, 0.035, trim), s * 0.08, 0.57, 0.235);
      for (const s of [-1, 1]) b(cyl(0.088, 0.078, 0.07, trim, 7), s * 0.33, 0.53, 0.02);
      // Guance rosse e naso grosso: il faccione furbo.
      for (const s of [-1, 1]) b(sph(0.062, 0xd98a72), s * 0.15, 1.16, 0.185);
      b(sph(0.058, 0xdc9c78, 1.1, 1, 1.2), 0, 1.19, 0.25);
      // I tre gozzi: uno centrale più basso, due laterali appena sopra.
      b(sph(0.135, gozzo), 0, 0.99, 0.19);
      for (const s of [-1, 1]) b(sph(0.112, gozzo), s * 0.145, 1.055, 0.165);
      // Cappello rotondo: tesa, cupola e fettuccia rossa con le due code che
      // volano dietro la testa.
      b(cyl(0.33, 0.33, 0.045, cloth, 12), 0, 1.44, 0.01);
      b(cyl(0.24, 0.26, 0.21, cloth, 12), 0, 1.55, 0.01);
      b(cyl(0.265, 0.265, 0.055, trim, 12), 0, 1.46, 0.01);
      b(box(0.09, 0.26, 0.035, trim), 0.3, 1.38, -0.1).rotation.z = 0.55;
      b(box(0.07, 0.18, 0.03, trim), 0.36, 1.3, -0.16).rotation.z = 0.9;
      break;
    }
    case 'Stefano': {
      // Detective: impermeabile lungo, bavero alzato, fedora e lente.
      humanoid(b, g, { top: 0x9a7a5a, bottom: 0x4a3a2a, shoes: 0x2a2018, hair: 0x2a2018 });
      for (const s of [-1, 1]) b(box(0.18, 0.82, 0.36, 0x9a7a5a), s * 0.15, 0.5, -0.02);
      b(box(0.5, 0.04, 0.03, 0x7a5a3a), 0, 0.62, 0.22);
      for (const s of [-1, 1]) b(box(0.16, 0.2, 0.05, 0x8a6a4a), s * 0.2, 1.0, 0.14).rotation.z = s * 0.35;
      b(cyl(0.3, 0.3, 0.03, 0x5a4a3a, 12), 0, 1.43, 0.02);
      b(cyl(0.18, 0.2, 0.24, 0x5a4a3a, 10), 0, 1.56, 0.02);
      b(cyl(0.2, 0.2, 0.05, 0x3a2a1a, 10), 0, 1.47, 0.02);
      b(box(0.16, 0.04, 0.03, 0x3a2a1a), 0, 1.1, 0.26);
      b(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 4, 10), mat(0xd9b23a)), -0.36, 0.5, 0.3);
      b(box(0.02, 0.2, 0.02, 0x4a2a12), -0.36, 0.31, 0.3);
      break;
    }
    case 'Grisbino': {
      // Il gattone in gabbia nella zona 7: è lo stesso modello del protagonista
      // (buildCat), senza basso perché in cella non passa l'arco. Serve alla
      // gabbia e alla riserva, non alla raccolta degli amici.
      const cat = buildCat({ fur: color, belly: 0xf4f0e8, bass: false });
      g.add(cat);
      break;
    }
    case 'Elena': {
      // Collaboratrice metodica: giacca rosa, gonna, coda di cavallo, blocchetto.
      humanoid(b, g, { top: 0xc85a7a, bottom: 0x3a3a4a, shoes: 0x2a2018, hair: 0x6a3a22 });
      b(cone(0.28, 0.36, 0x3a3a4a, 8), 0, 0.35, 0);
      b(sph(0.12, 0x6a3a22, 1, 1.3, 1), 0, 1.32, -0.2);
      b(box(0.04, 0.14, 0.24, 0x6a3a22), 0, 1.2, -0.26).rotation.x = 0.3;
      b(box(0.26, 0.32, 0.03, 0xf0ece0), 0.36, 0.46, 0.3).rotation.z = 0.12;
      b(box(0.24, 0.02, 0.02, 0x8a8a8a), 0.36, 0.54, 0.32).rotation.z = 0.12;
      b(box(0.03, 0.16, 0.03, 0xd9b23a), 0.36, 0.44, 0.33).rotation.z = 0.5;
      b(box(0.12, 0.06, 0.03, 0xd9b23a), -0.19, 0.76, 0.24);
      break;
    }
    case 'Bepi': {
      // Gondoliere veneziano: maglia a righe, fazzoletto rosso e paglietta.
      humanoid(b, g, { top: 0xe8e0d8, bottom: 0x2a3a5a, shoes: 0x2a2018, hair: 0x2a2018 });
      for (let i = 0; i < 3; i++) b(box(0.3, 0.07, 0.02, 0x2a5a8a), 0, 0.76 - i * 0.15, 0.26);
      b(cone(0.12, 0.18, 0xc0392b, 4), 0, 0.92, 0.22).rotation.x = Math.PI;
      b(cyl(0.3, 0.3, 0.03, 0xe8d8a8, 12), 0, 1.45, 0.02);
      b(cyl(0.19, 0.2, 0.12, 0xe8d8a8, 12), 0, 1.52, 0.02);
      b(cyl(0.198, 0.198, 0.035, 0xc0392b, 12), 0, 1.475, 0.02);
      break;
    }
    case 'Pierre': {
      // Illusionista: marsina nera, cilindro, farfallino rosso e carte in mano.
      humanoid(b, g, { top: 0x2a2a34, bottom: 0x1a1a22, shoes: 0x14141a, hair: 0x1a1a22 });
      for (const s of [-1, 1]) b(box(0.15, 0.38, 0.05, 0x2a2a34), s * 0.1, 0.42, -0.24).rotation.x = 0.18;
      b(box(0.08, 0.3, 0.02, 0xf0ece0), 0, 0.74, 0.25);
      b(box(0.16, 0.07, 0.05, 0xc0392b), 0, 0.9, 0.26);
      b(cyl(0.27, 0.27, 0.03, 0x1a1a22, 12), 0, 1.44, 0.02);
      b(cyl(0.17, 0.18, 0.36, 0x1a1a22, 12), 0, 1.63, 0.02);
      b(cyl(0.2, 0.2, 0.04, 0xc0392b, 12), 0, 1.48, 0.02);
      for (const s of [-1, 1]) b(sph(0.085, 0xf0ece0), s * 0.33, 0.5, 0.02);
      b(box(0.13, 0.1, 0.02, 0xf0ece0), 0.34, 0.6, 0.26).rotation.z = 0.25;
      b(box(0.13, 0.1, 0.02, 0xf0ece0), 0.37, 0.66, 0.28).rotation.z = 0.4;
      break;
    }
    case 'Padre Picchio': {
      // Picchio maestro: cresta rossa, becco lungo e dritto, ali barrate.
      b(sph(0.4, 0x6a4a2a, 1, 1.15, 1), 0, 0.6, 0);
      b(sph(0.28, 0xd8d0c0), 0, 1.14, 0.04);
      b(cone(0.085, 0.46, 0x2a2a2a, 6), 0, 1.12, 0.42).rotation.x = Math.PI / 2;
      b(cone(0.1, 0.32, 0xd23a3a, 6), 0, 1.38, -0.04);
      addEyes(g, 1.16, 0.28, 0.1, 0.055);
      for (const s of [-1, 1]) b(sph(0.17, 0x3a2a1a, 0.5, 1.15, 0.95), s * 0.36, 0.66, 0);
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b(box(0.02, 0.07, 0.14, 0xf0ece0), s * 0.42, 0.6 + i * 0.18, 0.02);
      b(box(0.06, 0.4, 0.05, 0x3a2a1a), 0, 0.32, -0.38).rotation.x = -0.6;
      b(cyl(0.2, 0.21, 0.06, 0xf0ece0, 10), 0, 0.98, 0.06);
      for (const s of [-1, 1]) b(cyl(0.02, 0.02, 0.14, 0x8a6a3a, 5), s * 0.11, 0.07, 0.1);
      break;
    }
    case 'Eustachio': {
      // Capitano del Benaco: giacca blu con bottoni dorati, barba bianca, berretto.
      humanoid(b, g, { top: 0x3a6a9a, bottom: 0x1f3a5a, shoes: 0x1a1a22, hair: 0xd8d4cc });
      for (let i = 0; i < 3; i++) b(sph(0.035, 0xd9b23a), 0.16, 0.8 - i * 0.16, 0.24);
      b(sph(0.28, 0xd8d4cc, 1, 0.9, 0.5), 0, 1.0, 0.16);
      b(box(0.24, 0.05, 0.04, 0xd8d4cc), 0, 1.14, 0.28);
      b(cyl(0.3, 0.3, 0.03, 0x1f2a3a, 12), 0, 1.42, 0.02);
      b(cyl(0.23, 0.24, 0.13, 0xf0ece0, 12), 0, 1.5, 0.02);
      b(cyl(0.235, 0.235, 0.05, 0x1f2a3a, 12), 0, 1.57, 0.02);
      b(sph(0.04, 0xd9b23a), 0, 1.5, 0.23);
      break;
    }
    case 'Rosa': {
      // Compagna pratica: maglia rosa, cintura porta attrezzi, coda di cavallo.
      humanoid(b, g, { top: 0xe8a0b8, bottom: 0x4a5a6a, shoes: 0x2a2018, hair: 0x8a4a22 });
      b(box(0.5, 0.07, 0.03, 0x3a2a1a), 0, 0.56, 0.23);
      b(box(0.06, 0.2, 0.05, 0xb8b8c0), 0.21, 0.44, 0.24);
      b(sph(0.13, 0x8a4a22, 1, 1.35, 1), 0, 1.4, -0.18);
      b(box(0.06, 0.26, 0.06, 0x8a4a22), 0, 1.28, -0.25).rotation.x = 0.35;
      for (const s of [-1, 1]) b(box(0.18, 0.14, 0.26, 0x3a2a1a), s * 0.13, 0.1, 0.05);
      break;
    }
    case 'Lucinda': {
      // Principessa: gonna ampia, corpetto chiaro, capelli lunghi e tiara.
      const gown = 0xffd0e0, trim = 0xfff4f8, skin = 0xf6d6b8, hair = 0xf0d078;
      b(cone(0.46, 0.8, gown, 12), 0, 0.46, 0);
      b(cyl(0.47, 0.47, 0.06, trim, 12), 0, 0.1, 0);
      b(cyl(0.2, 0.26, 0.34, 0xffe4ee, 10), 0, 0.94, 0);
      b(sph(0.055, 0xf0e0c0), 0, 1.02, 0.23);
      for (const s of [-1, 1]) {
        b(cyl(0.06, 0.05, 0.34, skin, 7), s * 0.26, 0.9, 0).rotation.z = s * 0.3;
        b(sph(0.07, trim), s * 0.31, 0.72, 0.04);
      }
      b(cyl(0.07, 0.08, 0.1, skin, 7), 0, 1.12, 0);
      b(sph(0.24, skin), 0, 1.28, 0.02);
      addEyes(g, 1.3, 0.23, 0.085, 0.05);
      b(sph(0.26, hair, 1.05, 0.8, 1), 0, 1.4, -0.04);
      for (const s of [-1, 1]) b(box(0.12, 0.44, 0.1, hair), s * 0.2, 1.18, -0.14);
      b(cyl(0.19, 0.19, 0.03, 0xd9b23a, 10), 0, 1.5, 0.02);
      for (let i = -1; i <= 1; i++) b(cone(0.04, i === 0 ? 0.15 : 0.1, 0xd9b23a, 4), i * 0.09, 1.57 + (i === 0 ? 0.03 : 0), 0.02);
      b(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 4, 12), mat(0xd9b23a)), 0, 1.08, 0.02).rotation.x = Math.PI / 2;
      break;
    }
    case 'Povia': {
      // Cantautore: capelli castani lunghi fino alle spalle, camicia bianca
      // aperta sul petto e cappello a cono di carta stagnola, più la chitarra
      // acustica tenuta di traverso, con buca e corde in vista. La coppola in
      // panno e la sciarpa rossa che aveva fino alla 0.52.12 erano un
      // travestimento da cantautore di paese: la sagoma giusta è questa.
      const hairColor = 0x6b4526;
      humanoid(b, g, { top: 0xf2efe6, bottom: 0x3a2f2a, shoes: 0x1a1410, hair: hairColor });
      // Camicia aperta: petto scoperto al centro e due lembi bianchi ai lati,
      // leggermente inclinati verso l'esterno come un colletto slacciato.
      b(box(0.17, 0.34, 0.04, 0xf0c9a0), 0, 0.78, 0.215);
      b(box(0.14, 0.44, 0.05, 0xf2efe6), -0.1, 0.74, 0.235).rotation.z = 0.12;
      b(box(0.14, 0.44, 0.05, 0xf2efe6), 0.1, 0.74, 0.235).rotation.z = -0.12;
      // Capelli lunghi: la calotta arriva da humanoid, qui scendono le ciocche.
      b(box(0.34, 0.36, 0.14, hairColor), 0, 1.16, -0.16);
      for (const side of [-1, 1]) {
        b(box(0.11, 0.52, 0.15, hairColor), side * 0.2, 1.02, -0.05).rotation.z = side * 0.07;
      }
      // Carta stagnola: cono leggero con la punta un filo storta, e l'orlo
      // arrotolato che si vede nei cappelli fatti in casa.
      const hat = b(cone(0.26, 0.4, 0xcdd0d6, 8), 0, 1.62, -0.02);
      hat.rotation.z = 0.07;
      hat.name = 'cappello';
      b(cyl(0.28, 0.28, 0.045, 0xbfc3cb, 12), 0, 1.43, -0.02).name = 'cappello';
      const guitar = b(new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.5, 0.12),
        paintedMat('guitar-povia', 0xd8a25a, drawPoviaGuitar, [128, 128]),
      ), 0, 0.58, 0.33);
      guitar.rotation.z = -0.28; guitar.name = 'chitarra';
      b(box(0.26, 0.12, 0.1, 0xd8a25a), 0, 0.85, 0.36).rotation.z = -0.28;
      // Manico vero, con la paletta in punta: quello sporge davvero dalla cassa.
      b(cyl(0.035, 0.035, 0.62, 0x5a3a1a, 6), 0.22, 1.1, 0.32).rotation.z = -0.55;
      break;
    }
    default:
      // Ospite neutro: nessun orecchio e nessun muso, così un nome senza modello
      // dedicato non sembra un gatto. Meglio anonimo che fuorviante.
      b(sph(0.4, color, 1, 1.08, 1), 0, 0.62, 0);
      b(sph(0.28, color), 0, 1.14, 0.04);
      addEyes(g, 1.16, 0.26, 0.1, 0.06);
      b(cyl(0.29, 0.31, 0.12, 0xe8e0d0, 10), 0, 0.94, 0);
      b(cyl(0.24, 0.24, 0.03, 0x2a2a34, 10), 0, 1.36, 0.02);
      b(cyl(0.13, 0.15, 0.1, 0x2a2a34, 10), 0, 1.44, 0.02);
      break;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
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
    case 'flute': {
      // Canna dipinta, fori compresi. La canna punta avanti, quindi i fori
      // stanno sul meridiano che resta in alto (`u = 0.5` dopo la rotazione di
      // 90 gradi attorno a X): sulla canna dritta il meridiano 0 guarderebbe in
      // basso e non si vedrebbe niente.
      const flute = b(new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.035, 0.7, 8),
        paintedMat('flute-holes-top', 0xe8e0c8, drawFluteHoles(0.5)),
      ), 0, 0, 0);
      flute.rotation.x = Math.PI / 2;
      flute.castShadow = true;
      break;
    }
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
      // I tasti sono dipinti sul coperchio, non sei scatolette appoggiate.
      b(new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.08, 0.22),
        paintedMat('keyboard-keys', 0x29252a, drawKeyboardKeys, [192, 96]),
      ), 0, 0, 0);
      break;
    case 'staff':
      b(cyl(0.03, 0.035, 0.9, 0x6a4a2a, 7), 0, 0, 0);
      b(sph(0.1, color, 1, 1, 1, { emissive: color, emissiveIntensity: 0.6 }), 0, 0.46, 0);
      break;
    case 'stick':
      // Bastone da passeggio nodoso: legno grezzo, due nodi e il manico più
      // grosso in cima. Niente gemme: non è una bacchetta, è un argomento.
      b(cyl(0.028, 0.038, 0.86, 0x7a5530, 7), 0, 0, 0);
      b(sph(0.05, 0x6a4528, 1, 0.8, 1), 0, 0.4, 0);
      b(sph(0.045, 0x6a4528, 1, 0.75, 1), 0, -0.1, 0);
      b(sph(0.06, color, 1, 1.1, 1), 0, 0.45, 0);
      break;
    case 'polenta': {
      // Fetta di polenta taragna: crosta scura sui lati, mollica gialla di
      // grano saraceno, una vena di burro e formaggio e qualche grano scuro.
      b(box(0.4, 0.15, 0.28, 0x8a5a2a), 0, 0, 0);
      b(box(0.37, 0.035, 0.25, color), 0, 0.085, 0);
      for (let i = 0; i < 3; i++) b(box(0.04, 0.012, 0.03, 0x5a4a2a), -0.1 + i * 0.1, 0.1, 0.05 - i * 0.05);
      b(box(0.26, 0.022, 0.05, 0xf4e8c0), 0, 0.088, -0.06).rotation.y = 0.35;
      break;
    }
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
      // Feritoie dipinte sulla piastra: prima erano quattro pezzetti sul davanti.
      b(new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.07, 0.08),
        paintedMat('harmonica-slots', 0xb8b8c0, drawHarmonicaSlots, [128, 32]),
      ), 0, 0, 0);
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
    // L'onda sonora di Povia: tre anelli concentrici, uno dietro l'altro, che
    // il colpo allarga mentre avanza (src/entities.js, `_wave`). Niente cono
    // pieno: un fronte d'onda si legge meglio se è vuoto in mezzo.
    case 'wave': {
      const ring = (outer, z, opacity) => {
        const mesh = new THREE.Mesh(
          new THREE.RingGeometry(outer - 0.055, outer, 20),
          mat(color, { transparent: true, opacity, side: THREE.DoubleSide }),
        );
        mesh.position.set(0, 0, z);
        g.add(mesh);
        return mesh;
      };
      ring(0.3, 0.3, 0.55);
      ring(0.44, 0.16, 0.38);
      ring(0.58, 0.02, 0.22);
      b(cone(0.09, 0.22, color, 8), 0, 0, 0.34).rotation.x = Math.PI / 2;
      break;
    }
    // Armi dei boss (src/boss-attacks.js): quello che il mostro tiene in mano è
    // già l'avviso del colpo, quindi ogni tipo riconoscibile ha la sua forma.
    case 'baton':
      b(cyl(0.045, 0.05, 0.5, 0x2a2a30, 8), 0, -0.1, 0);
      b(cyl(0.055, 0.055, 0.45, 0x14141a, 8), 0, 0.3, 0);
      b(cyl(0.05, 0.05, 0.06, 0xd9b23a, 8), 0, 0.06, 0);
      b(sph(0.06, 0x9aa0a8), 0, 0.55, 0);
      break;
    case 'ruler':
      b(box(0.09, 0.9, 0.04, 0xe8d8a0), 0, 0.1, 0);
      for (let i = 0; i < 5; i++) b(box(0.035, 0.02, 0.05, 0x8a6a2a), 0.05, -0.26 + i * 0.16, 0);
      break;
    case 'megaphone':
      b(cone(0.22, 0.42, color, 10), 0, 0.16, 0.14).rotation.x = -Math.PI / 2;
      b(cyl(0.05, 0.05, 0.2, 0x3a3a3a, 8), 0, 0.16, -0.12).rotation.x = Math.PI / 2;
      b(box(0.05, 0.2, 0.05, 0x3a3a3a), 0, -0.06, -0.08);
      break;
    case 'handbag':
      b(box(0.34, 0.26, 0.16, color), 0, 0, 0);
      b(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 10, Math.PI), mat(0x8a6a2a)), 0, 0.14, 0);
      b(sph(0.03, 0xffd23a), 0, 0.05, 0.09);
      break;
    case 'scythe':
      b(cyl(0.035, 0.04, 1.1, 0x6a4a2a, 7), 0, 0.05, 0);
      b(box(0.5, 0.07, 0.05, 0xc8ccd4), 0.26, 0.55, 0).rotation.z = -0.35;
      b(cone(0.1, 0.24, 0xc8ccd4, 4), 0.5, 0.42, 0).rotation.z = -1.2;
      break;
    case 'lens':
      b(cyl(0.16, 0.16, 0.04, 0xd9b23a, 14), 0, 0, 0).rotation.x = Math.PI / 2;
      b(cyl(0.13, 0.13, 0.02, 0xcfe8ff, 12), 0, 0, 0.03).rotation.x = Math.PI / 2;
      b(cyl(0.03, 0.03, 0.3, 0x6a4a2a, 6), 0.16, -0.16, 0).rotation.z = 0.8;
      break;
    case 'branch':
      b(cyl(0.06, 0.09, 1.2, 0x6a4a2a, 7), 0, 0.1, 0);
      b(cyl(0.035, 0.045, 0.4, 0x6a4a2a, 6), 0.16, 0.5, 0).rotation.z = -0.7;
      b(sph(0.13, 0x3f9a3a, 1, 0.8, 1), 0, 0.74, 0);
      break;
    case 'web':
      b(sph(0.16, 0xf4f4ff, 1, 1, 1, { transparent: true, opacity: 0.55 }), 0, 0, 0);
      for (let i = 0; i < 3; i++) b(box(0.32, 0.014, 0.014, 0xffffff), 0, 0, 0).rotation.z = (i * Math.PI) / 3;
      break;
    case 'coin':
      b(cyl(0.14, 0.14, 0.04, 0xffd23a, 12), 0, 0, 0).rotation.x = Math.PI / 2;
      b(box(0.06, 0.06, 0.06, 0xe8b81e), 0, 0, 0);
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
const HOLDS_INSTRUMENT = new Set(['Joe', 'Luca', 'Tom', 'Alex', 'Ciriaco', 'Brisé', 'Povia']);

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
