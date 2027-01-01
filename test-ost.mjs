// L'OST: il catalogo delle tracce e l'aggancio al pannello.
//
// Qui si prova la parte che in Node si può provare davvero: che il catalogo
// copra tutte le tappe senza inventare niente, che ogni traccia sappia come
// farsi suonare, che i brani scritti portino le misure giuste, e che il
// pannello in index.html sia cablato al gioco. L'ascolto resta fuori: qui non
// c'è uscita audio, quindi i timbri e la resa si sentono nel gioco.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import { LEVELS, LEVEL_BLOCKS, INTRO_BLOCK } from './src/levels.js';
import { KITS, kitFor } from './src/audio-kits.js';
import { ZONE0_BPM, ZONE0_LENGTH, ZONE0_VARIANTS } from './src/zone0-chart.js';
import { MA_CHART_LENGTH, MIDI_CHART_LENGTH } from './src/midi-charts.js';
import { DNB_BPM } from './src/dnb.js';
import { PATTERN_LOOPS, PATTERN_STEPS, PATTERN_STEP_BEATS } from './src/audio-arranger.js';
import { OPENING_TUNE } from './src/track-names.js';
import { ROSSO_MARTE } from './src/marte-remix.js';
import { EPIC_BATTLE } from './src/finale-epic.js';
import { NOIR_CUE } from './src/noir-jazz.js';
import {
  CHART_TITLES, HOME_THEME, OST_GROUPS, OST_TRACKS, ostCount, ostKeyName,
  ostPlaySpec, ostSeconds, ostTrack, ostTrackByName,
} from './src/ost.js';

const read = (path) => readAll(new URL(path, import.meta.url));
let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

/* ---------- il catalogo ---------- */

test('il catalogo copre tutte le tappe, una volta sola', () => {
  const rows = OST_TRACKS.filter((track) => track.levelId);
  assert.equal(rows.length, LEVELS.length, `tappe in elenco: ${rows.length} su ${LEVELS.length}`);
  const ids = new Set(rows.map((track) => track.levelId));
  assert.equal(ids.size, LEVELS.length, 'una tappa compare due volte');
  for (const level of LEVELS) assert.ok(ids.has(level.id), `manca la tappa ${level.id}`);
});

test('ogni riga di tappa rispecchia i dati del livello', () => {
  for (const track of OST_TRACKS.filter((entry) => entry.levelId)) {
    const level = LEVELS.find((entry) => entry.id === track.levelId);
    const music = level.music || {};
    assert.equal(track.kit, music.kit, `${level.id}: kit diverso da quello del livello`);
    if (music.chart) {
      assert.equal(track.kind, 'chart', `${level.id}: il livello ha un brano scritto, la riga no`);
      assert.equal(track.chart, music.chart);
      assert.equal(track.variant, music.variant ?? 0);
    } else {
      assert.equal(track.kind, 'pattern', `${level.id}: il livello è procedurale, la riga no`);
      assert.equal(track.music.bpm, music.bpm);
      assert.equal(track.music.root, music.root);
      assert.equal(track.music.pat, music.pat ?? 0);
    }
  }
});

