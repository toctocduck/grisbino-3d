// Schermata: Minigiochi. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { LEVELS } from '../levels.js';
import { addSlices } from '../slices.js';
import { POWERUPS, awardPower } from '../powerups.js';
import { recordMinigameResult, recordMinigameStart } from '../progression.js';
import { touchUi } from '../device.js';

export function createMinigameScreen(api) {
  const { g, hint, input, persist, progress, minigames, ui } = api;
function launchMinigame(def, returnTo = 'play') {
  if (!def?.id) return;
  const returnState = returnTo === 'menu' ? 'menu' : 'play';
  if (returnState === 'play' && (!g.world || !g.player || !['play', 'minigame'].includes(g.state))) return;
  if (minigames.active) minigames.stop();
  api.primeAudio(); input.reset(); api.stopMusic(); ui.clearDamage();
  g.state = 'minigame'; document.exitPointerLock?.();
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.done, false);
  ui.show(ui.hud, false); ui.show(hint, false); ui.setBoss(null);
  const record = recordMinigameStart(progress, def); persist();
  minigames.start(def, {
    plays: record.plays,
    onFinish(result) {
      const reward = recordMinigameResult(progress, def, result);
      const messages = [];
      if (reward.pizza > 0) {
        if (returnState === 'play') {
          g.slices = addSlices(g.slices, reward.pizza);
          // La vincita del minigioco ricarica anche i colpi: le fette sono
          // punteggio, le munizioni arrivano dallo stesso premio.
          g.refillAmmo();
          g.tryOpenPortal(false);
          messages.push(`+${reward.pizza} fette bonus, colpi ricaricati`);
        }
        else { progress.bonus.pizzaBank = (Number(progress.bonus.pizzaBank) || 0) + reward.pizza; messages.push(`+${reward.pizza} fette nel prossimo livello`); }
      }
      // Le cariche si guadagnano solo vincendo: una sconfitta non sblocca nulla.
      const power = result.won === true ? awardPower(progress, def.type, def.tier) : null;
      if (power) {
        if (power.gained > 0) messages.push(power.first ? `Potere sbloccato: ${power.name} ×${power.gained}` : `${power.name} +${power.gained} (${power.charges})`);
        else messages.push(`${power.name} già al massimo`);
        if (power.first) g.powerHint = power.id;
      }
      persist();
      return messages.join(' · ');
    },
    onRetry() { launchMinigame(def, returnState); },
    onExit() {
      minigames.stop();
      const hintPower = g.powerHint; g.powerHint = null;
      if (returnState === 'play' && g.world && g.player) {
        g.state = 'play'; input.reset(); ui.show(ui.pause, false); ui.show(ui.hud, true);
        api.primeAudio(); api.startMusic(LEVELS[g.levelIndex].music);
        if (hintPower) {
          const def = POWERUPS[hintPower];
          const how = touchUi ? 'Tocca la sua icona nel HUD per attivarlo.' : `Tasto ${def.keyLabel} per attivarlo.`;
          ui.dialog(def.name, `${def.line} ${how} Le cariche restano anche tra un livello e l'altro.`, 7000);
        }
      } else api.toMenu();
    },
  });
}

  return { launchMinigame };
}
