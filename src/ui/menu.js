import { $, element, svgElement, hudIcon } from './dom.js';
import { BOSS_RUSH_BOSSES, BOSS_RUSH_TITLE } from '../boss-rush.js';
import { COLLECTIBLES } from '../collectibles.js';
import { dailyCode, dailyLabel, dailyRecordFor, dailyTime } from '../daily.js';
import { bootStageLabel, bootsShownFor } from '../intro.js';
import { CHARACTERS, INTRO_BLOCK, INTRO_LEVELS, LEVELS, LEVEL_BLOCKS, NEW_LEVELS } from '../levels.js';
import { ARCHIVE_ROUTE, MAP_REGIONS, MAP_ROUTE, MAP_VIEWBOX, ZONE_VIEWBOX, currentMapRegion, getMapRegion, mapRegionState, zoneRoutePath, zoneStopPoints } from '../map.js';
import { MINIGAMES } from '../minigame-core.js';
import { levelLock, resumeLevelIndex } from '../progression.js';

// Schermata menu: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const menuScreen = {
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
,
  _centerMapPoint(scroller, map, point, viewBox) {
    const mapWidth = Number(map.clientWidth), viewportWidth = Number(scroller.clientWidth);
    if (!Number.isFinite(mapWidth) || !Number.isFinite(viewportWidth) || viewportWidth <= 0 || mapWidth <= viewportWidth) return;
    scroller.scrollLeft = Math.max(0, point.x / viewBox.width * mapWidth - viewportWidth / 2);
  }
,
  _centerMapRegion(scroller, world, region) {
    this._centerMapPoint(scroller, world, region, MAP_VIEWBOX);
  }
,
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
,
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
,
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
,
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
   */,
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
   */,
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
   */,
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
,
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
        ? 'Ondate: le quattro stanze dell’arena, sbloccate a partita finita.'
        : `Ondate: si sblocca a partita finita (${ready.done}/${ready.total} tappe).`;
      waves.setAttribute('aria-label', waves.title);
      // Il motivo per cui è spento non può stare solo nel `title`: la riga
      // sotto lo dice a chi non ha il mouse, e sparisce quando si sblocca.
      const wavesNote = $('waves-note');
      if (wavesNote) {
        wavesNote.hidden = ready.open;
        wavesNote.textContent = ready.open ? '' : `Si sblocca a partita finita: ${ready.done}/${ready.total} tappe fatte.`;
      }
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
};
