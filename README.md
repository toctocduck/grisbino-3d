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

Il sito non apre più sul menu: apre su `#home`, due sezioni verticali larghe metà schermo. A sinistra «Il gioco», a destra «Il tomo». Ogni sezione è un solo pulsante (`#door-game`, `#door-tome`) che contiene kicker, titolo e una riga di spiegazione, quindi il titolo grande è l'area cliccabile e non un'etichetta accanto a un pulsante. Il titolo usa `clamp(32px, 9.2vmin, 132px)`: la misura è proporzionata all'altezza della finestra, non alla larghezza, quindi su un portatile resta dentro la colonna invece di sbordare. Sotto i 900 pixel le due porte si impilano e il titolo passa a `clamp(34px, 11.4vmin, 84px)`.

La porta del gioco non ha un'immagine propria: dietro ha il palco vero (vedi la sezione dopo), ritagliato sulla metà sinistra da `body[data-screen="home"] #stage { right: 50% }`. La porta del tomo ha l'illustrazione del progetto, che scorre lenta: `tome-drift` sposta l'immagine di 2,6 per cento a destra e di 1,4 in alto in 52 secondi, in `alternate`, così il movimento va e torna e non c'è nessuna cucitura da nascondere. Con `prefers-reduced-motion` l'animazione si spegne e resta un fermo immagine. Sopra l'immagine c'è un velo scuro che si alleggerisce al passaggio del mouse, per tenere il testo leggibile senza spegnere il disegno.

Le due schermate condividono lo stato `menu` di `g.state`: `showHome()` e `toMenu()` in `src/main.js` chiudono gli stessi pannelli e cambiano solo l'overlay acceso e `ui.screen`, che finisce su `body[data-screen]` e serve al CSS. Non esiste una seconda macchina a stati.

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

Il menu del gioco (`#menu`) è un elenco verticale alla Spyro o Crash: intestazione con emblema, kicker, titolo e un pulsante «Home» a destra, poi due colonne. A sinistra `.hub-nav` con il pulsante principale e le sei voci (raccolta amici, collezionabili, salvataggi, ondate, comandi, libro), a destra il riquadro `#cards` con la mappa e i link al progetto. Le voci sono passate a 18 pixel in maiuscolo, con rientro al passaggio del mouse; la mappa resta quella di prima, con le sue regioni e sotto-mappe.

La parte dettagliata dei comandi non sta più in fondo al menu: il vecchio `<details class="help">` è sparito e al suo posto c'è `#commands`, una finestra a comparsa con `.commands-scroll` che scorre (tetto a `min(62vh, 620px)`). Il contenuto lo scrive `ui.renderCommands()` leggendo `src/commands.js`, la stessa sorgente del riepilogo della pausa: `_fillCommands()` serve entrambi, quindi menu e pausa non possono divergere. `#commands` è un pannello come gli altri: si apre dal menu, si chiude con Esc o con il pulsante e sullo sfondo ha lo shader del palco.

## Illustrazione del tomo

La pagina del libro, che ora si apre dalla porta «Il tomo» della home, usa `src/assets/grisbino-sfondo-menu.svg`, che incorpora la JPEG originale generata per il progetto. L'illustrazione ha un aspetto da gouache e matita colorata, colori pastello e nessun testo o logo; non è pixel art e non riproduce personaggi o copertine di terze parti. Lo stile sta su `#library.overlay`: l'immagine copre lo schermo, il pannello resta di carta traslucida per leggibilità. Pausa, minigiochi e scena 3D conservano i loro sfondi precedenti. Il tomo è la pagina di prima con il libro a due facciate, l'indice dei capitoli e il link alle due introduzioni; chi arriva dalla home ci torna chiudendo il pannello, perché `openPanel('library', 'home')` ricorda da dove è partito.

## Musica della home

La batteria della home non è più drum and bass. La melodia e gli accordi sono identici alla 0.26.0, ma il tema è riscritto a 88 BPM come boom bap lento, il tipo di hip hop astratto e polveroso dei primi Boards of Canada: cassa rada, rullante sul due e sul quattro, hi-hat swingati, fantasmi in levare, nessun fill virtuosistico. Il dettaglio tecnico sta nella sezione Audio; qui basta la conseguenza pratica, cioè che il loop dura circa 87 secondi invece di 44 e che il menu non sente due volte di fila la stessa misura.

## Statistiche nella home

La riga di testo con il riepilogo dell'avanzamento è diventata un blocco grafico, costruito da `_buildMenuStats()` in `src/ui.js`. In cima c'è una barra di completamento con la percentuale a destra: la traccia ha `role="progressbar"`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` e un'etichetta che dice quante tappe sono fatte sulle 59 totali, la parte piena è un figlio con la larghezza in percentuale, quindi la barra funziona anche senza WebGL. Sotto ci sono tre pastiglie con l'icona e il numero: amici liberati sul totale dei trenta, cimeli trovati sul totale, porte bonus scoperte sul totale. Le icone sono le stesse SVG di `hudIcon()`, con due simboli nuovi, `relic` e `door`, così il menu e l'HUD non usano due linguaggi visivi diversi. Ogni pastiglia ha `role="img"`, `aria-label` e `title` con la frase estesa, quindi il numero non è affidato al colore o alla posizione. Lo stile sta in `.menu-stats`, `.stat-bar*`, `.stat-chips` e `.stat-chip` in `src/style.css`.

## Marchio e pulsante di avvio

Il menu principale ha un emblema disegnato a mano in SVG inline dentro `index.html`: badge scuro con bordo giallo, testa di gatto grigia, cilindro viola e piuma. Accanto sta il lockup in Silkscreen, «T-Boy's» come kicker, «Grisbino» in giallo con doppia ombra, «Adventures in Furryland» come sottotitolo. L'emblema ha `role="img"` e `aria-label`, quindi non è decorazione muta per gli screen reader.

Sotto il marchio il pulsante principale `#btn-play`, senza tagline: la riga che riassumeva i contenuti (quattro lezioni, 50 tappe, porte bonus, Archivio) è stata tolta nella 0.28.1, insieme alle tre regole `.tag` del CSS. Il pulsante non è un doppione delle card della mappa: chiama `resumeLevelIndex(progress)` di `progression.js`, cioè la prima tappa non completata con il lucchetto aperto, Archivio compreso; a partita nuova è la prima lezione, a partita avviata diventa «Continua» con il nome della tappa. I salvataggi vecchi, con le zone avanti e la zona 0 vuota, saltano le lezioni perché `introComplete` li considera già oltre il tutorial. Se tutto è completato e restano solo tappe chiuse da un requisito, il pulsante riapre l'ultima accessibile invece di finire su un lucchetto.

