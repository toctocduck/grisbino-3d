/**
 * La mappa delle ondate: quattro stanze disegnate a mano, non labirinti generati.
 *
 * Prima l'arena era un quadrato di 68 unità diviso in quattro quadranti, e ogni
 * quadrante era un labirinto 5×5 scavato in profondità dal seme del livello:
 * cento celle identiche, corridoi larghi 5,6, nessun posto che si riconosca.
 * Era illeggibile in partita e non assomigliava a niente.
 *
 * Qui la struttura arriva da una tabella, come per le mappe-arena
 * (src/arena-layout.js), e sta in un modulo puro: niente three, niente scena.
 * I muri non sono elencati a mano: si ricavano dalle stanze, togliendo le
 * aperture. Così non possono esistere fessure fra una stanza e l'altra, e
 * spostare una stanza sposta anche i suoi muri.
 *
 * Regole che il piano rispetta, e che test-wave-map.mjs controlla:
 *   - quattro stanze, una per zona, senza sovrapposizioni e dentro il lotto;
 *   - ogni stanza è un rettangolo con pareti su tutti i lati, meno le aperture;
 *   - le aperture dei cancelli sono larghe WAVE_DOOR_WIDTH e i cancelli le
 *     riempiono esatte: chiusi sono muri, aperti sono passaggi;
 *   - le finestre sono aperture chiuse da un davanzale e dalle assi inchiodate:
 *     non si attraversano in nessuna direzione, l'ingombro supera il salto del
 *     gatto, e il punto di comparsa sta un passo dentro la stanza, mai dentro
 *     un muro o dentro un mobile;
 *   - con tutti i cancelli aperti si gira tutta la mappa, con il solo primo
 *     aperto si resta nell'officina;
 *   - la mappa è deterministica: due chiamate danno lo stesso identico piano.
 */

/**
 * Spessore e altezza dei muri. L'altezza è una sola, interna ed esterna: con i
 * muri interni più bassi bastava una cassa (1,1) più il salto del gatto perché
 * si scavalcase il muro di una zona ancora chiusa.
 */
export const WAVE_WALL_THICK = 0.9;
export const WAVE_WALL_HEIGHT = 3.6;
/** Larghezza delle aperture dei cancelli: la stessa dei cancelli di src/world.js. */
export const WAVE_DOOR_WIDTH = 6.4;
/** Larghezza e altezza del davanzale delle finestre. */
export const WAVE_WINDOW_WIDTH = 3.4;
export const WAVE_SILL_HEIGHT = 1.05;
/**
 * Quanto è alto l'ingombro della finestra: il davanzale più le assi inchiodate.
 * Deve stare sopra il salto del gatto (2,16 con la fisica di src/player.js),
 * altrimenti dalla finestra si esce dall'arena e non si rientra più.
 */
export const WAVE_WINDOW_BOARDS = 2.2;
/** Quanto dentro la stanza, rispetto al muro, compare chi entra dalla finestra. */
export const WAVE_WINDOW_STEP = 1.7;

/**
 * Le quattro stanze. Il lotto è 62×62 centrato su zero e le stanze lo coprono
 * tutto: nessun angolo di sabbia inutile, nessuna parete doppia.
 */
export const WAVE_MAP_ROOMS = Object.freeze([
  {
    id: 'officina', name: 'Officina', zone: 1,
    x0: -31, x1: -11, z0: -31, z1: 1,
    floor: 0x4a3a56, hatch: 0x3c2f48,
  },
  {
    id: 'sala', name: 'Sala macchine', zone: 2,
    x0: -11, x1: 11, z0: -31, z1: 1,
    floor: 0x54405f, hatch: 0x46354f,
  },
  {
    id: 'magazzino', name: 'Magazzino', zone: 3,
    x0: 11, x1: 31, z0: -31, z1: 1,
    floor: 0x4a4258, hatch: 0x3d374b,
  },
  {
    id: 'caldaia', name: 'Caldaia', zone: 4,
    x0: -31, x1: 31, z0: 1, z1: 31,
    floor: 0x5c4250, hatch: 0x4c3542,
  },
]);

