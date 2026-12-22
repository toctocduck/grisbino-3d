// Velocità della musica di sottofondo.
//
// Le tracce dei livelli non sono file: sono griglie di eventi costruite dai dati
// della zona ({root, bpm, pat}) e messe in coda con i tempi già calcolati. Per
// questo non basta girare una manopola del transport: per andare a 1,5x la
// griglia va ricostruita con il bpm moltiplicato, e questo modulo fa solo il
// conto, senza toccare audio né gioco.

/** Velocità della musica quando l'amplificatore è acceso. */
export const AMP_MUSIC_RATE = 1.5;

/** Limiti di sicurezza: sotto 0,5x e sopra 3x la traccia non è più musica. */
export const MIN_MUSIC_RATE = 0.5;
export const MAX_MUSIC_RATE = 3;

/** Porta una velocità dentro i limiti; valori storti valgono 1 (velocità normale). */
export function clampMusicRate(rate) {
  const value = Number(rate);
  if (!Number.isFinite(value) || value <= 0) return 1;
  return Math.min(MAX_MUSIC_RATE, Math.max(MIN_MUSIC_RATE, value));
}

/**
 * Copia dei dati musicali con il bpm moltiplicato. Il resto (radice, pattern,
 * kit) resta quello del livello: si accelera la traccia, non la si cambia.
 */
export function tempoMusic(music, rate = 1) {
  if (!music) return music;
  const factor = clampMusicRate(rate);
  if (factor === 1) return music;
  const bpm = Number(music.bpm);
  if (!Number.isFinite(bpm) || bpm <= 0) return music;
  // Tre decimali bastano: 108 x 1,5 fa 162 esatti, 96 x 1,5 fa 144, e le zone
  // che non tornano tonde non trascinano code di virgola nei tempi.
  return { ...music, bpm: Math.round(bpm * factor * 1000) / 1000, tempoRate: factor };
}

/** Etichetta da mettere nei messaggi: «1,5x», con la virgola italiana. */
export function musicRateLabel(rate = 1) {
  const factor = clampMusicRate(rate);
  const text = Number.isInteger(factor) ? String(factor) : String(factor).replace('.', ',');
  return `${text}x`;
}
