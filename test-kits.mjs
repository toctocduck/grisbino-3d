// I kit di zona: struttura dei parametri, mappatura sulle zone, coerenza con i
// livelli e differenza reale tra i campioni generati.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';

import { KITS, KIT_LIST, DEFAULT_KIT, REMIX_KITS, ZONE_KITS, kitFor } from './src/audio-kits.js';
import { buildSampleBank } from './src/audio-samples.js';
import { LEVELS, NEW_LEVELS, LEVEL_BLOCKS } from './src/levels.js';

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
};

const WAVES = new Set(['sine', 'square', 'triangle', 'sawtooth']);
const read = (path) => readAll(new URL(path, import.meta.url));

await test('quattordici kit, identificativi unici e tutti dotati di zona e carattere', () => {
  assert.equal(KIT_LIST.length, 16);
  const ids = new Set();
  for (const kit of KIT_LIST) {
    assert.ok(kit.id && !ids.has(kit.id), `id duplicato: ${kit.id}`);
    ids.add(kit.id);
    assert.ok(typeof kit.name === 'string' && kit.name.length > 2, `${kit.id}: nome mancante`);
    assert.ok(typeof kit.mood === 'string' && kit.mood.length > 8, `${kit.id}: carattere mancante`);
    assert.ok(typeof kit.zone === 'string' && kit.zone.length > 2, `${kit.id}: zona mancante`);
    assert.equal(KITS[kit.id], kit);
  }
  assert.ok(ids.has(DEFAULT_KIT));
});

await test('i nomi dei kit non traducono i generi: il two step resta two step', () => {
  // «Due passi e sub» era la traduzione parola per parola di two-step: in
  // drum and bass il two step è il nome di un ritmo, non un'istruzione di
  // marcia. I nomi dei generi restano in inglese, come boom bap e drum and bass.
  assert.equal(KITS.passi.name, 'Two step e sub');
  for (const kit of KIT_LIST) {
    assert.equal(/due passi/i.test(kit.name), false, `${kit.id}: nome ancora tradotto (${kit.name})`);
    assert.equal(/due passi/i.test(kit.mood), false, `${kit.id}: carattere ancora tradotto (${kit.mood})`);
  }
});

await test('i parametri dei tamburi sono fisici: il pitch scende, le code durano', () => {
  for (const kit of KIT_LIST) {
    // Cassa: parte sopra e scende, con un tempo di coda plausibile.
    assert.ok(kit.kick.start > kit.kick.end, `${kit.id}: la cassa deve scendere di tono`);
    assert.ok(kit.kick.end >= 28 && kit.kick.start <= 180, `${kit.id}: cassa fuori gamma`);
    assert.ok(kit.kick.decay > 0.1 && kit.kick.decay < 1, `${kit.id}: coda di cassa assurda`);
    assert.ok(kit.kick.click >= 0 && kit.kick.click <= 1, `${kit.id}: click fuori scala`);
    // Rullante: tono e coda, con una quota di rumore.
    assert.ok(kit.snare.tone > 90 && kit.snare.tone < 400, `${kit.id}: rullante fuori gamma`);
    assert.ok(kit.snare.decay > 0.05 && kit.snare.decay < 0.5, `${kit.id}: coda di rullante assurda`);
    assert.ok(kit.snare.noiseMix > 0 && kit.snare.noiseMix <= 1, `${kit.id}: rumore del rullante fuori scala`);
    assert.ok(kit.ghost.decay < kit.snare.decay, `${kit.id}: il fantasma deve essere più corto del rullante`);
    // Charleston chiuso più corto dell'aperto.
    assert.ok(kit.hat.decay > 0 && kit.hat.decay < kit.openHat.decay, `${kit.id}: hat chiuso non più corto dell'aperto`);
    assert.ok(kit.hat.cutoff > 2000 && kit.hat.cutoff <= 12000, `${kit.id}: taglio dell'hat fuori banda`);
    assert.ok(kit.clap.decay > 0.02 && kit.clap.decay < 0.3, `${kit.id}: coda di clap assurda`);
    assert.ok(kit.ride.base > 200 && kit.ride.base < 2000, `${kit.id}: ride fuori gamma`);
    // Pad: brillantezza normalizzata e coda di almeno un secondo.
    assert.ok(kit.pad.bright >= 0 && kit.pad.bright <= 1, `${kit.id}: brillantezza del pad fuori scala`);
    assert.ok(kit.pad.duration >= 1 && kit.pad.duration <= 4, `${kit.id}: coda del pad assurda`);
    // Basso e melodia: forme d'onda che Tone.js conosce, filtro in banda.
    assert.ok(WAVES.has(kit.bass.wave), `${kit.id}: onda di basso ${kit.bass.wave}`);
    assert.ok(WAVES.has(kit.lead.wave), `${kit.id}: onda di melodia ${kit.lead.wave}`);
    assert.ok(kit.bass.cutoff > 80 && kit.bass.cutoff < 900, `${kit.id}: filtro di basso fuori banda`);
    assert.ok(kit.bass.decay > 0.05 && kit.bass.decay <= 1, `${kit.id}: coda di basso assurda`);
    // La voce che si sente sulle casse piccole: onda, filtro, risonanza, saturazione.
    assert.ok(WAVES.has(kit.top.wave), `${kit.id}: onda della chitarra ${kit.top.wave}`);
    assert.ok(kit.top.cutoff > 300 && kit.top.cutoff < 4000, `${kit.id}: filtro della chitarra fuori banda`);
    assert.ok(kit.top.q >= 0.5 && kit.top.q <= 20, `${kit.id}: risonanza ${kit.top.q}`);
    assert.ok(kit.top.drive >= 0 && kit.top.drive <= 1, `${kit.id}: saturazione ${kit.top.drive}`);
    assert.ok(kit.lead.drive >= 0 && kit.lead.drive <= 1, `${kit.id}: saturazione della melodia ${kit.lead.drive}`);
  }
});

