import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import {
  CHEAT_COMMANDS, CHEAT_FAMILIES, CHEAT_FLAGS, allFriendNames, applyCheatMods, cheatCatalog, cheatCatalogData,
  cheatHelp, cheatMods, cheatSaveCommands, cheatTimeScale, createCheatState, findCommand,
  findFriendName, findLevelIndex, freeFriendsForLevels, friendsNeededForLevels,
  parseCheat, resetCheats, runCheat, unlockAllLevels,
} from './src/cheats.js';
import { CHARACTERS, LEVELS } from './src/levels.js';
import { levelLock, normalizeProgress } from './src/progression.js';
import { Player } from './src/player.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));
const makeWorld = () => ({ start: new THREE.Vector3(0, 0, 0), boxes: [], killY: -20 });
const idleInput = () => ({
  movement: () => ({ x: 0, y: 0 }),
  hit: (...codes) => codes.includes('Space'),
  down: (...codes) => codes.includes('Space'),
});
const emptyProgress = () => normalizeProgress(null);
const context = (extra = {}) => ({ state: createCheatState(), progress: emptyProgress(), ...extra });

test('i codici partono spenti e i valori sono neutri', () => {
  const state = createCheatState();
  assert.deepEqual(Object.keys(state).sort(), [...CHEAT_FLAGS].sort());
  assert.ok(CHEAT_FLAGS.every((flag) => state[flag] === false));
  const mods = cheatMods(state);
  assert.deepEqual({ ...mods }, { scale: 1, speed: 1, jump: 1, gravity: 1, head: 1, time: 1 });
  assert.equal(cheatTimeScale(state), 1);
});

test('i codici strampalati cambiano scala, salto, gravità e tempo', () => {
  const giant = cheatMods({ giant: true });
  assert.equal(giant.scale, 2.4);
  assert.ok(giant.jump > 1);
  const tiny = cheatMods({ tiny: true });
  assert.equal(tiny.scale, 0.34);
  assert.ok(tiny.speed > 1);
  const both = cheatMods({ giant: true, tiny: true });
  assert.equal(both.scale, 2.4, 'il gigante vince sul piccolo, come nei trucchi originali');
  const moon = cheatMods({ moon: true });
  assert.equal(moon.gravity, 0.45);
  assert.equal(moon.jump, 2.2);
  assert.equal(cheatMods({ head: true }).head, 2.1);
  assert.equal(cheatMods({ turbo: true }).speed, 2.5);
  assert.equal(cheatMods({ slow: true }).time, 0.35);
});

test('applyCheatMods copia i valori sul giocatore, dio compreso', () => {
  const player = new Player(makeWorld());
  applyCheatMods(player, { giant: true, moon: true, head: true, god: true });
  assert.equal(player.cheatScale, 2.4);
  assert.equal(player.cheatGravity, 0.45);
  assert.equal(player.cheatHead, 2.1);
  assert.equal(player.godMode, true);
  applyCheatMods(player, createCheatState());
  assert.equal(player.cheatScale, 1);
  assert.equal(player.godMode, false);
  assert.equal(applyCheatMods(null, createCheatState()), null);
});

test('in modalità dio il colpo arriva ma la salute resta', () => {
  const player = new Player(makeWorld());
  player.hp = 3;
  assert.equal(player.hurt(0, 0), true);
  assert.equal(player.health, player.healthMax - 1, 'il colpo toglie salute');
  assert.equal(player.hp, 3, 'il colpo non toglie una vita');
  player.godMode = true;
  player.invuln = 0;
  assert.equal(player.hurt(0, 0), false);
  assert.equal(player.health, player.healthMax - 1);
  assert.equal(player.hp, 3);
});

