/*
  Alle lifte og, til sidst, kameraet og det, man peger på.
  Liftslags: g = gruppe, k = slags, th = mastehøjde, sp = afstand mellem vogne, cap = pladser, v = fart, max = største længde, sz = kabinens mål, hold = ventetid ved stationen, span = afstand mellem master.
  Penge: base = grundpris, per = pris pr. meter, run = drift pr. dag, op = personale, dr = tiltrækning af gæster, fv = hvor meget liftkortet må koste ekstra.
  En lift: a = bund, b = top, pts = kablets punkter, cars = vogne, off = hvor langt vognene er nået, up = opgraderinger, look = købt farve.
*/

// Lifte
// K = slags, cap = pladser, sp = afstand mellem vogne, v = fart, max = længste længde, dr = hvor mange gæster den trækker til
// Grupperne i byggemenuen for lifte.
const LIFT_GROUPS = { sm: 'Små lifte', ch: 'Stolelifte', go: 'Gondoler', xl: 'Svævebaner og skinnebaner' };

// Alle lifte med priser, fart og mål.
const LIFT_TYPES = {
  baand: {
    g: 'sm',
    k: 'mat',
    name: 'Rullebånd',
    th: 0.3,
    sp: 1.9,
    cap: 1,
    v: 2.4,
    max: 48,
    base: 12e3,
    per: 160,
    op: 1,
    run: 400,
    dr: 16,
    fv: 12,
    info: 'Til de allerførste sving',
  },
  drag: {
    g: 'sm',
    k: 'drag',
    name: 'Tallerkenlift',
    th: 4.6,
    sp: 5.5,
    cap: 1,
    v: 4.6,
    max: 110,
    base: 25e3,
    per: 220,
    op: 1,
    run: 900,
    dr: 38,
    fv: 35,
    info: 'Billig træklift til én',
  },
  tbar: {
    g: 'sm',
    k: 'drag',
    name: 'Ankerlift',
    th: 4.9,
    sp: 6.2,
    cap: 2,
    v: 5,
    max: 160,
    base: 38e3,
    per: 290,
    op: 1,
    run: 1200,
    dr: 46,
    fv: 45,
    info: 'Træklift til to ad gangen',
  },
  chair2: {
    g: 'ch',
    k: 'chair',
    name: '2-stolelift',
    col: 0x2e7d5b,
    th: 7.4,
    sp: 8,
    cap: 2,
    v: 5.6,
    max: 170,
    base: 45e3,
    per: 370,
    op: 1,
    run: 1600,
    dr: 50,
    fv: 60,
    info: 'Rolig og hyggelig klassiker',
  },
  chair: {
    g: 'ch',
    k: 'chair',
    name: '3-stolelift',
    col: 0x1c5d99,
    th: 8,
    sp: 9,
    cap: 3,
    v: 6.6,
    max: 200,
    base: 60e3,
    per: 450,
    op: 2,
    run: 2200,
    dr: 60,
    fv: 75,
    info: 'God til de fleste løjper',
  },
  chair4: {
    g: 'ch',
    k: 'chair',
    name: '4-stolelift',
    col: 0x7a3fa0,
    th: 8.4,
    sp: 9.5,
    cap: 4,
    v: 8,
    max: 240,
    base: 85e3,
    per: 560,
    op: 2,
    run: 2900,
    dr: 68,
    fv: 88,
    info: 'Hurtig ekspreslift',
  },
  chair6: {
    g: 'ch',
    k: 'chair',
    name: '6-stolelift',
    col: 0xd3222c,
    bub: 0xf08a24,
    th: 9,
    sp: 10.5,
    cap: 6,
    v: 9,
    max: 290,
    base: 125e3,
    per: 700,
    op: 3,
    run: 3900,
    dr: 78,
    fv: 105,
    info: 'Med vindskærm. Sluger køen',
  },
  chair8: {
    g: 'ch',
    k: 'chair',
    name: '8-stolelift',
    col: 0x27313c,
    bub: 0x2f8fd6,
    th: 9.6,
    sp: 11.5,
    cap: 8,
    v: 9.6,
    max: 320,
    base: 170e3,
    per: 850,
    op: 3,
    run: 4900,
    dr: 88,
    fv: 120,
    info: 'Den største stol. Bred og hurtig',
  },
  gon4: {
    g: 'go',
    k: 'gondola',
    name: 'Lille gondol',
    col: 0xf0b323,
    sz: [2, 2.3, 2.1],
    th: 10,
    sp: 11,
    cap: 4,
    v: 9,
    max: 270,
    base: 95e3,
    per: 640,
    op: 2,
    run: 3300,
    dr: 70,
    fv: 105,
    info: 'Små gule kabiner til fire',
  },
  gondola: {
    g: 'go',
    k: 'gondola',
    name: 'Gondol',
    col: 0xd3222c,
    sz: [2.7, 2.75, 2.9],
    th: 11,
    sp: 17,
    cap: 8,
    v: 11,
    max: 340,
    base: 140e3,
    per: 850,
    op: 3,
    run: 4800,
    dr: 85,
    fv: 130,
    info: 'Lun og hurtig',
  },
  gon10: {
    g: 'go',
    k: 'gondola',
    name: 'Stor gondol',
    col: 0x1c6fd0,
    sz: [3.1, 3, 3.4],
    th: 12,
    sp: 16,
    cap: 10,
    v: 12.5,
    max: 400,
    base: 195e3,
    per: 1000,
    op: 3,
    run: 6200,
    dr: 98,
    fv: 150,
    info: 'Flere og hurtigere kabiner',
  },
  gon3s: {
    g: 'go',
    k: 'gondola',
    name: '3S-gondol',
    col: 0xf4f6f7,
    sz: [4.2, 3.5, 5.6],
    th: 19,
    sp: 36,
    cap: 28,
    v: 15,
    max: 520,
    base: 360e3,
    per: 1500,
    op: 4,
    run: 9800,
    dr: 125,
    fv: 190,
    span: 85,
    info: 'Kæmpekabiner på tre kabler med få, høje master',
  },
  tram: {
    g: 'xl',
    k: 'tram',
    name: 'Svævebane',
    col: 0xd3222c,
    sz: [4, 3.4, 6],
    th: 21,
    cap: 40,
    v: 15,
    max: 520,
    hold: 4,
    base: 240e3,
    per: 1000,
    op: 3,
    run: 7000,
    dr: 105,
    fv: 170,
    span: 120,
    info: 'To kabiner skiftes til at køre op og ned',
  },
  tram100: {
    g: 'xl',
    k: 'tram',
    name: 'Stor svævebane',
    col: 0x1c5d99,
    sz: [5.4, 5.4, 8.5],
    th: 26,
    cap: 100,
    v: 17,
    max: 640,
    hold: 5,
    base: 430e3,
    per: 1450,
    op: 5,
    run: 12500,
    dr: 145,
    fv: 220,
    span: 150,
    info: 'To etager og plads til 100. Flyver over alt',
  },
  skraa: {
    g: 'xl',
    k: 'funi',
    name: 'Skråelevator',
    col: 0x2e7d5b,
    sz: [2.2, 2.4, 3.2],
    th: 0.9,
    cap: 12,
    v: 5.5,
    max: 80,
    hold: 2.5,
    base: 55e3,
    per: 480,
    op: 1,
    run: 1500,
    dr: 40,
    fv: 45,
    info: 'Lille skinnebane til korte, stejle stræk',
  },
  funi: {
    g: 'xl',
    k: 'funi',
    name: 'Kabelbane',
    col: 0xc9302c,
    sz: [3, 3.2, 11],
    th: 1.2,
    cap: 80,
    v: 13,
    max: 460,
    hold: 5,
    base: 300e3,
    per: 1450,
    op: 4,
    run: 9000,
    dr: 120,
    fv: 180,
    info: 'Tog på skinner. Kører i al slags vejr',
  },
};

// Har liften en lukket kabine, man går ind i?.
const hasCabin = (l) => ['gondola', 'tram', 'funi'].includes(LIFT_TYPES[l.type].k);

