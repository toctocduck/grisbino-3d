// Le immagini delle arene del duello: il diorama del ring, il cielo dipinto
// sotto e la cache che tiene un solo contesto WebGL.
//
// Le prove non guardano i pixel (nel test non c'è WebGL vero): guardano che il
// disegno si costruisca con i colori della tappa, che una tessera sola costi un
// render, che la versione grande sia il doppio e che senza contesto non
// esploda niente.
import assert from 'node:assert/strict';
import { install } from './test-dom.mjs';
import { BOSS_RUSH_LEVEL } from './src/boss-rush.js';
import { LEVELS } from './src/levels.js';
import { duelArenas } from './src/duel.js';
import {
  ARENA_SHOT_HEIGHT, ARENA_SHOT_WIDTH, ArenaThumbs, arenaSkyCss, buildArenaDiorama,
} from './src/arena-thumbs.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };

install();

const colorOf = (mesh) => mesh?.material?.color?.getHex?.() ?? null;
const colorsOf = (group) => [...(group?.children || [])].map(colorOf);

test('il diorama ha pedana, pali, corde, bandiere e tribuna', () => {
  const ring = 0x112233, plaza = 0x445566, accent = 0x778899;
  const group = buildArenaDiorama({ ring, plaza, accent });
  assert.ok(group?.children?.length >= 20, `pochi pezzi: ${group?.children?.length}`);
  const colors = colorsOf(group);
  for (const color of [ring, plaza, accent]) assert.ok(colors.includes(color), `manca il colore ${color.toString(16)}`);
  // Quattro pali della stessa tinta: il palco si regge su quelli.
  const posts = colors.filter((color) => color === 0x2a2232).length;
  assert.ok(posts >= 4, `pali: ${posts}`);
});

test('il diorama non dipende da quello che riceve', () => {
  for (const arena of [null, undefined, {}, { ring: 'x', plaza: null, accent: [] }]) {
    const group = buildArenaDiorama(arena);
    assert.ok(group?.children?.length >= 20, `diorama vuoto con ${JSON.stringify(arena)}`);
  }
});

test('il cielo è la sfumatura della tappa, con i suoi due colori', () => {
  assert.equal(arenaSkyCss({ sky: [0x7fc8ff, 0xffe9b8] }), 'linear-gradient(180deg, #7fc8ff, #ffe9b8)');
  assert.equal(arenaSkyCss({ sky: [0x000000, 0xffffff] }, 160), 'linear-gradient(160deg, #000000, #ffffff)');
  // Senza cielo si usa quello di sempre: la tessera non resta trasparente.
  assert.equal(arenaSkyCss({}), 'linear-gradient(180deg, #7fc8ff, #ffe9b8)');
  assert.match(arenaSkyCss(null), /^linear-gradient\(180deg, #7fc8ff, #ffe9b8\)$/);
});

test('un disegno per arena, la seconda volta è lo stesso canvas', () => {
  const thumbs = new ArenaThumbs();
  const arena = duelArenas({})[0];
  const first = thumbs.image(arena);
  assert.ok(first, 'nessun disegno');
  assert.equal(first.width, ARENA_SHOT_WIDTH);
  assert.equal(first.height, ARENA_SHOT_HEIGHT);
  assert.equal(thumbs.image(arena), first, 'la seconda richiesta ridisegna');
  assert.equal(thumbs.cache.size, 1);
});

test('tutte le arene hanno il loro disegno, uno per tappa', () => {
  const thumbs = new ArenaThumbs();
  const arenas = duelArenas({});
  assert.ok(arenas.length > 5, `poche arene: ${arenas.length}`);
  const drawings = arenas.map((arena) => thumbs.image(arena));
  assert.ok(drawings.every(Boolean), 'qualche arena è rimasta senza disegno');
  assert.equal(new Set(drawings).size, arenas.length, 'due arene condividono lo stesso disegno');
  assert.equal(thumbs.cache.size, arenas.length);
  // Un render per tessera, non uno per ridisegno del pannello.
  assert.equal(thumbs.renderer.renders.length, arenas.length, `render: ${thumbs.renderer.renders.length}`);
});

test('la versione grande raddoppia senza un secondo contesto', () => {
  const thumbs = new ArenaThumbs();
  const arena = duelArenas({})[0];
  const big = thumbs.sprite(arena, 2);
  assert.ok(big, 'nessuna versione grande');
  assert.equal(big.width, ARENA_SHOT_WIDTH * 2);
  assert.equal(big.height, ARENA_SHOT_HEIGHT * 2);
  assert.equal(thumbs.sprite(arena, 2), big, 'la versione grande si ridisegna');
  assert.equal(thumbs.sprites.size, 1);
  assert.equal(thumbs.renderer.renders.length, 1, 'la versione grande ha rifatto il render');
});

test('la scala resta fra uno e quattro, anche se arriva storta', () => {
  const thumbs = new ArenaThumbs();
  const arena = duelArenas({})[0];
  assert.equal(thumbs.sprite(arena, 0).width, ARENA_SHOT_WIDTH);
  assert.equal(thumbs.sprite(arena, 99).width, ARENA_SHOT_WIDTH * 4);
  assert.equal(thumbs.sprite(arena, 2.7).width, ARENA_SHOT_WIDTH * 2);
});

test('senza WebGL non si disegna e non si salva niente', () => {
  const thumbs = new ArenaThumbs({ document: {} });
  assert.equal(thumbs.image(duelArenas({})[0]), null);
  assert.equal(thumbs.cache.size, 0);
  assert.equal(thumbs.ok, false);
});

test('reset butta via contesto e disegni', () => {
  const thumbs = new ArenaThumbs();
  const arena = duelArenas({})[0];
  const before = thumbs.image(arena);
  thumbs.reset();
  assert.equal(thumbs.renderer, null);
  assert.equal(thumbs.cache.size, 0);
  assert.equal(thumbs.sprites.size, 0);
  const after = thumbs.image(arena);
  assert.ok(after && after !== before, 'dopo il reset torna il vecchio disegno');
});

test('le arene del pannello portano i tre colori che usa il campo', () => {
  const arenas = duelArenas({});
  for (const arena of arenas) {
    for (const key of ['ring', 'plaza', 'accent']) {
      assert.equal(typeof arena[key], 'number', `${arena.name}: manca ${key}`);
    }
    const base = arena.index === -1 ? BOSS_RUSH_LEVEL : LEVELS[arena.index];
    assert.equal(arena.ring, base.ring ?? 0xe8dfc8, `${arena.name}: ring`);
    assert.equal(arena.plaza, base.plaza ?? base.grass ?? 0x93a08a, `${arena.name}: piazza`);
    assert.equal(arena.accent, base.accent ?? 0xd8b23a, `${arena.name}: accento`);
  }
  // Il disegno cambia davvero fra due tappe: non è la stessa tessera ridipinta.
  const gradients = new Set(arenas.map((arena) => arenaSkyCss(arena)));
  assert.ok(gradients.size > 3, `sfumature distinte: ${gradients.size}`);
});

console.log(`\n${passed} test sulle immagini delle arene passati.`);
