import { $, element } from './dom.js';
import { cinemaAt, cinemaHint } from '../cinema.js';
import { sceneMarkup } from '../cutscenes.js';

// Schermata cinema: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const cinemaScreen = {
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
    // Toccando la card si va avanti come con SPAZIO, così «tocca per
    // continuare» è vero anche fuori dal pulsante. I due pulsanti hanno il loro
    // gestore: il controllo su `closest('button')` evita di saltare due volte.
    if (this.cinema) {
      this.cinema.onclick = (event) => {
        if (event?.target?.closest?.('button')) return;
        onNext?.();
      };
    }
    this.paintCinema(cinemaAt(script, 0));
    return script;
  }

  /**
   * Aggiorna la card solo quando cambia il segmento: la barra di avanzamento sì,
   * quella gira a ogni fotogramma. Niente innerHTML, solo testo.
   */,
  paintCinema(frame) {
    if (!this.cinema || !frame) return null;
    // Il minimo di lettura è una soglia, non una scadenza: `ready` cambia una
    // volta sola per riga e va nella chiave, se no il pulsante resterebbe
    // spento anche quando il tasto ricomincia a contare.
    const ready = frame.phase === 'done' ? false : frame.ready === true;
    const key = `${frame.index}:${frame.phase}:${ready ? 'go' : 'wait'}`;
    const fill = $('cinema-progress-fill');
    if (fill) fill.style.width = `${Math.round((frame.progress || 0) * 100)}%`;
    if (key === this.cinemaKey) return frame;
    this.cinemaKey = key;
    this.cinema.className = `cinema shot-${frame.shot || 'wide'} phase-${frame.phase || 'done'}${ready ? ' ready' : ''}`;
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
    if (next) {
      next.textContent = frame.phase === 'narration' ? 'Avanti' : 'Dopo';
      // Spento prima del minimo: il tasto non conta, e un pulsante acceso che
      // non risponde è peggio di un pulsante spento.
      next.disabled = !ready;
      next.setAttribute('aria-disabled', String(!ready));
    }
    // Come si va avanti lo dice la card, non il README: la riga cambia con il
    // dispositivo e con il segmento, e si spegne quando la regia chiude.
    const hint = $('cinema-hint');
    if (hint) hint.textContent = frame.phase === 'done' ? '' : cinemaHint(frame.phase, this.touchDevice === true);
    return frame;
  }

  /** Spegne la regia: la classe torna pulita, così la prossima tappa riparte da zero. */,
  closeCinema() {
    if (this.cinema) { this.cinema.className = 'cinema hidden'; this.cinema.onclick = null; }
    this.cinemaKey = null;
    return null;
  }

  /* ---------- titoli di coda ---------- */
  /**
   * Titoli di coda a fine avventura: sezioni, righe e riepilogo della partita.
   * Il pannello scorre da solo se è più alto dello schermo.
   */
};
