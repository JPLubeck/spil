/*
  Skiskolens hold og gæsternes valg: hvad de vil nu, hvilken lift og løjpe de tager, og hvordan de står på ski.
  Et hold har b (skolen), T (læreren), m (eleverne), l (liften), p (løjpen) og ph (saml, lift eller ned).
  På en gæst er sk niveauet fra 0 til 3, sev er skadens alvor fra 1 til 3, og fall er stedet, hvor gæsten falder.
  I SKI_STYLES er v fart, a svingenes bredde, f hvor tæt de sidder, og l hvor meget man læner sig.
*/

// Et hold: skilæreren samler begyndere ved skolen, tager liften med dem og kører forrest ned
// De skihold, der er i gang lige nu.
let skiClasses = [];

// Et punkt foran husets dør.
const doorOf = (b, d, x) => [
  b.x + Math.sin(b.r) * d + Math.cos(b.r) * x,
  b.z + Math.cos(b.r) * d - Math.sin(b.r) * x,
];

// Vælger en lift og en let løjpe tæt på skolen til holdet.
function planSkiClass(b) {
  let best = null;
  let m = 1e9;
  for (const l of state.lifts) {
    if (l.broken > 0) {
      continue;
    }
    const d = distanceBetween(b.x, b.z, ...l.a);
    if (d > 170 || heightAt(...l.a) - heightAt(b.x, b.z) > 9) {
      continue;
    }
    for (const p of l.runs) {
      if (!p.t && p.diff < 2 && p.open && !isPisteClosed(p) && !p.stop && p.len > 18) {
        const v = p.diff * 45 + d * 0.3 + p.len * 0.12 + l.q.length;
        if (v < m) {
          m = v;
          best = { l, p };
        }
      }
    }
  }
  return best;
}

// Opretter et hold med en skilærer. Læreren tæller ikke med som betalende gæst.
function startSkiClass(school) {
  const classPlan = planSkiClass(school);
  if (!classPlan) {
    return null;
  }
  const savedMoney = state.money;
  const savedToday = { ...state.today };
  const savedTotal = state.total;
  const savedComplaints = { ...state.say };
  const [x, z] = doorOf(school, BUILDING_TYPES.skole.r + 0.5, 0);
  const instructor = spawnGuest(x, z);
  const f = state.folk.filter((f) => f.r === 'lær');
  state.money = savedMoney;
  state.today = savedToday;
  state.total = savedTotal;
  state.say = savedComplaints;
  Object.assign(instructor, {
    staff: true,
    name: f[skiClasses.length % Math.max(1, f.length)]?.n || 'Skilærer',
    age: 34,
    sk: 3,
    br: false,
    xc: false,
    gear: true,
    nat: false,
    stay: 0,
    en: 1e5,
    hun: -1e5,
    wc: -1e5,
    mood: 80,
    sc: 1.04,
    say: 'Bøj i knæene, og følg mig!',
    hjem: [x, z],
  });
  const skiClass = { b: school, T: instructor, m: [], ph: 'saml', t: 0, d: 0, ...classPlan };
  instructor.kl = skiClass;
  skiClasses.push(skiClass);
  lineUpClassMember(skiClass, instructor, 0);
  return skiClass;
}

// Sender lærer eller elev hen på sin plads foran skolen.
function lineUpClassMember(K, g, i) {
  const [x, z] = i
    ? doorOf(K.b, BUILDING_TYPES.skole.r + 5, (i - 3.5) * 1.15)
    : doorOf(K.b, BUILDING_TYPES.skole.r + 1.8, 0);
  walkTo(g, x, z, () => {
    g.st = 'klasse';
    g.yaw = K.b.r + (i ? Math.PI : 0);
  });
}

// Sætter en begynder på et hold med plads, eller starter et nyt, og tager betaling.
function joinSkiClass(g) {
  const b = nearestBuilding(g, (b) => b.t === 'skole');
  if (!b || state.h < 8.2 || state.h > 15) {
    return false;
  }
  let K = skiClasses.find((k) => k.b === b && k.ph === 'saml' && k.m.length < 6);
  if (!K) {
    if (skiClasses.length >= Math.min(4, state.staff.lær)) {
      return false;
    }
    K = startSkiClass(b);
    if (!K) {
      return false;
    }
  }
  K.m.push(g);
  g.kl = K;
  const pr = BUILDING_TYPES.skole.price;
  earn('Skiskole', pr);
  b.sum += pr;
  b.vis++;
  g.spent += pr;
  lineUpClassMember(K, g, K.m.length);
  return true;
}

// Tager en gæst ud af holdet. Går læreren, slutter holdet.
const leaveSkiClass = (g) => {
  const K = g.kl;
  g.kl = null;
  if (K) {
    K.m = K.m.filter((x) => x !== g);
    if (K.T === g) {
      endSkiClass(K);
    }
  }
};

