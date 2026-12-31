import { $, element, audioIcon } from './dom.js';
import { commandGroups } from '../commands.js';
import { VIEW_MODES, normalizeViewMode, viewSpec } from '../camera-views.js';

// Le due tendine della visuale: pausa e impostazioni. Stanno in un elenco solo
// perché il codice che le riempie e quello che le rilegge non possano
// dimenticarne una.
const VIEW_SELECTS = Object.freeze(['btn-pause-camera-view', 'set-camera-view']);
// Le due righe che spiegano la vista scelta, una sotto ogni tendina.
const VIEW_NOTES = Object.freeze(['pause-camera-view-note', 'set-camera-view-note']);

// Schermata panels: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const panelsScreen = {
  _fillCommands(host) {
    if (!host) return [];
    host.replaceChildren();
    const groups = commandGroups();
    for (const group of groups) {
      const block = element('div', 'cmd-group');
      block.appendChild(element('h3', '', group.title));
      const list = element('ul', 'cmd-list');
      for (const item of group.items) {
        const row = element('li', 'cmd-row');
        const keys = element('span', 'cmd-keys');
        for (const key of item.keys) keys.appendChild(element('kbd', '', key));
        row.appendChild(keys);
        row.appendChild(element('span', 'cmd-text', item.text));
        list.appendChild(row);
      }
      block.appendChild(list);
      host.appendChild(block);
    }
    return groups;
  }

  /** Riepilogo della pausa: muto, si legge restando nel livello. */,
  async openLibrary(progress) {
    if (!this.library) return null;
    const token = this.libraryToken = (this.libraryToken || 0) + 1;
    this.show(this.library, true);
    if (!this.bookViewer) {
      const [viewer, book] = await Promise.all([import('../book-viewer.js'), import('../book.js')]);
      // Chiuso mentre i moduli arrivavano: non si apre un pannello fantasma.
      if (token !== this.libraryToken) return null;
      this.summarizeLibrary = book.librarySummary;
      this.bookViewer = new viewer.BookViewer();
      this.bookViewer.mount({ root: this.library });
    }
    return this.bookViewer.open(this.summarizeLibrary(progress));
  }
,
  renderPauseCommands() {
    return this._fillCommands($('pause-commands'));
  }

  /**
   * Casella della camera agganciata. Lo stato lo dice la spunta, non il testo:
   * la pausa si legge di sfuggita, e chi gioca con la croce direzionale deve
   * capire subito se la camera è accesa o spenta. L'etichetta fissa sta
   * nell'HTML e dice a chi serve la modalità; qui si muove solo lo stato.
   */,
  renderCommands() {
    return this._fillCommands($('commands-body'));
  }

  /* ---------- audio acceso o spento, dalle schermate ferme ---------- */
  /**
   * Un pulsante per ogni schermata in cui si sente la musica del menu: home,
   * hub e tomo. Il disegno lo mette qui e non nell'HTML, perché è lo stesso in
   * tre punti; il clic non cambia niente da solo, chiama `onAudio`, che è il
   * gioco a decidere cosa vuol dire spegnere l'audio.
   */,
  mountAudioToggles() {
    const buttons = document.querySelectorAll?.('[data-audio-toggle]') || [];
    for (const button of buttons) {
      if (button.dataset?.audioMounted === 'yes') continue;
      button.replaceChildren?.(audioIcon());
      if (button.dataset) button.dataset.audioMounted = 'yes';
      button.addEventListener?.('click', () => { button.blur?.(); this.onAudio?.(); });
    }
    return buttons.length;
  }

  /**
   * Lo stato non vive nel pulsante: lo detta il motore audio e qui si riflette
   * su tutti i pulsanti insieme, con la classe per il disegno e l'etichetta che
   * dice cosa succede premendo. Restituisce true se l'audio è acceso.
   */,
  setAudioMuted(muted) {
    const off = Boolean(muted);
    this.audioMuted = off;
    const label = off ? 'Audio spento, premi per accendere' : 'Audio attivo, premi per spegnere';
    const buttons = document.querySelectorAll?.('[data-audio-toggle]') || [];
    for (const button of buttons) {
      button.classList?.toggle('is-muted', off);
      button.setAttribute?.('aria-pressed', off ? 'true' : 'false');
      button.setAttribute?.('aria-label', label);
      button.title = label;
    }
    return !off;
  }

  /* ---------- schermata corrente: la legge il CSS, non il codice ---------- */
  /**
   * Scrive su <body> quale schermata è aperta (home, hub, tomo, pannelli).
   * Serve al CSS per il palco a mezza pagina sulla home e per i veli dei
   * pannelli; nessun'altra logica legge questo valore.
   */,
  setCameraSticky(on, visible = true, locked = false) {
    // Con una vista diversa da quella da dietro non c'è niente da centrare: la
    // casella si spegne e si blocca, invece di mostrare accesa una preferenza
    // che non ha effetto. La scelta salvata resta, e torna al suo posto quando
    // si ritorna alla vista da dietro.
    const active = on === true && locked !== true;
    // Due caselle, una preferenza: quella della pausa e quella del pannello
    // delle impostazioni. Se una delle due manca (HTML vecchio) l'altra
    // continua a dire la verità invece di restare indietro.
    for (const [boxId, rowId] of [['btn-pause-camera', 'pause-camera-row'], ['set-camera-sticky', 'set-camera-row']]) {
      const input = $(boxId);
      if (!input) continue;
      // La casella è spuntata quando la centratura è accesa: lo stato si legge
      // dalla spunta, non dal testo, e la riga intera prende l'evidenza gialla.
      input.checked = active;
      input.disabled = locked === true;
      input.setAttribute('aria-checked', active ? 'true' : 'false');
      const row = $(rowId) || input;
      row.classList.toggle('active', active);
      row.classList.toggle('locked', locked === true);
      // Nella pausa di un minigioco la camera del livello non c'entra: la riga
      // si nasconde invece di mentire sullo stato di un'altra schermata.
      row.classList.toggle('hidden', visible === false);
    }
    return active;
  }
