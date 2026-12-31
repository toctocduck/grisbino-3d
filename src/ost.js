// Catalogo dell'OST: le tracce musicali del gioco, raggruppate per zona.
//
// Non è un elenco scritto a mano che può invecchiare: si ricava da `LEVELS`,
// dai blocchi e dai brani trascritti, quindi una tappa aggiunta domani compare
// qui da sola. Non ci sono file audio da scaricare: la musica è tutta
// sintetizzata a runtime, e i tre brani scritti vivono già in
// `src/midi-charts.js` e `src/zone0-chart.js` dentro il bundle.
//
// Una traccia è un descrittore puro, senza audio e senza DOM: `kind` dice al
// gioco come farla suonare.
//   home    → il tema del menu (boom bap, 88 BPM, 32 battute)
//   chart   → un brano trascritto, con le note già in secondi
//   pattern → una griglia procedurale {root, bpm, pat} letta col kit della zona

import { LEVELS, INTRO_BLOCK, INTRO_LEVEL_COUNT, LEVEL_BLOCKS } from './levels.js';
import { DEFAULT_KIT, KITS, kitFor } from './audio-kits.js';
import {
  ZONE0_BARS, ZONE0_BEATS_PER_BAR, ZONE0_BPM, ZONE0_LENGTH, ZONE0_VARIANTS,
} from './zone0-chart.js';
import {
  MA_CHART_BARS, MA_CHART_BEATS_PER_BAR, MA_CHART_BPM, MA_CHART_LENGTH,
  MIDI_CHART_BARS, MIDI_CHART_BEATS_PER_BAR, MIDI_CHART_BPM, MIDI_CHART_LENGTH,
} from './midi-charts.js';
import { OPENING_TUNE, TRACK_TITLES } from './track-names.js';
import { DNB_BPM } from './dnb.js';
import { PATTERN_LOOPS, patternPassSeconds } from './audio-arranger.js';
import { MA_BARS, MA_REMIXES, maRemixSeconds } from './ma-remixes.js';
import { MARTE_FACTS, ROSSO_MARTE } from './marte-remix.js';
import { EPIC_BATTLE, EPIC_FACTS } from './finale-epic.js';
import { NOIR_CUE, NOIR_FACTS } from './noir-jazz.js';
import { MODAL_CUES, MODAL_FACTS, MODAL_BARS, MODAL_BEATS_PER_BAR, modalSeconds } from './modal-tracks.js';
import { modeLabel } from './modes.js';

/**
 * I titoli dei brani scritti, con la zona in cui nascono. I nomi stanno in
 * `track-names.js` perché devono essere gli stessi nei titoli di coda: due
 * elenchi separati divergono sempre.
 */
export const CHART_TITLES = {
  gto: { name: TRACK_TITLES.gto, sub: 'zona 1 · la prima versione del tema di Grisbino' },
  gt: { name: TRACK_TITLES.gt, sub: 'zona 1 · la seconda versione del tema di Grisbino' },
  ma: { name: TRACK_TITLES.ma, sub: 'il tema del mago, suona dove c’è Marie Antoine' },
};

/** Metadati dei brani scritti: niente eventi, solo quello che serve alla card. */
export const CHART_FACTS = {
  gto: { bpm: MIDI_CHART_BPM, bars: MIDI_CHART_BARS, beatsPerBar: MIDI_CHART_BEATS_PER_BAR, seconds: MIDI_CHART_LENGTH },
  gt: { bpm: MIDI_CHART_BPM, bars: MIDI_CHART_BARS, beatsPerBar: MIDI_CHART_BEATS_PER_BAR, seconds: MIDI_CHART_LENGTH },
  ma: { bpm: MA_CHART_BPM, bars: MA_CHART_BARS, beatsPerBar: MA_CHART_BEATS_PER_BAR, seconds: MA_CHART_LENGTH },
};

