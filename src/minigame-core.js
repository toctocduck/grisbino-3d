import { mulberry32 } from './util.js';

export const MINIGAMES = {
  quick: {
    name: 'Duello lampo',
    short: 'Riflessi',
    help: 'Aspetta «ORA!» e premi Spazio o E. Se parti presto perdi il round. Vince chi arriva a due.',
    touchHelp: 'Aspetta «ORA!» e premi A. Anche B, toccato e rilasciato, colpisce. Se parti presto perdi il round. Vince chi arriva a due.',
  },
  bomb: {
    name: 'Rally Sburro-bombe',
    short: 'Rally contro la CPU',
    help: 'Muoviti con A/D o le frecce. Vicino alla bomba premi Spazio o E. Primo a cinque punti.',
    touchHelp: 'Usa la levetta per muoverti. Vicino alla bomba premi A oppure tocca e rilascia B. Primo a cinque punti.',
  },
  air: {
    name: 'Volo radente',
    short: 'Corsa a ostacoli',
    help: 'Spazio o W per saltare. S o Giù per abbassarti. Schiva gli ostacoli e raggiungi il traguardo.',
    touchHelp: 'Premi A o spingi la levetta in alto per saltare. Spingila in basso per abbassarti. Schiva gli ostacoli e raggiungi il traguardo.',
  },
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

class BaseGame {
  constructor(tier, rng) {
    this.tier = clamp(Math.floor(tier) || 1, 1, 10);
    this.rng = rng;
    this.time = 0;
    this.score = 0;
    this.done = false;
    this.won = false;
    this.events = [];
  }
  emit(name) { this.events.push(name); }
  drainEvents() { const events = this.events; this.events = []; return events; }
  finish(won) {
    if (this.done) return;
    this.done = true;
    this.won = won;
    this.emit(won ? 'win' : 'lose');
  }
}

export class QuickDrawGame extends BaseGame {
  constructor(tier, rng) {
    super(tier, rng);
    this.playerWins = 0;
    this.cpuWins = 0;
    this.round = 1;
    this.phase = 'wait';
    this.message = 'Aspetta...';
    this.resetRound();
  }
  resetRound() {
    this.phase = 'wait';
    this.timer = Math.max(0.65, 1.4 + this.rng() * 2.2 - this.tier * 0.12);
    this.message = 'Aspetta...';
  }
  update(dt, controls) {
    if (this.done) return;
    this.time += dt;
    const action = Boolean(controls.action);
    if (this.phase === 'wait') {
      if (action) {
        this.cpuWins++;
        this.phase = 'roundEnd';
        this.timer = 1;
        this.message = 'Troppo presto. Punto alla CPU.';
        this.emit('clang');
      } else {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.phase = 'go';
          this.goElapsed = 0;
          this.cpuTimer = Math.max(0.22, 0.58 - this.tier * 0.045 + this.rng() * 0.18);
          this.message = 'ORA!';
          this.emit('hit');
        }
      }
    } else if (this.phase === 'go') {
      this.goElapsed += dt;
      this.cpuTimer -= dt;
      if (action) {
        this.playerWins++;
        this.score += Math.max(100, Math.round(1200 - this.goElapsed * 1500)) + this.tier * 50;
        this.phase = 'roundEnd';
        this.timer = 0.9;
        this.message = `Colpito in ${Math.round(this.goElapsed * 1000)} ms.`;
        this.emit('gem');
      } else if (this.cpuTimer <= 0) {
        this.cpuWins++;
        this.phase = 'roundEnd';
        this.timer = 1;
        this.message = 'La CPU è più rapida.';
        this.emit('hurt');
      }
    } else if (this.phase === 'roundEnd') {
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.playerWins >= 2) { this.score += 500; this.finish(true); }
        else if (this.cpuWins >= 2) this.finish(false);
        else { this.round++; this.resetRound(); }
      }
    }
  }
  statusText() { return `${this.message} Tu ${this.playerWins} - ${this.cpuWins} CPU · Punteggio ${this.score}`; }
}

export class BombRallyGame extends BaseGame {
  constructor(tier, rng) {
    super(tier, rng);
    this.playerX = 320;
    this.cpuX = 320;
    this.playerWidth = 104;
    this.cpuWidth = Math.max(64, 112 - this.tier * 5);
    this.playerPoints = 0;
    this.cpuPoints = 0;
    this.rally = 0;
    this.ball = null;
    this.serveTimer = 1;
    this.nextServe = rng() < 0.5 ? 1 : -1;
    this.message = 'Preparati.';
  }
  serve(direction) {
    const speed = Math.min(390, 220 + this.tier * 15);
    this.ball = { x: 320, y: 180, vx: (this.rng() - 0.5) * 170, vy: direction * speed, r: 11 };
    this.message = 'Scambio in corso.';
  }
  point(who) {
    if (who === 'player') { this.playerPoints++; this.score += 100; this.message = 'Punto di Grisbino!'; this.emit('gem'); }
    else { this.cpuPoints++; this.message = 'Punto della CPU.'; this.emit('hurt'); }
    this.ball = null;
    this.serveTimer = 1.1;
    this.nextServe = who === 'player' ? -1 : 1;
    if (this.playerPoints >= 5) { this.score += 500; this.finish(true); }
    else if (this.cpuPoints >= 5) this.finish(false);
  }
  update(dt, controls) {
    if (this.done) return;
    this.time += dt;
    const direction = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
    this.playerX = clamp(this.playerX + direction * 360 * dt, 58, 582);
    const cpuSpeed = Math.min(340, 170 + this.tier * 22);
    const target = this.ball?.x ?? 320;
    this.cpuX += clamp(target - this.cpuX, -cpuSpeed * dt, cpuSpeed * dt);
    this.cpuX = clamp(this.cpuX, 58, 582);

    if (this.serveTimer > 0) {
      this.serveTimer -= dt;
      if (this.serveTimer <= 0) this.serve(this.nextServe);
      return;
    }
    const ball = this.ball;
    if (!ball) return;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.x < 45 || ball.x > 595) {
      ball.x = clamp(ball.x, 45, 595);
      ball.vx *= -1;
      this.emit('land');
    }

