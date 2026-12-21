// Modelli 3D dei sessanta cimeli: uno per ogni oggetto della raccolta.
//
// Prima ogni cimelio era la stessa gemma su un piedistallo, e la raccolta era
// un elenco di nomi. Qui ogni slug ha la sua sagoma: plettro, flauto, scontrino,
// badile, campana, moai. Tutto è dichiarato in una tabella di primitive (scatole,
// cilindri, coni, sfere, anelli, dodecaedri) perché un cimelio si legge meglio da
// lontano se è fatto di pochi pezzi grossi: la lezione è la stessa degli avatar,
// dove il personaggio è riconoscibile dalla silhouette prima che dal dettaglio.
//
// Le primitive sono piccole e piatte (facce piatte, niente lisce) per restare
// nello stile PS1 del resto del gioco. Il modulo non tocca il DOM e non crea
// renderer: costruisce solo geometrie, quindi i test possono contarle.
//
// La tabella è per slug (quindici cimeli ricorrono in due regioni con lo stesso
// oggetto); `RELIC_TWEAKS` aggiunge il pezzo che distingue le due versioni, così
// i sessanta oggetti restano sessanta modelli diversi.

import * as THREE from 'three';

/* ---------- colori della tavolozza dei cimeli ---------- */
const CREAM = 0xfff2c8, WHITE = 0xf7f3e6, PAPER = 0xf3ead0, INK = 0x2a1a10;
const WOOD = 0x8a5a2a, WOOD_D = 0x6a3f1c, BROWN = 0x7a4a22, STRAW = 0xe8d8a8;
const GOLD = 0xffd23a, GOLD_D = 0xc9971a, METAL = 0xb9c2cc, METAL_D = 0x7d8794;
const RED = 0xe0452f, PINK = 0xe86a9a, GREEN = 0x4f8a48, GREEN_D = 0x2f5a2c;
const BLUE = 0x4a7fd0, GLASS = 0xbfe6f0, GREY = 0x9a9a9a, ORANGE = 0xe8863a;
const CYAN = 0x9fd8ff, ASH = 0x4a4a4a, STONE = 0x7a6a5a;

/* ---------- primitive: una riga per pezzo ---------- */
const box = (w, h, d, p, c, extra = {}) => ({ t: 'box', s: [w, h, d], p, c, ...extra });
const cyl = (rTop, rBottom, h, p, c, extra = {}) => ({ t: 'cyl', s: [rTop, rBottom, h, extra.segments ?? 10], p, c, ...extra });
const cone = (r, h, p, c, extra = {}) => ({ t: 'cone', s: [r, h, extra.segments ?? 8], p, c, ...extra });
const ball = (r, p, c, extra = {}) => ({ t: 'ball', s: [r, extra.wSegments ?? 8, extra.hSegments ?? 6], p, c, ...extra });
const ring = (r, tube, p, c, extra = {}) => ({ t: 'ring', s: [r, tube, extra.segments ?? 10], p, c, ...extra });
const gem = (r, p, c, extra = {}) => ({ t: 'gem', s: [r], p, c, ...extra });

const HALF = Math.PI / 2;

/**
 * Un modello per slug. Misure in unità di gioco: ogni cimelio sta in un cubo di
 * mezzo metro, appoggiato a terra e centrato sull'origine, così il piedistallo
 * e l'alone della raccolta restano validi per tutti.
 */
