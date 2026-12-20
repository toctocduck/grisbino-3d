// Dati dei livelli. Personaggi, luoghi e nemici vengono dal "Ciclo di Grisbino".
// Le battute sono parafrasi originali ispirate al tono del libro, non citazioni.

export const LEGACY_LEVELS = [
  {
    id: 'gossolombolo',
    name: 'Gossolombolo',
    sub: 'La cittadina oppressa dalla sindaca Taraskatia',
    intro: 'Gossolombolo è nelle mani della sindaca Taraskatia e del suo Megawammer. Libera gli amici e fermala!',
    seed: 11, islands: 9,
    sky: [0x7fc8ff, 0xffe9b8], fog: 0xcfeaff,
    grass: 0x69c24a, earth: 0x8a5a3a,
    props: ['house', 'tree'],
    enemy: { kind: 'guard', name: 'Guardia comunale', color: 0x3e6ab8, weak: 'both', speed: 2.6, hp: 1, density: 0.55 },
    boss: { kind: 'sindaca', name: 'Taraskatia, la sindaca', color: 0xc24a9a, hp: 4 },
    friends: [
      { name: 'Alex', title: 'Alex, genio informatico', color: 0x2a2f3a, line: 'Ho provato a riavviare la gabbia. Non ha funzionato. Grazie, eh.' },
      { name: 'Joe', title: 'Joe, la papera col flauto', color: 0xffd83a, line: 'Sberequak! Mi ero perso di nuovo. Qualcuno ha visto il mio flauto?' },
    ],
    music: { root: 55, bpm: 112, pat: 0 },
  },
  {
    id: 'carpaneto',
    name: 'Carpaneto Shinken',
    sub: 'La divina scuola di Frate Ivan',
    intro: 'Sui colli di Carpaneto i neo-bigotti hanno occupato il monastero. Frate Ivan conosce la Via, ma è prigioniero.',
    seed: 23, islands: 10,
    sky: [0xffb48a, 0xfff0d0], fog: 0xffe2c4,
    grass: 0xb9c85a, earth: 0x7a4f35,
    props: ['lantern', 'tree'],
    enemy: { kind: 'bigot', name: 'Neo-bigotto', color: 0x6a5a7a, weak: 'slap', speed: 2.2, hp: 1, density: 0.6 },
    boss: { kind: 'bigot', name: 'Il Gran Neo-bigotto', color: 0x4a3a5a, hp: 5 },
    friends: [
      { name: 'Frate Ivan', title: 'Frate Ivan', color: 0x7a5a38, line: 'Pax et sburropizza. La Via di Carpaneto ti ringrazia, gattone.' },
      { name: 'Tom', title: 'Tom, il paladino', color: 0xc8ccd6, line: 'Il paladino è libero! Dov’è la prima donzella da proteggere?' },
    ],
    music: { root: 49, bpm: 100, pat: 1 },
  },
  {
    id: 'pittolo',
    name: 'Pittolo, Far West',
    sub: 'Dream Saloon, sceriffo Ciriaco e un coyote di troppo',
    intro: 'A Pittolo regnano i loschi affari. Brisé, il gatto coi guanti, vuole vendicarsi di Grisbino.',
    seed: 37, islands: 10,
    sky: [0xff9a5a, 0xffdca0], fog: 0xffd2a0,
    grass: 0xd9b46a, earth: 0x9a5a35,
    props: ['cactus', 'rock'],
    enemy: { kind: 'coyote', name: 'Il solito coyote', color: 0xb98a5a, weak: 'charge', speed: 3.4, hp: 1, density: 0.65 },
    boss: { kind: 'cat', name: 'Brisé, il gatto coi guanti', color: 0x3a3a46, hp: 5 },
    friends: [
      { name: 'Ciriaco', title: 'Ciriaco, re dei sogni', color: 0x9ad48a, line: 'Mi sono addormentato in gabbia. Bel sogno, però. C’era la sburropizza.' },
      { name: 'Luca', title: 'Luca, corvo col badile', color: 0x1b1b24, line: 'Il badile non si tocca. Per il resto: grazie.' },
    ],
    music: { root: 58, bpm: 120, pat: 2 },
  },
  {
    id: 'rapanui',
    name: 'Rapa Nui e il 5G',
    sub: 'Il culto delle antenne',
    intro: 'Rapa Nui e Joe si sono fusi in Rapa Joe, super-cultista del 5G. Spegni le antenne dell’isola!',
    seed: 41, islands: 11,
    sky: [0x9a7aff, 0xffc0f0], fog: 0xe6d0ff,
    grass: 0x5ac8a0, earth: 0x4a3a6a,
    props: ['antenna', 'rapa'],
    enemy: { kind: 'cultist', name: 'Cultista del 5G', color: 0x6a3a9a, weak: 'both', speed: 3.0, hp: 1, density: 0.65 },
    boss: { kind: 'rapajoe', name: 'Rapa Joe, super-cultista', color: 0xeadcf5, hp: 6 },
    friends: [
      { name: 'Majin Magi', title: 'Majin Magi, camioncino gommoso', color: 0xd23a8a, line: 'Brum! Non sottovalutare mai il potere di un camioncino gommoso.' },
      { name: 'Didino', title: 'Didino, rapa umanoide', color: 0xe6d6f2, line: 'Non dirmi grazie. E niente agrodolce, o vomito.' },
    ],
    music: { root: 52, bpm: 126, pat: 0 },
  },
  {
    id: 'marte',
    name: 'Marte',
    sub: 'La colonia del Magnate',
    intro: 'Il Magnate vuole colonizzare Marte con un esercito di droni. Serve la band al completo (almeno 5 amici liberati).',
    seed: 59, islands: 12,
    sky: [0x2a1a3a, 0xff7a4a], fog: 0xc0583a,
    grass: 0xc8502e, earth: 0x6a2a1a,
    props: ['rock', 'antenna'],
    requires: 5,
    enemy: { kind: 'drone', name: 'Drone marziano', color: 0xb8bcc8, weak: 'slap', speed: 3.2, hp: 1, density: 0.7 },
    boss: { kind: 'magnate', name: 'Il Magnate di Marte', color: 0xe8e0d8, hp: 7 },
    friends: [
      { name: 'ChatGippitì', title: 'ChatGippitì, IA prigioniera', color: 0xf2f2f2, line: 'Mi hanno costretto a fare l’eremita nei corridoi. Lunga storia, ve la scrivo.' },
    ],
    music: { root: 46, bpm: 132, pat: 1 },
  },
];

