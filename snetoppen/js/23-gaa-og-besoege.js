/*
  Hvordan gæsterne går uden om husene, besøger steder og bruger aftenen.
  På en gæst er way vejen, der mangler, tx og tz næste punkt, fx og fz målet, og then det, der sker ved ankomsten.
  hun er sult, wc er trang til toilet, en er kræfter, og mood er humør. De går cirka fra 0 til 100.
*/

// Husene er i vejen: gæsterne går udenom i stedet for igennem. Hver model bliver til et aftryk i gulvhøjde
// Gemte aftryk af husene, så hver slags hus kun bliver målt én gang.
const FOOTPRINTS = {};

// Steder, gæsterne gerne må gå ind over, fx p-pladsen og bålpladsen.
const WALK_THROUGH_BUILDINGS = new Set([
  'parkering',
  'baal',
  'snemand',
  'traeer',
  'sø',
  'udsigt',
  'hop1',
  'hop2',
]);

// De felter på jorden, som husene fylder.
let blockedCells = new Set();

// Husenes placering sidst, så felterne kun regnes ud igen, når noget er ændret.
let blockedCellsKey = '';

// Finder ud af, hvor husets vægge står i gulvhøjde.
function buildingFootprint(building) {
  const footprintKey = building.t + (building.up.spa || 0) + (building.up.plads || 0);
  if (FOOTPRINTS[footprintKey]) {
    return FOOTPRINTS[footprintKey];
  }
  const footprintCells = new Set();
  const samplePoint = vector3(0, 0, 0);
  const triangle = [vector3(0, 0, 0), vector3(0, 0, 0), vector3(0, 0, 0)];
  building.mesh.updateMatrixWorld(true);
  const inverseMatrix = building.mesh.matrixWorld.clone().invert();
  building.mesh.traverse((part) => {
    if (!part.isMesh || (building.heli && (part === building.heli || part.parent === building.heli))) {
      return;
    }
    const positions = part.geometry.attributes.position;
    const vertexIndex = part.geometry.index;
    const vertexCount = vertexIndex ? vertexIndex.count : positions.count;
    const toBuilding = inverseMatrix.clone().multiply(part.matrixWorld);
    for (let i = 0; i + 2 < vertexCount; i += 3) {
      for (let j = 0; j < 3; j++) {
        triangle[j]
          .fromBufferAttribute(positions, vertexIndex ? vertexIndex.getX(i + j) : i + j)
          .applyMatrix4(toBuilding);
      }
      if (
        Math.max(triangle[0].y, triangle[1].y, triangle[2].y) < 0.7 ||
        Math.min(triangle[0].y, triangle[1].y, triangle[2].y) > 1.9
      ) {
        continue;
      }
      const longestSide = Math.max(
        triangle[0].distanceTo(triangle[1]),
        triangle[1].distanceTo(triangle[2]),
        triangle[2].distanceTo(triangle[0]),
      );
      const sampleSteps = Math.min(60, Math.ceil(longestSide / 0.45));
      for (let p = 0; p <= sampleSteps; p++) {
        for (let q = 0; q <= sampleSteps - p; q++) {
          samplePoint
            .copy(triangle[0])
            .multiplyScalar(1 - (p + q) / sampleSteps)
            .addScaledVector(triangle[1], p / sampleSteps)
            .addScaledVector(triangle[2], q / sampleSteps);
          if (samplePoint.y > 0.5 && samplePoint.y < 2) {
            footprintCells.add(Math.round(samplePoint.x * 2) + ',' + Math.round(samplePoint.z * 2));
          }
        }
      }
    }
  });
  return (FOOTPRINTS[footprintKey] = [...footprintCells].map((s) => s.split(',').map((t) => t / 2)));
}

// Giver hvert felt på jorden sit eget nummer, så man hurtigt kan slå det op.
const cellKey = (x, z) => (Math.floor(x) + 2000) * 4096 + Math.floor(z) + 2000;

