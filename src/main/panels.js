// Schermata: Pannelli. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { audioBridge } from '../audio-bridge.js';
import { drawMutators } from '../boss-rush.js';
import { LEVELS } from '../levels.js';
import { resumeLevelIndex } from '../progression.js';
import { saveIssueText } from '../save-load.js';
import { TEAM_HERO, teamSquad } from '../team.js';

export function createPanelsScreen(api) {
  const { camera, g, progress, retro, ui } = api;
/* ---------- pannelli: raccolta amici, collezionabili, salvataggi ---------- */
let panelReturn = null; // 'menu' oppure 'pause'
// Da dove si torna chiudendo i titoli di coda aperti dal menu; null quando i
// titoli arrivano dalla fine dell'avventura.

function openPanel(name, back = null, options = {}) {
  const fromPause = g.state === 'paused';
  // Da dove si torna: la pausa se si arriva dal livello, la home se il pannello
  // è stato aperto dalla porta del tomo, altrimenti l'hub del gioco.
  panelReturn = back || (g.state === 'minigame-paused' ? 'minigame'
    : fromPause ? 'pause'
      : (g.state === 'menu' && ui.screen === 'home') ? 'home' : 'menu');
  if (fromPause) ui.show(ui.pause, false);
  ui.show(ui.menu, false); ui.show(ui.home, false); ui.show(ui.done, false); ui.closeCinema();
  if (name === 'codex') { g.state = 'codex'; ui.openCodex({ ...progress, friends: progress.friends }); }
  else if (name === 'collection') { g.state = 'collection'; ui.openCollection(progress); }
  // Il pannello dei salvataggi dice anche com'è andata la lettura all'avvio: se
  // il dato in memoria era rotto, il motivo resta scritto qui e non solo nel
  // toast che è già sparito.
  else if (name === 'saves') {
    g.state = 'saves';
    ui.openSaves(progress, api.saveIssue ? { text: saveIssueText(api.saveIssue), tone: 'bad' } : {});
  }
  else if (name === 'library') { g.state = 'library'; ui.openLibrary(progress); }
  else if (name === 'commands') { g.state = 'commands'; ui.renderCommands(); ui.show(ui.commands, true); }
  // Impostazioni: le stesse preferenze di visuale della pausa (tendina e
  // casella sono due copie, sincronizzate) più il carattere dell'interfaccia.
  // Si apre dalla home e dall'hub, e non c'è niente da caricare oltre alle
  // famiglie dei font. La riga della visuale la allinea `syncCameraModeRow`,
  // che conosce anche la vista corrente: qui basta chiederglielo.
  else if (name === 'settings') { g.state = 'settings'; ui.openSettings(); api.syncCameraModeRow(true); }
  else if (name === 'ost') {
    // L'OST non ha niente da sbloccare: si apre sempre. La musica del menu si
    // spegne prima, altrimenti la traccia scelta suonerebbe sopra quella.
    g.state = 'ost';
    api.stopMusic();
    audioBridge.menuMusic(false);
    api.ostPlayer.stop();
    // Il pannello ha il suo trasporto: il player della home non deve restare
    // convinto di suonare mentre l'OST fa altro.
    api.homePlayer.stop();
    ui.openOst({
      onPlay: (track) => { api.ostPlayer.play(api.ostIndexOf(track)); },
      onToggle: () => { api.ostPlayer.toggle(); },
      onStop: () => { api.ostPlayer.stop(); },
      onNext: () => { api.ostPlayer.next(); },
      onPrev: () => { api.ostPlayer.back(); },
      onMode: (id) => { api.ostPlayer.setMode(id); ui.setOstMode(id); ui.setOstModeNote(id); },
      // La barra è il cursore: la UI manda il rapporto, il player il secondo.
      onSeek: (ratio) => { api.ostPlayer.seekRatio(ratio); },
    });
    ui.setOstMode(api.ostPlayer.state.mode);
    ui.setOstNote(audioBridge.isReady()
      ? 'Lo schermo disegna lo spettro della traccia scelta, la barra si trascina per spostarsi. Ogni riga è quello che il gioco suona in quella tappa.'
      : 'Il banco retro sta caricando: le tracce partono quando è pronto.');
  }
  else if (name === 'bossrush') {
    // La gabbia non si apre prima dei titoli di coda: il pannello lo dice, e
    // la zona sulla mappa non compare nemmeno.
    g.state = 'bossrush';
    const record = api.bossRushRecord();
    ui.openBossRush({
      record, open: api.bossRushOpen(), mutators: drawMutators(record.runs + 1),
      onStart: () => { ui.show(ui.bossrush, false); api.startBossRush(); },
    });
  }
  else if (name === 'waves') {
    // Solo a storia finita: chi arriva qui ha già tutte le tappe completate,
    // quindi la squadra si sceglie dal pieno.
    g.state = 'waves';
    ui.openTeam(progress, {
      mode: 'waves', record: api.wavesBest(),
      onStart: (team) => api.startWaves(teamSquad(team)),
    });
  }
  else if (name === 'duel') {
    // Duello Mandello: due squadre, un'arena, un vincitore. Il pannello sa
    // leggere i controller da solo; qui si dice solo dove tornare.
    g.state = 'duel';
    api.duelOpen();
  }
  else if (name === 'team') {
    // Rigiocata di una tappa a storia finita: la squadra scelta entra come
    // riserva in quella partita (vedi `options.team` in src/main/level.js).
    g.state = 'team';
    const index = Math.max(0, Math.floor(Number(options.levelIndex) || 0));
    const def = LEVELS[index];
    ui.openTeam(progress, {
      mode: 'level',
      // Si riparte da com'era la squadra l'ultima volta: la rigiocata continua,
      // non ricomincia da capo a ogni tappa scelta dalla mappa. `g.teamPick`
      // tiene solo i compagni (Grisbino è chi va in campo), quindi va rimesso in
      // testa: senza, il pannello si riapriva con lui «fuori squadra» e il via
      // spento, e la scelta precedente sembrava persa.
      team: [TEAM_HERO, ...(Array.isArray(g.teamPick) ? g.teamPick : [])],
      note: def ? `${def.name} · ${def.sub}` : '',
      // Lo stato torna al menu prima di entrare: la barra di caricamento si
      // apre con lo stato di sempre, non con uno che aspetta una scelta.
      onStart: (team) => { g.state = 'menu'; api.launchLevel(index, { team }); },
    });
  }
}

function closePanel() {
  if (g.state === 'ost') api.ostPlayer.stop();
  ui.show(ui.ost, false);
  // Il fumetto della nota vive in fondo al documento, non dentro il pannello:
  // chiudendo l'OST resterebbe a schermo sopra l'hub.
  ui.hideOstNote();
  ui.show(ui.codex, false); ui.show(ui.collection, false); ui.show(ui.saves, false); ui.show(ui.teamPanel, false);
  ui.show(ui.duelPanel, false); ui.closeDuel();
  ui.show(ui.bossrush, false);
  ui.show(ui.commands, false);
  ui.show(ui.settings, false);
  ui.closeLibrary();
  ui.closeTeam();
  const back = panelReturn; panelReturn = null;
  if (back === 'pause' && g.world && g.player) {
    g.state = 'paused'; ui.renderPauseCommands(); api.syncCameraModeRow(true); ui.show(ui.pause, true);
    return;
  }
  if (back === 'minigame') { g.state = 'minigame-paused'; ui.show(ui.pause, true); return; }
  if (back === 'home') { api.showHome(); return; }
  api.toMenu();
}

// Home: due porte grandi. La porta del gioco apre l'hub, quella del tomo il libro.
document.getElementById('door-game')?.addEventListener('click', () => { if (g.state === 'menu') api.toMenu(); });
document.getElementById('door-tome')?.addEventListener('click', () => { if (g.state === 'menu') api.showTome(); });
// Per valore no: qui le funzioni delle altre schermate non sono ancora su
// `api` (vengono assegnate dopo che tutte le create*Screen sono tornate), e
// addEventListener con un gestore undefined non registra niente: il pulsante
// resterebbe morto. Con la funzione dentro una lambda la si legge al clic.
document.getElementById('btn-home')?.addEventListener('click', () => api.showHome());
document.getElementById('btn-commands')?.addEventListener('click', () => openPanel('commands'));
// Impostazioni: dalla label della home e dalla voce dell'hub, come i crediti.
document.getElementById('btn-settings-home')?.addEventListener('click', () => openPanel('settings'));
document.getElementById('btn-settings-hub')?.addEventListener('click', () => { if (g.state === 'menu') openPanel('settings'); });
document.getElementById('btn-settings-close')?.addEventListener('click', closePanel);
// La tendina e la casella del pannello agiscono sulle stesse preferenze di
// quelle della pausa: cambiano lo stato per tutti e due i punti, non solo per
// sé. La tendina porta un valore su quattro, quindi si legge dalla scelta e
// non si fa toggle: chi scrive le voci è src/ui/panels.js.
document.getElementById('set-camera-sticky')?.addEventListener('change', () => api.toggleCameraSticky());
document.getElementById('set-camera-view')?.addEventListener('change', (event) => api.setCameraMode?.(event.target?.value));
document.getElementById('btn-commands-close')?.addEventListener('click', closePanel);
document.getElementById('btn-codex')?.addEventListener('click', () => openPanel('codex'));
document.getElementById('btn-collection')?.addEventListener('click', () => openPanel('collection'));
document.getElementById('btn-saves')?.addEventListener('click', () => openPanel('saves'));
document.getElementById('btn-waves')?.addEventListener('click', () => openPanel('waves'));
document.getElementById('btn-duel')?.addEventListener('click', () => { if (g.state === 'menu') openPanel('duel'); });
document.getElementById('btn-team-close')?.addEventListener('click', closePanel);
// La corsa del giorno parte dritta dal suo pulsante: non c'è niente da scegliere.
document.getElementById('btn-daily')?.addEventListener('click', () => api.launchDaily());
document.getElementById('btn-library')?.addEventListener('click', () => openPanel('library'));
document.getElementById('btn-ost')?.addEventListener('click', () => openPanel('ost'));
// Crediti dal menu: la label della home e quella dell'hub aprono lo stesso pannello.
document.getElementById('btn-credits-home')?.addEventListener('click', () => api.openCreditsPanel());
document.getElementById('btn-credits-hub')?.addEventListener('click', () => { if (g.state === 'menu') api.openCreditsPanel(); });
// Pulsante principale: riprende la prima tappa non completata senza passare dalla mappa.
document.getElementById('btn-play')?.addEventListener('click', () => {
  if (g.state !== 'menu') return;
  api.launchLevel(resumeLevelIndex(progress));
});
document.getElementById('btn-pause-camera')?.addEventListener('change', () => api.toggleCameraSticky());
document.getElementById('btn-pause-camera-view')?.addEventListener('change', (event) => api.setCameraMode?.(event.target?.value));
// La riga della camera si allinea al salvataggio all'avvio, ma la funzione che
// la spunta vive nella schermata camera: qui non esiste ancora. La chiama il
// bootstrap una volta montate tutte le schermate (vedi src/main.js).
document.getElementById('btn-pause-codex')?.addEventListener('click', () => openPanel('codex'));
document.getElementById('btn-pause-saves')?.addEventListener('click', () => openPanel('saves'));
for (const id of ['btn-codex-close', 'btn-collection-close', 'btn-saves-close', 'btn-library-close', 'btn-bossrush-close', 'btn-ost-close']) {
  document.getElementById(id)?.addEventListener('click', closePanel);
}

/**
 * La tappa scelta dalla mappa. A storia finita e solo lì passa prima dalla
 * scelta della squadra: la squadra schierata combatte con Grisbino in quella
 * partita. Prima dell'ultima zona il livello entra dritto, come è sempre stato,
 * e i due percorsi che non sono una scelta dalla mappa (il pulsante «Gioca»
 * della home e il ritorno dopo un game over) chiamano `launchLevel` diretto.
 */
function playLevel(index) {
  if (!api.wavesOpen()) { api.launchLevel(index); return false; }
  openPanel('team', null, { levelIndex: index });
  return true;
}

  return { closePanel, openPanel, playLevel };
}
