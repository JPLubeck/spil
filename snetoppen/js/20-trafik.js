/*
  Gæster, der kommer i bil eller med skitog. Her er p-pladser, kø på landevejen og stationen.
  På en bil: b = p-plads, s = side af vejen, i = bås, g = gæsterne i bilen, n = antal, c = farve
  En bils st: ind = på vej, kø = venter, drej = kører på plads, park = holder, ud = kører hjem, forbi = gav op, slut = væk
  state.tog = toget er købt, state.togx = stationens plads, state.p.park = prisen på parkering
*/

// Trafik: gæster kommer i bus, egen bil eller med skitoget
// Gæsternes biler på vejen og på p-pladserne.
let guestCars = [];

// Hvor mange gæster der er på vej i bil.
let waitingByCar = 0;

// Hvor mange gæster der venter på at komme med toget.
let waitingByTrain = 0;

// Tæller ned til næste gang, en bil kan komme.
let carTimer = 0;

// Skitogets plads på sporet, og hvad det er i gang med.
let train = { x: 0, st: 'væk', t: 6 };

// Prisen på skitoget og stationen.
const TRAIN_STATION_COST = 75e4;

// Alle p-pladser.
const parkingLots = () => state.b.filter((b) => b.t === 'parkering');

// Hvor mange biler en p-plads kan rumme.
const parkingCapacity = (b) => 21 * (1 + (b.up.dæk || 0));

// Hvor mange biler der er plads til i alt.
const totalParking = () => state.b.reduce((a, b) => a + (b.t === 'parkering' ? parkingCapacity(b) : 0), 0);

// Gæster på vej med bus, bil og tog lagt sammen.
const guestsOnTheWay = () => waitingBusGuests + waitingByCar + waitingByTrain;

// Hvor mange pladser der er taget på en p-plads.
const parkedCount = (b) => guestCars.filter((c) => c.b === b && (c.st === 'park' || c.st === 'drej')).length;

// De biler, der holder i kø til en p-plads.
const parkingQueue = (b) => guestCars.filter((c) => c.b === b && c.st === 'kø');

// Fordeler nye gæster på bus, bil og tog.
function addArrivals(x) {
  const B = totalParking() ? 0.42 : 0;
  const T1 = state.tog ? 0.3 : 0;
  waitingByCar += x * B;
  waitingByTrain += x * T1;
  waitingBusGuests += x * (1 - B - T1);
}

// Hvor en bestemt parkeringsbås ligger.
const parkingSpot = (b, i) => {
  const f = (i / 21) | 0;
  const q = i % 21;
  const lx = ((q % 7) - 3) * 2.45;
  const lz = (((q / 7) | 0) - 1) * 6.2;
  const s = Math.sin(b.r);
  const c = Math.cos(b.r);
  return [b.x + lx * c + lz * s, b.y + 0.23 + f * 3, b.z - lx * s + lz * c];
};

// Hvor gæsten går hen for at tage hjem: bil, tog eller bus.
const homeTarget = (g) => {
  if (g.bil && guestCars.includes(g.bil) && state.b.includes(g.bil.b)) {
    const p = parkingSpot(g.bil.b, g.bil.i);
    return [p[0], p[2]];
  }
  if (g.tog && state.tog) {
    return [state.togx + randomRange(-11, 11), 162.5];
  }
  return [randomRange(-12, -3), 93.5];
};

// Sender en ny bil ind på landevejen mod en p-plads.
const addCar = (b, o) => {
  const s = b.x < 0 ? -1 : 1;
  const c = {
    b,
    s,
    x: s * (-worldLeft + 4),
    z: s < 0 ? 98.3 : 101.8,
    y: 0.12,
    yaw: s < 0 ? Math.PI / 2 : -Math.PI / 2,
    st: 'ind',
    n: (2 + randomRange(3)) | 0,
    g: [],
    t: 0,
    c: randomRange(6) | 0,
    i: -1,
    ...o,
  };
  guestCars.push(c);
  return c;
};

// Finder den første ledige bås.
const freeParkingSpot = (b) => {
  const T1 = new Set(guestCars.filter((c) => c.b === b && c.i >= 0).map((c) => c.i));
  for (let i = 0; i < parkingCapacity(b); i++) {
    if (!T1.has(i)) {
      return i;
    }
  }
  return -1;
};

