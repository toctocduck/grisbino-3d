// Le fette di sbobbapizza sono punteggio, non munizioni. Qui si controlla che il
// contatore raccolga e non spenda, che l'economia dei drop sia leggibile e che
// il gioco non usi più le fette per tirare: i colpi hanno una risorsa loro, in
// src/projectiles.js.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import { addSlices, sliceLabel } from './src/slices.js';
import { Crate, Enemy } from './src/entities.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const read = (path) => readAll(new URL(path, import.meta.url));

const makeGame = () => {
  const sounds = [];
  const g = {
    scene: new THREE.Scene(), gems: [], kills: 0, enemies: [], ammoGained: 0,
    world: { boxes: [], killY: -20 },
    audio: { sfx: (sound) => sounds.push(sound) },
    fx: { burst() {}, ring() {} },
    hintOnce() {}, onBossDefeated() {},
    gainAmmo(amount) { this.ammoGained += amount; },
  };
  return { g, sounds };
};

test('il contatore delle fette non ha tetto e non si svuota', () => {
  assert.equal(addSlices(0), 1);
  assert.equal(addSlices(4, 3), 7);
  assert.equal(addSlices(30, 5), 35);
  assert.equal(addSlices(120, 25), 145);
  assert.equal(addSlices(-3, 2), 2);
  assert.equal(addSlices(NaN, 2), 2);
  assert.equal(addSlices(2, NaN), 2);
});

test('l’etichetta dell’HUD dice fette, non colpi', () => {
  assert.equal(sliceLabel(0), 'Fette di sbobbapizza: 0');
  assert.equal(sliceLabel(7), 'Fette di sbobbapizza: 7');
  assert.equal(sliceLabel(40), 'Fette di sbobbapizza: 40');
  assert.equal(sliceLabel('x'), 'Fette di sbobbapizza: 0');
  // Nessun «infinito»: le fette non si spendono, quindi il numero è sempre un numero.
  assert.equal(sliceLabel(0, true), 'Fette di sbobbapizza: 0');
});

test('un nemico comune lascia fette da uno e un boss dodici da cinque', () => {
  const { g, sounds } = makeGame();
  const guard = new Enemy(g, { kind: 'guard', color: 0x3e6ab8, weak: 'both', hp: 1, speed: 0 }, new THREE.Vector3(0, 0, 0));
  guard.hit(g, 'slap');
  assert.equal(g.gems.length >= 2 && g.gems.length <= 3, true, 'due o tre fette per un nemico comune');
  assert.ok(g.gems.every((gem) => gem.value === 1), 'una fetta vale un punto, senza gemme da cinque');
  assert.deepEqual(sounds.slice(-1), ['hit']);
  // Il boss: dodici fette da cinque, cioè sessanta punti, non centottanta.
  const bossGame = makeGame();
  const boss = new Enemy(bossGame.g, { kind: 'guard', color: 0x3e6ab8, weak: 'both', hp: 1, speed: 0 }, new THREE.Vector3(0, 0, 0));
  boss.boss = true;
  boss.hit(bossGame.g, 'slap');
  assert.equal(bossGame.g.gems.length, 12);
  assert.ok(bossGame.g.gems.every((gem) => gem.value === 5));
});

test('anche le casse lasciano fette da uno, non da cinque', () => {
  const { g } = makeGame();
  const crate = new Crate(g, new THREE.Vector3(0, 0, 0));
  crate.smash(g);
  assert.ok(g.gems.length >= 3 && g.gems.length <= 5);
  assert.ok(g.gems.every((gem) => gem.value === 1));
});

test('abbattere un nemico ricarica un colpo a chi lo ha abbattuto', () => {
  const { g } = makeGame();
  const guard = new Enemy(g, { kind: 'guard', color: 0x3e6ab8, weak: 'both', hp: 1, speed: 0 }, new THREE.Vector3(0, 0, 0));
  guard.hit(g, 'slap');
  assert.equal(g.ammoGained, 1, 'il colpo guadagnato passa dal gioco, non dalla fetta');
});

