// I sette minigiochi: che siano sette meccaniche distinte, che il pong usi il
// corpo invece di un tasto, e che ognuno arrivi a vittoria e sconfitta senza
// restare bloccato. Le funzioni sono pure (nessun DOM, nessuna scena), quindi si
// pilotano a fotogrammi fissi e con semi fissi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createMinigame, MINIGAMES, MINIGAME_TYPES, ECHO_SYMBOLS } from './src/minigame-core.js';
import { MINIGAME_RENDERERS, MinigameUI } from './src/minigames.js';
import { MINIGAME_FAMILY, powerForMinigame, POWERUPS } from './src/powerups.js';
import { NEW_LEVELS } from './src/levels.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const none = () => ({ left: false, right: false, jump: false, duck: false, action: false });

/** Gioca a «Pioggia di roba» inseguendo la fetta più bassa e scappando dalle bombe. */
function playCatch(seed, tier = 1, limitSeconds = 120) {
  const game = createMinigame('catch', tier, seed);
  let frames = 0;
  while (!game.done && frames < limitSeconds * 60) {
    const danger = game.items.find((item) => item.type === 'bomb' && item.y > 150 && Math.abs(item.x - game.playerX) < 70);
    let target = null;
    for (const item of game.items) if (item.type === 'gem' && (!target || item.y > target.y)) target = item;
    const controls = none();
    if (danger) { controls.left = danger.x > game.playerX; controls.right = danger.x < game.playerX; }
    else if (target) { controls.left = target.x < game.playerX - 3; controls.right = target.x > game.playerX + 3; }
    game.update(1 / 60, controls);
    frames++;
  }
  return { game, seconds: frames / 60 };
}

/** Preme i simboli della sequenza attesa, uno per fotogramma. */
function playEcho(seed, tier = 1, wrong = false) {
  const game = createMinigame('echo', tier, seed);
  let frames = 0;
  while (!game.done && frames < 60 * 120) {
    const controls = none();
    if (game.phase === 'input') {
      if (frames % 2 === 0) {
        const want = game.sequence[game.index];
        controls[wrong ? ECHO_SYMBOLS.find((key) => key !== want) : want] = true;
      }
    }
    game.update(1 / 60, controls);
    frames++;
  }
  return game;
}

/** Gioca a «Le tre casse» indicando sempre la cassa con la fetta (o una a caso). */
function playShell(seed, tier = 1, right = true) {
  const game = createMinigame('shell', tier, seed);
  let frames = 0;
  while (!game.done && frames < 60 * 120) {
    const controls = none();
    if (game.phase === 'pick') {
      const gemCrate = game.crates[game.gemIndex];
      const slot = game.slots.findIndex((x) => Math.abs(x - gemCrate.x) < 0.001);
      const wanted = right ? slot : (slot + 1) % 3;
      if (game.cursor !== wanted) controls.right = frames % 4 === 0;
      else if (frames % 6 === 0) controls.action = true;
    }
    game.update(1 / 60, controls);
    frames++;
  }
  return game;
}

/* ---------- i sette tipi ---------- */

test('sette minigiochi diversi, ognuno con nome, spiegazione e istruzioni touch', () => {
  assert.equal(MINIGAME_TYPES.length, 7);
  assert.deepEqual(MINIGAME_TYPES, ['quick', 'bomb', 'air', 'catch', 'echo', 'shell', 'tug']);
  assert.deepEqual(Object.keys(MINIGAMES), MINIGAME_TYPES);
  for (const type of MINIGAME_TYPES) {
    const meta = MINIGAMES[type];
    assert.ok(meta.name && meta.name.length <= 32, `${type}: nome`);
    assert.ok(meta.short && meta.short.length <= 32, `${type}: sottotitolo`);
    assert.ok(meta.help.length <= 150, `${type}: spiegazione troppo lunga`);
    assert.ok(meta.touchHelp.length <= 150, `${type}: istruzioni touch troppo lunghe`);
    assert.doesNotMatch(meta.touchHelp, /Spazio|A\/D|\bW\b|\bE\b/, `${type}: il touch non ha quei tasti`);
  }
  // Ogni gioco si chiama in modo diverso: due porte non devono sembrare la stessa.
  const names = new Set(MINIGAME_TYPES.map((type) => MINIGAMES[type].name));
  assert.equal(names.size, 7);
});

