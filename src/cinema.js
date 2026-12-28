// Regia unica dell'apertura di tappa: il racconto e le battute dei personaggi
// stanno nella stessa timeline, quindi non possono sovrapporsi. La camera non
// è un fondale: parte dall'alto sulla mappa vera, scende sul primo amico in
// gabbia, poi si mette davanti a chi parla. I personaggi in scena continuano a
// muoversi, come nei filmati dei giochi Nintendo.
//
// Come versus.js, il modulo non tocca il DOM né three: riceve `camera` e `ui`
// dall'esterno, così i test possono far girare la regia senza browser.

import { cutsceneFor } from './cutscenes.js';
import { versusScript, shotCamera } from './versus.js';

/** Durata di una riga di dialogo: 30 caratteri al secondo, tra 2 e 3,2 s. */
export const LINE_SECONDS = 2;
export const LINE_MAX_SECONDS = 3.2;
const LINE_CHAR_SECONDS = 1 / 30;

/** Durata di un pannello di racconto: si legge piano, con un tetto. */
export const CAPTION_MIN_SECONDS = 6;
export const CAPTION_MAX_SECONDS = 16;
const CAPTION_CHAR_SECONDS = 1 / 13;
/** Il cartello VS resta un attimo in più dei crediti del versus. */
export const TITLE_SECONDS = 1.6;

/** Inquadratura dei pannelli di racconto, in ordine di racconto. */
export const NARRATION_SHOTS = ['aerial', 'sweep', 'hero'];

const round = (value) => Math.round(value * 10) / 10;

export function lineSeconds(text) {
  return round(Math.min(LINE_MAX_SECONDS, Math.max(LINE_SECONDS, String(text || '').length * LINE_CHAR_SECONDS)));
}

export function captionSeconds(text) {
  return round(Math.min(CAPTION_MAX_SECONDS, Math.max(CAPTION_MIN_SECONDS, String(text || '').length * CAPTION_CHAR_SECONDS)));
}

/**
 * Timeline dell'apertura: pannelli di racconto, tre battute, cartello VS.
 * `parts.cut` e `parts.versus` arrivano da fuori (cutsceneFor / versusScript) e
 * possono essere null: la timeline si compone con quello che c'è.
 */
export function cinemaScript(level, parts = {}) {
  if (!level?.id) return null;
  const cut = parts.cut && Array.isArray(parts.cut.panels) ? parts.cut : null;
  const versus = parts.versus && Array.isArray(parts.versus.beats) ? parts.versus : null;
  if (!cut && !versus) return null;
  const segments = [];
  const panels = cut ? cut.panels : [];
  panels.forEach((panel, index) => {
    const text = String(panel.text || '');
    segments.push({
      kind: 'narration',
      index,
      count: panels.length,
      shot: NARRATION_SHOTS[index % NARRATION_SHOTS.length],
      name: panel.title || level.name,
      who: 'narratore',
      text,
      scene: panel.scene,
      level: level.id,
      palette: panel.palette || null,
      panelKey: panel.key || `${level.id}-${index}`,
      seconds: captionSeconds(text),
    });
  });
  const beats = versus ? versus.beats : [];
  beats.forEach((beat, index) => {
    segments.push({
      kind: 'line',
      index,
      count: beats.length,
      shot: beat.shot || 'hero',
      name: beat.name,
      who: beat.who,
      text: String(beat.text || ''),
      seconds: lineSeconds(beat.text),
    });
  });
  if (versus) {
    segments.push({
      kind: 'vs',
      index: 0,
      count: 1,
      shot: 'vs',
      name: 'VS',
      who: 'vs',
      text: `${versus.friendName || 'l’amico'} · ${versus.bossName || 'il boss'} · Grisbino`,
      seconds: TITLE_SECONDS,
    });
  }
  let start = 0;
  for (const segment of segments) { segment.start = round(start); start += segment.seconds; }
  return {
    id: level.id,
    name: level.name,
    chapter: cut?.chapter || level.chapter || null,
    ruleName: cut?.ruleName || level.ruleName || null,
    panels: panels.length,
    lines: beats.length,
    friendName: versus?.friendName || null,
    bossName: versus?.bossName || null,
    segments,
    seconds: round(start),
  };
}

const dotState = (index, current) => {
  if (index < current) return 'done';
  return index === current ? 'now' : 'next';
};

/**
 * Fotogramma al tempo `t`.
 * `phase` vale 'narration' (racconto), 'line' (battuta), 'vs' (cartello) o
 * 'done'. `elapsed` è il tempo dentro il segmento: la camera lo usa per
 * muoversi, così ogni inquadratura respira invece di stare ferma.
 */
