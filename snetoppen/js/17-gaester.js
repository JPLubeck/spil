/*
  Hvordan gæsterne ser ud og bliver til, liftkortet og de små ekstra salg.
  På en gæst: age = alder, hun = sult, wc = trang til toilet, en = kræfter, gear = har eget udstyr, br = snowboard, stay = nætter, xc = langrend, spent = brugt
  Når en figur tegnes: jc = jakke, pc = bukser, hc = hjelm, sc = ski, hud = hudfarve
  state.p er spillerens priser, og state.kn er de små ekstra salg
*/

// Gæster
// Det højeste antal gæster, spillet kan tegne.
const MAX_GUESTS = 560;

// Farverne på gæsternes jakker.
const JACKET_COLORS = [
  '#d3222c',
  '#1c6fd0',
  '#f0b323',
  '#1f8f4d',
  '#7a3fa0',
  '#e8791c',
  '#e05592',
  '#17a2a8',
  '#2b3a55',
  '#8bc34a',
];

// Figurer: stående og på ski (jakke for sig, så den kan farves)
// Gør én figur klar til at blive tegnet mange gange på én gang.
const makeInstancedMesh = (g, sh, lo) => {
  const m = new three.InstancedMesh(g, modelMaterial, MAX_GUESTS + 60);
  m.count = 0;
  m.frustumCulled = false;
  m.castShadow = sh;
  scene.add(m);
  if (!lo && g.userData.src) {
    m.lo = makeInstancedMesh(lowPolyCopy(g), sh, true);
  }
  return m;
};

// Kroppene i alle stillinger, delt i jakke, bukser og hud.
const figureMeshes = Object.fromEntries(
  Object.entries(FIGURES).map(([k, f]) => [
    k,
    {
      J: makeInstancedMesh(f.J, true),
      P: makeInstancedMesh(f.P, true),
      B: makeInstancedMesh(f.B, true),
      n: 0,
    },
  ]),
);

// Alle hjelme.
const helmetMesh = makeInstancedMesh(helmetGeometry, true);

// Alle veste.
const vestMesh = makeInstancedMesh(vestGeometry, false);

// Alle ski.
const skiMesh = makeInstancedMesh(skiGeometry, true);

// Alle ski, der står i plov.
const plowSkiMesh = makeInstancedMesh(plowSkiGeometry, true);

// Alle rygsække til vågehalse.
const backpackMesh = makeInstancedMesh(backpackGeometry, false);

// Alle puder til bangebukse.
const cushionMesh = makeInstancedMesh(cushionGeometry, false);

// Alle pelskraver til rige gæster.
const furCollarMesh = makeInstancedMesh(furCollarGeometry, false);

// Alle snowboards.
const snowboardMesh = makeInstancedMesh(snowboardGeometry, true);

// Ski til telemarksving mod venstre og højre.
const telemarkMeshes = telemarkSkiGeometries.map((q) => makeInstancedMesh(q, true));

// Alle skistave.
const polesMesh = makeInstancedMesh(poleGeometry, false);

// Alle nissehuer.
const santaHatMesh = makeInstancedMesh(santaHatGeometry, false);

// Alle kælke.
const sledMesh = makeInstancedMesh(
  buildGeometry((b) => {
    for (const s of [-1, 1]) {
      b.rb(0.1, 0.12, 1.9, s * 0.34, 0, 0.1, 0xd3222c, 0.04);
      b.beam(vector3(s * 0.34, 0.1, 0.95), vector3(s * 0.3, 0.45, 1.25), 0.05, 0xd3222c);
    }
    for (let i = 0; i < 4; i++) {
      b.rb(0.22, 0.07, 1.6, -0.33 + i * 0.22, 0.26, 0, 0xb8762b, 0.03);
    }
  }),
  true,
);

// De dele, der kan få hver sin farve fra gæst til gæst.
const tintedMeshes = [helmetMesh, skiMesh, plowSkiMesh, snowboardMesh, ...telemarkMeshes];

for (const f of Object.values(figureMeshes)) {
  tintedMeshes.push(f.J, f.P, f.B);
}

for (const m of tintedMeshes) {
  m.setColorAt(0, new three.Color(1, 1, 1));
}