test('ogni tipo si costruisce, si aggiorna e racconta il suo stato', () => {
  const classes = new Set();
  for (const type of MINIGAME_TYPES) {
    const game = createMinigame(type, 2, 99);
    classes.add(game.constructor.name);
    assert.equal(game.done, false);
    for (let frame = 0; frame < 120; frame++) game.update(1 / 60, none());
    const text = game.statusText();
    assert.equal(typeof text, 'string');
    assert.ok(text.length > 8, `${type}: stato troppo corto`);
    assert.doesNotMatch(text, /NaN|undefined/, `${type}: stato rotto`);
  }
  assert.equal(classes.size, 7, 'sette classi, non sette nomi sopra la stessa');
});

test('un tipo che non esiste è un errore, non un gioco vuoto', () => {
  assert.throws(() => createMinigame('briscola', 1, 1), /Minigioco sconosciuto/);
});

/* ---------- il pong: il corpo è la racchetta ---------- */

test('pong: la bomba rimbalza sul corpo senza premere niente', () => {
  const game = createMinigame('bomb', 1, 11);
  game.serveTimer = 0;
  game.ball = { x: game.playerX, y: game.bodyTop - 30, vx: 0, vy: 300, r: 11 };
  for (let frame = 0; frame < 20 && game.ball.vy > 0; frame++) game.update(1 / 60, none());
  assert.equal(game.rally, 1, 'nessun tasto: para il corpo');
  assert.ok(game.ball.vy < 0, 'la bomba torna verso la CPU');
  assert.ok(game.ball.y + game.ball.r <= game.bodyTop + 0.001, 'la bomba resta sopra la testa');
});

test('pong: il centro rimanda dritto, il bordo manda di lato', () => {
  const straight = createMinigame('bomb', 1, 3);
  straight.serveTimer = 0;
  straight.ball = { x: straight.playerX, y: straight.bodyTop - 30, vx: 0, vy: 300, r: 11 };
  for (let frame = 0; frame < 20 && straight.ball.vy > 0; frame++) straight.update(1 / 60, none());
  assert.ok(Math.abs(straight.ball.vx) < 1, 'al centro non c\'è spinta laterale');

  const edge = createMinigame('bomb', 1, 3);
  edge.serveTimer = 0;
  edge.ball = { x: edge.playerX + edge.playerWidth / 2 - 1, y: edge.bodyTop - 30, vx: 0, vy: 300, r: 11 };
  for (let frame = 0; frame < 20 && edge.ball.vy > 0; frame++) edge.update(1 / 60, none());
  assert.equal(edge.rally, 1);
  assert.ok(edge.ball.vx > 150, `il bordo angola il rimbalzo: vx ${edge.ball.vx}`);
  assert.ok(edge.ball.vy < 0, 'e la bomba torna comunque indietro');
});

test('pong: il corpo è quello disegnato, quindi una bomba fuori dal gatto passa', () => {
  const game = createMinigame('bomb', 1, 5);
  game.serveTimer = 0;
  game.playerX = 120;
  const half = game.playerWidth / 2;
  // Poco oltre il bordo del corpo: non è una respinta.
  game.ball = { x: 520, y: 270, vx: 0, vy: 300, r: 11 };
  game.update(1 / 60, none());
  assert.equal(game.rally, 0);
  assert.equal(game.playerPoints, 0);
  // Dentro il corpo: respinta.
  const inside = createMinigame('bomb', 1, 5);
  inside.serveTimer = 0;
  inside.ball = { x: inside.playerX + half - 2, y: inside.bodyTop + 10, vx: 0, vy: 200, r: 11 };
  inside.update(1 / 60, none());
  assert.equal(inside.rally, 1);
});

test('pong: nessuna istruzione chiede più di premere un tasto', () => {
  assert.doesNotMatch(MINIGAMES.bomb.help, /premi|Vicino alla bomba/);
  assert.doesNotMatch(MINIGAMES.bomb.touchHelp, /premi|ATTACCA|SALTO/);
  const core = read('./src/minigame-core.js');
  const body = core.slice(core.indexOf('export class BombRallyGame'), core.indexOf('export class AirGrindGame'));
  assert.equal(body.includes('controls.action'), false, 'il rally non legge il tasto azione');
});

/* ---------- pioggia di roba ---------- */

