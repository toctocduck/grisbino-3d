// Schermata: Salvataggi su file. Estratta da src/main.js.
//
// Confine: tutto ciò che arriva da fuori passa da `api` (stato condiviso,
// contenitori delle scene, funzioni delle altre schermate). Qui dentro non
// c'è nessun riferimento al bootstrap: se serve qualcosa, si aggiunge ad api.
import { buildSaveFile, parseSaveFile, saveFileName } from '../savefile.js';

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
  if (g.state === 'saves') ui.renderMenu(progress, api.launchLevel, api.launchMinigame, api.openBossRushPanel);
}
document.getElementById('btn-save-download')?.addEventListener('click', downloadSave);
document.getElementById('btn-save-load')?.addEventListener('click', () => saveFileInput?.click());
saveFileInput?.addEventListener('change', () => {
  const file = saveFileInput.files?.[0];
  importSaveFile(file);
  saveFileInput.value = '';
});
  return { completedCount, downloadSave, saveFileInput };
}