/** Il tema della home: le costanti stanno qui perché il menu le usa così. */
export const HOME_THEME = { bpm: 88, bars: 32, kit: DEFAULT_KIT, seconds: 32 * 4 * 60 / 88 };

/**
 * Il remix drum and bass dello stesso tema: 174 BPM, trentadue battute, quindi
 * la metà esatta della durata. Giro armonico e motivo sono quelli del tema,
 * cambia il passo.
 */
export const HOME_REMIX = { bpm: DNB_BPM, bars: 32, kit: DEFAULT_KIT, seconds: 32 * 4 * 60 / DNB_BPM };

const SOLFEGE = ['DO', 'DO#', 'RE', 'RE#', 'MI', 'FA', 'FA#', 'SOL', 'SOL#', 'LA', 'LA#', 'SI'];

/** Nome della tonica in notazione italiana con l'ottava: 55 → SOL3. */
export function ostKeyName(root = 0) {
  const value = Math.trunc(Number(root));
  if (!Number.isFinite(value)) return '—';
  const step = ((value % 12) + 12) % 12;
  return `${SOLFEGE[step]}${Math.floor(value / 12) - 1}`;
}

/** Secondi arrotondati per la card: 90,7 s invece di 90.667. */
export function ostSeconds(seconds = 0) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return '—';
  return `${value.toFixed(1).replace('.', ',')} s`;
}

/**
 * I brani suonati in gioco che non stanno in `midi-charts.js`: ognuno porta il
 * suo titolo e le sue misure, così la tappa che li suona si descrive con le
 * stesse parole delle altre senza che il catalogo li costruisca all'avvio.
 */
const BATTLE_CHARTS = {
  [ROSSO_MARTE.id]: { name: ROSSO_MARTE.name, facts: MARTE_FACTS },
  [EPIC_BATTLE.id]: { name: EPIC_BATTLE.name, facts: EPIC_FACTS },
  // Il jazz noir non è un remix: è un brano nuovo, e suona in tutte e cinque le
  // tappe della zona 7.
  [NOIR_CUE.id]: { name: NOIR_CUE.name, facts: NOIR_FACTS },
};

const chartName = (slug) => BATTLE_CHARTS[slug]?.name || CHART_TITLES[slug]?.name || slug;

/** Un brano modale dal suo id di brano (`modo-lidio`), o null. */
const modalCueOf = (slug) => MODAL_CUES.find((cue) => cue.id === slug) || null;

/** Misure di un brano suonabile: i tre MIDI trascritti e i due brani di tappa. */
const chartFactsOf = (slug) => BATTLE_CHARTS[slug]?.facts || CHART_FACTS[slug] || MODAL_FACTS[slug] || null;
const kitName = (kit) => KITS[kitFor(kit).id]?.name || kitFor(kit).id;

/**
 * Il dettaglio di una tappa che suona un brano scritto: si apre con il titolo
 * del brano, non con la sigla del file. «gto» è il nome di un MIDI, non una
 * traccia, e nessuno deve leggerlo al posto di «Grisbino's Theme/Olson».
 */
function chartWhere(slug, kit) {
  const title = chartName(slug);
  const facts = chartFactsOf(slug);
  if (!facts) return `«${title}» · kit ${kit}`;
  return `«${title}» · ${facts.bars} battute in ${facts.beatsPerBar}/4 · ${facts.bpm} BPM · ${ostSeconds(facts.seconds)} · kit ${kit}`;
}

/**
 * Il dettaglio di una tappa che suona una variante modale: il titolo del brano,
 * il modo con il suo grado caratteristico, la durata e il banco della zona. Il
 * banco è quello della tappa e non quello del gruppo «Varianti modali», perché
 * in partita il brano suona con i tamburi e il pad del posto in cui si trova.
 */
function modalChartWhere(cue, kit) {
  return `«${cue.name}» · ${modeLabel(cue.mode)} · ${MODAL_BARS} battute in ${MODAL_BEATS_PER_BAR}/4 · ${cue.bpm} BPM · ${ostSeconds(modalSeconds(cue.id))} · kit ${kit}`;
}

