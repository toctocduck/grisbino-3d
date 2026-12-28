// Il remaster: la stessa scena, senza il filtro PS1.
//
// Il codice `remastered` della console accende questo modulo, e `RetroRenderer`
// smette di disegnare a 544×189 con la tavolozza a 31 livelli. Non è un secondo
// motore né un secondo set di modelli: sono le quattro cose che facevano il look
// PS1, spente una per una, più la scala di disegno che sale fino al doppio per
// avere i bordi morbidi senza un contesto multisampling, che non si può
// accendere dopo aver creato il canvas.
//
// 1. risoluzione: il bersaglio passa da `retroResolution` (272 pixel sul lato
//    corto) a `remasterResolution`, cioè la tela moltiplicata per un fattore fra
//    1 e 2, scelto per restare sotto un tetto di pixel. Il tetto serve: senza,
//    una finestra 3840×2160 chiederebbe 33 milioni di pixel e il gioco
//    scenderebbe sotto i venti fotogrammi al secondo proprio per fare il
//    remaster;
// 2. colore: l'uniforme `uRetroDetail` a 1 toglie la quantizzazione e il
//    dithering, quindi le sfumature del cielo tornano continue invece che a
//    scalini con la trama a scacchi;
// 3. geometria: `uSnapMix` a 1 spegne lo snap dei vertici sulla griglia, e le
//    facce smettono di ballare di due pixel mentre la camera si muove;
// 4. superfici: `setSmoothShading` toglie il flat shading dai materiali, così
//    le sfere e i cilindri delle creature si illuminano di continuo invece che a
//    facce piatte. È l'unica parte che tocca i materiali del mondo, quindi si
//    ripristina esattamente com'era e si riapplica a ogni tappa costruita.
//
// Cosa non fa, per non raccontare frottole: le texture restano da 16 o 32 pixel
// con il filtro Nearest (un remaster vero avrebbe texture nuove), non ci sono
// ombre (lo shadow map è spento alla creazione e non si accende dopo senza
// ricompilare tutti i materiali) e non c'è tone mapping: la luce è quella di
// prima, solo disegnata meglio.
//
// Il remaster è di sessione, non un'impostazione: `clearScreens()` in
// `src/main/screens.js` lo spegne quando si torna al menu, così il gioco
// riparte sempre col filtro PS1, che è la sua resa di serie.

/** Fattore massimo di sovracampionamento: oltre il doppio non si guadagna niente. */
export const REMASTER_MAX_SCALE = 2;

/**
 * Tetto di pixel del bersaglio: quattro milioni e duecentomila, cioè un po'
 * più di 1920×1080. Sotto questa soglia il costo è accettabile anche su una scheda
 * integrata, sopra si vede il remaster ma non si gioca.
 */
export const REMASTER_PIXELS_BUDGET = 4200000;

/**
 * Fattore di scala del remaster per una tela di `width`×`height`: 1 quando la
 * tela è già oltre il tetto (schermo grande, nessun sovracampionamento), fino a
 * `maxScale` quando c'è margine. Arrotondato a due decimali perché il valore
 * finisca identico nei test e nel messaggio della console.
 */
export function remasterScale(width, height, {
  maxPixels = REMASTER_PIXELS_BUDGET,
  maxScale = REMASTER_MAX_SCALE,
} = {}) {
  const w = Number(width), h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return 1;
  const budget = Number(maxPixels) > 0 ? Number(maxPixels) : REMASTER_PIXELS_BUDGET;
  const cap = Number(maxScale) >= 1 ? Number(maxScale) : REMASTER_MAX_SCALE;
  const free = Math.sqrt(budget / (w * h));
  const scale = Math.min(cap, Math.max(1, free));
  return Math.round(scale * 100) / 100;
}

/**
 * Le misure del bersaglio in remaster: la tela per il fattore di scala, mai
 * sotto il pixel. Stessa forma di `retroResolution`, così `RetroRenderer`
 * sceglie fra le due senza cambiare il resto.
 */
export function remasterResolution(width, height, options = {}) {
  const w = Number(width), h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return { width: 1, height: 1, scale: 1 };
  }
  const scale = remasterScale(w, h, options);
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
    scale,
  };
}

/** Il flat shading che avevamo trovato, per poterlo rimettere com'era. */
const FLAT_SHADING = new WeakMap();

/** Visita i materiali della scena, uno per uno, anche quando sono in elenco. */
function eachMaterial(root, visit) {
  if (!root || typeof root.traverse !== 'function') return;
  root.traverse((node) => {
    const material = node?.material;
    if (!material) return;
    if (Array.isArray(material)) { for (const entry of material) visit(entry); return; }
    visit(material);
  });
}

/**
 * Facce lisce o facce piatte, su tutta la scena. Ritorna quanti materiali ha
 * davvero cambiato: zero quando non c'era niente da fare, ed è il numero che la
 * console mostra, così si vede subito se il comando ha toccato il mondo.
 *
 * `needsUpdate` è obbligatorio: il flat shading è una define del programma, non
 * un'uniforme, quindi la scheda grafica ricompila. Costa un singolo stacco di
 * qualche decimo quando si accende e quando si spegne, niente di più.
 */
export function setSmoothShading(root, on = true) {
  const smooth = on === true;
  let changed = 0;
  eachMaterial(root, (material) => {
    if (typeof material.flatShading !== 'boolean') return;
    if (smooth) {
      if (material.flatShading !== true) return;
      FLAT_SHADING.set(material, true);
      material.flatShading = false;
    } else {
      if (FLAT_SHADING.get(material) !== true) return;
      FLAT_SHADING.delete(material);
      material.flatShading = true;
    }
    material.needsUpdate = true;
    changed++;
  });
  return changed;
}

/**
 * Accende o spegne il remaster tutto insieme: il filtro nel renderer, i
 * materiali della scena e l'interruttore nella sessione dei codici. Sta qui e
 * non in `main` perché la stessa chiamata serve a tre posti (la console che lo
 * accende, il ritorno al menu che lo spegne, la tappa nuova che deve
 * riapplicarlo) e nessuna schermata deve importare un'altra.
 *
 * Ritorna i numeri da mettere nel messaggio: `on`, se il renderer ha accettato,
 * quanti materiali sono cambiati, e le due misure (tela e bersaglio) per far
 * vedere quanto si sta disegnando.
 */
export function applyRemaster({ retro = null, scene = null, cheats = null, on = true } = {}) {
  const value = on === true;
  if (cheats && typeof cheats === 'object') cheats.remaster = value;
  const scaled = retro?.setRemaster?.(value) === true;
  const materials = setSmoothShading(scene, value);
  const surface = retro?.surface ? { width: retro.surface.width, height: retro.surface.height } : null;
  const drawn = retro?.size ? { width: retro.size.width, height: retro.size.height } : null;
  return { on: value, scaled, materials, surface, drawn };
}
