/**
 * Modalità app: l'APK Android è una WebView che apre la pagina con `?app=1`.
 *
 * Con il parametro il gioco parte anche da telefono e mostra il pad touch
 * (`html.touch-ui`). Senza il parametro la pagina resta quella del sito: da
 * Android e iOS non si gioca (src/boot.js, src/mobile-gate.js) e il pad non
 * compare. Il modulo è puro, così i test gli passano query string finte.
 */

/** Valori accettati in `?app=...`: parametro nudo, 1, touch, true. */
const APP_VALUES = new Set(['', '1', 'touch', 'true']);

/**
 * La query string chiede la modalità app?
 * `false` anche per `?app=0`, `?app=web` o per un `app` che non è parametro.
 */
export function isAppMode(search = globalThis.location?.search || '') {
  const query = String(search || '').replace(/^\?/, '');
  if (!query) return false;
  for (const pair of query.split('&')) {
    const separator = pair.indexOf('=');
    const rawKey = separator === -1 ? pair : pair.slice(0, separator);
    const rawValue = separator === -1 ? '' : pair.slice(separator + 1);
    let key;
    let value;
    try {
      key = decodeURIComponent(rawKey);
      value = decodeURIComponent(rawValue).toLowerCase();
    } catch {
      continue;
    }
    if (key === 'app') return APP_VALUES.has(value);
  }
  return false;
}