function patternWhere(music) {
  const pat = Number.isInteger(music.pat) ? music.pat : 0;
  const mode = music.mode ? ` · ${modeLabel(music.mode)}, griglia riletta nel modo` : '';
  return `griglia ${pat + 1}/${ostPatternCount()} · ${PATTERN_LOOPS} battute · ${ostKeyName(music.root)} · ${music.bpm} BPM · ${ostSeconds(patternPassSeconds(music.bpm))} · kit ${kitName(music.kit)}${mode}`;
}

/** Quante griglie procedurali esistono: il motore ne ha tre. */
export function ostPatternCount() { return 3; }

/* ---------- le tracce ---------- */

/** Riga di una tappa: quello che il gioco suona davvero in quel livello. */
function levelTrack(level) {
  const music = level.music || {};
  const kit = music.kit || DEFAULT_KIT;
  if (music.chart) {
    // Le varianti modali sono brani scritti come gli altri, ma la loro scheda
    // deve dire il modo: senza questo ramo la riga di una tappa modale
    // mostrerebbe zero BPM e una durata nulla, perché le misure stanno in
    // `modal-tracks.js` e non fra i MIDI.
    const cue = modalCueOf(music.chart);
    if (cue) {
      return {
        id: `level-${level.id}`,
        name: level.name,
        code: cue.id,
        kind: 'chart',
        chart: cue.id,
        variant: 0,
        kit,
        bpm: cue.bpm,
        mode: cue.mode,
        seconds: modalSeconds(cue.id),
        levelId: level.id,
        where: modalChartWhere(cue, kitName(kit)),
      };
    }
    const variant = Number.isInteger(music.variant) ? music.variant : 0;
    const spec = music.chart === 'zone0' ? ZONE0_VARIANTS[variant % ZONE0_VARIANTS.length] : null;
    return {
      id: `level-${level.id}`,
      name: level.name,
      kind: 'chart',
      chart: music.chart,
      variant,
      kit,
      bpm: music.chart === 'zone0' ? ZONE0_BPM : (chartFactsOf(music.chart)?.bpm ?? 0),
      seconds: music.chart === 'zone0' ? ZONE0_LENGTH : (chartFactsOf(music.chart)?.seconds ?? 0),
      levelId: level.id,
      where: spec
        ? `«${OPENING_TUNE}» · variazione ${variant + 1}/${ZONE0_VARIANTS.length} · ${ZONE0_BARS} battute in ${ZONE0_BEATS_PER_BAR}/4 · ${ZONE0_BPM} BPM · kit ${kitName(kit)}`
        : chartWhere(music.chart, kitName(kit)),
    };
  }
  return {
    id: `level-${level.id}`,
    name: level.name,
    kind: 'pattern',
    kit,
    bpm: music.bpm,
    root: music.root,
    // La griglia non è un file: la durata è quella che il motore calcola dai
    // passi, e senza di lei il player non saprebbe quando il giro finisce.
    bars: PATTERN_LOOPS,
    seconds: patternPassSeconds(music.bpm),
    // Il modo viaggia con la griglia: senza, il motore rileggerebbe la
    // pentatonica e il livello suonerebbe un altro pezzo.
    mode: music.mode || null,
    music: { root: music.root, bpm: music.bpm, pat: music.pat ?? 0, kit, ...(music.mode ? { mode: music.mode } : {}) },
    levelId: level.id,
    where: patternWhere({ ...music, kit }),
  };
}

/**
 * La spiegazione di una variazione di «Jingle Balls». Il nome della variante
 * dice già quali timbri cambiano, ma da solo non spiega che cosa resta fermo:
 * la frase aggiunge proprio quello, perché il fumetto del pannello serve a chi
 * vuole capire la differenza, non a chi legge un'etichetta.
 */
