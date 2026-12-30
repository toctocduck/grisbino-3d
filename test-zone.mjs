// Amici persistenti per zona: la dotazione si azzera solo entrando in una zona
// nuova, chi va ko resta fuori per tutte e cinque le tappe, e la raccolta non
// cambia. La simulazione usa le stesse funzioni pure del gioco.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';

import {
  FRIEND_LIVES, GRISBINO_LIVES, deathOutcome, entryUsedAvatars, pickReserve, reserveCount, zoneEntry, zoneKeyFor,
  zoneFirstLevelIndex, zoneFriendNames, zonePool,
} from './src/avatar.js';
import { LEVELS, LEVEL_BLOCKS } from './src/levels.js';

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
};
const read = (path) => readAll(new URL(path, import.meta.url));

await test('la zona è il blocco: cinque tappe, un solo conto degli amici', () => {
  const first = LEVEL_BLOCKS[0].levels[0];
  const third = LEVEL_BLOCKS[0].levels[2];
  const other = LEVEL_BLOCKS[1].levels[2];
  assert.equal(zoneKeyFor(first), 'block:0');
  assert.equal(zoneKeyFor(third), 'block:0', 'tappe diverse, stessa zona');
  assert.equal(zoneKeyFor(other), 'block:1');
  const legacy = LEVELS.find((level) => level.legacy);
  assert.ok(legacy, 'serve almeno una tappa dell’Archivio');
  assert.equal(zoneKeyFor(legacy), `legacy:${legacy.id}`, 'ogni tappa d’Archivio è zona a sé');
  assert.equal(zoneKeyFor(null), '');
});

await test('la zona riparte piena solo entrando nella sua prima tappa o in una zona nuova', () => {
  const first = LEVEL_BLOCKS[0].levels[0];
  const second = LEVEL_BLOCKS[0].levels[1];
  const fourth = LEVEL_BLOCKS[0].levels[3];
  const otherFirst = LEVEL_BLOCKS[1].levels[0];
  const otherThird = LEVEL_BLOCKS[1].levels[2];

  const opening = zoneEntry({ level: first, previousKey: '', fallen: [] });
  assert.deepEqual(opening, { key: 'block:0', reset: true, fallen: [] });

  const carried = zoneEntry({ level: second, previousKey: 'block:0', fallen: ['Alex'] });
  assert.equal(carried.reset, false, 'dentro la zona i caduti restano fuori');
  assert.deepEqual(carried.fallen, ['Alex']);
  assert.notEqual(carried.fallen, ['Alex'], 'la lista di ritorno è una copia');

  const later = zoneEntry({ level: fourth, previousKey: 'block:0', fallen: ['Alex', 'Joe'] });
  assert.deepEqual(later.fallen, ['Alex', 'Joe']);

  const newZone = zoneEntry({ level: otherFirst, previousKey: 'block:0', fallen: ['Alex', 'Joe'] });
  assert.equal(newZone.reset, true, 'zona nuova, dotazione piena');
  assert.deepEqual(newZone.fallen, []);
  assert.equal(newZone.key, 'block:1');

  const jumpIn = zoneEntry({ level: otherThird, previousKey: 'block:0', fallen: ['Alex'] });
  assert.equal(jumpIn.reset, true, 'entrare in una zona dal menù rifà la dotazione');

  const replayFirst = zoneEntry({ level: first, previousKey: 'block:0', fallen: ['Alex'] });
  assert.equal(replayFirst.reset, true, 'ripartire dalla prima tappa della zona rifà la dotazione');

  const legacy = LEVELS.find((level) => level.legacy);
  const archive = zoneEntry({ level: legacy, previousKey: `legacy:${legacy.id}`, fallen: ['Alex'] });
  assert.equal(archive.reset, true, 'l’Archivio non eredita i caduti');
});

await test('reserveCount conta solo chi può entrare davvero', () => {
  assert.equal(reserveCount(['Joe', 'Alex']), 2);
  assert.equal(reserveCount(['Joe', 'Alex'], ['Joe']), 1);
  assert.equal(reserveCount(['Joe', 'Alex'], [], ['Alex']), 1);
  assert.equal(reserveCount(['Joe', 'Joe', 'Alex']), 2, 'niente doppioni');
  assert.equal(reserveCount(['Joe', 'Sconosciuto']), 1, 'i nomi inventati non contano');
  assert.equal(reserveCount([], [], []), 0);
  assert.equal(reserveCount(null), 0);
});

