/*
  Gæstetyper, ture uden for løjperne, bøder, skipatrulje, laviner og lavinehegn.
  På en gæst: ty = type, sk = niveau 0-3, st = hvad gæsten laver, mood = humør, say = det gæsten siger, d = hvor langt nede, v = fart, bod = bøder
  På en lavine: art = slags, L = længste vej, w = bredde, d = hvor langt den er nået, slut = tid siden den stoppede
  state.fare = lavinefare 1-5, state.nys = ny sne, p.lav = lavinen på en løjpe, h = timer til den er ryddet
*/

// Livet uden for løjperne: gæstetyper, offpiste, skipatrulje og laviner
// De fire gæstetyper: almindelig, vågehals, bangebuks og rig.
const GUEST_TYPES = {
  alm: { n: 'Almindelig gæst', i: 'Holder sig til løjperne' },
  våge: { n: 'Vågehals', i: 'Elsker sorte løjper og kører gerne offpiste. Kendes på den røde rygsæk' },
  bange: { n: 'Bangebuks', i: 'Bliver på de letteste løjper. Har pude bag på bukserne' },
  rig: {
    n: 'Rig drengerøv',
    i: 'Bruger dobbelt så mange penge og er ligeglad med reglerne. Guldjakke og pelskrave',
  },
};

// Trækker lod om gæstens type og retter niveau og udstyr til.
function giveType(g) {
  const r = Math.random();
  g.ty = 'alm';
  if (g.xc) {
    return;
  }
  if (g.age < 13) {
    if (r < 0.3) {
      g.ty = 'bange';
      g.sk = Math.min(g.sk, 1);
    }
    return;
  }
  if (r < 0.15 && g.age < 52) {
    g.ty = 'våge';
    g.sk = Math.max(g.sk, Math.random() < 0.5 ? 3 : 2);
    g.gear = true;
  } else if (r < 0.29) {
    g.ty = 'bange';
    g.sk = Math.min(g.sk, 1);
  } else if (r < 0.38 && g.age > 17) {
    g.ty = 'rig';
    g.sk = clamp(g.sk, 1, 3);
    g.gear = true;
  }
}

// Om en løjpe er lukket af stævne, lavine eller tøvejr.
const isPisteClosed = (p) => p.ev || p.luk || p.tø;

// Ruter i det fri sne
// Træerne delt op i felter, så de nærmeste findes hurtigt.
let treeGrid = null;

// Den liste af træer, felterne er lavet ud fra.
let treeGridSource = null;

// Tæller træerne tæt på et punkt.
function treesNear(x, z, radius) {
  if (treeGridSource !== treeList) {
    treeGridSource = treeList;
    treeGrid = new Map();
    for (const t of treeList) {
      const cellKey = Math.floor(t.x / 6) + '_' + Math.floor(t.z / 6);
      if (!treeGrid.has(cellKey)) {
        treeGrid.set(cellKey, []);
      }
      treeGrid.get(cellKey).push(t);
    }
  }
  const cellX = Math.floor(x / 6);
  const cellZ = Math.floor(z / 6);
  let count = 0;
  for (let stepX = -1; stepX < 2; stepX++) {
    for (let stepZ = -1; stepZ < 2; stepZ++) {
      for (const t of treeGrid.get(cellX + stepX + '_' + (cellZ + stepZ)) || []) {
        if (t.on !== false && (t.x - x) ** 2 + (t.z - z) ** 2 < radius * radius) {
          count++;
        }
      }
    }
  }
  return count;
}

// Om et punkt er fri for løjper, veje, huse og lifte.
const isFreeGround = (x, z, m) =>
  !isInsideTrack(x, z, state.pistes, m) &&
  !isInsideTrack(x, z, state.paths, m) &&
  !state.b.some((b) => distanceBetween(b.x, b.z, x, z) < BUILDING_TYPES[b.t].r + m) &&
  !state.lifts.some((l) => {
    const u = clamp(((x - l.a[0]) * l.dx + (z - l.a[1]) * l.dz) / l.len);
    return distanceBetween(x, z, l.a[0] + l.dx * l.len * u, l.a[1] + l.dz * l.len * u) < l.w + m;
  });

// Prøver op til fem gange at finde en vej ned uden for løjperne.
function powderRoute(l) {
  for (let i = 0; i < 5; i++) {
    const r = tryPowderRoute(l);
    if (r) {
      return r;
    }
  }
  return null;
}

// Ét forsøg på en vej ned gennem sneen, der går uden om træer og huse.
function tryPowderRoute(lift) {
  let x = lift.b[0] + lift.dx * 7;
  let z = lift.b[1] + lift.dz * 7;
  let heading = downhillDirection(x, z) + randomRange(-1.2, 1.2);
  const pts = [[x, z]];
  let join = null;
  for (let i = 0; i < 120; i++) {
    const height = heightAt(x, z);
    if (height < 3.2) {
      break;
    }
    let bestScore = -1e9;
    let bestX;
    let bestZ;
    let bestHeading;
    const fallLine = downhillDirection(x, z);
    for (const e of [-1, -0.7, -0.45, -0.2, 0, 0.2, 0.45, 0.7, 1]) {
      const q = heading + e * 0.8;
      const nextX = x + Math.sin(q) * 3.2;
      const nextZ = z + Math.cos(q) * 3.2;
      if (Math.abs(nextX) > 218 || nextZ < -338 || nextZ > 95) {
        continue;
      }
      const drop = height - heightAt(nextX, nextZ);
      let directionScore =
        Math.min(drop, 2.4) * 1.3 -
        Math.abs(e) * 0.5 -
        treesNear(nextX, nextZ, 2) * 2.4 +
        Math.cos(q - fallLine) * 0.5 +
        Math.cos(q - Math.atan2(20 - nextX, 75 - nextZ)) * 0.9 -
        (drop < -0.15 ? 6 : 0);
      if (i < 20 && isInsideTrack(nextX, nextZ, state.pistes, 3)) {
        directionScore -= 4;
      }
      if (state.b.some((b) => distanceBetween(b.x, b.z, nextX, nextZ) < BUILDING_TYPES[b.t].r + 3)) {
        directionScore -= 12;
      }
      if (directionScore > bestScore) {
        bestScore = directionScore;
        bestX = nextX;
        bestZ = nextZ;
        bestHeading = q;
      }
    }
    if (bestScore < -8) {
      break;
    }
    x = bestX;
    z = bestZ;
    heading = bestHeading;
    pts.push([x, z]);
    if (i > 16) {
      const p = state.pistes.find((p) => !p.t && p.open && isInsideTrack(x, z, [p], -1));
      if (p) {
        let closest = 1e9;
        let joinDistance = 0;
        for (const q of p.s) {
          const e = distanceBetween(q.x, q.z, x, z);
          if (e < closest) {
            closest = e;
            joinDistance = q.d;
          }
        }
        if (joinDistance < p.len - 10) {
          join = { p, d: joinDistance };
          break;
        }
      }
    }
  }
  if (pts.length < 11 || (!join && heightAt(x, z) > 7)) {
    return null;
  }
  const result = samplePiste(pts);
  result.join = join;
  return result;
}

