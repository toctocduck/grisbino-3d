import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { importsFrom, readAll } from './test-source.mjs';
import { LEVELS } from './src/levels.js';
import { cutsceneFor } from './src/cutscenes.js';
import { versusScript } from './src/versus.js';
import { PANEL_ART, SPRITES } from './src/cutscene-art.js';
import {
  cinemaScript, cinemaAt, nextSegmentTime, createCinemaRunner, cinemaHint,
  captionSeconds, lineSeconds, NARRATION_SHOTS,
  CAPTION_MIN_SECONDS, CAPTION_MAX_SECONDS, LINE_SECONDS, LINE_MAX_SECONDS, TITLE_SECONDS,
} from './src/cinema.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const read = (path) => readAll(new URL(path, import.meta.url));
const playable = LEVELS.filter((level) => !level.tutorial && level.rules?.skipBoss !== true && (level.friends || []).length > 0);
const withPanels = playable.filter((level) => (cutsceneFor(level)?.panels?.length || 0) >= 2);
const level = withPanels[0];
const full = () => cinemaScript(level, { cut: cutsceneFor(level), versus: versusScript(level) });

test('racconto e battute stanno nella stessa timeline, in fila e senza buchi', () => {
  for (const entry of playable.slice(0, 12)) {
    const script = cinemaScript(entry, { cut: cutsceneFor(entry), versus: versusScript(entry) });
    assert.ok(script, `${entry.id}: timeline mancante`);
    assert.ok(script.segments.length >= 4, `${entry.id}: ${script.segments.length} segmenti`);
    let cursor = 0;
    for (const segment of script.segments) {
      assert.equal(segment.start, Math.round(cursor * 10) / 10, `${entry.id}: buco o sovrapposizione a ${segment.kind}`);
      assert.ok(segment.seconds > 0, `${entry.id}: segmento di durata zero`);
      cursor += segment.seconds;
    }
    assert.equal(script.seconds, Math.round(cursor * 10) / 10);
    // L'ordine è quello del racconto: pannelli, poi le tre battute, poi il VS.
    const kinds = script.segments.map((segment) => segment.kind);
    assert.deepEqual(kinds, [...kinds.filter((kind) => kind === 'narration'), ...kinds.filter((kind) => kind === 'line'), ...kinds.filter((kind) => kind === 'vs')], entry.id);
    assert.equal(kinds.filter((kind) => kind === 'vs').length, 1, `${entry.id}: cartello VS`);
  }
});

test('le inquadrature del racconto partono dall’alto e scendono sulla scena', () => {
  const script = full();
  const narration = script.segments.filter((segment) => segment.kind === 'narration');
  assert.equal(narration.length, cutsceneFor(level).panels.length);
  assert.equal(narration[0].shot, 'aerial');
  assert.equal(narration[1].shot, 'sweep');
  assert.ok(NARRATION_SHOTS.includes(narration[0].shot));
  // Le battute restano addosso ai personaggi, il cartello è un campo largo.
  assert.deepEqual(script.segments.filter((segment) => segment.kind === 'line').map((segment) => segment.shot), ['friend', 'boss', 'hero']);
  assert.equal(script.segments.at(-1).shot, 'vs');
});

test('durante il racconto si legge piano, durante le battute si sta sul pezzo', () => {
  assert.equal(captionSeconds('breve'), CAPTION_MIN_SECONDS);
  assert.equal(captionSeconds('parola '.repeat(200)), CAPTION_MAX_SECONDS);
  assert.ok(captionSeconds('parola '.repeat(60)) > CAPTION_MIN_SECONDS);
  for (const entry of playable.slice(0, 10)) {
    const versus = versusScript(entry);
    const script = cinemaScript(entry, { cut: cutsceneFor(entry), versus });
    const lines = script.segments.filter((segment) => segment.kind === 'line');
    assert.deepEqual(lines.map((segment) => segment.seconds), versus.beats.map((beat) => lineSeconds(beat.text)), entry.id);
    assert.deepEqual(lines.map((segment) => segment.seconds), versus.beats.map((beat) => beat.seconds), `${entry.id}: battute disallineate dal versus`);
    for (const segment of lines) assert.ok(segment.seconds >= LINE_SECONDS && segment.seconds <= LINE_MAX_SECONDS, entry.id);
  }
  assert.equal(lineSeconds('x'), LINE_SECONDS);
  assert.equal(lineSeconds('x'.repeat(300)), LINE_MAX_SECONDS);
  assert.equal(TITLE_SECONDS, 1.6);
});

