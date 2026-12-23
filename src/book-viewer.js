// Il lettore del libro: pagine affiancate, sfoglia, indice dei capitoli.
//
// Tiene insieme tre cose che il resto del gioco non vuole sapere: la misura del
// testo (per decidere dove finisce una pagina), l'animazione del foglio e lo
// stato di lettura. La logica dei capitoli e degli sblocchi sta in book.js; qui
// c'è solo il DOM. Senza DOM il modulo resta importabile: la classe non tocca
// niente finché non si chiama mount().

import { packIntoPages, firstUnlockedIndex } from './book.js';

const FLIP_MS = 320;
// Il timbro legale che accompagna il libro. La legge è inventata, il marcatore
// no: nel testo ci sono davvero i paragrafi [REDACTED] messi sopra i passaggi
// giudicati non adatti. Lo stesso testo vale da tooltip sui paragrafi oscurati.
export const CENSOR_LAW = 'legge di trasparenza «Jeffrey Grisbin Act I»';
export const CENSOR_NOTE = `Redatto in conformità alla ${CENSOR_LAW}`;
export const REDACTED_MARK = '[REDACTED]';
// Senza una misura vera (pannello appena aperto, ambiente di test) una pagina
// vale questo numero di caratteri: meglio una stima che un libro vuoto.
const FALLBACK_CHARS = 1100;

