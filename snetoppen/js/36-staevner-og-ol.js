/*
  Discipliner, stævner, rivaler og ens eget hold
  Hvor stævner kan holdes, og hvad der mangler
  Vinter-OL fra ansøgning til afslutning
  state.ev: k er disciplinen, lvl størrelsen, v stedet, day dagen, done om det er slut
*/

// Stævner og skiløb
// Alle stævnernes discipliner: navn, forklaring, krav til løjpen og portenes mål.
const DISCIPLINES = {
  sl: {
    n: 'Slalom',
    i: 'Tætte porte. Blå, rød eller sort løjpe',
    d: [1, 3],
    len: 40,
    gap: 6.5,
    amp: 0.46,
    hw: 1.7,
  },
  gs: {
    n: 'Storslalom',
    i: 'Lange sving. Rød eller sort løjpe',
    d: [2, 3],
    len: 65,
    gap: 11,
    amp: 0.52,
    hw: 2.1,
  },
  dh: { n: 'Styrtløb', i: 'Fuld fart. Sort løjpe', d: [3, 3], len: 85, gap: 19, amp: 0.45, hw: 2.7 },
  fs: { n: 'Freestyle', i: 'Hop, rails og tricks i en funpark' },
  hop: { n: 'Skihop', i: 'Længst og flottest på skihoppet' },
  mo: { n: 'Pukkelpist', i: 'Dommerne giver point for sving, hop og fart. Kræver pukler på en løjpe' },
  xc: { n: 'Langrend', i: 'Alle starter samtidig på et langrendsspor' },
  ds: { s: 1, n: 'Downhill', i: 'Hurtigst ned ad en blå, rød eller sort cykelrute' },
  ss: { s: 1, n: 'Slopestyle', i: 'Saltoer på hoppene. Kræver en rute med mindst 3 hop' },
  bl: { s: 1, n: 'Bjergløb', i: 'Alle løber op ad en vandresti på samme tid' },
};

// De fire størrelser stævner: pris, penge, omdømme, krav og hvor dygtige rivalerne er.
const EVENT_LEVELS = [
  { n: 'Lokalt stævne', fee: 8e3, sp: 45e3, rep: 1.2, crowd: 25, star: 1, lo: 30, hi: 60, pz: 15e3 },
  {
    n: 'Landsstævne',
    fee: 35e3,
    sp: 150e3,
    rep: 2.6,
    crowd: 60,
    star: 2,
    lo: 52,
    hi: 80,
    pz: 50e3,
    r: 60,
    beds: 40,
  },
  {
    n: 'World Cup',
    fee: 110e3,
    sp: 450e3,
    rep: 5,
    crowd: 120,
    star: 4,
    lo: 72,
    hi: 96,
    pz: 180e3,
    r: 78,
    beds: 120,
    kl: 1,
    snow: 50,
  },
  {
    n: 'Vinter-OL',
    fee: 0,
    sp: 800e3,
    rep: 3,
    crowd: 230,
    star: 3,
    lo: 82,
    hi: 99,
    pz: 350e3,
    r: 70,
    beds: 200,
    kl: 1,
    ol: 1,
  },
];

// De tre slags træning: pris og hvor meget løberen bliver bedre pr. dag.
const TRAINING_LEVELS = [
  { n: 'Hvile', c: 0, u: 0 },
  { n: 'Let træning', c: 1200, u: 0.7 },
  { n: 'Hård træning', c: 3800, u: 1.6 },
];

// Forkortelser for de ti lande, der er med.
const NATIONS = ['DEN', 'NOR', 'SWE', 'AUT', 'SUI', 'ITA', 'FRA', 'GER', 'FIN', 'CAN'];

