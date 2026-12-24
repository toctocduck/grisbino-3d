// Zona 7, il filtro bianco e nero.
//
// Le indagini di Stefano sono l'unica zona che non si gioca con Grisbino e
// l'unica che si guarda come un film del 1947: tutto il colore sparisce, la
// pioggia resta (src/world.js), la luce si alza perché il grigio non è il buio.
//
// Il modulo è il fratello minore di `dream.js`, e ne segue le regole: nessun
// DOM, nessun renderer, solo uniform e stringhe GLSL, così i test leggono il
// comportamento senza una GPU. Il frammento del post (src/retro.js) monta
// `noirGrade` dopo la conversione in sRGB, perché il contrasto si misura sui
// valori che si vedono, non su quelli lineari in cui la scena è calcolata.
//
// Perché non è un semplice `dot(color, vec3(0.2126, 0.7152, 0.0722))`: la zona
// ha una tavolozza scura, e il grigio puro la schiaccerebbe in una lastra nera.
// Il filtro fa cinque cose, in ordine:
//   - esposizione: `pow(luma, 1 / exposure)` apre i mezzi toni scuri (a 1,25 la
//     luminanza 0,25 diventa 0,33). Non tocca il nero né il bianco;
//   - curva a S: `smoothstep(0.02, 0.98, luma)` mescolata con il valore lineare
//     per `contrast`. A 0,52 i mezzi toni si separano senza murare gli estremi:
//     il prato grigio resta leggibile e il fianco dell'isola resta più scuro;
//   - pioggia sull'obiettivo: righe verticali sfocate, semitrasparenti, mosse da
//     un orologio lento. È un dettaglio da un quinto dell'intensità: si vede
//     sulla telecamera, non sui personaggi;
//   - grana: due valori fissi per pixel, cambiati ventiquattro volte al secondo,
//     come la pellicola spinta dell'epoca;
//   - vignetta: chiude gli angoli e lascia il centro com'è, che è quello che
//     serve per tenere l'occhio su chi si muove.
//
// Tutto è spento a intensità zero: fuori dalla zona 7 il costo è una
// comparazione in testa alla funzione, e nessun ramo del gioco cambia.
//
// Il modulo non importa three: sono uniform e stringhe, e i test lo leggono
// senza una GPU né un renderer.

const clamp = (value, min, max, fallback = 0) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

/** Quanto filtro c'è a schermo: 0 spento, 1 bianco e nero pieno. */
export function clampNoirAmount(value) {
  return clamp(value, 0, 1, 0);
}

/** Quanto si aprono i mezzi toni: 0,5 chiude, 1,8 schiarisce da fotografia. */
export function clampNoirExposure(value) {
  return clamp(value, 0.5, 1.8, 1);
}

/** Quanta curva a S: 0 lineare, 1 staccata come un manifesto. */
export function clampNoirContrast(value) {
  return clamp(value, 0, 1, 0);
}

/** Grana della pellicola, in luminanza: oltre 0,08 diventa neve. */
export function clampNoirGrain(value) {
  return clamp(value, 0, 0.08, 0);
}

/** Vignetta: 0 nessuna, 0,7 angoli chiusi. */
export function clampNoirVignette(value) {
  return clamp(value, 0, 0.7, 0);
}

/** Pioggia sull'obiettivo: 0 asciutto, 1 diluvio. */
export function clampNoirRain(value) {
  return clamp(value, 0, 1, 0);
}

/**
 * Il filtro della zona 7. Sono valori pensati insieme alla tavolozza grigia di
 * `src/levels.js`: cambiare uno senza l'altra vuol dire ritarare il contrasto a
 * occhio, e i test di luminanza (`test-noir-look.mjs`) non lo perdonano.
 */
export const NOIR_ZONE = Object.freeze({
  amount: 1,
  exposure: 1.25,
  contrast: 0.52,
  grain: 0.022,
  vignette: 0.28,
  rain: 0.2,
});

export const noirUniforms = {
  uNoirAmount: { value: 0 },
  uNoirTime: { value: 0 },
  uNoirExposure: { value: 1 },
  uNoirContrast: { value: 0 },
  uNoirGrain: { value: 0 },
  uNoirVignette: { value: 0 },
  uNoirRain: { value: 0 },
};

/**
 * Luminanza di un colore esadecimale, con i pesi della percezione (Rec. 709).
 * Serve al filtro e ai test: la tavolozza della zona si sceglie su questo
 * numero, non sulla tinta, perché la tinta il filtro la cancella.
 * @param {number} hex colore 0xRRGGBB
 * @returns {number} luminanza in [0, 1]
 */
