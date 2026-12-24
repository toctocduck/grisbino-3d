import { LEVELS, LEVEL_BLOCKS, INTRO_BLOCK, INTRO_LEVELS, NEW_LEVELS, LEGACY_LEVELS, CHARACTERS } from './levels.js';
import { natureSummary } from './affinity.js';
import { WAVES_TITLE, WAVES_SQUAD_MAX, WAVES_ZONES } from './waves.js';
import { BOSS_RUSH_TITLE, BOSS_RUSH_BOSSES, mutatorSummary, normalizeBossRushRecord } from './boss-rush.js';
import { commandGroups } from './commands.js';
import { COLLECTIBLES, collectionSummary } from './collectibles.js';
import { codexEntry, hiddenCodexEntry, bossCodexEntries } from './codex.js';
import { cinemaAt } from './cinema.js';
import { sceneMarkup } from './cutscenes.js';
import { PanelViewer } from './panel-viewer.js';
import { levelLock, resumeLevelIndex } from './progression.js';
import { bootStageLabel, bootsShownFor } from './intro.js';
import { MINIGAMES } from './minigame-core.js';
import { sliceLabel, sliceStreakLabel, STREAK_MIN_SHOWN } from './slices.js';
import { touchUi } from './device.js';
import { dailyCode, dailyLabel, dailyTime, dailyRecordFor } from './daily.js';
import { OST_GROUPS, OST_TRACKS, ostTrack } from './ost.js';
import { createOstVisualizer } from './ost-visualizer.js';
import { OST_MODES, OST_MODE_DEFAULT, ostClock, ostMode, ostSeekRatio } from './ost-player.js';
import {
  MAP_REGIONS, MAP_VIEWBOX, MAP_ROUTE, ARCHIVE_ROUTE, ZONE_VIEWBOX,
  mapRegionState, currentMapRegion, zoneStopPoints, zoneRoutePath, getMapRegion,
} from './map.js';