export const RELIC_PARTS = {
  plettro: [
    box(0.24, 0.02, 0.26, [0, 0.02, 0], GOLD),
    cone(0.12, 0.16, [0, 0.02, 0.2], GOLD, { segments: 4, rot: [HALF, 0, Math.PI / 4] }),
  ],
  flauto: [
    cyl(0.045, 0.05, 0.46, [0, 0.12, 0], CREAM, { rot: [0, 0, HALF] }),
    box(0.07, 0.07, 0.09, [-0.24, 0.12, 0], WOOD),
    ring(0.05, 0.012, [0.15, 0.12, 0], GOLD_D, { rot: [0, HALF, 0] }),
  ],
  scontrino: [
    box(0.18, 0.3, 0.01, [0, 0.15, 0], PAPER, { rot: [-0.12, 0, 0] }),
    cyl(0.03, 0.03, 0.17, [0, 0.3, 0.02], PAPER, { rot: [0, 0, HALF] }),
    box(0.1, 0.008, 0.012, [0, 0.1, 0.014], INK),
    box(0.08, 0.008, 0.012, [0, 0.17, 0.02], INK),
    box(0.11, 0.008, 0.012, [0, 0.24, 0.026], INK),
  ],
  corda: [
    ring(0.16, 0.03, [0, 0.18, 0], BROWN),
    ring(0.11, 0.028, [0.02, 0.2, 0.02], 0x8a5a30, { rot: [0, 0, 0.5] }),
    ball(0.045, [0.14, 0.1, 0.03], BROWN),
    box(0.03, 0.08, 0.03, [0.16, 0.04, 0.02], BROWN, { rot: [0, 0, 0.3] }),
  ],
  candela: [
    cyl(0.12, 0.13, 0.03, [0, 0.015, 0], GOLD_D),
    cyl(0.07, 0.08, 0.3, [0, 0.16, 0], CREAM),
    cone(0.05, 0.13, [0, 0.38, 0], ORANGE, { emissive: 0xff8a2a }),
  ],
  chiave: [
    cyl(0.025, 0.025, 0.28, [0, 0.15, 0], METAL),
    ring(0.07, 0.025, [0, 0.32, 0], METAL, { rot: [HALF, 0, 0] }),
    box(0.07, 0.025, 0.03, [0.05, 0.06, 0], METAL_D),
    box(0.04, 0.025, 0.03, [0.04, 0.13, 0], METAL_D),
  ],
  manoscritto: [
    box(0.24, 0.05, 0.3, [0, 0.04, 0], WOOD_D),
    box(0.21, 0.04, 0.27, [0, 0.08, 0.01], PAPER),
    box(0.22, 0.012, 0.045, [0, 0.07, 0.04], RED),
  ],
  badile: [
    cyl(0.022, 0.024, 0.44, [0, 0.22, 0], WOOD),
    box(0.19, 0.17, 0.02, [0, 0.45, 0], METAL, { rot: [0.18, 0, 0] }),
    box(0.05, 0.05, 0.035, [0, 0.05, 0], METAL_D),
  ],
  caramella: [
    ball(0.09, [0, 0.13, 0], PINK, { flat: true }),
    cone(0.075, 0.13, [0.15, 0.13, 0], WHITE, { rot: [0, 0, -HALF] }),
    cone(0.075, 0.13, [-0.15, 0.13, 0], WHITE, { rot: [0, 0, HALF] }),
    box(0.02, 0.02, 0.18, [0.15, 0.13, 0], PINK),
  ],
  babà: [
    cyl(0.15, 0.16, 0.02, [0, 0.01, 0], WHITE),
    cyl(0.13, 0.15, 0.22, [0, 0.12, 0], 0xd8a24a),
    ball(0.13, [0, 0.23, 0], 0xd8a24a, { flat: true }),
    ball(0.03, [0, 0.35, 0], RED),
  ],
  lumino: [
    cyl(0.09, 0.1, 0.02, [0, 0.01, 0], METAL_D),
    cyl(0.07, 0.08, 0.2, [0, 0.12, 0], GLASS, { rough: 0.2 }),
    cyl(0.05, 0.06, 0.035, [0, 0.24, 0], METAL),
    cone(0.03, 0.09, [0, 0.3, 0], GOLD, { emissive: 0xffa020 }),
  ],
  glassa: [
    box(0.2, 0.02, 0.16, [0, 0.06, 0], WHITE, { rot: [0, 0.4, 0.14] }),
    box(0.12, 0.02, 0.1, [0.06, 0.12, 0.03], 0xfff7ec, { rot: [0.2, 0.9, 0.3] }),
    ball(0.035, [-0.06, 0.1, -0.02], PINK),
  ],
  lanterna: [
    box(0.18, 0.02, 0.18, [0, 0.01, 0], INK),
    box(0.02, 0.24, 0.02, [0.07, 0.13, 0.07], INK),
    box(0.02, 0.24, 0.02, [-0.07, 0.13, 0.07], INK),
    box(0.02, 0.24, 0.02, [0.07, 0.13, -0.07], INK),
    box(0.02, 0.24, 0.02, [-0.07, 0.13, -0.07], INK),
    cone(0.12, 0.09, [0, 0.28, 0], INK, { segments: 4, rot: [0, Math.PI / 4, 0] }),
    ball(0.055, [0, 0.12, 0], GOLD, { emissive: 0xffcf40 }),
  ],
  rossetto: [
    cyl(0.06, 0.06, 0.16, [0, 0.08, 0], INK),
    ring(0.055, 0.012, [0, 0.16, 0], GOLD_D, { rot: [HALF, 0, 0] }),
    cyl(0.045, 0.045, 0.12, [0, 0.22, 0], RED),
  ],
  pagina: [
    box(0.2, 0.26, 0.006, [0, 0.15, 0], WHITE, { rot: [0, 0, 0.05] }),
    box(0.18, 0.1, 0.006, [0.01, 0.29, 0.02], WHITE, { rot: [-0.5, 0, 0.05] }),
    box(0.13, 0.008, 0.008, [0, 0.1, 0.006], INK),
    box(0.11, 0.008, 0.008, [0, 0.17, 0.006], INK),
  ],
  ghianda: [
    ball(0.1, [0, 0.1, 0], 0xa8742f),
    cone(0.11, 0.1, [0, 0.2, 0], 0x6a4a22, { segments: 10 }),
    cyl(0.015, 0.015, 0.05, [0, 0.27, 0], 0x4a3218),
  ],
  distintivo: [
    cyl(0.15, 0.15, 0.02, [0, 0.13, 0], GOLD, { segments: 5 }),
    ball(0.05, [0, 0.13, 0.02], GOLD_D, { flat: true }),
    box(0.03, 0.1, 0.02, [0, 0.06, 0], METAL),
  ],
  bottiglia: [
    cyl(0.075, 0.08, 0.24, [0, 0.13, 0], GREEN),
    cyl(0.03, 0.06, 0.09, [0, 0.29, 0], GREEN),
    cyl(0.032, 0.032, 0.04, [0, 0.35, 0], GOLD),
    box(0.1, 0.07, 0.008, [0, 0.13, 0.075], PAPER),
  ],
  clacson: [
    cone(0.12, 0.18, [0, 0.16, 0.02], METAL, { rot: [HALF, 0, 0], segments: 12 }),
    cyl(0.055, 0.065, 0.07, [0, 0.16, -0.12], METAL_D),
    box(0.04, 0.05, 0.07, [0, 0.08, -0.15], INK),
  ],
  sogno: [
    cyl(0.09, 0.09, 0.2, [0, 0.12, 0], GLASS, { rough: 0.15 }),
    cyl(0.1, 0.1, 0.04, [0, 0.24, 0], GOLD_D),
    ball(0.05, [0, 0.12, 0], GOLD, { emissive: 0xffe070 }),
  ],
  ganascia: [
    box(0.24, 0.06, 0.16, [0, 0.06, 0], GOLD),
    box(0.24, 0.05, 0.05, [0, 0.15, 0.06], GOLD, { rot: [-0.25, 0, 0] }),
    cone(0.025, 0.06, [-0.07, 0.11, 0.05], WHITE, { rot: [Math.PI, 0, 0], segments: 6 }),
    cone(0.025, 0.06, [0, 0.11, 0.05], WHITE, { rot: [Math.PI, 0, 0], segments: 6 }),
    cone(0.025, 0.06, [0.07, 0.11, 0.05], WHITE, { rot: [Math.PI, 0, 0], segments: 6 }),
  ],
  sedia: [
    box(0.2, 0.03, 0.2, [0, 0.2, 0], WOOD),
    cyl(0.015, 0.015, 0.2, [0.08, 0.1, 0.08], WOOD_D),
    cyl(0.015, 0.015, 0.2, [-0.08, 0.1, 0.08], WOOD_D),
    cyl(0.015, 0.015, 0.2, [0.08, 0.1, -0.08], WOOD_D),
    cyl(0.015, 0.015, 0.2, [-0.08, 0.1, -0.08], WOOD_D),
    box(0.2, 0.18, 0.03, [0, 0.3, -0.09], WOOD, { rot: [-0.15, 0, 0] }),
  ],
  cintura: [
    ring(0.16, 0.03, [0, 0.14, 0], 0x3a2a1a, { rot: [HALF, 0, 0] }),
    box(0.08, 0.07, 0.025, [0.15, 0.14, 0], GOLD_D),
    box(0.02, 0.02, 0.02, [-0.15, 0.14, 0], GOLD_D),
  ],
  bottone: [
    cyl(0.12, 0.12, 0.03, [0, 0.12, 0], 0x2f4a7a, { segments: 12 }),
    ring(0.11, 0.012, [0, 0.135, 0], 0x1f3160, { rot: [HALF, 0, 0], segments: 12 }),
    ball(0.015, [0.04, 0.14, 0.04], INK),
    ball(0.015, [-0.04, 0.14, -0.04], INK),
    box(0.025, 0.09, 0.025, [0, 0.05, 0], METAL),
  ],
  taccuino: [
    box(0.16, 0.03, 0.22, [0, 0.04, 0], INK),
    box(0.15, 0.02, 0.2, [0, 0.065, 0], PAPER),
    box(0.02, 0.006, 0.21, [0.03, 0.08, 0], RED),
    cyl(0.012, 0.012, 0.24, [0.06, 0.07, 0], GOLD, { rot: [HALF, 0, 0] }),
  ],
  lettera: [
    box(0.24, 0.012, 0.18, [0, 0.07, 0], PAPER),
    cone(0.12, 0.1, [0, 0.07, 0.08], PAPER, { segments: 3, rot: [HALF, 0, 0] }),
    ball(0.03, [0, 0.07, -0.055], RED, { flat: true }),
  ],
  cavo: [
    ring(0.13, 0.018, [0, 0.13, 0], 0x2a6ad0, { rot: [HALF, 0, 0] }),
    box(0.05, 0.04, 0.06, [0.13, 0.13, 0.05], 0xcfd6dd),
    box(0.04, 0.035, 0.05, [-0.13, 0.13, 0.02], 0xcfd6dd),
  ],
  gondola: [
    box(0.12, 0.05, 0.36, [0, 0.06, 0], INK),
    cone(0.06, 0.16, [0, 0.1, 0.22], INK, { segments: 3, rot: [HALF, 0, 0] }),
    box(0.04, 0.02, 0.06, [0, 0.1, -0.12], GOLD_D),
    cyl(0.01, 0.01, 0.3, [0.06, 0.2, 0], WOOD, { rot: [0.4, 0, 0] }),
  ],
  antenna: [
    cyl(0.015, 0.022, 0.42, [0, 0.21, 0], METAL_D),
    box(0.12, 0.015, 0.02, [0, 0.12, 0], METAL),
    box(0.1, 0.015, 0.02, [0, 0.24, 0], METAL),
    box(0.08, 0.015, 0.02, [0, 0.34, 0], METAL),
    ball(0.03, [0, 0.44, 0], RED, { emissive: 0x551111 }),
  ],
  teglia: [
    box(0.34, 0.02, 0.26, [0, 0.02, 0], METAL_D),
    box(0.06, 0.02, 0.03, [0.2, 0.03, 0], METAL_D),
    cyl(0.14, 0.14, 0.03, [0, 0.04, 0], 0xd8a24a, { segments: 12 }),
    cyl(0.03, 0.03, 0.008, [0.05, 0.06, 0.04], RED, { segments: 8 }),
    cyl(0.03, 0.03, 0.008, [-0.05, 0.06, -0.03], RED, { segments: 8 }),
    cyl(0.03, 0.03, 0.008, [0.02, 0.06, -0.07], RED, { segments: 8 }),
  ],
  scaglia: [
    box(0.22, 0.025, 0.19, [0, 0.06, 0], GREEN, { rot: [0, 0.2, 0.1] }),
    box(0.18, 0.025, 0.16, [0.02, 0.14, 0.02], GREEN, { rot: [0.2, 0.5, -0.1] }),
    box(0.14, 0.025, 0.12, [-0.02, 0.21, 0.03], GREEN_D, { rot: [-0.2, -0.3, 0.15] }),
  ],
  lacrima: [
    cyl(0.07, 0.07, 0.28, [0, 0.14, 0], GLASS, { rough: 0.15 }),
    cyl(0.055, 0.055, 0.17, [0, 0.11, 0], CYAN),
    ring(0.07, 0.012, [0, 0.29, 0], GLASS, { rot: [HALF, 0, 0], segments: 12 }),
    ball(0.045, [0, 0.36, 0], CYAN, { flat: true }),
  ],
  campana: [
    cone(0.14, 0.2, [0, 0.16, 0], GOLD_D, { segments: 12, rot: [Math.PI, 0, 0] }),
    ball(0.035, [0, 0.04, 0], GOLD),
    ring(0.04, 0.014, [0, 0.28, 0], GOLD, { rot: [0, 0, 0] }),
  ],
  monopattino: [
    box(0.1, 0.03, 0.34, [0, 0.1, 0], METAL_D),
    cyl(0.04, 0.04, 0.03, [0, 0.04, 0.14], INK, { rot: [0, HALF, 0] }),
    cyl(0.04, 0.04, 0.03, [0, 0.04, -0.14], INK, { rot: [0, HALF, 0] }),
    cyl(0.015, 0.015, 0.3, [0, 0.26, 0.14], RED),
    box(0.18, 0.02, 0.02, [0, 0.41, 0.14], INK),
  ],
  rosario: [
    ring(0.13, 0.015, [0, 0.14, 0], STRAW, { rot: [HALF, 0, 0] }),
    ball(0.035, [0.12, 0.14, 0], 0xd8b878),
    ball(0.035, [-0.06, 0.16, 0.11], 0xd8b878),
    ball(0.035, [-0.11, 0.12, -0.06], 0xd8b878),
    ball(0.05, [0, 0.02, 0], 0xc8a860, { flat: true }),
  ],
  statua: [
    box(0.16, 0.05, 0.16, [0, 0.025, 0], GREY),
    cone(0.08, 0.22, [0, 0.16, 0], 0xe8e2d0, { segments: 8 }),
    ball(0.05, [0, 0.32, 0], 0xe8e2d0),
    ring(0.06, 0.01, [0, 0.37, 0], GOLD, { rot: [HALF, 0, 0] }),
  ],
  pupazzo: [
    cyl(0.07, 0.09, 0.22, [0, 0.14, 0], RED),
    cone(0.07, 0.14, [0, 0.32, 0], WHITE),
    box(0.03, 0.1, 0.06, [0.09, 0.08, 0], RED),
    box(0.03, 0.1, 0.06, [-0.09, 0.08, 0], RED),
    ball(0.03, [0, 0.2, 0.07], CYAN),
  ],
  bob: [
    box(0.03, 0.02, 0.36, [0.08, 0.02, 0], METAL),
    box(0.03, 0.02, 0.36, [-0.08, 0.02, 0], METAL),
    box(0.2, 0.03, 0.3, [0, 0.09, 0], WOOD),
    cyl(0.012, 0.012, 0.06, [0.08, 0.06, 0.1], METAL_D),
    cyl(0.012, 0.012, 0.06, [-0.08, 0.06, -0.1], METAL_D),
    box(0.18, 0.03, 0.04, [0, 0.16, 0.1], RED),
  ],
  brochure: [
    box(0.14, 0.2, 0.006, [0, 0.14, 0], WHITE, { rot: [0, 0.4, 0] }),
    box(0.14, 0.2, 0.006, [0.12, 0.14, -0.05], BLUE, { rot: [0, -0.4, 0] }),
    box(0.12, 0.18, 0.006, [-0.12, 0.13, -0.05], WHITE, { rot: [0, -0.4, 0] }),
    box(0.08, 0.05, 0.006, [0, 0.2, 0.02], RED),
  ],
  megafono: [
    cone(0.13, 0.2, [0, 0.18, 0.02], 0xd9d2c0, { rot: [HALF, 0, 0], segments: 12 }),
    cyl(0.035, 0.035, 0.12, [0, 0.18, -0.14], INK),
    box(0.03, 0.09, 0.03, [0, 0.08, -0.16], INK),
  ],
  verbale: [
    box(0.24, 0.03, 0.3, [0, 0.04, 0], PAPER),
    box(0.22, 0.02, 0.28, [0, 0.07, 0], WHITE, { rot: [0, 0.12, 0] }),
    cyl(0.06, 0.06, 0.012, [0.05, 0.09, 0.05], RED, { segments: 12 }),
    box(0.2, 0.22, 0.006, [-0.01, 0.2, -0.02], PAPER, { rot: [0.12, 0, 0.05] }),
    box(0.12, 0.01, 0.008, [-0.01, 0.16, -0.016], INK),
  ],
  buca: [
    box(0.26, 0.08, 0.24, [0, 0.04, 0], ASH),
    ring(0.07, 0.02, [0, 0.081, 0], 0x2a2a2a, { rot: [HALF, 0, 0] }),
    box(0.05, 0.03, 0.05, [0.09, 0.07, 0.06], GREY, { rot: [0.3, 0.4, 0] }),
    box(0.04, 0.02, 0.04, [-0.08, 0.09, -0.05], GREY, { rot: [0.1, -0.2, 0] }),
  ],
  manifesto: [
    box(0.22, 0.3, 0.006, [0, 0.16, 0], PAPER, { rot: [0, 0, 0.04] }),
    box(0.1, 0.09, 0.006, [0.07, 0.3, 0.02], WHITE, { rot: [0.35, 0, 0.4] }),
    box(0.09, 0.06, 0.008, [0, 0.24, 0.006], RED),
    box(0.14, 0.012, 0.008, [0, 0.12, 0.006], INK),
    box(0.12, 0.012, 0.008, [0, 0.09, 0.006], INK),
  ],
  incenso: [
    cyl(0.05, 0.06, 0.03, [0, 0.015, 0], GOLD_D),
    cyl(0.008, 0.008, 0.3, [0, 0.16, 0], 0x6a4a22),
    ball(0.02, [0, 0.32, 0], 0xff8a3a, { emissive: 0x882200 }),
    ball(0.045, [0, 0.42, 0], 0xd8d8d8, { rough: 0.9 }),
    ball(0.06, [0.01, 0.52, 0], 0xe8e8e8, { rough: 0.9 }),
  ],
  campanone: [
    box(0.4, 0.05, 0.06, [0, 0.34, 0], WOOD),
    cyl(0.008, 0.008, 0.12, [0, 0.28, 0], 0x6a4a22),
    cone(0.18, 0.26, [0, 0.15, 0], 0x8a7a3a, { segments: 12, rot: [Math.PI, 0, 0] }),
    ball(0.05, [0, 0.03, 0], INK),
  ],
  sandalo: [
    box(0.12, 0.02, 0.28, [0, 0.03, 0], BROWN),
    ring(0.06, 0.015, [0, 0.1, 0], 0x8a5a2a, { rot: [HALF, 0, 0] }),
    box(0.02, 0.02, 0.07, [0, 0.07, 0.09], 0x8a5a2a),
  ],
  pergamena: [
    cyl(0.06, 0.06, 0.28, [0, 0.1, 0], PAPER, { rot: [0, HALF, 0] }),
    cyl(0.065, 0.065, 0.02, [0.14, 0.1, 0], WOOD),
    cyl(0.065, 0.065, 0.02, [-0.14, 0.1, 0], WOOD),
    box(0.03, 0.02, 0.12, [0, 0.16, 0], RED),
  ],
  guanto: [
    box(0.14, 0.06, 0.1, [0, 0.04, 0], 0xb8a888),
    box(0.12, 0.1, 0.16, [0, 0.12, 0.01], 0xd8c8a8),
    cyl(0.018, 0.018, 0.1, [0.04, 0.2, 0.06], 0xd8c8a8, { rot: [HALF, 0, 0] }),
    cyl(0.018, 0.018, 0.11, [0.013, 0.2, 0.06], 0xd8c8a8, { rot: [HALF, 0, 0] }),
    cyl(0.018, 0.018, 0.1, [-0.014, 0.2, 0.06], 0xd8c8a8, { rot: [HALF, 0, 0] }),
    cyl(0.018, 0.018, 0.08, [-0.04, 0.19, 0.06], 0xd8c8a8, { rot: [HALF, 0, 0] }),
  ],
  insegna: [
    box(0.36, 0.03, 0.03, [0, 0.38, 0], WOOD_D),
    cyl(0.006, 0.006, 0.12, [0.1, 0.31, 0], METAL),
    cyl(0.006, 0.006, 0.12, [-0.1, 0.31, 0], METAL),
    box(0.3, 0.16, 0.03, [0, 0.2, 0], WOOD),
    box(0.18, 0.02, 0.012, [0, 0.24, 0.02], INK),
    box(0.12, 0.02, 0.012, [0, 0.18, 0.02], INK),
  ],
  coyote: [
    cone(0.05, 0.16, [0, 0.14, 0], 0xf0e8d0, { segments: 6 }),
    cone(0.03, 0.07, [0.03, 0.04, 0], 0xd8c8a8, { segments: 6, rot: [0, 0, 0.4] }),
    cone(0.03, 0.07, [-0.03, 0.04, 0], 0xd8c8a8, { segments: 6, rot: [0, 0, -0.4] }),
  ],
  stella: [
    cyl(0.15, 0.15, 0.015, [0, 0.15, 0], GOLD, { segments: 10 }),
    cone(0.05, 0.1, [0, 0.27, 0], GOLD, { segments: 4 }),
    cone(0.045, 0.09, [0.13, 0.18, 0], GOLD, { segments: 4, rot: [0, 0, -HALF] }),
    cone(0.045, 0.09, [-0.13, 0.18, 0], GOLD, { segments: 4, rot: [0, 0, HALF] }),
    cone(0.04, 0.09, [0.09, 0.08, 0], GOLD, { segments: 4, rot: [0, 0, -2.4] }),
    cone(0.04, 0.09, [-0.09, 0.08, 0], GOLD, { segments: 4, rot: [0, 0, 2.4] }),
    ball(0.03, [0, 0.16, 0.02], GOLD_D),
  ],
  moai: [
    box(0.16, 0.26, 0.14, [0, 0.13, 0], STONE),
    box(0.18, 0.04, 0.16, [0, 0.25, 0], 0x6a5a4a),
    box(0.045, 0.1, 0.06, [0, 0.16, 0.07], 0x8a7a6a),
    box(0.035, 0.02, 0.02, [0.05, 0.2, 0.075], INK),
    box(0.035, 0.02, 0.02, [-0.05, 0.2, 0.075], INK),
  ],
  sim: [
    box(0.24, 0.16, 0.008, [0, 0.11, 0], 0xe8e2d0),
    box(0.13, 0.09, 0.01, [-0.03, 0.11, 0.006], GOLD),
    box(0.03, 0.04, 0.01, [0.1, 0.05, 0], 0x5a4a3a),
  ],
  droni: [
    box(0.14, 0.05, 0.14, [0, 0.15, 0], INK),
    box(0.2, 0.012, 0.02, [0.1, 0.15, 0.05], METAL_D, { rot: [0, 0.8, 0] }),
    box(0.2, 0.012, 0.02, [-0.1, 0.15, 0.05], METAL_D, { rot: [0, -0.8, 0] }),
    box(0.2, 0.012, 0.02, [0.1, 0.15, -0.05], METAL_D, { rot: [0, -0.8, 0] }),
    box(0.2, 0.012, 0.02, [-0.1, 0.15, -0.05], METAL_D, { rot: [0, 0.8, 0] }),
    ring(0.05, 0.012, [0.16, 0.19, 0.11], GREY, { rot: [HALF, 0, 0] }),
    ring(0.05, 0.012, [-0.16, 0.19, 0.11], GREY, { rot: [HALF, 0, 0] }),
    ring(0.05, 0.012, [0.16, 0.19, -0.11], GREY, { rot: [HALF, 0, 0] }),
    ring(0.05, 0.012, [-0.16, 0.19, -0.11], GREY, { rot: [HALF, 0, 0] }),
    ball(0.025, [0, 0.11, 0], RED, { emissive: 0x661111 }),
  ],
  polvere: [
    cone(0.17, 0.1, [0, 0.05, 0], 0xb04a2a, { segments: 10 }),
    ball(0.035, [0.09, 0.07, 0.04], 0xc45a34),
    ball(0.028, [-0.07, 0.08, -0.04], 0xa04026),
    box(0.05, 0.02, 0.04, [0.02, 0.1, -0.06], 0x8a3320, { rot: [0.2, 0.5, 0] }),
  ],
};

