// Il player del pannello OST: coda, ripetizioni, dissolvenza e modalità.
//
// Sta fuori dalla UI e fuori dal motore audio: riceve il tempo dall'esterno
// (`tick`) e chiama callback per suonare, fermare, sfumare. Così la logica si
// prova in Node, senza browser e senza un secondo di audio.
//
// Regola dei loop: una traccia ripete due volte e poi sfuma. Ripete senza fine
// solo in modalità «loop singolo», che è l'unico caso in cui il giro non
// finisce mai. Finita la sfumatura, la modalità decide cosa succede.

import { OST_TRACKS } from './ost.js';

/** Ripetizioni complete di una traccia prima della sfumatura. */
export const OST_PASSES = 2;

/** Secondi di dissolvenza alla fine dell'ultima ripetizione. */
export const OST_FADE = 1.6;

/**
 * Durata di ripiego per una traccia che non la dichiara. Il catalogo la
 * dichiara sempre (le griglie procedurali la ricavano dai passi), ma un player
 * che si ferma per sempre su un dato mancante è un difetto peggiore di una
 * traccia tagliata: con questa durata la coda va avanti lo stesso.
 */
export const OST_FALLBACK_PASS = 40;

/**
 * Le cinque modalità di ripetizione. L'id è quello salvato nello stato, il
 * titolo è il testo del pulsante, `hint` è la riga che spiega la scelta.
 */
export const OST_MODES = Object.freeze([
  Object.freeze({ id: 'once', label: 'Una volta', hint: 'Due giri, sfuma e si ferma.' }),
  Object.freeze({ id: 'sequence', label: 'In sequenza', hint: 'Due giri, sfuma e passa alla traccia dopo; in fondo si ferma.' }),
  Object.freeze({ id: 'single', label: 'Loop singolo', hint: 'La stessa traccia, senza fine: nessuna sfumatura.' }),
  Object.freeze({ id: 'all', label: 'Loop sequenza', hint: 'Due giri per traccia, poi la successiva; in fondo riparte dalla prima.' }),
  Object.freeze({ id: 'shuffle', label: 'Shuffle', hint: 'Due giri, sfuma e salta a una traccia a caso, mai la stessa.' }),
]);

export const OST_MODE_DEFAULT = 'once';

/** La modalità richiesta, o quella di serie se l'id non esiste. */
export function ostMode(id) {
  return OST_MODES.find((mode) => mode.id === id) || OST_MODES[0];
}

/** Un indice valido per la lista, oppure -1 quando non c'è niente da suonare. */
function safeIndex(value, count) {
  const index = Number(value);
  if (!Number.isInteger(index) || index < 0 || index >= count) return -1;
  return index;
}

/** Un indice a caso diverso da quello corrente: con una traccia sola, quella. */
function randomIndex(count, current, random) {
  if (count <= 1) return count === 1 ? 0 : -1;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const pick = Math.min(count - 1, Math.max(0, Math.floor(random() * count)));
    if (pick !== current) return pick;
  }
  return (current + 1) % count;
}

/**
 * L'indice che segue, secondo la modalità. -1 vuol dire «fermati qui»: la
 * modalità «una volta» finisce sempre così, la sequenza finisce in fondo.
 */
export function ostNextIndex(modeId, index, count, random = Math.random) {
  const total = Math.max(0, Math.trunc(Number(count) || 0));
  if (!total) return -1;
  const current = safeIndex(index, total);
  switch (ostMode(modeId).id) {
    case 'single':
      return current < 0 ? 0 : current;
    case 'sequence':
      return current < 0 ? 0 : (current + 1 < total ? current + 1 : -1);
    case 'all':
      return current < 0 ? 0 : (current + 1) % total;
    case 'shuffle':
      return randomIndex(total, current, random);
    case 'once':
    default:
      return -1;
  }
}

/**
 * L'indice precedente per il pulsante «indietro»: in ordine di lista e con il
 * giro completo, perché il back è un comando manuale e deve essere prevedibile.
 */
export function ostPrevIndex(modeId, index, count, random = Math.random) {
  const total = Math.max(0, Math.trunc(Number(count) || 0));
  if (!total) return -1;
  const current = safeIndex(index, total);
  if (current < 0) return 0;
  if (ostMode(modeId).id === 'shuffle') return randomIndex(total, current, random);
  return (current - 1 + total) % total;
}

/** Secondi di un giro: la durata dichiarata dal catalogo, zero se non c'è. */
export function ostPassSeconds(track) {
  const seconds = Number(track?.seconds);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
}

/** mm:ss, per i due tempi della barra. */
export function ostClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/**
 * Il player. Il tempo arriva da `tick(dt)` in secondi: chi lo chiama è il loop
 * del gioco, quindi il pannello non ha timer propri da spegnere.
 */
