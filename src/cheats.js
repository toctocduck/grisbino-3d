// Codici della pseudo-console: si apre con \ , mette il gioco in pausa e
// ascolta una riga di comando, come la console di un certo RPG del Nord.
//
// Due famiglie di codici:
//  - banali, che sistemano i conti: sblocco delle tappe, amici liberati,
//    munizioni infinite, cuori pieni;
//  - strampalati, che cambiano la fisica e le proporzioni come i trucchi dei
//    platform 3D a 64 bit: gigante, piccolissimo, salto lunare, testa enorme,
//    tempo rallentato, nemici congelati.
//
// I codici restano nella sessione, non nel salvataggio. Fanno eccezione quelli
// che toccano l'avanzamento (sblocca) e i cuori: quelli scrivono nel
// salvataggio, perché il loro mestiere è proprio cambiare l'avanzamento.
// «amici» invece svela e basta: mostra e arruola tutti e trenta per la sessione,
// ma non tocca progress.friends, quindi alla partita dopo restano visibili solo
// gli amici davvero liberati.
import { LEVELS, CHARACTERS } from './levels.js';
import { RUSH_FRIEND } from './boss-rush.js';

/** Interruttori semplici: on/off, senza valori da ricordare. */
export const CHEAT_FLAGS = Object.freeze([
  'god', 'infiniteAmmo', 'freeze', 'giant', 'tiny', 'moon', 'turbo', 'slow', 'head', 'disco',
  // Non è fisica né mondo: cambia come la scena viene disegnata, vedi
  // src/remaster.js. Sta qui perché deve accendersi e spegnersi con gli altri.
  'remaster',
]);

export function createCheatState() {
  const state = {};
  for (const flag of CHEAT_FLAGS) state[flag] = false;
  return state;
}

export function resetCheats(state) {
  if (!state || typeof state !== 'object') return createCheatState();
  for (const flag of CHEAT_FLAGS) state[flag] = false;
  return state;
}

/**
 * Valori effettivi dei codici attivi. Stanno qui, in un posto solo, così la
 * fisica, il modello e l'interfaccia leggono gli stessi numeri.
 */
export function cheatMods(state = {}) {
  const giant = state.giant === true;
  const tiny = state.tiny === true && !giant;
  return Object.freeze({
    scale: giant ? 2.4 : tiny ? 0.34 : 1,
    speed: (state.turbo === true ? 2.5 : 1) * (giant ? 1.2 : tiny ? 1.4 : 1),
    jump: (state.moon === true ? 2.2 : 1) * (giant ? 1.25 : tiny ? 0.9 : 1),
    gravity: state.moon === true ? 0.45 : 1,
    head: state.head === true ? 2.1 : 1,
    time: state.slow === true ? 0.35 : 1,
  });
}

/** Copia i codici attivi sul giocatore: la fisica legge solo campi suoi. */
export function applyCheatMods(player, state) {
  if (!player) return null;
  const mods = cheatMods(state);
  player.cheatScale = mods.scale;
  player.cheatSpeed = mods.speed;
  player.cheatJump = mods.jump;
  player.cheatGravity = mods.gravity;
  player.cheatHead = mods.head;
  player.godMode = state.god === true;
  return mods;
}

export function cheatTimeScale(state) { return cheatMods(state).time; }

/**
 * Gli amici che si liberano in gabbia, senza doppioni, nell'ordine delle schede.
 * Gioppino resta fuori di proposito: non è in nessuna gabbia e il solo modo di
 * averlo è svuotare la Gabbia dei Sette, quindi nemmeno un codice può
 * regalarlo senza togliere senso al premio.
 */
export function allFriendNames() {
  return [...new Set(Object.values(CHARACTERS).map((character) => character.name))]
    .filter((name) => name !== RUSH_FRIEND);
}

