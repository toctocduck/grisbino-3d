// Costruisce public/guestbook.json dai saluti del repository.
//
// Il guestbook scrive sulle issue di GitHub (nessun server, nessun token nel
// browser) ma non le legge dall'API: la API pubblica regala sessanta richieste
// all'ora per indirizzo, e su una rete condivisa finiscono subito. Qui invece
// gira con il token della Action, quindi il limite è molto più alto, e il
// risultato è un file statico che la pagina legge dalla stessa origine: nessun
// CORS, nessun limite, nessun errore da mostrare a chi passa.
//
// A mano, per provarlo:
//   GH_TOKEN=$(gh auth token) node scripts/build-guestbook.mjs
//
// Senza token funziona lo stesso, con il limite pubblico.

import { writeFile, readFile } from 'node:fs/promises';
import { entryFromIssue, ISSUE_PREFIX } from '../public/guestbook-core.js';

const OWNER = process.env.GUESTBOOK_OWNER || 'toctocduck';
const REPO = process.env.GUESTBOOK_REPO || 'grisbino-3d';
const OUT = new URL('../public/guestbook.json', import.meta.url);
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
const PER_PAGE = 100;

async function fetchIssues() {
  const issues = [];
  for (let page = 1; page <= 5; page += 1) {
    const url = `https://api.github.com/repos/${OWNER}/${REPO}/issues?state=open&per_page=${PER_PAGE}&page=${page}`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(20000),
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'grisbino-guestbook',
        ...(TOKEN ? { authorization: `Bearer ${TOKEN}` } : {}),
      },
    });
    if (!response.ok) throw new Error(`GitHub risponde ${response.status} su ${url}`);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('risposta inattesa da GitHub');
    issues.push(...batch);
    if (batch.length < PER_PAGE) break;
  }
  return issues;
}

let issues;
try {
  issues = await fetchIssues();
} catch (error) {
  // Meglio nessun aggiornamento che un muro vuoto: se GitHub non risponde il
  // file resta com'è e la Action esce in errore, quindi non committa niente.
  console.error(`guestbook: lettura delle issue fallita (${error.message}), public/guestbook.json non toccato`);
  process.exit(1);
}

const entries = issues
  .map(entryFromIssue)
  .filter(Boolean)
  .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
  .slice(0, 60);

const source = `https://github.com/${OWNER}/${REPO}/issues?q=${encodeURIComponent(`is:issue in:title "${ISSUE_PREFIX.trim()}"`)}`;

let previous = null;
try {
  previous = JSON.parse(await readFile(OUT, 'utf8'));
} catch {
  previous = null;
}

// Nessun saluto nuovo, nessun commit: se il contenuto è lo stesso si tiene il
// file com'è, data compresa, e la Action non tocca il repository ogni sei ore.
const same = previous
  && Array.isArray(previous.entries)
  && JSON.stringify(previous.entries) === JSON.stringify(entries);

if (same) {
  console.log(`guestbook.json già aggiornato: ${entries.length} saluti`);
} else {
  const payload = {
    updatedAt: new Date().toISOString(),
    source,
    count: entries.length,
    entries,
  };
  await writeFile(OUT, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`guestbook.json scritto: ${entries.length} saluti`);
}
