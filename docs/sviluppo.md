# Come è scritto

Confini dei moduli, albero dei file, conto delle ore buttate.

## Confini di main.js e ui.js

`main.js` non contiene più le schermate: è il bootstrap. Costruisce DOM, renderer, scena, input, audio, UI, salvataggio e stato della partita, poi crea le diciotto schermate di `src/main/` e le collega con un contratto solo, l'oggetto `api`. Ogni schermata è un file con `export function create<Schermata>Screen(api)`, un commento in testa che dice di cosa si occupa e un `return { ... }` con i nomi che mette a disposizione delle altre. Dentro un file non si importa il bootstrap e non si importa un'altra schermata: si chiede `api.<nome>`.

`api` contiene tre cose: i contenitori della scena e del gioco (`scene`, `camera`, `renderer`, `ui`, `g`, `progress` e simili), le funzioni delle schermate già create, e otto variabili condivise con accessori get/set (`camYaw`, `camDistance`, `hintTimer`, `cinema`, `creditsReturn`, `panelYaw`, `discoPhase`, `discoWas`). Le variabili scalari non vengono mai copiate in un modulo: chi le legge e chi le scrive passa da `api`, quindi non esistono due copie dello stesso numero. Era il difetto da evitare spezzando un file di 2862 righe in diciotto pezzi, e `test-main-split.mjs` lo controlla nome per nome. La stessa distinzione vale per le funzioni: i contenitori (`scene`, `ui`, `audio`, `g`...) esistono già quando una schermata viene creata e si possono destrutturare, le funzioni delle altre schermate no, perché `api` si riempie solo dopo che tutte sono state create: quelle si leggono come `api.nome` al momento della chiamata. Le poche cose che una schermata deve dire a un'altra alla partenza le fa il bootstrap subito dopo il montaggio (`api.syncCameraModeRow()`), non `create*Screen`. Le funzioni non si importano fra schermate perché il grafo è ciclico (il livello chiama il game over, il game over richiama il livello): la risoluzione avviene a runtime sull'oggetto, non a tempo di import.

Il bootstrap tiene tre funzioni: `step`, `resize` e `loop`, più l'avvio (`showHome()` e `requestAnimationFrame(loop)`) e i listener di tastiera, del pulsante di pausa e del modulo dei codici, che chiamano le schermate attraverso i nomi presi da `api` una volta sola, in fondo al confine. Il file è passato da 2862 a 684 righe, senza import che non usa.

La UI segue la stessa regola. `src/ui.js` sono due righe che riesportano `UI` da `src/ui/index.js`; la classe pubblica è `class UI extends UICore {}` e i metodi arrivano da un mixin per schermata (`hudScreen`, `menuScreen`, `panelsScreen`, `codexScreen`, `ostScreen`, `wavesScreen`, `consoleScreen`, `cinemaScreen`, `creditsScreen`, `tutorialScreen`), con i helper di DOM in `src/ui/dom.js` e il costruttore in `src/ui/core.js`.

I test non sono stati riscritti per il nuovo layout: leggono `main.js` e `ui.js` con `readAll` di `test-source.mjs`, che concatena il file con la directory omonima, quindi il contratto di un test resta la schermata intera invece del nome del file che la conteneva. La stessa helper espone `importsFrom(testo, nome, file)`, che accetta sia `./x.js` sia `../x.js`, così un test sulle importazioni non dipende da quale dei diciotto file contiene la riga. `test-main-split.mjs` è il test dei confini: diciotto file con un solo export, nessuna importazione fra schermate, nessun nome esportato da due file, ogni `api.<nome>` realmente esistente, le otto variabili condivise senza copie locali, nessun import inutilizzato nel bootstrap, soglia di righe, e la stessa verifica sul lato `src/ui/`. Due controlli guardano la stessa cosa da due lati: `test-main-split.mjs` verifica che nessuna schermata destruttura una funzione che non esiste ancora e che nessun nome di `api` sia usato senza il prefisso, mentre `test-boot.mjs` monta un DOM finto (`test-dom.mjs`) e importa `src/main.js` per davvero, eseguendo il bootstrap e dieci fotogrammi. Il primo dice dove sta l'errore, il secondo lo riproduce: un nome libero dentro una funzione resta invisibile a ogni test che legge soltanto i sorgenti.