/** Il cimelio di riserva, se uno slug non ha ancora un modello. */
export const RELIC_FALLBACK_SLUG = 'gemma';
RELIC_PARTS[RELIC_FALLBACK_SLUG] = [
  gem(0.3, [0, 0.14, 0], CREAM, { emissive: 0x6a5a20 }),
];

/**
 * Varianti: quindici slug tornano in due regioni con lo stesso oggetto. Qui
 * c'è il pezzo che distingue la seconda versione, così i sessanta cimeli sono
 * sessanta modelli e non cinquantacinque.
 */
export const RELIC_TWEAKS = {
  // Flauto fuso col 5G: un'antenna attraversata dal segnale.
  'legacy-rapanui/flauto': [
    box(0.02, 0.2, 0.02, [0.06, 0.12, 0], METAL),
    ball(0.022, [0.06, 0.23, 0], RED, { emissive: 0x661111 }),
  ],
  // Super ScvreBadile: adesivo della band e ammaccatura.
  'finale/badile': [
    box(0.07, 0.05, 0.008, [0.02, 0.45, 0.02], RED, { rot: [0.18, 0, 0] }),
    box(0.035, 0.02, 0.02, [-0.06, 0.46, -0.01], METAL_D),
  ],
  // Antenna dell'isola: la base di pietra e il muschio.
  'legacy-rapanui/antenna': [
    box(0.14, 0.04, 0.14, [0, 0.02, 0], STONE),
    ball(0.035, [-0.06, 0.24, 0.03], GREEN_D),
  ],
  // Bob da colonia: adesivo del Magnate staccato.
  'legacy-marte/bob': [
    box(0.08, 0.04, 0.008, [0.04, 0.09, 0.14], BLUE, { rot: [0.5, 0, 0] }),
  ],
  // Brochure coloniale: la parola «opportunità» ripetuta, e la piega rotta.
  'legacy-marte/brochure': [
    box(0.1, 0.006, 0.03, [0, 0.104, 0.04], RED),
    box(0.06, 0.006, 0.04, [0.16, 0.1, 0.06], 0xb04a2a, { rot: [0, 0.9, 0] }),
  ],
};

