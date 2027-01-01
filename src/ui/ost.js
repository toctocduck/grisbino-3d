import { $, element } from './dom.js';
import { OST_MODES, OST_MODE_DEFAULT, ostClock, ostMode, ostSeekRatio } from '../ost-player.js';
import { createOstVisualizer } from '../ost-visualizer.js';
import { OST_GROUPS, OST_TRACKS, ostTrack } from '../ost.js';

/** Larghezza massima del fumetto della nota: oltre, la riga di testo si perde. */
const OST_NOTE_WIDTH = 320;

/** Spazio della finestra, con valori di riserva per i test senza browser. */
function ostViewport() {
  const win = globalThis.window || {};
  const width = Math.max(240, Math.floor(Number(win.innerWidth) || 1024));
  const height = Math.max(240, Math.floor(Number(win.innerHeight) || 768));
  return { width, height };
}

// Schermata ost: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const ostScreen = {
  renderOst(handlers = {}) {
    this.ostHandlers = handlers;
    const host = this.ostBody || $('ost-body');
    if (!host) return [];
    this.ostButtons = new Map();
    this.ostNoteButtons = new Map();
    this.hideOstNote();
    host.replaceChildren();
    for (const group of OST_GROUPS) {
      const section = element('section', 'ost-group');
      section.dataset.ostGroup = group.id;
      section.appendChild(element('h3', '', group.label));
      if (group.note) section.appendChild(element('p', 'ost-group-note', group.note));
      const list = element('div', 'ost-list');
      for (const track of group.tracks) {
        // La riga porta i dati; la descrizione teorica, quando c'è, sta dietro
        // il pulsante «i» in un fumetto. Prima finiva dentro la riga, e c'erano
        // tracce da 227 caratteri.
        const item = element('div', 'ost-item');
        item.dataset.ostItem = track.id;
        const row = element('button', 'ost-row');
        row.type = 'button';
        row.dataset.ostId = track.id;
        row.setAttribute('aria-label', `${track.name}. ${track.where}. Premi per suonare.`);
        row.title = `${track.name} · ${track.where}`;
        row.appendChild(element('span', 'ost-caret', '▶'));
        const text = element('span', 'ost-row-text');
        text.appendChild(element('b', '', track.name));
        text.appendChild(element('small', '', track.where));
        row.appendChild(text);
        row.addEventListener('click', () => this.ostHandlers?.onPlay?.(track));
        this.ostButtons.set(track.id, row);
        item.appendChild(row);
        const note = typeof track.note === 'string' ? track.note.trim() : '';
        if (note) item.appendChild(this.ostNoteButton(track, note));
        list.appendChild(item);
      }
      section.appendChild(list);
      host.appendChild(section);
    }
    this.renderOstModes(handlers);
    const count = $('ost-count');
    if (count) count.textContent = `${OST_TRACKS.length} tracce in ${OST_GROUPS.length} gruppi`;
    return OST_TRACKS;
  }
,
  /**
   * Il pulsante «i» di una riga con descrizione. Non è un pulsante dentro un
   * pulsante: sta accanto alla riga, nello stesso contenitore, quindi il tocco
   * sull'uno non fa partire la traccia dell'altra. Sul mouse il fumetto si apre
   * al passaggio, sul dito al tocco, da tastiera con Invio o Spazio.
   */
  ostNoteButton(track, note) {
    const info = element('button', 'ost-info', 'i');
    info.type = 'button';
    info.dataset.ostNote = track.id;
    info.setAttribute('aria-expanded', 'false');
    info.setAttribute('aria-controls', 'ost-bubble');
    info.setAttribute('aria-label', `Dettagli su ${track.name}`);
    info.title = 'Dettagli del brano';
    info.addEventListener('click', (event) => {
      event?.stopPropagation?.();
      this.toggleOstNote(info, note);
    });
    // Il passaggio del mouse porta il fumetto su questo pulsante anche se un
    // altro era appuntato: un fumetto fermo su una riga mentre il mouse ne
    // guarda un'altra è la cosa che sembrava rotta.
    info.addEventListener('pointerenter', () => this.showOstNote(info, note));
    info.addEventListener('pointerleave', () => { if (!this.ostNotePinned) this.hideOstNote(); });
    info.addEventListener('focus', () => this.showOstNote(info, note));
    info.addEventListener('blur', () => { if (!this.ostNotePinned) this.hideOstNote(); });
    if (!this.ostNoteButtons) this.ostNoteButtons = new Map();
    this.ostNoteButtons.set(track.id, info);
    return info;
  }