// Cinquanta livelli nuovi, dieci regioni da cinque. I cinque livelli originali
// restano invariati nell'Archivio e conservano gli id usati dai vecchi salvataggi.
const CHARACTERS = {
  alex: { name: 'Alex', title: 'Alex, genio informatico', color: 0x2a2f3a, line: 'Ho riavviato la gabbia. Ora funziona peggio. Grazie.' },
  joe: { name: 'Joe', title: 'Joe, la papera col flauto', color: 0xffd83a, line: 'Sberequak! Il flauto era nella gabbia con me.' },
  tom: { name: 'Tom', title: 'Tom, il paladino', color: 0xc8ccd6, line: 'Ho protetto l’uscita. Adesso proteggo il pranzo.' },
  ciriaco: { name: 'Ciriaco', title: 'Ciriaco, re dei sogni', color: 0x9ad48a, line: 'Ho sognato di essere libero. Poi mi sono svegliato. Era vero.' },
  luca: { name: 'Luca', title: 'Luca, corvo col badile', color: 0x1b1b24, line: 'Il badile resta mio. Per il resto, grazie.' },
  ivan: { name: 'Frate Ivan', title: 'Frate Ivan', color: 0x7a5a38, line: 'Pax et sburropizza. Anche la Via prevede una pausa.' },
  majin: { name: 'Majin Magi', title: 'Majin Magi, camioncino gommoso', color: 0xd23a8a, line: 'Brum! Parcheggio perfetto. Sospensioni no.' },
  didino: { name: 'Didino', title: 'Didino, rapa umanoide', color: 0xe6d6f2, line: 'Sono libero. Niente agrodolce, però.' },
  chat: { name: 'ChatGippitì', title: 'ChatGippitì, androide', color: 0xf2f2f2, line: 'Ho calcolato l’uscita. Non serviva un calcolo.' },
  paolone: { name: 'Paolone', title: 'Paolone il Gattone', color: 0xd9a21e, line: 'Il ristorante è salvo. La sburropizza era già dentro di noi.' },
  giorgio: { name: 'Giorgio', title: 'Giorgio Lodigiani', color: 0x8a6ab8, line: 'Ho donato i gioielli. Le chiavi no.' },
  gian: { name: 'Gian', title: 'Gian, coniglio contabile', color: 0xe8e0d8, line: 'Ho preventivato la fuga. Mancava il badile di Luca.' },
  marie: { name: 'Marie Antoine', title: 'Marie Antoine, mago spaziale, pelato con barba bianca e occhiali', color: 0x5a3a8a, line: 'Il razzo pupazzo è in riserva. Usiamo gli stivali.' },
  balthazar: { name: 'Balthazar', title: 'Balthazar, la strega', color: 0x3a8a5a, line: 'Le gemme erano un pretesto. Adesso fate colazione.' },
  susina: { name: 'Susina', title: 'Susina, la canarina', color: 0xffd84a, line: 'Joe può venire alla festa. Il lumino resta da me.' },
  jacopo: { name: 'Jacopo', title: 'Jacopo, il barbalbero', color: 0x7a5a32, line: 'Sono uscito dal bosco. Ho rotto solo qualche ramo.' },
  alexa: { name: 'Alexa', title: 'Alexa, arbusto di capperi', color: 0x6aa84a, line: 'Gli occhiali non si appannano nei sogni. Che fortuna.' },
  matteo: { name: 'Matteo', title: 'Matteo, camioncino parlante', color: 0xd23a3a, line: 'Carico consegnato. Le bolle facevano rumore.' },
  sburzia: { name: 'Sburzia', title: 'Sburzia, la speziale', color: 0x9a5ab8, line: 'La ricetta è segreta. Contro il mal di testa, pizza.' },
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
};