function zone0Note(spec) {
  const timbri = String(spec?.name || '').replace(/^boss:\s*/, '');
  if (!timbri || timbri === 'base') {
    return 'La griglia com’è: basso e lead a triangolo, batteria senza sostituzioni, nessun filtro. Le altre quattro variazioni cambiano timbri e colpi: questa è il metro con cui si sente la differenza.';
  }
  const head = String(spec.name).startsWith('boss') ? 'La versione del boss' : 'Variazione di timbri';
  return `${head}: ${timbri}. Le note sono le stesse della griglia, cambia il vestito e il peso.`;
}

/** Le cinque variazioni di «Jingle Balls», con le tappe in cui suonano. */
function zone0Tracks() {
  return ZONE0_VARIANTS.map((spec, index) => {
    const used = LEVELS.filter((level) => level.music?.chart === 'zone0' && (level.music.variant ?? 0) === index);
    return {
      id: `zone0-${index}`,
      name: `${OPENING_TUNE} · variazione ${index + 1}`,
      kind: 'chart',
      chart: 'zone0',
      variant: index,
      kit: kitFor('band').id,
      bpm: ZONE0_BPM,
      seconds: ZONE0_LENGTH,
      // La frase sui timbri è una descrizione, non un dato: sta nel `note`,
      // che il pannello apre in un fumetto dal pulsante «i». La riga
      // dell'elenco resta un'informazione sola, come tutte le altre.
      where: `«${OPENING_TUNE}» · variazione ${index + 1}/${ZONE0_VARIANTS.length} · ${ZONE0_BARS} battute in ${ZONE0_BEATS_PER_BAR}/4 · ${ZONE0_BPM} BPM · ${ostSeconds(ZONE0_LENGTH)}${used.length ? ` · tappe: ${used.map((level) => level.name).join(', ')}` : ''}`,
      // «base» da sola non spiega niente: la variante zero si descrive con
      // quello che non cambia, che è il metro delle altre quattro.
      note: zone0Note(spec),
    };
  });
}

/**
 * I cinque brani modali: uno per modo, tutti con il banco del bosco dei sogni.
 * Sono brani nuovi e non remix: il modo è la materia del brano, non una tinta
 * data dopo. `where` dice anche il modo, perché è la prima cosa da sapere.
 */
function modalTracks() {
  return MODAL_CUES.map((cue) => ({
    id: `modal-${cue.id}`,
    name: cue.name,
    code: cue.id,
    kind: 'chart',
    chart: cue.id,
    variant: 0,
    kit: kitFor('onirico').id,
    bpm: cue.bpm,
    mode: cue.mode,
    seconds: modalSeconds(cue.id),
    // Il modo e le misure nella riga; lo stile e la frase che spiega il brano
    // nel `note`. Prima stavano tutti e tre nella riga, ed era la riga più
    // lunga del catalogo: 227 caratteri contro una mediana di 87.
    where: `Variante modale · ${modeLabel(cue.mode)} · ${MODAL_BARS} battute in ${MODAL_BEATS_PER_BAR}/4 · ${cue.bpm} BPM · ${ostSeconds(modalSeconds(cue.id))} · kit ${kitName(kitFor('onirico').id)}`,
    note: `${cue.style}. ${cue.note}`,
  }));
}

function writtenTracks() {
  return Object.keys(CHART_TITLES).map((slug) => ({
    id: `chart-${slug}`,
    name: chartName(slug),
    code: slug,
    kind: 'chart',
    chart: slug,
    variant: 0,
    kit: kitFor(DEFAULT_KIT).id,
    bpm: CHART_FACTS[slug].bpm,
    seconds: CHART_FACTS[slug].seconds,
    where: `${CHART_TITLES[slug].sub} · ${CHART_FACTS[slug].bars} battute in ${CHART_FACTS[slug].beatsPerBar}/4 · ${CHART_FACTS[slug].bpm} BPM · ${ostSeconds(CHART_FACTS[slug].seconds)}`,
  }));
}

