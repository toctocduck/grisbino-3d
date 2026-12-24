// Il muro di fiamme del bordo: le lingue, la loro forma e il loro movimento.
//
// Prima erano quattro travi piatte, una per lato dell'isola, alte 0.85 e larghe
// 0.2, tutte dello stesso arancione: viste da vicino sembravano un muretto di
// mattoni, e siccome l'unica animazione era un `scale.y` uguale per tutte e
// quattro, il bordo saliva e scendeva come un cartone. Qui c'è il contrario:
// tante lingue appuntite lungo i quattro lati, ognuna con la sua altezza, la
// sua fase e la sua velocità, e ognuna che si allunga e si piega per conto suo.
//
// Il file non importa three: produce numeri (posizioni, colori, forme) e li
// lascia montare al mondo. Così si prova in Node, dove il renderer non c'è.

import { mulberry32 } from './util.js';

const TAU = Math.PI * 2;

/**
 * Il carattere delle fiamme. Sono tutti numeri da guardare in gioco: altezza
 * bassa e larghezza alta fanno un fuoco da falò, il contrario un fuoco che
 * lambisce. `taper` è quanto la lingua si stringe in punta, `sway` di quanto si
 * piega di lato, `flicker` di quanto cambia altezza.
 */
export const FIRE_LOOK = Object.freeze({
  height: 1.15,
  width: 0.44,
  taper: 0.18,
  spacing: 0.56,
  minPerSide: 2,
  maxPerSide: 9,
  jitter: 0.18,
  sway: 0.17,
  flicker: 0.36,
  opacity: 0.9,
  // Brace in basso, arancio a metà, giallo chiaro in punta.
  baseColor: 0xff2a00,
  tipColor: 0xffe6a0,
});

/** Lati dell'isola: normale uscente e asse lungo il bordo. */
const SIDES = [
  { n: [1, 0], u: [0, 1], along: 'd' },
  { n: [-1, 0], u: [0, 1], along: 'd' },
  { n: [0, 1], u: [1, 0], along: 'w' },
  { n: [0, -1], u: [1, 0], along: 'w' },
];

/**
 * Le lingue di un'isola. Deterministica: stesso seme, stesse fiamme, così il
 * test può confrontarle e in gioco non ballano da un fotogramma all'altro.
 */
export function flameTongues(platform, { look = FIRE_LOOK, seed = 1 } = {}) {
  const random = mulberry32(seed);
  const w = Math.max(0.4, Number(platform.w) || 1);
  const d = Math.max(0.4, Number(platform.d) || 1);
  const px = Number(platform.x) || 0;
  const py = Number(platform.y) || 0;
  const pz = Number(platform.z) || 0;
  const tongues = [];

  for (const side of SIDES) {
    const [nx, nz] = side.n;
    const [ux, uz] = side.u;
    const length = side.along === 'w' ? w : d;
    const offset = side.along === 'w' ? d / 2 : w / 2;
    const slots = Math.min(look.maxPerSide, Math.max(look.minPerSide, Math.round(length / look.spacing)));
    const step = length / slots;
    for (let i = 0; i < slots; i += 1) {
      const along = -length / 2 + step * (i + 0.5) + (random() - 0.5) * look.jitter * step;
      tongues.push({
        x: px + nx * offset + ux * along,
        y: py,
        z: pz + nz * offset + uz * along,
        ux,
        uz,
        nx,
        nz,
        width: look.width * (0.78 + random() * 0.44),
        height: look.height * (0.68 + random() * 0.64),
        phase: random() * TAU,
        speed: 0.8 + random() * 0.6,
      });
    }
  }
  return tongues;
}

/**
 * Quanto è alta e quanto si piega una lingua in un certo istante. Le fasi sono
 * diverse da lingua a lingua, quindi non c'è nessun bordo che sale e scende
 * tutto insieme.
 */
export function tongueShape(tongue, time, look = FIRE_LOOK) {
  const t = Number(time) || 0;
  const swell = 1 + look.flicker * 0.5 * Math.sin(t * 6 * tongue.speed + tongue.phase);
  const sway = look.sway * Math.sin(t * 4.2 * tongue.speed + tongue.phase * 1.7);
  return { height: tongue.height * swell, sway };
}

/** Quanti vertici occupa una lingua: due quad incrociati, quattro triangoli. */
export const VERTS_PER_TONGUE = 12;

