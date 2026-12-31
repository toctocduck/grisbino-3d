// Le prove della zona 0, in dati e in funzioni pure.
//
// Ogni lezione introduce una cosa nuova e la fa provare davvero: un obiettivo
// per volta, annunciato con un avviso che si chiude premendo un tasto, contato
// mentre succede, chiuso quando la prova riesce. La lezione 5 è quella delle
// cose che prima non si potevano provare: il Colpo di basso, i tre tasti dei
// poteri, il tiro. Marie Antoine fa da boss amichevole, quindi i colpi si
// provano senza rischiare la vita.
//
// Forma di un obiettivo:
//   id     nome corto e unico nel gioco (serve ai test e ai salvataggi futuri)
//   title  titolo dell'avviso
//   text   cosa fare, con i tasti veri e il motivo per cui si fa
//   short  una riga per il contatore in HUD mentre l'obiettivo è aperto
//   on     i segnali che contano come prova riuscita (vedi TUTORIAL_TAGS)
//   need   quante volte ripeterlo: uno per i salti, tre per le azioni
//   seconds  true = `need` sono secondi di azione continua, non ripetizioni
//   spawn / clear  corpi che entrano in scena all'apertura e se ne vanno alla
//                  chiusura (le due guardie della prova dello scudo)
//
// I segnali arrivano dall'orchestratore (src/main/tutorial.js), che li legge
// dagli eventi del giocatore: qui non si conosce né il DOM né three.

/**
 * Segnali che un obiettivo può aspettare. Sono gli effetti, non i tasti: la
 * prova dello scudo conta il colpo assorbito, non il tasto 1 premuto, e quella
 * del vento conta il salto fatto con il vento addosso. Premere il tasto e
 * basta non deve mai chiudere un obiettivo.
 */
export const TUTORIAL_TAGS = [
  'move', 'jump', 'double', 'glide', 'charge', 'slap', 'shot', 'freeShot',
  'boostJump', 'shieldBlock', 'bossHit',
];

/** Come si chiama ogni tasto, per i testi degli avvisi. */
export const TUTORIAL_KEYS = {
  move: 'WASD (levetta sul telefono)',
  jump: 'SPAZIO (SALTO)',
  charge: 'SHIFT (TURBO)',
  slap: 'E (ATTACCA)',
  shot: 'Q o click sinistro (COLPO)',
  scudo: '1', fette: '2', vento: '3',
  continue: 'SPAZIO', continueTouch: 'tocca qui',
};

/** Le prove, lezione per lezione. La lezione 4 non ne ha: non insegna niente. */
export const TUTORIAL_STEPS = {
  'intro-1': [
    {
      id: 'muoviti',
      title: 'Muoversi',
      short: 'Muoviti per due secondi',
      text: 'La prima cosa è spostarsi. WASD per camminare, il mouse per girare la camera; sul telefono la levetta sotto il pollice e uno striscio col dito per guardarti intorno. Il tasto V cambia visuale: nelle due viste tecniche, la laterale e l’isometrica, la telecamera è fissa e il mouse non la gira. Cammina finché il contatore arriva a 2.',
      on: ['move'], need: 2, seconds: true,
    },
    {
      id: 'salto',
      title: 'Salto',
      short: 'Salta una volta',
      text: 'Premi SPAZIO: Grisbino salta. Quanto tieni premuto decide quanto sale: un colpetto è un saltino, una pressione lunga è un salto vero. Salta una volta.',
      on: ['jump'], need: 1,
    },
  ],
  'intro-2': [
    {
      id: 'doppio-salto',
      title: 'Doppio salto',
      short: 'Doppio salto, una volta',
      text: 'In aria, premi SPAZIO una seconda volta: Grisbino fa un altro salto. Copre i gradini che un salto solo non passa. Provalo una volta.',
      on: ['double'], need: 1,
    },
    {
      id: 'turbo',
      title: 'TURBO',
      short: 'Tre TURBO',
      text: 'SHIFT fa partire Grisbino a razzo per mezzo secondo e spazza via quello che ha dietro. Non è una corsa: è uno scatto con la gamba tesa. Tre volte.',
      on: ['charge'], need: 3,
    },
  ],
  'intro-3': [
    {
      id: 'planata',
      title: 'Planata',
      short: 'Una planata',
      text: 'Dopo il doppio salto, tieni ancora premuto SPAZIO mentre cadi: Grisbino apre il deltaplano, scende piano e va più veloce. È il terzo salto, quello che non sale, e attraversa il vuoto. Provane una.',
      on: ['glide'], need: 1,
    },
  ],
  'intro-5': [
    {
      id: 'colpo-di-basso',
      title: 'Colpo di basso',
      short: 'Tre colpi a segno',
      text: 'Premi E davanti a Marie Antoine: parte il colpo di basso, che spazza quello che Grisbino ha davanti. Lo scudo da palestra lo assorbe. Tre colpi a segno.',
      on: ['slap'], need: 3,
    },
    {
      id: 'tiro',
      title: 'Lancio',
      short: 'Tre tiri',
      text: 'Premi Q, o il tasto sinistro del mouse: parte la palla di pelo, a parabola. Ogni tiro consuma una carica del caricatore, che si riempie a ogni tappa, ai checkpoint e abbattendo nemici. Tre tiri.',
      on: ['shot'], need: 3,
    },
    {
      id: 'scudo',
      title: 'Tasto 1 · Scudo di mozzarella',
      short: 'Premi 1, poi fatti toccare',
      text: 'Premi 1: lo scudo di mozzarella regge dodici secondi. Poi fatti toccare da una delle due guardie: il colpo si ferma sullo scudo, il lampo bianco lo segnala, la salute non scende. Le guardie tolgono vita: i colpi di Marie Antoine no.',
      on: ['shieldBlock'], need: 1, spawn: 'guards',
    },
    {
      id: 'colpi-illimitati',
      title: 'Tasto 2 · Colpi illimitati',
      short: 'Premi 2 e spara',
      text: 'Premi 2: per quindici secondi i tiri non consumano munizioni. Spara una volta, con Q o col tasto sinistro: il colpo parte lo stesso e il caricatore resta pieno.',
      on: ['freeShot'], need: 1,
    },
    {
      id: 'vento',
      title: 'Tasto 3 · Vento in coda',
      short: 'Premi 3 e salta',
      text: 'Premi 3: per diciotto secondi corri il 45 per cento più veloce e salti più in alto. Salta una volta con il vento addosso e guarda quanto sale.',
      on: ['boostJump'], need: 1,
    },
    {
      id: 'colpo-di-marie',
      title: 'Il duello',
      short: 'Fatti colpire da Marie Antoine',
      text: 'Fatti colpire da Marie Antoine: le stelline escono dal cappello e il razzo pupazzo arriva a parabola. Guarda la posa, l’arma che sale, poi scende, e il colpo che arriva dopo. I suoi colpi non tolgono vita; fuori dal cortile uno così toglie due punti di salute.',
      on: ['bossHit'], need: 1, clear: 'guards',
    },
  ],
};

