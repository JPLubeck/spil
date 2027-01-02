/*
  Vejene i byen, hvordan lifte og løjper hænger sammen, og hvem der er ansat.
  På en løjpe: til = lift for enden, join = løjpe den løber over i, from = løjpe den kommer fra, forks = sidespor, eff = sværeste farve på vejen ned
  På en ansat: r = job, n = navn, x = erfaring, l = leder, k = dage tilbage på kursus
*/

// Veje: byens faste gader plus dem, man selv bygger
// Byens faste veje, som ikke kan rives ned.
let baseRoads = [];

// Husker, hvilke veje der er tegnet, så de kun tegnes om ved ændringer.
let drawnStreetsKey = '';

// Punkter langs vejene, som gæsterne finder vej efter.
let streetNodes = [];

// Alle veje: de faste og dem, spilleren har bygget.
const streets = () => [...baseRoads, ...state.paths];

// Laver en vej ud fra dens type og punkter.
const makePath = (o) => {
  const p = {
    t: o.t,
    sne: o.sne || 0,
    rec: o.rec || 0,
    kryds: CROSSING_PRICE[o.kryds] ? o.kryds : '',
    pts: o.pts,
    base: o.base,
    rode: 0,
    kind: 'vej',
    w: PATH_TYPES[o.t].w,
  };
  Object.assign(p, samplePiste(p.pts));
  return setBounds(p);
};

// Tilføjer en ny vej til spillet.
function addPath(o) {
  const p = makePath(o);
  state.paths.push(p);
  drawnStreetsKey = '';
  return p;
}

// Tegner vejene om og binder dem sammen, så gæsterne kan finde vej.
function rebuildStreets() {
  roundStreetCorners();
  const roads = streets();
  state.paths.forEach((p, i) => p.kryds ? findCrossings(p, null, state.paths.slice(0, i)) : (p.over = []));
  const crossingsKey = (p) => (p.over || []).map((c) => c.k + c.a.toFixed(1) + '_' + c.b.toFixed(1)).join();
  const k =
    state.id + roads.map((p) => p.t + p.len.toFixed(1) + p.s[0].x + p.s[0].z + crossingsKey(p)).join();
  if (k === drawnStreetsKey) {
    return;
  }
  drawnStreetsKey = k;
  roads.forEach((p, i) => {
    removeFromScene(p.mesh);
    p.mesh = pathMesh(
      p,
      roads.filter((o) => o !== p),
      false,
      i,
    );
    scene.add(p.mesh);
  });
  streetNodes = [];
  roads.forEach(
    (p, i) =>
      (p.base && p.t === 'bil') ||
      p.t === 'lang' ||
      p.s.forEach((q, j) => {
        if (j % 3 === 0 || j === p.s.length - 1) {
          // op = oppe på en bro eller nede i en tunnel, så man ikke kan komme til og fra andre veje
          const info = { path: p, d: q.d, op: Math.abs(trackLift(p, q.d)) > 0.4, i: streetNodes.length };
          streetNodes.push({ x: q.x, z: q.z, p: i, j, n: [], b: p.t === 'baand' ? p : null, info });
        }
      }),
  );
  streetNodes.forEach((a, i) => {
    for (let k = i + 1; k < streetNodes.length; k++) {
      const b = streetNodes[k];
      if (a.p !== b.p && (a.info.op || b.info.op)) {
        continue;
      }
      const gap = distanceBetween(a.x, a.z, b.x, b.z);
      if (a.p === b.p ? k === i + 1 : gap < (a.b || b.b ? 9 : 5.5)) {
        const walkCost = a.p === b.p && a.b ? gap * 0.4 : gap;
        a.n.push([k, walkCost]);
        b.n.push([i, walkCost]);
      }
    }
  });
}

