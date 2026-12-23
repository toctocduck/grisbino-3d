// Corpi che non si attraversano. Il mondo ha i suoi blocchi (src/world.js), qui
// ci sono i personaggi: nemici, boss e giocatore occupano un cerchio sul piano e
// si respingono quando si sovrappongono. Senza questo modulo due nemici finivano
// nello stesso punto, si sommavano i modelli e sembravano un mostro solo; il
// giocatore ci passava dentro allo stesso modo.
//
// Le distanze sono tarate sul danno da contatto di src/entities.js, che scatta
// sotto 0.95 * scala del modello: la separazione resta sotto quella soglia, così
// un nemico addosso continua a fare male invece di essere respinto a mezz'aria.

/** Quanto si avvicinano due corpi, in frazione della somma dei raggi. */
export const CROWD_GAP = 0.92;
/** Raggio del giocatore: la stessa metà larghezza dei blocchi in player.js. */
export const PLAYER_RADIUS = 0.45;
/** Due corpi su piani diversi non si toccano: oltre questo dislivello si ignorano. */
export const CROWD_HEIGHT = 1.4;
/** Di quanto un corpo può spostarsi in un fotogramma per separarsi. */
export const CROWD_STEP = 0.35;

/**
 * Raggio del corpo di un nemico o di un boss, ricavato dalla scala del modello:
 * un boss grande due volte occupa il doppio dello spazio, e deve continuare a
 * fare il danno da contatto che faceva prima.
 * @param {{mesh?:{scale?:{x?:number}}}} entity entità con un modello 3D
 * @returns {number} raggio in unità di mondo
 */
export function bodyRadius(entity) {
  const scale = Number(entity?.mesh?.scale?.x);
  return 0.42 * Math.max(0.3, Number.isFinite(scale) ? scale : 1);
}

/**
 * Spinta di separazione fra due cerchi. Restituisce quanto spostare ciascuno
 * lungo la congiungente, divisa per peso: un corpo con peso 0 (il giocatore, che
 * comanda la fisica) non si muove e prende tutta la spinta l'altro.
 * @returns {{ax:number, az:number, bx:number, bz:number, depth:number}}
 */
export function pairPush(a, b) {
  const none = { ax: 0, az: 0, bx: 0, bz: 0, depth: 0 };
  if (!a || !b) return none;
  const ay = Number(a.y) || 0, by = Number(b.y) || 0;
  if (Math.abs(ay - by) > CROWD_HEIGHT) return none;
  const ar = Math.max(0.05, Number(a.r) || PLAYER_RADIUS);
  const br = Math.max(0.05, Number(b.r) || PLAYER_RADIUS);
  const min = (ar + br) * CROWD_GAP;
  const dx = (Number(b.x) || 0) - (Number(a.x) || 0);
  const dz = (Number(b.z) || 0) - (Number(a.z) || 0);
  const d = Math.hypot(dx, dz);
  if (d >= min) return none;
  // Sovrapposti perfettamente: senza un verso la coppia resterebbe incastrata,
  // quindi si separa lungo un asse stabile.
  const nx = d < 1e-4 ? 1 : dx / d;
  const nz = d < 1e-4 ? 0 : dz / d;
  const depth = min - d;
  const aw = clamp01(a.weight == null ? 1 : a.weight);
  const bw = clamp01(b.weight == null ? 1 : b.weight);
  const total = aw + bw;
  if (total <= 0) return none;
  // Chi pesa di più si sposta di più: la quota è il proprio peso sul totale,
  // così il giocatore (peso 0) resta fermo e l'altro prende tutta la spinta.
  const shareA = aw / total, shareB = bw / total;
  return { ax: -nx * depth * shareA, az: -nz * depth * shareA, bx: nx * depth * shareB, bz: nz * depth * shareB, depth };
}

function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0, Math.min(1, n));
}

/**
 * Un giro di separazione sull'intero gruppo. I nodi sono cerchi sul piano:
 * `{x, z, y, r, weight}`. Il peso dice quanto un corpo si lascia spostare: 1 è
 * un nemico, 0 è il giocatore. Il risultato è la posizione corretta di ogni
 * nodo, con lo spostamento limitato a `CROWD_STEP` per non teletrasportare
 * nessuno dentro un muro.
 * @param {object[]} nodes cerchi da separare, nell'ordine di arrivo
 * @param {{passes?:number, step?:number}} [options]
 * @returns {{x:number, z:number}[]} posizioni corrette, nello stesso ordine
 */
export function crowdMove(nodes, { passes = 2, step = CROWD_STEP } = {}) {
  const list = (Array.isArray(nodes) ? nodes : []).filter(Boolean).map((node) => ({
    x: Number(node.x) || 0,
    z: Number(node.z) || 0,
    y: Number(node.y) || 0,
    r: Math.max(0.05, Number(node.r) || PLAYER_RADIUS),
    weight: clamp01(node.weight == null ? 1 : node.weight),
  }));
  const start = list.map((node) => ({ x: node.x, z: node.z }));
  const rounds = Math.max(1, Math.floor(Number(passes) || 1));
  for (let pass = 0; pass < rounds; pass++) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const push = pairPush(list[i], list[j]);
        if (push.depth <= 0) continue;
        list[i].x += push.ax; list[i].z += push.az;
        list[j].x += push.bx; list[j].z += push.bz;
      }
    }
  }
  const limit = Math.max(0, Number(step) || 0);
  return list.map((node, index) => {
    const dx = node.x - start[index].x, dz = node.z - start[index].z;
    const distance = Math.hypot(dx, dz);
    if (limit <= 0 || distance <= limit) return { x: node.x, z: node.z };
    const k = limit / distance;
    return { x: start[index].x + dx * k, z: start[index].z + dz * k };
  });
}
