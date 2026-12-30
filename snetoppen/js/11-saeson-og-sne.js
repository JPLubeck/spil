/*
  Årets perioder, snegrænsen, tøvejr og snerydning efter en storm.
  state er spillet. state.day = dag, state.h = klokken, state.wx = vejr, state.sl = snegrænse, state.snow = sne, state.vejsne = sne på vejene, state.ev = stævner
  I perioderne: a og b = første og sidste dag, dm = travlhed, kid = andel børn, wx = chancer for vejret, melt = tø
  På en løjpe: s = punkter ned ad bakken, len = længde, q = kvalitet 0-100, tø = lukket af tø, bar = andel uden sne
*/

// Sæsonen er 30 dage: hvad der sker, hvor mange der kommer, vejret og hvor meget der tøer
// Vinterens seks perioder med travlhed, vejr og tø.
const WINTER_PHASES = [
  {
    k: 'før',
    n: 'Sæsonstart',
    d: 'December',
    a: 1,
    b: 5,
    dm: 0.85,
    kid: 0.12,
    wx: [0.34, 0.3, 0.3, 0.06],
    melt: 1,
    c: '#8fa3b0',
    i: 'Lokale og de første ivrige skiløbere',
  },
  {
    k: 'jul',
    n: 'Jul og nytår',
    d: 'December og januar',
    a: 6,
    b: 10,
    dm: 1.5,
    kid: 0.26,
    wx: [0.3, 0.2, 0.44, 0.06],
    melt: 0,
    c: '#d3222c',
    i: 'Fulde hoteller, julepynt og fyrværkeri nytårsaften',
  },
  {
    k: 'jan',
    n: 'Januar',
    d: 'Den stille tid',
    a: 11,
    b: 15,
    dm: 0.72,
    kid: 0.06,
    wx: [0.26, 0.26, 0.33, 0.15],
    melt: 0,
    c: '#1c6fd0',
    i: 'Få gæster, koldt og masser af sne. God tid til at bygge',
  },
  {
    k: 'vinter',
    n: 'Vinterferie',
    d: 'Februar',
    a: 16,
    b: 21,
    dm: 1.65,
    kid: 0.42,
    wx: [0.42, 0.26, 0.26, 0.06],
    melt: 1,
    c: '#f0b323',
    i: 'Børnefamilierne kommer. Sæsonens travleste uge',
  },
  {
    k: 'marts',
    n: 'Marts',
    d: 'Solskin og sne',
    a: 22,
    b: 25,
    dm: 1,
    kid: 0.12,
    wx: [0.6, 0.24, 0.1, 0.06],
    melt: 7,
    c: '#17a2a8',
    i: 'Lange dage i solen, men sneen begynder at tø',
  },
  {
    k: 'påske',
    n: 'Påske',
    d: 'April',
    a: 26,
    b: 30,
    dm: 1.35,
    kid: 0.3,
    wx: [0.56, 0.26, 0.12, 0.06],
    melt: 9,
    c: '#7ab648',
    i: 'Sidste travle dage. Snekanoner er guld værd',
  },
];

// Årstider: vinteren er 30 dage og sommeren 20. Hver årstid har sit eget sæt ruter, og de byttes om ved skiftet
// Sommerens tre perioder med travlhed.
const SUMMER_PHASES = [
  {
    k: 'juni',
    n: 'Forsommer',
    d: 'Juni',
    a: 1,
    b: 6,
    dm: 0.85,
    kid: 0.12,
    melt: 0,
    c: '#7ab648',
    i: 'De første cyklister og vandrere kommer',
  },
  {
    k: 'juli',
    n: 'Sommerferie',
    d: 'Juli',
    a: 7,
    b: 14,
    dm: 1.3,
    kid: 0.38,
    melt: 0,
    c: '#f0b323',
    i: 'Børnefamilierne kommer. Sommerens travleste tid',
  },
  {
    k: 'aug',
    n: 'Sensommer',
    d: 'August',
    a: 15,
    b: 20,
    dm: 0.95,
    kid: 0.12,
    melt: 0,
    c: '#e8791c',
    i: 'Lune aftener og færre på ruterne',
  },
];

