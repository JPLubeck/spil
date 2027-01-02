/*
  Dyrelivet på bjerget og alt det, der hører til sommeren: skiftet af årstid, cykler, vandrere, blomster og køer.
  En flok i state.dyr har k (dyreart), x og z (sted) og væk (har forladt bjerget).
  I ANIMALS er R den afstand, dyrene kræver, fl antal i flokken og ok reglen for, hvor de kan bo.
  state.sæ er sæsonen: k er v for vinter eller s for sommer, d0 er første dag, og n er sæsonens nummer.
*/

// Dyreliv: flokkene bor, hvor der er ro. Bygger man for tæt på, flytter de
// De fire dyrearter: navn, hvor meget ro de kræver, flokkens størrelse, og hvor de kan bo.
const ANIMALS = {
  gemse: {
    n: 'Gemser',
    en: 'en flok gemser',
    i: 'Bor på de stejle sider højt oppe',
    R: 24,
    fl: 5,
    ok: (y, s) => y > 45 && s > 0.35 && s < 1.15,
  },
  ræv: {
    n: 'Ræve',
    en: 'en ræv',
    i: 'Lister rundt nederst i skoven',
    R: 12,
    fl: 2,
    ok: (y, s) => y > 2 && y < 120 && s < 0.75,
  },
  hare: {
    n: 'Snehare',
    en: 'en snehare',
    i: 'Hvid som sneen og svær at få øje på',
    R: 10,
    fl: 3,
    ok: (y, s) => y > 5 && s < 0.45,
  },
  ørn: {
    n: 'Ørne',
    en: 'en ørn',
    i: 'Kredser over de højeste toppe',
    R: 16,
    fl: 2,
    ok: (y) => y > highestPoint * 0.55,
  },
};

// Dyrene på et nyt bjerg: to flokke gemser, to af ræve, to af harer og en med ørne.
const STARTING_ANIMALS = ['gemse', 'gemse', 'ræv', 'ræv', 'hare', 'hare', 'ørn'];

// Hvor langt der er fra et sted til nærmeste løjpe, lift eller hus.
function distanceToNearestBuilt(x, z) {
  let m = 1e9;
  for (const p of state.pistes) {
    for (let i = 0; i < p.s.length; i += 3) {
      const d = Math.hypot(p.s[i].x - x, p.s[i].z - z) - p.w / 2;
      if (d < m) {
        m = d;
      }
    }
  }
  for (const l of state.lifts) {
    const u = clamp((x - l.a[0]) * l.dx + (z - l.a[1]) * l.dz, 0, l.len);
    const d = Math.hypot(l.a[0] + l.dx * u - x, l.a[1] + l.dz * u - z);
    if (d < m) {
      m = d;
    }
  }
  for (const b of state.b) {
    const d = Math.hypot(b.x - x, b.z - z) - BUILDING_TYPES[b.t].r;
    if (d < m) {
      m = d;
    }
  }
  return m;
}

// Leder efter et tilfældigt sted, hvor dyret kan bo i fred, og giver op efter 500 forsøg.
function findAnimalHome(k) {
  const D1 = ANIMALS[k];
  for (let i = 0; i < 500; i++) {
    const x = randomRange(worldLeft + 30, -worldLeft - 30);
    const z = randomRange(worldBack + 35, 75);
    if (
      !isInBuildArea([x, z]) ||
      !D1.ok(heightAt(x, z), slopeAt(x, z)) ||
      distanceToNearestBuilt(x, z) < D1.R * 1.25 ||
      state.dyr.some((o) => !o.væk && distanceBetween(o.x, o.z, x, z) < 45)
    ) {
      continue;
    }
    return [x, z];
  }
  return null;
}

// Sætter de første flokke ud på bjerget.
function createAnimals() {
  state.dyr = [];
  for (const k of STARTING_ANIMALS) {
    const h = findAnimalHome(k);
    state.dyr.push(h ? { k, x: h[0], z: h[1] } : { k, væk: 1, x: 0, z: 0 });
  }
}

// Hvor stor en del af flokkene der stadig bor på bjerget, fra 0 til 1.
const wildlifeShare = () =>
  state.dyr?.length ? state.dyr.filter((o) => !o.væk).length / state.dyr.length : 1;

// Hver ny dag: dyrene påvirker omdømmet, og forsvundne flokke kan vende tilbage.
function updateAnimalsDaily() {
  if (!state.dyr) {
    return;
  }
  state.dyrS = 0;
  state.rep = clamp(state.rep + (wildlifeShare() - 0.5) * 0.6, 0, 100);
  for (const o of state.dyr) {
    if (o.væk && Math.random() < 0.3) {
      const h = findAnimalHome(o.k);
      if (h) {
        o.væk = 0;
        [o.x, o.z] = h;
        toast(`${ANIMALS[o.k].n} er vendt tilbage til bjerget`, '', ['Se', () => viewAnimal(o)]);
      }
    }
  }
}

// Flytter kameraet hen til en flok.
const viewAnimal = (o) => {
  closeSheet();
  stopFollow();
  cameraView.x = o.x;
  cameraView.z = o.z;
  cameraView.dist = o.k === 'ørn' ? 125 : 44;
};

// Tid til næste flok bliver tjekket.
let animalCheckTimer = 2;

// Tæller, der gør, at flokkene bliver tjekket på skift.
let animalCheckIndex = 0;

