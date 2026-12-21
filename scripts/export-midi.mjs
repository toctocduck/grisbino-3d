// Esporta il tema della home in un file MIDI tipo 1.
//
// Uso: node scripts/export-midi.mjs [uscita.mid]

import { writeFileSync } from 'node:fs';
import { buildMidi } from '../src/midi-export.js';

const target = process.argv[2] || new URL('../src/assets/home-theme.mid', import.meta.url);
const { bytes, theme, tracks } = buildMidi({});
writeFileSync(target, bytes);
console.log(`scritto ${bytes.length} byte, ${tracks} tracce, ${theme.events.length} note, ${theme.bars} battute a ${theme.bpm} BPM`);
