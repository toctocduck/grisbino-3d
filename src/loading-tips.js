// Consigli delle schermate di caricamento.
//
// Ogni consiglio dice una cosa vera del gioco, verificabile nel codice, con le
// parole di chi sta imparando: niente elenco di funzioni, niente gergo.
//
// La regola di scrittura, dopo le figure barbine: un fatto per frase, niente
// due metafore appaiate dopo i due punti, niente «X, non Y» a effetto. Se il
// latte è una chiazza su cui si scivola, si scrive così; se la trappola per
// topi è una trappola per topi che fa male, non è un topo che morde. Il
// pulsante, se serve, sta in `keys` e diventa un tasto disegnato.
//
// Chi sceglie il consiglio è `pickLoadingTip`: guarda che cosa ha davanti il
// livello (boss, fette, trappole, ondate) e pesca dal gruppo giusto, senza
// ripetere lo stesso consiglio due caricamenti di fila.

/** Tutti i consigli. `tags` decide in quali livelli ha senso proporli. */
export const LOADING_TIPS = [
  {
    id: 'salto-doppio',
    title: 'Salto e doppio salto',
    line: 'Premi salto per staccare, poi di nuovo mentre sei in aria: il secondo salto ti porta più lontano. Tenendo premuto plani.',
    keys: ['Spazio'],
    tags: ['movement'],
  },
  {
    id: 'bordo',
    title: 'Parti dal bordo',
    line: 'Le isole sono larghe, i vuoti in mezzo no. Salta partendo dal bordo: dal centro non arrivi.',
    tags: ['movement'],
  },
  {
    id: 'turbo',
    title: 'Il TURBO è anche un’arma',
    line: 'Shift fa scattare il gatto e lascia una puzzetta che ferisce chi ti sta dietro. Lo scatto allunga anche il salto.',
    keys: ['Shift'],
    tags: ['movement', 'combat'],
  },
  {
    id: 'basso',
    title: 'Il colpo di basso',
    line: 'Il colpo di basso arriva solo davanti a te. Se un nemico non lo sente, prova il TURBO.',
    keys: ['E'],
    tags: ['combat'],
  },
  {
    id: 'lancio',
    title: 'Il colpo che lanci',
    line: 'Ogni nemico abbattuto ti restituisce un colpo. I colpi lanciati feriscono qualsiasi nemico, con Q o col tasto sinistro.',
    keys: ['Q'],
    tags: ['combat'],
  },
  {
    id: 'debolezza',
    title: 'Se non fa danno, cambia mossa',
    line: 'Alcune guardie ridono del colpo di basso e temono il TURBO, altre il contrario. Prova e guarda la reazione.',
    tags: ['combat'],
  },
  {
    id: 'onda',
    title: 'L’onda si salta',
    line: 'L’onda d’urto del boss corre rasoterra. Salta e ti passa sotto.',
    keys: ['Spazio'],
    tags: ['boss'],
  },
  {
    id: 'annuncio',
    title: 'Il boss si annuncia',
    line: 'Prima di colpire il boss annuncia la mossa. Quell’attimo serve a spostarti di lato.',
    tags: ['boss'],
  },
  {
    id: 'colpo-boss',
    title: 'Un colpo del boss toglie due punti',
    line: 'La barra ha tre punti: dopo un colpo del boss ne resta uno, e il secondo costa la vita.',
    tags: ['boss'],
  },
  {
    id: 'amplificatore',
    title: 'L’amplificatore è il checkpoint',
    line: 'L’amplificatore salva il checkpoint e ricarica i colpi. La musica resta al suo tempo.',
    tags: ['pickup'],
  },
  {
    id: 'fette',
    title: 'Le fette sono punti',
    line: 'Le fette fanno punti e basta. I colpi lanciati sono un’altra cosa: si vedono in alto.',
    tags: ['pickup'],
  },
  {
    id: 'vite',
    title: 'Sette vite, poi si cambia',
    line: 'I cuori in alto sono le vite. Quando finiscono comanda un amico, e chi è caduto resta fuori per tutta la zona.',
    tags: ['meta'],
  },
  {
    id: 'caduta',
    title: 'Cadere costa una vita',
    line: 'Cadere nel vuoto toglie una vita e ti rimette al checkpoint. Se era l’ultima entra il compagno successivo, e senza compagni la partita finisce.',
    tags: ['movement', 'meta'],
  },
  {
    id: 'poteri',
    title: 'Tre poteri, tre tasti',
    line: 'Uno è lo scudo, due i tiri gratis, tre la corsa col vento. Ogni uso spende una carica.',
    keys: ['1', '2', '3'],
    tags: ['power'],
  },
  {
    id: 'scudo',
    title: 'Lo scudo non ferma il vuoto',
    line: 'Lo scudo assorbe i colpi dei nemici per dodici secondi. Le cadute no.',
    tags: ['power'],
  },
  {
    id: 'portale',
    title: 'Il portale si apre a obiettivi finiti',
    line: 'Il portale si apre quando il messaggio in alto è vuoto: fette, boss, amici o stivale.',
    tags: ['meta'],
  },
  {
    id: 'camera',
    title: 'La camera si aggancia',
    line: 'In pausa, con C, la camera resta dietro al personaggio. Il mouse non serve più.',
    keys: ['P', 'C'],
    tags: ['meta'],
  },
  {
    id: 'latte',
    title: 'Sul latte si scivola',
    line: 'La chiazza di sbobbalatte rallenta chi ci cammina sopra. Il TURBO passa dritto.',
    tags: ['movement', 'combat'],
  },
  {
    id: 'robot',
    title: 'Il robot in ricarica non viene colpito',
    line: 'Mentre il robot ricarica nessun attacco lo colpisce. La percentuale sale da zero a cento.',
    tags: ['meta'],
  },
  {
    id: 'contatto',
    title: 'Il contatto costa un punto',
    line: 'Sbattere contro un nemico toglie un punto su tre. I colpi del boss ne tolgono due.',
    tags: ['combat', 'boss'],
  },
  {
    id: 'arena',
    title: 'Le zone dell’arena',
    line: 'Nell’arena una zona nuova si apre ogni tre ondate, e i nemici entrano a gruppi, non tutti insieme.',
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
