import * as THREE from 'three';

/** Tessera del cartellino: 4:1, così nome e barra restano leggibili anche da lontano. */
export const PLATE_WIDTH = 256;
export const PLATE_HEIGHT = 64;
/**
 * Tetto della larghezza. I nomi dei nemici arrivano a 33 caratteri ("Il
 * Campione delle Quattro Ganasce") e con una tessera fissa il testo sfondava il
 * bordo del canvas: le lettere esterne venivano tagliate di netto. La tessera si
 * allarga quanto serve fino a questo tetto, poi il nome rimpicciolisce, e solo
 * alla fine viene accorciato.
 */
export const PLATE_MAX_WIDTH = 448;
/** Margine orizzontale fra testo e cornice, per lato. */
export const PLATE_PAD = 22;
/** Lunghezza oltre la quale il nome viene comunque accorciato con i puntini. */
export const PLATE_NAME_MAX = 44;
export const PLATE_FONT = 22;
/** Sotto questa misura il nome non scende: meglio accorciarlo che non leggerlo. */
export const PLATE_MIN_FONT = 16;
export const PLATE_NOTE_FONT = 15;
export const PLATE_FONT_FAMILY = '"Silkscreen", "Courier New", monospace';
/** Margine di sicurezza sulla misura del testo: il font può non essere ancora caricato. */
export const PLATE_TEXT_MARGIN = 1.06;
/**
 * La tessera viene disegnata a doppia risoluzione e poi campionata dal filtro
 * della texture: il nome resta leggibile quando il cartellino è lontano,
 * invece di ridursi a colonne di quadretti.
 */
export const PLATE_SUPERSAMPLE = 2;
export const PLATE_SCALE = { x: 3, y: 0.75 };
export const PLATE_MAX_DISTANCE = 34;

/** Rapporto vita/massimo, sempre fra 0 e 1 (un hpMassimo assente vale 1). */
export function hpRatio(hp, hpMax) {
  const max = Number(hpMax);
  const value = Number(hp);
  if (!Number.isFinite(max) || max <= 0 || !Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0, value / max));
}

/** Colore della barra: verde pieno, giallo a metà, rosso quando è agli sgoccioli. */
export function hpColor(ratio) {
  const value = Math.min(1, Math.max(0, Number(ratio) || 0));
  if (value > 0.66) return '#4ac85a';
  if (value > 0.33) return '#e8c23a';
  return '#d83a3a';
}

/**
 * Nome del cartellino. Il limite è largo apposta: i nomi veri del gioco stanno
 * tutti dentro, e la tessera si adatta a loro invece di tagliarli. Il taglio con
 * i puntini resta solo per un nome assurdamente lungo o per un dato sporco.
 */
export function plateName(name, max = PLATE_NAME_MAX) {
  const text = String(name ?? '').trim();
  if (!text) return '???';
  return text.length > max ? `${text.slice(0, Math.max(1, max - 1))}…` : text;
}

/**
 * Chiave usata per ridisegnare la tessera solo quando cambia qualcosa. Il nome
 * c'è o non c'è, quindi `names` entra nella chiave: la tessera senza testo e
 * quella con il testo sono due disegni diversi, non lo stesso con una riga
 * saltata, e senza questo pezzo la seconda non verrebbe ridisegnata.
 */
export function plateKey(state = {}) {
  const hp = state.hp == null ? '' : `${state.hp}/${state.hpMax}`;
  const names = state.names === false ? 'anon' : 'nome';
  return `${names}|${plateName(state.name)}|${hp}|${state.note || ''}|${state.tone || ''}`;
}

/** Il cartellino è visibile solo se il personaggio è vivo e non troppo lontano. */
export function plateVisible({ dead = false, active = true, distance = 0, maxDistance = PLATE_MAX_DISTANCE } = {}) {
  return active && !dead && distance <= maxDistance;
}

/**
 * Larghezza logica che serve a un testo, senza scendere sotto la tessera base e
 * senza sfondare il tetto. Zero o dati sporchi valgono la tessera base.
 */
export function plateWidthFor(textWidth, options = {}) {
  const { max = PLATE_MAX_WIDTH, min = PLATE_WIDTH, pad = PLATE_PAD } = options;
  const width = Number(textWidth);
  if (!Number.isFinite(width) || width <= 0) return min;
  return Math.min(max, Math.max(min, Math.ceil(width + pad * 2)));
}

