// L'aspetto dei boss: un dato per nome, non un ramo di codice nel modello.
//
// Fino alla 0.97.0 i boss delle tappe 1-4 di ogni zona erano la truppa di zona
// con un altro nome: stesso corpo, stesso colore, stessa faccia. Il giocatore
// vedeva «Il Panettone Traditore» e trovava il coccodrillo di sempre. Qui ognuno
// ha una scheda d'aspetto, e `buildBossModel` in src/models.js la applica a
// qualunque forma di vita: colore del corpo quando serve, ingrandimento e, sopra
// tutto, due o tre oggetti che dicono chi è. La tabella è per nome, non per
// tipo, perché il tipo lo decide la zona e il nome lo decide il personaggio.
//
// Le scelte:
// - il corpo resta quello del tipo (coccodrillo, guardia, cultista): cambiare
//   sagoma a cinquanta boss sarebbe stato rifare cinquanta modelli, mentre un
//   cappello, un grembiule o un guantone si leggono a colpo d'occhio e non
//   toccano le collisioni né il repertorio di attacchi;
// - `body`, quando c'è, è il colore della creatura: lo usano i boss che nella
//   zona devono staccarsi dal grigioverde dei nemici (il Panettone dorato, il
//   Bosco verde, l'Ombra nera);
// - `size` è un moltiplicatore applicato al gruppo interno, mai alla radice:
//   la scala del boss resta `BOSS_MODEL_SCALE` per il campo, le collisioni e i
//   test, e solo il disegno cambia;
// - `accent` è il colore dei dettagli (placca della cintura, fischietto, stella)
//   e serve anche da firma: due boss con gli stessi oggetti hanno comunque
//   un colore diverso, quindi non si confondono.
//
// I nomi con un corpo costruito a mano (il Magnate, Santa Bonarda, Brisé, Marie
// Antoine, il Bandito delle Noci) stanno qui con `parts` vuoto: la riga esiste
// perché la tabella copra ogni boss del gioco, ma il loro modello non è una
// creatura e non riceve accessori. L'elenco è `BOSS_OWN_FIGURES`.

/** Gli accessori che `buildBossParts` sa costruire. */
export const BOSS_LOOK_PARTS = Object.freeze([
  'antenna', 'apron', 'bag', 'bandana', 'belt', 'beard', 'bowtie', 'boxing',
  'brace', 'branches', 'cable', 'candle', 'clipboard', 'clock', 'contract',
  'cowboyhat', 'crack', 'crown', 'headband', 'headset', 'icecream', 'jacket',
  'lantern', 'laptop', 'medal', 'monocle', 'nightcap', 'panettone', 'paper',
  'refshirt', 'robe', 'sash', 'scarf', 'slippers', 'star', 'strawhat',
  'sunglasses', 'sweater', 'veil', 'whistle',
]);

/** Chi ha un corpo suo, costruito a mano in src/models.js. */
export const BOSS_OWN_FIGURES = Object.freeze([
  'Brisé, il gatto coi guanti',
  'Il Magnate di Marte',
  'Marie Antoine',
  'Santa Bonarda in Persona',
  'Bandito delle Noci',
]);

const look = (parts, accent, size = 1, body = null) => Object.freeze({
  parts: Object.freeze(parts),
  accent,
  size,
  body,
});

/**
 * Una riga per ogni boss del gioco. L'ordine segue le zone, come `BOSS_NAMES`
 * in src/levels.js; `bossLook()` accetta anche l'apostrofo tipografico, perché
 * il libro e i livelli scrivono «L’Uomo» e il codice qui sotto «L'Uomo».
 */