Il limite dichiarato: qui non c'è browser né bundler, quindi il comportamento a runtime del gioco unito non è verificato. La verifica è statica (confini, nomi, import, sha dei file), sintattica (`node --check` su ognuno dei diciotto moduli) e con i centodieci file di test; il primo caricamento vero lo dice solo la pagina pubblicata.

## Struttura

```
src/
  assets/grisbino-sfondo-menu.svg  illustrazione pastello del menu, JPEG incorporata
  assets/grisbino-ritratto.svg     ritratto con basso e sbobbapizza, PNG su fondo trasparente
  assets/povia-acuto.js            il canto del colpo di Povia in base64: WAV mono 24 kHz 16 bit, 0,489 s
  boot.js          doorman: su Android e iOS non importa il gioco e carica la pagina dei pannelli
  mobile-gate.js   riconoscimento di telefoni e tablet, puro e testabile
  mobile.js        pagina da telefono: tomo aperto e colonna sonora con i comandi, senza renderer né loop
  main.js          bootstrap: DOM, renderer, scena, input, salvataggi, confine `api` e ciclo di gioco
  main/            una schermata per file, tutte create dal bootstrap e collegate da `api`:
                   audio, names, camera, save, screens, console, level, minigame, panels, system,
                   combat, cinema, credits, gameover, waves, daily, bossrush, tutorial
  ui.js            porta d'ingresso della UI: `export { UI } from './ui/index.js'`
  ui/              la classe UI per schermata: core (costruttore), dom (helper di DOM), hud, menu,
                   panels, codex, ost, waves, console, cinema, credits, tutorial,
                   index (composizione dei pezzi)
  camera.js        rig in terza persona, mouse e stick destro liberi a 360°, assistente touch
  slices.js        fette come punteggio e serie «di fila»: raccolta, finestra, coda e azzeramento
  projectiles.js   colpi a distanza dei personaggi: tabella per nome, comportamenti, limiti e munizioni
  shot-samples.js  banco dei campioni per colpo: base64, volume, licenza e crediti (oggi l'Acuto di Povia)
  powerups.js      poteri temporanei: sblocco, cariche, cronometri ed effetti
  damage.js        direzione della sorgente del danno rispetto alla camera
  player.js        movimento, collisioni AABB, salto/planata/TURBO/colpo, vite (`hp`), barra (`health`), carica e stallo del robot
  world.js         generatore procedurale: isole, mappe-arena, lift, trappole e atmosfere
  arena-layout.js  le otto forme delle mappe-arena: piani puri, vincoli di salto e addobbo della piazza
  wave-map.js      la pianta dell'arena delle ondate: quattro stanze, aperture, mobili e comparse
  entities.js      gemme, casse, nemici, boss, proiettili dei boss, amici, checkpoint, portali, porte
  boss-attacks.js  repertorio dei boss per tipo: mosse, tempi, armi in mano e limiti
  levels.js        5 lezioni della zona 0, 50 livelli nuovi, 10 regioni e 5 livelli legacy
  map.js           cartografia globale, coordinate delle sotto-map, path e stato delle regioni
  avatar.js        specie (gatti 7, amici 3, robot 1 con carica), amico di riserva, squadra e caduti della zona
  affinity.js      natura di ogni amico, tipi di nemico e moltiplicatore del colpo
  waves.js         regole delle ondate: conteggi, zone, squadra, cambio comando e record
  allies.js        compagni CPU dell'arena: inseguimento, attacco, vite per specie, carica e caduta
  progression.js   migrazione, sblocchi, requisiti del portale e ricompense
  cheats.js        console dei codici: registro con effetto dichiarato, aiutino, moltiplicatori e sblocchi
  commands.js      elenco unico dei comandi, usato dal riepilogo in pausa
  codex.js         schede dei 31 amici, derivate dalla lore del libro, più arma e colpo
  tutorial.js      le prove della zona 0 come dati: obiettivi, testi, soglie, segnali e avanzamento
  intro.js         regole della zona 0: stivali per lezione, posto dello stivale, sogno
  dream.js         shader del sogno: fuoco morbido, bilanciamento caldo, ombre aperte e sole fuori fuoco
  panel-viewer.js  visore WebGL condiviso fra la scheda amico e la scheda cimelio
  collectibles.js  cimeli per regione, assegnazione ai livelli, riepilogo
  relic-models.js  modelli 3D dei sessanta cimeli e misura comune degli ingombri
  cutscenes.js     60 cutscene, scene SVG procedurali e palette delle regioni
  cinema.js        timeline unica dell'apertura: racconto, battute, VS, minimo di lettura e regia
  versus.js        battute tappa per tappa e posizioni di camera delle inquadrature
  credits.js       titoli di coda: sezioni, licenze e regola dell'ultima tappa
  savefile.js      formato .grisb, hash FNV-1a, validazione e nomi file
  minigame-core.js logica pura dei tre minigiochi
  minigames.js     rendering canvas 2D e input dei minigiochi
  device.js        rilevamento touch, tablet e Safari (serve alla build apk)
  labels.js        cartellini con nome e barra vita sopra i personaggi
  reticle.js       mirino del colpo a distanza: punto davanti al personaggio e pixel sullo schermo
  shimmer.js       shader cangiante di gabbie e portale, orologio condiviso
  backdrop.js      fondale pixel art dei pannelli in Canvas 2D, tre modi e un orologio a scatti
  menu-stage.js    palco dei menu: shader GLSL e scena 3D alternativa, un piano per pannello
  book-data.js     il testo del libro: 146 capitoli, cinque epiloghi, due introduzioni
  book.js          sblocchi per zona, citazioni delle tappe e divisione in pagine
  book-viewer.js   lettore a due facciate: misura del testo, sfoglio e indice
  props.js         ingombri dei prop, zone riservate, piazzamento e audit dei collider
  weapons.js       armi personali dei 31 amici: nome, suono, gittata, cono, recupero
  models.js        modelli procedurali Lambert: 30 amici, nemici, tetti con gronda
  retro.js         vertex snapping, render target PSX, dithering e psichedelia
  remaster.js      il remaster: misura del disegno, colore pieno, vertici fermi e facce lisce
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
  home-player.js   player compatto della home: due tracce in tondo, play/stop, avanti, titolo che scorre
  ma-remixes.js    cinque riletture del tema del mago: riff baritono, griglia per genere, batteria per genere
  marte-remix.js   «Rosso Marte»: il tema di Grisbino in thrash, due passate, banco thrash
  finale-epic.js   «La gara di bob»: lo stesso tema in assedio, timpani e coro, banco battaglia
  noir.js          il filtro bianco e nero della zona 7: uniform, limiti, curva del grigio, GLSL del post
  noir-jazz.js     «Notturno per un gattone scomparso»: jazz noir a 92 BPM, walking bass, spazzole, swing
  modes.js         i cinque modi: intervalli, grado caratteristico, accordo del colore, passo oltre l'ottava
  modal-tracks.js  i cinque brani modali: lidio, misolidio, frigio dominante, locrio, frigio
  midi-export.js   scrittura del tema della home in Standard MIDI File tipo 1
  audio-engine.js  banco Tone.js: batteria campionata, sub, tastiera FM, lead, filtro master
  audio-bridge.js  caricamento da CDN, gestione del fallback, musica di menu e muffling
  assets/          ritratti SVG e il WAV di Povia in base64; home-theme.mid si genera con npm run midi, non è versionato
  input.js, util.js, style.css
  (home a due porte, hub, comandi e tomo vivono in index.html + style.css)
public/
  icon.png           l'icona della scheda del browser, ricavata dal ritratto di Grisbino
  anteprima.jpg      la figura della card dei link, 1200x630, illustrazione del tomo
  introduzioni.html  le due prefazioni, una sotto l'altra, in stile retro
test-core.mjs      test Node di dati, progressione, portale e minigiochi
test-input.mjs     test di levetta, tablet, gamepad mock e assenza del pad touch dal sito
test-camera.mjs    test del rig e dei limiti della camera
test-reticle.mjs   test del mirino: punto davanti al personaggio, pixel, limiti e aggancio all’HUD
test-map.mjs       test di regioni, sotto-map, path, navigazione, sblocchi e porte
test-movement.mjs  test di movimento relativo alla camera
test-damage.mjs    test di direzione del danno, callback, timeout e overlay
test-retro.mjs     test di risoluzione, shader e sequenza di rendering
test-remaster.mjs  test del codice remastered: scala, tetto di pixel, facce lisce e reset al menu
test-features.mjs  test di Grisbino, TURBO, menu, portali, amici, landmark e acque
test-hud.mjs      test di cuori, icone, contatori, titolo e layout touch dell'HUD (apk)
test-avatar.mjs   test della riserva, del cambio avatar e della catena di morte senza ritorno del gatto
test-painted.mjs  test dei dettagli dipinti nella texture: fori, corde, tasti e feritoie
test-gameover.mjs test della fine della fila, della schermata GAME OVER e del riavvio della zona
test-zone.mjs     test della persistenza degli amici per zona, della squadra di zona e del codice «amici»
test-affinity.mjs test delle nature, dei moltiplicatori, delle sintesi e dei consigli di squadra
test-waves.mjs    test delle ondate, dell'arena a stanze, dei cancelli, degli alleati, del conto delle uccisioni e del record
test-wave-map.mjs test della pianta dell'arena: stanze, muri, finestre, cammini e determinismo
test-boot.mjs     test del bootstrap vero: DOM finto, import di main.js, home accesa e dieci fotogrammi senza errori
test-dom.mjs      il DOM finto che usa test-boot.mjs: nodi, classi, canvas 2D e WebGL, audio e localStorage
test-intro.mjs    test della zona 0: lezioni, stivali, TURBO, portale e consegna
test-tutorial.mjs test delle prove: obiettivi, soglie, segnali, avvisi, blocchi e il mago sul palco e le due guardie
test-dream.mjs    test dello shader del sogno: GLSL, uniformi, limiti, niente velo e ripiego
test-zone0.mjs    test del brano di apertura: note, variazioni, timbri e aggancio ai livelli
test-midi-charts.mjs test dei tre brani scritti: note, tamburi, sorteggio, tema del mago, raddoppio udibile e kit della zona
test-boss-attacks.mjs test dei repertori: mosse per tipo, avvisi, armi, proiettili e invulnerabilità
test-chat.mjs     test dell'aspetto di ChatGippitì: modello, sagoma, ritratto e verso
test-menu.mjs     test del menu: emblema, pulsante di ripresa, tagline assente e comandi in finestra
test-home.mjs     test della home a due porte e del palco: piani alternati, camera, diorama, CSS e filo con main
test-cinema.mjs   test della regia: timeline, minimo di lettura, inquadrature, aerea e ritorno al gioco
test-preview.mjs  test dell'anteprima dei link: description breve, open graph coerente, niente build né APK
test-ost.mjs       test del catalogo OST: tracce per zona, brani scritti, remix della home, ricerca per nome, peso
test-dnb.mjs       test del remix drum and bass: groove nella griglia, stesso materiale del tema, lead sulle posizioni del tema, strada dal pannello
test-versus.mjs   test delle 153 battute, dei tempi e delle posizioni di camera
test-credits.mjs  test dei titoli di coda: sezioni, licenze, font, ultima tappa, titoli dei brani e label nel menu
test-settings.mjs test delle impostazioni: tabella dei caratteri, storage, pannello su DOM finto, link e caselle della visuale
test-slices.mjs   test delle fette come punteggio: contatore, drop, nessuna spesa e HUD
test-projectiles.mjs test dei colpi per personaggio: tabella, comportamenti, traiettorie e munizioni
test-shot-sample.mjs test del campione di Povia: header WAV, durata, volume, crediti e ripiego sulla sintesi
test-corners.mjs  test degli angoli: due token, pannelli e controlli, cerchi, libro concentrico e mappa senza tagli
test-slice-streak.mjs test della serie di fette: somma, finestra, coda, azzeramento e pannello laterale
test-powerups.mjs test di sblocco, cariche, cronometri, effetti, HUD e scudo
test-savefile.mjs test di hash, round-trip, rifiuto delle manomissioni, limiti e nomi file
test-reset.mjs    test dell'azzeramento dei progressi: reset puro, conferma a tre passaggi, HTML e CSS
test-collectibles.mjs test di cimeli, copertura delle regioni, registrazione e riepilogo
test-relic-models.mjs test dei sessanta modelli, varianti, misura comune e visore della scheda
test-codex.mjs    test di completezza e forma delle 30 schede amico
test-cutscenes.mjs test di copertura delle 60 cutscene, testi, scene e markup SVG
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
test-ost-player.mjs test del player OST: un giro senza dissolvenza, loop singolo senza fine, sequenza e coda che non si pianta, shuffle, pausa, barra, cursore che sposta il giro
test-ost-panel.mjs test del pannello OST su un DOM finto: settantanove righe, clic, riga accesa, trasporto e modi
test-home-player.mjs test del player della home: due tracce in tondo, play/stop, avanti ciclico, barra che sposta, titolo che scorre, montaggio su un DOM finto
test-ost-visualizer.mjs test dello schermo PSX: barre, cime che scendono, scansione, palette e geometria
test-life.mjs     test di vite e barra: tre colpi per cuore, barra vuota con le vite in piedi, cadute e cure
test-noir-zone.mjs test della zona 7: eroe Stefano, Grisbino in gabbia solo nella prima tappa, cutscene, scenetta e resoconto
test-noir-look.mjs test del filtro e della pioggia: limiti, curva monotona, stacchi di luminanza della tavolozza, GLSL nel post, strisce
test-noir-jazz.mjs test del jazz noir: determinismo, durata, swing, contrabbasso, catalogazione, griglie ritirate
```

