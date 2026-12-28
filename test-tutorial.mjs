import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readAll } from './test-source.mjs';
import { createTutorialScreen } from './src/main/tutorial.js';
import {
  TUTORIAL_KEYS, TUTORIAL_STEPS, TUTORIAL_TAGS, createTutorial, tutorialProgress,
  tutorialStep, tutorialStepCount, tutorialSteps, tutorialTick, tutorialTraining,
} from './src/tutorial.js';
import { GIFT_LESSON, INTRO_LEVELS } from './src/levels.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));

/** Tutti gli obiettivi, con la lezione di appartenenza. */
const allSteps = Object.entries(TUTORIAL_STEPS)
  .flatMap(([level, steps]) => steps.map((step) => ({ level, step })));

/** Segnali di una lezione, in ordine. */
const tagsOf = (level) => tutorialSteps(level).flatMap((step) => step.on);

test('le prove sono dati: cinque lezioni, quattro con obiettivi', () => {
  assert.deepEqual(Object.keys(TUTORIAL_STEPS), ['intro-1', 'intro-2', 'intro-3', 'intro-5']);
  assert.deepEqual(INTRO_LEVELS.map((level) => tutorialStepCount(level.id)), [2, 2, 1, 0, 6]);
  // La lezione 4 consegna il basso e non insegna niente: nessun avviso.
  assert.deepEqual(tutorialSteps('intro-4'), []);
  assert.deepEqual(tutorialSteps('band-1'), []);
  assert.deepEqual(tutorialSteps(undefined), []);
  assert.equal(createTutorial('intro-4').finished, true);
  assert.equal(createTutorial('band-1').finished, true);
});

test('un obiettivo per volta: gli id non si ripetono e i titoli sono corti', () => {
  const ids = allSteps.map(({ step }) => step.id);
  assert.equal(new Set(ids).size, ids.length, 'due obiettivi con lo stesso id');
  for (const { level, step } of allSteps) {
    assert.ok(step.id && step.title && step.text && step.short, `${level}: obiettivo incompleto`);
    assert.ok(step.title.length <= 32, `${step.id}: titolo troppo lungo per l'avviso`);
    assert.ok(step.short.length <= 32, `${step.id}: riga HUD troppo lunga`);
    assert.ok(step.text.length >= 80, `${step.id}: testo troppo corto per spiegare`);
    assert.ok(step.text.length <= 340, `${step.id}: testo troppo lungo, non si legge in gioco`);
    assert.ok(Array.isArray(step.on) && step.on.length > 0, `${step.id}: nessun segnale`);
    assert.ok(Number.isInteger(step.need) && step.need >= 1 && step.need <= 5, `${step.id}: soglia fuori scala`);
  }
});

test('ogni segnale è dichiarato e ogni segnale dichiarato serve', () => {
  const used = new Set(allSteps.flatMap(({ step }) => step.on));
  for (const tag of used) assert.ok(TUTORIAL_TAGS.includes(tag), `${tag} non è in TUTORIAL_TAGS`);
  for (const tag of TUTORIAL_TAGS) assert.ok(used.has(tag), `${tag} dichiarato ma nessuno lo aspetta`);
  assert.equal(new Set(TUTORIAL_TAGS).size, TUTORIAL_TAGS.length, 'segnale duplicato');
  // I segnali sono effetti, non tasti premuti: nessuno si chiama «power:».
  for (const tag of TUTORIAL_TAGS) assert.ok(!tag.startsWith('power:'), `${tag}: un tasto non è una prova`);
  const combat = read('./src/main/combat.js');
  assert.ok(!combat.includes('power:${id}'), 'attivare un potere non manda segnali alla lezione');
});

