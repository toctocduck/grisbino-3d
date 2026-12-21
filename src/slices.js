// Le fette di sbvrropizza raccolte sono le munizioni: un contatore solo, quello
// che si vede nell'HUD. Ogni lancio consuma una fetta che il giocatore ha davvero
// in mano, quindi il numero scende quando si tira e sale quando si raccoglie.
// Il totale raccolto nel livello vive in goalCount: gli obiettivi «raccogli tutte
// le fette» restano raggiungibili anche dopo aver lanciato.

const count = (value, fallback = 0) => {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.max(0, number) : fallback;
};

/** Fette in mano dopo averne raccolte `amount`. Nessun tetto: sono le munizioni. */
export function addSlices(slices, amount = 1) {
  return count(slices) + count(amount);
}

/** Consuma una fetta raccolta; senza fette in mano il lancio non parte. */
export function spendSlice(slices, cost = 1) {
  const current = count(slices);
  const price = Math.max(1, count(cost, 1));
  if (current < price) return { slices: current, fired: false, missing: price - current };
  return { slices: current - price, fired: true, missing: 0 };
}

/** Etichetta dell'unico contatore: le stesse fette che si spendono lanciando. */
export function sliceLabel(slices, infinite = false) {
  if (infinite) return 'Fette di sbvrropizza illimitate';
  return `Fette di sbvrropizza: ${count(slices)}`;
}
