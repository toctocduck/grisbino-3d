// Titoli di coda: quello che il gioco usa davvero, con licenza e provenienza.
// Nessuna riga inventata: font, motori e strumenti sono quelli caricati dal
// progetto, il resto è codice scritto qui o materiale generato per il progetto.

import { LEVELS, ARCHIVE_START } from './levels.js';
import { OPENING_TUNE, TRACK_TITLES } from './track-names.js';

/** Ultima tappa delle dieci zone: è lì che il boss finale chiude l'avventura. */
export const FINAL_LEVEL = LEVELS[ARCHIVE_START - 1];

export const CREDITS = {
  title: 'Titoli di coda',
  subtitle: 'Grisbino ha finito le gabbie. Restano i nomi.',
  sections: [
    {
      title: 'Il libro',
      lines: [
        '«Il Ciclo di Grisbino» di T-Boy & ChatGippitì 2.0, Petites Maisons Books.',
        'Personaggi, luoghi e situazioni vengono dal libro; battute, livelli, mosse, minigiochi e musica sono parafrasi e invenzioni originali del gioco.',
        'Il libro: cagibi.petitesmaisons.it/cdg/',
      ],
    },
    {
      title: 'Gioco',
      lines: [
        'Ideazione, codice, livelli, testi e bilanciamento: Tommaso Croce.',
        'Modelli 3D, animazioni, scene, interfaccia e shader sono generati dal codice del progetto: nessun modello o texture di terzi.',
        '60 tappe, 20 porte bonus, 30 amici, 60 cimeli e cinque lezioni nella zona 0.',
      ],
    },
    {
      title: 'Motore e strumenti',
      lines: [
        'three.js 0.170, licenza MIT, threejs.org.',
        'Vite 5, licenza MIT: build statica e server di sviluppo.',
        'Tone.js 15 e @tonejs/midi 2, licenza MIT, caricati da jsDelivr solo quando serve audio.',
        'Node.js, licenza MIT, per i test automatici del progetto.',
      ],
    },
    {
      title: 'Caratteri',
      lines: [
        'Pixelify Sans è il carattere di serie dell\'interfaccia: lo si cambia dalla voce Impostazioni, che ne offre altri dieci.',
        'Gli altri selezionabili: DynaPuff, Press Start 2P, Silkscreen, Geist Pixel, Coral Pixels, DotGothic16, Handjet, Jacquard 24, Tiny5 e Jacquarda Bastarda 9.',
        'Vengono tutti da Google Fonts con SIL Open Font License 1.1; Silkscreen è di Jason Kottke (2001).',
        'I nomi sopra la testa nel 3D restano su Silkscreen: sono tessuti canvas, e il carattere scelto vale per l\'interfaccia.',
      ],
    },
    {
      title: 'Musica e suoni',
      lines: [
        'Musica, arrangiamenti e composizione: Tommaso Croce.',
        `I brani con una partitura: «${OPENING_TUNE}» (apertura, lezioni e tappe che lo usano), «${TRACK_TITLES.gto}» e «${TRACK_TITLES.gt}» (le due versioni del tema nella zona 1), «${TRACK_TITLES.ma}» (le tappe del mago).`,
        'Il frammento di «Olson» in «Grisbino’s Theme/Olson» è un omaggio ai Boards of Canada (Michael e Marcus Eoin Sandison, Warp Records), risuonato a mano: nessun audio del disco originale.',
        'Il tema della home e il suo remix drum and bass sono brani originali di Tommaso Croce.',
        'Tutta la musica è sintetizzata in WebAudio e Tone.js: nessuna traccia registrata. Il solo audio campionato è il canto di Povia qui sotto, incorporato nel codice e non scaricato da un server.',
        'Il canto dell’Acuto del piccione viene da «Man Sings "Looo"» di maurolupo, Freesound 213258 (freesound.org/people/maurolupo/sounds/213258/), licenza CC0 1.0.',
        'Il campione è tagliato a 0,489 secondi, ridotto a mono 24 kHz 16 bit, incorporato nel codice e riprodotto a volume ridotto.',
      ],
    },
    {
      title: 'Immagini',
      lines: [
        'L’illustrazione del menu e il ritratto di Grisbino sono immagini generate con un generatore di immagini, poi adattate al colore e alla grana dal codice.',
      ],
    },
    {
      title: 'Pubblicazione',
      lines: [
        'GitHub Pages e GitHub Actions per la build e il deploy.',
        'L’APK Android è una build di debug per la WebView di sistema: non è pubblicata su nessuno store.',
      ],
    },
    {
      title: 'Grazie',
      lines: [
        'Agli amici del libro, che hanno prestato nome, carattere e strumento.',
        'A chi gioca, sbaglia, riprova e segnala.',
      ],
    },
  ],
  footer: 'Gioco distribuito con licenza MIT, Copyright (c) 2026 Tommaso Croce.',
};

/** Titoli di coda solo dopo l'ultima tappa delle dieci zone. */
export function isFinaleLevel(level) {
  if (!level?.id) return false;
  return level.id === FINAL_LEVEL.id;
}

/** I titoli da mostrare a fine partita, oppure null. */
export function creditsFor(level) {
  return isFinaleLevel(level) ? CREDITS : null;
}

/** Righe piatte: utili per il rendering e per i test di copertura. */
export function creditsLines(credits = CREDITS) {
  return credits.sections.flatMap((section) => section.lines);
}
