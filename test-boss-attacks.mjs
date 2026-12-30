// Attacchi dei boss per tipo: la tabella di src/boss-attacks.js e la macchina a
// stati di src/entities.js. Qui si simula senza GPU: si fa girare il boss per
// qualche secondo con un giocatore finto e si controlla che il colpo arrivi
// davvero, che sia quello del suo tipo e che si veda arrivare.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import { LEVELS, INTRO_LEVELS } from './src/levels.js';
import { World } from './src/world.js';
import { Boss, BossShot, withinArc } from './src/entities.js';
import {
  BOSS_ATTACK_TYPES, BOSS_KINDS, bossKit, attackOfType, attackNames, normalizeAttack,
} from './src/boss-attacks.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));
const count = (text, needle) => text.split(needle).length - 1;
const BOSS_LEVEL = LEVELS.find((level) => level.bossMap === true && level.boss);

/** Un gioco finto ma coerente: mondo vero, giocatore e registrazioni finte. */
function makeGame({ distance = 4, kind = 'guard', hp = 6, freeze = false } = {}) {
  const scene = new THREE.Scene();
  const world = new World(scene, BOSS_LEVEL, {});
  const arena = world.arena;
  const g = {
    scene, world, kills: 0, gems: [], enemies: [], shots: [], allies: [],
    audio: { played: [], sfx(name) { this.played.push(name); } },
    fx: { bursts: 0, rings: 0, sweeps: 0, burst() { this.bursts++; }, ring() { this.rings++; }, sweep() { this.sweeps++; } },
    ui: { names: [], shakes: 0, setBoss(name) { this.names.push(name); }, shake() { this.shakes++; }, toast() {} },
    hintOnce() {}, onBossDefeated() {},
    player: {
      p: new THREE.Vector3(arena.x + distance, arena.y, arena.z),
      grounded: true, hurts: 0, invuln: 0,
      // Come nel gioco: dopo un colpo si è invulnerabili per un attimo, quindi
      // il conteggio dice quanti colpi arrivano, non quanti frame passano.
      // Registra anche quanto pesa il colpo: un attacco di boss deve passare 2,
      // il semplice contatto 1.
      powers: [],
      hurt(x, z, amount = 1) {
        if (this.invuln > 0) return false;
        this.invuln = 1.6; this.hurts++; this.powers.push(amount); return true;
      },
    },
  };
  const boss = new Boss(g, { kind, name: 'Prova', color: 0x3e6ab8, hp }, new THREE.Vector3(arena.x, arena.y, arena.z));
  // Con `freeze` il boss non insegue: così un colpo che arriva è per forza
  // quello dell'attacco, non il semplice contatto.
  if (freeze) boss.def = { ...boss.def, speed: 0 };
  g.boss = boss;
  return { g, boss, arena };
}

/** Gira boss e proiettili, senza toccare il resto del gioco. */
/** Distanza fra due punti: lo stub di three usato nei test non ha distanceTo. */
function gap(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }

function run(g, seconds, dt = 1 / 60) {
  const steps = Math.round(seconds / dt);
  g.peakShots = g.peakShots || 0;
  g.kindsSeen = g.kindsSeen || new Set();
  for (let i = 0; i < steps; i++) {
    if (g.player.invuln > 0) g.player.invuln -= dt;
    g.boss.update(dt, g);
    g.peakShots = Math.max(g.peakShots, g.shots.length);
    for (const shot of g.shots) g.kindsSeen.add(shot.kind);
    for (const shot of g.shots) shot.update(dt, g);
    g.shots = g.shots.filter((shot) => !shot.dead);
  }
}

test('ogni boss del gioco ha il repertorio del suo tipo, non quello di riserva', () => {
  const kinds = new Set();
  for (const level of [...LEVELS, ...INTRO_LEVELS]) if (level.boss?.kind) kinds.add(level.boss.kind);
  assert.ok(kinds.size >= 10, `trovati ${kinds.size} tipi di boss`);
  for (const kind of kinds) {
    const kit = bossKit(kind);
    assert.equal(kit.kind, kind, `${kind}: repertorio di riserva al posto del suo`);
    assert.ok(BOSS_KINDS.includes(kind), `${kind}: manca dalla tabella`);
  }
});

