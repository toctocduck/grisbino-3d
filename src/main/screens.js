// Schermata: Schermate. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { audioBridge } from '../audio-bridge.js';
import { applyRemaster } from '../remaster.js';
import { saveIssueText } from '../save-load.js';

export function createScreensScreen(api) {
  const { cheats, g, hint, input, progress, minigames, retro, scene, ui } = api;
// Il salvataggio illeggibile si annuncia una volta sola, alla prima home: un
// avviso ripetuto a ogni ritorno al menu diventa rumore che si impara a saltare.
let saveIssueTold = false;
function clearScreens() {
  clearTimeout(api.hintTimer);
  // Uscire al menu chiude anche il remaster: la resa di serie è quella pixelata,
  // quindi il codice «remastered» vale per la sessione di gioco e non per il
  // menu o la tappa dopo. Qui si spengono tutte e tre le cose insieme, perché un
  // solo interruttore lasciato acceso vorrebbe dire materiali lisci con la
  // tavolozza a 31 livelli, cioè il peggio dei due mondi.
  applyRemaster({ retro, scene, cheats, on: false });
  if (minigames.active) minigames.stop();
  g.state = 'menu'; input.reset(); api.stopMusic(); document.exitPointerLock?.();
  // Uscendo dalla home il suo trasporto si ferma con lei: chi vuole la musica
  // del menu la richiede per nome, come fanno l'hub e il tomo.
  api.homePlayer.stop();
  ui.clearDamage();
  ui.show(ui.hud, false); ui.show(hint, false); ui.show(ui.done, false); ui.show(ui.pause, false);
  ui.show(ui.gameover, false); ui.show(ui.wavesover, false); ui.show(ui.teamPanel, false);
  ui.show(ui.codex, false); ui.show(ui.collection, false); ui.show(ui.saves, false);
  ui.show(ui.commands, false); ui.show(ui.settings, false);
  ui.closeCinema(); ui.show(ui.credits, false); ui.closeLibrary();
  ui.setBoss(null);
}

/** Home del sito: le due porte. Nessuna scena da preparare, solo il palco. */
function showHome() {
  clearScreens();
  ui.show(ui.menu, false); ui.show(ui.home, true);
  ui.setScreen('home');
  // La musica della home la decide il suo player: parte dal tema, e la barra
  // in alto è la stessa cosa che si sente. Il titolo si scrive subito, senza
  // aspettare il primo fotogramma: la pagina ferma non deve dire «Nessun
  // brano» mentre il tema sta partendo.
  api.homePlayer.play(0);
  ui.setHomePlayer(api.homePlayer.view());
  ui.setHomePlayerProgress(api.homePlayer.view());
  if (api.saveIssue && !saveIssueTold) {
    saveIssueTold = true;
    ui.toast(saveIssueText(api.saveIssue), 6500);
  }
}

/** Hub del gioco: l'elenco verticale con mappa, raccolte e salvataggi. */
function toMenu() {
  // Un caricamento in corso non deve sopravvivere al ritorno al menu.
  api.loading.cancel();
  // Uscire al menu chiude la corsa: le vite trasportate non sopravvivono a un
  // giro fuori dal gioco, altrimenti riprendere una tappa le gonfierebbe.
  g.zoneLives = null;
  clearScreens();
  ui.show(ui.home, false); ui.show(ui.menu, true);
  ui.setScreen('hub');
  ui.renderMenu(progress, api.playLevel, api.launchMinigame, api.openBossRushPanel);
  // Musica procedurale della home: parte al primo gesto utente, che sblocca
  // il contesto audio. Fino a quel momento resta il menu silenzioso.
  audioBridge.menuMusic(true);
}

/** La pagina del tomo: il libro, con le due introduzioni in evidenza. */
function showTome() {
  api.openPanel('library', 'home');
}

function setPause(on) {
  const minigamePause = g.state === 'minigame' || g.state === 'minigame-paused';
  if (!minigamePause && g.state !== 'play' && g.state !== 'paused') return;
  input.reset();
  if (on) ui.clearDamage();
  const quitButton = document.getElementById('btn-quit');
  if (minigamePause) {
    g.state = on ? 'minigame-paused' : 'minigame';
    ui.show(ui.pause, on);
    audioBridge.pauseMuffle(on);
    if (on) {
      ui.show(hint, false); api.stopMusic();
      // La riga della visuale si nasconde tutta (tendina e casella): qui la
      // telecamera è quella del minigioco, e le preferenze non c'entrano.
      api.syncCameraModeRow(false);
      quitButton.textContent = 'Esci dal minigioco';
      quitButton.onclick = () => { setPause(false); minigames.requestExit(); };
    } else api.primeAudio();
    return;
  }
  g.state = on ? 'paused' : 'play';
  if (on) { ui.renderPauseCommands(); api.syncCameraModeRow(true); }
  ui.show(ui.pause, on);
  quitButton.textContent = 'Menu'; quitButton.onclick = toMenu;
  audioBridge.pauseMuffle(on);
  if (on) { ui.show(hint, false); document.exitPointerLock?.(); api.stopMusic(); }
  else { api.primeAudio(); api.startMusic(api.modeMusic()); }
}
function stagePanelFor(state) {
  if (state === 'menu') return ui.screen === 'home' ? 'home' : 'hub';
  return STAGE_STATES[state] || 'none';
}
const STAGE_STATES = {
  codex: 'codex', collection: 'collection', saves: 'saves',
  waves: 'waves', library: 'tome', commands: 'commands', settings: 'settings',
};
document.getElementById('btn-resume').onclick = () => setPause(false);
document.getElementById('btn-quit').onclick = toMenu;
  return { STAGE_STATES, clearScreens, setPause, showHome, showTome, stagePanelFor, toMenu };
}
