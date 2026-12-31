// Confini espliciti: main.js è il bootstrap, ogni schermata è un file suo, e
// fra schermate non si importa niente. Il contratto è l'oggetto `api`, che il
// bootstrap costruisce e riempie. Questo test guarda i confini, non le funzioni:
// se qualcuno rimette la logica in main.js o collega due schermate di nascosto,
// qui si vede.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { readAll } from './test-source.mjs';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));
const raw = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

const SCREENS = [
  'audio', 'names', 'camera', 'save', 'screens', 'console', 'level', 'minigame', 'panels',
  'system', 'combat', 'cinema', 'credits', 'gameover', 'waves', 'daily', 'bossrush', 'tutorial', 'duel',
];
const SHARED = ['camYaw', 'camDistance', 'hintTimer', 'cinema', 'creditsReturn', 'panelYaw', 'discoPhase', 'discoWas'];
// `main` è il contratto intero (bootstrap più schermate), `boot` è il solo
// file del bootstrap: i confini si misurano sul secondo.
const main = read('./src/main.js');
const boot = raw('./src/main.js');
const capital = (name) => name[0].toUpperCase() + name.slice(1);

/* ---------- i file delle schermate ---------- */

test('le diciannove schermate esistono, una per file, con un solo export', () => {
  for (const name of SCREENS) {
    const code = raw(`./src/main/${name}.js`);
    assert.ok(code.startsWith('// Schermata: '), `${name}.js non dichiara la sua schermata`);
    const exports = code.match(/^export /gm) || [];
    assert.equal(exports.length, 1, `${name}.js esporta più di una cosa`);
    assert.ok(
      code.includes(`export function create${capital(name)}Screen(api) {`),
      `${name}.js non espone create${capital(name)}Screen(api)`,
    );
    assert.ok(code.trimEnd().endsWith('}'), `${name}.js non si chiude`);
  }
});

test('nessuna schermata importa il bootstrap o un’altra schermata', () => {
  for (const name of SCREENS) {
    const code = raw(`./src/main/${name}.js`);
    const paths = [...code.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
    assert.ok(paths.length > 0, `${name}.js non importa niente, nemmeno api`);
    for (const path of paths) {
      assert.notEqual(path, '../main.js', `${name}.js importa il bootstrap`);
      assert.ok(!path.startsWith('./main/'), `${name}.js importa un'altra schermata (${path})`);
      assert.ok(path.startsWith('../') || path === 'three', `${name}.js ha un percorso inatteso: ${path}`);
    }
  }
});

/* ---------- il bootstrap ---------- */

test('main.js importa le fabbriche e le crea tutte nello stesso punto', () => {
  for (const name of SCREENS) {
    assert.ok(
      main.includes(`import { create${capital(name)}Screen } from './main/${name}.js';`),
      `manca la fabbrica di ${name}`,
    );
    assert.ok(main.includes(`  ${name}: create${capital(name)}Screen(api),`), `${name} non viene creata`);
  }
  assert.ok(main.includes('for (const screen of Object.values(screens)) Object.assign(api, screen);'),
    'le schermate non finiscono in api');
});

test('main.js resta il bootstrap: tre funzioni e nessuna logica di schermata', () => {
  const functions = [...boot.matchAll(/^function (\w+)/gm)].map((match) => match[1]);
  assert.deepEqual(functions, ['step', 'resize', 'loop'], `funzioni nel bootstrap: ${functions.join(', ')}`);
  for (const moved of ['startWaves', 'stepWaves', 'startBossRush', 'stepDaily', 'openPanel', 'startCinema',
    'handleDeath', 'launchLevel', 'startLevel', 'openConsole', 'startDaily', 'shareGoods']) {
    assert.equal(boot.includes(`function ${moved}`), false, `${moved} è tornata nel bootstrap`);
  }
  const lines = boot.split('\n').length;
  assert.ok(lines < 700, `il bootstrap è di nuovo lungo ${lines} righe`);
  // Il ciclo resta suo: nessuna schermata guida requestAnimationFrame.
  assert.ok(boot.includes('requestAnimationFrame(loop)'), 'il ciclo non è nel bootstrap');
  assert.ok(boot.includes("g.mode === 'waves' ? stepWaves"), 'il ciclo non sceglie la modalità');
  for (const name of SCREENS) {
    assert.equal(raw(`./src/main/${name}.js`).includes('requestAnimationFrame'), false,
      `${name}.js guida il ciclo, che deve restare nel bootstrap`);
  }
});

/* ---------- il contratto api ---------- */

const returns = SCREENS.map((name) => {
  const code = raw(`./src/main/${name}.js`);
  const matches = [...code.matchAll(/return \{ ([^}]*) \};/g)];
  assert.ok(matches.length > 0, `${name}.js non restituisce niente a api`);
  return matches[matches.length - 1][1].split(',').map((entry) => entry.trim()).filter(Boolean);
});
const provided = new Set(returns.flat());
const destructured = (boot.match(/const \{\n([\s\S]*?)\n\} = api;/) || [, ''])[1]
  .split(/[,\s]+/).filter(Boolean);
