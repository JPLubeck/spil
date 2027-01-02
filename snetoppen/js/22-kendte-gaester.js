/*
  Kendte gæster melder sig dagen før, går efter deres ønsker og skriver en anmeldelse.
  state.vip har k (hvem), st (meldt, her eller slut), dag (ankomst), p (stjerner i anmeldelsen) og L (dagens oplevelser).
  I L er kø den længste ventetid, gr klagerne, b besøgte steder, d løjpernes farver og fald, hvor slemt gæsten er faldet.
*/

// Kendte gæster: de melder sig dagen før, har ønsker og skriver en anmeldelse
// Alle ønsker, en kendt gæst kan have, og de linjer, de giver i anmeldelsen.
const VIP_WISHES = {
  // T: ønske, ok: opfyldt?, god/skidt: linje i anmeldelsen
  kø: {
    t: 'Kort ventetid ved lifterne',
    ok: (L) => L.kø < 26,
    god: 'Jeg stod næsten ikke i kø.',
    skidt: 'Jeg brugte halve dagen på at stå i kø.',
  },
  sne: {
    t: 'God sne på løjperne',
    ok: (L) => L.ture > 0 && !L.gr.includes('sne'),
    god: 'Sneen var i topform.',
    skidt: 'Løjperne var slidte og isede.',
  },
  mad: {
    t: 'Et godt måltid',
    ok: (L) => L.b.includes('restaurant') || L.b.includes('cafe'),
    god: 'Maden fortjener et kapitel for sig.',
    skidt: 'Jeg måtte nøjes med en müslibar.',
    gør: ['restaurant', 'cafe'],
  },
  sort: {
    t: 'Mindst én tur på en sort løjpe',
    ok: (L) => L.d.includes(3),
    god: 'De sorte løjper giver sved på panden.',
    skidt: 'Jeg fandt aldrig en rigtig udfordring.',
  },
  leg: {
    t: 'En løjpe med pukler eller funpark',
    ok: (L) => L.leg,
    god: 'Puklerne og hoppene er en fest.',
    skidt: 'Jeg savnede pukler og hop.',
  },
  udsigt: {
    t: 'En kakao med udsigt højt på bjerget',
    ok: (L) => L.højt,
    god: 'Kakaoen med udsigt over dalen glemmer jeg aldrig.',
    skidt: 'Der var ingen steder at nyde udsigten oppefra.',
    top: true,
  },
  bar: {
    t: 'God stemning til afterski',
    ok: (L) => L.b.includes('bar'),
    god: 'Afterskien var lige så god som skiløbet.',
    skidt: 'Klokken 16 var der ingen steder at gå hen.',
    gør: ['bar'],
    fra: 15,
  },
  by: {
    t: 'Skøjtebane eller karrusel i byen',
    ok: (L) => L.b.includes('skojte') || L.b.includes('karrusel'),
    god: 'Byen er hyggelig, også uden ski.',
    skidt: 'Uden ski på fødderne er der ikke meget at lave.',
    gør: ['skojte', 'karrusel'],
  },
  grand: {
    t: 'Et grandhotel',
    ok: () => state.b.some((b) => b.t === 'grand'),
    god: 'Grandhotellet er i verdensklasse.',
    skidt: 'Hotellerne er for beskedne til mig.',
  },
  butik: {
    t: 'Shopping i en sportsbutik',
    ok: (L) => L.b.includes('butik'),
    god: 'Jeg gik hjem med to poser fra sportsbutikken.',
    skidt: 'Jeg fik ikke brugt en eneste krone på tøj.',
    gør: ['butik'],
  },
  kælk: {
    t: 'En kælkebakke til børnene',
    ok: () => state.pistes.some((p) => p.t && p.open && !p.tø),
    god: 'Børnene ville slet ikke hjem fra kælkebakken.',
    skidt: 'Børnene spurgte hele dagen efter en kælkebakke.',
  },
  skole: {
    t: 'En skiskole',
    ok: () => state.b.some((b) => b.t === 'skole'),
    god: 'Skiskolen er tålmodig og sjov.',
    skidt: 'Ingen kunne lære de små at stå på ski.',
  },
  wc: {
    t: 'Toiletter i nærheden',
    ok: (L) => !L.gr.includes('toilet'),
    god: 'Der er altid et toilet i nærheden. Det betyder noget!',
    skidt: 'Vi ledte længe efter et toilet.',
  },
  tryg: {
    t: 'Ingen uheld',
    ok: (L) => !L.fald,
    god: 'Jeg følte mig tryg hele dagen.',
    skidt: 'Jeg faldt og slog mig.',
  },
  fest: {
    t: 'God stemning på baren om aftenen',
    ok: (L) => L.b.includes('bar'),
    god: 'Aftenen på baren var lige så god som turen.',
    skidt: 'Om aftenen var der ingen steder at gå hen.',
    gør: ['bar'],
    fra: 15,
  },
  rute: {
    t: 'Velholdte cykelruter',
    ok: (L) => L.ture > 0 && !L.gr.includes('sne'),
    god: 'Ruterne er bygget med kærlighed.',
    skidt: 'Ruterne trænger til en skovl og en kærlig hånd.',
  },
  hop: {
    t: 'En cykelrute med mindst fire hop',
    ok: (L) => L.hop,
    god: 'Jeg var mere i luften end på jorden.',
    skidt: 'Jeg ledte forgæves efter nogle ordentlige hop.',
  },
  msort: {
    t: 'En tur på en rød eller sort cykelrute',
    ok: (L) => L.d.some((d) => d > 1),
    god: 'De svære ruter fik pulsen helt op.',
    skidt: 'Ruterne var for tamme til mig.',
  },
  let: {
    t: 'En grøn eller blå cykelrute',
    ok: (L) => L.d.some((d) => d < 2),
    god: 'Selv børnene kunne være med på cyklerne.',
    skidt: 'Der var ingen rute, som børnene turde køre på.',
  },
  koncert: {
    t: 'En koncert under åben himmel',
    ok: (L) => L.konc,
    god: 'Koncerten i aftensolen gav mig gåsehud.',
    skidt: 'Aftenen var alt for stille. Hvor er musikken?',
  },
  bad: {
    t: 'En tur i friluftsbadet',
    ok: (L) => L.b.includes('skojte'),
    god: 'Badet med udsigt til bjerget er genialt.',
    skidt: 'Jeg fik aldrig dyppet tæerne.',
    gør: ['skojte'],
  },
  bager: {
    t: 'Friskbagt brød',
    ok: (L) => L.b.includes('bageri'),
    god: 'Bagerens boller er rejsen værd.',
    skidt: 'Jeg fandt ikke en eneste frisk bolle.',
    gør: ['bageri'],
  },
  gåtur: {
    t: 'En vandretur på bjerget',
    ok: (L) => L.gå,
    god: 'Stien snor sig smukt op ad bjerget.',
    skidt: 'Jeg fandt ingen sti at gå på.',
  },
  kig: {
    t: 'Et udsigtspunkt langs stien',
    ok: (L) => L.m?.includes('udsigt'),
    god: 'Fra udsigtspunktet kan man se hele dalen.',
    skidt: 'Der manglede et sted at nyde udsigten.',
  },
  vand: {
    t: 'En bjergsø langs stien',
    ok: (L) => L.m?.includes('sø'),
    god: 'Pausen ved søen var dagens højdepunkt.',
    skidt: 'Jeg havde glædet mig til en bjergsø.',
  },
  rast: {
    t: 'Mad langs vandrestien',
    ok: (L) => L.m?.some((t) => t === 'cafe' || t === 'restaurant'),
    god: 'Kaffen smager bedst på bjerget.',
    skidt: 'Der var ingen steder at spise på turen.',
  },
  dyr: {
    t: 'At se et vildt dyr',
    ok: (L) => L.dyr,
    god: 'Jeg så vilde dyr på helt tæt hold.',
    skidt: 'Jeg så ikke skyggen af et vildt dyr.',
  },
};

