// Schermata: Sistema. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { audioBridge } from '../audio-bridge.js';

export function createSystemScreen(api) {
  const { g, input, ui, audio, minigames } = api;
input.onUnlock = () => { if (g.state === 'play') api.setPause(true); };
const controllerStatus = document.getElementById('controller-status');
const refreshControllerStatus = () => {
  if (!controllerStatus) return;
  if (!input.gamepadSupported) controllerStatus.textContent = 'Gamepad API non disponibile in questo browser: usa la tastiera.';
  else if (input.gamepadConnected) controllerStatus.textContent = `Controller connesso: ${input.gamepadId}`;
  else controllerStatus.textContent = 'Gamepad API disponibile. Premi un pulsante sul controller per renderlo visibile.';
};
refreshControllerStatus();
input.onGamepadChange = (connected) => {
  ui.toast(connected ? 'Controller connesso' : 'Controller disconnesso', 1800);
  refreshControllerStatus();
};

function toggleMute() {
  api.primeAudio();
  const muted = audio.toggleMute();
  audioBridge.setMuted(muted);
  // Icona e messaggio leggono lo stesso valore: se l'audio è spento, tutti e
  // tre i pulsanti lo dicono, anche quelli che in quel momento non si vedono.
  ui.setAudioMuted(muted);
  ui.toast(muted ? 'Audio spento' : 'Audio acceso', 1200);
}
document.addEventListener('pointerdown', () => api.primeAudio(), { passive: true, capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden && (g.state === 'play' || g.state === 'minigame')) api.setPause(true); });

function handleSystemInput() {
  // Durante la regia Spazio (o A del pad) passa avanti, Esc salta tutto: la
  // lettura non è obbligatoria, ma nemmeno un tasto qualsiasi chiude la scena.
  if (g.state === 'cinema') {
    if (input.hit('Space', 'Enter')) {
      input.consume('Space', 'Enter');
      api.advanceCinema();
      return;
    }
    if (input.hit('Escape', 'GamepadStart')) {
      input.consume('Escape', 'GamepadStart');
      api.finishCinema();
      return;
    }
  }
  if (input.hit('GamepadSelect')) {
    input.consume('GamepadSelect');
    toggleMute();
  }
  // Camera agganciata: si cambia dalla pausa, con il pulsante del pannello o
  // con C. Il pannello resta la strada principale, perché è l'unica che ha
  // anche la croce direzionale.
  if ((g.state === 'paused' || g.state === 'minigame-paused') && input.hit('KeyC')) {
    input.consume('KeyC');
    api.toggleCameraSticky();
  }
  if (input.hit('GamepadStart')) {
    input.consume('GamepadStart');
    if (g.state === 'play' || g.state === 'minigame') { api.setPause(true); return; }
    if (g.state === 'paused' || g.state === 'minigame-paused') { api.setPause(false); return; }
  }

  // Nel libro le frecce non spostano il fuoco: sfogliano. Il fuoco lo prende
  // il clic, perché l'indice ha 151 voci e la navigazione a passi sarebbe un
  // supplizio.
  if (g.state === 'library') {
    if (input.hit('ArrowRight', 'KeyD', 'ArrowDown', 'KeyS')) {
      input.consume('ArrowRight', 'KeyD', 'ArrowDown', 'KeyS');
      ui.bookViewer?.nextPage();
      return;
    }
    if (input.hit('ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW')) {
      input.consume('ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW');
      ui.bookViewer?.previousPage();
      return;
    }
    if (input.hit('Space')) {
      input.consume('Space');
      ui.bookViewer?.nextPage();
      return;
    }
    if (input.hit('GamepadStart')) { input.consume('GamepadStart'); api.closePanel(); return; }
    return;
  }

  let overlay = null;
  if (g.state === 'menu') overlay = ui.screen === 'home' ? ui.home : ui.menu;
  else if (g.state === 'commands') overlay = ui.commands;
  else if (g.state === 'settings') overlay = ui.settings;
  else if (g.state === 'paused' || g.state === 'minigame-paused') overlay = ui.pause;
  else if (g.state === 'complete' || g.state === 'failed') overlay = ui.done;
  else if (g.state === 'gameover') overlay = ui.gameover;
  else if (g.state === 'minigame' && minigames.finished) overlay = minigames.overlay;
  else if (g.state === 'codex') overlay = ui.codex;
  else if (g.state === 'collection') overlay = ui.collection;
  else if (g.state === 'saves') overlay = ui.saves;
  else if (g.state === 'ost') overlay = ui.ost;
  else if (g.state === 'credits') overlay = ui.credits;
  if (!overlay) return;

  const direction = (input.hit('KeyS', 'ArrowDown', 'KeyD', 'ArrowRight') ? 1 : 0)
    - (input.hit('KeyW', 'ArrowUp', 'KeyA', 'ArrowLeft') ? 1 : 0);
  if (direction) {
    input.consume('KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight');
    ui.focusStep(overlay, direction);
  }
  if (input.hit('Space')) {
    input.consume('Space');
    ui.activateFocus(overlay);
  }
}
  return { controllerStatus, handleSystemInput, refreshControllerStatus, toggleMute };
}
