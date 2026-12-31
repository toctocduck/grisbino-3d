// Dati dei livelli. Personaggi, luoghi e nemici vengono dal "Ciclo di Grisbino".
// Le battute sono parafrasi originali ispirate al tono del libro, non citazioni.

import { kitFor } from './audio-kits.js';
import { levelMusicChart } from './midi-charts.js';
import { MINIGAME_TYPES } from './minigame-core.js';

export const LEGACY_LEVELS = [
  {
    id: 'gossolombolo',
    name: 'Gossolombolo',
    sub: 'La cittadina oppressa dalla sindaca SindaKa',
    intro: 'Gossolombolo è nelle mani della sindaca SindaKa e del suo Megawammer. Libera gli amici e fermala!',
    seed: 11, islands: 9,
    sky: [0x7fc8ff, 0xffe9b8], fog: 0xcfeaff,
    grass: 0x69c24a, earth: 0x8a5a3a,
    props: ['house', 'tree'], landmarks: ['house'],
    atmosphere: { weather: 'petali', hemi: 0xfff4de, fogNear: 34, fogFar: 120 }, traps: ['topo', 'latte'],
    enemy: { kind: 'guard', name: 'Guardia comunale', color: 0x3e6ab8, weak: 'both', speed: 2.6, hp: 1, density: 0.55 },
    boss: { kind: 'sindaca', name: 'SindaKa', color: 0xc24a9a, hp: 4 },
    friends: [
      { name: 'Alex', title: 'Alex, genio informatico', color: 0x2a2f3a, line: 'Ho provato a riavviare la gabbia. Non ha funzionato. Grazie, eh.' },
      { name: 'Joe', title: 'Joe, la papera col flauto', color: 0xffd83a, line: 'Sberequak! Mi ero perso di nuovo. Qualcuno ha visto il mio flauto?' },
    ],
    // I cinque archivi suonano i cinque modi dell'OST, uno a testa: la
    // griglia pentatonica che avevano è finita in fondo al gruppo legacy del
    // catalogo, e qui resta solo il modo con cui il livello suona adesso.
    music: { root: 55, bpm: 112, pat: 0, mode: 'lydian' },
  },
  {
    id: 'carpaneto',
    name: 'Carpaneto Shinken',
    sub: 'La divina scuola di Frate Ivan',
    intro: 'Sui colli di Carpaneto i neo-bigotti hanno occupato il monastero. Frate Ivan conosce la Via, ma è prigioniero.',
    seed: 23, islands: 10,
    sky: [0xffb48a, 0xfff0d0], fog: 0xffe2c4,
    grass: 0xb9c85a, earth: 0x7a4f35,
    props: ['lantern', 'tree'], landmarks: ['monastery'],
    atmosphere: { weather: 'foglie', hemi: 0xffe6c8, fogNear: 30, fogFar: 105 }, traps: ['topo', 'latte'],
    enemy: { kind: 'bigot', name: 'Neo-bigotto', color: 0x6a5a7a, weak: 'slap', speed: 2.2, hp: 1, density: 0.6 },
    boss: { kind: 'bigot', name: 'Il Gran Neo-bigotto', color: 0x4a3a5a, hp: 5 },
    friends: [
      { name: 'Frate Ivan', title: 'Frate Ivan', color: 0x7a5a38, line: 'Pax et sbobbapizza. La Via di Carpaneto ti ringrazia, gattone.' },
      { name: 'Tom', title: 'Tom, il paladino', color: 0xc8ccd6, line: 'Il paladino è libero! Dov’è la prima donzella da proteggere?' },
    ],
    music: { root: 49, bpm: 100, pat: 1, mode: 'phrygian-dominant' },
  },
  {
    id: 'pittolo',
    name: 'Pittolo, Far West',
    sub: 'Dream Saloon, sceriffo Ciriaco e un coyote di troppo',
    intro: 'A Pittolo regnano i loschi affari. Brisé, il gatto coi guanti, vuole vendicarsi di Grisbino.',
    seed: 37, islands: 10,
    sky: [0xff9a5a, 0xffdca0], fog: 0xffd2a0,
    grass: 0xd9b46a, earth: 0x9a5a35,
    props: ['cactus', 'rock'], landmarks: ['saloon', 'sheriffStar'],
    atmosphere: { weather: 'sabbia', hemi: 0xffdca8, fogNear: 30, fogFar: 112 }, traps: ['latte', 'topo'],
    enemy: { kind: 'coyote', name: 'Il solito coyote', color: 0xb98a5a, weak: 'charge', speed: 3.4, hp: 1, density: 0.65 },
    boss: { kind: 'cat', name: 'Brisé, il gatto coi guanti', color: 0x3a3a46, hp: 5 },
    friends: [
      { name: 'Ciriaco', title: 'Ciriaco, re dei sogni', color: 0x9ad48a, line: 'Mi sono addormentato in gabbia. Bel sogno, però. C’era la sbobbapizza.' },
      { name: 'Luca', title: 'Luca, corvo col badile', color: 0x1b1b24, line: 'Il badile non si tocca. Per il resto: grazie.' },
    ],
    music: { root: 58, bpm: 120, pat: 2, mode: 'mixolydian' },
  },
  {
    id: 'rapanui',
    name: 'Rapa Nui e il 5G',
    sub: 'Il culto delle antenne',
    intro: 'Rapa Nui e Joe si sono fusi in Rapa Joe, super-cultista del 5G. Attraversa le antenne dell’isola e sconfiggilo!',
    seed: 41, islands: 11,
    sky: [0x9a7aff, 0xffc0f0], fog: 0xe6d0ff,
    grass: 0x5ac8a0, earth: 0x4a3a6a,
    props: ['antenna', 'rapa'], landmarks: ['antenna', 'rapa'],
    atmosphere: { weather: 'braci', hemi: 0xd8c8ff, fogNear: 26, fogFar: 92 }, traps: ['topo', 'latte'],
    enemy: { kind: 'cultist', name: 'Cultista del 5G', color: 0x6a3a9a, weak: 'both', speed: 3.0, hp: 1, density: 0.65 },
    boss: { kind: 'rapajoe', name: 'Rapa Joe, super-cultista', color: 0xeadcf5, hp: 6 },
    friends: [
      { name: 'Brisé', title: 'Brisé, gatto coi guanti', color: 0x6a6a7a, line: 'In gabbia facevo il buffone per Rapa Nui. Adesso il numero lo faccio col guanto.' },
      { name: 'Didino', title: 'Didino, rapa umanoide', color: 0xe6d6f2, line: 'Non dirmi grazie. E niente agrodolce, o vomito.' },
    ],
    music: { root: 52, bpm: 126, pat: 0, mode: 'locrian' },
  },
  {
    id: 'marte',
    name: 'Marte',
    sub: 'La colonia del Magnate',
    intro: 'Il Magnate vuole colonizzare Marte con un esercito di droni. Servono almeno 5 amici liberati.',
    seed: 59, islands: 12,
    sky: [0x2a1a3a, 0xff7a4a], fog: 0xc0583a,
    grass: 0xc8502e, earth: 0x6a2a1a,
    props: ['rock', 'antenna'], landmarks: ['colony', 'rocket'],
    atmosphere: { weather: 'polvere', hemi: 0xffb090, fogNear: 22, fogFar: 80 }, traps: ['latte', 'topo'],
    requires: 5,
    enemy: { kind: 'drone', name: 'Drone marziano', color: 0xb8bcc8, weak: 'slap', speed: 3.2, hp: 1, density: 0.7 },
    boss: { kind: 'magnate', name: 'Il Magnate di Marte', color: 0xe8e0d8, hp: 7 },
    friends: [
      { name: 'ChatGippitì', title: 'ChatGippitì, IA prigioniera', color: 0xf2f2f2, line: 'Mi hanno costretto a fare l’eremita nei corridoi. Lunga storia, ve la scrivo.' },
    ],
    music: { root: 46, bpm: 132, pat: 1, mode: 'phrygian' },
  },
];

