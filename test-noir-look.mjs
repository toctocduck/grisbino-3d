// Il bianco e nero della zona 7 e la pioggia che lo accompagna.
//
// Qui non c'è una GPU né uno schermo: si controlla quello che rende il filtro
// giocabile e non solo suggestivo. Le regole sono tre. La prima: il filtro deve
// accendersi solo dove lo dice il livello, e a intensità zero non toccare
// niente. La seconda: la tavolozza della zona deve stare in piedi in luminanza,
// perché il colore il filtro lo cancella; quindi prato, fianco dell'isola,
// nemici e boss si ordinano per grigio, con uno stacco sufficiente a
// distinguerli mentre si salta. La terza: la pioggia deve essere una striscia e
// non un puntino, e la striscia deve muoversi intera.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import {
  NOIR_FRAGMENT, NOIR_ZONE, clampNoirAmount, clampNoirContrast, clampNoirExposure,
  clampNoirGrain, clampNoirRain, clampNoirVignette, gradeLuma, lumaOf, noirUniforms,
  setNoirStyle, setNoirTime,
} from './src/noir.js';
import { LEVELS, NEW_LEVELS } from './src/levels.js';
import { weatherSpec, rainSegment } from './src/world.js';

const read = (path) => readAll(new URL(path, import.meta.url));
let passed = 0;
function test(name, callback) {
  callback();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const zone7 = NEW_LEVELS.filter((level) => level.noir && level.noir.amount > 0);
const palette = zone7[0];

/* ---------- gli uniform ---------- */

test('i parametri del filtro stanno nei limiti, anche con dati sbagliati', () => {
  assert.equal(clampNoirAmount(2), 1);
  assert.equal(clampNoirAmount(-1), 0);
  assert.equal(clampNoirAmount('niente'), 0);
  assert.equal(clampNoirExposure(0.1), 0.5);
  assert.equal(clampNoirExposure(9), 1.8);
  assert.equal(clampNoirExposure(NaN), 1);
  assert.equal(clampNoirContrast(3), 1);
  assert.equal(clampNoirGrain(0.5), 0.08);
  assert.equal(clampNoirGrain(undefined), 0);
  assert.equal(clampNoirVignette(-2), 0);
  assert.equal(clampNoirRain(7), 1);
  // Lo stile della zona passa i limiti senza essere toccato.
  for (const [key, value] of Object.entries(NOIR_ZONE)) {
    assert.ok(Number.isFinite(value), `${key}: non è un numero`);
  }
  assert.equal(NOIR_ZONE.amount, 1, 'la zona 7 deve essere in bianco e nero pieno');
});

test('accendere e spegnere il filtro non lascia residui negli uniform', () => {
  const applied = setNoirStyle(palette.noir);
  assert.equal(applied.amount, 1);
  assert.equal(applied.exposure, palette.noir.exposure);
  assert.equal(noirUniforms.uNoirAmount.value, 1);
  assert.equal(noirUniforms.uNoirRain.value, palette.noir.rain);
  // Spegnerlo lo riporta a zero: fuori dalla zona 7 lo shader non fa niente.
  setNoirStyle(null);
  for (const [name, uniform] of Object.entries(noirUniforms)) {
    if (name === 'uNoirTime') continue;
    assert.equal(uniform.value, name === 'uNoirExposure' ? 1 : 0, `${name}: residuo dopo lo spegnimento`);
  }
  // Una tappa senza filtro non deve poterne accendere uno per sbaglio.
  assert.equal(setNoirStyle({ amount: 0, exposure: 1.8 }).amount, 0);
  assert.equal(noirUniforms.uNoirExposure.value, 1, 'esposizione rimasta accesa a filtro spento');
  // Lo stile parziale prende i valori di casa: chiamare con `{amount: 1}` non
  // deve azzerare grana e vignetta.
  const partial = setNoirStyle({ amount: 1 });
  assert.equal(partial.exposure, NOIR_ZONE.exposure);
  assert.equal(partial.grain, NOIR_ZONE.grain);
  assert.equal(partial.vignette, NOIR_ZONE.vignette);
  setNoirStyle(null);
});

test('l’orologio del filtro non torna indietro e non va in NaN', () => {
  assert.equal(setNoirTime(12.5), 12.5);
  assert.equal(setNoirTime(-4), 0);
  assert.equal(setNoirTime('boh'), 0);
  assert.equal(noirUniforms.uNoirTime.value, 0);
  setNoirTime(0);
});

/* ---------- la curva ---------- */

test('la curva del grigio è monotona e lascia stare gli estremi', () => {
  let previous = -1;
  for (let step = 0; step <= 100; step += 1) {
    const value = gradeLuma(step / 100);
    assert.ok(Number.isFinite(value), `passo ${step}: non è un numero`);
    assert.ok(value >= 0 && value <= 1, `passo ${step}: fuori scala (${value})`);
    assert.ok(value >= previous - 1e-9, `passo ${step}: la curva scende (${value} dopo ${previous})`);
    previous = value;
  }
  // Nero e bianco restano dove sono: il filtro non lava la scena.
  assert.ok(Math.abs(gradeLuma(0) - 0) < 0.02, `il nero è diventato ${gradeLuma(0)}`);
  assert.ok(Math.abs(gradeLuma(1) - 1) < 0.02, `il bianco è diventato ${gradeLuma(1)}`);
  // I mezzi toni si aprono: la zona è scura, e senza questo il prato sarebbe
  // una lastra. Il grigio di partenza 0,25 deve uscire più chiaro.
  assert.ok(gradeLuma(0.25) > 0.25, `i mezzi toni non si aprono: ${gradeLuma(0.25)}`);
  // La curva a S allarga la distanza fra i grigi bassi e quelli alti: è quello
  // che rende leggibile un nemico chiaro su un prato medio. Il grigio medio
  // resta medio in tutti e due i casi, per costruzione.
  const flat = (luma) => gradeLuma(luma, { exposure: 1, contrast: 0 });
  const shaped = (luma) => gradeLuma(luma, { exposure: 1, contrast: 1 });
  assert.ok(Math.abs(flat(0.5) - 0.5) < 1e-6, 'senza contrasto il grigio medio deve restare medio');
  assert.ok(Math.abs(shaped(0.5) - 0.5) < 1e-6, 'la curva a S deve passare dal grigio medio');
  assert.ok(shaped(0.75) - shaped(0.25) > flat(0.75) - flat(0.25), 'la curva a S non stacca i grigi');
  assert.ok(shaped(0.25) < flat(0.25), 'i grigi bassi non si scuriscono');
});

/* ---------- la tavolozza ---------- */

test('la tavolozza della zona 7 sta in piedi in luminanza, non in tinta', () => {
  assert.ok(palette, 'nessun livello con il filtro acceso');
  assert.equal(zone7.length, 5, `tappe in bianco e nero: ${zone7.length}`);
  // La tavolozza è una, ma le tappe la schiariscono un po' per volta (il
  // `tintAmount` di levels.js). Quello che non deve cambiare è l'ordine dei
  // grigi: il prato si calpesta e deve leggersi sopra il fianco dell'isola, il
  // nemico deve staccarsi dal prato, il cielo deve sfumare verso l'alto.
  const grey = (hex) => gradeLuma(lumaOf(hex));
  const spread = { grass: [], enemy: [] };
  for (const level of zone7) {
    const grass = grey(level.grass);
    const earth = grey(level.earth);
    const enemy = grey(level.enemy.color);
    assert.ok(grass > earth, `${level.id}: prato ${grass.toFixed(3)} contro fianco ${earth.toFixed(3)}`);
    assert.ok(enemy > grass, `${level.id}: nemici ${enemy.toFixed(3)} contro prato ${grass.toFixed(3)}`);
    assert.ok(grey(level.sky[1]) > grey(level.sky[0]), `${level.id}: il cielo non sfuma verso l alto`);
    // Lo stacco dopo il filtro: sotto un decimo i due grigi si confondono in
    // una scala a 31 livelli, sopra tre decimi il prato diventa un soffitto.
    const gapGrass = grass - earth;
    const gapEnemy = enemy - grass;
    assert.ok(gapGrass >= 0.1 && gapGrass <= 0.3, `${level.id}: stacco prato/fianco ${gapGrass.toFixed(3)}`);
    assert.ok(gapEnemy >= 0.1 && gapEnemy <= 0.3, `${level.id}: stacco nemici/prato ${gapEnemy.toFixed(3)}`);
    spread.grass.push(grass);
    spread.enemy.push(enemy);
    // La nebbia resta fra il cielo basso e il prato: se fosse più chiara del
    // prato, l'orizzonte mangerebbe il livello.
    const fog = grey(level.fog);
    assert.ok(fog > grey(level.sky[0]) && fog < grass, `${level.id}: nebbia fuori posto (${fog.toFixed(3)})`);
  }
  // Fra la tappa più scura e la più chiara il grigio si muove poco: la zona è
  // una sola, non cinque esperimenti.
  for (const [name, values] of Object.entries(spread)) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    assert.ok(max - min <= 0.08, `${name}: le tappe cambiano troppo grigio (${(max - min).toFixed(3)})`);
  }
  // Il boss della zona è più chiaro dei nemici comuni, che sono Ombre del covo.
  const bossLevel = zone7.find((level) => level.rules?.skipBoss === false);
  assert.ok(bossLevel, 'la tappa con il boss è sparita');
  assert.ok(grey(bossLevel.boss.color) > grey(bossLevel.enemy.color) + 0.05, 'il boss non si stacca dai nemici');
  // Nessun colore della zona resta colorato: sono grigi entro il 5%, perché il
  // filtro deve trovare già una scala, non inventarla.
  for (const level of zone7) {
    for (const [name, hex] of Object.entries({ grass: level.grass, earth: level.earth, fog: level.fog, sky0: level.sky[0], sky1: level.sky[1], enemy: level.enemy.color })) {
      const r = ((hex >> 16) & 255) / 255;
      const b = (hex & 255) / 255;
      assert.ok(Math.abs(r - b) <= 0.05, `${level.id} ${name}: non è un grigio (${hex.toString(16)})`);
    }
  }
});