test('le righe dei brani scritti mostrano il titolo, non la sigla del file', () => {
  // La sigla serve alla ricerca e al MIDI, non a chi legge il pannello: al suo
  // posto va il titolo del brano, come nei titoli di coda.
  // I remix del tema del mago sono brani scritti anche loro, ma hanno un nome
  // loro: qui si controllano i tre MIDI e le variazioni di apertura.
  // I due brani di tappa non vengono dai MIDI: «Rosso Marte» (thrash) e «La
  // gara di bob» (assedio finale) portano il nome della tappa e il titolo del
  // tema nel dettaglio, quindi si controllano a parte.
  const battle = [ROSSO_MARTE, EPIC_BATTLE];
  // I cinque brani modali hanno un nome loro e un modo dichiarato: si
  // controllano in `test-modi.mjs`, qui non hanno una voce in CHART_TITLES.
  const charts = OST_TRACKS.filter((track) => track.kind === 'chart' && !track.chart.startsWith('ma-')
    && !track.chart.startsWith('modo-')
    && !battle.some((entry) => entry.id === track.chart) && track.chart !== NOIR_CUE.id);
  assert.ok(charts.length >= 4, `brani scritti in elenco: ${charts.length}`);
  for (const track of OST_TRACKS.filter((entry) => entry.chart?.startsWith('ma-'))) {
    assert.ok(track.name.startsWith("Marie Antoine's Theme"), `${track.id}: nome senza il tema del mago`);
    assert.equal(/brano scritto/i.test(track.where), false, `${track.id}: resta la formula «brano scritto»`);
  }
  // I due brani di tappa hanno il nome della tappa e il titolo del tema nel
  // dettaglio: si controllano a parte, come i remix del mago.
  const battleNames = { [ROSSO_MARTE.id]: 'Rosso Marte', [EPIC_BATTLE.id]: 'La gara di bob' };
  for (const spec of battle) {
    const rows = OST_TRACKS.filter((entry) => entry.chart === spec.id);
    assert.equal(rows.length, 1, `${spec.id}: una sola tappa suona il brano`);
    for (const track of rows) {
      assert.equal(track.name, battleNames[spec.id]);
      assert.ok(track.where.includes(spec.name), `${track.id}: manca il titolo del tema`);
      assert.equal(/brano scritto/i.test(track.where), false, `${track.id}: resta la formula «brano scritto»`);
    }
  }
  // Il jazz noir suona in tutte e cinque le tappe delle indagini: si controlla
  // a parte perché le righe sono cinque e non una.
  const noirRows = OST_TRACKS.filter((track) => track.chart === NOIR_CUE.id);
  assert.equal(noirRows.length, 5, `tappe delle indagini: ${noirRows.length}`);
  for (const track of noirRows) {
    assert.equal(track.bpm, NOIR_CUE.bpm);
    assert.ok(track.where.includes(NOIR_CUE.name), `${track.id}: manca il titolo del brano`);
    assert.equal(/brano scritto/i.test(track.where), false, `${track.id}: resta la formula «brano scritto»`);
  }
  for (const track of charts) {
    const title = track.chart === 'zone0' ? OPENING_TUNE : CHART_TITLES[track.chart].name;
    // Il titolo sta nel nome della riga o nel dettaglio, mai solo la sigla.
    assert.ok(`${track.name} ${track.where}`.includes(title), `${track.id}: manca il titolo «${title}»: ${track.name} / ${track.where}`);
    assert.equal(/brano scritto/i.test(track.where), false, `${track.id}: resta la formula «brano scritto»`);
  }
  // Una tappa della zona 1 dice il titolo, non «gto».
  const zone1 = OST_TRACKS.find((track) => track.levelId && track.chart === 'gto');
  assert.ok(zone1, 'nessuna tappa suona il primo tema di Grisbino');
  assert.ok(zone1.where.startsWith(`«${CHART_TITLES.gto.name}»`), `zona 1: ${zone1.where}`);
  assert.equal(/(^|[^a-z])gto([^a-z]|$)/i.test(zone1.where), false, `zona 1: sigla nella riga: ${zone1.where}`);
});

test('le tracce hanno id unici, nome, dettaglio e kit esistenti', () => {
  const ids = new Set();
  for (const track of OST_TRACKS) {
    assert.ok(track.id && !ids.has(track.id), `id doppio o mancante: ${track.id}`);
    ids.add(track.id);
    // «gt» e «ma» hanno due lettere: il nome corto è il nome del brano.
    assert.ok(typeof track.name === 'string' && track.name.trim().length >= 2, `${track.id}: nome mancante`);
    assert.ok(typeof track.where === 'string' && track.where.length > 8, `${track.id}: dettaglio mancante`);
    const kit = kitFor(track.kit);
    assert.ok(KITS[kit.id], `${track.id}: kit sconosciuto ${track.kit}`);
    assert.ok(['home', 'remix', 'chart', 'pattern'].includes(track.kind), `${track.id}: tipo ${track.kind}`);
  }
  assert.equal(ostCount(), OST_TRACKS.length);
});

