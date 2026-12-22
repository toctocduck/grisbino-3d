/**
 * Forme delle mappe-arena.
 *
 * Ogni zona si chiude con una o più tappe col boss. Prima erano tutte la stessa
 * scalinata: il seme cambiava solo il jitter, le quote e il numero di gradoni,
 * così le cinque tappe del torneo erano la stessa piazza ridipinta. Qui la
 * struttura viene da una tabella fissa (zona, tappa): ogni tappa ha una forma
 * sua, e nessuna zona ricomincia con la forma con cui si è chiusa la precedente.
 *
 * Tutte le forme rispettano le stesse regole di percorrenza, perché il gatto
 * senza stivali salta 1,7 in alto e poco più di 4 in lungo:
 *   - ogni passo del percorso ha dislivello ≤ 1,7 e buco ≤ 4,2;
 *   - la piazza sta almeno a 1,5 sopra la partenza ed è larga 24 o più, perché
 *     il boss si muove dentro l'ingombro dell'arena;
 *   - i prigionieri stanno su una cornice almeno 0,9 sopra la piazza;
 *   - nessuna mappa supera le 17 piattaforme (18 con il terreno).
 *
 * Il modulo è puro: nessun import di three, nessun effetto. Il mondo consuma il
 * piano e crea le piattaforme, il test lo controlla senza costruire la scena.
 */

/** Le otto strutture. L'ordine è anche quello dei ripieghi per i livelli legacy. */
export const ARENA_LAYOUTS = Object.freeze([
  'scalinata',
  'zigzag',
  'ponte',
  'pietre',
  'fortezza',
  'anfiteatro',
  'fossato',
  'terrazze',
]);

/**
 * Cinque tappe per zona, una forma diversa per tappa. Le righe sono sfalsate
 * apposta: la tappa 5 di una zona non ha la forma della tappa 1 della zona dopo.
 */
const BLOCK_SHEETS = [
  ['scalinata', 'zigzag', 'ponte', 'pietre', 'fortezza'],
  ['terrazze', 'anfiteatro', 'fossato', 'scalinata', 'zigzag'],
  ['ponte', 'pietre', 'fortezza', 'terrazze', 'anfiteatro'],
  ['anfiteatro', 'fossato', 'scalinata', 'zigzag', 'ponte'],
  ['pietre', 'terrazze', 'anfiteatro', 'fortezza', 'fossato'],
  ['zigzag', 'ponte', 'pietre', 'anfiteatro', 'terrazze'],
  ['pietre', 'fortezza', 'terrazze', 'fossato', 'scalinata'],
  ['scalinata', 'anfiteatro', 'ponte', 'fortezza', 'zigzag'],
  ['fortezza', 'fossato', 'zigzag', 'terrazze', 'ponte'],
  ['terrazze', 'scalinata', 'anfiteatro', 'ponte', 'pietre'],
];

/**
 * Addobbo della piazza per struttura: quante aste con lo stendardo, quanto sono
 * grandi le bandiere e se ai lati dell'ingresso ci sono i due piloni. Cambia con
 * la forma, così due tappe con la stessa piazza non si somigliano comunque.
 */
export const ARENA_DRESSING = Object.freeze({
  scalinata: { poles: 10, flag: 1.5, pylons: true },
  zigzag: { poles: 6, flag: 1.2, pylons: true },
  ponte: { poles: 8, flag: 1.7, pylons: false },
  pietre: { poles: 5, flag: 1.1, pylons: false },
  fortezza: { poles: 4, flag: 1.9, pylons: true },
  anfiteatro: { poles: 12, flag: 1.3, pylons: false },
  fossato: { poles: 7, flag: 1.4, pylons: true },
  terrazze: { poles: 9, flag: 1.6, pylons: false },
});

/** Sotto questo dislivello o buco il percorso non è più saltabile. */
export const MAX_SPINE_RISE = 1.7;
export const MAX_SPINE_GAP = 4.2;
/** Tetto di piattaforme per mappa-arena, terreno escluso. */
export const MAX_ARENA_PLATFORMS = 17;

/**
 * Forma della tappa: la tabella decide per (zona, tappa), gli altri livelli
 * (le mappe sciolte fuori dalla campagna) prendono una forma dal loro id.
 */
export function layoutIdFor(def) {
  const block = Number.isInteger(def?.blockIndex) ? def.blockIndex : null;
  const slot = Number.isInteger(def?.levelInBlock) ? def.levelInBlock : null;
  if (block !== null && slot !== null && BLOCK_SHEETS[block]) {
    const row = BLOCK_SHEETS[block];
    const index = ((slot - 1) % row.length + row.length) % row.length;
    return row[index];
  }
  const key = String(def?.id ?? 'arena');
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return ARENA_LAYOUTS[hash % ARENA_LAYOUTS.length];
}

