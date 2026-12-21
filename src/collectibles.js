// Collezionabili: quattro cimeli per regione, sparsi in modo deterministico su
// tre (o quattro) tappe. Ogni livello ne nasconde una selezione; con cinque
// tappe per regione tutti i cimeli della regione diventano raggiungibili.

export const COLLECTIBLE_SETS = {
  band: [
    { slug: 'plettro', name: 'Plettro di Alex', desc: 'Plettro consumato da un lato solo. Alex giura che suona meglio così.' },
    { slug: 'flauto', name: 'Flauto stonato di Joe', desc: 'Flauto dolce con un foro otturato dalla cera. Stona in modo riconoscibile.' },
    { slug: 'scontrino', name: 'Scontrino del Gattone', desc: 'Scontrino illeggibile del bar di Paolone. Cifra totale: una sbvrropizza.' },
    { slug: 'corda', name: 'Corda di riserva', desc: 'Corda di basso arrugginita, tenuta in tasca per scaramanzia.' },
  ],
  lodigiani: [
    { slug: 'candela', name: 'Candela della magione', desc: 'Candela che si riaccende da sola. Nessuno ha mai voluto approfondire.' },
    { slug: 'chiave', name: 'Chiave dei gioielli', desc: 'Chiave senza serratura: Giorgio le conserva tutte, per equilibrio.' },
    { slug: 'manoscritto', name: 'Manoscritto illeggibile', desc: 'Pagine fitte di note a margine. La nota più frequente è «boh».' },
    { slug: 'badile', name: 'Badile da interni', desc: 'Badile di Luca, versione da salotto. Ancora sporco di terra.' },
  ],
  natale: [
    { slug: 'caramella', name: 'Caramella di ghirlanda', desc: 'Caramella appiccicata alla carta regalo sbagliata. Sapore: rosso.' },
    { slug: 'babà', name: 'Babà del re dei sogni', desc: 'Babà sopravvissuto a un trasporto discusso. Bagnato a puntino.' },
    { slug: 'lumino', name: 'Lumino di Susina', desc: 'Lumino storto con la fiamma perennemente bassa, come la pazienza.' },
    { slug: 'glassa', name: 'Frammento di glassa', desc: 'Scheggia di glassa del Fantasma. Fredda, dolce, vagamente vendicativa.' },
  ],
  sogni: [
    { slug: 'lanterna', name: 'Lanterna del sentiero', desc: 'Lanterna che indica la strada giusta solo a chi ha già sbagliato.' },
    { slug: 'rossetto', name: 'Rossetto della mantide', desc: 'Rossetto trovato dopo il pedaggio. Colore: «complimento sbiadito».' },
    { slug: 'pagina', name: 'Pagina del multiverso', desc: 'Pagina ancora bianca. Se la scrivi, ci finisci dentro: non scriverla.' },
    { slug: 'ghianda', name: 'Ghianda di Sindacopo', desc: 'Ghianda che convoca riunioni. Odore di verbale e di bosco bagnato.' },
  ],
  west: [
    { slug: 'distintivo', name: 'Distintivo di Ciriaco', desc: 'Distintivo di sceriffo onorario, trovato sotto un tavolo del saloon.' },
    { slug: 'bottiglia', name: 'Sbvrrobirra sospetta', desc: 'Bottiglia con qualcosa dentro che non è birra. Il coyote non risponde.' },
    { slug: 'clacson', name: 'Clacson di Matteo', desc: 'Clacson che suona da solo le prime note della sigla della band.' },
    { slug: 'sogno', name: 'Sogno luminoso', desc: 'Barattolo di sogni di contrabbando. Luccica e scalda le mani.' },
  ],
  torneo: [
    { slug: 'ganascia', name: 'Ganascia d’oro', desc: 'Trofeo del torneo, fuso con materiale di recupero. Pesa più del previsto.' },
    { slug: 'sedia', name: 'Sedia di Sandrone', desc: 'Sedia di design che regge tutto tranne un gatto. Collaudo interrotto.' },
    { slug: 'cintura', name: 'Cintura delle Quattro Ganasce', desc: 'Cintura di plastica con la scritta «campione» incisa male.' },
    { slug: 'bottone', name: 'Bottone del night club', desc: 'Bottone della camicia di un coccodrillo, trovato sotto la consolle.' },
  ],
  indagini: [
    { slug: 'taccuino', name: 'Taccuino di Stefano', desc: 'Taccuino con un solo indizio scritto tre volte e una lista della spesa.' },
    { slug: 'lettera', name: 'Lettera di Elena', desc: 'Lettera con sei indizi e una nota a margine: «te l’avevo detto».' },
    { slug: 'cavo', name: 'Cavo dei server', desc: 'Cavo di rete piegato a nodo. Alex dice che è «una configurazione».' },
    { slug: 'gondola', name: 'Modellino di gondola', desc: 'Gondola in scala di Bepi. Non galleggia, ma il remo funziona.' },
  ],
  silicio: [
    { slug: 'antenna', name: 'Antenna 5G portatile', desc: 'Antenna tascabile che prende cinque tacche e nessun senso.' },
    { slug: 'teglia', name: 'Teglia di Paolone', desc: 'Teglia con tracce di sbvrropizza e di morsi non umani.' },
    { slug: 'scaglia', name: 'Scaglia di coccodrillo', desc: 'Scaglia caduta durante una recrudescenza. Ancora tiepida.' },
    { slug: 'lacrima', name: 'Lacrima di coccodrillo', desc: 'Lacrima in provetta, raccolta da Elena per la scientificità.' },
  ],
  carpaneto: [
    { slug: 'campana', name: 'Campanella del monastero', desc: 'Campanella che suona alle ore sbagliate, con convinzione.' },
    { slug: 'monopattino', name: 'Monopattino segreto', desc: 'Arma segreta di Frate Ivan. Freni: nessuno. Fede: molta.' },
    { slug: 'rosario', name: 'Rosario di sbvrropizza', desc: 'Corona di molliche benedette. Si consuma durante le funzioni lunghe.' },
    { slug: 'statua', name: 'Statua di Santa Bonarda', desc: 'Statuetta che veglia e non fa nulla, come da statuto.' },
  ],
  finale: [
    { slug: 'pupazzo', name: 'Razzo pupazzo', desc: 'Modellino del razzo di Alex. Ha la forma di un pupazzo e la spinta di un sogno.' },
    { slug: 'badile', name: 'Super ScvreBadile', desc: 'Badile potenziato, con adesivo della band e un’ammaccatura importante.' },
    { slug: 'bob', name: 'Bob senza freni', desc: 'Slitta del Benaco. I freni non sono mai esistiti, quindi non mancano.' },
    { slug: 'brochure', name: 'Brochure del Magnate', desc: 'Pieghevole sulla colonizzazione di Marte. Usata come sottobicchiere.' },
  ],
  'legacy-gossolombolo': [
    { slug: 'megafono', name: 'Megafono della sindaca', desc: 'Megafono del Megawammer. Ancora caldo di comizio.' },
    { slug: 'verbale', name: 'Verbale comunale', desc: 'Delibera che vieta la musica in piazza. Firmata con una zampa.' },
    { slug: 'buca', name: 'Buca campione', desc: 'Campione di asfalto di una buca storica. La città ne è orgogliosa.' },
    { slug: 'manifesto', name: 'Manifesto elettorale', desc: 'Manifesto di Taraskatia, con la faccia già sfregiata dai baffi altrui.' },
  ],
  'legacy-carpaneto': [
    { slug: 'incenso', name: 'Incenso dei neo-bigotti', desc: 'Incenso che copre l’odore del pranzo, reato previsto dalla Via.' },
    { slug: 'campanone', name: 'Campanone dei colli', desc: 'Campana che suona da sola quando qualcuno dice «pax».' },
    { slug: 'sandalo', name: 'Sandalo di Frate Ivan', desc: 'Sandalo consumato sul lato della pazienza, cioè tutto.' },
    { slug: 'pergamena', name: 'Pergamena della Via', desc: 'Pergamena con la regola numero uno: mangiare prima di combattere.' },
  ],
  'legacy-pittolo': [
    { slug: 'guanto', name: 'Guanto di Brisé', desc: 'Guanto del gatto vendicativo. Odore di vendetta e di polvere.' },
    { slug: 'insegna', name: 'Insegna del saloon', desc: 'Insegna del Dream Saloon, staccata durante un trambusto.' },
    { slug: 'coyote', name: 'Dente di coyote', desc: 'Dente trovato nella sbvrrobirra. Nessuno ha chiesto di chi sia.' },
    { slug: 'stella', name: 'Stella da sceriffo', desc: 'Stella di latta di Ciriaco, lucidata con la saliva.' },
  ],
  'legacy-rapanui': [
    { slug: 'moai', name: 'Moai tascabile', desc: 'Moai in pietra pomice. Guarda verso il 5G con aria critica.' },
    { slug: 'sim', name: 'Scheda SIM rituale', desc: 'Scheda del culto, senza credito e senza dèi.' },
    { slug: 'flauto', name: 'Flauto fuso col 5G', desc: 'Flauto attraversato dal segnale. Suona e vibra insieme.' },
    { slug: 'antenna', name: 'Antenna dell’isola', desc: 'Pezzo di antenna caduta dopo la sconfitta del cultista.' },
  ],
  'legacy-marte': [
    { slug: 'droni', name: 'Drone disoccupato', desc: 'Drone del Magnate, fermo per noia. Cerca nuove istruzioni.' },
    { slug: 'brochure', name: 'Brochure coloniale', desc: 'Pieghevole con la parola «opportunità» ripetuta undici volte.' },
    { slug: 'polvere', name: 'Polvere rossa', desc: 'Campione di suolo marziano. Si attacca ovunque e non si toglie.' },
    { slug: 'bob', name: 'Bob da colonia', desc: 'Slitta della pista ghiacciata, con un adesivo del Magnate staccato.' },
  ],
};

