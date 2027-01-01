/*
  Et nyt spil, indtægter og udgifter, rydning af træer og hjælpen til at føre en løjpe pænt ned til en lift.
  state.money = kassen, state.today = dagens regnskab, state.lifts, state.pistes, state.b og state.paths = det byggede
  t.rutN = hvor mange punkter man selv har tegnet, t.maal = den lift, forslaget går til
  dx og dz på en lift er retningen fra bund til top, og w er dens bredde til hver side
*/

// Afstanden mellem to punkter på kortet.
const distanceBetween = (a, b, c, d) => Math.hypot(a - c, b - d);

// Et helt nyt spil med startpenge og tomt bjerg.
function newGameState(id) {
  return {
    v: 1,
    id,
    slot: id,
    d0: 1,
    uh: 'normal',
    nwx: '',
    done: 0,
    c: {
      sled: 0,
      hop: 0,
      eve: 0,
      res: 0,
      max: 0,
      bed: 0,
      best: 0,
      xc: 0,
      elev: 0,
      hosp: 0,
      pud: 0,
      bod: 0,
      kort: 0,
      lavm: 0,
      lav: 0,
      ev0: 0,
      ev1: 0,
      ev2: 0,
      evfs: 0,
      evxc: 0,
      hop1: 0,
      pod: 0,
      win: 0,
      run: 0,
    },
    ev: [],
    team: [],
    cand: [],
    trof: [],
    folk: [],
    s0: { total: 0, inc: 0 },
    mode: 'let',
    money: GAME_MODES.let.start,
    loan: 0,
    day: 1,
    h: 7.5,
    rep: 55,
    wx: 'sol',
    snow: 70,
    lifts: [],
    pistes: [],
    b: [],
    paths: [],
    staff: { lift: 0, prep: 0, red: 0, tek: 0, lær: 0, lav: 0, pat: 0, ryd: 0, serv: 0 },
    auto: true,
    p: { kort: 350, hotel: 1, mad: 1 },
    today: {},
    yest: {},
    hist: [],
    say: {},
    n: 0,
    total: 0,
    bad: 0,
    tipOff: false,
    garager: 1,
    liftlys: 1,
    acc: { n: [0, 0, 0], w: 0, c: 0 },
    saved: 0,
  };
}

// Lægger penge i kassen og skriver, hvor de kom fra.
let earn = (k, v) => {
  state.money += v;
  state.today[k] = (state.today[k] || 0) + v;
};

// Tager penge fra kassen. Drift er dyrere på realistisk.
let pay = (k, v) => {
  if (state.mode === 'fri') {
    v = 0;
  }
  if (state.mode === 'svær' && k !== 'Byggeri') {
    v *= 1.25;
  }
  state.money -= v;
  state.today[k] = (state.today[k] || 0) - v;
};

// Om der er råd til noget. Altid ja med uendelige penge.
const canAfford = (c) => state.mode === 'fri' || state.money >= c;

// Byg og riv ned
// Om et punkt ligger på en skihop eller landingen.
const isOnJump = (x, z, r, k, px, pz, e = 0) => {
  const dx = px - x;
  const dz = pz - z;
  const s = dx * Math.sin(r) + dz * Math.cos(r);
  const o = Math.abs(dx * Math.cos(r) - dz * Math.sin(r));
  return s > -31 * k - e && s < 52 * k + e && o < (s < 0 ? 3 : 8) * k + e;
};

// Om et punkt ligger i sporet under en lift, hvor folk står på sneen.
const isInLiftTrack = (lift, x, z, margin) => {
  if (!['drag', 'mat'].includes(LIFT_TYPES[lift.type].k)) {
    return false;
  }
  const along = (x - lift.a[0]) * lift.dx + (z - lift.a[1]) * lift.dz;
  const across = (x - lift.a[0]) * lift.dz - (z - lift.a[1]) * lift.dx;
  return along > 0 && along < lift.len && Math.abs(across) < lift.w + 2 + margin;
};

// Om et punkt ligger ved startskuret, tribunen eller resultattavlen på en løjpe.
const isAtRaceEquipment = (x, z, margin) =>
  state.pistes.some((p) => p.up.arena && p.udstyr?.some((q) => distanceBetween(x, z, q.x, q.z) < q.r + margin));