// Den årstid, vi er i, og hvilken dag den begyndte.
const currentSeason = () =>
  state.sæ && !currentLevel()
    ? state.sæ
    : { k: 'v', d0: 1 + 30 * Math.floor((state.day - 1) / 30), n: 1 + Math.floor((state.day - 1) / 30) };

// Om det er sommer i spillet.
const isSummerNow = () => !!state && currentSeason().k === 's';

// Årstidens længde: 30 dage om vinteren og 20 om sommeren.
const seasonLength = () => (isSummerNow() ? 20 : 30);

// Hvilken dag i årstiden det er.
const dayOfSeason = (d = state.day) => {
  const n = d - currentSeason().d0 + 1;
  return n < 1 ? 1 : n > seasonLength() ? 1 : n;
};

// Den periode af årstiden, en dag ligger i, fx jul eller påske.
const phase = (d = state.day) =>
  (isSummerNow() ? SUMMER_PHASES : WINTER_PHASES).find((p) => dayOfSeason(d) <= p.b);

// Hvilken sæson i rækken det er.
const seasonNumber = () => currentSeason().n;

// Trækker lod om vejret for en dag. Perioden afgør chancerne.
const rollWeather = (day) => {
  if (window.SAMVEJR?.[day]) {
    return SAMVEJR[day];
  }
  let roll = Math.random();
  if (isSummerNow()) {
    return roll < 0.5 ? 'sol' : roll < 0.78 ? 'sky' : roll < 0.93 ? 'regn' : 'blæst';
  }
  const odds = phase(day).wx;
  for (const [index, kind] of ['sol', 'sky', 'sne', 'blæst'].entries()) {
    if ((roll -= odds[index]) < 0) {
      return day > 3 &&
        ((kind === 'sne' && Math.random() < 0.2) || (kind === 'blæst' && Math.random() < 0.22))
        ? 'storm'
        : day > 3 &&
            (kind === 'sol' || kind === 'sky') &&
            Math.random() < ({ før: 0.3, vinter: 0.05, marts: 0.22, påske: 0.32 }[phase(day).k] || 0)
          ? 'tø'
          : kind;
    }
  }
  return 'sol';
};

// Snegrænsen S.sl er en del af bjergets højde. Snekanoner flytter grænsen ned for den enkelte løjpe
// Laver snegrænsen om til en højde på bjerget.
const snowLineHeight = (f) =>
  f <= 0 ? -20 : f < 0.1 ? lerp(-20, 0.1 * startAreaTop, f / 0.1) : f * startAreaTop;

// Højden, hvor sneen begynder lige nu.
const currentSnowLine = () => snowLineHeight(state.sl ?? -0.1);

// Om der er lagt sne på til et stævne inden for tre dage.
const hasEventSnow = (p) =>
  state.ev?.some(
    (e) =>
      !e.done &&
      e.day >= state.day &&
      e.day - state.day < 3 &&
      (p.t === 'lang' ? e.k === 'xc' : e.v === p.name),
  );

// Snegrænsen for én løjpe. Snekanoner flytter den ned.
const pisteSnowLine = (p) =>
  hasEventSnow(p) || p.sne ? -20 : snowLineHeight((state.sl ?? -0.1) - [0.03, 0.18, 0.36, 9][p.up?.sne || 0]);

// Flytter snegrænsen hver dag efter vejret og tiden på året.
function updateSnowLine(ph) {
  if (isSummerNow()) {
    state.sl = 0.93;
    return;
  }
  const w = state.wx;
  const k = ph.k;
  const m = { før: 0.015, jul: -0.01, jan: -0.03, vinter: 0.005, marts: 0.055, påske: 0.085 }[k];
  let f = state.sl ?? (k === 'marts' ? 0.05 : k === 'påske' ? 0.2 : -0.1);
  f +=
    w === 'tø'
      ? randomRange(0.1, 0.16)
      : w === 'storm'
        ? -0.28
        : isSnowing()
          ? -randomRange(0.12, 0.18)
          : w === 'sol'
            ? m
            : m > 0
              ? m * 0.55
              : m;
  state.sl = clamp(f, -0.14, seasonNumber() === 1 && dayOfSeason() < 6 ? 0.05 : 0.62);
}

