// Codici della pseudo-console: si apre con \ , mette il gioco in pausa e
// ascolta una riga di comando, come la console di un certo RPG del Nord.
//
// Due famiglie di codici:
//  - banali, che sistemano i conti: sblocco delle tappe, amici liberati,
//    fette infinite, cuori pieni;
//  - strampalati, che cambiano la fisica e le proporzioni come i trucchi dei
//    platform 3D a 64 bit: gigante, piccolissimo, salto lunare, testa enorme,
//    tempo rallentato, nemici congelati.
//
// I codici restano nella sessione, non nel salvataggio. Fanno eccezione i due
// che toccano l'avanzamento (sblocca, amici) e i cuori: quelli scrivono nel
// salvataggio, perché il loro mestiere è proprio cambiare l'avanzamento.
import { LEVELS, CHARACTERS } from './levels.js';
import { AMMO_MAX } from './ammo.js';

/** Interruttori semplici: on/off, senza valori da ricordare. */
export const CHEAT_FLAGS = Object.freeze([
  'god', 'infiniteAmmo', 'freeze', 'giant', 'tiny', 'moon', 'turbo', 'slow', 'head', 'disco',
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

/** Tutti gli amici della raccolta, senza doppioni, nell'ordine delle schede. */
export function allFriendNames() {
  return [...new Set(Object.values(CHARACTERS).map((character) => character.name))];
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

/** Libera tutti gli amici della raccolta e ritorna quanti erano nuovi. */
export function freeAllFriends(progress) {
  const names = allFriendNames();
  const before = new Set(Array.isArray(progress.friends) ? progress.friends : []);
  progress.friends = names;
  return names.filter((name) => !before.has(name)).length;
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
 * Elenco dei codici, nell'ordine in cui compaiono nell'aiuto e nel README.
 * `run` riceve (ctx, args) e ritorna { ok, text }: nessun comando parla
 * direttamente al DOM, così i test possono eseguirli con un contesto finto.
 */
export const CHEAT_COMMANDS = Object.freeze([
  {
    id: 'comandi', aliases: ['help', 'aiuto', '?'], usage: 'comandi',
    summary: 'elenca i codici disponibili',
    run: () => ok(cheatHelp()),
  },
  {
    id: 'sblocca', aliases: ['unlock', 'sbloccatutto'], usage: 'sblocca', saves: true,
    summary: 'sblocca tutte le tappe e le zone, amici necessari compresi',
    run: (ctx) => {
      const opened = unlockAllLevels(ctx.progress);
      const friends = freeFriendsForLevels(ctx.progress);
      const tail = friends > 0 ? ` Liberati anche ${friends} amici che servivano per le ultime tappe.` : '';
      return ok(opened > 0
        ? `Sbloccate ${opened} tappe. Ora sono aperte tutte e ${LEVELS.length}, Archivio compreso.${tail}`
        : `Erano già aperte tutte e ${LEVELS.length} le tappe. Nessuna novità, nessun danno.${tail}`);
    },
  },
  {
    id: 'amici', aliases: ['compagni', 'friends'], usage: 'amici', saves: true,
    summary: 'libera tutti gli amici della raccolta',
    run: (ctx) => {
      const fresh = freeAllFriends(ctx.progress);
      const total = allFriendNames().length;
      return ok(fresh > 0
        ? `Liberati ${fresh} amici nuovi: la raccolta è completa, ${total} su ${total}.`
        : `La raccolta era già completa: ${total} amici su ${total}.`);
    },
  },
  {
    id: 'fette', aliases: ['munizioni', 'infinite', 'ammo'], usage: 'fette',
    summary: 'fette-shuriken illimitate (interruttore)',
    run: (ctx) => {
      ctx.state.infiniteAmmo = !ctx.state.infiniteAmmo;
      return ok(toggleText(ctx.state.infiniteAmmo,
        'Fette illimitate: il contatore non scende più. Il lancio resta uno alla volta.',
        'Fette di nuovo contate: ogni lancio consuma una fetta raccolta.'));
    },
  },
  {
    id: 'dio', aliases: ['god', 'invincibile'], usage: 'dio',
    summary: 'invulnerabilità, le cadute nel vuoto non tolgono cuori (interruttore)',
    run: (ctx) => {
      ctx.state.god = !ctx.state.god;
      return ok(toggleText(ctx.state.god,
        'Modalità dio: i nemici ti toccano e non succede niente. Le cadute restano cadute, senza danni.',
        'Modalità dio spenta: i cuori tornano a contare.'));
    },
  },
  {
    id: 'cuori', aliases: ['hearts', 'vite'], usage: 'cuori', saves: true,
    summary: 'cinque cuori come massimo, e subito pieni',
    run: (ctx) => {
      ctx.progress.maxHearts = 5;
      if (ctx.player) { ctx.player.hpMax = 5; ctx.player.hp = 5; }
      return ok('Cinque cuori: massimo alzato e barra riempita. Se muori restano cinque.');
    },
  },
  {
    id: 'pizza', aliases: ['fettepizza', 'slices'], usage: 'pizza [numero]',
    summary: 'aggiunge fette e munizioni (default 30)',
    run: (ctx, args) => {
      if (!ctx.actions?.addPizza) return fail('Serve un livello in corso: le fette si mettono nello zaino, non nel menu.');
      const amount = Math.max(1, Math.min(999, Math.floor(Number(args[0])) || 30));
      const added = ctx.actions.addPizza(amount);
      return ok(`Aggiunte ${added} fette (massimo ${AMMO_MAX} munizioni). Il resto è nel contatore del livello.`);
    },
  },
  {
    id: 'vai', aliases: ['goto', 'teletrasporto'], usage: 'vai <numero o nome>',
    summary: 'salta a una tappa, anche bloccata',
    run: (ctx, args) => {
      if (!ctx.actions?.jumpToLevel) return fail('Serve il gioco avviato: la tappa si cambia dal vivo.');
      const index = findLevelIndex(args.join(' '));
      if (index < 0) return fail(`Tappa introvabile: «${args.join(' ') || 'niente'}». Prova «vai 12» o «vai natale».`);
      ctx.actions.jumpToLevel(index);
      return ok(`Vai: ${LEVELS[index].name}. Il livello riparte dall'inizio, codici compresi.`);
    },
  },
  {
    id: 'gigante', aliases: ['giant', 'grande'], usage: 'gigante',
    summary: 'Grisbino alto due volte e mezzo, con salto più lungo (interruttore)',
    run: (ctx) => {
      ctx.state.giant = !ctx.state.giant;
      if (ctx.state.giant) ctx.state.tiny = false;
      return ok(toggleText(ctx.state.giant,
        'Gigante: scala ×2,4. Le isole sembrano più piccole e la telecamera si arrangia.',
        'Taglia normale: scala ×1, il mondo torna della sua misura.'));
    },
  },
  {
    id: 'piccolo', aliases: ['tiny', 'minuscolo'], usage: 'piccolo',
    summary: 'Grisbino minuscolo, più veloce ma salta meno (interruttore)',
    run: (ctx) => {
      ctx.state.tiny = !ctx.state.tiny;
      if (ctx.state.tiny) ctx.state.giant = false;
      return ok(toggleText(ctx.state.tiny,
        'Piccolo: scala ×0,34 e passo più rapido. I gradini diventano muri, avvisato.',
        'Taglia normale: scala ×1.'));
    },
  },
  {
    id: 'luna', aliases: ['saltolunare', 'moon'], usage: 'luna',
    summary: 'salto lunare: salto ×2,2 e gravità ×0,45 (interruttore)',
    run: (ctx) => {
      ctx.state.moon = !ctx.state.moon;
      return ok(toggleText(ctx.state.moon,
        'Salto lunare: si sale alti e si scende piano. La planata diventa quasi inutile.',
        'Gravità terrestre ripristinata.'));
    },
  },
  {
    id: 'testa', aliases: ['testagigante', 'bighead'], usage: 'testa',
    summary: 'testa ×2,1, il resto del corpo invariato (interruttore)',
    run: (ctx) => {
      ctx.state.head = !ctx.state.head;
      return ok(toggleText(ctx.state.head,
        'Testa gigante: proporzioni sbagliate, come nei trucchi di una volta.',
        'Testa di nuovo in proporzione.'));
    },
  },
  {
    id: 'turbo', aliases: ['velocita', 'speed'], usage: 'turbo',
    summary: 'velocità ×2,5 (interruttore)',
    run: (ctx) => {
      ctx.state.turbo = !ctx.state.turbo;
      return ok(toggleText(ctx.state.turbo,
        'Turbo: velocità ×2,5. Le collisioni sono le stesse, la paura no.',
        'Velocità normale.'));
    },
  },
  {
    id: 'congelati', aliases: ['freeze', 'gelo'], usage: 'congelati',
    summary: 'ferma i nemici dove sono (interruttore)',
    run: (ctx) => {
      ctx.state.freeze = !ctx.state.freeze;
      return ok(toggleText(ctx.state.freeze,
        'Nemici congelati: restano fermi e continuano a fare cattiva compagnia.',
        'Nemici di nuovo in movimento.'));
    },
  },
  {
    id: 'lento', aliases: ['slow', 'rallenta'], usage: 'lento',
    summary: 'tempo al 35 per cento (interruttore)',
    run: (ctx) => {
      ctx.state.slow = !ctx.state.slow;
      return ok(toggleText(ctx.state.slow,
        'Tempo al 35%: tutto rallenta, i tuoi riflessi sembrano migliorati.',
        'Tempo normale.'));
    },
  },
  {
    id: 'disco', aliases: ['festa', 'party'], usage: 'disco',
    summary: 'luci da festa sulla scena (interruttore)',
    run: (ctx) => {
      ctx.state.disco = !ctx.state.disco;
      return ok(toggleText(ctx.state.disco,
        'Modalità disco: le luci girano a caso e i colori non sono più quelli del livello.',
        'Luci del livello ripristinate.'));
    },
  },
  {
    id: 'pioggia', aliases: ['rain', 'fettevolanti'], usage: 'pioggia [numero]',
    summary: 'fa piovere fette sopra la testa (default 24)',
    run: (ctx, args) => {
      if (!ctx.actions?.rainSlices) return fail('Serve un livello in corso: la pioggia deve cadere su qualcosa.');
      const amount = Math.max(1, Math.min(80, Math.floor(Number(args[0])) || 24));
      ctx.actions.rainSlices(amount);
      return ok(`Pioggia di ${amount} fette: cadono dall'alto e si raccolgono saltando.`);
    },
  },
  {
    id: 'avatar', aliases: ['amico', 'gioca'], usage: 'avatar <nome>',
    summary: 'gioca con un amico, con la sua arma',
    run: (ctx, args) => {
      if (!ctx.actions?.swapAvatar) return fail('Serve un livello in corso: in menu non c\'è nessuno da sostituire.');
      const name = findFriendName(args.join(' '));
      if (!name) return fail(`Amico introvabile: «${args.join(' ') || 'niente'}». Prova «avatar Luca» o «avatar Joe».`);
      ctx.actions.swapAvatar(name);
      return ok(`In campo: ${name}, con la sua arma personale.`);
    },
  },
  {
    id: 'miracolo', aliases: ['heal', 'cura'], usage: 'miracolo',
    summary: 'cuori pieni, munizioni piene, subito',
    run: (ctx) => {
      if (!ctx.actions?.refill) return fail('Serve un livello in corso: non c\'è nessuno da curare.');
      ctx.actions.refill();
      return ok('Miracolo: cuori pieni e fette fino al massimo.');
    },
  },
  {
    id: 'reset', aliases: ['pulisci', 'azzera'], usage: 'reset',
    summary: 'spegne tutti i codici attivi, sblocchi esclusi',
    run: (ctx) => {
      resetCheats(ctx.state);
      return ok('Codici spenti: taglia, gravità, tempo e luci tornano normali. Sblocchi e amici restano.');
    },
  },
  {
    id: 'chiudi', aliases: ['exit', 'esci'], usage: 'chiudi',
    summary: 'chiude la console e riprende il gioco',
    run: () => ({ ok: true, close: true, text: 'Console chiusa.' }),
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
  if (!raw) return { ok: false, text: 'Riga vuota. Scrivi «comandi» per l\'elenco.', close: false, save: false };
  if (!command) return { ok: false, text: `Codice sconosciuto: «${raw}». Scrivi «comandi» per l'elenco.`, close: false, save: false };
  let result;
  try {
    result = command.run(ctx, args);
  } catch (error) {
    return { ok: false, text: `Il codice «${command.id}» si è rotto: ${error?.message || 'errore'}.`, close: false, save: false };
  }
  const text = typeof result === 'string' ? result : result?.text;
  const close = typeof result === 'object' && result?.close === true;
  const valid = result?.ok !== false;
  // `save` dice a main se il comando ha toccato l'avanzamento: solo quelli
  // scrivono nel salvataggio, i trucchi di fisica restano nella sessione.
  return { ok: valid, text: String(text ?? ''), close, save: valid && command.saves === true };
}

/** Aiuto in una riga per codice, nell'ordine della tabella del README. */
export function cheatHelp() {
  const width = CHEAT_COMMANDS.reduce((max, command) => Math.max(max, command.usage.length), 0);
  return CHEAT_COMMANDS
    .map((command) => `${command.usage.padEnd(width, ' ')}  ${command.summary}`)
    .join('\n');
}

/** Solo i comandi che scrivono nel salvataggio: servono ai test e al README. */
export function cheatSaveCommands() {
  return CHEAT_COMMANDS.filter((command) => command.saves === true).map((command) => command.id);
}
