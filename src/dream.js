// Sogni della zona 0: un solo shader, quattro modi.
//
// Le quattro lezioni sono un campione di stili: cortile pastello, giardino di
// mezzanotte, serra di zucchero, cielo di sogno. Il carattere comune non è
// allucinogeno, è "memoria morbida": un ricordo non ondeggia e non sfrigola, ha
// la luce larga, i contorni appena sfocati e una tavolozza calda da illustrazione
// per bambini.
//
// La versione fino alla 0.38.0 stendeva un velo: alzava i neri fino a 0,16,
// comprimeva tutto con `color * 0.82 + 0.16` e mescolava un terzo di crema sopra
// l'immagine. Il risultato era piatto, cioè opaco: la scena sembrava guardata
// attraverso un vetro smerigliato e i colori delle quattro lezioni sparivano
// sotto lo stesso grigio. Qui il velo non c'è più. Il ricordo si costruisce in
// cinque passaggi, tutti nel framebuffer del post e tutti spenti a intensità
// zero:
//   - fuoco morbido: quattro campioni in croce, mescolati al pixel netto per un
//     quinto, così i contorni perdono un pelo senza diventare una sfocatura;
//   - bilanciamento caldo: moltiplicazione verso l'ambra, con la tinta della
//     lezione dentro per un terzo e la notte che riequilibra verso il neutro;
//   - ombre alzate solo dove sono ombre (`1 - smoothstep(0, 0.62, luma)`), quindi
//     i neri si aprono e le zone chiare restano chiare;
//   - luce che sbava: il campione morbido si somma alle zone luminose, cioè le
//     finestre controluce e il cielo, non a tutto lo schermo;
//   - contrasto dolce e sole fuori fuoco in un angolo, con la grana all'uno e
//     mezzo per cento e una vignetta quasi assente.
//
// Nessuna distorsione geometrica: il vertex shader dei materiali resta quello
// della PS1, con il solo snap alla griglia di rasterizzazione. L'effetto resta
// spento a intensità zero, cioè in tutte le tappe fuori dalla zona 0: un solo
// `if` in testa a `dreamLook`, nessun ramo di codice nel gioco.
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
 * Regole che tengono il codice modesto: niente cicli, nessuna texture in più,
 * quattro campioni fissi per il fuoco morbido (più il pixel netto), il sole
 * calcolato a mano e tutto spento con un `if` in testa, così fuori dalla zona 0
 * il costo è una comparazione.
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

// Fuoco morbido: quattro campioni in croce, presi come media. Non è una
// gaussiana, è la sfocatura che basta a togliere il filo ai contorni.
vec3 dreamSoft(vec2 uv, float spread) {
  return (dreamTexel(uv + vec2(spread, 0.0))
    + dreamTexel(uv - vec2(spread, 0.0))
    + dreamTexel(uv + vec2(0.0, spread * 1.2))
    + dreamTexel(uv - vec2(0.0, spread * 1.2))) * 0.25;
}

vec3 dreamLook(vec2 uv) {
  if (uDreamAmount <= 0.001) {
    return texture2D(tDiffuse, uv).rgb;
  }
  float amount = uDreamAmount;
  float glow = uDreamGlow;
  // Il modo della lezione: 0 cortile, 1 giardino, 2 serra, 3 cielo.
  float night = step(0.5, uDreamMode) * (1.0 - step(1.5, uDreamMode));
  float sugar = step(1.5, uDreamMode) * (1.0 - step(2.5, uDreamMode));
  float sky = step(2.5, uDreamMode);

  // Fuoco morbido: la serra di zucchero è la più sfocata, il cielo il più nitido.
  vec3 sharp = dreamTexel(uv);
  vec3 soft = dreamSoft(uv, 0.006 + 0.004 * sugar);
  vec3 color = mix(sharp, soft, 0.20 * amount + 0.10 * sugar * amount);

  // Bilanciamento caldo: ambra da fine giornata, con la tinta della lezione
  // dentro per un terzo. La notte riequilibra verso il neutro, il cielo verso
  // il violetto che si porta dietro la sua tinta.
  vec3 warm = mix(vec3(1.06, 1.00, 0.92), uDreamTint, 0.30);
  warm = mix(warm, vec3(1.00, 1.00, 1.00), 0.42 * night);
  warm = mix(warm, vec3(1.02, 1.00, 1.10), 0.35 * sky);
  color *= mix(vec3(1.0), warm, amount);

  // Ombre alzate solo dove sono ombre: i neri si aprono, le zone chiare restano
  // chiare. È questo che sostituisce il vecchio nero schiacciato a 0,16.
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  float shade = 1.0 - smoothstep(0.0, 0.62, luma);
  vec3 shadeLift = mix(vec3(0.10, 0.09, 0.07), vec3(0.05, 0.06, 0.11), night);
  color += shadeLift * shade * amount * (0.70 + 0.30 * glow);

  // Luce diffusa: solo i pixel già luminosi sommano il campione morbido, quindi
  // il cielo e le finestre controluce sbavano e il resto resta com'è.
  float bright = smoothstep(0.58, 1.0, luma);
  color += soft * vec3(1.02, 0.98, 0.90) * bright * 0.16 * amount * glow;

  // Contrasto dolce, applicato dopo la luce: sotto l'uno la curva alza i medi.
  color = mix(color, pow(max(color, vec3(0.0)), vec3(0.94)), amount);

  // Sole fuori fuoco in un angolo: a destra nelle prime due lezioni, a sinistra
  // nella serra e nel cielo, dove è più largo. Respira piano, non si muove.
  vec2 sunPos = vec2(mix(0.86, 0.16, step(1.5, uDreamMode)), 0.88);
  float sunPulse = 0.90 + 0.10 * sin(uDreamTime * 0.32);
  float sun = exp(-distance(uv, sunPos) * 6.0) * sunPulse;
  color += mix(vec3(1.00, 0.94, 0.80), uDreamTint, 0.35) * sun * (0.10 + 0.05 * sky) * amount * glow;

  // Grana di pellicola, all'uno e mezzo per cento: si sente solo in movimento.
  color += (dreamGrain(uv) - 0.5) * 0.015 * amount;

  // Vignetta quasi assente: il ricordo non ha bordi neri.
  vec2 centered = uv - 0.5;
  color *= 1.0 - 0.07 * dot(centered, centered) * amount;
  // Spalla morbida sui chiari: sopra 0,86 la curva si piega invece di bruciare,
  // così il cielo delle quattro lezioni non diventa una macchia bianca.
  color -= max(color - vec3(0.86), vec3(0.0)) * 0.55;
  return clamp(color, vec3(0.0), vec3(1.0));
}
`;
