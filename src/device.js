import { isAppMode } from './app-mode.js';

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

// L'APK apre la pagina con ?app=1: quella è l'unica strada per giocare da
// telefono. Le interfacce che parlano di tocco leggono touchUi, non l'hardware,
// così un portatile touch resta un PC con tastiera e mouse.
export const appMode = isAppMode();
export const touchDevice = detectTouchDevice();
export const touchUi = appMode;
export const tabletDevice = detectTabletDevice();
export const safari = detectSafari();
