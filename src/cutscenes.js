// Cutscene narrate prima di ogni livello. Il tono è quello di un racconto per
// bambini, ma il contenuto resta grottesco, greve e bizzarro come il libro:
// il gioco non è per bambini e i testi non lo nascondono.
// Ogni pannello ha un testo e una scena; le scene sono disegnate in SVG
// procedurale (vedi sceneMarkup) con palette fisse per regione.

export const SCENES = {
  borgo: {
    name: 'Borgo', sky: ['#8fd0ff', '#ffe7bd'], hills: ['#7fc06a', '#4f8a48'], ink: '#2a2018',
    accent: '#e88a3a', motif: 'borgo', vignette: 0.18,
  },
  magione: {
    name: 'Magione', sky: ['#c9a3d8', '#ffe8cf'], hills: ['#7a4f6a', '#3f2a3a'], ink: '#221018',
    accent: '#f0c040', motif: 'magione', vignette: 0.28,
  },
  neve: {
    name: 'Neve', sky: ['#a9c8ff', '#fdfdff'], hills: ['#e3ecf8', '#b9cbe4'], ink: '#2a3040',
    accent: '#d23a3a', motif: 'neve', vignette: 0.14,
  },
  bosco: {
    name: 'Bosco dei sogni', sky: ['#141a30', '#4a5a6a'], hills: ['#22301f', '#101a12'], ink: '#0c1410',
    accent: '#9ad48a', motif: 'bosco', vignette: 0.42,
  },
  deserto: {
    name: 'Deserto', sky: ['#ffc48a', '#ffe9c0'], hills: ['#e0a860', '#b87a42'], ink: '#4a2a18',
    accent: '#8a3a2a', motif: 'deserto', vignette: 0.2,
  },
  ring: {
    name: 'Ring', sky: ['#2a1f2f', '#7a3a5a'], hills: ['#3a2436', '#1e1220'], ink: '#100810',
    accent: '#ffd23a', motif: 'ring', vignette: 0.4,
  },
  notturno: {
    name: 'Città di notte', sky: ['#141a2e', '#3a4a6a'], hills: ['#1c2438', '#0e1420'], ink: '#0a0e16',
    accent: '#ffd23a', motif: 'notturno', vignette: 0.42,
  },
  server: {
    name: 'Server', sky: ['#101c1a', '#2a4a44'], hills: ['#12332e', '#081a17'], ink: '#040e0c',
    accent: '#5ef0c0', motif: 'server', vignette: 0.44,
  },
  monastero: {
    name: 'Monastero', sky: ['#ffb48a', '#fff0d0'], hills: ['#b9c85a', '#6f8a3a'], ink: '#3a2a18',
    accent: '#c85a2a', motif: 'monastero', vignette: 0.2,
  },
  isola: {
    name: 'Isola', sky: ['#7fd0d8', '#ffe9b0'], hills: ['#69b86a', '#3f7a46'], ink: '#1e3a28',
    accent: '#c83232', motif: 'isola', vignette: 0.18,
  },
  spazio: {
    name: 'Spazio', sky: ['#120a1e', '#4a1f3a'], hills: ['#2a1428', '#12060f'], ink: '#0a0410',
    accent: '#ffd23a', motif: 'spazio', vignette: 0.5,
  },
};