// Kan denne liftslags få den opgradering? Et rullebånd kan fx ikke få varme sæder.
const canUpgradeLift = (type, k) => {
  const q = LIFT_TYPES[type].k;
  return !(
    (k === 'komf' && (q === 'mat' || q === 'drag')) ||
    (k === 'vogne' && (q === 'tram' || q === 'funi' || q === 'mat')) ||
    (k === 'vind' && (q === 'funi' || q === 'mat'))
  );
};

// Vogne
// Bygger en stol til en stolelift, eventuelt med vindskærm.
const chairGeometry = (liftType) =>
  buildGeometry((builder) => {
    const seatWidth = liftType.cap * 0.85 + 0.3;
    const sideX = seatWidth / 2 - 0.05;
    builder.cyl(0.07, 0.07, 2, 0, -2, 0, 0x7e8b93, 6);
    builder.rb(0.4, 0.25, 0.9, 0, -0.12, 0, 0x44525c, 0.08);
    builder.rb(seatWidth, 0.2, 0.95, 0, -3.15, 0.1, liftType.col, 0.09);
    builder.rb(seatWidth, 1, 0.2, 0, -3, -0.4, liftType.col, 0.09, 0, 0, -0.12);
    builder.cap(0.06, seatWidth - 0.15, 0, -2, -0.3, 0x7e8b93, 0, Math.PI / 2);
    for (const s of [-1, 1]) {
      builder.cap(0.05, 1, s * sideX, -2.5, -0.3, 0x7e8b93);
      builder.cap(0.05, 0.7, s * sideX, -2.62, 0.1, 0x7e8b93, Math.PI / 2);
    }
    builder.cap(0.05, seatWidth - 0.2, 0, -2.6, 0.6, 0xf0b323, 0, Math.PI / 2);
    for (let i = 1; i < liftType.cap; i++) {
      builder.box(0.05, 0.75, 0.06, i * 0.85 - liftType.cap * 0.425, -2.9, -0.27, 0x27313c);
    }
    if (liftType.bub) {
      for (let i = 0; i < 5; i++) {
        const angle = -0.5 + i * 0.42;
        builder.box(
          seatWidth + 0.12,
          0.07,
          0.5,
          0,
          -2.1 + Math.cos(angle) * 0.75 - 0.35,
          -0.3 + Math.sin(angle) * 1.05,
          liftType.bub,
          0,
          0,
          angle,
        );
      }
    }
  });

// Bygger en kabine til gondol, svævebane eller kabelbane.
const cabinGeometry = (liftType, hangerLength) =>
  buildGeometry((builder) => {
    const [width, height, depth] = liftType.sz;
    const roofY = -hangerLength;
    const floorY = roofY - height;
    const dark = 0x20384c;
    const trim = liftType.col === 0xf4f6f7 ? 0xd3222c : 0xf4f6f7;
    if (liftType.k !== 'funi') {
      builder.cyl(0.1, 0.1, hangerLength - 0.2, 0, roofY, 0, 0x7e8b93, 6);
      builder.rb(0.55, 0.35, Math.max(1.2, depth * 0.55), 0, -0.2, 0, 0x44525c, 0.1);
      if (hangerLength > 2) {
        for (const s of [-1, 1]) {
          builder.beam(
            vector3(0, -0.2, s * depth * 0.1),
            vector3(0, roofY + 0.1, s * depth * 0.36),
            0.08,
            0x7e8b93,
          );
        }
      }
    }
    builder.rb(width, height, depth, 0, floorY, 0, liftType.col, Math.min(0.5, width * 0.16));
    const floors = height > 5 ? 2 : 1;
    for (let floor = 0; floor < floors; floor++) {
      const windowY = floorY + (height / floors) * (floor + 0.42);
      const windowHeight = (height / floors) * 0.42;
      builder.rb(width + 0.08, windowHeight, depth - 0.7, 0, windowY, 0, dark, 0.12);
      builder.rb(width - 0.7, windowHeight, depth + 0.08, 0, windowY, 0, dark, 0.12);
      const windowCount = Math.round(depth / 1.5);
      for (let i = 1; i < windowCount; i++) {
        builder.box(
          width + 0.14,
          windowHeight,
          0.09,
          0,
          windowY,
          -depth / 2 + (i * depth) / windowCount,
          liftType.col,
        );
      }
    }
    builder.rb(width + 0.1, 0.3, depth - 0.5, 0, floorY + 0.32, 0, trim, 0.1);
    builder.rb(width - 0.35, 0.4, depth - 0.35, 0, roofY - 0.14, 0, SNOW, 0.18);
    if (liftType.k === 'gondola' && liftType.cap < 20) {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          builder.box(0.05, 1.4, 0.08, s * (width / 2 + 0.1), floorY + 0.3, -0.6 + i * 0.4, 0xf0b323);
        }
      }
    }
    if (liftType.k === 'funi') {
      for (const s of [-1, 1]) {
        for (const e of [-1, 1]) {
          builder.at(
            new three.CylinderGeometry(0.35, 0.35, 0.3, 12),
            0x222222,
            s * width * 0.36,
            floorY,
            e * depth * 0.34,
            0,
            Math.PI / 2,
          );
        }
      }
    }
  });

// Stangen på en slæbelift: længden, hvor langt den knækker bagud, og hvor langt bag vognen folk står.
const DRAG_BAR = { length: 2.7, hook: 0.66, behind: 1.26 };

// Bygger en tallerken eller et anker til en træklift.
const dragBarGeometry = (n) =>
  buildGeometry((b) => {
    b.cyl(0.035, 0.035, 2.6, 0, -2.6, 0, 0x333333, 5);
    b.cap(0.1, 0.4, 0, -0.4, 0, 0xd3222c);
    // Stangen knækker bagud, så tallerkenen eller bøjlen sidder bag ved folk
    b.beam(vector3(0, -2.58, 0), vector3(0, -DRAG_BAR.length, -DRAG_BAR.hook), 0.035, 0x333333);
    if (n === 1) {
      b.at(
        new three.CylinderGeometry(0.26, 0.26, 0.08, 12),
        0x27313c,
        0,
        -DRAG_BAR.length,
        -DRAG_BAR.hook,
        0,
        0,
        Math.PI / 2,
      );
    } else {
      b.cap(0.07, 1.7, 0, -DRAG_BAR.length, -DRAG_BAR.hook, 0x7a4a2b, 0, Math.PI / 2);
    }
  });

// Hvor langt rampen går forbi hjulet, og hvor langt før hjulet den begynder.
const RAMP_END = 5;
const RAMP_START = 2.4;

// Hvor højt rampen ved toppen er et sted på liften. Uden for rampen er svaret meget lavt.
function rampHeightAt(lift, along, across) {
  const { ramp } = lift;
  const u = (along - (lift.len - RAMP_START)) / (lift.w + RAMP_END + RAMP_START);
  if (!ramp || u < 0 || u > 1 || Math.abs(across + lift.w) > ramp.halfWidth) {
    return -1e9;
  }
  return lerp(ramp.top, ramp.end, Math.max(0, u - 0.2) / 0.8);
}

// Hvor langt kabinen hænger under kablet. Minus betyder, at den kører på skinner.
const HANGER_LENGTHS = { gon3s: 2.6, tram: 3.6, tram100: 4.2, skraa: -2.7, funi: -3.5 };

// Vælger og bygger den rigtige vogn til en lift.
const buildCarGeometry = (k, t) =>
  t.k === 'mat'
    ? buildGeometry((b) => b.rb(1.15, 0.08, 0.5, 0, 0, 0, 0xf0b323, 0.03))
    : t.k === 'drag'
      ? dragBarGeometry(t.cap)
      : t.k === 'chair'
        ? chairGeometry(t)
        : cabinGeometry(t, HANGER_LENGTHS[k] ?? 1.65);

// Færdige vogne til hver liftslags.
const CAR_GEOMETRIES = Object.fromEntries(
  Object.entries(LIFT_TYPES).map(([k, t]) => [k, buildCarGeometry(k, t)]),
);

// Vogne i købte farver, som kun bygges én gang.
const PAINTED_CARS = {};

// Vogne i en købt farve bygges én gang og gemmes
// Liftens oplysninger med den farve, spilleren har købt.
const liftTypeWithLook = (l) =>
  l.look
    ? {
        ...LIFT_TYPES[l.type],
        col: l.look.col,
        ...(LIFT_TYPES[l.type].bub ? { bub: l.look.bub || LIFT_TYPES[l.type].bub } : {}),
      }
    : LIFT_TYPES[l.type];

