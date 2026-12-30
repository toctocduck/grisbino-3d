import { createMinigame, MINIGAMES } from './minigame-core.js';
import { touchUi } from './device.js';

const $ = (id) => document.getElementById(id);
const hash = (text) => {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value >>> 0;
};

export const MINIGAME_DIRECTION_THRESHOLD = 0.35;
export const MINIGAME_JUMP_THRESHOLD = 0.65;
export const MINIGAME_CANVAS_WIDTH = 320;
export const MINIGAME_CANVAS_HEIGHT = 180;
export const MINIGAME_CONTEXT_SCALE = 0.5;

/**
 * Disegno per tipo di minigioco. Il metodo sta nella classe, la tabella dice
 * quale usare: un tipo nuovo che non è qui ricade sul corridore, così la porta
 * non resta con il canvas vuoto.
 */
export const MINIGAME_RENDERERS = {
  quick: '_renderQuick',
  bomb: '_renderBomb',
  air: '_renderAir',
  catch: '_renderCatch',
  echo: '_renderEcho',
  shell: '_renderShell',
  tug: '_renderTug',
};

export class MinigameUI {
  constructor(audio) {
    this.audio = audio;
    this.overlay = $('minigame');
    this.canvas = $('minigame-canvas');
    this.canvas.width = MINIGAME_CANVAS_WIDTH; this.canvas.height = MINIGAME_CANVAS_HEIGHT;
    this.ctx = this.canvas.getContext('2d');
    // Le coordinate di gioco restano 640×360, rasterizzate su un canvas 320×180.
    this.ctx.scale(MINIGAME_CONTEXT_SCALE, MINIGAME_CONTEXT_SCALE);
    this.ctx.imageSmoothingEnabled = false;
    this.title = $('minigame-title');
    this.help = $('minigame-help');
    this.status = $('minigame-status');
    this.retryButton = $('minigame-retry');
    this.quitButton = $('minigame-quit');
    this.chargeButton = $('gameboy-charge');
    this.active = false;
    this.game = null;
    this.def = null;
    this.callbacks = {};
    this.touchDevice = touchUi;
    this.reward = '';
    this.jumpAxisHeld = false;
    this.retryButton.addEventListener('click', () => { if (this.def) this.callbacks.onRetry?.(this.def); });
    this.quitButton.addEventListener('click', () => this.requestExit());
  }

  start(def, callbacks) {
    this.def = def;
    this.callbacks = callbacks;
    this.game = createMinigame(def.type, def.tier, (hash(def.id) + (callbacks.plays || 0) * 7919) >>> 0);
    this.active = true;
    this.finished = false;
    this.reward = '';
    this.jumpAxisHeld = false;
    // Cache della porta, non della partita: la riga di stato e il disegno finale
    // si rileggono da capo a ogni minigioco, anche se il testo è lo stesso.
    this._statusShown = null;
    this._paintClosed = null;
    const meta = MINIGAMES[def.type];
    this.title.textContent = `${meta.name} · T${def.tier}`;
    this.help.textContent = this.touchDevice ? meta.touchHelp : meta.help;
    this._setStatus(this.game.statusText());
    this.retryButton.classList.add('hidden');
    this.quitButton.textContent = 'Esci';
    this.chargeButton?.classList.add('hidden');
    this.overlay.classList.remove('hidden');
    this.render();
  }

  stop() {
    this.active = false; this.game = null; this.def = null; this.callbacks = {};
    this.jumpAxisHeld = false;
    this.chargeButton?.classList.remove('hidden');
    this.overlay.classList.add('hidden');
  }

  requestExit() { if (this.active) this.callbacks.onExit?.(); }

  controls(input) {
    const move = input.movement();
    const analogJump = move.y >= MINIGAME_JUMP_THRESHOLD;
    const jump = input.hit('Space', 'KeyW', 'ArrowUp') || (analogJump && !this.jumpAxisHeld);
    this.jumpAxisHeld = analogJump;
    return {
      left: input.down('KeyA', 'ArrowLeft') || move.x <= -MINIGAME_DIRECTION_THRESHOLD,
      right: input.down('KeyD', 'ArrowRight') || move.x >= MINIGAME_DIRECTION_THRESHOLD,
      duck: input.down('KeyS', 'ArrowDown') || move.y <= -MINIGAME_DIRECTION_THRESHOLD,
      action: input.hit('KeyE', 'Enter', 'Mouse0', 'Space'),
      jump,
    };
  }

