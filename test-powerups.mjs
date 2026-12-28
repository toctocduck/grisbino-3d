import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import {
  POWERUPS, POWERUP_IDS, POWERUP_MAX_CHARGES, MINIGAME_POWERUP,
  normalizePowers, emptyActive, chargesForWin, awardPower, activatePower,
  tickPowerups, effectState, powerupHud, unlockedCount,
} from './src/powerups.js';
import { normalizeProgress } from './src/progression.js';
import { Player } from './src/player.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));
const fresh = () => normalizeProgress(null);
const makeWorld = () => ({ start: new THREE.Vector3(0, 0, 0), boxes: [], killY: -20 });
const makeInput = ({ jump = false, move = { x: 0, y: 1 } } = {}) => ({
  movement: () => move,
  hit: (...codes) => jump && codes.includes('Space'),
  down: () => false,
});

test('i tre poteri coprono i tre tipi di minigioco con tasti e durate distinti', () => {
  assert.deepEqual(POWERUP_IDS, ['scudo', 'fette', 'vento']);
  assert.deepEqual(Object.keys(MINIGAME_POWERUP).sort(), ['air', 'bomb', 'quick']);
  assert.equal(MINIGAME_POWERUP.quick, 'scudo');
  assert.equal(MINIGAME_POWERUP.bomb, 'fette');
  assert.equal(MINIGAME_POWERUP.air, 'vento');
  for (const id of POWERUP_IDS) {
    const def = POWERUPS[id];
    assert.equal(def.id, id);
    assert.ok(def.duration > 0 && def.duration <= 30, `${id}: durata fuori scala`);
    assert.equal(def.key, `Digit${def.keyLabel}`);
    assert.ok(def.line.length <= 120, `${id}: riga troppo lunga`);
    assert.ok(['quick', 'bomb', 'air'].includes(def.minigame));
  }
  assert.equal(new Set(POWERUP_IDS.map((id) => POWERUPS[id].key)).size, 3);
  assert.equal(new Set(POWERUP_IDS.map((id) => POWERUPS[id].pad)).size, 3);
});

test('un salvataggio vecchio parte senza poteri e le cariche restano nei limiti', () => {
  assert.deepEqual(normalizePowers(null), {
    scudo: { unlocked: false, charges: 0 },
    fette: { unlocked: false, charges: 0 },
    vento: { unlocked: false, charges: 0 },
  });
  assert.deepEqual(normalizePowers([]).scudo, { unlocked: false, charges: 0 });
  const capped = normalizePowers({ scudo: { unlocked: true, charges: 99 }, vento: { charges: -4 } });
  assert.deepEqual(capped.scudo, { unlocked: true, charges: POWERUP_MAX_CHARGES });
  assert.deepEqual(capped.vento, { unlocked: false, charges: 0 });
  assert.equal(normalizeProgress({ powers: { fette: { unlocked: true, charges: 9 } } }).powers.fette.charges, POWERUP_MAX_CHARGES);
});

test('la vittoria sblocca il potere del minigioco e accumula cariche fino al tetto', () => {
  const progress = fresh();
  assert.equal(unlockedCount(progress), 0);
  const first = awardPower(progress, 'quick', 1);
  assert.equal(first.first, true);
  assert.equal(first.gained, 1);
  assert.equal(first.charges, 1);
  assert.equal(unlockedCount(progress), 1);
  const second = awardPower(progress, 'quick', 1);
  assert.equal(second.first, false);
  assert.equal(second.gained, 1);
  assert.equal(second.charges, 2);
  while (progress.powers.scudo.charges < POWERUP_MAX_CHARGES) awardPower(progress, 'quick', 1);
  const full = awardPower(progress, 'quick', 1);
  assert.equal(full.gained, 0);
  assert.equal(full.charges, POWERUP_MAX_CHARGES);
  assert.equal(progress.powers.fette.unlocked, false, 'un tipo non sblocca i poteri degli altri');
  assert.equal(awardPower(progress, 'sconosciuto', 1), null);
});

test('vincere una porta di livello alto vale più cariche', () => {
  assert.equal(chargesForWin(1), 1);
  assert.equal(chargesForWin(3), 1);
  assert.equal(chargesForWin(4), 2);
  assert.equal(chargesForWin(6), 2);
  assert.equal(chargesForWin(7), 3);
  assert.equal(chargesForWin(10), 3);
  assert.equal(chargesForWin(undefined), 1);
  assert.equal(chargesForWin(NaN), 1);
  assert.equal(chargesForWin(0), 1);
});