// De opfundne kendte gæster: navn, baggrund, niveau, tøjfarve og ønsker.
const VIP_TYPES = {
  anmelder: {
    n: 'Bodil Frostholm',
    r: 'Anmelder fra Vinterbladet',
    sk: 2,
    col: 0x7a3fa0,
    k: ['kø', 'sne', 'mad', 'udsigt', 'wc'],
  },
  stjerne: {
    n: 'Aksel Bratland',
    r: 'Tidligere verdensmester i styrtløb',
    sk: 3,
    col: 0xd3222c,
    k: ['sort', 'sne', 'leg', 'kø', 'bar'],
  },
  influencer: {
    n: 'Mille Skyggebjerg',
    r: 'Influencer med to millioner følgere',
    sk: 1,
    col: 0xe05592,
    k: ['udsigt', 'bar', 'by', 'butik', 'kø'],
  },
  film: {
    n: 'Vera Lindqvist',
    r: 'Filmstjerne på vinterferie',
    sk: 2,
    col: 0x23272d,
    k: ['grand', 'mad', 'butik', 'kø', 'tryg'],
  },
  familie: {
    n: 'Per Snefnug',
    r: 'Skriver om ferier med børn',
    sk: 1,
    col: 0x1f8f4d,
    k: ['kælk', 'skole', 'wc', 'mad', 'by'],
  },
  cykel: {
    s: 1,
    n: 'Rasmus Kædeskift',
    r: 'Tidligere verdensmester i downhill',
    sk: 3,
    age: 36,
    col: 0xff5a1f,
    k: ['msort', 'hop', 'rute', 'kø', 'fest'],
  },
  vandrer: {
    s: 1,
    xc: 1,
    n: 'Gudrun Fjeldgaard',
    r: 'Skriver bøger om vandreture',
    sk: 1,
    age: 58,
    col: 0x5c6b3f,
    k: ['gåtur', 'kig', 'vand', 'rast', 'dyr'],
  },
  kok: {
    s: 1,
    n: 'Théo Marjolin',
    r: 'Tv-kok på sommertur',
    sk: 1,
    age: 44,
    col: 0xf4f1e8,
    k: ['mad', 'bager', 'let', 'kø', 'koncert'],
  },
  sanger: {
    s: 1,
    n: 'Luna Solvej',
    r: 'Sangerinde på sommerferie',
    sk: 1,
    age: 29,
    col: 0xe05592,
    k: ['koncert', 'bad', 'grand', 'mad', 'tryg'],
  },
  bedste: {
    s: 1,
    n: 'Ulla Brombær',
    r: 'Skriver om sommerferier med børn',
    sk: 1,
    age: 47,
    col: 0xf0b323,
    k: ['let', 'bad', 'wc', 'mad', 'dyr'],
  },
};