// Regner ud igen, hvilke felter husene fylder, hvis der er bygget eller flyttet noget.
function updateBlockedCells() {
  let k = state.slot + state.b.length;
  for (const b of state.b) {
    k += '|' + ((b.x * 10) | 0) + ',' + ((b.z * 10) | 0) + ',' + ((b.r * 20) | 0) + b.t + (b.up.spa || 0);
  }
  if (k === blockedCellsKey) {
    return;
  }
  blockedCellsKey = k;
  blockedCells = new Set();
  for (const b of state.b) {
    if (WALK_THROUGH_BUILDINGS.has(b.t) || !b.mesh) {
      continue;
    }
    const s = Math.sin(b.r);
    const c = Math.cos(b.r);
    for (const [x, z] of buildingFootprint(b)) {
      for (const [e, f] of [
        [0.3, 0],
        [-0.3, 0],
        [0, 0.3],
        [0, -0.3],
      ]) {
        blockedCells.add(cellKey(b.x + x * c + z * s + e, b.z - x * s + z * c + f));
      }
    }
  }
}

// Om man kan gå lige fra det ene sted til det andet uden at ramme et hus.
const isWalkClear = (x0, z0, x1, z1) => {
  const L = distanceBetween(x0, z0, x1, z1);
  const n = Math.ceil(L / 0.45);
  for (let i = 0; i <= n; i++) {
    if (blockedCells.has(cellKey(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n))) {
      return false;
    }
  }
  return true;
};

// Nærmeste frie plet, hvis målet ligger inde i et hus
// Finder nærmeste frie plet, hvis målet ligger inde i et hus.
function nearestFreeSpot(x, z) {
  if (!blockedCells.has(cellKey(x, z))) {
    return [x, z];
  }
  for (let r = 1; r < 9; r++) {
    for (let i = 0; i < 12; i++) {
      const a = i * 0.5236;
      const u = x + Math.sin(a) * r;
      const v = z + Math.cos(a) * r;
      if (!blockedCells.has(cellKey(u, v))) {
        return [u, v];
      }
    }
  }
  return [x, z];
}

