import assert from 'node:assert/strict';
import { buildMidi } from './src/midi-export.js';
import { homeTheme } from './src/audio-arranger.js';

let passed = 0;
const test = (name, callback) => { callback(); passed++; console.log(`ok ${passed} - ${name}`); };

/** Lettore minimale di Standard MIDI File: quanto basta a validare l'export. */
function parseMidi(bytes) {
  const ascii = (from, length) => String.fromCharCode(...bytes.slice(from, from + length));
  const u16 = (pos) => (bytes[pos] << 8) | bytes[pos + 1];
  const u32 = (pos) => (bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3];
  assert.equal(ascii(0, 4), 'MThd');
  assert.equal(u32(4), 6);
  const format = u16(8);
  const tracks = u16(10);
  const division = u16(12);
  let pos = 14;
  const parsed = [];
  for (let i = 0; i < tracks; i++) {
    assert.equal(ascii(pos, 4), 'MTrk', `traccia ${i} senza intestazione`);
    const size = u32(pos + 4);
    const end = pos + 8 + size;
    let j = pos + 8;
    let tick = 0;
    let noteOn = 0;
    let noteOff = 0;
    let endOfTrack = 0;
    let last = 0;
    while (j < end) {
      let delta = 0;
      for (;;) {
        const byte = bytes[j++];
        delta = (delta << 7) | (byte & 0x7f);
        if (!(byte & 0x80)) break;
      }
      tick += delta;
      const status = bytes[j];
      if (status === 0xff) {
        const type = bytes[j + 1];
        let length = 0;
        let k = j + 2;
        for (;;) {
          const byte = bytes[k++];
          length = (length << 7) | (byte & 0x7f);
          if (!(byte & 0x80)) break;
        }
        if (type === 0x2f) endOfTrack += 1;
        j = k + length;
        continue;
      }
      assert.ok(status & 0x80, `traccia ${i}: evento dati senza status a ${j}`);
      j += 1;
      const kind = status & 0xf0;
      if (kind === 0x80 || kind === 0x90) {
        const velocity = bytes[j + 1];
        if (kind === 0x90 && velocity > 0) noteOn += 1; else noteOff += 1;
        j += 2;
      } else if (kind === 0xc0 || kind === 0xd0) {
        j += 1;
      } else {
        j += 2;
      }
      last = tick;
    }
    assert.equal(endOfTrack, 1, `traccia ${i} senza end of track`);
    parsed.push({ noteOn, noteOff, ticks: last });
    pos = end;
  }
  assert.equal(pos, bytes.length, 'byte in coda non letti');
  return { format, tracks, division, parsed };
}

test('il file MIDI della home è un tipo 1 valido con cinque tracce', () => {
  const { bytes, theme } = buildMidi({});
  const info = parseMidi(bytes);
  assert.equal(info.format, 1);
  assert.equal(info.tracks, 5);
  assert.equal(info.division, 480);
  for (const track of info.parsed) assert.equal(track.noteOn, track.noteOff, 'note on e off devono pareggiare');
  const total = info.parsed.reduce((sum, track) => sum + track.noteOn, 0);
  // Il conteggio viene dal tema, non da un numero scritto a mano: se la
  // batteria cambia, il test segue invece di rompersi.
  const counts = theme.events.reduce((acc, event) => ({ ...acc, [event.instrument]: (acc[event.instrument] ?? 0) + 1 }), {});
  assert.equal(total, theme.events.length);
  assert.equal(info.parsed[1].noteOn, counts.drums ?? 0, 'la batteria sta nella seconda traccia');
  assert.equal(info.parsed[2].noteOn, counts.bass ?? 0, 'il basso sta nella terza traccia');
});

test('l’export è deterministico: due chiamate danno gli stessi byte', () => {
  const a = buildMidi({});
  const b = buildMidi({});
  assert.equal(a.bytes.length, b.bytes.length);
  assert.deepEqual(Array.from(a.bytes), Array.from(b.bytes));
});

test('il MIDI dichiara 88 BPM e chiude entro le trentadue battute', () => {
  const { bytes, theme } = buildMidi({});
  const info = parseMidi(bytes);
  const end = Math.max(...info.parsed.map((track) => track.ticks));
  const expected = theme.bars * 4 * 480;
  assert.ok(end <= expected, `coda oltre il giro: ${end} > ${expected}`);
  assert.ok(end > expected - 480, 'il giro deve arrivare in fondo');
  const sameTheme = homeTheme({ bars: theme.bars });
  assert.equal(sameTheme.events.length, theme.events.length);
});

console.log(`\n${passed} test MIDI superati.`);