// Testi per livello: [scena, testo]. La quinta tappa di ogni regione e i
// livelli dell'Archivio hanno un pannello in più per il boss.
const SCRIPT = {
  'intro-1': ['borgo', 'Grisbino si svegliò nel cortile di casa con le zampe all’aria e un problema nuovo: gli stivali non c’erano più. Quattro stivali, quattro piedi, zero certezze. Marie Antoine lo guardava dal muretto con l’aria di chi sapeva già tutto e voleva comunque una lezione.', 'borgo', '«Prima si impara a camminare, poi a saltare, poi si recupera la roba», disse il mago spaziale. Il primo stivale era in fondo al cortile, appoggiato su un piedistallo con la solennità di un trofeo.'],
  'intro-2': ['borgo', 'Il secondo stivale era a metà sentiero, nascosto dietro una cassa che non era lì per caso. Marie Antoine spiegò la fisica del calcio: due stivali, un piede che parte, una puzzetta che arriva dopo. Il TURBO è questo, in ordine sparso.', 'borgo', 'Grisbino si guardò i piedi. Uno stivale, poi due. Il gatto con gli stivali tornava a essere un gatto con gli stivali, e le casse del cortile cominciarono a preoccuparsi.'],
  'intro-3': ['borgo', 'La terza lezione aveva una guardia in addestramento e una pozza di sbvrrolatte di traverso. «Il nemico cede solo al TURBO», spiegò Marie Antoine, «perché il basso lo consegno alla fine e non si salta la teoria». La guardia, dal canto suo, non aveva letto il programma.', 'borgo', 'Il terzo stivale era oltre la guardia, su una tappa più stretta del sentiero. Grisbino contò i piedi e trovò che ne restava ancora uno scalzo, il che rendeva la faccenda personale.'],
  'intro-4': ['borgo', 'L’ultima lezione aveva due guardie, una trappola per topi e l’ultimo stivale in fondo al cortile. Marie Antoine aspettava vicino al portale con la custodia del basso in una mano e una fondina per le fette di sbvrropizza nell’altra. «Prima arriva, poi consegno», disse, che era il suo modo di fare il tifo.', 'borgo', 'Quattro stivali fanno un gatto con gli stivali. Il basso è un’arma, la fondina è una promessa: le fette raccolte si lanciano da lontano. La zona 1 comincia con tutte le lezioni pagate.'],
  'band-1': ['borgo', 'C’era una volta un gatto con gli stivali e un basso a quattro corde che pesava più di lui. Si chiamava Grisbino e aveva un piano: rimettere insieme la band, una gabbia alla volta.', 'borgo', 'Il piano cominciò sul palco di Borgotrebbia, dove Alex era chiuso in gabbia e suonava la chitarra per non pensare. «Ho provato a riavviarla», disse. «Non ha funzionato». La gabbia sapeva di pipì di gatto e di ambizione.'],
  'band-2': ['borgo', 'Il furto riuscì benissimo finché qualcuno non chiamò le guardie. Grisbino scappò con il bottino e con la coscienza leggera, che è il modo in cui si portano le cose pesanti.', 'borgo', 'Joe, la papera col flauto, era rimasto indietro. Era anche l’unico che conosceva la strada. Bisognava liberarlo, e possibilmente prima che si mettesse a fischiare.'],
  'band-3': ['borgo', 'Paolone il Gattone aveva preparato un hamburger grande quanto il locale, e il grasso colava sul pavimento senza che nessuno pulisse, per rispetto. La città si radunò per guardarlo. Poi qualcuno ebbe fame, e la festa divenne una trattativa.', 'borgo', 'Grisbino salì sulle isole con la ferma idea di difendere il panino. I nemici avevano la stessa idea, ma con meno educazione. Dietro il bancone, in gabbia, Povia accordava la chitarra e prendeva appunti: «Scrivimi una strofa e ti libero il ritornello».'],
  'band-4': ['bosco', 'Ciriaco sognò una scuola per ladri, con campanella, banchi e un preside che urlava in latino maccheronico. Il sogno era così convincente che ci finì dentro anche Grisbino.', 'bosco', 'Nelle isole oniriche le regole non valgono e i compiti in classe mordono. Il preside voleva espellere tutti; Grisbino voleva solo svegliarsi con Ciriaco.'],
  'band-5': ['borgo', 'La banda del Gattone voleva portar via la ricetta, il panino e il tavolo. Il Capobanda arrivò con la faccia di chi ha già vinto e la cravatta di chi non ha mai lavorato.', 'borgo', 'Grisbino affilò le unghie, accordò il basso e liberò Paolone e Tom. Il locale restò aperto: il resto, dissero, si lucida dopo.', 'borgo', 'Il Capobanda cadde sopra il registro dei conti. Fu l’unica volta che qualcuno lo aprì.'],

  'lodigiani-1': ['magione', 'La magione dei Lodigiani aveva più libri che ospiti e più debiti che libri. Giorgio li custodiva con devozione, soprattutto quelli con le figure.', 'magione', 'Per arrivare al portale bisognava passare tra scaffali che scricchiolano e candele che non si spengono mai. Una biblioteca, diceva Giorgio, è un labirinto con l’odore buono.'],
  'lodigiani-2': ['magione', 'Il colpo a palazzo Lodigiani riuscì in modo imbarazzante: la porta era aperta e la cassaforte pure. Fu il momento in cui Grisbino capì che c’era un tranello, e che era troppo tardi per dirlo.', 'magione', 'Luca, corvo col badile, sorvegliava i corridoi per non essere complice. Per farlo bene avrebbe dovuto fidarsi di qualcuno: lui si fidava solo del badile.'],
  'lodigiani-3': ['monastero', 'Nel convento annesso alla magione, Frate Ivan pregava con una mano e contava le uscite con l’altra. I neo-bigotti avevano occupato anche i banchi del refettorio.', 'magione', 'La Via di Carpaneto insegna che la pazienza è una virtù e il pranzo una necessità. Ivan, chiuso in cella, stava praticando entrambe.'],
  'lodigiani-4': ['magione', 'Gian aveva aperto un cantiere nella magione e non l’aveva più chiuso. I preventivi si moltiplicavano, gli operai no.', 'magione', 'Per attraversare il cantiere servivano stivali buoni e un’assicurazione. Grisbino aveva i primi e nessuna delle due.'],
  'lodigiani-5': ['magione', 'La festa era iniziata con i candelabri ed era finita con i vigili del fuoco. Joe aveva fatto cadere una candela, poi si era offerto di suonare per tenere su il morale.', 'magione', 'Lo Spettro della Candela prese fuoco per entusiasmo e per cera. Grisbino liberò Joe e Tom tra il fumo, le scuse e una torta recuperabile.', 'magione', 'Lo Spettro si sciolse sul tappeto buono, lasciando una macchia a forma di candela. Nessuno pianse la cera, ma il tappeto fu risarcito.'],

  'natale-1': ['neve', 'Marie Antoine aveva decorato le isole con ghirlande di caramelle, perché il Natale si misura in zucchero e non in date. Poi le isole avevano cominciato a muoversi.', 'neve', 'Le piattaforme mobili erano un dono e una minaccia. Grisbino saltò, scivolò, si leccò le mani e saltò di nuovo.'],
  'natale-2': ['neve', 'Ciriaco custodiva un babà grande come una casa e non voleva condividerlo per ragioni spirituali. La spiritualità, spiegò, richiede il babà intero.', 'neve', 'Le isole del sogno si muovevano come una nave ubriaca. Grisbino arrivò al dolce e al lumachino con la grazia di chi non ha alternative.'],
  'natale-3': ['neve', 'Il Fantasma del Natale glassato era una torta con le intenzioni di un tiranno e una scia di glassa e minacce. Custodiva la glassa e, con la glassa, il potere.', 'neve', 'Balthazar aspettava in gabbia con la pazienza di chi sa che prima o poi qualcuno assaggerà. Grisbino lo sconfisse e liberò la strega, che offrì colazione.'],
  'natale-4': ['neve', 'Joe e Susina rivendicavano la stessa poltrona. La poltrona era per due pennuti: tecnicamente avevano ragione entrambi, praticamente nessuno dei due.', 'neve', 'Grisbino li liberò sopra le isole mobili, tra un salto e una discussione. Il lumino decorativo fu dichiarato proprietà di Susina con decreto orale.'],
  'natale-5': ['neve', 'Il lumino di Susina era piccolo, storto e più importante di ogni regalo. Per questo il Fantasma glassato lo aveva messo in cima alla torre.', 'neve', 'Grisbino salì, sconfisse il fantasma e restituì il lumino a chi lo reclamava. La festa riprese; qualcuno ruppe un piatto, per tradizione.', 'neve', 'Il fantasma si sciolse in glassa davanti ai bambini esterrefatti. Fu il momento più educativo della serata.'],

  'sogni-1': ['bosco', 'Balthazar aveva nascosto le fette nel Bosco dei sogni e una lanterna faceva da guida. Era un invito, una trappola e una ricetta, in quest’ordine.', 'bosco', 'Grisbino seguì la luce nel buio, che è il modo più antico di farsi male con eleganza. La strega aspettava in fondo al sentiero.'],
  'sogni-2': ['bosco', 'Una mantide con il rossetto bloccava il sentiero e chiedeva il pedaggio in complimenti, poi in sangue. Si accontentò dei complimenti, che erano gratis.', 'bosco', 'Il TURBO degli stivali serviva a passare, la puzzetta a concludere la discussione. Marie Antoine fu liberato prima che la mantide cambiasse idea.'],
  'sogni-3': ['bosco', 'Il libro del multiverso stava nel Bosco, aperto su una pagina non ancora scritta. Chi la leggeva la scriveva, e chi la scriveva ci finiva dentro.', 'bosco', 'Jacopo, il barbalbero, era rimasto impigliato in un capitolo. Grisbino lo tirò fuori saltando sopra i vuoti, che nel Bosco sono più onesti delle promesse.'],
  'sogni-4': ['bosco', 'Sindacopo sognava il Bosco e il Bosco, per educazione, sognava lui. Ne usciva una selva sindacale con riunioni e radici.', 'bosco', 'Alexa, arbusto di capperi, era confusa tra sogno e realtà. Grisbino sconfisse il sindaco onirico e la riportò dall’altra parte.'],
  'sogni-5': ['bosco', 'Sindacopo si svegliò e trovò il Bosco ancora lì, il che lo offese profondamente. Decise di sistemarlo con un ultimo sogno.', 'bosco', 'Grisbino liberò Jacopo e Alexa tra rami che parlavano e foglie che votavano. Il Bosco tornò silenzioso, il che per un bosco è un buon segno.', 'bosco', 'Sindacopo sognò di vincere e perse anche nel sogno. Fu un pareggio amministrativo.'],

  'west-1': ['deserto', 'A Pittolo i banditi volevano incastrare Grisbino per un furto che lui non aveva ancora commesso. La programmazione, dissero, è tutto.', 'deserto', 'Il tempo scorreva e Didino era in gabbia con l’espressione di chi ha già capito l’agrodolce. Grisbino corse.'],
  'west-2': ['deserto', 'Matteo trasportava sogni luminosi nel deserto, con il clacson che suonava da solo. I sogni erano fragili; le bolle d’aria, rumorose.', 'deserto', 'Grisbino lo liberò con il tempo che stringeva e la sabbia nelle orecchie. Il carico arrivò, più o meno.'],
  'west-3': ['deserto', 'Ciriaco era diventato sceriffo per sogno e per sbaglio. Aveva il distintivo, il cappello e nessuna idea di cosa fare.', 'deserto', 'Il capo dei banditi, invece, aveva le idee chiare. Grisbino sconfisse lui e liberò lo sceriffo, che ringraziò in rima.'],
  'west-4': ['deserto', 'Il coyote aveva messo qualcosa nella sbvrrobirra, una bevanda che puzzava di veleno leggero e di affari, e il saloon si era ribaltato, mobili compresi. Sbvrzia, la speziale, riconobbe subito il problema: il coyote.', 'deserto', 'Per liberarla bisognava sopravvivere al deserto e alle ordinazioni. Grisbino fece entrambe con la faccia di chi non beve.'],
  'west-5': ['deserto', 'Ciriaco perse il distintivo in una notte di vento e, con il distintivo, l’autorità. Brisé, il gatto coi guanti, ne approfittò.', 'deserto', 'Grisbino sconfisse Brisé e liberò Ciriaco e Luca. Il distintivo fu ritrovato sotto un tavolo, dove finiscono le cose serie.', 'deserto', 'Brisé fuggì verso il tramonto e inciampò nella prima cassa di bottiglie. Il west restò senza cattivi per una sera.'],

  'torneo-1': ['ring', 'Arlecchino si allenava con Grisbino sul ring, il che significava che Grisbino si allenava anche senza volerlo. Il maestro d’armi chiamava questo «dialogo».', 'ring', 'Due avversari aspettavano il turno con le ganasce già calde. Grisbino fece la sua parte e liberò l’amico, che applaudì.'],
  'torneo-2': ['ring', 'Sul ring comparvero due bottiglie misteriose, una di sbvrrolutto e una di sbvrrolatte, capaci di chiudere due dibattiti e una carriera. Nessuno sapeva cosa fossero; tutti volevano vincerle.', 'ring', 'Rosa era in gabbia a bordo ring e commentava la tecnica. Grisbino vinse la discussione e la liberò, tra due avversari e zero spiegazioni.'],
  'torneo-3': ['ring', 'Sandrone aveva riempito il ring di sedie per una dimostrazione di design. Le sedie non reggevano Grisbino, ma questo faceva parte del collaudo.', 'ring', 'Grisbino lo liberò tra schegge e listini prezzi. Le sedie nuove, promise Sandrone, avrebbero resistito. Quasi.'],
  'torneo-4': ['ring', 'I coccodrilli sorvegliavano il night club con la professionalità di chi non viene pagato. Dentro, la musica era alta e l’aria umida.', 'ring', 'Elena stava in gabbia vicino alla consolle, con gli appunti in mano. Grisbino entrò, sistemò gli avversari e la portò fuori.'],
  'torneo-5': ['ring', 'Tre avversari contendevano la cintura delle Quattro Ganasce. La cintura era di plastica; l’onore, dissero, pure.', 'ring', 'Grisbino sconfisse tutti e liberò Stefano e Arlecchino. Il detective aprì un caso sulla cintura e lo chiuse subito: era falsa.', 'ring', 'La cintura finì appesa nel bar di Paolone, sopra la macchina del caffè. Nessuno la reclamò.'],

  'indagini-1': ['notturno', 'Stefano aprì il suo primo caso con l’impermeabile e un taccuino nuovo. Il caso consisteva nel trovare le fette-indizio sparse per la città.', 'notturno', 'Grisbino le raccolse tutte, perché il portale non si apre con le scuse. Stefano prese il merito e offrì un caffè che non pagò.'],
  'indagini-2': ['notturno', 'Elena aveva lasciato una lettera piena di indizi, scritta fitta e con note a margine. Era il caso più chiaro della carriera di Stefano, che comunque non lo capì subito.', 'notturno', 'Grisbino seguì gli indizi tra canali e tetti. Elena lo aspettava, come chi ha già vinto e si annoia.'],
  'indagini-3': ['server', 'Alex aveva lasciato una traccia nei server del covo: un cavo, una password e un messaggio con tre spiegazioni. Grisbino ne lesse mezza.', 'server', 'Nei server l’aria è fredda e le porte si chiudono da sole. Grisbino raccolse le fette-indizio e uscì senza riavviare niente.'],
  'indagini-4': ['notturno', 'Bepi e la sua gondola segnavano la pista tra i canali, con il remo e con i proverbi. Il covo aveva l’acqua alta e i coccodrilli.', 'notturno', 'Grisbino raccolse gli indizi e imparò due detti nuovi, di cui uno inutilizzabile in città.'],
  'indagini-5': ['notturno', 'Pierre era sparito nel Luna Park, che per un illusionista è come sparire a casa. Il mirabolante Topo-Ragno occupava le giostre e il banco delle bibite.', 'notturno', 'Grisbino raccolse gli ultimi indizi e sconfisse il Topo-Ragno. Pierre riapparve dalla parte sbagliata del sipario, come da contratto.', 'notturno', 'Il Topo-Ragno chiuse lo spettacolo con un inchino e una multa. Il Luna Park riaprì la mattina dopo, con strascichi.'],

  'silicio-1': ['server', 'Alex entrò nei server del covo e annunciò che l’aria puzzava di silicio. Nessuno sapeva che odore avesse il silicio, quindi tutti annuirono.', 'server', 'Il vento laterale spingeva Grisbino verso il vuoto con una certa costanza. Camminare dritto diventò una posizione politica.'],
  'silicio-2': ['server', 'Elena voleva entrare nel bar del covo come cliente e ordinare qualcosa di normale. I coccodrilli la guardarono come si guarda un menù.', 'server', 'Il vento non era nel piano, e nemmeno i coccodrilli. Grisbino arrivò, ordinò, e portò via Elena prima del conto.'],
  'silicio-3': ['server', 'I coccodrilli irruppero nella pizzeria di Paolone e ordinarono quattro pizze e una persona. Paolone, professionista, chiese se preferissero il tavolo.', 'server', 'Grisbino raccolse le fette e resistette al vento, che in pizzeria non dovrebbe esistere. Liberò Paolone tra una teglia e un morso.'],
  'silicio-4': ['server', 'Le antenne del 5G alteravano il vento e il vento alterava il resto. Ciriaco, in gabbia, sognava una brezza gentile.', 'server', 'Grisbino attraversò le raffiche e lo liberò, poi raggiunse il portale con i capelli in avanti.'],
  'silicio-5': ['server', 'Luca impugnava il badile contro Rapa Joe, super-cultista del 5G. Il badile era la sua unica tesi e non accettava repliche.', 'server', 'Grisbino sconfisse Rapa Joe e liberò Luca e Joe. Il badile fu dichiarato patrimonio della band con atto verbale.', 'server', 'Rapa Joe perse il segnale e la fede in un colpo solo. Il flauto riprese a stonare, come natura vuole.'],

  'carpaneto-1': ['monastero', 'Frate Ivan tornò a Gossolombolo con il monopattino e la voglia di sistemare le cose. Le isole, intanto, avevano cominciato a crollare.', 'monastero', 'Grisbino attraversò i ponti prima che diventassero ricordi. La Via insegna a non guardare giù; Grisbino guardò, e corse.'],
  'carpaneto-2': ['monastero', 'Padre Picchio custodiva la sfida di Carpaneto Shinken sul sentiero del monastero. La sfida consisteva nel rispettarla, che è la parte difficile.', 'monastero', 'I neo-bigotti occupavano le isole del monastero con salmodie e cappelli. Grisbino li attraversò e liberò il picchio maestro di cerimonie.'],
  'carpaneto-3': ['monastero', 'La statua di Santa Bonarda vegliava sulle isole che crollavano e non faceva nulla, come da statuto. Il miracolo sarebbe stato arrivare dall’altra parte.', 'monastero', 'Grisbino liberò Tom e raggiunse il portale. Tom, liberato, chiese subito se c’era una donzella e se si mangiava.'],
  'carpaneto-4': ['monastero', 'L’arma segreta di Frate Ivan era un monopattino, già responsabile di una caviglia rotta e di un miracolo negato. I neo-bigotti lo temevano per ragioni che nessuno ha mai chiarito.', 'monastero', 'Il monopattino era rimasto tra le isole che crollavano, insieme a Ivan e Alex. Grisbino recuperò tutti e tre, più o meno interi.'],
  'carpaneto-5': ['isola', 'Sull’oceano galleggiava una copia del monastero, con campane finte e monaci peggiori. Navi la comandava e si divertiva moltissimo.', 'isola', 'Grisbino sconfisse il doppelganger e liberò Frate Ivan e Ciriaco. La copia affondò con dignità, che è più di quanto facessero gli originali.', 'isola', 'Il finto monastero colò a picco al tramonto, campane comprese. In paese qualcuno giurò di averle sentite suonare.'],

  'finale-1': ['spazio', 'Alex partì per Marte sul razzo pupazzo, che aveva la forma di un pupazzo e la spinta di un razzo. La bassa gravità cambiò i salti e le aspettative.', 'spazio', 'Grisbino atterrò, rimbalzò e capì che su Marte nessuno sente i lamenti. Poi cominciò a cercare gli amici.'],
  'finale-2': ['spazio', 'ChatGippitì era prigioniero nella colonia, collegato alla rete e alla burocrazia. Il Magnate chiamava questa condizione «integrazione».', 'spazio', 'Sul ghiaccio ogni frenata è più lunga e ogni decisione si paga. Grisbino scivolò con metodo fino all’androide.'],
  'finale-3': ['spazio', 'Luca impugnava la Super ScvreBadile, versione potenziata del badile e della sua filosofia. Il ghiaccio della colonia non aveva mai visto un attrezzo così motivato.', 'spazio', 'Grisbino attraversò la pista e lo liberò. Il badile tornò a casa; il ghiaccio no.'],
  'finale-4': ['spazio', 'L’Aurora galleggiava sopra il Benaco ghiacciato, con Eustachio al timone e Rosa alle lamentele. A bordo c’era Lucinda, prigioniera per contratto.', 'spazio', 'Grisbino attraversò il ghiaccio e li liberò. Il capitano ringraziò; la barca scricchiolò, come per abitudine.'],
  'finale-5': ['spazio', 'L’AntiRazzoPupazzo aveva ghiacciato la pista del bob e sfidato tutti. La pista non aveva freni, la sfida nemmeno, e il pubblico scommetteva sui denti.', 'spazio', 'Grisbino scese a tutta velocità, sconfisse l’AntiRazzoPupazzo e liberò Lucinda e ChatGippitì. Il bob, dichiarò la principessa, era peggio del rapimento.', 'spazio', 'L’AntiRazzoPupazzo si sciolse sulla pista, lasciando un pupazzo e una fattura. La colonia aprì una pista di pattinaggio.'],

  gossolombolo: ['borgo', 'Gossolombolo aveva una sindaca, Taraskatia, e un megafono potenziato chiamato Megawammer. La città aveva anche le buche, ma nessuno osava dirlo.', 'borgo', 'Grisbino arrivò con il basso e la faccia tosta. Liberò Alex e Joe e promise che la prossima ordinanza sarebbe stata suonata, non urlata.', 'borgo', 'Taraskatia cadde dal palco durante il comizio finale. Il verbale parla di «vento politico».'],
  carpaneto: ['monastero', 'Sui colli di Carpaneto i neo-bigotti avevano occupato il monastero e vietato il pranzo. Frate Ivan conosceva la Via, ma era in gabbia.', 'monastero', 'Grisbino salì tra i campanili con la pazienza di chi non ne ha. Liberò Ivan e Tom; il pranzo fu ripristinato per decreto goliardico.', 'monastero', 'Il Gran Neo-bigotto fuggì in bici, senza campanello e senza benedizione. In paese fu considerato un segno, e anche un po’ ridicolo.'],
  pittolo: ['deserto', 'A Pittolo regnavano i loschi affari e il vento. Brisé, il gatto coi guanti, voleva vendicarsi di Grisbino per motivi che ricordava solo lui.', 'deserto', 'Grisbino attraversò il deserto con gli stivali pieni di sabbia. Il duello fu breve; la vendetta, come sempre, mal calcolata.', 'deserto', 'Brisé perse anche i guanti. Il deserto li conserva, insieme ai suoi segreti peggiori.'],
  rapanui: ['isola', 'A Rapa Nui il culto del 5G aveva fuso Joe con l’isola in Rapa Joe, super-cultista. La fusione aveva migliorato la ricezione e peggiorato i modi.', 'isola', 'Grisbino attraversò le antenne e sconfisse il cultista, liberando Joe dal segnale. Il flauto riprese a stonare, come natura vuole.', 'isola', 'Le antenne caddero una dopo l’altra. L’isola riprese a fare l’isola, mestiere che conosceva meglio.'],
  marte: ['spazio', 'Il Magnate voleva colonizzare Marte con un esercito di droni e una brochure. Servivano almeno cinque amici liberati per avere un motivo per partire.', 'spazio', 'Grisbino arrivò nella colonia con la band e i droni caddero per noia. Il Magnate restò con la brochure in mano.', 'spazio', 'La brochure finì sul tavolo di Paolone, che la usò come sottobicchiere. Fine della colonizzazione.'],
};

