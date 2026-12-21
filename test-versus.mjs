import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS } from './src/levels.js';
import {
  versusScript, versusAt, shotCamera, createVersusRunner, VERSUS_SHOTS, LINE_SECONDS, VS_SECONDS, BOSS_KINDS,
} from './src/versus.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const tutorial = LEVELS.filter((level) => level.tutorial === true);
const withBoss = LEVELS.filter((level) => level.rules?.skipBoss !== true && level.boss?.kind);
const playable = LEVELS.filter((level) => !level.tutorial && level.rules?.skipBoss !== true && (level.friends || []).length > 0);
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('solo le tappe con boss e amico hanno la scenetta', () => {
  for (const level of LEVELS) {
    const script = versusScript(level);
    const expected = !level.tutorial && level.rules?.skipBoss !== true && Boolean(level.boss?.kind) && (level.friends || []).length > 0;
    assert.equal(Boolean(script), expected, `${level.id}: scenetta ${script ? 'inattesa' : 'mancante'}`);
  }
  assert.equal(playable.length, 51, `tappe con scenetta: ${playable.length}`);
  for (const level of tutorial) assert.equal(versusScript(level), null, `${level.id}: lezione senza boss`);
});

test('tre battute nell’ordine amico, boss, Grisbino, con i nomi veri', () => {
  for (const level of playable) {
    const script = versusScript(level);
    assert.deepEqual(script.beats.map((beat) => beat.who), ['friend', 'boss', 'grisbino'], level.id);
    assert.equal(script.beats[0].name, level.friends[0].name, `${level.id}: nome dell'amico`);
    assert.equal(script.beats[1].name, level.boss.name, `${level.id}: nome del boss`);
    assert.equal(script.beats[2].name, 'Grisbino', `${level.id}: nome dell'eroe`);
    assert.deepEqual(script.beats.map((beat) => beat.shot), ['friend', 'boss', 'hero'], level.id);
    assert.equal(script.bossKind, level.boss.kind);
  }
});

test('i testi sono brevi, senza segnaposto e senza ripetizioni nella stessa scena', () => {
  for (const level of playable) {
    const script = versusScript(level);
    const texts = script.beats.map((beat) => beat.text);
    for (const text of texts) {
      assert.ok(text.length >= 25 && text.length <= 190, `${level.id}: battuta di ${text.length} caratteri`);
      assert.ok(!text.includes('{') && !text.includes('}'), `${level.id}: segnaposto non sostituito`);
      assert.ok(!text.includes('undefined'), `${level.id}: nome mancante`);
      assert.ok(!text.includes('  '), `${level.id}: doppio spazio`);
    }
    assert.equal(new Set(texts).size, texts.length, `${level.id}: due battute identiche`);
  }
});

test('ogni tipo di boss nei livelli ha le sue battute', () => {
  const used = [...new Set(withBoss.map((level) => level.boss.kind))].sort();
  for (const kind of used) assert.ok(BOSS_KINDS.includes(kind), `tipo senza battute: ${kind}`);
  assert.ok(BOSS_KINDS.length >= used.length);
});

test('un tipo sconosciuto ricade su una battuta di riserva, non su una riga vuota', () => {
  const fake = {
    id: 'finto-1', name: 'Tappa inventata', boss: { kind: 'bradipo', name: 'Il Bradipo Eterno' },
    friends: [{ name: 'Alex' }],
  };
  const script = versusScript(fake);
  assert.ok(script);
  assert.equal(script.beats[1].name, 'Il Bradipo Eterno');
  for (const beat of script.beats) assert.ok(beat.text.length > 20);
});

test('la battuta dell’amico cambia da tappa a tappa ed è stabile per la stessa tappa', () => {
  const lines = playable.map((level) => versusScript(level).beats[0].text);
  assert.ok(new Set(lines).size >= 6, `solo ${new Set(lines).size} battute diverse`);
  const level = playable[7];
  assert.equal(versusScript(level).beats[0].text, versusScript(level).beats[0].text);
});

test('la durata è quella delle tre battute più il cartello VS', () => {
  for (const level of playable) {
    const script = versusScript(level);
    assert.equal(script.seconds, LINE_SECONDS * 3 + VS_SECONDS);
    assert.equal(script.vsSeconds, VS_SECONDS);
    // Nessuna battuta dura zero: la regia avanza solo col tempo.
    for (const beat of script.beats) assert.ok(beat.seconds > 0.5);
  }
});

