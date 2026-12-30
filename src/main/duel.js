// Schermata: Duello Mandello. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
//
// Il duello è un ring con due persone (o una persona e la CPU), ognuna con la
// sua squadra. Le regole stanno in src/duel.js, i comandi in src/duel-input.js,
// la CPU in src/duel-cpu.js, il combattente in src/duel-fighter.js. Qui c'è la
// regia: mondi, camere, morte, sostituzioni, schermo diviso, schermata finale.

import * as THREE from 'three';
import { ThirdPersonCamera, fieldOfViewFor, followDistanceFor } from '../camera.js';
import { reticlePoint } from '../reticle.js';
import { World } from '../world.js';
import { touchDevice } from '../device.js';
import { CpuPad } from '../duel-cpu.js';
import { DuelPad, connectedPads } from '../duel-input.js';
import { DuelFighter } from '../duel-fighter.js';
import {
  CINEMA_BEAT_SECONDS, CINEMA_VS_SECONDS, DUEL_SPAWN_GAP, ENTRY_SECONDS,
  duelArenaDef, duelArenaIsRing, duelIntroScript, duelSlotState, duelSplit,
  duelTeamSquad, duelUsesSplit, duelWinScript, outOfRing,
} from '../duel.js';

/** Altezza del rig quando la schermata della camera non l'ha ancora detto. */
const CAM_HEIGHT = 2.7;