// Opløser holdet og lader hver især fortsætte på egen hånd.
function endSkiClass(K) {
  skiClasses = skiClasses.filter((k) => k !== K);
  for (const g of [...K.m, K.T]) {
    g.kl = null;
    if (g.st === 'lær') {
      if (state.pistes.includes(K.p)) {
        enterRun(g, K.p, Math.max(0, g.d), true);
      } else {
        decideNextActivity(g);
      }
    } else if (['klasse', 'walk', 'idle'].includes(g.st)) {
      decideNextActivity(g);
    }
  }
}

// Stiller et medlem af holdet i kø ved liften.
function sendClassToLift(g, K, i) {
  const l = K.l;
  walkTo(g, ...queuePosition(l, l.q.length + i), () => {
    if (!state.lifts.includes(l) || l.broken > 0) {
      return endSkiClass(K);
    }
    g.st = 'queue';
    g.lift = l;
    g.t = 0;
    l.q.push(g);
  });
}

// Samler holdet på række ved starten af løjpen.
function gatherClassAtTop(g) {
  const K = g.kl;
  const i = g === K.T ? 0 : K.m.indexOf(g) + 1;
  pointOnPiste(K.p, 0, curvePoint);
  const x = curvePoint.x - curvePoint.tx * i * 1.25 + curvePoint.tz * 1.4;
  const z = curvePoint.z - curvePoint.tz * i * 1.25 - curvePoint.tx * 1.4;
  const yw = Math.atan2(curvePoint.tx, curvePoint.tz);
  g.y = heightAt(g.x, g.z);
  walkTo(g, x, z, () => {
    g.st = 'klasse';
    g.oppe = true;
    g.yaw = yw;
  });
}

// Fører hvert hold gennem dagen: samling, lift og kørsel på række bag læreren.
function updateSkiClasses(dt) {
  for (const skiClass of [...skiClasses]) {
    skiClass.t += dt;
    const members = [skiClass.T, ...skiClass.m];
    if (
      !state.b.includes(skiClass.b) ||
      !state.lifts.includes(skiClass.l) ||
      !state.pistes.includes(skiClass.p) ||
      skiClass.T.dead
    ) {
      endSkiClass(skiClass);
      continue;
    }
    if (skiClass.ph === 'saml') {
      if (!skiClass.m.length) {
        if (skiClass.t > 40) {
          endSkiClass(skiClass);
        }
        continue;
      }
      if (
        skiClass.t > 12 &&
        members.every((guest) => guest.st === 'klasse') &&
        (skiClass.m.length > 3 || skiClass.t > 26)
      ) {
        skiClass.ph = 'lift';
        skiClass.t = 0;
        members.forEach((guest, i) => {
          guest.oppe = false;
          sendClassToLift(guest, skiClass, i);
        });
      } else if (skiClass.t > 75) {
        endSkiClass(skiClass);
      }
    } else if (skiClass.ph === 'lift') {
      if (
        members.every((guest) => guest.oppe && guest.st === 'klasse') ||
        (skiClass.t > 110 && skiClass.T.oppe && skiClass.T.st === 'klasse')
      ) {
        for (const guest of [...skiClass.m]) {
          if (!(guest.oppe && guest.st === 'klasse')) {
            leaveSkiClass(guest);
          }
        }
        if (!skiClass.m.length) {
          endSkiClass(skiClass);
          continue;
        }
        skiClass.ph = 'ned';
        skiClass.d = 0;
        skiClass.T.say = 'Se på mig, og lav de samme sving!';
        [skiClass.T, ...skiClass.m].forEach((guest) => {
          guest.nr = undefined;
          guest.sx = guest.x;
          guest.sz = guest.z;
          guest.st = 'lær';
          guest.piste = skiClass.p;
          guest.lift = null;
          guest.blend = 0;
        });
      } else if (skiClass.t > 170) {
        endSkiClass(skiClass);
      }
    } else {
      const run = skiClass.p;
      const turnWidth = run.w * 0.34;
      const turnFrequency = 0.21;
      skiClass.d +=
        (3.9 + run.diff * 0.5) * (0.6 + 0.4 * Math.abs(Math.cos(skiClass.d * turnFrequency))) * dt;
      members.forEach((guest, i) => {
        if (guest.st !== 'lær') {
          return;
        }
        i = guest === skiClass.T ? 0 : (guest.nr ??= i);
        const rawDistance = skiClass.d - i * 2.35;
        const distance = clamp(rawDistance, 0, run.len);
        const blendIn = clamp(rawDistance / 4);
        pointOnPiste(run, distance, curvePoint);
        const turnPhase = distance * turnFrequency;
        const sideOffset = Math.sin(turnPhase) * turnWidth + (rawDistance >= run.len && !i ? 3 : 0);
        guest.d = distance;
        const x = curvePoint.x - curvePoint.tz * sideOffset;
        const z = curvePoint.z + curvePoint.tx * sideOffset;
        guest.x = lerp(guest.sx, x, blendIn);
        guest.z = lerp(guest.sz, z, blendIn);
        guest.y = heightAt(guest.x, guest.z) + 0.2;
        guest.v = rawDistance <= 0 || rawDistance >= run.len ? 0 : 4;
        guest.va = i > 0 && guest.v > 0 && Math.sin(animationTime * 0.9 + guest.off * 3) > 0.5;
        if (rawDistance < run.len) {
          const turnSlope = Math.cos(turnPhase) * turnWidth * turnFrequency * 1.15;
          guest.yaw = Math.atan2(
            curvePoint.tx - curvePoint.tz * turnSlope,
            curvePoint.tz + curvePoint.tx * turnSlope,
          );
          guest.lean =
            -Math.sin(turnPhase) * (i ? 0.08 : 0.26) +
            (i ? Math.sin(animationTime * (guest.va ? 9 : 3) + guest.off) * (guest.va ? 0.2 : 0.05) : 0);
        }
        if (i && rawDistance >= run.len) {
          guest.kl = null;
          guest.nr = undefined;
          skiClass.m = skiClass.m.filter((x) => x !== guest);
          guest.sk = 1;
          guest.mood = clamp(guest.mood + 12, 0, 100);
          guest.en -= 8;
          guest.say = (
            summerMode
              ? [
                  'Nu tør jeg godt prøve en blå rute!',
                  'Min cykellærer er den bedste',
                  'Jeg kan holde balancen!',
                ]
              : ['Nu tør jeg godt prøve en blå løjpe!', 'Min skilærer er den bedste', 'Jeg kan svinge!']
          )[randomRange(3) | 0];
          state.c.elev++;
          run.rode++;
          run.sum++;
          guest.rides[run.name] = 1;
          if (run.join && state.pistes.includes(run.join.p)) {
            enterRun(guest, run.join.p, run.join.d, true);
          } else {
            decideNextActivity(guest);
          }
        }
      });
      if (!skiClass.m.length) {
        skiClasses = skiClasses.filter((otherClass) => otherClass !== skiClass);
        skiClass.T.kl = null;
        skiClass.T.lean = 0;
        if (run.join && state.pistes.includes(run.join.p)) {
          enterRun(skiClass.T, run.join.p, run.join.d, true);
        } else {
          decideNextActivity(skiClass.T);
        }
      }
    }
  }
}