// De skispor, der ligger i den urørte sne.
let skiTracks = [];

// Farven på skisporene.
const skiTrackMaterial = new three.MeshLambertMaterial({
  color: 0xa9c3de,
  transparent: true,
  opacity: 0.62,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
});

// Laver sporet efter en gæst i den urørte sne. De ældste spor fjernes.
function makeSkiTrack(trail, guest) {
  const segments = Math.min(700, Math.ceil(trail.len / 0.45));
  const positions = new Float32Array((segments + 1) * 6);
  const normals = new Float32Array((segments + 1) * 6);
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const d = (i / segments) * trail.len;
    pointOnPiste(trail, d, curvePoint);
    const sway = Math.sin(d * guest.fq + guest.off) * guest.amp;
    const x = curvePoint.x - curvePoint.tz * sway;
    const z = curvePoint.z + curvePoint.tx * sway;
    for (const side of [0, 1]) {
      const offset = (side ? 1 : -1) * 0.3;
      const vertexX = x - curvePoint.tz * offset;
      const vertexZ = z + curvePoint.tx * offset;
      const slot = (i * 2 + side) * 3;
      positions[slot] = vertexX;
      positions[slot + 1] = heightAt(vertexX, vertexZ) + 0.07;
      positions[slot + 2] = vertexZ;
      normals[slot + 1] = 1;
    }
    if (i < segments) {
      const firstVertex = i * 2;
      indices.push(
        firstVertex,
        firstVertex + 1,
        firstVertex + 2,
        firstVertex + 1,
        firstVertex + 3,
        firstVertex + 2,
      );
    }
  }
  const geometry = new three.BufferGeometry();
  geometry.setAttribute('position', new three.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new three.BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.setDrawRange(0, 0);
  const mesh = new three.Mesh(geometry, skiTrackMaterial);
  mesh.renderOrder = 2;
  mesh.userData.n = segments;
  scene.add(mesh);
  skiTracks.push(mesh);
  if (skiTracks.length > 34) {
    removeFromScene(skiTracks.shift());
  }
  return mesh;
}

// Afgør, om en gæst kører uden for løjperne, og sender den af sted.
function startOffpiste(guest, lift) {
  if (
    guest.kl ||
    guest.staff ||
    guest.sk < 1 ||
    guest.age < 13 ||
    state.snow < 25 ||
    state.h < 8 ||
    state.h > 16.2 ||
    heightAt(...lift.b) < Math.max(13, currentSnowLine() + 30)
  ) {
    return false;
  }
  const chance = { våge: 0.48, rig: 0.34, alm: guest.sk === 3 ? 0.05 : 0.005, bange: 0 }[guest.ty] || 0;
  if (Math.random() > chance * (guest.bod ? 0.8 : 1)) {
    return false;
  }
  lift.pud = lift.pud || [];
  if (lift.pud.length < 5) {
    const trail = powderRoute(lift);
    lift.pud.push(trail);
  }
  const routes = lift.pud.filter(Boolean);
  const trail = routes[randomRange(routes.length) | 0];
  if (!trail) {
    return false;
  }
  if (trail.join && (!state.pistes.includes(trail.join.p) || isPisteClosed(trail.join.p))) {
    return false;
  }
  guest.st = 'pud';
  guest.pud = trail;
  guest.piste = null;
  guest.lift = null;
  guest.d = 0;
  guest.v = 4;
  guest.amp = randomRange(0.7, 1.9);
  guest.fq = randomRange(0.3, 0.48);
  guest.off = 0;
  guest.ud = 0;
  guest.x0 = guest.x;
  guest.z0 = guest.z;
  guest.spm = makeSkiTrack(trail, guest);
  guest.say =
    guest.ty === 'rig'
      ? 'Regler er for de andre'
      : ['Urørt pudder!', 'Kom nu, det er jo det hele værd'][randomRange(2) | 0];
  return true;
}

