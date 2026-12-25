import * as THREE from 'three';
import { mulberry32 } from './util.js';
import { mat } from './models.js';
import { FIRE_LOOK, buildFireGeometryData, flameTongues, updateFirePositions } from './fire-wall.js';
import { ARENA_DRESSING, buildArenaPlan, layoutIdFor } from './arena-layout.js';
import { buildWaveMap, WAVE_WALL_HEIGHT } from './wave-map.js';
import {
  EDGE_PAD_DECOR, EDGE_PAD_SOLID, DECOR_GAP, DECOR_RING_PAD, SOLID_GAP,
  SNAP_ROTATION, colliderFor, insidePlatform, isSolidProp, placementProblem, propBox, quarterOf, reservedCircles,
} from './props.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Atmosfera per zona: particelle leggere, deterministiche, animate in update.
const WEATHER = {
  petali: { color: 0xffd6e6, size: 0.24, fall: 0.9, drift: 0.9, count: 120 },
  foglie: { color: 0xd9a35c, size: 0.28, fall: 1.2, drift: 1.3, count: 110 },
  neve: { color: 0xffffff, size: 0.2, fall: 1.4, drift: 0.6, count: 160 },
  sabbia: { color: 0xe8c890, size: 0.18, fall: 0.35, drift: 2.4, count: 150 },
  braci: { color: 0xff9a4a, size: 0.16, fall: -0.7, drift: 0.9, count: 90 },
  spore: { color: 0xa8e8c8, size: 0.2, fall: -0.3, drift: 0.6, count: 100 },
  scintille: { color: 0xfff2a8, size: 0.13, fall: -0.55, drift: 1.7, count: 120 },
  // La pioggia è l'unica con `streak`: non pallini tondi ma strisce (LineSegments),
  // perché nella zona 7 deve leggersi come pioggia da film, non come neve grigia.
  pioggia: { color: 0xc8d4e8, fall: 9, drift: 0.18, count: 320, streak: 0.62, lean: 0.12, opacity: 0.5 },
  polvere: { color: 0xe8d8c0, size: 0.16, fall: 0.2, drift: 1.0, count: 100 },
};

// Il pubblico del ring: razze diverse per sagoma e testa, non per numero di
// pezzi. Chi guarda deve riconoscere il tipo da lontano, come nelle arene dei
// giochi di lotta: uno con le antenne, uno con un occhio solo, un robot, uno
// peloso, uno cornuto, un gigante, un bambino, un vecchio.
const FAN_RACES = [
  { id: 'umano', skin: 0xf0c9a0, hair: 0x3a2a18 },
  { id: 'umano2', skin: 0xd8a878, hair: 0x1a1410 },
  { id: 'antenna', skin: 0x6ac86a, antennae: true },
  { id: 'occhio', skin: 0xd8e0e8, oneEye: true },
  { id: 'robot', skin: 0xc8ccd6, metal: true },
  { id: 'peloso', skin: 0x9a6a3a, ears: true, muzzle: true },
  { id: 'cornuto', skin: 0xc84a5a, horns: true },
  { id: 'verde', skin: 0x8ad0a0, hair: 0x2a5a3a, tall: true },
  { id: 'basso', skin: 0xa87a4a, hair: 0x4a3a2a, small: true },
  { id: 'vecchio', skin: 0xf0d8c0, grey: true, stoop: true },
];
const FAN_SHIRTS = [0xc84a5a, 0x2a5ac8, 0xe8c04a, 0x4aa86a, 0xe8e0d8, 0x8a3ab8, 0x2a8a8a, 0xe8863a, 0x5a4a7a];
const FAN_PANTS = [0x2a2632, 0x3a3040, 0x40485a, 0x5a4a3a, 0x2f3a2f];

/** Spec del meteo per nome: petali, foglie, neve, sabbia, pioggia... o null. */
export function weatherSpec(name) {
  return WEATHER[name] || null;
}

/**
 * Le due estremità di una goccia: testa (dove arriva) e coda (da dove viene).
 * La coda sta sopra di `streak` ed è scostata di `lean`, quindi la striscia è
 * obliqua come la pioggia vera. Sei numeri: x, y, z, x, y, z.
 */
export function rainSegment(head, spec) {
  const x = Number(head?.x) || 0;
  const y = Number(head?.y) || 0;
  const z = Number(head?.z) || 0;
  const streak = Math.max(0, Number(spec?.streak) || 0);
  const lean = Number(spec?.lean) || 0;
  return [x, y, z, x + lean, y + streak, z];
}

/*
 * Trappola per topi. La tavoletta è lunga sull'asse Z e larga sull'asse X; la
 * sbarra a molla è trasversale alla larghezza, quindi larga quanto la tavoletta,
 * e la cerniera sta nella parte posteriore. Quando scatta ruota in avanti di
 * TRAP_SNAP_ANGLE attorno all'asse X, cioe cade verso +Z, dove sta l'esca: lo
 * scatto avviene lungo l'asse lungo, come nelle trappole vere, non di traverso.
 */
export const TRAP_BOARD = { width: 1.35, length: 2.1, height: 0.22 };
export const TRAP_HAMMER_RADIUS = 0.62;
export const TRAP_HAMMER_PIVOT_Z = -0.45;
export const TRAP_BAIT_Z = 0.28;
export const TRAP_SNAP_ANGLE = 1.3;
/** Larghezza della fascia di bordo in cui il muro di fiamme fa danno. */
export const FIRE_BAND = 0.55;

/** Livello procedurale: isole fluttuanti oppure mappa-arena per i boss. */
export class World {
  constructor(scene, def, options = {}) {
    this.scene = scene; this.def = def;
    this.lowPower = options.lowPower === true;
    this.group = new THREE.Group(); scene.add(this.group);
    this.boxes = [];
    this.platforms = [];
    this.moving = [];
    this.crumbling = [];
    this.lifts = [];
    this.traps = [];
    this.weather = null;
    // Ostacoli della corsa del giorno: ciclo delle fiamme e piattaforme di ghiaccio.
    this.fireWalls = null;
    this.bossMap = def.bossMap === true;
    // Arena delle ondate: piattaforma unica, stanze, finestre e cancelli di zona.
    this.waveArena = def.waveArena === true;
    // Ring del torneo: piazza e pedana, nessun muro e nessuna cella.
    this.ringArena = def.ringArena === true;
    this.walls = [];
    this.gates = [];
    this.waveMap = null;
    this.spawnPoints = [];
    // Collider dei prop solidi: sono box come quelli delle isole, ma tracciati a
    // parte per poterli controllare e spostare le entità che ci finiscono dentro.
    this.propBoxes = [];
    this.reservedCircles = [];
    this.springSpots = [];
    this.doorSpot = null;
    this.time = 0;
    this.build();
  }

