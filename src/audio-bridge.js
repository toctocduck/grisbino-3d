// Ponte tra il gioco e il motore retro Tone.js.
//
// Tone e @tonejs/midi non sono dipendenze del bundle (package-lock usato da
// `npm ci` non le contiene), quindi si caricano a runtime da CDN con import
// dinamico non analizzato da Vite. Se il caricamento o la costruzione del
// motore falliscono, il bridge resta muto e il gioco continua col motore
// WebAudio di src/audio.js: nessuna funzione qui deve lanciare verso il gioco.

import { createAudioEngine } from './audio-engine.js';

const TONE_CDN = 'https://cdn.jsdelivr.net/npm/tone@15/+esm';
const MIDI_CDN = 'https://cdn.jsdelivr.net/npm/@tonejs/midi@2/+esm';

// Il commento @vite-ignore impedisce a Vite di provare a risolvere gli URL.
const importTone = () => import(/* @vite-ignore */ TONE_CDN);
const importMidi = () => import(/* @vite-ignore */ MIDI_CDN);

/** Effetti del vecchio motore che hanno un equivalente nel banco retro. */
const SFX_MAP = {
  jump: 'jump',
  double: 'jump',
  gem: 'collect',
  collect: 'collect',
  slap: 'damage',
  hurt: 'damage',
  hit: 'damage',
  die: 'damage',
};

