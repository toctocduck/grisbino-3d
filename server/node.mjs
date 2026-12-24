// Adattatore Node: lo stesso guestbook di server/guestbook.mjs, con i dati in
// un file JSON su disco invece che in un KV. Serve a chi vuole tenere tutto in
// casa (un container sul proprio server) senza passare da un servizio esterno.
//
// Avvio:
//   ADMIN_TOKEN=<token lungo a caso> PORT=8787 DATA_FILE=/srv/guestbook.json \
//   ALLOWED_ORIGIN=https://toctocduck.github.io node server/node.mjs
//
// Davanti ci vuole HTTPS (un reverse proxy con il certificato), altrimenti la
// pagina su GitHub Pages non può chiamarlo: i browser bloccano le richieste
// da https verso http.

import { createServer } from 'node:http';
import { fileStore } from './file-store.mjs';
import { createGuestbook, DEFAULTS } from './guestbook.mjs';

const PORT = Number(process.env.PORT || 8787);
const DATA_FILE = process.env.DATA_FILE || new URL('./data/guestbook.json', import.meta.url).pathname;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const MAX_BODY = 64 * 1024;

if (!ADMIN_TOKEN || ADMIN_TOKEN.length < 16) {
  console.error('Manca ADMIN_TOKEN (almeno 16 caratteri). Senza token l’elenco dei giocatori non si legge e la moderazione non funziona.');
  process.exit(1);
}

const store = await fileStore(DATA_FILE);
const guestbook = createGuestbook({
  store,
  config: {
    adminToken: ADMIN_TOKEN,
    allowedOrigin: ALLOWED_ORIGIN,
    ...(process.env.REGISTER_PER_IP ? { registerPerIpPerDay: Number(process.env.REGISTER_PER_IP) } : {}),
    ...(process.env.WALL_LIMIT ? { wallLimit: Number(process.env.WALL_LIMIT) } : {}),
  },
});

const server = createServer(async (req, res) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) {
      res.writeHead(413, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'too_large', message: 'Richiesta troppo grande.' }));
      return;
    }
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks).toString('utf8');
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) headers.set(name, value.join(', '));
    else if (value) headers.set(name, value);
  }
  // Il Worker Cloudflare legge l'indirizzo da cf-connecting-ip: qui il
  // proxy davanti al processo è quello che sa l'indirizzo vero, quindi si
  // passa il suo header così com'è e il guestbook fa la sua hash.
  const request = new Request(url, {
    method: req.method,
    headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
  });
  try {
    const response = await guestbook.handle(request);
    const out = { ...Object.fromEntries(response.headers) };
    res.writeHead(response.status, out);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error('richiesta fallita:', error);
    res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'server_error', message: 'Il guestbook ha un problema.' }));
  }
});

server.listen(PORT, () => {
  console.log(`guestbook su http://127.0.0.1:${PORT}`);
  console.log(`dati in ${DATA_FILE}`);
  console.log(`muro:  GET  /entries`);
  console.log(`registro (token): GET /admin/players, GET /admin/entries?status=pending`);
  console.log(`moderazione (token): POST /admin/moderate {"id":"...","action":"approve|reject"}`);
  console.log(`limiti: ${DEFAULTS.registerPerIpPerDay} registrazioni per indirizzo al giorno, ${DEFAULTS.signCooldownMs / 1000}s fra due saluti`);
});