const SCENE_PREFIX = 'cs-';

/** Testo leggibile per la cutscene di un livello, con fallback sull'intro. */
export function cutsceneFor(level) {
  if (!level?.id) return null;
  const script = SCRIPT[level.id];
  const fallbackScene = level.legacy ? 'borgo' : 'borgo';
  const entries = script
    ? Array.from({ length: script.length / 2 }, (_, i) => ({ scene: script[i * 2], text: script[i * 2 + 1] }))
    : [{ scene: fallbackScene, text: level.intro || '' }];
  const panels = entries
    .filter((entry) => entry.text && SCENES[entry.scene])
    .map((entry, index) => ({
      scene: entry.scene,
      text: entry.text,
      title: `${level.name}`,
      palette: SCENES[entry.scene],
      key: `${level.id}-${index}`,
    }));
  if (!panels.length) return null;
  return {
    id: level.id,
    name: level.name,
    chapter: level.chapter || null,
    ruleName: level.ruleName || null,
    panels,
    scene: panels[0].scene,
  };
}

/** Vero se il livello ha una cutscene scritta a mano (non il fallback). */
export function hasScriptedCutscene(id) {
  return Boolean(SCRIPT[id]);
}

const esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const hashString = (text) => {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
};

const rngFrom = (seed) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Silhouette del motivo della scena, in coordinate 0..320 x 0..200. */
function motifShapes(motif, palette, random) {
  const out = [];
  const ink = palette.ink;
  const band = (y, height, opacity) => `<rect x="0" y="${y}" width="320" height="${height}" fill="${ink}" opacity="${opacity}"/>`;
  if (motif === 'borgo' || motif === 'monastero' || motif === 'notturno') {
    const count = motif === 'notturno' ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const w = 22 + random() * 26, h = 30 + random() * 54;
      const x = 12 + i * (300 / count) + random() * 8;
      const y = 150 - h;
      out.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${ink}" opacity="0.72"/>`);
      out.push(`<path d="M${(x - 4).toFixed(1)} ${y.toFixed(1)} L${(x + w / 2).toFixed(1)} ${(y - 14).toFixed(1)} L${(x + w + 4).toFixed(1)} ${y.toFixed(1)} Z" fill="${ink}" opacity="0.8"/>`);
      if (motif === 'notturno') out.push(`<rect x="${(x + w / 2 - 2).toFixed(1)}" y="${(y + 8).toFixed(1)}" width="4" height="5" fill="${palette.accent}" opacity="0.85"/>`);
    }
    if (motif === 'monastero') out.push(`<rect x="140" y="70" width="14" height="80" fill="${ink}" opacity="0.82"/><path d="M147 46 L158 70 L136 70 Z" fill="${ink}" opacity="0.85"/>`);
  } else if (motif === 'magione') {
    out.push(`<rect x="60" y="66" width="200" height="84" fill="${ink}" opacity="0.8"/>`);
    out.push(`<path d="M48 66 L160 22 L272 66 Z" fill="${ink}"/>`);
    for (let i = 0; i < 5; i++) out.push(`<rect x="${78 + i * 36}" y="${88 + (i % 2) * 22}" width="12" height="16" fill="${palette.accent}" opacity="0.75"/>`);
    out.push(`<rect x="146" y="118" width="28" height="32" fill="${palette.accent}" opacity="0.35"/>`);
  } else if (motif === 'neve' || motif === 'bosco') {
    const count = 6;
    for (let i = 0; i < count; i++) {
      const x = 16 + i * 52 + random() * 10, base = 168, h = 44 + random() * 40;
      out.push(`<rect x="${(x - 3).toFixed(1)}" y="${(base - 12).toFixed(1)}" width="6" height="14" fill="${ink}" opacity="0.85"/>`);
      out.push(`<path d="M${x.toFixed(1)} ${(base - 12).toFixed(1)} L${(x + 20).toFixed(1)} ${(base - 12).toFixed(1)} L${x.toFixed(1)} ${(base - 12 - h).toFixed(1)} Z" fill="${ink}" opacity="0.75"/>`);
      out.push(`<path d="M${x.toFixed(1)} ${(base - 12).toFixed(1)} L${(x - 20).toFixed(1)} ${(base - 12).toFixed(1)} L${x.toFixed(1)} ${(base - 12 - h).toFixed(1)} Z" fill="${ink}" opacity="0.62"/>`);
    }
    if (motif === 'neve') for (let i = 0; i < 14; i++) out.push(`<circle cx="${(random() * 320).toFixed(1)}" cy="${(random() * 120).toFixed(1)}" r="${(1 + random() * 1.6).toFixed(1)}" fill="#ffffff" opacity="0.8"/>`);
    else out.push(`<circle cx="${(210).toFixed(1)}" cy="96" r="3.4" fill="${palette.accent}" opacity="0.95"/>`);
  } else if (motif === 'deserto') {
    out.push(`<path d="M0 150 Q60 118 120 146 Q190 176 250 138 Q290 114 320 136 L320 200 L0 200 Z" fill="${ink}" opacity="0.55"/>`);
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 96 + random() * 12;
      out.push(`<rect x="${x.toFixed(1)}" y="112" width="8" height="46" fill="${ink}" opacity="0.85"/><rect x="${(x - 12).toFixed(1)}" y="124" width="10" height="5" fill="${ink}" opacity="0.85"/><rect x="${(x + 10).toFixed(1)}" y="118" width="10" height="5" fill="${ink}" opacity="0.85"/>`);
    }
  } else if (motif === 'ring') {
    out.push(`<rect x="30" y="120" width="260" height="10" fill="${ink}" opacity="0.9"/>`);
    for (const x of [44, 268]) out.push(`<rect x="${x}" y="130" width="8" height="52" fill="${ink}" opacity="0.9"/>`);
    for (let i = 0; i < 6; i++) out.push(`<circle cx="${(60 + i * 40).toFixed(1)}" cy="${(86 - (i % 3) * 6).toFixed(1)}" r="4" fill="${palette.accent}" opacity="0.9"/>`);
  } else if (motif === 'server') {
    for (let i = 0; i < 4; i++) {
      const x = 30 + i * 70;
      out.push(`<rect x="${x}" y="60" width="46" height="92" fill="${ink}" opacity="0.9"/>`);
      for (let k = 0; k < 5; k++) out.push(`<rect x="${x + 6}" y="${68 + k * 16}" width="34" height="4" fill="${palette.accent}" opacity="${0.25 + (k % 3) * 0.22}"/>`);
    }
    out.push(`<path d="M0 60 L320 44" stroke="${palette.accent}" stroke-width="1.4" opacity="0.5" fill="none"/>`);
  } else if (motif === 'isola') {
    out.push(`<path d="M0 150 Q60 128 130 150 Q210 174 320 142 L320 200 L0 200 Z" fill="${ink}" opacity="0.6"/>`);
    for (let i = 0; i < 3; i++) {
      const x = 60 + i * 90, h = 40 + random() * 26;
      out.push(`<path d="M${x} 150 L${x} ${(150 - h).toFixed(1)}" stroke="${ink}" stroke-width="3" opacity="0.9" fill="none"/>`);
      out.push(`<circle cx="${x}" cy="${(150 - h).toFixed(1)}" r="6" fill="${palette.accent}" opacity="0.85"/>`);
    }
  } else if (motif === 'spazio') {
    for (let i = 0; i < 26; i++) out.push(`<circle cx="${(random() * 320).toFixed(1)}" cy="${(random() * 150).toFixed(1)}" r="${(0.6 + random() * 1.2).toFixed(1)}" fill="#fff8dc" opacity="${(0.4 + random() * 0.6).toFixed(2)}"/>`);
    out.push(`<circle cx="252" cy="54" r="26" fill="${palette.accent}" opacity="0.18"/>`);
    out.push(`<path d="M0 150 Q80 132 160 152 Q240 172 320 148 L320 200 L0 200 Z" fill="${ink}" opacity="0.75"/>`);
    out.push(`<circle cx="96" cy="150" r="12" fill="${palette.ink}" opacity="0.9"/>`);
  }
  return out.join('');
}

