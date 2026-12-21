// Sogni della zona 0: un solo shader, quattro modi.
//
// Le quattro lezioni sono un campione di stili: cortile pastello, giardino di
// mezzanotte, serra di zucchero, cielo di sogno. Cambiare solo i colori però non
// basta a farle sembrare sogni, quindi qui c'è un secondo effetto a schermo
// intero, sopra il render del gioco e sotto la quantizzazione retro: l'immagine
// respira, si incurva ai bordi, prende un alone e un pulviscolo.
//
// Due pezzi distinti, perché agiscono in punti diversi della pipeline:
//
// 1. `DREAM_FRAGMENT` sta nel framebuffer del post, dove l'immagine è già un
//    rettangolo: lente, onde, alone, tinta e pulviscolo.
// 2. `DREAM_WAVE_VERTEX` entra nel vertex shader di ogni materiale (lo stesso
//    aggancio del vertex snap) e fa oscillare la geometria di pochi pixel: è
//    quello che rende "sogno" anche il mondo e non solo il colore.
//
// Ambedue restano spenti a intensità zero, cioè in tutte le tappe fuori dalla
// zona 0: un solo uniform condiviso, nessun ramo di codice nel gioco.
//
// Il modulo non tocca il DOM e non crea renderer: costruisce uniform e stringhe
// GLSL, quindi i test possono leggerli senza una GPU.

import * as THREE from 'three';

/** Massimo spostamento dei vertici, in unità di schermo (NDC). */
export const DREAM_WAVE_MAX = 0.03;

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

/** Lente e onde: 0 immagine dritta, 2,5 molto distorta. */
export function clampDreamWave(value) {
  return clamp(value, 0, 2.5, 0);
}

export const dreamUniforms = {
  uDreamAmount: { value: 0 },
  uDreamTime: { value: 0 },
  uDreamMode: { value: 0 },
  uDreamWave: { value: 0 },
  uDreamTint: { value: new THREE.Vector3(1, 1, 1) },
};

export const dreamWaveUniforms = {
  uDreamWaveAmp: { value: 0 },
  uDreamWaveTime: { value: 0 },
};

const channels = (color) => {
  const hex = clamp(color, 0, 0xffffff, 0xffffff);
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
};

/**
 * Accende il sogno di uno stile (`{ mode, amount, wave, tint }`) o lo spegne
 * del tutto passando `null`. Restituisce quello che è stato applicato, così il
 * chiamante non deve fidarsi dei propri dati.
 */
export function setDreamStyle(style = null) {
  if (!style) {
    dreamUniforms.uDreamAmount.value = 0;
    dreamUniforms.uDreamWave.value = 0;
    dreamUniforms.uDreamMode.value = 0;
    dreamWaveUniforms.uDreamWaveAmp.value = 0;
    return { mode: 0, amount: 0, wave: 0 };
  }
  const amount = clampDreamAmount(style.amount);
  const wave = clampDreamWave(style.wave);
  const mode = clampDreamMode(style.mode);
  dreamUniforms.uDreamAmount.value = amount;
  dreamUniforms.uDreamWave.value = wave;
  dreamUniforms.uDreamMode.value = mode;
  const tint = channels(style.tint);
  dreamUniforms.uDreamTint.value.set(tint[0], tint[1], tint[2]);
  // L'onda dei vertici cresce con la lente: due modi di dire la stessa misura.
  dreamWaveUniforms.uDreamWaveAmp.value = amount > 0 ? wave * DREAM_WAVE_MAX : 0;
  return { mode, amount, wave };
}