// Alle dele af gæsterne, så de kan nulstilles og vises samlet.
const allFigureMeshes = [
  ...telemarkMeshes,
  backpackMesh,
  cushionMesh,
  furCollarMesh,
  helmetMesh,
  vestMesh,
  skiMesh,
  plowSkiMesh,
  snowboardMesh,
  polesMesh,
  santaHatMesh,
  sledMesh,
  ...Object.values(figureMeshes).flatMap((f) => [f.J, f.P, f.B]),
].flatMap((m) => (m.lo ? [m, m.lo] : [m]));

// Tegner gæster langt væk med færre detaljer.
let useSimpleFigures = false;

// Hjelmens farve viser niveauet, ligesom løjperne
// Hjelmenes farver, der viser gæstens niveau.
const HELMET_COLORS = ['#35b566', '#2f82e6', '#e02b35', '#1b1e22'].map((c) => new three.Color(c));

// Farverne på gæsternes bukser.
const PANTS_COLORS = [
  '#27313c',
  '#3a4a5c',
  '#1c2b4a',
  '#5a3a2a',
  '#2f4f3f',
  '#6b2737',
  '#8b949b',
  '#111418',
].map((c) => new three.Color(c));

// Mørke farver til langrend og stævner.
const RACER_COLORS = ['#20242a', '#8d1224', '#123a7a', '#4a1f6b', '#0f5b52'].map((c) => new three.Color(c));

// Stærke farver til dragter, langrend og skishow.
const NEON_COLORS = ['#ff5a1f', '#c8ff2e', '#ff2e88', '#20e0d0', '#ffd400'].map((c) => new three.Color(c));

// Hjælpeværdi til at flytte udstyr i forhold til kroppen.
const offsetMatrix = new three.Matrix4();

// Hjælpeværdi til drejninger.
const scratchRotation = new three.Euler();

// Lægger én del til de figurer, der skal tegnes i dette billede.
const addInstance = (m, M, col) => {
  if (useSimpleFigures && m.lo) {
    m = m.lo;
  }
  if (m.count >= MAX_GUESTS + 60) {
    return;
  }
  m.setMatrixAt(m.count, M);
  if (col) {
    m.setColorAt(m.count, col);
  }
  m.count++;
};

// Placerer en ting i forhold til gæstens krop, fx en hjelm på hovedet.
const offsetFrom = (M, x, y, z, rx = 0, sz = 1) =>
  offsetMatrix
    .makeRotationX(rx)
    .scale(screenVector.set(1, 1, sz))
    .setPosition(x, y, z)
    .premultiply(M);

// Gear: 'ski', 'plov', 'bræt', 'kælk' eller ''
// Stillinger, hvor de løse skistave ikke tegnes.
const POSES_WITHOUT_POLES = new Set(['grab', 'carvV', 'carvH', 'kortV', 'kortH', 'teleV', 'teleH']);

// Vælger kroppens stilling i svinget efter gæstens måde at køre på.
const poseForStyle = (g, bo) => {
  const q = skiStyleOf(g);
  const l = g.lean || 0;
  const v = l > 0 ? 'V' : 'H';
  const A = Math.abs(l);
  if (g.luft) {
    return 'grab';
  }
  if (bo) {
    return A < 0.1 ? 'fri' : l < 0 === !g.bag ? (g.id % 2 ? 'toeV' : 'toeH') : g.id % 2 ? 'heelV' : 'heelH';
  }
  if (q === 'race') {
    return A < 0.3 ? 'tuck' : 'carv' + v;
  }
  if (q === 'leg') {
    return 'fri';
  }
  if (q === 'tele') {
    return 'tele' + (l > 0 ? 'V' : 'H');
  }
  if (q === 'carv') {
    return A < 0.17 ? 'ski' : 'carv' + v;
  }
  return A < 0.04 ? 'ski' : 'kort' + v;
};

// Tøjet følger stilen
// Jakkefarver til hver måde at stå på ski på.
const JACKETS_BY_STYLE = {
  carv: [...['#20242a', '#123a7a', '#8d1224', '#0f5b52']],
  kort: ['#d3222c', '#1c6fd0', '#e8e2d2', '#20242a'],
  race: ['#ff5a1f', '#c8ff2e', '#20e0d0', '#ffd400'],
  leg: ['#b9a7e0', '#e9b7c6', '#a8cdb8', '#e6cf8e'],
  tele: ['#7a5a3a', '#5c6b3f', '#8a4b32', '#46586b'],
  klas: ['#ff2e88', '#20c5e0', '#8a4fe0', '#ffcf1f'],
};