Il tema della home si esporta anche in MIDI: `npm run midi` (cioè `node scripts/export-midi.mjs`) scrive `src/assets/home-theme.mid` dai dati di `homeTheme()`, quindi il file non può divergere dalla traccia che suona il gioco. Il binario non è versionato: si rigenera dal codice, che resta l'unica fonte. `test-midi.mjs` rilegge i byte prodotti e ne verifica header, numero di tracce, note on e off appaiati, fine del giro e determinismo. Il file è tipo 1, cinque tracce, 480 tick per battito: batteria sul canale 10, basso, tastiera e melodia con i program change di base, leggibile in qualsiasi DAW.

Dettagli su fonti narrative e scelte in [LORE.md](../LORE.md).

## Tempo sprecato in baggianate

Non tutto quello che è stato costruito serve ancora. Questo elenco sta qui per non raccontarsela: ore spese su cose poi buttate via, con il commit che le ha chiuse. Gli orari sono UTC, come li scrive il registro del repository, e le sigle sono commit abbreviati.

- Guestbook. Nato con backend (`0e9dd59d`, 24 dicembre 13:49), rifatto sulle issue di GitHub (`afedaeca`, 16:18), aggiustato nella cache (`4cf52d28`, 16:23), rifatto su file statico con la Action (`0f555bed`, 16:28, e `149b3858`, 16:34), poi buttato via (`10a8f95a`, 17:12). Tre ore e ventitré minuti, cinque versioni, zero saluti. La cancellazione è costata dodici commit, uno per file, perché l'API di GitHub elimina un file alla volta.

