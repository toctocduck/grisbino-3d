export function detectTouchDevice(
  nav = globalThis.navigator,
  coarse = globalThis.matchMedia?.('(pointer: coarse)')?.matches === true,
) {
  return (Number(nav?.maxTouchPoints) || 0) > 0 || coarse === true;
}

export function detectSafari(nav = globalThis.navigator) {
  const userAgent = nav?.userAgent || '';
  return /Safari/i.test(userAgent) && !/(Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Android|SamsungBrowser)/i.test(userAgent);
}

export const touchDevice = detectTouchDevice();
export const safari = detectSafari();