test('i repertori sono leggibili: due mosse almeno, avviso prima del colpo', () => {
  for (const kind of BOSS_KINDS) {
    const kit = bossKit(kind);
    assert.ok(kit.attacks.length >= 2, `${kind}: meno di due mosse`);
    const ids = kit.attacks.map((attack) => attack.id);
    assert.equal(new Set(ids).size, ids.length, `${kind}: mosse con lo stesso id`);
    for (const attack of kit.attacks) {
      assert.ok(BOSS_ATTACK_TYPES.includes(attack.type), `${kind}/${attack.id}: tipo sconosciuto`);
      assert.ok(attack.name && attack.name.length > 2, `${kind}/${attack.id}: mossa senza nome`);
      // L'avviso non è un lampo: sotto un quarto di secondo non si legge.
      assert.ok(attack.windup >= 0.25 && attack.windup <= 1.4, `${kind}/${attack.id}: avviso fuori scala`);
      assert.ok(attack.active > 0 && attack.active <= 1.6, `${kind}/${attack.id}: colpo fuori scala`);
      assert.ok(attack.recover >= 0.1 && attack.recover <= 1.5, `${kind}/${attack.id}: recupero fuori scala`);
      assert.ok(attack.windup + attack.active + attack.recover <= 3.6, `${kind}/${attack.id}: ciclo troppo lungo`);
    }
    assert.equal(attackNames(kind).length, kit.attacks.length);
  }
});

test('i tipi non fanno tutti la stessa cosa', () => {
  // Il coccodrillo resta quello di prima: carica e salta.
  const croc = bossKit('croc');
  assert.ok(attackOfType(croc, 'dash') && attackOfType(croc, 'jump'), 'il coccodrillo deve caricare e saltare');
  // La guardia ha il manganello, non il salto.
  const guard = bossKit('guard');
  assert.equal(guard.weapon, 'baton');
  assert.ok(attackOfType(guard, 'swing'), 'la guardia deve menare il manganello');
  assert.equal(attackOfType(guard, 'jump'), null, 'la guardia non salta più addosso');
  // Chi comanda il terreno e chi spara: ruoli diversi, non lo stesso boss.
  assert.equal(bossKit('tree').weapon, 'branch');
  assert.ok(attackOfType(bossKit('tree'), 'ground'), 'il barbalbero deve far uscire radici');
  assert.ok(attackOfType(bossKit('mantis'), 'swing'), 'la mantide deve menare la falce');
  assert.ok(attackOfType(bossKit('magnate'), 'lob') && attackOfType(bossKit('magnate'), 'volley'));
  assert.ok(attackOfType(bossKit('principal'), 'ground'));
  assert.ok(attackOfType(bossKit('spider'), 'volley'));
  // Un tipo mai visto ricade su salto e onda, come il vecchio boss generico.
  assert.deepEqual(attackNames('piovra-inventata'), ['Salto', 'Onda d’urto']);
  const rosters = new Set(BOSS_KINDS.map((kind) => bossKit(kind).attacks.map((attack) => attack.type).join('+')));
  assert.ok(rosters.size >= 8, `solo ${rosters.size} repertori diversi`);
});

test('l’arco del colpo guarda avanti e non dietro', () => {
  const origin = new THREE.Vector3(0, 0, 0);
  assert.equal(withinArc(origin, 0, 3, 1, new THREE.Vector3(0, 0, 2)), true);
  assert.equal(withinArc(origin, 0, 3, 1, new THREE.Vector3(0, 0, -2)), false);
  assert.equal(withinArc(origin, 0, 3, 1, new THREE.Vector3(0, 0, 9)), false);
  assert.equal(withinArc(origin, 0, 3, 1, new THREE.Vector3(0, 6, 2)), false);
});

test('il manganello sta in mano e accompagna il colpo', () => {
  const { g, boss } = makeGame({ kind: 'guard', distance: 2.5 });
  assert.ok(boss.weaponProp, 'la guardia deve avere qualcosa in mano');
  assert.equal(boss.kit.weapon, 'baton');
  // Prima della posa l'arma è a riposo.
  assert.ok(Math.abs(boss.weaponProp.rotation.z) < 0.05);
  let raised = 0, swung = 0;
  for (let i = 0; i < 60 * 6; i++) {
    boss.update(1 / 60, g);
    if (boss.state === 'windup' && boss.attack?.type === 'swing') raised = Math.min(raised, boss.weaponProp.rotation.z);
    if (boss.state === 'act' && boss.mode === 'swing') swung = Math.max(swung, boss.weaponProp.rotation.z);
  }
  assert.ok(raised < -0.6, `l'arma non si alza prima del colpo (${raised})`);
  assert.ok(swung > 0.5, `l'arma non scende nel colpo (${swung})`);
});

