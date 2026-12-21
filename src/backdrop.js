// Sfondi animati dei pannelli che non hanno una scena 3D da mostrare.
//
// Tre pannelli non possono vivere sul mondo di gioco: la raccolta amici si apre
// anche dal menu (dove il mondo non c'è), i titoli di coda arrivano dopo che il
// livello è chiuso, la console dei codici sta sopra tutto. Per loro c'è un solo
// canvas a bassa risoluzione (320×180, ingrandito senza interpolazione) disegnato
// pixel per pixel in Canvas 2D: cielo a bande piatte, colline quantizzate, grana,
// scanline e vignettatura. Il tempo avanza a 12 fotogrammi al secondo e solo
// quando il pannello è aperto: uno sfondo fermo costa zero.
//
// Canvas 2D e non uno shader: la scheda della raccolta ha già un suo contesto
// WebGL per il modello 3D dell'amico. Un terzo contesto (gioco, modello,
// fondale) è un lusso che su telefoni e Safari si paga con il contesto perso,
// e un programma GLSL che non compila non si può verificare senza browser.
// Qui l'unica cosa che può mancare è il contesto 2D, e in quel caso il pannello
// resta leggibile sul fondo statico in CSS (.no-backdrop).
//
// Come shimmer.js, il modulo non tocca il DOM oltre al canvas che riceve: il
// contesto si può iniettare, così i test girano la macchina a stati senza canvas.

/** Risoluzione logica: la stessa dei minigiochi, così i pixel sono gli stessi. */
export const BACKDROP_WIDTH = 320;
export const BACKDROP_HEIGHT = 180;
/** Il fondale è fermo come un fondale dipinto: dodici passi al secondo bastano. */
export const BACKDROP_FPS = 12;
/** Sedici livelli per canale: la quantizzazione che tiene attaccato il disegno ai pixel. */
export const BACKDROP_COLOR_LEVELS = 16;
/** Oltre questo dt il tempo non avanza: dopo una pausa del browser non si salta. */
export const BACKDROP_MAX_STEP = 0.25;
/** Bande piatte del cielo: dodici, come i passi al secondo. */
export const BACKDROP_SKY_BANDS = 12;

/** I tre modi del disegno, in ordine di uniforme. */
export const BACKDROP_MODES = { shader: 0, flashback: 1, console: 2 };

/** Palette dei modi: i colori del borgo, declinati per seppia e terminale. */
export const BACKDROP_PALETTES = {
  shader: { sky0: '#8fd0ff', sky1: '#ffe7bd', hill: '#7fc06a', ground: '#4f8a48', ink: '#181018', accent: '#ffd23a' },
  flashback: { sky0: '#c8b18a', sky1: '#f0dcb4', hill: '#8a7a52', ground: '#5d5138', ink: '#1a140c', accent: '#ffe0a0' },
  console: { sky0: '#0d1a12', sky1: '#122a1a', hill: '#16301f', ground: '#0a120c', ink: '#040806', accent: '#6bff8a' },
};

const SCREEN_MODES = {
  codex: 'shader',
  credits: 'flashback',
  console: 'console',
};

/**
 * Che sfondo vuole uno stato di gioco, se ne vuole uno.
 * Salvataggi e pausa preferiscono la scena 3D vera: il fondale entra solo
 * quando un mondo non c'è (pannello aperto dal menu, prima partita).
 */
export function backdropScreenFor(state, { hasWorld = false } = {}) {
  if (state === 'saves' || state === 'paused') return hasWorld ? null : 'shader';
  return SCREEN_MODES[state] || null;
}

/** Nome del modo per uno stato, utile anche ai test e al CSS. */
export function backdropModeFor(state, options) {
  const screen = backdropScreenFor(state, options);
  return screen ? BACKDROP_MODES[screen] : null;
}

/** La palette che accompagna un modo: seppia col flashback, verde con il terminale. */
export function paletteForMode(mode, palettes = BACKDROP_PALETTES) {
  if (mode > 1.5) return palettes.console || palettes.shader;
  if (mode > 0.5) return palettes.flashback || palettes.shader;
  return palettes.shader;
}

const clamp01 = (value) => (value < 0 ? 0 : value > 1 ? 1 : value);
const fract = (value) => value - Math.floor(value);
const mix = (from, to, amount) => from + (to - from) * amount;

/** Il rumore del fondale: stesso seno di prima, ora in JavaScript. */
function hash2(x, y) {
  return fract(Math.sin(x * 41 + y * 289) * 43758.5453);
}

