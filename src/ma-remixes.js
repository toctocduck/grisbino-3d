// Cinque riletture del tema di Marie Antoine, una per genere.
//
// Il materiale è quello vero: le note di `midi-charts.js` per il brano «ma», la
// chitarra baritona, le due tastiere, l'acuto e la batteria, ricondotte a una
// griglia in battiti invece che in secondi. Il riff non si riduce alla
// fondamentale: è la linea che si sente nell'intro del brano normale, e se
// sparisce il tema diventa un giro di accordi qualunque. Quindi ogni battuta
// conserva il riff per intero, con i suoi tempi e le sue altezze.
//
// La differenza fra i cinque non è il tempo: è la griglia ritmica. Ogni genere
// ha il suo vocabolario di colpi (il dembow tre-tre-due del reggaeton, il
// gallop del power metal, il 303 in sedicesimi con gli accenti ogni tre del tech
// trance, il due passi col tappeto di charleston del drum and bass, l'arpeggio
// di sedicesimi del chiptune) e le altezze del riff si stendono su quella
// griglia con `castRiff`. Il disegno melodico resta quello del mago, il ritmo
// no: è questo che separa un remix da una versione rallentata.
//
// Il tempo non è una decorazione: il metal suonava sedicesimi continui a 150
// BPM, cioè una corsa, ed è stato riportato al gallop di un power metal a 132.
// Quando la griglia è più fitta del riff, le ripetizioni alternano l'ottava con
// `bounceOctave`: l'altezza non cambia, cambia il registro, e una battuta di
// pedale non diventa un tremolo.
//
// Anche il banco campionato cambia con il genere (`reggaeton`, `metal`,
// `acido`, `passi`, `digitale`): tamburi diversi, filtri diversi, e un basso
// con due voci, il sub e la parte che si sente sulle casse piccole.
//
// La misura del brano è 8/4: ventisei battute da otto battiti, 208 in tutto.
// Ogni remix suona gli stessi 208 battiti a un BPM diverso, e la durata è una
// conseguenza: 208 * 60 / BPM. Nessun evento è casuale: due chiamate con lo
// stesso id danno lo stesso identico elenco.

import {
  MA_CHART_BARS, MA_CHART_BEATS_PER_BAR, MA_CHART_BPM, liftToAudible, midiChartEvents,
} from './midi-charts.js';
import { DRUM_MAP } from './audio-samples.js';
import { dnbHits } from './dnb.js';

/** Il tempo da cui parte tutto: il tema del mago. */
export const MA_SOURCE_BPM = MA_CHART_BPM;

/** Otto battiti per battuta (8/4): la misura del brano, non un 4/4. */
export const MA_BEATS_PER_BAR = MA_CHART_BEATS_PER_BAR;

/** Ventisei battute, come il MIDI. */
export const MA_BARS = MA_CHART_BARS;

/** Battiti totali del giro: la lunghezza non cambia mai fra i remix. */
export const MA_TOTAL_BEATS = MA_BARS * MA_BEATS_PER_BAR;

/** Quattro battiti: mezza battuta del brano, cioè una misura di 4/4. */
export const MA_HALF = MA_BEATS_PER_BAR / 2;