// Finder den vogn, en bestemt lift skal bruge.
function carGeometryFor(l) {
  if (!l.look || ['mat', 'drag'].includes(LIFT_TYPES[l.type].k)) {
    return CAR_GEOMETRIES[l.type];
  }
  const k = l.type + l.look.id;
  if (!PAINTED_CARS[k]) {
    PAINTED_CARS[k] = buildCarGeometry(l.type, liftTypeWithLook(l));
    PAINTED_CARS[k].userData.fælles = true;
  }
  return PAINTED_CARS[k];
}

// Vognene deles af alle lifte af samme type og må aldrig smides væk
for (const k in CAR_GEOMETRIES) {
  CAR_GEOMETRIES[k].userData.fælles = true;
}

// Kører vognene rundt i en ring? Ellers kører to vogne frem og tilbage.
const isLoopLift = (K) => K === 'drag' || K === 'chair' || K === 'gondola';

// Rækkefølgen, når to lifte krydser: tallerkenlift nederst, så stolelift, gondol og svævebane øverst
// Hvem går øverst, når to lifte krydser. Højeste tal ligger øverst.
const CROSSING_ORDER = { mat: 0, funi: 0, drag: 1, chair: 2, gondola: 3, tram: 4 };

// Liftens plads i rækkefølgen, når to lifte krydser.
const crossingRank = (l) => CROSSING_ORDER[LIFT_TYPES[l.type].k] * 1000 + LIFT_TYPES[l.type].cap;

// Hvor højt skal kablet være her for at gå fri af de andre lifte?
// Hvor højt skal kablet være her for at gå fri af de andre lifte?.
function clearanceHeight(l, x, z, low, w, andre) {
  let m = -1e9;
  for (const o of andre) {
    const px = x - o.a[0];
    const pz = z - o.a[1];
    const u = px * o.dx + pz * o.dz;
    const v = Math.abs(px * o.dz - pz * o.dx);
    if (v > w + o.w + 2.2 || u < -9 || u > o.len + 9) {
      continue;
    }
    const st = u < o.z0 + 4 ? o.pts[0] : u > o.len - o.z0 - 4 ? o.pts[o.pts.length - 1] : null;
    if (st) {
      m = Math.max(m, st.y + 3.8 + low);
    } else if (o.under) {
      m = Math.max(m, cableHeight(o, clamp(u, 0, o.len), {}) + low + 1);
    }
  }
  return m;
}

// Sætter projektører på masterne og lygtepæle ved stationerne på en lift med lys til aftenen.
function addLiftLights(builder, windows, lift, shape) {
  const { kind, points, len, dx, dz, yaw, halfTrack, carWidth, hasTallMasts } = shape;
  const spot = (along, across) => [
    lift.a[0] + dx * along + dz * across,
    lift.a[1] + dz * along - dx * across,
  ];
  // En lampe med skærm, der lyser nedad
  const addHead = (x, y, z) => {
    builder.rb(0.85, 0.24, 0.6, x, y, z, 0x39424a, 0.08, yaw);
    windows.box(0.66, 0.12, 0.44, x, y - 0.1, z, SNOW, yaw);
    lift.lamper.push([x, z]);
  };
  const addPole = (along, across, height = 5.4) => {
    const [x, z] = spot(along, across);
    const y = heightAt(x, z);
    builder.cyl(0.09, 0.14, height + 0.5, x, y - 0.5, z, 0x5c6a74, 7);
    const [a, c] = spot(along, across + (across < 0 ? 0.5 : -0.5));
    builder.beam(vector3(x, y + height - 0.1, z), vector3(a, y + height, c), 0.05, 0x5c6a74);
    addHead(a, y + height - 0.05, c);
  };
  const side = halfTrack + carWidth / 2;
  const isOnGround = kind === 'mat' || kind === 'funi';
  // Ved stationerne
  addPole(-3, -side - (isOnGround ? 1.6 : 4.2));
  addPole(len + (isOnGround ? 2 : halfTrack + 1), -side - (isOnGround ? 1.6 : 2.6));
  if (isOnGround) {
    for (let d = 13, k = 0; d < len - 6; d += 15, k++) {
      addPole(d, (k % 2 ? 1 : -1) * (side + 1.4), 4.2);
    }
    return;
  }
  // På masterne. Lampen sidder i den højde, hvor den kan lyse på sneen
  points.forEach((p, i) => {
    if (!i || i === points.length - 1 || p.st) {
      return;
    }
    const ground = heightAt(p.x, p.z);
    const y = ground + Math.min(p.y - ground - 1, 7);
    const reach = hasTallMasts ? 1.9 : 0.95;
    for (const s of [-1, 1]) {
      const [x, z] = spot(p.d, s * reach);
      builder.beam(vector3(p.x, y - 0.25, p.z), vector3(x, y, z), 0.05, 0x5c6a74);
      addHead(x, y, z);
    }
  });
}