test('versusAt attraversa le battute, poi il VS, poi chiude', () => {
  const script = versusScript(playable[0]);
  assert.equal(versusAt(null, 1).phase, 'done');
  const first = versusAt(script, 0);
  assert.equal(first.phase, 'line'); assert.equal(first.index, 0); assert.equal(first.shot, 'friend');
  const second = versusAt(script, LINE_SECONDS + 0.1);
  assert.equal(second.index, 1); assert.equal(second.shot, 'boss');
  const third = versusAt(script, LINE_SECONDS * 2 + 0.2);
  assert.equal(third.index, 2); assert.equal(third.shot, 'hero');
  const vs = versusAt(script, LINE_SECONDS * 3 + 0.2);
  assert.equal(vs.phase, 'vs'); assert.equal(vs.shot, 'wide');
  const done = versusAt(script, script.seconds + 0.1);
  assert.equal(done.phase, 'done');
  // Tempi negativi o assenti non rompono la regia.
  assert.equal(versusAt(script, -5).phase, 'line');
  assert.equal(versusAt(script, NaN).phase, 'line');
});

test('la progressione del tempo non torna mai indietro', () => {
  const script = versusScript(playable[3]);
  let lastIndex = -1;
  for (let t = 0; t <= script.seconds + 0.5; t += 0.05) {
    const frame = versusAt(script, t);
    assert.ok(frame.index >= lastIndex, `indice tornato indietro a t=${t.toFixed(2)}`);
    lastIndex = frame.index;
  }
  assert.equal(lastIndex, script.beats.length);
});

test('le inquadrature stanno davanti al soggetto, a distanza ragionevole', () => {
  const subject = { x: 4, y: 2, z: -6 };
  for (const shot of VERSUS_SHOTS) {
    const facing = 0.7;
    const cam = shotCamera(shot, subject, facing, 0);
    for (const value of [cam.position.x, cam.position.y, cam.position.z, cam.look.x, cam.look.y, cam.look.z]) {
      assert.ok(Number.isFinite(value), `${shot}: coordinata non finita`);
    }
    const dx = cam.position.x - subject.x, dz = cam.position.z - subject.z;
    const distance = Math.hypot(dx, dz);
    assert.ok(Math.abs(distance - cam.distance) < 0.001, `${shot}: distanza ${distance}`);
    assert.ok(cam.distance >= 3 && cam.distance <= 10, `${shot}: ${cam.distance}`);
    // Davanti al soggetto: il vettore camera-soggetto ha prodotto scalare positivo con lo sguardo.
    const dot = dx * Math.sin(facing) + dz * Math.cos(facing);
    assert.ok(dot > 0, `${shot}: camera dietro al soggetto`);
    assert.ok(cam.look.y > subject.y, `${shot}: la camera guarda i piedi`);
    assert.ok(cam.position.y > subject.y, `${shot}: camera sotto il piano`);
  }
  // Il VS gira piano: due tempi diversi danno posizioni diverse.
  const a = shotCamera('wide', subject, 0, 0);
  const b = shotCamera('wide', subject, 0, 1.2);
  assert.notEqual(a.position.x.toFixed(3), b.position.x.toFixed(3));
  const still = shotCamera('boss', subject, 0, 0);
  const stillLater = shotCamera('boss', subject, 0, 1.2);
  assert.equal(still.position.x, stillLater.position.x);
});

test('un’inquadratura sconosciuta non manda la camera a NaN', () => {
  const cam = shotCamera('boh', { x: 0, y: 0, z: 0 }, Number.NaN, Number.NaN);
  assert.ok(Number.isFinite(cam.position.x) && Number.isFinite(cam.position.z));
  assert.ok(Number.isFinite(cam.look.y));
});