/**
 * Segna come completate tutte le tappe: le zone si aprono a cascata perché il
 * blocco successivo guarda l'ultima tappa del precedente. Ritorna quante tappe
 * sono passate da non completate a completate.
 */
export function unlockAllLevels(progress) {
  let opened = 0;
  for (const level of LEVELS) {
    const previous = progress.best?.[level.id] || {};
    if (previous.done !== true) opened++;
    progress.best[level.id] = { ...previous, done: true };
  }
  // Il grimaldello apre anche la consegna di Marie Antoine: quattro stivali,
  // basso e fondina. Altrimenti aprirebbe zone che Grisbino non può giocare.
  progress.boots = 4;
  progress.kit = { bass: true, slices: true };
  return opened;
}

/**
 * Le ultime tappe non guardano le tappe precedenti ma il numero di amici
 * liberati. Il codice «sblocca» deve quindi liberare anche il minimo che serve,
 * altrimenti resterebbe chiusa la coda del gioco. Aggiunge nomi veri, non
 * numeri inventati, così la raccolta resta coerente.
 */
export function friendsNeededForLevels(progress) {
  const required = LEVELS.reduce((max, level) => Math.max(max, Number(level.requires) || 0), 0);
  const freed = Array.isArray(progress.friends) ? progress.friends : [];
  return Math.max(0, required - freed.length);
}

/** Aggiunge alla raccolta i primi amici mancanti fino a soddisfare le tappe. */
export function freeFriendsForLevels(progress) {
  const missing = friendsNeededForLevels(progress);
  if (missing === 0) return 0;
  const current = Array.isArray(progress.friends) ? [...progress.friends] : [];
  const spare = allFriendNames().filter((name) => !current.includes(name));
  const added = spare.slice(0, missing);
  progress.friends = [...current, ...added];
  return added.length;
}

/** Ritrova un livello da un numero (1-based) o da un pezzo di nome. */
export function findLevelIndex(query) {
  const text = String(query ?? '').trim().toLowerCase();
  if (!text) return -1;
  const flat = (value) => String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const number = Number(text);
  if (Number.isInteger(number) && number >= 1 && number <= LEVELS.length) return number - 1;
  const target = flat(text);
  const byId = LEVELS.findIndex((level) => flat(level.id) === target);
  if (byId >= 0) return byId;
  const byName = LEVELS.findIndex((level) => flat(level.name) === target);
  if (byName >= 0) return byName;
  const byStart = LEVELS.findIndex((level) => flat(level.name).startsWith(target));
  if (byStart >= 0) return byStart;
  return LEVELS.findIndex((level) => flat(level.name).includes(target));
}

/** Ritrova un amico giocabile dal nome, anche scritto a metà o senza accenti. */
export function findFriendName(query) {
  const text = String(query ?? '').trim().toLowerCase();
  if (!text) return null;
  const names = allFriendNames();
  const flat = (value) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return names.find((name) => flat(name) === flat(text))
    || names.find((name) => flat(name).startsWith(flat(text)))
    || null;
}

const ok = (text) => ({ ok: true, text });
const fail = (text) => ({ ok: false, text });
const toggleText = (on, onText, offText) => (on ? onText : offText);

/**
 * Elenco dei codici, nell'ordine in cui compaiono nell'aiutino e nel README.
 * Il nome è solo la parola da digitare: `summary` dice l'effetto con i numeri,
 * senza raccontare il personaggio dietro il nome, perché chi apre l'aiutino
 * deve capire cosa cambia, non chi lo cambia. `run` riceve (ctx, args) e
 * ritorna { ok, text }: nessun comando parla direttamente al DOM, così i test
 * possono eseguirli con un contesto finto.
 */
