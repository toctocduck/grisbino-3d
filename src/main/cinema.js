// Schermata: Regia. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { cutsceneFor } from '../cutscenes.js';
import { versusScript } from '../versus.js';
import { cinemaScript, createCinemaRunner } from '../cinema.js';

export function createCinemaScreen(api) {
  const { camera, g, hint, input, scene, ui } = api;
/* ---------- regia dell'apertura: racconto, personaggi, VS ---------- */
const seenCutscenes = new Set();
const seenVersus = new Set();

/** Punto medio dell'area giocabile: è lì che guarda la ripresa aerea. */
function mapCenter() {
  const points = [];
  for (const point of g.world?.path || []) points.push(point);
  for (const friend of g.friends || []) points.push(friend.pos);
  for (const boss of g.bosses || []) points.push(boss.pos);
  if (!points.length) return { pos: { x: 0, y: 0, z: 0 }, facing: 0 };
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, sumY = 0;
  for (const point of points) {
    minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x);
    minZ = Math.min(minZ, point.z); maxZ = Math.max(maxZ, point.z);
    sumY += point.y;
  }
  return {
    pos: { x: (minX + maxX) / 2, y: sumY / points.length, z: (minZ + maxZ) / 2 },
    facing: 0,
    // Ampiezza della mappa: la ripresa aerea si allarga se serve.
    spread: Math.max(maxX - minX, maxZ - minZ),
  };
}

/**
 * Prepara la regia usando i modelli già in scena: Grisbino alla partenza,
 * l'amico in gabbia e il boss nell'arena. Nessun duplicato, quindi quello che
 * si vede nel filmato è esattamente quello che si combatte dopo.
 * Il racconto e il versus non sono più due schermate: sono due parti della
 * stessa timeline, quindi non possono sovrapporsi.
 */
function startCinema(def, onDone) {
  const cut = seenCutscenes.has(def.id) ? null : cutsceneFor(def);
  const boss = g.bosses?.find((entry) => !entry.dead) || g.bosses?.[0] || null;
  const friend = g.friends?.find((entry) => !entry.freed) || g.friends?.[0] || null;
  const versus = seenVersus.has(def.id) ? null : versusScript(def);
  const script = cinemaScript(def, { cut, versus: friend && boss ? versus : null });
  if (!script || !g.player) { onDone?.(); return false; }
  if (cut) seenCutscenes.add(def.id);
  if (versus && friend && boss) seenVersus.add(def.id);
  const point = (entity) => ({ x: entity.pos.x, y: entity.pos.y, z: entity.pos.z });
  const lookAtPlayer = (entity) => Math.atan2(g.player.p.x - entity.pos.x, g.player.p.z - entity.pos.z);
  const hero = { pos: { x: g.player.p.x, y: g.player.p.y, z: g.player.p.z }, facing: g.player.facing };
  const friendTarget = friend ? { pos: point(friend), facing: lookAtPlayer(friend) } : hero;
  const bossTarget = boss ? { pos: point(boss), facing: lookAtPlayer(boss) } : hero;
  const wide = {
    pos: {
      x: (hero.pos.x + bossTarget.pos.x) / 2,
      y: Math.max(hero.pos.y, bossTarget.pos.y) + 0.8,
      z: (hero.pos.z + bossTarget.pos.z) / 2,
    },
    facing: hero.facing,
  };
  const targets = {
    hero,
    friend: friendTarget,
    boss: bossTarget,
    wide,
    vs: wide,
    aerial: mapCenter(),
    sweep: friendTarget,
  };
  // La nebbia dei livelli è tarata per la visuale bassa: dall'alto taglierebbe
  // via mezza mappa, quindi durante l'aereo si allarga e dopo torna com'era.
  // La nebbia del livello vive in `g.worldFog` e la scena la mostra solo nelle
  // viste 3D: qui si prende quella, non `scene.fog`, che in una vista tecnica è
  // staccata dalla scena.
  const levelFog = g.worldFog || scene.fog;
  const fog = levelFog ? { near: levelFog.near, far: levelFog.far } : null;
  const runner = createCinemaRunner({ script, targets, camera, ui, onDone: () => finishCinema() });
  api.cinema = { script, onDone, targets, runner, fog };
  g.state = 'cinema'; input.reset();
  document.exitPointerLock?.();
  ui.show(hint, false); ui.show(ui.hud, false); ui.setBoss(null);
  ui.renderCinema(script, { onNext: () => advanceCinema(), onSkip: () => finishCinema() });
  ui.show(ui.cinema, true);
  api.cinema.runner.update(0);
  return true;
}

/** Chiude la regia, riporta la camera dietro Grisbino e fa partire il livello. */
function finishCinema() {
  if (!api.cinema) return;
  const onDone = api.cinema.onDone;
  const fog = api.cinema.fog;
  api.cinema = null;
  ui.closeCinema(); ui.show(ui.cinema, false);
  const levelFog = g.worldFog || scene.fog;
  if (levelFog && fog) { levelFog.near = fog.near; levelFog.far = fog.far; }
  // Il tasto che ha saltato il filmato non deve far saltare anche Grisbino.
  input.reset();
  // Comandi a schermo e suggerimento erano stati spenti per il filmato: tornano
  // con il gioco, altrimenti sul telefono si resta senza pulsanti.
  ui.show(ui.hud, true); ui.show(hint, true);
  // Camera di nuovo dietro Grisbino: la regia finisce dove comincia il gioco.
  if (g.player) api.resetCameraBehind();
  onDone?.();
}

/** Personaggi vivi sotto la regia: Grisbino respira, gli altri fanno il giro. */
function animateCinemaCast(dt) {
  g.player?.idle?.(dt);
  const seen = new Set();
  for (const enemy of g.enemies || []) {
    if (enemy.dead) continue;
    seen.add(enemy);
    if (enemy.patrol) enemy.patrol(dt, g); else enemy.update(dt, g);
  }
  for (const boss of g.bosses || []) {
    if (boss.dead || seen.has(boss)) continue;
    if (boss.patrol) boss.patrol(dt, g); else boss.update(dt, g);
  }
  for (const friend of g.friends || []) friend.update(dt, g);
}

/** Un fotogramma della regia: camera, testo, nebbia e comparse. */
function updateCinema(dt) {
  const active = api.cinema;
  if (!active) return;
  const frame = active.runner.update(dt);
  // L'ultimo fotogramma chiude la regia e fa partire il livello: da qui in poi
  // il mondo si muove con le sue regole, non con quelle del filmato.
  if (api.cinema !== active) return;
  animateCinemaCast(dt);
  const levelFog = g.worldFog || scene.fog;
  if (levelFog && active.fog) {
    const aerial = frame?.shot === 'aerial';
    levelFog.near = aerial ? Math.max(active.fog.near, 45) : active.fog.near;
    levelFog.far = aerial ? Math.max(active.fog.far, 220) : active.fog.far;
  }
}

/** Spazio/Invio: si passa alla riga dopo senza aspettare il tempo di lettura. */
function advanceCinema() {
  api.cinema?.runner?.advance();
}
  return { advanceCinema, animateCinemaCast, finishCinema, mapCenter, seenCutscenes, seenVersus, startCinema, updateCinema };
}
