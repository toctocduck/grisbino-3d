// Schermata: Combattimento. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { Shot } from '../entities.js';
import { shotFor, spendAmmo } from '../projectiles.js';
import { POWERUPS, POWERUP_IDS, effectState, tickPowerups, activatePower as usePower } from '../powerups.js';
import { BASS_WEAPON, withinWeapon } from '../weapons.js';
import { affinityMultiplier, natureSummary } from '../affinity.js';
import { shotSampleFor } from '../shot-samples.js';
import { touchDevice } from '../device.js';
import { damageDirection } from '../damage.js';

export function createCombatScreen(api) {
  const { cheats, g, input, persist, progress, ui, audio, fx } = api;
function playerHurt(fromX, fromZ) {
  if (!g.player) return;
  const side = damageDirection(fromX, fromZ, g.player.p.x, g.player.p.z, api.camYaw);
  if (side) ui.showDamage(side);
}
// L'attacco personale sostituisce il Colpo di basso quando in campo c'è un
// amico: stessa debolezza "slap" dei nemici, ma gittata, apertura, recupero,
// suono e arco visibile vengono dall'arma dell'avatar.
function currentWeapon() {
  return g.player?.weapon || BASS_WEAPON;
}

function weaponStrike() {
  const player = g.player; if (!player) return 0;
  const weapon = currentWeapon();
  const pos = player.p.clone();
  audio.sfx(weapon.sfx);
  fx.sweep(pos, player.facing, weapon);
  fx.burst(pos.clone().setY(pos.y + 0.9), weapon.color, touchDevice ? 4 : 7, 4);
  const reach = (entity, scale = 1) => withinWeapon(weapon, player.p, player.facing, entity.pos, { range: weapon.range * scale });
  // Colpi andati a segno sui nemici: la lezione conta questi, non il gesto.
  let hits = 0;
  g.enemies.forEach((enemy) => {
    if (enemy.dead || !reach(enemy, enemy.boss ? 1.5 : 1)) return;
    // L'affinità vale solo per gli amici: Grisbino colpisce sempre duro uguale.
    const power = player.avatar ? affinityMultiplier(player.avatar, enemy.def?.kind) : 1;
    if (power > 1) g.hintOnce(`Affinità: ${natureSummary(player.avatar)} Contro questo nemico il colpo vale il doppio.`);
    if (enemy.hit(g, 'slap', power)) hits += 1;
    // Ogni colpo andato a segno scalda il pubblico del ring.
    if (enemy.boss) g.world?.cheerCrowd?.(0.3);
  });
  g.crates.forEach((crate) => { if (!crate.dead && reach(crate, 0.95)) crate.smash(g); });
  g.friends.forEach((friend) => { if (!friend.freed && reach(friend)) friend.free(g); });
  return hits;
}

function announceWeapon(weapon, owner = null) {
  const button = document.getElementById('gameboy-b');
  const label = owner ? `Attacca: ${weapon.name} di ${owner}` : `Attacca con ${weapon.name}`;
  button?.setAttribute('aria-label', label);
  button?.setAttribute('title', label);
  // Il campione del colpo si decodifica qui, quando il personaggio entra in
  // campo: al primo tiro è già pronto, e se il browser non ha un decoder
  // `playSample` risponde falso e resta la sintesi.
  audio.preloadSample?.(shotSampleFor(owner));
}

/**
 * Il colpo a distanza del personaggio in campo: palla di pelo, nota, badile,
 * chiazza d'olio. Non consuma fette: le fette sono punteggio. Consuma i colpi
 * del personaggio, che si ricaricano ai checkpoint, abbattendo nemici e dopo un
 * boss. Senza fondina il tiro non parte: la consegna di Marie Antoine chiude la
 * zona 0.
 */
function throwShot() {
  if (!g.player || g.throwCd > 0) return false;
  if (progress.kit.slices !== true) {
    if (g.noShotT <= 0) { audio.sfx('clang'); ui.toast('La fondina arriva alla fine della zona 0: per ora il colpo a distanza non parte.', 2400); g.noShotT = 2.5; }
    return false;
  }
  const name = g.player.avatar || 'Grisbino';
  const shot = shotFor(name);
  // Con «Colpi illimitati», o col codice «fette», le munizioni non scendono: il
  // potere resta lo stesso, è la risorsa che rende infinita a essere cambiata.
  const freeShot = effectState(g.activePowers).infiniteAmmo || cheats.infiniteAmmo;
  if (!freeShot) {
    const spent = spendAmmo(g.ammoOf(name));
    if (!spent.fired) {
      if (g.noShotT <= 0) {
        audio.sfx('clang');
        ui.toast(`Colpi finiti: ${shot.name} si ricarica ai checkpoint e abbattendo nemici.`, 2200);
        g.noShotT = 2.5;
      }
      return false;
    }
    g.setAmmoOf(name, spent.ammo);
  }
  g.throwCd = api.THROW_COOLDOWN;
  g.thrown.push(new Shot(g, g.player, shot));
  // Chi ha un campione lo suona: l'Acuto del piccione è la registrazione,
  // non la sinusoide. Il volume sta nel campione (0,55 sul master a 0,5),
  // quindi non copre la musica come farebbe un effetto a fondo scala.
  const sample = shotSampleFor(name);
  audio.preloadSample?.(sample);
  if (!(sample && audio.playSample?.(sample))) audio.sfx('throw');
  fx.ring(g.player.p.clone().setY(g.player.p.y + 1), shot.color, 1.1, 0.22);
  // La lezione distingue il tiro normale da quello a munizioni infinite: sono
  // due prove diverse, e il segnale lo sa solo chi ha appena sparato.
  api.tutorialEvent?.(freeShot ? 'freeShot' : 'shot');
  return true;
}
function chargeCollisions() {
  const player = g.player; if (player.charging <= 0) return;
  const near = (entity, radius) => Math.hypot(entity.pos.x - player.p.x, entity.pos.z - player.p.z) < radius && Math.abs(entity.pos.y - player.p.y) < 2.2;
  g.crates.forEach((crate) => { if (!crate.dead && near(crate, 1.9)) crate.smash(g); });
  g.friends.forEach((friend) => { if (!friend.freed && near(friend, 2.3)) friend.free(g); });
}
function applyPowerEffects() {
  const powers = effectState(g.activePowers);
  if (g.player) {
    g.player.boost.speed = powers.speed;
    g.player.boost.jump = powers.jump;
    g.player.shielded = powers.shield;
  }
  return powers;
}

function updatePowers(dt) {
  const ticked = tickPowerups(g.activePowers, dt);
  g.activePowers = ticked.active;
  applyPowerEffects();
  for (const id of ticked.expired) ui.toast(`${POWERUPS[id].name} finito.`, 1500);
  if (g.shieldNoise > 0) g.shieldNoise -= dt;
  for (const id of POWERUP_IDS) {
    if (input.hit(POWERUPS[id].key)) tryActivatePower(id);
  }
}

/** Spende una carica e accende il potere; le cariche restano nel salvataggio. */
function tryActivatePower(id) {
  if (g.state !== 'play' || !g.player) return;
  // Nella lezione di prova i tre tasti funzionano senza sblocchi e senza
  // consumare cariche: la prova non tocca il salvataggio.
  const training = g.trainingPowers === true;
  const result = usePower(progress, id, g.activePowers, { training });
  if (!result.ok) { ui.toast(result.reason, 1800); return; }
  g.activePowers = result.active;
  applyPowerEffects();
  if (!training) persist();
  // Nessun segnale alla lezione: la prova conta l'effetto (il colpo assorbito,
  // il tiro gratis, il salto col vento), non il tasto premuto.
  const def = POWERUPS[id];
  audio.sfx('powerup');
  fx.burst(g.player.p.clone().setY(g.player.p.y + 1), def.color, touchDevice ? 8 : 14, 5);
  ui.toast(`${def.name}: ${def.line}`, 3200);
}

function shieldBlock() {
  // La lezione dello scudo conta il colpo assorbito, non il rumore.
  api.tutorialEvent?.('shieldBlock');
  if (g.shieldNoise > 0) return;
  g.shieldNoise = 2.2;
  audio.sfx('clang');
  if (g.player) fx.ring(g.player.p.clone().setY(g.player.p.y + 1), 0xf4f0e8, 2.4, 0.3);
  ui.toast('Scudo di mozzarella: colpo assorbito.', 1400);
}
  return { announceWeapon, applyPowerEffects, chargeCollisions, currentWeapon, playerHurt, shieldBlock, throwShot, tryActivatePower, updatePowers, weaponStrike };
}
