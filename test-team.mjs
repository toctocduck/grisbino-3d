// La squadra scelta a mano: cinque posti, Grisbino in testa.
//
// Il test copre tre cose distinte: la regola pura (chi entra, chi esce, chi è
// unico), i ritratti 3D delle schede senza browser, e il pannello vero con un
// DOM finto, cioè il giro completo clic → squadra → via.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { glContext, install } from './test-dom.mjs';
import {
  TEAM_HERO, TEAM_SIZE, normalizeTeam, randomTeamMember, teamCharacters, teamComplete,
  teamDefault, teamPool, teamSquad, teamStatus, toggleTeamMember,
} from './src/team.js';
import { TeamPortraits } from './src/team-portraits.js';
import { CHARACTERS } from './src/levels.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };
const read = (path) => readAll(new URL(path, import.meta.url));

const PROGRESS = { friends: ['Alex', 'Joe', 'Tom', 'Ciriaco', 'Luca', 'ChatGippitì'] };

/* ---------- la regola, senza pagina ---------- */

test('la squadra ha cinque posti e Grisbino è il primo', () => {
  assert.equal(TEAM_SIZE, 5);
  assert.equal(TEAM_HERO, 'Grisbino');
  assert.deepEqual(teamDefault(), ['Grisbino']);
});

test('nel pool entrano Grisbino e i soli amici liberati', () => {
  const pool = teamPool(PROGRESS);
  assert.equal(pool[0], 'Grisbino');
  assert.ok(pool.includes('Alex') && pool.includes('ChatGippitì'));
  assert.ok(!pool.includes('Paolone'), 'un amico non liberato non si schiera');
  assert.deepEqual(teamPool({}), ['Grisbino']);
  assert.deepEqual(teamPool(null), ['Grisbino']);
});

test('le schede hanno nome, titolo e colore, con Grisbino in testa', () => {
  const cards = teamCharacters(PROGRESS);
  assert.equal(cards[0].name, 'Grisbino');
  assert.equal(cards[0].hero, true);
  assert.ok(cards[0].title.length > 0);
  assert.equal(cards.length, 1 + PROGRESS.friends.length);
  for (const card of cards.slice(1)) {
    assert.equal(card.hero, false);
    assert.ok(typeof card.color === 'number' && card.color > 0, `${card.name} senza colore`);
    assert.ok(CHARACTERS[Object.keys(CHARACTERS).find((key) => CHARACTERS[key].name === card.name)], `${card.name} non è una scheda`);
  }
});

test('la riga mette Grisbino davanti, toglie i doppioni e si ferma a cinque', () => {
  assert.deepEqual(normalizeTeam(['Alex', 'Grisbino', 'Alex']), ['Grisbino', 'Alex']);
  assert.deepEqual(normalizeTeam(['A', 'B', 'C', 'D', 'E', 'F']).length, TEAM_SIZE);
  assert.deepEqual(normalizeTeam(['Alex'], ['Grisbino', 'Joe']), [], 'un nome fuori dal pool non entra');
  assert.deepEqual(normalizeTeam(null), []);
});

test('un clic schiera e un altro toglie, senza doppioni', () => {
  const pool = teamPool(PROGRESS);
  let team = teamDefault();
  team = toggleTeamMember(team, 'Alex', pool);
  assert.deepEqual(team, ['Grisbino', 'Alex']);
  team = toggleTeamMember(team, 'Alex', pool);
  assert.deepEqual(team, ['Grisbino'], 'lo stesso clic toglie');
  team = toggleTeamMember(team, 'Paolone', pool);
  assert.deepEqual(team, ['Grisbino'], 'chi non è liberato non entra');
});

test('Grisbino esce solo se resta qualcuno in squadra', () => {
  const pool = teamPool(PROGRESS);
  assert.deepEqual(toggleTeamMember(['Grisbino'], 'Grisbino', pool), ['Grisbino'], 'da solo resta');
  const two = toggleTeamMember(toggleTeamMember(teamDefault(), 'Alex', pool), 'Grisbino', pool);
  assert.deepEqual(two, ['Alex'], 'con un altro in squadra il clic lo toglie');
  // Senza di lui la squadra non parte, e la pagina lo dice: la sua scheda è
  // lì e lo rimette, quindi non è un vicolo cieco ma uno stato da cui si esce.
  assert.equal(teamComplete(two), false, 'senza Grisbino la squadra non parte');
  assert.equal(teamStatus(two).hero, false);
  assert.deepEqual(toggleTeamMember(two, TEAM_HERO, pool), ['Grisbino', 'Alex'], 'la scheda lo rimette davanti');
});

