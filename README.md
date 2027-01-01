# Grisbino 3D

Platformer 3D in **three.js** sul *Ciclo di Grisbino* (Petites Maisons Books). Guida Grisbino in cinquanta tappe dopo le cinque lezioni della zona 0, libera gli amici in gabbia e apri il portale; altri cinque livelli stanno nell'Archivio. Personaggi e situazioni vengono dal libro; livelli, mosse, minigiochi e musica sono originali. Modelli, materiali ed effetti sono generati dal codice, senza file 3D né texture.

A schermo il gioco si chiama «T-Boy's Grisbino — Adventures in Furryland». Progettino personale, molto ludico e per nulla serio.

[Gioca nella pagina](https://toctocduck.github.io/grisbino-3d/) · [Cambiamenti](CHANGELOG.md) · [Il libro](https://cagibi.petitesmaisons.it/cdg/)

## Avvio

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # sito statico in dist/
npm test         # prove Node, una per area
```

Serve Node 18+. Il deploy su GitHub Pages è in `.github/workflows/pages.yml`: in Settings → Pages serve *Source: GitHub Actions*.

`npm test` oggi non arriva in fondo su un checkout pulito: quattro prove da aggiornare, descritte in [docs/sviluppo.md](docs/sviluppo.md#prove-da-aggiornare).

## Comandi

| Azione | Tastiera e mouse | Controller |
|---|---|---|
| Muoversi | `W A S D` | stick sinistro o D-pad |
| Camera | mouse dopo il clic, o frecce | stick destro |
| Salto, doppio salto, planata | `Spazio`, poi tieni premuto | A / Cross |
| TURBO degli stivali | `Shift` | X / Quadrato |
| Colpo di basso | `E` o `F` | B / Cerchio |
| Colpo a distanza | `Q` o clic sinistro | Y / Triangolo |
| Poteri temporanei | `1` `2` `3` | LB / RB / LT |
| Visuale (quattro inquadrature) | `V` | tendina in pausa |
| Centratura automatica | `C` in pausa | casella in pausa |
| Pausa | `P` o `Esc` | Start |
| Audio | `M` | Select |
| Console dei codici | `\` | «Codici» in pausa |

I nomi A/B/X sono quelli Xbox: su altri controller cambia la serigrafia, non la posizione. Il dettaglio di ogni riga, con le condizioni e i tempi, sta in [docs/combattimento.md](docs/combattimento.md).

## Il gioco

Dieci zone da cinque tappe, più le cinque lezioni della zona 0 e i cinque livelli dell'Archivio: sessanta tappe in tutto. Ogni tappa ha un obiettivo dichiarato nell'HUD e ogni zona si chiude con il suo boss.

Attorno alle tappe: amici in gabbia da liberare (trentuno schede nella Raccolta), sessanta cimeli da trovare, minigiochi dietro le porte bonus, il tomo da leggere zona per zona, novanta tracce nell'OST che si ascoltano in un pannello con trasporto e modalità di ripetizione, i salvataggi su file `.grisb`, il Duello Mandello a due giocatori sullo stesso schermo, la modalità a ondate, la Gabbia dei Sette e la corsa del giorno generata dalla data.

## Gli amici e le armi personali

Ogni amico ha modello, voce e scheda suoi. ChatGippitì un androide bianco con visiera ciano, antenna a luce rossa e tre tasti sul petto, con un getto di spinta al posto delle gambe: fluttua, non cammina. I versi seguono la specie e non il personaggio: tre bip quadri in discesa per ChatGippitì, clacson `bip bip` per Matteo.

Quando un amico prende il posto di Grisbino non eredita il Colpo di basso: porta la sua arma personale, quella che nel libro è strumento, mestiere o difetto. Sono trentuno, una per personaggio; eccone cinque.

| Amico | Arma personale | Strumento o tratto |
|---|---|---|
| Luca | Badilata | badile |
| Joe | Cacofonia | flauto dolce |
| Tom | Colpo di timpano | percussioni |
| Brisé | Guantata | guanti |
| Gian | Contrabbassata | contrabbasso |

Le armi colpiscono nemici, casse e gabbie senza consumare colpi e usano la debolezza «Colpo di basso» dei nemici, quindi una tappa con nemici deboli solo all'onda sonora resta giocabile con qualunque avatar. Cambiano nome, suono, colore, gittata, apertura del cono e recupero: la tabella completa è in [docs/combattimento.md](docs/combattimento.md#le-armi-degli-amici).

## Come è fatto

Un solo pacchetto Vite, nessun backend: la pagina è statica e i progressi stanno in `localStorage`, più l'export su file.

```
index.html        tutte le schermate come overlay, una per pannello
src/main.js       bootstrap: renderer, scena, input, salvataggi e ciclo di gioco
src/main/         una schermata per file, collegate dal contratto `api`
src/ui/           la classe UI, divisa per schermata
src/world.js      isole procedurali; src/arena-layout.js le otto forme delle arene
src/levels.js     le sessanta tappe: dieci blocchi, cinque lezioni, cinque in Archivio
docs/             la documentazione tecnica
scripts/          export MIDI e generatore del changelog
test-*.mjs        una prova per area, concatenate da `npm test`
android-wrapper/  il guscio WebView per l'APK
```

Il render è in stile PSX: render target interno a 272×544 pixel, upscaling nearest, vertex snapping e 32 livelli di colore. L'interfaccia è Pixelify Sans, sostituibile dalle impostazioni. Il dettaglio sta in [docs/grafica.md](docs/grafica.md) e [docs/interfaccia.md](docs/interfaccia.md).

## Documentazione

| File | Cosa contiene |
|---|---|
| [docs/gioco.md](docs/gioco.md) | livelli, zone, zona 0, minigiochi, progressione |
| [docs/combattimento.md](docs/combattimento.md) | comandi completi, armi, boss, danno e vite |
| [docs/modalita.md](docs/modalita.md) | ondate, squadra, duello, Gabbia dei Sette, corsa del giorno |
| [docs/raccolte.md](docs/raccolte.md) | schede degli amici, libro, cimeli |
| [docs/interfaccia.md](docs/interfaccia.md) | home, hub, pannelli, HUD, impostazioni, salvataggi |
| [docs/grafica.md](docs/grafica.md) | stile PSX, visuali, camera, modelli |
| [docs/audio.md](docs/audio.md) | motore audio, catalogo OST, brani e remix |
| [docs/codici.md](docs/codici.md) | console dei codici e i ventidue trucchi |
| [docs/telefono.md](docs/telefono.md) | pagina da telefono, APK, controller |
| [docs/sviluppo.md](docs/sviluppo.md) | confini dei moduli, albero dei file, prove |
| [CHANGELOG.md](CHANGELOG.md) | ogni commit, per versione (`npm run changelog`) |
| [LORE.md](LORE.md) | dal libro al gioco: personaggi e mondi |
| [MODI.md](MODI.md) | i cinque modi musicali e le loro griglie |

## Roadmap

- Collisione della camera con le isole.
- Illustrazioni delle cutscene disegnate a mano al posto degli SVG procedurali.
- Modelli e texture fatti a mano al posto di quelli procedurali.
- Più boss e più mosse, col basso usato anche a distanza.
- Prova su controller reali, sulla WebView Android e sulla giocabilità del pad touch.
- Bilanciamento dei tier più alti.

## Licenza

MIT (vedi `LICENSE`). Il testo e la lore del *Ciclo di Grisbino* restano dei rispettivi autori.
