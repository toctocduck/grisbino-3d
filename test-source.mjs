// Lettore dei sorgenti per i test: se un file e diventato una cartella di
// schermate, legge il file e tutti i pezzi. Il contratto di un test e la
// schermata intera, non il nome del file che la conteneva.
import { readFileSync, readdirSync } from 'node:fs';

export function readAll(url) {
  const text = readFileSync(url, 'utf8');
  const dir = new URL(String(url).replace(/\.js$/, '/'));
  try {
    const parts = readdirSync(dir).filter((name) => name.endsWith('.js')).sort();
    return text + '\n' + parts.map((name) => readFileSync(new URL(name, dir), 'utf8')).join('\n');
  } catch {
    return text;
  }
}

// Un test che guarda un'importazione non deve dipendere dal percorso relativo
// del file che la contiene: main.js e le sue schermate sono un solo contratto,
// e `./x.js` nel bootstrap diventa `../x.js` dentro src/main/.
export function importsFrom(text, name, file) {
  const escaped = file.replace(/^\.\//, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`import \\{[^}]*\\b${name}\\b[^}]*\\} from '(?:\\.\\.?/)?${escaped}';`).test(text);
}
