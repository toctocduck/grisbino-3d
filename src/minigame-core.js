import { mulberry32 } from './util.js';

export const MINIGAMES = {
  quick: {
    name: 'Duello lampo',
    short: 'Riflessi',
    help: 'Aspetta «ORA!» e premi Spazio o E. Se parti presto perdi il round. Vince chi arriva a due.',
    touchHelp: 'Aspetta «ORA!» e premi SALTO/PLANA o ATTACCA. Se parti presto perdi il round. Vince chi arriva a due.',
  },
  bomb: {
    name: 'Rally Sbobba-bombe',
    short: 'Rally contro la CPU',
    help: 'Muoviti con A/D o le frecce: la bomba rimbalza sul corpo, nessun tasto da premere. Al centro torna dritta, di lato parte obliqua. Primo a cinque.',
    touchHelp: 'Sposta Grisbino con la levetta: la bomba rimbalza sul suo corpo, senza toccare altro. Al centro torna dritta, sul bordo parte di lato. Primo a cinque.',
  },
  air: {
    name: 'Volo radente',
    short: 'Corsa a ostacoli',
    help: 'Spazio o W per saltare. S o Giù per abbassarti. Schiva gli ostacoli e raggiungi il traguardo.',
    touchHelp: 'Premi SALTO/PLANA o spingi la levetta in alto per saltare. Spingila in basso per abbassarti. Schiva gli ostacoli e raggiungi il traguardo.',
  },
  catch: {
    name: 'Pioggia di roba',
    short: 'Raccatta e schiva',
    help: 'Muoviti con A/D o le frecce. Il corpo raccoglie le fette e incassa le bombe: ogni fetta lasciata cadere brucia una vita, e le vite sono tre.',
    touchHelp: 'Muovi Grisbino con la levetta. Il corpo raccoglie le fette e incassa le bombe: ogni fetta a terra brucia una vita, e le vite sono tre.',
  },
  echo: {
    name: 'Eco dei comandi',
    short: 'Memoria',
    help: 'Guarda la sequenza di frecce e salti, poi ripetila con A/D, Spazio e S. Due sequenze giuste e la porta è tua.',
    touchHelp: 'Guarda la sequenza, poi ripetila con la levetta (sinistra, destra, in basso) e con SALTO/PLANA. Due sequenze giuste e la porta è tua.',
  },
  shell: {
    name: 'Le tre casse',
    short: 'Bussolotti',
    help: 'La fetta sta sotto una cassa. Segui lo scambio con A/D per spostare la mira, poi premi Spazio o E sulla cassa giusta. Tre colpi.',
    touchHelp: 'La fetta sta sotto una cassa. Segui lo scambio con la levetta per spostare la mira, poi tocca ATTACCA sulla cassa giusta. Tre colpi.',
  },
  tug: {
    name: 'Tiro alla fune',
    short: 'Ritmo alternato',
    help: 'Tira alternando sinistra e destra: due volte lo stesso lato non contano. La CPU tira da sola, e più forte col tempo. Porta la corda dalla tua parte.',
    touchHelp: 'Tira alternando la levetta a sinistra e a destra: due volte lo stesso lato non contano. La CPU tira da sola, e più forte col tempo.',
  },
};

/** Ordine della rotazione delle porte bonus: un tipo per porta, poi si riparte. */
export const MINIGAME_TYPES = Object.keys(MINIGAMES);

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

/**
 * Pong con le bombe. La racchetta è il corpo di Grisbino: non c'è nessun tasto
 * da premere, si prende la bomba con il gatto. Il punto d'impatto decide
 * l'angolo, come in un pong vero: al centro torna dritta, sul bordo parte di
 * lato, e il movimento della racchetta aggiunge un po' di spinta.
 */
