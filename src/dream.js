// Sogni della zona 0: un solo shader, quattro modi.
//
// Le quattro lezioni sono un campione di stili: cortile pastello, giardino di
// mezzanotte, serra di zucchero, cielo di sogno. Il carattere comune non è
// allucinogeno, è "memoria dell'infanzia": un ricordo non ondeggia e non
// sfrigola, è solo più chiaro, più slavato e più luminoso del presente, con la
// luce che arriva da sopra e i contorni che sbavano appena, come in una foto
// stampata male e ricordata meglio di com'era.
//
// Per questo qui non c'è nessuna distorsione geometrica: niente onde nei
// vertici, niente lente, niente pulviscolo. Tutto avviene nel framebuffer del
// post, dove l'immagine è già un rettangolo: alone morbido, neri alzati,
// contrasto basso, velo di crema, sole fuori fuoco, grana impercettibile. Il
// vertex shader dei materiali resta quello della PS1, senza agganci extra.
//
// L'effetto resta spento a intensità zero, cioè in tutte le tappe fuori dalla
// zona 0: un solo `if` in testa a `dreamLook`, nessun ramo di codice nel gioco.
//
// Il modulo non tocca il DOM e non crea renderer: costruisce uniform e stringhe
// GLSL, quindi i test possono leggerli senza una GPU.

import * as THREE from 'three';

const clamp = (value, min, max, fallback = 0) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

/** Quanto sogno c'è a schermo: 0 spento, 1 acceso pieno. */
export function clampDreamAmount(value) {
  return clamp(value, 0, 1, 0);
}

/** Il modo decide le differenze fra i quattro stili: 0, 1, 2, 3. */
export function clampDreamMode(value) {
  return Math.round(clamp(value, 0, 3, 0));
}

/** Quanta luce: 0 immagine piatta, 1,5 ricordo esposto a lungo. */
export function clampDreamGlow(value) {
  return clamp(value, 0, 1.5, 0);
}

export const dreamUniforms = {
  uDreamAmount: { value: 0 },
  uDreamTime: { value: 0 },
  uDreamMode: { value: 0 },
  uDreamGlow: { value: 0 },
  uDreamTint: { value: new THREE.Vector3(1, 1, 1) },
};

const channels = (color) => {
  const hex = clamp(color, 0, 0xffffff, 0xffffff);
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
};

/**
 * Accende il sogno di uno stile (`{ mode, amount, glow, tint }`) o lo spegne
 * del tutto passando `null`. Restituisce quello che è stato applicato, così il
 * chiamante non deve fidarsi dei propri dati.
 */
export function setDreamStyle(style = null) {
  if (!style) {
    dreamUniforms.uDreamAmount.value = 0;
    dreamUniforms.uDreamGlow.value = 0;
    dreamUniforms.uDreamMode.value = 0;
    return { mode: 0, amount: 0, glow: 0 };
  }
  const amount = clampDreamAmount(style.amount);
  const glow = clampDreamGlow(style.glow);
  const mode = clampDreamMode(style.mode);
  dreamUniforms.uDreamAmount.value = amount;
  dreamUniforms.uDreamGlow.value = glow;
  dreamUniforms.uDreamMode.value = mode;
  const tint = channels(style.tint);
  dreamUniforms.uDreamTint.value.set(tint[0], tint[1], tint[2]);
  return { mode, amount, glow };
}

/** Orologio del sogno: uno solo, per il respiro del sole. */
export function setDreamTime(seconds = 0) {
  const time = Number.isFinite(Number(seconds)) ? Math.max(0, Number(seconds)) : 0;
  dreamUniforms.uDreamTime.value = time;
  return time;
}

/**
 * Funzioni GLSL del sogno, inserite nel framebuffer del post.
 *
 * Regole che tengono il codice modesto: niente cicli, niente texture extra,
 * quattro campioni fissi per l'alone, e tutto spento con un `if` in testa, così
 * fuori dalla zona 0 il costo è una comparazione.
 */
export const DREAM_FRAGMENT = `
uniform float uDreamAmount;
uniform float uDreamTime;
uniform float uDreamMode;
uniform float uDreamGlow;
uniform vec3 uDreamTint;

vec3 dreamTexel(vec2 uv) {
  return texture2D(tDiffuse, clamp(uv, vec2(0.0), vec2(1.0))).rgb;
}

// Un granello deterministico: la stessa posizione dà sempre lo stesso valore,
// così la grana resta ferma come quella di una pellicola e non frigge.
float dreamGrain(vec2 uv) {
  vec2 cell = floor(uv * uRetroResolution * 0.55);
  return fract(sin(dot(cell + floor(uDreamTime * 1.7), vec2(12.9898, 78.233))) * 43758.5453);
}

vec3 dreamLook(vec2 uv) {
  if (uDreamAmount <= 0.001) {
    return texture2D(tDiffuse, uv).rgb;
  }
  float amount = uDreamAmount;
  // Nessuno spostamento, nessuna lente: si legge il pixel esatto.
  vec3 color = dreamTexel(uv);
  // Alone: quattro campioni presi al massimo col centro, non sommati. La luce
  // sbava fra i pixel invece di accendere puntini.
  vec3 halo = (dreamTexel(uv + vec2(0.010, 0.0))
    + dreamTexel(uv - vec2(0.010, 0.0))
    + dreamTexel(uv + vec2(0.0, 0.012))
    + dreamTexel(uv - vec2(0.0, 0.012))) * 0.25;
  color = mix(color, max(color, halo * 1.15), 0.40 * amount * uDreamGlow);
  // Ricordo: neri alzati, contrasto basso, colore che si slava verso il grigio.
  color = mix(color, color * 0.82 + 0.16, amount);
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(vec3(luma), color, 1.0 - 0.22 * amount);
  // Velo di crema: la tinta della lezione entra solo per un terzo.
  vec3 veil = mix(vec3(1.0, 0.96, 0.88), uDreamTint, 0.35);
  color = mix(color, veil, 0.14 * amount + 0.05 * amount * uDreamGlow);
  // Sole fuori fuoco in alto: a destra nelle prime due lezioni, a sinistra nelle
  // altre. Respira piano, ma non si muove.
  vec2 sunPos = vec2(mix(0.86, 0.16, step(1.5, uDreamMode)), 0.88);
  float sunPulse = 0.85 + 0.15 * sin(uDreamTime * 0.35);
  float sun = exp(-distance(uv, sunPos) * 5.5) * sunPulse;
  color += vec3(1.0, 0.95, 0.82) * sun * 0.16 * amount * uDreamGlow;
  // Luce dall'alto: il cielo schiarisce senza diventare un riflesso.
  color += vec3(0.09, 0.08, 0.06) * amount * smoothstep(0.55, 1.0, uv.y);
  // Esposizione: si alza, non si abbassa.
  color = pow(max(color, vec3(0.0)), vec3(0.90));
  // Grana finissima, due per cento al massimo.
  color += (dreamGrain(uv) - 0.5) * 0.02 * amount;
  // Vignetta quasi assente: il ricordo non ha bordi neri.
  vec2 centered = uv - 0.5;
  color *= 1.0 - 0.10 * dot(centered, centered) * amount;
  return clamp(color, vec3(0.0), vec3(1.0));
}
`;
