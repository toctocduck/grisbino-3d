// Armi personali degli amici giocabili. Quando un amico prende il posto di
// Grisbino conserva la sua caratteristica: Luca porta il badile, Joe il flauto,
// Tom il timpano. Ogni arma sostituisce il Colpo di basso con la stessa
// debolezza "slap" dei nemici, ma cambia nome, suono, colore, gittata, apertura
// del colpo e tempo di recupero, così il cambio avatar si sente davvero.
//
// Regole comuni: l'arma colpisce nemici, casse e gabbie, come il Colpo di basso,
// e non consuma munizioni. `halfAngle` è la metà dell'apertura in radianti:
// Math.PI significa colpo a 360°. `height` è la tolleranza verticale in unità.

const RAD = Math.PI;

const make = (id, owner, name, verb, options) => Object.freeze({
  id, owner, name, verb,
  instrument: options.instrument || null,
  sfx: options.sfx || 'punch',
  color: options.color ?? 0xffd23a,
  range: options.range ?? 3.2,
  halfAngle: options.halfAngle ?? 1.0,
  height: options.height ?? 2.2,
  cooldown: options.cooldown ?? 0.8,
  prop: options.prop || 'orb',
  full: (options.halfAngle ?? 1.0) >= RAD,
});

/** Il Colpo di basso di Grisbino: onda sonora ravvicinata a 360°. */
export const BASS_WEAPON = make('bass', 'Grisbino', 'Colpo di basso', 'colpo di basso', {
  instrument: 'basso', sfx: 'slap', color: 0xffd23a, range: 3.4, halfAngle: RAD, cooldown: 0.7, prop: 'bass',
});

/** Arma di riserva per un nome non previsto: non deve mai lasciare il giocatore disarmato. */
export const GENERIC_WEAPON = make('generic', 'Amico', 'Colpo di banda', 'colpo di banda', {
  sfx: 'punch', color: 0xffe14a, range: 3.2, halfAngle: 1.2, cooldown: 0.8, prop: 'orb',
});