test('salto lunare e turbo si sentono nella fisica del giocatore', () => {
  const normal = new Player(makeWorld());
  normal.grounded = true;
  normal.update(1 / 60, idleInput(), 0);
  const moon = new Player(makeWorld());
  moon.grounded = true;
  moon.cheatJump = 2.2;
  moon.update(1 / 60, idleInput(), 0);
  assert.ok(moon.v.y > normal.v.y * 2, 'il salto lunare deve salire più del doppio');
  const fast = new Player(makeWorld());
  fast.cheatSpeed = 2.5;
  const slow = new Player(makeWorld());
  const move = { movement: () => ({ x: 1, y: 0 }), hit: () => false, down: () => false };
  for (let i = 0; i < 20; i++) { fast.update(1 / 60, move, 0); slow.update(1 / 60, move, 0); }
  assert.ok(Math.abs(fast.v.x) > Math.abs(slow.v.x) * 1.5);
});

test('parseCheat riconosce comando, alias e argomenti', () => {
  assert.equal(parseCheat('grimaldello').command.id, 'grimaldello');
  assert.equal(parseCheat('sblocca').command.id, 'grimaldello', 'il nome vecchio resta alias');
  assert.equal(parseCheat('  UNLOCK ').command.id, 'grimaldello');
  assert.equal(parseCheat('vai 12').args[0], '12');
  assert.equal(parseCheat('avatar marie antoine').args.join(' '), 'marie antoine');
  assert.equal(parseCheat('').command, null);
  assert.equal(parseCheat('nonsense').command, null);
  assert.equal(findCommand('help').id, 'aiutino');
  assert.equal(findCommand('boh'), null);
});

test('ogni comando ha uso, descrizione e alias non ambigui', () => {
  assert.ok(CHEAT_COMMANDS.length >= 20, `pochi codici: ${CHEAT_COMMANDS.length}`);
  const names = new Set();
  for (const command of CHEAT_COMMANDS) {
    assert.ok(command.usage && command.summary && typeof command.run === 'function', command.id);
    for (const name of [command.id, ...command.aliases]) {
      assert.ok(!names.has(name), `nome ripetuto: ${name}`);
      names.add(name);
    }
  }
  assert.equal(cheatHelp().split('\n').length, CHEAT_COMMANDS.length);
  assert.ok(cheatHelp().includes('grimaldello'));
});

test('i nomi vengono dalla saga e gli alias vecchi portano allo stesso codice', () => {
  const saga = [
    'grimaldello', 'gattabuia', 'sbobbapizza', 'guanti', 'gattone', 'forno', 'frateivan',
    'sindacopo', 'lumachino', 'antirazzo', 'rapa', 'stivali', 'glassato', 'baba',
    'nightclub', 'grandine', 'doppelganger', 'saloon', 'remastered', 'esorcismo', 'nanna', 'aiutino',
  ];
  assert.deepEqual(CHEAT_COMMANDS.map((command) => command.id).sort(), [...saga].sort());
  const pairs = [
    ['sblocca', 'grimaldello'], ['amici', 'gattabuia'], ['fette', 'sbobbapizza'],
    ['dio', 'guanti'], ['cuori', 'gattone'], ['pizza', 'forno'], ['miracolo', 'frateivan'],
    ['gigante', 'sindacopo'], ['piccolo', 'lumachino'], ['luna', 'antirazzo'], ['testa', 'rapa'],
    ['turbo', 'stivali'], ['congelati', 'glassato'], ['lento', 'baba'], ['disco', 'nightclub'],
    ['pioggia', 'grandine'], ['avatar', 'doppelganger'], ['vai', 'saloon'],
    ['remaster', 'remastered'], ['nitido', 'remastered'], ['hd', 'remastered'],
    ['reset', 'esorcismo'], ['chiudi', 'nanna'], ['comandi', 'aiutino'],
  ];
  for (const [alias, id] of pairs) assert.equal(findCommand(alias).id, id, `${alias} deve portare a ${id}`);
});

