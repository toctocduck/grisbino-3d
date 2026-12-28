// Poteri temporanei: tre effetti brevi che si sbloccano vincendo le porte
// minigioco. Il tipo del minigioco decide il potere; ogni vittoria aggiunge
// cariche, che restano nel salvataggio finché non le spendi. Gli effetti durano
// pochi secondi e si azzerano a ogni livello: qui vive solo l'economia.

export const POWERUP_MAX_CHARGES = 5;
export const POWERUP_SPEED_SCALE = 1.45;
export const POWERUP_JUMP_SCALE = 1.12;
export const POWERUP_IDS = ['scudo', 'fette', 'vento'];

export const POWERUPS = {
  scudo: {
    id: 'scudo', name: 'Scudo di mozzarella', short: 'Scudo', minigame: 'quick', door: 'Duello lampo',
    key: 'Digit1', keyLabel: '1', pad: 4, icon: 'shield', color: 0xf4f0e8, duration: 12,
    effect: 'assorbe i colpi dei nemici',
    line: 'Assorbe i colpi dei nemici per 12 secondi. Le cadute nel vuoto fanno male comunque.',
  },
  fette: {
    id: 'fette', name: 'Colpi illimitati', short: 'Colpi', minigame: 'bomb', door: 'Rally Sbobba-bombe',
    key: 'Digit2', keyLabel: '2', pad: 5, icon: 'infinity', color: 0xffd23a, duration: 15,
    effect: 'lancia il colpo del personaggio senza consumare munizioni',
    line: 'Per 15 secondi i tiri non consumano munizioni.',
  },
  vento: {
    id: 'vento', name: 'Vento in coda', short: 'Vento', minigame: 'air', door: 'Volo radente',
    key: 'Digit3', keyLabel: '3', pad: 6, icon: 'wind', color: 0x8fd8ff, duration: 18,
    effect: 'corre il 45% più veloce e salta più in alto',
    line: 'Per 18 secondi corri il 45% più veloce e salti più in alto.',
  },
};

export const MINIGAME_POWERUP = { quick: 'scudo', bomb: 'fette', air: 'vento' };

// Sette porte, tre poteri. Ogni tipo di minigioco appartiene a una famiglia e la
// famiglia decide il premio: aggiungere un gioco non deve inventare un quarto
// potere né lasciare la porta senza ricompensa. La famiglia non tocca il gioco,
// solo cosa si sblocca vincendolo.
export const MINIGAME_FAMILY = {
  quick: 'quick',
  bomb: 'bomb',
  air: 'air',
  catch: 'bomb',
  echo: 'quick',
  shell: 'bomb',
  tug: 'quick',
};

/** Potere che si sblocca vincendo un tipo di minigioco, o null se il tipo è ignoto. */
export function powerForMinigame(type) {
  const family = MINIGAME_FAMILY[type] || (MINIGAME_POWERUP[type] ? type : null);
  return family ? MINIGAME_POWERUP[family] : null;
}

const count = (value, fallback = 0) => {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.max(0, number) : fallback;
};

/** Cariche di un potere, entro il tetto; stato vuoto per i salvataggi vecchi. */
export function normalizePowers(raw) {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const powers = {};
  for (const id of POWERUP_IDS) {
    const entry = value[id] && typeof value[id] === 'object' && !Array.isArray(value[id]) ? value[id] : {};
    powers[id] = {
      unlocked: entry.unlocked === true,
      charges: Math.min(POWERUP_MAX_CHARGES, count(entry.charges)),
    };
  }
  return powers;
}

/** Durata residua azzerata per ogni potere: si usa all'inizio di un livello. */
export function emptyActive() {
  const active = {};
  for (const id of POWERUP_IDS) active[id] = 0;
  return active;
}

/** Cariche per vittoria: il livello della porta decide quanto vale rigiocarla. */
export function chargesForWin(tier) {
  const level = Math.max(1, Math.min(10, Math.floor(Number(tier)) || 1));
  if (level >= 7) return 3;
  if (level >= 4) return 2;
  return 1;
}

/**
 * Vittoria in un minigioco: sblocca il potere del suo tipo e aggiunge cariche.
 * @returns {{id:string,name:string,first:boolean,gained:number,charges:number}|null}
 */
export function awardPower(progress, minigameType, tier = 1) {
  const id = powerForMinigame(minigameType);
  if (!id || !progress || typeof progress !== 'object') return null;
  const powers = normalizePowers(progress.powers);
  const entry = powers[id];
  const first = entry.unlocked !== true;
  const before = entry.charges;
  entry.unlocked = true;
  entry.charges = Math.min(POWERUP_MAX_CHARGES, before + chargesForWin(tier));
  progress.powers = powers;
  return { id, name: POWERUPS[id].name, first, gained: entry.charges - before, charges: entry.charges };
}