,
  /**
   * Mostra il fumetto sotto il pulsante che l'ha chiesto, in posizione fissa:
   * dentro `.ost-body`, che scorre, un fumetto assoluto verrebbe tagliato dal
   * bordo. La larghezza è chiusa e il testo va a capo, così su un telefono
   * resta leggibile senza sbordare.
   */
  showOstNote(anchor, text) {
    const bubble = this.ostBubbleNode || this.createOstBubble();
    if (!bubble || !anchor || !text) return null;
    this.watchOstNote();
    const view = ostViewport();
    const rect = anchor.getBoundingClientRect?.() || {};
    bubble.textContent = text;
    bubble.hidden = false;
    const width = Math.min(OST_NOTE_WIDTH, Math.max(200, view.width - 24));
    bubble.style.width = `${width}px`;
    const height = Number(bubble.getBoundingClientRect?.()?.height) || 0;
    const right = Number(rect.right) || (Number(rect.left) || 0) + (Number(rect.width) || 0);
    const left = Math.max(12, Math.min(right - width, view.width - width - 12));
    const below = (Number(rect.bottom) || 0) + 8;
    const above = (Number(rect.top) || 0) - height - 8;
    const top = below + height > view.height - 12 && above > 12 ? above : below;
    bubble.style.left = `${Math.round(left)}px`;
    bubble.style.top = `${Math.round(top)}px`;
    bubble.setAttribute('aria-hidden', 'false');
    this.ostNoteAnchor = anchor;
    this.ostNoteButtons?.forEach((button) => button.setAttribute('aria-expanded', String(button === anchor)));
    return bubble;
  }
,
  /** Un clic sul pulsante apre il fumetto e lo lascia aperto; un altro lo chiude. */
  toggleOstNote(anchor, text) {
    this.watchOstNote();
    if (this.ostNotePinned && this.ostNoteAnchor === anchor) {
      this.hideOstNote();
      return null;
    }
    this.ostNotePinned = true;
    return this.showOstNote(anchor, text);
  }
,
  /** Chiude il fumetto e rimette tutti i pulsanti a «chiuso». */
  hideOstNote() {
    this.ostNotePinned = false;
    this.ostNoteAnchor = null;
    if (this.ostBubbleNode) {
      this.ostBubbleNode.hidden = true;
      this.ostBubbleNode.setAttribute('aria-hidden', 'true');
    }
    this.ostNoteButtons?.forEach((button) => button.setAttribute('aria-expanded', 'false'));
    return null;
  }
,
  /** Un fumetto solo per tutto il pannello, in fondo al documento. */
  createOstBubble() {
    const host = globalThis.document?.body;
    if (!host) return null;
    const bubble = element('div', 'ost-bubble');
    bubble.id = 'ost-bubble';
    bubble.hidden = true;
    bubble.setAttribute('role', 'tooltip');
    bubble.setAttribute('aria-hidden', 'true');
    host.appendChild(bubble);
    this.ostBubbleNode = bubble;
    return bubble;
  }
