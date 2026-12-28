// Schermata: Lezione. Estratta da src/main.js.
//
// Zona 0. Ogni volta che una lezione insegna qualcosa di nuovo il gioco si
// ferma, un avviso dice cosa provare e come, e il contatore in HUD dice quante
// volte è riuscito. Il modello dei testi e delle soglie sta in src/tutorial.js,
// che è solo dati e funzioni pure: qui c'è il pezzo che parla con il gioco
// (input, avvisi, guardie di scena, portale).
//
// Regola dei tutorial classici: si insegna una cosa per volta, la si fa davvero,
// e finché l'avviso è aperto il gioco resta fermo. Così si legge senza essere
// colpiti e nessun tasto premuto per leggere diventa un comando.
//
// Confine: tutto ciò che arriva da fuori passa da `api`. Qui dentro non c'è
// nessun riferimento al bootstrap.
import { Enemy } from '../entities.js';
import { createTutorial, tutorialProgress, tutorialStep, tutorialTick, tutorialTraining } from '../tutorial.js';
import { touchDevice } from '../device.js';

/** Guardie di scena per la prova dello scudo: due, una per lato. */
const GUARD_COUNT = 2;
/** Secondi prima che l'avviso accetti il tasto che lo chiude. */
const PROMPT_DELAY = 0.35;