/** Orologio del sogno: uno solo per shader a schermo intero e vertici. */
export function setDreamTime(seconds = 0) {
  const time = Number.isFinite(Number(seconds)) ? Math.max(0, Number(seconds)) : 0;
  dreamUniforms.uDreamTime.value = time;
  dreamWaveUniforms.uDreamWaveTime.value = time;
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
uniform float uDreamWave;
uniform vec3 uDreamTint;

vec3 dreamTexel(vec2 uv) {
  return texture2D(tDiffuse, clamp(uv, vec2(0.0), vec2(1.0))).rgb;
}

// Un granello deterministico: la stessa posizione dà sempre lo stesso valore,
// altrimenti il pulviscolo sembra rumore televisivo invece di lucciole.
float dreamGrain(vec2 uv) {
  vec2 cell = floor(uv * uRetroResolution * 0.55);
  return fract(sin(dot(cell + floor(uDreamTime * 1.7), vec2(12.9898, 78.233))) * 43758.5453);
}

vec3 dreamLook(vec2 uv) {
  if (uDreamAmount <= 0.001) {
    return texture2D(tDiffuse, uv).rgb;
  }
  vec2 centered = uv - 0.5;
  // Respiro: la scena si avvicina e si allontana di un soffio.
  float breathe = 1.0 + 0.03 * sin(uDreamTime * 0.55 + uDreamMode * 1.3);
  vec2 warped = centered * breathe;
  // Lente sognante: i bordi si gonfiano, il centro resta fermo.
  warped *= 1.0 + dot(centered, centered) * 0.6 * uDreamWave;
  // Onde lente, diverse per modo, appena percettibili.
  warped.x += sin(uv.y * 7.0 + uDreamTime * 0.8 + uDreamMode) * 0.0045 * uDreamWave;
  warped.y += cos(uv.x * 5.0 + uDreamTime * 0.65 + uDreamMode * 0.7) * 0.0035 * uDreamWave;
  vec2 sampleUv = clamp(warped + 0.5, vec2(0.0), vec2(1.0));
  vec3 color = dreamTexel(sampleUv);
  // Alone: quattro campioni spostati, presi al massimo col centro, non sommati.
  vec3 halo = (dreamTexel(sampleUv + vec2(0.010, 0.0))
    + dreamTexel(sampleUv - vec2(0.010, 0.0))
    + dreamTexel(sampleUv + vec2(0.0, 0.013))
    + dreamTexel(sampleUv - vec2(0.0, 0.013))) * 0.25;
  color = mix(color, max(color, halo * 1.2), 0.55 * uDreamAmount);
  // Colore: meno contrasto, tinta pastello, curva morbida.
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(vec3(luma), color, 0.8);
  color = mix(color, uDreamTint, 0.2 * uDreamAmount);
  color = pow(max(color, vec3(0.0)), vec3(0.96));
  // Un carattere per modo: lucciole, zucchero, stelle.
  float modeNight = step(0.5, uDreamMode) * step(uDreamMode, 1.5);
  float modeCandy = step(1.5, uDreamMode) * step(uDreamMode, 2.5);
  float modeSky = step(2.5, uDreamMode);
  float sparkle = smoothstep(0.986, 1.0, dreamGrain(uv));
  color += sparkle * uDreamAmount * (0.45 + 0.35 * modeNight + 0.5 * modeCandy + 0.65 * modeSky);
  // Vignetta: più chiusa di notte, quasi assente nel cortile di giorno.
  float vig = 1.0 - (0.3 + 0.12 * modeNight) * dot(centered, centered) * uDreamAmount;
  color *= vig;
  // Il cielo cosmico schiarisce in alto, come un'alba fuori fuoco.
  color += vec3(0.10, 0.08, 0.16) * uDreamAmount * modeSky * smoothstep(0.45, 1.0, uv.y);
  return color;
}
`;

/**
 * Oscillazione dei vertici, da innestare dopo `#include <project_vertex>`.
 * Usa `mvPosition`, che a quel punto è già in scope: lo spostamento è in NDC,
 * quindi moltiplicato per `w` resta uguale a ogni distanza.
 */
export const DREAM_WAVE_VERTEX = `
  if (uDreamWaveAmp > 0.0001) {
    float dreamSway = sin(mvPosition.y * 1.6 + uDreamWaveTime * 0.9);
    float dreamLift = cos(mvPosition.x * 1.1 + uDreamWaveTime * 0.7);
    gl_Position.x += dreamSway * uDreamWaveAmp * gl_Position.w;
    gl_Position.y += dreamLift * uDreamWaveAmp * 0.6 * gl_Position.w;
  }`;
