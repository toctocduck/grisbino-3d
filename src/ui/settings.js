import { $, element } from './dom.js';
import { FONTS, fontById, fontCssUrl, fontStack, fontsCssUrl } from '../fonts.js';
import { difficultyChoices, loadDifficulty, loadSettings, saveDifficulty, saveFont } from '../settings.js';
import { difficultyLine, gameDifficulty } from '../difficulty.js';

// Il collegamento che carica il carattere del gioco: quello di serie sta già in
// index.html con l'id, gli altri si caricano riscrivendo il suo href. Una sola
// famiglia per volta, non undici.
const MAIN_LINK_ID = 'font-main';
// L'etichetta corta sotto il nome della difficoltà: dice a chi è destinata
// senza ripetere la nota intera, che sta sotto la fila dei pulsanti.
const DIFFICULTY_TAGS = Object.freeze({
  facile: 'per cominciare',
  normale: 'di serie',
  duro: 'senza sconti',
});
// Le anteprime hanno bisogno di tutte le famiglie insieme: un collegamento a
// parte, creato la prima volta che si apre il pannello.
const PREVIEW_LINK_ID = 'font-previews';

/**
 * Scrive pila e dimensione su un nodo qualsiasi: la usano i pulsanti della
 * griglia e l'anteprima. Il documento passa dalle variabili CSS, perché una
 * regola sola in style.css le distribuisce a tutto il resto.
 */
function paintNode(node, font) {
  if (!node?.style) return null;
  node.style.fontFamily = fontStack(font);
  node.style.fontSizeAdjust = String(font.adjust);
  if (node.dataset) node.dataset.font = font.id;
  return font.id;
}

