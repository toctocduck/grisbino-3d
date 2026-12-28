// Repertorio dei boss: ogni tipo combatte come comanda la sua natura.
//
// Fino alla 0.36.0 il boss era uno solo travestito da sedici: inseguiva, saltava,
// sbatteva a terra un'onda d'urto e toccava. Qui i colpi diventano un dato, non
// un ramo di codice scritto a mano per ogni mostro: la tabella dice che cosa fa
// una guardia (manganello), che cosa fa un coccodrillo (carica e salto), che cosa
// fa un barbalbero (radici dal terreno). `src/entities.js` esegue i tipi di
// attacco, questo modulo decide chi li usa.
//
// I tipi sono pochi e volutamente primitivi, come nei boss di Kirby e Wario Land:
// un colpo si legge dal disegno, non dal nome.
//
//   swing   arma in mano, arco frontale dopo una posa di avvertimento
//   dash    scatto in avanti, danno a contatto per tutta la corsa
//   jump    salto sul giocatore, onda d'urto circolare all'atterraggio
//   ring    onda circolare che si allarga dal boss, si schiva saltando
//   volley  tre o più proiettili in ventaglio
//   lob     un proiettile ad arco, con gravità
//   ground  pericoli a terra lenti, che si vedono arrivare
//   burst   proiettili in tutte le direzioni, senza mira
//
// Ogni attacco ha posa (windup), colpo (active) e recupero (recover): chi guarda
// il boss vede sempre arrivare il colpo prima di prenderlo.

/** Tipi che `Boss` sa eseguire. Se ne aggiungi uno qui, serve anche là. */
export const BOSS_ATTACK_TYPES = ['swing', 'dash', 'jump', 'ring', 'volley', 'lob', 'ground', 'burst'];

/** Valori di partenza, uno per tipo: la tabella dice solo quello che cambia. */
const BASE = {
  swing: { windup: 0.55, active: 0.2, recover: 0.7, range: 3.2, arc: 1.15, sfx: 'wood' },
  dash: { windup: 0.4, active: 0.5, recover: 0.7, speed: 8.5, sfx: 'charge' },
  jump: { windup: 0.5, active: 0.1, recover: 0.85, height: 15, range: 11, speed: 17, color: 0xff5a3a, sfx: 'slam' },
  ring: { windup: 0.6, active: 0.3, recover: 0.8, range: 12, speed: 16, color: 0xff5a3a, sfx: 'slam' },
  volley: { windup: 0.55, active: 0.12, recover: 0.7, count: 3, spread: 0.32, speed: 9, radius: 0.55, prop: 'orb', color: 0xffd23a, sfx: 'throw' },
  lob: { windup: 0.6, active: 0.12, recover: 0.75, speed: 12, gravity: 15, lift: 4, radius: 0.6, prop: 'orb', color: 0xffd23a, sfx: 'throw' },
  ground: { windup: 0.55, active: 0.12, recover: 0.85, count: 3, telegraph: 0.9, radius: 1.5, color: 0xffb03a, sfx: 'roots' },
  burst: { windup: 0.6, active: 0.12, recover: 0.8, count: 5, speed: 7.5, radius: 0.5, prop: 'orb', color: 0xff7ae8, sfx: 'throw' },
};

/**
 * I repertori. Il campo `weapon` è l'oggetto che il boss tiene in mano: si vede
 * durante la posa e accompagna il colpo, quindi un manganello che si alza è già
 * un avviso senza aggiungere un cartello.
 */
