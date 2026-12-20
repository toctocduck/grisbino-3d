import { LEVELS, LEVEL_BLOCKS, NEW_LEVELS, NEW_LEVEL_COUNT } from './levels.js';
import { levelLock, currentBlockIndex, completedNewCount } from './progression.js';
import { MINIGAMES } from './minigame-core.js';
import { touchDevice } from './device.js';

const $ = (id) => document.getElementById(id);
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const timeText = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.max(0, Math.floor(seconds % 60))).padStart(2, '0')}`;

export class UI {
  constructor() {
    this.hud = $('hud'); this.toastEl = $('toast'); this.dialogEl = $('dialog'); this.bossEl = $('boss');
    this.menu = $('menu'); this.pause = $('pause'); this.done = $('complete'); this.cards = $('cards');
    this.touchDevice = touchDevice;
    this.shakeT = 0; this._toast = 0; this._dlg = 0;
  }
  toast(text, ms = 2200) {
    this.toastEl.textContent = text; this.toastEl.classList.add('show');
    clearTimeout(this._toast); this._toast = setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }
  dialog(name, text, ms = 4800) {
    this.dialogEl.replaceChildren(element('b', '', name), element('span', '', text));
    this.dialogEl.classList.add('show');
    clearTimeout(this._dlg); this._dlg = setTimeout(() => this.dialogEl.classList.remove('show'), ms);
  }
  setBoss(name, frac) {
    if (name == null) { this.bossEl.classList.remove('show'); return; }
    this.bossEl.classList.add('show');
    this.bossEl.querySelector('.n').textContent = name;
    this.bossEl.querySelector('.f').style.width = Math.max(0, frac * 100) + '%';
  }
  shake(seconds) { this.shakeT = seconds; }
  setHud(state) {
    this.hud.querySelector('.hp').textContent = '♥'.repeat(Math.max(0, state.hp)) + '♡'.repeat(Math.max(0, state.hpMax - state.hp));
    this.hud.querySelector('.gems').textContent = `🍕 ${state.gems}`;
    this.hud.querySelector('.friends').textContent = `👥 ${state.friends}/${state.friendsTotal}`;
    this.hud.querySelector('.lvl').textContent = state.level;
    const goal = this.hud.querySelector('.goal');
    goal.classList.toggle('hidden', !state.gemGoal);
    goal.textContent = `Indizi ${Math.min(state.goalCount ?? state.gems, state.gemGoal || 0)}/${state.gemGoal || 0}`;
    const timer = this.hud.querySelector('.timer');
    timer.classList.toggle('hidden', !Number.isFinite(state.timeLeft));
    timer.textContent = `Tempo ${timeText(state.timeLeft || 0)}`;
    timer.classList.toggle('urgent', Number.isFinite(state.timeLeft) && state.timeLeft <= 30);
    const wind = this.hud.querySelector('.wind');
    wind.classList.toggle('hidden', !state.windEnabled);
    wind.textContent = Math.abs(state.wind || 0) < 0.08 ? 'Vento: calma' : `Vento ${state.wind > 0 ? '→' : '←'} ${Math.abs(state.wind).toFixed(1)}`;
  }
  show(el, on) { if (el) el.classList.toggle('hidden', !on); }

  _focusables(container) {
    if (!container) return [];
    return [...container.querySelectorAll('button:not(:disabled), summary')].filter((el) => {
      if (el.classList.contains('hidden') || el.style.display === 'none' || el.closest('.hidden')) return false;
      const closed = el.closest('details:not([open])');
      return !closed || (el.tagName === 'SUMMARY' && el.parentElement === closed);
    });
  }

  _focus(el) {
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch { el.focus(); }
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  focusStep(container, direction) {
    const items = this._focusables(container);
    if (!items.length) return;
    const current = items.indexOf(document.activeElement);
    const next = current < 0 ? (direction < 0 ? items.length - 1 : 0) : (current + direction + items.length) % items.length;
    this._focus(items[next]);
  }

  activateFocus(container) {
    const items = this._focusables(container);
    if (!items.length) return;
    const target = items.includes(document.activeElement) ? document.activeElement : items[0];
    this._focus(target);
    target.click();
  }

  _levelCard(level, index, label, progress, onPlay) {
    const lock = levelLock(index, progress);
    const best = progress.best[level.id];
    const card = element('button', 'card' + (lock.locked ? ' locked' : ''));
    card.type = 'button'; card.disabled = lock.locked;
    card.appendChild(element('h3', '', `${label}. ${level.name}`));
    card.appendChild(element('p', '', level.sub));
    let detail;
    if (lock.locked) detail = `Bloccato: ${lock.reason}`;
    else {
      const parts = [best?.done ? 'Completato' : best ? 'In corso' : 'Mai giocato'];
      if (best) parts.push(`fette ${best.gems || 0}`, `amici ${best.friends || 0}`);
      if (level.minigame) {
        const record = progress.minigames[level.minigame.id];
        parts.push(`porta ${MINIGAMES[level.minigame.type].name} T${level.minigame.tier}`);
        if (record?.won) parts.push('bonus vinto');
      }
      detail = parts.join(' · ');
    }
    card.appendChild(element('small', '', detail));
    if (!lock.locked) card.addEventListener('click', () => onPlay(index));
    return card;
  }

  renderMenu(progress, onPlay, onMinigame) {
    this.cards.replaceChildren();
    const discovered = NEW_LEVELS.filter((level) => level.minigame && progress.minigames[level.minigame.id]?.plays > 0).length;
    this.cards.appendChild(element('p', 'menu-summary',
      `Avventura: ${completedNewCount(progress)}/50 · Cuori: ${progress.maxHearts}/5 · Porte scoperte: ${discovered}/20`));

    const current = currentBlockIndex(progress);
    LEVEL_BLOCKS.forEach((block, blockIndex) => {
      const group = element('details', 'block-group'); group.open = blockIndex === current;
      const completed = block.levels.filter((level) => progress.best[level.id]?.done).length;
      group.appendChild(element('summary', '', `Blocco ${blockIndex + 1} · ${block.name} · ${completed}/5`));
      group.appendChild(element('p', 'block-rule', block.ruleName));
      const grid = element('div', 'level-grid');
      block.levels.forEach((level, levelIndex) => {
        const index = blockIndex * 5 + levelIndex;
        grid.appendChild(this._levelCard(level, index, `${blockIndex + 1}.${levelIndex + 1}`, progress, onPlay));
      });
      group.appendChild(grid); this.cards.appendChild(group);
    });

    const library = element('details', 'block-group minigame-library');
    library.appendChild(element('summary', '', `Minigiochi · ${discovered}/20`));
    const doorAction = this.touchDevice ? 'Tocca B' : 'Premi E, clicca o usa B sul controller';
    library.appendChild(element('p', 'block-rule', `Porte nei livelli 2 e 4. ${doorAction} per entrare. Dopo la prima visita puoi rigiocare qui. La prima vittoria dà fette e un cuore, fino a 5.`));
    const minigameGrid = element('div', 'level-grid');
    for (const level of NEW_LEVELS) {
      if (!level.minigame) continue;
      const door = level.minigame, record = progress.minigames[door.id];
      const unlocked = Number(record?.plays) > 0;
      const card = element('button', 'card minigame-card' + (unlocked ? '' : ' locked'));
      card.type = 'button'; card.disabled = !unlocked;
      card.appendChild(element('h3', '', `${MINIGAMES[door.type].name} · T${door.tier}`));
      card.appendChild(element('p', '', unlocked ? level.name : 'Porta non scoperta'));
      card.appendChild(element('small', '', unlocked ?
        `Record ${Number(record.best) || 0} · Vittorie ${Number(record.wins) || 0}${record.won ? ' · Bonus assegnato' : ''}` :
        'Esplora il livello per aprirla'));
      if (unlocked) card.addEventListener('click', () => onMinigame(door, 'menu'));
      minigameGrid.appendChild(card);
    }
    library.appendChild(minigameGrid); this.cards.appendChild(library);

    const archive = element('details', 'block-group archive');
    archive.appendChild(element('summary', '', 'Archivio · 5 livelli originali'));
    archive.appendChild(element('p', 'block-rule', 'I vecchi salvataggi restano validi. Marte richiede 5 amici.'));
    const archiveGrid = element('div', 'level-grid');
    LEVELS.slice(NEW_LEVEL_COUNT).forEach((level, index) => {
      archiveGrid.appendChild(this._levelCard(level, NEW_LEVEL_COUNT + index, index + 1, progress, onPlay));
    });
    archive.appendChild(archiveGrid); this.cards.appendChild(archive);
  }

  renderComplete(stats, hasNext, onNext, onMenu) {
    const body = $('complete-body'); body.replaceChildren();
    body.appendChild(element('h2', '', `${stats.name} completato!`));
    body.appendChild(element('p', '', `🍕 Fette di sburropizza: ${stats.gems} / ${stats.gemTotal}`));
    body.appendChild(element('p', '', `👥 Amici liberati: ${stats.friends} / ${stats.friendsTotal}`));
    body.appendChild(element('p', '', `⏱ Tempo: ${stats.time}`));
    if (stats.ruleName) body.appendChild(element('p', 'complete-rule', `Regola: ${stats.ruleName}`));
    const next = $('btn-next'); next.textContent = 'Prossimo livello'; next.style.display = hasNext ? '' : 'none'; next.onclick = onNext;
    $('btn-menu').onclick = onMenu;
  }

  renderFailure(reason, onRetry, onMenu) {
    const body = $('complete-body'); body.replaceChildren();
    body.appendChild(element('h2', '', 'Livello non completato'));
    body.appendChild(element('p', '', reason));
    const retry = $('btn-next'); retry.textContent = 'Riprova'; retry.style.display = ''; retry.onclick = onRetry;
    $('btn-menu').onclick = onMenu;
  }
}
