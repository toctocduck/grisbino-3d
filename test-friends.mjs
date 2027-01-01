import assert from 'node:assert/strict';
import { buildFriend, buildFriendAvatar } from './src/models.js';
import { CHARACTERS, LEVELS } from './src/levels.js';
import { RUSH_FRIEND } from './src/boss-rush.js';

let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

const colorOf = (mesh) => {
  const color = mesh.material?.color;
  if (!color) return -1;
  return Number(typeof color.getHex === 'function' ? color.getHex() : color.value);
};
const meshesOf = (root) => { const list = []; root.traverse((o) => { if (o.isMesh) list.push(o); }); return list; };
// three vero espone geometry.parameters, il finto three dei test geometry.args.
const geometryOf = (mesh) => {
  const geometry = mesh.geometry || {};
  const type = geometry.type || geometry.constructor?.name || '';
  const parameters = geometry.parameters || {};
  const args = geometry.args || [];
  return {
    type,
    // Un cilindro vero non ha `radius`: ha raggio in alto e in basso.
    radius: parameters.radius ?? parameters.radiusTop ?? args[0],
    tube: parameters.tube ?? args[1],
    width: parameters.width ?? args[0],
    height: parameters.height ?? (type.includes('Box') ? args[1] : args[2]),
    depth: parameters.depth ?? args[2],
  };
};
const isCone = (mesh) => geometryOf(mesh).type.includes('Cone');
const isSphere = (mesh) => geometryOf(mesh).type.includes('Sphere');
const isBox = (mesh) => geometryOf(mesh).type.includes('Box');
const isCyl = (mesh) => geometryOf(mesh).type.includes('Cylinder');
const isTorus = (mesh) => geometryOf(mesh).type.includes('Torus');
const rotZ = (mesh) => Number(mesh.rotation?.z || 0);
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;

// Orecchie da gatto: coni dritti, affiancati, sopra la testa. Un cappello a punta
// sta sull'asse, i cappelli da giullare sono inclinati: nessuno dei due conta.
const catEars = (body) => meshesOf(body).filter((mesh) => isCone(mesh)
  && Math.abs(mesh.position.x) > 0.12 && mesh.position.y > 1.15 && Math.abs(rotZ(mesh)) < 0.25);

// Altezza stimata: somma delle posizioni lungo la gerarchia, senza rotazioni.
function verticalBounds(root) {
  let low = Infinity, high = -Infinity;
  const walk = (object, baseY) => {
    for (const child of object.children || []) {
      const y = baseY + (child.position?.y || 0);
      if (child.isMesh) {
        const info = geometryOf(child);
        let half = 0.05;
        if (info.type.includes('Sphere')) half = (info.radius || 0.2) * Math.abs(child.scale?.y ?? 1);
        else if (info.type.includes('Torus')) half = (info.radius || 0.1) + (info.tube || 0.02);
        else half = (info.height || 0.2) / 2;
        low = Math.min(low, y - half);
        high = Math.max(high, y + half);
      }
      walk(child, y);
    }
  };
  walk(root, 0);
  return { low, high };
}

test('solo i gatti hanno le orecchie da gatto', () => {
  const cats = new Set(['Brisé', 'Paolone']);
  for (const character of Object.values(CHARACTERS)) {
    const ears = catEars(buildFriend(character.name, character.color));
    if (cats.has(character.name)) assert.equal(ears.length, 2, `${character.name}: due orecchie`);
    else assert.equal(ears.length, 0, `${character.name} non è un gatto e non deve avere orecchie da gatto`);
  }
});

test('ogni amico ha una sagoma sua: trentuno modelli tutti diversi', () => {
  const seen = new Map();
  for (const character of Object.values(CHARACTERS)) {
    const body = buildFriend(character.name, character.color);
    const signature = meshesOf(body).map((mesh) => `${geometryOf(mesh).type}:${colorOf(mesh)}`).sort().join('|');
    assert.equal(seen.has(signature), false, `${character.name} è identico a ${seen.get(signature)}`);
    seen.set(signature, character.name);
    assert.ok(meshesOf(body).length >= 6, `${character.name}: modello troppo povero`);
  }
  assert.equal(seen.size, Object.keys(CHARACTERS).length);
});

