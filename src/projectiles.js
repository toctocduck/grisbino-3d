// Colpi a distanza dei personaggi. Ogni amico ha il suo, con un nome, un
// modello, un colore e un comportamento, e consuma munizioni sue: AMMO_MAX per
// tutti, ricaricate a ogni tappa, ai checkpoint, dopo un boss, vincendo un
// minigioco e con un colpo per ogni nemico abbattuto. Il punteggio sono le fette: si raccolgono e
// non si spendono (src/slices.js).
//
// Il colpo è universale: colpisce qualunque nemico, quindi nessuna debolezza
// chiude la strada a chi non ha l'arma giusta.

/** Munizioni di ogni personaggio: stesso tetto per tutti, cambia il colpo. */
export const AMMO_MAX = 30;

/** Comportamenti del colpo. Non sono skin: cambiano la traiettoria e l'effetto. */
// `wave` è l'onda sonora: avanza dritta, si allarga e prende tutti quelli che
// ha davanti, senza fermarsi al primo. Non cade: il suono non ha peso.
export const SHOT_BEHAVIORS = Object.freeze(['straight', 'arc', 'lob', 'pierce', 'splash', 'wave']);

const DEFAULTS = Object.freeze({
  behavior: 'arc',
  speed: 20,
  lift: 2.4,
  gravity: 12,
  life: 1.4,
  radius: 0.95,
  height: 1.3,
  damage: 1,
  color: 0xffd23a,
  prop: 'orb',
  scale: 1,
});

const make = (owner, name, options = {}) => Object.freeze({
  owner, name,
  behavior: options.behavior || DEFAULTS.behavior,
  speed: options.speed ?? DEFAULTS.speed,
  lift: options.lift ?? DEFAULTS.lift,
  gravity: options.gravity ?? DEFAULTS.gravity,
  life: options.life ?? DEFAULTS.life,
  radius: options.radius ?? DEFAULTS.radius,
  height: options.height ?? DEFAULTS.height,
  damage: options.damage ?? DEFAULTS.damage,
  color: options.color ?? DEFAULTS.color,
  prop: options.prop || DEFAULTS.prop,
  scale: options.scale ?? DEFAULTS.scale,
});

/**
 * Il colpo di ogni personaggio. L'ordine è quello della raccolta, non
 * alfabetico: Grisbino apre, i musicisti seguono, i mestieranti chiudono.
 */
