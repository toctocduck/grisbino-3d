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

La musica del menu suona anche quando si legge o si sceglie una tappa, e si spegne da un pulsante con la cassa e le onde in tre punti: l'angolo in alto a destra della home, la testata dell'hub accanto a `Home`, e la testata del tomo fra il collegamento alle introduzioni e `Chiudi`. Tutti e tre portano `data-audio-toggle` e si comportano allo stesso modo, compreso il tomo, dove il pulsante resta fermo mentre si sfogliano le pagine. Il tasto `M` fa la stessa cosa da tastiera.

Il disegno non è nell'HTML: `ui.mountAudioToggles()` crea l'SVG una volta per pulsante al primo avvio, con la cassa, le due onde e la croce già dentro, e non lo ricostruisce più. Lo stato non vive nel pulsante: `ui.setAudioMuted(muted)` legge `audio.muted` e lo riflette su tutti insieme (home, hub, tomo e pannello OST), con la classe `is-muted` per il disegno, `aria-pressed` e un'etichetta che dice cosa succede premendo («Audio attivo, premi per spegnere»). Il clic chiama `ui.onAudio`, che in `main.js` è la stessa `toggleMute()` del tasto `M`: tastiera, pulsanti e pad touch (`SELECT`, che manda `KeyM`) non possono divergere, perché la verità è una sola. `test-audio-toggle.mjs` monta i pulsanti su un DOM finto, controlla il disegno, il clic, le due etichette, l'ordine nell'HTML e le regole CSS.

Nel CSS le onde e la croce ci sono sempre e si spengono a vicenda: `.audio-toggle:not(.is-muted) .audio-slash` nasconde la croce quand'è acceso, `.audio-toggle.is-muted .audio-wave` nasconde le onde quand'è spento. Spento il fondo diventa scuro, così lo stato si legge anche da lontano. Il pulsante è 44 pixel per lato, con `focus-visible` per la tastiera; sul telefono sparisce da home e hub, che lì non esistono, e resta nel tomo e nel pannello OST, dove è l'unico modo di zittire una traccia senza chiudere il pannello.

Non c'è un pulsante fisso sopra al gioco: in partita e in pausa il telecomando è la tastiera, e un riquadro cliccabile sopra il canvas toglierebbe il puntatore dal gioco. Limite noto: la scelta non viene scritta da nessuna parte, quindi ricaricando la pagina l'audio torna acceso.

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
| waves | scene | l'arena a cunicoli (`WAVE_LEVEL`) |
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