test('la posa annuncia la mossa, poi il colpo arriva', () => {
  const { g, boss } = makeGame({ kind: 'guard', distance: 2.6, freeze: true });
  run(g, 3.4);
  assert.ok(g.ui.names.some((name) => name.includes('·')), 'la barra del boss deve dire la mossa in arrivo');
  run(g, 2.6);
  assert.ok(g.player.hurts > 0, 'con il giocatore a due passi il manganello deve arrivare');
});

test('ogni tipo di attacco colpisce chi sta davanti', () => {
  // Boss fermo e giocatore alla distanza giusta: se arriva un colpo, è quello
  // dell'attacco. Ogni tipo ha la sua distanza, come nel gioco vero.
  const cases = {
    swing: ['guard', 2.5], dash: ['croc', 4], jump: ['croc', 4], ring: ['sindaca', 5],
    volley: ['magnate', 3.5], lob: ['magnate', 3.5], ground: ['tree', 3.5], burst: ['rapajoe', 2.2],
  };
  for (const [type, [kind, distance]] of Object.entries(cases)) {
    // L'onda si schiva saltando: per provarla il giocatore resta a terra.
    const { g } = makeGame({ kind, distance, freeze: true });
    run(g, 9);
    assert.ok(g.player.hurts > 0, `${kind}/${type}: il colpo non arriva mai al giocatore`);
  }
});

test('i proiettili sono del boss che li spara e i pericoli a terra si spengono', () => {
  const { g, boss } = makeGame({ kind: 'magnate', distance: 3 });
  run(g, 4);
  assert.ok(g.kindsSeen.has('shot'), 'il Magnate deve sparare qualcosa');
  assert.ok(g.peakShots >= 3, `il Magnate deve sparare un ventaglio (${g.peakShots})`);
  assert.ok(g.audio.played.includes('throw'), 'un proiettile che parte deve sentirsi');
  assert.ok(g.shots.every((shot) => shot instanceof BossShot));
  assert.ok(boss.kit.attacks.length >= 2);

  const ground = makeGame({ kind: 'tree', distance: 3 });
  run(ground.g, 3);
  assert.ok(ground.g.kindsSeen.has('ground'), 'il barbalbero deve piantare radici');
  // Un pericolo a terra vive l'avviso più la finestra del colpo, poi sparisce.
  run(ground.g, 3);
  assert.ok(ground.g.shots.filter((shot) => shot.kind === 'ground').length < 4, 'i pericoli restano per sempre');
});

test('il boss è colpibile mentre insegue, non mentre salta o carica il colpo', () => {
  const { g, boss } = makeGame({ kind: 'guard', distance: 8 });
  assert.equal(boss.state, 'chase');
  assert.equal(boss.hit(g, 'slap'), true, 'in inseguimento il boss si colpisce');
  assert.equal(boss.hp, 5);
  // Avanti fino alla posa: lì il colpo non entra, e non è una difesa a caso.
  for (let i = 0; i < 60 * 4 && boss.state !== 'windup'; i++) boss.update(1 / 60, g);
  assert.equal(boss.state, 'windup');
  assert.equal(boss.hit(g, 'slap'), false, 'durante la posa il boss è coperto');
  assert.equal(boss.hp, 5);
});

test('l’affinità vale anche sui boss: il doppio danno toglie due punti', () => {
  const { g, boss } = makeGame({ kind: 'guard', distance: 8 });
  const before = boss.hp;
  assert.equal(boss.hit(g, 'slap', 2), true);
  assert.equal(boss.hp, before - 2, 'il boss ignora il moltiplicatore del colpo');
  const { g: g2, boss: boss2 } = makeGame({ kind: 'guard', distance: 8 });
  assert.equal(boss2.hit(g2, 'slap', 1), true);
  assert.equal(boss2.hp, before - 1, 'senza affinità resta un punto');
});

test('un attacco impossibile viene riportato nei limiti', () => {
  const attack = normalizeAttack({ type: 'swing', windup: 9, active: -3, recover: 40, range: 99, arc: 12, speed: 0 });
  assert.equal(attack.windup, 1.4);
  assert.equal(attack.active, 0.05);
  assert.equal(attack.recover, 1.5);
  assert.equal(attack.range, 16);
  assert.ok(attack.arc <= Math.PI);
  assert.equal(attack.speed, 1);
  const ring = normalizeAttack({ type: 'ring', range: 12, speed: 4 });
  assert.ok(Math.abs(ring.active - 1.6) < 1e-9, 'un\'onda lenta deve durare quanto il suo viaggio');
});