export const SHOTS = Object.freeze({
  // Grisbino: la palla di pelo che sputa dalla bocca, corta e a parabola.
  grisbino: make('Grisbino', 'Palla di pelo', { behavior: 'arc', speed: 19, lift: 2.6, gravity: 13, life: 1.4, color: 0x9aa0a8, radius: 1.0, scale: 1.25 }),
  alex: make('Alex', 'Plettro sonico', { behavior: 'straight', speed: 28, lift: 0, gravity: 0, life: 1.1, color: 0xc0392b, prop: 'guitar', radius: 0.9, scale: 0.5 }),
  joe: make('Joe', 'Nota soffiata', { behavior: 'arc', speed: 21, lift: 2.2, gravity: 11, life: 1.5, color: 0xffd83a, radius: 0.95 }),
  tom: make('Tom', 'Rullata', { behavior: 'straight', speed: 24, lift: 0, gravity: 0, life: 1.0, color: 0xc8ccd6, prop: 'drum', radius: 1.0, scale: 0.42 }),
  ciriaco: make('Ciriaco', 'Accordo grave', { behavior: 'arc', speed: 17, lift: 2.0, gravity: 10, life: 1.7, color: 0x9ad48a, radius: 1.15, scale: 1.1 }),
  luca: make('Luca', 'Badile lanciato', { behavior: 'straight', speed: 26, lift: 0, gravity: 0, life: 1.0, color: 0x9aa0a8, prop: 'shovel', radius: 1.05, scale: 0.55 }),
  ivan: make('Frate Ivan', 'Rintocco', { behavior: 'arc', speed: 18, lift: 3.0, gravity: 12, life: 1.5, color: 0xffd76a, prop: 'bell', radius: 1.0, scale: 0.5 }),
  brise: make('Brisé', 'Guanto a razzo', { behavior: 'straight', speed: 30, lift: 0, gravity: 0, life: 0.9, color: 0x6a6a7a, radius: 0.95, scale: 1.15 }),
  didino: make('Didino', 'Rapa', { behavior: 'lob', speed: 14, lift: 5.4, gravity: 22, life: 1.6, color: 0xe6d6f2, radius: 1.05, scale: 1.2 }),
  chat: make('ChatGippitì', 'Pacchetto glitch', { behavior: 'straight', speed: 27, lift: 0, gravity: 0, life: 1.1, color: 0x44ffd6, prop: 'cube', radius: 0.95, scale: 0.45 }),
  paolone: make('Paolone', 'Padella rovente', { behavior: 'splash', speed: 16, lift: 4.2, gravity: 18, life: 1.5, color: 0xd9a21e, prop: 'pan', radius: 1.3, scale: 0.55 }),
  giorgio: make('Giorgio', 'Nota di clavicembalo', { behavior: 'straight', speed: 25, lift: 0, gravity: 0, life: 1.2, color: 0x8a6ab8, radius: 0.95, scale: 1.0 }),
  gian: make('Gian', 'Nota di contrabbasso', { behavior: 'straight', speed: 18, lift: 0, gravity: 0, life: 1.5, color: 0xe8e0d8, radius: 1.2, scale: 1.35 }),
  marie: make('Marie Antoine', 'Razzo pupazzo', { behavior: 'straight', speed: 26, lift: 0, gravity: 0, life: 1.3, color: 0xff6ad5, prop: 'rocket', radius: 1.0, scale: 0.5 }),
  balthazar: make('Balthazar', 'Canna d’organo', { behavior: 'pierce', speed: 24, lift: 0, gravity: 0, life: 1.4, color: 0x3a8a5a, radius: 0.9, scale: 0.7 }),
  susina: make('Susina', 'Trillo', { behavior: 'arc', speed: 22, lift: 2.8, gravity: 12, life: 1.4, color: 0xffd84a, radius: 0.9, scale: 0.8 }),
  jacopo: make('Jacopo', 'Seme di bosco', { behavior: 'lob', speed: 15, lift: 5.0, gravity: 21, life: 1.6, color: 0x7a5a32, radius: 1.05, scale: 1.0 }),
  alexa: make('Alexa', 'Freccia di foglie', { behavior: 'pierce', speed: 28, lift: 0, gravity: 0, life: 1.2, color: 0x6aa84a, prop: 'bow', radius: 0.85, scale: 0.6 }),
  // Povia non lancia niente: apre la bocca. L'onda parte davanti a lui, si
  // allarga fino a 2,4 unità e passa oltre i nemici invece di fermarsi al
  // primo. Il campione del canto è in src/shot-samples.js.
  povia: make('Povia', 'Acuto del piccione', { behavior: 'wave', speed: 17, lift: 0, gravity: 0, life: 0.62, color: 0xd9a43a, prop: 'wave', radius: 2.4, height: 2.0, scale: 1 }),
  matteo: make('Matteo', 'Chiazza d’olio', { behavior: 'splash', speed: 18, lift: 3.4, gravity: 16, life: 1.4, color: 0xd23a3a, prop: 'horn', radius: 1.45, scale: 0.5 }),
  sbobburza: make('Sbobburza', 'Soffio di fisarmonica', { behavior: 'arc', speed: 19, lift: 2.6, gravity: 12, life: 1.5, color: 0x9a5ab8, radius: 1.0, scale: 0.9 }),
  arlecchino: make('Arlecchino', 'Trombetta', { behavior: 'straight', speed: 29, lift: 0, gravity: 0, life: 0.95, color: 0xd23a8a, prop: 'trumpet', radius: 0.85, scale: 0.45 }),
  sandrone: make('Sandrone', 'Sedia volante', { behavior: 'arc', speed: 17, lift: 3.2, gravity: 13, life: 1.5, color: 0xb87a4a, prop: 'chair', radius: 1.2, scale: 0.4 }),
  stefano: make('Stefano', 'Armonica da ufficio', { behavior: 'straight', speed: 23, lift: 0, gravity: 0, life: 1.2, color: 0x8a6a4a, prop: 'harmonica', radius: 0.95, scale: 0.5 }),
  elena: make('Elena', 'Archetto', { behavior: 'pierce', speed: 27, lift: 0, gravity: 0, life: 1.3, color: 0xc85a7a, prop: 'violin', radius: 0.8, scale: 0.45 }),
  bepi: make('Bepi', 'Plettro di mandolino', { behavior: 'straight', speed: 24, lift: 0, gravity: 0, life: 1.1, color: 0x4a8ab8, radius: 0.9, scale: 0.8 }),
  pierre: make('Pierre', 'Carta da gioco', { behavior: 'arc', speed: 23, lift: 1.8, gravity: 9, life: 1.5, color: 0xe8e0d8, radius: 0.85, scale: 1.0 }),
  picchio: make('Padre Picchio', 'Ghianda', { behavior: 'lob', speed: 16, lift: 4.6, gravity: 20, life: 1.5, color: 0x6a4a2a, prop: 'beak', radius: 0.95, scale: 0.4 }),
  eustachio: make('Eustachio', 'Onda di fisarmonica', { behavior: 'arc', speed: 18, lift: 2.2, gravity: 11, life: 1.6, color: 0x3a6a9a, prop: 'accordion', radius: 1.1, scale: 0.5 }),
  rosa: make('Rosa', 'Campanello', { behavior: 'arc', speed: 20, lift: 3.0, gravity: 12, life: 1.4, color: 0xe8a0b8, prop: 'bell', radius: 0.95, scale: 0.4 }),
  lucinda: make('Lucinda', 'Vibrato', { behavior: 'straight', speed: 25, lift: 0, gravity: 0, life: 1.15, color: 0xffd8e8, prop: 'mic', radius: 0.9, scale: 0.5 }),
  // Polenta taragna: fetta pesante, lanciata a mano e in caduta, con l'area di
  // chi la rovescia addosso. È il piatto bergamasco, quindi viaggia come un
  // sasso con la crosta, non come una nota.
  gioppino: make('Gioppino', 'Fette di polenta taragna', { behavior: 'arc', speed: 15, lift: 3.4, gravity: 15, life: 1.6, color: 0xe8c05a, prop: 'polenta', radius: 1.2, scale: 0.5 }),
});

