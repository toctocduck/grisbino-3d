import { $, element } from './dom.js';
import { touchUi } from '../device.js';

// Stato e comandi di base: nodi della pagina, avvisi, danno, fuoco da tastiera.
export class UICore {
  constructor() {
    this.hud = $('hud'); this.toastEl = $('toast'); this.dialogEl = $('dialog'); this.bossEl = $('boss');
    // Pannello laterale della serie di fette: numero grande e due etichette.
    this.streakEl = $('streak');
    // Mirino del colpo a distanza: la posizione la scrive src/main/camera.js.
    this.reticleEl = $('reticle');
    this._reticleOn = false; this._reticleX = null; this._reticleY = null;
    this.streakNum = this.streakEl?.querySelector?.('.streak-num') || null;
    this.damageEl = $('damage-indicator');
    this.menu = $('menu'); this.pause = $('pause'); this.done = $('complete'); this.cards = $('cards');
    this.gameover = $('gameover');
    this.codex = $('codex'); this.collection = $('collection'); this.saves = $('saves');
    this.library = $('library'); this.commands = $('commands'); this.settings = $('settings');
    this.ost = $('ost'); this.ostBody = $('ost-body');
    this.ostButtons = new Map(); this.ostVis = null; this.ostPlayingId = null;
    this.ostHandlers = {};
    this.home = $('home'); this.screen = 'home';
    this.homeHandlers = {}; this.homePlayerId = null;
    this.seekHandlers = {}; this.seekRatios = {}; this.seeking = {};
    this.teamPanel = $('team'); this.wavesover = $('wavesover');
    // Duello Mandello: pannello, HUD, regia e schermata finale.
    this.duelPanel = $('duel'); this.duelHudBox = $('duel-hud'); this.duelCinema = $('duel-cinema');
    this.duelBanner = $('duel-banner'); this.duelResult = $('duel-result'); this.duelPause = $('duel-pause');
    this.bossrush = $('bossrush'); this.bossrushover = $('bossrushover');
    this.cinema = $('cinema'); this.credits = $('credits');
    // Zona 0: pannello della prova e relativo contatore in HUD.
    this.tutorialEl = $('tutorial'); this.tutorialGoalEl = $('tutorial-goal');
    this.onTutorialContinue = () => {};
    this.console = $('cheat-console'); this.consoleLog = $('cheat-log'); this.consoleInput = $('cheat-input');
    this.consoleHistory = []; this.consoleIndex = -1;
    this.viewer = null; this.codexIndex = 0; this.collectionIndex = 0;
    this.bookViewer = null; this.summarizeLibrary = null; this.libraryToken = 0;
    this.collectionButtons = []; this.collectionProgress = null;
    this.teamNames = []; this.teamInfo = null; this.teamFocus = ''; this.teamPortraits = null;
    this.duelInfo = null; this.duelPortraits = null; this.duelHandlers = null; this.duelLast = null;
    // Passo del pannello (squadre, scenario, conferma), scheda in evidenza e
    // disegnatore delle arene: tre cose che restano fra un disegno e l'altro.
    this.duelStage = 'teams'; this.duelFocus = ''; this.duelShots = null;
    // Il palco del personaggio in evidenza e il lucchetto del via: si parte una volta sola.
    this.duelStage3d = null; this.duelStarting = false;
    this.bossRushInfo = null;
    this.cut = null; this.cutIndex = 0;
    this.cinemaScript = null; this.cinemaKey = null;
    this.touchDevice = touchUi;
    this.selectedRegionId = null;
    this.mapMode = 'world';
    this.shakeT = 0; this.damageT = 0; this.damageSide = null; this._toast = 0; this._dlg = 0;
    this._heartsKey = null; this._chargeKey = null; this._levelName = null; this._ruleName = null; this._powersKey = null;
    this._goalKey = null;
    this.onPower = () => {};
    this.onAudio = () => {};
    this.audioMuted = false;
  }
  toast(text, ms = 2200) {
    this.toastEl.textContent = text; this.toastEl.classList.add('show');
    clearTimeout(this._toast); this._toast = setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }
  dialog(name, text, ms = 4800) {
    this.dialogEl.replaceChildren(element('b', '', name), element('span', '', text));
    this.dialogEl.classList.add('show');
    clearTimeout(this._dlg); this._dlg = setTimeout(() => this.dialogEl.classList.remove('show'), ms);
  }
  show(el, on) { if (el) el.classList.toggle('hidden', !on); }

  /** Apre la console dei codici e mette il cursore nella riga di comando. */
  setScreen(name) {
    const screen = String(name || 'none');
    this.screen = screen;
    document.body.dataset.screen = screen;
    return screen;
  }

  /* ---------- raccolta amici (codex) ---------- */
  shake(seconds) { this.shakeT = seconds; }
  showDamage(side, seconds = 0.72) {
    if (!this.damageEl || !['top', 'right', 'bottom', 'left'].includes(side)) return;
    this.damageSide = side;
    this.damageT = Math.max(0.05, Number(seconds) || 0.72);
    this.damageEl.setAttribute('data-active-side', side);
    this.damageEl.classList.add('active');
    for (const edge of this.damageEl.querySelectorAll?.('.damage-edge') || []) {
      edge.classList.toggle('active', edge.dataset.side === side);
    }
  }
  updateDamage(dt) {
    if (this.damageT <= 0) return;
    this.damageT -= Math.max(0, Number(dt) || 0);
    if (this.damageT <= 0) this.clearDamage();
  }
  clearDamage() {
    this.damageT = 0; this.damageSide = null;
    if (!this.damageEl) return;
    this.damageEl.classList.remove('active');
    this.damageEl.setAttribute('data-active-side', '');
    for (const edge of this.damageEl.querySelectorAll?.('.damage-edge') || []) edge.classList.remove('active');
  }
  /**
   * Cuori: sono le vite, non la barra. Restano in cima alla pastiglia, con la
   * barra della salute della vita in corso sotto (`_setHealth`). Un robot non
   * ha cuori: la sua unica vita è la carica, e la pastiglia cambia forma.
   */
  _focusables(container) {
    if (!container) return [];
    return [...container.querySelectorAll('button:not(:disabled), summary, input[type="checkbox"]:not(:disabled)')].filter((el) => {
      if (el.classList.contains('hidden') || el.style.display === 'none' || el.closest('.hidden')) return false;
      const closed = el.closest('details:not([open])');
      return !closed || (el.tagName === 'SUMMARY' && el.parentElement === closed);
    });
  }

  _focus(el) {
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch { el.focus(); }
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  focusStep(container, direction) {
    const items = this._focusables(container);
    if (!items.length) return;
    const current = items.indexOf(document.activeElement);
    const next = current < 0 ? (direction < 0 ? items.length - 1 : 0) : (current + direction + items.length) % items.length;
    this._focus(items[next]);
  }

  activateFocus(container) {
    const items = this._focusables(container);
    if (!items.length) return;
    const target = items.includes(document.activeElement) ? document.activeElement : items[0];
    this._focus(target);
    target.click();
  }

}
