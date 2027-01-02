/*
  Reddere, ambulancer og helikoptere henter dem, der er kommet til skade, og kører dem til behandling.
  Et køretøj i movers har k (red, amb, heli, tek, pat eller ryd), st (hvor det hører til), to (hvem det skal hen til), home (hjem) og rute (vejen).
  back betyder på vej hjem, og load, at der er en patient med.
*/

// Nærmeste redningsstation med en ledig redder rykker ud. De værst skadede først
// Hospitaler, og flytning fra redningsstation til hospital med sneambulance eller helikopter
// Nærmeste hospital med en ledig plads.
const nearestHospital = (x, z) =>
  state.b
    .filter((b) => b.t === 'hospital' && b.in < capacityOf(b))
    .sort((a, b) => distanceBetween(a.x, a.z, x, z) - distanceBetween(b.x, b.z, x, z))[0];

// Laver en sneambulance til at tegne.
const createAmbulanceMesh = () => {
  const m = new three.Mesh(
    buildGeometry((b) => addSnowAmbulance(b, 0, 0, 0)),
    modelMaterial,
  );
  m.castShadow = true;
  scene.add(m);
  return m;
};

// Om stedet har en helikopter, der ikke er ude at flyve.
const hasFreeHelicopter = (b) => b.up.heli && !movers.some((m) => m.k === 'heli' && m.st === b);

// Sender en helikopter af sted efter en tilskadekommen.
function sendHelicopter(h, g) {
  const p = helipadPosition(h);
  g.help = true;
  if (h.heli) {
    h.heli.visible = false;
  }
  const mesh = helicopterMesh();
  scene.add(mesh);
  movers.push({
    k: 'heli',
    st: h,
    x: p[0],
    z: p[1],
    home: p,
    alt: p[2] - heightAt(p[0], p[1]) + 0.3,
    to: g,
    mesh,
    t: 0,
  });
}

// Henter patienter på redningsstationen og flytter dem til hospitalet.
function transferPatients() {
  for (const guest of guests) {
    if (guest.st !== 'in' || !guest.flyt || guest.hentes) {
      continue;
    }
    const hospital = guest.flyt;
    if (!state.b.includes(hospital)) {
      guest.flyt = null;
      guest.t = 0;
      continue;
    }
    if (guest.sev === 3) {
      const h = [guest.b, ...state.b].find((b) => b && hasFreeHelicopter(b));
      if (h) {
        guest.hentes = true;
        guest.t = 1e3;
        sendHelicopter(h, guest);
        continue;
      }
    }
    if (
      movers.filter((mover) => mover.k === 'amb' && mover.st === hospital).length > (hospital.up.amb || 0)
    ) {
      continue;
    }
    const h = [hospital.x + Math.sin(hospital.r) * 10, hospital.z + Math.cos(hospital.r) * 10];
    guest.hentes = true;
    guest.t = 1e3;
    movers.push({
      k: 'amb',
      st: hospital,
      x: h[0],
      z: h[1],
      home: h,
      to: guest,
      mesh: createAmbulanceMesh(),
      t: 0,
      v: 17,
    });
  }
}

// Redderne kører ad løjper og stier. Netværket bygges kun om, når banen ændres
// Punkter på løjper og stier, som redderne kan køre imellem.
let rescueNodes = [];

// Løjpernes og stiernes mål sidst, så nettet kun bygges igen efter ændringer.
let rescueNetworkKey = '';

