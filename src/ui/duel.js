import { $, element, svgElement } from './dom.js';
import { TeamPortraits } from '../team-portraits.js';
import {
  DUEL_SIZE, DUEL_DIFFICULTIES, duelArenas, duelControlsText, duelDefaultArena,
  duelGallery, duelRoster, duelTeamAdd, duelTeamForCpu, duelTeamMove, duelTeamRandom,
  duelTeamReady, duelTeamRemove, duelTeamSquad,
} from '../duel.js';

// Pannello del Duello Mandello: modalità, due squadre e avvio, in tre passi
// (squadre, scenario, conferma). La lotta, l'HUD e il cartello della regia
// stanno in src/ui/duel-hud.js, le pagine dello scenario e della conferma in
// src/ui/duel-arena.js. Nessuna regola vive qui: le regole stanno in
// src/duel.js, il combattimento in src/main/duel.js.

/** I tre passi, nell'ordine in cui si attraversano. */
export const DUEL_STEPS = Object.freeze(['teams', 'arena', 'confirm']);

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
   * Apre il pannello sul primo passo. `options.pads` è il numero di controller
   * collegati, letto dal chiamante: la modalità PLAYER vs PLAYER si accende
   * solo con almeno un pad, perché due persone sulla stessa tastiera non ci
   * stanno.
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
    this.duelStage = 'teams';
    this.duelStarting = false;
    // Si riapre sul personaggio dell'ultimo duello confermato, come chiede la
    // regola della selezione: chi rientra ritrova la sua scelta, non la prima
    // scheda della griglia.
    const last = this.duelLast?.teams?.a?.[0];
    const known = last && gallery.some((card) => card.name === last && !card.locked);
    this.duelFocus = known ? last : '';
    this.renderDuelPanel();
    this.show(this.duelPanel, true);
    this.show(this.duelHudBox, false);
    this.show(this.duelResult, false);
    this.show(this.duelPause, false);
    this.show(this.duelCinema, false);
    return this.duelInfo;
  },

  closeDuel() {
    this.duelStopDrag();
    this.dvStageStop();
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

  /* ---------- i tre passi ---------- */

  /**
   * Cambia pagina. Si esce dalle squadre solo quando ci sono entrambe: dal
   * passo 2 e 3 si torna sempre indietro, perché le squadre sono già chiuse.
   */
  duelGoStep(step) {
    const info = this.duelInfo;
    if (!info) return false;
    const wanted = DUEL_STEPS.includes(step) ? step : 'teams';
    if (wanted !== 'teams' && !this.duelReady()) {
      this.toast('Servono almeno un personaggio per squadra.', 2400);
      return false;
    }
    this.duelStage = wanted;
    this.duelRenderStage();
    return true;
  },

  /** Il passo dopo: squadre → scenario → conferma. Dall'ultimo non si va oltre. */
  duelNext() {
    const at = DUEL_STEPS.indexOf(this.duelStage);
    return this.duelGoStep(DUEL_STEPS[Math.min(DUEL_STEPS.length - 1, at + 1)]);
  },

  /** Mostra una pagina sola, segna il passo acceso e spegne quelli non ancora aperti. */
  duelRenderStage() {
    const info = this.duelInfo;
    if (!info) return;
    const stage = DUEL_STEPS.includes(this.duelStage) ? this.duelStage : 'teams';
    this.duelStage = stage;
    for (const name of DUEL_STEPS) this.show($(`duel-page-${name}`), name === stage);
    const ready = this.duelReady();
    for (const button of [...($('duel-steps')?.children || [])]) {
      const step = button.dataset?.step || '';
      const picked = step === stage;
      button.classList.toggle('picked', picked);
      if (picked) button.setAttribute('aria-current', 'step');
      else button.removeAttribute?.('aria-current');
      button.disabled = !picked && step !== 'teams' && !ready;
    }
    if (stage === 'confirm') this.dvRenderConfirm();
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
    this.duelFocus = name;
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
    this.duelFocus = info.teams[info.side][info.teams[info.side].length - 1] || '';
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

  /**
   * Avvio: riempie la CPU se serve e passa la configurazione al combattimento.
   * Il pulsante vive solo nella pagina di conferma, quindi non c'è un secondo
   * controllo sul passo: chi arriva qui ha già le due squadre.
   */
  startDuelFromPanel() {
    const info = this.duelInfo;
    if (!info) return false;
    // Doppio clic, o clic mentre la lotta sta già partendo: non si entra due volte.
    if (this.duelStarting) return false;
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
    this.duelStarting = true;
    this.dvStageStop();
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
          // Il posto occupato è anche una scorciatoia: chi ci passa sopra vede
          // quel personaggio nel riquadro grande, chi ci clicca ce lo lascia,
          // senza togliere nessuno dalla squadra. Il puntatore sul posto è
          // l'unico modo di rigirare un membro già schierato che non sia
          // cercarlo di nuovo nella griglia.
          item.addEventListener('mouseenter', () => this.duelFocusCard(name));
          item.addEventListener('click', (event) => this.duelSlotWatch(name, event));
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
    this.dvRenderPreview();
    this.dvStageLoop();
    const ready = this.duelReady();
    const start = $('btn-duel-start');
    if (start) {
      start.disabled = !ready;
      start.textContent = ready ? 'Combatti' : 'Squadre 1/5 e 1/5 per partire';
    }
    const clear = $('btn-duel-clear');
    if (clear) clear.disabled = info.mode === 'cpu' && info.side === 'b';
    const next = $('btn-duel-next');
    if (next) {
      next.disabled = !ready;
      next.title = ready ? '' : 'Prima chiudi le due squadre.';
    }
    this.duelRenderStage();
  },

  /**
   * La griglia delle schede: prima la carta «?», poi tutti i personaggi. Chi
   * passa col puntatore o col fuoco finisce nel riquadro grande, come nella
   * selezione dei picchiaduro.
   */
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
        button.classList.toggle('focused', this.duelFocus === card.name);
        // Due modi per dire «questo è quello che vedi grande»: il puntatore e
        // il fuoco da tastiera. Il clic schiera e lascia il riquadro su di lui.
        button.addEventListener('mouseenter', () => this.duelFocusCard(card.name));
        button.addEventListener('focus', () => this.duelFocusCard(card.name));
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

  /** Il personaggio in evidenza passa nel riquadro grande, senza ridisegnare la griglia. */
  duelFocusCard(name) {
    if (typeof name !== 'string' || name === this.duelFocus) return false;
    this.duelFocus = name;
    const grid = $('duel-grid');
    for (const node of [...(grid?.children || [])]) {
      if (node.dataset?.name) node.classList.toggle('focused', node.dataset.name === name);
    }
    this.dvRenderPreview();
    return true;
  },

  /**
   * Il clic su un posto occupato: quel personaggio resta nel riquadro grande.
   * La squadra non si tocca, la × e la manopola fanno il loro lavoro come
   * prima, e un secondo clic sullo stesso posto non fa niente di nuovo.
   */
  duelSlotWatch(name, event = null) {
    if (typeof name !== 'string' || !name) return false;
    const from = event?.target;
    if (from?.closest?.('.duel-slot-grip, .duel-slot-remove')) return false;
    if (this.duelFocus === name) { this.dvRenderPreview(); return true; }
    return this.duelFocusCard(name);
  },

  /* ---------- fili della pagina ---------- */

  duelWire() {
    if (this._duelWired) return;
    this._duelWired = true;
    this.duelPanel = $('duel'); this.duelHudBox = $('duel-hud'); this.duelResult = $('duel-result');
    this.duelPause = $('duel-pause'); this.duelCinema = $('duel-cinema');
    this.duelBanner = $('duel-banner'); this.duelDiffButtons = [...document.querySelectorAll?.('[data-diff]') || []];
    this.dvStageWire();
    $('duel-mode-cpu')?.addEventListener('click', () => this.setDuelMode('cpu'));
    $('duel-mode-pvp')?.addEventListener('click', () => this.setDuelMode('pvp'));
    for (const button of this.duelDiffButtons) button.addEventListener('click', () => this.setDuelDifficulty(button.dataset.diff));
    $('btn-duel-swap')?.addEventListener('click', () => this.setDuelSide(this.duelInfo?.side === 'a' ? 'b' : 'a'));
    $('btn-duel-clear')?.addEventListener('click', () => this.clearDuelSide());
    $('btn-duel-close')?.addEventListener('click', () => this.duelHandlers?.onClose?.());
    $('btn-duel-start')?.addEventListener('click', () => this.startDuelFromPanel());
    $('btn-duel-next')?.addEventListener('click', () => this.duelNext());
    $('btn-duel-back-teams')?.addEventListener('click', () => this.duelGoStep('teams'));
    $('btn-duel-next-confirm')?.addEventListener('click', () => this.duelGoStep('confirm'));
    $('btn-duel-back-arena')?.addEventListener('click', () => this.duelGoStep('arena'));
    // I tre passi in cima sono anche pulsanti: si torna indietro cliccandoli.
    for (const button of [...($('duel-steps')?.children || [])]) {
      button.addEventListener('click', () => this.duelGoStep(button.dataset?.step));
    }
    $('btn-duel-replay')?.addEventListener('click', () => this.duelHandlers?.onReplay?.());
    $('btn-duel-teams')?.addEventListener('click', () => this.duelHandlers?.onTeams?.());
    $('btn-duel-home')?.addEventListener('click', () => this.duelHandlers?.onHome?.());
    $('btn-duel-resume')?.addEventListener('click', () => this.duelHandlers?.onResume?.());
    $('btn-duel-quit')?.addEventListener('click', () => this.duelHandlers?.onQuit?.());
  },
};