// Buksefarver til hver måde at stå på ski på.
const PANTS_BY_STYLE = {
  carv: null,
  kort: '#1b2027',
  race: null,
  leg: '#5a5348',
  tele: '#3b342c',
  klas: '#f4f1e8',
};

for (const k in JACKETS_BY_STYLE) {
  JACKETS_BY_STYLE[k] = JACKETS_BY_STYLE[k].map((c) => new three.Color(c));
}

for (const k in PANTS_BY_STYLE) {
  if (PANTS_BY_STYLE[k]) {
    PANTS_BY_STYLE[k] = new three.Color(PANTS_BY_STYLE[k]);
  }
}

// Hudfarverne.
const SKIN_TONES = [
  [1, 1, 1],
  [1, 0.97, 0.94],
  [0.93, 0.84, 0.76],
  [0.72, 0.58, 0.48],
  [0.46, 0.34, 0.27],
].map((c) => new three.Color(...c));

// Får en stående gæst til at gå, vinke eller snakke.
const walkPose = (g, p) => {
  if (p !== 'stand') {
    return p;
  }
  if (g.st === 'walk' && !g.glide) {
    const u = (animationTime * 1.9 * (1.25 - (g.sc || 1) * 0.3) + g.off) % 1;
    return u < 0.36 ? 'gaA' : u < 0.5 ? 'stand' : u < 0.86 ? 'gaB' : 'stand';
  }
  if (g.st === 'idle' || g.st === 'queue') {
    const q = (animationTime + g.off * 37) % 23;
    if (q < 1.8 && g.st === 'idle') {
      return 'vink';
    }
    if (q > 9 && q < 14) {
      return 'snak';
    }
  }
  return p;
};

// Tegner én person med tøj, hjelm og udstyr.
function drawFigure(pose, matrix, look) {
  const meshes = figureMeshes[pose];
  const poseData = POSES[pose];
  const bodyMatrix =
    look.gear === 'bræt' ? offsetMatrix.makeRotationY(1.25).premultiply(matrix).clone() : matrix;
  addInstance(meshes.J, bodyMatrix, look.jc);
  addInstance(meshes.P, bodyMatrix, look.pc);
  addInstance(meshes.B, bodyMatrix, look.hud || SKIN_TONES[0]);
  const [headY, headZ, headX = 0] = poseData.h;
  addInstance(helmetMesh, offsetFrom(bodyMatrix, headX, headY, headZ), look.hc);
  if (look.hat) {
    addInstance(santaHatMesh, offsetFrom(bodyMatrix, headX, headY, headZ));
  }
  if (look.vest) {
    addInstance(vestMesh, offsetFrom(bodyMatrix, 0, poseData.t[0], poseData.t[1], poseData.t[2]));
  }
  if (look.ty) {
    addInstance(
      look.ty === 'våge' ? backpackMesh : look.ty === 'bange' ? cushionMesh : furCollarMesh,
      offsetFrom(bodyMatrix, 0, poseData.t[0], poseData.t[1], poseData.t[2]),
    );
  }
  if (look.gear === 'cykel') {
    addInstance(bikeMeshes, matrix, look.sc);
  } else if (look.gear === 'træk') {
    addInstance(bikeMeshes, offsetFrom(matrix, -0.85, -0.04, 0.1), look.sc);
  } else if (look.gear === 'tele') {
    addInstance(telemarkMeshes[pose === 'teleV' ? 0 : 1], matrix, look.sc);
  } else if (look.gear === 'ski') {
    addInstance(
      skiMesh,
      offsetFrom(matrix, 0, 0, pose === 'sit' ? 0.5 : 0, 0, look.long ? 1.18 : 1),
      look.sc,
    );
    if (look.pole) {
      addInstance(
        polesMesh,
        offsetFrom(
          matrix,
          0,
          pose === 'tuck' ? 0.25 : 0,
          pose === 'sit' ? 0.2 : 0,
          pose === 'tuck' ? 0.9 : 0,
        ),
      );
    }
  } else if (look.gear === 'plov') {
    addInstance(plowSkiMesh, matrix, look.sc);
  } else if (look.gear === 'bræt') {
    addInstance(snowboardMesh, offsetFrom(matrix, 0, 0, pose === 'sit' ? 0.5 : 0), look.sc);
  } else if (look.gear === 'kælk') {
    addInstance(sledMesh, matrix);
  } else if (look.gear === 'bær') {
    carryMatrix.copy(look.br ? CARRY_TRANSFORMS.bræt : CARRY_TRANSFORMS.ski).premultiply(matrix);
    addInstance(look.br ? snowboardMesh : skiMesh, carryMatrix, look.sc);
  }
}

