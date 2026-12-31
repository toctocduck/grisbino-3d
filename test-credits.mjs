import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import { CREDITS, FINAL_LEVEL, isFinaleLevel, creditsFor, creditsLines } from './src/credits.js';
import { LEVELS, ARCHIVE_START, NEW_START, NEW_LEVEL_COUNT } from './src/levels.js';
import { OPENING_TUNE, TRACK_TITLES, trackTitles } from './src/track-names.js';
import { CHART_TITLES, ostTrack } from './src/ost.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));
const all = creditsLines().join(' \n ');

test('i titoli di coda arrivano solo dopo l’ultima tappa delle dieci zone', () => {
  assert.equal(FINAL_LEVEL.id, 'finale-5');
  assert.equal(FINAL_LEVEL, LEVELS[ARCHIVE_START - 1]);
  assert.equal(ARCHIVE_START - NEW_START, NEW_LEVEL_COUNT);
  assert.equal(isFinaleLevel(FINAL_LEVEL), true);
  assert.equal(isFinaleLevel(LEVELS[ARCHIVE_START - 2]), false);
  assert.equal(isFinaleLevel(LEVELS[0]), false);
  assert.equal(isFinaleLevel(null), false);
  assert.equal(isFinaleLevel({}), false);
  // Archivio e lezioni non chiudono l'avventura.
  for (const level of LEVELS.filter((entry) => entry.tutorial || entry.legacy)) {
    assert.equal(creditsFor(level), null, level.id);
  }
  assert.equal(creditsFor(FINAL_LEVEL), CREDITS);
});

test('sezioni e righe sono piene, leggibili e senza segnaposto', () => {
  assert.equal(CREDITS.title, 'Titoli di coda');
  assert.ok(CREDITS.subtitle.length > 10);
  assert.ok(CREDITS.sections.length >= 7, `sezioni: ${CREDITS.sections.length}`);
  const titles = new Set();
  for (const section of CREDITS.sections) {
    assert.ok(section.title && section.title.length <= 40, `titolo sezione: ${section.title}`);
    titles.add(section.title);
    assert.ok(section.lines.length >= 1, `${section.title}: sezione vuota`);
    for (const line of section.lines) {
      assert.ok(line.trim().length >= 10, `${section.title}: riga troppo corta`);
      assert.ok(line.length <= 220, `${section.title}: riga di ${line.length} caratteri`);
      assert.ok(!/\{|\}|TODO|FIXME|lorem/i.test(line), `${section.title}: segnaposto in «${line}»`);
    }
  }
  assert.equal(titles.size, CREDITS.sections.length, 'sezioni con lo stesso titolo');
  assert.ok(CREDITS.footer.includes('MIT') && CREDITS.footer.includes('Tommaso Croce'));
  assert.equal(all.includes('  '), false);
});

test('i crediti nominano davvero quello che il gioco carica', () => {
  for (const token of ['three.js', 'MIT', 'threejs.org', 'Vite', 'Tone.js', '@tonejs/midi', 'jsDelivr', 'Node.js']) {
    assert.ok(all.includes(token), `manca ${token}`);
  }
  assert.ok(all.includes('Silkscreen') && all.includes('Jason Kottke'), 'manca il font');
  assert.ok(all.includes('SIL Open Font License') && all.includes('Google Fonts'));
  assert.ok(all.includes('WebAudio'), 'manca la sintesi audio');
  assert.ok(all.includes('GitHub Pages') && all.includes('GitHub Actions'));
  assert.ok(all.includes('WebView'), 'manca la nota sull’APK');
});

test('il libro è citato per esteso, con autori e editore', () => {
  assert.ok(all.includes('Il Ciclo di Grisbino'), 'manca il titolo del libro');
  assert.ok(all.includes('T-Boy'), 'manca T-Boy');
  assert.ok(all.includes('ChatGippitì 2.0'), 'manca la co-autrice');
  assert.ok(all.includes('Petites Maisons Books'), 'manca l’editore');
  assert.ok(all.includes('cagibi.petitesmaisons.it/cdg/'), 'manca il link al libro');
  // La provenienza resta distinta: il libro dà i personaggi, il gioco il resto.
  assert.ok(/parafrasi/i.test(all), 'manca la nota sulle parafrasi');
});

test('quello che dichiara il progetto combacia con i file', () => {
  const pkg = JSON.parse(read('./package.json'));
  assert.match(String(pkg.dependencies.three), /\^?0\.170/);
  assert.ok(all.includes('0.170'), 'la versione di three.js nei crediti non torna');
  const audio = read('./src/audio-bridge.js');
  assert.ok(audio.includes('cdn.jsdelivr.net/npm/tone@15'), 'Tone non arriva da jsDelivr 15');
  assert.ok(audio.includes('@tonejs/midi@2'), 'manca @tonejs/midi 2');
  const html = read('./index.html');
  assert.ok(html.includes('family=Pixelify+Sans'), 'il font di serie non è Pixelify Sans');
  const levels = LEVELS.length;
  assert.ok(!all.includes(`${levels + 1} tappe`), 'conteggio delle tappe sbagliato nei crediti');
  assert.ok(all.includes('60 tappe'), 'mancano le 60 tappe');
});