function smoothstep(edge0, edge1, value) {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Da '#rrggbb' a tre canali 0..1. Le palette sono chiuse, niente parsing libero. */
function rgbOf(hex) {
  const value = String(hex || '#000000').replace('#', '');
  const whole = parseInt(value.slice(0, 6) || '0', 16) || 0;
  return [
    ((whole >> 16) & 255) / 255,
    ((whole >> 8) & 255) / 255,
    (whole & 255) / 255,
  ];
}

/**
 * Riempe `data` (RGBA a 8 bit, `width * height * 4`) con un fotogramma del
 * fondale. Funzione pura: nessun canvas, nessuna GPU, nessun tempo reale.
 */
export function paintBackdrop(data, {
  time = 0, mode = BACKDROP_MODES.shader, palette = null,
  width = BACKDROP_WIDTH, height = BACKDROP_HEIGHT,
} = {}) {
  if (!data || !width || !height) return data;
  // Senza palette esplicita vale quella del modo: un fotogramma non può
  // nascere con i colori sbagliati per il trattamento che sta disegnando.
  palette = palette || paletteForMode(mode);
  const [sky0r, sky0g, sky0b] = rgbOf(palette.sky0);
  const [sky1r, sky1g, sky1b] = rgbOf(palette.sky1);
  const [hillr, hillg, hillb] = rgbOf(palette.hill);
  const [groundr, groundg, groundb] = rgbOf(palette.ground);
  const [inkr, inkg, inkb] = rgbOf(palette.ink);
  const [accentr, accentg, accentb] = rgbOf(palette.accent);
  const levels = BACKDROP_COLOR_LEVELS - 1;
  const flashback = mode > 0.5 && mode < 1.5;
  const terminal = mode > 1.5;
  const dustTick = Math.floor(time * 6);
  const grainTick = Math.floor(time * 12) * 13;
  const caretOn = fract(time * 1.6) >= 0.5;
  const flicker = 0.93 + 0.07 * Math.sin(time * 8.5);

  // Colonne: le due creste delle colline non dipendono dalla riga.
  const farHill = new Float32Array(width);
  const nearHill = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const ux = (x + 0.5) / width;
    farHill[x] = 0.42 + 0.06 * Math.sin(ux * 6.2831 * 1.5 + time * 0.15);
    nearHill[x] = 0.30 + 0.05 * Math.sin(ux * 6.2831 * 2.3 - time * 0.21);
  }

  // Righe: il cielo a bande piatte e la scanline non dipendono dalla colonna.
  const rowR = new Float32Array(height), rowG = new Float32Array(height), rowB = new Float32Array(height);
  const rowScan = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    const uy = 1 - (y + 0.5) / height;
    const band = Math.floor(uy * BACKDROP_SKY_BANDS);
    const shade = clamp01(band / (BACKDROP_SKY_BANDS - 1));
    let r = mix(sky1r, sky0r, shade), g = mix(sky1g, sky0g, shade), b = mix(sky1b, sky0b, shade);
    // Dither fra due bande: alterna righe di banda pari e dispari, senza sfumare.
    if (fract(band * 0.5) >= 0.5) {
      r = mix(r, sky1r, 0.18); g = mix(g, sky1g, 0.18); b = mix(b, sky1b, 0.18);
    }
    rowR[y] = r; rowG[y] = g; rowB[y] = b;
    // Scanline: una riga su tre più scura. 180 è divisibile per 3, quindi il
    // conto torna identico guardando la tela dall'alto o dal basso.
    rowScan[y] = y % 3 === 0 ? 1 - 0.07 : 1;
  }

  for (let y = 0; y < height; y++) {
    const uy = 1 - (y + 0.5) / height;
    const scan = rowScan[y];
    for (let x = 0; x < width; x++) {
      const ux = (x + 0.5) / width;
      let r = rowR[y], g = rowG[y], b = rowB[y];

      // Colline: sotto la cresta si colora, sopra resta cielo.
      if (uy < farHill[x]) { r = hillr; g = hillg; b = hillb; }
      if (uy < nearHill[x]) { r = groundr; g = groundg; b = groundb; }
      const bandTop = nearHill[x] - 0.06, bandBottom = nearHill[x] - 0.02;
      if (uy >= bandTop && uy < bandBottom) {
        r = mix(r, hillr, 0.35); g = mix(g, hillg, 0.35); b = mix(b, hillb, 0.35);
      }

      // Pulviscolo: pixel sparsi che scorrono lenti, deterministici nel tempo.
      const dust = hash2(x + dustTick, y);
      if (dust >= 0.995 && fract(uy * 3 + time * 0.05) >= 0.4) {
        r = mix(r, accentr, 0.85); g = mix(g, accentg, 0.85); b = mix(b, accentb, 0.85);
      }

      // Flashback: seppia, grana grossa e lampo del proiettore.
      if (flashback) {
        const sepia = r * 0.34 + g * 0.5 + b * 0.16;
        r = mix(r, sepia * 1.14, 0.55);
        g = mix(g, sepia * 0.98, 0.55);
        b = mix(b, sepia * 0.74, 0.55);
        const grain = (hash2(x + grainTick, 7) - 0.5) * 0.1;
        r += grain; g += grain; b += grain;
        r *= flicker; g *= flicker; b *= flicker;
      }

      // Console: fondo scuro, righe che salgono come un terminale.
      if (terminal) {
        r = mix(r, groundr, 0.72); g = mix(g, groundg, 0.72); b = mix(b, groundb, 0.72);
        if (fract(uy * 45 + time * 0.6) >= 0.5) { r += 0.06; g += 0.16; b += 0.08; }
        r = mix(r, accentr, 0.12); g = mix(g, accentg, 0.12); b = mix(b, accentb, 0.12);
        if (caretOn && uy >= 0.82 && fract(ux * 46) >= 0.985) {
          r = mix(r, accentr, 0.8); g = mix(g, accentg, 0.8); b = mix(b, accentb, 0.8);
        }
      }

      // Scanline e vignettatura: chiudono il disegno, non lo riempiono.
      r *= scan; g *= scan; b *= scan;
      const dx = (ux - 0.5), dy = (uy - 0.5) * 1.25;
      const vignette = 1 - smoothstep(0.34, 0.92, Math.sqrt(dx * dx + dy * dy));
      const light = 0.78 + 0.3 * vignette;
      r *= light; g *= light; b *= light;
      r = mix(r, inkr, 0.05); g = mix(g, inkg, 0.05); b = mix(b, inkb, 0.05);

      // Quantizzazione finale: nessun valore intermedio, come su una tavolozza.
      const index = (y * width + x) * 4;
      data[index] = Math.round((Math.round(clamp01(r) * levels) / levels) * 255);
      data[index + 1] = Math.round((Math.round(clamp01(g) * levels) / levels) * 255);
      data[index + 2] = Math.round((Math.round(clamp01(b) * levels) / levels) * 255);
      data[index + 3] = 255;
    }
  }
  return data;
}