export const CHEAT_COMMANDS = Object.freeze([
  {
    id: 'aiutino', aliases: ['comandi', 'help', 'aiuto', 'elenco', '?'], usage: 'aiutino', family: 'console',
    summary: 'stampa questo elenco: uso, effetto e alias di ogni codice, divisi per famiglia',
    run: () => ({ ok: true, text: cheatCatalog(), catalog: cheatCatalogData() }),
  },
  {
    id: 'grimaldello', aliases: ['sblocca', 'unlock', 'sbloccatutto'], usage: 'grimaldello', family: 'conti', saves: true,
    summary: 'completa tutte e 60 le tappe, porta gli amici liberati ad almeno 5, assegna i quattro stivali e il kit completo; scrive nel salvataggio',
    run: (ctx) => {
      const opened = unlockAllLevels(ctx.progress);
      const friends = freeFriendsForLevels(ctx.progress);
      const tail = friends > 0 ? ` Liberati anche ${friends} amici, quelli che le ultime tappe chiedono.` : '';
      return ok(opened > 0
        ? `Grimaldello: ${opened} tappe completate, ora sono aperte tutte e ${LEVELS.length}.${tail} Scritto nel salvataggio.`
        : `Erano già aperte tutte e ${LEVELS.length} le tappe.${tail} Scritto nel salvataggio.`);
    },
  },
  {
    id: 'gattabuia', aliases: ['amici', 'compagni', 'friends'], usage: 'gattabuia', family: 'conti',
    summary: 'mostra e arruola tutti e 30 gli amici nella sessione; il salvataggio resta invariato',
    run: (ctx) => {
      const total = allFriendNames().length;
      const real = Math.min(total, new Set(Array.isArray(ctx.progress.friends) ? ctx.progress.friends : []).size);
      const already = ctx.state.revealFriends === true;
      ctx.state.revealFriends = true;
      const head = already
        ? `Gattabuia già svuotata per questa sessione: ${total} amici su ${total} visibili e arruolabili.`
        : `Gattabuia svuotata per questa sessione: ${total} amici su ${total} visibili e arruolabili.`;
      return ok(`${head} Nel salvataggio restano ${real} liberati davvero: alla prossima partita tornano solo quelli.`);
    },
  },
  {
    id: 'sbobbapizza', aliases: ['fette', 'munizioni', 'infinite', 'ammo'], usage: 'sbobbapizza', family: 'conti',
    summary: 'munizioni infinite: i colpi non consumano il caricatore, durata e recupero del tiro restano uguali (interruttore)',
    run: (ctx) => {
      ctx.state.infiniteAmmo = !ctx.state.infiniteAmmo;
      return ok(toggleText(ctx.state.infiniteAmmo,
        'Munizioni infinite attive: i colpi non consumano il caricatore. Un tiro alla volta, con il suo recupero.',
        'Munizioni di nuovo contate: ogni tiro consuma un colpo.'));
    },
  },
  {
    id: 'guanti', aliases: ['dio', 'god', 'invincibile'], usage: 'guanti', family: 'conti',
    summary: 'nessun danno da nemici o da cadute: la barra non scende e le vite restano (interruttore)',
    run: (ctx) => {
      ctx.state.god = !ctx.state.god;
      return ok(toggleText(ctx.state.god,
        'Invulnerabilità attiva: colpi e cadute non tolgono salute né vite.',
        'Invulnerabilità spenta: barra e vite tornano a contare.'));
    },
  },
  {
    id: 'gattone', aliases: ['cuori', 'hearts', 'vite'], usage: 'gattone', family: 'conti', saves: false,
    summary: 'riempie al 100% la barra della salute della vita in corso, senza cambiare il numero di vite',
    run: (ctx) => {
      if (!ctx.player) return fail('Serve una tappa in corso: il pranzo si mangia in campo, non nel menu.');
      ctx.player.heal();
      return ok(`Barra piena: ${ctx.player.health}/${ctx.player.healthMax}. Vite invariate: ${ctx.player.hp}/${ctx.player.hpMax}.`);
    },
  },
  {
    id: 'forno', aliases: ['pizza', 'slices', 'fettepizza'], usage: 'forno [numero]', family: 'conti',
    summary: 'aggiunge N fette di punteggio, non munizioni (1-999, default 30)',
    run: (ctx, args) => {
      if (!ctx.actions?.addPizza) return fail('Serve un livello in corso: le fette finiscono nello zaino, non nel menu.');
      const amount = Math.max(1, Math.min(999, Math.floor(Number(args[0])) || 30));
      const added = ctx.actions.addPizza(amount);
      return ok(`Aggiunte ${added} fette al punteggio. I colpi si ricaricano ai checkpoint.`);
    },
  },
  {
    id: 'frateivan', aliases: ['miracolo', 'heal', 'cura'], usage: 'frateivan', family: 'conti',
    summary: 'barra piena, 30 fette e colpi ricaricati subito; le vite non cambiano',
    run: (ctx) => {
      if (!ctx.actions?.refill) return fail('Serve un livello in corso: Frate Ivan non benedice il menu.');
      ctx.actions.refill();
      return ok(`Barra piena (${ctx.player ? `${ctx.player.health}/${ctx.player.healthMax}` : 'piena'}), 30 fette aggiunte, colpi ricaricati. Le vite non cambiano.`);
    },
  },
  {
    id: 'sindacopo', aliases: ['gigante', 'giant', 'grande'], usage: 'sindacopo', family: 'fisica',
    summary: 'scala ×2,4, velocità ×1,2 e salto ×1,25; spegne lumachino (interruttore)',
    run: (ctx) => {
      ctx.state.giant = !ctx.state.giant;
      if (ctx.state.giant) ctx.state.tiny = false;
      return ok(toggleText(ctx.state.giant,
        'Scala ×2,4, velocità ×1,2, salto ×1,25. Lumachino spento.',
        'Scala ×1, velocità e salto senza moltiplicatore.'));
    },
  },
  {
    id: 'lumachino', aliases: ['piccolo', 'tiny', 'minuscolo'], usage: 'lumachino', family: 'fisica',
    summary: 'scala ×0,34, velocità ×1,4 e salto ×0,9; spegne sindacopo (interruttore)',
    run: (ctx) => {
      ctx.state.tiny = !ctx.state.tiny;
      if (ctx.state.tiny) ctx.state.giant = false;
      return ok(toggleText(ctx.state.tiny,
        'Scala ×0,34, velocità ×1,4, salto ×0,9. Sindacopo spento.',
        'Scala ×1, velocità e salto senza moltiplicatore.'));
    },
  },
  {
    id: 'antirazzo', aliases: ['luna', 'saltolunare', 'moon'], usage: 'antirazzo', family: 'fisica',
    summary: 'salto ×2,2 e gravità ×0,45: si sale più in alto e si scende piano (interruttore)',
    run: (ctx) => {
      ctx.state.moon = !ctx.state.moon;
      return ok(toggleText(ctx.state.moon,
        'Salto ×2,2, gravità ×0,45: si sale più in alto e si scende piano.',
        'Salto ×1, gravità ×1.'));
    },
  },
  {
    id: 'rapa', aliases: ['testa', 'testagigante', 'bighead'], usage: 'rapa', family: 'fisica',
    summary: 'testa ×2,1, il resto del corpo invariato (interruttore)',
    run: (ctx) => {
      ctx.state.head = !ctx.state.head;
      return ok(toggleText(ctx.state.head,
        'Testa ×2,1, il resto del corpo invariato.',
        'Testa ×1.'));
    },
  },
  {
    id: 'stivali', aliases: ['turbo', 'velocita', 'speed'], usage: 'stivali', family: 'fisica',
    summary: 'velocità ×2,5; con sindacopo o lumachino attivi i due fattori si moltiplicano (interruttore)',
    run: (ctx) => {
      ctx.state.turbo = !ctx.state.turbo;
      return ok(toggleText(ctx.state.turbo,
        'Velocità ×2,5. Collisioni e recupero del tiro non cambiano.',
        'Velocità ×1.'));
    },
  },
  {
    id: 'glassato', aliases: ['congelati', 'freeze', 'gelo'], usage: 'glassato', family: 'fisica',
    summary: 'ferma nemici e boss dove sono: non si muovono, non inseguono, non attaccano; fette, casse e portali continuano (interruttore)',
    run: (ctx) => {
      ctx.state.freeze = !ctx.state.freeze;
      return ok(toggleText(ctx.state.freeze,
        'Nemici e boss fermi: aggiornamento sospeso, non inseguono e non attaccano.',
        'Nemici di nuovo attivi.'));
    },
  },
  {
    id: 'baba', aliases: ['lento', 'slow', 'rallenta'], usage: 'baba', family: 'fisica',
    summary: 'tempo del gioco al 35 per cento: fisica, nemici e animazioni rallentano, l’interfaccia no (interruttore)',
    run: (ctx) => {
      ctx.state.slow = !ctx.state.slow;
      return ok(toggleText(ctx.state.slow,
        'Tempo al 35%: fisica, nemici e animazioni rallentano, l’interfaccia resta normale.',
        'Tempo al 100%.'));
    },
  },
  {
    id: 'nightclub', aliases: ['disco', 'festa', 'party'], usage: 'nightclub', family: 'mondo',
    summary: 'ruota i colori delle due luci della scena, senza aggiungere geometria (interruttore)',
    run: (ctx) => {
      ctx.state.disco = !ctx.state.disco;
      return ok(toggleText(ctx.state.disco,
        'Luci da festa: i colori delle due luci ruotano a caso.',
        'Colori del livello ripristinati.'));
    },
  },
  {
    id: 'grandine', aliases: ['pioggia', 'rain', 'fettevolanti'], usage: 'grandine [numero]', family: 'mondo',
    summary: 'fa cadere N fette dall’alto, da raccogliere saltando (1-80, default 24)',
    run: (ctx, args) => {
      if (!ctx.actions?.rainSlices) return fail('Serve un livello in corso: la grandine deve cadere su qualcosa.');
      const amount = Math.max(1, Math.min(80, Math.floor(Number(args[0])) || 24));
      ctx.actions.rainSlices(amount);
      return ok(`Cadono ${amount} fette dall'alto: si raccolgono saltando.`);
    },
  },
  {
    id: 'doppelganger', aliases: ['avatar', 'amico', 'gioca'], usage: 'doppelganger <nome>', family: 'mondo',
    summary: 'sostituisce Grisbino con uno dei 30 amici della raccolta, con il suo modello e la sua arma',
    run: (ctx, args) => {
      if (!ctx.actions?.swapAvatar) return fail('Serve un livello in corso: in menu non c\'è nessuno da sostituire.');
      const name = findFriendName(args.join(' '));
      if (!name) return fail(`Amico introvabile: «${args.join(' ') || 'niente'}». Prova «doppelganger Luca» o «doppelganger Joe».`);
      ctx.actions.swapAvatar(name);
      return ok(`In campo c'è ${name}, con il suo modello e la sua arma.`);
    },
  },
  {
    id: 'saloon', aliases: ['vai', 'goto', 'teletrasporto'], usage: 'saloon <numero o nome>', family: 'mondo',
    summary: 'carica una tappa per numero (1-60), id o pezzo di nome, anche se bloccata',
    run: (ctx, args) => {
      if (!ctx.actions?.jumpToLevel) return fail('Serve il gioco avviato: la tappa si cambia dal vivo.');
      const index = findLevelIndex(args.join(' '));
      if (index < 0) return fail(`Tappa introvabile: «${args.join(' ') || 'niente'}». Prova «saloon 12» o «saloon natale».`);
      ctx.actions.jumpToLevel(index);
      return ok(`Tappa: ${LEVELS[index].name}. Riparte dall'inizio, codici compresi.`);
    },
  },
  {
    id: 'remastered', aliases: ['remaster', 'nitido', 'hd', 'pulito'], usage: 'remastered', family: 'immagine',
    summary: 'toglie il filtro PS1: disegno alla risoluzione della tela (fino al doppio), niente tavolozza a 31 livelli, niente dithering, niente tremolio dei vertici, facce lisce; torna pixelato uscendo al menu (interruttore)',
    run: (ctx) => {
      ctx.state.remaster = !ctx.state.remaster;
      // Il lavoro vero sta in src/remaster.js: retro (risoluzione, colore,
      // vertici) e scena (facce lisce). Se manca l'azione, come in un contesto
      // di prova, l'interruttore si accende lo stesso e il messaggio resta
      // onesto: senza numeri, ma senza bugie.
      const info = ctx.actions?.setRemaster?.(ctx.state.remaster) || null;
      if (!ctx.state.remaster) {
        return ok('Remastered spento: di nuovo 272 pixel sul lato corto, tavolozza a 31 livelli, dithering, vertici a griglia e facce piatte. È la resa di serie.');
      }
      const size = info?.surface && info?.drawn
        ? ` disegno a ${info.drawn.width}×${info.drawn.height} su una tela di ${info.surface.width}×${info.surface.height}`
        : '';
      const smooth = Number(info?.materials) > 0 ? `, ${info.materials} materiali a facce lisce` : '';
      return ok(`Remastered acceso:${size}, niente tavolozza, niente dithering, vertici fermi${smooth}. Torna pixelato con lo stesso codice, con «esorcismo» o uscendo al menu.`);
    },
  },
  {
    id: 'esorcismo', aliases: ['reset', 'pulisci', 'azzera'], usage: 'esorcismo', family: 'console',
    summary: 'spegne gli 11 interruttori attivi, remaster compreso; sblocchi, amici e salvataggio restano',
    run: (ctx) => {
      resetCheats(ctx.state);
      // Il remaster non è solo un booleano: va spento anche nel renderer e nei
      // materiali, altrimenti resterebbe acceso con l'interruttore a zero.
      ctx.actions?.setRemaster?.(false);
      return ok('Interruttori spenti: invulnerabilità, munizioni, scala, salto, gravità, tempo, testa, luci, nemici e remaster tornano normali. Sblocchi e amici restano.');
    },
  },
  {
    id: 'nanna', aliases: ['chiudi', 'exit', 'esci'], usage: 'nanna', family: 'console',
    summary: 'chiude la console e riprende il gioco',
    run: () => ({ ok: true, close: true, text: 'Nanna: console chiusa, si torna a giocare.' }),
  },
].map((command) => Object.freeze({ ...command, aliases: Object.freeze(command.aliases) })));

