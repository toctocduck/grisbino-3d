// Visualizer dell'OST: uno schermo PSX da 320x180 che disegna lo spettro vero
// della musica che sta suonando.
//
// La parte grafica è separata dalla matematica apposta: le funzioni `vis*`
// prendono numeri e tornano numeri, quindi in Node si provano senza canvas. La
// risoluzione interna è fissa e piccola (320x180, la stessa del palco dei
// menu): il CSS la ingrandisce con `image-rendering: pixelated`, e i pixel
// grossi fanno il resto. Nessun filtro, nessuna sfumatura morbida: bande piatte
// e palette chiusa, come un chip video di fine anni Novanta.
//
// Se lo spettro non arriva (motore audio non pronto, contesto sospeso) il
// disegno resta vivo ma piatto: barre a zero e segnale assente, non barre
// finte che fingono una musica che non c'è.

export const OST_VIS_WIDTH = 320;
export const OST_VIS_HEIGHT = 180;
export const OST_VIS_BARS = 24;

/** Palette del chip: sette gradini, dal fondo dell'ombra al bianco caldo. */
export const VIS_PALETTE = [
  '#0b0710', '#141c34', '#1f3663', '#2f5aa8',
  '#3f8ad8', '#57d6e8', '#ffd23a', '#fff8dc',
];

/** Altezza massima delle barre in pixel, sopra la griglia del pavimento. */
export const VIS_FLOOR_PX = 42;
export const VIS_TOP_PX = 14;

const clamp01 = (value) => (value < 0 ? 0 : value > 1 ? 1 : value);
const finite = (value, fallback = 0) => (Number.isFinite(value) ? value : fallback);

/**
 * Spettro → altezze delle barre, da 0 a 1.
 *
 * I bin di una FFT non sono lineari: i bassi occupano mezzo spettro e gli acuti
 * poche righe. Le barre si prendono quindi con passi che crescono, partendo dal
 * basso, così la musica non si schiaccia tutta a sinistra. Un ingresso vuoto o
 * rotto dà zeri, mai NaN.
 */
export function visBars(spectrum, count = OST_VIS_BARS) {
  const bars = new Float32Array(Math.max(1, Math.trunc(count)));
  const source = spectrum && typeof spectrum.length === 'number' ? spectrum : null;
  if (!source || source.length === 0) return bars;
  const total = source.length;
  const growth = Math.pow(total, 1 / bars.length);
  let start = 0;
  for (let i = 0; i < bars.length; i += 1) {
    const width = Math.max(1, Math.round(Math.pow(growth, i + 1) - Math.pow(growth, i)));
    const from = Math.min(total - 1, Math.round(start));
    const to = Math.min(total, from + width);
    let sum = 0;
    let peak = 0;
    for (let k = from; k < to; k += 1) {
      const value = clamp01(finite(source[k]));
      sum += value;
      if (value > peak) peak = value;
    }
    // Metà media e metà picco: la media tiene il corpo, il picco non perde i
    // colpi di cassa che durano un fotogramma.
    bars[i] = clamp01((sum / Math.max(1, to - from)) * 0.55 + peak * 0.45);
    start = to;
  }
  return bars;
}

/**
 * Le cime che scendono: salgono subito col segnale e poi cadono piano, come i
 * peak meter dei lettori di allora. `decay` è la frazione persa per fotogramma.
 */
export function visPeaks(bars, peaks, decay = 0.06) {
  const next = new Float32Array(bars.length);
  const fall = clamp01(finite(decay, 0.06));
  for (let i = 0; i < bars.length; i += 1) {
    const previous = peaks && peaks[i] !== undefined ? clamp01(finite(peaks[i])) : 0;
    const value = clamp01(finite(bars[i]));
    next[i] = Math.max(value, previous - fall);
  }
  return next;
}

/** Gradino della palette per un'altezza 0..1: il fondo non si illumina. */
export function visColorIndex(level = 0) {
  const steps = VIS_PALETTE.length;
  const value = clamp01(finite(level));
  return Math.min(steps - 1, 2 + Math.round(value * (steps - 3)));
}

/** Le righe della scansione: una ogni `step`, con lo spessore in pixel. */
export function visScanlines(height = OST_VIS_HEIGHT, step = 3, thickness = 1) {
  const rows = [];
  const safeStep = Math.max(2, Math.trunc(step));
  const thick = Math.max(1, Math.trunc(thickness));
  for (let y = 0; y < height; y += safeStep) {
    for (let t = 0; t < thick && y + t < height; t += 1) rows.push(y + t);
  }
  return rows;
}

/** Geometria delle barre: larghezza, passo e centro, in pixel interi. */
export function visBarGeometry(count = OST_VIS_BARS, width = OST_VIS_WIDTH, gap = 2) {
  const bars = Math.max(1, Math.trunc(count));
  const usable = Math.max(bars, width - bars * Math.max(1, gap));
  const barWidth = Math.max(2, Math.floor(usable / bars));
  const step = barWidth + Math.max(1, gap);
  const total = step * bars;
  return { barWidth, step, left: Math.floor((width - total) / 2), bars };
}