// Flytter en flok, der er bygget for tæt på, og lader gæster i nærheden få øje på dyrene.
function updateAnimals(dt) {
  if ((animalCheckTimer -= dt) > 0) {
    return;
  }
  animalCheckTimer = 0.7;
  if (!state.dyr) {
    createAnimals();
  }
  const herd = state.dyr[animalCheckIndex++ % state.dyr.length];
  if (!herd || herd.væk) {
    return;
  }
  const species = ANIMALS[herd.k];
  if (distanceToNearestBuilt(herd.x, herd.z) < species.R * 0.8) {
    const newHome = findAnimalHome(herd.k);
    if (newHome) {
      [herd.x, herd.z] = newHome;
      toast(`${species.n} har fundet et roligere sted at bo`, '', ['Se', () => viewAnimal(herd)]);
    } else {
      herd.væk = 1;
      toast(`${species.n} har forladt bjerget. Der er ikke ro nok`, 'bad');
    }
    return;
  }
  if (state.h > 7 && state.h < 18) {
    for (const guest of guests) {
      if (
        guest.vis &&
        guest.dyrD !== state.day &&
        distanceBetween(guest.x, guest.z, herd.x, herd.z) < (herd.k === 'ørn' ? 70 : 46) &&
        Math.random() < 0.35
      ) {
        guest.dyrD = state.day;
        if (guest.vip && state.vip?.L) {
          state.vip.L.dyr = 1;
        }
        guest.mood = Math.min(100, guest.mood + 4);
        guest.say = `Se! Der er ${species.en}`;
        state.dyrS = (state.dyrS || 0) + 1;
      }
    }
  }
}

// Former krop, hoved, snude og fire ben. Bruges til dyrene og køerne.
const buildAnimalBody = (b, o) => {
  const { L, H: h, t, c, m, hv, hl } = o;
  const hz = L / 2 + hl;
  b.cap(t, L - t * 1.2, 0, h, 0, c, Math.PI / 2);
  b.cap(t * 0.55, 0.3, 0, h + t * 0.7, L / 2 + 0.05, c, 0.6);
  b.at(new three.SphereGeometry(t * 0.64, 8, 6), m || c, 0, h + t * 1.45, hz);
  b.rb(t * 0.56, t * 0.52, t * 1.1, 0, h + t * 0.95, hz + t * 0.5, hv || c, 0.05);
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) {
      b.cyl(t * 0.19, t * 0.15, h - t * 0.3, s * t * 0.52, 0, z * (L / 2 - t * 0.45), o.be || c, 5);
    }
  }
};

// De færdige figurer af dyrene. Ørnens vinge er for sig, så den kan baske.
const ANIMAL_SHAPES = {
  gemse: buildGeometry((b) => {
    buildAnimalBody(b, {
      L: 1.5,
      H: 0.95,
      t: 0.33,
      c: 0x6e4a2f,
      m: 0xe9dcc4,
      hv: 0xe9dcc4,
      hl: 0.25,
      be: 0x3a2a1e,
    });
    for (const s of [-1, 1]) {
      b.beam(vector3(s * 0.09, 1.56, 0.95), vector3(s * 0.15, 2.05, 0.88), 0.045, 0x241c16);
      b.beam(vector3(s * 0.15, 2.05, 0.88), vector3(s * 0.16, 2.02, 0.68), 0.04, 0x241c16);
      b.cap(0.06, 0.16, s * 0.24, 1.56, 0.88, 0x6e4a2f, 0, s * 1.1);
    }
    b.rb(0.08, 0.12, 0.9, 0, 1.27, 0, 0x3a2a1e, 0.03);
    b.cap(0.07, 0.12, 0, 1.05, -0.85, 0x3a2a1e, 0.6);
  }),
  ræv: buildGeometry((b) => {
    buildAnimalBody(b, { L: 1.15, H: 0.52, t: 0.22, c: 0xd8641f, hv: 0xfaf6ee, hl: 0.18, be: 0x33241c });
    for (const s of [-1, 1]) {
      b.at(new three.ConeGeometry(0.09, 0.24, 5), 0xb04c14, s * 0.11, 0.98, 0.72);
    }
    b.cap(0.15, 0.6, 0, 0.56, -0.95, 0xd8641f, 1.25);
    b.at(new three.SphereGeometry(0.15, 7, 5), 0xfaf6ee, 0, 0.68, -1.35);
  }),
  hare: buildGeometry((b) => {
    buildAnimalBody(b, { L: 0.72, H: 0.34, t: 0.23, c: 0xe6ebf0, hl: 0.1 });
    for (const s of [-1, 1]) {
      b.cap(0.055, 0.38, s * 0.08, 0.95, 0.38, 0xdfe5ea, -0.25);
      b.at(new three.SphereGeometry(0.05, 5, 4), 0x22282e, s * 0.08, 1.12, 0.34);
    }
    b.at(new three.SphereGeometry(0.12, 6, 5), 0xffffff, 0, 0.46, -0.48);
  }),
  ørn: buildGeometry((b) => {
    b.cap(0.24, 0.8, 0, 0, 0, 0x4a3222, Math.PI / 2);
    b.at(new three.SphereGeometry(0.2, 8, 6), 0xf3eee2, 0, 0.1, 0.7);
    b.at(new three.ConeGeometry(0.08, 0.26, 5), 0xf0b323, 0, 0.06, 0.95, Math.PI / 2);
    b.rb(0.6, 0.05, 0.6, 0, 0, -0.85, 0xf3eee2, 0.02);
  }),
  vinge: buildGeometry((b) => {
    b.rb(1.9, 0.07, 0.8, 0.95, 0, 0, 0x4a3222, 0.03);
    b.rb(0.9, 0.06, 0.52, 2.2, 0, -0.08, 0x33221a, 0.03);
  }),
};

// Tegner alle dyr af samme slags på én gang.
const animalMeshes = {};

for (const k in ANIMAL_SHAPES) {
  const m = new three.InstancedMesh(ANIMAL_SHAPES[k], modelMaterial, k === 'vinge' ? 12 : 24);
  m.count = 0;
  m.castShadow = true;
  m.frustumCulled = false;
  scene.add(m);
  animalMeshes[k] = m;
}

// Hvor det forreste dyr i hver flok er lige nu, så man kan trykke på det.
let animalPositions = [];