// Udstyret på skulderen eller under armen, når man går
// Hvordan ski og snowboard bæres, når man går.
const CARRY_TRANSFORMS = {
  ski: new three.Matrix4()
    .makeRotationX(-0.3)
    .scale(new three.Vector3(0.48, 1, 0.86))
    .setPosition(0.47, 1.6, -0.12),
  bræt: new three.Matrix4().makeRotationZ(1.42).setPosition(0.48, 0.98, 0.05),
};

// Hjælpeværdi til det udstyr, der bæres.
const carryMatrix = new three.Matrix4();

// Nummeret, den næste gæst får.
let nextGuestId = 0;

// Laver en ny gæst med tilfældig alder, niveau, tøj og humør.
function spawnGuest(x = randomRange(-13, -2), z = 93) {
  const skillRoll = Math.random();
  const easy = resort.H < 40;
  const guest = {
    id: nextGuestId++,
    name: FIRST_NAMES[randomRange(FIRST_NAMES.length) | 0],
    age: Math.random() < phase().kid ? randomRange(5, 14) | 0 : randomRange(15, 70) | 0,
    sk: skillRoll < (easy ? 0.42 : 0.28) ? 0 : skillRoll < (easy ? 0.75 : 0.6) ? 1 : skillRoll < 0.88 ? 2 : 3,
    col: new three.Color(JACKET_COLORS[randomRange(JACKET_COLORS.length) | 0]),
    pc: PANTS_COLORS[randomRange(PANTS_COLORS.length) | 0],
    pro: RACER_COLORS[randomRange(RACER_COLORS.length) | 0],
    neo: NEON_COLORS[randomRange(NEON_COLORS.length) | 0],
    br: Math.random() < 0.34,
    sc: randomRange(0.88, 1.08),
    x,
    z,
    y: 0,
    yaw: Math.PI,
    st: 'idle',
    mood: 68,
    hun: randomRange(35),
    wc: randomRange(30),
    en: 100,
    gear: Math.random() < 0.68,
    stay: Math.random() < 0.5 ? (1 + randomRange(3)) | 0 : 0,
    rides: {},
    vis: true,
    seen: 0,
    say: '',
    t: 0,
    off: randomRange(6),
    cd: {},
    spent: 0,
  };
  if (guest.age < 14) {
    guest.sc *= lerp(0.62, 0.88, (guest.age - 5) / 9);
    if (guest.sk > 1) {
      guest.sk = 1;
    }
  }
  guests.push(guest);
  state.total++;
  buyPass(guest);
  giveType(guest);
  return guest;
}

// Sælger gæsten et liftkort, aftenkort, langrendskort eller vandrekort.
function buyPass(guest) {
  const trackLength = openTracks().reduce((a, p) => a + p.len, 0);
  const summer = isSummerNow();
  if (guest.xc === undefined) {
    guest.xc =
      trackLength > 0 &&
      Math.random() <
        (summer
          ? state.pistes.some((p) => p.open)
            ? clamp(0.2 + trackLength / 900, 0, 0.5)
            : 1
          : clamp(0.06 + trackLength / 1500, 0, 0.26)) &&
      !(state.h > 15 && state.h < 20);
  }
  if (guest.xc) {
    guest.gear = true;
    guest.br = false;
    earn(summer ? 'Vandrekort' : 'Langrendskort', summer ? 60 : 110);
    guest.spent += summer ? 60 : 110;
    return;
  }
  if (playing && state.h > 15 && state.h < 20) {
    guest.nat = true;
    guest.stay = 0;
    guest.gear = guest.gear || Math.random() < 0.7;
    const price = Math.round(state.p.kort * 0.5);
    earn('Aftenkort', price);
    guest.spent += price;
    return;
  }
  earn('Liftkort', state.p.kort);
  guest.spent += state.p.kort;
  if (playing && guest.age > 17 && tryExtraSale(guest, 'hurtig')) {
    guest.fri = true;
  }
  if (state.p.kort > fairPassPrice() * 1.25) {
    gripe(guest, 'dyr', 6);
  }
}