// Binder løjper og stier sammen til et net, som redderne kan køre på.
function buildRescueNetwork() {
  const networkKey =
    state.pistes.map((p) => p.len.toFixed(1) + p.s[0].x.toFixed(1)).join() +
    state.paths.map((p) => p.len.toFixed(1) + (p.over?.length || '')).join();
  if (networkKey === rescueNetworkKey) {
    return;
  }
  rescueNetworkKey = networkKey;
  rescueNodes = [];
  const lines = [
    ...state.pistes.map((p) => ({ s: p.s, w: p.w, p: 1 })),
    ...streets()
      .filter((p) => p.t !== 'baand')
      .map((p) => ({ s: p.s, w: p.w, p: 0, path: p })),
  ];
  const valleyNodes = [];
  lines.forEach((line, i) => {
    let lastNode = -1;
    let d = -9;
    line.s.forEach((q, j) => {
      // Redderne bruger ikke broer og tunneler
      if (line.path && trackLift(line.path, q.d)) {
        lastNode = -1;
        return;
      }
      const isLastPoint = j === line.s.length - 1;
      if (q.d - d < 4 && !isLastPoint) {
        return;
      }
      d = q.d;
      const node = { x: q.x, z: q.z, y: heightAt(q.x, q.z), i, w: line.w, n: [] };
      rescueNodes.push(node);
      const nodeIndex = rescueNodes.length - 1;
      if (lastNode >= 0) {
        const distanceBack = distanceBetween(
          node.x,
          node.z,
          rescueNodes[lastNode].x,
          rescueNodes[lastNode].z,
        );
        node.n.push([lastNode, distanceBack]);
        rescueNodes[lastNode].n.push([nodeIndex, distanceBack]);
      }
      lastNode = nodeIndex;
      if (node.y < 3.5 && (j === 0 || isLastPoint || (!line.p && j % 12 === 0))) {
        valleyNodes.push(nodeIndex);
      }
    });
  });
  for (let a = 0; a < rescueNodes.length; a++) {
    for (let b = a + 1; b < rescueNodes.length; b++) {
      const p = rescueNodes[a];
      const q = rescueNodes[b];
      if (p.i === q.i) {
        continue;
      }
      const d = distanceBetween(p.x, p.z, q.x, q.z);
      if (d < (p.w + q.w) / 2 + 1.5) {
        p.n.push([b, d * 1.2]);
        q.n.push([a, d * 1.2]);
      }
    }
  }
  for (const a of valleyNodes) {
    for (const b of valleyNodes) {
      if (a < b && rescueNodes[a].i !== rescueNodes[b].i) {
        const d = distanceBetween(rescueNodes[a].x, rescueNodes[a].z, rescueNodes[b].x, rescueNodes[b].z);
        if (d < 75) {
          rescueNodes[a].n.push([b, d * 1.3]);
          rescueNodes[b].n.push([a, d * 1.3]);
        }
      }
    }
  }
}