export class BombRallyGame extends BaseGame {
  constructor(tier, rng) {
    super(tier, rng);
    this.playerX = 320;
    this.cpuX = 320;
    // La larghezza è quella del gatto disegnato: una racchetta più larga della
    // sua figura vorrebbe dire incassare bombe che si vedono passare a lato.
    this.playerWidth = 56;
    this.cpuWidth = Math.max(64, 112 - this.tier * 5);
    // Fascia del corpo, dalla cima del cappello ai piedi: sono gli stessi numeri
    // del disegno in minigames.js, così la bomba che si vede respinta è quella
    // che il gatto ha davvero toccato.
    this.bodyTop = 272;
    this.feetY = 322;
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

    // La CPU para con la sua barra, come prima: la novità è solo dal lato giocatore.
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

    // Rimbalzo sul corpo: si controlla tutta la fascia dalla testa ai piedi, non
    // un istante solo, così una bomba veloce non attraversa il gatto fra due
    // fotogrammi. Nessun tasto: se il gatto è lì, la bomba torna indietro.
    if (ball.vy > 0 && ball.y + ball.r >= this.bodyTop && ball.y - ball.r <= this.feetY) {
      if (Math.abs(ball.x - this.playerX) <= this.playerWidth / 2 + ball.r) {
        const offset = clamp((ball.x - this.playerX) / (this.playerWidth / 2), -1, 1);
        const speed = Math.hypot(ball.vx, ball.vy) * 1.035;
        const angle = offset * 0.85;
        ball.y = this.bodyTop - ball.r;
        ball.vx = clamp(Math.sin(angle) * speed + direction * 55, -380, 380);
        ball.vy = -Math.abs(Math.cos(angle) * speed);
        this.rally++;
        this.score += 25;
        this.emit('slap');
      }
    }
    if (ball.vy > 0 && ball.y - ball.r > this.feetY + 20) this.point('cpu');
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

/**
 * Pioggia di roba: le fette cadono dall'alto e le raccoglie il corpo di
 * Grisbino, le bombe si schivano con lo stesso movimento. Un solo canale di
 * comando, due decisioni opposte: è il contrario del pong, dove la pallina
 * arriva da davanti e va rimandata.
 */
export class CatchGame extends BaseGame {
  constructor(tier, rng) {
    super(tier, rng);
    this.playerX = 320;
    this.playerWidth = 76;
    // Fascia del corpo: la cima della testa è a bodyTop, i piedi a feetY.
    this.bodyTop = 294;
    this.feetY = 344;
    this.lives = 3;
    this.gems = 0;
    // Fette da raccogliere. Restare fermi non basta: le fette che toccano terra
    // bruciano una vita, quindi il cesto si riempie solo inseguendo.
    this.goal = 10 + this.tier;
    this.items = [];
    this.spawnTimer = 0.55;
    this.invuln = 0;
    this.message = 'Prendi le fette, schiva le bombe.';
  }
  spawn() {
    const bomb = this.rng() < Math.min(0.55, 0.28 + this.tier * 0.05);
    this.items.push({
      type: bomb ? 'bomb' : 'gem',
      x: 60 + this.rng() * 520,
      y: -24,
      vy: (bomb ? 150 : 120) + this.tier * 16 + this.rng() * 40,
      r: bomb ? 13 : 11,
      sway: (this.rng() - 0.5) * 44,
    });
    this.spawnTimer = Math.max(0.3, (bomb ? 0.62 : 0.8) - this.tier * 0.04) + this.rng() * 0.3;
  }
  update(dt, controls) {
    if (this.done) return;
    this.time += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    const direction = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
    this.playerX = clamp(this.playerX + direction * 430 * dt, 56, 584);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) this.spawn();

    for (const item of this.items) {
      item.y += item.vy * dt;
      item.x += item.sway * dt;
      if (item.dead) continue;
      const caught = item.y + item.r >= this.bodyTop
        && item.y - item.r <= this.feetY
        && Math.abs(item.x - this.playerX) <= this.playerWidth / 2 + item.r;
      if (!caught) continue;
      item.dead = true;
      if (item.type === 'gem') {
        this.gems++;
        this.score += 25;
        this.emit('gem');
      } else if (this.invuln <= 0) {
        this.lives--;
        this.invuln = 1.1;
        this.message = 'Bomba presa!';
        this.emit('hurt');
      }
    }
    // Le fette arrivate a terra si perdono: è quello che rende il minigioco un
    // inseguimento e non un'attesa.
    const floor = this.feetY + 6;
    for (const item of this.items) {
      if (item.dead || item.type !== 'gem' || item.y - item.r < floor) continue;
      item.dead = true;
      this.lives--;
      this.invuln = 1.1;
      this.message = 'Fetta a terra!';
      this.emit('land');
    }
    this.items = this.items.filter((item) => !item.dead && item.y < 420);
    if (this.lives <= 0) { this.finish(false); return; }
    if (this.gems >= this.goal) {
      this.score += 500 + this.tier * 100;
      this.message = 'Cesto pieno!';
      this.finish(true);
    }
  }
  statusText() { return `${this.message} Fette ${this.gems}/${this.goal} · Vite ${this.lives} · Punteggio ${this.score}`; }
}

/** I quattro simboli dell'eco: sinistra, destra, salto, abbassati. */
export const ECHO_SYMBOLS = ['left', 'right', 'jump', 'duck'];

/**
 * Eco dei comandi: la porta mostra una sequenza di quattro simboli e il
 * giocatore la ripete. È l'unico minigioco in cui il nemico è la memoria e non
 * il tempo, e l'unico che non si può vincere dosando i riflessi.
 */
export class EchoGame extends BaseGame {
  constructor(tier, rng) {
    super(tier, rng);
    this.rounds = 2;
    this.round = 0;
    this.length = 3 + Math.min(2, this.tier - 1);
    this.sequence = [];
    this.index = 0;
    this.phase = 'show';
    this.showClock = 0;
    this.active = null;
    this.flash = 0;
    this.prev = { left: false, right: false, jump: false, duck: false };
    this.message = 'Guarda la sequenza.';
    this.newSequence();
  }
  newSequence() {
    this.sequence = [];
    for (let i = 0; i < this.length; i++) this.sequence.push(ECHO_SYMBOLS[Math.floor(this.rng() * ECHO_SYMBOLS.length)]);
    this.index = 0;
    this.phase = 'show';
    this.showClock = 0;
    this.active = null;
    this.flash = 0;
  }
  /** Pressioni nuove di questo fotogramma, per i quattro simboli. */
  presses(controls) {
    const pressed = [];
    for (const key of ECHO_SYMBOLS) {
      const now = Boolean(controls[key]);
      if (now && !this.prev[key]) pressed.push(key);
      this.prev[key] = now;
    }
    return pressed;
  }
  update(dt, controls) {
    if (this.done) return;
    this.time += dt;
    if (this.flash > 0) {
      this.flash -= dt;
      if (this.flash <= 0 && this.phase === 'input') this.active = null;
    }
    if (this.phase === 'show') {
      // La dimostrazione ha un suo orologio: un simbolo acceso per il 60% del
      // tempo, poi buio. I tasti premuti adesso non contano, altrimenti si
      // potrebbe «vincere» premendo a caso durante la proiezione.
      const slot = Math.max(0.34, 0.62 - this.tier * 0.04);
      this.showClock += dt;
      const slotIndex = Math.floor(this.showClock / slot);
      if (slotIndex >= this.sequence.length) {
        this.phase = 'input';
        this.active = null;
        this.message = 'Ripeti la sequenza.';
        return;
      }
      const within = this.showClock - slotIndex * slot;
      const shown = within < slot * 0.6 ? this.sequence[slotIndex] : null;
      if (shown && shown !== this.active) this.emit('hit');
      this.active = shown;
      // Le prese si registrano anche qui, ma non si giudicano: chi tiene premuto
      // un tasto durante la dimostrazione non lo vede contare appena si apre la
      // ripetizione, e chi preme a caso durante la proiezione non vince niente.
      this.presses(controls);
      return;
    }
    const pressed = this.presses(controls);
    for (const key of pressed) {
      if (key !== this.sequence[this.index]) {
        this.active = key;
        this.message = `Sbagliato: era ${this.sequence[this.index]}.`;
        this.emit('clang');
        this.finish(false);
        return;
      }
      this.index++;
      this.score += 50;
      this.active = key;
      this.flash = 0.18;
      this.emit('slap');
      if (this.index < this.sequence.length) continue;
      this.round++;
      this.score += 200 + this.tier * 50;
      if (this.round >= this.rounds) {
        this.message = 'Sequenze complete!';
        this.finish(true);
        return;
      }
      this.length += 1;
      this.message = 'Sequenza più lunga.';
      this.newSequence();
      // Le altre prese di questo fotogramma appartengono alla sequenza vecchia.
      return;
    }
  }
  statusText() {
    const phase = this.phase === 'show' ? 'Guarda' : 'Ripeti';
    return `${this.message} ${phase} ${this.index}/${this.sequence.length} · Sequenza ${Math.min(this.round + 1, this.rounds)}/${this.rounds} · Punteggio ${this.score}`;
  }
}

/**
 * Le tre casse. Il gioco non chiede riflessi: chiede di seguire lo scambio.
 * La fetta sta sotto una cassa, le casse si scambiano di posto e alla fine si
 * indica la posizione, non l'oggetto: si mira dove la cassa è finita.
 */
export class ShellGame extends BaseGame {
  constructor(tier, rng) {
    super(tier, rng);
    this.slots = [160, 320, 480];
    this.rounds = 3;
    this.round = 0;
    this.cursor = 1;
    this.phase = 'show';
    this.phaseTimer = Math.max(0.9, 1.3 - this.tier * 0.05);
    this.swap = null;
    this.queue = [];
    this.chosen = null;
    this.correct = false;
    this.message = 'La fetta è sotto una cassa.';
    this.deal();
  }
  /** Distribuisce le tre casse e nasconde la fetta sotto una scelta dal seme. */
  deal() {
    this.crates = this.slots.map((x) => ({ x, hasGem: false }));
    this.gemIndex = Math.floor(this.rng() * 3);
    this.crates[this.gemIndex].hasGem = true;
    this.queue = [];
    for (let i = 0; i < 2 + this.tier; i++) {
      const a = Math.floor(this.rng() * 3);
      let b = Math.floor(this.rng() * 3);
      if (b === a) b = (b + 1 + Math.floor(this.rng() * 2)) % 3;
      this.queue.push([a, b]);
    }
    this.swap = null;
    this.cursor = 1;
    this.chosen = null;
    // Le prese si azzerano a ogni smazzata: la mira non deve muoversi da sola
    // per un tasto rimasto premuto dalla mano precedente.
    this.prevLeft = false;
    this.prevRight = false;
  }
  /** Cassa che occupa la posizione indicata dalla mira. */
  crateAtCursor() {
    const x = this.slots[this.cursor];
    let best = this.crates[0];
    for (const crate of this.crates) if (Math.abs(crate.x - x) < Math.abs(best.x - x)) best = crate;
    return best;
  }
  update(dt, controls) {
    if (this.done) return;
    this.time += dt;
    if (this.phase === 'show') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'shuffle';
        this.message = 'Segui la cassa.';
      }
      return;
    }
    if (this.phase === 'shuffle') {
      if (!this.swap && this.queue.length) {
        const [a, b] = this.queue.shift();
        this.swap = { a, b, t: 0, dur: Math.max(0.16, 0.34 - this.tier * 0.03), from: [this.crates[a].x, this.crates[b].x] };
      }
      if (this.swap) {
        const swap = this.swap;
        swap.t = Math.min(1, swap.t + dt / swap.dur);
        const ease = swap.t < 0.5 ? 2 * swap.t * swap.t : 1 - 2 * (1 - swap.t) * (1 - swap.t);
        // Le due casse si scambiano di posto passando per archi diversi, così
        // l'occhio non le confonde: una sale, l'altra scende.
        this.crates[swap.a].x = swap.from[0] + (swap.from[1] - swap.from[0]) * ease;
        this.crates[swap.b].x = swap.from[1] + (swap.from[0] - swap.from[1]) * ease;
        this.crates[swap.a].arc = Math.sin(Math.PI * ease) * -26;
        this.crates[swap.b].arc = Math.sin(Math.PI * ease) * 26;
        if (swap.t >= 1) {
          this.crates[swap.a].x = swap.from[1];
          this.crates[swap.b].x = swap.from[0];
          this.crates[swap.a].arc = 0;
          this.crates[swap.b].arc = 0;
          this.swap = null;
        }
      } else {
        this.phase = 'pick';
        this.message = 'Dov\'è la fetta? A/D per mirare, Spazio o E per aprire.';
      }
      return;
    }
    if (this.phase === 'pick') {
      const left = Boolean(controls.left) && !this.prevLeft;
      const right = Boolean(controls.right) && !this.prevRight;
      this.prevLeft = Boolean(controls.left);
      this.prevRight = Boolean(controls.right);
      if (left) this.cursor = (this.cursor + 2) % 3;
      if (right) this.cursor = (this.cursor + 1) % 3;
      if (controls.action) {
        const crate = this.crateAtCursor();
        this.chosen = crate;
        this.correct = crate.hasGem === true;
        this.phase = 'reveal';
        this.phaseTimer = 1.1;
        if (this.correct) {
          this.round++;
          this.score += 250 + this.tier * 50;
          this.message = 'Fetta trovata!';
          this.emit('gem');
        } else {
          this.message = 'Cassa vuota.';
          this.emit('clang');
        }
      }
      return;
    }
    if (this.phase === 'reveal') {
      this.phaseTimer -= dt;
      if (this.phaseTimer > 0) return;
      if (!this.correct) { this.finish(false); return; }
      if (this.round >= this.rounds) { this.score += 400; this.finish(true); return; }
      this.phase = 'show';
      this.phaseTimer = Math.max(0.9, 1.3 - this.tier * 0.05);
      this.message = 'Ancora: la fetta è sotto una cassa.';
      this.deal();
    }
  }
  statusText() { return `${this.message} Casse ${this.round}/${this.rounds} · Punteggio ${this.score}`; }
}