test('le altre zone tengono i loro colori', () => {
  const others = NEW_LEVELS.filter((level) => !level.noir);
  assert.equal(others.length, NEW_LEVELS.length - zone7.length, 'il filtro è acceso da qualche parte in più');
  // Le tappe a colori hanno un prato che non è grigio: se il filtro restasse
  // acceso non si vedrebbe giocando, quindi si controlla il dato, non lo
  // shader.
  const colourful = others.filter((level) => {
    const r = ((level.grass >> 16) & 255) / 255;
    const b = (level.grass & 255) / 255;
    return Math.abs(r - b) > 0.05;
  });
  // Qualche zona ha già un prato quasi neutro per scelta: basta che la
  // maggioranza sia colorata, cioè che il filtro serva solo dove è dichiarato.
  assert.ok(colourful.length >= others.length * 0.8, `tappe a colori: ${colourful.length} su ${others.length}`);
});

/* ---------- lo shader ---------- */

test('il frammento del post monta il filtro dopo la conversione dei colori', () => {
  const retro = read('./src/retro.js');
  assert.ok(retro.includes("import { NOIR_FRAGMENT, noirUniforms } from './noir.js';"), 'retro.js non importa il filtro');
  assert.ok(retro.includes('${NOIR_FRAGMENT}'), 'il frammento non entra nel prelude');
  assert.ok(retro.includes('...noirUniforms'), 'gli uniform non arrivano al materiale');
  // L'ordine conta: il contrasto si misura sul colore che si vede.
  const call = retro.indexOf('noirGrade(gl_FragColor.rgb, vUv)');
  const space = retro.indexOf('#include <colorspace_fragment>');
  assert.ok(call > space, 'il filtro gira prima della conversione in sRGB');
  // A intensità zero il filtro esce subito: nessun costo fuori dalla zona 7.
  assert.ok(NOIR_FRAGMENT.includes('if (uNoirAmount < 0.001) return color;'), 'manca l uscita a filtro spento');
  for (const name of ['uNoirAmount', 'uNoirTime', 'uNoirExposure', 'uNoirContrast', 'uNoirGrain', 'uNoirVignette', 'uNoirRain']) {
    assert.ok(NOIR_FRAGMENT.includes(`uniform float ${name};`), `uniform ${name} non dichiarato nel GLSL`);
    assert.ok(name in noirUniforms, `uniform ${name} non esposto da noir.js`);
  }
  // La grana usa la risoluzione interna, non quella del monitor: deve essere un
  // pixel della PS1, non un pixel del pannello.
  assert.ok(NOIR_FRAGMENT.includes('uRetroResolution'), 'la grana non è legata alla griglia interna');
  assert.ok(NOIR_FRAGMENT.includes('vec3 noirGrade(vec3 color, vec2 uv)'), 'manca la funzione del filtro');
});