/** Lo slug di un cimelio: accetta l'oggetto della raccolta o l'id «regione/slug». */
export function relicSlug(item) {
  if (!item) return '';
  if (typeof item === 'string') return item.includes('/') ? item.split('/')[1] : item;
  if (item.slug) return item.slug;
  return String(item.id || '').split('/')[1] || '';
}

export function hasRelicModel(item) {
  return Object.hasOwn(RELIC_PARTS, relicSlug(item));
}

/* ---------- misura e normalizzazione ---------- */
//
// Le misure della tabella sono disegnate a occhio, quindi un bottone viene
// 0,20 e un flauto 0,92. In scena questo si vede: due cimeli sullo stesso
// piedistallo sembrano di due giochi diversi. Qui ogni modello viene misurato e
// riportato a una misura comune, così un plettro e un badile pesano uguale
// nell'inquadratura, senza toccare la tabella.

/** Il cimelio appoggia a questa quota: il piedistallo finisce lì. */
export const RELIC_BASE_Y = -0.16;
/** Ingombro massimo desiderato, in unità di gioco. */
export const RELIC_TARGET_SIZE = 0.56;
/** Il riscalamento si ferma qui, per non deformare un oggetto molto piatto. */
export const RELIC_SCALE_MIN = 0.6;
export const RELIC_SCALE_MAX = 3;