// Tegner dyrene: ørne kredser og basker, de andre går og hopper rundt om deres hjem.
function drawAnimals() {
  for (const k in animalMeshes) {
    animalMeshes[k].count = 0;
  }
  animalPositions = [];
  if (!playing || !state.dyr) {
    return;
  }
  state.dyr.forEach((herd, herdIndex) => {
    if (
      herd.væk ||
      distanceBetween(herd.x, herd.z, cameraView.x, cameraView.z) > 70 + cameraView.dist * 1.3 ||
      cameraView.dist > 300
    ) {
      return;
    }
    const species = ANIMALS[herd.k];
    const animalMesh = animalMeshes[herd.k];
    for (let i = 0; i < species.fl && animalMesh.count < 24; i++) {
      let x;
      let y;
      let z;
      let yaw;
      let tilt = 0;
      let roll = 0;
      if (herd.k === 'ørn') {
        const a = animationTime * 0.26 * (i ? 1 : 0.85) + i * 2.6;
        const q = 16 + i * 7;
        x = herd.x + Math.cos(a) * q;
        z = herd.z + Math.sin(a) * q;
        y =
          Math.max(heightAt(herd.x, herd.z) + 15 + i * 4, heightAt(x, z) + 9) +
          Math.sin(animationTime * 0.5 + i) * 1.5;
        yaw = Math.atan2(-Math.sin(a), Math.cos(a));
        roll = 0.3;
      } else {
        const pace = herd.k === 'gemse' ? 0.17 : 0.26;
        const u = animationTime * pace + i * 0.618 + herdIndex * 0.37;
        const stepNumber = Math.floor(u);
        const progress = clamp((u - stepNumber) / 0.34);
        const spotAt = (j) => {
          const a = hash(j, i + herdIndex * 9, 1) * 6.283;
          const a0 = i * 1.257 + herdIndex;
          const q = 1.2 + hash(j, i + herdIndex * 9, 2) * 2.4;
          return [
            herd.x + Math.cos(a0) * 4.6 + Math.cos(a) * q,
            herd.z + Math.sin(a0) * 4.6 + Math.sin(a) * q,
          ];
        };
        const fromSpot = spotAt(stepNumber);
        const toSpot = spotAt(stepNumber + 1);
        x = lerp(fromSpot[0], toSpot[0], progress);
        z = lerp(fromSpot[1], toSpot[1], progress);
        yaw = Math.atan2(toSpot[0] - fromSpot[0], toSpot[1] - fromSpot[1]);
        const isWalking = progress < 1;
        const s = distanceBetween(...fromSpot, ...toSpot);
        y =
          heightAt(x, z) +
          (isWalking
            ? Math.abs(Math.sin((progress * s * (herd.k === 'hare' ? 1.5 : 0.9) * 3.142) / 1.2)) *
              (herd.k === 'hare' ? 0.5 : 0.26)
            : 0);
        tilt = isWalking ? Math.sin(progress * s * 4) * 0.12 : herd.k === 'ræv' ? 0 : 0.1;
      }
      const size = (herd.k === 'gemse' && i === 4 ? 0.62 : 1) * 1.35;
      dummyObject.position.set(x, y, z);
      dummyObject.rotation.order = 'YXZ';
      dummyObject.rotation.set(tilt, yaw, roll);
      dummyObject.scale.setScalar(size);
      dummyObject.updateMatrix();
      animalMesh.setMatrixAt(animalMesh.count++, dummyObject.matrix);
      if (!i) {
        animalPositions.push([x, y, z, herd]);
      }
      if (herd.k === 'ørn') {
        const wingMesh = animalMeshes.vinge;
        const wingAngle =
          Math.sin(animationTime * (Math.sin(animationTime * 0.3 + i) > 0.3 ? 7 : 1.2) + i) *
            (Math.sin(animationTime * 0.3 + i) > 0.3 ? 0.5 : 0.1) +
          0.1;
        for (const s of [0, 1]) {
          if (wingMesh.count < 12) {
            scratchRotation.set(0, s * Math.PI, wingAngle);
            offsetMatrix.makeRotationFromEuler(scratchRotation).premultiply(dummyObject.matrix);
            wingMesh.setMatrixAt(wingMesh.count++, offsetMatrix);
          }
        }
      }
    }
  });
  dummyObject.rotation.order = 'XYZ';
  dummyObject.rotation.set(0, 0, 0);
  for (const k in animalMeshes) {
    const m = animalMeshes[k];
    m.visible = m.count > 0;
    if (m.count) {
      m.instanceMatrix.needsUpdate = true;
    }
  }
}

// Åbner siden om dyreliv, hvis man trykker på et dyr.
function tapAnimal(x, y, R1) {
  if (tool || cameraView.dist > 130) {
    return false;
  }
  for (const [a, b, c, o] of animalPositions) {
    const s = toScreen(a, b + 0.8, c);
    if (s[2] < 1 && distanceBetween(s[0], s[1], x, y) < R1) {
      openSheet('dyr');
      return true;
    }
  }
  return false;
}

// Advarer, mens man bygger, hvis der bor dyr for tæt på.
const animalWarning = (t) => {
  if (!state.dyr || t.err) {
    return '';
  }
  const P1 =
    t.k === 'b'
      ? [t.at]
      : t.k === 'lift' && t.a && t.b
        ? [0, 0.25, 0.5, 0.75, 1].map((u) => [lerp(t.a[0], t.b[0], u), lerp(t.a[1], t.b[1], u)])
        : t.sm?.s
          ? t.sm.s.filter((q, i) => i % 4 === 0).map((q) => [q.x, q.z])
          : [];
  const o = state.dyr.find(
    (o) => !o.væk && P1.some((q) => distanceBetween(...q, o.x, o.z) < ANIMALS[o.k].R * 0.9),
  );
  return o ? `Her bor ${ANIMALS[o.k].n.toLowerCase()}. De flytter, hvis du bygger her` : '';
};

// Sommer: skiftet, mountainbike og vandring
// Hvilken årstid der kommer nu: spillerens valg eller skiftevis vinter og sommer.
const nextSeasonKey = () =>
  state.valg === 's' || state.valg === 'v' ? state.valg : isSummerNow() ? 'v' : 's';