// Cinquanta livelli nuovi, dieci regioni da cinque. I cinque livelli originali
// restano nell'Archivio e conservano gli id usati dai vecchi salvataggi.
export const CHARACTERS = {
  alex: { name: 'Alex', title: 'Alex, genio informatico', color: 0x2a2f3a, line: 'Ho riavviato la gabbia. Ora funziona peggio. Grazie.' },
  joe: { name: 'Joe', title: 'Joe, la papera col flauto', color: 0xffd83a, line: 'Sberequak! Il flauto era nella gabbia con me.' },
  tom: { name: 'Tom', title: 'Tom, il paladino', color: 0xc8ccd6, line: 'Ho protetto l’uscita. Adesso proteggo il pranzo.' },
  ciriaco: { name: 'Ciriaco', title: 'Ciriaco, re dei sogni', color: 0x9ad48a, line: 'Ho sognato di essere libero. Poi mi sono svegliato. Era vero.' },
  luca: { name: 'Luca', title: 'Luca, corvo col badile', color: 0x1b1b24, line: 'Il badile serve alla scienza: faccio archeologia. Ogni buca è un sito, ogni sito è mio.' },
  ivan: { name: 'Frate Ivan', title: 'Frate Ivan', color: 0x7a5a38, line: 'Pax et sbobbapizza. Anche la Via prevede una pausa.' },
  brise: { name: 'Brisé', title: 'Brisé, gatto coi guanti', color: 0x6a6a7a, line: 'Guanti miei, rivincita mia. La prossima sfida la vinco io.' },
  didino: { name: 'Didino', title: 'Didino, rapa umanoide', color: 0xe6d6f2, line: 'Sono libero. Niente agrodolce, però.' },
  chat: { name: 'ChatGippitì', title: 'ChatGippitì, androide', color: 0xf2f2f2, line: 'Ho calcolato l’uscita. Non serviva un calcolo.' },
  paolone: { name: 'Paolone', title: 'Paolone il Gattone', color: 0xd9a21e, line: 'Il ristorante è salvo. La sbobbapizza era già dentro di noi.' },
  giorgio: { name: 'Giorgio', title: 'Giorgio Lodigiani', color: 0x8a6ab8, line: 'Ho donato i gioielli. Le chiavi no.' },
  gian: { name: 'Gian', title: 'Gian, coniglio contabile', color: 0xe8e0d8, line: 'Ho preventivato la fuga. Mancava il badile di Luca.' },
  marie: { name: 'Marie Antoine', title: 'Marie Antoine, mago spaziale', color: 0x5a3a8a, line: 'Il razzo pupazzo è in riserva. Usiamo gli stivali.' },
  balthazar: { name: 'Balthazar', title: 'Balthazar, la strega', color: 0x3a8a5a, line: 'Le gemme erano un pretesto. Adesso fate colazione.' },
  susina: { name: 'Susina', title: 'Susina, la canarina', color: 0xffd84a, line: 'Joe può venire alla festa. Il lumino resta da me.' },
  jacopo: { name: 'Jacopo', title: 'Jacopo, il barbalbero', color: 0x7a5a32, line: 'Sono uscito dal bosco. Ho rotto solo qualche ramo.' },
  alexa: { name: 'Alexa', title: 'Alexa, arbusto di capperi', color: 0x6aa84a, line: 'Gli occhiali non si appannano nei sogni. Che fortuna.' },
  matteo: { name: 'Matteo', title: 'Matteo, camioncino parlante', color: 0xd23a3a, line: 'Carico consegnato. Le bolle facevano rumore.' },
  sbobburza: { name: 'Sbobburza', title: 'Sbobburza, la speziale', color: 0x9a5ab8, line: 'La ricetta è segreta. Contro il mal di testa, pizza.' },
  arlecchino: { name: 'Arlecchino', title: 'Arlecchino, maestro d’armi', color: 0xd23a8a, line: 'Una ganascia ben piazzata vale più di cento discorsi.' },
  sandrone: { name: 'Sandrone', title: 'Sandrone, designer di sedie', color: 0xb87a4a, line: 'Le sedie ora resistono a Grisbino. Quasi.' },
  stefano: { name: 'Stefano', title: 'Stefano, detective privato', color: 0x8a6a4a, line: 'Caso chiuso. La prossima pista è sotto il tappeto.' },
  elena: { name: 'Elena', title: 'Elena, collaboratrice di Stefano', color: 0xc85a7a, line: 'Avevo detto che avremmo trovato gli indizi. Avevo ragione.' },
  bepi: { name: 'Bepi', title: 'Bepi, gemello veneziano', color: 0x4a8ab8, line: 'A Venezia si dice così. Qui si scappa dai coccodrilli.' },
  pierre: { name: 'Pierre', title: 'Pierre, artista del Luna Park', color: 0xe8e0d8, line: 'Il mio numero migliore? Sparire quando arriva il conto.' },
  picchio: { name: 'Padre Picchio', title: 'Padre Picchio', color: 0x6a4a2a, line: 'Il Carpaneto Shinken si rispetta anche quando si perde.' },
  eustachio: { name: 'Eustachio', title: 'Eustachio, capitano del Benaco', color: 0x3a6a9a, line: 'L’Aurora sta a galla. Tu tieni gli stivali.' },
  rosa: { name: 'Rosa', title: 'Rosa', color: 0xe8a0b8, line: 'Salviamo Lucinda. Poi spieghi il bob senza freni.' },
  lucinda: { name: 'Lucinda', title: 'Lucinda, principessa', color: 0xffd8e8, line: 'Il rapimento era scomodo. Il bob è peggio.' },
  povia: { name: 'Povia', title: 'Povia, cantautore', color: 0xd9a43a, line: 'Ho la chitarra accordata. Il resto lo vediamo dopo.' },
  // Gioppino non si libera da una gabbia: entra nella banda solo svuotando la
  // Gabbia dei Sette (src/boss-rush.js). La scheda serve lo stesso, perché la
  // raccolta e la squadra leggono da qui.
  gioppino: { name: 'Gioppino', title: 'Gioppino, maschera di Zanica', color: 0x2f7a4a, line: 'Tre gozzi, un bastone e una fetta di polenta: la ragione è servita.' },
};

/**
 * Grisbino in gabbia. Il gattone non sta nella raccolta degli amici (la sua
 * scheda è quella del protagonista, non un cimelio da sbloccare), ma la zona 7
 * lo mette in gabbia come qualsiasi altro prigioniero: qui ha nome, colore e
 * battuta, così la gabbia lo sa disegnare e la riserva lo sa schierare.
 */
export const GRISBINO_PRISONER = Object.freeze({
  name: 'Grisbino',
  title: 'Grisbino, il gattone',
  color: 0x8d939c,
  line: 'Tre notti al buio, senza il basso. Grazie, detective: da qui in poi ci penso io.',
});

/** Risolve la chiave di un prigioniero, Grisbino compreso. */
export function friendByKey(key) {
  if (!key) return null;
  return key === 'grisbino' ? GRISBINO_PRISONER : (CHARACTERS[key] || null);
}

/** Ritrova un amico già liberato per nome, così l'avatar riusa lo stesso modello. */
export function findFriend(name) {
  if (name === GRISBINO_PRISONER.name) return GRISBINO_PRISONER;
  return Object.values(CHARACTERS).find((character) => character.name === name) || null;
}