// Korteste vej udenom. Mure koster meget i stedet for at være umulige, så ingen kan gå helt i stå
// Finder den korteste vej uden om husene.
function findDetour(startX, startZ, goalX, goalZ) {
  const gridX = Math.floor(Math.min(startX, goalX)) - 28;
  const gridZ = Math.floor(Math.min(startZ, goalZ)) - 28;
  const gridWidth = Math.floor(Math.max(startX, goalX)) + 29 - gridX;
  const gridHeight = Math.floor(Math.max(startZ, goalZ)) + 29 - gridZ;
  const cellCount = gridWidth * gridHeight;
  if (cellCount > 60000) {
    return [];
  }
  const cheapestCost = new Float32Array(cellCount).fill(1e9);
  const previousCell = new Int32Array(cellCount).fill(-1);
  const heapCells = [];
  const heapCosts = [];
  const startCell = (Math.floor(startZ) - gridZ) * gridWidth + Math.floor(startX) - gridX;
  const goalCell = (Math.floor(goalZ) - gridZ) * gridWidth + Math.floor(goalX) - gridX;
  const goalColumn = goalCell % gridWidth;
  const goalRow = (goalCell / gridWidth) | 0;
  const pushCell = (i, v) => {
    let k = heapCells.length;
    heapCells.push(i);
    heapCosts.push(v);
    while (k) {
      const p = (k - 1) >> 1;
      if (heapCosts[p] <= v) {
        break;
      }
      heapCells[k] = heapCells[p];
      heapCosts[k] = heapCosts[p];
      k = p;
    }
    heapCells[k] = i;
    heapCosts[k] = v;
  };
  const popCell = () => {
    const r = heapCells[0];
    const i = heapCells.pop();
    const v = heapCosts.pop();
    const n = heapCells.length;
    if (n) {
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= n) {
          break;
        }
        if (c + 1 < n && heapCosts[c + 1] < heapCosts[c]) {
          c++;
        }
        if (heapCosts[c] >= v) {
          break;
        }
        heapCells[k] = heapCells[c];
        heapCosts[k] = heapCosts[c];
        k = c;
      }
      heapCells[k] = i;
      heapCosts[k] = v;
    }
    return r;
  };
  const finishedCells = new Uint8Array(cellCount);
  cheapestCost[startCell] = 0;
  pushCell(startCell, 0);
  while (heapCells.length) {
    const i = popCell();
    if (i === goalCell) {
      break;
    }
    if (finishedCells[i]) {
      continue;
    }
    finishedCells[i] = 1;
    const x = i % gridWidth;
    const z = (i / gridWidth) | 0;
    for (let dz = -1; dz < 2; dz++) {
      for (let dx = -1; dx < 2; dx++) {
        if (!dx && !dz) {
          continue;
        }
        const u = x + dx;
        const v = z + dz;
        if (u < 0 || v < 0 || u >= gridWidth || v >= gridHeight) {
          continue;
        }
        const neighborCell = v * gridWidth + u;
        if (finishedCells[neighborCell]) {
          continue;
        }
        const newCost =
          cheapestCost[i] +
          (dx && dz ? 1.414 : 1) * (blockedCells.has((u + gridX + 2000) * 4096 + v + gridZ + 2000) ? 40 : 1);
        if (newCost < cheapestCost[neighborCell] - 0.001) {
          cheapestCost[neighborCell] = newCost;
          previousCell[neighborCell] = i;
          pushCell(neighborCell, newCost + Math.hypot(goalColumn - u, goalRow - v) * 1.15);
        }
      }
    }
  }
  const cellPath = [];
  for (let i = previousCell[goalCell]; i >= 0 && i !== startCell; i = previousCell[i]) {
    cellPath.push([(i % gridWidth) + gridX + 0.5, ((i / gridWidth) | 0) + gridZ + 0.5]);
  }
  cellPath.reverse();
  const shortPath = [];
  let p = [startX, startZ];
  let i = 0;
  while (i < cellPath.length) {
    if (isWalkClear(...p, goalX, goalZ)) {
      break;
    }
    let k = i;
    for (let s = Math.min(cellPath.length - 1, i + 40); s > i; s = s - i > 8 ? s - 4 : s - 1) {
      if (isWalkClear(...p, ...cellPath[s])) {
        k = s;
        break;
      }
    }
    p = cellPath[k];
    shortPath.push(p);
    i = k + 1;
  }
  return shortPath;
}

// Lægger omveje ind i gæstens rute de steder, hvor et hus er i vejen.
function addDetours(g, x, z) {
  updateBlockedCells();
  if (!blockedCells.size) {
    return;
  }
  const W0 = [...(g.way || []), [x, z]];
  const o = [];
  let p = [g.x, g.z, null, g.til];
  let n = 0;
  for (const w of W0) {
    // På en bro eller i en tunnel er husene ikke i vejen
    const isOverOrUnder = p[3] && w[3] && p[3].path === w[3].path && (p[3].op || w[3].op);
    if (!w[2] && !isOverOrUnder && !isWalkClear(p[0], p[1], w[0], w[1])) {
      const D1 = findDetour(p[0], p[1], w[0], w[1]);
      if (D1.length) {
        o.push(...D1);
        n++;
      }
    }
    o.push(w);
    p = w;
  }
  if (n) {
    o.pop();
    g.way = o;
  }
}

// Perronen ved skitoget: en sti må gå helt derhen, selv om resten af banen er lukket land
// Om et sted ligger på perronen ved skitoget.
const isOnPlatform = (x, z) => !!state.tog && Math.abs(x - state.togx) < 15.5 && z > 150 && z < 162.6;