,
  /**
   * Scorrimento, ridimensionamento e Esc chiudono il fumetto: un fumetto
   * ancorato a una riga che si è spostata indicherebbe il vuoto.
   */
  watchOstNote() {
    if (this.ostNoteWatched) return;
    const doc = globalThis.document;
    if (!doc?.addEventListener) return;
    this.ostNoteWatched = true;
    doc.addEventListener('keydown', (event) => {
      if (event?.key === 'Escape') this.hideOstNote();
    }, true);
    doc.addEventListener('scroll', () => this.hideOstNote(), true);
    // Su un telefono Esc non esiste e il fumetto non si può toccare
    // (`pointer-events: none`): senza questo, l'unico modo di chiuderlo è
    // scorrere la lista. Un tocco ovunque tranne che sul pulsante lo chiude.
    doc.addEventListener('pointerdown', (event) => {
      // Niente da chiudere: il gestore resta montato per tutta la sessione e
      // non deve toccare quindici pulsanti a ogni tocco dell'applicazione.
      if (!this.ostBubbleNode || this.ostBubbleNode.hidden) return;
      const target = event?.target;
      const onInfo = Boolean(target && (target === this.ostNoteAnchor
        || target.dataset?.ostNote
        || target.closest?.('.ost-info')));
      if (!onInfo) this.hideOstNote();
    }, true);
    globalThis.window?.addEventListener?.('resize', () => this.hideOstNote());
  }
  /**
   * I cinque modi di ripetizione e i quattro comandi di trasporto. I pulsanti
   * sono simboli con un'etichetta accessibile: play, stop, indietro e avanti.
   * `onclick` e non `addEventListener` perché il pannello si ridisegna a ogni
   * apertura e i gestori non devono accumularsi.
   */,
  renderOstModes(handlers = {}) {
    const host = $('ost-modes');
    this.ostModeButtons = [];
    if (host) {
      host.replaceChildren();
      for (const mode of OST_MODES) {
        const button = element('button', 'ost-mode');
        button.type = 'button';
        button.dataset.ostMode = mode.id;
        button.textContent = mode.label;
        button.title = mode.hint;
        button.setAttribute('aria-label', `${mode.label}: ${mode.hint}`);
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => this.ostHandlers?.onMode?.(mode.id));
        host.appendChild(button);
        this.ostModeButtons.push(button);
      }
    }
    this.setOstMode(this.ostModeId || OST_MODE_DEFAULT);
    const prev = $('btn-ost-prev');
    if (prev) prev.onclick = () => this.ostHandlers?.onPrev?.();
    const next = $('btn-ost-next');
    if (next) next.onclick = () => this.ostHandlers?.onNext?.();
    const play = $('btn-ost-play');
    if (play) play.onclick = () => this.ostHandlers?.onToggle?.();
    const stop = $('btn-ost-stop');
    if (stop) stop.onclick = () => this.ostHandlers?.onStop?.();
    this.setOstProgress({});
    return OST_MODES;
  },

  /**
   * La spiegazione della modalità scelta, nella riga di stato sotto il
   * trasporto: è la stessa frase che il pulsante porta in `aria-label`, ma
   * scritta a schermo, perché su un telefono il `title` non compare mai e i
   * cinque nomi da soli non dicono cosa succede a fine traccia.
   */
  setOstModeNote(id = OST_MODE_DEFAULT) {
    const mode = ostMode(id);
    return this.setOstNote(`${mode.label}: ${mode.hint}`);
  }

  /** La modalità attiva: un pulsante premuto solo, come un gruppo di radio. */,
  setOstMode(id = OST_MODE_DEFAULT) {
    const active = ostMode(id).id;
    this.ostModeId = active;
    const buttons = this.ostModeButtons
      || (document.querySelectorAll?.('[data-ost-mode]') ? [...document.querySelectorAll('[data-ost-mode]')] : []);
    for (const button of buttons) {
      const on = button.dataset?.ostMode === active;
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.classList.toggle('active', on);
    }
    return active;
  }

  /**
   * Barra di avanzamento, tempi e stato del pulsante play. Chiamata a ogni
   * fotogramma dal loop solo mentre il pannello è aperto: scrive nel DOM solo
   * quando un valore cambia, così non ridisegna sessanta volte al secondo.
   */,
  setOstProgress(info = {}) {
    const data = info || {};
    const ratio = Math.min(1, Math.max(0, Number(data.ratio) || 0));
    const duration = Number(data.duration) || 0;
    const elapsed = Number(data.elapsed) || 0;
    const playing = Boolean(data.playing);
    const paused = Boolean(data.paused);
    const mode = ostMode(data.mode || this.ostModeId || OST_MODE_DEFAULT);
    const pass = Math.max(1, Math.trunc(Number(data.pass) || 1));
    const passes = Math.max(1, Math.trunc(Number(data.passes) || 1));

    const fill = $('ost-progress-fill');
    const thumb = $('ost-progress-thumb');
    if (fill || thumb) {
      // Il cursore e il riempimento dicono la stessa cosa: uno lo si guarda,
      // l'altro si trascina.
      if (this.seekRatios.Ost !== ratio) {
        this.seekRatios.Ost = ratio;
        const position = `${(ratio * 100).toFixed(2)}%`;
        if (fill) fill.style.width = position;
        if (thumb) thumb.style.left = position;
      }
    }
    const bar = $('ost-progress');
    if (bar) {
      const percent = String(Math.round(ratio * 100));
      if (bar.getAttribute('aria-valuenow') !== percent) bar.setAttribute('aria-valuenow', percent);
      const spoken = ostClock(elapsed);
      if (bar.getAttribute('aria-valuetext') !== spoken) bar.setAttribute('aria-valuetext', spoken);
      // Fermo non c'è niente da spostare: il cursore resta, il clic no.
      if (bar.getAttribute('aria-disabled') !== String(!playing)) {
        bar.setAttribute('aria-disabled', String(!playing));
      }
    }
    const time = $('ost-time');
    if (time) {
      const label = ostClock(elapsed);
      if (time.textContent !== label) time.textContent = label;
    }
    const totalNode = $('ost-total');
    if (totalNode) {
      const label = ostClock(duration);
      if (totalNode.textContent !== label) totalNode.textContent = label;
    }
    const passNode = $('ost-pass');
    if (passNode) {
      const label = !playing ? 'Fermo'
        : paused ? 'In pausa'
          : mode.id === 'single' ? `Giro ${pass}, senza fine`
            : passes > 1 ? `Ripetizione ${Math.min(pass, passes)} di ${passes}`
              : 'Un giro';
      if (passNode.textContent !== label) passNode.textContent = label;
    }
    const play = $('btn-ost-play');
    if (play) {
      const state = !playing ? 'idle' : paused ? 'paused' : 'playing';
      if (play.dataset.state !== state) {
        play.dataset.state = state;
        play.setAttribute('aria-label', !playing ? 'Riproduci' : paused ? 'Riprendi' : 'Metti in pausa');
        play.title = play.getAttribute('aria-label');
      }
    }
    return data;
  }