export const audioBridge = {
  engine: null,
  status: 'idle', // idle | loading | ready | failed
  muted: false,
  wantMenu: false,
  // Il remix della home ha un interruttore suo: senza, una richiesta arrivata
  // mentre Tone si carica andrebbe persa al primo gesto.
  wantRemix: false,
  pending: null,
  loading: null,
  /** Callback opzionale: avvisa quando il motore prende in carico una traccia. */
  onEngineReady: null,
  /**
   * Callback opzionale quando Tone non si carica: senza di lui il gioco resta
   * muto sul retro e suona la musica di riserva, senza dirlo a nessuno.
   */
  onEngineFailed: null,

  /** Scarica Tone e @tonejs/midi e costruisce il motore. Idempotente. */
  warmUp() {
    if (this.loading) return this.loading;
    if (this.status === 'failed') return Promise.resolve(false);
    this.status = 'loading';
    this.loading = (async () => {
      try {
        const [Tone, Midi] = await Promise.all([importTone(), importMidi().catch(() => null)]);
        if (!Tone) throw new Error('Tone non caricato');
        this.engine = createAudioEngine({ Tone, Midi });
        // Il contesto si sblocca dentro un gesto: qui si tenta, senza aspettare,
        // perché una promessa mai risolta lascerebbe il bridge in caricamento.
        this.engine.initAudio?.().catch?.(() => {});
        this.engine.setMuted?.(this.muted);
        this.status = 'ready';
        // La prima richiesta arrivata durante il caricamento va eseguita ora.
        const pending = this.pending;
        this.pending = null;
        if (pending?.kind === 'chart' && pending.track) {
          this.engine.playChartLevel?.(pending.track, pending.options);
          this.onEngineReady?.(pending);
        } else if (pending?.kind === 'level' && pending.music) {
          this.engine.playPatternLevel?.(pending.music);
          this.onEngineReady?.(pending);
        } else if (this.wantRemix) {
          this.engine.playMenuRemix?.();
        } else if (this.wantMenu) {
          this.engine.playMenuMusic?.();
        }
        return true;
      } catch (error) {
        this.status = 'failed';
        this.engine = null;
        console.warn('audio: motore retro non disponibile, resta il sintetizzatore WebAudio', error);
        try { this.onEngineFailed?.(error); } catch { /* chi ascolta non deve rompere il bridge */ }
        return false;
      }
    })();
    return this.loading;
  },

  isReady() {
    return this.status === 'ready' && Boolean(this.engine);
  },

  /**
   * True se il banco retro sta suonando davvero. Il player della home lo usa
   * per far avanzare il cursore solo quando c'è musica: prima del primo gesto
   * il contesto è sospeso e una barra che corre da sola mentirebbe.
   */
  isPlayingMusic() {
    return Boolean(this.isReady() && this.engine?.isPlayingMusic?.());
  },

  /**
   * Da chiamare a ogni gesto utente: sblocca il contesto e, se la musica
   * desiderata non sta suonando (primo avvio o autoplay bloccato), la avvia.
   */
  resume() {
    if (!this.isReady()) return false;
    this.engine.initAudio?.().catch?.(() => {});
    if (this.engine.isPlayingMusic?.()) return true;
    const pending = this.pending;
    if (pending?.kind === 'chart' && pending.track) {
      this.engine.playChartLevel?.(pending.track, pending.options);
      this.onEngineReady?.(pending);
    } else if (pending?.kind === 'level' && pending.music) {
      this.engine.playPatternLevel?.(pending.music);
      this.onEngineReady?.(pending);
    } else if (this.wantRemix) {
      this.engine.playMenuRemix?.();
    } else if (this.wantMenu) {
      this.engine.playMenuMusic?.();
    }
    return true;
  },

  /**
   * Musica della home. Restituisce true se la sta suonando Tone, false se il
   * gioco deve usare il motore di riserva.
   */
  menuMusic(on) {
    this.wantMenu = Boolean(on);
    if (on) this.wantRemix = false;
    else { this.pending = null; this.wantRemix = false; }
    if (!this.isReady()) return false;
    if (on) this.engine.playMenuMusic?.();
    else this.engine.stopMusic?.();
    return true;
  },

  /**
   * Remix drum and bass del tema della home. Spegne la richiesta del tema
   * normale, se no il prossimo gesto utente rimetterebbe il boom bap.
   */
  menuRemix(on = true) {
    this.wantMenu = false;
    this.wantRemix = Boolean(on);
    if (!this.isReady()) return false;
    if (on) this.engine.playMenuRemix?.();
    else this.engine.stopMusic?.();
    return true;
  },

  /** Musica di livello dai dati procedurali: true se suona il motore retro. */
  playPatternLevel(music) {
    if (!music) return false;
    if (!this.isReady()) {
      this.pending = { kind: 'level', music };
      return false;
    }
    this.engine.playPatternLevel?.(music);
    return true;
  },

  /**
   * Musica di livello da un giro già calcolato (il brano di zona 0). Gli eventi
   * sono in secondi e il motore non deve ricavare nulla: se non è pronto, la
   * richiesta resta in attesa come per le griglie procedurali.
   */
  playChartLevel(track, options) {
    if (!track) return false;
    if (!this.isReady()) {
      this.pending = { kind: 'chart', track, options };
      return false;
    }
    this.engine.playChartLevel?.(track, options);
    return true;
  },

  /** Musica di livello da MIDI: richiede @tonejs/midi già caricato. */
  async playMidiLevel(url, options) {
    if (!this.isReady()) await this.warmUp();
    if (!this.isReady()) return false;
    try {
      await this.engine.playMidiLevel?.(url, options);
      return true;
    } catch (error) {
      console.warn('audio: MIDI non avviato', error);
      return false;
    }
  },

  stopMusic() {
    this.pending = null;
    this.engine?.stopMusic?.();
  },

  /**
   * Sposta la riproduzione corrente a un secondo: la barra dell'OST è anche un
   * cursore. Non cambia la traccia, quindi non tocca il banco né i timbri.
   */
  seekMusic(seconds) {
    if (!this.isReady()) return false;
    const value = this.engine?.seekMusic?.(seconds);
    return Number.isFinite(value) ? value : false;
  },

  /** Pausa e ripresa del solo trasporto musicale, per il pulsante play. */
  pauseMusic() {
    if (!this.isReady()) return false;
    return Boolean(this.engine?.pauseMusic?.());
  },

  resumeMusic() {
    if (!this.isReady()) return false;
    return Boolean(this.engine?.resumeMusic?.());
  },

  /**
   * Spettro 0..1 per il visualizer dell'OST: null se il motore retro non c'è o
   * se la sua versione di Tone non ha l'analyser. Chi chiama decide il ripiego.
   */
  spectrum(size = 32) {
    if (!this.isReady()) return null;
    return this.engine?.getSpectrum?.(size) ?? null;
  },

  /** Filtro a 400 Hz in acqua o in pausa. */
  pauseMuffle(on) {
    this.engine?.setUnderwaterMode?.(Boolean(on));
  },

  setMuted(isMuted) {
    this.muted = Boolean(isMuted);
    this.engine?.setMuted?.(this.muted);
  },

  /**
   * Da assegnare a `audio.toneSfx`: se restituisce true il vecchio motore non
   * suona nulla, perché l'effetto è già partito sul banco campionato.
   */
  sfxName(name) {
    if (!this.isReady()) return false;
    const mapped = SFX_MAP[name];
    if (!mapped) return false;
    return Boolean(this.engine.playSfx?.(mapped));
  },

  getState() {
    return {
      status: this.status,
      muted: this.muted,
      wantMenu: this.wantMenu,
      engine: this.engine?.getState?.() ?? null,
    };
  },
};

export default audioBridge;