// Kører bilerne ind, i kø, på plads og hjem igen.
function stepCars(dt) {
  if (!playing) {
    return;
  }
  if ((carTimer -= dt) <= 0) {
    carTimer = 0.9;
    const lots = parkingLots();
    if (waitingByCar >= 4 && lots.length && !(state.vejsne > 0) && guestCars.length < 230) {
      const b = lots
        .map((b) => [b, parkingCapacity(b) - guestCars.filter((c) => c.b === b && c.st !== 'ud').length])
        .sort((a, c) => c[1] - a[1])[0];
      if (b[1] > -6) {
        const c = addCar(b[0]);
        waitingByCar -= c.n;
      } else {
        const busGuests = Math.min(12, waitingByCar);
        waitingByCar -= busGuests;
        waitingBusGuests += busGuests;
      }
    } else if (!lots.length && waitingByCar) {
      waitingBusGuests += waitingByCar;
      waitingByCar = 0;
    }
    for (const c of guestCars) {
      if (c.st === 'park' && !c.g.some((guest) => !guest.dead && guests.includes(guest))) {
        c.st = 'ud';
        c.i = -1;
        c.t = 0;
      }
    }
    guestCars = guestCars.filter((c) => state.b.includes(c.b) || c.st === 'ud');
  }
  for (const c of guestCars) {
    const b = c.b;
    if (c.st === 'ind' || c.st === 'kø') {
      const queue = parkingQueue(b);
      const queueIndex = queue.indexOf(c);
      const targetX = b.x + c.s * (queueIndex < 0 ? queue.length : queueIndex) * 5.4;
      const d = (c.x - targetX) * c.s;
      if (d > 0.2) {
        c.x -= c.s * Math.min(d, (c.st === 'kø' ? 9 : 24) * dt);
      } else if ((queueIndex < 0 ? queue.length : queueIndex) === 0) {
        const i = freeParkingSpot(b);
        if (i >= 0) {
          c.i = i;
          c.st = 'drej';
        } else {
          c.st = 'kø';
          c.t += dt;
        }
      } else {
        c.st = 'kø';
        c.t += dt;
      }
      if (c.st === 'kø' && c.t > 34) {
        c.st = 'forbi';
        state.fuldP = state.day;
        state.rep = Math.max(0, state.rep - 0.08);
      }
    } else if (c.st === 'forbi') {
      c.x -= c.s * 26 * dt;
      if (Math.abs(c.x) > -worldLeft) {
        c.st = 'slut';
      }
    } else if (c.st === 'drej') {
      const [x, y, z] = parkingSpot(b, c.i);
      const dx = x - c.x;
      const dz = z - c.z;
      const d = Math.hypot(dx, dz);
      const stepLength = 8 * dt;
      if (d <= stepLength + 0.05) {
        c.x = x;
        c.z = z;
        c.y = y;
        c.yaw = b.r;
        c.st = 'park';
        const price = state.p.park ?? 40;
        if (price) {
          earn('Parkering', price);
        }
        for (let i = 0; i < c.n; i++) {
          const guest = spawnGuest(x + randomRange(-1, 1), z + randomRange(-1, 1));
          assignCampaignGuest(guest);
          guest.bil = c;
          guest.t = i * 0.3;
          c.g.push(guest);
          if (c.t > 12) {
            gripe(guest, 'park', 9);
          }
          if (price > 90) {
            guest.mood -= price / 20;
          }
          if (i && guest.age < 18) {
            guest.stay = c.g[0].stay;
          }
        }
      } else {
        c.x += (dx / d) * stepLength;
        c.z += (dz / d) * stepLength;
        c.y = lerp(c.y, y, clamp(stepLength / d));
        c.yaw = Math.atan2(dx, dz);
      }
    } else if (c.st === 'ud') {
      const laneZ = c.s < 0 ? 101.8 : 98.3;
      if (Math.abs(c.z - laneZ) > 0.3) {
        const d = laneZ - c.z;
        c.z += Math.sign(d) * Math.min(Math.abs(d), 9 * dt);
        c.y = lerp(c.y, 0.12, clamp(dt * 2));
        c.yaw = d > 0 ? 0 : Math.PI;
      } else {
        c.x += c.s * 24 * dt;
        c.yaw = c.s > 0 ? Math.PI / 2 : -Math.PI / 2;
        if (Math.abs(c.x) > -worldLeft) {
          c.st = 'slut';
        }
      }
    }
  }
  if (guestCars.some((c) => c.st === 'slut')) {
    guestCars = guestCars.filter((c) => c.st !== 'slut');
  }
}

