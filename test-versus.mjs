import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { LEVELS } from './src/levels.js';
import {
  versusScript, versusAt, shotCamera, VERSUS_SHOTS,
  LINE_SECONDS, LINE_MAX_SECONDS, VS_SECONDS, BOSS_KINDS, LEVEL_LINES, KIND_LINES,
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
const read = (path) => readAll(new URL(path, import.meta.url));

test('solo le tappe con boss e amico hanno la scenetta', () => {
  for (const level of LEVELS) {
    const script = versusScript(level);
    const expected = !level.tutorial && level.rules?.skipBoss !== true && Boolean(level.boss?.kind) && (level.friends || []).length > 0;
    assert.equal(Boolean(script), expected, `${level.id}: scenetta ${script ? 'inattesa' : 'mancante'}`);
  }
  assert.equal(playable.length, 51, `tappe con scenetta: ${playable.length}`);
  for (const level of tutorial) assert.equal(versusScript(level), null, `${level.id}: lezione senza boss`);
});

test('tre battute nell’ordine amico, boss, eroe, con i nomi veri', () => {
  for (const level of playable) {
    const script = versusScript(level);
    // Nella zona 7 l'eroe è Stefano: la terza battuta è sua, non di Grisbino.
    const hero = level.hero || 'Grisbino';
    assert.deepEqual(script.beats.map((beat) => beat.who), ['friend', 'boss', hero === 'Grisbino' ? 'grisbino' : 'hero'], level.id);
    assert.equal(script.beats[0].name, level.friends[0].name, `${level.id}: nome dell'amico`);
    assert.equal(script.beats[1].name, level.boss.name, `${level.id}: nome del boss`);
    assert.equal(script.beats[2].name, hero, `${level.id}: nome dell'eroe`);
    assert.deepEqual(script.beats.map((beat) => beat.shot), ['friend', 'boss', 'hero'], level.id);
    assert.equal(script.bossKind, level.boss.kind);
  }
});

test('i testi sono brevi, senza segnaposto e senza ripetizioni nella stessa scena', () => {
  for (const level of playable) {
    const script = versusScript(level);
    const texts = script.beats.map((beat) => beat.text);
    for (const text of texts) {
      assert.ok(text.length >= 25 && text.length <= 120, `${level.id}: battuta di ${text.length} caratteri`);
      assert.ok(!text.includes('{') && !text.includes('}'), `${level.id}: segnaposto non sostituito`);
      assert.ok(!text.includes('undefined'), `${level.id}: nome mancante`);
      assert.ok(!text.includes('  '), `${level.id}: doppio spazio`);
    }
    assert.equal(new Set(texts).size, texts.length, `${level.id}: due battute identiche`);
  }
});

test('nessuna battuta è riciclata: 153 righe, 153 diverse', () => {
  const norm = (text) => text.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const seen = new Map();
  const all = [];
  for (const level of playable) {
    for (const beat of versusScript(level).beats) {
      const key = norm(beat.text);
      assert.ok(!seen.has(key), `${level.id}/${beat.who}: stessa battuta di ${seen.get(key)}`);
      seen.set(key, `${level.id}/${beat.who}`);
      all.push(key);
    }
  }
  assert.equal(all.length, 153);
  assert.equal(new Set(all).size, 153);
  // Anche a distanza di tappe, due boss diversi non dicono la stessa cosa.
  const taunts = playable.map((level) => norm(versusScript(level).beats[1].text));
  assert.equal(new Set(taunts).size, playable.length);
  const retorts = playable.map((level) => norm(versusScript(level).beats[2].text));
  assert.equal(new Set(retorts).size, playable.length);
});

test('ogni tappa con scenetta ha le sue righe, agganciate al proprio livello', () => {
  const ids = playable.map((level) => level.id).sort();
  assert.deepEqual(Object.keys(LEVEL_LINES).sort(), ids, 'righe mancanti o in più');
  const norm = (text) => text.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const lore = new Set([
    'gabbia', 'basso', 'stivali', 'turbo', 'portale', 'amici', 'amico', 'fette', 'sogni', 'sogno',
    'segnale', 'vento', 'isole', 'crollano', 'ghiaccio', 'marte', 'benaco', 'saloon', 'ring',
    'monastero', 'via', 'culto', 'antenna', 'badile', 'server', 'pista', 'pizzeria', 'torta', 'libro',
  ]);
  for (const level of playable) {
    const script = versusScript(level);
    const words = new Set(script.beats
      .flatMap((beat) => norm(beat.text).split(' '))
      .filter((word) => word.length >= 4));
    const own = new Set(norm([
      level.name, level.sub, level.intro, level.ruleName || '', level.boss.name,
      level.friends[0].name, level.friends[0].title,
    ].join(' ')).split(' ').filter((word) => word.length >= 4));
    const linked = [...words].some((word) => own.has(word) || lore.has(word));
    assert.ok(linked, `${level.id}: le battute non parlano del livello`);
    // Il nome del boss e quello dell'amico sono quelli veri, non segnaposto.
    assert.ok(script.beats[1].text.length > 20 && script.beats[0].text.length > 20, level.id);
  }
});

test('le battute di riserva coprono tutti i tipi di boss usati e non copiano le tappe', () => {
  const used = [...new Set(withBoss.map((level) => level.boss.kind))].sort();
  for (const kind of used) assert.ok(BOSS_KINDS.includes(kind), `tipo senza battute: ${kind}`);
  assert.ok(BOSS_KINDS.length >= used.length);
  const norm = (text) => text.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const own = new Set(Object.values(LEVEL_LINES)
    .flatMap((lines) => [norm(lines.friend), norm(lines.taunt), norm(lines.retort)]));
  const kindLines = Object.values(KIND_LINES).flatMap((lines) => [norm(lines.taunt), norm(lines.retort)]);
  assert.equal(new Set(kindLines).size, kindLines.length, 'battute di riserva ripetute');
  for (const line of kindLines) assert.ok(!own.has(line), `battuta di riserva già usata in una tappa: ${line}`);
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

test('la stessa tappa dà sempre le stesse righe: nessun testo casuale', () => {
  const level = playable[7];
  const first = versusScript(level);
  const again = versusScript(level);
  assert.deepEqual(again.beats.map((beat) => beat.text), first.beats.map((beat) => beat.text));
  const friends = playable.map((levelWithVersus) => versusScript(levelWithVersus).beats[0].text);
  assert.equal(new Set(friends).size, playable.length, 'battute dell’amico ripetute');
});

test('la durata segue la lunghezza della riga, tra un minimo e un massimo', () => {
  for (const level of playable) {
    const script = versusScript(level);
    assert.equal(script.vsSeconds, VS_SECONDS);
    let total = VS_SECONDS;
    for (const beat of script.beats) {
      const expected = Math.min(LINE_MAX_SECONDS, Math.max(LINE_SECONDS, Math.round((beat.text.length / 30) * 10) / 10));
      assert.equal(beat.seconds, expected, `${level.id}/${beat.who}: ${beat.seconds}s per ${beat.text.length} caratteri`);
      assert.ok(beat.seconds >= LINE_SECONDS && beat.seconds <= LINE_MAX_SECONDS, `${level.id}: durata fuori scala`);
      total += beat.seconds;
    }
    assert.ok(Math.abs(script.seconds - total) < 1e-9, `${level.id}: durata totale`);
    assert.ok(script.seconds > 6 && script.seconds < 11, `${level.id}: scenetta di ${script.seconds}s`);
  }
});

test('versusAt attraversa le battute, poi il VS, poi chiude', () => {
  const script = versusScript(playable[0]);
  assert.equal(versusAt(null, 1).phase, 'done');
  const first = versusAt(script, 0);
  assert.equal(first.phase, 'line'); assert.equal(first.index, 0); assert.equal(first.shot, 'friend');
  const firstBeat = script.beats[0].seconds, secondBeat = script.beats[1].seconds;
  const second = versusAt(script, firstBeat + 0.05);
  assert.equal(second.index, 1); assert.equal(second.shot, 'boss');
  const third = versusAt(script, firstBeat + secondBeat + 0.05);
  assert.equal(third.index, 2); assert.equal(third.shot, 'hero');
  const vs = versusAt(script, script.beats.reduce((sum, beat) => sum + beat.seconds, 0) + 0.05);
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
  // Nessuna inquadratura è un fondale fermo: due tempi diversi, due posizioni.
  for (const shot of VERSUS_SHOTS) {
    const a = shotCamera(shot, subject, 0, 0);
    const b = shotCamera(shot, subject, 0, 1.2);
    const moved = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
    assert.ok(moved > 0.05, `${shot}: camera immobile (${moved})`);
  }
});

test('la ripresa aerea sta alta e larga sulla mappa', () => {
  const subject = { x: 10, y: 1, z: -4 };
  const aerial = shotCamera('aerial', subject, 0, 0);
  assert.ok(aerial.distance >= 18, `aerea troppo vicina: ${aerial.distance}`);
  assert.ok(aerial.position.y - subject.y >= 12, `aerea troppo bassa: ${aerial.position.y}`);
  // Guarda la mappa, non l'orizzonte: il punto inquadrato è il suolo.
  assert.ok(aerial.look.y <= subject.y + 1, `aerea non guarda in basso: ${aerial.look.y}`);
  const sweep = shotCamera('sweep', subject, 0, 0);
  assert.ok(sweep.distance < aerial.distance, 'la carrellata deve stare più vicina della aerea');
});

test('un’inquadratura sconosciuta non manda la camera a NaN', () => {
  const cam = shotCamera('boh', { x: 0, y: 0, z: 0 }, Number.NaN, Number.NaN);
  assert.ok(Number.isFinite(cam.position.x) && Number.isFinite(cam.position.z));
  assert.ok(Number.isFinite(cam.look.y));
});