export const WEAPONS = Object.freeze({
  alex: make('alex', 'Alex', 'Power chord', 'power chord', {
    instrument: 'chitarra elettrica', sfx: 'guitar', color: 0xc0392b, range: 3.6, halfAngle: 0.9, cooldown: 0.75, prop: 'guitar',
  }),
  joe: make('joe', 'Joe', 'Cacofonia', 'cacofonia', {
    instrument: 'flauto dolce', sfx: 'flute', color: 0xffd83a, range: 3.0, halfAngle: RAD, cooldown: 0.55, prop: 'flute',
  }),
  tom: make('tom', 'Tom', 'Colpo di timpano', 'colpo di timpano', {
    instrument: 'percussioni', sfx: 'drum', color: 0xc8ccd6, range: 2.9, halfAngle: 0.7, cooldown: 0.95, prop: 'drum',
  }),
  ciriaco: make('ciriaco', 'Ciriaco', 'Accordo greve', 'accordo greve', {
    instrument: 'pianoforte', sfx: 'piano', color: 0x9ad48a, range: 4.2, halfAngle: 1.0, cooldown: 1.15, prop: 'keys',
  }),
  luca: make('luca', 'Luca', 'Badilata', 'badilata', {
    instrument: 'badile', sfx: 'shovel', color: 0x9aa0a8, range: 3.8, halfAngle: 1.0, cooldown: 0.85, prop: 'shovel',
  }),
  ivan: make('ivan', 'Frate Ivan', 'Campana del vespro', 'campanata', {
    instrument: 'voce e campane', sfx: 'bell', color: 0xffd76a, range: 2.7, halfAngle: 1.2, cooldown: 0.6, prop: 'bell',
  }),
  brise: make('brise', 'Brisé', 'Guantata', 'guantata', {
    instrument: 'guanti', sfx: 'punch', color: 0x6a6a7a, range: 3.2, halfAngle: RAD, cooldown: 1.0, prop: 'orb',
  }),
  didino: make('didino', 'Didino', 'Testata di rapa', 'testata', {
    instrument: 'nessuno, e lo ricorda', sfx: 'punch', color: 0xe6d6f2, range: 2.5, halfAngle: 0.65, cooldown: 0.5, prop: 'orb',
  }),
  chat: make('chat', 'ChatGippitì', 'Glitch del prompt', 'glitch', {
    instrument: 'sequencer e voce sintetica', sfx: 'glitch', color: 0x44ffd6, range: 3.2, halfAngle: 1.3, cooldown: 0.7, prop: 'cube',
  }),
  paolone: make('paolone', 'Paolone', 'Padellata di sbobbapizza', 'padellata', {
    instrument: 'forno e basso di riserva', sfx: 'sizzle', color: 0xd9a21e, range: 3.0, halfAngle: 0.9, cooldown: 0.75, prop: 'pan',
  }),
  giorgio: make('giorgio', 'Giorgio', 'Clavicembalata', 'clavicembalata', {
    instrument: 'clavicembalo', sfx: 'harpsichord', color: 0x8a6ab8, range: 3.5, halfAngle: 1.1, cooldown: 0.9, prop: 'keys',
  }),
  gian: make('gian', 'Gian', 'Contrabbassata', 'contrabbassata', {
    instrument: 'contrabbasso', sfx: 'deepbass', color: 0xe8e0d8, range: 4.0, halfAngle: 0.8, cooldown: 1.0, prop: 'bass',
  }),
  marie: make('marie', 'Marie Antoine', 'Razzo pupazzo', 'razzo', {
    instrument: 'tastiere e razzo pupazzo', sfx: 'rocket', color: 0xff6ad5, range: 3.6, halfAngle: 1.1, cooldown: 0.9, prop: 'rocket',
  }),
  balthazar: make('balthazar', 'Balthazar', 'Accordo d’organo', 'accordo d’organo', {
    instrument: 'organo a canne', sfx: 'organ', color: 0x3a8a5a, range: 3.4, halfAngle: RAD, cooldown: 1.05, prop: 'staff',
  }),
  susina: make('susina', 'Susina', 'Trillo sopra tutti', 'trillo', {
    instrument: 'canarino solista', sfx: 'whistle', color: 0xffd84a, range: 2.9, halfAngle: RAD, cooldown: 0.6, prop: 'mic',
  }),
  jacopo: make('jacopo', 'Jacopo', 'Rami e radici', 'ramata', {
    instrument: 'flauto di corteccia', sfx: 'roots', color: 0x7a5a32, range: 3.1, halfAngle: 1.5, cooldown: 0.9, prop: 'staff',
  }),
  alexa: make('alexa', 'Alexa', 'Arpeggio di foglie', 'arpeggio', {
    instrument: 'arpa di foglie', sfx: 'harp', color: 0x6aa84a, range: 3.6, halfAngle: 1.0, cooldown: 0.7, prop: 'bow',
  }),
  povia: make('povia', 'Povia', 'Ritornello', 'ritornello', {
    instrument: 'chitarra acustica', sfx: 'ballad', color: 0xd9a43a, range: 4.0, halfAngle: 1.35, cooldown: 0.9, prop: 'guitar',
  }),
  matteo: make('matteo', 'Matteo', 'Clacson intonato', 'clacson', {
    instrument: 'clacson intonato', sfx: 'horn', color: 0xd23a3a, range: 3.4, halfAngle: 0.6, cooldown: 0.8, prop: 'horn',
  }),
  sbobburza: make('sbobburza', 'Sbobburza', 'Fisarmonica chimica', 'fisarmonicata', {
    instrument: 'fisarmonica', sfx: 'squeeze', color: 0x9a5ab8, range: 3.1, halfAngle: 1.3, cooldown: 0.85, prop: 'accordion',
  }),
  arlecchino: make('arlecchino', 'Arlecchino', 'Ganascia', 'ganascia', {
    instrument: 'tromba', sfx: 'trumpet', color: 0xd23a8a, range: 2.9, halfAngle: 0.7, cooldown: 0.55, prop: 'trumpet',
  }),
  sandrone: make('sandrone', 'Sandrone', 'Sedia volante', 'sedia', {
    instrument: 'sega e martello', sfx: 'wood', color: 0xb87a4a, range: 3.8, halfAngle: 0.9, cooldown: 1.0, prop: 'chair',
  }),
  stefano: make('stefano', 'Stefano', 'Armonica da ufficio', 'armonicata', {
    instrument: 'armonica da ufficio', sfx: 'harmonica', color: 0x8a6a4a, range: 3.3, halfAngle: RAD, cooldown: 0.8, prop: 'harmonica',
  }),
  elena: make('elena', 'Elena', 'Colpo d’archetto', 'archettata', {
    instrument: 'violino', sfx: 'violin', color: 0xc85a7a, range: 4.2, halfAngle: 0.5, cooldown: 0.75, prop: 'violin',
  }),
  bepi: make('bepi', 'Bepi', 'Mandolino in strada', 'mandolinata', {
    instrument: 'mandolino', sfx: 'mandolin', color: 0x4a8ab8, range: 3.5, halfAngle: 0.9, cooldown: 0.7, prop: 'guitar',
  }),
  pierre: make('pierre', 'Pierre', 'Numero di sparizione', 'sparizione', {
    instrument: 'organetto da Luna Park', sfx: 'organ', color: 0xe8e0d8, range: 3.3, halfAngle: RAD, cooldown: 1.0, prop: 'accordion',
  }),
  picchio: make('picchio', 'Padre Picchio', 'Beccata', 'beccata', {
    instrument: 'tamburo del monastero', sfx: 'drum', color: 0x6a4a2a, range: 2.8, halfAngle: 0.6, cooldown: 0.6, prop: 'beak',
  }),
  eustachio: make('eustachio', 'Eustachio', 'Fisarmonica di bordo', 'fisarmonicata', {
    instrument: 'fisarmonica di bordo', sfx: 'squeeze', color: 0x3a6a9a, range: 3.2, halfAngle: 1.2, cooldown: 0.9, prop: 'accordion',
  }),
  rosa: make('rosa', 'Rosa', 'Scampanellata', 'scampanellata', {
    instrument: 'campanelli', sfx: 'bell', color: 0xe8a0b8, range: 3.2, halfAngle: RAD, cooldown: 0.65, prop: 'bell',
  }),
  lucinda: make('lucinda', 'Lucinda', 'Voce di gala', 'gorgheggio', {
    instrument: 'nessuno: canta', sfx: 'whistle', color: 0xffd8e8, range: 3.4, halfAngle: RAD, cooldown: 0.85, prop: 'mic',
  }),
  // La maschera non suona e non canta: mena. Colpo corto, stretto e veloce,
  // perché il bastone serve a farsi intendere da vicino, non a sparare aria.
  gioppino: make('gioppino', 'Gioppino', 'Bastonata', 'bastonata', {
    instrument: 'bastone di nocciolo', sfx: 'wood', color: 0x2f7a4a, range: 2.6, halfAngle: 0.5, cooldown: 0.5, prop: 'stick',
  }),
});

