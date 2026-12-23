// L'amplificatore acceso manda la musica del livello a 1,5x: conto del tempo,
// messaggio e aggancio del checkpoint, senza toccare audio né browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  AMP_MUSIC_RATE, MIN_MUSIC_RATE, MAX_MUSIC_RATE,
  clampMusicRate, tempoMusic, musicRateLabel,
} from './src/music-tempo.js';
import { Checkpoint } from './src/entities.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

test('la velocità dell’amplificatore è una volta e mezza, e resta nei limiti', () => {
  assert.equal(AMP_MUSIC_RATE, 1.5);
  assert.equal(clampMusicRate(1.5), 1.5);
  assert.equal(clampMusicRate(1), 1);
  assert.equal(clampMusicRate(0), 1, 'zero non è una velocità');
  assert.equal(clampMusicRate(-2), 1);
  assert.equal(clampMusicRate('x'), 1);
  assert.equal(clampMusicRate(NaN), 1);
  assert.equal(clampMusicRate(0.2), MIN_MUSIC_RATE, 'sotto il minimo si ferma al minimo');
  assert.equal(clampMusicRate(99), MAX_MUSIC_RATE, 'sopra il massimo si ferma al massimo');
});

test('la traccia accelera solo nel bpm, il resto della zona resta uguale', () => {
  const music = { root: 48, bpm: 108, pat: 2, kit: 'natale' };
  const fast = tempoMusic(music, AMP_MUSIC_RATE);
  assert.equal(fast.bpm, 162, '108 x 1,5 fa 162');
  assert.equal(fast.root, 48);
  assert.equal(fast.pat, 2);
  assert.equal(fast.kit, 'natale');
  assert.equal(music.bpm, 108, 'i dati del livello non vengono toccati');
  assert.notEqual(fast, music, 'la copia è nuova');
  assert.equal(tempoMusic({ bpm: 96 }, 1.5).bpm, 144);
  assert.equal(tempoMusic({ bpm: 88 }, 1.5).bpm, 132);
});

test('a velocità normale la traccia è la stessa, e i dati storti non rompono', () => {
  const music = { root: 60, bpm: 108, pat: 0 };
  assert.equal(tempoMusic(music, 1), music, 'senza amplificatore nessuna copia inutile');
  assert.equal(tempoMusic(null, 1.5), null);
  assert.equal(tempoMusic({ root: 60 }, 1.5).bpm, undefined, 'senza bpm non si inventa un tempo');
  assert.equal(tempoMusic({ bpm: 0 }, 1.5).bpm, 0);
  assert.equal(tempoMusic({ bpm: 'x' }, 1.5).bpm, 'x');
});

test('l’etichetta della velocità usa la virgola italiana', () => {
  assert.equal(musicRateLabel(1.5), '1,5x');
  assert.equal(musicRateLabel(1), '1x');
  assert.equal(musicRateLabel(2), '2x');
  assert.equal(musicRateLabel('x'), '1x');
  assert.equal(musicRateLabel(), '1x');
});

test('accendere l’amplificatore salva il punto e accelera la musica', () => {
  const toasts = [];
  const g = {
    scene: new THREE.Scene(),
    player: {
      p: new THREE.Vector3(0, 0, 0), spawn: new THREE.Vector3(),
      heal() { this.healed = true; },
    },
    ui: { toast: (text) => toasts.push(text) },
    audio: { sfx: () => {} },
    fx: { ring: () => {} },
    boostMusic: () => musicRateLabel(AMP_MUSIC_RATE),
  };
  const checkpoint = new Checkpoint(g, new THREE.Vector3(0.5, 0, 0.5));
  // Lontano non succede niente: l'amplificatore è ancora spento.
  g.player.p.set(9, 0, 9);
  checkpoint.update(0.016, g);
  assert.equal(checkpoint.active, false);
  assert.equal(toasts.length, 0);
  // Addosso: checkpoint attivo, vita curata, musica a 1,5x nel messaggio.
  g.player.p.set(0.5, 0, 0.5);
  checkpoint.update(0.016, g);
  assert.equal(checkpoint.active, true);
  assert.equal(g.player.healed, true);
  assert.equal(toasts.length, 1);
  assert.equal(toasts[0], 'Amplificatore acceso. Checkpoint salvato. Colpi ricaricati. Musica a 1,5x.');
  assert.ok(g.player.spawn.z > 0.5, 'il risveglio è davanti all’amplificatore');
  // Una seconda passata non riaccende niente e non ripete il messaggio.
  checkpoint.update(0.016, g);
  assert.equal(toasts.length, 1);
});

test('senza gioco musicale il checkpoint funziona lo stesso', () => {
  const toasts = [];
  const g = {
    scene: new THREE.Scene(),
    player: { p: new THREE.Vector3(0, 0, 0), spawn: new THREE.Vector3(), heal() {} },
    ui: { toast: (text) => toasts.push(text) },
    audio: { sfx: () => {} }, fx: { ring: () => {} },
  };
  const checkpoint = new Checkpoint(g, new THREE.Vector3(0, 0, 0));
  checkpoint.update(0.016, g);
  assert.equal(checkpoint.active, true);
  assert.equal(toasts[0], 'Amplificatore acceso. Checkpoint salvato. Colpi ricaricati.');
});

test('il gioco accelera la traccia del livello e la riporta a 1 al cambio livello', () => {
  const main = read('./src/main.js'), music = read('./src/music-tempo.js'), entities = read('./src/entities.js');
  assert.ok(main.includes("import { AMP_MUSIC_RATE, tempoMusic, musicRateLabel, clampMusicRate } from './music-tempo.js';"));
  assert.ok(main.includes('const track = tempoMusic(music, musicRate);'), 'la traccia passa sempre dal conto del tempo');
  assert.ok(main.includes('musicRate = next;'));
  assert.ok(main.includes('if (track && g.state === \'play\') startMusic(track);'), 'il livello in corso riparte subito col nuovo tempo');
  assert.ok(main.includes('boostMusic: (rate = AMP_MUSIC_RATE) => setMusicRate(rate)'));
  assert.equal((main.match(/resetMusicRate\(\);/g) || []).length, 4, 'campagna, ondate, gabbia e corsa ripartono a velocità normale');
  assert.ok(entities.includes('const speed = g.boostMusic?.() || \'\';'), 'è l’amplificatore ad accendere il tempo');
  assert.ok(music.includes('export const AMP_MUSIC_RATE = 1.5'));
  assert.ok(music.includes('export function tempoMusic'));
  assert.ok(music.includes('export function musicRateLabel'));
});

console.log(`\n${passed} test sulla velocità della musica dell'amplificatore superati.`);