    if (ball.vy < 0 && ball.y <= 96 && ball.y >= 54) {
      if (Math.abs(ball.x - this.cpuX) <= this.cpuWidth / 2) {
        ball.y = 96;
        ball.vy = Math.abs(ball.vy) * 1.035;
        ball.vx += (ball.x - this.cpuX) * 3 + (this.rng() - 0.5) * 70;
        this.rally++;
        this.score += 10;
        this.emit('hit');
      }
    }
    if (ball.vy < 0 && ball.y < 42) { this.point('player'); return; }

    if (ball.vy > 0 && ball.y >= 260 && ball.y <= 310 && controls.action && Math.abs(ball.x - this.playerX) <= this.playerWidth / 2 + 18) {
      ball.y = 260;
      ball.vy = -Math.abs(ball.vy) * 1.045;
      ball.vx += (ball.x - this.playerX) * 4 + (controls.right ? 60 : controls.left ? -60 : 0);
      this.rally++;
      this.score += 25;
      this.emit('slap');
    }
    if (ball.vy > 0 && ball.y > 326) this.point('cpu');
  }
  statusText() { return `${this.message} Tu ${this.playerPoints} - ${this.cpuPoints} CPU · Rally ${this.rally} · Punteggio ${this.score}`; }
}

export class AirGrindGame extends BaseGame {
  constructor(tier, rng) {
    super(tier, rng);
    this.distance = 0;
    this.target = 500 + this.tier * 75;
    this.speed = 190 + this.tier * 12;
    this.lives = 3;
    this.gems = 0;
    this.playerY = 280;
    this.vy = 0;
    this.onGround = true;
    this.duck = false;
    this.obstacles = [];
    this.spawnTimer = 0.8;
    this.invuln = 0;
    this.scroll = 0;
  }
  spawn() {
    const roll = this.rng();
    if (roll < 0.24) {
      this.obstacles.push({ type: 'gem', x: 665, y: this.rng() < 0.5 ? 248 : 198, w: 22, h: 22, dead: false });
    } else if (roll < 0.64) {
      this.obstacles.push({ type: 'rock', x: 665, y: 244, w: 30, h: 36, dead: false });
    } else {
      this.obstacles.push({ type: 'bar', x: 665, y: 190, w: 32, h: 58, dead: false });
    }
    this.spawnTimer = (0.85 + this.rng() * 0.75) * Math.max(0.72, 1 - this.tier * 0.035);
  }
  update(dt, controls) {
    if (this.done) return;
    this.time += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    if (controls.jump && this.onGround) {
      this.vy = -430;
      this.onGround = false;
      this.emit('jump');
    }
    this.duck = Boolean(controls.duck);
    this.vy += (this.duck && !this.onGround ? 1750 : 1150) * dt;
    this.playerY += this.vy * dt;
    if (this.playerY >= 280) { this.playerY = 280; this.vy = 0; this.onGround = true; }

    this.distance += dt * this.speed * 0.2;
    this.scroll += dt * this.speed;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) this.spawn();
    const height = this.duck && this.onGround ? 24 : 44;
    const player = { x: 90, y: this.playerY - height, w: 36, h: height };
    const intersects = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

    for (const obstacle of this.obstacles) {
      obstacle.x -= this.speed * dt;
      if (obstacle.dead) continue;
      if (obstacle.type === 'gem') {
        if (intersects(player, obstacle)) { obstacle.dead = true; this.gems++; this.score += 25; this.emit('gem'); }
      } else if (this.invuln <= 0 && intersects(player, obstacle)) {
        obstacle.dead = true;
        this.lives--;
        this.invuln = 1.2;
        this.emit('hurt');
        if (this.lives <= 0) { this.finish(false); return; }
      }
    }
    this.obstacles = this.obstacles.filter((obstacle) => !obstacle.dead && obstacle.x > -70);
    this.score = Math.floor(this.distance) + this.gems * 25;
    if (this.distance >= this.target) {
      this.score += this.lives * 100 + this.tier * 100;
      this.finish(true);
    }
  }
  statusText() { return `Distanza ${Math.floor(this.distance)}/${this.target} m · Vite ${this.lives} · Fette ${this.gems} · Punteggio ${this.score}`; }
}

export function createMinigame(type, tier = 1, seed = 1) {
  const rng = mulberry32((seed >>> 0) || 1);
  if (type === 'quick') return new QuickDrawGame(tier, rng);
  if (type === 'bomb') return new BombRallyGame(tier, rng);
  if (type === 'air') return new AirGrindGame(tier, rng);
  throw new Error(`Minigioco sconosciuto: ${type}`);
}
