import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readAll } from './test-source.mjs';
import * as THREE from 'three';
import { Player } from './src/player.js';
import { BonusDoor, Enemy, Fx, fartAttack, populate } from './src/entities.js';
import { buildCreature, buildFriend, buildPortal, buildProp } from './src/models.js';
import { LEVELS } from './src/levels.js';
import { World } from './src/world.js';
import { quarterOf } from './src/props.js';
import { mulberry32 } from './src/util.js';
import { Sound } from './src/audio.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
const colorHex = (material) => typeof material.color.getHex === 'function' ? material.color.getHex() : material.color.value;
const makeWorld = () => ({ start: new THREE.Vector3(0, 0, 0), boxes: [], killY: -20 });
const makeCombatGame = () => {
  const sounds = [];
  const g = {
    scene: new THREE.Scene(), gems: [], kills: 0,
    audio: { sfx: (sound) => sounds.push(sound) }, fx: { burst() {} },
    hintOnce() {}, onBossDefeated() {},
  };
  return { g, sounds };
};
const combatEnemy = (g, x, z, weak = 'charge', y = 0) => new Enemy(g,
  { kind: 'guard', color: 0x3e6ab8, weak, hp: 2, speed: 0 }, new THREE.Vector3(x, y, z));

test('Grisbino è grigio con pancia bianca e deltaplano inizialmente nascosto', () => {
  const player = new Player(makeWorld());
  const fur = player.mesh.userData.body.children[0].material;
  assert.equal(colorHex(fur), 0x8d939c);
  assert.equal(colorHex(player.mesh.userData.belly.material), 0xf4f0e8);
  assert.equal(player.glider.visible, false);
});

test('il deltaplano compare solo durante la planata attiva', () => {
  const player = new Player(makeWorld());
  player.gliding = true; player.grounded = false; player.charging = 0;
  player._animate(0.016, false);
  assert.equal(player.glider.visible, true);
  player.grounded = true;
  player._animate(0.016, false);
  assert.equal(player.glider.visible, false);
  player.grounded = false; player.charging = 0.2;
  player._animate(0.016, false);
  assert.equal(player.glider.visible, false);
  player.charging = 0; player.gliding = false;
  player._animate(0.016, false);
  assert.equal(player.glider.visible, false);
});

test('la puzzetta genera un cono visibile dietro Grisbino, entro la gittata, e si dissipa', () => {
  const scene = new THREE.Scene(), fx = new Fx(scene, false);
  fx.fart(new THREE.Vector3(0, 0, 0), 0);
  assert.equal(fx.items.length, 7);
  assert.ok(fx.items.every((item) => item.fart && item.mesh.position.z < 0));
  assert.ok(fx.items.some((item) => Math.abs(item.mesh.position.x) > 0.3), 'la scia deve coprire il cono laterale');
  for (const item of fx.items) {
    const finalX = item.mesh.position.x + item.v.x * item.life;
    const finalZ = item.mesh.position.z + item.v.z * item.life;
    const finalDistance = Math.hypot(finalX, finalZ);
    assert.ok(finalDistance >= 1.75 && finalDistance <= 3.21, `gittata visiva non allineata: ${finalDistance}`);
  }
  const first = fx.items[0], oldZ = first.mesh.position.z;
  fx.update(0.1);
  assert.ok(first.mesh.position.z < oldZ);
  assert.ok(first.mesh.material.opacity < 0.72);
  fx.update(2);
  assert.equal(fx.items.length, 0);
  assert.equal(scene.children.length, 0);
});