/** Costruttore del piano: tiene l'ordine di inserimento e il percorso. */
function builder(id) {
  const platforms = [];
  const spine = [];
  const b = {
    id,
    platforms,
    spine,
    add(spec, role = 'path') {
      const entry = {
        x: spec.x,
        y: spec.y,
        z: spec.z,
        w: spec.w,
        d: spec.d,
        role,
      };
      platforms.push(entry);
      if (role !== 'branch') spine.push(platforms.length - 1);
      return entry;
    },
    start(spec) { return b.add(spec, 'start'); },
    arena(spec) { return b.add(spec, 'arena'); },
    branch(spec) { return b.add(spec, 'branch'); },
    /** Cornice per i prigionieri: sempre 0,9 o più sopra la piazza. */
    perch(arena, side, z, w = 5.6, d = 5.6, lift = 1.1) {
      return b.branch({ x: arena.x + side * (arena.w / 2 + w / 2 + 0.6), y: arena.y + lift, z, w, d });
    },
  };
  return b;
}

/** Chiude il piano: trova l'arena e le cornici buone per i prigionieri. */
function finish(b) {
  const platforms = b.platforms;
  const arenaIndex = platforms.findIndex((p) => p.role === 'arena');
  const arena = platforms[arenaIndex];
  const ledgeLevel = arena ? arena.y + 0.9 : Infinity;
  const friendIndexes = platforms
    .map((p, index) => ({ p, index }))
    .filter((entry) => entry.p.role === 'branch' && entry.p.y >= ledgeLevel)
    .sort((a, c) => c.p.y - a.p.y || a.index - c.index)
    .map((entry) => entry.index);
  return { id: b.id, platforms, spine: b.spine.slice(), arenaIndex, friendIndexes };
}

/* ------------------------------------------------------------------ */
/* Le otto strutture                                                    */
/* ------------------------------------------------------------------ */

/**
 * Scalinata: la forma storica, parametrizzata. Due o tre gradoni fuori asse, la
 * piazza, e due o tre coppie gradino+cornice sui lati. Resta la più "dritta" e
 * la più facile da leggere: serve come misura per le altre.
 */
function scalinata(b, rng) {
  const start = b.start({ x: 0, y: 0, z: 0, w: 14, d: 14 });
  const steps = 2 + (rng() < 0.5 ? 1 : 0);
  let prev = start;
  for (let i = 0; i < steps; i++) {
    const w = 9 + rng() * 3;
    const d = 8 + rng() * 2;
    const gap = 2.2 + rng() * 1.6;
    prev = b.add({
      x: prev.x + (rng() - 0.5) * 4,
      y: prev.y + 0.9 + rng() * 0.6,
      z: prev.z + prev.d / 2 + gap + d / 2,
      w,
      d,
    });
  }
  const arenaW = 24 + rng() * 5;
  const arenaD = 24 + rng() * 5;
  const arena = b.arena({
    x: 0,
    y: prev.y + (rng() < 0.5 ? 0 : 0.9),
    z: prev.z + prev.d / 2 + 3 + arenaD / 2,
    w: arenaW,
    d: arenaD,
  });
  const dirs = [[-1, 0], [1, 0], [-0.62, 1], [0.62, 1]];
  const order = dirs
    .map((dir, index) => ({ dir, key: rng() + index * 0.001 }))
    .sort((a, c) => a.key - c.key)
    .map((entry) => entry.dir);
  const wanted = 2 + (rng() < 0.5 ? 0 : 1);
  for (const dir of order) {
    if (b.platforms.filter((p) => p.role === 'branch').length >= wanted * 2) break;
    const len = Math.hypot(dir[0], dir[1]) || 1;
    const ux = dir[0] / len;
    const uz = dir[1] / len;
    const half = (Math.abs(ux) * arenaW + Math.abs(uz) * arenaD) / 2;
    const stairDist = half + 4.4;
    const ledgeDist = stairDist + 8;
    b.branch({ x: arena.x + ux * stairDist, y: arena.y + 0.55, z: arena.z + uz * stairDist, w: 5.4, d: 5.4 });
    b.branch({
      x: arena.x + ux * ledgeDist,
      y: arena.y + 1.15 + rng() * 1.1,
      z: arena.z + uz * ledgeDist,
      w: 6 + rng() * 2,
      d: 6 + rng() * 2,
    });
  }
}

