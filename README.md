# T-BOY's GRISBINO - ADVENTURES IN FURRYLAND

> Progettino personale, molto ludico e per nulla serio: nasce per divertimento tra amici, senza alcuna pretesa.

Platformer 3D in **three.js**, ambientato nel mondo del *Ciclo di Grisbino* (Petites Maisons Books).
Guida Grisbino in 50 livelli nuovi. Libera gli amici e apri il portale. Altri 5 livelli sono nell’Archivio.

Personaggi e situazioni vengono dal libro. Livelli, mosse, minigiochi e musica sono originali. Modelli ed effetti sono generati dal codice; il solo font retro viene caricato da Google Fonts.

## Avvio

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output statico in dist/
npm test         # test puri di progressione e minigiochi, senza Three.js/Vite
```

Serve Node 18+. Il deploy su GitHub Pages è configurato in `.github/workflows/pages.yml`: in Settings → Pages serve *Source: GitHub Actions*.

## Comandi

| Azione | Tasto |
|---|---|
| Muoversi | `W A S D` |
| Camera | mouse (clicca sul gioco per catturarlo) o frecce |
| Salto / doppio salto / planata | `Spazio`, di nuovo `Spazio`, poi tieni premuto |
| **Stivalata** (carica, rompe casse e gabbie) | `Shift` |
| **Slap di basso** (onda d'urto) | `E`, `F` o click |
| Entrare in una porta bonus | `E`, `F`, click o pulsante touch `Slap` vicino alla porta |
| Pausa / audio | `P` o `Esc` / `M` |

## Comandi mobile

Sui dispositivi con puntatore touch i controlli compaiono automaticamente durante il gioco:

- joystick analogico in basso a sinistra per muoversi;
- trascinamento sullo sfondo per ruotare la camera;
- `Salta`: due tocchi per salto e doppio salto, terza pressione mantenuta per planare;
- `Stivalata` e `Slap` per le due mosse di combattimento;
- `Pausa` e `Audio` in alto a destra;
- pulsanti dedicati nei minigiochi, diversi in base al gioco.

Il layout rispetta le safe-area dei bordi e del notch. Su touch sono ridotti automaticamente pixel ratio, ombre, decorazioni ed effetti; camera e FOV si adattano anche all'orientamento verticale. Il gioco va in pausa quando l'app passa in background.

Nemici diversi hanno punti deboli diversi: alcuni cedono solo alla Stivalata, altri solo allo Slap, e il gioco te lo ricorda con un suggerimento la prima volta.

## Progressione e livelli

L'avventura contiene **50 livelli**, divisi in **10 blocchi da 5**. Nei primi quattro puoi scegliere l'ordine. Il quinto richiede tutti e quattro. Il blocco successivo richiede il quinto precedente.

1. **La band di Borgotrebbia**: debolezze dei nemici alternate tra Slap e Stivalata.
2. **La magione dei Lodigiani**: il portale richiede tutti gli amici del livello.
3. **Il Natale di Marie Antoine**: piattaforme mobili e gravità ridotta.
4. **Il bosco dei sogni**: oscurità, lanterna intorno a Grisbino e salti lunari.
5. **Pittolo e il Dream Saloon**: limiti di tempo decrecenti.
6. **Il Torneo delle Quattro Ganasce**: arena con boss multipli.
7. **Le indagini di Stefano**: obiettivi di fette-indizio; i primi quattro livelli non hanno boss.
8. **Silicio, coccodrilli e onde 5G**: vento laterale variabile.
9. **Gossolombolo e Carpaneto**: piattaforme che crollano e dopo ritornano.
10. **Marte, il Benaco e l'ultima corsa**: ghiaccio, accelerazione ridotta e gravità variabile.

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

Le porte hanno difficoltà crescente, dai tier 1 ai 7. Dopo la prima visita puoi rigiocare dal menu. La prima vittoria dà `25 × tier` fette e un cuore massimo, fino a 5. Le fette vinte dal menu passano al livello successivo. I replay non duplicano i premi. Le fette bonus non contano negli obiettivi «indizi».

## Salvataggi

La chiave resta `grisbino3d:v1` per non perdere i dati esistenti; il contenuto viene migrato alla versione 2. Sono preservati `best` e `friends`, e vengono aggiunti record dei minigiochi, bonus e massimo dei cuori. I progressi sono salvati nel `localStorage`.

## Struttura

```
src/
  main.js          ciclo di gioco, camera, salvataggi e flusso dei minigiochi
  player.js        movimento, collisioni AABB, salto/planata/Stivalata/Slap
  world.js         generatore procedurale, piattaforme mobili e che crollano
  entities.js      gemme, casse, nemici, boss, amici, checkpoint, portali, porte
  levels.js        50 livelli nuovi, 10 blocchi e 5 livelli legacy
  progression.js   migrazione, sblocchi, requisiti del portale e ricompense
  minigame-core.js logica pura dei tre minigiochi
  minigames.js     rendering canvas 2D e input dei minigiochi
  models.js        modelli procedurali
  audio.js         effetti e musica sintetizzati con WebAudio
  ui.js, input.js, util.js, style.css
test-core.mjs      test Node di dati, progressione, portale e minigiochi
```

Dettagli su fonti narrative e scelte in [LORE.md](LORE.md).

## Roadmap

- Collisione della camera con le isole
- Modelli e texture fatti a mano al posto di quelli procedurali
- Più boss-fight e mosse (il basso come arma a distanza)
- Test su dispositivi mobile reali e bilanciamento dei tier più alti

## Licenza

MIT (vedi `LICENSE`). Il testo e la lore del *Ciclo di Grisbino* restano dei rispettivi autori.