// Hvad kunstsne på et langrendsspor koster.
const trackSnowCost = (p) => Math.round(p.len * 0.2) * 1000;

// Bliver ikke brugt i spillet.
let unusedSnowText = '';

// Lukker løjper og langrendsspor, der mangler sne, og åbner dem igen.
function checkSnowCover(announce) {
  const closed = [];
  const opened = [];
  for (const p of state.pistes) {
    if (p.mtb) {
      p.tø = false;
      p.bar = 0;
      continue;
    }
    const snowLine = pisteSnowLine(p);
    const wasThawed = !!p.tø;
    let bareCount = 0;
    for (const q of p.s) {
      if (q.y < snowLine) {
        bareCount++;
      }
    }
    p.bar = bareCount / p.s.length;
    p.tø =
      p.bar > (wasThawed ? 0.24 : 0.32) &&
      !state.ev.some((e) => e.v === p.name && !e.done && e.day - state.day < 3);
    p.uS = snowLine;
    if (p.mesh?.userData.uS) {
      p.mesh.userData.uS.mål = snowLine;
    }
    if (p.tø !== wasThawed) {
      (p.tø ? closed : opened).push(p);
    }
    if (p.bar > 0.08 && !p.tø) {
      p.q = Math.min(p.q, 62);
    }
  }
  for (const p of state.paths) {
    if (p.t === 'lang') {
      const snowLine = pisteSnowLine(p);
      const wasThawed = !!p.tø;
      p.bar = snowLine < -14 ? 0 : p.s.filter((q) => q.y < snowLine + 3).length / p.s.length;
      p.tø = !isSummerNow() && p.bar > (wasThawed ? 0.06 : 0.14);
      p.uS = snowLine;
      p.name = 'Langrendssporet';
      if (!isSummerNow() && p.tø !== wasThawed) {
        (p.tø ? closed : opened).push(p);
      }
    }
  }
  if (announce && playing && speed < 5 && closed.length) {
    toast(
      `${closed
        .map((p) => p.name)
        .slice(0, 3)
        .join(
          ', ',
        )}${closed.length > 3 ? ` og ${closed.length - 3} mere` : ''} mangler sne og er lukket. Snekanoner holder ${closed[0].t === 'lang' ? 'sporet hvidt' : 'løjperne hvide'}`,
      'bad',
      ['Se', () => openSheet('obj', closed[0])],
    );
  } else if (announce && playing && speed < 5 && opened.length) {
    toast(
      `Der er sne nok igen på ${opened
        .map((p) => p.name)
        .slice(0, 3)
        .join(', ')}`,
    );
  }
  return closed.length + opened.length;
}

// Lader snegrænsen glide blødt, så sneen ikke forsvinder i ryk.
function animateSnowLine(dt) {
  const blend = clamp(dt * 0.5);
  const target = playing ? currentSnowLine() : -20;
  THAW.v.value = Math.abs(THAW.v.value - target) < 0.05 ? target : lerp(THAW.v.value, target, blend);
  for (const p of state.paths) {
    if (p.t === 'lang') {
      const lineUniform = p.mesh?.userData.uS;
      const wantedLine = p.uS ?? -20;
      if (lineUniform) {
        lineUniform.value =
          Math.abs(lineUniform.value - wantedLine) < 0.05
            ? wantedLine
            : lerp(lineUniform.value, wantedLine, blend);
      }
    }
  }
  for (const p of state.pistes) {
    const lineUniform = p.mesh?.userData.uS;
    if (lineUniform && lineUniform.mål !== undefined) {
      lineUniform.value =
        Math.abs(lineUniform.value - lineUniform.mål) < 0.05
          ? lineUniform.mål
          : lerp(lineUniform.value, lineUniform.mål, blend);
    }
  }
}