export function lumaOf(hex) {
  const value = clamp(hex, 0, 0xffffff, 0);
  const r = ((value >> 16) & 255) / 255;
  const g = ((value >> 8) & 255) / 255;
  const b = (value & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Quello che il filtro fa a una luminanza, senza GPU: la stessa formula dello
 * shader, così i test possono dire se un grigio resta leggibile accanto a un
 * altro. Restituisce il valore dopo esposizione, curva e vignetta al centro.
 * @param {number} luma luminanza di partenza in [0, 1]
 * @param {{exposure?:number, contrast?:number}} [style]
 * @returns {number} luminanza in uscita in [0, 1]
 */
export function gradeLuma(luma, style = {}) {
  const exposure = clampNoirExposure(style.exposure ?? NOIR_ZONE.exposure);
  const contrast = clampNoirContrast(style.contrast ?? NOIR_ZONE.contrast);
  const open = Math.pow(clamp(luma, 0, 1, 0), 1 / exposure);
  const t = Math.min(1, Math.max(0, (open - 0.02) / 0.96));
  const shaped = t * t * (3 - 2 * t);
  return open + (shaped - open) * contrast;
}

/**
 * Accende il filtro di uno stile (`{ amount, exposure, contrast, grain,
 * vignette, rain }`) o lo spegne passando `null`. Restituisce lo stile davvero
 * applicato, così chi chiama non deve fidarsi dei propri dati.
 */
export function setNoirStyle(style = null) {
  if (!style || clampNoirAmount(style.amount) <= 0) {
    noirUniforms.uNoirAmount.value = 0;
    noirUniforms.uNoirExposure.value = 1;
    noirUniforms.uNoirContrast.value = 0;
    noirUniforms.uNoirGrain.value = 0;
    noirUniforms.uNoirVignette.value = 0;
    noirUniforms.uNoirRain.value = 0;
    return { amount: 0, exposure: 1, contrast: 0, grain: 0, vignette: 0, rain: 0 };
  }
  const applied = {
    amount: clampNoirAmount(style.amount),
    exposure: clampNoirExposure(style.exposure ?? NOIR_ZONE.exposure),
    contrast: clampNoirContrast(style.contrast ?? NOIR_ZONE.contrast),
    grain: clampNoirGrain(style.grain ?? NOIR_ZONE.grain),
    vignette: clampNoirVignette(style.vignette ?? NOIR_ZONE.vignette),
    rain: clampNoirRain(style.rain ?? NOIR_ZONE.rain),
  };
  noirUniforms.uNoirAmount.value = applied.amount;
  noirUniforms.uNoirExposure.value = applied.exposure;
  noirUniforms.uNoirContrast.value = applied.contrast;
  noirUniforms.uNoirGrain.value = applied.grain;
  noirUniforms.uNoirVignette.value = applied.vignette;
  noirUniforms.uNoirRain.value = applied.rain;
  return applied;
}

/** Orologio del filtro: uno solo, per la pioggia sull'obiettivo e la grana. */
export function setNoirTime(seconds = 0) {
  const time = Number.isFinite(Number(seconds)) ? Math.max(0, Number(seconds)) : 0;
  noirUniforms.uNoirTime.value = time;
  return time;
}

/**
 * Funzioni GLSL del filtro, inserite nel frammento del post.
 *
 * Il frammento è breve apposta: quattro campioni di texture non servono, qui
 * non c'è sfocatura. `uRetroResolution` arriva dal post e serve alla grana, che
 * deve essere di un pixel dello schermo interno, non di un pixel del monitor.
 */
export const NOIR_FRAGMENT = `
uniform float uNoirAmount;
uniform float uNoirTime;
uniform float uNoirExposure;
uniform float uNoirContrast;
uniform float uNoirGrain;
uniform float uNoirVignette;
uniform float uNoirRain;

float noirLuma(vec3 color) {
  return dot(color, vec3(0.2126, 0.7152, 0.0722));
}

// Rumore deterministico: la stessa cella dà sempre lo stesso numero.
float noirHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Pioggia sull'obiettivo: colonne fisse, gocce che scendono a velocità diverse.
float noirRainLines(vec2 uv) {
  float column = floor(uv.x * 54.0);
  float offset = noirHash(vec2(column, 3.0));
  float phase = fract(uv.y * 1.7 + uNoirTime * (0.85 + offset * 0.6) + offset);
  float streak = smoothstep(0.42, 0.92, phase) - smoothstep(0.94, 1.0, phase);
  float present = step(0.55, noirHash(vec2(column, 11.0)));
  return streak * present;
}

vec3 noirGrade(vec3 color, vec2 uv) {
  if (uNoirAmount < 0.001) return color;
  float luma = noirLuma(color);
  // esposizione: apre i mezzi toni, lascia stare gli estremi
  luma = pow(clamp(luma, 0.0, 1.0), 1.0 / max(0.5, uNoirExposure));
  // curva a S: separa i grigi senza murare il nero e il bianco
  luma = mix(luma, smoothstep(0.02, 0.98, luma), uNoirContrast);
  // pioggia sulla lente: chiara, mai sopra il bianco
  luma = clamp(luma + noirRainLines(uv) * uNoirRain * 0.18, 0.0, 1.0);
  // grana: un pixel, un valore, ventiquattro volte al secondo
  float grain = noirHash(floor(uv * uRetroResolution) + floor(uNoirTime * 24.0)) - 0.5;
  luma = clamp(luma + grain * uNoirGrain, 0.0, 1.0);
  // vignetta: gli angoli si chiudono, il centro resta com'è
  luma *= 1.0 - uNoirVignette * smoothstep(0.3, 0.95, distance(uv, vec2(0.5)));
  return mix(color, vec3(luma), uNoirAmount);
}
`;

/** Uniform pronto per un materiale three: comodo nei test e nei pannelli. */
export function noirUniformList() {
  return { ...noirUniforms };
}

/** Il filtro acceso da un livello (`level.noir`) o spento. */
export function applyNoirMood(def) {
  return setNoirStyle(def?.noir || null);
}
