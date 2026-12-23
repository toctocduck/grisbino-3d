// Consigli delle schermate di caricamento.
//
// Ogni consiglio dice una cosa vera del gioco, verificabile nel codice, con le
// parole di chi sta imparando: niente elenco di funzioni, niente gergo. Il
// pulsante, se serve, sta in `keys` e diventa un tasto disegnato; la logica sta
// in `line`, una riga sola.
//
// Chi sceglie il consiglio è `pickLoadingTip`: guarda che cosa ha davanti il
// livello (boss, fette, trappole, ondate) e pesca dal gruppo giusto, senza
// ripetere lo stesso consiglio due caricamenti di fila.

/** Tutti i consigli. `tags` decide in quali livelli ha senso proporli. */
export const LOADING_TIPS = [
  {
    id: 'salto-doppio',
    title: 'Due salti, non uno',
    line: 'Premi salto una volta per staccare, la seconda a mezz’aria per allungare. Tieni premuto e plani.',
    keys: ['Spazio'],
    tags: ['movement'],
  },
  {
    id: 'bordo',
    title: 'Parti dal bordo',
    line: 'Le isole sono larghe, i vuoti no: se salti dal bordo ce la fai, se salti dal centro cadi.',
    tags: ['movement'],
  },
  {
    id: 'turbo',
    title: 'Il TURBO è anche un’arma',
    line: 'Lo scatto con puzzetta ferisce chi ti sta dietro e allunga il salto. Serve a scappare e a colpire.',
    keys: ['Shift'],
    tags: ['movement', 'combat'],
  },
  {
    id: 'basso',
    title: 'Il colpo di basso',
    line: 'Colpisce davanti a te. Se un nemico non se ne accorge, il problema non è la mira: è la mossa.',
    keys: ['E'],
    tags: ['combat'],
  },
  {
    id: 'lancio',
    title: 'Il colpo che lanci',
    line: 'Un tiro alla volta, e ogni nemico abbattuto te ne ridà uno. I colpi lanciati feriscono tutti.',
    keys: ['Q'],
    tags: ['combat'],
  },
  {
    id: 'debolezza',
    title: 'Se non fa danno, cambia mossa',
    line: 'Alcune guardie ridono del colpo di basso e temono il TURBO. Altre il contrario. Prova e guarda.',
    tags: ['combat'],
  },
  {
    id: 'onda',
    title: 'L’onda si salta',
    line: 'L’onda d’urto del boss corre rasoterra: a mezz’aria non ti prende. Salta quando ti arriva addosso.',
    keys: ['Spazio'],
    tags: ['boss'],
  },
  {
    id: 'annuncio',
    title: 'Il boss si annuncia',
    line: 'Prima di colpire si carica e resta fermo un attimo: quello è il momento di spostarti, non di attaccare.',
    tags: ['boss'],
  },
  {
    id: 'colpo-boss',
    title: 'Un colpo di boss pesa',
    line: 'Toglie due punti su tre di barra: uno solo e sei quasi a terra. Meglio schivare che scambiare colpi.',
    tags: ['boss'],
  },
  {
    id: 'amplificatore',
    title: 'L’amplificatore non è solo musica',
    line: 'Accende la traccia a un tempo e mezzo, salva il checkpoint e ricarica i colpi. Prendilo sempre.',
    tags: ['pickup'],
  },
  {
    id: 'fette',
    title: 'Le fette sono punti',
    line: 'Non sono munizioni: si raccolgono e basta. Quello che lanci è un’altra cosa, e si vede in alto.',
    tags: ['pickup'],
  },
  {
    id: 'vite',
    title: 'Sette vite, poi si cambia',
    line: 'I cuori in alto sono le vite. Quando finiscono comanda un amico, e chi cade resta fuori per la zona.',
    tags: ['meta'],
  },
  {
    id: 'caduta',
    title: 'Cadere non ti uccide',
    line: 'Nel vuoto perdi tempo, non vite: torni al checkpoint. Preoccupati della barra, non del baratro.',
    tags: ['movement', 'meta'],
  },
  {
    id: 'poteri',
    title: 'Tre poteri, tre tasti',
    line: 'Uno è lo scudo, due i tiri gratis, tre la corsa col vento. Ogni uso consuma una carica.',
    keys: ['1', '2', '3'],
    tags: ['power'],
  },
  {
    id: 'scudo',
    title: 'Lo scudo non ferma il vuoto',
    line: 'Assorbe i colpi dei nemici per dodici secondi. Le cadute fanno male lo stesso.',
    tags: ['power'],
  },
  {
    id: 'portale',
    title: 'Il portale chiede una cosa',
    line: 'Il messaggio in alto dice che cosa manca: fette, boss, amici o lo stivale. Fatta quella, si apre.',
    tags: ['meta'],
  },
  {
    id: 'camera',
    title: 'La camera si aggancia',
    line: 'In pausa, con C, la camera resta dietro al personaggio: niente più mouse per guardarti intorno.',
    keys: ['P', 'C'],
    tags: ['meta'],
  },
  {
    id: 'latte',
    title: 'La chiazza bianca scivola',
    line: 'Sopra il latte che cola non freni e non giri. Il TURBO invece passa dritto: usalo lì.',
    tags: ['movement', 'combat'],
  },
  {
    id: 'robot',
    title: 'Il robot in ricarica è invisibile',
    line: 'Quando la batteria si svuota nessun attacco lo prende, e la percentuale sale da zero a cento.',
    tags: ['meta'],
  },
  {
    id: 'contatto',
    title: 'Il contatto costa un punto',
    line: 'Sbattere contro un nemico toglie un punto su tre. Un colpo annunciato del boss ne toglie due.',
    tags: ['combat', 'boss'],
  },
  {
    id: 'arena',
    title: 'Guarda i cancelli',
    line: 'Nell’arena i nemici entrano dai cunicoli aperti, non dal centro: tieni d’occhio i lati.',
    tags: ['waves'],
  },
];