// Om et spor ender dér, hvor det begynder.
const isLoop = (p) => distanceBetween(p.s[0].x, p.s[0].z, p.s[p.s.length - 1].x, p.s[p.s.length - 1].z) < 3;

// De åbne langrendsspor om vinteren og vandrestierne om sommeren.
const openTracks = () =>
  state.paths.filter((p) => (isSummerNow() ? p.t === 'vandre' : p.t === 'lang' && !p.tø));

// Sender gæsten til et spor i nærheden, helst et, den ikke har prøvet så tit.
function startTrackTour(guest) {
  const availableTracks = openTracks();
  if (!availableTracks.length) {
    return false;
  }
  let nearestStart = null;
  let bestDistance = 260;
  for (const track of availableTracks) {
    for (const i of isLoop(track)
      ? [0, track.s.length >> 2, track.s.length >> 1, (track.s.length * 3) >> 2]
      : [0, track.s.length - 1]) {
      const startPoint = track.s[i];
      // Man kan ikke gå ud på sporet fra en bro eller i en tunnel
      if (trackLift(track, startPoint.d)) {
        continue;
      }
      const distance =
        distanceBetween(startPoint.x, startPoint.z, guest.x, guest.z) +
        (guest.rides[(track.t + track.len) | 0] || 0) * 30 +
        randomRange(25);
      if (distance < bestDistance) {
        bestDistance = distance;
        nearestStart = [track, startPoint, i];
      }
    }
  }
  if (!nearestStart) {
    return false;
  }
  const [track, startPoint] = nearestStart;
  walkTo(guest, startPoint.x, startPoint.z, () => {
    if (!state.paths.includes(track) || track.tø) {
      return decideNextActivity(guest);
    }
    guest.st = 'xc';
    guest.trk = track;
    guest.d = startPoint.d;
    guest.dir = isLoop(track) ? 1 : startPoint.d < 1 ? 1 : -1;
    guest.left = track.len * (isLoop(track) ? (track.len < 120 ? 2 : 1) : 2);
    guest.v = 3;
    guest.xo = (Math.random() < 0.5 ? -1 : 1) * 1.1;
    if (track.t === 'vandre') {
      if (!isLoop(track)) {
        guest.left = Math.min(guest.left, 340);
      }
      guest.tot = guest.left;
      guest.vendt = 0;
      guest.set = new Set();
      guest.pau = 0;
    }
  });
  return true;
}