,
  openOst(handlers = {}, options = {}) {
    this.renderOst(handlers);
    this.mountOstSeek(handlers.onSeek);
    this.show(this.ost, true);
    // Il telefono apre lo stesso pannello senza lo schermo dello spettro: lì
    // ogni pixel in meno è spazio per l'elenco, e il canvas non si costruisce
    // nemmeno.
    if (options.visualizer !== false) this.ensureOstVisualizer();
    this.setOstPlaying(null);
    this.seekRatios.Ost = null;
    this.setOstProgress({ mode: this.ostModeId });
  }

  /**
   * Una barra che è anche cursore: clic, trascinamento e frecce danno un
   * rapporto 0..1, e chi suona lo trasforma in secondi. La UI non tocca il
   * tempo del player né il trasporto di Tone: manda il rapporto a chi suona e
   * si limita a mostrare il risultato al fotogramma dopo. Gli ascoltatori si
   * montano una volta sola, perché il nodo resta lo stesso fra un'apertura e
   * l'altra; il segno del montaggio sta in `dataset`, così due barre (OST e
   * home) usano lo stesso codice senza pestarsi i piedi.
   */,
  mountSeekBar(id, key, handler = null) {
    if (typeof handler === 'function') this.seekHandlers[key] = handler;
    const bar = $(id);
    const flag = `seek${key}`;
    if (!bar || bar.dataset?.[flag] === 'yes') return bar;
    if (bar.dataset) bar.dataset[flag] = 'yes';
    const emit = (event) => {
      const rect = bar.getBoundingClientRect?.();
      this.seekHandlers[key]?.(ostSeekRatio(event?.clientX, rect?.left, rect?.width));
    };
    bar.addEventListener?.('pointerdown', (event) => {
      if (bar.getAttribute?.('aria-disabled') === 'true') return;
      this.seeking[key] = true;
      // La cattura tiene il trascinamento attaccato alla barra anche quando il
      // dito o il mouse escono dai suoi bordi.
      try { bar.setPointerCapture?.(event.pointerId); } catch { /* niente cattura */ }
      event.preventDefault?.();
      emit(event);
    });
    bar.addEventListener?.('pointermove', (event) => { if (this.seeking[key]) emit(event); });
    bar.addEventListener?.('pointerup', (event) => {
      if (!this.seeking[key]) return;
      this.seeking[key] = false;
      emit(event);
    });
    bar.addEventListener?.('pointercancel', () => { this.seeking[key] = false; });
    bar.addEventListener?.('keydown', (event) => {
      if (bar.getAttribute?.('aria-disabled') === 'true') return;
      const current = Number(this.seekRatios[key]) || 0;
      const step = 0.05;
      const map = {
        ArrowRight: current + step, ArrowUp: current + step,
        ArrowLeft: current - step, ArrowDown: current - step,
        Home: 0, End: 1,
      };
      if (!(event.key in map)) return;
      event.preventDefault?.();
      this.seekHandlers[key]?.(Math.min(1, Math.max(0, map[event.key])));
    });
    return bar;
  }

  /** La barra dell'OST: `ostSeekHandler` resta il nome del gestore. */,
  mountOstSeek(handler = null) {
    if (typeof handler === 'function') this.ostSeekHandler = handler;
    return this.mountSeekBar('ost-progress', 'Ost', this.ostSeekHandler);
  }

  /** La barra della home: stesso codice, nodo e gestore diversi. */,
  mountHomeSeek(handler = null) {
    return this.mountSeekBar('home-progress', 'Home', handler);
  }

  /* ---------- player compatto della home ---------- */
  /**
   * Il trasporto della home: play/stop, avanti, barra e titolo che scorre. La
   * logica sta in `src/home-player.js`; qui si agganciano i nodi una volta
   * sola e si scrive quello che il gioco manda a ogni fotogramma. I tre
   * gestori sono le tre azioni: avvia o ferma, traccia dopo, sposta.
   */,
  mountHomePlayer(handlers = {}) {
    this.homeHandlers = { ...this.homeHandlers, ...handlers };
    const play = $('btn-home-play');
    if (play && play.dataset?.homeMounted !== 'yes') {
      if (play.dataset) play.dataset.homeMounted = 'yes';
      play.addEventListener?.('click', () => { play.blur?.(); this.homeHandlers?.onToggle?.(); });
    }
    const next = $('btn-home-next');
    if (next && next.dataset?.homeMounted !== 'yes') {
      if (next.dataset) next.dataset.homeMounted = 'yes';
      next.addEventListener?.('click', () => { next.blur?.(); this.homeHandlers?.onNext?.(); });
    }
    this.mountHomeSeek(handlers.onSeek);
    return this.homeHandlers;
  }

  /**
   * Titolo, etichette e stato del pulsante. Il titolo si scrive in due copie
   * perché lo scorrimento è continuo: quando la prima esce a sinistra la
   * seconda è già al suo posto, e il giro non si vede. La durata del giro la
   * decide `homeMarqueeSeconds`, non il CSS: un titolo lungo scorre più lento.
   */,
  setHomePlayer(info = {}) {
    const data = info || {};
    const title = String(data.title || 'Nessun brano');
    for (const id of ['home-title-a', 'home-title-b']) {
      const node = $(id);
      if (node && node.textContent !== title) node.textContent = title;
    }
    const marquee = $('home-title-marquee');
    if (marquee?.style) {
      const value = `${(Number(data.marqueeSeconds) || 12).toFixed(1)}s`;
      // Il loop passa qui a ogni fotogramma: si scrive solo quando la durata
      // cambia, che vuol dire solo quando cambia la traccia.
      const previous = typeof marquee.style.getPropertyValue === 'function'
        ? marquee.style.getPropertyValue('--home-marquee') : marquee.style['--home-marquee'];
      if (previous !== value) {
        if (typeof marquee.style.setProperty === 'function') marquee.style.setProperty('--home-marquee', value);
        else marquee.style['--home-marquee'] = value;
      }
    }
    const playing = Boolean(data.playing);
    const state = playing ? 'playing' : 'idle';
    const host = $('home-player');
    if (host?.dataset && host.dataset.state !== state) host.dataset.state = state;
    const play = $('btn-home-play');
    if (play) {
      if (play.dataset && play.dataset.state !== state) play.dataset.state = state;
      const label = playing ? `Ferma ${title}` : `Riproduci ${title}`;
      if (play.getAttribute?.('aria-label') !== label) {
        play.setAttribute('aria-label', label);
        play.title = label;
      }
    }
    const next = $('btn-home-next');
    if (next) {
      const label = data.nextTitle ? `Traccia successiva: ${data.nextTitle}` : 'Traccia successiva';
      if (next.getAttribute?.('aria-label') !== label) {
        next.setAttribute('aria-label', label);
        next.title = label;
      }
    }
    this.homePlayerId = data.id || null;
    return data;
  }

  /**
   * Barra, cursore e due orologi della home. Scrive solo quando un valore
   * cambia: il loop la chiama a ogni fotogramma, la home resta ferma a lungo.
   * Fermo il cursore non si sposta (`aria-disabled`), perché il player non ha
   * niente da spostare e il clic non deve fingere.
   */,
  setHomePlayerProgress(info = {}) {
    const data = info || {};
    const ratio = Math.min(1, Math.max(0, Number(data.ratio) || 0));
    this.seekRatios.Home = ratio;
    const position = `${(ratio * 100).toFixed(2)}%`;
    const fill = $('home-progress-fill');
    if (fill?.style && fill.style.width !== position) fill.style.width = position;
    const thumb = $('home-progress-thumb');
    if (thumb?.style && thumb.style.left !== position) thumb.style.left = position;
    const bar = $('home-progress');
    if (bar) {
      const percent = String(Math.round(ratio * 100));
      if (bar.getAttribute?.('aria-valuenow') !== percent) bar.setAttribute('aria-valuenow', percent);
      const spoken = ostClock(data.elapsed);
      if (bar.getAttribute?.('aria-valuetext') !== spoken) bar.setAttribute('aria-valuetext', spoken);
      const disabled = String(!data.playing);
      if (bar.getAttribute?.('aria-disabled') !== disabled) bar.setAttribute('aria-disabled', disabled);
    }
    const time = $('home-time');
    if (time) {
      const label = ostClock(data.elapsed);
      if (time.textContent !== label) time.textContent = label;
    }
    const total = $('home-total');
    if (total) {
      const label = ostClock(data.duration);
      if (total.textContent !== label) total.textContent = label;
    }
    return data;
  }

  /**
   * Lo schermo del visualizer: si costruisce una volta sola, alla prima
   * apertura. Se il canvas non c'è (o manca il contesto 2D) resta null e il
   * pannello funziona lo stesso, senza disegno.
   */,
  ensureOstVisualizer() {
    if (!this.ostVis) {
      const canvas = $('ost-vis');
      if (canvas) this.ostVis = createOstVisualizer(canvas);
    }
    return this.ostVis;
  }

  /**
   * Un fotogramma dello schermo. Lo spettro arriva da fuori: la UI non legge
   * l'audio, così il disegno è provabile e il motore resta l'unico padrone
   * del suono. Con spettro null si disegna il segnale assente.
   */,
  paintOst(spectrum = null, dt = 1 / 60) {
    const vis = this.ensureOstVisualizer();
    if (!vis) return null;
    return vis.draw({ spectrum, playing: Boolean(this.ostPlayingId), dt });
  }

  /** Traccia in riproduzione: riga accesa, titolo e pulsante Ferma. */,
  setOstPlaying(id = null) {
    this.ostPlayingId = id || null;
    const track = id ? ostTrack(id) : null;
    this.ostButtons?.forEach((row, key) => row.classList?.toggle('playing', key === this.ostPlayingId));
    if (!track) this.ostPlayingId = null;
    const now = $('ost-now');
    if (now) now.textContent = track ? track.name : 'Niente in riproduzione';
    const meta = $('ost-now-meta');
    // Qui restano i dati della traccia: la descrizione teorica sta nel fumetto
    // del pulsante «i», dove chi la cerca la trova, e non si ripete a ogni brano.
    if (meta) meta.textContent = track ? track.where : 'Scegli una traccia dall\'elenco.';
    const stop = $('btn-ost-stop');
    if (stop) stop.disabled = !track;
    // La barra riparte da zero quando si cambia traccia o si ferma tutto.
    if (!track) this.setOstProgress({ mode: this.ostModeId });
    if (this.ostVis && !track) this.ostVis.reset();
    return track;
  }

  /** Riga di stato sotto il pulsante Ferma: dice perché non parte, se non parte. */,
  setOstNote(text = '') {
    const note = $('ost-note');
    if (note) note.textContent = text;
    return text;
  }

  /* ---------- salvataggi ---------- */
};