L'ultima voce della colonna delle sezioni dell'hub è «OST»: un pannello con le tracce musicali del gioco, zona per zona, ognuna con il suo nome, che si ascoltano una per volta. Dentro ci sono settantaquattro righe in quindici gruppi: il tema della home e il suo remix drum and bass, i brani scritti (le cinque variazioni di «Jingle Balls», poi «Grisbino's Theme/Olson», «Grisbino's Theme» e «Marie Antoine's Theme»), le cinque riletture del tema del mago (reggaeton, power metal, tech trance, drum and bass, chiptune) e poi tutte le cinquantanove tappe, dalla zona 0 alle dieci zone fino alle cinque tappe legacy: fra queste, due non dicono una griglia ma il loro brano: «Rosso Marte», cioè il tema di Grisbino in thrash metal, e «La gara di bob», che chiude la campagna con lo stesso tema in versione epica da battaglia. Ogni riga dice quello che suona lì: per una tappa con brano scritto scrive il titolo del brano e le sue misure, mai la sigla del file (quella resta un dato per la ricerca), per una tappa procedurale scrive la griglia, la tonica in italiano con l'ottava (SOL3, LA#2), il BPM e il kit della zona.

Ogni riga porta il titolo vero del brano, non la sigla del file: «Jingle Balls» è il brano di apertura, «Grisbino's Theme/Olson» e «Grisbino's Theme» sono le due versioni del tema di Grisbino per la zona 1, «Marie Antoine's Theme» è il tema del mago. Le sigle `gto`, `gt` e `ma` restano il nome del file MIDI da cui il gioco legge le note, quindi la ricerca per sigla funziona ancora: `ostTrackByName()` prova prima il titolo esatto, poi la sigla esatta e solo dopo le somiglianze, così `gt` non finisce dentro `gto`. I quattro titoli stanno in `src/track-names.js`, un modulo di tre costanti che leggono sia il catalogo sia i titoli di coda: due elenchi separati prima o poi divergono, e `test-credits.mjs` confronta le due liste invece di fidarsi della memoria.

Il catalogo non è un elenco scritto a mano: `src/ost.js` lo ricava da `LEVELS`, da `LEVEL_BLOCKS` e dalle costanti dei brani, quindi una tappa aggiunta domani compare da sola e una riga non può dire una cosa diversa da quella che il livello dichiara. `test-ost.mjs` confronta ogni riga con il suo livello, controlla che le cinquantanove tappe ci siano una volta sola, che i kit esistano davvero e che i tre brani portino battute, BPM e durata veri.

Le tracce non sono file: si suonano con gli stessi motori del gioco. Il tema della home passa da `audioBridge.menuMusic(true)` e il suo remix da `audioBridge.menuRemix(true)`, i brani trascritti da `audioBridge.playChartLevel()` con il loro kit e i loro timbri, le griglie da `audioBridge.playPatternLevel()`. Se il banco retro non è caricato il pannello lo scrive sotto il pulsante invece di far credere che la traccia sia rotta: senza Tone.js non parte niente, e il gioco continua con la musica di riserva.

I comandi sotto l'elenco sono un trasporto a simboli: indietro, play e pausa sullo stesso pulsante, stop e avanti, tutti in `.ost-transport` con `aria-label` e `title` in italiano. Il play mostra il triangolo quando è fermo e due barre quando suona: le due icone stanno nello stesso pulsante e il CSS spegne quella che non serve in base a `data-state`, quindi cambiare stato non ricostruisce niente. Sotto stanno la barra `#ost-progress` (`role="progressbar"`, `aria-valuenow` in percentuale), i due tempi ai lati (`#ost-time` e `#ost-total`, in `m:ss`) e in mezzo il giro in corso: «Ripetizione 1 di 2», «Giro 7, senza fine» in loop singolo, «In pausa», «Fermo».

Sotto la barra ci sono i cinque modi di ripetizione, un gruppo di pulsanti con `aria-pressed` dove ne resta premuto uno solo. La regola è la stessa per tutti tranne uno: una traccia suona un giro solo e non sfuma, e il loop senza fine esiste solo in «Loop singolo», che è l'unico caso in cui il giro non finisce mai. «Una volta» si ferma a fine giro, «In sequenza» passa alla traccia dopo e si ferma in fondo alla lista, «Loop sequenza» in fondo riparte dalla prima, «Shuffle» salta a una traccia a caso diversa dalla corrente. Il passaggio è a taglio netto: la traccia dopo parte dal suo primo battito, senza dissolvenza in uscita né attesa, perché una coda sfumata su un brano che finisce con la sua coda significa sentire due finali. Avanti e indietro sono comandi manuali: usano l'ordine della lista con il giro completo, e in shuffle tirano a caso. La logica sta in `src/ost-player.js` (`createOstPlayer`, `ostNextIndex`, `ostPrevIndex`, `ostClock`), fuori dalla UI e fuori dal motore audio: il tempo glielo porta il loop del gioco con `tick(dt)` solo mentre il pannello è aperto, quindi non c'è nessun timer da spegnere alla chiusura. Il master del banco retro non viene più toccato dal player: `fadeOut` e `fadeBack` esistevano solo per la dissolvenza e sono stati tolti, insieme a `rampVolume` del motore; la pausa usa `Transport.pause` e `Transport.start` di Tone.js. La barra conta i giri del player e non legge il trasporto di Tone: se il motore arrotonda una durata, il tempo mostrato resta quello dichiarato dal catalogo. Quella durata è la condizione perché la coda cammini: per un brano scritto arriva dalle sue misure, per la home dalle trentadue battute, per una griglia procedurale da `patternPassSeconds(bpm)` in `audio-arranger.js`, cioè otto battute da sedici passi a sedici a 32 battiti. Prima le quarantasette griglie non la dichiaravano, e il player, che senza durata non consuma tempo, restava fermo sulla stessa traccia mentre l'audio continuava a girare: «In sequenza» ripeteva il giro e poi non andava da nessuna parte. Ora ogni riga del catalogo porta `seconds`, il test lo pretende, e se una traccia arrivasse comunque senza durata il player usa un ripiego di 40 secondi invece di bloccarsi, perché una traccia tagliata è meglio di una coda morta.

Il pannello è lo stesso anche da telefono: `src/mobile.js` chiama `ui.openOst()` con gli stessi gestori e lo stesso `createOstPlayer`, cambia solo chi porta il tempo. Nel gioco lo porta il loop principale, che sul telefono non esiste: lì un `requestAnimationFrame` si accende all'apertura del pannello e si spegne alla chiusura, quindi la barra avanza anche senza una partita in corso.

Il tema del mago ha cinque riletture in un gruppo suo, «Remix del tema del mago»: reggaeton, power metal, tech trance, drum and bass e chiptune. Non sono brani nuovi e non sono file: `src/ma-remixes.js` legge le note di «Marie Antoine's Theme» una volta e le porta su una griglia di battiti invece che di secondi (ventisei battute da otto, 208 battiti in tutto). La lettura non è un riassunto del brano: `maBars()` tiene la fondamentale e il sub scritti, gli accordi delle due tastiere, le note dell'acuto e, per intero, il riff della chitarra baritona, cioè la linea che si sente nell'intro del brano normale. Il riff non si riduce alla tonica: buttarlo via è quello che trasforma un remix in un giro di accordi rallentato, quindi ogni battuta conserva le sue altezze e i suoi tempi, e `castRiff(riff, onsets)` stende quelle altezze sulla griglia ritmica del genere, senza aggiungere o togliere note.
Il basso è due voci e non una. Il sub resta quello scritto (28-36, la nota vera del brano) e la voce che si sente sulle casse piccole è il riff alzato con lo stesso `liftToAudible` che raddoppia il brano in partita: 48-66, la zona della chitarra baritona, non dell'acuto. L'acuto resta il suo, 65-79, e nei generi dove serve viene spostato di un'ottava sotto invece che raddoppiato all'acuto: il raddoppio acuto sulla melodia è quello che fa l'effetto karaoke. La durata è una conseguenza dei battiti e non una scelta: 130 secondi il reggaeton, 94,5 il power metal, 90,4 il tech trance, 71,7 il drum and bass, 82,1 il chiptune, a 96, 132, 138, 174 e 152 BPM.

Quello che cambia davvero fra i cinque è la griglia ritmica, non il tempo. Il reggaeton suona il dembow tre-tre-due: cassa sul primo e sul terzo battito, rim su 3, 6, 11 e 14 dentro la battuta da otto sedicesimi, quindi il passo che si riconosce alla prima battuta; il riff baritono va in note corte su quattro appoggi (0, 1,5, 2,75 e 3,5 per metà battuta) e le tastiere fanno skank in levare. Il power metal è un gallop, non una corsa: la chitarra stoppata suona ottavo più due sedicesimi su ogni movimento, la doppia cassa segue in ottavi e raddoppia solo sui tempi pari, il rullante sta sul due e sul quattro e il ride tiene gli ottavi; le campane lunghe arrivano solo nel break, dove non c'è altro, e la melodia sta un'ottava sotto la scrittura, come una linea di chitarra e non come una voce. A 132 BPM il gallop fa tre note per movimento, cioè sei o sette al secondo: la versione precedente ne faceva dieci, in sedicesimi continui a 150, ed è per questo che sembrava correre invece di camminare. Il tech trance è costruito intorno al 303: il basso corre in sedicesimi (trentadue note per battuta da otto battiti) e il tre contro quattro sta negli accenti, uno ogni tre sedicesimi, quindi il basso non ricade mai due volte sullo stesso punto della cassa. Il filtro è a risonanza alta (Q 13), l'ottava sale nel ritornello, la cassa batte su ogni quarto e la melodia va a gate di sedicesimi. Prima il giro era di tre note per battuta, cioè più lento degli ottavi: fermo, non acido. Il drum and bass prende cassa e rullante dai groove già scritti in `src/dnb.js` e ci mette sopra il tappeto di charleston in sedicesimi, che i groove da soli non hanno: senza quel tappeto il due passi non gira, zoppica. Il sub sta sulle teste e su 2, il riff fa il galoppo in sette appoggi (0, 0,75, 1,5, 2, 2,5, 3,25 e 3,75), così anche il battito che la cassa lascia vuoto ha il suo colpo. Il chiptune torna alle onde quadre, al riff di sedicesimi, all'arpeggio di accordi e alla melodia raddoppiata un'ottava sopra.
Due voci di basso non bastano se il motore ha una sola forma d'onda: `src/audio-kits.js` guadagna sei banchi nuovi per i brani fuori zona, `reggaeton`, `metal`, `acido`, `passi`, `thrash` e `battaglia` (il chiptune usa il `digitale` che c'era già), ognuno con parametri suoi per cassa, rullante, hat, pad, basso e melodia. Il banco dichiara ora anche un `top`, la seconda voce del basso, con onda, taglio, coda, risonanza, inviluppo e drive. `src/audio-engine.js` aggiunge un `Tone.Distortion` sul bus del basso e uno sulla melodia, con wet a zero come valore di serie, quindi i brani che c'erano non cambiano: quando il timbro chiede drive, il segnale passa da lì. La batteria pesca solo dai tamburi del banco (otto pezzi, `DRUM_NOTES`) e i timbri passano a `playChartLevel` come per il brano di apertura, quindi nessun remix inventa un suono che il motore non ha.

Il costo è quello di un modulo in più: `src/ma-remixes.js` sono 26,5 kB di sorgente (7,7 kB compressi) e nessun evento viene costruito all'avvio. Il catalogo chiede solo BPM e durata; i 1934 eventi del reggaeton, i 1827 del power metal, i 2374 del tech trance, i 1976 del drum and bass e i 2018 del chiptune nascono quando qualcuno preme la riga, una volta sola, e restano in memoria. Due chiamate con lo stesso id danno lo stesso identico elenco, perché non c'è un solo numero casuale: `test-ma-remixes.mjs` confronta i due giri carattere per carattere.

Il tema di Grisbino ha una versione sua, e non sta nel gruppo dei remix del mago: è la musica di «Rosso Marte», la prima tappa della zona finale. `src/marte-remix.js` legge le note di «Grisbino's Theme» (le stesse diciassette battute da otto a 90 BPM che suonano in zona 1) e le porta in thrash metal a 184 BPM: sedicesimi stoppati di chitarra con la quinta sui quarti, cassa sul primo e sul terzo, rullante su due e quattro, charleston nel giro e ride nei passaggi. La chitarra suona il riff all'ottava sopra la scrittura (50-60 invece di 38-48) e il basso tiene la nota scritta: è la divisione del mestiere, non un trasporto, e per questo il riff resta riconoscibile mentre il brano intorno cambia. Lo stacco è mezza velocità con accordi tenuti al posto dei sedicesimi, la ripresa raddoppia la cassa in sedicesimi e la melodia un'ottava sotto, e l'ultima battuta chiude con la cassa, un piatto e la coda della chitarra invece di altri sedicesimi. Due passate della forma fanno trentaquattro battute, 272 battiti, 88,7 secondi: una passata sola ne dura 44, cioè meno di metà delle altre tracce dell'OST. Il brano non è un estratto del tema e non è un remix del tema del mago: nel catalogo è la riga della tappa, con il nome della tappa e il titolo del tema e le sue misure, e suona dallo stesso motore delle altre (`playChartLevel`, banco `thrash`). Si ispira dichiaratamente al thrash dei King Gizzard di «Perihelion» e «Mars for the Rich»; le note sono quelle di Tommaso, il resto è una griglia.

L'ultima tappa della campagna chiude il cerchio e suona lo stesso tema, ma da assedio: «La gara di bob», quinta e ultima della zona finale, dove si affronta L'AntiRazzoPupazzo. `src/finale-epic.js` legge le stesse diciassette battute di «Grisbino's Theme» e le mette a 96 BPM, quattro volte più lente del thrash: là il riff era una corsa di sedicesimi, qui è una nota tenuta fino alla successiva, con la quinta sugli appoggi, i timpani su ogni quarto al posto della cassa elettronica, il rullante in levare, il coro di accordi sulle tastiere (ottava, quinta e ottava sopra il pedal del riff) e la melodia scritta che raddoppia un'ottava sotto come una viola. Ventiquattro battute in 8/4: quattro di assalto prima del tema, con la sola percussione, il coro e il violoncello e un rullo di sedicesimi che cresce fino al fill che consegna il brano alla banda; le diciassette del tema; tre di coda. La coda tiene l'accordo di casa, la penultima battuta riporta il rullo e l'ultima è un colpo solo con la chitarra e il basso che lasciano suonare, senza melodia. Sono 192 battiti, 120 secondi: il boss finale può durare, e una tappa che finisce prima sente comunque il tema un'altra volta, perché il trasporto va in loop sulla durata dichiarata. Nei passaggi (`b`, `c`, uscita) la cassa raddoppia in ottavi e il ride sostituisce il charleston, cioè il rullo del tamburo e non una corsa; nello stacco tutto si dirada, la chitarra tiene accordi lunghi e la melodia tace. Il brano usa il banco `battaglia` (timpani gravi, rullante da marcia, pad da coro) e nel catalogo è la riga della tappa: nome della tappa, titolo del tema e misure, come «Rosso Marte».

Il peso è quello di sette moduli e nient'altro: `src/ost.js` sono 13,6 kB di sorgente (4,8 kB compressi), `src/ma-remixes.js` 26,9 kB (7,7 kB compressi), `src/marte-remix.js` 16,6 kB (5,4 kB compressi), `src/finale-epic.js` 15,7 kB (5,0 kB compressi), `src/ost-player.js` 9,2 kB (3,0 kB compressi), `src/ost-visualizer.js` 8,5 kB (3,1 kB compressi) e `src/dnb.js` 4,6 kB (1,9 kB compressi), mentre i brani erano già nel bundle da prima (`src/midi-charts.js` 91,8 kB e `src/zone0-chart.js` 26,9 kB, perché il gioco li suona in partita) e i banchi e il motore arrivano dalle zone (`src/audio-kits.js` 12,8 kB, `src/audio-engine.js` 23,3 kB). Il catalogo importa solo costanti: non costruisce i quattromila eventi dei brani all'avvio, cosa che servirebbe a un pannello che forse nessuno apre. Aperto il pannello, il costo per fotogramma è una lettura da 64 bin e un paio di cento rettangoli su un canvas da 320×180; chiuso, il visualizer non viene nemmeno chiamato.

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

Tre poteri, uno per tipo di minigioco. Il primo si sblocca vincendo una porta di **Duello lampo**, il secondo una di **Rally Sbobba-bombe**, il terzo una di **Volo radente**. Ogni vittoria aggiunge cariche: una ai tier 1-3, due ai tier 4-6, tre dal tier 7, con un tetto di 5 cariche per potere. Le cariche restano nel salvataggio e passano da un livello all'altro.

| Potere | Porta che lo sblocca | Effetto | Durata |
|---|---|---|---|
| Scudo di mozzarella | Duello lampo | assorbe i colpi dei nemici: niente cuori persi e niente spinta | 12 s |
| Colpi illimitati | Rally Sbobba-bombe | i tiri non consumano munizioni e la pastiglia dei colpi mostra `∞` | 15 s |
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

Ogni personaggio ha un cartellino sopra la testa: Grisbino (o l'amico di riserva quando prende il suo posto), gli amici in gabbia, i nemici e i boss. Il nome è sempre visibile; la barra della vita compare per chi ha una vita, quindi Grisbino, i nemici e i boss, mentre gli amici mostrano lo stato `in gabbia` o `libero`. Sul cartellino di Grisbino la barra è la salute della vita in corso, non il conto dei cuori: i cuori stanno nel HUD e nell'angolo, il cartellino dice quanto manca al prossimo cuore perso. I cartellini sono sprite con una texture canvas ridisegnata solo quando cambiano nome, vita o stato, e la tessera non è più rigida a 256×64. I nomi dei nemici arrivano a trentatré caratteri («Il Campione delle Quattro Ganasce») e con una larghezza fissa il testo sfondava il canvas: le lettere esterne venivano tagliate di netto. Ora `plateName()` non accorcia niente sotto i quarantaquattro caratteri, `plateWidthForText()` misura nome e nota con il contesto 2D (`measureText`, con un margine del 6% perché Silkscreen può non essere ancora caricato) e `plateWidthFor()` allarga la tessera fino a `PLATE_MAX_WIDTH` (448). Lo sprite segue la larghezza con `plateScaleFor()` e resta alto uguale, quindi il rapporto 4:1 non si deforma: a nome lungo corrisponde un cartellino più largo, non un nome rimpicciolito. Se anche alla larghezza massima il testo non entra, `plateFontSize()` scende un pixel alla volta fino a `PLATE_MIN_FONT` (16) e solo dopo subentrano i puntini. La misura è iniettata come funzione, così i test la controllano senza browser. La tessera viene ora disegnata a doppia risoluzione (`PLATE_SUPERSAMPLE` in `src/labels.js`): il contesto viene scalato di due, quindi il disegno resta in coordinate logiche ma le lettere hanno il doppio dei texel. In ingrandimento il filtro resta Nearest, per non perdere lo stile PSX; in riduzione la texture usa le mipmap con filtro lineare, così un cartellino lontano non salta intere colonne di lettere e non si riduce a una macchia di quadretti. Il ripiego `THREE.LinearMipmapLinearFilter ?? THREE.LinearFilter ?? THREE.NearestFilter` tiene il gioco acceso anche con un renderer che non espone quei nomi.

I cartellini non usano il depth test, così restano leggibili anche dietro un muro, e spariscono oltre 30-42 unità di distanza o quando si esce dallo stato di gioco. Il boss continua ad avere anche la barra grande in alto al centro: quella mostra la vita del bersaglio attivo, i cartellini servono a orientarsi nel gruppo.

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

In scena la luce si ammorbidisce davvero, non solo sullo schermo: nelle quattro lezioni `main.js` alza l'emisferica a 1,0 e abbassa il sole direzionale a 0,82, quindi ombre larghe e nessun controluce duro. Le altre 55 tappe restano con la loro luce di sempre (0,75 e 1,15).

Il tutto avviene prima della quantizzazione a 31 livelli, quindi la tavolozza resta quella della PS1. L'onda non sposta i vertici e il pulviscolo bianco a soglia alta non c'è: `DREAM_WAVE_VERTEX` è fuori dai materiali, il vertex shader resta solo quello della PS1 con lo snap alla griglia, e l'effetto vive interamente nel framebuffer del post.

I quattro modi (`uDreamMode` da 0 a 3) cambiano il carattere: il sole sta a destra nel cortile e nel giardino, a sinistra nella serra e nel cielo, dove è più largo e più violetto, e la notte è l'unica che riequilibra il calore. Tutto è pilotato da cinque uniform condivisi, `setDreamStyle()` li riempie dalla lezione (`amount` per il fuoco morbido e il calore, `glow` per la luce diffusa e il sole, più modo e tinta) e `setDreamTime()` fa respirare il sole dal loop principale. Fuori dalla zona 0 l'intensità è zero: `dreamLook()` esce alla prima riga, quindi le altre 55 tappe pagano una comparazione.

Il post senza sogno resta in `POST_FRAGMENT_PLAIN`, e `retro.setDreamShader(false)` lo rimette a caldo: se il sogno desse problemi su una macchina, si torna alla scena di prima senza ricaricare la pagina. Nessuna verifica con una GPU vera è stata fatta: i test controllano struttura, uniformi, limiti e agganci, non la resa a schermo.

## Effetto psichedelico di fine livello

Quando compare la conferma di fine livello, il gioco sotto il pannello passa per un effetto di aberrazione cromatica: i canali R e B vengono campionati con uno scostamento radiale che cresce verso i bordi, la coordinata UV riceve un'onda sinusoidale e la tinta ruota nel tempo. L'effetto vive nel post-processing che già applicava dithering e quantizzazione a 32 livelli, quindi non aggiunge un passaggio di rendering: a intensità zero il ramo psichedelico non viene eseguito e il costo resta quello di prima.

L'intensità sale e scende con una dissolvenza di circa 2,4 al secondo, così l'ingresso e l'uscita non sono secchi. Il fondo dell'overlay `#complete` è al 38% di opacità, abbastanza trasparente da vedere lo shader e abbastanza scuro da tenere leggibile il pannello.

## Tetti delle case

I tetti sono a due falde (prisma triangolare) per le piante rettangolari e a padiglione (piramide) per quelle quasi quadrate, non coni ruotati a caso. Entrambi partono da `wallW` × `wallD` e aggiungono una gronda uguale su ogni lato (0,16 unità, 0,14-0,15 negli edifici più grandi), con la base appoggiata esattamente sulla cima dei muri e il colmo lungo l'asse lungo della casa. Gli edifici con una faccia riconoscibile, come casa, magione, scuola e convento, ruotano solo a quarti di giro invece che con un angolo casuale.

La rotazione di 45° sta sul tetto o su un gruppo separato, mai sul prop intero: applicata al gruppo, la casa finisce con la porta su uno spigolo. I test verificano quota della base, gronda in larghezza e profondità, orientamento del colmo e assenza di rotazioni arbitrarie sugli edifici.

## Collider degli edifici e piazzamento dei prop

Ogni edificio chiuso ha un collider vero, registrato in `world.boxes` come le isole, quindi vale per la fisica del giocatore: il gatto non ci passa dentro e una casa non nasconde l'amplificatore. i muri si urtano da tutti e quattro i lati e i tetti restano calpestabili, perché il collider è alto quanto il modello e la faccia superiore è un piano d'appoggio. Sono solidi casa, magione, scuola, convento, monastero, ristorante, libreria, saloon, bar e locale notturno. Alberi, lanterne, cactus, rocce, statue, palchi, camion e il resto restano attraversabili: sono arredi, non muri.

Gli ingombri stanno in `src/props.js`, con un solo elenco usato dal mondo e dai test: larghezza, profondità e altezza in unità di modello, prese dalle misure dei modelli in `models.js` e scalate caso per caso. `propBox()` costruisce il rettangolo a terra, `colliderFor()` lo trasforma in collider e il quarto di giro scambia larghezza e profondità, così la rotazione del modello e quella del collider coincidono sempre. Gli edifici ruotano solo a quarti di giro, anche i landmark del titolo: l'angolo libero resta ai decori piccoli, che non hanno collider.

Il piazzamento dei prop non è casuale. Prima di decorare, `planProps()` calcola dove finiscono amplificatore, trampolini, porta bonus, amici in gabbia, portale, boss e trappole e ne fa altrettante zone riservate. `placeProp()` pesca una posizione, controlla che l'ingombro stia dentro l'isola con 0,6 unità di margine, che non tocchi una zona riservata, che non si sovrapponga a un altro edificio con 0,6 unità di rispetto, e che i decori non finiscano sopra l'anello delle gemme; se non ci sta prova due scale più piccole, altrimenti rinuncia al prop invece di piantarlo fuori dall'isola. Un edificio non viene mai messo su una piattaforma mobile o che crolla, dove resterebbe indietro. Se un edificio copre comunque una gemma, una cassa, un cimelio o un nemico, `clearOfProps()` sposta l'entità verso la faccia libera più vicina, poi verso il centro, e in ultima istanza cerca a griglia il punto libero più vicino sull'isola.

`auditProps()` in `src/props.js` rifà tutti questi controlli su un mondo già costruito e restituisce l'elenco dei problemi. `test-props.mjs` lo esegue su tutti i 59 livelli e su due semi alternativi per i primi diciotto, e poi verifica a parte che il gatto non entri in una casa, che il tetto regga, che l'amplificatore non abbia niente intorno, che i decori non coprano amplificatore, trampolini, porta e portale, e che il margine di gemme non scenda sotto l'obiettivo. Nel sandbox non c'è un browser né una GPU, quindi la resa visiva non è verificata: sono verificati i dati, la geometria e la fisica.

## Accesso da telefono: modalità app e solo PC

Il gioco è un platformer 3D da browser desktop. Da telefono la partita non parte, ma il libro e la colonna sonora sì: `src/boot.js` è l'unico modulo che `index.html` carica, legge user agent, `navigator.userAgentData.platform` e `navigator.maxTouchPoints`, e su Android o iOS non importa `./main.js`, quindi renderer WebGL, texture, mondo e loop di gioco non vengono costruiti. Al suo posto importa `./mobile.js`. Su PC il boot importa `main.js` come prima.

Il controllo sta fuori da `main.js` perché quel file costruisce il renderer appena viene valutato: caricarlo per poi nasconderlo avrebbe comunque scaricato tutto il gioco e occupato la GPU del telefono. La regola vive in `src/mobile-gate.js` ed è pura, con user agent, punti di contatto e piattaforma passati come argomenti. `isMobileOs()` riconosce Android, iPhone, iPad, iPod, Windows Phone, BlackBerry e Opera Mini, tratta come iPadOS il Mac con più di un punto di contatto che non sia un browser iOS dichiarato, e lascia fuori i PC con schermo tattile: un portatile touch con tastiera e mouse deve poter giocare.

Su telefono la pagina non sparisce, cambia mestiere. La classe `mobile-gate` su `<html>` spegne menu, pulsante Gioca, card della mappa, raccolte, console dei codici, canvas, HUD e dialoghi; restano `#mobile-gate`, `#library` e `#ost`, cioè la scheda e i due pannelli che non hanno bisogno del 3D. La scheda è un manifesto e non un manuale: marchio, il titolo «Gioco non disponibile su mobile», la riga «Serve un computer.», l'indirizzo `toctocduck.github.io/grisbino-3d` da aprire sul PC e tre inviti: «Il libro», «OST con il player» e il collegamento alle due introduzioni.

`src/mobile.js` (8,1 kB di sorgente, 3,1 kB compressi) monta quei due pannelli riusando la UI del gioco: `new UI()` non tocca il WebGL, quindi il tomo e l'OST funzionano senza renderer. Il libro si apre con `ui.openLibrary(book.readableProgress())`: senza partita non c'è niente da sbloccare, quindi `readableProgress()` in `src/book.js` segna tutte le tappe come finite e i 146 capitoli e i cinque epiloghi sono leggibili subito, invece di mostrare la pagina d'attesa. Il testo resta fuori dal primo caricamento: `book.js` e `book-viewer.js` arrivano con un `import()` dinamico al clic su «Il libro».

L'OST ha il suo player completo, lo stesso di `main.js`: `createOstPlayer` con i cinque modi di ripetizione, un giro per traccia e il passaggio alla successiva a taglio netto. Nel gioco il tempo lo porta il loop principale; qui non c'è, quindi `mobile.js` accende un `requestAnimationFrame` solo mentre il pannello è aperto e lo spegne alla chiusura, con il passo limitato a un decimo di secondo perché una scheda tornata in primo piano non bruci ripetizioni. Le tracce suonano per la stessa strada del gioco (`ostPlaySpec`, poi tema della home, remix, brani trascritti o griglie procedurali): Tone.js si carica da CDN, e senza rete il pannello lo dice invece di restare muto. Il visualizer sul telefono non c'è. Sullo schermo da computer occupa una colonna intera, ma da telefono lo stesso blocco, alto 16:9, mangiava metà pannello e lasciava l'elenco in una finestrella con lo scorrimento interno: `mobile.js` non importa `ost-visualizer.js`, non chiede lo spettro e non chiama `paintOst`, e `ui.openOst(handlers, { visualizer: false })` salta anche la costruzione del canvas. Il CSS nasconde `html.mobile-gate .ost-vis-wrap`, che altrimenti resterebbe un rettangolo nero, e toglie il `max-height` all'elenco: sul telefono si scorre la pagina, non due contenitori uno dentro l'altro. Su iOS il contesto audio si sblocca solo dentro un gesto: `audioBridge.warmUp()` e `resume()` partono dal clic sulla traccia, prima delle attese.

La scheda per telefono è scritta per chi gioca e non per chi sviluppa: nessun requisito tecnico, nessuna strada da scaricare. Le informazioni da sviluppatore restano in questo README e nei workflow. `test-mobile.mjs` controlla il testo della scheda e rifiuta le parole `WebGL`, `Actions`, `repository`, `APK`, `GitHub`, `three.js` e `?app=1` dentro il blocco `#mobile-gate`, così una modifica futura non le fa rientrare per distrazione; lo stesso test monta `mobile.js` su un DOM finto e verifica che «Il libro» apra il tomo, che «OST con il player» costruisca una riga per traccia con i cinque modi, e che chiudere riporti la scheda senza far partire niente da solo. Il pannello è scuro con cornice gialla e scanline, il marchio respira con `gate-bob` e l'animazione si spegne sotto `prefers-reduced-motion`; i comandi per esteso sono usciti da qui, stanno nel riepilogo della pausa e nella guida del menu desktop.

Il prezzo di questa scelta è dichiarato: i due pannelli riusano `src/ui.js`, che importa anche il visore dei modelli in `src/panel-viewer.js`, quindi il telefono scarica un bundle UI più grande di quello che serve al libro e alla musica. Non è misurato qui, perché nel sandbox `three` è uno stub e la build non gira: la dimensione vera la dice solo `npm run build` su GitHub Actions. La strada alternativa, duplicare il pannello dell'OST in un modulo leggero, è stata scartata: due copie della stessa lista e dello stesso trasporto divergono, e i test coprono solo quella usata dal gioco.

Chi forza il "sito desktop" dal browser di Android vede partire il gioco senza pad touch: la pagina è desktop, i comandi touch non esistono più, quindi resta ingiocabile. È il prezzo dichiarato di non mantenere due interfacce.

### Modalità app: `?app=1`

L'unica strada per giocare da telefono è l'APK, e passa da un parametro. `src/app-mode.js` legge `app` dalla query string e lo accetta solo con i valori `1`, `touch`, `true` o senza valore; `?app=0` e `?app=web` restano spenti. Con il parametro attivo `src/boot.js` salta il blocco da telefono, `src/device.js` espone `appMode` e `touchUi` a `true`, `main.js` mette la classe `touch-ui` su `<html>` e il pad touch di `index.html` compare. Senza il parametro non cambia niente rispetto al sito da PC: la classe non arriva mai, il pad resta `display: none` e chi apre la pagina da Android o iOS vede il manifesto.

Il pad è quello che il CSS teneva già pronto: levetta analogica `#gameboy-joystick` con `.joystick-ring` e `#joystick-knob`, e quattro pulsanti `.gameboy-key[data-code]` che portano gli stessi codici della tastiera, cioè `Space`, `KeyE`, `ShiftLeft`, `KeyQ`, più `Escape` e `KeyM` per START e SELECT. `src/input.js` non sa che esiste un telefono: riceve quei codici in `touchKeys`, aggiunge `virtualMove` della levetta al movimento e lascia lo swipe sul canvas alla camera. I pulsanti sono etichettati SALTO, ATTACCA, TURBO, COLPO: il tiro è il colpo del personaggio, non una fetta. In modalità app `commandGroups()` mette il gruppo `COMMANDS.touch` in cima alla pausa, così chi gioca col pollice legge i comandi giusti.

`#touch-controls` sta a `z-index: 4`: sotto ogni pannello, quindi i menu lo coprono invece di lasciarlo sopra i pulsanti, e sopra il canvas. Il contenitore ha `pointer-events: none`, così i tocchi fuori dai comandi arrivano alla camera.

Il pad resta nel repository e non sul sito, quindi nessuno lo vede da browser desktop: per toglierlo del tutto basta togliere il parametro a `src/app-mode.js`, o cancellare il blocco `#touch-controls` e la regola `html.touch-ui`.

## Tablet

La classe `tablet-device` e il suo layout (controlli e HUD più grandi, dialoghi adattati, minigiochi con pannello centrale in landscape) si vedono solo in modalità app: da tablet il sito ferma la pagina come su un telefono. La detection non si basa solo sulla larghezza, così un telefono in landscape non viene trattato come tablet.

## Controller e compatibilità

Il polling usa `navigator.getGamepads()` a ogni frame, deadzone radiale 0,18 e edge detection dei pulsanti. Il menu mostra se l'API è assente, disponibile o se un controller è connesso. Se l'API manca, resta la tastiera.

Lo stick destro non è un ripiego del mouse: entra nello stesso canale della camera, con gli stessi segni e lo stesso look libero. `stickLook()` in `src/input.js` converte la deflessione degli assi 2 e 3 in rad/s, con risposta quadratica: metà leva vale un quarto della velocità, quindi al centro si punta con precisione e a fondo corsa si fa un giro completo in circa un secondo e un quarto (`GAMEPAD_LOOK_YAW` 5 rad/s di imbardata, `GAMEPAD_LOOK_PITCH` 2,2 rad/s di inclinazione). Il risultato finisce in `input.yaw` e `input.pitch`, le stesse variabili che riempie il mouse e che `endFrame()` azzera a fine frame, quindi `updateCamera()` non sa nemmeno quale periferica ha girato la visuale. Usare la levetta accende `freeMouseLook` come il mouse: la camera tiene l'angolo scelto e non torna da sola dietro al personaggio quando corri, mentre prima il riallineamento assistito se la riprendeva dopo 2,2 secondi e sembrava che la levetta non funzionasse. La deadzone è applicata per asse, quindi uno stick usurato che resta a riposo appena fuori centro non muove la camera. Prima l'imbardata era 2,2 rad/s e l'inclinazione 1,5 rad/s, senza curva.

- [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API) dichiara la Gamepad API ampiamente disponibile, con possibili differenze nelle singole funzionalità, e raccomanda il polling a ogni frame.
- [WebKit](https://webkit.org/blog/7477/new-web-features-in-safari-10-1/) documenta il supporto da Safari 10.1 su macOS e iOS 10.3, con controller MFi su iOS. Questo non certifica ogni combinazione di iPadOS, browser e controller.
- I [dati MDN browser-compat-data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json) segnano `webview_android` come mirror di Chrome per `navigator.getGamepads()`. La versione effettiva della WebView, il produttore del dispositivo e il controller contano comunque: il wrapper non ha un driver nativo di riserva.

Sono supportati gli indici della mappatura standard, non layout proprietari non rimappati dal browser. Non è presente una schermata di riassegnazione. I test usano controller mock; resta da verificare hardware reale su browser e WebView.

## Safari e wrapper Android

Il rilevamento delle capacità di Safari (`navigator.maxTouchPoints`, viewport dinamico, safe-area, `webkitAudioContext`, ripresa dell'audio dopo un gesto) serve alla build APK; sul sito da iOS arrivano la scheda con il libro e l'OST, non i controlli del gioco. L'OST è il punto delicato: Safari non fa partire un `AudioContext` fuori da un gesto, quindi il motore si scalda e si sblocca sul clic della traccia. Se Tone.js non arriva dalla CDN il pannello lo scrive sotto i comandi e il resto della pagina resta usabile; non c'è la musica di riserva del gioco, perché sul telefono non esiste nessun livello da sonorizzare. Il render target a bassa risoluzione riduce il costo del 3D, ma non sostituisce un benchmark: la resa sui dispositivi reali resta da verificare.

Il wrapper nativo vive sul branch `versione-android`, in `android-wrapper/`, e apre `https://toctocduck.github.io/grisbino-3d/?app=1`: così la WebView di Android trova il gioco invece del manifesto, e siccome il gioco non è dentro l'APK ogni modifica pubblicata su `main` arriva alla riapertura senza ricompilare. Il workflow `.github/workflows/android-apk.yml` compila un APK debug al push su quel branch (percorsi `android-wrapper/**`) e lo pubblica come artifact Actions. Richiede Android 6.0 o successivo e Android System WebView. I salvataggi del wrapper sono separati da quelli del browser.

Nemici diversi hanno punti deboli diversi: alcuni cedono solo al TURBO degli stivali, altri solo al Colpo di basso, e il gioco lo ricorda con un suggerimento la prima volta. Anche il colpo posteriore della puzzetta usa la debolezza TURBO: non ferisce quindi i nemici che cedono soltanto al Colpo di basso. Il contatto frontale durante lo scatto resta attivo.

## Morte per danno, sette vite e amici di riserva

Grisbino è un gatto, quindi ha **sette vite per tappa**, non tre e non cinque. Ogni tappa riparte con i cuori pieni della specie: chi ha chiuso la tappa prima con due cuori ricomincia da sette, perché una tappa che parte con due cuori sembra un gatto con due vite. Dentro la tappa un salto nel vuoto costa una vita intera, mentre un colpo di nemico costa un punto della barra. Il massimo è fisso: `progress.maxHearts` resta nel salvataggio solo per compatibilità e `normalizeProgress()` lo riporta sempre a 7, perché nessun minigioco e nessun codice lo alzano. Le regole stanno in `src/avatar.js`: `CAT_LIVES` vale 7, `FRIEND_LIVES` vale 3, `GRISBINO_LIVES` porta lo stesso numero e `livesFor()` è l'unica funzione che traduce un nome in una dotazione.

### Vite e barra della salute

Sono due cose diverse: `hp`/`hpMax` sono i cuori, cioè le vite (sette per Grisbino, tre per un amico), e `health`/`healthMax` sono la salute della vita in corso, con `LIFE_HEALTH = 3` esportata da `src/player.js`. Tenuti separati, i cuori dicono quante vite restano e la barra dice quanto manca alla prossima. La regola è una sola e vale per tutti, giocatore e CPU: una barra della salute intera vale un cuore. Nessun colpo toglie una vita, per quanti siano i nemici addosso; la vita scende solo quando la barra si svuota, e infatti Grisbino regge `7 × 3 = 21` colpi per tappa, non sette. `hurt()` toglie un punto di `health` e nient'altro; quando `health` arriva a zero scatta `loseLife()`, che scala un cuore, riempie di nuovo la barra e lascia il personaggio in campo: si può essere feriti tre volte nella stessa vita, e si può vedere la barra vuota con i cuori ancora pieni. Con l'ultimo cuore la barra resta vuota e la morte la gestisce `main.js` (`handleDeath()` in zona, `wavesHeroDown()` nell'arena), che cambia avatar o apre il GAME OVER. La caduta nel vuoto chiama `loseLife()` direttamente, perché una fossa costa una vita intera. Checkpoint, pranzo del Gattone, `frateivan` e il refill ricaricano solo la barra con `heal()`, senza restituire vite; a ogni tappa e a ogni cambio avatar la barra riparte piena. Il flag `lifeLost` si consuma con `consumeLifeLost()` e `announceLifeLost()` in `main.js` mostra al massimo un avviso per vita persa, solo se restano cuori. Nel HUD `_setHearts()` disegna i cuori e `_setHealth()` le tacche della barra con i toni `good`, `warn`, `bad` e `empty`; i due contenitori sono separati nel DOM, quindi le due informazioni non si confondono.

### Specie: gatti, amici, robot

Le vite dipendono dalla specie, non dal personaggio. `CATS` raccoglie i tre gatti del cast (Grisbino, Brisé, Paolone) e vale `CAT_LIVES = 7`; tutti gli altri amici valgono `FRIEND_LIVES = 3`; `ROBOTS` contiene ChatGippitì, che ha una vita sola ma non la spende subendo colpi. `livesFor()`, `isCat()` e `isRobot()` sono le sole porte d'ingresso alla regola, e `deathOutcome()` restituisce anche `hearts` della specie di chi subentra, quindi un gatto in panchina entra con sette cuori e un amico normale con tre. `Player.applySpecies(nome, cuori)` in `src/player.js` allinea `hpMax`, `hp`, `healthMax` e i campi del robot a ogni tappa e a ogni cambio avatar. `startLevel()` in `src/main.js` lo chiama con `nextLevelLives()`: dotazione piena della specie all'ingresso in zona, poi le vite rimaste più una, sempre dentro il tetto della specie. Il trasporto delle vite è esplicito in `g.zoneLives`, con la sua funzione pura di riferimento.

I gatti non sono tutti uguali. La barra di una vita vale tre punti per Grisbino, che è il gatto di partenza, e **due per Brisé e Paolone**: `healthFor()` in `src/avatar.js` decide, e `Player.applySpecies()` la usa. Con due punti un colpo di nemico toglie mezza vita (`hurt()` arrotonda a uno) e un colpo di boss (`BOSS_HIT_POWER = 2`) toglie la vita intera; gli amici non gatti restano a tre punti. Sette vite fragili valgono meno di sette vite solide: è il motivo per cui il gatto di riserva non è un rimpiazzo gratuito del protagonista.

Il robot al posto dei cuori ha una barra di carica: `ROBOT_CHARGE = 3` tacche, tante quanti i punti di una barra della salute, perché anche la sua barra intera vale un cuore, cioè la sua unica vita; `ROBOT_STALL = 5` secondi è la pausa. I colpi non lo feriscono e non lo spingono, ma consumano carica: ogni attacco subito toglie una tacca, con 1,2 secondi di invulnerabilità fra un colpo e l'altro per non svuotare la batteria in un frame. A carica zero il robot si spegne e resta fermo cinque secondi: `_stallStep()` lascia gravità e collisioni e toglie l'input, quindi non cammina, non salta e non plana, poi la batteria torna al massimo e riparte. `loseLife()` per lui non scala niente, mette `hp` a zero, che è già la condizione di stallo: non esiste un modo per ucciderlo con i colpi. L'unica morte è il vuoto, dove `loseLife()` lo toglie dalla zona senza respawn, come un amico caduto, perché la sua vita è una. Checkpoint, `heal()` e pranzo del Gattone azzerano anche lo stallo.

Anche i compagni CPU usano la barra: `Ally` tiene `health`/`healthMax` come il giocatore, quindi un contatto con un mostro toglie un punto, un cuore cade ogni tre punti e la barra riparte piena sulla vita nuova (`loseHeart()`), mentre `down()` scatta solo a cuori esauriti. Prima il contatto costava un cuore secco; ora costa una tacca, e un amico da tre cuori regge nove contatti invece di tre.

Nel HUD `_setHearts()` riceve `robot` e svuota i cuori, mentre `_setCharge()` disegna l'icona della batteria accanto alla barra, la barra continua e la percentuale. La ricarica va nel verso di un telefono: spento, il rapporto è `(stallMax - stall) / stallMax`, quindi la percentuale sale da 0 a 100 per cento mentre il tempo passa, e barra e livello dell'icona si riempiono insieme. I secondi che mancano restano nel titolo e nell'etichetta accessibile, «Ricarica: 42 per cento, 3 secondi al pieno»; acceso, la percentuale è la carica che ha, con l'etichetta «Carica: 67 per cento, 2 su 3». L'icona è `hudIcon('battery')`, un guscio con il livello interno `.battery-level` largo quanto la carica, e prende il colore dello stato come la barra. Il cartellino sopra il personaggio legge `health`/`healthMax`, che per il robot sono la carica, quindi sopra ChatGippitì si vede la batteria e non i cuori. Nell'arena `Ally` in `src/allies.js` applica la stessa regola ai compagni CPU: un robot colpito perde carica e si blocca cinque secondi invece di andare ko, e il suo `hpMax` resta uno.

Quando le sette vite finiscono, il comando passa a un amico liberato **in questa zona** ancora in piedi, che entra con le vite della sua specie, la sua arma e il deltaplano. La fila scende soltanto: prima l'ultimo liberato, poi il penultimo, e il gatto non torna più. Un amico caduto esce dalla fila per il resto della zona; se resta in piedi alla fine della tappa, alla tappa dopo è di nuovo arruolabile, perché non è morto. Il passaggio è gestito da `deathOutcome()` e `pickReserve()`, e `main.js` ricostruisce `g.usedAvatars` dai caduti della zona a ogni ingresso.

Quando cade anche l'ultimo amico non resta nessuno: compare la schermata GAME OVER!, con la zona, la tappa appena persa, gli amici caduti, quelli ancora in gabbia e la tappa da cui si riparte. I pulsanti sono due, «Ricomincia la zona» e «Torna al menu», e nessuno dei due è un «Riprova» sulla singola tappa: la zona ricomincia dalla sua prima tappa, con sette vite piene e la panchina vuota, perché i prigionieri tornano in gabbia. Il salvataggio non viene toccato: la raccolta, gli stivali, i cimeli e i record dei livelli restano. La schermata è `#gameover` in `index.html`, disegnata da `renderGameOver(stats, onRestart, onMenu)` in `src/ui.js` e aperta da `gameOver()` in `src/main.js`, che mette il gioco in stato `gameover`, ferma la musica e nasconde HUD e suggerimento. `restartZone()` trova la prima tappa con `zoneFirstLevelIndex()` e la avvia con `force: true`, così il blocco delle tappe non blocca il riavvio.

Gli amici sono della zona, non della tappa, e una zona sono le cinque tappe di un blocco. La panchina si riempie liberando le gabbie della zona: `zoneFriendNames()` in `src/avatar.js` raccoglie i prigionieri del blocco, `zonePool()` tiene solo quelli liberati davvero, e `g.zoneFreed` cresce a ogni gabbia aperta e si azzera quando la zona riparte. Al primo livello Grisbino entra quindi senza nessuno in panchina, anche se il salvataggio ricorda trenta amici liberati in altre regioni: la raccolta resta intatta e mostra tutti, la panchina no. Chi arriva da fuori non prende il posto del gatto, e questo toglie il paracadute che rendeva la morte quasi impossibile. Il codice «gattabuia» svela i compagni della zona corrente, non quelli del resto del gioco.

La raccolta non c'entra con i ko: gli amici liberati restano sbloccati e visibili anche se sono caduti in campo, e chi non è mai stato liberato resta al buio. Il conto dei caduti vive nella sessione di gioco, non nel salvataggio: entrando in una zona nuova, o ripartendo dalla prima tappa dopo un game over, la panchina si rifà vuota. La caduta nel vuoto costa una vita e riporta al checkpoint con lo stesso personaggio, anche se era l'ultima vita: lì si passa al compagno, come per un colpo subito. `deathOutcome()` decide chi entra, `zoneEntry()` decide quando la dotazione si azzera e `handleDeath()` in `src/main.js` registra il caduto prima di cercare il sostituto.

Chi in quel momento è ancora rinchiuso in gabbia nella tappa non è una riserva valida, anche se risulta liberato in una partita precedente: liberare un prigioniero con sé stesso sarebbe un cortocircuito logico. `handleDeath()` passa a `deathOutcome()` l'elenco dei nomi non ancora liberati nella scena, e la scelta li salta; se il pool resta vuoto la partita si chiude. Appena la gabbia si apre, il nome esce dall'elenco e l'amico torna selezionabile.

## Gli attacchi dei boss, tipo per tipo

Ogni tipo di boss ha il suo repertorio, e il repertorio è un dato, non un ramo di codice: `src/boss-attacks.js` elenca le mosse, `Boss` in `src/entities.js` le esegue.

Le mosse sono otto primitive, scelte guardando i boss di Kirby e Wario Land, dove il colpo si legge dal disegno prima ancora che dal nome: `swing` (arma in mano, arco frontale), `dash` (scatto con danno a contatto), `jump` (salto sul giocatore e onda all'atterraggio), `ring` (onda circolare che si allarga), `volley` (ventaglio di proiettili), `lob` (proiettile ad arco con gravità), `ground` (pericoli a terra lenti, che si vedono arrivare) e `burst` (proiettili in tutte le direzioni, senza mira).

Ogni attacco ha tre tempi: posa (`windup`), colpo (`active`), recupero (`recover`). La posa è sempre di almeno un quarto di secondo e annuncia la mossa: la barra del boss scrive il nome dell'attacco in arrivo, l'arma si alza, e solo dopo il colpo parte. Il ciclo delle mosse è fisso, quindi si impara: la guardia mena il manganello, poi sfolla, poi scrive un verbale; il coccodrillo carica e salta; la sindaca lancia la Megawammer, la borsetta e la delibera; il neo-bigotto amplifica l'anatema; il cultista spara l'onda 5G e l'interferenza; il barbalbero fa uscire radici dal terreno; il preside fa l'appello dove sei; la mantide mena la falce; il Magnate paga in monete e razzi; il Topo-Ragno tira tele; il detective acceca con la lente. Chi non ha un repertorio proprio, cioè i tipi non previsti, ricade su salto e onda, come il vecchio boss generico.

Le armi in mano sono modelli veri (`buildWeaponProp()` in `src/models.js`: manganello, righello, megafono, borsetta, falce, lente, ramo, ragnatela, moneta), quindi un boss si riconosce anche da fermo. Il boss è invulnerabile solo mentre è in aria o durante la posa, mai nel recupero: la finestra buona per attaccare è dopo il colpo, non durante. L'onda circolare si schiva saltando, gli scatti e le traiettorie si schivano di lato, i pericoli a terra si leggono perché crescono e diventano rossi prima di esplodere. I proiettili e i pericoli vivono in `g.shots`, aggiornati e ripuliti insieme a gemme e nemici.

## Quanto pesa un boss e quanto si muove

Un nemico comune che ti tocca toglie un punto di salute. Un attacco di boss ne toglie due: `player.hurt(fromX, fromZ, amount = 1)` in `src/player.js` accetta ora il peso del colpo, lo riduce a intero con `Math.max(1, Math.floor(Number(amount) || 1))` e scala la barra di quel tanto. La barra vale tre punti (`LIFE_HEALTH`), quindi un attacco di boss porta via due terzi invece di un terzo: due colpi pieni e la vita è persa, non tre. Il peso è una costante sola, `BOSS_HIT_POWER = 2` in `src/entities.js`, usata da manganello, carica, onda circolare, proiettili e pericoli a terra. Resta a un punto il solo contatto corpo del boss, quello che succede quando gli passi addosso senza che abbia annunciato niente: pagare due punti per un errore di passaggio non annunciato sarebbe una punizione senza avviso. Un colpo che svuota la barra non porta via più di una vita, anche se pesa più della barra intera.

Il boss si muove anche quando non attacca. L'inseguimento ha una distanza di ingaggio, `BOSS_PREFERRED_RANGE = 3`: oltre quattro unità avanza, sotto due arretra, in mezzo gira intorno al giocatore con `BOSS_STRAFE = 0.55` e inverte il verso ogni 1,5-2,8 secondi, così non finisce nell'angolo a spingere contro il muro. La posa (`windup`) non è un fermo immagine: avanza a 0,8 del passo per manganello, carica e salto (i colpi che si danno di persona) e a 0,4 per gli altri, restando puntata sul giocatore fino all'ultimo istante. Il recupero (`recover`) è anche il momento del riposizionamento: esce di lato e arretra, invece di restare davanti come un bersaglio fermo. Il manganello, durante il colpo, porta il peso in avanti a 2,4 unità al secondo: chi resta sul bordo dell'arco non è al sicuro solo perché il boss non si sposta. Il respiro fra due attacchi è di 1,4 secondi (`BOSS_REST`). Le costanti sono tutte nello stesso blocco in cima a `Boss`, e i test le usano per congelare i movimenti quando vogliono isolare il colpo.

Quello che i test provano senza GPU è la meccanica, non la sensazione: `test-boss-attacks.mjs` fa girare ogni boss con un giocatore finto e verifica che ogni tipo di attacco arrivi davvero, che il manganello si alzi e cali, che i pericoli a terra si spengano, che l'invulnerabilità duri solo la posa e che ogni boss del gioco abbia il repertorio del suo tipo invece di quello di riserva. Sul peso, il giocatore finto registra quanto gli viene passato: un attacco deve passare 2, il contatto corpo 1, anche per la carica del coccodrillo. Sulla mobilità, il boss viene fatto girare dieci secondi e si misura quanto si sposta in ciascuno stato: in inseguimento, in posa e in recupero deve muoversi, e da otto unità deve avvicinarsi senza incollarsi. `test-damage.mjs` controlla il peso del colpo su un giocatore vero, compresi i casi storti: un valore non numerico o zero vale un punto, un colpo più grosso della barra toglie una vita sola. La difficoltà a schermo, i tempi veri e la leggibilità a 272 pixel restano da guardare giocando.

## Corpi che non si sovrappongono

Ogni personaggio occupa un cerchio sul piano e i cerchi si respingono: due nemici nella stessa cella non si sommano in un mostro solo e il giocatore non li attraversa come aria. La matematica sta in `src/colliders.js`: `bodyRadius()` ricava il raggio dalla scala del modello (0,42 per un nemico, 0,84 per un boss grande il doppio), `pairPush()` calcola la spinta di una coppia e `crowdMove()` fa un giro su tutto il gruppo. `settleCrowd()` in `src/main.js` costruisce il gruppo con nemici, boss e compagni CPU, aggiunge il giocatore come cerchio fermo (peso 0) e riporta le posizioni corrette.

Tre scelte evitano i guai classici. La separazione vale `CROWD_GAP = 0,92` della somma dei raggi, quindi resta sotto la soglia di danno da contatto (0,95 della scala): un nemico addosso continua a fare male invece di essere respinto a mezz'aria. Lo spostamento per fotogramma è limitato a `CROWD_STEP = 0,35`, così nessuno viene teletrasportato dentro un muro, e il terreno ha l'ultima parola: se la posizione corretta non ha suolo o è bloccata, la spinta si salta. Due corpi con più di `CROWD_HEIGHT = 1,4` di dislivello si ignorano, quindi un nemico al piano di sopra non spinge chi sta sotto. Il boss pesa meno degli altri (0,45 contro 1) e si muove con `moveTo()`, quindi resta dentro l'arena anche quando lo si spinge.

## ChatGippitì in ricarica non è un bersaglio

Un robot a batteria zero non è morto, è fermo: `Player.stall()` accende `untargetable` e memorizza `stallPos`, e `hurt()` rifiuta ogni colpo mentre il flag è alto, da qualunque parte arrivi: contatto, manganello, onda, proiettile, pericolo a terra. I nemici leggono lo stesso flag e tornano a gironzolare, il boss annulla la posa e aspetta, e i cinque secondi di `ROBOT_STALL` non si passano sotto una gragnuola di colpi.

Il ritorno non è automatico alla fine della ricarica: `_checkUntargetable()` toglie il flag solo a batteria piena **e** a più di 0,9 unità dal punto in cui il robot si era spento. Chi resta immobile dov'era non viene individuato, come chiesto: si riparte quando ci si muove davvero, non quando il cronometro arriva a zero. Il boss in attesa non accumula il riposo, quindi al ritorno del bersaglio non parte con il colpo già caricato.

## Nomi dei boss di tappa

I quattro boss non finali di ogni zona hanno ognuno il proprio nome, scelto deadpan o grottesco: Sergio la Guardia Semplice, il Buttafuori in Ferie, Mirella del Reparto Coccodrilli, il Panettone Traditore, la Cintura Vuota, il Drone che Chiede Permesso. La tabella è `BOSS_NAMES` in `src/levels.js`, indicizzata per blocco e tappa; i nomi del libro restano dove esistono davvero (`Il preside`, `La mantide col rossetto`, i boss finali di zona, il Fantasma del Natale glassato) e le tappe con boss fisso non vengono toccate. La battuta del versus di `band-1` cita il nome. Il libro non è consultabile da qui: la verifica è stata fatta su `LORE.md`, che è l'unica fonte del Ciclo di Grisbino presente nel repository.

## Camera agganciata per la croce direzionale

La camera si inclina con il mouse o con lo stick destro, e chi gioca con una croce direzionale non ha altrimenti modo di girarsi: resta la visuale dell'ingresso e per guardare un boss bisogna camminargli intorno di lato. La pausa offre `Camera agganciata`: accesa, la base della telecamera insegue la faccia del personaggio a ogni fotogramma, anche da fermo, e la visuale resta sempre alle spalle. Si preme la direzione in cui sta il bersaglio sullo schermo, si cammina, e la camera si rimette dietro mentre si va: il boss che era di lato finisce davanti.

Il punto delicato è l'input, non la camera. Se la direzione premuta restasse relativa alla camera mentre la camera gira, il movimento inseguirebbe la visuale che insegue il movimento: il personaggio curverebbe fino a girare in tondo su un cerchio di pochi metri. Per questo `StickyAim` in `src/camera-sticky.js` aggancia l'input all'imbardata della camera nel momento in cui la croce cambia gli ottavi di giro e lo tiene fermo finché non cambia: si cammina dritti, la camera raggiunge le spalle, e la direzione premuta vale come «avanti» appena si ripreme. `main.js` chiama `movementYaw()` per il passo del giocatore e passa `cameraSticky.on` come ultimo argomento di `cameraRig.update()`.

Le scelte, dichiarate perché sono scelte e non conseguenze:

- La camera insegue con `stickSpeed` 7 e la posizione resta smorzata: il passaggio da libera ad agganciata è una giravolta breve, non uno scatto.
- L'imbardata manuale non esiste in questa modalità: mouse e stick destro non scostano più la camera, altrimenti combatterebbero con l'inseguimento. L'inclinazione resta, perché la croce non la usa.
- Il giocatore non viene mai spostato: la croce cambia direzione al cambio di settore, quindi per una curva continua si lascia e si ripreme (o si tiene premuto l'ottavo diagonale). È il prezzo per non avere il cerchio continuo.
- La preferenza sta in `localStorage` sotto `grisbino3d:camera`, chiave separata dal salvataggio della partita: una nuova partita non spegne l'impostazione, e senza storage la camera resta spenta come prima.
- Con il controller si arriva al pulsante con il D-pad e si conferma con A: la pausa era già navigabile da tastiera e pad con `ui.focusStep()` e `ui.activateFocus()`, quindi l'interruttore non richiede un canale nuovo.

Il limite noto: la telecamera non ha occlusioni e non evita i muri nemmeno da agganciata. Con la croce in un vicolo la camera può finire dentro una casa, come già succedeva inclinandola a mano.

L'etichetta dice a chi serve la modalità, perché chi gioca con mouse e stick destro non avrebbe motivo di accenderla: la riga in grassetto è `Camera agganciata, per frecce e croce del controller` e sotto c'è una nota più piccola, in minuscolo, che spiega il comportamento (`La visuale resta dietro al personaggio e le direzioni lo fanno girare. Togli la spunta per la camera libera, che si inclina con il mouse o con lo stick destro.`). Titolo e nota sono separati perché il maiuscolo in grassetto di `.pause-check` renderebbe il blocco un muro di testo: il titolo tiene il maiuscolo, la nota passa a 10 px, peso normale e interlinea 1,4. Stessa precisazione nel messaggio che compare accendendo la casella (`main.js`, `accesa: le direzioni girano il personaggio e la visuale gli resta dietro`) e nella riga del tasto `C` in `src/commands.js`.

## Natura degli amici e affinità con i nemici

Ogni amico ha una natura, e ogni natura è forte contro due o tre tipi di nemico: Alex, ChatGippitì e Marie Antoine sono tecnologia e valgono doppio contro droni e cultisti del 5G; Stefano ed Elena sono indagine e raddoppiano contro detective e sindache; Bepi ed Eustachio sono acqua, quindi coccodrilli e ragni; Luca, Didino, Jacopo, Alexa e Sbobburza sono bosco, contro alberi e rapajoe. La tabella completa sta in `src/affinity.js` (`NATURES`, `FRIEND_NATURES`), con le etichette leggibili dei sedici tipi di nemico. Il moltiplicatore è intero perché i cuori dei nemici sono interi: 2 significa due punti per colpo, quindi un boss da sette cuori cade in quattro colpi invece di sette. `Enemy.hit()` in `src/entities.js` accetta un terzo argomento `power`, e `weaponStrike()` in `src/main.js` lo calcola con `affinityMultiplier(player.avatar, enemy.def?.kind)`: Grisbino, che non è un amico, colpisce sempre con uno. La stessa regola vale per i compagni CPU in `src/allies.js`, che scelgono anche l'approccio giusto (basso o TURBO) in base alla debolezza del bersaglio. La natura si legge nella scheda della raccolta (`renderCodex()`) e nel messaggio del cambio avatar, e il pannello delle ondate la mostra accanto a ogni amico per aiutare la scelta della squadra.

## Modalità a ondate: «GRISBINO CI HAI ROTTO IL C4220!»

A partita finita, cioè con tutte le tappe della storia completate, il menu accende il pulsante «Ondate». Il nome completo della modalità è il suo sottotitolo: Grisbino ha rotto il C4220 e le ondate non finiscono più. L'arena è un piano unico di 68 unità diviso in quattro quadranti a cunicoli, collegati a anello da tre cancelli: ogni labirinto 5×5 è scavato in profondità con un seme fisso, quindi i corridoi sono sempre gli stessi e si possono imparare. Ogni tre ondate si apre una zona in più, fino a quattro: `updateWaveGates()` in `src/world.js` rende solido o attraversabile il cancello, e il muro della zona chiusa resta un muro vero, non una decorazione. I nemici delle ondate girano al largo dai muri grazie a `blockedAt()`, che il resto del gioco non usa.

Le regole sono in `src/waves.js`, tutte pure e testabili: l'ondata 1 ha quattro nemici, poi tre in più a ogni giro (7, 10, 13...), con un massimo di sette in scena alla volta e una difficoltà che sale ogni quattro ondate. La squadra si sceglie nel pannello, fino a quattro amici fra quelli liberati nella partita, e si può entrare anche da soli: i compagni sono un vantaggio, non un pedaggio. I compagni non controllati li gestisce `Ally` in `src/allies.js`: cercano il nemico più vicino, avanzano evitando i muri, colpiscono con la loro arma e l'affinità, e perdono salute a contatto con un mostro: un punto di barra per contatto, un cuore ogni barra svuotata, quindi nove contatti per un amico da tre cuori e ventuno per un gatto da sette, mentre un compagno robot perde carica e si blocca cinque secondi. Quando chi è al comando esaurisce i cuori, `heroDown()` passa il comando al compagno successivo, che lascia la CPU e diventa il giocatore con le vite della sua specie; la fila parte da Grisbino e finisce con l'ultimo amico. Quando cade anche l'ultimo, la partita si chiude: il pannello `#wavesover` mostra ondata raggiunta, nemici abbattuti e record, e il record finisce in `progress.waves.best`, che sopravvive al salvataggio `.grisb` senza sbloccare nulla da solo. L'arena resta un livello sintetico (`WAVE_LEVEL`) fuori da `LEVELS`: niente portale, niente cimeli, niente boss, solo sopravvivenza.

## Zona extra: «La Gabbia dei Sette»

La gabbia non si sblocca a partita finita come le ondate: si sblocca con la partita davvero chiusa, cioè quando l'ultima tappa delle dieci zone, «La gara di bob», risulta completata. Fino a quel momento la zona non esiste sulla mappa: non è un segnaposto grigio con un lucchetto, è un nodo in meno. `bossRushUnlocked(progress)` in `src/boss-rush.js` guarda solo `progress.best[FINAL_LEVEL.id].done`, e `mapRegionState('bossrush', progress)` restituisce `locked: true` con zero tappe; `_buildWorldMap` in `src/ui.js` filtra le regioni con `bonus` e non la disegna affatto. Quando si sblocca compare in basso a destra con cornice dorata e stellina, ultima della fila: il clic non apre una sotto-mappa, perché non ci sono cinque tappe da mostrare, ma chiama `onBonus`, cioè il pannello della gabbia.

Sette boss di fila, sempre nello stesso ordine e presi dalle zone: SindaKa, Brisé, Sindacopo, Rapa Joe, il Topo-Ragno, il Magnate e l'AntiRazzoPupazzo, con i cuori che salgono da quattro a dieci. Prima di entrare si pescano tre mutatori da un mazzo di cinque, in modo deterministico dal numero di tentativi: Turbo (boss al 125% di velocità), Corazza (due cuori in più a testa), Cronometro (due minuti per boss), Secco (nessuna ricarica di munizioni fra un boss e l'altro) e Furia (un cuore e il 15% in più). Il seme passa da uno scramble prima di entrare nel generatore: i tentativi sono 1, 2, 3, e senza mescolarli i primi semi davano quasi sempre la stessa mano. Fra un boss e l'altro i cuori non tornano: chi arriva in fondo con un cuore solo se lo tiene.

Il punteggio è per boss, base più il tempo risparmiato, e non scende mai sotto la base: `bossPoints(index, seconds)` vale 300, più 150 per il posto in fila, più fino a 240 di bonus tempo. Il record (`progress.bossrush`) tiene punti, boss in fila e tentativi, si aggiorna solo a fine partita e finisce nel salvataggio `.grisb` attraverso `canonicalProgress`. La partita riusa l'arena delle ondate (`WAVE_LEVEL`) con i quattro cancelli aperti e il `Player` di sempre: nessun secondo motore, nessun portale, nessuna raccolta. `test-boss-rush.mjs` copre la fila, il mazzo, la determinazione dei pescaggi, la vita della partita e i pezzi di pagina, stile e gioco che la collegano.

Chi svuota la gabbia trova i sette boss anche nella Raccolta amici, con modello e scheda: lo sblocco è `bossRushCodexUnlocked(progress)`, che guarda `bossrush.cleared` a sette, e il modello è lo stesso che si combatte (`buildBossModel()` in `src/models.js`). I dettagli stanno nella sezione «Raccolta amici».

## Corsa del giorno

La corsa del giorno è l'unico livello che nessuno ha disegnato. Il seme è la data: `dailyCode()` in `src/daily.js` produce `aaaammgg`, e `dailySeed(code, attempt)` lo mescola con il numero del candidato, quindi chi gioca lo stesso giorno trova la stessa pista, su qualunque macchina e con qualunque salvataggio. `dailyDef()` costruisce la definizione sintetica del livello prendendo scenario, prop, atmosfera e musica da una tappa della storia scelta dallo stesso seme, e fissa otto-dodici isole; la generazione della geometria resta quella di `src/world.js`, non ce n'è una seconda.

La promessa è stretta e verificabile: la pista si finisce. `planDaily()` costruisce un candidato, un validatore ne misura ogni salto e scarta il candidato se non regge, fino a `DAILY_ATTEMPTS` tentativi. La misura non è una stima: `worldPlan()` legge da un mondo tre.js vero (costruito in una scena usa e getta, mai disegnata) la catena principale del sentiero, cioè partenza, isole e arena, lasciando fuori i rami; `rectGap()` prende il vuoto fra i bordi, non la distanza fra i centri; `jumpWindow()` usa le costanti esportate da `src/player.js` (`PHYSICS`: corsa 8, salto 11, gravità 28) e il secondo salto a 0,9 della spinta, con la planata volutamente esclusa perché allunga solo le discese. Un salto passa se il vuoto sta dentro l'82% della portata utile e il dislivello dentro il 90% dell'altezza raggiungibile; la quota di salti che chiedono il doppio salto è limitata al 34%, perché una pista che obbliga al doppio salto a ogni buco è una prova di pazienza. La durata stimata deve stare fra 12 e 180 secondi: è un tempo di corsa piena, quindi una pista da venti secondi stimati si gioca in mezzo minuto circa. Gli ostacoli del giorno stringono i margini: il ghiaccio porta l'82% al 74%, il muro di fiamme al 78%, e col vento contrario la velocità usata per misurare la portata scende di 1,45 volte l'intensità della raffica (`WIND_PEAK` in `src/player.js`, cioè il picco vero della curva del vento). Il conteggio dei salti che chiedono il doppio resta però misurato a fisica piena e margine normale, altrimenti ogni pista ventosa risulterebbe fatta solo di doppi salti e verrebbe scartata. Il vento laterale delle tappe della storia non porta la bandiera `windContrary` e non viene scalato. Se nessun candidato passa resta `safeDailyDef()`, la pista di riserva dritta, senza isole, senza ostacoli e senza nemici, che per costruzione è sempre percorribile.

In partita la corsa è una modalità a sé (`g.mode = 'daily'`), con `startDaily()`, `stepDaily(dt)` e `finishDaily(win)`: niente amici, niente boss, niente fette, niente portale. Al posto delle fette ci sono i nemici: `populateDaily()` in `src/entities.js` ne schiera due o tre archetipi pescati da `DAILY_ENEMY_POOL`, uno per isola con densità 0,55, mai sulla partenza né sulle prime due isole, ognuno con un cuore di vita e la debolezza del suo modello. Il mazzo ruota (`enemyRoster`), quindi due isole di fila non hanno lo stesso mostro, e siccome nella corsa le gemme non si contano `Enemy.die` non ne lascia (`g.noGemDrops`). `stepDaily` muove nemici e trampolini come una tappa normale, quindi un mostro che ti tocca costa salute e un colpo ben assestato lo abbatte. L'obiettivo è arrivare sopra l'arena, e il tempo entra in `progress.daily` solo se ci si arriva, mentre i tentativi si contano sempre. Il record è legato alla data scritta dentro (`dailyRecordFor`), quindi il tempo di ieri non falsa oggi: a mezzanotte il record riparte da zero. Il pannello di fine corsa è `ui.renderDaily()`, riusa la scheda di fine livello con due vie, rigiocare la stessa pista o tornare al menu, e il pulsante in home dice la data e il record di oggi.

Che la pista sia difficile lo decide il giorno, in `src/daily-hazards.js`. Ogni corsa pesca da uno a tre ostacoli fra vento contrario, ghiaccio scivoloso, muro di fiamme sul bordo e isole che cadono, con un seme separato da quello della geometria (`hazardSeed`), così accendere un ostacolo non cambia il percorso già validato. Il muro di fiamme è un ciclo dichiarato: acceso tre secondi, spento due (`FIRE_CYCLE`), disegnato come una cornice sui quattro lati di ogni isola del sentiero, e fa danno solo nella fascia di 0,55 unità vicino al bordo (`FIRE_BAND`), respingendo verso il centro con un secondo e quattro di pausa fra un colpo e l'altro: si passa aspettando il momento spento. Il ghiaccio è una lastra chiara su ogni isola e un'accelerazione ridotta al 16% (`ICE_ACCEL`), quindi si arriva lunghi e si sterza tardi. Il vento contrario soffia dalla partenza verso l'arrivo (`windDir` calcolato in `dailyPlayerRules`), quindi non è un asse fisso: la raffica oscilla e spinge, e l'HUD lo mostra come nelle tappe della storia. Le isole che cadono usano il crollo che esisteva già (`rules.crumblingPlatforms`), con l'isola che trema, sparisce e torna dopo 3,2 secondi.

Il caso peggiore è «troppa sbobbapizza»: vento e/o ghiaccio insieme allo shader psichedelico della conferma di fine livello. Non arriva mai da solo, perché se lo shader esce quando in pista non c'è né vento né ghiaccio uno dei due viene aggiunto. In partita il ciclo tiene lo shader acceso per tutta la corsa (`dailyPsyche` dentro `psycheTarget`), non solo alla conferma, e lo riporta a zero appena la corsa finisce. L'etichetta degli ostacoli finisce nella regola dell'HUD e nel messaggio d'ingresso, così si sa cosa si sta per affrontare prima di saltare.

In partita gli edifici della corsa si vedono e bloccano il passo. I collider li costruisce `World.buildPropColliders()` leggendo `platform.props`, mentre i modelli nascono in `populate()`: la modalità del giorno passa da `populateDaily()`, che costruisce i modelli con `buildProp`, li mette in `g.decor` e nella scena, e il test controlla che ogni prop solido abbia la sua mesh visibile nella stessa posizione del collider.

`test-daily.mjs` copre il codice della data (compreso il 29 febbraio), il seme e la definizione ripetibili, le costanti di salto, il validatore che rifiuta un salto troppo lungo e uno troppo alto, il passaggio al candidato successivo, il ripiego, sessanta giorni consecutivi senza piste impossibili, la coerenza con le tappe vere del gioco (nessuna tappa spedita viene rifiutata per i salti) e l'innesto in pagina, salvataggio e ciclo di gioco. `test-daily-hazards.mjs` aggiunge il resto: sorteggio ripetibile degli ostacoli, un anno di corse in cui escono tutti e quattro e la combo peggiore non è né assente né la regola, mappatura nelle regole di mondo e giocatore, vento che spinge nella direzione dichiarata e non solo lungo X, ghiaccio che fa accelerare meno dell'erba, ciclo delle fiamme acceso tre secondi e spento due, danno solo sul bordo e non due volte di fila, isole che cedono e tornano, prop con modello visibile, nemici assortiti senza boss e senza gemme, tappe della storia rimaste senza ostacoli. Quello che i test non possono dire è se la pista è divertente: la garanzia è sugli invarianti, non sul piacere.

## Schermata di caricamento

Fra la conferma del livello e la prima scena del livello dopo non si salta: c'è una schermata di caricamento di almeno cinque secondi (`LOADING_MIN_MS` in `src/loading-screen.js`). Non è un'attesa finta con il gioco già pronto dietro: il livello vero nasce alla fine, dentro `onReady`, quando la barra è piena e il giocatore ha confermato. Così la cutscene non scorre dietro l'overlay e nessuno dei due strati si sovrappone all'altro. Il ciclo di gioco si ferma finché la schermata è aperta (`if (loading.isOpen()) return;` prima di leggere l'input), quindi non ci sono due scene disegnate insieme.

A barra piena la schermata non scatta da sola: compare la riga del via, `Premi un tasto per continuare` sul computer e `Tocca per continuare` sul telefono (`goLabel`, e `withLoading()` passa `touch: touchDevice`). Il livello parte solo da `go()`, chiamata dal tasto, dal tocco o da un pulsante del pad; chi non tocca niente resta sulla schermata, che continua ad animarsi. Gli ascoltatori nascono solo quando si aspetta la conferma, e il tasto che conferma viene fermato in cattura: senza quel `stopPropagation` diventerebbe un salto appena parte il livello. Un pulsante del pad già premuto all'arrivo della barra piena non vale (`padLocked`): prima va lasciato. Gli assi dello stick non contano mai, altrimenti una deriva confermerebbe da sola.

La barra è onesta in due sensi: `loadingProgress()` è monotona, parte da zero e arriva a uno solo al tempo minimo, con una curva che corre all'inizio e si assesta alla fine, e il 100% viene dipinto un attimo prima di chiamare `onReady`. Sotto la barra la riga di stato cambia con l'avanzamento (Preparo le isole, Porto gli amici in gabbia, Accendo la musica, Pronto). Nessun pulsante per saltare l'attesa: l'unico gesto accettato è la conferma, che arriva a barra piena.

Il consiglio è la parte utile, quella in stile Just Cause: `src/loading-tips.js` tiene ventuno consigli scritti per chi sta imparando, ognuno con un titolo, una riga e i tasti quando servono. Non sono frasi generiche: dicono cose vere del codice, e i test controllano che i tasti citati esistano davvero (`Spazio`, `E`, `Q`, `Shift`, `1`, `2`, `3`, `P`, `C`). Per esempio l'onda d'urto del boss si salta, perché il colpo `ring` di `src/entities.js` ferisce solo chi ha i piedi a terra; un colpo di boss toglie due punti dei tre della barra; cadere nel vuoto costa una vita intera e riporta al checkpoint, e se era l’ultima entra il compagno successivo; ogni nemico abbattuto restituisce un colpo lanciato; la chiazza di sbobbalatte rallenta chi ci cammina sopra, mentre il TURBO la attraversa senza rallentare; la trappola per topi fa male a chi ci passa sopra e si evita saltando.

I testi sono scritti con una regola sola: un fatto per frase. Niente due metafore appaiate dopo i due punti, niente «X, non Y» a effetto, e soprattutto nessuna invenzione sul funzionamento: il latte è una chiazza su cui si scivola, non una cosa che scivola, e la trappola per topi è una trappola che fa male, non un topo che morde. `test-loading.mjs` controlla che i tasti citati esistano, non lo stile: quello si rivede a mano. La scelta dipende dal livello che sta per cominciare: un livello coi boss pesca prima i consigli sui boss, uno a fette quelli sui raccolti, e il pescaggio è deterministico per tappa (`pickLoadingTip`) con gli ultimi quattro consigli esclusi, così due caricamenti di fila non si ripetono.

Al centro si muove un modello vero del gioco, non un disegno: un amico (`buildFriendAvatar`), un nemico o un boss (`buildCreature`), oppure un cimelio (`buildRelicModel`), scelti da `showcaseFor()` in `src/loading-showcase.js` con un hash stabile del livello. Che il soggetto sia già sbloccato o no non conta: la vetrina non è un premio. Il modello è alto il 50% dell'altezza dello schermo, che si ottiene calcolando la distanza della camera dal campo visivo (`frameDistance`, 38 gradi) invece di ritoccare la scala a occhio. Ruota su se stesso con uno zoom lento di più o meno il 5% (`zoomAt`, un giro in venti secondi) e insieme attraversa lo spazio (`driftAt` e `driftOffset`): tre sinusoidi con periodi primi fra loro (19, 13 e 27 secondi), ampiezze del 13% della larghezza visibile e del 10% dell'altezza, più un 5% di profondità, quindi il movimento è lo stesso percepito su un cimelio alto sessanta centimetri e su un amico alto due metri, e il modello non esce mai dal quadro. La camera resta ferma sull'origine: se si spostasse l'obiettivo, il fondo non scorrerebbe e non si vedrebbe nessuno spostamento, solo un rimpicciolimento. La tele di disegno segue la forma dello schermo a parità di pixel (`stageSize`, circa 320×180), quindi il modello non si stira su finestre larghe o alte. Se WebGL manca o `Box3` non c'è, la misura del modello usa l'altezza dichiarata e, se il contesto non parte, la schermata resta con consiglio e barra: l'attesa non blocca il gioco, `withLoading()` parte subito.

La schermata ha un renderer suo, piccolo e creato una volta sola, perché il canvas del gioco sta sotto i pannelli e non si può mostrare mentre l'overlay è opaco. Il modello viene liberato alla chiusura (`clearModel`, geometrie comprese; i materiali restano nella cache condivisa del gioco). Gli ingressi che passano dalla schermata sono quelli deliberati: il pulsante Gioca, la scheda di un livello, la mappa del mondo, il prossimo livello, la riprova dopo il game over e la corsa del giorno. Non ci passa il riavvio della zona dopo la morte, dove si è già dentro la partita, né la gabbia dei sette e le ondate, che hanno un loro ingresso.

`test-loading.mjs` copre le costanti, l'inquadratura al 50%, l'ampiezza dello zoom, la rotazione, lo spostamento lento che resta dentro il quadro, la riga del via per tasto e per tocco, il fatto che a barra piena il livello non parta senza conferma e che un tasto premuto prima non la salti, la barra monotona che non si riempie prima del tempo, la tele che segue lo schermo, l'unicità e la sensatezza dei consigli, la scelta deterministica e il divieto di ripetere, la costruibilità di tutti i modelli delle tre famiglie, il ciclo completo della schermata con un DOM finto (compreso il caso di un modello che esplode), i pezzi di pagina, stile e gioco che la collegano. Quello che i test non possono dire è se il modello, nel browser, sta davvero bene in scena: in sandbox three.js è uno stub senza WebGL, quindi il disegno vero si guarda solo nel gioco.

## Regia dell'apertura: racconto, personaggi e VS

Ogni tappa apre con un filmato fatto in casa: prima il racconto in due pannelli (tre per le quinte tappe e per l'Archivio), poi le tre battute di Grisbino, dell'amico in gabbia e del boss, poi il cartello VS. Non sono due schermate: sono una timeline sola (`cinemaScript` in `src/cinema.js`), quindi non possono sovrapporsi. Lo stato è `cinema` e `#cinema` è l'unico strato a schermo: bande nere da letterbox, card del testo in basso, nomi ai lati e sigla VS solo nell'ultimo segmento.

Il cartello VS è un cartello, non una didascalia: i nomi dell'amico e del boss stanno su due riquadri inclinati che possono occupare 40vw per lato, con il carattere che parte da 20px, cresce di 4,6vw e arriva a 46px; la sigla al centro sale da 34px a 76px e resta sempre più grande dei nomi. Sotto i 520px di larghezza i riquadri si stringono a 41vw con un carattere minimo di 15px, così due nomi lunghi vanno a capo invece di rimpicciolirsi fino a sparire. Le misure stanno tutte in `src/style.css` e `test-cinema.mjs` le controlla: un clamp troppo basso fa fallire la suite.

La camera non sta su un fondale: parte dall'alto sulla mappa vera (`aerial`), scende sul primo amico in gabbia (`sweep`), si mette davanti a chi parla (`friend`, `boss`, `hero`) e chiude sul campo largo del VS. Le posizioni le calcola `shotCamera` in `src/versus.js`, e nessuna inquadratura è ferma: ogni shot gira piano attorno al soggetto (`drift`) e spinge in avanti con una curva che si assesta (`push`), quindi il primo piano del boss respira invece di essere una fotografia. La ripresa aerea si alza di più sulle mappe larghe: `mapCenter` in `main.js` misura l'ampiezza del livello e la passa come `spread`, e `createCinemaRunner` scala distanza e altezza fino a 2,4 volte. Durante l'aereo la nebbia del livello (fino a 12 unità di near) si allarga a 45/220 e poi torna com'era, altrimenti dall'alto si vedrebbe solo grigio.

Sotto la regia i personaggi sono quelli già in scena e si muovono: `Player.idle(dt)` fa respirare Grisbino, `Enemy.patrol(dt, g)` fa vagare i nemici attorno alla loro zona senza inseguire e senza fare danni, `Friend.update` continua a far oscillare gabbia e freccia. Nessun modello duplicato e nessuna immagine prerenderizzata: quello che si vede è quello che si combatte dieci secondi dopo.

I testi vengono da `cutsceneFor` (`src/cutscenes.js`, riscritture originali della lore nel registro di un racconto per bambini che però non nasconde il lato grottesco e greve del ciclo) e da `versusScript`: l'amico chiede aiuto, il boss lo insulta, Grisbino risponde. Le 153 righe delle battute sono scritte a mano, una per tappa, con i nomi veri dei personaggi; restano due reti di sicurezza per un livello aggiunto in fretta (le battute per tipo di boss e le formule generiche dell'amico scelte dal hash dell'id). I pannelli narrati hanno anche un'illustrazione, a sinistra della card: `src/cutscene-art.js` la compone in pixel art, senza curve. Il disegno è un solo simbolo per pannello (lo stivale, il lucchetto, il basso, la fetta di pizza, il distintivo, il fiocco di neve) su una griglia 72×60, con il simbolo disegnato a mano su 16×16 e ingrandito di tre volte: le righe colorate diventano rettangoli, il contorno prende l'inchiostro della regione, il cielo resta a bande piatte e il CSS lo mostra con `image-rendering: pixelated`. La scelta del simbolo sta nella tabella `PANEL_ART` (una riga per livello, un simbolo per pannello), non nel caso: lo stesso pannello mostra sempre lo stesso oggetto, e un livello aggiunto senza voce ricade prima sulle parole chiave del testo e poi sulla scena. Il markup non è procedurale: `panelArt` compone la griglia, `sceneMarkup` restituisce quella. Il simbolo compare solo durante il racconto; su battute e cartello VS la card resta di solo testo, perché lì la scena da guardare è la partita vera.

Il basso del pannello si vede di fronte e in verticale, con la paletta larga e piatta in alto, i piroli ai due lati, il manico stretto con i tasti e le due corde al centro, il corpo a doppia spalla con la vita e il pick-up in basso. Il vincolo è la geometria, non il gusto: ogni riga della griglia 16×16 è simmetrica e le parti larghe stanno agli estremi, con il manico stretto in mezzo. `test-cutscenes.mjs` lo verifica riga per riga, insieme alla paletta larga almeno sei pixel, al manico non più largo di quattro e al corpo largo il doppio del manico: un manico a diagonale con una pallina in cima cadrebbe su tutte e tre le asserzioni. L'etichetta resta «il basso a quattro corde» e i pannelli che lo mostrano (`intro-4`, `band-1`, `band-2`, `silicio-5`) non cambiano.

La durata non è fissa: 6-16 secondi per un pannello (13 caratteri al secondo, con un tetto per chi legge piano) e 2-3,2 secondi per battuta (30 caratteri al secondo), quindi una riga da cento caratteri non scorre più veloce di una da cinquanta. `Spazio`, `Invio` o `Avanti` passano al segmento dopo, `Esc`, `Start` o `Salta tutto` chiudono e portano al gioco; chi non tocca nulla arriva comunque in fondo, perché ogni segmento ha il suo tetto. Racconto e versus si ricordano separatamente (`seenCutscenes`, `seenVersus`), così una tappa ripetuta dopo un ko non ricomincia dal principio. Alla fine la camera torna dietro Grisbino con `cameraRig.reset`, HUD e suggerimento tornano visibili, e il primo tasto premuto non fa saltare il gatto.

`camera` e `ui` sono parametri del runner, quindi i test girano la regia con due oggetti finti: `test-cinema.mjs` controlla timeline, durate, inquadrature, il salto in avanti, l'assenza dei due vecchi strati e il ritorno della camera; `test-versus.mjs` resta sulle 153 battute e sulle posizioni di camera; `test-cutscenes.mjs` resta sulla copertura dei testi e sulla pixel art (solo rettangoli, coordinate intere, venticinque simboli, tabella completa); `test-cinema.mjs` controlla anche che ogni pannello porti livello, palette e chiave del simbolo e che la card si svuoti fuori dal racconto; `test-panels.mjs` guarda l'illustrazione dentro la card vera.

## Sfondi dei pannelli: Canvas 2D, CSS e scena viva

Ogni pannello che si apre sopra la partita ha un fondo suo, scelto in base a cosa c'è sotto. Pausa e salvataggi guardano la scena vera, che non si ferma: la camera continua a girare piano attorno a Grisbino (`driftPanelCamera` in `src/main.js`, 0,16 rad al secondo) e i materiali che scorrono nel tempo, gabbie e portale, restano accesi perché `tickShimmer` gira sempre. La finestra resta traslucida (`rgba(24, 16, 24, .74)` per la pausa, `rgba(12, 9, 18, .34)` per i salvataggi) e i pannelli sono di carta piena, quindi il testo resta leggibile. Riprendendo, `updateCamera` rimette l'inquadratura di gioco senza scatti.

I pannelli che hanno un fondo vero lo prendono dal palco di `src/menu-stage.js` (shader o scena 3D); questo fondale Canvas 2D è il ripiego quando WebGL manca, più il disegno dei titoli di coda e della console dei codici. Serve ai pannelli che non hanno una scena 3D da mostrare, e li disegna pixel per pixel: `src/backdrop.js` riempie un `ImageData` di 320×180 con un cielo a dodici bande piatte, due creste di collina quantizzate, pulviscolo, scanline una riga su tre e una vignettatura, poi lo riversa su un canvas ingrandito con `image-rendering: pixelated`. Il disegno è Canvas 2D, non uno shader: la scheda della raccolta ha già un suo contesto WebGL per il modello 3D dell'amico, e un terzo contesto (gioco, modello, fondale) su telefoni e Safari si paga con un contesto perso, mentre un GLSL che non compila non si può verificare senza browser. Il tempo avanza a dodici passi al secondo e solo quando il pannello è aperto: un fondale fermo non costa frame, un ridisegno avviene solo quando cambia il passo. Il tempo si ferma a 0,25 secondi per passo, così una scheda del browser in background non fa saltare l'animazione. Tre modi con tre palette: `shader` per i pannelli di servizio quando il palco non c'è (cielo del borgo), `flashback` per i crediti (seppia, grana e lampo del proiettore), `console` per i codici (verde fosforo, righe che salgono e caret che lampeggia). Il colore finale è quantizzato su sedici livelli, quindi anche il fondale sta nella tavolozza degli altri shader.

I collezionabili non usano il canvas: il loro fondo è pixel art animata in CSS, tre strati di rettangoli (scanline, pulviscolo a pixel e cielo a bande) che scorrono a scatti con `steps(8)`. Costa zero contesti WebGL e resta acceso anche su un telefono lento. Le card del racconto tengono la pixel art della regia e ricevono sopra un flashback in CSS: grana del proiettore che si sposta a scatti e un respiro seppia, entrambi spenti da `prefers-reduced-motion`.

Se il canvas 2D non c'è, `Backdrop.attach` fallisce senza rumore, `main.js` mette `no-backdrop` sul body e i pannelli tornano al fondo a bande in CSS: niente schermo nero, solo niente animazione. Nel loop `ui.updatePanelModel(dt)` viene prima del fondale e le sue chiamate stanno in un `try/catch` che al primo errore spegne il fondale (`backdropOff`, `dispose`, `no-backdrop`): un fondale rotto non può più congelare il modello 3D della raccolta. Il visore della raccolta, per la stessa ragione, ascolta `webglcontextlost` e `webglcontextrestored` e si ricostruisce al pannello successivo invece di restare nero per sempre. `test-backdrop.mjs` copre la macchina a stati (mostra, nascondi, cambio pannello, dodici disegni al secondo, dt enorme, assenza di canvas), il disegno stesso (sedici livelli per canale, cielo a bande, colline verdi, scanline, vignettatura, pulviscolo sotto il due per cento) chiamando `paintBackdrop` su un buffer, la mappa stato → sfondo e l'ordine delle istruzioni nel loop. La resa a schermo resta da vedere in un browser: il buffer si può ispezionare, il colore finale sullo schermo no.

## Titoli di coda

L'ultima tappa delle dieci zone (`finale-5`, il boss `L’AntiRazzoPupazzo`) non chiude con il solito riepilogo: apre i titoli di coda. La regola sta in `src/credits.js` (`isFinaleLevel`, `creditsFor`), non in `main.js`, e vale solo per l'ultimo livello nuovo: Archivio e lezioni della zona 0 restano sul pannello normale.

Il pannello è `#credits` in `index.html`, disegnato da `ui.renderCredits()`: titolo, sottotitolo con il tempo dell'ultima tappa e le tappe completate, sezioni scorrevoli, nota finale e un solo pulsante, `Torna al menu`. `g.state` diventa `credits`, la musica si ferma, il pianeta non si muove e il controller può arrivare al pulsante come negli altri pannelli.

I titoli di coda si leggono anche senza finire l'avventura: una label sotto le due porte della home (`#btn-credits-home`) e una fra i collegamenti dell'hub (`#btn-credits-hub`) chiamano `openCreditsPanel()` in `main.js`, che riusa lo stesso `ui.renderCredits()` con un sottotitolo suo, «Chi ha fatto il gioco, la musica e il libro.», e torna da dove si è arrivati, home o hub. È un pulsante e non un collegamento, così la navigazione da tastiera e da controller funziona come negli altri pannelli. Esc chiude solo in questo caso, perché `creditsReturn` dice da dove si è partiti: i titoli che arrivano dal finale restano senza scorciatoia. Il pannello è lo stesso, quindi non c'è un secondo elenco da tenere aggiornato.

Le sezioni sono otto e dichiarano solo quello che il progetto usa davvero: il libro (*Il Ciclo di Grisbino* di T-Boy & ChatGippitì 2.0, Petites Maisons Books, con il link a cagibi.petitesmaisons.it/cdg/), il gioco (ideazione, codice, livelli, testi), motore e strumenti (three.js 0.170 MIT, Vite 5 MIT, Tone.js 15 e @tonejs/midi 2 MIT da jsDelivr, Node.js per i test), caratteri (Silkscreen di Jason Kottke, 2001, SIL Open Font License 1.1, da Google Fonts), musica e suoni (musica originale di Tommaso Croce, i quattro brani scritti e il tema della home con il suo remix elencati per titolo, tutto sintetizzato e senza campioni di terzi), immagini (illustrazione del menu e ritratto di Grisbino generati con un generatore di immagini e adattati a codice), pubblicazione (GitHub Pages, GitHub Actions, APK di debug per la WebView) e grazie. `test-credits.mjs` confronta le righe con `package.json`, con il CDN in `audio-bridge.js` e con il font in `index.html`: se una versione cambia e i crediti no, il test lo dice.

## Zona 0: la scuola di Marie Antoine

Prima delle dieci zone c'è una zona 0 di quattro lezioni, una per volta. Non è una regione della mappa globale: il suo pannello sta sopra la mappa, nell'intestazione del menu, e si apre in qualunque momento perché il tutorial resta ripetibile. Le lezioni sono `intro-1`…`intro-4` in `src/levels.js`, con `blockIndex: -1`, `tutorial: true` e `rules.boot` da 1 a 4. `LEVELS` mette queste quattro davanti a tutto, quindi `NEW_START` vale 4 e i cinquanta livelli nuovi conservano id, seed, `blockIndex` e chiavi di salvataggio: nessuno si sposta.

La difficoltà cresce da sola: tre, cinque, sei e sette isole, nessuna trappola nelle prime due, poi chiazza di latte e trappola per topi, guardie in addestramento da 0,4 a 0,55 di densità, tutte deboli al TURBO. La prima lezione non ha né guardie né boss (`rules.noEnemies` e `rules.skipBoss`): c'è solo il cortile, il primo stivale e il portale. La seconda non ha guardie ma ha il guardiano davanti al portale, e si può battere solo dopo aver raccolto il secondo stivale, perché senza due stivali il TURBO non esiste.

Grisbino comincia scalzo e ogni lezione ha il suo stivale sull'ultima piattaforma del sentiero, cioè quella subito prima dell'arena del portale: `rules.bootAt: 'last'` lo dice, `bootSlotFor()` in `src/intro.js` lo traduce in un indice di `world.path`, e un numero fra 0 e 1 resta accettato per chi vorrà un punto diverso. Lo stivale fluttua con un alone giallo ed è un `BootPickup` in `src/entities.js`, che si raccoglie a contatto.

Il modello ha quattro zampe, quindi quattro stivali. `buildBoot()` in `src/models.js` costruisce uno stivale di cinque pezzi (gambale, risvolto, tomaia, suola scura e fibbia dorata): con due pezzi, a due metri di camera, lo stivale si leggeva come un blocco marrone, mentre la suola scura e il risvolto chiaro tengono la sagoma anche in controluce. Lo stesso gruppo è usato addosso a Grisbino e come oggetto da raccogliere, solo più grande. `buildCat({ bootCount })` monta per ogni piede sia lo stivale sia la zampa nuda con le dita, e `setCatBoots()` accende i primi *n*.

Quanti stivali si vedono dipende dalla lezione, non dal salvataggio: `bootsShownFor()` restituisce N-1 all'inizio della lezione N e `bootsAfterPickup()` restituisce N dopo la raccolta, quindi la prima lezione è scalza anche per chi arriva con un profilo vecchio (o con `grimaldello`, che assegna quattro stivali). Il primo stivale è solo estetica e lo dice Marie Antoine; dal secondo si accende il TURBO (`player.turbo`, evento `chargeBlocked` quando manca); dal terzo e dal quarto il modello è completo.

Il portale non lascia passare senza stivale, e non solo per l'aspetto: `portalStatus()` restituisce `bootLeft` e tiene il portale inerte, poi `complete()` ricontrolla lo stato prima di consumare il livello, così nemmeno un codice o un futuro cambio di flusso possono saltare la lezione. Il messaggio è «Portale chiuso: ancora lo stivale della lezione!».

Alla fine della quarta lezione Marie Antoine consegna basso e fondina: `progress.kit` diventa `{ bass: true, slices: true }`, il Colpo di basso smette di rispondere con `slapBlocked` e il colpo a distanza del personaggio smette di essere bloccato. La fondina non contiene più fette: è il permesso di tirare, e la chiave `slices` resta la stessa per non rompere i salvataggi esistenti. Fino a quel momento `Q` ed `E` non fanno nulla e il gioco lo spiega con un avviso, una volta sola. La zona 1 si apre solo con `introComplete(progress)`, cioè con `intro-4` completata o con qualsiasi tappa non tutorial già fatta: un salvataggio vecchio non si ritrova l'avventura chiusa, e per lo stesso motivo non vede mai la zona 0 se non per scelta.

Lo stato viaggia nel salvataggio: `boots` (0-4) e `kit` sono in `progress`, scritti da `canonicalProgress` e controllati da `validateProgress`, che rifiuta stivali fuori scala, un `kit` senza quattro stivali e una sequenza di lezioni con buchi. `normalizeProgress` ricava `boots` dalle lezioni completate e, se il campo manca del tutto, assume 4 con `kit` completo. Il codice `grimaldello` assegna direttamente quattro stivali, basso e fondina.

## Progressione e livelli

L'avventura contiene **50 tappe**, disposte in **10 regioni da 5** sulla mappa di Furryland, più le **quattro lezioni** della zona 0 che vengono prima e non hanno una regione sulla mappa. La mappa globale mostra isole, sentieri e regioni; selezionando una regione si apre la sua sotto-mappa con cinque nodi lungo un percorso illustrato. Le regioni bloccate restano consultabili, ma i livelli disabilitati rispettano `levelLock()`. Una zona nuova non apre più quattro tappe su cinque: apre solo la prima, e ogni tappa sblocca quella dopo. La regione successiva richiede la quinta tappa precedente. `levelLock()` in `src/progression.js` e `validateProgress()` in `src/savefile.js` controllano la stessa regola, quindi un salvataggio con la tappa 3 fatta e la 2 no viene rifiutato. I salvataggi vecchi, fatti quando le tappe si aprivano in blocco, restano leggibili grazie a una deroga: se la tappa stessa o una successiva risulta già completata, quella tappa si apre lo stesso.

La navigazione ha due livelli distinti: `Torna alla mappa globale` riporta alla vista delle regioni, mentre `Esc` fa la stessa operazione da tastiera. Su phone e tablet entrambe le mappe scorrono orizzontalmente; su desktop occupa tutta la larghezza disponibile senza una seconda colonna. Avviare una tappa ricorda la sua zona al ritorno al menu. I nodi sono pulsanti HTML accessibili, con focus da controller e stati di blocco, completamento e tappa corrente; i path e le decorazioni SVG sono solo decorativi. L'Archivio è una deviazione separata con cinque tappe. Le mappe usano forme vettoriali originali, non gli asset dei giochi citati come riferimento visivo.

1. **La band di Borgotrebbia**: le debolezze cambiano a ogni nemico; alterna Colpo di basso e TURBO. È l'unica zona con questo mestiere.
2. **La magione dei Lodigiani**: il portale richiede tutti gli amici del livello.
3. **Il Natale di Marie Antoine**: piattaforme mobili e salti più alti.
4. **Il bosco dei sogni**: oscurità, lanterna intorno a Grisbino e salti lunghi.
5. **Pittolo e il Dream Saloon**: devi finire il livello entro il tempo.
6. **Il Torneo delle Quattro Ganasce**: due boss, tre nella finale.
7. **Le indagini di Stefano**: raccogli tutte le fette-indizio; i primi quattro livelli non hanno boss.
8. **Silicio, coccodrilli e onde 5G**: il vento laterale spinge di lato.
9. **Gossolombolo e Carpaneto**: le isole crollano dopo un po' e poi tornano.
10. **Marte, il Benaco e l'ultima corsa**: ghiaccio e salti alti.

L'alternanza degli attacchi vale solo per la zona della band, quella dichiarata con `rules.alternateWeak`. Ovunque altro i nemici incassano sia il Colpo di basso sia il TURBO, quindi `weak` vale `'both'` per le altre nove zone e per l'Archivio: combattere non è un quiz sull'attacco giusto in ogni tappa. Le quattro lezioni della zona 0 restano sul TURBO perché sono il tutorial degli stivali.

I cinque livelli originali sono separati nell'**Archivio** e conservano ids e progressi precedenti: Gossolombolo, Carpaneto Shinken, Pittolo, Rapa Nui e Marte. Marte richiede ancora almeno 5 amici liberati in totale.

I livelli sono generati da un `seed`. Le oscillazioni delle piattaforme mobili sono limitate; le piattaforme che crollano non ospitano nemici, casse o checkpoint e tornano solide dopo pochi secondi.

### Difficoltà leggera: lift e trappole

Ogni livello normale ha una o due piattaforme che si alzano e si abbassano: sono lift verticali con corsa di 0,9-1,45 unità, mai sulle isole con amici o checkpoint, mai insieme a un movimento laterale. Portano con sé chi ci sta sopra, gemme, casse, nemici e decorazioni comprese, e non scendono mai tanto da rendere impossibile il salto successivo.

Una o due isole per livello ospitano una trappola evitabile, sempre spostata di lato e mai sotto amici o checkpoint. La chiazza di sbobbalatte rallenta chi ci cammina dentro al 55% della velocità, senza togliere cuori. La trappola per topi scatta al passaggio, toglie un punto della barra della salute, fa scattare la sbarra e si riarma dopo 2,6 secondi. Le trappole si rimpiccioliscono sulle isole strette, così il corridoio centrale resta largo almeno 1,8 unità.

La trappola per topi è disegnata come una trappola vera. La tavoletta misura 2,1 sul lato lungo e 1,35 sul lato corto, la cerniera sta sul fondo corto e l'esca davanti, e la sbarra a molla è trasversale alla larghezza. Quando scatta ruota di 1,3 radianti attorno all'asse trasversale e cade in avanti lungo il lato lungo, verso l'esca. Con la sbarra larga quanto il lato lungo la trappola cadrebbe di traverso, come se fosse ruotata di novanta gradi. La trappola viene anche girata di un quarto di giro verso il centro dell'isola, così la cerniera resta sul bordo e la sbarra cade dalla parte dove passa il giocatore. Le misure stanno in `TRAP_BOARD`, `TRAP_HAMMER_RADIUS`, `TRAP_HAMMER_PIVOT_Z`, `TRAP_BAIT_Z` e `TRAP_SNAP_ANGLE` in `src/world.js`, e `test-arena.mjs` controlla che il lato lungo superi il corto, che la sbarra non sbordi dalla larghezza, che l'esca stia davanti alla cerniera, che l'angolo di scatto sia positivo e che la tavoletta resti dentro il cerchio in cui fa danno.

### Allineamento tra titoli e contenuto

Ogni tappa dichiara in `landmarks` gli oggetti citati da titolo, sottotitolo e introduzione: per esempio hamburger e ristorante in `band-3`, magione e bottino in `lodigiani-2`, babà in `natale-2`, razzo e colonia in `finale-1`. I modelli procedurali sono garantiti anche in modalità low-power. Il primo si trova nel semipiano davanti al giocatore e i landmark sono orientati verso il centro della piattaforma iniziale. `indagini-4`, `carpaneto-5` e `finale-4` hanno anche un piano d'acqua, perché citano rispettivamente canali, oceano e Benaco.

Due titoli di Natale portano il nome giusto, non quello che sembrava: la tappa `natale-4` è **«Una poltrona per due pennuti»** e non «La poltrona», perché l'articolo indeterminativo è il riferimento al film, e la tappa `natale-3` è **«Il fantasma del Natale glassato»**, con il genitivo che richiama il racconto di Natale invece di un fantasma glassato qualsiasi. Il boss ha lo stesso nome per esteso, `Il Fantasma del Natale glassato`, in HUD, cutscene, codice `glassato` e testi; id, seed, chiavi di salvataggio e nomi dei file non cambiano.

Alcuni titoli richiedevano un avversario specifico: il preside in `band-4`, la mantide in `sogni-2`, il Fantasma del Natale glassato in `natale-3`, Sindacopo in `sogni-4` e i coccodrilli del club in `torneo-4` hanno ora dati e modelli propri. In `natale-4` sono presenti sia Joe sia Susina; in `carpaneto-4` sia Alex sia Frate Ivan, come dichiarano i testi. Id, seed, regole di sblocco e chiavi dei salvataggi non cambiano.

I test costruiscono e popolano ogni landmark di tutte le 59 tappe in modalità low-power, controllano posizione e orientamento e verificano i piani d'acqua. Questo controllo automatico non sostituisce la verifica visiva su browser, GPU e dispositivi reali.

### Le mappe dei boss

Le tappe con boss non sono catene di isole: `bossMap: true` costruisce una mappa unica. La struttura viene da `src/arena-layout.js`, scelto per (zona, tappa) con una tabella fissa, e le strutture sono otto: il seme decide jitter, quote e lati, non l'impianto.

- `scalinata`: due o tre gradoni fuori asse e le terrazze con il gradino intermedio, la più leggibile;
- `zigzag`: cinque gradoni stretti che si alternano a destra e a sinistra, due torrette ai lati della piazza;
- `ponte`: due ponti gemelli che si riuniscono su una piattaforma d'incontro, poi la salita alla piazza; il ramo di sinistra è una scorciatoia con le gemme;
- `pietre`: quattro sassi isolati in diagonale, sempre più alti, e la piazza in fondo;
- `fortezza`: corridoio a gomito e piazza cinta da quattro bastioni d'angolo, fuori dall'ingombro dell'arena, dove stanno i prigionieri;
- `anfiteatro`: piazza bassa e tribune su due ordini (3,0 e 4,2 di quota) ai lati;
- `fossato`: piazza su un basamento e quattro piattaforme ribassate intorno, le gemme del fossato si prendono scendendo;
- `terrazze`: quattro terrazze larghe in fila da 0,6 l'una, due terrazze laterali basse con le casse, la piazza in cima.

Il piano è puro e testabile: `buildArenaPlan()` restituisce `{ platforms, spine, arenaIndex, friendIndexes }` e `planProblems()` dice cosa non va, senza costruire la scena. Le regole che ogni forma deve rispettare sono le stesse per tutte, perché il gatto senza stivali salta 1,7 in alto e poco più di 4 in lungo: ogni passo del percorso ha dislivello entro 1,7 e buco entro 4,2, la piazza sta almeno 1,5 sopra la partenza, è larga 24 o più (il boss si muove dentro l'ingombro dell'arena) e le cornici dei prigionieri stanno almeno 0,9 sopra la piazza. Nessuna mappa supera le 17 piattaforme, 18 con il terreno. `buildBossMap()` in `src/world.js` si limita a consumare il piano: crea le lastre, il terreno, `path`, `friendSpots` e `checkpointSpot`, e passa `layoutId` ad `arenaDressing()`, che cambia numero di aste, misura delle bandiere e piloni d'ingresso secondo la struttura (l'anfiteatro ha dodici bandiere, la fortezza quattro aste e i due piloni).

L'amplificatore di queste mappe non nasce sulla partenza: sta sull'ultimo tratto prima della piazza, al centro della piastra con uno scarto laterale di 0,8-1,4 quando la piastra è larga almeno nove, quindi a venti-trentanove unità dallo spawn e a un salto dall'ingresso dell'arena: chi cade contro il boss riparte da lì. La posizione resta al centro e non sul bordo perché `Checkpoint` in `src/entities.js` sposta il risveglio di 1,5 in avanti in z, e sul bordo si ricomincerebbe cadendo nel vuoto; `test-arena-layout.mjs` controlla che quel punto resti dentro la piastra. `actorHosts()` in `src/world.js` confronta anche la quota cercando la piastra ospite: senza quella condizione troverebbe sempre il terreno pieno e lascerebbe il tratto del checkpoint (o dei prigionieri) libero per trappole e crolli.

Sono arene 18 tappe su 55 delle dieci zone, mentre le quattro lezioni della zona 0 restano a isole: le cinque finali di regione, le tappe con un boss dedicato (il preside in `band-4`, la mantide in `sogni-2`, il Fantasma del Natale glassato in `natale-3`, Sindacopo in `sogni-4`) e tutte e cinque le tappe del Torneo, che è un ring. Nelle arene non ci sono regole di crollo o di oscillazione: l'ingresso resta stabile.

La tabella dei blocchi è sfalsata apposta: dentro una zona non si ripete mai la stessa forma, la tappa 5 di una zona non ha la forma con cui si apre la zona dopo, e sulle diciotto mappe con boss compaiono tutte e otto le strutture. I livelli sciolti fuori campagna (`gossolombolo`, `carpaneto`, `pittolo`, `rapanui`, `marte`) prendono una forma dall'hash del loro id, quindi restano stabili fra una partita e l'altra. Senza acqua il suolo è un terreno continuo di 108x108 sotto le lastre, con un gradino di 0,3 che resta sotto la soglia di passo: si combatte su una mappa sola e non si precipita nel vuoto. Con l'acqua (`carpaneto-5`) l'arena resta sul pelo dell'oceano e i ponti diventano la parte che conta. Da questa versione i prop solidi del terreno non vengono più piantati sotto una piattaforma sospesa: prima capitava che un edificio del suolo e uno del gradone si compenetrassero in altezza.

`test-arena.mjs` controlla che le cinque mappe del Torneo siano distinte e che il percorso resti saltabile; `test-arena-layout.mjs` controlla le otto strutture su dodici semi ciascuna (vincoli, raggiungibilità con una ricerca a salti dal via, tetto di piattaforme), che le diciotto mappe con boss abbiano tutte una firma geometrica diversa, che il mondo costruisca esattamente il piano e che la bassa potenza non cambi la mappa.

### Rami laterali delle zone alte

Dalla zona 9 il percorso non è una fila unica di isole. `buildSideRoutes()` in `src/world.js` stacca un ramo parallelo al tratto principale, spostato di lato di 7,5-11 unità e rialzato di poco, che rientra nella catena qualche isola più avanti: i due capi restano a un salto dalla linea principale, quindi il ramo è una scorciatoia con un prigioniero, non un vicolo cieco. La zona 9 ne ha uno, la zona 10 due. Lato, lunghezza del tratto e dosso di quota vengono dal seme; se lo spazio è occupato il ramo si stringe con quattro tentativi e, se nemmeno così passa, viene ritirato con `removePlatform()`, così non restano isole orfane. Le tappe 5 dei blocchi 9 e 10 sono arene boss e non hanno rami. I cinque livelli dell'Archivio restano a isole, perché sono le mappe della zona e non soltanto la stanza del boss.

### Atmosfere per zona

Ogni livello dichiara `atmosphere`: colore della luce emisferica, distanza della nebbia e un clima di particelle tra `petali`, `foglie`, `neve`, `sabbia`, `braci`, `spore`, `scintille`, `pioggia` e `polvere`. Le particelle sono `THREE.Points` deterministici dal seed, si muovono in `world.update` e si dimezzano in modalità low-power. La nebbia si stringe di 2-4 unità a ogni tappa della regione, così la stessa zona cambia aria man mano che si avanza. Il colore della luce torna quello della zona anche dopo il codice del disco.

## Come si gioca

- Nella zona 0 Grisbino è scalzo: trova lo stivale della lezione, il TURBO arriva col secondo, basso e fondina alla consegna finale.
- Raccogli le **fette di sbobbapizza** (gialle 1, rosse 5, verdi 10, viola 25).
- Rompi le casse, accendi gli **amplificatori** (checkpoint) e salta sui trampolini.
- Libera gli **amici** nelle gabbie sulle isole laterali: servono doppio salto e planata.
- Sconfiggi tutti i boss richiesti e soddisfa gli eventuali obiettivi di amici o fette: si apre il portale e il livello è concluso. Se provi a entrare prima, il messaggio dice cosa manca: `Portale chiuso: ancora 1 amico da salvare!`.
- Grisbino ha sette vite per tappa: cuori e barra tornano pieni a ogni nuova tappa e la barra anche a ogni checkpoint, mentre dentro la tappa le vite si consumano e non tornano. Quando finiscono, l'ultimo amico liberato nella zona prende il comando con le vite della sua specie (sette se è un gatto, tre se è un amico, la carica se è il robot), e il gatto non torna.
- Raccogli fette per il punteggio: non sono munizioni. I colpi si ricaricano ai checkpoint, abbattendo nemici, dopo un boss e vincendo un minigioco.
- Vinci i minigiochi per sbloccare i tre poteri temporanei e accumulare cariche da spendere nei livelli.
- Nei livelli a tempo, allo scadere del cronometro puoi riprovare o tornare al menu.

## Riepilogo comandi in pausa

La pausa mostra tutti i comandi in tre gruppi (tastiera e mouse, controller, menu e mappa), anche su un dispositivo touch: il sito da telefono non offre più il gioco, quindi il gruppo touch non compare. L'elenco vive in `src/commands.js`, in un posto solo, e `ui.renderPauseCommands()` lo costruisce a ogni apertura: aggiungere un tasto significa modificare un array. Il pannello pausa contiene anche le scorciatoie a raccolta amici e salvataggi, e sotto la griglia dei pulsanti sta la casella della camera agganciata: la spunta dice lo stato, `aria-checked` lo espone agli screen reader, e l'etichetta spiega a chi serve la modalità invece di dare per scontato che si sappia.

## Console dei codici

Il gioco ha una pseudo console come quella di certi RPG enormi: si preme `\` e il gioco va in pausa, con una riga di comando pronta. Scrivi il codice, `Invio` esegue, `Esc`, `\` o `nanna` riportano al punto di prima. Le frecce su e giù richiamano i codici già scritti; il registro resta a schermo finché non ricarichi la pagina. Su telefono e tablet la console si apre dal pannello pausa con il pulsante `Codici`, perché il tasto `\` non esiste.

I nomi vengono dalla saga, non dal manuale di istruzioni: il grimaldello del ladro gentiluomo apre le tappe, la gattabuia si svuota di amici, la sbobbapizza è la valuta del punteggio, non più le munizioni, Sindacopo il barbalbero fa crescere, il lumachino Ciriaco rimpicciolisce, l'AntiRazzoPupazzo dà la gravità di Marte, il babà del re dei sogni rallenta tutto, il Fantasma del Natale glassato ferma i nemici nella glassa, il night club accende le luci. Ogni nome resta agganciato all'effetto: nessun codice è una parola a caso, e nessuno richiede di ricordare cosa fa.

Il codice `bignamino` stampa l'elenco completo nel registro della console: un blocco per famiglia, una riga per codice con uso, effetto e alias. È il modo per non dover consultare questa tabella mentre si gioca.

La console non è una sequenza di tasti alla PlayStation: è una riga di testo, quindi i codici si leggono e si correggono. `src/cheats.js` contiene il registro dei comandi; `main.js` fornisce le azioni sul mondo (salto di tappa, avatar, grandine di fette), `player.js` legge i moltiplicatori di fisica e `ui.js` disegna il pannello.

| Codice | Effetto | Scrive nel salvataggio |
|---|---|---|
| `bignamino` | elenca tutti i codici divisi per famiglia, con gli alias | no |
| `grimaldello` | apre tutte le 59 tappe e le dieci zone, liberando gli amici che le ultime tappe richiedono, e assegna i quattro stivali con basso e fondina | sì |
| `gattabuia` | svuota la gattabuia per la sessione: mostra e arruola tutti e 30 gli amici, senza toccare il salvataggio | no |
| `sbobbapizza` | sbobbapizza infinita: i tiri non consumano le fette raccolte (interruttore) | no |
| `guanti` | i guanti di Brisé: invulnerabilità, le cadute nel vuoto non tolgono vite (interruttore) | no |
| `gattone` | il pranzo di Paolone: barra della salute piena, senza toccare le sette vite | no |
| `forno [numero]` | il forno di Paolone: fette di punteggio, non munizioni (default 30) | no |
| `frateivan` | pax et sbobbapizza: barra della salute piena e trenta fette in mano, subito | no |
| `sindacopo` | Sindacopo il barbalbero: Grisbino alto ×2,4, con salto più lungo (interruttore) | no |
| `lumachino` | il lumachino Ciriaco: Grisbino ×0,34, più rapido ma con salto più corto (interruttore) | no |
| `antirazzo` | l'AntiRazzoPupazzo: salto ×2,2 e gravità ×0,45 (interruttore) | no |
| `rapa` | testa da rapa di Rapa Nui: testa ×2,1, il resto del corpo invariato (interruttore) | no |
| `stivali` | gli stivali di Grisbino: velocità ×2,5 (interruttore) | no |
| `glassato` | il Fantasma del Natale glassato: ferma i nemici dove sono (interruttore) | no |
| `baba` | il babà del re dei sogni: tempo al 35 per cento (interruttore) | no |
| `nightclub` | il night club di Rapa Nui: luci da festa sulla scena (interruttore) | no |
| `grandine [numero]` | grandine di sbobbapizza: fette che cadono dall'alto (default 24) | no |
| `doppelganger <nome>` | Navi il doppelganger: giochi con un amico, con la sua arma | no |
| `saloon <numero o nome>` | il Dream Saloon di Pittolo: salta a una tappa, anche bloccata | no |
| `esorcismo` | spegne tutti i codici attivi, sblocchi esclusi | no |
| `nanna` | chiude la console e riprende il gioco | no |

Ogni codice ha anche alias inglesi e nomi banali accettati come scorciatoia: `sblocca`, `amici`, `fette`, `dio`, `cuori`, `pizza`, `vai`, `gigante`, `piccolo`, `luna`, `testa`, `turbo`, `congelati`, `lento`, `disco`, `pioggia`, `avatar`, `miracolo`, `reset`, `chiudi`, `comandi` e `help`. `findCommand` risolve entrambi i nomi verso lo stesso comando, e il bignamino stampa gli alias accanto a ogni codice.

Due famiglie, come nei platform 3D a 64 bit. I codici dei conti sistemano i numeri: `grimaldello` segna completate tutte e 59 le tappe, quindi anche le quattro lezioni, libera gli amici che la tappa finale pretende e mette `progress.boots` a 4 con `kit` completo, quindi le dieci zone si aprono a cascata perché ogni blocco guarda l'ultima tappa del precedente; `gattabuia` svela tutti e trenta per la sessione, senza scriverli nella raccolta; `sbobbapizza` toglie il consumo delle munizioni; `gattone` riempie la barra della salute della vita in corso senza toccare i cuori. I codici di fisica cambiano misure e tempo: `sindacopo` e `lumachino` si escludono a vicenda, `antirazzo` alza il salto e abbassa la gravità, `rapa` ingrandisce solo la testa, `stivali` moltiplica la velocità, `baba` rallenta il tempo del gioco e non l'interfaccia, `glassato` ferma solo i nemici lasciando attive fette, casse e portali, `nightclub` colora le luci esistenti senza aggiungere geometria.

Le regole di persistenza sono esplicite: i codici di fisica vivono nella sessione e spariscono al ricaricamento, mentre `grimaldello` scrive nel salvataggio perché il suo mestiere è cambiare l'avanzamento. `runCheat` restituisce `save: true` solo per quello, e `main.js` chiama `persist()` solo in quel caso. `gattabuia` sta nel mezzo: accende `state.revealFriends`, quindi il codice mostra e arruola tutti e trenta nella sessione, ma `progress.friends` non viene toccato, e alla partita dopo la raccolta torna ai soli amici davvero liberati. Anche la schermata della raccolta legge una copia con gli amici svelati, non il salvataggio. Il codice `saloon` forza l'ingresso anche in una tappa bloccata, senza sbloccare il resto; `doppelganger` riusa `buildFriendAvatar` e l'arma personale dell'amico, quindi non inventa modelli.

Non c'è nessuna difesa contro chi modifica il salvataggio: il gioco gira nel browser e questa console è dichiarata, non nascosta. L'unica accortezza è che i codici non possono rompere il salvataggio, perché `normalizeProgress` continua a filtrare amici inesistenti e cimeli inventati al caricamento. `test-cheats.mjs` copre stato, moltiplicatori, fisica del salto, sblocchi, alias, il bignamino, comandi rotti, collegamento del tasto e presenza del pannello nel DOM.

## Raccolta amici

Il menu apre `Raccolta amici`: 30 schede, una per amico, con modello 3D che gira nella scheda. Le descrizioni stanno in `src/codex.js` e rielaborano la lore del libro: chi è il personaggio, il suo ruolo nella band, il mondo in cui compare e una battuta.

Un amico non ancora liberato non mostra nulla di sé: nome, titolo, mondo, strumento, arma, lore e battuta diventano `???` in ogni punto della scheda, compresa l'etichetta per i lettori di schermo, e la striscia colorata diventa nera. Anche il modello è una sagoma nera, dipinta con un solo materiale `MeshBasicMaterial` non illuminato su ogni pezzo, su un fondo chiaro che la rende leggibile: si vede il profilo, non i colori, i vestiti o gli attrezzi. La vista ricava i testi da `hiddenCodexEntry()` in `src/codex.js`, che restituisce una copia mascherata senza toccare la scheda vera, mentre il visore riceve `silhouette: !entry.freed`. Il conteggio `Amici liberati: X/30` resta visibile perché non rivela nessuno.

La scheda nomina anche l'arma personale dell'amico, la stessa che usa quando scende in campo al posto di Grisbino.

La raccolta ha anche i sette boss della gabbia, in fondo alla fila e con il bordo dorato: compaiono solo a gabbia svuotata, cioè quando `progress.bossrush.cleared` vale sette, che è il massimo di boss battuti in una sola partita. Non serve un campo nuovo nel salvataggio: il record della gabbia lo tiene già, e `bossRushCodexUnlocked()` in `src/boss-rush.js` chiede la partita chiusa più i sette abbattuti, quindi un tentativo fermo al quarto boss non sblocca niente e non lascia caselle vuote che anticipino la sorpresa. Le schede stanno in `BOSS_LORE` in `src/codex.js`, una per slug, con titolo, mondo, descrizione e battuta; un test controlla che gli slug seguano l'ordine di `BOSS_RUSH_BOSSES`, così la stessa tabella decide nomi, tipi, colori e cuori in un posto solo. La riga sopra la descrizione dice dove si incontra il boss, a che punto della fila sta e quanti cuori ha, al posto di strumento e arma; la natura non c'è, perché `natureSummary()` conosce solo gli amici. Il conteggio diventa `Amici liberati: X/30 · boss della gabbia: 7`.

Il modello del boss nella scheda non è un secondo modello da mantenere: `buildBossModel()` in `src/models.js` costruisce la creatura del suo tipo ingrandita a 2.1, sostituisce il gatto coi guanti al posto della creatura generica e mette in mano l'arma del repertorio, e lo usano sia `Boss` in `src/entities.js` sia il visore con `viewer.showBoss(entry)`. Prima la scala 2.1 era scritta in due punti di `entities.js` e il gatto veniva ricostruito a mano nel costruttore: due copie che potevano divergere. L'inquadratura è `VIEWER_FRAMES.boss`, più larga e più alta di quella degli amici, perché un boss è lungo il doppio e con la camera da amico si vedrebbe solo il tronco. Svuotando la gabbia il pannello di fine partita lo dice: `I sette boss hanno ora una scheda e un modello nella Raccolta amici.`

Il visore è un secondo contesto WebGL creato su richiesta (`src/panel-viewer.js`), con `alpha: true` per la trasparenza. La rotazione la aggiorna il loop principale con `ui.updatePanelModel(dt)`, chiamato a ogni frame e non solo durante il gioco: prima restava dentro `step()`, quindi con la raccolta aperta il modello non veniva mai disegnato e il riquadro mostrava solo il gradiente. `openCodex` dimensiona il canvas e disegna subito il primo frame; gli amici non liberati mostrano la sagoma nera del modello, non un riquadro vuoto, e il visore usa lo stesso prop dell'arma che compare in campo. Se WebGL manca o fallisce, il visore si spegne e la scheda resta utilizzabile: il testo non dipende dal 3D.

## Il libro nel gioco

Il menu apre `Il libro`: un lettore a due facciate dentro il gioco, non una pagina web a parte. Il testo viene dal `Ciclo di Grisbino`, ricostruito riga per riga: 146 capitoli numerati in romano più cinque epiloghi, senza indice, frontespizio e introduzioni, che restano fuori dal libro. Il testo sta in `src/book-data.js` (298 KB di stringhe), la regia degli sblocchi in `src/book.js`, la resa in `src/book-viewer.js`.

I capitoli non si aprono tutti: ognuno appartiene a un blocco di quindici o quattordici capitoli, un blocco per zona nell'ordine in cui si gioca (zona 1 capitoli I-XV, zona 2 XVI-XXIX e così via, epiloghi con l'ultima zona). Un blocco si apre solo quando tutte e cinque le tappe della zona sono finite in `progress.best[id].done`, la stessa regola del 100% che usano le porte e il finale. Le citazioni `chapter:` delle tappe restano un'informazione sulla scheda e non decidono l'ordine: sono tematiche e sparse, la zona dei sogni cita capitoli che stanno in mezzo al libro.

L'impaginazione non indovina i caratteri per riga: `book-viewer.js` scrive i paragrafi in un metro invisibile (`#book-measure`) con la stessa larghezza, lo stesso font e gli stessi margini della facciata, legge `scrollHeight` e chiude la pagina quando il testo supera l'altezza. `packIntoPages` in `book.js` fa il resto, spezzando i paragrafi lunghi sulle parole. Se la misura non è disponibile, il lettore ripiega su un tetto di caratteri invece di mostrare una pagina vuota. Le misure sono in px e non in percentuale proprio per questo: su schermi stretti il CSS passa a una facciata sola (`--book-columns: 1`), che il lettore legge con `getComputedStyle` prima di impaginare.

Lo sfoglio si fa con i pulsanti, con le frecce o con il tocco sulle due metà della pagina; il foglio si solleva con una rotazione di 24 gradi e ricade, 320 ms, spenta da `prefers-reduced-motion`. Il libro non entra nel bundle iniziale: `openLibrary` carica `book.js` e `book-viewer.js` con un `import()` dinamico al primo clic, e se il pannello si chiude mentre i moduli arrivano non si apre niente. Da telefono il libro si apre già senza lucchetti: `readableProgress()` in `book.js` segna tutte le tappe come finite, perché senza partita non ci sarebbe niente da completare e il lettore mostrerebbe solo la pagina d'attesa. Il punto di lettura resta in memoria per la sessione: chiudendo e riaprendo si torna allo stesso capitolo e alla stessa facciata, non si torna all'inizio. Il libro non scrive niente nel salvataggio: gli sblocchi vengono dalle zone, il segnalibro è comodità.

Le due introduzioni (la `Prefazione` del critico letterario e la `Prefazione (quella vera, stavolta)` del co-autore) stanno in una pagina a parte, `public/introduzioni.html`, raggiungibile dal menu e dall'intestazione del lettore: due sezioni distinte, una sotto l'altra, stesse palette e stesso font del gioco.

Due scelte di edizione vale la pena dichiararle. La prima: la radice SBVR diventa SBOBBA, quindi Sbvrropizza è sbobbapizza, Sbvrzia è Sbobburza e il capitolo CXLV parla di Sbobbapizzus; la sostituzione è meccanica e conserva maiuscole e suffissi. La radice non censurata sburro* (sburropizza, sburrolatte, megasburropizzaburone) e i nomi Sburza, Sburrizia e Sburrius restano come sono, perché non cominciano per SBVR: la censura è cosmetica e volutamente incoerente. In `src/progression.js` c'è una sola occorrenza della grafia SBVR, dentro `FRIEND_NAME_ALIASES`, come chiave di migrazione per non perdere l'amica nei salvataggi già scritti: in nessun punto del gioco quel nome si vede.

La seconda: sei paragrafi del libro giudicati non adatti a chi gioca (due nel XV, uno nel XXXVII, uno nel LXXI, uno nel LXXII, uno nel CXXVI) hanno un paragrafo `[REDACTED]` sopra di sé. Il testo sotto resta intatto: il marcatore avvisa, non cancella. I passaggi al limite ma non abbastanza da segnalarli (doppi sensi, ubriachezza, droga nominata e mai usata, battute sul sesso) restano dove sono.

Alla stessa famiglia appartiene la sindaca di Gossolombolo, SindaKa: il nome compare nelle schede delle tappe, nei boss di fila, nelle battute del libro e nel cimelio del manifesto, con la grafia SindaKa usata anche a inizio frase.

Nel lettore, sotto le due facciate, sta un timbro: `Redatto in conformità alla legge di trasparenza «Jeffrey Grisbin Act I»`. Il testo viene da `CENSOR_NOTE` in `src/book-viewer.js`, una sola costante usata anche come tooltip dei paragrafi oscurati, e il pannello lo riempie al montaggio, quindi la frase non è duplicata nell’HTML. I paragrafi `[REDACTED]` prendono la classe `book-censored` e si vedono come una barra nera con la scritta in chiaro. La regola CSS vale sia per `.book-page-text` sia per `.book-measure`: se cambia l’altezza della barra deve cambiare anche nel metro invisibile, altrimenti l’impaginazione conta un’altezza e ne mostra un’altra. Con `prefers-reduced-motion` e sul telefono il timbro resta identico, cambia solo la larghezza delle facciate.

## Collezionabili

Ogni livello nasconde tre cimeli (quattro nell'Archivio), per un totale di 60, elencati in `src/collectibles.js`: quattro per regione più quattro per ciascun livello dell'Archivio. La rotazione degli indici garantisce che le cinque tappe di una regione coprano tutti e quattro i cimeli. Sono entità `Relic` in `src/entities.js`, con modello su piedistallo, anello a terra e raccolta a contatto; la classe è distinta dalle fette, che restano gialle e piatte.

Raccoglierli scrive `progress.collectibles[id]`, mostrato in `Collezionabili` con nome e descrizione per i trovati e con la regione per i mancanti. `normalizeProgress` elimina id sconosciuti, quindi un salvataggio non può inventarsi cimeli.

## Modelli dei cimeli

I sessanta cimeli non condividono più la stessa gemma. Ognuno ha la sua sagoma in `src/relic-models.js`: una tabella di primitive per slug (plettro, flauto, scontrino, badile, campana, moai, manoscritto, rosario), costruita con scatole, cilindri, coni, sfere, anelli e dodecaedri, facce piatte e niente lisce, nello stile del resto del gioco. Quindici cimeli ricorrono in due regioni con lo stesso oggetto: `RELIC_TWEAKS` aggiunge a ciascuno il pezzo che distingue la seconda versione (l'antenna sul flauto, il nastro sul badile, il timbro sul bob, l'adesivo sulla brochure), così i sessanta id danno sessanta modelli diversi e non cinquantacinque.

La tabella resta disegnata a occhio, quindi il bottone viene 0,20 e il flauto 0,92: `relicExtent` misura i pezzi (compresi gli angoli di Eulero, perché un flauto coricato è largo e non alto) e `buildRelicModel` riscala il gruppo su un ingombro comune di 0,56, appoggiando il punto più basso a `-0,16` e centrando il modello sull'asse di rotazione. Senza questa misura due cimeli sullo stesso piedistallo sembrano di due giochi diversi. I pezzi si spostano, la scala del gruppo resta quella dichiarata, e i test leggono `relicScale` e `relicSize` invece di fidarsi dell'occhio.

Nel pannello `Collezionabili` l'elenco è fatto di bottoni: scegliendone uno, il cimelio compare nel riquadro 3D con la sua scheda (nome, descrizione, stato). I cimeli non ancora trovati mostrano la sagoma nera, come gli amici non liberati: si vede la forma, non i colori. Il canvas del visore è uno solo e viaggia fra la scheda amico e la scheda cimelio, quindi la pagina tiene due contesti WebGL in tutto, quello del gioco e questo.

## Minigiochi e porte bonus

Ci sono **20 porte opzionali**, nei livelli 2 e 4 di ogni blocco. La rotazione comprende tre giochi ispirati alla struttura dei sub-game da cabinato, con implementazioni e temi originali:

- **Duello lampo** (Quick Draw): aspetta «ORA!» e premi `Spazio`, `E` o `Invio`; una partenza anticipata assegna il round alla CPU. Vince chi ottiene due round.
- **Rally Sbobba-bombe** (Bomb Rally): muoviti con `A/D` o le frecce e premi `Spazio` o `E` vicino alla bomba per respingerla. Primo a cinque punti contro la CPU.
- **Volo radente** (Air Grind): `Spazio`, `W` o `Su` per saltare, `S` o `Giù` per abbassarti. Schiva rocce e sbarre, raccogli fette e raggiungi il traguardo con tre vite.

Nella build apk, su touch, i minigiochi usano levetta, `SALTO/PLANA` e `ATTACCA`; Start sospende il gioco. La levetta controlla le direzioni e, in Volo radente, salto e abbassamento.

Le porte hanno difficoltà crescente, dai tier 1 ai 7. Anello e disco sono gialli, con base color bronzo; dopo la vittoria le tonalità gialle sono più chiare. Il portale d'uscita principale conserva invece l'anello magenta. Prima della scoperta la mappa mostra soltanto una porta nascosta, senza rivelare il minigioco. Dopo la prima visita puoi rigiocare dalla regione corrispondente. La prima vittoria dà `25 × tier` fette. Non dà più cuori: il massimo di Grisbino è fisso a sette, quindi `grantDoorReward()` restituisce `heartGained: false` e il pannello non promette più un cuore. Ogni vittoria aggiunge anche le cariche del potere legato a quel tipo di minigioco: la prima sblocca il potere, le successive si sommano fino a 5. Le fette vinte dal menu passano al livello successivo. I replay non duplicano le fette del primo premio, ma continuano a dare cariche. Le fette bonus non contano negli obiettivi «indizi».

## Salvataggi su file `.grisb`

Il salvataggio rapido resta nel `localStorage`, chiave `grisbino3d:v1`, migrata alla versione 3: a `best`, `friends`, minigiochi, bonus e poteri si aggiungono `collectibles`, `boots` (0-4) e `kit` (basso e fondina), più `waves.best`. Il campo `maxHearts` resta accettato fra 3 e 7 ma viene normalizzato a 7: le vite del gatto sono una regola, non un premio. Un profilo senza questi campi viene normalizzato senza errori: `boots` mancante vale 4 e `kit` completo, perché i salvataggi precedenti alla zona 0 vengono da un Grisbino già vestito.

Dal menu, e dalla pausa, `Salvataggi` apre il pannello dei file. `Scarica salvataggio` produce un file `.grisb` di tre righe:

```
GRISBINO SAVE 1
{"savedAt":"...","game":"grisbino-3d","payload":{...}}
#fnv1a64:0123456789abcdef
```

L'hash FNV-1a a 64 bit copre intestazione, JSON e un sale fisso. Il caricamento ricalcola l'hash, rifiuta il file se non coincide, e poi rivalida la struttura: livelli e cimeli noti, amici esistenti, cuori 3-7, valori entro i limiti, e coerenza dell'avanzamento (una tappa completata richiede la regione precedente chiusa, e dentro la zona la tappa precedente). `canonicalProgress()` produce un payload ordinato, quindi due salvataggi identici danno lo stesso file.

Il limite va detto chiaro: il gioco gira nel browser e il codice è pubblico, quindi un attaccante che ricalcola l'hash può fabbricare un file valido. L'hash ferma modifiche manuali e corruzioni, non una manomissione determinata. Non esiste un segreto da custodire lato client: l'unica alternativa sarebbe una firma con chiave segreta su un server, che romperebbe anche il requisito di caricare i salvataggi altrui. I controlli di coerenza riducono il danno, non lo eliminano. Il caricamento di un file fatto da un'altra persona funziona, perché nulla nel formato è legato alla macchina.

## Audio

Due motori, nessun file audio. Il primo è `audio.js`: sintetizzatore WebAudio a forme d'onda, sempre disponibile, usato per gli effetti di gioco e come riserva immediata. Il secondo è il banco retro Tone.js in `audio-engine.js`: campioni di tamburi, pad e impatti generati a runtime con DSP deterministico (`audio-samples.js`), sintesi per basso, tastiera e melodia, riverbero e delay sul bus.

La home suona `playMenuMusic()`: trentadue battute di boom bap a 88 BPM costruite da `homeTheme()` in `audio-arranger.js`, circa 87 secondi di loop. I tamburi stanno in `boom-bap.js`, quattro groove scritti a mano su griglia di sedicesimi (`dust`, `ghost`, `drift`, `space`), quattro battute ciascuno, con maiuscole per gli accenti e fantasmi di rullante in levare. Il tema li alterna in sezioni riconoscibili: due battute di intro con un ride ogni due, due di salita con pedaliera e cassa, otto di `dust`, quattro di `ghost`, due di `space` quasi senza batteria, due di build con rullante in crescendo, dodici di `drift` che chiude il giro. Il basso è hip hop, non rolling: fondamentale lunga, quinta di risposta, ottava in chiusura, con figure più rade nel break. Pad con nona e motivo di due battute sono gli stessi del giro armonico, ri-temporalizzati sulla griglia del boom bap. Lo stesso giro e lo stesso motivo tornano in versione drum and bass: `homeThemeDnb()` in `audio-arranger.js` li risuona a 174 BPM, con groove two-step, rolling, break e drop presi da `src/dnb.js`, trentadue battute per 44,1 secondi e 920 eventi. Il motivo resta sulle posizioni in battiti del tema, con la sua coda a specchio nel drop: il remix è più veloce perché le battute sono più corte, non perché le note sono più strette. Comprimerlo a metà, come faceva la prima versione, lo portava a suonare la seconda metà sopra l'accordo della battuta precedente, e a orecchio il lead risultava leggermente calante: adesso ogni nota del remix cade su una posizione del tema e porta la stessa altezza, e `test-dnb.mjs` lo confronta nota per nota con la partitura originale. È la traccia «Tema della home · remix drum and bass» del pannello OST.

Il carattere non viene dal campione ma dal tempo: `boomBapHits()` applica uno swing di 0,18 passi sui colpi morbidi fuori dal battito (hi-hat in levare, fantasmi, ride, clap, pedaliera) e lascia cassa e rullante dritti, altrimenti il groove perde il riferimento e suona solo in ritardo. Sopra lo swing c'è un'umanizzazione deterministica, un hash del numero di battuta e del passo: sposta ogni colpo di meno di 0,03 passi e la velocity di più o meno il 4%, quindi il loop non è una griglia ma due esecuzioni danno gli stessi eventi, e i test restano stabili. Due battute contengono passi frazionari scritti a mano (6,6 in `ghost`, 11,4 in `drift`), il tipo di cassa appena dopo il battito che si sente nei break campionati. Al banco campioni servono ancora clap e ride (`renderClap`, `renderRide`), perché un break con soli cassa, rullante e charleston resta povero.

Il rullante non è una sinusoide: `renderSnare` fa un crack di rumore passa-banda (150 Hz - 6,2 kHz) e un corpo di pelle di 25 ms con due parziali ravvicinate, coda di rumore a 0,75 volte la decay e campione di 0,41 s. Il rapporto tra tono e rms nella finestra d'attacco è 0,25, quindi il tamburo non suona una nota, il livello di picco è normalizzato a 0,84 e la coda arriva in fondo al campione, senza tagli. Una sinusoide a 185 Hz con coda lunga, in un tema che ha 70 rullanti e 93 fantasmi in quarantaquattro secondi, resterebbe una nota fissa sopra accordi in la minore con nona, e il fantasma a un semitono dall'accordo: quella è la cacofonia che il rumore evita.

In `audio-engine.js` la batteria usa sei voci per tamburo invece di un `Player` solo. Con una voce, ogni nuovo colpo riavviava lo stesso `Player` e tagliava la coda del colpo precedente: nel giro della home succedeva 153 volte in quarantaquattro secondi, 42 con ampiezza sopra 0,05 e 14 sopra 0,1, cioè un "tac" secco sopra il groove nei sedicesimi del build e nei fantasmi dell'amen. Le voci girano a rotazione e hanno `fadeOut` di 12 ms quando vengono riusate. `test-audio.mjs` controlla il rapporto tono/rms, la lunghezza del campione, il picco, la coda e le sei voci per tamburo.

Le musiche dei livelli arrivano dagli stessi dati `{root, bpm, pat}` di sempre, riletti dal banco campionato invece che dalle forme d'onda.

Ogni zona ha il suo kit di suoni, e la traccia resta quella. `audio-kits.js` tiene sedici kit parametrici, dieci di zona più sei nati per i brani (quattro del tema del mago, il `thrash` di «Rosso Marte» e il `battaglia` dell'ultima tappa): cassa, rullante, fantasma, charleston chiuso e aperto, clap, ride, pad, basso (con la seconda voce `top`) e melodia. Il kit non è un pacchetto di campioni da scaricare: sono numeri per il DSP deterministico di `audio-samples.js` (tono e coda della cassa, quota di rumore del rullante, taglio degli hat, brillantezza del pad) e per i synth Tone (forma d'onda, filtro e coda del basso, forma d'onda della melodia). Cambiare zona costa la rigenerazione di otto campioni e tre pad, una volta per kit, non per livello: `buildSampleBank` mette in cache per id, `applyKit` libera i vecchi `Player` e il `Sampler` e ricarica il banco. I cinque livelli di un blocco condividono lo stesso kit, quindi dentro la zona il carattere resta coerente e cambiano solo tonalità e BPM.

### L'amplificatore non tocca più la musica

L'amplificatore non tocca il tempo della musica: `startMusic(track)` consegna al motore la traccia del livello così com'è, e `zone0Music(variant)` non conosce alcun fattore di velocità, quindi il brano tiene 110 BPM in tutti gli otto livelli della zona 0, mentre il primo livello della zona 1 ha un brano suo. Accelerare il pezzo all'accensione lo farebbe ripartire da capo proprio mentre il giocatore corre, e con la zona 0 in 6/4 a 110 BPM l'accelerazione stonerebbe con la batteria scritta a mano nel file. L'amplificatore resta quello che serve davvero: accende il checkpoint, cura, ricarica i colpi, e lo dice con «Amplificatore acceso. Checkpoint salvato. Colpi ricaricati.». `test-amplificatore.mjs` controlla il comportamento del checkpoint e verifica che nel codice non ci sia nessun aggancio a un fattore di velocità, compreso `src/music-tempo.js`, che il repository non contiene.

| Zone | Kit | Nome | Carattere |
| --- | --- | --- | --- |
| band, gossolombolo | paese | Paese e palco | caldo, di casa: la band che prova nel bar |
| lodigiani | salotto | Salotto della magione | elegante e brillante, da biblioteca con lampadario |
| natale | campanelle | Campanelle e neve | cristallino, con charleston da campanello |
| sogni | onirico | Bosco dei sogni | ovattato e profondo, senza bordi netti |
| west, pittolo | saloon | Deserto e Dream Saloon | spaghetti western: legno secco, frusta, fischio e chitarra tremolante |
| torneo | ring | Torneo e night club | grosso e aggressivo, cassa da impatto |
| indagini | noir | Indagini e cabaret | jazz da ufficio in penombra: spazzole e contrabbasso |
| silicio, rapanui | digitale | Silicio e 5G | freddo e metallico, tutto attacco e niente coda |
| carpaneto | agreste | Campagna e monastero | rurale, cassa di legno e organo di paese |
| finale, marte | epico | Marte e il Benaco | ampio e profondo, coda lunga da ultima corsa |
| (nessuna zona) | thrash | Thrash e doppia cassa | cassa secca, rullante in faccia, chitarra satura e nessuna coda |

### Il deserto suona western

La zona di Pittolo (`west`, più la tappa legacy `pittolo`) suona un banco `saloon` da spaghetti western, non un pianoforte da saloon, e il carattere viene dalla povertà del banco, non da campioni nuovi. Cassa con tonfo sordo e click quasi spento (0,1), rullante di legno con tono alto 268 Hz e molta più pelle che fruscio (`noiseMix` 0,38), fantasma ridotto a una bacchetta sul legno di 45 ms, spazzole al posto del charleston (20 ms con taglio a 4800 Hz, il più scuro di tutti i banchi), clap corto come uno schiocco, ride scuro a 372 Hz, pad buio e lungo 2,6 secondi per l'aria del deserto, contrabbasso tondo (basso `sine` con filtro a 210 Hz) e melodia di fischio (`lead` `sine` al posto della tromba `sawtooth`). I livelli della zona stanno su `{root: 58, bpm: 124, pat: 2}`: il banco cambia, la traccia no.

La fondamentale del metallo arriva dal kit: `ride.base` è dichiarato in tutti i banchi (520, 470, 720, 860, 600) e `renderRide()` lo legge, con 520 come valore di serie. Il deserto prende il suo metallo basso a 372 Hz e ogni altro banco tiene la sua base invece della stessa per tutti. `test-kits.mjs` controlla il carattere del kit del deserto, che il valore di serie non sia cambiato e che una base impossibile torni al riferimento.

Il kit viaggia dentro `music.kit`, quindi non serve toccare il bridge: `levels.js` lo risolve dal blocco (`kitFor(block.id)`) e per i cinque livelli legacy dal loro id. Le eccezioni sono «Rosso Marte» e «La gara di bob», che portano `kit: 'thrash'` e `kit: 'battaglia'` insieme al loro brano: il blocco resta per la musica di riserva, ma la tappa suona il banco del pezzo che suona. Un id sconosciuto non inventa niente e torna al paese. La home usa il kit `paese`. `playMidiLevel(url)` è pronto per i file `.mid`: `@tonejs/midi` legge le note, il canale 10 e i nomi delle tracce decidono la batteria, ogni nota viene instradata al synth giusto e il trasporto va in loop continuo. Al cambio traccia `Tone.Transport.cancel()` azzera gli eventi vecchi.

### I brani scritti: la zona 1 e il tema del mago

Il gioco suona anche i due brani che Tommaso ha scritto per la zona 1, `gto` e `gt`, cioè «Grisbino's Theme/Olson» e «Grisbino's Theme»: due versioni dello stesso pezzo, 17 battute in 8/4 a 90 BPM, divisione 96 e un solo cambio di tempo. `gto` ha 1549 note su cinque parti, `gt` 1601 su sette: cambiano il contrappunto e la linea acuta, restano basso, accordi, batteria e lunghezza, 90,667 secondi esatti. Il frammento che dà il secondo nome a `gto` è una cover del tema di «Olson» dei Boards of Canada, risuonata a mano dentro il brano: nessun audio del disco originale entra nel gioco, e i crediti la dichiarano con autori ed etichetta. I dati stanno in `src/midi-charts.js`, con lo stesso formato del brano di apertura (`zone0-chart.js`): `[millisecondi, voce, nota MIDI, durata]`, tempi già calcolati dal file, quindi niente tick da convertire e nessuna velocità variabile da inseguire. Il canale 3 del MIDI diventa il basso, lo 0 e il 4 gli accordi (nel `gt` anche il 6), il 2 la melodia (nel `gt` anche il 5), il 9 la batteria.

I tamburi sono l'unico punto in cui il file non passa così com'è. Il MIDI usa la batteria General MIDI, tredici pezzi, mentre il banco del gioco ne ha otto: cassa 36, rullante 38, clap 39, fantasma 40, charleston chiuso 42, in pedale 44, aperto 46, ride 51. `DRUM_FOLD` porta i pezzi mancanti sul più vicino che esiste (cassa acustica 35 sulla cassa, tom 47 e 50 sul rullante, tom 48 sul fantasma, tom 45 sul clap, crash 57 sul ride, wood block 76 sul charleston chiuso) invece di lasciarli cadere nel ripiego dei synth ritmici, che con una nota sopra il 40 suonerebbe un charleston al posto di un tom. Le due casse e i due rullanti restano distinti.

Sui timbri, invece, il modulo non decide niente: `midiChartMusic()` restituisce `timbres: null` e il brano suona con il banco di sample della zona in cui si trova, perché `startMusic()` passa a `playChartLevel()` il `kit` del livello. La stessa partitura in zona silicio diventa digitale, in zona west diventa saloon, in zona finale diventa ampia. È la stessa regola del brano di apertura, con una differenza: là i timbri cambiano da livello a livello perché c'è una tabella di variazioni, qui non ce n'è bisogno, il kit della zona fa già il lavoro.

La distribuzione dei due brani la decide `levelMusicChart()`. Il primo livello della zona 1, `band-1`, suona sempre `gto` (`ZONE1_CHART`): è l'apertura della zona, non si sorteggia. I quattro livelli che restano del primo blocco continuano sul brano di apertura con le variazioni 1-4. Le altre nove zone, 45 livelli di cui 43 sorteggiati perché due sono del mago, pescano a ogni caricamento della pagina: cinque fette su cento per `gto`, cinque per `gt`, novanta senza brano nuovo e quindi con la griglia procedurale. Al massimo un brano per livello, la zona 0 e l'Archivio non pescano mai. Il sorteggio usa un'impronta FNV-1a di seme di sessione più id del livello, quindi dentro una partita un livello tiene sempre la stessa musica, anche mettendo in pausa o ricaricando, e cambia solo ricaricando la pagina. Con un sorteggio fisso per livello, provato prima di scegliere questo, `gt` non capitava in nessuno dei 45 livelli: con il seme di sessione ogni brano finisce in media su 2,3 livelli per sessione, e in circa una sessione su dodici uno dei due non esce affatto. Il limite è dichiarato, non nascosto.

`startMusic()` in `main.js` è generica: qualunque `chart` diverso da `zone0` passa da `midiChartMusic(track.chart)`, e se il brano non esiste la traccia ricade sul generatore procedurale. `test-midi-charts.mjs` controlla conteggi di note, durata, ordine degli eventi, tamburi dentro il banco, mappatura dei canali, il `band-1` fisso, la quota del cinque per cento sui sorteggi, la stabilità con lo stesso seme e che la zona 0 e l'Archivio restino intatti.

Il terzo brano è il tema di Marie Antoine, `ma`, cioè «Marie Antoine's Theme»: 26 battute in 8/4 a 123 BPM, divisione 96, un solo tempo e nessuna battuta vuota in testa, 1112 note su cinque parti, 101,463 secondi che finiscono esatti sull'ultima nota (1352 eventi una volta aggiunto il raddoppio udibile di cui sotto). Suona con la stessa regola degli altri due, cioè il banco della zona e `timbres: null`, ma la mappa delle voci non è copiata dai brani di zona 1: segue i ruoli del file. Il canale 0 porta il riff di basso in sedicesimi (E1, B1, G1, A1), cioè la chitarra baritona che si sente da sola nell'intro, il 3 il contrappunto centrale e poi gli accordi bassi, il 2 una linea lunga di appoggio a volume più basso, il 4 l'acuto che entra a battuta 10, il 9 la batteria. La mappa dei due brani di zona 1 non vale qui: metterebbe il riff di basso sul sintetizzatore delle tastiere e la melodia sul basso, perché in questo file i ruoli stanno su canali diversi. La mappa segue registro e ruolo, non il numero di canale. Le sei note per battuta che il file scrive come F0 (MIDI 17, sotto il la zero del pianoforte) sono portate a F1, perché a 17 il motore scenderebbe a 43 Hz, sotto la banda dei pad, mentre nel pezzo la figura sta un'ottava sotto i G1 e G2 che le rispondono. Le due tastiere restano distinte di volume, 0,55 e 0,34, perché nel pezzo sono due strati e non due voci pari. Quel registro è anche il motivo per cui, su casse di portatile o di telefono, l'inizio del brano sembrava una batteria sola: il basso sta fra 41 e 65 Hz e 104 delle 124 note delle tastiere stanno sotto il Do3 (130,81 Hz), cioè sotto la banda che quegli altoparlanti riproducono, mentre la batteria ha energia a larga banda e si sente sempre. Il brano non è stato riscritto: `midiChart().audible` aggiunge un raddoppio all'ottava, quindi ogni nota di basso e ogni accordo sotto il Do3 suona anche salendo di ottave intere finché non entra nella banda udibile, mentre l'originale resta al suo posto per chi ha casse vere. Il basso raddoppia sulla voce `bass-top` (un MonoSynth a dente di sega filtrato a 1,1 kHz e attenuato di 5 dB), perché `subBass` è monofonico e due note insieme si ruberebbero il posto; le tastiere sono polifoniche e il raddoppio entra nella stessa voce, a volume 0,46. Gli eventi passano da 1112 a 1352, la batteria resta identica nota per nota, e la regola vale solo per `ma`: `gto` e `gt` hanno il basso fra 73 e 130 Hz e si sentono già come sono scritti. In `src/midi-charts.js` la regola ha un nome e un numero, `AUDIBLE_FLOOR`, `MA_LIFTS` e `liftToAudible`, e `test-midi-charts.mjs` controlla che nessuna nota scritta sparisca e che i tamburi non si muovano. Il crash 1 (49), che il banco non ha, entra in `DRUM_FOLD` e finisce sul ride 51 come il crash 2 dei brani di zona 1: senza quella riga sarebbe passato dal ripiego dei synth e sarebbe suonato come un charleston chiuso.

La distribuzione non è sorteggiata. `levelMusicChart()` guarda i nomi degli amici del livello e dove compare Marie Antoine suona `ma` sempre, con qualunque seme: oggi sono due livelli della campagna, `natale-1` («Ghirlande di caramelle», kit campanelle) e `sogni-2` («La mantide col rossetto», kit onirico). La zona 0, dove il mago insegna, e la zona 1 restano fuori, quindi il tema non scavalca né la scuola né l'apertura della band. La regola sta sui nomi e non sugli id, così un livello aggiunto domani che mette in scena il mago se lo porta dietro senza toccare la tabella, e il sorteggio di `gto` e `gt` resta al cinque per cento sui 43 livelli rimasti. Non è stato ascoltato niente: qui non c'è browser né uscita audio, quindi la resa dei tre brani con i banchi di zona resta da sentire.

Ogni personaggio ha un verso quando raccoglie una fetta: una riga in `voices.js` decide specie e genere, e `audio.js` sintetizza il resto. Gatti `mau` (Grisbino, Brisé, Paolone), papera `qua` per Joe, corvo `cra` per Luca, picchio `tic` per Padre Picchio, canarina `squit` per Susina, coniglio `fii` per Gian, lumaca `slurp` per Ciriaco, rapa `blub` per Didino, albero `grr` per Jacopo, arbusto `shh` per Alexa, androide con tre bip quadri in discesa per ChatGippitì, clacson `bip bip` per Matteo. Gli umani dicono `aaam`: sorgente glottidale filtrata su due formanti, registro grave per gli uomini e acuto per le donne, con una variazione del cinque per cento legata al nome, così Alex e Stefano non hanno la stessa voce. Il verso segue chi è in campo, quindi anche l'amico che ha preso il posto di Grisbino usa il proprio. Un throttle di 55 millisecondi evita che venti fette in fila diventino una marmellata di versi.

Controlli: `initAudio()` sblocca il contesto dentro un gesto utente, `setUnderwaterMode(true)` porta il filtro master a 400 Hz in acqua, in pausa e nei minigiochi, `playSfx('jump'|'collect'|'damage')` suona salto, raccolta e danno, `setMuted` segue il tasto `M`.

Lo spettro del visualizer dell'OST viene da una presa vera, non da numeri finti. Il motore retro crea un `Tone.Analyser` di tipo `fft` da 64 bin e lo aggancia al compressore, che è l'ultimo nodo prima della destinazione: un analyser non ha uscita, quindi ascolta senza cambiare il suono. `getSpectrum()` porta i dB da -100..0 in un valore 0..1 con il fondo a -70 dB, perché sotto quella soglia è il silenzio del contesto e non la musica, e restituisce `null` se l'analyser non esiste, così chi disegna sa distinguere «nessun segnale» da «segnale a zero». La riserva WebAudio fa lo stesso con un `AnalyserNode` agganciato al master, creato la prima volta che serve: spento l'OST non costa niente. `test-audio.mjs` controlla la normalizzazione, il caso senza `Tone.Analyser` e il fatto che il `dispose` liberi anche la presa.

Tone e `@tonejs/midi` non sono in `package.json` né in `package-lock.json`, e `npm ci` in CI installa solo quel lockfile: `audio-bridge.js` li carica a runtime da CDN con `import(/* @vite-ignore */ ...)`. Se la CDN non risponde il bridge resta muto, `status` diventa `failed` e il gioco continua col vecchio motore, senza errori. Per avere tutto nel bundle servono `npm install tone @tonejs/midi` e il lockfile aggiornato: senza quel passaggio i due pacchetti non possono essere importati staticamente.

Il limite da dichiarare: qui non c'è browser né uscita audio, quindi la resa timbrica, la differenza percepita tra i kit e il mix non sono stati ascoltati. I test verificano struttura, routing, conteggi di eventi, cancellazione del trasporto, catena dei nodi con un Tone finto e che i campioni di due kit siano davvero diversi, non il suono. Resta anche il limite del motore di riserva: `audio.js` sintetizza gli effetti e i versi ma non conosce i kit, quindi se la CDN di Tone non risponde le musiche di livello tornano senza carattere di zona.

## Struttura

```
src/
  assets/grisbino-sfondo-menu.svg  illustrazione pastello del menu, JPEG incorporata
  assets/grisbino-ritratto.svg     ritratto con basso e sbobbapizza, PNG su fondo trasparente
  boot.js          doorman: su Android e iOS non importa il gioco e carica la pagina dei pannelli
  mobile-gate.js   riconoscimento di telefoni e tablet, puro e testabile
  mobile.js        pagina da telefono: tomo aperto e OST con il player, senza renderer né loop
  main.js          ciclo di gioco, salvataggi e flusso dei minigiochi
  camera.js        rig in terza persona, mouse e stick destro liberi a 360°, assistente touch
  slices.js        fette come punteggio e serie «di fila»: raccolta, finestra, coda e azzeramento
  projectiles.js   colpi a distanza dei personaggi: tabella per nome, comportamenti, limiti e munizioni
  powerups.js      poteri temporanei: sblocco, cariche, cronometri ed effetti
  damage.js        direzione della sorgente del danno rispetto alla camera
  player.js        movimento, collisioni AABB, salto/planata/TURBO/colpo, vite (`hp`), barra (`health`), carica e stallo del robot
  world.js         generatore procedurale: isole, mappe-arena, lift, trappole e atmosfere
  arena-layout.js  le otto forme delle mappe-arena: piani puri, vincoli di salto e addobbo della piazza
  entities.js      gemme, casse, nemici, boss, proiettili dei boss, amici, checkpoint, portali, porte
  boss-attacks.js  repertorio dei boss per tipo: mosse, tempi, armi in mano e limiti
  levels.js        4 lezioni della zona 0, 50 livelli nuovi, 10 regioni e 5 livelli legacy
  map.js           cartografia globale, coordinate delle sotto-map, path e stato delle regioni
  avatar.js        specie (gatti 7, amici 3, robot 1 con carica), amico di riserva, squadra e caduti della zona
  affinity.js      natura di ogni amico, tipi di nemico e moltiplicatore del colpo
  waves.js         regole delle ondate: conteggi, zone, squadra, cambio comando e record
  allies.js        compagni CPU dell'arena: inseguimento, attacco, vite per specie, carica e caduta
  progression.js   migrazione, sblocchi, requisiti del portale e ricompense
  cheats.js        console dei codici: registro con nomi dalla saga, bignamino, moltiplicatori e sblocchi
  commands.js      elenco unico dei comandi, usato dal riepilogo in pausa
  codex.js         schede dei 30 amici, derivate dalla lore del libro
  intro.js         regole della zona 0: stivali per lezione, posto dello stivale, sogno
  dream.js         shader del sogno: fuoco morbido, bilanciamento caldo, ombre aperte e sole fuori fuoco
  panel-viewer.js  visore WebGL condiviso fra la scheda amico e la scheda cimelio
  collectibles.js  cimeli per regione, assegnazione ai livelli, riepilogo
  relic-models.js  modelli 3D dei sessanta cimeli e misura comune degli ingombri
  cutscenes.js     59 cutscene, scene SVG procedurali e palette delle regioni
  cinema.js        timeline unica dell'apertura: racconto, battute, VS, durate e regia
  versus.js        battute tappa per tappa e posizioni di camera delle inquadrature
  credits.js       titoli di coda: sezioni, licenze e regola dell'ultima tappa
  savefile.js      formato .grisb, hash FNV-1a, validazione e nomi file
  minigame-core.js logica pura dei tre minigiochi
  minigames.js     rendering canvas 2D e input dei minigiochi
  device.js        rilevamento touch, tablet e Safari (serve alla build apk)
  labels.js        cartellini con nome e barra vita sopra i personaggi
  shimmer.js       shader cangiante di gabbie e portale, orologio condiviso
  backdrop.js      fondale pixel art dei pannelli in Canvas 2D, tre modi e un orologio a scatti
  menu-stage.js    palco dei menu: shader GLSL e scena 3D alternativa, un piano per pannello
  book-data.js     il testo del libro: 146 capitoli, cinque epiloghi, due introduzioni
  book.js          sblocchi per zona, citazioni delle tappe e divisione in pagine
  book-viewer.js   lettore a due facciate: misura del testo, sfoglio e indice
  props.js         ingombri dei prop, zone riservate, piazzamento e audit dei collider
  weapons.js       armi personali dei 30 amici: nome, suono, gittata, cono, recupero
  models.js        modelli procedurali Lambert: 30 amici, nemici, tetti con gronda
  retro.js         vertex snapping, render target PSX, dithering e psichedelia
  audio.js         effetti, versi dei personaggi e musica sintetizzati con WebAudio
  voices.js        versi: specie, genere, onomatopea, altezza e formanti
  audio-kits.js     sedici kit: dieci di zona e sei per i brani fuori zona, con la seconda voce di basso
  audio-samples.js campioni procedurali di tamburi, pad, note e impatti, senza file
  boom-bap.js      quattro groove boom bap scritti a mano su griglia di sedicesimi
  dnb.js           quattro groove drum and bass per il remix: two-step, rolling, break, drop
  audio-arranger.js griglie e MIDI convertiti in eventi: routing, tema della home e remix, durata dei giri
  zone0-chart.js   «Jingle Balls», il brano di apertura: 1293 note in 24 battute, in millisecondi, con cinque variazioni di timbro
  midi-charts.js   i tre brani scritti: gto e gt sorteggiati, ma fisso sul mago, mappa dei tamburi, raddoppio udibile
  track-names.js   i quattro titoli dei brani, letti dall'OST e dai titoli di coda
  ost.js           catalogo dell'OST: tracce per zona, ricerca per titolo o sigla, come si suona una riga
  ost-visualizer.js schermo PSX del pannello OST: barre dallo spettro, cime, scansione, cornice
  ost-player.js    coda dell'OST: un giro per traccia, cinque modi di loop, barra e tempi
  ma-remixes.js    cinque riletture del tema del mago: riff baritono, griglia per genere, batteria per genere
  marte-remix.js   «Rosso Marte»: il tema di Grisbino in thrash, due passate, banco thrash
  finale-epic.js   «La gara di bob»: lo stesso tema in assedio, timpani e coro, banco battaglia
  midi-export.js   scrittura del tema della home in Standard MIDI File tipo 1
  audio-engine.js  banco Tone.js: batteria campionata, sub, tastiera FM, lead, filtro master
  audio-bridge.js  caricamento da CDN, gestione del fallback, musica di menu e muffling
  assets/          ritratti SVG; home-theme.mid si genera con npm run midi, non è versionato
  ui.js, input.js, util.js, style.css
  (home a due porte, hub, comandi e tomo vivono in index.html + style.css)
public/
  introduzioni.html  le due prefazioni, una sotto l'altra, in stile retro
test-core.mjs      test Node di dati, progressione, portale e minigiochi
test-input.mjs     test di levetta, tablet, gamepad mock e assenza del pad touch dal sito
test-camera.mjs    test del rig e dei limiti della camera
test-map.mjs       test di regioni, sotto-map, path, navigazione, sblocchi e porte
test-movement.mjs  test di movimento relativo alla camera
test-damage.mjs    test di direzione del danno, callback, timeout e overlay
test-retro.mjs     test di risoluzione, shader e sequenza di rendering
test-features.mjs  test di Grisbino, TURBO, menu, portali, amici, landmark e acque
test-hud.mjs      test di cuori, icone, contatori, titolo e layout touch dell'HUD (apk)
test-avatar.mjs   test della riserva, del cambio avatar e della catena di morte senza ritorno del gatto
test-gameover.mjs test della fine della fila, della schermata GAME OVER e del riavvio della zona
test-zone.mjs     test della persistenza degli amici per zona, della squadra di zona e del codice «amici»
test-affinity.mjs test delle nature, dei moltiplicatori, delle sintesi e dei consigli di squadra
test-waves.mjs    test delle ondate, dell'arena a cunicoli, dei cancelli, degli alleati e del record
test-intro.mjs    test della zona 0: lezioni, stivali, TURBO, portale e consegna
test-dream.mjs    test dello shader del sogno: GLSL, uniformi, limiti, niente velo e ripiego
test-zone0.mjs    test del brano di apertura: note, variazioni, timbri e aggancio ai livelli
test-midi-charts.mjs test dei tre brani scritti: note, tamburi, sorteggio, tema del mago, raddoppio udibile e kit della zona
test-boss-attacks.mjs test dei repertori: mosse per tipo, avvisi, armi, proiettili e invulnerabilità
test-chat.mjs     test dell'aspetto di ChatGippitì: modello, sagoma, ritratto e verso
test-menu.mjs     test del menu: emblema, pulsante di ripresa, tagline assente e comandi in finestra
test-home.mjs     test della home a due porte e del palco: piani alternati, camera, diorama, CSS e filo con main
test-cinema.mjs   test della regia: timeline, durate, inquadrature, aerea e ritorno al gioco
test-preview.mjs  test dell'anteprima dei link: description breve, open graph coerente, niente build né APK
test-ost.mjs       test del catalogo OST: tracce per zona, brani scritti, remix della home, ricerca per nome, peso
test-dnb.mjs       test del remix drum and bass: groove nella griglia, stesso materiale del tema, lead sulle posizioni del tema, strada dal pannello
test-versus.mjs   test delle 153 battute, dei tempi e delle posizioni di camera
test-credits.mjs  test dei titoli di coda: sezioni, licenze, font, ultima tappa, titoli dei brani e label nel menu
test-slices.mjs   test delle fette come punteggio: contatore, drop, nessuna spesa e HUD
test-projectiles.mjs test dei colpi per personaggio: tabella, comportamenti, traiettorie e munizioni
test-slice-streak.mjs test della serie di fette: somma, finestra, coda, azzeramento e pannello laterale
test-powerups.mjs test di sblocco, cariche, cronometri, effetti, HUD e scudo
test-savefile.mjs test di hash, round-trip, rifiuto delle manomissioni, limiti e nomi file
test-collectibles.mjs test di cimeli, copertura delle regioni, registrazione e riepilogo
test-relic-models.mjs test dei sessanta modelli, varianti, misura comune e visore della scheda
test-codex.mjs    test di completezza e forma delle 30 schede amico
test-cutscenes.mjs test di copertura delle 59 cutscene, testi, scene e markup SVG
test-panels.mjs   test di riepilogo comandi, raccolta, collezionabili, regia e salvataggi
test-roofs.mjs    test di falde, piramidi, gronda, appoggio sui muri e rotazioni degli edifici
test-labels.mjs   test di vita, colori, nomi, visibilità e gestione dei cartellini
test-shimmer.mjs  test di shader cangiante, orologio condiviso, aura e anello del portale
test-backdrop.mjs test del fondale dei pannelli: disegno pixel per pixel, modi, palette e scatti
test-weapons.mjs  test delle 30 armi personali, dei coni di colpo, del recupero e dei prop
test-cheats.mjs   test della console dei codici, dei moltiplicatori e dei comandi
test-friends.mjs  test dei 30 modelli amico: specie, orecchie, ingombri e avatar
test-arena.mjs    test di mappe-arena, lift, trappole, scivolamento e atmosfere
test-arena-layout.mjs  test delle otto forme delle mappe-arena: vincoli, raggiungibilità e addobbo
test-audio.mjs    test del banco campioni, del routing MIDI, del tema DnB e del fallback audio
test-amplificatore.mjs test dell’amplificatore come checkpoint: cura, colpi, messaggio e nessun cambio di tempo
test-audio-toggle.mjs test dell’icona dell’audio: disegno, clic, etichette, HTML e CSS delle tre schermate
test-kits.mjs     test dei kit: parametri, mappatura, livelli, seconda voce di basso e campioni diversi
test-midi.mjs     test del file MIDI esportato: header, tracce, note e coerenza col tema
test-voices.mjs   test dei versi: specie, generi, registri e sintesi su un contesto finto
test-book.mjs     test del libro: capitoli, sblocchi, impaginazione e lettore su un DOM finto
test-props.mjs    test dei collider dei prop, delle zone riservate e del piazzamento su tutti i livelli
test-mobile.mjs   test del blocco da telefono: riconoscimento dei sistemi, scheda con libro e OST, doorman e montaggio dei pannelli su un DOM finto
test-ma-remixes.mjs test dei cinque remix del tema del mago: riff intero, stesura sulla griglia, rimbalzo d ottava, due voci di basso, batteria del banco, dembow, gallop, 303 in sedicesimi, tappeto del drum and bass
test-marte.mjs    test di «Rosso Marte»: forma in due passate, riff all ottava, cassa e rullante del thrash, doppia cassa nei passaggi, stacco, ultima battuta, riga dell OST e tappa vera
test-finale-epic.mjs  test dell assedio finale: ventiquattro battute, forma, timpani e coro prima del tema, marcia, doppia cassa, stacco, coda, riga dell OST, banco battaglia
test-ost-player.mjs test del player OST: un giro senza dissolvenza, loop singolo senza fine, sequenza e coda che non si pianta, shuffle, pausa, barra
test-ost-panel.mjs test del pannello OST su un DOM finto: settantaquattro righe, clic, riga accesa, trasporto e modi
test-ost-visualizer.mjs test dello schermo PSX: barre, cime che scendono, scansione, palette e geometria
test-life.mjs     test di vite e barra: tre colpi per cuore, barra vuota con le vite in piedi, cadute e cure
```

Il tema della home si esporta anche in MIDI: `npm run midi` (cioè `node scripts/export-midi.mjs`) scrive `src/assets/home-theme.mid` dai dati di `homeTheme()`, quindi il file non può divergere dalla traccia che suona il gioco. Il binario non è versionato: si rigenera dal codice, che resta l'unica fonte. `test-midi.mjs` rilegge i byte prodotti e ne verifica header, numero di tracce, note on e off appaiati, fine del giro e determinismo. Il file è tipo 1, cinque tracce, 480 tick per battito: batteria sul canale 10, basso, tastiera e melodia con i program change di base, leggibile in qualsiasi DAW.

Dettagli su fonti narrative e scelte in [LORE.md](LORE.md).

## Roadmap

- Collisione della camera con le isole
- Illustrazioni delle cutscene disegnate a mano al posto degli SVG procedurali
- Firma dei salvataggi con chiave condivisa, se in futuro arriverà un backend
- Modelli e texture fatti a mano al posto di quelli procedurali
- Più boss-fight e mosse (il basso come arma a distanza)
- Test su controller reali, sulla WebView Android e sulla giocabilità del pad touch (main.js, input.js e il CSS non si provano nei test Node)
- Bilanciamento dei tier più alti

## Licenza

MIT (vedi `LICENSE`). Il testo e la lore del *Ciclo di Grisbino* restano dei rispettivi autori.