export function createOstPlayer(options = {}) {
  const {
    tracks = OST_TRACKS,
    onPlay = null,
    onStop = null,
    onFade = null,
    onPass = null,
    onPause = null,
    onResume = null,
    random = Math.random,
    passes = OST_PASSES,
    fade = OST_FADE,
  } = options;

  const total = tracks.length;
  const state = {
    mode: ostMode(options.mode).id,
    index: -1,
    pass: 1,
    elapsed: 0,
    fadeElapsed: 0,
    playing: false,
    paused: false,
    fading: false,
  };

  const trackAt = (index) => (index >= 0 && index < total ? tracks[index] : null);

  function play(index = state.index) {
    if (!total) return null;
    const wanted = Number.isInteger(Number(index)) ? Number(index) : 0;
    state.index = Math.min(total - 1, Math.max(0, wanted));
    state.pass = 1;
    state.elapsed = 0;
    state.fadeElapsed = 0;
    state.playing = true;
    state.paused = false;
    state.fading = false;
    const track = trackAt(state.index);
    onPlay?.(track, state);
    return track;
  }

  function stop() {
    const wasPlaying = state.playing;
    state.playing = false;
    state.paused = false;
    state.fading = false;
    state.elapsed = 0;
    state.fadeElapsed = 0;
    state.pass = 1;
    if (wasPlaying) onStop?.(state);
    return state;
  }

  function pause() {
    if (!state.playing || state.paused) return state;
    state.paused = true;
    onPause?.(trackAt(state.index), state);
    return state;
  }

  function resume() {
    if (!state.playing || !state.paused) return state;
    state.paused = false;
    onResume?.(trackAt(state.index), state);
    return state;
  }

  /** Il pulsante play: avvia, mette in pausa o riprende. */
  function toggle() {
    if (!state.playing) return play(state.index >= 0 ? state.index : 0);
    return state.paused ? resume() : pause();
  }

  function select(index) {
    const wanted = safeIndex(index, total);
    if (wanted >= 0) state.index = wanted;
    return trackAt(state.index);
  }

  /** Salto manuale: avanti o indietro di una traccia, subito, senza sfumare. */
  function skip(step) {
    if (!total) return null;
    const from = state.index >= 0 ? state.index : 0;
    const target = step >= 0
      ? ostNextIndex('sequence', from, total, random)
      : ostPrevIndex(state.mode, from, total, random);
    return play(target < 0 ? 0 : target);
  }

  function setMode(id) {
    state.mode = ostMode(id).id;
    return state.mode;
  }

  function finishFade() {
    state.fading = false;
    state.fadeElapsed = 0;
    const target = ostNextIndex(state.mode, state.index, total, random);
    if (target < 0) {
      stop();
      return state;
    }
    return play(target);
  }

  /** Un passo di tempo. Fermo, in pausa o senza durata non consuma niente. */
  function tick(dt) {
    const step = Number(dt);
    if (!state.playing || state.paused || !(step > 0)) return state;
    if (state.fading) {
      state.fadeElapsed += step;
      if (state.fadeElapsed >= fade) finishFade();
      return state;
    }
    // Loop singolo senza durata: il giro non finisce e non deve nemmeno
    // avanzare. Negli altri modi una durata mancante non blocca la coda.
    const span = ostPassSeconds(trackAt(state.index));
    const duration = span || (state.mode === 'single' ? 0 : OST_FALLBACK_PASS);
    if (!duration) return state;
    state.elapsed += step;
    // Un passo enorme (scheda in background) non deve far girare il ciclo a
    // vuoto: ogni ripetizione costa una iterazione e il tetto è dichiarato.
    let guard = 0;
    while (state.elapsed >= duration && state.playing && guard < 64) {
      guard += 1;
      state.elapsed -= duration;
      if (state.mode === 'single') {
        state.pass += 1;
        onPass?.(trackAt(state.index), state.pass, state);
        continue;
      }
      if (state.pass < passes) {
        state.pass += 1;
        onPass?.(trackAt(state.index), state.pass, state);
        continue;
      }
      state.fading = true;
      state.fadeElapsed = 0;
      state.elapsed = duration;
      onFade?.(fade, trackAt(state.index), state);
      return state;
    }
    if (guard >= 64) state.elapsed = 0;
    return state;
  }

  /** Tutto quello che serve alla barra e alle due etichette dei tempi. */
  function progress() {
    const track = trackAt(state.index);
    const span = ostPassSeconds(track);
    const duration = span || (state.mode === 'single' ? 0 : OST_FALLBACK_PASS);
    const elapsed = duration ? Math.min(state.elapsed, duration) : state.elapsed;
    return {
      id: track?.id ?? null,
      index: state.index,
      mode: state.mode,
      playing: state.playing,
      paused: state.paused,
      fading: state.fading,
      pass: state.pass,
      passes,
      elapsed,
      duration,
      ratio: duration > 0 ? Math.min(1, Math.max(0, elapsed / duration)) : 0,
      fade: state.fading ? Math.min(1, state.fadeElapsed / fade) : 0,
    };
  }

  return {
    state,
    progress,
    current: () => trackAt(state.index),
    play,
    stop,
    pause,
    resume,
    toggle,
    select,
    next: () => skip(1),
    back: () => skip(-1),
    setMode,
    tick,
  };
}

export default createOstPlayer;