- Musica a 1,5x con l'amplificatore, con `src/music-tempo.js` e il suo test (`eaacc6a7`, 22 dicembre 14:49). Tolta quando si è capito che il brano sta in tempo da solo (`f31a0285`, 23 dicembre 20:13). Ventinove ore.

- Tagline del menu, con le sue regole CSS (`c0fc28bd`, 21 dicembre 19:32). Tolta la sera stessa (`30b6144f`, 23:30). Quattro ore.

Le tre hanno la stessa causa: nessun vincolo scritto prima di iniziare. Il guestbook non poteva funzionare su GitHub Pages perché una page non riceve scritture; la velocità della musica era un'idea in cerca di un problema; la tagline non diceva niente che il marchio non dicesse già.

## Prove

`npm test` concatena una prova per area con `&&` e passa tutta su un checkout pulito, con Node 18 o più recente, senza browser e senza GPU.

Il palco finto sta in `test-dom.mjs`: nodi, classi, canvas 2D, contesto WebGL, audio e `localStorage`. Il contesto WebGL non è un no-op che risponde sempre lo stesso numero: ha le costanti vere, limiti piccoli ma coerenti (`GL_LIMITS`), programma e shader che risultano compilati e un contesto 2D separato, perché sul WebGL `lineWidth` è una funzione e sul 2D è un numero. Con un 4096 per ogni `getParameter` three allocava tabelle grandi quanto il limite e un pannello si mangiava due giga.

Chi disegna davvero accetta un renderer dall'esterno: `MenuStage`, `PanelViewer` e `ArenaThumbs`. Le prove passano un renderer che conta i fotogrammi, invece di spegnere il modulo e provare un ramo morto. `fakeCanvas` e `fakeRenderer` di `test-dom.mjs` servono ai moduli provati da soli; `install()` monta la pagina intera.

Due trappole già pagate, da non ripetere: `install()` espone `self`, senza cui il `dispose()` del renderer esplode, e `needsUpdate` di un materiale three è solo un setter — la prova che vuole sapere se il materiale si ricompila guarda `version`. Geometrie e materiali si liberano con l'evento `dispose`: i flag `.disposed` non esistono.

Le prove che leggono il filesystem (`test-corners`, `test-source`, `test-main-split`, `test-preview`) non montano niente.
