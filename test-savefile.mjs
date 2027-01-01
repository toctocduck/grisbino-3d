import assert from 'node:assert/strict';
import {
  buildSaveFile, parseSaveFile, saveFileName, canonicalProgress, validateProgress,
  hashText, looksLikeSave, SAVE_EXTENSION,
} from './src/savefile.js';
import { normalizeProgress } from './src/progression.js';
import { LEVELS, NEW_START, ARCHIVE_START } from './src/levels.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const baseProgress = () => normalizeProgress({
  best: { [LEVELS[0].id]: { gems: 12, friends: 1, done: true } },
  friends: ['Alex', 'Fantasma'],
  minigames: { 'bonus-band-2': { plays: 3, wins: 1, best: 40, won: true, lastScore: 40 } },
  bonus: { 'bonus-band-2': true },
  powers: { scudo: { unlocked: true, charges: 2 } },
  maxHearts: 4,
  collectibles: { 'band/plettro': true, 'band/inventato': true, 'x/y': 'sì' },
});

test('hashText è stabile e ha 16 cifre esadecimali', () => {
  const a = hashText('grisbino');
  assert.equal(a, hashText('grisbino'));
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.notEqual(a, hashText('grisbino '));
});

test('canonicalProgress tiene solo campi noti e ordinati', () => {
  const canonical = canonicalProgress(baseProgress());
  assert.equal(canonical.version, 3);
  assert.deepEqual(Object.keys(canonical), ['version', 'waves', 'bossrush', 'daily', 'maxHearts', 'boots', 'kit', 'friends', 'best', 'minigames', 'bonus', 'powers', 'collectibles']);
  assert.deepEqual(canonical.friends, ['Alex']);
  assert.deepEqual(Object.keys(canonical.collectibles), ['band/plettro']);
  assert.deepEqual(Object.keys(canonical.powers).sort(), ['fette', 'scudo', 'vento']);
});

test('round-trip: un salvataggio costruito si ricarica uguale', () => {
  const progress = baseProgress();
  const text = buildSaveFile(progress, { date: new Date('2026-12-21T09:30:00Z') });
  assert.ok(looksLikeSave(text));
  const parsed = parseSaveFile(text);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.progress.collectibles, progress.collectibles);
  assert.deepEqual(parsed.progress.friends, ['Alex']);
  // Le sette vite del gatto sono una regola fissa: il caricamento le riporta a 7.
  assert.equal(parsed.progress.maxHearts, 7);
  assert.equal(parsed.meta.savedAt, '2026-12-21T09:30:00.000Z');
  assert.equal(parsed.progress.best[LEVELS[0].id].gems, 12);
});

test('un file modificato a mano viene rifiutato', () => {
  const text = buildSaveFile(baseProgress());
  for (const tampered of [
    text.replace('"gems":12', '"gems":9999'),
    text.replace('"maxHearts":7', '"maxHearts":2'),
    text.replace('"done":true', '"done":false'),
    text.replace(/#fnv1a64:[0-9a-f]{16}/, '#fnv1a64:0000000000000000'),
    text.replace('GRISBINO SAVE 1', 'GRISBINO SAVE 9'),
  ]) {
    const parsed = parseSaveFile(tampered);
    assert.equal(parsed.ok, false, `avrebbe dovuto rifiutare: ${tampered.split('\n')[2]}`);
    assert.ok(parsed.error.length > 10);
  }
});

test('file vuoti, troncati o di altri giochi non passano', () => {
  assert.equal(parseSaveFile('').ok, false);
  assert.equal(parseSaveFile('ciao').ok, false);
  const text = buildSaveFile(baseProgress());
  const lines = text.trim().split('\n');
  assert.equal(parseSaveFile(lines.slice(0, 2).join('\n')).ok, false);
  assert.equal(parseSaveFile(lines[1]).ok, false);
  const other = text.replace('"game":"grisbino-3d"', '"game":"altro-gioco"');
  assert.equal(parseSaveFile(other).ok, false);
});

test('i salvataggi di altre persone si caricano: nessun legame con la macchina', () => {
  const theirs = normalizeProgress({
    best: { [LEVELS[0].id]: { gems: 30, friends: 2, done: true } },
    friends: ['Alex', 'Joe'],
    maxHearts: 3,
  });
  const parsed = parseSaveFile(buildSaveFile(theirs));
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.progress.friends.sort(), ['Alex', 'Joe']);
});