// Trækker enden af en sti helt hen til perronen, når den er tegnet tæt på.
function snapPathToPlatform(t) {
  if (!state.tog || t.loop || t.hel) {
    return;
  }
  const P1 = t.pts;
  const f = (p) =>
    Math.abs(p[0] - state.togx) < 18 && p[1] > 154.5
      ? [clamp(p[0], state.togx - 12.5, state.togx + 12.5), 162]
      : null;
  for (const e of [P1.length - 1, 0]) {
    const q = P1[e] && f(P1[e]);
    if (!q || (P1.length < 2 && e)) {
      continue;
    }
    P1[e] = q;
    const d = e ? -1 : 1;
    while (P1.length > 2) {
      const n = e ? P1.length - 2 : 1;
      if (P1[n][1] > 156.5 || distanceBetween(...P1[n], ...q) < 2.5) {
        P1.splice(n, 1);
      } else {
        break;
      }
    }
  }
}

// Sender en gæst til fods hen til et sted og husker, hvad der skal ske bagefter.
function walkTo(g, x, z, then) {
  // Er gæsten midt på en bro, skal den gå færdig over den
  const from =
    g.st === 'walk' && g.til?.op && streetNodes[g.til.i]?.info === g.til ? g.til : null;
  const ground = g.y - (g.st === 'walk' ? g.haev || 0 : 0);
  g.st = 'walk';
  g.skub = false;
  g.bd = null;
  g.way = from || Math.abs(heightAt(x, z) - ground) < 12 ? findWalkRoute(g.x, g.z, x, z, from) : null;
  if (!from || !g.way) {
    g.fra = g.til = null;
    g.haev = 0;
  }
  g.sti = !!g.way;
  if (Math.abs(heightAt(x, z) - ground) < 12 && distanceBetween(g.x, g.z, x, z) < 230) {
    updateBlockedCells();
    [x, z] = nearestFreeSpot(x, z);
    addDetours(g, x, z);
  }
  g.fx = x;
  g.fz = z;
  if (g.way?.length) {
    nextWaypoint(g);
  } else {
    g.tx = x;
    g.tz = z;
  }
  g.then = then;
  g.lift = null;
}

// Gæsten tager hjem, og humøret tæller med i omdømmet.
const leaveResort = (g) => {
  g.out = true;
  if (g.hotel) {
    g.hotel.beds--;
    g.hotel = null;
  }
  walkTo(g, ...homeTarget(g), () => {
    g.dead = true;
    settleCampaignGuest(g);
    state.rep = lerp(state.rep, g.mood, 0.035);
  });
};

// Nærmeste hus af den rigtige slags. Højdeforskel tæller dobbelt.
function nearestBuilding(g, f) {
  let b = null;
  let m = 1e9;
  for (const o of state.b) {
    if (f(o)) {
      const d = distanceBetween(g.x, g.z, o.x, o.z) + Math.abs(heightAt(o.x, o.z) - g.y) * 2;
      if (d < m) {
        m = d;
        b = o;
      }
    }
  }
  return m < 200 ? b : null;
}

// De steder, hvor spilleren bestemmer prisen på mad og drikke. Bageriet har altid samme pris.
const PRICED_FOOD = ['cafe', 'restaurant', 'bar'];

// Hvor meget for dyr maden er. 0 betyder, at gæsterne synes, prisen er i orden.
const foodOverprice = () => Math.max(0, state.p.mad - 1.2);

// Om gæsten synes, maden er for dyr og går igen. Den prøver først et nyt sted efter tre timer.
function refusesFoodPrice(guest) {
  if (!foodOverprice() || guest.vip || guest.ty === 'rig') {
    return false;
  }
  const now = state.day * 24 + state.h;
  if (guest.dyrMad > now) {
    return true;
  }
  if (Math.random() < foodOverprice() * 1.2) {
    guest.dyrMad = now + 3;
    gripe(guest, 'dyrmad', 5);
    return true;
  }
  return false;
}