// Schermata settings: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const settingsScreen = {
  /**
   * Applica un carattere al gioco intero. Non salva niente: chi chiama decide
   * se la scelta è definitiva (pannello) o solo temporanea (anteprima).
   *
   * La pila e la dimensione passano da due proprietà CSS su <html>, così una
   * sola regola in style.css le usa ovunque; `data-font` resta per il CSS che
   * vuole distinguere un carattere in particolare senza duplicare la pila.
   */
  applyFont(id) {
    const font = fontById(id);
    const root = globalThis.document?.documentElement;
    if (root?.style?.setProperty) {
      root.style.setProperty('--font-ui', fontStack(font));
      root.style.setProperty('--font-adjust', String(font.adjust));
    }
    if (root?.dataset) root.dataset.font = font.id;
    const link = $(MAIN_LINK_ID);
    const href = fontCssUrl(font);
    if (link?.setAttribute && link.getAttribute?.('href') !== href) link.setAttribute('href', href);
    return font.id;
  },

  /**
   * Carica tutte le famiglie, una volta sola: senza i file veri i pulsanti del
   * pannello mostrerebbero tutti lo stesso carattere di riserva. Se il nodo
   * esiste già non si tocca niente, quindi aprire e chiudere il pannello non
   * riscarica nulla.
   */
  ensurePreviewFonts() {
    const doc = globalThis.document;
    if (!doc?.head || !doc.createElement) return null;
    const existing = doc.getElementById?.(PREVIEW_LINK_ID);
    if (existing) return existing;
    const link = doc.createElement('link');
    link.id = PREVIEW_LINK_ID;
    link.rel = 'stylesheet';
    link.href = fontsCssUrl();
    doc.head.appendChild(link);
    return link;
  },

  /**
   * Le tre difficoltà dell'AI: un pulsante per profilo, quello scelto acceso.
   * Non tocca il Duello Mandello, che ha la sua scelta nel suo pannello.
   */
  renderSettingsDifficulty(selected = loadDifficulty()) {
    const host = $('settings-diff');
    if (!host) return [];
    const current = gameDifficulty(selected).id;
    host.replaceChildren();
    for (const preset of difficultyChoices()) {
      const button = element('button', 'settings-diff-choice');
      button.type = 'button';
      button.dataset.diff = preset.id;
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-checked', preset.id === current ? 'true' : 'false');
      button.classList.toggle('active', preset.id === current);
      button.title = preset.note;
      button.append(
        element('span', 'settings-diff-name', preset.label),
        element('span', 'settings-diff-tag', DIFFICULTY_TAGS[preset.id] || ''),
      );
      button.addEventListener('click', () => { button.blur?.(); this.setDifficulty(preset.id); });
      host.appendChild(button);
    }
    this.paintDifficultyNote(current);
    return difficultyChoices().map((preset) => preset.id);
  },

  /** La riga che spiega cosa cambia con la difficoltà accesa. */
  paintDifficultyNote(id) {
    const preset = gameDifficulty(id);
    const note = $('settings-diff-note');
    if (note) {
      note.textContent = difficultyLine(preset.id);
      if (note.dataset) note.dataset.diff = preset.id;
    }
    return preset.id;
  },

  /**
   * Sceglie una difficoltà: la salva e sposta la spunta. Il valore vale dalla
   * prossima tappa, perché il profilo si legge quando parte la partita: i
   * nemici già in scena non cambiano regole sotto ai piedi di chi combatte.
   */
  setDifficulty(id) {
    const chosen = saveDifficulty(id);
    const host = $('settings-diff');
    for (const button of host?.querySelectorAll?.('.settings-diff-choice') || []) {
      const on = button.dataset?.diff === chosen;
      button.setAttribute?.('aria-checked', on ? 'true' : 'false');
      button.classList?.toggle('active', on);
    }
    this.paintDifficultyNote(chosen);
    return chosen;
  },

  /**
   * Un pulsante per carattere, ognuno disegnato col carattere che propone:
   * l'anteprima è il pulsante stesso, non una riga di testo a parte. Il nome
   * resta leggibile perché ogni voce ha anche la sua etichetta scritta.
   */
  renderSettingsFonts(selected = loadSettings().font) {
    const host = $('settings-fonts');
    if (!host) return [];
    const current = fontById(selected).id;
    host.replaceChildren();
    for (const font of FONTS) {
      const button = element('button', 'settings-font');
      button.type = 'button';
      button.dataset.font = font.id;
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-checked', font.id === current ? 'true' : 'false');
      button.classList.toggle('active', font.id === current);
      button.title = font.note;
      const sample = element('span', 'settings-font-sample', 'Grisbino');
      const name = element('span', 'settings-font-name', font.label);
      button.append(sample, name);
      // Il pulsante intero e il campione portano la stessa pila: il nome resta
      // in Courier per la regola .settings-font-name, che vince sull'eredità.
      paintNode(button, font);
      paintNode(sample, font);
      button.addEventListener('click', () => { button.blur?.(); this.setFont(font.id); });
      host.appendChild(button);
    }
    this.paintSettingsPreview(current);
    return FONTS.map((font) => font.id);
  },

  /** L'anteprima grande sotto la griglia: il carattere scelto, non tutti. */
  paintSettingsPreview(id) {
    const font = fontById(id);
    paintNode($('settings-preview'), font);
    const title = $('settings-preview-title');
    if (title) { title.textContent = 'Grisbino'; paintNode(title, font); }
    const text = $('settings-preview-text');
    if (text) {
      text.textContent = 'Il gatto grigio col cilindro attraversa le cinque zone: 0123456789, à è é ì ò ù, «citazione».';
      paintNode(text, font);
    }
    const note = $('settings-preview-note');
    if (note) { note.textContent = `${font.label}: ${font.note}`; paintNode(note, font); }
    return font.id;
  },

  /**
   * Sceglie un carattere dal pannello: lo applica subito e lo salva. Il clic
   * deve avere un effetto visibile immediato, altrimenti sembra che non sia
   * successo niente.
   */
  setFont(id) {
    const chosen = this.applyFont(id);
    saveFont(chosen);
    const host = $('settings-fonts');
    for (const button of host?.querySelectorAll?.('.settings-font') || []) {
      const on = button.dataset?.font === chosen;
      button.setAttribute?.('aria-checked', on ? 'true' : 'false');
      button.classList?.toggle('active', on);
    }
    this.paintSettingsPreview(chosen);
    return chosen;
  },

  /** Apre il pannello: font caricati, griglia costruita, anteprima accesa. */
  openSettings() {
    this.ensurePreviewFonts();
    const font = this.applyFont(loadSettings().font);
    this.renderSettingsFonts(font);
    this.renderSettingsDifficulty(loadDifficulty());
    this.show(this.settings, true);
    return font;
  },
};
