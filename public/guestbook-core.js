// Le regole del guestbook, in un posto solo: le usa la pagina per non far
// partire una richiesta che il server rifiuterebbe, e le usa il server per
// rifiutarla davvero. Questo file non importa niente e non tocca il DOM: gira
// nel browser, in un Worker Cloudflare e in Node senza adattamenti.

export const NICK_MIN = 2;
export const NICK_MAX = 20;
export const MSG_MIN = 2;
export const MSG_MAX = 240;

/**
 * Lettere e numeri di qualunque alfabeto, poi spazio, punto, trattino e
 * trattino basso. Basta per «Giangi», «xX_Dario_Xx», «La Pina 92» e per gli
 * accenti; fuori restano le graffe e i segni che servono solo agli script.
 */
const NICK_SHAPE = /^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u;

/**
 * Nomi che non si possono prendere: chi legge l'elenco non deve poter
 * credere che un tizio qualunque sia il padrone del sito o un moderatore.
 */
export const RESERVED = ['admin', 'amministratore', 'administrator', 'moderatore', 'moderator', 'sistema', 'system', 'root', 'staff', 'tboy', 't-boy'];

/** Spazi doppi, spazi in testa e in coda, caratteri invisibili: via. */
export function normalizeNickname(raw) {
  return String(raw ?? '')
    .normalize('NFC')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Errore da mostrare, o null se il nickname va bene. */
export function nicknameError(raw) {
  const name = normalizeNickname(raw);
  if (!name) return 'Scrivi un nickname.';
  if (name.length < NICK_MIN) return `Il nickname è troppo corto: almeno ${NICK_MIN} caratteri.`;
  if (name.length > NICK_MAX) return `Il nickname è troppo lungo: al massimo ${NICK_MAX} caratteri.`;
  if (!NICK_SHAPE.test(name)) return 'Nel nickname vanno bene lettere, numeri, spazi, punto, trattino e trattino basso.';
  if (RESERVED.includes(name.toLowerCase())) return 'Questo nickname è riservato: scegline un altro.';
  return null;
}

/** Errore da mostrare, o null se il messaggio va bene. */
export function messageError(raw) {
  const text = normalizeMessage(raw);
  if (!text) return 'Scrivi il saluto.';
  if (text.length < MSG_MIN) return 'Il saluto è troppo corto.';
  if (text.length > MSG_MAX) return `Il saluto è troppo lungo: al massimo ${MSG_MAX} caratteri.`;
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) return 'Il saluto contiene caratteri che non si possono usare.';
  return null;
}

/** Saluto ripulito: righe vuote di troppo compresse, niente spazi ai bordi. */
export function normalizeMessage(raw) {
  return String(raw ?? '')
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Un indirizzo dentro al saluto è il modo più comune per riempire un
 * guestbook di spazzatura. Non lo bollo come errore: il server mette il saluto
 * in revisione, così chi ha davvero qualcosa da linkare lo scrive al padrone
 * del sito e non nel muro pubblico.
 */
const LINK_SHAPE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|it|ru|xyz|top|info|biz|shop|link|click|online|site|store)\b)/i;

export function hasLink(text) {
  return LINK_SHAPE.test(String(text ?? ''));
}

/** Quanti caratteri restano, per il contatore sotto la casella. */
export function messageLeft(raw) {
  return MSG_MAX - normalizeMessage(raw).length;
}

// Il guestbook senza server. GitHub Pages non può ricevere un saluto, ma GitHub
// sì: ogni saluto è una issue del repository, scritta dal giocatore con il suo
// account. Qui ci sono le tre conversioni che servono, e nient'altro: come si
// intitola una issue, come si compone il corpo, e come si rilegge una issue
// approvata. Il muro si legge dall'API pubblica di GitHub, che non chiede
// nessun token per una repository pubblica.

/** Il prefisso che distingue i saluti dalle altre issue del repository. */
export const ISSUE_PREFIX = 'Guestbook: ';

/** Un segno invisibile nel corpo: serve a riconoscere i saluti veri. */
export const ISSUE_MARK = '<!-- grisbino-guestbook -->';

/** Il titolo di una issue: prefisso fisso e nickname, niente altro. */
export function issueTitle(raw) {
  return `${ISSUE_PREFIX}${normalizeNickname(raw)}`;
}

/** Il corpo: il saluto, poi il segno. Il segno non si vede nella issue. */
export function issueBody(raw) {
  return `${normalizeMessage(raw)}\n\n${ISSUE_MARK}`;
}

/** L'indirizzo che apre la issue già compilata: il giocatore preme Submit. */
export function issueUrl({ owner, repo, nickname, message }) {
  const base = `https://github.com/${owner}/${repo}/issues/new`;
  const query = new URLSearchParams({ title: issueTitle(nickname), body: issueBody(message) });
  return `${base}?${query.toString()}`;
}

/** La lista delle issue del repository, filtrata a mano sui saluti. */
export function issuesApi(owner, repo) {
  return `https://api.github.com/repos/${owner}/${repo}/issues?state=open&per_page=60`;
}

/** La pagina delle issue sul sito GitHub, per chi vuole leggere tutto. */
export function issuesPage(owner, repo) {
  return `https://github.com/${owner}/${repo}/issues?q=${encodeURIComponent('is:issue in:title "Guestbook:"')}`;
}

/**
 * Da una issue del repository a un saluto da mettere sul muro. Restituisce null
 * per tutto quello che non è un saluto: pull request comprese, che l'API
 * restituisce nella stessa lista.
 */
export function entryFromIssue(issue) {
  if (!issue || typeof issue.title !== 'string') return null;
  if (issue.pull_request) return null;
  if (!issue.title.startsWith(ISSUE_PREFIX)) return null;
  const nickname = issue.title.slice(ISSUE_PREFIX.length).trim();
  if (!nickname) return null;
  const message = String(issue.body || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  return {
    nickname,
    message,
    at: typeof issue.created_at === 'string' ? issue.created_at : '',
    url: typeof issue.html_url === 'string' ? issue.html_url : '',
  };
}
