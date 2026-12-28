// Gli accessori dei boss, uno per nome di pezzo, nessuna condizione sul boss.
//
// `src/boss-looks.js` dice chi porta che cosa; questo modulo sa solo costruire
// un pezzo e appoggiarlo sul corpo della creatura. La separazione serve perché
// la tabella è un dato leggibile e verificabile senza three.js, mentre qui
// dentro ci sono solo scatole, sfere e cilindri.
//
// Le ancore sono le stesse per tutti i pezzi, misurate sul corpo della creatura:
// una sfera di raggio 0,5 col centro a 0,5, quindi la cima a 1,0, la faccia a
// 0,62 e gli occhi a più o meno 0,17. Il punto delicato è la profondità: la
// superficie della sfera a una certa altezza vale sqrt(0,25 - (y - 0,5)^2), per
// cui un pannello piatto appoggiato a z 0,46 a mezz'aria finisce DENTRO il corpo
// e non si vede. Per questo i pannelli sul petto stanno a 0,50-0,52, gli occhiali
// a 0,47 e le fasce hanno il raggio della sezione a quell'altezza, non uno a
// caso. Se un accessorio sembra sparito, la colpa è di uno di questi numeri.
//
// Nessun pezzo è decorativo fine a se stesso: ognuno dice qualcosa del
// personaggio, e i pezzi più grandi (cappello da cowboy, panettone, guantoni)
// stanno in testa o ai lati, dove la sagoma si legge anche in controluce.

const HAT_Y = 1.02;
const FACE_Y = 0.62;
const FACE_Z = 0.47;
const CHEST_Z = 0.51;
const SIDE_X = 0.5;
const HAND_Y = 0.34;
const HAND_Z = 0.26;
// Il piede della creatura: le ciabatte stanno a livello del suolo, non a 0,1.
const BOTTOM_Y_FEET = 0.06;

/** Corpo e dettagli: `body` è il colore della creatura, `accent` quello dei segni. */
const tones = (look = {}) => ({
  body: Number.isFinite(Number(look.body)) ? Number(look.body) : 0x8a3a3a,
  accent: Number.isFinite(Number(look.accent)) ? Number(look.accent) : 0xd9b23a,
  dark: 0x1a1a1e,
  paper: 0xf4f0e8,
  metal: 0x9aa0a8,
});

/**
 * I costruttori. Ognuno riceve `a`, cioè gli attrezzi: `add` appende al gruppo
 * interno del boss (quello che oscilla), `sph`, `box`, `cyl`, `cone`, `torus`
 * sono i primitivi condivisi con il resto di models.js.
 */