// Bygger en hel lift: master, kabler, stationer og vogne.
function makeLift(lift, otherLifts = []) {
  const liftType = liftTypeWithLook(lift);
  const kind = liftType.k;
  lift.ramp = null;
  lift.hut = null;
  lift.lamper = [];
  const [ax, az] = lift.a;
  const [bx, bz] = lift.b;
  const len = Math.hypot(bx - ax, bz - az);
  const dx = (bx - ax) / len;
  const dz = (bz - az) / len;
  const builder = new ModelBuilder();
  const windows = new ModelBuilder();
  const yaw = Math.atan2(dx, dz);
  const carWidth = kind === 'chair' ? liftType.cap * 0.85 + 0.3 : liftType.sz ? liftType.sz[0] : 1.4;
  const halfTrack =
    kind === 'mat'
      ? 0
      : kind === 'funi'
        ? carWidth / 2 + 0.45
        : kind === 'tram'
          ? carWidth / 2 + 1
          : Math.max(1.7, carWidth / 2 + 0.55);
  const isAerial = kind !== 'mat' && kind !== 'funi';
  const hasTallMasts = !!liftType.span;
  const n = Math.max(
    isAerial && len > 70 ? 2 : 1,
    Math.round(
      len / (liftType.span || (kind === 'gondola' ? 26 : kind === 'mat' ? 3 : kind === 'funi' ? 5 : 15)),
    ),
  );
  const points = [];
  const isLoop = isLoopLift(kind);
  const z0 = isLoop
    ? Math.min(len * 0.28, kind === 'drag' ? 3.5 : liftType.cap > 20 ? 13 : kind === 'gondola' ? 10 : 8)
    : 0;
  const stationHeight =
    kind === 'mat'
      ? 0.3
      : kind === 'funi'
        ? liftType.th
        : liftType.sz
          ? liftType.sz[1] + (HANGER_LENGTHS[lift.type] ?? 1.65) + 1
          : kind === 'chair'
            ? 4.4
            : 3.4;
  {
    const addPoint = (d, h, st) => {
      const x = ax + dx * d;
      const z = az + dz * d;
      points.push({ d, x, z, y: heightAt(x, z) + h, st });
    };
    if (isLoop) {
      const m = Math.max(0, n - 1);
      addPoint(0, stationHeight, 1);
      addPoint(z0, stationHeight, 1);
      points[1].y = Math.max(points[0].y, points[1].y - 0.6);
      for (let i = 1; i <= m; i++) {
        addPoint(z0 + ((len - 2 * z0) * i) / (m + 1), liftType.th);
      }
      addPoint(len - z0, stationHeight, 1);
      addPoint(len, stationHeight, 1);
      const e = points.length;
      points[e - 2].y = Math.max(
        heightAt(points[e - 2].x, points[e - 2].z) + stationHeight * 0.8,
        Math.min(points[e - 1].y, points[e - 2].y + 2.5),
      );
    } else {
      for (let i = 0; i <= n; i++) {
        addPoint((len * i) / n, i === 0 || i === n ? stationHeight : liftType.th);
      }
    }
  }
  const lastIndex = points.length - 1;
  if (isAerial && otherLifts.length && lastIndex > 2) {
    points.forEach((p, i) => {
      if (!i || i === lastIndex || p.st) {
        return;
      }
      const isBlocked = (d) => {
        const x = ax + dx * d;
        const z = az + dz * d;
        return otherLifts.some((o) => {
          const px = x - o.a[0];
          const pz = z - o.a[1];
          const u = px * o.dx + pz * o.dz;
          const v = Math.abs(px * o.dz - pz * o.dx);
          const s = u < o.z0 + 6 || u > o.len - o.z0 - 6;
          return u > -11 && u < o.len + 11 && v < o.w + (s ? 5 : 2.4) + (hasTallMasts ? 2 : 0);
        });
      };
      if (!isBlocked(p.d)) {
        return;
      }
      const f = points[i - 1].d + 4;
      const e = points[i + 1].d - 4;
      for (let k = 1; k < 30; k++) {
        for (const s of [-1, 1]) {
          const d = p.d + s * k * 0.8;
          if (d < f || d > e || isBlocked(d)) {
            continue;
          }
          p.y -= heightAt(p.x, p.z);
          p.d = d;
          p.x = ax + dx * d;
          p.z = az + dz * d;
          p.y += heightAt(p.x, p.z);
          return;
        }
      }
    });
  }
  if (isAerial) {
    for (let k = 0; k < (hasTallMasts ? 14 : 3); k++) {
      for (let i = 0; i < lastIndex; i++) {
        const p = points[i];
        const q = points[i + 1];
        const st = hasTallMasts ? 0.03 : 0.1;
        for (let u = hasTallMasts ? 0.05 : 0.15; u < 0.95; u += st) {
          const x = lerp(p.x, q.x, u);
          const z = lerp(p.z, q.z, u);
          const missingHeight = heightAt(x, z) + stationHeight * 0.92 - lerp(p.y, q.y, u);
          if (missingHeight > 0) {
            if (i) {
              p.y += missingHeight * (hasTallMasts ? 0.7 : 1);
            }
            if (i + 1 < lastIndex) {
              q.y += missingHeight * (hasTallMasts ? 0.7 : 1);
            }
          }
        }
      }
    }
  }
  if (isAerial && otherLifts.length) {
    for (let k = 0; k < 12; k++) {
      for (let i = 0; i < lastIndex; i++) {
        const p = points[i];
        const q = points[i + 1];
        const n = Math.max(2, Math.ceil((q.d - p.d) / 1.5));
        const canRaiseFirst = i > 0 && !p.st;
        const canRaiseSecond = i + 1 < lastIndex && !q.st;
        if (!canRaiseFirst && !canRaiseSecond) {
          continue;
        }
        for (let j = 0; j <= n; j++) {
          const u = j / n;
          const x = lerp(p.x, q.x, u);
          const z = lerp(p.z, q.z, u);
          const y = lerp(p.y, q.y, u);
          const missingHeight = clearanceHeight(lift, x, z, stationHeight, halfTrack, otherLifts) - y;
          if (missingHeight < 0.05) {
            continue;
          }
          const raiseMast = (e, k) => {
            e.y = Math.min(e.y + missingHeight * k, Math.max(e.y, heightAt(e.x, e.z) + 42));
          };
          if (canRaiseFirst && canRaiseSecond) {
            raiseMast(p, 1);
            raiseMast(q, 1);
          } else if (canRaiseFirst) {
            raiseMast(p, Math.min(2.5, 1 / Math.max(0.15, 1 - u)));
          } else {
            raiseMast(q, Math.min(2.5, 1 / Math.max(0.15, u)));
          }
        }
      }
    }
  }
  if (!isAerial) {
    for (let k = 0; k < 60; k++) {
      for (let i = 1; i < n; i++) {
        points[i].y = Math.max(
          points[i].y,
          lerp(points[i].y, (points[i - 1].y + points[i + 1].y) / 2, kind === 'funi' ? 1 : 0.3),
        );
      }
    }
  }
  const sidePoint = (p, s, o = 0) => vector3(p.x + dz * s + dx * o, p.y, p.z - dx * s + dz * o);
  if (kind === 'mat') {
    points.forEach((p, i) => {
      if (!i) {
        return;
      }
      const q = points[i - 1];
      for (const s of [-0.5, -0.17, 0.17, 0.5]) {
        builder.beam(sidePoint(q, s), sidePoint(p, s), 0.17, 0x2b3136);
      }
      for (const s of [-1, 1]) {
        const u = sidePoint(q, s * 0.95);
        const v = sidePoint(p, s * 0.95);
        u.y += 0.25;
        v.y += 0.25;
        builder.beam(u, v, 0.12, 0x1c6fd0);
      }
    });
  } else if (kind === 'funi') {
    points.forEach((p, i) => {
      const h = heightAt(p.x, p.z);
      if (p.y - h > 0.9) {
        builder.box(halfTrack * 2 + 1.6, p.y - h + 1.6, 0.7, p.x, h - 2, p.z, 0x9a9ea3, yaw);
      }
      builder.rb(halfTrack * 2 + 2.2, 0.3, 0.9, p.x, p.y - 0.5, p.z, 0x8d9298, 0.08, yaw);
      if (i) {
        const q = points[i - 1];
        for (const s of [-1, 1]) {
          for (const e of [-1, 1]) {
            builder.beam(
              sidePoint(q, s * halfTrack + e * carWidth * 0.36),
              sidePoint(p, s * halfTrack + e * carWidth * 0.36),
              0.09,
              0x5c6a74,
            );
          }
          builder.beam(sidePoint(q, s * halfTrack), sidePoint(p, s * halfTrack), 0.045, 0x222222);
          for (let k = 0; k < 4; k++) {
            const c = sidePoint(q, s * halfTrack).lerp(sidePoint(p, s * halfTrack), k / 4);
            builder.box(carWidth + 0.2, 0.14, 0.32, c.x, c.y - 0.2, c.z, 0x6b4a33, yaw);
          }
          const u = sidePoint(q, s * (halfTrack * 2 + 0.9));
          const v = sidePoint(p, s * (halfTrack * 2 + 0.9));
          u.y += 0.7;
          v.y += 0.7;
          builder.beam(u, v, 0.05, 0xd3222c);
          builder.box(0.09, 1.2, 0.09, v.x, v.y - 1, v.z, 0xd3222c);
        }
      }
    });
  } else {
    points.forEach((p, i) => {
      if (i && i < lastIndex && !p.st) {
        const h = heightAt(p.x, p.z);
        if (hasTallMasts) {
          const mastHeight = p.y - h;
          const f = 1.1 + mastHeight * 0.075;
          const legPoint = (a, c, u) =>
            vector3(
              p.x + dz * a * lerp(f, 0.8, u) + dx * c * lerp(f, 0.8, u),
              h - 1 + (mastHeight + 1) * u,
              p.z - dx * a * lerp(f, 0.8, u) + dz * c * lerp(f, 0.8, u),
            );
          const N = Math.max(3, Math.round(mastHeight / 5));
          const corners = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ];
          corners.forEach((q, k) => {
            const o = corners[(k + 1) % 4];
            builder.beam(legPoint(...q, 0), legPoint(...q, 1), 0.24, 0x9aa6ae);
            for (let m = 0; m < N; m++) {
              builder.beam(legPoint(...q, m / N), legPoint(...o, (m + 1) / N), 0.1, 0xaab4bb);
              builder.beam(legPoint(...o, m / N), legPoint(...q, (m + 1) / N), 0.1, 0xaab4bb);
              builder.beam(legPoint(...q, (m + 1) / N), legPoint(...o, (m + 1) / N), 0.1, 0xaab4bb);
            }
            const e = legPoint(...q, 0);
            builder.cyl(0.7, 1, 1.2, e.x, e.y + 0.4, e.z, 0x8d9298, 8);
          });
          builder.rb(halfTrack * 2 + 2.4, 0.6, 1.3, p.x, p.y + 0.35, p.z, 0xd3222c, 0.15, yaw);
          builder.rb(halfTrack * 2 + 2, 0.25, 1.2, p.x, p.y + 0.92, p.z, SNOW, 0.1, yaw);
          for (const s of [-1, 1]) {
            builder.rb(
              0.7,
              0.3,
              4.4,
              p.x + dz * halfTrack * s,
              p.y + 0.05,
              p.z - dx * halfTrack * s,
              0x39424a,
              0.1,
              yaw,
            );
          }
        } else {
          const k = kind === 'drag' ? 0.75 : kind === 'gondola' || liftType.cap > 4 ? 1.2 : 1;
          builder.cyl(0.24 * k, 0.42 * k, p.y - h + 2, p.x, h - 2, p.z, 0xa4b0b8, 12);
          builder.cyl(0.75 * k, 0.95 * k, 0.7, p.x, h - 0.25, p.z, 0x8d9298, 10);
          builder.cyl(0.5 * k, 0.5 * k, 0.7, p.x, h + 1.4, p.z, 0xf0b323, 12);
          builder.rb(halfTrack * 2 + 1, 0.34, 0.42, p.x, p.y + 0.12, p.z, 0x5c6a74, 0.1, yaw);
          builder.rb(halfTrack * 2 + 0.7, 0.16, 0.4, p.x, p.y + 0.42, p.z, SNOW, 0.07, yaw);
          for (const s of [-1, 1]) {
            builder.rb(
              0.3,
              0.26,
              2,
              p.x + dz * halfTrack * s,
              p.y - 0.04,
              p.z - dx * halfTrack * s,
              0x39424a,
              0.08,
              yaw,
            );
            for (const e of [-0.7, -0.25, 0.25, 0.7]) {
              builder.at(
                new three.CylinderGeometry(0.17, 0.17, 0.12, 8),
                0x222222,
                p.x + dz * halfTrack * s + dx * e,
                p.y - 0.1,
                p.z - dx * halfTrack * s + dz * e,
                yaw,
                Math.PI / 2,
              );
            }
          }
          if (kind !== 'drag') {
            for (let y = 0.8; y < p.y - h - 1; y += 0.6) {
              builder.box(0.5, 0.05, 0.07, p.x + dx * -0.45 * k, h + y, p.z + dz * -0.45 * k, 0x5c6a74, yaw);
            }
          }
        }
      }
      if (i) {
        for (const s of [-1, 1]) {
          for (const o of hasTallMasts ? [-0.32, 0.32, 0] : [0]) {
            const q = points[i - 1];
            const u = sidePoint(q, halfTrack * s + o);
            const v = sidePoint(p, halfTrack * s + o);
            if (hasTallMasts && !o) {
              u.y -= 0.25;
              v.y -= 0.25;
            }
            builder.beam(u, v, hasTallMasts ? 0.06 : 0.045, 0x2b3136);
          }
        }
      }
    });
  }
  // Stationer
  for (const [p, e] of [
    [points[0], -1],
    [points[lastIndex], 1],
  ]) {
    const h = heightAt(p.x, p.z);
    const col = liftType.col === 0xf4f6f7 ? 0xd3222c : liftType.col || 0x39424a;
    const addBlock = (blockWidth, blockHeight, blockDepth, x, y, z, c, o, q = builder) =>
      q.rb(
        blockWidth,
        blockHeight,
        blockDepth,
        p.x + dz * x + dx * z,
        h + y,
        p.z - dx * x + dz * z,
        c,
        o ?? Math.min(0.12, blockWidth * 0.3, blockDepth * 0.3),
        yaw,
      );
    if (kind === 'mat') {
      addBlock(2.6, 0.35, 1.6, 0, -0.1, e * 0.9, 0x39424a);
      if (e < 0) {
        addBlock(1.7, 2.2, 1.7, 3, -0.2, -1, 0xf0b323);
        addBlock(2.1, 0.35, 2.1, 3, 2, -1, SNOW);
      }
      continue;
    }
    if (kind === 'tram' || kind === 'funi') {
      const buildingWidth = halfTrack * 2 + carWidth + (kind === 'tram' ? 2.2 : 1.6);
      const buildingDepth = liftType.sz[2] + (kind === 'tram' ? 3.5 : 4);
      const buildingHeight = kind === 'tram' ? stationHeight + 2.2 : liftType.sz[1] + 3.6;
      const z0 = e * (kind === 'tram' ? buildingDepth * 0.32 : buildingDepth * 0.36);
      addBlock(buildingWidth, 6, buildingDepth, 0, -5.7, z0, 0x8d9298);
      for (const s of [-1, 1]) {
        addBlock(0.5, buildingHeight, buildingDepth, s * (buildingWidth / 2 - 0.25), 0.1, z0, 0xe6ebee);
        for (let k = 0; k < Math.floor(buildingDepth / 2.2); k++) {
          addBlock(
            0.16,
            buildingHeight * 0.4,
            1.4,
            s * (buildingWidth / 2 + 0.03),
            buildingHeight * 0.38,
            z0 + (k - (Math.floor(buildingDepth / 2.2) - 1) / 2) * 2.1,
            SNOW,
            0.05,
            windows,
          );
        }
      }
      addBlock(buildingWidth, buildingHeight, 0.5, 0, 0.1, z0 + e * (buildingDepth / 2 - 0.25), 0xe6ebee);
      for (let k = 0; k < Math.round(buildingWidth / 2.4); k++) {
        addBlock(
          1.7,
          buildingHeight * 0.5,
          0.16,
          (k - (Math.round(buildingWidth / 2.4) - 1) / 2) * 2.4,
          buildingHeight * 0.36,
          z0 + e * (buildingDepth / 2 + 0.05),
          SNOW,
          0.05,
          windows,
        );
      }
      addBlock(2.4, 2.6, 0.2, 0, 0, z0 + e * (buildingDepth / 2 + 0.1), 0x27313c);
      addBlock(buildingWidth + 1.2, 0.9, buildingDepth + 1.6, 0, buildingHeight, z0, col, 0.35);
      addBlock(buildingWidth + 0.8, 0.7, buildingDepth + 1.2, 0, buildingHeight + 0.75, z0, SNOW, 0.32);
      addBlock(
        buildingWidth * 0.62,
        1.3,
        0.25,
        0,
        buildingHeight - 0.1,
        z0 - e * (buildingDepth / 2 + 0.75),
        col,
        0.1,
      );
      continue;
    }
    buildStation(builder, windows, lift, liftType, p, e, {
      w: halfTrack,
      cw: carWidth,
      low: stationHeight,
      z0,
      dx,
      dz,
      yaw,
      col,
      h,
    });
  }
  if (lift.up?.lys) {
    addLiftLights(builder, windows, lift, {
      kind, points, len, dx, dz, yaw, halfTrack, carWidth, hasTallMasts,
    });
  }
  const group = new three.Group();
  const m = new three.Mesh(builder.geo(), modelMaterial);
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  if (windows.p.length) {
    group.add(new three.Mesh(windows.geo(), windowMaterial));
  }
  const stationSpeed = kind === 'drag' ? 0.8 : kind === 'chair' ? (liftType.cap > 4 ? 0.62 : 0.52) : 0.32;
  const loopLength = isLoop
    ? 2 * (len - 2 * z0) + (4 * z0 + 2 * Math.PI * halfTrack) / stationSpeed
    : 2 * len;
  const carSpacing = Math.max(
    (liftType.sp || 1) * (1 - 0.17 * (lift.up?.vogne || 0)),
    isLoop
      ? ((liftType.sz ? liftType.sz[2] : kind === 'chair' ? Math.max(1.5, liftType.cap * 0.75) : 1) + 0.35) /
          stationSpeed
      : 0,
  );
  const carCount = liftType.hold ? 2 : Math.max(2, Math.floor(loopLength / carSpacing));
  const cars = new three.InstancedMesh(carGeometryFor(lift), modelMaterial, carCount);
  cars.castShadow = true;
  cars.frustumCulled = false;
  group.add(cars);
  Object.assign(lift, {
    mesh: group,
    solid: m,
    cars,
    nc: carCount,
    len,
    dx,
    dz,
    yaw,
    pts: points,
    w: halfTrack,
    gap: loopLength / carCount,
    P: loopLength,
    z0,
    sk: stationSpeed,
    low: stationHeight,
    off: 0,
    hold: liftType.hold || 0,
    dock: 0,
  });
  scene.add(group);
}