await test('una zona intera: il gatto scende a sette vite, poi la fila si accorcia', () => {
  // Due amici liberati in questa zona.
  const freed = ['Joe', 'Alex'];
  let fallen = [];
  let key = '';
  const enter = (level, inField = null) => {
    const zone = zoneEntry({ level, previousKey: key, fallen });
    key = zone.key; fallen = zone.fallen;
    // L'avatar che scende in campo è già speso, come nel gioco.
    let used = entryUsedAvatars(fallen, inField);
    return {
      get usedList() { return used; },
      add(name) { used = [...used, name]; },
    };
  };
  const zone = LEVEL_BLOCKS[0];

  // Tappa 1: la zona parte senza amici in panchina e con le sette vite del gatto.
  assert.equal(GRISBINO_LIVES, 7, 'Grisbino è un gatto: sette vite');
  let level = enter(zone.levels[0]);
  assert.deepEqual(level.usedList, []);
  assert.equal(reserveCount(freed, level.usedList), 2);

  // Le vite del gatto valgono per la zona intera: la tappa dopo non le ricarica.
  level = enter(zone.levels[1]);
  assert.deepEqual(level.usedList, [], 'la tappa eredita solo i caduti');

  // Il gatto resta senza vite: il comando passa all’ultimo liberato (Alex).
  let outcome = deathOutcome(freed, level.usedList, []);
  assert.equal(outcome.reserve.name, 'Alex');
  assert.equal(outcome.hearts, FRIEND_LIVES, 'l’amico entra con tre cuori');
  level.add(outcome.reserve.name);
  fallen = ['Alex'];

  // Alex cade: il gatto non torna, entra Joe.
  level = enter(zone.levels[2]);
  assert.deepEqual(level.usedList, ['Alex']);
  assert.equal(reserveCount(freed, level.usedList), 1);
  assert.equal(pickReserve(freed, level.usedList)?.name, 'Joe');
  outcome = deathOutcome(freed, level.usedList, []);
  assert.equal(outcome.reserve.name, 'Joe');
  level.add(outcome.reserve.name);
  fallen = ['Alex', 'Joe'];

  // Joe cade: la fila è finita, non resta nessuno e la partita si chiude.
  level = enter(zone.levels[3]);
  assert.deepEqual(level.usedList, ['Alex', 'Joe']);
  assert.equal(reserveCount(freed, level.usedList), 0);
  assert.equal(pickReserve(freed, level.usedList), null);
  outcome = deathOutcome(freed, level.usedList, []);
  assert.equal(outcome.reserve, null, 'senza riserve non c’è sostituto');
  assert.equal(outcome.hearts, 0);

  // Zona nuova: i caduti tornano disponibili e il gatto riparte da sette.
  const next = enter(LEVEL_BLOCKS[1].levels[0]);
  assert.deepEqual(next.usedList, [], 'zona nuova, dotazione piena');
  assert.equal(reserveCount(freed, next.usedList), 2);
});

await test('l’amico portato dalla tappa prima non è una riserva di se stesso', () => {
  const freed = ['Alex'];
  // Alex ha chiuso la tappa 1 in campo: la tappa 2 comincia con lui, non con
  // Grisbino. Senza registrarlo fra gli spesi tornava come sostituto di sé.
  const used = entryUsedAvatars([], 'Alex');
  assert.deepEqual(used, ['Alex'], 'l’avatar in campo è già speso');
  assert.equal(reserveCount(freed, used), 0, 'chi è in campo non è in panchina');
  assert.equal(pickReserve(freed, used), null, 'non può sostituire se stesso');
  assert.equal(deathOutcome(freed, used, []).reserve, null, 'la zona finisce qui, non regala una vita');
  // Prova del contrario: con l'elenco senza l'avatar in campo il difetto c'era.
  assert.equal(pickReserve(freed, [])?.name, 'Alex');
  // Grisbino non è una riserva e non entra nell'elenco.
  assert.deepEqual(entryUsedAvatars([], null), []);
  assert.deepEqual(entryUsedAvatars([], 'Grisbino'), []);
  assert.deepEqual(entryUsedAvatars([], '  '), []);
  assert.deepEqual(entryUsedAvatars(['Alex'], 'Alex'), ['Alex'], 'niente doppioni');
  assert.deepEqual(entryUsedAvatars(['Joe', 7], 'Alex'), ['Joe', 'Alex'], 'solo nomi veri');
  assert.notEqual(entryUsedAvatars(['Joe'], null), entryUsedAvatars(['Joe'], null));
});