/** Le cinque riletture, con quello che serve al catalogo e al motore. */
export const MA_REMIXES = Object.freeze([
  Object.freeze({
    id: 'ma-reggaeton',
    style: 'reggaeton',
    name: "Marie Antoine's Theme · reggaeton",
    bpm: 96,
    kit: 'reggaeton',
    timbres: Object.freeze({
      bass: Object.freeze({ wave: 'sine', cutoff: 240, decay: 0.2, q: 2 }),
      top: Object.freeze({ wave: 'square', cutoff: 900, decay: 0.12, q: 3, env: 1.2 }),
      lead: Object.freeze({ wave: 'triangle' }),
    }),
    note: 'dembow tre-tre-due sul rim, cassa sul primo e sul terzo, skank in levare, riff baritono in note corte.',
  }),
  Object.freeze({
    id: 'ma-metal',
    style: 'power metal',
    name: "Marie Antoine's Theme · power metal",
    bpm: 132,
    kit: 'metal',
    timbres: Object.freeze({
      bass: Object.freeze({ wave: 'sine', cutoff: 190, decay: 0.55 }),
      top: Object.freeze({ wave: 'sawtooth', cutoff: 2600, decay: 0.16, q: 4, env: 2.6, drive: 0.65 }),
      lead: Object.freeze({ wave: 'sawtooth', drive: 0.45 }),
    }),
    note: 'gallop di chitarra e doppia cassa, rullante su due e quattro, ride in ottavi, melodia un\u0027ottava sotto.',
  }),
  Object.freeze({
    id: 'ma-trance',
    style: 'tech trance',
    name: "Marie Antoine's Theme · tech trance",
    bpm: 138,
    kit: 'acido',
    timbres: Object.freeze({
      bass: Object.freeze({ wave: 'sine', cutoff: 210, decay: 0.35 }),
      top: Object.freeze({ wave: 'sawtooth', cutoff: 760, decay: 0.14, q: 13, env: 3.4, drive: 0.35 }),
      lead: Object.freeze({ wave: 'sawtooth' }),
    }),
    note: 'cassa su ogni battito, 303 in tre contro quattro con risonanza alta, clap su due e quattro, melodia a gate.',
  }),
  Object.freeze({
    id: 'ma-dnb',
    style: 'drum and bass',
    name: "Marie Antoine's Theme · drum and bass",
    bpm: 174,
    kit: 'passi',
    timbres: Object.freeze({
      bass: Object.freeze({ wave: 'sine', cutoff: 180, decay: 0.7 }),
      top: Object.freeze({ wave: 'square', cutoff: 620, decay: 0.13, q: 6, env: 1.8 }),
      lead: Object.freeze({ wave: 'triangle' }),
    }),
    note: 'due passi e rolling, sub lungo sulle teste, galoppo di basso in levare sul riff.',
  }),
  Object.freeze({
    id: 'ma-chip',
    style: 'chiptune',
    name: "Marie Antoine's Theme · chiptune",
    bpm: 152,
    kit: 'digitale',
    timbres: Object.freeze({
      bass: Object.freeze({ wave: 'square', cutoff: 390, decay: 0.14 }),
      top: Object.freeze({ wave: 'square', cutoff: 1200, decay: 0.1 }),
      lead: Object.freeze({ wave: 'square' }),
    }),
    note: 'onde quadre, riff in sedicesimi, arpeggio di accordi e melodia raddoppiata un\u0027ottava sopra come su un NES.',
  }),
]);

/** Il remix richiesto, o null. */
export function maRemix(id = '') {
  return MA_REMIXES.find((remix) => remix.id === id) || null;
}

/** Gli id dei remix, comodi per i test e per il catalogo. */
export function maRemixIds() {
  return MA_REMIXES.map((remix) => remix.id);
}

/** Quanti secondi dura un remix: 208 battiti al suo BPM. */
export function maRemixSeconds(id = '') {
  const remix = maRemix(id);
  if (!remix) return 0;
  return Number(((MA_TOTAL_BEATS * 60) / remix.bpm).toFixed(3));
}

/* ---------- il materiale di partenza, letto una volta sola ---------- */

const DRUM = DRUM_MAP;

/** Sezione di una battuta: serve all'arrangiamento, non alla melodia. */
export function maSectionAt(bar = 0) {
  const index = Math.max(0, Math.trunc(Number(bar) || 0));
  if (index < 2) return 'intro';
  if (index < 10) return 'a';
  if (index < 18) return 'b';
  if (index < 20) return 'break';
  return 'c';
}

let analysis = null;