test('i testi dicono il tasto vero e cosa succede', () => {
  const text = allSteps.map(({ step }) => step.text).join(' ');
  for (const key of ['SPAZIO', 'SHIFT', 'WASD']) assert.ok(text.includes(key), `manca ${key} nelle prove`);
  // Ogni obiettivo nomina il suo tasto, non solo il titolo.
  const byId = Object.fromEntries(allSteps.map(({ step }) => [step.id, step]));
  assert.ok(byId['salto'].text.includes(TUTORIAL_KEYS.jump.split(' ')[0]));
  assert.ok(byId['turbo'].text.includes('SHIFT'));
  assert.match(byId['colpo-di-basso'].text, /Premi E[ :]/, 'il colpo di basso dice E');
  assert.match(byId['tiro'].text, /Premi Q[ ,:]/, 'il tiro dice Q');
  assert.match(byId['tiro'].text, /tasto sinistro/, 'il tiro dice anche il tasto sinistro, che fa lo stesso colpo');
  assert.match(byId['colpi-illimitati'].text, /tasto sinistro/, 'la prova dei colpi illimitati vale con tutti e due i modi');
  for (const [id, key] of [['scudo', '1'], ['colpi-illimitati', '2'], ['vento', '3']]) {
    assert.ok(byId[id].text.includes(`Premi ${key}`), `${id} deve dire «Premi ${key}»`);
  }
  // Il tutorial spiega, non usa parole della saga al posto dei comandi.
  for (const { step } of allSteps) {
    assert.ok(!/lorem|TODO|placeholder/i.test(step.text), `${step.id}: testo segnaposto`);
    assert.ok(step.text.trim() === step.text, `${step.id}: spazi ai bordi`);
  }
});

test('soglie: un salto, tre ripetizioni per le azioni, due secondi di cammino', () => {
  const byId = Object.fromEntries(allSteps.map(({ step }) => [step.id, step]));
  for (const id of ['salto', 'doppio-salto', 'planata', 'scudo', 'vento', 'colpo-di-marie']) {
    assert.equal(byId[id].need, 1, `${id}: basta una volta`);
  }
  for (const id of ['turbo', 'colpo-di-basso', 'tiro']) {
    assert.equal(byId[id].need, 3, `${id}: tre ripetizioni`);
  }
  // I tre tasti dei poteri si provano una volta sola: premerli non è una
  // ripetizione da muscolo, è una dimostrazione.
  for (const id of ['scudo', 'colpi-illimitati', 'vento']) {
    assert.equal(byId[id].need, 1, `${id}: basta una volta`);
  }
  assert.equal(byId['muoviti'].need, 2);
  assert.equal(byId['muoviti'].seconds, true, 'il cammino si conta in secondi');
  for (const { step } of allSteps) if (step.id !== 'muoviti') assert.notEqual(step.seconds, true);
});

test('la lezione 5 prova le cose che i livelli prima non potevano provare', () => {
  const trial = tutorialSteps('intro-5').map((step) => step.id);
  assert.deepEqual(trial, ['colpo-di-basso', 'tiro', 'scudo', 'colpi-illimitati', 'vento', 'colpo-di-marie']);
  // Il basso arriva in consegna alla quarta lezione, quindi alla quinta c'è.
  assert.equal(GIFT_LESSON, 4);
  assert.equal(tutorialTraining('intro-5'), true);
  for (const level of ['intro-1', 'intro-2', 'intro-3', 'intro-4']) {
    assert.equal(tutorialTraining(level), false, `${level} non apre poteri di prova`);
  }
  // Le guardie compaiono con lo scudo e se ne vanno con l'ultima prova.
  const steps = tutorialSteps('intro-5');
  const shield = steps.find((step) => step.id === 'scudo');
  const last = steps.at(-1);
  assert.equal(shield.spawn, 'guards');
  assert.equal(last.clear, 'guards');
  assert.equal(steps.filter((step) => step.spawn).length, 1, 'una sola comparsa di guardie');
});

test('il contatore parte da zero e avanza di uno per ripetizione', () => {
  const state = createTutorial('intro-2');
  assert.equal(state.index, 0);
  assert.equal(state.count, 0);
  assert.equal(state.finished, false);
  let result = tutorialTick(state, ['double'], 0.016);
  assert.equal(result.completed.id, 'doppio-salto');
  assert.equal(state.index, 1, 'dopo un solo salto doppio si passa avanti');
  assert.equal(result.finished, false);
  assert.equal(state.count, 0);
  // Il turbo vuole tre giri: uno e due non chiudono, il terzo sì.
  result = tutorialTick(state, ['charge'], 0.016);
  assert.equal(result.completed, null);
  assert.equal(tutorialProgress(state).count, 1);
  result = tutorialTick(state, ['charge'], 0.016);
  assert.equal(result.completed, null);
  result = tutorialTick(state, ['charge'], 0.016);
  assert.equal(result.completed.id, 'turbo');
  assert.equal(result.finished, true);
  assert.equal(tutorialStep(state), null);
  assert.equal(tutorialProgress(state), null);
  assert.deepEqual(state.done, ['doppio-salto', 'turbo']);
});