// Skjuler træer og sten, hvor der er bygget, og viser dem igen bagefter.
function clearTrees() {
  const pisteAreas = [
    ...(tool?.k === 'piste' && tool.sm && tool.pts.length > 1
      ? [...state.pistes.filter((p) => p !== tool.edit), setBounds(tool.sm)]
      : state.pistes),
    ...(state.hvile || []),
  ];
  const roads = streets();
  treeList.forEach((item, i) => {
    let visible =
      !isInsideTrack(item.x, item.z, pisteAreas, 2.6) &&
      !isInsideTrack(item.x, item.z, roads, 2.2) &&
      plazaField(item.x, item.z) > 2 &&
      !isAtRaceEquipment(item.x, item.z, 1.5) &&
      !(state.tog && item.z > 157 && item.z < 178);
    if (visible) {
      for (const b of state.b) {
        const jumpScale = BUILDING_TYPES[b.t].hop;
        if (
          distanceBetween(item.x, item.z, b.x, b.z) < BUILDING_TYPES[b.t].r + 1.6 ||
          (b.up.heli &&
            b.t === 'redning' &&
            distanceBetween(item.x, item.z, b.x - Math.sin(b.r) * 12, b.z - Math.cos(b.r) * 12) < 8) ||
          (jumpScale && isOnJump(b.x, b.z, b.r, jumpScale, item.x, item.z, 2))
        ) {
          visible = false;
          break;
        }
      }
    }
    if (
      visible &&
      (state.flad || []).some((pad) => distanceBetween(item.x, item.z, pad.x, pad.z) < pad.r + 2.5)
    ) {
      visible = false;
    }
    if (visible) {
      for (const lift of state.lifts) {
        const along = clamp(((item.x - lift.a[0]) * lift.dx + (item.z - lift.a[1]) * lift.dz) / lift.len);
        if (
          distanceBetween(
            item.x,
            item.z,
            lift.a[0] + lift.dx * lift.len * along,
            lift.a[1] + lift.dz * lift.len * along,
          ) <
          (along < 0.08 || along > 0.95
            ? LIFT_TYPES[lift.type].g === 'xl'
              ? 14
              : 11
            : Math.max(3.6, lift.w + (LIFT_TYPES[lift.type].k === 'funi' ? 4.4 : 1.8)))
        ) {
          visible = false;
          break;
        }
      }
    }
    if (visible !== item.on) {
      setTreeVisible(i, visible);
    }
  });
  rockList.forEach((item, i) => {
    const visible =
      !isInsideTrack(item.x, item.z, pisteAreas, 2 + item.s) &&
      !isInsideTrack(item.x, item.z, roads, 2 + item.s) &&
      !state.b.some(
        (b) =>
          distanceBetween(item.x, item.z, b.x, b.z) < BUILDING_TYPES[b.t].r + 2 ||
          (BUILDING_TYPES[b.t].hop && isOnJump(b.x, b.z, b.r, BUILDING_TYPES[b.t].hop, item.x, item.z, 2)),
      ) &&
      !state.lifts.some(
        (lift) =>
          distanceBetween(item.x, item.z, ...lift.a) < 9 ||
          distanceBetween(item.x, item.z, ...lift.b) < 9 ||
          isInLiftTrack(lift, item.x, item.z, item.s),
      ) &&
      !isAtRaceEquipment(item.x, item.z, item.s);
    if (visible !== item.on) {
      setRockVisible(i, visible);
    }
  });
}

// Hvor løber en løjpe over i en anden? Giver løjpen og hvor langt nede ad den man kommer ind
// Finder den løjpe, man løber ind i ved et punkt, og hvor langt nede.
function findJoin(x, z, y, not, e = 1.5, ty = '') {
  let best = null;
  let b = 99;
  for (const q of state.pistes) {
    if (q === not || (tool && q === tool.edit) || (q.t || '') !== ty) {
      continue;
    }
    const m = q.w / 2 + e;
    for (const s of q.s) {
      if (s.d > q.len - 7 || s.y > y + 1.5) {
        continue;
      }
      const d = distanceBetween(s.x, s.z, x, z);
      if (d < m && d < b) {
        b = d;
        best = { p: q, d: s.d };
      }
    }
  }
  return best;
}

