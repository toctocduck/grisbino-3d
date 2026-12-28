// Cutscene narrate prima di ogni livello. Il tono è quello di un racconto per
// bambini, ma il contenuto resta grottesco, greve e bizzarro come il libro:
// il gioco non è per bambini e i testi non lo nascondono.
// Ogni pannello ha un testo e una scena; le scene sono disegnate in SVG
// procedurale (vedi sceneMarkup) con palette fisse per regione.

import { panelArt } from './cutscene-art.js';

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
  'intro-2': ['borgo', 'Il secondo stivale aspettava in fondo al sentiero, davanti al portale, dietro una cassa che non era lì per caso. Marie Antoine spiegò la fisica del calcio: due stivali, un piede che parte, una puzzetta che arriva dopo. Il TURBO è questo, in ordine sparso.', 'borgo', 'Grisbino si guardò i piedi. Uno stivale, poi due. Il gatto con gli stivali tornava a essere un gatto con gli stivali, e le casse del cortile cominciarono a preoccuparsi.'],
  'intro-3': ['borgo', 'La terza lezione aveva una guardia in addestramento e una pozza di sbobbalatte di traverso. «Il nemico cede solo al TURBO», spiegò Marie Antoine, «perché il basso lo consegno alla fine e non si salta la teoria». La guardia, dal canto suo, non aveva letto il programma.', 'borgo', 'Il terzo stivale era oltre la guardia, su una tappa più stretta del sentiero. Grisbino contò i piedi e trovò che ne restava ancora uno scalzo, il che rendeva la faccenda personale.'],
  'intro-4': ['borgo', 'L’ultima lezione aveva due guardie, una trappola per topi e l’ultimo stivale in fondo al cortile. Marie Antoine aspettava vicino al portale con la custodia del basso in una mano e una fondina per i colpi a distanza nell’altra. «Prima arriva, poi consegno», disse, che era il suo modo di fare il tifo.', 'borgo', 'Quattro stivali fanno un gatto con gli stivali. Il basso è un’arma, la fondina è una promessa: da lontano parte il colpo di chi è in campo. La zona 1 comincia con tutte le lezioni pagate.'],
  'intro-5': ['borgo', 'La quinta lezione non aveva stivali da recuperare: li aveva tutti e quattro, e con quattro stivali si può fare il TURBO senza chiedere permesso. Marie Antoine salì sul palco del cortile e disse che quella era una prova generale, che nessuno sarebbe morto e che lei avrebbe fatto la cattiva per finta.', 'borgo', '«Attacco davvero, ma i miei colpi non tolgono niente», spiegò, e dal cappello uscì un anello di stelline che fece il giro dell’arena. «Tu provi il basso, i tasti e i lanci. Io faccio la faccia feroce: è la parte che mi riesce meglio».', 'borgo', 'Alla fine delle prove il portale si aprì sul serio, e la zona 0 finì con un applauso e un gatto che aveva imparato a fare tutto. Marie Antoine chiuse il sipario, poi lo riaprì subito: «Se hai sbagliato qualcosa, si rifà. Le prove servono a questo».'],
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
  'natale-5': ['neve', 'Il lumino di Susina era piccolo, storto e più importante di ogni regalo. Per questo il Fantasma del Natale glassato lo aveva messo in cima alla torre.', 'neve', 'Grisbino salì, sconfisse il fantasma e restituì il lumino a chi lo reclamava. La festa riprese; qualcuno ruppe un piatto, per tradizione.', 'neve', 'Il fantasma si sciolse in glassa davanti ai bambini esterrefatti. Fu il momento più educativo della serata.'],

  'sogni-1': ['bosco', 'Balthazar aveva nascosto le fette nel Bosco dei sogni e una lanterna faceva da guida. Era un invito, una trappola e una ricetta, in quest’ordine.', 'bosco', 'Grisbino seguì la luce nel buio, che è il modo più antico di farsi male con eleganza. La strega aspettava in fondo al sentiero.'],
  'sogni-2': ['bosco', 'Una mantide con il rossetto bloccava il sentiero e chiedeva il pedaggio in complimenti, poi in sangue. Si accontentò dei complimenti, che erano gratis.', 'bosco', 'Il TURBO degli stivali serviva a passare, la puzzetta a concludere la discussione. Marie Antoine fu liberato prima che la mantide cambiasse idea.'],
  'sogni-3': ['bosco', 'Il libro del multiverso stava nel Bosco, aperto su una pagina non ancora scritta. Chi la leggeva la scriveva, e chi la scriveva ci finiva dentro.', 'bosco', 'Jacopo, il barbalbero, era rimasto impigliato in un capitolo. Grisbino lo tirò fuori saltando sopra i vuoti, che nel Bosco sono più onesti delle promesse.'],
  'sogni-4': ['bosco', 'Sindacopo sognava il Bosco e il Bosco, per educazione, sognava lui. Ne usciva una selva sindacale con riunioni e radici.', 'bosco', 'Alexa, arbusto di capperi, era confusa tra sogno e realtà. Grisbino sconfisse il sindaco onirico e la riportò dall’altra parte.'],
  'sogni-5': ['bosco', 'Sindacopo si svegliò e trovò il Bosco ancora lì, il che lo offese profondamente. Decise di sistemarlo con un ultimo sogno.', 'bosco', 'Grisbino liberò Jacopo e Alexa tra rami che parlavano e foglie che votavano. Il Bosco tornò silenzioso, il che per un bosco è un buon segno.', 'bosco', 'Sindacopo sognò di vincere e perse anche nel sogno. Fu un pareggio amministrativo.'],

  'west-1': ['deserto', 'A Pittolo i banditi volevano incastrare Grisbino per un furto che lui non aveva ancora commesso. La programmazione, dissero, è tutto.', 'deserto', 'Il tempo scorreva e Didino era in gabbia con l’espressione di chi ha già capito l’agrodolce. Grisbino corse.'],
  'west-2': ['deserto', 'Matteo trasportava sogni luminosi nel deserto, con il clacson che suonava da solo. I sogni erano fragili; le bolle d’aria, rumorose.', 'deserto', 'Grisbino lo liberò con il tempo che stringeva e la sabbia nelle orecchie. Il carico arrivò, più o meno.'],
  'west-3': ['deserto', 'Ciriaco era diventato sceriffo per sogno e per sbaglio. Aveva il distintivo, il cappello e nessuna idea di cosa fare.', 'deserto', 'Il capo dei banditi, invece, aveva le idee chiare. Grisbino sconfisse lui e liberò lo sceriffo, che ringraziò in rima.'],
  'west-4': ['deserto', 'Il coyote aveva messo qualcosa nella sbobbabirra, una bevanda che puzzava di veleno leggero e di affari, e il saloon si era ribaltato, mobili compresi. Sbobburza, la speziale, riconobbe subito il problema: il coyote.', 'deserto', 'Per liberarla bisognava sopravvivere al deserto e alle ordinazioni. Grisbino fece entrambe con la faccia di chi non beve.'],
  'west-5': ['deserto', 'Ciriaco perse il distintivo in una notte di vento e, con il distintivo, l’autorità. Brisé, il gatto coi guanti, ne approfittò.', 'deserto', 'Grisbino sconfisse Brisé e liberò Ciriaco e Luca. Il distintivo fu ritrovato sotto un tavolo, dove finiscono le cose serie.', 'deserto', 'Brisé fuggì verso il tramonto e inciampò nella prima cassa di bottiglie. Il west restò senza cattivi per una sera.'],

  'torneo-1': ['ring', 'Arlecchino si allenava con Grisbino sul ring, il che significava che Grisbino si allenava anche senza volerlo. Il maestro d’armi chiamava questo «dialogo».', 'ring', 'Due avversari aspettavano il turno con le ganasce già calde. Grisbino fece la sua parte e liberò l’amico, che applaudì.'],
  'torneo-2': ['ring', 'Sul ring comparvero due bottiglie misteriose, una di sbobbalutto e una di sbobbalatte, capaci di chiudere due dibattiti e una carriera. Nessuno sapeva cosa fossero; tutti volevano vincerle.', 'ring', 'Rosa era in gabbia a bordo ring e commentava la tecnica. Grisbino vinse la discussione e la liberò, tra due avversari e zero spiegazioni.'],
  'torneo-3': ['ring', 'Sandrone aveva riempito il ring di sedie per una dimostrazione di design. Le sedie non reggevano Grisbino, ma questo faceva parte del collaudo.', 'ring', 'Grisbino lo liberò tra schegge e listini prezzi. Le sedie nuove, promise Sandrone, avrebbero resistito. Quasi.'],
  'torneo-4': ['ring', 'I coccodrilli sorvegliavano il night club con la professionalità di chi non viene pagato. Dentro, la musica era alta e l’aria umida.', 'ring', 'Elena stava in gabbia vicino alla consolle, con gli appunti in mano. Grisbino entrò, sistemò gli avversari e la portò fuori.'],
  'torneo-5': ['ring', 'Tre avversari contendevano la cintura delle Quattro Ganasce. La cintura era di plastica; l’onore, dissero, pure.', 'ring', 'Grisbino sconfisse tutti e liberò Stefano e Arlecchino. Il detective aprì un caso sulla cintura e lo chiuse subito: era falsa.', 'ring', 'La cintura finì appesa nel bar di Paolone, sopra la macchina del caffè. Nessuno la reclamò.'],

  // Zona 7, l'unica che non si gioca con Grisbino: il gattone sparisce nella
  // prima tappa e il caso lo porta avanti Stefano. Il racconto cambia voce,
  // non tono: pioggia, taccuino e nessuna testimonianza affidabile.
  'indagini-1': ['notturno', 'Grisbino sparì di martedì, senza lasciare il basso e senza pagare il conto. Stefano aprì il caso alle tre di notte, con l’impermeabile buono e un taccuino nuovo: tre giorni di pioggia, nessun testimone e una città che preferiva non ricordare.', 'notturno', 'Il gattone era in gabbia sopra i tetti, con l’aria di chi aspetta spiegazioni. «Le fette-indizio sono sparse per la città», disse il detective, «e il portale non si apre con le scuse». Stefano le raccolse tutte, aprì la gabbia e offrì a Grisbino un caffè che non pagò.'],
  'indagini-2': ['notturno', 'Elena lasciò una lettera piena di indizi, scritta fitta e con note a margine, e poi sparì anche lei. Era il caso più chiaro della carriera di Stefano, che comunque lo capì solo al secondo caffè, quando la pioggia aveva già cancellato le impronte.', 'notturno', 'I canali avevano l’acqua alta e i coccodrilli la coscienza tranquilla. Il detective seguì gli indizi tra i tetti bagnati, trovò Elena in gabbia al molo e le restituì la lettera con gli errori di ortografia corretti a matita.'],
  'indagini-3': ['server', 'Alex aveva lasciato una traccia nei server del covo: un cavo, una password e un messaggio con tre spiegazioni. Stefano ne lesse mezza e prese appunti sull’altra metà, che è il modo in cui si chiude un caso senza capirlo davvero.', 'server', 'Nei server l’aria è fredda e le porte si chiudono da sole. Il detective raccolse le fette-indizio, spense una macchina che chiedeva aggiornamenti e uscì senza riavviare niente: la notte, disse, era già abbastanza lunga.'],
  'indagini-4': ['notturno', 'Bepi e la sua gondola segnavano la pista tra i canali, con il remo e con i proverbi. Il covo aveva l’acqua alta, i coccodrilli e nessuna testimonianza che reggesse in tribunale, nemmeno la sua.', 'notturno', 'Stefano raccolse gli indizi e imparò due detti nuovi, di cui uno inutilizzabile in città. Bepi, liberato, chiese se il caso prevedeva il pagamento del traghetto; il detective rispose che prevedeva una ricevuta, e la tenne lui.'],
  'indagini-5': ['notturno', 'Pierre era sparito nel Luna Park, che per un illusionista è come sparire a casa. Il mirabolante Topo-Ragno occupava le giostre e il banco delle bibite, e vendeva biglietti per il proprio processo con lo sconto per i complici.', 'notturno', 'Elena era sparita di nuovo, questa volta dal tendone, e il pubblico aspettava il numero. Stefano raccolse gli ultimi indizi con la pioggia che batteva sul telone e il taccuino che si gonfiava come un panino lasciato fuori.', 'notturno', 'Il Topo-Ragno chiuse lo spettacolo con un inchino e una multa. Pierre riapparve dalla parte sbagliata del sipario, come da contratto, e il caso finì in archivio con un fermaglio, una ricevuta e nessuna spiegazione.'],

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

  gossolombolo: ['borgo', 'Gossolombolo aveva una sindaca, SindaKa, e un megafono potenziato chiamato Megawammer. La città aveva anche le buche, ma nessuno osava dirlo.', 'borgo', 'Grisbino arrivò con il basso e la faccia tosta. Liberò Alex e Joe e promise che la prossima ordinanza sarebbe stata suonata, non urlata.', 'borgo', 'SindaKa cadde dal palco durante il comizio finale. Il verbale parla di «vento politico».'],
  carpaneto: ['monastero', 'Sui colli di Carpaneto i neo-bigotti avevano occupato il monastero e vietato il pranzo. Frate Ivan conosceva la Via, ma era in gabbia.', 'monastero', 'Grisbino salì tra i campanili con la pazienza di chi non ne ha. Liberò Ivan e Tom; il pranzo fu ripristinato per decreto goliardico.', 'monastero', 'Il Gran Neo-bigotto fuggì in bici, senza campanello e senza benedizione. In paese fu considerato un segno, e anche un po’ ridicolo.'],
  pittolo: ['deserto', 'A Pittolo regnavano i loschi affari e il vento. Brisé, il gatto coi guanti, voleva vendicarsi di Grisbino per motivi che ricordava solo lui.', 'deserto', 'Grisbino attraversò il deserto con gli stivali pieni di sabbia. Il duello fu breve; la vendetta, come sempre, mal calcolata.', 'deserto', 'Brisé perse anche i guanti. Il deserto li conserva, insieme ai suoi segreti peggiori.'],
  rapanui: ['isola', 'A Rapa Nui il culto del 5G aveva fuso Joe con l’isola in Rapa Joe, super-cultista. La fusione aveva migliorato la ricezione e peggiorato i modi.', 'isola', 'Grisbino attraversò le antenne e sconfisse il cultista, liberando Joe dal segnale. Il flauto riprese a stonare, come natura vuole.', 'isola', 'Le antenne caddero una dopo l’altra. L’isola riprese a fare l’isola, mestiere che conosceva meglio.'],
  marte: ['spazio', 'Il Magnate voleva colonizzare Marte con un esercito di droni e una brochure. Servivano almeno cinque amici liberati per avere un motivo per partire.', 'spazio', 'Grisbino arrivò nella colonia con la band e i droni caddero per noia. Il Magnate restò con la brochure in mano.', 'spazio', 'La brochure finì sul tavolo di Paolone, che la usò come sottobicchiere. Fine della colonizzazione.'],
};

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
      level: level.id,
      index,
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

/**
 * Markup SVG di un pannello, in pixel art.
 * Il disegno arriva da `cutscene-art.js`: un simbolo per pannello, non un
 * fondale ripetuto. Deterministico e senza DOM, così i test lo leggono come
 * stringa.
 */
export const sceneMarkup = panelArt;