// Prisen for at lade den kendte gæst springe køen over.
const VIP_SKIP_QUEUE_PRICE = 20e3;

// Prisen for en velkomstgave, som giver den kendte gæst bedre humør fra start.
const VIP_GIFT_PRICE = 10e3;

// Finder den kendte gæst blandt alle gæster.
const findVipGuest = () => guests.find((g) => g.vip);

// Om kameraet følger den kendte gæst.
let followingVip = false;

// Bestemmer hver dag, om en ny kendt gæst melder sin ankomst til i morgen.
function planVipVisit() {
  const vip = state.vip;
  if (vip?.st === 'her') {
    finishVipVisit();
  }
  if (state.vip?.st === 'meldt' || currentLevel()) {
    return;
  }
  if (state.vipN === undefined) {
    state.vipN = Math.max(4, state.day);
  }
  if (
    state.day < state.vipN ||
    state.lifts.length < 2 ||
    (isSummerNow() ? !state.pistes.length && !openTracks().length : state.pistes.length < 3)
  ) {
    return;
  }
  const recentTypes = state.vipH?.slice(-3).map((h) => h.k) || [];
  const candidates = Object.keys(VIP_TYPES).filter(
    (vipKey) =>
      !!VIP_TYPES[vipKey].s === isSummerNow() &&
      !recentTypes.includes(vipKey) &&
      (!VIP_TYPES[vipKey].xc || openTracks().length),
  );
  const vipKey = candidates[randomRange(candidates.length) | 0];
  if (isSummerNow() && dayOfSeason() >= 20) {
    return;
  }
  state.vip = { k: vipKey, st: 'meldt', dag: state.day + 1 };
  state.vipN = (state.day + 6 + randomRange(4)) | 0;
  toast(`${VIP_TYPES[vipKey].n} kommer i morgen. ${VIP_TYPES[vipKey].r}`, '', [
    'Se ønsker',
    () => openSheet('vip'),
  ]);
}