// Kobling mellem løjpe og lift: løjpen føres udenom stationen og ind bag køen
// Hvor langt bag liften køen begynder.
const queueDepth = (l) => {
  const t = LIFT_TYPES[l.type];
  const K = t.k;
  return {
    mat: 1.6,
    drag: l.w + 3.4,
    chair: l.w + 3.4,
    gondola: l.w + 6,
    tram: (t.sz?.[2] || 6) * 0.82 + 4,
    funi: (t.sz?.[2] || 6) * 0.86 + 4,
  }[K];
};

// Hvor bred køen ved en lift er.
const liftQueueWidth = (l) => {
  const t = LIFT_TYPES[l.type];
  return t.k === 'mat' ? 1 : t.hold ? 7 : Math.min(8, Math.max(t.cap, 2));
};

// Hvor langt til siden køen står.
const queueOffset = (l) => (LIFT_TYPES[l.type].hold || LIFT_TYPES[l.type].k === 'mat' ? 0 : -l.w);

// Halvdelen af stationens bredde for hver slags lift.
const STATION_HALF_WIDTH = { mat: 2, drag: 4, chair: 6.5, gondola: 8.5, tram: 8.5, funi: 7.5 };

// Stedet bag køen, hvor man stiller sig op.
const queueEnd = (l) => liftSpot(l, -queueDepth(l) - 10, queueOffset(l));

// Løjpens nederste punkt.
const pisteEnd = (p) => p.s[p.s.length - 1];

// Den lift, der har bund eller kø ved et punkt.
const liftAtPoint = (x, z) =>
  state.lifts.find((l) => distanceBetween(x, z, ...l.a) < 13 || distanceBetween(x, z, ...queueEnd(l)) < 8);

// Om et punkt ligger ved en lift.
const isAtLift = (e) => !!liftAtPoint(e.x, e.z);

// Om et punkt ligger inde i liftens bundstation eller kø.
const isInsideStation = (l, x, z) => {
  const dx = x - l.a[0];
  const dz = z - l.a[1];
  const u = dx * l.dx + dz * l.dz;
  const v = dx * l.dz - dz * l.dx;
  return u > -queueDepth(l) - 9 && u < 10 && Math.abs(v) < STATION_HALF_WIDTH[LIFT_TYPES[l.type].k] + 0.5;
};

