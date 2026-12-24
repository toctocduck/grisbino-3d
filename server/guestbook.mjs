// Il guestbook protetto: registrazione con passphrase, firma con passphrase,
// muro pubblico con i soli saluti approvati, elenco dei giocatori visibile
// solo a chi ha il token di amministrazione.
//
// Il file non sa dove vivono i dati: riceve uno `store` con get/put/delete/keys
// e restituisce `{ handle }`, cioè una funzione da chiamare con una Request e
// che risponde con una Response. Così lo stesso codice gira nel Worker
// Cloudflare (KV), sul server Node (file JSON) e nei test (memoria).
//
// Perché la passphrase non è una difesa vera da sola: la registrazione è
// aperta, quindi un bot può registrarsi e ricevere la sua passphrase. Quello
// che ferma lo spam sono i tre limiti qui sotto (registrazioni per indirizzo al
// giorno, attesa fra due firme, tetto giornaliero che manda il resto in
// revisione) e la revisione manuale: la passphrase serve a legare un saluto a
// un nickname, non a distinguere un amico da un bot.

import { nicknameError, messageError, normalizeNickname, normalizeMessage, hasLink } from '../public/guestbook-core.js';

/** Parole corte, italiane, facili da dettare al telefono. */
export const PASS_WORDS = [
  'gatto', 'viola', 'piuma', 'cilindro', 'topo', 'ragno',
  'martello', 'bob', 'marte', 'notte', 'jazz', 'tuono',
  'bosco', 'luna', 'sasso', 'vela', 'tigre', 'corallo',
  'fumo', 'ottone', 'zaino', 'nuvola', 'fiamma', 'quercia',
];

const ITERATIONS = 120000;
const encoder = new TextEncoder();

export const DEFAULTS = {
  // Quante registrazioni accetta dallo stesso indirizzo in un giorno.
  registerPerIpPerDay: 3,
  // Quanto deve aspettare lo stesso giocatore fra due saluti.
  signCooldownMs: 60 * 1000,
  // Quanti saluti al giorno accetta dallo stesso giocatore.
  signsPerPlayerPerDay: 10,
  // Oltre questo numero di saluti al giorno il muro va in revisione.
  signsPerDayBeforeReview: 20,
  // Quanti saluti restituisce il muro pubblico.
  wallLimit: 60,
  // Origine ammessa per il browser. Il guestbook non usa cookie, quindi
  // l'asterisco non apre niente: serve solo a far leggere la pagina dal sito.
  allowedOrigin: '*',
};

export function makePassphrase(random = crypto.getRandomValues.bind(crypto)) {
  const pick = (pool) => pool[randomInt(random, pool.length)];
  const words = [];
  while (words.length < 3) {
    const word = pick(PASS_WORDS);
    if (!words.includes(word)) words.push(word);
  }
  const digits = String(randomInt(random, 9000) + 1000);
  return `${words.join('-')}-${digits}`;
}