export function createDuelScreen(api) {
  const { audio, fx, g, hemi, progress, retro, scene, sun, ui, playerLight } = api;

  let run = null;

  /* ---------- pannello ---------- */

  function open() {
    g.state = 'duel';
    if (run) cleanup();
    ui.show(ui.menu, false); ui.show(ui.home, false);
    ui.openDuel(progress, {
      pads: connectedPads(),
      onStart: (config) => start(config),
      onClose: () => api.closePanel(),
      onHome: () => { cleanup(); api.showHome(); },
      onResume: () => setPaused(false),
      onQuit: () => quit(),
      onReplay: () => replay(),
      onTeams: () => backToPanel(),
    });
  }

  /**
   * Il mondo del duello, così com'è: per una tappa è la sua mappa boss (quella
   * della tappa 5 di zona), per il torneo è il ring del torneo. Nessun campo
   * riscritto, nessun ring aggiunto dove non c'è, nessuna regola forzata: si
   * combatte sul campo che si conosce, e chi entra in squadra sa dove finisce.
   */
  function arenaDef(index) { return duelArenaDef(index); }
  const isRing = (index) => duelArenaIsRing(index);

  function cardFor(config, name) {
    const cards = Array.isArray(config.cards) ? config.cards : [];
    return cards.find((card) => card?.name === name) || { name, title: name, color: 0x888888, boss: null };
  }

  /* ---------- avvio ---------- */

  function start(config) {
    if (!config?.teams?.a?.length || !config?.teams?.b?.length) { open(); return false; }
    if (!scene || !retro) { ui.toast('WebGL non disponibile: il duello non può partire.', 3200); return false; }
    // Rivincita: i combattenti del duello precedente non sono in g.player né in
    // g.enemies, quindi clearLevel non li vede. Si smontano qui, o restano in
    // scena come fantasmi.
    if (run) {
      for (const side of [run.sides.a, run.sides.b]) { side.fighter?.dispose?.(); side.fighter = null; }
      run.pads?.a?.clear?.(); run.pads?.b?.clear?.();
      run = null;
    }
    api.clearLevel();
    ui.closeDuel(); ui.hideDuelResult(); ui.hideDuelCinema(); ui.hideDuelBanner();
    ui.show(ui.hud, false); ui.show(api.hint, false); ui.show(ui.pause, false); ui.show(ui.done, false);
    g.mode = 'duel'; g.state = 'duel-fight'; g.levelIndex = -1;
    const def = arenaDef(config.arena);
    const tournament = isRing(config.arena);
    scene.background = api.skyTexture(def.sky[0], def.sky[1]);
    const mood = def.atmosphere || {};
    scene.fog = new THREE.Fog(def.fog, mood.fogNear ?? 36, mood.fogFar ?? 130);
    // Le stesse luci della tappa in storia: il campo deve essere quello, non una
    // sua versione più chiara costruita per il ring.
    hemi.color.setHex(mood.hemi ?? 0xffffff); hemi.intensity = 0.75;
    sun.intensity = 1.15; playerLight.intensity = 0;
    g.world = new World(scene, def, { lowPower: touchDevice });
    const arena = g.world.arena || { x: 0, y: 0, z: 0 };
    const gap = DUEL_SPAWN_GAP / 2;
    const spawns = {
      a: new THREE.Vector3(arena.x - gap, (arena.y || 0) + 0.06, arena.z),
      b: new THREE.Vector3(arena.x + gap, (arena.y || 0) + 0.06, arena.z),
    };
    const pads = Math.max(0, Math.min(2, Math.floor(Number(config.pads) || connectedPads())));
    run = {
      config, def, arena, tournament,
      pads: {
        a: new DuelPad({ board: 'p1', index: pads >= 1 ? 0 : null, name: 'P1' }),
        b: config.mode === 'cpu'
          ? new CpuPad(config.difficulty)
          : new DuelPad({ board: 'p2', index: pads >= 2 ? 1 : null, name: 'P2' }),
      },
      sides: {
        a: { side: 'a', team: duelTeamSquad(config.teams.a), queue: duelTeamSquad(config.teams.a).slice(1), alive: true, fighter: null },
        b: { side: 'b', team: duelTeamSquad(config.teams.b), queue: duelTeamSquad(config.teams.b).slice(1), alive: true, fighter: null },
      },
      // Le stesse telecamere del gioco: il rig dei livelli ci scrive dentro, e
      // il campo visivo lo decide l'aspetto del riquadro, come in partita.
      camA: new THREE.PerspectiveCamera(fieldOfViewFor(1), 1, 0.1, 300),
      camB: new THREE.PerspectiveCamera(fieldOfViewFor(1), 1, 0.1, 300),
      rigA: null,
      rigB: null,
      stage: 'cinema', dt: 0, entryT: 0, pending: null, overT: 0, winner: null, paused: false,
      opening: { t: 0, index: 0, script: duelIntroScript({ a: { team: config.teams.a, name: config.teams.a[0] }, b: { team: config.teams.b, name: config.teams.b[0] } }) },
    };
    spawns.a.y = arena.y + 0.06; spawns.b.y = arena.y + 0.06;
    run.sides.a.fighter = makeFighter('a', run.sides.a.team[0], spawns.a);
    run.sides.b.fighter = makeFighter('b', run.sides.b.team[0], spawns.b);
    run.rigA = new ThirdPersonCamera(run.camA, { height: cameraHeight() });
    run.rigB = new ThirdPersonCamera(run.camB, { height: cameraHeight() });
    placeCameras(1, true);
    ui.duelHud(hudState());
    ui.showDuelCinema({ a: run.sides.a.team[0], b: run.sides.b.team[0], text: run.opening.script.beats[0]?.text || '' });
    if (def.music) api.startMusic(def.music);
    return true;
  }

  function makeFighter(side, name, spot) {
    const card = cardFor(run.config, name);
    return new DuelFighter({
      world: g.world, scene, card, spawn: spot.clone(),
      api: { audio, fx, onHurt: () => ui.shake(0.18) },
    });
  }

  /* ---------- regia d'apertura ---------- */

  function advanceCinema(dt) {
    const reel = run.opening;
    reel.t += dt;
    const beats = reel.script.beats;
    const beatTime = CINEMA_BEAT_SECONDS;
    const beat = Math.min(beats.length - 1, Math.floor(reel.t / beatTime));
    if (reel.index !== beat && reel.t < beats.length * beatTime) {
      reel.index = beat;
      ui.showDuelCinema({ a: run.sides.a.team[0], b: run.sides.b.team[0], text: beats[beat]?.text || '' });
      audio.sfx?.('blip');
    }
    if (reel.t >= beats.length * beatTime && !reel.vs) {
      reel.vs = true;
      ui.showDuelCinema({ a: run.sides.a.team[0], b: run.sides.b.team[0], text: '', vs: true });
      audio.sfx?.('clang');
    }
    if (reel.t >= beats.length * beatTime + CINEMA_VS_SECONDS || reel.skipped) {
      ui.hideDuelCinema();
      run.stage = 'fight';
      ui.showDuelBanner('Al via!', 1200);
    }
  }

  function skipCinema() {
    if (run?.stage === 'cinema') { ui.hideDuelCinema(); run.stage = 'fight'; }
  }

  /* ---------- lotta ---------- */

  function hudState() {
    const sideState = (side) => {
      const fighter = side.fighter;
      return {
        name: fighter?.name || (side.team[side.team.length - 1] || ''),
        ratio: fighter ? fighter.healthRatio() : 0,
        slots: side.team.map((name) => ({ name, state: fighter && fighter.name === name ? (fighter.dead ? 'out' : 'active') : duelSlotState(side, name) })),
      };
    };
    return { a: sideState(run.sides.a), b: sideState(run.sides.b) };
  }

  function alive(side) {
    return Boolean(side?.fighter && !side.fighter.dead) || (Array.isArray(side?.queue) && side.queue.length > 0);
  }

  function update(dt) {
    if (!run || g.state !== 'duel-fight') return;
    run.dt = dt;
    // Gli effetti del colpo (l'arco dell'arma, le scintille) vivono in `Fx`,
    // che si consuma nel passo del gioco. Il duello non passa da lì: senza
    // questa riga ogni fendente resta appeso al ring per sempre.
    fx?.update?.(Math.max(0, Number(dt) || 0));
    if (run.paused) return;
    // Il mondo gira in ogni fase, non solo in lotta: la folla, il meteo e le
    // piattaforme mobili si fermavano durante la presentazione, l'ingresso del
    // sostituto e la scena finale, cioè proprio quando la camera le inquadra.
    // Gira senza il giocatore della storia (`null`): la trappola per topi e
    // l'isola che cede leggono `g.player`, e qui il giocatore è un altro.
    // Nessun fantasma che le scatta al posto di chi combatte.
    g.world?.update?.(dt, null);
    const pads = globalThis.navigator?.getGamepads?.() || [];
    for (const pad of [run.pads.a, run.pads.b]) if (typeof pad.poll === 'function') pad.poll(pads);
    if (run.stage === 'cinema') { advanceCinema(dt); placeCameras(dt); return; }
    if (run.stage === 'over') {
      run.overT = Math.max(0, run.overT - dt);
      placeCameras(dt);
      if (run.overT === 0 && !run.resultShown) { run.resultShown = true; showResult(); }
      return;
    }
    if (run.stage === 'entry') {
      run.entryT = Math.max(0, run.entryT - dt);
      placeCameras(dt);
      if (run.entryT === 0) finishEntry();
      return;
    }
    // Lotta.
    const a = run.sides.a, b = run.sides.b;
    for (const [side, foe] of [[a, b], [b, a]]) {
      const fighter = side.fighter;
      if (!fighter || fighter.dead) continue;
      const pad = run.pads[side.side];
      if (run.paused) continue;
      if (typeof pad.think === 'function') {
        // La CPU riceve anche l'imbardata della sua camera: i suoi comandi sono
        // in coordinate di camera, come quelli di chi tiene la tastiera.
        pad.think(dt, { pos: fighter.pos, reach: fighter.reach(), yaw: fighter.yawTo(foe.fighter) }, foe.fighter ? { pos: foe.fighter.pos, dead: foe.fighter.dead } : null);
      }
      const events = fighter.update(dt, pad, foe.fighter, {});
      if (events.slap) audio.sfx?.('slap');
      pad.endFrame?.();
      // Nel torneo uscire dalle corde costa il posto; nelle tappe no, si torna
      // sul campo e si continua: la regola è del torneo, non del duello.
      if (run.tournament && (events.fell || outOfRing(run.arena, fighter.pos))) {
        ringOut(side);
        if (run.stage !== 'fight') return;
      }
    }
    // Corpi a terra: tre secondi, poi il posto si libera.
    for (const side of [a, b]) {
      const fighter = side.fighter;
      if (!fighter?.dead) continue;
      if (fighter.tickCorpse(dt)) lost(side);
      if (run.stage !== 'fight') return;
    }
    placeCameras(dt);
    ui.duelHud(hudState());
  }

  /**
   * Uscita dal ring del torneo: chi mette un piede fuori dalle corde perde il
   * posto come se avesse la barra vuota, e il sostituto entra in pedana, non
   * fuori. Vale solo nel torneo.
   */
  function ringOut(side) {
    const fallen = side.fighter;
    if (!fallen) return;
    ui.showDuelBanner('Fuori dal ring!', 1400);
    audio.sfx?.('clang');
    const half = Math.max(3, (Number(run.arena.w) || 24) / 2 - 2);
    const clamp = (value, center) => Math.min(Math.max(value, center - half), center + half);
    const spot = new THREE.Vector3(
      clamp(fallen.pos.x, run.arena.x),
      (Number(run.arena.y) || 0) + 0.06,
      clamp(fallen.pos.z, run.arena.z),
    );
    lost(side, spot);
  }

  /** Il corpo è sparito: o entra il sostituto, o il lato è fuori. */
  function lost(side, entrySpot = null) {
    const fallen = side.fighter;
    const spot = entrySpot || (fallen ? fallen.handoverSpot((Number(run.arena.y) || 0) + 0.06) : new THREE.Vector3());
    fallen?.dispose();
    side.fighter = null;
    const next = side.queue.shift();
    if (next) {
      run.pending = { side, name: next, spot };
      run.stage = 'entry'; run.entryT = ENTRY_SECONDS;
      ui.showDuelBanner(`Entra ${next}`, Math.round(ENTRY_SECONDS * 1000));
      audio.sfx?.('jump');
      return;
    }
    side.alive = false;
    const other = side.side === 'a' ? run.sides.b : run.sides.a;
    if (!alive(other)) { draw(); return; }
    finish(other, side);
  }

  function finishEntry() {
    const pending = run.pending;
    run.pending = null;
    if (!pending) { run.stage = 'fight'; return; }
    const side = pending.side;
    side.fighter = makeFighter(side.side, pending.name, pending.spot);
    side.fighter.player.invuln = 1;
    run.stage = 'fight';
    // Il sostituto entra in un punto nuovo: la camera riparte da lì, senza
    // attraversare il ring a volo.
    placeCameras(0, true);
    ui.duelHud(hudState());
  }

  /** Il vincitore: la sua frase, poi la schermata con le tre uscite. */
  function finish(winner, loser) {
    run.stage = 'over'; run.overT = 2.6; run.winner = winner.side;
    const script = duelWinScript({ name: winner.fighter?.name || winner.team[0], team: winner.team });
    run.winScript = script;
    ui.showDuelCinema({ a: script.name, b: loser.team.join(' · '), text: script.text });
    audio.sfx?.('clang');
    ui.duelHud(hudState());
  }

  function draw() {
    run.stage = 'over'; run.overT = 2.2; run.winner = null; run.draw = true;
    run.winScript = { name: 'Pareggio', team: [], text: 'Sono caduti tutti, uno dopo l’altro. Stanotte il campo non ha un padrone.' };
    ui.showDuelCinema({ a: run.sides.a.team.join(' · '), b: run.sides.b.team.join(' · '), text: run.winScript.text });
  }

  function showResult() {
    ui.hideDuelCinema();
    const winner = run.winner;
    const script = run.winScript || { name: '', team: [], text: '' };
    if (!winner) {
      ui.showDuelResult({ title: 'Pareggio', name: '', text: script.text, team: [] });
      return;
    }
    ui.showDuelResult({
      title: winner === 'a' ? 'Vince la squadra 1' : (run.config.mode === 'cpu' ? 'Vince la CPU' : 'Vince la squadra 2'),
      name: script.name,
      text: script.text,
      team: script.team,
    });
  }

  /* ---------- camere e disegno ---------- */

  /** L'altezza del rig: quella della schermata della camera, o il valore di sempre. */
  function cameraHeight() {
    const value = Number(api.cameraHeight);
    return Number.isFinite(value) && value > 0 ? value : CAM_HEIGHT;
  }

  /** La camera agganciata dei livelli, se il giocatore l'ha scelta. */
  function stickyCamera() {
    return api.cameraSticky?.on === true;
  }

  /**
   * L'aspetto di ogni riquadro: in PvP ognuno ha il suo mezzo schermo, in PvE è
   * la finestra intera. Serve al campo visivo e alla distanza, che sui riquadri
   * stretti si allargano come sul telefono.
   */
  function viewAspects() {
    if (duelUsesSplit(run?.config?.mode)) {
      const halves = duelSplit(innerWidth, innerHeight);
      return { a: halves.left.aspect, b: halves.right.aspect };
    }
    const aspect = Math.max(0.1, innerWidth / Math.max(1, innerHeight));
    return { a: aspect, b: aspect };
  }

  function rigFor(side) {
    return side === 'a' ? run.rigA : run.rigB;
  }

  /**
   * Le camere del duello sono quelle dei livelli, non una loro imitazione: il
   * rig è `ThirdPersonCamera`, la distanza e il campo visivo arrivano dalle
   * stesse funzioni di `src/camera.js`, l'altezza e l'inclinazione sono quelle
   * del gioco, e lo sguardo cade sul personaggio come in partita. Quello che
   * cambia è solo il motivo per cui la camera si sposta: qui è il combattente
   * che gira, e non il mouse.
   */
  function placeCameras(dt, instant = false) {
    if (!run) return;
    const aspects = viewAspects();
    const a = run.sides.a.fighter, b = run.sides.b.fighter;
    const follow = (side, self, foe) => {
      if (!self) return;
      const camera = side === 'a' ? run.camA : run.camB;
      const rig = rigFor(side);
      if (!rig) return;
      const aspect = aspects[side];
      rig.options.distance = followDistanceFor(aspect);
      rig.options.height = cameraHeight();
      camera.up?.set?.(0, 1, 0);
      // Senza avversario (scena del vincitore) la camera gira davanti al
      // personaggio: un primo piano, non l'ultima inquadratura di lotta.
      if (!foe) {
        const look = self.player.facing + 0.55;
        const wanted = new THREE.Vector3(
          self.pos.x + Math.sin(look) * 4.2,
          self.pos.y + 2.05,
          self.pos.z + Math.cos(look) * 4.2,
        );
        const k = instant ? 1 : Math.min(1, Math.max(0, run.dt || 0.016) * 5);
        camera.position.lerp(wanted, k);
        camera.lookAt(self.pos.x, self.pos.y + 1.05, self.pos.z);
        return;
      }
      // L'imbardata della camera è quella del combattente: guarda sempre
      // l'avversario, quindi il rig si mette alle sue spalle e inquadra quello
      // che lui ha davanti, con la stessa geometria di un livello.
      const heading = Number(self.player.facing) || 0;
      if (instant) rig.reset(self.pos, heading, stickyCamera());
      else rig.update(self.pos, heading, { x: 0, y: 0 }, Math.max(0, Number(dt) || 0), { yaw: 0, pitch: 0 }, false, false, stickyCamera());
    };
    if (run.stage === 'cinema') {
      follow('a', a, b);
      follow('b', b, a);
      return;
    }
    if (run.stage === 'over' && run.winner) {
      const winnerSide = run.sides[run.winner];
      follow(run.winner, winnerSide.fighter, null);
      follow(run.winner === 'a' ? 'b' : 'a', winnerSide.fighter, null);
      return;
    }
    follow('a', a, b);
    follow('b', b, a);
  }

  /**
   * Il mirino del duello: il punto davanti a chi gioca e la camera che l'ha
   * disegnato. È lo stesso `reticlePoint` dei livelli, quindi la croce cade
   * dove cade in partita. In PvP non c'è: il mirino è un nodo solo e i riquadri
   * sono due.
   */
  function reticleFor() {
    if (!run || g.state !== 'duel-fight') return null;
    // Presentazione e ingresso non sono momenti di lotta: la croce comparirebbe
    // sopra la scena d'apertura.
    if (run.stage !== 'fight' || run.paused) return null;
    if (duelUsesSplit(run.config.mode)) return null;
    const self = run.sides.a.fighter;
    if (!self || self.dead) return null;
    const point = reticlePoint(self.player);
    if (!point) return null;
    return { point, camera: run.camA };
  }

  /**
   * Disegno. In PvP due colonne, una camera per giocatore; in PvE una camera
   * sola a tutto schermo, quella di chi gioca, come in partita: la CPU non ha
   * un occhio da servire.
   */
  function paint(targetScene, camera, options = {}) {
    if (g.state !== 'duel-fight' || !run) return false;
    const aspects = viewAspects();
    if (!duelUsesSplit(run.config.mode)) {
      const solo = run.camA;
      solo.fov = fieldOfViewFor(aspects.a);
      solo.aspect = aspects.a;
      solo.updateProjectionMatrix?.();
      retro.render(targetScene, solo, options);
      return true;
    }
    const halves = duelSplit(innerWidth, innerHeight);
    run.camA.fov = fieldOfViewFor(halves.left.aspect); run.camB.fov = fieldOfViewFor(halves.right.aspect);
    run.camA.aspect = halves.left.aspect; run.camB.aspect = halves.right.aspect;
    run.camA.updateProjectionMatrix?.(); run.camB.updateProjectionMatrix?.();
    retro.renderSplit(targetScene, [run.camA, run.camB], options);
    return true;
  }

  /* ---------- pausa, rivincita, uscita ---------- */

  function setPaused(on) {
    if (!run) return false;
    run.paused = Boolean(on);
    ui.showDuelPause(run.paused);
    if (run.paused) { run.pads.a.clear?.(); run.pads.b.clear?.(); }
    return run.paused;
  }

  function replay() {
    if (!run) return false;
    const config = run.config;
    ui.hideDuelResult(); ui.hideDuelCinema();
    return start(config);
  }

  function backToPanel() {
    if (run) cleanup();
    open();
    return true;
  }

  function quit() {
    cleanup();
    api.toMenu();
  }

  function cleanup() {
    if (run) {
      for (const side of [run.sides.a, run.sides.b]) {
        side.fighter?.dispose?.();
        side.fighter = null;
      }
      run.pads?.a?.clear?.(); run.pads?.b?.clear?.();
      run = null;
    }
    // Gli archi e le scintille dei colpi sono meshes nella scena: uscendo
    // resterebbero appesi al campo che si smonta.
    fx?.clear?.();
    // Il mondo del duello non deve restare dietro il menu: si smonta qui.
    if (g.world) { g.world.dispose?.(); g.world = null; }
    ui.hideDuelHud(); ui.hideDuelResult(); ui.hideDuelCinema(); ui.hideDuelBanner(); ui.showDuelPause(false);
    if (g.mode === 'duel') { g.mode = 'campaign'; g.state = 'menu'; }
    api.plates?.clear?.();
  }

  /* ---------- fili della pagina ---------- */

  addEventListener('keydown', (event) => {
    if (g.state === 'duel') {
      if (event.code === 'Escape' && !event.repeat) { event.preventDefault(); api.closePanel(); }
      return;
    }
    if (g.state !== 'duel-fight') return;
    if (event.code === 'Escape' && !event.repeat) { event.preventDefault(); setPaused(!run?.paused); return; }
    if (run?.stage === 'cinema' && (event.code === 'Space' || event.code === 'Enter') && !event.repeat) { event.preventDefault(); skipCinema(); return; }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (run?.paused) return;
    run?.pads?.a?.press?.(event.code);
    run?.pads?.b?.press?.(event.code);
  });
  addEventListener('keyup', (event) => {
    if (g.state !== 'duel-fight') return;
    run?.pads?.a?.release?.(event.code);
    run?.pads?.b?.release?.(event.code);
  });
  addEventListener('blur', () => {
    if (g.state === 'duel-fight' && run && run.stage === 'fight') setPaused(true);
  });

  // I nomi escono prefissati: su `api` convivono le schermate di tutto il
  // gioco, e «open» o «start» da soli non direbbero di chi sono.
  const duelOpen = open, duelStart = start, duelUpdate = update, duelPaint = paint;
  return { duelCleanup: cleanup, duelOpen, duelPaint, reticleFor, duelStart, duelUpdate };
}
