/**
 * Ingombri dei prop e controlli di piazzamento.
 *
 * I prop nascono come decorazione, ma gli edifici devono comportarsi come
 * ostacoli: senza collider il gatto attraversa i muri e un amplificatore può
 * finire dentro una casa. Qui vivono i dati (quanto è largo, profondo e alto
 * ogni modello solido) e le regole geometriche usate sia dal mondo sia dai
 * test, così "dove sta un prop" ha una sola definizione.
 *
 * Tutte le funzioni sono pure: prendono numeri o strutture piatte e non
 * toccano three.js.
 */

/** Distanza minima del collider dal bordo dell'isola. */
export const EDGE_PAD_SOLID = 0.6;
/** Distanza minima del centro di un decoro dal bordo dell'isola. */
export const EDGE_PAD_DECOR = 0.3;
/** Spazio libero tra due edifici. */
export const SOLID_GAP = 0.6;
/** Spazio libero tra un decoro e un edificio. */
export const DECOR_GAP = 0.15;
/** I decori stanno fuori dall'anello delle gemme, per non coprirle. */
export const DECOR_RING_PAD = 0.35;

/** Amplificatore (checkpoint): il trigger scatta entro 1.8 m. */
export const AMP_CLEAR = 2;
export const SPRING_CLEAR = 1.4;
export const DOOR_CLEAR = 1.8;
export const FRIEND_CLEAR = 1.6;
export const PORTAL_CLEAR = 2.2;
export const BOSS_CLEAR = 6.5;
export const TRAP_PAD = 0.4;

/**
 * Ingombri in unità di modello, prima della scala: larghezza (x), profondità (z)
 * e altezza, con l'origine del modello a terra. Ricavati dalle misure in
 * models.js (pareti, gronda, tetto).
 */
export const PROP_FOOTPRINTS = {
  house: { w: 2.1, d: 2.1, h: 2.45 },
  mansion: { w: 3.8, d: 3.0, h: 3.42 },
  school: { w: 3.0, d: 2.2, h: 3.4 },
  convent: { w: 3.2, d: 2.4, h: 3.9 },
  monastery: { w: 3.2, d: 2.4, h: 3.9 },
  restaurant: { w: 3.1, d: 2.5, h: 2.5 },
  bookshelf: { w: 2.4, d: 0.7, h: 2.5 },
  saloon: { w: 3.5, d: 2.6, h: 2.6 },
  bar: { w: 3.5, d: 2.6, h: 2.6 },
  nightclub: { w: 3.5, d: 2.6, h: 2.6 },
};

/** Soli gli edifici chiusi: alberi, lanterne e statue restano attraversabili. */
export const SOLID_PROP_KINDS = new Set(Object.keys(PROP_FOOTPRINTS));

/** Prop con una faccia riconoscibile: ruotati a quarti di giro, mai a caso. */
export const SNAP_ROTATION = new Set([
  'house', 'mansion', 'school', 'convent', 'monastery', 'restaurant', 'bookshelf', 'saloon', 'bar', 'nightclub', 'stage',
]);

/**
 * Ingombri dei decori: servono solo a non piantarli dentro un edificio o sopra
 * un amplificatore. Se un tipo non è elencato vale DECOR_FALLBACK.
 */
export const DECOR_FOOTPRINTS = {
  tree: { w: 1.6, d: 1.6, h: 3.4 },
  cactus: { w: 1.1, d: 1.1, h: 2.0 },
  antenna: { w: 1.1, d: 1.1, h: 3.6 },
  rock: { w: 1.7, d: 1.7, h: 1.2 },
  rapa: { w: 1.6, d: 1.6, h: 2.2 },
  lantern: { w: 0.7, d: 0.7, h: 1.8 },
  cake: { w: 2.7, d: 2.7, h: 1.9 },
  hamburger: { w: 2.3, d: 2.3, h: 1.5 },
  pizza: { w: 2.5, d: 2.5, h: 0.4 },
  stage: { w: 3.2, d: 2.2, h: 1.6 },
  ring: { w: 4.0, d: 3.2, h: 1.5 },
  truck: { w: 2.4, d: 1.4, h: 1.9 },
  scaffold: { w: 2.6, d: 1.6, h: 3.2 },
  statue: { w: 1.4, d: 1.4, h: 2.6 },
  colony: { w: 4.2, d: 2.4, h: 2.3 },
  ferrisWheel: { w: 3.4, d: 1.4, h: 3.6 },
  boat: { w: 3.6, d: 1.4, h: 2.6 },
  gondola: { w: 3.8, d: 1.0, h: 1.6 },
  rocket: { w: 1.4, d: 1.4, h: 4.3 },
  server: { w: 1.5, d: 1.0, h: 2.8 },
  loot: { w: 1.5, d: 1.5, h: 1.5 },
  mug: { w: 0.6, d: 0.6, h: 0.8 },
  bottles: { w: 1.1, d: 0.8, h: 1.5 },
  armchair: { w: 1.2, d: 1.2, h: 1.1 },
  book: { w: 0.9, d: 0.7, h: 0.5 },
  clueBoard: { w: 2.0, d: 0.4, h: 1.6 },
  letter: { w: 0.6, d: 0.4, h: 0.4 },
  candyGarland: { w: 2.2, d: 0.4, h: 0.6 },
  sheriffStar: { w: 1.2, d: 0.4, h: 1.5 },
  baba: { w: 1.2, d: 1.2, h: 2.4 },
  belt: { w: 1.2, d: 0.5, h: 0.4 },
  bob: { w: 0.8, d: 0.8, h: 1.6 },
  chairs: { w: 1.4, d: 1.4, h: 1.0 },
  shovel: { w: 0.6, d: 0.3, h: 1.4 },
  tears: { w: 1.0, d: 1.0, h: 1.0 },
  scooter: { w: 1.8, d: 0.6, h: 1.6 },
};