/**
 * Il brano ridotto a battute: per ognuna il riff di chitarra baritona con i suoi
 * tempi, le altezze delle tastiere con i loro, gli accordi della battuta,
 * l'acuto e la fondamentale del sub.
 *
 * `at` è in battiti dentro la battuta (0-8), non in secondi: così ogni genere
 * può riscrivere il ritmo senza toccare l'armonia. Le altezze passano da
 * `liftToAudible`, quindi entrano nei remix già sopra il Do3, dove si sentono
 * anche su casse piccole; `sub` resta la nota scritta, per il canale grave.
 */
export function maBars() {
  if (analysis) return analysis;
  const sourceBeat = 60 / MA_SOURCE_BPM;
  const bars = Array.from({ length: MA_BARS }, () => ({
    root: null, sub: null, riff: [], chord: [], keys: [], melody: [],
  }));
  for (const event of midiChartEvents('ma')) {
    const beats = event.time / sourceBeat;
    const bar = Math.min(MA_BARS - 1, Math.max(0, Math.floor(beats / MA_BEATS_PER_BAR)));
    const at = Number((beats - bar * MA_BEATS_PER_BAR).toFixed(4));
    const duration = Math.max(0.2, Number((event.duration / sourceBeat).toFixed(4)));
    const slot = bars[bar];
    if (event.instrument === 'bass') {
      // La chitarra baritona: tutte le note, non solo la più grave.
      slot.riff.push({ at, midi: liftToAudible(event.midi), duration });
      slot.sub = slot.sub === null ? event.midi : Math.min(slot.sub, event.midi);
    } else if (event.instrument === 'keys') {
      slot.keys.push({ at, midi: liftToAudible(event.midi), duration });
    } else if (event.instrument === 'lead') {
      slot.melody.push({ at, midi: event.midi, duration, velocity: event.velocity });
    }
  }
  let previous = null;
  for (const slot of bars) {
    slot.riff.sort((a, b) => a.at - b.at);
    slot.keys.sort((a, b) => a.at - b.at);
    slot.melody.sort((a, b) => a.at - b.at);
    // Una battuta senza riff o senza tastiere prende il materiale della
    // precedente: un buco armonico di quattro battiti non è una scelta.
    if (!slot.riff.length && previous) {
      slot.riff = previous.riff.map((note) => ({ ...note }));
      slot.sub = previous.sub;
    }
    if (!slot.keys.length && previous) {
      slot.keys = previous.keys.map((note) => ({ ...note }));
    }
    // Gli accordi sono le altezze delle tastiere, senza doppioni, al massimo
    // quattro: oltre è uno strato, non un accordo da skank.
    for (const note of slot.keys) {
      if (!slot.chord.includes(note.midi)) slot.chord.push(note.midi);
    }
    slot.chord.sort((a, b) => a - b);
    slot.chord = slot.chord.slice(0, 4);
    slot.root = slot.riff.length ? Math.min(...slot.riff.map((note) => note.midi)) : 52;
    slot.sub = slot.sub === null ? Math.max(21, slot.root - 24) : slot.sub;
    if (!slot.chord.length) slot.chord = [52, 57];
    previous = slot;
  }
  analysis = bars;
  return analysis;
}

/** Solo per i test: rilegge il materiale dalla sorgente. */
export function resetMaRemixCache() {
  analysis = null;
  built.clear();
}

/**
 * Stende le altezze del riff sulle cadenze di un genere: per ogni colpo prende
 * l'ultima nota del riff che parte prima di quel colpo, quindi il disegno
 * melodico resta quello del mago e cambia solo la griglia ritmica.
 */
export function castRiff(riff = [], onsets = []) {
  if (!riff.length || !onsets.length) return [];
  return onsets.map((at) => {
    let pick = riff[0];
    for (const note of riff) {
      if (note.at <= at + 1e-6) pick = note;
      else break;
    }
    return { at, midi: pick.midi };
  });
}