// Finder selv en vej ned ad bjerget: korteste rute, der undgår huse, stationer og stigninger. let=true går på tværs af det stejle
// Finder den bedste vej ned ad bjerget uden om huse og stationer.
function findRouteDown(from, to, width, easy) {
  const cellSize = 5;
  const margin = 70;
  const minX = Math.max(worldLeft + 18, Math.min(from[0], to[0]) - margin);
  const minZ = Math.max(worldBack + 18, Math.min(from[1], to[1]) - margin);
  const maxX = Math.min(-worldLeft - 18, Math.max(from[0], to[0]) + margin);
  const maxZ = Math.min(154, Math.max(from[1], to[1]) + margin);
  const columns = Math.ceil((maxX - minX) / cellSize) + 1;
  const rowCount = Math.ceil((maxZ - minZ) / cellSize) + 1;
  const cellCount = columns * rowCount;
  const costs = new Float32Array(cellCount).fill(1e9);
  const cameFrom = new Int32Array(cellCount).fill(-1);
  const done = new Uint8Array(cellCount);
  const cellHeights = new Float32Array(cellCount).fill(-1);
  const terrainCost = new Float32Array(cellCount);
  const halfWidth = width / 2;
  const cellPoint = (i) => [minX + (i % columns) * cellSize, minZ + ((i / columns) | 0) * cellSize];
  const cellIndex = (p) =>
    Math.round((p[0] - minX) / cellSize) + Math.round((p[1] - minZ) / cellSize) * columns;
  const startCell = cellIndex(from);
  const goalCell = cellIndex(to);
  const cellInfo = (i) => {
    if (cellHeights[i] >= 0) {
      return terrainCost[i];
    }
    const p = cellPoint(i);
    cellHeights[i] = Math.max(0, heightAt(...p));
    let e = 1;
    if (!isInBuildArea(p)) {
      e = 0;
    } else if (distanceBetween(...p, ...from) > 9 && distanceBetween(...p, ...to) > 9) {
      if (
        hitsBuilding(...p, halfWidth + 0.5) ||
        state.lifts.some(
          (l) =>
            isInsideStation(l, ...p) ||
            distanceBetween(...p, ...l.a) < halfWidth + 4 ||
            distanceBetween(...p, ...l.b) < halfWidth + 5,
        )
      ) {
        e = 0;
      } else if (isInsideTrack(p[0], p[1], state.pistes, halfWidth * 0.5)) {
        e = 2.4;
      }
    }
    return (terrainCost[i] = e);
  };
  const heap = [];
  const pushCell = (i, k) => {
    let c = heap.length;
    heap.push([k, i]);
    while (c) {
      const q = (c - 1) >> 1;
      if (heap[q][0] <= heap[c][0]) {
        break;
      }
      [heap[q], heap[c]] = [heap[c], heap[q]];
      c = q;
    }
  };
  const popCheapest = () => {
    const t = heap[0];
    const l = heap.pop();
    if (heap.length) {
      heap[0] = l;
      let c = 0;
      for (;;) {
        let q = 2 * c + 1;
        if (q >= heap.length) {
          break;
        }
        if (q + 1 < heap.length && heap[q + 1][0] < heap[q][0]) {
          q++;
        }
        if (heap[c][0] <= heap[q][0]) {
          break;
        }
        [heap[q], heap[c]] = [heap[c], heap[q]];
        c = q;
      }
    }
    return t[1];
  };
  costs[startCell] = 0;
  cellInfo(startCell);
  cellInfo(goalCell);
  pushCell(startCell, 0);
  const steps = [];
  for (let x = -2; x < 3; x++) {
    for (let z = -2; z < 3; z++) {
      if ((x || z) && !(x % 2 === 0 && z % 2 === 0)) {
        steps.push([x, z, Math.hypot(x, z) * cellSize]);
      }
    }
  }
  while (heap.length) {
    const i = popCheapest();
    if (done[i]) {
      continue;
    }
    done[i] = 1;
    if (i === goalCell) {
      break;
    }
    const x = i % columns;
    const z = (i / columns) | 0;
    for (const [dx, dz, stepLength] of steps) {
      const nextX = x + dx;
      const nextZ = z + dz;
      if (nextX < 0 || nextZ < 0 || nextX >= columns || nextZ >= rowCount) {
        continue;
      }
      const nextCell = nextZ * columns + nextX;
      if (done[nextCell]) {
        continue;
      }
      const e = cellInfo(nextCell);
      if (!e) {
        continue;
      }
      const descent = (cellHeights[i] - cellHeights[nextCell]) / stepLength;
      let c = stepLength * e;
      if (descent < 0) {
        c += -descent * stepLength * 45;
      } else if (descent < 0.03) {
        c *= 1.2;
      }
      c += easy ? Math.max(0, descent - 0.24) * stepLength * 22 : Math.max(0, descent - 0.6) * stepLength * 8;
      if (cameFrom[i] >= 0) {
        const o = cameFrom[i];
        const prevDx = x - (o % columns);
        const prevDz = z - ((o / columns) | 0);
        const k = (prevDx * dx + prevDz * dz) / (Math.hypot(prevDx, prevDz) * Math.hypot(dx, dz));
        if (k < 0.3) {
          c += easy ? 14 : 9;
        } else {
          c += (1 - k) * 6;
        }
      }
      const total = costs[i] + c;
      if (total < costs[nextCell]) {
        costs[nextCell] = total;
        cameFrom[nextCell] = i;
        pushCell(nextCell, total);
      }
    }
  }
  if (!done[goalCell]) {
    return null;
  }
  let path = [];
  for (let i = goalCell; i >= 0; i = cameFrom[i]) {
    path.unshift(cellPoint(i));
  }
  path[0] = [...from];
  path[path.length - 1] = [...to];
  const rawPath = path;
  for (let k = 0; k < 3; k++) {
    path = path.map((p, i) =>
      i && i < path.length - 1
        ? [(path[i - 1][0] + 2 * p[0] + path[i + 1][0]) / 4, (path[i - 1][1] + 2 * p[1] + path[i + 1][1]) / 4]
        : p,
    );
  }
  for (const [q, e] of [
    [path, 1.8],
    [path, 1],
    [rawPath, 1],
  ]) {
    const o =
      q.length > 2
        ? thinPoints(
            q.map((p) => ({ x: p[0], z: p[1] })),
            e,
          )
        : q;
    if (!findUphillParts(o).length) {
      return o.slice(1);
    }
  }
  return null;
}

