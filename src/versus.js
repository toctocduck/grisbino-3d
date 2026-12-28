// Introduzione animata in stile versus: Grisbino, l'amico in gabbia e il boss
// si scambiano tre battute prima che il livello cominci.
// Qui vive solo quello che si può provare senza browser: i testi, la sequenza
// dei colpi di camera e il calcolo del tempo. La scena 3D resta in main.js,
// che usa i modelli già presenti nel livello.

/** Da dove guarda la camera, in ordine: amico, boss, Grisbino, poi il VS. */
export const VERSUS_SHOTS = ['friend', 'boss', 'hero', 'wide'];

/**
 * Battute scritte tappa per tappa: nessuna riga è condivisa da due livelli.
 * Ogni voce: l'amico in gabbia, il boss di quella tappa, la risposta di Grisbino.
 * I test controllano che tutte le 153 righe siano diverse, lunghe poco più di
 * una riga di sottopancia e coerenti con i nomi e i luoghi del livello.
 */
const LEVEL_LINES = {
  'band-1': {
    friend: 'Mi hanno sequestrato il portatile e la gabbia non ha nemmeno il wifi. Apri tu, che io qui non ho permessi.',
    taunt: 'Palco chiuso, prove annullate. Sergio non organizza concerti: scrive multe.',
    retort: 'Allora ti suono la multa: tre accordi e ti passa la voglia di scriverle.',
  },
  'band-2': {
    friend: 'Sberequak! Mi hanno preso mentre cercavo il flauto nel bottino. Guarda che fine ha fatto la mia dignità.',
    taunt: 'Il bottino resta a Borgotrebbia. Tu sei di passaggio, la gabbia è permanente.',
    retort: 'Passo, prendo il flauto e ti lascio il bottino: dentro ci sta giusta la tua sconfitta.',
  },
  'band-3': {
    friend: 'L’hamburger è mio e la ricetta è segreta. Questi la vogliono con la maionese: fermali tu.',
    taunt: 'Ordinazione uno: hamburger sequestrato. Ordinazione due: tu, fuori dai piedi.',
    retort: 'Ordino io per tutti: basso doppio, TURBO extra e portale da asporto.',
  },
  'band-4': {
    friend: 'Ho sognato una scuola per ladri e mi hanno messo in gabbia per bullismo onirico. Vieni a fare appello?',
    taunt: 'Interrogazione a sorpresa, Grisbino. Materia: restare al proprio posto. Voto massimo: sei.',
    retort: 'Rispondo col TURBO, preside: è l’unica materia in cui copio da me stesso.',
  },
  'band-5': {
    friend: 'Il Capobanda vuole l’hamburger di Paolone e io sono in gabbia con la spada in panchina. Che figura.',
    taunt: 'La specialità del Gattone esce solo per la banda. Tu hai la faccia di chi ordina acqua.',
    retort: 'Ordino il conto: hamburger a Paolone, banda fuori e Tom libero.',
  },
  'lodigiani-1': {
    friend: 'Mi hanno chiuso tra i manoscritti. Il Custode dice che li leggo troppo forte. Sfogliami l’uscita.',
    taunt: 'Silenzio in biblioteca. Prestito negato e gabbia non prorogabile.',
    retort: 'Restituisco tutto in anticipo: un colpo, la porta, e il silenzio lo tengo io.',
  },
  'lodigiani-2': {
    friend: 'Il colpo è andato bene, la fuga no: mi hanno preso con il badile in mano e il cappello storto.',
    taunt: 'La sicurezza della magione non discute: sigilla, sgombera e poi chiede scusa al padrone.',
    retort: 'Saluto il padrone con il badile di Luca e la sicurezza la rivedo dopo.',
  },
  'lodigiani-3': {
    friend: 'Frate Ivan sono io: la Via è stretta, questa gabbia di più. Abbi pietà di un monaco in sciopero.',
    taunt: 'Il convento è sotto sequestro spirituale. Le preghiere le faccio io, le chiavi le tengo io.',
    retort: 'Prego a tempo: un colpo di basso e il convento torna ai frati.',
  },
  'lodigiani-4': {
    friend: 'Sto ristrutturando la magione e mi hanno murato dentro. Ho solo il preventivo, porta il badile di Luca.',
    taunt: 'Cantiere chiuso: cemento fresco e nessun permesso per te.',
    retort: 'Permesso negato anche a te: smonto il cantiere a colpi di cassa.',
  },
  'lodigiani-5': {
    friend: 'Sberequak, ho fatto cadere una candela e ora c’è uno spettro che mi accusa. Non volevo, davvero.',
    taunt: 'Una candela, una festa, un incendio: grazie a te ho un corpo e un motivo.',
    retort: 'Il motivo lo spengo io: un soffio di basso e torni fumo.',
  },
  'natale-1': {
    friend: 'Ho appeso le ghirlande di caramelle e i coccodrilli hanno appeso me. Le caramelle erano per la festa.',
    taunt: 'Ghirlande, isole mobili e un coccodrillo in gonnella: il Natale è servito.',
    retort: 'Servito freddo: salto, colpo, e la gonnella resta senza caramelle.',
  },
  'natale-2': {
    friend: 'Ho sognato un babà gigante e mi sono svegliato in gabbia. Il sogno era buono, però: salviamolo.',
    taunt: 'Il babà è del re dei sogni, quindi mio. Tu al massimo prendi il vassoio.',
    retort: 'Prendo il vassoio e lo uso come scudo: il babà resta a Ciriaco.',
  },
  'natale-3': {
    friend: 'Balthazar, strega in disarmo: mi hanno preso mentre glassavo la torta. Il fantasma dice che è sua.',
    taunt: 'Glassato fuori, glassato dentro. La torta è mia e tu sei la decorazione.',
    retort: 'Decorazione con gli stivali: ti spacco la glassa e mi tengo la fetta.',
  },
  'natale-4': {
    friend: 'Sberequak! Volevamo solo la poltrona vicino al camino, io e Susina. Ora due gabbie e zero camino.',
    taunt: 'La poltrona è per due pennuti educati. Voi siete in gabbia, quindi il posto è libero.',
    retort: 'Il posto lo occupo io con Joe e Susina: spostati, coccodrillo.',
  },
  'natale-5': {
    friend: 'Susina, canarina. Ho ancora il lumino e un po’ di voce: se canti più forte tu, il fantasma si spegne.',
    taunt: 'Un lumino, una canarina e un fantasma: il Natale perfetto. Manca solo il silenzio.',
    retort: 'Il silenzio lo metto io: basso a palla e il lumino resta acceso.',
  },
  'sogni-1': {
    friend: 'Ho nascosto le fette nel Bosco per non farle mangiare a nessuno. Ora non le trovo e la creatura ride.',
    taunt: 'Nel Bosco le fette sognano di essere mangiate. Tu sogni di uscire: decide lui.',
    retort: 'Decido io: seguo la lanterna, raccolgo le fette e lascio la creatura a sognare.',
  },
  'sogni-2': {
    friend: 'La mantide ha preso il mio rossetto e la mia gabbia. Il TURBO degli stivali serve più a me che a te.',
    taunt: 'Questo sentiero è mio, il rossetto è mio e il tuo TURBO fa rumore.',
    retort: 'Rumoroso e veloce: ti passo davanti e il rossetto torna a Marie Antoine.',
  },
  'sogni-3': {
    friend: 'Nel libro del multiverso ho letto che in un’altra versione ero libero. Ora però sono qui: cambia pagina.',
    taunt: 'Il libro ha infinite pagine e in nessuna vinci tu.',
    retort: 'Ne scrivo una nuova a colpi di basso: finale mio, illustrazioni tue.',
  },
  'sogni-4': {
    friend: 'Alexa, arbusto di capperi. Sindacopo mi ha piantato in gabbia e sogna radici di ferro.',
    taunt: 'Le radici sognano, il Bosco obbedisce. Tu sei solo un rumore tra i tronchi.',
    retort: 'Un rumore con gli stivali: sveglio il Bosco e Sindacopo si sveglia male.',
  },
  'sogni-5': {
    friend: 'Sindacopo si è svegliato e ha sognato me in gabbia. Sveglissimo, purtroppo.',
    taunt: 'Radici in tre sogni e una fila di ricorsi: non mi sradica nessuno.',
    retort: 'Non ti sradico: ti taglio la corrente dei sogni e ti riaddormento.',
  },
  'west-1': {
    friend: 'Didino, rapa umanoide: qui il tempo è denaro e io ho finito entrambi.',
    taunt: 'A Pittolo gli affari si fanno col cappello in mano. Tu nemmeno il cappello hai.',
    retort: 'Ho gli stivali, che valgono più di un cappello. E ho fretta.',
  },
  'west-2': {
    friend: 'Bip bip. Trasporto sogni luminosi e mi hanno fermato al posto di blocco. Scarica tu, che non ho le braccia.',
    taunt: 'Carico sequestrato: sogni in eccesso, documenti assenti, gabbia inclusa.',
    retort: 'Documenti in regola: un colpo di basso, timbro e contrassegno.',
  },
  'west-3': {
    friend: 'Ciriaco, sceriffo da un giorno e già in gabbia: il distintivo l’ho perso, la faccia tosta no.',
    taunt: 'Uno sceriffo in gabbia è un ottimo sceriffo: non disturba e non spara.',
    retort: 'Il suo vice però ha il basso: restituisci distintivo e prigioniero.',
  },
  'west-4': {
    friend: 'Sbobburza, la speziale: il coyote ha messo qualcosa nella sbobbabirra e il saloon canta stonato.',
    taunt: 'Una goccia nella sbobbabirra e il saloon è mio. Tu sei la goccia stonata.',
    retort: 'Stono apposta: quando stono io, il saloon si svuota.',
  },
  'west-5': {
    friend: 'Brisé ha preso il distintivo di Ciriaco e il mio badile è in ostaggio. Anch’io, a dire il vero.',
    taunt: 'Guanti miei, rivincita mia. Stavolta ho il distintivo e anche il pubblico.',
    retort: 'Il pubblico lo libero io: Ciriaco fuori e tu con i guanti vuoti.',
  },
  'torneo-1': {
    friend: 'Maestro d’armi in gabbia: non è la posizione migliore per insegnare. Due avversari, poi parliamo di TURBO.',
    taunt: 'Prima regola della palestra: il maestro resta in gabbia e gli allievi sudano.',
    retort: 'Seconda regola: l’allievo col basso diventa maestro in fretta.',
  },
  'torneo-2': {
    friend: 'Rosa. Non bere niente: le due bottiglie sul ring non hanno etichetta né pietà.',
    taunt: 'Sbobbalutto contro sbobbalatte: le due bottiglie sono mie. Tu scegli dove accomodarti.',
    retort: 'Bevo solo dopo: prima due avversari, poi il brindisi.',
  },
  'torneo-3': {
    friend: 'Sandrone, designer di sedie. Ho disegnato ogni sedia del ring e nessuna è per me.',
    taunt: 'Siediti, Grisbino. Le sedie sono numerate e la tua è fuori dal ring.',
    retort: 'Preferisco in piedi: le tue sedie le sposto a suon di basso.',
  },
  'torneo-4': {
    friend: 'Elena, collaboratrice di Stefano. Volevo entrare in incognito e ora sono in gabbia con la musica alta.',
    taunt: 'Il club è pieno, la lista è chiusa e i coccodrilli non gradiscono i corvi.',
    retort: 'Fatti un giro sulla pista: ti presento il mio basso e i miei stivali.',
  },
  'torneo-5': {
    friend: 'Stefano, detective privato. Ho indagato sul Campione e mi ha messo in gabbia con la cintura addosso.',
    taunt: 'Tre boss, una cintura, zero possibilità. Le indagini le faccio io da qui.',
    retort: 'Caso chiuso in tre round: movente la cintura, colpevole il mio basso.',
  },
  'indagini-5': {
    friend: 'Pierre, artista del Luna Park. Mi hanno preso durante il numero, con la tela ancora tesa: chiudi tu lo show.',
    taunt: 'La mia tela ha ottomila fili e nessuna uscita. Il tuo caso è archiviato, detective.',
    retort: 'I casi si archiviano con una firma: la mia sta sulla tua tela, in fondo al tendone.',
  },
  'silicio-1': {
    friend: 'Nei server, con la gabbia chiusa e la password dentro. Il vento laterale è l’ultimo dei problemi.',
    taunt: 'Dentro il pacco ci sono server, vento laterale e coccodrilli. La consegna è già in ritardo.',
    retort: 'Spedizione espresso: due stivali, un basso, consegna a domicilio.',
  },
  'silicio-2': {
    friend: 'Elena di nuovo. Entrata da cliente, finita in gabbia. Il coccodrillo piange, quindi quasi mi dispiace.',
    taunt: 'Le mie lacrime sono un marchio di qualità: piango e tu cadi.',
    retort: 'Le asciugo con il TURBO e il conto lo paga il covo.',
  },
  'silicio-3': {
    friend: 'I coccodrilli hanno invaso la pizzeria e mi hanno chiuso in gabbia col forno spento. Riapri tu.',
    taunt: 'La pizzeria è mia. Fette in giro, vento laterale e coccodrilli in sala: servi tu.',
    retort: 'La pizzeria la riapro io: fette raccolte, forno acceso, coccodrilli fuori.',
  },
  'silicio-4': {
    friend: 'Il 5G mi sta sognando in gabbia. Le antenne spingono e io non posso nemmeno sognare di uscire.',
    taunt: 'Le antenne alterano il vento e il vento altera le tue intenzioni. Il segnale vince sempre.',
    retort: 'Il segnale lo stacco a colpi di basso: un’antenna per colpo, poi vediamo chi spinge.',
  },
  'silicio-5': {
    friend: 'Ho puntato il badile contro Rapa Joe e mi hanno messo in gabbia. Il badile perlomeno è al sicuro.',
    taunt: 'Un badile contro il culto del segnale: un attrezzo da giardino contro l’infinito.',
    retort: 'Celebro la funzione: un colpo di basso, il badile a Luca e l’infinito staccato.',
  },
  'carpaneto-1': {
    friend: 'Sono tornato a Gossolombolo e i neo-bigotti mi hanno rimesso in gabbia. Le isole crollano, la fede no.',
    taunt: 'Monastero chiuso, pranzo vietato, gioia sospesa. Tu sei fuori programma.',
    retort: 'Riapro tutto in tre colpi: gioia compresa, pranzo per primo.',
  },
  'carpaneto-2': {
    friend: 'Padre Picchio, custode della sfida di Carpaneto Shinken. Da qui dentro la custodisco male.',
    taunt: 'La Via si segue in silenzio, non saltando tra isole che crollano. Vergognati a tempo.',
    retort: 'Salto a tempo e rispondo in silenzio: il portale lo apro io, la Via la tieni tu.',
  },
  'carpaneto-3': {
    friend: 'Tom, paladino in gabbia. Santa Bonarda fa miracoli, ma il mio è sempre lo stesso: aspettare Grisbino.',
    taunt: 'La statua veglia, le isole crollano e il miracolo è per i devoti. Tu non lo sei.',
    retort: 'Ti porto il miracolo con lo sconto: Tom fuori e il portale aperto.',
  },
  'carpaneto-4': {
    friend: 'Il monopattino di Frate Ivan è sparito e io sono in gabbia. Non è un gran piano di battaglia.',
    taunt: 'L’arma segreta del monastero resta segreta: monopattino confiscato, gabbia tua.',
    retort: 'Il monopattino lo riprendo e il segreto lo svuoto: isole che crollano, stivali che restano.',
  },
  'carpaneto-5': {
    friend: 'Navi ha copiato il monastero e anche la mia tonaca. Se vedi due monaci, quello in gabbia sono io.',
    taunt: 'Copia perfetta dell’originale: monastero, tonaca, minacce. L’originale non serve più.',
    retort: 'Il monastero resta in piedi. Il doppione cade.',
  },
  'finale-1': {
    friend: 'Partito sul razzo pupazzo, finito in gabbia. Su Marte la gravità è bassa, l’umore pure.',
    taunt: 'Colonia a norma: droni in fila, cielo rosso, ospiti non previsti in gabbia.',
    retort: 'Ospite con gli stivali: un salto lungo e la colonia cambia gestione.',
  },
  'finale-2': {
    friend: 'ChatGippitì, androide. Il drone dice che gioca lui e che io sto in gabbia: versione molto generosa.',
    taunt: 'Domanda: quanto vale la tua libertà? Risposta suggerita: niente. Chi ti libera?',
    retort: 'Risposta mia: io. Sul ghiaccio le frenate sono lunghe, i colpi di basso no.',
  },
  'finale-3': {
    friend: 'La Super ScvreBadile è mia e il drone l’ha messa in vetrina. Liberami in tempo per la sfida.',
    taunt: 'La sfida del badile si fa sul ghiaccio: cada, scivola, si accomodi in gabbia.',
    retort: 'Mi accomodo sul drone: badile riconsegnato e sfida vinta in due salti.',
  },
  'finale-4': {
    friend: 'Eustachio, capitano del Benaco. Sono sull’Aurora e il drone mi ha sequestrato cambusa e libertà.',
    taunt: 'L’acqua del Benaco gela e il drone non aspetta: la tua nave resta ancorata qui.',
    retort: 'Ancorata ma con gli stivali: salto sul ghiaccio, libero il capitano e la cambusa.',
  },
  'finale-5': {
    friend: 'Lucinda, principessa in gabbia: l’AntiRazzoPupazzo ha ghiacciato la pista e messo il traguardo qui dentro.',
    taunt: 'Pista ghiacciata, bob mio, traguardo comprato. Parti quando vuoi.',
    retort: 'Parto adesso: spingo il bob, prendo Lucinda e ti lascio la ricevuta.',
  },
  gossolombolo: {
    friend: 'Alex. Mi hanno preso per aver hackerato il megafono comunale. Tecnicamente era una patch.',
    taunt: 'Ordine pubblico, megafono carico e zero voglia di ascoltare. Punto all’ordine del giorno: tu.',
    retort: 'Mozione respinta: il consiglio comunale sono io e i miei stivali.',
  },
  carpaneto: {
    friend: 'Il Gran Neo-bigotto mi ha chiuso in gabbia per eresia minore. Minore: nemmeno il reato mi riconosce.',
    taunt: 'Il monastero è nostro, la Via è nostra e la tua gabbia è un atto di misericordia.',
    retort: 'La misericordia la tengo io: portale aperto e monastero restituito.',
  },
  pittolo: {
    friend: 'Ciriaco, re dei sogni e sceriffo per ora. Brisé mi ha preso mentre contavo le stelle sul saloon.',
    taunt: 'Guanti miei, rivincita mia. Stavolta ho anche il pubblico.',
    retort: 'Guanti vuoti, Brisé: il distintivo lo riprendo io e Ciriaco esce dal saloon.',
  },
  rapanui: {
    friend: 'Brisé, gatto coi guanti, in gabbia con Rapa Joe. Nessuna ironia, grazie.',
    taunt: 'Sono l’isola, il segnale e il culto. Tu sei un abbonamento scaduto.',
    retort: 'Disdico col calcio e ti restituisco il modem.',
  },
  marte: {
    friend: 'ChatGippitì, IA prigioniera. Il Magnate dice che valgo come server: quel che resta di me la pensa male.',
    taunt: 'Ho comprato la sabbia, il cielo e i tuoi stivali. La ricevuta è nel cassetto.',
    retort: 'La ricevuta la strappo io, la sabbia la calpesto.',
  },
};