test('i segnali sbagliati non contano e non consumano il contatore', () => {
  const state = createTutorial('intro-5');
  for (let i = 0; i < 10; i++) {
    const result = tutorialTick(state, ['jump', 'move', 'glide'], 0.016);
    assert.equal(result.completed, null);
  }
  assert.equal(state.count, 0);
  assert.equal(state.index, 0);
  // Un colpo a vuoto non è un colpo a segno, ma lo stesso segnale in doppio
  // nello stesso fotogramma conta una volta sola.
  tutorialTick(state, ['slap', 'slap'], 0.016);
  tutorialTick(state, ['slap'], 0.016);
  assert.equal(tutorialProgress(state).count, 2);
  assert.equal(tutorialProgress(state).need, 3);
});

test('gli obiettivi a tempo sommano i secondi, non i fotogrammi', () => {
  const state = createTutorial('intro-1');
  let result = tutorialTick(state, ['move'], 0.5);
  assert.equal(result.completed, null);
  assert.equal(tutorialProgress(state).count, 0.5);
  // Un fotogramma senza movimento non aggiunge tempo.
  result = tutorialTick(state, [], 0.5);
  assert.equal(tutorialProgress(state).count, 0.5);
  // I millesimi non lasciano il contatore a 1,99.
  result = tutorialTick(state, ['move'], 0.7);
  assert.equal(result.completed, null);
  result = tutorialTick(state, ['move'], 0.7);
  assert.equal(result.completed, null, 'un secondo e nove non bastano');
  result = tutorialTick(state, ['move'], 0.1);
  assert.equal(result.completed.id, 'muoviti');
  assert.equal(state.index, 1);
});

test('lo stato concluso è idempotente: nessun obiettivo dopo la fine', () => {
  const state = createTutorial('intro-3');
  const result = tutorialTick(state, ['glide'], 0.016);
  assert.equal(result.completed.id, 'planata');
  assert.equal(result.finished, true);
  for (let i = 0; i < 5; i++) {
    const again = tutorialTick(state, ['glide', 'jump'], 0.016);
    assert.equal(again.completed, null);
    assert.equal(again.finished, true);
    assert.equal(again.step, null);
  }
  assert.deepEqual(state.done, ['planata']);
  // Anche una lezione senza obiettivi si comporta allo stesso modo.
  const empty = createTutorial('intro-4');
  assert.equal(tutorialTick(empty, ['jump'], 0.016).completed, null);
  assert.equal(empty.finished, true);
});

test('la riga HUD dice prova, posizione e titolo', () => {
  const state = createTutorial('intro-5');
  const row = tutorialProgress(state);
  assert.equal(row.index, 1);
  assert.equal(row.total, 6);
  assert.match(row.label, /^Prova 1\/6 · Colpo di basso$/);
  assert.equal(row.count, 0);
  assert.equal(row.need, 3);
  assert.equal(row.seconds, false);
  tutorialTick(state, ['slap'], 0.016);
  assert.match(tutorialProgress(state).label, /Prova 1\/6/);
  tutorialTick(state, ['slap'], 0.016);
  tutorialTick(state, ['slap'], 0.016);
  const next = tutorialProgress(state);
  assert.match(next.label, /^Prova 2\/6 · Lancio$/);
  assert.equal(next.count, 0, 'il contatore riparte da zero a ogni prova');
  // La riga non supera mai il totale, nemmeno con lo stato manomesso.
  const cheated = { ...state, index: 99 };
  assert.equal(tutorialProgress(cheated), null);
});