// Ser ved midnat, om sæsonen er slut, og gør klar til den næste.
function checkSeasonChange() {
  if (currentLevel()) {
    return;
  }
  const endingSeason = currentSeason();
  const daysPlayed = state.day - endingSeason.d0;
  if (!state.skift && daysPlayed < seasonLength()) {
    return;
  }
  const nextKey = state.skift || nextSeasonKey();
  state.gl = { k: endingSeason.k, dage: daysPlayed };
  state.skift = null;
  if (nextKey !== endingSeason.k) {
    state.byt = 1;
    if (state.vip?.st === 'her') {
      finishVipVisit();
    }
    if (state.vip?.st === 'meldt') {
      state.vip = null;
    }
    state.ev = state.ev.filter((e) => e.done);
    if (state.ol && state.ol.st !== 'slut') {
      state.ol = null;
    }
    state.ons = [];
    state.show = null;
  }
  state.sæ = { k: nextKey, d0: state.day, n: endingSeason.n + 1 };
  state.nwx = null;
}

// Knappen, der springer resten af sæsonen over ved at stille uret til lige før midnat.
function endSeasonNow() {
  if (race || activeShow || (state.ol && state.ol.st !== 'slut')) {
    return toast('Vent, til stævnet eller showet er slut', 'bad');
  }
  state.skift = isSummerNow() ? 'v' : 's';
  closeSheet();
  state.h = 23.99;
  speed = 1;
  updateSpeedButtons();
}

// Skifter årstid ved at gemme spillet og indlæse det igen med det andet sæt ruter.
function performSeasonChange() {
  const p = packGame();
  const v = { x: cameraView.x, z: cameraView.z, dist: cameraView.dist, yaw: cameraView.yaw };
  p.h = 6.7;
  closeSheet();
  seasonJustChanged = true;
  loadGame(state.slot, p);
  seasonJustChanged = false;
  playing = true;
  Object.assign(cameraView, v);
  speed = 0;
  updateSpeedButtons();
  Lyd.fx('sejr');
  saveGame(true);
  openSheet('slut');
}

// Sand, mens spillet bliver indlæst igen på grund af et skift af årstid.
let seasonJustChanged = false;

// Sætter årstiden: bytter ruter, skifter sne eller græs og retter navnene.
function applySeason(o) {
  const d = o?.day || 1;
  state.day = d;
  state.sæ = o?.sæ || { k: 'v', d0: 1 + 30 * Math.floor((d - 1) / 30), n: 1 + Math.floor((d - 1) / 30) };
  if (o?.byt) {
    const q = o.pistes;
    o.pistes = o.hvile || [];
    o.hvile = q;
    delete o.byt;
  }
  summerMode = isSummerNow();
  THAW.g.value = summerMode ? 1 : 0;
  THAW.v.value = seasonJustChanged
    ? summerMode
      ? -10
      : 0.9 * startAreaTop
    : summerMode
      ? 0.93 * startAreaTop
      : -20;
  for (const [o, v, s] of SEASON_NAMES) {
    Object.assign(o, summerMode ? s : v);
  }
  drawnPistesKey = '';
}

// Ting, der hedder noget andet om sommeren, fx bliver skøjtebanen til friluftsbad.
const SEASON_NAMES = [
  [
    BUILDING_TYPES.leje,
    { n: BUILDING_TYPES.leje.n, i: BUILDING_TYPES.leje.i },
    { n: 'Cykeludlejning', i: 'Til gæster uden egen mountainbike' },
  ],
  [
    BUILDING_TYPES.skole,
    { n: BUILDING_TYPES.skole.n, i: BUILDING_TYPES.skole.i },
    { n: 'Cykelskole', i: 'Lærer begyndere at køre i terræn' },
  ],
  [
    BUILDING_TYPES.skojte,
    { n: BUILDING_TYPES.skojte.n, i: BUILDING_TYPES.skojte.i },
    { n: 'Friluftsbad', i: 'Skøjtebanen er blevet til et bad for sommeren' },
  ],
  [
    STAFF_TYPES.prep,
    { n: STAFF_TYPES.prep.n, i: STAFF_TYPES.prep.i },
    { n: 'Rutefolk', i: 'Holder mountainbike-ruterne glatte og sikre' },
  ],
  [
    STAFF_TYPES.red,
    { n: STAFF_TYPES.red.n, i: STAFF_TYPES.red.i },
    { n: 'Reddere', i: 'Henter gæster, der er faldet på cyklen' },
  ],
  [
    COMPLAINTS,
    { sne: COMPLAINTS.sne, svær: COMPLAINTS.svær, let: COMPLAINTS.let, leje: COMPLAINTS.leje },
    {
      sne: 'Ruten er hullet og slidt',
      svær: 'Ruterne er for svære til mig',
      let: 'Ruterne er for nemme til mig',
      leje: 'Jeg kan ikke leje en cykel her',
    },
  ],
];

// Navne, som nye mountainbike-ruter kan få.
const BIKE_TRAIL_NAMES = [
  'Rodstien',
  'Hjulsporet',
  'Grævlingen',
  'Svinget',
  'Stenbrud',
  'Kædesavs',
  'Mudderkongen',
  'Egernet',
  'Bremsespor',
  'Flyveturen',
  'Granstien',
  'Bækken',
  'Kløften',
  'Styrtet',
  'Ormen',
  'Solsvinget',
];

// Det, glade gæster siger efter en god cykeltur.
const BIKE_TRAIL_PRAISE = [
  'Sikke nogle fede sving!',
  'Hoppet på midten er vildt',
  'Endnu en tur!',
  'Ruten er helt perfekt i dag',
  'Mudder i hele ansigtet!',
];

// Farver på gæsternes shorts om sommeren.
const SHORTS_COLORS = ['#b99a6b', '#5b6b52', '#39485a', '#8b8f94'].map((c) => new three.Color(c));

// Om gæsten sidder på cyklen, enten på ruten eller i en slæbelift.
const isOnBike = (g, st) =>
  !g.xc && (st === 'ski' || (st === 'ride' && g.lift && LIFT_TYPES[g.lift.type].k === 'drag'));

// Vælger figurens stilling om sommeren.
const summerPose = (g, st, lk, p) =>
  st === 'ski' || (st === 'ride' && lk === 'drag')
    ? 'cykel'
    : st === 'ride'
      ? p
      : st === 'xc'
        ? g.pau > 0
          ? 'stand'
          : (animationTime * 1.3 + g.off) % 1 < 0.5
            ? 'xcA'
            : 'xcB'
        : ['down', 'sled', 'plop', 'sit'].includes(st)
          ? p
          : 'stand';