test('pioggia: restare fermi brucia le vite e non riempie il cesto', () => {
  const idle = createMinigame('catch', 1, 7);
  let frames = 0;
  while (!idle.done && frames < 60 * 120) { idle.update(1 / 60, none()); frames++; }
  assert.equal(idle.done, true);
  assert.equal(idle.won, false, 'senza muoversi si perde');
  assert.ok(idle.lives <= 0);
});

test('pioggia: inseguendo le fette si vince in tempi da porta bonus', () => {
  const { game, seconds } = playCatch(7);
  assert.equal(game.won, true);
  assert.ok(seconds < 60, `partita troppo lunga: ${seconds.toFixed(1)} s`);
  assert.ok(game.gems >= game.goal);
  assert.ok(game.score > 500);
});

test('pioggia: una fetta a terra costa una vita', () => {
  const game = createMinigame('catch', 1, 7);
  game.spawnTimer = 999;
  game.playerX = 100;
  // Fetta lontana dal corpo e già oltre i piedi: si perde.
  game.items = [{ type: 'gem', x: 600, y: game.feetY + 30, vy: 0, r: 11, sway: 0 }];
  game.update(1 / 60, none());
  assert.equal(game.lives, 2);
  assert.equal(game.items.length, 0);
});

/* ---------- eco dei comandi ---------- */

test('eco: durante la dimostrazione i tasti non contano', () => {
  const game = createMinigame('echo', 1, 3);
  const held = { ...none(), left: true };
  for (let frame = 0; frame < 60 * 3; frame++) game.update(1 / 60, held);
  assert.equal(game.done, false, 'tenere premuto non fa perdere');
  assert.equal(game.index, 0, 'e non fa nemmeno avanzare');
  assert.equal(game.phase, 'input');
});

test('eco: la sequenza giusta vince, il simbolo sbagliato perde', () => {
  const right = playEcho(3);
  assert.equal(right.won, true);
  assert.equal(right.round, right.rounds);
  const wrong = playEcho(3, 1, true);
  assert.equal(wrong.won, false);
  assert.equal(wrong.done, true);
  assert.match(wrong.message, /Sbagliato/);
});

test('eco: la seconda sequenza è più lunga della prima', () => {
  const game = createMinigame('echo', 2, 5);
  const first = game.sequence.length;
  assert.ok(first >= 3);
  for (let frame = 0; frame < 60 * 60 && game.round === 0 && !game.done; frame++) {
    const controls = none();
    if (game.phase === 'input' && frame % 2 === 0) controls[game.sequence[game.index]] = true;
    game.update(1 / 60, controls);
  }
  assert.equal(game.round, 1);
  assert.equal(game.sequence.length, first + 1);
});

/* ---------- le tre casse ---------- */

test('casse: indicando sempre quella giusta si vince, sbagliando si perde', () => {
  const right = playShell(5);
  assert.equal(right.won, true);
  assert.equal(right.round, right.rounds);
  const wrong = playShell(5, 1, false);
  assert.equal(wrong.won, false);
});

test('casse: dopo gli scambi restano tre posizioni distinte e una sola fetta', () => {
  const game = createMinigame('shell', 2, 8);
  for (let frame = 0; frame < 600; frame++) game.update(1 / 60, none());
  const xs = game.crates.map((crate) => crate.x).sort((a, b) => a - b);
  assert.deepEqual(xs, [...game.slots].sort((a, b) => a - b), 'le casse tornano sulle tre posizioni');
  assert.equal(game.crates.filter((crate) => crate.hasGem).length, 1, 'una fetta sola');
  assert.equal(game.crates[game.gemIndex].hasGem, true);
});

test('casse: la mira gira con A/D e non scappa dal trio', () => {
  const game = createMinigame('shell', 1, 2);
  game.phase = 'pick';
  const start = game.cursor;
  game.update(1 / 60, { ...none(), right: true });
  assert.equal(game.cursor, (start + 1) % 3);
  game.update(1 / 60, none());
  game.update(1 / 60, { ...none(), left: true });
  assert.equal(game.cursor, start);
  // Tenere premuto non fa girare all'infinito: serve una pressione nuova.
  game.update(1 / 60, { ...none(), right: true });
  game.update(1 / 60, { ...none(), right: true });
  assert.equal(game.cursor, (start + 1) % 3);
});

/* ---------- tiro alla fune ---------- */

