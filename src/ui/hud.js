import { $, element, hudIcon, BATTERY_LEVEL_WIDTH, timeText } from './dom.js';
import { STREAK_MIN_SHOWN, sliceLabel, sliceStreakLabel } from '../slices.js';

// Schermata hud: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const hudScreen = {
  setBoss(name, frac) {
    if (name == null) { this.bossEl.classList.remove('show'); return; }
    this.bossEl.classList.add('show');
    this.bossEl.querySelector('.n').textContent = name;
    this.bossEl.querySelector('.f').style.width = Math.max(0, frac * 100) + '%';
  },
  setRule(ruleName) {
    const name = String(ruleName || '').trim();
    const node = this.hud.querySelector('.rule');
    if (this._ruleName !== name) {
      const label = name ? `Regola della zona: ${name}` : '';
      node.textContent = name ? `Regola: ${name}` : '';
      node.title = label;
      node.setAttribute('aria-label', label);
      this._ruleName = name;
    }
    node.classList.toggle('hidden', !name);
  },
  /**
   * Mirino del colpo a distanza: pixel dello schermo del punto davanti al
   * personaggio, o `on` falso per spegnerlo. Cambia il transform solo quando la
   * posizione cambia davvero: un mirino riscritto a ogni fotogramma con lo
   * stesso valore costa un ricalcolo del layout per niente.
   */
  setReticle(x, y, on) {
    const node = this.reticleEl;
    if (!node) return;
    const show = on === true && Number.isFinite(x) && Number.isFinite(y);
    if (this._reticleOn !== show) {
      node.classList.toggle('hidden', !show);
      this._reticleOn = show;
    }
    if (!show) { this._reticleX = null; this._reticleY = null; return; }
    const left = Math.round(x), top = Math.round(y);
    if (this._reticleX === left && this._reticleY === top) return;
    this._reticleX = left; this._reticleY = top;
    node.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  },
  /**
   * Il nodo dell'HUD per un selettore, cercato una volta sola.
   *
   * `setHud` gira a ogni fotogramma: otto `querySelector` per sessanta volte al
   * secondo sono cinquecento ricerche al secondo per nodi che non cambiano mai.
   * La cache si butta quando cambia il contenitore (`this.hud`), così un HUD
   * ricostruito legge i nodi nuovi e non scrive su quelli vecchi.
   */
  _hudNode(selector) {
    if (!this._hudOwner || this._hudOwner !== this.hud) {
      this._hudOwner = this.hud;
      this._hudNodes = new Map();
      this._hudTexts = new WeakMap();
      this._hudAttrs = new WeakMap();
    }
    if (!this._hudNodes.has(selector)) this._hudNodes.set(selector, this.hud?.querySelector?.(selector) || null);
    return this._hudNodes.get(selector);
  },
  /**
   * Testo scritto solo quando cambia.
   *
   * `textContent =` sostituisce il nodo di testo anche quando la stringa è la
   * stessa: il browser deve rifare lo stile e il layout di quella pastiglia, e
   * sul telefono lo fa sessanta volte al secondo per un numero fermo. Con il
   * confronto, la scrittura avviene solo quando il valore cambia davvero.
   */
  _hudText(node, value) {
    if (!node) return false;
    const text = String(value);
    if (!this._hudTexts) this._hudTexts = new WeakMap();
    if (this._hudTexts.get(node) === text) return false;
    this._hudTexts.set(node, text);
    node.textContent = text;
    return true;
  },
  /** Attributo scritto solo quando cambia, stesso motivo di `_hudText`. */
  _hudAttr(node, name, value) {
    if (!node) return false;
    const text = String(value);
    if (!this._hudAttrs) this._hudAttrs = new WeakMap();
    let bag = this._hudAttrs.get(node);
    if (!bag) { bag = new Map(); this._hudAttrs.set(node, bag); }
    if (bag.get(name) === text) return false;
    bag.set(name, text);
    node.setAttribute(name, text);
    return true;
  },
  _setHearts(hp, hpMax, robot = false) {
    const node = this._hudNode('.hp');
    if (!node) return;
    node.classList.toggle('robot', robot === true);
    if (robot) {
      const hearts = node.querySelector('.hearts');
      if (hearts) hearts.replaceChildren();
      this._heartsKey = 'robot';
      this._hudAttr(node, 'role', 'img');
      this._hudAttr(node, 'aria-label', 'Robot: nessun cuore, conta la carica');
      return;
    }
    const max = Math.max(0, Math.floor(Number(hpMax) || 0));
    const current = Math.min(max, Math.max(0, Math.floor(Number(hp) || 0)));
    const key = `${current}/${max}`;
    if (this._heartsKey !== key) {
      let hearts = node.querySelector('.hearts');
      if (!hearts) { hearts = element('span', 'hearts'); node.appendChild(hearts); }
      const icons = [];
      for (let index = 0; index < max; index++) {
        icons.push(hudIcon('heart', index < current ? 'heart-full' : 'heart-empty'));
      }
      hearts.replaceChildren(...icons);
      this._heartsKey = key;
    }
    node.classList.toggle('many', max > 5);
    this._hudAttr(node, 'role', 'img');
    this._hudAttr(node, 'aria-label', `Vite rimaste: ${current} su ${max}`);
  }

  /**
   * Barra della salute di una vita: una tacca per punto. A zero si perde un
   * cuore, non la partita, quindi la barra può essere vuota con le vite ancora
   * piene.
   */,
  _setHealth(health, healthMax) {
    const node = this._hudNode('.hp');
    if (!node) return;
    const max = Math.max(0, Math.floor(Number(healthMax) || 0));
    const current = Math.min(max, Math.max(0, Math.floor(Number(health) || 0)));
    let bar = node.querySelector('.health');
    if (!bar) { bar = element('span', 'health'); node.appendChild(bar); }
    const key = `${current}/${max}`;
    if (this._healthKey !== key) {
      const ratio = max > 0 ? current / max : 0;
      bar.dataset.tone = current <= 0 ? 'empty' : ratio > 0.75 ? 'good' : ratio > 0.4 ? 'warn' : 'bad';
      const pips = [];
      for (let index = 0; index < max; index++) {
        pips.push(element('span', `pip ${index < current ? 'full' : 'empty'}`));
      }
      bar.replaceChildren(...pips);
      this._healthKey = key;
    }
    this._hudAttr(bar, 'role', 'img');
    this._hudAttr(bar, 'aria-label', `Salute della vita in corso: ${current} su ${max}`);
  }
  /**
   * Carica di un robot: icona della batteria, barra continua e percentuale,
   * come la batteria di un telefono. Acceso, la percentuale è la carica che ha
   * (tre tacche diventano 33, 67 e 100 per cento). Spento a ricaricare, la
   * percentuale sale da 0 a 100 mentre il tempo passa, invece di essere un
   * conto alla rovescia al contrario; i secondi che mancano restano nel titolo
   * e nell'etichetta per gli screen reader.
   */,
  _setCharge(charge, chargeMax, stall = 0, stallMax = 0) {
    const node = this._hudNode('.hp');
    if (!node) return;
    const max = Math.max(1, Math.floor(Number(chargeMax) || 1));
    const current = Math.min(max, Math.max(0, Math.floor(Number(charge) || 0)));
    let bar = node.querySelector('.charge');
    if (!bar) {
      bar = element('span', 'charge');
      bar.appendChild(hudIcon('battery', 'charge-battery'));
      bar.appendChild(element('span', 'charge-track'));
      node.appendChild(bar);
    }
    let icon = bar.querySelector('.charge-battery');
    if (!icon) {
      icon = hudIcon('battery', 'charge-battery');
      if (bar.insertBefore) bar.insertBefore(icon, bar.firstChild ?? null); else bar.appendChild(icon);
    }
    let track = bar.querySelector('.charge-track');
    if (!track) { track = element('span', 'charge-track'); bar.appendChild(track); }
    let fill = track.querySelector('.charge-fill');
    if (!fill) { fill = element('span', 'charge-fill'); track.appendChild(fill); }
    let value = bar.querySelector('.charge-value');
    if (!value) { value = element('span', 'charge-value'); bar.appendChild(value); }
    const remaining = Math.max(0, Number(stall) || 0);
    const stalled = remaining > 0;
    const full = Math.max(1, Number(stallMax) || 1);
    // Il verso che conta: spento, la carica cresce col tempo che passa.
    const ratio = stalled
      ? Math.min(1, Math.max(0, (full - remaining) / full))
      : Math.min(1, Math.max(0, current / max));
    const percent = Math.round(ratio * 100);
    const seconds = Math.ceil(remaining);
    const key = `${percent}/${stalled ? 'stall' : 'on'}`;
    if (this._chargeKey !== key) {
      bar.dataset.tone = stalled ? 'stalled' : ratio > 0.66 ? 'good' : ratio > 0.33 ? 'warn' : 'bad';
      fill.style.width = `${percent}%`;
      value.textContent = `${percent}%`;
      const level = icon.querySelector?.('.battery-level');
      if (level) this._hudAttr(level, 'width', String(Math.round(BATTERY_LEVEL_WIDTH * ratio * 10) / 10));
      this._chargeKey = key;
    }
    this._hudAttr(bar, 'role', 'img');
    this._hudAttr(bar, 'aria-label', stalled
      ? `Ricarica: ${percent} per cento, ${seconds} secondi al pieno`
      : `Carica: ${percent} per cento, ${current} su ${max}`);
    this._hudAttr(bar, 'title', stalled ? `Ricarica in corso: ${seconds}s al pieno` : `Carica ${percent}%`);
  }