// Om gæsten kører på cyklen, trækker den eller ikke har den med.
const summerGear = (g, st) =>
  g.staff || g.xc || !g.gear
    ? ''
    : isOnBike(g, st)
      ? 'cykel'
      : ['walk', 'idle', 'queue', 'board', 'off'].includes(st) && !(g.y < 1 && state.h > 17)
        ? 'træk'
        : '';

// Formen på en mountainbike.
const bikeGeometry = buildGeometry((b) => {
  const D = 0x23282d;
  const K = SNOW;
  const A = vector3(0, 0.42, -0.64);
  const F = vector3(0, 0.42, 0.68);
  const C = vector3(0, 0.44, -0.08);
  const H1 = vector3(0, 1.06, 0.43);
  const S1 = vector3(0, 1.02, -0.26);
  for (const q of [A, F]) {
    b.at(new three.TorusGeometry(0.38, 0.055, 6, 16), D, q.x, q.y, q.z, 0, Math.PI / 2);
    b.at(new three.CylinderGeometry(0.06, 0.06, 0.14, 6), 0x9aa3ab, q.x, q.y, q.z, 0, 0, Math.PI / 2);
  }
  b.beam(A, C, 0.035, K);
  b.beam(A, S1, 0.03, K);
  b.beam(C, S1, 0.04, K);
  b.beam(C, H1, 0.05, K);
  b.beam(S1, H1, 0.045, K);
  b.beam(H1, F, 0.045, D);
  b.beam(H1, vector3(0, 1.22, 0.4), 0.035, D);
  b.beam(vector3(-0.38, 1.22, 0.4), vector3(0.38, 1.22, 0.4), 0.035, D);
  b.rb(0.17, 0.07, 0.34, 0, 1.08, -0.3, D, 0.03);
  b.box(0.42, 0.04, 0.11, 0, 0.4, -0.08, D);
});

// Tegner alle cykler på én gang.
const bikeMeshes = makeInstancedMesh(bikeGeometry, true);

tintedMeshes.push(bikeMeshes);

bikeMeshes.setColorAt(0, new three.Color(1, 1, 1));

allFigureMeshes.push(bikeMeshes);

if (bikeMeshes.lo) {
  allFigureMeshes.push(bikeMeshes.lo);
}

// Kørslen på en mountainbike-rute: hop, træbroer og sving med hældning
// Flytter en gæst på cykelruten med hop, træbroer og hældning i svingene.
function updateBikeRide(guest, trail, dt) {
  const i = clamp(Math.round((guest.d / trail.len) * (trail.s.length - 1)), 0, trail.s.length - 1);
  const curve = trail.s[i].cv || 0;
  const x = curvePoint.x - curvePoint.tz * Math.sin(guest.d * 0.3 + guest.off) * 0.3;
  const z = curvePoint.z + curvePoint.tx * Math.sin(guest.d * 0.3 + guest.off) * 0.3;
  const blendIn = guest.blend * guest.blend * (3 - 2 * guest.blend);
  guest.v *= 1 - Math.min(0.5, Math.abs(curve) * 1.3) * dt;
  let jumpHeight = 0;
  for (const jumpDistance of trail.hopd || []) {
    const s = guest.d - jumpDistance;
    if (s > -2.6 && s <= 0) {
      jumpHeight = 0.75 * (1 + s / 2.6);
    } else if (s > 0 && s < 8) {
      const u = s / 8;
      jumpHeight = 0.75 * (1 - u) + [0.15, 0.7, 1.7, 2.5][guest.sk] * 4 * u * (1 - u);
    }
  }
  for (const bridge of trail.bro || []) {
    if (guest.d > bridge[0] && guest.d < bridge[1]) {
      jumpHeight = Math.max(
        jumpHeight,
        1.05 * clamp(Math.min(guest.d - bridge[0], bridge[1] - guest.d) / 2.6),
      );
    }
  }
  guest.x = lerp(curvePoint.x + guest.x0, x, blendIn);
  guest.z = lerp(curvePoint.z + guest.z0, z, blendIn);
  guest.y = heightAt(guest.x, guest.z) + 0.08 + jumpHeight;
  guest.yaw = Math.atan2(curvePoint.tx, curvePoint.tz);
  guest.lean = lerp(guest.lean || 0, clamp(curve * 5, -0.55, 0.55), clamp(dt * 7));
  guest.luft = 0;
}

// Vandrerne går i deres eget tempo og stopper ved det, der er værd at se
// Steder, vandrerne stopper ved: hvad de siger, og hvor meget humøret stiger.
const HIKING_SIGHTS = {
  udsigt: ['Sikke en udsigt! Man kan se hele dalen', 7],
  sø: ['Vandet er så klart og iskoldt', 7],
  scene: ['De øver til koncerten i aften', 3],
  cafe: ['En kop kaffe på bjerget er det bedste', 5],
  restaurant: ['Vi fortjener en god frokost', 5],
  baal: ['Vi griller pølser over bålet', 5],
};

// Finder de seværdigheder, der ligger tæt nok på hver vandresti.
function linkSightsToTrails() {
  for (const p of state.paths) {
    if (p.t === 'vandre') {
      p.mål = [];
      for (const b of state.b) {
        if (!HIKING_SIGHTS[b.t]) {
          continue;
        }
        let m = BUILDING_TYPES[b.t].r + 13;
        let d = -1;
        for (const q of p.s) {
          const e = distanceBetween(q.x, q.z, b.x, b.z);
          if (e < m) {
            m = e;
            d = q.d;
          }
        }
        if (d >= 0) {
          p.mål.push({ d: clamp(d, 1, p.len - 1), b });
        }
      }
      if (p.mesh) {
        p.mesh.visible = summerMode;
      }
    }
  }
}