/** Semiassi di un pezzo, nella convenzione di three (cilindro e cono in Y). */
function partHalfExtents(part) {
  const s = part.s || [], t = part.t;
  const hx = t === 'box' ? (s[0] ?? 0.1) / 2
    : t === 'cyl' ? Math.max(s[0] ?? 0.05, s[1] ?? 0.05)
      : t === 'cone' ? (s[0] ?? 0.1)
        : t === 'ball' || t === 'gem' ? (s[0] ?? 0.1)
          : (s[0] ?? 0.1) + (s[1] ?? 0.02);
  const hy = t === 'box' ? (s[1] ?? 0.1) / 2
    : t === 'cyl' ? (s[2] ?? 0.2) / 2
      : t === 'cone' ? (s[1] ?? 0.2) / 2
        : t === 'ball' ? (s[0] ?? 0.1)
          : t === 'gem' ? (s[0] ?? 0.3)
            : (s[1] ?? 0.02);
  const hz = t === 'box' ? (s[2] ?? 0.1) / 2
    : t === 'cyl' ? Math.max(s[0] ?? 0.05, s[1] ?? 0.05)
      : t === 'cone' ? (s[0] ?? 0.1)
        : t === 'ball' || t === 'gem' ? (s[0] ?? 0.1)
          : (s[0] ?? 0.1) + (s[1] ?? 0.02);
  return [hx, hy, hz];
}