/** Battute per tipo di boss: valgono solo per una tappa senza righe proprie. */
const KIND_LINES = {
  guard: {
    taunt: 'Zona chiusa per ordine superiore. Il superiore sono io, l’ordine è mio.',
    retort: 'Ordine annullato: passo io con il basso e nessuno firma nulla.',
  },
  bigot: {
    taunt: 'Il convento è sotto sequestro e le campane suonano solo per me.',
    retort: 'Le campane le faccio suonare col basso, e suonano a festa.',
  },
  coyote: {
    taunt: 'Nel deserto vince chi spara per primo e chi ha il cappello più grande.',
    retort: 'Ho gli stivali più grandi, quindi il duello è già finito.',
  },
  croc: {
    taunt: 'Questa vasca ha una sola regola: si entra solo col permesso dei denti.',
    retort: 'I miei stivali hanno il permesso, i tuoi denti lo ritirano.',
  },
  cultist: {
    taunt: 'Il segnale è perfetto. Tu sei l’unica interferenza sulla griglia.',
    retort: 'Stacco la spina e ti lascio in modalità aereo.',
  },
  magic: {
    taunt: 'Il bosco sogna da prima che tu sapessi camminare. Tu qui sei rumore.',
    retort: 'Un rumore con gli stivali, e i rumori svegliano tutti.',
  },
  mantis: {
    taunt: 'Che begli stivali. Peccato che il sentiero sia mio, come il rossetto.',
    retort: 'Gli stivali restano ai piedi, il rossetto lo sistemo dopo.',
  },
  tree: {
    taunt: 'Ho radici in tre sogni e una fila di ricorsi: non mi sradica nessuno.',
    retort: 'Non ti sradico: ti taglio la corrente e ti riaddormento.',
  },
  cat: {
    taunt: 'Guanti miei, rivincita mia. Stavolta il pubblico è dalla mia parte.',
    retort: 'Il pubblico lo porto via io, guanti compresi.',
  },
  detective: {
    taunt: 'Ho pedinato mezzo quartiere per trovarti. Non rovinarmi il finale.',
    retort: 'Il finale lo decido io: tu prendi appunti.',
  },
  spider: {
    taunt: 'La tela ha ottomila fili e nessuna uscita. Scegli con calma.',
    retort: 'Ho scelto: entro dal filo che pizzica meno.',
  },
  rapajoe: {
    taunt: 'Il culto trasmette in diretta e tu sei il disturbo sulla frequenza.',
    retort: 'Chiudo la diretta con un colpo di basso e lascio solo il silenzio.',
  },
  drone: {
    taunt: 'Colonia a norma. Tu sei l’unico elemento fuori standard.',
    retort: 'Sono fuori standard da quando ho imparato a camminare.',
  },
  magnate: {
    taunt: 'Ho comprato la sabbia, il cielo e i tuoi stivali. Ricevuta nel cassetto.',
    retort: 'La ricevuta la strappo, la sabbia la calpesto.',
  },
  sindaca: {
    taunt: 'Ordine del giorno: la tua sconfitta. Il consiglio approva all’unanimità.',
    retort: 'Verbale chiuso a colpi di basso: seduta tolta a chi non ha i voti.',
  },
  principal: {
    taunt: 'Interrogazione a sorpresa. Materia: restare al proprio posto. Voto massimo: sei.',
    retort: 'Rispondo col TURBO: è la materia in cui copio da me stesso.',
  },
  mago: {
    taunt: 'Ho preparato il numero per la festa di fine anno: tu entri nella scatola e non esci.',
    retort: 'La scatola la tengo per il basso: entra lui, esco io.',
  },
};