// Korteste vej ad gaderne, hvis den er omvejen værd
// Finder den korteste gåtur ad vejene, hvis den er omvejen værd.
// from er det sted på en bro eller i en tunnel, gæsten er i gang med at gå over.
function findWalkRoute(x0, z0, x1, z1, from) {
  const directDistance = distanceBetween(x0, z0, x1, z1);
  if ((directDistance < 16 && !from) || !streetNodes.length) {
    return null;
  }
  let startNode = -1;
  let endNode = -1;
  let startGap = 24;
  let endGap = 24;
  streetNodes.forEach((node, i) => {
    if (node.info.op) {
      return;
    }
    const toStart = distanceBetween(node.x, node.z, x0, z0);
    const toEnd = distanceBetween(node.x, node.z, x1, z1);
    if (toStart < startGap) {
      startGap = toStart;
      startNode = i;
    }
    if (toEnd < endGap) {
      endGap = toEnd;
      endNode = i;
    }
  });
  if (from) {
    startNode = from.i;
    startGap = 0;
    // Ligger målet langt fra alle veje, går gæsten først færdig over broen
    if (endNode < 0) {
      endGap = 1e9;
      streetNodes.forEach((node, i) => {
        const toEnd = distanceBetween(node.x, node.z, x1, z1);
        if (node.info.path === from.path && !node.info.op && toEnd < endGap) {
          endGap = toEnd;
          endNode = i;
        }
      });
    }
  }
  if (startNode < 0 || endNode < 0 || startNode === endNode) {
    return null;
  }
  const costs = new Float32Array(streetNodes.length).fill(1e9);
  const previousNode = new Int32Array(streetNodes.length).fill(-1);
  const openNodes = [startNode];
  costs[startNode] = 0;
  while (openNodes.length) {
    let m = 0;
    for (let i = 1; i < openNodes.length; i++) {
      if (costs[openNodes[i]] < costs[openNodes[m]]) {
        m = i;
      }
    }
    const i = openNodes.splice(m, 1)[0];
    if (i === endNode) {
      break;
    }
    for (const [k, stepCost] of streetNodes[i].n) {
      if (costs[i] + stepCost < costs[k] - 0.001) {
        if (costs[k] === 1e9) {
          openNodes.push(k);
        }
        costs[k] = costs[i] + stepCost;
        previousNode[k] = i;
      }
    }
  }
  if (
    costs[endNode] === 1e9 ||
    (!from && startGap + endGap + costs[endNode] * 0.68 > directDistance * 1.08)
  ) {
    return null;
  }
  const order = [];
  for (let i = endNode; i >= 0; i = previousNode[i]) {
    order.push(i);
  }
  order.reverse();
  return order.map((i, k) => {
    const node = streetNodes[i];
    const before = streetNodes[order[k - 1]];
    const after = streetNodes[order[k + 1]];
    const onBelt = before && before.p === node.p && node.b;
    if (!node.b || (!onBelt && !(after && after.p === node.p))) {
      const spread = node.info.op ? 0.6 : 1;
      return [node.x + randomRange(-spread, spread), node.z + randomRange(-spread, spread), null, node.info];
    }
    const beltFrom = onBelt ? before : node;
    const beltTo = after && after.p === node.p ? after : node;
    const dx = beltTo.x - beltFrom.x;
    const dz = beltTo.z - beltFrom.z;
    const beltLength = Math.hypot(dx, dz) || 1;
    return [node.x - (dz / beltLength) * 0.83, node.z + (dx / beltLength) * 0.83, onBelt, node.info];
  });
}

// Næste punkt på vejen. Tredje værdi er transportbåndet, hvis stykket kører af sig selv
// Sender gæsten mod næste punkt på vejen eller op på et transportbånd.
function nextWaypoint(g) {
  const w = g.way.shift();
  const f = g.bd;
  g.tx = w[0];
  g.tz = w[1];
  g.bd = w[2] || null;
  g.fra = g.til;
  g.til = w[3] || null;
  g.trin = distanceBetween(g.x, g.z, g.tx, g.tz);
  if (g.bd && g.bd !== f) {
    g.bd.rode++;
    g.mood = Math.min(100, g.mood + 1.5);
  }
}