function randomInt(random, size) {
  const buffer = new Uint32Array(1);
  random(buffer);
  return buffer[0] % size;
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(text) {
  const out = new Uint8Array(text.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(text.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** PBKDF2 sulla passphrase: nel registro non finisce mai in chiaro. */
export async function hashPassphrase(passphrase, saltHex = null, random = crypto.getRandomValues.bind(crypto)) {
  const salt = saltHex ? fromHex(saltHex) : random(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, key, 256);
  return { salt: toHex(salt), hash: toHex(bits) };
}

export async function verifyPassphrase(passphrase, player) {
  if (!player?.salt || !player?.hash) return false;
  const { hash } = await hashPassphrase(passphrase, player.salt);
  return timingSafeEqual(hash, player.hash);
}

function timingSafeEqual(a, b) {
  const left = String(a);
  const right = String(b);
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    diff |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  }
  return diff === 0;
}

/**
 * Store in memoria: serve ai test e a chi vuole provare il flusso senza
 * montare niente. Non è uno store per la produzione, i dati spariscono al
 * riavvio.
 */
export function memoryStore(seed = {}) {
  const data = new Map(Object.entries(seed));
  return {
    data,
    async get(key) { return data.has(key) ? data.get(key) : null; },
    async put(key, value) { data.set(key, value); },
    async delete(key) { data.delete(key); },
    async keys(prefix = '') { return [...data.keys()].filter((key) => key.startsWith(prefix)); },
  };
}

/** Un guestbook pronto: passagli lo store e le impostazioni. */
export function createGuestbook({ store, config = {}, now = () => Date.now(), random = crypto.getRandomValues.bind(crypto) } = {}) {
  if (!store) throw new Error('createGuestbook: manca lo store');
  const cfg = { ...DEFAULTS, ...config };

  const head = () => ({
    'access-control-allow-origin': cfg.allowedOrigin,
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'cache-control': 'no-store',
  });

  const json = (data, status = 200) => new Response(JSON.stringify(data), {
    status,
    headers: { ...head(), 'content-type': 'application/json; charset=utf-8' },
  });

  const fail = (status, code, message) => json({ error: code, message }, status);

  const day = (ms = now()) => new Date(ms).toISOString().slice(0, 10);

  const readJson = async (request) => {
    const text = await request.text();
    if (text.length > 4096) return { error: fail(413, 'too_large', 'Richiesta troppo grande.') };
    try {
      const value = JSON.parse(text || '{}');
      if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: fail(400, 'bad_json', 'Richiesta non valida.') };
      return { value };
    } catch {
      return { error: fail(400, 'bad_json', 'Richiesta non valida.') };
    }
  };

  const ipKey = async (request) => {
    const raw = request.headers.get('cf-connecting-ip')
      || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim()
      || 'unknown';
    const bits = await crypto.subtle.digest('SHA-256', encoder.encode(raw));
    return toHex(bits).slice(0, 24);
  };

  const bump = async (key) => {
    const value = Number((await store.get(key)) || 0) + 1;
    await store.put(key, String(value));
    return value;
  };

  const adminOk = (request) => {
    if (!cfg.adminToken) return false;
    const header = request.headers.get('authorization') || '';
    const token = header.replace(/^Bearer\s+/i, '').trim();
    return timingSafeEqual(token, cfg.adminToken);
  };

  const publicEntry = (entry) => ({ nickname: entry.nickname, message: entry.message, at: entry.at });

  const sortedEntries = async (status = null) => {
    const keys = await store.keys('entry:');
    const entries = [];
    for (const key of keys) {
      const raw = await store.get(key);
      if (!raw) continue;
      const entry = JSON.parse(raw);
      if (status && entry.status !== status) continue;
      entries.push(entry);
    }
    return entries.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  };

  async function register(request) {
    const body = await readJson(request);
    if (body.error) return body.error;
    const nickname = normalizeNickname(body.value.nickname);
    const problem = nicknameError(nickname);
    if (problem) return fail(400, 'bad_nickname', problem);

    const key = `player:${nickname.toLowerCase()}`;
    if (await store.get(key)) return fail(409, 'nickname_taken', 'Questo nickname è già registrato: se è tuo, usa la passphrase che hai ricevuto.');

    const ip = await ipKey(request);
    const regKey = `rl:reg:${ip}:${day()}`;
    const registrations = Number((await store.get(regKey)) || 0);
    if (registrations >= cfg.registerPerIpPerDay) {
      return fail(429, 'too_many_registrations', 'Da questa connessione sono già state fatte troppe registrazioni oggi. Riprova domani.');
    }

    const passphrase = makePassphrase(random);
    const { salt, hash } = await hashPassphrase(passphrase, null, random);
    const at = new Date(now()).toISOString();
    await store.put(key, JSON.stringify({ nickname, salt, hash, joinedAt: at, ip }));
    await store.put(regKey, String(registrations + 1));

    return json({ nickname, passphrase, joinedAt: at }, 201);
  }

  async function sign(request) {
    const body = await readJson(request);
    if (body.error) return body.error;
    const nickname = normalizeNickname(body.value.nickname);
    const passphrase = String(body.value.passphrase ?? '').trim();
    const message = normalizeMessage(body.value.message);

    const problem = messageError(message);
    if (problem) return fail(400, 'bad_message', problem);
    if (!nickname || !passphrase) return fail(401, 'bad_credentials', 'Nickname o passphrase non validi.');

    const player = JSON.parse((await store.get(`player:${nickname.toLowerCase()}`)) || 'null');
    if (!player) return fail(401, 'bad_credentials', 'Nickname o passphrase non validi.');
    if (!(await verifyPassphrase(passphrase, player))) return fail(401, 'bad_credentials', 'Nickname o passphrase non validi.');

    const at = now();
    const last = Number(player.lastSign || 0);
    if (at - last < cfg.signCooldownMs) {
      const left = Math.ceil((cfg.signCooldownMs - (at - last)) / 1000);
      return fail(429, 'slow_down', `Aspetta ${left} secondi prima di firmare di nuovo.`);
    }

    const playerDay = `rl:sign:${nickname.toLowerCase()}:${day(at)}`;
    const mine = Number((await store.get(playerDay)) || 0);
    if (mine >= cfg.signsPerPlayerPerDay) {
      return fail(429, 'too_many_signs', 'Hai già lasciato abbastanza saluti oggi. Torna domani.');
    }

    const dayKey = `stat:sign:${day(at)}`;
    const today = Number((await store.get(dayKey)) || 0);
    const status = today >= cfg.signsPerDayBeforeReview || hasLink(message) ? 'pending' : 'approved';

    const id = `${at.toString(36)}-${toHex(random(new Uint8Array(4)))}`;
    const entry = { id, nickname: player.nickname, message, at: new Date(at).toISOString(), status };
    await store.put(`entry:${id}`, JSON.stringify(entry));

    player.lastSign = at;
    await store.put(`player:${nickname.toLowerCase()}`, JSON.stringify(player));
    await store.put(playerDay, String(mine + 1));
    await store.put(dayKey, String(today + 1));

    return json({
      status,
      entry: publicEntry(entry),
      note: status === 'pending'
        ? 'Saluto ricevuto: lo vedrà T-Boy prima di finire sul muro.'
        : 'Saluto scritto sul muro.',
    }, 201);
  }

  async function adminList(request, url) {
    if (!adminOk(request)) return fail(401, 'unauthorized', 'Serve il token di amministrazione.');
    if (url.pathname.endsWith('/players')) {
      const keys = await store.keys('player:');
      const players = [];
      for (const key of keys) {
        const raw = await store.get(key);
        if (!raw) continue;
        const player = JSON.parse(raw);
        players.push({ nickname: player.nickname, joinedAt: player.joinedAt });
      }
      players.sort((a, b) => (a.joinedAt < b.joinedAt ? -1 : 1));
      return json({ count: players.length, players });
    }
    if (url.pathname.endsWith('/export')) {
      const keys = await store.keys('');
      const dump = {};
      for (const key of keys) dump[key] = JSON.parse((await store.get(key)) || 'null');
      return json({ dump });
    }
    const wanted = url.searchParams.get('status');
    const entries = await sortedEntries(['pending', 'approved', 'all'].includes(wanted) ? (wanted === 'all' ? null : wanted) : null);
    return json({ count: entries.length, entries });
  }

  async function adminModerate(request) {
    if (!adminOk(request)) return fail(401, 'unauthorized', 'Serve il token di amministrazione.');
    const body = await readJson(request);
    if (body.error) return body.error;
    const id = String(body.value.id ?? '').trim();
    if (!id) return fail(400, 'bad_id', 'Manca il saluto da moderare.');
    const key = `entry:${id}`;
    const raw = await store.get(key);
    if (!raw) return fail(404, 'not_found', 'Saluto non trovato.');
    const entry = JSON.parse(raw);
    if (body.value.action === 'reject') {
      await store.delete(key);
      return json({ removed: id });
    }
    entry.status = 'approved';
    await store.put(key, JSON.stringify(entry));
    return json({ approved: id, entry });
  }

  async function handle(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: head() });

    try {
      if (request.method === 'GET' && (path === '/' || path === '/health')) {
        return json({ ok: true, service: 'grisbino-guestbook' });
      }
      if (request.method === 'GET' && path === '/entries') {
        const approved = (await sortedEntries('approved')).slice(0, cfg.wallLimit);
        return json({ count: approved.length, entries: approved.map(publicEntry) });
      }
      if (request.method === 'POST' && path === '/register') return await register(request);
      if (request.method === 'POST' && path === '/sign') return await sign(request);
      if (request.method === 'GET' && path.startsWith('/admin/')) return await adminList(request, url);
      if (request.method === 'POST' && path === '/admin/moderate') return await adminModerate(request);
      return fail(404, 'not_found', 'Niente da fare su questo indirizzo.');
    } catch (error) {
      return fail(500, 'server_error', `Il guestbook ha un problema: ${error?.message || 'sconosciuto'}.`);
    }
  }

  return { handle, config: cfg };
}
