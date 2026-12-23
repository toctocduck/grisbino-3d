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
// I codici restano nella sessione, non nel salvataggio. Fanno eccezione quelli
// che toccano l'avanzamento (sblocca) e i cuori: quelli scrivono nel
// salvataggio, perché il loro mestiere è proprio cambiare l'avanzamento.
// «amici» invece svela e basta: mostra e arruola tutti e trenta per la sessione,
// ma non tocca progress.friends, quindi alla partita dopo restano visibili solo
// gli amici davvero liberati.
import { LEVELS, CHARACTERS } from './levels.js';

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
 * Elenco dei codici, nell'ordine in cui compaiono nel bignamino e nel README.
 * I nomi vengono dalla saga, ma ognuno dice il suo effetto: il grimaldello
 * apre, la gattabuia si svuota, le rape fanno la testa grande. `run` riceve
 * (ctx, args) e ritorna { ok, text }: nessun comando parla direttamente al DOM,
 * così i test possono eseguirli con un contesto finto.
 */
export const CHEAT_COMMANDS = Object.freeze([
  {
    id: 'bignamino', aliases: ['comandi', 'help', 'aiuto', 'elenco', '?'], usage: 'bignamino', family: 'console',
    summary: 'elenca tutti i codici divisi per famiglia, con gli alias',
    run: () => ok(cheatCatalog()),
  },
  {
    id: 'grimaldello', aliases: ['sblocca', 'unlock', 'sbloccatutto'], usage: 'grimaldello', family: 'conti', saves: true,
    summary: 'il grimaldello del ladro gentiluomo: apre tutte le tappe, amici necessari compresi',
    run: (ctx) => {
      const opened = unlockAllLevels(ctx.progress);
      const friends = freeFriendsForLevels(ctx.progress);
      const tail = friends > 0 ? ` Liberati anche ${friends} amici che servivano per le ultime tappe.` : '';
      return ok(opened > 0
        ? `Grimaldello: sbloccate ${opened} tappe. Ora sono aperte tutte e ${LEVELS.length}, Archivio compreso.${tail}`
        : `Erano già aperte tutte e ${LEVELS.length} le tappe. Nessuna serratura da forzare.${tail}`);
    },
  },
  {
    id: 'gattabuia', aliases: ['amici', 'compagni', 'friends'], usage: 'gattabuia', family: 'conti',
    summary: 'svuota la gattabuia per la sessione: svela tutti e 30 gli amici senza toccare il salvataggio',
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
    summary: 'munizioni infinite: i colpi dei personaggi non si consumano (interruttore)',
    run: (ctx) => {
      ctx.state.infiniteAmmo = !ctx.state.infiniteAmmo;
      return ok(toggleText(ctx.state.infiniteAmmo,
        'Munizioni infinite: i colpi non scendono più. Il tiro resta uno alla volta, col suo recupero.',
        'Munizioni di nuovo contate: ogni tiro consuma un colpo del personaggio.'));
    },
  },
  {
    id: 'guanti', aliases: ['dio', 'god', 'invincibile'], usage: 'guanti', family: 'conti',
    summary: 'i guanti di Brisé: invulnerabilità, le cadute non tolgono vite (interruttore)',
    run: (ctx) => {
      ctx.state.god = !ctx.state.god;
      return ok(toggleText(ctx.state.god,
        'Guanti di Brisé: i nemici ti toccano e non succede niente. Le cadute restano cadute, senza danni.',
        'Guanti tolti: barra e vite tornano a contare.'));
    },
  },
  {
    id: 'gattone', aliases: ['cuori', 'hearts', 'vite'], usage: 'gattone', family: 'conti', saves: false,
    summary: 'il pranzo di Paolone il Gattone: barra della salute piena, senza toccare le sette vite',
    run: (ctx) => {
      if (!ctx.player) return fail('Serve una tappa in corso: il pranzo si mangia in campo, non nel menu.');
      ctx.player.heal();
      return ok(`Pranzo del Gattone: barra della salute piena (${ctx.player.health}/${ctx.player.healthMax}) sulla vita in corso. Le sette vite di Grisbino restano una regola della zona, non un premio: ${ctx.player.hp}/${ctx.player.hpMax}.`);
    },
  },
  {
    id: 'forno', aliases: ['pizza', 'slices', 'fettepizza'], usage: 'forno [numero]', family: 'conti',
    summary: 'il forno di Paolone: sforna fette di punteggio, non munizioni (default 30)',
    run: (ctx, args) => {
      if (!ctx.actions?.addPizza) return fail('Serve un livello in corso: le fette finiscono nello zaino, non nel menu.');
      const amount = Math.max(1, Math.min(999, Math.floor(Number(args[0])) || 30));
      const added = ctx.actions.addPizza(amount);
      return ok(`Il forno sforna ${added} fette: sono punteggio, i colpi si ricaricano ai checkpoint.`);
    },
  },
  {
    id: 'frateivan', aliases: ['miracolo', 'heal', 'cura'], usage: 'frateivan', family: 'conti',
    summary: 'pax et sbobbapizza: barra piena, trenta fette e colpi ricaricati, subito',
    run: (ctx) => {
      if (!ctx.actions?.refill) return fail('Serve un livello in corso: Frate Ivan non benedice il menu.');
      ctx.actions.refill();
      return ok(`Pax et sbobbapizza: Frate Ivan benedice la barra della salute (${ctx.player ? `${ctx.player.health}/${ctx.player.healthMax}` : 'piena'}), trenta fette di punteggio e i colpi pieni; le vite restano quelle.`);
    },
  },
  {
    id: 'sindacopo', aliases: ['gigante', 'giant', 'grande'], usage: 'sindacopo', family: 'fisica',
    summary: 'Sindacopo il barbalbero: Grisbino ×2,4, con salto più lungo (interruttore)',
    run: (ctx) => {
      ctx.state.giant = !ctx.state.giant;
      if (ctx.state.giant) ctx.state.tiny = false;
      return ok(toggleText(ctx.state.giant,
        'Sindacopo: Grisbino ×2,4, alto come il barbalbero. Le isole sembrano più piccole e la telecamera si arrangia.',
        'Taglia normale: scala ×1, il bosco torna della sua misura.'));
    },
  },
  {
    id: 'lumachino', aliases: ['piccolo', 'tiny', 'minuscolo'], usage: 'lumachino', family: 'fisica',
    summary: 'il lumachino Ciriaco: Grisbino minuscolo e più rapido, salto più corto (interruttore)',
    run: (ctx) => {
      ctx.state.tiny = !ctx.state.tiny;
      if (ctx.state.tiny) ctx.state.giant = false;
      return ok(toggleText(ctx.state.tiny,
        'Lumachino: scala ×0,34 e passo più rapido. I gradini diventano muri, avvisato.',
        'Taglia normale: scala ×1.'));
    },
  },
  {
    id: 'antirazzo', aliases: ['luna', 'saltolunare', 'moon'], usage: 'antirazzo', family: 'fisica',
    summary: 'l’AntiRazzoPupazzo: salto ×2,2 e gravità ×0,45, come nello spazio (interruttore)',
    run: (ctx) => {
      ctx.state.moon = !ctx.state.moon;
      return ok(toggleText(ctx.state.moon,
        'AntiRazzoPupazzo: si sale alti e si scende piano, con la gravità di Marte. La planata diventa quasi inutile.',
        'Gravità terrestre ripristinata.'));
    },
  },
  {
    id: 'rapa', aliases: ['testa', 'testagigante', 'bighead'], usage: 'rapa', family: 'fisica',
    summary: 'testa da rapa di Rapa Nui: testa ×2,1, il resto del corpo invariato (interruttore)',
    run: (ctx) => {
      ctx.state.head = !ctx.state.head;
      return ok(toggleText(ctx.state.head,
        'Rapa: testa da rapa di Rapa Nui, proporzioni sbagliate come nei trucchi di una volta.',
        'Testa di nuovo in proporzione.'));
    },
  },
  {
    id: 'stivali', aliases: ['turbo', 'velocita', 'speed'], usage: 'stivali', family: 'fisica',
    summary: 'gli stivali di Grisbino: velocità ×2,5 (interruttore)',
    run: (ctx) => {
      ctx.state.turbo = !ctx.state.turbo;
      return ok(toggleText(ctx.state.turbo,
        'Stivali di Grisbino: velocità ×2,5. Le collisioni sono le stesse, la paura no.',
        'Stivali normali: velocità ×1.'));
    },
  },
  {
    id: 'glassato', aliases: ['congelati', 'freeze', 'gelo'], usage: 'glassato', family: 'fisica',
    summary: 'il Fantasma del Natale glassato: nemici fermati nella glassa (interruttore)',
    run: (ctx) => {
      ctx.state.freeze = !ctx.state.freeze;
      return ok(toggleText(ctx.state.freeze,
        'Fantasma del Natale glassato: i nemici restano fermi nella glassa e continuano a fare cattiva compagnia.',
        'Glassa sciolta: nemici di nuovo in movimento.'));
    },
  },
  {
    id: 'baba', aliases: ['lento', 'slow', 'rallenta'], usage: 'baba', family: 'fisica',
    summary: 'il babà del re dei sogni: tempo al 35 per cento, sonnolenza inclusa (interruttore)',
    run: (ctx) => {
      ctx.state.slow = !ctx.state.slow;
      return ok(toggleText(ctx.state.slow,
        'Babà del re dei sogni: tempo al 35%, tutto rallenta e i riflessi sembrano migliorati.',
        'Tempo normale, digestione finita.'));
    },
  },
  {
    id: 'nightclub', aliases: ['disco', 'festa', 'party'], usage: 'nightclub', family: 'mondo',
    summary: 'il night club di Rapa Nui: luci da festa sulla scena (interruttore)',
    run: (ctx) => {
      ctx.state.disco = !ctx.state.disco;
      return ok(toggleText(ctx.state.disco,
        'Night club: le luci girano a caso e i colori non sono più quelli del livello.',
        'Luci del livello ripristinate.'));
    },
  },
  {
    id: 'grandine', aliases: ['pioggia', 'rain', 'fettevolanti'], usage: 'grandine [numero]', family: 'mondo',
    summary: 'grandine di sbobbapizza: fette che cadono dall’alto (default 24)',
    run: (ctx, args) => {
      if (!ctx.actions?.rainSlices) return fail('Serve un livello in corso: la grandine deve cadere su qualcosa.');
      const amount = Math.max(1, Math.min(80, Math.floor(Number(args[0])) || 24));
      ctx.actions.rainSlices(amount);
      return ok(`Grandine di ${amount} fette: cadono dall'alto e si raccolgono saltando.`);
    },
  },
  {
    id: 'doppelganger', aliases: ['avatar', 'amico', 'gioca'], usage: 'doppelganger <nome>', family: 'mondo',
    summary: 'Navi il doppelganger: giochi con un amico, con la sua arma',
    run: (ctx, args) => {
      if (!ctx.actions?.swapAvatar) return fail('Serve un livello in corso: in menu non c\'è nessuno da sostituire.');
      const name = findFriendName(args.join(' '));
      if (!name) return fail(`Amico introvabile: «${args.join(' ') || 'niente'}». Prova «doppelganger Luca» o «doppelganger Joe».`);
      ctx.actions.swapAvatar(name);
      return ok(`Doppelganger: in campo c'è ${name}, con la sua arma personale.`);
    },
  },
  {
    id: 'saloon', aliases: ['vai', 'goto', 'teletrasporto'], usage: 'saloon <numero o nome>', family: 'mondo',
    summary: 'il Dream Saloon di Pittolo: salti a una tappa, anche bloccata',
    run: (ctx, args) => {
      if (!ctx.actions?.jumpToLevel) return fail('Serve il gioco avviato: la tappa si cambia dal vivo.');
      const index = findLevelIndex(args.join(' '));
      if (index < 0) return fail(`Tappa introvabile: «${args.join(' ') || 'niente'}». Prova «saloon 12» o «saloon natale».`);
      ctx.actions.jumpToLevel(index);
      return ok(`Dream Saloon: ${LEVELS[index].name}. Il livello riparte dall'inizio, codici compresi.`);
    },
  },
  {
    id: 'esorcismo', aliases: ['reset', 'pulisci', 'azzera'], usage: 'esorcismo', family: 'console',
    summary: 'caccia gli spiriti: spegne tutti i codici attivi, sblocchi esclusi',
    run: (ctx) => {
      resetCheats(ctx.state);
      return ok('Esorcismo fatto: taglia, gravità, tempo e luci tornano normali. Sblocchi e amici restano.');
    },
  },
  {
    id: 'nanna', aliases: ['chiudi', 'exit', 'esci'], usage: 'nanna', family: 'console',
    summary: 'Ciriaco va a dormire: chiude la console e riprende il gioco',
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
  if (!raw) return { ok: false, text: 'Riga vuota. Scrivi «bignamino» per l\'elenco.', close: false, save: false };
  if (!command) return { ok: false, text: `Codice sconosciuto: «${raw}». Scrivi «bignamino» per l'elenco.`, close: false, save: false };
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

/** Le famiglie del bignamino, nell'ordine in cui vanno lette. */
export const CHEAT_FAMILIES = Object.freeze([
  { id: 'conti', title: 'Conti, cuori e munizioni' },
  { id: 'fisica', title: 'Fisica e proporzioni' },
  { id: 'mondo', title: 'Mondo, scena e salti' },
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
 * Elenco completo per la console: famiglie, uso, effetto e alias di ogni
 * codice. Una riga per codice più le intestazioni, così il registro della
 * console resta leggibile anche quando scorre.
 */
export function cheatCatalog() {
  const width = CHEAT_COMMANDS.reduce((max, command) => Math.max(max, command.usage.length), 0);
  const lines = [
    `Bignamino dei codici: ${CHEAT_COMMANDS.length} codici, nomi dalla saga e effetto dichiarato.`,
  ];
  for (const family of CHEAT_FAMILIES) {
    const items = CHEAT_COMMANDS.filter((command) => command.family === family.id);
    if (!items.length) continue;
    lines.push('');
    lines.push(`${family.title}:`);
    for (const command of items) {
      const alias = command.aliases.length ? ` (alias: ${command.aliases.join(', ')})` : '';
      lines.push(`  ${command.usage.padEnd(width, ' ')}  ${command.summary}${alias}`);
    }
  }
  lines.push('');
  lines.push('I codici di fisica vivono nella sessione: spariscono al ricaricamento. Scrive nel salvataggio solo chi tocca l’avanzamento.');
  return lines.join('\n');
}

/** Solo i comandi che scrivono nel salvataggio: servono ai test e al README. */
export function cheatSaveCommands() {
  return CHEAT_COMMANDS.filter((command) => command.saves === true).map((command) => command.id);
}