test('aiutino stampa ogni codice con famiglia, effetto e alias', () => {
  const catalog = cheatCatalog();
  const lines = catalog.split('\n');
  assert.ok(lines[0].includes(String(CHEAT_COMMANDS.length)), 'l intestazione conta i codici');
  for (const family of CHEAT_FAMILIES) {
    assert.ok(catalog.includes(`${family.title}:`), `manca la famiglia ${family.title}`);
    assert.ok(CHEAT_COMMANDS.some((command) => command.family === family.id), `famiglia vuota: ${family.id}`);
  }
  for (const command of CHEAT_COMMANDS) {
    const line = lines.find((text) => text.trim().startsWith(command.usage));
    assert.ok(line, `riga mancante per ${command.id}`);
    assert.ok(line.includes(command.id), `l'aiutino non nomina ${command.id}`);
    assert.ok(line.includes(command.summary), `manca l effetto di ${command.id}`);
    for (const alias of command.aliases) assert.ok(line.includes(alias), `${command.id}: manca l alias ${alias}`);
  }
  const result = runCheat('aiutino', context());
  assert.equal(result.ok, true);
  assert.ok(result.text.split('\n').length > CHEAT_COMMANDS.length, 'l elenco deve essere su più righe');
  assert.equal(runCheat('comandi', context()).text, result.text, "«comandi» resta alias dell'aiutino");
  assert.equal(runCheat('help', context()).text, result.text);
});

test("l'aiutino ha una versione a schede, e nasce dagli stessi dati del testo", () => {
  const data = cheatCatalogData();
  assert.ok(data.note.includes(String(CHEAT_COMMANDS.length)), 'la nota non conta i codici');
  assert.ok(data.footer.includes('grimaldello'), 'il fondo non dice chi scrive nel salvataggio');
  // Le famiglie restano nell'ordine dichiarato e nessuna è vuota.
  assert.deepEqual(data.families.map((family) => family.id), CHEAT_FAMILIES.map((family) => family.id));
  // Ogni codice compare una volta sola, con uso, effetto e alias separati.
  const seen = data.families.flatMap((family) => family.items);
  assert.equal(seen.length, CHEAT_COMMANDS.length, 'schede mancanti o doppie');
  for (const command of CHEAT_COMMANDS) {
    const item = seen.filter((entry) => entry.id === command.id);
    assert.equal(item.length, 1, `${command.id}: ${item.length} schede`);
    assert.equal(item[0].usage, command.usage);
    assert.equal(item[0].summary, command.summary);
    assert.deepEqual(item[0].aliases, [...command.aliases]);
  }
  // Il testo resta la stessa cosa letta in fila: nota, famiglie, fondo.
  const catalog = cheatCatalog();
  let cursor = -1;
  for (const family of data.families) {
    const at = catalog.indexOf(`${family.title}:`);
    assert.ok(at > cursor, `la famiglia ${family.id} è fuori ordine nel testo`);
    cursor = at;
    for (const item of family.items) assert.ok(catalog.includes(item.usage));
  }
  const result = runCheat('aiutino', context());
  assert.equal(result.catalog.families.length, CHEAT_FAMILIES.length, 'runCheat non passa le schede');
  assert.equal(result.catalog.families.flatMap((family) => family.items).length, CHEAT_COMMANDS.length);
  // Gli altri codici non portano schede: restano una riga di testo.
  assert.equal(runCheat('nanna', context()).catalog, null);
});

test('riga vuota e codice sconosciuto non rompono la console', () => {
  const ctx = context();
  assert.equal(runCheat('', ctx).ok, false);
  assert.equal(runCheat('   ', ctx).ok, false);
  const unknown = runCheat('pippo', ctx);
  assert.equal(unknown.ok, false);
  assert.ok(unknown.text.includes('pippo'));
  assert.equal(unknown.save, false);
});