// Hvor langt føles der hen til liften? Et transportbånd gør turen kortere
// Hvor lang en gåtur føles. Transportbånd gør den kortere.
function walkDistance(x, z, a) {
  let d = distanceBetween(x, z, ...a);
  for (const p of state.paths) {
    if (p.t === 'baand') {
      const s = p.s[0];
      const e = p.s[p.s.length - 1];
      for (const [u, v] of [
        [s, e],
        [e, s],
      ]) {
        d = Math.min(d, distanceBetween(x, z, u.x, u.z) + p.len * 0.35 + distanceBetween(v.x, v.z, ...a));
      }
    }
  }
  return d;
}

// Husker, hvilke løjper der er tegnet, så de kun tegnes om ved ændringer.
let drawnPistesKey = '';

// Husker, hvornår jorden under løjperne sidst blev sænket.
let loweredTerrainKey = '';

// Finder ud af, hvordan løjper og lifte hænger sammen, og hvad der er åbent.
function linkPistes() {
  for (const piste of state.pistes) {
    const endPoint = pisteEnd(piste);
    piste.til = liftAtPoint(endPoint.x, endPoint.z) || null;
    piste.join = isAtLift(endPoint)
      ? null
      : findJoin(endPoint.x, endPoint.z, endPoint.y, piste, 1.5, piste.t);
    piste.ci = piste.t === 'kaelk' ? 4 : piste.diff;
    piste.forks = [];
  }
  for (const piste of state.pistes) {
    const startPoint = piste.s[0];
    piste.from = state.lifts.some((lift) => lift.runs.includes(piste))
      ? null
      : findJoin(startPoint.x, startPoint.z, startPoint.y, piste, 0.5, piste.t);
    if (piste.from) {
      piste.from.p.forks.push({ p: piste, d: piste.from.d });
    }
  }
  for (const piste of state.pistes) {
    piste.open = state.lifts.some((lift) => lift.runs.includes(piste));
  }
  for (let i = 0; i < 6; i++) {
    for (const piste of state.pistes) {
      if (piste.from?.p.open) {
        piste.open = true;
      }
      if (piste.open && piste.join) {
        piste.join.p.open = true;
      }
    }
  }
  for (const piste of state.pistes) {
    let lower = piste;
    let steps = 0;
    piste.eff = piste.diff;
    while (lower.join && steps++ < 12) {
      lower = lower.join.p;
      piste.eff = Math.max(piste.eff, lower.diff);
    }
    if (piste.t === 'kaelk') {
      piste.eff = piste.eff > 2 ? 3 : 0;
    }
    const endPoint = pisteEnd(lower);
    piste.stop = steps > 12 || (!lower.join && !isAtLift(endPoint) && endPoint.y >= 3.5);
  }
  const stateKey = state.pistes
    .map(
      (piste) =>
        piste.name +
        piste.pts.length +
        piste.len.toFixed(1) +
        piste.s[0].x +
        pisteEnd(piste).x +
        piste.diff +
        JSON.stringify(piste.up),
    )
    .concat(
      state.lifts.map((lift) => lift.type + lift.a + lift.b),
      state.paths.map((path) => path.t + path.pts + (path.kryds || '')),
      lastPadKey,
    )
    .join();
  if (stateKey !== drawnPistesKey) {
    drawnPistesKey = stateKey;
    findSnowPlazas();
    state.pistes.forEach((piste, i) => {
      removeFromScene(piste.mesh);
      piste.mesh = pisteMesh(
        piste,
        0.16 + 0.012 * (i % 8),
        false,
        state.pistes.filter((other) => other !== piste),
        piste.up.lys ? (i % 40) + 45 : i % 40,
      );
      scene.add(piste.mesh);
      tintPiste(piste);
    });
    drawSnowPlazas();
  }
}

// Bygger de lifte om, der krydser andre, så kabler, master og kabiner går fri af hinanden
// Om to lifte går hen over hinanden.
const liftsCross = (l, o) => {
  const A = l.w + o.w + 2.2;
  for (let d = 0; d <= l.len; d += 2) {
    const x = l.a[0] + l.dx * d - o.a[0];
    const z = l.a[1] + l.dz * d - o.a[1];
    const u = x * o.dx + z * o.dz;
    if (u > -9 && u < o.len + 9 && Math.abs(x * o.dz - z * o.dx) < A) {
      return true;
    }
  }
  return false;
};