test('main.js aggiorna e ripulisce anche i colpi dei boss', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes('shots: []'), 'il gioco deve nascere con la lista dei colpi');
  // Storia, ondate, gabbia e corsa tengono i colpi nei loro giri; la tappa in
  // più è level.js che li ripulisce al cambio di livello.
  assert.equal(count(main, "'shots']"), 5, 'ogni ciclo di aggiornamento deve includere i colpi');
  assert.ok(main.includes('g.shots = [];'), 'la partita a ondate deve azzerare i colpi');
  const entities = read('./src/entities.js');
  assert.ok(entities.includes("import { bossKit } from './boss-attacks.js';"));
  assert.equal(entities.includes("state === 'wave'"), false, 'la vecchia onda unica è rimasta');
  assert.ok(entities.includes('beginAttack(g, pl)'));
});

test('un attacco di boss pesa due punti, il contatto di passaggio uno', () => {
  const attack = makeGame({ kind: 'guard', distance: 2.5, freeze: true });
  run(attack.g, 9);
  assert.ok(attack.g.player.powers.length > 0, 'il manganello non ha mai colpito');
  assert.equal(Math.max(...attack.g.player.powers), 2, 'il colpo deve togliere due punti');
  // Il corpo del boss che ti viene addosso resta un urto da un punto.
  const bump = makeGame({ kind: 'guard', distance: 0.4, freeze: true });
  bump.boss.update(1 / 60, bump.g);
  assert.deepEqual(bump.g.player.powers, [1], 'il contatto deve pesare un punto solo');
  // Anche la carica del coccodrillo è un attacco annunciato.
  const dash = makeGame({ kind: 'croc', distance: 4, freeze: true });
  run(dash.g, 9);
  assert.ok(dash.g.player.powers.length > 0, 'la carica non ha mai colpito');
  assert.equal(Math.max(...dash.g.player.powers), 2, 'la carica deve togliere due punti');
});

test('il boss non sta piantato: gira intorno, avanza nella posa, si riposiziona', () => {
  const { g, boss } = makeGame({ kind: 'guard', distance: 3 });
  const last = boss.pos.clone();
  const track = { chase: 0, windup: 0, recover: 0 };
  for (let i = 0; i < 60 * 10; i++) {
    if (g.player.invuln > 0) g.player.invuln -= 1 / 60;
    boss.update(1 / 60, g);
    track[boss.state] = (track[boss.state] || 0) + gap(boss.pos, last);
    last.copy(boss.pos);
  }
  assert.ok(track.chase > 0.5, `in inseguimento si muove troppo poco (${track.chase.toFixed(2)})`);
  assert.ok(track.windup > 0.2, `la posa è un fermo immagine (${track.windup.toFixed(2)})`);
  assert.ok(track.recover > 0.1, `il recupero non riposiziona il boss (${track.recover.toFixed(2)})`);
});

test('l\'inseguimento tiene la distanza di ingaggio invece di incollarsi', () => {
  const { g, boss, arena } = makeGame({ kind: 'guard', distance: 8 });
  // Un secondo e mezzo di avvicinamento: deve avvicinarsi senza arrivare addosso.
  for (let i = 0; i < 90; i++) boss.update(1 / 60, g);
  const d = Math.hypot(boss.pos.x - g.player.p.x, boss.pos.z - g.player.p.z);
  assert.ok(d < 7, `non si avvicina (${d.toFixed(2)})`);
  assert.ok(d > 1.2, `si incolla al giocatore (${d.toFixed(2)})`);
  assert.ok(Math.hypot(boss.pos.x - arena.x, boss.pos.z - arena.z) > 0.5, 'è rimasto fermo al centro');
  // Da vicino arretra invece di spingere: la distanza risale verso i tre passi.
  const near = makeGame({ kind: 'guard', distance: 0.8 });
  for (let i = 0; i < 60; i++) near.boss.update(1 / 60, near.g);
  const gap = Math.hypot(near.boss.pos.x - near.g.player.p.x, near.boss.pos.z - near.g.player.p.z);
  assert.ok(gap > 1.2, `da sotto il passo non arretra (${gap.toFixed(2)})`);
});

console.log(`\n${passed} test sugli attacchi dei boss superati.`);