// Gæstens beslutninger: hjem, toilet, mad, seng, leje, undervisning eller en lift.
function decideNextActivity(guest) {
  const hour = state.h;
  guest.piste = null;
  guest.lift = null;
  guest.trk = null;
  guest.y = heightAt(guest.x, guest.z);
  if (guest.kl) {
    leaveSkiClass(guest);
  }
  if (guest.dead) {
    return;
  }
  if (guest.staff) {
    return walkTo(guest, ...guest.hjem, () => {
      guest.dead = true;
    });
  }
  if (guest.vip && chooseVipActivity(guest)) {
    return;
  }
  if (activeShow && sendGuestToShow(guest)) {
    return;
  }
  if (guest.mood < 14 && !guest.stuck) {
    guest.say = guest.say || 'Jeg tager hjem';
    return leaveResort(guest);
  }
  if (guest.wc > 65 && visitBuilding(guest, ['toilet'], 'toilet')) {
    return;
  }
  if (guest.hun > 72 && visitBuilding(guest, ['restaurant', 'cafe', 'bageri'], 'mad')) {
    return;
  }
  if (
    (state.wx === 'storm' || windSpeed() > 13) &&
    hour > 9 &&
    hour < 20 &&
    guest.varm !== state.day * 4 + ((hour / 4) | 0) &&
    Math.random() < 0.45
  ) {
    guest.varm = state.day * 4 + ((hour / 4) | 0);
    if (
      nearestBuilding(
        guest,
        (building) => ['cafe', 'restaurant'].includes(building.t) && building.in < capacityOf(building),
      ) &&
      visitBuilding(guest, ['cafe', 'restaurant'], 'fuld')
    ) {
      guest.say = 'Brr! Jeg skal ind og have varmen';
      return;
    }
  }
  const wantsEveningSki =
    hour >= 16.3 &&
    hour < 19.7 &&
    guest.en > 18 &&
    guest.gear &&
    state.lifts.some(
      (lift) => hasNightLights(lift) && !(lift.broken > 0) && !lift.vindluk && !(lift.sne > 0),
    ) &&
    (guest.nat ||
      (guest.eve?.d === state.day ? guest.eve.v : (guest.eve = { d: state.day, v: Math.random() < 0.8 }).v));
  if (guest.nat && !wantsEveningSki && hour < 22.3 && hour > 15 && spendEvening(guest)) {
    return;
  }
  if (guest.en < 14 && hour > 8 && hour < 17.5) {
    if (guest.hotel) {
      const building = guest.hotel;
      const q = BUILDING_TYPES[building.t].r - 1;
      return walkTo(
        guest,
        building.x + Math.sin(building.r) * q,
        building.z + Math.cos(building.r) * q,
        () => {
          guest.st = 'in';
          guest.b = building;
          guest.vis = false;
          guest.t = 20;
          guest.done = () => {
            guest.b = null;
            guest.vis = true;
            guest.en = 80;
            decideNextActivity(guest);
          };
        },
      );
    }
    if (
      guest.rest !== state.day &&
      (guest.rest = state.day) &&
      visitBuilding(guest, ['cafe', 'restaurant', 'bageri'], 'fuld')
    ) {
      return;
    }
  }
  if (
    hour >= 14.5 &&
    hour < 20 &&
    guest.shop !== state.day &&
    Math.random() < 0.3 &&
    nearestBuilding(guest, (building) => building.t === 'butik' && building.in < capacityOf(building)) &&
    visitBuilding(guest, ['butik'], 'fuld')
  ) {
    return;
  }
  if ((!wantsEveningSki && hour >= 16.3) || hour < 7.8 || guest.en < 14) {
    if (
      hour >= 16 &&
      hour < 22.3 &&
      (guest.stay > 0 || guest.hotel || guest.party === state.day || Math.random() < 0.5) &&
      spendEvening(guest)
    ) {
      return;
    }
    if (
      hour >= 15 &&
      hour < 22 &&
      guest.party !== state.day &&
      guest.age > 17 &&
      Math.random() < 0.65 &&
      visitBar(guest)
    ) {
      return;
    }
    if (guest.stay > 0) {
      if (!guest.hotel) {
        const building = nearestBuilding(
          guest,
          (building) => BUILDING_TYPES[building.t].beds && building.beds < bedsOf(building),
        );
        if (!building) {
          guest.stay = 0;
          gripe(guest, 'seng', 14);
          return leaveResort(guest);
        }
        guest.hotel = building;
        building.beds++;
      }
      const building = guest.hotel;
      const hotelType = BUILDING_TYPES[building.t];
      return walkTo(
        guest,
        building.x + Math.sin(building.r) * (hotelType.r - 1),
        building.z + Math.cos(building.r) * (hotelType.r - 1),
        () => {
          const hotelPrice = hotelType.price * state.p.hotel * (1 + 0.2 * (building.up.std || 0));
          if (guest.hb !== state.day) {
            guest.hb = state.day;
            earn('Overnatning', hotelPrice);
            building.sum += hotelPrice;
            building.vis++;
            guest.spent += hotelPrice;
          }
          guest.st = 'sleep';
          guest.vis = false;
          guest.b = null;
          if (state.p.hotel > 1.4) {
            guest.mood -= 7;
          }
        },
      );
    }
    return leaveResort(guest);
  }
  if (guest.xc) {
    if (startTrackTour(guest)) {
      return;
    }
    guest.xc = false;
    guest.gear = true;
  }
  if (!guest.gear) {
    if (guest.nog) {
      return leaveResort(guest);
    }
    {
      const rentalShop = nearestBuilding(guest, (building) => building.t === 'leje');
      if (rentalShop && rentalShop.in >= capacityOf(rentalShop) && (guest.lv = (guest.lv || 0) + 1) < 9) {
        const angle = randomRange(6.283);
        if (guest.lv === 3) {
          gripe(guest, 'fuld', 3);
        }
        return walkTo(
          guest,
          rentalShop.x + Math.cos(angle) * randomRange(7, 11),
          rentalShop.z + Math.sin(angle) * randomRange(7, 11),
          () => {
            guest.t = randomRange(2, 5);
          },
        );
      }
    }
    if (visitBuilding(guest, ['leje'], 'leje')) {
      return;
    }
    guest.nog = true;
    return leaveResort(guest);
  }
  if (guest.sk > 1 && !isSummerNow() && guest.hop !== state.day && Math.random() < 0.22) {
    const building = nearestBuilding(
      guest,
      (building) => BUILDING_TYPES[building.t].hop && building.in < capacityOf(building),
    );
    if (building && (guest.hop = state.day) && visitBuilding(guest, [building.t], 'fuld')) {
      return;
    }
  }
  if (guest.fun !== state.day && Math.random() < (guest.age < 14 ? 0.3 : 0.1)) {
    const funTypes = ['skojte', ...(guest.age < 14 ? ['karrusel'] : [])];
    const building = nearestBuilding(
      guest,
      (building) => funTypes.includes(building.t) && building.in < capacityOf(building),
    );
    if (building && (guest.fun = state.day) && visitBuilding(guest, [building.t], 'fuld')) {
      return;
    }
  }
  if (guest.sk === 0 && !isSummerNow() && state.staff.lær && joinSkiClass(guest)) {
    return;
  }
  if (
    guest.sk === 0 &&
    state.staff.lær &&
    nearestBuilding(guest, (building) => building.t === 'skole' && building.in < capacityOf(building)) &&
    visitBuilding(guest, ['skole'], 'svær')
  ) {
    return;
  }
  let bestLift = null;
  let bestScore = -1e9;
  let tooHardCount = 0;
  let reachableCount = 0;
  for (const lift of state.lifts) {
    if (
      (!lift.runs.length && !lift.feeds.length) ||
      lift.broken > 0 ||
      state.h > liftClosingHour(lift) - 0.4
    ) {
      continue;
    }
    const distance = walkDistance(guest.x, guest.z, lift.a);
    const climb = heightAt(...lift.a) - guest.y;
    if (
      distance > 170 ||
      (climb > 9 && distance > 16) ||
      (!lift.feeds.length && lift.runs.every((run) => isPisteClosed(run)))
    ) {
      continue;
    }
    reachableCount++;
    const suitableRuns = [...lift.runs, ...lift.feeds.flatMap((q) => q.runs)].filter(
      (run) => !isPisteClosed(run) && run.eff <= guest.sk + 1,
    );
    if (!suitableRuns.length) {
      tooHardCount++;
      continue;
    }
    const liftScore =
      -distance * 0.16 -
      lift.q.length * 0.9 -
      (guest.rides[lift.name] || 0) * 3 +
      (suitableRuns.some((run) => run.diff === guest.sk) ? 9 : 0) +
      suitableRuns.length * 2 +
      (guest.vip ? vipLiftScore(lift) : 0) +
      (guest.fraP?.til === lift ? 9 : 0) +
      randomRange(12) +
      LIFT_TYPES[lift.type].dr / 16 -
      (LIFT_TYPES[lift.type].k === 'mat' && guest.sk > 0 ? 14 : 0);
    if (liftScore > bestScore) {
      bestScore = liftScore;
      bestLift = lift;
    }
  }
  if (!bestLift && state.lifts.some((lift) => lift.vindluk || lift.sne > 0) && state.h < 17) {
    guest.vn = (guest.vnd === state.day ? guest.vn || 0 : 0) + 1;
    guest.vnd = state.day;
    if (guest.vn === 1) {
      gripe(guest, 'blæs', 2);
    }
    if (guest.vn > 7) {
      return leaveResort(guest);
    }
    const t = [
      'cafe',
      'restaurant',
      'bageri',
      'butik',
      'skojte',
      'karrusel',
      ...(hour >= 15 ? ['bar'] : []),
    ].filter((t) => state.b.some((building) => building.t === t && building.in < capacityOf(building)));
    if (t.length && Math.random() < 0.75 && visitBuilding(guest, [t[randomRange(t.length) | 0]], 'fuld')) {
      return;
    }
    return walkTo(guest, randomRange(-16, 16), randomRange(58, 86), () => {
      guest.st = 'idle';
      guest.t = randomRange(6, 14);
      guest.yaw = randomRange(6);
    });
  }
  if (!bestLift) {
    if (reachableCount && tooHardCount === reachableCount) {
      gripe(guest, 'svær', 14);
    } else if (state.lifts.some((lift) => lift.broken > 0)) {
      gripe(guest, 'ned', 8);
    }
    guest.wait = (guest.wait || 0) + 1;
    if (guest.vip && guest.y < 12 && state.h < 16) {
      guest.wait = 0;
    }
    if (guest.wait > 3 || guest.y > 12) {
      guest.stay = 0;
      return leaveResort(guest);
    }
    return walkTo(guest, randomRange(-14, 14), randomRange(56, 72), () => {
      guest.st = 'idle';
      guest.t = 5;
    });
  }
  guest.wait = 0;
  const lift = bestLift;
  const canGlideToLift = guest.fraP && distanceBetween(guest.x, guest.z, ...lift.a) < 48 && guest.gear;
  guest.fraP = null;
  walkTo(guest, ...queuePosition(lift, lift.q.length + (randomRange(3) | 0)), () => {
    if (!state.lifts.includes(lift) || lift.broken > 0 || lift.vindluk || lift.sne > 0) {
      return decideNextActivity(guest);
    }
    guest.st = 'queue';
    guest.lift = lift;
    guest.t = 0;
    if ((guest.vip && state.vip?.fri) || guest.fri) {
      if (guest.fri && lift.q.length > 4 && Math.random() < 0.5) {
        gripe(lift.q[randomRange(lift.q.length) | 0], 'hurtig', 5);
      }
      lift.q.unshift(guest);
    } else {
      lift.q.push(guest);
    }
    if (lift.uro) {
      guest.mood = clamp(guest.mood - 3, 0, 100);
      if (Math.random() < 0.3) {
        gripe(guest, 'uro', 4);
      }
    }
  });
  guest.lift = null;
  if (canGlideToLift) {
    guest.skub = true;
    guest.way = null;
    [guest.tx, guest.tz] = [guest.fx, guest.fz];
  }
}

