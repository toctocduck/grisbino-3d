// Scrittura del tema della home in un file MIDI tipo 1: cinque tracce, batteria
// sul canale 10, basso, tastiera e melodia. Il file serve a riascoltare il tema
// in un DAW o a ritoccare swing e velocity della batteria fuori dal gioco.

import { homeTheme } from './audio-arranger.js';

const DIVISION = 480;
const BPM = 88;

const varint = (value) => {
  let n = Math.max(0, Math.floor(value));
  const bytes = [n & 0x7f];
  while ((n >>= 7)) bytes.unshift((n & 0x7f) | 0x80);
  return bytes;
};

const u32 = (n) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const u16 = (n) => [(n >>> 8) & 0xff, n & 0xff];
const ascii = (text) => [...text].map((char) => char.charCodeAt(0));

const meta = (type, data) => [0xff, type, ...varint(data.length), ...data];

/** Traccia con eventi assoluti {tick, bytes} più le meta di inizio. */
function track(events) {
  const sorted = [...events].sort((a, b) => a.tick - b.tick);
  const body = [];
  let last = 0;
  for (const event of sorted) {
    body.push(...varint(event.tick - last), ...event.bytes);
    last = event.tick;
  }
  body.push(0x00, ...meta(0x2f, [])); // delta zero prima di end of track
  return [...ascii('MTrk'), ...u32(body.length), ...body];
}

export function buildMidi({ bpm = BPM, bars = 32 } = {}) {
  const theme = homeTheme({ bars, bpm });
  const tickPerBeat = DIVISION;
  const tickOf = (seconds) => Math.round((seconds * bpm * tickPerBeat) / 60);
  const channels = { bass: 1, keys: 2, lead: 3, drums: 9 };
  const programs = { bass: 38, keys: 4, lead: 81 };

  const conductor = [];
  const microseconds = Math.round(60000000 / bpm);
  conductor.push({ tick: 0, bytes: meta(0x51, [(microseconds >> 16) & 0xff, (microseconds >> 8) & 0xff, microseconds & 0xff]) });
  conductor.push({ tick: 0, bytes: meta(0x58, [4, 2, 24, 8]) });
  conductor.push({ tick: 0, bytes: meta(0x03, ascii('Grisbino home theme')) });

  const tracks = { bass: [], keys: [], lead: [], drums: [] };
  for (const [name, channel] of Object.entries(channels)) {
    if (programs[name] !== undefined) {
      tracks[name].push({ tick: 0, bytes: [0xc0 | channel, programs[name]] });
    }
  }
  for (const event of theme.events) {
    const channel = channels[event.instrument] ?? channels.keys;
    const start = tickOf(event.time);
    const end = Math.max(start + 1, tickOf(event.time + event.duration));
    const midi = Math.max(0, Math.min(127, event.midi));
    const velocity = Math.max(1, Math.min(127, Math.round(event.velocity * 127)));
    tracks[event.instrument]?.push({ tick: start, bytes: [0x90 | channel, midi, velocity] });
    tracks[event.instrument]?.push({ tick: end, bytes: [0x80 | channel, midi, 0x40] });
  }

  const parts = [
    track(conductor),
    track(tracks.drums),
    track(tracks.bass),
    track(tracks.keys),
    track(tracks.lead),
  ];
  const bytes = [
    ...ascii('MThd'), ...u32(6), ...u16(1), ...u16(parts.length), ...u16(DIVISION),
    ...parts.flat(),
  ];
  return { bytes: Uint8Array.from(bytes), theme, tracks: parts.length };
}