const BLOCK_DEFS = [
  {
    id: 'band', name: 'La band di Borgotrebbia', ruleName: 'Alterna colpo di basso e TURBO', rules: { alternateWeak: true },
    sky: [0x7fc8ff, 0xffe9b8], fog: 0xcfeaff, grass: 0x69c24a, earth: 0x8a5a3a, props: ['house', 'tree', 'lantern'], islands: 8,
    enemy: { kind: 'guard', name: 'Guardia', color: 0x3e6ab8, weak: 'both', speed: 2.5, hp: 1, density: 0.48 },
    boss: { kind: 'guard', name: 'Il Capobanda dei Bravi', color: 0x8a3a3a, hp: 7 }, music: { root: 55, bpm: 112, pat: 0 },
    atmosphere: { weather: 'petali', hemi: 0xfff4de, fogNear: 34, fogFar: 120 }, traps: ['topo', 'latte'],
    levels: [
      { name: 'Il basso di Grisbino', sub: 'Il palco e le prime prove', chapter: 'I', friend: 'alex', landmarks: ['stage'], intro: 'Grisbino riunisce Alex a Borgotrebbia sul palco delle prime prove. Libera Alex e inizia a rimettere in piedi la band.' },
      { name: 'Furto a Borgotrebbia', sub: 'Il bottino e le guardie', chapter: 'II', friend: 'joe', weak: 'slap', landmarks: ['loot'], intro: 'Dopo il furto a Borgotrebbia, Grisbino deve attraversare le isole e liberare Joe.' },
      { name: 'Il mega hamburger di Paolone', sub: 'L’hamburger nel ristorante di Paolone', chapter: 'XI', friend: 'paolone', friend2: 'povia', weak: 'charge', landmarks: ['hamburger', 'restaurant'], intro: 'Paolone ha preparato un hamburger gigantesco nel suo ristorante. Povia suonava sul palco: libera tutti e due e sconfiggi i loro avversari.' },
      { name: 'Il sogno del preside', sub: 'Ciriaco e la scuola dei ladri', chapter: 'XVII', friend: 'ciriaco', weak: 'both', landmarks: ['school'], boss: { kind: 'principal', name: 'Il preside', color: 0x6a4a8a }, intro: 'Ciriaco sogna una scuola per ladri. Sconfiggi il preside nelle isole oniriche e liberalo.' },
      { name: 'La specialità del Gattone', sub: 'L’hamburger e il Capobanda dei Bravi', chapter: 'XXI', friend: 'tom', friend2: 'paolone', weak: 'slap', landmarks: ['hamburger'], intro: 'La banda dei bravi vuole portar via l’hamburger di Paolone. Ferma il Capobanda e libera Paolone e Tom.' },
    ],
  },
  {
    id: 'lodigiani', name: 'La magione dei Lodigiani', ruleName: 'Libera tutti gli amici per il portale', rules: { requireFriends: true },
    sky: [0xffb48a, 0xfff0d0], fog: 0xffe2c4, grass: 0xb9c85a, earth: 0x7a4f35, props: ['house', 'lantern', 'tree'], landmarks: ['mansion'], islands: 9,
    enemy: { kind: 'guard', name: 'Custode della magione', color: 0x6a5a7a, weak: 'both', speed: 2.4, hp: 1, density: 0.52 },
    boss: { kind: 'cultist', name: 'Lo Spettro della Candela', color: 0xc85a2a, hp: 8 }, music: { root: 49, bpm: 102, pat: 1 },
    atmosphere: { weather: 'braci', hemi: 0xffdcb4, fogNear: 28, fogFar: 100 }, traps: ['latte', 'topo'],
    levels: [
      { name: 'La biblioteca di Giorgio Lodigiani', sub: 'I manoscritti nella biblioteca della magione', chapter: 'XIX', friend: 'giorgio', landmarks: ['bookshelf'], intro: 'Giorgio Lodigiani custodisce i manoscritti nella biblioteca della magione. Liberalo e apri il portale.', music: { chart: 'modo-frigio' } },
      { name: 'Il colpo a palazzo Lodigiani', sub: 'Luca e la sicurezza della magione', chapter: 'XX', friend: 'luca', landmarks: ['loot'], intro: 'Dopo il colpo a palazzo Lodigiani, Luca sorveglia i corridoi della magione. Liberalo e apri il portale.' },
      { name: 'Il convento di Frate Ivan', sub: 'Frate Ivan nel convento annesso', chapter: 'XXII', friend: 'ivan', landmarks: ['convent'], intro: 'Frate Ivan è prigioniero nel convento annesso alla magione. Liberalo e apri il portale.' },
      { name: 'I lavori di Gian', sub: 'Il cantiere dentro la magione', chapter: 'XXIII', friend: 'gian', landmarks: ['scaffold'], intro: 'Gian sta ristrutturando la magione. Attraversa il cantiere e liberalo.' },
      { name: 'La festa che prese fuoco', sub: 'La torta, la candela e lo Spettro', chapter: 'XXIV', friend: 'joe', friend2: 'tom', landmarks: ['cake'], intro: 'Durante la festa nella magione Joe ha fatto cadere una candela. Ferma lo Spettro della Candela e libera Joe e Tom.', music: { chart: 'modo-misolidio' } },
    ],
  },
  {
    id: 'natale', name: 'Il Natale di Marie Antoine', ruleName: 'Piattaforme mobili e salti più alti', rules: { movingPlatforms: true, gravityScale: 0.88 },
    sky: [0x8ac8ff, 0xf4f0ff], fog: 0xe8f0ff, grass: 0xd8ecd8, earth: 0x6a5a7a, props: ['lantern', 'tree', 'house'], islands: 9,
    enemy: { kind: 'croc', name: 'Coccodrillo in gonnella', color: 0x5a9a5a, weak: 'slap', speed: 2.5, hp: 1, density: 0.5 },
    boss: { kind: 'cultist', name: 'Il Fantasma del Natale glassato', color: 0x9ad8ff, hp: 8 }, music: { root: 60, bpm: 108, pat: 2 },
    atmosphere: { weather: 'neve', hemi: 0xeaf4ff, fogNear: 26, fogFar: 96 }, traps: ['latte', 'topo'],
    levels: [
      { name: 'Ghirlande di caramelle', sub: 'Le ghirlande di Marie Antoine', chapter: 'XXX', friend: 'marie', landmarks: ['candyGarland'], intro: 'Marie Antoine ha appeso ghirlande di caramelle sulle isole. Liberalo e attraversa le piattaforme mobili.' },
      { name: 'Il babà del re dei sogni', sub: 'Ciriaco e il babà sulle isole mobili', chapter: 'XXXI', friend: 'ciriaco', landmarks: ['baba'], intro: 'Ciriaco custodisce il babà sulle isole mobili. Liberalo e fai attenzione ai salti.' },
      { name: 'Il fantasma del Natale glassato', sub: 'Il Fantasma del Natale glassato e la torta', chapter: 'XXXII', friend: 'balthazar', landmarks: ['cake'], boss: { kind: 'cultist', name: 'Il Fantasma del Natale glassato', color: 0x9ad8ff }, intro: 'Il Fantasma del Natale glassato custodisce una torta glassata. Sconfiggilo e libera Balthazar.' },
      { name: 'Una poltrona per due pennuti', sub: 'Joe, Susina e la poltrona', chapter: 'XXXIII', friend: 'joe', friend2: 'susina', landmarks: ['armchair'], intro: 'Joe e Susina sono vicini alla poltrona sulle isole mobili. Libera entrambi e fai attenzione ai salti.', music: { chart: 'modo-misolidio' } },
      { name: 'Il lumino di Susina', sub: 'Il lumino e il Fantasma del Natale glassato', chapter: 'XXXIV', friend: 'susina', friend2: 'joe', landmarks: ['lantern'], intro: 'Joe e Susina sono prigionieri vicino al lumino. Sconfiggi il Fantasma del Natale glassato e liberali.' },
    ],
  },
  {
    id: 'sogni', name: 'Il bosco dei sogni', ruleName: 'Buio e salti lunghi', rules: { darkness: true, gravityScale: 0.78 }, tint: 0x101018, tintAmount: 0.08,
    sky: [0x2a1a4a, 0x8a5aa8], fog: 0x3a2a5a, grass: 0x3a7a5a, earth: 0x3a2a3a, props: ['tree', 'lantern', 'rapa'], islands: 10,
    enemy: { kind: 'magic', name: 'Creatura del bosco', color: 0x7a4ab8, weak: 'both', speed: 2.7, hp: 1, density: 0.55 },
    boss: { kind: 'tree', name: 'Sindacopo, il barbalbero', color: 0x6a4a2a, hp: 9 }, music: { root: 46, bpm: 96, pat: 1 },
    atmosphere: { weather: 'spore', hemi: 0xa08ccc, fogNear: 18, fogFar: 62 }, traps: ['latte', 'topo'],
    levels: [
      { name: 'La caccia alle fette della strega', sub: 'Balthazar e le fette nel Bosco', chapter: 'VII', friend: 'balthazar', landmarks: ['lantern'], intro: 'Balthazar ha nascosto le fette nel Bosco. Segui la lanterna e liberala.', music: { chart: 'modo-locrio' } },
      { name: 'La mantide col rossetto', sub: 'La mantide e il sentiero del Bosco', chapter: 'XLIV', friend: 'marie', weak: 'charge', landmarks: ['tree'], enemy: { kind: 'mantis', name: 'Mantide col rossetto', color: 0x5a9a4a }, boss: { kind: 'mantis', name: 'La mantide col rossetto', color: 0x5a9a4a }, intro: 'La mantide col rossetto blocca il sentiero. Usa il TURBO degli stivali e libera Marie Antoine.' },
      { name: 'Il libro del multiverso', sub: 'Jacopo e il libro magico', chapter: 'XII', friend: 'jacopo', weak: 'slap', landmarks: ['book'], intro: 'Il libro del multiverso è nel Bosco. Libera Jacopo e non cadere.' },
      { name: 'I sogni di Sindacopo', sub: 'Sindacopo nel Bosco dei sogni', chapter: 'XL', friend: 'alexa', weak: 'both', landmarks: ['tree'], boss: { kind: 'tree', name: 'Sindacopo, il barbalbero', color: 0x6a4a2a }, intro: 'Sindacopo deforma il Bosco nei suoi sogni. Sconfiggilo e libera Alexa.' },
      { name: 'Il risveglio di Sindacopo', sub: 'Sindacopo, il barbalbero', chapter: 'XLI', friend: 'jacopo', friend2: 'alexa', landmarks: ['tree'], intro: 'Sindacopo si risveglia nel Bosco. Sconfiggilo e libera Jacopo e Alexa.', music: { chart: 'modo-lidio' } },
    ],
  },
  {
    id: 'west', name: 'Pittolo e il Dream Saloon', ruleName: 'Finisci il livello entro il tempo', rules: { timeLimit: 240 },
    sky: [0xff9a5a, 0xffdca0], fog: 0xffd2a0, grass: 0xd9b46a, earth: 0x9a5a35, props: ['cactus', 'rock', 'house'], islands: 10,
    enemy: { kind: 'coyote', name: 'Bandito del Saloon', color: 0xb98a5a, weak: 'charge', speed: 3.2, hp: 1, density: 0.58 },
    boss: { kind: 'cat', name: 'Brisé, il gatto coi guanti', color: 0x3a3a46, hp: 9 }, music: { root: 58, bpm: 124, pat: 2 },
    atmosphere: { weather: 'sabbia', hemi: 0xffd7a2, fogNear: 30, fogFar: 112 }, traps: ['topo', 'latte'],
    levels: [
      { name: 'Loschi affari a Pittolo', sub: 'Didino e i banditi di Pittolo', chapter: 'LX', friend: 'didino', landmarks: ['saloon'], intro: 'Didino e i banditi vogliono incastrare Grisbino a Pittolo. Libera Didino prima che scada il tempo.' },
      { name: 'Il carico di sogni di Matteo', sub: 'Matteo e il carico luminoso', chapter: 'LXI', friend: 'matteo', landmarks: ['truck'], intro: 'Matteo trasporta sogni luminosi su Pittolo. Libera Matteo prima che scada il tempo.', music: { chart: 'modo-frigio-dominante' } },
      { name: 'Ciriaco sceriffo', sub: 'Ciriaco e il distintivo da sceriffo', chapter: 'LXII', friend: 'ciriaco', landmarks: ['sheriffStar'], intro: 'Ciriaco è il nuovo sceriffo. Sconfiggi il capo dei banditi e libera Ciriaco prima che scada il tempo.' },
      { name: 'Trambusto al Dream Saloon', sub: 'La sbobbabirra del coyote', chapter: 'LXIII', friend: 'sbobburza', landmarks: ['saloon', 'mug'], intro: 'Il coyote ha messo qualcosa nella sbobbabirra del Dream Saloon. Libera Sbobburza prima che scada il tempo.' },
      { name: 'La fine dello sceriffo', sub: 'Brisé, Ciriaco e il distintivo', chapter: 'LXVI', friend: 'luca', friend2: 'ciriaco', landmarks: ['sheriffStar', 'saloon'], intro: 'Ciriaco ha perso il distintivo. Sconfiggi Brisé e libera Ciriaco e Luca prima che scada il tempo.' },
    ],
  },
  {
    id: 'torneo', name: 'Il Torneo delle Quattro Ganasce', ruleName: 'Sconfiggi due o tre boss', rules: { bossCount: 2 }, landmarks: ['ring'],
    sky: [0xff7a5a, 0xffd86a], fog: 0xffc89a, grass: 0xc88a4a, earth: 0x6a3a2a, props: ['rock', 'lantern', 'antenna'], islands: 8,
    enemy: { kind: 'guard', name: 'Avversario del torneo', color: 0xa83a3a, weak: 'both', speed: 3.0, hp: 1, density: 0.55 },
    boss: { kind: 'guard', name: 'Il Campione delle Quattro Ganasce', color: 0xd23a3a, hp: 12 }, music: { root: 52, bpm: 132, pat: 0 },
    atmosphere: { weather: 'scintille', hemi: 0xffc9a0, fogNear: 32, fogFar: 120 }, traps: ['latte', 'topo'],
    levels: [
      { name: 'La palestra di Arlecchino', sub: 'Arlecchino e i primi avversari', chapter: 'LXIX', friend: 'arlecchino', intro: 'Arlecchino si allena con Grisbino sul ring. Sconfiggi i due avversari e liberalo.' },
      { name: 'Sbobbalutto e sbobbalatte', sub: 'Rosa e le due bottiglie', chapter: 'LXX', friend: 'rosa', weak: 'slap', landmarks: ['bottles'], intro: 'Due bottiglie misteriose sono sul ring. Libera Rosa e sconfiggi i due avversari.' },
      { name: 'Le sedie di Sandrone', sub: 'Sandrone, le sedie e il ring', chapter: 'LXXII', friend: 'sandrone', weak: 'charge', landmarks: ['chairs'], intro: 'Sandrone ha riempito il ring di sedie. Liberalo e sconfiggi i due avversari.' },
      { name: 'Il night club dei coccodrilli', sub: 'Elena e i coccodrilli del club', chapter: 'LXXV', friend: 'elena', weak: 'both', landmarks: ['nightclub'], enemy: { kind: 'croc', name: 'Coccodrillo del club', color: 0x5a9a5a }, intro: 'I coccodrilli sorvegliano il night club. Libera Elena e sconfiggi gli avversari.' },
      { name: 'La finale delle Quattro Ganasce', sub: 'Tre boss per la cintura', chapter: 'LXIX', friend: 'stefano', friend2: 'arlecchino', rules: { bossCount: 3 }, landmarks: ['belt'], intro: 'Tre avversari contendono la cintura sul ring. Sconfiggili tutti e libera Stefano e Arlecchino.' },
    ],
  },
  {
    // Zona 7, l'unica in cui non si gioca Grisbino: il gattone è in gabbia e il
    // caso lo porta avanti Stefano, detective privato (hero). Tutti e cinque i
    // livelli girano con il filtro bianco e nero (noir) e con la pioggia, e la
    // tavolozza non è più blu notte ma una scala di grigi: il filtro toglie il
    // colore, quindi la separazione fra terreno, nemici e protagonista deve
    // stare nella luminanza, non nella tinta. I valori sono tarati perché il
    // prato resti sopra il fianco dell'isola, gli avversari sopra il prato e i
    // gioielli restino bianchi.
    id: 'indagini', name: 'Le indagini di Stefano', ruleName: 'Raccogli tutte le fette-indizio', rules: { gemGoal: 35, skipBoss: true }, landmarks: ['clueBoard'],
    hero: 'stefano',
    noir: { amount: 1, exposure: 1.25, contrast: 0.52, grain: 0.022, vignette: 0.28, rain: 0.2 },
    sky: [0x1c1e26, 0x6e6f78], fog: 0x3a3b43, grass: 0x6a6b73, earth: 0x3e3f47, props: ['house', 'lantern', 'antenna'], islands: 10,
    enemy: { kind: 'detective', name: 'Ombra del covo', color: 0x9ea0a4, weak: 'slap', speed: 2.8, hp: 1, density: 0.5 },
    boss: { kind: 'spider', name: 'Il Topo-Ragno', color: 0xc6c4c0, hp: 10 }, music: { root: 50, bpm: 92, pat: 1, chart: 'gt-noir' },
    atmosphere: { weather: 'pioggia', hemi: 0xd6dae2, fogNear: 24, fogFar: 86 }, traps: ['topo', 'latte'],
    levels: [
      { name: 'Il primo caso di Stefano', sub: 'Grisbino sparito, un taccuino nuovo', chapter: 'LXXIII', friend: 'grisbino', intro: 'Grisbino è sparito da tre notti. Stefano apre il caso con l’impermeabile buono: il gattone è in gabbia sopra i tetti.' },
      { name: 'Il caso di Elena', sub: 'Elena e la lettera piena di indizi', chapter: 'LXXIV', friend: 'elena', landmarks: ['letter'], intro: 'Elena ha lasciato una lettera piena di indizi e poi è sparita anche lei. Stefano la segue tra i canali, sotto la pioggia.' },
      { name: 'Mission: Improbable', sub: 'Alex e i server del covo', chapter: 'LXXVII', friend: 'alex', landmarks: ['server'], intro: 'Alex ha lasciato una traccia nei server del covo: un cavo, una password e tre spiegazioni. Stefano ne legge metà.' },
      { name: 'Il gemello veneziano', sub: 'Bepi e la gondola dei canali', chapter: 'LXXX', friend: 'bepi', landmarks: ['gondola'], water: 0x4a525c, intro: 'Bepi e la sua gondola segnano la pista tra i canali. Il covo ha l’acqua alta, i coccodrilli e nessun testimone.' },
      { name: 'Il mirabolante Topo-Ragno', sub: 'Pierre, Elena e il Luna Park', chapter: 'LXXXI', friend: 'pierre', friend2: 'elena', rules: { skipBoss: false }, landmarks: ['ferrisWheel'], intro: 'Pierre è sparito nel Luna Park ed Elena di nuovo, dal tendone. Il Topo-Ragno occupa le giostre: chiudi il caso.' },
    ],
  },
  {
    id: 'silicio', name: 'Silicio, coccodrilli e onde 5G', ruleName: 'Il vento laterale spinge di lato', rules: { wind: 2.2 }, landmarks: ['antenna'],
    sky: [0x5a7a8a, 0xc86ab8], fog: 0x8a7a9a, grass: 0x5a9a7a, earth: 0x4a3a5a, props: ['antenna', 'rock', 'house'], islands: 11,
    enemy: { kind: 'croc', name: 'Coccodrillo del covo', color: 0x4a8a5a, weak: 'charge', speed: 3.0, hp: 1, density: 0.6 },
    boss: { kind: 'rapajoe', name: 'Rapa Joe, super-cultista', color: 0xeadcf5, hp: 11 }, music: { root: 52, bpm: 128, pat: 0 },
    atmosphere: { weather: 'scintille', hemi: 0x9ad8e8, fogNear: 20, fogFar: 76 }, traps: ['latte', 'topo'],
    levels: [
      { name: 'Puzza di silicio', sub: 'I server e il vento del covo', chapter: 'LXXVI', friend: 'alex', landmarks: ['server'], intro: 'Alex entra nei server del covo. Il vento laterale spinge Grisbino verso il vuoto.' },
      { name: 'Lacrime di coccodrillo', sub: 'Elena e i coccodrilli del covo', chapter: 'LXXVIII', friend: 'elena', weak: 'slap', landmarks: ['bar', 'tears'], intro: 'Elena vuole entrare nel bar del covo da cliente. Il vento, però, non era nel piano.', music: { chart: 'modo-frigio-dominante' } },
      { name: 'Recrudescenze coccodrillesche', sub: 'La pizzeria di Paolone', chapter: 'LXXIX', friend: 'paolone', weak: 'charge', landmarks: ['pizza', 'bar'], intro: 'I coccodrilli irrompono nella pizzeria di Paolone. Raccogli le fette, resisti al vento e libera Paolone.' },
      { name: 'Lotta contro il 5G', sub: 'Ciriaco, le antenne e il vento', chapter: 'LXXXV', friend: 'ciriaco', weak: 'both', intro: 'Le antenne alterano il vento. Libera Ciriaco e raggiungi il portale.' },
      { name: 'Lo scontro del badile', sub: 'Luca, il badile e Rapa Joe', chapter: 'LXXXVIII', friend: 'luca', friend2: 'joe', landmarks: ['shovel'], intro: 'Luca impugna il badile contro Rapa Joe. Sconfiggi Rapa Joe e libera Luca e Joe.' },
    ],
  },
  {
    id: 'carpaneto', name: 'Gossolombolo e Carpaneto', ruleName: 'Le isole crollano dopo un po’', rules: { crumblingPlatforms: true },
    sky: [0x9a8a7a, 0xe8d8b8], fog: 0xc8b8a8, grass: 0x8a9a5a, earth: 0x6a4a3a, props: ['lantern', 'tree', 'rock'], islands: 11,
    enemy: { kind: 'bigot', name: 'Neo-bigotto', color: 0x6a5a7a, weak: 'slap', speed: 2.7, hp: 1, density: 0.58 },
    boss: { kind: 'bigot', name: 'Navi, il doppelganger', color: 0x3a2a4a, hp: 12 }, music: { root: 49, bpm: 106, pat: 1 },
    atmosphere: { weather: 'foglie', hemi: 0xffe2c2, fogNear: 30, fogFar: 106 }, traps: ['topo', 'latte'],
    levels: [
      { name: 'Ritorno a Gossolombolo', sub: 'Frate Ivan e le isole che crollano', chapter: 'CIV', friend: 'ivan', landmarks: ['house'], intro: 'Frate Ivan torna a Gossolombolo. Attraversa le isole prima che crollino.', music: { chart: 'modo-lidio' } },
      { name: 'Carpaneto Shinken', sub: 'Padre Picchio e il monastero', chapter: 'CVI', friend: 'picchio', landmarks: ['monastery'], intro: 'Padre Picchio custodisce la sfida di Carpaneto Shinken. Attraversa le isole del monastero e liberalo.' },
      { name: 'Il miracolo di Santa Bonarda', sub: 'La statua di Santa Bonarda', chapter: 'CVII', friend: 'tom', landmarks: ['statue', 'tree'], intro: 'La statua di Santa Bonarda veglia sulle isole che crollano. Libera Tom e raggiungi il portale.' },
      { name: 'L’arma segreta', sub: 'Il monopattino di Frate Ivan', chapter: 'CXII', friend: 'alex', friend2: 'ivan', landmarks: ['scooter'], intro: 'Il monopattino di Frate Ivan è rimasto tra le isole. Libera Frate Ivan e Alex prima che crollino le isole.' },
      { name: 'Doppelganger sull’oceano', sub: 'Navi e la copia del monastero', chapter: 'CXIII', friend: 'ivan', friend2: 'ciriaco', landmarks: ['boat', 'monastery'], water: 0x3a6a8a, sky: [0x5a9ab8, 0xd8f0ff], fog: 0x9ac8d8, intro: 'Navi attende sulle isole dell’oceano con una copia del monastero. Sconfiggilo e libera Frate Ivan e Ciriaco.' },
    ],
  },
  {
    id: 'finale', name: 'Marte, il Benaco e l’ultima corsa', ruleName: 'Ghiaccio e salti alti', rules: { gravityScale: 0.68, accelScale: 0.38, jumpScale: 1.04 },
    sky: [0x2a1a3a, 0xff7a4a], fog: 0xc0583a, grass: 0xc8502e, earth: 0x6a2a1a, props: ['rock', 'antenna', 'tree'], islands: 12,
    enemy: { kind: 'drone', name: 'Drone della colonia', color: 0xb8bcc8, weak: 'slap', speed: 3.2, hp: 1, density: 0.62 },
    boss: { kind: 'magnate', name: 'L’AntiRazzoPupazzo', color: 0x8a5aff, hp: 14 }, music: { root: 46, bpm: 136, pat: 2 },
    atmosphere: { weather: 'neve', hemi: 0xffd2b4, fogNear: 20, fogFar: 86 }, traps: ['topo', 'latte'],
    levels: [
      // La prima tappa di Marte non suona la griglia della zona: suona il tema
      // di Grisbino in thrash («Rosso Marte», src/marte-remix.js). Il blocco
      // resta {root, bpm, pat} per la musica di riserva, se Tone non arriva.
      { name: 'Rosso Marte', sub: 'Alex e il razzo pupazzo', chapter: 'CXXVIII', friend: 'alex', landmarks: ['rocket', 'colony'], music: { root: 45, bpm: 184, pat: 2, kit: 'thrash', chart: 'gt-marte' }, intro: 'Alex parte per Marte sul razzo pupazzo. La bassa gravità cambia i salti.' },
      { name: 'Il gioco di ChatGippitì', sub: 'ChatGippitì e il ghiaccio della colonia', chapter: 'CXXX', friend: 'chat', weak: 'charge', landmarks: ['colony'], sky: [0x8ac8ff, 0xffffff], fog: 0xe8f4ff, grass: 0xd8f0ff, earth: 0x7a8a9a, props: ['rock', 'tree'], intro: 'ChatGippitì è prigioniero nella colonia. Sul ghiaccio ogni frenata è più lunga.' },
      { name: 'La sfida della Super ScvreBadile', sub: 'Luca e la Super ScvreBadile', chapter: 'CXXXI', friend: 'luca', weak: 'slap', landmarks: ['shovel', 'colony'], sky: [0x8ac8ff, 0xffffff], fog: 0xe8f4ff, grass: 0xd8f0ff, earth: 0x7a8a9a, props: ['rock', 'tree'], intro: 'Luca impugna la Super ScvreBadile nella colonia. Attraversa il ghiaccio e liberalo.' },
      { name: 'Sopra le acque del Benaco', sub: 'Eustachio, Rosa e l’Aurora', chapter: 'CXLIII', friend: 'eustachio', friend2: 'rosa', landmarks: ['boat'], water: 0x5aa7d8, sky: [0x5aa7d8, 0xd8f3ff], fog: 0xbfe8ff, grass: 0x5a9a6a, earth: 0x4a5a6a, props: ['rock', 'tree'], intro: 'Eustachio e Rosa sono sull’Aurora, sopra le acque del Benaco. Liberali sul ghiaccio.' },
      // L'ultima tappa della campagna è lo scontro finale, e suona il tema di
      // Grisbino in versione epica (src/finale-epic.js): quattro battute di
      // assalto, il tema, la coda. Il blocco resta per la musica di riserva.
      { name: 'La gara di bob', sub: 'Lucinda, ChatGippitì e il bob', chapter: 'CXLVI', friend: 'lucinda', friend2: 'chat', landmarks: ['bob', 'rocket'], sky: [0x8ac8ff, 0xffffff], fog: 0xe8f4ff, grass: 0xd8f0ff, earth: 0x7a8a9a, props: ['rock', 'tree'], music: { root: 45, bpm: 96, pat: 2, kit: 'battaglia', chart: 'gt-epico' }, intro: 'L’AntiRazzoPupazzo ha ghiacciato la pista del bob. Sconfiggilo e libera Lucinda e ChatGippitì.' },
    ],
  },
]