/**
 * Zigzag: cinque gradoni stretti che si alternano a destra e a sinistra. Il
 * dislivello è minimo, il lavoro lo fa il lato: si sale a serpentina e la piazza
 * sta in fondo alla diagonale. Due torrette ai lati dell'arena.
 */
function zigzag(b, rng) {
  const start = b.start({ x: 0, y: 0, z: 0, w: 12, d: 12 });
  let prev = start;
  let y = 0;
  for (let i = 0; i < 5; i++) {
    const w = 6.5 + rng() * 1.5;
    const d = 5 + rng() * 1;
    const gap = 0.6 + rng() * 0.6;
    y += 0.45 + rng() * 0.15;
    prev = b.add({
      x: (i % 2 === 0 ? -1 : 1) * (4.2 + rng() * 0.6),
      y,
      z: prev.z + prev.d / 2 + gap + d / 2,
      w,
      d,
    });
  }
  const arenaW = 24 + rng() * 3.5;
  const arenaD = 24 + rng() * 3.5;
  const arena = b.arena({
    x: (rng() - 0.5) * 1.6,
    y: y + 0.5,
    z: prev.z + prev.d / 2 + 2 + arenaD / 2,
    w: arenaW,
    d: arenaD,
  });
  b.perch(arena, -1, arena.z - arenaD / 4, 5, 5, 1.0);
  b.perch(arena, 1, arena.z - arenaD / 4, 5, 5, 1.0);
}

/**
 * Ponte: dall'ingresso partono due ponti stretti e paralleli che si riuniscono
 * su una piattaforma d'incontro, e da lì si sale alla piazza. Chi cade non muore
 * (dove c'è il terreno) ma deve rifare il ponte: il ramo di sinistra è una
 * scorciatoia con le gemme, quello di destra il passaggio.
 */
function ponte(b, rng) {
  b.start({ x: 0, y: 0, z: 0, w: 12, d: 12 });
  const bridgeY = 0.8 + rng() * 0.2;
  const laneZ = 6 + 1 + 5.5;
  const laneX = 5.5 + rng() * 0.6;
  b.add({ x: -laneX, y: bridgeY, z: laneZ, w: 6, d: 11 });
  b.branch({ x: laneX, y: bridgeY, z: laneZ, w: 6, d: 11 });
  const meetY = bridgeY + 0.7;
  const meetZ = laneZ + 5.5 + 0.8 + 4.5;
  b.add({ x: 0, y: meetY, z: meetZ, w: 14, d: 9 });
  const arenaD = 24 + rng() * 3;
  const arenaW = 25 + rng() * 3;
  const arena = b.arena({ x: 0, y: meetY + 0.8, z: meetZ + 4.5 + 2.5 + arenaD / 2, w: arenaW, d: arenaD });
  b.perch(arena, -1, arena.z - 5, 5, 5, 1.1);
  b.perch(arena, 1, arena.z - 5, 5, 5, 1.1);
}

/**
 * Pietre: quattro sassi isolati in diagonale, sempre più alti. I salti sono
 * corti ma tutti in diagonale, e la piazza arriva prima di quanto sembri.
 */
function pietre(b, rng) {
  const start = b.start({ x: 0, y: 0, z: 0, w: 12, d: 12 });
  const heights = [0.45, 0.9, 1.35, 1.8];
  let prev = start;
  heights.forEach((y, i) => {
    const w = 4.4 + rng() * 0.8;
    const d = 4.4 + rng() * 0.8;
    const gap = 0.8 + rng() * 0.5;
    prev = b.add({
      x: (i % 2 === 0 ? -1 : 1) * (3 + rng() * 0.8),
      y,
      z: prev.z + prev.d / 2 + gap + d / 2,
      w,
      d,
    });
  });
  const arenaD = 24 + rng() * 3;
  const arenaW = 24 + rng() * 4;
  const arena = b.arena({ x: 0, y: 2.2, z: prev.z + prev.d / 2 + 2 + arenaD / 2, w: arenaW, d: arenaD });
  b.perch(arena, -1, arena.z - 6, 5, 5, 0.95);
  b.perch(arena, 1, arena.z - 6, 5, 5, 0.95);
}

/**
 * Fortezza: corridoio a gomito (si entra dritti, si gira a destra) e poi la
 * piazza cinta da quattro bastioni d'angolo, fuori dall'ingombro dell'arena.
 * I prigionieri stanno sui bastioni: bisogna girarci intorno.
 */