const KITS = {
  // Guardie comunali: manganello, sfollamento e verbale. Sono anche i boss della
  // zona 0, quindi restano i più lenti e i più leggibili.
  guard: {
    weapon: 'baton',
    attacks: [
      { id: 'manganello', name: 'Manganello', type: 'swing', range: 3.2, arc: 1.1, windup: 0.55, active: 0.2, recover: 0.6 },
      { id: 'sfollamento', name: 'Ordine di sfollamento', type: 'dash', speed: 8.5, windup: 0.45, active: 0.45, recover: 0.75 },
      { id: 'verbale', name: 'Verbale in triplice copia', type: 'volley', count: 3, spread: 0.3, speed: 9, prop: 'cube', color: 0xf2ecd8, windup: 0.6, recover: 0.7 },
    ],
  },
  // Coccodrilli: resta il loro vecchio carattere, carica e salto, più il morso
  // che il giocatore vede arrivare dalla bocca aperta.
  croc: {
    weapon: null,
    attacks: [
      { id: 'carica', name: 'Carica a pinne aperte', type: 'dash', speed: 10.5, windup: 0.35, active: 0.55, recover: 0.6 },
      { id: 'salto', name: 'Salto del coccodrillo', type: 'jump', height: 15, range: 11, speed: 17, windup: 0.5, recover: 0.9 },
    ],
  },
  // Brisé, il gatto coi guanti: zampata, balzo da rivale e gomitolo lanciato.
  cat: {
    weapon: null,
    attacks: [
      { id: 'zampata', name: 'Zampata coi guanti', type: 'swing', range: 3.0, arc: 1.5, windup: 0.42, active: 0.22, recover: 0.5, sfx: 'punch', color: 0xffffff },
      { id: 'balzo', name: 'Balzo del rivale', type: 'jump', height: 18, range: 12, speed: 18, windup: 0.55, recover: 0.8, color: 0xffffff },
      { id: 'gomitolo', name: 'Gomitolo lanciato', type: 'lob', speed: 12, gravity: 16, prop: 'orb', color: 0xd9a21e, windup: 0.6, recover: 0.7 },
    ],
  },
  // SindaKa: la Megawammer del libro, la borsetta e la delibera scritta.
  sindaca: {
    weapon: 'handbag',
    attacks: [
      { id: 'megawammer', name: 'Megawammer', type: 'ring', range: 13, speed: 17, windup: 0.7, recover: 0.9, color: 0xff5a3a, sfx: 'slam' },
      { id: 'borsetta', name: 'Borsetta dell’assessore', type: 'lob', speed: 13, gravity: 15, prop: 'handbag', color: 0xc24a9a, windup: 0.55, recover: 0.6 },
      { id: 'delibera', name: 'Delibera d’urgenza', type: 'volley', count: 4, spread: 0.4, speed: 10, prop: 'cube', color: 0xf0e8c0, windup: 0.65, recover: 0.75 },
    ],
  },
  // Neo-bigotti: sequestro delle campane e anatema amplificato.
  bigot: {
    weapon: 'megaphone',
    attacks: [
      { id: 'anatema', name: 'Anatema amplificato', type: 'ring', range: 12, speed: 16, windup: 0.65, recover: 0.85, color: 0xd9a21e, sfx: 'horn' },
      { id: 'scomunica', name: 'Scomunica a ripetizione', type: 'volley', count: 3, spread: 0.25, speed: 11, prop: 'cube', color: 0xffe9a0, windup: 0.5, recover: 0.6 },
    ],
  },
  // Cultisti del 5G: l'onda del segnale e l'interferenza a raggiera.
  cultist: {
    weapon: 'cube',
    attacks: [
      { id: 'onda5g', name: 'Onda 5G', type: 'ring', range: 12, speed: 18, windup: 0.6, recover: 0.8, color: 0xff3bd1, sfx: 'glitch' },
      { id: 'interferenza', name: 'Interferenza', type: 'burst', count: 5, speed: 8, prop: 'cube', color: 0xff3bd1, windup: 0.7, recover: 0.8, sfx: 'glitch' },
    ],
  },
  // Rapa Joe: semina il dubbio e manda in diretta il culto.
  rapajoe: {
    weapon: 'staff',
    attacks: [
      { id: 'semi', name: 'Semi del dubbio', type: 'burst', count: 6, speed: 7.5, prop: 'orb', color: 0x3aa84a, windup: 0.55, recover: 0.7 },
      { id: 'diretta', name: 'Diretta del culto', type: 'ring', range: 11, speed: 15, windup: 0.6, recover: 0.8, color: 0x44ffd6, sfx: 'glitch' },
    ],
  },
  // Il Magnate: compra tutto, poi paga in monete e in razzi personali.
  magnate: {
    weapon: 'coin',
    attacks: [
      { id: 'monete', name: 'Pioggia di monete', type: 'volley', count: 5, spread: 0.5, speed: 10, prop: 'coin', color: 0xffd23a, windup: 0.6, recover: 0.7 },
      { id: 'razzo', name: 'Razzo personale', type: 'lob', speed: 14, gravity: 12, prop: 'rocket', color: 0xff7a2a, windup: 0.75, recover: 0.9, sfx: 'rocket' },
    ],
  },
  // Il preside: righello sulle nocche e appello a sorpresa, che cade dove sei.
  principal: {
    weapon: 'ruler',
    attacks: [
      { id: 'righello', name: 'Righello sulle nocche', type: 'swing', range: 3.6, arc: 1.0, windup: 0.5, active: 0.22, recover: 0.6 },
      { id: 'appello', name: 'Appello a sorpresa', type: 'ground', count: 3, telegraph: 0.9, color: 0xf0e8c0, windup: 0.5, recover: 0.8, sfx: 'bell' },
    ],
  },
  // La mantide col rossetto: la falce del sentiero e il balzo.
  mantis: {
    weapon: 'scythe',
    attacks: [
      { id: 'falce', name: 'Falce del sentiero', type: 'swing', range: 4.2, arc: 0.9, windup: 0.45, active: 0.25, recover: 0.55 },
      { id: 'balzo', name: 'Balzo di mantide', type: 'jump', height: 16, range: 11, speed: 18, windup: 0.5, recover: 0.8, color: 0x5a9a4a },
    ],
  },
  // Sindacopo: radici in tre sogni e un ramo che passa di traverso.
  tree: {
    weapon: 'branch',
    attacks: [
      { id: 'radici', name: 'Radici nei sogni', type: 'ground', count: 4, telegraph: 1.0, radius: 1.6, color: 0x6a4a2a, windup: 0.6, recover: 0.9, sfx: 'roots' },
      { id: 'ramo', name: 'Ramo traverso', type: 'swing', range: 4.0, arc: 1.3, windup: 0.6, active: 0.25, recover: 0.7 },
    ],
  },
  // Il detective: la lente che accieca a cerchio e l'indizio che scotta.
  detective: {
    weapon: 'lens',
    attacks: [
      { id: 'lente', name: 'Colpo di lente', type: 'ring', range: 11, speed: 16, windup: 0.6, recover: 0.8, color: 0xd9b23a, sfx: 'whistle' },
      { id: 'indizio', name: 'Indizio scottante', type: 'lob', speed: 12, gravity: 15, prop: 'cube', color: 0xd9b23a, windup: 0.6, recover: 0.7 },
    ],
  },
  // Il Topo-Ragno: tela appiccicosa e imboscata dall'alto.
  spider: {
    weapon: 'web',
    attacks: [
      { id: 'tela', name: 'Tela appiccicosa', type: 'volley', count: 3, spread: 0.3, speed: 9.5, prop: 'web', color: 0xf4f4ff, windup: 0.5, recover: 0.6 },
      { id: 'imboscata', name: 'Imboscata dall’alto', type: 'jump', height: 20, range: 12, speed: 19, windup: 0.55, recover: 0.85, color: 0x8a3ab8 },
    ],
  },
  // Droni: laser di colonia in coppia e picchiata dall'alto.
  drone: {
    weapon: null,
    attacks: [
      { id: 'laser', name: 'Laser di colonia', type: 'volley', count: 2, spread: 0.12, speed: 16, prop: 'orb', color: 0xff4040, windup: 0.5, recover: 0.6, sfx: 'sizzle' },
      { id: 'picchiata', name: 'Picchiata', type: 'jump', height: 14, range: 10, speed: 17, windup: 0.45, recover: 0.7, color: 0xff4040 },
    ],
  },
  // Creature del bosco: spore in tutte le direzioni e una maledizione lenta.
  magic: {
    weapon: 'staff',
    attacks: [
      { id: 'spore', name: 'Spore del bosco', type: 'burst', count: 5, speed: 7, prop: 'orb', color: 0xff7ae8, windup: 0.6, recover: 0.8, sfx: 'bubble' },
      { id: 'maledizione', name: 'Maledizione lenta', type: 'lob', speed: 10, gravity: 13, prop: 'orb', color: 0xff7ae8, windup: 0.7, recover: 0.8, sfx: 'sizzle' },
    ],
  },
  // Marie Antoine, la maga da palestra: un anello di stelline che si allarga e
  // il razzo pupazzo lanciato a parabola. È il boss della lezione di prova,
  // quindi due mosse sole, lente e con la posa lunga: si leggono prima che
  // arrivino, che è tutto quello che deve insegnare.
  mago: {
    weapon: 'staff',
    attacks: [
      { id: 'stelline', name: 'Anello di stelline', type: 'ring', range: 10, speed: 12, windup: 0.9, recover: 1.0, color: 0xffe08a, sfx: 'harp' },
      { id: 'pupazzo', name: 'Razzo pupazzo', type: 'lob', speed: 10, gravity: 14, prop: 'rocket', color: 0xff6ad5, windup: 0.8, recover: 0.9, sfx: 'rocket' },
    ],
  },
  // Il solito coyote: scatto e bomba a mano, come in un duello del deserto.
  coyote: {
    weapon: null,
    attacks: [
      { id: 'scatto', name: 'Scatto del deserto', type: 'dash', speed: 11, windup: 0.4, active: 0.5, recover: 0.7 },
      { id: 'bomba', name: 'Bomba a mano', type: 'lob', speed: 12, gravity: 18, prop: 'cube', color: 0x3a3a3a, windup: 0.6, recover: 0.8 },
    ],
  },
};

