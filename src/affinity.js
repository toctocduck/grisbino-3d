// Affinità fra amici e tipi di nemico.
//
// Ogni amico ha una natura, e ogni natura è forte contro due o tre tipi di
// nemico: la speziale contro i coccodrilli, il detective contro i colleghi
// detective, la tecnologia contro i droni. La natura non sostituisce la
// debolezza dei nemici (slap o turbo): la raddoppia. Il moltiplicatore è
// intero perché i cuori dei nemici sono interi: 2 significa due punti di danno
// per colpo, quindi un boss da sette cuori cade in quattro colpi invece di
// sette.
//
// Il modulo è puro: nessun accesso al DOM, a three.js o al progresso. main.js
// chiede solo il moltiplicatore e l'etichetta da mostrare.

/** Nomi leggibili dei tipi di nemico usati in src/levels.js. */
export const ENEMY_KIND_LABELS = {
  guard: 'guardie',
  bigot: 'bigotti',
  coyote: 'coyote',
  cultist: 'cultisti',
  drone: 'droni',
  croc: 'coccodrilli',
  magic: 'creature magiche',
  mantis: 'mantidi',
  magnate: 'magnati',
  cat: 'gatti',
  tree: 'alberi',
  rapajoe: 'rapajoe',
  spider: 'ragni',
  sindaca: 'sindache',
  principal: 'presidi',
  detective: 'detective',
};

/**
 * Nature e relativi bersagli. L'ordine dei tipi non conta: l'affinità è un
 * insieme, non una classifica.
 */
export const NATURES = {
  tecnologia: { label: 'Tecnologia', kinds: ['drone', 'cultist'] },
  musica: { label: 'Musica', kinds: ['magic', 'mantis'] },
  guardia: { label: 'Guardia', kinds: ['guard', 'bigot'] },
  bosco: { label: 'Bosco', kinds: ['tree', 'rapajoe'] },
  acqua: { label: 'Acqua', kinds: ['croc', 'spider'] },
  caccia: { label: 'Caccia', kinds: ['rapajoe', 'coyote'] },
  sogno: { label: 'Sogno', kinds: ['magic', 'cat'] },
  politica: { label: 'Politica', kinds: ['sindaca', 'principal', 'magnate'] },
  indagine: { label: 'Indagine', kinds: ['detective', 'sindaca'] },
  forza: { label: 'Forza', kinds: ['guard', 'principal'] },
};

/** Natura di ogni amico della raccolta (src/levels.js, CHARACTERS). */
export const FRIEND_NATURES = {
  Alex: 'tecnologia',
  Joe: 'musica',
  Tom: 'guardia',
  Ciriaco: 'sogno',
  Luca: 'bosco',
  'Frate Ivan': 'guardia',
  'Brisé': 'caccia',
  Didino: 'bosco',
  'ChatGippitì': 'tecnologia',
  Paolone: 'caccia',
  Giorgio: 'politica',
  Gian: 'politica',
  'Marie Antoine': 'tecnologia',
  Balthazar: 'sogno',
  Susina: 'musica',
  Jacopo: 'bosco',
  Alexa: 'bosco',
  Matteo: 'forza',
  Sbobburza: 'bosco',
  Arlecchino: 'forza',
  Sandrone: 'forza',
  Stefano: 'indagine',
  Elena: 'indagine',
  Bepi: 'acqua',
  Pierre: 'sogno',
  'Padre Picchio': 'forza',
  Eustachio: 'acqua',
  Rosa: 'sogno',
  Lucinda: 'sogno',
  Povia: 'musica',
  // Gioppino difende i piccoli e gli oppressi a colpi di bastone: sta con le
  // guardie, non con chi le subisce.
  Gioppino: 'guardia',
};

/** Moltiplicatore quando la natura dell'amico è forte contro il tipo. */
export const AFFINITY_MULTIPLIER = 2;

/** @returns {string|null} chiave della natura, oppure null per Grisbino e gli sconosciuti. */
export function natureOf(friendName) {
  const nature = FRIEND_NATURES[friendName];
  return Object.prototype.hasOwnProperty.call(NATURES, nature) ? nature : null;
}

/** Tipi di nemico contro cui l'amico è forte. */
export function strongKinds(friendName) {
  const nature = natureOf(friendName);
  return nature ? [...NATURES[nature].kinds] : [];
}

/** Etichetta breve della natura, «Natura non registrata» per gli sconosciuti. */
export function natureLabel(friendName) {
  const nature = natureOf(friendName);
  return nature ? NATURES[nature].label : 'Natura non registrata';
}

/**
 * Affinità completa: serve alla scheda dell'amico e al messaggio in campo.
 * @returns {{nature:string|null, label:string, strong:boolean, multiplier:number, against:string[], againstLabels:string[]}}
 */
export function affinityFor(friendName, enemyKind = '') {
  const nature = natureOf(friendName);
  const kinds = nature ? NATURES[nature].kinds : [];
  const strong = kinds.includes(enemyKind);
  return {
    nature,
    label: nature ? NATURES[nature].label : 'Natura non registrata',
    strong,
    multiplier: strong ? AFFINITY_MULTIPLIER : 1,
    against: [...kinds],
    againstLabels: kinds.map((kind) => ENEMY_KIND_LABELS[kind] || kind),
  };
}

/** Solo il moltiplicatore: il caso che serve a ogni colpo. */
export function affinityMultiplier(friendName, enemyKind) {
  return affinityFor(friendName, enemyKind).multiplier;
}

/** «Tecnologia: forte contro droni e cultisti», con la congiunzione giusta. */
export function natureSummary(friendName) {
  const nature = natureOf(friendName);
  if (!nature) return 'Natura non registrata.';
  const labels = NATURES[nature].kinds.map((kind) => ENEMY_KIND_LABELS[kind] || kind);
  const list = labels.length <= 1 ? labels.join('') : `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`;
  return `${NATURES[nature].label}: forte contro ${list}.`;
}

/**
 * Compagni più adatti a un tipo di nemico, senza duplicati e nell'ordine dato.
 * Serve alla selezione della squadra nelle ondate: chi è forte contro il tipo
 * della prossima ondata va in cima.
 */
export function counterPicks(names, enemyKind, limit = 4) {
  const list = Array.isArray(names) ? names.filter((name) => typeof name === 'string') : [];
  const unique = [...new Set(list)];
  const max = Math.max(0, Math.floor(Number(limit) || 0));
  const strong = unique.filter((name) => affinityMultiplier(name, enemyKind) > 1);
  const rest = unique.filter((name) => affinityMultiplier(name, enemyKind) === 1);
  return [...strong, ...rest].slice(0, max);
}