/**
 * Tiro alla fune: si tira alternando sinistra e destra. Due volte lo stesso
 * lato non contano, quindi non si vince premendo a caso, ma tenendo un ritmo.
 * La CPU tira di continuo, e con il passare dei secondi tira più forte: la
 * corda scivola indietro anche mentre si cerca il ritmo giusto.
 */
export class TugGame extends BaseGame {
  constructor(tier, rng) {
    super(tier, rng);
    this.marker = 0;
    this.last = null;
    this.prev = { left: false, right: false };
    this.pulls = 0;
    this.cpuBase = 0.14 + this.tier * 0.035;
    this.message = 'Tira alternando sinistra e destra.';
  }
  update(dt, controls) {
    if (this.done) return;
    this.time += dt;
    const now = { left: Boolean(controls.left), right: Boolean(controls.right) };
    const freshLeft = now.left && !this.prev.left;
    const freshRight = now.right && !this.prev.right;
    // Uno strattone per fotogramma: con due tasti insieme vale il lato opposto
    // all'ultimo, così premere entrambi non raddoppia la forza.
    const side = freshLeft && freshRight
      ? (this.last === 'left' ? 'right' : 'left')
      : freshLeft ? 'left' : freshRight ? 'right' : null;
    this.prev = now;
    if (side && side !== this.last) {
      this.last = side;
      this.pulls++;
      this.marker = clamp(this.marker + 0.09, -1, 1);
      this.score += 20;
      this.emit('slap');
    }
    const fatigue = 1 + Math.min(0.8, this.time * 0.035);
    this.marker = clamp(this.marker - this.cpuBase * fatigue * dt, -1, 1);
    if (this.marker >= 0.9) { this.score += 500 + this.tier * 100; this.finish(true); return; }
    if (this.marker <= -0.9) { this.message = 'La CPU ha vinto il tiro.'; this.finish(false); }
  }
  statusText() { return `${this.message} Corda ${Math.round((this.marker + 1) * 50)}% · Strattoni ${this.pulls} · Punteggio ${this.score}`; }
}

const BUILDERS = {
  quick: (tier, rng) => new QuickDrawGame(tier, rng),
  bomb: (tier, rng) => new BombRallyGame(tier, rng),
  air: (tier, rng) => new AirGrindGame(tier, rng),
  catch: (tier, rng) => new CatchGame(tier, rng),
  echo: (tier, rng) => new EchoGame(tier, rng),
  shell: (tier, rng) => new ShellGame(tier, rng),
  tug: (tier, rng) => new TugGame(tier, rng),
};

export function createMinigame(type, tier = 1, seed = 1) {
  const rng = mulberry32((seed >>> 0) || 1);
  const build = BUILDERS[type];
  if (!build) throw new Error(`Minigioco sconosciuto: ${type}`);
  return build(tier, rng);
}