export const BOSS_LOOKS = Object.freeze({
  // Zona 0, lezione 5: la guardia che insegna. Fischietto e tavoletta, non un
  // manganello in più: il suo repertorio ha già il manganello.
  'Guardia in addestramento': look(['whistle', 'clipboard'], 0xffd34a),
  // Zona 1, Borgotrebbia.
  'Sergio, la Guardia Semplice': look(['clipboard'], 0x9aa0a8),
  'Il Buttafuori in Ferie': look(['sunglasses', 'strawhat'], 0xf0e8c0, 1.15),
  'Norberto del Terzo Piano': look(['contract', 'clock'], 0xe8e0d8),
  'Gedeone, Maresciallo Bombardino': look(['whistle', 'medal'], 0xffd34a, 1.1),
  // Il preside e il capobanda hanno un corpo loro per tipo: qui si aggiunge il
  // segno della scena, la tavoletta dell'appello e la barba del capo dei bravi.
  'Il preside': look(['clipboard', 'clock'], 0xd23a3a),
  'Il Capobanda dei Bravi': look(['beard', 'belt'], 0x8a3a3a, 1.15),
  // Zona 2, la magione dei Lodigiani: la casa, le candele, la biblioteca.
  'Osvaldo, Custode del Custode': look(['lantern'], 0xffd34a),
  'Il Maggiordomo Col Candeliere': look(['candle', 'bowtie'], 0xd9b23a),
  'Il Bibliotecario Col Torcicollo': look(['brace', 'monocle'], 0xc8b89a),
  'Ruggero, Terzo in Comando di Nessuno': look(['medal'], 0xb8b0a0),
  'Lo Spettro della Candela': look(['candle', 'veil'], 0xc85a2a, 1.05),
  'Il Gran Neo-bigotto': look(['robe'], 0xd9a21e, 1.15),
  // Zona 3, il Natale glassato: grembiuli, doppiopetti, panettone.
  'Il Coccodrillo Premuroso': look(['apron'], 0xf0e8d8),
  'Ferdinando in Doppiopetto': look(['jacket', 'bowtie'], 0x1a1a22),
  'La Zia del Coccodrillo': look(['scarf', 'apron'], 0xd26a9a),
  'Il Panettone Traditore': look(['panettone'], 0xf4e8c8, 1.1, 0xd9a24a),
  'Il Fantasma del Natale glassato': look(['veil', 'panettone'], 0xffffff, 1.05, 0xbfe8ff),
  // Zona 4, i sogni: berretti da notte, rami, maglioni.
  'Anselmo, Creatura di Riporto': look(['nightcap', 'paper'], 0xa88ad8),
  "L'Orso che Non Ricorda": look(['nightcap'], 0xd9a24a, 1.2, 0x6a4a2a),
  'Il Bosco in Persona': look(['branches'], 0x6a4a2a, 1.15, 0x3f7a3a),
  'La Creatura Col Maglione': look(['sweater'], 0xd23a8a),
  'La mantide col rossetto': look(['headband'], 0xf06a8a),
  'Sindacopo, il barbalbero': look(['branches', 'scarf'], 0x3f9a3a, 1.15),
  // Zona 5, il Far West: cappelli da cowboy, fazzoletti, stelle.
  'Calamity Bruna': look(['cowboyhat', 'belt'], 0xd23a3a, 1.0, 0x8a5a3a),
  'Il Bandito con lo Scontrino': look(['bandana', 'paper'], 0xf0e8d8),
  'Ranger Duccio': look(['cowboyhat', 'star'], 0xd9b23a, 1.05),
  'Il Coyote Assicurato': look(['brace', 'contract'], 0x4a7ab8),
  // Zona 6, il ring: guantoni, cintura, fischietto, ciabatte.
  'Nando, il Quarto Ganascia': look(['boxing', 'belt'], 0xd23a3a, 1.15),
  'Il Pugile Giudice di Linea': look(['refshirt', 'whistle'], 0xf4f4f0),
  "L'Uomo con le Ciabatte da Ring": look(['slippers', 'headband'], 0x6a9ad8),
  'Bandito delle Noci': look([], 0xd9b23a, 1.15),
  'Il Campione delle Quattro Ganasce': look(['belt', 'crown'], 0xd9b23a, 1.25, 0xd23a3a),
  // Zona 7, le indagini: agende, sacchetti, gelati, monocoli.
  "L'Ombra con l'Agenda": look(['contract', 'monocle'], 0x6a6a7a, 1.0, 0x4a4a54),
  'Il Testimone Riluttante': look(['bag'], 0xc8b89a),
  'Detective Ciro, in Ferie': look(['strawhat', 'icecream'], 0xffe08a, 1.0, 0x8a8a94),
  "L'Indizio Vivente": look(['paper', 'star'], 0xffd34a, 1.0, 0x6ad8a8),
  'Il Topo-Ragno': look(['monocle'], 0x8a3ab8, 1.1, 0xc6c4c0),
  // Zona 8, il silicio: cuffie, portatili, cavi, antenne.
  'Il Coccodrillo in Smart Working': look(['headset', 'laptop'], 0x4ad8d8),
  'Mirella del Reparto Coccodrilli': look(['headset'], 0xf06a9a, 1.0, 0x8ac8a8),
  'Il Server Irritato': look(['cable'], 0x4aff6a, 1.1, 0x5a6a7a),
  'Il 5G con la Faccia': look(['antenna', 'sunglasses'], 0xff3bd1),
  'Rapa Joe, super-cultista': look(['robe'], 0x44ffd6, 1.15),
  // Zona 9, Carpaneto: giubbotti, candele, orologi.
  'Il Neo-bigotto Col Giubbotto': look(['jacket'], 0x6a5a7a),
  'Il Neo-bigotto Pentito': look(['candle', 'brace'], 0xf0e8d8),
  'Il Prete in Ritardo': look(['clock', 'robe'], 0x8a3ab8),
  'Navi, il doppelganger': look(['crack'], 0x8a5aff, 1.2, 0x3a2a4a),
  // Zona 10, la colonia: droni con permessi, licenze e scialli.
  'Il Drone che Chiede Permesso': look(['paper'], 0xff4040),
  'Il Drone Timido': look(['scarf'], 0xff9ac8),
  'Il Drone del Vicino': look(['antenna', 'headband'], 0xffd34a, 1.05),
  'Il Drone con la Licenza': look(['contract', 'medal'], 0x9aa0a8),
  "L'AntiRazzoPupazzo": look(['antenna', 'medal'], 0xff7a2a),
  // I finali di zona con un corpo loro: la riga esiste, gli accessori no.
  'SindaKa': look(['sash'], 0xd9b23a, 1.15),
  'Brisé, il gatto coi guanti': look([], 0xe8e8e8),
  'Marie Antoine': look([], 0xffe08a),
  'Il Magnate di Marte': look([], 0xc0392b),
  'Santa Bonarda in Persona': look([], 0xd9b23a),
});