,
  /**
   * Riempie le due tendine dalle quattro viste. Le voci si ricostruiscono da
   * capo ogni volta: sono quattro, e una tendina duplicata costa meno di un
   * confronto sbagliato.
   */
  renderCameraViews() {
    const filled = [];
    for (const selectId of VIEW_SELECTS) {
      const select = $(selectId);
      if (!select) continue;
      select.replaceChildren?.();
      for (const view of VIEW_MODES) {
        const option = element('option', '', view.label);
        option.value = view.id;
        select.appendChild(option);
      }
      filled.push(selectId);
    }
    return filled;
  }
,
  /**
   * Scrive la vista scelta nelle due tendine e la sua spiegazione sotto.
   * `options.note` serve a chi ha già la frase pronta; senza, si usa quella
   * della scheda della vista.
   */
  setCameraView(mode, options = {}) {
    const id = normalizeViewMode(mode);
    this.renderCameraViews();
    for (const selectId of VIEW_SELECTS) {
      const select = $(selectId);
      if (!select) continue;
      select.value = id;
      if (select.dataset) select.dataset.view = id;
      select.setAttribute?.('title', viewSpec(id).label);
    }
    const note = options.note || viewSpec(id).note;
    for (const noteId of VIEW_NOTES) {
      const node = $(noteId);
      if (node) node.textContent = note;
    }
    return id;
  }

  /** Comandi dal menu: la parte dettagliata, in una finestra che scorre. */,
  setSaveStatus(text, tone = '') {
    const node = $('save-status');
    if (!node) return;
    node.textContent = text;
    node.className = `save-status${tone ? ` ${tone}` : ''}`;
  }

  /* ---------- modalità a ondate ---------- */

  /** Quante tappe della storia sono completate: serve al lucchetto del menu. */,
  openSaves(progress, info = {}) {
    this.setSaveStatus(info.text || 'Scarica il salvataggio per conservarlo, oppure carica un file .grisb ricevuto da qualcun altro.', info.tone || '');
    // La conferma dell'azzeramento non deve restare aperta da una visita
    // precedente: il pannello si apre sempre sul primo passo.
    this.setResetConfirm(false);
    this.show(this.saves, true);
  }

  /**
   * Conferma dell'azzeramento progressi: chiusa di default, il primo clic sul
   * pulsante la apre e non cancella niente. `true` la mostra, `false` la
   * richiude; il ruolo è di avviso, quindi lo stato resta leggibile anche a
   * chi usa un lettore di schermo.
   */,
  setResetConfirm(on) {
    const node = $('progress-reset-confirm');
    const active = on === true;
    if (!node) return active;
    node.classList.toggle('hidden', !active);
    node.setAttribute('aria-hidden', active ? 'false' : 'true');
    return active;
  }

  /* ---------- il libro: letto dal gioco, capitolo per capitolo ---------- */
  /**
   * Il libro pesa 300 KB di testo: i moduli si caricano al primo clic su
   * «Il libro», non all'avvio del gioco. Il pannello si mostra prima di
   * impaginare, perché la misura delle facciate ha senso solo da visibile:
   * chiuso, ogni pagina vale zero righe.
   */,
  closeLibrary() {
    this.libraryToken = (this.libraryToken || 0) + 1;
    this.bookViewer?.close();
    this.show(this.library, false);
  }

  /* ---------- regia dell'apertura: racconto e battute ---------- */
  /**
   * Prepara la cornice della regia. Il testo, i nomi e i puntini li scrive
   * paintCinema a ogni fotogramma; qui si agganciano solo i due pulsanti.
   */,
  renderComplete(stats, hasNext, onNext, onMenu) {
    const body = $('complete-body'); body.replaceChildren();
    body.appendChild(element('h2', '', `${stats.name} completato!`));
    body.appendChild(element('p', '', `Fette di sbobbapizza: ${stats.gems} / ${stats.gemTotal}`));
    body.appendChild(element('p', '', `Amici liberati: ${stats.friends} / ${stats.friendsTotal}`));
    body.appendChild(element('p', '', `Tempo: ${stats.time}`));
    if (stats.ruleName) body.appendChild(element('p', 'complete-rule', `Regola: ${stats.ruleName}`));
    const next = $('btn-next'); next.textContent = 'Prossimo livello'; next.style.display = hasNext ? '' : 'none'; next.onclick = onNext;
    $('btn-menu').onclick = onMenu;
  }

  /**
   * Schermata GAME OVER: le sette vite del gatto e tutti gli amici della zona
   * sono a terra. Due vie: ricominciare la zona dalla sua prima tappa o tornare
   * al menu. La zona non si riprende da dove si era rimasti.
   */,
  renderGameOver(stats = {}, onRestart, onMenu) {
    const body = $('gameover-body');
    if (body) {
      body.replaceChildren();
      // L'eroe della zona non è sempre Grisbino: la zona 7 si gioca con
      // Stefano, e il resoconto deve dire il nome di chi è caduto davvero.
      const hero = typeof stats.hero === 'string' && stats.hero ? stats.hero : 'Grisbino';
      const lives = Math.max(1, Math.floor(Number(stats.heroLives) || 7));
      body.appendChild(element('p', 'gameover-line', hero === 'Grisbino'
        ? `Le ${lives} vite di Grisbino e la squadra della zona sono a terra: nessun amico può più prenderne il posto.`
        : `${hero} è caduto con la sua ultima vita e la squadra della zona è a terra: nessun altro amico può prenderne il posto.`));
      if (stats.zone) body.appendChild(element('p', 'gameover-zone', stats.zone));
      if (stats.level) body.appendChild(element('p', 'gameover-level', `Tappa: ${stats.level}`));
      const fallen = Math.max(0, Math.floor(Number(stats.friends) || 0));
      if (fallen > 0) body.appendChild(element('p', 'gameover-friends', `Amici caduti in questa zona: ${fallen}`));
      const caged = Math.max(0, Math.floor(Number(stats.caged) || 0));
      if (caged > 0) body.appendChild(element('p', 'gameover-caged', `Amici ancora in gabbia: ${caged}, non possono entrare in campo.`));
      if (stats.first) body.appendChild(element('p', 'gameover-restart', `La zona riparte da «${stats.first}» con ${lives} ${lives === 1 ? 'vita' : 'vite'}.`));
    }
    const retry = $('btn-gameover-retry');
    if (retry) retry.onclick = () => onRestart?.();
    const button = $('btn-gameover-menu');
    if (button) button.onclick = () => onMenu?.();
    return stats;
  }