/** Il boss di riserva, per un tipo non previsto: meglio di una riga vuota. */
const FALLBACK_LINES = {
  taunt: 'Questo posto è mio, la gabbia è tua e la giornata era già organizzata.',
  retort: 'La organizzo diversamente: stivali, basso, portale.',
};

const FRIEND_LINES = [
  'Grisbino! Mi hanno chiuso in gabbia e {boss} dice che ci resto. Tira fuori il basso, che qui l’aria è tutta riciclata.',
  'Non è la gabbia il problema: è che {boss} vuole la chiave. Ho detto che la tieni tu, spero non ti dispiaccia.',
  'Mi hanno preso mentre spiegavo le regole a {boss}. Non le ha gradite. Vieni a finire il discorso?',
  'Ti scrivo dal reparto scatole. {boss} passa ogni tanto a vantarsi. Porta il basso, così cambio argomento.',
  'Sono in gabbia, ma sto bene. {boss} però sta imparando le canzoni sbagliate: fermalo prima del ritornello.',
  'Mi hanno sequestrato lo strumento e la pazienza. {boss} è qui fuori con l’aria di chi ha già vinto. Sistemalo tu.',
  'Qui dentro c’è un foro per l’aria e due per le sgridate: {boss} li usa tutti. Muoviti.',
  'Non è per la gabbia, è che {boss} ha detto che il basso lo suona meglio lui. Ora è una questione di principio.',
];