/** L'apostrofo tipografico del libro vale come quello dritto del codice. */
export function bossLookKey(name) {
  return String(name ?? '')
    .replace(/[\u2018\u2019\u02bc\u00b4`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * La scheda d'aspetto di un boss, o `null` per un nome che non è in tabella:
 * chi non è previsto resta la creatura del suo tipo, senza accessori.
 */
export function bossLook(name) {
  const key = bossLookKey(name);
  if (!key) return null;
  const found = BOSS_LOOKS[key];
  return found || null;
}

/**
 * Le parti di un boss, per il modello e per i test: gli accessori in ordine,
 * il colore dei dettagli e la scala interna.
 */
export function bossLookParts(name) {
  const spec = bossLook(name);
  if (!spec) return Object.freeze({ parts: Object.freeze([]), accent: 0xd9b23a, size: 1, body: null });
  return spec;
}

/** Firma leggibile della scheda: serve a dimostrare che due boss non coincidono. */
export function bossLookSignature(spec) {
  if (!spec) return 'creatura';
  const body = spec.body === null || spec.body === undefined ? 'zona' : `#${Number(spec.body).toString(16)}`;
  return `${(spec.parts || []).join('+') || 'nudo'}|#${Number(spec.accent).toString(16)}|${Number(spec.size)}|${body}`;
}
