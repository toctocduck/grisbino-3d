// Passo fisso: la regola che tiene il gioco alla velocità vera anche quando il
// fotogramma è lento, e la prova che il ciclo di `main.js` la usa davvero.
//
// Il difetto che questi test fissano: il delta veniva tagliato a 1/30 e il tempo
// perso spariva. A 20 fps il mondo avanzava ai due terzi del tempo reale, a 15
// fps a metà, con i comandi che sembravano pesanti; e un passo da 1/30 a 17
// unità al secondo faceva 0,567, più del collider più sottile del gioco (0,546),
// quindi la carica poteva attraversarlo.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FIXED_STEP_SECONDS, MAX_FRAME_SECONDS, frameSeconds, substeps,
} from './src/tick.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const main = readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');

test('il passo è sessanta al secondo e il tetto è un decimo di secondo', () => {
  assert.equal(FIXED_STEP_SECONDS, 1 / 60);
  assert.equal(MAX_FRAME_SECONDS, 1 / 10);
});

test('un fotogramma lento si divide in passi corti, non in uno lungo', () => {
  const steps = substeps(0.05);
  assert.equal(steps.length, 3, 'cinquanta millisecondi sono tre passi da un sessantesimo');
  for (const step of steps) assert.ok(step <= FIXED_STEP_SECONDS + 1e-12, `passo troppo lungo: ${step}`);
  assert.ok(Math.abs(steps.reduce((sum, step) => sum + step, 0) - 0.05) < 1e-12, 'la somma non è il tempo vero');
});

test('il tempo recuperato cresce con il ritardo: mai un passo tagliato', () => {
  for (const seconds of [1 / 120, 1 / 60, 1 / 30, 1 / 20, 1 / 15, 0.1]) {
    const steps = substeps(seconds);
    assert.ok(steps.length >= Math.ceil(seconds / FIXED_STEP_SECONDS - 1e-9), `${seconds}: passi ${steps.length}`);
    assert.ok(Math.abs(steps.reduce((sum, step) => sum + step, 0) - seconds) < 1e-12, `${seconds}: somma sbagliata`);
  }
  // A venti fotogrammi al secondo il mondo fa tre passi per fotogramma: il tempo
  // vero, non i due terzi che uscivano dal taglio a 1/30.
  assert.equal(substeps(1 / 20).length, 3);
});

test('niente passi per un tempo che non c’è, e un tetto per la scheda in background', () => {
  assert.deepEqual(substeps(0), []);
  assert.deepEqual(substeps(-1), []);
  assert.deepEqual(substeps(Number.NaN), []);
  assert.deepEqual(substeps(undefined), []);
  assert.equal(frameSeconds(0.5), MAX_FRAME_SECONDS, 'mezzo secondo è una scheda in background, non un rallentamento');
  assert.equal(frameSeconds(1 / 60), 1 / 60);
  assert.equal(frameSeconds(-1), 0);
  assert.equal(frameSeconds(Number.NaN), 0);
  assert.equal(substeps(frameSeconds(0.5)).length, 6);
});

test('il ciclo del gioco passa da qui, in ogni modalità', () => {
  assert.ok(main.includes("from './tick.js'"), 'main.js non importa il passo fisso');
  assert.ok(main.includes('frameSeconds((now - last) / 1000)'), 'il delta del fotogramma non passa da frameSeconds');
  assert.ok(main.includes('for (const d of substeps(tick))'), 'il ciclo non spezza il tempo in passi');
  // Il taglio a 1/30 resta solo come limite del tempo dell'interfaccia, non del
  // mondo: se tornasse a essere l'unico, il gioco rallenterebbe di nuovo.
  assert.equal((main.match(/1 \/ 30/g) || []).length, 1, 'il vecchio taglio è tornato nel ciclo');
});

test('nessun passo supera il collider più sottile del gioco in carica', () => {
  // 17 unità al secondo è la velocità della carica; 0,546 è il lato minore del
  // collider più sottile fra i sessanta livelli.
  const charged = 17 * FIXED_STEP_SECONDS;
  assert.ok(charged < 0.546, `un passo in carica vale ${charged}, troppo per un collider da 0,546`);
});

console.log(`\n${passed} test sul passo fisso superati.`);
