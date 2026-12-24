// «La gara di bob»: il tema di Grisbino in versione epica da battaglia finale.
//
// La sorgente è la stessa del thrash di «Rosso Marte»: «Grisbino's Theme» (lo
// slug `gt`), diciassette battute da otto a 90 BPM, chitarra 38-48, tastiere
// 43-57, melodia 57-79. Il tema non si riscrive: cambia il mestiere. Dove
// «Rosso Marte» martella sedicesimi, qui la stessa linea suona larga, una nota
// tenuta fino alla successiva, con i timpani sotto e il coro sopra, e la
// melodia resta quella scritta.
//
// La forma è di ventiquattro battute: quattro di assalto (materiale nuovo,
// timpani soli con la grancassa e il rullante che cresce), le diciassette del
// tema e tre di coda, che chiudono sull'accordo finale e lasciano suonare.
// A 96 BPM sono 192 battiti, 120 secondi: il boss finale può durare, e una
// tappa che finisce prima sente comunque il tema un'altra volta, perché il
// trasporto del motore va in loop sulla durata dichiarata.
//
// Perché 96 e non 184: il thrash è una corsa, questo è un assedio. A 96 BPM il
// quarto del riff pesa come un passo e le due casse in ottavi dei passaggi
// danno il rullo di tamburo, senza che il brano diventi veloce. La marcia è
// tutta lì: il riff alla sua cadenza con la quinta, timpani su ogni quarto,
// rullante in levare, coro di accordi sulle tastiere, mai sedicesimi continui
// fuori dai passaggi e dalla coda.
//
// Nessun evento è casuale: due chiamate danno lo stesso identico elenco.

import { DRUM_MAP } from './audio-samples.js';
import {
  MARTE_BEATS_PER_BAR, MARTE_SOURCE_BARS, marteBars, marteSectionAt,
} from './marte-remix.js';

const DRUM = DRUM_MAP;

/** Le battute di assalto prima del tema: la banda entra alla quinta. */
export const EPIC_LEAD_BARS = 4;

/** Le battute di coda: due di cadenza e una che lascia suonare. */
export const EPIC_TAIL_BARS = 3;

/** Le battute della sorgente: le stesse diciassette del tema scritto. */
export const EPIC_SOURCE_BARS = MARTE_SOURCE_BARS;

/** Otto battiti per battuta (8/4), come il brano scritto. */
export const EPIC_BEATS_PER_BAR = MARTE_BEATS_PER_BAR;

/** Ventiquattro battute in tutto. */
export const EPIC_BARS = EPIC_SOURCE_BARS + EPIC_LEAD_BARS + EPIC_TAIL_BARS;

/** I battiti del giro completo: la durata è una conseguenza di questo numero. */
export const EPIC_TOTAL_BEATS = EPIC_BARS * EPIC_BEATS_PER_BAR;

/** Il passo dell'assedio: lento abbastanza per pesare, non per annoiare. */
export const EPIC_BPM = 96;

/** L'accordo dell'assalto e della coda: la minore di casa, senza rivolti. */
const HOME_CHORD = Object.freeze([45, 52, 57]);

/** Quello che serve al catalogo e al motore. */
export const EPIC_BATTLE = Object.freeze({
  id: 'gt-epico',
  chart: 'gt',
  style: 'epico da battaglia',
  name: "Grisbino's Theme · assalto finale",
  bpm: EPIC_BPM,
  kit: 'battaglia',
  timbres: Object.freeze({
    bass: Object.freeze({ wave: 'sine', cutoff: 170, decay: 0.9, q: 1, env: 1.2 }),
    top: Object.freeze({ wave: 'sawtooth', cutoff: 1600, decay: 0.3, q: 2, env: 2, drive: 0.45 }),
    lead: Object.freeze({ wave: 'sawtooth', drive: 0.35 }),
  }),
  note: 'quarti di chitarra con la quinta, timpani su ogni quarto, rullante in levare, coro di accordi sulle tastiere, due casse in ottavi nei passaggi.',
});

/** I secondi del giro: 192 battiti a 96 BPM. */
export function epicSeconds() {
  return Number(((EPIC_TOTAL_BEATS * 60) / EPIC_BPM).toFixed(3));
}

/** Metadati per la riga dell'OST: niente eventi, solo misure e durata. */
export const EPIC_FACTS = Object.freeze({
  bpm: EPIC_BPM,
  bars: EPIC_BARS,
  beatsPerBar: EPIC_BEATS_PER_BAR,
  seconds: epicSeconds(),
});

/* ---------- la forma ---------- */

/**
 * Sezione di una battuta: l'assalto, poi le sezioni del tema scritto (intro,
 * giro, seconda parte, coda del tema, stacco, uscita) e infine la coda nuova.
 */