test('senza Grisbino il quinto posto resta libero, e la sua scheda lo riporta', () => {
  const pool = teamPool(PROGRESS);
  let team = toggleTeamMember(toggleTeamMember(teamDefault(), 'Alex', pool), 'Grisbino', pool);
  for (const name of ['Joe', 'Tom', 'Ciriaco']) team = toggleTeamMember(team, name, pool);
  assert.deepEqual(team, ['Alex', 'Joe', 'Tom', 'Ciriaco'], 'senza Grisbino si arriva a quattro');
  assert.equal(toggleTeamMember(team, 'Luca', pool).length, 4, 'il quinto posto non si chiude senza di lui');
  assert.equal(randomTeamMember(team, pool, () => 0.5), null, 'e non si pesca nemmeno a caso');
  const status = teamStatus(team);
  assert.equal(status.full, true, 'a quattro la squadra è chiusa');
  assert.equal(status.complete, false, 'ma non è completa');
  assert.deepEqual(toggleTeamMember(team, TEAM_HERO, pool),
    ['Grisbino', 'Alex', 'Joe', 'Tom', 'Ciriaco'], 'la scheda di Grisbino chiude il posto che era suo');
});

test('cinque posti pieni: il sesto clic non entra', () => {
  const pool = teamPool(PROGRESS);
  let team = teamDefault();
  for (const name of ['Alex', 'Joe', 'Tom', 'Ciriaco']) team = toggleTeamMember(team, name, pool);
  assert.equal(team.length, TEAM_SIZE);
  assert.equal(teamComplete(team), true);
  team = toggleTeamMember(team, 'Luca', pool);
  assert.equal(team.length, TEAM_SIZE, 'oltre i cinque non si va');
  assert.ok(!team.includes('Luca'));
});

test('la squadra è completa solo con Grisbino dentro', () => {
  assert.equal(teamComplete([]), false);
  assert.equal(teamComplete(['Alex', 'Joe', 'Tom', 'Ciriaco', 'Luca']), false, 'cinque amici senza Grisbino non bastano');
  assert.equal(teamComplete(['Grisbino', 'Alex', 'Joe', 'Tom', 'Ciriaco']), true);
  const status = teamStatus(['Grisbino', 'Alex']);
  assert.deepEqual(status, {
    size: 2, max: TEAM_SIZE, full: false, hero: true, missing: 3, complete: false, squad: ['Alex'],
  });
  assert.deepEqual(teamStatus(['Grisbino', 'Alex', 'Joe', 'Tom', 'Ciriaco']).squad, ['Alex', 'Joe', 'Tom', 'Ciriaco']);
});

test('la fila che parte dopo Grisbino è la squadra senza di lui', () => {
  assert.deepEqual(teamSquad(['Grisbino', 'Alex', 'Joe']), ['Alex', 'Joe']);
  assert.deepEqual(teamSquad(['Alex']), ['Alex']);
  assert.deepEqual(teamSquad(undefined), []);
  // Anche qui Grisbino sta davanti se c'è, e i doppioni non passano.
  assert.deepEqual(teamSquad(['Alex', 'Grisbino', 'Alex']), ['Alex']);
});

test('la carta «?» pesca solo fra i non scelti e si ferma quando non c’è posto', () => {
  const pool = teamPool(PROGRESS);
  const first = randomTeamMember(teamDefault(), pool, () => 0);
  assert.equal(first, 'Alex', 'il primo del pool non ancora scelto');
  const last = randomTeamMember(teamDefault(), pool, () => 0.999);
  assert.equal(last, pool[pool.length - 1]);
  assert.ok(!['Grisbino'].includes(randomTeamMember(teamDefault(), pool, () => 0.5)));
  const full = ['Grisbino', 'Alex', 'Joe', 'Tom', 'Ciriaco'];
  assert.equal(randomTeamMember(full, pool, () => 0.5), null, 'squadra piena: niente pesca');
  assert.equal(randomTeamMember(teamDefault(), ['Grisbino'], () => 0.5), null, 'pool esaurito: niente pesca');
});

