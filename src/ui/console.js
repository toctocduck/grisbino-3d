import { $, element } from './dom.js';

// Schermata console: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const consoleScreen = {
  openConsole() {
    if (!this.console) return false;
    this.show(this.console, true);
    this.consoleInput?.focus();
    this.consoleInput?.select?.();
    return true;
  }
,
  closeConsole() {
    this.show(this.console, false);
    this.consoleInput?.blur?.();
  }

  /** Scrive una riga nel registro della console: 'out', 'in' oppure 'err'. */,
  consoleWrite(text, tone = 'out') {
    const log = this.consoleLog;
    if (!log) return;
    const lines = String(text ?? '').split('\n');
    for (const line of lines) log.appendChild(element('p', `console-line console-${tone}`, line));
    while (log.children.length > 120) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
,
  consoleClear() { this.consoleLog?.replaceChildren(); }
,
  /**
   * Il bignamino come elenco vero: una famiglia per volta, una scheda per
   * codice con l'uso in colonna a sinistra e l'effetto a destra. Il testo
   * incolonnato con gli spazi si sfasciava con il carattere scelto, perché
   * nessuna famiglia dell'interfaccia è a spaziatura fissa.
   */
  consoleCatalog(catalog) {
    const log = this.consoleLog;
    if (!log || !catalog) return null;
    if (catalog.note) log.appendChild(element('p', 'console-note', catalog.note));
    for (const family of catalog.families || []) {
      const head = element('div', 'console-family');
      head.appendChild(element('span', 'console-family-name', family.title));
      head.appendChild(element('span', 'console-family-count', String(family.items?.length || 0)));
      log.appendChild(head);
      const list = element('div', 'console-codes');
      for (const item of family.items || []) {
        const row = element('div', 'console-code');
        row.appendChild(element('code', 'console-usage', item.usage));
        const body = element('div', 'console-code-body');
        body.appendChild(element('span', 'console-summary', item.summary));
        if (item.aliases?.length) body.appendChild(element('span', 'console-alias', `alias: ${item.aliases.join(', ')}`));
        row.appendChild(body);
        list.appendChild(row);
      }
      log.appendChild(list);
    }
    if (catalog.footer) log.appendChild(element('p', 'console-note', catalog.footer));
    while (log.children.length > 120) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    return catalog;
  }
,
  /** Storico dei comandi, con frecce su e giù come in un terminale. */
  consoleRemember(line) {
    const text = String(line ?? '').trim();
    if (!text) return;
    if (this.consoleHistory[this.consoleHistory.length - 1] !== text) this.consoleHistory.push(text);
    if (this.consoleHistory.length > 50) this.consoleHistory.shift();
    this.consoleIndex = this.consoleHistory.length;
  }
,
  consoleHistoryEntry(step) {
    if (this.consoleHistory.length === 0) return '';
    const next = Math.max(0, Math.min(this.consoleHistory.length, (Number(this.consoleIndex) || 0) + step));
    this.consoleIndex = next;
    return this.consoleHistory[next] ?? '';
  }

};