// Kører gæsten ned i den urørte sne med risiko for lavine, fald og bøde.
function stepOffpiste(guest, dt) {
  const trail = guest.pud;
  const sample =
    trail.s[Math.min(trail.s.length - 1, Math.round((guest.d / trail.len) * (trail.s.length - 1)))];
  const slope = Math.max(0, sample.sl);
  guest.v = lerp(guest.v, clamp(6.5 + guest.sk * 1.9 + slope * 9, 6, 21), clamp(dt));
  guest.d += guest.v * dt;
  pointOnPiste(trail, Math.min(guest.d, trail.len), curvePoint);
  const a = guest.d * guest.fq + guest.off;
  const sway = Math.sin(a) * guest.amp;
  const blendIn = clamp(guest.d / 9);
  const swaySlope = Math.cos(a) * guest.amp * guest.fq;
  guest.x = lerp(guest.x0, curvePoint.x - curvePoint.tz * sway, blendIn);
  guest.z = lerp(guest.z0, curvePoint.z + curvePoint.tx * sway, blendIn);
  guest.y = heightAt(guest.x, guest.z) + 0.04;
  guest.yaw = Math.atan2(
    curvePoint.tx - curvePoint.tz * swaySlope,
    curvePoint.tz + curvePoint.tx * swaySlope,
  );
  guest.lean = -Math.sin(a) * 0.5;
  if (guest.spm) {
    guest.spm.geometry.setDrawRange(0, Math.floor(clamp(guest.d / trail.len) * guest.spm.userData.n) * 6);
  }
  if (
    !guest.ud &&
    slope > 0.42 &&
    guest.d > 12 &&
    Math.random() < dt * 0.032 * (state.fare || 1) * avalancheRiskFactor()
  ) {
    guest.ud = 1;
    state.c.lavm++;
    guest.say = 'Hvad var det for en lyd?!';
    startAvalanche({
      x: guest.x - curvePoint.tz * 3,
      z: guest.z + curvePoint.tx * 3,
      L: randomRange(17, 27),
      w: randomRange(3, 4.2),
      art: 'gæst',
    });
  }
  if (Math.random() < dt * (guest.ty === 'rig' ? 0.012 : 0.004)) {
    const injuryRoll = Math.random();
    guest.st = 'down';
    guest.t = 0;
    guest.help = null;
    guest.fall = 0;
    guest.piste = null;
    guest.sev = injuryRoll < 0.18 ? 3 : injuryRoll < 0.5 ? 2 : 1;
    setTimeout(() => announceSevereAccident(guest), 0);
    state.acc.n[guest.sev - 1]++;
    guest.say = 'Av! Der lå en sten under sneen';
    return;
  }
  if (guest.d >= trail.len - 0.5) {
    state.c.pud++;
    guest.mood = clamp(guest.mood + 13, 0, 100);
    guest.en -= 8 + trail.len * 0.03;
    const patrolFree = state.staff.pat - movers.filter((mover) => mover.k === 'pat').length;
    if (patrolFree > 0 && Math.random() < (guest.ud ? 1 : 0.45)) {
      guest.st = 'stop';
      guest.t = 0;
      const b = state.b
        .filter((b) => b.t === 'redning')
        .sort(
          (a, b) => distanceBetween(a.x, a.z, guest.x, guest.z) - distanceBetween(b.x, b.z, guest.x, guest.z),
        )[0];
      const home = b ? [b.x + Math.sin(b.r) * 7, b.z + Math.cos(b.r) * 7] : [8, 88];
      movers.push({
        k: 'pat',
        st: b,
        x: home[0],
        z: home[1],
        home: home,
        to: guest,
        mesh: createSnowmobileMesh(0x1c6fd0),
        t: 0,
        v: 21,
      });
      guest.say = 'Øv, skipatruljen!';
    } else {
      continueAfterOffpiste(guest);
    }
  }
}

// Sender gæsten ind på en løjpe eller videre efter turen uden for løjperne.
function continueAfterOffpiste(g) {
  const j = g.pud?.join;
  g.pud = null;
  g.spm = null;
  if (j && state.pistes.includes(j.p) && !isPisteClosed(j.p) && state.h < 17) {
    enterRun(g, j.p, j.d, false);
  } else {
    decideNextActivity(g);
  }
}

// Første gang en bøde, anden gang ryger liftkortet
// Bøden for at køre uden for løjperne.
const FINE_AMOUNT = 1500;

// Giver en bøde. Anden gang mister gæsten liftkortet og tager hjem.
function giveFine(g) {
  g.bod = (g.bod || 0) + 1;
  if (g.bod < 2) {
    earn('Bøder', FINE_AMOUNT);
    g.spent += FINE_AMOUNT;
    state.c.bod++;
    state.bod = (state.bod || 0) + 1;
    g.mood = clamp(g.mood - (g.ty === 'rig' ? 3 : 12), 0, 100);
    g.say = g.ty === 'rig' ? '1.500 kr? Behold resten!' : '1.500 kr i bøde. Næste gang mister jeg liftkortet';
    continueAfterOffpiste(g);
  } else {
    state.c.kort++;
    state.kort = (state.kort || 0) + 1;
    g.say = 'De tog mit liftkort!';
    g.stay = 0;
    g.pud = null;
    g.piste = null;
    leaveResort(g);
  }
}

// Laviner
// Navnene på de fem trin af lavinefare.
const DANGER_NAMES = ['', 'Lille', 'Moderat', 'Betydelig', 'Stor', 'Meget stor'];

// Farverne til de fem trin af lavinefare.
const DANGER_COLORS = ['', '#1f8f4d', '#c9b400', '#e8791c', '#d3222c', '#23272d'];

// Hvor meget lavineteknikerne sænker risikoen.
const avalancheRiskFactor = () => (state.staff.lav ? 1 - 0.75 * staffCoverage('lav') : 1);