// Fornavne til rivalerne, i samme rækkefølge som landene.
const RIVAL_FIRST_NAMES = [
  ['Magnus', 'Karla', 'Villads', 'Alma'],
  ['Sindre', 'Ingrid', 'Eirik', 'Tuva'],
  ['Albin', 'Elsa', 'Nils', 'Vera'],
  ['Florian', 'Resi', 'Xaver', 'Leni'],
  ['Reto', 'Seraina', 'Urs', 'Flurina'],
  ['Dario', 'Chiara', 'Enzo', 'Giada'],
  ['Bastien', 'Margaux', 'Loïc', 'Élodie'],
  ['Jannik', 'Svenja', 'Korbinian', 'Frieda'],
  ['Eetu', 'Aino', 'Onni', 'Helmi'],
  ['Tyler', 'Maddie', 'Wyatt', 'Paige'],
];

// Opdigtede efternavne til rivalerne, i samme rækkefølge som landene.
const RIVAL_SURNAMES = [
  ['Vestergaard', 'Mølholm', 'Thyregod'],
  ['Fjellstad', 'Brekkhus', 'Solvang'],
  ['Snöberg', 'Granlid', 'Isaksdal'],
  ['Steinbichl', 'Almhofer', 'Gratzner'],
  ['Bergmattli', 'Zurflüeli', 'Schneeli'],
  ['Nevoso', 'Pratoalto', 'Montaldi'],
  ['Montclair', 'Neigeval', 'Sapinière'],
  ['Tannhuber', 'Eisenried', 'Schneebichler'],
  ['Lumikangas', 'Jäävirta', 'Huurinen'],
  ['Frostwick', 'Snowden-Hale', 'Pinecrest'],
];

// Finder på en rival fra et bestemt land.
const randomRival = (n) => {
  const i = n < 0 ? 0 : n;
  return {
    n: RIVAL_FIRST_NAMES[i][randomRange(4) | 0] + ' ' + RIVAL_SURNAMES[i][randomRange(3) | 0],
    nat: NATIONS[i],
  };
};

// Skriver en tid som minutter og sekunder med komma.
const formatRaceTime = (t) => {
  const m = (t / 60) | 0;
  const s = t - m * 60;
  return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(2).replace('.', ',');
};

// Laver en ny ung løber, man kan ansætte til holdet.
const makeTalent = () => ({
  ...randomRival(0),
  n: FIRST_NAMES[randomRange(FIRST_NAMES.length) | 0] + ' ' + LAST_NAMES[randomRange(LAST_NAMES.length) | 0],
  niv: (32 + randomRange(26)) | 0,
  sp: Object.keys(DISCIPLINES)[randomRange(7) | 0],
  tr: 1,
  f: randomRange(1e6) | 0,
});

// Ny dag: ansatte får erfaring, holdet bliver bedre, og nye talenter kan komme til.
function dayPeople() {
  for (const f of state.folk) {
    f.x += state.folk.some((q) => q.r === f.r && q.l) ? 1.5 : 1;
    if (f.k && !--f.k) {
      f.x += 8;
      toast(f.n + ' er tilbage fra kursus');
    }
  }
  for (const t of state.team) {
    t.niv = Math.min(97, t.niv + TRAINING_LEVELS[t.tr].u * (t.niv > 75 ? 0.55 : 1));
  }
  if (!state.cand.length || state.day % 5 === 0) {
    state.cand = [makeTalent(), makeTalent(), makeTalent()];
  }
}

// Hvor kan man holde stævnet, og hvad mangler der?
// Løjpens stykke med pukler, med længde og midte.
const mogulCourse = (p) => {
  const z = mogulZone(p);
  return z ? { ...z, len: z.d1 - z.d0, c: (z.a0 + z.a1) / 2 } : { len: 0 };
};