// Efter hentning af et gemt spil: nogle af gæsterne har allerede bilen stående
// Stiller biler på p-pladserne, når et gemt spil hentes.
function fillParking() {
  const L = parkingLots();
  if (!L.length) {
    return;
  }
  const G = guests.filter((g) => !g.staff);
  let k = 0;
  for (const b of L) {
    for (let i = 0; i < parkingCapacity(b) * 0.6 && k + 2 < G.length * 0.5; i++) {
      const c = addCar(b, { st: 'park', i, yaw: b.r });
      const q = parkingSpot(b, i);
      c.x = q[0];
      c.y = q[1];
      c.z = q[2];
      c.g = G.slice(k, (k += 3));
      for (const g of c.g) {
        g.bil = c;
      }
    }
  }
}

// Alle gæsternes biler.
const carMesh = new three.InstancedMesh(makeCarGeometry(), modelMaterial, 240);

carMesh.castShadow = true;

carMesh.frustumCulled = false;

carMesh.count = 0;

carMesh.setColorAt(0, new three.Color(1, 1, 1));

scene.add(carMesh);

// Bilernes farver.
const CAR_COLORS = ['#d3222c', '#4c86c6', '#f1f3f5', '#f0b323', '#5b6670', '#3d8f6a'].map(
  (c) => new three.Color(c),
);

// Tegner bilerne dér, hvor de er nu.
function drawCars() {
  let n = 0;
  if (playing) {
    for (const c of guestCars) {
      if (n >= 240) {
        break;
      }
      dummyObject.position.set(c.x, c.y, c.z);
      dummyObject.rotation.set(0, c.yaw, 0);
      dummyObject.scale.setScalar(1);
      dummyObject.updateMatrix();
      carMesh.setMatrixAt(n, dummyObject.matrix);
      carMesh.setColorAt(n++, CAR_COLORS[c.c]);
    }
  }
  carMesh.count = n;
  carMesh.visible = n > 0;
  if (n) {
    carMesh.instanceMatrix.needsUpdate = true;
    carMesh.instanceColor.needsUpdate = true;
  }
}

// Bygger formen på en bil med tagbøjler.
function makeCarGeometry() {
  return buildGeometry((b) => {
    b.rb(1.9, 0.75, 4.2, 0, 0.35, 0, SNOW, 0.25);
    b.rb(1.65, 0.7, 2.3, 0, 1, -0.2, 0x20384c, 0.22);
    b.rb(1.5, 0.16, 2, 0, 1.62, -0.2, 0xf4f9fd, 0.07);
    for (const x of [-0.9, 0.9]) {
      for (const z of [-1.3, 1.3]) {
        b.at(new three.CylinderGeometry(0.38, 0.38, 0.25, 8), 0x222222, x, 0.38, z, 0, Math.PI / 2);
      }
    }
    for (const s of [-1, 1]) {
      b.rb(0.09, 0.1, 2.6, s * 0.45, 1.78, -0.1, 0x39424a, 0.02);
    }
  });
}

// Bygger en togvogn. Den forreste får snude og lygter.
function makeTrainCarGeometry(carIndex) {
  return buildGeometry((builder) => {
    const red = 0xd3222c;
    builder.rb(13.2, 2.3, 2.7, 0, 0.9, 0, red, 0.35);
    builder.rb(13.24, 0.95, 2.5, 0, 1.95, 0, 0x20384c, 0.1);
    for (let i = 0; i < 7; i++) {
      builder.rb(0.3, 1, 2.78, -5.4 + i * 1.8, 1.93, 0, red, 0.05);
    }
    builder.rb(13.26, 0.26, 2.74, 0, 1.3, 0, 0xf4f6f7, 0.05);
    builder.rb(12.6, 0.3, 2.5, 0, 3.15, 0, SNOW, 0.14);
    for (const x of [-4.5, 4.5]) {
      builder.rb(3, 0.7, 2.2, x, 0.25, 0, 0x2b3136, 0.15);
    }
    if (!carIndex) {
      builder.rb(1.5, 1.9, 2.5, 6.7, 0.95, 0, red, 0.6);
      builder.rb(0.5, 0.9, 2.1, 7.25, 1.95, 0, 0x20384c, 0.2);
      for (const s of [-1, 1]) {
        builder.at(new three.SphereGeometry(0.2, 8, 6), 0xfff3c4, 7.42, 1.35, s * 0.85);
      }
    }
  });
}

