/*
  Samler to gader, der mødes ende mod ende, i et blødt sving.
  Hver gade får sin halvdel af svinget, så brosten og snekanter går lige over i hinanden.
  Spillerens egne punkter (pts) bliver aldrig ændret. Det er kun de tegnede punkter (s), der følger svinget.
*/

// De slags veje, der kan samles i et sving. Begge skal være af samme slags.
const ROUNDED_PATHS = ['gade', 'sti', 'bil'];

// Så tæt skal to ender være på hinanden, før de bliver samlet.
const CORNER_REACH = 5.5;

// Hvor langt fra hjørnet svinget begynder.
const CORNER_LENGTH = 7;

// Finder enderne på en vej med retningen ind mod midten. atEnd er sand for den sidste ende.
const pathEnds = (path) =>
  [false, true].map((atEnd) => {
    const last = path.s.length - 1;
    const point = path.s[atEnd ? last : 0];
    const inner = path.s[atEnd ? Math.max(0, last - 3) : Math.min(last, 3)];
    const length = distanceBetween(point.x, point.z, inner.x, inner.z) || 1;
    return {
      path,
      atEnd,
      x: point.x,
      z: point.z,
      dx: (inner.x - point.x) / length,
      dz: (inner.z - point.z) / length,
    };
  });

// Finder den ene anden ende, som denne ende skal samles med. Mødes der flere, er det et kryds og ikke et sving.
function partnerEnd(end, allEnds, roads) {
  const close = allEnds.filter(
    (other) => other !== end && distanceBetween(other.x, other.z, end.x, end.z) < CORNER_REACH,
  );
  const partner = close[0];
  if (close.length !== 1 || partner.path.t !== end.path.t || partner.path === end.path) {
    return null;
  }
  if (end.dx * partner.dx + end.dz * partner.dz > 0.6) {
    return null;
  }
  const others = roads.filter(
    (road) => ROUNDED_PATHS.includes(road.t) && road !== end.path && road !== partner.path,
  );
  return isInsideTrack(end.x, end.z, others) ? null : partner;
}

// Finder hjørnet, hvor de to gader ville krydse hinanden, hvis de fortsatte lige ud.
function cornerBetween(a, b) {
  const middle = [(a.x + b.x) / 2, (a.z + b.z) / 2];
  const cross = a.dx * b.dz - a.dz * b.dx;
  if (Math.abs(cross) < 0.25) {
    return middle;
  }
  const along = ((b.x - a.x) * b.dz - (b.z - a.z) * b.dx) / cross;
  const corner = [a.x + a.dx * along, a.z + a.dz * along];
  return distanceBetween(...corner, ...middle) < CORNER_REACH ? corner : middle;
}

// Giver punkterne på vejen uden det yderste stykke, regnet fra enden og indad.
function trimmedFrom(end, corner, length) {
  const points = end.path.s.map((q) => [q.x, q.z]);
  if (end.atEnd) {
    points.reverse();
  }
  const first = points.findIndex(
    (q, i) => i > 0 && distanceBetween(...q, ...corner) >= length && distanceBetween(...q, end.x, end.z) > 1,
  );
  return first > 0 && first < points.length - 1 ? points.slice(first) : null;
}

// Lægger den ene halvdel af svinget for enden af vejen.
function addHalfCurve(end, points, corner, otherStart) {
  const start = points[0];
  const curve = [];
  for (let i = 8; i > 0; i--) {
    const t = i / 16;
    curve.push(
      [0, 1].map((k) => (1 - t) ** 2 * start[k] + 2 * t * (1 - t) * corner[k] + t * t * otherStart[k]),
    );
  }
  const all = [...curve, ...points].map(([x, z]) => ({ x, z }));
  if (end.atEnd) {
    all.reverse();
  }
  const path = end.path;
  Object.assign(path, measureTrack(all));
  // Midt i svinget skal begge halvdele pege samme vej, så kanterne mødes præcist
  const seam = path.s[end.atEnd ? path.s.length - 1 : 0];
  const length = distanceBetween(...start, ...otherStart) || 1;
  const sign = end.atEnd ? 1 : -1;
  seam.tx = ((otherStart[0] - start[0]) / length) * sign;
  seam.tz = ((otherStart[1] - start[1]) / length) * sign;
  setBounds(path);
}

// Husker, hvilke veje der er rundet, så det kun sker igen, når en vej er bygget, flyttet eller revet ned.
let roundedStreetsKey = '';

// Samler gader, hvis ender mødes, og lader resten være.
function roundStreetCorners() {
  const roads = streets();
  const key = state.id + JSON.stringify(roads.map((road) => [road.t, road.pts]));
  if (key === roundedStreetsKey && roads.every((road) => road.s === road.roundedSamples)) {
    return;
  }
  roundedStreetsKey = key;
  for (const road of roads) {
    Object.assign(road, samplePiste(road.pts));
    setBounds(road);
  }
  const ends = roads.filter((road) => ROUNDED_PATHS.includes(road.t)).flatMap(pathEnds);
  const corners = [];
  for (const end of ends) {
    const partner = partnerEnd(end, ends, roads);
    if (partner && ends.indexOf(partner) > ends.indexOf(end) && partnerEnd(partner, ends, roads) === end) {
      corners.push([end, partner]);
    }
  }
  for (const [a, b] of corners) {
    const corner = cornerBetween(a, b);
    const length = Math.min(CORNER_LENGTH, a.path.len * 0.4, b.path.len * 0.4);
    const pointsA = trimmedFrom(a, corner, length);
    const pointsB = trimmedFrom(b, corner, length);
    if (pointsA && pointsB) {
      addHalfCurve(a, pointsA, corner, pointsB[0]);
      addHalfCurve(b, pointsB, corner, pointsA[0]);
    }
  }
  for (const road of roads) {
    road.roundedSamples = road.s;
  }
}

// Fortæller, om den vej, man er ved at tegne, bliver samlet med en anden, eller om den mangler et stykke.
function pathJoinHint(draft) {
  if (!ROUNDED_PATHS.includes(draft.t)) {
    return '';
  }
  const name = PATH_TYPES[draft.t].name.toLowerCase();
  const others = streets()
    .filter((road) => road !== draft.edit && road.t === draft.t)
    .flatMap((road) => [road.pts[0], road.pts[road.pts.length - 1]]);
  const ownEnds = [draft.pts[0], draft.pts[draft.pts.length - 1]];
  const gap = Math.min(...ownEnds.flatMap((p) => others.map((q) => distanceBetween(...p, ...q))), 1e9);
  if (gap < CORNER_REACH) {
    return `Bliver samlet med den anden ${name} i et sving`;
  }
  return gap < 13 && !ownEnds.every((p) => isInsideTrack(...p, streets().filter((road) => road !== draft.edit)))
    ? `Enden når ikke helt hen til den anden ${name}. Træk den tættere på, så bliver de samlet`
    : '';
}
