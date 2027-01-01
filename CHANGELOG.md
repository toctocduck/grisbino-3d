# Cambiamenti

Storia del progetto, commit per commit: 430 modifiche in 11 giorni di lavoro, dalla prima riga alla 0.111.1.

Le sezioni sono le linee di versione, dalla più recente alla più vecchia; una freccia (`0.9.0 → 0.9.1`) indica che dentro la sezione ci sono più rilasci di riparazione. Ogni riga è un commit: identificatore abbreviato, versione esatta in cui è entrato, cosa è cambiato. La versione è quella che `package.json` dichiarava in quel commit, quindi un commit che chiude un rilascio compare nella versione che ha appena pubblicato, non in quella precedente.

Il file si rigenera dalla storia con `npm run changelog`, non si scrive a mano. I commit di merge dei pull request sono esclusi perché non portano modifiche proprie; i messaggi sono riportati come sono stati scritti, tolti solo i prefissi ridondanti (`0.42.0:`, `feat:`, `[1/2]`) e il punto finale.

Il `README.md` descrive il gioco: qui c'è solo cosa è cambiato e quando.

## 0.111.0 → 0.111.1 — 31 dicembre 2026 – 1 gennaio 2027

- `cb053e5` · 0.111.1 — Icona anche alle introduzioni, e la card nell'albero dei file
- `38fa301` · 0.111.1 — Anteprima dei link: la card ha la figura, 1200×630 e 128 KB
- `1a175c3` · 0.111.1 — Icona: la scheda del browser mostra Grisbino, un PNG da 15 KB dal ritratto
- `ef2fb11` · 0.111.1 — Documentazione: la scheda da telefono invita a «Il tomo» e ad ascoltare l'OST
- `ceb7427` · 0.111.1 — Documentazione: il rimando a LORE.md parte da docs/, non dalla radice
- `403564c` · 0.111.1 — Testi: la porta della home e le introduzioni dicono «Il tomo», come il menu
- `89d5798` · 0.111.1 — CHANGELOG: rigenerato dalla storia, con la 0.111.1 e i dieci commit che mancavano
- `2ce5468` · 0.111.1 — Documentazione: le prove passano, la sezione «da aggiornare» diventa «Prove»
- `5e6330b` · 0.111.1 — Prove: asserzioni allineate a three vero e al fuso di chi salva
- `43285c4` · 0.111.1 — Prove: WebGL finto completo e renderer iniettabile nei visori
- `6285d3e` · 0.111.1 — Documentazione: i nomi delle voci seguono il testo nuovo («Il tomo», «Ascolta l'OST»)
- `f1503a3` · 0.111.1 — APK: la WebView apre `?app=1`, altrimenti il guscio mostra la pagina da telefono e non il gioco
- `fd229f3` · 0.111.1 — Ondate: perché sono spente lo dice una riga a schermo, non solo il title del pulsante
- `157a7b5` · 0.111.1 — Testi dell'interfaccia: dieci zone nella porta della home, «Il tomo» al posto di «Il libro», «Ascolta l'OST»
- `4f7e68a` · 0.111.1 — Player OST: «a caso» mescola anche in avanti, da fermo si parte dalla prima traccia, il fumetto dell'i si chiude col tocco fuori
- `d3059da` · 0.111.0 — README da 1.448 righe a 111: la tecnica va in docs/, la storia nel CHANGELOG
- `d2a8e10` · 0.111.0 — CHANGELOG.md dalla storia: 413 commit per versione, generatore in scripts/ e voce npm run changelog
- `206ac74` · 0.111.0 — Numeri delle viste controllati dai test: cornice verticale e peso della profondità, nessuna prova fuori da npm test, conteggio della suite corretto
- `091f0c4` · 0.111.0 — Test e README della 0.111.0: ventidue prove sulle visuali, nebbia del livello, vento a schermo, fresnel ortografico; versione e build.txt

## 0.110.0 — 31 dicembre 2026

- `51e4ed6` · 0.110.0 — Viste tecniche: nebbia in g.worldFog, inclinazione e cornice, posa anche in pausa, tremolio sugli assi dello schermo, vento con la direzione a schermo, fresnel ortografico
- `0795bbd` · 0.110.0 — Test delle quattro visuali, stile della tendina e README della 0.110.0
- `8146e89` · 0.110.0 — Quattro visuali: 2D laterale e isometrica ortografiche, tendina al posto della casella, centratura solo con la vista da dietro

## 0.109.0 — 31 dicembre 2026

- `8a001aa` · 0.109.0 — Il fumetto della nota nel pannello OST

## 0.108.0 — 31 dicembre 2026

- `e6a52cc` · 0.108.0 — Righe del player in due parti e Gioppino, premio della Gabbia dei Sette

## 0.107.0 — 31 dicembre 2026

- `075794c` · 0.107.0 — Le cinque varianti modali suonano in otto tappe, con il banco della zona

## 0.106.0 — 31 dicembre 2026

- `952cc35` · 0.106.0 — Cinque brani modali e le griglie d'archivio in legacy

## 0.105.0 — 31 dicembre 2026

- `a81110c` · 0.105.0 — Home e crediti della home avevano un gestore undefined, ora si legge al clic

## 0.104.0 — 30 dicembre 2026

- `3c7699a` · 0.104.0 — L'amico in campo non e piu la riserva di se stesso

## 0.103.0 — 30 dicembre 2026

- `a66aef5` · 0.103.0 — Il riquadro dei minigiochi scrive e disegna solo quando serve, prova delle scritture a schermo fermo

## 0.102.0 — 30 dicembre 2026

- `aac807a` · 0.102.0 — HUD che scrive solo quando cambia, prova del salvataggio rotto all'avvio

## 0.101.0 — 30 dicembre 2026

- `3620877` · 0.101.0 — Via il mirino dal duello, inquadratura continua alle soglie, salvataggio illeggibile che si annuncia

## 0.100.0 — 30 dicembre 2026

- `6f3078d` · 0.100.0 — build.txt allineato alla versione
- `7e8715e` · 0.100.0 — Passo fisso sotto i 30 fps, mondo del duello in ogni fase, affinità sui boss, squadra secondo il pool

## 0.99.0 → 0.99.9 — 28–29 dicembre 2026

- `6c2bfae` · 0.99.9 — README: la squadra scelta si eredita, Grisbino si toglie con un compagno
- `75ee3d9` · 0.99.9 — La squadra scelta resta nelle tappe dopo, e Grisbino si toglie se c'è un compagno
- `27faad0` · 0.99.8 — README: la camera del duello, il mirino condiviso e la fine delle tracce sul ring
- `009be1b` · 0.99.8 — Il duello usa la camera e il mirino dei livelli, e i colpi si consumano
- `57841a5` · 0.99.7 — README: il posto di Grisbino non si toglie e il via dice cosa fa
- `5de7c1d` · 0.99.7 — Grisbino non esce piu dalla squadra e il via dice sempre cosa fa
- `33092a2` · 0.99.6 — README: il posto occupato mostra il personaggio e il clic ce lo lascia
- `82ee689` · 0.99.6 — Il posto in squadra mostra il suo personaggio nel riquadro, e il clic ce lo lascia
- `6a970e7` · 0.99.5 — README: palco a sinistra e scheda che si pulisce a ogni disegno
- `63f9bbe` · 0.99.5 — Il palco del duello si pulisce a ogni disegno, gli avatar non si accatastano piu
- `c1b07f0` · 0.99.4 — README: lo schermo diviso vale solo per il PvP
- `9cedbc6` · 0.99.4 — Schermo diviso solo in PvP, in PvE una camera sola a tutto schermo
- `92ffde6` · 0.99.3 — README 0.99.3: il duello usa le mappe dei boss, il ring resta al torneo
- `4de2262` · 0.99.3 — Il duello combatte sulle mappe dei boss, ring solo nel torneo, uscita dal ring, home che esce, camera fissa
- `3780e7c` · 0.99.2 — README 0.99.2: come sono fatti i cinque boss della zona 1
- `94b19b4` · 0.99.2 — I cinque boss della zona 1 sono figure fatte a mano, niente davanti agli occhi
- `5d0eb22` · 0.99.1 — README: i boss tornano senza accessori, e la sezione dice perché
- `6d8cb0a` · 0.99.1 — Via test-boss-looks.mjs, gli accessori dei boss non servono più
- `087de6d` · 0.99.1 — Via src/boss-parts.js, gli accessori dei boss non servono più
- `54f52ce` · 0.99.1 — Via src/boss-looks.js, gli accessori dei boss non servono più
- `7079686` · 0.99.1 — Via gli accessori dei boss, i modelli tornano quelli di prima
- `c17744e` · 0.99.0 — README: il codice remastered, la famiglia immagine e i limiti del remaster
- `7f681a4` · 0.99.0 — Il codice remastered spegne il filtro PS1 per la sessione

## 0.98.0 → 0.98.1 — 28 dicembre 2026

- `68bae4d` · 0.98.1 — README: viewport del filtro finale nello schermo diviso
- `022fcf7` · 0.98.1 — Duello: il filtro finale torna su tutta la tela, non sul riquadro dell'ultima camera
- `fb7ee0f` · 0.98.0 — README: la sezione sull aspetto dei boss e il Bandito delle Noci
- `f83086c` · 0.98.0 — Scheda d aspetto per ogni boss, Bandito delle Noci al posto della Cintura Vuota

## 0.97.0 — 28 dicembre 2026

- `28e49f1` · 0.97.0 — README: pagine del duello, diorami delle arene, palco del personaggio
- `b31f4f5` · 0.97.0 — Duello a tre pagine, immagini 3D delle arene, palco del personaggio

## 0.96.0 — 28 dicembre 2026

- `253c36f` · 0.96.0 — Il Magnate di Marte col fez e Santa Bonarda in persona come statua viva

## 0.95.0 — 28 dicembre 2026

- `a364003` · 0.95.0 — I modelli dei boss entrano nella vetrina del Duello Mandello

## 0.94.0 → 0.94.1 — 28 dicembre 2026

- `5d58029` · 0.94.1 — Difficolta: la terza si chiama Difficile, non Duro. Chiavi invariate per i salvataggi
- `2d3757b` · 0.94.0 — Duello Mandello: vetrina con i chiusi in sagoma nera senza riquadri, manopola per l ordine d ingresso

## 0.93.0 — 28 dicembre 2026

- `35bf341` · 0.93.0 — Testo dell interfaccia piu grande di sei punti: token --text-boost su tutte le misure, canvas esclusi

## 0.92.0 — 28 dicembre 2026

- `21453e8` · 0.92.0 — Difficolta AI generale: profili facile/normale/duro nel pannello impostazioni, separati dal duello

## 0.91.0 — 28 dicembre 2026

- `ba99800` · 0.91.0 — Duello Mandello: modalita a due giocatori con schermo diviso, squadre fino a cinque, arene delle tappe boss, regia e HUD

## 0.90.0 — 28 dicembre 2026

- `8bc49a2` · 0.90.0 — Lo stato torna al menu prima di entrare in tappa dal pannello squadra
- `abb432d` · 0.90.0 — Scelta della squadra a cinque posti, con modelli 3D nelle schede

## 0.89.0 → 0.89.2 — 28 dicembre 2026

- `a28bd4d` · 0.89.2 — Nomi dei boss: il maggiordomo al posto della contessa, il Capobanda dei Bravi al posto di quello del Gattone
- `4f68e06` · 0.89.1 — Il codice «aiutino» al posto di «bignamino»
- `0ade5dd` · 0.89.0 — I dettagli decorativi si dipingono sull oggetto: fori del flauto, corde e tasti delle chitarre, tasti del piano, feritoie dell armonica

## 0.88.0 — 28 dicembre 2026

- `d1ac885` · 0.88.0 — La scheda degli amici dice anche il colpo, con lo stesso nome dell HUD

## 0.87.0 → 0.87.1 — 28 dicembre 2026

- `0a29787` · 0.87.1 — La natura della scheda e la casella attiva passano al rosso: il giallo su crema non si legge
- `97effc1` · 0.87.0 — La regia aspetta il tasto: il tempo delle battute diventa il minimo di lettura

## 0.86.0 — 28 dicembre 2026

- `cd98678` · 0.86.0 — Angoli uniformi su tutto il sito: due token, 16px per i pannelli e 10px per i controlli

## 0.85.0 — 28 dicembre 2026

- `e7f1e77` · 0.85.0 — Povia lancia l'Acuto del piccione: onda sonora direzionata e campione incorporato

## 0.84.0 — 28 dicembre 2026

- `5671cc2` · 0.84.0 — Colpi: sfumatura a terra con tetto di 2 secondi, e la gabbia li aggiorna

## 0.83.0 → 0.83.3 — 28 dicembre 2026

- `fea93b7` · 0.83.3 — Console: misure del bignamino a 13px e 11px, niente sotto 11
- `a715fe4` · 0.83.2 — Il bignamino è un elenco a schede, non un paragrafo incolonnato con gli spazi
- `c614cff` · 0.83.1 — Toccando la card della regia si va avanti, come dice la riga
- `d5ddb63` · 0.83.0 — La card della regia dice come si va avanti, non solo quanto resta

## 0.82.0 → 0.82.2 — 28 dicembre 2026

- `98e8f31` · 0.82.2 — I titoli dei pannelli perdono il maiuscolo forzato
- `ad297f6` · 0.82.1 — Il contatore delle fette resta giallo con ogni carattere
- `a704bc9` · 0.82.0 — Mirino del colpo a distanza, quattro pixel davanti al personaggio

## 0.81.0 → 0.81.1 — 28 dicembre 2026

- `b356ba2` · 0.81.1 — Il colpo a distanza parte anche col tasto sinistro del mouse
- `6776cae` · 0.81.0 — Impostazioni: pannello con visuale e carattere selezionabile, Pixelify Sans di serie

## 0.80.0 → 0.80.5 — 28 dicembre 2026

- `f584782` · 0.80.5 — Via i residui della fetta lanciata, munizioni documentate
- `5e9ff89` · 0.80.4 — Colonna HUD unica, la box dell obiettivo non si sovrappone piu
- `7cdcf86` · 0.80.3 — Testi del tutorial riscritti, Marie Antoine al maschile
- `ffe3658` · 0.80.2 — I tre tasti dei poteri si provano una volta sola
- `0e96332` · 0.80.1 — Il duello del cortile, senza spoilerare che è finto
- `63ae954` · 0.80.0 — Prove guidate nella zona 0 e la prova generale con Marie Antoine

## 0.79.0 → 0.79.6 — 25–28 dicembre 2026

- `a572125` · 0.79.6 — Bignamino senza lore, effetto di ogni codice con i numeri
- `bf6a23e` · 0.79.5 — README 0.79.5: paragrafo sull azzeramento dei progressi, voce test-reset.mjs, file intero
- `7a7a0f9` · 0.79.5 — Ripristina style.css per intero (lo strumento di lettura lo aveva troncato)
- `b6e64ed` · 0.79.5 — README 0.79.5: paragrafo sull azzeramento dei progressi e voce test-reset.mjs
- `6587403` · 0.79.5 — Azzeramento dei progressi nel pannello Salvataggi, con conferma a tre passaggi
- `d36988e` · 0.79.4 — README, la curva del gruppo in scena, il passo delle comparse e la caccia nell arena
- `b998c64` · 0.79.4 — Nelie ondate il gruppo in scena cresce fino a dodici, comparse piu fitte e nemici che cercano il giocatore
- `d726e20` · 0.79.3 — README, il conto delle uccisioni delle ondate e il limite del vecchio conteggio
- `0a0ee15` · 0.79.3 — Il conto delle uccisioni delle ondate si aggiorna quando il nemico cade
- `cc24686` · 0.79.2 — Le schermate leggono i nomi di api al momento della chiamata, con due test che avrebbero visto il guasto (bootstrap vero e nomi su api)
- `c87d191` · 0.79.1 — Ripristinati gli alias di import (activatePower, endBossRush) e due test sui collegamenti dei moduli
- `c35589c` · 0.79.0 — README: la mappa delle ondate a stanze e il nuovo test della pianta
- `ff807c6` · 0.79.0 — Ondate: la mappa diventa quattro stanze in stile zombi

## 0.78.0 — 25 dicembre 2026

- `7eeb93b` · 0.78.0 — Versione 0.78.0: schermate separate e README dei confini

## 0.77.0 — 25 dicembre 2026

- `0811247` · 0.77.0 — I sorgenti si leggono con readAll, confini di main.js e ui.js (parte 3/3)
- `b9f9a43` · 0.77.0 — I sorgenti si leggono con readAll, confini di main.js e ui.js (parte 2/3)
- `71c69d5` · 0.77.0 — I sorgenti si leggono con readAll, confini di main.js e ui.js (parte 1/3)
- `8abf93f` · 0.77.0 — main.js diviso in diciassette schermate col contratto api, e ui.js in src/ui/
- `cafc701` · 0.77.0 — README: zoom, giro col mouse e nomi nascosti nella vista dall'alto
- `376cbbc` · 0.77.0 — main.js: scarto del mouse nella vista dall'alto e cartellini senza nome
- `22395da` · 0.77.0 — Vista dall'alto: zoom più stretto, giro col mouse sul personaggio, nomi nascosti

## 0.76.0 — 25 dicembre 2026

- `6f2286a` · 0.76.0 — README: i sette minigiochi, la rotazione e le famiglie dei poteri
- `a849168` · 0.76.0 — Sette minigiochi: pioggia, eco, casse, tiro alla fune; il rally usa il corpo come racchetta

## 0.75.0 → 0.75.1 — 25 dicembre 2026

- `c5cd1d6` · 0.75.1 — La quota della vista dall'alto segue il campo visivo
- `50d6f63` · 0.75.0 — Vista dall'alto stile GTA 2, tasto V e casella in pausa

## 0.74.0 — 25 dicembre 2026

- `2c7db18` · 0.74.0 — Consiglio del portale: obiettivi finiti, non "una cosa"
- `1156b81` · 0.74.0 — Consiglio del boss: due punti su tre, non "pesa"
- `c8080dc` · 0.74.0 — Consiglio del robot: non viene colpito, non "non si colpisce"
- `697bca5` · 0.74.0 — Corde solide sul ring e pubblico animato

## 0.73.0 → 0.73.1 — 25 dicembre 2026

- `04031e0` · 0.73.1 — Coriandoli sul ring della gabbia
- `2a96a2c` · 0.73.0 — README: il ring del torneo al posto della gabbia a celle, e il nome SindaKa
- `46d4d91` · 0.73.0 — Test del ring, del portale spento nella gabbia e del nome SindaKa
- `263931b` · 0.73.0 — La gabbia dei sette diventa un ring da torneo, senza muri né celle
- `25c2c87` · 0.73.0 — Il boss SindaKa si chiama SindaKa, e la gabbia smette di leggere un livello che non esiste

## 0.72.0 → 0.72.1 — 24–25 dicembre 2026

- `b96a310` · 0.72.1 — README: capitolo «Tempo sprecato in baggianate»
- `aea9f94` · 0.72.1 — Capitolo sul tempo sprecato, con i commit che hanno chiuso le baggianate
- `2a86447` · 0.72.0 — Elimina server/README.md
- `2984737` · 0.72.0 — Elimina server/wrangler.json
- `317ea11` · 0.72.0 — Elimina server/node.mjs
- `e56ceef` · 0.72.0 — Elimina server/file-store.mjs
- `a1f3be1` · 0.72.0 — Elimina server/cloudflare.mjs
- `e910885` · 0.72.0 — Elimina server/guestbook.mjs
- `773b09e` · 0.72.0 — Elimina test-guestbook.mjs
- `0ce909a` · 0.72.0 — Elimina .github/workflows/guestbook.yml
- `93e5125` · 0.72.0 — Elimina scripts/build-guestbook.mjs
- `67b3079` · 0.72.0 — Elimina public/guestbook.json
- `d7062ed` · 0.72.0 — Elimina public/guestbook-core.js
- `10a8f95` · 0.72.0 — Elimina public/guestbook.html
- `71a0a74` · 0.72.0 — README: via la sezione del guestbook
- `a6b0356` · 0.72.0 — Via il guestbook dalla home e dai test

## 0.71.0 → 0.71.1 — 24 dicembre 2026

- `c2add2b` · 0.71.1 — Guestbook: aggiorna il muro
- `149b385` · 0.71.1 — La Action del guestbook ripubblica il sito, altrimenti il muro resta vecchio
- `48f2e47` · 0.71.0 — README: il muro del guestbook si legge da un file, non dalla API
- `0f555be` · 0.71.0 — Il muro del guestbook è un file del sito, generato dalla Action

## 0.70.0 → 0.70.1 — 24 dicembre 2026

- `4cf52d2` · 0.70.1 — Il muro tiene cinque minuti la risposta di GitHub e non si svuota quando GitHub frena
- `afedaec` · 0.70.0 — Il guestbook sta su GitHub, senza server: si scrive con le issue e si legge dall’API

## 0.69.0 — 24 dicembre 2026

- `9b46d75` · 0.69.0 — Il muro di fiamme è fatto di lingue appuntite, non di quattro travi

## 0.68.0 → 0.68.1 — 24 dicembre 2026

- `5744a75` · 0.68.1 — README: anche nel testo il two step resta two step
- `80139b3` · 0.68.1 — Il kit si chiama «Two step e sub», non «Due passi»
- `ce19af8` · 0.68.0 — Dalla home si arriva al guestbook, e il README dice come sta in piedi
- `03d484c` · 0.68.0 — Adattatore Node, documentazione del guestbook, test in catena

## 0.67.0 → 0.67.2 — 24 dicembre 2026

- `0e9dd59` · 0.67.2 — Pagina del guestbook, regole condivise e server (Cloudflare o Node)
- `ad9af67` · 0.67.2 — README: i brani del pannello si chiamano trascritti anche nel testo
- `75a3bb4` · 0.67.2 — Nel pannello OST il gruppo si chiama «Brani trascritti» e la nota dice cosa contiene
- `242c903` · 0.67.1 — Sulla scheda da telefono il pulsante dice «Ascolta O.S.T.»
- `457139a` · 0.67.0 — README: il player della home, due tracce in tondo e il titolo che scorre
- `7777566` · 0.67.0 — Player in alto nella home con play, avanti, barra e titolo che scorre

## 0.66.0 — 24 dicembre 2026

- `6400cd6` · 0.66.0 — La zona 7 è di Stefano, in bianco e nero, con la pioggia e il jazz noir

## 0.65.0 — 24 dicembre 2026

- `e7a4a88` · 0.65.0 — La barra dell OST diventa un cursore che sposta la riproduzione

## 0.64.0 — 24 dicembre 2026

- `b99b591` · 0.64.0 — L OST da telefono senza visualizer, elenco scorrevole

## 0.63.0 — 24 dicembre 2026

- `b177a22` · 0.63.0 — Un giro per traccia nell OST, senza dissolvenza

## 0.62.0 — 24 dicembre 2026

- `9030cbd` · 0.62.0 — L'ultima tappa suona l'assedio finale (tema di Grisbino epico)

## 0.61.0 — 24 dicembre 2026

- `ba6bf11` · 0.61.0 — Rosso Marte: il tema di Grisbino in thrash metal

## 0.60.0 — 24 dicembre 2026

- `64222f0` · 0.60.0 — Pagina da telefono: libro e OST con il player

## 0.59.0 — 24 dicembre 2026

- `c3626fd` · 0.59.0 — Power metal al gallop a 132 BPM, 303 in sedicesimi con accenti ogni tre, drum and bass col tappeto di charleston

## 0.58.0 — 24 dicembre 2026

- `271becb` · 0.58.0 — La coda dell'OST passa davvero alla traccia dopo (durata delle griglie procedurali) e il lead del remix drum and bass torna sulle posizioni del tema

## 0.57.0 — 24 dicembre 2026

- `bf83257` · 0.57.0 — Remix del tema del mago rifatti (riff baritono intero, griglie di genere, banchi reggaeton/metal/acido/passi, drive nel motore)

## 0.56.0 — 24 dicembre 2026

- `6fe6eba` · 0.56.0 — Il tema del mago suona anche il raddoppio all ottava, non solo la batteria

## 0.55.0 — 24 dicembre 2026

- `b350899` · 0.55.0 — README, registro del tema del mago e raddoppio udibile
- `22165d5` · 0.55.0 — OST: cinque remix del tema del mago (reggaeton, epic metal, tech trance, dnb, chiptune) — 0.55.0

## 0.54.0 → 0.54.1 — 24 dicembre 2026

- `f58835b` · 0.54.1 — OST e crediti: il titolo del brano al posto della sigla del file
- `1dc322e` · 0.54.0 — OST: trasporto a simboli, barra di avanzamento e cinque modi di ripetizione

## 0.53.0 → 0.53.5 — 24 dicembre 2026

- `20a19ae` · 0.53.5 — README: trasporto e modi di ripetizione del player OST
- `1b2d6ec` · 0.53.5 — Crediti: attribuzione del frammento di Olson ai Boards of Canada
- `70f287f` · 0.53.4 — Crediti: autore della musica e brani per titolo, via le note tecniche
- `bc12eef` · 0.53.3 — Testo:OST come voce dell hub senza confronti, accenti corretti
- `2f5c6b5` · 0.53.2 — README: l OST e una voce dell hub, non una porta; otto voci elencate
- `47c960e` · 0.53.2 — OST: remix drum and bass del tema della home
- `216fa96` · 0.53.1 — README: descrizione dello stato attuale, senza storia delle versioni; OST con il remix drum and bass
- `aa15fb2` · 0.53.1 — Label dei crediti, test aggiornati, versione 0.53.1
- `1e55cdc` · 0.53.0 — Crediti apribili dalla home e dal menu, sottotitolo proprio
- `7e72426` · 0.53.0 — Titoli veri dei brani nel catalogo e nei crediti
- `cc775e1` · 0.53.0 — Titoli dei brani e crediti raggiungibili dal menu
- `0317b01` · 0.53.0 — Stile del pannello OST, test e versione 0.53.0

## 0.52.0 → 0.52.14 — 23–24 dicembre 2026

- `0a78cfb` · 0.52.14 — Pannello OST con visualizer PSX nel gioco
- `155c954` · 0.52.14 — Catalogo OST e spettro per il visualizer
- `12cf3e3` · 0.52.14 — Sezione OST, analyser dello spettro e voci dei test
- `a61cfac` · 0.52.14 — README: sezione sull anteprima dei link e voce del test
- `1bc521a` · 0.52.14 — Build 0.52.14: anteprima dei link senza build e senza APK, open graph e test
- `5ceb92b` · 0.52.13 — Build 0.52.13: scheda di Povia, consiglio sulla caduta, test
- `5e15607` · 0.52.12 — README: nuovo look di Povia e consiglio sulla caduta corretto
- `257eda7` · 0.52.12 — Povia: capelli castani lunghi, camicia bianca aperta e cappello di stagnola
- `c81e433` · 0.52.12 — Build 0.52.12: il tema del mago suona nei livelli in cui compare Marie Antoine
- `a090a92` · 0.52.11 — README: il tema del mago e la sua distribuzione
- `2687c98` · 0.52.11 — Tema di Marie Antoine (ma) in midi-charts: 26 battute, 123 BPM, 1112 note
- `4bc224b` · 0.52.11 — README: nota sul basso ridisegnato nella 0.52.11
- `2215591` · 0.52.11 — Bump 0.52.11 e nota sul basso ridisegnato
- `68a91eb` · 0.52.11 — Basso del pannello narrato ridisegnato di fronte e simmetrico
- `1964f7d` · 0.52.10 — README: la sezione dei due brani della zona 1 e la struttura aggiornata
- `a0a06c1` · 0.52.10 — startMusic generico: ogni brano scritto passa dal giro calcolato e dal kit della zona
- `9ff4693` · 0.52.10 — Brani della zona 1: modulo midi-charts.js e nota di build 0.52.10
- `05d64cd` · 0.52.10 — Brani della zona 1: gto e gt da MIDI, sorteggio al 5 per cento e kit della zona
- `828e02a` · 0.52.9 — Raccolta con i boss in fondo e README
- `e358935` · 0.52.9 — Modello condiviso dei boss e stile delle schede
- `45ee54d` · 0.52.9 — Schede e modelli dei boss nel codex, bottone del visore e pagina
- `953bd6d` · 0.52.9 — Schede dei boss nella raccolta: dati, visore e test
- `207dab6` · 0.52.8 — Messaggio di accensione e README
- `db9ee58` · 0.52.8 — Etichetta della camera agganciata divisa in titolo e nota
- `67feed0` · 0.52.8 — La casella della camera agganciata dice a chi serve
- `e322da7` · 0.52.7 — (2b/2): README, nota sul timbro del tomo
- `02b9d6c` · 0.52.7 — (2a/2): elemento del timbro nel pannello del tomo
- `3691a2d` · 0.52.7 — Timbro della legge di trasparenza nel tomo e barre [REDACTED]
- `a52d0e7` · 0.52.6 — SindaKa nel libro, 42 battute e tre titoli di capitolo
- `47918d6` · 0.52.6 — README, nota sul nome SindaKa
- `60e01f1` · 0.52.6 — Schede tappe, cimelio del manifesto, scene e test dei boss
- `49bb867` · 0.52.6 — La sindaca si chiama SindaKa, versione e documenti
- `952bb4b` · 0.52.5 — Test di HUD, caricamento, menu, fette, voci e zona
- `9347a3b` · 0.52.5 — Test di affinita, arena, codici, cuore, pericoli e amici
- `e8ccae9` · 0.52.5 — Ritratto con la fetta di sbobbapizza
- `f99ecd5` · 0.52.5 — (7b/8): README con nomi SBOBBA e nota sui [REDACTED]
- `841bcc9` · 0.52.5 — (7a/8): descrizione della build
- `5c131ca` · 0.52.5 — Sei marcatori [REDACTED] nel libro
- `be160b6` · 0.52.5 — Interfaccia, versus, voci e mondo
- `8fd7eb7` · 0.52.5 — Modelli, giocatore, poteri, progressione con alias dei salvataggi
- `d3b844a` · 0.52.5 — Main, mappa, minigiochi e consigli di caricamento
- `2657b09` · 0.52.5 — Collezionabili, scene, entita e livelli con la radice SBOBBA
- `3a81dd8` · 0.52.5 — Documenti e primi moduli con la radice SBOBBA
- `d7448f5` · 0.52.4 — Icona audio accesa o spenta in home, hub e tomo
- `18e60f9` · 0.52.3 — Rimuove test-music-tempo.mjs, non serve più al tempo della musica
- `f31a028` · 0.52.3 — Rimuove src/music-tempo.js, non serve più al tempo della musica
- `b8e92b9` · 0.52.3 — Via la velocità 1,5x dell amplificatore, il brano tiene il suo tempo
- `7f15b77` · 0.52.2 — Il brano di zona 0 suona anche nelle quattro lezioni di apertura, e un avviso se il motore audio retro non si carica
- `a473c5d` · 0.52.1 — La camera agganciata diventa una casella sotto i pulsanti della pausa
- `f376f28` · 0.52.0 — Motore e livelli suonano il brano di zona 0
- `2cd87be` · 0.52.0 — Brano di zona 0 dal MIDI, con una variazione di timbri per livello

## 0.51.0 — 23 dicembre 2026

- `5f5e92c` · 0.51.0 — Modello al 50% che si sposta nello spazio e conferma a barra piena

## 0.50.0 — 23 dicembre 2026

- `8279cb0` · 0.50.0 — Corsa del giorno con nemici assortiti, ostacoli del giorno e prop visibili

## 0.49.0 → 0.49.2 — 23 dicembre 2026

- `248cf76` · 0.49.2 — Trappola per topi, sbarra trasversale alla larghezza e scatto lungo il lato lungo verso l esca
- `f406813` · 0.49.1 — Testi 0.49.1: un fatto per frase, la chiazza di sbvrrolatte e la trappola per topi dette come stanno
- `e62f220` · 0.49.0 — Schermata di caricamento 0.49.0: cinque secondi con barra vera, consiglio utile e modello che gira

## 0.48.0 — 23 dicembre 2026

- `001695e` · 0.48.0 — Corsa del giorno: validatore più leggibile, senza ramo vuoto
- `96fe435` · 0.48.0 — Corsa del giorno: pista generata dalla data con validatore di salto

## 0.47.0 → 0.47.1 — 23 dicembre 2026

- `aaf0cd3` · 0.47.1 — Scheda mobile: il messaggio detto una volta sola
- `4445a39` · 0.47.0 — Zona extra La Gabbia dei Sette, sette boss di fila con mutatori, sbloccata a partita finita

## 0.46.0 → 0.46.2 — 23 dicembre 2026

- `7a35e25` · 0.46.2 — Scheda da telefono ridotta a titolo, una riga e un pulsante
- `3c6bbed` · 0.46.1 — Pagina per telefono riscritta per chi gioca, senza gergo da sviluppatore
- `99d87e2` · 0.46.0 — Marcatore /build.txt per verificare il deploy della camera agganciata
- `4b2350f` · 0.46.0 — Camera agganciata dalla pausa e batteria del robot in percentuale che sale mentre si carica

## 0.45.0 — 23 dicembre 2026

- `1713f26` · 0.45.0 — Vitе a trascinamento, gatti fragili, colliders, robot invisibile in ricarica, nomi boss

## 0.44.0 — 22–23 dicembre 2026

- `c50b0f1` · 0.44.0 — La riga dei comandi in basso parla del pad in modalità app
- `983bf4b` · 0.44.0 — Modalità app (?app=1) con pad touch, file completi
- `edf6935` · 0.44.0 — Modalità app (?app=1) con pad touch per l'APK Android

## 0.43.0 — 22 dicembre 2026

- `dea5b92` · 0.43.0 — Test dei colpi per personaggio, README e versione 0.43.0

## 0.42.0 — 22 dicembre 2026

- `b00e566` · 0.42.0 — Fette solo punteggio, colpo a distanza per ogni personaggio con munizioni (0.43.0, sorgenti)
- `fb60317` · 0.42.0 — Boss: test su peso del colpo e mobilità, README e versione 0.42.0

## 0.41.0 → 0.41.1 — 22 dicembre 2026

- `5f45d70` · 0.41.1 — Boss: attacchi da due punti e boss che non sta fermo (0.42.0, sorgenti)
- `c9914d6` · 0.41.1 — Test del kit del deserto, README e versione
- `c6028d8` · 0.41.0 — Banco western per la zona del deserto e ride.base collegato
- `992d4d1` · 0.41.0 — Test della velocita della musica, README e versione

## 0.40.0 → 0.40.1 — 22 dicembre 2026

- `eaacc6a` · 0.40.1 — L'amplificatore acceso porta la musica del livello a 1,5x
- `25d5650` · 0.40.1 — README, versione e test dei due titoli
- `f157483` · 0.40.0 — Titoli di Natale corretti (Una poltrona per due pennuti, Il fantasma del Natale glassato)
- `0b8f2b7` · 0.40.0 — Test della serie di fette, README e versione

## 0.39.0 → 0.39.1 — 22 dicembre 2026

- `e1ea7f3` · 0.39.1 — Contatore graffiti delle fette di fila (streak che si azzera) su HUD laterale
- `aa68a8c` · 0.39.1 — Test del checkpoint sull'ultimo tratto, README e versione 0.39.1
- `33dc841` · 0.39.0 — Il checkpoint delle mappe-arena passa sull'ultimo tratto prima della piazza
- `71a8985` · 0.39.0 — Test, README e versione 0.39.0 per la memoria morbida della zona 0

## 0.38.0 — 22 dicembre 2026

- `dd7dec4` · 0.38.0 — Zona 0: il sogno diventa memoria morbida, senza il velo piatto che rendeva la lezione opaca
- `2c53808` · 0.38.0 — Test, README e versione 0.38.0 per le forme delle mappe-arena

## 0.37.0 — 22 dicembre 2026

- `2157a50` · 0.37.0 — Le mappe dei boss hanno otto strutture diverse assegnate per zona e tappa
- `1d0bf67` · 0.37.0 — Test e documentazione degli attacchi dei boss, versione 0.37.0

## 0.36.0 — 22 dicembre 2026

- `a756de4` · 0.36.0 — Boss: attacchi per tipo, manganello alle guardie, radici al barbalbero, proiettili e pericoli
- `96beeb6` · 0.36.0 — Test e documentazione del sogno memoria d infanzia, versione 0.36.0

## 0.35.0 — 22 dicembre 2026

- `b301f99` · 0.35.0 — Zona 0: il sogno diventa memoria d infanzia, via onda dei vertici e pulviscolo
- `152943d` · 0.35.0 — Test della home e del palco, comandi fuori dal menu, README e versione 0.35.0

## 0.34.0 → 0.34.1 — 22 dicembre 2026

- `118e168` · 0.34.1 — Home a due porte, hub alla PSX e palco con shader e scena 3D
- `f336cfb` · 0.34.1 — Versione, descrizione e test dei cuori pieni a ogni tappa
- `a2e6260` · 0.34.0 — Ogni tappa riparte con i cuori pieni della specie, sette per Grisbino
- `8121559` · 0.34.0 — La scheda da telefono diventa un manifesto, non un manuale

## 0.33.0 → 0.33.1 — 22 dicembre 2026

- `0d43d86` · 0.33.1 — Una barra della salute intera vale un cuore anche per i compagni CPU
- `1990faf` · 0.33.0 — Specie in avatar, player e alleati, test e versione

## 0.32.0 — 22 dicembre 2026

- `0c4b98f` · 0.32.0 — Stile della carica robot e documentazione delle specie
- `0936d07` · 0.32.0 — Specie con vite diverse e carica del robot (gioco e HUD)
- `81f5685` · 0.32.0 — Stick destro come il mouse: look libero persistente, risposta progressiva e stessa sensibilita

## 0.31.0 — 22 dicembre 2026

- `541b9fd` · 0.31.0 — README e test aggiornati a vite e barra della salute
- `90bcda0` · 0.31.0 — Caduta che costa una vita, cura che ricarica solo la barra, HUD con cuori e barra separati
- `f589810` · 0.31.0 — Vite e barra della salute separate: i cuori sono le vite, la barra e la salute della vita in corso

## 0.30.0 → 0.30.1 — 22 dicembre 2026

- `01b5b9a` · 0.30.1 — Cartellini elastici, i nomi lunghi non vengono più tagliati sopra la testa
- `2a394df` · 0.30.0 — Test di features, input e pannelli allineati al sito senza pad touch
- `a4bdb59` · 0.30.0 — touchUi spento sul web, test aggiornati e nuovo test del blocco da telefono
- `78417d0` · 0.30.0 — Doorman per telefoni e tablet, pagina informativa al posto del gioco, menu senza comandi touch

## 0.29.0 → 0.29.1 — 22 dicembre 2026

- `9c37f8e` · 0.29.1 — Pausa sempre tastiera e controller, manuale riscritto sul blocco da telefono
- `1204d36` · 0.29.1 — Il sito spegne i comandi touch e manda i telefoni alla pagina informativa; via dal menu i riferimenti mobile
- `df1b9f7` · 0.29.1 — Nomi del cartello VS leggibili, con test sulle misure
- `e794340` · 0.29.0 — Collider dei prop, controlli di piazzamento, test e documentazione

## 0.28.0 → 0.28.1 — 22 dicembre 2026

- `4a77466` · 0.28.1 — Collider dei prop e piazzamento controllato (moduli)
- `15c6974` · 0.28.1 — README: il menu senza tagline
- `30b6144` · 0.28.1 — Via la tagline del menu e le sue regole CSS
- `758512f` · 0.28.0 — Il libro si reimpagina quando il font pixel è pronto
- `8f6c42a` · 0.28.0 — README: la sezione del libro, i nuovi moduli e la pagina delle introduzioni
- `13d3991` · 0.28.0 — Pulsante Il libro nel menu, frecce che sfogliano e stile del lettore
- `6662d3c` · 0.28.0 — Lettore del libro, sblocco per zona e indice dei capitoli

## 0.27.0 — 22 dicembre 2026

- `93fd1e4` · 0.27.0 — Il testo del libro nel gioco (146 capitoli, 5 epiloghi, 2 introduzioni)
- `f94a1ba` · 0.27.0 — Rimuove dnb-break.js, sostituito da boom-bap.js
- `3678546` · 0.27.0 — Batteria boom bap a 88 BPM nella home al posto del drum and bass

## 0.26.0 — 21–22 dicembre 2026

- `140b93e` · 0.26.0 — Cartellini a doppia risoluzione e nomi leggibili da lontano
- `a596de8` · 0.26.0 — Sette vite, tappe una alla volta, mappe in altezza, report del menu

## 0.25.0 — 21 dicembre 2026

- `cbd519d` · 0.25.0 — Squadre di zona, affinità fra amici e nemici, modalità a ondate

## 0.24.0 — 21 dicembre 2026

- `f83f563` · 0.24.0 — Zona 0: quattro sogni con shader, quattro stili, stivale sull ultima piattaforma e portale che non passa senza

## 0.23.0 — 21 dicembre 2026

- `e6df38d` · 0.23.0 — Rimuove il vecchio visore della scheda amico, sostituito da panel-viewer.js
- `4c97c42` · 0.23.0 — Cimeli: un modello 3D per ognuno dei sessanta, misura comune, scheda con visore

## 0.22.0 → 0.22.1 — 21 dicembre 2026

- `04af99c` · 0.22.1 — Fondale dei pannelli in Canvas 2D, modello della raccolta protetto
- `5695efe` · 0.22.0 — Fondale dei pannelli: niente click catturati dal canvas
- `5b544c7` · 0.22.0 — Sfondi animati nei pannelli (shader, CSS, scena viva)

## 0.21.0 — 21 dicembre 2026

- `6e58f81` · 0.21.0 — Pulizia: via il codice morto del vecchio skyline da cutscenes.js
- `cc65639` · 0.21.0 — Pixel art nei pannelli narrati al posto dello skyline

## 0.20.0 — 21 dicembre 2026

- `bcb51d1` · 0.20.0 — Regia unica dell'apertura, ripresa aerea e personaggi animati

## 0.19.0 → 0.19.1 — 21 dicembre 2026

- `47503fa` · 0.19.1 — Rullante della home rifatto: crack corto intonato al giro, niente nota fissa; sei voci per tamburo
- `19cf2b8` · 0.19.0 — Pulsante di avvio con nome accessibile già nell’HTML statico
- `73535f2` · 0.19.0 — Hero del menu con div, non header: il marchio resta nel testo estratto della pagina
- `aad52af` · 0.19.0 — Pulsante di avvio: numerazione tappa coerente con la mappa e test della geometria dell’emblema
- `c0fc28b` · 0.19.0 — Menu con marchio, tagline corta e pulsante di avvio che riprende la tappa

## 0.18.0 → 0.18.2 — 21 dicembre 2026

- `907759c` · 0.18.2 — ChatGippitì: modello da androide con visiera, getto di spinta e tre bip suoi
- `7904cbe` · 0.18.1 — Battute scritte per ogni tappa: 153 righe diverse e coerenti col livello
- `957b345` · 0.18.0 — README: rimuove una riga vuota in più introdotta dal caricamento
- `411144a` · 0.18.0 — Test di versus e crediti, versione 0.18.0 e README aggiornato

## 0.17.0 — 21 dicembre 2026

- `ae116aa` · 0.17.0 — Titoli di coda dopo il boss finale e introduzione animata stile versus
- `42985fa` · 0.17.0 — Pagina: la descrizione cita le quattro lezioni della zona 0
- `721d0d0` · 0.17.0 — Zona 0: quattro lezioni, uno stivale per livello, TURBO dal secondo, consegna di basso e fondina

## 0.16.0 — 21 dicembre 2026

- `b8f4b60` · 0.16.0 — Test e documentazione amici per zona

## 0.15.0 — 21 dicembre 2026

- `842b7b8` · 0.15.0 — Amici: persistenza per zona, ko in-game e codice amici solo in sessione
- `c35a2e9` · 0.15.0 — Game over: schermata GAME OVER! con Torna al menu quando Grisbino e tutti gli amici sono ko

## 0.14.0 — 21 dicembre 2026

- `38034f5` · 0.14.0 — Audio: kit di campioni per zona, uno per ambientazione

## 0.13.0 — 21 dicembre 2026

- `a9ac3f8` · 0.13.0 — Audio: un verso per specie e genere alla raccolta delle fette

## 0.12.0 — 21 dicembre 2026

- `3182e75` · 0.12.0 — Test e README del nuovo tema audio; versione 0.12.0

## 0.11.0 → 0.11.1 — 21 dicembre 2026

- `40dc6d2` · 0.11.1 — Audio: break dnb scritti a mano, tema della home a 32 battute con sezioni
- `2cef9e2` · 0.11.1 — README: regola dei prigionieri esclusi dalle riserve
- `c1a9760` · 0.11.1 — handleDeath: passa i nomi in gabbia a deathOutcome
- `35bd6bd` · 0.11.1 — Riserva avatar: escludi chi è in gabbia nella tappa corrente
- `c8960c6` · 0.11.0 — README a 30 amici e test aggiornati
- `ad70ac6` · 0.11.0 — Povia tra gli amici, con modello, arma e scheda; secondo amico in band-3

## 0.10.0 — 21 dicembre 2026

- `82f290a` · 0.10.0 — Correzione: Alexa è un arbusto di capperi, non un ruolo nella band
- `0be03d8` · 0.10.0 — Trappole per topi: scattano solo a terra, suono unico; test in volo
- `358c856` · 0.10.0 — Nebbia e luce dalle atmosfere di zona, README aggiornato
- `cd0e072` · 0.10.0 — Arene per i boss, lift verticali, trappole evitabili, atmosfere per zona

## 0.9.0 → 0.9.1 — 21 dicembre 2026

- `7df7f66` · 0.9.1 — Codici: nomi dalla saga legati agli effetti e nuovo comando bignamino che elenca tutto in console
- `8acc1bc` · 0.9.0 — Audio: il contesto si sblocca al primo gesto, la musica riparte se l autoplay era bloccato
- `4eaec51` · 0.9.0 — Audio: banco retro Tone.js con campioni procedurali, musica liquid DnB nella home e fallback WebAudio

## 0.8.0 — 21 dicembre 2026

- `10e4000` · 0.8.0 — Rimuove test-shuriken.mjs, sostituito da test-slices.mjs
- `92fbc88` · 0.8.0 — Rimuove ammo.js: le munizioni sono le fette raccolte, gestite da slices.js
- `29aeecc` · 0.8.0 — Fette raccolte come munizioni: un contatore solo, si lanciano le fette di pizza

## 0.7.0 → 0.7.1 — 21 dicembre 2026

- `8db7fbc` · 0.7.1 — Giorgio Lodigiani umano: capelli castani, barba e pancia, via il monocolo
- `730a89d` · 0.7.0 — Brisé gatto coi guanti: scheda, modello, arma e documenti allineati al capitolo LX

## 0.6.0 → 0.6.1 — 21 dicembre 2026

- `2e07351` · 0.6.1 — Luca archeologo per passione: battuta a tema e riga di lore
- `b4c4f99` · 0.6.0 — Raccolta amici: schede bloccate a ??? e modelli non liberati come sagoma nera

## 0.5.0 — 21 dicembre 2026

- `89e9f91` · 0.5.0 — Modelli degli amici: un modello distinto per ognuno dei 29, gatti solo Brisé e Paolone

## 0.4.0 — 21 dicembre 2026

- `5ad6e7e` · 0.4.0 — Joe papera: becco piatto da anatra e chullo peruviano con paraorecchie
- `4c28039` · 0.4.0 — Alex: biondo più contrastato, barba dorata distinta dalla pelle
- `d7e5532` · 0.4.0 — Test Alex portabile tra three vero e finto three
- `dd9e5a8` · 0.4.0 — Alex biondo col ciuffo, barba e occhiali; chitarra in un pezzo solo
- `8993fe3` · 0.4.0 — Console dei codici: comandi banali e trucchi strampalati, telecamera che segue la taglia

## 0.3.0 — 21 dicembre 2026

- `1013e4c` · 0.3.0 — Marie Antoine: nome doppio per intero e genere maschile coerente col libro
- `a5a45bf` · 0.3.0 — Aggiorna documentazione e test per Brisé
- `ac30613` · 0.3.0 — Sostituisce Majin Magi con Brisé, il gatto con gli stivali
- `7c8643e` · 0.3.0 — La raccolta disegna e ruota i modelli anche fuori dal play
- `a882493` · 0.3.0 — Niente doppioni in mano a chi ha già lo strumento
- `27922b6` · 0.3.0 — Libera geometria e materiali degli archi d’attacco
- `1e6c506` · 0.3.0 — Armi personali per gli amici giocabili

## 0.2.0 — 21 dicembre 2026

- `599c753` · 0.2.0 — Tetti, cartellini, cangianti e psichedelia; README aggiornato
- `ee9be39` · 0.2.0 — Cartellini e cangianti nel ciclo di gioco, overlay di fine livello trasparente

## 0.1.0 — 20–21 dicembre 2026

- `d77a557` · 0.1.0 — Tetti con gronda, cartellini, shader cangiante e psichedelia di fine livello
- `1c50171` · 0.1.0 — Cutscene, pannelli, ritorno di Grisbino e versione 3 del profilo
- `c2b1fe7` · 0.1.0 — Stili dei nuovi pannelli e README delle sei funzionalità
- `c8b1417` · 0.1.0 — Cutscene con stato dedicato, ritorno di Grisbino, pannelli raccolta e salvataggi
- `77081f7` · 0.1.0 — Cimeli nelle mappe e nuove viste nel menu (HTML, livelli, entità)
- `e49ad8e` · 0.1.0 — Raccolta amici, collezionabili, cutscene e salvataggi .grisb (dati)
- `33736aa` · 0.1.0 — Match the portrait palette to the menu illustration
- `ba88f91` · 0.1.0 — Redraw the portrait with a bass and a slice of sbvrropizza
- `e21f2e7` · 0.1.0 — Embed the full portrait SVG payload
- `d46ef88` · 0.1.0 — Add a transparent Grisbino portrait asset
- `2cbf6c7` · 0.1.0 — Grant powerup charges only on minigame victory
- `4b621ce` · 0.1.0 — Add timed powerups unlocked by minigame wins
- `41595dd` · 0.1.0 — Limit slice throwing to one every 0.45 seconds
- `7b6e901` · 0.1.0 — Add pizza-slice shurikens with slice ammo
- `5102d2b` · 0.1.0 — Let a freed friend take over when Grisbino runs out of hearts
- `8733165` · 0.1.0 — Align map copy with clarified rules
- `7865238` · 0.1.0 — Clarify zone rules and rename duplicate heist level
- `7f5e7bb` · 0.1.0 — Keep zone rule visible during play
- `2c14b9c` · 0.1.0 — Add rear damage to the retro fart
- `1ee5fbd` · 0.1.0 — Add a punchier retro fart sound
- `0b453e9` · 0.1.0 — Align all level titles with playable content
- `05b882d` · 0.1.0 — Rename Lodigiani level and simplify guard name
- `d18bdca` · 0.1.0 — Add iconic responsive game HUD
- `a773e3c` · 0.1.0 — Fix friend orientation and yellow bonus portals
- `973483a` · 0.1.0 — Add stable 360 mouse camera on PC
- `a594f25` · 0.1.0 — Add GitHub project link to menu
- `f3dc4f0` · 0.1.0 — Add camera-relative damage indicator
- `5d0f986` · 0.1.0 — Update README.md
- `d3b82e0` · 0.1.0 — Update README.md
- `5b5cef2` · 0.1.0 — Update README.md
- `2490559` · 0.1.0 — Add pastel menu artwork
- `07f4b47` · 0.1.0 — Add illustrated global and zone maps
- `ae93959` · 0.1.0 — Add Grisbino glider, white belly and TURBO fart
- `c78c493` · 0.1.0 — Fix retro tests for real Three.js
- `ec5f673` · 0.1.0 — Add PSX rendering and SNES interface style
- `5719315` · 0.1.0 — Fix desktop overlay scrolling and update Sbvr naming
- `7e190a1` · 0.1.0 — Add dedicated mobile action buttons
- `26ad0cc` · 0.1.0 — Fix mobile joystick minigame input and tests
- `7a102f8` · 0.1.0 — Add mobile analog joystick and fix top controls placement
- `eed24af` · 0.1.0 — Add mobile analog joystick and fix top controls placement
- `7e3cb96` · 0.1.0 — Add mobile analog joystick and fix top controls placement
- `6750809` · 0.1.0 — Fix camera alignment during all player movement (#6)
- `b6f6144` · 0.1.0 — Fix player spawn orientation to follow path
- `26dc8ea` · 0.1.0 — Fix screen-relative movement directions
- `2376979` · 0.1.0 — Fix player movement and character lore models
- `6a865f0` · 0.1.0 — Aggiunge i link a Page e APK nel README
- `fc77537` · 0.1.0 — Aggiunge la mappa delle regioni e delle progressioni
- `d470b10` · 0.1.0 — Aggiunge camera terza persona, tablet e controller
- `d686135` · 0.1.0 — Corregge il tema Android e la diagnostica Gradle
- `934ab53` · 0.1.0 — Espone gli errori Gradle nella build APK
- `1cc6541` · 0.1.0 — Aggiunge controlli Game Boy, ottimizzazioni Safari e wrapper Android
- `adda319` · 0.1.0 — Completa livelli, minigiochi e revisione mobile
- `e8db41b` · 0.1.0 — Titolo retro
- `b5bd574` · 0.1.0 — README: nota sul tono
- `a2f51df` · 0.1.0 — Primo commit: Grisbino 3D

