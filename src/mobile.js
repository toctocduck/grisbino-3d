// La pagina da telefono: il gioco non c'è, il libro e l'OST sì.
//
// Su Android e iOS src/boot.js non importa main.js (costruirebbe il renderer
// WebGL) e importa questo modulo. Qui si montano due pannelli che esistono già
// in index.html, quelli del gioco: il tomo con il lettore dei capitoli e l'OST
// con il suo player. Nessun loop di gioco, nessun renderer, nessun mondo: solo
// i pannelli, il catalogo delle tracce e il motore audio retro.
//
// Il tempo per la barra dell'OST lo porta un requestAnimationFrame acceso solo
// mentre il pannello è aperto: nel gioco lo porta il loop principale, qui non
// c'è, quindi il player riceve i suoi passi da qui.
import { UI } from './ui.js';
import { audioBridge } from './audio-bridge.js';
import { OST_TRACKS, ostPlaySpec } from './ost.js';
import { createOstPlayer } from './ost-player.js';
import { zone0Music } from './zone0-chart.js';
import { midiChartMusic } from './midi-charts.js';
import { maRemixMusic } from './ma-remixes.js';
import { marteMusic } from './marte-remix.js';
import { epicMusic } from './finale-epic.js';
import { noirMusic } from './noir-jazz.js';
import { modalMusic } from './modal-tracks.js';

/** Il pannello della scheda: resta in pagina, si spegne quando ne apre uno. */
const gateEl = () => document.getElementById('mobile-gate');
const gateButton = (id) => document.getElementById(id);

const ui = new UI();

/* ---------- audio: lo stesso banco retro del gioco ---------- */
/**
 * Accende o spegne l'audio. Non c'è la musica di riserva del gioco: sul
 * telefono suonano solo le tracce scelte nell'OST, quindi il pulsante agisce
 * sul master del motore retro.
 */
let muted = false;
function toggleMute() {
  muted = !muted;
  audioBridge.setMuted(muted);
  ui.setAudioMuted(muted);
  return muted;
}

/* ---------- libreria: qui il libro è tutto aperto ---------- */
/**
 * Apre il tomo. Senza partita non c'è niente da sbloccare: i capitoli si
 * aprono tutti, altrimenti da telefono si leggerebbe solo la pagina d'attesa.
 * book.js si carica al primo clic (sono 300 KB di testo) e readableProgress()
 * segna ogni tappa come finita.
 */
async function openBook() {
  gateEl()?.classList.add('hidden');
  const book = await import('./book.js');
  await ui.openLibrary(book.readableProgress());
  const help = document.querySelector('#library .library-help');
  if (help) help.textContent = 'Qui il gioco non c’è, quindi il libro è aperto tutto. Indietro e Avanti sfogliano, Chiudi torna alla scheda.';
}

/* ---------- OST: catalogo, player, spettro ---------- */
/**
 * Fa suonare una traccia. È la stessa strada di main.js: tema della home,
 * remix, brani trascritti e griglie procedurali. Se Tone non si carica dalla
 * CDN il pannello lo dice, invece di far credere che la traccia sia rotta.
 */
async function playOstTrack(track) {
  const spec = ostPlaySpec(track);
  if (!spec) return false;
  // Il gesto utente è adesso: il contesto audio va sbloccato qui, prima delle
  // attese, altrimenti su iOS resta sospeso.
  audioBridge.warmUp();
  audioBridge.resume();
  if (!audioBridge.isReady()) await audioBridge.warmUp();
  if (!audioBridge.isReady()) {
    ui.setOstPlaying(null);
    ui.setOstNote('Il banco retro non è disponibile: senza Tone.js le tracce non partono.');
    return false;
  }
  ui.setOstNote('');
  // La stessa via del menu, così OST e tema non possono suonare insieme.
  audioBridge.menuMusic(false);
  if (spec.kind === 'home') {
    audioBridge.menuMusic(true);
  } else if (spec.kind === 'remix') {
    audioBridge.menuRemix(true);
  } else if (spec.kind === 'chart') {
    const charted = spec.chart === 'zone0'
      ? zone0Music(spec.variant ?? 0)
      : (maRemixMusic(spec.chart) || marteMusic(spec.chart) || epicMusic(spec.chart) || noirMusic(spec.chart) || modalMusic(spec.chart) || midiChartMusic(spec.chart));
    if (!charted) return false;
    audioBridge.playChartLevel(charted.track, { kit: spec.kit, timbres: charted.timbres });
  } else {
    audioBridge.playPatternLevel(spec.music);
  }
  ui.setOstPlaying(spec.id);
  return true;
}

/** Ferma la traccia senza far ripartire niente: sul telefono non c'è menu. */
function stopOstTrack() {
  audioBridge.stopMusic();
  audioBridge.menuMusic(false);
  ui.setOstPlaying(null);
}