/** Ruota un vettore con gli angoli di Eulero di un pezzo (ordine XYZ). */
function rotateXyz(v, rot) {
  const [x, y, z] = rot || [0, 0, 0];
  let [px, py, pz] = v;
  // X
  const cx = Math.cos(x), sx = Math.sin(x);
  [py, pz] = [py * cx - pz * sx, py * sx + pz * cx];
  // Y
  const cy = Math.cos(y), sy = Math.sin(y);
  [px, pz] = [px * cy + pz * sy, -px * sy + pz * cy];
  // Z
  const cz = Math.cos(z), sz = Math.sin(z);
  [px, py] = [px * cz - py * sz, px * sz + py * cz];
  return [px, py, pz];
}

/**
 * Ingombro dei pezzi, in unità di modello. Gli angoli di Eulero contano: un
 * flauto coricato è largo, non alto. Nessun oggetto three: solo numeri, così i
 * test misurano senza costruire geometrie.
 */
export function relicExtent(parts) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const part of parts || []) {
    const half = partHalfExtents(part);
    const centre = part.p || [0, 0, 0];
    // Otto angoli della scatola locale, ruotati: l'inviluppo resta onesto
    // anche per gli anelli messi a 90 gradi.
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const rotated = rotateXyz([sx * half[0], sy * half[1], sz * half[2]], part.rot);
          for (let i = 0; i < 3; i++) {
            min[i] = Math.min(min[i], centre[i] + rotated[i]);
            max[i] = Math.max(max[i], centre[i] + rotated[i]);
          }
        }
      }
    }
  }
  if (!Number.isFinite(min[0])) {
    min.fill(0); max.fill(0);
  }
  return {
    min,
    max,
    size: max.map((value, i) => value - min[i]),
    centre: max.map((value, i) => (value + min[i]) / 2),
  };
}

