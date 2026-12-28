import { $ } from './dom.js';
import { CharacterStage, STAGE_TURN } from '../character-stage.js';
import { DUEL_SIZE } from '../duel.js';

// Il palco del personaggio in evidenza, nella pagina delle squadre: il modello
// vero che si guarda da davanti, di tre quarti e da dietro.
//
// La ricetta viene dalla skill di selezione dei personaggi (MengTo/Skills,
// build-3d-character-selector) tradotta in quello che questo progetto ha: i
// modelli sono costruiti in codice, non caricati, quindi non serve un token per
// gli scaricamenti; quello che serve è un contesto WebGL solo, il modello
// ricostruito solo al cambio scheda, il giro che ubbidisce al dito e alla
// tastiera e il disegno alla densità dello schermo. Sta in un file suo perché
// il pannello delle squadre è già lungo di suo.

export const duelStageScreen = {
  /**
   * Il palco del personaggio in evidenza: un contesto WebGL solo, acceso alla
   * prima richiesta e riusato per tutte le schede.
   */
  dvStage() {
    if (this.duelStage3d === null || this.duelStage3d === undefined) {
      try { this.duelStage3d = new CharacterStage(); } catch { this.duelStage3d = null; }
    }
    return this.duelStage3d;
  },

  /** I fili del palco: trascinamento, frecce, due pulsanti per girare. */
  dvStageWire() {
    const stage = this.dvStage();
    const canvas = $('duel-preview-canvas');
    this.dvStageOk = Boolean(stage && canvas && stage.attach(canvas));
    const frame = $('duel-preview-frame');
    if (frame) {
      frame.addEventListener('pointerdown', (event) => this.dvStageGrab(event));
      frame.addEventListener('keydown', (event) => this.dvStageKey(event));
    }
    $('duel-preview-left')?.addEventListener('click', () => this.dvStage()?.turnBy(STAGE_TURN));
    $('duel-preview-right')?.addEventListener('click', () => this.dvStage()?.turnBy(-STAGE_TURN));
  },

  /** Il puntatore scende sul modello: da qui il giro lo comanda il dito. */
  dvStageGrab(event) {
    const stage = this.dvStage();
    if (!stage?.ok) return false;
    this.duelYawDrag = { x: Number(event?.clientX) || 0 };
    event?.currentTarget?.setPointerCapture?.(event?.pointerId);
    this._duelYawMove = (move) => this.dvStageMove(move);
    this._duelYawEnd = () => this.dvStageRelease();
    document?.addEventListener?.('pointermove', this._duelYawMove);
    document?.addEventListener?.('pointerup', this._duelYawEnd);
    document?.addEventListener?.('pointercancel', this._duelYawEnd);
    return true;
  },

  dvStageMove(event) {
    const drag = this.duelYawDrag;
    if (!drag) return false;
    const x = Number(event?.clientX);
    if (!Number.isFinite(x)) return false;
    const dx = x - drag.x;
    drag.x = x;
    return Boolean(this.dvStage()?.dragBy(dx));
  },

  dvStageRelease() {
    if (this._duelYawMove) document?.removeEventListener?.('pointermove', this._duelYawMove);
    if (this._duelYawEnd) {
      document?.removeEventListener?.('pointerup', this._duelYawEnd);
      document?.removeEventListener?.('pointercancel', this._duelYawEnd);
    }
    this._duelYawMove = null;
    this._duelYawEnd = null;
    this.duelYawDrag = null;
    return true;
  },

  /** Le frecce girano il modello: la stessa cosa del trascinamento, da tastiera. */
  dvStageKey(event) {
    const stage = this.dvStage();
    const key = event?.key;
    if (!stage?.ok || !key) return false;
    let delta = 0;
    if (key === 'ArrowLeft') delta = STAGE_TURN;
    else if (key === 'ArrowRight') delta = -STAGE_TURN;
    else return false;
    event.preventDefault?.();
    return Boolean(stage.turnBy(delta));
  },

  /**
   * Il giro lento del modello. Un fotogramma per volta, e solo col pannello
   * aperto: chiuso o nascosto, il ciclo si ferma e non consuma niente.
   */
  dvStageLoop() {
    this.dvStageStop();
    if (typeof requestAnimationFrame !== 'function') return false;
    let last = null;
    const step = (now) => {
      this._duelStageFrame = null;
      if (!this.duelInfo || this.duelPanel?.classList?.contains?.('hidden')) return;
      const at = Number(now) || 0;
      const dt = last === null ? 0 : Math.min(0.1, (at - last) / 1000);
      last = at;
      if (dt > 0) this.duelStage3d?.advance(dt);
      this._duelStageFrame = requestAnimationFrame(step);
    };
    this._duelStageFrame = requestAnimationFrame(step);
    return true;
  },

  dvStageStop() {
    if (this._duelStageFrame != null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this._duelStageFrame);
    this._duelStageFrame = null;
    return true;
  },

  /**
   * Il ritratto fermo, copiato. Il canvas che torna dai ritratti è quello in
   * cache, già dentro la scheda: appeso qui si sposterebbe, lasciando la scheda
   * senza faccia e il riquadro con un disegno solo. La copia tiene ognuno al suo
   * posto, e vale anche quando WebGL manca e il palco non disegna.
   */
  dvStillCopy(source) {
    if (!source) return null;
    const doc = typeof document === 'undefined' ? null : document;
    if (!doc?.createElement) return null;
    const copy = doc.createElement('canvas');
    copy.width = Number(source.width) || 0;
    copy.height = Number(source.height) || 0;
    const ctx = copy.getContext?.('2d');
    if (!ctx) return null;
    try {
      ctx.drawImage(source, 0, 0);
    } catch {
      return null;
    }
    return copy;
  },

  /** Il riquadro grande: modello girato, nome, titolo e cosa succede se lo tocchi. */
  dvRenderPreview() {
    const info = this.duelInfo, frame = $('duel-preview-frame');
    if (!info || !frame) return;
    const side = info.side;
    const team = info.teams[side] || [];
    const name = this.duelFocus || team[0] || '';
    const card = (Array.isArray(info.gallery) ? info.gallery : info.roster).find((entry) => entry?.name === name) || null;
    // Il palco disegna il modello vero e lo fa girare. Se WebGL non c'è resta il
    // ritratto fermo, e se manca anche quello la sagoma: la scelta funziona lo stesso.
    const stage = this.dvStage();
    const painted = this.dvStageOk ? stage?.show(card) || null : null;
    const canvas = $('duel-preview-canvas');
    if (canvas) canvas.classList.toggle('hidden', !painted);
    for (const node of [...frame.children]) {
      if (node.classList?.contains?.('duel-preview-still')) frame.removeChild(node);
    }
    const still = painted || !card
      ? null
      : this.dvStillCopy(this.duelPortraits?.portrait?.({ name: card.name, color: card.color, boss: card.boss || null }));
    if (still) {
      still.className = 'duel-preview-still';
      frame.appendChild(still);
    }
    const empty = $('duel-preview-empty');
    if (empty) {
      empty.classList.toggle('hidden', Boolean(painted || still));
      empty.classList.toggle('empty', !card);
    }
    const nameEl = $('duel-preview-name'), titleEl = $('duel-preview-title'), lineEl = $('duel-preview-line');
    const at = name ? team.indexOf(name) : -1;
    const locked = info.mode === 'cpu' && side === 'b';
    if (nameEl) nameEl.textContent = card ? card.name : 'Passa su una scheda';
    if (titleEl) titleEl.textContent = card ? (card.boss ? 'boss' : (card.title || '')) : '';
    if (lineEl) {
      if (!card) lineEl.textContent = 'Qui finisce il personaggio che stai guardando.';
      else if (at >= 0) lineEl.textContent = `In squadra, posto ${at + 1}: entra ${at === 0 ? 'per primo' : `dopo ${at}`}.`;
      else if (locked) lineEl.textContent = 'Questa squadra la schiera la CPU.';
      else if (team.length >= DUEL_SIZE) lineEl.textContent = 'Squadra piena: togli qualcuno per farlo entrare.';
      else lineEl.textContent = 'Tocca la scheda per schierarlo. Trascina il modello per girarlo.';
    }
  },
};
