import { createMinigame, MINIGAMES } from './minigame-core.js';

const $ = (id) => document.getElementById(id);
const hash = (text) => {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value >>> 0;
};

export class MinigameUI {
  constructor(audio) {
    this.audio = audio;
    this.overlay = $('minigame');
    this.canvas = $('minigame-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.title = $('minigame-title');
    this.help = $('minigame-help');
    this.status = $('minigame-status');
    this.retryButton = $('minigame-retry');
    this.quitButton = $('minigame-quit');
    this.active = false;
    this.game = null;
    this.def = null;
    this.callbacks = {};
    this.touchDevice = globalThis.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    this.touch = new Set();
    this.touchPressed = new Set();
    this.reward = '';
    this.retryButton.addEventListener('click', () => { if (this.def) this.callbacks.onRetry?.(this.def); });
    this.quitButton.addEventListener('click', () => this.requestExit());
    for (const button of document.querySelectorAll('[data-mg]')) {
      const name = button.dataset.mg;
      const release = (event) => {
        this.touch.delete(name);
        button.classList.remove('active');
        event.preventDefault(); event.stopPropagation();
      };
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault(); event.stopPropagation();
        button.setPointerCapture?.(event.pointerId);
        this.touch.add(name); this.touchPressed.add(name); button.classList.add('active');
      });
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('contextmenu', (event) => event.preventDefault());
    }
  }

  start(def, callbacks) {
    this.def = def;
    this.callbacks = callbacks;
    this.game = createMinigame(def.type, def.tier, (hash(def.id) + (callbacks.plays || 0) * 7919) >>> 0);
    this.active = true;
    this.finished = false;
    this.reward = '';
    this.touch.clear(); this.touchPressed.clear();
    const meta = MINIGAMES[def.type];
    this.title.textContent = `${meta.name} · T${def.tier}`;
    this.help.textContent = this.touchDevice ? meta.touchHelp : meta.help;
    this.status.textContent = this.game.statusText();
    this.retryButton.classList.add('hidden');
    this.quitButton.textContent = 'Esci';
    for (const button of document.querySelectorAll('[data-mg]')) {
      const name = button.dataset.mg;
      const visible = def.type === 'quick' ? name === 'action' : def.type === 'bomb' ? ['left', 'right', 'action'].includes(name) : ['duck', 'action'].includes(name);
      button.classList.toggle('hidden', !visible);
      if (name === 'action') button.textContent = def.type === 'air' ? 'Salta' : meta.action;
    }
    this.overlay.classList.remove('hidden');
    this.render();
  }

  stop() {
    this.active = false; this.game = null; this.def = null; this.callbacks = {};
    this.touch.clear(); this.touchPressed.clear();
    this.overlay.classList.add('hidden');
  }

  requestExit() { if (this.active) this.callbacks.onExit?.(); }

  controls(input) {
    const actionTouch = this.touchPressed.has('action');
    return {
      left: input.down('KeyA', 'ArrowLeft') || this.touch.has('left'),
      right: input.down('KeyD', 'ArrowRight') || this.touch.has('right'),
      duck: input.down('KeyS', 'ArrowDown') || this.touch.has('duck'),
      action: input.hit('KeyE', 'Enter', 'Mouse0', 'Space') || actionTouch,
      jump: input.hit('Space', 'KeyW', 'ArrowUp') || actionTouch,
    };
  }

  update(dt, input) {
    if (!this.active || !this.game) return;
    if (document.hidden) { this.touchPressed.clear(); return; }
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
    this.status.textContent = `${this.game.statusText()}${this.finished ? this.game.won ? ' · Vittoria!' : ' · Sconfitta.' : ''}${this.reward ? ` · ${this.reward}` : ''}`;
    this.render();
    this.touchPressed.clear();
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
    ctx.font = 'bold 42px sans-serif'; ctx.fillText(this.game.won ? 'VITTORIA' : 'SCONFITTA', 320, 160);
    ctx.fillStyle = '#fff'; ctx.font = '24px sans-serif'; ctx.fillText(`Punteggio ${this.game.score}`, 320, 205);
    ctx.font = '16px sans-serif'; ctx.fillText('Riprova o torna indietro', 320, 245);
  }

  render() {
    if (!this.game || !this.def) return;
    const ctx = this.ctx, game = this.game;
    ctx.clearRect(0, 0, 640, 360);
    if (this.def.type === 'quick') {
      this._background('#17213a', '#6a3a6a');
      ctx.fillStyle = '#2a1a2a'; ctx.fillRect(0, 280, 640, 80);
      this._cat(180, 280, '#8d939c');
      this._cat(460, 280, '#b84a5a', false, true);
      ctx.textAlign = 'center'; ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle = game.phase === 'go' ? '#44ff88' : game.phase === 'wait' ? '#ffd23a' : '#ff8a8a';
      ctx.fillText(game.phase === 'go' ? 'ORA!' : game.phase === 'wait' ? 'ASPETTA...' : 'ROUND FINITO', 320, 92);
      ctx.fillStyle = '#fff'; ctx.font = '22px sans-serif'; ctx.fillText(`${game.playerWins} - ${game.cpuWins}`, 320, 140);
      ctx.beginPath(); ctx.arc(320, 190, 28, 0, Math.PI * 2); ctx.fillStyle = game.phase === 'go' ? '#44ff88' : '#ffd23a'; ctx.fill();
    } else if (this.def.type === 'bomb') {
      this._background('#5aa7d8', '#d8f3ff');
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.setLineDash([10, 12]); ctx.beginPath(); ctx.moveTo(0, 180); ctx.lineTo(640, 180); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#d23a3a'; ctx.fillRect(game.cpuX - game.cpuWidth / 2, 66, game.cpuWidth, 20);
      ctx.fillStyle = '#ffd23a'; ctx.fillRect(game.playerX - game.playerWidth / 2, 286, game.playerWidth, 20);
      ctx.fillStyle = '#2a1a10'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('CPU', game.cpuX, 52); ctx.fillText('GRISBINO', game.playerX, 326);
      if (game.ball) {
        const ball = game.ball;
        ctx.fillStyle = '#20232b'; ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e8c27a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ball.x + 7, ball.y - 8); ctx.quadraticCurveTo(ball.x + 18, ball.y - 22, ball.x + 10, ball.y - 28); ctx.stroke();
        ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.arc(ball.x + 10, ball.y - 29, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#2a1a10'; ctx.font = 'bold 30px sans-serif'; ctx.fillText(`${game.playerPoints} - ${game.cpuPoints}`, 320, 172);
    } else {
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
    this._finishOverlay();
  }
}