test('il sorteggio non esce mai dall’intervallo, anche con un generatore rotto', () => {
  const pool = teamPool(PROGRESS);
  for (const roll of [-3, -0.1, 0, 0.34, 0.99, 1, 4, Number.NaN, 'x']) {
    const name = randomTeamMember(teamDefault(), pool, () => roll);
    assert.ok(pool.includes(name), `sorteggio fuori pool con ${roll}: ${name}`);
    assert.notEqual(name, 'Grisbino');
  }
});

test('la regola non tocca mai la squadra ricevuta', () => {
  const pool = teamPool(PROGRESS);
  const team = ['Grisbino', 'Alex'];
  const copy = [...team];
  toggleTeamMember(team, 'Joe', pool);
  toggleTeamMember(team, 'Alex', pool);
  assert.deepEqual(team, copy);
});

/* ---------- i ritratti: un contesto solo, disegnati una volta ---------- */

/** Documento finto: ogni canvas ricorda i disegni che riceve. */
function fakeDocument() {
  const canvases = [];
  const doc = {
    canvases,
    createElement(tag) {
      const node = {
        tag, width: 0, height: 0, drawn: [], into: null,
        addEventListener() {}, removeEventListener() {},
        getContext(kind) {
          // three chiede il contesto WebGL per il ritiro dei ritratti: la prova
          // gli dà lo stesso finto contesto degli altri test, che basta a
          // costruire il renderer senza GPU.
          if (String(kind).startsWith('webgl')) return glContext(node);
          return {
            kind,
            drawImage(source) { node.drawn.push(source); },
            clearRect() {}, fillRect() {}, beginPath() {}, fill() {},
          };
        },
      };
      canvases.push(node);
      return node;
    },
  };
  return doc;
}

test('il ritratto è un canvas 132×168 con dentro un disegno vero', () => {
  const doc = fakeDocument();
  const portraits = new TeamPortraits({ document: doc });
  const canvas = portraits.portrait({ name: 'Alex', color: 0x2a2f3a });
  assert.ok(canvas, 'senza ritratto la scheda resta vuota');
  assert.equal(canvas.width, 132);
  assert.equal(canvas.height, 168);
  assert.equal(canvas.drawn.length, 1, 'un disegno per ritratto');
  // La sorgente del disegno è il canvas del contesto WebGL, non la scheda.
  assert.notEqual(canvas.drawn[0], canvas);
  assert.equal(portraits.ok, true);
});

test('un personaggio si disegna una volta sola: i clic successivi rimettono lo stesso canvas', () => {
  const doc = fakeDocument();
  const portraits = new TeamPortraits({ document: doc });
  const first = portraits.portrait({ name: 'Joe', color: 0xffd83a });
  const again = portraits.portrait({ name: 'Joe', color: 0xffd83a });
  assert.equal(first, again, 'la cache non è stata usata');
  assert.equal(doc.canvases.length, 2, 'un canvas di contesto e un canvas per scheda');
  const other = portraits.portrait({ name: 'Tom', color: 0xc8ccd6 });
  assert.notEqual(other, first);
  assert.equal(other.drawn.length, 1);
});

test('il ritratto di un boss usa il modello del boss e l inquadratura larga', () => {
  const doc = fakeDocument();
  const portraits = new TeamPortraits({ document: doc });
  const friend = portraits.portrait({ name: 'SindaKa', color: 0xc24a9a });
  assert.ok(friend, 'manca il ritratto dell omonimo amico');
  const boss = portraits.portrait({
    name: 'SindaKa', color: 0xc24a9a, boss: { kind: 'sindaca', name: 'SindaKa', color: 0xc24a9a },
  });
  assert.ok(boss, 'il boss resta senza ritratto');
  assert.notEqual(boss, friend, 'boss e amico finiscono nello stesso disegno');
  assert.equal(portraits.cache.size, 2, 'la cache confonde il boss con l amico');
  assert.equal(portraits.kind, 'boss', 'il boss è inquadrato come un amico');
  assert.equal(portraits.camera.position.z, 6.9, 'la camera resta addosso al boss');
  assert.ok(portraits.camera.position.y > 1.5, 'il bersaglio del boss non si alza');
  assert.ok(portraits.portrait({ name: 'SindaKa', color: 0xc24a9a, boss: { kind: 'sindaca' } }) === boss, 'il boss si ridisegna');
  // Tornando a un amico la camera rientra: l inquadratura non resta larga.
  portraits.portrait({ name: 'Alex', color: 0x2a2f3a });
  assert.equal(portraits.kind, 'friend');
  assert.equal(portraits.camera.position.z, 3.4);
});