test('TURBO collega scatto, audio, nuvoletta e danno posteriore', () => {
  const read = (path) => readAll(new URL(path, import.meta.url));
  const main = read('./src/main.js'), audio = read('./src/audio.js'), html = read('./index.html');
  const commands = read('./src/commands.js');
  assert.ok(main.includes("if (events.charge) { audio.sfx('fart'); fx.fart(player.p, player.facing); fartAttack(g, player); }"));
  assert.ok(audio.includes("case 'fart':"));
  // Il testo dei comandi è uscito dal menu e vive in src/commands.js.
  assert.ok(commands.includes('TURBO degli stivali con puzzetta posteriore'));
  assert.equal(html.includes('la puzzetta ferisce i nemici nel cono posteriore'), false, 'i comandi non stanno più nel menu');
  // Il pulsante TURBO vive solo nel pad touch della modalità app (?app=1).
  const pad = html.slice(html.indexOf('id="touch-controls"'), html.indexOf('<script type="module"'));
  assert.ok(pad.includes('>TURBO</button>'), 'il pad della modalità app non ha TURBO');
  assert.equal(html.replace(pad, '').includes('>TURBO</button>'), false, 'TURBO è rimasto fuori dal pad');
  assert.ok(!html.includes('>SCATTA</button>'));
  assert.ok(!html.includes('>CARICA</button>'));
});

test('la puzzetta colpisce dietro senza superare gittata, altezza o stordimento', () => {
  const { g } = makeCombatGame();
  const player = { p: new THREE.Vector3(0, 0, 0), facing: 0 };
  const behind = combatEnemy(g, 0, -2);
  const front = combatEnemy(g, 0, 2), side = combatEnemy(g, 2, 0);
  const far = combatEnemy(g, 0, -3.3), above = combatEnemy(g, 0, -2, 'charge', 2.3);
  const dead = combatEnemy(g, 0, -1); dead.dead = true;
  g.enemies = [behind, front, side, far, above, dead];
  assert.equal(fartAttack(g, player), 1);
  assert.equal(behind.hp, 1);
  for (const enemy of [front, side, far, above, dead]) assert.equal(enemy.hp, 2);
  assert.equal(fartAttack(g, player), 0, 'il nemico stordito non viene colpito di nuovo');
  assert.equal(behind.hp, 1);
});

test('il cono della puzzetta segue il facing e esclude i fianchi', () => {
  const { g } = makeCombatGame();
  const player = { p: new THREE.Vector3(0, 0, 0), facing: Math.PI / 2 };
  const behind = combatEnemy(g, -2, 0), insideCone = combatEnemy(g, -1, 2);
  const side = combatEnemy(g, 0, -2), outsideCone = combatEnemy(g, -1, 3);
  g.enemies = [behind, insideCone, side, outsideCone];
  assert.equal(fartAttack(g, player), 2);
  assert.equal(behind.hp, 1);
  assert.equal(insideCone.hp, 1);
  assert.equal(side.hp, 2);
  assert.equal(outsideCone.hp, 2, 'il bersaglio è nella gittata ma fuori dal cono');
});

test('la puzzetta posteriore rispetta le debolezze TURBO dei nemici', () => {
  const { g, sounds } = makeCombatGame();
  const player = { p: new THREE.Vector3(0, 0, 0), facing: 0 };
  const charge = combatEnemy(g, -2, -2, 'charge');
  const slap = combatEnemy(g, 0, -2, 'slap');
  const both = combatEnemy(g, 2, -2, 'both');
  g.enemies = [charge, slap, both];
  assert.equal(fartAttack(g, player), 2);
  assert.equal(charge.hp, 1);
  assert.equal(slap.hp, 2);
  assert.equal(both.hp, 1);
  assert.ok(sounds.includes('clang'));
});