export function cinemaAt(script, t) {
  if (!script || !script.segments.length) {
    return {
      phase: 'done', kind: 'done', index: -1, count: 0, shot: null, elapsed: 0,
      progress: 1, total: 0, dots: [], text: '', name: '', who: '',
      scene: null, level: null, palette: null, panelKey: null,
    };
  }
  const time = Math.max(0, Number(t) || 0);
  const dots = script.segments.map((segment) => ({ kind: segment.kind, state: 'next' }));
  for (let index = 0; index < script.segments.length; index++) {
    const segment = script.segments[index];
    if (time < segment.start + segment.seconds) {
      const elapsed = time - segment.start;
      dots[index].state = 'now';
      return {
        phase: segment.kind,
        kind: segment.kind,
        index,
        count: script.segments.length,
        shot: segment.shot,
        step: index,
        steps: script.segments.length,
        name: segment.name,
        who: segment.who,
        text: segment.text,
        scene: segment.scene || null,
        level: segment.level || null,
        palette: segment.palette || null,
        panelKey: segment.panelKey || null,
        elapsed,
        seconds: segment.seconds,
        progress: segment.seconds > 0 ? Math.min(1, elapsed / segment.seconds) : 1,
        total: script.seconds,
        dots,
      };
    }
  }
  dots.forEach((dot) => { dot.state = 'done'; });
  return {
    phase: 'done', kind: 'done', index: script.segments.length, count: script.segments.length,
    shot: null, elapsed: 0, seconds: 0, progress: 1, total: script.seconds, dots,
    name: '', who: '', text: '', scene: null, level: null, palette: null, panelKey: null,
  };
}

/** Il primo istante utile per saltare al segmento dopo. */
export function nextSegmentTime(script, t) {
  if (!script || !script.segments.length) return 0;
  const time = Math.max(0, Number(t) || 0);
  const segment = script.segments.find((entry) => time < entry.start + entry.seconds);
  if (!segment) return script.seconds;
  return round(segment.start + segment.seconds);
}

/**
 * La riga che dice come si va avanti, sotto la barra della card.
 * Senza, chi non ha letto il README aspetta il timer e crede che il filmato
 * non si possa guidare. `touch` viene dal dispositivo, `phase` dal fotogramma:
 * sull'ultimo cartello si sta per cominciare, altrove si continua.
 */
export function cinemaHint(phase, touch = false) {
  const start = phase === 'vs';
  if (touch) return start ? 'Tocca per iniziare' : 'Tocca per continuare';
  return start ? 'Premi SPAZIO o INVIO per iniziare' : 'Premi SPAZIO o INVIO per continuare';
}

/**
 * Motore della regia: tempo, camera e riga a schermo.
 * `targets` è una mappa per nome di inquadratura ({ hero, friend, boss, aerial,
 * sweep, wide, vs }) con `{ pos, facing }`; chi manca ricade su `hero`.
 * `advance()` salta al segmento successivo (racconto o battuta): la lettura non
 * è obbligatoria, quindi chi non tocca nulla arriva comunque in fondo.
 */
export function createCinemaRunner({ script, targets, camera, ui, onDone } = {}) {
  let time = 0;
  let closed = false;
  let frame = cinemaAt(script, 0);
  let lastShot = null;

  const targetFor = (shot) => (targets && (targets[shot] || targets.hero)) || { pos: { x: 0, y: 0, z: 0 }, facing: 0 };
  const point = (value) => ({
    x: Number(value?.x) || 0, y: Number(value?.y) || 0, z: Number(value?.z) || 0,
  });

  const apply = () => {
    const target = targetFor(frame.shot);
    const pos = point(target.pos || target);
    let shot = shotCamera(frame.shot || 'wide', pos, Number(target.facing) || 0, frame.elapsed);
    // Una mappa grande non sta in 22 unità: se il bersaglio dichiara la sua
    // ampiezza, la ripresa si allarga di conseguenza.
    const span = Number(target.spread) || 0;
    if (span > 0) {
      const scale = Math.max(1, Math.min(2.4, span / 16));
      if (scale > 1) {
        shot = {
          ...shot,
          distance: shot.distance * scale,
          position: {
            x: pos.x + (shot.position.x - pos.x) * scale,
            y: pos.y + (shot.position.y - pos.y) * scale,
            z: pos.z + (shot.position.z - pos.z) * scale,
          },
        };
      }
    }
    camera?.position?.set?.(shot.position.x, shot.position.y, shot.position.z);
    camera?.lookAt?.(shot.look.x, shot.look.y, shot.look.z);
    frame = { ...frame, camera: shot, changedShot: frame.shot !== lastShot };
    lastShot = frame.shot;
    ui?.paintCinema?.(frame);
    return frame;
  };

  const runner = {
    get time() { return time; },
    get closed() { return closed; },
    get frame() { return frame; },
    update(dt) {
      if (closed || !script) return frame;
      time += Math.max(0, Number(dt) || 0);
      frame = cinemaAt(script, time);
      apply();
      if (frame.phase === 'done') runner.finish();
      return frame;
    },
    advance() {
      if (closed || !script) return frame;
      const next = nextSegmentTime(script, time);
      time = Math.max(time, next);
      frame = cinemaAt(script, time + 0.001);
      apply();
      if (frame.phase === 'done') runner.finish();
      return frame;
    },
    finish() {
      if (closed) return false;
      closed = true;
      ui?.closeCinema?.();
      onDone?.();
      return true;
    },
  };
  return runner;
}