// Hvad gæsterne synes, et liftkort er værd her.
const fairPassPrice = () =>
  Math.min(900, 150 + state.lifts.reduce((a, l) => a + LIFT_TYPES[l.type].fv, 0) + state.pistes.length * 28);

// Små kneb: ekstra salg, der afhænger af vejret og prisen
// Om det sner, stormer eller blæser.
const isCold = () => ['sne', 'storm', 'blæst'].includes(state.wx);

// De små ekstra salg, hvor de virker, og hvor tit gæsten siger ja.
const EXTRA_SALES = {
  kakao: {
    n: 'Varm kakao',
    i: 'Alle vil have kakao, når det sner eller blæser',
    pr: 45,
    b: ['cafe', 'restaurant', 'bageri'],
    ok: isCold,
    h: 0.85,
    l: 0.3,
  },
  varm: {
    n: 'Handsker og halstørklæder',
    i: 'Går som varmt brød i kulde og storm',
    pr: 180,
    b: ['butik', 'leje', 'cafe'],
    ok: isCold,
    h: 0.35,
    l: 0.06,
  },
  sol: {
    n: 'Solcreme og solbriller',
    i: 'Kun noget værd, når solen skinner',
    pr: 120,
    b: ['butik', 'cafe', 'restaurant', 'leje'],
    ok: () => state.wx === 'sol',
    h: 0.4,
    l: 0.03,
  },
  salt: {
    n: 'Ekstra salt på pomfritterne',
    i: 'Gæsterne køber mere at drikke, men skal også oftere på toilettet',
    pr: 38,
    b: ['cafe', 'restaurant'],
    ok: () => true,
    h: 0.7,
    l: 0.7,
  },
  foto: {
    n: 'Foto på toppen',
    i: 'Sælger bedst til glade gæster i klart vejr',
    pr: 95,
    ok: () => state.wx === 'sol' || state.wx === 'sky',
    h: 0.22,
    l: 0.05,
  },
  hurtig: {
    n: 'Hurtigkort',
    i: 'Nogle betaler for at springe køen over. De andre bliver sure, hvis køen er lang',
    pr: 220,
    ok: () => true,
    h: 0.12,
    l: 0.12,
  },
};

// Hvor hårdt spilleren presser et ekstra salg. 0 er slukket.
const extraSaleLevel = (k) => state.kn?.[k]?.l || 0;

// Prøver at sælge gæsten noget ekstra. Er det dyrt, kan gæsten klage.
function tryExtraSale(g, k) {
  const q = EXTRA_SALES[k];
  const l = extraSaleLevel(k);
  if (!l || g.staff) {
    return false;
  }
  const ok = q.ok();
  const p =
    (ok ? q.h : q.l) * (l > 1 ? (k === 'hurtig' ? 0.5 : ok ? 0.85 : 0.35) : 1) * (g.ty === 'rig' ? 1.5 : 1);
  if (l > 1 && !ok && Math.random() < 0.2) {
    gripe(g, 'kneb', 4);
  }
  if (Math.random() > p) {
    return false;
  }
  const s = state.kn[k];
  const v = Math.round(q.pr * (l > 1 ? 1.8 : 1));
  earn('Små kneb', v);
  g.spent += v;
  s.sum = (s.sum || 0) + v;
  s.d = (s.d || 0) + v;
  s.n = (s.n || 0) + 1;
  return true;
}

// Prøver de ekstra salg, der passer til huset. Salt giver flere toiletbesøg.
function extraSalesOnVisit(g, b) {
  for (const k in EXTRA_SALES) {
    if (EXTRA_SALES[k].b?.includes(b.t) && tryExtraSale(g, k) && k === 'salt') {
      g.wc += extraSaleLevel(k) > 1 ? 30 : 16;
    }
  }
}

// Tilbyder glade gæster et foto på toppen én gang om dagen.
const sellTopPhoto = (g) => {
  if (g.fotoD !== state.day && g.mood > 60) {
    g.fotoD = state.day;
    tryExtraSale(g, 'foto');
  }
};
