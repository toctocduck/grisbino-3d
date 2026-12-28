// Schermata: Cartellini e avvisi. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { shotFor } from '../projectiles.js';
import { touchUi } from '../device.js';
import { Nameplates } from '../labels.js';

export function createNamesScreen(api) {
  const { g, scene, ui } = api;
const plates = new Nameplates({ scene });

/** Cartellini sopra la testa: nome per tutti, barra vita per chi ne ha una. */
function trackNameplates() {
  plates.clear();
  if (!g.player) return;
  plates.track({
    name: 'Grisbino', offset: 2.2, maxDistance: 42, tone: 'hero',
    position: () => (g.player ? g.player.p : null),
    state: () => (g.player
      ? { name: g.player.avatar || 'Grisbino', hp: g.player.health, hpMax: g.player.healthMax, dead: g.player.hp <= 0 }
      : { dead: true }),
  });
  for (const friend of g.friends) {
    plates.track({
      name: friend.def.name, offset: 2.85, maxDistance: 36,
      position: () => friend.pos,
      state: () => ({ name: friend.def.name, note: friend.freed ? 'libero' : 'in gabbia', dead: friend.dead === true }),
    });
  }
  for (const enemy of g.enemies) {
    if (enemy.boss) continue; // i boss hanno già il loro cartellino, più in alto
    plates.track({
      name: enemy.def.name, offset: 1.95, maxDistance: 30, removeOnDeath: true,
      position: () => enemy.pos,
      state: () => ({ name: enemy.def.name, hp: enemy.hp, hpMax: enemy.hpMax ?? enemy.def.hp, dead: enemy.dead === true }),
    });
  }
  for (const boss of g.bosses) {
    plates.track({
      name: boss.name, offset: 3.5, maxDistance: 44, tone: 'boss', removeOnDeath: true,
      position: () => boss.pos,
      state: () => ({ name: boss.name, hp: boss.hp, hpMax: boss.hpMax, dead: boss.dead === true, tone: 'boss' }),
    });
  }
}

/**
 * La barra della salute si è svuotata: si è persa una vita. Il messaggio compare
 * solo se restano vite, perché sull'ultima ci pensa la morte (cambio avatar o
 * schermata di fine). Il flag si consuma sempre, così non resta appeso.
 */
function announceLifeLost(player) {
  if (!player || !player.consumeLifeLost?.()) return false;
  if (player.hp > 0) {
    ui.toast(`Vita persa: barra di nuovo piena, restano ${player.hp} ${player.hp === 1 ? 'vita' : 'vite'}.`, 2600);
  }
  return true;
}

const THROW_COOLDOWN = 0.45;
let throwHintShown = false;
function hintThrowOnce() {
  if (throwHintShown) return;
  throwHintShown = true;
  const shot = shotFor(g.player?.avatar || 'Grisbino');
  ui.toast(touchUi
    ? `COLPO lancia ${shot.name}. Le fette restano punti. I colpi si ricaricano ai checkpoint e abbattendo nemici.`
    : `Q lancia ${shot.name}. Le fette restano punti. I colpi si ricaricano ai checkpoint e abbattendo nemici.`, 2800);
}
  return { THROW_COOLDOWN, announceLifeLost, hintThrowOnce, plates, trackNameplates };
}
