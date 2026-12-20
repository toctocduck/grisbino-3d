# T-BOY's GRISBINO - ADVENTURES IN FURRYLAND

> Progettino personale, molto ludico e per nulla serio: nasce per divertimento tra amici, senza alcuna pretesa.

Platformer 3D in **three.js**, ambientato nel mondo del *Ciclo di Grisbino* (Petites Maisons Books).
Guida Grisbino in 50 livelli nuovi. Libera gli amici e apri il portale. Altri 5 livelli sono nell’Archivio.

Personaggi e situazioni vengono dal libro. Livelli, mosse, minigiochi e musica sono originali. Modelli ed effetti sono generati dal codice; il solo font retro viene caricato da Google Fonts.

## Page e APK

- [Gioca alla page GitHub Pages](https://toctocduck.github.io/grisbino-3d/). La page pubblica il ramo `main`: le modifiche di `versione-android` compaiono solo dopo merge e deploy.
- [Apri le build “Build APK Android”](https://github.com/toctocduck/grisbino-3d/actions/workflows/android-apk.yml). Seleziona l’ultimo run riuscito su `versione-android`, apri **Artifacts** e scarica `grisbino-3d-android-debug`. Il download è uno ZIP: estrailo per ottenere `app-debug.apk`.

L’APK è una build debug, non pubblicata su Play Store. Richiede Android 6.0 o successivo, Android System WebView e connessione. Durante l’installazione Android può chiedere di autorizzare le fonti sconosciute soltanto per il browser o il file manager usato.

## Avvio

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output statico in dist/
npm test         # test Node di progressione, input, camera, mappa e minigiochi
```

Serve Node 18+. Il deploy su GitHub Pages è configurato in `.github/workflows/pages.yml`: in Settings → Pages serve *Source: GitHub Actions*.

## Comandi

| Azione | Tastiera e mouse | Controller standard |
|---|---|---|
| Muoversi | `W A S D` | stick sinistro o D-pad |
| Inclinare la camera | mouse, dopo il click che lo cattura, o frecce | stick destro |
| Salto / doppio salto / planata | `Spazio`, di nuovo `Spazio`, poi tieni premuto | pulsante inferiore, A/Cross |
| **Carica degli stivali**: scatto in avanti che rompe casse e gabbie | `Shift` | pulsante sinistro, X/Quadrato |
| **Colpo di basso**: onda sonora ravvicinata | `E`, `F` o click | pulsante destro, B/Cerchio |
| Entrare in una porta bonus | `E`, `F` o click | B/Cerchio vicino alla porta |
| Pausa | `P` o `Esc` | Start |
| Audio | `M` | Select |
| Menu e dialoghi | Tab, Invio o click | D-pad per il focus e A/Cross per attivare |

I nomi A/B/X sono quelli Xbox; su altri controller cambia la serigrafia, non la posizione nella mappatura standard. Il colpo e la carica da controller sono immediati.

## Comandi mobile

Sui dispositivi touch i controlli stile Game Boy compaiono durante il gioco e nei minigiochi:

- `D-pad` per muoversi; swipe sullo sfondo per inclinare leggermente la camera;
- `A`: salto, doppio salto e planata tenendo premuto; azione principale nei minigiochi;
- `B` singolo: Colpo di basso dopo una finestra di 240 ms; secondo `B` entro 240 ms dal primo rilascio: Carica degli stivali immediato, senza Colpo singolo;
- `Start`: pausa, anche nei minigiochi; `Select`: audio;
- nei minigiochi il doppio B è disattivato e B resta immediato, per non alterare i riflessi del Duello lampo.

La finestra di 240 ms distingue i due comandi senza eseguire entrambi, ma introduce 240 ms di latenza sul colpo touch singolo. È una scelta deliberata; da controller B e X non hanno questa latenza. La pressione lunga di B non è più usata.

La camera segue dietro al player e si riallinea in avanzo o durante la carica. Swipe, frecce e stick destro applicano un offset limitato; dopo circa 2,2 secondi senza input manuale l'offset torna al centro. Il movimento laterale non forza l'allineamento, per evitare rotazioni a spirale con il movimento relativo alla camera.

Il layout rispetta le safe-area dei bordi e del notch. Su touch sono ridotti pixel ratio, ombre, decorazioni ed effetti; camera e FOV si adattano all'orientamento verticale. Il gioco va in pausa quando l'app passa in background.

## Tablet

iPad, tablet Android senza `Mobile` nello user agent e schermi coarse con lato minore di almeno 600 px ricevono la classe `tablet-device`. Il layout usa controlli e HUD più grandi, dialoghi adattati e minigiochi con pannello centrale in landscape. La detection non si basa solo sulla larghezza, così un phone in landscape non viene trattato come tablet. Sono verificati i casi mock e i flussi headless phone/tablet, non il rendering su tablet fisici.

## Controller e compatibilità

Il polling usa `navigator.getGamepads()` a ogni frame, deadzone radiale 0,18 e edge detection dei pulsanti. Il menu mostra se l'API è assente, disponibile o se un controller è connesso. Se l'API manca, tastiera e touch continuano a funzionare.

- [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API) dichiara la Gamepad API ampiamente disponibile, con possibili differenze nelle singole funzionalità, e raccomanda il polling a ogni frame.
- [WebKit](https://webkit.org/blog/7477/new-web-features-in-safari-10-1/) documenta il supporto da Safari 10.1 su macOS e iOS 10.3, con controller MFi su iOS. Questo non certifica ogni combinazione di iPadOS, browser e controller.
- I [dati MDN browser-compat-data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json) segnano `webview_android` come mirror di Chrome per `navigator.getGamepads()`. La versione effettiva della WebView, il produttore del dispositivo e il controller contano comunque: il wrapper non ha un driver nativo di riserva.

Sono supportati gli indici della mappatura standard, non layout proprietari non rimappati dal browser. Non è presente una schermata di riassegnazione. I test usano controller mock; resta da verificare hardware reale su browser e WebView.

## Safari e wrapper Android

Su Safari touch il rilevamento usa anche `navigator.maxTouchPoints`, così iPad con trackpad conservano i controlli touch. Sono gestiti viewport dinamico, safe-area, `webkitAudioContext` e ripresa dell'audio dopo un gesto. Su Safari touch il pixel ratio è limitato a 1.25 e le ombre a 512 pixel. Sono misure prudenziali, non benchmark: la resa sui dispositivi reali è ancora da verificare.

Il wrapper nativo in [`android-wrapper/`](android-wrapper/) apre soltanto `https://toctocduck.github.io/grisbino-3d/`. Il workflow `.github/workflows/android-apk.yml` compila un APK debug e lo pubblica come artifact Actions. Richiede Android 6.0 o successivo e Android System WebView. I salvataggi del wrapper sono separati da quelli del browser e la pagina su GitHub Pages deve essere aggiornata per ricevere le nuove versioni web.

Nemici diversi hanno punti deboli diversi: alcuni cedono solo alla Carica degli stivali, altri solo al Colpo di basso, e il gioco lo ricorda con un suggerimento la prima volta.

## Progressione e livelli

L'avventura contiene **50 tappe**, disposte in **10 regioni da 5** sulla mappa di Furryland. Selezioni una regione per aprire il suo sentiero; le regioni bloccate restano consultabili, ma i livelli disabilitati rispettano ancora `levelLock()`. Nelle prime quattro tappe puoi scegliere l'ordine. La quinta richiede tutte e quattro. La regione successiva richiede la quinta tappa precedente.

Su phone la mappa mondiale diventa una griglia a due colonne, senza scorrimento orizzontale. Toccare una regione apre il dettaglio in una schermata separata; “Torna alla mappa delle regioni” riporta alla griglia. Su tablet e desktop mappa e dettaglio sono affiancati. Avviare una tappa seleziona la sua regione al ritorno al menu. I nodi sono pulsanti HTML accessibili, con focus da controller; il path SVG è decorativo e viene nascosto nel layout a griglia. L'Archivio è una deviazione separata con cinque tappe.

1. **Borgotrebbia e il Gattone**: debolezze dei nemici alternate tra Colpo di basso e Carica degli stivali.
2. **La magione dei Lodigiani**: il portale richiede tutti gli amici del livello.
3. **La casa di Marie Antoine**: piattaforme mobili e gravità ridotta.
4. **Il bosco dei sogni**: oscurità, lanterna intorno a Grisbino e salti lunari.
5. **Pittolo e il Dream Saloon**: limiti di tempo decrecenti.
6. **La palestra del Re Gaio**: arena con boss multipli.
7. **I canali e il Luna Park**: obiettivi di fette-indizio; i primi quattro livelli non hanno boss.
8. **Il covo dei coccodrilli**: vento laterale variabile.
9. **Gossolombolo e Carpaneto**: piattaforme che crollano e dopo ritornano.
10. **Marte e il Benaco**: ghiaccio, accelerazione ridotta e gravità variabile.

I cinque livelli originali sono separati nell'**Archivio** e conservano ids e progressi precedenti: Gossolombolo, Carpaneto Shinken, Pittolo, Rapa Nui e Marte. Marte richiede ancora almeno 5 amici liberati in totale.

I livelli sono generati da un `seed`. Le oscillazioni delle piattaforme mobili sono limitate; le piattaforme che crollano non ospitano nemici, casse o checkpoint e tornano solide dopo pochi secondi.

## Come si gioca

- Raccogli le **fette di sburropizza** (gialle 1, rosse 5, verdi 10, viola 25).
- Rompi le casse, accendi gli **amplificatori** (checkpoint) e salta sui trampolini.
- Libera gli **amici** nelle gabbie sulle isole laterali: servono doppio salto e planata.
- Sconfiggi tutti i boss richiesti e soddisfa gli eventuali obiettivi di amici o fette: si apre il portale e il livello è concluso.
- Nei livelli a tempo, allo scadere del cronometro puoi riprovare o tornare al menu.

## Minigiochi e porte bonus

Ci sono **20 porte opzionali**, nei livelli 2 e 4 di ogni blocco. La rotazione comprende tre giochi ispirati alla struttura dei sub-game da cabinato, con implementazioni e temi originali:

- **Duello lampo** (Quick Draw): aspetta «ORA!» e premi `Spazio`, `E` o `Invio`; una partenza anticipata assegna il round alla CPU. Vince chi ottiene due round.
- **Rally Sburro-bombe** (Bomb Rally): muoviti con `A/D` o le frecce e premi `Spazio` o `E` vicino alla bomba per respingerla. Primo a cinque punti contro la CPU.
- **Volo radente** (Air Grind): `Spazio`, `W` o `Su` per saltare, `S` o `Giù` per abbassarti. Schiva rocce e sbarre, raccogli fette e raggiungi il traguardo con tre vite.

Su touch i minigiochi usano D-pad, A e B; Start sospende il gioco.

Le porte hanno difficoltà crescente, dai tier 1 ai 7. Prima della scoperta la mappa mostra soltanto una porta nascosta, senza rivelare il minigioco. Dopo la prima visita puoi rigiocare dalla regione corrispondente. La prima vittoria dà `25 × tier` fette e un cuore massimo, fino a 5. Le fette vinte dal menu passano al livello successivo. I replay non duplicano i premi. Le fette bonus non contano negli obiettivi «indizi».

## Salvataggi

La chiave resta `grisbino3d:v1` per non perdere i dati esistenti; il contenuto viene migrato alla versione 2. Sono preservati `best` e `friends`, e vengono aggiunti record dei minigiochi, bonus e massimo dei cuori. I progressi sono salvati nel `localStorage`.

## Struttura

```
src/
  main.js          ciclo di gioco, salvataggi e flusso dei minigiochi
  camera.js        rig in terza persona, offset manuale e riallineamento
  player.js        movimento, collisioni AABB, salto/planata/carica/colpo
  world.js         generatore procedurale, piattaforme mobili e che crollano
  entities.js      gemme, casse, nemici, boss, amici, checkpoint, portali, porte
  levels.js        50 livelli nuovi, 10 regioni e 5 livelli legacy
  map.js           cartografia, coordinate, path e stato delle regioni
  progression.js   migrazione, sblocchi, requisiti del portale e ricompense
  minigame-core.js logica pura dei tre minigiochi
  minigames.js     rendering canvas 2D e input dei minigiochi
  device.js        rilevamento touch, tablet e Safari
  models.js        modelli procedurali
  audio.js         effetti e musica sintetizzati con WebAudio
  ui.js, input.js, util.js, style.css
test-core.mjs      test Node di dati, progressione, portale e minigiochi
test-input.mjs     test di Game Boy, doppio B, tablet e gamepad mock
test-camera.mjs    test del rig e dei limiti della camera
test-map.mjs       test di regioni, path, sblocchi e porte sulla mappa
```

Dettagli su fonti narrative e scelte in [LORE.md](LORE.md).

## Roadmap

- Collisione della camera con le isole
- Modelli e texture fatti a mano al posto di quelli procedurali
- Più boss-fight e mosse (il basso come arma a distanza)
- Test su dispositivi mobile e controller reali, inclusa la WebView Android
- Bilanciamento dei tier più alti

## Licenza

MIT (vedi `LICENSE`). Il testo e la lore del *Ciclo di Grisbino* restano dei rispettivi autori.