,
  _setIconStat(selector, icon, value, label) {
    const node = this._hudNode(selector);
    // Un HUD ridotto (test, pannelli) può non avere quella statistica: non è un
    // errore, si aggiorna quello che c'è.
    if (!node) return;
    let number = node.querySelector('.hud-number');
    if (!number) {
      number = element('span', 'hud-number');
      node.replaceChildren(hudIcon(icon), number);
    }
    this._hudText(number, value);
    this._hudAttr(node, 'role', 'img');
    this._hudAttr(node, 'aria-label', label);
  }
  /** Righe dei poteri temporanei: solo quelli sbloccati, con cariche o secondi. */,
  setPowerups(list) {
    const node = this._hudNode('.powerups');
    if (!node) return;
    const items = Array.isArray(list) ? list.filter((power) => power && power.unlocked) : [];
    node.classList.toggle('hidden', items.length === 0);
    const key = items.map((power) => `${power.id}:${power.charges}:${Math.ceil(Number(power.remaining) || 0)}`).join('|');
    if (key === this._powersKey) return;
    this._powersKey = key;
    node.replaceChildren(...items.map((power) => this._powerChip(power)));
  }
,
  _powerChip(power) {
    const active = Number(power.remaining) > 0;
    const charges = Math.max(0, Math.floor(Number(power.charges) || 0));
    // Nella lezione di prova le cariche non esistono: il chip mostra l'infinito.
    const unlimited = power.unlimited === true;
    const button = element('button', `power power-${power.id}`);
    button.type = 'button';
    button.dataset.power = power.id;
    button.tabIndex = -1;
    button.classList.toggle('active', active);
    button.classList.toggle('off', !active && charges === 0 && !unlimited);
    button.appendChild(hudIcon(power.icon || 'shield', `power-icon-${power.id}`));
    button.appendChild(element('span', 'power-count', active ? `${Math.ceil(Number(power.remaining))}s` : unlimited ? '∞' : String(charges)));
    button.setAttribute('aria-label', String(power.label || power.id));
    button.title = String(power.label || power.id);
    button.addEventListener?.('click', () => { button.blur?.(); this.onPower?.(power.id); });
    return button;
  }
