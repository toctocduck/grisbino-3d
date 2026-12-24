// Il player compatto della home: due tracce, un trasporto, un titolo che scorre.
//
// Non è un secondo motore: riusa la coda dell'OST (`createOstPlayer`) con le
// sole tracce del menu e il loop sempre acceso, perché il tema della home non
// ha una fine. Quello che aggiunge è il pezzo che serve al disegno: le due
// copie del titolo con la loro durata di scorrimento, i due orologi e le
// etichette dei pulsanti. Tutto qui dentro è puro, così si prova in Node senza
// browser e senza audio.

import { createOstPlayer, ostClock } from './ost-player.js';
import { MENU_TRACKS } from './ost.js';

/** Le tracce della home girano in tondo: il tema non ha una fine. */
export const HOME_PLAYER_MODE = 'single';

/**
 * Scorrimento del titolo: un giro dura in proporzione alla lunghezza del testo,
 * con un minimo e un massimo. Un titolo di tre parole non deve sfrecciare, uno
 * lungo non deve metterci mezza canzone.
 */
export const HOME_MARQUEE = Object.freeze({ minSeconds: 6, maxSeconds: 22, charsPerSecond: 3.5 });

/** Secondi di un giro di scorrimento per un titolo. */
export function homeMarqueeSeconds(text, options = {}) {
  const spec = { ...HOME_MARQUEE, ...options };
  const chars = String(text ?? '').replace(/\s+/g, ' ').trim().length;
  const speed = Math.max(1, Number(spec.charsPerSecond) || 1);
  const wanted = chars / speed;
  const min = Math.max(0, Number(spec.minSeconds) || 0);
  const max = Math.max(min, Number(spec.maxSeconds) || min);
  return Math.min(max, Math.max(min, wanted));
}

/** La riga del titolo: il nome della traccia, o il silenzio dichiarato. */
export function homeTitle(track) {
  return track?.name || 'Nessun brano';
}

/**
 * Quello che serve a disegnare barra, orologi, titolo e pulsante play, in un
 * oggetto solo: la UI non ricalcola niente e il test può leggerlo.
 */
export function homePlayerView(progress = {}, options = {}) {
  const playing = Boolean(progress.playing);
  const paused = Boolean(progress.paused);
  const ratio = Math.min(1, Math.max(0, Number(progress.ratio) || 0));
  const elapsed = Math.max(0, Number(progress.elapsed) || 0);
  const duration = Math.max(0, Number(progress.duration) || 0);
  const title = homeTitle(options.track || progress.track);
  return {
    id: progress.id || null,
    title,
    nextTitle: options.nextTitle || null,
    playing,
    paused,
    ratio,
    elapsed,
    duration,
    elapsedLabel: ostClock(elapsed),
    totalLabel: ostClock(duration),
    marqueeSeconds: homeMarqueeSeconds(title),
    state: !playing ? 'idle' : paused ? 'paused' : 'playing',
    playLabel: playing ? `Ferma ${title}` : `Riproduci ${title}`,
  };
}

/**
 * Il player della home. Le azioni sono tre: avvia o ferma, passa alla traccia
 * dopo, sposta dentro il giro. Tempo, giri e rapporto li sa già fare
 * `createOstPlayer`; qui cambia solo la regola dei comandi: play e stop, senza
 * il terzo stato «in pausa», che sulla home non servirebbe a niente, e avanti
 * ciclico, così due tracce bastano per sempre.
 */
export function createHomePlayer(options = {}) {
  const { tracks = MENU_TRACKS, onPlay = null, onStop = null, onSeek = null } = options;
  const list = tracks.length ? [...tracks] : [];
  const player = createOstPlayer({ tracks: list, mode: HOME_PLAYER_MODE, onPlay, onStop, onSeek });

  const indexNow = () => (player.state.index >= 0 ? player.state.index : 0);
  // Da fermo il player non ha una traccia corrente: l'avanti fa partire la
  // prima, non la seconda, altrimenti il tema non si sentirebbe mai.
  const nextIndex = () => (list.length ? (player.state.index < 0 ? 0 : (player.state.index + 1) % list.length) : 0);
  const nextTrack = () => (list.length ? list[nextIndex()] : null);

  return {
    state: player.state,
    progress: player.progress,
    current: player.current,
    play: (index = 0) => player.play(index),
    stop: player.stop,
    /** Play e stop: la home non ha un terzo stato da spiegare. */
    toggle: () => (player.state.playing ? player.stop() : player.play(indexNow())),
    /** Avanti ciclico: dall'ultima si torna alla prima senza fermarsi. */
    next: () => player.play(nextIndex()),
    seek: player.seek,
    seekRatio: player.seekRatio,
    tick: player.tick,
    view: () => homePlayerView(player.progress(), {
      track: player.current(),
      nextTitle: nextTrack()?.name || null,
    }),
  };
}

export default createHomePlayer;
