import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

import { World } from './src/world.js';
import { PHYSICS } from './src/player.js';
import { LEVELS, INTRO_LEVELS } from './src/levels.js';
import { normalizeProgress } from './src/progression.js';
import { canonicalProgress } from './src/savefile.js';
import {
  DAILY_ATTEMPTS, DAILY_ISLANDS, DAILY_TIME,
  dailyCode, parseDailyCode, dailyLabel, dailyTime, dailySeed, dailyDef, safeDailyDef,
  worldPlan, rectGap, jumpWindow, validatePlan, planDaily,
  normalizeDailyRecord, dailyRecordFor, recordDailyRun,
} from './src/daily.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

/** Costruisce la pista come fa main.js: mondo vero in una scena usa e getta. */
const probe = (def) => worldPlan(new World(new THREE.Scene(), def, { lowPower: true }));
const codeOf = (year, month, day) => `${year}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`;

/* ---------- data, seme, definizione ---------- */

test('la data diventa il codice della pista', () => {
  assert.equal(dailyCode(new Date(2026, 11, 23)), '20261223');
  assert.equal(dailyCode(new Date(2027, 0, 1)), '20270101');
  assert.deepEqual(parseDailyCode('20261223'), { year: 2026, month: 12, day: 23 });
  assert.equal(parseDailyCode('20240229')?.day, 29, 'il 29 febbraio esiste');
  assert.equal(parseDailyCode('20230229'), null, 'il 29 febbraio 2023 non esiste');
  assert.equal(parseDailyCode('2026-12-23'), null);
  assert.equal(parseDailyCode(null), null);
  assert.equal(dailyLabel('20261223'), '23 dicembre 2026');
  assert.equal(dailyLabel('20270101'), '1 gennaio 2027');
  assert.equal(dailyLabel('boh'), 'boh');
});

test('il seme della pista è lo stesso per tutti e cambia col tentativo', () => {
  const a = dailySeed('20261223', 0);
  const b = dailySeed('20261223', 0);
  assert.equal(a, b, 'il seme deve essere ripetibile');
  assert.notEqual(dailySeed('20261223', 0), dailySeed('20261223', 1), 'il tentativo cambia il seme');
  assert.notEqual(dailySeed('20261223', 0), dailySeed('20261224', 0), 'il giorno cambia il seme');
  assert.ok(Number.isInteger(a) && a > 0, 'il seme è un intero positivo');
});

test('la definizione della pista è ripetibile e completa', () => {
  const first = dailyDef('20261223', 0);
  const again = dailyDef('20261223', 0);
  assert.deepEqual(first, again, 'stessa data, stessa pista');
  assert.equal(first.daily, true);
  assert.equal(first.code, '20261223');
  assert.ok(first.name.includes('23 dicembre 2026'));
  assert.ok(first.islands >= DAILY_ISLANDS.min && first.islands <= DAILY_ISLANDS.max);
  for (const key of ['sky', 'fog', 'grass', 'earth', 'props', 'landmarks', 'atmosphere', 'traps', 'music', 'rules']) {
    assert.ok(first[key] !== undefined, `manca ${key}`);
  }
  assert.ok(Array.isArray(first.sky) && first.sky.length === 2);
  assert.ok(first.props.length > 0, 'senza prop il decoratore non ha niente da mettere');
  assert.deepEqual(first.friends, [], 'nella corsa non ci sono amici da liberare');
  assert.equal(first.boss, undefined, 'nella corsa non c’è boss');
  const other = dailyDef('20261224', 0);
  assert.notEqual(other.seed, first.seed, 'giorni diversi, semi diversi');
});

test('la pista di riserva è dritta e senza isole da saltare', () => {
  const safe = safeDailyDef('20261223');
  assert.equal(safe.islands, 0);
  assert.equal(safe.code, '20261223');
  const plan = probe(safe);
  assert.equal(plan.islands.length, 1, 'solo il pianale di partenza');
  assert.ok(plan.arena, 'l’arena c’è sempre');
  const report = validatePlan(plan, { rules: safe.rules, timeRange: false });
  assert.equal(report.ok, true, `la riserva deve essere percorribile: ${report.reasons.join(' ')}`);
});

/* ---------- fisica ---------- */

