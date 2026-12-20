import { LEVEL_BLOCKS, NEW_LEVELS } from './levels.js';
import { levelLock, completedNewCount } from './progression.js';
import { MINIGAMES } from './minigame-core.js';
import { touchDevice } from './device.js';
import {
  MAP_REGIONS, MAP_VIEWBOX, MAP_ROUTE, ARCHIVE_ROUTE,
  mapRegionState, currentMapRegion,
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
const timeText = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.max(0, Math.floor(seconds % 60))).padStart(2, '0')}`;

export class UI {
  constructor() {
    this.hud = $('hud'); this.toastEl = $('toast'); this.dialogEl = $('dialog'); this.bossEl = $('boss');
    this.menu = $('menu'); this.pause = $('pause'); this.done = $('complete'); this.cards = $('cards');
    this.touchDevice = touchDevice;
    this.selectedRegionId = null;
    this.mobileDetailOpen = false;
    this.shakeT = 0; this._toast = 0; this._dlg = 0;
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
  shake(seconds) { this.shakeT = seconds; }
  setHud(state) {
    this.hud.querySelector('.hp').textContent = '♥'.repeat(Math.max(0, state.hp)) + '♡'.repeat(Math.max(0, state.hpMax - state.hp));
    this.hud.querySelector('.gems').textContent = `🍕 ${state.gems}`;
    this.hud.querySelector('.friends').textContent = `👥 ${state.friends}/${state.friendsTotal}`;
    this.hud.querySelector('.lvl').textContent = state.level;
    const goal = this.hud.querySelector('.goal');
    goal.classList.toggle('hidden', !state.gemGoal);
    goal.textContent = `Indizi ${Math.min(state.goalCount ?? state.gems, state.gemGoal || 0)}/${state.gemGoal || 0}`;
    const timer = this.hud.querySelector('.timer');
    timer.classList.toggle('hidden', !Number.isFinite(state.timeLeft));
    timer.textContent = `Tempo ${timeText(state.timeLeft || 0)}`;
    timer.classList.toggle('urgent', Number.isFinite(state.timeLeft) && state.timeLeft <= 30);
    const wind = this.hud.querySelector('.wind');
    wind.classList.toggle('hidden', !state.windEnabled);
    wind.textContent = Math.abs(state.wind || 0) < 0.08 ? 'Vento: calma' : `Vento ${state.wind > 0 ? '→' : '←'} ${Math.abs(state.wind).toFixed(1)}`;
  }
  show(el, on) { if (el) el.classList.toggle('hidden', !on); }

  _focusables(container) {
    if (!container) return [];
    return [...container.querySelectorAll('button:not(:disabled), summary')].filter((el) => {
      if (el.classList.contains('hidden') || el.style.display === 'none' || el.closest('.hidden')) return false;
      if (typeof el.getClientRects === 'function' && el.getClientRects().length === 0) return false;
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

  _levelCard(level, index, label, progress, onPlay) {
    const lock = levelLock(index, progress);
    const best = progress.best[level.id];
    const card = element('button', 'card' + (lock.locked ? ' locked' : '') + (best?.done ? ' done' : ''));
    card.type = 'button'; card.disabled = lock.locked;
    card.dataset.levelId = level.id; card.dataset.levelIndex = String(index);
    card.appendChild(element('h3', '', label ? `${label}. ${level.name}` : level.name));
    card.appendChild(element('p', '', level.sub));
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
    card.appendChild(element('small', '', detail));
    if (!lock.locked) card.addEventListener('click', () => onPlay(index));
    return card;
  }

  _centerMapRegion(scroller, world, region) {
    const worldWidth = Number(world.clientWidth), viewportWidth = Number(scroller.clientWidth);
    if (!Number.isFinite(worldWidth) || !Number.isFinite(viewportWidth) || viewportWidth <= 0 || worldWidth <= viewportWidth) return;
    scroller.scrollLeft = Math.max(0, region.x / MAP_VIEWBOX.width * worldWidth - viewportWidth / 2);
  }

  _buildWorldMap(progress, selectedId, currentId, onSelect) {
    const panel = element('section', 'map-world-panel');
    panel.setAttribute('aria-labelledby', 'world-map-title');
    const heading = element('div', 'map-section-heading');
    const title = element('h2', '', 'Mappa di Furryland'); title.id = 'world-map-title';
    heading.appendChild(title);
    heading.appendChild(element('p', '', 'Scegli una regione e riprendi dalle sue cinque tappe. Su phone il dettaglio si apre in una schermata separata.'));
    panel.appendChild(heading);

    const scroller = element('div', 'world-map-scroll');
    scroller.tabIndex = 0;
    scroller.setAttribute('role', 'region');
    scroller.setAttribute('aria-label', 'Mappa delle regioni. Su phone tocca una regione per aprire le sue tappe.');
    const world = element('div', 'world-map');
    const svg = svgElement('svg', {
      class: 'world-map-svg', viewBox: `0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`,
      'aria-hidden': 'true', focusable: 'false',
    });
    svg.appendChild(svgElement('path', { class: 'map-contour', d: 'M 20 300 C 180 210 280 300 410 250 S 700 190 980 300' }));
    svg.appendChild(svgElement('path', { class: 'map-contour', d: 'M 40 355 C 220 275 350 360 520 300 S 790 280 960 350' }));
    svg.appendChild(svgElement('path', { class: 'map-route-shadow', d: MAP_ROUTE }));
    svg.appendChild(svgElement('path', { class: 'map-route', d: MAP_ROUTE }));
    svg.appendChild(svgElement('path', { class: 'map-route-shadow archive-route', d: ARCHIVE_ROUTE }));
    svg.appendChild(svgElement('path', { class: 'map-route archive-route', d: ARCHIVE_ROUTE }));
    world.appendChild(svg);

    MAP_REGIONS.forEach((region, regionIndex) => {
      const state = mapRegionState(region.id, progress);
      const classes = ['map-region'];
      if (region.id === selectedId) classes.push('selected');
      if (region.id === currentId) classes.push('current');
      if (state.locked) classes.push('locked');
      if (state.complete) classes.push('complete');
      const button = element('button', classes.join(' '));
      button.type = 'button'; button.dataset.region = region.id;
      button.style.left = `${region.x / MAP_VIEWBOX.width * 100}%`;
      button.style.top = `${region.y / MAP_VIEWBOX.height * 100}%`;
      button.setAttribute('aria-pressed', String(region.id === selectedId));
      const name = region.legacy ? 'Archivio delle prime avventure' : LEVEL_BLOCKS.find((block) => block.id === region.id).name;
      const status = state.complete ? 'completata' : state.locked ? 'bloccata' : `${state.available} tappe disponibili`;
      button.setAttribute('aria-label', `${name}: ${state.completed} tappe completate su 5, ${status}`);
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
    panel.appendChild(element('p', 'map-legend', 'Le regioni bloccate si possono consultare. Verde: completata · giallo: progressione corrente · azzurro: regione selezionata.'));
    return { panel, scroller, world };
  }

  _buildRegionDetail(state, progress, onPlay, onMinigame) {
    const { region, entries } = state;
    const section = element('section', 'map-region-detail');
    section.setAttribute('aria-labelledby', 'region-detail-title');
    const back = element('button', 'region-back', 'Torna alla mappa delle regioni');
    back.type = 'button'; section.appendChild(back);
    const block = region.legacy ? null : LEVEL_BLOCKS.find((entry) => entry.id === region.id);
    const heading = element('div', 'region-detail-heading');
    const regionNumber = MAP_REGIONS.indexOf(region) + 1;
    heading.appendChild(element('p', 'region-kicker', region.legacy ?
      'Deviazione facoltativa · 5 livelli originali' : `Regione ${regionNumber} di 10 · ${state.completed}/5 tappe completate`));
    const title = element('h2', '', block?.name || 'Archivio delle prime avventure'); title.id = 'region-detail-title';
    heading.appendChild(title); section.appendChild(heading);
    section.appendChild(element('p', 'region-description', region.description));
    section.appendChild(element('p', 'region-rule', region.legacy ?
      'I vecchi salvataggi restano validi. Marte richiede 5 amici liberati in totale.' : `Regola della regione: ${block.ruleName}.`));

    const list = element('ol', 'region-stops');
    entries.forEach((entry, index) => {
      const done = entry.best?.done === true;
      const classes = ['region-stop-item'];
      if (done) classes.push('done');
      if (entry.lock.locked) classes.push('locked');
      if (entry.index === state.currentIndex) classes.push('current');
      const item = element('li', classes.join(' '));
      const marker = element('span', 'stop-marker', String(index + 1)); marker.setAttribute('aria-hidden', 'true');
      const card = this._levelCard(entry.level, entry.index, '', progress, onPlay);
      card.classList.add('map-stop');
      if (entry.index === state.currentIndex) card.setAttribute('aria-current', 'step');
      item.appendChild(marker); item.appendChild(card); list.appendChild(item);
    });
    section.appendChild(list);

    if (!region.legacy) {
      const doors = element('section', 'region-doors');
      doors.appendChild(element('h3', '', 'Porte bonus lungo il sentiero'));
      const doorAction = this.touchDevice ? 'Tocca B vicino alla porta' : 'Premi E, clicca o usa B sul controller vicino alla porta';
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

  _selectMapRegion(regionId, progress, onPlay, onMinigame) {
    this.selectedRegionId = regionId;
    this.mobileDetailOpen = true;
    this.renderMenu(progress, onPlay, onMinigame);
    const buttons = [...this.cards.querySelectorAll('button')];
    const target = buttons.find((button) => button.classList.contains('map-stop') && !button.disabled)
      || buttons.find((button) => button.classList.contains('door-replay'))
      || buttons.find((button) => button.classList.contains('region-back'));
    this._focus(target);
  }

  renderMenu(progress, onPlay, onMinigame) {
    const currentId = currentMapRegion(progress);
    if (!MAP_REGIONS.some((region) => region.id === this.selectedRegionId)) this.selectedRegionId = currentId;
    const selectedId = this.selectedRegionId;
    this.cards.className = 'map-menu'; this.cards.replaceChildren();
    const discovered = NEW_LEVELS.filter((level) => level.minigame && progress.minigames[level.minigame.id]?.plays > 0).length;
    this.cards.appendChild(element('p', 'menu-summary',
      `Avventura: ${completedNewCount(progress)}/50 · Cuori: ${progress.maxHearts}/5 · Porte scoperte: ${discovered}/20`));

    const layout = element('div', 'map-layout' + (this.mobileDetailOpen ? ' mobile-detail-open' : ''));
    const world = this._buildWorldMap(progress, selectedId, currentId,
      (regionId) => this._selectMapRegion(regionId, progress, onPlay, onMinigame));
    const detail = this._buildRegionDetail(mapRegionState(selectedId, progress), progress, onPlay, onMinigame);
    detail.querySelector('.region-back').addEventListener('click', () => {
      this.mobileDetailOpen = false;
      this.renderMenu(progress, onPlay, onMinigame);
      const target = [...this.cards.querySelectorAll('button')].find((button) => button.dataset.region === selectedId);
      this._focus(target);
    });
    layout.appendChild(world.panel); layout.appendChild(detail); this.cards.appendChild(layout);
    this._centerMapRegion(world.scroller, world.world, MAP_REGIONS.find((region) => region.id === selectedId));
  }

  renderComplete(stats, hasNext, onNext, onMenu) {
    const body = $('complete-body'); body.replaceChildren();
    body.appendChild(element('h2', '', `${stats.name} completato!`));
    body.appendChild(element('p', '', `🍕 Fette di sburropizza: ${stats.gems} / ${stats.gemTotal}`));
    body.appendChild(element('p', '', `👥 Amici liberati: ${stats.friends} / ${stats.friendsTotal}`));
    body.appendChild(element('p', '', `⏱ Tempo: ${stats.time}`));
    if (stats.ruleName) body.appendChild(element('p', 'complete-rule', `Regola: ${stats.ruleName}`));
    const next = $('btn-next'); next.textContent = 'Prossimo livello'; next.style.display = hasNext ? '' : 'none'; next.onclick = onNext;
    $('btn-menu').onclick = onMenu;
  }

  renderFailure(reason, onRetry, onMenu) {
    const body = $('complete-body'); body.replaceChildren();
    body.appendChild(element('h2', '', 'Livello non completato'));
    body.appendChild(element('p', '', reason));
    const retry = $('btn-next'); retry.textContent = 'Riprova'; retry.style.display = ''; retry.onclick = onRetry;
    $('btn-menu').onclick = onMenu;
  }
}