,
  setHud(state) {
    const robot = state.robot === true;
    this._setHearts(state.hp, state.hpMax, robot);
    // Un robot non ha la barra della salute: la sua vita è la carica.
    if (robot) this._setCharge(state.health, state.healthMax, state.stall, state.stallMax);
    else this._setHealth(state.health, state.healthMax);
    // Le fette sono punteggio: il contatore non ha un «infinito», perché non si
    // spendono. L'infinito è dei colpi, che stanno nella pastiglia accanto.
    const slices = Math.max(0, Math.floor(Number(state.slices) || 0));
    this._setIconStat('.gems', 'pizza', slices, sliceLabel(slices));
    const friendsTotal = Math.max(0, Math.floor(Number(state.friendsTotal) || 0));
    const friends = Math.min(friendsTotal, Math.max(0, Math.floor(Number(state.friends) || 0)));
    this._setIconStat('.friends', 'friends', `${friends}/${friendsTotal}`, `Amici liberati: ${friends} su ${friendsTotal}`);
    // Nella corsa del giorno gli amici non esistono: il contatore si nasconde
    // invece di restare lì a dire zero su zero.
    const friendsChip = this._hudNode('.friends');
    if (friendsChip) friendsChip.classList.toggle('hidden', state.friendsHidden === true);
    // I colpi del personaggio: seconda risorsa, separata dalle fette.
    const ammoMax = Math.max(1, Math.floor(Number(state.ammoMax) || 30));
    const ammo = Math.min(ammoMax, Math.max(0, Math.floor(Number(state.ammo) || 0)));
    const ammoInfinite = state.ammoInfinite === true;
    this._setIconStat('.ammo', 'ammo', ammoInfinite ? '∞' : `${ammo}/${ammoMax}`,
      ammoInfinite ? 'Colpi illimitati' : (state.ammoLabel || `Colpi: ${ammo} su ${ammoMax}`));
    this.setPowerups(state.powerups);
    const level = String(state.level || '');
    const levelNode = this._hudNode('.lvl');
    if (this._levelName !== level) {
      levelNode.textContent = level;
      levelNode.title = level;
      this._levelName = level;
    }
    this._hudAttr(levelNode, 'aria-label', `Livello: ${level}`);
    const goal = this._hudNode('.goal');
    goal.classList.toggle('hidden', !state.gemGoal);
    this._hudText(goal, `Indizi ${Math.min(state.goalCount ?? state.slices, state.gemGoal || 0)}/${state.gemGoal || 0}`);
    const timer = this._hudNode('.timer');
    timer.classList.toggle('hidden', !Number.isFinite(state.timeLeft));
    this._hudText(timer, Number.isFinite(state.timeLeft) ? `Tempo ${timeText(state.timeLeft)}` : '');
    timer.classList.toggle('urgent', Number.isFinite(state.timeLeft) && state.timeLeft <= 30);
    const wind = this._hudNode('.wind');
    wind.classList.toggle('hidden', !state.windEnabled);
    // Il numero da solo non dice da che parte spinge, e con la tela vista di
    // lato la spinta è verticale: la parola arriva da src/wind-screen.js, con la
    // stessa imbardata con cui si leggono i comandi.
    const calm = Math.abs(state.wind || 0) < 0.08;
    const word = calm || !state.windWord ? '' : ` ${state.windWord}`;
    this._hudText(wind, calm ? 'Vento: calma' : `Vento ${state.wind > 0 ? '+' : '-'}${Math.abs(state.wind).toFixed(1)}${word}`);
    this.setStreak(state.streak);
  }

  /**
   * Contatore laterale della serie di fette. Non è il totale del livello: il
   * numero vale solo per le fette raccolte di seguito, e quando la serie si
   * chiude il pannello mostra il totale per un attimo e poi sparisce.
   */,
  setStreak(state) {
    const node = this.streakEl;
    if (!node) return;
    const tally = Math.max(0, Math.floor(Number(state?.count) || 0));
    const live = state?.live === true;
    const shown = tally >= STREAK_MIN_SHOWN;
    if (this._streakTally !== tally) {
      this._streakTally = tally;
      if (this.streakNum) this.streakNum.textContent = String(tally);
      // Il numero «sporca» il muro a ogni fetta: l'animazione riparte da capo.
      if (shown && tally > 1) {
        node.classList.remove('bump');
        void node.offsetWidth;
        node.classList.add('bump');
      }
    }
    node.classList.toggle('hidden', !shown);
    node.classList.toggle('cooling', shown && !live);
    if (shown) node.setAttribute('aria-label', sliceStreakLabel({ count: tally }));
  }
};