/**
 * Markup SVG di un pannello. Deterministico: stesso pannello, stesso disegno.
 * Non usa il DOM, così i test possono controllarlo come stringa.
 */
export function sceneMarkup(panel) {
  const palette = panel?.palette || SCENES.borgo;
  const seed = hashString(`${panel?.key || ''}|${panel?.text || ''}`);
  const random = rngFrom(seed);
  const id = `${SCENE_PREFIX}${seed.toString(16)}`;
  const hills = [0, 1, 2].map((layer) => {
    const y = 118 + layer * 16;
    const points = [];
    for (let x = 0; x <= 320; x += 40) points.push(`${x},${(y + random() * 14 - 7).toFixed(1)}`);
    return `<path d="M0 200 L${points.join(' L')} L320 200 Z" fill="${palette.hills[layer % 2]}" opacity="${(0.55 + layer * 0.15).toFixed(2)}"/>`;
  }).join('');
  return `<svg class="cutscene-art" viewBox="0 0 320 200" role="img" aria-label="Illustrazione: ${esc(palette.name)}" preserveAspectRatio="xMidYMid slice">`
    + `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`
    + `<stop offset="0" stop-color="${palette.sky[0]}"/><stop offset="1" stop-color="${palette.sky[1]}"/></linearGradient>`
    + `<radialGradient id="${id}v" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${palette.vignette}"/></radialGradient></defs>`
    + `<rect width="320" height="200" fill="url(#${id})"/>`
    + `<circle cx="${palette.motif === 'spazio' ? 252 : 254}" cy="${palette.motif === 'spazio' ? 54 : 48}" r="${palette.motif === 'spazio' ? 0 : 20}" fill="${palette.sky[1]}" opacity="0.7"/>`
    + hills
    + motifShapes(palette.motif, palette, random)
    + `<rect width="320" height="200" fill="url(#${id}v)"/>`
    + '</svg>';
}