test('la schermata ferma il gioco e si chiude con SPAZIO, non con Escape', () => {
  const screen = read('./src/main/tutorial.js');
  assert.match(screen, /^\/\/ Schermata: Lezione\./);
  assert.match(screen, /const PROMPT_DELAY = 0\.35;/);
  assert.match(screen, /if \(prompt\.t < PROMPT_DELAY\) return;/);
  assert.match(screen, /input\.hit\('Space', 'Enter', 'NumpadEnter'\)/);
  assert.ok(!screen.includes('Escape'), 'Escape resta alla pausa');
  assert.match(screen, /function tutorialBlocking\(\) \{\n\s+return Boolean\(g\.tutorialPrompt\);/);
  assert.match(screen, /g\.tryOpenPortal\(\)/);
  // Il tasto che chiude l'avviso non diventa un salto nello stesso fotogramma.
  assert.match(screen, /input\.consume\?\.\('Space', 'Enter', 'NumpadEnter'\)/);
  // Le guardie dello scudo tornano se il giocatore le abbatte: senza, la prova
  // resterebbe aperta per sempre e il portale con lei.
  assert.match(screen, /function ensureGuards\(step\)/);
  assert.match(screen, /ensureGuards\(tutorialStep\(state\)\);/);
  assert.match(screen, /if \(alive >= GUARD_COUNT\) return;/);
  // Il tasto che chiude l'avviso non è una prova: la coda riparte vuota.
  assert.match(screen, /g\.tutorialQueue = \[\];[\s\S]{0,120}ui\.hideTutorial\(\)/);
  assert.match(screen, /export function createTutorialScreen\(api\)/);
  const lines = screen.split('\n');
  const ret = lines.find((line) => line.trim().startsWith('return {'));
  assert.ok(ret && ret.trim().endsWith('};'), 'il return della schermata sta su una riga');
});

test('la schermata non conosce three né il bootstrap', () => {
  const screen = read('./src/main/tutorial.js');
  assert.ok(!/from 'three'/.test(screen), 'la schermata non importa three');
  assert.ok(!screen.includes('from \'../main.js\''), 'la schermata non importa il bootstrap');
  assert.match(screen, /from '\.\.\/entities\.js'/);
  assert.match(screen, /from '\.\.\/tutorial\.js'/);
  // Tutto quello che serve da fuori arriva da api.
  assert.match(screen, /const \{ audio, fx, g, input, ui \} = api;/);
  for (const name of ['audio.', 'fx.', 'input.', 'ui.', 'g.']) assert.ok(screen.includes(name), name);
  const exported = screen.match(/^export function (\w+)\(/gm) || [];
  assert.deepEqual(exported, ['export function createTutorialScreen('], 'un solo export, la funzione della schermata');
});

test('il bootstrap ferma il passo di gioco mentre l avviso è aperto', () => {
  const main = read('./src/main.js');
  assert.match(main, /updateTutorial\(dt\);\n\s+if \(tutorialBlocking\(\)\) return;/);
  // I segnali partono dal giocatore, non dai tasti letti a mano.
  assert.match(main, /if \(events\.jumped\) tutorialEvent\(events\.jumped\);/);
  assert.match(main, /if \(player\.gliding\) tutorialEvent\('glide'\);/);
  assert.match(main, /if \(Math\.hypot\(player\.v\.x, player\.v\.z\) > 1\.2\) tutorialEvent\('move'\);/);
  assert.match(main, /if \(events\.slap && weaponStrike\(\) > 0\) tutorialEvent\('slap'\);/);
  // Il portale resta chiuso finché la lezione non è finita, e il boss
  // amichevole non conta come boss da abbattere.
  assert.match(main, /tutorialLeft: tutorialLeft\(\) \? 1 : 0/);
  assert.match(main, /\.filter\(\(boss\) => !boss\.dead && boss\.harmless !== true\)/);
  assert.match(main, /startTutorial\(def\)/);
  assert.match(main, /ui\.hideTutorial\(\)/);
});

test('l avviso è un pannello HTML, non un canvas', () => {
  const html = read('./index.html');
  assert.match(html, /<div id="tutorial"[^>]*><\/div>/);
  assert.match(html, /<div id="tutorial-goal"[^>]*><\/div>/);
  const css = read('./src/style.css');
  assert.match(css, /#tutorial\s*\{/);
  assert.match(css, /#tutorial-goal\s*\{/);
  // Il pannello usa la classe globale .hidden, come gli altri: niente display
  // a mano nello script.
  assert.match(css, /^\.hidden \{ display: none !important; \}/m);
  assert.match(css, /#tutorial \{[^}]*position: fixed; inset: 0;/);
  assert.match(css, /@media \(max-width: 640px\) \{[\s\S]*#tutorial \.tutorial-card/);
  const ui = read('./src/ui/tutorial.js');
  assert.match(ui, /export const tutorialScreen = \{/);
  for (const fn of ['showTutorial', 'hideTutorial', 'setTutorialGoal']) {
    assert.match(ui, new RegExp(`\\n  ${fn}\\(`), `manca ${fn}`);
  }
  assert.match(ui, /pointerdown/);
  assert.match(ui, /onTutorialContinue/);
  const index = read('./src/ui/index.js');
  assert.match(index, /\.\/tutorial\.js/);
});

test('il boss del duello si trattiene ma conta i colpi', () => {
  const trial = INTRO_LEVELS[4];
  assert.equal(trial.boss.harmless, true);
  assert.equal(trial.boss.invincible, true);
  const entities = read('./src/entities.js');
  assert.match(entities, /this\.harmless = def\.harmless === true;/);
  assert.match(entities, /this\.invincible = def\.invincible === true;/);
  assert.match(entities, /if \(this\.harmless\) \{ this\.harmlessHit\(g\); return false; \}/);
  // Il colpo sparisce quando tocca terra o il giocatore, senza fare danno.
  assert.match(entities, /if \(!this\.harmless\) return g\.player\.hurt/);
  const main = read('./src/main.js');
  assert.match(main, /g\.onHarmlessHit = |onHarmlessHit/);
});

test('il duello si annuncia come un duello, non come una finta', () => {
  const trial = INTRO_LEVELS[4];
  const texts = [trial.name, trial.sub, trial.intro, trial.ruleName].join(' ');
  // La lore regge solo se la sfida è vera: niente «prova», niente «per finta».
  for (const word of ['prova', 'finta', 'non fa male', 'far finta', 'rehearsal']) {
    assert.ok(!texts.toLowerCase().includes(word), `il duello non deve dire «${word}»`);
  }
  assert.match(trial.name, /duello/i);
  assert.match(trial.intro, /ti sfida/);
  // La promessa resta quella giusta: attacchi veri, danni no.
  assert.equal(trial.boss.harmless, true);
  const cutscenes = read('./src/cutscenes.js');
  const line = cutscenes.split('\n').find((row) => row.startsWith("  'intro-5':"));
  assert.ok(line, 'manca la scena del duello');
  assert.match(line, /Ora dovrai batterti con me/);
  assert.match(line, /cercherò di non farti male/);
  assert.match(line, /Se riuscirai a battermi/, 'la sfida dice cosa succede se vince il giocatore');
  for (const word of ['per finta', 'prova generale', 'non tolgono niente', 'nessuno sarebbe morto']) {
    assert.ok(!line.includes(word), `la scena non deve dire «${word}»`);
  }
});

test('ogni lezione si può finire con i suoi segnali e basta', () => {
  for (const level of INTRO_LEVELS) {
    const steps = tutorialSteps(level.id);
    if (!steps.length) continue;
    const state = createTutorial(level.id);
    let guard = 0;
    while (!state.finished && guard++ < 200) {
      const step = tutorialStep(state);
      const tag = step.on[0];
      tutorialTick(state, [tag], step.seconds === true ? 1 : 0.016);
    }
    assert.equal(state.finished, true, `${level.id}: la lezione non si chiude`);
    assert.deepEqual(state.done, steps.map((step) => step.id), `${level.id}: ordine degli obiettivi`);
    assert.equal(guard <= steps.reduce((sum, step) => sum + step.need, 0) + steps.length + 2, true);
  }
});

test('la progressione conosce le cinque lezioni e la consegna alla quarta', () => {
  const levels = read('./src/levels.js');
  assert.match(levels, /export const GIFT_LESSON = 4;/);
  const main = read('./src/main.js');
  assert.match(main, /import \{ LEVELS, GIFT_LESSON \} from '\.\/levels\.js';/);
  // La consegna guarda una lezione precisa, non «l'ultima»: così la quinta può
  // provare il basso senza riceverlo di nuovo.
  assert.match(main, /const gift = def\.tutorial === true && Number\(def\.levelInBlock\) === GIFT_LESSON/);
  assert.ok(!/levelInBlock\) === INTRO_LEVEL_COUNT/.test(main), 'il regalo non dipende dal conto delle lezioni');
});

/**
 * Un gioco finto abbastanza per la schermata: scena muta, giocatore fermo al
 * centro, input che risponde sempre sì, UI che prende appunti. Serve a
 * esercitare il codice vero della lezione, non i suoi sorgenti.
 */
function fakeGame(levelDef) {
  const log = [];
  const state = { portal: 0 };
  const scene = { add: () => {}, remove: () => {} };
  const g = {
    state: 'play', scene,
    player: { p: new THREE.Vector3(0, 1, 0) },
    enemies: [], tutorialGuards: [], tutorial: null, trainingPowers: false,
    tryOpenPortal: () => { state.portal += 1; },
  };
  const ui = {
    showTutorial: (info) => log.push(`show:${info.title}`),
    hideTutorial: () => log.push('hide'),
    setTutorialGoal: (row) => log.push(`goal:${row ? row.id : 'null'}`),
    toast: (text) => log.push(`toast:${text}`),
  };
  let pressed = false;
  const input = { hit: () => pressed, consume: () => log.push('consume') };
  const screen = createTutorialScreen({ audio: { sfx: () => {} }, fx: { ring: () => {} }, g, input, ui });
  const press = () => { pressed = true; };
  const release = () => { pressed = false; };
  const close = () => { press(); screen.updateTutorial(0.5); release(); };
  const fire = (tag) => { screen.tutorialEvent(tag); screen.updateTutorial(0.016); };
  screen.startTutorial(levelDef);
  return { g, log, state, screen, close, fire, press, release };
}

test('a schermata vera: l avviso blocca, il tasto chiude e non diventa un salto', () => {
  const run = fakeGame(INTRO_LEVELS[0]);
  assert.equal(run.screen.tutorialBlocking(), true);
  assert.equal(run.g.tutorial.steps.length, 2);
  assert.ok(run.log.includes('show:Muoversi'));
  // Prima dei 0,35 secondi il tasto non chiude: si legge.
  run.press(); run.screen.updateTutorial(0.1);
  assert.equal(run.screen.tutorialBlocking(), true);
  run.screen.updateTutorial(0.3);
  assert.equal(run.screen.tutorialBlocking(), false);
  assert.ok(run.log.includes('consume'), 'il tasto che chiude viene consumato');
  run.release();
  // Il cammino si conta in secondi, il salto in una volta sola.
  run.fire('move');
  // Chiuso l'avviso il gioco riparte e resta solo la riga in HUD: un fotogramma
  // di cammino vale un fotogramma, non l'obiettivo.
  assert.equal(run.screen.tutorialBlocking(), false);
  assert.equal(run.g.tutorial.count, 0.016);
  run.g.tutorialQueue.push('move');
  run.screen.updateTutorial(2);
  assert.equal(run.g.tutorial.count, 0, 'a due secondi l\'obiettivo si chiude');
  assert.equal(run.g.tutorial.index, 1);
  assert.ok(run.log.includes('show:Salto'), 'secondo avviso aperto');
  run.close();
  run.fire('jump');
  assert.equal(run.g.tutorial.finished, true);
  assert.equal(run.state.portal, 1, 'a prove chiuse il portale si apre');
  assert.equal(run.screen.tutorialLeft(), false);
});

test('a schermata vera: il duello si gioca tutto e finisce sul portale', () => {
  const run = fakeGame(INTRO_LEVELS[4]);
  assert.equal(run.g.trainingPowers, true, 'i poteri della lezione sono di prova');
  assert.equal(run.screen.tutorialLeft(), true);
  run.close();
  for (let i = 0; i < 3; i++) run.fire('slap');
  run.close();
  for (let i = 0; i < 3; i++) run.fire('shot');
  assert.ok(run.log.includes('show:Tasto 1 · Scudo di mozzarella'), 'terzo avviso');
  run.close();
  assert.equal(run.g.enemies.length, 2, 'la prova dello scudo mette in scena due guardie');
  assert.equal(run.g.tutorialGuards.filter((guard) => !guard.dead).length, 2);
  run.fire('shieldBlock');
  run.close();
  run.fire('freeShot');
  run.close();
  run.fire('boostJump');
  run.close();
  // Il boss che si trattiene: `tryHurt` chiama questo aggancio invece di togliere vita.
  run.g.onHarmlessHit(run.g);
  run.screen.updateTutorial(0.016);
  assert.equal(run.g.tutorial.finished, true, 'sei prove su sei');
  assert.equal(run.state.portal, 1);
  assert.equal(run.g.enemies.length, 0, 'le guardie di scena escono di scena');
  assert.ok(run.log.some((line) => line.startsWith('toast:Prove finite: 6 su 6')), 'il messaggio dice quante prove');
});

test('a schermata vera: le guardie abbattute tornano, la prova non resta aperta', () => {
  const run = fakeGame(INTRO_LEVELS[4]);
  run.close();
  for (let i = 0; i < 3; i++) run.fire('slap');
  run.close();
  for (let i = 0; i < 3; i++) run.fire('shot');
  run.close();
  assert.equal(run.g.tutorialGuards.length, 2);
  // Il giocatore le abbatte prima di farsi toccare: senza rimpiazzo la prova
  // resterebbe aperta per sempre.
  for (const guard of run.g.tutorialGuards) guard.dead = true;
  run.screen.updateTutorial(0.016);
  assert.equal(run.g.tutorialGuards.filter((guard) => !guard.dead).length, 2, 'due guardie di nuovo in scena');
  run.fire('shieldBlock');
  assert.ok(run.log.includes('show:Tasto 2 · Colpi illimitati'));
  // Fuori dalla lezione non si mette in scena niente.
  const quiet = fakeGame({ id: 'band-1' });
  assert.equal(quiet.g.tutorial, null);
  assert.equal(quiet.screen.tutorialLeft(), false);
  quiet.fire('jump');
  assert.equal(quiet.g.enemies.length, 0);
});

test('i testi parlano al giocatore, e Marie Antoine è un mago', () => {
  const lines = [];
  for (const [level, steps] of Object.entries(TUTORIAL_STEPS)) {
    for (const step of steps) lines.push([`${level}/${step.id}`, `${step.title} ${step.short} ${step.text}`]);
  }
  const trial = INTRO_LEVELS[4];
  lines.push(['intro-5', [trial.name, trial.sub, trial.intro, trial.ruleName].join(' ')]);
  const cutscenes = read('./src/cutscenes.js').split('\n');
  const duel = cutscenes.find((row) => row.startsWith("  'intro-5':"));
  if (duel) lines.push(['intro-5/cutscene', duel]);
  // Frasi che rispondono a una domanda di chi scrive il gioco invece di dire
  // cosa fare: spiegazioni della propria scelta, rassicurazioni, avvisi finali.
  const apologies = [
    'quindi il colpo', 'adesso parte', 'di prova', 'resta nel cortile',
    'restano nel cortile', 'Ultimo avviso', 'senza farle male',
    'senza fargli male', 'fanno sul serio', 'si trattiene', 'come volevi',
  ];
  for (const [where, text] of lines) {
    for (const bad of apologies) {
      assert.ok(!text.toLowerCase().includes(bad), `${where}: frase da nota a margine, «${bad}»`);
    }
  }
  // Marie Antoine è un mago: nessun femminile nei testi che lo nominano.
  const feminine = ['farle', 'a lei', 'la maga', 'una maga', 'dalla manica le', 'le uscì'];
  for (const [where, text] of lines) {
    for (const bad of feminine) {
      assert.ok(!text.includes(bad), `${where}: Marie Antoine al femminile, «${bad}»`);
    }
  }
  // Sul resto del codice il controllo resta sui modi che non possono appartenere
  // a un altro personaggio: «a lei» nel codex è Susina, ed è giusto così.
  const src = ['src/cutscenes.js', 'src/levels.js', 'src/tutorial.js', 'src/codex.js']
    .map((path) => read(path)).join('\n');
  for (const bad of ['la maga', 'una maga', 'le uscì', 'farle male', 'le consegnò']) {
    assert.ok(!src.includes(bad), `Marie Antoine al femminile in src, «${bad}»`);
  }
});

console.log(`\n${passed} test sul tutorial della zona 0 superati.`);