await test('ogni zona del gioco punta a un kit esistente', () => {
  for (const [zone, id] of Object.entries(ZONE_KITS)) {
    assert.ok(KITS[id], `${zone}: kit ${id} inesistente`);
  }
  // Le dieci zone dei blocchi nuovi hanno tutte un kit dedicato.
  for (const block of LEVEL_BLOCKS) {
    assert.ok(ZONE_KITS[block.id], `${block.id}: zona senza kit`);
  }
  // Ogni kit di zona è usato da almeno una zona: niente kit orfani. I quattro
  // banchi dei remix vivono fuori dalle zone, e il loro posto è dichiarato.
  const used = new Set(Object.values(ZONE_KITS));
  const zoneKits = KIT_LIST.filter((kit) => kit.zone !== 'remix');
  for (const kit of zoneKits) assert.ok(used.has(kit.id), `${kit.id}: kit mai usato da una zona`);
  assert.equal(new Set(Object.values(ZONE_KITS)).size, zoneKits.length);
  assert.deepEqual(KIT_LIST.filter((kit) => kit.zone === 'remix').map((kit) => kit.id), REMIX_KITS);
});

await test('kitFor accetta id, zona e oggetto, e non inventa kit', () => {
  assert.equal(kitFor('sogni').id, 'onirico', 'la zona risolve al kit');
  assert.equal(kitFor('saloon').id, 'saloon', 'un id resta se stesso');
  assert.equal(kitFor('gondor').id, DEFAULT_KIT, 'zona ignota: default');
  assert.equal(kitFor(undefined).id, DEFAULT_KIT);
  assert.equal(kitFor(null).id, DEFAULT_KIT);
  assert.equal(kitFor(42).id, DEFAULT_KIT);
  const custom = { ...KITS.epico };
  assert.equal(kitFor(custom), custom, 'un oggetto kit passa intatto');
});