// Finder alle steder på bjerget, hvor en disciplin kan holdes.
const findVenues = (k, lvl = 0) =>
  k === 'bl'
    ? openTracks()
        .map((x, i) => ({
          id: 'Vandresti' + (i ? ' ' + (i + 1) : ''),
          n: 'Vandresti' + (i ? ' ' + (i + 1) : ''),
          x,
        }))
        .filter((v) => isSummerNow() && v.x.len >= 60)
    : k === 'ds' || k === 'ss'
      ? state.pistes
          .filter(
            (p) =>
              p.mtb &&
              p.open &&
              !p.luk &&
              (k === 'ds' ? p.diff > 0 && p.len >= 80 : p.hopd?.length > 2 && p.len >= 60),
          )
          .map((p) => ({ id: p.name, n: p.name, p }))
      : isSummerNow()
        ? []
        : k === 'xc'
          ? openTracks()
              .map((x, i) => ({
                id: 'Langrendsspor' + (i ? ' ' + (i + 1) : ''),
                n: 'Langrendsspor' + (i ? ' ' + (i + 1) : ''),
                x,
              }))
              .filter((v) => v.x.len >= 50)
          : k === 'hop'
            ? state.b
                .filter((b) => b.t === 'hop2' || (b.t === 'hop1' && !lvl))
                .map((b) => ({
                  id: 'hop' + Math.round(b.x) + ',' + Math.round(b.z),
                  n: BUILDING_TYPES[b.t].n,
                  b,
                }))
            : state.pistes
                .filter(
                  (p) =>
                    !p.t &&
                    p.open &&
                    !p.luk &&
                    !p.tø &&
                    (k === 'mo'
                      ? p.up.puk && mogulCourse(p).len >= 25
                      : k === 'fs'
                        ? p.up.park && p.kick?.length
                        : !p.up.puk &&
                          p.diff >= DISCIPLINES[k].d[0] &&
                          p.diff <= DISCIPLINES[k].d[1] &&
                          p.len >= DISCIPLINES[k].len),
                )
                .map((p) => ({ id: p.name, n: p.name, p }));

// Det sted, der er valgt til stævnet, hvis det stadig kan bruges.
const chosenVenue = (e) => findVenues(e.k, e.lvl).find((v) => v.id === e.v);

// Liste over det, der mangler, før stævnet kan holdes.
function missingForEvent(contest) {
  const levelInfo = EVENT_LEVELS[contest.lvl];
  const missing = [];
  const foundVenue = chosenVenue(contest);
  if (!foundVenue) {
    missing.push(
      contest.k === 'bl'
        ? 'En vandresti på mindst 600 m'
        : contest.k === 'ds'
          ? 'En blå, rød eller sort cykelrute på mindst 800 m'
          : contest.k === 'ss'
            ? 'En cykelrute med mindst 3 hop'
            : contest.k === 'xc'
              ? 'Et langrendsspor på mindst 500 m'
              : contest.k === 'hop'
                ? contest.lvl
                  ? 'En stor skihop'
                  : 'En skihop'
                : contest.k === 'fs'
                  ? 'En løjpe med funpark'
                  : contest.k === 'mo'
                    ? 'En løjpe med pukkelpist på mindst 250 m'
                    : 'En ' +
                      (contest.k === 'dh'
                        ? 'sort'
                        : contest.k === 'gs'
                          ? 'rød eller sort'
                          : 'blå, rød eller sort') +
                      ` løjpe på mindst ${DISCIPLINES[contest.k].len * 10} m`,
    );
  } else if (foundVenue.p && !foundVenue.p.mtb && !foundVenue.p.up.arena) {
    missing.push('Stævneudstyr på ' + foundVenue.n);
  }
  if (levelInfo.r && state.rep < levelInfo.r) {
    missing.push((levelInfo.r / 20).toLocaleString('da-DK') + ' stjerner i omdømme');
  }
  if (levelInfo.beds && state.b.reduce((a, b) => a + bedsOf(b), 0) < levelInfo.beds) {
    missing.push(levelInfo.beds + ' senge');
  }
  if (contest.lvl && !state.b.some((b) => b.t === 'redning')) {
    missing.push('En redningsstation');
  }
  if (levelInfo.kl && !state.b.some((b) => b.t === 'hospital')) {
    missing.push('Et hospital');
  }
  if (levelInfo.snow && !isSummerNow() && state.snow < levelInfo.snow) {
    missing.push(levelInfo.snow + ' cm sne');
  }
  return missing;
}

