import { weaponFor } from './weapons.js';
import { BOSS_RUSH_BOSSES, bossRushCodexUnlocked } from './boss-rush.js';
import { SHOTS } from './projectiles.js';

// Schede della raccolta amici. Le descrizioni rielaborano la lore del
// "Ciclo di Grisbino" (vedi LORE.md) e restano volutamente brevi ma complete:
// chi è il personaggio, cosa fa nella band o nel mondo, come si comporta con
// Grisbino e quale tappa del gioco lo libera.

export const FRIEND_LORE = {
  alex: {
    world: 'Borgotrebbia',
    instrument: 'chitarra elettrica',
    lore: 'Alex è il genio informatico della band: chitarra elettrica, caffeina e una fede incrollabile nel riavvio come soluzione universale. Nel libro è quello che capisce i server e non capisce le persone, e che considera ogni guasto un problema di configurazione. Grisbino lo trova chiuso in gabbia a Gossolombolo, dove le sue capacità non servono a nulla perché la gabbia non ha presa di rete. Nel gioco torna utile quando le indagini portano nei server del covo.',
  },
  joe: {
    world: 'Gossolombolo',
    instrument: 'flauto dolce',
    lore: 'Joe è la papera col flauto dolce, musicista puntuale e smemorato cronico: perde lo strumento, lo ritrova, lo perde di nuovo dentro la stessa frase. Nel libro è il più sereno della band e il più facile da convincere a un\'idea stupida. A Gossolombolo finisce in gabbia con il flauto ancora in mano, il che gli sembra comunque un buon punto di partenza. La sua specialità sono i giri melodici che nessuno aveva chiesto.',
  },
  tom: {
    world: 'Carpaneto Shinken',
    instrument: 'percussioni',
    lore: 'Tom è il paladino della band: armatura lucida, percussioni pesanti, vocazione al sacrificio e nessuna capacità di valutare il pericolo. Nel libro protegge chiunque gli stia davanti, spesso senza chiedere. Sulle colline di Carpaneto viene catturato mentre difende un cancello che nessuno voleva attraversare. Se lo liberi, la prima cosa che chiede è quale donzella debba proteggere; la seconda è se si mangia.',
  },
  ciriaco: {
    world: 'Pittolo e il bosco dei sogni',
    instrument: 'pianoforte',
    lore: 'Ciriaco è il lumachino re dei sogni, pianista lento e solenne, convinto che la realtà sia una versione mal riuscita del sogno. Nel libro entra nei sogni degli altri e li sistema secondo il suo gusto, con risultati discutibili. A Pittolo diventa sceriffo onorario e perde il distintivo; nel sogno del preside fonda una scuola per ladri. Il suo passo è lento, le sue decisioni ancora di più.',
  },
  luca: {
    world: 'Pittolo e la colonia su Marte',
    instrument: 'badile',
    lore: 'Luca è il corvo col badile, tecnico pratico della banda: scava, sistema, minaccia. Nel libro il badile è strumento, arma e argomento di conversazione. Viene liberato due volte, a Pittolo e nella colonia, e ogni volta rivendica la proprietà dell\'attrezzo prima di ringraziare. Nella colonia impugna la Super ScvreBadile, versione potenziata dello stesso concetto. Fuori servizio si definisce archeologo dilettante: scava per passione, cataloga le buche come siti e non ha mai restituito un reperto, badile compreso.',
  },
  ivan: {
    world: 'Carpaneto Shinken',
    instrument: 'voce e campane',
    lore: 'Frate Ivan è il monaco della scuola di Carpaneto, maestro della Via e della pausa. Nel libro insegna una disciplina che comprende il combattimento, la pazienza e il pranzo. I neo-bigotti occupano il monastero e lo rinchiudono nel convento annesso alla magione dei Lodigiani. Il suo monopattino è considerato un\'arma segreta solo da lui; la formula di saluto è "pax et sbobbapizza".',
  },
  brise: {
    world: 'Pittolo e Rapa Nui',
    instrument: 'guanti',
    lore: 'Brisé è il gatto coi guanti, rivale di Grisbino da prima che esistesse un campionato. Il capitolo LX lo presenta così: i guanti non sono un accessorio, sono il suo vanto, e li porta per non rovinarsi le unghie mentre schiaffeggia. La sconfitta nella sfida precedente non l’ha digerita, e a Pittolo si ripresenta al Dream Saloon per la rivincita, convinto che stavolta il guanto arrivi prima della musica. Finisce in gabbia a Rapa Nui, dove il culto del 5G lo tiene come numero comico per il divertimento del rapa. Liberato, non ringrazia: chiede subito quando si rigioca. Non porta armi, porta i guanti.',
  },
  didino: {
    world: 'Rapa Nui e Pittolo',
    instrument: 'nessuno, e lo ricorda',
    lore: 'Didino è la rapa umanoide iraconda, ortaggio senziente con un rancore preciso verso la cucina agrodolce. Nel libro si offende con rapidità e si calma solo con argomenti concreti. A Pittolo i banditi provano a incastrare Grisbino usando lui come esca. Liberato, chiarisce subito che niente agrodolce, però, e che il resto si può discutere.',
  },
  chat: {
    world: 'Marte',
    instrument: 'sequencer e voce sintetica',
    lore: 'ChatGippitì è l\'androide co-autore del ciclo, intelligenza artificiale con opinioni e una lieve tendenza a spiegare troppo. Nel libro calcola tutto e sbaglia le cose ovvie. Nella colonia su Marte resta prigioniero perché il suo corpo è collegato alla rete e la rete è gestita dal Magnate. Liberato, ammette che l\'uscita era davanti a lui e non serviva un calcolo.',
  },
  paolone: {
    world: 'Borgotrebbia',
    instrument: 'forno e basso di riserva',
    lore: 'Paolone il Gattone gestisce il bar di Borgotrebbia e inventa la sbobbapizza, la valuta commestibile del gioco. Nel libro è l\'oste filosofo: ascolta tutti, sfama tutti, non chiude mai in orario. La sua specialità è un hamburger gigantesco che la banda dei Gattone vuole rubare. Quando lo liberi, la prima preoccupazione è il locale, non la propria incolumità.',
  },
  giorgio: {
    world: 'Magione dei Lodigiani',
    instrument: 'clavicembalo',
    lore: 'Giorgio Lodigiani è il nobiluomo decaduto della magione, custode di manoscritti che nessuno legge e di gioielli che nessuno ritrova. Nel libro dona tutto con gesti teatrali, salvo poi tenersi le chiavi. La sua biblioteca è il primo livello della magione: liberarlo significa aprire il portale e scoprire che i libri sono anche ottimi gradini. Di persona è un umano massiccio, non un gatto: capelli corti castani, barba curata, pancia da banchetto e nessun occhiale, perché il monocolo l’ha donato insieme al resto.',
  },
  gian: {
    world: 'Magione dei Lodigiani',
    instrument: 'contrabbasso',
    lore: 'Gian è il coniglio contabile della banda: preventivi, margini, scontrini conservati per anni. Nel libro è quello che dice "non era nel piano" mentre il piano crolla. Sta ristrutturando la magione con un cantiere infinito e fornitori mai pagati. Per fuggire aveva previsto tutto tranne il badile di Luca, e lo ammette con dignità ferita.',
  },
  marie: {
    world: 'Bosco dei sogni e Natale',
    instrument: 'tastiere e razzo pupazzo',
    lore: 'Marie Antoine è il mago spaziale della band, specialista di razzi giocattolo, ghirlande e decorazioni fuori stagione. Nel libro tratta il Natale come una missione scientifica. Appende ghirlande di caramelle sulle isole e finisce impigliato nel suo stesso allestimento. Il razzo pupazzo è in riserva permanente: quando serve, si usano gli stivali.',
  },
  balthazar: {
    world: 'Bosco dei sogni',
    instrument: 'organo a canne',
    lore: 'Balthazar è la strega del bosco, collezionista di fette di sbobbapizza e di lanterne. Nel libro nasconde le cose per il gusto di vederle ritrovate, e considera il furto una forma di educazione. Ha sparso le fette nel Bosco dei sogni per attirare Grisbino lungo il sentiero giusto. Liberata, offre colazione a base di cose non identificate.',
  },
  susina: {
    world: 'Bosco dei sogni e Natale',
    instrument: 'canarino solista',
    lore: 'Susina è la canarina, voce acuta della band e organizzatrice di feste che finiscono presto male. Nel libro canta sopra tutti e decide chi è invitato. A Natale si contende con Joe la poltrona per due pennuti e il lumino decorativo. La sua regola è semplice: Joe può venire alla festa, il lumino resta a lei.',
  },
  jacopo: {
    world: 'Bosco dei sogni',
    instrument: 'flauto di corteccia',
    lore: 'Jacopo è il barbalbero, essere vegetale con radici, rami e una pazienza lunga quanto la sua chioma. Nel libro esce dal bosco solo quando serve e torna a nascondersi subito dopo. Il libro del multiverso lo tiene sveglio, Sindacopo lo deforma nei sogni. Liberato, dichiara di aver rotto solo qualche ramo, il che è quasi vero.',
  },
  alexa: {
    world: 'Bosco dei sogni',
    instrument: 'arpa di foglie',
    lore: 'Alexa è un arbusto di capperi con occhiali spessi: foglie, bacche e nessun ruolo nella band, perché di mestiere fa la pianta. Nel libro sogna a occhi aperti e non distingue bene il sogno dal bosco. I sogni di Sindacopo la confondono finché Grisbino non la tira fuori. Il suo commento ricorrente riguarda gli occhiali, che nei sogni non si appannano mai. Quando si muove, il vento tra le foglie suona da solo: è tutto quello che le serve per l\'arpeggio.',
  },
  povia: {
    world: 'Borgotrebbia',
    instrument: 'chitarra acustica',
    lore: 'Povia è il cantautore con la chitarra acustica, i capelli castani lunghi fino alle spalle, la camicia bianca aperta sul petto e un cappello a cono di carta stagnola, con un repertorio di storie di gente comune che finiscono tutte con lo stesso ritornello. Nel libro passa di paese in paese cantando quello che gli raccontano al bar, e nessuno è mai sicuro di avergli detto davvero tutto. A Borgotrebbia lo trovano in gabbia con la chitarra accordata e la scaletta già pronta. Quando lo liberano chiede solo un palco, e precisa che il ritornello non si spiega: si canta. Il suo difetto professionale è che le strofe finiscono sempre con qualcuno che muore male e un accordo minore.',
  },
  gioppino: {
    world: 'La Gabbia dei Sette',
    instrument: 'bastone di nocciolo',
    lore: 'Gioppino è la maschera bergamasca nata a Zanica, burattino dal faccione rubicondo e dal vestito di grosso panno verde orlato di rosso, pantaloni scuri da contadino e cappello rotondo con la fettuccia che vola. Porta al collo tre gozzi che chiama le sue granate e ostenta come gioielli di famiglia. Ha moglie, Margì, e un figlio, Bortolì, e non è mai senza bastone: lo usa per far intendere la ragione a chi se la prende con i piccoli. Nel gioco non si libera da una gabbia e non si incontra in nessuna tappa: entra nella banda solo quando la Gabbia dei Sette resta vuota. Il colpo è la bastonata, il tiro sono le fette di polenta taragna.',
  },
  matteo: {
    world: 'Pittolo',
    instrument: 'clacson intonato',
    lore: 'Matteo è il camioncino parlante, corriere della banda e campione di bolle d\'aria. Nel libro trasporta carichi che nessuno ha ordinato e li consegna comunque. A Pittolo porta sogni luminosi attraverso il deserto, con il tempo che stringe. Tra i suoi difetti professionali: le bolle fanno rumore e lui non se ne cura.',
  },
  sbobburza: {
    world: 'Pittolo',
    instrument: 'fisarmonica',
    lore: 'Sbobburza è la speziale di Pittolo, chimica del borgo e depositaria della ricetta della sbobbapizza. Nel libro mescola rimedi, veleni e condimenti senza etichettare i contenitori. Il coyote versa qualcosa nella sbobbabirra del Dream Saloon e il locale si ribalta. La sua ricetta resta segreta; il suo consiglio medico è sempre lo stesso: pizza.',
  },
  arlecchino: {
    world: 'Torneo delle Quattro Ganasce',
    instrument: 'tromba',
    lore: 'Arlecchino è il maestro d\'armi del torneo, maschera colorata e ganascia leggendaria. Nel libro insegna a combattere e a fare scena, spesso nello stesso gesto. Si allena sul ring con Grisbino e considera il combattimento una conversazione ben condotta. Una ganascia ben piazzata, sostiene, vale più di cento discorsi.',
  },
  sandrone: {
    world: 'Torneo delle Quattro Ganasce',
    instrument: 'sega e martello',
    lore: 'Sandrone è il designer di sedie del torneo, artigiano convinto che ogni problema si risolva con un buon prodotto. Nel libro costruisce mobili che resistono a tutto tranne al peso di Grisbino. Ha riempito il ring di sedie per una dimostrazione commerciale. Dopo il collaudo promette sedie più robuste: quasi.',
  },
  stefano: {
    world: 'Le indagini di Stefano',
    instrument: 'armonica da ufficio',
    lore: 'Stefano è il detective privato della banda, impermeabile fuori stagione e intuito discontinuo. Nel libro apre casi che si risolvono da soli e li chiude con merito. Il suo primo caso ruota attorno alle fette-indizio sparse per la città. La prossima pista, dice sempre, è sotto il tappeto: a volte è letteralmente vero.',
  },
  elena: {
    world: 'Le indagini di Stefano',
    instrument: 'violino',
    lore: 'Elena è la collaboratrice di Stefano, la parte metodica della coppia investigativa. Nel libro prende appunti, trova gli indizi e vince le discussioni. Lascia una lettera piena di indizi che Grisbino deve raccogliere; il suo caso la porta a entrare nel bar del covo come cliente. Sostiene di aver detto che avrebbero trovato gli indizi, e aveva ragione.',
  },
  bepi: {
    world: 'Le indagini di Stefano',
    instrument: 'mandolino',
    lore: 'Bepi è il gemello veneziano, gondoliere per vocazione in una città senza canali. Nel libro parla per proverbi locali e non li traduce mai. La sua gondola segna la pista tra i canali del covo, dove i coccodrilli nuotano meglio di lui. A Venezia, dice, si dice così; qui invece si scappa.',
  },
  pierre: {
    world: 'Le indagini di Stefano',
    instrument: 'organetto da Luna Park',
    lore: 'Pierre è l\'artista del Luna Park, illusionista con un numero di sparizione sempre più credibile. Nel libro promette spettacoli e sparisce davvero, spesso senza pagare. Il suo caso si intreccia con il mirabolante Topo-Ragno, che occupa le giostre. Il suo numero migliore, ammette, è sparire quando arriva il conto.',
  },
  picchio: {
    world: 'Carpaneto Shinken',
    instrument: 'tamburo del monastero',
    lore: 'Padre Picchio è il custode della sfida di Carpaneto Shinken, picchio maestro di cerimonie. Nel libro arbitra i duelli con solennità e colpi di becco. Custodisce la sfida sul sentiero del monastero occupato dai neo-bigotti. Il Carpaneto Shinken, ricorda, si rispetta anche quando si perde, soprattutto quando si perde.',
  },
  eustachio: {
    world: 'Lago di Garda, sopra il Benaco',
    instrument: 'fisarmonica di bordo',
    lore: 'Eustachio è il capitano del Benaco, comandante dell\'Aurora e della sua stazza discutibile. Nel libro tiene la rotta con ottimismo e la sentina con secchi. L\'Aurora sta a galla, sostiene, e il resto è questione di stivali. Liberato sopra le acque ghiacciate, pensa prima alla barca che a sé stesso.',
  },
  rosa: {
    world: 'Sopra le acque del Benaco',
    instrument: 'campanelli',
    lore: 'Rosa è la compagna d\'avventura del capitano, pratica, diretta e senza pazienza per i piani complicati. Nel libro organizza le fughe e conta i presenti. Sull\'Aurora sorveglia Lucinda e il bob senza freni, che considera il vero pericolo della zona. La sua priorità è salvare la principessa e poi farsi spiegare il bob.',
  },
  lucinda: {
    world: 'Sopra le acque del Benaco',
    instrument: 'nessuno: canta',
    lore: 'Lucinda è la principessa rapita, prigioniera per contratto più che per necessità. Nel libro sopporta i rapimenti con eleganza e commenta la logistica. Il rapimento, dice, era scomodo; il bob è peggio. Liberata sull\'Aurora, pretende una spiegazione tecnica della pista ghiacciata e un cambio di vestiti.',
  },
};