test('la finestra di salto usa le costanti vere del giocatore', () => {
  assert.equal(PHYSICS.speed, 8);
  assert.equal(PHYSICS.jump, 11);
  assert.equal(PHYSICS.gravity, 28);
  const single = jumpWindow(0, PHYSICS, { doubleJump: false });
  assert.ok(Math.abs(single.maxHeight - 11 * 11 / 56) < 1e-9, 'altezza del salto singolo');
  assert.ok(Math.abs(single.airtime - 2 * 11 / 28) < 1e-9, 'tempo di volo a stessa quota');
  assert.ok(Math.abs(single.reach - 8 * 2 * 11 / 28) < 1e-9, 'portata del salto singolo');
  const double = jumpWindow(0, PHYSICS, { doubleJump: true });
  assert.ok(double.maxHeight > single.maxHeight, 'il doppio salto arriva più in alto');
  assert.ok(double.reach > single.reach, 'e più lontano');
  const near = jumpWindow(1.6, PHYSICS, { doubleJump: true });
  assert.ok(near.reach > 4.7, 'un salto da 1,6 m di dislivello copre i vuoti del generatore');
  assert.equal(jumpWindow(0.6, { speed: 8, jump: 1, gravity: 28 }).impossible, true, 'salto troppo basso');
});

test('la distanza fra due piattaforme è il vuoto da saltare, non la distanza fra i centri', () => {
  const a = { x: 0, z: 0, w: 10, d: 10 };
  const b = { x: 14, z: 0, w: 10, d: 10 };
  assert.ok(Math.abs(rectGap(a, b) - 4) < 1e-9);
  assert.equal(rectGap(a, { x: 0, z: 0, w: 10, d: 10 }), 0, 'due piattaforme sovrapposte non hanno vuoto');
  const diag = rectGap(a, { x: 13, z: 13, w: 10, d: 10 });
  assert.ok(Math.abs(diag - Math.hypot(3, 3)) < 1e-9, 'il vuoto in diagonale si misura in diagonale');
});

/* ---------- validatore ---------- */

test('il validatore rifiuta un salto troppo lungo e uno troppo alto', () => {
  const base = { x: 0, y: 0, z: 0, w: 10, d: 10 };
  const arena = { x: 0, y: 0, z: 0, w: 10, d: 10 };
  const far = validatePlan({ islands: [base, { ...base, x: 60 }], arena }, { timeRange: false });
  assert.equal(far.ok, false);
  assert.ok(far.reasons.some((line) => line.includes('vuoto')), `motivo atteso sul vuoto: ${far.reasons.join(' ')}`);
  const high = validatePlan({ islands: [base, { ...base, x: 8, y: 9 }], arena }, { timeRange: false });
  assert.equal(high.ok, false);
  assert.ok(high.reasons.some((line) => line.includes('dislivello')), `motivo atteso sul dislivello: ${high.reasons.join(' ')}`);
  const noArena = validatePlan({ islands: [base] }, { timeRange: false });
  assert.equal(noArena.ok, false);
  assert.ok(noArena.reasons.some((line) => line.includes('arena')));
});

test('il validatore accetta una pista normale e ne misura la durata', () => {
  const chain = [{ x: 0, y: 0, z: 0, w: 16, d: 16 }];
  for (let i = 1; i <= 8; i++) chain.push({ x: i * 11, y: (i % 3) * 0.9, z: 0, w: 8, d: 8 });
  const arena = { x: 9 * 11, y: 0, z: 0, w: 24, d: 24 };
  const report = validatePlan({ islands: chain, arena }, {});
  assert.equal(report.ok, true, `pista normale rifiutata: ${report.reasons.join(' ')}`);
  assert.equal(report.hops, 9, 'otto isole più l’arena');
  assert.ok(report.seconds > 0);
  assert.ok(report.worst > 0 && report.slack !== null);
});

/* ---------- pianificatore ---------- */

test('la pista del giorno passa il validatore e non ripiega', () => {
  for (const code of ['20261223', '20260101', '20260615', '20261031']) {
    const planned = planDaily({ code, probe });
    assert.equal(planned.valid, true, `pista non valida per ${code}: ${planned.report.reasons.join(' ')}`);
    assert.equal(planned.fallback, false, `ripiego inutile per ${code}`);
    assert.equal(planned.def.code, code);
    assert.equal(planned.report.ok, true);
    assert.equal(planned.report.reasons.length, 0);
    assert.ok(planned.attempt < DAILY_ATTEMPTS);
    assert.ok(planned.report.hops >= 3);
  }
});

test('la ricerca è ripetibile: stessi tentativi, stessa pista, stesso piano', () => {
  const first = planDaily({ code: '20261223', probe });
  const second = planDaily({ code: '20261223', probe });
  assert.equal(first.attempt, second.attempt);
  assert.deepEqual(first.def, second.def);
  assert.deepEqual(first.plan, second.plan);
  assert.deepEqual(first.report, second.report);
});

test('se il primo candidato è impossibile si passa al secondo', () => {
  let calls = 0;
  const picky = (def) => {
    calls += 1;
    const plan = probe(def);
    if (calls === 1) return { islands: [{ x: 0, y: 0, z: 0, w: 10, d: 10 }], arena: { x: 90, y: 0, z: 0, w: 10, d: 10 } };
    return plan;
  };
  const planned = planDaily({ code: '20261223', probe: picky });
  assert.equal(planned.attempt, 1, 'il primo candidato era impossibile');
  assert.equal(planned.valid, true);
  assert.equal(planned.rejected.length, 1);
  assert.ok(planned.rejected[0].reasons.length > 0);
});