// Sætter dagens lavinefare efter ny sne, blæst og sol.
function updateAvalancheDanger(currentPhase) {
  if (isSummerNow()) {
    state.nys = 0;
    state.fare = 1;
    state.bod = state.kort = 0;
    avalancheQueue = [];
    return;
  }
  state.nys = isSnowing() ? (state.nys || 0) * 0.65 + randomRange(15, 32) : (state.nys || 0) * 0.48;
  state.fare = clamp(
    Math.round(
      1 + state.nys / 11 + (isWindy() ? 1 : 0) + (currentPhase.melt > 5 && state.wx === 'sol' ? 1 : 0),
    ),
    1,
    5,
  );
  state.bod = state.kort = 0;
  if (isSnowing()) {
    skiTracks.forEach(removeFromScene);
    skiTracks = [];
    for (const guest of guests) {
      guest.spm = null;
    }
  }
  for (const lift of state.lifts) {
    lift.pud = null;
  }
  avalancheDebris = avalancheDebris.filter((debris) => debris.day > state.day - 2);
  debrisDirty = true;
}

// Er der en stejl side oven over løjpen, som en stor lavine kan løsne sig fra?
// Finder et stejlt sted oven over løjpen, hvor en lavine kan løsne sig.
function avalancheStart(piste) {
  const stateKey = piste.len.toFixed(1) + piste.s[0].x.toFixed(1) + piste.w;
  if (piste.risK === stateKey) {
    return piste.ris;
  }
  piste.risK = stateKey;
  piste.ris = null;
  if (piste.t) {
    return null;
  }
  let steepest = resort.H < 40 ? 0.42 : 0.56;
  for (let i = 6; i < piste.s.length - 6; i += 5) {
    let { x, z } = piste.s[i];
    const y = heightAt(x, z);
    for (let steps = 0; steps < 17; steps++) {
      const heading = downhillDirection(x, z);
      x -= Math.sin(heading) * 3;
      z -= Math.cos(heading) * 3;
      if (!isInsideWorld(x, z)) {
        break;
      }
      const slope = slopeAt(x, z);
      if (
        steps > 3 &&
        slope > steepest &&
        heightAt(x, z) - y > 8 &&
        !isInsideTrack(x, z, state.pistes, 4) &&
        !state.lifts.some((lift) => distanceBetween(x, z, ...lift.b) < 16)
      ) {
        steepest = slope;
        piste.ris = { x, z, d: piste.s[i].d };
      }
    }
  }
  return piste.ris;
}

// Følger bjerget nedad fra et punkt og giver lavinens vej.
function avalanchePath(x, z, L) {
  let a = downhillDirection(x, z);
  const pts = [[x, z]];
  for (let d = 0; d < L; d += 2.5) {
    const f = downhillDirection(x, z);
    let e = f - a;
    while (e > Math.PI) {
      e -= 2 * Math.PI;
    }
    while (e < -Math.PI) {
      e += 2 * Math.PI;
    }
    a += e * 0.55;
    const nx = x + Math.sin(a) * 2.5;
    const nz = z + Math.cos(a) * 2.5;
    if (
      !isInBuildArea([nx, nz]) ||
      nz > 90 ||
      heightAt(nx, nz) > heightAt(x, z) + 0.4 ||
      heightAt(nx, nz) < 1.5
    ) {
      break;
    }
    x = nx;
    z = nz;
    pts.push([x, z]);
  }
  return pts;
}

// De laviner, der er på vej ned.
let avalanches = [];

// Sne, der er blevet liggende efter laviner.
let avalancheDebris = [];

// Dagens planlagte laviner med tidspunkt og slags.
let avalancheQueue = [];

// Den dag, lavinerne sidst blev planlagt for.
let avalancheDayKey = '';

// Fortæller, at de liggende sneblokke skal tegnes om.
let debrisDirty = true;

// Sætter en lavine i gang, hvis der er plads til den.
function startAvalanche(options) {
  if (isSummerNow()) {
    return null;
  }
  let points = avalanchePath(options.x, options.z, options.L);
  if (options.art !== 'stor') {
    let n = points.findIndex(
      (q, i) => i > 1 && !isFreeGround(q[0], q[1], options.w * 0.5 + (options.art === 'vild' ? 7 : 1.5)),
    );
    if (n > 0) {
      points = points.slice(0, n);
    }
    if (options.art === 'vild' && !options.stor) {
      n = points.findIndex((q, i) => i > 9 && treesNear(q[0], q[1], 4) > 1);
      if (n > 0) {
        points = points.slice(0, n + 3);
      }
    }
    if (options.art === 'vild' && points.length < 12) {
      return null;
    }
  } else {
    let reachedPiste = false;
    let n = points.length;
    for (let i = 0; i < points.length; i++) {
      const q = isInsideTrack(points[i][0], points[i][1], [options.p], 0);
      if (q) {
        reachedPiste = true;
      } else if (reachedPiste) {
        n = Math.min(points.length, i + 3);
        break;
      }
    }
    if (!reachedPiste) {
      return null;
    }
    points = points.slice(0, n);
  }
  if (options.prøv) {
    return points;
  }
  if (points.length < 4) {
    return null;
  }
  const track = samplePiste(points);
  const avalanche = {
    ...options,
    s: track.s,
    len: track.len,
    t: 0,
    d: 0,
    v: 2,
    slut: 0,
    id: randomRange(1e4) | 0,
  };
  avalanche.m = makeAvalancheTrack(avalanche);
  avalanches.push(avalanche);
  const viewDistance = distanceBetween(options.x, options.z, cameraView.x, cameraView.z);
  if (playing && speed < 5 && viewDistance < 230) {
    Lyd.fx(
      'lavine',
      (options.art === 'stor' || options.stor ? 1 : options.art === 'vild' ? 0.55 : 0.35) *
        clamp(1.15 - viewDistance / 230, 0.1, 1),
    );
  }
  return avalanche;
}

// Overfladen på lavinens bane.
const avalancheMaterial = new three.MeshLambertMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});

