# T-BOY's GRISBINO - ADVENTURES IN FURRYLAND

![Rappresentazione grafica stile gioco retro di sta boiata di storia](https://raw.githubusercontent.com/toctocduck/grisbino-3d/249055901f4318a3cadff836ef8014c3bbac1392/src/assets/grisbino-sfondo-menu.svg)

Platformer 3D in **three.js**, ambientato nel mondo del *Ciclo di Grisbino* (Petites Maisons Books).
Guida Grisbino in 50 livelli nuovi, dopo le quattro lezioni della zona 0. Libera gli amici e apri il portale. Altri 5 livelli sono nell’Archivio.

Personaggi e situazioni vengono dal [libro](https://cagibi.petitesmaisons.it/cdg/). Livelli, mosse, minigiochi e musica sono originali. Modelli ed effetti sono generati dal codice; il font Silkscreen viene caricato da Google Fonts.

> Progettino personale, molto ludico e per nulla serio: nasce per divertimento tra amici, senza alcuna pretesa.

## Stile PSX e SNES

Il 3D usa uno stile PSX: render target interno con lato corto massimo 272 pixel e lato lungo massimo 544, upscaling Nearest, vertex snapping, 32 livelli di colore per canale con dithering 2×2, materiali Lambert flat-shaded e geometrie a bassa complessità. Antialias e ombre real-time sono disattivati; fog e cielo a 16 bande limitano la profondità visibile. Non è applicata affine texture mapping perché i modelli procedurali non usano texture. La griglia interna è passata da 240×480 a 272×544 perché a 240 i quadretti erano così grossi che i nomi sopra la testa diventavano macchie nere: un tredici per cento in più di pixel basta a leggere i cartellini senza perdere lo scalino PSX. I valori stanno in `RETRO_SHORT_SIDE` e `RETRO_LONG_SIDE` in `src/retro.js`, e `test-retro.mjs` li controlla.

L'interfaccia usa Silkscreen, finestre squadrate, bordi duri e ombre pixel in stile SNES. I minigiochi mantengono coordinate logiche 640×360 ma vengono rasterizzati su canvas 320×180 e ingranditi senza interpolazione. Gli shader e il layout sono coperti da test Node con renderer mock; serve ancora una verifica visiva su GPU, browser e dispositivi reali.

I modelli degli amici mantengono il gruppo principale in verticale. Becchi, occhiali, ruote e flauto vengono ruotati come singoli dettagli, senza inclinare tutto il personaggio; i test verificano tutti i nomi usati nei livelli.

## Home a due porte

Il sito apre su `#home`, due sezioni verticali larghe metà schermo. A sinistra «Il gioco», a destra «Il tomo». Ogni sezione è un solo pulsante (`#door-game`, `#door-tome`) che contiene kicker, titolo e una riga di spiegazione, quindi il titolo grande è l'area cliccabile e non un'etichetta accanto a un pulsante. Il titolo usa `clamp(32px, 9.2vmin, 132px)`: la misura è proporzionata all'altezza della finestra, non alla larghezza, quindi su un portatile resta dentro la colonna invece di sbordare. Sotto i 900 pixel le due porte si impilano e il titolo passa a `clamp(34px, 11.4vmin, 84px)`.

La porta del gioco non ha un'immagine propria: dietro ha il palco vero (vedi la sezione dopo), ritagliato sulla metà sinistra da `body[data-screen="home"] #stage { right: 50% }`. La porta del tomo ha l'illustrazione del progetto, che scorre lenta: `tome-drift` sposta l'immagine di 2,6 per cento a destra e di 1,4 in alto in 52 secondi, in `alternate`, così il movimento va e torna e non c'è nessuna cucitura da nascondere. Con `prefers-reduced-motion` l'animazione si spegne e resta un fermo immagine. Sopra l'immagine c'è un velo scuro che si alleggerisce al passaggio del mouse, per tenere il testo leggibile senza spegnere il disegno.

Le due schermate condividono lo stato `menu` di `g.state`: `showHome()` e `toMenu()` in `src/main.js` chiudono gli stessi pannelli e cambiano solo l'overlay acceso e `ui.screen`, che finisce su `body[data-screen]` e serve al CSS. Non esiste una seconda macchina a stati.

## Icona dell'audio nelle schermate ferme

La musica del menu suona anche quando si legge o si sceglie una tappa, e si spegne da un pulsante con la cassa e le onde in tre punti: la barra in alto a destra della home, dove sta accanto al player della musica, la testata dell'hub accanto a `Home`, e la testata del tomo fra il collegamento alle introduzioni e `Chiudi`. Tutti e tre portano `data-audio-toggle` e si comportano allo stesso modo, compreso il tomo, dove il pulsante resta fermo mentre si sfogliano le pagine. Il tasto `M` fa la stessa cosa da tastiera.

Il disegno non è nell'HTML: `ui.mountAudioToggles()` crea l'SVG una volta per pulsante al primo avvio, con la cassa, le due onde e la croce già dentro, e non lo ricostruisce più. Lo stato non vive nel pulsante: `ui.setAudioMuted(muted)` legge `audio.muted` e lo riflette su tutti insieme (home, hub, tomo e pannello OST), con la classe `is-muted` per il disegno, `aria-pressed` e un'etichetta che dice cosa succede premendo («Audio attivo, premi per spegnere»). Il clic chiama `ui.onAudio`, che in `main.js` è la stessa `toggleMute()` del tasto `M`: tastiera, pulsanti e pad touch (`SELECT`, che manda `KeyM`) non possono divergere, perché la verità è una sola. `test-audio-toggle.mjs` monta i pulsanti su un DOM finto, controlla il disegno, il clic, le due etichette, l'ordine nell'HTML e le regole CSS.

Nel CSS le onde e la croce ci sono sempre e si spengono a vicenda: `.audio-toggle:not(.is-muted) .audio-slash` nasconde la croce quand'è acceso, `.audio-toggle.is-muted .audio-wave` nasconde le onde quand'è spento. Spento il fondo diventa scuro, così lo stato si legge anche da lontano. Il pulsante è 44 pixel per lato, con `focus-visible` per la tastiera; sul telefono sparisce da home e hub, che lì non esistono, e resta nel tomo e nel pannello OST, dove è l'unico modo di zittire una traccia senza chiudere il pannello.

Non c'è un pulsante fisso sopra al gioco: in partita e in pausa il telecomando è la tastiera, e un riquadro cliccabile sopra il canvas toglierebbe il puntatore dal gioco. Limite noto: la scelta non viene scritta da nessuna parte, quindi ricaricando la pagina l'audio torna acceso.

## Player della home

La home ha un player compatto nella barra in alto, accanto all'icona dell'audio: play e stop sullo stesso pulsante, avanti, una barra che si clicca e si trascina, i due orologi e, sotto, il titolo che scorre. Suona le due tracce del menu, il tema e il suo remix, non l'intero catalogo: la coda è la stessa del pannello OST, ma con due sole tracce e il giro sempre acceso, perché il tema della home non ha una fine. Il modulo è `src/home-player.js`: `createHomePlayer` costruisce un `createOstPlayer` con `MENU_TRACKS` (le due righe del gruppo «Home e menu», esportate da `src/ost.js`) e `HOME_PLAYER_MODE = 'single'`. Il resto è la macchina dell'OST, tempo compreso, quindi non esistono due code che possono divergere: `toggle()` ferma se suona e altrimenti fa partire la traccia corrente, senza il terzo stato «in pausa»; `next()` gira fra le due in tondo, e da fermo fa partire la prima invece della seconda.

`homePlayerView()` prepara quello che la UI deve disegnare: titolo, nome della traccia dopo (per l'etichetta «Traccia successiva: …»), rapporto, i due orologi in mm:ss e la durata di un giro di scorrimento. Quella durata non sta nel CSS: `homeMarqueeSeconds(text)` la ricava dalla lunghezza del titolo fra sei e ventidue secondi, perché «Tema della home» e «Tema della home · remix drum and bass» non possono scorrere alla stessa velocità, e `ui.setHomePlayer` la scrive come `--home-marquee`, solo quando cambia.

Il titolo sta in due copie identiche dentro `#home-title-marquee`, che scorre con `@keyframes home-player-scroll` da 0 a -50%: a metà del nastro la seconda copia è esattamente dove era la prima, quindi il giro non ha cucitura. La copia di servizio è `aria-hidden`. Con `prefers-reduced-motion` l'animazione si spegne, la seconda copia sparisce e il titolo resta fermo: chi chiede meno movimento non deve inseguire un testo che gli sfila sotto.

La barra usa la stessa `ui.mountSeekBar(id, key, handler)` dell'OST: clic, trascinamento e cattura del puntatore danno un rapporto 0..1 (`ostSeekRatio`), le frecce spostano di cinque punti, Home ed End vanno agli estremi, e il rapporto diventa secondi dentro `createOstPlayer.seekRatio`, che chiama `audioBridge.seekMusic` e sposta il trasporto di Tone senza ricostruire il banco. Da ferma dichiara `aria-disabled` e ignora i clic, perché non c'è niente da spostare. Il montaggio è una volta sola, con il segno in `dataset`: i nodi della home si accendono e si spengono, gli ascoltatori restano uno per comando.

Chi decide cosa suona è `main.js`: `playMenuTrack(track)` scrive la richiesta nel bridge (`menuMusic` o `menuRemix`) e non carica Tone, che arriva dal clic, cioè da un gesto utente. Il remix ha il suo interruttore (`wantRemix` in `audio-bridge.js`): senza, una richiesta arrivata mentre il motore si caricava andava persa e la barra diceva «suona» mentre non suonava niente. Il cursore avanza solo quando `audioBridge.isPlayingMusic()` è vero: prima del primo gesto il contesto è sospeso e una barra che corre da sola è una bugia che si vede. `clearScreens()` ferma il player quando si esce dalla home, e il pannello OST lo ferma prima di prendere il comando: due trasporti convinti di suonare sono uno di troppo. Sul telefono la barra non c'è, perché la home non c'è.

`test-home-player.mjs` prova la coda e i comandi sul modulo, il montaggio su un DOM finto (un clic per volta, anche dopo un secondo montaggio), la barra che sposta e le frecce, il titolo che scorre più lento quando è lungo, la veste della home nell'HTML e le regole CSS.

## Palco dei menu: shader e scena 3D

`src/menu-stage.js` gestisce il fondo delle schermate ferme, e lo fa in due modi veri, non due sfumature dello stesso disegno.

- `scene`: un livello generato da `World` come in partita, con le sue luci e la sua nebbia, guardato da una camera che gira piano. `buildDiorama()` costruisce la scena, `orbitPose()` la porta attorno all'origine con raggio `0,62 × ampiezza` e un respiro in altezza, `spreadOf()` misura l'ampiezza sul percorso del mondo. Sono le stesse isole che si giocano dieci secondi dopo.
- `shader`: un quad a schermo intero con un frammento GLSL che disegna cielo a dodici bande, due creste, dither ordinato sui bordi, stelle, scanline una riga su due e vignettatura. La coordinata è arrotondata alla griglia 320×180 prima di scegliere il colore, quindi la pixel art nasce dal calcolo e non da un'immagine rimpicciolita.

| Pannello | Modo | Cosa si vede |
| --- | --- | --- |
| home, hub | scene | `carpaneto-1`, la zona Gossolombolo |
| codex | shader | palette seme 11, cielo del borgo |
| collection | scene | `silicio-1` |
| saves | shader | palette seme 23, tramonto |
| waves | scene | le quattro stanze dell'arena (`WAVE_LEVEL`) |
| commands | shader | palette seme 37, notte verde |
| tome | none | resta l'illustrazione |

Il piano sta in `STAGE_PLAN` e i test verificano che due pannelli di fila non abbiano mai lo stesso modo. La scelta del modo arriva al CSS da un solo posto: il loop di `main.js` chiede `stagePanelFor(g.state)` e scrive `body[data-stage]` con il modo restituito da `MenuStage`, oppure `none` se WebGL non c'è. Due tele da 320×180 stanno in `#stage`, una per motore, e il CSS ne accende una sola: `body[data-stage="scene"] #stage-3d`, `body[data-stage="shader"] #stage-shader`. Entrambe sono `image-rendering: pixelated` e `object-fit: cover`. Quando il palco è acceso il fondale Canvas 2D di `src/backdrop.js` sta zitto, perché due fondi sullo stesso pannello sono solo rumore.

Il costo è dichiarato: sul desktop possono esistere fino a quattro contesti WebGL (gioco, palco shader, palco 3D, visore delle schede). Se un contesto manca o un programma non compila, `MenuStage` non solleva: `ok` resta falso, `error` dice perché e ogni pannello torna al suo fondo CSS. Nessuno shader e nessun diorama di questo turno è stato visto renderizzare: qui non c'è browser né GPU, quindi la verifica è strutturale (piano, camera, costruzione della scena, aggancio al CSS) e la resa va guardata a schermo.

## Hub alla PSX e comandi in finestra

Il menu del gioco (`#menu`) è un elenco verticale alla Spyro o Crash: intestazione con emblema, kicker, titolo e un pulsante «Home» a destra, poi due colonne. A sinistra `.hub-nav` con il pulsante principale e otto voci (raccolta amici, collezionabili, salvataggi, ondate, corsa del giorno, comandi, libro, OST), a destra il riquadro `#cards` con la mappa e i link al progetto. Le voci sono a 18 pixel in maiuscolo, con rientro al passaggio del mouse; la mappa è quella con le sue regioni e sotto-mappe.

La parte dettagliata dei comandi sta in `#commands`, una finestra a comparsa con `.commands-scroll` che scorre (tetto a `min(62vh, 620px)`). Il contenuto lo scrive `ui.renderCommands()` leggendo `src/commands.js`, la stessa sorgente del riepilogo della pausa: `_fillCommands()` serve entrambi, quindi menu e pausa non possono divergere. `#commands` è un pannello come gli altri: si apre dal menu, si chiude con Esc o con il pulsante e sullo sfondo ha lo shader del palco.

## Illustrazione del tomo

La pagina del libro, che ora si apre dalla porta «Il tomo» della home, usa `src/assets/grisbino-sfondo-menu.svg`, che incorpora la JPEG originale generata per il progetto. L'illustrazione ha un aspetto da gouache e matita colorata, colori pastello e nessun testo o logo; non è pixel art e non riproduce personaggi o copertine di terze parti. Lo stile sta su `#library.overlay`: l'immagine copre lo schermo, il pannello resta di carta traslucida per leggibilità. Pausa, minigiochi e scena 3D conservano i loro sfondi precedenti. Il tomo è la pagina di prima con il libro a due facciate, l'indice dei capitoli e il link alle due introduzioni; chi arriva dalla home ci torna chiudendo il pannello, perché `openPanel('library', 'home')` ricorda da dove è partito.

## Musica della home

La home suona un tema in boom bap lento a 88 BPM, il tipo di hip hop astratto e polveroso dei primi Boards of Canada: cassa rada, rullante sul due e sul quattro, hi-hat swingati, fantasmi in levare, nessun fill virtuosistico. Accordi e motivo coprono trentadue battute, circa 87 secondi, quindi il menu non sente due volte di fila la stessa misura. Lo stesso giro ha anche un remix drum and bass a 174 BPM, stesso motivo su un altro passo: sta nell'OST, non sostituisce il tema. Il dettaglio tecnico sta nella sezione Audio.

## OST

L'ultima voce della colonna delle sezioni dell'hub è «OST»: un pannello con le tracce musicali del gioco, zona per zona, ognuna con il suo nome, che si ascoltano una per volta. Dentro ci sono settantanove righe in quindici gruppi: il tema della home e il suo remix drum and bass, i brani trascritti (le cinque variazioni di «Jingle Balls», poi «Grisbino's Theme/Olson», «Grisbino's Theme» e «Marie Antoine's Theme»), le cinque riletture del tema del mago (reggaeton, power metal, tech trance, drum and bass, chiptune) e poi tutte le cinquantanove tappe, dalla zona 0 alle dieci zone fino alle cinque tappe legacy, più cinque righe che non sono tappe: le griglie della zona 7 che suonavano prima del jazz noir, ritirate e messe nel gruppo legacy con il loro passo di allora. Fra le righe delle tappe, tre non dicono una griglia ma il loro brano: «Rosso Marte», cioè il tema di Grisbino in thrash metal, «La gara di bob», che chiude la campagna con lo stesso tema in versione epica da battaglia, e «Notturno per un gattone scomparso», il jazz noir che suona in tutte e cinque le tappe delle indagini. Ogni riga dice quello che suona lì: per una tappa con brano scritto scrive il titolo del brano e le sue misure, mai la sigla del file (quella resta un dato per la ricerca), per una tappa procedurale scrive la griglia, la tonica in italiano con l'ottava (SOL3, LA#2), il BPM e il kit della zona.

Ogni riga porta il titolo vero del brano, non la sigla del file: «Jingle Balls» è il brano di apertura, «Grisbino's Theme/Olson» e «Grisbino's Theme» sono le due versioni del tema di Grisbino per la zona 1, «Marie Antoine's Theme» è il tema del mago. Le sigle `gto`, `gt` e `ma` restano il nome del file MIDI da cui il gioco legge le note, quindi la ricerca per sigla funziona ancora: `ostTrackByName()` prova prima il titolo esatto, poi la sigla esatta e solo dopo le somiglianze, così `gt` non finisce dentro `gto`. I quattro titoli stanno in `src/track-names.js`, un modulo di tre costanti che leggono sia il catalogo sia i titoli di coda: due elenchi separati prima o poi divergono, e `test-credits.mjs` confronta le due liste invece di fidarsi della memoria.

Il catalogo non è un elenco scritto a mano: `src/ost.js` lo ricava da `LEVELS`, da `LEVEL_BLOCKS` e dalle costanti dei brani, quindi una tappa aggiunta domani compare da sola e una riga non può dire una cosa diversa da quella che il livello dichiara. `test-ost.mjs` confronta ogni riga con il suo livello, controlla che le cinquantanove tappe ci siano una volta sola, che i kit esistano davvero e che i tre brani portino battute, BPM e durata veri.

Le tracce non sono file: si suonano con gli stessi motori del gioco. Il tema della home passa da `audioBridge.menuMusic(true)` e il suo remix da `audioBridge.menuRemix(true)`, i brani trascritti da `audioBridge.playChartLevel()` con il loro kit e i loro timbri, le griglie da `audioBridge.playPatternLevel()`. Se il banco retro non è caricato il pannello lo scrive sotto il pulsante invece di far credere che la traccia sia rotta: senza Tone.js non parte niente, e il gioco continua con la musica di riserva.

I comandi sotto l'elenco sono un trasporto a simboli: indietro, play e pausa sullo stesso pulsante, stop e avanti, tutti in `.ost-transport` con `aria-label` e `title` in italiano. Il play mostra il triangolo quando è fermo e due barre quando suona: le due icone stanno nello stesso pulsante e il CSS spegne quella che non serve in base a `data-state`, quindi cambiare stato non ricostruisce niente. Sotto stanno la barra `#ost-progress` (`role="progressbar"`, `aria-valuenow` in percentuale), i due tempi ai lati (`#ost-time` e `#ost-total`, in `m:ss`) e in mezzo il giro in corso: «Ripetizione 1 di 2», «Giro 7, senza fine» in loop singolo, «In pausa», «Fermo».

Sotto la barra ci sono i cinque modi di ripetizione, un gruppo di pulsanti con `aria-pressed` dove ne resta premuto uno solo. La regola è la stessa per tutti tranne uno: una traccia suona un giro solo e non sfuma, e il loop senza fine esiste solo in «Loop singolo», che è l'unico caso in cui il giro non finisce mai. «Una volta» si ferma a fine giro, «In sequenza» passa alla traccia dopo e si ferma in fondo alla lista, «Loop sequenza» in fondo riparte dalla prima, «Shuffle» salta a una traccia a caso diversa dalla corrente. Il passaggio è a taglio netto: la traccia dopo parte dal suo primo battito, senza dissolvenza in uscita né attesa, perché una coda sfumata su un brano che finisce con la sua coda significa sentire due finali. Avanti e indietro sono comandi manuali: usano l'ordine della lista con il giro completo, e in shuffle tirano a caso. La logica sta in `src/ost-player.js` (`createOstPlayer`, `ostNextIndex`, `ostPrevIndex`, `ostClock`), fuori dalla UI e fuori dal motore audio: il tempo glielo porta il loop del gioco con `tick(dt)` solo mentre il pannello è aperto, quindi non c'è nessun timer da spegnere alla chiusura. La barra dell'avanzamento è anche il cursore: un clic o un trascinamento danno un rapporto 0..1 (`ostSeekRatio`, in `ost-player.js`, che regge anche la barra che comincia a metà schermo e non divide per zero), le frecce spostano di cinque punti, Home ed End vanno agli estremi, e il cursore tondo si trascina anche sul telefono perché la barra ha `touch-action: none`. Il rapporto arriva a `ostPlayer.seekRatio`, che lo converte in secondi e lo tiene: è il player a mandare il secondo al motore con `audioBridge.seekMusic`, e il motore a spostare il trasporto di Tone (`transport.seconds`) senza ricostruire il banco. A durata piena il salto si ferma cinque centesimi prima della fine, perché a fine giro il loop ripartirebbe da zero e chi trascina fino in fondo si vedrebbe il cursore tornare indietro. Da fermo la barra dichiara `aria-disabled` e ignora i clic: non c'è traccia da spostare. Il master del banco retro non viene più toccato dal player: `fadeOut` e `fadeBack` esistevano solo per la dissolvenza e sono stati tolti, insieme a `rampVolume` del motore; la pausa usa `Transport.pause` e `Transport.start` di Tone.js. La barra conta i giri del player e non legge il trasporto di Tone: se il motore arrotonda una durata, il tempo mostrato resta quello dichiarato dal catalogo, e dopo un salto mostra il secondo chiesto al player, non quello che il trasporto ha davvero: il motore parte con un decimo di ritardo, quindi i due orologi possono stare sotto il decimo di secondo di distanza. Quella durata è la condizione perché la coda cammini: per un brano scritto arriva dalle sue misure, per la home dalle trentadue battute, per una griglia procedurale da `patternPassSeconds(bpm)` in `audio-arranger.js`, cioè otto battute da sedici passi a sedici a 32 battiti. Prima le quarantasette griglie non la dichiaravano, e il player, che senza durata non consuma tempo, restava fermo sulla stessa traccia mentre l'audio continuava a girare: «In sequenza» ripeteva il giro e poi non andava da nessuna parte. Ora ogni riga del catalogo porta `seconds`, il test lo pretende, e se una traccia arrivasse comunque senza durata il player usa un ripiego di 40 secondi invece di bloccarsi, perché una traccia tagliata è meglio di una coda morta.

Il pannello è lo stesso anche da telefono: `src/mobile.js` chiama `ui.openOst()` con gli stessi gestori e lo stesso `createOstPlayer`, cambia solo chi porta il tempo. Nel gioco lo porta il loop principale, che sul telefono non esiste: lì un `requestAnimationFrame` si accende all'apertura del pannello e si spegne alla chiusura, quindi la barra avanza anche senza una partita in corso.

Il tema del mago ha cinque riletture in un gruppo suo, «Remix del tema del mago»: reggaeton, power metal, tech trance, drum and bass e chiptune. Non sono brani nuovi e non sono file: `src/ma-remixes.js` legge le note di «Marie Antoine's Theme» una volta e le porta su una griglia di battiti invece che di secondi (ventisei battute da otto, 208 battiti in tutto). La lettura non è un riassunto del brano: `maBars()` tiene la fondamentale e il sub scritti, gli accordi delle due tastiere, le note dell'acuto e, per intero, il riff della chitarra baritona, cioè la linea che si sente nell'intro del brano normale. Il riff non si riduce alla tonica: buttarlo via è quello che trasforma un remix in un giro di accordi rallentato, quindi ogni battuta conserva le sue altezze e i suoi tempi, e `castRiff(riff, onsets)` stende quelle altezze sulla griglia ritmica del genere, senza aggiungere o togliere note.
Il basso è due voci e non una. Il sub resta quello scritto (28-36, la nota vera del brano) e la voce che si sente sulle casse piccole è il riff alzato con lo stesso `liftToAudible` che raddoppia il brano in partita: 48-66, la zona della chitarra baritona, non dell'acuto. L'acuto resta il suo, 65-79, e nei generi dove serve viene spostato di un'ottava sotto invece che raddoppiato all'acuto: il raddoppio acuto sulla melodia è quello che fa l'effetto karaoke. La durata è una conseguenza dei battiti e non una scelta: 130 secondi il reggaeton, 94,5 il power metal, 90,4 il tech trance, 71,7 il drum and bass, 82,1 il chiptune, a 96, 132, 138, 174 e 152 BPM.

Quello che cambia davvero fra i cinque è la griglia ritmica, non il tempo. Il reggaeton suona il dembow tre-tre-due: cassa sul primo e sul terzo battito, rim su 3, 6, 11 e 14 dentro la battuta da otto sedicesimi, quindi il passo che si riconosce alla prima battuta; il riff baritono va in note corte su quattro appoggi (0, 1,5, 2,75 e 3,5 per metà battuta) e le tastiere fanno skank in levare. Il power metal è un gallop, non una corsa: la chitarra stoppata suona ottavo più due sedicesimi su ogni movimento, la doppia cassa segue in ottavi e raddoppia solo sui tempi pari, il rullante sta sul due e sul quattro e il ride tiene gli ottavi; le campane lunghe arrivano solo nel break, dove non c'è altro, e la melodia sta un'ottava sotto la scrittura, come una linea di chitarra e non come una voce. A 132 BPM il gallop fa tre note per movimento, cioè sei o sette al secondo: la versione precedente ne faceva dieci, in sedicesimi continui a 150, ed è per questo che sembrava correre invece di camminare. Il tech trance è costruito intorno al 303: il basso corre in sedicesimi (trentadue note per battuta da otto battiti) e il tre contro quattro sta negli accenti, uno ogni tre sedicesimi, quindi il basso non ricade mai due volte sullo stesso punto della cassa. Il filtro è a risonanza alta (Q 13), l'ottava sale nel ritornello, la cassa batte su ogni quarto e la melodia va a gate di sedicesimi. Prima il giro era di tre note per battuta, cioè più lento degli ottavi: fermo, non acido. Il drum and bass prende cassa e rullante dai groove già scritti in `src/dnb.js` e ci mette sopra il tappeto di charleston in sedicesimi, che i groove da soli non hanno: senza quel tappeto il two step non gira, zoppica. Il sub sta sulle teste e su 2, il riff fa il galoppo in sette appoggi (0, 0,75, 1,5, 2, 2,5, 3,25 e 3,75), così anche il battito che la cassa lascia vuoto ha il suo colpo. Il chiptune torna alle onde quadre, al riff di sedicesimi, all'arpeggio di accordi e alla melodia raddoppiata un'ottava sopra.
Due voci di basso non bastano se il motore ha una sola forma d'onda: `src/audio-kits.js` guadagna sei banchi nuovi per i brani fuori zona, `reggaeton`, `metal`, `acido`, `passi`, `thrash` e `battaglia` (il chiptune usa il `digitale` che c'era già), ognuno con parametri suoi per cassa, rullante, hat, pad, basso e melodia. Il banco dichiara ora anche un `top`, la seconda voce del basso, con onda, taglio, coda, risonanza, inviluppo e drive. `src/audio-engine.js` aggiunge un `Tone.Distortion` sul bus del basso e uno sulla melodia, con wet a zero come valore di serie, quindi i brani che c'erano non cambiano: quando il timbro chiede drive, il segnale passa da lì. La batteria pesca solo dai tamburi del banco (otto pezzi, `DRUM_NOTES`) e i timbri passano a `playChartLevel` come per il brano di apertura, quindi nessun remix inventa un suono che il motore non ha.

Il costo è quello di un modulo in più: `src/ma-remixes.js` sono 26,5 kB di sorgente (7,7 kB compressi) e nessun evento viene costruito all'avvio. Il catalogo chiede solo BPM e durata; i 1934 eventi del reggaeton, i 1827 del power metal, i 2374 del tech trance, i 1976 del drum and bass e i 2018 del chiptune nascono quando qualcuno preme la riga, una volta sola, e restano in memoria. Due chiamate con lo stesso id danno lo stesso identico elenco, perché non c'è un solo numero casuale: `test-ma-remixes.mjs` confronta i due giri carattere per carattere.

Il tema di Grisbino ha una versione sua, e non sta nel gruppo dei remix del mago: è la musica di «Rosso Marte», la prima tappa della zona finale. `src/marte-remix.js` legge le note di «Grisbino's Theme» (le stesse diciassette battute da otto a 90 BPM che suonano in zona 1) e le porta in thrash metal a 184 BPM: sedicesimi stoppati di chitarra con la quinta sui quarti, cassa sul primo e sul terzo, rullante su due e quattro, charleston nel giro e ride nei passaggi. La chitarra suona il riff all'ottava sopra la scrittura (50-60 invece di 38-48) e il basso tiene la nota scritta: è la divisione del mestiere, non un trasporto, e per questo il riff resta riconoscibile mentre il brano intorno cambia. Lo stacco è mezza velocità con accordi tenuti al posto dei sedicesimi, la ripresa raddoppia la cassa in sedicesimi e la melodia un'ottava sotto, e l'ultima battuta chiude con la cassa, un piatto e la coda della chitarra invece di altri sedicesimi. Due passate della forma fanno trentaquattro battute, 272 battiti, 88,7 secondi: una passata sola ne dura 44, cioè meno di metà delle altre tracce dell'OST. Il brano non è un estratto del tema e non è un remix del tema del mago: nel catalogo è la riga della tappa, con il nome della tappa e il titolo del tema e le sue misure, e suona dallo stesso motore delle altre (`playChartLevel`, banco `thrash`). Si ispira dichiaratamente al thrash dei King Gizzard di «Perihelion» e «Mars for the Rich»; le note sono quelle di Tommaso, il resto è una griglia.

L'ultima tappa della campagna chiude il cerchio e suona lo stesso tema, ma da assedio: «La gara di bob», quinta e ultima della zona finale, dove si affronta L'AntiRazzoPupazzo. `src/finale-epic.js` legge le stesse diciassette battute di «Grisbino's Theme» e le mette a 96 BPM, quattro volte più lente del thrash: là il riff era una corsa di sedicesimi, qui è una nota tenuta fino alla successiva, con la quinta sugli appoggi, i timpani su ogni quarto al posto della cassa elettronica, il rullante in levare, il coro di accordi sulle tastiere (ottava, quinta e ottava sopra il pedal del riff) e la melodia scritta che raddoppia un'ottava sotto come una viola. Ventiquattro battute in 8/4: quattro di assalto prima del tema, con la sola percussione, il coro e il violoncello e un rullo di sedicesimi che cresce fino al fill che consegna il brano alla banda; le diciassette del tema; tre di coda. La coda tiene l'accordo di casa, la penultima battuta riporta il rullo e l'ultima è un colpo solo con la chitarra e il basso che lasciano suonare, senza melodia. Sono 192 battiti, 120 secondi: il boss finale può durare, e una tappa che finisce prima sente comunque il tema un'altra volta, perché il trasporto va in loop sulla durata dichiarata. Nei passaggi (`b`, `c`, uscita) la cassa raddoppia in ottavi e il ride sostituisce il charleston, cioè il rullo del tamburo e non una corsa; nello stacco tutto si dirada, la chitarra tiene accordi lunghi e la melodia tace. Il brano usa il banco `battaglia` (timpani gravi, rullante da marcia, pad da coro) e nel catalogo è la riga della tappa: nome della tappa, titolo del tema e misure, come «Rosso Marte».

Il peso è quello di nove moduli e nient'altro: `src/ost.js` sono 15,5 kB di sorgente (5,4 kB compressi), `src/noir-jazz.js` 14,7 kB (5,4 kB compressi), `src/noir.js` 9,1 kB (3,5 kB compressi), `src/ma-remixes.js` 26,9 kB (7,7 kB compressi), `src/marte-remix.js` 16,6 kB (5,4 kB compressi), `src/finale-epic.js` 15,7 kB (5,0 kB compressi), `src/ost-player.js` 9,2 kB (3,0 kB compressi), `src/ost-visualizer.js` 8,5 kB (3,1 kB compressi) e `src/dnb.js` 4,6 kB (1,9 kB compressi), mentre i brani erano già nel bundle da prima (`src/midi-charts.js` 91,8 kB e `src/zone0-chart.js` 26,9 kB, perché il gioco li suona in partita) e i banchi e il motore arrivano dalle zone (`src/audio-kits.js` 12,8 kB, `src/audio-engine.js` 23,3 kB). Il catalogo importa solo costanti: non costruisce i quattromila eventi dei brani all'avvio, cosa che servirebbe a un pannello che forse nessuno apre. Aperto il pannello, il costo per fotogramma è una lettura da 64 bin e un paio di cento rettangoli su un canvas da 320×180; chiuso, il visualizer non viene nemmeno chiamato.

## Statistiche nella home

Il riepilogo dell'avanzamento è un blocco grafico costruito da `_buildMenuStats()` in `src/ui.js`. In cima c'è una barra di completamento con la percentuale a destra: la traccia ha `role="progressbar"`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` e un'etichetta che dice quante tappe sono fatte sulle 59 totali, la parte piena è un figlio con la larghezza in percentuale, quindi la barra funziona anche senza WebGL. Sotto ci sono tre pastiglie con l'icona e il numero: amici liberati sul totale dei trenta, cimeli trovati sul totale, porte bonus scoperte sul totale. Le icone sono le stesse SVG di `hudIcon()`, con i simboli `relic` e `door`, così il menu e l'HUD non usano due linguaggi visivi diversi. Ogni pastiglia ha `role="img"`, `aria-label` e `title` con la frase estesa, quindi il numero non è affidato al colore o alla posizione. Lo stile sta in `.menu-stats`, `.stat-bar*`, `.stat-chips` e `.stat-chip` in `src/style.css`.

## Marchio e pulsante di avvio

Il menu principale ha un emblema disegnato a mano in SVG inline dentro `index.html`: badge scuro con bordo giallo, testa di gatto grigia, cilindro viola e piuma. Accanto sta il lockup in Silkscreen, «T-Boy's» come kicker, «Grisbino» in giallo con doppia ombra, «Adventures in Furryland» come sottotitolo. L'emblema ha `role="img"` e `aria-label`, quindi non è decorazione muta per gli screen reader.

Sotto il marchio il pulsante principale `#btn-play`, senza tagline: nessuna riga che riassuma i contenuti, e nessuna regola `.tag` nel CSS. Il pulsante non è un doppione delle card della mappa: chiama `resumeLevelIndex(progress)` di `progression.js`, cioè la prima tappa non completata con il lucchetto aperto, Archivio compreso; a partita nuova è la prima lezione, a partita avviata diventa «Continua» con il nome della tappa. Un salvataggio che ha già le zone avanti e la zona 0 vuota salta le lezioni, perché `introComplete` lo considera oltre il tutorial. Se tutto è completato e restano solo tappe chiuse da un requisito, il pulsante riapre l'ultima accessibile invece di finire su un lucchetto.

Il pulsante principale è la prima voce dell'elenco verticale, non un blocco centrato a sé: «Gioca» è la riga gialla che apre l'hub alla PSX, e `#play-label` e `#play-next` restano dentro il pulsante. I comandi stanno nella finestra `#commands`, descritta sopra.

## Ritratto di Grisbino

`src/assets/grisbino-ritratto.svg` è un ritratto a figura intera di Grisbino: pelliccia grigia con petto chiaro, occhi verdi, naso rosa, stivali, cintura e tracolla marroni, basso elettrico a quattro corde appeso alla tracolla e una fetta di sbobbapizza nella zampa libera. Lo sfondo è trasparente, quindi l'immagine si sovrappone al corpo crema del sito senza riquadri. Il file è un SVG con il PNG RGBA incorporato in base64 (420x427), perche' il repository pubblica testo: il PNG da solo non verrebbe conservato intatto dal push.

Il disegno nasce dal generatore di immagini del progetto e non è una tavola dipinta a mano: il generatore restituisce illustrazioni pulite, con contorni netti e campiture uniformi, e non riesce a imitare la gouache dell'illustrazione del menu. L'allineamento allo sfondo è quindi fatto a codice sul PNG finale: la tavolozza viene avvicinata ai colori del dipinto (k-means sulla JPEG del menu, miscelazione verso il colore più vicino), i contorni neri sono spostati verso il seppia, i bordi sono ammorbiditi con una sfocatura leggera e sopra viene aggiunta una grana di carta con pennellate orizzontali. Resta un disegno più nitido del dipinto: la differenza di tecnica si vede, l'armonia di colore no.

L'asset mostra una chitarra acustica e una maglietta grigia, coerenti con il personaggio. La pagina non contiene altro e l'asset resta disponibile per un uso futuro.

## Anteprima dei link

La card che Telegram, Discord e Slack mostrano quando si incolla l'indirizzo viene dalla `description` in `index.html`: una frase di 175 caratteri, `Platformer 3D in three.js sul Ciclo di Grisbino: livelli a tema, boss, brani originali e un tomo da leggere. Si gioca nel browser da PC, con tastiera e mouse o col controller.`, Non nomina né build né pacchetti e resta valida finché resta valido il gioco.

Accanto alla description ci sono i tag che i client leggono davvero, `og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:locale` e `twitter:card`, con `og:title` identico al `<title>` e `og:description` identico alla description. La coerenza non è lasciata al caso: `test-preview.mjs` legge `index.html`, rifiuta `build`, i numeri in forma `0.0.0`, `APK`, `Android`, `scarica` e `da telefono` dentro la description, vuole `og:url` assoluto su `https://toctocduck.github.io/grisbino-3d/`, e controlla che nessun meta di anteprima finisca nel body.

Non c'è `og:image`, quindi la card è di solo testo. Il motivo non è una dimenticanza: l'unica immagine del progetto è un SVG con il PNG incorporato in base64 perché il repository, pubblicato come testo, non conserva intatti i file binari, e Telegram non disegna gli SVG in `og:image`. Il test accetta un futuro `og:image` solo se è un raster assoluto (`.png`, `.jpg`, `.jpeg`, `.webp`), così un SVG messo lì per sbaglio non passa in silenzio.

La versione del deploy sta in `public/build.txt`, l'unico posto da controllare: un file di sei caratteri che il deploy aggiorna, separato dal testo pensato per chi riceve un link. Attenzione alla cache: Telegram conserva l'anteprima già costruita e non la ricostruisce da sé, quindi un link già condiviso continua a mostrare la card vecchia finché non la si fa scadere con `@WebpageBot` o non si condivide l'indirizzo con un parametro diverso in coda.

## Page e APK

- [Gioca alla page GitHub Pages](https://toctocduck.github.io/grisbino-3d/). La page pubblica il ramo `main`: le modifiche di `versione-android` compaiono solo dopo merge e deploy.
- [Apri le build “Build APK Android”](https://github.com/toctocduck/grisbino-3d/actions/workflows/android-apk.yml). Seleziona l’ultimo run riuscito su `versione-android`, apri **Artifacts** e scarica `grisbino-3d-android-debug`. Il download è uno ZIP: estrailo per ottenere `app-debug.apk`.

Il file `public/build.txt` contiene la versione del deploy e finisce nella build come `/build.txt`: si apre con un browser e dice in un secondo se la page sta servendo la versione appena pubblicata, senza leggere il nome con hash del bundle.

L’APK è una build debug, non pubblicata su Play Store. Richiede Android 6.0 o successivo, Android System WebView e connessione. Durante l’installazione Android può chiedere di autorizzare le fonti sconosciute soltanto per il browser o il file manager usato. L’APK è un guscio: dentro non c’è il gioco, la WebView carica la 0.46.0 pubblicata su `main` con `?app=1`, quindi il pad touch e i contenuti arrivano dal sito.

## Avvio

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output statico in dist/
npm test         # test Node di progressione, input, camera, mappe, danno, minigiochi, rendering retro, caratteristiche e HUD
```

Serve Node 18+. Il deploy su GitHub Pages è configurato in `.github/workflows/pages.yml`: in Settings → Pages serve *Source: GitHub Actions*.

## Comandi

| Azione | Tastiera e mouse | Controller standard |
|---|---|---|
| Muoversi | `W A S D` | stick sinistro o D-pad |
| Inclinare la camera | mouse, dopo il click che lo cattura, o frecce | stick destro, libero a 360° come il mouse |
| **Camera agganciata**: la visuale resta dietro al personaggio e gira con lui, per chi gioca con la croce direzionale | `C` in pausa | `Camera agganciata` nel pannello pausa, con D-pad e A/Cross |
| **Vista dall'alto stile GTA 2**: la telecamera sale sopra il personaggio e gli gira intorno, con l'avanti verso l'alto dello schermo; il mouse allarga il giro restando sul personaggio e i nomi sopra la testa spariscono | `V`, poi mouse o stick destro per girare | `Vista dall'alto` nel pannello pausa, con D-pad e A/Cross |
| Salto / doppio salto / planata | `Spazio`, di nuovo `Spazio`, poi tieni premuto | pulsante inferiore, A/Cross |
| **TURBO degli stivali**: scatto in avanti; la puzzetta ferisce i nemici nel cono posteriore e rompe casse e gabbie | `Shift` | pulsante sinistro, X/Quadrato |
| **Colpo di basso**: onda sonora ravvicinata; con un amico in campo diventa la sua arma personale | `E`, `F` o click | pulsante destro, B/Cerchio |
| **Colpo a distanza**: il colpo del personaggio in campo, palla di pelo o nota o badile o chiazza d'olio; consuma un colpo | `Q` | Y/Triangolo |
| **Poteri temporanei**: scudo, colpi illimitati, vento in coda | `1`, `2`, `3` | LB/RB/LT |
| Entrare in una porta bonus | `E`, `F` o click | B/Cerchio vicino alla porta |
| Pausa | `P` o `Esc` | Start |
| Audio | `M` | Select |
| Console dei codici | `\` | pulsante `Codici` nel pannello pausa |
| Menu e dialoghi | Tab, Invio o click | D-pad per il focus e A/Cross per attivare |

Grisbino è grigio con la pancia bianca. Il deltaplano compare soltanto mentre la planata è attiva e scompare quando tocca terra, interrompe la planata o attiva il TURBO. Il TURBO emette una nuvoletta verde e una puzzetta sintetizzata a ogni scatto. All’attivazione, la puzzetta ferisce anche i nemici in un cono posteriore di circa 140°, con gittata di 3,2 unità e altezza massima di 2,2; i boss hanno gittata 4,8. Ogni attivazione colpisce una volta per nemico e usa il cooldown TURBO esistente.

I nomi A/B/X sono quelli Xbox; su altri controller cambia la serigrafia, non la posizione nella mappatura standard. Il colpo e il TURBO da controller sono immediati.

## Le armi degli amici

Quando un amico prende il posto di Grisbino non eredita il Colpo di basso: porta la sua arma personale, quella che nel libro è strumento, mestiere o difetto. Luca cala la **Badilata**, Joe apre la **Cacofonia** col flauto, Tom batte il **Colpo di timpano**, Gian usa la **Contrabbassata**. Grisbino, quando rientra in campo, riprende il basso.

Le regole di ingaggio restano quelle del Colpo di basso: l'arma colpisce nemici, casse e gabbie, non consuma le fette raccolte e usa la debolezza «Colpo di basso» dei nemici, quindi un livello con nemici deboli solo all'onda sonora resta giocabile con qualunque avatar. Cambiano invece nome, suono sintetizzato, colore, gittata, apertura del cono e recupero tra due colpi, e ogni arma si vede in mano al personaggio con un arco colorato a ogni attacco. I boss restano bersagli larghi: la gittata viene moltiplicata per 1,5 come per Grisbino. Le armi a 360° prendono anche alle spalle (Joe, Brisé, Susina, Stefano, Rosa, Balthazar, Pierre, Lucinda), le altre sono colpi direzionali e mancano chi è fuori dal cono.

| Amico | Arma | Strumento o tratto | Gittata | Apertura | Recupero |
|---|---|---|---|---|---|
| Alex | Power chord | chitarra elettrica | 3.6 | 103° | 0.75 s |
| Alexa | Arpeggio di foglie | arpa di foglie | 3.6 | 115° | 0.70 s |
| Arlecchino | Ganascia | tromba | 2.9 | 80° | 0.55 s |
| Balthazar | Accordo d’organo | organo a canne | 3.4 | 360° | 1.05 s |
| Bepi | Mandolino in strada | mandolino | 3.5 | 103° | 0.70 s |
| ChatGippitì | Glitch del prompt | sequencer e voce sintetica | 3.2 | 149° | 0.70 s |
| Ciriaco | Accordo greve | pianoforte | 4.2 | 115° | 1.15 s |
| Didino | Testata di rapa | nessuno, e lo ricorda | 2.5 | 74° | 0.50 s |
| Elena | Colpo d’archetto | violino | 4.2 | 57° | 0.75 s |
| Eustachio | Fisarmonica di bordo | fisarmonica di bordo | 3.2 | 138° | 0.90 s |
| Frate Ivan | Campana del vespro | voce e campane | 2.7 | 138° | 0.60 s |
| Gian | Contrabbassata | contrabbasso | 4.0 | 92° | 1.00 s |
| Giorgio | Clavicembalata | clavicembalo | 3.5 | 126° | 0.90 s |
| Jacopo | Rami e radici | flauto di corteccia | 3.1 | 172° | 0.90 s |
| Joe | Cacofonia | flauto dolce | 3.0 | 360° | 0.55 s |
| Luca | Badilata | badile | 3.8 | 115° | 0.85 s |
| Lucinda | Voce di gala | nessuno: canta | 3.4 | 360° | 0.85 s |
| Brisé | Guantata | guanti | 3.2 | 360° | 1.00 s |
| Marie Antoine | Razzo pupazzo | tastiere e razzo pupazzo | 3.6 | 126° | 0.90 s |
| Matteo | Clacson intonato | clacson intonato | 3.4 | 69° | 0.80 s |
| Padre Picchio | Beccata | tamburo del monastero | 2.8 | 69° | 0.60 s |
| Paolone | Padellata di sbobbapizza | forno e basso di riserva | 3.0 | 103° | 0.75 s |
| Povia | Ritornello | chitarra acustica | 4.0 | 155° | 0.90 s |
| Pierre | Numero di sparizione | organetto da Luna Park | 3.3 | 360° | 1.00 s |
| Rosa | Scampanellata | campanelli | 3.2 | 360° | 0.65 s |
| Sandrone | Sedia volante | sega e martello | 3.8 | 103° | 1.00 s |
| Sbobburza | Fisarmonica chimica | fisarmonica | 3.1 | 149° | 0.85 s |
| Stefano | Armonica da ufficio | armonica da ufficio | 3.3 | 360° | 0.80 s |
| Susina | Trillo sopra tutti | canarino solista | 2.9 | 360° | 0.60 s |
| Tom | Colpo di timpano | percussioni | 2.9 | 80° | 0.95 s |

Chi ha già lo strumento nel modello da gabbia (Joe col flauto, Luca col badile, Tom col timpano, Alex con la chitarra, Ciriaco col pianoforte, Brisé con i guanti nelle zampe, Povia con la chitarra acustica) lo usa direttamente; gli altri ricevono il prop in mano, nella forma dell'arma e nel suo colore.

Le aperture vanno da 57° del colpo d'archetto di Elena ai 360° della cacofonia, quindi il cambio avatar cambia davvero il modo di stare vicino ai nemici: le armi larghe e veloci hanno gittata corta, le armi lunghe hanno coni stretti e recuperi più lenti. Il nome dell'arma compare nel dialogo e nell'avviso quando l'amico entra in campo, e aggiorna l'etichetta del pulsante `ATTACCA`.

## I modelli degli amici

I 30 amici hanno un modello procedurale ciascuno, costruito in `src/models.js` con le stesse forme a bassa complessità del resto del gioco. Non c'è una sagoma condivisa riempita di colore: ognuno ha testa, arti e accessori propri, e due amici non hanno mai la stessa combinazione di pezzi.

I gatti sono due e si vedono: **Brisé** con guanti chiari, coda e orecchie, e **Paolone**, gattone oste con grembiule, fascia da cuoco e coda in due tratti. Tutti gli altri hanno la loro specie o il loro mestiere: Joe è una papera col becco a due mandibole, Luca un corvo, Ciriaco una lumaca, Didino una rapa, ChatGippitì un androide bianco con visiera ciano, antenna a luce rossa, tre tasti del sequencer sul petto e un getto di spinta al posto delle gambe (fluttua, non cammina), Gian un coniglio con orecchie lunghe e incisivi, Susina una canarina con ali e coda, Jacopo un albero con rami e radici, Alexa un cespuglio di capperi con occhiali spessi, Matteo un camioncino con quattro ruote, Padre Picchio un picchio con cresta rossa e becco lungo, Povia un cantautore con i capelli castani lunghi, la camicia bianca aperta sul petto, il cappello a cono di carta stagnola e la chitarra acustica. Gli umani si distinguono per cappello, barba, camice e attrezzi: cilindro, capelli castani, barba e pancia per Giorgio, cappello a punta con stella e barba bianca per Marie Antoine, veste e lanterna per Balthazar, maschera e losanghe per Arlecchino, bombetta e naso di legno per Sandrone, impermeabile e lente per Stefano, blocchetto per Elena, paglietta e maglia a righe per Bepi, cilindro e carte per Pierre, berretto e bottoni dorati per Eustachio, cintura porta attrezzi per Rosa, gonna e tiara per Lucinda.

Povia ha capelli castani lunghi fino alle spalle, camicia bianca aperta sul petto e cappello a cono di carta stagnola. La descrizione vale anche nella Raccolta amici, dove la scheda dice le stesse cose.

Le misure sono pensate per la gabbia alta 1,9: nessun modello supera 1,95 di altezza e nessuno scende sotto il pavimento. Un nome senza modello dedicato non ricade più su una sagoma con orecchie e muso: l'ospite neutro ha berretto e sciarpa, così un errore di nome non produce un altro gatto. `test-friends.mjs` verifica che le orecchie da gatto esistano solo su Brisé e Paolone, che i 30 modelli siano tutti diversi, che nessuno esca dalla gabbia e che ogni avatar si costruisca senza errori.

## Le tre armi e il colpo a distanza

Grisbino ha tre modi di attaccare. Il **TURBO degli stivali** copre il cono posteriore e rompe casse e gabbie. Il **Colpo di basso** è l'onda ravvicinata frontale; con un amico in campo diventa la sua arma personale, con nome, suono, gittata e recupero suoi (`src/weapons.js`). Il terzo modo è il **colpo a distanza del personaggio**: non è più la fetta di sbobbapizza lanciata come uno shuriken, è il colpo di chi sta giocando. Grisbino sputa la palla di pelo, Joe soffia la nota, Luca tira il badile, Matteo lascia la chiazza d'olio, Paolone la padella rovente, Elena l'archetto che passa oltre. Il nome, il modello, il colore e il comportamento stanno in `src/projectiles.js`, uno per personaggio, trenta in tutto.

Le fette sono solo punteggio e i colpi sono una riserva separata, per personaggio. Sono due mestieri diversi sullo stesso schermo: se la fetta fosse anche la munizione il contatore non potrebbe dire né quanto si è raccolto né quanto si può tirare.

## I colpi dei personaggi

I colpi sono cinque comportamenti, non trenta: `straight` (dritto, senza gravità, si spegne sul primo bersaglio), `arc` (a parabola), `lob` (a campanile, corto e ripido), `pierce` (dritto e passante, colpisce ogni nemico una volta sola) e `splash` (a parabola, ma non colpisce in volo: colpisce l'area dove atterra, con un anello che si vede arrivare). Cambiare personaggio cambia traiettoria, non solo tinta. La tabella è un dato: `shotFor(nome)` in `src/projectiles.js`, con `normalizeShot()` che riporta nei limiti un colpo scritto male e un colpo di riserva per i nomi non previsti, così nessuno resta disarmato.

Il colpo resta universale: `enemy.hit(g, 'slice', ...)` continua a passare per qualunque debolezza, quindi un nemico debole solo al TURBO si può ancora colpire da lontano. È una scelta, non una distrazione: senza quel colpo alcune tappe diventano un blocco, e le munizioni sono già il prezzo.

Le munizioni sono trenta per personaggio (`AMMO_MAX`), uguali per tutti: cambia il colpo, non il tetto. Un tiro costa un colpo, con un intervallo di 0,45 secondi e nessun accumulo: `g.ammo` è un oggetto per nome, un nome assente vale il tetto pieno, quindi si parte pieni e si scrivono solo i personaggi che hanno sparato. La ricarica arriva dai posti dove si riparte o si vince: l'inizio della tappa, il checkpoint (che ora dice anche «Colpi ricaricati»), il boss abbattuto, la vincita di un minigioco e il codice `frateivan`. In più ogni nemico abbattuto restituisce un colpo a chi lo ha abbattuto. A zero il tiro non parte e l'avviso dice come si ricarica, al massimo uno ogni 2,5 secondi.

Le fette sono punteggio puro (`src/slices.js`): si raccolgono, si contano, non si spendono. I valori sono scesi per rendere il numero leggibile: un nemico comune lascia due o tre fette da uno, le casse da uno, un boss dodici da cinque, cioè sessanta punti invece di centottanta. Gli obiettivi «raccogli tutte le fette» contano il totale raccolto nel livello, non quello che resta in mano, e ora nessun tiro può farli scendere.

## Poteri temporanei

Tre poteri, legati non a un singolo gioco ma a una famiglia di giochi: `MINIGAME_FAMILY` in `src/powerups.js` divide i sette tipi in tre gruppi e `powerForMinigame()` traduce il tipo della porta nel potere. Il primo si sblocca vincendo una porta della famiglia del **Duello lampo**, cioè duello, eco o tiro alla fune; il secondo una della famiglia del **Rally Sbobba-bombe**, cioè rally, pioggia o casse; il terzo una di **Volo radente**, che resta da sola. Ogni vittoria aggiunge cariche: una ai tier 1-3, che sono gli unici raggiunti dalle venti porte, due ai tier 4-6 e tre dal tier 7 se la rotazione cresce, con un tetto di 5 cariche per potere. Le cariche restano nel salvataggio e passano da un livello all'altro.

| Potere | Porta che lo sblocca | Effetto | Durata |
|---|---|---|---|
| Scudo di mozzarella | Duello lampo, Eco dei comandi, Tiro alla fune | assorbe i colpi dei nemici: niente cuori persi e niente spinta | 12 s |
| Colpi illimitati | Rally Sbobba-bombe, Pioggia di roba, Le tre casse | i tiri non consumano munizioni e la pastiglia dei colpi mostra `∞` | 15 s |
| Vento in coda | Volo radente | velocità +45% e salto +12% | 18 s |

Si attivano con `1`, `2` e `3`, oppure con LB/RB/LT sul controller. Ogni attivazione spende una carica; chiedere un potere già attivo viene rifiutato senza costare nulla. Un potere per tipo alla volta, e i cronometri si fermano in pausa e durante i minigiochi.

Limiti dichiarati: lo scudo non protegge dalla caduta nel vuoto né dal cronometro di livello, che restano le due cause di sconfitta più frequenti; la carica spesa non torna se il livello viene riavviato; i poteri non sono utilizzabili dentro i minigiochi, dove le regole restano quelle del gioco. Il tetto di 5 evita di accumulare decine di cariche rigiocando le porte più facili.

## HUD di gioco

In alto a sinistra ci sono i cuori pieni per le vite disponibili e vuoti per quelle perse: sette per Grisbino in ogni zona, tre per un amico in campo. Sotto i cuori c'è la barra della salute della vita in corso, a tre tacche: si svuota a ogni colpo e solo a zero si perde un cuore, quindi un cuore non è un colpo. Poi le fette raccolte con l'icona di una fetta di pizza, che ora sono solo punteggio, gli amici liberati sul totale con l'icona di due persone e i colpi del personaggio in campo con una pallottola e due righe di velocità, nel formato `12/30`. Sono due riserve diverse e si vedono diverse: la prima non si consuma mai, la seconda scende a ogni tiro e torna piena ai checkpoint. Sotto compaiono le icone dei poteri sbloccati, con le cariche a riposo e i secondi residui quando sono attivi; la riga sparisce finché non vinci il primo minigioco. In alto a destra il nome della tappa è maiuscolo e ingrandito. Le icone sono SVG generati localmente, senza emoji o asset esterni. La regola della zona resta visibile nell’HUD per tutta la partita, anche dopo la chiusura del dialogo iniziale. Nei cinque livelli Archivio, che non hanno una regola di zona, il messaggio resta nascosto.

### Contatore delle fette di fila

Sul lato destro, ruotato come una scritta sul muro, compare un pannello graffiti con il numero grande in giallo, la tag `di fila` e la parola `fette`. Non è il totale del livello e non ha niente a che vedere con le munizioni: conta soltanto le fette raccolte nella serie in corso, come il contatore dei metri su due ruote. La logica sta in `src/slices.js` con `createSliceStreak()`, `sliceStreakCollect()`, `sliceStreakTick()` e i tre numeri che la governano: `STREAK_WINDOW` (3,4 secondi di pausa che chiudono la serie), `STREAK_LINGER` (1,6 secondi in cui il totale resta a schermo spento) e `STREAK_MIN_SHOWN` (3 fette, sotto le quali il pannello non compare, così una fetta isolata non fa lampeggiare niente). Ogni raccolta somma il valore della gemma (una fetta normale vale 1, una gemma amico 5), riporta la finestra al massimo e tiene il record in `best`. Passata la finestra la serie è chiusa: il numero resta per la coda di `STREAK_LINGER` con la classe `cooling`, poi torna a zero e il pannello si nasconde; una fetta raccolta in quella coda chiude il giro vecchio e apre il nuovo con 1, senza sommare i due giri. L'azzeramento è anche nel cambio di livello e nell'avvio delle ondate, dove il pannello resta chiuso perché il contatore delle fette è fisso a zero. Tiro e serie sono indipendenti: sparare non tocca la serie, perché il pannello conta le raccolte e i colpi sono un'altra riserva. Il numero viene dal ciclo di gioco con `sliceStreakTick(g.streak, dt)` e arriva all'HUD nella stessa chiamata di `setHud`, quindi non c'è un secondo aggiornamento da tenere allineato.

La build apk ha un layout touch suo, che il sito web non ha: statistiche e titolo su due colonne, Start e Select nella riga superiore, boss e suggerimento sotto, dialoghi e avvisi nello spazio centrale in landscape, safe-area rispettate e icone ridotte in landscape basso.

## Indicatore di danno

Quando un nemico o un’onda del boss infligge danno, un leggero gradiente rosso compare per 0,72 secondi sul bordo dello schermo più vicino alla sorgente. La direzione è calcolata sul piano XZ rispetto allo yaw della camera, non rispetto al facing di Grisbino: ruotando la vista cambia quindi il lato segnalato. Una caduta nel vuoto segnala il bordo inferiore. L’indicatore non appare durante l’invulnerabilità, non viene usato nei minigiochi e viene cancellato in pausa, menu, sconfitta e completamento.

## Nomi e barre vita sopra i personaggi

Ogni personaggio ha un cartellino sopra la testa: Grisbino (o l'amico di riserva quando prende il suo posto), gli amici in gabbia, i nemici e i boss. Il nome è visibile in tutte le inquadrature tranne una, la vista dall'alto, dove resta solo la barra; la barra della vita compare per chi ha una vita, quindi Grisbino, i nemici e i boss, mentre gli amici mostrano lo stato `in gabbia` o `libero`. Sul cartellino di Grisbino la barra è la salute della vita in corso, non il conto dei cuori: i cuori stanno nel HUD e nell'angolo, il cartellino dice quanto manca al prossimo cuore perso. I cartellini sono sprite con una texture canvas ridisegnata solo quando cambiano nome, vita o stato, e la tessera non è più rigida a 256×64. I nomi dei nemici arrivano a trentatré caratteri («Il Campione delle Quattro Ganasce») e con una larghezza fissa il testo sfondava il canvas: le lettere esterne venivano tagliate di netto. Ora `plateName()` non accorcia niente sotto i quarantaquattro caratteri, `plateWidthForText()` misura nome e nota con il contesto 2D (`measureText`, con un margine del 6% perché Silkscreen può non essere ancora caricato) e `plateWidthFor()` allarga la tessera fino a `PLATE_MAX_WIDTH` (448). Lo sprite segue la larghezza con `plateScaleFor()` e resta alto uguale, quindi il rapporto 4:1 non si deforma: a nome lungo corrisponde un cartellino più largo, non un nome rimpicciolito. Se anche alla larghezza massima il testo non entra, `plateFontSize()` scende un pixel alla volta fino a `PLATE_MIN_FONT` (16) e solo dopo subentrano i puntini. La misura è iniettata come funzione, così i test la controllano senza browser. La tessera viene ora disegnata a doppia risoluzione (`PLATE_SUPERSAMPLE` in `src/labels.js`): il contesto viene scalato di due, quindi il disegno resta in coordinate logiche ma le lettere hanno il doppio dei texel. In ingrandimento il filtro resta Nearest, per non perdere lo stile PSX; in riduzione la texture usa le mipmap con filtro lineare, così un cartellino lontano non salta intere colonne di lettere e non si riduce a una macchia di quadretti. Il ripiego `THREE.LinearMipmapLinearFilter ?? THREE.LinearFilter ?? THREE.NearestFilter` tiene il gioco acceso anche con un renderer che non espone quei nomi.

I cartellini non usano il depth test, così restano leggibili anche dietro un muro, e spariscono oltre 30-42 unità di distanza o quando si esce dallo stato di gioco. Nella vista dall'alto il testo sparisce e la tessera diventa una barra: `Nameplates.update()` accetta `{hideNames: true}` e passa `names: false` a ogni tessera, `drawPlate()` in quel caso non scrive nome né nota e centra la barra, e la larghezza scende a `PLATE_COMPACT_WIDTH` (128 invece di 256), perché la tessera base vuotata sarebbe un mattone quattro volte più largo che alto appoggiato sopra ogni testa. La variante entra in `plateKey()`, altrimenti tornando dietro le spalle la tessera resterebbe quella anonima. Così dall'alto si vede chi è a terra senza il muro di nomi che copriva personaggi e centro dello schermo. Il boss continua ad avere anche la barra grande in alto al centro: quella mostra la vita del bersaglio attivo, i cartellini servono a orientarsi nel gruppo.

## Oggetti di missione cangianti

Le gabbie degli amici e il portale hanno un secondo materiale, additivo e trasparente, che scorre nel tempo: tinta HSV che ruota, bande orizzontali e bordo luminoso calcolato con il fresnel. Le gabbie usano un'aura cilindrica aperta più due anelli, il portale un anello e un alone. Lo shader ha quattro uniformi (`uTime`, `uSeed`, `uTint`, `uIntensity`) e un solo orologio condiviso, aggiornato una volta per frame con `tickShimmer(dt)`; il passo è limitato a 0,25 secondi per non far saltare l'animazione dopo una pausa del browser.

L'aura non cambia la fisica: l'oggetto resta la gabbia con la sua collisione. Quando l'amico viene liberato aura, anelli e gabbia spariscono insieme.

## Il sogno della zona 0

Le quattro lezioni sono anche un campione di stili: cortile pastello all'alba, giardino di mezzanotte con le lucciole, serra di zucchero, cielo di sogno con il mare di lavanda sotto le isole. Cielo, nebbia, erba, terra, props, clima e luce sono diversi per lezione (`INTRO_STYLES` in `src/levels.js`), e la scheda di ogni lezione nel menu dice il nome dello stile e con quanti stivali si comincia.

Il carattere onirico è una cosa sola, la "memoria morbida": un ricordo non ondeggia e non sfrigola, ha la luce larga, i contorni appena sfocati e una tavolozza calda da illustrazione per bambini. Vive tutto in `src/dream.js`, nel post-processing, e non tocca la geometria.

La lezione resta leggibile: nessun velo di crema, niente neri alzati con `color * 0.82 + 0.16`, nessuna compressione del contrasto, se no la scena sembra guardata attraverso un vetro smerigliato e i colori delle quattro lezioni finiscono sotto lo stesso grigio. Il ricordo si costruisce in cinque passaggi, tutti nel framebuffer del post:

- fuoco morbido: quattro campioni in croce (`dreamSoft()`) mescolati al pixel netto per un quinto, quindi i contorni perdono il filo senza diventare una sfocatura; la serra di zucchero è la più morbida, il cielo di sogno il più nitido;
- bilanciamento caldo: moltiplicazione verso l'ambra (`vec3(1.06, 1.00, 0.92)`) con la tinta della lezione dentro per un terzo, la notte riequilibrata verso il neutro e il cielo verso il violetto;
- ombre alzate solo dove sono ombre: il contributo pesa `1 - smoothstep(0, 0.62, luma)`, quindi i neri si aprono e le zone chiare restano chiare, invece di schiacciare tutto verso il grigio;
- luce che sbava: il campione morbido si somma solo ai pixel già luminosi, cioè cielo e controluce, e non a tutto lo schermo;
- contrasto dolce: `pow` a 0,94 mescolato per `amount`, spalla morbida sopra 0,86 (le zone chiare si piegano invece di bruciare, così il cielo non diventa una macchia bianca), sole fuori fuoco in un angolo, grana all'uno e mezzo per cento e vignetta quasi assente.

In scena la luce si ammorbidisce davvero, non solo sullo schermo: nelle quattro lezioni `main.js` alza l'emisferica a 1,0 e abbassa il sole direzionale a 0,82, quindi ombre larghe e nessun controluce duro. Le altre 55 tappe restano con la loro luce di sempre (0,75 e 1,15), tranne le cinque delle indagini, che sono in bianco e nero e hanno la loro (vedi «La zona 7: Stefano, il bianco e nero e la pioggia»).

Il tutto avviene prima della quantizzazione a 31 livelli, quindi la tavolozza resta quella della PS1. L'onda non sposta i vertici e il pulviscolo bianco a soglia alta non c'è: `DREAM_WAVE_VERTEX` è fuori dai materiali, il vertex shader resta solo quello della PS1 con lo snap alla griglia, e l'effetto vive interamente nel framebuffer del post.

I quattro modi (`uDreamMode` da 0 a 3) cambiano il carattere: il sole sta a destra nel cortile e nel giardino, a sinistra nella serra e nel cielo, dove è più largo e più violetto, e la notte è l'unica che riequilibra il calore. Tutto è pilotato da cinque uniform condivisi, `setDreamStyle()` li riempie dalla lezione (`amount` per il fuoco morbido e il calore, `glow` per la luce diffusa e il sole, più modo e tinta) e `setDreamTime()` fa respirare il sole dal loop principale. Fuori dalla zona 0 l'intensità è zero: `dreamLook()` esce alla prima riga, quindi le altre 55 tappe pagano una comparazione.

Il post senza sogno resta in `POST_FRAGMENT_PLAIN`, e `retro.setDreamShader(false)` lo rimette a caldo: se il sogno desse problemi su una macchina, si torna alla scena di prima senza ricaricare la pagina. Nessuna verifica con una GPU vera è stata fatta: i test controllano struttura, uniformi, limiti e agganci, non la resa a schermo.

## La zona 7: Stefano, il bianco e nero e la pioggia