// Kablets højde et sted på liften.
const cableHeight = (l, d, o) => {
  const p = l.pts;
  let i = 0;
  while (i < p.length - 2 && p[i + 1].d < d) {
    i++;
  }
  const q = p[i];
  const r = p[i + 1];
  o.sl = (r.y - q.y) / (r.d - q.d || 1);
  return lerp(q.y, r.y, clamp((d - q.d) / (r.d - q.d || 1)));
};

// Fase til sted: vognene kører langsomt gennem stationen og rundt om det store hjul
// Gør tid i rundturen til sted. Vognene kører langsomt gennem stationerne.
function loopDistance(l, s) {
  const L = l.len;
  const z = l.z0;
  const k = l.sk;
  const A = Math.PI * l.w;
  const F = L - 2 * z;
  s = ((s % l.P) + l.P) % l.P;
  const a = z / k;
  if (s < a) {
    return s * k;
  }
  s -= a;
  if (s < F) {
    return z + s;
  }
  s -= F;
  const m = (2 * z + A) / k;
  if (s < m) {
    return L - z + s * k;
  }
  s -= m;
  if (s < F) {
    return L + A + z + s;
  }
  return 2 * L + A - z + (s - F) * k;
}

// Det modsatte af loopDistance: gør sted på vej op til tid i rundturen.
const phaseAtDistance = (l, u) => {
  const L = l.len;
  const z = l.z0;
  const k = l.sk;
  return u <= z ? u / k : u <= L - z ? z / k + u - z : z / k + L - 2 * z + (u - L + z) / k;
};