/**
 * Le cinque riletture del tema del mago. Il descrittore non costruisce gli
 * eventi: chiede solo tempo, durata e timbri, e il giro nasce quando qualcuno
 * preme la riga. Il peso dell'elenco resta quindi di poche centinaia di byte.
 */
function maRemixTracks() {
  return MA_REMIXES.map((remix) => ({
    id: remix.id,
    name: remix.name,
    code: remix.id,
    kind: 'chart',
    chart: remix.id,
    variant: 0,
    kit: kitFor(remix.kit).id,
    bpm: remix.bpm,
    seconds: maRemixSeconds(remix.id),
    // Il genere è un dato e resta nella riga; la descrizione del groove no.
    where: `${remix.style} · ${MA_BARS} battute in 8/4 · ${remix.bpm} BPM · ${ostSeconds(maRemixSeconds(remix.id))} · kit ${kitName(remix.kit)}`,
    note: remix.note,
  }));
}

const homeTrack = () => ({
  id: 'home',
  name: 'Tema della home',
  kind: 'home',
  kit: HOME_THEME.kit,
  bpm: HOME_THEME.bpm,
  bars: HOME_THEME.bars,
  seconds: HOME_THEME.seconds,
  where: `boom bap lento · ${HOME_THEME.bars} battute · ${HOME_THEME.bpm} BPM · ${ostSeconds(HOME_THEME.seconds)} · kit ${kitName(HOME_THEME.kit)}`,
});

const remixTrack = () => ({
  id: 'home-remix',
  name: 'Tema della home · remix drum and bass',
  code: 'dnb',
  kind: 'remix',
  kit: HOME_REMIX.kit,
  bpm: HOME_REMIX.bpm,
  bars: HOME_REMIX.bars,
  seconds: HOME_REMIX.seconds,
  where: `drum and bass · ${HOME_REMIX.bars} battute · ${HOME_REMIX.bpm} BPM · ${ostSeconds(HOME_REMIX.seconds)} · stesso giro e stesso motivo del tema, altra batteria`,
});

/** Le tappe legacy, quelle fuori dalla campagna a blocchi. */
function legacyGroup() {
  const levels = LEVELS.slice(INTRO_LEVEL_COUNT).filter((level) => level.legacy);
  return {
    id: 'legacy',
    label: 'Tappe legacy',
    note: 'Le cinque tappe fuori dalla campagna a blocchi, ognuna con il kit della zona che le somiglia, e in fondo le griglie ritirate: quelle che suonavano nella zona 7 prima del jazz noir. Restano ascoltabili perché sono ancora suonabili, ma nessuna tappa le usa più.',
    tracks: [...levels.map(levelTrack), ...retiredTracks(), ...retiredArchiveTracks()],
  };
}

/**
 * Le griglie che la zona 7 usava prima di passare al jazz noir: una per tappa,
 * con il suo giro e il suo passo (104, 107, 110, 113, 116 BPM). Non le suona più
 * nessun livello, ma sono state la musica delle indagini per mesi e buttarle via
 * sarebbe stato come cancellare una pagina del quaderno. Stanno qui, con il kit
 * della zona, e si ascoltano dal pannello come tutte le altre.
 */
const RETIRED_PATTERNS = [
  { level: 'Il primo caso di Stefano', root: 50, bpm: 104, pat: 1 },
  { level: 'Il caso di Elena', root: 52, bpm: 107, pat: 2 },
  { level: 'Mission: Improbable', root: 48, bpm: 110, pat: 0 },
  { level: 'Il gemello veneziano', root: 53, bpm: 113, pat: 1 },
  { level: 'Il mirabolante Topo-Ragno', root: 49, bpm: 116, pat: 2 },
];