/** Posizione della traccia nel catalogo: il player ragiona per indici. */
const ostIndexOf = (track) => OST_TRACKS.findIndex((entry) => entry.id === (typeof track === 'string' ? track : track?.id));

const ostPlayer = createOstPlayer({
  tracks: OST_TRACKS,
  onPlay: (track) => {
    playOstTrack(track).then((ok) => { if (!ok) ostPlayer.stop(); });
  },
  onStop: () => stopOstTrack(),
  onSeek: (track, seconds) => { audioBridge.seekMusic(seconds); },
  onPause: () => { audioBridge.pauseMusic(); },
  onResume: () => { audioBridge.resumeMusic(); },
});

/* ---------- il fotogramma dell'OST ---------- */
let frame = 0;
let lastTime = 0;
function tick(now) {
  const stamp = Number(now) || 0;
  // Un passo enorme (scheda in secondo piano, ritorno in primo piano) non deve
  // bruciare ripetizioni: il tetto è un decimo di secondo.
  const dt = lastTime ? Math.min(0.1, Math.max(0, (stamp - lastTime) / 1000)) : 0;
  lastTime = stamp;
  ostPlayer.tick(dt);
  ui.setOstProgress(ostPlayer.progress());
  // Qui non c'è schermo del visualizer: su un telefono il pannello deve
  // lasciare spazio all'elenco, che è l'unica cosa che si legge.
  frame = globalThis.requestAnimationFrame ? globalThis.requestAnimationFrame(tick) : 0;
}

function startLoop() {
  if (frame || !globalThis.requestAnimationFrame) return;
  lastTime = 0;
  frame = globalThis.requestAnimationFrame(tick);
}

function stopLoop() {
  if (frame && globalThis.cancelAnimationFrame) globalThis.cancelAnimationFrame(frame);
  frame = 0;
  lastTime = 0;
}

/** Apre il pannello dell'OST con il player già collegato ai suoi comandi. */
function openOst() {
  gateEl()?.classList.add('hidden');
  ostPlayer.stop();
  audioBridge.menuMusic(false);
  ui.openOst({
    onPlay: (track) => { ostPlayer.play(ostIndexOf(track)); },
    onToggle: () => { ostPlayer.toggle(); },
    onStop: () => { ostPlayer.stop(); },
    onNext: () => { ostPlayer.next(); },
    onPrev: () => { ostPlayer.back(); },
    onMode: (id) => { ostPlayer.setMode(id); ui.setOstMode(id); ui.setOstModeNote(id); },
    // La barra è il cursore: la UI manda il rapporto, il player il secondo.
    onSeek: (ratio) => { ostPlayer.seekRatio(ratio); },
  }, { visualizer: false });
  ui.setOstMode(ostPlayer.state.mode);
  ui.setOstNote(audioBridge.isReady()
    ? 'Ogni riga è quello che il gioco suona in quella tappa.'
    : 'Il banco retro sta caricando: le tracce partono quando è pronto.');
  startLoop();
}

/** Chiude i due pannelli e riporta la scheda. */
function closePanels() {
  ostPlayer.stop();
  stopLoop();
  ui.show(ui.ost, false);
  // Il fumetto della nota sta in fondo al documento e sopravvivrebbe al pannello.
  ui.hideOstNote();
  ui.closeLibrary();
  gateEl()?.classList.remove('hidden');
}

/** Monta la scheda: due pulsanti, il tomo, il player, l'icona dell'audio. */
function mount() {
  ui.onAudio = () => toggleMute();
  ui.mountAudioToggles();
  ui.setAudioMuted(muted);

  gateButton('gate-book')?.addEventListener('click', () => { openBook(); });
  gateButton('gate-ost')?.addEventListener('click', () => { openOst(); });
  gateButton('btn-library-close')?.addEventListener('click', closePanels);
  gateButton('btn-ost-close')?.addEventListener('click', closePanels);
  // Esc chiude, come nel gioco: su un telefono con tastiera esterna funziona.
  document.addEventListener?.('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (ui.library?.classList.contains('hidden') && ui.ost?.classList.contains('hidden')) return;
    closePanels();
  });
  // Chi torna dal secondo piano col pannello aperto ritrova il fotogramma.
  document.addEventListener?.('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (ui.ost && !ui.ost.classList.contains('hidden')) startLoop();
    } else {
      stopLoop();
    }
  });
}

try {
  mount();
} catch (error) {
  // Una pagina da telefono che non monta i pannelli non deve restare muta: la
  // scheda con l'indirizzo e le introduzioni è scritta in index.html e resta.
  console.error('Pagina da telefono: pannelli non montati', error);
}

export { closePanels, openBook, openOst, ostPlayer };