const $ = (id) => document.getElementById(id);
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const svgElement = (tag, attributes) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
};
const hudIcon = (name, modifier = '') => {
  const svg = svgElement('svg', {
    class: `hud-icon hud-icon-${name}${modifier ? ` ${modifier}` : ''}`,
    viewBox: '0 0 32 32', 'aria-hidden': 'true', focusable: 'false',
  });
  const outline = { stroke: '#181018', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  if (name === 'heart') {
    svg.appendChild(svgElement('path', {
      class: 'heart-shape',
      d: 'M16 28 C13 25 3 18 3 10.5 C3 4.5 10.5 2 14 6 L16 8 L18 6 C21.5 2 29 4.5 29 10.5 C29 18 19 25 16 28 Z',
    }));
  } else if (name === 'pizza') {
    svg.appendChild(svgElement('path', { class: 'pizza-slice', d: 'M6 10 L26 10 L16 29 Z', fill: '#ffd23a', ...outline }));
    svg.appendChild(svgElement('path', { class: 'pizza-crust', d: 'M4 4 Q16 0 28 4 L27 11 Q16 7 5 11 Z', fill: '#d98a3a', ...outline }));
    for (const [cx, cy, r] of [[13, 15, 2], [19, 17, 2], [15, 23, 1.7]]) {
      svg.appendChild(svgElement('circle', { class: 'pizza-topping', cx, cy, r, fill: '#c83232' }));
    }
  } else if (name === 'shield') {
    svg.appendChild(svgElement('path', {
      class: 'shield-shell',
      d: 'M16 2 L28 6.5 V16 C28 23 22 27.5 16 30 C10 27.5 4 23 4 16 V6.5 Z',
      fill: '#f4f0e8', ...outline,
    }));
    svg.appendChild(svgElement('path', { class: 'shield-cross', d: 'M16 9 V23', stroke: '#d98a3a', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    svg.appendChild(svgElement('circle', { class: 'shield-hole', cx: 11, cy: 13, r: 1.8, fill: '#d98a3a' }));
  } else if (name === 'infinity') {
    svg.appendChild(svgElement('path', {
      class: 'infinity-loop',
      d: 'M10.5 10 C4 10 4 22 10.5 22 C15.5 22 16.5 10 21.5 10 C28 10 28 22 21.5 22 C16.5 22 15.5 10 10.5 10 Z',
      fill: 'none', stroke: '#d98a3a', 'stroke-width': 3.4, 'stroke-linejoin': 'round',
    }));
  } else if (name === 'relic') {
    svg.appendChild(svgElement('path', {
      class: 'relic-shape',
      d: 'M16 3 L27 11 L23 27 L9 27 L5 11 Z',
      fill: '#8ad0e8', ...outline,
    }));
    svg.appendChild(svgElement('path', { d: 'M16 3 L16 27 M5 11 L27 11', stroke: '#2a5a72', 'stroke-width': 1.6, fill: 'none' }));
  } else if (name === 'door') {
    svg.appendChild(svgElement('rect', { class: 'door-shape', x: 5, y: 4, width: 22, height: 24, fill: '#d98a3a', ...outline }));
    svg.appendChild(svgElement('circle', { cx: 22, cy: 17, r: 2.2, fill: '#3a2a18' }));
    svg.appendChild(svgElement('path', { d: 'M11 4 V10 H21 V4', fill: '#8ad0e8', ...outline }));
  } else if (name === 'wind') {
    for (const d of ['M3 11 H20 C24 11 24 5 20 5', 'M3 17 H24 C29 17 29 24 24 24', 'M6 23 H15']) {
      svg.appendChild(svgElement('path', { class: 'wind-line', d, fill: 'none', stroke: '#2a6ad2', 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
    }
  } else if (name === 'ammo') {
    // Il colpo del personaggio: una pallottola tonda con le righe di velocità.
    svg.appendChild(svgElement('circle', { class: 'ammo-ball', cx: 21, cy: 16, r: 7, fill: '#c8ccd6', ...outline }));
    for (const y of [10, 16, 22]) {
      svg.appendChild(svgElement('path', { class: 'ammo-trail', d: `M3 ${y} H10`, fill: 'none', stroke: '#8a8a96', 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
    }
  } else if (name === 'battery') {
    // Batteria del robot: guscio, terminale e livello interno. Il livello è
    // l'unico pezzo che cambia, e la sua larghezza la scrive _setCharge, così
    // l'icona si riempie insieme alla barra e alla percentuale.
    svg.appendChild(svgElement('rect', { class: 'battery-shell', x: 3, y: 7, width: 24, height: 18, rx: 3, fill: '#f4f0e8', ...outline }));
    svg.appendChild(svgElement('rect', { class: 'battery-tip', x: 27.5, y: 12, width: 3.5, height: 8, rx: 1.2, fill: '#f4f0e8', ...outline }));
    svg.appendChild(svgElement('rect', { class: 'battery-level', x: 6.5, y: 10.5, width: BATTERY_LEVEL_WIDTH, height: 11, rx: 1.2, fill: '#4ac85a' }));
  } else if (name === 'friends') {
    svg.appendChild(svgElement('circle', { cx: 23, cy: 9, r: 3.5, fill: '#ffd23a', ...outline }));
    svg.appendChild(svgElement('path', { d: 'M18 27 V21 C18 16 29 16 29 21 V27 Z', fill: '#e88a3a', ...outline }));
    svg.appendChild(svgElement('circle', { cx: 11, cy: 7, r: 4.5, fill: '#f0c9a0', ...outline }));
    svg.appendChild(svgElement('path', { d: 'M3 28 V20 C3 13 19 13 19 20 V28 Z', fill: '#5a8fd8', ...outline }));
  } else {
    throw new Error(`Icona HUD sconosciuta: ${name}`);
  }
  return svg;
};
/**
 * Icona dell'audio per le schermate ferme: cassa con le onde quando si sente,
 * cassa con la croce quando è spento. Le due parti stanno sempre nel disegno e
 * il CSS spegne quella che non serve, così cambiare stato non ricostruisce il
 * nodo e il pulsante non perde il fuoco.
 */
const audioIcon = () => {
  const svg = svgElement('svg', { class: 'audio-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  const ink = { stroke: '#181018', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  svg.appendChild(svgElement('path', { class: 'audio-body', d: 'M3 9.4 H7 L12 4.8 V19.2 L7 14.6 H3 Z', fill: '#ffd23a', ...ink }));
  svg.appendChild(svgElement('path', { class: 'audio-wave audio-wave-near', d: 'M15 9 C16.4 10.2 16.4 13.8 15 15', fill: 'none', ...ink }));
  svg.appendChild(svgElement('path', { class: 'audio-wave audio-wave-far', d: 'M17.6 6.4 C20.4 9 20.4 15 17.6 17.6', fill: 'none', ...ink }));
  svg.appendChild(svgElement('path', { class: 'audio-slash', d: 'M15.2 8.4 L21.6 15.6 M21.6 8.4 L15.2 15.6', fill: 'none', stroke: '#c83232', 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
  return svg;
};

/** Larghezza in unità del viewBox del livello interno dell'icona batteria. */
const BATTERY_LEVEL_WIDTH = 17;
const timeText = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.max(0, Math.floor(seconds % 60))).padStart(2, '0')}`;

export class UI {
  constructor() {
    this.hud = $('hud'); this.toastEl = $('toast'); this.dialogEl = $('dialog'); this.bossEl = $('boss');
    // Pannello laterale della serie di fette: numero grande e due etichette.
    this.streakEl = $('streak');
    this.streakNum = this.streakEl?.querySelector?.('.streak-num') || null;
    this.damageEl = $('damage-indicator');
    this.menu = $('menu'); this.pause = $('pause'); this.done = $('complete'); this.cards = $('cards');
    this.gameover = $('gameover');
    this.codex = $('codex'); this.collection = $('collection'); this.saves = $('saves');
    this.library = $('library'); this.commands = $('commands');
    this.ost = $('ost'); this.ostBody = $('ost-body');
    this.ostButtons = new Map(); this.ostVis = null; this.ostPlayingId = null;
    this.ostHandlers = {};
    this.home = $('home'); this.screen = 'home';
    this.homeHandlers = {}; this.homePlayerId = null;
    this.seekHandlers = {}; this.seekRatios = {}; this.seeking = {};
    this.waves = $('waves'); this.wavesover = $('wavesover');
    this.bossrush = $('bossrush'); this.bossrushover = $('bossrushover');
    this.cinema = $('cinema'); this.credits = $('credits');
    this.console = $('cheat-console'); this.consoleLog = $('cheat-log'); this.consoleInput = $('cheat-input');
    this.consoleHistory = []; this.consoleIndex = -1;
    this.viewer = null; this.codexIndex = 0; this.collectionIndex = 0;
    this.bookViewer = null; this.summarizeLibrary = null; this.libraryToken = 0;
    this.collectionButtons = []; this.collectionProgress = null;
    this.waveSquad = []; this.wavesInfo = null; this.bossRushInfo = null;
    this.cut = null; this.cutIndex = 0;
    this.cinemaScript = null; this.cinemaKey = null;
    this.touchDevice = touchUi;
    this.selectedRegionId = null;
    this.mapMode = 'world';
    this.shakeT = 0; this.damageT = 0; this.damageSide = null; this._toast = 0; this._dlg = 0;
    this._heartsKey = null; this._chargeKey = null; this._levelName = null; this._ruleName = null; this._powersKey = null;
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
  setBoss(name, frac) {
    if (name == null) { this.bossEl.classList.remove('show'); return; }
    this.bossEl.classList.add('show');
    this.bossEl.querySelector('.n').textContent = name;
    this.bossEl.querySelector('.f').style.width = Math.max(0, frac * 100) + '%';
  }
  setRule(ruleName) {
    const name = String(ruleName || '').trim();
    const node = this.hud.querySelector('.rule');
    if (this._ruleName !== name) {
      const label = name ? `Regola della zona: ${name}` : '';
      node.textContent = name ? `Regola: ${name}` : '';
      node.title = label;
      node.setAttribute('aria-label', label);
      this._ruleName = name;
    }
    node.classList.toggle('hidden', !name);
  }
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
  _setHearts(hp, hpMax, robot = false) {
    const node = this.hud.querySelector('.hp');
    if (!node) return;
    node.classList.toggle('robot', robot === true);
    if (robot) {
      const hearts = node.querySelector('.hearts');
      if (hearts) hearts.replaceChildren();
      this._heartsKey = 'robot';
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', 'Robot: nessun cuore, conta la carica');
      return;
    }
    const max = Math.max(0, Math.floor(Number(hpMax) || 0));
    const current = Math.min(max, Math.max(0, Math.floor(Number(hp) || 0)));
    const key = `${current}/${max}`;
    if (this._heartsKey !== key) {
      let hearts = node.querySelector('.hearts');
      if (!hearts) { hearts = element('span', 'hearts'); node.appendChild(hearts); }
      const icons = [];
      for (let index = 0; index < max; index++) {
        icons.push(hudIcon('heart', index < current ? 'heart-full' : 'heart-empty'));
      }
      hearts.replaceChildren(...icons);
      this._heartsKey = key;
    }
    node.classList.toggle('many', max > 5);
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', `Vite rimaste: ${current} su ${max}`);
  }

  /**
   * Barra della salute di una vita: una tacca per punto. A zero si perde un
   * cuore, non la partita, quindi la barra può essere vuota con le vite ancora
   * piene.
   */
  _setHealth(health, healthMax) {
    const node = this.hud.querySelector('.hp');
    if (!node) return;
    const max = Math.max(0, Math.floor(Number(healthMax) || 0));
    const current = Math.min(max, Math.max(0, Math.floor(Number(health) || 0)));
    let bar = node.querySelector('.health');
    if (!bar) { bar = element('span', 'health'); node.appendChild(bar); }
    const key = `${current}/${max}`;
    if (this._healthKey !== key) {
      const ratio = max > 0 ? current / max : 0;
      bar.dataset.tone = current <= 0 ? 'empty' : ratio > 0.75 ? 'good' : ratio > 0.4 ? 'warn' : 'bad';
      const pips = [];
      for (let index = 0; index < max; index++) {
        pips.push(element('span', `pip ${index < current ? 'full' : 'empty'}`));
      }
      bar.replaceChildren(...pips);
      this._healthKey = key;
    }
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', `Salute della vita in corso: ${current} su ${max}`);
  }
  /**
   * Carica di un robot: icona della batteria, barra continua e percentuale,
   * come la batteria di un telefono. Acceso, la percentuale è la carica che ha
   * (tre tacche diventano 33, 67 e 100 per cento). Spento a ricaricare, la
   * percentuale sale da 0 a 100 mentre il tempo passa, invece di essere un
   * conto alla rovescia al contrario; i secondi che mancano restano nel titolo
   * e nell'etichetta per gli screen reader.
   */
  _setCharge(charge, chargeMax, stall = 0, stallMax = 0) {
    const node = this.hud.querySelector('.hp');
    if (!node) return;
    const max = Math.max(1, Math.floor(Number(chargeMax) || 1));
    const current = Math.min(max, Math.max(0, Math.floor(Number(charge) || 0)));
    let bar = node.querySelector('.charge');
    if (!bar) {
      bar = element('span', 'charge');
      bar.appendChild(hudIcon('battery', 'charge-battery'));
      bar.appendChild(element('span', 'charge-track'));
      node.appendChild(bar);
    }
    let icon = bar.querySelector('.charge-battery');
    if (!icon) {
      icon = hudIcon('battery', 'charge-battery');
      if (bar.insertBefore) bar.insertBefore(icon, bar.firstChild ?? null); else bar.appendChild(icon);
    }
    let track = bar.querySelector('.charge-track');
    if (!track) { track = element('span', 'charge-track'); bar.appendChild(track); }
    let fill = track.querySelector('.charge-fill');
    if (!fill) { fill = element('span', 'charge-fill'); track.appendChild(fill); }
    let value = bar.querySelector('.charge-value');
    if (!value) { value = element('span', 'charge-value'); bar.appendChild(value); }
    const remaining = Math.max(0, Number(stall) || 0);
    const stalled = remaining > 0;
    const full = Math.max(1, Number(stallMax) || 1);
    // Il verso che conta: spento, la carica cresce col tempo che passa.
    const ratio = stalled
      ? Math.min(1, Math.max(0, (full - remaining) / full))
      : Math.min(1, Math.max(0, current / max));
    const percent = Math.round(ratio * 100);
    const seconds = Math.ceil(remaining);
    const key = `${percent}/${stalled ? 'stall' : 'on'}`;
    if (this._chargeKey !== key) {
      bar.dataset.tone = stalled ? 'stalled' : ratio > 0.66 ? 'good' : ratio > 0.33 ? 'warn' : 'bad';
      fill.style.width = `${percent}%`;
      value.textContent = `${percent}%`;
      const level = icon.querySelector?.('.battery-level');
      if (level) level.setAttribute('width', String(Math.round(BATTERY_LEVEL_WIDTH * ratio * 10) / 10));
      this._chargeKey = key;
    }
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', stalled
      ? `Ricarica: ${percent} per cento, ${seconds} secondi al pieno`
      : `Carica: ${percent} per cento, ${current} su ${max}`);
    bar.title = stalled ? `Ricarica in corso: ${seconds}s al pieno` : `Carica ${percent}%`;
  }

  _setIconStat(selector, icon, value, label) {
    const node = this.hud.querySelector(selector);
    // Un HUD ridotto (test, pannelli) può non avere quella statistica: non è un
    // errore, si aggiorna quello che c'è.
    if (!node) return;
    let number = node.querySelector('.hud-number');
    if (!number) {
      number = element('span', 'hud-number');
      node.replaceChildren(hudIcon(icon), number);
    }
    number.textContent = String(value);
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', label);
  }
  /** Righe dei poteri temporanei: solo quelli sbloccati, con cariche o secondi. */
  setPowerups(list) {
    const node = this.hud.querySelector('.powerups');
    if (!node) return;
    const items = Array.isArray(list) ? list.filter((power) => power && power.unlocked) : [];
    node.classList.toggle('hidden', items.length === 0);
    const key = items.map((power) => `${power.id}:${power.charges}:${Math.ceil(Number(power.remaining) || 0)}`).join('|');
    if (key === this._powersKey) return;
    this._powersKey = key;
    node.replaceChildren(...items.map((power) => this._powerChip(power)));
  }

  _powerChip(power) {
    const active = Number(power.remaining) > 0;
    const charges = Math.max(0, Math.floor(Number(power.charges) || 0));
    const button = element('button', `power power-${power.id}`);
    button.type = 'button';
    button.dataset.power = power.id;
    button.tabIndex = -1;
    button.classList.toggle('active', active);
    button.classList.toggle('off', !active && charges === 0);
    button.appendChild(hudIcon(power.icon || 'shield', `power-icon-${power.id}`));
    button.appendChild(element('span', 'power-count', active ? `${Math.ceil(Number(power.remaining))}s` : String(charges)));
    button.setAttribute('aria-label', String(power.label || power.id));
    button.title = String(power.label || power.id);
    button.addEventListener?.('click', () => { button.blur?.(); this.onPower?.(power.id); });
    return button;
  }

  setHud(state) {
    const robot = state.robot === true;
    this._setHearts(state.hp, state.hpMax, robot);
    // Un robot non ha la barra della salute: la sua vita è la carica.
    if (robot) this._setCharge(state.health, state.healthMax, state.stall, state.stallMax);
    else this._setHealth(state.health, state.healthMax);
    // Un contatore solo: le fette raccolte sono le munizioni dei lanci.
    const slices = Math.max(0, Math.floor(Number(state.slices) || 0));
    const slicesInfinite = state.slicesInfinite === true;
    this._setIconStat('.gems', 'pizza', slicesInfinite ? '∞' : slices, sliceLabel(slices, slicesInfinite));
    const friendsTotal = Math.max(0, Math.floor(Number(state.friendsTotal) || 0));
    const friends = Math.min(friendsTotal, Math.max(0, Math.floor(Number(state.friends) || 0)));
    this._setIconStat('.friends', 'friends', `${friends}/${friendsTotal}`, `Amici liberati: ${friends} su ${friendsTotal}`);
    // Nella corsa del giorno gli amici non esistono: il contatore si nasconde
    // invece di restare lì a dire zero su zero.
    const friendsChip = this.hud.querySelector('.friends');
    if (friendsChip) friendsChip.classList.toggle('hidden', state.friendsHidden === true);
    // I colpi del personaggio: seconda risorsa, separata dalle fette.
    const ammoMax = Math.max(1, Math.floor(Number(state.ammoMax) || 30));
    const ammo = Math.min(ammoMax, Math.max(0, Math.floor(Number(state.ammo) || 0)));
    const ammoInfinite = state.ammoInfinite === true;
    this._setIconStat('.ammo', 'ammo', ammoInfinite ? '∞' : `${ammo}/${ammoMax}`,
      ammoInfinite ? 'Colpi illimitati' : (state.ammoLabel || `Colpi: ${ammo} su ${ammoMax}`));
    this.setPowerups(state.powerups);
    const level = String(state.level || '');
    const levelNode = this.hud.querySelector('.lvl');
    if (this._levelName !== level) {
      levelNode.textContent = level;
      levelNode.title = level;
      this._levelName = level;
    }
    levelNode.setAttribute('aria-label', `Livello: ${level}`);
    const goal = this.hud.querySelector('.goal');
    goal.classList.toggle('hidden', !state.gemGoal);
    goal.textContent = `Indizi ${Math.min(state.goalCount ?? state.slices, state.gemGoal || 0)}/${state.gemGoal || 0}`;
    const timer = this.hud.querySelector('.timer');
    timer.classList.toggle('hidden', !Number.isFinite(state.timeLeft));
    timer.textContent = `Tempo ${timeText(state.timeLeft || 0)}`;
    timer.classList.toggle('urgent', Number.isFinite(state.timeLeft) && state.timeLeft <= 30);
    const wind = this.hud.querySelector('.wind');
    wind.classList.toggle('hidden', !state.windEnabled);
    wind.textContent = Math.abs(state.wind || 0) < 0.08 ? 'Vento: calma' : `Vento ${state.wind > 0 ? '+' : '-'}${Math.abs(state.wind).toFixed(1)}`;
    this.setStreak(state.streak);
  }

  /**
   * Contatore laterale della serie di fette. Non è il totale del livello: il
   * numero vale solo per le fette raccolte di seguito, e quando la serie si
   * chiude il pannello mostra il totale per un attimo e poi sparisce.
   */
  setStreak(state) {
    const node = this.streakEl;
    if (!node) return;
    const tally = Math.max(0, Math.floor(Number(state?.count) || 0));
    const live = state?.live === true;
    const shown = tally >= STREAK_MIN_SHOWN;
    if (this._streakTally !== tally) {
      this._streakTally = tally;
      if (this.streakNum) this.streakNum.textContent = String(tally);
      // Il numero «sporca» il muro a ogni fetta: l'animazione riparte da capo.
      if (shown && tally > 1) {
        node.classList.remove('bump');
        void node.offsetWidth;
        node.classList.add('bump');
      }
    }
    node.classList.toggle('hidden', !shown);
    node.classList.toggle('cooling', shown && !live);
    if (shown) node.setAttribute('aria-label', sliceStreakLabel({ count: tally }));
  }
  show(el, on) { if (el) el.classList.toggle('hidden', !on); }

  /** Apre la console dei codici e mette il cursore nella riga di comando. */
  openConsole() {
    if (!this.console) return false;
    this.show(this.console, true);
    this.consoleInput?.focus();
    this.consoleInput?.select?.();
    return true;
  }

  closeConsole() {
    this.show(this.console, false);
    this.consoleInput?.blur?.();
  }

  /** Scrive una riga nel registro della console: 'out', 'in' oppure 'err'. */
  consoleWrite(text, tone = 'out') {
    const log = this.consoleLog;
    if (!log) return;
    const lines = String(text ?? '').split('\n');
    for (const line of lines) log.appendChild(element('p', `console-line console-${tone}`, line));
    while (log.children.length > 120) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  consoleClear() { this.consoleLog?.replaceChildren(); }

  /** Storico dei comandi, con frecce su e giù come in un terminale. */
  consoleRemember(line) {
    const text = String(line ?? '').trim();
    if (!text) return;
    if (this.consoleHistory[this.consoleHistory.length - 1] !== text) this.consoleHistory.push(text);
    if (this.consoleHistory.length > 50) this.consoleHistory.shift();
    this.consoleIndex = this.consoleHistory.length;
  }

  consoleHistoryEntry(step) {
    if (this.consoleHistory.length === 0) return '';
    const next = Math.max(0, Math.min(this.consoleHistory.length, (Number(this.consoleIndex) || 0) + step));
    this.consoleIndex = next;
    return this.consoleHistory[next] ?? '';
  }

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

  _levelCard(level, index, label, progress, onPlay, compact = false) {
    const lock = levelLock(index, progress);
    const best = progress.best[level.id];
    const card = element('button', 'card' + (lock.locked ? ' locked' : '') + (best?.done ? ' done' : ''));
    card.type = 'button'; card.disabled = lock.locked;
    card.dataset.levelId = level.id; card.dataset.levelIndex = String(index);
    const title = label ? `${label}. ${level.name}` : level.name;
    card.appendChild(element('h3', '', title));
    if (!compact) card.appendChild(element('p', '', level.sub));
    let detail;
    if (lock.locked) detail = `Bloccato: ${lock.reason}`;
    else {
      const parts = [best?.done ? 'Completato' : best ? 'In corso' : 'Mai giocato'];
      if (best) parts.push(`fette ${best.gems || 0}`, `amici ${best.friends || 0}`);
      if (level.minigame) {
        const record = progress.minigames[level.minigame.id];
        if (Number(record?.plays) > 0) {
          parts.push(`porta ${MINIGAMES[level.minigame.type].name} T${level.minigame.tier}`);
          if (record.won) parts.push('bonus vinto');
        }
      }
      detail = parts.join(' · ');
    }
    if (compact) {
      const shortDetail = lock.locked ? `Bloccato: ${lock.reason}` : best?.done ? 'Completato' : best ? 'In corso' : 'Da giocare';
      card.classList.add('zone-stop-card');
      card.appendChild(element('small', '', shortDetail));
      card.setAttribute('aria-label', `${title}. ${level.sub}. ${detail}`);
      card.title = `${level.sub} · ${detail}`;
    } else {
      card.appendChild(element('small', '', detail));
    }
    if (!lock.locked) card.addEventListener('click', () => onPlay(index));
    return card;
  }

  _centerMapPoint(scroller, map, point, viewBox) {
    const mapWidth = Number(map.clientWidth), viewportWidth = Number(scroller.clientWidth);
    if (!Number.isFinite(mapWidth) || !Number.isFinite(viewportWidth) || viewportWidth <= 0 || mapWidth <= viewportWidth) return;
    scroller.scrollLeft = Math.max(0, point.x / viewBox.width * mapWidth - viewportWidth / 2);
  }

  _centerMapRegion(scroller, world, region) {
    this._centerMapPoint(scroller, world, region, MAP_VIEWBOX);
  }

  _buildWorldMap(progress, selectedId, currentId, onSelect) {
    const panel = element('section', 'map-world-panel');
    panel.setAttribute('aria-labelledby', 'world-map-title');
    const heading = element('div', 'map-section-heading');
    const title = element('h2', '', 'Mappa globale di Furryland'); title.id = 'world-map-title';
    heading.appendChild(title);
    heading.appendChild(element('p', '', 'Scegli una regione per aprire la sua sotto-mappa e riprendere dalle cinque tappe.'));
    panel.appendChild(heading);

    const scroller = element('div', 'world-map-scroll');
    scroller.tabIndex = 0;
    scroller.setAttribute('role', 'region');
    scroller.setAttribute('aria-label', 'Mappa globale delle regioni. Su schermi stretti scorri orizzontalmente.');
    const world = element('div', 'world-map');
    const svg = svgElement('svg', {
      class: 'world-map-svg', viewBox: `0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`,
      'aria-hidden': 'true', focusable: 'false',
    });
    // Isole, alberi e montagne sono vettoriali e originali: nessun asset dei giochi di riferimento.
    const landmasses = [
      'M 20 190 L 50 90 L 160 40 L 300 80 L 360 180 L 300 260 L 130 280 L 40 250 Z',
      'M 350 150 L 420 60 L 570 80 L 640 170 L 580 250 L 430 250 Z',
      'M 620 150 L 740 0 L 910 60 L 980 190 L 930 290 L 760 270 L 660 230 Z',
      'M 40 360 L 160 300 L 300 350 L 360 460 L 280 570 L 100 620 L 30 520 Z',
      'M 400 330 L 520 280 L 650 330 L 730 470 L 600 570 L 450 540 L 380 440 Z',
      'M 740 330 L 850 290 L 970 360 L 950 490 L 820 550 L 720 480 Z',
    ];
    landmasses.forEach((d, index) => svg.appendChild(svgElement('path', { class: `map-landmass land-${index % 3}`, d })));
    svg.appendChild(svgElement('path', { class: 'map-contour', d: 'M 20 300 C 180 210 280 300 410 250 S 700 190 980 300' }));
    svg.appendChild(svgElement('path', { class: 'map-contour', d: 'M 40 355 C 220 275 350 360 520 300 S 790 280 960 350' }));
    for (const [x, y] of [[180, 220], [360, 180], [580, 190], [780, 180], [200, 400], [570, 400], [800, 450]]) {
      svg.appendChild(svgElement('path', { class: 'map-tree', d: `M ${x} ${y} l -12 20 h 24 Z M ${x} ${y - 18} l -16 24 h 32 Z` }));
    }
    for (const [x, y] of [[400, 320], [740, 350], [140, 500]]) {
      svg.appendChild(svgElement('path', { class: 'map-mountain', d: `M ${x - 35} ${y} L ${x} ${y - 58} L ${x + 35} ${y} Z` }));
    }
    svg.appendChild(svgElement('path', { class: 'map-route-shadow', d: MAP_ROUTE }));
    svg.appendChild(svgElement('path', { class: 'map-route', d: MAP_ROUTE }));
    svg.appendChild(svgElement('path', { class: 'map-route-shadow archive-route', d: ARCHIVE_ROUTE }));
    svg.appendChild(svgElement('path', { class: 'map-route archive-route', d: ARCHIVE_ROUTE }));
    world.appendChild(svg);

    // La zona extra non si vede finché non è sbloccata: prima dei titoli di
    // coda non esiste, quindi non ha senso mostrarne un segnaposto grigio.
    const regions = MAP_REGIONS.filter((region) => !region.bonus || !mapRegionState(region.id, progress).locked);
    regions.forEach((region, regionIndex) => {
      const state = mapRegionState(region.id, progress);
      const classes = ['map-region'];
      if (region.bonus) classes.push('bonus');
      if (region.id === selectedId) classes.push('selected');
      if (region.id === currentId) classes.push('current');
      if (state.locked) classes.push('locked');
      if (state.complete) classes.push('complete');
      const button = element('button', classes.join(' '));
      button.type = 'button'; button.dataset.region = region.id;
      button.style.left = `${region.x / MAP_VIEWBOX.width * 100}%`;
      button.style.top = `${region.y / MAP_VIEWBOX.height * 100}%`;
      if (region.id === currentId) button.setAttribute('aria-current', 'true');
      if (region.bonus) {
        const beaten = Math.max(0, Math.floor(Number(state.completed) || 0));
        button.setAttribute('aria-label', `${BOSS_RUSH_TITLE}: ${beaten} boss su ${BOSS_RUSH_BOSSES.length} battuti. Apre il pannello della gabbia.`);
        button.title = region.description;
        const mark = element('span', 'map-region-number', '★');
        mark.style.backgroundColor = region.color; mark.setAttribute('aria-hidden', 'true');
        button.appendChild(mark);
        button.appendChild(element('span', 'map-region-name', region.shortName));
        button.appendChild(element('small', '', `${beaten}/${BOSS_RUSH_BOSSES.length} boss · ${state.complete ? 'vinta' : 'extra'}`));
        button.addEventListener('click', () => onSelect(region.id));
        world.appendChild(button);
        return;
      }
      const name = region.legacy ? 'Archivio delle prime avventure' : LEVEL_BLOCKS.find((block) => block.id === region.id).name;
      const status = state.complete ? 'completata' : state.locked ? 'bloccata' : `${state.available} tappe disponibili`;
      button.setAttribute('aria-label', `Apri la sotto-mappa di ${name}: ${state.completed} tappe completate su 5, ${status}`);
      button.title = region.description;
      const number = element('span', 'map-region-number', region.legacy ? 'A' : String(regionIndex + 1));
      number.style.backgroundColor = region.color; number.setAttribute('aria-hidden', 'true');
      button.appendChild(number);
      button.appendChild(element('span', 'map-region-name', region.shortName));
      button.appendChild(element('small', '', `${state.completed}/5 · ${state.complete ? 'completata' : state.locked ? 'bloccata' : 'aperta'}`));
      button.addEventListener('click', () => onSelect(region.id));
      world.appendChild(button);
    });
    scroller.appendChild(world); panel.appendChild(scroller);
    panel.appendChild(element('p', 'map-legend', 'Seleziona una regione per aprire la sotto-mappa. Le regioni bloccate restano consultabili. Verde: completata · giallo: progressione corrente · azzurro: regione selezionata.'));
    return { panel, scroller, world };
  }

  _buildRegionDetail(state, progress, onPlay, onMinigame) {
    const { region, entries } = state;
    const section = element('section', 'map-region-detail zone-detail');
    section.setAttribute('aria-labelledby', 'region-detail-title');
    const back = element('button', 'region-back', 'Torna alla mappa globale');
    back.type = 'button'; section.appendChild(back);
    const block = region.legacy ? null : LEVEL_BLOCKS.find((entry) => entry.id === region.id);
    const heading = element('div', 'region-detail-heading');
    const regionNumber = MAP_REGIONS.indexOf(region) + 1;
    heading.appendChild(element('p', 'region-kicker', region.legacy ?
      'Sotto-mappa · deviazione facoltativa · 5 livelli originali' : `Sotto-mappa · regione ${regionNumber} di 10 · ${state.completed}/5 tappe completate`));
    const title = element('h2', '', block?.name || 'Archivio delle prime avventure'); title.id = 'region-detail-title';
    heading.appendChild(title); section.appendChild(heading);
    section.appendChild(element('p', 'region-description', region.description));
    section.appendChild(element('p', 'region-rule', region.legacy ?
      'I vecchi salvataggi restano validi. Marte richiede 5 amici liberati in totale.' : `Regola della regione: ${block.ruleName}.`));

    const scroller = element('div', 'zone-map-scroll');
    scroller.tabIndex = 0;
    scroller.setAttribute('role', 'region');
    scroller.setAttribute('aria-label', `Sotto-mappa di ${block?.name || 'Archivio'}. Su schermi stretti scorri orizzontalmente.`);
    const map = element('div', 'zone-map');
    map.dataset.region = region.id;
    const svg = svgElement('svg', {
      class: 'zone-map-svg', viewBox: `0 0 ${ZONE_VIEWBOX.width} ${ZONE_VIEWBOX.height}`,
      'aria-hidden': 'true', focusable: 'false',
    });
    const zoneLandmasses = [
      'M 20 330 L 70 230 L 180 250 L 250 100 L 360 70 L 450 180 L 540 230 L 620 80 L 760 60 L 850 160 L 970 140 L 990 300 L 900 400 L 740 370 L 620 430 L 480 370 L 340 420 L 220 350 L 100 410 Z',
      'M 80 100 L 160 45 L 250 80 L 220 160 L 120 170 Z',
      'M 770 350 L 860 300 L 950 350 L 900 430 L 800 420 Z',
    ];
    zoneLandmasses.forEach((d, index) => svg.appendChild(svgElement('path', {
      class: 'zone-landmass', d, fill: region.color, 'fill-opacity': index === 0 ? 0.24 : 0.14,
    })));
    svg.appendChild(svgElement('path', { class: 'zone-contour', d: 'M 40 280 C 220 180 350 330 520 220 S 800 150 960 260' }));
    svg.appendChild(svgElement('path', { class: 'zone-contour', d: 'M 60 360 C 250 260 420 390 600 300 S 820 250 940 350' }));
    for (const [x, y] of [[170, 280], [390, 110], [580, 350], [790, 130], [880, 330]]) {
      svg.appendChild(svgElement('path', {
        class: 'zone-tree', fill: region.color, d: `M ${x} ${y} l -10 18 h 20 Z M ${x} ${y - 16} l -14 22 h 28 Z`,
      }));
    }
    svg.appendChild(svgElement('path', { class: 'zone-route-shadow', d: zoneRoutePath(region.id) }));
    svg.appendChild(svgElement('path', { class: 'zone-route', d: zoneRoutePath(region.id), stroke: region.color }));
    map.appendChild(svg);

    const list = element('ol', 'region-stops zone-stops');
    list.setAttribute('aria-label', 'Le cinque tappe della sotto-mappa');
    const points = zoneStopPoints(region.id);
    entries.forEach((entry, index) => {
      const done = entry.best?.done === true;
      const classes = ['region-stop-item', 'zone-stop-item'];
      if (done) classes.push('done');
      if (entry.lock.locked) classes.push('locked');
      if (entry.index === state.currentIndex) classes.push('current');
      const item = element('li', classes.join(' '));
      item.dataset.stop = String(index + 1);
      item.style.left = `${points[index].x / ZONE_VIEWBOX.width * 100}%`;
      item.style.top = `${points[index].y / ZONE_VIEWBOX.height * 100}%`;
      const marker = element('span', 'stop-marker', String(index + 1));
      marker.setAttribute('aria-hidden', 'true'); marker.style.borderColor = region.color;
      const card = this._levelCard(entry.level, entry.index, '', progress, onPlay, true);
      card.classList.add('map-stop'); card.dataset.zoneStop = String(index + 1);
      if (entry.index === state.currentIndex) card.setAttribute('aria-current', 'step');
      item.appendChild(marker); item.appendChild(card); list.appendChild(item);
    });
    map.appendChild(list); scroller.appendChild(map); section.appendChild(scroller);
    section.appendChild(element('p', 'zone-map-help', 'Segui il sentiero e seleziona un nodo. Su phone e tablet puoi scorrere la sotto-mappa orizzontalmente; il pulsante Torna alla mappa globale cambia livello di navigazione.'));

    if (!region.legacy) {
      const doors = element('section', 'region-doors');
      doors.appendChild(element('h3', '', 'Porte bonus lungo il sentiero'));
      const doorAction = this.touchDevice ? 'Tocca ATTACCA vicino alla porta' : 'Premi E, clicca o usa B sul controller vicino alla porta';
      doors.appendChild(element('p', '', `${doorAction} nelle tappe 2 e 4. Dopo la prima scoperta puoi rigiocare qui.`));
      entries.filter((entry) => entry.level.minigame).forEach((entry) => {
        const door = entry.level.minigame, record = entry.doorRecord;
        if (Number(record?.plays) > 0) {
          const button = element('button', 'card door-replay');
          button.type = 'button'; button.dataset.doorId = door.id;
          button.appendChild(element('h3', '', `${MINIGAMES[door.type].name} · T${door.tier}`));
          button.appendChild(element('p', '', `Tappa ${entry.level.levelInBlock} · ${entry.level.name}`));
          button.appendChild(element('small', '', `Record ${Number(record.best) || 0} · Vittorie ${Number(record.wins) || 0}${record.won ? ' · Bonus assegnato' : ''}`));
          button.addEventListener('click', () => onMinigame(door, 'menu')); doors.appendChild(button);
        } else {
          doors.appendChild(element('p', 'door-undiscovered', `Tappa ${entry.level.levelInBlock}: porta ancora nascosta in «${entry.level.name}».`));
        }
      });
      section.appendChild(doors);
    }
    return section;
  }

  _selectMapRegion(regionId, progress, onPlay, onMinigame, onBonus) {
    // La gabbia non ha sotto-mappa: il clic apre direttamente il suo pannello.
    if (getMapRegion(regionId).bonus) { onBonus?.(regionId); return; }
    this.selectedRegionId = regionId;
    this.mapMode = 'zone';
    this.renderMenu(progress, onPlay, onMinigame, onBonus);
    const buttons = [...this.cards.querySelectorAll('button')];
    const target = buttons.find((button) => button.classList.contains('zone-stop-card') && !button.disabled)
      || buttons.find((button) => button.classList.contains('door-replay'))
      || buttons.find((button) => button.classList.contains('region-back'));
    this._focus(target);
  }

  showWorldMap(progress, onPlay, onMinigame, onBonus) {
    this.mapMode = 'world';
    this.renderMenu(progress, onPlay, onMinigame, onBonus);
    const target = [...this.cards.querySelectorAll('button')]
      .find((button) => button.dataset.region === this.selectedRegionId);
    this._focus(target);
  }

  /**
   * Zona 0: quattro lezioni in fila, fuori dalla mappa delle dieci regioni.
   * Sta sopra la mappa globale perché è il punto di partenza e perché la sua
   * progressione non segue le cinque tappe delle zone.
   */
  _buildIntroPanel(progress, onPlay) {
    const section = element('section', 'map-world-panel intro-panel');
    section.setAttribute('aria-labelledby', 'intro-title');
    const entries = INTRO_LEVELS.map((level) => LEVELS.indexOf(level));
    const completed = entries.filter((index) => progress.best?.[LEVELS[index].id]?.done === true).length;
    const heading = element('div', 'map-section-heading');
    const title = element('h2', '', `Zona 0 · ${INTRO_BLOCK.name}`);
    title.id = 'intro-title';
    heading.appendChild(title);
    heading.appendChild(element('p', '',
      `${INTRO_BLOCK.ruleName}. Lezioni completate: ${completed}/${entries.length}. Grisbino comincia scalzo, uno stivale per lezione, il TURBO accende con il secondo; basso e fondina arrivano alla consegna.`));
    section.appendChild(heading);
    const list = element('ol', 'intro-lessons');
    list.setAttribute('aria-label', 'Le quattro lezioni della zona 0');
    entries.forEach((index) => {
      const level = LEVELS[index];
      const item = element('li', 'intro-lesson');
      item.appendChild(element('span', 'intro-lesson-number', String(level.levelInBlock)));
      const card = this._levelCard(level, index, '', progress, onPlay, true);
      // Ogni lezione è un campione di stile: il sogno e gli stivali addosso
      // stanno sulla scheda, così si sa cosa si sta per vedere e con quanti
      // piedi ferrati si comincia.
      if (level.dream) {
        const boots = bootsShownFor(level, progress);
        card.appendChild(element('p', 'intro-mood', `${level.dream.name} · ${bootStageLabel(boots)}`));
      }
      item.appendChild(card);
      list.appendChild(item);
    });
    section.appendChild(list);
    section.appendChild(element('p', 'map-legend',
      'La zona 1 si apre quando l’ultima lezione è completata. Porte bonus, boss e amici in gabbia cominciano dalla zona 1.'));
    return section;
  }

  /**
   * Pulsante principale del menu: dice sempre da dove si riparte, così non
   * serve cercare la tappa giusta sulla mappa.
   */
  updatePlayButton(progress) {
    const label = $('play-label'), next = $('play-next'), button = $('btn-play');
    if (!label || !next) return -1;
    const index = resumeLevelIndex(progress);
    const level = LEVELS[index];
    const started = LEVELS.some((entry) => progress?.best?.[entry.id]?.done === true);
    label.textContent = started ? 'Continua' : 'Gioca';
    next.textContent = started && level
      ? `${level.tutorial ? 'Lezione' : 'Tappa'} ${level.levelInBlock} · ${level.name}`
      : 'Si comincia dalla prima lezione';
    button?.setAttribute('aria-label', `${label.textContent}: ${next.textContent}`);
    return index;
  }

  /**
   * Report del menu: barra di completamento con la percentuale e tre contatori
   * con l'icona davanti al numero (amici, cimeli, porte). Niente riga di testo
   * unica: a colpo d'occhio si legge quanto manca.
   */
  _buildMenuStats(progress) {
    const total = LEVELS.length;
    const done = LEVELS.filter((level) => progress?.best?.[level.id]?.done === true).length;
    const percent = total ? Math.round((done / total) * 100) : 0;
    const friends = new Set(progress?.friends || []);
    const friendsTotal = Object.keys(CHARACTERS).length;
    const relics = COLLECTIBLES.filter((item) => progress?.collectibles?.[item.id] === true).length;
    const doors = NEW_LEVELS.filter((level) => level.minigame && progress?.minigames?.[level.minigame.id]?.plays > 0).length;
    const doorsTotal = NEW_LEVELS.filter((level) => level.minigame).length;
    const wrap = element('div', 'menu-stats');
    const bar = element('div', 'stat-bar');
    bar.appendChild(element('span', 'stat-bar-label', 'Completamento'));
    const track = element('div', 'stat-bar-track');
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', String(percent));
    track.setAttribute('aria-label', `Completamento: ${percent} per cento, ${done} tappe su ${total}`);
    const fill = element('div', 'stat-bar-fill');
    fill.style.width = `${percent}%`;
    track.appendChild(fill);
    bar.appendChild(track);
    bar.appendChild(element('span', 'stat-bar-value', `${percent}%`));
    wrap.appendChild(bar);
    const chips = element('div', 'stat-chips');
    const chip = (icon, value, label) => {
      const node = element('span', 'stat-chip');
      node.appendChild(hudIcon(icon));
      node.appendChild(element('span', 'stat-chip-value', value));
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', label);
      node.title = label;
      return node;
    };
    chips.appendChild(chip('friends', `${friends.size}/${friendsTotal}`, `Amici liberati: ${friends.size} su ${friendsTotal}`));
    chips.appendChild(chip('relic', `${relics}/${COLLECTIBLES.length}`, `Cimeli trovati: ${relics} su ${COLLECTIBLES.length}`));
    chips.appendChild(chip('door', `${doors}/${doorsTotal}`, `Porte bonus scoperte: ${doors} su ${doorsTotal}`));
    wrap.appendChild(chips);
    return wrap;
  }

  renderMenu(progress, onPlay, onMinigame, onBonus) {
    const currentId = currentMapRegion(progress);
    this.updatePlayButton(progress);
    // Il pulsante delle ondate resta in vista ma spento finché la storia non è
    // chiusa: un lucchetto spiegato vale più di un pulsante che sparisce.
    const waves = $('btn-waves');
    if (waves) {
      const ready = this.wavesReady(progress);
      waves.disabled = !ready.open;
      waves.title = ready.open
        ? 'Ondate: l’arena a cunicoli, sbloccata a partita finita.'
        : `Ondate: si sblocca a partita finita (${ready.done}/${ready.total} tappe).`;
      waves.setAttribute('aria-label', waves.title);
    }
    // La corsa del giorno è sempre aperta e cambia da sola a mezzanotte: il
    // pulsante dice la data e il record di oggi, se c'è.
    const daily = $('btn-daily');
    if (daily) {
      const today = dailyCode(new Date());
      const record = dailyRecordFor(progress?.daily, today);
      const label = `Corsa del giorno · ${dailyLabel(today)}`;
      daily.title = record.best > 0
        ? `${label}. Record di oggi: ${dailyTime(record.best)} su ${record.runs} corse.`
        : `${label}. Pista generata dalla data, mai vista prima.`;
      daily.setAttribute('aria-label', daily.title);
      const note = $('daily-note');
      if (note) note.textContent = record.best > 0 ? `Oggi ${dailyTime(record.best)}` : 'Pista di oggi';
    }
    if (!MAP_REGIONS.some((region) => region.id === this.selectedRegionId)) this.selectedRegionId = currentId;
    if (this.mapMode !== 'zone') this.mapMode = 'world';
    const selectedId = this.selectedRegionId;
    this.cards.className = `map-menu ${this.mapMode}-mode`;
    this.cards.setAttribute('data-map-mode', this.mapMode);
    this.cards.replaceChildren();
    this.cards.appendChild(this._buildMenuStats(progress));

    const layout = element('div', `map-layout ${this.mapMode}-mode`);
    layout.setAttribute('data-map-mode', this.mapMode);
    if (this.mapMode === 'world') {
      this.cards.appendChild(this._buildIntroPanel(progress, onPlay));
      const world = this._buildWorldMap(progress, selectedId, currentId,
        (regionId) => this._selectMapRegion(regionId, progress, onPlay, onMinigame, onBonus));
      layout.appendChild(world.panel); this.cards.appendChild(layout);
      this._centerMapRegion(world.scroller, world.world, MAP_REGIONS.find((region) => region.id === selectedId));
      return;
    }

    const selectedState = mapRegionState(selectedId, progress);
    const detail = this._buildRegionDetail(selectedState, progress, onPlay, onMinigame);
    detail.querySelector('.region-back').addEventListener('click', () => this.showWorldMap(progress, onPlay, onMinigame, onBonus));
    layout.appendChild(detail); this.cards.appendChild(layout);
    const currentStop = selectedState.entries.findIndex((entry) => entry.index === selectedState.currentIndex);
    const stopIndex = currentStop >= 0 ? currentStop : selectedState.entries.length - 1;
    this._centerMapPoint(
      detail.querySelector('.zone-map-scroll'), detail.querySelector('.zone-map'),
      zoneStopPoints(selectedId)[stopIndex], ZONE_VIEWBOX,
    );
  }


  /* ---------- comandi: riepilogo unico per pausa e finestra del menu ---------- */
  /**
   * Scrive i gruppi di src/commands.js dentro un contenitore. Menu e pausa
   * passano di qui, così i due elenchi non possono divergere: il testo dei
   * tasti vive in un posto solo.
   */
  _fillCommands(host) {
    if (!host) return [];
    host.replaceChildren();
    const groups = commandGroups();
    for (const group of groups) {
      const block = element('div', 'cmd-group');
      block.appendChild(element('h3', '', group.title));
      const list = element('ul', 'cmd-list');
      for (const item of group.items) {
        const row = element('li', 'cmd-row');
        const keys = element('span', 'cmd-keys');
        for (const key of item.keys) keys.appendChild(element('kbd', '', key));
        row.appendChild(keys);
        row.appendChild(element('span', 'cmd-text', item.text));
        list.appendChild(row);
      }
      block.appendChild(list);
      host.appendChild(block);
    }
    return groups;
  }

  /** Riepilogo della pausa: muto, si legge restando nel livello. */
  renderPauseCommands() {
    return this._fillCommands($('pause-commands'));
  }

  /**
   * Casella della camera agganciata. Lo stato lo dice la spunta, non il testo:
   * la pausa si legge di sfuggita, e chi gioca con la croce direzionale deve
   * capire subito se la camera è accesa o spenta. L'etichetta fissa sta
   * nell'HTML e dice a chi serve la modalità; qui si muove solo lo stato.
   */
  setCameraSticky(on, visible = true) {
    const input = $('btn-pause-camera');
    const active = on === true;
    if (!input) return active;
    // La casella è spuntata quando la camera è agganciata: lo stato si legge
    // dalla spunta, non dal testo, e la riga intera prende l'evidenza gialla.
    input.checked = active;
    input.setAttribute('aria-checked', active ? 'true' : 'false');
    const row = $('pause-camera-row') || input;
    row.classList.toggle('active', active);
    // Nella pausa di un minigioco la camera del livello non c'entra: la riga
    // si nasconde invece di mentire sullo stato di un'altra schermata.
    row.classList.toggle('hidden', visible === false);
    return active;
  }

  /** Comandi dal menu: la parte dettagliata, in una finestra che scorre. */
  renderCommands() {
    return this._fillCommands($('commands-body'));
  }

  /* ---------- audio acceso o spento, dalle schermate ferme ---------- */
  /**
   * Un pulsante per ogni schermata in cui si sente la musica del menu: home,
   * hub e tomo. Il disegno lo mette qui e non nell'HTML, perché è lo stesso in
   * tre punti; il clic non cambia niente da solo, chiama `onAudio`, che è il
   * gioco a decidere cosa vuol dire spegnere l'audio.
   */
  mountAudioToggles() {
    const buttons = document.querySelectorAll?.('[data-audio-toggle]') || [];
    for (const button of buttons) {
      if (button.dataset?.audioMounted === 'yes') continue;
      button.replaceChildren?.(audioIcon());
      if (button.dataset) button.dataset.audioMounted = 'yes';
      button.addEventListener?.('click', () => { button.blur?.(); this.onAudio?.(); });
    }
    return buttons.length;
  }

  /**
   * Lo stato non vive nel pulsante: lo detta il motore audio e qui si riflette
   * su tutti i pulsanti insieme, con la classe per il disegno e l'etichetta che
   * dice cosa succede premendo. Restituisce true se l'audio è acceso.
   */
  setAudioMuted(muted) {
    const off = Boolean(muted);
    this.audioMuted = off;
    const label = off ? 'Audio spento, premi per accendere' : 'Audio attivo, premi per spegnere';
    const buttons = document.querySelectorAll?.('[data-audio-toggle]') || [];
    for (const button of buttons) {
      button.classList?.toggle('is-muted', off);
      button.setAttribute?.('aria-pressed', off ? 'true' : 'false');
      button.setAttribute?.('aria-label', label);
      button.title = label;
    }
    return !off;
  }

  /* ---------- schermata corrente: la legge il CSS, non il codice ---------- */
  /**
   * Scrive su <body> quale schermata è aperta (home, hub, tomo, pannelli).
   * Serve al CSS per il palco a mezza pagina sulla home e per i veli dei
   * pannelli; nessun'altra logica legge questo valore.
   */
  setScreen(name) {
    const screen = String(name || 'none');
    this.screen = screen;
    document.body.dataset.screen = screen;
    return screen;
  }

  /* ---------- raccolta amici (codex) ---------- */
  codexEntries(progress) {
    const freed = new Set(progress?.friends || []);
    const friends = Object.entries(CHARACTERS).map(([key, character]) => {
      const entry = codexEntry(character, key);
      return entry ? { ...entry, freed: freed.has(entry.name) } : null;
    }).filter(Boolean);
    // I sette boss della gabbia stanno in fondo e compaiono solo a gabbia
    // svuotata: prima la raccolta non deve nemmeno far sospettare che esistano.
    return [...friends, ...bossCodexEntries(progress)];
  }

  /**
   * Un solo canvas e un solo contesto WebGL per due pannelli: il canvas viene
   * spostato nel contenitore del pannello che si apre. Così la pagina non crea
   * un terzo contesto per la raccolta dei cimeli e non ne perde uno per strada.
   */
  ensureViewer(hostId = 'codex-model-wrap') {
    const host = $(hostId), canvas = $('codex-model');
    if (!host || !canvas) return null;
    if (canvas.parentElement !== host) {
      // Il DOM dei test è finto: si accetta anche un contenitore senza figli.
      if (host.insertBefore) host.insertBefore(canvas, host.firstChild || null);
      else host.appendChild?.(canvas);
    }
    if (!this.viewer) {
      try { this.viewer = new PanelViewer(); } catch { this.viewer = null; }
    }
    const ok = this.viewer?.attach(canvas);
    if (!ok) { host.classList.add('hidden'); return null; }
    host.classList.remove('hidden');
    return this.viewer;
  }

  renderCodex(progress) {
    const entries = this.codexEntries(progress);
    const grid = $('codex-list');
    if (!grid || !entries.length) return entries;
    if (!Number.isInteger(this.codexIndex) || this.codexIndex < 0 || this.codexIndex >= entries.length) this.codexIndex = 0;
    grid.replaceChildren();
    entries.forEach((entry, index) => {
      // Un amico non liberato non ha testi: nome, mondo e scheda diventano ???,
      // e anche il colore della striscia sparisce, altrimenti lo tradirebbe.
      const shown = entry.freed ? entry : hiddenCodexEntry(entry);
      const card = element('button', `codex-card${entry.boss ? ' boss' : ''}${entry.freed ? '' : ' locked'}${index === this.codexIndex ? ' active' : ''}`);
      card.type = 'button';
      if (entry.freed && !entry.boss) card.dataset.friendKey = entry.key;
      if (entry.boss) card.dataset.bossKey = entry.key;
      const swatch = element('span', 'codex-swatch');
      swatch.style.background = entry.freed
        ? `#${(Number(entry.color) || 0x888888).toString(16).padStart(6, '0')}`
        : '#1a1a1a';
      card.appendChild(swatch);
      card.appendChild(element('span', 'codex-name', shown.name));
      card.appendChild(element('small', '', shown.world));
      card.setAttribute('aria-label', entry.freed
        ? `${entry.name}, ${entry.title}. ${entry.boss ? 'Boss della gabbia, battuto' : 'Liberato'}`
        : 'Amico non ancora liberato');
      card.addEventListener('click', () => { this.codexIndex = index; this.renderCodex(progress); });
      grid.appendChild(card);
    });
    const entry = entries[this.codexIndex];
    const shown = entry.freed ? entry : hiddenCodexEntry(entry);
    const detail = $('codex-detail');
    if (detail) {
      // Un boss non ha natura né arma da amico: la riga dice dove si incontra
      // e a che punto della fila sta, che è l'unica cosa che lo distingue.
      const meta = entry.boss
        ? `${entry.world} · boss ${entry.order} di ${BOSS_RUSH_BOSSES.length} · ${entry.hp} cuori`
        : entry.freed
          ? `${entry.world}${entry.instrument ? ` · ${entry.instrument}` : ''}${entry.weapon ? ` · arma: ${entry.weapon}` : ''}`
          : `${shown.world} · ${shown.instrument} · arma: ${shown.weapon}`;
      detail.replaceChildren();
      detail.appendChild(element('h3', '', shown.title));
      detail.appendChild(element('p', 'codex-meta', meta));
      // La natura si legge solo a scheda sbloccata: prima sarebbe un indizio.
      if (entry.freed && !entry.boss) detail.appendChild(element('p', 'codex-affinity', natureSummary(entry.name)));
      detail.appendChild(element('p', 'codex-lore', shown.lore));
      if (shown.line) detail.appendChild(element('blockquote', 'codex-line', `«${shown.line}»`));
      detail.appendChild(element('p', 'codex-status', entry.boss
        ? 'Battuto nella gabbia dei sette: scheda e modello sbloccati.'
        : entry.freed ? 'Liberato: scheda sbloccata.' : 'Non ancora liberato: scheda e sagoma restano al buio.'));
    }
    const headline = $('codex-count');
    if (headline) {
      const friends = entries.filter((entry) => !entry.boss);
      const bosses = entries.filter((entry) => entry.boss);
      const friendLine = `Amici liberati: ${friends.filter((entry) => entry.freed).length}/${friends.length}`;
      headline.textContent = bosses.length ? `${friendLine} · boss della gabbia: ${bosses.length}` : friendLine;
    }
    const viewer = this.ensureViewer('codex-model-wrap');
    if (viewer) {
      // Il modello gira per tutti: chi non è liberato diventa una sagoma nera,
      // così si legge il profilo senza vedere colori, vestiti o attrezzi. I boss
      // hanno un visore proprio, con l'inquadratura larga che serve a un modello
      // alto il doppio di un amico.
      if (entry.boss) viewer.showBoss(entry);
      else viewer.showFriend(entry, { silhouette: !entry.freed });
      $('codex-model-wrap')?.classList.toggle('locked', !entry.freed);
    }
    return entries;
  }

  openCodex(progress, index = null) {
    if (Number.isInteger(index)) this.codexIndex = index;
    this.ensureViewer('codex-model-wrap');
    this.renderCodex(progress);
    this.show(this.codex, true);
    // Il pannello è appena visibile: dimensiona e disegna subito, senza
    // aspettare il primo frame del loop.
    const canvas = $('codex-model');
    this.viewer?.resize(canvas?.clientWidth || 240, canvas?.clientHeight || 260);
    this.viewer?.update(0);
  }

  /** Il modello di un pannello gira anche fuori dal gioco: vale per entrambi. */
  updatePanelModel(dt) {
    const open = (node) => Boolean(node) && !node.classList.contains('hidden');
    if (!open(this.codex) && !open(this.collection)) return;
    this.viewer?.update(dt);
  }

  /* ---------- collezionabili ---------- */
  _regionLabel(region) {
    const block = LEVEL_BLOCKS.find((entry) => entry.id === region);
    if (block) return block.name;
    const legacyId = String(region || '').replace(/^legacy-/, '');
    const legacy = LEGACY_LEVELS.find((entry) => entry.id === legacyId);
    return legacy ? `Archivio · ${legacy.name}` : region;
  }

  renderCollection(progress) {
    const host = $('collection-body');
    const summary = collectionSummary(progress);
    if (!host) return summary;
    const found = progress?.collectibles || {};
    this.collectionProgress = progress;
    if (!Number.isInteger(this.collectionIndex) || this.collectionIndex < 0 || this.collectionIndex >= COLLECTIBLES.length) this.collectionIndex = 0;
    this.collectionButtons = [];
    host.replaceChildren();
    host.appendChild(element('p', 'collection-summary', `Cimeli trovati: ${summary.found}/${summary.total} · mancanti: ${summary.missing}`));
    const groups = new Map();
    for (const item of COLLECTIBLES) {
      if (!groups.has(item.region)) groups.set(item.region, []);
      groups.get(item.region).push(item);
    }
    for (const [region, items] of groups) {
      const bucket = summary.regions[region] || { found: 0, total: items.length };
      const section = element('section', 'collection-region');
      section.appendChild(element('h3', '', `${this._regionLabel(region)} · ${bucket.found}/${bucket.total}`));
      const list = element('ul', 'collection-list');
      for (const item of items) {
        const index = COLLECTIBLES.indexOf(item);
        const has = found[item.id] === true;
        const row = element('li');
        // Ogni cimelio si può scegliere: il pannello mostra il suo modello 3D.
        const card = element('button', `relic${has ? ' found' : ''}${index === this.collectionIndex ? ' active' : ''}`);
        card.type = 'button';
        card.dataset.relicId = item.id;
        card.setAttribute('aria-label', has ? `${item.name}: mostra il modello` : 'Cimelio non ancora trovato');
        card.appendChild(element('span', 'relic-dot', ''));
        const text = element('span', 'relic-text');
        text.appendChild(element('b', '', has ? item.name : 'Cimelio non trovato'));
        text.appendChild(element('small', '', has ? item.desc : 'Si sblocca raccogliendolo in una tappa della regione.'));
        card.appendChild(text);
        card.addEventListener('click', () => this.selectCollection(index));
        this.collectionButtons[index] = card;
        row.appendChild(card);
        list.appendChild(row);
      }
      section.appendChild(list);
      host.appendChild(section);
    }
    this.renderCollectionDetail(progress);
    return summary;
  }

  /**
   * Il cimelio scelto: modello 3D nel visore e scheda accanto. Chi non è ancora
   * stato trovato mostra la sagoma nera, come gli amici non liberati.
   */
  renderCollectionDetail(progress = this.collectionProgress) {
    const item = COLLECTIBLES[this.collectionIndex];
    if (!item) return null;
    const found = progress?.collectibles || {};
    const has = found[item.id] === true;
    const viewer = this.ensureViewer('collection-model-wrap');
    if (viewer) viewer.showRelic(item, { silhouette: !has });
    $('collection-model-wrap')?.classList.toggle('locked', !has);
    const detail = $('collection-detail');
    if (!detail) return item;
    detail.replaceChildren();
    detail.appendChild(element('h3', '', has ? item.name : 'Cimelio non trovato'));
    detail.appendChild(element('p', 'collection-meta', this._regionLabel(item.region)));
    detail.appendChild(element('p', 'collection-desc', has
      ? item.desc
      : 'Si sblocca raccogliendolo in una tappa della regione. Finché non lo trovi, il modello resta una sagoma.'));
    detail.appendChild(element('p', 'collection-status', has
      ? 'Trovato: modello e scheda sbloccati.'
      : 'Mancante: la sagoma mostra la forma, ma non i colori.'));
    return item;
  }

  selectCollection(index, progress = this.collectionProgress) {
    if (!Number.isInteger(index) || index < 0 || index >= COLLECTIBLES.length) return null;
    this.collectionIndex = index;
    this.collectionButtons.forEach((card, i) => card?.classList.toggle('active', i === index));
    return this.renderCollectionDetail(progress);
  }

  openCollection(progress) {
    this.ensureViewer('collection-model-wrap');
    this.renderCollection(progress);
    this.show(this.collection, true);
    // Il pannello è appena visibile: dimensiona e disegna subito, senza
    // aspettare il primo frame del loop.
    const canvas = $('codex-model');
    this.viewer?.resize(canvas?.clientWidth || 240, canvas?.clientHeight || 220);
    this.viewer?.update(0);
  }

  /* ---------- OST: le tracce del gioco, zona per zona ---------- */
  /**
   * Elenco delle tracce, un pulsante per riga: frecce per scorrere e Spazio per
   * suonare valgono come negli altri pannelli, perché i gestori del focus
   * cercano proprio i `button`. L'ordine è quello di src/ost.js: prima i brani,
   * poi le zone, poi le tappe legacy.
   */
  renderOst(handlers = {}) {
    this.ostHandlers = handlers;
    const host = this.ostBody || $('ost-body');
    if (!host) return [];
    this.ostButtons = new Map();
    host.replaceChildren();
    for (const group of OST_GROUPS) {
      const section = element('section', 'ost-group');
      section.dataset.ostGroup = group.id;
      section.appendChild(element('h3', '', group.label));
      if (group.note) section.appendChild(element('p', 'ost-group-note', group.note));
      const list = element('div', 'ost-list');
      for (const track of group.tracks) {
        const row = element('button', 'ost-row');
        row.type = 'button';
        row.dataset.ostId = track.id;
        row.setAttribute('aria-label', `${track.name}. ${track.where}. Premi per suonare.`);
        row.title = `${track.name} · ${track.where}`;
        row.appendChild(element('span', 'ost-caret', '▶'));
        const text = element('span', 'ost-row-text');
        text.appendChild(element('b', '', track.name));
        text.appendChild(element('small', '', track.where));
        row.appendChild(text);
        row.addEventListener('click', () => this.ostHandlers?.onPlay?.(track));
        this.ostButtons.set(track.id, row);
        list.appendChild(row);
      }
      section.appendChild(list);
      host.appendChild(section);
    }
    this.renderOstModes(handlers);
    const count = $('ost-count');
    if (count) count.textContent = `${OST_TRACKS.length} tracce in ${OST_GROUPS.length} gruppi`;
    return OST_TRACKS;
  }

  /**
   * I cinque modi di ripetizione e i quattro comandi di trasporto. I pulsanti
   * sono simboli con un'etichetta accessibile: play, stop, indietro e avanti.
   * `onclick` e non `addEventListener` perché il pannello si ridisegna a ogni
   * apertura e i gestori non devono accumularsi.
   */
  renderOstModes(handlers = {}) {
    const host = $('ost-modes');
    this.ostModeButtons = [];
    if (host) {
      host.replaceChildren();
      for (const mode of OST_MODES) {
        const button = element('button', 'ost-mode');
        button.type = 'button';
        button.dataset.ostMode = mode.id;
        button.textContent = mode.label;
        button.title = mode.hint;
        button.setAttribute('aria-label', `${mode.label}: ${mode.hint}`);
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => this.ostHandlers?.onMode?.(mode.id));
        host.appendChild(button);
        this.ostModeButtons.push(button);
      }
    }
    this.setOstMode(this.ostModeId || OST_MODE_DEFAULT);
    const prev = $('btn-ost-prev');
    if (prev) prev.onclick = () => this.ostHandlers?.onPrev?.();
    const next = $('btn-ost-next');
    if (next) next.onclick = () => this.ostHandlers?.onNext?.();
    const play = $('btn-ost-play');
    if (play) play.onclick = () => this.ostHandlers?.onToggle?.();
    const stop = $('btn-ost-stop');
    if (stop) stop.onclick = () => this.ostHandlers?.onStop?.();
    this.setOstProgress({});
    return OST_MODES;
  }

  /** La modalità attiva: un pulsante premuto solo, come un gruppo di radio. */
  setOstMode(id = OST_MODE_DEFAULT) {
    const active = ostMode(id).id;
    this.ostModeId = active;
    const buttons = this.ostModeButtons
      || (document.querySelectorAll?.('[data-ost-mode]') ? [...document.querySelectorAll('[data-ost-mode]')] : []);
    for (const button of buttons) {
      const on = button.dataset?.ostMode === active;
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.classList.toggle('active', on);
    }
    return active;
  }

  /**
   * Barra di avanzamento, tempi e stato del pulsante play. Chiamata a ogni
   * fotogramma dal loop solo mentre il pannello è aperto: scrive nel DOM solo
   * quando un valore cambia, così non ridisegna sessanta volte al secondo.
   */
  setOstProgress(info = {}) {
    const data = info || {};
    const ratio = Math.min(1, Math.max(0, Number(data.ratio) || 0));
    const duration = Number(data.duration) || 0;
    const elapsed = Number(data.elapsed) || 0;
    const playing = Boolean(data.playing);
    const paused = Boolean(data.paused);
    const mode = ostMode(data.mode || this.ostModeId || OST_MODE_DEFAULT);
    const pass = Math.max(1, Math.trunc(Number(data.pass) || 1));
    const passes = Math.max(1, Math.trunc(Number(data.passes) || 1));

    const fill = $('ost-progress-fill');
    const thumb = $('ost-progress-thumb');
    if (fill || thumb) {
      // Il cursore e il riempimento dicono la stessa cosa: uno lo si guarda,
      // l'altro si trascina.
      if (this.seekRatios.Ost !== ratio) {
        this.seekRatios.Ost = ratio;
        const position = `${(ratio * 100).toFixed(2)}%`;
        if (fill) fill.style.width = position;
        if (thumb) thumb.style.left = position;
      }
    }
    const bar = $('ost-progress');
    if (bar) {
      const percent = String(Math.round(ratio * 100));
      if (bar.getAttribute('aria-valuenow') !== percent) bar.setAttribute('aria-valuenow', percent);
      const spoken = ostClock(elapsed);
      if (bar.getAttribute('aria-valuetext') !== spoken) bar.setAttribute('aria-valuetext', spoken);
      // Fermo non c'è niente da spostare: il cursore resta, il clic no.
      if (bar.getAttribute('aria-disabled') !== String(!playing)) {
        bar.setAttribute('aria-disabled', String(!playing));
      }
    }
    const time = $('ost-time');
    if (time) {
      const label = ostClock(elapsed);
      if (time.textContent !== label) time.textContent = label;
    }
    const totalNode = $('ost-total');
    if (totalNode) {
      const label = ostClock(duration);
      if (totalNode.textContent !== label) totalNode.textContent = label;
    }
    const passNode = $('ost-pass');
    if (passNode) {
      const label = !playing ? 'Fermo'
        : paused ? 'In pausa'
          : mode.id === 'single' ? `Giro ${pass}, senza fine`
            : passes > 1 ? `Ripetizione ${Math.min(pass, passes)} di ${passes}`
              : 'Un giro';
      if (passNode.textContent !== label) passNode.textContent = label;
    }
    const play = $('btn-ost-play');
    if (play) {
      const state = !playing ? 'idle' : paused ? 'paused' : 'playing';
      if (play.dataset.state !== state) {
        play.dataset.state = state;
        play.setAttribute('aria-label', !playing ? 'Riproduci' : paused ? 'Riprendi' : 'Metti in pausa');
        play.title = play.getAttribute('aria-label');
      }
    }
    return data;
  }

  openOst(handlers = {}, options = {}) {
    this.renderOst(handlers);
    this.mountOstSeek(handlers.onSeek);
    this.show(this.ost, true);
    // Il telefono apre lo stesso pannello senza lo schermo dello spettro: lì
    // ogni pixel in meno è spazio per l'elenco, e il canvas non si costruisce
    // nemmeno.
    if (options.visualizer !== false) this.ensureOstVisualizer();
    this.setOstPlaying(null);
    this.seekRatios.Ost = null;
    this.setOstProgress({ mode: this.ostModeId });
  }

  /**
   * Una barra che è anche cursore: clic, trascinamento e frecce danno un
   * rapporto 0..1, e chi suona lo trasforma in secondi. La UI non tocca il
   * tempo del player né il trasporto di Tone: manda il rapporto a chi suona e
   * si limita a mostrare il risultato al fotogramma dopo. Gli ascoltatori si
   * montano una volta sola, perché il nodo resta lo stesso fra un'apertura e
   * l'altra; il segno del montaggio sta in `dataset`, così due barre (OST e
   * home) usano lo stesso codice senza pestarsi i piedi.
   */
  mountSeekBar(id, key, handler = null) {
    if (typeof handler === 'function') this.seekHandlers[key] = handler;
    const bar = $(id);
    const flag = `seek${key}`;
    if (!bar || bar.dataset?.[flag] === 'yes') return bar;
    if (bar.dataset) bar.dataset[flag] = 'yes';
    const emit = (event) => {
      const rect = bar.getBoundingClientRect?.();
      this.seekHandlers[key]?.(ostSeekRatio(event?.clientX, rect?.left, rect?.width));
    };
    bar.addEventListener?.('pointerdown', (event) => {
      if (bar.getAttribute?.('aria-disabled') === 'true') return;
      this.seeking[key] = true;
      // La cattura tiene il trascinamento attaccato alla barra anche quando il
      // dito o il mouse escono dai suoi bordi.
      try { bar.setPointerCapture?.(event.pointerId); } catch { /* niente cattura */ }
      event.preventDefault?.();
      emit(event);
    });
    bar.addEventListener?.('pointermove', (event) => { if (this.seeking[key]) emit(event); });
    bar.addEventListener?.('pointerup', (event) => {
      if (!this.seeking[key]) return;
      this.seeking[key] = false;
      emit(event);
    });
    bar.addEventListener?.('pointercancel', () => { this.seeking[key] = false; });
    bar.addEventListener?.('keydown', (event) => {
      if (bar.getAttribute?.('aria-disabled') === 'true') return;
      const current = Number(this.seekRatios[key]) || 0;
      const step = 0.05;
      const map = {
        ArrowRight: current + step, ArrowUp: current + step,
        ArrowLeft: current - step, ArrowDown: current - step,
        Home: 0, End: 1,
      };
      if (!(event.key in map)) return;
      event.preventDefault?.();
      this.seekHandlers[key]?.(Math.min(1, Math.max(0, map[event.key])));
    });
    return bar;
  }

  /** La barra dell'OST: `ostSeekHandler` resta il nome del gestore. */
  mountOstSeek(handler = null) {
    if (typeof handler === 'function') this.ostSeekHandler = handler;
    return this.mountSeekBar('ost-progress', 'Ost', this.ostSeekHandler);
  }

  /** La barra della home: stesso codice, nodo e gestore diversi. */
  mountHomeSeek(handler = null) {
    return this.mountSeekBar('home-progress', 'Home', handler);
  }

  /* ---------- player compatto della home ---------- */
  /**
   * Il trasporto della home: play/stop, avanti, barra e titolo che scorre. La
   * logica sta in `src/home-player.js`; qui si agganciano i nodi una volta
   * sola e si scrive quello che il gioco manda a ogni fotogramma. I tre
   * gestori sono le tre azioni: avvia o ferma, traccia dopo, sposta.
   */
  mountHomePlayer(handlers = {}) {
    this.homeHandlers = { ...this.homeHandlers, ...handlers };
    const play = $('btn-home-play');
    if (play && play.dataset?.homeMounted !== 'yes') {
      if (play.dataset) play.dataset.homeMounted = 'yes';
      play.addEventListener?.('click', () => { play.blur?.(); this.homeHandlers?.onToggle?.(); });
    }
    const next = $('btn-home-next');
    if (next && next.dataset?.homeMounted !== 'yes') {
      if (next.dataset) next.dataset.homeMounted = 'yes';
      next.addEventListener?.('click', () => { next.blur?.(); this.homeHandlers?.onNext?.(); });
    }
    this.mountHomeSeek(handlers.onSeek);
    return this.homeHandlers;
  }

  /**
   * Titolo, etichette e stato del pulsante. Il titolo si scrive in due copie
   * perché lo scorrimento è continuo: quando la prima esce a sinistra la
   * seconda è già al suo posto, e il giro non si vede. La durata del giro la
   * decide `homeMarqueeSeconds`, non il CSS: un titolo lungo scorre più lento.
   */
  setHomePlayer(info = {}) {
    const data = info || {};
    const title = String(data.title || 'Nessun brano');
    for (const id of ['home-title-a', 'home-title-b']) {
      const node = $(id);
      if (node && node.textContent !== title) node.textContent = title;
    }
    const marquee = $('home-title-marquee');
    if (marquee?.style) {
      const value = `${(Number(data.marqueeSeconds) || 12).toFixed(1)}s`;
      // Il loop passa qui a ogni fotogramma: si scrive solo quando la durata
      // cambia, che vuol dire solo quando cambia la traccia.
      const previous = typeof marquee.style.getPropertyValue === 'function'
        ? marquee.style.getPropertyValue('--home-marquee') : marquee.style['--home-marquee'];
      if (previous !== value) {
        if (typeof marquee.style.setProperty === 'function') marquee.style.setProperty('--home-marquee', value);
        else marquee.style['--home-marquee'] = value;
      }
    }
    const playing = Boolean(data.playing);
    const state = playing ? 'playing' : 'idle';
    const host = $('home-player');
    if (host?.dataset && host.dataset.state !== state) host.dataset.state = state;
    const play = $('btn-home-play');
    if (play) {
      if (play.dataset && play.dataset.state !== state) play.dataset.state = state;
      const label = playing ? `Ferma ${title}` : `Riproduci ${title}`;
      if (play.getAttribute?.('aria-label') !== label) {
        play.setAttribute('aria-label', label);
        play.title = label;
      }
    }
    const next = $('btn-home-next');
    if (next) {
      const label = data.nextTitle ? `Traccia successiva: ${data.nextTitle}` : 'Traccia successiva';
      if (next.getAttribute?.('aria-label') !== label) {
        next.setAttribute('aria-label', label);
        next.title = label;
      }
    }
    this.homePlayerId = data.id || null;
    return data;
  }

  /**
   * Barra, cursore e due orologi della home. Scrive solo quando un valore
   * cambia: il loop la chiama a ogni fotogramma, la home resta ferma a lungo.
   * Fermo il cursore non si sposta (`aria-disabled`), perché il player non ha
   * niente da spostare e il clic non deve fingere.
   */
  setHomePlayerProgress(info = {}) {
    const data = info || {};
    const ratio = Math.min(1, Math.max(0, Number(data.ratio) || 0));
    this.seekRatios.Home = ratio;
    const position = `${(ratio * 100).toFixed(2)}%`;
    const fill = $('home-progress-fill');
    if (fill?.style && fill.style.width !== position) fill.style.width = position;
    const thumb = $('home-progress-thumb');
    if (thumb?.style && thumb.style.left !== position) thumb.style.left = position;
    const bar = $('home-progress');
    if (bar) {
      const percent = String(Math.round(ratio * 100));
      if (bar.getAttribute?.('aria-valuenow') !== percent) bar.setAttribute('aria-valuenow', percent);
      const spoken = ostClock(data.elapsed);
      if (bar.getAttribute?.('aria-valuetext') !== spoken) bar.setAttribute('aria-valuetext', spoken);
      const disabled = String(!data.playing);
      if (bar.getAttribute?.('aria-disabled') !== disabled) bar.setAttribute('aria-disabled', disabled);
    }
    const time = $('home-time');
    if (time) {
      const label = ostClock(data.elapsed);
      if (time.textContent !== label) time.textContent = label;
    }
    const total = $('home-total');
    if (total) {
      const label = ostClock(data.duration);
      if (total.textContent !== label) total.textContent = label;
    }
    return data;
  }

  /**
   * Lo schermo del visualizer: si costruisce una volta sola, alla prima
   * apertura. Se il canvas non c'è (o manca il contesto 2D) resta null e il
   * pannello funziona lo stesso, senza disegno.
   */
  ensureOstVisualizer() {
    if (!this.ostVis) {
      const canvas = $('ost-vis');
      if (canvas) this.ostVis = createOstVisualizer(canvas);
    }
    return this.ostVis;
  }

  /**
   * Un fotogramma dello schermo. Lo spettro arriva da fuori: la UI non legge
   * l'audio, così il disegno è provabile e il motore resta l'unico padrone
   * del suono. Con spettro null si disegna il segnale assente.
   */
  paintOst(spectrum = null, dt = 1 / 60) {
    const vis = this.ensureOstVisualizer();
    if (!vis) return null;
    return vis.draw({ spectrum, playing: Boolean(this.ostPlayingId), dt });
  }

  /** Traccia in riproduzione: riga accesa, titolo e pulsante Ferma. */
  setOstPlaying(id = null) {
    this.ostPlayingId = id || null;
    const track = id ? ostTrack(id) : null;
    this.ostButtons?.forEach((row, key) => row.classList?.toggle('playing', key === this.ostPlayingId));
    if (!track) this.ostPlayingId = null;
    const now = $('ost-now');
    if (now) now.textContent = track ? track.name : 'Niente in riproduzione';
    const meta = $('ost-now-meta');
    if (meta) meta.textContent = track ? track.where : 'Scegli una traccia dall\'elenco.';
    const stop = $('btn-ost-stop');
    if (stop) stop.disabled = !track;
    // La barra riparte da zero quando si cambia traccia o si ferma tutto.
    if (!track) this.setOstProgress({ mode: this.ostModeId });
    if (this.ostVis && !track) this.ostVis.reset();
    return track;
  }

  /** Riga di stato sotto il pulsante Ferma: dice perché non parte, se non parte. */
  setOstNote(text = '') {
    const note = $('ost-note');
    if (note) note.textContent = text;
    return text;
  }

  /* ---------- salvataggi ---------- */
  setSaveStatus(text, tone = '') {
    const node = $('save-status');
    if (!node) return;
    node.textContent = text;
    node.className = `save-status${tone ? ` ${tone}` : ''}`;
  }

  /* ---------- modalità a ondate ---------- */

  /** Quante tappe della storia sono completate: serve al lucchetto del menu. */
  wavesReady(progress) {
    const levels = LEVELS.filter((level) => !level.legacy);
    const done = levels.filter((level) => progress?.best?.[level.id]?.done === true).length;
    return { done, total: levels.length, open: levels.length > 0 && done >= levels.length };
  }

  /**
   * Pannello della modalità a ondate: la squadra si compone a mano, fino a
   * quattro amici liberati. La scelta vive nel pannello e viene passata a
   * main.js solo al via, così aprire e chiudere non cambia la partita.
   */
  openWaves(progress, info = {}) {
    const ready = this.wavesReady(progress);
    this.wavesInfo = {
      best: Math.max(0, Math.floor(Number(info.best) || 0)),
      friends: Array.isArray(info.friends) ? [...new Set(info.friends)] : [],
      onStart: typeof info.onStart === 'function' ? info.onStart : null,
      open: info.open ?? ready.open,
    };
    const title = $('waves-title');
    if (title) title.textContent = WAVES_TITLE;
    this.waveSquad = [];
    this.renderWaves();
    this.show(this.waves, true);
  }

  toggleWaveSquad(name) {
    if (typeof name !== 'string') return [];
    const index = this.waveSquad.indexOf(name);
    if (index >= 0) this.waveSquad.splice(index, 1);
    else if (this.waveSquad.length < WAVES_SQUAD_MAX) this.waveSquad.push(name);
    this.renderWaves();
    return this.waveSquad;
  }

  renderWaves() {
    const info = this.wavesInfo || {};
    const record = $('waves-record');
    if (record) {
      record.textContent = info.best > 0
        ? `Record: ondata ${info.best}. Ogni tre ondate si apre una zona dell'arena, fino a ${WAVES_ZONES}.`
        : `Nessun record: la prima ondata sono quattro nemici, poi tre in più a ogni giro.`;
    }
    const help = $('waves-help');
    if (help) {
      help.textContent = info.open === false
        ? 'Si sblocca a partita finita: completa tutte le tappe della storia.'
        : 'Scegli fino a quattro amici: combattono da soli e, quando chi è in campo è ko, il comando passa al successivo.';
    }
    const squad = $('waves-squad');
    if (squad) {
      squad.replaceChildren();
      squad.appendChild(element('p', 'waves-squad-title', `Squadra ${this.waveSquad.length}/${WAVES_SQUAD_MAX}`));
      for (const name of this.waveSquad) {
        const chip = element('button', 'waves-chip');
        chip.type = 'button';
        chip.textContent = `${name} · ${natureSummary(name)}`;
        chip.addEventListener('click', () => this.toggleWaveSquad(name));
        squad.appendChild(chip);
      }
      if (!this.waveSquad.length) squad.appendChild(element('p', 'waves-squad-empty', 'Nessun amico scelto: Grisbino entrerebbe da solo e la modalità non parte.'));
    }
    const list = $('waves-list');
    if (list) {
      list.replaceChildren();
      const friends = Array.isArray(info.friends) ? info.friends : [];
      if (!friends.length) list.appendChild(element('p', 'waves-empty', 'Nessun amico liberato: senza squadra l’arena resta chiusa.'));
      for (const name of friends) {
        const character = Object.values(CHARACTERS).find((entry) => entry.name === name);
        const picked = this.waveSquad.includes(name);
        const button = element('button', `waves-friend${picked ? ' picked' : ''}`);
        button.type = 'button';
        button.dataset.friend = name;
        button.setAttribute('aria-pressed', picked ? 'true' : 'false');
        button.appendChild(element('b', '', name));
        button.appendChild(element('small', '', natureSummary(name)));
        button.title = character?.title || name;
        button.addEventListener('click', () => this.toggleWaveSquad(name));
        list.appendChild(button);
      }
    }
    const start = $('btn-waves-start');
    if (start) {
      // Senza amici liberati la modalità resta giocabile in solitaria: il
      // pulsante si spegne solo se c'è una scelta da fare e non è stata fatta.
      const hasFriends = Array.isArray(info.friends) && info.friends.length > 0;
      const blocked = info.open === false || (hasFriends && !this.waveSquad.length);
      start.disabled = Boolean(blocked);
      start.onclick = () => {
        if (start.disabled) return;
        info.onStart?.([...this.waveSquad]);
      };
    }
    return { squad: [...this.waveSquad] };
  }

  /** Fine partita a ondate: ondata raggiunta, uccisioni e record. */
  renderWavesOver(stats = {}, onMenu) {
    const body = $('wavesover-body');
    if (body) {
      body.replaceChildren();
      body.appendChild(element('p', 'wavesover-line', `La squadra è a terra all’ondata ${Math.max(0, Math.floor(Number(stats.wave) || 0))}.`));
      body.appendChild(element('p', '', `Nemici abbattuti: ${Math.max(0, Math.floor(Number(stats.kills) || 0))}`));
      body.appendChild(element('p', '', `Record: ondata ${Math.max(0, Math.floor(Number(stats.best) || 0))}`));
      const squad = Array.isArray(stats.squad) ? stats.squad : [];
      if (squad.length) body.appendChild(element('p', 'wavesover-squad', `Squadra: ${squad.join(', ')}`));
    }
    const button = $('btn-wavesover-menu');
    if (button) button.onclick = () => onMenu?.();
    return stats;
  }

  /* ---------- la gabbia dei sette: boss di fila, mutatori pescati ---------- */
  openBossRush(info = {}) {
    this.bossRushInfo = {
      record: normalizeBossRushRecord(info.record),
      open: info.open === true,
      onStart: typeof info.onStart === 'function' ? info.onStart : null,
      mutators: Array.isArray(info.mutators) ? info.mutators : [],
    };
    const title = $('bossrush-title');
    if (title) title.textContent = BOSS_RUSH_TITLE;
    this.renderBossRush();
    this.show(this.bossrush, true);
  }

  renderBossRush() {
    const info = this.bossRushInfo || {};
    const record = normalizeBossRushRecord(info.record);
    const recordEl = $('bossrush-record');
    if (recordEl) {
      recordEl.textContent = record.best > 0
        ? `Record: ${record.best} punti, ${record.cleared}/${BOSS_RUSH_BOSSES.length} boss di fila, ${record.runs} tentativi.`
        : `Nessun record: sette boss di fila, cuori che non tornano e tre mutatori pescati prima di entrare.`;
    }
    const help = $('bossrush-help');
    if (help) {
      help.textContent = info.open
        ? 'Si entra con i cuori che hai: fra un boss e l’altro non tornano né le vite né le munizioni.'
        : 'La gabbia si apre a partita finita, dopo l’ultima tappa delle dieci zone.';
    }
    const list = $('bossrush-mutators');
    if (list) {
      list.replaceChildren();
      list.appendChild(element('p', 'bossrush-mutators-title', 'Mutatori di questa partita'));
      const mutators = Array.isArray(info.mutators) ? info.mutators : [];
      for (const mutator of mutators) {
        const row = element('p', 'bossrush-mutator');
        row.appendChild(element('b', '', String(mutator.name || '')));
        row.appendChild(document.createTextNode(` ${mutator.blurb || ''}`));
        list.appendChild(row);
      }
      if (!mutators.length) list.appendChild(element('p', 'bossrush-mutator', mutatorSummary(mutators)));
    }
    const start = $('btn-bossrush-start');
    if (start) {
      start.disabled = !info.open;
      start.textContent = info.open ? 'Entra nella gabbia' : 'Si sblocca a partita finita';
      start.onclick = () => { if (start.disabled) return; info.onStart?.(); };
    }
    return { open: info.open === true, mutators: Array.isArray(info.mutators) ? info.mutators.map((m) => m.id) : [] };
  }

  /** Fine della gabbia: quanti boss, quanto punteggio, quale record. */
  renderBossRushOver(stats = {}, onMenu) {
    const won = stats.won === true;
    const title = $('bossrushover-title');
    if (title) title.textContent = won ? 'GABBIA SVUOTATA' : 'LA GABBIA TI HA TENUTO';
    const body = $('bossrushover-body');
    if (body) {
      body.replaceChildren();
      const reached = Math.max(1, Math.floor(Number(stats.reached) || 1));
      body.appendChild(element('p', 'bossrushover-line', won
        ? 'Sette boss su sette: la gabbia è vuota.'
        : `Ti sei fermato al boss ${reached} di ${BOSS_RUSH_BOSSES.length}${stats.reason === 'timeout' ? ', con il cronometro a zero' : ''}.`));
      body.appendChild(element('p', '', `Boss battuti: ${Math.max(0, Math.floor(Number(stats.cleared) || 0))}/${BOSS_RUSH_BOSSES.length}`));
      body.appendChild(element('p', '', `Punteggio: ${Math.max(0, Math.floor(Number(stats.score) || 0))}`));
      body.appendChild(element('p', '', `Record: ${Math.max(0, Math.floor(Number(stats.best) || 0))}`));
      body.appendChild(element('p', 'bossrushover-mutators', mutatorSummary(stats.mutators)));
      // Chi svuota la gabbia non deve indovinare dove sono finite le schede.
      if (won) body.appendChild(element('p', 'bossrushover-codex', 'I sette boss hanno ora una scheda e un modello nella Raccolta amici.'));
    }
    const button = $('btn-bossrushover-menu');
    if (button) button.onclick = () => onMenu?.();
    return stats;
  }

  openSaves(progress, info = {}) {
    this.setSaveStatus(info.text || 'Scarica il salvataggio per conservarlo, oppure carica un file .grisb ricevuto da qualcun altro.', info.tone || '');
    this.show(this.saves, true);
  }

  /* ---------- il libro: letto dal gioco, capitolo per capitolo ---------- */
  /**
   * Il libro pesa 300 KB di testo: i moduli si caricano al primo clic su
   * «Il libro», non all'avvio del gioco. Il pannello si mostra prima di
   * impaginare, perché la misura delle facciate ha senso solo da visibile:
   * chiuso, ogni pagina vale zero righe.
   */
  async openLibrary(progress) {
    if (!this.library) return null;
    const token = this.libraryToken = (this.libraryToken || 0) + 1;
    this.show(this.library, true);
    if (!this.bookViewer) {
      const [viewer, book] = await Promise.all([import('./book-viewer.js'), import('./book.js')]);
      // Chiuso mentre i moduli arrivavano: non si apre un pannello fantasma.
      if (token !== this.libraryToken) return null;
      this.summarizeLibrary = book.librarySummary;
      this.bookViewer = new viewer.BookViewer();
      this.bookViewer.mount({ root: this.library });
    }
    return this.bookViewer.open(this.summarizeLibrary(progress));
  }

  closeLibrary() {
    this.libraryToken = (this.libraryToken || 0) + 1;
    this.bookViewer?.close();
    this.show(this.library, false);
  }

  /* ---------- regia dell'apertura: racconto e battute ---------- */
  /**
   * Prepara la cornice della regia. Il testo, i nomi e i puntini li scrive
   * paintCinema a ogni fotogramma; qui si agganciano solo i due pulsanti.
   */
  renderCinema(script, { onNext, onSkip } = {}) {
    this.cinemaScript = script || null;
    this.cinemaKey = null;
    if (!script) return null;
    const chapter = $('cinema-chapter');
    if (chapter) {
      const cap = script.chapter ? `Capitolo ${script.chapter} · ` : '';
      chapter.textContent = `${cap}${script.name}${script.ruleName ? ` · ${script.ruleName}` : ''}`;
    }
    const next = $('cinema-next'), skip = $('cinema-skip');
    if (next) next.onclick = () => onNext?.();
    if (skip) skip.onclick = () => onSkip?.();
    this.paintCinema(cinemaAt(script, 0));
    return script;
  }

  /**
   * Aggiorna la card solo quando cambia il segmento: la barra di avanzamento sì,
   * quella gira a ogni fotogramma. Niente innerHTML, solo testo.
   */
  paintCinema(frame) {
    if (!this.cinema || !frame) return null;
    const key = `${frame.index}:${frame.phase}`;
    const fill = $('cinema-progress-fill');
    if (fill) fill.style.width = `${Math.round((frame.progress || 0) * 100)}%`;
    if (key === this.cinemaKey) return frame;
    this.cinemaKey = key;
    this.cinema.className = `cinema shot-${frame.shot || 'wide'} phase-${frame.phase || 'done'}`;
    const script = this.cinemaScript;
    const name = $('cinema-name'), text = $('cinema-text');
    if (name) name.textContent = frame.phase === 'done' ? '' : (frame.name || '');
    if (text) text.textContent = frame.phase === 'done' ? '' : (frame.text || '');
    const dots = $('cinema-dots');
    if (dots) {
      dots.replaceChildren();
      for (const dot of frame.dots || []) {
        const span = element('span', dot.state);
        span.title = dot.kind;
        dots.appendChild(span);
      }
    }
    // L'illustrazione del pannello narrato: un simbolo per riga di racconto,
    // mai per le battute (lì la scena è la partita vera).
    const art = $('cinema-art');
    if (art) {
      const markup = frame.phase === 'narration' && frame.text
        ? sceneMarkup({
          key: frame.panelKey,
          level: frame.level,
          index: frame.index,
          scene: frame.scene,
          text: frame.text,
          palette: frame.palette,
        })
        : '';
      if (art.innerHTML !== markup) art.innerHTML = markup;
    }
    const left = $('cinema-vs-left'), right = $('cinema-vs-right');
    if (left) left.textContent = script?.friendName || 'Grisbino';
    if (right) right.textContent = script?.bossName || '';
    const next = $('cinema-next');
    if (next) next.textContent = frame.phase === 'narration' ? 'Avanti' : 'Dopo';
    return frame;
  }

  /** Spegne la regia: la classe torna pulita, così la prossima tappa riparte da zero. */
  closeCinema() {
    if (this.cinema) this.cinema.className = 'cinema hidden';
    this.cinemaKey = null;
    return null;
  }

  /* ---------- titoli di coda ---------- */
  /**
   * Titoli di coda a fine avventura: sezioni, righe e riepilogo della partita.
   * Il pannello scorre da solo se è più alto dello schermo.
   */
  renderCredits(credits, stats = {}, onMenu) {
    if (!credits) return null;
    const title = $('credits-title');
    if (title) title.textContent = credits.title;
    const sub = $('credits-sub');
    if (sub) {
      // Il sottotitolo di serie racconta la fine dell'avventura: chi apre i
      // crediti dal menu non l'ha finita, e passa il suo.
      const line = stats.subtitle || credits.subtitle;
      const travelled = stats.travelled ? `Tappe completate: ${stats.travelled}. ` : '';
      const time = stats.time ? `Tempo nell’ultima tappa: ${stats.time}. ` : '';
      sub.textContent = `${line} ${travelled}${time}`.trim();
    }
    const body = $('credits-body');
    if (body) {
      body.replaceChildren();
      for (const section of credits.sections || []) {
        const block = element('section', 'credits-section');
        block.appendChild(element('h3', '', section.title));
        for (const line of section.lines || []) block.appendChild(element('p', '', line));
        body.appendChild(block);
      }
    }
    const footer = $('credits-footer');
    if (footer) footer.textContent = credits.footer || '';
    const button = $('btn-credits-menu');
    if (button) button.onclick = () => onMenu?.();
    return credits;
  }

  renderComplete(stats, hasNext, onNext, onMenu) {
    const body = $('complete-body'); body.replaceChildren();
    body.appendChild(element('h2', '', `${stats.name} completato!`));
    body.appendChild(element('p', '', `Fette di sbobbapizza: ${stats.gems} / ${stats.gemTotal}`));
    body.appendChild(element('p', '', `Amici liberati: ${stats.friends} / ${stats.friendsTotal}`));
    body.appendChild(element('p', '', `Tempo: ${stats.time}`));
    if (stats.ruleName) body.appendChild(element('p', 'complete-rule', `Regola: ${stats.ruleName}`));
    const next = $('btn-next'); next.textContent = 'Prossimo livello'; next.style.display = hasNext ? '' : 'none'; next.onclick = onNext;
    $('btn-menu').onclick = onMenu;
  }

  /**
   * Schermata GAME OVER: le sette vite del gatto e tutti gli amici della zona
   * sono a terra. Due vie: ricominciare la zona dalla sua prima tappa o tornare
   * al menu. La zona non si riprende da dove si era rimasti.
   */
  renderGameOver(stats = {}, onRestart, onMenu) {
    const body = $('gameover-body');
    if (body) {
      body.replaceChildren();
      // L'eroe della zona non è sempre Grisbino: la zona 7 si gioca con
      // Stefano, e il resoconto deve dire il nome di chi è caduto davvero.
      const hero = typeof stats.hero === 'string' && stats.hero ? stats.hero : 'Grisbino';
      const lives = Math.max(1, Math.floor(Number(stats.heroLives) || 7));
      body.appendChild(element('p', 'gameover-line', hero === 'Grisbino'
        ? `Le ${lives} vite di Grisbino e la squadra della zona sono a terra: nessun amico può più prenderne il posto.`
        : `${hero} è caduto con la sua ultima vita e la squadra della zona è a terra: nessun altro amico può prenderne il posto.`));
      if (stats.zone) body.appendChild(element('p', 'gameover-zone', stats.zone));
      if (stats.level) body.appendChild(element('p', 'gameover-level', `Tappa: ${stats.level}`));
      const fallen = Math.max(0, Math.floor(Number(stats.friends) || 0));
      if (fallen > 0) body.appendChild(element('p', 'gameover-friends', `Amici caduti in questa zona: ${fallen}`));
      const caged = Math.max(0, Math.floor(Number(stats.caged) || 0));
      if (caged > 0) body.appendChild(element('p', 'gameover-caged', `Amici ancora in gabbia: ${caged}, non possono entrare in campo.`));
      if (stats.first) body.appendChild(element('p', 'gameover-restart', `La zona riparte da «${stats.first}» con ${lives} ${lives === 1 ? 'vita' : 'vite'}.`));
    }
    const retry = $('btn-gameover-retry');
    if (retry) retry.onclick = () => onRestart?.();
    const button = $('btn-gameover-menu');
    if (button) button.onclick = () => onMenu?.();
    return stats;
  }

  renderFailure(reason, onRetry, onMenu) {
    const body = $('complete-body'); body.replaceChildren();
    body.appendChild(element('h2', '', 'Livello non completato'));
    body.appendChild(element('p', '', reason));
    const retry = $('btn-next'); retry.textContent = 'Riprova'; retry.style.display = ''; retry.onclick = onRetry;
    $('btn-menu').onclick = onMenu;
  }

  /**
   * Fine della corsa del giorno: tempo, record del giorno e codice della pista.
   * Due vie, rigiocare la stessa pista o tornare al menu.
   */
  renderDaily(result = {}, onRetry, onMenu) {
    const body = $('complete-body');
    if (body) {
      body.replaceChildren();
      const win = result.win === true;
      body.appendChild(element('h2', '', win ? `Corsa del ${result.label} completata` : `Corsa del ${result.label} non finita`));
      if (win) body.appendChild(element('p', 'daily-time', `Tempo: ${result.time}`));
      else if (result.reason) body.appendChild(element('p', 'daily-reason', result.reason));
      const best = String(result.best || '');
      if (win && best) body.appendChild(element('p', 'daily-best', best === result.time ? 'È il tuo record di oggi.' : `Record di oggi: ${best}`));
      const record = Number(result.runs) > 0 ? `Corse di oggi: ${Math.floor(Number(result.runs))}` : '';
      if (record) body.appendChild(element('p', 'daily-runs', record));
      if (result.code) body.appendChild(element('p', 'daily-code', `Pista ${result.code}, ${Math.max(0, Math.floor(Number(result.islands) || 0))} isole`));
    }
    const next = $('btn-next');
    if (next) { next.textContent = 'Rigioca la corsa'; next.style.display = ''; next.onclick = () => onRetry?.(); }
    const menu = $('btn-menu');
    if (menu) menu.onclick = () => onMenu?.();
    return result;
  }
}