/** Per un tipo non previsto: salto e onda d'urto, il vecchio boss generico. */
const FALLBACK_KIT = {
  weapon: null,
  attacks: [
    { id: 'salto', name: 'Salto', type: 'jump', height: 15, range: 12, speed: 17, windup: 0.6, recover: 0.9 },
    { id: 'onda', name: 'Onda d’urto', type: 'ring', range: 12, speed: 17, windup: 0.7, recover: 0.9 },
  ],
};

/** Tipi con un repertorio proprio, in ordine alfabetico: serve ai test e al README. */
export const BOSS_KINDS = Object.keys(KITS).sort();

const clamp = (value, min, max, fallback) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

/** Ogni numero passa di qui: un attacco impossibile non deve arrivare al gioco. */
export function normalizeAttack(raw = {}, index = 0) {
  const type = BOSS_ATTACK_TYPES.includes(raw.type) ? raw.type : 'swing';
  const base = BASE[type];
  const attack = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `attacco-${index}`,
    name: typeof raw.name === 'string' && raw.name ? raw.name : 'Attacco',
    type,
    windup: clamp(raw.windup, 0.25, 1.4, base.windup),
    active: clamp(raw.active, 0.05, 1.2, base.active),
    recover: clamp(raw.recover, 0.1, 1.5, base.recover),
    range: clamp(raw.range, 1, 16, base.range ?? 3.2),
    arc: clamp(raw.arc, 0.2, Math.PI, base.arc ?? 1),
    speed: clamp(raw.speed, 1, 24, base.speed ?? 9),
    gravity: clamp(raw.gravity, 0, 40, base.gravity ?? 0),
    lift: clamp(raw.lift, 0, 12, base.lift ?? 0),
    count: Math.round(clamp(raw.count, 1, 8, base.count ?? 1)),
    spread: clamp(raw.spread, 0, 1.6, base.spread ?? 0),
    height: clamp(raw.height, 6, 26, base.height ?? 15),
    telegraph: clamp(raw.telegraph, 0.2, 2, base.telegraph ?? 0.9),
    radius: clamp(raw.radius, 0.3, 3, base.radius ?? 0.6),
    prop: typeof raw.prop === 'string' && raw.prop ? raw.prop : (base.prop ?? 'orb'),
    color: Number.isFinite(Number(raw.color)) ? Number(raw.color) : (base.color ?? 0xffd23a),
    sfx: typeof raw.sfx === 'string' && raw.sfx ? raw.sfx : base.sfx,
    telegraphSfx: typeof raw.telegraphSfx === 'string' && raw.telegraphSfx ? raw.telegraphSfx : 'clang',
  };
  // Un'onda circolare dura quanto mette ad arrivare in fondo, altrimenti si
  // spegne prima di toccare chi sta al bordo dell'arena.
  if (type === 'ring') attack.active = clamp(attack.range / attack.speed, 0.2, 1.6, attack.active);
  return attack;
}

/**
 * Il repertorio di un boss. Restituisce sempre una copia con attacchi
 * normalizzati: chi chiama non può rompere la tabella dall'esterno.
 */
export function bossKit(kind) {
  const source = KITS[kind] || FALLBACK_KIT;
  return {
    kind: KITS[kind] ? kind : 'fallback',
    weapon: typeof source.weapon === 'string' && source.weapon ? source.weapon : null,
    attacks: source.attacks.map((attack, index) => normalizeAttack(attack, index)),
  };
}

/** Il primo attacco che corrisponde a un tipo: comodo nei test e nei messaggi. */
export function attackOfType(kit, type) {
  return (kit?.attacks || []).find((attack) => attack.type === type) || null;
}

/** Nomi degli attacchi di un tipo, in fila: serve al README e ai test. */
export function attackNames(kind) {
  return bossKit(kind).attacks.map((attack) => attack.name);
}