const BY_NAME = new Map();
for (const command of CHEAT_COMMANDS) {
  BY_NAME.set(command.id, command);
  for (const alias of command.aliases) BY_NAME.set(alias, command);
}

/** Comando corrispondente a un nome o alias, oppure null. */
export function findCommand(name) {
  return BY_NAME.get(String(name ?? '').trim().toLowerCase()) || null;
}

/** Divide la riga in comando e argomenti, ignorando spazi doppi. */
export function parseCheat(line) {
  const text = String(line ?? '').trim();
  if (!text) return { command: null, args: [], raw: '' };
  const [name, ...args] = text.split(/\s+/);
  return { command: findCommand(name), args, raw: text };
}

/**
 * Esegue una riga di console. Non lancia mai: un comando sconosciuto è una
 * risposta come le altre, così la console resta viva anche con un typo.
 */
export function runCheat(line, ctx = {}) {
  const { command, args, raw } = parseCheat(line);
  if (!raw) return { ok: false, text: 'Riga vuota. Scrivi «aiutino» per l\'elenco.', close: false, save: false };
  if (!command) return { ok: false, text: `Codice sconosciuto: «${raw}». Scrivi «aiutino» per l'elenco.`, close: false, save: false };
  let result;
  try {
    result = command.run(ctx, args);
  } catch (error) {
    return { ok: false, text: `Il codice «${command.id}» si è rotto: ${error?.message || 'errore'}.`, close: false, save: false };
  }
  const text = typeof result === 'string' ? result : result?.text;
  const close = typeof result === 'object' && result?.close === true;
  const valid = result?.ok !== false;
  // L'aiutino porta anche la versione a schede: la console la disegna come
  // elenco, tutto il resto resta una riga di testo.
  const catalog = (typeof result === 'object' && result?.catalog) || null;
  // `save` dice a main se il comando ha toccato l'avanzamento: solo quelli
  // scrivono nel salvataggio, i trucchi di fisica restano nella sessione.
  return { ok: valid, text: String(text ?? ''), close, catalog, save: valid && command.saves === true };
}