/** Ingombro di ripiego per un tipo sconosciuto. */
export const DECOR_FALLBACK = { w: 1.2, d: 1.2, h: 1.0 };

export function isSolidProp(kind) {
  return SOLID_PROP_KINDS.has(kind);
}

export function footprintOf(kind) {
  return PROP_FOOTPRINTS[kind] || DECOR_FOOTPRINTS[kind] || DECOR_FALLBACK;
}

/** Quarto di giro più vicino a un angolo: 0, 1, 2 o 3. */
export function quarterOf(angle) {
  const quarter = Math.round((Number(angle) || 0) / (Math.PI / 2)) % 4;
  return quarter < 0 ? quarter + 4 : quarter;
}

/** Ingombro effettivo con scala e quarto di giro (i quarti dispari girano w e d). */
export function footprintAt(kind, scale = 1, quarter = 0) {
  const base = footprintOf(kind);
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const w = base.w * s, d = base.d * s;
  return quarter % 2 === 1 ? { w: d, d: w, h: base.h * s } : { w, d, h: base.h * s };
}

/** Rettangolo a terra del prop (y0 sul piano dell'isola). */
export function propBox(kind, x, y, z, scale = 1, quarter = 0) {
  const f = footprintAt(kind, scale, quarter);
  return { x0: x - f.w / 2, x1: x + f.w / 2, z0: z - f.d / 2, z1: z + f.d / 2, y0: y, y1: y + f.h };
}

/** Collider di un prop già piazzato, oppure null se il tipo non è solido. */
export function colliderFor(prop) {
  if (!isSolidProp(prop.kind)) return null;
  const box = propBox(prop.kind, prop.x, prop.y, prop.z, prop.scale ?? 1, prop.rot ?? 0);
  box.solid = true; box.prop = true; box.kind = prop.kind;
  return box;
}

/** Raggio dell'anello di gemme di un'isola: la stessa formula di populate. */
export function gemRingRadius(platform) {
  if (!platform) return 0;
  if (platform.role === 'start') return 4.5;
  if (platform.role === 'arena') return 9;
  if (platform.role === 'branch') return 1.8;
  return Math.min(platform.w, platform.d) * 0.28;
}

/** Il rettangolo tocca il cerchio (cx, cz, r)? */
export function circleHitsBox(cx, cz, r, box) {
  const nx = Math.max(box.x0, Math.min(cx, box.x1));
  const nz = Math.max(box.z0, Math.min(cz, box.z1));
  return Math.hypot(cx - nx, cz - nz) < r;
}

/** Distanza dal centro del rettangolo. */
export function boxCenterDistance(box, x, z) {
  return Math.hypot((box.x0 + box.x1) / 2 - x, (box.z0 + box.z1) / 2 - z);
}

/** Due rettangoli si sovrappongono, con un margine? */
export function boxesOverlap(a, b, pad = 0) {
  return a.x0 - pad < b.x1 && a.x1 + pad > b.x0 && a.z0 - pad < b.z1 && a.z1 + pad > b.z0;
}

/** Il rettangolo sta dentro l'isola, lasciando `pad` dal bordo? */
export function insidePlatform(box, platform, pad = 0) {
  return box.x0 >= platform.x - platform.w / 2 + pad
    && box.x1 <= platform.x + platform.w / 2 - pad
    && box.z0 >= platform.z - platform.d / 2 + pad
    && box.z1 <= platform.z + platform.d / 2 - pad;
}