export function epicSectionAt(bar = 0) {
  const index = Math.max(0, Math.trunc(Number(bar) || 0));
  if (index < EPIC_LEAD_BARS) return 'assalto';
  if (index >= EPIC_LEAD_BARS + EPIC_SOURCE_BARS) return 'coda';
  return marteSectionAt(index - EPIC_LEAD_BARS);
}

/** La battuta del tema scritto dietro una battuta del brano, o null. */
export function epicSourceBar(bar = 0) {
  const index = Math.max(0, Math.trunc(Number(bar) || 0)) - EPIC_LEAD_BARS;
  return index >= 0 && index < EPIC_SOURCE_BARS ? index : null;
}

/** Se una battuta è dei passaggi o del climax: lì entrano le due casse. */
function isClimax(section) {
  return section === 'b' || section === 'c' || section === 'outro';
}

/* ---------- la batteria ---------- */

/**
 * Timpani (la grancassa del banco), rullante da marcia, piatti. L'assalto è
 * solo percussione; nei passaggi la cassa raddoppia in ottavi e il ride tiene
 * il passo; lo stacco dirada tutto e chiude con il rullo che riporta al tema.
 */
function battleDrums(bar, section, push) {
  const base = bar * EPIC_BEATS_PER_BAR;
  const last = bar === EPIC_BARS - 1;

  if (section === 'assalto') {
    // Solo timpani: due colpi larghi, poi ottavi, poi il rullo che cresce.
    const at = bar < 2 ? [0, 4] : [0, 1, 2, 3, 4, 5, 6, 7];
    for (const beat of at) push('drums', DRUM.kick, base + beat, 0.14, bar === 0 ? 0.62 : 0.8);
    if (bar === 0) push('drums', DRUM.ride, base, 0.2, 0.46);
    if (bar >= 2) {
      for (let step = 0; step < 16; step += 1) {
        const rise = step / 15;
        const velocity = (bar === 2 ? 0.22 : 0.4) + rise * 0.42;
        push('drums', DRUM.snareGhost, base + step * 0.25, 0.05, Math.min(1, velocity));
      }
    }
    if (bar === EPIC_LEAD_BARS - 1) {
      // Il fill che consegna il tema alla banda.
      push('drums', DRUM.snare, base + 7, 0.09, 0.85);
      push('drums', DRUM.snare, base + 7.5, 0.1, 1);
    }
    return;
  }

  if (last) {
    // Ultima battuta: un colpo e la coda, senza altri tamburi.
    push('drums', DRUM.kick, base, 0.16, 1);
    push('drums', DRUM.ride, base, 0.24, 0.9);
    return;
  }

  if (section === 'coda') {
    // Cadenza: timpani in quarti, poi il rullo, poi il colpo finale.
    const beforeLast = bar === EPIC_BARS - 2;
    for (let beat = 0; beat < EPIC_BEATS_PER_BAR; beat += 1) {
      const velocity = beforeLast ? 0.6 + beat * 0.05 : 0.7;
      push('drums', DRUM.kick, base + beat, 0.14, velocity);
    }
    for (const at of [1, 3, 5, 7]) push('drums', DRUM.snare, base + at, 0.1, beforeLast ? 0.95 : 0.8);
    if (beforeLast) {
      for (let step = 0; step < 16; step += 1) {
        push('drums', DRUM.snareGhost, base + step * 0.25, 0.05, 0.4 + (step / 15) * 0.45);
      }
    }
    if (bar === EPIC_BARS - 2) push('drums', DRUM.ride, base + EPIC_BEATS_PER_BAR - 0.5, 0.2, 0.7);
    return;
  }

  if (section === 'break') {
    // Stacco: la marcia si ferma e il rullo riparte solo sull'ultima battuta.
    push('drums', DRUM.kick, base, 0.18, 1);
    push('drums', DRUM.kick, base + 4, 0.18, 0.92);
    push('drums', DRUM.snare, base + 2, 0.12, 0.9);
    push('drums', DRUM.snare, base + 6, 0.12, 0.9);
    push('drums', DRUM.ride, base, 0.22, 0.6);
    push('drums', DRUM.ride, base + 4, 0.2, 0.5);
    if (epicSectionAt(bar + 1) !== 'break') {
      for (let step = 0; step < 16; step += 1) {
        push('drums', DRUM.snareGhost, base + step * 0.25, 0.05, 0.32 + (step / 15) * 0.5);
      }
      push('drums', DRUM.snare, base + 7.5, 0.1, 1);
    }
    return;
  }

  // Marcia: timpani su ogni quarto, rullante in levare, piatti secondo la parte.
  for (const offset of [0, 4]) {
    for (let beat = 0; beat < 4; beat += 1) {
      const velocity = beat === 0 ? 0.98 : beat === 2 ? 0.8 : 0.68;
      push('drums', DRUM.kick, base + offset + beat, 0.14, velocity);
    }
    push('drums', DRUM.snare, base + offset + 1, 0.09, 0.92);
    push('drums', DRUM.snare, base + offset + 3, 0.09, 0.92);
    // Il colpo fantasma tra i due rullanti: è quello che fa marciare.
    push('drums', DRUM.snareGhost, base + offset + 1.5, 0.05, 0.34);
    push('drums', DRUM.snareGhost, base + offset + 3.5, 0.05, 0.28);
    if (isClimax(section)) {
      // Due casse in ottavi: il rullo del tamburo, non una corsa.
      for (const at of [0.5, 1.5, 2.5, 3.5]) {
        push('drums', DRUM.kick, base + offset + at, 0.07, 0.66);
      }
      for (const [index, at] of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].entries()) {
        push('drums', DRUM.ride, base + offset + at, 0.1, index % 2 === 0 ? 0.34 : 0.22);
      }
    } else {
      for (const [index, at] of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].entries()) {
        push('drums', DRUM.hatClosed, base + offset + at, 0.05, index % 2 === 0 ? 0.26 : 0.16);
      }
    }
  }
  // Il piatto segna l'inizio della frase, non ogni battuta: all'ingresso della
  // banda suona più forte che a metà periodo.
  if (bar === EPIC_LEAD_BARS) push('drums', DRUM.ride, base, 0.26, 0.95);
  else if (bar % 4 === 0) push('drums', DRUM.ride, base, 0.18, 0.6);
}