/**
 * I tag in ordine di priorità: se un livello ha i boss, il consiglio sui boss
 * viene prima di quello sui salti, che il giocatore conosce già.
 */
export const TIP_PRIORITY = Object.freeze(['boss', 'waves', 'pickup', 'movement', 'combat', 'power', 'meta']);

/** Tag che hanno senso per un livello, in ordine di priorità. */
export function tipTagsFor(def = {}) {
  const rules = def.rules || {};
  // Salto, combattimento, poteri e regole generali valgono sempre: sono il
  // mestiere di base, e un consiglio su quelli non è mai sbagliato.
  const wanted = new Set(['meta', 'movement', 'combat', 'power']);
  if (rules.bossCount || def.bossMap === true) wanted.add('boss');
  if (def.waveArena) wanted.add('waves');
  if (rules.gemGoal) wanted.add('pickup');
  if (rules.alternateWeak || rules.crumblingPlatforms || rules.movingPlatforms || rules.wind || rules.slip) {
    wanted.add('movement');
    wanted.add('combat');
  }
  if (def.tutorial || (Array.isArray(def.traps) && def.traps.includes('latte'))) wanted.add('movement');
  return TIP_PRIORITY.filter((tag) => wanted.has(tag));
}

/**
 * I consigli che hanno almeno un tag in comune col livello, i più mirati prima.
 * Conta il tag più specifico: un consiglio sui boss batte uno sui salti anche
 * se questo ne copre due.
 */
export function tipCandidates(def = {}, tips = LOADING_TIPS) {
  const wanted = tipTagsFor(def);
  const weight = new Map(wanted.map((tag, index) => [tag, wanted.length - index]));
  const score = (tip) => {
    const own = (tip.tags || []).filter((tag) => weight.has(tag));
    const best = own.reduce((top, tag) => Math.max(top, weight.get(tag) || 0), 0);
    return best + own.length * 0.01;
  };
  return [...tips].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
}

/** Numero stabile da una stringa: serve a pescare sempre lo stesso consiglio. */
function hashText(text) {
  let hash = 2166136261;
  const value = String(text ?? '');
  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  }
  return hash >>> 0;
}

/**
 * Un consiglio per questa tappa, sempre lo stesso per la stessa tappa, evitando
 * i quattro già visti. Se non c'è scelta si riparte dal primo.
 */
export function pickLoadingTip(def = {}, options = {}) {
  const tips = Array.isArray(options.tips) && options.tips.length ? options.tips : LOADING_TIPS;
  const recent = Array.isArray(options.recent) ? options.recent.slice(0, 4) : [];
  const salt = Number.isFinite(options.salt) ? Math.floor(options.salt) : 0;
  const ordered = tipCandidates(def, tips);
  const fresh = ordered.filter((tip) => !recent.includes(tip.id));
  const pool = fresh.length ? fresh : ordered;
  const index = hashText(`${def.id || def.code || 'livello'}:${salt}`) % pool.length;
  return pool[index];
}