const BLOCK_DEFS = [
  {
    id: 'band', name: 'Borgotrebbia e il Gattone', ruleName: 'Cambia arma a ogni nemico', rules: { alternateWeak: true },
    sky: [0x7fc8ff, 0xffe9b8], fog: 0xcfeaff, grass: 0x69c24a, earth: 0x8a5a3a, props: ['house', 'tree', 'lantern'], islands: 8,
    enemy: { kind: 'guard', name: 'Guardia della band', color: 0x3e6ab8, weak: 'both', speed: 2.5, hp: 1, density: 0.48 },
    boss: { kind: 'guard', name: 'Il Capobanda del Gattone', color: 0x8a3a3a, hp: 7 }, music: { root: 55, bpm: 112, pat: 0 },
    levels: [
      { name: 'Il basso di Grisbino', sub: 'Piazza e prime prove', chapter: 'I', friend: 'alex', intro: 'Grisbino riunisce Alex, Ciriaco e Tom. Libera gli amici e rimetti in piedi la band.' },
      { name: 'Il furto dei Lodigiani', sub: 'Tetti, gioielli e allarmi', chapter: 'II', friend: 'joe', weak: 'slap', intro: 'Il furto è finito male. Grisbino deve scappare sui tetti e liberare Joe.' },
      { name: 'Il mega hamburger di Paolone', sub: 'Il ristorante di Paolone', chapter: 'XI', friend: 'paolone', weak: 'charge', intro: 'Paolone ha preparato un panino gigantesco. Libera gli amici e sconfiggi i suoi avversari.' },
      { name: 'Il sogno del preside', sub: 'La scuola dei ladri', chapter: 'XVII', friend: 'ciriaco', weak: 'both', intro: 'Grisbino sogna di diventare preside. Ciriaco lo aiuta a superare l’esame.' },
      { name: 'La specialità del Gattone', sub: 'Il Capobanda del Gattone', chapter: 'XXI', friend: 'tom', friend2: 'paolone', weak: 'slap', intro: 'La banda vuole portar via il mega hamburger. Ferma il capobanda e libera Paolone e Tom.' },
    ],
  },
  {
    id: 'lodigiani', name: 'La magione dei Lodigiani', ruleName: 'Libera tutti gli amici', rules: { requireFriends: true },
    sky: [0xffb48a, 0xfff0d0], fog: 0xffe2c4, grass: 0xb9c85a, earth: 0x7a4f35, props: ['house', 'lantern', 'tree'], islands: 9,
    enemy: { kind: 'guard', name: 'Custode della magione', color: 0x6a5a7a, weak: 'both', speed: 2.4, hp: 1, density: 0.52 },
    boss: { kind: 'cultist', name: 'Lo Spettro della Candela', color: 0xc85a2a, hp: 8 }, music: { root: 49, bpm: 102, pat: 1 },
    levels: [
      { name: 'La biblioteca di Don Giorgio', sub: 'Manoscritti e passaggi segreti', chapter: 'XIX', friend: 'giorgio', intro: 'Giorgio ha nascosto la guida della magione tra i manoscritti. Libera Giorgio e trova la via d’uscita.' },
      { name: 'Luca capo della sicurezza', sub: 'Il badile nei corridori', chapter: 'XX', friend: 'luca', intro: 'Luca sorveglia la magione. Libera tutti gli amici per aprire il portale.' },
      { name: 'Il convento dei frati minimi', sub: 'Chiavi e frati minimi', chapter: 'XXII', friend: 'ivan', intro: 'Frate Ivan è nel convento. Libera tutti gli amici e apri il portale.' },
      { name: 'I lavori di Gian', sub: 'Il cantiere della magione', chapter: 'XXIII', friend: 'gian', intro: 'Gian sta ristrutturando la magione. Libera Gian e attraversa il cantiere.' },
      { name: 'La festa che prese fuoco', sub: 'Lo Spettro della Candela', chapter: 'XXIV', friend: 'joe', friend2: 'tom', intro: 'Joe ha fatto cadere una candela. Ferma lo spettro e libera Joe e Tom.' },
    ],
  },
  {
    id: 'natale', name: 'La casa di Marie Antoine', ruleName: 'Piattaforme mobili e gravità bassa', rules: { movingPlatforms: true, gravityScale: 0.88 },
    sky: [0x8ac8ff, 0xf4f0ff], fog: 0xe8f0ff, grass: 0xd8ecd8, earth: 0x6a5a7a, props: ['lantern', 'tree', 'house'], islands: 9,
    enemy: { kind: 'croc', name: 'Coccodrillo in gonnella', color: 0x5a9a5a, weak: 'slap', speed: 2.5, hp: 1, density: 0.5 },
    boss: { kind: 'cultist', name: 'Il Fantasma glassato', color: 0x9ad8ff, hp: 8 }, music: { root: 60, bpm: 108, pat: 2 },
    levels: [
      { name: 'Ghirlande di caramelle', sub: 'La cucina di Marie Antoine', chapter: 'XXX', friend: 'marie', intro: 'Marie Antoine prepara le ghirlande. Libera gli amici dai coccodrilli.' },
      { name: 'Il babà del re dei sogni', sub: 'Un dolce su isole mobili', chapter: 'XXXI', friend: 'ciriaco', intro: 'Ciriaco e i coccodrilli preparano il babà. Le isole si muovono. Attento ai salti.' },
      { name: 'Il fantasma del Natale glassato', sub: 'Candela, miele e spirito goloso', chapter: 'XXXII', friend: 'balthazar', intro: 'Lo spirito di Frate Giorgio vuole una merenda. Ferma il fantasma e libera Balthazar.' },
      { name: 'La poltrona per due pennuti', sub: 'Joe e Susina', chapter: 'XXXIII', friend: 'joe', intro: 'Joe ha fatto una brutta figura con Susina. Aiuta Joe e attraversa le isole mobili.' },
      { name: 'Il lumino di Susina', sub: 'Il Fantasma glassato', chapter: 'XXXIV', friend: 'susina', friend2: 'joe', intro: 'Joe deve portare il lumino a Susina. Ferma il Fantasma glassato e libera gli amici.' },
    ],
  },
  {
    id: 'sogni', name: 'Il bosco dei sogni', ruleName: 'Buio e salti lunghi', rules: { darkness: true, gravityScale: 0.78 }, tint: 0x101018, tintAmount: 0.08,
    sky: [0x2a1a4a, 0x8a5aa8], fog: 0x3a2a5a, grass: 0x3a7a5a, earth: 0x3a2a3a, props: ['tree', 'lantern', 'rapa'], islands: 10,
    enemy: { kind: 'magic', name: 'Creatura del bosco', color: 0x7a4ab8, weak: 'both', speed: 2.7, hp: 1, density: 0.55 },
    boss: { kind: 'tree', name: 'Sindacopo, il barbalbero', color: 0x6a4a2a, hp: 9 }, music: { root: 46, bpm: 96, pat: 1 },
    levels: [
      { name: 'La caccia alle gemme della strega', sub: 'Balthazar nel bosco', chapter: 'VII', friend: 'balthazar', intro: 'Balthazar ha nascosto le gemme nel bosco. Segui la lanterna e libera gli amici.' },
      { name: 'La mantide col rossetto', sub: 'Il sentiero del Bosco', chapter: 'XLIV', friend: 'marie', weak: 'charge', intro: 'La mantide col rossetto blocca il sentiero. Usa la carica degli stivali e libera Marie Antoine.' },
      { name: 'Il multiverso della magia', sub: 'Due versioni del Bosco', chapter: 'XII', friend: 'jacopo', weak: 'slap', intro: 'Un libro distrutto apre un passaggio tra due Boschi. Libera Jacopo e non cadere.' },
      { name: 'I sogni di Sindacopo', sub: 'Foglie giganti e fiori-coniglio', chapter: 'XL', friend: 'alexa', weak: 'both', intro: 'Il sogno di Sindacopo deforma il bosco. Libera Alexa e trova l’uscita.' },
      { name: 'La processione ad occhi aperti', sub: 'Sindacopo il Legnoso', chapter: 'XLI', friend: 'jacopo', friend2: 'alexa', intro: 'La processione annuncia il risveglio di Sindacopo. Sconfiggi il custode e libera Jacopo e Alexa.' },
    ],
  },
  {
    id: 'west', name: 'Pittolo e il Dream Saloon', ruleName: 'Tempo limite', rules: { timeLimit: 240 },
    sky: [0xff9a5a, 0xffdca0], fog: 0xffd2a0, grass: 0xd9b46a, earth: 0x9a5a35, props: ['cactus', 'rock', 'house'], islands: 10,
    enemy: { kind: 'coyote', name: 'Bandito del Saloon', color: 0xb98a5a, weak: 'charge', speed: 3.2, hp: 1, density: 0.58 },
    boss: { kind: 'cat', name: 'Brisé, il gatto coi guanti', color: 0x3a3a46, hp: 9 }, music: { root: 58, bpm: 124, pat: 2 },
    levels: [
      { name: 'Loschi affari a Pittolo', sub: 'Didino e Brisé', chapter: 'LX', friend: 'didino', intro: 'Didino e Brisé vogliono incastrare Grisbino. Scappa da Pittolo prima che scada il tempo.' },
      { name: 'Il carico di sogni di Matteo', sub: 'Matteo e le bolle luminose', chapter: 'LXI', friend: 'matteo', intro: 'Matteo trasporta i sogni di Ciriaco. Attraversa Pittolo prima che scada il tempo.' },
      { name: 'Ciriaco sceriffo', sub: 'Un distintivo contro i banditi', chapter: 'LXII', friend: 'ciriaco', intro: 'Ciriaco è il nuovo sceriffo. Libera la città dai banditi prima che scada il tempo.' },
      { name: 'Trambusto al Dream Saloon', sub: 'La sburrobirra del coyote', chapter: 'LXIII', friend: 'sburzia', intro: 'Il coyote ha messo qualcosa nella sburrobirra. Sburzia conosce la ricetta. Esci dal Saloon prima che scada il tempo.' },
      { name: 'La fine dello sceriffo', sub: 'Brisé, il gatto coi guanti', chapter: 'LXVI', friend: 'luca', friend2: 'ciriaco', intro: 'Ciriaco perde il distintivo. Sconfiggi Brisé prima che scada il tempo.' },
    ],
  },
  {
    id: 'torneo', name: 'La palestra del Re Gaio', ruleName: 'Boss multipli', rules: { bossCount: 2 },
    sky: [0xff7a5a, 0xffd86a], fog: 0xffc89a, grass: 0xc88a4a, earth: 0x6a3a2a, props: ['rock', 'lantern', 'antenna'], islands: 8,
    enemy: { kind: 'guard', name: 'Avversario del torneo', color: 0xa83a3a, weak: 'both', speed: 3.0, hp: 1, density: 0.55 },
    boss: { kind: 'guard', name: 'Il Campione delle Quattro Ganasce', color: 0xd23a3a, hp: 12 }, music: { root: 52, bpm: 132, pat: 0 },
    levels: [
      { name: 'La palestra del Re Gaio', sub: 'Arlecchino e i primi avversari', chapter: 'LXIX', friend: 'arlecchino', intro: 'Brisé si allena con Arlecchino. Nel torneo ci sono due avversari.' },
      { name: 'Sburrolutto e sburrolatte', sub: 'La bottiglia misteriosa', chapter: 'LXX', friend: 'rosa', weak: 'slap', intro: 'Una forza misteriosa attira Grisbino verso il ring. Libera Rosa e sconfiggi gli avversari.' },
      { name: 'Le sedie di Sandrone', sub: 'Sandrone e il ring', chapter: 'LXXII', friend: 'sandrone', weak: 'charge', intro: 'Sandrone ha costruito sedie troppo resistenti. Rompile e libera gli amici.' },
      { name: 'Il night club dei coccodrilli', sub: 'Stefano ed Elena', chapter: 'LXXV', friend: 'elena', weak: 'both', intro: 'I coccodrilli sorvegliano il club. Stefano ed Elena contano su Grisbino.' },
      { name: 'La finale delle Quattro Ganasce', sub: 'Tre boss per la cintura', chapter: 'LXIX', friend: 'stefano', friend2: 'arlecchino', rules: { bossCount: 3 }, intro: 'Brisé, il Bandito delle Noci e il campione finale cercano la cintura. Sconfiggi tutti e tre.' },
    ],
  },
  {
    id: 'indagini', name: 'I canali e il Luna Park', ruleName: 'Raccogli le fette-indizio', rules: { gemGoal: 35, skipBoss: true },
    sky: [0x3a4a7a, 0x9a7ab8], fog: 0x6a5a8a, grass: 0x4a7a6a, earth: 0x3a3a4a, props: ['house', 'lantern', 'antenna'], islands: 10,
    enemy: { kind: 'detective', name: 'Ombra del covo', color: 0x4a4a5a, weak: 'slap', speed: 2.8, hp: 1, density: 0.5 },
    boss: { kind: 'spider', name: 'Il Topo-Ragno', color: 0x8a3ab8, hp: 10 }, music: { root: 50, bpm: 104, pat: 1 },
    levels: [
      { name: 'Il caso di Rosa', sub: 'La prima mappa di indizi', chapter: 'LXXIII', friend: 'stefano', intro: 'Stefano cerca una persona scomparsa. Raccogli le fette-indizio. Qui non serve sconfiggere un boss.' },
      { name: 'La vecchia fiamma di Elena', sub: 'Un caso senza collegamenti', chapter: 'LXXIV', friend: 'elena', intro: 'Elena chiede aiuto a Stefano. Raccogli gli indizi e apri il portale.' },
      { name: 'Mission: Improbable', sub: 'Il covo dei coccodrilli', chapter: 'LXXVII', friend: 'alex', intro: 'Alex ha hackerato la sicurezza. Raccogli le prove senza farti scoprire.' },
      { name: 'Il gemello veneziano', sub: 'Gli indizi lungo i canali', chapter: 'LXXX', friend: 'bepi', intro: 'Bepi conosce i canali di Venezia. Trova le fette-indizio con il suo aiuto.' },
      { name: 'Il mirabolante Topo-Ragno', sub: 'Il Luna Park', chapter: 'LXXXI', friend: 'pierre', friend2: 'stefano', rules: { skipBoss: false }, intro: 'Pierre è scomparso nel Luna Park. Raccogli gli indizi e sconfiggi il Topo-Ragno.' },
    ],
  },
  {
    id: 'silicio', name: 'Il covo dei coccodrilli', ruleName: 'Vento laterale', rules: { wind: 2.2 },
    sky: [0x5a7a8a, 0xc86ab8], fog: 0x8a7a9a, grass: 0x5a9a7a, earth: 0x4a3a5a, props: ['antenna', 'rock', 'house'], islands: 11,
    enemy: { kind: 'croc', name: 'Coccodrillo del covo', color: 0x4a8a5a, weak: 'charge', speed: 3.0, hp: 1, density: 0.6 },
    boss: { kind: 'rapajoe', name: 'Rapa Joe, super-cultista', color: 0xeadcf5, hp: 11 }, music: { root: 52, bpm: 128, pat: 0 },
    levels: [
      { name: 'Puzza di silicio', sub: 'I server del covo', chapter: 'LXXVI', friend: 'alex', intro: 'Alex entra nei server del covo. Il vento delle ventole spinge Grisbino verso il vuoto.' },
      { name: 'Lacrime di coccodrillo', sub: 'Il bar di Paolone', chapter: 'LXXVIII', friend: 'elena', weak: 'slap', intro: 'Elena vuole entrare nel covo da cliente. Il vento, però, non era nel piano.' },
      { name: 'Recrudescenze coccodrillesche', sub: 'La sburropizza del bar', chapter: 'LXXIX', friend: 'paolone', weak: 'charge', intro: 'I coccodrilli irrompono durante la cena. Resisti al vento e proteggi la sburropizza.' },
      { name: 'Lotta contro il 5G', sub: 'Antenne e onde', chapter: 'LXXXV', friend: 'ciriaco', weak: 'both', intro: 'Le antenne cambiano il vento. Ciriaco cerca una frequenza sicura.' },
      { name: 'Lo scontro del badile', sub: 'Rapa Joe', chapter: 'LXXXVIII', friend: 'luca', friend2: 'joe', intro: 'Luca impugna il badile. Sconfiggi Rapa Joe e libera Joe.' },
    ],
  },
  {
    id: 'carpaneto', name: 'Gossolombolo e Carpaneto', ruleName: 'Isole che crollano', rules: { crumblingPlatforms: true },
    sky: [0x9a8a7a, 0xe8d8b8], fog: 0xc8b8a8, grass: 0x8a9a5a, earth: 0x6a4a3a, props: ['lantern', 'tree', 'rock'], islands: 11,
    enemy: { kind: 'bigot', name: 'Neo-bigotto', color: 0x6a5a7a, weak: 'slap', speed: 2.7, hp: 1, density: 0.58 },
    boss: { kind: 'bigot', name: 'Navi, il doppelganger', color: 0x3a2a4a, hp: 12 }, music: { root: 49, bpm: 106, pat: 1 },
    levels: [
      { name: 'Ritorno a Gossolombolo', sub: 'La gattina in pericolo', chapter: 'CIV', friend: 'ivan', intro: 'Una gattina è in pericolo nel vicolo. Frate Ivan arriva in aiuto. Le isole non reggono a lungo.' },
      { name: 'Carpaneto Shinken', sub: 'La sfida di Padre Picchio', chapter: 'CVI', friend: 'picchio', intro: 'Padre Picchio sfida Frate Ivan. Attraversa il monastero prima che le isole crollino.' },
      { name: 'Il miracolo di Santa Bonarda', sub: 'Il gattino sull’albero', chapter: 'CVII', friend: 'tom', intro: 'Un gattino è bloccato su un albero. Le isole crollano dopo ogni passo.' },
      { name: 'L’arma segreta', sub: 'Il monopattino di Frate Ivan', chapter: 'CXII', friend: 'alex', intro: 'Un dispositivo magico minaccia la città. Frate Ivan corre sulle isole che crollano.' },
      { name: 'Doppelganger sull’oceano', sub: 'Navi, il doppio di Frate Ivan', chapter: 'CXIII', friend: 'ivan', friend2: 'ciriaco', intro: 'Navi attende sull’acqua con una copia del Carpaneto Shinken. Sconfiggilo e libera gli amici.' },
    ],
  },
  {
    id: 'finale', name: 'Marte e il Benaco', ruleName: 'Ghiaccio e gravità bassa', rules: { gravityScale: 0.68, accelScale: 0.38, jumpScale: 1.04 },
    sky: [0x2a1a3a, 0xff7a4a], fog: 0xc0583a, grass: 0xc8502e, earth: 0x6a2a1a, props: ['rock', 'antenna', 'tree'], islands: 12,
    enemy: { kind: 'drone', name: 'Drone della colonia', color: 0xb8bcc8, weak: 'slap', speed: 3.2, hp: 1, density: 0.62 },
    boss: { kind: 'magnate', name: 'L’AntiRazzoPupazzo', color: 0x8a5aff, hp: 14 }, music: { root: 46, bpm: 136, pat: 2 },
    levels: [
      { name: 'Rosso Marte', sub: 'Il razzo pupazzo', chapter: 'CXXVIII', friend: 'alex', intro: 'Alex parte per Marte sul razzo pupazzo. La bassa gravità cambia i salti.' },
      { name: 'The Geppo Game', sub: 'Un cyborg testardo', chapter: 'CXXX', friend: 'chat', weak: 'charge', intro: 'Geppo si ricostruisce e assorbe energia. Sul ghiaccio ogni frenata è più lunga.' },
      { name: 'La sfida di Perfect Geppo', sub: 'La Super ScvreBadile', chapter: 'CXXXI', friend: 'luca', weak: 'slap', intro: 'Luca e la Super ScvreBadile sono l’ultima speranza. Attento al ghiaccio.' },
      { name: 'Sopra le acque del Benaco', sub: 'L’Aurora di Eustachio', chapter: 'CXLIII', friend: 'eustachio', friend2: 'rosa', sky: [0x5aa7d8, 0xd8f3ff], fog: 0xbfe8ff, grass: 0x5a9a6a, earth: 0x4a5a6a, props: ['rock', 'tree'], intro: 'Eustachio porta Grisbino e Rosa sull’Aurora. Il ghiaccio copre le isole.' },
      { name: 'La gara di bob', sub: 'L’AntiRazzoPupazzo', chapter: 'CXLVI', friend: 'lucinda', friend2: 'chat', sky: [0x8ac8ff, 0xffffff], fog: 0xe8f4ff, grass: 0xd8f0ff, earth: 0x7a8a9a, props: ['rock', 'tree'], intro: 'L’AntiRazzoPupazzo ha ghiacciato la pista. Ultima discesa e duello finale.' },
    ],
  },
]