  /**
   * Un fotogramma della porta. Due cose si risparmiano, e sono la ragione per
   * cui questo metodo non è più una riga di seguito.
   *
   * La riga di stato va nel DOM solo quando il testo cambia: riscrivere lo
   * stesso `textContent` sessanta volte al secondo sostituisce il nodo di testo
   * anche a stringa identica, e il browser rifà stile e disposizione della
   * riga mentre il canvas disegna. La conta la fa `_setStatus`, e la cache si
   * azzera a ogni partita nuova.
   *
   * Il disegno si ferma quando la partita è finita. Da quel momento il gioco
   * non avanza più, quindi il riquadro è sempre lo stesso: ridisegnarlo a ogni
   * fotogramma mentre il giocatore legge «VITTORIA» è lavoro pagato in batteria
   * sul telefono. L'ultimo disegno è quello che mette la scritta finale, e
   * avviene nel fotogramma in cui la partita si chiude.
   */
  update(dt, input) {
    if (!this.active || !this.game) return;
    if (document.hidden) return;
    if (!this.finished) {
      this.game.update(dt, this.controls(input));
      for (const event of this.game.drainEvents()) this.audio.sfx(event === 'lose' ? 'die' : event);
      if (this.game.done) {
        this.finished = true;
        this.retryButton.classList.remove('hidden');
        this.quitButton.textContent = 'Torna indietro';
        this.reward = this.callbacks.onFinish?.({ won: this.game.won, score: this.game.score }) || '';
      }
    }
    const suffix = this.finished ? (this.game.won ? ' · Vittoria!' : ' · Sconfitta.') : '';
    this._setStatus(`${this.game.statusText()}${suffix}${this.reward ? ` · ${this.reward}` : ''}`);
    if (!this.finished) this.render();
    else if (this._paintClosed !== this.game) { this._paintClosed = this.game; this.render(); }
  }

  /**
   * Riga di stato, scritta solo sul cambiamento vero. `_statusShown` vive sulla
   * porta, non sulla partita: `start` la azzera, così la prima riga di un
   * minigioco nuovo finisce comunque a schermo anche se ha lo stesso testo di
   * quella di prima.
   */
  _setStatus(text) {
    const line = String(text ?? '');
    if (line === this._statusShown) return line;
    this._statusShown = line;
    if (this.status) this.status.textContent = line;
    return line;
  }

