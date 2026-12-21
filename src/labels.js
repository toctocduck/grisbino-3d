import * as THREE from 'three';

/** Tessera del cartellino: 4:1, così nome e barra restano leggibili anche da lontano. */
export const PLATE_WIDTH = 256;
export const PLATE_HEIGHT = 64;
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

/** Nome accorciato per il cartellino; i nomi lunghi non sfondano la tessera. */
export function plateName(name, max = 16) {
  const text = String(name ?? '').trim();
  if (!text) return '???';
  return text.length > max ? `${text.slice(0, Math.max(1, max - 1))}…` : text;
}

/** Chiave usata per ridisegnare la tessera solo quando cambia qualcosa. */
export function plateKey(state = {}) {
  const hp = state.hp == null ? '' : `${state.hp}/${state.hpMax}`;
  return `${plateName(state.name)}|${hp}|${state.note || ''}|${state.tone || ''}`;
}

/** Il cartellino è visibile solo se il personaggio è vivo e non troppo lontano. */
export function plateVisible({ dead = false, active = true, distance = 0, maxDistance = PLATE_MAX_DISTANCE } = {}) {
  return active && !dead && distance <= maxDistance;
}

export function drawPlate(context, state) {
  const { name, hp, hpMax, note, tone } = state;
  context.clearRect(0, 0, PLATE_WIDTH, PLATE_HEIGHT);
  context.fillStyle = tone === 'boss' ? 'rgba(60, 12, 12, 0.78)' : 'rgba(24, 16, 24, 0.66)';
  context.fillRect(2, 2, PLATE_WIDTH - 4, PLATE_HEIGHT - 4);
  context.strokeStyle = '#181018';
  context.lineWidth = 4;
  context.strokeRect(2, 2, PLATE_WIDTH - 4, PLATE_HEIGHT - 4);
  context.strokeStyle = tone === 'boss' ? '#ff6868' : '#9ad4ff';
  context.lineWidth = 2;
  context.strokeRect(5, 5, PLATE_WIDTH - 10, PLATE_HEIGHT - 10);

  context.font = '700 22px "Silkscreen", "Courier New", monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const label = plateName(name);
  context.lineWidth = 6;
  context.strokeStyle = '#181018';
  context.strokeText(label, PLATE_WIDTH / 2, hp == null ? PLATE_HEIGHT / 2 + 4 : 24);
  context.fillStyle = tone === 'boss' ? '#ffb0b0' : '#fff8dc';
  context.fillText(label, PLATE_WIDTH / 2, hp == null ? PLATE_HEIGHT / 2 + 4 : 24);

  if (note) {
    context.font = '700 15px "Silkscreen", "Courier New", monospace';
    context.lineWidth = 5;
    context.strokeStyle = '#181018';
    context.strokeText(note, PLATE_WIDTH / 2, hp == null ? PLATE_HEIGHT - 14 : 44);
    context.fillStyle = '#ffd23a';
    context.fillText(note, PLATE_WIDTH / 2, hp == null ? PLATE_HEIGHT - 14 : 44);
  }

  if (hp != null) {
    const ratio = hpRatio(hp, hpMax);
    const x = 24, y = 42, width = PLATE_WIDTH - 48, height = 12;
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
    const canvas = options.canvas || createCanvas(PLATE_WIDTH * PLATE_SUPERSAMPLE, PLATE_HEIGHT * PLATE_SUPERSAMPLE);
    this.canvas = canvas;
    this.context = canvas?.getContext?.('2d') || null;
    // Il disegno resta in coordinate logiche 256×64: a ingrandire ci pensa il
    // contesto, così le lettere hanno il doppio dei texel.
    this.context?.scale?.(PLATE_SUPERSAMPLE, PLATE_SUPERSAMPLE);
    this.texture = canvas ? new THREE.CanvasTexture(canvas) : null;
    if (this.texture) {
      this.texture.magFilter = THREE.NearestFilter;
      // Da vicino il pixel resta netto; da lontano il filtro con mipmap evita
      // che il campionamento salti intere colonne di lettere. I nomi degli
      // shader di three cambiano, quindi il ripiego tiene il gioco acceso
      // anche con un renderer che non li espone.
      this.texture.minFilter = THREE.LinearMipmapLinearFilter ?? THREE.LinearFilter ?? THREE.NearestFilter;
      this.texture.generateMipmaps = true;
      this.texture.colorSpace = THREE.SRGBColorSpace;
    }
    this.material = new THREE.SpriteMaterial({
      map: this.texture, transparent: true, depthTest: false, depthWrite: false,
      toneMapped: false, sizeAttenuation: true,
    });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.scale.set(PLATE_SCALE.x, PLATE_SCALE.y, 1);
    this.sprite.renderOrder = 12;
    this.sprite.frustumCulled = false;
    this.key = null;
  }

  /** Aggiorna il contenuto; `hp` null significa nessuna barra (amici in gabbia). */
  set(state) {
    const key = plateKey(state);
    if (key === this.key) return false;
    this.key = key;
    if (this.context) drawPlate(this.context, state);
    if (this.texture) this.texture.needsUpdate = true;
    return true;
  }

  dispose() {
    this.sprite.parent?.remove?.(this.sprite);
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

  update(camera, active = true) {
    this.active = active;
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
        distance, maxDistance: entry.maxDistance ?? PLATE_MAX_DISTANCE,
      });
      entry.plate.sprite.visible = visible;
      if (!visible) continue;
      entry.plate.sprite.position.set(position.x, position.y + (entry.offset ?? 2.1), position.z);
      entry.plate.set({
        name: state.name ?? entry.name ?? '???',
        hp: state.hp ?? null, hpMax: state.hpMax ?? null,
        note: state.note ?? null, tone: state.tone ?? entry.tone ?? 'hero',
      });
    }
  }
}
