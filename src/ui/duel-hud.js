import { $, element, svgElement } from './dom.js';

// La parte del Duello che vive durante la lotta: HUD con le due barre e i
// cinque posti per lato, avviso centrale, cartello della regia, schermata
// finale e pausa. Sta in un file suo perché il pannello di scelta è già
// abbastanza lungo senza il ring.

/** Cuore del posto in HUD: disegnato, così il colore lo decide il CSS. */
function heartIcon() {
  const svg = svgElement('svg', { class: 'duel-heart', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  svg.appendChild(svgElement('path', {
    d: 'M12 21s-7.6-4.7-9.5-8.8C.9 8.6 2.9 5.4 6.4 5.4c2.1 0 3.4 1.2 4 2.1.6-.9 1.9-2.1 4-2.1 3.5 0 5.5 3.2 3.9 6.8C19.6 16.3 12 21 12 21z',
    fill: 'currentColor',
  }));
  return svg;
}

export const duelHudScreen = {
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
    const card = this.duelInfo?.roster?.find((entry) => entry.name === slot.name)
      || this.duelInfo?.gallery?.find((entry) => entry.name === slot.name);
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
};