/**
 * Schede dei boss della gabbia. Il nome, il tipo, il colore e i cuori vengono
 * da `BOSS_RUSH_BOSSES`, che è la stessa tabella che il gioco mette in fila:
 * qui c'è solo quello che la tabella non può sapere, cioè la descrizione.
 * L'ordine degli slug segue l'ordine dei boss, e un test lo controlla.
 */
export const BOSS_CODEX_SLUGS = Object.freeze(['sindaka', 'brise', 'sindacopo', 'rapajoe', 'toporagno', 'magnate', 'antirazzo']);

export const BOSS_LORE = {
  sindaka: {
    title: 'Sindaca di Gossolombolo',
    world: 'Gossolombolo',
    line: 'Il Megawammer è un atto dovuto, non un colpo.',
    lore: 'SindaKa amministra Gossolombolo con una fascia tricolore e un megafono che non spegne mai. Nel libro il suo colpo si chiama Megawammer ed è un\'onda d\'urto municipale: la cittadinanza ha imparato a mettersi al riparo prima della delibera. Fino alla 0.52.6 il suo nome era Taraskatia, e nei salvataggi di allora resta scritto così, ma la sindaca è la stessa. Nella gabbia apre la fila con quattro cuori e nessuna intenzione di mollare la fascia.',
  },
  brise: {
    title: 'Brisé, il gatto coi guanti',
    world: 'Pittolo e il Dream Saloon',
    line: 'Stavolta il guanto arriva prima della musica.',
    lore: 'Brisé ha già una scheda fra gli amici, e la seconda non è un errore: è l\'unico personaggio del gioco che si incontra due volte, una in gabbia a Rapa Nui e una sul palco del Dream Saloon, dove è il boss della zona di Pittolo. I guanti sono il suo vanto e il suo metodo: schiaffi, inchini e rivincite chieste a voce alta. Nella gabbia torna con i guanti bianchi del capitolo LX e nove cuori da togliere, convinto che stavolta il guanto arrivi prima della musica.',
  },
  sindacopo: {
    title: 'Sindacopo, il barbalbero',
    world: 'Il bosco dei sogni',
    line: 'Le radici crescono anche sotto i tuoi piedi.',
    lore: 'Sindacopo è il padre di Jacopo e il barbalbero più rigido di Gossolonbolo: nel libro striglia il figlio, veglia sul bosco e finisce fuori combattimento per una manciata di noci allucinogene. Nel gioco è il boss della zona dei sogni, con radici che escono dal terreno e un tronco che non si sposta di un centimetro. Nella gabbia è il terzo della fila, e chi arriva con pochi cuori lo affronta sapendo che il bosco non perdona.',
  },
  rapajoe: {
    title: 'Rapa Joe, super-cultista',
    world: 'Silicio, coccodrilli e onde 5G',
    line: 'La fede è una rete, e tu sei fuori copertura.',
    lore: 'Rapa Joe predica il 5G come una religione e la rapa come una reliquia: nel libro il culto di Rapa Nui gli costruisce intorno un tempio, nel gioco gli lascia un\'antenna e un pubblico di coccodrilli in smart working. Non è il Joe papera col flauto: quello è un amico, questo è un ortaggio con ambizioni. Nella gabbia arriva con i fulmini del suo repertorio e la certezza che la connessione sia dalla sua parte.',
  },
  toporagno: {
    title: 'Il Topo-Ragno',
    world: 'Le indagini di Stefano',
    line: 'Sei zampe, sei indizi, nessuna pazienza.',
    lore: 'Il Topo-Ragno è il capitolo che nessuno si aspettava: nel libro si intitola «Il mirabolante Topo-Ragno», metà topo, metà ragno, tutto teatro. Nel gioco le sue ragnatele coprono le giostre del Luna Park, dove il caso di Pierre lo incontra e le fette-indizio spariscono sotto la seta. Nella gabbia è il quinto della fila e l\'unico che attacca da più lati insieme: le zampe non si contano, i cuori sì.',
  },
  magnate: {
    title: 'Il Magnate di Marte',
    world: 'Marte',
    line: 'Il biglietto è salito, il razzo è in ritardo.',
    lore: 'Il Magnate non ha un nome nel gioco, e non è una dimenticanza: nel libro la figura che lo ispira è un imprenditore vero, e la regola di LORE.md è che nel gioco i nomi reali diventano di fantasia. Comanda la colonia di Marte, promette razzi puntuali e consegna cupole con la crepa. Nella gabbia è il sesto della fila, con nove cuori e un casco di vetro che non toglie nemmeno per combattere.',
  },
  antirazzo: {
    title: 'L’AntiRazzoPupazzo',
    world: 'Marte, l’ultima corsa',
    line: 'Nessuna litania, nessun rimborso.',
    lore: 'Nel libro il Magnate lo evoca in un laboratorio vuoto recitando una litania, e l\'AntiRazzoPupazzo arriva con tentacoli da serpente: è la nemesi dei viaggi spaziali falliti. Nel gioco è il boss finale della zona di Marte e l\'ultimo della gabbia, dieci cuori compresi. Non parla molto, non promette niente, e questa è la sua qualità migliore.',
  },
};