// Nomi dei boss delle tappe 1-4, uno per tappa. Prima erano tutti
// «<tipo nemico> Alpha», quattro volte lo stesso nome per zona: qui ognuno ha il
// suo, grottesco o deadpan, sul modello del bambino che si ribattezza con un
// nome normalissimo convinto che suoni eroico. I nomi del libro restano dove
// esistono davvero (i boss finali di blocco, le tappe con boss fissi); dove non
// c'era niente da citare, il nome è inventato apposta.
const BOSS_NAMES = {
  band: ['Sergio, la Guardia Semplice', 'Il Buttafuori in Ferie', 'Norberto del Terzo Piano', 'Gedeone, Maresciallo Bombardino'],
  lodigiani: ['Osvaldo, Custode del Custode', 'Il Maggiordomo Col Candeliere', 'Il Bibliotecario Col Torcicollo', 'Ruggero, Terzo in Comando di Nessuno'],
  natale: ['Il Coccodrillo Premuroso', 'Ferdinando in Doppiopetto', 'La Zia del Coccodrillo', 'Il Panettone Traditore'],
  sogni: ['Anselmo, Creatura di Riporto', 'L’Orso che Non Ricorda', 'Il Bosco in Persona', 'La Creatura Col Maglione'],
  west: ['Calamity Bruna', 'Il Bandito con lo Scontrino', 'Ranger Duccio', 'Il Coyote Assicurato'],
  torneo: ['Nando, il Quarto Ganascia', 'Il Pugile Giudice di Linea', 'L’Uomo con le Ciabatte da Ring', 'Bandito delle Noci'],
  indagini: ['L’Ombra con l’Agenda', 'Il Testimone Riluttante', 'Detective Ciro, in Ferie', 'L’Indizio Vivente'],
  silicio: ['Il Coccodrillo in Smart Working', 'Mirella del Reparto Coccodrilli', 'Il Server Irritato', 'Il 5G con la Faccia'],
  carpaneto: ['Il Neo-bigotto Col Giubbotto', 'Il Neo-bigotto Pentito', 'Santa Bonarda in Persona', 'Il Prete in Ritardo'],
  finale: ['Il Drone che Chiede Permesso', 'Il Drone Timido', 'Il Drone del Vicino', 'Il Drone con la Licenza'],
};