await test('tutti i cinquantanove livelli hanno un kit valido nella musica', () => {
  assert.equal(LEVELS.length, 59);
  for (const level of LEVELS) {
    assert.ok(level.music && typeof level.music === 'object', `${level.id}: musica mancante`);
    assert.ok(KITS[level.music.kit], `${level.id}: kit ${level.music.kit} inesistente`);
  }
  // La zona nuova e i cinque livelli legacy portano il kit della loro ambientazione.
  const byId = Object.fromEntries(LEVELS.map((level) => [level.id, level]));
  assert.equal(byId['sogni-1'].music.kit, 'onirico');
  assert.equal(byId['west-3'].music.kit, 'saloon');
  assert.equal(byId['finale-5'].music.kit, 'battaglia');
  assert.equal(byId['intro-1'].music.kit, 'paese');
  assert.equal(byId.gossolombolo.music.kit, 'paese');
  assert.equal(byId.carpaneto.music.kit, 'agreste');
  assert.equal(byId.pittolo.music.kit, 'saloon');
  assert.equal(byId.rapanui.music.kit, 'digitale');
  assert.equal(byId.marte.music.kit, 'epico');
  // Un blocco intero condivide il kit: è la zona a cambiare, non il livello.
  // Le eccezioni stanno nella zona finale, dove ogni scontro con un brano suo
  // porta il banco del brano: «Rosso Marte» in thrash, la corsa di bob in
  // assedio. Tre banchi, non uno.
  for (const block of LEVEL_BLOCKS) {
    const kits = new Set(block.levels.map((level) => level.music.kit));
    const expected = block.id === 'finale' ? 3 : 1;
    assert.equal(kits.size, expected, `${block.id}: kit diversi dentro la stessa zona`);
    if (block.id === 'finale') assert.deepEqual([...kits].sort(), ['battaglia', 'epico', 'thrash']);
  }
  assert.ok(NEW_LEVELS.every((level) => level.music.kit));
});

await test('kit diversi generano campioni diversi, lo stesso kit resta identico', () => {
  const country = buildSampleBank(44100, 'carpaneto');
  const urban = buildSampleBank(44100, 'rapanui');
  assert.equal(country.kit, 'agreste');
  assert.equal(urban.kit, 'digitale');
  const diff = (a, b) => {
    const length = Math.min(a.length, b.length);
    let count = 0;
    for (let i = 0; i < length; i += 1) if (Math.abs(a[i] - b[i]) > 1e-4) count += 1;
    return count;
  };
  for (const midi of [36, 38, 42, 51]) {
    assert.ok(diff(country.drums[midi], urban.drums[midi]) > 100, `tamburo ${midi} identico tra due kit`);
  }
  assert.ok(diff(country.keys[60], urban.keys[60]) > 200, 'il pad non cambia con la zona');
  // Determinismo: stesso kit, stessi campioni; e il banco dichiara il kit.
  const again = buildSampleBank(44100, 'agreste');
  assert.equal(again.kit, country.kit);
  const kick = country.drums[36];
  assert.deepEqual(Array.from(again.drums[36].slice(0, 64)), Array.from(kick.slice(0, 64)));
  // Gli effetti non dipendono dalla zona: sono sempre gli stessi one-shot.
  assert.deepEqual(
    Array.from(country.sfx.jump.slice(0, 32)),
    Array.from(buildSampleBank(44100, 'finale').sfx.jump.slice(0, 32)),
  );
});

await test('il banco accetta anche una zona o un id sconosciuto', () => {
  assert.equal(buildSampleBank(44100, 'natale').kit, 'campanelle');
  assert.equal(buildSampleBank(44100, 'salotto').kit, 'salotto');
  assert.equal(buildSampleBank(44100).kit, DEFAULT_KIT, 'senza argomento si parte dal paese');
  assert.equal(buildSampleBank(44100, 'tatooine').kit, DEFAULT_KIT);
});

