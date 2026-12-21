// Munizioni delle fette-shuriken: si guadagnano raccogliendo fette e si spendono
// lanciando. La fetta spesa non toglie punti al contatore delle fette, altrimenti
// i livelli con obiettivo "raccogli tutte le fette" diventerebbero impossibili.

export const AMMO_MAX = 30;
export const AMMO_PER_SLICE = 1;
export const THROW_COST = 1;

const count = (value, fallback = 0) => {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.max(0, number) : fallback;
};

/** Munizioni dopo aver raccolto `amount` fette. */
export function addAmmo(ammo, amount = 1, max = AMMO_MAX) {
  const cap = Math.max(0, count(max, AMMO_MAX));
  return Math.min(cap, count(ammo) + count(amount));
}

/** Prova a spendere il costo di un lancio; sotto il costo non si spara. */
export function spendAmmo(ammo, cost = THROW_COST) {
  const current = Math.min(AMMO_MAX, count(ammo));
  const price = Math.max(1, count(cost, THROW_COST));
  if (current < price) return { ammo: current, fired: false, missing: price - current };
  return { ammo: current - price, fired: true, missing: 0 };
}

/** Testo HUD delle munizioni, con lo stesso conteggio usato dai lanci. */
export function ammoLabel(ammo) {
  return `Fette-shuriken: ${Math.min(AMMO_MAX, count(ammo))}`;
}