test('quando nessun candidato passa resta la pista di riserva, percorribile', () => {
  const planned = planDaily({
    code: '20261223',
    probe: (def) => (def.islands >= DAILY_ISLANDS.min
      ? { islands: [{ x: 0, y: 0, z: 0, w: 10, d: 10 }], arena: { x: 99, y: 0, z: 0, w: 10, d: 10 } }
      : probe(def)),
  });
  assert.equal(planned.fallback, true);
  assert.equal(planned.attempt, -1);
  assert.equal(planned.rejected.length, DAILY_ATTEMPTS);
  assert.equal(planned.valid, true, `la riserva deve restare giocabile: ${planned.report.reasons.join(' ')}`);
  assert.equal(planned.def.islands, 0);
});

test('sessanta giorni di fila: nessuna pista impossibile e nessun ripiego', () => {
  let fallback = 0;
  let worstAttempt = 0;
  const lengths = [];
  for (let day = 0; day < 60; day++) {
    const date = new Date(2027, 2, 1 + day);
    const code = codeOf(date.getFullYear(), date.getMonth() + 1, date.getDate());
    const planned = planDaily({ code, probe });
    assert.equal(planned.valid, true, `${code}: ${planned.report.reasons.join(' ')}`);
    if (planned.fallback) fallback += 1;
    worstAttempt = Math.max(worstAttempt, planned.attempt);
    lengths.push(planned.report.seconds);
  }
  assert.equal(fallback, 0, 'nessun giorno deve finire in riserva');
  assert.ok(worstAttempt < 8, `troppi tentativi bruciati: ${worstAttempt}`);
  const min = Math.min(...lengths);
  const max = Math.max(...lengths);
  assert.ok(min >= DAILY_TIME.min, `pista troppo corta: ${min}`);
  assert.ok(max <= DAILY_TIME.max, `pista troppo lunga: ${max}`);
});

test('le tappe vere del gioco passano il validatore sui salti', () => {
  const skipping = [];
  for (const def of [...INTRO_LEVELS, ...LEVELS]) {
    const report = validatePlan(probe(def), { rules: def.rules || {} });
    for (const reason of report.reasons) {
      if (!reason.includes('troppo corta') && !reason.includes('troppo lunga')) {
        skipping.push(`${def.id}: ${reason}`);
      }
    }
  }
  assert.deepEqual(skipping, [], `il validatore rifiuta salti che il gioco spedisce: ${skipping.slice(0, 3).join(' | ')}`);
});

test('il piano estratto dal mondo è la catena principale, senza rami', () => {
  const def = LEVELS.find((level) => level.id === 'carpaneto-1');
  assert.ok(def, 'serve una tappa con rami laterali');
  const world = new World(new THREE.Scene(), def, { lowPower: true });
  assert.ok(world.platforms.some((platform) => platform.role === 'branch'), 'la tappa ha davvero rami');
  const plan = worldPlan(world);
  assert.ok(plan.islands.every((island) => island.role !== 'branch'), 'i rami non entrano nella catena');
  assert.equal(plan.arena.role, 'arena');
  assert.ok(Math.abs(plan.start.y - 0.05) < 0.06, 'la partenza è il pianale iniziale');
  const gaps = plan.islands.slice(1).map((island, index) => rectGap(plan.islands[index], island));
  assert.ok(Math.max(...gaps) < 12, `catena con un buco assurdo: ${Math.max(...gaps)}`);
});

/* ---------- record ---------- */

test('il record della corsa vale solo per il suo giorno', () => {
  const record = normalizeDailyRecord({ code: '20261223', best: 91.4, runs: 3 });
  assert.deepEqual(record, { code: '20261223', best: 91.4, runs: 3 });
  assert.deepEqual(dailyRecordFor(record, '20261223'), record);
  assert.deepEqual(dailyRecordFor(record, '20261224'), { code: '20261224', best: 0, runs: 0 });
  assert.deepEqual(normalizeDailyRecord(null), { code: '', best: 0, runs: 0 });
  assert.equal(normalizeDailyRecord({ code: 'boh' }).code, '', 'codice non valido: si scarta');
  assert.equal(normalizeDailyRecord({ best: -5 }).best, 0);
  assert.equal(normalizeDailyRecord({ runs: 1e9 }).runs, 99999);
});