/** Fondale animato: un canvas, un buffer di pixel, un orologio a scatti. */
export class Backdrop {
  constructor({ canvas = null, palettes = BACKDROP_PALETTES, createContext = null } = {}) {
    this.canvas = canvas;
    this.palettes = palettes;
    this.createContext = createContext;
    this.context = null;
    this.image = null;
    this.ok = false;
    this.screen = null;
    this.palette = null;
    this.clock = 0;
    this.painted = -1;
    this.frames = 0;
    if (canvas) this.attach(canvas);
  }

  /** Prepara il contesto 2D e il buffer. Idempotente e senza canvas nei test. */
  attach(canvas = this.canvas) {
    if (this.context && !this.ok) this.reset();
    if (this.context || !canvas) return this.ok;
    this.canvas = canvas;
    try {
      const factory = this.createContext || ((target) => target.getContext('2d', { alpha: false }));
      const context = factory(canvas);
      if (!context) { this.context = null; this.ok = false; return this.ok; }
      this.context = context;
      this.image = context.createImageData?.(BACKDROP_WIDTH, BACKDROP_HEIGHT)
        || { data: new Uint8ClampedArray(BACKDROP_WIDTH * BACKDROP_HEIGHT * 4), width: BACKDROP_WIDTH, height: BACKDROP_HEIGHT };
      this.ok = true;
      // Senza pannello aperto non c'è niente da mostrare: si disegna al primo show().
      if (this.screen) this.paint();
    } catch {
      this.context = null;
      this.image = null;
      this.ok = false;
    }
    return this.ok;
  }

  /** Sceglie la palette del pannello. */
  applyPalette(screen) {
    const palette = this.palettes[screen] || this.palettes.shader;
    this.palette = palette || null;
    return this.palette;
  }

  /** Accende il fondale su un pannello. Stesso pannello, nessun lavoro in più. */
  show(screen) {
    if (!screen) return this.hide();
    if (!this.context && !this.attach(this.canvas)) return false;
    if (this.screen === screen) return true;
    this.screen = screen;
    this.applyPalette(screen);
    this.canvas?.classList?.add?.('on');
    // Ogni pannello riparte dal suo istante zero: il flashback non eredita il
    // tempo della console e viceversa.
    this.clock = 0;
    this.painted = -1;
    this.paint();
    return true;
  }

  hide() {
    if (this.screen === null) return false;
    this.screen = null;
    this.canvas?.classList?.remove?.('on');
    return true;
  }

  /** Un passo di tempo, quantizzato: sotto i 12 fps il disegno non cambia. */
  update(dt) {
    // Pannello chiuso o niente canvas: nessun passo, nessun disegno.
    if (!this.screen || !this.ok) return -1;
    const step = Math.min(BACKDROP_MAX_STEP, Math.max(0, Number(dt) || 0));
    this.clock += step;
    return this.paint();
  }

  /** Disegna solo se è cambiato il passo: un fondale fermo non costa frame. */
  paint() {
    if (!this.ok || !this.context || !this.image) return this.painted;
    const stepped = Math.floor(this.clock * BACKDROP_FPS) / BACKDROP_FPS;
    if (stepped === this.painted) return this.painted;
    this.painted = stepped;
    paintBackdrop(this.image.data, {
      time: stepped,
      mode: BACKDROP_MODES[this.screen] ?? BACKDROP_MODES.shader,
      palette: this.palette || this.palettes.shader,
      width: BACKDROP_WIDTH,
      height: BACKDROP_HEIGHT,
    });
    this.context.putImageData?.(this.image, 0, 0);
    this.frames += 1;
    return this.painted;
  }

  reset() {
    this.context = null;
    this.image = null;
    this.ok = false;
    return false;
  }

  dispose() {
    this.reset();
    this.screen = null;
    this.palette = null;
    this.canvas?.classList?.remove?.('on');
    return false;
  }
}