test('ogni amico compare in almeno una gabbia, Povia compreso, tranne il premio della gabbia', () => {
  const caged = new Set();
  for (const level of LEVELS) for (const friend of level.friends) caged.add(friend.name);
  for (const character of Object.values(CHARACTERS)) {
    // Gioppino è l'eccezione voluta: non sta in nessuna gabbia delle tappe, si
    // prende solo svuotando la Gabbia dei Sette (vedi test-gioppino.mjs).
    if (character.name === RUSH_FRIEND) {
      assert.equal(caged.has(character.name), false, `${character.name} non deve stare in gabbia`);
      continue;
    }
    assert.equal(caged.has(character.name), true, `${character.name} non si incontra in nessun livello`);
  }
  const band = LEVELS.find((level) => level.id === 'band-3');
  assert.deepEqual(band.friends.map((friend) => friend.name), ['Paolone', 'Povia']);
});

test('nessun amico esce dalla gabbia o affonda nel pavimento', () => {
  for (const character of Object.values(CHARACTERS)) {
    const { low, high } = verticalBounds(buildFriend(character.name, character.color));
    assert.ok(low >= -0.12, `${character.name}: sotto il pavimento (${low.toFixed(2)})`);
    assert.ok(high <= 1.95, `${character.name}: sopra la gabbia (${high.toFixed(2)})`);
    assert.ok(high >= 0.95, `${character.name}: modello troppo basso (${high.toFixed(2)})`);
  }
});

test('un nome senza modello dedicato non diventa un gatto', () => {
  const guest = buildFriend('Sconosciuto', 0x8d939c);
  assert.equal(meshesOf(guest).filter(isCone).length, 0, 'l’ospite neutro non ha orecchie a punta');
  assert.equal(meshesOf(guest).filter((mesh) => colorOf(mesh) === 0xf0c9a0).length, 0, 'niente muso chiaro da gatto');
});

test('Paolone è il gatto oste: orecchie, coda, grembiule e fascia da cuoco', () => {
  const body = buildFriend('Paolone', 0xd9a21e);
  assert.equal(catEars(body).length, 2);
  const fur = meshesOf(body).filter((mesh) => colorOf(mesh) === 0xd9a21e);
  assert.ok(fur.length >= 8, 'corpo, testa, zampe, orecchie e coda dello stesso pelo');
  const apron = meshesOf(body).filter((mesh) => colorOf(mesh) === 0xf4f0e8 && isBox(mesh));
  assert.ok(apron.some((mesh) => near(geometryOf(mesh).width, 0.4) && mesh.position.z > 0.3), 'grembiule davanti');
  const tail = meshesOf(body).filter((mesh) => isCyl(mesh) && colorOf(mesh) === 0xd9a21e && Math.abs(rotZ(mesh)) > 0.2);
  assert.equal(tail.length, 2, 'coda in due tratti');
  const band = meshesOf(body).find((mesh) => isCyl(mesh) && geometryOf(mesh).radius >= 0.29 && mesh.position.y > 1.4 && mesh.position.y < 1.6);
  assert.ok(band, 'fascia chiara sulla testa');
});

test('Brisé è il gatto coi guanti: due guanti chiari e nessuno stivale', () => {
  const body = buildFriend('Brisé', 0x6a6a7a);
  assert.equal(catEars(body).length, 2, 'resta un gatto: due orecchie');
  const gloves = meshesOf(body).filter((mesh) => colorOf(mesh) === 0xf0ece0 && (geometryOf(mesh).radius || 0) >= 0.1);
  assert.equal(gloves.length, 2, 'un guanto per zampa davanti');
  for (const glove of gloves) {
    assert.ok(Math.abs(glove.position.x) > 0.35, 'guanto all’altezza della zampa');
    assert.ok(glove.position.y < 0.6, 'guanto basso, non sulla testa');
  }
  const cuffs = meshesOf(body).filter((mesh) => colorOf(mesh) === 0xd8d2c4 && isCyl(mesh));
  assert.equal(cuffs.length, 2, 'polsino chiaro su ogni guanto');
  const boots = meshesOf(body).filter((mesh) => [0x8a5a22, 0xc8a45a].includes(colorOf(mesh)));
  assert.equal(boots.length, 0, 'nessun pezzo da stivale: Brisé porta guanti, non stivali');
  const whiskers = meshesOf(body).filter((mesh) => colorOf(mesh) === 0xf4f0e8 && isBox(mesh));
  assert.equal(whiskers.length, 4, 'baffi da gatto');
});