// Hele vejen ned til en lift, ind bag køen
// Finder en vej helt ned til en lift og ind bag køen.
function findRouteToLift(lift, from, width, easy) {
  let bestRoute = null;
  let bestLength = 1e9;
  if (distanceBetween(...from, ...lift.a) < 34) {
    const connection = connectToLift(lift, from, width);
    if (connection) {
      return connection;
    }
  }
  for (const side of [-1, 1]) {
    const besideStation = liftSpot(
      lift,
      15,
      side * (STATION_HALF_WIDTH[LIFT_TYPES[lift.type].k] + width / 2),
    );
    if (!isInBuildArea(besideStation) || heightAt(...besideStation) > heightAt(...from)) {
      continue;
    }
    const downRoute = findRouteDown(from, besideStation, width, easy);
    if (!downRoute) {
      continue;
    }
    const connection = connectToLift(lift, besideStation, width);
    if (!connection) {
      continue;
    }
    const fullRoute = [...downRoute, ...connection];
    if (findUphillParts([from, ...fullRoute]).length) {
      continue;
    }
    const routeLength = samplePiste([from, ...fullRoute]).len;
    if (routeLength < bestLength) {
      bestLength = routeLength;
      bestRoute = fullRoute;
    }
  }
  return bestRoute;
}

// Lifte længere nede, som løjpen kan føre til. Den bedste står først.
const targetLifts = (t) => {
  const e = t.pts[(t.rutN || t.pts.length) - 1];
  const y = heightAt(...e);
  return state.lifts
    .filter(
      (l) =>
        heightAt(...l.a) < y - 2 && (LIFT_TYPES[l.type].k !== 'mat' || distanceBetween(...e, ...l.b) < 14),
    )
    .sort((p, q) => {
      const v = (l) =>
        distanceBetween(...e, ...l.a) - (!t.fk && distanceBetween(...t.pts[0], ...l.b) < 14 ? 500 : 0);
      return v(p) - v(q);
    });
};

// Den lift, løjpen er på vej mod.
const targetLift = (t) =>
  t.maal && state.lifts.includes(t.maal) && t.rutN ? t.maal : targetLifts(t)[0] || null;

// Tegner selv resten af løjpen ned til den nærmeste mulige lift.
function suggestRoute(easy) {
  const draft = tool;
  const previous = draft.rutN ? draft.maal : null;
  if (draft.rutN) {
    draft.pts.length = draft.rutN;
  }
  const drawnCount = draft.pts.length;
  const lifts = targetLifts(draft);
  if (previous && lifts.includes(previous)) {
    lifts.unshift(...lifts.splice(lifts.indexOf(previous), 1));
  }
  if (!lifts.length) {
    return toast('Der er ingen lift længere nede', 'bad');
  }
  for (const lift of lifts.slice(0, 4)) {
    const foundRoute = findRouteToLift(lift, draft.pts[drawnCount - 1], draft.w || PISTE_WIDTH, easy);
    if (!foundRoute) {
      continue;
    }
    draft.rutN = drawnCount;
    draft.maal = lift;
    draft.pts.push(...foundRoute);
    refreshTool();
    toast(`Vejen fører til ${lift.name}-liften`);
    return beep(620);
  }
  draft.rutN = 0;
  draft.maal = null;
  refreshTool();
  toast('Jeg kan ikke finde en vej ned herfra. Tegn et stykke selv', 'bad');
}

// Lyst bånd under fingeren eller musen, mens man tegner. Let at tegne, så det følger med
// Det lyse bånd, der viser næste stykke løjpe.
let previewBand = null;

// Overfladen på det lyse bånd.
const previewBandMaterial = new three.MeshBasicMaterial({
  toneMapped: false,
  transparent: true,
  opacity: 0.62,
  depthWrite: false,
  side: three.DoubleSide,
});