/** Il punto in cui entra la squadra: nell'officina, lontano dal primo cancello. */
export const WAVE_MAP_START = Object.freeze({ x: -26, y: 0.05, z: -4 });

/**
 * Le tre aperture con il cancello. `at` è la linea del muro, `center` il centro
 * dell'apertura lungo il muro, `zone` l'ondata di zona che la apre.
 */
export const WAVE_MAP_DOORS = Object.freeze([
  { id: 'd1', rooms: ['officina', 'sala'], axis: 'z', at: -11, center: -22, zone: 2 },
  { id: 'd2', rooms: ['sala', 'magazzino'], axis: 'z', at: 11, center: -10.5, zone: 3 },
  { id: 'd3', rooms: ['magazzino', 'caldaia'], axis: 'x', at: 1, center: 21, zone: 4 },
]);

/**
 * Le finestre: `side` è il lato della stanza, `at` la posizione lungo quel lato.
 * Stanno solo sui muri esterni, mai su un muro condiviso da due stanze.
 */
export const WAVE_MAP_WINDOWS = Object.freeze([
  { room: 'officina', side: 'north', at: -26 },
  { room: 'officina', side: 'north', at: -16 },
  { room: 'officina', side: 'west', at: -26 },
  { room: 'officina', side: 'west', at: -16 },
  { room: 'sala', side: 'north', at: -6 },
  { room: 'sala', side: 'north', at: 6 },
  { room: 'magazzino', side: 'north', at: 16 },
  { room: 'magazzino', side: 'north', at: 26 },
  { room: 'magazzino', side: 'east', at: -26 },
  { room: 'magazzino', side: 'east', at: -12 },
  { room: 'caldaia', side: 'south', at: -18 },
  { room: 'caldaia', side: 'south', at: 0 },
  { room: 'caldaia', side: 'south', at: 18 },
  { room: 'caldaia', side: 'west', at: 10 },
  { room: 'caldaia', side: 'east', at: 10 },
]);

/**
 * Mobilio solido. `h` sotto 1,2 è copertura: il gatto ci salta sopra, i nemici
 * no. Sopra 2 non si sale: si gira intorno.
 * `kind` decide il colore e la forma in src/world.js.
 */