// Laver den brede bane af sne, lavinen efterlader.
function makeAvalancheTrack(avalanche) {
  const rowCount = Math.max(6, Math.ceil(avalanche.len / 1.5));
  const columns = 5;
  const positions = [];
  const colors = [];
  const indices = [];
  for (let i = 0; i <= rowCount; i++) {
    const progress = i / rowCount;
    pointOnPiste(avalanche, progress * avalanche.len, curvePoint);
    const width =
      avalanche.w *
      (0.55 + 0.45 * Math.min(1, progress * 2.5)) *
      (1 + (hash(i, avalanche.id, 1) - 0.5) * 0.18);
    for (let j = 0; j < columns; j++) {
      const offset = (j / (columns - 1) - 0.5) * width;
      const x = curvePoint.x - curvePoint.tz * offset;
      const z = curvePoint.z + curvePoint.tx * offset;
      const isEdge = j === 0 || j === columns - 1;
      positions.push(x, heightAt(x, z) + 0.12 + (isEdge ? 0 : progress * 0.35 * hash(i, j, avalanche.id)), z);
      const shade = 0.8 + 0.2 * hash(i * 3, j, avalanche.id);
      const brightness = i < 1 ? 0.42 : shade;
      colors.push(brightness * 0.74, brightness * 0.85, brightness * 0.98, isEdge ? 0 : 0.95);
      if (i < rowCount && j < columns - 1) {
        const firstVertex = i * columns + j;
        indices.push(
          firstVertex,
          firstVertex + columns,
          firstVertex + 1,
          firstVertex + 1,
          firstVertex + columns,
          firstVertex + columns + 1,
        );
      }
    }
  }
  const geometry = new three.BufferGeometry();
  geometry.setAttribute('position', new three.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new three.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.setDrawRange(0, 0);
  const mesh = new three.Mesh(geometry, avalancheMaterial);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  mesh.userData.n = rowCount;
  mesh.userData.w = columns;
  scene.add(mesh);
  return mesh;
}

// Det højeste antal snefnug i lavinernes skyer.
const MAX_SNOW_PUFFS = 900;

// Sneskyerne i lavinerne.
const snowPuffMesh = new three.InstancedMesh(
  new three.IcosahedronGeometry(1, 1),
  new three.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 }),
  MAX_SNOW_PUFFS,
);

// Det højeste antal sneblokke, der kan ligge på bjerget.
const MAX_SNOW_BLOCKS = 1000;

// Sneblokkene, der ligger tilbage efter laviner.
const snowBlockMesh = new three.InstancedMesh(
  new three.DodecahedronGeometry(1, 0),
  new three.MeshLambertMaterial({ color: 0xf3f8fd }),
  MAX_SNOW_BLOCKS,
);

for (const m of [snowPuffMesh, snowBlockMesh]) {
  m.count = 0;
  m.frustumCulled = false;
  m.castShadow = true;
  scene.add(m);
}

snowBlockMesh.receiveShadow = true;

// Naturlige laviner i de vilde sider, hvor der hverken er løjper, lifte eller huse
// Starter en lavine et øde sted, helst dér hvor man kigger.
function startWildAvalanche() {
  const thr = resort.H < 40 ? 0.36 : 0.5;
  let b = null;
  let bs = 1e9;
  for (let i = 0; i < 90; i++) {
    const x = randomRange(worldLeft + 28, -worldLeft - 28);
    const z = randomRange(worldBack + 28, 30);
    if (
      heightAt(x, z) < resort.H * 0.22 ||
      slopeAt(x, z) < thr ||
      !isFreeGround(x, z, 16) ||
      treesNear(x, z, 5.5)
    ) {
      continue;
    }
    const d = Math.abs(distanceBetween(x, z, cameraView.x, cameraView.z) - 90) + randomRange(160);
    if (d < bs) {
      bs = d;
      b = [x, z];
    }
  }
  return (
    b && startAvalanche({ x: b[0], z: b[1], L: randomRange(38, 95), w: randomRange(6, 12), art: 'vild' })
  );
}

// Kæmpelaviner på de øde sider: finder den længste frie bane blandt mange steder
// Finder den længste frie bjergside og sender en kæmpelavine ned.
function startGiantAvalanche() {
  const minSlope = resort.H < 40 ? 0.3 : 0.42;
  let best = null;
  let longest = 0;
  for (let i = 0, tried = 0; i < 500 && tried < 26; i++) {
    const x = randomRange(worldLeft + 35, -worldLeft - 35);
    const z = randomRange(worldBack + 30, 0);
    if (heightAt(x, z) < resort.H * 0.3 || slopeAt(x, z) < minSlope || !isFreeGround(x, z, 18)) {
      continue;
    }
    tried++;
    const candidate = { x, z, L: randomRange(130, 210), w: randomRange(16, 25), art: 'vild', stor: true };
    const q = startAvalanche({ ...candidate, prøv: true });
    if (q && q.length > longest) {
      longest = q.length;
      best = candidate;
    }
  }
  if (!best) {
    return null;
  }
  const avalanche = startAvalanche(best);
  if (avalanche && playing && !race?.mode && !tool && speed < 5) {
    toast('Kæmpelavine på en øde fjeldside. Ingen er i fare', '', [
      'Se',
      () => {
        const q = avalanche.s[avalanche.s.length >> 1];
        cameraView.x = q.x;
        cameraView.z = q.z;
        cameraView.dist = clamp(avalanche.len * 1.3, 120, 330);
      },
    ]);
  }
  return avalanche;
}

