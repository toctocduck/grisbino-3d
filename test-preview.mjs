// L'anteprima dei link: quello che vede chi riceve l'indirizzo su Telegram,
// Discord o Slack, senza aprire il gioco.
//
// La card la costruiscono i meta tag della pagina, quindi si provano leggendo
// index.html: testo breve e stabile, nessun numero di build, nessuna menzione
// di pacchetti non ufficiali, open graph coerente con <title> e description.
// Quello che non si può provare qui è l'aspetto della card nel client: quello
// dipende dai server di Telegram, che la tiene in cache e la ricostruisce solo
// quando scade o quando gliela si fa scadere.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';

const read = (path) => readAll(new URL(path, import.meta.url));
let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const html = read('./index.html');
const head = html.slice(0, html.indexOf('</head>'));
const body = html.slice(html.indexOf('</head>'));

/* ---------- lettura dei meta ---------- */

function metaContent(attr, name) {
  const tag = head.match(new RegExp(`<meta\\s+${attr}="${name}"\\s+content="([^"]*)"\\s*/?>`));
  return tag ? tag[1] : null;
}

const description = metaContent('name', 'description');
const ogTitle = metaContent('property', 'og:title');
const ogDescription = metaContent('property', 'og:description');
const ogUrl = metaContent('property', 'og:url');
const ogType = metaContent('property', 'og:type');
const ogSite = metaContent('property', 'og:site_name');
const ogLocale = metaContent('property', 'og:locale');
const ogImage = metaContent('property', 'og:image');
const twitterCard = metaContent('name', 'twitter:card');
const titleTag = head.match(/<title>([^<]*)<\/title>/);
const title = titleTag ? titleTag[1] : null;

/* ---------- description: corta, stabile, senza build né APK ---------- */

test('la description c\'è, resta breve e dice di cosa si tratta', () => {
  assert.ok(description, 'manca meta name="description"');
  assert.ok(description.length <= 200, `description troppo lunga per una card: ${description.length} caratteri`);
  assert.match(description, /three\.js/, 'la description non dice che è un gioco three.js');
  assert.match(description, /Grisbino/, 'la description non nomina Grisbino');
  assert.ok(/[.!?]$/.test(description.trim()), 'la description non chiude la frase');
});

test('la description non porta il numero di build: la card non deve invecchiare', () => {
  assert.ok(!/build/i.test(description), `la description nomina la build: ${description}`);
  assert.ok(!/\d+\.\d+\.\d+/.test(description), `la description porta un numero di versione: ${description}`);
  // La versione vive in public/build.txt, che è il posto in cui il deploy si verifica.
  assert.match(read('./public/build.txt').trim(), /^\d+\.\d+\.\d+$/, 'build.txt non contiene una versione');
});

test('la description non promette pacchetti non ufficiali', () => {
  assert.ok(!/apk/i.test(description), `la description nomina l'APK: ${description}`);
  assert.ok(!/android/i.test(description), `la description nomina Android: ${description}`);
  assert.ok(!/scarica|download|install/i.test(description), `la description invita a scaricare qualcosa: ${description}`);
});

test('la description non promette il telefono nel browser', () => {
  // Sul telefono la pagina mostra il manifesto: l'unica strada dichiarata è la
  // build app, che non è un pacchetto ufficiale. La card non deve suggerire altro.
  assert.match(description, /da PC/, 'la description non dice da dove si gioca');
  assert.ok(!/da telefono|dal telefono|smartphone/i.test(description), `la description promette il telefono: ${description}`);
});

/* ---------- open graph: coerente, non duplicato, non nel body ---------- */

test('open graph e Twitter card sono dichiarati nel head', () => {
  assert.ok(ogType, 'manca og:type');
  assert.ok(ogSite, 'manca og:site_name');
  assert.ok(ogTitle, 'manca og:title');
  assert.ok(ogDescription, 'manca og:description');
  assert.ok(ogUrl, 'manca og:url');
  assert.ok(ogLocale, 'manca og:locale');
  assert.equal(twitterCard, 'summary', 'manca twitter:card');
});

test('og:title e og:description dicono la stessa cosa di title e description', () => {
  assert.equal(ogTitle, title, 'og:title e <title> sono diversi');
  assert.equal(ogDescription, description, 'og:description e description sono diversi');
});

test('og:url è assoluto e punta al sito pubblicato', () => {
  assert.match(ogUrl, /^https:\/\/toctocduck\.github\.io\/grisbino-3d\/$/, `og:url non valido: ${ogUrl}`);
});

test('i meta di anteprima stanno solo nel head', () => {
  assert.ok(!/property="og:/.test(body), 'c\'è un og: nel body');
  assert.ok(!/<title>/.test(body), 'c\'è un <title> nel body');
});

test('se un giorno arriva og:image, è un raster assoluto e non un SVG', () => {
  // Telegram non disegna gli SVG: un og:image .svg verrebbe letto come testo
  // e la card resterebbe senza figura, senza dirlo.
  if (ogImage) {
    assert.match(ogImage, /^https:\/\//, `og:image non è assoluto: ${ogImage}`);
    assert.match(ogImage, /\.(png|jpg|jpeg|webp)$/i, `og:image non è un raster: ${ogImage}`);
  } else {
    assert.ok(!/og:image/.test(head), 'og:image dichiarato ma vuoto');
  }
});

console.log(`\n${passed} test dell'anteprima passati`);