export function createTutorialScreen(api) {
  const { audio, fx, g, input, ui } = api;

  /** Un segnale della lezione, in coda per il prossimo giro di `updateTutorial`. */
  function tutorialEvent(tag) {
    const name = String(tag || '');
    if (!name) return;
    if (!Array.isArray(g.tutorialQueue)) g.tutorialQueue = [];
    // Un segnale per fotogramma: tenerlo doppio non accorcia nessun conto.
    if (!g.tutorialQueue.includes(name)) g.tutorialQueue.push(name);
  }

  /**
   * Apre la lezione di un livello. Fuori dalla zona 0 la chiamata non fa niente
   * e spegne gli avvisi rimasti da una tappa precedente.
   */
  function startTutorial(def) {
    const id = def?.id || '';
    g.tutorialQueue = [];
    g.tutorialGuards = [];
    g.tutorialPrompt = null;
    g.onHarmlessHit = () => tutorialEvent('bossHit');
    g.trainingPowers = tutorialTraining(id);
    const state = createTutorial(id);
    g.tutorial = state.steps.length ? state : null;
    if (!g.tutorial) { ui.setTutorialGoal(null); ui.hideTutorial(); return null; }
    openPrompt(tutorialStep(g.tutorial));
    return g.tutorial;
  }

  /** L'avviso con l'obiettivo: titolo, testo e riga per andare avanti. */
  function openPrompt(step) {
    if (!step) return;
    const row = tutorialProgress(g.tutorial);
    g.tutorialPrompt = { step, row, t: 0, tap: false };
    spawnGuards(step);
    ui.setTutorialGoal(row);
    ui.showTutorial({ title: step.title, text: step.text, row, touch: touchDevice });
    audio.sfx('bell');
  }

  function closePrompt() {
    if (!g.tutorialPrompt) return;
    g.tutorialPrompt = null;
    // Il tasto che chiude l'avviso non è una prova, e non deve nemmeno diventare
    // un salto: la coda riparte vuota e il tasto viene consumato qui.
    g.tutorialQueue = [];
    input.consume?.('Space', 'Enter', 'NumpadEnter');
    ui.hideTutorial();
  }

  /** Vero mentre un avviso è aperto: il gioco resta fermo. */
  function tutorialBlocking() {
    return Boolean(g.tutorialPrompt);
  }

  /** Il tocco sul pannello vale come SPAZIO, per chi gioca dal telefono. */
  function tutorialContinue() {
    if (g.tutorialPrompt) g.tutorialPrompt.tap = true;
  }

  /**
   * Un giro della lezione. Da chiamare a ogni fotogramma di gioco: se l'avviso è
   * aperto legge solo l'input che lo chiude, altrimenti fa avanzare gli
   * obiettivi con i segnali arrivati in questo fotogramma.
   */
  function updateTutorial(dt) {
    const state = g.tutorial;
    if (!state || state.finished || g.state !== 'play') return;
    const prompt = g.tutorialPrompt;
    if (prompt) {
      prompt.t += dt;
      if (prompt.t < PROMPT_DELAY) return;
      if (prompt.tap === true || input.hit('Space', 'Enter', 'NumpadEnter')) closePrompt();
      return;
    }
    // Le guardie della prova dello scudo si rimettono in scena se il giocatore
    // le abbatte prima di farsi toccare: senza, l'obiettivo resterebbe aperto
    // per sempre e il portale con lui.
    ensureGuards(tutorialStep(state));
    const tags = Array.isArray(g.tutorialQueue) ? g.tutorialQueue.splice(0) : [];
    const result = tutorialTick(state, tags, dt);
    if (!result.completed) return;
    completeStep(result.completed, result);
  }

  function completeStep(step, result) {
    audio.sfx('powerup');
    if (g.player) fx.ring(g.player.p.clone().setY(g.player.p.y + 1.1), 0xffd23a, 2.4, 0.3);
    if (step.clear === 'guards') clearGuards();
    if (result.finished) { finishTutorial(); return; }
    ui.toast(`Prova superata: ${step.title}.`, 1600);
    openPrompt(result.step);
  }

  function finishTutorial() {
    g.tutorialQueue = [];
    g.tutorialPrompt = null;
    ui.hideTutorial();
    ui.setTutorialGoal(null);
    clearGuards();
    const state = g.tutorial;
    if (state) state.finished = true;
    audio.sfx('win');
    ui.toast(state?.steps?.length
      ? `Prove finite: ${state.steps.length} su ${state.steps.length}. Il portale è aperto.`
      : 'Il portale è aperto.', 3600);
    g.tryOpenPortal();
  }

  /** Le due guardie che servono alla prova dello scudo. Non sono nemiche di trama. */
  function spawnGuards(step, howMany = GUARD_COUNT) {
    if (step?.spawn !== 'guards') return;
    const player = g.player;
    if (!player) return;
    const alive = g.tutorialGuards.filter((guard) => !guard.dead).length;
    const missing = Math.max(0, Math.min(howMany, GUARD_COUNT - alive));
    for (let i = 0; i < missing; i++) {
      const side = i === 0 ? 1 : -1;
      const pos = player.p.clone();
      pos.x += side * 3.4; pos.z -= 2.2;
      const def = { kind: 'guard', name: 'Guardia di scena', color: 0x3e6ab8, weak: 'both', speed: 1.7, hp: 1 };
      const guard = new Enemy(g, def, pos);
      g.enemies.push(guard);
      // Le morte escono dall'elenco, così il conto delle vive resta onesto.
      g.tutorialGuards = g.tutorialGuards.filter((other) => !other.dead);
      g.tutorialGuards.push(guard);
    }
    if (missing && alive === 0) ui.toast('Due guardie di scena: servono per la prova dello scudo.', 2600);
  }

  /** Rimpingua le guardie della prova, se ne mancano. */
  function ensureGuards(step) {
    if (step?.spawn !== 'guards') return;
    const alive = g.tutorialGuards.filter((guard) => !guard.dead).length;
    if (alive >= GUARD_COUNT) return;
    spawnGuards(step);
  }

  function clearGuards() {
    const guards = Array.isArray(g.tutorialGuards) ? g.tutorialGuards : [];
    for (const guard of guards) {
      if (guard.dead) continue;
      guard.dead = true; guard.dispose?.(g);
    }
    if (guards.length && Array.isArray(g.enemies)) g.enemies = g.enemies.filter((enemy) => !guards.includes(enemy));
    g.tutorialGuards = [];
  }

  /** Vero se la lezione ha ancora prove aperte: il portale aspetta. */
  function tutorialLeft() {
    return Boolean(g.tutorial && g.tutorial.finished !== true);
  }

  ui.onTutorialContinue = tutorialContinue;

  return { clearGuards, startTutorial, tutorialBlocking, tutorialContinue, tutorialEvent, tutorialLeft, updateTutorial };
}
