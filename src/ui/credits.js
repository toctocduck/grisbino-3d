import { $, element } from './dom.js';

// Schermata credits: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const creditsScreen = {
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

};
