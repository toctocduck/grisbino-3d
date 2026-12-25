import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import { CHARACTERS } from './src/levels.js';
import {
  ENEMY_KIND_LABELS, NATURES, FRIEND_NATURES, AFFINITY_MULTIPLIER,
  natureOf, natureLabel, strongKinds, affinityFor, affinityMultiplier,
  natureSummary, counterPicks,
} from './src/affinity.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };
const read = (path) => readAll(new URL(path, import.meta.url));

const enemyKinds = Object.keys(ENEMY_KIND_LABELS);

test('ogni amico della raccolta ha una natura registrata', () => {
  const names = Object.values(CHARACTERS).map((entry) => entry.name);
  assert.equal(names.length, 30);
  for (const name of names) {
    assert.ok(natureOf(name), `${name} non ha una natura`);
    assert.ok(NATURES[natureOf(name)], `la natura di ${name} non esiste`);
  }
  // Nessuna natura orfana: ogni chiave della tabella appartiene a qualcuno.
  const used = new Set(Object.values(FRIEND_NATURES));
  for (const key of Object.keys(NATURES)) assert.ok(used.has(key), `la natura ${key} non ha amici`);
});

test('ogni tipo di nemico ha almeno una natura forte contro di lui', () => {
  for (const kind of enemyKinds) {
    const counters = Object.entries(NATURES).filter(([, nature]) => nature.kinds.includes(kind));
    assert.ok(counters.length >= 1, `nessuno è forte contro ${kind}`);
  }
});

test('la natura raddoppia il danno solo contro i suoi bersagli', () => {
  const elena = affinityFor('Elena', 'detective');
  assert.equal(elena.strong, true);
  assert.equal(elena.multiplier, AFFINITY_MULTIPLIER);
  assert.equal(elena.multiplier, 2);
  assert.equal(elena.label, 'Indagine');
  assert.deepEqual(elena.against, ['detective', 'sindaca']);
  // Contro un drone Elena resta normale.
  assert.equal(affinityMultiplier('Elena', 'drone'), 1);
  assert.equal(affinityFor('Elena', 'drone').strong, false);
  // La speziale è del bosco: i coccodrilli non la temono.
  assert.equal(affinityMultiplier('Sbobburza', 'croc'), 1);
});

test('Grisbino e i nomi sconosciuti non hanno affinità', () => {
  assert.equal(natureOf('Grisbino'), null);
  assert.equal(natureOf('Nessuno'), null);
  assert.equal(affinityMultiplier('Grisbino', 'guard'), 1);
  assert.equal(affinityMultiplier(undefined, 'guard'), 1);
  assert.equal(natureLabel('Grisbino'), 'Natura non registrata');
  assert.deepEqual(strongKinds('Grisbino'), []);
  assert.equal(natureSummary('Grisbino'), 'Natura non registrata.');
});

test('la sintesi della natura nomina i bersagli con la congiunzione giusta', () => {
  assert.equal(natureSummary('Alex'), 'Tecnologia: forte contro droni e cultisti.');
  assert.equal(natureSummary('Giorgio'), 'Politica: forte contro sindache, presidi e magnati.');
  assert.match(natureSummary('Bepi'), /^Acqua: forte contro coccodrilli e ragni\.$/);
});

test('i compagni consigliati mettono davanti chi è forte contro il tipo', () => {
  const picks = counterPicks(['Elena', 'Alex', 'Stefano', 'Joe'], 'detective', 3);
  assert.deepEqual(picks, ['Elena', 'Stefano', 'Alex']);
  assert.equal(counterPicks(['Elena', 'Alex'], 'detective', 0).length, 0);
  assert.deepEqual(counterPicks(null, 'detective'), []);
  // Niente doppioni anche se l'elenco li contiene.
  assert.deepEqual(counterPicks(['Elena', 'Elena'], 'detective'), ['Elena']);
});

test('main.js e ui.js chiedono l’affinità invece di ricalcolarla', () => {
  const main = read('./src/main.js');
  const ui = read('./src/ui.js');
  assert.ok(importsFrom(main, 'natureSummary', './affinity.js'));
  assert.ok(main.includes('affinityMultiplier(player.avatar, enemy.def?.kind)'), 'il colpo non applica l’affinità');
  assert.ok(main.includes('enemy.hit(g, \'slap\', power)'), 'il danno non passa il moltiplicatore');
  assert.ok(main.includes('natureSummary(reserve.name)'), 'la scheda del cambio avatar non dice la natura');
  assert.ok(ui.includes("from '../affinity.js'"), 'la raccolta legge l affinità dai pezzi di src/ui/');
  assert.ok(ui.includes('natureSummary(entry.name)'), 'la raccolta non mostra la natura');
});

console.log(`\n${passed} test sull’affinità amico-nemico superati`);