  addPlatform(x, y, z, w, d, role = 'path') {
    const box = { x0: x - w / 2, x1: x + w / 2, y0: y - 6, y1: y, z0: z - d / 2, z1: z + d / 2, solid: true };
    const p = { x, y, z, w, d, role, box, shake: 0 };
    this.platforms.push(p);
    this.boxes.push(box);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), mat(this.def.grass));
    top.position.set(x, y - 0.25, z); top.receiveShadow = true; top.castShadow = !this.lowPower;
    this.group.add(top);
    const h = 4 + Math.min(w, d) * 0.5;
    const under = new THREE.Mesh(new THREE.ConeGeometry(0.7071, 1, 4), mat(this.def.earth));
    under.rotation.set(Math.PI, Math.PI / 4, 0);
    under.scale.set(w * 0.98, h, d * 0.98);
    under.position.set(x, y - 0.5 - h / 2, z); under.castShadow = !this.lowPower;
    this.group.add(under);
    p.top = top; p.under = under; p.underHeight = h;
    return p;
  }

  // Terreno pieno per le mappe-arena: niente isole sospese, solo terra sotto i piedi.
  addGround(x, y, z, w, d) {
    const box = { x0: x - w / 2, x1: x + w / 2, y0: y - 5, y1: y, z0: z - d / 2, z1: z + d / 2, solid: true };
    const p = { x, y, z, w, d, role: 'ground', box, shake: 0, props: [] };
    this.platforms.push(p); this.boxes.push(box);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 5, d), mat(this.def.earth));
    slab.position.set(x, y - 2.5, z); slab.receiveShadow = true;
    this.group.add(slab);
    p.top = slab; p.under = slab; p.underHeight = 5;
    return p;
  }

  free(x, z, w, d, margin = 2.5) {
    return !this.platforms.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 + margin && Math.abs(q.z - z) < (q.d + d) / 2 + margin);
  }

  build() {
    const def = this.def; const rng = mulberry32(def.seed);
    // L'arena delle ondate non ha isole né boss: un piano solo, muri e cancelli.
    if (this.ringArena) {
      this.buildRingArena(rng);
      this.waterY = null;
      this.killY = -18;
      return;
    }
    if (this.waveArena) {
      this.buildWaveArena(rng);
      this.waterY = null;
      this.killY = -14;
      this.updateWaveGates(1);
      return;
    }
    if (this.bossMap) this.buildBossMap(rng); else this.buildIslands(rng);
    const lowestY = Math.min(...this.platforms.map((p) => p.y));
    this.waterY = def.water ? lowestY - 2 : null;
    this.killY = lowestY - (def.water ? 4 : 16);
    this.setupPlatformRules(rng);
    this.setupHazards();
    this.setupTraps(rng);
    // Prima di decorare si sa dove finiranno amplificatore, trampolini, porta,
    // amici, portale e trappole: i prop non devono coprire nessuno di questi.
    this.planProps();
    this.decorate(rng);
    this.buildPropColliders();
  }

  buildIslands(rng) {
    const def = this.def;
    let cur = this.addPlatform(0, 0, 0, 16, 16, 'start');
    this.start = new THREE.Vector3(0, 0.05, 0);
    let last = DIRS[Math.floor(rng() * 4)];
    this.path = [cur];
    const place = (from, w, d, gap, dy, avoid) => {
      for (let a = 0; a < 14; a++) {
        let dir = a === 0 ? last : DIRS[Math.floor(rng() * 4)];
        if (avoid && dir[0] === -avoid[0] && dir[1] === -avoid[1]) continue;
        let nx = from.x + dir[0] * (from.w / 2 + gap + w / 2);
        let nz = from.z + dir[1] * (from.d / 2 + gap + d / 2);
        const j = (rng() - 0.5) * Math.min(dir[0] ? from.d : from.w, dir[0] ? d : w) * 0.5;
        if (dir[0]) nz += j; else nx += j;
        if (this.free(nx, nz, w, d)) return { nx, nz, dir };
      }
      return null;
    };
    for (let i = 0; i < def.islands; i++) {
      const w = 5 + rng() * 5, d = 5 + rng() * 5, gap = 2.5 + rng() * 2.2;
      const r = rng(); let dy = r < 0.2 ? -1.2 : r < 0.55 ? 0 : r < 0.85 ? 0.9 : 1.6;
      if (cur.y + dy > 16 || cur.y + dy < -8) dy = 0;
      const s = place(cur, w, d, gap, dy, last);
      if (!s) break;
      last = s.dir;
      cur = this.addPlatform(s.nx, cur.y + dy, s.nz, w, d, 'path');
      this.path.push(cur);
    }
    let a = null;
    for (const gap of [4, 3.5, 3]) { a = place(cur, 24, 24, gap, 0, last); if (a) break; }
    if (!a) { a = { nx: cur.x + last[0] * 24, nz: cur.z + last[1] * 24 }; }
    this.arena = this.addPlatform(a.nx, cur.y, a.nz, 24, 24, 'arena');
    // Dalla zona 9 una linea laterale, dalla zona 10 due: il sentiero non è più
    // una fila unica di isole ma una catena con deviazioni che rientrano.
    const blockIndex = Number.isInteger(def.blockIndex) ? def.blockIndex : -1;
    const sideRoutes = blockIndex >= 9 ? 2 : blockIndex === 8 ? 1 : 0;
    this.sideSpots = sideRoutes ? this.buildSideRoutes(rng, sideRoutes) : [];
    this.friendSpots = [];
    const sidePool = [...this.sideSpots];
    const n = def.friends.length;
    for (let k = 0; k < n; k++) {
      const detour = sidePool.shift();
      if (detour) { this.friendSpots.push(new THREE.Vector3(detour.x, detour.y, detour.z)); continue; }
      const idx = Math.max(2, Math.floor(((k + 1) * (this.path.length - 1)) / (n + 1)));
      const base = this.path[Math.min(idx, this.path.length - 1)];
      let placed = null;
      for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const w = 5.5, d = 5.5, gap = 3.6;
        const nx = base.x + dir[0] * (base.w / 2 + gap + w / 2), nz = base.z + dir[1] * (base.d / 2 + gap + d / 2);
        if (this.free(nx, nz, w, d, 1.2)) { placed = this.addPlatform(nx, base.y + 2.4, nz, w, d, 'branch'); break; }
      }
      this.friendSpots.push(placed ? new THREE.Vector3(placed.x, placed.y, placed.z) : new THREE.Vector3(base.x, base.y, base.z + 1));
    }
    const midIdx = Math.floor(this.path.length / 2);
    const mid = this.path[midIdx];
    this.checkpointSpot = new THREE.Vector3(mid.x + mid.w / 2 - 1, mid.y, mid.z);
  }

  /**
   * Deviazioni laterali delle zone alte: un ramo di isole parallelo al tratto
   * principale, spostato di lato di otto-dieci unità e rialzato di poco. Si
   * stacca da un'isola e rientra qualche isola più avanti, perché i due capi
   * restano a un salto dalla catena. Il seme decide lato, lunghezza del tratto,
   * distanza e dosso di quota; se lo spazio è occupato il ramo si stringe e,
   * se nemmeno così passa, viene ritirato per non lasciare isole orfane.
   */
  buildSideRoutes(rng, count = 1) {
    const route = this.path;
    const added = [];
    for (let r = 0; r < count; r++) {
      let placed = null;
      // Quattro tentativi: se il lato scelto è occupato dalle isole vicine si
      // cambia tratto di partenza, lato e distanza invece di rinunciare subito.
      for (let attempt = 0; attempt < 4 && !placed; attempt++) {
        const span = 2 + Math.floor(rng() * 2);
        const last = route.length - 2;
        if (last < span + 1) break;
        const fromIndex = 1 + Math.floor(rng() * Math.max(1, last - span));
        const toIndex = Math.min(last, fromIndex + span);
        const from = route[fromIndex], to = route[toIndex];
        if (!from || !to || from === to) continue;
        const dx = to.x - from.x, dz = to.z - from.z;
        const length = Math.hypot(dx, dz) || 1;
        const side = rng() < 0.5 ? -1 : 1;
        const px = (dz / length) * side, pz = (-dx / length) * side;
        const distance = 7.5 + rng() * 3.5;
        const bump = 0.6 + rng() * 0.9;
        for (const shrink of [1, 0.78, 0.58]) {
          const lane = [];
          let blocked = false;
          for (let index = fromIndex; index <= toIndex; index++) {
            const base = route[index];
            if (!base) { blocked = true; break; }
            const t = (index - fromIndex) / Math.max(1, toIndex - fromIndex);
            const w = Math.max(4.6, base.w * 0.82), d = Math.max(4.6, base.d * 0.82);
            const x = base.x + px * distance * shrink;
            const z = base.z + pz * distance * shrink;
            const y = base.y + bump * (0.5 + 0.5 * Math.sin(Math.PI * t));
            if (!this.free(x, z, w, d, 0.9)) { blocked = true; break; }
            lane.push(this.addPlatform(x, y, z, w, d, 'branch'));
          }
          if (!blocked && lane.length) { placed = lane; break; }
          for (const platform of lane) this.removePlatform(platform);
        }
      }
      if (!placed) continue;
      for (const platform of placed) { route.push(platform); added.push(platform); }
    }
    return added;
  }

  /** Toglie una piattaforma appena creata: serve ai rami laterali ritirati. */
  removePlatform(platform) {
    const index = this.platforms.indexOf(platform);
    if (index >= 0) this.platforms.splice(index, 1);
    const boxIndex = this.boxes.indexOf(platform.box);
    if (boxIndex >= 0) this.boxes.splice(boxIndex, 1);
    this.group.remove(platform.top);
    this.group.remove(platform.under);
  }

  /**
   * Mappa dei boss: la forma viene da `arena-layout.js`, scelta per (zona,
   * tappa). Ogni tappa ha una struttura sua (scalinata, zigzag, ponte, pietre,
   * fortezza, anfiteatro, fossato, terrazze) e il seme decide solo le misure
   * dentro quella struttura: le cinque tappe del torneo non sono più la stessa
   * piazza ridipinta. Il piano garantisce già i vincoli di percorrenza (salto
   * massimo 1,7 in alto e 4,2 di buco), quindi qui non si ricalcola niente.
   */
  buildBossMap(rng) {
    const def = this.def;
    const layoutId = layoutIdFor(def);
    const plan = buildArenaPlan(layoutId, rng, def);
    this.layoutId = layoutId;
    this.layoutPlan = plan;
    const built = [];
    // La partenza resta la prima piattaforma: i landmark si appoggiano a quella.
    plan.platforms.forEach((spec, index) => {
      const platform = this.addPlatform(spec.x, spec.y, spec.z, spec.w, spec.d, spec.role);
      built.push(platform);
      if (spec.role === 'start') this.start = new THREE.Vector3(spec.x, spec.y + 0.05, spec.z);
      // Il terreno pieno entra subito dopo la partenza: resta il paracadute
      // delle mappe senz'acqua e non sposta gli indici delle altre.
      if (index === 0 && !def.water) this.addGround(0, -0.3, 26, 108, 108);
    });
    this.arena = built[plan.arenaIndex];
    this.path = plan.spine.map((index) => built[index]);
    // I prigionieri stanno sulle cornici più alte: cambiano posto, quota e lato
    // a ogni tappa, e il piano garantisce che siano almeno 0,9 sopra la piazza.
    const pool = plan.friendIndexes.map((index) => built[index]);
    const fallback = this.path[this.path.length - 1];
    this.friendSpots = [];
    for (let i = 0; i < Math.max(1, def.friends.length); i++) {
      const host = pool.length ? pool[i % pool.length] : fallback;
      this.friendSpots.push(new THREE.Vector3(host.x, host.y, host.z));
    }
    // Il checkpoint non sta più sulla partenza. Prima l'amplificatore nasceva a
    // due passi dallo spawn e serviva a niente: o si cadeva prima di trovarlo, o
    // lo si trovava subito e comunque si ricominciava da dove si era partiti.
    // Ora sta sull'ultimo tratto prima della piazza, cioè dove si arriva sudati e
    // da dove si entra nel combattimento: chi cade contro il boss riparte da lì.
    // Il risveglio del checkpoint è a 1,5 in avanti in z, quindi l'amplificatore
    // resta al centro della piastra (larga almeno sei) e non sul bordo.
    const arenaSpine = plan.spine.indexOf(plan.arenaIndex);
    const porch = built[plan.spine[Math.max(0, arenaSpine - 1)]] || built[0];
    const lean = porch.w >= 9 ? (rng() < 0.5 ? -1 : 1) * (0.8 + rng() * 0.6) : 0;
    this.checkpointSpot = new THREE.Vector3(porch.x + lean, porch.y, porch.z);
    this.arenaDressing(rng);
  }

  /**
   * Ring del torneo: il ring rialzato in mezzo a una piazza, quattro pali agli
   * angoli, due giri di corda e le tribune sui due lati lunghi. Nessun muro e
   * nessuna cella: la gabbia dei sette si combatte a viso aperto, un boss alla
   * volta, e chi esce dal ring scende di un gradino e risale con un salto.
   */
  buildRingArena(rng) {
    const def = this.def;
    const half = 17;
    const gold = def.accent || 0xd8b23a;
    const ringFloor = def.ring || 0xe8dfc8;
    const plazaFloor = def.plaza || 0x93a08a;

    // Il lastricato della piazza e la pedana: due lastre, una sopra l'altra.
    const plaza = this.addGround(0, -1.1, 0, 74, 74);
    plaza.top.material = mat(plazaFloor);
    const ring = this.addGround(0, 0, 0, half * 2, half * 2);
    ring.top.material = mat(ringFloor);
    this.arena = ring;
    this.start = new THREE.Vector3(0, 0.05, half - 4);
    this.path = [ring];
    this.walls = [];
    this.gates = [];
    this.waveMap = null;
    this.spawnPoints = [];
    this.friendSpots = [];
    this.checkpointSpot = this.start.clone();

    const box = (width, height, depth, color, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat(color));
      mesh.position.set(x, y, z);
      if (!this.lowPower) mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };
    const pole = (radius, height, color, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.15, height, 8), mat(color));
      mesh.position.set(x, y, z);
      if (!this.lowPower) mesh.castShadow = true;
      this.group.add(mesh);
      return mesh;
    };

    // Cornice dorata del ring e piastrelle della pedana.
    const edge = 0.9;
    for (const side of [-1, 1]) {
      box(half * 2, 0.14, edge, gold, 0, 0.07, side * (half - edge / 2));
      box(edge, 0.14, half * 2, gold, side * (half - edge / 2), 0.07, 0);
    }
    const tileSpan = (half * 2 - 2) / 7;
    for (let i = -3; i <= 3; i++) {
      box(half * 2 - 2, 0.05, 0.16, 0xb0a48c, 0, 0.03, i * tileSpan);
      box(0.16, 0.05, half * 2 - 2, 0xb0a48c, i * tileSpan, 0.03, 0);
    }
    // Stemma al centro, dove entra il boss.
    const disc = (radius, color, y) => {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 28), mat(color));
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, y, 0);
      this.group.add(mesh);
      return mesh;
    };
    disc(5.6, gold, 0.05); disc(4.4, ringFloor, 0.06); disc(1.7, 0xc84a5a, 0.07);

    // Pali e corde. Le corde adesso sono solide: il ring è chiuso e chi arriva
    // al bordo sbatte invece di scivolare giù nella piazza. I collider sono
    // invisibili e alti come i pali, altrimenti si passerebbe sotto le corde
    // con un salto basso.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pole(0.28, 2.6, gold, sx * (half - 1), 1.3, sz * (half - 1));
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), mat(gold));
        cap.position.set(sx * (half - 1), 2.72, sz * (half - 1));
        this.group.add(cap);
      }
    }
    for (const height of [0.8, 1.5]) {
      const color = height > 1 ? 0xeeeeee : 0xc84a5a;
      for (const side of [-1, 1]) {
        const along = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, (half - 1) * 2, 6), mat(color));
        along.rotation.z = Math.PI / 2; along.position.set(0, height, side * (half - 1));
        this.group.add(along);
        const across = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, (half - 1) * 2, 6), mat(color));
        across.rotation.x = Math.PI / 2; across.position.set(side * (half - 1), height, 0);
        this.group.add(across);
      }
    }

    // Quattro lati di corda più i pali: un box per lato, alto come i pali.
    const railHeight = 2.6, railThick = 0.6, railSpan = (half - 1) * 2 + 0.8;
    for (const side of [-1, 1]) {
      this.addRingRail(0, side * (half - 1), railSpan, railThick, railHeight);
      this.addRingRail(side * (half - 1), 0, railThick, railSpan, railHeight);
    }
    // Panche dei giudici fuori dal quadrato: si vedono e non si attraversano.
    // Stanno di fianco, non davanti alla pedana, per non coprire l'ingresso.
    for (const side of [-1, 1]) {
      box(9, 0.7, 1.6, def.earth || 0xb0a48c, side * 20.5, -0.4, side * 11);
      this.boxes.push({ x0: side * 20.5 - 4.5, x1: side * 20.5 + 4.5, z0: side * 11 - 0.8, z1: side * 11 + 0.8, y0: -1.2, y1: -0.05, solid: true, bench: true });
    }

    // Tribuna: tre gradoni per lato, solidi, con il pubblico in piedi sopra.
    // I gradoni entrano in `boxes` perché chi scavalca le corde non deve
    // infilarsi dentro la folla: si ferma sul primo gradone.
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        const z = side * (24 + row * 3.4);
        const stepTop = -0.7 + row * 0.9;
        const stepBottom = -3;
        const height = stepTop - stepBottom;
        box(48, height, 3.4, plazaFloor, 0, stepBottom + height / 2, z);
        this.boxes.push({ x0: -24, x1: 24, z0: z - 1.7, z1: z + 1.7, y0: stepBottom, y1: stepTop, solid: true, stand: true });
        for (let seatIndex = 0; seatIndex < 12; seatIndex++) {
          const x = -19.8 + seatIndex * 3.6 + (rng() - 0.5) * 1.2;
          this.buildFan(rng, x, stepTop, z + side * 0.2, side > 0 ? Math.PI : 0);
        }
      }
    }

    // Aste con lo stendardo ai lati della piazza: chiudono la scena senza
    // mettersi in mezzo al combattimento.
    const banners = [0xc84a5a, 0x2a5ac8, 0xe8c04a, 0x4aa86a];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.3;
      const x = Math.cos(angle) * 30, z = Math.sin(angle) * 30;
      pole(0.16, 4.4, def.earth || 0xb0a48c, x, 1.1, z);
      const flag = box(1.6, 1, 0.12, banners[i % banners.length], x + 0.85, 2.9, z);
      flag.rotation.y = angle + Math.PI / 2;
    }

    // Coriandoli: la stessa neve di petali delle altre zone, senza aggiungere
    // un impianto suo. Sul ring un po' di roba che cade serve a dire che è una
    // festa, non un cortile.
    this.buildWeather(rng);
  }

  /**
   * Una corda solida del ring: box invisibile, alto come i pali, che ferma
   * giocatore, boss e nemici. Non entra in `walls` perché non è un muro da
   * ondate: è il bordo del quadrato, e le ondate non c'entrano.
   */
  addRingRail(cx, cz, w, d, height) {
    const box = {
      x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2,
      y0: -0.4, y1: height, solid: true, rail: true,
    };
    this.boxes.push(box);
    return box;
  }

  /**
   * Uno spettatore in piedi sul gradone: gambe, torso, testa, due braccia
   * snodate. La razza cambia testa, pelle e proporzioni, non il numero di pezzi,
   * così l'animazione è una regola sola per tutta la folla. Il modello è basso
   * di proposito: da lontano conta la sagoma, non il dettaglio.
   */
  buildFan(rng, x, y, z, faceY) {
    const group = new THREE.Group();
    const race = FAN_RACES[Math.floor(rng() * FAN_RACES.length) % FAN_RACES.length];
    const shirt = FAN_SHIRTS[Math.floor(rng() * FAN_SHIRTS.length) % FAN_SHIRTS.length];
    const pants = FAN_PANTS[Math.floor(rng() * FAN_PANTS.length) % FAN_PANTS.length];
    const put = (geometry, color, px, py, pz, parent = group) => {
      const mesh = new THREE.Mesh(geometry, mat(color));
      mesh.position.set(px, py, pz);
      if (!this.lowPower && parent === group) mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };
    // Gambe unite in un blocco: due gambe separate sarebbero dodici triangoli
    // in più per spettatore e non si vedono dalla pista.
    put(new THREE.BoxGeometry(0.3, 0.36, 0.2), pants, 0, 0.18, 0);
    const torso = put(new THREE.BoxGeometry(0.4, 0.44, 0.24), shirt, 0, 0.58, 0);
    if (race.stoop) torso.rotation.x = 0.16;
    // Braccia: gruppi snodati alla spalla, così alzare le braccia è una
    // rotazione e non una sostituzione di modello.
    const arm = (sx) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.25, 0.74, 0);
      group.add(pivot);
      put(new THREE.BoxGeometry(0.11, 0.34, 0.11), shirt, 0, -0.15, 0, pivot);
      put(new THREE.SphereGeometry(0.065, 6, 4), race.skin, 0, -0.33, 0, pivot);
      return pivot;
    };
    const armL = arm(-1), armR = arm(1);
    const headY = race.tall ? 0.96 : 0.9;
    const head = put(new THREE.SphereGeometry(0.165, 8, 6), race.skin, 0, headY, 0);
    head.scale.set(1, race.tall ? 1.05 : 1, 1);
    if (race.metal) {
      // Robot: testa a scatola, visiera accesa e antenna corta.
      head.visible = false;
      put(new THREE.BoxGeometry(0.3, 0.26, 0.26), 0xb8c0cc, 0, headY, 0);
      put(new THREE.BoxGeometry(0.22, 0.06, 0.03), 0x6ae0ff, 0, headY + 0.02, 0.135);
      put(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 4), 0x8a94a4, 0, headY + 0.2, 0);
    } else if (race.antennae) {
      for (const sx of [-1, 1]) {
        put(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 4), race.skin, sx * 0.07, headY + 0.2, 0).rotation.z = sx * 0.24;
        put(new THREE.SphereGeometry(0.035, 5, 4), 0x2a4a2a, sx * 0.1, headY + 0.31, 0);
      }
    } else if (race.horns) {
      for (const sx of [-1, 1]) {
        put(new THREE.ConeGeometry(0.05, 0.18, 5), 0xf0e0c8, sx * 0.11, headY + 0.16, 0).rotation.z = sx * 0.35;
      }
    } else if (race.ears) {
      for (const sx of [-1, 1]) {
        put(new THREE.ConeGeometry(0.07, 0.14, 5), race.skin, sx * 0.11, headY + 0.12, 0).rotation.z = sx * 0.3;
      }
      put(new THREE.BoxGeometry(0.15, 0.11, 0.1), 0xe0c8a8, 0, headY - 0.05, 0.14);
    } else if (race.grey) {
      put(new THREE.BoxGeometry(0.24, 0.09, 0.22), 0xe8e8e8, 0, headY + 0.14, 0);
    } else if (race.hair != null) {
      const hair = put(new THREE.SphereGeometry(0.175, 8, 6), race.hair, 0, headY + 0.04, -0.01);
      hair.scale.set(1, 0.7, 1);
    }
    if (race.oneEye) {
      put(new THREE.SphereGeometry(0.085, 8, 6), 0xffd23a, 0, headY, 0.14);
      put(new THREE.SphereGeometry(0.035, 6, 4), 0x181018, 0, headY, 0.21);
    }
    group.scale.setScalar((race.small ? 0.78 : race.tall ? 1.16 : 1) * (0.94 + rng() * 0.12));
    group.position.set(x, y, z);
    group.rotation.y = faceY;
    this.group.add(group);
    if (!this.crowd) this.crowd = [];
    this.crowd.push({
      group, baseY: y, face: faceY, armL, armR,
      phase: rng() * Math.PI * 2, speed: 1.4 + rng() * 1.8,
      rand: rng(), next: 1 + rng() * 5, cheer: 0,
    });
  }

  /**
   * Animazione della folla: ondeggio continuo, braccia che si alzano quando il
   * pubblico si scalda, salti corti sul posto. `cheerCrowd` accende tutti
   * insieme (un colpo andato a segno, il boss che cade), il resto è gente che
   * si scalda per conto suo, con tempi diversi, altrimenti la folla sembra un
   * unico corpo che pulsa.
   */
  updateCrowd(dt) {
    const crowd = this.crowd;
    if (!crowd || !crowd.length) return;
    const t = this.time;
    let all = this.crowdCheer || 0;
    if (all > 0) { all = Math.max(0, all - dt * 0.6); this.crowdCheer = all; }
    for (const fan of crowd) {
      let hype = all;
      if (fan.cheer > 0) {
        fan.cheer = Math.max(0, fan.cheer - dt);
        hype = Math.max(hype, Math.min(1, fan.cheer * 1.6));
      } else {
        fan.next -= dt;
        if (fan.next <= 0) { fan.cheer = 0.5 + fan.rand * 0.9; fan.next = 2.4 + fan.rand * 7; }
      }
      const wave = Math.sin(t * fan.speed + fan.phase);
      const bounce = Math.abs(Math.sin(t * fan.speed * 2.6 + fan.phase));
      fan.group.position.y = fan.baseY + wave * 0.015 + bounce * hype * 0.14;
      fan.group.rotation.y = fan.face + wave * 0.09;
      const lift = 0.12 + hype * 2.15;
      fan.armL.rotation.x = -lift * (0.9 + Math.max(0, wave) * 0.2);
      fan.armR.rotation.x = -lift * (0.9 + Math.max(0, -wave) * 0.2);
      fan.armL.rotation.z = 0.12 + hype * 0.25;
      fan.armR.rotation.z = -0.12 - hype * 0.25;
    }
  }

  /** Il pubblico esulta: si somma all'onda e scende da sola in un secondo. */
  cheerCrowd(amount = 1) {
    this.crowdCheer = Math.min(1, (this.crowdCheer || 0) + amount);
  }

  /**
   * Arena delle ondate: quattro stanze disegnate a mano, non labirinti.
   *
   * La pianta arriva da src/wave-map.js: quel modulo decide dove stanno i muri,
   * le finestre, i mobili e i cancelli, e qui si costruiscono soltanto mesh e
   * collider. La stanza 1 è sempre aperta; la 2, la 3 e la 4 si aprono con le
   * ondate (updateWaveGates). Muri, davanzali e mobili entrano in `boxes`,
   * quindi valgono per il giocatore e per gli alleati, e in `walls`, quindi
   * valgono anche per i nemici (blockedAt).
   */
  buildWaveArena() {
    const plan = this.waveMap = buildWaveMap();
    const ground = this.addGround(0, 0, 0, 68, 68);
    this.arena = ground;
    this.path = [];
    this.friendSpots = [];
    this.wallHeight = WAVE_WALL_HEIGHT;
    this.start = new THREE.Vector3(plan.start.x, plan.start.y, plan.start.z);
    this.checkpointSpot = this.start.clone();
    for (const floor of plan.floors) this.addWaveFloor(floor);
    for (const wall of plan.walls) this.addWaveWall(wall);
    for (const sill of plan.sills) this.addWaveSill(sill);
    for (const piece of plan.cover) this.addWaveCover(piece);
    for (const lamp of plan.lamps) this.addWaveLamp(lamp);
    for (const gate of plan.gates) {
      this.gates.push(this.addWaveGate({
        zone: gate.zone, axis: gate.axis, at: new THREE.Vector3(gate.x, 0, gate.z),
      }));
    }
    this.spawnPoints = plan.spawns.map((spot) => ({ x: spot.x, y: spot.y, z: spot.z, zone: spot.zone }));
    this.spawnPoints.sort((a, b) => a.zone - b.zone || a.x - b.x || a.z - b.z);
  }

  /** Un muro dell'arena: collisione, modello, fascia chiara in cima. */
  addWaveWall({ x, z, w, d, height = this.wallHeight, kind = 'wall' }) {
    const box = {
      x0: x - w / 2, x1: x + w / 2, y0: 0, y1: height,
      z0: z - d / 2, z1: z + d / 2, solid: true, wall: true, kind,
    };
    this.boxes.push(box); this.walls.push(box);
    const shell = kind === 'shell';
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), mat(shell ? 0x241c2c : 0x322841));
    mesh.position.set(x, height / 2, z);
    mesh.castShadow = !this.lowPower; mesh.receiveShadow = true;
    this.group.add(mesh);
    // Fascia chiara in cima: dalla vista dall'alto il muro si legge subito.
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), mat(shell ? 0x6a5a7a : 0x7a6a90));
    cap.position.set(x, height + 0.07, z);
    this.group.add(cap);
    box.mesh = mesh; box.cap = cap;
    return box;
  }

  /**
   * Finestra: l'apertura nel muro resta chiusa in basso dal davanzale, che è
   * solido. Le assi inchiodate e l'architrave dicono a colpo d'occhio che di lì
   * non si passa, e il nemico che compare sta un passo dentro la stanza.
   */
  addWaveSill(sill) {
    // L'ingombro è alto fino alle assi: il davanzale da solo sarebbe un
    // gradino e dalla finestra si uscirebbe dall'arena.
    const top = sill.block || sill.height;
    const box = {
      x0: sill.x - sill.w / 2, x1: sill.x + sill.w / 2, y0: 0, y1: top,
      z0: sill.z - sill.d / 2, z1: sill.z + sill.d / 2, solid: true, wall: true,
      kind: 'sill', window: true,
    };
    this.boxes.push(box); this.walls.push(box);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sill.w, sill.height, sill.d), mat(0x3a3148));
    mesh.position.set(sill.x, sill.height / 2, sill.z);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    // Le assi inchiodate riempiono l'apertura dal davanzale in su: quello che
    // si vede è quello che ferma il gatto.
    const alongX = sill.w > sill.d;
    const boards = 4;
    const span = top - sill.height;
    for (let i = 0; i < boards; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(
        alongX ? sill.w * 0.96 : 0.2, span / boards * 0.82, alongX ? 0.2 : sill.d * 0.96,
      ), mat(0x9a7a4a));
      plank.position.set(sill.x, sill.height + span * (i + 0.5) / boards, sill.z);
      if (alongX) plank.rotation.z = (i - boards / 2) * 0.05; else plank.rotation.x = (i - boards / 2) * 0.05;
      this.group.add(plank);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(
      alongX ? sill.w : sill.d, 0.8, alongX ? sill.d : sill.w,
    ), mat(0x241c2c));
    lintel.position.set(sill.x, (sill.wallHeight || WAVE_WALL_HEIGHT) - 0.4, sill.z);
    this.group.add(lintel);
    box.mesh = mesh;
    return box;
  }

  /**
   * Mobilio solido. Sotto 1,2 è copertura: il gatto ci salta sopra, i nemici
   * restano fuori perché blockedAt li ferma al bordo. Sopra 2 non si sale.
   */
  addWaveCover(piece) {
    const box = {
      x0: piece.x0, x1: piece.x1, y0: 0, y1: piece.height,
      z0: piece.z0, z1: piece.z1, solid: true, wall: true, cover: true, kind: piece.kind,
    };
    this.boxes.push(box); this.walls.push(box);
    const palette = {
      crate: 0x8a6a3a, bench: 0x6a4a30, machine: 0x4a5a6a, pillar: 0x3a3344,
      shelf: 0x5a4a3a, boiler: 0x5a3a3a, pipe: 0x6a5560,
    };
    const body = new THREE.Mesh(new THREE.BoxGeometry(piece.w, piece.height, piece.d), mat(palette[piece.kind] || 0x5a4a3a));
    body.position.set(piece.x, piece.height / 2, piece.z);
    body.castShadow = !this.lowPower; body.receiveShadow = true;
    this.group.add(body);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(piece.w + 0.08, 0.1, piece.d + 0.08), mat(0x2a2334));
    cap.position.set(piece.x, piece.height - 0.05, piece.z);
    this.group.add(cap);
    box.mesh = body;
    return box;
  }

  /** Piantana colorata di una stanza: solo colore, nessun collider. */
  addWaveFloor({ x, z, w, d, tone, lift = 0 }) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), mat(tone));
    slab.position.set(x, 0.02 + lift, z);
    slab.receiveShadow = true;
    this.group.add(slab);
    return slab;
  }

  /** Lampada a muro: palo e lampadina, decorazione dell'arena. */
  addWaveLamp({ x, z, y }) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, y, 0.16), mat(0x2a2334));
    pole.position.set(x, y / 2, z);
    this.group.add(pole);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), new THREE.MeshBasicMaterial({ color: 0xffe6a0 }));
    bulb.position.set(x, y, z);
    this.group.add(bulb);
    return bulb;
  }

  /** Cancello di zona: occupa una porta vera, quindi si apre e si vede. */
  addWaveGate({ zone, axis, at }) {
    const width = 6.4, thick = 1.2, height = 3.4;
    const w = axis === 'z' ? thick : width;
    const d = axis === 'z' ? width : thick;
    const box = { x0: at.x - w / 2, x1: at.x + w / 2, y0: 0, y1: height, z0: at.z - d / 2, z1: at.z + d / 2, solid: true, gate: true, zone };
    this.boxes.push(box);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), mat(this.def.grass || 0x4a3a56));
    mesh.position.set(at.x, height / 2, at.z);
    this.group.add(mesh);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), mat(0xffe14a));
    lamp.position.set(at.x, height + 0.3, at.z);
    this.group.add(lamp);
    return { zone, axis, box, mesh, lamp, x: at.x, z: at.z, open: false };
  }

  /** Apre i cancelli delle zone conquistate con le ondate; gli altri restano chiusi. */
  updateWaveGates(unlockedZones = 1) {
    const open = Math.max(1, Math.min(4, Math.floor(Number(unlockedZones) || 1)));
    for (const gate of this.gates || []) {
      const should = gate.zone <= open;
      if (should === gate.open) continue;
      gate.open = should; gate.box.solid = !should;
      gate.mesh.visible = !should; gate.lamp.visible = !should;
    }
    return open;
  }

  /** Vero se il punto è dentro un muro: i nemici delle ondate girano al largo. */
  blockedAt(x, z, y = 0, radius = 0.4) {
    for (const b of this.walls) {
      if (!b.solid || b.y1 < y + 0.9) continue;
      if (x + radius > b.x0 && x - radius < b.x1 && z + radius > b.z0 && z - radius < b.z1) return true;
    }
    return false;
  }

  /** Zona della stanza che contiene il punto (la pianta è in src/wave-map.js). */
  zoneAt(x, z) {
    if (this.waveMap) return this.waveMap.zoneAt(x, z);
    return x < 0 && z < 0 ? 1 : x >= 0 && z < 0 ? 2 : x >= 0 && z >= 0 ? 3 : 4;
  }

  // Colonne e stendardi ai bordi della piazza: decorazione, nessuna collisione.
  // Quante e quanto grandi dipendono dalla struttura dell'arena: un anfiteatro
  // ha il giro pieno di bandiere, una fortezza quattro aste e i due piloni.
  arenaDressing(rng) {
    const p = this.arena;
    const dress = ARENA_DRESSING[this.layoutId] || ARENA_DRESSING.scalinata;
    const ring = Math.max(7.5, Math.min(11.2, Math.min(p.w, p.d) / 2 - 2));
    const banners = [0xc84a5a, 0x2a5ac8, 0xe8c04a, 0x4aa86a];
    const step = (Math.PI * 2) / dress.poles;
    for (let i = 0; i < dress.poles; i++) {
      const ang = i * step + 0.2;
      const dx = Math.cos(ang) * ring, dz = Math.sin(ang) * ring;
      // il varco d'ingresso resta verso lo start
      if (dz < -ring * 0.72 && Math.abs(dx) < 5) continue;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 3.4, 6), mat(this.def.earth));
      pole.position.set(p.x + dx, p.y + 1.7, p.z + dz);
      this.group.add(pole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(dress.flag, dress.flag * 0.6, 0.1), mat(banners[i % banners.length]));
      flag.position.set(p.x + dx + dress.flag * 0.56, p.y + 3, p.z + dz);
      flag.rotation.y = ang + Math.PI / 2;
      this.group.add(flag);
    }
    if (!dress.pylons) return;
    for (const side of [-1, 1]) {
      const gate = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 4.6, 6), mat(this.def.accent || this.def.earth));
      gate.position.set(p.x + side * 4.2, p.y + 2.3, p.z - p.d / 2 + 0.6);
      this.group.add(gate);
    }
  }

  setupPlatformRules(rng) {
    // Nelle mappe-arena il percorso è corto: niente crolli o onde sull'ingresso.
    if (this.bossMap) return;
    const rules = this.def.rules || {};
    const hosts = this.actorHosts();
    this.platforms.forEach((p, index) => {
      if (p.role !== 'path') return;
      if (rules.movingPlatforms && index % 2 === 1) {
        p.motion = {
          axis: rng() < 0.5 ? 'x' : 'z',
          amplitude: 0.55 + rng() * 0.35,
          speed: 0.55 + rng() * 0.45,
          phase: rng() * Math.PI * 2,
          yAmplitude: 0.12 + rng() * 0.12,
        };
        p.baseX = p.x; p.baseY = p.y; p.baseZ = p.z;
        this.moving.push(p);
      }
      if (rules.crumblingPlatforms && index % 3 !== 0 && !hosts.has(p)) {
        p.crumble = { state: 'idle', timer: 0, respawn: 0 };
        this.crumbling.push(p);
      }
    });
    this.setupLifts(rng, hosts);
  }

  // Piattaforme che si alzano e si abbassano lungo il percorso.
  setupLifts(rng, hosts) {
    if (this.bossMap) return;
    const rules = this.def.rules || {};
    const wanted = Math.max(0, Math.min(2, Math.floor(rules.lifts ?? 2)));
    if (!wanted) return;
    const candidates = this.path.filter((p, index) => index > 0 && p.role === 'path' && !p.crumble && !p.motion && !hosts.has(p));
    const picked = [];
    for (let i = 0; i < wanted && candidates.length; i++) {
      const slot = Math.min(candidates.length - 1, Math.floor(((i + 0.55) / wanted) * candidates.length));
      let pick = candidates.find((p, index) => index >= slot && !picked.includes(p));
      if (!pick) pick = candidates.find((p) => !picked.includes(p));
      if (!pick) break;
      picked.push(pick);
      pick.motion = {
        axis: 'y', amplitude: 0,
        yAmplitude: 0.9 + rng() * 0.55,
        speed: 0.5 + rng() * 0.25,
        phase: rng() * Math.PI * 2,
      };
      pick.baseX = pick.x; pick.baseY = pick.y; pick.baseZ = pick.z;
      pick.lift = true;
      this.lifts.push(pick);
      this.moving.push(pick);
    }
  }

  actorHosts() {
    const hosts = new Set();
    // La quota conta: senza il controllo su y il primo ingombro che contiene il
    // punto è sempre il terreno pieno delle mappe-arena, quindi il tratto vero
    // (quello del checkpoint o di un prigioniero) restava libero e ci finivano
    // trappole e crolli.
    const find = (x, z, y = null) => this.platforms.find((p) => Math.abs(x - p.x) <= p.w / 2
      && Math.abs(z - p.z) <= p.d / 2
      && (y === null || Math.abs(y - p.y) < 0.5));
    for (const spot of this.friendSpots || []) {
      const host = find(spot.x, spot.z, spot.y);
      if (host) hosts.add(host);
    }
    if (this.checkpointSpot) {
      const cp = find(this.checkpointSpot.x, this.checkpointSpot.z, this.checkpointSpot.y);
      if (cp) hosts.add(cp);
    }
    return hosts;
  }

  // Trappole evitabili: chiazze di sbobbalatte e trappole per topi.
  setupTraps(rng) {
    const def = this.def;
    const kinds = Array.isArray(def.traps) ? def.traps : [];
    if (!kinds.length) return;
    const wanted = Math.max(1, Math.min(2, Math.floor(def.trapCount ?? 2)));
    const hosts = this.actorHosts();
    const candidates = this.path.filter((p, index) => index > 0 && p.role === 'path' && !p.crumble && !p.motion && !hosts.has(p));
    const used = new Set();
    for (let i = 0; i < wanted && candidates.length; i++) {
      const slot = Math.min(candidates.length - 1, Math.floor(((i + 0.5) / wanted) * candidates.length));
      let host = candidates.find((p, index) => index >= slot && !used.has(p));
      if (!host) host = candidates.find((p) => !used.has(p));
      if (!host) break;
      used.add(host);
      const kind = kinds[Math.floor(rng() * kinds.length)] || 'latte';
      const side = rng() < 0.5 ? -1 : 1;
      // La trappola sta di lato e si rimpicciolisce sulle isole strette:
      // il centro del passaggio resta libero.
      const radius = Math.max(0.7, Math.min(kind === 'topo' ? 1.15 : 1.5, host.w * 0.22, host.d * 0.28));
      const edge = radius + 0.35;
      const x = host.x + side * Math.max(0.6, host.w / 2 - edge);
      const z = host.z + (rng() - 0.5) * Math.max(0.4, host.d - edge * 2);
      const trap = this.buildTrap(kind, host, x, z, radius);
      // La trappola per topi ha la bocca verso il proprio +Z, cioe dove cade la
      // sbarra: la si gira verso il centro dell'isola, dove passa il giocatore,
      // cosi la cerniera resta sul bordo.
      if (kind === 'topo') trap.group.rotation.y = -side * Math.PI / 2;
      this.traps.push(trap);
    }
  }

  buildTrap(kind, platform, x, z, size = 0) {
    const radius = size > 0 ? size : kind === 'topo' ? 1.15 : 1.5;
    const group = new THREE.Group();
    group.position.set(x, platform.y, z);
    if (kind === 'topo') {
      // Sulle isole strette il raggio di collisione si riduce: la trappola si
      // rimpicciolisce con lui, così la tavoletta non esce dal cerchio in cui fa
      // danno e resta dentro l'isola.
      group.scale.setScalar(Math.min(1, radius / 1.15));
      const base = new THREE.Mesh(new THREE.BoxGeometry(TRAP_BOARD.width, TRAP_BOARD.height, TRAP_BOARD.length), mat(0x8a5a38));
      base.position.y = TRAP_BOARD.height / 2; base.castShadow = !this.lowPower;
      group.add(base);
      // Sbarra trasversale: l'arco sta nel piano XY (spazza la larghezza) con la
      // cerniera sul fondo, quindi ruotando su X cade verso +Z, dove sta l'esca.
      const wire = new THREE.Mesh(new THREE.TorusGeometry(TRAP_HAMMER_RADIUS, 0.06, 3, 10, Math.PI), mat(0xc4ccd2));
      wire.position.set(0, TRAP_BOARD.height + 0.02, TRAP_HAMMER_PIVOT_Z);
      group.add(wire);
      const bait = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), mat(0xffd23a));
      bait.position.set(0, 0.34, TRAP_BAIT_Z);
      group.add(bait);
      this.group.add(group);
      return { kind, platform, x, y: platform.y, z, r: radius, group, wire, armed: true, timer: 0, anim: 0 };
    }
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(radius, 18), mat(0xf3efdd, { transparent: true, opacity: 0.94 }));
    puddle.rotation.x = -Math.PI / 2; puddle.position.y = 0.03;
    group.add(puddle);
    for (let i = 0; i < 3; i++) {
      const blob = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.4, 10), mat(0xf8f4e6, { transparent: true, opacity: 0.9 }));
      blob.rotation.x = -Math.PI / 2;
      const a = (i / 3) * Math.PI * 2 + 0.4;
      blob.position.set(Math.cos(a) * radius * 0.76, 0.04, Math.sin(a) * radius * 0.76);
      group.add(blob);
    }
    this.group.add(group);
    return { kind: 'latte', platform, x, y: platform.y, z, r: radius, group, armed: true, timer: 0, anim: 0 };
  }

  /**
   * Ostacoli del giorno (src/daily-hazards.js): lastre di ghiaccio sulle isole e
   * muro di fiamme sul bordo, acceso a tempo. Non cambiano la geometria, quindi
   * il validatore dei salti resta valido.
   */
  setupHazards() {
    const rules = this.def.rules || {};
    if (rules.ice === true) {
      for (const p of this.platforms) {
        p.ice = true;
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.4, p.w - 0.12), 0.08, Math.max(0.4, p.d - 0.12)),
          mat(0xcfe8ff, { transparent: true, opacity: 0.62 }),
        );
        slab.position.set(p.x, p.y + 0.04, p.z);
        this.group.add(slab);
        p.iceSlab = slab;
      }
    }
    if (rules.fireWall) {
      const on = Math.max(0.5, Number(rules.fireWall.on) || 3);
      const off = Math.max(0.5, Number(rules.fireWall.off) || 2);
      this.fireWalls = { on, off, timer: on, active: true, cooldown: 0 };
      // Un materiale solo per tutte le isole: additivo, quindi le lingue che si
      // incrociano si sommano e il centro della fiamma brucia più chiaro dei
      // bordi, che è quello che fa un fuoco vero. La trasparenza si muove una
      // volta sola invece di una per lingua.
      this.fireMaterial = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: FIRE_LOOK.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      let seed = 1;
      for (const p of this.platforms) {
        if (p.role !== 'path') continue;
        const tongues = flameTongues(p, { seed: seed * 1009 });
        seed += 1;
        const { positions, colors } = buildFireGeometryData(tongues);
        const geometry = new THREE.BufferGeometry();
        const attribute = new THREE.BufferAttribute(positions, 3);
        geometry.setAttribute('position', attribute);
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const mesh = new THREE.Mesh(geometry, this.fireMaterial);
        // Le punte si allungano dopo che three ha misurato la geometria, e la
        // sfera che racchiude i vertici resterebbe quella di partenza: con le
        // isole che hanno le fiamme in una tappa sola, il taglio della
        // telecamera non vale un ricalcolo per fotogramma.
        mesh.frustumCulled = false;
        mesh.renderOrder = 4;
        this.group.add(mesh);
        p.fire = mesh;
        p.fire.userData = { tongues, positions, attribute };
      }
    }
  }

  /** Il punto è sopra una lastra di ghiaccio? */
  iceAt(x, z, y = 0) {
    for (const p of this.platforms) {
      if (p.ice !== true) continue;
      if (Math.abs(p.y - y) > 0.7) continue;
      if (Math.abs(x - p.x) > p.w / 2 || Math.abs(z - p.z) > p.d / 2) continue;
      return true;
    }
    return false;
  }

  /**
   * Ciclo del muro di fiamme: acceso `on` secondi, spento `off`. Chi cammina
   * nella fascia vicino al bordo mentre è acceso prende un colpo e viene
   * respinto verso il centro; la fascia non tocca la zona centrale dell'isola.
   */
  updateFireWalls(dt, g) {
    const f = this.fireWalls;
    if (!f) return;
    f.timer -= dt;
    if (f.timer <= 0) {
      f.active = !f.active;
      f.timer = f.active ? f.on : f.off;
    }
    if (f.cooldown > 0) f.cooldown -= dt;
    if (this.fireMaterial) this.fireMaterial.opacity = FIRE_LOOK.opacity * (0.86 + 0.14 * Math.sin(this.time * 19));
    for (const p of this.platforms) {
      if (!p.fire) continue;
      // Un'isola crollata si porta via anche le sue fiamme: resterebbero sospese
      // nel vuoto a bruciare niente.
      const crashed = p.crumble?.state === 'gone';
      const visible = f.active && !crashed;
      p.fire.visible = visible;
      if (!visible) continue;
      // Ogni lingua ha la sua fase, quindi il bordo non sale e scende tutto
      // insieme: le posizioni si riscrivono per le sole isole accese.
      const { tongues, positions, attribute } = p.fire.userData;
      updateFirePositions(positions, tongues, this.time);
      attribute.needsUpdate = true;
    }
    const pl = g?.player;
    if (!f.active || !pl?.p || f.cooldown > 0) return;
    for (const p of this.platforms) {
      if (p.role !== 'path') continue;
      if (Math.abs(pl.p.y - p.y) > 1.2) continue;
      const dx = Math.abs(pl.p.x - p.x), dz = Math.abs(pl.p.z - p.z);
      if (dx > p.w / 2 || dz > p.d / 2) continue;
      const edge = Math.min(p.w / 2 - dx, p.d / 2 - dz);
      if (edge > FIRE_BAND) continue;
      // Spinta verso il centro: il punto da cui arriva il colpo sta oltre il
      // giocatore, dalla parte del bordo.
      const ax = pl.p.x - p.x, az = pl.p.z - p.z;
      const len = Math.hypot(ax, az) || 1;
      if (typeof pl.hurt === 'function') pl.hurt(pl.p.x + (ax / len) * 2, pl.p.z + (az / len) * 2);
      g.audio?.sfx?.('hurt');
      g.hintOnce?.('Muro di fiamme: aspetta che si spenga.');
      f.cooldown = 1.4;
      break;
    }
  }

  // Fattore di velocita per chi cammina nella chiazza di sbobbalatte.
  slipScaleAt(x, z, y = 0) {
    let scale = 1;
    for (const t of this.traps) {
      if (t.kind !== 'latte') continue;
      if (Math.abs(y - t.y) > 1.4) continue;
      if (Math.hypot(x - t.x, z - t.z) <= t.r) scale = Math.min(scale, 0.55);
    }
    return scale;
  }

  /**
   * Zone riservate calcolate una volta sola: amplificatore, trampolini, porta
   * bonus, amici in gabbia, portale, boss e trappole. Prima stavano sparse tra
   * populate e decorate, ora sono qui e i prop le rispettano.
   */
  planProps() {
    this.springSpots = this.path ? this.path.flatMap((p, i) => {
      if (p.crumble || i === 0 || i % 3 !== 0) return [];
      return [{ x: p.x - p.w / 2 + 1.2, y: p.y, z: p.z - p.d / 2 + 1.2, platform: p }];
    }) : [];
    this.doorSpot = null;
    if (this.def.minigame && this.path && this.path.length) {
      const usable = this.path.filter((p) => !p.crumble);
      const host = usable[Math.floor(usable.length * 0.6)] || this.path[0];
      this.doorSpot = { x: host.x - host.w / 2 + 1.4, y: host.y, z: host.z + host.d / 2 - 1.4, platform: host };
    }
    this.reservedCircles = reservedCircles(this);
  }

  /**
   * Prova a mettere un prop sull'isola: pesca una posizione, controlla ingombro,
   * zone riservate e vicini, e per gli edifici prova anche due scale più piccole
   * invece di piantarli fuori dall'isola. Restituisce null se non c'è posto.
   */
  placeProp(platform, kind, solid, solids, rng) {
    const base = 0.85 + rng() * 0.6; // stessa distribuzione di buildProp
    const factors = solid ? [1, 0.82, 0.68] : [1];
    const span = platform.role === 'arena' ? 1.0 : 0.9;
    for (let attempt = 0; attempt < 16; attempt++) {
      const x = platform.x + (rng() - 0.5) * Math.max(1, platform.w - 1.6) * span;
      const z = platform.z + (rng() - 0.5) * Math.max(1, platform.d - 1.6) * span;
      for (const factor of factors) {
        const scale = solid ? Math.round(base * factor * 100) / 100 : 1;
        const rot = Math.floor(rng() * 4);
        const box = propBox(kind, x, platform.y, z, scale, rot);
        const problem = placementProblem(box, platform, {
          reserved: this.reservedCircles,
          solids,
          pad: solid ? EDGE_PAD_SOLID : EDGE_PAD_DECOR,
          gap: solid ? SOLID_GAP : DECOR_GAP,
          decor: !solid,
          ringPad: DECOR_RING_PAD,
        });
        if (problem) continue;
        return { kind, x, y: platform.y, z, scale: solid ? scale : undefined, rot, solid };
      }
    }
    return null;
  }

  /**
   * I landmark del titolo stanno in quattro slot fissi davanti alla partenza.
   * Se uno slot finisce sull'amplificatore (mappe-arena) si sposta di poco, senza
   * mai perdere la faccia rivolta verso il centro dell'isola.
   */
  placeLandmark(platform, kind, slot, solids, rng) {
    const scale = 0.78;
    const rot = quarterOf(Math.atan2(platform.x - slot.x, platform.z - slot.z));
    const step = 0.8;
    const candidates = [{ x: slot.x, z: slot.z }];
    for (let ring = 1; ring <= 3; ring++) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        candidates.push({ x: slot.x + dx * step * ring, z: slot.z + dz * step * ring });
      }
    }
    const forward = { x: platform.x - slot.x, z: platform.z - slot.z };
    for (const point of candidates) {
      const ahead = (point.x - platform.x) * -forward.x + (point.z - platform.z) * -forward.z;
      if (ahead <= 0) continue;
      const box = propBox(kind, point.x, platform.y, point.z, scale, rot);
      const problem = placementProblem(box, platform, {
        reserved: this.reservedCircles,
        solids,
        pad: EDGE_PAD_DECOR,
        gap: DECOR_GAP,
        decor: false,
      });
      if (problem) continue;
      return { kind, landmark: true, scale, x: point.x, y: platform.y, z: point.z, rot, solid: isSolidProp(kind) };
    }
    // Ripiego: lo slot originale, così il landmark esiste sempre.
    return { kind, landmark: true, scale, x: slot.x, y: platform.y, z: slot.z, rot, solid: isSolidProp(kind) };
  }

  decorate(rng) {
    const def = this.def;
    // Ingombri delle piattaforme sospese: il terreno non ci pianta un edificio
    // sotto, altrimenti i due si compenetrano in altezza (e le mappe-arena hanno
    // il terreno pieno con la piazza e i suoi gradoni sopra).
    const overhead = this.platforms.filter((q) => q.role !== 'ground' && q.role !== 'start' && q.role !== 'branch').map((q) => q.box);
    for (const p of this.platforms) {
      if (!p.props) p.props = [];
      if (p.role === 'start') continue;
      const baseCount = p.crumble ? 0 : p.role === 'arena' ? 6 : p.role === 'branch' ? 0 : p.role === 'ground' ? 10 : Math.floor(rng() * 3);
      const count = this.lowPower ? Math.ceil(baseCount * 0.5) : baseCount;
      const solids = [];
      for (let i = 0; i < count; i++) {
        const kind = def.props[Math.floor(rng() * def.props.length)];
        const solid = isSolidProp(kind);
        // Un edificio su una piattaforma che si muove resterebbe indietro: niente.
        if (solid && p.motion) continue;
        const blockers = p.role === 'ground' && solid ? overhead.concat(solids) : solids;
        const placed = this.placeProp(p, kind, solid, blockers, rng);
        if (!placed) continue;
        if (solid) solids.push(propBox(placed.kind, placed.x, placed.y, placed.z, placed.scale, placed.rot));
        p.props.push(placed);
      }
    }
    // Gli oggetti citati dai titoli sono garantiti, anche su dispositivi low-power.
    const landmarks = def.landmarks || (def.landmark ? [def.landmark] : []);
    const host = this.platforms[0];
    const next = this.path[1] || { x: host.x, z: host.z + 1 };
    const length = Math.hypot(next.x - host.x, next.z - host.z) || 1;
    const fx = (next.x - host.x) / length, fz = (next.z - host.z) / length;
    const rx = fz, rz = -fx;
    // Il primo landmark sta nel semipiano iniziale della camera, non dietro al giocatore.
    const slots = [[4.5, 3.5], [4.5, -3.5], [-4.5, 3.5], [-4.5, -3.5]].map(([forward, side]) => [fx * forward + rx * side, fz * forward + rz * side]);
    if (landmarks.length > slots.length) throw new RangeError(`Troppi landmark per ${def.id}: ${landmarks.length}`);
    const landmarkSolids = [];
    landmarks.forEach((kind, index) => {
      const slot = { x: host.x + slots[index][0] * host.w / 16, z: host.z + slots[index][1] * host.d / 16 };
      const placed = this.placeLandmark(host, kind, slot, landmarkSolids, rng);
      host.props.push(placed);
      if (isSolidProp(kind)) landmarkSolids.push(propBox(placed.kind, placed.x, placed.y, placed.z, placed.scale, placed.rot));
    });

    if (this.waterY !== null) {
      const water = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), mat(def.water, { transparent: true, opacity: 0.84 }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(this.arena.x * 0.5, this.waterY, this.arena.z * 0.5);
      water.userData.water = true;
      this.group.add(water);
    }
    this.buildWeather(rng);
    const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, fog: false });
    const cloudCount = this.lowPower ? 12 : 26;
    const cloudGeometry = new THREE.SphereGeometry(1, this.lowPower ? 6 : 8, this.lowPower ? 4 : 6);
    for (let i = 0; i < cloudCount; i++) {
      const c = new THREE.Mesh(cloudGeometry, cm);
      const ang = rng() * Math.PI * 2, r = 60 + rng() * 80;
      c.position.set(this.arena.x * 0.5 + Math.cos(ang) * r, -10 + rng() * 40, this.arena.z * 0.5 + Math.sin(ang) * r);
      c.scale.set(8 + rng() * 10, 2 + rng() * 2, 5 + rng() * 6);
      this.group.add(c);
    }
  }

  /**
   * Collider degli edifici: entrano in `boxes`, quindi valgono per il giocatore
   * (muri da urtare, tetti calpestabili) e per tutto ciò che interroga il mondo.
   */
  buildPropColliders() {
    this.propBoxes = [];
    for (const p of this.platforms) {
      for (const prop of p.props || []) {
        const box = colliderFor(prop);
        if (!box) continue;
        box.platform = p;
        this.propBoxes.push(box);
        this.boxes.push(box);
      }
    }
  }

  /** Collider di un prop che contiene il punto (x, z), entro il raggio dato. */
  propBoxAt(x, z, y, r = 0) {
    for (const b of this.propBoxes) {
      if (Math.abs(b.y0 - y) > 2.5) continue;
      const nx = Math.max(b.x0, Math.min(x, b.x1));
      const nz = Math.max(b.z0, Math.min(z, b.z1));
      if (Math.hypot(x - nx, z - nz) < r + 0.001) return b;
    }
    return null;
  }

  /**
   * Sposta un'entità fuori dai collider dei prop: esce dalla faccia più vicina,
   * altrimenti si avvicina al centro dell'isola. Restituisce null se non c'è
   * spazio (in quel caso chi chiama decide se scartare l'entità).
   */
  clearOfProps(pos, platform, radius = 0.4) {
    let x = pos.x, z = pos.z;
    for (let step = 0; step < 8; step++) {
      const box = this.propBoxAt(x, z, pos.y, radius);
      if (!box) return { x, z };
      const faces = [
        { x: box.x0 - radius, z }, { x: box.x1 + radius, z },
        { x, z: box.z0 - radius }, { x, z: box.z1 + radius },
      ].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      const free = faces.find((f) => insidePlatform({ x0: f.x, x1: f.x, z0: f.z, z1: f.z }, platform, 0.35)
        && !this.propBoxAt(f.x, f.z, pos.y, radius));
      if (free) { x = free.x; z = free.z; continue; }
      const dx = platform.x - x, dz = platform.z - z;
      const len = Math.hypot(dx, dz) || 1;
      x += (dx / len) * 0.5; z += (dz / len) * 0.5;
      if (Math.hypot(x - platform.x, z - platform.z) < 1) break;
    }
    // Ultima spiaggia: cerca a griglia il punto libero più vicino sull'isola.
    let best = null;
    for (let gx = platform.x - platform.w / 2 + 0.4; gx <= platform.x + platform.w / 2 - 0.4 + 1e-6; gx += 0.4) {
      for (let gz = platform.z - platform.d / 2 + 0.4; gz <= platform.z + platform.d / 2 - 0.4 + 1e-6; gz += 0.4) {
        if (this.propBoxAt(gx, gz, pos.y, radius)) continue;
        const distance = Math.hypot(gx - pos.x, gz - pos.z);
        if (!best || distance < best.distance) best = { x: gx, z: gz, distance };
      }
    }
    return best ? { x: best.x, z: best.z } : null;
  }

  // Particelle atmosferiche per zona: petali, neve, sabbia, braci, pioggia.
  buildWeather(rng) {
    const spec = weatherSpec(this.def.atmosphere?.weather);
    if (!spec) return;
    const count = this.lowPower ? Math.max(24, Math.ceil(spec.count * 0.4)) : spec.count;
    const spread = 64;
    // Una goccia a striscia occupa due vertici, quindi sei numeri invece di tre.
    const stride = spec.streak > 0 ? 6 : 3;
    const positions = new Float32Array(count * stride);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const head = { x: (rng() - 0.5) * spread, y: rng() * 26 - 3, z: (rng() - 0.5) * spread };
      speeds[i] = 0.4 + rng() * 0.9;
      if (stride === 6) {
        positions.set(rainSegment(head, spec), i * 6);
      } else {
        positions[i * 3] = head.x;
        positions[i * 3 + 1] = head.y;
        positions[i * 3 + 2] = head.z;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    let points;
    if (stride === 6) {
      const material = new THREE.LineBasicMaterial({
        color: spec.color, transparent: true, opacity: spec.opacity ?? 0.5, depthWrite: false,
      });
      points = new THREE.LineSegments(geometry, material);
    } else {
      const material = new THREE.PointsMaterial({ color: spec.color, size: spec.size, transparent: true, opacity: 0.8, depthWrite: false });
      points = new THREE.Points(geometry, material);
    }
    points.position.set(this.arena.x, Math.max(0, this.arena.y) + 2, this.arena.z);
    points.frustumCulled = false;
    this.group.add(points);
    this.weather = { points, spec, positions, speeds, count, spread, stride };
  }

  _syncPlatformMesh(p) {
    p.top.position.set(p.x, p.y - 0.25 + p.shake, p.z);
    p.under.position.set(p.x, p.y - 0.5 - p.underHeight / 2 + p.shake, p.z);
  }

  _movePlatform(p, dx, dy, dz, g) {
    if (!dx && !dy && !dz) return;
    p.x += dx; p.y += dy; p.z += dz;
    p.box.x0 += dx; p.box.x1 += dx; p.box.y0 += dy; p.box.y1 += dy; p.box.z0 += dz; p.box.z1 += dz;
    this._syncPlatformMesh(p);
    const delta = new THREE.Vector3(dx, dy, dz);
    if (g?.player?.grounded && g.player.groundBox === p.box) g.player.p.add(delta);
    for (const key of ['gems', 'crates', 'enemies', 'friends', 'checkpoints', 'springs', 'doors']) {
      for (const e of g?.[key] || []) {
        if (e.platform !== p || e.dead) continue;
        const spawnOffset = e.active && e.pos ? g.player.spawn.clone().sub(e.pos) : null;
        e.pos?.add(delta);
        e.home?.add(delta);
        if (Number.isFinite(e.baseY)) e.baseY += dy;
        if (e.box) {
          e.box.x0 += dx; e.box.x1 += dx; e.box.y0 += dy; e.box.y1 += dy; e.box.z0 += dz; e.box.z1 += dz;
        }
        e.mesh?.position.add(delta);
        e.cage?.position.add(delta);
        e.arrow?.position.add(delta);
        if (spawnOffset && spawnOffset.length() < 4) g.player.spawn.add(delta);
      }
    }
    for (const object of g?.decor || []) if (object.userData.platform === p) object.position.add(delta);
    for (const t of this.traps) {
      if (t.platform !== p) continue;
      t.x += dx; t.y += dy; t.z += dz;
      t.group.position.add(delta);
    }
  }

  update(dt, g) {
    this.time += dt;
    for (const p of this.moving) {
      const m = p.motion;
      if (!m) continue;
      const wave = Math.sin(this.time * m.speed + m.phase);
      const nx = p.baseX + (m.axis === 'x' ? wave * m.amplitude : 0);
      const nz = p.baseZ + (m.axis === 'z' ? wave * m.amplitude : 0);
      const ny = p.baseY + Math.sin(this.time * m.speed * 1.7 + m.phase) * m.yAmplitude;
      this._movePlatform(p, nx - p.x, ny - p.y, nz - p.z, g);
    }
    for (const p of this.crumbling) {
      const c = p.crumble;
      if (c.state === 'idle' && g?.player?.grounded && g.player.groundBox === p.box) {
        c.state = 'shaking'; c.timer = 0.65;
        g.audio?.sfx?.('clang');
        g.hintOnce?.('La piattaforma cede. Salta via!');
      }
      if (c.state === 'shaking') {
        c.timer -= dt;
        p.shake = Math.sin(this.time * 55) * 0.07;
        this._syncPlatformMesh(p);
        if (c.timer <= 0) {
          c.state = 'gone'; c.respawn = 3.2; p.shake = 0;
          p.box.solid = false; p.top.visible = false; p.under.visible = false;
          g?.audio?.sfx?.('break');
        }
      } else if (c.state === 'gone') {
        c.respawn -= dt;
        if (c.respawn <= 0) {
          c.state = 'idle'; p.box.solid = true; p.top.visible = true; p.under.visible = true;
          this._syncPlatformMesh(p);
        }
      }
    }
    this.updateTraps(dt, g);
    this.updateFireWalls(dt, g);
    this.updateCrowd(dt);
    this.updateWeather(dt);
  }

  updateTraps(dt, g) {
    for (const t of this.traps) {
      if (t.kind !== 'topo') continue;
      if (!t.armed) {
        t.timer -= dt;
        t.anim = Math.min(1, t.anim + dt * 6);
        if (t.wire) t.wire.rotation.x = TRAP_SNAP_ANGLE * Math.min(1, t.anim * 1.6);
        if (t.timer <= 0) { t.armed = true; t.anim = 0; if (t.wire) t.wire.rotation.x = 0; }
        continue;
      }
      const pl = g?.player;
      if (!pl || !pl.p) continue;
      // Chi salta sopra la trappola è salvo: scatta solo chi ci cammina.
      if (pl.grounded === false) continue;
      if (Math.abs(pl.p.y - t.y) > 1.3) continue;
      if (Math.hypot(pl.p.x - t.x, pl.p.z - t.z) > t.r) continue;
      t.armed = false; t.timer = 2.6; t.anim = 0.12;
      if (t.wire) t.wire.rotation.x = TRAP_SNAP_ANGLE * Math.min(1, t.anim * 1.6);
      if (typeof pl.hurt === 'function') pl.hurt(t.x, t.z);
      g.audio?.sfx?.('clang');
      g.hintOnce?.('Trappola per topi: saltala.');
    }
  }

  updateWeather(dt) {
    const w = this.weather;
    if (!w) return;
    const { spec, positions, speeds, count, spread, stride } = w;
    const down = spec.fall >= 0;
    for (let i = 0; i < count; i++) {
      const base = stride === 6 ? i * 6 : i * 3;
      positions[base + 1] += spec.fall * dt * (0.6 + speeds[i]);
      positions[base] += Math.sin(this.time * 0.6 + i) * spec.drift * dt;
      positions[base + 2] += Math.cos(this.time * 0.45 + i) * spec.drift * 0.5 * dt;
      if (down ? positions[base + 1] < -3 : positions[base + 1] > 24) positions[base + 1] = down ? 24 : -3;
      if (Math.abs(positions[base]) > spread / 2) positions[base] *= -0.96;
      if (Math.abs(positions[base + 2]) > spread / 2) positions[base + 2] *= -0.96;
      if (stride === 6) {
        // La coda si muove con la testa: la striscia non deve allungarsi cadendo.
        positions[base + 3] = positions[base] + (spec.lean || 0);
        positions[base + 4] = positions[base + 1] + spec.streak;
        positions[base + 5] = positions[base + 2];
      }
    }
    w.points.geometry.attributes.position.needsUpdate = true;
  }

  groundAt(x, z, y, up = 0.6) {
    let best = -Infinity;
    for (const b of this.boxes) {
      if (!b.solid || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      if (b.y1 <= y + up && b.y1 > best) best = b.y1;
    }
    return best;
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
}
