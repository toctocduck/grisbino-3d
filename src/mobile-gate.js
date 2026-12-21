/**
 * Porta d'ingresso da telefono e tablet.
 *
 * Il gioco è un platformer 3D da browser desktop: tastiera e mouse oppure un
 * controller. I comandi touch sono stati ritirati dal sito perché da telefono
 * era ingiocabile, quindi su Android e iOS la pagina non carica il gioco: mostra
 * un avviso con le informazioni e i comandi veri.
 *
 * Il modulo è puro: nessun accesso a `navigator` dentro le funzioni, così i test
 * possono passare stringhe finte.
 */

const MOBILE_AGENT = /Android|iPhone|iPad|iPod|Windows Phone|webOS|BlackBerry|Opera Mini|IEMobile/i;
// iPadOS 13 e successivi si presentano come "Macintosh": li tradisce il touch.
const MAC_AGENT = /Macintosh|Mac OS X/i;

/**
 * Il dispositivo è un telefono o un tablet Android/iOS, dove il gioco non parte?
 * `platform` è il terzo argomento per coprire chi chiede il "sito desktop" dal
 * browser di Android, dove lo user agent non dice più Android.
 */
export function isMobileOs(userAgent = '', maxTouchPoints = 0, platform = '') {
  const agent = String(userAgent || '');
  if (MOBILE_AGENT.test(agent)) return true;
  if (/^(iPad|iPhone|iPod|Android)/i.test(String(platform || ''))) return true;
  const touchPoints = Number(maxTouchPoints) || 0;
  if (MAC_AGENT.test(agent) && touchPoints > 1 && !/CriOS|FxiOS|EdgiOS/i.test(agent)) return true;
  return false;
}

/** Le classi da mettere su <html> quando la pagina resta la sola informativa. */
export const GATE_CLASS = 'mobile-gate';
