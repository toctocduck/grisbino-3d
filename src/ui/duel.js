import { $, element, svgElement } from './dom.js';
import { TeamPortraits } from '../team-portraits.js';
import {
  DUEL_SIZE, DUEL_DIFFICULTIES, duelArenas, duelControlsText, duelDefaultArena,
  duelRoster, duelTeamAdd, duelTeamForCpu, duelTeamRandom, duelTeamReady, duelTeamRemove, duelTeamSquad,
} from '../duel.js';

// Pannello del Duello Mandello: modalità, due squadre, arena, avvio. In lotta
// la stessa schermata gestisce HUD, cartello VS, avvisi e schermata finale.
// Nessuna regola vive qui: le regole stanno in src/duel.js e il combattimento in
// src/main/duel.js. Qui c'è solo la pagina.

const hex = (value) => `#${(Number(value) || 0).toString(16).padStart(6, '0')}`;

/** Il lucchetto delle arene chiuse: disegnato, non un carattere emoji. */
function lockIcon() {
  const svg = svgElement('svg', { class: 'duel-lock', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  svg.appendChild(svgElement('path', {
    d: 'M7 10V7a5 5 0 0 1 10 0v3',
    fill: 'none', stroke: '#ff3b3b', 'stroke-width': '2.4', 'stroke-linecap': 'round',
  }));
  svg.appendChild(svgElement('rect', {
    x: '4.5', y: '10', width: '15', height: '11', rx: '2', fill: '#ff3b3b',
  }));
  return svg;
}

/** Cuore del posto in HUD: disegnato, così il colore lo decide il CSS. */
function heartIcon() {
  const svg = svgElement('svg', { class: 'duel-heart', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  svg.appendChild(svgElement('path', {
    d: 'M12 21s-7.6-4.7-9.5-8.8C.9 8.6 2.9 5.4 6.4 5.4c2.1 0 3.4 1.2 4 2.1.6-.9 1.9-2.1 4-2.1 3.5 0 5.5 3.2 3.9 6.8C19.6 16.3 12 21 12 21z',
    fill: 'currentColor',
  }));
  return svg;
}

export const duelScreen = {
  /* ---------- apertura e chiusura ---------- */

  /**
   * Apre il pannello. `options.pads` è il numero di controller collegati, letto
   * dal chiamante: la modalità PLAYER vs PLAYER si accende solo con almeno un
   * pad, perché due persone sulla stessa tastiera non ci stanno.
   */
  openDuel(progress, options = {}) {
    this.duelWire();
    const roster = Array.isArray(options.roster) ? options.roster : duelRoster(progress);
    const arenas = Array.isArray(options.arenas) ? options.arenas : duelArenas(progress);
    const pads = Math.max(0, Math.min(2, Math.floor(Number(options.pads) || 0)));
    this.duelHandlers = {
      onStart: typeof options.onStart === 'function' ? options.onStart : () => {},
      onClose: typeof options.onClose === 'function' ? options.onClose : () => {},
      onHome: typeof options.onHome === 'function' ? options.onHome : () => {},
      onResume: typeof options.onResume === 'function' ? options.onResume : () => {},
      onQuit: typeof options.onQuit === 'function' ? options.onQuit : () => {},
      onReplay: typeof options.onReplay === 'function' ? options.onReplay : () => {},
      onTeams: typeof options.onTeams === 'function' ? options.onTeams : () => {},
    };
    this.duelInfo = {
      mode: pads > 0 && options.mode === 'pvp' ? 'pvp' : 'cpu',
      difficulty: DUEL_DIFFICULTIES[options.difficulty] ? options.difficulty : 'normale',
      side: 'a',
      teams: { a: [], b: [] },
      arena: duelDefaultArena(),
      roster, arenas, pads,
    };
    if (this.duelInfo.mode === 'cpu') this.duelInfo.teams.b = duelTeamForCpu(roster, this.duelInfo.teams.a);
    if (!this.duelPortraits) {
      try { this.duelPortraits = new TeamPortraits(); } catch { this.duelPortraits = null; }
    }
    this.renderDuelPanel();
    this.show(this.duelPanel, true);
    this.show(this.duelHudBox, false);
    this.show(this.duelResult, false);
    this.show(this.duelPause, false);
    this.show(this.duelCinema, false);
    return this.duelInfo;
  },

  closeDuel() {
    this.show(this.duelPanel, false);
    this.show(this.duelHudBox, false);
    this.show(this.duelResult, false);
    this.show(this.duelPause, false);
    this.show(this.duelCinema, false);
    this.hideDuelBanner();
    this.duelInfo = null;
  },

  duelReady() {
    const info = this.duelInfo;
    if (!info) return false;
    return duelTeamReady(info.teams.a) && duelTeamReady(info.teams.b);
  },

  /* ---------- scelte ---------- */

  setDuelMode(mode) {
    const info = this.duelInfo;
    if (!info) return false;
    const wanted = mode === 'pvp' ? 'pvp' : 'cpu';
    if (wanted === 'pvp' && info.pads < 1) {
      this.toast('PLAYER vs PLAYER vuole almeno un controller collegato al PC.', 3000);
      this.renderDuelPanel();
      return false;
    }
    info.mode = wanted;
    info.teams.b = wanted === 'cpu' ? duelTeamForCpu(info.roster, info.teams.a) : [];
    this.renderDuelPanel();
    return true;
  },

  setDuelDifficulty(id) {
    if (!this.duelInfo || !DUEL_DIFFICULTIES[id]) return false;
    this.duelInfo.difficulty = id;
    this.renderDuelPanel();
    return true;
  },

  setDuelSide(side) {
    if (!this.duelInfo) return false;
    this.duelInfo.side = side === 'b' ? 'b' : 'a';
    this.renderDuelPanel();
    return true;
  },

  setDuelArena(index) {
    const info = this.duelInfo;
    if (!info) return false;
    const arena = info.arenas.find((entry) => entry.index === Number(index));
    if (!arena || arena.locked) return false;
    info.arena = arena.index;
    this.renderDuelPanel();
    return true;
  },

  toggleDuelPick(name) {
    const info = this.duelInfo;
    if (!info || typeof name !== 'string') return false;
    const side = info.side;
    const team = info.teams[side];
    // In PLAYER vs CPU la squadra della CPU la decide la CPU, salvo che il
    // giocatore non decida di cambiarla: la mano umana vince sempre.
    if (info.mode === 'cpu' && side === 'b') return false;
    info.teams[side] = team.includes(name) ? duelTeamRemove(team, name) : duelTeamAdd(team, name, info.roster);
    this.renderDuelPanel();
    return true;
  },

  /** Carta «?»: un nome a caso fra quelli non ancora schierati. */
  randomDuelPick() {
    const info = this.duelInfo;
    if (!info) return false;
    if (info.mode === 'cpu' && info.side === 'b') return false;
    const before = info.teams[info.side];
    info.teams[info.side] = duelTeamRandom(before, info.roster);
    this.renderDuelPanel();
    return info.teams[info.side].length > before.length;
  },

  clearDuelSide() {
    const info = this.duelInfo;
    if (!info) return false;
    if (info.mode === 'cpu' && info.side === 'b') return false;
    info.teams[info.side] = [];
    this.renderDuelPanel();
    return true;
  },

  /** Avvio: riempie la CPU se serve e passa la configurazione al combattimento. */
  startDuelFromPanel() {
    const info = this.duelInfo;
    if (!info) return false;
    if (info.mode === 'cpu') {
      if (!duelTeamReady(info.teams.b)) info.teams.b = duelTeamForCpu(info.roster, info.teams.a);
    }
    if (!this.duelReady()) {
      this.toast('Servono almeno un personaggio per squadra.', 2600);
      return false;
    }
    const config = {
      mode: info.mode,
      difficulty: info.difficulty,
      arena: info.arena,
      teams: { a: duelTeamSquad(info.teams.a), b: duelTeamSquad(info.teams.b) },
      cards: info.roster,
      pads: info.pads,
    };
    this.show(this.duelPanel, false);
    this.duelLast = { ...config, arena: info.arena, difficulty: info.difficulty };
    this.duelHandlers.onStart(config);
    return true;
  },

  /* ---------- disegno del pannello ---------- */

  renderDuelPanel() {
    const info = this.duelInfo;
    if (!info || !this.duelPanel) return;
    const modeCpu = $('duel-mode-cpu'), modePvp = $('duel-mode-pvp');
    modeCpu?.classList.toggle('picked', info.mode === 'cpu');
    modePvp?.classList.toggle('picked', info.mode === 'pvp');
    if (modePvp) {
      const allowed = info.pads >= 1;
      modePvp.disabled = !allowed;
      modePvp.title = allowed ? '' : 'Collega almeno un controller per sfidare un’altra persona.';
    }
    for (const button of [...(this.duelDiffButtons || [])]) {
      button.classList.toggle('picked', button.dataset.diff === info.difficulty);
    }
    const diffRow = $('duel-diff-row');
    if (diffRow) diffRow.classList.toggle('hidden', info.mode !== 'cpu');
    const pads = $('duel-pads');
    if (pads) {
      const connected = info.pads === 0 ? 'Nessun controller collegato' : info.pads === 1 ? 'Un controller collegato' : 'Due controller collegati';
      pads.textContent = `${connected} · ${duelControlsText({ pads: info.pads, mode: info.mode })}`;
    }
    const note = $('duel-note');
    if (note) {
      note.textContent = info.mode === 'cpu'
        ? 'Tu scegli la squadra, la CPU parte dalla carta «?» e pesca cinque nomi a caso. Puoi cambiare la sua squadra quando vuoi.'
        : 'Due giocatori sullo stesso PC, fino a cinque personaggi per lato, uno alla volta sul ring.';
    }
    // Le due squadre: posti pieni e vuoti, con la × per togliere.
    for (const side of ['a', 'b']) {
      const list = $(`duel-slots-${side}`);
      const count = $(`duel-count-${side}`);
      const team = info.teams[side];
      if (count) count.textContent = `${team.length}/${DUEL_SIZE}`;
      if (!list) continue;
      list.replaceChildren();
      for (let index = 0; index < DUEL_SIZE; index++) {
        const name = team[index];
        const item = element('li', 'duel-slot' + (name ? ' filled' : ''));
        if (name) {
          item.appendChild(element('span', 'duel-slot-name', name));
          if (!(info.mode === 'cpu' && side === 'b')) {
            const remove = element('button', 'duel-slot-remove', '×');
            remove.type = 'button';
            remove.setAttribute('aria-label', `Togli ${name} dalla squadra ${side === 'a' ? 1 : 2}`);
            remove.addEventListener('click', () => this.toggleDuelPick(name));
            item.appendChild(remove);
          }
        } else item.appendChild(element('span', 'duel-slot-empty', 'libero'));
        list.appendChild(item);
      }
      const box = list.closest?.('.duel-team');
      box?.classList.toggle('active', info.side === side);
      box?.classList.toggle('cpu', info.mode === 'cpu' && side === 'b');
    }
    const label = $('duel-picker-label');
    if (label) {
      label.textContent = info.mode === 'cpu' && info.side === 'b'
        ? 'Squadra 2 · CPU'
        : `Scegli per la squadra ${info.side === 'a' ? 1 : 2} (${info.teams[info.side].length}/${DUEL_SIZE})`;
    }
    this.dvRenderGrid();
    this.dvRenderArenas();
    const start = $('btn-duel-start');
    if (start) {
      const ready = this.duelReady();
      start.disabled = !ready;
      start.textContent = ready ? 'Avvia il duello' : 'Squadre 1/5 e 1/5 per partire';
    }
    const clear = $('btn-duel-clear');
    if (clear) clear.disabled = info.mode === 'cpu' && info.side === 'b';
  },

  /** La griglia delle schede: prima la carta «?», poi tutti i personaggi. */
  dvRenderGrid() {
    const info = this.duelInfo, grid = $('duel-grid');
    if (!info || !grid) return;
    grid.replaceChildren();
    const side = info.side;
    const team = info.teams[side];
    const lockedSide = info.mode === 'cpu' && side === 'b';
    const randomCard = element('button', 'duel-card duel-card-random');
    randomCard.type = 'button';
    randomCard.appendChild(element('span', 'duel-card-mark', '?'));
    randomCard.appendChild(element('span', 'duel-card-name', 'A caso'));
    randomCard.appendChild(element('span', 'duel-card-line', 'pesca un nome libero'));
    randomCard.disabled = lockedSide || team.length >= DUEL_SIZE;
    randomCard.addEventListener('click', () => this.randomDuelPick());
    grid.appendChild(randomCard);
    for (const card of info.roster) {
      const button = element('button', 'duel-card');
      button.type = 'button';
      button.dataset.name = card.name;
      button.classList.toggle('picked', team.includes(card.name));
      button.classList.toggle('boss', Boolean(card.boss));
      const frame = element('div', 'duel-card-frame');
      const portrait = card.boss ? null : this.duelPortraits?.portrait?.({ name: card.name, color: card.color });
      if (portrait) frame.appendChild(portrait);
      else frame.appendChild(element('span', 'duel-card-silhouette'));
      button.appendChild(frame);
      button.appendChild(element('span', 'duel-card-name', card.name));
      button.appendChild(element('span', 'duel-card-line', card.boss ? 'boss' : (card.title || '')));
      button.addEventListener('click', () => this.toggleDuelPick(card.name));
      grid.appendChild(button);
    }
  },

  /** Le arene: miniatura col cielo del livello, lucchetto rosso se chiusa. */
  dvRenderArenas() {
    const info = this.duelInfo, grid = $('duel-arenas');
    if (!info || !grid) return;
    grid.replaceChildren();
    let chosen = null;
    for (const arena of info.arenas) {
      if (arena.index === info.arena) chosen = arena;
      const card = element('button', 'duel-arena' + (arena.locked ? ' locked' : '') + (arena.index === info.arena ? ' picked' : ''));
      card.type = 'button';
      card.disabled = arena.locked;
      card.dataset.index = String(arena.index);
      const thumb = element('span', 'duel-arena-thumb');
      thumb.style.background = `linear-gradient(160deg, ${hex(arena.sky?.[0] ?? 0x7fc8ff)}, ${hex(arena.sky?.[1] ?? 0xffe9b8)})`;
      card.appendChild(thumb);
      if (arena.locked) {
        card.appendChild(lockIcon());
        card.appendChild(element('span', 'duel-arena-name', '???'));
        card.appendChild(element('span', 'duel-arena-sub', 'Bloccata: completa la tappa'));
      } else {
        card.appendChild(element('span', 'duel-arena-name', arena.name));
        card.appendChild(element('span', 'duel-arena-sub', arena.zone));
      }
      card.addEventListener('click', () => this.setDuelArena(arena.index));
      grid.appendChild(card);
    }
    const label = $('duel-arena-name');
    if (label) label.textContent = chosen ? `${chosen.name} · ${chosen.sub || ''}` : 'Scegli dove combattere';
  },

  /* ---------- in lotta ---------- */

  /** HUD della lotta: due lati, barra del combattente attivo e i cinque posti. */
  duelHud(state) {
    if (!this.duelHudBox || !state) return;
    this.show(this.duelHudBox, true);
    const key = JSON.stringify({
      a: state.a && [state.a.name, Math.round(state.a.ratio * 100), state.a.slots],
      b: state.b && [state.b.name, Math.round(state.b.ratio * 100), state.b.slots],
    });
    if (key === this._duelHudKey) return;
    this._duelHudKey = key;
    for (const side of ['a', 'b']) {
      const data = state[side];
      const name = $(`duel-name-${side}`), bar = $(`duel-bar-${side}`), pips = $(`duel-pips-${side}`);
      if (name && data) name.textContent = data.name || '';
      if (bar && data) {
        bar.style.width = `${Math.round(Math.max(0, Math.min(1, data.ratio)) * 100)}%`;
        bar.classList.toggle('low', data.ratio <= 0.34);
      }
      if (pips && data) {
        pips.replaceChildren();
        for (const slot of data.slots || []) {
          pips.appendChild(this.dvPip(slot));
        }
      }
    }
  },

  /** Un posto della squadra in HUD: ritratto, cuore (pieno, in panchina, spento). */
  dvPip(slot) {
    const pip = element('li', `duel-pip ${slot.state}`);
    pip.title = slot.name;
    pip.setAttribute('aria-label', `${slot.name}: ${slot.state === 'active' ? 'sul ring' : slot.state === 'bench' ? 'in panchina' : 'fuori'}`);
    const frame = element('span', 'duel-pip-frame');
    const card = this.duelInfo?.roster?.find((entry) => entry.name === slot.name);
    const portrait = card && !card.boss ? this.duelPortraits?.portrait?.({ name: card.name, color: card.color }) : null;
    if (portrait) frame.appendChild(portrait);
    else frame.appendChild(element('span', 'duel-pip-fallback'));
    frame.appendChild(heartIcon());
    pip.appendChild(frame);
    pip.appendChild(element('span', 'duel-pip-name', slot.name));
    return pip;
  },

  hideDuelHud() {
    this._duelHudKey = null;
    this.show(this.duelHudBox, false);
  },

  /** Avviso centrale: «Entra Joe», «Squadra 2 a terra», e simili. */
  showDuelBanner(text, ms = 1800) {
    const banner = this.duelBanner || $('duel-banner');
    if (!banner) return;
    this.duelBanner = banner;
    banner.textContent = text || '';
    banner.classList.add('show');
    clearTimeout(this._duelBannerT);
    this._duelBannerT = setTimeout(() => banner.classList.remove('show'), Math.max(300, ms));
  },

  hideDuelBanner() {
    clearTimeout(this._duelBannerT);
    this.duelBanner?.classList.remove('show');
  },

  /** Regia: cartello con i due nomi, la battuta del momento e il VS. */
  showDuelCinema({ a = '', b = '', text = '', vs = false } = {}) {
    const overlay = this.duelCinema || $('duel-cinema');
    if (!overlay) return;
    this.duelCinema = overlay;
    this.show(overlay, true);
    overlay.classList.toggle('versus', vs);
    const nameA = $('duel-cinema-a'), nameB = $('duel-cinema-b'), line = $('duel-cinema-line'), card = $('duel-cinema-vs');
    if (nameA) nameA.textContent = a;
    if (nameB) nameB.textContent = b;
    if (line) line.textContent = text;
    if (card) card.textContent = vs ? 'VS' : '';
    card?.classList.toggle('show', vs);
  },

  hideDuelCinema() {
    this.show(this.duelCinema || $('duel-cinema'), false);
  },

  /** Fine del duello: vincitore, frase, squadra superstite e tre vie d'uscita. */
  showDuelResult({ title = '', text = '', team = [], name = '' } = {}) {
    const panel = this.duelResult || $('duel-result');
    if (!panel) return;
    this.duelResult = panel;
    this.show(panel, true);
    const heading = $('duel-result-title'), body = $('duel-result-text'), list = $('duel-result-team');
    if (heading) heading.textContent = title;
    if (body) body.textContent = text;
    if (list) {
      list.replaceChildren();
      for (const entry of team) list.appendChild(element('li', '', entry));
    }
    const kicker = $('duel-result-name');
    if (kicker) kicker.textContent = name;
  },

  hideDuelResult() {
    this.show(this.duelResult || $('duel-result'), false);
  },

  showDuelPause(on) {
    this.show(this.duelPause || $('duel-pause'), Boolean(on));
  },

  /* ---------- fili della pagina ---------- */

  duelWire() {
    if (this._duelWired) return;
    this._duelWired = true;
    this.duelPanel = $('duel'); this.duelHudBox = $('duel-hud'); this.duelResult = $('duel-result');
    this.duelPause = $('duel-pause'); this.duelCinema = $('duel-cinema');
    this.duelBanner = $('duel-banner'); this.duelDiffButtons = [...document.querySelectorAll?.('[data-diff]') || []];
    $('duel-mode-cpu')?.addEventListener('click', () => this.setDuelMode('cpu'));
    $('duel-mode-pvp')?.addEventListener('click', () => this.setDuelMode('pvp'));
    for (const button of this.duelDiffButtons) button.addEventListener('click', () => this.setDuelDifficulty(button.dataset.diff));
    $('btn-duel-swap')?.addEventListener('click', () => this.setDuelSide(this.duelInfo?.side === 'a' ? 'b' : 'a'));
    $('btn-duel-clear')?.addEventListener('click', () => this.clearDuelSide());
    $('btn-duel-close')?.addEventListener('click', () => this.duelHandlers?.onClose?.());
    $('btn-duel-start')?.addEventListener('click', () => this.startDuelFromPanel());
    $('btn-duel-replay')?.addEventListener('click', () => this.duelHandlers?.onReplay?.());
    $('btn-duel-teams')?.addEventListener('click', () => this.duelHandlers?.onTeams?.());
    $('btn-duel-home')?.addEventListener('click', () => this.duelHandlers?.onHome?.());
    $('btn-duel-resume')?.addEventListener('click', () => this.duelHandlers?.onResume?.());
    $('btn-duel-quit')?.addEventListener('click', () => this.duelHandlers?.onQuit?.());
  },
};
