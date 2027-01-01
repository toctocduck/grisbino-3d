// Costruisce CHANGELOG.md dalla storia del repository.
//
// La fonte è `git log`: ogni commit diventa una riga, con la versione che
// `package.json` dichiarava in quel momento. `npm run changelog` riscrive il
// file intero, quindi il changelog non invecchia come un elenco scritto a mano.
//
// Le sezioni sono le linee di versione (0.111, 0.110, …), dalla più recente
// alla più vecchia; i rilasci di riparazione della stessa linea restano nella
// stessa sezione, in ordine di commit. I merge dei pull request sono esclusi:
// non portano modifiche proprie, solo quelle dei commit che portano dentro.
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(REPO, 'CHANGELOG.md');

const git = (command) => execSync(command, { cwd: REPO, encoding: 'utf8', maxBuffer: 1e8 });

const rows = git('git log --no-merges --reverse --format=%H%x09%ad%x09%s --date=short')
  .trim().split('\n').map((line) => {
    const [h, d, s] = line.split('\t');
    let v = '0.0.0';
    try { v = JSON.parse(git(`git show ${h}:package.json`)).version; } catch { /* commit senza package.json */ }
    return { h, d, s, v };
  });

/**
 * Messaggio leggibile: via i prefissi che ripetono la sezione (`0.42.0:`,
 * `feat:`, `[1/2]`), via il punto finale, iniziale maiuscola sulla prosa.
 * Un identificatore (`handleDeath:`) resta com'è: la maiuscola lo falserebbe.
 */
const clean = (raw) => {
  let s = raw;
  s = s.replace(/\s*\(v?\d+\.\d+(\.\d+)?\)\s*$/, '');
  s = s.replace(/\s*\[\d+\/\d+\]\s*$/, '');
  s = s.replace(/^v?\d+\.\d+(\.\d+)?(\s*\(\d+\/\d+\))?\s*:\s*/, '');
  s = s.replace(/^(\d+\.\d+\.\d+)\s+/, '');
  s = s.replace(/^(feat|fix|docs|refactor|test|chore|style|perf|build|ci)(\([^)]*\))?:\s*/i, '');
  s = s.replace(/\s*\((?:v?\d+\.\d+\.\d+)\)\s*/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/[;,.]$/, '').trim();
  if (!s) return raw;
  const firstWord = s.split(/[\s:]/)[0].replace(/[;,]+$/, '');
  return /^[a-zàèéìòù']+$/.test(firstWord) ? s.charAt(0).toUpperCase() + s.slice(1) : s;
};

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

const itDate = (iso) => {
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${MESI[Number(m) - 1]} ${y}`;
};

// Una sezione per linea di versione: 0.34.0 e 0.34.1 finiscono insieme in 0.34.
const groups = new Map();
for (const c of rows) {
  const [, major = '0', minor = '0'] = c.v.match(/^(\d+)\.(\d+)\./) || [];
  const key = `${major}.${minor}`;
  if (!groups.has(key)) groups.set(key, { key, commits: [] });
  groups.get(key).commits.push({ ...c, text: clean(c.s) });
}

const versionsOf = (group) => [...new Set(group.commits.map((c) => c.v))]
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

const heading = (group) => {
  const versions = versionsOf(group);
  const dates = [...new Set(group.commits.map((c) => c.d))].sort();
  const first = itDate(dates[0]);
  const last = itDate(dates[dates.length - 1]);
  let when = first;
  if (first !== last) {
    const [dayA, monthA, yearA] = first.split(' ');
    const [dayB, monthB, yearB] = last.split(' ');
    when = monthA === monthB && yearA === yearB ? `${dayA}–${dayB} ${monthB} ${yearB}` : `${first} – ${last}`;
  }
  const label = versions.length === 1
    ? versions[0]
    : `${versions[0]} → ${versions[versions.length - 1]}`;
  return `## ${label} — ${when}`;
};

const ordered = [...groups.values()].sort((a, b) => {
  const [aMajor, aMinor] = a.key.split('.').map(Number);
  const [bMajor, bMinor] = b.key.split('.').map(Number);
  return bMajor - aMajor || bMinor - aMinor;
});

const total = rows.length;
const days = new Set(rows.map((c) => c.d)).size;
let out = `# Cambiamenti

Storia del progetto, commit per commit: ${total} modifiche in ${days} giorni di lavoro, dalla prima riga alla ${rows.at(-1).v}.

Le sezioni sono le linee di versione, dalla più recente alla più vecchia; una freccia (\`0.9.0 → 0.9.1\`) indica che dentro la sezione ci sono più rilasci di riparazione. Ogni riga è un commit: identificatore abbreviato, versione esatta in cui è entrato, cosa è cambiato. La versione è quella che \`package.json\` dichiarava in quel commit, quindi un commit che chiude un rilascio compare nella versione che ha appena pubblicato, non in quella precedente.

Il file si rigenera dalla storia con \`npm run changelog\`, non si scrive a mano. I commit di merge dei pull request sono esclusi perché non portano modifiche proprie; i messaggi sono riportati come sono stati scritti, tolti solo i prefissi ridondanti (\`0.42.0:\`, \`feat:\`, \`[1/2]\`) e il punto finale.

Il \`README.md\` descrive il gioco: qui c'è solo cosa è cambiato e quando.

`;

for (const group of ordered) {
  out += `${heading(group)}\n\n`;
  for (const c of [...group.commits].reverse()) {
    out += `- \`${c.h.slice(0, 7)}\` · ${c.v} — ${c.text}\n`;
  }
  out += '\n';
}

writeFileSync(OUT, out);
console.log(`CHANGELOG.md: ${total} commit, ${ordered.length} sezioni, ${new Set(rows.map((c) => c.v)).size} versioni`);
