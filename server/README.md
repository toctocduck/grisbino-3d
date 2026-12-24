# Il guestbook con un server (non usato dal sito)

Questa cartella non serve al guestbook pubblico: `public/guestbook.html` ora
scrive e legge le issue del repository, quindi non chiama nessun server. Il
codice qui resta perché è provato e funzionante, e perché è l'unico modo di
avere un registro privato e una passphrase: se un giorno il muro su GitHub non
basta, si monta questo e si cambia solo la pagina.


Tre pezzi, un server:

- `server/guestbook.mjs` è la logica: registrazione, passphrase, firma, muro,
  moderazione. Non sa dove vivono i dati, riceve uno store.
- `public/guestbook.html` è la pagina che i giocatori aprono dal sito. Oggi
  parla con le issue di GitHub; per usare questo server le basta tornare a
  chiamare `/register`, `/sign` e `/entries` invece di `issueUrl`.
- Due adattatori per quello store: `server/cloudflare.mjs` con il KV di
  Cloudflare, `server/node.mjs` con un file JSON su disco.

GitHub Pages serve solo file statici: non può ricevere una registrazione né
tenere un elenco privato. Per questo la pagina parla con un server, e finché
quell'indirizzo non è configurato la pagina si vede ma i moduli restano spenti.

## Cosa fa

1. Il giocatore scrive il nickname. Il server lo controlla, lo registra e
   restituisce una passphrase tipo `gatto-viola-9174`.
2. Nel registro finisce il nickname, la data e l'impronta dell'indirizzo IP,
   più l'hash PBKDF2 della passphrase. La passphrase in chiaro non viene
   scritta da nessuna parte e non si può recuperare.
3. Con nickname e passphrase si firma il muro. Il saluto prende il nickname del
   registro, non quello digitato.
4. Sul muro finiscono solo i saluti approvati. La pagina legge `/entries`, che
   non espone né il registro né le passphrase.

## Quello che la passphrase non fa

La registrazione è aperta: un bot può registrarsi e ricevere la sua passphrase.
La passphrase lega un saluto a un nickname, non distingue un amico da una
macchina. Quello che tiene il muro pulito sono i limiti, tutti nel file
`guestbook.mjs`:

| Limite | Valore | Dove |
| --- | --- | --- |
| Registrazioni per indirizzo al giorno | 3 | `registerPerIpPerDay` |
| Attesa fra due saluti dello stesso giocatore | 60 s | `signCooldownMs` |
| Saluti al giorno dello stesso giocatore | 10 | `signsPerPlayerPerDay` |
| Oltre N saluti al giorno il muro va in revisione | 20 | `signsPerDayBeforeReview` |
| Un saluto con un indirizzo dentro va in revisione | sempre | `hasLink` |

La difesa vera è la revisione: quello che passa il tetto resta invisibile
finché non lo approvi. Se il guestbook dovesse essere preso di mira, si abbassa
il tetto, si mette `signsPerDayBeforeReview` a zero e si approva a mano.

## Cloudflare, la via senza server da mantenere

Serve un account Cloudflare gratuito e Node in locale per `wrangler`.

```bash
npm i -g wrangler
wrangler login
cd server
wrangler kv namespace create GUESTBOOK
```

Il comando stampa un id: incollalo in `wrangler.json` al posto di
`METTERE_QUI_L_ID_DEL_NAMESPACE`. Poi il token di amministrazione, che genera
lui e che non deve finire nel repository:

```bash
openssl rand -hex 24          # copia il risultato
wrangler secret put ADMIN_TOKEN
wrangler deploy
```

L'ultimo comando stampa l'indirizzo del Worker, tipo
`https://grisbino-guestbook.<tuo-account>.workers.dev`. Quello va scritto in
`public/guestbook.html`, nella riga `const API = '';`, e poi si pubblica il
sito.

## Il tuo server, la via senza servizi esterni

```bash
ADMIN_TOKEN=$(openssl rand -hex 24) \
PORT=8787 \
DATA_FILE=/srv/grisbino/guestbook.json \
ALLOWED_ORIGIN=https://toctocduck.github.io \
node server/node.mjs
```

Dati in un file JSON, scritto in modo atomico (file temporaneo e `rename`).
Davanti ci vuole HTTPS con un certificato valido: la pagina sta su `https` e il
browser rifiuta le chiamate verso `http`. Un reverse proxy (Caddy, nginx) con
Let's Encrypt basta, e conviene limitare `registerPerIpPerDay` con l'header
`x-forwarded-for` che il proxy passa.

Esempio di unit systemd:

```ini
[Unit]
Description=Guestbook di Grisbino
After=network.target

[Service]
WorkingDirectory=/srv/grisbino
Environment=ADMIN_TOKEN=<token>
Environment=PORT=8787
Environment=DATA_FILE=/srv/grisbino/guestbook.json
Environment=ALLOWED_ORIGIN=https://toctocduck.github.io
ExecStart=/usr/bin/node server/node.mjs
Restart=always

[Install]
WantedBy=multi-user.target
```

## Leggere il registro e moderare

Con Cloudflare:

```bash
BASE=https://grisbino-guestbook.<account>.workers.dev
curl -H "Authorization: Bearer $TOKEN" "$BASE/admin/players"
curl -H "Authorization: Bearer $TOKEN" "$BASE/admin/entries?status=pending"
curl -H "Authorization: Bearer $TOKEN" "$BASE/admin/export" > backup.json
curl -H "Authorization: Bearer $TOKEN" -H "content-type: application/json" \
  -d '{"id":"<id>","action":"approve"}' "$BASE/admin/moderate"
```

Gli stessi indirizzi rispondono sul server Node. `action` è `approve` o
`reject`: con `reject` il saluto viene cancellato.

Il registro è privato perché sta dietro al token, non perché il file sia
nascosto: chi ha il token lo legge, chi non ce l'ha prende 401. Se preferisci
vederlo come file in un repository privato, `/admin/export` restituisce tutto
il contenuto in JSON, e un `curl` periodico lo salva dove vuoi.

## Costi e limiti

Cloudflare: piano gratuito, KV con 100.000 letture e 1.000 scritture al giorno.
Per un guestbook di amici sono numeri inarrivabili. Il KV è a consistenza
eventuale: due registrazioni con lo stesso nickname nello stesso secondo
potrebbero passare entrambe, e la seconda si toglie dal registro a mano. Con
D1 (SQLite) il problema non esiste, ma serve un altro giro di configurazione.

Server Node: nessun costo, ma il disco è tuo, il backup è tuo e l'HTTPS è tuo.

## Come provarlo senza montare niente

```bash
node test-guestbook.mjs
```

Ventiquattro test: validazione, forma e hash della passphrase, registrazione,
nickname doppio, tetto per indirizzo, firma, attesa fra due saluti, tetto
giornaliero, revisione dei link, moderazione, store su file, adattatore
Cloudflare con un KV finto, CORS, pagina e collegamento dalla home. Fuori
restano solo il deploy e la rete: quelli si vedono solo in produzione.
