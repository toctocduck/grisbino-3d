# Wrapper Android per Grisbino 3D

App Android nativa minima con una WebView che apre `https://toctocduck.github.io/grisbino-3d/?app=1`. Il parametro `app=1` accende la modalità app del sito: il gioco parte anche da telefono e mostra il pad touch. Non contiene una copia del gioco e non funziona offline. Richiede Android 6.0 o successivo e una versione aggiornata di Android System WebView.

## Cosa blocca

- Zoom da doppio tap, controlli di zoom e pinch zoom nella WebView.
- Selezione del testo, menu contestuali e trascinamento da pressione lunga.
- Navigazione verso origini diverse da `https://toctocduck.github.io/grisbino-3d/`.
- Accesso a file e content provider, contenuti misti HTTP/HTTPS e geolocalizzazione.

La pagina può ancora scorrere nei menu. Gli eventi pointer di D-pad, A, B e camera non vengono intercettati dall'Activity. Nel browser Safari pubblico lo zoom con pizzico non viene disabilitato; la limitazione dello zoom vale solo per questo wrapper.

## Controlli web usati dall'app

Il pad è quello che il sito mostra con ?app=1: levetta analogica a sinistra, quattro pulsanti a destra, START e SELECT in alto a destra. Ogni pulsante porta il codice tasto della tastiera, quindi il gioco non ha un ramo dedicato al telefono.

| Comando | Tasto inviato | Funzione |
|---|---|---|
| Levetta | — | Movimento e direzioni nei minigiochi |
| SALTO | Spazio | Salto, doppio salto, planata tenendo premuto |
| ATTACCA | E | Colpo di basso, o l'arma dell'amico in campo |
| TURBO | Shift | Scatto con puzzetta che ferisce dietro |
| COLPO | Q | Colpo a distanza del personaggio, un colpo per tiro |
| Icone poteri nell'HUD | — | Tocca l'icona per attivare un potere |
| START | Esc | Pausa, anche nei minigiochi |
| SELECT | M | Audio acceso o spento |
| Codici | — | Dal pannello pausa, con la tastiera di sistema |
| Swipe sullo sfondo | — | Inclinazione della camera, poi torna al centro |
| Controller standard | — | Stick/D-pad, A salto, B colpo, X turbo, Y colpo a distanza, Start/Select |

I pulsanti touch sono immediati: nessuna finestra di attesa per distinguere colpi singoli e doppi, perché ogni azione ha il suo pulsante. Il contenitore del pad lascia passare alla camera i tocchi che non finiscono su un comando, e i pannelli dei menu stanno sopra al pad invece che sotto.

## Controller e versioni WebView

L'Activity non intercetta gli eventi del controller: usa la Gamepad API della pagina nella WebView. Il menu mostra se `navigator.getGamepads()` è disponibile e se un controller viene rilevato. Se l'API manca, restano usabili touch e tastiera, ma non esiste un fallback nativo.

I [dati MDN browser-compat-data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json) segnano `webview_android` come mirror di Chrome per questa API. minSdk 23 indica soltanto che l'app si installa da Android 6.0: non garantisce la versione della WebView, il riconoscimento del controller o una mappatura standard. Servono prove sull'hardware e, se necessario, aggiornare Android System WebView.

## Build con GitHub Actions

Il workflow `../.github/workflows/android-apk.yml` usa JDK 17, Gradle 8.9, Android Gradle Plugin 8.7.3 e Android SDK 35. Si avvia sui push di `versione-android` che modificano il wrapper e manualmente con `workflow_dispatch`.

Al termine pubblica l'artifact `grisbino-3d-android-debug`. Il job esegue `assembleDebug`, verifica l'APK con `apksigner` e controlla package e SDK con `aapt` prima dell'upload.

Per scaricare l'APK:

1. Aprire la scheda Actions del repository e selezionare il run `Build APK Android`.
2. Scaricare l'artifact `grisbino-3d-android-debug` e estrarre `app-debug.apk`.
3. Consentire l'installazione da origine sconosciuta solo per il browser o il file manager usato.
4. Installare l'APK e aprire Grisbino 3D.

È un APK debug firmato con la chiave debug generata da Gradle, adatto a uso personale. Non è una build release firmata per Play Store.

## Build locale

Servono JDK 17, Gradle 8.9 e Android SDK con platform 35 e build-tools 35.0.0.

```bash
cd android-wrapper
gradle --no-daemon assembleDebug
```

L'APK si trova in `app/build/outputs/apk/debug/app-debug.apk`.

## Salvataggi e aggiornamenti

Il `localStorage` appartiene al profilo dell'app e non è condiviso con Safari, Chrome o altri browser. Cancellare i dati dell'app cancella anche i progressi. La chiave del gioco resta `grisbino3d:v1`.

Le modifiche al solo sito web non richiedono una nuova compilazione dell'APK: alla riapertura la WebView carica la versione pubblicata su GitHub Pages. Le modifiche al wrapper nativo richiedono invece una nuova build. Il wrapper non contiene il gioco: se Pages serve già la 0.44.0, alla riapertura l'app mostra la versione nuova senza ricompilare. Le modifiche al pad o ai testi arrivano allo stesso modo, perché sono nel sito.