/* ---------- le parti suonate ---------- */

/** Accordi del coro: ottava, quinta e ottava sopra, sopra la scrittura. */
function choirOf(root) {
  if (root === null || root === undefined) return HOME_CHORD.map((note) => note + 12);
  return [root + 12, root + 19, root + 24];
}

/**
 * Chitarra in quarti con la quinta, basso sul sub, tastiere che tengono il coro
 * e melodia scritta. Nell'assalto non c'è chitarra: entrano timpani, coro e
 * violoncello. Nella coda la chitarra tiene l'accordo e il brano finisce.
 */
function battleTones(bar, section, slot, push) {
  const base = bar * EPIC_BEATS_PER_BAR;

  if (section === 'assalto') {
    // Coro e violoncello: la minore di casa, poi il sub che entra.
    const chord = HOME_CHORD.map((note) => note + 12);
    if (bar < 2) {
      for (const note of chord) push('keys', note, base, 3.6, 0.34 + bar * 0.08);
    } else {
      for (const note of chord) push('keys', note, base, 3.4, 0.52);
      for (const note of chord) push('keys', note, base + 4, 3.4, 0.58);
      // Il violoncello è una voce sola: la fondamentale tenuta, non un accordo
      // nel canale grave.
      push('bass', HOME_CHORD[0], base, 7.2, 0.7);
      push('bass-top', HOME_CHORD[0], base, 7.4, 0.5);
    }
    return;
  }

  if (section === 'coda') {
    const chord = HOME_CHORD.map((note) => note + 12);
    if (bar === EPIC_BARS - 1) {
      // L'accordo finale: la chitarra e il basso tengono, le tastiere lasciano
      // suonare, e non c'è altro.
      push('bass-top', HOME_CHORD[0] + 12, base, 6.4, 0.95);
      push('bass-top', HOME_CHORD[0] + 19, base + 0.02, 6.3, 0.7);
      push('bass', HOME_CHORD[0], base, 7.4, 0.9);
      for (const note of chord) push('keys', note, base, 3.4, 0.5);
      return;
    }
    for (const offset of [0, 4]) {
      push('bass-top', HOME_CHORD[0] + 12, base + offset, 3.4, 0.9);
      push('bass-top', HOME_CHORD[0] + 19, base + offset + 0.02, 3.3, 0.62);
      push('bass', HOME_CHORD[0], base + offset, 3.8, 0.9);
      for (const note of chord) push('keys', note, base + offset, 3.4, 0.46);
    }
    return;
  }

  const { riff, sub, melody } = slot;
  const guitar = riff.map((note) => ({ ...note, midi: note.midi + 12 }));
  // L'appoggio armonico è la nota con cui il riff apre la battuta: è quella che
  // il brano intende, mentre la nota più grave è spesso il passaggio che chiude
  // la battuta precedente. Il sub, l'accordo del coro e la chitarra partono
  // tutti da lì, altrimenti il coro suona in un'altra tonalità del riff.
  const pedal = riff.length ? riff[0].midi : (sub === null ? HOME_CHORD[0] : sub);
  const chord = choirOf(pedal);
  const breakdown = section === 'break';

  if (breakdown) {
    // Lo stacco tiene gli accordi lunghi: o accordi o quarti, mai insieme,
    // perché la voce della chitarra è una sola.
    for (const offset of [0, 4]) {
      push('bass-top', pedal + 12, base + offset, 3.4, 0.9);
      push('bass-top', pedal + 19, base + offset + 0.02, 3.3, 0.6);
      push('bass', pedal, base + offset, 3.8, 0.88);
      for (const note of chord) push('keys', note, base + offset, 3.4, 0.44);
    }
    return;
  }

  // La chitarra suona il riff alla sua cadenza, nota per nota, con la nota
  // tenuta fino alla successiva: il disegno del tema resta quello, il peso lo
  // danno le durate lunghe e la quinta sugli appoggi. Non è la griglia fitta
  // del thrash né il quarto piatto di un inno: è il riff, suonato largo.
  for (const [index, note] of guitar.entries()) {
    const next = index + 1 < guitar.length ? guitar[index + 1].at : EPIC_BEATS_PER_BAR;
    const length = Math.min(1.1, Math.max(0.35, next - note.at));
    const onBeat = Math.abs(note.at - Math.round(note.at)) < 1e-3;
    push('bass-top', note.midi, base + note.at, length, onBeat ? 1 : 0.82);
    push('bass-top', note.midi + 7, base + note.at + 0.01, Math.max(0.3, length - 0.05), onBeat ? 0.52 : 0.4);
  }
  // Il coro tiene metà battuta per volta: la voce del pad dura meno di una
  // battuta intera, quindi due accordi e non uno.
  for (const offset of [0, 4]) {
    for (const [index, note] of chord.entries()) push('keys', note, base + offset, 3.4, index === 2 ? 0.28 : 0.4);
    push('bass', pedal, base + offset, 3.8, 0.9);
  }
  if (!melody.length) return;
  for (const note of melody) {
    const length = Math.min(Math.max(note.duration, 0.3), 2);
    push('lead', note.midi, base + note.at, length, 0.88);
    // La linea bassa sotto la melodia: è la viola che raddoppia, non un coro
    // che canta un'ottava sopra.
    push('lead', note.midi - 12, base + note.at, length, section === 'b' || section === 'c' ? 0.5 : 0.4);
  }
}