test('attivare consuma una carica, accende un solo potere e rifiuta il resto', () => {
  const progress = fresh();
  awardPower(progress, 'quick', 4); // 2 cariche di scudo
  const locked = activatePower(progress, 'vento', emptyActive());
  assert.equal(locked.ok, false);
  assert.match(locked.reason, /Volo radente/);
  assert.equal(progress.powers.fette.charges, 0, 'un rifiuto non consuma cariche');

  const first = activatePower(progress, 'scudo', emptyActive());
  assert.equal(first.ok, true);
  assert.equal(first.duration, POWERUPS.scudo.duration);
  assert.equal(first.remaining, 1);
  assert.equal(first.active.scudo, POWERUPS.scudo.duration);
  assert.equal(first.active.vento, 0);
  assert.equal(progress.powers.scudo.charges, 1);

  const again = activatePower(progress, 'scudo', first.active);
  assert.equal(again.ok, false);
  assert.match(again.reason, /già attivo/);
  assert.equal(progress.powers.scudo.charges, 1, 'non si paga due volte lo stesso potere');

  const second = activatePower(progress, 'scudo', emptyActive());
  assert.equal(second.ok, true);
  assert.equal(second.remaining, 0);
  const empty = activatePower(progress, 'scudo', emptyActive());
  assert.equal(empty.ok, false);
  assert.match(empty.reason, /Nessuna carica/);
  assert.equal(activatePower(progress, 'inesistente', emptyActive()).ok, false);
  assert.equal(activatePower(null, 'scudo', emptyActive()).ok, false);
});

test('i cronometri scendono, scadono una volta sola e non vanno sotto zero', () => {
  let state = tickPowerups({ scudo: 12, vento: 2 }, 5);
  assert.equal(state.active.scudo, 7);
  assert.equal(state.active.vento, 0);
  assert.deepEqual(state.expired, ['vento']);
  assert.equal(state.active.fette, 0);

  state = tickPowerups(state.active, 8);
  assert.equal(state.active.scudo, 0);
  assert.deepEqual(state.expired, ['scudo']);
  assert.deepEqual(tickPowerups(emptyActive(), 1).expired, []);
  assert.deepEqual(tickPowerups({ scudo: 3 }, 0).active.scudo, 3);
  assert.deepEqual(tickPowerups({ scudo: 3 }, -4).active.scudo, 3);
  assert.deepEqual(tickPowerups({ scudo: 0.4 }, 0.5).expired, ['scudo']);
  assert.equal(tickPowerups(undefined, 1).active.scudo, 0);
});

test('gli effetti accesi corrispondono ai poteri attivi', () => {
  assert.deepEqual(effectState(emptyActive()), { speed: 1, jump: 1, shield: false, infiniteAmmo: false });
  const vento = effectState({ vento: 9 });
  assert.ok(vento.speed > 1.4 && vento.speed < 1.6);
  assert.ok(vento.jump > 1.1);
  assert.equal(vento.shield, false);
  assert.equal(effectState({ scudo: 1 }).shield, true);
  assert.equal(effectState({ scudo: 1 }).speed, 1);
  assert.equal(effectState({ fette: 1 }).infiniteAmmo, true);
  assert.equal(effectState({ fette: 1 }).shield, false);
  assert.deepEqual(effectState(null), { speed: 1, jump: 1, shield: false, infiniteAmmo: false });
});

test('l’HUD elenca i poteri sbloccati con cariche, secondi residui e tasto', () => {
  const progress = fresh();
  const hud = powerupHud(progress, emptyActive());
  assert.equal(hud.length, 3);
  assert.ok(hud.every((row) => row.unlocked === false && row.charges === 0 && row.label.includes('nessuna carica')));
  awardPower(progress, 'quick', 1);
  const ready = powerupHud(progress, emptyActive()).find((row) => row.id === 'scudo');
  assert.equal(ready.unlocked, true);
  assert.equal(ready.label, 'Scudo di mozzarella: 1 carica, tasto 1');
  const active = powerupHud(progress, { scudo: 4.2 }).find((row) => row.id === 'scudo');
  assert.equal(active.remaining, 4.2);
  assert.equal(active.label, 'Scudo di mozzarella attivo: 5 secondi');
  awardPower(progress, 'quick', 1);
  assert.equal(powerupHud(progress, emptyActive()).find((row) => row.id === 'scudo').label, 'Scudo di mozzarella: 2 cariche, tasto 1');
});

