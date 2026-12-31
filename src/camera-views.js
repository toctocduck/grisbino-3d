// Le quattro visuali del gioco, e la matematica delle due nuove.
//
// Fino alla 0.109.0 le inquadrature erano due: «spalla», la storica, e «alto»,
// la vista dall'alto in stile GTA 2. Qui se ne aggiungono due, e il file tiene
// la parte pura: nessun import di three, nessuna scena, nessun DOM. Le pose si
// provano in Node, e chi le applica alla telecamera è src/main/camera.js.
//
// Perché due viste in più e non due giochi in più: la fisica resta quella di
// sempre (corsa in XZ, salto in Y, gravità, collisioni), e cambia solo da dove
// si guarda. Una vista che riscrivesse il movimento sarebbe un secondo gioco da
// bilanciare, con i suoi livelli: qui il livello è lo stesso, e la vista è una
// lente.
//
// Le due viste nuove sono ortografiche. Non è un vezzo: nella vista laterale la
// prospettiva deformerebbe i gradoni in funzione della distanza dal centro, e la
// scala del mondo cambierebbe mentre si cammina, che è esattamente quello che un
// platform a scorrimento non deve fare. L'ortografica toglie la fuga e lascia
// leggere il profilo.
//
// Il limite delle due viste è lo stesso, ed è onesto dichiararlo: il mondo è
// tridimensionale e largo, quindi la profondità (l'asse X) si vede compressa.
// Nella vista laterale la telecamera sta di fianco e un po' sopra, quindi
// camminare verso il fondo si legge come uno spostamento obliquo; nella
// isometrica succede lo stesso, come in ogni gioco isometrico mai fatto. Il
// rimedio non è nella telecamera ma nella disposizione dei livelli, che
// avanzano lungo Z: la tappa si legge da sinistra a destra, e la profondità
// serve solo per i rami laterali.

/** Ordine del ciclo del tasto V e delle due tendine. */
export const VIEW_MODES = Object.freeze([
  {
    id: 'spalla',
    label: '3D da dietro le spalle',
    short: 'da dietro le spalle',
    ortho: false,
    centering: true,
    note: 'La telecamera sta dietro al personaggio e il mouse la inclina. È l\'unica vista con la centratura automatica.',
  },
  {
    id: 'alto',
    label: '3D dall\'alto, stile GTA 2',
    short: 'dall\'alto',
    ortho: false,
    centering: false,
    note: 'La telecamera sale sopra il personaggio e gli gira intorno, con l\'avanti verso l\'alto dello schermo. Si vede l\'arena intera e chi arriva da dietro.',
  },
  {
    id: 'due-d',
    label: '2D laterale, da sinistra a destra',
    short: 'laterale 2D',
    ortho: true,
    centering: false,
    note: 'La telecamera guarda il livello di fianco: la tappa scorre da sinistra a destra e i gradoni si leggono in profilo. Corsa, salto e gravità restano quelli di sempre.',
  },
  {
    id: 'iso',
    label: 'Isometrica 3D',
    short: 'isometrica',
    ortho: true,
    centering: false,
    note: 'Tre quarti dall\'alto, la vista dei giochi isometrici: si vedono insieme la pianta della mappa e l\'altezza dei gradoni, con le due direzioni di marcia in diagonale.',
  },
]);

export const VIEW_IDS = Object.freeze(VIEW_MODES.map((view) => view.id));

// Alias accettati: chi scrive una preferenza a mano non deve restare bloccato
// sulla vista di serie, e i nomi che si leggono nei salvataggi sono quelli brevi.
const VIEW_ALIASES = Object.freeze({
  '2d': 'due-d',
  'due-d': 'due-d',
  duelaterale: 'due-d',
  laterale: 'due-d',
  iso: 'iso',
  isometrica: 'iso',
  isometric: 'iso',
  iso3d: 'iso',
  spalla: 'spalla',
  alto: 'alto',
});

/**
 * Qualsiasi cosa non sia una delle quattro viste vale «spalla»: una preferenza
 * rotta o scritta da una versione vecchia non deve rompere il gioco, e la vista
 * storica è quella che tutti hanno visto per prima.
 */
export function normalizeViewMode(value) {
  const key = String(value ?? '').trim().toLowerCase();
  return VIEW_ALIASES[key] || 'spalla';
}

/** La scheda della vista, o quella di serie se l'id non esiste. */
export function viewSpec(id) {
  const wanted = normalizeViewMode(id);
  return VIEW_MODES.find((view) => view.id === wanted) || VIEW_MODES[0];
}

/** true per le due viste ortografiche (2D laterale e isometrica). */
export function viewIsOrtho(id) {
  return viewSpec(id).ortho === true;
}