test('cinemaAt attraversa i segmenti in ordine, senza tornar indietro', () => {
  const script = full();
  let lastIndex = -1;
  for (let t = 0; t <= script.seconds + 0.5; t += 0.05) {
    const frame = cinemaAt(script, t);
    assert.ok(frame.index >= lastIndex, `indice tornato indietro a t=${t.toFixed(2)}`);
    lastIndex = frame.index;
    assert.ok(frame.elapsed >= 0, 'tempo negativo dentro il segmento');
    if (frame.phase !== 'done') {
      assert.ok(frame.progress >= 0 && frame.progress <= 1, `progress ${frame.progress}`);
      assert.ok(frame.dots.filter((dot) => dot.state === 'now').length === 1, 'un solo segmento attivo');
    }
  }
  assert.equal(cinemaAt(script, script.seconds - 0.01).phase, 'vs');
  assert.equal(cinemaAt(script, script.seconds + 1).phase, 'done');
  assert.equal(cinemaAt(script, 0).phase, 'narration');
  assert.equal(cinemaAt(null, 0).phase, 'done');
});

test('senza racconto o senza battute la timeline resta valida', () => {
  const onlyVersus = cinemaScript(level, { cut: null, versus: versusScript(level) });
  assert.equal(onlyVersus.segments[0].kind, 'line');
  assert.equal(onlyVersus.segments.length, 4);
  const onlyCut = cinemaScript(level, { cut: cutsceneFor(level), versus: null });
  assert.ok(onlyCut.segments.every((segment) => segment.kind === 'narration'));
  assert.equal(cinemaScript(level, {}), null);
  assert.equal(cinemaScript(null, { cut: cutsceneFor(level) }), null);
});

test('nextSegmentTime salta esattamente al confine del segmento', () => {
  const script = full();
  assert.equal(nextSegmentTime(script, 0), script.segments[0].seconds);
  assert.equal(nextSegmentTime(script, script.seconds - 0.1), script.seconds);
  assert.equal(nextSegmentTime(script, script.seconds + 5), script.seconds);
});

test('la regia gira con camera e UI finte: racconto, tre battute, VS, fine', () => {
  const script = full();
  const camera = {
    position: { values: null, set(x, y, z) { this.values = [x, y, z]; } },
    looks: [],
    lookAt(x, y, z) { this.looks.push([x, y, z]); },
  };
  const painted = [];
  const ui = { paintCinema: (frame) => painted.push(`${frame.phase}:${frame.shot}`) };
  const targets = {
    hero: { pos: { x: 0, y: 2, z: 0 }, facing: 0 },
    friend: { pos: { x: 6, y: 2, z: 4 }, facing: -1 },
    boss: { pos: { x: -8, y: 2, z: -12 }, facing: 2 },
    wide: { pos: { x: -4, y: 2.8, z: -6 }, facing: 0.4 },
    aerial: { pos: { x: 0, y: 1, z: 0 }, facing: 0 },
    sweep: { pos: { x: 6, y: 2, z: 4 }, facing: -1 },
    vs: { pos: { x: -4, y: 2.8, z: -6 }, facing: 0.4 },
  };
  let done = 0;
  const runner = createCinemaRunner({ script, targets, camera, ui, onDone: () => done++ });
  assert.equal(runner.closed, false);
  runner.update(0);
  assert.ok(Array.isArray(camera.position.values), 'la camera deve essere posizionata subito');
  // Nessuna pressione: il tempo si ferma sul minimo e la regia aspetta lì.
  for (let step = 0; step < 400; step++) runner.update(0.1);
  assert.equal(runner.closed, false, 'la regia si è chiusa da sola');
  assert.equal(runner.index, 0, 'la riga è cambiata senza un tasto');
  assert.equal(runner.frame.progress, 1, 'la barra non arriva al minimo');
  assert.equal(runner.ready, true, 'arrivati al minimo il tasto deve contare');
  // Da lì in poi serve una pressione per riga: nessuna riga salta da sola.
  let presses = 0;
  while (!runner.closed && presses < 200) {
    runner.update(60);
    assert.equal(runner.ready, true, `riga ${runner.index} avanzata prima del minimo`);
    runner.advance();
    presses++;
  }
  assert.equal(runner.closed, true);
  assert.equal(presses, script.segments.length, `pressioni: ${presses}`);
  assert.equal(done, 1, 'la fine deve arrivare una volta sola');
  assert.equal(camera.looks.length, painted.length, 'camera e UI restano allineate');
  const changes = painted.filter((value, index) => index === 0 || value !== painted[index - 1]);
  const narrationCount = script.segments.filter((segment) => segment.kind === 'narration').length;
  assert.equal(changes.length, narrationCount + 3 + 2, changes.join(' '));
  assert.ok(changes[0].startsWith('narration:aerial'), changes[0]);
  assert.ok(changes.at(-2).startsWith('vs:vs'), changes.at(-2));
  assert.ok(changes.at(-1).startsWith('done:'), changes.at(-1));
  // Dopo la chiusura non si muove più niente.
  const before = [...camera.position.values];
  runner.update(0.5);
  assert.deepEqual(camera.position.values, before);
  assert.equal(runner.finish(), false);
});