// Bygger lifte om, så kabler og kabiner går fri af hinanden.
function rebuildCrossingLifts() {
  const ordered = state.lifts
    .filter((l) => l.pts)
    .map((l, i) => ({ l, r: crossingRank(l) + i / 100 }))
    .sort((a, b) => a.r - b.r);
  for (const { l, r: rank } of ordered) {
    if (['mat', 'funi'].includes(LIFT_TYPES[l.type].k)) {
      continue;
    }
    const crossing = ordered.filter((q) => q.l !== l && liftsCross(l, q.l));
    const stateKey = crossing
      .map((q) => q.l.type + q.l.a + q.l.b + (q.r < rank ? 'u' + (q.l.ver || 0) : ''))
      .join('|');
    if (!l.nyT && stateKey === (l.xk || '')) {
      continue;
    }
    l.nyT = 0;
    l.xk = stateKey;
    l.ver = (l.ver || 0) + 1;
    const off = l.off;
    const dock = l.dock;
    for (const q of ordered) {
      q.l.under = q.r < rank;
    }
    removeFromScene(l.mesh);
    makeLift(
      l,
      crossing.map((q) => q.l),
    );
    l.off = off;
    l.dock = dock;
    l.solid.userData.o = l;
  }
}

// Regner alt igennem, når noget er bygget: lifte, løjper, veje og træer.
function refreshNetwork() {
  state.staff.ryd ??= 0;
  state.hvile = state.hvile || [];
  updateGroundPads();
  rebuildCrossingLifts();
  for (const lift of state.lifts) {
    lift.runs = state.pistes.filter(
      (piste) => distanceBetween(piste.s[0].x, piste.s[0].z, lift.b[0], lift.b[1]) < 14,
    );
  }
  // Lifte, man kan skifte til fra toppen af en anden
  for (const lift of state.lifts) {
    lift.feeds = state.lifts.filter(
      (q) =>
        q !== lift &&
        q.runs.length &&
        distanceBetween(...q.a, ...lift.b) < 42 &&
        heightAt(...q.a) - heightAt(...lift.b) < 9,
    );
  }
  for (const piste of state.pistes) {
    const e = piste.s[piste.s.length - 1];
    piste.guns = (piste.up.sne || 0) * 2;
  }
  for (const lift of state.lifts) {
    lift.pud = null;
  }
  debrisDirty = true;
  roundStreetCorners();
  linkPistes();
  {
    const k = drawnPistesKey + lastPadKey + state.slot;
    if (k !== loweredTerrainKey) {
      loweredTerrainKey = k;
      lowerSnowUnderPistes([...state.pistes, ...loweredLiftTracks()]);
    }
  }
  rebuildStreets();
  updateFunnels();
  if (checkSnowCover()) {
    planDay();
  }
  clearTrees();
  buildRoadSnow();
  linkSightsToTrails();
  if (state.auto) {
    hireMissingStaff();
  }
}

// Hvor mange ansatte af hver slags der er brug for.
function staffNeeded() {
  const needed = {
    lift: 0,
    prep: 0,
    red: 0,
    tek: 0,
    lær: 0,
    lav: Math.ceil(state.pistes.filter((piste) => avalancheStart(piste)).length / 3),
    pat: Math.ceil(state.lifts.filter((lift) => heightAt(...lift.b) > 13).length / 3),
    ryd: state.lifts.length > 2 ? Math.ceil(state.lifts.length / 4) : 0,
    serv: 0,
  };
  state.lifts.forEach((lift) => (needed.lift += LIFT_TYPES[lift.type].op));
  needed.prep = Math.ceil(state.pistes.reduce((a, piste) => a + piste.len, 0) / 150);
  if (!isSummerNow()) {
    // Den første maskine klarer sig med færre førere, når der er få løjper. De næste skal have fuldt hold
    const machines = ownedGroomers();
    needed.prep = machines
      ? Math.min(needed.prep, DRIVERS_PER_GROOMER) + (machines - 1) * DRIVERS_PER_GROOMER
      : 0;
  }
  needed.tek = Math.ceil(state.lifts.length / 2);
  if (isSummerNow()) {
    needed.lav = needed.pat = needed.ryd = 0;
  }
  state.b.forEach((building) => {
    needed.serv += BUILDING_TYPES[building.t].st + (building.up.etage || 0) + (building.up.spa || 0);
    if (building.t === 'skole' && !isSummerNow()) {
      needed.lær += 2;
    }
    if (building.t === 'redning' || building.t === 'hospital') {
      needed.red += rescueCrewSize(building);
    }
  });
  return needed;
}