function geometryFor(part) {
  const s = part.s || [];
  switch (part.t) {
    case 'box': return new THREE.BoxGeometry(s[0] ?? 0.1, s[1] ?? 0.1, s[2] ?? 0.1);
    case 'cyl': return new THREE.CylinderGeometry(s[0] ?? 0.05, s[1] ?? 0.05, s[2] ?? 0.2, s[3] || 10);
    case 'cone': return new THREE.ConeGeometry(s[0] ?? 0.1, s[1] ?? 0.2, s[2] || 8);
    case 'ball': return new THREE.SphereGeometry(s[0] ?? 0.1, s[1] || 8, s[2] || 6);
    case 'ring': return new THREE.TorusGeometry(s[0] ?? 0.1, s[1] ?? 0.02, 6, s[2] || 10);
    case 'gem': return new THREE.DodecahedronGeometry(s[0] ?? 0.3, 0);
    default: return new THREE.BoxGeometry(0.1, 0.1, 0.1);
  }
}

function materialFor(part) {
  const material = new THREE.MeshStandardMaterial({
    color: part.c ?? 0xcccccc,
    roughness: part.rough ?? 0.6,
    metalness: part.metal ?? 0.12,
    emissive: part.emissive ?? 0x000000,
  });
  // Facce piatte: un cimelio non deve sembrare una pallina di plastica lucida.
  material.flatShading = part.flat !== false;
  return material;
}