test('l’avanzamento incoerente viene bloccato anche con hash valido', () => {
  const skipped = normalizeProgress({ best: { [LEVELS[NEW_START + 4].id]: { gems: 1, friends: 0, done: true } } });
  const errors = validateProgress(canonicalProgress(skipped));
  assert.ok(errors.length >= 1);
  const parsed = parseSaveFile(buildSaveFile(skipped));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /incoerente/i);
});

test('dentro una zona le tappe si aprono una alla volta', () => {
  const block = 0;
  const skip = { best: { [LEVELS[NEW_START + block * 5 + 1].id]: { gems: 1, friends: 0, done: true } } };
  const errors = validateProgress(canonicalProgress(skip));
  assert.ok(errors.some((error) => /tappa precedente/.test(error)), `atteso l’errore sulla tappa precedente, ricevuto: ${errors.join(' ')}`);
  // Con la tappa prima fatta, la seconda passa.
  const ok = { best: {} };
  ok.best[LEVELS[NEW_START + block * 5].id] = { gems: 1, friends: 0, done: true };
  ok.best[LEVELS[NEW_START + block * 5 + 1].id] = { gems: 1, friends: 0, done: true };
  assert.deepEqual(validateProgress(canonicalProgress(ok)), []);
});

test('un finale di regione completato accetta l’inizio della successiva', () => {
  const block = 0;
  const best = {};
  for (let i = block * 5; i < block * 5 + 5; i++) best[LEVELS[i].id] = { gems: 1, friends: 0, done: true };
  best[LEVELS[5].id] = { gems: 1, friends: 0, done: true };
  assert.deepEqual(validateProgress(canonicalProgress({ best })), []);
});

test('campi fuori intervallo vengono limitati o segnalati', () => {
  const wild = canonicalProgress({ maxHearts: 99, best: { [LEVELS[0].id]: { gems: 1e9, friends: 50, done: true } } });
  assert.equal(wild.maxHearts, 7, 'le vite restano sette');
  assert.equal(wild.best[LEVELS[0].id].gems, 9999);
  assert.equal(wild.best[LEVELS[0].id].friends, 8);
  assert.deepEqual(validateProgress(wild), []);
  assert.ok(validateProgress({ maxHearts: 12 }).length >= 1);
  assert.ok(validateProgress({ maxHearts: 2 }).length >= 1, 'meno di tre vite non è valido');
  assert.ok(validateProgress({ maxHearts: 7 }).length === 0, 'sette vite sono valide');
  assert.ok(validateProgress({ best: { 'livello-finto': { done: true } } }).length >= 1);
  assert.ok(validateProgress({ collectibles: { 'band/finto': true } }).length >= 1);
});

test('il nome del file usa l’estensione .grisb e i livelli completati', () => {
  // Il nome porta l'ora locale di chi salva: la data si costruisce con i
  // componenti locali, altrimenti in un fuso diverso da UTC l'attesa cambia.
  const name = saveFileName(baseProgress(), new Date(2026, 2, 4, 5, 6));
  assert.equal(SAVE_EXTENSION, '.grisb');
  assert.match(name, /^grisbino-20260304-0506-1livelli\.grisb$/);
  assert.ok(saveFileName({ best: {} }).endsWith('.grisb'));
});

test('analisi del file: le nuove leghe restano compatibili', () => {
  // Un Archivio con tutti i livelli nuovi completati resta un salvataggio valido.
  const best = {};
  for (let i = NEW_START; i < ARCHIVE_START; i++) best[LEVELS[i].id] = { gems: 3, friends: 1, done: true };
  const parsed = parseSaveFile(buildSaveFile({ best, friends: ['Alex'] }));
  assert.equal(parsed.ok, true);
  assert.equal(Object.keys(parsed.progress.best).length, ARCHIVE_START - NEW_START);
});

console.log(`\n${passed} test sul formato .grisb superati`);
