import * as THREE from 'three';
import { Input } from './input.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { LEVELS } from './levels.js';
import { Fx, Gem, populate } from './entities.js';
import { mulberry32, clamp } from './util.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
const hemi = new THREE.HemisphereLight(0xffffff, 0x6a5a4a, 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 140 });
scene.add(sun); scene.add(sun.target);

const input = new Input(canvas), audio = new Sound(), ui = new UI(), fx = new Fx(scene);

const SAVE = 'grisbino3d:v1';
const loadSave = () => { try { return { best: {}, friends: [], ...JSON.parse(localStorage.getItem(SAVE) || '{}') }; } catch { return { best: {}, friends: [] }; } };
const progress = loadSave();
const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(progress)); } catch { /* storage non disponibile */ } };

const g = {
  scene, ui, audio, fx, input, state: 'menu', levelIndex: 0, world: null, player: null,
  gems: [], crates: [], enemies: [], friends: [], checkpoints: [], springs: [], decor: [], portal: null, boss: null,
  gemCount: 0, gemTotal: 0, kills: 0, time: 0, hints: new Set(), freedNow: 0, bossDone: false,
  collectGem(gem) { g.gemCount += gem.value; audio.sfx('gem'); },
  hintOnce(t) { if (!g.hints.has(t)) { g.hints.add(t); ui.toast(t); } },
  onFriendFreed(f) {
    g.freedNow++; if (!progress.friends.includes(f.def.name)) progress.friends.push(f.def.name); persist();
    ui.dialog(f.def.title, f.def.line); ui.toast(`${f.def.name} è libero!`);
    for (let i = 0; i < 6; i++) g.gems.push(new Gem(g, f.pos.clone().setY(f.pos.y + 1.5), 5, true));
  },
  onBossDefeated() {
    g.bossDone = true; ui.setBoss(null); audio.sfx('win'); g.portal.show();
    ui.toast('Portale aperto! Entraci per concludere il livello.', 4000);
  },
  complete() {
    if (g.state !== 'play') return; g.state = 'complete'; audio.sfx('win'); audio.stopMusic(); document.exitPointerLock?.();
    const def = LEVELS[g.levelIndex];
    const prev = progress.best[def.id] || { gems: 0, friends: 0 };
    progress.best[def.id] = { gems: Math.max(prev.gems, g.gemCount), friends: Math.max(prev.friends, g.freedNow), done: true }; persist();
    const s = Math.floor(g.time), t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const next = g.levelIndex + 1 < LEVELS.length && !(LEVELS[g.levelIndex + 1].requires > progress.friends.length);
    ui.renderComplete({ name: def.name, gems: g.gemCount, gemTotal: g.gemTotal, friends: g.freedNow, friendsTotal: def.friends.length, time: t }, next, () => { ui.show(ui.done, false); startLevel(g.levelIndex + 1); }, () => { ui.show(ui.done, false); toMenu(); });
    ui.show(ui.done, true);
  },
};

let cam = { yaw: 0, pitch: 0.45, dist: 8.5, pos: new THREE.Vector3(), look: new THREE.Vector3() };

function clearLevel() {
  for (const k of ['gems', 'crates', 'enemies', 'friends', 'checkpoints', 'springs']) { g[k].forEach((e) => e.dispose?.(g)); g[k] = []; }
  g.decor.forEach((o) => scene.remove(o)); g.decor = [];
  if (g.portal) { g.portal.dispose(); g.portal = null; }
  if (g.player) { scene.remove(g.player.mesh); g.player = null; }
  if (g.world) { g.world.dispose(); g.world = null; }
  g.boss = null;
}