await test('il motore e i livelli usano davvero i kit, senza file audio', () => {
  const engine = read('./src/audio-engine.js');
  assert.ok(engine.includes('applyKit'), 'il motore non applica i kit');
  assert.ok(engine.includes('kitFor'), 'il motore non risolve i kit');
  assert.ok(/playPatternLevel[\s\S]{0,200}applyKit\(music\.kit\)/.test(engine), 'playPatternLevel non applica il kit della traccia');
  assert.ok(/applyKit\(homeKit\)/.test(engine), 'la home non ha un kit');
  const levels = read('./src/levels.js');
  assert.ok(levels.includes('kitFor'), 'i livelli non risolvono i kit');
  const kits = read('./src/audio-kits.js');
  assert.ok(!/\.(mp3|ogg|wav|flac)['"]/i.test(kits), 'i kit devono restare parametrici, non file audio');
});

await test('il deserto suona western: legno secco, fischio e contrabbasso', async () => {
  const west = KITS.saloon;
  assert.match(west.name, /Deserto/, 'il kit del deserto si chiama per quello che è');
  assert.match(west.mood, /western/i, 'il carattere dichiara il genere');
  // Il banco è il più asciutto di tutti: code corte, metallo basso, niente click.
  const others = KIT_LIST.filter((kit) => kit.id !== 'saloon');
  const min = (pick) => Math.min(...others.map(pick));
  const max = (pick) => Math.max(...others.map(pick));
  assert.ok(west.hat.decay <= 0.02, 'hat cortissimo: spazzola, non charleston');
  assert.equal(west.hat.cutoff, Math.min(...KIT_LIST.map((kit) => kit.hat.cutoff)), 'hat più scuro di tutti: niente frizzio');
  assert.equal(west.ghost.decay, Math.min(...KIT_LIST.map((kit) => kit.ghost.decay)), 'bacchetta sul legno, non fantasma');
  assert.ok(west.kick.click <= min((kit) => kit.kick.click), 'la cassa non ha il click elettronico delle altre zone');
  assert.ok(west.pad.bright <= 0.32 && west.pad.bright < KITS.paese.pad.bright, 'pad buio: aria vuota');
  assert.ok(west.pad.duration >= 2.5 && west.pad.duration > KITS.paese.pad.duration, 'e lungo: il deserto non ha pareti');
  assert.ok(west.ride.base <= min((kit) => kit.ride.base), 'ride scuro, da chitarra tremolante');
  assert.ok(west.snare.noiseMix < KITS.paese.snare.noiseMix, 'rullante di legno: più corpo che fruscio');
  assert.ok(west.snare.tone > KITS.paese.snare.tone, 'tono alto, da rimshot');
  assert.ok(west.snare.decay < KITS.paese.snare.decay, 'e coda corta');
  assert.equal(west.lead.wave, 'sine', 'la melodia è un fischio, non una tromba');
  assert.equal(west.bass.wave, 'sine', 'basso tondo da contrabbasso');
  assert.ok(west.bass.cutoff < KITS.paese.bass.cutoff, 'senza brillantezza di synth');
  // I campioni veri rispettano il carattere: buchi corti e metallo spento.
  const bank = buildSampleBank(44100, 'west');
  const country = buildSampleBank(44100, 'band');
  assert.equal(bank.kit, 'saloon');
  assert.ok(bank.drums[42].length < country.drums[42].length, 'hat del deserto più secco di quello del paese');
  assert.ok(bank.drums[40].length < country.drums[40].length, 'fantasma più corto');
  assert.ok(bank.keys[60].length > country.keys[60].length, 'pad più lungo');
});

await test('il ride prende la fondamentale dal kit, e il valore di serie non cambia', async () => {
  const { renderRide } = await import('./src/audio-samples.js');
  const byDefault = renderRide(44100, { decay: 0.3 });
  const explicit = renderRide(44100, { decay: 0.3, base: 520 });
  assert.deepEqual(Array.from(byDefault.slice(0, 256)), Array.from(explicit.slice(0, 256)), '520 è il riferimento storico');
  const dark = renderRide(44100, { decay: 0.3, base: 372 });
  let changed = 0;
  for (let i = 0; i < Math.min(dark.length, explicit.length); i += 1) if (Math.abs(dark[i] - explicit[i]) > 1e-4) changed += 1;
  assert.ok(changed > 1000, 'una base più bassa deve cambiare davvero il metallo');
  const samples = read('./src/audio-samples.js');
  assert.ok(samples.includes('base = 520'), 'la base è un parametro con valore di serie');
  assert.ok(!/const base = 520;/.test(samples), 'la base non è più fissata dentro renderRide');
  // Un valore impossibile non fa esplodere il campione: torna al riferimento.
  const broken = renderRide(44100, { decay: 0.3, base: -4 });
  assert.deepEqual(Array.from(broken.slice(0, 128)), Array.from(explicit.slice(0, 128)));
});

console.log(`\n${passed} test kit superati`);
