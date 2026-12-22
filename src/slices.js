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

/* ---------- contatore «di fila» ---------- */
// Il pannello laterale conta solo le fette di una serie in corso, non il
// totale del livello: si accende alla prima fetta, cresce finché il giocatore
// ne raccoglie un'altra entro STREAK_WINDOW secondi e si azzera quando la
// pausa chiude la serie. È la stessa logica dei metri su due ruote: il numero
// vale per la streak, non per la partita.

/** Pausa fra due fette che chiude la serie. */
export const STREAK_WINDOW = 3.4;
/** Quanto resta a schermo il totale della serie appena chiusa. */
export const STREAK_LINGER = 1.6;
/** Sotto questo numero il pannello non compare: una fetta sola non fa serie. */
export const STREAK_MIN_SHOWN = 3;

/** Stato iniziale della serie: nessuna fetta, nessun tempo che scorre. */
export function createSliceStreak() {
  return { count: 0, best: 0, timer: 0, linger: 0 };
}

/**
 * Registra le fette appena raccolte. Dentro la finestra la serie continua,
 * fuori la serie riparte da zero: il contatore non somma due giri diversi.
 */
export function sliceStreakCollect(streak, amount = 1) {
  if (!streak) return streak;
  const gained = count(amount);
  if (gained <= 0) return streak;
  if (!(streak.timer > 0)) streak.count = 0;
  streak.count = count(streak.count) + gained;
  streak.best = Math.max(count(streak.best), streak.count);
  streak.timer = STREAK_WINDOW;
  streak.linger = 0;
  return streak;
}

/** Fa scorrere la finestra: a tempo scaduto la serie si chiude e poi si azzera. */
export function sliceStreakTick(streak, dt) {
  if (!streak) return streak;
  const step = Math.max(0, Number(dt) || 0);
  if (!(count(streak.count) > 0)) { streak.count = 0; streak.timer = 0; streak.linger = 0; return streak; }
  if (streak.timer > 0) {
    streak.timer = Math.max(0, streak.timer - step);
    // La serie si chiude adesso: il totale resta a schermo per STREAK_LINGER.
    if (streak.timer === 0) streak.linger = STREAK_LINGER;
    return streak;
  }
  if (streak.linger > 0) {
    streak.linger = Math.max(0, streak.linger - step);
    if (streak.linger === 0) { streak.count = 0; streak.best = count(streak.best); }
  }
  return streak;
}

/** Serie viva: si sta ancora raccogliendo, il numero può crescere. */
export function sliceStreakLive(streak) {
  return Boolean(streak) && count(streak.count) > 0 && streak.timer > 0;
}

/** Il pannello si vede solo con una serie abbastanza lunga da valere un numero. */
export function sliceStreakShown(streak) {
  return Boolean(streak) && count(streak.count) >= STREAK_MIN_SHOWN;
}

/** Azzera la serie: cambio di livello, morte, ritorno al menu. */
export function sliceStreakReset(streak) {
  if (!streak) return streak;
  streak.count = 0; streak.timer = 0; streak.linger = 0;
  return streak;
}

/** Etichetta accessibile del pannello laterale. */
export function sliceStreakLabel(streak) {
  return `Fette di fila: ${count(streak?.count)}`;
}
