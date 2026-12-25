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

  /** Storico dei comandi, con frecce su e giù come in un terminale. */,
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
