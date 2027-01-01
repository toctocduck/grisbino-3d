// Le immagini delle arene del duello: la mappa vera della tappa, il cielo
// dipinto sotto e la cache che tiene un solo contesto WebGL.
//
// Le prove non guardano i pixel (nel test non c'è WebGL vero): guardano che la
// tessera mostri il campo che si combatte e non un ring disegnato a mano, che
// una tessera sola costi un render, che il mondo si smonti dopo il fotogramma,
// che la versione grande sia il doppio e che senza contesto non esploda niente.
import assert from 'node:assert/strict';
import { fakeRenderer, install } from './test-dom.mjs';
import { BOSS_RUSH_LEVEL } from './src/boss-rush.js';
import { LEVELS } from './src/levels.js';
import { duelArenas } from './src/duel.js';
import {
  ARENA_SHOT_HEIGHT, ARENA_SHOT_OFFSET, ARENA_SHOT_WIDTH, ArenaThumbs, arenaShotCamera, arenaSkyCss,
} from './src/arena-thumbs.js';
import { duelArenaDef } from './src/duel.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };

install();

const bossIndexes = LEVELS.map((level, index) => (level?.boss?.name ? index : -1)).filter((index) => index >= 0);

test('la tessera è la mappa della tappa, non un ring disegnato a mano', () => {
  for (const index of bossIndexes.slice(0, 6)) {
    const def = duelArenaDef(index);
    assert.equal(def, LEVELS[index], `tappa ${index}: la definizione non è quella della tappa`);
    // Le tappe con bossMap hanno la loro mappa-arena, le altre le isole: in tutti
    // e due i casi è la tappa, e nessuna è diventata un ring.
    assert.notEqual(def.ringArena, true, `${def.id}: la tappa è diventata un ring`);
    assert.ok(def.platforms !== undefined || def.islands !== undefined, `${def.id}: non è una definizione di tappa`);
  }
  // Il torneo invece il ring ce l'ha, ed è l'unico.
  const torneo = duelArenaDef(-1);
  assert.equal(torneo, BOSS_RUSH_LEVEL);
  assert.equal(torneo.ringArena, true);
  // Un indice che non esiste non deve inventare un'arena: resta il torneo.
  assert.equal(duelArenaDef(9999), BOSS_RUSH_LEVEL);
  assert.equal(duelArenaDef(undefined), BOSS_RUSH_LEVEL);
});

test('il punto di vista è di tre quarti sul centro dell\'arena', () => {
  const view = arenaShotCamera({ x: 10, y: 2, z: -4 });
  assert.deepEqual(view.position, [10 + ARENA_SHOT_OFFSET.x, 2 + ARENA_SHOT_OFFSET.y, -4 + ARENA_SHOT_OFFSET.z]);
  assert.deepEqual(view.target, [10, 3, -4]);
  // Sopra e di lato, mai dentro la mappa: la tessera guarda il campo dall'alto.
  assert.ok(ARENA_SHOT_OFFSET.y > ARENA_SHOT_OFFSET.x, 'la camera deve stare più in alto che di lato');
  const empty = arenaShotCamera({});
  assert.deepEqual(empty.target, [0, 1, 0], 'senza arena si guarda l\'origine');
});

test('il cielo è la sfumatura della tappa, con i suoi due colori', () => {
  assert.equal(arenaSkyCss({ sky: [0x7fc8ff, 0xffe9b8] }), 'linear-gradient(180deg, #7fc8ff, #ffe9b8)');
  assert.equal(arenaSkyCss({ sky: [0x000000, 0xffffff] }, 160), 'linear-gradient(160deg, #000000, #ffffff)');
  // Senza cielo si usa quello di sempre: la tessera non resta trasparente.
  assert.equal(arenaSkyCss({}), 'linear-gradient(180deg, #7fc8ff, #ffe9b8)');
  assert.match(arenaSkyCss(null), /^linear-gradient\(180deg, #7fc8ff, #ffe9b8\)$/);
});

test('un disegno per arena, la seconda volta è lo stesso canvas', () => {
  const thumbs = new ArenaThumbs({ renderer: fakeRenderer() });
  const arena = duelArenas({})[0];
  const first = thumbs.image(arena);
  assert.ok(first, 'nessun disegno');
  assert.equal(first.width, ARENA_SHOT_WIDTH);
  assert.equal(first.height, ARENA_SHOT_HEIGHT);
  assert.equal(thumbs.image(arena), first, 'la seconda richiesta ridisegna');
  assert.equal(thumbs.cache.size, 1);
});

test('tutte le arene hanno il loro disegno, uno per tappa', () => {
  const thumbs = new ArenaThumbs({ renderer: fakeRenderer() });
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
  const thumbs = new ArenaThumbs({ renderer: fakeRenderer() });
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

test('le arene del pannello non hanno più colori di comodo', () => {
  const arenas = duelArenas({});
  for (const arena of arenas) {
    for (const key of ['ring', 'plaza', 'accent']) {
      assert.ok(!(key in arena), `${arena.name}: resta il colore finto ${key}`);
    }
    assert.ok(Array.isArray(arena.sky) && arena.sky.length === 2, `${arena.name}: manca il cielo`);
    const base = arena.index === -1 ? BOSS_RUSH_LEVEL : LEVELS[arena.index];
    assert.deepEqual(arena.sky, [...(base.sky || [0x7fc8ff, 0xffe9b8])], `${arena.name}: il cielo non è quello della tappa`);
  }
  // Il disegno cambia davvero fra due tappe: non è la stessa tessera ridipinta.
  const gradients = new Set(arenas.map((arena) => arenaSkyCss(arena)));
  assert.ok(gradients.size > 3, `sfumature distinte: ${gradients.size}`);
});

console.log(`\n${passed} test sulle immagini delle arene passati.`);