/**
 * Posizioni e colori di partenza. Ogni lingua sono due quad incrociati (uno
 * lungo il bordo, uno perpendicolare), quindi si vede da qualunque angolo senza
 * girarsi verso la camera.
 */
export function buildFireGeometryData(tongues, look = FIRE_LOOK) {
  const count = tongues.length * VERTS_PER_TONGUE;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const base = rgb(look.baseColor);
  const tip = rgb(look.tipColor);
  let v = 0;
  for (const tongue of tongues) {
    // Base e punta di ogni quad: gli stessi colori per tutti e quattro i
    // triangoli, il degrado lo fa l'altezza.
    for (let quad = 0; quad < 2; quad += 1) {
      const corners = quad === 0 ? quadA(tongue, tongue.height, 0, look) : quadB(tongue, tongue.height, 0, look);
      // due triangoli: b0, b1, t1 e b0, t1, t0
      const order = [0, 1, 3, 0, 3, 2];
      for (const index of order) {
        const point = corners[index];
        positions[v * 3] = point[0];
        positions[v * 3 + 1] = point[1];
        positions[v * 3 + 2] = point[2];
        const colour = index >= 2 ? tip : base;
        colors[v * 3] = colour[0];
        colors[v * 3 + 1] = colour[1];
        colors[v * 3 + 2] = colour[2];
        v += 1;
      }
    }
  }
  return { positions, colors, count };
}

/**
 * Riscrive le posizioni per un istante. Gli angoli di ogni lingua si calcolano
 * da capo: quattro vertici per quad, dodici numeri per vertice non servono
 * perché la punta segue la piega e l'altezza del momento.
 */
export function updateFirePositions(positions, tongues, time, look = FIRE_LOOK) {
  let v = 0;
  for (const tongue of tongues) {
    const { height, sway } = tongueShape(tongue, time, look);
    for (let quad = 0; quad < 2; quad += 1) {
      const corners = quad === 0 ? quadA(tongue, height, sway, look) : quadB(tongue, height, sway, look);
      const order = [0, 1, 3, 0, 3, 2];
      for (const index of order) {
        const point = corners[index];
        positions[v * 3] = point[0];
        positions[v * 3 + 1] = point[1];
        positions[v * 3 + 2] = point[2];
        v += 1;
      }
    }
  }
  return positions;
}

/** Due triangoli appoggiati al bordo: guardano lungo la normale, si piegano lì. */
function quadA(tongue, height, sway, look) {
  const half = tongue.width / 2;
  const tipHalf = half * look.taper;
  const bx = tongue.x;
  const bz = tongue.z;
  const by = tongue.y;
  const sx = tongue.nx * sway;
  const sz = tongue.nz * sway;
  const top = by + height;
  return [
    [bx - tongue.ux * half, by, bz - tongue.uz * half],
    [bx + tongue.ux * half, by, bz + tongue.uz * half],
    [bx + tongue.ux * tipHalf + sx, top, bz + tongue.uz * tipHalf + sz],
    [bx - tongue.ux * tipHalf + sx, top, bz - tongue.uz * tipHalf + sz],
  ];
}

/** Gli stessi due triangoli ruotati di novanta gradi: la lingua ha volume. */
function quadB(tongue, height, sway, look) {
  const half = (tongue.width * 0.62) / 2;
  const tipHalf = half * look.taper;
  const bx = tongue.x;
  const bz = tongue.z;
  const by = tongue.y;
  const sx = tongue.ux * sway * 0.6;
  const sz = tongue.uz * sway * 0.6;
  const top = by + height;
  return [
    [bx - tongue.nx * half, by, bz - tongue.nz * half],
    [bx + tongue.nx * half, by, bz + tongue.nz * half],
    [bx + tongue.nx * tipHalf + sx, top, bz + tongue.nz * tipHalf + sz],
    [bx - tongue.nx * tipHalf + sx, top, bz - tongue.nz * tipHalf + sz],
  ];
}

/** Un colore intero in tre numeri da 0 a 1, perché i vertici vogliono così. */
function rgb(value) {
  const colour = Number(value) || 0;
  return [((colour >> 16) & 0xff) / 255, ((colour >> 8) & 0xff) / 255, (colour & 0xff) / 255];
}