Il pulsante principale è la prima voce dell'elenco verticale, non un blocco centrato a sé: da quando il menu è diventato un hub alla PSX, «Gioca» è la riga gialla che apre la lista, e `#play-label` e `#play-next` restano dentro il pulsante. I comandi non sono più un `<details>` in fondo alla pagina: stanno nella finestra `#commands`, descritta sopra.

## Ritratto di Grisbino

`src/assets/grisbino-ritratto.svg` e' un ritratto a figura intera di Grisbino: pelliccia grigia con petto chiaro, occhi verdi, naso rosa, stivali, cintura e tracolla marroni, basso elettrico a quattro corde appeso alla tracolla e una fetta di sbvrropizza nella zampa libera. Lo sfondo e' trasparente, quindi l'immagine si sovrappone al corpo crema del sito senza riquadri. Il file e' un SVG con il PNG RGBA incorporato in base64 (420x427), perche' il repository pubblica testo: il PNG da solo non verrebbe conservato intatto dal push.

Il disegno nasce dal generatore di immagini del progetto e non e' una tavola dipinta a mano: il generatore restituisce illustrazioni pulite, con contorni netti e campiture uniformi, e non riesce a imitare la gouache dell'illustrazione del menu. L'allineamento allo sfondo e' quindi fatto a codice sul PNG finale: la tavolozza viene avvicinata ai colori del dipinto (k-means sulla JPEG del menu, miscelazione verso il colore piu' vicino), i contorni neri sono spostati verso il seppia, i bordi sono ammorbiditi con una sfocatura leggera e sopra viene aggiunta una grana di carta con pennellate orizzontali. Resta un disegno piu' nitido del dipinto: la differenza di tecnica si vede, l'armonia di colore no.

La prima versione dell'asset mostrava una chitarra acustica e una maglietta grigia, entrambe fuori dal personaggio; e' stata sostituita da questa. Nessun altro elemento e' stato aggiunto alla pagina, l'asset resta disponibile per un uso futuro.

## Page e APK

- [Gioca alla page GitHub Pages](https://toctocduck.github.io/grisbino-3d/). La page pubblica il ramo `main`: le modifiche di `versione-android` compaiono solo dopo merge e deploy.
- [Apri le build “Build APK Android”](https://github.com/toctocduck/grisbino-3d/actions/workflows/android-apk.yml). Seleziona l’ultimo run riuscito su `versione-android`, apri **Artifacts** e scarica `grisbino-3d-android-debug`. Il download è uno ZIP: estrailo per ottenere `app-debug.apk`.

L’APK è una build debug, non pubblicata su Play Store. Richiede Android 6.0 o successivo, Android System WebView e connessione. Durante l’installazione Android può chiedere di autorizzare le fonti sconosciute soltanto per il browser o il file manager usato. L’APK è un guscio: dentro non c’è il gioco, la WebView carica la 0.44.0 pubblicata su `main` con `?app=1`, quindi il pad touch e i contenuti arrivano dal sito.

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
| Paolone | Padellata di sbvrropizza | forno e basso di riserva | 3.0 | 103° | 0.75 s |
| Povia | Ritornello | chitarra acustica | 4.0 | 155° | 0.90 s |
| Pierre | Numero di sparizione | organetto da Luna Park | 3.3 | 360° | 1.00 s |
| Rosa | Scampanellata | campanelli | 3.2 | 360° | 0.65 s |
| Sandrone | Sedia volante | sega e martello | 3.8 | 103° | 1.00 s |
| Sbvrzia | Fisarmonica chimica | fisarmonica | 3.1 | 149° | 0.85 s |
| Stefano | Armonica da ufficio | armonica da ufficio | 3.3 | 360° | 0.80 s |
| Susina | Trillo sopra tutti | canarino solista | 2.9 | 360° | 0.60 s |
| Tom | Colpo di timpano | percussioni | 2.9 | 80° | 0.95 s |

Chi ha già lo strumento nel modello da gabbia (Joe col flauto, Luca col badile, Tom col timpano, Alex con la chitarra, Ciriaco col pianoforte, Brisé con i guanti nelle zampe, Povia con la chitarra acustica) lo usa direttamente; gli altri ricevono il prop in mano, nella forma dell'arma e nel suo colore.

Le aperture vanno da 57° del colpo d'archetto di Elena ai 360° della cacofonia, quindi il cambio avatar cambia davvero il modo di stare vicino ai nemici: le armi larghe e veloci hanno gittata corta, le armi lunghe hanno coni stretti e recuperi più lenti. Il nome dell'arma compare nel dialogo e nell'avviso quando l'amico entra in campo, e aggiorna l'etichetta del pulsante `ATTACCA`.

## I modelli degli amici

I 30 amici hanno un modello procedurale ciascuno, costruito in `src/models.js` con le stesse forme a bassa complessità del resto del gioco. Non c'è una sagoma condivisa riempita di colore: ognuno ha testa, arti e accessori propri, e due amici non hanno mai la stessa combinazione di pezzi.

I gatti sono due e si vedono: **Brisé** con guanti chiari, coda e orecchie, e **Paolone**, gattone oste con grembiule, fascia da cuoco e coda in due tratti. Tutti gli altri hanno la loro specie o il loro mestiere: Joe è una papera col becco a due mandibole, Luca un corvo, Ciriaco una lumaca, Didino una rapa, ChatGippitì un androide bianco con visiera ciano, antenna a luce rossa, tre tasti del sequencer sul petto e un getto di spinta al posto delle gambe (fluttua, non cammina), Gian un coniglio con orecchie lunghe e incisivi, Susina una canarina con ali e coda, Jacopo un albero con rami e radici, Alexa un cespuglio di capperi con occhiali spessi, Matteo un camioncino con quattro ruote, Padre Picchio un picchio con cresta rossa e becco lungo, Povia un cantautore con coppola, sciarpa e chitarra acustica. Gli umani si distinguono per cappello, barba, camice e attrezzi: cilindro, capelli castani, barba e pancia per Giorgio, cappello a punta con stella e barba bianca per Marie Antoine, veste e lanterna per Balthazar, maschera e losanghe per Arlecchino, bombetta e naso di legno per Sandrone, impermeabile e lente per Stefano, blocchetto per Elena, paglietta e maglia a righe per Bepi, cilindro e carte per Pierre, berretto e bottoni dorati per Eustachio, cintura porta attrezzi per Rosa, gonna e tiara per Lucinda.

Le misure sono pensate per la gabbia alta 1,9: nessun modello supera 1,95 di altezza e nessuno scende sotto il pavimento. Un nome senza modello dedicato non ricade più su una sagoma con orecchie e muso: l'ospite neutro ha berretto e sciarpa, così un errore di nome non produce un altro gatto. `test-friends.mjs` verifica che le orecchie da gatto esistano solo su Brisé e Paolone, che i 30 modelli siano tutti diversi, che nessuno esca dalla gabbia e che ogni avatar si costruisca senza errori.

## Le tre armi e il colpo a distanza

Grisbino ha tre modi di attaccare. Il **TURBO degli stivali** copre il cono posteriore e rompe casse e gabbie. Il **Colpo di basso** è l'onda ravvicinata frontale; con un amico in campo diventa la sua arma personale, con nome, suono, gittata e recupero suoi (`src/weapons.js`). Il terzo modo è il **colpo a distanza del personaggio**: non è più la fetta di sbvrropizza lanciata come uno shuriken, è il colpo di chi sta giocando. Grisbino sputa la palla di pelo, Joe soffia la nota, Luca tira il badile, Matteo lascia la chiazza d'olio, Paolone la padella rovente, Elena l'archetto che passa oltre. Il nome, il modello, il colore e il comportamento stanno in `src/projectiles.js`, uno per personaggio, trenta in tutto.

Fino alla 0.42.0 il terzo modo era un'unica arma per tutti, e la stessa fetta era insieme il punteggio e la munizione. Due mestieri sullo stesso numero: raccogliere una fetta alzava il punteggio e caricava il tiro, quindi il contatore non poteva dire né quanto si era raccolto né quanto si poteva tirare, e ogni boss ne regalava centottanta. Da questa versione le fette sono solo punteggio e i colpi sono una riserva separata, per personaggio.

## I colpi dei personaggi

I colpi sono cinque comportamenti, non trenta: `straight` (dritto, senza gravità, si spegne sul primo bersaglio), `arc` (a parabola, come la vecchia fetta), `lob` (a campanile, corto e ripido), `pierce` (dritto e passante, colpisce ogni nemico una volta sola) e `splash` (a parabola, ma non colpisce in volo: colpisce l'area dove atterra, con un anello che si vede arrivare). Cambiare personaggio cambia traiettoria, non solo tinta. La tabella è un dato: `shotFor(nome)` in `src/projectiles.js`, con `normalizeShot()` che riporta nei limiti un colpo scritto male e un colpo di riserva per i nomi non previsti, così nessuno resta disarmato.

Il colpo resta universale: `enemy.hit(g, 'slice', ...)` continua a passare per qualunque debolezza, quindi un nemico debole solo al TURBO si può ancora colpire da lontano. È una scelta, non una distrazione: senza quel colpo alcune tappe diventano un blocco, e le munizioni sono già il prezzo.

Le munizioni sono trenta per personaggio (`AMMO_MAX`), uguali per tutti: cambia il colpo, non il tetto. Un tiro costa un colpo, con lo stesso intervallo di 0,45 secondi di prima e nessun accumulo: `g.ammo` è un oggetto per nome, un nome assente vale il tetto pieno, quindi si parte pieni e si scrivono solo i personaggi che hanno sparato. La ricarica arriva dai posti dove si riparte o si vince: l'inizio della tappa, il checkpoint (che ora dice anche «Colpi ricaricati»), il boss abbattuto, la vincita di un minigioco e il codice `frateivan`. In più ogni nemico abbattuto restituisce un colpo a chi lo ha abbattuto. A zero il tiro non parte e l'avviso dice come si ricarica, al massimo uno ogni 2,5 secondi.

Le fette sono punteggio puro (`src/slices.js`): si raccolgono, si contano, non si spendono. I valori sono scesi per rendere il numero leggibile: un nemico comune lascia due o tre fette da uno, le casse da uno, un boss dodici da cinque, cioè sessanta punti invece di centottanta. Gli obiettivi «raccogli tutte le fette» contano il totale raccolto nel livello, non quello che resta in mano, e ora nessun tiro può farli scendere.

## Poteri temporanei

Tre poteri, uno per tipo di minigioco. Il primo si sblocca vincendo una porta di **Duello lampo**, il secondo una di **Rally Sbvrro-bombe**, il terzo una di **Volo radente**. Ogni vittoria aggiunge cariche: una ai tier 1-3, due ai tier 4-6, tre dal tier 7, con un tetto di 5 cariche per potere. Le cariche restano nel salvataggio e passano da un livello all'altro.

| Potere | Porta che lo sblocca | Effetto | Durata |
|---|---|---|---|
| Scudo di mozzarella | Duello lampo | assorbe i colpi dei nemici: niente cuori persi e niente spinta | 12 s |
| Colpi illimitati | Rally Sbvrro-bombe | i tiri non consumano munizioni e la pastiglia dei colpi mostra `∞` | 15 s |
| Vento in coda | Volo radente | velocità +45% e salto +12% | 18 s |

Si attivano con `1`, `2` e `3`, oppure con LB/RB/LT sul controller. Ogni attivazione spende una carica; chiedere un potere già attivo viene rifiutato senza costare nulla. Un potere per tipo alla volta, e i cronometri si fermano in pausa e durante i minigiochi.

Limiti dichiarati: lo scudo non protegge dalla caduta nel vuoto né dal cronometro di livello, che restano le due cause di sconfitta più frequenti; la carica spesa non torna se il livello viene riavviato; i poteri non sono utilizzabili dentro i minigiochi, dove le regole restano quelle del gioco. Il tetto di 5 evita di accumulare decine di cariche rigiocando le porte più facili.

## HUD di gioco

In alto a sinistra ci sono i cuori pieni per le vite disponibili e vuoti per quelle perse: sette per Grisbino in ogni zona, tre per un amico in campo. Sotto i cuori c'è la barra della salute della vita in corso, a tre tacche: si svuota a ogni colpo e solo a zero si perde un cuore, quindi un cuore non è un colpo. Poi le fette raccolte con l'icona di una fetta di pizza, che ora sono solo punteggio, gli amici liberati sul totale con l'icona di due persone e i colpi del personaggio in campo con una pallottola e due righe di velocità, nel formato `12/30`. Sono due riserve diverse e si vedono diverse: la prima non si consuma mai, la seconda scende a ogni tiro e torna piena ai checkpoint. Sotto compaiono le icone dei poteri sbloccati, con le cariche a riposo e i secondi residui quando sono attivi; la riga sparisce finché non vinci il primo minigioco. In alto a destra il nome della tappa è maiuscolo e ingrandito. Le icone sono SVG generati localmente, senza emoji o asset esterni. La regola della zona resta visibile nell’HUD per tutta la partita, anche dopo la chiusura del dialogo iniziale. Nei cinque livelli Archivio, che non hanno una regola di zona, il messaggio resta nascosto.

### Contatore delle fette di fila

Sul lato destro, ruotato come una scritta sul muro, compare un pannello graffiti con il numero grande in giallo, la tag `di fila` e la parola `fette`. Non è il totale del livello e non ha niente a che vedere con le munizioni: conta soltanto le fette raccolte nella serie in corso, come il contatore dei metri su due ruote. La logica sta in `src/slices.js` con `createSliceStreak()`, `sliceStreakCollect()`, `sliceStreakTick()` e i tre numeri che la governano: `STREAK_WINDOW` (3,4 secondi di pausa che chiudono la serie), `STREAK_LINGER` (1,6 secondi in cui il totale resta a schermo spento) e `STREAK_MIN_SHOWN` (3 fette, sotto le quali il pannello non compare, così una fetta isolata non fa lampeggiare niente). Ogni raccolta somma il valore della gemma (una fetta normale vale 1, una gemma amico 5), riporta la finestra al massimo e tiene il record in `best`. Passata la finestra la serie è chiusa: il numero resta per la coda di `STREAK_LINGER` con la classe `cooling`, poi torna a zero e il pannello si nasconde; una fetta raccolta in quella coda chiude il giro vecchio e apre il nuovo con 1, senza sommare i due giri. L'azzeramento è anche nel cambio di livello e nell'avvio delle ondate, dove il pannello resta chiuso perché il contatore delle fette è fisso a zero. Tiro e serie sono indipendenti: sparare non tocca la serie, perché il pannello conta le raccolte e i colpi sono un'altra riserva. Il numero viene dal ciclo di gioco con `sliceStreakTick(g.streak, dt)` e arriva all'HUD nella stessa chiamata di `setHud`, quindi non c'è un secondo aggiornamento da tenere allineato.

La build apk ha un layout touch suo, che il sito web non usa più: statistiche e titolo su due colonne, Start e Select nella riga superiore, boss e suggerimento sotto, dialoghi e avvisi nello spazio centrale in landscape, safe-area rispettate e icone ridotte in landscape basso.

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

Fino alla 0.38.0 la lezione risultava però opaca: `dreamLook()` alzava i neri con `color * 0.82 + 0.16`, comprimeva il contrasto e stendeva un velo di crema al quattordici per cento, quindi la scena sembrava guardata attraverso un vetro smerigliato e i colori delle quattro lezioni finivano sotto lo stesso grigio. Il velo ora non c'è più. Il ricordo si costruisce in cinque passaggi, tutti nel framebuffer del post:

- fuoco morbido: quattro campioni in croce (`dreamSoft()`) mescolati al pixel netto per un quinto, quindi i contorni perdono il filo senza diventare una sfocatura; la serra di zucchero è la più morbida, il cielo di sogno il più nitido;
- bilanciamento caldo: moltiplicazione verso l'ambra (`vec3(1.06, 1.00, 0.92)`) con la tinta della lezione dentro per un terzo, la notte riequilibrata verso il neutro e il cielo verso il violetto;
- ombre alzate solo dove sono ombre: il contributo pesa `1 - smoothstep(0, 0.62, luma)`, quindi i neri si aprono e le zone chiare restano chiare, invece di schiacciare tutto verso il grigio;
- luce che sbava: il campione morbido si somma solo ai pixel già luminosi, cioè cielo e controluce, e non a tutto lo schermo;
- contrasto dolce: `pow` a 0,94 mescolato per `amount`, spalla morbida sopra 0,86 (le zone chiare si piegano invece di bruciare, così il cielo non diventa una macchia bianca), sole fuori fuoco in un angolo, grana all'uno e mezzo per cento e vignetta quasi assente.

In scena la luce si ammorbidisce davvero, non solo sullo schermo: nelle quattro lezioni `main.js` alza l'emisferica a 1,0 e abbassa il sole direzionale a 0,82, quindi ombre larghe e nessun controluce duro. Le altre 55 tappe restano con la loro luce di sempre (0,75 e 1,15).

Il tutto avviene prima della quantizzazione a 31 livelli, quindi la tavolozza resta quella della PS1. Le versioni fino alla 0.35.0 facevano l'opposto: `DREAM_WAVE_VERTEX` spostava i vertici di ogni materiale con due sinusoidi e il frammento accendeva un pulviscolo bianco a soglia alta, e insieme rendevano la lezione illeggibile. Sono stati tolti entrambi: il vertex shader dei materiali è di nuovo solo quello della PS1, con lo snap alla griglia.

I quattro modi (`uDreamMode` da 0 a 3) cambiano il carattere: il sole sta a destra nel cortile e nel giardino, a sinistra nella serra e nel cielo, dove è più largo e più violetto, e la notte è l'unica che riequilibra il calore. Tutto è pilotato da cinque uniform condivisi, `setDreamStyle()` li riempie dalla lezione (`amount` per il fuoco morbido e il calore, `glow` per la luce diffusa e il sole, più modo e tinta) e `setDreamTime()` fa respirare il sole dal loop principale. Fuori dalla zona 0 l'intensità è zero: `dreamLook()` esce alla prima riga, quindi le altre 55 tappe pagano una comparazione.

Il post senza sogno resta in `POST_FRAGMENT_PLAIN`, e `retro.setDreamShader(false)` lo rimette a caldo: se il sogno desse problemi su una macchina, si torna alla scena di prima senza ricaricare la pagina. Nessuna verifica con una GPU vera è stata fatta: i test controllano struttura, uniformi, limiti e agganci, non la resa a schermo.

## Effetto psichedelico di fine livello

Quando compare la conferma di fine livello, il gioco sotto il pannello passa per un effetto di aberrazione cromatica: i canali R e B vengono campionati con uno scostamento radiale che cresce verso i bordi, la coordinata UV riceve un'onda sinusoidale e la tinta ruota nel tempo. L'effetto vive nel post-processing che già applicava dithering e quantizzazione a 32 livelli, quindi non aggiunge un passaggio di rendering: a intensità zero il ramo psichedelico non viene eseguito e il costo resta quello di prima.

L'intensità sale e scende con una dissolvenza di circa 2,4 al secondo, così l'ingresso e l'uscita non sono secchi. Il fondo dell'overlay `#complete` è al 38% di opacità, abbastanza trasparente da vedere lo shader e abbastanza scuro da tenere leggibile il pannello.

## Tetti delle case

I tetti non sono più coni ruotati a caso: c'è un tetto a due falde (prisma triangolare) per le piante rettangolari e uno a padiglione (piramide) per quelle quasi quadrate. Entrambi partono da `wallW` × `wallD` e aggiungono una gronda uguale su ogni lato (0,16 unità, 0,14-0,15 negli edifici più grandi), con la base appoggiata esattamente sulla cima dei muri e il colmo lungo l'asse lungo della casa. Gli edifici con una faccia riconoscibile, come casa, magione, scuola e convento, ruotano solo a quarti di giro invece che con un angolo casuale.

Il vecchio codice applicava la rotazione di 45° al gruppo intero del prop invece che al solo tetto: la casa finiva con la porta su uno spigolo. Ora la rotazione sta sul tetto o su un gruppo separato, e i test verificano quota della base, gronda in larghezza e profondità, orientamento del colmo e assenza di rotazioni arbitrarie sugli edifici.

## Collider degli edifici e piazzamento dei prop

Gli edifici erano decorazione pura: il gatto ci passava dentro e una casa poteva nascondere l'amplificatore. Ora ogni edificio chiuso ha un collider vero, registrato in `world.boxes` come le isole, quindi vale per la fisica del giocatore: i muri si urtano da tutti e quattro i lati e i tetti restano calpestabili, perché il collider è alto quanto il modello e la faccia superiore è un piano d'appoggio. Sono solidi casa, magione, scuola, convento, monastero, ristorante, libreria, saloon, bar e locale notturno. Alberi, lanterne, cactus, rocce, statue, palchi, camion e il resto restano attraversabili: sono arredi, non muri.

Gli ingombri stanno in `src/props.js`, con un solo elenco usato dal mondo e dai test: larghezza, profondità e altezza in unità di modello, prese dalle misure dei modelli in `models.js` e scalate caso per caso. `propBox()` costruisce il rettangolo a terra, `colliderFor()` lo trasforma in collider e il quarto di giro scambia larghezza e profondità, così la rotazione del modello e quella del collider coincidono sempre. Gli edifici ruotano solo a quarti di giro, anche i landmark del titolo: l'angolo libero resta ai decori piccoli, che non hanno collider.

Il piazzamento non è più casuale e basta. Prima di decorare, `planProps()` calcola dove finiscono amplificatore, trampolini, porta bonus, amici in gabbia, portale, boss e trappole e ne fa altrettante zone riservate. `placeProp()` pesca una posizione, controlla che l'ingombro stia dentro l'isola con 0,6 unità di margine, che non tocchi una zona riservata, che non si sovrapponga a un altro edificio con 0,6 unità di rispetto, e che i decori non finiscano sopra l'anello delle gemme; se non ci sta prova due scale più piccole, altrimenti rinuncia al prop invece di piantarlo fuori dall'isola. Un edificio non viene mai messo su una piattaforma mobile o che crolla, dove resterebbe indietro. Se un edificio copre comunque una gemma, una cassa, un cimelio o un nemico, `clearOfProps()` sposta l'entità verso la faccia libera più vicina, poi verso il centro, e in ultima istanza cerca a griglia il punto libero più vicino sull'isola.

`auditProps()` in `src/props.js` rifà tutti questi controlli su un mondo già costruito e restituisce l'elenco dei problemi. `test-props.mjs` lo esegue su tutti i 59 livelli e su due semi alternativi per i primi diciotto, e poi verifica a parte che il gatto non entri in una casa, che il tetto regga, che l'amplificatore non abbia niente intorno, che i decori non coprano amplificatore, trampolini, porta e portale, e che il margine di gemme non scenda sotto l'obiettivo. Nel sandbox non c'è un browser né una GPU, quindi la resa visiva non è verificata: sono verificati i dati, la geometria e la fisica.

## Accesso da telefono: modalità app e solo PC

Il gioco è un platformer 3D da browser desktop e da telefono era ingiocabile: la versione web per Android e iOS è stata stralciata nella 0.30.0. Non è una resa, è un blocco. `src/boot.js` è l'unico modulo che `index.html` carica: legge user agent, `navigator.userAgentData.platform` e `navigator.maxTouchPoints`, e su Android o iOS non importa nemmeno `./main.js`, quindi renderer WebGL, texture e mondo non vengono costruiti. Su PC il boot importa `main.js` come prima.

Il controllo sta fuori da `main.js` perché quel file costruisce il renderer appena viene valutato: caricarlo per poi nasconderlo avrebbe comunque scaricato tutto il gioco e occupato la GPU del telefono. La regola vive in `src/mobile-gate.js` ed è pura, con user agent, punti di contatto e piattaforma passati come argomenti. `isMobileOs()` riconosce Android, iPhone, iPad, iPod, Windows Phone, BlackBerry e Opera Mini, tratta come iPadOS il Mac con più di un punto di contatto che non sia un browser iOS dichiarato, e lascia fuori i PC con schermo tattile: un portatile touch con tastiera e mouse deve poter giocare.

Su telefono la pagina non sparisce, cambia mestiere. La classe `mobile-gate` su `<html>` spegne menu, pulsante Gioca, card della mappa, raccolte, libro, console dei codici, canvas, HUD e dialoghi; resta `#mobile-gate`, che dalla 0.34.0 è un manifesto e non un manuale: marchio, titolo del gioco, un nastro «Solo da computer», la riga «Da telefono non si gioca» con l'unica istruzione utile (serve un PC con browser recente, tastiera e mouse o controller), tre righe di fatti e due pulsanti larghi, le introduzioni e il repository. Il pannello è scuro con cornice gialla e scanline, il marchio respira con `gate-bob` e l'animazione si spegne sotto `prefers-reduced-motion`; i comandi per esteso sono usciti da qui, stanno nel riepilogo della pausa e nella guida del menu desktop. Chi forza il "sito desktop" dal browser di Android vede partire il gioco senza pad touch: la pagina è desktop, i comandi touch non esistono più, quindi resta ingiocabile. È il prezzo dichiarato di non mantenere due interfacce.

### Modalità app: `?app=1`

L'unica strada per giocare da telefono è l'APK, e passa da un parametro. `src/app-mode.js` legge `app` dalla query string e lo accetta solo con i valori `1`, `touch`, `true` o senza valore; `?app=0` e `?app=web` restano spenti. Con il parametro attivo `src/boot.js` salta il blocco da telefono, `src/device.js` espone `appMode` e `touchUi` a `true`, `main.js` mette la classe `touch-ui` su `<html>` e il pad touch di `index.html` compare. Senza il parametro non cambia niente rispetto al sito da PC: la classe non arriva mai, il pad resta `display: none` e chi apre la pagina da Android o iOS vede il manifesto.

Il pad è quello che il CSS teneva già pronto: levetta analogica `#gameboy-joystick` con `.joystick-ring` e `#joystick-knob`, e quattro pulsanti `.gameboy-key[data-code]` che portano gli stessi codici della tastiera, cioè `Space`, `KeyE`, `ShiftLeft`, `KeyQ`, più `Escape` e `KeyM` per START e SELECT. `src/input.js` non sa che esiste un telefono: riceve quei codici in `touchKeys`, aggiunge `virtualMove` della levetta al movimento e lascia lo swipe sul canvas alla camera. I pulsanti sono etichettati SALTO, ATTACCA, TURBO, COLPO, non più FETTA: dalla 0.43.0 il tiro è il colpo del personaggio e il nome vecchio non aveva più senso. In modalità app `commandGroups()` mette il gruppo `COMMANDS.touch` in cima alla pausa, così chi gioca col pollice legge i comandi giusti.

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

Il rilevamento delle capacità di Safari (`navigator.maxTouchPoints`, viewport dinamico, safe-area, `webkitAudioContext`, ripresa dell'audio dopo un gesto) resta nel codice per la build apk, ma sul sito non serve più a mostrare i controlli: da iOS arriva la pagina informativa. Il render target a bassa risoluzione riduce il costo del 3D, ma non sostituisce un benchmark: la resa sui dispositivi reali resta da verificare.

Il wrapper nativo vive sul branch `versione-android`, in `android-wrapper/`, e apre `https://toctocduck.github.io/grisbino-3d/?app=1`: così la WebView di Android trova il gioco invece del manifesto, e siccome il gioco non è dentro l'APK ogni modifica pubblicata su `main` arriva alla riapertura senza ricompilare. Il workflow `.github/workflows/android-apk.yml` compila un APK debug al push su quel branch (percorsi `android-wrapper/**`) e lo pubblica come artifact Actions. Richiede Android 6.0 o successivo e Android System WebView. I salvataggi del wrapper sono separati da quelli del browser.

Nemici diversi hanno punti deboli diversi: alcuni cedono solo al TURBO degli stivali, altri solo al Colpo di basso, e il gioco lo ricorda con un suggerimento la prima volta. Anche il colpo posteriore della puzzetta usa la debolezza TURBO: non ferisce quindi i nemici che cedono soltanto al Colpo di basso. Il contatto frontale durante lo scatto resta attivo.

## Morte per danno, sette vite e amici di riserva

Grisbino è un gatto, quindi ha **sette vite per tappa**, non tre e non cinque. Ogni tappa riparte con i cuori pieni della specie: chi ha chiuso la tappa prima con due cuori ricomincia da sette (fino alla 0.34.0 i cuori si trascinavano e una tappa poteva iniziare con due, che sembrava un gatto con due vite). Dentro la tappa un salto nel vuoto costa una vita intera, mentre un colpo di nemico costa un punto della barra. Il massimo è fisso, quindi `progress.maxHearts` resta nel salvataggio solo per compatibilità e `normalizeProgress()` lo riporta sempre a 7: nessun minigioco e nessun codice lo alzano più. Le regole stanno in `src/avatar.js`: `CAT_LIVES` vale 7, `FRIEND_LIVES` vale 3, `GRISBINO_LIVES` è l'alias del primo e `livesFor()` è l'unica funzione che traduce un nome in una dotazione.

### Vite e barra della salute

Sono due cose diverse e prima erano la stessa: `hp` raccoglieva sia i cuori sia i colpi, quindi un colpo toglieva una vita e la barra sotto era solo un disegno dei cuori. Ora `hp`/`hpMax` sono i cuori, cioè le vite (sette per Grisbino, tre per un amico), e `health`/`healthMax` sono la salute della vita in corso, con `LIFE_HEALTH = 3` esportata da `src/player.js`. La regola è una sola e vale per tutti, giocatore e CPU: una barra della salute intera vale un cuore. Nessun colpo toglie una vita, per quanti siano i nemici addosso; la vita scende solo quando la barra si svuota, e infatti Grisbino regge `7 × 3 = 21` colpi per tappa, non sette. `hurt()` toglie un punto di `health` e nient'altro; quando `health` arriva a zero scatta `loseLife()`, che scala un cuore, riempie di nuovo la barra e lascia il personaggio in campo: si può essere feriti tre volte nella stessa vita, e si può vedere la barra vuota con i cuori ancora pieni. Con l'ultimo cuore la barra resta vuota e la morte la gestisce `main.js` (`handleDeath()` in zona, `wavesHeroDown()` nell'arena), che cambia avatar o apre il GAME OVER. La caduta nel vuoto chiama `loseLife()` direttamente, perché una fossa costa una vita intera. Checkpoint, pranzo del Gattone, `frateivan` e il refill ricaricano solo la barra con `heal()`, senza restituire vite; a ogni tappa e a ogni cambio avatar la barra riparte piena. Il flag `lifeLost` si consuma con `consumeLifeLost()` e `announceLifeLost()` in `main.js` mostra al massimo un avviso per vita persa, solo se restano cuori. Nel HUD `_setHearts()` disegna i cuori e `_setHealth()` le tacche della barra con i toni `good`, `warn`, `bad` e `empty`; i due contenitori sono separati nel DOM, quindi le due informazioni non si confondono più.

### Specie: gatti, amici, robot

Le vite dipendono dalla specie, non dal personaggio. `CATS` raccoglie i tre gatti del cast (Grisbino, Brisé, Paolone) e vale `CAT_LIVES = 7`; tutti gli altri amici valgono `FRIEND_LIVES = 3`; `ROBOTS` contiene ChatGippitì, che ha una vita sola ma non la spende subendo colpi. `livesFor()`, `isCat()` e `isRobot()` sono le sole porte d'ingresso alla regola, e `deathOutcome()` restituisce anche `hearts` della specie di chi subentra, quindi un gatto in panchina entra con sette cuori e un amico normale con tre. `Player.applySpecies(nome, cuori)` in `src/player.js` allinea `hpMax`, `hp`, `healthMax` e i campi del robot a ogni tappa e a ogni cambio avatar. `startLevel()` in `src/main.js` lo chiama sempre con la dotazione piena della specie (`GRISBINO_LIVES` per il gatto, `livesFor(nome)` per l'avatar in campo), quindi nessuna tappa può cominciare con i cuori consumati nella tappa precedente: `g.zoneHp`, il campo che li trasportava, è stato rimosso nella 0.34.1.

Il robot al posto dei cuori ha una barra di carica: `ROBOT_CHARGE = 3` tacche, tante quanti i punti di una barra della salute, perché anche la sua barra intera vale un cuore, cioè la sua unica vita; `ROBOT_STALL = 5` secondi è la pausa. I colpi non lo feriscono e non lo spingono, ma consumano carica: ogni attacco subito toglie una tacca, con 1,2 secondi di invulnerabilità fra un colpo e l'altro per non svuotare la batteria in un frame. A carica zero il robot si spegne e resta fermo cinque secondi: `_stallStep()` lascia gravità e collisioni e toglie l'input, quindi non cammina, non salta e non plana, poi la batteria torna al massimo e riparte. `loseLife()` per lui non scala niente, mette `hp` a zero, che è già la condizione di stallo: non esiste un modo per ucciderlo con i colpi. L'unica morte è il vuoto, dove `loseLife()` lo toglie dalla zona senza respawn, come un amico caduto, perché la sua vita è una. Checkpoint, `heal()` e pranzo del Gattone azzerano anche lo stallo.

Anche i compagni CPU usano la barra: `Ally` tiene `health`/`healthMax` come il giocatore, quindi un contatto con un mostro toglie un punto, un cuore cade ogni tre punti e la barra riparte piena sulla vita nuova (`loseHeart()`), mentre `down()` scatta solo a cuori esauriti. Prima il contatto costava un cuore secco; ora costa una tacca, e un amico da tre cuori regge nove contatti invece di tre.

Nel HUD `_setHearts()` riceve `robot` e svuota i cuori, `_setCharge()` disegna la barra continua con la percentuale che resta e, durante lo stallo, il conto alla rovescia con l'animazione `charge-reload`; l'etichetta accessibile recita «Carica esaurita: ricarica in N secondi». Il cartellino sopra il personaggio legge `health`/`healthMax`, che per il robot sono la carica, quindi sopra ChatGippitì si vede la batteria e non i cuori. Nell'arena `Ally` in `src/allies.js` applica la stessa regola ai compagni CPU: un robot colpito perde carica e si blocca cinque secondi invece di andare ko, e il suo `hpMax` resta uno.

Quando le sette vite finiscono, il comando passa a un amico liberato **in questa zona** ancora in piedi, che entra con le vite della sua specie, la sua arma e il deltaplano. La fila scende soltanto: prima l'ultimo liberato, poi il penultimo, e il gatto non torna più. Un amico caduto esce dalla fila per il resto della zona; se resta in piedi alla fine della tappa, alla tappa dopo è di nuovo arruolabile, perché non è morto. Il passaggio è gestito da `deathOutcome()` e `pickReserve()`, e `main.js` ricostruisce `g.usedAvatars` dai caduti della zona a ogni ingresso.

Quando cade anche l'ultimo amico non resta nessuno: compare la schermata GAME OVER!, con la zona, la tappa appena persa, gli amici caduti, quelli ancora in gabbia e la tappa da cui si riparte. I pulsanti sono due, «Ricomincia la zona» e «Torna al menu», e nessuno dei due è un «Riprova» sulla singola tappa: la zona ricomincia dalla sua prima tappa, con sette vite piene e la panchina vuota, perché i prigionieri tornano in gabbia. Il salvataggio non viene toccato: la raccolta, gli stivali, i cimeli e i record dei livelli restano. La schermata è `#gameover` in `index.html`, disegnata da `renderGameOver(stats, onRestart, onMenu)` in `src/ui.js` e aperta da `gameOver()` in `src/main.js`, che mette il gioco in stato `gameover`, ferma la musica e nasconde HUD e suggerimento. `restartZone()` trova la prima tappa con `zoneFirstLevelIndex()` e la avvia con `force: true`, così il blocco delle tappe non blocca il riavvio.

Gli amici sono della zona, non della tappa, e una zona sono le cinque tappe di un blocco. La panchina si riempie liberando le gabbie della zona: `zoneFriendNames()` in `src/avatar.js` raccoglie i prigionieri del blocco, `zonePool()` tiene solo quelli liberati davvero, e `g.zoneFreed` cresce a ogni gabbia aperta e si azzera quando la zona riparte. Al primo livello Grisbino entra quindi senza nessuno in panchina, anche se il salvataggio ricorda trenta amici liberati in altre regioni: la raccolta resta intatta e mostra tutti, la panchina no. Chi arriva da fuori non prende il posto del gatto, e questo toglie il paracadute che rendeva la morte quasi impossibile. Il codice «gattabuia» svela i compagni della zona corrente, non quelli del resto del gioco.

La raccolta non c'entra con i ko: gli amici liberati restano sbloccati e visibili anche se sono caduti in campo, e chi non è mai stato liberato resta al buio. Il conto dei caduti vive nella sessione di gioco, non nel salvataggio: entrando in una zona nuova, o ripartendo dalla prima tappa dopo un game over, la panchina si rifà vuota. La caduta nel vuoto costa una vita e riporta al checkpoint con lo stesso personaggio, anche se era l'ultima vita: lì si passa al compagno, come per un colpo subito. `deathOutcome()` decide chi entra, `zoneEntry()` decide quando la dotazione si azzera e `handleDeath()` in `src/main.js` registra il caduto prima di cercare il sostituto.

Chi in quel momento è ancora rinchiuso in gabbia nella tappa non è una riserva valida, anche se risulta liberato in una partita precedente: liberare un prigioniero con sé stesso sarebbe un cortocircuito logico. `handleDeath()` passa a `deathOutcome()` l'elenco dei nomi non ancora liberati nella scena, e la scelta li salta; se il pool resta vuoto la partita si chiude. Appena la gabbia si apre, il nome esce dall'elenco e l'amico torna selezionabile.

## Gli attacchi dei boss, tipo per tipo

Fino alla 0.36.0 tutti i boss erano lo stesso boss travestito: inseguivano, saltavano, sbattevano a terra un'onda d'urto e toccavano. Ora ogni tipo ha il suo repertorio, e il repertorio è un dato, non un ramo di codice: `src/boss-attacks.js` elenca le mosse, `Boss` in `src/entities.js` le esegue.

Le mosse sono otto primitive, scelte guardando i boss di Kirby e Wario Land, dove il colpo si legge dal disegno prima ancora che dal nome: `swing` (arma in mano, arco frontale), `dash` (scatto con danno a contatto), `jump` (salto sul giocatore e onda all'atterraggio), `ring` (onda circolare che si allarga), `volley` (ventaglio di proiettili), `lob` (proiettile ad arco con gravità), `ground` (pericoli a terra lenti, che si vedono arrivare) e `burst` (proiettili in tutte le direzioni, senza mira).

Ogni attacco ha tre tempi: posa (`windup`), colpo (`active`), recupero (`recover`). La posa è sempre di almeno un quarto di secondo e annuncia la mossa: la barra del boss scrive il nome dell'attacco in arrivo, l'arma si alza, e solo dopo il colpo parte. Il ciclo delle mosse è fisso, quindi si impara: la guardia mena il manganello, poi sfolla, poi scrive un verbale; il coccodrillo carica e salta; la sindaca lancia la Megawammer, la borsetta e la delibera; il neo-bigotto amplifica l'anatema; il cultista spara l'onda 5G e l'interferenza; il barbalbero fa uscire radici dal terreno; il preside fa l'appello dove sei; la mantide mena la falce; il Magnate paga in monete e razzi; il Topo-Ragno tira tele; il detective acceca con la lente. Chi non ha un repertorio proprio, cioè i tipi non previsti, ricade su salto e onda, come il vecchio boss generico.

Le armi in mano sono modelli veri (`buildWeaponProp()` in `src/models.js`: manganello, righello, megafono, borsetta, falce, lente, ramo, ragnatela, moneta), quindi un boss si riconosce anche da fermo. Il boss è invulnerabile solo mentre è in aria o durante la posa, mai nel recupero: la finestra buona per attaccare è dopo il colpo, non durante. L'onda circolare si schiva saltando, gli scatti e le traiettorie si schivano di lato, i pericoli a terra si leggono perché crescono e diventano rossi prima di esplodere. I proiettili e i pericoli vivono in `g.shots`, aggiornati e ripuliti insieme a gemme e nemici.

## Quanto pesa un boss e quanto si muove

Un nemico comune che ti tocca toglie un punto di salute. Un attacco di boss ne toglie due: `player.hurt(fromX, fromZ, amount = 1)` in `src/player.js` accetta ora il peso del colpo, lo riduce a intero con `Math.max(1, Math.floor(Number(amount) || 1))` e scala la barra di quel tanto. La barra vale tre punti (`LIFE_HEALTH`), quindi un attacco di boss porta via due terzi invece di un terzo: due colpi pieni e la vita è persa, non tre. Il peso è una costante sola, `BOSS_HIT_POWER = 2` in `src/entities.js`, usata da manganello, carica, onda circolare, proiettili e pericoli a terra. Resta a un punto il solo contatto corpo del boss, quello che succede quando gli passi addosso senza che abbia annunciato niente: pagare due punti per un errore di passaggio non annunciato sarebbe una punizione senza avviso. Un colpo che svuota la barra non porta via più di una vita, anche se pesa più della barra intera.