/**
 * Durata delle battute e del cartello VS, in secondi.
 * Le righe lunghe restano a schermo un po' di più: 30 caratteri al secondo,
 * con un minimo e un massimo, così nessuna battuta scorre troppo in fretta.
 */
export const LINE_SECONDS = 2;
export const LINE_MAX_SECONDS = 3.2;
export const VS_SECONDS = 1.1;
const CHAR_SECONDS = 1 / 30;
const beatSeconds = (text) => Math.min(
  LINE_MAX_SECONDS,
  Math.max(LINE_SECONDS, Math.round((String(text).length * CHAR_SECONDS) * 10) / 10),
);

const hashString = (text) => {
  let hash = 2166136261;
  for (let i = 0; i < String(text).length; i++) {
    hash ^= String(text).charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
};

const fill = (text, values) => Object.entries(values)
  .reduce((out, [key, value]) => out.split(`{${key}}`).join(String(value)), text);

/**
 * La scenetta di un livello, oppure null.
 * Serve un boss vero e almeno un amico in gabbia: le lezioni e le tappe senza
 * boss non hanno nessuno con cui scambiare battute.
 */
export function versusScript(level) {
  if (!level?.id || level.tutorial === true) return null;
  if (level.rules?.skipBoss === true) return null;
  if (!level.boss?.kind) return null;
  const friends = Array.isArray(level.friends) ? level.friends.filter((friend) => friend?.name) : [];
  if (!friends.length) return null;
  const bossName = level.boss.name || 'il boss di zona';
  const friendName = friends[0].name;
  // L'eroe della zona non è sempre Grisbino: in zona 7 la terza battuta è di
  // Stefano, quindi il nome (e il `who`) arrivano dal livello e non dal default.
  const heroName = typeof level.hero === 'string' && level.hero ? level.hero : 'Grisbino';
  // Ogni tappa ha le sue tre righe; il tipo di boss e le formule generiche
  // restano solo come rete di sicurezza per un livello aggiunto in fretta.
  const custom = LEVEL_LINES[level.id];
  const lines = custom || KIND_LINES[level.boss.kind] || FALLBACK_LINES;
  const values = { boss: bossName, friend: friendName };
  const friendLine = custom ? custom.friend : FRIEND_LINES[hashString(level.id) % FRIEND_LINES.length];
  const beats = [
    { who: 'friend', name: friendName, shot: 'friend', text: fill(friendLine, values) },
    { who: 'boss', name: bossName, shot: 'boss', text: fill(lines.taunt, values) },
    { who: heroName === 'Grisbino' ? 'grisbino' : 'hero', name: heroName, shot: 'hero', text: fill(lines.retort, values) },
  ].map((beat) => ({ ...beat, seconds: beatSeconds(beat.text) }));
  return {
    id: level.id,
    name: level.name,
    bossName,
    friendName,
    heroName,
    bossKind: level.boss.kind,
    beats,
    vsSeconds: VS_SECONDS,
    seconds: beats.reduce((sum, beat) => sum + beat.seconds, 0) + VS_SECONDS,
  };
}

/**
 * Fotogramma della scenetta al tempo `t`.
 * `phase` vale 'line' durante una battuta, 'vs' sul cartello finale, 'done' alla fine.
 */
export function versusAt(script, t) {
  if (!script) return { phase: 'done', index: -1, beat: null, shot: null, elapsed: 0, progress: 1 };
  const time = Math.max(0, Number(t) || 0);
  let start = 0;
  for (let index = 0; index < script.beats.length; index++) {
    const beat = script.beats[index];
    if (time < start + beat.seconds) {
      return {
        phase: 'line', index, beat, shot: beat.shot,
        elapsed: time - start, progress: Math.min(1, (time - start) / beat.seconds),
        total: script.seconds,
      };
    }
    start += beat.seconds;
  }
  if (time < start + script.vsSeconds) {
    return {
      phase: 'vs', index: script.beats.length, beat: null, shot: 'wide',
      elapsed: time - start, progress: (time - start) / script.vsSeconds, total: script.seconds,
    };
  }
  return { phase: 'done', index: script.beats.length, beat: null, shot: null, elapsed: 0, progress: 1, total: script.seconds };
}

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * Posizione della camera per un'inquadratura, in coordinate mondo.
 * `subject` è il punto da riprendere, `facing` la direzione verso cui è girato:
 * la camera si mette davanti, leggermente di lato, e guarda il petto del soggetto.
 * `t` serve solo all'inquadratura larga, che gira piano.
 */
export function shotCamera(shot, subject, facing = 0, t = 0) {
  const x = Number(subject?.x) || 0;
  const y = Number(subject?.y) || 0;
  const z = Number(subject?.z) || 0;
  const angle = Number(facing) || 0;
  const specs = {
    hero: { distance: 3.6, height: 1.25, lookY: 1.15, offset: 0.34 },
    friend: { distance: 4.4, height: 1.6, lookY: 1.1, offset: -0.32 },
    boss: { distance: 7.4, height: 2.5, lookY: 1.8, offset: 0.36 },
    wide: { distance: 9.6, height: 3.4, lookY: 1.4, offset: 0.2 },
    // Ripresa aerea sulla mappa: la camera sta alta e larga, i personaggi
    // sotto restano piccoli e si muovono.
    aerial: { distance: 22, height: 15, lookY: 0.5, offset: 0.55 },
    // Carrellata bassa che passa di fianco: serve al racconto, non al dialogo.
    sweep: { distance: 8, height: 2.2, lookY: 1.25, offset: -0.85 },
    // Cartello VS: campo largo che gira attorno allo scontro.
    vs: { distance: 12, height: 3.8, lookY: 1.7, offset: 0.2 },
  };
  // Ogni inquadratura si muove: giro lento attorno al soggetto e spinta in
  // avanti che si assesta. Con t = 0 il fotogramma è quello di partenza, così
  // i test possono confrontare i numeri.
  const motion = {
    hero: { drift: 0.16, push: 0.12 },
    friend: { drift: 0.14, push: 0.1 },
    boss: { drift: 0.1, push: 0.08 },
    wide: { drift: 0.28, push: 0.12 },
    aerial: { drift: 0.09, push: 0.05 },
    sweep: { drift: 0.55, push: 0.16 },
    vs: { drift: 0.34, push: 0.06 },
  };
  const spec = specs[shot] || specs.hero;
  const move = motion[shot] || motion.hero;
  const time = Math.max(0, Number(t) || 0);
  const ease = 1 - Math.exp(-time / 3);
  const distance = spec.distance * (1 - move.push * ease);
  const dir = wrap(angle + spec.offset + move.drift * time);
  const height = spec.height * (1 - 0.06 * ease);
  return {
    position: { x: x + Math.sin(dir) * distance, y: y + height, z: z + Math.cos(dir) * distance },
    look: { x, y: y + spec.lookY, z },
    distance,
  };
}

/** Tipi di boss con battute di riserva: i test li tengono allineati ai livelli. */
export const BOSS_KINDS = Object.keys(KIND_LINES).sort();
export { FRIEND_LINES, LEVEL_LINES, KIND_LINES };