const containers = (boot.match(/Object\.assign\(api, \{\n([\s\S]*?)\n\}\);/) || [, ''])[1]
  .split(/[,\s]+/).filter(Boolean);
const allowed = new Set([...provided, ...destructured, ...containers, ...SHARED]);

test('nessun nome esportato da due schermate: api non ha due padroni', () => {
  const seen = new Map();
  for (const [index, name] of SCREENS.entries()) {
    for (const exported of returns[index]) {
      assert.equal(seen.has(exported), false, `${exported} esportato da ${seen.get(exported)} e da ${name}`);
      seen.set(exported, name);
    }
  }
});

test('ogni schermata parla solo di nomi che api contiene davvero', () => {
  for (const name of SCREENS) {
    const code = raw(`./src/main/${name}.js`);
    for (const match of code.matchAll(/\bapi\.(\w+)/g)) {
      assert.ok(allowed.has(match[1]), `${name}.js chiede api.${match[1]}, che non esiste`);
    }
  }
});

test('il bootstrap prende da api solo nomi che una schermata fornisce', () => {
  assert.ok(destructured.length > 60, `il bootstrap destruttura solo ${destructured.length} nomi`);
  for (const name of destructured) {
    assert.ok(provided.has(name), `${name} non è fornito da nessuna schermata`);
  }
  // I contenitori passati ad api sono roba del bootstrap (scena, renderer, UI,
  // gioco) oppure funzioni che una schermata fornisce.
  for (const name of containers) {
    // Un nome può nascere da un'assegnazione o da una destrutturazione (la
    // partita arriva da `const { progress, issue } = loadSave()`).
    const declared = new RegExp(`^(const|let) [^\\n]*\\b${name} =`, 'm').test(boot)
      || new RegExp(`^(const|let) \\{[^}\\n]*\\b${name}\\b[^}\\n]*\\} =`, 'm').test(boot)
      || new RegExp(`^import \\{[^}\\n]*\\b${name}\\b[^}\\n]*\\} from`, 'm').test(boot)
      || boot.includes(`import * as ${name} from`) || new RegExp(`^const ${name} =`, 'm').test(boot);
    assert.ok(provided.has(name) || declared, `${name} non è né del bootstrap né di una schermata`);
  }
});

/* ---------- lo stato condiviso ---------- */

test('lo stato condiviso vive nel bootstrap, con accessori espliciti', () => {
  for (const name of SHARED) {
    assert.ok(new RegExp(`^let ${name} = `, 'm').test(boot), `${name} non è dichiarato nel bootstrap`);
    assert.ok(boot.includes(`${name}: {\n    enumerable: true,\n    get: () => ${name},\n    set: (value) => { ${name} = value; },`),
      `${name} non ha la coppia get/set`);
  }
  // Nessuna schermata tiene una copia: la scrittura passa da api.
  for (const name of SCREENS) {
    const code = raw(`./src/main/${name}.js`);
    for (const shared of SHARED) {
      assert.equal(new RegExp(`^let ${shared}\\b`, 'm').test(code), false, `${name}.js copia ${shared}`);
      assert.equal(new RegExp(`(^|[^.\\w])${shared} = `, 'm').test(code), false,
        `${name}.js scrive ${shared} senza passare da api`);
    }
    assert.equal(code.includes('eval('), false, `${name}.js usa eval per lo stato condiviso`);
  }
});