// Går på bar, hvis der er en med plads i nærheden.
const visitBar = (g) =>
  nearestBuilding(g, (b) => b.t === 'bar' && b.in < capacityOf(b))
    ? visitBuilding(g, ['bar'], 'fuld')
    : false;

// Vælger løjpe på toppen af liften efter niveau, humør for nye ture og sneens tilstand.
function chooseRun(guest, lift) {
  sellTopPhoto(guest);
  if (guest.vip && chooseVipRun(guest, lift)) {
    return;
  }
  if (!guest.kl && startOffpiste(guest, lift)) {
    return;
  }
  if (guest.kl && guest.kl.l === lift && guest.kl.ph === 'lift') {
    return gatherClassAtTop(guest);
  }
  if (guest.kl) {
    leaveSkiClass(guest);
  }
  const isEvening = state.h > 16.9;
  const maxDifficulty =
    guest.ty === 'bange'
      ? Math.max(guest.sk === 0 ? 0 : 1, Math.min(...lift.runs.map((run) => run.eff)))
      : guest.ty === 'våge'
        ? 3
        : guest.sk + 1;
  const suitableRuns = lift.runs.filter(
    (run) => run.eff <= maxDifficulty && (!isEvening || run.up.lys) && !isPisteClosed(run),
  );
  const openRuns = lift.runs.filter((run) => !isPisteClosed(run));
  const candidates = suitableRuns.length ? suitableRuns : openRuns.length ? openRuns : lift.runs;
  const nextLift = lift.feeds
    .filter(
      (q) =>
        !(q.broken > 0) &&
        state.h < liftClosingHour(q) - 0.5 &&
        q.runs.some((run) => run.eff <= guest.sk + 1),
    )
    .sort((a, b) => (guest.rides[a.name] || 0) - (guest.rides[b.name] || 0))[0];
  if (nextLift && (!suitableRuns.length || Math.random() < 0.55)) {
    guest.y = heightAt(guest.x, guest.z);
    return walkTo(guest, ...queuePosition(nextLift, nextLift.q.length + (randomRange(6) | 0)), () => {
      if (!state.lifts.includes(nextLift) || nextLift.broken > 0) {
        return decideNextActivity(guest);
      }
      guest.st = 'queue';
      guest.lift = nextLift;
      guest.t = 0;
      nextLift.q.push(guest);
    });
  }
  if (!candidates.length) {
    guest.stay = 0;
    return leaveResort(guest);
  }
  const run = candidates.reduce((a, b) => {
    const scoreRun = (q) =>
      (q.t
        ? (guest.age < 15 || guest.sk === 0 ? 1 : -2.5) - (guest.rides[q.name] || 0) * 3
        : -Math.abs(q.diff - (guest.ty === 'våge' ? 3 : guest.ty === 'bange' ? 0 : guest.sk)) * 2 -
          (guest.rides[q.name] || 0) * 1.6 +
          (q.up.park && guest.sk ? 1.5 : 0) +
          (q.up.puk && guest.sk > 1 ? 2 : 0)) +
      q.q / 40 +
      randomRange(3);
    return scoreRun(b) > scoreRun(a) ? b : a;
  });
  enterRun(guest, run, 0);
}