// Sender gæsten ind et sted, tager betaling og giver mad, humør eller udstyr bagefter.
function visitBuilding(guest, types, complaint) {
  const anyMatch = nearestBuilding(guest, (building) => types.includes(building.t));
  let building = nearestBuilding(
    guest,
    (building) => types.includes(building.t) && building.in < capacityOf(building),
  );
  if (building && PRICED_FOOD.includes(building.t) && refusesFoodPrice(guest)) {
    // Bageriet er stadig en mulighed, når resten er for dyrt
    building = nearestBuilding(
      guest,
      (b) => types.includes(b.t) && !PRICED_FOOD.includes(b.t) && b.in < capacityOf(b),
    );
    if (!building) {
      return false;
    }
  }
  if (!building) {
    if (anyMatch) {
      gripe(guest, 'fuld', 3);
    } else {
      gripe(guest, complaint, 6);
    }
    return false;
  }
  const buildingType = BUILDING_TYPES[building.t];
  building.in++;
  const facing = building.r;
  const entranceDistance = buildingType.hop ? 50 * buildingType.hop : buildingType.r - 0.5;
  walkTo(
    guest,
    building.x + Math.sin(facing) * entranceDistance,
    building.z + Math.cos(facing) * entranceDistance,
    () => {
      if (guest.vip) {
        recordVipVisit(guest, building);
      }
      extraSalesOnVisit(guest, building);
      guest.st = 'in';
      guest.b = building;
      guest.vis = false;
      guest.t = buildingType.t / lerp(0.5, 1, staffCoverage('serv'));
      guest.done = () => {
        building.in = Math.max(0, building.in - 1);
        guest.b = null;
        guest.vis = true;
        building.vis++;
        const priceFactor = PRICED_FOOD.includes(building.t) ? state.p.mad : 1;
        const price = buildingType.price * priceFactor * (guest.ty === 'rig' ? 2 : 1);
        if (price) {
          earn(
            {
              leje: summerMode ? 'Cykeludlejning' : 'Skiudlejning',
              skole: summerMode ? 'Cykelskole' : 'Skiskole',
              butik: 'Butikker',
              hop1: 'Skihop',
              hop2: 'Skihop',
              skojte: summerMode ? 'Bad og karrusel' : 'Skøjter og karrusel',
              karrusel: 'Skøjter og karrusel',
            }[building.t] || 'Mad og afterski',
            price,
          );
          building.sum += price;
          guest.spent += price;
        }
        if (PRICED_FOOD.includes(building.t) && guest.ty !== 'rig') {
          guest.mood -= foodOverprice() * 15;
        }
        if (building.t === 'cafe') {
          guest.hun = Math.max(0, guest.hun - 65);
          guest.mood += 4;
        }
        if (building.t === 'restaurant') {
          guest.hun = 0;
          guest.mood += 7;
        }
        if (building.t === 'bar') {
          guest.mood += 11;
          guest.party = state.day;
          guest.hun = Math.max(0, guest.hun - 20);
        }
        if (building.t === 'bageri') {
          guest.hun = Math.max(0, guest.hun - 38);
          guest.mood += 4;
        }
        if (building.t === 'butik') {
          guest.mood += 5;
          guest.shop = state.day;
        }
        if (buildingType.hop) {
          state.c.hop++;
          guest.mood += building.t === 'hop2' ? 16 : 11;
          guest.hop = state.day;
          guest.say = 'Jeg fløj! Hvilket sus!';
        }
        if (building.t === 'skojte' || building.t === 'karrusel') {
          guest.mood += 9;
          guest.say =
            building.t === 'skojte' ? 'Jeg faldt kun to gange på skøjtebanen' : 'En tur til i karrusellen!';
        }
        if (building.t === 'toilet') {
          guest.wc = 0;
        } else {
          guest.wc += 8;
        }
        if (building.t === 'leje') {
          guest.gear = true;
        }
        if (building.t === 'skole') {
          guest.sk++;
          guest.mood += 9;
          guest.say = 'Nu tør jeg godt prøve en blå løjpe!';
        }
        guest.mood = clamp(guest.mood, 0, 100);
        guest.en = Math.min(
          100,
          guest.en + (['cafe', 'restaurant', 'bar', 'bageri'].includes(building.t) ? 32 : 12),
        );
        decideNextActivity(guest);
      };
    },
  );
  return true;
}