// Snerydning efter snestorm
// Gør snerydningen fem gange hurtigere om natten.
const nightWorkFactor = () => (state.h >= 22.5 || state.h < 6.5 ? 5 : 1);

// De lifte, der stadig ligger under sne.
const buriedLifts = () => state.lifts.filter((l) => l.sne > 0);

// Snelagene, der ligger på vejene.
let roadSnowMeshes = [];

// Lægger sne på vejene efter en storm eller fjerner den igen.
function buildRoadSnow() {
  roadSnowMeshes.forEach(removeFromScene);
  roadSnowMeshes = [];
  if (!(state.vejsne > 0)) {
    return;
  }
  for (const p of streets()) {
    if (p.t !== 'lang' && p.t !== 'baand' && p.t !== 'vandre') {
      const hw = p.w / 2;
      const m = new three.MeshLambertMaterial({ vertexColors: true, ...overlayOptions(4) });
      const h = stripMesh(
        p.s,
        p.len,
        0.16,
        [
          [-hw - 0.8, 0, 0],
          [-hw, 0.12, 1],
          [0, 0.2, 1],
          [hw, 0.12, 1],
          [hw + 0.8, 0, 0],
        ],
        m,
        0.96,
        { fade: false },
      );
      scene.add(h);
      roadSnowMeshes.push(h);
    }
  }
}

// Formen på snebunken ved en begravet lift. Den laves kun én gang.
const snowPileGeometry = (() => {
  let o = null;
  return () =>
    o ||
    (o = buildGeometry((b) => {
      for (const [x, y, z, q, k] of [
        [0, 0, 0, 3.2, 0.62],
        [-2.6, 0, -1.8, 2.6, 0.55],
        [2.5, 0, -2.2, 2.7, 0.56],
        [-1.2, 0, -5, 2.9, 0.5],
        [1.7, 0, -6, 2.4, 0.48],
        [-2.3, 0, 2.2, 2.2, 0.56],
        [2.6, 0, 2, 2.3, 0.5],
      ]) {
        const e = new three.IcosahedronGeometry(1, 2);
        e.scale(q, q * k, q);
        b.at(e, 0xf6faff, x, y, z);
      }
    }));
})();

// Viser snebunkerne og gør dem mindre, mens der bliver ryddet.
function updateSnowPiles() {
  for (const lift of state.lifts) {
    if (lift.sne > 0 && lift.pts) {
      if (!lift.dyn) {
        lift.dyn = new three.Mesh(snowPileGeometry(), frozenMaterial);
        lift.dyn.geometry.userData.fælles = true;
        lift.dyn.castShadow = lift.dyn.receiveShadow = true;
        lift.dyn.position.set(lift.a[0], heightAt(...lift.a), lift.a[1]);
        lift.dyn.rotation.y = lift.yaw;
        scene.add(lift.dyn);
      }
      lift.dyn.scale.set(1, 0.12 + 0.88 * lift.sne, 1);
    } else if (lift.dyn) {
      scene.remove(lift.dyn);
      lift.dyn = null;
    }
  }
  for (const mesh of roadSnowMeshes) {
    mesh.material.opacity = clamp(state.vejsne * 1.6);
  }
}

// Dækker lifte og veje med sne efter en snestorm.
function buryInSnow() {
  for (const l of state.lifts) {
    if (LIFT_TYPES[l.type].k !== 'funi') {
      l.sne = 1;
    }
  }
  state.vejsne = 1;
  buildRoadSnow();
  toast(
    `Stormen har begravet ${state.lifts.length} lifte og vejene i sne. ` +
      (state.staff.ryd
        ? 'Snerydderne er i gang'
        : 'Du har ingen snerydning, så det tager det meste af formiddagen'),
    state.staff.ryd ? '' : 'bad',
  );
}