function retiredTracks() {
  const kit = kitFor('noir').id;
  return RETIRED_PATTERNS.map((item, index) => ({
    id: `legacy-indagini-${index + 1}`,
    name: `Griglia ritirata · ${item.level}`,
    kind: 'pattern',
    kit,
    bpm: item.bpm,
    root: item.root,
    bars: PATTERN_LOOPS,
    seconds: patternPassSeconds(item.bpm),
    music: { root: item.root, bpm: item.bpm, pat: item.pat, kit },
    where: `griglia ritirata · zona 7, tappa ${index + 1} · griglia ${item.pat + 1}/${ostPatternCount()} · ${PATTERN_LOOPS} battute · ${ostKeyName(item.root)} · ${item.bpm} BPM · ${ostSeconds(patternPassSeconds(item.bpm))} · kit ${kitName(kit)} · sostituita da «${NOIR_CUE.name}»`,
  }));
}

/**
 * Le cinque griglie pentatoniche che i livelli d'archivio suonavano prima di
 * passare ai modi. I livelli adesso suonano le griglie modali, quindi queste
 * non le suona più nessuno: restano qui, con il loro giro e il loro passo, come
 * le griglie ritirate della zona 7.
 */
const RETIRED_ARCHIVE_PATTERNS = [
  { id: 'gossolombolo', level: 'Gossolombolo', root: 55, bpm: 112, pat: 0, mode: 'lydian' },
  { id: 'carpaneto', level: 'Carpaneto Shinken', root: 49, bpm: 100, pat: 1, mode: 'phrygian-dominant' },
  { id: 'pittolo', level: 'Pittolo', root: 58, bpm: 120, pat: 2, mode: 'mixolydian' },
  { id: 'rapanui', level: 'Rapa Nui e il 5G', root: 52, bpm: 126, pat: 0, mode: 'locrian' },
  { id: 'marte', level: 'Marte', root: 46, bpm: 132, pat: 1, mode: 'phrygian' },
];

function retiredArchiveTracks() {
  return RETIRED_ARCHIVE_PATTERNS.map((item, index) => {
    const kit = kitFor(item.id).id;
    return {
      id: `legacy-archivio-${index + 1}`,
      name: `Griglia ritirata · ${item.level}`,
      kind: 'pattern',
      kit,
      bpm: item.bpm,
      root: item.root,
      bars: PATTERN_LOOPS,
      seconds: patternPassSeconds(item.bpm),
      music: { root: item.root, bpm: item.bpm, pat: item.pat, kit },
      where: `griglia ritirata · archivio, tappa ${index + 1} · griglia ${item.pat + 1}/${ostPatternCount()} · ${PATTERN_LOOPS} battute · ${ostKeyName(item.root)} · ${item.bpm} BPM · ${ostSeconds(patternPassSeconds(item.bpm))} · kit ${kitName(kit)} · sostituita dalla griglia ${modeLabel(item.mode).toLowerCase()}`,
    };
  });
}

const zoneGroups = () => LEVEL_BLOCKS.map((block, index) => ({
  id: `zona-${index + 1}`,
  label: `Zona ${index + 1} · ${block.name}`,
  tracks: block.levels.map(levelTrack),
}));

const introGroup = () => ({
  id: 'zona-0',
  label: `Zona 0 · ${INTRO_BLOCK.name}`,
  note: 'Le cinque lezioni suonano «Jingle Balls» con le cinque variazioni: qui ogni riga è la tappa, e le variazioni per intero stanno sotto «Brani trascritti».',
  tracks: LEVELS.slice(0, INTRO_LEVEL_COUNT).map(levelTrack),
});