// Aftenliv: bar, middag, skøjter, butikker og hygge ved bålet, indtil folk går hjem eller i seng
// Vælger noget hyggeligt til aftenen: bar, middag, skøjter, koncert eller bål.
function spendEvening(guest) {
  if (guest.fd !== state.day) {
    guest.fd = state.day;
    guest.fn = 0;
  }
  if (guest.fn++ > 4) {
    return false;
  }
  const choices = [];
  const hasRoomNearby = (wantedType) =>
    nearestBuilding(guest, (b) => b.t === wantedType && b.in < capacityOf(b));
  if (guest.age > 17 && hasRoomNearby('bar')) {
    choices.push('bar', 'bar', 'bar');
  }
  if (guest.hun > 30 && hasRoomNearby('restaurant')) {
    choices.push('restaurant', 'restaurant');
  }
  if (hasRoomNearby('skojte')) {
    choices.push('skojte');
  }
  if (state.h < 20 && hasRoomNearby('butik') && guest.shop !== state.day) {
    choices.push('butik');
  }
  if (hasRoomNearby('bageri') && guest.hun > 25) {
    choices.push('bageri');
  }
  choices.push('ude');
  if (isSummerNow() && state.b.some((b) => b.t === 'scene')) {
    choices.push('ude', 'ude', 'ude');
  }
  const choice = choices[randomRange(choices.length) | 0];
  if (choice !== 'ude') {
    return visitBuilding(guest, [choice], 'fuld');
  }
  const concertStage =
    isSummerNow() &&
    Math.random() < 0.75 &&
    state.b.find((b) => b.t === 'scene' && distanceBetween(b.x, b.z, guest.x, guest.z) < 230);
  if (concertStage) {
    const angle = concertStage.r + randomRange(-0.75, 0.75);
    const q = randomRange(8, 17);
    return (
      walkTo(guest, concertStage.x + Math.sin(angle) * q, concertStage.z + Math.cos(angle) * q, () => {
        guest.st = 'idle';
        guest.t = randomRange(14, 26);
        guest.yaw = angle + Math.PI;
        if (guest.konc !== state.day) {
          guest.konc = state.day;
          earn('Koncert', 75);
          concertStage.sum += 75;
          concertStage.vis++;
          guest.spent += 75;
          guest.mood = Math.min(100, guest.mood + 9);
        }
        guest.say = [
          'Sikke en fed koncert!',
          'De spiller min yndlingssang',
          'Musik under åben himmel er det bedste',
        ][randomRange(3) | 0];
      }),
      true
    );
  }
  const b = state.b.filter(
    (b) =>
      ['baal', 'bar', 'kirke', 'karrusel', 'skojte'].includes(b.t) &&
      distanceBetween(b.x, b.z, guest.x, guest.z) < 150,
  );
  const q = b[randomRange(b.length) | 0];
  const angle = randomRange(6.28);
  const spotDistance = q ? BUILDING_TYPES[q.t].r + randomRange(0.5, 2.5) : randomRange(2, 9);
  const x = q ? q.x : 8;
  const z = q ? q.z : 84;
  walkTo(guest, x + Math.sin(angle) * spotDistance, z + Math.cos(angle) * spotDistance, () => {
    guest.st = 'idle';
    guest.t = randomRange(8, 18);
    guest.mood = Math.min(100, guest.mood + 2);
    guest.yaw = angle + Math.PI;
    guest.say = 'Her er så hyggeligt om aftenen';
  });
  return true;
}

// Aftengæster kommer med bussen, når der er lys på løjperne eller liv i byen
// Hvor mange der vil komme om aftenen på grund af lys på løjperne, barer og koncerter.
const eveningDemand = () =>
  Math.min(
    130,
    phase().dm *
      lerp(0.4, 1.25, state.rep / 100) *
      WEATHER_TYPES[state.wx].a *
      ((isSummerNow() ? countBuildings((b) => b.t === 'scene') * 55 : 0) +
        state.pistes.filter((p) => p.up.lys && p.open).length * 30 +
        countBuildings((b) => b.t === 'bar') * 18 +
        countBuildings((b) => b.t === 'skojte') * 10 +
        countBuildings((b) => b.t === 'restaurant') * 5),
  );