// Kør ind på en løjpe (fra liften, en sammenfletning eller en gren)
// De dygtige kører hver sin stil: fart, svingenes form, kropsholdning og tøj følger med
// De seks måder at stå på ski på: fart, svingenes bredde og tæthed, og hvor meget man læner sig.
const SKI_STYLES = {
  carv: {
    n: 'Carver',
    i: 'Store, skårne sving med hoften helt nede ved sneen',
    v: 1,
    a: 0.38,
    f: 0.17,
    l: 0.78,
  },
  kort: { n: 'Kortsving', i: 'Små, hurtige sving lige ned ad faldlinjen', v: 0.7, a: 0.13, f: 0.6, l: 0.28 },
  race: {
    n: 'Racer',
    i: 'Lange, lige linjer i hug. De hurtigste på bjerget',
    v: 1.35,
    a: 0.2,
    f: 0.12,
    l: 0.55,
  },
  leg: { n: 'Freestyler', i: 'Hopper, snurrer og kører baglæns uden stave', v: 0.8, a: 0.28, f: 0.2, l: 0.4 },
  tele: { n: 'Telemark', i: 'Knæler ned i hvert sving med løs hæl', v: 0.62, a: 0.3, f: 0.23, l: 0.34 },
  klas: {
    n: 'Den gamle skole',
    i: 'Samlede ben, bløde sving og tøj fra 1980’erne',
    v: 0.66,
    a: 0.2,
    f: 0.36,
    l: 0.3,
  },
};