test('i gruppi sono sedici: home, brani, remix, zona 0, dieci zone, modi e legacy', () => {
  assert.equal(OST_GROUPS.length, 16, `gruppi: ${OST_GROUPS.length}`);
  assert.deepEqual(OST_GROUPS.slice(0, 3).map((group) => group.id), ['menu', 'scritti', 'remix']);
  const introIndex = OST_GROUPS.findIndex((group) => group.id === 'zona-0');
  assert.equal(introIndex, 3);
  assert.equal(OST_GROUPS[introIndex].label, `Zona 0 · ${INTRO_BLOCK.name}`);
  // Il gruppo dei brani si chiama come li chiama il resto del progetto
  // («trascritti», mai «scritti»), e chi lo cita usa quel nome: se cambia,
  // il rimando nella nota della zona 0 deve cambiare con lui.
  assert.equal(OST_GROUPS[1].label, 'Brani trascritti');
  assert.ok(OST_GROUPS[introIndex].note.includes(`«${OST_GROUPS[1].label}»`), 'la nota della zona 0 rimanda al gruppo con un nome vecchio');
  // La nota dice cosa c'è dentro e non si scusa per quello che manca.
  assert.equal(OST_GROUPS[1].note.includes('gruppo suo'), false, 'la nota dei brani è tornata a parlare del gruppo della home');
  for (let i = 0; i < LEVEL_BLOCKS.length; i += 1) {
    const group = OST_GROUPS[introIndex + 1 + i];
    assert.equal(group.id, `zona-${i + 1}`);
    assert.ok(group.label.includes(LEVEL_BLOCKS[i].name), `zona ${i + 1}: nome del blocco assente`);
    assert.equal(group.tracks.length, LEVEL_BLOCKS[i].levels.length, `zona ${i + 1}: tappe mancanti`);
  }
  assert.equal(OST_GROUPS[OST_GROUPS.length - 1].id, 'legacy');
  for (const group of OST_GROUPS) {
    assert.ok(group.label.trim().length > 2, `${group.id}: senza etichetta`);
    assert.ok(group.tracks.length > 0, `${group.id}: gruppo vuoto`);
  }
});

/* ---------- i brani scritti ---------- */

test('il remix drum and bass sta nella home, a 174 BPM e metà durata', () => {
  const menu = OST_GROUPS[0];
  assert.deepEqual(menu.tracks.map((track) => track.id), ['home', 'home-remix']);
  const home = ostTrack('home');
  const remix = ostTrack('home-remix');
  assert.equal(remix.kind, 'remix');
  assert.equal(remix.bpm, DNB_BPM);
  assert.equal(remix.bpm, 174);
  assert.equal(remix.bars, home.bars);
  // Il remix è il tema su un altro passo: stesse battute, quasi metà durata
  // (88 BPM non è esattamente metà di 174, quindi si confronta il calcolo vero).
  const expected = (remix.bars * 4 * 60) / remix.bpm;
  assert.ok(Math.abs(remix.seconds - expected) < 0.01, `${remix.seconds} contro ${expected}`);
  assert.ok(remix.seconds < home.seconds * 0.55, `${remix.seconds} contro ${home.seconds}`);
  assert.ok(remix.where.includes('174 BPM') && remix.where.includes('44,1 s'), remix.where);
  assert.equal(ostTrackByName('dnb').id, 'home-remix');
  assert.equal(ostTrackByName('remix').id, 'home-remix');
  assert.deepEqual(ostPlaySpec(remix), { kind: 'remix', kit: remix.kit, id: 'home-remix' });
});

test('le cinque variazioni di Jingle Balls portano le tappe in cui suonano', () => {
  const variants = OST_TRACKS.filter((track) => track.id.startsWith('zone0-'));
  assert.equal(variants.length, ZONE0_VARIANTS.length, `variazioni: ${variants.length}`);
  for (const [index, track] of variants.entries()) {
    assert.equal(track.kind, 'chart');
    assert.equal(track.chart, 'zone0');
    assert.equal(track.variant, index);
    assert.equal(track.bpm, ZONE0_BPM);
    assert.equal(track.seconds, ZONE0_LENGTH);
    // La frase sui timbri sta nel `note`: la riga dell'elenco tiene i dati.
    // La variante zero si chiama «base» e non dice niente: la sua nota spiega
    // la griglia che resta uguale nelle altre quattro.
    assert.equal(typeof track.note, 'string', `variazione ${index}: nota assente`);
    if (index === 0) {
      assert.ok(track.note.includes('La griglia com'), `variazione 0: nota senza griglia (${track.note})`);
    } else {
      const timbri = ZONE0_VARIANTS[index].name.replace(/^boss:\s*/, '');
      assert.ok(track.note.includes(timbri), `variazione ${index}: timbro assente (${track.note})`);
    }
    assert.equal(/[.!?]\s/.test(track.where), false, `variazione ${index}: frase nella riga (${track.where})`);
    assert.ok(track.where.includes('110 BPM'));
  }
  // La prima variazione è «base» e suona nella prima lezione.
  assert.ok(variants[0].where.includes('Scalzo nel cortile'), 'la variazione base non cita la prima lezione');
});