/**
 * Quando la chitarra tiene un pedale (le battute della sezione b hanno due note
 * per battuta) il riff steso su una griglia fitta diventa una nota sola
 * ripetuta. Qui le ripetizioni alternano l'ottava: l'altezza non cambia, cambia
 * il registro, ed è quello che fanno il 303 e il basso del drum and bass invece
 * di restare fermi.
 */
export function bounceOctave(line = []) {
  let previous = null;
  let repeats = 0;
  return line.map((note) => {
    if (previous !== null && note.midi === previous) repeats += 1;
    else repeats = 0;
    previous = note.midi;
    // Due note basse, due alte: alternare a ogni sedicesimo sarebbe un tremolo.
    const up = Math.floor(repeats / 2) % 2 === 1;
    return up ? { ...note, midi: note.midi + 12 } : note;
  });
}

/** I sedicesimi di mezza battuta: sedici colpi, uguali per tutti i generi. */
const SIXTEENTHS = Array.from({ length: 16 }, (_, step) => Number((step * 0.25).toFixed(4)));

/** Gli ottavi di mezza battuta. */
const EIGHTHS = Array.from({ length: 8 }, (_, step) => step * 0.5);

/* ---------- le batterie ---------- */

/**
 * Dembow: la cassa sul primo e sul terzo, il bordo del rullante in tre-tre-due
 * (passi 3, 6, 11, 14 in sedicesimi). È il ritmo che rende reggaeton un
 * reggaeton, e non si ottiene rallentando altro.
 */
function dembow(bar, section, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const intro = section === 'intro';
  const breakdown = section === 'break';
  for (const offset of [0, MA_HALF]) {
    push('drums', DRUM.kick, base + offset, 0.08, 1);
    push('drums', DRUM.kick, base + offset + 2, 0.08, breakdown ? 0.7 : 0.9);
    for (const step of [3, 6, 11, 14]) {
      const velocity = step === 3 ? 1 : step === 11 ? 0.9 : 0.8;
      push('drums', DRUM.snare, base + offset + step * 0.25, 0.06, velocity);
    }
    if (!intro && !breakdown) {
      for (const step of [6, 14]) push('drums', DRUM.clap, base + offset + step * 0.25, 0.06, 0.52);
    }
    const hatSteps = intro || breakdown ? EIGHTHS : SIXTEENTHS;
    for (const [index, at] of hatSteps.entries()) {
      const velocity = index % 4 === 0 ? 0.34 : index % 2 === 0 ? 0.22 : 0.14;
      push('drums', DRUM.hatClosed, base + offset + at, 0.04, velocity);
    }
  }
  if (section === 'c') push('drums', DRUM.hatOpen, base + MA_BEATS_PER_BAR - 0.5, 0.1, 0.44);
  if (bar % 8 === 0) push('drums', DRUM.ride, base, 0.12, 0.5);
}

/**
 * Power metal: doppia cassa in ottavi con il gallop sui tempi pari (ottavo più
 * due sedicesimi), rullante su due e quattro, ride in ottavi. Sedicesimi
 * continui a 132 BPM non sono power metal, sono una corsa: il gallop dà il
 * passo e lascia respirare la chitarra. Negli stacchi la cassa si dirada.
 */
function metalDrums(bar, section, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const breakdown = section === 'break';
  for (const offset of [0, MA_HALF]) {
    for (let beat = 0; beat < 4; beat += 1) {
      const at = offset + beat;
      push('drums', DRUM.kick, base + at, 0.07, beat % 2 === 0 ? 1 : 0.86);
      if (breakdown || beat % 2 === 1) continue;
      // Gallop: l'ottavo più i due sedicesimi che lo chiudono.
      push('drums', DRUM.kick, base + at + 0.5, 0.06, 0.72);
      push('drums', DRUM.kick, base + at + 0.75, 0.06, 0.64);
    }
    push('drums', DRUM.snare, base + offset + 1, 0.08, 1);
    push('drums', DRUM.snare, base + offset + 3, 0.08, 1);
    if (breakdown) continue;
    for (const at of EIGHTHS) {
      push('drums', DRUM.ride, base + offset + at, 0.06, at % 1 === 0 ? 0.32 : 0.2);
    }
  }
  // Il piatto segna l'inizio della frase, non ogni battuta.
  if (bar % 4 === 0) push('drums', DRUM.ride, base, 0.14, 0.9);
  if (section === 'c') push('drums', DRUM.clap, base + MA_HALF + 1, 0.08, 0.5);
}