test('sblocca apre tutte le tappe e il salvataggio va scritto', () => {
  const ctx = context();
  assert.equal(levelLock(LEVELS.length - 1, ctx.progress).locked, true);
  const result = runCheat('sblocca', ctx);
  assert.equal(result.ok, true);
  assert.equal(result.save, true, 'il comando deve chiedere il salvataggio');
  for (let index = 0; index < LEVELS.length; index++) assert.equal(levelLock(index, ctx.progress).locked, false, `tappa ${index}`);
  assert.equal(runCheat('sblocca', ctx).text.includes('già'), true);
});

test('amici svela i trenta per la sessione senza scrivere nel salvataggio', () => {
  const ctx = context();
  const before = JSON.stringify(ctx.progress);
  const result = runCheat('amici', ctx);
  assert.equal(result.ok, true);
  assert.equal(result.save, false, 'lo svelamento non deve salvare');
  assert.equal(ctx.state.revealFriends, true);
  assert.equal(ctx.progress.friends.length, 0, 'il salvataggio resta con i soli amici veri');
  assert.equal(JSON.stringify(ctx.progress), before, 'progress non viene toccato');
  const total = allFriendNames().length;
  assert.ok(result.text.includes(`${total} amici su ${total}`), result.text);
  assert.ok(result.text.includes('Nel salvataggio restano 0'));
  assert.ok(runCheat('compagni', ctx).text.includes('già'));
  // Con qualche amico vero il messaggio dice quanti restano nel salvataggio.
  const ctx2 = context();
  ctx2.progress.friends = ['Joe', 'Alex'];
  assert.ok(runCheat('amici', ctx2).text.includes('restano 2'));
  assert.deepEqual(ctx2.progress.friends, ['Joe', 'Alex']);
  assert.equal(Object.values(CHARACTERS).length >= total, true);
});

test('le funzioni di sblocco sono pure e contano bene', () => {
  const progress = emptyProgress();
  assert.equal(unlockAllLevels(progress), LEVELS.length);
  assert.equal(unlockAllLevels(progress), 0);
  assert.equal(progress.friends.length, 0, 'sblocca da solo non regala amici');
  assert.ok(friendsNeededForLevels(progress) > 0, 'le ultime tappe chiedono ancora amici');
  const fresh = emptyProgress();
  assert.equal(allFriendNames().length, 30, 'Gioppino non si sblocca con un codice');
});

test('sblocca libera anche gli amici che le ultime tappe pretendono', () => {
  const progress = emptyProgress();
  const required = Math.max(...LEVELS.map((level) => Number(level.requires) || 0));
  assert.ok(required > 0, 'almeno una tappa deve chiedere amici');
  assert.equal(friendsNeededForLevels(progress), required);
  unlockAllLevels(progress);
  assert.equal(freeFriendsForLevels(progress), required);
  assert.equal(progress.friends.length, required);
  assert.equal(freeFriendsForLevels(progress), 0, 'la seconda volta non aggiunge doppioni');
  assert.equal(new Set(progress.friends).size, required);
  for (let index = 0; index < LEVELS.length; index++) assert.equal(levelLock(index, progress).locked, false, `tappa ${index}`);
});

test('fette, dio, cuori e reset cambiano lo stato giusto', () => {
  const player = new Player(makeWorld());
  player.hp = 1;
  player.health = 1;
  const ctx = context({ player });
  assert.equal(runCheat('fette', ctx).ok, true);
  assert.equal(ctx.state.infiniteAmmo, true);
  assert.equal(runCheat('fette', ctx).ok, true);
  assert.equal(ctx.state.infiniteAmmo, false);
  assert.equal(runCheat('dio', ctx).ok, true);
  assert.equal(ctx.state.god, true);
  const hearts = runCheat('cuori', ctx);
  assert.equal(hearts.save, false, 'le vite non si salvano: sono una regola della zona');
  assert.equal(ctx.progress.maxHearts, 7, 'il massimo resta sette');
  assert.equal(player.hpMax, 7, 'il pranzo non alza il massimo');
  assert.equal(player.hp, 1, 'il pranzo non tocca le vite');
  assert.equal(player.health, player.healthMax, 'il pranzo riempie la barra della vita in corso');
  ctx.state.giant = true; ctx.state.moon = true; ctx.state.disco = true;
  assert.equal(runCheat('reset', ctx).ok, true);
  assert.ok(CHEAT_FLAGS.every((flag) => ctx.state[flag] === false));
  assert.equal(ctx.progress.maxHearts, 7, 'reset non tocca gli sblocchi');
});