// Finder en vogns sted og retning, og om den er på vej op.
function carPosition(lift, roundTripPoint, result, fixedSide) {
  const lineLength = lift.len;
  const halfTrack = lift.w;
  let along;
  let across;
  let headingAlong = 1;
  let headingAcross = 0;
  if (isLoopLift(LIFT_TYPES[lift.type].k)) {
    const loopPoint = loopDistance(lift, roundTripPoint);
    const turnLength = Math.PI * halfTrack;
    if (loopPoint <= lineLength) {
      along = loopPoint;
      across = -halfTrack;
      result.up = true;
    } else if (loopPoint < lineLength + turnLength) {
      const angle = (loopPoint - lineLength) / halfTrack;
      along = lineLength + halfTrack * Math.sin(angle);
      across = -halfTrack * Math.cos(angle);
      headingAlong = Math.cos(angle);
      headingAcross = Math.sin(angle);
      result.up = angle < 1.57;
    } else if (loopPoint < 2 * lineLength + turnLength) {
      along = 2 * lineLength + turnLength - loopPoint;
      across = halfTrack;
      headingAlong = -1;
      result.up = false;
    } else {
      const angle = (loopPoint - 2 * lineLength - turnLength) / halfTrack;
      along = -halfTrack * Math.sin(angle);
      across = halfTrack * Math.cos(angle);
      headingAlong = -Math.cos(angle);
      headingAcross = -Math.sin(angle);
      result.up = false;
    }
  } else {
    roundTripPoint = ((roundTripPoint % (2 * lineLength)) + 2 * lineLength) % (2 * lineLength);
    result.up = roundTripPoint < lineLength;
    along = result.up ? roundTripPoint : 2 * lineLength - roundTripPoint;
    across = halfTrack * (fixedSide || (result.up ? -1 : 1));
  }
  result.x = lift.a[0] + lift.dx * along + lift.dz * across;
  result.z = lift.a[1] + lift.dz * along - lift.dx * across;
  result.y = cableHeight(lift, clamp(along, 0, lineLength), result);
  result.yaw = Math.atan2(
    lift.dx * headingAlong + lift.dz * headingAcross,
    lift.dz * headingAlong - lift.dx * headingAcross,
  );
  return result;
}