test('main.js accende il filtro per livello e lo spegne altrove', () => {
  const main = read('./src/main.js');
  assert.match(main, /const noirMood = setNoirStyle\(def\.noir \|\| null\);/);
  assert.match(main, /const noirOn = noirMood\.amount > 0;/);
  assert.match(main, /setNoirTime\(dreamClock\)/, 'l orologio del filtro non avanza');
  // La luce si alza solo dove c'è il filtro: la zona 7 non deve diventare un
  // tunnel nero solo perché è in bianco e nero.
  assert.match(main, /noirOn \? 0\.92/);
  assert.match(main, /noirOn \? 1\.22/);
  assert.match(main, /playerLight\.intensity = darkness \? 1\.6 : noirOn \? 0\.8 : 0;/);
});

/* ---------- la pioggia ---------- */

test('la pioggia è una striscia, non un puntino, e la striscia si muove intera', () => {
  const rain = weatherSpec('pioggia');
  assert.ok(rain, 'la pioggia non esiste più');
  assert.ok(rain.streak > 0.3, `striscia troppo corta: ${rain.streak}`);
  assert.ok(rain.count >= 200, `gocce troppo poche: ${rain.count}`);
  assert.ok(rain.fall > 5, `pioggia troppo lenta: ${rain.fall}`);
  // Le altre atmosfere restano puntini: la striscia è della zona 7.
  for (const name of ['petali', 'foglie', 'neve', 'sabbia', 'braci', 'spore', 'scintille', 'polvere']) {
    const spec = weatherSpec(name);
    assert.ok(spec, `${name}: atmosfera sparita`);
    assert.equal(spec.streak, undefined, `${name}: è diventata una striscia`);
    assert.ok(spec.size > 0, `${name}: senza dimensione del puntino`);
  }
  assert.equal(weatherSpec('grandine'), null);
  // La geometria della goccia: testa e coda, sei numeri, coda sopra e scostata.
  const segment = rainSegment({ x: 1, y: 2, z: 3 }, rain);
  assert.equal(segment.length, 6);
  assert.deepEqual(segment.slice(0, 3), [1, 2, 3]);
  assert.equal(segment[4], 2 + rain.streak, 'la coda non sta sopra la testa');
  assert.equal(segment[5], 3, 'la goccia non è verticale sull asse z');
  assert.equal(segment[3], 1 + rain.lean, 'la striscia non è obliqua');
  // Input sporchi: niente NaN nella geometria.
  assert.deepEqual(rainSegment({}, null), [0, 0, 0, 0, 0, 0]);
  assert.ok(rainSegment({ x: 'a', y: NaN, z: null }, rain).every((value) => Number.isFinite(value)));
});

test('il mondo costruisce la pioggia a strisce e non la fa crescere cadendo', () => {
  const world = read('./src/world.js');
  assert.ok(world.includes('new THREE.LineSegments(geometry, material)'), 'la pioggia non è fatta di segmenti');
  assert.match(world, /const stride = spec\.streak > 0 \? 6 : 3;/, 'manca il passo doppio per le strisce');
  assert.match(world, /positions\[base \+ 4\] = positions\[base \+ 1\] \+ spec\.streak;/, 'la coda non segue la testa');
  assert.ok(world.includes("points.position.set(this.arena.x"), 'la pioggia non è centrata sull arena');
  // Solo la zona 7 la usa, e in tutte e cinque le tappe.
  const rainy = LEVELS.filter((level) => level.atmosphere?.weather === 'pioggia');
  assert.equal(rainy.length, 5, `tappe con la pioggia: ${rainy.length}`);
  assert.deepEqual([...new Set(rainy.map((level) => level.blockIndex))], [6], 'piove fuori dalla zona 7');
});

console.log(`\n${passed} test sul bianco e nero e sulla pioggia superati`);