// Stilarter, eksperter kan få.
const EXPERT_STYLES = ['carv', 'race', 'kort', 'carv', 'leg', 'race', 'kort', 'tele', 'klas', 'leg'];

// Stilarter, øvede kan få.
const ADVANCED_STYLES = ['kort', 'carv', 'klas', 'carv', 'tele', 'kort', 'leg', 'klas', 'carv', 'kort'];

// Stilarter, snowboardere kan få.
const SNOWBOARD_STYLES = ['carv', 'leg', 'carv', 'kort', 'leg'];

// Finder gæstens stil. Begyndere har ingen, og samme gæst får altid den samme.
const skiStyleOf = (g) =>
  g.sk < 2 || g.xc || summerMode
    ? ''
    : g.vip
      ? state.vip?.k === 'stjerne'
        ? 'race'
        : 'klas'
      : g.br
        ? SNOWBOARD_STYLES[g.id % 5]
        : g.ty === 'våge'
          ? g.id % 2
            ? 'leg'
            : 'race'
          : (g.sk === 3 ? EXPERT_STYLES : ADVANCED_STYLES)[g.id % 10];

// Om gæsten er en ekspert, der kører som racer.
const isExpertRacer = (g) => skiStyleOf(g) === 'race' && g.sk === 3;

// Lader gæsten køre ind på en løjpe og afgør på forhånd, om og hvor den falder.
function enterRun(guest, run, startDistance, keepSpeed) {
  guest.st = 'ski';
  guest.turn = null;
  guest.piste = run;
  guest.d = startDistance;
  if (!keepSpeed) {
    guest.v = 0;
  }
  const style = SKI_STYLES[skiStyleOf(guest)];
  guest.amp = randomRange(0.8, 1) * (style ? Math.min(run.w, 16) * style.a : run.w * [0.42, 0.35][guest.sk]);
  guest.freq = randomRange(0.9, 1.1) * (style ? style.f * (run.diff > 2 ? 1.2 : 1) : [0.2, 0.24][guest.sk]);
  guest.bag = 0;
  guest.luft = 0;
  guest.plop =
    !run.t && !run.mtb && guest.sk < 2 && Math.random() < (guest.sk ? 0.18 : 0.95)
      ? startDistance + randomRange(6, guest.sk ? 60 : 28)
      : 0;
  guest.off = randomRange(6);
  pointOnPiste(run, startDistance, curvePoint);
  guest.x0 = guest.x - curvePoint.x;
  guest.z0 = guest.z - curvePoint.z;
  guest.blend = 0;
  guest.trick = !!run.up.park && (guest.sk > 0 || Math.random() < 0.2);
  guest.puk =
    !!run.up.puk &&
    !run.t &&
    Math.random() < (guest.ty === 'våge' ? 0.9 : guest.ty === 'bange' ? 0 : [0, 0.12, 0.5, 0.7][guest.sk]);
  if (guest.puk) {
    guest.trick = false;
  }
  const netFactor = run.up.net ? 0.4 : 1;
  const fallChance = run.t
    ? 0.015
    : (run.diff > guest.sk ? 0.13 * (run.q < 40 ? 1.8 : 1) : run.diff > 2 ? 0.024 : 0.015) +
      (guest.trick ? 0.028 : 0) +
      (guest.puk ? 0.035 : 0);
  guest.fall =
    Math.random() < fallChance * netFactor * ACCIDENT_RATES[state.uh].k * (1 - startDistance / run.len)
      ? startDistance + randomRange(0.15, 0.85) * (run.len - startDistance)
      : 0;
}

