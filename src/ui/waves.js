import { $, element } from './dom.js';
import { BOSS_RUSH_BOSSES, BOSS_RUSH_TITLE, mutatorSummary, normalizeBossRushRecord } from '../boss-rush.js';
import { LEVELS } from '../levels.js';

// Schermata waves: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const wavesScreen = {
  wavesReady(progress) {
    const levels = LEVELS.filter((level) => !level.legacy);
    const done = levels.filter((level) => progress?.best?.[level.id]?.done === true).length;
    return { done, total: levels.length, open: levels.length > 0 && done >= levels.length };
  }

  /** Fine partita a ondate: ondata raggiunta, uccisioni e record. */,
  renderWavesOver(stats = {}, onMenu) {
    const body = $('wavesover-body');
    if (body) {
      body.replaceChildren();
      body.appendChild(element('p', 'wavesover-line', `La squadra è a terra all’ondata ${Math.max(0, Math.floor(Number(stats.wave) || 0))}.`));
      body.appendChild(element('p', '', `Nemici abbattuti: ${Math.max(0, Math.floor(Number(stats.kills) || 0))}`));
      body.appendChild(element('p', '', `Record: ondata ${Math.max(0, Math.floor(Number(stats.best) || 0))}`));
      const squad = Array.isArray(stats.squad) ? stats.squad : [];
      if (squad.length) body.appendChild(element('p', 'wavesover-squad', `Squadra: ${squad.join(', ')}`));
    }
    const button = $('btn-wavesover-menu');
    if (button) button.onclick = () => onMenu?.();
    return stats;
  }

  /* ---------- la gabbia dei sette: boss di fila, mutatori pescati ---------- */,
  openBossRush(info = {}) {
    this.bossRushInfo = {
      record: normalizeBossRushRecord(info.record),
      open: info.open === true,
      onStart: typeof info.onStart === 'function' ? info.onStart : null,
      mutators: Array.isArray(info.mutators) ? info.mutators : [],
    };
    const title = $('bossrush-title');
    if (title) title.textContent = BOSS_RUSH_TITLE;
    this.renderBossRush();
    this.show(this.bossrush, true);
  }
,
  renderBossRush() {
    const info = this.bossRushInfo || {};
    const record = normalizeBossRushRecord(info.record);
    const recordEl = $('bossrush-record');
    if (recordEl) {
      recordEl.textContent = record.best > 0
        ? `Record: ${record.best} punti, ${record.cleared}/${BOSS_RUSH_BOSSES.length} boss di fila, ${record.runs} tentativi.`
        : `Nessun record: sette boss di fila, cuori che non tornano e tre mutatori pescati prima di entrare.`;
    }
    const help = $('bossrush-help');
    if (help) {
      help.textContent = info.open
        ? 'Si entra con i cuori che hai: fra un boss e l’altro non tornano né le vite né le munizioni.'
        : 'La gabbia si apre a partita finita, dopo l’ultima tappa delle dieci zone.';
    }
    const list = $('bossrush-mutators');
    if (list) {
      list.replaceChildren();
      list.appendChild(element('p', 'bossrush-mutators-title', 'Mutatori di questa partita'));
      const mutators = Array.isArray(info.mutators) ? info.mutators : [];
      for (const mutator of mutators) {
        const row = element('p', 'bossrush-mutator');
        row.appendChild(element('b', '', String(mutator.name || '')));
        row.appendChild(document.createTextNode(` ${mutator.blurb || ''}`));
        list.appendChild(row);
      }
      if (!mutators.length) list.appendChild(element('p', 'bossrush-mutator', mutatorSummary(mutators)));
    }
    const start = $('btn-bossrush-start');
    if (start) {
      start.disabled = !info.open;
      start.textContent = info.open ? 'Entra nella gabbia' : 'Si sblocca a partita finita';
      start.onclick = () => { if (start.disabled) return; info.onStart?.(); };
    }
    return { open: info.open === true, mutators: Array.isArray(info.mutators) ? info.mutators.map((m) => m.id) : [] };
  }

  /** Fine della gabbia: quanti boss, quanto punteggio, quale record. */,
  renderBossRushOver(stats = {}, onMenu) {
    const won = stats.won === true;
    const title = $('bossrushover-title');
    if (title) title.textContent = won ? 'GABBIA SVUOTATA' : 'LA GABBIA TI HA TENUTO';
    const body = $('bossrushover-body');
    if (body) {
      body.replaceChildren();
      const reached = Math.max(1, Math.floor(Number(stats.reached) || 1));
      body.appendChild(element('p', 'bossrushover-line', won
        ? 'Sette boss su sette: la gabbia è vuota.'
        : `Ti sei fermato al boss ${reached} di ${BOSS_RUSH_BOSSES.length}${stats.reason === 'timeout' ? ', con il cronometro a zero' : ''}.`));
      body.appendChild(element('p', '', `Boss battuti: ${Math.max(0, Math.floor(Number(stats.cleared) || 0))}/${BOSS_RUSH_BOSSES.length}`));
      body.appendChild(element('p', '', `Punteggio: ${Math.max(0, Math.floor(Number(stats.score) || 0))}`));
      body.appendChild(element('p', '', `Record: ${Math.max(0, Math.floor(Number(stats.best) || 0))}`));
      body.appendChild(element('p', 'bossrushover-mutators', mutatorSummary(stats.mutators)));
      // Chi svuota la gabbia non deve indovinare dove sono finite le schede.
      if (won) body.appendChild(element('p', 'bossrushover-codex', 'I sette boss hanno ora una scheda e un modello nella Raccolta amici.'));
      // E non deve nemmeno indovinare che il premio esiste: la riga compare
      // solo a gabbia vuota, con il nome di chi si è aggiunto alla banda.
      const friend = typeof stats.friend === 'string' ? stats.friend : '';
      if (won && friend) {
        body.appendChild(element('p', 'bossrushover-friend', stats.friendNew === true
          ? `${friend} entra nella banda: bastonata da vicino e fette di polenta taragna da lontano. Lo trovi nella squadra e nella Raccolta amici.`
          : `${friend} era già nella banda: la gabbia non regala un doppione.`));
      }
    }
    const button = $('btn-bossrushover-menu');
    if (button) button.onclick = () => onMenu?.();
    return stats;
  }

};
