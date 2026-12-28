// Il pulsante che azzera i progressi: un clic chiede, il secondo cancella.
//
// Tre livelli di prova, dal più puro al più vicino al gioco:
//   - `resetProgressInPlace()` sul progresso vero, senza DOM;
//   - la pagina, lo stile e il metodo della UI che apre l'avviso;
//   - i clic veri sui tre pulsanti, con il DOM finto di test-dom.mjs e la
//     schermata Salvataggi costruita come la costruisce il bootstrap.
import assert from 'node:assert/strict';
import { readAll } from './test-source.mjs';
import { install } from './test-dom.mjs';
import { newGameProgress, resetProgressInPlace } from './src/progression.js';
import { createSaveScreen } from './src/main/save.js';
import { panelsScreen } from './src/ui/panels.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };
const read = (path) => readAll(new URL(path, import.meta.url));

/** Un progresso come lo lascia una partita lunga: tutto pieno. */
const richProgress = () => ({
  version: 3,
  boots: 4,
  kit: { bass: true, slices: true },
  maxHearts: 7,
  friends: ['Elena', 'Brisé', 'Stefano'],
  collectibles: { pletro: true, flauto: true },
  best: { 'zona-1-1': { gems: 40, friends: 2, done: true }, 'zona-1-2': { gems: 12, friends: 1, done: true } },
  minigames: { saloon: { plays: 4, wins: 2, best: 9, won: true, lastScore: 5 } },
  bonus: { d1: true },
  powers: { scudo: { unlocked: true, charges: 4 } },
  waves: { best: 12 },
  bossrush: { best: 900, cleared: 2, runs: 5 },
  daily: { code: '20261225', best: 91, runs: 3 },
});

test('l’azzeramento riporta il progresso a una partita nuova, sullo stesso oggetto', () => {
  const progress = richProgress();
  const before = progress;
  const after = resetProgressInPlace(progress);
  // Lo stesso riferimento: chi tiene `progress` in mano non resta con i dati vecchi.
  assert.equal(after, before);
  assert.deepEqual(after, newGameProgress());
  assert.deepEqual(after.friends, []);
  assert.deepEqual(after.collectibles, {});
  assert.deepEqual(after.best, {});
  assert.deepEqual(after.minigames, {});
  assert.equal(after.waves.best, 0);
  assert.equal(after.bossrush.best, 0);
  assert.equal(after.daily.best, 0);
  assert.equal(after.boots, 0, 'si riparte scalzi, come alla prima lezione');
  assert.equal(after.kit.bass, false);
  assert.equal(after.kit.slices, false);
});

test('l’azzeramento toglie anche i campi che nessuno conosce più', () => {
  const progress = richProgress();
  progress.spazzatura = { vecchia: true };
  progress.best = { ...progress.best, 'tappa-che-non-esiste': { done: true } };
  resetProgressInPlace(progress);
  assert.equal('spazzatura' in progress, false, 'un campo estraneo non deve sopravvivere al reset');
  assert.equal('tappa-che-non-esiste' in progress.best, false);
  // Un valore che non è un oggetto non fa esplodere niente: torna un progresso nuovo.
  for (const odd of [null, undefined, 42, 'x', []]) {
    const out = resetProgressInPlace(odd);
    assert.deepEqual(out, newGameProgress());
  }
});

test('la home porta al pannello che contiene il pulsante, e l’avviso parte chiuso', () => {
  const html = read('./index.html');
  assert.ok(html.includes('id="btn-saves"'), 'il pannello dei salvataggi si apre dalla home');
  assert.ok(html.includes('id="btn-progress-reset"'), 'manca il pulsante che azzera');
  assert.ok(html.includes('id="progress-reset-confirm" class="saves-confirm hidden"'),
    'la conferma deve esistere ed essere chiusa all’apertura');
  assert.ok(html.includes('id="btn-progress-reset-yes"'), 'manca la conferma');
  assert.ok(html.includes('id="btn-progress-reset-no"'), 'manca l’annullamento');
  assert.ok(html.includes('Sì, cancella tutto'));
  assert.ok(html.includes('Non si torna indietro'), 'l’avviso deve dire che è irreversibile');
  assert.ok(/id="progress-reset-warning"[^>]*>[^<]*progresso/.test(html), 'l’avviso deve parlare di progresso');
  // I file scaricati non c’entrano con l’azzeramento: il testo lo dice.
  assert.ok(/saves-reset-text[^>]*>[^<]*<code>\.grisb<\/code>/.test(html),
    'il testo deve dire che i file scaricati restano');
});

test('lo stile del blocco pericoloso esiste e usa il rosso del gioco', () => {
  const css = read('./src/style.css');
  for (const rule of ['.saves-reset {', '.saves-reset-title {', '.saves-reset-text {', '.saves-danger {', '.saves-confirm {']) {
    assert.ok(css.includes(rule), `manca la regola ${rule}`);
  }
  assert.ok(/\.saves-danger \{[^}]*var\(--r\)/.test(css), 'il pulsante che cancella deve leggersi come pericoloso');
  assert.ok(/\.saves-confirm \{[^}]*var\(--r\)/.test(css), 'anche la cornice della conferma');
});