// Skinnerne og stationen.
let railwayMesh = null;

// Toget med fire vogne.
let trainMesh = null;

// De huse, der står i vejen for skinnerne.
const buildingsOnRailway = () => state.b.filter((b) => b.z + BUILDING_TYPES[b.t].r * 0.75 > 161.5);

// Finder et frit sted til stationen, så tæt på midten som muligt.
const findStationPlace = () => {
  for (let i = 0; i < 40; i++) {
    const x = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 8;
    if (
      Math.abs(x) < -worldLeft - 30 &&
      !state.b.some((b) => distanceBetween(b.x, b.z, x, 160) < BUILDING_TYPES[b.t].r + 11)
    ) {
      return x;
    }
  }
  return null;
};

// Bygger skinner, station og tog og flytter toget.
function drawTrain() {
  const running = playing && state.tog;
  if (!running) {
    if (railwayMesh) {
      railwayMesh.visible = trainMesh.visible = false;
    }
    return;
  }
  const stateKey = worldLeft + '_' + state.togx;
  if (!railwayMesh || railwayMesh.k !== stateKey) {
    removeFromScene(railwayMesh);
    const halfLength = -worldLeft;
    railwayMesh = new three.Group();
    railwayMesh.k = stateKey;
    const mesh = new three.Mesh(
      buildGeometry((builder) => {
        builder.box(halfLength * 2, 1.3, 4, 0, -0.8, 168, 0x8b9198);
        for (let x = -halfLength; x < halfLength; x += 3) {
          builder.box(0.5, 0.14, 3, x, 0.5, 168, 0x5f3b25);
        }
        for (const s of [-1, 1]) {
          builder.box(halfLength * 2, 0.2, 0.16, 0, 0.62, 168 + s * 0.8, 0x59626b);
        }
        const stationX = state.togx;
        builder.box(30, 1.5, 3.4, stationX, -0.3, 164, 0xb9b2a6);
        builder.box(30, 0.1, 0.3, stationX, 1.21, 165.5, 0xf0b323);
        builder.box(30, 0.9, 0.5, stationX, -0.1, 162.05, 0xa39c90);
        builder.box(30, 0.45, 0.5, stationX, -0.1, 161.6, 0xa39c90);
        for (const s of [-12, -4, 4, 12]) {
          builder.box(0.3, 3.3, 0.3, stationX + s, 1.2, 163, 0x7d4b2c);
        }
        builder.rb(28, 0.3, 4, stationX, 4.5, 163.8, 0xd3222c, 0.1);
        builder.rb(27.6, 0.2, 3.7, stationX, 4.78, 163.8, SNOW, 0.1);
        builder.box(7, 0.9, 0.2, stationX, 3.4, 162.2, 0x1c5d99);
        builder.box(5.4, 0.22, 0.26, stationX, 3.74, 162.18, SNOW);
        for (const s of [-8, 8]) {
          builder.box(2.6, 0.16, 0.7, stationX + s, 1.65, 163.2, 0xb8762b);
          builder.box(0.2, 0.5, 0.6, stationX + s - 1, 1.2, 163.2, 0x39424a);
          builder.box(0.2, 0.5, 0.6, stationX + s + 1, 1.2, 163.2, 0x39424a);
        }
        for (let i = 0; i < 3; i++) {
          builder.box(5, 0.5 * (3 - i), 0.7, stationX, -0.3, 162.3 - i * 0.7, 0xa9a296);
        }
      }),
      modelMaterial,
    );
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    railwayMesh.add(mesh);
    scene.add(railwayMesh);
  }
  if (!trainMesh) {
    trainMesh = new three.Group();
    for (let i = 0; i < 4; i++) {
      const mesh = new three.Mesh(makeTrainCarGeometry(i), modelMaterial);
      mesh.castShadow = true;
      mesh.position.x = -i * 13.8;
      trainMesh.add(mesh);
    }
    scene.add(trainMesh);
  }
  railwayMesh.visible = true;
  trainMesh.visible = train.st !== 'væk';
  trainMesh.position.set(train.x + 20.7, 0.7, 168);
}