// Vinter-OL: én gang pr. sæson, når alle konkurrencer har været holdt
// De syv discipliner ved vinter-OL.
const OLYMPIC_EVENTS = ['sl', 'gs', 'dh', 'fs', 'hop', 'mo', 'xc'];

// Hvad det koster at søge om vinter-OL.
const OLYMPIC_FEE = 500e3;

// Alle sengepladser på bjerget lagt sammen.
const totalBeds = () => state.b.reduce((a, b) => a + bedsOf(b), 0);

// De OL-discipliner, man allerede har holdt stævne i.
const heldDisciplines = () => {
  const s = new Set(state.holdt || []);
  const p = `${state.slot}-${state.d0}-`;
  for (const k in starProfile.st) {
    if (k.startsWith(p)) {
      const m = /^\d+-([a-z]+)\d-/.exec(k.slice(p.length));
      if (m && OLYMPIC_EVENTS.includes(m[1])) {
        s.add(m[1]);
      }
    }
  }
  return OLYMPIC_EVENTS.filter((k) => s.has(k));
};

// Det bedste sted til en OL-disciplin, helst med udstyr og snekanoner.
const bestOlympicVenue = (k) =>
  findVenues(k, 3).sort(
    (a, b) => (b.p?.up.arena || 0) * 4 + (b.p?.up.sne || 0) - ((a.p?.up.arena || 0) * 4 + (a.p?.up.sne || 0)),
  )[0];

// Kravene for at få vinter-OL, og om hvert af dem er opfyldt.
function olympicDemands() {
  const heldEvents = heldDisciplines();
  const demands = [];
  const notHeld = OLYMPIC_EVENTS.filter((k) => !heldEvents.includes(k));
  const venueList = OLYMPIC_EVENTS.map((k) => ({ k, v: bestOlympicVenue(k) }));
  const withoutVenue = venueList.filter((q) => !q.v || (q.v.p && !q.v.p.up.arena));
  const withoutSnow = venueList.filter((q) => q.v?.p && !q.v.p.up.sne);
  demands.push([
    `Hold alle 7 slags stævner mindst én gang`,
    !notHeld.length,
    notHeld.length ? 'Mangler: ' + notHeld.map((k) => DISCIPLINES[k].n).join(', ') : '',
  ]);
  demands.push(['Mindst 200 sengepladser', totalBeds() >= 200, 'Du har ' + formatNumber(totalBeds())]);
  demands.push([
    'En bane til alle 7 discipliner',
    !withoutVenue.length,
    withoutVenue.length
      ? 'Mangler: ' +
        withoutVenue.map((q) => (q.v ? `stævneudstyr på ${q.v.n}` : DISCIPLINES[q.k].n)).join(', ')
      : '',
  ]);
  demands.push([
    'Snekanoner på OL-løjperne',
    !withoutSnow.length && venueList.some((q) => q.v?.p),
    withoutSnow.length ? 'Mangler på: ' + [...new Set(withoutSnow.map((q) => q.v.n))].join(', ') : '',
  ]);
  demands.push([
    '4 stjerner i omdømme',
    state.rep >= 80,
    'Du har ' + (state.rep / 20).toLocaleString('da-DK', { maximumFractionDigits: 1 }),
  ]);
  demands.push([
    'Hospital og redningsstation',
    ['hospital', 'redning'].every((t) => state.b.some((b) => b.t === t)),
    '',
  ]);
  const alreadyHeld = state.olS === seasonNumber();
  demands.push([
    'Kun én gang pr. sæson, og senest dag 20',
    !alreadyHeld && dayOfSeason() <= 20,
    alreadyHeld
      ? 'Du har allerede holdt OL i denne sæson'
      : dayOfSeason() > 20
        ? 'Søg igen i næste sæson'
        : `Det er dag ${dayOfSeason()}`,
  ]);
  return demands;
}

