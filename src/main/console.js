// Schermata: Console dei codici. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import * as THREE from 'three';
import { CHARACTERS, LEVELS, findFriend } from '../levels.js';
import { Gem } from '../entities.js';
import { addSlices } from '../slices.js';
import { buildFriendAvatar } from '../models.js';
import { weaponFor } from '../weapons.js';
import { touchDevice } from '../device.js';
import { applyCheatMods, runCheat } from '../cheats.js';
import { applyRemaster } from '../remaster.js';

export function createConsoleScreen(api) {
  const { cheats, g, hint, input, persist, progress, scene, audio, fx, retro, ui } = api;
/* ---------- console dei codici ---------- */
// La console è volutamente una riga di comando e non una sequenza di tasti:
// si apre con \ , mette in pausa e legge un codice per riga. Gli effetti
// strampalati passano da applyCheatMods; quelli sul mondo da cheatActions.

let cheatReturn = 'play';
let cheatHintWasVisible = false;

const cheatActions = {
  addPizza(amount) {
    const before = g.slices;
    g.slices = addSlices(g.slices, amount);
    g.goalCount += amount;
    g.tryOpenPortal(false);
    return g.slices - before;
  },
  jumpToLevel(index) {
    closeConsole();
    api.startLevel(index, { force: true });
  },
  rainSlices(amount) {
    if (!g.player) return 0;
    const base = g.player.p;
    for (let i = 0; i < amount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.5 + Math.random() * 6;
      const pos = new THREE.Vector3(
        base.x + Math.sin(angle) * radius,
        base.y + 6 + Math.random() * 5,
        base.z + Math.cos(angle) * radius,
      );
      g.gems.push(new Gem(g, pos, 1));
    }
    g.gemTotal += amount;
    audio.sfx('gem');
    return amount;
  },
  swapAvatar(name) {
    const character = findFriend(name) || Object.values(CHARACTERS).find((entry) => entry.name === name);
    if (!character || !g.player) return false;
    const player = g.player;
    const weapon = weaponFor(character.name);
    scene.remove(player.mesh);
    player.setAvatar(buildFriendAvatar(character.name, character.color, weapon), character.name);
    player.weapon = weapon;
    player.mesh.position.copy(player.p);
    scene.add(player.mesh);
    api.announceWeapon(weapon, character.name);
    audio.sfx('free');
    fx.burst(player.p.clone().setY(player.p.y + 1.1), character.color, touchDevice ? 10 : 18, 5);
    ui.toast(`${character.name} in campo: ordine della console.`, 2600);
    return true;
  },
  /**
   * Il remaster del codice «remastered»: renderer, materiali della scena e
   * interruttore di sessione in una chiamata sola (src/remaster.js). Il numero
   * di materiali toccati torna indietro per il messaggio in console.
   */
  setRemaster(on) {
    return applyRemaster({ retro, scene, cheats, on });
  },
  refill() {
    if (!g.player) return false;
    g.player.heal();
    g.slices = addSlices(g.slices, 30);
    // Trenta fette sono punteggio; le munizioni si ricaricano a parte.
    g.refillAmmo();
    audio.sfx('powerup');
    return true;
  },
};

function cheatContext() {
  return { state: cheats, progress, persist, player: g.player, game: g, actions: cheatActions };
}

function openConsole() {
  if (g.state === 'console') return true;
  if (!['play', 'paused', 'minigame-paused', 'menu'].includes(g.state)) return false;
  cheatReturn = ['play', 'menu', 'minigame-paused'].includes(g.state) ? g.state : 'paused';
  const wasPlay = g.state === 'play';
  cheatHintWasVisible = Boolean(hint && !hint.classList.contains('hidden'));
  input.reset(); document.exitPointerLock?.();
  g.state = 'console';
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.done, false); ui.show(hint, false);
  if (wasPlay) api.stopMusic();
  ui.openConsole();
  if (!ui.consoleLog?.children.length) ui.consoleWrite('Console dei codici. «aiutino» elenca tutto, «nanna» o Esc per uscire.', 'out');
  applyCheatMods(g.player, cheats);
  return true;
}

function closeConsole() {
  if (g.state !== 'console') return;
  ui.closeConsole();
  if (cheatReturn === 'minigame-paused') { g.state = 'minigame-paused'; ui.show(ui.pause, true); return; }
  if (cheatReturn === 'paused') { g.state = 'paused'; ui.renderPauseCommands(); api.syncCameraModeRow(true); ui.show(ui.pause, true); return; }
  if (cheatReturn === 'menu') {
    g.state = 'menu';
    ui.renderMenu(progress, api.playLevel, api.launchMinigame, api.openBossRushPanel);
    ui.show(ui.menu, ui.screen !== 'home');
    ui.show(ui.home, ui.screen === 'home');
    return;
  }
  g.state = 'play';
  // La riga dei comandi torna visibile solo se lo era: la console non deve
  // resuscitare un suggerimento che il timer aveva già ritirato.
  ui.show(hint, cheatHintWasVisible);
  api.primeAudio(); api.startMusic(LEVELS[g.levelIndex].music);
}

function submitCheat(line) {
  if (g.state !== 'console') return;
  const raw = String(line ?? '').trim();
  if (!raw) { ui.consoleWrite('Riga vuota. Scrivi un codice, oppure «aiutino».', 'err'); return; }
  ui.consoleRemember(raw);
  ui.consoleWrite(raw, 'in');
  const result = runCheat(raw, cheatContext());
  // L'aiutino ha una versione a schede: il testo resta per la copia, ma a
  // schermo si legge l'elenco, non il paragrafo incolonnato con gli spazi.
  if (result.catalog) ui.consoleCatalog(result.catalog);
  else if (result.text) ui.consoleWrite(result.text, result.ok ? 'out' : 'err');
  // Solo i codici che toccano l'avanzamento scrivono su disco.
  if (result.save) persist();
  applyCheatMods(g.player, cheats);
  if (result.close) closeConsole();
  else if (g.state === 'menu') ui.renderMenu(progress, api.playLevel, api.launchMinigame, api.openBossRushPanel);
}

  return { cheatActions, cheatContext, closeConsole, openConsole, submitCheat };
}