// Stationer: åbne perroner med hjul, tag, låger, kø og personale
// Bygger en station med hjul, tag, låger, kø og personale.
function buildStation(
  builder,
  windows,
  lift,
  liftType,
  stationPoint,
  end,
  { w: halfTrack, cw: carWidth, low: stationHeight, z0: stationLength, dx, dz, yaw, col, h: groundLevel },
) {
  const kind = liftType.k;
  const isBottom = end < 0;
  const groundPoint = (u, x) => [
    stationPoint.x - end * dx * u + dz * x,
    stationPoint.z - end * dz * u - dx * x,
  ];
  const floorLevel = groundLevel + 0.02;
  const cableLevel = stationPoint.y;
  // U = ind mod liften, x = på tværs (op-siden er -w)
  const addBlock = (W2, h2, blockDepth, x, y, u, k, r = 0.1, q = builder) => {
    const [a, c] = groundPoint(u, x);
    q.rb(W2, h2, blockDepth, a, floorLevel + y, c, k, Math.min(r, W2 * 0.4, h2 * 0.4, blockDepth * 0.4), yaw);
  };
  const addPost = (x, u, y, h2, k, r = 0.05) => {
    const [a, c] = groundPoint(u, x);
    builder.cyl(r, r, h2, a, floorLevel + y, c, k, 7);
  };
  const addRope = (x0, u0, x1, u1, y, k, r = 0.035) => {
    const [a, c] = groundPoint(u0, x0);
    const [d, f] = groundPoint(u1, x1);
    builder.beam(vector3(a, floorLevel + y, c), vector3(d, floorLevel + y, f), r, k);
  };
  const addWorker = (x, u, ry, k) => {
    const [a, c] = groundPoint(u, x);
    addPerson(builder, a, floorLevel + 0.12, c, yaw + ry, k);
  };
  const steel = 0x5c6a74;
  const pale = 0xe6ebee;
  const deck = 0xb4bbc1;
  // Husker gulvets sted og mål, så sneen på samlingspladsen kan gå op til kanten
  {
    const isCabin = kind !== 'drag' && kind !== 'chair';
    const [u, x] =
      kind === 'drag'
        ? [isBottom ? -0.5 : -1, -0.3]
        : [(stationLength - halfTrack) / 2 - (isCabin ? 2 : 1.8), isCabin ? 0 : -0.4];
    const [a, c] = groundPoint(u, x);
    lift.deck = lift.deck || {};
    lift.deck[isBottom ? 'a' : 'b'] = {
      x: a,
      z: c,
      dx,
      dz,
      y: floorLevel + (isCabin ? 0.18 : 0.13),
      isBare: isCabin,
      halfWidth: (2 * halfTrack + (kind === 'drag' ? 4.5 : carWidth + (isCabin ? 7 : 4.5))) / 2,
      halfLength: (kind === 'drag' ? 9 : stationLength + halfTrack + (isCabin ? 9 : 7)) / 2,
    };
  }
  // Hjulet
  {
    const [a, c] = [stationPoint.x, stationPoint.z];
    builder.at(
      new three.TorusGeometry(halfTrack, 0.13, 8, 28),
      0x39424a,
      a,
      cableLevel,
      c,
      0,
      0,
      Math.PI / 2,
    );
    for (let i = 0; i < 4; i++) {
      builder.box(halfTrack * 2 - 0.1, 0.1, 0.2, a, cableLevel - 0.05, c, steel, yaw + (i * Math.PI) / 4);
    }
    builder.cyl(0.38, 0.38, 0.6, a, cableLevel - 0.3, c, 0xf0b323, 12);
  }
  if (kind === 'drag') {
    addBlock(2 * halfTrack + 4.5, 0.5, 9, -0.3, -0.38, isBottom ? -0.5 : -1, deck, 0.2);
    builder.cyl(
      0.28,
      0.42,
      cableLevel - floorLevel + 1,
      stationPoint.x,
      floorLevel - 1,
      stationPoint.z,
      steel,
      10,
    );
    addBlock(1.5, 1, 2.2, 0, stationHeight - 1.1, 0.7, liftType.cap > 1 ? 0x2e7d5b : 0xd3222c, 0.25);
    addBlock(1.3, 0.28, 2, 0, stationHeight - 0.1, 0.7, SNOW, 0.12);
    for (const s of [-1, 1]) {
      const [a, c] = groundPoint(4, s * 1.2);
      builder.beam(
        vector3(a, floorLevel - 1, c),
        vector3(stationPoint.x, cableLevel - 0.3, stationPoint.z),
        0.13,
        steel,
      );
    }
  } else if (kind === 'chair') {
    const isLarge = liftType.cap > 3;
    const W2 = isLarge ? halfTrack * 2 + 1.5 : 2.4;
    const roofLength = isLarge ? stationLength + halfTrack + 1.2 : 5.2;
    const roofCenter = isLarge ? (stationLength - halfTrack) / 2 + 0.4 : 1.9;
    addBlock(
      2 * halfTrack + carWidth + 4.5,
      0.55,
      stationLength + halfTrack + 7,
      -0.4,
      -0.42,
      (stationLength - halfTrack) / 2 - 1.8,
      deck,
      0.25,
    );
    // Tag over maskineriet
    addBlock(W2, isLarge ? 1.5 : 1.25, roofLength, 0, stationHeight + 0.15, roofCenter, liftType.col, 0.55);
    addBlock(
      W2 - 0.3,
      0.35,
      roofLength - 0.3,
      0,
      stationHeight + (isLarge ? 1.6 : 1.35),
      roofCenter,
      SNOW,
      0.17,
    );
    addBlock(W2 + 0.06, 0.22, roofLength - 0.5, 0, stationHeight + 0.35, roofCenter, pale, 0.08);
    if (isLarge) {
      for (const s of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          addBlock(
            0.1,
            0.5,
            roofLength / 6,
            s * (W2 / 2 + 0.02),
            stationHeight + 0.8,
            roofCenter + ((k - 1.5) * roofLength) / 5,
            0x20384c,
            0.04,
          );
        }
      }
    }
    for (const u of isLarge ? [1.2, stationLength - 1.2] : [1.4]) {
      addBlock(0.75, stationHeight + 1.2, 0.95, 0, -0.9, u, 0x9aa6ae, 0.2);
    }
  } else {
    const roofLength = stationLength + halfTrack + 2;
    const roofCenter = (stationLength - halfTrack) / 2 + 0.6;
    const W2 = halfTrack * 2 + 2.4;
    addBlock(
      2 * halfTrack + carWidth + 7,
      0.7,
      stationLength + halfTrack + 9,
      0,
      -0.45,
      (stationLength - halfTrack) / 2 - 2,
      0xb9c0c5,
      0.12,
    );
    addBlock(
      2 * halfTrack + carWidth + 6.4,
      0.1,
      stationLength + halfTrack + 8.4,
      0,
      0.23,
      (stationLength - halfTrack) / 2 - 2,
      0x8b949b,
      0.03,
    );
    addBlock(
      W2,
      1.9,
      roofLength,
      0,
      stationHeight + 0.2,
      roofCenter,
      liftType.col === 0xf4f6f7 ? 0xd3222c : liftType.col,
      0.8,
    );
    addBlock(W2 - 0.5, 0.45, roofLength - 0.4, 0, stationHeight + 2, roofCenter, SNOW, 0.22);
    addBlock(W2 + 0.06, 0.3, roofLength - 0.8, 0, stationHeight + 0.5, roofCenter, pale, 0.1);
    for (const u of [1.4, stationLength - 1.2]) {
      addBlock(1, stationHeight + 1.2, 1.3, 0, -0.9, u, 0x9aa6ae, 0.2);
    }
    // Glasvæg og maskinhus
    for (let k = 0; k < 4; k++) {
      addBlock(
        0.12,
        3,
        (stationLength + halfTrack + 4) / 4 - 0.15,
        halfTrack + carWidth / 2 + 2.6,
        0.3,
        -halfTrack - 1 + ((k + 0.5) * (stationLength + halfTrack + 4)) / 4,
        SNOW,
        0.04,
        windows,
      );
    }
    addBlock(
      0.3,
      0.2,
      stationLength + halfTrack + 4,
      halfTrack + carWidth / 2 + 2.6,
      3.3,
      (stationLength - halfTrack) / 2 + 1,
      steel,
      0.06,
    );
    addBlock(
      3.6,
      4.2,
      stationLength + halfTrack,
      halfTrack + carWidth / 2 + 4.8,
      0,
      (stationLength - halfTrack) / 2 + 1,
      pale,
      0.15,
    );
    addBlock(
      4,
      0.5,
      stationLength + halfTrack + 0.6,
      halfTrack + carWidth / 2 + 4.8,
      4.2,
      (stationLength - halfTrack) / 2 + 1,
      SNOW,
      0.2,
    );
    for (let k = 0; k < 3; k++) {
      addBlock(
        1.5,
        1.3,
        0.12,
        halfTrack + carWidth / 2 + 4.8 + (k - 1) * 1.1,
        1.5,
        -halfTrack / 1 -
          stationLength * 0 -
          (stationLength + halfTrack) / 2 +
          (stationLength - halfTrack) / 2 +
          0.95,
        SNOW,
        0.04,
        windows,
      );
    }
  }
  // Mandskabshus
  if (kind !== 'gondola') {
    const x = halfTrack + carWidth / 2 + 2.3;
    const u = isBottom ? 1.5 : -0.5;
    if (!isBottom) {
      // Gæsterne skal svinge uden om huset
      lift.hut = { across: x, along: -u };
    }
    addBlock(2.3, 2.5, 2.3, x, -0.05, u, isBottom ? 0xf6efe2 : 0xf0b323, 0.12);
    addBlock(2.7, 0.4, 2.7, x, 2.45, u, SNOW, 0.18);
    for (const s of [-1, 1]) {
      addBlock(1.5, 0.95, 0.1, x, 1.1, u + s * 1.16, SNOW, 0.03, windows);
    }
    addBlock(0.1, 0.95, 1.5, x - 1.16, 1.1, u, SNOW, 0.03, windows);
  }
  addWorker(-halfTrack - carWidth / 2 - 1.3, isBottom ? 1.2 : 0.5, isBottom ? 1.57 : 1.57, 0xf0781e);
  const gateCount = Math.min(8, Math.max(liftType.cap, 2));
  const queueWidth = gateCount * 0.95;
  if (isBottom) {
    const gateLine = -(halfTrack + (kind === 'gondola' ? 5 : 2.4));
    // Måtte, vente- og sætte-sig-linje
    if (kind === 'chair') {
      addBlock(carWidth + 0.5, 0.06, halfTrack + 4.2, -halfTrack, 0.3, -0.6, 0x2b3a3a, 0.02);
      addBlock(carWidth + 0.5, 0.07, 0.22, -halfTrack, 0.32, -1.6, 0xd3222c, 0.02);
      addBlock(carWidth + 0.5, 0.07, 0.22, -halfTrack, 0.32, 1.3, 0x1f8f4d, 0.02);
    }
    // Låger
    for (let i = 0; i <= gateCount; i++) {
      const x = -halfTrack - queueWidth / 2 + i * 0.95;
      addBlock(0.2, 1.15, 0.5, x, 0.05, gateLine, i % 2 ? 0x1c6fd0 : 0x20384c, 0.08);
      if (i < gateCount) {
        addRope(x + 0.1, gateLine, x + 0.62, gateLine + 0.16, 0.85, 0xd3222c, 0.045);
      }
    }
    // Køen
    for (const s of [-1, 1]) {
      let q = null;
      for (let k = 0; k < 6; k++) {
        const u = gateLine - 1 - k * 2.4;
        const x = -halfTrack + s * (queueWidth / 2 + 0.55);
        addPost(x, u, 0, 1.1, 0x27313c);
        builder.at(
          new three.SphereGeometry(0.09, 6, 5),
          0xf0b323,
          groundPoint(u, x)[0],
          floorLevel + 1.14,
          groundPoint(u, x)[1],
        );
        if (q !== null) {
          addRope(x, q, x, u, 0.95, 0x1c6fd0);
        }
        q = u;
      }
    }
    for (const s of [-1, 1]) {
      addPost(-halfTrack + s * (queueWidth / 2 + 1.1), gateLine - 13.4, 0, 3.6, steel, 0.09);
    }
    addBlock(
      queueWidth + 2.9,
      0.95,
      0.2,
      -halfTrack,
      2.8,
      gateLine - 13.4,
      liftType.col === 0xf4f6f7 ? 0xd3222c : liftType.col || 0xd3222c,
      0.08,
    );
    addBlock(queueWidth + 1.4, 0.2, 0.24, -halfTrack, 3.2, gateLine - 13.4, 0xffffff, 0.05);
  } else {
    // Rampe, man glider af på
    if (kind !== 'gondola') {
      const rampHalfWidth = carWidth / 2 + 0.7;
      const topColor = new three.Color(0xf7fbff);
      const sideColor = new three.Color(0xc3d6ea);
      const rampPoint = (u, x, y) => {
        const [a, c] = groundPoint(u, x);
        return vector3(a, y, c);
      };
      // Ved en slæbelift står man på sneen, så der skal rampen ikke gå op
      const rampTop = floorLevel + (kind === 'drag' ? 0.2 : 0.62);
      const rampEnd = -(halfTrack + RAMP_END);
      const rampEndHeight = Math.min(rampTop - 0.05, heightAt(...groundPoint(rampEnd, -halfTrack)) + 0.12);
      lift.ramp = { top: rampTop, end: rampEndHeight, halfWidth: rampHalfWidth };
      for (let i = 0; i < 6; i++) {
        const q = i / 6;
        const s = (i + 1) / 6;
        const u0 = lerp(RAMP_START, rampEnd, q);
        const u1 = lerp(RAMP_START, rampEnd, s);
        const f = (v) => lerp(rampTop, rampEndHeight, Math.max(0, v - 0.2) / 0.8);
        const a = rampPoint(u0, -halfTrack - rampHalfWidth, f(q));
        const d = rampPoint(u0, -halfTrack + rampHalfWidth, f(q));
        const m = rampPoint(u1, -halfTrack + rampHalfWidth, f(s));
        const n = rampPoint(u1, -halfTrack - rampHalfWidth, f(s));
        for (const z of [
          [a, d, m],
          [a, m, n],
        ]) {
          builder.tri(...z, topColor, topColor, topColor);
          builder.tri(z[0], z[2], z[1], topColor, topColor, topColor);
        }
        for (const [o1, o2] of [
          [a, n],
          [d, m],
        ]) {
          const u = o1.clone();
          const v = o2.clone();
          u.y -= 1.6;
          v.y -= 1.6;
          for (const z of [
            [o1, o2, v],
            [o1, v, u],
          ]) {
            builder.tri(...z, sideColor, sideColor, sideColor);
            builder.tri(z[0], z[2], z[1], sideColor, sideColor, sideColor);
          }
        }
      }
      if (kind === 'chair') {
        addBlock(carWidth + 0.4, 0.05, 0.25, -halfTrack, 0.64, 0.9, 0x1f8f4d, 0.02);
      }
    }
    for (const s of [-1, 1]) {
      addPost(-halfTrack + s * (carWidth / 2 + 1.5), -(halfTrack + 3), 0, 1.9, 0xf2f4f5, 0.06);
    }
    const [a, c] = groundPoint(-(halfTrack + 3), -halfTrack - carWidth / 2 - 1.5);
    builder.box(1.3, 0.35, 0.08, a, floorLevel + 1.6, c, 0x1c6fd0, yaw);
    builder.box(1.3, 0.35, 0.08, a, floorLevel + 1.15, c, 0xd3222c, yaw + 0.5);
  }
}