export const WAVE_MAP_COVER = Object.freeze([
  // officina: banco da lavoro al centro, due casse ai lati
  { room: 'officina', kind: 'bench', x: -21, z: -16, w: 9, d: 2, h: 1.05 },
  { room: 'officina', kind: 'crate', x: -27, z: -27, w: 2.6, d: 2.6, h: 1.1 },
  { room: 'officina', kind: 'crate', x: -15, z: -2.5, w: 2.4, d: 2.4, h: 1 },
  // sala: la macchina C4220 al centro, quattro pilastri, due casse
  { room: 'sala', kind: 'machine', x: 0, z: -15, w: 8, d: 7, h: 2.4 },
  { room: 'sala', kind: 'pillar', x: -8, z: -27, w: 1.6, d: 1.6, h: 2.9 },
  { room: 'sala', kind: 'pillar', x: 8, z: -27, w: 1.6, d: 1.6, h: 2.9 },
  { room: 'sala', kind: 'pillar', x: -8, z: -3, w: 1.6, d: 1.6, h: 2.9 },
  { room: 'sala', kind: 'pillar', x: 8, z: -3, w: 1.6, d: 1.6, h: 2.9 },
  { room: 'sala', kind: 'crate', x: -7, z: -8, w: 2.4, d: 2.4, h: 1 },
  { room: 'sala', kind: 'crate', x: 7, z: -22, w: 2.4, d: 2.4, h: 1 },
  // magazzino: tre scaffalature lunghe, corsie larghe, e due casse
  { room: 'magazzino', kind: 'shelf', x: 21, z: -6.5, w: 12, d: 1.4, h: 2.6 },
  { room: 'magazzino', kind: 'shelf', x: 21, z: -16, w: 12, d: 1.4, h: 2.6 },
  { room: 'magazzino', kind: 'shelf', x: 21, z: -25.5, w: 12, d: 1.4, h: 2.6 },
  { room: 'magazzino', kind: 'crate', x: 13.5, z: -28, w: 2.4, d: 2.4, h: 1 },
  { room: 'magazzino', kind: 'crate', x: 14, z: -20, w: 2.4, d: 2.4, h: 1 },
  // caldaia: la caldaia, i tubi, due pilastri e quattro casse
  { room: 'caldaia', kind: 'boiler', x: 0, z: 16, w: 8, d: 8, h: 2.6 },
  { room: 'caldaia', kind: 'pipe', x: -18, z: 27, w: 12, d: 1.2, h: 1.2 },
  { room: 'caldaia', kind: 'pipe', x: 18, z: 27, w: 12, d: 1.2, h: 1.2 },
  { room: 'caldaia', kind: 'pillar', x: -14, z: 12, w: 1.6, d: 1.6, h: 2.9 },
  { room: 'caldaia', kind: 'pillar', x: 14, z: 12, w: 1.6, d: 1.6, h: 2.9 },
  { room: 'caldaia', kind: 'crate', x: -22, z: 7, w: 2.4, d: 2.4, h: 1 },
  { room: 'caldaia', kind: 'crate', x: 24, z: 10, w: 2.4, d: 2.4, h: 1 },
  { room: 'caldaia', kind: 'crate', x: -8, z: 26, w: 2.4, d: 2.4, h: 1 },
  { room: 'caldaia', kind: 'crate', x: 8, z: 24, w: 2.4, d: 2.4, h: 1 },
]);

/**
 * Punti di comparsa in mezzo alla stanza, oltre a quelli delle finestre: danno
 * il cambio alle finestre quando il gatto si apposta davanti a una di esse.
 */
export const WAVE_MAP_SPOTS = Object.freeze([
  { room: 'officina', x: -18, z: -24 },
  { room: 'officina', x: -14, z: -10 },
  { room: 'sala', x: -6, z: -22 },
  { room: 'sala', x: 6, z: -8 },
  { room: 'sala', x: 0, z: -29 },
  { room: 'magazzino', x: 16, z: -12 },
  { room: 'magazzino', x: 26, z: -20 },
  { room: 'caldaia', x: -14, z: 22 },
  { room: 'caldaia', x: 14, z: 22 },
  { room: 'caldaia', x: 0, z: 6 },
]);

/** Lampade a muro: solo decorazione, nessun ingombro. */
export const WAVE_MAP_LAMPS = Object.freeze([
  { x: -28.6, z: -21, y: 2.4 },
  { x: -13.4, z: -14, y: 2.4 },
  { x: -8.6, z: -18, y: 2.4 },
  { x: 8.6, z: -12, y: 2.4 },
  { x: 13.4, z: -22, y: 2.4 },
  { x: 28.6, z: -14, y: 2.4 },
  { x: -28.6, z: 12, y: 2.4 },
  { x: 28.6, z: 20, y: 2.4 },
  { x: -6, z: 28.6, y: 2.4 },
  { x: 6, z: 28.6, y: 2.4 },
]);

const EPS = 0.001;
const round = (value) => Math.round(value * 1000) / 1000;

/** Lato della stanza: linea del muro, asse lungo il muro, verso l'interno. */
function edgeOf(room, side) {
  if (side === 'north') return { axis: 'x', line: room.z0, span: [room.x0, room.x1], inward: 1 };
  if (side === 'south') return { axis: 'x', line: room.z1, span: [room.x0, room.x1], inward: -1 };
  if (side === 'west') return { axis: 'z', line: room.x0, span: [room.z0, room.z1], inward: 1 };
  return { axis: 'z', line: room.x1, span: [room.z0, room.z1], inward: -1 };
}