test('gigante e piccolo si escludono a vicenda', () => {
  const ctx = context();
  runCheat('gigante', ctx);
  assert.equal(ctx.state.giant, true);
  runCheat('piccolo', ctx);
  assert.equal(ctx.state.tiny, true);
  assert.equal(ctx.state.giant, false);
  runCheat('gigante', ctx);
  assert.equal(ctx.state.giant, true);
  assert.equal(ctx.state.tiny, false);
});

test('i codici di fisica non scrivono nel salvataggio', () => {
  const ctx = context();
  for (const line of ['gigante', 'luna', 'testa', 'turbo', 'lento', 'congelati', 'disco']) {
    assert.equal(runCheat(line, ctx).save, false, line);
  }
  assert.ok(!JSON.stringify(ctx.progress).includes('giant'));
  assert.deepEqual([...cheatSaveCommands()], ['grimaldello']);
});

test('vai trova la tappa per numero e per nome e la forza', () => {
  const jumps = [];
  const ctx = context({ actions: { jumpToLevel: (index) => jumps.push(index) } });
  assert.equal(runCheat('vai 3', ctx).ok, true);
  assert.equal(jumps[0], 2);
  assert.equal(runCheat('vai natale-2', ctx).ok, true);
  assert.equal(LEVELS[jumps[1]].id, 'natale-2');
  assert.equal(runCheat('vai ghirlande', ctx).ok, true);
  assert.equal(LEVELS[jumps[2]].id, 'natale-1');
  assert.equal(findLevelIndex('12'), 11);
  assert.equal(findLevelIndex('tappa inesistente'), -1);
  assert.equal(runCheat('vai zzz', ctx).ok, false);
  assert.equal(runCheat('vai', context()).ok, false, 'senza livello in corso il codice avvisa');
});

test('avatar accetta nomi parziali e senza accenti', () => {
  const swapped = [];
  const ctx = context({ actions: { swapAvatar: (name) => swapped.push(name) } });
  const result = runCheat('avatar brise', ctx);
  assert.equal(result.ok, true);
  assert.equal(swapped[0], 'Brisé');
  assert.equal(findFriendName('MARIE'), 'Marie Antoine');
  assert.equal(findFriendName('nessuno'), null);
  assert.equal(runCheat('avatar', ctx).ok, false);
});

test('pioggia e pizza passano dai numeri giusti', () => {
  const rain = [];
  const pizza = [];
  const ctx = context({ actions: { rainSlices: (n) => rain.push(n), addPizza: (n) => (pizza.push(n), n) } });
  assert.equal(runCheat('pioggia 10', ctx).ok, true);
  assert.equal(rain[0], 10);
  assert.equal(runCheat('pioggia', ctx).ok, true);
  assert.equal(rain[1], 24);
  assert.equal(runCheat('pioggia 999', ctx).ok, true);
  assert.equal(rain[2], 80);
  assert.equal(runCheat('pizza', ctx).ok, true);
  assert.equal(pizza[0], 30);
  assert.equal(runCheat('pizza 5', ctx).ok, true);
  assert.equal(pizza[1], 5);
});

test('chiudi chiede la chiusura, miracolo ricarica', () => {
  const close = runCheat('chiudi', context());
  assert.equal(close.close, true);
  let healed = 0;
  const ctx = context({ actions: { refill: () => healed++ } });
  assert.equal(runCheat('miracolo', ctx).ok, true);
  assert.equal(healed, 1);
  assert.equal(runCheat('miracolo', context()).ok, false);
});