const fold = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

const BY_OWNER = (() => {
  const index = new Map();
  for (const weapon of Object.values(WEAPONS)) index.set(fold(weapon.owner), weapon);
  return index;
})();

/**
 * Arma personale di un amico. Nome sconosciuto o assente: arma generica, mai
 * `null`, così il giocatore non resta senza attacco.
 * @param {string|null} name nome del personaggio in campo
 */
export function weaponFor(name) {
  if (!name) return BASS_WEAPON;
  const found = BY_OWNER.get(fold(name));
  if (found) return found;
  return fold(name) === 'grisbino' ? BASS_WEAPON : GENERIC_WEAPON;
}

/** Nomi degli amici con un'arma dedicata, in ordine alfabetico. */
export function weaponOwners() {
  return Object.values(WEAPONS).map((weapon) => weapon.owner).sort((a, b) => a.localeCompare(b, 'it'));
}

const angle = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(RAD, number));
};

/**
 * Vero se il bersaglio cade nel colpo. `halfAngle` è la metà dell'apertura
 * rispetto alla direzione di sguardo; Math.PI accetta tutto il cerchio.
 * `overrides` permette di allargare la gittata per i boss.
 */
export function withinWeapon(weapon, origin, facing, target, overrides = {}) {
  if (!weapon || !origin || !target) return false;
  const range = Math.max(0, Number(overrides.range ?? weapon.range) || 0);
  const height = Math.max(0, Number(overrides.height ?? weapon.height) || 0);
  const dx = Number(target.x) - Number(origin.x), dz = Number(target.z) - Number(origin.z);
  const dy = Number(target.y) - Number(origin.y);
  if (![dx, dz, dy].every(Number.isFinite)) return false;
  if (Math.abs(dy) > height) return false;
  const distance = Math.hypot(dx, dz);
  if (distance > range) return false;
  if (distance < 0.0001) return true;
  const halfAngle = angle(weapon.halfAngle);
  if (halfAngle >= RAD) return true;
  const yaw = Number(facing) || 0;
  const dot = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / distance;
  return dot >= Math.cos(halfAngle) - 1e-9;
}

/** Apertura in gradi, utile per HUD e testi. */
export function weaponArc(weapon) {
  if (!weapon) return 0;
  return Math.round(angle(weapon.halfAngle) * 2 * 180 / RAD);
}
