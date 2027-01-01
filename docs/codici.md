# Console dei codici

La console dei codici si apre dalla pausa con `\` o col pulsante «Codici»: qui stanno i ventidue trucchi, gli alias vecchi e l'elenco completo che stampa `aiutino`.

## Come funziona

Il gioco ha una pseudo console come quella di certi RPG enormi: si preme `\` e il gioco va in pausa, con una riga di comando pronta. Scrivi il codice, `Invio` esegue, `Esc`, `\` o `nanna` riportano al punto di prima. Le frecce su e giù richiamano i codici già scritti; il registro resta a schermo finché non ricarichi la pagina. Su telefono e tablet la console si apre dal pannello pausa con il pulsante `Codici`, perché il tasto `\` non esiste.

I nomi vengono dalla saga e servono solo come parola da digitare: la riga di `aiutino` e la colonna della tabella dicono cosa cambia, con i numeri, e non raccontano il personaggio dietro il nome. Un codice che si accende e si spegne è marcato «interruttore»; uno che sforna, cura o teletrasporta no, e ripeterlo rifà l'operazione.

Il codice `aiutino` stampa l'elenco completo nel registro della console: un blocco per famiglia, una riga per codice con uso, effetto e alias. È il modo per non dover consultare questa tabella mentre si gioca.

L'aiutino a schermo non è più un paragrafo incolonnato con gli spazi. Il testo resta (`cheatCatalog()`), ma la console disegna la versione a schede di `cheatCatalogData()`: ogni famiglia è un'intestazione con il numero dei codici, ogni codice è una riga di griglia con l'uso in Courier nella colonna da 158 pixel e l'effetto accanto, gli alias sotto. Il motivo è che nessuna famiglia dell'interfaccia è a spaziatura fissa: con `String.padEnd` le colonne cadevano una sull'altra e ogni voce diventava un blocco che andava a capo sotto il nome. Sotto i 700 pixel la griglia si chiude in una colonna sola, con l'uso sopra l'effetto. Le misure di partenza sono 13px per uso ed effetto, 12px per la nota, 11px per intestazioni e alias, più il boost del testo, quindi 19, 18 e 17 a schermo: nessuna base scende sotto gli 11px, perché il carattere dell'interfaccia è una scelta di chi gioca e il pannello impone a tutte le famiglie un'altezza della x di 0,52 volte la dimensione, quindi a 10px l'alias resta con 5,2px di x e non si legge. `test-cheats.mjs` controlla che ogni codice abbia una scheda sola, che le famiglie restino nell'ordine, che le regole CSS esistano e che nessuna misura scenda sotto il minimo.

La console non è una sequenza di tasti alla PlayStation: è una riga di testo, quindi i codici si leggono e si correggono. `src/cheats.js` contiene il registro dei comandi; `main.js` fornisce le azioni sul mondo (salto di tappa, avatar, grandine di fette), `player.js` legge i moltiplicatori di fisica e `ui.js` disegna il pannello.

| Codice | Effetto | Scrive nel salvataggio |
|---|---|---|
| `aiutino` | stampa l'elenco: uso, effetto e alias di ogni codice, divisi per famiglia | no |
| `grimaldello` | completa tutte e 60 le tappe, porta gli amici liberati ad almeno 5, assegna i quattro stivali e il kit completo (basso e fondina) | sì |
| `gattabuia` | mostra e arruola tutti e 30 gli amici nella sessione; il salvataggio resta invariato | no |
| `sbobbapizza` | munizioni infinite: i colpi non consumano il caricatore, durata e recupero del tiro restano uguali (interruttore) | no |
| `guanti` | nessun danno da nemici o da cadute: la barra non scende e le vite restano (interruttore) | no |
| `gattone` | riempie al 100% la barra della salute della vita in corso, senza cambiare il numero di vite | no |
| `forno [numero]` | aggiunge N fette di punteggio, non munizioni (1-999, default 30) | no |
| `frateivan` | barra piena, 30 fette e colpi ricaricati subito; le vite non cambiano | no |
| `sindacopo` | scala ×2,4, velocità ×1,2 e salto ×1,25; spegne `lumachino` (interruttore) | no |
| `lumachino` | scala ×0,34, velocità ×1,4 e salto ×0,9; spegne `sindacopo` (interruttore) | no |
| `antirazzo` | salto ×2,2 e gravità ×0,45: si sale più in alto e si scende piano (interruttore) | no |
| `rapa` | testa ×2,1, il resto del corpo invariato (interruttore) | no |
| `stivali` | velocità ×2,5, moltiplicata per quella di `sindacopo` o `lumachino` (interruttore) | no |
| `glassato` | ferma nemici e boss dove sono: non si muovono, non inseguono, non attaccano; fette, casse e portali continuano (interruttore) | no |
| `baba` | tempo del gioco al 35 per cento: fisica, nemici e animazioni rallentano, l'interfaccia no (interruttore) | no |
| `nightclub` | ruota i colori delle due luci della scena, senza aggiungere geometria (interruttore) | no |
| `grandine [numero]` | fa cadere N fette dall'alto, da raccogliere saltando (1-80, default 24) | no |
| `doppelganger <nome>` | sostituisce Grisbino con uno dei 31 amici della raccolta, con il suo modello e la sua arma | no |
| `saloon <numero o nome>` | carica una tappa per numero (1-60), id o pezzo di nome, anche se bloccata | no |
| `remastered` | spegne il filtro PS1 per la sessione: disegno alla misura della tela (fino al doppio, sotto un tetto di 4,2 megapixel), niente tavolozza a 31 livelli, niente dithering, niente tremolio dei vertici, facce lisce; al menu torna pixelato (interruttore) | no |
| `esorcismo` | spegne gli 11 interruttori attivi, remaster compreso; sblocchi, amici e salvataggio restano | no |
| `nanna` | chiude la console e riprende il gioco | no |

Ogni codice ha anche alias inglesi e nomi banali accettati come scorciatoia: `sblocca`, `amici`, `fette`, `dio`, `cuori`, `pizza`, `vai`, `gigante`, `piccolo`, `luna`, `testa`, `turbo`, `congelati`, `lento`, `disco`, `pioggia`, `avatar`, `miracolo`, `remaster`, `nitido`, `hd`, `pulito`, `reset`, `chiudi`, `comandi` e `help`. `findCommand` risolve entrambi i nomi verso lo stesso comando, e l'aiutino stampa gli alias accanto a ogni codice.

Cinque famiglie: conti, fisica, mondo, immagine e console. I codici dei conti sistemano i numeri: `grimaldello` segna completate tutte e 60 le tappe, quindi anche le cinque lezioni, libera gli amici che la tappa finale pretende e mette `progress.boots` a 4 con `kit` completo, quindi le dieci zone si aprono a cascata perché ogni blocco guarda l'ultima tappa del precedente; `gattabuia` svela tutti e trenta per la sessione, senza scriverli nella raccolta; `sbobbapizza` toglie il consumo delle munizioni; `gattone` riempie la barra della salute della vita in corso senza toccare i cuori. I codici di fisica cambiano misure e tempo: `sindacopo` e `lumachino` si escludono a vicenda, `antirazzo` alza il salto e abbassa la gravità, `rapa` ingrandisce solo la testa, `stivali` moltiplica la velocità, `baba` rallenta il tempo del gioco e non l'interfaccia, `glassato` ferma nemici e boss lasciando attive fette, casse e portali, `nightclub` colora le luci esistenti senza aggiungere geometria. I codici del mondo cambiano dove si sta: `saloon` salta a una tappa qualsiasi e `grandine` chiama le fette dal cielo. La famiglia immagine ha un codice solo, `remastered`, che spegne il filtro PS1 per il resto della sessione; la console chiude l'elenco con `aiutino`, `esorcismo` e `nanna`.

Le regole di persistenza sono esplicite: i codici di fisica vivono nella sessione e spariscono al ricaricamento, mentre `grimaldello` scrive nel salvataggio perché il suo mestiere è cambiare l'avanzamento. `runCheat` restituisce `save: true` solo per quello, e `main.js` chiama `persist()` solo in quel caso. `gattabuia` sta nel mezzo: accende `state.revealFriends`, quindi il codice mostra e arruola tutti e trenta nella sessione, ma `progress.friends` non viene toccato, e alla partita dopo la raccolta torna ai soli amici davvero liberati. Anche la schermata della raccolta legge una copia con gli amici svelati, non il salvataggio. Il codice `saloon` forza l'ingresso anche in una tappa bloccata, senza sbloccare il resto; `doppelganger` riusa `buildFriendAvatar` e l'arma personale dell'amico, quindi non inventa modelli.

Non c'è nessuna difesa contro chi modifica il salvataggio: il gioco gira nel browser e questa console è dichiarata, non nascosta. L'unica accortezza è che i codici non possono rompere il salvataggio, perché `normalizeProgress` continua a filtrare amici inesistenti e cimeli inventati al caricamento. `test-cheats.mjs` copre stato, moltiplicatori, fisica del salto, sblocchi, alias, l'aiutino, comandi rotti, collegamento del tasto e presenza del pannello nel DOM.
