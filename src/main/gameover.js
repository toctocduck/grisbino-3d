// Schermata: Fine partita. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { INTRO_BLOCK, LEVELS, LEVEL_BLOCKS } from '../levels.js';
import { buildFriendAvatar } from '../models.js';
import { weaponFor } from '../weapons.js';
import { deathOutcome, entryUsedAvatars, isRobot, livesFor, zoneFirstLevelIndex, zoneFriendNames, zoneHero, zonePool } from '../avatar.js';
import { natureSummary } from '../affinity.js';

export function createGameoverScreen(api) {
  const { cheats, g, hint, input, scene, audio, fx, ui } = api;
function swapToReserve(reserve, hearts, fallen = null) {
  const player = g.player;
  const weapon = weaponFor(reserve.name);
  scene.remove(player.mesh);
  player.setAvatar(buildFriendAvatar(reserve.name, reserve.color, weapon), reserve.name);
  player.weapon = weapon;
  player.mesh.position.copy(player.p);
  scene.add(player.mesh);
  api.announceWeapon(weapon, reserve.name);
  // Se lo stesso amico è libero in questo livello, il suo modello non resta a mezz'aria.
  const freed = g.friends.find((friend) => friend.freed && friend.def.name === reserve.name);
  if (freed) freed.mesh.visible = false;
  // Il rimpiazzo entra con le vite della sua specie, non con un numero fisso.
  player.applySpecies(reserve.name, hearts);
  player.respawn(); player.invuln = 2.2;
  g.zoneAvatar = reserve.name;
  audio.sfx('free');
  fx.burst(player.p.clone().setY(player.p.y + 1.1), reserve.color || 0xffe14a, 20, 6);
  // Il rimpiazzo annuncia la sua specie: i gatti hanno sette vite, gli altri tre, il robot la carica.
  const presentazione = isRobot(reserve.name) ? 'con la batteria carica' : `con ${hearts} cuori`;
  ui.dialog(reserve.title, fallen
    ? `${reserve.name} prende il posto di ${fallen}, fuori per il resto della zona. Arma: ${weapon.name}. ${natureSummary(reserve.name)}`
    : `${reserve.name} prende il comando ${presentazione}. Arma: ${weapon.name}. ${natureSummary(reserve.name)}`, 4600);
  ui.toast(fallen
    ? `${fallen} è ko: fuori per il resto della zona. In campo ${reserve.name}, ${presentazione}.`
    : `${reserve.name} in campo ${presentazione}. Attacco: ${weapon.name}.`, 3800);
}

/**
 * Amici che possono entrare in campo nella zona corrente: solo quelli liberati
 * qui dentro, in questa zona. Chi è stato salvato in un'altra regione non è una
 * riserva valida, anche se il salvataggio lo ricorda. Il codice «amici» svela i
 * compagni della zona, non quelli del resto del gioco.
 */
function availableFriends() {
  const roster = zoneFriendNames(LEVELS, LEVELS[g.levelIndex]);
  // La squadra scelta dal pannello vale in ogni zona: non è filtrata dal
  // roster della tappa, altrimenti un amico di un'altra regione non potrebbe
  // mai entrare in campo nella partita in cui è stato schierato.
  const picked = Array.isArray(g.teamPick) ? g.teamPick : [];
  if (cheats.revealFriends === true) return [...new Set([...picked, ...roster])];
  return [...new Set([...picked, ...zonePool(g.zoneFreed, roster)])];
}

/** Nomi degli amici in gabbia nella tappa corrente: non sono riserve valide. */
function cagedFriends() {
  return g.friends.filter((friend) => !friend.freed).map((friend) => friend.def.name);
}

/** Etichetta della zona per il riepilogo di sconfitta. */
function zoneLabel() {
  const def = LEVELS[g.levelIndex];
  if (!def) return '';
  if (def.tutorial) return `Zona 0 · ${INTRO_BLOCK.name}`;
  if (def.legacy) return 'Archivio delle prime avventure';
  return `Zona ${def.blockIndex + 1} · ${LEVEL_BLOCKS[def.blockIndex].name}`;
}

/** GAME OVER: Grisbino e tutti gli amici sono ko. La zona riparte dalla tappa 1. */
function gameOver() {
  if (g.state !== 'play') return;
  g.state = 'gameover'; input.reset(); api.stopMusic(); document.exitPointerLock?.();
  ui.clearDamage();
  ui.show(ui.hud, false); ui.show(hint, false); ui.show(ui.pause, false);
  ui.setBoss(null);
  const def = LEVELS[g.levelIndex];
  const caged = g.friends.filter((friend) => !friend.freed).length;
  const hero = g.player?.avatar || zoneHero(def);
  ui.renderGameOver({
    level: def?.name || '', zone: zoneLabel(), friends: g.fallenAvatars.length, caged,
    hero, heroLives: livesFor(hero),
    lives: 0, first: LEVELS[zoneFirstLevelIndex(LEVELS, def)]?.name || '',
  },
  () => { ui.show(ui.gameover, false); restartZone(); },
  () => { ui.show(ui.gameover, false); api.toMenu(); });
  ui.show(ui.gameover, true);
  audio.sfx('die');
}

/**
 * Dopo il game over la zona riparte dalla sua prima tappa, con le sette vite
 * del gatto e senza amici in panchina: si ricomincia davvero, non si continua.
 */
function restartZone() {
  const current = LEVELS[g.levelIndex];
  const index = zoneFirstLevelIndex(LEVELS, current);
  g.zoneAvatar = null; g.zoneLives = null;
  g.zoneFreed = []; g.fallenAvatars = []; g.usedAvatars = []; g.zoneKey = '';
  // La zona riparte da capo, la squadra scelta no: è la preparazione della
  // rigiocata, non un amico salvato in questa zona.
  api.startLevel(index >= 0 ? index : g.levelIndex, { force: true, keepTeam: true });
}

/**
 * Morte per danno: chi è in campo esaurisce i cuori e resta fuori per il resto
 * della zona. Il comando passa all'ultimo amico liberato; se non ce ne sono più
 * la partita è chiusa e si riparte dalla prima tappa della zona.
 */
function handleDeath() {
  if (!g.player) return;
  const inField = g.player.avatar;
  const fallenNow = inField && !g.fallenAvatars.includes(inField) ? inField : null;
  if (fallenNow) g.fallenAvatars.push(fallenNow);
  // Un robot caduto non respawna: si spegne e resta fuori per il resto della zona.
  if (fallenNow && isRobot(fallenNow)) ui.toast(`${fallenNow} è caduto: i robot non tornano in campo.`, 3400);
  // Chi è ancora in gabbia in questa tappa non può entrare in campo: sarebbe
  // prigioniero e soccorritore nello stesso momento.
  // Chi è già caduto non torna in campo, e chi ha appena ceduto è appena
  // entrato in `fallenAvatars`: gli "spesi" sono l'unione dei due elenchi.
  const spent = entryUsedAvatars([...g.usedAvatars, ...g.fallenAvatars]);
  const outcome = deathOutcome(availableFriends(), spent, cagedFriends());
  if (outcome.reserve) {
    if (!g.usedAvatars.includes(outcome.reserve.name)) g.usedAvatars.push(outcome.reserve.name);
    swapToReserve(outcome.reserve, outcome.hearts, fallenNow || 'Grisbino');
    return;
  }
  gameOver();
}
  return { availableFriends, cagedFriends, gameOver, handleDeath, restartZone, swapToReserve, zoneLabel };
}