const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export class BookViewer {
  constructor() {
    this.root = null;
    this.entries = [];
    this.index = 0;
    this.spread = 0;
    this.pages = [];
    this.cache = new Map();
    this.measureEl = null;
    this.columns = 2;
    this.timer = 0;
    this.remember = { index: 0, spread: 0 };
    this.onClose = () => {};
    this.reducedMotion = false;
  }

  /** Aggancia gli elementi del pannello e i comandi di sfoglio. */
  mount({ root, onClose } = {}) {
    this.root = root || null;
    if (!this.root) return this;
    this.onClose = onClose || (() => {});
    this.panel = this.root.querySelector('.library-panel');
    this.toc = this.root.querySelector('#library-toc');
    this.count = this.root.querySelector('#library-count');
    this.leftPage = this.root.querySelector('#book-left');
    this.rightPage = this.root.querySelector('#book-right');
    this.leftText = this.root.querySelector('#book-left-text');
    this.rightText = this.root.querySelector('#book-right-text');
    this.leftNumber = this.root.querySelector('#book-left-number');
    this.rightNumber = this.root.querySelector('#book-right-number');
    this.status = this.root.querySelector('#book-status');
    this.empty = this.root.querySelector('#book-empty');
    this.measureEl = this.root.querySelector('#book-measure');
    this.censorEl = this.root.querySelector('#book-censor');
    if (this.censorEl) this.censorEl.textContent = CENSOR_NOTE;
    this.root.querySelector('#book-prev')?.addEventListener('click', () => this.previousPage());
    this.root.querySelector('#book-next')?.addEventListener('click', () => this.nextPage());
    for (const page of [this.leftPage, this.rightPage]) {
      page?.addEventListener('click', (event) => {
        if (event.target.closest('button, a')) return;
        const bounds = page.getBoundingClientRect();
        this.turn(event.clientX - bounds.left < bounds.width / 2 ? -1 : 1);
      });
    }
    try {
      this.reducedMotion = Boolean(matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    } catch { this.reducedMotion = false; }
    // Il font pixel arriva da Google Fonts: finché non è pronto le righe sono
    // più strette e la paginazione sbaglia. Quando arriva si rimisura tutto.
    const fontsReady = globalThis.document?.fonts?.ready;
    if (fontsReady?.then) {
      fontsReady.then(() => {
        if (!this.entries.length) return;
        this.cache.clear();
        this.render();
      }).catch(() => {});
    }
    // Se cambia la finestra cambiano le righe per pagina: si rimisura tutto.
    if (typeof ResizeObserver === 'function') {
      let pending = 0;
      this.observer = new ResizeObserver(() => {
        clearTimeout(pending);
        pending = setTimeout(() => {
          if (!this.entries.length) return;
          this.cache.clear();
          this.readColumns();
          this.render();
        }, 140);
      });
      this.observer.observe(this.measureEl || this.root);
    }
    return this;
  }

  /** Due pagine affiancate sul desktop, una sola quando lo spazio è poco. */
  readColumns() {
    let columns = 2;
    try {
      const value = Number.parseInt(getComputedStyle(this.panel || this.root).getPropertyValue('--book-columns'), 10);
      if (value === 1 || value === 2) columns = value;
    } catch { columns = 2; }
    this.columns = columns;
    this.rightPage?.classList.toggle('book-page-off', columns === 1);
    return columns;
  }

  /** Apre il libro sul punto in cui si era rimasti, o sul primo leggibile. */
  open(summary) {
    this.entries = Array.isArray(summary?.entries) ? summary.entries : [];
    this.cache.clear();
    this.readColumns();
    const remembered = Math.min(this.remember.index, Math.max(0, this.entries.length - 1));
    const resume = this.entries[remembered]?.unlocked === true;
    this.index = resume ? remembered : firstUnlockedIndex(this.entries);
    this.renderToc(summary);
    this.renderCount(summary);
    this.pages = this.entries[this.index] ? this.paginate(this.entries[this.index]) : [];
    this.spread = resume ? Math.max(0, this.remember.spread) : 0;
    this.render();
    return this.entries[this.index] || null;
  }

  close() {
    clearTimeout(this.timer);
    this.remember = { index: this.index, spread: this.spread };
    this.onClose();
  }

  renderCount(summary) {
    if (!this.count) return;
    const unlocked = Number(summary?.unlocked) || 0;
    const total = Number(summary?.total) || this.entries.length;
    this.count.textContent = `${unlocked} di ${total} testi sbloccati`;
  }

  /** Indice per zone: le chiuse restano visibili, col motivo dello sblocco. */
  renderToc(summary) {
    const toc = this.toc;
    if (!toc) return;
    toc.replaceChildren();
    const zones = Array.isArray(summary?.zones) ? summary.zones : [];
    if (!zones.length) {
      this.entries.forEach((entry, index) => toc.appendChild(this.tocButton(entry, index)));
      return;
    }
    zones.forEach((zone, zoneIndex) => {
      const head = element('div', `book-toc-zone${zone.complete ? '' : ' locked'}`);
      head.appendChild(element('span', 'book-toc-zone-name', `Zona ${zoneIndex + 1} · ${zone.zoneName}`));
      head.appendChild(element('span', 'book-toc-zone-state', zone.complete ? 'sbloccata' : `${zone.done}/${zone.total} tappe`));
      toc.appendChild(head);
      for (let index = zone.from - 1; index <= zone.to - 1; index++) {
        const entry = this.entries[index];
        if (entry) toc.appendChild(this.tocButton(entry, index));
      }
    });
    const last = Number(zones[zones.length - 1].to);
    if (last < this.entries.length) {
      const complete = this.entries[last]?.unlocked === true;
      const head = element('div', `book-toc-zone${complete ? '' : ' locked'}`);
      head.appendChild(element('span', 'book-toc-zone-name', 'Epiloghi'));
      head.appendChild(element('span', 'book-toc-zone-state', complete ? 'sbloccati' : 'dopo l’ultima zona'));
      toc.appendChild(head);
      for (let index = last; index < this.entries.length; index++) toc.appendChild(this.tocButton(this.entries[index], index));
    }
  }

  tocButton(entry, index) {
    const button = element('button', `book-toc-entry${entry.unlocked ? '' : ' locked'}${index === this.index ? ' active' : ''}`);
    button.type = 'button';
    button.appendChild(element('span', 'book-toc-numeral', entry.numeral));
    button.appendChild(element('span', 'book-toc-title', entry.title));
    if (!entry.unlocked) {
      button.setAttribute('aria-disabled', 'true');
      button.title = entry.unlockHint;
      button.appendChild(element('span', 'book-toc-lock', 'bloccato'));
    }
    button.addEventListener('click', () => {
      if (!entry.unlocked) { this.setStatus(entry.unlockHint); return; }
      this.goTo(index);
    });
    return button;
  }

  goTo(index) {
    const entry = this.entries[index];
    if (!entry || !entry.unlocked) return;
    this.index = index;
    this.spread = 0;
    this.render();
    this.markActive();
  }

  markActive() {
    const items = this.toc?.querySelectorAll('.book-toc-entry');
    if (!items) return;
    items.forEach((node, index) => node.classList.toggle('active', index === this.index));
    items[this.index]?.scrollIntoView?.({ block: 'nearest' });
  }

  /** Le pagine di un capitolo, calcolate una volta e messe in cache. */
  paginate(entry) {
    const key = `${entry.kind}-${entry.number}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const pages = packIntoPages(entry.paragraphs, (paragraphs) => this.fits(paragraphs));
    const result = [{ title: true }, ...pages];
    this.cache.set(key, result);
    return result;
  }

  /** Un paragrafo reso: i marcatori diventano barre nere con il timbro. */
  paragraphNode(text) {
    const redacted = text === REDACTED_MARK;
    const node = element('p', redacted ? 'book-censored' : '', text);
    if (redacted) node.title = CENSOR_NOTE;
    return node;
  }

  /** Una pagina entra se il testo, reso, non supera l'altezza utile. */
  fits(paragraphs) {
    const box = this.measureEl;
    if (!box) return fittingByChars(paragraphs, FALLBACK_CHARS);
    const height = box.clientHeight;
    if (!height || height < 40) return fittingByChars(paragraphs, FALLBACK_CHARS);
    box.replaceChildren(...paragraphs.map((text) => this.paragraphNode(text)));
    return box.scrollHeight <= height + 1;
  }

  get perSpread() {
    return this.columns === 1 ? 1 : 2;
  }

  get spreads() {
    return Math.max(1, Math.ceil(this.pages.length / this.perSpread));
  }

  render() {
    const entry = this.entries[this.index];
    // Un capitolo chiuso non si legge nemmeno per sbaglio: se l'indice punta a
    // una voce bloccata si mostra la pagina d'attesa, non il testo.
    if (!entry || !entry.unlocked) { this.renderBlank(); return; }
    this.pages = this.paginate(entry);
    this.spread = Math.max(0, Math.min(this.spreads - 1, this.spread));
    const first = this.spread * this.perSpread;
    const left = this.pages[first] || null;
    const right = this.perSpread === 1 ? null : this.pages[first + 1] || null;
    this.paintPage(this.leftPage, this.leftText, this.leftNumber, entry, left, first + 1);
    this.paintPage(this.rightPage, this.rightText, this.rightNumber, entry, right, first + 2);
    const last = Math.min(this.pages.length, first + this.perSpread);
    this.root?.querySelector('#book-prev')?.toggleAttribute('disabled', this.spread === 0 && !this.hasPrevious());
    this.root?.querySelector('#book-next')?.toggleAttribute('disabled', this.spread >= this.spreads - 1 && !this.hasNext());
    const range = last > first + 1 ? `pagine ${first + 1}-${last}` : `pagina ${first + 1}`;
    this.setStatus(`${entry.numeral} · ${entry.title} — ${range} di ${this.pages.length} · ${entry.zoneName}`);
    this.empty?.classList.add('hidden');
  }

  renderBlank() {
    this.paintPage(this.leftPage, this.leftText, this.leftNumber, null, null, 0);
    this.paintPage(this.rightPage, this.rightText, this.rightNumber, null, null, 0);
    this.empty?.classList.remove('hidden');
    this.setStatus('Completa una zona al 100% per aprire i primi capitoli.');
  }

  paintPage(pageEl, textEl, numberEl, entry, page, pageNumber) {
    if (!textEl) return;
    textEl.replaceChildren();
    textEl.classList.toggle('book-page-title', Boolean(page?.title));
    if (!page) { if (numberEl) numberEl.textContent = ''; pageEl?.classList.add('book-page-blank'); return; }
    pageEl?.classList.remove('book-page-blank');
    if (page.title) {
      textEl.appendChild(element('span', 'book-title-numeral', entry.numeral));
      textEl.appendChild(element('h3', 'book-title-name', entry.title));
      textEl.appendChild(element('p', 'book-title-zone', entry.kind === 'epilogue' ? 'Epilogo' : `Zona ${entry.zoneIndex + 1} · ${entry.zoneName}`));
      if (entry.citations?.length) {
        textEl.appendChild(element('p', 'book-title-cite', `Citato da «${entry.citations.map((cite) => cite.levelName).join('», «')}»`));
      }
      if (numberEl) numberEl.textContent = '';
      return;
    }
    for (const paragraph of page) textEl.appendChild(this.paragraphNode(paragraph));
    if (numberEl) numberEl.textContent = String(pageNumber);
  }

  setStatus(text) {
    if (this.status) this.status.textContent = text;
  }

  hasNext() {
    return this.entries.slice(this.index + 1).some((entry) => entry.unlocked);
  }

  hasPrevious() {
    return this.entries.slice(0, this.index).some((entry) => entry.unlocked);
  }

  nextPage() { this.turn(1); }

  previousPage() { this.turn(-1); }

  /** Un passo avanti: prima la pagina, poi il primo testo sbloccato dopo. */
  turn(direction) {
    const entry = this.entries[this.index];
    if (!entry || !entry.unlocked) return;
    if (direction > 0) {
      if (this.spread < this.spreads - 1) { this.spread += 1; this.flip(1); return; }
      const next = this.entries.findIndex((candidate, index) => index > this.index && candidate.unlocked);
      if (next >= 0) this.jump(next, 0, 1);
      return;
    }
    if (this.spread > 0) { this.spread -= 1; this.flip(-1); return; }
    for (let index = this.index - 1; index >= 0; index--) {
      if (!this.entries[index].unlocked) continue;
      this.pages = this.paginate(this.entries[index]);
      this.jump(index, this.spreads - 1, -1);
      return;
    }
  }

  jump(index, spread, direction) {
    this.index = index;
    this.spread = spread;
    this.render();
    this.flip(direction);
    this.markActive();
  }

  /** L'animazione è decorativa: il testo nuovo è già a posto. */
  flip(direction) {
    this.render();
    if (this.reducedMotion) return;
    const page = direction > 0 ? (this.columns === 1 ? this.leftPage : this.rightPage) : this.leftPage;
    if (!page) return;
    page.classList.remove('flip-next', 'flip-prev');
    void page.offsetWidth;
    page.classList.add(direction > 0 ? 'flip-next' : 'flip-prev');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => page.classList.remove('flip-next', 'flip-prev'), FLIP_MS + 60);
  }
}

/** Ripiego senza misura: conta i caratteri, non le righe. */
export function fittingByChars(paragraphs, limit) {
  const text = paragraphs.join('\n\n');
  return text.length <= Math.max(1, Number(limit) || FALLBACK_CHARS);
}