  _background(top, bottom) {
    const ctx = this.ctx;
    const gradient = ctx.createLinearGradient(0, 0, 0, 360);
    gradient.addColorStop(0, top); gradient.addColorStop(1, bottom);
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 640, 360);
  }

  _cat(x, footY, color, duck = false, flip = false) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(x, footY); if (flip) ctx.scale(-1, 1);
    const height = duck ? 24 : 44;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, -height * 0.45, 20, height * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, -height + 8, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-2, -height + 2); ctx.lineTo(0, -height - 10); ctx.lineTo(9, -height + 1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(12, -height + 1); ctx.lineTo(20, -height - 8); ctx.lineTo(22, -height + 5); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(13, -height + 6, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(14, -height + 6, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b2d8a'; ctx.fillRect(-8, -height - 2, 26, 5); ctx.fillRect(-3, -height - 10, 16, 9);
    ctx.fillStyle = '#7a4a22'; ctx.fillRect(-15, -7, 13, 7); ctx.fillRect(7, -7, 14, 7);
    ctx.restore();
  }

  _finishOverlay() {
    if (!this.finished) return;
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10, 10, 20, .68)'; ctx.fillRect(0, 0, 640, 360);
    ctx.textAlign = 'center'; ctx.fillStyle = this.game.won ? '#ffd23a' : '#ff8a8a';
    ctx.font = 'bold 42px monospace'; ctx.fillText(this.game.won ? 'VITTORIA' : 'SCONFITTA', 320, 160);
    ctx.fillStyle = '#fff'; ctx.font = '24px monospace'; ctx.fillText(`Punteggio ${this.game.score}`, 320, 205);
    ctx.font = '16px monospace'; ctx.fillText('Riprova o torna indietro', 320, 245);
  }

  /* ---------- disegno: un metodo per minigioco ---------- */
  // Il gioco porta i numeri, il disegno sa come si vedono. Con sette porte la
  // catena di if diventava illeggibile, quindi ogni tipo ha il suo metodo e la
  // tabella qui sotto fa da indice. Un tipo nuovo senza disegno ricade sul
  // corridore, che è il disegno più generico.

  _renderQuick(game) {
    this._background('#17213a', '#6a3a6a');
    const ctx = this.ctx;
    ctx.fillStyle = '#2a1a2a'; ctx.fillRect(0, 280, 640, 80);
    this._cat(180, 280, '#8d939c');
    this._cat(460, 280, '#b84a5a', false, true);
    ctx.textAlign = 'center'; ctx.font = 'bold 28px monospace';
    ctx.fillStyle = game.phase === 'go' ? '#44ff88' : game.phase === 'wait' ? '#ffd23a' : '#ff8a8a';
    ctx.fillText(game.phase === 'go' ? 'ORA!' : game.phase === 'wait' ? 'ASPETTA...' : 'ROUND FINITO', 320, 92);
    ctx.fillStyle = '#fff'; ctx.font = '22px monospace'; ctx.fillText(`${game.playerWins} - ${game.cpuWins}`, 320, 140);
    ctx.beginPath(); ctx.arc(320, 190, 28, 0, Math.PI * 2); ctx.fillStyle = game.phase === 'go' ? '#44ff88' : '#ffd23a'; ctx.fill();
  }

  _renderBomb(game) {
    this._background('#5aa7d8', '#d8f3ff');
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.setLineDash([10, 12]); ctx.beginPath(); ctx.moveTo(0, 180); ctx.lineTo(640, 180); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#d23a3a'; ctx.fillRect(game.cpuX - game.cpuWidth / 2, 66, game.cpuWidth, 20);
    // La racchetta è il gatto: quello che si vede è quello che para la bomba.
    this._cat(game.playerX, game.feetY, '#8d939c');
    ctx.fillStyle = '#2a1a10'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
    ctx.fillText('CPU', game.cpuX, 52); ctx.fillText('GRISBINO', game.playerX, game.feetY + 30);
    if (game.ball) {
      const ball = game.ball;
      ctx.fillStyle = '#20232b'; ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e8c27a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ball.x + 7, ball.y - 8); ctx.quadraticCurveTo(ball.x + 18, ball.y - 22, ball.x + 10, ball.y - 28); ctx.stroke();
      ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.arc(ball.x + 10, ball.y - 29, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#2a1a10'; ctx.font = 'bold 30px monospace'; ctx.fillText(`${game.playerPoints} - ${game.cpuPoints}`, 320, 172);
  }

  _renderAir(game) {
    const ctx = this.ctx;
    this._background('#5a3a8a', '#ffb48a');
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    for (let i = -1; i < 7; i++) {
      const x = i * 130 - (game.scroll * 0.25) % 130;
      ctx.beginPath(); ctx.arc(x, 280, 95, Math.PI, 0); ctx.fill();
    }
    ctx.fillStyle = '#3a2a3a'; ctx.fillRect(0, 280, 640, 80);
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(0, 276, 640, 4);
    for (const obstacle of game.obstacles) {
      if (obstacle.type === 'gem') {
        ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(obstacle.x + 11, obstacle.y + 11, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d23a3a'; ctx.beginPath(); ctx.arc(obstacle.x + 11, obstacle.y + 11, 5, 0, Math.PI * 2); ctx.fill();
      } else if (obstacle.type === 'rock') {
        ctx.fillStyle = '#6a5a5a'; ctx.beginPath(); ctx.moveTo(obstacle.x, obstacle.y + obstacle.h); ctx.lineTo(obstacle.x + 8, obstacle.y + 8); ctx.lineTo(obstacle.x + 22, obstacle.y); ctx.lineTo(obstacle.x + obstacle.w, obstacle.y + obstacle.h); ctx.fill();
      } else {
        ctx.fillStyle = '#d23a3a'; ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
        ctx.fillStyle = '#fff4d6'; for (let y = obstacle.y; y < obstacle.y + obstacle.h; y += 16) ctx.fillRect(obstacle.x, y, obstacle.w, 7);
      }
    }
    if (game.invuln <= 0 || Math.floor(game.time * 15) % 2 === 0) this._cat(108, game.playerY, '#8d939c', game.duck && game.onGround);
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(20, 20, 600, 12);
    ctx.fillStyle = '#44ff88'; ctx.fillRect(20, 20, 600 * Math.min(1, game.distance / game.target), 12);
  }

  _renderCatch(game) {
    const ctx = this.ctx;
    this._background('#1a1630', '#4a2a4a');
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    for (let i = 0; i < 5; i++) ctx.fillRect(40 + i * 140, 60, 2, 260);
    ctx.fillStyle = '#2a1a2a'; ctx.fillRect(0, game.feetY + 7, 640, 360 - game.feetY);
    for (const item of game.items) {
      if (item.type === 'gem') {
        ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d23a3a'; ctx.beginPath(); ctx.arc(item.x, item.y, item.r * 0.45, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#20232b'; ctx.beginPath(); ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e8c27a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(item.x + 4, item.y - item.r); ctx.quadraticCurveTo(item.x + 14, item.y - item.r - 12, item.x + 6, item.y - item.r - 18); ctx.stroke();
        ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.arc(item.x + 6, item.y - item.r - 19, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (game.invuln <= 0 || Math.floor(game.time * 14) % 2 === 0) this._cat(game.playerX, game.feetY, '#8d939c');
    ctx.textAlign = 'left'; ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#ffd23a'; ctx.fillText(`Fette ${game.gems}/${game.goal}`, 20, 28);
    ctx.fillStyle = '#ff8a8a'; ctx.fillText(`Vite ${game.lives}`, 20, 50);
  }

  _renderEcho(game) {
    const ctx = this.ctx;
    this._background('#241a3a', '#6a2a6a');
    const boxes = [
      ['left', 60, 160], ['right', 460, 160], ['jump', 260, 78], ['duck', 260, 250],
    ];
    const tint = { left: '#7ac6ff', right: '#ff9a5a', jump: '#8affa0', duck: '#ff7ac6' };
    const glyph = { left: '<', right: '>', jump: '^', duck: 'v' };
    const label = { left: 'SINISTRA', right: 'DESTRA', jump: 'SALTO', duck: 'GIU' };
    ctx.textAlign = 'center';
    for (const [key, x, y] of boxes) {
      const on = game.active === key;
      ctx.fillStyle = on ? tint[key] : 'rgba(255,255,255,.13)';
      ctx.fillRect(x, y, 120, 56);
      ctx.fillStyle = on ? '#1a1020' : 'rgba(255,255,255,.55)';
      ctx.font = 'bold 32px monospace'; ctx.fillText(glyph[key], x + 60, y + 40);
      ctx.font = '11px monospace'; ctx.fillText(label[key], x + 60, y - 6);
    }
    // Puntini: quanti simboli della sequenza sono già stati ripetuti.
    for (let i = 0; i < game.sequence.length; i++) {
      ctx.fillStyle = i < game.index ? '#44ff88' : 'rgba(255,255,255,.35)';
      ctx.fillRect(320 - game.sequence.length * 11 + i * 22, 330, 14, 14);
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px monospace';
    ctx.fillText(game.phase === 'show' ? 'GUARDA' : 'RIPETI', 320, 40);
  }

  _renderShell(game) {
    const ctx = this.ctx;
    this._background('#2a1a3a', '#7a4a2a');
    // La mira indica la posizione, non la cassa: si punta dove la cassa è finita.
    const cursorX = game.slots[game.cursor];
    ctx.fillStyle = game.phase === 'pick' ? '#ffd23a' : 'rgba(255,255,255,.25)';
    ctx.beginPath(); ctx.moveTo(cursorX, 306); ctx.lineTo(cursorX - 13, 324); ctx.lineTo(cursorX + 13, 324); ctx.fill();
    for (const crate of game.crates) {
      const top = 250 - (crate.arc || 0);
      const open = game.phase === 'reveal' && crate === game.chosen;
      ctx.fillStyle = '#7a4a22'; ctx.fillRect(crate.x - 42, top, 84, 56);
      ctx.fillStyle = '#a97a4a'; ctx.fillRect(crate.x - 42, top, 84, 12);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(crate.x - 42, top + 50, 84, 6);
      if (open) {
        ctx.fillStyle = '#2a1a10'; ctx.fillRect(crate.x - 46, top - 34, 92, 34);
      }
      const gemVisible = crate.hasGem && (game.phase === 'show' || open);
      if (gemVisible) {
        ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(crate.x, top - 22, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d23a3a'; ctx.beginPath(); ctx.arc(crate.x, top - 22, 6, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'bold 18px monospace';
    ctx.fillText(`Casse ${game.round}/${game.rounds}`, 320, 40);
  }

  _renderTug(game) {
    const ctx = this.ctx;
    this._background('#1a2438', '#3a5a7a');
    ctx.fillStyle = '#2a1a2a'; ctx.fillRect(0, 300, 640, 60);
    // La corda scorre con il segno: a destra vuol dire che sta vincendo Grisbino.
    const markerX = 320 + game.marker * 210;
    ctx.strokeStyle = '#e8c27a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(96, 254); ctx.lineTo(544, 254); ctx.stroke();
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(markerX - 6, 234, 12, 40);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(300, 214, 40, 80);
    this._cat(96 - game.marker * 26, 300, '#8d939c');
    this._cat(544 - game.marker * 26, 300, '#b84a5a', false, true);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'bold 20px monospace';
    ctx.fillText(`${Math.round((game.marker + 1) * 50)}%`, 320, 70);
    ctx.font = '13px monospace'; ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.fillText('alterna sinistra e destra', 320, 96);
  }

  render() {
    if (!this.game || !this.def) return;
    this.ctx.clearRect(0, 0, 640, 360);
    const method = MINIGAME_RENDERERS[this.def.type];
    if (method && typeof this[method] === 'function') this[method](this.game);
    else this._renderAir(this.game);
    this._finishOverlay();
  }
}