// Planlægger dagens laviner ud fra faren og sprængningerne om morgenen.
function planAvalanches() {
  avalancheDayKey = state.slot + state.day;
  avalancheQueue = [];
  if (isSummerNow()) {
    return;
  }
  const danger = state.fare || (state.fare = 2);
  const wildCount = [0, 4, 6, 9, 13, 17][danger];
  for (let i = 0; i < wildCount; i++) {
    avalancheQueue.push({ h: randomRange(5.5, 23), art: 'vild' });
  }
  for (let i = 0, giantCount = [0, 1, 2, 3, 4, 6][danger]; i < giantCount; i++) {
    avalancheQueue.push({ h: randomRange(7, 18.5), art: 'kæmpe' });
  }
  const riskyPistes = state.pistes.filter(
    (piste) =>
      avalancheStart(piste) &&
      !piste.up.hegn &&
      !piste.luk &&
      !state.ev.some((event) => event.v === piste.name && !event.done && event.day - state.day < 2),
  );
  for (const piste of riskyPistes.sort(() => Math.random() - 0.5)) {
    if (
      avalancheQueue.filter((q) => q.art === 'stor').length < [0, 1, 1, 2, 3, 4][danger] &&
      Math.random() < [0, 0.05, 0.12, 0.26, 0.48, 0.75][danger] * avalancheRiskFactor()
    ) {
      avalancheQueue.push({ h: randomRange(5.6, 7.5), art: 'stor', p: piste });
    }
  }
  if (state.staff.lav && danger > 1) {
    riskyPistes
      .slice(0, Math.min(4, state.staff.lav * 2))
      .forEach((piste, i) =>
        avalancheQueue.push({ h: 7.05 + i * 0.2 + randomRange(0.08), art: 'spræng', p: piste }),
      );
  }
  avalancheQueue = avalancheQueue.filter((q) => q.h > state.h);
}

// Starter planlagte laviner, flytter dem og rydder lukkede løjper.
function stepAvalanches(dt, speedFactor) {
  if (avalancheDayKey !== state.slot + state.day) {
    planAvalanches();
  }
  for (const entry of avalancheQueue.filter((entry) => entry.h <= state.h)) {
    avalancheQueue.splice(avalancheQueue.indexOf(entry), 1);
    if (entry.art === 'kæmpe') {
      startGiantAvalanche();
    } else if (entry.art === 'vild') {
      startWildAvalanche();
    } else if (state.pistes.includes(entry.p) && entry.p.ris) {
      const startPoint = entry.p.ris;
      if (entry.art === 'stor') {
        startAvalanche({
          x: startPoint.x,
          z: startPoint.z,
          L: 210,
          w: randomRange(13, 19),
          art: 'stor',
          p: entry.p,
        });
      } else {
        if (playing && speed < 5) {
          Lyd.fx('bom', 0.6);
        }
        blastFlash = { x: startPoint.x, z: startPoint.z, t: 1 };
        startAvalanche({ x: startPoint.x, z: startPoint.z, L: randomRange(16, 24), w: 5, art: 'spræng' });
      }
    }
  }
  for (const avalanche of avalanches) {
    if (!avalanche.slut) {
      avalanche.v = Math.min(
        avalanche.art === 'stor' || avalanche.stor ? 25 : avalanche.art === 'vild' ? 21 : 14,
        avalanche.v + dt * 13,
      );
      avalanche.d += avalanche.v * dt;
      if (avalanche.d >= avalanche.len) {
        avalanche.d = avalanche.len;
        avalanche.slut = 0.001;
        if (avalanche.art === 'stor') {
          buryPiste(avalanche);
        }
      }
    } else {
      avalanche.slut += dt;
      if (avalanche.slut > 3.5 && !avalanche.lagt) {
        avalanche.lagt = true;
        avalancheDebris.push({
          day: state.day,
          s: avalanche.s,
          len: avalanche.len,
          w: avalanche.w,
          id: avalanche.id,
          m: avalanche.m,
          n: avalanche.art === 'stor' ? 0 : avalanche.stor ? 110 : avalanche.art === 'vild' ? 46 : 16,
        });
        while (avalancheDebris.length > 26) {
          removeFromScene(avalancheDebris.shift().m);
        }
        debrisDirty = true;
      }
    }
  }
  avalanches = avalanches.filter((avalanche) => avalanche.slut <= 3.5);
  for (const piste of state.pistes) {
    if (piste.lav) {
      if (state.h > 6 && state.h < 22) {
        piste.lav.h -=
          (dt / 16) *
          speedFactor *
          (0.3 +
            (groomingDrivers() ? 0.45 * staffCoverage('prep') : 0) +
            (state.staff.lav ? 0.45 * staffCoverage('lav') : 0));
        debrisTimer -= dt;
        if (debrisTimer < 0) {
          debrisTimer = 1.5;
          debrisDirty = true;
        }
      }
      if (piste.lav.h <= 0) {
        reopenPiste(piste);
        toast(piste.name + ' er ryddet og åben igen');
      }
    }
  }
  if ((fenceTimer -= dt) < 0) {
    fenceTimer = 0.7;
    syncFences();
  }
}

// Tæller ned til næste gang, sneen på en løjpe tegnes mindre.
let debrisTimer = 0;

// Tæller ned til næste tjek af lavinehegnene.
let fenceTimer = 0;

// Røgen fra den seneste sprængning.
let blastFlash = null;

// Åbner en løjpe igen, når lavinen er ryddet.
function reopenPiste(p) {
  p.lav = null;
  p.luk = false;
  p.q = Math.max(p.q, 65);
  debrisDirty = true;
  planDay();
}

// Lukker den løjpe, en stor lavine har ramt, og giver besked.
function buryPiste(avalanche) {
  const piste = avalanche.p;
  if (!state.pistes.includes(piste)) {
    return;
  }
  let closest = 1e9;
  let hitDistance = 0;
  for (const sample of piste.s) {
    for (let i = 0; i < avalanche.s.length; i += 2) {
      const gap = distanceBetween(sample.x, sample.z, avalanche.s[i].x, avalanche.s[i].z);
      if (gap < closest) {
        closest = gap;
        hitDistance = sample.d;
      }
    }
  }
  const clearHours = state.fare > 4 ? 5 : 3.5;
  piste.lav = { d: hitDistance, h: clearHours, h0: clearHours };
  piste.luk = true;
  state.c.lav++;
  debrisDirty = true;
  planDay();
  toast(`Lavine! ${piste.name} er lukket, til den er ryddet. Ingen er kommet til skade`, 'bad', [
    'Se',
    () => {
      pointOnPiste(piste, hitDistance, curvePoint);
      cameraView.x = curvePoint.x;
      cameraView.z = curvePoint.z;
      cameraView.dist = 95;
      tappedObjects = [];
      openSheet('obj', piste);
    },
  ]);
}