// Et fald: hvor slemt det er, kommer an på løjpen, gæstens niveau og sikkerhedsnettet
// Gæsten falder. Løjpen, niveauet og sikkerhedsnettet afgør, hvor slemt det er.
function tumble(guest) {
  if (playing && speed < 5 && distanceBetween(guest.x, guest.z, cameraView.x, cameraView.z) < 120) {
    setTimeout(() => guest.sev === 3 && Lyd.fx('alarm'), 0);
  }
  const run = guest.piste;
  const levelGap = run.t ? 0 : Math.max(0, run.diff - guest.sk);
  const netFactor = run.up.net ? 0.5 : 1;
  const severeChance =
    (0.11 +
      0.07 * levelGap +
      (run.diff > 2 ? 0.08 : run.diff > 1 ? 0.03 : 0) +
      (guest.puk || guest.trick ? 0.05 : 0)) *
    netFactor;
  const injuryChance = (0.24 + 0.09 * levelGap) * netFactor;
  const roll = Math.random();
  guest.sev = run.t
    ? roll < 0.03
      ? 3
      : roll < 0.2
        ? 2
        : 1
    : roll < severeChance
      ? 3
      : roll < severeChance + injuryChance
        ? 2
        : 1;
  guest.st = 'down';
  if (guest.vip) {
    if (guest.sev > 2) {
      guest.sev = 2;
    }
    if (state.vip?.L) {
      state.vip.L.fald += guest.sev;
    }
  }
  guest.t = 0;
  guest.help = null;
  guest.fall = 0;
  state.acc.n[guest.sev - 1]++;
  guest.say = [
    '',
    'Av! Jeg skal lige op igen',
    'Av, mit knæ! Jeg kan ikke rejse mig',
    'Hjælp! Det er alvorligt',
  ][guest.sev];
  announceSevereAccident(guest);
}

// Meld de alvorlige ulykker, så man kan følge redningen
// Hvornår der sidst blev meldt om en alvorlig ulykke.
let lastAlarmTime = -99;

// Melder en alvorlig ulykke, men ikke oftere end hvert 14. sekund.
function announceSevereAccident(g) {
  if (g.sev !== 3 || !playing || race?.mode || tool || speed > 2 || animationTime - lastAlarmTime < 14) {
    return;
  }
  lastAlarmTime = animationTime;
  toast(`${g.name} er alvorligt skadet${g.piste ? ' på ' + g.piste.name : ' uden for løjperne'}`, 'bad', [
    'Se',
    () => {
      cameraView.x = g.x;
      cameraView.z = g.z;
      cameraView.dist = 60;
    },
  ]);
}
