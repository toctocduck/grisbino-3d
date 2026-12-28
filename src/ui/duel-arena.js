import { $, element, svgElement } from './dom.js';
import { ArenaThumbs, arenaSkyCss } from '../arena-thumbs.js';
import { DUEL_SIZE, DUEL_DIFFICULTIES } from '../duel.js';

// Le due pagine del pannello che vengono dopo le squadre: lo scenario e la
// conferma. Stanno qui perché il pannello delle squadre è già lungo di suo, e
// perché questa è l'unica parte che accende un contesto WebGL: le immagini
// delle arene le disegna `ArenaThumbs`, una volta per tappa.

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

export const duelArenaScreen = {
  /** Il disegnatore delle arene, acceso alla prima richiesta. */
  dvShots() {
    if (this.duelShots !== null && this.duelShots !== undefined) return this.duelShots;
    try { this.duelShots = new ArenaThumbs(); } catch { this.duelShots = null; }
    return this.duelShots;
  },

  /** L'arena scelta, o null. */
  dvArenaAt(index) {
    const wanted = Number(index);
    return (this.duelInfo?.arenas || []).find((arena) => arena.index === wanted) || null;
  },

  /**
   * Mette il disegno in un riquadro. Se WebGL manca resta la sfumatura del
   * cielo, che è la stessa informazione senza il palco: il pannello non si
   * rompe su un PC senza accelerazione.
   */
  dvPutShot(host, arena, scale = 1) {
    if (!host) return false;
    host.replaceChildren();
    host.style.background = arenaSkyCss(arena, 160);
    const shots = this.dvShots();
    const canvas = shots?.sprite?.(arena, scale) || shots?.image?.(arena) || null;
    host.classList.toggle('drawn', Boolean(canvas));
    if (!canvas) return false;
    canvas.className = 'duel-shot-canvas';
    host.appendChild(canvas);
    return true;
  },

  /** Le arene: miniatura della mappa vera, lucchetto rosso se chiusa. */
  dvRenderArenas() {
    const info = this.duelInfo, grid = $('duel-arenas');
    if (!info || !grid) return;
    grid.replaceChildren();
    for (const arena of info.arenas) {
      const chosen = arena.index === info.arena;
      const card = element('button', 'duel-arena' + (arena.locked ? ' locked' : '') + (chosen ? ' picked' : ''));
      card.type = 'button';
      card.disabled = arena.locked;
      card.dataset.index = String(arena.index);
      const thumb = element('span', 'duel-arena-thumb');
      this.dvPutShot(thumb, arena, 1);
      if (!arena.locked) {
        // Il nome non esce mai dal riquadro: va a capo, non si taglia.
        thumb.setAttribute('title', `${arena.name} · ${arena.zone}`);
      }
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
    this.dvRenderArenaShow();
  },

  /** L'arena scelta in grande: inquadratura laterale, nome, zona e nota. */
  dvRenderArenaShow() {
    const info = this.duelInfo;
    if (!info) return;
    const arena = this.dvArenaAt(info.arena);
    this.dvPutShot($('duel-arena-shot'), arena, 2);
    const name = $('duel-arena-name'), zone = $('duel-arena-zone'), sub = $('duel-arena-sub'), line = $('duel-arena-line');
    if (name) name.textContent = arena ? arena.name : 'Scegli dove combattere';
    if (zone) zone.textContent = arena ? arena.zone : '';
    if (sub) sub.textContent = arena?.sub || '';
    if (line) {
      line.textContent = arena?.locked
        ? 'Questa arena si apre completando la tappa.'
        : 'Si combatte sulla mappa della tappa, quella del suo boss: stessa pianta, stessi colori. Solo il torneo ha il ring.';
    }
  },

  /** La conferma: due squadre in fila, l'arena scelta e le due righe di riepilogo. */
  dvRenderConfirm() {
    const info = this.duelInfo;
    if (!info) return;
    for (const side of ['a', 'b']) {
      const list = $(`duel-confirm-${side}`);
      if (!list) continue;
      list.replaceChildren();
      const team = info.teams[side] || [];
      if (!team.length) {
        list.appendChild(element('li', 'duel-confirm-empty', 'nessuno'));
        continue;
      }
      team.forEach((name, index) => {
        const row = element('li', 'duel-confirm-row');
        row.appendChild(element('span', 'duel-confirm-rank', String(index + 1)));
        row.appendChild(element('span', 'duel-confirm-name', name));
        list.appendChild(row);
      });
    }
    const arena = this.dvArenaAt(info.arena);
    this.dvPutShot($('duel-confirm-shot'), arena, 1);
    const label = $('duel-confirm-arena');
    if (label) label.textContent = arena ? `${arena.name} · ${arena.zone}` : 'Nessuna arena scelta';
    const line = $('duel-confirm-line');
    if (line) {
      const mode = info.mode === 'cpu'
        ? `PLAYER vs CPU · ${DUEL_DIFFICULTIES[info.difficulty]?.label || 'Normale'}`
        : 'PLAYER vs PLAYER · due giocatori sullo stesso PC';
      const a = (info.teams.a || []).length, b = (info.teams.b || []).length;
      // A capo, non troncata: qui il testo dice tutto quello che sta per partire.
      line.textContent = `${mode} · squadre ${a}/${DUEL_SIZE} e ${b}/${DUEL_SIZE}. L'ordine della lista è l'ordine d'ingresso sul campo.`;
    }
  },
};
