import { UICore } from './core.js';
import { hudScreen } from './hud.js';
import { menuScreen } from './menu.js';
import { panelsScreen } from './panels.js';
import { codexScreen } from './codex.js';
import { ostScreen } from './ost.js';
import { wavesScreen } from './waves.js';
import { teamScreen } from './team.js';
import { duelScreen } from './duel.js';
import { duelArenaScreen } from './duel-arena.js';
import { duelStageScreen } from './duel-stage.js';
import { duelHudScreen } from './duel-hud.js';
import { consoleScreen } from './console.js';
import { cinemaScreen } from './cinema.js';
import { creditsScreen } from './credits.js';
import { tutorialScreen } from './tutorial.js';
import { settingsScreen } from './settings.js';

// La classe pubblica si compone di pezzi: ogni schermata è un file, e il
// costruttore resta in core.js. Se un metodo finisce nel file sbagliato si
// vede dal nome del file, non dal numero di riga.
export class UI extends UICore {}
Object.assign(UI.prototype, hudScreen, menuScreen, panelsScreen, codexScreen, ostScreen, wavesScreen, teamScreen, duelScreen, duelArenaScreen, duelStageScreen, duelHudScreen, consoleScreen, cinemaScreen, creditsScreen, tutorialScreen, settingsScreen);