/** Quattro quarti di cassa, charleston aperto in levare, clap su due e quattro. */
function tranceDrums(bar, section, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const breakdown = section === 'break';
  if (!breakdown) {
    for (let beat = 0; beat < MA_BEATS_PER_BAR; beat += 1) {
      push('drums', DRUM.kick, base + beat, 0.07, beat % 4 === 0 ? 1 : 0.92);
    }
  }
  for (const offset of [0, MA_HALF]) {
    for (const at of [0.5, 1.5, 2.5, 3.5]) {
      push('drums', DRUM.hatOpen, base + offset + at, 0.08, breakdown ? 0.24 : 0.38);
    }
    push('drums', DRUM.clap, base + offset + 1, 0.07, 0.72);
    push('drums', DRUM.clap, base + offset + 3, 0.07, 0.72);
    for (const [index, at] of SIXTEENTHS.entries()) {
      if (index % 2 === 0) continue;
      push('drums', DRUM.hatClosed, base + offset + at, 0.04, 0.16);
    }
  }
  if (section === 'c' && bar % 4 === 2) push('drums', DRUM.ride, base + 7.5, 0.1, 0.5);
}

/**
 * Due passi e rolling: la cassa e il rullante vengono dai groove del drum and
 * bass, i piatti li scrive questo arrangiamento. Prima no, e il remix zoppicava:
 * i groove hanno un piatto ogni tanto, quindi mancava il tappeto di sedicesimi
 * che nel genere è metà del ritmo. Un due passi senza charleston non è un due
 * passi, è una marcia.
 */
function dnbDrums(bar, section, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const breakdown = section === 'break';
  const intro = section === 'intro';
  const name = breakdown ? 'break' : section === 'b' || section === 'c' ? 'rolling' : 'twoStep';
  for (const offset of [0, MA_HALF]) {
    const index = bar * 2 + (offset ? 1 : 0);
    for (const hit of dnbHits(name, index)) {
      // I piatti del groove si scartano: il tappeto lo scrive il giro sotto.
      if (hit.drum === 'hatClosed' || hit.drum === 'hatOpen' || hit.drum === 'ride') continue;
      push('drums', DRUM[hit.drum] ?? DRUM.snare, base + offset + hit.step * 0.25, 0.08, hit.velocity);
    }
    // Tappeto di sedicesimi, accentato sui quarti: è la firma del genere.
    for (const [slotIndex, at] of SIXTEENTHS.entries()) {
      const accent = slotIndex % 4 === 0 ? 0.4 : slotIndex % 2 === 0 ? 0.28 : 0.18;
      push('drums', DRUM.hatClosed, base + offset + at, 0.04, accent);
    }
    // Aperto in levare sull'ultimo quarto: chiude la mezza battuta.
    push('drums', DRUM.hatOpen, base + offset + 3.5, 0.08, breakdown ? 0.22 : 0.34);
  }
  if (!intro && !breakdown && bar % 4 === 2) push('drums', DRUM.ride, base + MA_BEATS_PER_BAR - 0.5, 0.1, 0.4);
}