/**
 * La centratura automatica (la camera che resta dietro le spalle) esiste solo
 * nella vista 3D da dietro: nelle altre non c'è un «dietro» da inseguire, quindi
 * la preferenza si conserva ma non ha effetto.
 */
export function viewCenteringAllowed(id) {
  return viewSpec(id).centering === true;
}

/**
 * Imbardata con cui leggere i comandi nelle viste tecniche, oppure `null` se la
 * vista ha una sua camera con un'inclinazione.
 *
 * I numeri non sono scelti a occhio. Nella laterale la telecamera guarda verso
 * +X, quindi la convenzione del gioco (avanti = sin yaw, cos yaw) vuole yaw a
 * π/2: premendo destra si va verso +Z, che è la destra dello schermo, e premendo
 * avanti si va verso +X, che con la telecamera inclinata verso il basso è
 * l'alto dello schermo. Nella isometrica la telecamera sta a 45° in pianta e
 * guarda l'origine, quindi yaw a -3π/4: le due direzioni premute cadono sulle
 * due diagonali dello schermo, come in un gioco isometrico.
 */
export function viewInputYaw(id) {
  const mode = normalizeViewMode(id);
  if (mode === 'due-d') return Math.PI / 2;
  if (mode === 'iso') return -Math.PI * 3 / 4;
  return null;
}

const finite = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Vista laterale. La telecamera sta sull'asse X, dalla parte opposta al livello,
 * e guarda verso +X con un'inclinazione verso il basso: lo schermo ha Z a
 * destra, Y in alto e la profondità in X.
 *
 * Perché non insegue la X del personaggio: se lo facesse, camminare verso il
 * fondo non sposterebbe niente sullo schermo e la profondità diventerebbe
 * invisibile. Con l'ancora fissa al centro del livello, il movimento in X si
 * legge come spostamento obliquo, che è il modo in cui una vista laterale
 * inclinata mostra la profondità.
 */
export const SIDE_DEFAULTS = Object.freeze({
  // 12,6°. Il numero si legge in verticale: nella laterale l'alto dello schermo
  // è (sen p, cos p, 0), quindi un'unità di profondità sale di sen(p) e un
  // gradone scende di cos(p). Con 0,34 un passo verso il fondo valeva 0,333
  // unità di schermo, cioè un gradone da 0,9 ogni 2,5 unità di profondità, e su
  // un livello largo ±14 la X pesava ±4,7 unità su una cornice di 22: camminare
  // verso il fondo sembrava salire. Con 0,22 il peso scende a 0,218 (±3,05 su
  // ±14) e la faccia superiore delle piattaforme si vede ancora.
  // Contropartita dichiarata: la proiezione ortografica è parallela, quindi la
  // distanza non cambia l'occlusione; l'unica leva è l'inclinazione. Più bassa
  // è, più facilmente un prop alto nasconde il personaggio. A 0,22 la telecamera
  // sta 5,2 unità sopra i piedi a distanza 24 e 14 sopra a distanza 66.
  pitch: 0.22,
  // Distanza dall'ancora: si allarga con la larghezza del livello, così nessuna
  // piattaforma finisce dietro il piano vicino della telecamera. In
  // ortografica la distanza non cambia la scala, quindi il tetto può essere
  // alto: 160 copre livelli fino a 300 unità di larghezza senza avvicinare il
  // piano vicino alle piattaforme.
  minDistance: 24,
  maxDistance: 160,
  // Quanto il punto inquadrato sta avanti (Z) e in alto (Y) rispetto ai piedi:
  // il personaggio resta un po' a sinistra e un po' sotto il centro, quindi si
  // vede di più dove si sta andando.
  leadZ: 2.8,
  leadY: 1.35,
});

/** Distanza della telecamera laterale per una data semilarghezza del livello. */
export function sideDistanceFor(halfSpanX = 0) {
  return clamp(finite(halfSpanX) + 10, SIDE_DEFAULTS.minDistance, SIDE_DEFAULTS.maxDistance);
}

/**
 * Posa della vista laterale.
 *
 * @param {{x?:number,y?:number,z?:number,anchorX?:number}} input piedi del
 *   personaggio e ascissa dell'ancora (il centro del livello).
 * @param {{pitch?:number,distance?:number,leadZ?:number,leadY?:number}} [options]
 * @returns {{position:{x:number,y:number,z:number}, target:{x:number,y:number,z:number}, up:{x:number,y:number,z:number}, forward:{x:number,y:number,z:number}, pitch:number, distance:number}}
 */