await test('il game over fa ripartire la zona dalla sua prima tappa', () => {
  const second = LEVEL_BLOCKS[3].levels[1];
  const firstOfZone = LEVEL_BLOCKS[3].levels[0];
  assert.equal(zoneFirstLevelIndex(LEVELS, second), LEVELS.indexOf(firstOfZone));
  const lesson = LEVELS[2];
  assert.equal(zoneFirstLevelIndex(LEVELS, lesson), 0, 'la zona 0 torna alla prima lezione');
  const legacy = LEVELS.find((level) => level.legacy);
  assert.equal(zoneFirstLevelIndex(LEVELS, legacy), LEVELS.indexOf(legacy));
  assert.equal(zoneFirstLevelIndex(LEVELS, null), -1);
});

await test('gli amici in gabbia non contano, nemmeno dopo un ko', () => {
  const freed = ['Joe', 'Alex'];
  const caged = ['Alex'];
  assert.equal(reserveCount(freed, [], caged), 1);
  assert.equal(deathOutcome(freed, [], caged).reserve.name, 'Joe');
  assert.equal(deathOutcome(freed, ['Joe'], caged).reserve, null);
  assert.equal(deathOutcome(freed, ['Joe'], caged).hearts, 0);
});

await test('main.js tiene i caduti nella zona e trasporta le vite con un +1 per tappa', () => {
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'deathOutcome', './avatar.js'), 'main deve leggere le regole degli avatar');
  assert.ok(main.includes('fallenAvatars: [], zoneKey: '), 'manca lo stato di zona');
  assert.ok(main.includes('const zone = zoneEntry({ level: def, previousKey: g.zoneKey, fallen: g.fallenAvatars });'));
  assert.ok(main.includes('g.zoneKey = zone.key; g.fallenAvatars = zone.fallen;'));
  assert.ok(main.includes('g.usedAvatars = [...g.fallenAvatars];'), 'la tappa deve ereditare i caduti della zona');
  assert.ok(main.includes('g.usedAvatars = entryUsedAvatars(g.fallenAvatars, g.player?.avatar);'),
    'l’avatar in campo non deve passare per una riserva');
  // Le vite si trasportano con un +1 per tappa, ma solo dentro la zona: la
  // tappa nuova non riparte da sette, riparte da quelle rimaste più una.
  const start = main.slice(main.indexOf('function startLevel('), main.indexOf('function failLevel('));
  assert.ok(!start.includes('g.usedAvatars = [];'), 'il vecchio azzeramento per tappa non deve restare');
  assert.ok(start.includes('hpMax: grisbinoLives'), 'il gatto entra con le vite trasportate');
  assert.ok(start.includes("g.player.applySpecies('Grisbino', grisbinoLives);"), 'Grisbino entra con le vite della tappa');
  assert.ok(start.includes("nextLevelLives(carriedFor(null), 'Grisbino', { fresh: zone.reset })"), 'ingresso in zona pieno, poi un +1');
  assert.ok(start.includes("g.player.applySpecies(character.name, nextLevelLives(carriedFor(character.name), character.name, { fresh: zone.reset }))"), 'anche l’amico in campo trasporta le vite');
  assert.equal(main.includes('zoneHp'), false, 'i cuori non tornano alla vecchia regola per tappa');
  assert.ok(!start.includes('hpMax: progress.maxHearts'), 'la tappa non deve leggere i cuori dal salvataggio');
  assert.ok(start.includes('if (zone.reset) { g.zoneFreed = []; g.zoneAvatar = null; g.zoneLives = null; }'), 'la zona nuova azzera la squadra e le vite trasportate');
  assert.ok(main.includes('g.zoneLives = g.player ? { name: g.zoneAvatar'), 'la tappa chiusa registra le vite rimaste');

  // L'amico in campo che esaurisce i cuori finisce tra i caduti della zona.
  const death = main.slice(main.indexOf('function handleDeath()'), main.indexOf('return { availableFriends'));
  const recordAt = death.indexOf('const fallenNow = inField && !g.fallenAvatars.includes(inField) ? inField : null;');
  const pushAt = death.indexOf('if (fallenNow) g.fallenAvatars.push(fallenNow);');
  const outcomeAt = death.indexOf('deathOutcome(availableFriends(), spent, cagedFriends())');
  assert.ok(recordAt > 0 && pushAt > recordAt, 'il ko dell’amico non viene registrato');
  assert.ok(outcomeAt > pushAt, 'prima si registra il caduto, poi si sceglie il sostituto');
  assert.ok(death.includes('swapToReserve(outcome.reserve, outcome.hearts, fallenNow || \'Grisbino\');'), 'il sostituto deve sapere chi è caduto');
  assert.ok(death.includes('gameOver();'), 'senza riserve la partita si chiude');
  assert.ok(!death.includes('backToGrisbino'), 'il gatto non torna in campo');
  assert.ok(!death.includes('progress.friends.push'), 'il ko non deve toccare la raccolta');
  assert.ok(main.includes('fuori per il resto della zona'), 'manca l’avviso del ko');

  // Il game over conta i caduti della zona, non della singola tappa.
  const over = main.slice(main.indexOf('function gameOver()'), main.indexOf('function handleDeath()'));
  assert.ok(over.includes('friends: g.fallenAvatars.length'));
  assert.ok(over.includes('zoneFirstLevelIndex(LEVELS, def)'), 'il riepilogo dice da dove si riparte');
  assert.ok(over.includes('restartZone()'), 'il pulsante deve far ripartire la zona');

  // Ripartenza: sette vite, nessun amico, prima tappa della zona.
  const again = main.slice(main.indexOf('function restartZone()'), main.indexOf('function handleDeath()'));
  assert.ok(again.includes('g.zoneAvatar = null;'), 'la zona nuova deve ripartire dal gatto');
  assert.ok(again.includes('g.zoneFreed = []; g.fallenAvatars = []; g.usedAvatars = []; g.zoneKey = \'\';'));
  assert.ok(again.includes("startLevel(index >= 0 ? index : g.levelIndex, { force: true, keepTeam: true });"),
    'la zona riparte da capo ma la squadra scelta resta');

  // All’ingresso in una zona nuova si annuncia la dotazione.
  assert.ok(main.includes('reserveCount(api.availableFriends(), g.usedAvatars, api.cagedFriends())'));
  assert.ok(main.includes('Chi va ko resta fuori per tutta la zona.'));
});