function fortezza(b, rng) {
  b.start({ x: 0, y: 0, z: 0, w: 12, d: 12 });
  const armY = 0.8;
  b.add({ x: 0, y: armY, z: 6 + 1 + 7, w: 8, d: 14 });
  const turnZ = 14 + 7 + 1 + 4;
  b.add({ x: 8 + (rng() - 0.5) * 1.2, y: armY * 2, z: turnZ, w: 14, d: 8 });
  const arenaD = 26;
  const arenaW = 26;
  const arena = b.arena({ x: 7, y: armY * 3, z: turnZ + 4 + 2 + arenaD / 2, w: arenaW, d: arenaD });
  const out = arenaW / 2 + 3;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.branch({
        x: arena.x + sx * out,
        y: arena.y + 1.1,
        z: arena.z + sz * out,
        w: 5,
        d: 5,
      });
    }
  }
}

/**
 * Anfiteatro: la piazza resta bassa, le gradinate salgono ai lati su due ordini
 * (3,0 e 4,2). Si arriva dal corridoio centrale, ma chi vuole le gemme alte
 * deve salire sulle tribune a salti di 1,2.
 */
function anfiteatro(b, rng) {
  b.start({ x: 0, y: 0, z: 0, w: 13, d: 13 });
  b.add({ x: 0, y: 0.9, z: 6.5 + 1 + 4.5, w: 9, d: 9 });
  const secondZ = 12 + 4.5 + 0.9 + 4.5;
  b.add({ x: (rng() - 0.5) * 2, y: 1.8, z: secondZ, w: 9, d: 9 });
  const arenaW = 27 + rng() * 2;
  const arenaD = 24;
  const arena = b.arena({ x: 0, y: 1.8, z: secondZ + 4.5 + 2 + arenaD / 2, w: arenaW, d: arenaD });
  const firstX = arenaW / 2 + 4;
  const secondX = firstX + 6 + 1;
  for (const side of [-1, 1]) {
    b.branch({ x: side * firstX, y: arena.y + 1.2, z: arena.z, w: 6, d: 16 });
    b.branch({ x: side * secondX, y: arena.y + 2.4, z: arena.z, w: 6, d: 11 });
  }
}

/**
 * Fossato: la piazza sta su un basamento e intorno, un gradino sotto, girano le
 * quattro piattaforme del fossato; due cornici sopra l'ingresso tengono i
 * prigionieri. Si può scendere nel fossato a prendere le gemme e risalire.
 */
function fossato(b, rng) {
  b.start({ x: 0, y: 0, z: 0, w: 12, d: 12 });
  b.add({ x: 0, y: 0.9, z: 6 + 1 + 4, w: 8, d: 8 });
  const secondZ = 11 + 4 + 1 + 4;
  b.add({ x: (rng() - 0.5) * 1.4, y: 1.8, z: secondZ, w: 8, d: 8 });
  const arenaW = 26;
  const arenaD = 24;
  const arena = b.arena({ x: 0, y: 2.6, z: secondZ + 4 + 2 + arenaD / 2, w: arenaW, d: arenaD });
  const moatY = 1.0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.branch({
        x: arena.x + sx * (arenaW / 2 + 4),
        y: moatY,
        z: arena.z + sz * 8,
        w: 6,
        d: 6,
      });
    }
  }
  b.perch(arena, -1, arena.z - 2, 5, 5, 1.0);
  b.perch(arena, 1, arena.z - 2, 5, 5, 1.0);
}

/**
 * Terrazze: quattro terrazze larghe e basse in fila (0,6 l'una), con due
 * terrazze laterali più in basso dove stanno le casse. La piazza chiude in cima.
 */
function terrazze(b, rng) {
  const start = b.start({ x: 0, y: 0, z: 0, w: 12, d: 12 });
  let prev = start;
  let y = 0;
  for (let i = 0; i < 4; i++) {
    const w = 11 + rng() * 2;
    const d = 6.4 + rng() * 0.8;
    const gap = 0.7 + rng() * 0.4;
    y += 0.6;
    prev = b.add({ x: (rng() - 0.5) * 1.6, y, z: prev.z + prev.d / 2 + gap + d / 2, w, d });
  }
  const arenaD = 25;
  const arenaW = 25;
  const arena = b.arena({ x: 0, y: y + 0.6, z: prev.z + prev.d / 2 + 2 + arenaD / 2, w: arenaW, d: arenaD });
  b.branch({ x: -10.5, y: 1.2, z: 19 + rng() * 2, w: 8, d: 6 });
  b.branch({ x: 10.5, y: 1.8, z: 26 + rng() * 2, w: 8, d: 6 });
  b.perch(arena, -1, arena.z - 8, 6, 6, 1.2);
  b.perch(arena, 1, arena.z - 8, 6, 6, 1.2);
}