/** Vero se il punto sta dentro la stanza, con un margine per non contare i muri. */
export function roomContains(room, x, z, margin = 0) {
  return x > room.x0 + margin && x < room.x1 - margin && z > room.z0 + margin && z < room.z1 - margin;
}

/** La stanza che contiene il punto, o quella più vicina se il punto è fuori. */
export function roomAt(rooms, x, z) {
  for (const room of rooms) if (roomContains(room, x, z)) return room;
  let best = rooms[0];
  let bestDistance = Infinity;
  for (const room of rooms) {
    const dx = Math.max(room.x0 - x, 0, x - room.x1);
    const dz = Math.max(room.z0 - z, 0, z - room.z1);
    const distance = Math.hypot(dx, dz);
    if (distance < bestDistance) { bestDistance = distance; best = room; }
  }
  return best;
}

/** Zona della mappa che contiene il punto: serve a chi deve sapere dove si trova. */
export function waveZoneAt(rooms, x, z) {
  return roomAt(rooms, x, z).zone;
}

/** Unisce intervalli che si toccano o si sovrappongono. */
function mergeSpans(spans) {
  const sorted = spans.map(([a, b]) => [Math.min(a, b), Math.max(a, b)]).sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const [a, b] of sorted) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + EPS) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Pezzi di muro che restano in un intervallo una volta tolti i buchi. */
function gapsLeft(span, holes) {
  const out = [];
  let cursor = span[0];
  for (const [a, b] of holes) {
    const from = Math.max(span[0], a);
    const to = Math.min(span[1], b);
    if (to <= cursor + EPS) continue;
    if (from > cursor + 0.05) out.push([cursor, from]);
    cursor = Math.max(cursor, to);
  }
  if (span[1] > cursor + 0.05) out.push([cursor, span[1]]);
  return out;
}

/**
 * Il piano completo: stanze, muri, davanzali, cancelli, mobili e punti di
 * comparsa. Tutto calcolato, niente casualità: la stessa tabella dà sempre la
 * stessa mappa.
 */