// Båndets farver: grøn, blå, rød og sort løjpe.
const PREVIEW_COLORS = [0x23a55a, 0x1c6fd0, 0xd3222c, 0x23272d];

// Fjerner det lyse bånd.
function removePreviewBand() {
  if (previewBand) {
    scene.remove(previewBand);
    previewBand.geometry.dispose();
    previewBand = null;
  }
}

// Viser det lyse bånd, mens man tegner, i den farve løjpen får.
function showPreviewBand(points, width, goesUphill) {
  removePreviewBand();
  if (points.length < 2) {
    return;
  }
  const line = samplePiste(points);
  const halfWidth = width / 2;
  const positions = [];
  const indices = [];
  line.s.forEach((sample, i) => {
    for (const across of [-1, -0.33, 0.33, 1]) {
      const x = sample.x - sample.tz * across * halfWidth;
      const z = sample.z + sample.tx * across * halfWidth;
      positions.push(x, heightAt(x, z) + 0.65, z);
    }
    if (i) {
      const firstVertex = (i - 1) * 4;
      for (let j = 0; j < 3; j++) {
        indices.push(
          firstVertex + j,
          firstVertex + j + 4,
          firstVertex + j + 1,
          firstVertex + j + 1,
          firstVertex + j + 4,
          firstVertex + j + 5,
        );
      }
    }
  });
  const geometry = new three.BufferGeometry();
  geometry.setAttribute('position', new three.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  previewBandMaterial.color.set(goesUphill ? 0x9b30d9 : PREVIEW_COLORS[line.diff]);
  previewBand = new three.Mesh(geometry, previewBandMaterial);
  previewBand.renderOrder = 6;
  previewBand.frustumCulled = false;
  scene.add(previewBand);
  return line;
}

// Finder et pænt sving uden om stationen og ind bag køen.
function connectToLift(lift, endPoint, width) {
  const dx = endPoint[0] - lift.a[0];
  const dz = endPoint[1] - lift.a[1];
  const along = dx * lift.dx + dz * lift.dz;
  const sideways = dx * lift.dz - dz * lift.dx;
  const halfWidth = width / 2;
  const clearance = STATION_HALF_WIDTH[LIFT_TYPES[lift.type].k] + halfWidth;
  const behindQueue = -queueDepth(lift) - 10;
  const nearSide = sideways < 0 ? -1 : 1;
  const isClear = (waypoints) => {
    let q = [endPoint, ...waypoints];
    for (let i = 1; i < q.length; i++) {
      if (!isInBuildArea(q[i]) || heightAt(...q[i]) > heightAt(...q[i - 1]) + 2.3) {
        return false;
      }
    }
    return !samplePiste([endPoint, ...waypoints]).s.some(
      (sample, i) =>
        i % 2 === 0 &&
        (hitsBuilding(sample.x, sample.z, halfWidth - 1) ||
          state.lifts.some(
            (o) =>
              o !== lift &&
              (distanceBetween(sample.x, sample.z, ...o.a) < halfWidth + 3 ||
                distanceBetween(sample.x, sample.z, ...o.b) < halfWidth + 3),
          )),
    );
  };
  for (const side of [nearSide, -nearSide]) {
    const waypoints = [];
    const queuePoint = liftSpot(lift, behindQueue, queueOffset(lift) + side * (liftQueueWidth(lift) * 0.3));
    if (along > behindQueue + 4) {
      if (along > 9 && Math.abs(sideways) < clearance - 1) {
        waypoints.push(liftSpot(lift, Math.min(along - 5, 11), side * clearance));
      }
      if (along > -2) {
        waypoints.push(liftSpot(lift, -1, side * clearance));
      }
      waypoints.push(liftSpot(lift, -queueDepth(lift) - 2, side * clearance));
    } else if (Math.abs(sideways) > 14) {
      waypoints.push(liftSpot(lift, behindQueue - 1, side * Math.min(Math.abs(sideways) * 0.5, 12)));
    }
    waypoints.push(queuePoint);
    const candidate = waypoints.filter((p, i) => distanceBetween(...p, ...endPoint) > 4);
    if (candidate.length && isClear(candidate)) {
      return candidate;
    }
  }
  const candidate = [liftSpot(lift, -2, nearSide * clearance)];
  return distanceBetween(...candidate[0], ...endPoint) > 4 && isClear(candidate) ? candidate : null;
}

// Finder det bedste sted at koble løjpens ende på: en lift eller en anden løjpe længere nede.
// Svaret har pts (de punkter, der mangler), n (navnet) og l (liften) eller p (løjpen).
function findConnection(endPoint, width, pisteType, notThis) {
  const y = heightAt(...endPoint);
  const options = [];
  if (liftAtPoint(...endPoint) && distanceBetween(...endPoint, ...queueEnd(liftAtPoint(...endPoint))) < 9) {
    return null;
  }
  for (const l of state.lifts) {
    const d = distanceBetween(...endPoint, ...l.a);
    if (d < 46 && heightAt(...l.a) < y + 1.5) {
      options.push({ v: d, l, n: l.name + '-liften' });
    }
  }
  if (!options.some((option) => option.v < 13)) {
    for (const p of state.pistes) {
      if (p === notThis || (p.t || '') !== (pisteType || '')) {
        continue;
      }
      let nearestGap = 36;
      let d = 0;
      for (const sample of p.s) {
        if (sample.d > p.len - 12 || sample.y > y + 0.5) {
          continue;
        }
        const gap = distanceBetween(sample.x, sample.z, ...endPoint);
        if (gap < nearestGap) {
          nearestGap = gap;
          d = sample.d;
        }
      }
      if (nearestGap < 36 && nearestGap > p.w / 2 + 1) {
        pointOnPiste(p, Math.min(p.len - 6, d + nearestGap * 0.7 + 5), curvePoint);
        if (curvePoint.y <= y + 0.5) {
          options.push({ v: nearestGap * 1.25, p, pts: [[curvePoint.x, curvePoint.z]], n: p.name });
        }
      }
    }
  }
  for (const option of options.sort((a, b) => a.v - b.v)) {
    if (option.l) {
      option.pts = connectToLift(option.l, endPoint, width);
      if (!option.pts) {
        continue;
      }
    }
    return option;
  }
  return null;
}

// Regner ud, hvordan en færdig løjpe kan føres ind bag køen.
function rerouteToQueue(piste) {
  const lift =
    piste.til ||
    state.lifts
      .filter((lift) => distanceBetween(pisteEnd(piste).x, pisteEnd(piste).z, ...lift.a) < 46)
      .sort(
        (a, b) =>
          distanceBetween(pisteEnd(piste).x, pisteEnd(piste).z, ...a.a) -
          distanceBetween(pisteEnd(piste).x, pisteEnd(piste).z, ...b.a),
      )[0];
  if (!lift) {
    return null;
  }
  let points = piste.pts.map((q) => [...q]);
  while (
    points.length > 2 &&
    distanceBetween(...points[points.length - 1], ...lift.a) <
      STATION_HALF_WIDTH[LIFT_TYPES[lift.type].k] + piste.w / 2 + 9
  ) {
    points.pop();
  }
  for (let attempt = 0; attempt < 3 && points.length > 1; attempt++) {
    const connection = connectToLift(lift, points[points.length - 1], piste.w);
    if (connection) {
      const newPoints = [...points, ...connection];
      if (!findUphillParts(newPoints).length) {
        return { l: lift, pts: newPoints };
      }
    }
    points.pop();
  }
  return null;
}

// Fører løjpen ind bag køen og bygger den om.
function connectNow(p) {
  const k = rerouteToQueue(p);
  if (!k) {
    return false;
  }
  for (const g of guests) {
    if (g.piste === p) {
      g.piste = null;
      g.st = 'idle';
      g.t = 0;
    }
  }
  Object.assign(p, samplePiste(k.pts), { pts: k.pts });
  setBounds(p);
  refreshPiste(p);
  return true;
}

// Om løjpen ender forkert, men kan føres hen til en lift.
const hasLooseEnd = (p) => {
  if (p.t || p.join) {
    return false;
  }
  const e = pisteEnd(p);
  const l = p.til;
  if (l) {
    return (
      distanceBetween(e.x, e.z, ...queueEnd(l)) > 8.5 && LIFT_TYPES[l.type].k !== 'mat' && !!rerouteToQueue(p)
    );
  }
  return p.stop && !!rerouteToQueue(p);
};