// Betaler og sender ansøgningen om vinter-OL.
function applyForOlympics() {
  if (
    olympicDemands().some((k) => !k[1]) ||
    !canAfford(OLYMPIC_FEE) ||
    state.ol?.st === 'klar' ||
    state.ol?.st === 'søgt'
  ) {
    return;
  }
  pay('Vinter-OL', OLYMPIC_FEE);
  state.olS = seasonNumber();
  state.ol = { st: 'søgt', dag: state.day, m: {} };
  beep(620);
  toast('Ansøgningen er sendt. Svaret kommer i morgen');
  saveGame();
}

// Ny dag: giver svar på ansøgningen, planlægger legene og slutter dem til tiden.
function olympicsNewDay() {
  const olympics = state.ol;
  if (!olympics) {
    return;
  }
  if (olympics.st === 'søgt' && state.day > olympics.dag) {
    const firstDay = state.day + 2;
    state.ev
      .filter((e) => !e.done && e.day >= firstDay)
      .sort((a, b) => a.day - b.day)
      .forEach((e, i) => (e.day = firstDay + 7 + i));
    olympics.st = 'klar';
    olympics.fra = firstDay;
    OLYMPIC_EVENTS.forEach((k, i) =>
      state.ev.push({ k, lvl: 3, v: bestOlympicVenue(k)?.id || '', day: firstDay + i, done: 0 }),
    );
    awardStar(`${state.slot}-${state.d0}-olja-${seasonNumber()}`, 2);
    Lyd.fx('sejr');
    toast(`Du har fået Vinter-OL! Det begynder om ${firstDay - state.day} dage`, '', [
      'Se',
      () => openSheet('ol'),
    ]);
  } else if (olympics.st === 'klar' && state.day > olympics.fra + 6) {
    endOlympics();
  }
}

// Slutter OL og giver penge, omdømme og stjerner efter, hvor godt det gik.
function endOlympics() {
  const O1 = state.ol;
  if (O1.st !== 'klar') {
    return;
  }
  O1.st = 'slut';
  const n = O1.n || 0;
  const b = Math.round(((n / 7) * 2e6) / 1e4) * 1e4;
  O1.b = b;
  if (b) {
    earn('Vinter-OL', b);
  }
  state.rep = clamp(state.rep + n, 0, 100);
  state.c.ol = (state.c.ol || 0) + 1;
  awardStar(`${state.slot}-${state.d0}-ol-${seasonNumber()}`, Math.round((n / 7) * 12));
  O1.vis = 1;
  fireworkTime = 20;
  if (!sheet && !tool && !race) {
    openSheet('ol');
  }
  saveGame(true);
}

// Er det OL nu, eller begynder det i morgen.
const areOlympicsOn = () => state?.ol?.st === 'klar' && state.day >= state.ol.fra - 1;

// Modellen med den olympiske ild og flagene.
let olympicModel = null;