// Bygger en gul sneplov.
const makePlowMesh = () => {
  const mesh = new three.Mesh(
    buildGeometry((builder) => {
      builder.rb(1.5, 1.05, 2.3, 0, 0.5, -0.2, 0xf0a61d, 0.18);
      builder.rb(1.3, 1, 1.1, 0, 1.5, -0.5, 0x9fd0ea, 0.12);
      builder.rb(1.45, 0.18, 1.25, 0, 2.45, -0.5, 0xf0a61d, 0.06);
      builder.rb(2.1, 0.9, 0.6, 0, 0.15, 1.4, 0xd3222c, 0.12);
      builder.cyl(0.2, 0.24, 1.3, 0.3, 1, 1.2, 0xd3222c, 8);
      for (const side of [-1, 1]) {
        builder.rb(0.42, 0.7, 2.5, side * 0.85, 0, -0.2, 0x23272d, 0.2);
      }
    }),
    modelMaterial,
  );
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
};

// Vælger, hvad den næste sneplov skal rydde.
function nextPlowJob() {
  const i = movers.filter((m) => m.k === 'ryd').map((m) => m.to);
  if (state.vejsne > 0 && !i.includes(ROAD_JOB) && state.rydF == null) {
    return ROAD_JOB;
  }
  const L = buriedLifts()
    .filter((l) => !i.includes(l))
    .sort(
      (a, b) =>
        (b.name === state.rydF) - (a.name === state.rydF) ||
        distanceBetween(...a.a, 8, 88) - distanceBetween(...b.a, 8, 88),
    );
  return L[0] || (state.vejsne > 0 && !i.includes(ROAD_JOB) ? ROAD_JOB : null);
}

// Stedet, sneplovene kører hen til, når vejene skal ryddes.
const ROAD_JOB = { x: -8, z: 97, vej: true };

// Sender snerydderne ud og melder til, når al sneen er væk.
function stepPlowing(dt) {
  const buried = buriedLifts();
  if (!buried.length && !(state.vejsne > 0)) {
    return;
  }
  const plowCount = state.staff.ryd || 0;
  const work = (dt / 16) * nightWorkFactor();
  if (state.h >= 5 && state.h < 21) {
    if (plowCount) {
      while (movers.filter((mover) => mover.k === 'ryd').length < plowCount) {
        const job = nextPlowJob();
        if (!job) {
          break;
        }
        movers.push({
          k: 'ryd',
          x: 10 + randomRange(4),
          z: 88,
          home: [10, 88],
          to: job,
          mesh: makePlowMesh(),
          t: 0,
          v: 14,
        });
      }
    } else {
      for (const lift of buried) {
        lift.sne = Math.max(0, lift.sne - work / (5 + buried.indexOf(lift) * 0.5));
      }
      state.vejsne = Math.max(0, state.vejsne - work / 3.5);
    }
  }
  if (!(state.vejsne > 0) && roadSnowMeshes.length) {
    buildRoadSnow();
  }
  if (!buriedLifts().length && !(state.vejsne > 0) && playing) {
    state.rydF = null;
    toast('Alle lifte og veje er ryddet for sne');
  }
}

// Rydder sne dér, hvor ploven holder, og finder næste opgave.
function plowAt(m, dt) {
  const t = (dt / 16) * nightWorkFactor();
  if (m.to.vej) {
    state.vejsne = Math.max(0, state.vejsne - t / 0.7);
    if (state.vejsne > 0) {
      return;
    }
  } else {
    if (!state.lifts.includes(m.to)) {
      m.to.sne = 0;
    }
    m.to.sne = Math.max(0, m.to.sne - t / 0.65);
    if (m.to.sne > 0) {
      return;
    }
    if (m.to.name === state.rydF) {
      state.rydF = null;
    }
  }
  const o = nextPlowJob();
  m.t = 0;
  if (o) {
    m.to = o;
    m.rute = undefined;
    m.rb = undefined;
  } else {
    m.back = true;
  }
}
