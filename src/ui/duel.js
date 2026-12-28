import { $, element, svgElement } from './dom.js';
import { TeamPortraits } from '../team-portraits.js';
import {
  DUEL_SIZE, DUEL_DIFFICULTIES, duelArenas, duelControlsText, duelDefaultArena,
  duelGallery, duelRoster, duelTeamAdd, duelTeamForCpu, duelTeamMove, duelTeamRandom,
  duelTeamReady, duelTeamRemove, duelTeamSquad,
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

/** Le sei palline della manopola di riordino: disegnate, non un carattere. */
function gripDots() {
  const svg = svgElement('svg', { class: 'duel-grip-dots', viewBox: '0 0 10 16', 'aria-hidden': 'true', focusable: 'false' });
  for (const [cx, cy] of [[3, 3], [7, 3], [3, 8], [7, 8], [3, 13], [7, 13]]) {
    svg.appendChild(svgElement('circle', { cx: String(cx), cy: String(cy), r: '1.7', fill: 'currentColor' }));
  }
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
    // La vetrina porta tutti, anche i chiusi: il pannello li disegna come
    // sagome nere con ???, mentre le regole lavorano solo sul roster aperto.
    const gallery = Array.isArray(options.gallery)
      ? options.gallery
      : Array.isArray(options.roster) ? options.roster : duelGallery(progress);
    const roster = Array.isArray(options.roster)
      ? options.roster
      : gallery.filter((card) => !card.locked).map(({ locked, ...card }) => card);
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
      roster, gallery, arenas, pads,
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

  /* ---------- ordine d'ingresso ---------- */

  /**
   * Sposta un personaggio dentro la squadra: l'ordine della lista è l'ordine
   * d'ingresso sul ring. Passa dalla regola pura e ridisegna; il fuoco torna
   * sulla stessa manopola, ora in un altro posto, così la tastiera non si perde.
   */
  duelMoveSlot(side, from, to) {
    const info = this.duelInfo;
    if (!info) return false;
    if (info.mode === 'cpu' && side === 'b') return false;
    const team = info.teams[side];
    if (!Array.isArray(team)) return false;
    const next = duelTeamMove(team, from, to);
    if (next.join('|') === team.join('|')) return false;
    info.teams[side] = next;
    this.renderDuelPanel();
    this.duelFocusSlot(side, Number(to));
    return true;
  },

  /** Il fuoco resta sulla manopola del posto in cui il personaggio è finito. */
  duelFocusSlot(side, index) {
    const list = $(`duel-slots-${side}`);
    const at = Math.max(0, Math.floor(Number(index) || 0));
    list?.children?.[at]?.querySelector?.('.duel-slot-grip')?.focus?.();
  },

  /** Tastiera sulla manopola: frecce per un posto, Home e End per gli estremi. */
  duelSlotKey(side, index, event) {
    const key = event?.key;
    if (!key) return false;
    const length = this.duelInfo?.teams?.[side]?.length || 0;
    let to = null;
    if (key === 'ArrowUp') to = index - 1;
    else if (key === 'ArrowDown') to = index + 1;
    else if (key === 'Home') to = 0;
    else if (key === 'End') to = length - 1;
    else return false;
    const moved = this.duelMoveSlot(side, index, to);
    if (moved) event.preventDefault?.();
    return moved;
  },

  /**
   * La manopola presa: da qui comanda il puntatore fino al rilascio. Il posto
   * che il personaggio prenderebbe si segna mentre si trascina, e il riordino
   * si fa una volta sola, al rilascio: niente nodi distrutti sotto il dito.
   */
  duelSlotGrab(side, index, event) {
    const info = this.duelInfo;
    if (!info) return false;
    if (info.mode === 'cpu' && side === 'b') return false;
    const team = info.teams[side];
    if (!Array.isArray(team) || index < 0 || index >= team.length) return false;
    this.duelStopDrag();
    const grip = event?.currentTarget || null;
    this.duelDrag = {
      side, index, target: index, pointerId: event?.pointerId ?? null,
      list: $(`duel-slots-${side}`), grip,
    };
    grip?.classList?.add?.('dragging');
    grip?.setPointerCapture?.(event?.pointerId);
    this._duelDragMove = (moveEvent) => this.duelSlotDragMove(moveEvent);
    this._duelDragEnd = (endEvent) => this.duelSlotDrop(endEvent);
    document?.addEventListener?.('pointermove', this._duelDragMove);
    document?.addEventListener?.('pointerup', this._duelDragEnd);
    document?.addEventListener?.('pointercancel', this._duelDragEnd);
    return true;
  },

  /** Il puntatore scorre: si segna il posto che il personaggio prenderebbe. */
  duelSlotDragMove(event) {
    const drag = this.duelDrag;
    if (!drag) return false;
    const y = Number(event?.clientY);
    if (!Number.isFinite(y)) return false;
    const list = drag.list || $(`duel-slots-${drag.side}`);
    const items = list?.children || [];
    if (!items.length) return false;
    // I posti vuoti stanno in fondo alla lista ma non sono posti della squadra:
    // il riordino si ferma all'ultimo nome.
    const names = this.duelInfo?.teams?.[drag.side]?.length || items.length;
    const limit = Math.max(1, Math.min(items.length, names));
    let target = drag.index;
    let measured = false;
    for (let i = 0; i < limit; i++) {
      const rect = items[i]?.getBoundingClientRect?.();
      const height = Number(rect?.height);
      const top = Number(rect?.top);
      if (!Number.isFinite(height) || !Number.isFinite(top) || height <= 0) continue;
      measured = true;
      target = i;
      if (y < top + height / 2) break;
    }
    if (!measured) return false;
    drag.target = Math.max(0, Math.min(limit - 1, target));
    items.forEach((item, i) => item?.classList?.toggle?.('drop-target', i === drag.target && i !== drag.index));
    return true;
  },

  /** Rilascio: si sposta se il posto è cambiato, poi si pulisce tutto. */
  duelSlotDrop() {
    const drag = this.duelDrag;
    this.duelStopDrag();
    if (!drag) return false;
    return this.duelMoveSlot(drag.side, drag.index, drag.target);
  },

  /** Fine del trascinamento: listener via, segni via, memoria libera. */
  duelStopDrag() {
    if (this._duelDragMove) document?.removeEventListener?.('pointermove', this._duelDragMove);
    if (this._duelDragEnd) {
      document?.removeEventListener?.('pointerup', this._duelDragEnd);
      document?.removeEventListener?.('pointercancel', this._duelDragEnd);
    }
    this._duelDragMove = null;
    this._duelDragEnd = null;
    const list = this.duelDrag?.list;
    for (const item of [...(list?.children || [])]) item?.classList?.remove?.('drop-target');
    this.duelDrag?.grip?.classList?.remove?.('dragging');
    this.duelDrag = null;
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
        ? 'Tu scegli la squadra; la CPU parte dalla carta «?» e pesca cinque nomi a caso, e la sua la decide lei. L’ordine dei posti è l’ordine d’ingresso: si cambia con la manopola accanto al nome.'
        : 'Due giocatori sullo stesso PC, fino a cinque personaggi per lato, uno alla volta sul ring. L’ordine dei posti è l’ordine d’ingresso: si cambia con la manopola accanto al nome.';
    }
    // Le due squadre: posti pieni e vuoti, con la × per togliere.
    for (const side of ['a', 'b']) {
      const list = $(`duel-slots-${side}`);
      const count = $(`duel-count-${side}`);
      const team = info.teams[side];
      if (count) count.textContent = `${team.length}/${DUEL_SIZE}`;
      if (!list) continue;
      list.replaceChildren();
      const editable = !(info.mode === 'cpu' && side === 'b');
      for (let index = 0; index < DUEL_SIZE; index++) {
        const name = team[index];
        const item = element('li', 'duel-slot' + (name ? ' filled' : ''));
        if (name) {
          item.dataset.name = name;
          item.dataset.index = String(index);
          item.setAttribute('aria-label', `Posto ${index + 1}: ${name}`);
          // La manopola sta sul fianco del posto: da lì si cambia l'ordine
          // d'ingresso, trascinando o con le frecce. L'ordine è la lista.
          if (editable) {
            const grip = element('button', 'duel-slot-grip');
            grip.type = 'button';
            grip.dataset.index = String(index);
            grip.setAttribute('aria-label', `Sposta ${name}: trascina, o frecce su e giù`);
            grip.setAttribute('aria-roledescription', 'manopola del riordino');
            grip.appendChild(gripDots());
            grip.addEventListener('keydown', (event) => this.duelSlotKey(side, index, event));
            grip.addEventListener('pointerdown', (event) => this.duelSlotGrab(side, index, event));
            item.appendChild(grip);
          }
          item.appendChild(element('span', 'duel-slot-name', name));
          if (editable) {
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
    const randomFrame = element('div', 'duel-card-frame duel-card-frame-random');
    randomFrame.appendChild(element('span', 'duel-card-mark', '?'));
    randomCard.appendChild(randomFrame);
    randomCard.appendChild(element('span', 'duel-card-name', 'A caso'));
    randomCard.appendChild(element('span', 'duel-card-line', 'pesca un nome libero'));
    randomCard.disabled = lockedSide || team.length >= DUEL_SIZE;
    randomCard.addEventListener('click', () => this.randomDuelPick());
    grid.appendChild(randomCard);
    // La vetrina è tutta la compagnia, non solo chi è già entrato: chi manca
    // resta una sagoma nera con tre punti interrogativi, spento e senza nome,
    // come nella collezione degli amici. Niente schede: il personaggio sta
    // nudo sulla griglia, e il nome è l'unica cornice che si concede.
    for (const card of (Array.isArray(info.gallery) ? info.gallery : info.roster)) {
      const hidden = Boolean(card.locked);
      const button = element('button', 'duel-card' + (hidden ? ' locked' : ''));
      button.type = 'button';
      if (hidden) {
        button.disabled = true;
        button.dataset.locked = '1';
        button.setAttribute('aria-label', 'Personaggio non ancora sbloccato');
      } else {
        button.dataset.name = card.name;
        button.classList.toggle('picked', team.includes(card.name));
        button.classList.toggle('boss', Boolean(card.boss));
      }
      const frame = element('div', 'duel-card-frame');
      // Il modello è quello vero, amico o boss: `card.boss` porta il tipo, e il
      // ritratto sa inquadrare anche una creatura alta il doppio di un amico.
      const portrait = this.duelPortraits?.portrait?.({
        name: card.name, color: card.color, boss: card.boss || null,
      });
      if (portrait) {
        // Per i chiusi il CSS annerisce il modello, così la sagoma è la sua,
        // non un cerchio qualunque: vale anche per i boss mai battuti.
        frame.classList.toggle('silhouette', hidden);
        frame.appendChild(portrait);
      } else {
        frame.appendChild(element('span', hidden ? 'duel-card-silhouette locked' : 'duel-card-silhouette'));
      }
      button.appendChild(frame);
      button.appendChild(element('span', 'duel-card-name', hidden ? '???' : card.name));
      button.appendChild(element('span', 'duel-card-line', hidden ? 'non sbloccato' : (card.boss ? 'boss' : (card.title || ''))));
      if (!hidden) button.addEventListener('click', () => this.toggleDuelPick(card.name));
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
    // Anche il boss in squadra ha la sua faccia in HUD, non un rettangolo grigio.
    const portrait = card
      ? this.duelPortraits?.portrait?.({ name: card.name, color: card.color, boss: card.boss || null })
      : null;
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