/* ---------- il giro ---------- */

let built = null;

/**
 * Il giro completo: bpm, durata in secondi ed eventi già ordinati. Si costruisce
 * una volta sola e resta in memoria.
 */
export function epicTrack() {
  if (built) return built;
  const beat = 60 / EPIC_BPM;
  const events = [];
  const push = (instrument, midi, at, duration, velocity) => {
    events.push({
      instrument,
      midi: Math.min(127, Math.max(0, Math.round(midi))),
      time: Number((at * beat).toFixed(6)),
      duration: Math.max(0.02, Number((duration * beat).toFixed(6))),
      velocity: Number(Math.min(1, Math.max(0.05, velocity)).toFixed(3)),
    });
  };
  const bars = marteBars();
  for (let bar = 0; bar < EPIC_BARS; bar += 1) {
    const section = epicSectionAt(bar);
    const source = epicSourceBar(bar);
    const slot = source === null ? null : bars[source];
    battleDrums(bar, section, push);
    battleTones(bar, section, slot, push);
  }
  events.sort((a, b) => a.time - b.time || a.midi - b.midi || a.instrument.localeCompare(b.instrument));
  built = {
    bpm: EPIC_BPM,
    duration: epicSeconds(),
    events,
  };
  return built;
}

/** Solo per i test: rilegge il materiale dalla sorgente. */
export function resetEpicCache() {
  built = null;
}

/**
 * Quello che serve a `playChartLevel`: il giro e i timbri. `null` per un id che
 * non è «assalto finale».
 */
export function epicMusic(id = '') {
  if (id !== EPIC_BATTLE.id) return null;
  const track = epicTrack();
  return {
    name: EPIC_BATTLE.id,
    label: EPIC_BATTLE.style,
    track,
    timbres: {
      bass: { ...EPIC_BATTLE.timbres.bass },
      top: { ...EPIC_BATTLE.timbres.top },
      lead: { ...EPIC_BATTLE.timbres.lead },
    },
  };
}

/** Per i test: quali celle di batteria tocca una battuta. */
export function epicDrumGrid(bar = 8) {
  const index = Math.max(0, Math.trunc(Number(bar) || 0));
  const hits = [];
  const base = index * EPIC_BEATS_PER_BAR;
  battleDrums(index, epicSectionAt(index), (instrument, drum, at, duration, velocity) => {
    hits.push({ instrument, drum, at: Number((at - base).toFixed(4)), velocity });
  });
  return hits;
}