test('prima del minimo il tasto non conta e la riga resta dov’è', () => {
  const script = full();
  const ui = { painted: [], paintCinema(frame) { this.painted.push(frame.phase); } };
  const runner = createCinemaRunner({ script, targets: null, camera: null, ui, onDone: null });
  const first = runner.update(0.2);
  assert.equal(first.ready, false, 'il minimo è già finito dopo 0,2 s');
  assert.equal(first.waiting, true);
  const blocked = runner.advance();
  assert.equal(blocked.index, 0, 'la pressione ha cambiato riga prima del minimo');
  assert.equal(blocked.blocked, true, 'la pressione va segnalata come bloccata');
  assert.equal(runner.index, 0);
  assert.equal(runner.closed, false);
  // Insistere non aiuta: il minimo è tempo, non numero di pressioni.
  for (let step = 0; step < 10; step++) runner.advance();
  assert.equal(runner.index, 0, 'dieci pressioni hanno sfondato il minimo');
  assert.equal(ui.painted.length, 1, 'la card è stata ridisegnata per una pressione ignorata');
});

test('dopo il minimo ogni tasto porta avanti di una riga sola', () => {
  const script = full();
  let done = 0;
  const runner = createCinemaRunner({ script, targets: null, camera: null, ui: null, onDone: () => done++ });
  for (let step = 0; step < script.segments.length; step++) {
    runner.update(script.segments[step].seconds + 1);
    assert.equal(runner.index, step, `la riga ${step} non è quella attesa`);
    assert.equal(runner.ready, true);
    const frame = runner.advance();
    assert.equal(frame.index, step + 1);
    if (step < script.segments.length - 1) {
      assert.equal(runner.closed, false, `chiusa alla riga ${step}`);
      assert.equal(runner.frame.ready, false, 'la riga nuova parte già sbloccata');
    }
  }
  assert.equal(runner.closed, true);
  assert.equal(done, 1);
  assert.equal(runner.frame.phase, 'done');
});