export function buildWaveMap() {
  const rooms = WAVE_MAP_ROOMS.map((room) => ({ ...room }));
  const doors = WAVE_MAP_DOORS.map((door) => ({ ...door, width: WAVE_DOOR_WIDTH }));
  const windows = WAVE_MAP_WINDOWS.map((window) => ({ ...window, width: WAVE_WINDOW_WIDTH }));
  const cover = WAVE_MAP_COVER.map((piece) => ({
    ...piece,
    x0: round(piece.x - piece.w / 2), x1: round(piece.x + piece.w / 2),
    z0: round(piece.z - piece.d / 2), z1: round(piece.z + piece.d / 2),
    height: piece.h,
  }));
  const roomById = new Map(rooms.map((room) => [room.id, room]));

  // Le linee dei muri, una per coordinata: le stanze che si toccano finiscono
  // sulla stessa linea, così il muro è uno solo e non due sovrapposti.
  const lines = new Map();
  const lineFor = (axis, line) => {
    const key = `${axis}:${round(line)}`;
    if (!lines.has(key)) lines.set(key, { axis, line: round(line), spans: [], holes: [] });
    return lines.get(key);
  };
  for (const room of rooms) {
    for (const side of ['north', 'south', 'west', 'east']) {
      const edge = edgeOf(room, side);
      lineFor(edge.axis, edge.line).spans.push(edge.span);
    }
  }
  for (const door of doors) {
    const line = lineFor(door.axis, door.at);
    line.holes.push({
      from: door.center - door.width / 2, to: door.center + door.width / 2,
      kind: 'door', zone: door.zone, rooms: door.rooms, at: door.at, axis: door.axis,
    });
  }
  for (const window of windows) {
    const room = roomById.get(window.room);
    const edge = edgeOf(room, window.side);
    const line = lineFor(edge.axis, edge.line);
    line.holes.push({
      from: window.at - window.width / 2, to: window.at + window.width / 2,
      kind: 'window', room: room.id, zone: room.zone, side: window.side,
      at: window.at, axis: edge.axis, line: edge.line, inward: edge.inward,
    });
  }

  const walls = [];
  const sills = [];
  for (const line of lines.values()) {
    const between = (x, z) => rooms.some((room) => roomContains(room, x, z, 0.05));
    // Ai due lati del muro c'è un'altra stanza o l'esterno: decide il tipo,
    // cioè il colore dell'ossatura e della fascia in cima.
    const kindAt = (middle) => {
      const near = WAVE_WALL_THICK / 2 + 0.3;
      const a = line.axis === 'x' ? between(middle, line.line - near) : between(line.line - near, middle);
      const b = line.axis === 'x' ? between(middle, line.line + near) : between(line.line + near, middle);
      return a && b ? 'wall' : 'shell';
    };
    const holes = line.holes
      .filter((hole) => hole.to > hole.from)
      .sort((a, b) => a.from - b.from);
    const holeSpans = holes.map((hole) => [hole.from, hole.to]);
    for (const span of mergeSpans(line.spans)) {
      for (const [a, b] of gapsLeft(span, holeSpans)) {
        const middle = (a + b) / 2;
        const kind = kindAt(middle);
        walls.push(line.axis === 'x'
          ? { x: round(middle), z: line.line, w: round(b - a), d: WAVE_WALL_THICK, height: WAVE_WALL_HEIGHT, kind }
          : { x: line.line, z: round(middle), w: WAVE_WALL_THICK, d: round(b - a), height: WAVE_WALL_HEIGHT, kind });
      }
    }
    // Le finestre non sono passaggi: sotto l'apertura resta il davanzale.
    for (const hole of holes) {
      if (hole.kind !== 'window') continue;
      const width = hole.to - hole.from;
      sills.push({
        x: line.axis === 'x' ? round((hole.from + hole.to) / 2) : line.line,
        z: line.axis === 'x' ? line.line : round((hole.from + hole.to) / 2),
        w: line.axis === 'x' ? round(width) : WAVE_WALL_THICK,
        d: line.axis === 'x' ? WAVE_WALL_THICK : round(width),
        height: WAVE_SILL_HEIGHT,
        block: WAVE_WINDOW_BOARDS,
        kind: 'sill',
        room: hole.room,
        zone: hole.zone,
        side: hole.side,
        wallHeight: WAVE_WALL_HEIGHT,
        spawn: round(WAVE_WALL_THICK / 2 + WAVE_WINDOW_STEP),
      });
    }
  }

  // Cancelli: uno per apertura, riempita esatta.
  const gates = doors.map((door) => ({
    zone: door.zone,
    axis: door.axis,
    x: door.axis === 'x' ? door.center : door.at,
    z: door.axis === 'x' ? door.at : door.center,
    width: door.width,
    rooms: door.rooms,
  }));

  // Comparse: una per finestra, un passo dentro la stanza, più gli spiazzi.
  const spawns = [];
  for (const sill of sills) {
    const room = roomById.get(sill.room);
    const inward = sill.side === 'west' ? [1, 0] : sill.side === 'east' ? [-1, 0]
      : sill.side === 'north' ? [0, 1] : [0, -1];
    spawns.push({
      x: round(sill.x + inward[0] * sill.spawn),
      y: 0.05,
      z: round(sill.z + inward[1] * sill.spawn),
      zone: room.zone,
      kind: 'window',
      room: room.id,
    });
  }
  for (const spot of WAVE_MAP_SPOTS) {
    const room = roomById.get(spot.room);
    spawns.push({ x: spot.x, y: 0.05, z: spot.z, zone: room.zone, kind: 'inside', room: room.id });
  }
  spawns.sort((a, b) => a.zone - b.zone || a.x - b.x || a.z - b.z);

  // Piantane: una per stanza, più una fascia interna per non avere un colore solo.
  const floors = [];
  for (const room of rooms) {
    floors.push({ room: room.id, x: (room.x0 + room.x1) / 2, z: (room.z0 + room.z1) / 2, w: room.x1 - room.x0 - 1.8, d: room.z1 - room.z0 - 1.8, tone: room.floor, lift: 0 });
    floors.push({ room: room.id, x: (room.x0 + room.x1) / 2, z: (room.z0 + room.z1) / 2, w: (room.x1 - room.x0) * 0.42, d: (room.z1 - room.z0) * 0.42, tone: room.hatch, lift: 0.035 });
  }

  return {
    rooms,
    start: { ...WAVE_MAP_START },
    walls,
    sills,
    gates,
    cover,
    spawns,
    floors,
    lamps: WAVE_MAP_LAMPS.map((lamp) => ({ ...lamp })),
    bounds: { x0: -31, x1: 31, z0: -31, z1: 31 },
    zoneAt: (x, z) => waveZoneAt(rooms, x, z),
    roomAt: (x, z) => roomAt(rooms, x, z),
  };
}