await test('il codice amici svela per la sessione e non scrive nel salvataggio', () => {
  const cheats = read('./src/cheats.js');
  const command = cheats.slice(cheats.indexOf("id: 'gattabuia'"), cheats.indexOf("id: 'sbobbapizza'"));
  assert.ok(command.includes('revealFriends = true'), 'il codice non svela niente');
  assert.ok(!command.includes('saves: true'), 'lo svelamento non deve salvare');
  assert.ok(!command.includes('progress.friends ='), 'il codice non deve toccare la raccolta');
  assert.ok(command.includes('Nel salvataggio restano'), 'il messaggio deve dire cosa resta davvero');

  const main = read('./src/main.js');
  assert.ok(main.includes('function availableFriends()'));
  assert.ok(main.includes('zonePool(g.zoneFreed, roster)'), 'le riserve devono venire dalla zona, non dal salvataggio');
  assert.ok(main.includes('ui.openCodex({ ...progress, friends: progress.friends })'), 'la raccolta mostra tutti i liberati');
  // La raccolta non viene mai scritta dal codice: si mostra una copia.
  assert.ok(!main.includes('progress.friends ='), 'main non deve riscrivere la lista degli amici');
});

await test('la squadra di una zona è fatta solo dei suoi prigionieri', () => {
  const zoneOne = LEVELS.filter((level) => level.blockIndex === 1);
  const roster = zoneFriendNames(LEVELS, zoneOne[0]);
  assert.ok(roster.length >= 4, `attesi almeno quattro amici in zona 1, ricevuti ${roster.length}`);
  assert.ok(!roster.includes('Balthazar'), 'un prigioniero di un’altra zona non appartiene a questa');
  // Al livello 1 non c’è ancora nessuno: la zona parte vuota.
  assert.deepEqual(zonePool([], roster), []);
  // Chi è stato liberato in un’altra zona resta fuori.
  assert.deepEqual(zonePool(['Balthazar'], roster), []);
  // Un liberato della zona entra, e l’ordine di liberazione si conserva.
  const first = zoneOne[0].friends[0].name;
  assert.deepEqual(zonePool([first], roster), [first]);
  assert.deepEqual(zonePool([first, first], roster), [first]);
  // L’Archivio è zona a sé: un solo livello, i suoi amici.
  const legacy = LEVELS.find((level) => level.legacy);
  const legacyRoster = zoneFriendNames(LEVELS, legacy);
  assert.deepEqual(legacyRoster, legacy.friends.map((entry) => entry.name));
  // La zona 0 non ha amici da liberare.
  assert.deepEqual(zoneFriendNames(LEVELS, LEVELS[0]), []);
});


console.log(`\n${passed} test sulla persistenza degli amici per zona superati`);