test('gto, gt e ma sono in elenco con le misure vere', () => {
  const gto = ostTrack('chart-gto');
  const gt = ostTrack('chart-gt');
  const ma = ostTrack('chart-ma');
  for (const [slug, track] of Object.entries({ gto, gt, ma })) {
    assert.ok(track, `manca ${slug}`);
    assert.equal(track.kind, 'chart');
    assert.equal(track.chart, slug);
    assert.equal(track.name, CHART_TITLES[slug].name);
    assert.ok(track.where.includes(CHART_TITLES[slug].sub), `${slug}: sottotitolo assente`);
  }
  assert.equal(gto.seconds, MIDI_CHART_LENGTH);
  assert.equal(gt.seconds, MIDI_CHART_LENGTH);
  assert.equal(ma.seconds, MA_CHART_LENGTH);
  assert.equal(gto.bpm, 90);
  assert.equal(ma.bpm, 123);
  assert.ok(ma.where.includes('26 battute'), `il tema del mago non dichiara le battute: ${ma.where}`);
});

test('i brani hanno il titolo vero, e la sigla del file resta cercabile', () => {
  assert.equal(ostTrack('chart-gto').name, "Grisbino's Theme/Olson");
  assert.equal(ostTrack('chart-gt').name, "Grisbino's Theme");
  assert.equal(ostTrack('chart-ma').name, "Marie Antoine's Theme");
  assert.equal(CHART_TITLES.gto.name, "Grisbino's Theme/Olson");
  assert.equal(ostTrack('zone0-0').name, 'Jingle Balls · variazione 1');
  // La sigla del file resta un modo di cercare, anche se non è più il titolo.
  assert.equal(ostTrack('chart-gto').code, 'gto');
  assert.equal(ostTrackByName('gto').id, 'chart-gto');
  assert.equal(ostTrackByName('gt').id, 'chart-gt');
  assert.equal(ostTrackByName('olson').id, 'chart-gto');
  assert.equal(ostTrackByName('grisbino').id, 'chart-gto');
  assert.equal(ostTrackByName('marie antoine').id, 'chart-ma');
  assert.equal(ostTrackByName('jingle balls').id, 'zone0-0');
  // Le righe delle lezioni citano il brano di apertura con il titolo vero.
  const lesson = OST_TRACKS.find((track) => track.levelId === LEVELS[0].id);
  assert.ok(lesson.where.startsWith(`«${OPENING_TUNE}»`), `prima lezione: ${lesson.where}`);
});

test('il tema della home è una traccia sua, in boom bap a 88 BPM', () => {
  const home = ostTrack('home');
  assert.ok(home, 'manca il tema della home');
  assert.equal(home.kind, 'home');
  assert.equal(home.bpm, HOME_THEME.bpm);
  assert.equal(home.bars, HOME_THEME.bars);
  assert.ok(home.where.includes('32 battute'), `battute assenti: ${home.where}`);
  assert.ok(home.where.includes('88 BPM'));
});

/* ---------- come si suona una traccia ---------- */

test('ogni traccia sa farsi suonare, e chi non c è non inventa niente', () => {
  const home = ostPlaySpec(ostTrack('home'));
  assert.deepEqual({ kind: home.kind, kit: home.kit }, { kind: 'home', kit: HOME_THEME.kit });

  const chart = ostPlaySpec(ostTrack('zone0-3'));
  assert.equal(chart.kind, 'chart');
  assert.equal(chart.chart, 'zone0');
  assert.equal(chart.variant, 3);
  assert.ok(chart.kit, 'manca il kit del brano');

  const midi = ostPlaySpec(ostTrack('chart-ma'));
  assert.equal(midi.chart, 'ma');

  const patternRow = OST_TRACKS.find((track) => track.kind === 'pattern');
  assert.ok(patternRow, 'nessuna riga procedurale nel catalogo');
  const pattern = ostPlaySpec(patternRow);
  assert.equal(pattern.kind, 'pattern');
  assert.equal(pattern.music.kit, patternRow.kit);
  assert.ok(Number.isFinite(pattern.music.bpm) && Number.isFinite(pattern.music.root));

  assert.equal(ostPlaySpec(null), null);
  assert.equal(ostPlaySpec({ kind: 'boh' }), null);
  assert.equal(ostTrack('non-esiste'), null);
});

