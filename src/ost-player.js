// Il player del pannello OST: coda, ripetizioni, spostamento e modalità.
//
// Sta fuori dalla UI e fuori dal motore audio: riceve il tempo dall'esterno
// (`tick`) e chiama callback per suonare e fermare. Così la logica si prova in
// Node, senza browser e senza un secondo di audio.
//
// Regola dei loop: una traccia suona una volta sola, senza dissolvenza. Il
// giro ripete senza fine solo in modalità «loop singolo», che è l'unico caso in
// cui non finisce mai. Finito il giro, la modalità decide cosa succede: fermarsi
// o passare alla traccia dopo a taglio netto.

import { OST_TRACKS } from './ost.js';

/** Ripetizioni complete di una traccia: una sola, poi si passa oltre. */
export const OST_PASSES = 1;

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
  Object.freeze({ id: 'once', label: 'Una volta', hint: 'Un giro, poi si ferma.' }),
  Object.freeze({ id: 'sequence', label: 'In sequenza', hint: 'Un giro, poi la traccia dopo; in fondo si ferma.' }),
  Object.freeze({ id: 'single', label: 'Ripeti questa', hint: 'La stessa traccia, senza fine.' }),
  Object.freeze({ id: 'all', label: 'Sequenza continua', hint: 'Un giro per traccia, poi la successiva; in fondo riparte dalla prima.' }),
  Object.freeze({ id: 'shuffle', label: 'A caso', hint: 'Un giro, poi salta a una traccia a caso, mai la stessa.' }),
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

/**
 * Il rapporto 0..1 di un clic o di un trascinamento sulla barra: il clic arriva
 * in pixel, la barra dice dove comincia e quanto è larga. Fuori dai bordi il
 * valore si ferma a 0 o a 1, e un rettangolo senza larghezza vale 0 invece di
 * dividere per zero.
 */
export function ostSeekRatio(clientX, left, width) {
  const x = Number(clientX);
  const start = Number(left) || 0;
  const span = Number(width);
  if (!Number.isFinite(x) || !Number.isFinite(span) || span <= 0) return 0;
  return Math.min(1, Math.max(0, (x - start) / span));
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
    onSeek = null,
    onPass = null,
    onPause = null,
    onResume = null,
    random = Math.random,
    passes = OST_PASSES,
  } = options;

  const total = tracks.length;
  const state = {
    mode: ostMode(options.mode).id,
    index: -1,
    pass: 1,
    elapsed: 0,
    playing: false,
    paused: false,
  };

  const trackAt = (index) => (index >= 0 && index < total ? tracks[index] : null);

  function play(index = state.index) {
    if (!total) return null;
    const wanted = Number.isInteger(Number(index)) ? Number(index) : 0;
    state.index = Math.min(total - 1, Math.max(0, wanted));
    state.pass = 1;
    state.elapsed = 0;
    state.playing = true;
    state.paused = false;
    const track = trackAt(state.index);
    onPlay?.(track, state);
    return track;
  }

  function stop() {
    const wasPlaying = state.playing;
    state.playing = false;
    state.paused = false;
    state.elapsed = 0;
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

  /**
   * Salto manuale: avanti o indietro di una traccia, subito, senza sfumare.
   * Da fermo il trasporto parte dalla prima riga, uguale per tutti e due i
   * versi: «avanti» non deve saltare la prima traccia della lista. In «a caso»
   * anche l'avanti sorteggia, come l'indietro: un comando manuale che va in
   * ordine dentro una modalità che promette il contrario è un tradimento.
   */
  function skip(step) {
    if (!total) return null;
    if (state.index < 0) return play(0);
    const from = state.index;
    const forward = state.mode === 'shuffle' ? 'shuffle' : 'sequence';
    const target = step >= 0
      ? ostNextIndex(forward, from, total, random)
      : ostPrevIndex(state.mode, from, total, random);
    return play(target < 0 ? 0 : target);
  }

  /**
   * Sposta la riproduzione al secondo chiesto, dentro il giro corrente. Non
   * tocca la modalità e non cambia il conteggio dei giri: è un salto, non una
   * nuova traccia. Fermo (o senza durata) non c'è niente da spostare.
   */
  function seek(seconds) {
    const track = trackAt(state.index);
    if (!track || !state.playing) return state;
    const span = ostPassSeconds(track);
    const duration = span || (state.mode === 'single' ? 0 : OST_FALLBACK_PASS);
    if (!duration) return state;
    const wanted = Number(seconds);
    if (!Number.isFinite(wanted)) return state;
    // L'ultimo istante del giro non si tocca: a durata piena il loop passerebbe
    // subito alla traccia dopo, e chi trascina fino in fondo si troverebbe il
    // cursore riportato indietro senza averlo chiesto.
    const target = Math.min(duration - 0.05, Math.max(0, wanted));
    state.elapsed = Math.max(0, target);
    onSeek?.(track, state.elapsed, state);
    return state;
  }

  /** Lo stesso salto, ma dal rapporto della barra (0 = inizio, 1 = fondo). */
  function seekRatio(ratio) {
    const track = trackAt(state.index);
    if (!track || !state.playing) return state;
    const span = ostPassSeconds(track);
    const duration = span || (state.mode === 'single' ? 0 : OST_FALLBACK_PASS);
    if (!duration) return state;
    const value = Math.min(1, Math.max(0, Number(ratio) || 0));
    return seek(value * duration);
  }

  function setMode(id) {
    state.mode = ostMode(id).id;
    return state.mode;
  }

  /** Un passo di tempo. Fermo, in pausa o senza durata non consuma niente. */
  function tick(dt) {
    const step = Number(dt);
    if (!state.playing || state.paused || !(step > 0)) return state;
    // «Ripeti questa» senza durata: il giro non finisce e non deve nemmeno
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
      // Giro concluso, e la dissolvenza non c'è: o si ferma o si passa alla
      // traccia dopo, subito.
      state.elapsed = 0;
      const target = ostNextIndex(state.mode, state.index, total, random);
      if (target < 0) {
        stop();
        return state;
      }
      return play(target);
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
      pass: state.pass,
      passes,
      elapsed,
      duration,
      ratio: duration > 0 ? Math.min(1, Math.max(0, elapsed / duration)) : 0,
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
    seek,
    seekRatio,
    next: () => skip(1),
    back: () => skip(-1),
    setMode,
    tick,
  };
}

export default createOstPlayer;