,
  renderFailure(reason, onRetry, onMenu) {
    const body = $('complete-body'); body.replaceChildren();
    body.appendChild(element('h2', '', 'Livello non completato'));
    body.appendChild(element('p', '', reason));
    const retry = $('btn-next'); retry.textContent = 'Riprova'; retry.style.display = ''; retry.onclick = onRetry;
    $('btn-menu').onclick = onMenu;
  }

  /**
   * Fine della corsa del giorno: tempo, record del giorno e codice della pista.
   * Due vie, rigiocare la stessa pista o tornare al menu.
   */,
  renderDaily(result = {}, onRetry, onMenu) {
    const body = $('complete-body');
    if (body) {
      body.replaceChildren();
      const win = result.win === true;
      body.appendChild(element('h2', '', win ? `Corsa del ${result.label} completata` : `Corsa del ${result.label} non finita`));
      if (win) body.appendChild(element('p', 'daily-time', `Tempo: ${result.time}`));
      else if (result.reason) body.appendChild(element('p', 'daily-reason', result.reason));
      const best = String(result.best || '');
      if (win && best) body.appendChild(element('p', 'daily-best', best === result.time ? 'È il tuo record di oggi.' : `Record di oggi: ${best}`));
      const record = Number(result.runs) > 0 ? `Corse di oggi: ${Math.floor(Number(result.runs))}` : '';
      if (record) body.appendChild(element('p', 'daily-runs', record));
      if (result.code) body.appendChild(element('p', 'daily-code', `Pista ${result.code}, ${Math.max(0, Math.floor(Number(result.islands) || 0))} isole`));
    }
    const next = $('btn-next');
    if (next) { next.textContent = 'Rigioca la corsa'; next.style.display = ''; next.onclick = () => onRetry?.(); }
    const menu = $('btn-menu');
    if (menu) menu.onclick = () => onMenu?.();
    return result;
  }
};