// Ski=true: kun nedad. Uden for løjperne køres kun det sidste stykke
// Finder den bedste vej for en redder. På ski undgår den at køre opad.
function findRescueRoute(startPlace, goalPlace, onSkis) {
  buildRescueNetwork();
  const nodeCount = rescueNodes.length;
  const startHeight = heightAt(...startPlace);
  const goalHeight = heightAt(...goalPlace);
  const travelCost = (fromHeight, toHeight, d) => {
    const climb = toHeight - fromHeight;
    return climb <= 0 ? d : onSkis ? d + Math.max(0, climb - 0.25) * 60 : d + climb * 0.5;
  };
  const directDistance = distanceBetween(...startPlace, ...goalPlace);
  const cheapestCost = new Float32Array(nodeCount + 1).fill(1e9);
  const previousNode = new Int32Array(nodeCount + 1).fill(-1);
  const S1 = [];
  const nearestNodes = (point) =>
    rescueNodes
      .map((n, i) => [distanceBetween(n.x, n.z, ...point), i])
      .sort((x, y) => x[0] - y[0])
      .slice(0, 8);
  const goalCosts = new Map(
    nearestNodes(goalPlace).map(([d, i]) => [i, travelCost(rescueNodes[i].y, goalHeight, d) * 1.7]),
  );
  const heap = [];
  const push = (k, i) => {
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
  const pop = () => {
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
    return t;
  };
  for (const [d, i] of nearestNodes(startPlace)) {
    cheapestCost[i] = travelCost(startHeight, rescueNodes[i].y, d) * 1.7;
    push(cheapestCost[i], i);
  }
  cheapestCost[nodeCount] =
    travelCost(startHeight, goalHeight, directDistance) * (directDistance < 26 ? 1.2 : 2.6);
  push(cheapestCost[nodeCount], nodeCount);
  while (heap.length) {
    const [k, i] = pop();
    if (k > cheapestCost[i] + 0.001) {
      continue;
    }
    if (i === nodeCount) {
      break;
    }
    if (goalCosts.has(i) && k + goalCosts.get(i) < cheapestCost[nodeCount]) {
      cheapestCost[nodeCount] = k + goalCosts.get(i);
      previousNode[nodeCount] = i;
      push(cheapestCost[nodeCount], nodeCount);
    }
    for (const [j, d] of rescueNodes[i].n) {
      const newCost = k + travelCost(rescueNodes[i].y, rescueNodes[j].y, d);
      if (newCost < cheapestCost[j] - 0.001) {
        cheapestCost[j] = newCost;
        previousNode[j] = i;
        push(newCost, j);
      }
    }
  }
  const nodePath = [[...goalPlace]];
  for (let i = previousNode[nodeCount]; i >= 0; i = previousNode[i]) {
    nodePath.unshift([rescueNodes[i].x, rescueNodes[i].z]);
  }
  nodePath.unshift([...startPlace]);
  // Hold til højre på løjpen, og rund hjørnerne af
  let q = nodePath.map((point, i) => {
    if (!i || i === nodePath.length - 1) {
      return point;
    }
    const f = nodePath[i - 1];
    const e = nodePath[i + 1];
    const dx = e[0] - f[0];
    const dz = e[1] - f[1];
    const l = Math.hypot(dx, dz) || 1;
    return [point[0] - (dz / l) * 2.2, point[1] + (dx / l) * 2.2];
  });
  for (let k = 0; k < 2; k++) {
    q = q.map((point, i) =>
      i && i < q.length - 1
        ? [(q[i - 1][0] + 2 * point[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * point[1] + q[i + 1][1]) / 4]
        : point,
    );
  }
  return { pts: q, c: cheapestCost[nodeCount] };
}

// Laver den slæde, en redder på ski trækker den tilskadekomne i.
const createRescueSledMesh = () => {
  const m = new three.Mesh(
    buildGeometry((b) => {
      b.rb(0.9, 0.34, 2.5, 0, 0.06, -2.3, 0xe8791c, 0.14);
      b.rb(0.7, 0.12, 2.2, 0, 0.36, -2.3, 0xf4f6f7, 0.06);
      for (const s of [-1, 1]) {
        b.beam(vector3(s * 0.36, 0.35, -1.1), vector3(s * 0.3, 0.95, -0.15), 0.035, 0x39424a);
      }
    }),
    modelMaterial,
  );
  m.castShadow = true;
  scene.add(m);
  return m;
};

// Sender ledige reddere og helikoptere ud, til de værst skadede først.
function dispatchRescuers() {
  transferPatients();
  const q = guests
    .filter((guest) => guest.st === 'down' && guest.sev > 1 && !guest.help)
    .sort((a, b) => b.sev - a.sev || b.t - a.t);
  if (!q.length) {
    return;
  }
  const stations = state.b.filter((b) => b.t === 'redning' || b.t === 'hospital');
  let freeRescuers = state.staff.red - movers.filter((mover) => mover.k === 'red').length;
  for (const guest of q) {
    const nearestStations = [...stations].sort(
      (a, b) => distanceBetween(a.x, a.z, guest.x, guest.z) - distanceBetween(b.x, b.z, guest.x, guest.z),
    );
    if (guest.sev === 3) {
      const h = nearestStations.find(hasFreeHelicopter);
      if (h) {
        sendHelicopter(h, guest);
        continue;
      }
    }
    if (freeRescuers < 1) {
      continue;
    }
    const stationOptions = nearestStations
      .filter((b) => movers.filter((mover) => mover.k === 'red' && mover.st === b).length < rescueCrewSize(b))
      .slice(0, 3)
      .map((b) => {
        const exitDistance = b.t === 'hospital' ? 10 : 6;
        const h = [b.x + Math.sin(b.r) * exitDistance, b.z + Math.cos(b.r) * exitDistance];
        return { b, h, r: findRescueRoute(h, [guest.x, guest.z]) };
      })
      .sort((a, b) => a.r.c - b.r.c);
    if (!stationOptions.length) {
      continue;
    }
    const { b, h, r } = stationOptions[0];
    freeRescuers--;
    guest.help = true;
    // Ligger stationen højere end den tilskadekomne, står redderen på ski og kører akjaen ned til næste station
    if (heightAt(...h) > guest.y + 5 && guest.id % 4) {
      const skiRoute = findRescueRoute(h, [guest.x, guest.z], true);
      const lowerStation = stations
        .filter((o) => o !== b && heightAt(o.x, o.z) < guest.y - 2)
        .map((o) => {
          const q = o.t === 'hospital' ? 10 : 6;
          const p = [o.x + Math.sin(o.r) * q, o.z + Math.cos(o.r) * q];
          return { o, p, r: findRescueRoute([guest.x, guest.z], p, true) };
        })
        .sort((a, b) => a.r.c - b.r.c)[0];
      if (!isSummerNow() && lowerStation && skiRoute.c < r.c * 2.2 + 30 && lowerStation.r.c < 900) {
        movers.push({
          k: 'red',
          ski: true,
          st: b,
          til: lowerStation.o,
          x: h[0],
          z: h[1],
          home: lowerStation.p,
          to: guest,
          mesh: createRescueSledMesh(),
          t: 0,
          v: 14.5,
          rute: skiRoute.pts,
        });
        continue;
      }
    }
    movers.push({
      k: 'red',
      st: b,
      x: h[0],
      z: h[1],
      home: h,
      to: guest,
      mesh: createSnowmobileMesh(0xd3222c),
      t: 0,
      v: 18 * (1 + 0.35 * (b.up.scoot || 0)),
      rute: r.pts,
    });
  }
}

// Tæller en redning med og husker, hvor længe gæsten ventede.
const recordRescue = (g) => {
  state.c.res++;
  state.acc.w += g.t;
  state.acc.c++;
};

// Laver en snescooter med fører i den ønskede farve.
const createSnowmobileMesh = (c) => {
  const m = new three.Mesh(
    buildGeometry((b) => {
      addSnowmobile(b, 0, 0, 0, c);
      b.box(0.6, 0.8, 0.5, 0, 1.05, -0.4, c);
      b.at(new three.SphereGeometry(0.3, 8, 6), 0xffffff, 0, 2.05, -0.35);
    }),
    modelMaterial,
  );
  m.castShadow = true;
  scene.add(m);
  return m;
};

// Flytter alt, der rykker ud: reddere, ambulancer, teknikere, patrulje og snerydning.
function updateMovers(dt) {
  const fullStep = dt;
  for (const mover of movers) {
    dt = fullStep;
    if (mover.k === 'heli') {
      updateHelicopter(mover, dt);
      continue;
    }
    let targetX;
    let targetZ;
    if (mover.back) {
      [targetX, targetZ] = mover.home;
    } else {
      targetX = mover.to.x ?? mover.to.a[0] + 3;
      targetZ = mover.to.z ?? mover.to.a[1] + 3;
    }
    if (!mover.rute || mover.rb !== !!mover.back) {
      if (mover.rute === undefined || mover.rb !== undefined || mover.back) {
        mover.rute = findRescueRoute([mover.x, mover.z], [targetX, targetZ], mover.ski).pts;
      }
      mover.rb = !!mover.back;
      mover.ri = 1;
    }
    const target = mover.to;
    const isLastPoint = mover.ri >= mover.rute.length - 1;
    if (!isLastPoint) {
      [targetX, targetZ] = mover.rute[mover.ri];
    }
    if (mover.k === 'ryd') {
      dt *= Math.min(3, nightWorkFactor());
    }
    const distance = distanceBetween(mover.x, mover.z, targetX, targetZ);
    const turnAngle = Math.atan2(
      Math.sin(Math.atan2(targetX - mover.x, targetZ - mover.z) - (mover.yaw ?? 0)),
      Math.cos(Math.atan2(targetX - mover.x, targetZ - mover.z) - (mover.yaw ?? 0)),
    );
    const stepLength =
      (mover.v || 15) *
      (mover.load ? 0.8 : 1) *
      (mover.yaw === undefined ? 1 : 1 - 0.45 * Math.min(1, Math.abs(turnAngle))) *
      dt;
    if (!isLastPoint && distance < Math.max(2.6, stepLength + 0.5)) {
      mover.ri++;
      const y = heightAt(mover.x, mover.z) + 0.1;
      mover.mesh.position.set(mover.x, y, mover.z);
    } else if (distance > stepLength + 1) {
      mover.x += ((targetX - mover.x) / distance) * stepLength;
      mover.z += ((targetZ - mover.z) / distance) * stepLength;
      if (mover.yaw === undefined) {
        mover.yaw = Math.atan2(targetX - mover.x, targetZ - mover.z);
      } else {
        mover.yaw += turnAngle * clamp(dt * 5);
      }
      mover.mesh.rotation.order = 'YXZ';
      mover.mesh.rotation.y = mover.yaw;
      const forwardX = Math.sin(mover.yaw);
      const forwardZ = Math.cos(mover.yaw);
      mover.mesh.rotation.x = lerp(
        mover.mesh.rotation.x,
        -Math.atan2(
          heightAt(mover.x + forwardX * 1.5, mover.z + forwardZ * 1.5) -
            heightAt(mover.x - forwardX * 1.5, mover.z - forwardZ * 1.5),
          3,
        ),
        clamp(dt * 6),
      );
      mover.mesh.rotation.z = lerp(mover.mesh.rotation.z, clamp(-turnAngle, -1, 1) * 0.25, clamp(dt * 4));
    } else if (mover.back) {
      mover.dead = true;
      if (mover.load) {
        deliverPatient(target, mover.til || mover.st);
      }
    } else {
      mover.t += dt;
      if (mover.k === 'ryd') {
        plowAt(mover, dt);
      }
      if (mover.k === 'red') {
        if (target.st !== 'down') {
          mover.back = true;
        } else if (mover.t > 2.5) {
          recordRescue(target);
          mover.back = mover.load = true;
          target.st = 'sled';
          target.piste = null;
        }
      }
      if (mover.k === 'amb') {
        if (target.st !== 'in' || !target.flyt) {
          mover.back = true;
        } else if (mover.t > 2.5) {
          mover.back = mover.load = true;
          target.st = 'sled';
          target.b = null;
          target.flyt = null;
        }
      }
      if (mover.k === 'pat') {
        if (target.st !== 'stop') {
          mover.back = true;
        } else if (mover.t > 3) {
          mover.back = true;
          giveFine(target);
        }
      }
      if (mover.k === 'tek' && mover.t > 9) {
        target.broken = 0;
        target.wear = 0;
        target.sent = false;
        toast(target.name + '-liften kører igen');
        mover.back = true;
      }
    }
    const y = heightAt(mover.x, mover.z) + 0.1;
    mover.mesh.position.set(mover.x, y, mover.z);
    if (mover.load && !mover.dead) {
      const meshYaw = mover.mesh.rotation.y;
      target.x = mover.x - Math.sin(meshYaw) * (mover.ski ? 2.3 : 2);
      target.z = mover.z - Math.cos(meshYaw) * (mover.ski ? 2.3 : 2);
      target.y = heightAt(target.x, target.z) + 0.5;
      target.yaw = meshYaw + Math.PI / 2;
      target.vis = mover.k !== 'amb';
    }
    if (mover.dead) {
      scene.remove(mover.mesh);
      mover.mesh.geometry.dispose();
    }
  }
  movers = movers.filter((mover) => !mover.dead);
}

// Behandling på redningsstationen
// Indlægger gæsten på hospitalet og sender den ud igen, når den er rask.
function admitToHospital(guest, hospital) {
  hospital.in++;
  guest.st = 'in';
  guest.b = hospital;
  guest.vis = false;
  guest.hentes = false;
  guest.flyt = null;
  guest.t = guest.sev === 3 ? 26 : 14;
  guest.x = hospital.x + Math.sin(hospital.r) * 9;
  guest.z = hospital.z + Math.cos(hospital.r) * 9;
  guest.done = () => {
    hospital.in = Math.max(0, hospital.in - 1);
    hospital.vis++;
    state.c.hosp++;
    guest.b = null;
    guest.vis = true;
    guest.help = null;
    guest.mood = clamp(guest.mood + 12, 0, 100);
    const wasSevere = guest.sev === 3;
    guest.sev = 0;
    if (wasSevere) {
      state.rep = clamp(state.rep + 0.2, 0, 100);
      guest.en = Math.min(guest.en, 12);
      guest.say = 'Hospitalet fik mig på benene. Nu vil jeg bare slappe af';
    } else {
      guest.say = 'Så er jeg klar igen. Tak til hospitalet!';
    }
    decideNextActivity(guest);
  };
}

// Afleverer patienten og afgør, om den skal behandles her eller videre til hospitalet.
function deliverPatient(g, b) {
  g.hentes = false;
  if (!state.b.includes(b)) {
    g.vis = true;
    g.st = 'idle';
    g.t = 0;
    return;
  }
  if (b.t === 'hospital') {
    return admitToHospital(g, b);
  }
  const H = nearestHospital(b.x, b.z);
  if (H && (g.sev === 3 || !b.up.klinik)) {
    b.vis++;
    g.st = 'in';
    g.b = b;
    g.vis = false;
    g.flyt = H;
    g.t = 70;
    g.done = () => {
      g.flyt = null;
      treatAtStation(g, b);
    };
    return;
  }
  treatAtStation(g, b);
}

// Behandler på redningsstationen. Uden klinik må gæsten holde fri eller tage hjem.
function treatAtStation(guest, rescueStation) {
  const hasClinic = rescueStation.up.klinik;
  rescueStation.vis++;
  guest.st = 'in';
  guest.b = rescueStation;
  guest.vis = false;
  guest.t = (guest.sev === 3 ? 22 : 12) * (hasClinic ? 0.6 : 1);
  guest.done = () => {
    guest.b = null;
    guest.vis = true;
    guest.help = null;
    guest.mood = clamp(guest.mood + (hasClinic ? 6 : 2), 0, 100);
    if (guest.sev === 3) {
      if (!hasClinic) {
        state.rep = clamp(state.rep - 0.3, 0, 100);
      }
      guest.say = 'Skiferien sluttede før tid, men jeg fik god hjælp';
      guest.stay = 0;
      guest.sev = 0;
      return leaveResort(guest);
    }
    guest.sev = 0;
    if (hasClinic) {
      guest.say = 'Lægen fik mig på benene igen';
      decideNextActivity(guest);
    } else {
      guest.say = 'Knæet er forstuvet. Jeg holder fri resten af dagen';
      guest.en = 5;
      decideNextActivity(guest);
    }
  };
}

// Flyver helikopteren ud, videre til hospitalet og hjem igen.
function updateHelicopter(mover, dt) {
  const guest = mover.to;
  let targetX;
  let targetZ;
  if (mover.ph === 'ind') {
    const landingPad = (mover.pad ||= helipadPosition(mover.H));
    [targetX, targetZ] = landingPad;
  } else if (mover.ph === 'væk') {
    targetX = 260;
    targetZ = 60;
  } else if (mover.ph === 'hjem') {
    [targetX, targetZ] = mover.home;
  } else {
    targetX = guest.x;
    targetZ = guest.z;
  }
  const distance = distanceBetween(mover.x, mover.z, targetX, targetZ);
  const stepLength = 42 * dt;
  if (!mover.ph && guest.st !== 'down' && !(guest.st === 'in' && guest.flyt)) {
    mover.ph = 'hjem';
  }
  if (mover.ph === 'ind') {
    guest.x = mover.x;
    guest.z = mover.z;
    guest.vis = false;
  }
  const padHeight =
    mover.ph === 'hjem'
      ? mover.home[2] - heightAt(mover.home[0], mover.home[1]) + 0.1
      : mover.ph === 'ind'
        ? mover.pad[2] - heightAt(mover.pad[0], mover.pad[1]) + 0.1
        : 0;
  const isLow = distance < 14 && mover.ph !== 'væk';
  const targetAltitude = isLow ? (mover.ph ? padHeight : 3.5) : 16 + padHeight;
  mover.alt = lerp(mover.alt, targetAltitude, clamp(dt * (isLow ? 1.6 : 1.1)));
  if (distance > stepLength + 0.6 && (mover.alt > 5 + padHeight || isLow)) {
    const moveLength = Math.min(stepLength, Math.max(0.12, distance * dt * 1.5));
    mover.x += ((targetX - mover.x) / distance) * moveLength;
    mover.z += ((targetZ - mover.z) / distance) * moveLength;
    mover.mesh.rotation.y = Math.atan2(targetX - mover.x, targetZ - mover.z);
  } else if (distance <= stepLength + 0.6) {
    if (mover.ph === 'ind') {
      if (mover.alt < padHeight + 0.5) {
        mover.t2 = (mover.t2 || 0) + dt;
        if (mover.t2 > 1.5) {
          deliverPatient(guest, mover.H);
          mover.ph = 'hjem';
        }
      }
    } else if (!mover.ph) {
      mover.t += dt;
      const hospital = guest.flyt || nearestHospital(guest.x, guest.z);
      if (mover.t > 3 && hospital && state.b.includes(hospital)) {
        if (guest.st === 'down') {
          recordRescue(guest);
        }
        guest.st = 'sled';
        guest.piste = null;
        guest.b = null;
        guest.flyt = null;
        mover.H = hospital;
        mover.ph = 'ind';
      } else if (mover.t > 3) {
        recordRescue(guest);
        guest.mood = 80;
        state.rep = clamp(state.rep + 0.15, 0, 100);
        guest.dead = true;
        mover.ph = 'væk';
      }
    } else if (mover.ph === 'væk') {
      mover.ph = 'hjem';
    } else if (mover.alt < padHeight + 0.5) {
      mover.dead = true;
      if (mover.st.heli) {
        mover.st.heli.visible = true;
      }
    }
  }
  mover.mesh.position.set(
    mover.x,
    Math.max(heightAt(mover.x, mover.z), mover.gy === undefined ? 0 : mover.gy) + mover.alt,
    mover.z,
  );
  mover.gy = lerp(mover.gy ?? heightAt(mover.x, mover.z), heightAt(mover.x, mover.z), clamp(dt * 2));
  mover.mesh.userData.rotor.rotation.y += dt * 28;
  if (mover.dead) {
    scene.remove(mover.mesh);
  }
}
