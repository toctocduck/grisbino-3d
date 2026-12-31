# I modi dell'OST

Questo documento spiega da dove vengono i cinque brani modali dell'OST, quali
regole di composizione applicano e perché cinque griglie che c'erano prima sono
finite in archivio. Non è una lezione di teoria: è la nota che accompagna il
codice, e ogni affermazione che riguarda i brani si può verificare in
`src/modes.js`, `src/modal-tracks.js` e `test-modi.mjs`.

## Le due analisi da cui parte tutto

La prima è Mark Benis, *Pokémon Red and Blue: Score for Sound Chip*, la
trascrizione con commento dell'intera colonna sonora (il PDF che Tommaso ha
passato). La seconda è l'analisi dei temi di battaglia di Jason Yu
(https://jasonyu.me/pokemon-battle/), che guarda soprattutto come i brani di
scontro sono costruiti e come crescono.

Dalla prima vengono i fatti armonici. Vale la pena elencarli per come sono
scritti, senza aggiungere nulla:

- Lavender Town: tonica do, modo lidio, cioè maggiore con il ♯4. È l'unico modo
  che il libro nomina per esteso, ed è l'unico brano della colonna sonora a
  essere descritto come modale invece che come maggiore o minore con alterazioni.
- Title Screen: sol maggiore, con la progressione I - ♭VII - I come perno. Il
  libro la chiama la progressione più importante di tutto il gioco, quella che
  Masuda riusa ovunque.
- Opening Battle!: re minore, il ♭2 (mi♭) usato come vicino cromatico e come
  nota di passaggio, più un accordo di ♯III, e chiusa su un re che diventa la
  dominante del tema del titolo.
- Battle! Gym Leader: si, con I - ♭II - I - ♯VII - I su accordi senza terza, poi
  la terza maggiore, poi il passaggio a si minore, poi il mi minore raggiunto
  tenendo il si come dominante.
- Mt. Moon Cave: mi, scala per toni interi e triadi aumentate, anche su ♭2, con
  due accordi aumentati sovrapposti al culmine, presi da due scale di toni
  interi diverse.
- Pokémon Tower: mi minore, accordo di VI con settima maggiore (il si e il do
  vicini di semitono sono il motivo del disagio), poi ♭VII e una risalita
  cromatica che sfocia in un tritono.

Dalla seconda vengono i fatti di costruzione: l'introduzione cromatica su una
quinta vuota che regge l'armonia, l'armonia che si inspessisce per gradi, la
sincope 3+3+2 che si raddoppia al culmine, il riuso dei motivi come collante.

## Le sei regole prese da queste analisi, senza la parte sul chip

Il timbro del Game Boy non entra in questo progetto: niente onde quadre al 12,5%
di duty cycle, niente canali a 4 bit, niente trucchi di risparmio di memoria. Le
regole che restano sono di scrittura, e sono quelle che i cinque brani applicano:

1. L'introduzione è una quinta vuota, senza terza, con un vicino cromatico che
   entra e esce. La terza arriva dopo, quando l'armonia si inspessisce.
2. L'armonia cresce per passi: quinte vuote, poi triadi, poi settime, poi none e
   pedale. Il culmine non è un accordo nuovo, è lo stesso accordo con più voci.
3. La sincope è 3+3+2 sui bassi; al culmine si raddoppia (i bassi passano al
   doppio della velocità), in uscita diventa 3+3+1 e chiude.
4. Il motivo torna: la stessa figura melodica compare in introduzione, in A, in
   B e in uscita, con un contrappunto diverso ogni volta.
5. Il grado caratteristico del modo sta su un tempo forte, non in levare. Un ♯4
   o un ♭2 che cade sul quarto sedicesimo in levare è un colore che nessuno
   sente, ed è il modo più facile di scrivere un brano che dichiara un modo e
   suona generico.
6. Il ♭VII non è una modulazione, è un colore: la tonica non si perde mai, e la
   settima abbassata torna a casa.

## I cinque modi, come sono scritti nel codice

`src/modes.js` dichiara ogni modo una volta sola, con gli intervalli in semitoni
sopra la tonica, i gradi caratteristici e il grado che porta l'accordo del
colore. Se una tabella è sbagliata, l'errore si vede in tutti i brani insieme:
è il motivo per cui `test-modi.mjs` la ricontrolla semitono per semitono contro
le distanze dell'orecchio, non contro sé stessa.

- Lidio, ♯4. Intervalli 0 2 4 6 7 9 11. Grado caratteristico il 6. L'accordo
  che lo porta è il II, che nel maggiore sarebbe minore e qui diventa un II7 con
  la quarta aumentata.
- Misolidio, ♭7. Intervalli 0 2 4 5 7 9 10. Grado caratteristico il 10. Accordo
  del colore il ♭VII, cioè la progressione I - ♭VII - I del tema del titolo.
- Frigio dominante, ♭2 e 3. Intervalli 0 1 4 5 7 8 10. Gradi caratteristici 1 e
  4. Accordo del colore il ♭II maggiore, quello che l'analisi chiama napoletano.
- Locrio, ♭5. Intervalli 0 1 3 5 6 8 10. Gradi caratteristici 1 e 6. Accordo del
  colore il ♭V: senza quinta giusta non c'è tonica stabile, e la tonica resta un
  pedale.
- Frigio, ♭2. Intervalli 0 1 3 5 7 8 10. Grado caratteristico il 1. Accordo del
  colore ancora il ♭II, ma su tonica minore: la cadenza che scende di un semitono
  e non rassicura.

Il locrio è l'unico dei cinque che non ha bisogno di alterazioni: su si, la
scala locria è esattamente quella dei tasti bianchi. Non è una curiosità, è il
motivo per cui il brano locrio suona strano senza suonare sbagliato.

## I cinque brani

Tutti e cinque stanno in `src/modal-tracks.js`, durano sedici battute in 4/4 e
seguono la stessa forma: introduzione di due battute, A di quattro, B di
quattro, culmine di quattro, uscita di due. Sono deterministici: nessun numero
casuale, quindi lo stesso brano suona identico a ogni avvio e i test possono
confrontare le note, non solo la durata.

- Il faro senza guardiano, lidio su re, 100 BPM, 38,4 secondi. La quarta
  aumentata non risolve mai: gira come la luce del faro. Il II7 arriva
  sull'armonia e il ♯4 resta sospeso sopra il pedale. Kit onirico.
- La strada di casa, misolidio su do, 112 BPM, 34,3 secondi. È la I - ♭VII - I
  portata per sedici battute, con il ♭VII che non diventa mai la nuova tonica.
- La processione di Carpaneto, frigio dominante su la, 126 BPM, 30,5 secondi.
  Due accordi e basta, ♭II maggiore e tonica, alternati; è il brano più veloce
  dei cinque perché il modo regge la fretta senza diventare allegro.
- La botola sotto il palco, locrio su si, 88 BPM, 43,6 secondi. È il più lento:
  la quinta diminuita resta scoperta e il basso tiene la tonica come un chiodo.
- La cripta dei Lodigiani, frigio su sol, 96 BPM, 40 secondi. Il ♭2 è dentro la
  scala, quindi la porta che scricchiola non è un prestito: è il primo gradino
  della melodia.

## Dove suonano: otto tappe, cinque zone

I cinque brani non stanno solo nel pannello OST: sono la musica di otto tappe,
con il banco della zona in cui si trovano e alternati alle tre griglie
procedurali che il gioco suonava prima. La scelta di quale brano su quale tappa
segue tre criteri, in quest'ordine.

Il primo è il banco e il carattere del posto: il locrio e il lidio, che sono i
modi sospesi, vanno nel bosco dei sogni; il frigio, che è il ♭2 di una porta che
scricchiola, va nella magione dei Lodigiani, dove il brano porta anche il loro
nome; il misolidio, che è la strada di casa, va nella magione a fine festa e
sotto l'albero di Natale; il frigio dominante, che è una processione, va nel
Dream Saloon e fra le onde del 5G; il lidio torna a Gossolombolo, dove c'è
l'oceano e quindi un faro che nessuno guarda.

Il secondo è l'andatura: nessuna tappa dichiara un BPM che si allontani più di
dieci battiti da quello del brano che suona. Non è pignoleria. La tappa non
cambia tempo quando cambia brano, quindi un brano a 88 BPM dentro una zona che
corre a 134 si sente come un freno tirato, non come un cambio di clima.

Il terzo è l'alternanza: mai due tappe modali di seguito nella stessa zona, mai
più di due per zona, e ogni zona che ne ha una tiene almeno una griglia. Così le
tre griglie non spariscono e il passaggio da griglia a brano scritto si sente
come una scelta, non come un rimpiazzo.

| tappa | brano | modo | BPM del brano | banco |
| --- | --- | --- | --- | --- |
| sogni-1, la caccia alle fette della strega | La botola sotto il palco | locrio | 88 | bosco dei sogni |
| sogni-5, il risveglio di Sindacopo | Il faro senza guardiano | lidio | 100 | bosco dei sogni |
| lodigiani-1, la biblioteca di Giorgio | La cripta dei Lodigiani | frigio | 96 | salotto della magione |
| lodigiani-5, la festa che prese fuoco | La strada di casa | misolidio | 112 | salotto della magione |
| natale-4, una poltrona per due pennuti | La strada di casa | misolidio | 112 | campanelle e neve |
| west-2, il carico di sogni di Matteo | La processione di Carpaneto | frigio dominante | 126 | deserto e Dream Saloon |
| silicio-2, lacrime di coccodrillo | La processione di Carpaneto | frigio dominante | 126 | silicio e 5G |
| carpaneto-1, ritorno a Gossolombolo | Il faro senza guardiano | lidio | 100 | campagna e monastero |

Il banco dà tamburi, pad e riverbero della zona. Il brano porta la sua onda di
basso e di lead, perché è quella che lo identifica: se il faro suonasse con il
basso del saloon sarebbe un altro brano con le stesse note. È un compromesso
dichiarato, non una regola generale del motore.

Le zone fuori da questa tabella continuano con le tre griglie: il torneo e la
corsa finale corrono sopra i 130 BPM e nessuno dei cinque brani ci sta senza
essere stravolto, e le indagini hanno già il loro jazz noir su tutte e cinque le
tappe. I cinque brani restano anche nel gruppo «Varianti modali» del pannello
OST, con il banco onirico: lì sono la versione da ascolto, in partita sono la
versione del posto.

## Le cinque griglie che sono andate in archivio

Cinque livelli d'archivio (Gossolombolo, Carpaneto Shinken, Pittolo, Rapa Nui e
il 5G, Marte) avevano una griglia procedurale pentatonica. Non era sbagliata:
era senza colore. La pentatonica minore non contiene né il ♭2, né il ♯4, né il
♭5, e armonizzata come la armonizzava il motore non produceva mai un accordo che
dicesse in che modo si stava suonando. Un livello in sol pentatonico e uno in la
pentatonico suonavano lo stesso pezzo trasposto.