test('la pagina ha il pannello dei titoli e la UI lo riempie', () => {
  const html = read('./index.html');
  for (const id of ['credits', 'credits-title', 'credits-sub', 'credits-body', 'credits-footer', 'btn-credits-menu']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  const ui = read('./src/ui.js');
  assert.match(ui, /renderCredits\(credits, stats = \{\}, onMenu\)/);
  assert.match(ui, /credits-section/);
  assert.match(ui, /this\.credits = \$\('credits'\)/);
  const main = read('./src/main.js');
  assert.ok(importsFrom(main, 'creditsFor', './credits.js') && importsFrom(main, 'CREDITS', './credits.js'));
  assert.match(main, /function openCredits\(credits, stats = \{\}\)/);
  assert.match(main, /if \(credits\) \{ openCredits\(credits, stats\); return; \}/);
  assert.match(main, /g\.state = 'credits'/);
  const css = read('./src/style.css');
  assert.match(css, /#credits \{/);
  assert.match(css, /\.credits-body \{/);
});

test('i titoli dei brani sono gli stessi nell OST e nei crediti', () => {
  // Una fonte sola: se un titolo cambia, cambia in entrambi gli elenchi.
  assert.ok(all.includes(OPENING_TUNE), `manca ${OPENING_TUNE}`);
  for (const title of trackTitles()) assert.ok(all.includes(title), `manca ${title}`);
  for (const [slug, entry] of Object.entries(CHART_TITLES)) {
    assert.equal(entry.name, TRACK_TITLES[slug], `${slug}: titolo diverso fra crediti e OST`);
    assert.equal(ostTrack(`chart-${slug}`).name, entry.name, `${slug}: la riga dell OST non usa il titolo`);
  }
  // Il brano di apertura si chiama come la traccia del catalogo.
  assert.ok(ostTrack('zone0-0').name.startsWith(OPENING_TUNE));
  // La musica ha un autore, e sono i crediti a dirlo.
  assert.ok(all.includes('Musica, arrangiamenti e composizione: Tommaso Croce'), 'manca il credito del compositore');
  // Nessuna riga rimanda alla sigla del file: sotto gli occhi va il titolo.
  assert.equal(/brano scritto|sigla/i.test(all), false, 'nei crediti resta il gergo della sigla');
  assert.ok(all.includes('brani originali di Tommaso Croce'), 'manca il credito del tema della home');
  // Il frammento citato in «Grisbino’s Theme/Olson» ha un autore, e non è del progetto.
  assert.ok(all.includes('Boards of Canada') && all.includes('Warp Records'), 'manca l’attribuzione di Olson');
  assert.ok(/nessun audio del disco originale/.test(all), 'manca la nota sul master');
  // I crediti non sono un manuale: niente nomi di file, sigle o script di export.
  assert.equal(/file MIDI|sigle|Standard MIDI File|a runtime dal codice/.test(all), false, 'nota tecnica nei crediti');
});

test('i crediti si aprono dal menu, non solo a fine avventura', () => {
  const html = read('./index.html');
  for (const id of ['btn-credits-home', 'btn-credits-hub']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  assert.match(html, /class="home-credits"><button id="btn-credits-home" class="credits-link" type="button">Titoli di coda e crediti<\/button>/);
  // La label è un pulsante, non un collegamento a una pagina che non esiste.
  assert.equal(/<a [^>]*>Titoli di coda/.test(html), false, 'i crediti non devono essere un link');
  const main = read('./src/main.js');
  assert.match(main, /function openCreditsPanel\(\)/);
  assert.match(main, /function closeCreditsPanel\(\)/);
  // Dentro una lambda, non per valore: api si riempie dopo le create*Screen e
  // il gestore legato per valore era undefined, cioè il pulsante morto (0.105.0).
  assert.match(main, /getElementById\('btn-credits-home'\)\?\.addEventListener\('click', \(\) => api\.openCreditsPanel\(\)\)/);
  assert.match(main, /getElementById\('btn-credits-hub'\)/);
  assert.match(main, /g\.state === 'credits' && creditsReturn/);
  // Dal menu il pannello non finge una partita finita.
  assert.match(main, /subtitle: 'Chi ha fatto il gioco, la musica e il libro\.'/);
  const ui = read('./src/ui.js');
  assert.match(ui, /const line = stats\.subtitle \|\| credits\.subtitle;/);
  const css = read('./src/style.css');
  assert.match(css, /\.credits-link \{/);
  assert.match(css, /#home \.home-credits \{/);
});

test('i titoli non bloccano il resto del gioco', () => {
  const main = read('./src/main.js');
  // Il pannello di fine livello resta per tutte le altre tappe.
  assert.match(main, /ui\.renderComplete\(stats, next >= 0,/);
  // La navigazione da controller conosce la nuova schermata.
  assert.match(main, /else if \(g\.state === 'credits'\) overlay = ui\.credits;/);
  // Tornando al menu il pannello sparisce.
  assert.match(main, /ui\.closeCinema\(\); ui\.show\(ui\.credits, false\);/);
});