/** I pezzi di un cimelio, base più variante. Nessun oggetto three: solo dati. */
export function relicParts(item) {
  const slug = relicSlug(item);
  const base = RELIC_PARTS[slug] || RELIC_PARTS[RELIC_FALLBACK_SLUG];
  const tweaks = RELIC_TWEAKS[typeof item === 'string' ? item : item?.id] || [];
  return [...base, ...tweaks];
}

/**
 * Il modello 3D di un cimelio, pronto da mettere in scena.
 * Accetta l'oggetto della raccolta (`{ id, name }`) o direttamente lo slug.
 */
export function buildRelicModel(item) {
  const group = new THREE.Group();
  const parts = relicParts(item);
  for (const part of parts) {
    const mesh = new THREE.Mesh(geometryFor(part), materialFor(part));
    if (part.p) mesh.position.set(part.p[0] || 0, part.p[1] || 0, part.p[2] || 0);
    if (part.rot) mesh.rotation.set(part.rot[0] || 0, part.rot[1] || 0, part.rot[2] || 0);
    group.add(mesh);
  }
  const extent = relicExtent(parts);
  const widest = Math.max(extent.size[0], extent.size[1], extent.size[2]) || 1;
  const scale = Math.min(RELIC_SCALE_MAX, Math.max(RELIC_SCALE_MIN, RELIC_TARGET_SIZE / widest));
  // I pezzi si spostano, non il gruppo: chi mette in scena il modello decide
  // dove sta, e la scala resta quella dichiarata qui.
  for (const mesh of group.children) {
    mesh.position.x -= extent.centre[0];
    mesh.position.z -= extent.centre[2];
    // Dopo la scala il punto più basso del modello deve cadere su RELIC_BASE_Y.
    mesh.position.y += RELIC_BASE_Y / scale - extent.min[1];
  }
  group.scale.setScalar(scale);
  group.userData.relicSlug = relicSlug(item);
  group.userData.relicId = typeof item === 'string' ? item : item?.id || null;
  group.userData.parts = parts.length;
  group.userData.relicScale = scale;
  group.userData.relicSize = extent.size.map((value) => value * scale);
  return group;
}