export const BOSS_PART_BUILDERS = {
  antenna: (a) => {
    const { accent } = tones(a.look);
    a.add(a.cyl(0.022, 0.022, 0.6, 0xcccccc, 6), 0.12, 1.18, 0);
    a.add(a.sph(0.06, accent), 0.12, 1.5, 0);
  },
  apron: (a) => {
    const { paper } = tones(a.look);
    a.add(a.box(0.54, 0.64, 0.04, paper), 0, 0.4, CHEST_Z);
    for (const s of [-1, 1]) a.add(a.box(0.06, 0.34, 0.04, paper), s * 0.19, 0.78, CHEST_Z - 0.04);
  },
  bag: (a) => {
    const { paper, dark } = tones(a.look);
    const body = a.box(0.98, 0.64, 1.04, paper);    // copre la testa fino a metà corpo
    body.rotation.y = 0.06;                         // sacchetto messo storto
    a.add(body, 0, 0.8, 0.02);
    for (const s of [-1, 1]) a.add(a.box(0.14, 0.05, 0.04, dark), s * 0.14, FACE_Y + 0.04, 0.55);
    a.add(a.box(0.34, 0.16, 0.04, paper), 0, FACE_Y - 0.14, 0.55);  // piega della bocca
  },
  bandana: (a) => {
    const { accent } = tones(a.look);
    a.add(a.box(0.56, 0.18, 0.06, accent), 0, FACE_Y - 0.22, CHEST_Z);
    a.add(a.box(0.1, 0.12, 0.08, accent), 0.32, FACE_Y - 0.28, 0.34).rotation.z = 0.5;
  },
  belt: (a) => {
    const { accent, dark } = tones(a.look);
    a.add(a.cyl(0.44, 0.44, 0.12, dark, 14), 0, 0.2, 0);
    a.add(a.box(0.2, 0.16, 0.06, accent), 0, 0.2, 0.44);
  },
  beard: (a) => {
    a.add(a.box(0.38, 0.24, 0.1, 0x2a2018), 0, FACE_Y - 0.28, FACE_Z);
    a.add(a.box(0.18, 0.05, 0.06, 0x2a2018), 0, FACE_Y - 0.12, FACE_Z + 0.02);
  },
  bowtie: (a) => {
    a.add(a.box(0.1, 0.1, 0.05, 0x111114), -0.08, 0.32, 0.47);
    a.add(a.box(0.1, 0.1, 0.05, 0x111114), 0.08, 0.32, 0.47);
    a.add(a.box(0.06, 0.07, 0.06, 0x2a2a30), 0, 0.32, 0.48);
  },
  boxing: (a) => {
    for (const s of [-1, 1]) {
      a.add(a.sph(0.18, 0xd23a3a, 1, 1, 1.15), s * SIDE_X, HAND_Y, HAND_Z);
      a.add(a.cyl(0.12, 0.12, 0.09, 0xf4f0e8, 10), s * SIDE_X, HAND_Y + 0.18, HAND_Z);
    }
  },
  brace: (a) => {
    const { paper, metal } = tones(a.look);
    // Il collare deve stare FUORI dal collo: a 0,86 la sezione del corpo è 0,35.
    a.add(a.cyl(0.37, 0.39, 0.24, paper, 12), 0, 0.86, 0);
    a.add(a.cyl(0.42, 0.42, 0.06, metal, 12), 0, 0.96, 0);
  },
  branches: (a) => {
    const { accent } = tones(a.look);
    for (const s of [-1, 1]) {
      a.add(a.cyl(0.045, 0.055, 0.6, 0x6a4a2a, 6), s * 0.28, 1.06, 0).rotation.z = s * -0.5;
      a.add(a.sph(0.12, accent, 1, 0.7, 1), s * 0.45, 1.32, 0);
    }
    a.add(a.sph(0.1, accent, 1, 0.7, 1), 0, 1.28, 0.12);
  },
  cable: (a) => {
    const ring = a.torus(0.18, 0.035, 0x2a2a30);
    ring.rotation.x = Math.PI / 2;
    a.add(ring, 0.46, 0.5, 0.22);
    a.add(a.box(0.05, 0.4, 0.05, 0x2a2a30), 0.46, 0.26, 0.22);
    a.add(a.sph(0.05, a.look?.accent ?? 0x4aff6a), 0.46, 0.06, 0.22);
  },
  candle: (a) => {
    const { paper, accent } = tones(a.look);
    a.add(a.cyl(0.1, 0.12, 0.05, accent, 10), SIDE_X - 0.04, 0.26, HAND_Z);
    a.add(a.cyl(0.06, 0.07, 0.36, paper, 8), SIDE_X - 0.04, 0.46, HAND_Z);
    a.add(a.cone(0.05, 0.14, 0xffd34a, 6), SIDE_X - 0.04, 0.7, HAND_Z);
  },
  clipboard: (a) => {
    const { paper, metal } = tones(a.look);
    a.add(a.box(0.36, 0.46, 0.04, 0x8a5a2a), 0, 0.44, CHEST_Z);
    a.add(a.box(0.3, 0.36, 0.02, paper), 0, 0.42, CHEST_Z + 0.03);
    a.add(a.box(0.12, 0.05, 0.05, metal), 0, 0.65, CHEST_Z + 0.02);
  },
  clock: (a) => {
    const { paper, accent } = tones(a.look);
    const face = a.cyl(0.13, 0.13, 0.05, accent, 12);
    face.rotation.x = Math.PI / 2;
    a.add(face, 0.42, 0.5, 0.28);
    const dial = a.cyl(0.1, 0.1, 0.02, paper, 12);
    dial.rotation.x = Math.PI / 2;
    a.add(dial, 0.42, 0.5, 0.31);
    a.add(a.cyl(0.02, 0.02, 0.16, 0xdddddd, 6), 0.42, 0.66, 0.28);
  },
  contract: (a) => {
    const { paper } = tones(a.look);
    const sheet = a.box(0.3, 0.38, 0.03, paper);
    sheet.rotation.z = -0.18;
    a.add(sheet, 0.44, 0.44, 0.34);
    a.add(a.box(0.07, 0.07, 0.02, 0xd23a3a), 0.38, 0.32, 0.37).rotation.z = -0.18;
  },
  cowboyhat: (a) => {
    const { accent } = tones(a.look);
    a.add(a.cyl(0.62, 0.62, 0.05, 0x6a4a2a, 14), 0, HAT_Y, 0);
    a.add(a.cyl(0.26, 0.32, 0.3, 0x6a4a2a, 12), 0, HAT_Y + 0.17, 0);
    a.add(a.cyl(0.33, 0.33, 0.05, accent, 12), 0, HAT_Y + 0.06, 0);
  },
  crack: (a) => {
    const { dark } = tones(a.look);
    for (const [x, y, rz] of [[0.05, 0.56, 0.5], [-0.16, 0.44, -0.7], [0.2, 0.34, 1.1]]) {
      const seam = a.box(0.46, 0.045, 0.05, dark);
      seam.rotation.z = rz;
      a.add(seam, x, y, 0.49);
    }
  },
  crown: (a) => {
    const { accent } = tones(a.look);
    a.add(a.cyl(0.3, 0.3, 0.1, accent, 12), 0, HAT_Y + 0.08, 0);
    for (const [x, z] of [[-0.18, 0.1], [0, -0.2], [0.18, 0.1]]) a.add(a.cone(0.08, 0.2, accent, 4), x, HAT_Y + 0.22, z);
    a.add(a.sph(0.04, 0xd23a3a), 0, HAT_Y + 0.3, 0);
  },
  headband: (a) => {
    const { accent } = tones(a.look);
    // A 0,82 la sezione del corpo è 0,375: una fascia da 0,42 stringe senza sparire.
    a.add(a.cyl(0.42, 0.42, 0.09, accent, 14), 0, 0.82, 0);
    a.add(a.box(0.14, 0.14, 0.06, accent), 0.3, 0.74, 0.32).rotation.z = 0.6;
  },
  headset: (a) => {
    const { accent } = tones(a.look);
    for (const s of [-1, 1]) a.add(a.sph(0.12, 0x2a2a30), s * 0.44, 0.74, 0.04);
    a.add(a.cyl(0.02, 0.02, 0.34, 0x2a2a30, 5), 0.34, 0.6, 0.32).rotation.z = 0.5;
    a.add(a.sph(0.05, accent), 0.44, 0.5, 0.38);
  },
  icecream: (a) => {
    const { accent } = tones(a.look);
    a.add(a.cone(0.1, 0.3, 0xd9a24a, 7), SIDE_X - 0.06, 0.24, HAND_Z + 0.06).rotation.x = Math.PI;
    a.add(a.sph(0.11, 0xffe08a), SIDE_X - 0.06, 0.42, HAND_Z + 0.06);
    a.add(a.sph(0.08, accent), SIDE_X - 0.06, 0.53, HAND_Z + 0.06);
  },
  jacket: (a) => {
    const { dark } = tones(a.look);
    a.add(a.box(0.64, 0.54, 0.06, dark), 0, 0.5, 0.52);
    for (const s of [-1, 1]) a.add(a.box(0.12, 0.42, 0.05, 0x2a2a32), s * 0.15, 0.52, 0.55).rotation.z = s * 0.18;
    for (const y of [0.4, 0.6]) a.add(a.sph(0.035, 0xd9b23a), 0.1, y, 0.56);
  },
  lantern: (a) => {
    const { accent } = tones(a.look);
    a.add(a.box(0.2, 0.26, 0.2, 0x3a3a42), SIDE_X - 0.02, 0.32, HAND_Z);
    a.add(a.sph(0.08, accent, 1, 1, 1, { transparent: true, opacity: 0.85 }), SIDE_X - 0.02, 0.32, HAND_Z + 0.11);
    a.add(a.box(0.04, 0.16, 0.04, 0x3a3a42), SIDE_X - 0.02, 0.5, HAND_Z);
  },
  laptop: (a) => {
    a.add(a.box(0.44, 0.04, 0.3, 0x9aa0a8), 0, 0.28, 0.38);
    const screen = a.box(0.42, 0.28, 0.03, 0x2a2a32);
    screen.rotation.x = -0.35;
    a.add(screen, 0, 0.44, 0.28);
    a.add(a.box(0.3, 0.02, 0.16, a.look?.accent ?? 0x4ad8d8), 0, 0.31, 0.38);
  },
  medal: (a) => {
    const { accent } = tones(a.look);
    a.add(a.box(0.16, 0.18, 0.03, 0xd23a3a), -0.18, 0.72, 0.48);
    const disc = a.cyl(0.1, 0.1, 0.03, accent, 12);
    disc.rotation.x = Math.PI / 2;
    a.add(disc, -0.18, 0.58, 0.5);
  },
  monocle: (a) => {
    const { accent } = tones(a.look);
    const ring = a.torus(0.12, 0.018, accent);
    a.add(ring, 0.17, FACE_Y, FACE_Z);
    a.add(a.box(0.012, 0.24, 0.012, accent), 0.31, FACE_Y - 0.14, FACE_Z - 0.02);
  },
  nightcap: (a) => {
    const { paper } = tones(a.look);
    const cap = a.cone(0.36, 0.52, a.look?.accent ?? 0xa88ad8, 8);
    cap.rotation.z = -0.28;
    a.add(cap, -0.05, HAT_Y + 0.2, 0);
    a.add(a.cyl(0.38, 0.4, 0.08, paper, 12), 0, HAT_Y + 0.02, 0);
    a.add(a.sph(0.09, paper), -0.3, HAT_Y + 0.36, 0);
  },
  panettone: (a) => {
    const { paper, accent } = tones(a.look);
    a.add(a.cyl(0.44, 0.52, 0.32, a.look?.body ?? 0xd9a24a, 12), 0, HAT_Y + 0.14, 0);
    a.add(a.cyl(0.42, 0.44, 0.07, paper, 12), 0, HAT_Y + 0.33, 0);
    for (const [x, z] of [[-0.16, 0.16], [0.18, 0.1], [0, -0.2], [0.06, 0.24]]) {
      a.add(a.box(0.07, 0.04, 0.07, accent), x, HAT_Y + 0.38, z);
    }
  },
  paper: (a) => {
    const { paper } = tones(a.look);
    const sheet = a.box(0.3, 0.38, 0.02, paper);
    sheet.rotation.z = 0.22;
    a.add(sheet, 0.4, 0.44, 0.38);
    for (const y of [0.52, 0.46, 0.4]) a.add(a.box(0.2, 0.015, 0.02, 0x8a8a94), 0.38, y, 0.4);
  },
  refshirt: (a) => {
    const { paper } = tones(a.look);
    a.add(a.box(0.54, 0.52, 0.05, paper), 0, 0.5, CHEST_Z);
    for (const x of [-0.12, 0.12]) a.add(a.box(0.06, 0.52, 0.055, 0x1a1a1e), x, 0.5, CHEST_Z + 0.01);
  },
  robe: (a) => {
    const { accent } = tones(a.look);
    for (const s of [-1, 1]) a.add(a.box(0.14, 0.68, 0.05, accent), s * 0.2, 0.36, CHEST_Z - 0.01);
    a.add(a.box(0.52, 0.1, 0.05, accent), 0, 0.68, CHEST_Z - 0.02);
  },
  sash: (a) => {
    const { accent } = tones(a.look);
    const band = a.box(0.92, 0.16, 0.05, accent);
    band.rotation.z = 0.62;
    a.add(band, 0, 0.5, CHEST_Z);
    a.add(a.box(0.12, 0.1, 0.06, 0xf4f0e8), 0.26, 0.66, CHEST_Z + 0.01).rotation.z = 0.62;
    a.add(a.box(0.12, 0.1, 0.06, 0x2a9a4a), 0.18, 0.56, CHEST_Z + 0.01).rotation.z = 0.62;
  },
  scarf: (a) => {
    const { accent } = tones(a.look);
    a.add(a.cyl(0.42, 0.44, 0.16, accent, 12), 0, 0.84, 0);
    a.add(a.box(0.14, 0.44, 0.05, accent), 0.28, 0.6, 0.44).rotation.z = -0.15;
  },
  slippers: (a) => {
    const { accent } = tones(a.look);
    for (const s of [-1, 1]) {
      a.add(a.box(0.26, 0.1, 0.42, accent), s * 0.25, BOTTOM_Y_FEET, 0.2);
      a.add(a.box(0.26, 0.05, 0.12, 0xf4f0e8), s * 0.25, BOTTOM_Y_FEET + 0.04, 0.36);
    }
  },
  star: (a) => {
    const { accent } = tones(a.look);
    const badge = a.cyl(0.12, 0.12, 0.03, accent, 5);
    badge.rotation.x = Math.PI / 2;
    a.add(badge, -0.22, 0.62, 0.5);
  },
  strawhat: (a) => {
    const { accent } = tones(a.look);
    a.add(a.cyl(0.66, 0.66, 0.04, 0xe8d8a8, 14), 0, HAT_Y, 0);
    a.add(a.cyl(0.3, 0.34, 0.22, 0xe8d8a8, 12), 0, HAT_Y + 0.13, 0);
    a.add(a.cyl(0.35, 0.35, 0.05, accent, 12), 0, HAT_Y + 0.04, 0);
  },
  sunglasses: (a) => {
    for (const s of [-1, 1]) a.add(a.box(0.18, 0.12, 0.04, 0x14141a), s * 0.15, FACE_Y, FACE_Z);
    a.add(a.box(0.12, 0.03, 0.04, 0x14141a), 0, FACE_Y, FACE_Z);
    for (const s of [-1, 1]) a.add(a.box(0.03, 0.03, 0.24, 0x14141a), s * 0.24, FACE_Y + 0.02, 0.34);
  },
  sweater: (a) => {
    const { accent, paper } = tones(a.look);
    a.add(a.cyl(0.54, 0.5, 0.36, accent, 12), 0, 0.6, 0);
    for (const y of [0.5, 0.66]) a.add(a.box(0.36, 0.05, 0.05, paper), 0, y, 0.5);
  },
  veil: (a) => {
    const cloth = a.cyl(0.5, 0.62, 0.7, 0xf4f4ff, 10, { transparent: true, opacity: 0.45 });
    a.add(cloth, 0, 0.52, 0);
    a.add(a.cone(0.5, 0.5, 0xf4f4ff, 10), 0, 1.16, -0.04);
  },
  whistle: (a) => {
    const { accent, metal } = tones(a.look);
    // A 0,8 la sezione è 0,4: il cordino sta a 0,44, altrimenti sparisce nel corpo.
    const cord = a.torus(0.44, 0.022, 0xdddddd);
    cord.rotation.x = Math.PI / 2;
    a.add(cord, 0, 0.8, 0);
    a.add(a.box(0.12, 0.08, 0.1, metal), 0, 0.64, 0.5);
    a.add(a.sph(0.04, accent), 0, 0.64, 0.56);
  },
};

/** Quanti pezzi ci sono: il modello li appende uno dopo l'altro, in ordine. */
export function buildBossParts(parts, look, api) {
  const built = [];
  const list = Array.isArray(parts) ? parts : [];
  for (const id of list) {
    const builder = BOSS_PART_BUILDERS[id];
    if (!builder) continue;
    // Ogni pezzo firma i propri pezzi: così un test può contare gli accessori
    // davvero appesi e nessun costruttore può restare un guscio vuoto.
    const tools = {
      ...api,
      look: look || {},
      add: (mesh, x = 0, y = 0, z = 0) => {
        const placed = api.add(mesh, x, y, z);
        if (placed?.userData) placed.userData.bossPart = id;
        return placed;
      },
    };
    builder(tools);
    built.push(id);
  }
  return built;
}
