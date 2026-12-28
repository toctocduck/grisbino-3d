// Schermata: Salvataggi su file. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { buildSaveFile, parseSaveFile, saveFileName } from '../savefile.js';
import { resetProgressInPlace } from '../progression.js';

export function createSaveScreen(api) {
  const { g, persist, progress, ui } = api;
/* ---------- salvataggi su file ---------- */
const saveFileInput = document.getElementById('save-file');
function completedCount() {
  return Object.values(progress.best || {}).filter((entry) => entry?.done === true).length;
}
function downloadSave() {
  const date = new Date();
  const text = buildSaveFile(progress, { date });
  const name = saveFileName(progress, date);
  try {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    ui.setSaveStatus(`Scaricato ${name}: ${completedCount()} livelli completati, ${progress.friends.length} amici, ${Object.keys(progress.collectibles || {}).length} cimeli.`, 'ok');
  } catch {
    ui.setSaveStatus('Download non riuscito in questo browser.', 'bad');
  }
}
async function importSaveFile(file) {
  if (!file) return;
  let text = '';
  try { text = await file.text(); } catch { ui.setSaveStatus('Lettura del file non riuscita.', 'bad'); return; }
  const result = parseSaveFile(text);
  if (!result.ok) { ui.setSaveStatus(`Salvataggio rifiutato: ${result.error}`, 'bad'); return; }
  for (const key of Object.keys(progress)) delete progress[key];
  Object.assign(progress, result.progress);
  persist();
  ui.setSaveStatus(`Caricato: ${completedCount()} livelli completati, ${progress.friends.length} amici, ${Object.keys(progress.collectibles || {}).length} cimeli.`, 'ok');
  if (g.state === 'saves') ui.renderMenu(progress, api.playLevel, api.launchMinigame, api.openBossRushPanel);
}
document.getElementById('btn-save-download')?.addEventListener('click', downloadSave);
document.getElementById('btn-save-load')?.addEventListener('click', () => saveFileInput?.click());
saveFileInput?.addEventListener('change', () => {
  const file = saveFileInput.files?.[0];
  importSaveFile(file);
  saveFileInput.value = '';
});

/* ---------- azzeramento dei progressi ---------- */
// Tre passaggi e non uno: il primo pulsante apre l'avviso, «Annulla» lo
// richiude, solo «Sì, cancella tutto» tocca i dati. Un pulsante unico che
// cancella al primo clic è il modo più facile di perdere una partita intera.
const resetAskButton = document.getElementById('btn-progress-reset');
const resetYesButton = document.getElementById('btn-progress-reset-yes');
const resetNoButton = document.getElementById('btn-progress-reset-no');
const resetConfirmBox = document.getElementById('progress-reset-confirm');

function askProgressReset() {
  ui.setResetConfirm(true);
  // Il fuoco va su «Annulla»: chi preme Invio due volte non cancella niente.
  resetNoButton?.focus?.();
  ui.setSaveStatus('Conferma l’azzeramento o annulla: finora non è stato cancellato nulla.', '');
}

function cancelProgressReset() {
  ui.setResetConfirm(false);
  ui.setSaveStatus('Nessun progresso cancellato.', '');
  resetAskButton?.focus?.();
}

function confirmProgressReset() {
  // Si azzera l'oggetto condiviso, non la variabile: `progress` è lo stesso
  // riferimento in tutte le schermate e nel salvataggio rapido.
  resetProgressInPlace(progress);
  // La sessione non deve portarsi dietro gli amici liberati e la zona in corso
  // della partita appena cancellata.
  g.zoneKey = ''; g.zoneFreed = []; g.fallenAvatars = []; g.usedAvatars = [];
  g.zoneAvatar = null; g.zoneLives = null; g.teamPick = [];
  g.levelIndex = 0; g.slices = 0; g.kills = 0; g.time = 0;
  persist();
  ui.setResetConfirm(false);
  ui.setSaveStatus('Progressi azzerati: si riparte dalla prima lezione, con Grisbino scalzo.', 'ok');
  // Il menu dietro al pannello deve dire la verità subito: niente «Continua»,
  // niente ondate accese, contatori a zero.
  ui.renderMenu(progress, api.playLevel, api.launchMinigame, api.openBossRushPanel);
  resetAskButton?.focus?.();
}

resetAskButton?.addEventListener('click', askProgressReset);
resetNoButton?.addEventListener('click', cancelProgressReset);
resetYesButton?.addEventListener('click', confirmProgressReset);

  return { completedCount, downloadSave, saveFileInput, askProgressReset, cancelProgressReset, confirmProgressReset,
    resetAskButton, resetYesButton, resetNoButton, resetConfirmBox };
}