// Flytter en vandrer, lader den holde pause ved seværdigheder og afslutter turen.
function updateHiker(guest, trail, dt) {
  if (trail.ev) {
    pointOnPiste(trail, guest.d, curvePoint);
    const sideOffset = (guest.id % 2 ? 1 : -1) * (trackLift(trail, guest.d) > 0 ? 0.9 : 2.8);
    guest.v = 0;
    guest.x = lerp(guest.x, curvePoint.x - curvePoint.tz * sideOffset, clamp(dt * 2));
    guest.z = lerp(guest.z, curvePoint.z + curvePoint.tx * sideOffset, clamp(dt * 2));
    guest.y = trackSurfaceHeight(trail, guest.d, guest.x, guest.z) + 0.05;
    guest.yaw = Math.atan2(curvePoint.tz * sideOffset, -curvePoint.tx * sideOffset);
    guest.pau = 0.2;
    guest.say = 'Heja, heja!';
    return;
  }
  if (guest.pau > 0) {
    guest.pau -= dt;
    guest.v = 0;
    return;
  }
  const steepness =
    trail.s[clamp(Math.round((guest.d / trail.len) * (trail.s.length - 1)), 0, trail.s.length - 1)].sl;
  const previousDistance = guest.d;
  const isRoundTrip = isLoop(trail);
  if (guest.vip && !guest.helt) {
    guest.helt = 1;
    const tripLength = isRoundTrip
      ? trail.len
      : Math.min(trail.len, Math.max(40, ...(trail.mål || []).map((sight) => sight.d + 4)));
    guest.tot = guest.left = tripLength * (isRoundTrip ? 1 : 2);
  }
  guest.v = lerp(guest.v, clamp(5 - Math.abs(steepness) * 4.5, 2, 5) * (guest.vip ? 1.25 : 1), clamp(dt * 2));
  guest.d += guest.v * guest.dir * dt;
  guest.left -= guest.v * dt;
  if (isRoundTrip) {
    guest.d = (guest.d + trail.len) % trail.len;
  } else {
    if (guest.d >= trail.len || guest.d <= 0) {
      guest.d = clamp(guest.d, 0, trail.len);
      guest.dir *= -1;
      guest.vendt = 1;
    } else if (!guest.vendt && guest.left < guest.tot / 2) {
      guest.dir *= -1;
      guest.vendt = 1;
    }
  }
  pointOnPiste(trail, guest.d, curvePoint);
  const sideOffset = guest.xo * 0.45 * guest.dir;
  guest.x = curvePoint.x - curvePoint.tz * sideOffset;
  guest.z = curvePoint.z + curvePoint.tx * sideOffset;
  guest.tun = isInTunnel(trail, guest.d);
  guest.y = trackSurfaceHeight(trail, guest.d, guest.x, guest.z) + 0.1;
  guest.yaw = Math.atan2(curvePoint.tx * guest.dir, curvePoint.tz * guest.dir);
  for (const sight of trail.mål || []) {
    if (
      (previousDistance - sight.d) * (guest.d - sight.d) <= 0 &&
      Math.abs(previousDistance - guest.d) < 5 &&
      !guest.set?.has(sight.b) &&
      state.b.includes(sight.b)
    ) {
      (guest.set = guest.set || new Set()).add(sight.b);
      const sightInfo = HIKING_SIGHTS[sight.b.t];
      guest.pau = randomRange(3.5, 7);
      guest.yaw = Math.atan2(sight.b.x - guest.x, sight.b.z - guest.z);
      guest.mood = clamp(guest.mood + sightInfo[1], 0, 100);
      guest.say = sightInfo[0];
      sight.b.vis++;
      if (guest.vip && state.vip?.L) {
        (state.vip.L.m = state.vip.L.m || []).push(sight.b.t);
      }
      if (['cafe', 'restaurant'].includes(sight.b.t)) {
        const price = BUILDING_TYPES[sight.b.t].price || 70;
        earn('Mad og drikke', price);
        sight.b.sum += price;
        guest.spent += price;
        guest.hun = 5;
      }
      break;
    }
  }
  if (guest.left <= 0) {
    trail.rode++;
    if (guest.vip && state.vip?.L) {
      state.vip.L.gå = 1;
      guest.helt = 0;
    }
    const trailKey = (trail.t + trail.len) | 0;
    guest.rides[trailKey] = (guest.rides[trailKey] || 0) + 1;
    guest.en -= 22;
    guest.hun += 12;
    guest.mood = clamp(guest.mood + 7 + (guest.set?.size || 0) * 2, 0, 100);
    if (!guest.set?.size) {
      guest.say = [
        'Dejlig tur, men der var ikke så meget at se',
        'Så stille og smukt',
        'Benene kan mærke det nu',
      ][randomRange(3) | 0];
    } else if (Math.random() < 0.5) {
      guest.say = 'Den smukkeste vandretur, jeg har gået';
    }
    guest.pau = 0;
    decideNextActivity(guest);
  }
}

