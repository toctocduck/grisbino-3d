// Porta d'ingresso: decide se caricare il gioco o la sola pagina informativa.
//
// Su Android e iOS il modulo del gioco non viene nemmeno scaricato: la pagina
// mostra #mobile-gate e la classe mobile-gate su <html> spegne menu, raccolte e
// canvas. Su PC si importa main.js come prima. Il controllo sta qui e non dentro
// main.js perché main.js costruisce il renderer WebGL appena viene valutato.
import { GATE_CLASS, isMobileOs } from './mobile-gate.js';
import { isAppMode } from './app-mode.js';

const platform = globalThis.navigator?.userAgentData?.platform || globalThis.navigator?.platform || '';
// ?app=1 è l'APK Android: la WebView è un telefono, ma il gioco deve partire.
const appMode = isAppMode();
const mobile = isMobileOs(
  globalThis.navigator?.userAgent || '',
  globalThis.navigator?.maxTouchPoints || 0,
  platform,
);

if (mobile && !appMode) {
  document.documentElement?.classList.add(GATE_CLASS);
  document.getElementById('mobile-gate')?.classList.remove('hidden');
} else {
  import('./main.js').catch((error) => {
    // Un modulo che non parte non deve lasciare la pagina muta: si vede l'errore.
    console.error('Grisbino non è partito:', error);
  });
}

export { mobile, appMode };