test('si cerca una traccia per nome, anche a metà parola', () => {
  assert.equal(ostTrackByName('gto').id, 'chart-gto');
  assert.equal(ostTrackByName('Tema della home').id, 'home');
  assert.equal(ostTrackByName('  tema della HOME  ').id, 'home');
  assert.equal(ostTrackByName('marie').id, 'chart-ma');
  assert.equal(ostTrackByName(''), null);
  assert.equal(ostTrackByName('zzz'), null);
});

/* ---------- nomi delle note e durate ---------- */

test('la tonica si legge in italiano con l ottava', () => {
  assert.equal(ostKeyName(45), 'LA2');
  assert.equal(ostKeyName(46), 'LA#2');
  assert.equal(ostKeyName(55), 'SOL3');
  assert.equal(ostKeyName(60), 'DO4');
  assert.equal(ostKeyName(61), 'DO#4');
  assert.equal(ostKeyName(58), 'LA#3');
  assert.equal(ostKeyName(NaN), '—');
});

test('i secondi si scrivono con la virgola, senza zeri inutili', () => {
  assert.equal(ostSeconds(90.667), '90,7 s');
  assert.equal(ostSeconds(101.463), '101,5 s');
  assert.equal(ostSeconds(0), '—');
  assert.equal(ostSeconds(undefined), '—');
});

/* ---------- peso: nessun file audio, niente eventi costruiti all avvio ---------- */

test('nei dettagli delle tracce i generi restano in inglese', () => {
  // Le righe del pannello si leggono: dentro non ci devono essere traduzioni
  // parola per parola dei nomi dei generi. Il two step è il primo caso, e il
  // test lo blocca su tutte le tracce, non solo su quella del mago.
  for (const track of OST_TRACKS) {
    const visible = `${track.where || ''} ${track.note || ''}`;
    assert.equal(/due passi/i.test(visible), false, `${track.id}: dettaglio con «due passi» (${visible})`);
  }
  const dnb = OST_TRACKS.find((track) => track.id === 'ma-dnb');
  assert.ok(dnb, 'manca il remix drum and bass del tema del mago');
  // Il genere e i BPM stanno nella riga, la descrizione del groove nel note.
  assert.match(`${dnb.where} ${dnb.note}`, /two step/);
  assert.match(dnb.where, /kit Two step e sub/);
  assert.equal(/[.!?]\s/.test(dnb.where), false, `frase nella riga: ${dnb.where}`);
});

test('le righe del pannello sono dati, le descrizioni stanno nel note', () => {
  // La regola nata dalle varianti modali: una riga lunga 227 caratteri non si
  // legge in un elenco. Nella riga restano genere o modo, misure, BPM, durata e
  // banco; il carattere del brano, quando c'è, sta nel `note`, che il player
  // mostra sotto il titolo. Il controllo è su tutto il catalogo, non su un
  // gruppo: una riga nuova con una frase dentro non passa.
  for (const track of OST_TRACKS) {
    assert.equal(/[.!?]\s/.test(track.where || ''), false, `${track.id}: frase nella riga (${track.where})`);
    assert.ok((track.where || '').length <= 170, `${track.id}: riga da ${track.where.length} caratteri`);
  }
  for (const group of ['modi', 'remix', 'scritti']) {
    for (const track of OST_TRACKS.filter((entry) => entry.group === group)) {
      assert.ok(track.where.length <= 130, `${track.id}: riga da ${track.where.length} caratteri`);
    }
  }
  // Il note non è un doppione: chi ce l'ha lo ha perché dice qualcosa in più.
  const withNote = OST_TRACKS.filter((track) => track.note);
  assert.ok(withNote.length >= 15, `tracce con note: ${withNote.length}`);
  for (const track of withNote) assert.ok(track.note.length >= 3, `${track.id}: note troppo corto`);
});