/** Le tracce del gioco, in ordine di ascolto: prima i brani, poi le zone. */
export const OST_GROUPS = [
  {
    id: 'menu',
    label: 'Home e menu',
    note: 'Il tema del menu in boom bap lento e il suo remix drum and bass: stesso giro armonico, stesso motivo, due passi diversi.',
    tracks: [homeTrack(), remixTrack()],
  },
  {
    id: 'scritti',
    label: 'Brani trascritti',
    note: 'Tracce scritte nota per nota, non generate da una griglia: le variazioni di «Jingle Balls» e i brani venuti dai MIDI.',
    tracks: [...zone0Tracks(), ...writtenTracks()],
  },
  {
    id: 'remix',
    label: 'Remix del tema del mago',
    note: 'Cinque riletture dello stesso tema, una per genere: reggaeton, power metal, tech trance, drum and bass e chiptune. Le note sono quelle di «Marie Antoine\'s Theme», chitarra baritona compresa: ogni versione tiene il riff dell\'intro, il suo banco e la sua griglia ritmica.',
    tracks: maRemixTracks(),
  },
  introGroup(),
  ...zoneGroups(),
  {
    id: 'modi',
    label: 'Varianti modali',
    note: 'Cinque brani nuovi, uno per modo, scritti con le regole che l\'analisi della colonna sonora di Pokémon Rosso e Blu mette in fila: introduzione cromatica su quinte vuote, armonia che si inspessisce da triade a settima a nona, sincope 3+3+2 che si allarga a 3+3+1, pedale di tonica nel climax e grado caratteristico tenuto sul tempo forte. Lidio, misolidio, frigio dominante, locrio e frigio: nessuno di questi brani è una griglia con una tinta sopra.',
    tracks: modalTracks(),
  },
  legacyGroup(),
];

/** Tutte le tracce in fila, comode per contare e per cercare per id. */
export const OST_TRACKS = OST_GROUPS.flatMap((group) => group.tracks.map((track) => ({ ...track, group: group.id, groupLabel: group.label })));

/**
 * Le due tracce della home, in ordine di ascolto: il tema e il suo remix. Il
 * player compatto della barra in alto le prende da qui, così il menu e il
 * pannello OST non possono suonare due cose diverse con lo stesso nome.
 */
export const MENU_TRACKS = OST_TRACKS.filter((track) => track.group === 'menu');

/** Una traccia per id, o null. */
export function ostTrack(id = '') {
  return OST_TRACKS.find((track) => track.id === id) || null;
}

/** Quante tracce ha l'OST. */
export function ostCount() { return OST_TRACKS.length; }

/**
 * Una traccia dal titolo: serve alla ricerca e alla console dei codici.
 * Prima il nome esatto, poi il nome a metà, poi il dettaglio con la sigla del
 * file: così «marie» trova il tema del mago e «gto» trova la sua traccia,
 * adesso che il titolo mostrato è quello vero e non la sigla.
 */
export function ostTrackByName(text = '') {
  const needle = String(text).trim().toLowerCase();
  if (!needle) return null;
  const nameOf = (track) => track.name.toLowerCase();
  const detailOf = (track) => `${track.name} ${track.code || ''} ${track.where}`.toLowerCase();
  return OST_TRACKS.find((track) => nameOf(track) === needle)
    // La sigla esatta viene prima delle somiglianze: «gt» deve trovare la sua
    // traccia e non finire dentro «gto».
    || OST_TRACKS.find((track) => (track.code || '').toLowerCase() === needle)
    || OST_TRACKS.find((track) => nameOf(track).includes(needle))
    || OST_TRACKS.find((track) => detailOf(track).includes(needle))
    || null;
}

/**
 * Quello che serve al gioco per far suonare una traccia. Nessun effetto qui:
 * restituisce un descrittore, e chi chiama decide come suonarlo.
 */
export function ostPlaySpec(track = null) {
  if (!track) return null;
  if (track.kind === 'home') return { kind: 'home', kit: track.kit, id: track.id };
  if (track.kind === 'remix') return { kind: 'remix', kit: track.kit, id: track.id };
  if (track.kind === 'chart' && track.chart) {
    return { kind: 'chart', chart: track.chart, variant: track.variant ?? 0, kit: track.kit, id: track.id };
  }
  if (track.kind === 'pattern' && track.music) {
    return { kind: 'pattern', music: { ...track.music }, id: track.id };
  }
  return null;
}