/**
 * Ingombri solidi del piano nello stato dato: muri, davanzali, mobili e i
 * cancelli ancora chiusi. `open` è il numero di zone aperte, come in
 * World.updateWaveGates.
 */
export function waveSolids(plan, open = 1) {
  const zone = Math.max(1, Math.min(4, Math.floor(Number(open) || 1)));
  const out = [];
  for (const wall of plan.walls) out.push({ ...wall });
  for (const sill of plan.sills) out.push({ x: sill.x, z: sill.z, w: sill.w, d: sill.d, height: sill.block || sill.height });
  for (const piece of plan.cover) out.push({ x: piece.x, z: piece.z, w: piece.w, d: piece.d, height: piece.height });
  for (const gate of plan.gates) {
    if (gate.zone <= zone) continue;
    out.push({
      x: gate.x, z: gate.z,
      w: gate.axis === 'x' ? gate.width : WAVE_WALL_THICK + 0.3,
      d: gate.axis === 'x' ? WAVE_WALL_THICK + 0.3 : gate.width,
      height: WAVE_WALL_HEIGHT,
    });
  }
  return out;
}

/** Vero se il rettangolo contiene il punto, con un margine opzionale. */
export function solidAt(solid, x, z, pad = 0) {
  return x > solid.x - solid.w / 2 - pad && x < solid.x + solid.w / 2 + pad
    && z > solid.z - solid.d / 2 - pad && z < solid.z + solid.d / 2 + pad;
}

/** Due rettangoli si sovrappongono davvero (non si sfiorano soltanto). */
function solidOverlap(a, b, slack = 0.05) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 - slack
    && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - slack;
}

/**
 * Le regole della mappa, controllate sulla mappa stessa. Torna l'elenco dei
 * problemi: vuoto vuol dire che la pianta è coerente. Serve al test e a chi
 * cambia una coordinata: se un muro non chiude, qui si vede subito.
 */