/** Gli obiettivi di una lezione, o un elenco vuoto. */
export function tutorialSteps(levelId) {
  const steps = TUTORIAL_STEPS[levelId];
  return Array.isArray(steps) ? steps : [];
}

/** Quanti obiettivi ha una lezione: serve all'HUD e ai test. */
export function tutorialStepCount(levelId) {
  return tutorialSteps(levelId).length;
}

/**
 * Le prove aprono i poteri di prova: gli stessi tre tasti, senza consumare
 * cariche del salvataggio e senza sbloccarli per le zone vere.
 */
export function tutorialTraining(levelId) {
  return tutorialSteps(levelId).some((step) => step.id === 'scudo');
}

/**
 * Stato di una lezione. `index` è l'obiettivo aperto, `count` quante volte è
 * già riuscito, `done` gli id superati in ordine. Mutato da `tutorialTick`,
 * come le entità del gioco: chi chiama tiene un riferimento solo.
 */
export function createTutorial(levelId) {
  const steps = tutorialSteps(levelId);
  return {
    level: String(levelId || ''),
    steps,
    index: 0,
    count: 0,
    done: [],
    finished: steps.length === 0,
    prompted: false,
  };
}

/** L'obiettivo aperto, o null a lezione conclusa. */
export function tutorialStep(state) {
  if (!state || state.finished) return null;
  return state.steps[state.index] || null;
}

/** Riga per l'HUD: titolo, contatore e posizione nella serie. */
export function tutorialProgress(state) {
  const step = tutorialStep(state);
  if (!step) return null;
  const need = Math.max(1, Number(step.need) || 1);
  const count = Math.min(need, Math.max(0, Number(state.count) || 0));
  return {
    id: step.id,
    title: step.title,
    short: step.short || step.title,
    need,
    count,
    seconds: step.seconds === true,
    index: Math.min(state.steps.length, state.index + 1),
    total: state.steps.length,
    label: `Prova ${Math.min(state.steps.length, state.index + 1)}/${state.steps.length} · ${step.title}`,
  };
}

/**
 * Fa avanzare la lezione con i segnali arrivati in questo fotogramma.
 * @param {object} state stato di createTutorial
 * @param {string[]} tags segnali visti adesso
 * @param {number} dt secondi passati, per gli obiettivi a tempo
 * @returns {{completed:object|null, finished:boolean, step:object|null, progress:object|null}}
 */
export function tutorialTick(state, tags = [], dt = 0) {
  const empty = { completed: null, finished: Boolean(state?.finished), step: tutorialStep(state), progress: tutorialProgress(state) };
  const step = tutorialStep(state);
  if (!step) return empty;
  const fired = new Set(Array.isArray(tags) ? tags : []);
  const on = Array.isArray(step.on) ? step.on : [];
  if (!on.some((tag) => fired.has(tag))) return empty;
  const seconds = step.seconds === true;
  state.count += seconds ? Math.max(0, Number(dt) || 0) : 1;
  const need = Math.max(1, Number(step.need) || 1);
  // Il confronto tollera i millesimi dei secondi: due secondi di cammino sono
  // due, non uno e novecentonovantanove.
  if (state.count + 1e-6 < need) return { completed: null, finished: false, step, progress: tutorialProgress(state) };
  const completed = step;
  state.done.push(step.id);
  state.index += 1;
  state.count = 0;
  state.finished = state.index >= state.steps.length;
  return { completed, finished: state.finished, step: tutorialStep(state), progress: tutorialProgress(state) };
}