test('le fette non sono più una risorsa da spendere, nei sorgenti', () => {
  const main = read('./src/main.js'), slices = read('./src/slices.js'), html = read('./index.html');
  assert.equal(slices.includes('spendSlice'), false, 'la spesa delle fette è uscita da slices.js');
  assert.equal(main.includes('spendSlice'), false, 'main.js non spende più fette');
  assert.ok(main.includes('g.slices = addSlices(g.slices, gem.value);'), 'la raccolta entra nel punteggio');
  assert.ok(main.includes('g.ammoOf(name)'), 'il tiro guarda i colpi del personaggio');
  assert.ok(main.includes('new Shot(g, g.player, shot)'), 'il tiro lancia il colpo del personaggio');
  assert.ok(main.includes('const THROW_COOLDOWN = 0.45;'));
  assert.ok(main.includes('if (!g.player || g.throwCd > 0) return false;'));
  assert.ok(main.includes('Colpi finiti: ${shot.name} si ricarica ai checkpoint e abbattendo nemici.'));
  assert.ok(main.includes('slices: g.slices,'), 'il contatore delle fette non riceve un infinito');
  assert.ok(main.includes('hintThrowOnce();'));
  assert.ok(main.includes('Q lancia ${shot.name}. Le fette restano punti. I colpi si ricaricano ai checkpoint e abbattendo nemici.'));
  assert.ok(html.includes('class="gems hud-stat"'), 'le fette restano in HUD');
  assert.ok(html.includes('class="ammo hud-stat"'), 'i colpi hanno la loro pastiglia');
  assert.equal(html.includes('>FETTA</button>'), false, 'il pulsante FETTA è uscito dal sito web');
  // Il tasto del colpo a distanza sta solo nel pad della modalità app, con il
  // nome nuovo: COLPO, non più FETTA.
  const pad = html.slice(html.indexOf('id="touch-controls"'), html.indexOf('<script type="module"'));
  assert.ok(pad.includes('data-code="KeyQ"'), 'il pad della modalità app non lancia il colpo');
  assert.ok(pad.includes('>COLPO</button>'), 'il pulsante del tiro si chiama COLPO');
  assert.equal(html.replace(pad, '').includes('data-code='), false, 'ci sono pulsanti touch fuori dal pad');
  assert.ok(read('./src/commands.js').includes('lancia il colpo del personaggio'), 'i comandi dicono cosa lancia Q');
});

test('nessun testo dice che le fette si lanciano o sono munizioni', () => {
  // La fetta è punteggio dal 0.79: chi la nomina come cosa da tirare, o come
  // riserva di colpi, sta raccontando un gioco che non esiste più.
  const files = [
    './src/loading-tips.js', './src/main/names.js', './src/tutorial.js',
    './src/cheats.js', './src/commands.js', './src/progression.js',
    './src/ui/hud.js', './src/entities.js', './src/projectiles.js',
    './src/main/combat.js', './src/main/minigame.js', './src/slices.js',
  ];
  const thrown = [/fett[ae]\s+(che\s+)?(si\s+)?lanci/i, /lanci\w*\s+(le\s+|la\s+|una\s+|due\s+)?fett/i];
  const ammo = ['munizioni dei lanci', 'fette illimitate', 'fette infinite', 'fette come munizioni', 'le fette sono le munizioni'];
  for (const path of files) {
    const text = read(path);
    for (const rule of thrown) {
      const hit = text.match(rule);
      assert.equal(hit, null, `${path}: le fette non si lanciano più (${hit?.[0]})`);
    }
    for (const phrase of ammo) {
      assert.equal(text.includes(phrase), false, `${path}: «${phrase}» è un residuo della fetta come munizione`);
    }
  }
  // Il tutorial dice da dove tornano i colpi, perché è la sola regola che serve
  // al giocatore: checkpoint e nemici abbattuti.
  const tutorial = read('./src/tutorial.js');
  const tiro = tutorial.slice(tutorial.indexOf("id: 'tiro'"), tutorial.indexOf("id: 'scudo'"));
  assert.ok(tiro.includes('checkpoint'), 'il tiro dice che i colpi tornano ai checkpoint');
  assert.ok(tiro.includes('nemici'), 'il tiro dice che i colpi tornano abbattendo nemici');
  assert.ok(!tiro.includes('fetta'), 'il tiro non nomina la fetta');
});

console.log(`\n${passed} test sulle fette come punteggio superati.`);