test('la regia gira con camera e UI finte: tre battute, poi il VS, poi la fine', () => {
  const script = versusScript(playable[5]);
  const camera = {
    position: { values: null, set(x, y, z) { this.values = [x, y, z]; } },
    looks: [],
    lookAt(x, y, z) { this.looks.push([x, y, z]); },
  };
  const painted = [];
  const ui = { paintVersus: (frame) => painted.push(frame.phase + ':' + (frame.beat?.who ?? '')) };
  let done = 0;
  const runner = createVersusRunner({
    script,
    targets: {
      hero: { pos: { x: 0, y: 2, z: 0 }, facing: 0 },
      friend: { pos: { x: 6, y: 2, z: 4 }, facing: -1 },
      boss: { pos: { x: -8, y: 2, z: -12 }, facing: 2 },
      wide: { pos: { x: -4, y: 2.8, z: -6 }, facing: 0.4 },
    },
    camera, ui, onDone: () => done++,
  });
  assert.equal(runner.closed, false);
  let step = 0;
  while (!runner.closed && step < 400) { runner.update(0.1); step++; }
  assert.equal(runner.closed, true);
  assert.equal(done, 1, 'la fine deve arrivare una volta sola');
  assert.ok(step >= 60 && step <= 70, `passi: ${step}`);
  // La UI riceve un fotogramma per volta: paintVersus in ui.js evita di
  // riscrivere il testo, qui si controlla la sequenza dei cambi.
  assert.equal(painted.length, step);
  const changes = painted.filter((value, index) => index === 0 || value !== painted[index - 1]);
  assert.deepEqual(changes, ['line:friend', 'line:boss', 'line:grisbino', 'vs:', 'done:']);
  // La camera guarda qualcosa a ogni fotogramma.
  assert.equal(camera.looks.length, step);
  // Dopo la chiusura non si muove più niente.
  const before = [...camera.position.values];
  runner.update(0.5);
  assert.deepEqual(camera.position.values, before);
  assert.equal(done, 1);
  assert.equal(runner.finish(), false);
});

test('chiudere la scenetta a metà chiama la fine una volta sola', () => {
  const script = versusScript(playable[6]);
  let done = 0;
  const runner = createVersusRunner({ script, targets: null, ui: null, camera: null, onDone: () => done++ });
  runner.update(0.2);
  assert.equal(runner.finish(), true);
  assert.equal(runner.finish(), false);
  runner.update(10);
  assert.equal(done, 1);
  assert.equal(runner.frame.phase, 'line');
});

test('senza scenetta il runner non fa nulla di strano', () => {
  let done = 0;
  const runner = createVersusRunner({ script: null, onDone: () => done++ });
  runner.update(0.2);
  assert.equal(runner.closed, false);
  assert.equal(done, 0);
  runner.finish();
  assert.equal(done, 1);
});

test('main.js collega la scenetta: stato versus, camera, salto e ritorno al gioco', () => {
  const source = read('./src/main.js');
  assert.match(source, /import \{ versusScript, createVersusRunner \} from '\.\/versus\.js';/);
  assert.match(source, /function startVersus\(def, onDone\)/);
  assert.match(source, /function updateVersus\(dt\)/);
  assert.match(source, /function finishVersus\(\)/);
  assert.match(source, /g\.state = 'versus'/);
  assert.match(source, /else if \(g\.state === 'versus'\) updateVersus\(dt\);/);
  assert.match(source, /cameraRig\.reset\(g\.player\.p, g\.player\.facing\)/);
  assert.match(source, /const playLevel = \(\) => startVersus\(def, beginPlay\);/);
  assert.match(source, /ui\.renderVersus\(script, \(\) => finishVersus\(\)\)/);
  // La scenetta non deve rubare il primo salto.
  assert.match(source, /input\.reset\(\);\n  ui\.show\(ui\.hud, true\);\n  if \(g\.player\) \{ cameraRig\.reset/);
});

test('la pagina ha la cornice del versus e la UI la sa riempire', () => {
  const html = read('./index.html');
  for (const id of ['versus', 'versus-title', 'versus-hero', 'versus-boss', 'versus-who', 'versus-line', 'versus-skip', 'versus-vs']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  const ui = read('./src/ui.js');
  assert.match(ui, /renderVersus\(script, onSkip\)/);
  assert.match(ui, /paintVersus\(frame\)/);
  assert.match(ui, /this\.versus = \$\('versus'\)/);
  const css = read('./src/style.css');
  assert.match(css, /#versus \{/);
  assert.match(css, /@keyframes versus-in-left/);
});