// Lader den kendte gæst ankomme og begynder at notere, hvad gæsten oplever.
function vipArrives() {
  const vip = state.vip;
  const vipType = VIP_TYPES[vip.k];
  const guest = spawnGuest(-4, 92);
  vip.st = 'her';
  vip.L = vip.L || { kø: 0, gr: [], ture: 0, d: [], b: [], leg: 0, højt: 0, fald: 0 };
  Object.assign(guest, {
    vip: true,
    name: vipType.n,
    age: vipType.age || (vip.k === 'anmelder' ? 52 : 34),
    sk: vipType.sk,
    ty: 'alm',
    xc: !!vipType.xc,
    nat: false,
    gear: true,
    br: false,
    stay: 0,
    col: new three.Color(vipType.col),
    sc: 1.06,
    mood: vip.gave ? 84 : 70,
    hun: 20,
    wc: 15,
    en: 150,
    kl: null,
    say: 'Så lad os se, hvad I kan!',
  });
  if (!vip.sagt) {
    vip.sagt = 1;
    toast(`${vipType.n} er ankommet`, '', [
      'Følg',
      () => {
        followingVip = true;
        cameraView.dist = 60;
      },
    ]);
  }
}

// Holder øje med besøget: ankomst om formiddagen, tid i kø og hjemrejse om aftenen.
function updateVip() {
  const vip = state.vip;
  if (!vip) {
    return;
  }
  const guest = findVipGuest();
  if (
    ((vip.st === 'meldt' && state.day >= vip.dag) || (vip.st === 'her' && !guest)) &&
    state.h >= 8.5 &&
    state.h < 14 &&
    !(state.vejsne > 0) &&
    !(vip.st === 'her' && vip.gik)
  ) {
    return vipArrives();
  }
  if (vip.st === 'meldt' && state.day > vip.dag) {
    state.vip = null;
    return;
  }
  if (vip.st !== 'her') {
    return;
  }
  if (!guest) {
    finishVipVisit();
    return;
  }
  vip.hu = guest.mood;
  if (state.h < 15.5) {
    guest.en = Math.max(guest.en, 40);
  }
  if (guest.st === 'queue') {
    vip.L.kø = Math.max(vip.L.kø, guest.t);
  }
  if (guest.dead) {
    vip.gik = 1;
  }
  if (state.h > (summerMode ? 22 : 20.5) && guest.st !== 'down' && guest.st !== 'sled') {
    guest.dead = true;
    vip.gik = 1;
  }
}

// Den kendte gæst går selv efter sine ønsker
// Den kendte gæst går efter sine egne ønsker, før den gør som de andre.
function chooseVipActivity(guest) {
  const vip = state.vip;
  const visitLog = vip?.L;
  if (!visitLog) {
    return false;
  }
  if (state.h > 16.3 && state.h < 20 && vipStillWants('koncert')) {
    const b = isSummerNow() && state.b.find((b) => b.t === 'scene');
    if (b && !visitLog.p_konc) {
      visitLog.p_konc = 1;
      const angle = b.r + randomRange(-0.3, 0.3);
      walkTo(guest, b.x + Math.sin(angle) * 9, b.z + Math.cos(angle) * 9, () => {
        visitLog.konc = 1;
        b.vis++;
        guest.st = 'idle';
        guest.t = 16;
        guest.yaw = angle + Math.PI;
        guest.mood = Math.min(100, guest.mood + 9);
        guest.say = 'Sikke en fed koncert!';
      });
      return true;
    }
  }
  if (state.h > 16.7 && guest.st !== 'sleep') {
    const b =
      VIP_TYPES[vip.k].k.some((q) => q === 'bar' || q === 'fest') &&
      !visitLog.b.includes('bar') &&
      state.h < (summerMode ? 20.3 : 19.5) &&
      visitBuilding(guest, ['bar'], 'fuld');
    if (b) {
      return true;
    }
    if (
      state.h > 17.3 &&
      !(
        summerMode &&
        state.h < 19.8 &&
        VIP_TYPES[vip.k].k.some((wishKey) => {
          const q = VIP_WISHES[wishKey];
          return (
            q.gør &&
            !q.ok(visitLog) &&
            !(visitLog['p_' + wishKey] > 2) &&
            state.b.some((b) => q.gør.includes(b.t))
          );
        })
      )
    ) {
      vip.gik = 1;
      leaveResort(guest);
      return true;
    }
  }
  for (const wishKey of VIP_TYPES[vip.k].k) {
    const q = VIP_WISHES[wishKey];
    if (q.ok(visitLog) || state.h < (q.fra || (visitLog.ture ? 10.5 : 12)) || visitLog['p_' + wishKey] > 2) {
      continue;
    }
    if (q.gør && guest.y < (summerMode ? 70 : 16) && state.b.some((b) => q.gør.includes(b.t))) {
      visitLog['p_' + wishKey] = (visitLog['p_' + wishKey] || 0) + 1;
      if (
        visitBuilding(
          guest,
          q.gør.filter((t) => state.b.some((b) => b.t === t && b.in < capacityOf(b))).slice(0, 1),
          'fuld',
        )
      ) {
        return true;
      }
    }
  }
  return false;
}