/** Cassa e rullante da console a 8 bit: pochi colpi, tutti secchi. */
function chipDrums(bar, section, push) {
  const base = bar * MA_BEATS_PER_BAR;
  for (const offset of [0, MA_HALF]) {
    push('drums', DRUM.kick, base + offset, 0.06, 1);
    push('drums', DRUM.kick, base + offset + 2, 0.06, 0.8);
    if (section !== 'break') {
      push('drums', DRUM.snare, base + offset + 1, 0.06, 0.9);
      push('drums', DRUM.snare, base + offset + 3, 0.06, 0.9);
    }
    for (const [index, at] of EIGHTHS.entries()) {
      push('drums', DRUM.hatClosed, base + offset + at, 0.04, index % 2 ? 0.2 : 0.32);
    }
  }
  if (bar % 4 === 3) push('drums', DRUM.ride, base + MA_BEATS_PER_BAR - 0.5, 0.06, 0.5);
}

/* ---------- le parti suonate ---------- */

/**
 * Reggaeton: il riff baritono suona corto sulle risposte del dembow, il sub
 * tiene il primo colpo, le tastiere fanno skank in levare.
 */
function reggaetonTones(bar, section, slot, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const { riff, sub, chord, melody } = slot;
  const intro = section === 'intro';
  const breakdown = section === 'break';
  // Le risposte del dembow: la cassa è il riferimento, il basso la segue.
  const cell = breakdown ? [0, 2] : [0, 1.5, 2.75, 3.5];
  for (const offset of [0, MA_HALF]) {
    const line = castRiff(riff, cell.map((at) => offset + at));
    for (const [index, note] of line.entries()) {
      push('bass-top', note.midi, base + note.at, index === 0 ? 0.42 : 0.26, index === 0 ? 0.95 : 0.74);
    }
    push('bass', sub, base + offset, 0.5, 0.9);
  }
  const skank = intro ? [2.5] : breakdown ? [1, 3] : [0.5, 1.5, 2.5, 3.5];
  for (const offset of [0, MA_HALF]) {
    for (const at of skank) {
      for (const note of chord) push('keys', note, base + offset + at, 0.16, 0.46);
    }
  }
  if (intro) return;
  for (const note of melody) {
    push('lead', note.midi, base + note.at, Math.min(note.duration, 0.5), 0.8);
  }
}

/**
 * Epic metal: la chitarra baritona suona il riff in sedicesimi stoppati, con le
 * campane (fondamentale e quinta) all'inizio della frase. La melodia entra a
 * battuta 10 all'ottava sotto: una linea sola, senza raddoppi acuti.
 */
function metalTones(bar, section, slot, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const { riff, sub, root, chord, melody } = slot;
  const breakdown = section === 'break';
  for (const offset of [0, MA_HALF]) {
    if (breakdown) {
      // Nello stacco la chitarra resta sola e le campane suonano lunghe: la
      // voce è monofonica, quindi o accordi tenuti o sedicesimi, mai insieme.
      push('bass-top', root, base + offset, 1.8, 0.85);
      push('bass-top', root + 7, base + offset + 0.02, 1.7, 0.6);
    } else {
      // Gallop: ottavo più due sedicesimi per ogni movimento.
      const gallop = [];
      for (let beat = 0; beat < 4; beat += 1) {
        gallop.push(offset + beat, offset + beat + 0.5, offset + beat + 0.75);
      }
      const line = bounceOctave(castRiff(riff, gallop));
      for (const [index, note] of line.entries()) {
        const onBeat = index % 3 === 0;
        const accent = onBeat ? 1 : index % 3 === 1 ? 0.78 : 0.64;
        // Stop di palmo: nota corta, attacco duro, nessuna coda.
        push('bass-top', note.midi, base + note.at, 0.14, accent);
        // La quinta sui movimenti: è la power chord, non una seconda voce.
        if (onBeat) push('bass-top', note.midi + 7, base + note.at, 0.16, 0.58);
      }
    }
    push('bass', sub, base + offset, 1.6, 0.85);
  }
  if (bar % 4 === 0) {
    for (const note of chord.slice(0, 3)) push('keys', note, base, 0.4, 0.5);
  }
  if (section === 'intro' || breakdown) return;
  for (const note of melody) {
    push('lead', note.midi, base + note.at, Math.min(note.duration, 0.6), 0.85);
    // All'ottava sotto, piano: è il raddoppio della chitarra ritmica, non un
    // secondo strumento che canta la melodia.
    push('lead', note.midi - 12, base + note.at, Math.min(note.duration, 0.6), 0.42);
  }
}