/**
 * Il disegno vero. `draw` prende lo spettro già normalizzato in 0..1 (lo
 * prepara `visBars`) e non tocca l'audio: chi chiama decide da dove arriva.
 */
export function createOstVisualizer(canvas) {
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  canvas.width = OST_VIS_WIDTH;
  canvas.height = OST_VIS_HEIGHT;
  const geometry = visBarGeometry();
  const scanlines = visScanlines();
  let peaks = new Float32Array(geometry.bars);
  let gridPhase = 0;

  function paintBands() {
    // Tre bande piatte invece di una sfumatura: è quello che sapeva fare il chip.
    ctx.fillStyle = VIS_PALETTE[0];
    ctx.fillRect(0, 0, OST_VIS_WIDTH, OST_VIS_HEIGHT);
    ctx.fillStyle = VIS_PALETTE[1];
    ctx.fillRect(0, 26, OST_VIS_WIDTH, 62);
    ctx.fillStyle = VIS_PALETTE[2];
    ctx.fillRect(0, OST_VIS_HEIGHT - 40, OST_VIS_WIDTH, 40);
  }

  function paintGrid() {
    const horizon = OST_VIS_HEIGHT - VIS_FLOOR_PX;
    ctx.fillStyle = VIS_PALETTE[1];
    ctx.fillRect(0, horizon, OST_VIS_WIDTH, VIS_FLOOR_PX);
    ctx.fillStyle = VIS_PALETTE[3];
    ctx.fillRect(0, horizon, OST_VIS_WIDTH, 1);
    // Righe del pavimento che scorrono verso lo spettatore.
    for (let i = 0; i < 6; i += 1) {
      const t = ((i + gridPhase) % 6) / 6;
      const y = Math.round(horizon + VIS_FLOOR_PX * t * t);
      ctx.fillRect(0, y, OST_VIS_WIDTH, 1);
    }
    // Prospettiva: quattro linee che convergono al centro dell'orizzonte.
    ctx.fillStyle = VIS_PALETTE[2];
    for (let i = -3; i <= 3; i += 1) {
      const x = Math.round(OST_VIS_WIDTH / 2 + i * 34);
      ctx.beginPath();
      ctx.moveTo(x, OST_VIS_HEIGHT);
      ctx.lineTo(Math.round(OST_VIS_WIDTH / 2 + i * 6), horizon);
      ctx.lineWidth = 1;
      ctx.strokeStyle = VIS_PALETTE[2];
      ctx.stroke();
    }
  }

  function paintBars(requested, nextPeaks) {
    const top = VIS_TOP_PX;
    const bottom = OST_VIS_HEIGHT - VIS_FLOOR_PX;
    const span = bottom - top;
    for (let i = 0; i < geometry.bars; i += 1) {
      const x = geometry.left + i * geometry.step;
      const level = clamp01(requested[i]);
      const height = Math.max(2, Math.round(level * span));
      const color = VIS_PALETTE[visColorIndex(level)];
      // Corpo della barra a blocchi da 3 pixel: si vede la scaletta.
      for (let y = 0; y < height; y += 3) {
        const block = Math.min(3, height - y);
        ctx.fillStyle = color;
        ctx.fillRect(x, bottom - y - block, geometry.barWidth, block);
      }
      // Cima che cade piano.
      const peak = clamp01(nextPeaks[i]);
      if (peak > 0.02) {
        const py = bottom - Math.round(peak * span);
        ctx.fillStyle = VIS_PALETTE[VIS_PALETTE.length - 1];
        ctx.fillRect(x, py - 2, geometry.barWidth, 2);
      }
    }
  }

  function paintScanlines() {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = VIS_PALETTE[0];
    for (const y of scanlines) ctx.fillRect(0, y, OST_VIS_WIDTH, 1);
    ctx.globalAlpha = 1;
  }

  function paintFrame(playing) {
    // Cornice da cabinato: due pixel netti, nessun angolo arrotondato.
    ctx.fillStyle = playing ? VIS_PALETTE[6] : VIS_PALETTE[3];
    ctx.fillRect(0, 0, OST_VIS_WIDTH, 2);
    ctx.fillRect(0, OST_VIS_HEIGHT - 2, OST_VIS_WIDTH, 2);
    ctx.fillRect(0, 0, 2, OST_VIS_HEIGHT);
    ctx.fillRect(OST_VIS_WIDTH - 2, 0, 2, OST_VIS_HEIGHT);
  }

  function draw({ spectrum = null, playing = false, dt = 1 / 60 } = {}) {
    const bars = visBars(spectrum, geometry.bars);
    peaks = visPeaks(bars, peaks, playing ? 0.05 : 0.2);
    gridPhase = (gridPhase + (playing ? dt * 1.6 : dt * 0.4)) % 6;
    paintBands();
    paintGrid();
    paintBars(bars, peaks);
    paintScanlines();
    paintFrame(playing);
    return bars;
  }

  return {
    draw,
    geometry,
    /** Solo per i test: lo stato interno che non sta nel canvas. */
    state: () => ({ peaks: Array.from(peaks), gridPhase }),
    reset() { peaks = new Float32Array(geometry.bars); gridPhase = 0; },
  };
}