export function waveMapProblems(plan) {
  const problems = [];
  const rooms = plan?.rooms || [];
  const roomById = new Map(rooms.map((room) => [room.id, room]));
  if (rooms.length !== 4) problems.push(`${rooms.length} stanze invece di quattro`);
  for (const zone of [1, 2, 3, 4]) {
    if (!rooms.some((room) => room.zone === zone)) problems.push(`nessuna stanza per la zona ${zone}`);
  }
  const bounds = plan?.bounds;
  for (let i = 0; i < rooms.length; i++) {
    const room = rooms[i];
    if (!(room.x0 < room.x1 && room.z0 < room.z1)) problems.push(`${room.id}: stanza vuota`);
    if (bounds && (room.x0 < bounds.x0 - EPS || room.x1 > bounds.x1 + EPS
      || room.z0 < bounds.z0 - EPS || room.z1 > bounds.z1 + EPS)) problems.push(`${room.id}: fuori dal lotto`);
    for (let j = i + 1; j < rooms.length; j++) {
      const other = rooms[j];
      if (room.x0 < other.x1 - 0.01 && other.x0 < room.x1 - 0.01
        && room.z0 < other.z1 - 0.01 && other.z0 < room.z1 - 0.01) {
        problems.push(`${room.id} e ${other.id} si sovrappongono`);
      }
    }
  }
  const outsideOfRooms = (x, z) => !rooms.some((room) => roomContains(room, x, z, 0.05));
  const start = plan?.start;
  if (!start) problems.push('nessuna partenza');
  else {
    const room = plan.roomAt(start.x, start.z);
    if (room?.zone !== 1) problems.push('la partenza non è nella stanza della zona 1');
  }

  // Cancelli: fra due stanze che si toccano, dentro il buco del muro, larghi
  // quanto il buco.
  for (const gate of plan?.gates || []) {
    const [a, b] = (gate.rooms || []).map((id) => roomById.get(id));
    if (!a || !b) { problems.push(`cancello zona ${gate.zone}: stanza mancante`); continue; }
    const line = gate.axis === 'z' ? gate.x : gate.z;
    const touching = gate.axis === 'z'
      ? (Math.abs(a.x1 - line) < 0.01 && Math.abs(b.x0 - line) < 0.01)
        || (Math.abs(a.x0 - line) < 0.01 && Math.abs(b.x1 - line) < 0.01)
      : (Math.abs(a.z1 - line) < 0.01 && Math.abs(b.z0 - line) < 0.01)
        || (Math.abs(a.z0 - line) < 0.01 && Math.abs(b.z1 - line) < 0.01);
    if (!touching) problems.push(`cancello zona ${gate.zone}: le due stanze non si toccano lì`);
    if (Math.abs(gate.width - WAVE_DOOR_WIDTH) > 0.001) problems.push(`cancello zona ${gate.zone}: largo ${gate.width}`);
    // Il buco fra i due pezzi di muro deve essere esattamente quello del cancello.
    const along = gate.axis === 'z' ? gate.z : gate.x;
    const half = gate.width / 2;
    const face = gate.axis === 'z' ? gate.x : gate.z;
    const onLine = (plan.walls || []).filter((wall) => Math.abs((gate.axis === 'z' ? wall.x : wall.z) - face) < 0.01);
    const blocked = onLine.some((wall) => {
      const centre = gate.axis === 'z' ? wall.z : wall.x;
      const size = gate.axis === 'z' ? wall.d : wall.w;
      return Math.abs(centre - along) < size / 2 + half - 0.02;
    });
    if (blocked) problems.push(`cancello zona ${gate.zone}: il muro lo tappa`);
  }

  // Finestre: solo sul muro esterno, dentro il lato della propria stanza.
  for (const sill of plan?.sills || []) {
    const room = roomById.get(sill.room);
    if (!room) { problems.push(`finestra in ${sill.room}: stanza assente`); continue; }
    const along = sill.side === 'north' || sill.side === 'south' ? sill.x : sill.z;
    const span = sill.side === 'north' || sill.side === 'south' ? [room.x0, room.x1] : [room.z0, room.z1];
    if (along - sill.w / 2 < span[0] - 0.01 || along + (sill.side === 'north' || sill.side === 'south' ? sill.w : sill.d) / 2 > span[1] + 0.01) {
      problems.push(`finestra ${sill.room}/${sill.side}: fuori dal lato`);
    }
    const out = WAVE_WALL_THICK / 2 + 0.4;
    const probeX = sill.side === 'west' ? sill.x - out : sill.side === 'east' ? sill.x + out : sill.x;
    const probeZ = sill.side === 'north' ? sill.z - out : sill.side === 'south' ? sill.z + out : sill.z;
    if (!outsideOfRooms(probeX, probeZ)) problems.push(`finestra ${sill.room}/${sill.side}: dà su un'altra stanza`);
    if (sill.height >= WAVE_WALL_HEIGHT) problems.push(`finestra ${sill.room}/${sill.side}: il davanzale è alto ${sill.height}`);
    if (!(sill.block > sill.height) || sill.block >= WAVE_WALL_HEIGHT) problems.push(`finestra ${sill.room}/${sill.side}: assi alte ${sill.block}`);
  }

  // Mobili: dentro la propria stanza, mai dentro un muro, un davanzale o un
  // altro mobile.
  const walls = plan?.walls || [];
  for (const piece of plan?.cover || []) {
    const room = roomById.get(piece.room);
    if (!room) { problems.push(`mobile ${piece.kind}: stanza assente`); continue; }
    if (piece.x - piece.w / 2 < room.x0 - 0.01 || piece.x + piece.w / 2 > room.x1 + 0.01
      || piece.z - piece.d / 2 < room.z0 - 0.01 || piece.z + piece.d / 2 > room.z1 + 0.01) {
      problems.push(`mobile ${piece.kind} a ${piece.x},${piece.z}: fuori da ${room.id}`);
    }
    for (const wall of walls) if (solidOverlap(piece, wall)) problems.push(`mobile ${piece.kind} a ${piece.x},${piece.z}: dentro un muro`);
    for (const sill of plan?.sills || []) if (solidOverlap(piece, sill)) problems.push(`mobile ${piece.kind} a ${piece.x},${piece.z}: davanti a una finestra`);
  }
  for (let i = 0; i < (plan?.cover || []).length; i++) {
    for (let j = i + 1; j < (plan?.cover || []).length; j++) {
      if (solidOverlap(plan.cover[i], plan.cover[j])) problems.push(`due mobili sovrapposti a ${plan.cover[i].x},${plan.cover[i].z}`);
    }
  }

  // Il passaggio davanti a un cancello resta libero: ci si deve poter correre.
  for (const gate of plan?.gates || []) {
    for (const side of [-1, 1]) {
      for (let step = 1; step <= 5; step += 0.5) {
        for (let across = -2.4; across <= 2.4; across += 0.6) {
          const x = gate.axis === 'z' ? gate.x + side * step : gate.x + across;
          const z = gate.axis === 'z' ? gate.z + across : gate.z + side * step;
          for (const piece of plan?.cover || []) {
            if (solidAt(piece, x, z, 0.35)) problems.push(`mobile ${piece.kind} davanti al cancello ${gate.zone}`);
          }
        }
      }
    }
  }

  // Comparse: almeno due per stanza, dentro la stanza, mai in un ingombro e mai
  // addosso alla partenza.
  const solids = waveSolids(plan, 4);
  for (const zone of [1, 2, 3, 4]) {
    const mine = (plan?.spawns || []).filter((spawn) => spawn.zone === zone);
    if (mine.length < 2) problems.push(`zona ${zone}: ${mine.length} punti di comparsa`);
    for (const spawn of mine) {
      const room = plan.roomAt(spawn.x, spawn.z);
      if (room?.zone !== zone) problems.push(`comparsa ${spawn.x},${spawn.z} non è nella zona ${zone}`);
      for (const solid of solids) if (solidAt(solid, spawn.x, spawn.z, 0.5)) problems.push(`comparsa ${spawn.x},${spawn.z} dentro un ingombro`);
      if (start && Math.hypot(spawn.x - start.x, spawn.z - start.z) < 3) problems.push(`comparsa ${spawn.x},${spawn.z} addosso alla partenza`);
    }
  }
  return problems;
}
