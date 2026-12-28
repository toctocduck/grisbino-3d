// Illustrazione dei pannelli narrati, in pixel art.
//
// Ogni pannello mostra un solo simbolo, grande e leggibile: lo stivale, la
// gabbia, il basso, il distintivo. Il soggetto viene da PANEL_ART (una riga per
// livello, un simbolo per pannello), quindi non è un fondale generico ripetuto
// uguale per tutti: è l'oggetto di cui parla quel pannello.
// Ogni simbolo è disegnato a mano su una griglia 16×16 e composto da rettangoli
// allineati: niente curve, niente sfumature, niente path. Gli stessi rettangoli,
// ingranditi dal CSS con image-rendering: pixelated, restano pixel netti.

/** Griglia logica dell'illustrazione, in pixel. */
export const ART_WIDTH = 72;
export const ART_HEIGHT = 60;
/** Ogni sprite vive in un riquadro 16×16 e viene disegnato al doppio. */
export const SPRITE_SIZE = 16;
const SPRITE_SCALE = 3;

// Ruoli colore nelle mappe: k = contorno, 1 = corpo, 2 = luce, 3 = dettaglio.
// Ogni sprite dichiara i suoi tre colori; il contorno prende l'inchiostro della
// regione, così il disegno resta lo stesso ma si accorda alla palette.
const SPRITES_RAW = {
  stivale: {
    label: 'uno stivale',
    colors: { 1: '#7a4a28', 2: '#b07a44', 3: '#3a2414' },
    rows: [
      '................',
      '.....kkkkk......',
      '....k11111k.....',
      '....k12211k.....',
      '....k12211k.....',
      '....k11111k.....',
      '....k11111k.....',
      '....k11111k.....',
      '....k11111kk....',
      '....k1111111k...',
      '....k1111111k...',
      '....k1113333k...',
      '....kkkkkkkkk...',
      '................',
      '................',
      '................',
    ],
  },
  // Il basso si vede di fronte, in verticale: paletta piatta e larga con i
  // piroli ai lati, manico stretto con tasti e due corde, corpo a doppia spalla
  // con la vita e il pick-up. Due vincoli hanno guidato il disegno: ogni riga è
  // simmetrica e le parti larghe (paletta, corpo) stanno agli estremi, con il
  // manico stretto in mezzo. La versione precedente era una diagonale, cioè un
  // manico sottile che finiva in una pallina: a colpo d'occhio sembrava altro.
  basso: {
    label: 'il basso a quattro corde',
    colors: { 1: '#8a3a2a', 2: '#c85a3a', 3: '#5a2218' },
    rows: [
      '................',
      '.....kkkkkk.....',
      '...k3k1111k3k...',
      '.....kkkkkk.....',
      '......k22k......',
      '......k22k......',
      '......kkkk......',
      '......k22k......',
      '......kkkk......',
      '....kk1111kk....',
      '..kk11111111kk..',
      '..k1221111221k..',
      '...k11111111k...',
      '..k1113333111k..',
      '..k1111111111k..',
      '...kkkkkkkkkk...',
    ],
  },
  gabbia: {
    label: 'un lucchetto chiuso',
    colors: { 1: '#8a8a96', 2: '#c8c8d8', 3: '#22303a' },
    rows: [
      '................',
      '....kkkkkkkk....',
      '...kk......kk...',
      '...k........k...',
      '...k........k...',
      '...k........k...',
      '..kkkkkkkkkkkk..',
      '..k2222222222k..',
      '..k2211111122k..',
      '..k2113333112k..',
      '..k2111331112k..',
      '..k2211111122k..',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
    ],
  },
  portale: {
    label: 'il portale',
    colors: { 1: '#8a7a9a', 2: '#5a4a6a', 3: '#ffd23a' },
    rows: [
      '.....kkkkkk.....',
      '...kk111111kk...',
      '..k1122222211k..',
      '..k1223333221k..',
      '..k1233333321k..',
      '..k1233333321k..',
      '..k1233333321k..',
      '..k1233333321k..',
      '..k1223333221k..',
      '..k1122222211k..',
      '...kk111111kk...',
      '.....kkkkkk.....',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  pizza: {
    label: 'una fetta di sbobbapizza',
    colors: { 1: '#f0c040', 2: '#c87a2a', 3: '#c83232' },
    rows: [
      '....kkkkkkkk....',
      '...k22222222k...',
      '...k11331133k...',
      '...k11111111k...',
      '....k111111k....',
      '....k113311k....',
      '.....k1111k.....',
      '.....k1331k.....',
      '......k11k......',
      '......k11k......',
      '.......kk.......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  gatto: {
    label: 'un gatto',
    colors: { 1: '#9a9aa8', 2: '#ffd23a', 3: '#c86a8a' },
    rows: [
      '..k..........k..',
      '..kk........kk..',
      '..k1k......k1k..',
      '..k11k....k11k..',
      '..k111kkkk111k..',
      '..k1111111111k..',
      '..k1122112211k..',
      '..k1122112211k..',
      '..k1111111111k..',
      '..k1113333111k..',
      '...k11333311k...',
      '....kkk22kkk....',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  mago: {
    label: 'il mago spaziale',
    colors: { 1: '#5a4a8a', 2: '#ffe9b0', 3: '#ffd23a' },
    rows: [
      '.......kk.......',
      '......k11k......',
      '......k11k......',
      '.....k1111k.....',
      '.....k1311k.....',
      '....k111111k....',
      '....k112211k....',
      '...k11111111k...',
      '...k11111111k...',
      '..kkkkkkkkkkkk..',
      '..k2222222222k..',
      '..k2222222222k..',
      '...kkkkkkkkkk...',
      '................',
      '................',
      '................',
    ],
  },
  guardia: {
    label: 'una guardia',
    colors: { 1: '#7a6a5a', 2: '#ffd23a', 3: '#c83232' },
    rows: [
      '...k........k...',
      '...kk......kk...',
      '....kk....kk....',
      '....k111111k....',
      '...k11111111k...',
      '...k12211221k...',
      '...k11111111k...',
      '...k11333311k...',
      '...k11111111k...',
      '....k111111k....',
      '....k1k11k1k....',
      '....kkkkkkkk....',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  cassa: {
    label: 'una cassa',
    colors: { 1: '#b07a44', 2: '#d8a860', 3: '#6a4a2a' },
    rows: [
      '..kkkkkkkkkkkk..',
      '..k2222222222k..',
      '..k1111111111k..',
      '..k1k111111k1k..',
      '..k11k1111k11k..',
      '..k111k11k111k..',
      '..k1111kk1111k..',
      '..k1111kk1111k..',
      '..k111k11k111k..',
      '..k11k1111k11k..',
      '..k1k111111k1k..',
      '..k1111111111k..',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
    ],
  },
  libro: {
    label: 'un libro aperto',
    colors: { 1: '#8a3a2a', 2: '#fff8dc', 3: '#c8a03a' },
    rows: [
      '................',
      '..kkkkkkkkkkkk..',
      '..k2222kk2222k..',
      '..k2111kk1112k..',
      '..k2111kk1112k..',
      '..k2111kk1112k..',
      '..k2111kk1112k..',
      '..k2111kk1112k..',
      '..k2111kk1112k..',
      '..k2222kk2222k..',
      '..kkkkkkkkkkkk..',
      '..k1111111111k..',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
    ],
  },
  albero: {
    label: 'un albero',
    colors: { 1: '#4f8a48', 2: '#e88a3a', 3: '#6a4a2a' },
    rows: [
      '......kkkk......',
      '....kk1111kk....',
      '...k11111111k...',
      '..k1111111111k..',
      '..k1122112211k..',
      '..k1111111111k..',
      '...k11111111k...',
      '....k111111k....',
      '.....k1111k.....',
      '......k11k......',
      '......k33k......',
      '......k33k......',
      '.....kk33kk.....',
      '....kkkkkkkk....',
      '................',
      '................',
    ],
  },
  cactus: {
    label: 'un cactus',
    colors: { 1: '#5a9a5a', 2: '#8ad48a', 3: '#3a6a3a' },
    rows: [
      '.......kk.......',
      '......k22k......',
      '......k11k......',
      '..kk..k11k......',
      '..k1k.k11k......',
      '..k11kk11k......',
      '...k1111k.......',
      '......k11k..kk..',
      '......k11k..k1k.',
      '......k11kkk11k.',
      '......k111111k..',
      '......k11k......',
      '......k11k......',
      '.....kkkkkk.....',
      '................',
      '................',
    ],
  },
  neve: {
    label: 'un fiocco di neve',
    colors: { 1: '#cfe6f7', 2: '#ffffff', 3: '#8ab4d8' },
    rows: [
      '.......kk.......',
      '...k...kk...k...',
      '....k..kk..k....',
      '.....k.kk.k.....',
      '..kkkkkkkkkkkk..',
      '.......k2k......',
      '.......k2k......',
      '.......k2k......',
      '..kkkkkkkkkkkk..',
      '.....k.kk.k.....',
      '....k..kk..k....',
      '...k...kk...k...',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  dolce: {
    label: 'un dolce',
    colors: { 1: '#d8a860', 2: '#fff8dc', 3: '#c83232' },
    rows: [
      '.......k3k......',
      '......kk1kk.....',
      '.....kkkkkkk....',
      '..kkkkkkkkkkkk..',
      '..k2222222222k..',
      '..k2k2k2k2k22k..',
      '..k1111111111k..',
      '..k1111111111k..',
      '..k3333333333k..',
      '..k1111111111k..',
      '..k1111111111k..',
      '..kkkkkkkkkkkk..',
      '...kkkkkkkkkk...',
      '................',
      '................',
      '................',
    ],
  },
  lumino: {
    label: 'il lumino',
    colors: { 1: '#8a6a3a', 2: '#ffe9b0', 3: '#ffd23a' },
    rows: [
      '.......kk.......',
      '......kkkk......',
      '.....kkkkkk.....',
      '....kkkkkkkk....',
      '...kk122221kk...',
      '...k12222221k...',
      '...k12222221k...',
      '...k12222221k...',
      '...k12222221k...',
      '...kk122221kk...',
      '....kkkkkkkk....',
      '.....kkkkkk.....',
      '......kkkk......',
      '................',
      '................',
      '................',
    ],
  },
  distintivo: {
    label: 'il distintivo dello sceriffo',
    colors: { 1: '#ffd23a', 2: '#b07a2a', 3: '#8a5a1a' },
    rows: [
      '.......kk.......',
      '......k11k......',
      '......k11k......',
      '...kkkk11kkkk...',
      '..k1111111111k..',
      '..k1111221111k..',
      '..k1111221111k..',
      '...k11111111k...',
      '....k111111k....',
      '....k111111k....',
      '...k11k..k11k...',
      '..k11k....k11k..',
      '..kkk......kkk..',
      '................',
      '................',
      '................',
    ],
  },
  bottiglia: {
    label: 'una bottiglia',
    colors: { 1: '#4a7a3a', 2: '#fff8dc', 3: '#2a4a24' },
    rows: [
      '.......kk.......',
      '......k11k......',
      '......k11k......',
      '......k11k......',
      '......k11k......',
      '.....kk11kk.....',
      '....k111111k....',
      '...k11111111k...',
      '...k12222221k...',
      '...k12222221k...',
      '...k11111111k...',
      '...k11111111k...',
      '...k11111111k...',
      '....kkkkkkkk....',
      '................',
      '................',
    ],
  },
  sedia: {
    label: 'una sedia',
    colors: { 1: '#b07a44', 2: '#d8a860', 3: '#6a4a2a' },
    rows: [
      '..kkkk..........',
      '..k11k..........',
      '..k12k..........',
      '..k11k..........',
      '..k11k..........',
      '..k11k..........',
      '..kkkkkkkkkkk...',
      '..k111111111k...',
      '..kkkkkkkkkkk...',
      '..k1k.....k1k...',
      '..k1k.....k1k...',
      '..k1k.....k1k...',
      '..k1k.....k1k...',
      '..kkk.....kkk...',
      '................',
      '................',
    ],
  },
  campana: {
    label: 'una campana',
    colors: { 1: '#c8a03a', 2: '#ffe9b0', 3: '#8a6a2a' },
    rows: [
      '.......kk.......',
      '......k11k......',
      '.....k1111k.....',
      '....k111111k....',
      '....k112211k....',
      '...k11111111k...',
      '...k11111111k...',
      '..k1111111111k..',
      '..k1111111111k..',
      '..kkkkkkkkkkkk..',
      '.......k3k......',
      '......k333k.....',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  razzo: {
    label: 'un razzo',
    colors: { 1: '#c8c8d8', 2: '#ffffff', 3: '#e88a3a' },
    rows: [
      '.......kk.......',
      '......k22k......',
      '......k22k......',
      '.....kk22kk.....',
      '....k111111k....',
      '....k112211k....',
      '....k111111k....',
      '....k111111k....',
      '...kk111111kk...',
      '..k11k1111k11k..',
      '..k11k1111k11k..',
      '...kkk1111kkk...',
      '......k33k......',
      '.....k3333k.....',
      '......kkkk......',
      '................',
    ],
  },
  server: {
    label: 'un server',
    colors: { 1: '#3a4a5a', 2: '#5ef0c0', 3: '#22303a' },
    rows: [
      '..kkkkkkkkkkkk..',
      '..k1111111111k..',
      '..k1211111111k..',
      '..k1111111111k..',
      '..kkkkkkkkkkkk..',
      '..k1111111111k..',
      '..k1211111111k..',
      '..k1111111111k..',
      '..kkkkkkkkkkkk..',
      '..k1111111111k..',
      '..k1211111111k..',
      '..k1111111111k..',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
    ],
  },
  antenna: {
    label: 'un’antenna',
    colors: { 1: '#8a8a96', 2: '#ffd23a', 3: '#4a4a56' },
    rows: [
      '...k........k...',
      '....k..kk..k....',
      '.....k.kk.k.....',
      '......kkkk......',
      '.......kk.......',
      '.......kk.......',
      '....kk.kk.kk....',
      '.......kk.......',
      '.......kk.......',
      '....kk.kk.kk....',
      '.......kk.......',
      '.......kk.......',
      '.......kk.......',
      '.....kkkkkk.....',
      '................',
      '................',
    ],
  },
  barca: {
    label: 'una barca',
    colors: { 1: '#c8b89a', 2: '#fff8dc', 3: '#8a3a2a' },
    rows: [
      '........k.......',
      '........k11k....',
      '........k111k...',
      '........k1111k..',
      '........k11111k.',
      '........k1111k..',
      '........k111k...',
      '........k11k....',
      '........k1k.....',
      '..kkkkkkkkkkkk..',
      '..k1111111111k..',
      '...k11111111k...',
      '....kkkkkkkk....',
      '................',
      '................',
      '................',
    ],
  },
  drone: {
    label: 'un drone',
    colors: { 1: '#5a5a6a', 2: '#5ef0c0', 3: '#2a2a36' },
    rows: [
      '..kk........kk..',
      '..kk...kk...kk..',
      '.......kk.......',
      '....kkkkkkkk....',
      '...k11111111k...',
      '...k11222211k...',
      '...k11111111k...',
      '....kkkkkkkk....',
      '...kk..kk..kk...',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  badile: {
    label: 'un badile',
    colors: { 1: '#8a8a96', 2: '#c8c8d8', 3: '#4a4a56' },
    rows: [
      '.......kk.......',
      '.......k1k......',
      '.......k1k......',
      '.......k1k......',
      '.......k1k......',
      '.......k1k......',
      '.......k1k......',
      '......kk1kk.....',
      '.....k11111k....',
      '....k1111111k...',
      '....k1111111k...',
      '....k1111111k...',
      '.....k11111k....',
      '......kkkkk.....',
      '................',
      '................',
    ],
  },
};

/** Simbolo con i rettangoli pronti: le righe diventano corse orizzontali. */
function buildSprite(rows, colors) {
  const rects = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const char = row[x];
      if (char === '.') { x++; continue; }
      let end = x + 1;
      while (end < row.length && row[end] === char) end++;
      rects.push([x, y, end - x, 1, char]);
      x = end;
    }
  });
  return { rects, colors };
}

export const SPRITES = Object.fromEntries(Object.entries(SPRITES_RAW).map(([key, sprite]) => [
  key,
  { label: sprite.label, colors: sprite.colors, rows: sprite.rows, ...buildSprite(sprite.rows, sprite.colors) },
]));

/**
 * Un simbolo per pannello, livello per livello. L'ordine è quello dei pannelli
 * di `cutsceneFor`: il primo elemento è il primo pannello.
 */
export const PANEL_ART = {
  'intro-1': ['stivale', 'stivale'],
  'intro-2': ['cassa', 'stivale'],
  'intro-3': ['guardia', 'stivale'],
  'intro-4': ['portale', 'basso'],
  'intro-5': ['mago', 'guardia', 'portale'],
  'band-1': ['basso', 'gabbia'],
  'band-2': ['guardia', 'basso'],
  'band-3': ['pizza', 'gabbia'],
  'band-4': ['campana', 'albero'],
  'band-5': ['pizza', 'gabbia', 'libro'],
  'lodigiani-1': ['libro', 'lumino'],
  'lodigiani-2': ['cassa', 'badile'],
  'lodigiani-3': ['campana', 'gabbia'],
  'lodigiani-4': ['cassa', 'stivale'],
  'lodigiani-5': ['lumino', 'gabbia', 'lumino'],
  'natale-1': ['lumino', 'neve'],
  'natale-2': ['dolce', 'neve'],
  'natale-3': ['dolce', 'gabbia'],
  'natale-4': ['sedia', 'gabbia'],
  'natale-5': ['lumino', 'gabbia', 'dolce'],
  'sogni-1': ['lumino', 'albero'],
  'sogni-2': ['guardia', 'stivale'],
  'sogni-3': ['libro', 'albero'],
  'sogni-4': ['albero', 'gabbia'],
  'sogni-5': ['albero', 'gabbia', 'albero'],
  'west-1': ['cactus', 'gabbia'],
  'west-2': ['cactus', 'bottiglia'],
  'west-3': ['distintivo', 'guardia'],
  'west-4': ['bottiglia', 'cactus'],
  'west-5': ['distintivo', 'gabbia', 'bottiglia'],
  'torneo-1': ['guardia', 'guardia'],
  'torneo-2': ['bottiglia', 'gabbia'],
  'torneo-3': ['sedia', 'sedia'],
  'torneo-4': ['guardia', 'gabbia'],
  'torneo-5': ['distintivo', 'gabbia', 'bottiglia'],
  'indagini-1': ['gatto', 'gabbia'],
  'indagini-2': ['libro', 'gabbia'],
  'indagini-3': ['server', 'server'],
  'indagini-4': ['barca', 'barca'],
  'indagini-5': ['lumino', 'gabbia', 'distintivo'],
  'silicio-1': ['server', 'antenna'],
  'silicio-2': ['guardia', 'bottiglia'],
  'silicio-3': ['pizza', 'gabbia'],
  'silicio-4': ['antenna', 'gabbia'],
  'silicio-5': ['badile', 'gabbia', 'basso'],
  'carpaneto-1': ['campana', 'neve'],
  'carpaneto-2': ['campana', 'gabbia'],
  'carpaneto-3': ['campana', 'gabbia'],
  'carpaneto-4': ['campana', 'gabbia'],
  'carpaneto-5': ['campana', 'gabbia', 'barca'],
  'finale-1': ['razzo', 'neve'],
  'finale-2': ['drone', 'neve'],
  'finale-3': ['badile', 'neve'],
  'finale-4': ['barca', 'gabbia'],
  'finale-5': ['neve', 'gabbia', 'neve'],
  'gossolombolo': ['campana', 'gabbia', 'campana'],
  'carpaneto': ['campana', 'campana', 'campana'],
  'pittolo': ['gatto', 'cactus', 'gatto'],
  'rapanui': ['antenna', 'gabbia', 'antenna'],
  'marte': ['drone', 'drone', 'libro'],
};

/** Parole chiave di riserva, per un livello aggiunto senza voce in PANEL_ART. */
const KEYWORDS = [
  ['gabbia', [/gabbia/i, /prigio/i, /cella/i]],
  ['portale', [/portale/i]],
  ['basso', [/basso/i, /chitarra/i]],
  ['stivale', [/stival/i]],
  ['pizza', [/pizza|pizzeria/i, /fett[ae].indizio/i]],
  ['neve', [/neve|ghiacc/i, /natal/i, /glass/i]],
  ['albero', [/bosco/i, /alber/i, /radici/i]],
  ['libro', [/libro/i, /biblioteca/i, /scaffal/i]],
  ['server', [/server/i, /cavo/i, /silicio/i]],
  ['antenna', [/antenna/i, /5G/i, /segnale/i]],
  ['cactus', [/deserto/i, /sabbia/i]],
  ['barca', [/barca|gondola/i, /canal/i]],
  ['lumino', [/lumino|candela/i]],
  ['dolce', [/babà|baba|torta|glassa/i]],
  ['razzo', [/razzo|marte/i]],
  ['guardia', [/guardia/i, /nemico/i, /boss/i]],
  ['gatto', [/gatto/i]],
  ['campana', [/campan/i]],
  ['distintivo', [/distintivo|sceriffo/i]],
];

const esc = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const hashString = (text) => {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
};

const rngFrom = (seed) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Chiave dello sprite per un pannello: tabella, poi parole chiave, poi la scena. */
export function spriteKeyFor(panel) {
  const listed = PANEL_ART[panel?.level];
  if (Array.isArray(listed) && listed[panel.index]) return listed[panel.index];
  const text = String(panel?.text || '');
  for (const [key, patterns] of KEYWORDS) {
    if (patterns.some((pattern) => pattern.test(text))) return key;
  }
  const scene = panel?.scene || 'borgo';
  if (scene === 'neve') return 'neve';
  if (scene === 'deserto') return 'cactus';
  if (scene === 'bosco') return 'albero';
  if (scene === 'spazio') return 'razzo';
  if (scene === 'server') return 'server';
  if (scene === 'isola') return 'barca';
  return 'gabbia';
}

/** Nomi dei simboli disponibili, in ordine alfabetico: serve ai test. */
export function spriteNames() {
  return Object.keys(SPRITES).sort();
}

/**
 * Markup SVG del pannello: cielo a bande, colline, ombra e il simbolo al triplo.
 * Tutto rettangoli su griglia: stesso pannello, stesso disegno, nessun path.
 */
export function panelArt(panel) {
  const palette = panel?.palette || { ink: '#181018', accent: '#e88a3a', sky: ['#8fd0ff', '#ffe7bd'], hills: ['#7fc06a', '#4f8a48'], name: 'Borgo' };
  const key = spriteKeyFor(panel);
  const sprite = SPRITES[key] || SPRITES.gabbia;
  const roles = { k: palette.ink, ...sprite.colors };
  const seed = hashString(`${panel?.key || ''}|${key}|${panel?.text || ''}`);
  const random = rngFrom(seed);
  const out = [];
  // Cielo in bande piatte: nessuna sfumatura, il gradiente lo fanno i pixel.
  out.push(`<rect x="0" y="0" width="${ART_WIDTH}" height="18" fill="${palette.sky[0]}"/>`);
  out.push(`<rect x="0" y="18" width="${ART_WIDTH}" height="14" fill="${palette.sky[1]}"/>`);
  out.push(`<rect x="0" y="32" width="${ART_WIDTH}" height="10" fill="${palette.hills[0]}"/>`);
  out.push(`<rect x="0" y="42" width="${ART_WIDTH}" height="18" fill="${palette.hills[1]}"/>`);
  // Due o tre gradini di collina: basta a togliere l'aria di muro dipinto.
  const hillX = 6 + Math.floor(random() * 30);
  out.push(`<rect x="${hillX}" y="28" width="${18 + Math.floor(random() * 16)}" height="4" fill="${palette.sky[1]}"/>`);
  out.push(`<rect x="${hillX + 4}" y="24" width="${10 + Math.floor(random() * 10)}" height="4" fill="${palette.sky[1]}"/>`);
  // Puntini: neve, stelle o pulviscolo, sempre su coordinate intere.
  const darkSky = ['#141a30', '#120a1e', '#101c1a', '#0f0b14'].includes(palette.sky[0]);
  const dots = darkSky ? 16 : 8;
  for (let i = 0; i < dots; i++) {
    const x = 2 + Math.floor(random() * (ART_WIDTH - 4));
    const y = 2 + Math.floor(random() * 26);
    const color = i % 3 === 0 ? palette.accent : '#fff8dc';
    out.push(`<rect x="${x}" y="${y}" width="2" height="2" fill="${color}" opacity="${i % 3 === 0 ? 0.9 : 0.7}"/>`);
  }
  // Ombra sotto il simbolo: lo appoggia a terra invece di lasciarlo a mezz'aria.
  out.push(`<rect x="14" y="54" width="44" height="3" fill="${palette.ink}" opacity="0.3"/>`);
  const size = SPRITE_SIZE * SPRITE_SCALE;
  const offsetX = Math.round((ART_WIDTH - size) / 2);
  const offsetY = 6;
  for (const [x, y, w, h, role] of sprite.rects) {
    out.push(`<rect x="${offsetX + x * SPRITE_SCALE}" y="${offsetY + y * SPRITE_SCALE}" width="${w * SPRITE_SCALE}" height="${h * SPRITE_SCALE}" fill="${roles[role] || roles.k}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" class="cutscene-art" viewBox="0 0 ${ART_WIDTH} ${ART_HEIGHT}" role="img" aria-label="Illustrazione: ${esc(sprite.label)}" preserveAspectRatio="xMidYMid meet">`
    + out.join('')
    + '</svg>';
}