// Om den kendte gæst har et bestemt ønske, som ikke er opfyldt endnu.
const vipStillWants = (k) => {
  const V = state.vip;
  return !!V?.L && VIP_TYPES[V.k].k.includes(k) && !VIP_WISHES[k].ok(V.L);
};

// Nærmeste varmestue eller restaurant højt oppe, hvor der er plads.
const findViewCafe = (x, z) =>
  state.b
    .filter(
      (b) =>
        ['cafe', 'restaurant'].includes(b.t) &&
        heightAt(b.x, b.z) > 22 &&
        b.in < capacityOf(b) &&
        distanceBetween(b.x, b.z, x, z) < 110,
    )
    .sort((a, b) => distanceBetween(a.x, a.z, x, z) - distanceBetween(b.x, b.z, x, z))[0];

// Giver en lift point efter, hvor mange af ønskerne den kan føre til.
const vipLiftScore = (l) => {
  let v = 0;
  const R1 = [...l.runs, ...l.feeds.flatMap((q) => q.runs)].filter((p) => !isPisteClosed(p));
  if (vipStillWants('udsigt') && findViewCafe(...l.b)) {
    v += 30;
  }
  if (vipStillWants('sort') && R1.some((p) => p.diff === 3)) {
    v += 22;
  }
  if (vipStillWants('leg') && R1.some((p) => p.up.park || p.up.puk)) {
    v += 22;
  }
  if (vipStillWants('hop') && R1.some((p) => p.hopd?.length > 3)) {
    v += 20;
  }
  if (vipStillWants('msort') && R1.some((p) => p.diff > 1)) {
    v += 22;
  }
  if (vipStillWants('let') && R1.some((p) => p.diff < 2)) {
    v += 26;
  }
  return v;
};

// På toppen: først kakao med udsigt, ellers den løjpe, der opfylder et ønske
// På toppen: først kakao med udsigt, ellers en løjpe, der opfylder et ønske.
function chooseVipRun(guest, lift) {
  if (vipStillWants('udsigt')) {
    const cafe = findViewCafe(guest.x, guest.z);
    if (cafe && !state.vip.L.p_top && visitBuilding(guest, [cafe.t], 'fuld')) {
      state.vip.L.p_top = 1;
      return true;
    }
  }
  const suitableRuns = lift.runs.filter((run) => !isPisteClosed(run) && run.eff <= guest.sk + 1);
  const run =
    (vipStillWants('sort') && suitableRuns.find((run) => run.diff === 3)) ||
    (vipStillWants('leg') && suitableRuns.find((run) => run.up.puk || run.up.park)) ||
    (vipStillWants('msort') && suitableRuns.find((run) => run.diff > 1)) ||
    (vipStillWants('hop') && suitableRuns.find((run) => run.hopd?.length > 3)) ||
    (vipStillWants('let') && suitableRuns.find((run) => run.diff < 2));
  if (!run) {
    return false;
  }
  enterRun(guest, run, 0);
  return true;
}

// Noterer, hvilke steder den kendte gæst har besøgt.
const recordVipVisit = (g, b) => {
  const L = state.vip?.L;
  if (!L) {
    return;
  }
  if (!L.b.includes(b.t)) {
    L.b.push(b.t);
  }
  if (['cafe', 'restaurant'].includes(b.t) && heightAt(b.x, b.z) > 22) {
    L.højt = 1;
  }
};