// Første sommer: spillet kan selv tegne en cykelrute og en vandresti
// Tegner selv op til to cykelruter og en vandresti til den første sommer.
function createStarterTrails() {
  let bikeTrailCount = 0;
  let hikingTrailCount = 0;
  const highLifts = state.lifts
    .filter((lift) => LIFT_TYPES[lift.type].k !== 'mat' && heightAt(...lift.b) - heightAt(...lift.a) > 14)
    .sort(
      (a, b) =>
        (heightAt(...b.b) - heightAt(...b.a) < 110 ? 0 : 1) -
          (heightAt(...a.b) - heightAt(...a.a) < 110 ? 0 : 1) || b.len - a.len,
    );
  state.b.forEach(() => 0);
  const usedLifts = [];
  for (const lift of highLifts) {
    if (bikeTrailCount > 1) {
      break;
    }
    if (
      usedLifts.some(
        (o) => distanceBetween(...o.a, ...lift.a) < 26 && distanceBetween(...o.b, ...lift.b) < 26,
      )
    ) {
      continue;
    }
    let bestPoints = null;
    let bestScore = 1e9;
    for (const side of [-1, 1]) {
      for (const lt of [true, false]) {
        const a = [
          lift.b[0] + lift.dx * 3 - lift.dz * side * 6,
          lift.b[1] + lift.dz * 3 + lift.dx * side * 6,
        ];
        const q = findRouteToLift(lift, a, 3.2, lt);
        if (!q) {
          continue;
        }
        const P = [a, ...q];
        if (P.some((p, i) => i && heightAt(...p) > heightAt(...P[i - 1]) + 2.5)) {
          continue;
        }
        const sampledTrail = samplePiste(P);
        if (sampledTrail.s.some((q, i) => i % 2 === 0 && hitsBuilding(q.x, q.z, 1.2))) {
          continue;
        }
        const trailScore =
          (bikeTrailCount
            ? Math.abs(sampledTrail.diff - 2) * 40 + (sampledTrail.diff > 2 ? 80 : 0)
            : sampledTrail.diff * 70 + (sampledTrail.diff > 2 ? 100 : 0)) +
          Math.max(0, sampledTrail.len - 300) * 0.15;
        if (trailScore < bestScore) {
          bestScore = trailScore;
          bestPoints = P;
        }
      }
    }
    if (bestPoints && bestScore < 420) {
      addPiste({ pts: bestPoints, mtb: 1 });
      usedLifts.push(lift);
      bikeTrailCount++;
      refreshNetwork();
    }
  }
  for (let i = 0; i < 140 && !hikingTrailCount; i++) {
    const a = randomRange(6.283);
    const P = [randomRange(-1, 1) * 130, randomRange(-130, 30)];
    const y = heightAt(...P);
    if (
      y < 18 ||
      y > 75 ||
      !isInBuildArea(P) ||
      state.pistes.some((p) => isInsideTrack(...P, [p], 3)) ||
      state.b.some((b) => distanceBetween(b.x, b.z, ...P) < BUILDING_TYPES[b.t].r + 6) ||
      state.lifts.some(
        (lift) => distanceBetween(...P, ...lift.a) < 12 || distanceBetween(...P, ...lift.b) < 12,
      )
    ) {
      continue;
    }
    const villagePoint = [(P[0] < 0 ? -1 : 1) * randomRange(28, 60), randomRange(50, 64)];
    if (
      state.b.some((b) => distanceBetween(b.x, b.z, ...villagePoint) < BUILDING_TYPES[b.t].r + 3) ||
      isInsideTrack(...villagePoint, streets(), 1.5)
    ) {
      continue;
    }
    const q = findRouteDown(P, villagePoint, 2, true);
    if (!q) {
      continue;
    }
    const pts = [P, ...q].reverse();
    const hikingTrail = makePath({ t: 'vandre', pts });
    if (
      hikingTrail.len < 70 ||
      hikingTrail.len > 420 ||
      pathErrors(hikingTrail, 'vandre').length ||
      state.lifts.some((lift) =>
        hikingTrail.s.some(
          (q) => distanceBetween(q.x, q.z, ...lift.a) < 15 || distanceBetween(q.x, q.z, ...lift.b) < 11,
        ),
      )
    ) {
      continue;
    }
    addPath({ t: 'vandre', pts });
    hikingTrailCount = 1;
    refreshNetwork();
  }
  state.autoR = 1;
  planDay();
  saveGame();
  toast(
    bikeTrailCount || hikingTrailCount
      ? `Klar til sommer: ${bikeTrailCount} ${bikeTrailCount === 1 ? 'cykelrute' : 'cykelruter'} og ${hikingTrailCount} vandresti`
      : 'Der var ikke plads til en rute. Tegn den selv under Byg',
    bikeTrailCount || hikingTrailCount ? '' : 'bad',
  );
}

// Blomster og køer på engene
// Alle blomster på engene.
let flowerMeshes = null;

// Hvor køerne græsser: sted, retning og nummer i flokken.
let cows = [];

// Tegner alle køer på én gang.
let cowMeshes = null;

// Sætter blomster og køer på engene om sommeren og fjerner dem igen om vinteren.
function placeSummerScenery() {
  if (flowerMeshes) {
    scene.remove(flowerMeshes);
    flowerMeshes.dispose?.();
    flowerMeshes = null;
  }
  cows = [];
  if (cowMeshes) {
    cowMeshes.count = 0;
  }
  if (!summerMode) {
    return;
  }
  const avoidAreas = [...state.pistes, ...streets()];
  const maxFlowers = lowPoly ? 500 : 1100;
  const flowerGeometry = buildGeometry((b) => {
    b.cyl(0.02, 0.02, 0.42, 0, 0, 0, 0x3f8a2d, 4);
    b.at(new three.SphereGeometry(0.15, 6, 4), SNOW, 0, 0.46, 0);
  });
  flowerMeshes = new three.InstancedMesh(flowerGeometry, modelMaterial, maxFlowers);
  let flowerCount = 0;
  const flowerColors = ['#ffffff', '#ffd84d', '#e05592', '#8a6be0', '#ff7a3c'].map((c) => new three.Color(c));
  for (let i = 0; i < maxFlowers * 6 && flowerCount < maxFlowers; i++) {
    const patchX = randomRange(worldLeft + 30, -worldLeft - 30);
    const patchZ = randomRange(worldBack + 60, 150);
    if (
      !isInBuildArea([patchX, patchZ]) ||
      heightAt(patchX, patchZ) > startAreaTop * 0.6 ||
      slopeAt(patchX, patchZ) > 0.6 ||
      isInsideTrack(patchX, patchZ, avoidAreas, 2) ||
      state.b.some((b) => distanceBetween(b.x, b.z, patchX, patchZ) < BUILDING_TYPES[b.t].r + 2) ||
      Math.abs(patchZ - 100) < 7
    ) {
      continue;
    }
    const c = flowerColors[randomRange(5) | 0];
    for (let j = 0; j < 9 && flowerCount < maxFlowers; j++) {
      const x = patchX + randomRange(-2.5, 2.5);
      const z = patchZ + randomRange(-2.5, 2.5);
      if (isInsideTrack(x, z, avoidAreas, 0.6)) {
        continue;
      }
      dummyObject.position.set(x, heightAt(x, z) - 0.05, z);
      dummyObject.rotation.set(0, randomRange(6), 0);
      dummyObject.scale.setScalar(randomRange(0.9, 1.7));
      dummyObject.updateMatrix();
      flowerMeshes.setMatrixAt(flowerCount, dummyObject.matrix);
      flowerMeshes.setColorAt(flowerCount++, c);
    }
  }
  flowerMeshes.count = flowerCount;
  flowerMeshes.frustumCulled = false;
  flowerMeshes.receiveShadow = true;
  scene.add(flowerMeshes);
  dummyObject.scale.setScalar(1);
  dummyObject.rotation.set(0, 0, 0);
  for (let i = 0; i < 400 && cows.length < 14; i++) {
    const x = randomRange(worldLeft + 40, -worldLeft - 40);
    const z = randomRange(-120, 140);
    const y = heightAt(x, z);
    if (
      y > 70 ||
      slopeAt(x, z) > 0.34 ||
      !isInBuildArea([x, z]) ||
      Math.abs(z - 100) < 16 ||
      (state.tog && z > 150) ||
      !isFreeGround(x, z, 9)
    ) {
      continue;
    }
    for (let j = 0; j < 4; j++) {
      cows.push([x + randomRange(-5, 5), z + randomRange(-5, 5), randomRange(6), j]);
    }
  }
}