test('un comando che esplode diventa un messaggio, non un crash', () => {
  // Senza salvataggio «grimaldello» non ha dove scrivere: l'errore deve restare
  // dentro la console, con la riga che lo spiega.
  const result = runCheat('grimaldello', { state: createCheatState(), progress: null });
  assert.equal(result.ok, false);
  assert.ok(result.text.includes('grimaldello'));
  assert.equal(result.close, false);
  assert.equal(result.save, false);
});

test('resetCheats azzera anche uno stato pasticciato', () => {
  const state = { ...createCheatState(), god: true, giant: true, disco: 'sì' };
  resetCheats(state);
  assert.ok(CHEAT_FLAGS.every((flag) => state[flag] === false));
  assert.deepEqual(resetCheats(null), createCheatState());
});

test('la console è collegata al gioco: tasto, pausa e codice in esecuzione', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes("event.code === 'Backslash'"));
  assert.ok(main.includes("event.code === 'IntlBackslash'"));
  assert.ok(main.includes("g.state = 'console'"));
  assert.ok(main.includes('const cheatReturn = ') === false);
  assert.ok(main.includes('runCheat(raw, cheatContext())'));
  assert.ok(main.includes('applyCheatMods(player, cheats)'));
  assert.ok(main.includes('cheatTimeScale(cheats)'));
  assert.ok(main.includes('cheats.infiniteAmmo'));
  assert.ok(main.includes('cheats.freeze'));
  assert.ok(main.includes('cheats.god'));
  assert.ok(main.includes("getElementById('btn-pause-cheats')"));
  assert.ok(main.includes('if (result.save) persist();'));
  assert.ok(main.includes("(consoleKey || event.code === 'Escape')"), 'dentro la console anche il tasto \\ richiude');
  assert.ok(main.includes("['play', 'menu', 'minigame-paused'].includes(g.state)"), 'la console ricorda da dove è partita');
  assert.ok(main.includes("if (cheatReturn === 'minigame-paused')"), 'la pausa del minigioco sopravvive alla console');
});

test('gigante e piccolo sistemano anche la telecamera', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes('const cameraHeight = cameraRig.options.height;'));
  // I fattori dell'inquadratura vengono da una spezzata, non da tre scalini: la
  // taglia passa da 0,34 a 2,4 e la telecamera la segue senza saltare.
  assert.ok(main.includes('const framing = scaleFraming(player.cheatScale)'));
  assert.ok(main.includes('cameraRig.options.distance = api.camDistance * framing.distance'));
  assert.ok(main.includes('cameraRig.options.height = cameraHeight * framing.height'));
});