// Noterer, hvilke slidte løjper den kendte gæst har kørt på, så anmeldelsen kan forklares.
const recordWornPiste = (p) => {
  const L = state.vip?.L;
  if (L) {
    L.slidt = { ...L.slidt, [p.name]: Math.round(p.q) };
  }
};

// Linjen i anmeldelsen om et ønske. Kom gæsten aldrig ud at køre, skal sneen ikke have skylden.
const reviewLine = (vip, wish) =>
  !wish.ok && wish.k === 'sne' && vip.L?.ture === 0
    ? 'Jeg nåede slet ikke ud på løjperne.'
    : VIP_WISHES[wish.k][wish.ok ? 'god' : 'skidt'];

// Noterer, hvilke løjper den kendte gæst har prøvet.
const recordVipRun = (p) => {
  const L = state.vip?.L;
  if (!L) {
    return;
  }
  L.ture++;
  if (!p.t && !L.d.includes(p.diff)) {
    L.d.push(p.diff);
  }
  if (p.up.puk || p.up.park) {
    L.leg = 1;
  }
  if (p.hopd?.length > 3) {
    L.hop = 1;
  }
};

// Regner anmeldelsen ud fra opfyldte ønsker, humør og fald. Fra 1 til 5 stjerner.
const calculateVipRating = () => {
  const V = state.vip;
  const K = VIP_TYPES[V.k].k;
  const n = K.filter((k) => VIP_WISHES[k].ok(V.L)).length;
  return clamp(
    Math.round(
      (1 + (n / K.length) * 2.8 + clamp(((V.hu ?? 60) - 35) / 55) * 1.2 - (V.L.fald > 1 ? 0.7 : 0)) * 2,
    ) / 2,
    1,
    5,
  );
};

// Afslutter besøget: anmeldelse, omdømme, stjerner og flere eller færre gæster bagefter.
function finishVipVisit() {
  const vip = state.vip;
  if (!vip?.L) {
    state.vip = null;
    return;
  }
  const vipType = VIP_TYPES[vip.k];
  const rating = calculateVipRating();
  const wishResults = vipType.k.map((wishKey) => ({ k: wishKey, ok: !!VIP_WISHES[wishKey].ok(vip.L) }));
  const earnedStars = rating >= 5 ? 5 : rating >= 4 ? 3 : rating >= 3 ? 1 : 0;
  vip.st = 'slut';
  vip.p = rating;
  vip.K = wishResults;
  vip.s = earnedStars;
  state.rep = clamp(state.rep + (rating - 2.8) * 2.6, 0, 100);
  state.hype = { til: state.day + 3, a: clamp(1 + (rating - 3) * 0.13, 0.7, 1.3) };
  if (earnedStars) {
    awardStar(`${state.slot}-${state.d0}-vip-${state.day}`, earnedStars);
  }
  state.vipH = [...(state.vipH || []), { k: vip.k, p: rating, day: state.day }].slice(-12);
  followingVip = false;
  Lyd.fx(rating >= 4 ? 'sejr' : 'klokke');
  toast(`${vipType.n} giver dig ${rating.toLocaleString('da-DK')} af 5 stjerner`, rating < 2.5 ? 'bad' : '', [
    'Læs anmeldelsen',
    () => openSheet('vip'),
  ]);
  saveGame();
}

// Hvor meget den seneste anmeldelse ændrer antallet af gæster de næste tre dage.
const vipReviewEffect = () => (state.hype && state.day <= state.hype.til ? state.hype.a : 1);

// Tegner fem stjerner, der er fyldt op efter karakteren.
const starRatingHtml = (p) =>
  `<span class="stj" role="img" aria-label="${String(p).replace('.', ',')} af 5 stjerner">` +
  [1, 2, 3, 4, 5].map((i) => `<i style="--f:${clamp(p - i + 1) * 100}%"></i>`).join('') +
  '</span>';