test('l OST non aggiunge file audio e non costruisce i brani all avvio', () => {
  const files = readdirSync(new URL('./src', import.meta.url));
  for (const name of files) assert.ok(!/\.(mp3|ogg|wav|m4a|flac|opus)$/i.test(name), `file audio nel progetto: ${name}`);
  const assets = readdirSync(new URL('./src/assets', import.meta.url));
  for (const name of assets) assert.ok(!/\.(mp3|ogg|wav|m4a|flac|opus)$/i.test(name), `campione audio: ${name}`);
  // Il catalogo importa solo costanti: se chiamasse midiChart() costruirebbe
  // quattromila eventi a ogni avvio della pagina per un pannello che forse
  // nessuno apre.
  const source = read('./src/ost.js');
  assert.ok(!/midiChart\s*\(/.test(source), 'ost.js costruisce i brani all avvio');
  assert.ok(!/zone0Events\s*\(/.test(source), 'ost.js costruisce il brano di zona 0 all avvio');
});

/* ---------- pannello e cablaggio ---------- */

test('il pannello OST esiste, con elenco, schermo, comandi e chiusura', () => {
  const html = read('./index.html');
  assert.match(html, /<button id="btn-ost" class="hub-item" type="button">OST<\/button>/, 'manca il pulsante nel menu');
  assert.match(html, /<div id="ost" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="ost-title">/, 'manca il pannello');
  assert.match(html, /<h2 id="ost-title">OST<\/h2>/);
  assert.match(html, /id="ost-count"/);
  assert.match(html, /id="ost-now"/);
  assert.match(html, /id="ost-now-meta"/);
  assert.match(html, /id="ost-note"/);
  assert.match(html, /id="btn-ost-stop"[^>]*disabled/);
  assert.match(html, /id="btn-ost-close"/);
  // Il pannello sta fuori dal menu: dentro #menu si aprirebbe con l hub.
  const menu = html.slice(html.indexOf('<div id="menu"'), html.indexOf('<div id="ost"'));
  assert.ok(!menu.includes('id="ost"'), 'il pannello è finito dentro il menu');
});

test('main.js apre, suona e ferma l OST dalle stesse strade del gioco', () => {
  const main = read('./src/main.js');
  assert.match(main, /else if \(name === 'ost'\) \{/, 'openPanel non conosce l OST');
  assert.match(main, /spec\.kind === 'remix'/, 'playOstTrack non conosce il remix');
  assert.match(main, /audioBridge\.menuRemix\(true\)/, 'il remix non passa dal bridge');
  assert.match(main, /ui\.openOst\(\{/, 'openPanel non apre il pannello');
  assert.match(main, /onPlay: \(track\) => \{ api\.ostPlayer\.play\(api\.ostIndexOf\(track\)\); \}/, 'la riga non passa dal player');
  assert.match(main, /onToggle: \(\) => \{ api\.ostPlayer\.toggle\(\); \}/, 'il play non passa dal player');
  assert.match(main, /onNext: \(\) => \{ api\.ostPlayer\.next\(\); \}/, 'avanti non passa dal player');
  assert.match(main, /onPrev: \(\) => \{ api\.ostPlayer\.back\(\); \}/, 'indietro non passa dal player');
  assert.match(main, /onMode: \(id\) => \{ api\.ostPlayer\.setMode\(id\); ui\.setOstMode\(id\); ui\.setOstModeNote\(id\); \}/, 'la modalità non arriva a player e UI');
  assert.match(main, /ostPlayer\.tick\(dt\)/, 'il player non riceve il tempo del loop');
  assert.match(main, /ui\.setOstProgress\(ostPlayer\.progress\(\)\)/, 'la barra non legge il player');
  assert.match(main, /createOstPlayer\(\{/, 'manca il player');
  assert.match(main, /audioBridge\.playChartLevel\(charted\.track, \{ kit: spec\.kit, timbres: charted\.timbres \}\)/, 'i brani non passano dal motore');
  assert.match(main, /audioBridge\.playPatternLevel\(spec\.music\)/, 'le griglie non passano dal motore');
  assert.match(main, /audioBridge\.menuMusic\(true\)/, 'il tema della home non usa la via del menu');
  assert.match(main, /if \(g\.state === 'ost'\) api\.ostPlayer\.stop\(\);/, 'chiudendo il pannello la musica resterebbe accesa');
  assert.match(main, /else if \(g\.state === 'ost'\) overlay = ui\.ost;/, 'la tastiera non naviga il pannello');
  assert.match(main, /'commands', 'ost', 'settings', 'team'\]\.includes\(g\.state\)/, 'Escape non chiude l OST');
  assert.match(main, /getElementById\('btn-ost'\)\?\.addEventListener/, 'il pulsante del menu non è cablato');
});

test('la UI accende la riga giusta e scrive il dettaglio della traccia', () => {
  const ui = read('./src/ui.js');
  assert.match(ui, /renderOst\(handlers = \{\}\)/, 'manca renderOst');
  assert.match(ui, /this\.ostHandlers\?\.onPlay\?\.\(track\)/, 'la riga non chiama il gestore');
  assert.match(ui, /row\.dataset\.ostId = track\.id/, 'la riga non porta il proprio id');
  assert.match(ui, /row\.classList\?\.toggle\('playing'/, 'la riga in riproduzione non si accende');
  assert.match(ui, /if \(stop\) stop\.disabled = !track;/, 'Ferma non si accende con la traccia');
  assert.match(ui, /this\.ostHandlers = handlers;/, 'i gestori non vengono conservati');
});

test('lo spettro arriva dai due motori, e senza analyser resta null', () => {
  const engine = read('./src/audio-engine.js');
  assert.match(engine, /new Tone\.Analyser\(\{ type: 'fft', size: 64 \}\)/, 'il motore retro non ha l analyser');
  assert.match(engine, /compressor\.connect\(analyser\)/, 'l analyser non ascolta il master');
  assert.match(engine, /getSpectrum\(bars = 32\)/, 'manca getSpectrum');
  const bridge = read('./src/audio-bridge.js');
  assert.match(bridge, /spectrum\(size = 32\)/, 'il bridge non espone lo spettro');
  const fallback = read('./src/audio.js');
  assert.match(fallback, /ensureAnalyser\(fftSize = 128\)/, 'la riserva WebAudio non ha l analyser');
  assert.match(fallback, /spectrum\(bars = 32\)/, 'la riserva WebAudio non espone lo spettro');
});

test('ogni traccia dichiara quanto dura, griglie comprese', () => {
  // La durata non è un dettaglio da pannello: è quella che fa scattare la
  // sfumatura e il passaggio alla traccia successiva. Senza, la coda si ferma.
  for (const track of OST_TRACKS) {
    assert.ok(Number(track.seconds) > 0, `${track.id}: durata mancante`);
  }
  const levelTracks = OST_TRACKS.filter((track) => track.levelId);
  assert.equal(levelTracks.length, LEVELS.length, 'una traccia per tappa, senza buchi');
  for (const track of levelTracks) {
    assert.ok(['pattern', 'chart'].includes(track.kind), `${track.id}: tipo sconosciuto ${track.kind}`);
  }
  const patterns = OST_TRACKS.filter((track) => track.kind === 'pattern');
  // Quante griglie escono dipende dal sorteggio del seme di sessione
  // (src/midi-charts.js, sessionSeed): cambia a ogni caricamento della pagina,
  // quindi qui si controlla che siano la maggioranza delle tappe, non il dado
  // di oggi. Fissare un numero esatto rendeva il test intermittente (39, 41, 42).
  assert.ok(patterns.length >= levelTracks.length * 0.6, `griglie in elenco: ${patterns.length} su ${levelTracks.length}`);
  for (const track of patterns) {
    const expected = (PATTERN_LOOPS * PATTERN_STEPS * PATTERN_STEP_BEATS * 60) / track.bpm;
    assert.ok(Math.abs(track.seconds - expected) < 0.001, `${track.id}: ${track.seconds} contro ${expected}`);
    assert.equal(track.bars, PATTERN_LOOPS, `${track.id}: battute dichiarate ${track.bars}`);
    assert.ok(track.where.includes(`${track.seconds.toFixed(1).replace('.', ',')} s`), `${track.id}: durata assente dalla riga: ${track.where}`);
    assert.ok(track.where.includes(`${PATTERN_LOOPS} battute`), `${track.id}: battute assenti dalla riga: ${track.where}`);
  }
});

console.log(`\n${passed} test dell OST passati`);