/**
 * Tech trance: il 303 corre in sedicesimi, con l'accento ogni tre sedicesimi.
 * La griglia è quella del genere (sedici note per quattro battiti), il
 * policrono lo fanno gli accenti: tre contro quattro sul sedicesimo, quindi il
 * basso non ricade mai due volte sullo stesso punto della cassa. Prima il giro era di
 * tre note per battuta, cioè più lento degli ottavi: fermo, non acido.
 */
function tranceTones(bar, section, slot, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const { riff, sub, chord, melody } = slot;
  const breakdown = section === 'break';
  const onsets = [];
  for (const offset of [0, MA_HALF]) {
    for (const at of SIXTEENTHS) onsets.push(Number((offset + at).toFixed(4)));
  }
  const line = bounceOctave(castRiff(riff, breakdown ? onsets.slice(0, 8) : onsets));
  for (const [index, note] of line.entries()) {
    const accent = index % 3 === 0 ? 1 : index % 3 === 1 ? 0.74 : 0.6;
    const octave = section === 'c' && index % 6 === 3 ? 12 : 0;
    // Sedicesimo stoppato: la coda del 303 si sente nel filtro, non nel sustain.
    push('bass-top', note.midi + octave, base + note.at, 0.18, accent);
  }
  push('bass', sub, base, 2.2, 0.92);
  push('bass', sub, base + MA_HALF, 2.2, 0.92);
  if (!breakdown) {
    for (const offset of [0, MA_HALF]) {
      for (const at of [0.5, 1.5, 2.5, 3.5]) {
        for (const note of chord) push('keys', note, base + offset + at, 0.12, 0.3);
      }
    }
  }
  if (section === 'intro') return;
  for (const note of melody) {
    const window = Math.min(Math.max(note.duration, 0.25), 1.5);
    for (let gate = 0; gate * 0.25 < window; gate += 1) {
      push('lead', note.midi, base + note.at + gate * 0.25, 0.11, gate === 0 ? 0.9 : 0.7);
    }
  }
}

/** Drum and bass: sub lungo sulla testa, galoppo di basso in levare. */
function dnbTones(bar, section, slot, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const { riff, sub, chord, melody } = slot;
  // Il sub tiene le teste, il galoppo riempie i sedicesimi tra un colpo e
  // l'altro: la cassa cade su 0 e 2,5, quindi il basso suona anche su 2, che
  // prima restava vuoto e faceva inciampare il giro.
  const gallop = [0, 0.75, 1.5, 2, 2.5, 3.25, 3.75];
  for (const offset of [0, MA_HALF]) {
    const line = bounceOctave(castRiff(riff, gallop.map((at) => offset + at)));
    push('bass', sub, base + offset, 1.25, 0.95);
    push('bass', sub, base + offset + 2, 0.9, 0.82);
    for (const [index, note] of line.entries()) {
      const accent = index === 0 ? 0.92 : index === 3 ? 0.84 : 0.7;
      push('bass-top', note.midi, base + note.at, 0.2, accent);
    }
  }
  for (const offset of [0, MA_HALF]) {
    for (const at of [0.5, 1.5]) {
      for (const note of chord) push('keys', note, base + offset + at, 0.12, 0.44);
    }
  }
  if (section === 'intro') return;
  for (const note of melody) {
    push('lead', note.midi, base + note.at, Math.min(note.duration, 0.3), 0.8);
  }
}