/** La tessera più larga resta alta uguale: la scala dello sprite segue la larghezza. */
export function plateScaleFor(width = PLATE_WIDTH) {
  const value = Number(width);
  const safe = Number.isFinite(value) && value > 0 ? value : PLATE_WIDTH;
  return { x: PLATE_SCALE.x * (safe / PLATE_WIDTH), y: PLATE_SCALE.y };
}

/**
 * Dimensione del nome che sta dentro la tessera. Se anche alla larghezza massima
 * il testo non entra, si scende un pixel alla volta fino a `min`; oltre quello
 * subentra l'accorciamento. `measure(size)` deve restituire la larghezza in pixel
 * del testo a quella dimensione.
 */
export function plateFontSize(measure, text, width = PLATE_WIDTH, options = {}) {
  const { size = PLATE_FONT, min = PLATE_MIN_FONT, pad = PLATE_PAD } = options;
  if (typeof measure !== 'function' || !text) return size;
  const limit = Math.max(32, (Number(width) || PLATE_WIDTH) - pad * 2);
  let current = size;
  while (current > min && measure(current) > limit) current -= 1;
  return current;
}

/**
 * Larghezza che serve a nome e nota di uno stato, con il margine di sicurezza.
 * `measureText(testo, corpo)` è iniettata: nel gioco misura il contesto 2D, nei
 * test una funzione finta.
 */
export function plateWidthForText(measureText, state = {}) {
  const measure = typeof measureText === 'function' ? measureText : () => 0;
  const name = Number(measure(plateName(state.name), PLATE_FONT)) || 0;
  const note = Number(measure(state.note == null ? '' : String(state.note), PLATE_NOTE_FONT)) || 0;
  return plateWidthFor(Math.max(name, note) * PLATE_TEXT_MARGIN);
}

/** Altezza della barra vita, in pixel logici della tessera. */
export const PLATE_BAR_HEIGHT = 12;
/**
 * Larghezza della tessera senza nome. Non è la tessera base vuotata: quella è
 * quattro volte più larga che alta e sopra la testa diventerebbe un mattone.
 * Qui la barra resta 4:1 ma occupa meno schermo, che è il motivo per cui nella
 * vista dall'alto il testo sparisce.
 */
export const PLATE_COMPACT_WIDTH = 128;

/**
 * Barra vita della tessera. Estratta perché la usano due disposizioni: sotto il
 * nome (y 42) e al centro quando il nome non c'è.
 */
function drawPlateBar(context, hp, hpMax, y, plateWidth) {
  const ratio = hpRatio(hp, hpMax);
  // La tessera compatta ha meno margine: con 24 per lato la barra resterebbe
  // una scheggia in mezzo al vuoto.
  const x = plateWidth <= PLATE_COMPACT_WIDTH ? 16 : 24;
  const width = plateWidth - x * 2, height = PLATE_BAR_HEIGHT;
  context.fillStyle = '#181018';
  context.fillRect(x - 3, y - 3, width + 6, height + 6);
  context.fillStyle = '#3a2a2a';
  context.fillRect(x, y, width, height);
  context.fillStyle = hpColor(ratio);
  context.fillRect(x, y, Math.round(width * ratio), height);
  context.strokeStyle = '#fff8dc';
  context.lineWidth = 1;
  context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
}