// La rotazione delle porte bonus è l'elenco dei minigiochi veri: aggiungerne uno
// in src/minigame-core.js lo mette in giro, senza toccare i livelli.
const MINIGAME_ROTATION = MINIGAME_TYPES;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function mixColor(a, b, amount) {
  const t = clamp01(amount);
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

let bonusIndex = 0;
export const NEW_LEVELS = BLOCK_DEFS.flatMap((block, blockIndex) => block.levels.map((level, levelIndex) => {
  const index = blockIndex * 5 + levelIndex;
  const id = `${block.id}-${levelIndex + 1}`;
  const final = levelIndex === 4;
  const rules = { ...block.rules, ...(level.rules || {}) };
  if (rules.timeLimit) rules.timeLimit = [240, 220, 200, 180, 240][levelIndex];
  if (rules.gemGoal) rules.gemGoal += levelIndex * 5;
  if (rules.wind) rules.wind = Number((rules.wind + levelIndex * 0.25).toFixed(2));
  const bossCount = rules.bossCount || 1;
  const enemyOverride = level.enemy || {};
  const bossOverride = level.boss || {};
  const enemyKind = enemyOverride.kind || block.enemy.kind;
  const enemyColor = enemyOverride.color ?? block.enemy.color;
  const baseBossHp = bossOverride.hp ?? (final ? block.boss.hp + Math.floor(blockIndex / 2) : 2 + Math.floor(blockIndex / 3) + Math.floor(levelIndex / 2));
  const landmarks = [...new Set([...(block.landmarks || []), ...(level.landmarks || [])])];
  const hasBonus = levelIndex === 1 || levelIndex === 3;
  const minigame = hasBonus ? {
    id: `bonus-${block.id}-${levelIndex + 1}`,
    type: MINIGAME_ROTATION[bonusIndex % MINIGAME_ROTATION.length],
    tier: Math.floor(bonusIndex / MINIGAME_ROTATION.length) + 1,
  } : null;
  if (hasBonus) bonusIndex++;
  const tintAmount = (block.tintAmount ?? 0.035) * levelIndex;
  const tintTarget = block.tint ?? 0xffffff;
  const friends = [friendByKey(level.friend)];
  if (level.friend2) friends.push(friendByKey(level.friend2));
  return {
    id,
    name: level.name,
    sub: level.sub,
    intro: level.intro,
    chapter: level.chapter,
    ruleName: block.ruleName,
    rules,
    blockIndex,
    levelInBlock: levelIndex + 1,
    legacy: false,
    // L'eroe della zona: vuoto per tutte tranne la zona 7, dove in campo si
    // gioca il detective (src/avatar.js, zoneHero). Il nome è quello della
    // scheda personaggio, non la chiave: serve a findFriend e alle armi.
    hero: block.hero ? (CHARACTERS[block.hero]?.name || null) : null,
    // Il filtro bianco e nero della zona (src/noir.js): null vuol dire shader
    // spento, e il frammento del post salta tutto con un `if`.
    noir: block.noir ? { ...block.noir } : null,
    seed: 101 + index * 37,
    islands: block.islands + Math.floor(blockIndex / 3) + (levelIndex % 2),
    sky: level.sky || [mixColor(block.sky[0], tintTarget, tintAmount), mixColor(block.sky[1], tintTarget, tintAmount * 0.7)],
    fog: level.fog || mixColor(block.fog, tintTarget, tintAmount * 0.5),
    grass: level.grass || mixColor(block.grass, tintTarget, (levelIndex % 3) * 0.04),
    earth: level.earth || block.earth,
    props: level.props || block.props,
    water: level.water ?? block.water ?? null,
    landmarks,
    enemy: {
      ...block.enemy,
      ...enemyOverride,
      // La debolezza alternata è un mestiere di una zona sola: fuori da lì i
      // nemici incassano sia il Colpo di basso sia il TURBO, quindi il combattimento
      // non diventa un quiz sull'attacco giusto in tutti e dieci i blocchi.
      weak: block.rules?.alternateWeak === true || level.rules?.alternateWeak === true
        ? (level.weak || enemyOverride.weak || block.enemy.weak)
        : 'both',
      speed: Number(((enemyOverride.speed ?? block.enemy.speed) + blockIndex * 0.08 + levelIndex * 0.06).toFixed(2)),
      density: Math.min(0.88, (enemyOverride.density ?? block.enemy.density) + levelIndex * 0.025),
    },
    boss: {
      kind: bossOverride.kind || (final ? block.boss.kind : enemyKind),
      name: bossOverride.name || (final ? block.boss.name : (BOSS_NAMES[block.id]?.[levelIndex] || block.boss.name)),
      color: bossOverride.color ?? (final ? block.boss.color : enemyColor),
      hp: Math.max(2, Math.ceil(baseBossHp / bossCount)),
    },
    atmosphere: {
      ...block.atmosphere,
      hemi: mixColor(block.atmosphere.hemi, tintTarget, tintAmount * 0.4),
      fogNear: Math.max(12, block.atmosphere.fogNear - levelIndex * 2),
      fogFar: Math.max(40, block.atmosphere.fogFar - levelIndex * 4),
    },
    traps: level.traps || block.traps,
    bossMap: final || Boolean(level.boss) || bossCount >= 2,
    friends,
    minigame,
    music: {
      root: block.music.root + [0, 2, -2, 3, -1][levelIndex],
      bpm: block.music.bpm + levelIndex * 3,
      pat: (block.music.pat + levelIndex) % 3,
      kit: kitFor(block.id).id,
      // Il brano di apertura (zone0-chart.js) tiene le cinque lezioni e i
      // quattro livelli del primo blocco che restano dopo l'apertura della zona
      // 1; il primo livello della zona 1 suona "gto" e le altre zone possono
      // pescare "gto" o "gt" (midi-charts.js). Il banco di sample è sempre
      // quello della zona, quindi nessun brano porta con sé timbri forestieri.
      // `friends` decide il tema del mago: i livelli in cui Marie Antoine è
      // l'amico da liberare suonano "ma" invece del sorteggio (midi-charts.js).
      ...levelMusicChart({ id, blockIndex, levelInBlock: levelIndex + 1, friends }),
      // Una tappa può portare un brano suo, che vince sul sorteggio: «Rosso
      // Marte» suona il tema di Grisbino in thrash (src/marte-remix.js), non la
      // griglia della zona. Il blocco resta per la musica di riserva. La zona 7
      // dichiara il brano una volta sola nel blocco (`music.chart`), così tutte
      // e cinque le tappe suonano lo stesso jazz noir (src/noir-jazz.js).
      ...(level.music?.chart ? level.music : (block.music?.chart ? { chart: block.music.chart } : {})),
    },
  };
}));

export const NEW_LEVEL_COUNT = NEW_LEVELS.length;
export const LEVEL_BLOCKS = BLOCK_DEFS.map((block, blockIndex) => ({
  id: block.id,
  name: block.name,
  ruleName: block.ruleName,
  levels: NEW_LEVELS.slice(blockIndex * 5, blockIndex * 5 + 5),
}));

// Zona 0: cinque lezioni, non cinque tappe. Grisbino è scalzo, Marie Antoine
// lo guida e nelle prime quattro lezioni recupera uno stivale per volta: il
// primo è solo un accessorio, il secondo accende il TURBO, il terzo e il quarto
// completano il modello. Alla quarta Marie Antoine consegna anche basso e
// fondina, e la quinta è il duello: nessuno stivale, il mago sul palco
// e le cose che nei livelli prima non si potevano provare (colpo di basso, tasti
// 1-2-3, tiro).
// Zona 0 come campione di stili: cinque lezioni, cinque ambientazioni, un solo
// shader del sogno (src/dream.js) che cambia carattere per lezione. Il cortile
// pastello dell'alba, il giardino di mezzanotte, la serra di zucchero, il cielo
// cosmico, il cortile delle prove al tramonto: la stessa geometria di tutorial,
// letta in quattro modi più uno.
// Il sogno comune è "memoria morbida": fuoco appena largo, bilanciamento caldo,
// ombre aperte solo nei neri, luce che sbava sulle zone luminose. Nessuna onda,
// nessun pulviscolo e nessun velo piatto sopra l'immagine. `glow` dice quanta
// luce diffusa e quanto sole, `amount` quanto fuoco morbido e quanto calore:
// alzare `amount` addolcisce, non impiastriccia.
const INTRO_FOE = {
  enemy: { kind: 'guard', name: 'Guardia in addestramento', color: 0x3e6ab8, weak: 'charge', speed: 2.1, hp: 1, density: 0.4 },
  boss: { kind: 'guard', name: 'Guardia in addestramento', color: 0x3e6ab8, hp: 2 },
};

const INTRO_STYLES = [
  {
    // I. Cortile pastello: alba rosa, case basse, petali che scendono.
    sky: [0xffe2c8, 0xc8e8ff], fog: 0xfff0f4, grass: 0xa8e8a0, earth: 0x9a6a4a,
    props: ['tree', 'house'], water: null, landmarks: ['stage'],
    atmosphere: { weather: 'petali', hemi: 0xfff4de, fogNear: 46, fogFar: 150 },
    dream: { id: 'cortile-pastello', name: 'Cortile pastello', mode: 0, amount: 0.46, glow: 0.95, tint: 0xffe8d0 },
    islands: 3,
  },
  {
    // II. Giardino di mezzanotte: blu profondo, lanterne, lucciole che salgono.
    sky: [0x1a1836, 0x3a2e60], fog: 0x3a3260, grass: 0x4a6a94, earth: 0x2a2a4a,
    props: ['tree', 'lantern'], water: null, landmarks: ['stage'],
    atmosphere: { weather: 'scintille', hemi: 0x8a8ad0, fogNear: 34, fogFar: 118 },
    dream: { id: 'giardino-mezzanotte', name: 'Giardino di mezzanotte', mode: 1, amount: 0.54, glow: 1.05, tint: 0xb8c8f0 },
    islands: 5,
  },
  {
    // III. Serra di zucchero: rosa e menta, torte al posto degli alberi, neve
    // che è zucchero a velo.
    sky: [0xffd6f2, 0xd6fff2], fog: 0xffe4f6, grass: 0xf2b8d8, earth: 0xc98ab0,
    props: ['cake', 'house'], water: null, landmarks: ['stage'],
    atmosphere: { weather: 'neve', hemi: 0xffe8f8, fogNear: 38, fogFar: 128 },
    dream: { id: 'serra-zucchero', name: 'Serra di zucchero', mode: 2, amount: 0.5, glow: 0.95, tint: 0xffe0ec },
    islands: 6,
  },
  {
    // IV. Cielo di sogno: violetto, isole sospese sopra un mare color lavanda,
    // spore che salgono come stelle vicine.
    sky: [0x2a1a4a, 0x7a5ac8], fog: 0x5a4a9a, grass: 0x8a7ad8, earth: 0x4a3a7a,
    props: ['rock', 'lantern'], water: 0x6a5ac0, landmarks: ['stage'],
    atmosphere: { weather: 'spore', hemi: 0xd8c8ff, fogNear: 30, fogFar: 104 },
    dream: { id: 'cielo-sogno', name: 'Cielo di sogno', mode: 3, amount: 0.52, glow: 1.15, tint: 0xe0d0ff },
    islands: 7,
  },
  {
    // V. Cortile delle prove: tramonto violetto, lanterne di scena e braci che
    // salgono come applausi. È il cortile del primo giorno, montato per lo
    // spettacolo: stessa isola di arrivo, otto piattaforme, arena in fondo.
    sky: [0x3a2a5a, 0xffb86a], fog: 0x7a5a8a, grass: 0xb8a0d8, earth: 0x5a3a6a,
    props: ['lantern', 'tree'], water: null, landmarks: ['stage'],
    atmosphere: { weather: 'braci', hemi: 0xffd8b0, fogNear: 34, fogFar: 120 },
    dream: { id: 'cortile-prove', name: 'Cortile delle prove', mode: 0, amount: 0.44, glow: 1.2, tint: 0xffdeb0 },
    islands: 8,
  },
];

const INTRO_DEFS = [
  {
    name: 'Scalzo nel cortile',
    sub: 'Marie Antoine insegna a muoversi, guardare e saltare',
    intro: 'Grisbino si è svegliato scalzo: gli stivali sono spariti. Marie Antoine lo aspetta nel cortile. Muoviti, gira la camera e salta fino al primo stivale.',
    ruleName: 'Impara a muoverti e a saltare',
    bootLine: 'Primo stivale: per ora è solo moda. Un gatto con uno stivale solo cammina uguale, ma sta molto meglio.',
    traps: [], rules: { boot: 1, bootAt: 'last', noEnemies: true, skipBoss: true },
  },
  {
    name: 'Il secondo stivale',
    sub: 'Con due stivali si può tirare calci, cioè TURBO',
    intro: 'Marie Antoine ha nascosto il secondo stivale sull’ultima piattaforma prima del portale. Con due stivali il TURBO funziona: rompi le casse e non fermarti.',
    ruleName: 'Con due stivali si accende il TURBO',
    bootLine: 'Secondo stivale: adesso il TURBO ha senso. Calcia le casse e guarda cosa succede dietro.',
    traps: [], rules: { boot: 2, bootAt: 'last', noEnemies: true },
  },
  {
    name: 'Il terzo stivale',
    sub: 'Una guardia distratta e un sentiero più stretto',
    intro: 'Il terzo stivale è oltre una guardia in addestramento. Cede solo al TURBO: il basso non c’è ancora, quindi niente Colpo di basso.',
    ruleName: 'Le guardie in addestramento cedono al TURBO',
    bootLine: 'Terzo stivale: manca ancora un piede. La guardia, intanto, ha smesso di fare domande.',
    traps: ['latte'], rules: { boot: 3, bootAt: 'last' },
    enemy: { kind: 'guard', name: 'Guardia in addestramento', color: 0x3e6ab8, weak: 'charge', speed: 2.4, hp: 1, density: 0.5 },
  },
  {
    name: 'La consegna',
    sub: 'L’ultimo stivale, poi il basso e la fondina',
    intro: 'Ultima lezione: due guardie e l’ultimo stivale in fondo al cortile. Marie Antoine aspetta vicino al portale con la custodia del basso.',
    ruleName: 'Quattro stivali, poi la consegna',
    bootLine: 'Quarto stivale: ora sei tu. Marie Antoine ha ancora una cosa da darti.',
    traps: ['latte', 'topo'], rules: { boot: 4, bootAt: 'last' },
    enemy: { kind: 'guard', name: 'Guardia in addestramento', color: 0x3e6ab8, weak: 'charge', speed: 2.6, hp: 1, density: 0.55 },
  },
  {
    name: 'Il duello del cortile',
    sub: 'Marie Antoine sul palco, due guardie ai lati',
    intro: 'Nessuno stivale da raccogliere: li hai tutti e quattro. Marie Antoine sale sul palco e ti sfida. Stelline dal cappello, razzo pupazzo a parabola e due guardie ai lati. In fondo all’arena il portale si apre a duello finito.',
    ruleName: 'Marie Antoine ti sfida: i suoi colpi non tolgono la vita',
    traps: [],
    rules: { noEnemies: true },
    boss: { kind: 'mago', name: 'Marie Antoine', color: 0x5a3a8a, hp: 9, harmless: true, invincible: true },
  },
];

export const INTRO_LEVELS = INTRO_DEFS.map((level, index) => {
  const style = INTRO_STYLES[index];
  return {
    id: `intro-${index + 1}`,
    name: level.name,
    sub: level.sub,
    intro: level.intro,
    chapter: `Lezione ${['I', 'II', 'III', 'IV', 'V'][index]}`,
    ruleName: level.ruleName,
    rules: { ...level.rules },
    tutorial: true,
    bootLine: level.bootLine,
    blockIndex: -1,
    levelInBlock: index + 1,
    legacy: false,
    seed: 7 + index * 13,
    islands: style.islands,
    sky: style.sky,
    fog: style.fog,
    grass: style.grass,
    earth: style.earth,
    props: style.props,
    water: style.water,
    landmarks: style.landmarks,
    enemy: { ...INTRO_FOE.enemy, ...(level.enemy || {}) },
    boss: { ...INTRO_FOE.boss, ...(level.boss || {}) },
    atmosphere: { ...style.atmosphere },
    // Il carattere del sogno: modo, intensità, luce e tinta dello shader.
    dream: { ...style.dream },
    traps: level.traps,
    bossMap: false,
    friends: [],
    minigame: null,
    music: {
      root: 55 + index * 2,
      bpm: 104 + index * 2,
      pat: index % 3,
      kit: kitFor('band').id,
      // Le cinque lezioni aprono la zona 0: suonano lo stesso brano dei cinque
      // livelli del primo blocco, una variazione a testa. La quinta è quella
      // «boss», che è esattamente il ruolo di Marie Antoine.
      chart: 'zone0',
      variant: index,
    },
  };
});

export const INTRO_BLOCK = {
  id: 'intro',
  name: 'La scuola di Marie Antoine',
  ruleName: 'Un tutorial, uno stivale per volta',
  levels: INTRO_LEVELS,
};

export const INTRO_LEVEL_COUNT = INTRO_LEVELS.length;
/**
 * La lezione che consegna il basso e la fondina: la quarta, non l'ultima. La
 * quinta serve proprio a provare quello che il basso accende, quindi i due
 * regali non possono arrivare insieme alla fine della zona.
 */
export const GIFT_LESSON = 4;
/** Indice del primo livello delle dieci zone nuove. */
export const NEW_START = INTRO_LEVEL_COUNT;
/** Indice del primo livello dell'Archivio. */
export const ARCHIVE_START = INTRO_LEVEL_COUNT + NEW_LEVEL_COUNT;

export const LEVELS = [
  ...INTRO_LEVELS,
  ...NEW_LEVELS,
  ...LEGACY_LEVELS.map((level) => ({
    ...level,
    legacy: true,
    music: { ...level.music, kit: kitFor(level.id).id },
  })),
];