test('Gian è un coniglio con le orecchie lunghe, non un gatto', () => {
  const body = buildFriend('Gian', 0xe8e0d8);
  const ears = meshesOf(body).filter((mesh) => isBox(mesh) && (geometryOf(mesh).height || 0) >= 0.45 && mesh.position.y > 1.3 && colorOf(mesh) === 0xe8e0d8);
  assert.equal(ears.length, 2, 'due orecchie lunghe e dritte');
  for (const ear of ears) assert.ok(Math.abs(ear.position.x) < 0.2, 'orecchie sulla testa');
  const glasses = meshesOf(body).filter(isTorus);
  assert.equal(glasses.length, 2, 'occhiali da contabile');
  const teeth = meshesOf(body).filter((mesh) => isBox(mesh) && colorOf(mesh) === 0xffffff && mesh.position.y < 1.1);
  assert.equal(teeth.length, 2, 'due incisivi');
});

test('Susina è una canarina: becco corto, ali, coda e fiocco', () => {
  const body = buildFriend('Susina', 0xffd84a);
  const beaks = meshesOf(body).filter((mesh) => isCone(mesh) && mesh.position.z > 0.3);
  assert.equal(beaks.length, 1, 'un becco solo');
  assert.equal(Math.abs(beaks[0].rotation.x) > 1.4, true, 'becco orizzontale, non un orecchio');
  assert.ok((geometryOf(beaks[0]).height || 1) < 0.3, 'becco corto da canarino');
  const wings = meshesOf(body).filter((mesh) => isSphere(mesh) && colorOf(mesh) === 0xe8c03a && Math.abs(mesh.position.x) > 0.3);
  assert.equal(wings.length, 2, 'due ali');
  const bow = meshesOf(body).filter((mesh) => colorOf(mesh) === 0xd23a3a);
  assert.ok(bow.length >= 2, 'fiocco in testa');
});

test('Padre Picchio è un picchio: cresta rossa e becco lungo, niente orecchie', () => {
  const body = buildFriend('Padre Picchio', 0x6a4a2a);
  const cones = meshesOf(body).filter(isCone);
  assert.equal(cones.length, 2, 'cresta e becco');
  const crest = cones.find((mesh) => colorOf(mesh) === 0xd23a3a);
  const beak = cones.find((mesh) => mesh.position.z > 0.3);
  assert.ok(crest && crest.position.y > 1.3, 'cresta rossa in cima');
  assert.ok(beak && (geometryOf(beak).height || 0) >= 0.4, 'becco lungo da picchio');
});

test('Jacopo è un albero e Alexa un cespuglio con gli occhiali spessi', () => {
  const tree = buildFriend('Jacopo', 0x7a5a32);
  const trunk = meshesOf(tree).filter((mesh) => isCyl(mesh) && (geometryOf(mesh).height || 0) >= 0.9);
  assert.equal(trunk.length, 1, 'un tronco');
  const leaves = meshesOf(tree).filter((mesh) => [0x3f9a3a, 0x2f8a32, 0x4aa83a].includes(colorOf(mesh)));
  assert.ok(leaves.length >= 6, 'chioma e barba di foglie');
  const bush = buildFriend('Alexa', 0x6aa84a);
  const lenses = meshesOf(bush).filter(isTorus);
  assert.equal(lenses.length, 2, 'due lenti');
  for (const lens of lenses) assert.ok((geometryOf(lens).tube || 0) >= 0.03, 'montatura spessa');
  const capers = meshesOf(bush).filter((mesh) => isSphere(mesh) && colorOf(mesh) === 0x6a7a2a);
  assert.ok(capers.length >= 4, 'capperi sparsi');
});