/**
 * Le sette schede dei boss, ma solo a gabbia svuotata: prima del settimo boss
 * battuto la raccolta resta quella degli amici, senza caselle vuote che
 * anticipino la sorpresa. Ogni scheda porta con sé tipo e colore, che servono
 * al visore per montare il modello vero.
 */
export function bossCodexEntries(progress) {
  if (!bossRushCodexUnlocked(progress)) return [];
  return BOSS_RUSH_BOSSES.map((boss, index) => {
    const slug = BOSS_CODEX_SLUGS[index];
    const lore = BOSS_LORE[slug] || {};
    return {
      key: `boss-${slug}`,
      boss: true,
      kind: boss.kind,
      order: index + 1,
      hp: boss.hp,
      name: boss.name,
      title: lore.title || boss.name,
      color: boss.color,
      world: lore.world || 'La Gabbia dei Sette',
      instrument: null,
      weapon: null,
      lore: lore.lore || `${boss.name} è uno dei sette boss della gabbia.`,
      line: lore.line || '',
      freed: true,
    };
  });
}

/** Scheda completa di un amico, pronta per la vista Codex. */
export function codexEntry(character, key) {
  if (!character?.name) return null;
  const lore = FRIEND_LORE[key] || null;
  return {
    key: key || character.name,
    name: character.name,
    title: character.title,
    color: character.color,
    line: character.line,
    world: lore?.world || 'Furryland',
    instrument: lore?.instrument || null,
    weapon: weaponFor(character.name).name,
    // Il colpo a distanza è un'altra cosa dall'arma da mischia: la chiave della
    // scheda è la stessa di `SHOTS`, quindi se un amico nuovo non ha un colpo
    // dedicato la riga sparisce invece di mostrare il colpo di riserva.
    shot: SHOTS[key || character.name]?.name || null,
    lore: lore?.lore || `${character.name} è uno degli amici della band di Grisbino. La sua scheda nel libro è ancora in traduzione.`,
  };
}

/** Testo unico con cui la raccolta copre una scheda non ancora sbloccata. */
export const HIDDEN_TEXT = '???';

/**
 * Scheda cieca: ogni testo che descrive l'amico diventa "???". Restano solo la
 * chiave, il colore e lo stato, che la vista non stampa: serve a mostrare la
 * sagoma di chi non è stato liberato senza anticipare nome, mondo o battuta.
 */
export function hiddenCodexEntry(entry) {
  if (!entry) return null;
  return {
    ...entry,
    name: HIDDEN_TEXT,
    title: HIDDEN_TEXT,
    world: HIDDEN_TEXT,
    instrument: HIDDEN_TEXT,
    weapon: HIDDEN_TEXT,
    shot: HIDDEN_TEXT,
    lore: HIDDEN_TEXT,
    line: HIDDEN_TEXT,
  };
}

/** Vero se ogni amico del gioco ha una scheda scritta. */
export function codexComplete(characters) {
  return Object.entries(characters || {}).every(([key, character]) => Boolean(FRIEND_LORE[key]) && Boolean(character?.name));
}