// Billedet af den gule stjerne, der svæver over den kendte gæst.
const vipMarkerMaterial = (() => {
  const v = document.createElement('canvas');
  v.width = v.height = 96;
  const x = v.getContext('2d');
  x.fillStyle = '#fff';
  x.beginPath();
  x.arc(48, 48, 46, 0, 7);
  x.fill();
  x.fillStyle = '#e2a71e';
  x.beginPath();
  x.arc(48, 48, 40, 0, 7);
  x.fill();
  x.fillStyle = '#fff';
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? 11 : 28;
    x.lineTo(48 + Math.cos(a) * q, 49 + Math.sin(a) * q);
  }
  x.fill();
  const t = new three.CanvasTexture(v);
  t.colorSpace = three.SRGBColorSpace;
  return new three.SpriteMaterial({ toneMapped: false, map: t, depthTest: false, sizeAttenuation: false });
})();

// Stjernen over den kendte gæst.
const vipMarker = new three.Sprite(vipMarkerMaterial);

vipMarker.scale.set(0.05, 0.05, 1);

vipMarker.center.set(0.5, 0);

vipMarker.renderOrder = 10;

vipMarker.visible = false;

scene.add(vipMarker);

// De seneste steder, den kendte gæst har gået, så fotograferne kan følge efter.
let vipTrail = [];

// Tegner stjernen over den kendte gæst og de to fotografer, der går bagefter.
function drawVip(dt) {
  const guest = playing && state.vip?.st === 'her' ? findVipGuest() : null;
  vipMarker.visible = !!guest && !tool && !race?.mode;
  if (!guest) {
    vipTrail = [];
    followingVip = false;
    return;
  }
  const y = guest.vis ? guest.y + 2.9 : guest.b ? guest.b.y + 9 : guest.y + 4;
  vipMarker.position.set(guest.x, y, guest.z);
  if (followingVip && !tool && !race?.mode) {
    const followBlend = clamp(dt * 2.5);
    cameraView.x = lerp(cameraView.x, guest.x, followBlend);
    cameraView.z = lerp(cameraView.z, guest.z, followBlend);
  }
  // To fotografer går efter
  if (guest.vis && ['walk', 'idle', 'queue'].includes(guest.st) && !guest.skub) {
    const lastPoint = vipTrail[0];
    if (!lastPoint || distanceBetween(lastPoint[0], lastPoint[1], guest.x, guest.z) > 0.5) {
      vipTrail.unshift([guest.x, guest.z]);
      vipTrail.length = Math.min(vipTrail.length, 12);
    }
    for (const i of [4, 8]) {
      const photographerSpot = vipTrail[i];
      if (!photographerSpot) {
        continue;
      }
      dummyObject.position.set(
        photographerSpot[0] + (i > 5 ? 0.7 : -0.7),
        heightAt(...photographerSpot) + 0.05,
        photographerSpot[1],
      );
      dummyObject.rotation.set(
        0,
        Math.atan2(guest.x - photographerSpot[0], guest.z - photographerSpot[1]),
        0,
      );
      dummyObject.scale.setScalar(1);
      dummyObject.updateMatrix();
      drawFigure('stand', dummyObject.matrix, {
        jc: COLOR_BLACK,
        pc: COLOR_BLACK,
        hc: HAIR_COLORS[i % 3],
        sc: COLOR_BLACK,
        gear: '',
      });
    }
  } else {
    vipTrail = [];
  }
}

// Åbner siden om den kendte gæst, når man trykker på stjernen.
function tapVip(x, y, R1) {
  if (!vipMarker.visible) {
    return false;
  }
  const s = toScreen(vipMarker.position.x, vipMarker.position.y, vipMarker.position.z);
  if (s[2] > 1 || distanceBetween(s[0], s[1] - 20, x, y) > R1 + 6) {
    return false;
  }
  openSheet('vip');
  return true;
}

// Gæsten klager og bliver i dårligere humør, højst hver anden time om det samme.
function gripe(g, k, m = 4) {
  if (g.vip && state.vip?.L && !state.vip.L.gr.includes(k)) {
    state.vip.L.gr.push(k);
  }
  if (g.cd[k] > state.day * 24 + state.h) {
    return;
  }
  g.cd[k] = state.day * 24 + state.h + 2;
  g.mood = clamp(g.mood - m, 0, 100);
  g.say = COMPLAINTS[k];
  state.say[k] = (state.say[k] || 0) + 1;
}