// Hvor mange timer der går, før løjpen er ryddet.
const clearingHours = (p) =>
  Math.max(
    0.5,
    p.lav.h /
      (0.3 +
        (groomingDrivers() ? 0.45 * staffCoverage('prep') : 0) +
        (state.staff.lav ? 0.45 * staffCoverage('lav') : 0)),
  );

// Hegn oven over løjpen
// De lavinehegn, der står på bjerget.
let fences = [];

// Bygger lavinehegn på det farlige sted oven over løjpen.
function makeFenceMesh(piste) {
  const builder = new ModelBuilder();
  const zone = piste.ris || avalancheStart(piste);
  if (!zone) {
    return null;
  }
  const heading = downhillDirection(zone.x, zone.z);
  const fx = Math.sin(heading);
  const fz = Math.cos(heading);
  for (let row = 0; row < 4; row++) {
    for (let column = -3; column < 4; column++) {
      const forward = row * 6.5 - 1 + (column % 2) * 0.4;
      const x = zone.x + fx * forward - fz * column * 3.1;
      const z = zone.z + fz * forward + fx * column * 3.1;
      if (isInsideTrack(x, z, state.pistes, 2.5)) {
        continue;
      }
      const y = heightAt(x, z);
      for (const side of [-1, 1]) {
        const postX = x - fz * side * 1.35;
        const postZ = z + fx * side * 1.35;
        const postY = heightAt(postX, postZ);
        builder.beam(
          vector3(postX, postY - 0.4, postZ),
          vector3(postX - fx * 0.7, postY + 2.7, postZ - fz * 0.7),
          0.1,
          0x59626b,
        );
        builder.beam(
          vector3(postX + fx * 1.9, heightAt(postX + fx * 1.9, postZ + fz * 1.9) - 0.2, postZ + fz * 1.9),
          vector3(postX - fx * 0.4, postY + 1.9, postZ - fz * 0.4),
          0.08,
          0x59626b,
        );
      }
      for (let plank = 0; plank < 5; plank++) {
        const plankHeight = 0.45 + plank * 0.52;
        const lean = -plankHeight * 0.26;
        builder.beam(
          vector3(x - fz * -1.5 + fx * lean, y + plankHeight, z + fx * -1.5 + fz * lean),
          vector3(x - fz * 1.5 + fx * lean, y + plankHeight, z + fx * 1.5 + fz * lean),
          0.075,
          plank % 2 ? 0x8b5a34 : 0x7a4a2b,
        );
      }
    }
  }
  if (!builder.p.length) {
    return null;
  }
  const mesh = new three.Mesh(builder.geo(), modelMaterial);
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}

// Sætter hegn op ved løjper, der har købt dem, og fjerner resten.
function syncFences() {
  const vil = state.pistes
    .filter((p) => p.up.hegn)
    .map((p) => {
      avalancheStart(p);
      return { p, k: p.risK + state.pistes.length };
    });
  fences = fences.filter((h) => {
    if (vil.some((v) => v.p === h.p && v.k === h.k)) {
      return true;
    }
    removeFromScene(h.m);
    return false;
  });
  for (const v of vil) {
    if (!fences.some((h) => h.p === v.p)) {
      fences.push({ ...v, m: makeFenceMesh(v.p) });
    }
  }
}

// Hjælpefigur, der bruges til at placere hver klump sne.
const avalancheDummy = new three.Object3D();

