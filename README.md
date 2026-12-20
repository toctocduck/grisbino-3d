# T-BOY's GRISBINO - ADVENTURES IN FURRYLAND

> Progettino personale, molto ludico e per nulla serio: nasce per divertimento tra amici, senza alcuna pretesa.

Platformer 3D in **three.js**, ambientato nel mondo del *Ciclo di Grisbino* (Petites Maisons Books).
Interpreti Grisbino, il gatto con gli stivali che suona il basso, e liberi gli amici della band da gabbie, sindache e cultisti del 5G.

È un gioco originale: personaggi, livelli, mosse e musica vengono dal libro; del genere platformer 3D prende solo la struttura (isole fluttuanti, collezionabili, amici da liberare, boss). Nessun asset esterno: modelli, effetti e musica sono generati dal codice.

## Avvio

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output statico in dist/
```

Serve Node 18+. Il deploy su GitHub Pages è già configurato (`.github/workflows/pages.yml`): basta attivare *Settings → Pages → Source: GitHub Actions*.

## Comandi

| Azione | Tasto |
|---|---|
| Muoversi | `W A S D` |
| Camera | mouse (clicca sul gioco per catturarlo) o frecce |
| Salto / doppio salto / planata | `Spazio`, di nuovo `Spazio`, poi tieni premuto |
| **Stivalata** (carica, rompe casse e gabbie) | `Shift` |
| **Slap di basso** (onda d'urto) | `E`, `F` o click |
| Pausa / audio | `P` o `Esc` / `M` |

Nemici diversi hanno punti deboli diversi: alcuni cedono solo alla Stivalata, altri solo allo Slap, e il gioco te lo ricorda con un suggerimento la prima volta.

## Come si gioca

- Raccogli le **fette di sburropizza** (gialle 1, rosse 5, verdi 10, viola 25).
- Rompi le casse, accendi gli **amplificatori** (checkpoint) e salta sui trampolini.
- Libera gli **amici** nelle gabbie sulle isole laterali: servono doppio salto e planata.
- Sconfiggi il boss nell'arena: si apre il portale e il livello è concluso.
- Il livello finale richiede almeno **5 amici** liberati. I progressi sono salvati nel `localStorage`.

## Livelli

1. **Gossolombolo** — la sindaca Taraskatia e il suo Megawammer
2. **Carpaneto Shinken** — Frate Ivan e i neo-bigotti
3. **Pittolo, Far West** — Ciriaco, il coyote e Brisé il gatto coi guanti
4. **Rapa Nui e il 5G** — il culto delle antenne e Rapa Joe
5. **Marte** — la colonia del Magnate

Dettagli su fonti narrative e scelte in [LORE.md](LORE.md).

## Struttura

```
src/
  main.js       ciclo di gioco, camera, salvataggi
  player.js     movimento, collisioni AABB, salto/planata/Stivalata/Slap
  world.js      generatore procedurale di isole (raggiungibilità garantita dai salti)
  entities.js   gemme, casse, nemici, boss, amici, checkpoint, portale, effetti
  levels.js     dati dei livelli (temi, nemici, boss, amici, musica)
  models.js     modelli procedurali (nessun file esterno)
  audio.js      effetti e musica sintetizzati con WebAudio
  ui.js, input.js, util.js, style.css
```

I livelli sono generati da un `seed` per livello: cambiandolo in `levels.js` si ottiene un altro percorso.

## Roadmap

- Controlli touch per mobile
- Collisione della camera con le isole
- Modelli e texture fatti a mano al posto di quelli procedurali
- Più boss-fight e mosse (il basso come arma a distanza)
- Altri archi del libro: Indagini del detective Stefano, Torneo delle Quattro Ganasce

## Licenza

MIT (vedi `LICENSE`). Il testo e la lore del *Ciclo di Grisbino* restano dei rispettivi autori.