// Ansætter dem, der mangler, uden at fyre nogen.
const hireMissingStaff = () => {
  const n = staffNeeded();
  for (const k in n) {
    state.staff[k] = Math.max(state.staff[k] || 0, n[k]);
  }
};

// Hver ansat har navn og erfaring. Erfarne arbejder bedre og koster mere
// Navnene på de fire trin af erfaring.
const SKILL_NAMES = ['Ny', 'Øvet', 'Erfaren', 'Ekspert'];

// Hvor meget en ansat når på hvert trin af erfaring.
const SKILL_POWER = [0.88, 1, 1.2, 1.4];

// Hvor meget mere en erfaren ansat koster.
const SKILL_PAY = [1, 1.1, 1.25, 1.45];

// Laver en ansats erfaring om til et trin fra 0 til 3.
const skillLevel = (f) => (f.x < 4 ? 0 : f.x < 12 ? 1 : f.x < 25 ? 2 : 3);

// Efternavne til ansatte og skiløbere.
const LAST_NAMES = [
  'Holm',
  'Berg',
  'Lund',
  'Dahl',
  'Krogh',
  'Friis',
  'Bach',
  'Kjær',
  'Strand',
  'Bruun',
  'Skov',
  'Vang',
  'Høj',
  'Winther',
  'Falk',
  'Moos',
  'Ravn',
  'Lind',
  'Toft',
  'Birk',
];

// En ansats løn ud fra job, erfaring og om personen er leder.
const staffWage = (f) =>
  Math.round((STAFF_TYPES[f.r].w * SKILL_PAY[skillLevel(f)] * (f.l ? 1.4 : 1)) / 10) * 10;

// Tilføjer eller fjerner personer, så listen passer med antallet af ansatte.
function syncStaffList(first) {
  let ch = false;
  for (const r in STAFF_TYPES) {
    let L = state.folk.filter((f) => f.r === r);
    while (L.length < state.staff[r]) {
      const f = {
        r,
        n:
          FIRST_NAMES[randomRange(FIRST_NAMES.length) | 0] +
          ' ' +
          LAST_NAMES[randomRange(LAST_NAMES.length) | 0],
        x: first ? (12 + randomRange(4)) | 0 : randomRange(3) | 0,
        l: 0,
        k: 0,
        f: randomRange(1e6) | 0,
      };
      state.folk.push(f);
      L.push(f);
      ch = true;
    }
    while (L.length > state.staff[r]) {
      L.sort((a, b) => a.l - b.l || a.x - b.x);
      const f = L.shift();
      state.folk = state.folk.filter((q) => q !== f);
      ch = true;
    }
  }
  return ch;
}

// Lønnen til alle ansatte lagt sammen.
const totalWages = () => state.folk.reduce((a, f) => a + staffWage(f), 0);

// Hvor godt et job er dækket ind. 1 betyder nok folk.
const staffCoverage = (k) => {
  const n = staffNeeded()[k];
  if (!n) {
    return 1;
  }
  const L = state.folk.filter((f) => f.r === k && !f.k);
  return clamp(
    (state.folk.length
      ? L.reduce((a, f) => a + SKILL_POWER[skillLevel(f)], 0) * (L.some((f) => f.l) ? 1.1 : 1)
      : state.staff[k]) / n,
  );
};