const LAYOUT_BUILDERS = {
  scalinata,
  zigzag,
  ponte,
  pietre,
  fortezza,
  anfiteatro,
  fossato,
  terrazze,
};

/**
 * Piano della mappa: `{ platforms, spine, arenaIndex, friendIndexes }`.
 * `platforms` è nell'ordine di inserimento (la prima è sempre la partenza),
 * `spine` sono gli indici del percorso principale, `friendIndexes` le cornici
 * abbastanza alte per i prigionieri.
 */
export function buildArenaPlan(layoutId, rng, def = {}) {
  const build = LAYOUT_BUILDERS[layoutId] || LAYOUT_BUILDERS.scalinata;
  const b = builder(LAYOUT_BUILDERS[layoutId] ? layoutId : 'scalinata');
  build(b, typeof rng === 'function' ? rng : () => 0.5, def);
  return finish(b);
}

/** Buco fra i bordi di due piattaforme: zero se si sovrappongono su un asse. */
export function edgeGap(a, b) {
  const gapX = Math.abs(b.x - a.x) - (a.w + b.w) / 2;
  const gapZ = Math.abs(b.z - a.z) - (a.d + b.d) / 2;
  if (gapX <= 0) return Math.max(0, gapZ);
  if (gapZ <= 0) return Math.max(0, gapX);
  return Math.hypot(gapX, gapZ);
}

/**
 * Cosa non va in un piano, come elenco di stringhe. Il test lo usa su tutte le
 * mappe; il gioco lo ignorerebbe, ma un piano sbagliato si vede subito.
 */
export function planProblems(plan, def = {}) {
  const problems = [];
  const platforms = plan?.platforms || [];
  if (!platforms.length) return ['piano vuoto'];
  const start = platforms[0];
  const arena = platforms[plan.arenaIndex];
  if (!arena) problems.push('nessuna arena');
  if (start.role !== 'start') problems.push(`la prima piattaforma è ${start.role}`);
  if (plan.spine[0] !== 0) problems.push('il percorso non parte dalla partenza');
  if (plan.spine.length < 4) problems.push(`percorso di ${plan.spine.length} piattaforme`);
  if (platforms.length > MAX_ARENA_PLATFORMS) problems.push(`${platforms.length} piattaforme`);
  if (arena) {
    if (arena.w < 24 || arena.d < 24) problems.push(`arena ${arena.w.toFixed(1)}x${arena.d.toFixed(1)}`);
    if (arena.y < 1.5) problems.push(`arena a quota ${arena.y.toFixed(2)}`);
    if (arena.y <= start.y) problems.push('arena non rialzata rispetto alla partenza');
  }
  for (let i = 1; i < plan.spine.length; i++) {
    const a = platforms[plan.spine[i - 1]];
    const b = platforms[plan.spine[i]];
    const rise = b.y - a.y;
    const gap = edgeGap(a, b);
    if (rise > MAX_SPINE_RISE) problems.push(`scalino di ${rise.toFixed(2)} (${a.role}→${b.role})`);
    if (rise < -6) problems.push(`caduta di ${(-rise).toFixed(1)} (${a.role}→${b.role})`);
    if (gap > MAX_SPINE_GAP) problems.push(`buco di ${gap.toFixed(2)} (${a.role}→${b.role})`);
  }
  const wanted = Math.max(1, Array.isArray(def.friends) ? def.friends.length : 1);
  if (plan.friendIndexes.length < wanted) problems.push(`${plan.friendIndexes.length} cornici per ${wanted} prigionieri`);
  for (const index of plan.friendIndexes) {
    const perch = platforms[index];
    if (!arena) continue;
    if (perch.y < arena.y + 0.9) problems.push(`cornice a ${perch.y.toFixed(2)} con piazza a ${arena.y.toFixed(2)}`);
  }
  const usable = plan.spine.slice(1).filter((index) => platforms[index].role === 'path');
  if (!usable.length) problems.push('nessun tratto di percorso per trappole e casse');
  // Due piattaforme del percorso che si sovrappongono in pianta quasi alla
  // stessa quota lascerebbero i prop di una dentro quelli dell'altra.
  const walked = platforms.map((p, index) => ({ p, index })).filter((e) => e.p.role === 'path' || e.p.role === 'arena');
  for (let i = 0; i < walked.length; i++) {
    for (let j = i + 1; j < walked.length; j++) {
      const a = walked[i].p, b = walked[j].p;
      const overlap = Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
      if (overlap && Math.abs(a.y - b.y) < 2.6) problems.push('due piattaforme sovrapposte in pianta');
    }
  }
  return problems;
}