/** Regione di appartenenza dei collezionabili di un livello. */
export function collectibleRegion(level) {
  if (!level?.id) return null;
  if (level.legacy) return `legacy-${level.id}`;
  const match = /^(.*)-\d+$/.exec(level.id);
  return match ? match[1] : level.id;
}

/** Elenco piatto di tutti i cimeli, con id stabile «regione/slug». */
export const COLLECTIBLES = Object.entries(COLLECTIBLE_SETS).flatMap(([region, items]) => items.map((item, index) => ({
  id: `${region}/${item.slug}`,
  region,
  index,
  name: item.name,
  desc: item.desc,
})));

const BY_ID = new Map(COLLECTIBLES.map((item) => [item.id, item]));

export function collectibleById(id) {
  return BY_ID.get(id) || null;
}

/**
 * Cimeli nascosti in un livello. Tre per le tappe normali, quattro per i
 * livelli dell'Archivio; la rotazione garantisce la copertura della regione.
 */
export function collectiblesForLevel(level) {
  const region = collectibleRegion(level);
  const set = COLLECTIBLE_SETS[region];
  if (!set || !set.length) return [];
  const slot = Math.max(1, Number(level.levelInBlock) || 1) - 1;
  const count = level.legacy ? Math.min(4, set.length) : Math.min(3, set.length);
  const out = [];
  for (let i = 0; i < count; i++) {
    const index = level.legacy ? i : (slot + i) % set.length;
    const item = set[index];
    if (!item) continue;
    const id = `${region}/${item.slug}`;
    if (out.some((entry) => entry.id === id)) continue;
    out.push({ id, region, index, name: item.name, desc: item.desc });
  }
  return out;
}

/** Riassunto per il menu: totale, trovati e dettaglio per regione. */
export function collectionSummary(progress) {
  const found = progress?.collectibles && typeof progress.collectibles === 'object' ? progress.collectibles : {};
  const regions = {};
  let total = 0, taken = 0;
  for (const item of COLLECTIBLES) {
    const bucket = regions[item.region] || (regions[item.region] = { total: 0, found: 0 });
    bucket.total++;
    total++;
    if (found[item.id] === true) { bucket.found++; taken++; }
  }
  return { total, found: taken, regions, missing: total - taken };
}

/** Registra un cimelé nel progresso. Restituisce true se era nuovo. */
export function recordCollectible(progress, id) {
  if (!progress || typeof progress !== 'object') return false;
  if (!BY_ID.has(id)) return false;
  if (!progress.collectibles || typeof progress.collectibles !== 'object') progress.collectibles = {};
  if (progress.collectibles[id] === true) return false;
  progress.collectibles[id] = true;
  return true;
}