test('tug: alternare vince, tenere un lato solo perde', () => {
  const good = createMinigame('tug', 1, 9);
  let frames = 0;
  while (!good.done && frames < 60 * 60) {
    good.update(1 / 60, { left: frames % 6 === 0, right: frames % 6 === 3 });
    frames++;
  }
  assert.equal(good.won, true);
  assert.ok(good.pulls > 8);

  const held = createMinigame('tug', 1, 9);
  frames = 0;
  while (!held.done && frames < 60 * 60) { held.update(1 / 60, { ...none(), left: true }); frames++; }
  assert.equal(held.won, false, 'con un lato solo la CPU porta la corda dalla sua parte');
  assert.ok(held.pulls <= 1);
});

test('tug: la stessa parte due volte di fila non conta', () => {
  const game = createMinigame('tug', 1, 9);
  game.update(1 / 60, { ...none(), left: true });
  assert.equal(game.pulls, 1);
  game.update(1 / 60, none());
  game.update(1 / 60, { ...none(), left: true });
  assert.equal(game.pulls, 1, 'stesso lato: nessuno strattone');
  game.update(1 / 60, none());
  game.update(1 / 60, { ...none(), right: true });
  assert.equal(game.pulls, 2, 'cambiando lato si tira');
});

/* ---------- disegno, poteri e rotazione ---------- */

test('ogni tipo ha il suo disegno e il disegno non si rompe', () => {
  assert.deepEqual(Object.keys(MINIGAME_RENDERERS), MINIGAME_TYPES);
  const calls = [];
  const ctx = {
    createLinearGradient: () => ({ addColorStop: () => {} }),
    fillRect: (...args) => calls.push(['fillRect', ...args]),
    clearRect: () => {}, beginPath: () => {}, closePath: () => {},
    arc: () => {}, ellipse: () => {}, moveTo: () => {}, lineTo: () => {},
    quadraticCurveTo: () => {}, fill: () => {}, stroke: () => {},
    save: () => {}, restore: () => {}, translate: () => {}, scale: () => {},
    setLineDash: () => {}, fillText: (text) => calls.push(['fillText', text]),
  };
  for (const type of MINIGAME_TYPES) {
    const ui = Object.create(MinigameUI.prototype);
    ui.ctx = ctx;
    ui.finished = false;
    const method = MINIGAME_RENDERERS[type];
    assert.equal(typeof MinigameUI.prototype[method], 'function', `${type}: manca ${method}`);
    const game = createMinigame(type, 1, 4);
    for (let frame = 0; frame < 30; frame++) game.update(1 / 60, none());
    assert.doesNotThrow(() => ui[method](game), `${type}: disegno rotto`);
    // E anche con la schermata finale sopra.
    ui.finished = true;
    game.done = true;
    game.won = true;
    assert.doesNotThrow(() => ui[method](game), `${type}: disegno finale rotto`);
  }
  assert.ok(calls.length > 20, 'il disegno ha scritto qualcosa');
});

test('sette porte, tre poteri: ogni tipo appartiene a una famiglia', () => {
  assert.deepEqual(Object.keys(MINIGAME_FAMILY).sort(), [...MINIGAME_TYPES].sort());
  for (const type of MINIGAME_TYPES) {
    const power = powerForMinigame(type);
    assert.ok(power, `${type}: nessun potere`);
    assert.ok(POWERUPS[power], `${type}: potere inesistente`);
  }
  assert.equal(powerForMinigame('briscola'), null);
  assert.equal(MINIGAME_FAMILY.catch, 'bomb', 'pioggia e rally premiano lo stesso potere');
});

test('la rotazione dei livelli è la lista dei minigiochi, non una copia', () => {
  const levels = read('./src/levels.js');
  assert.ok(levels.includes('MINIGAME_TYPES'), 'i livelli leggono i tipi dal modulo dei minigiochi');
  assert.equal(levels.includes("const MINIGAME_ROTATION = ['quick'"), false, 'niente elenco scritto a mano');
  const doors = NEW_LEVELS.filter((level) => level.minigame).map((level) => level.minigame);
  assert.equal(doors.length, 20);
  const seen = new Set(doors.map((door) => door.type));
  assert.equal(seen.size, 7, 'tutte e sette le porte compaiono');
  assert.ok(doors.every((door) => MINIGAMES[door.type] && door.tier >= 1 && door.tier <= 3));
});

console.log(`\n${passed} test dei sette minigiochi passati`);