test('Giorgio è un umano massiccio: capelli castani, barba e niente occhiali', () => {
  const body = buildFriend('Giorgio', 0x8a6ab8);
  const parts = meshesOf(body);
  assert.equal(catEars(body).length, 0, 'nessuna orecchia da gatto');
  assert.equal(parts.filter(isTorus).length, 0, 'nessun occhiale, nessun monocolo');
  const brown = 0x6b4526;
  const hair = parts.filter((mesh) => isSphere(mesh) && colorOf(mesh) === brown && mesh.position.y > 1.25);
  const beard = parts.filter((mesh) => isSphere(mesh) && colorOf(mesh) === brown && mesh.position.y < 1.2);
  assert.equal(hair.length, 1, 'capelli corti castani');
  assert.equal(beard.length, 1, 'barba castana');
  assert.ok(beard[0].position.z > 0.1, 'barba sul davanti del viso');
  assert.ok(beard[0].position.y < 1.16, 'barba sotto gli occhi, non sopra');
  const belly = parts.filter((mesh) => isSphere(mesh) && colorOf(mesh) === 0x8a6ab8 && mesh.position.z > 0.1 && mesh.position.y < 0.7);
  assert.equal(belly.length, 1, 'pancia da uomo in sovrappeso');
  assert.ok(belly[0].scale.z < 1 && belly[0].scale.x > belly[0].scale.z, 'pancia schiacciata sul davanti');
  const face = parts.filter((mesh) => isSphere(mesh) && colorOf(mesh) === 0xf0c9a0 && (geometryOf(mesh).radius || 0) >= 0.2);
  assert.equal(face.length, 1, 'viso umano, non muso da gatto');
});

test('Matteo è un camioncino: cabina, cassone e quattro ruote', () => {
  const body = buildFriend('Matteo', 0xd23a3a);
  const wheels = meshesOf(body).filter((mesh) => isCyl(mesh) && near(Math.abs(rotZ(mesh)), Math.PI / 2, 0.001));
  assert.equal(wheels.length, 8, 'quattro ruote e quattro cerchi');
  const fronts = new Set(wheels.map((mesh) => mesh.position.z > 0 ? 'davanti' : 'dietro'));
  assert.equal(fronts.size, 2, 'ruote davanti e dietro');
  const glass = meshesOf(body).filter((mesh) => colorOf(mesh) === 0x9ad4e8 && isBox(mesh));
  assert.equal(glass.length, 1, 'parabrezza');
});

test('gli umani hanno cappelli, barbe e attrezzi riconoscibili', () => {
  const giorgio = meshesOf(buildFriend('Giorgio', 0x8a6ab8));
  assert.equal(giorgio.filter((mesh) => isCyl(mesh) && colorOf(mesh) === 0x14141a).length, 2, 'cilindro e falda');
  assert.equal(giorgio.filter(isTorus).length, 0, 'Giorgio non porta occhiali né monocolo');
  const marie = meshesOf(buildFriend('Marie Antoine', 0x5a3a8a));
  assert.ok(marie.some((mesh) => isCone(mesh) && colorOf(mesh) === 0x4a2f78 && mesh.position.y > 1.5), 'cappello a punta');
  assert.ok(marie.some((mesh) => isCone(mesh) && colorOf(mesh) === 0xe8e8f0 && near(mesh.rotation.x, Math.PI)), 'barba bianca');
  const balthazar = meshesOf(buildFriend('Balthazar', 0x3a8a5a));
  assert.ok(balthazar.some((mesh) => isCone(mesh) && colorOf(mesh) === 0x2f6a4a && geometryOf(mesh).radius > 0.4), 'veste a campana');
  assert.ok(balthazar.some((mesh) => isBox(mesh) && colorOf(mesh) === 0xffd76a), 'lanterna');
  const stefano = meshesOf(buildFriend('Stefano', 0x8a6a4a));
  assert.equal(stefano.filter((mesh) => isBox(mesh) && near(geometryOf(mesh).height, 0.82) && colorOf(mesh) === 0x9a7a5a).length, 2, 'impermeabile aperto');
  assert.ok(stefano.some((mesh) => isTorus(mesh) && colorOf(mesh) === 0xd9b23a), 'lente da detective');
  const eustachio = meshesOf(buildFriend('Eustachio', 0x3a6a9a));
  assert.equal(eustachio.filter((mesh) => isSphere(mesh) && colorOf(mesh) === 0xd9b23a && mesh.position.y < 0.9).length, 3, 'tre bottoni dorati');
  const pierre = meshesOf(buildFriend('Pierre', 0xe8e0d8));
  assert.ok(pierre.filter((mesh) => isBox(mesh) && colorOf(mesh) === 0xf0ece0).length >= 2, 'carte da gioco');
  const bepi = meshesOf(buildFriend('Bepi', 0x4a8ab8));
  assert.equal(bepi.filter((mesh) => isBox(mesh) && colorOf(mesh) === 0x2a5a8a && near(geometryOf(mesh).height, 0.07)).length, 3, 'maglia a righe');
  const sandrone = meshesOf(buildFriend('Sandrone', 0xb87a4a));
  assert.ok(sandrone.some((mesh) => isSphere(mesh) && colorOf(mesh) === 0xc89a5a && mesh.position.z > 0.2), 'naso di legno');
  const sbobburza = meshesOf(buildFriend('Sbobburza', 0x9a5ab8));
  assert.ok(sbobburza.some((mesh) => isSphere(mesh) && colorOf(mesh) === 0x9ad4e8), 'fiala');
  const elena = meshesOf(buildFriend('Elena', 0xc85a7a));
  assert.ok(elena.some((mesh) => isBox(mesh) && colorOf(mesh) === 0xf0ece0), 'blocchetto');
  const rosa = meshesOf(buildFriend('Rosa', 0xe8a0b8));
  assert.ok(rosa.some((mesh) => isBox(mesh) && colorOf(mesh) === 0xb8b8c0 && mesh.position.y < 0.5), 'chiave inglese alla cintura');
  const lucinda = meshesOf(buildFriend('Lucinda', 0xffd8e8));
  assert.equal(lucinda.filter((mesh) => isCone(mesh) && colorOf(mesh) === 0xd9b23a).length, 3, 'tiara a tre punte');
  const arlecchino = meshesOf(buildFriend('Arlecchino', 0xd23a8a));
  assert.ok(arlecchino.filter((mesh) => isBox(mesh) && near(rotZ(mesh), Math.PI / 4)).length >= 6, 'losanghe del costume');
  assert.equal(arlecchino.filter(isTorus).length, 2, 'maschera sugli occhi');
});