export function sidePose(input = {}, options = {}) {
  const pitch = clamp(finite(options.pitch, SIDE_DEFAULTS.pitch), 0.05, 0.9);
  const distance = clamp(
    finite(options.distance, SIDE_DEFAULTS.minDistance),
    SIDE_DEFAULTS.minDistance,
    SIDE_DEFAULTS.maxDistance,
  );
  const leadZ = finite(options.leadZ, SIDE_DEFAULTS.leadZ);
  const leadY = finite(options.leadY, SIDE_DEFAULTS.leadY);
  const anchorX = finite(input.anchorX, finite(input.x));
  const target = {
    x: anchorX,
    y: finite(input.y) + leadY,
    z: finite(input.z) + leadZ,
  };
  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);
  return {
    position: {
      x: target.x - cosPitch * distance,
      y: target.y + sinPitch * distance,
      z: target.z,
    },
    target,
    // L'alto dello schermo mescola il cielo e la profondità: è la stessa
    // perpendicolare alla direzione di vista, quindi l'orizzonte resta dritto.
    up: { x: sinPitch, y: cosPitch, z: 0 },
    forward: { x: cosPitch, y: -sinPitch, z: 0 },
    pitch,
    distance,
  };
}

/**
 * Isometrica. Elevazione 30° e pianta 45°.
 *
 * Precisione, perché il numero non è neutro. Con la pianta a 45° la pendenza con
 * cui una direzione di marcia scende sullo schermo vale sen(elevazione): il 2:1
 * dei giochi a piastrelle, dove un quadrato occupa il doppio in larghezza,
 * vuole quindi sen(e) = 0,5, cioè esattamente trenta gradi, che è il valore
 * usato qui. I 26,57° che si leggono nei manuali sono un'altra cosa: sono
 * l'arcotangente di 0,5, l'angolo del lato della piastrella disegnata, non
 * l'elevazione della telecamera; a 26,57° il rapporto sarebbe 2,236:1.
 * L'isometrica «vera», quella con i tre assi accorciati allo stesso modo, sta
 * invece a 35,26°. Chi vuole un'altra inclinazione cambia `elevation` qui, e non
 * c'è altro da toccare.
 */
export const ISO_DEFAULTS = Object.freeze({
  elevation: Math.PI / 6,
  azimuth: Math.PI / 4,
  // Distanza dall'origine della vista: nella ortografica non cambia la scala,
  // serve solo a tenere tutto il livello davanti al piano vicino.
  distance: 66,
  minDistance: 44,
  maxDistance: 96,
  leadY: 1.4,
});

/** @returns {object} posa isometrica, stessa forma di `sidePose`. */
export function isoPose(input = {}, options = {}) {
  const elevation = clamp(finite(options.elevation, ISO_DEFAULTS.elevation), 0.1, 1.2);
  const azimuth = finite(options.azimuth, ISO_DEFAULTS.azimuth);
  const distance = clamp(
    finite(options.distance, ISO_DEFAULTS.distance),
    ISO_DEFAULTS.minDistance,
    ISO_DEFAULTS.maxDistance,
  );
  const target = {
    x: finite(input.x),
    y: finite(input.y) + finite(options.leadY, ISO_DEFAULTS.leadY),
    z: finite(input.z),
  };
  const ce = Math.cos(elevation);
  const se = Math.sin(elevation);
  const fx = ce * Math.cos(azimuth);
  const fz = ce * Math.sin(azimuth);
  return {
    position: {
      x: target.x + fx * distance,
      y: target.y + se * distance,
      z: target.z + fz * distance,
    },
    target,
    up: { x: 0, y: 1, z: 0 },
    forward: { x: -fx, y: -se, z: -fz },
    elevation,
    azimuth,
    distance,
  };
}

/** Altezza e larghezza visibili in unità di mondo per le viste ortografiche. */
export const ORTHO_FRAMES = Object.freeze({
  // Ventidue unità di altezza sono un gradone e mezzo sopra la testa: si vede
  // dove si salta, e il gatto resta grande come nella vista dall'alto.
  // Il minimo di larghezza è basso di proposito: alza anche l'altezza, perché
  // l'inquadratura non deve deformare il mondo. Su un telefono in verticale
  // (aspetto 0,46) con un minimo di trenta la cornice diventava di 65,2 unità e
  // il personaggio alto il 2,5 per cento dello schermo. Con dodici il minimo
  // entra in gioco solo sotto un aspetto di 0,545, e a 0,46 la cornice misura
  // 26,1 unità (30,4 nell'isometrica): il personaggio passa al 6,1 per cento,
  // 5,3 nell'isometrica. I numeri stanno anche in test-camera-views.mjs.
  'due-d': { height: 22, minWidth: 12 },
  // L'isometrica comprime l'altezza nel disegno (cos 30°), quindi ne serve
  // un po' di più per inquadrare la stessa cosa.
  iso: { height: 26, minWidth: 14 },
});