test('una corsa finita conta il tentativo e tiene il tempo migliore', () => {
  const first = recordDailyRun(null, '20261223', 88.3);
  assert.deepEqual(first, { code: '20261223', best: 88.3, runs: 1 });
  const better = recordDailyRun(first, '20261223', 74.1);
  assert.deepEqual(better, { code: '20261223', best: 74.1, runs: 2 });
  const worse = recordDailyRun(better, '20261223', 91);
  assert.deepEqual(worse, { code: '20261223', best: 74.1, runs: 3 }, 'un giro lento non cancella il record');
  const failed = recordDailyRun(worse, '20261223', 20, { done: false });
  assert.deepEqual(failed, { code: '20261223', best: 74.1, runs: 4 }, 'una corsa persa non entra in classifica');
  const tomorrow = recordDailyRun(failed, '20261224', 65);
  assert.deepEqual(tomorrow, { code: '20261224', best: 65, runs: 1 }, 'cambio giorno, record azzerato');
});

test('il salvataggio conserva il record della corsa e lo ripulisce', () => {
  const progress = normalizeProgress({ daily: { code: '20261223', best: 74.1, runs: 4 } });
  assert.deepEqual(progress.daily, { code: '20261223', best: 74.1, runs: 4 });
  const saved = canonicalProgress(progress);
  assert.deepEqual(saved.daily, { code: '20261223', best: 74.1, runs: 4 });
  const dirty = normalizeProgress({ daily: { code: 'x', best: 'boh', runs: -3 } });
  assert.deepEqual(dirty.daily, { code: '', best: 0, runs: 0 });
  assert.deepEqual(normalizeProgress({}).daily, { code: '', best: 0, runs: 0 }, 'salvataggi vecchi senza corsa');
});

test('il tempo si legge in minuti e decimi', () => {
  assert.equal(dailyTime(0), '0:00,0');
  assert.equal(dailyTime(83.45), '1:23,5');
  assert.equal(dailyTime(-4), '0:00,0');
  assert.equal(dailyTime(600), '10:00,0');
});

/* ---------- innesto nel gioco ---------- */

test('il gioco conosce la modalità, il pulsante e il pannello', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes("import { dailyCode, dailyLabel, dailyTime, dailyRecordFor, planDaily, recordDailyRun, worldPlan } from './daily.js';"), 'main.js non importa la corsa');
  assert.ok(main.includes('function startDaily()'), 'manca l’ingresso nella corsa');
  assert.ok(main.includes('function stepDaily(dt)'), 'manca il fotogramma della corsa');
  assert.ok(main.includes('function finishDaily(win, reason = \'\')'), 'manca la fine della corsa');
  assert.ok(main.includes("g.mode = 'daily'"), 'la modalità non viene mai accesa');
  assert.ok(main.includes("g.mode === 'daily' ? stepDaily : step"), 'il ciclo non chiama la corsa');
  assert.ok(main.includes("if (g.mode === 'daily') return g.dailyDef?.music;"), 'la corsa non ha la sua musica');
  assert.ok(main.includes("document.getElementById('btn-daily')?.addEventListener('click', () => launchDaily());"), 'il pulsante non parte');
  // Il pulsante passa dal caricamento: `launchDaily` è il giro con la barra.
  assert.ok(main.includes('function launchDaily()'), 'manca il caricamento della corsa');
  assert.ok(main.includes('finishDaily(true)'), 'il traguardo non chiude la corsa');
  assert.ok(main.includes('finishDaily(false'), 'la morte non chiude la corsa');
  const html = read('./index.html');
  assert.ok(html.includes('id="btn-daily"'), 'manca il pulsante nella home');
  assert.ok(html.includes('id="daily-note"'), 'manca la riga del record sul pulsante');
  const ui = read('./src/ui.js');
  assert.ok(ui.includes('renderDaily(result = {}, onRetry, onMenu)'), 'manca il pannello di fine corsa');
  assert.ok(ui.includes("import { dailyCode, dailyLabel, dailyTime, dailyRecordFor } from './daily.js';"), 'ui.js non conosce la corsa');
  assert.ok(ui.includes('friendsHidden === true'), 'il contatore amici non si può nascondere');
  const progression = read('./src/progression.js');
  assert.ok(progression.includes('daily: normalizeDailyRecord(value.daily)'), 'il progresso non normalizza la corsa');
  const savefile = read('./src/savefile.js');
  assert.ok(savefile.includes('daily: normalizeDailyRecord(normalized.daily)'), 'il salvataggio non conserva la corsa');
  assert.ok(savefile.includes('Record della corsa illeggibile.'), 'il salvataggio non controlla la corsa');
  const css = read('./src/style.css');
  assert.ok(css.includes('.hub-item-daily'), 'manca lo stile del pulsante');
  const pkg = JSON.parse(read('./package.json'));
  assert.ok(pkg.scripts.test.includes('test-daily.mjs'), 'la corsa non entra nei test');
});

console.log(`\n${passed} test sulla corsa del giorno superati.`);
