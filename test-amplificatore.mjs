// L'amplificatore è un checkpoint, non un cambio di tempo: salva il punto,
// cura, ricarica i colpi, e la musica del livello resta al tempo scritto.
// Il test guarda il comportamento del Checkpoint e controlla che nel gioco non
// resti nessun aggancio alla vecchia velocità a 1,5x.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import { Checkpoint } from './src/entities.js';

const read = (path) => readAll(new URL(path, import.meta.url));
const here = (path) => new URL(path, import.meta.url);

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

function fakeGame() {
  const toasts = [];
  const g = {
    toasts,
    scene: new THREE.Scene(),
    player: {
      p: new THREE.Vector3(0, 0, 0), spawn: new THREE.Vector3(),
      heal() { this.healed = true; },
    },
    ui: { toast: (text) => toasts.push(text) },
    audio: { sfx: () => {} },
    fx: { ring: () => {} },
    ammo: { Grisbino: 3 },
    refillAmmo() { this.ammo = {}; this.refilled = true; },
    // Un amplificatore che chiamasse ancora il vecchio aggancio lo troverebbe qui.
    boostMusic: () => { g.boostCalled = true; return '1,5x'; },
  };
  return g;
}

test('lontano l’amplificatore resta spento e non dice niente', () => {
  const g = fakeGame();
  const checkpoint = new Checkpoint(g, new THREE.Vector3(0.5, 0, 0.5));
  g.player.p.set(9, 0, 9);
  checkpoint.update(0.016, g);
  assert.equal(checkpoint.active, false);
  assert.equal(g.toasts.length, 0);
  assert.equal(g.player.healed, undefined);
});

test('addosso salva il punto, cura e ricarica i colpi', () => {
  const g = fakeGame();
  const checkpoint = new Checkpoint(g, new THREE.Vector3(0.5, 0, 0.5));
  g.player.p.set(0.5, 0, 0.5);
  checkpoint.update(0.016, g);
  assert.equal(checkpoint.active, true);
  assert.equal(g.player.healed, true);
  assert.equal(g.refilled, true);
  assert.deepEqual(g.ammo, {}, 'le munizioni tornano piene');
  assert.equal(g.toasts[0], 'Amplificatore acceso. Checkpoint salvato. Colpi ricaricati.');
  assert.ok(g.player.spawn.z > 0.5, 'il risveglio è davanti all’amplificatore');
});

test('il messaggio non parla di musica, e nessuno chiama il vecchio aggancio', () => {
  const g = fakeGame();
  const checkpoint = new Checkpoint(g, new THREE.Vector3(0, 0, 0));
  checkpoint.update(0.016, g);
  assert.equal(g.toasts.length, 1);
  assert.ok(!/music/i.test(g.toasts[0]), `il messaggio dice solo checkpoint e colpi: ${g.toasts[0]}`);
  assert.ok(!/1,5x|1\.5x/.test(g.toasts[0]), 'niente etichetta della velocità');
  assert.equal(g.boostCalled, undefined, 'boostMusic non viene più chiamato');
});

test('una seconda passata non riaccende niente e non ripete il messaggio', () => {
  const g = fakeGame();
  const checkpoint = new Checkpoint(g, new THREE.Vector3(0, 0, 0));
  checkpoint.update(0.016, g);
  checkpoint.update(0.016, g);
  assert.equal(g.toasts.length, 1);
});

test('senza refillAmmo il checkpoint funziona lo stesso', () => {
  const g = fakeGame();
  delete g.refillAmmo;
  const checkpoint = new Checkpoint(g, new THREE.Vector3(0, 0, 0));
  checkpoint.update(0.016, g);
  assert.equal(checkpoint.active, true);
  assert.equal(g.toasts[0], 'Amplificatore acceso. Checkpoint salvato. Colpi ricaricati.');
});

test('nel gioco non resta la velocità della musica a 1,5x', () => {
  const main = read('./src/main.js');
  const entities = read('./src/entities.js');
  assert.ok(!main.includes("from './music-tempo.js'"), 'main.js non importa più il conto del tempo');
  assert.ok(!main.includes('musicRate'), 'nessuna variabile musicRate');
  assert.ok(!main.includes('boostMusic'), 'nessun aggancio boostMusic');
  assert.ok(!main.includes('setMusicRate'), 'nessun cambio di velocità a partita in corso');
  assert.ok(!main.includes('resetMusicRate'), 'nessun ritorno a 1x al cambio livello');
  assert.ok(!entities.includes('boostMusic'), 'l’amplificatore non chiama il tempo');
  assert.ok(!existsSync(here('./src/music-tempo.js')), 'il modulo del tempo variabile è stato tolto');
  assert.ok(!existsSync(here('./test-music-tempo.mjs')), 'e anche il suo test');
});

test('startMusic consegna al motore la traccia del livello così com’è', () => {
  const main = read('./src/main.js');
  assert.ok(main.includes('function startMusic(track) {'), 'la traccia arriva già pronta');
  assert.ok(!main.includes('tempoMusic'), 'nessuna ricostruzione con il bpm moltiplicato');
  assert.ok(main.includes('if (track?.chart) {'), 'i brani scritti passano dal loro giro');
  assert.ok(main.includes('zone0Music(track.variant ?? 0)'), 'quello di zona 0 con la sola variante del livello');
  assert.ok(main.includes('midiChartMusic(track.chart)'), 'i due MIDI della zona 1 con il loro slug');
  assert.ok(main.includes('audio.startMusic(track);'), 'la riserva WebAudio riceve la stessa traccia');
});

test('il consiglio in caricamento non promette più la musica accelerata', () => {
  const tips = read('./src/loading-tips.js');
  assert.ok(tips.includes("title: 'L’amplificatore è il checkpoint'"));
  assert.ok(tips.includes('L’amplificatore salva il checkpoint e ricarica i colpi. La musica resta al suo tempo.'));
  assert.ok(!tips.includes('un tempo e mezzo'), 'niente più promessa del tempo e mezzo');
});

console.log(`\n${passed} test sull'amplificatore come checkpoint superati.`);