// Lader køerne gå lidt rundt og græsse.
function drawCows() {
  if (!summerMode || !playing || !cows.length) {
    if (cowMeshes) {
      cowMeshes.visible = false;
    }
    return;
  }
  if (!cowMeshes) {
    cowMeshes = new three.InstancedMesh(
      buildGeometry((b) => {
        buildAnimalBody(b, { L: 2, H: 1.05, t: 0.48, c: 0xf1ece2, hv: 0xe9b7a0, hl: 0.32, be: 0xd8d0c2 });
        for (const [x, y, z, r] of [
          [0.3, 1.35, 0.3, 0.33],
          [-0.33, 1.25, -0.5, 0.36],
          [0.2, 1.45, -0.75, 0.26],
          [0, 1.78, 1.3, 0.23],
        ]) {
          b.at(new three.SphereGeometry(r, 7, 5), 0x4a2f20, x, y, z);
        }
        for (const s of [-1, 1]) {
          b.beam(vector3(s * 0.14, 1.98, 1.3), vector3(s * 0.34, 2.2, 1.34), 0.045, 0xe6dcc6);
        }
        b.at(new three.SphereGeometry(0.2, 7, 5), 0xe9a99a, 0, 0.72, -0.5);
        b.at(new three.SphereGeometry(0.11, 6, 5), 0xf0b323, 0, 1.18, 1.25);
      }),
      modelMaterial,
      20,
    );
    cowMeshes.castShadow = true;
    cowMeshes.frustumCulled = false;
    scene.add(cowMeshes);
  }
  let cowCount = 0;
  for (const [x, z, a, cowNumber] of cows) {
    if (cowCount >= 20) {
      break;
    }
    const u = animationTime * 0.05 + cowNumber * 0.39 + a;
    const stepNumber = Math.floor(u);
    const progress = clamp((u - stepNumber) * 4);
    const grazingSpot = (q) => [x + (hash(q, cowNumber, 3) - 0.5) * 6, z + (hash(q, cowNumber, 5) - 0.5) * 6];
    const fromSpot = grazingSpot(stepNumber);
    const toSpot = grazingSpot(stepNumber + 1);
    const cowX = lerp(fromSpot[0], toSpot[0], progress);
    const cowZ = lerp(fromSpot[1], toSpot[1], progress);
    dummyObject.position.set(cowX, heightAt(cowX, cowZ), cowZ);
    dummyObject.rotation.set(
      progress >= 1 ? 0.07 * Math.sin(animationTime * 0.8 + cowNumber) : 0,
      Math.atan2(toSpot[0] - fromSpot[0], toSpot[1] - fromSpot[1]),
      0,
    );
    dummyObject.scale.setScalar(1);
    dummyObject.updateMatrix();
    cowMeshes.setMatrixAt(cowCount++, dummyObject.matrix);
  }
  dummyObject.rotation.set(0, 0, 0);
  cowMeshes.count = cowCount;
  cowMeshes.visible = true;
  cowMeshes.instanceMatrix.needsUpdate = true;
}

// Den del af menuen, hvor man vælger vinter, sommer eller begge dele.
const seasonChoiceHtml = () =>
  currentLevel()
    ? ''
    : '<h3>Vinter eller sommer</h3><div class="tabs three">' +
      [
        ['auto', 'Automatisk'],
        ['v', 'Kun vinter'],
        ['s', 'Kun sommer'],
      ]
        .map(
          (q) =>
            `<button data-valg="${q[0]}" ${pressedAttribute(state.valg || 'auto', q[0])}>${q[1]}</button>`,
        )
        .join('') +
      '</div><p class="note">' +
      {
        auto: 'Efter 30 vinterdage kommer 20 sommerdage, og så vinter igen.',
        v: 'Når sæsonen slutter, begynder en ny vinter.',
        s: 'Når sæsonen slutter, begynder en ny sommer.',
      }[state.valg || 'auto'] +
      `</p><div class="act"><button data-a="byt">Gå til ${isSummerNow() ? 'vinter' : 'sommer'} nu</button>` +
      `</div><p class="note">Så springes resten af denne sæson over. Dine ${isSummerNow() ? 'cykelruter' : 'skiløjper'} bliver gemt til næste gang.</p>`;

// Teksten, når sommeren begynder, med en knap, der kan lave de første ruter.
const summerStartHtml = () =>
  !state.pistes.length
    ? '<p>Bjerget er grønt, ' +
      'og dine skiløjper ligger klar til næste vinter. Nu skal du bruge ruter til cykler og vandrere.</p>' +
      (state.autoR
        ? ''
        : '<div class="act"><button class="go" data-a="autor">Lav de første ruter for mig</button>' +
          '</div>')
    : '<p>Bjerget er grønt igen, og dine ruter fra sidste sommer er åbne.</p>';
