// Adattatore Cloudflare Workers: il guestbook è lo stesso di server/guestbook.mjs,
// cambia solo dove finiscono i dati (KV) e da dove arriva il token di
// amministrazione (variabile segreta del Worker, mai nel repository).
//
// Deploy, in breve (i passi completi stanno in server/README.md):
//   npx wrangler kv namespace create GUESTBOOK
//   npx wrangler secret put ADMIN_TOKEN
//   npx wrangler deploy
//
// Nel pannello Cloudflare l'elenco dei giocatori si legge con
//   curl -H "Authorization: Bearer <token>" https://<worker>/admin/players
// e i saluti in attesa con /admin/entries?status=pending.

import { createGuestbook } from './guestbook.mjs';

function kvStore(kv) {
  if (!kv) throw new Error('manca il binding KV GUESTBOOK');
  return {
    get: (key) => kv.get(key),
    put: (key, value) => kv.put(key, value),
    delete: (key) => kv.delete(key),
    async keys(prefix = '') {
      const names = [];
      let cursor;
      do {
        const page = await kv.list({ prefix, cursor });
        for (const key of page.keys) names.push(key.name);
        cursor = page.list_complete ? null : page.cursor;
      } while (cursor);
      return names;
    },
  };
}

export default {
  async fetch(request, env) {
    const guestbook = createGuestbook({
      store: kvStore(env.GUESTBOOK),
      config: {
        adminToken: env.ADMIN_TOKEN || '',
        allowedOrigin: env.ALLOWED_ORIGIN || '*',
      },
    });
    return guestbook.handle(request);
  },
};
