// Introduzione animata in stile versus: Grisbino, l'amico in gabbia e il boss
// si scambiano tre battute prima che il livello cominci.
// Qui vive solo quello che si può provare senza browser: i testi, la sequenza
// dei colpi di camera e il calcolo del tempo. La scena 3D resta in main.js,
// che usa i modelli già presenti nel livello.

/** Da dove guarda la camera, in ordine: amico, boss, Grisbino, poi il VS. */
export const VERSUS_SHOTS = ['friend', 'boss', 'hero', 'wide'];

const BOSS_LINES = {
  guard: {
    taunt: 'Fermo lì. Il cortile è chiuso per lavori, per ordine, per abitudine e per i miei comodi.',
    retort: 'Allora passo dal comodo tuo: quello davanti al mio stivale.',
  },
  bigot: {
    taunt: 'Il monastero è chiuso, il pranzo è vietato e la gioia è sospesa a tempo indeterminato.',
    retort: 'Riapro tutto in tre colpi, gioia compresa.',
  },
  coyote: {
    taunt: 'Nel deserto chi arriva secondo diventa un teschio con un cappello.',
    retort: 'Tolgo il cappello e resto primo.',
  },
  croc: {
    taunt: 'In questa vasca si entra solo col permesso. Il permesso si chiama denti.',
    retort: 'I miei sono più motivati dei tuoi.',
  },
  cultist: {
    taunt: 'Il segnale è perfetto. Tu sei l’unica interferenza rimasta sulla griglia.',
    retort: 'Stacco la spina e ti lascio in modalità aereo.',
  },
  magic: {
    taunt: 'Il bosco sogna da prima che tu sapessi camminare. Tu qui sei solo un rumore.',
    retort: 'Un rumore con gli stivali, e i rumori svegliano tutti.',
  },
  mantis: {
    taunt: 'Che begli stivali. Peccato che il sentiero sia mio, e anche il rossetto.',
    retort: 'Gli stivali restano ai piedi. Il rossetto te lo sistemo dopo.',
  },
  tree: {
    taunt: 'Ho radici in tre sogni e una fila di ricorsi. Non mi sradica nessuno.',
    retort: 'Non serve sradicarti. Basta tagliarti la corrente dei sogni.',
  },
  cat: {
    taunt: 'Guanti miei, rivincita mia. Stavolta ho anche il pubblico.',
    retort: 'Il pubblico è in gabbia, Brisé. Come te, tra un minuto.',
  },
  detective: {
    taunt: 'Ho pedinato mezzo quartiere per trovarti. Non rovinarmi il finale.',
    retort: 'Il finale lo decido io. Tu prendi appunti.',
  },
  spider: {
    taunt: 'La mia tela ha ottomila fili e nessuna uscita. Scegli con calma.',
    retort: 'Ho scelto: entro dalla parte che pizzica meno.',
  },
  rapajoe: {
    taunt: 'Sono l’isola, il segnale e il culto. Tu sei un abbonamento scaduto.',
    retort: 'Disdico con il calcio e ti restituisco il modem.',
  },
  drone: {
    taunt: 'Colonia a norma. Tu sei l’unico elemento fuori standard.',
    retort: 'Sono fuori standard da quando ho imparato a camminare.',
  },
  magnate: {
    taunt: 'Ho comprato la sabbia, il cielo e i tuoi stivali. La ricevuta è nel cassetto.',
    retort: 'La ricevuta la strappo io, la sabbia la calpesto.',
  },
  sindaca: {
    taunt: 'Ordine pubblico, megafono carico e zero voglia di ascoltare. Punto all’ordine del giorno: tu.',
    retort: 'Moizione respinta. Il consiglio comunale sono io e i miei stivali.',
  },
  principal: {
    taunt: 'Interrogazione a sorpresa, Grisbino. Materia: restare al proprio posto. Voto massimo: sei.',
    retort: 'Rispondo con il TURBO, preside. È l’unica materia in cui copio da me stesso.',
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

/** Durata di una battuta e del cartello VS, in secondi. */
export const LINE_SECONDS = 1.7;
export const VS_SECONDS = 1.1;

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
  const lines = BOSS_LINES[level.boss.kind] || FALLBACK_LINES;
  const values = { boss: bossName, friend: friendName };
  const friendLine = FRIEND_LINES[hashString(level.id) % FRIEND_LINES.length];
  const beats = [
    { who: 'friend', name: friendName, shot: 'friend', text: fill(friendLine, values), seconds: LINE_SECONDS },
    { who: 'boss', name: bossName, shot: 'boss', text: fill(lines.taunt, values), seconds: LINE_SECONDS },
    { who: 'grisbino', name: 'Grisbino', shot: 'hero', text: fill(lines.retort, values), seconds: LINE_SECONDS },
  ];
  return {
    id: level.id,
    name: level.name,
    bossName,
    friendName,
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
  };
  const spec = specs[shot] || specs.hero;
  const orbit = shot === 'wide' ? Math.max(0, Number(t) || 0) * 0.28 : 0;
  const dir = wrap(angle + spec.offset + orbit);
  return {
    position: { x: x + Math.sin(dir) * spec.distance, y: y + spec.height, z: z + Math.cos(dir) * spec.distance },
    look: { x, y: y + spec.lookY, z },
    distance: spec.distance,
  };
}

/**
 * Regia della scenetta: tempo, camera e riga a schermo, con `camera` e `ui`
 * passati dall'esterno. In main.js sono la camera vera e la UI vera; nei test
 * sono due oggetti finti, così si può provare la sequenza senza browser.
 */
export function createVersusRunner({ script, targets, camera, ui, onDone } = {}) {
  let time = 0;
  let closed = false;
  let frame = versusAt(script, 0);
  const runner = {
    get time() { return time; },
    get closed() { return closed; },
    get frame() { return frame; },
    update(dt) {
      if (closed || !script) return frame;
      time += Math.max(0, Number(dt) || 0);
      frame = versusAt(script, time);
      const target = (targets && (targets[frame.shot] || targets.hero)) || { pos: { x: 0, y: 0, z: 0 }, facing: 0 };
      const shot = shotCamera(frame.shot || 'wide', target.pos, target.facing, frame.elapsed);
      camera?.position?.set?.(shot.position.x, shot.position.y, shot.position.z);
      camera?.lookAt?.(shot.look.x, shot.look.y, shot.look.z);
      ui?.paintVersus?.(frame);
      if (frame.phase === 'done') runner.finish();
      return frame;
    },
    finish() {
      if (closed) return false;
      closed = true;
      onDone?.();
      return true;
    },
  };
  return runner;
}

/** Tipi di boss con battute scritte a mano: i test lo tengono allineato ai livelli. */
export const BOSS_KINDS = Object.keys(BOSS_LINES).sort();
export { FRIEND_LINES };
