import { $, element } from './dom.js';
import { natureSummary } from '../affinity.js';
import { WAVES_TITLE } from '../waves.js';
import {
  TEAM_HERO, TEAM_SIZE, normalizeTeam, randomTeamMember, teamCharacters, teamComplete, teamDefault,
  teamStatus, toggleTeamMember,
} from '../team.js';
import { TeamPortraits } from '../team-portraits.js';

const hex = (value) => `#${(Number(value) || 0x888888).toString(16).padStart(6, '0')}`;
/** Una variabile CSS sul nodo, se il nodo sa scriverla (il DOM dei test no). */
const setVar = (node, name, value) => {
  if (node && typeof node.style?.setProperty === 'function') node.style.setProperty(name, value);
};

// Schermata della squadra: solo i suoi metodi, nessuno stato condiviso oltre a this.
//
// Riguarda due ingressi che a partita finita chiedono la stessa cosa: le ondate
// e la rigiocata di una tappa scelta dalla mappa. Il pannello è lo stesso, il
// modo cambia solo il titolo, la riga del record e cosa fa il via.
export const teamScreen = {
  /**
   * Apre la scelta della squadra. Cinque posti, Grisbino già in testa: si
   * sceglie cliccando le schede, si toglie cliccando un posto occupato, e la
   * carta «?» pesca un membro a caso fra quelli rimasti.
   * @param {object} progress salvataggio della partita
   * @param {{mode?:string,note?:string,record?:number,onStart?:Function}} info
   */
  openTeam(progress, info = {}) {
    const characters = teamCharacters(progress);
    this.teamInfo = {
      mode: info.mode === 'level' ? 'level' : 'waves',
      note: typeof info.note === 'string' ? info.note : '',
      record: Math.max(0, Math.floor(Number(info.record) || 0)),
      characters,
      onStart: typeof info.onStart === 'function' ? info.onStart : null,
    };
    // La selezione di prima, se c'è, è il punto di partenza: riaprire il
    // pannello per la tappa dopo non deve rimettere in fila la squadra da zero.
    const seeded = normalizeTeam(Array.isArray(info.team) ? info.team : [], this.teamPoolNames());
    this.teamNames = seeded.length ? seeded : teamDefault();
    this.teamFocus = this.teamNames.includes(TEAM_HERO) ? TEAM_HERO : this.teamNames[0];
    if (!this.teamPortraits) {
      try { this.teamPortraits = new TeamPortraits(); } catch { this.teamPortraits = null; }
    }
    this.renderTeam();
    this.show(this.teamPanel, true);
    // Il riquadro grande è il canvas condiviso dei pannelli: si sposta qui e
    // disegna subito, senza aspettare il primo frame del ciclo di gioco.
    this.ensureViewer('team-model-wrap');
    this.showTeamModel(this.teamFocus);
    return { team: [...this.teamNames], characters };
  }

  /** La scheda di un personaggio, cercata per nome. */
,
  teamCharacter(name) {
    const list = Array.isArray(this.teamInfo?.characters) ? this.teamInfo.characters : [];
    return list.find((character) => character.name === name) || null;
  }

  /** I nomi selezionabili: è il pool con cui la regola pura valida i clic. */
,
  teamPoolNames() {
    const list = Array.isArray(this.teamInfo?.characters) ? this.teamInfo.characters : [];
    return list.map((character) => character.name);
  }

  /**
   * Un clic su una scheda: schiera o toglie. Il personaggio in evidenza è
   * quello appena toccato, così il riquadro grande mostra cosa è cambiato.
   */
,
  pickTeamCharacter(name) {
    this.teamNames = toggleTeamMember(this.teamNames, name, this.teamPoolNames());
    if (this.teamCharacter(name)) this.teamFocus = name;
    this.renderTeam();
    this.showTeamModel(this.teamFocus);
    return [...this.teamNames];
  }

  /** Togliere un membro dai posti è lo stesso gesto di togliere dalla scheda. */
,
  dropTeamMember(name) {
    return this.pickTeamCharacter(name);
  }

  /** Passaggio del mouse o del fuoco su una scheda: cambia solo l'anteprima. */
,
  focusTeamCharacter(name) {
    if (typeof name !== 'string' || !name || name === this.teamFocus) return this.teamFocus;
    this.teamFocus = name;
    this.showTeamModel(name);
    return name;
  }

  /** Carta «?»: pesca un membro a caso fra quelli non scelti e lo schiera. */
,
  randomTeam(rng = Math.random) {
    const name = randomTeamMember(this.teamNames, this.teamPoolNames(), rng);
    if (!name) return null;
    this.pickTeamCharacter(name);
    return name;
  }

  /** Svuota la squadra lasciando solo Grisbino: da lì si ricomincia. */
,
  clearTeam() {
    this.teamNames = teamDefault();
    this.teamFocus = TEAM_HERO;
    this.renderTeam();
    this.showTeamModel(TEAM_HERO);
    return [...this.teamNames];
  }

  /** Il via: consegna la squadra a chi ha aperto il pannello e lo chiude. */
,
  startTeam() {
    const info = this.teamInfo || {};
    if (!teamComplete(this.teamNames, this.teamPoolNames())) return false;
    const team = [...this.teamNames];
    this.closeTeam();
    info.onStart?.(team);
    return true;
  }

  /** Chiude il pannello e ferma il modello, come gli altri pannelli. */
,
  closeTeam() {
    this.show(this.teamPanel, false);
    this.viewer?.stop();
    return false;
  }

  /** Il riquadro grande: nome, titolo, natura e modello che gira. */
,
  showTeamModel(name) {
    const character = this.teamCharacter(name);
    const pickName = $('team-pick-name');
    if (pickName) pickName.textContent = character?.name || '';
    const pickTitle = $('team-pick-title');
    if (pickTitle) pickTitle.textContent = character?.title || '';
    const pickNature = $('team-pick-nature');
    if (pickNature) pickNature.textContent = character ? natureSummary(character.name) : '';
    if (!character) return null;
    this.viewer?.showFriend(character);
    const canvas = $('codex-model');
    this.viewer?.resize(canvas?.clientWidth || 240, canvas?.clientHeight || 260);
    this.viewer?.update(0);
    return character;
  }

  /**
   * Disegna il pannello: intestazione, posti, griglia delle schede e i tre
   * comandi. Le schede si ricostruiscono a ogni clic, quindi lo stato che conta
   * resta solo in `this.teamNames`, e i ritratti arrivano dalla cache.
   */
,
  renderTeam() {
    const info = this.teamInfo || {};
    const names = Array.isArray(this.teamNames) ? this.teamNames : [];
    const status = teamStatus(names, this.teamPoolNames());
    const mode = $('team-mode');
    if (mode) mode.textContent = info.mode === 'level' ? 'Rigiocata di una tappa' : WAVES_TITLE;
    const record = $('team-record');
    if (record) {
      record.textContent = info.mode === 'waves'
        ? (info.record > 0 ? `Record: ondata ${info.record}.` : 'Nessun record: si comincia dalla prima ondata.')
        : info.note;
    }
    const note = $('team-note');
    if (note) {
      note.textContent = info.mode === 'waves'
        ? 'Cinque posti: Grisbino e quattro amici. La squadra combatte da sola e passa il comando a chi resta.'
        : 'Cinque posti: Grisbino e quattro amici. Chi scegli qui entra come riserva in questa partita.';
    }
    const count = $('team-count');
    if (count) count.textContent = `${status.size}/${TEAM_SIZE}`;
    const slots = $('team-slots');
    if (slots) {
      slots.replaceChildren();
      for (let seat = 0; seat < TEAM_SIZE; seat++) {
        const name = names[seat];
        const row = element('li', `team-slot${name ? ' filled' : ''}${name === TEAM_HERO ? ' hero' : ''}`);
        if (!name) {
          row.appendChild(element('span', 'team-slot-empty', `Posto ${seat + 1}`));
          slots.appendChild(row);
          continue;
        }
        const character = this.teamCharacter(name);
        row.dataset.member = name;
        setVar(row, '--slot', hex(character?.color));
        row.appendChild(element('span', 'team-slot-seat', String(seat + 1)));
        row.appendChild(element('span', 'team-slot-name', name));
        if (name === TEAM_HERO) row.appendChild(element('span', 'team-slot-hero', 'in campo'));
        // Grisbino ha la × come gli altri, ma solo quando resta qualcuno:
        // toglierlo da solo lascerebbe la squadra vuota e nessuno da schierare.
        if (name !== TEAM_HERO || names.length > 1) {
          const drop = element('button', 'team-slot-drop', '×');
          drop.type = 'button';
          drop.setAttribute('aria-label', `Togli ${name} dalla squadra`);
          drop.addEventListener('click', () => this.dropTeamMember(name));
          row.appendChild(drop);
        }
        slots.appendChild(row);
      }
    }
    const readiness = $('team-readiness');
    if (readiness) {
      if (status.complete) {
        readiness.textContent = info.mode === 'waves'
          ? 'Squadra al completo: si entra nell’arena.'
          : 'Squadra al completo: si parte con questi quattro in panchina.';
      } else if (status.hero) {
        readiness.textContent = status.missing === 1 ? 'Manca un posto.' : `Mancano ${status.missing} posti.`;
      } else {
        readiness.textContent = 'Grisbino è fuori: senza di lui la tappa non parte. Rimettilo dalla sua scheda.';
      }
    }
    const grid = $('team-grid');
    if (grid) {
      grid.replaceChildren();
      // La carta «?» sta davanti a tutte: è il posto dove si lascia decidere al caso.
      const dice = element('button', 'team-card team-card-dice');
      dice.type = 'button';
      dice.dataset.teamRandom = 'true';
      dice.disabled = status.full;
      dice.setAttribute('aria-label', 'Scegli un personaggio a caso');
      dice.appendChild(element('span', 'team-card-dice-mark', '?'));
      dice.appendChild(element('span', 'team-card-dice-label', 'a caso'));
      dice.addEventListener('click', () => this.randomTeam());
      grid.appendChild(dice);
      for (const character of Array.isArray(info.characters) ? info.characters : []) {
        const picked = names.includes(character.name);
        const card = element('button', `team-card${picked ? ' picked' : ''}${character.hero ? ' hero' : ''}`);
        card.type = 'button';
        card.dataset.teamName = character.name;
        card.setAttribute('aria-pressed', picked ? 'true' : 'false');
        // La scheda di Grisbino resta sempre cliccabile: è la via d'uscita da
        // una squadra senza di lui, che non può partire.
        card.disabled = !picked && status.full && !character.hero;
        const frame = element('span', 'team-card-frame');
        setVar(frame, '--card', hex(character.color));
        const portrait = this.teamPortraits?.portrait(character);
        if (portrait) frame.appendChild(portrait);
        else frame.appendChild(element('span', 'team-card-silhouette'));
        card.appendChild(frame);
        card.appendChild(element('span', 'team-card-name', character.name));
        card.appendChild(element('span', 'team-card-line', character.title || ''));
        card.addEventListener('mouseenter', () => this.focusTeamCharacter(character.name));
        card.addEventListener('focus', () => this.focusTeamCharacter(character.name));
        card.addEventListener('click', () => this.pickTeamCharacter(character.name));
        grid.appendChild(card);
      }
    }
    const start = $('btn-team-start');
    if (start) {
      // Il pulsante dice sempre cosa fa, anche spento: prima diventava un
      // contatore («Squadra 3/5») e a schermo il modo di entrare spariva.
      // Perché è spento lo dicono il titolo, l'etichetta e la riga dei posti.
      const action = info.mode === 'waves' ? 'Entra nell’arena' : 'Gioca la tappa';
      const why = status.complete
        ? ''
        : (!status.hero
          ? 'Manca Grisbino: in campo ci va lui.'
          : (status.missing === 1 ? 'Manca un posto.' : `Mancano ${status.missing} posti.`));
      start.disabled = !status.complete;
      start.textContent = action;
      start.title = why;
      start.setAttribute?.('aria-label', why ? `${action}, spento: ${why}` : action);
      start.onclick = () => { if (start.disabled) return; this.startTeam(); };
    }
    const clear = $('btn-team-clear');
    if (clear) {
      clear.disabled = names.length <= 1;
      clear.onclick = () => { if (clear.disabled) return; this.clearTeam(); };
    }
    return { team: [...names], status };
  }

};