test('il bootstrap non si porta dietro import che non usa', () => {
  const imports = [...boot.matchAll(/^import [\s\S]*?from '[^']+';$/gm)].map((match) => match[0]);
  const body = imports.reduce((rest, block) => rest.replace(block, ''), boot);
  for (const block of imports) {
    const braces = block.match(/\{([\s\S]*?)\}/);
    if (!braces) continue;
    for (const name of braces[1].split(',').map((entry) => entry.trim().split(' as ').pop()).filter(Boolean)) {
      assert.ok(new RegExp(`\\b${name}\\b`).test(body), `main.js importa ${name} e non lo usa`);
    }
  }
});

/* ---------- il lato UI ---------- */

test('src/ui.js è solo la porta, la classe vive in src/ui/', () => {
  const entry = raw('./src/ui.js');
  const lines = entry.trimEnd().split('\n');
  assert.ok(lines.length <= 3, `src/ui.js è tornato un monolite di ${lines.length} righe`);
  assert.ok(entry.includes("export { UI } from './ui/index.js';"), 'src/ui.js non punta a src/ui/');
  assert.equal(/class UI\b/.test(entry), false, 'la classe UI è tornata in src/ui.js');
});

test('la UI si compone per schermata: un file per pezzo, il costruttore in core', () => {
  const index = raw('./src/ui/index.js');
  const pieces = ['hud', 'menu', 'panels', 'codex', 'ost', 'waves', 'console', 'cinema', 'credits', 'tutorial'];
  for (const piece of pieces) {
    assert.ok(index.includes(`import { ${piece}Screen } from './${piece}.js';`), `index.js non importa ${piece}`);
    assert.ok(index.includes(`${piece}Screen`), `index.js non monta ${piece}`);
    const code = raw(`./src/ui/${piece}.js`);
    assert.ok(code.includes(`export const ${piece}Screen = {`), `${piece}.js non espone il suo pezzo`);
    assert.equal((code.match(/^export /gm) || []).length, 1, `${piece}.js esporta più di un pezzo`);
  }
  assert.ok(index.includes('export class UI extends UICore {}'), 'la classe pubblica non deriva dal core');
  assert.ok(index.includes('Object.assign(UI.prototype,'), 'i pezzi non finiscono sul prototipo');
  assert.ok(raw('./src/ui/core.js').includes('export class UICore {'), 'manca il costruttore in core.js');
});

test('nessun pezzo di UI importa il bootstrap o la porta d’ingresso', () => {
  for (const file of ['core', 'hud', 'menu', 'panels', 'codex', 'ost', 'waves', 'console', 'cinema', 'credits', 'tutorial', 'dom']) {
    const code = raw(`./src/ui/${file}.js`);
    const paths = [...code.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
    for (const path of paths) {
      assert.notEqual(path, '../main.js', `${file}.js importa il bootstrap`);
      assert.notEqual(path, './index.js', `${file}.js importa la classe composta`);
    }
  }
});

/* ---------- i collegamenti veri fra i moduli ---------- */

// Il difetto che questa coppia di test esiste per prendere: dividendo un file
// si può importare un nome che nel modulo di partenza non esiste più (o che
// esiste solo come alias). Node lo scopre solo quando carica il grafo, e senza
// browser nessuno carica le schermate: quindi qui si controllano i nomi a mano
// e poi si fa caricare davvero ogni pezzo a un processo figlio.
function exportedNames(path) {
  const code = raw(path);
  const names = new Set();
  for (const match of code.matchAll(/^export\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
    names.add(match[1]);
  }
  for (const match of code.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const part of match[1].split(',')) {
      const piece = part.trim();
      if (!piece) continue;
      names.add(piece.includes(' as ') ? piece.split(' as ')[1].trim() : piece);
    }
  }
  return names;
}

test('ogni nome importato da una schermata esiste nel modulo che lo fornisce', () => {
  const files = [
    ...SCREENS.map((name) => `./src/main/${name}.js`),
    ...['core', 'hud', 'menu', 'panels', 'codex', 'ost', 'waves', 'console', 'cinema', 'credits', 'dom']
      .map((name) => `./src/ui/${name}.js`),
  ];
  for (const file of files) {
    const code = raw(file);
    for (const match of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g)) {
      const base = file.startsWith('./src/ui/') ? './src/ui/' : './src/main/';
      const spec = match[2];
      const target = spec.startsWith('../') ? './src/' + spec.slice(3) : base + spec.replace(/^\.\//, '');
      if (!target.endsWith('.js')) continue;
      const provided = exportedNames(target);
      for (const part of match[1].split(',')) {
        const piece = part.trim();
        if (!piece) continue;
        const name = piece.split(' as ')[0].trim();
        assert.ok(provided.has(name), `${file} importa ${name} da ${match[2]}, che non lo esporta`);
      }
    }
  }
});

test('le schermate si caricano davvero: il grafo dei moduli non si rompe', () => {
  const files = [
    ...SCREENS.map((name) => `./src/main/${name}.js`),
    ...['core', 'hud', 'menu', 'panels', 'codex', 'ost', 'waves', 'console', 'cinema', 'credits', 'dom']
      .map((name) => `./src/ui/${name}.js`),
  ];
  const script = `const files = ${JSON.stringify(files)};\n`
    + "for (const file of files) { await import(new URL(file, 'file://' + process.cwd() + '/').href); }\n"
    + "console.log('caricate ' + files.length);";
  const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: new URL('.', import.meta.url),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  assert.ok(output.includes(`caricate ${files.length}`), 'il caricamento non ha risposto');
});

/* ---------- i nomi che vivono su api ---------- */

// Una schermata riceve `api` e ne prende in prestito i pezzi: i contenitori
// (scena, camera, ui, audio...) esistono già quando viene creata, le funzioni
// delle altre schermate no, perché api si riempie dopo. Per questo i primi si
// possono destrutturare e i secondi vanno letti come api.nome, al momento
// della chiamata. Questo test tiene la distinzione: senza, una schermata
// destruttura una funzione che non c'è ancora e il gioco non parte più, in
// silenzio, solo nel browser.
const IMMEDIATE = [
  'THREE', 'canvas', 'hint', 'renderer', 'retro', 'scene', 'camera', 'hemi', 'sun', 'playerLight',
  'input', 'audio', 'ui', 'minigames', 'fx', 'backdrop', 'stage', 'g', 'cheats', 'progress',
  'loadSave', 'saveIssue', 'persist',
];
const SHARED_SCALARS = ['camYaw', 'camDistance', 'hintTimer', 'cinema', 'creditsReturn', 'panelYaw', 'discoPhase', 'discoWas'];

/** Codice senza commenti né stringhe: i nomi dentro i testi non contano. */
function bareCode(text) {
  const out = text.split('');
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') { out[i] = ' '; i += 1; }
    } else if (char === '/' && next === '*') {
      out[i] = ' '; out[i + 1] = ' '; i += 2;
      while (i + 1 < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        if (text[i] !== '\n') out[i] = ' ';
        i += 1;
      }
      out[i] = ' '; out[i + 1] = ' '; i += 2;
    } else if (char === '"' || char === "'") {
      i += 1;
      while (i < text.length) {
        if (text[i] === '\\') { out[i] = ' '; if (text[i + 1] !== '\n') out[i + 1] = ' '; i += 2; continue; }
        if (text[i] === char) { i += 1; break; }
        if (text[i] !== '\n') out[i] = ' ';
        i += 1;
      }
    } else {
      i += 1;
    }
  }
  return out.join('');
}

