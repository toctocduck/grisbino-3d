import { LEVEL_BLOCKS, NEW_LEVELS } from './levels.js';
import { levelLock, completedNewCount } from './progression.js';
import { MINIGAMES } from './minigame-core.js';
import { touchDevice } from './device.js';
import {
  MAP_REGIONS, MAP_VIEWBOX, MAP_ROUTE, ARCHIVE_ROUTE, ZONE_VIEWBOX,
  mapRegionState, currentMapRegion, zoneStopPoints, zoneRoutePath,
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
    this.damageEl = $('damage-indicator');
    this.menu = $('menu'); this.pause = $('pause'); this.done = $('complete'); this.cards = $('cards');
    this.touchDevice = touchDevice;
    this.selectedRegionId = null;
    this.mapMode = 'world';
    this.shakeT = 0; this.damageT = 0; this.damageSide = null; this._toast = 0; this._dlg = 0;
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
  setHud(state) {
    this.hud.querySelector('.hp').textContent = `HP ${Math.max(0, state.hp)}/${Math.max(0, state.hpMax)}`;
    this.hud.querySelector('.gems').textContent = `Fette ${state.gems}`;
    this.hud.querySelector('.friends').textContent = `Amici ${state.friends}/${state.friendsTotal}`;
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
    wind.textContent = Math.abs(state.wind || 0) < 0.08 ? 'Vento: calma' : `Vento ${state.wind > 0 ? '+' : '-'}${Math.abs(state.wind).toFixed(1)}`;
  }
  show(el, on) { if (el) el.classList.toggle('hidden', !on); }

  _focusables(container) {
    if (!container) return [];
    return [...container.querySelectorAll('button:not(:disabled), summary')].filter((el) => {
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
      if (region.id === currentId) button.setAttribute('aria-current', 'true');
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

  _selectMapRegion(regionId, progress, onPlay, onMinigame) {
    this.selectedRegionId = regionId;
    this.mapMode = 'zone';
    this.renderMenu(progress, onPlay, onMinigame);
    const buttons = [...this.cards.querySelectorAll('button')];
    const target = buttons.find((button) => button.classList.contains('zone-stop-card') && !button.disabled)
      || buttons.find((button) => button.classList.contains('door-replay'))
      || buttons.find((button) => button.classList.contains('region-back'));
    this._focus(target);
  }

  showWorldMap(progress, onPlay, onMinigame) {
    this.mapMode = 'world';
    this.renderMenu(progress, onPlay, onMinigame);
    const target = [...this.cards.querySelectorAll('button')]
      .find((button) => button.dataset.region === this.selectedRegionId);
    this._focus(target);
  }

  renderMenu(progress, onPlay, onMinigame) {
    const currentId = currentMapRegion(progress);
    if (!MAP_REGIONS.some((region) => region.id === this.selectedRegionId)) this.selectedRegionId = currentId;
    if (this.mapMode !== 'zone') this.mapMode = 'world';
    const selectedId = this.selectedRegionId;
    this.cards.className = `map-menu ${this.mapMode}-mode`;
    this.cards.setAttribute('data-map-mode', this.mapMode);
    this.cards.replaceChildren();
    const discovered = NEW_LEVELS.filter((level) => level.minigame && progress.minigames[level.minigame.id]?.plays > 0).length;
    this.cards.appendChild(element('p', 'menu-summary',
      `Avventura: ${completedNewCount(progress)}/50 · Cuori: ${progress.maxHearts}/5 · Porte scoperte: ${discovered}/20`));

    const layout = element('div', `map-layout ${this.mapMode}-mode`);
    layout.setAttribute('data-map-mode', this.mapMode);
    if (this.mapMode === 'world') {
      const world = this._buildWorldMap(progress, selectedId, currentId,
        (regionId) => this._selectMapRegion(regionId, progress, onPlay, onMinigame));
      layout.appendChild(world.panel); this.cards.appendChild(layout);
      this._centerMapRegion(world.scroller, world.world, MAP_REGIONS.find((region) => region.id === selectedId));
      return;
    }

    const selectedState = mapRegionState(selectedId, progress);
    const detail = this._buildRegionDetail(selectedState, progress, onPlay, onMinigame);
    detail.querySelector('.region-back').addEventListener('click', () => this.showWorldMap(progress, onPlay, onMinigame));
    layout.appendChild(detail); this.cards.appendChild(layout);
    const currentStop = selectedState.entries.findIndex((entry) => entry.index === selectedState.currentIndex);
    const stopIndex = currentStop >= 0 ? currentStop : selectedState.entries.length - 1;
    this._centerMapPoint(
      detail.querySelector('.zone-map-scroll'), detail.querySelector('.zone-map'),
      zoneStopPoints(selectedId)[stopIndex], ZONE_VIEWBOX,
    );
  }

  renderComplete(stats, hasNext, onNext, onMenu) {
    const body = $('complete-body'); body.replaceChildren();
    body.appendChild(element('h2', '', `${stats.name} completato!`));
    body.appendChild(element('p', '', `Fette di sbvrropizza: ${stats.gems} / ${stats.gemTotal}`));
    body.appendChild(element('p', '', `Amici liberati: ${stats.friends} / ${stats.friendsTotal}`));
    body.appendChild(element('p', '', `Tempo: ${stats.time}`));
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