/** Chiptune: riff in sedicesimi, arpeggio di accordi, melodia con eco all'ottava. */
function chipTones(bar, section, slot, push) {
  const base = bar * MA_BEATS_PER_BAR;
  const { riff, sub, chord, melody } = slot;
  const onsets = [];
  for (const offset of [0, MA_HALF]) for (const at of SIXTEENTHS) onsets.push(offset + at);
  const line = castRiff(riff, onsets);
  for (const [index, note] of line.entries()) {
    push('bass-top', note.midi, base + note.at, 0.1, index % 4 === 0 ? 0.8 : 0.6);
  }
  push('bass', sub, base, 1.4, 0.9);
  push('bass', sub, base + MA_HALF, 1.4, 0.9);
  for (const offset of [0, MA_HALF]) {
    for (let step = 0; step < 8; step += 1) {
      const note = chord[step % chord.length] + 12;
      push('keys', note, base + offset + step * 0.5, 0.08, 0.38);
    }
  }
  if (section === 'intro') return;
  const quantize = (value) => Math.round(value * 4) / 4;
  for (const note of melody) {
    const length = Math.max(0.25, Math.min(quantize(note.duration), 0.5));
    push('lead', note.midi, base + quantize(note.at), length, 0.85);
    push('lead', note.midi + 12, base + quantize(note.at), length, 0.42);
  }
}

/** Chi suona la batteria e chi le altre parti, per id. */
const PARTS = {
  'ma-reggaeton': { drums: dembow, tones: reggaetonTones },
  'ma-metal': { drums: metalDrums, tones: metalTones },
  'ma-trance': { drums: tranceDrums, tones: tranceTones },
  'ma-dnb': { drums: dnbDrums, tones: dnbTones },
  'ma-chip': { drums: chipDrums, tones: chipTones },
};

const built = new Map();

/**
 * Il giro completo di un remix: bpm, durata in secondi ed eventi già ordinati.
 * Si costruisce una volta sola e resta in memoria: il catalogo dell'OST lo
 * chiede solo quando qualcuno preme la traccia.
 */
export function maRemixTrack(id = '') {
  const remix = maRemix(id);
  const parts = PARTS[id];
  if (!remix || !parts) return null;
  if (built.has(id)) return built.get(id);
  const beat = 60 / remix.bpm;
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
  const bars = maBars();
  for (let bar = 0; bar < MA_BARS; bar += 1) {
    const section = maSectionAt(bar);
    const slot = bars[bar];
    parts.drums(bar, section, push);
    parts.tones(bar, section, slot, push);
  }
  events.sort((a, b) => a.time - b.time || a.midi - b.midi || a.instrument.localeCompare(b.instrument));
  const track = {
    bpm: remix.bpm,
    duration: maRemixSeconds(id),
    events,
  };
  built.set(id, track);
  return track;
}

/**
 * Quello che serve a `playChartLevel`: il giro e i timbri del genere. `null`
 * per un id che non è un remix, così chi chiama può ripiegare sul brano MIDI.
 */
export function maRemixMusic(id = '') {
  const remix = maRemix(id);
  const track = maRemixTrack(id);
  if (!remix || !track) return null;
  return {
    name: remix.id,
    label: remix.style,
    track,
    // Copia anche gli oggetti interni: il catalogo è congelato, il motore no.
    timbres: {
      bass: { ...remix.timbres.bass },
      top: { ...remix.timbres.top },
      lead: { ...remix.timbres.lead },
    },
  };
}

/** Per i test: quali celle di batteria tocca ogni stile in una battuta. */
export function maRemixDrumGrid(id = '', bar = 4) {
  const parts = PARTS[id];
  if (!parts) return [];
  const hits = [];
  const base = bar * MA_BEATS_PER_BAR;
  parts.drums(bar, maSectionAt(bar), (instrument, drum, at, duration, velocity) => {
    hits.push({ instrument, drum, at: Number((at - base).toFixed(4)), velocity });
  });
  return hits;
}