// Kamera
// Hjælpepunkt, når kameraet flyttes.
const cameraVector = new three.Vector3();

// Det punkt, kameraet kigger på, når det følger nogen.
const smoothLookAt = new three.Vector3();

// Hvor man kigger hen: sted, afstand og drejning.
const cameraView = { x: 0, z: 46, y: 0, dist: 118, yaw: 0.42 };

// Flytter kameraet og sørger for, at det ikke kommer ned under sneen.
function placeCamera(dt = 1) {
  const state = cameraView;
  if (state.chase) {
    const chaseSpot = state.chase;
    const smoothing = state.cut ? 1 : clamp(dt * 6);
    state.cut = false;
    {
      let y = Math.max(chaseSpot.y, heightAt(chaseSpot.x, chaseSpot.z) + 2.3);
      const startY = y;
      if (chaseSpot.p) {
        for (const share of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) {
          const neededHeight =
            (heightAt(lerp(chaseSpot.x, chaseSpot.p.x, share), lerp(chaseSpot.z, chaseSpot.p.z, share)) +
              0.8 -
              (chaseSpot.p.y + 0.1) * share) /
            (1 - share);
          if (neededHeight > y) {
            y = neededHeight;
          }
        }
      }
      y = Math.min(y, startY + 6);
      camera.position.lerp(cameraVector.set(chaseSpot.x, y, chaseSpot.z), smoothing);
    }
    smoothLookAt.lerp(
      cameraVector.set(chaseSpot.lx, chaseSpot.ly, chaseSpot.lz),
      smoothing === 1 ? 1 : clamp(dt * 9),
    );
    camera.lookAt(smoothLookAt);
    camera.updateMatrixWorld();
    state.y = chaseSpot.ly;
    sky.position.copy(camera.position);
    scene.fog.near = 90;
    scene.fog.far = scene.userData.fogFar > 400 ? 1150 : scene.userData.fogFar + 90;
    return;
  }
  state.x = clamp(state.x, worldLeft + 18, -worldLeft - 18);
  state.z = clamp(state.z, worldBack + 18, 160);
  state.dist = clamp(state.dist, 26, worldWidth * worldDepth > 259200 ? 560 : 430);
  state.y = lerp(state.y, heightAt(state.x, state.z), clamp(dt * 7));
  const pitch = state.pitch ?? lerp(0.44, 0.8, clamp((state.dist - 26) / 200));
  const groundDistance = Math.cos(pitch) * state.dist;
  camera.position.set(
    state.x + Math.sin(state.yaw) * groundDistance,
    state.y + Math.sin(pitch) * state.dist,
    state.z + Math.cos(state.yaw) * groundDistance,
  );
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 5);
  camera.lookAt(state.x, state.y + (state.pitch ? state.dist * (resort.H > 70 ? 0.06 : -0.03) : 0), state.z);
  camera.updateMatrixWorld();
  sky.position.copy(camera.position);
  scene.fog.near = state.dist + 90;
  scene.fog.far = state.dist + (scene.userData.fogFar || 330);
}

// Tilpasser billedet, når vinduet ændrer størrelse.
function fitToWindow() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 38 : 30;
  camera.updateProjectionMatrix();
}

addEventListener('resize', fitToWindow);

// Hjælper med at finde ud af, hvad man peger på.
const raycaster = new three.Raycaster();

// Det sted på skærmen, man peger på, omregnet til 3D.
const pointerPosition = new three.Vector2();

// Laver en linje fra kameraet ud gennem det punkt, man peger på.
const rayFromPointer = (px, py) => (
  pointerPosition.set((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2),
  raycaster.setFromCamera(pointerPosition, camera),
  raycaster.ray
);

// Finder det sted på bjerget, man peger på.
function pickGround(px, py) {
  const r = rayFromPointer(px, py);
  const o = r.origin;
  const d = r.direction;
  let a = 0;
  let st = 1.5;
  for (let t = 0; t < 1000; t += st) {
    const x = o.x + d.x * t;
    const z = o.z + d.z * t;
    if (o.y + d.y * t < heightAt(x, z)) {
      let lo = a;
      let hi = t;
      for (let i = 0; i < 9; i++) {
        const m = (lo + hi) / 2;
        o.y + d.y * m < heightAt(o.x + d.x * m, o.z + d.z * m) ? (hi = m) : (lo = m);
      }
      const X = o.x + d.x * hi;
      const Z = o.z + d.z * hi;
      return [X, Z];
    }
    a = t;
  }
  return null;
}

// Finder det sted, man peger på, i en bestemt højde.
const pointAtHeight = (px, py, y) => {
  const r = rayFromPointer(px, py);
  const t = (y - r.origin.y) / r.direction.y;
  return [r.origin.x + r.direction.x * t, r.origin.z + r.direction.z * t];
};

// Hjælpepunkt, når 3D regnes om til skærm.
const screenVector = new three.Vector3();

// Regner ud, hvor på skærmen et sted i 3D kan ses.
const toScreen = (x, y, z) => {
  screenVector.set(x, y, z).project(camera);
  return [((screenVector.x + 1) / 2) * innerWidth, ((1 - screenVector.y) / 2) * innerHeight, screenVector.z];
};
