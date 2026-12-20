const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.hud = $('hud'); this.toastEl = $('toast'); this.dialogEl = $('dialog'); this.bossEl = $('boss');
    this.menu = $('menu'); this.pause = $('pause'); this.done = $('complete'); this.cards = $('cards');
    this.shakeT = 0; this._toast = 0; this._dlg = 0;
  }
  toast(t, ms = 2200) { this.toastEl.textContent = t; this.toastEl.classList.add('show'); clearTimeout(this._toast); this._toast = setTimeout(() => this.toastEl.classList.remove('show'), ms); }
  dialog(name, text, ms = 4800) { this.dialogEl.innerHTML = `<b>${name}</b><span>${text}</span>`; this.dialogEl.classList.add('show'); clearTimeout(this._dlg); this._dlg = setTimeout(() => this.dialogEl.classList.remove('show'), ms); }
  setBoss(name, frac) { if (name == null) { this.bossEl.classList.remove('show'); return; } this.bossEl.classList.add('show'); this.bossEl.querySelector('.n').textContent = name; this.bossEl.querySelector('.f').style.width = Math.max(0, frac * 100) + '%'; }
  shake(s) { this.shakeT = s; }
  setHud(s) {
    this.hud.querySelector('.hp').textContent = '♥'.repeat(Math.max(0, s.hp)) + '♡'.repeat(Math.max(0, s.hpMax - s.hp));
    this.hud.querySelector('.gems').textContent = `🍕 ${s.gems}`;
    this.hud.querySelector('.friends').textContent = `👥 ${s.friends}/${s.friendsTotal}`;
    this.hud.querySelector('.lvl').textContent = s.level;
  }
  show(el, on) { el.classList.toggle('hidden', !on); }
  renderMenu(levels, progress, onPlay) {
    this.cards.innerHTML = '';
    const freed = progress.friends.length;
    levels.forEach((l, i) => {
      const locked = l.requires && freed < l.requires;
      const best = progress.best[l.id];
      const c = document.createElement('button');
      c.className = 'card' + (locked ? ' locked' : '');
      c.innerHTML = `<h3>${i + 1}. ${l.name}</h3><p>${l.sub}</p><small>${locked ? `🔒 Servono ${l.requires} amici liberati (ne hai ${freed})` : best ? `🍕 ${best.gems} · 👥 ${best.friends} · ${best.done ? '✔ completato' : 'in corso'}` : 'Mai giocato'}</small>`;
      if (!locked) c.onclick = () => onPlay(i);
      this.cards.appendChild(c);
    });
  }
  renderComplete(stats, hasNext, onNext, onMenu) {
    $('complete-body').innerHTML = `<h2>${stats.name} liberata!</h2><p>🍕 Fette di sburropizza: <b>${stats.gems}</b> / ${stats.gemTotal}</p><p>👥 Amici liberati: <b>${stats.friends}</b> / ${stats.friendsTotal}</p><p>⏱ Tempo: <b>${stats.time}</b></p>`;
    const n = $('btn-next'); n.style.display = hasNext ? '' : 'none'; n.onclick = onNext; $('btn-menu').onclick = onMenu;
  }
}
