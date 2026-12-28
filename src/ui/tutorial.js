// Avviso della lezione di zona 0 e contatore dell'obiettivo.
//
// Due pezzi, due momenti: `#tutorial` è il pannello che ferma il gioco e dice
// cosa provare, `#tutorial-goal` è la riga che resta in HUD mentre si prova. Il
// pannello si chiude con SPAZIO o con un tocco, quindi ha un solo gesto da
// imparare e nessun pulsante da centrare col pollice.
import { element } from './dom.js';

export const tutorialScreen = {
  /** Apre l'avviso di un obiettivo. `row` viene da tutorialProgress. */
  showTutorial(info = {}) {
    const node = this.tutorialEl;
    if (!node) return;
    const row = info.row || null;
    const card = element('div', 'tutorial-card');
    card.appendChild(element('span', 'tutorial-kicker', row ? `Prova ${row.index}/${row.total}` : 'Prova'));
    const title = element('h2', 'tutorial-title', String(info.title || 'Prova'));
    // #tutorial dichiara aria-labelledby="tutorial-title": l'id deve esistere
    // nel pannello, altrimenti il lettore di schermo annuncia un dialogo senza nome.
    title.id = 'tutorial-title';
    card.appendChild(title);
    card.appendChild(element('p', 'tutorial-text', String(info.text || '')));
    if (row) card.appendChild(element('span', 'tutorial-count', `${row.count}/${row.need} · ${row.short}`));
    card.appendChild(element('span', 'tutorial-continue',
      info.touch ? 'Tocca qui per continuare' : 'Premi SPAZIO o INVIO per continuare'));
    card.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.onTutorialContinue?.();
    });
    node.replaceChildren(card);
    node.classList.remove('hidden');
  },
  hideTutorial() {
    const node = this.tutorialEl;
    if (!node) return;
    node.classList.add('hidden');
    node.replaceChildren();
  },
  /** Riga in HUD: titolo dell'obiettivo, contatore e promemoria del gesto. */
  setTutorialGoal(row) {
    const node = this.tutorialGoalEl;
    if (!node) return;
    if (!row) {
      node.classList.add('hidden');
      node.replaceChildren();
      this._goalKey = null;
      return;
    }
    const key = `${row.id}:${row.count}:${row.need}`;
    if (key === this._goalKey) return;
    this._goalKey = key;
    const count = row.seconds ? `${row.count.toFixed(1)}s/${row.need}s` : `${Math.floor(row.count)}/${row.need}`;
    node.replaceChildren(
      element('b', 'tutorial-goal-title', row.label),
      element('span', 'tutorial-goal-count', count),
      element('span', 'tutorial-goal-short', row.short),
    );
    node.classList.remove('hidden');
  },
};