/**
 * Perché un prop non va lì. Restituisce null se la posizione è valida,
 * altrimenti un codice leggibile: serve ai test e ai messaggi d'errore.
 */
export function placementProblem(box, platform, options = {}) {
  const { reserved = [], solids = [], pad = EDGE_PAD_DECOR, gap = DECOR_GAP, decor = true, ringPad = 0 } = options;
  if (!insidePlatform(box, platform, pad)) return 'bordo';
  for (const circle of reserved) {
    if (Math.abs((circle.y ?? platform.y) - platform.y) > 3) continue;
    if (circleHitsBox(circle.x, circle.z, circle.r, box)) return `riserva:${circle.what}`;
  }
  for (const solid of solids) if (boxesOverlap(box, solid, gap)) return 'sovrapposizione';
  if (decor && ringPad > 0 && platform.role !== 'ground') {
    const ring = gemRingRadius(platform) + ringPad;
    if (boxCenterDistance(box, platform.x, platform.z) < ring) return 'anello';
  }
  return null;
}

/** Circonferenze riservate di un mondo: tutto ciò che un prop non deve coprire. */
export function reservedCircles(world) {
  const circles = [];
  const add = (x, z, y, r, what) => circles.push({ x, z, y, r, what });
  if (world.checkpointSpot) add(world.checkpointSpot.x, world.checkpointSpot.z, world.checkpointSpot.y, AMP_CLEAR, 'amplificatore');
  for (const spot of world.springSpots || []) add(spot.x, spot.z, spot.y, SPRING_CLEAR, 'trampolino');
  if (world.doorSpot) add(world.doorSpot.x, world.doorSpot.z, world.doorSpot.y, DOOR_CLEAR, 'porta');
  for (const spot of world.friendSpots || []) add(spot.x, spot.z, spot.y, FRIEND_CLEAR, 'amico');
  if (world.arena) add(world.arena.x, world.arena.z + world.arena.d / 2 - 3, world.arena.y, PORTAL_CLEAR, 'portale');
  if (world.arena && world.arena.role === 'arena' && world.platforms.length > 1) add(world.arena.x, world.arena.z, world.arena.y, BOSS_CLEAR, 'boss');
  for (const trap of world.traps || []) add(trap.x, trap.z, trap.y, trap.r + TRAP_PAD, 'trappola');
  return circles;
}

/**
 * Controllo automatico su un mondo già costruito: ogni edificio deve stare
 * dentro la sua isola, lontano dalle zone riservate, senza sovrapporsi a un
 * altro edificio, e deve avere il suo collider in `world.boxes`.
 */
export function auditProps(world) {
  const issues = [];
  const solids = [];
  const level = world.def?.id ?? '?';
  const push = (prop, what) => issues.push({ level, what, kind: prop.kind, x: prop.x, z: prop.z });
  for (const platform of world.platforms) {
    for (const prop of platform.props || []) {
      const box = propBox(prop.kind, prop.x, prop.y, prop.z, prop.scale ?? 1, prop.rot ?? 0);
      if (!insidePlatform(box, platform, 0)) push(prop, 'fuori-isola');
      for (const circle of world.reservedCircles || []) {
        if (Math.abs((circle.y ?? prop.y) - prop.y) > 3) continue;
        if (circleHitsBox(circle.x, circle.z, circle.r, box)) push(prop, `copre:${circle.what}`);
      }
      if (!isSolidProp(prop.kind)) continue;
      // Due edifici su isole a quote diverse possono incrociarsi in pianta: conta
      // solo la sovrapposizione vera, cioè anche in altezza.
      for (const other of solids) {
        const apart = box.y1 <= other.y0 + 0.01 || other.y1 <= box.y0 + 0.01;
        if (!apart && boxesOverlap(box, other, 0)) push(prop, 'sovrapposizione');
      }
      solids.push(box);
      const collider = colliderFor(prop);
      const found = (world.propBoxes || []).some((b) => b.kind === prop.kind
        && Math.abs(b.x0 - collider.x0) < 1e-6 && Math.abs(b.z0 - collider.z0) < 1e-6
        && Math.abs(b.y0 - collider.y0) < 1e-6);
      if (!found) push(prop, 'collider-assente');
      else if (!world.boxes.some((b) => b.solid && Math.abs(b.x0 - collider.x0) < 1e-6 && Math.abs(b.z0 - collider.z0) < 1e-6)) push(prop, 'collider-non-solido');
    }
  }
  for (const collider of world.propBoxes || []) {
    if (collider.y1 - collider.y0 <= 0.4) issues.push({ level, what: 'collider-basso', kind: collider.kind, x: collider.x0, z: collider.z0 });
  }
  return issues;
}