// Finder plads til den olympiske ild i dalen og får flammen til at blafre.
function drawOlympics() {
  const isActive = playing && areOlympicsOn();
  if (!isActive) {
    if (olympicModel) {
      removeFromScene(olympicModel);
      olympicModel = null;
    }
    return;
  }
  if (!olympicModel || olympicModel.userData.s !== state.slot + state.ol.fra) {
    removeFromScene(olympicModel);
    let position = [-22, 48];
    for (let i = 0; i < 140; i++) {
      const a = i * 2.4;
      const q = [Math.cos(a) * (8 + i * 0.6), 66 + Math.sin(a) * (4 + i * 0.45)];
      if (
        !hitsBuilding(...q, 6.5) &&
        !hitsPiste(...q, 6) &&
        Math.abs(q[1] - 100) > 13 &&
        !state.lifts.some((l) => {
          const x = q[0] - l.a[0];
          const z = q[1] - l.a[1];
          const u = x * l.dx + z * l.dz;
          return (
            distanceBetween(...q, ...l.a) < 25 ||
            (u > -12 && u < l.len + 12 && Math.abs(x * l.dz - z * l.dx) < 9)
          );
        }) &&
        !streets().some((p) => isInsideTrack(...q, [p], 6)) &&
        heightAt(...q) < 6
      ) {
        position = q;
        break;
      }
    }
    const builder = new ModelBuilder();
    const flagColors = [
      [0xd3222c, 0xffffff],
      [0x1c6fd0, 0xf0b323],
      [0x1f8f4d, 0xffffff],
      [0xf0b323, 0x23272d],
      [0xffffff, 0x1c6fd0],
      [0xd3222c, 0xf0b323],
      [0x7a3fa0, 0xffffff],
      [0x17a2a8, 0xffffff],
    ];
    builder.cyl(3.2, 3.6, 0.7, 0, 0, 0, 0xe6ebee, 16);
    builder.cyl(2.2, 2.6, 0.7, 0, 0.7, 0, 0xf4f6f7, 16);
    builder.cyl(0.35, 0.8, 4.2, 0, 1.4, 0, 0xc9d1d6, 10);
    builder.cyl(1.7, 0.5, 1.1, 0, 5.5, 0, 0xd9a62e, 14);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const x = Math.cos(a) * 5.2;
      const z = Math.sin(a) * 5.2;
      builder.cyl(0.07, 0.09, 6.5, x, 0, z, 0xb9c0c5, 6);
      const [c1, c2] = flagColors[i];
      for (let k = 0; k < 3; k++) {
        builder.box(1.9, 0.42, 0.07, x + 1, 5 + k * 0.42, z, k === 1 ? c2 : c1);
      }
    }
    olympicModel = new three.Group();
    olympicModel.userData.s = state.slot + state.ol.fra;
    const m = new three.Mesh(builder.geo(), frozenMaterial);
    m.castShadow = m.receiveShadow = true;
    olympicModel.add(m);
    const f = new three.Group();
    for (const [r1, h, c] of [
      [1.15, 3, 0xff7a1a],
      [0.75, 2.3, 0xffc23d],
      [0.38, 1.5, 0xfff2b8],
    ]) {
      const q = new three.Mesh(
        new three.ConeGeometry(r1, h, 9),
        new three.MeshBasicMaterial({ toneMapped: false, color: c, transparent: true, opacity: 0.9 }),
      );
      q.position.y = 6.5 + h / 2;
      f.add(q);
    }
    olympicModel.add(f);
    olympicModel.position.set(position[0], heightAt(...position), position[1]);
    scene.add(olympicModel);
  }
  const flameLit = state.day >= state.ol.fra || state.h > 19.5;
  olympicModel.children[1].visible = flameLit;
  olympicModel.children[1].children.forEach((q, i) => {
    q.scale.set(
      1 + 0.12 * Math.sin(animationTime * 9 + i * 2),
      1 + 0.2 * Math.sin(animationTime * 11 + i * 3),
      1 + 0.12 * Math.cos(animationTime * 8 + i),
    );
    q.rotation.y = animationTime * (2 + i);
  });
  if (state.day === state.ol.fra - 1 && state.h > 19.5 && !state.ol.åb) {
    state.ol.åb = 1;
    fireworkTime = 26;
    Lyd.fx('heja');
    toast('Den olympiske ild er tændt. Legene begynder i morgen kl. 10', '', [
      'Se',
      () => {
        cameraView.x = olympicModel.position.x;
        cameraView.z = olympicModel.position.z;
        cameraView.dist = 70;
      },
    ]);
  }
}