test('la UI apre e richiude la conferma senza toccare i dati', () => {
  const { document } = install();
  const box = document.getElementById('progress-reset-confirm');
  box.classList.add('hidden');
  assert.equal(panelsScreen.setResetConfirm(true), true);
  assert.equal(box.classList.contains('hidden'), false, 'la conferma deve comparire');
  assert.equal(box.getAttribute('aria-hidden'), 'false');
  assert.equal(panelsScreen.setResetConfirm(false), false);
  assert.equal(box.classList.contains('hidden'), true, 'e sparire quando si annulla');
  assert.equal(box.getAttribute('aria-hidden'), 'true');
  // Senza argomento si chiude: nessun clic accidentale può lasciarla aperta.
  assert.equal(panelsScreen.setResetConfirm(), false);
  assert.equal(box.classList.contains('hidden'), true);
});

test('riavere il pannello aperto riporta la conferma al primo passo', () => {
  const { document } = install();
  const box = document.getElementById('progress-reset-confirm');
  box.classList.remove('hidden');
  // Il pannello vero è una classe che mescola panelsScreen con il resto della
  // UI: qui basta un oggetto che ne eredita i metodi e sa mostrare i nodi.
  const ui = Object.create(panelsScreen);
  ui.saves = document.getElementById('saves');
  ui.show = (node, on) => node.classList.toggle('hidden', on !== true);
  ui.openSaves(richProgress(), { text: 'ciao' });
  assert.equal(box.classList.contains('hidden'), true, 'aprire i salvataggi non deve mostrare l’avviso');
});

test('i tre clic: il primo chiede, «Annulla» non tocca niente, «Sì» azzera', () => {
  const { document } = install();
  const ask = document.getElementById('btn-progress-reset');
  const yes = document.getElementById('btn-progress-reset-yes');
  const no = document.getElementById('btn-progress-reset-no');
  const box = document.getElementById('progress-reset-confirm');
  box.classList.add('hidden');

  const progress = richProgress();
  const calls = { persist: 0, renders: 0, status: [], confirm: [] };
  const ui = {
    setSaveStatus(text, tone) { calls.status.push({ text, tone }); },
    setResetConfirm(on) {
      calls.confirm.push(on);
      box.classList.toggle('hidden', on !== true);
      box.setAttribute('aria-hidden', on === true ? 'false' : 'true');
    },
    renderMenu() { calls.renders += 1; },
  };
  const g = {
    state: 'saves', zoneKey: 'zona-1', zoneFreed: ['Elena'], fallenAvatars: ['Luca'],
    usedAvatars: ['Luca'], zoneAvatar: 'Elena', zoneLives: { name: 'Elena', lives: 2 },
    levelIndex: 7, slices: 30, kills: 4, time: 12,
  };
  const api = {
    g, progress, ui,
    persist() { calls.persist += 1; },
    launchLevel() {}, launchMinigame() {}, openBossRushPanel() {},
  };
  const screen = createSaveScreen(api);
  assert.equal(screen.resetAskButton, ask);
  const fire = (node) => (node.listeners.get('click') || []).forEach((handler) => handler({}));

  fire(ask);
  assert.equal(calls.persist, 0, 'il primo clic non deve scrivere niente');
  assert.equal(progress.best['zona-1-1'].done, true, 'il primo clic non deve cancellare niente');
  assert.equal(box.classList.contains('hidden'), false, 'il primo clic apre l’avviso');
  assert.equal(calls.renders, 0);

  fire(no);
  assert.equal(calls.persist, 0);
  assert.equal(progress.friends.length, 3, 'annullando i progressi restano');
  assert.equal(box.classList.contains('hidden'), true, 'annullando l’avviso si chiude');
  assert.match(calls.status.at(-1).text, /Nessun progresso cancellato/);

  fire(yes);
  assert.equal(calls.persist, 1, 'la conferma salva lo stato nuovo');
  assert.equal(calls.renders, 1, 'la conferma ridisegna il menu');
  assert.deepEqual(progress, newGameProgress());
  assert.match(calls.status.at(-1).text, /azzerati/);
  assert.equal(calls.status.at(-1).tone, 'ok');
  assert.equal(box.classList.contains('hidden'), true, 'dopo la conferma l’avviso si chiude');
  // La sessione non si porta dietro la partita cancellata.
  assert.equal(g.zoneAvatar, null);
  assert.deepEqual(g.zoneFreed, []);
  assert.deepEqual(g.fallenAvatars, []);
  assert.equal(g.levelIndex, 0);
});

test('chi azzera da qui non lascia il gioco dentro un livello vecchio', () => {
  const html = read('./index.html');
  const panels = read('./src/ui/panels.js');
  const save = read('./src/main/save.js');
  // Il pannello dei salvataggi è l'unico posto dove si azzera: la home ci
  // arriva da «Salvataggi», non da una voce che cancella al primo clic.
  assert.ok(panels.includes('setResetConfirm(false);'), 'aprire il pannello deve chiudere la conferma');
  assert.ok(save.includes("document.getElementById('btn-progress-reset')"));
  assert.ok(save.includes('resetProgressInPlace(progress)'), 'il reset passa dalla funzione pura');
  assert.ok(save.includes('persist();'), 'e va scritto subito nel salvataggio rapido');
  assert.ok(!/btn-progress-reset'\)[\s\S]{0,120}resetProgressInPlace/.test(save),
    'il pulsante che chiede non deve chiamare il reset nel suo stesso blocco');
  assert.ok(html.includes('Ricomincia da zero'));
});

console.log(`\n${passed} test sull’azzeramento dei progressi superati`);
