import { $, element } from './dom.js';
import { natureSummary } from '../affinity.js';
import { BOSS_RUSH_BOSSES, BOSS_RUSH_TITLE, mutatorSummary, normalizeBossRushRecord } from '../boss-rush.js';
import { CHARACTERS, LEVELS } from '../levels.js';
import { WAVES_SQUAD_MAX, WAVES_TITLE, WAVES_ZONES } from '../waves.js';

// Schermata waves: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const wavesScreen = {
  wavesReady(progress) {
    const levels = LEVELS.filter((level) => !level.legacy);
    const done = levels.filter((level) => progress?.best?.[level.id]?.done === true).length;
    return { done, total: levels.length, open: levels.length > 0 && done >= levels.length };
  }

  /**
   * Pannello della modalità a ondate: la squadra si compone a mano, fino a
   * quattro amici liberati. La scelta vive nel pannello e viene passata a
   * main.js solo al via, così aprire e chiudere non cambia la partita.
   */,
  openWaves(progress, info = {}) {
    const ready = this.wavesReady(progress);
    this.wavesInfo = {
      best: Math.max(0, Math.floor(Number(info.best) || 0)),
      friends: Array.isArray(info.friends) ? [...new Set(info.friends)] : [],
      onStart: typeof info.onStart === 'function' ? info.onStart : null,
      open: info.open ?? ready.open,
    };
    const title = $('waves-title');
    if (title) title.textContent = WAVES_TITLE;
    this.waveSquad = [];
    this.renderWaves();
    this.show(this.waves, true);
  }
,
  toggleWaveSquad(name) {
    if (typeof name !== 'string') return [];
    const index = this.waveSquad.indexOf(name);
    if (index >= 0) this.waveSquad.splice(index, 1);
    else if (this.waveSquad.length < WAVES_SQUAD_MAX) this.waveSquad.push(name);
    this.renderWaves();
    return this.waveSquad;
  }
,
  renderWaves() {
    const info = this.wavesInfo || {};
    const record = $('waves-record');
    if (record) {
      record.textContent = info.best > 0
        ? `Record: ondata ${info.best}. Ogni tre ondate si apre una zona dell'arena, fino a ${WAVES_ZONES}.`
        : `Nessun record: la prima ondata sono quattro nemici, poi tre in più a ogni giro.`;
    }
    const help = $('waves-help');
    if (help) {
      help.textContent = info.open === false
        ? 'Si sblocca a partita finita: completa tutte le tappe della storia.'
        : 'Scegli fino a quattro amici: combattono da soli e, quando chi è in campo è ko, il comando passa al successivo.';
    }
    const squad = $('waves-squad');
    if (squad) {
      squad.replaceChildren();
      squad.appendChild(element('p', 'waves-squad-title', `Squadra ${this.waveSquad.length}/${WAVES_SQUAD_MAX}`));
      for (const name of this.waveSquad) {
        const chip = element('button', 'waves-chip');
        chip.type = 'button';
        chip.textContent = `${name} · ${natureSummary(name)}`;
        chip.addEventListener('click', () => this.toggleWaveSquad(name));
        squad.appendChild(chip);
      }
      if (!this.waveSquad.length) squad.appendChild(element('p', 'waves-squad-empty', 'Nessun amico scelto: Grisbino entrerebbe da solo e la modalità non parte.'));
    }
    const list = $('waves-list');
    if (list) {
      list.replaceChildren();
      const friends = Array.isArray(info.friends) ? info.friends : [];
      if (!friends.length) list.appendChild(element('p', 'waves-empty', 'Nessun amico liberato: senza squadra l’arena resta chiusa.'));
      for (const name of friends) {
        const character = Object.values(CHARACTERS).find((entry) => entry.name === name);
        const picked = this.waveSquad.includes(name);
        const button = element('button', `waves-friend${picked ? ' picked' : ''}`);
        button.type = 'button';
        button.dataset.friend = name;
        button.setAttribute('aria-pressed', picked ? 'true' : 'false');
        button.appendChild(element('b', '', name));
        button.appendChild(element('small', '', natureSummary(name)));
        button.title = character?.title || name;
        button.addEventListener('click', () => this.toggleWaveSquad(name));
        list.appendChild(button);
      }
    }
    const start = $('btn-waves-start');
    if (start) {
      // Senza amici liberati la modalità resta giocabile in solitaria: il
      // pulsante si spegne solo se c'è una scelta da fare e non è stata fatta.
      const hasFriends = Array.isArray(info.friends) && info.friends.length > 0;
      const blocked = info.open === false || (hasFriends && !this.waveSquad.length);
      start.disabled = Boolean(blocked);
      start.onclick = () => {
        if (start.disabled) return;
        info.onStart?.([...this.waveSquad]);
      };
    }
    return { squad: [...this.waveSquad] };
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
    }
    const button = $('btn-bossrushover-menu');
    if (button) button.onclick = () => onMenu?.();
    return stats;
  }

};