// Tegner laviner, sprængninger og sneblokke.
function drawAvalanches(dt) {
  let puffCount = 0;
  for (const avalanche of avalanches) {
    const pieceCount = avalanche.stor
      ? 430
      : avalanche.art === 'stor'
        ? 330
        : avalanche.art === 'vild'
          ? 170
          : 60;
    const tailLength = avalanche.stor
      ? 56
      : avalanche.art === 'stor'
        ? 42
        : avalanche.art === 'vild'
          ? 26
          : 10;
    const fadeOut = clamp(avalanche.slut / 3.5);
    avalanche.m.geometry.setDrawRange(
      0,
      Math.floor(clamp((avalanche.d - 1) / avalanche.len) * avalanche.m.userData.n) *
        (avalanche.m.userData.w - 1) *
        6,
    );
    for (let k = 0; k < pieceCount && puffCount < MAX_SNOW_PUFFS; k++) {
      const u = k / pieceCount;
      const puffDistance = avalanche.d - u * tailLength * (1 - fadeOut * 0.5);
      if (puffDistance < 0) {
        continue;
      }
      pointOnPiste(avalanche, Math.min(puffDistance, avalanche.len), curvePoint);
      const a = hash(k, avalanche.id, 1);
      const b = hash(k, avalanche.id, 2);
      const c = hash(k, avalanche.id, 3);
      const e = (a - 0.5) * avalanche.w * (0.9 + u * 0.6);
      const r =
        (avalanche.w > 12 ? 12 + (avalanche.w - 12) * 0.22 : avalanche.w) *
        (0.045 + 0.105 * c) *
        (0.55 + u * 1.3) *
        (1 + fadeOut * 0.7) *
        (1 - fadeOut * fadeOut);
      if (r < 0.03) {
        continue;
      }
      const x = curvePoint.x - curvePoint.tz * e;
      const z = curvePoint.z + curvePoint.tx * e;
      avalancheDummy.position.set(
        x,
        heightAt(x, z) +
          r * 0.5 +
          b * avalanche.w * (0.08 + u * 0.42) * (1 + fadeOut * 0.5) +
          Math.sin(animationTime * 5 + k) * 0.15,
        z,
      );
      avalancheDummy.rotation.set(a * 6, b * 6 + animationTime, 0);
      avalancheDummy.scale.set(r, r * 0.85, r);
      avalancheDummy.updateMatrix();
      snowPuffMesh.setMatrixAt(puffCount++, avalancheDummy.matrix);
    }
  }
  if (blastFlash) {
    blastFlash.t -= dt * 1.6;
    if (blastFlash.t <= 0) {
      blastFlash = null;
    } else {
      for (let k = 0; k < 14 && puffCount < MAX_SNOW_PUFFS; k++) {
        const u = 1 - blastFlash.t;
        const r = (0.5 + hash(k, 1, 1)) * (1 + u * 2.5) * blastFlash.t;
        avalancheDummy.position.set(
          blastFlash.x + (hash(k, 2, 1) - 0.5) * 7 * u,
          heightAt(blastFlash.x, blastFlash.z) + 1 + hash(k, 3, 1) * 8 * u,
          blastFlash.z + (hash(k, 4, 1) - 0.5) * 7 * u,
        );
        avalancheDummy.rotation.set(0, k, 0);
        avalancheDummy.scale.setScalar(r);
        avalancheDummy.updateMatrix();
        snowPuffMesh.setMatrixAt(puffCount++, avalancheDummy.matrix);
      }
    }
  }
  snowPuffMesh.count = puffCount;
  snowPuffMesh.visible = puffCount > 0;
  if (puffCount) {
    snowPuffMesh.instanceMatrix.needsUpdate = true;
  }
  if (debrisDirty) {
    debrisDirty = false;
    let blockCount = 0;
    const placeBlock = (x, z, r, a, b) => {
      if (blockCount >= MAX_SNOW_BLOCKS) {
        return;
      }
      avalancheDummy.position.set(x, heightAt(x, z) + r * 0.25, z);
      avalancheDummy.rotation.set(a * 6, b * 6, a * 3);
      avalancheDummy.scale.set(r, r * 0.75, r * 0.9);
      avalancheDummy.updateMatrix();
      snowBlockMesh.setMatrixAt(blockCount++, avalancheDummy.matrix);
    };
    for (const p of state.pistes) {
      if (p.lav) {
        const shrink = 0.35 + 0.65 * clamp(p.lav.h / p.lav.h0);
        const pieceCount = Math.round(95 * clamp(p.lav.h / p.lav.h0 + 0.1));
        for (let k = 0; k < pieceCount; k++) {
          const a = hash(k, p.lav.d | 0, 1);
          const b = hash(k, p.lav.d | 0, 2);
          const c = hash(k, p.lav.d | 0, 3);
          pointOnPiste(p, clamp(p.lav.d + (a - 0.5) * 17, 1, p.len - 1), curvePoint);
          const e = (b - 0.5) * (p.w + 2);
          placeBlock(
            curvePoint.x - curvePoint.tz * e,
            curvePoint.z + curvePoint.tx * e,
            (0.35 + c * 1.15) * shrink,
            a,
            b,
          );
        }
      }
    }
    for (const r of avalancheDebris) {
      for (let k = 0; k < r.n; k++) {
        const a = hash(k, r.id, 4);
        const b = hash(k, r.id, 5);
        const c = hash(k, r.id, 6);
        pointOnPiste(r, r.len * (1 - a * a * 0.35), curvePoint);
        const e = (b - 0.5) * r.w * 0.9;
        placeBlock(
          curvePoint.x - curvePoint.tz * e,
          curvePoint.z + curvePoint.tx * e,
          r.w * (0.035 + 0.075 * c),
          a,
          b,
        );
      }
    }
    snowBlockMesh.count = blockCount;
    snowBlockMesh.visible = blockCount > 0;
    snowBlockMesh.instanceMatrix.needsUpdate = true;
  }
}

// Fjerner alle laviner, skispor og hegn, når et spil skiftes ud.
function clearMountain() {
  avalanches.forEach((A) => removeFromScene(A.m));
  avalancheDebris.forEach((r) => removeFromScene(r.m));
  skiTracks.forEach(removeFromScene);
  fences.forEach((h) => removeFromScene(h.m));
  avalanches = [];
  avalancheDebris = [];
  skiTracks = [];
  fences = [];
  avalancheQueue = [];
  avalancheDayKey = '';
  blastFlash = null;
  debrisDirty = true;
}

// Kendetegn på typerne: rygsæk, pude og pelskrave
// Vågehalsens røde rygsæk.
const backpackGeometry = buildGeometry((b) => {
  b.rb(0.5, 0.64, 0.28, 0, 0.02, -0.43, 0xe8371c, 0.1);
  b.rb(0.36, 0.24, 0.12, 0, -0.08, -0.59, 0x8f1a10, 0.05);
  b.box(0.52, 0.06, 0.3, 0, 0.18, -0.43, 0x23272d);
});

// Bangebuksens pude bag på bukserne.
const cushionGeometry = buildGeometry((b) => {
  b.rb(0.64, 0.42, 0.26, 0, -0.48, -0.34, 0xffffff, 0.12);
  for (const x of [-0.2, 0, 0.2]) {
    b.box(0.07, 0.43, 0.27, x, -0.7, -0.34, 0xe05592);
  }
});

// Den rige gæsts pelskrave.
const furCollarGeometry = buildGeometry((b) => {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283;
    b.at(
      new three.SphereGeometry(0.13, 7, 5),
      i % 2 ? 0xf4ead9 : 0xe2d2b8,
      Math.cos(a) * 0.24,
      0.36,
      Math.sin(a) * 0.22,
    );
  }
});