/**
 * Spende una carica e accende il potere per la sua durata.
 *
 * `options.training` è la lezione 5 della zona 0: lì i tre poteri sono di prova,
 * quindi non serve averli sbloccati, la carica non si consuma e il salvataggio
 * non cambia. Fuori da quella lezione il quarto argomento non serve e il
 * comportamento è quello di sempre.
 * @returns {{ok:boolean, reason?:string, id?:string, duration?:number, remaining?:number, active?:object, training?:boolean}}
 */
export function activatePower(progress, id, active = emptyActive(), options = {}) {
  const def = POWERUPS[id];
  if (!def) return { ok: false, reason: 'Potere sconosciuto.' };
  const training = options?.training === true;
  const powers = normalizePowers(progress?.powers);
  const entry = powers[id];
  const running = Math.max(0, Number(active?.[id]) || 0);
  if (running > 0) return { ok: false, reason: `${def.name} è già attivo.` };
  if (!training && !entry.unlocked) return { ok: false, reason: `${def.name} non è ancora sbloccato: vinci una porta di ${def.door}.` };
  if (!training && entry.charges <= 0) return { ok: false, reason: `Nessuna carica di ${def.name}: rivinci un minigioco.` };
  if (!training) {
    entry.charges -= 1;
    if (progress && typeof progress === 'object') progress.powers = powers;
  }
  const next = { ...emptyActive(), ...(active && typeof active === 'object' ? active : {}) };
  for (const key of POWERUP_IDS) next[key] = Math.max(0, Number(next[key]) || 0);
  next[id] = def.duration;
  return { ok: true, id, duration: def.duration, remaining: entry.charges, active: next, training };
}

/** Avanza i cronometri dei poteri attivi e segnala quelli scaduti. */
export function tickPowerups(active, dt) {
  const step = Math.max(0, Number(dt) || 0);
  const current = active && typeof active === 'object' ? active : {};
  const next = emptyActive();
  const expired = [];
  for (const id of POWERUP_IDS) {
    const left = Math.max(0, Number(current[id]) || 0) - step;
    if (left > 0) next[id] = left;
    else if (Math.max(0, Number(current[id]) || 0) > 0) expired.push(id);
  }
  return { active: next, expired };
}

/** Moltiplicatori ed effetti da applicare al giocatore in questo frame. */
export function effectState(active) {
  const current = active && typeof active === 'object' ? active : {};
  const on = (id) => (Number(current[id]) || 0) > 0;
  return {
    speed: on('vento') ? POWERUP_SPEED_SCALE : 1,
    jump: on('vento') ? POWERUP_JUMP_SCALE : 1,
    shield: on('scudo'),
    infiniteAmmo: on('fette'),
  };
}

/**
 * Righe per l'HUD: solo i poteri sbloccati, con cariche e secondo residuo.
 * Nella lezione di prova arrivano tutti e tre con `unlimited`, così il chip
 * mostra il simbolo dell'infinito invece di un numero di cariche che non esiste.
 */
export function powerupHud(progress, active, options = {}) {
  const training = options?.training === true;
  const powers = normalizePowers(progress?.powers);
  const current = active && typeof active === 'object' ? active : {};
  return POWERUP_IDS.map((id) => {
    const def = POWERUPS[id];
    const entry = powers[id];
    const remaining = Math.max(0, Number(current[id]) || 0);
    const label = remaining > 0
      ? `${def.name} attivo: ${Math.ceil(remaining)} secondi`
      : training
        ? `${def.name}: prova, tasto ${def.keyLabel}`
        : entry.charges > 0
          ? `${def.name}: ${entry.charges} ${entry.charges === 1 ? 'carica' : 'cariche'}, tasto ${def.keyLabel}`
          : `${def.name}: nessuna carica`;
    return {
      id, icon: def.icon, name: def.name, keyLabel: def.keyLabel,
      unlocked: training || entry.unlocked, charges: training ? 0 : entry.charges,
      remaining, training, unlimited: training, label,
    };
  });
}

/** Quanti poteri sono stati sbloccati in tutto il salvataggio. */
export function unlockedCount(progress) {
  const powers = normalizePowers(progress?.powers);
  return POWERUP_IDS.filter((id) => powers[id].unlocked).length;
}
