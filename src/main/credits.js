// Schermata: Titoli di coda. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { audioBridge } from '../audio-bridge.js';
import { CREDITS } from '../credits.js';

export function createCreditsScreen(api) {
  const { g, hint, input, ui, audio } = api;
/* ---------- titoli di coda ---------- */
/** Dopo l'ultima tappa il gioco non torna al menu da solo: mostra i crediti. */
function openCredits(credits, stats = {}) {
  api.creditsReturn = null;
  g.state = 'credits'; input.reset(); api.stopMusic(); document.exitPointerLock?.();
  ui.clearDamage();
  ui.show(hint, false); ui.show(ui.hud, false);
  ui.show(ui.done, false); ui.setBoss(null);
  audio.sfx('win');
  ui.renderCredits(credits, { ...stats, travelled: api.completedCount() }, () => {
    ui.show(ui.credits, false);
    api.toMenu();
  });
  ui.show(ui.credits, true);
  return credits;
}

/**
 * Titoli di coda aperti dal menu: stessi contenuti della fine dell'avventura,
 * ma il sottotitolo dice cosa si sta leggendo e non nomina una partita che non
 * è stata giocata, e alla chiusura si torna da dove si è arrivati.
 */
function openCreditsPanel() {
  api.creditsReturn = (g.state === 'menu' && ui.screen === 'home') ? 'home' : 'menu';
  g.state = 'credits'; input.reset(); document.exitPointerLock?.();
  api.stopMusic(); audioBridge.menuMusic(false);
  ui.clearDamage();
  ui.show(ui.menu, false); ui.show(ui.home, false); ui.show(ui.done, false);
  ui.show(hint, false); ui.show(ui.hud, false); ui.setBoss(null); ui.closeCinema();
  ui.renderCredits(CREDITS, {
    subtitle: 'Chi ha fatto il gioco, la musica e il libro.',
    travelled: api.completedCount(),
  }, () => closeCreditsPanel());
  ui.show(ui.credits, true);
}

function closeCreditsPanel() {
  ui.show(ui.credits, false);
  const back = api.creditsReturn;
  api.creditsReturn = null;
  if (back === 'home') { api.showHome(); return; }
  api.toMenu();
}

/**
 * Chiude tutto quello che sta sopra il gioco e riporta allo stato "menu", che
 * è lo stato di qualunque schermata ferma: home a due porte, hub, pannelli.
 * La differenza tra le schermate la fanno gli overlay accesi e ui.screen, non
 * una macchina a stati parallela.
 */
  return { closeCreditsPanel, openCredits, openCreditsPanel };
}