/** Le famiglie dell'aiutino, nell'ordine in cui vanno lette. */
export const CHEAT_FAMILIES = Object.freeze([
  { id: 'conti', title: 'Conti, cuori e munizioni' },
  { id: 'fisica', title: 'Fisica e proporzioni' },
  { id: 'mondo', title: 'Mondo, scena e salti' },
  { id: 'immagine', title: 'Immagine e resa' },
  { id: 'console', title: 'Console' },
]);

/** Aiuto in una riga per codice, nell'ordine della tabella del README. */
export function cheatHelp() {
  const width = CHEAT_COMMANDS.reduce((max, command) => Math.max(max, command.usage.length), 0);
  return CHEAT_COMMANDS
    .map((command) => `${command.usage.padEnd(width, ' ')}  ${command.summary}`)
    .join('\n');
}

/**
 * Lo stesso elenco in forma di dati, per la console: famiglie in ordine, una
 * scheda per codice con uso, effetto e alias separati. Serve perché il testo
 * incolonnato con gli spazi si sfascia con un carattere proporzionale: qui
 * l'impaginazione la fa il CSS, e ogni pezzo ha il suo nodo.
 */
export function cheatCatalogData() {
  return {
    note: `Aiutino dei codici: ${CHEAT_COMMANDS.length} codici, uso ed effetto. «interruttore» vuol dire che lo stesso codice lo spegne.`,
    footer: 'I codici restano nella sessione e spariscono al ricaricamento. Scrive nel salvataggio solo «grimaldello».',
    families: CHEAT_FAMILIES
      .map((family) => ({
        id: family.id,
        title: family.title,
        items: CHEAT_COMMANDS
          .filter((command) => command.family === family.id)
          .map((command) => ({
            id: command.id,
            usage: command.usage,
            summary: command.summary,
            aliases: [...command.aliases],
          })),
      }))
      .filter((family) => family.items.length > 0),
  };
}

/**
 * Elenco completo per la console in testo: famiglie, uso, effetto e alias di
 * ogni codice. Resta per chi legge il registro come un terminale e per i
 * controlli automatici, ma nasce dagli stessi dati della versione a schede.
 */
export function cheatCatalog() {
  const data = cheatCatalogData();
  const width = CHEAT_COMMANDS.reduce((max, command) => Math.max(max, command.usage.length), 0);
  const lines = [data.note];
  for (const family of data.families) {
    lines.push('');
    lines.push(`${family.title}:`);
    for (const item of family.items) {
      const alias = item.aliases.length ? ` [alias: ${item.aliases.join(', ')}]` : '';
      lines.push(`  ${item.usage.padEnd(width, ' ')}  ${item.summary}${alias}`);
    }
  }
  lines.push('');
  lines.push(data.footer);
  return lines.join('\n');
}

/** Solo i comandi che scrivono nel salvataggio: servono ai test e al README. */
export function cheatSaveCommands() {
  return CHEAT_COMMANDS.filter((command) => command.saves === true).map((command) => command.id);
}