test('il giocatore potenziato si muove più veloce e salta più in alto', () => {
  const base = new Player(makeWorld());
  const boosted = new Player(makeWorld());
  boosted.boost.speed = effectState({ vento: 5 }).speed;
  boosted.boost.jump = effectState({ vento: 5 }).jump;
  base.update(0.2, makeInput(), 0);
  boosted.update(0.2, makeInput(), 0);
  assert.ok(boosted.v.z > base.v.z * 1.3, `atteso un aumento netto, ${boosted.v.z} contro ${base.v.z}`);

  const plain = new Player(makeWorld());
  const fast = new Player(makeWorld());
  fast.boost.jump = effectState({ vento: 5 }).jump;
  plain.update(1 / 60, makeInput({ jump: true }), 0);
  fast.update(1 / 60, makeInput({ jump: true }), 0);
  assert.ok(fast.v.y > plain.v.y, 'il salto potenziato parte più in alto');
  assert.equal(new Player(makeWorld()).boost.speed, 1, 'senza poteri i moltiplicatori sono neutri');
});

test('lo scudo assorbe il colpo senza togliere cuori e senza spinta', () => {
  const blocks = [];
  const player = new Player(makeWorld(), { onShield: (x, z) => blocks.push([x, z]) });
  player.shielded = true;
  assert.equal(player.hurt(2, 3), false);
  assert.equal(player.health, player.healthMax);
  assert.equal(player.hp, player.hpMax);
  assert.deepEqual(player.v, new THREE.Vector3(0, 0, 0));
  assert.deepEqual(blocks, [[2, 3]]);
  player.shielded = false;
  player.invuln = 0;
  assert.equal(player.hurt(2, 3), true);
  assert.equal(player.health, player.healthMax - 1, 'il colpo toglie salute, non una vita');
  assert.equal(player.hp, player.hpMax);
  assert.equal(blocks.length, 1);
  player.invuln = 1;
  player.shielded = true;
  assert.equal(player.hurt(0, 0), false, 'lo scudo vale anche durante l’invulnerabilità');
  assert.equal(blocks.length, 2);
});

test('main, HUD e comandi collegano cariche, tasti e fine del potere', () => {
  const main = read('./src/main.js'), html = read('./index.html'), css = read('./src/style.css');
  const commands = read('./src/commands.js');
  const input = read('./src/input.js'), audio = read('./src/audio.js'), ui = read('./src/ui.js');
  assert.ok(main.includes('const power = result.won === true ? awardPower(progress, def.type, def.tier) : null;'));
  assert.ok(main.includes('const result = usePower(progress, id, g.activePowers, { training })'));
  assert.ok(main.includes('effectState(g.activePowers).infiniteAmmo'));
  assert.ok(main.includes("if (input.hit(POWERUPS[id].key)) tryActivatePower(id)"));
  assert.ok(main.includes('g.activePowers = emptyActive()'));
  assert.ok(main.includes('powerups: powerupHud(progress, g.activePowers)'));
  assert.ok(main.includes('slices: g.slices,'), 'il potere non tocca il contatore delle fette');
  assert.ok(main.includes('ammoInfinite: powers.infiniteAmmo || cheats.infiniteAmmo'), 'l’infinito sta nel contatore dei colpi');
  assert.ok(main.includes('onShield: api.shieldBlock'));
  assert.ok(ui.includes('setPowerups(state.powerups)'));
  assert.ok(ui.includes('this.onPower?.(power.id)'));
  assert.ok(ui.includes('hudIcon(power.icon'));
  assert.ok(html.includes('class="powerups hidden"'));
  assert.ok(commands.includes('poteri temporanei'));
  assert.ok(css.includes('#hud .powerups'));
  assert.ok(css.includes('grid-template-areas: "stats title" "extras title" "powers powers" "goal goal" "boss boss" "hint hint"'));
  assert.ok(input.includes("[4, 'Digit1']"));
  assert.ok(input.includes("[5, 'Digit2']"));
  assert.ok(input.includes("[6, 'Digit3']"));
  assert.ok(audio.includes("case 'powerup'"));
});

console.log(`\n${passed} test poteri superati.`);