Da qui la scelta: quei cinque livelli dichiarano adesso un modo (`mode` dentro
`music`, in `src/levels.js`) e suonano una griglia modale, una per tappa, con la
tonica che il livello aveva già. Le griglie vecchie non sono sparite: sono in
fondo al gruppo legacy dell'OST come `legacy-archivio-1..5`, con la tonica, i BPM
e il numero di griglia di prima (sol 112, do♯ 100, la♯ 120, mi 126, la♯ 132), e
la scheda dice da quale modo sono state sostituite. Il pulsante le fa ancora
suonare: chi vuole sentire com'era, sente com'era.

Una nota onesta sul perché non era solo una questione di gusto. Il motore
armonizzava la pentatonica con triadi costruite sulla scala, e con la terza
minore sopra il ♭VII il risultato era una cadenza eolia, non misolidia. Se
avessi dichiarato misolidio un livello che suonava così, la scheda dell'OST
avrebbe scritto una cosa e il brano ne avrebbe suonata un'altra. Ritirare quelle
griglie è servito a non dover mentire nella scheda.

## Limiti dichiarati

- Qui non si può ascoltare niente: il motore audio gira su Tone.js nel browser,
  e questo ambiente non ha browser né rete. Le verifiche sono sui numeri (modi,
  gradi, accordi, durate, determinismo) e il giudizio estetico resta a chi
  ascolta. Se un brano non funziona, i test non se ne accorgono.
- Il libro non nomina mai misolidio, frigio, frigio dominante o locrio. Il lidio
  di Lavender Town è l'unica attribuzione esplicita. Le altre quattro sono mie
  letture degli intervalli (il ♭2 di Opening Battle!, la I - ♭VII del tema del
  titolo, il ♭II del tema della palestra): plausibili, non citazioni.
- Nessun brano imita il timbro del Game Boy, nemmeno di passaggio: il banco è
  quello sintetico del gioco, e i cinque brani usano il kit onirico.
- La forma è fissa in sedici battute e non si allunga. Un brano modale più lungo
  avrebbe voluto dire un arrangiamento, non una griglia, e non c'era motivo di
  farlo prima di sapere se i cinque piacciono.
- In partita il brano suona nella sua tonalità, non in quella dichiarata dalla
  tappa: il motore non traspone. La tappa tiene radice e BPM per la musica di
  riserva, quando Tone.js non arriva, e quelli sì sono i suoi.
