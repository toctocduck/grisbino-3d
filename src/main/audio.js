// Schermata: Audio e OST. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { audioBridge } from '../audio-bridge.js';
import { zone0Music } from '../zone0-chart.js';
import { midiChartMusic } from '../midi-charts.js';
import { maRemixMusic } from '../ma-remixes.js';
import { marteMusic } from '../marte-remix.js';
import { epicMusic } from '../finale-epic.js';
import { noirMusic } from '../noir-jazz.js';
import { modalMusic } from '../modal-tracks.js';
import { OST_TRACKS, ostPlaySpec } from '../ost.js';
import { createOstPlayer } from '../ost-player.js';
import { createHomePlayer } from '../home-player.js';
import { OST_VIS_BARS } from '../ost-visualizer.js';

export function createAudioScreen(api) {
  const { retro, audio, ui } = api;
const primeAudio = () => { audio.init(); audioBridge.warmUp(); audioBridge.resume(); };
audio.toneSfx = (name) => audioBridge.sfxName(name);
audioBridge.onEngineReady = () => { audio.stopMusic(); };
// Se Tone non si carica dalla CDN (rete assente o bloccata), il livello suona
// la musica di riserva: meglio dirlo, invece di lasciare credere che il brano
// della zona 0 sia rotto.
audioBridge.onEngineFailed = () => {
  ui.toast('Audio: il motore retro non si carica, resta la musica di riserva.', 5200);
};
function startMusic(track) {
  // I brani scritti da Tommaso arrivano con le note già in secondi: al motore
  // serve il giro calcolato. Quello di zona 0 porta i timbri della variazione
  // del livello, i due MIDI della zona 1 no: suonano con il banco della zona.
  if (track?.chart) {
    // Tre famiglie di brani: il giro di apertura, il thrash di «Rosso Marte»
    // (che non è un MIDI e non è in `midi-charts.js`) e i MIDI trascritti.
    const charted = track.chart === 'zone0'
      ? zone0Music(track.variant ?? 0)
      : (marteMusic(track.chart) || epicMusic(track.chart) || noirMusic(track.chart) || modalMusic(track.chart) || midiChartMusic(track.chart));
    if (charted && audioBridge.playChartLevel(charted.track, { kit: track.kit, timbres: charted.timbres })) {
      audio.stopMusic();
      return;
    }
  } else if (audioBridge.playPatternLevel(track)) { audio.stopMusic(); return; }
  audio.startMusic(track);
}
function stopMusic() { audio.stopMusic(); audioBridge.stopMusic(); }

/* ---------- OST del pannello: le stesse tracce, una per volta ---------- */
/**
 * Lo spettro per lo schermo dell'OST: prima il banco retro (che è quello che
 * suona le tracce), poi il sintetizzatore di riserva. Null se nessuno dei due
 * ha un analyser, e allora il visualizer disegna il segnale assente.
 */
const ostSpectrum = () => audioBridge.spectrum(OST_VIS_BARS) || audio.spectrum(OST_VIS_BARS) || null;

/**
 * Fa suonare una traccia del catalogo. Le tre strade sono quelle del gioco:
 * tema della home, brano trascritto, griglia procedurale. Se il motore retro
 * non è pronto lo si carica; se non arriva, il pannello lo dice invece di far
 * credere che la traccia sia rotta.
 */
async function playOstTrack(track) {
  const spec = ostPlaySpec(track);
  if (!spec) return false;
  primeAudio();
  if (!audioBridge.isReady()) await audioBridge.warmUp();
  if (!audioBridge.isReady()) {
    ui.setOstPlaying(null);
    ui.setOstNote('Il banco retro non è disponibile: senza Tone.js le tracce dell\'OST non partono. Il gioco resta giocabile con la musica di riserva.');
    return false;
  }
  ui.setOstNote('');
  // Il tema della home vuole il suo interruttore: menuMusic(true) è la stessa
  // via della home, quindi OST e menu non possono divergere.
  audioBridge.menuMusic(false);
  if (spec.kind === 'home') {
    audio.stopMusic();
    audioBridge.menuMusic(true);
  } else if (spec.kind === 'remix') {
    // Il remix non passa da menuMusic: quello è il tema boom bap della home.
    audio.stopMusic();
    audioBridge.menuRemix(true);
  } else if (spec.kind === 'chart') {
    // Tre famiglie di brani: il giro di apertura, i remix del tema del mago e
    // i MIDI trascritti. I remix si provano prima degli altri perché il loro id
    // non esiste in `midi-charts.js`.
    const charted = spec.chart === 'zone0'
      ? zone0Music(spec.variant ?? 0)
      : (maRemixMusic(spec.chart) || marteMusic(spec.chart) || epicMusic(spec.chart) || noirMusic(spec.chart) || modalMusic(spec.chart) || midiChartMusic(spec.chart));
    if (!charted) return false;
    audio.stopMusic();
    audioBridge.playChartLevel(charted.track, { kit: spec.kit, timbres: charted.timbres });
  } else {
    audio.stopMusic();
    audioBridge.playPatternLevel(spec.music);
  }
  ui.setOstPlaying(spec.id);
  return true;
}

/** Ferma la traccia dell'OST senza far ripartire la musica del menu. */
function stopOstTrack() {
  stopMusic();
  audioBridge.menuMusic(false);
  ui.setOstPlaying(null);
}

/** Posizione della traccia nel catalogo: il player ragiona per indici. */
function ostIndexOf(track) {
  const id = typeof track === 'string' ? track : track?.id;
  return OST_TRACKS.findIndex((entry) => entry.id === id);
}

/**
 * Il player del pannello. La logica di coda, ripetizioni e modalità sta in
 * `src/ost-player.js`; qui si collegano il motore audio e la UI. Il tempo lo
 * porta il loop del gioco, quindi il pannello non ha timer da spegnere.
 */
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

/* ---------- player della home: due tracce, sempre in tondo ---------- */
/**
 * Fa suonare una delle due tracce del menu. Non carica Tone: la richiesta
 * resta scritta nel bridge (`wantMenu` / `wantRemix`) e parte al primo gesto
 * utente, che è l'unico momento in cui il browser lascia partire l'audio.
 * Così la home non scarica il motore retro a pagina ferma.
 */
function playMenuTrack(track) {
  if (!track) return false;
  audio.stopMusic();
  audioBridge.menuMusic(false);
  return track.kind === 'remix' ? audioBridge.menuRemix(true) : audioBridge.menuMusic(true);
}

/**
 * Il trasporto compatto della barra in alto: play e stop, avanti ciclico,
 * barra che sposta dentro il giro. La coda e il tempo stanno in
 * `src/home-player.js`; qui si collegano il bridge audio e la UI.
 */
const homePlayer = createHomePlayer({
  onPlay: (track) => { playMenuTrack(track); },
  onStop: () => { audioBridge.menuMusic(false); audioBridge.menuRemix(false); },
  onSeek: (track, seconds) => { audioBridge.seekMusic(seconds); },
});
  return { homePlayer, ostIndexOf, ostPlayer, ostSpectrum, playMenuTrack, primeAudio, startMusic, stopMusic, stopOstTrack };
}