// Lader toget køre ind, sætte gæster af og køre igen.
function stepTrain(dt) {
  if (!state.tog || !playing) {
    return;
  }
  const trainState = train;
  trainState.t -= dt;
  if (trainState.st === 'væk') {
    const homeWaiting = guests.some((guest) => guest.tog && guest.out);
    if (
      trainState.t <= 0 &&
      (waitingByTrain >= 12 || homeWaiting || (state.h > 8 && state.h < 18 && trainState.t < -10)) &&
      state.h > 7 &&
      state.h < 23
    ) {
      trainState.st = 'ind';
      trainState.x = worldLeft - 40;
    }
  } else if (trainState.st === 'ind') {
    trainState.x += 46 * dt * clamp((state.togx - trainState.x) / 26 + 0.08, 0.08, 1);
    if (trainState.x >= state.togx - 0.4) {
      trainState.st = 'stop';
      trainState.t = 4;
      const passengers = Math.min(70, waitingByTrain | 0);
      waitingByTrain -= passengers;
      for (let i = 0; i < passengers; i++) {
        const guest = spawnGuest(state.togx + randomRange(-13, 13), 163.2 + randomRange(-0.8, 0.8));
        assignCampaignGuest(guest);
        guest.tog = true;
        guest.t = i * 0.06;
      }
      if (passengers) {
        Lyd.fx('klokke', 0.5);
      }
    }
  } else if (trainState.st === 'stop') {
    if (trainState.t <= 0) {
      trainState.st = 'ud';
    }
  } else {
    trainState.x += Math.min(44, (trainState.x - state.togx) * 1.1 + 4) * dt;
    if (trainState.x > -worldLeft + 60) {
      trainState.st = 'væk';
      trainState.t = 11;
    }
  }
}

// Sætter prisen på parkering eller køber skitoget.
function trafficClick(value) {
  const [action, choice] = value.split(':');
  if (action === 'p') {
    state.p.park = +choice;
  } else if (
    action === 'tog' &&
    !state.tog &&
    canAfford(TRAIN_STATION_COST) &&
    !buildingsOnRailway().length
  ) {
    const stationX = findStationPlace();
    if (stationX === null) {
      return toast('Der er ikke plads til en station langs banen', 'bad');
    }
    pay('Byggeri', TRAIN_STATION_COST);
    state.tog = 1;
    state.togx = stationX;
    drawnPistesKey = '';
    refreshNetwork();
    Lyd.fx('sejr');
    closeSheet();
    cameraView.x = stationX;
    cameraView.z = 150;
    cameraView.dist = 120;
    toast('Skitoget kører! Det første tog er på vej');
  }
  saveGame();
}

// Oplysninger om en p-plads: biler, kø og pris.
const parkingInfo = (o) => {
  const n = parkedCount(o);
  const C0 = parkingCapacity(o);
  const q = parkingQueue(o).length;
  return (
    infoLine('Biler parkeret', `${n} af ${C0}`) +
    progressBar((n / C0) * 100 + 36) +
    (q
      ? `<p class="low">${q} ${q > 1 ? 'biler' : 'bil'} holder i kø på landevejen.</p>`
      : state.fuldP === state.day
        ? '<p class="low">Nogle biler kørte forgæves i dag. Byg en etage eller en p-plads mere.</p>'
        : '') +
    parkingPriceButtons()
  );
};

// Knapperne til at vælge prisen på parkering.
const parkingPriceButtons = () => {
  const v = state.p.park ?? 40;
  return (
    '<div class="kn"><div><b>Pris for parkering</b>' +
    '<small>En høj pris gør familierne sure fra start</small></div><div' +
    ' class="tabs three">' +
    [0, 40, 120]
      .map((x) => `<button data-tr="p:${x}" ${pressedAttribute(v, x)}>${x ? formatKr(x) : 'Gratis'}</button>`)
      .join('') +
    '</div></div>'
  );
};
