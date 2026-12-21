export function detectTouchDevice(
  nav = globalThis.navigator,
  coarse = globalThis.matchMedia?.('(pointer: coarse)')?.matches === true,
) {
  return (Number(nav?.maxTouchPoints) || 0) > 0 || coarse === true;
}

export function detectTabletDevice(
  nav = globalThis.navigator,
  coarse = globalThis.matchMedia?.('(pointer: coarse)')?.matches === true,
  screen = globalThis.screen,
) {
  if (!detectTouchDevice(nav, coarse)) return false;
  const userAgent = nav?.userAgent || '';
  const ipad = /iPad/i.test(userAgent) || (/Macintosh/i.test(userAgent) && (Number(nav?.maxTouchPoints) || 0) > 1);
  const androidTablet = /Android/i.test(userAgent) && !/Mobile/i.test(userAgent);
  const width = Number(screen?.width) || Number(globalThis.innerWidth) || 0;
  const height = Number(screen?.height) || Number(globalThis.innerHeight) || 0;
  const largeCoarseScreen = coarse && Math.min(width, height) >= 600;
  return ipad || androidTablet || largeCoarseScreen;
}

export function detectSafari(nav = globalThis.navigator) {
  const userAgent = nav?.userAgent || '';
  return /Safari/i.test(userAgent) && !/(Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Android|SamsungBrowser)/i.test(userAgent);
}

export const touchDevice = detectTouchDevice();
// Il sito web non ha più comandi touch: da Android e iOS il gioco non parte
// (src/boot.js) e un portatile touch è comunque un PC con tastiera. Le interfacce
// che parlano di tocco leggono questo flag, non l'hardware: la build apk lo
// riporta a touchDevice per riaccendere pad e testi touch.
export const touchUi = false;
export const tabletDevice = detectTabletDevice();
export const safari = detectSafari();
