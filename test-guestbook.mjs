// Il guestbook protetto: regole, registro, firma, limiti e adattatori.
//
// Qui si prova la logica intera: validazione condivisa con la pagina,
// passphrase (forma, hash, verifica), registrazione, tetto per indirizzo,
// firma con attesa fra due saluti, tetto giornaliero che manda in revisione,
// muro pubblico con i soli approvati, elenco dei giocatori dietro token, store
// su file e adattatore Cloudflare con un KV finto. Fuori restano solo le cose
// che hanno bisogno della rete: il deploy del Worker e il certificato HTTPS
// davanti al server Node.

import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  MSG_MAX, hasLink, messageError, messageLeft, nicknameError, normalizeMessage, normalizeNickname, RESERVED,
} from './public/guestbook-core.js';
import { createGuestbook, memoryStore, makePassphrase, hashPassphrase, verifyPassphrase, PASS_WORDS } from './server/guestbook.mjs';
import { fileStore } from './server/file-store.mjs';
import worker from './server/cloudflare.mjs';

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`  KO  ${name}`);
    console.log(`      ${error.message}`);
  }
}

const TOKEN = 'token-di-prova-lungo-1234';

function rig(overrides = {}) {
  const clock = { t: Date.parse('2026-12-24T10:00:00Z') };
  const store = memoryStore();
  const guestbook = createGuestbook({
    store,
    now: () => clock.t,
    config: { adminToken: TOKEN, ...overrides },
  });
  const call = (path, { method = 'GET', body = null, headers = {} } = {}) => guestbook.handle(new Request(`https://gb.test${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  }));
  const read = async (path, options) => {
    const response = await call(path, options);
    return { status: response.status, body: await response.json() };
  };
  const register = (nickname, ip = '203.0.113.7') => read('/register', {
    method: 'POST',
    body: { nickname },
    headers: { 'cf-connecting-ip': ip },
  });
  return { clock, store, guestbook, call, read, register };
}

/* ---------- le regole condivise ---------- */

await test('il nickname accetta nomi veri e rifiuta il resto', () => {
  assert.equal(nicknameError('Giangi'), null);
  assert.equal(nicknameError('  La   Pina 92  '), null);
  assert.equal(nicknameError('xX_Dario_Xx'), null);
  assert.equal(nicknameError('Niccolò'), null);
  assert.equal(nicknameError(''), 'Scrivi un nickname.');
  assert.equal(nicknameError('a'), 'Il nickname è troppo corto: almeno 2 caratteri.');
  assert.equal(nicknameError('a'.repeat(21)), 'Il nickname è troppo lungo: al massimo 20 caratteri.');
  assert.match(nicknameError('mario<script>'), /lettere, numeri/);
  assert.match(nicknameError('_mario'), /lettere, numeri/);
  for (const name of RESERVED) assert.match(nicknameError(name.toUpperCase()), /riservato/, `${name} doveva essere riservato`);
});

await test('il nickname si ripulisce senza cambiare le lettere', () => {
  assert.equal(normalizeNickname('  Giangi   Il   Gatto '), 'Giangi Il Gatto');
  assert.equal(normalizeNickname('zero\u200bwidth'), 'zerowidth');
  assert.equal(normalizeNickname(null), '');
});

await test('il saluto ha un minimo, un massimo e niente caratteri di controllo', () => {
  assert.equal(messageError('ciao'), null);
  assert.equal(messageError(''), 'Scrivi il saluto.');
  assert.equal(messageError('a'), 'Il saluto è troppo corto.');
  assert.match(messageError('a'.repeat(MSG_MAX + 1)), /troppo lungo/);
  assert.match(messageError('ciao\u0007'), /caratteri/);
  assert.equal(normalizeMessage('  ciao\r\nmondo  '), 'ciao\nmondo');
  assert.equal(normalizeMessage('a\n\n\n\nb'), 'a\n\nb');
  assert.equal(messageLeft('ciao'), MSG_MAX - 4);
});

await test('un indirizzo dentro al saluto si riconosce', () => {
  assert.equal(hasLink('ciao a tutti'), false);
  assert.equal(hasLink('guarda https://esempio.it'), true);
  assert.equal(hasLink('vai su www.qualcosa'), true);
  assert.equal(hasLink('compra su casavacanze.com'), true);
});

/* ---------- la passphrase ---------- */

await test('la passphrase è tre parole e quattro cifre', () => {
  for (let i = 0; i < 40; i += 1) {
    const pass = makePassphrase();
    const parts = pass.split('-');
    assert.equal(parts.length, 4, pass);
    assert.equal(parts[3].length, 4, pass);
    assert.match(parts[3], /^\d{4}$/, pass);
    for (const word of parts.slice(0, 3)) assert.ok(PASS_WORDS.includes(word), `${word} non è nel vocabolario`);
    assert.equal(new Set(parts.slice(0, 3)).size, 3, `parola ripetuta in ${pass}`);
  }
});

await test('nel registro finisce l’hash, mai la passphrase', async () => {
  const pass = 'gatto-viola-1234';
  const { salt, hash } = await hashPassphrase(pass);
  assert.equal(hash.length, 64);
  assert.equal(salt.length, 32);
  assert.equal(hash.includes('gatto'), false);
  const again = await hashPassphrase(pass, salt);
  assert.equal(again.hash, hash, 'stessa passphrase e stesso sale devono dare lo stesso hash');
  const other = await hashPassphrase(pass);
  assert.notEqual(other.hash, hash, 'due sali diversi devono dare due hash diversi');
  assert.equal(await verifyPassphrase(pass, { salt, hash }), true);
  assert.equal(await verifyPassphrase('gatto-viola-9999', { salt, hash }), false);
  assert.equal(await verifyPassphrase(pass, {}), false);
});

/* ---------- la registrazione ---------- */

await test('chi si registra riceve una passphrase e finisce nel registro', async () => {
  const { read, register, store } = rig();
  const res = await register('  Giangi  ');
  assert.equal(res.status, 201);
  assert.equal(res.body.nickname, 'Giangi');
  assert.match(res.body.passphrase, /^[a-z]+-[a-z]+-[a-z]+-\d{4}$/);
  assert.ok(res.body.joinedAt);

  const player = JSON.parse(await store.get('player:giangi'));
  assert.equal(player.nickname, 'Giangi');
  assert.equal(player.hash.includes(res.body.passphrase), false, 'la passphrase è finita nel registro in chiaro');
  assert.ok(player.ip, 'manca l’impronta dell’indirizzo');
  assert.equal(player.ip.includes('203.0.113.7'), false, 'l’indirizzo è salvato in chiaro');

  // Il registro si legge solo con il token.
  assert.equal((await read('/admin/players')).status, 401);
  const players = await read('/admin/players', { headers: { authorization: `Bearer ${TOKEN}` } });
  assert.equal(players.status, 200);
  assert.deepEqual(players.body.players.map((p) => p.nickname), ['Giangi']);
  assert.equal(JSON.stringify(players.body).includes(res.body.passphrase), false, 'la passphrase esce dal registro');
});

await test('lo stesso nickname non si registra due volte, nemmeno cambiando maiuscole', async () => {
  const { register } = rig();
  await register('Giangi');
  const again = await register('giangi');
  assert.equal(again.status, 409);
  assert.match(again.body.message, /già registrato/);
});

await test('un nickname scadente viene rifiutato prima di toccare il registro', async () => {
  const { register, store } = rig();
  const res = await register('admin');
  assert.equal(res.status, 400);
  assert.match(res.body.message, /riservato/);
  assert.deepEqual(await store.keys('player:'), []);
});

await test('dallo stesso indirizzo si registrano al massimo tre giocatori al giorno', async () => {
  const { register } = rig({ registerPerIpPerDay: 3 });
  for (const name of ['uno', 'due', 'tre']) assert.equal((await register(name)).status, 201, name);
  const blocked = await register('quattro');
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.message, /troppe registrazioni/);
  // Un altro indirizzo passa: il tetto è per connessione, non per il sito.
  assert.equal((await register('cinque', '198.51.100.9')).status, 201);
});

/* ---------- la firma ---------- */

await test('senza la passphrase giusta non si firma', async () => {
  const { register, read } = rig();
  const { body } = await register('Giangi');
  const wrong = await read('/sign', { method: 'POST', body: { nickname: 'Giangi', passphrase: 'gatto-viola-0000', message: 'ciao' } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.message, 'Nickname o passphrase non validi.');
  const ghost = await read('/sign', { method: 'POST', body: { nickname: 'Nessuno', passphrase: body.passphrase, message: 'ciao' } });
  assert.equal(ghost.status, 401);
  const empty = await read('/sign', { method: 'POST', body: { nickname: 'Giangi', passphrase: body.passphrase, message: ' ' } });
  assert.equal(empty.status, 400);
});

await test('col nickname e la passphrase giusti il saluto va sul muro', async () => {
  const { register, read } = rig();
  const { body } = await register('Giangi');
  const signed = await read('/sign', { method: 'POST', body: { nickname: 'giangi', passphrase: body.passphrase, message: '  che bello il gatto  ' } });
  assert.equal(signed.status, 201);
  assert.equal(signed.body.status, 'approved');
  assert.equal(signed.body.entry.message, 'che bello il gatto');
  assert.equal(signed.body.entry.nickname, 'Giangi', 'il muro deve usare il nickname del registro');

  const wall = await read('/entries');
  assert.equal(wall.status, 200);
  assert.equal(wall.body.count, 1);
  assert.deepEqual(Object.keys(wall.body.entries[0]).sort(), ['at', 'message', 'nickname']);
});

await test('fra due saluti bisogna aspettare, poi si può tornare a scrivere', async () => {
  const { register, read, clock } = rig({ signCooldownMs: 60000 });
  const { body } = await register('Giangi');
  const first = await read('/sign', { method: 'POST', body: { nickname: 'Giangi', passphrase: body.passphrase, message: 'primo' } });
  assert.equal(first.status, 201);
  const tooSoon = await read('/sign', { method: 'POST', body: { nickname: 'Giangi', passphrase: body.passphrase, message: 'secondo' } });
  assert.equal(tooSoon.status, 429);
  assert.match(tooSoon.body.message, /Aspetta \d+ secondi/);
  clock.t += 61000;
  const later = await read('/sign', { method: 'POST', body: { nickname: 'Giangi', passphrase: body.passphrase, message: 'secondo' } });
  assert.equal(later.status, 201);
});

await test('un saluto con un indirizzo va in revisione e non finisce sul muro', async () => {
  const { register, read } = rig();
  const { body } = await register('Giangi');
  const res = await read('/sign', { method: 'POST', body: { nickname: 'Giangi', passphrase: body.passphrase, message: 'compra su casavacanze.com' } });
  assert.equal(res.status, 201);
  assert.equal(res.body.status, 'pending');
  assert.match(res.body.note, /prima di finire sul muro/);
  assert.equal((await read('/entries')).body.count, 0);

  const pending = await read('/admin/entries?status=pending', { headers: { authorization: `Bearer ${TOKEN}` } });
  assert.equal(pending.body.count, 1);
  const id = pending.body.entries[0].id;
  const approved = await read('/admin/moderate', { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: { id, action: 'approve' } });
  assert.equal(approved.status, 200);
  assert.equal((await read('/entries')).body.count, 1);
});

await test('oltre il tetto giornaliero il muro va in revisione', async () => {
  const { register, read, clock } = rig({ signsPerDayBeforeReview: 2, signCooldownMs: 0 });
  const one = await register('Giangi');
  const two = await register('Pina', '198.51.100.20');
  const sign = (player, text) => read('/sign', { method: 'POST', body: { nickname: player.nickname, passphrase: player.passphrase, message: text } });
  assert.equal((await sign(one.body, 'primo')).body.status, 'approved');
  clock.t += 1000;
  assert.equal((await sign(two.body, 'secondo')).body.status, 'approved');
  clock.t += 1000;
  assert.equal((await sign(one.body, 'terzo')).body.status, 'pending', 'il terzo saluto del giorno deve andare in revisione');
  assert.equal((await read('/entries')).body.count, 2);
});

await test('un giocatore non può inondare il muro lo stesso giorno', async () => {
  const { register, read, clock } = rig({ signCooldownMs: 0, signsPerPlayerPerDay: 2 });
  const { body } = await register('Giangi');
  const sign = (text) => read('/sign', { method: 'POST', body: { nickname: 'Giangi', passphrase: body.passphrase, message: text } });
  assert.equal((await sign('uno')).status, 201);
  clock.t += 1000;
  assert.equal((await sign('due')).status, 201);
  clock.t += 1000;
  const blocked = await sign('tre');
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.message, /abbastanza saluti oggi/);
});

/* ---------- moderazione e robustezza ---------- */

await test('la moderazione vuole il token giusto', async () => {
  const { read } = rig();
  assert.equal((await read('/admin/players')).status, 401);
  assert.equal((await read('/admin/players', { headers: { authorization: 'Bearer sbagliato' } })).status, 401);
  const noToken = createGuestbook({ store: memoryStore(), config: {} });
  const res = await noToken.handle(new Request('https://gb.test/admin/players', { headers: { authorization: `Bearer ${TOKEN}` } }));
  assert.equal(res.status, 401, 'senza token configurato l’elenco deve restare chiuso');
});

await test('un saluto si può buttare via dalla moderazione', async () => {
  const { register, read } = rig({ signCooldownMs: 0 });
  const { body } = await register('Giangi');
  const signed = await read('/sign', { method: 'POST', body: { nickname: 'Giangi', passphrase: body.passphrase, message: 'spam' } });
  const id = signed.body.entry.at ? (await read('/admin/entries', { headers: { authorization: `Bearer ${TOKEN}` } })).body.entries[0].id : null;
  const removed = await read('/admin/moderate', { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: { id, action: 'reject' } });
  assert.equal(removed.status, 200);
  assert.equal((await read('/entries')).body.count, 0);
  const missing = await read('/admin/moderate', { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: { id, action: 'approve' } });
  assert.equal(missing.status, 404);
});

await test('richieste storte: JSON rotto, corpo enorme, indirizzo sconosciuto', async () => {
  const { call } = rig();
  const broken = await call('/register', { method: 'POST', headers: { 'content-type': 'application/json' } });
  assert.equal(broken.status, 400);
  const big = await call('/sign', { method: 'POST', body: { nickname: 'x', message: 'a'.repeat(5000) } });
  assert.equal(big.status, 413);
  const nowhere = await call('/niente');
  assert.equal(nowhere.status, 404);
  const health = await call('/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).ok, true);
});

await test('il preflight e le intestazioni CORS sono al loro posto', async () => {
  const { call } = rig();
  const preflight = await call('/sign', { method: 'OPTIONS' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
  assert.match(preflight.headers.get('access-control-allow-methods'), /POST/);
  const wall = await call('/entries');
  assert.equal(wall.headers.get('access-control-allow-origin'), '*');
  assert.equal(wall.headers.get('cache-control'), 'no-store');
});

/* ---------- gli store ---------- */

await test('lo store su file scrive, rilegge e non lascia file a metà', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'grisbino-gb-'));
  const path = join(dir, 'nested', 'guestbook.json');
  try {
    const first = await fileStore(path);
    await first.put('player:giangi', JSON.stringify({ nickname: 'Giangi' }));
    await first.put('entry:1', JSON.stringify({ id: '1' }));
    assert.deepEqual(await first.keys('player:'), ['player:giangi']);

    const second = await fileStore(path);
    assert.equal(JSON.parse(await second.get('player:giangi')).nickname, 'Giangi');
    assert.equal(await second.get('manca'), null);

    await second.delete('entry:1');
    assert.deepEqual(await second.keys('entry:'), []);
    const files = await readdir(join(dir, 'nested'));
    assert.deepEqual(files, ['guestbook.json'], `file lasciati indietro: ${files.join(', ')}`);
    const raw = JSON.parse(await readFile(path, 'utf8'));
    assert.deepEqual(Object.keys(raw), ['player:giangi']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

await test('l’adattatore Cloudflare gira su un KV finto, paginazione compresa', async () => {
  const map = new Map();
  const kv = {
    get: async (key) => (map.has(key) ? map.get(key) : null),
    put: async (key, value) => { map.set(key, value); },
    delete: async (key) => { map.delete(key); },
    list: async ({ prefix = '', cursor } = {}) => {
      const names = [...map.keys()].filter((name) => name.startsWith(prefix)).sort();
      const start = cursor ? Number(cursor) : 0;
      const page = names.slice(start, start + 2);
      const done = start + 2 >= names.length;
      return { keys: page.map((name) => ({ name })), list_complete: done, cursor: done ? undefined : String(start + 2) };
    },
  };
  const env = { GUESTBOOK: kv, ADMIN_TOKEN: TOKEN, ALLOWED_ORIGIN: 'https://toctocduck.github.io' };
  const send = (path, options = {}) => worker.fetch(new Request(`https://worker.test${path}`, options), env);

  const registered = await send('/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nickname: 'Giangi' }) });
  assert.equal(registered.status, 201);
  const { passphrase } = await registered.json();

  const signed = await send('/sign', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nickname: 'Giangi', passphrase, message: 'ciao dal worker' }) });
  assert.equal(signed.status, 201);

  const wall = await send('/entries');
  const body = await wall.json();
  assert.equal(body.count, 1);
  assert.equal(wall.headers.get('access-control-allow-origin'), 'https://toctocduck.github.io');
});