/** Colpo di riserva: un nome non previsto non lascia il personaggio disarmato. */
export const GENERIC_SHOT = make('Amico', 'Colpo di banda', { behavior: 'arc', speed: 20, lift: 2.4, gravity: 12, life: 1.4, color: 0xffe14a, radius: 0.95 });

const fold = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

const BY_OWNER = (() => {
  const index = new Map();
  for (const shot of Object.values(SHOTS)) index.set(fold(shot.owner), shot);
  return index;
})();

/**
 * Colpo di un personaggio. Nome assente: Grisbino. Nome sconosciuto: colpo di
 * riserva, mai `null`.
 * @param {string|null} name nome del personaggio in campo
 */
export function shotFor(name) {
  if (!name) return SHOTS.grisbino;
  return BY_OWNER.get(fold(name)) || GENERIC_SHOT;
}

/** Nomi dei personaggi con un colpo dedicato, in ordine alfabetico. */
export function shotOwners() {
  return Object.values(SHOTS).map((shot) => shot.owner).sort((a, b) => a.localeCompare(b, 'it'));
}

const clamp = (value, min, max, fallback) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, number));
};

/** Riporta un colpo nei limiti: un dato scritto male non rompe il gioco. */
export function normalizeShot(spec = {}) {
  const behavior = SHOT_BEHAVIORS.includes(spec.behavior) ? spec.behavior : DEFAULTS.behavior;
  return Object.freeze({
    owner: String(spec.owner ?? 'Amico').slice(0, 32) || 'Amico',
    name: String(spec.name ?? 'Colpo').slice(0, 40) || 'Colpo',
    behavior,
    speed: clamp(spec.speed, 4, 40, DEFAULTS.speed),
    lift: clamp(spec.lift, 0, 14, DEFAULTS.lift),
    gravity: clamp(spec.gravity, 0, 30, DEFAULTS.gravity),
    life: clamp(spec.life, 0.3, 3, DEFAULTS.life),
    radius: clamp(spec.radius, 0.3, 2.4, DEFAULTS.radius),
    height: clamp(spec.height, 0.4, 3, DEFAULTS.height),
    damage: Math.max(1, Math.min(3, Math.floor(Number(spec.damage) || DEFAULTS.damage))),
    color: Number.isFinite(Number(spec.color)) ? Number(spec.color) : DEFAULTS.color,
    prop: String(spec.prop || DEFAULTS.prop),
    scale: clamp(spec.scale, 0.2, 2.5, DEFAULTS.scale),
  });
}

/* ---------- munizioni ---------- */

const shots = (value, fallback = 0) => {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.max(0, Math.min(AMMO_MAX, number)) : fallback;
};

/** Un tiro consuma un colpo; a zero il tiro non parte. */
export function spendAmmo(ammo, cost = 1) {
  const current = shots(ammo, AMMO_MAX);
  const price = Math.max(1, Math.floor(Number(cost) || 1));
  if (current < price) return { ammo: current, fired: false, missing: price - current };
  return { ammo: current - price, fired: true, missing: 0 };
}

/** Ricarica piena: checkpoint, inizio tappa, boss abbattuto. */
export function refillAmmo() {
  return AMMO_MAX;
}

/** Un nemico abbattuto vale un colpo, senza superare il tetto. */
export function gainAmmo(ammo, amount = 1) {
  const current = shots(ammo, AMMO_MAX);
  return Math.min(AMMO_MAX, current + Math.max(0, Math.floor(Number(amount) || 0)));
}

/** Etichetta dell'HUD: nome del colpo e colpi rimasti. */
export function ammoLabel(shot, ammo) {
  const name = typeof shot === 'string' ? shot : String(shot?.name || 'Colpo');
  return `${name}: ${shots(ammo, AMMO_MAX)} su ${AMMO_MAX}`;
}