const MINIGAME_ROTATION = ['quick', 'bomb', 'air'];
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
  const final = levelIndex === 4;
  const rules = { ...block.rules, ...(level.rules || {}) };
  if (rules.timeLimit) rules.timeLimit = [240, 220, 200, 180, 240][levelIndex];
  if (rules.gemGoal) rules.gemGoal += levelIndex * 5;
  if (rules.wind) rules.wind = Number((rules.wind + levelIndex * 0.25).toFixed(2));
  const bossCount = rules.bossCount || 1;
  const baseBossHp = final ? block.boss.hp + Math.floor(blockIndex / 2) : 2 + Math.floor(blockIndex / 3) + Math.floor(levelIndex / 2);
  const hasBonus = levelIndex === 1 || levelIndex === 3;
  const minigame = hasBonus ? {
    id: `bonus-${block.id}-${levelIndex + 1}`,
    type: MINIGAME_ROTATION[bonusIndex % MINIGAME_ROTATION.length],
    tier: Math.floor(bonusIndex / MINIGAME_ROTATION.length) + 1,
  } : null;
  if (hasBonus) bonusIndex++;
  const tintAmount = (block.tintAmount ?? 0.035) * levelIndex;
  const tintTarget = block.tint ?? 0xffffff;
  const friends = [CHARACTERS[level.friend]];
  if (level.friend2) friends.push(CHARACTERS[level.friend2]);
  return {
    id: `${block.id}-${levelIndex + 1}`,
    name: level.name,
    sub: level.sub,
    intro: level.intro,
    chapter: level.chapter,
    ruleName: block.ruleName,
    rules,
    blockIndex,
    levelInBlock: levelIndex + 1,
    legacy: false,
    seed: 101 + index * 37,
    islands: block.islands + Math.floor(blockIndex / 3) + (levelIndex % 2),
    sky: level.sky || [mixColor(block.sky[0], tintTarget, tintAmount), mixColor(block.sky[1], tintTarget, tintAmount * 0.7)],
    fog: level.fog || mixColor(block.fog, tintTarget, tintAmount * 0.5),
    grass: level.grass || mixColor(block.grass, tintTarget, (levelIndex % 3) * 0.04),
    earth: level.earth || block.earth,
    props: level.props || block.props,
    enemy: {
      ...block.enemy,
      weak: level.weak || block.enemy.weak,
      speed: Number((block.enemy.speed + blockIndex * 0.08 + levelIndex * 0.06).toFixed(2)),
      density: Math.min(0.88, block.enemy.density + levelIndex * 0.025),
    },
    boss: {
      kind: final ? block.boss.kind : block.enemy.kind,
      name: final ? block.boss.name : `${block.enemy.name} Alpha`,
      color: final ? block.boss.color : block.enemy.color,
      hp: Math.max(2, Math.ceil(baseBossHp / bossCount)),
    },
    friends,
    minigame,
    music: { root: block.music.root + [0, 2, -2, 3, -1][levelIndex], bpm: block.music.bpm + levelIndex * 3, pat: (block.music.pat + levelIndex) % 3 },
  };
}));

export const NEW_LEVEL_COUNT = NEW_LEVELS.length;
export const LEVEL_BLOCKS = BLOCK_DEFS.map((block, blockIndex) => ({
  id: block.id,
  name: block.name,
  ruleName: block.ruleName,
  levels: NEW_LEVELS.slice(blockIndex * 5, blockIndex * 5 + 5),
}));
export const LEVELS = [...NEW_LEVELS, ...LEGACY_LEVELS.map((level) => ({ ...level, legacy: true }))];