/* ---------- la pagina ---------- */

const page = await readFile(new URL('./public/guestbook.html', import.meta.url), 'utf8');
const home = await readFile(new URL('./index.html', import.meta.url), 'utf8');

await test('la pagina del guestbook ha i tre passaggi e parla solo con il suo server', () => {
  for (const id of ['gb-reg-form', 'gb-nick', 'gb-sign-form', 'gb-sign-pass', 'gb-sign-text', 'gb-wall', 'gb-wall-empty', 'gb-pass-text']) {
    assert.ok(page.includes(`id="${id}"`), `manca ${id}`);
  }
  assert.ok(page.includes("import { nicknameError, messageError, messageLeft, normalizeMessage, normalizeNickname } from './guestbook-core.js';"), 'la pagina non usa le regole condivise');
  assert.ok(page.includes("const API = '';"), 'l’indirizzo del server deve partire vuoto: il guestbook non è ancora collegato');
  assert.ok(page.includes("$('gb-offline').classList.remove('hidden')"), 'senza server la pagina deve dirlo invece di dare errori');
  assert.equal(page.includes('src/'), false, 'la pagina non deve importare dal bundle: gira da sola in public/');
  assert.ok(page.includes('name="robots" content="noindex"'), 'il guestbook non serve ai motori di ricerca');
  assert.ok(page.includes('href="./"'), 'manca il ritorno al gioco');
  // Stessa lingua del resto del sito: la parola «token» e i nomi degli
  // endpoint restano fuori dalla pagina che leggono i giocatori.
  for (const jargon of ['token', 'endpoint', 'API key', 'Bearer']) {
    assert.equal(page.includes(jargon), false, `gergo da sviluppatore nella pagina: ${jargon}`);
  }
});

await test('dalla home si arriva al guestbook', () => {
  const start = home.indexOf('class="home-credits"');
  assert.ok(start > 0, 'manca la riga dei crediti nella home');
  const line = home.slice(start, home.indexOf('</p>', start));
  assert.ok(line.includes('href="guestbook.html"'), 'la riga dei crediti non porta al guestbook');
  assert.equal(line.includes('target="_blank"'), false, 'il guestbook si apre nella stessa scheda');
});

console.log(`\n${passed} test del guestbook passati${failed ? `, ${failed} falliti` : ''}`);
if (failed) process.exit(1);