test('console e interfaccia esistono nel DOM e nei fogli di stile', () => {
  const html = read('./index.html');
  for (const id of ['cheat-console', 'cheat-log', 'cheat-form', 'cheat-input', 'cheat-close', 'btn-pause-cheats']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  // Il tasto vive nei comandi (src/commands.js), resi da ui.renderCommands().
  assert.ok(read('./src/commands.js').includes("console dei codici"), 'il tasto va spiegato nei comandi');
  const ui = read('./src/ui.js');
  assert.ok(ui.includes('openConsole()'));
  assert.ok(ui.includes('consoleWrite('));
  assert.ok(ui.includes("this.consoleInput?.focus()"));
  const css = read('./src/style.css');
  assert.ok(css.includes('#cheat-console'));
  assert.ok(css.includes('.console-log'));
  // L'elenco dei codici non è più un paragrafo incolonnato con gli spazi: ha
  // schede vere, con la griglia a fare le colonne.
  assert.ok(ui.includes('consoleCatalog('), "manca il disegno a schede dell'aiutino");
  for (const rule of ['.console-note', '.console-family', '.console-codes', '.console-code', '.console-usage', '.console-summary', '.console-alias']) {
    assert.ok(css.includes(`${rule} {`), `manca la regola ${rule}`);
  }
  assert.match(css, /\.console-code \{[^}]*grid-template-columns/, 'le colonne non sono una griglia');
  // Le misure: il carattere dell'interfaccia lo sceglie chi gioca e il pannello
  // normalizza l'altezza della x a 0,52, quindi 10px sono 5,2px di x. Niente
  // sotto gli 11px nella console, 13px per le due colonne che si leggono.
  const csso = (rule) => {
    const found = css.match(new RegExp(`\\${rule.replace('.', '.')} \\{([^}]*)\\}`));
    assert.ok(found, `manca la regola ${rule}`);
    const size = found[1].match(/font-size:\s*(?:calc\()?([\d.]+)px/);
    return size ? Number(size[1]) : null;
  };
  for (const rule of ['.console-note', '.console-family', '.console-family-count', '.console-usage', '.console-summary', '.console-alias']) {
    const size = csso(rule);
    assert.ok(size !== null, `${rule} non dichiara una misura`);
    assert.ok(size >= 11, `${rule} scende sotto gli 11px: ${size}`);
  }
  assert.ok(csso('.console-usage') >= 13, "l'uso si legge a 13px o più");
  assert.ok(csso('.console-summary') >= 13, "l'effetto si legge a 13px o più");
  const consoleMain = read('./src/main/console.js');
  assert.ok(consoleMain.includes('if (result.catalog) ui.consoleCatalog(result.catalog);'), 'la console non usa le schede');
  assert.ok(consoleMain.includes("else if (result.text) ui.consoleWrite(result.text"), 'il testo deve restare per gli altri codici');
});

// I codici si documentano in docs/codici.md: il README rimanda, l'elenco sta lì.
test("la documentazione elenca la console, i codici e l'aiutino", () => {
  const doc = read('./docs/codici.md');
  assert.ok(doc.includes('console dei codici'));
  assert.ok(doc.includes('`aiutino` stampa l'));
  for (const command of CHEAT_COMMANDS) {
    assert.ok(doc.includes(`\`${command.id}`), `codice non documentato: ${command.id}`);
  }
  // gli alias vecchi restano citati, altrimenti chi torna al gioco non li trova
  for (const alias of ['sblocca', 'amici', 'fette', 'gigante', 'vai', 'avatar', 'chiudi', 'comandi']) {
    assert.ok(doc.includes(`\`${alias}\``), `alias non documentato: ${alias}`);
  }
});

test('le descrizioni dicono l effetto, non il personaggio', () => {
  // L'aiutino è un elenco di comandi, non un almanacco: la riga deve dire
  // cosa cambia. I nomi dei personaggi restano nei codici da digitare, non
  // nelle descrizioni.
  const vietati = ['Brisé', 'Paolone', 'Ciriaco', 'Rapa Nui', 'Frate Ivan', 'babà',
    'Dream Saloon', 'Navi', 'Fantasma', 'ladro gentiluomo', 'AntiRazzoPupazzo', 'night club'];
  for (const command of CHEAT_COMMANDS) {
    for (const word of vietati) {
      assert.equal(command.summary.includes(word), false, `${command.id}: la descrizione nomina «${word}»`);
    }
    // Una descrizione utile dice un numero (×2,4, 30, 1-999) o se il codice è
    // un interruttore: senza uno dei due non si sa cosa aspettarsi.
    const number = /\d|×/.test(command.summary);
    const toggle = command.summary.includes('interruttore');
    const speciale = command.id === 'aiutino' || command.id === 'nanna';
    assert.ok(speciale || number || toggle, `${command.id}: né un numero né «interruttore»`);
  }
  // Il catalogo stampa gli alias fra parentesi quadre, così non si confondono
  // con le parentesi delle descrizioni.
  assert.ok(cheatCatalog().includes('[alias: '));
  assert.equal(cheatCatalog().includes('(alias: '), false);
});

console.log(`\n${passed} test sui codici superati`);