test('Povia ha i capelli lunghi, la camicia bianca aperta e il cappello di stagnola', () => {
  const parts = meshesOf(buildFriend('Povia', 0xd9a43a));
  const brown = 0x6b4526;
  // Calotta in cima e ciocche che scendono sotto la testa: non un taglio corto.
  const long = parts.filter((mesh) => isBox(mesh) && colorOf(mesh) === brown && mesh.position.y < 1.2);
  assert.equal(long.length, 3, 'nuca e due ciocche lunghe');
  assert.ok(long.some((mesh) => geometryOf(mesh).height >= 0.5), 'le ciocche arrivano alle spalle');
  // Camicia bianca su torso e maniche, aperta sul petto.
  const shirt = parts.filter((mesh) => colorOf(mesh) === 0xf2efe6);
  assert.ok(shirt.length >= 3, 'camicia bianca su torso, maniche e lembi');
  assert.ok(shirt.some((mesh) => isBox(mesh) && near(rotZ(mesh), 0.12)), 'lembo aperto di lato');
  const chest = parts.filter((mesh) => isBox(mesh) && colorOf(mesh) === 0xf0c9a0 && mesh.position.z > 0.15);
  assert.equal(chest.length, 1, 'petto scoperto fra i due lembi');
  // Carta stagnola: un cono chiaro appoggiato in testa, non una coppola.
  const foil = parts.filter((mesh) => isCone(mesh) && colorOf(mesh) === 0xcdd0d6);
  assert.equal(foil.length, 1, 'cono di stagnola');
  assert.ok(foil[0].position.y > 1.4, 'il cono sta sulla testa');
  assert.equal(parts.filter((mesh) => isCyl(mesh) && colorOf(mesh) === 0x3a3a44).length, 0, 'niente coppola in panno');
  assert.equal(parts.filter((mesh) => colorOf(mesh) === 0xc84a3a).length, 0, 'niente sciarpa rossa');
});

test('ogni amico resta in piedi e ogni avatar si costruisce senza errori', () => {
  for (const character of Object.values(CHARACTERS)) {
    const body = buildFriend(character.name, character.color);
    assert.equal(body.rotation.x, 0, `${character.name}: ruotato su X`);
    assert.equal(body.rotation.z, 0, `${character.name}: ruotato su Z`);
    const avatar = buildFriendAvatar(character.name, character.color);
    assert.equal(avatar.userData.friend, character.name);
    assert.ok(avatar.userData.body, `${character.name}: corpo mancante`);
    assert.ok(meshesOf(avatar).length >= 6, `${character.name}: avatar vuoto`);
  }
});

console.log(`${passed} test sui modelli degli amici superati.`);