const apiNames = (() => {
  // Ancore di riga, e l'elenco deve cominciare a capo: una destrutturazione su
  // una riga sola (per esempio `const { progress } = loadSave();`) non deve
  // trascinare dentro il grande elenco finale del bootstrap e i suoi nomi.
  const call = main.match(/^const \{\n([\s\S]*?)^\} = api;$/m);
  assert.ok(call, 'il bootstrap non destruttura api');
  return new Set(call[1].match(/[A-Za-z_$][\w$]*/g) || []);
})();

test('nessuna schermata destruttura una funzione che api avrà solo dopo', () => {
  for (const name of SCREENS) {
    const code = raw(`./src/main/${name}.js`);
    const call = code.match(/const \{([^}]*)\} = api;/);
    if (!call) continue;
    for (const part of call[1].split(',')) {
      const borrowed = part.trim();
      if (!borrowed) continue;
      assert.equal(apiNames.has(borrowed), false, `${name}.js destruttura ${borrowed}, che una schermata crea dopo`);
      assert.equal(SHARED_SCALARS.includes(borrowed), false, `${name}.js copia ${borrowed}: è uno scalare condiviso, va letto con api.`);
    }
  }
});

test('nessuna schermata usa un nome di api senza il prefisso api.', () => {
  const wanted = [...apiNames, ...SHARED_SCALARS].filter((name) => !IMMEDIATE.includes(name));
  // Posizioni di un nome usato come parola intera: né dopo un punto (proprietà)
  // né dentro un altro nome più lungo (trackNameplates non è plates).
  const occurrences = (code, name) => {
    const found = [];
    let from = 0;
    for (;;) {
      const at = code.indexOf(name, from);
      if (at < 0) break;
      from = at + name.length;
      const before = at === 0 ? '' : code[at - 1];
      const after = code[at + name.length] || '';
      if (/[\w$.]/.test(before) || /[\w$]/.test(after)) continue;
      found.push(at);
    }
    return found;
  };
  for (const name of SCREENS) {
    const code = bareCode(raw(`./src/main/${name}.js`));
    const call = code.match(/const \{([^}]*)\} = api;/);
    const borrowedNames = new Set((call ? call[1] : '').split(',').map((part) => part.trim()).filter(Boolean));
    for (const borrowed of wanted) {
      if (borrowedNames.has(borrowed)) continue;
      const local = ['const', 'let', 'var', 'function', 'class'].some((kind) => code.includes(`${kind} ${borrowed}`))
        || code.includes(`(${borrowed},`)
        || code.includes(`(${borrowed})`)
        || code.includes(`, ${borrowed})`)
        || code.includes(`, ${borrowed},`);
      if (local) continue;
      for (const at of occurrences(code, borrowed)) {
        const after = code.slice(at + borrowed.length, at + borrowed.length + 3);
        if (after.trimStart().startsWith(':')) continue;
        const line = code.slice(0, at).split('\n').length;
        assert.fail(`${name}.js usa ${borrowed} alla riga ${line}: serve api.${borrowed}`);
      }
    }
  }
});