test('il ritratto del boss passa dal modello del campo, non da un avatar', () => {
  const source = read('./src/team-portraits.js');
  assert.ok(source.includes('buildBossModel'), 'team-portraits.js non costruisce il modello del boss');
  assert.match(source, /PORTRAIT_FRAMES\s*=\s*Object\.freeze\(\{[\s\S]*boss:/, 'manca l inquadratura del boss');
  assert.ok(source.includes('boss:${name}'), 'la cache non separa boss e amici');
});

test('senza documento (o senza WebGL) il ritratto è null e la scheda usa la sagoma', () => {
  const portraits = new TeamPortraits({ document: { createElement() { throw new Error('niente canvas'); } } });
  assert.equal(portraits.portrait({ name: 'Alex', color: 0x2a2f3a }), null);
  assert.equal(portraits.ok, false);
  assert.equal(portraits.portrait('Alex'), null);
});

/* ---------- il pannello, con un DOM finto ---------- */

install();
const { UI } = await import('./src/ui.js');

/** Il nodo finto di una scheda, cercato nella griglia appena ridisegnata. */
const card = (grid, name) => grid.children.find((node) => node.dataset?.teamName === name) || null;
const dice = (grid) => grid.children.find((node) => node.dataset?.teamRandom === 'true') || null;
const fire = (node, type = 'click') => { for (const handler of node?.listeners?.get(type) || []) handler({}); };

test('il pannello si apre con Grisbino in testa e il via spento', () => {
  const ui = new UI();
  let started = null;
  ui.openTeam(PROGRESS, { mode: 'waves', record: 7, onStart: (team) => { started = team; } });
  assert.equal(ui.teamInfo.mode, 'waves');
  assert.deepEqual(ui.teamNames, ['Grisbino']);
  assert.equal(ui.teamFocus, 'Grisbino');
  const slots = document.getElementById('team-slots');
  assert.equal(slots.children.length, TEAM_SIZE, 'cinque posti, sempre');
  assert.equal(slots.children[0].dataset.member, 'Grisbino');
  assert.equal(slots.children[1].dataset.member, undefined, 'il secondo posto è vuoto');
  const start = document.getElementById('btn-team-start');
  assert.equal(start.disabled, true, 'con un solo membro non si parte');
  assert.match(document.getElementById('team-record').textContent, /ondata 7/);
  assert.match(document.getElementById('team-mode').textContent, /C4220/, 'la modalità dice il suo nome');
  assert.equal(started, null);
});

test('la griglia ha la carta «?», Grisbino e gli amici liberati, non gli altri', () => {
  const ui = new UI();
  ui.openTeam(PROGRESS, { mode: 'waves' });
  const grid = document.getElementById('team-grid');
  assert.ok(dice(grid), 'manca la carta «?»');
  assert.ok(card(grid, 'Grisbino'), 'manca Grisbino');
  for (const name of PROGRESS.friends) assert.ok(card(grid, name), `manca ${name}`);
  assert.equal(card(grid, 'Paolone'), null, 'un amico non liberato non ha la scheda');
  // Ogni scheda ha il suo riquadro col modello (o la sagoma) e il nome.
  const grisbino = card(grid, 'Grisbino');
  assert.ok(grisbino.children.some((node) => node.className === 'team-card-frame'));
  assert.ok(grisbino.children.some((node) => node.textContent === 'Grisbino'));
});

test('cliccare le schede riempie la squadra e accende il via', () => {
  const ui = new UI();
  let started = null;
  ui.openTeam(PROGRESS, { mode: 'waves', onStart: (team) => { started = team; } });
  for (const name of ['Alex', 'Joe', 'Tom', 'Ciriaco']) {
    fire(card(document.getElementById('team-grid'), name));
  }
  assert.deepEqual(ui.teamNames, ['Grisbino', 'Alex', 'Joe', 'Tom', 'Ciriaco']);
  const start = document.getElementById('btn-team-start');
  assert.equal(start.disabled, false, 'cinque membri: si parte');
  start.onclick();
  assert.deepEqual(started, ['Grisbino', 'Alex', 'Joe', 'Tom', 'Ciriaco'], 'il via consegna la squadra');
  assert.equal(document.getElementById('team').classList.contains('hidden'), true, 'il pannello si chiude');
});

test('arrivati a cinque, il sesto clic non entra e la sua scheda è spenta', () => {
  const ui = new UI();
  ui.openTeam(PROGRESS, { mode: 'waves' });
  for (const name of ['Alex', 'Joe', 'Tom', 'Ciriaco']) fire(card(document.getElementById('team-grid'), name));
  const luca = card(document.getElementById('team-grid'), 'Luca');
  assert.equal(luca.disabled, true, 'la scheda libera resta spenta a squadra piena');
  fire(luca);
  assert.equal(ui.teamNames.length, TEAM_SIZE);
  assert.ok(!ui.teamNames.includes('Luca'));
});

test('il posto di Grisbino ha la × quando resta qualcuno, e non da solo', () => {
  const ui = new UI();
  ui.openTeam(PROGRESS, { mode: 'waves' });
  const heroRow = () => document.getElementById('team-slots').children[0];
  const dropIn = (row) => row.children.find((node) => node.className === 'team-slot-drop') || null;
  assert.equal(dropIn(heroRow()), null, 'da solo il posto di Grisbino sparisce senza nessuno da schierare');
  fire(card(document.getElementById('team-grid'), 'Alex'));
  const drop = dropIn(heroRow());
  assert.ok(drop, 'con un compagno la × deve comparire');
  assert.match(drop.attributes['aria-label'], /Grisbino/);
  fire(drop);
  assert.deepEqual(ui.teamNames, ['Alex'], 'la × toglie Grisbino');
  // Il via resta spento, ma la scheda di Grisbino lo rimette in testa.
  assert.equal(document.getElementById('btn-team-start').disabled, true);
  fire(card(document.getElementById('team-grid'), 'Grisbino'));
  assert.deepEqual(ui.teamNames, ['Grisbino', 'Alex'], 'la scheda lo rimette davanti');
  assert.ok(dropIn(document.getElementById('team-slots').children[1]), 'manca la × del secondo posto');
});

test('senza Grisbino la sua scheda resta l’unica accesa, e riporta la squadra a cinque', () => {
  const ui = new UI();
  ui.openTeam(PROGRESS, { mode: 'waves' });
  const grid = () => document.getElementById('team-grid');
  for (const name of ['Alex', 'Joe', 'Tom', 'Ciriaco']) fire(card(grid(), name));
  fire(card(grid(), 'Grisbino'));
  assert.deepEqual(ui.teamNames, ['Alex', 'Joe', 'Tom', 'Ciriaco'], 'Grisbino è uscito');
  assert.equal(card(grid(), 'Luca').disabled, true, 'il quinto posto non si riempie');
  const hero = card(grid(), 'Grisbino');
  assert.equal(hero.disabled, false, 'la scheda di Grisbino deve restare cliccabile');
  assert.equal(document.getElementById('btn-team-start').disabled, true, 'senza di lui non si parte');
  fire(hero);
  assert.deepEqual(ui.teamNames, ['Grisbino', 'Alex', 'Joe', 'Tom', 'Ciriaco']);
  assert.equal(document.getElementById('btn-team-start').disabled, false, 'rimesso lui, si parte');
});

test('il via dice cosa fa anche da spento, e il perché sta nel titolo', () => {
  const ui = new UI();
  ui.openTeam(PROGRESS, { mode: 'level' });
  const start = document.getElementById('btn-team-start');
  assert.equal(start.disabled, true);
  assert.equal(start.textContent, 'Gioca la tappa', 'da spento il pulsante non dice più cosa fa');
  assert.match(start.title, /Mancano 4 posti/);
  assert.match(start.attributes['aria-label'], /Gioca la tappa, spento/);
  for (const name of ['Alex', 'Joe', 'Tom', 'Ciriaco']) fire(card(document.getElementById('team-grid'), name));
  assert.equal(start.disabled, false);
  assert.equal(start.textContent, 'Gioca la tappa');
  assert.equal(start.title, '');
  assert.equal(start.attributes['aria-label'], 'Gioca la tappa');
  // Anche in ondate il pulsante è un'azione, non un contatore.
  const waves = new UI();
  waves.openTeam(PROGRESS, { mode: 'waves' });
  assert.equal(document.getElementById('btn-team-start').textContent, 'Entra nell’arena');
});

test('il pulsante dei posti toglie lo stesso membro della scheda', () => {
  const ui = new UI();
  ui.openTeam(PROGRESS, { mode: 'waves' });
  fire(card(document.getElementById('team-grid'), 'Joe'));
  const slots = document.getElementById('team-slots');
  const drop = slots.children[1].children.find((node) => node.className === 'team-slot-drop');
  assert.ok(drop, 'manca il pulsante per togliere dal posto');
  fire(drop);
  assert.deepEqual(ui.teamNames, ['Grisbino']);
});

test('la carta «?» pesca, schiera e non ripete un membro già scelto', () => {
  const ui = new UI();
  ui.openTeam(PROGRESS, { mode: 'waves' });
  const grid = document.getElementById('team-grid');
  let picked = null;
  for (let i = 0; i < 4; i++) {
    const before = [...ui.teamNames];
    fire(dice(document.getElementById('team-grid')));
    picked = ui.teamNames.filter((name) => !before.includes(name));
    assert.equal(picked.length, 1, 'un membro per pesca');
  }
  assert.equal(ui.teamNames.length, TEAM_SIZE);
  assert.equal(new Set(ui.teamNames).size, TEAM_SIZE, 'nessun doppione');
  assert.equal(dice(document.getElementById('team-grid')).disabled, true, 'squadra piena: la carta si spegne');
});

test('«Svuota» lascia solo Grisbino e il via si rispegne', () => {
  const ui = new UI();
  ui.openTeam(PROGRESS, { mode: 'waves' });
  for (const name of ['Alex', 'Joe']) fire(card(document.getElementById('team-grid'), name));
  const clear = document.getElementById('btn-team-clear');
  assert.equal(clear.disabled, false);
  clear.onclick();
  assert.deepEqual(ui.teamNames, ['Grisbino']);
  assert.equal(clear.disabled, true, 'con il solo Grisbino non c’è niente da svuotare');
  assert.equal(document.getElementById('btn-team-start').disabled, true);
});

test('il passaggio su una scheda cambia l’anteprima ma non la squadra', () => {
  const ui = new UI();
  ui.openTeam(PROGRESS, { mode: 'waves' });
  const joe = card(document.getElementById('team-grid'), 'Joe');
  fire(joe, 'mouseenter');
  assert.equal(ui.teamFocus, 'Joe');
  assert.deepEqual(ui.teamNames, ['Grisbino']);
  assert.equal(document.getElementById('team-pick-name').textContent, 'Joe');
  assert.ok(document.getElementById('team-pick-title').textContent.length > 0);
});

test('il pannello aperto per una tappa dice quale tappa è', () => {
  const ui = new UI();
  let started = null;
  ui.openTeam(PROGRESS, { mode: 'level', note: 'Il basso di Grisbino · Il palco e le prime prove', onStart: (team) => { started = team; } });
  assert.equal(ui.teamInfo.mode, 'level');
  assert.match(document.getElementById('team-mode').textContent, /tappa/i);
  assert.match(document.getElementById('team-record').textContent, /Il basso di Grisbino/);
  assert.match(document.getElementById('team-note').textContent, /riserva/);
  for (const name of ['Alex', 'Joe', 'Tom', 'Ciriaco']) fire(card(document.getElementById('team-grid'), name));
  document.getElementById('btn-team-start').onclick();
  assert.equal(started.length, TEAM_SIZE, 'la tappa riceve la squadra intera, Grisbino compreso');
});

/* ---------- i fili nel gioco ---------- */

test('il pannello si apre solo a partita finita, e solo dalla mappa', () => {
  const panels = read('./src/main/panels.js');
  assert.ok(panels.includes('function playLevel(index)'), 'manca la porta della rigiocata');
  assert.ok(panels.includes('if (!api.wavesOpen()) { api.launchLevel(index); return false; }'), 'la scelta squadra deve valere solo a storia finita');
  assert.ok(panels.includes("openPanel('team', null, { levelIndex: index })"));
  assert.ok(panels.includes("onStart: (team) => api.startWaves(teamSquad(team))"), 'le ondate ricevono la squadra senza Grisbino');
  assert.ok(panels.includes("onStart: (team) => { g.state = 'menu'; api.launchLevel(index, { team }); }"), 'la tappa riceve la squadra intera');
  const main = read('./src/main.js');
  assert.ok(main.includes('ui.renderMenu(progress, api.playLevel, api.launchMinigame, api.openBossRushPanel);'), 'la mappa deve passare dalla scelta della squadra');
  assert.ok(!main.includes('ui.renderMenu(progress, api.launchLevel,'), 'la mappa chiama ancora il livello diretto');
  assert.ok(main.includes("api.launchLevel(resumeLevelIndex(progress))"), 'il pulsante «Gioca» della home resta diretto');
});

test('la squadra scelta arriva in campo come riserva, in qualunque zona', () => {
  const level = read('./src/main/level.js');
  const gameover = read('./src/main/gameover.js');
  assert.ok(level.includes('g.teamPick = [...new Set(teamSquad(options.team))].slice(0, WAVES_SQUAD_MAX);'));
  assert.ok(gameover.includes('const picked = Array.isArray(g.teamPick) ? g.teamPick : [];'));
  assert.ok(gameover.includes('[...new Set([...picked, ...zonePool(g.zoneFreed, roster)])]'), 'la squadra scelta non è filtrata dal roster della tappa');
  const main = read('./src/main.js');
  assert.ok(main.includes('teamPick: []'), 'lo stato della squadra deve esistere dall’avvio');
});

test('la squadra scelta sopravvive alla tappa dopo e non si mescola ai liberati', () => {
  const level = read('./src/main/level.js');
  const main = read('./src/main.js');
  // Il conflitto da cui nasce la regola: la scelta veniva riscritta a ogni
  // tappa, quindi alla successiva spariva e restavano solo gli amici della
  // gabbia di quel livello.
  assert.ok(level.includes('if (Array.isArray(options.team)) {'), 'la scelta esplicita non è distinta dall’eredità');
  assert.ok(level.includes('} else if (options.keepTeam !== true) {'), 'senza eredità la squadra resterebbe appesa alla sessione');
  assert.ok(level.includes('g.teamPick = [];'), 'una rigiocata vecchia non si spegne mai');
  assert.ok(!level.includes('g.zoneFreed = [...new Set([...g.teamPick, ...g.zoneFreed])]'),
    'la squadra scelta non deve entrare nei liberati della zona, o toglierla dal pannello non la toglierebbe dalle riserve');
  // Chi eredita: il «via» della fine tappa, la riprova dopo una sconfitta, la
  // zona che riparte dopo un game over. Chi non eredita: la home.
  assert.ok(main.includes('launchLevel(next, { keepTeam: true })'), 'la tappa dopo non eredita la squadra');
  assert.ok(main.includes('launchLevel(g.levelIndex, { keepTeam: true })'), 'la riprova butta la squadra scelta');
  assert.ok(main.includes('{ force: true, keepTeam: true }'), 'il game over butta la squadra scelta');
  assert.ok(main.includes('launchLevel(resumeLevelIndex(progress))'), 'il pulsante «Gioca» della home deve restare senza eredità');
  assert.ok(main.includes("g.zoneAvatar = null; g.zoneLives = null; g.teamPick = [];"), 'azzerare i progressi deve azzerare la squadra scelta');
});

test('riaprendo il pannello si riparte dalla squadra di prima', () => {
  const ui = new UI();
  let started = null;
  ui.openTeam(PROGRESS, { mode: 'level', team: ['Grisbino', 'Alex', 'Joe'], onStart: (team) => { started = team; } });
  assert.deepEqual(ui.teamNames, ['Grisbino', 'Alex', 'Joe'], 'la scelta precedente non viene dimenticata');
  assert.equal(ui.teamFocus, 'Grisbino');
  const start = document.getElementById('btn-team-start');
  assert.equal(start.disabled, true, 'tre membri non bastano: mancano due posti');
  fire(card(document.getElementById('team-grid'), 'Tom'));
  fire(card(document.getElementById('team-grid'), 'Ciriaco'));
  start.onclick();
  assert.deepEqual(started, ['Grisbino', 'Alex', 'Joe', 'Tom', 'Ciriaco']);
});

test('una selezione di prima senza Grisbino riapre così com’era', () => {
  const ui = new UI();
  // Una scelta con Grisbino fuori non è partita, ma il pannello non deve
  // rimetterlo dentro da solo: quello che si è scelto resta scelto.
  ui.openTeam(PROGRESS, { mode: 'level', team: ['Alex', 'Joe'] });
  assert.deepEqual(ui.teamNames, ['Alex', 'Joe']);
  assert.equal(document.getElementById('btn-team-start').disabled, true);
});

test('pagina, stile e schermate si parlano: pannello, posti, schede e chiusura', () => {
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  const ui = read('./src/ui.js');
  const core = readFileSync(new URL('./src/ui/core.js', import.meta.url), 'utf8');
  for (const id of ['team', 'team-title', 'team-record', 'team-note', 'team-mode', 'team-slots', 'team-count', 'team-grid', 'btn-team-start', 'btn-team-clear', 'btn-team-close']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id} in pagina`);
  }
  assert.ok(!html.includes('id="codex-model" width="240" height="260" aria-label="Modello 3D del personaggio'), 'il canvas condiviso non deve essere duplicato');
  assert.equal((html.match(/id="codex-model"/g) || []).length, 1, 'un solo canvas per il modello dei pannelli');
  assert.ok(core.includes("this.teamPanel = $('team')"));
  assert.ok(!core.includes('this.waves ='), 'il vecchio pannello delle ondate è rimasto nello stato della UI');
  assert.ok(ui.includes("this.ensureViewer('team-model-wrap')"), 'il modello grande usa il canvas condiviso');
  assert.ok(ui.includes('openTeam(progress, info = {})'));
  assert.ok(ui.includes('randomTeam(rng = Math.random)'));
  assert.ok(ui.includes('startTeam()'));
});

test('con pochi amici liberati il via si accende lo stesso: comanda il pool', () => {
  // Salvataggio magro: Grisbino e due amici. Con la regola dei cinque fissi il
  // pulsante restava spento per sempre e la rigiocata non partiva mai.
  const small = ['Grisbino', 'Alex', 'Joe'];
  assert.equal(teamComplete(['Grisbino', 'Alex', 'Joe'], small), true);
  assert.equal(teamComplete(['Grisbino', 'Alex'], small), false, 'manca un posto');
  assert.equal(teamComplete(['Alex', 'Joe'], small), false, 'senza Grisbino non parte');
  const status = teamStatus(['Grisbino', 'Alex', 'Joe'], small);
  assert.equal(status.complete, true);
  assert.equal(status.full, true);
  assert.equal(status.missing, 0);
  // Il pool pieno continua a chiedere cinque posti, come prima.
  const wide = ['Grisbino', 'Alex', 'Joe', 'Tom', 'Ciriaco', 'Luca'];
  assert.equal(teamComplete(['Grisbino', 'Alex', 'Joe'], wide), false);
  assert.equal(teamStatus(['Grisbino', 'Alex', 'Joe'], wide).missing, 2);
});

test('il pannello riapre con Grisbino in testa alla squadra che torna dal gioco', () => {
  const ui = new UI();
  // Il gioco tiene solo i compagni (`g.teamPick`); il pannello riceve la
  // squadra intera, quindi Grisbino resta il primo posto e non va ricliccato.
  ui.openTeam(PROGRESS, { mode: 'level', team: ['Grisbino', 'Alex', 'Joe'] });
  assert.deepEqual(ui.teamNames, ['Grisbino', 'Alex', 'Joe']);
  // Con sei amici liberati i posti sono ancora cinque: il via dice cosa manca.
  assert.equal(document.getElementById('btn-team-start').disabled, true);
});

test('salvataggio magro: tre nomi bastano e il via è acceso', () => {
  const ui = new UI();
  ui.openTeam({ friends: ['Alex', 'Joe'] }, { mode: 'level', team: ['Grisbino', 'Alex', 'Joe'] });
  assert.deepEqual(ui.teamNames, ['Grisbino', 'Alex', 'Joe']);
  assert.equal(document.getElementById('btn-team-start').disabled, false, 'il pool è di tre: la squadra è completa');
});

console.log(`\n${passed} test sulla scelta della squadra superati`);