test('la retropuzzetta ha attacco breve, discesa rapida e timbri retro', () => {
  const param = () => ({
    value: 0, events: [],
    setValueAtTime(value, time) { this.value = value; this.events.push(['set', value, time]); },
    exponentialRampToValueAtTime(value, time) { this.value = value; this.events.push(['ramp', value, time]); },
  });
  const oscillators = [], sources = [];
  const sound = new Sound();
  sound.master = {};
  sound.ctx = {
    currentTime: 4,
    sampleRate: 8000,
    createOscillator() {
      const oscillator = { frequency: param(), connect() {}, start(time) { this.started = time; }, stop(time) { this.stopped = time; } };
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain() { return { gain: param(), connect() {} }; },
    createBuffer(channels, length) { return { getChannelData: () => new Float32Array(length) }; },
    createBufferSource() { const source = { connect() {}, start(time) { this.started = time; } }; sources.push(source); return source; },
  };
  sound.sfx('fart');
  assert.equal(oscillators.length, 2);
  assert.deepEqual(oscillators.map((oscillator) => oscillator.type), ['square', 'sawtooth']);
  assert.equal(sources.length, 1);
  const attack = oscillators[0], events = attack.frequency.events;
  assert.equal(events.length, 3);
  assert.ok(events[0][1] > events[events.length - 1][1]);
  assert.ok(events[1][2] - attack.started <= 0.05);
  assert.ok(attack.stopped - attack.started <= 0.21);
});

test('l’illustrazione del tomo è locale, integra e non pixelata', () => {
  const read = (path) => {
  const url = new URL(path, import.meta.url);
  const text = readFileSync(url, 'utf8');
  // Un file puo essere diventato una cartella di schermate: in quel caso il
  // test legge il file e tutti i pezzi, perche il contratto e la schermata
  // intera, non il nome del file che la contiene.
  const dir = new URL(url.href.replace(/\.js$/, '/'), import.meta.url);
  try {
    const parts = readdirSync(dir).filter((name) => name.endsWith('.js')).sort();
    return text + '\n' + parts.map((name) => readFileSync(new URL(name, dir), 'utf8')).join('\n');
  } catch { return text; }
};
  const css = read('./src/style.css');
  const svg = read('./src/assets/grisbino-sfondo-menu.svg');
  // L’illustrazione non è più il fondo del menu: è la pagina del tomo.
  const menuCss = css.match(/#library\.overlay\s*\{([^}]*)\}/)?.[1] || '';
  const encoded = svg.match(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/)?.[1] || '';
  const jpeg = Buffer.from(encoded, 'base64');
  assert.ok(jpeg.length > 100000);
  assert.equal(jpeg[0], 0xff);
  assert.equal(jpeg[1], 0xd8);
  assert.ok(menuCss.includes("url('./assets/grisbino-sfondo-menu.svg')"));
  assert.ok(menuCss.includes('image-rendering: auto'));
  assert.ok(!menuCss.includes('http'));
  assert.ok(css.includes('#library .panel { background: rgba(255, 248, 220, .90); }'));
});

test('la scheda del browser ha l’icona, un PNG leggero ricavato dal ritratto', () => {
  const html = readAll(new URL('./index.html', import.meta.url));
  assert.ok(html.includes('<link rel="icon" type="image/png" href="/icon.png" />'), 'manca l’icona della scheda');
  assert.ok(html.includes('<link rel="apple-touch-icon" href="/icon.png" />'), 'manca l’icona per iOS');
  const icon = readFileSync(new URL('./public/icon.png', import.meta.url));
  assert.equal(icon.subarray(1, 4).toString('ascii'), 'PNG', 'l’icona non è un PNG');
  assert.equal(icon.readUInt32BE(16), 180, 'larghezza dell’icona');
  assert.equal(icon.readUInt32BE(20), 180, 'altezza dell’icona');
  assert.ok(icon.length < 40000, `icona troppo pesante: ${icon.length} byte`);
  // Anche la pagina delle introduzioni si apre da sola in una scheda: senza
  // link il browser chiede una favicon.ico che non esiste.
  const intro = readAll(new URL('./public/introduzioni.html', import.meta.url));
  assert.ok(intro.includes('<link rel="icon" type="image/png" href="icon.png" />'), 'l’icona manca alle introduzioni');
});

test('il menu rimanda al progetto GitHub con un link sicuro e accessibile', () => {
  const read = (path) => {
  const url = new URL(path, import.meta.url);
  const text = readFileSync(url, 'utf8');
  // Un file puo essere diventato una cartella di schermate: in quel caso il
  // test legge il file e tutti i pezzi, perche il contratto e la schermata
  // intera, non il nome del file che la contiene.
  const dir = new URL(url.href.replace(/\.js$/, '/'), import.meta.url);
  try {
    const parts = readdirSync(dir).filter((name) => name.endsWith('.js')).sort();
    return text + '\n' + parts.map((name) => readFileSync(new URL(name, dir), 'utf8')).join('\n');
  } catch { return text; }
};
  const html = read('./index.html'), css = read('./src/style.css');
  const link = html.match(/<a href="https:\/\/github\.com\/toctocduck\/grisbino-3d"([^>]*)>([^<]+)<\/a>/);
  assert.ok(link);
  assert.ok(link[1].includes('target="_blank"'));
  assert.ok(link[1].includes('rel="noopener noreferrer"'));
  assert.equal(link[2], 'Progetto e codice su GitHub');
  assert.ok(html.includes('<p class="project-link">'));
  assert.ok(css.includes('#menu .project-link a:focus-visible'));
});

test('gli amici restano verticali e le rotazioni stanno sui singoli dettagli', () => {
  const names = [...new Set(LEVELS.flatMap((level) => (level.friends || []).map((friend) => friend.name)))];
  for (const name of ['Joe', 'Luca', 'Alex', 'Brisé', 'Didino']) assert.ok(names.includes(name), `${name} deve essere presente nei livelli`);
  for (const name of names) {
    const friend = buildFriend(name, 0x8d939c);
    assert.equal(friend.rotation.x, 0, `${name} non deve essere ruotato sull’asse X`);
    assert.equal(friend.rotation.z, 0, `${name} non deve essere ruotato sull’asse Z`);
  }
  const joe = buildFriend('Joe', 0xffd83a);
  // Il becco non è più un cono ruotato: è fatto di due mandibole piatte, e il
  // flauto si ritrova per nome invece che per posizione nell'elenco dei figli.
  const bill = joe.children.filter((child) => child.name === 'becco');
  assert.equal(bill.length, 2, 'il becco è fatto di due mandibole');
  assert.ok(bill.every((part) => part.rotation.x === 0 && part.rotation.z === 0), 'le mandibole non ruotano');
  const flute = joe.children.find((child) => child.name === 'flauto');
  assert.ok(flute, 'il flauto deve esserci');
  assert.equal(flute.rotation.x, 0.4, 'il flauto conserva la propria inclinazione X');
  assert.equal(flute.rotation.z, -0.65, 'il flauto conserva la propria inclinazione Z');
});

test('le porte bonus sono gialle in entrambi gli stati e il portale principale resta invariato', () => {
  const makeDoor = (won) => {
    const g = { scene: new THREE.Scene(), progress: { minigames: won ? { bonus: { won: true } } : {} } };
    return new BonusDoor(g, { id: 'bonus', type: 'quick', tier: 1 }, new THREE.Vector3());
  };
  const door = makeDoor(false), completed = makeDoor(true), exit = buildPortal();
  assert.equal(colorHex(door.mesh.userData.ring.material), 0xffd23a);
  assert.equal(colorHex(door.mesh.userData.disc.material), 0xffe14a);
  assert.equal(colorHex(door.mesh.children[2].material), 0x6a4a12);
  assert.equal(colorHex(completed.mesh.userData.ring.material), 0xfff0a0);
  assert.equal(colorHex(completed.mesh.userData.disc.material), 0xfff7d6);
  assert.equal(colorHex(exit.userData.ring.material), 0xff3bd1);
  assert.equal(colorHex(exit.userData.disc.material), 0xffe14a);
  assert.equal(colorHex(exit.children[2].material), 0x3a2a4a);
});

test('ogni landmark dichiarato viene costruito e popolato anche in modalità low-power', () => {
  const kinds = new Set(LEVELS.flatMap((level) => level.landmarks));
  for (const kind of kinds) assert.ok(buildProp(kind, () => 0.5).children.length > 0, `modello assente: ${kind}`);
  for (const def of LEVELS) {
    const scene = new THREE.Scene();
    const world = new World(scene, def, { lowPower: true });
    const host = world.platforms[0];
    const placed = host.props.filter((prop) => prop.landmark);
    assert.deepEqual(placed.map((prop) => prop.kind), def.landmarks, def.id);
    const next = world.path[1];
    const forwardDot = (placed[0].x - host.x) * (next.x - host.x) + (placed[0].z - host.z) * (next.z - host.z);
    assert.ok(forwardDot > 0, `${def.id}: il primo landmark deve essere davanti al giocatore`);
    for (const prop of placed) {
      assert.ok(Math.abs(prop.x - host.x) <= host.w / 2 && Math.abs(prop.z - host.z) <= host.d / 2, def.id);
      assert.ok(Number.isFinite(prop.x) && Number.isFinite(prop.y) && Number.isFinite(prop.z), def.id);
    }
    const g = {
      scene, world, gems: [], crates: [], enemies: [], friends: [], checkpoints: [], springs: [], doors: [], decor: [],
      progress: { minigames: {} },
    };
    populate(g, def, mulberry32(def.seed + 7));
    const meshes = g.decor.filter((object) => object.userData.landmark);
    assert.deepEqual(meshes.map((object) => object.userData.landmark), def.landmarks, def.id);
    assert.ok(meshes.every((object) => object.children.length > 0), def.id);
    meshes.forEach((object, index) => {
      const prop = placed[index];
      // La rotazione è un quarto di giro e guarda verso il centro dell'isola.
      const quarter = object.rotation.y / (Math.PI / 2);
      assert.equal(quarter, Math.round(quarter), `${def.id}: rotazione fuori griglia`);
      const facing = Math.atan2(host.x - prop.x, host.z - prop.z);
      assert.equal(prop.rot, quarterOf(facing), def.id);
      assert.equal(object.rotation.y, prop.rot * Math.PI / 2, def.id);
    });
  }
});

test('acqua, canali e oceano sono mesh presenti nei livelli che li citano', () => {
  for (const id of ['indagini-4', 'carpaneto-5', 'finale-4']) {
    const def = LEVELS.find((level) => level.id === id);
    assert.ok(def.water, id);
    const world = new World(new THREE.Scene(), def, { lowPower: true });
    const meshes = [];
    world.group.traverse((object) => { if (object.userData.water) meshes.push(object); });
    assert.equal(meshes.length, 1, id);
    assert.equal(meshes[0].position.y, world.waterY, id);
    assert.equal(world.killY, world.waterY - 2, id);
    assert.equal(colorHex(meshes[0].material), def.water, id);
  }
  const dryWorld = new World(new THREE.Scene(), LEVELS.find((level) => level.id === 'band-1'));
  assert.equal(dryWorld.waterY, null);
  let dryMeshes = 0;
  dryWorld.group.traverse((object) => { if (object.userData.water) dryMeshes++; });
  assert.equal(dryMeshes, 0);
});

test('preside e mantide hanno dettagli propri, non soltanto un nome diverso', () => {
  const principal = buildCreature('principal', 0x6a4a8a);
  const guard = buildCreature('guard', 0x6a4a8a);
  assert.ok(principal.userData.inner.children.length > guard.userData.inner.children.length);
  const mantis = buildCreature('mantis', 0x5a9a4a);
  const magic = buildCreature('magic', 0x5a9a4a);
  assert.ok(mantis.userData.inner.children.length > magic.userData.inner.children.length);
});

console.log(`\n${passed} test su Grisbino, TURBO, menu, portali e amici superati.`);