export function drawPlate(context, state, width = null) {
  const { name, hp, hpMax, note, tone } = state;
  // Vista dall'alto: la tessera resta, il testo no. La barra vita è informazione
  // di gioco (chi è a terra si vede subito), il nome no: dall'alto i cartellini
  // coprono i personaggi e il centro dello schermo.
  const names = state.names !== false;
  // Il minimo dipende dalla variante: la tessera senza nome è più stretta della
  // base, e il limite a `PLATE_WIDTH` la riporterebbe al mattone da 256.
  const minWidth = names ? PLATE_WIDTH : PLATE_COMPACT_WIDTH;
  // `width` null vale la misura della variante: la tessera anonima non deve
  // nascere larga 256 e poi stringersi solo perché il chiamante lo dice.
  const plateWidth = Math.min(PLATE_MAX_WIDTH, Math.max(minWidth, Math.round(Number(width) || minWidth)));
  const center = plateWidth / 2;
  const family = PLATE_FONT_FAMILY;
  context.clearRect(0, 0, plateWidth, PLATE_HEIGHT);
  context.fillStyle = tone === 'boss' ? 'rgba(60, 12, 12, 0.78)' : 'rgba(24, 16, 24, 0.66)';
  context.fillRect(2, 2, plateWidth - 4, PLATE_HEIGHT - 4);
  context.strokeStyle = '#181018';
  context.lineWidth = 4;
  context.strokeRect(2, 2, plateWidth - 4, PLATE_HEIGHT - 4);
  context.strokeStyle = tone === 'boss' ? '#ff6868' : '#9ad4ff';
  context.lineWidth = 2;
  context.strokeRect(5, 5, plateWidth - 10, PLATE_HEIGHT - 10);

  const label = names ? plateName(name) : '';
  // La misura serve solo a scegliere il corpo del testo: senza un contesto
  // capace di measureText (test, rasterizzatori) resta il corpo nominale.
  if (!label) {
    // Senza nome la barra si centra nella tessera: lasciarla a 42 la farebbe
    // sembrare un cartellino col testo mancante invece di una barra.
    if (hp != null) drawPlateBar(context, hp, hpMax, (PLATE_HEIGHT - PLATE_BAR_HEIGHT) / 2, plateWidth);
    return;
  }
  const measureAt = typeof context.measureText === 'function'
    ? (size) => {
      context.font = `700 ${size}px ${family}`;
      return context.measureText(label).width;
    }
    : null;
  const size = plateFontSize(measureAt, label, plateWidth);
  context.font = `700 ${size}px ${family}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineWidth = 6;
  context.strokeStyle = '#181018';
  context.strokeText(label, center, hp == null ? PLATE_HEIGHT / 2 + 4 : 24);
  context.fillStyle = tone === 'boss' ? '#ffb0b0' : '#fff8dc';
  context.fillText(label, center, hp == null ? PLATE_HEIGHT / 2 + 4 : 24);

  if (note) {
    const text = String(note);
    context.font = `700 ${PLATE_NOTE_FONT}px ${family}`;
    context.lineWidth = 5;
    context.strokeStyle = '#181018';
    context.strokeText(text, center, hp == null ? PLATE_HEIGHT - 14 : 44);
    context.fillStyle = '#ffd23a';
    context.fillText(text, center, hp == null ? PLATE_HEIGHT - 14 : 44);
  }

  if (hp != null) drawPlateBar(context, hp, hpMax, 42, plateWidth);
}

function createCanvas(width, height) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  return canvas;
}

/** Tessera 3D: sprite con una texture ridisegnata solo quando lo stato cambia. */
export class Nameplate {
  constructor(options = {}) {
    // Un canvas passato dall'esterno non viene mai ridimensionato: chi lo impone
    // decide la larghezza, e il testo si adatta a quella.
    this.externalCanvas = options.canvas || null;
    this.width = PLATE_WIDTH;
    this.canvas = null;
    this.context = null;
    this.texture = null;
    this.material = null;
    this.sprite = null;
    this.key = null;
    this.build();
    this.material = new THREE.SpriteMaterial({
      map: this.texture, transparent: true, depthTest: false, depthWrite: false,
      toneMapped: false, sizeAttenuation: true,
    });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.renderOrder = 12;
    this.sprite.frustumCulled = false;
    this.applyScale();
  }

  /** Canvas, contesto e texture per la larghezza corrente. */
  build() {
    const canvas = this.externalCanvas
      || createCanvas(this.width * PLATE_SUPERSAMPLE, PLATE_HEIGHT * PLATE_SUPERSAMPLE);
    const context = canvas?.getContext?.('2d') || null;
    // Il disegno resta in coordinate logiche: a ingrandire ci pensa il contesto,
    // così le lettere hanno il doppio dei texel.
    context?.scale?.(PLATE_SUPERSAMPLE, PLATE_SUPERSAMPLE);
    this.canvas = canvas;
    this.context = context;
    const texture = canvas ? new THREE.CanvasTexture(canvas) : null;
    if (texture) {
      texture.magFilter = THREE.NearestFilter;
      // Da vicino il pixel resta netto; da lontano il filtro con mipmap evita
      // che il campionamento salti intere colonne di lettere. I nomi degli
      // shader di three cambiano, quindi il ripiego tiene il gioco acceso
      // anche con un renderer che non li espone.
      texture.minFilter = THREE.LinearMipmapLinearFilter ?? THREE.LinearFilter ?? THREE.NearestFilter;
      texture.generateMipmaps = true;
      texture.colorSpace = THREE.SRGBColorSpace;
    }
    if (this.texture && this.texture !== texture) {
      this.texture.dispose?.();
      if (this.material) {
        this.material.map = texture;
        this.material.needsUpdate = true;
      }
    }
    this.texture = texture;
  }

  /** Larghezza che serve al nome (e alla nota) a quella misura di carattere. */
  desiredWidth(state) {
    const context = this.context;
    if (!context || typeof context.measureText !== 'function') return PLATE_WIDTH;
    return plateWidthForText((text, size) => {
      context.font = `700 ${size}px ${PLATE_FONT_FAMILY}`;
      return context.measureText(text).width || 0;
    }, state);
  }

  /** Aggiorna il contenuto; `hp` null significa nessuna barra (amici in gabbia). */
  set(state) {
    const key = plateKey(state);
    if (key === this.key) return false;
    this.key = key;
    // Senza nome la tessera non deve allargarsi per un testo che non c'è: resta
    // la misura base, e la barra si centra.
    const desired = state.names === false ? PLATE_COMPACT_WIDTH : this.desiredWidth(state);
    const capped = this.externalCanvas
      ? Math.min(desired, Math.max(PLATE_WIDTH, Math.round((this.canvas?.width || PLATE_WIDTH * PLATE_SUPERSAMPLE) / PLATE_SUPERSAMPLE)))
      : desired;
    if (capped !== this.width) {
      this.width = capped;
      if (!this.externalCanvas) this.build();
      this.applyScale();
    }
    if (this.context) drawPlate(this.context, state, this.width);
    if (this.texture) this.texture.needsUpdate = true;
    return true;
  }

  applyScale() {
    const scale = plateScaleFor(this.width);
    this.sprite?.scale?.set?.(scale.x, scale.y, 1);
  }

  dispose() {
    this.sprite?.parent?.remove?.(this.sprite);
    this.texture?.dispose?.();
    this.material?.dispose?.();
  }
}

/**
 * Gestisce i cartellini di tutti i personaggi: nome sopra la testa e barra vita
 * per chi ha una vita. Ogni voce è una funzione, così segue i cambi di stato.
 */
export class Nameplates {
  constructor(options = {}) {
    this.scene = options.scene || null;
    this.createPlate = options.createPlate || (() => new Nameplate());
    this.entries = [];
    this.active = true;
  }

  track(entry) {
    if (!entry || typeof entry.position !== 'function') return null;
    const plate = this.createPlate(entry);
    this.scene?.add(plate.sprite);
    this.entries.push({ ...entry, plate });
    return plate;
  }

  clear() {
    for (const entry of this.entries) entry.plate.dispose?.();
    this.entries = [];
  }

  /**
   * @param {object} camera camera corrente, per la distanza massima
   * @param {boolean} [active] false nasconde tutti i cartellini (menu, pausa)
   * @param {{hideNames?: boolean, maxDistance?: number}} [options] `hideNames`
   *   lascia la barra vita e toglie il testo: è quello che serve alla vista
   *   dall'alto. `maxDistance` allarga la portata del cartellino: nelle viste
   *   ortografiche la telecamera sta decine di unità indietro, e con il limite
   *   normale i nomi sparirebbero tutti insieme.
   */
  update(camera, active = true, options = {}) {
    this.active = active;
    this.hideNames = options?.hideNames === true;
    const maxDistance = Number(options?.maxDistance) > 0 ? Number(options.maxDistance) : null;
    for (let index = this.entries.length - 1; index >= 0; index--) {
      const entry = this.entries[index];
      const position = entry.position();
      const state = entry.state?.() || {};
      // Nemici e boss eliminati portano via il cartellino: niente sprite fantasma.
      if (state.dead === true && entry.removeOnDeath) {
        entry.plate.dispose?.();
        this.entries.splice(index, 1);
        continue;
      }
      if (!position) { entry.plate.sprite.visible = false; continue; }
      const distance = camera?.position ? Math.hypot(
        camera.position.x - position.x, camera.position.y - position.y, camera.position.z - position.z,
      ) : 0;
      const visible = plateVisible({
        dead: state.dead === true, active,
        distance, maxDistance: maxDistance ?? entry.maxDistance ?? PLATE_MAX_DISTANCE,
      });
      entry.plate.sprite.visible = visible;
      if (!visible) continue;
      entry.plate.sprite.position.set(position.x, position.y + (entry.offset ?? 2.1), position.z);
      entry.plate.set({
        names: !this.hideNames,
        name: state.name ?? entry.name ?? '???',
        hp: state.hp ?? null, hpMax: state.hpMax ?? null,
        note: state.note ?? null, tone: state.tone ?? entry.tone ?? 'hero',
      });
    }
  }
}