function skyTexture(top, bottom) {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#' + top.toString(16).padStart(6, '0')); gr.addColorStop(1, '#' + bottom.toString(16).padStart(6, '0'));
  x.fillStyle = gr; x.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function startLevel(i) {
  if (i >= LEVELS.length) { toMenu(); return; }
  audio.init(); clearLevel();
  const def = LEVELS[i];
  g.levelIndex = i; g.gemCount = 0; g.kills = 0; g.time = 0; g.freedNow = 0; g.bossDone = false;
  scene.background = skyTexture(def.sky[0], def.sky[1]); scene.fog = new THREE.Fog(def.fog, 50, 190);
  g.world = new World(scene, def);
  g.player = new Player(g.world); scene.add(g.player.mesh);
  const rng = mulberry32(def.seed + 7);
  populate(g, def, rng);
  g.gemTotal = g.gems.reduce((s, x) => s + 1, 0);
  cam.yaw = 0; cam.pitch = 0.45; cam.pos.copy(g.player.p).add(new THREE.Vector3(0, 6, 9));
  ui.show(ui.menu, false); ui.show(ui.pause, false); ui.show(ui.hud, true); ui.show(document.getElementById('hint'), true);
  ui.setBoss(null); ui.toast(def.name, 2800); ui.dialog('Livello ' + (i + 1), def.intro, 6500);
  audio.startMusic(def.music); g.state = 'play';
  setTimeout(() => ui.show(document.getElementById('hint'), false), 9000);
}

function toMenu() {
  g.state = 'menu'; audio.stopMusic(); document.exitPointerLock?.();
  ui.show(ui.hud, false); ui.setBoss(null); ui.show(ui.menu, true); ui.show(ui.pause, false);
  ui.renderMenu(LEVELS, progress, startLevel);
}
function setPause(on) {
  if (g.state !== 'play' && g.state !== 'paused') return;
  g.state = on ? 'paused' : 'play'; ui.show(ui.pause, on);
  if (on) { document.exitPointerLock?.(); audio.stopMusic(); } else audio.startMusic(LEVELS[g.levelIndex].music);
}
document.getElementById('btn-resume').onclick = () => setPause(false);
document.getElementById('btn-quit').onclick = toMenu;
input.onUnlock = () => { if (g.state === 'play') setPause(true); };

function slapEffect() {
  const p = g.player, pos = p.p.clone(); audio.sfx('slap'); fx.ring(pos, 0xffd23a, 3.4, 0.3);
  const near = (e, r, dy = 2.2) => Math.hypot(e.pos.x - p.p.x, e.pos.z - p.p.z) < r && Math.abs(e.pos.y - p.p.y) < dy;
  g.enemies.forEach((e) => { if (!e.dead && near(e, 3.4 * (e.boss ? 1.5 : 1))) e.hit(g, 'slap'); });
  g.crates.forEach((c) => { if (!c.dead && near(c, 3.2)) c.smash(g); });
  g.friends.forEach((f) => { if (!f.freed && near(f, 3.4)) f.free(g); });
}
function chargeCollisions() {
  const p = g.player; if (p.charging <= 0) return;
  const near = (e, r) => Math.hypot(e.pos.x - p.p.x, e.pos.z - p.p.z) < r && Math.abs(e.pos.y - p.p.y) < 2.2;
  g.crates.forEach((c) => { if (!c.dead && near(c, 1.9)) c.smash(g); });
  g.friends.forEach((f) => { if (!f.freed && near(f, 2.3)) f.free(g); });
}

function updateCamera(dt) {
  const p = g.player; if (!p) return;
  cam.yaw += input.yaw + ((input.down('ArrowLeft') ? 1 : 0) - (input.down('ArrowRight') ? 1 : 0)) * dt * 2.2;
  cam.pitch = clamp(cam.pitch + input.pitch + ((input.down('ArrowUp') ? -1 : 0) + (input.down('ArrowDown') ? 1 : 0)) * dt * 1.5, 0.08, 1.2);
  const tgt = new THREE.Vector3(p.p.x, p.p.y + 1.4, p.p.z);
  const off = new THREE.Vector3(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)).multiplyScalar(cam.dist);
  const want = tgt.clone().add(off);
  cam.pos.lerp(want, 1 - Math.pow(0.0006, dt)); cam.look.lerp(tgt, 1 - Math.pow(0.0001, dt));
  camera.position.copy(cam.pos);
  if (ui.shakeT > 0) { ui.shakeT -= dt; camera.position.x += (Math.random() - 0.5) * ui.shakeT; camera.position.y += (Math.random() - 0.5) * ui.shakeT; }
  camera.lookAt(cam.look);
  sun.position.set(p.p.x + 22, p.p.y + 40, p.p.z + 14); sun.target.position.copy(p.p);
}

function step(dt) {
  const p = g.player; g.time += dt;
  const ev = p.update(dt, input, cam.yaw);
  if (ev.jumped) audio.sfx(ev.jumped === 'double' ? 'double' : 'jump');
  if (ev.landed) audio.sfx('land');
  if (ev.charge) audio.sfx('charge');
  if (ev.slap) slapEffect();
  chargeCollisions();
  if (ev.fell) {
    p.hp--; audio.sfx('hurt');
    if (p.hp <= 0) { audio.sfx('die'); ui.toast('Ko! Si riparte dall’ultimo checkpoint.'); p.hp = p.hpMax; }
    p.respawn();
  }
  if (p.hp <= 0) { audio.sfx('die'); ui.toast('Ko! Si riparte dall’ultimo checkpoint.'); p.hp = p.hpMax; p.respawn(); }
  for (const k of ['gems', 'crates', 'enemies', 'friends', 'checkpoints', 'springs']) {
    g[k].forEach((e) => e.update?.(dt, g));
    g[k] = g[k].filter((e) => { if (e.dead) { e.dispose?.(g); } return !e.dead; });
  }
  g.portal.update(dt, g); fx.update(dt);
  // il boss compare nella barra quando il giocatore si avvicina all'arena
  const a = g.world.arena;
  if (g.boss && !g.boss.dead && Math.abs(p.p.x - a.x) < a.w / 2 + 6 && Math.abs(p.p.z - a.z) < a.d / 2 + 6 && Math.abs(p.p.y - a.y) < 6) ui.setBoss(g.boss.name, g.boss.hp / g.boss.hpMax);
  ui.setHud({ hp: p.hp, hpMax: p.hpMax, gems: g.gemCount, friends: g.freedNow, friendsTotal: LEVELS[g.levelIndex].friends.length, level: LEVELS[g.levelIndex].name });
}

function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') ui.toast(audio.toggleMute() ? 'Audio spento' : 'Audio acceso', 1200);
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) setPause(g.state === 'play');
});

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
  if (g.state === 'play') { step(dt); updateCamera(dt); }
  else if (g.state === 'menu') { /* menu statico */ }
  if (g.world) renderer.render(scene, camera);
  else renderer.clear();
  input.endFrame();
}
toMenu(); requestAnimationFrame(loop);
window.__grisbino = g; // utile per debug da console