/**
 * Inquadratura ortografica per una vista e un aspetto della finestra.
 *
 * L'altezza visibile è fissa e la larghezza segue l'aspetto, con un minimo: su
 * uno schermo stretto (telefono in verticale) la finestra è più alta che larga,
 * e senza un minimo si vedrebbero poche unità di livello per molte di cielo.
 * Quando il minimo di larghezza entra in gioco, cresce anche l'altezza, così il
 * mondo non si deforma: cambia la scala, non le proporzioni. Il minimo è basso
 * perché è l'altezza a decidere quanto è grande il personaggio: alzandolo troppo
 * la scala crolla in verticale, dove il gatto finirebbe alto un paio di pixel.
 *
 * @param {string} mode id della vista
 * @param {number} aspect larghezza divisa altezza della finestra
 * @param {number} [scale] ingrandimento per la taglia del personaggio (1 = normale)
 * @returns {{halfWidth:number, halfHeight:number, height:number, width:number}}
 */
export function orthoFrame(mode, aspect = 1.6, scale = 1) {
  const spec = ORTHO_FRAMES[normalizeViewMode(mode)] || ORTHO_FRAMES['due-d'];
  const a = clamp(finite(aspect, 1.6), 0.4, 4);
  const k = clamp(finite(scale, 1), 0.45, 3.2);
  let halfHeight = (spec.height * k) / 2;
  let halfWidth = halfHeight * a;
  const minHalf = (spec.minWidth * k) / 2;
  if (halfWidth < minHalf) {
    halfWidth = minHalf;
    halfHeight = halfWidth / a;
  }
  return { halfWidth, halfHeight, width: halfWidth * 2, height: halfHeight * 2 };
}

/**
 * Ingombro del livello in pianta, per sapere dove mettere l'ancora della vista
 * laterale e quanto stare indietro. Si legge da `world.platforms`, che è la
 * stessa lista che usano i collideri: una piattaforma in più domani non deve
 * obbligare a ricalcolare a mano nessuna costante.
 *
 * @param {Array<{x:number,z:number,w:number,d:number}>} platforms
 * @returns {{minX:number,maxX:number,minZ:number,maxZ:number,centerX:number,centerZ:number,halfSpanX:number,halfSpanZ:number}}
 */
export function levelSpan(platforms = []) {
  const list = Array.isArray(platforms) ? platforms.filter((p) => p && Number.isFinite(Number(p.x))) : [];
  if (!list.length) {
    return { minX: 0, maxX: 0, minZ: 0, maxZ: 0, centerX: 0, centerZ: 0, halfSpanX: 0, halfSpanZ: 0 };
  }
  let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
  for (const p of list) {
    const x = Number(p.x); const z = Number(p.z);
    const hw = Math.abs(Number(p.w) || 0) / 2;
    const hd = Math.abs(Number(p.d) || 0) / 2;
    minX = Math.min(minX, x - hw); maxX = Math.max(maxX, x + hw);
    minZ = Math.min(minZ, z - hd); maxZ = Math.max(maxZ, z + hd);
  }
  return {
    minX, maxX, minZ, maxZ,
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
    halfSpanX: (maxX - minX) / 2,
    halfSpanZ: (maxZ - minZ) / 2,
  };
}

/**
 * Rotazione attorno a Y che fa guardare il portale verso la telecamera, oppure
 * `null` quando il portale resta come è modellato.
 *
 * Il motivo è concreto: il portale è un anello nel piano XY con un disco
 * davanti, quindi guardato di fianco è una barretta verticale e non si capisce
 * che è un passaggio. Nella vista dietro le spalle e in quella dall'alto il
 * giocatore arriva da -Z e l'anello è già rivolto verso di lui; nelle due viste
 * tecniche la telecamera sta su un lato o in diagonale, e senza questa rotazione
 * l'uscita del livello sarebbe illeggibile proprio dove serve di più.
 *
 * La rotazione è solo di imbardata: il basamento resta in piedi, e il disco
 * interno è DoubleSide, quindi si vede anche dall'altra parte.
 *
 * @param {string} mode id della vista
 * @param {{x:number,z:number}} portal posizione del portale
 * @param {{x:number,z:number}} camera posizione della telecamera
 * @returns {number|null} radianti, o null per «lascia com'è»
 */
export function portalYawFor(mode, portal = {}, camera = {}) {
  if (!viewIsOrtho(mode)) return null;
  const dx = finite(camera.x) - finite(portal.x);
  const dz = finite(camera.z) - finite(portal.z);
  if (!(Math.abs(dx) > 1e-6) && !(Math.abs(dz) > 1e-6)) return null;
  return Math.atan2(dx, dz);
}