test('il bootstrap chiude il montaggio con le chiamate che una schermata non può fare', () => {
  assert.ok(main.includes('for (const screen of Object.values(screens)) Object.assign(api, screen);'));
  assert.ok(main.includes('api.syncCameraModeRow();'), 'manca l\'allineamento della riga camera dopo il montaggio');
  const mount = main.indexOf('Object.assign(api, screen);');
  const call = main.indexOf('api.syncCameraModeRow();');
  assert.ok(call > mount, 'la chiamata arriva prima che le schermate esistano');
});

test('nessuna prova resta fuori da npm test', () => {
  // Una prova che non è nella lista di `npm test` non gira mai, e non se ne
  // accorge nessuno: è il modo più silenzioso di perdere copertura. Gli aiuti
  // condivisi sono tre e sono dichiarati qui, non scoperti per esclusione.
  const helpers = new Set(['test-dom.mjs', 'test-painted.mjs', 'test-source.mjs']);
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  const scripted = pkg.scripts.test.split('&&').map((part) => part.trim().split(/\s+/).pop());
  const scriptedSet = new Set(scripted);
  const onDisk = readdirSync(new URL('.', import.meta.url)).filter((name) => /^test-.*\.mjs$/.test(name));
  const forgotten = onDisk.filter((name) => !scriptedSet.has(name) && !helpers.has(name));
  assert.deepEqual(forgotten, [], 'prove fuori da npm test: ' + forgotten.join(', '));
  const missing = scripted.filter((name) => !onDisk.includes(name));
  assert.deepEqual(missing, [], 'la lista cita file che non esistono: ' + missing.join(', '));
  assert.equal(new Set(scripted).size, scripted.length, 'la lista ripete una prova');
});

console.log(`\n${passed} test sui confini di main.js e ui.js passati.`);