test('il pulsante resta spento finché il minimo non è finito', () => {
  const ui = read('./src/ui/cinema.js');
  assert.match(ui, /const ready = frame\.phase === 'done' \? false : frame\.ready === true;/, 'la UI non legge il minimo');
  assert.match(ui, /:\$\{ready \? 'go' : 'wait'\}/, 'il cambio di stato non ridisegna la card');
  assert.match(ui, /next\.disabled = !ready;/, 'il pulsante Avanti resta acceso prima del minimo');
  assert.match(ui, /next\.setAttribute\('aria-disabled', String\(!ready\)\)/, 'manca aria-disabled sul pulsante');
  assert.match(ui, /\$\{ready \? ' ready' : ''\}/, 'manca la classe ready sul riquadro');
  const css = read('./src/style.css');
  assert.match(css, /#cinema-next:disabled \{[^}]*opacity: \.45/, 'il pulsante spento non si distingue');
  assert.match(css, /\.cinema:not\(\.ready\) \.cinema-hint \{[^}]*opacity: \.5/, 'la riga promette un tasto che non conta');
  assert.match(css, /\.cinema\.ready \.cinema-hint \{ animation/, 'la riga deve pulsare solo dal minimo in poi');
  // Una sola via per il tasto: se anche il keydown avanza, si salta una riga.
  const boot = read('./src/main.js');
  const at = boot.indexOf("g.state === 'cinema' && !event.repeat");
  assert.ok(at > 0, 'manca il ramo della regia nel keydown');
  const block = boot.slice(at, boot.indexOf('}', at));
  assert.ok(block.includes('event.preventDefault()'), 'il tasto non blocca lo scorrimento');
  assert.ok(!block.includes('advanceCinema'), 'il keydown chiama ancora advanceCinema');
  assert.ok(!block.includes('finishCinema'), 'il keydown chiama ancora finishCinema');
  const system = read('./src/main/system.js');
  assert.match(system, /input\.hit\('Space', 'Enter'\)/);
  assert.match(system, /api\.advanceCinema\(\)/);
  assert.match(system, /api\.finishCinema\(\)/);
});

test('saltare a metà chiude una volta sola e la regia non riparte', () => {
  const script = full();
  let done = 0;
  const runner = createCinemaRunner({ script, targets: null, ui: null, camera: null, onDone: () => done++ });
  runner.update(0.2);
  assert.equal(runner.finish(), true);
  assert.equal(runner.finish(), false);
  runner.update(10);
  assert.equal(done, 1);
});

test('senza timeline il runner non fa nulla di strano', () => {
  let done = 0;
  const runner = createCinemaRunner({ script: null, onDone: () => done++ });
  runner.update(0.2);
  assert.equal(runner.closed, false);
  assert.equal(done, 0);
  runner.finish();
  assert.equal(done, 1);
});

test('la card dice come si va avanti, e non solo quanto resta', () => {
  // Stesse parole del tutorial: chi gioca le ha già lette una volta.
  assert.equal(cinemaHint('narration', false), 'Premi SPAZIO o INVIO per continuare');
  assert.equal(cinemaHint('line', false), 'Premi SPAZIO o INVIO per continuare');
  assert.equal(cinemaHint('vs', false), 'Premi SPAZIO o INVIO per iniziare');
  assert.equal(cinemaHint('narration', true), 'Tocca per continuare');
  assert.equal(cinemaHint('line', true), 'Tocca per continuare');
  assert.equal(cinemaHint('vs', true), 'Tocca per iniziare');
  // Un fotogramma senza fase non deve inventarsi un tasto: resta il caso base.
  assert.equal(cinemaHint(undefined, false), 'Premi SPAZIO o INVIO per continuare');
});

test('un solo strato a schermo: la pagina non ha più cutscene né versus', () => {
  const html = read('./index.html');
  for (const id of ['cinema', 'cinema-chapter', 'cinema-name', 'cinema-text', 'cinema-dots', 'cinema-progress-fill', 'cinema-hint', 'cinema-next', 'cinema-skip', 'cinema-vs', 'cinema-vs-left', 'cinema-vs-right', 'cinema-art']) {
    assert.ok(html.includes(`id="${id}"`), `manca #${id}`);
  }
  assert.ok(!html.includes('id="cutscene"'), 'la vecchia cutscene è ancora nella pagina');
  assert.ok(!html.includes('id="versus"'), 'il vecchio versus è ancora nella pagina');
  assert.ok(html.includes('class="cinema-body"'), 'manca il corpo della card');
  const css = read('./src/style.css');
  assert.match(css, /#cinema \{/);
  assert.match(css, /\.cinema-card \{/);
  assert.match(css, /#cinema\.phase-vs \.cinema-vs/);
  assert.match(css, /\.cinema-art \{[^}]*aspect-ratio: 72 \/ 60/, 'il riquadro dell arte deve avere la forma del disegno');
  assert.match(css, /\.cinema-art svg \{[^}]*image-rendering: pixelated/, 'la pixel art non va sfumata dal browser');
  assert.match(css, /\.cinema-art:empty \{ display: none; \}/, 'senza arte il riquadro non deve lasciare un buco');
  assert.match(css, /#cinema \{[^}]*pointer-events: none/, 'lo strato non deve bloccare i pulsanti sotto');
  // La riga sta dentro la card, sopra i pulsanti, e sparisce quando è vuota.
  const hintHtml = html.slice(html.indexOf('id="cinema-hint"'));
  assert.ok(html.indexOf('id="cinema-hint"') > html.indexOf('class="cinema-progress"'), 'la riga deve stare sotto la barra');
  assert.ok(html.indexOf('id="cinema-hint"') < html.indexOf('id="cinema-next"'), 'la riga deve stare sopra i pulsanti');
  assert.ok(hintHtml.startsWith('id="cinema-hint" class="cinema-hint"'), 'manca la classe della riga');
  assert.match(css, /\.cinema-hint \{[^}]*color: var\(--y\)/, 'la riga non è nel giallo della card');
  assert.match(css, /\.cinema-hint:empty \{ display: none; \}/, 'la riga vuota lascerebbe un buco');
  assert.match(css, /\.cinema-card \{[^}]*pointer-events: auto/);
  assert.ok(!css.includes('#versus {'), 'resta lo stile del vecchio versus');
  assert.ok(!css.includes('#cutscene {'), 'resta lo stile della vecchia cutscene');
});

test('i nomi del cartello VS sono leggibili: non una didascalia da 12px', () => {
  const css = read('./src/style.css');
  const rule = (selector) => {
    const found = css.match(new RegExp(`${selector.replace('.', '\\.')} \\{([^}]*)\\}`));
    assert.ok(found, `manca la regola ${selector}`);
    return found[1];
  };
  const clampOf = (selector) => {
    const match = rule(selector).match(/font-size: clamp\(calc\(([\d.]+)px \+ var\(--text-boost\)\), ([\d.]+)vw, calc\(([\d.]+)px \+ var\(--text-boost\)\)\)/);
    assert.ok(match, `${selector}: font-size non è un clamp in px e vw`);
    return match.slice(1).map(Number);
  };
  const [minName, vwName, maxName] = clampOf('.cinema-vs-name');
  assert.ok(minName >= 20, `nome troppo piccolo sul minimo: ${minName}px`);
  assert.ok(vwName >= 4, `il nome cresce troppo poco con lo schermo: ${vwName}vw`);
  assert.ok(maxName >= 40, `nome troppo piccolo sullo schermo grande: ${maxName}px`);
  const [minMark, , maxMark] = clampOf('.cinema-vs-mark');
  assert.ok(minMark >= 26 && maxMark > maxName, `la sigla VS deve restare più grande del nome: ${minMark}-${maxMark}px`);
  // Spazio: i due nomi devono poter occupare almeno 40vw per lato.
  const width = rule('.cinema-vs-name').match(/max-width: (\d+)vw/);
  assert.ok(width && Number(width[1]) >= 40, 'i nomi hanno troppo poco spazio');
  // Sul telefono si stringono ma restano sopra i 14px.
  const narrow = css.match(/@media \(max-width: 520px\) \{([\s\S]*?)\n\}/);
  assert.ok(narrow, 'manca il blocco per gli schermi stretti');
  const phone = narrow[1].match(/\.cinema-vs-name \{[^}]*font-size: clamp\(calc\((\d+)px/);
  assert.ok(phone && Number(phone[1]) >= 14, 'sul telefono i nomi tornano microscopici');
});

test('l HTML non porta stili inline dei pixel: il rendering sta nel CSS', () => {
  const html = read('./index.html');
  // La versione non si controlla più qui: sta in public/build.txt, perché la
  // description è il testo della card dei link e non deve invecchiare.
  assert.ok(html.includes('image-rendering') === false, 'il rendering dei pixel sta nel CSS, non nell HTML');
});

test('la UI riempie la card e non riscrive il testo a ogni fotogramma', () => {
  const ui = read('./src/ui.js');
  assert.match(ui, /renderCinema\(script, \{ onNext, onSkip \} = \{\}\)/);
  assert.match(ui, /paintCinema\(frame\)/);
  assert.match(ui, /closeCinema\(\)/);
  assert.match(ui, /this\.cinema = \$\('cinema'\)/);
  assert.ok(!ui.includes('renderCutscene'), 'la vecchia renderer è rimasta');
  assert.ok(!ui.includes('paintVersus'), 'la vecchia renderer è rimasta');
  assert.match(ui, /if \(key === this\.cinemaKey\) return frame;/, 'la card va aggiornata solo al cambio segmento');
  assert.match(ui, /\$\('cinema-hint'\)/, 'la card non riempie la riga di avanzamento');
  assert.match(ui, /cinemaHint\(frame\.phase, this\.touchDevice === true\)/, 'la riga non segue dispositivo e segmento');
  assert.match(ui, /hint\.textContent = frame\.phase === 'done' \? ''/, 'la riga resta accesa a regia chiusa');
  // Tocco sulla card: la promessa «tocca per continuare» deve essere vera.
  assert.match(ui, /this\.cinema\.onclick = \(event\) => \{/, 'la card non risponde al tocco');
  assert.ok(ui.includes("closest?.('button')) return;"), 'un tocco sul pulsante salterebbe due segmenti');
  assert.match(ui, /this\.cinema\.onclick = null;/, 'il gestore del tocco resta attaccato a regia chiusa');
});

test('ogni pannello narrato porta livello, palette e chiave del simbolo', () => {
  const script = full();
  const narration = script.segments.filter((segment) => segment.kind === 'narration');
  assert.ok(narration.length >= 2, `pannelli: ${narration.length}`);
  for (const segment of narration) {
    assert.equal(segment.level, level.id);
    assert.ok(segment.palette && segment.palette.sky.length === 2, 'palette mancante');
    assert.equal(segment.panelKey, `${level.id}-${segment.index}`);
  }
  const frame = cinemaAt(script, narration[1].start + 0.1);
  assert.equal(frame.phase, 'narration');
  assert.equal(frame.level, level.id);
  assert.equal(frame.index, 1);
  assert.ok(frame.palette);
  assert.equal(frame.panelKey, narration[1].panelKey);
  // Fuori dal racconto non c'è pannello: la UI deve svuotare l'illustrazione.
  const line = script.segments.find((segment) => segment.kind === 'line');
  const lineFrame = cinemaAt(script, line.start + 0.1);
  assert.equal(lineFrame.phase, 'line');
  assert.equal(lineFrame.palette, null);
  assert.equal(lineFrame.panelKey, null);
  const vsFrame = cinemaAt(script, script.seconds - 0.1);
  assert.equal(vsFrame.phase, 'vs');
  assert.equal(vsFrame.panelKey, null);
});

test('i simboli seguono il racconto: cambiano da pannello a pannello', () => {
  let total = 0;
  let differ = 0;
  for (const entry of playable) {
    const cut = cutsceneFor(entry);
    const keys = cut.panels.map((panel) => PANEL_ART[entry.id][panel.index]);
    total += keys.length;
    for (let index = 1; index < keys.length; index++) if (keys[index] !== keys[index - 1]) differ++;
    for (const key of keys) assert.ok(SPRITES[key], `${entry.id}: ${key}`);
  }
  assert.ok(total >= 100, `pannelli: ${total}`);
  assert.ok(differ >= total / 2, `pannelli che cambiano simbolo: ${differ}/${total}`);
});

test('main.js apre una regia sola e riporta la camera dietro Grisbino', () => {
  const source = read('./src/main.js');
  assert.ok(importsFrom(source, 'cinemaScript', './cinema.js') && importsFrom(source, 'createCinemaRunner', './cinema.js'), 'manca la regia');
  assert.match(source, /function startCinema\(def, onDone\)/);
  assert.match(source, /function updateCinema\(dt\)/);
  assert.match(source, /function finishCinema\(\)/);
  assert.match(source, /function advanceCinema\(\)/);
  assert.match(source, /g\.state = 'cinema'/);
  assert.match(source, /else if \(g\.state === 'cinema'\) updateCinema\(dt\);/);
  assert.match(source, /startCinema\(def, beginPlay\);/);
  assert.match(source, /ui\.renderCinema\(script, \{ onNext: \(\) => advanceCinema\(\), onSkip: \(\) => finishCinema\(\) \}\)/);
  assert.match(source, /ui\.show\(hint, true\);\n  \/\/ Camera di nuovo dietro Grisbino[^\n]*\n  if \(g\.player\) api\.resetCameraBehind\(\);/);
  // Alla fine del filmato tornano HUD e suggerimento, senza pad touch.
  assert.match(source, /ui\.show\(ui\.hud, true\); ui\.show\(hint, true\);/);
  assert.equal(source.includes('touchControls'), false, 'il sito web non ha più il pad touch');
  // La nebbia dei livelli si allarga per la ripresa aerea e poi torna com'era.
  // La regia scrive la nebbia del livello, non `scene.fog`: in una vista tecnica
  // la scena la nebbia non la mostra, e prenderla da lì vorrebbe dire animare il
  // nulla e perdere la nebbia vera al ritorno in 3D.
  assert.match(source, /const levelFog = g\.worldFog \|\| scene\.fog;/);
  assert.match(source, /levelFog\.near = aerial \? Math\.max\(active\.fog\.near, 45\) : active\.fog\.near;/);
  // L'ultimo fotogramma chiude la regia: niente nebbia né comparse dopo la fine.
  assert.match(source, /if \(api\.cinema !== active\) return;/);
  assert.match(source, /levelFog\.near = fog\.near; levelFog\.far = fog\.far;/);
  // I personaggi già in scena si muovono anche durante il filmato.
  assert.match(source, /g\.player\?\.idle\?\.\(dt\);/);
  assert.match(source, /enemy\.patrol\(dt, g\)/);
  assert.ok(!source.includes('startVersus'), 'main.js chiama ancora il vecchio versus');
  assert.ok(!source.includes("g.state = 'cutscene'"), 'main.js apre ancora la vecchia cutscene');
});

test('i personaggi hanno un’animazione da regia: Grisbino respira, i nemici fanno il giro', () => {
  const player = read('./src/player.js');
  assert.match(player, /idle\(dt\) \{\n    this\.t \+= dt;/);
  assert.match(player, /this\._animate\(dt, false\);/);
  const entities = read('./src/entities.js');
  const patrol = entities.slice(entities.indexOf('patrol(dt, g) {'), entities.indexOf('patrol(dt, g) {') + 900);
  assert.ok(patrol.length > 100, 'manca Enemy.patrol');
  assert.ok(!patrol.includes('contact('), 'il giro di ricognizione non deve fare danni');
  assert.ok(patrol.includes('groundAt'), 'il giro deve seguire il terreno');
});

test('su una mappa larga la ripresa aerea si allarga, non taglia', () => {
  const script = full();
  const camera = { position: { set(x, y, z) { this.values = [x, y, z]; } }, lookAt() {} };
  const small = createCinemaRunner({
    script, camera,
    targets: { aerial: { pos: { x: 0, y: 1, z: 0 }, facing: 0, spread: 10 }, hero: { pos: { x: 0, y: 1, z: 0 }, facing: 0 } },
  });
  small.update(0);
  const near = camera.position.values[1];
  const big = createCinemaRunner({
    script, camera,
    targets: { aerial: { pos: { x: 0, y: 1, z: 0 }, facing: 0, spread: 40 }, hero: { pos: { x: 0, y: 1, z: 0 }, facing: 0 } },
  });
  big.update(0);
  const far = camera.position.values[1];
  assert.ok(far > near + 5, `aerea non si è alzata: ${near} -> ${far}`);
  assert.ok(far <= 1 + 15 * 2.4 + 0.001, `aerea troppo alta: ${far}`);
});

console.log(`\n${passed} test passati`);
