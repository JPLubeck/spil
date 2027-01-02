/*
  Jævning af grunden, støttemure og alt med at bygge, bygge om og rive ned.
  state.flad er de jævnede pladser: r = radius, y = højde, w = skråningens bredde
  På en bygning: t = type, r = drejning, up = udvidelser, in = gæster inde, beds = optagne senge, sum = tjent i alt, vis = besøg
*/

// Fladt underlag ved alle stationer. Løjper, træer og huse følger med
// Hvor stor en flad plads hver slags liftstation skal have.
const STATION_PAD_RADIUS = { mat: 3, drag: 5, chair: 7, gondola: 9, tram: 9, funi: 9 };

// Jævn grunden: S.flad er en liste af plane pladser {x,z,r,y,w}. w er bredden på skråningen rundt om
// Prisen på at jævne en grund efter størrelse og stejlhed.
const earthworkCost = (r, D) => Math.max(2e3, Math.round((r * r * (60 + D * 70)) / 1000) * 1000);

// Hvor meget en jævnet plads former jorden lidt uden for kanten.
const padSlopeFactor = (f, d) => {
  const u = clamp((f.r + 1.4 + f.w - d) / f.w);
  return u * u * (3 - 2 * u);
};

// Kan der laves en plan plads her? Giver pladsen, prisen og en fejl, hvis naboerne ikke kan holde til det
// Tjekker, om grunden kan jævnes, og giver prisen eller en forklaring.
function planEarthwork(x, z, radius) {
  let lowest = 1e9;
  let highest = -1e9;
  let heightSum = 0;
  let samples = 0;
  for (let q = 0; q <= 3; q++) {
    for (let a = 0; a < (q ? 16 : 1); a++) {
      const h = heightAt(
        x + (Math.cos(a * 0.3927) * radius * q) / 3,
        z + (Math.sin(a * 0.3927) * radius * q) / 3,
      );
      lowest = Math.min(lowest, h);
      highest = Math.max(highest, h);
      heightSum += h;
      samples++;
    }
  }
  const heightDifference = highest - lowest;
  const averageHeight = heightSum / samples;
  const pad = {
    x,
    z,
    r: radius,
    y: Math.round(averageHeight * 100) / 100,
    w: clamp(heightDifference * 0.65, 4, 13),
  };
  const outerRadius = radius + 1.4 + pad.w;
  const earthPlan = { f: pad, D: heightDifference, c: earthworkCost(radius, heightDifference), err: '' };
  if (heightDifference > 24) {
    earthPlan.err = 'Her er for stejlt, selv for gravemaskinerne. Vælg en mindre plads';
  } else if (Math.abs(z - 100) < outerRadius + 4) {
    earthPlan.err = 'For tæt på landevejen';
  } else if (state.tog && z > 160 - outerRadius) {
    earthPlan.err = 'For tæt på skinnerne';
  } else if (
    state.lifts.some(
      (lift) =>
        distanceBetween(x, z, ...lift.a) < radius + STATION_PAD_RADIUS[LIFT_TYPES[lift.type].k] + 3 ||
        distanceBetween(x, z, ...lift.b) < radius + STATION_PAD_RADIUS[LIFT_TYPES[lift.type].k] + 3,
    )
  ) {
    earthPlan.err = 'For tæt på en liftstation';
  } else if (
    state.lifts.some((lift) => {
      if (
        distanceBetween(x, z, ...lift.a) > lift.len + radius &&
        distanceBetween(x, z, ...lift.b) > lift.len + radius
      ) {
        return false;
      }
      const u = clamp(((x - lift.a[0]) * lift.dx + (z - lift.a[1]) * lift.dz) / lift.len);
      return (
        distanceBetween(x, z, lift.a[0] + lift.dx * lift.len * u, lift.a[1] + lift.dz * lift.len * u) <
        (['mat', 'funi'].includes(LIFT_TYPES[lift.type].k)
          ? radius + 3
          : highest - averageHeight > 4
            ? radius * 0.6
            : 0)
      );
    })
  ) {
    earthPlan.err = 'En lift er i vejen';
  } else if (
    state.b.some(
      (building) =>
        BUILDING_TYPES[building.t].hop &&
        isOnJump(building.x, building.z, building.r, BUILDING_TYPES[building.t].hop, x, z, radius + 2),
    )
  ) {
    earthPlan.err = 'En skihop er i vejen';
  } else {
    const heightAfter = (X, Z) => {
      const h = heightAt(X, Z);
      const d = distanceBetween(X, Z, x, z);
      return d >= outerRadius ? h : h + (pad.y - h) * padSlopeFactor(pad, d);
    };
    for (const p of [...state.pistes, ...(state.hvile || [])]) {
      if (distanceBetween(x, z, (p.x0 + p.x1) / 2 || x, (p.z0 + p.z1) / 2 || z) > p.len + outerRadius) {
        continue;
      }
      let i = 0;
      for (const q of p.s) {
        const e = p.s[++i];
        if (!e) {
          break;
        }
        const d = distanceBetween(q.x, q.z, x, z);
        if (d < radius + (p.w || PISTE_WIDTH) / 2 + 0.5 && !(p.mtb && d > radius)) {
          earthPlan.err = 'En ' + (p.mtb ? 'cykelrute' : 'løjpe') + ' er i vejen';
          break;
        }
        if (d > outerRadius + 1) {
          continue;
        }
        const stretch = distanceBetween(q.x, q.z, e.x, e.z) || 1;
        const gradeBefore = (heightAt(q.x, q.z) - heightAt(e.x, e.z)) / stretch;
        const gradeAfter = (heightAfter(q.x, q.z) - heightAfter(e.x, e.z)) / stretch;
        if (gradeAfter < Math.min(gradeBefore, 0) - 0.06 || gradeAfter > Math.max(gradeBefore, 0.25) + 0.16) {
          earthPlan.err = 'For tæt på ' + p.name + '. Ryk den lidt væk';
          break;
        }
      }
      if (earthPlan.err) {
        break;
      }
    }
    if (!earthPlan.err) {
      for (const p of streets()) {
        let i = 0;
        for (const q of p.s) {
          const e = p.s[++i];
          if (!e) {
            break;
          }
          if (distanceBetween(q.x, q.z, x, z) > outerRadius + 1) {
            continue;
          }
          const stretch = distanceBetween(q.x, q.z, e.x, e.z) || 1;
          if (
            Math.abs(heightAfter(q.x, q.z) - heightAfter(e.x, e.z)) / stretch >
            (p.t === 'vandre' ? 0.8 : 0.38) + 0.02
          ) {
            earthPlan.err = 'For tæt på en vej eller sti';
            break;
          }
        }
        if (earthPlan.err) {
          break;
        }
      }
    }
    if (!earthPlan.err) {
      for (const building of state.b) {
        if (building === tool?.edit) {
          continue;
        }
        const d = distanceBetween(building.x, building.z, x, z);
        if (
          d < outerRadius &&
          d > radius * 0.8 &&
          Math.abs(heightAfter(building.x, building.z) - heightAt(building.x, building.z)) > 2.2
        ) {
          earthPlan.err = 'For tæt på et hus';
          break;
        }
      }
    }
  }
  return earthPlan;
}

// Små støttemure af sten, hvor pladsen er bygget ud over skråningen
// Støttemurene, der er tegnet lige nu.
let wallMesh = null;

// Husker, hvilke mure der er tegnet, så de kun laves om ved ændringer.
let wallKey = '';

// Bygger stenmure, hvor en jævnet plads rager ud over skråningen.
function drawRetainingWalls() {
  const flatPads = playing ? state.flad || [] : [];
  const stateKey =
    flatPads.map((pad) => [pad.x, pad.z, pad.r, pad.y].map((v) => v.toFixed(1))).join('|') +
    summerMode +
    lastPadKey.length +
    state.slot;
  if (stateKey === wallKey) {
    return;
  }
  wallKey = stateKey;
  if (wallMesh) {
    removeFromScene(wallMesh);
  }
  wallMesh = null;
  if (!flatPads.length) {
    return;
  }
  const builder = new ModelBuilder();
  for (const pad of flatPads) {
    const stoneCount = Math.max(16, Math.round(((pad.r + 1) * 6.283) / 1.5));
    const wallRadius = pad.r + 1.5;
    for (let i = 0; i < stoneCount; i++) {
      const angle = (i / stoneCount) * 6.283;
      const x = pad.x + Math.sin(angle) * wallRadius;
      const z = pad.z + Math.cos(angle) * wallRadius;
      const groundBelow = heightAt(
        pad.x + Math.sin(angle) * (wallRadius + 2.6),
        pad.z + Math.cos(angle) * (wallRadius + 2.6),
      );
      if (
        pad.y - groundBelow < 0.7 ||
        isInsideTrack(x, z, streets(), 1.5) ||
        flatPads.some((other) => other !== pad && distanceBetween(x, z, other.x, other.z) < other.r + 1.5)
      ) {
        continue;
      }
      const stoneHeight = Math.min(pad.y - groundBelow + 1.2, 5);
      builder.rb(
        1.62,
        stoneHeight,
        0.8,
        x,
        pad.y - stoneHeight + 0.42,
        z,
        [0x8d8a86, 0x9b9893, 0x7f7c78][i % 3],
        0.12,
        angle,
      );
      if (!summerMode) {
        builder.rb(1.66, 0.24, 0.94, x, pad.y + 0.36, z, 0xffffff, 0.1, angle);
      }
    }
  }
  if (!builder.p.length) {
    return;
  }
  wallMesh = new three.Mesh(builder.geo(), modelMaterial);
  wallMesh.castShadow = wallMesh.receiveShadow = true;
  scene.add(wallMesh);
}

// Finder den jævnede plads ved et punkt.
const flatPadAt = (x, z) => (state.flad || []).find((f) => distanceBetween(f.x, f.z, x, z) < f.r + 1);

// Tilføjer en jævnet plads og fjerner dem, den dækker.
function addFlatPad(f) {
  state.flad = (state.flad || []).filter((o) => !(distanceBetween(o.x, o.z, f.x, f.z) + o.r <= f.r + 0.5));
  state.flad.push(f);
  markLiftsNearPad(f);
}

// Mærker lifte tæt på en ændret plads, så de bygges om.
function markLiftsNearPad(f) {
  for (const l of state.lifts) {
    const u = clamp(((f.x - l.a[0]) * l.dx + (f.z - l.a[1]) * l.dz) / l.len);
    if (distanceBetween(f.x, f.z, l.a[0] + l.dx * l.len * u, l.a[1] + l.dz * l.len * u) < f.r + f.w + 6) {
      l.nyT = 1;
    }
  }
}

// Fjerner en jævnet plads, hvis der ikke står et hus på den.
function removeFlatPad(f) {
  const h = state.b.find((b) => distanceBetween(b.x, b.z, f.x, f.z) < f.r + 2);
  if (h) {
    return toast(`${BUILDING_TYPES[h.t].n} står på pladsen. Flyt eller riv den først`);
  }
  state.flad = state.flad.filter((o) => o !== f);
  markLiftsNearPad(f);
  refreshNetwork();
  saveGame();
  toast('Bjerget ser ud som før');
  refreshTool();
}

// Former jorden under stationer og pladser og flytter alt andet med.
function updateGroundPads() {
  if (
    !flattenGround(
      state.lifts.flatMap((lift) => {
        const padRadius = STATION_PAD_RADIUS[LIFT_TYPES[lift.type].k];
        return [
          [...lift.a, padRadius],
          [...lift.b, padRadius],
        ];
      }),
      state.flad || [],
    )
  ) {
    return;
  }
  for (const line of [...(state.hvile || []), ...baseRoads, ...state.paths]) {
    Object.assign(line, samplePiste(line.pts));
    setBounds(line);
  }
  wallKey = '';
  blockedCellsKey = '';
  treeList.forEach((item, i) => {
    const y = heightAt(item.x, item.z);
    if (Math.abs(y - item.y) > 0.01) {
      item.y = y;
      setTreeVisible(i, item.on);
    }
  });
  rockList.forEach((item, i) => item.on && setRockVisible(i, true));
  for (const line of state.pistes) {
    Object.assign(line, samplePiste(line.pts));
    setBounds(line);
  }
  drawnPistesKey = '';
  drawnStreetsKey = '';
  for (const building of state.b) {
    if (Math.abs(heightAt(building.x, building.z) - building.y) > 0.03) {
      buildBuildingMesh(building);
    }
  }
}

// Bygger liften og gør sæder og kø klar.
const initLift = (l) => {
  l.xk = '';
  makeLift(l);
  l.seats = Array.from({ length: l.nc }, () => []);
  l.q = [];
  l.solid.userData.o = l;
};

// Tilføjer en lift, enten ny eller fra et gemt spil.
function addLift(o, wait) {
  const l = {
    up: { ...o.up },
    look: o.look || null,
    trods: o.trods || 0,
    sne: o.sne || 0,
    type: o.type,
    a: o.a,
    b: o.b,
    name:
      o.name ||
      LIFT_NAMES.find((n) => !state.lifts.some((l) => l.name === n)) ||
      'Lift ' + (state.lifts.length + 1),
    q: [],
    seats: [],
    wear: o.wear || 0,
    broken: 0,
    rode: 0,
    sum: o.sum || 0,
  };
  l.kind = 'lift';
  state.lifts.push(l);
  if (!wait) {
    updateGroundPads();
    initLift(l);
  }
  return l;
}

// Tilføjer en løjpe, kælkebakke eller cykelrute.
function addPiste(saved) {
  const piste = {
    up: { ...saved.up },
    t: saved.t === 'kaelk' ? 'kaelk' : '',
    mtb: saved.mtb ? 1 : 0,
    w: saved.mtb ? 2.6 : (saved.t === 'kaelk' ? 6 : PISTE_WIDTH) + 3 * (saved.up?.bred || 0),
    pts: saved.pts,
    name:
      saved.name ||
      (saved.t === 'kaelk'
        ? ['Kælkebanen', 'Rutsjebanen', 'Susebanen', 'Slædesporet']
        : saved.mtb
          ? BIKE_TRAIL_NAMES
          : PISTE_NAMES
      ).find((n) => !state.pistes.some((piste) => piste.name === n)) ||
      (saved.mtb ? 'Rute ' : 'Løjpe ') + (state.pistes.length + 1),
    q: saved.q ?? 100,
    kind: 'piste',
    rec: saved.rec || 0,
    rode: 0,
    sum: saved.sum || 0,
    lav: saved.lav || null,
    luk: !!saved.lav,
  };
  Object.assign(piste, samplePiste(piste.pts));
  setBounds(piste);
  piste.eff = piste.diff;
  piste.forks = [];
  piste.ci = piste.t ? 4 : piste.diff;
  piste.mesh = new three.Group();
  state.pistes.push(piste);
  drawnPistesKey = '';
  return piste;
}

// Bygger huset i 3D og stiller en helikopter ved det, hvis den er købt.
function buildBuildingMesh(building) {
  removeFromScene(building.mesh);
  building.spin = null;
  hasLivePeople = 1;
  building.y = heightAt(building.x, building.z);
  houseVariant = Math.abs(Math.round(building.x * 7 + building.z * 3)) % 4;
  const jumpScale = BUILDING_TYPES[building.t].hop;
  if (jumpScale) {
    building.mesh = skiJumpMesh(building.x, building.z, building.r, jumpScale);
  } else {
    buildingLook = building.look;
    building.mesh = makeModel(
      building.t,
      building.t === 'snemand' || building.t === 'isslot' ? frozenMaterial : modelMaterial,
      windowMaterial,
      building.up,
    );
    buildingLook = null;
    building.mesh.position.set(building.x, building.y, building.z);
    building.mesh.rotation.y = building.r;
    if (building.t === 'karrusel') {
      addCarouselParts(building);
    }
  }
  hasLivePeople = 0;
  building.heli = null;
  if (building.up.heli) {
    const helipad = helipadPosition(building);
    building.heli = helicopterMesh();
    if (building.t === 'hospital') {
      building.heli.position.set(-2.6, 8.05, -0.3);
    } else {
      let lowest = 1e9;
      for (let angle = 0; angle < 6.2; angle += 0.78) {
        lowest = Math.min(
          lowest,
          heightAt(helipad[0] + Math.cos(angle) * 4.4, helipad[1] + Math.sin(angle) * 4.4),
        );
      }
      const y = helipad[2] - building.y;
      const platform = helipadMesh(helipad[2] - lowest, 0.3 - y);
      platform.position.set(0, y, -12);
      building.mesh.add(platform);
      building.heli.position.set(0, y + 0.1, -12);
    }
    building.heli.visible = !movers.some((m) => m.k === 'heli' && m.st === building);
    building.mesh.add(building.heli);
  }
  building.mesh.traverse((m) => (m.userData.o = building));
  scene.add(building.mesh);
}

// Hvor helikopteren lander: [x, z, højde]. Pladsen løftes fri af skråningen
// Stedet, hvor helikopteren lander, løftet fri af skråningen.
const helipadPosition = (b) => {
  const s = Math.sin(b.r);
  const c = Math.cos(b.r);
  if (b.t === 'hospital') {
    return b.up.heli
      ? [b.x - 2.6 * c - 0.3 * s, b.z + 2.6 * s - 0.3 * c, heightAt(b.x, b.z) + 8]
      : [b.x + s * 14, b.z + c * 14, heightAt(b.x + s * 14, b.z + c * 14)];
  }
  const x = b.x - s * 12;
  const z = b.z - c * 12;
  let y = heightAt(b.x, b.z) + 0.3;
  for (let a = 0; a < 6.2; a += 0.78) {
    y = Math.max(y, heightAt(x + Math.cos(a) * 4.7, z + Math.sin(a) * 4.7) + 0.7);
  }
  return [x, z, y];
};

// Tilføjer en bygning til spillet.
function addBuilding(o) {
  const b = {
    t: o.t,
    x: o.x,
    z: o.z,
    r: o.r || 0,
    up: { ...o.up },
    look: o.look || null,
    kind: 'b',
    in: 0,
    beds: 0,
    sum: o.sum || 0,
    vis: o.vis || 0,
  };
  buildBuildingMesh(b);
  state.b.push(b);
  return b;
}

// Hvad en lift, løjpe eller bygning koster at bygge.
const priceOf = (o) =>
  o.kind === 'lift' ? liftCost(o.type, o.len) : o.kind === 'piste' ? pisteCost(o) : BUILDING_TYPES[o.t].c;

// Prisen på en lift efter type og længde.
const liftCost = (t, len) => Math.round((LIFT_TYPES[t].base + LIFT_TYPES[t].per * len) / 500) * 500;

// Prisen på en løjpe efter længden.
const pisteCost = (s) => Math.round((s.len * 160) / 500) * 500;

// Det, man får igen ved at rive noget ned: halvdelen af prisen.
const resaleValue = (o) => (o.kind === 'vej' ? pathCost(o) * 0.5 : (priceOf(o) + upgradeTotal(o)) * 0.5);

// Prisen på en vej efter type og længde.
const pathCost = (p) => Math.round((p.len * PATH_TYPES[p.t].per + crossingsCost(p)) / 100) * 100;

// Byg en lift om (ny type, nyt udstyr eller ny placering) uden at miste navn og historik
// Bygger en lift om, uden at navn og historik går tabt.
function rebuildLift(lift, patch = {}) {
  for (const guest of guests) {
    if (guest.lift === lift || lift.seats.some((seat) => seat.includes(guest))) {
      if (['ride', 'board'].includes(guest.st)) {
        guest.x = lift.a[0];
        guest.z = lift.a[1];
      }
      guest.vis = true;
      guest.lift = null;
      guest.st = 'idle';
      guest.t = randomRange(3);
    }
  }
  const oldBottom = lift.a;
  const oldTop = lift.b;
  const movePoint = (piste, index, dx, dz) => {
    piste.pts[index] = [piste.pts[index][0] + dx, piste.pts[index][1] + dz];
    Object.assign(piste, samplePiste(piste.pts));
    setBounds(piste);
  };
  if (patch.b) {
    for (const piste of lift.runs) {
      movePoint(piste, 0, patch.b[0] - oldTop[0], patch.b[1] - oldTop[1]);
    }
  }
  if (patch.a) {
    for (const piste of state.pistes) {
      if (distanceBetween(pisteEnd(piste).x, pisteEnd(piste).z, ...oldBottom) < 13) {
        movePoint(piste, piste.pts.length - 1, patch.a[0] - oldBottom[0], patch.a[1] - oldBottom[1]);
      }
    }
  }
  if (patch.type) {
    for (const upgrade in lift.up) {
      if (lift.up[upgrade] && !canUpgradeLift(patch.type, upgrade)) {
        earn('Salg', lift.up[upgrade] * upgradeCost(lift, upgrade) * 0.5);
        delete lift.up[upgrade];
      }
    }
  }
  removeFromScene(lift.mesh);
  Object.assign(lift, patch);
  updateGroundPads();
  initLift(lift);
  refreshNetwork();
  planDay();
}

// Retter løjpens bredde og tegner den om efter en ændring.
function refreshPiste(p) {
  p.w = p.mtb ? 2.6 : (p.t ? 6 : PISTE_WIDTH) + 3 * (p.up.bred || 0);
  drawnPistesKey = '';
  refreshNetwork();
  planDay();
}

// River noget ned, giver penge tilbage og sender gæsterne videre.
function demolish(target) {
  earn('Salg', resaleValue(target));
  removeFromScene(target.mesh);
  if (target.kind === 'vej') {
    state.paths = state.paths.filter((other) => other !== target);
    refreshNetwork();
    return beep(180);
  }
  if (target.kind === 'lift') {
    state.lifts = state.lifts.filter((other) => other !== target);
    for (const guest of guests) {
      if (guest.lift === target) {
        if (['ride', 'board'].includes(guest.st)) {
          guest.x = target.a[0];
          guest.z = target.a[1];
        }
        guest.lift = null;
        decideNextActivity(guest);
      }
    }
  } else if (target.kind === 'piste') {
    state.pistes = state.pistes.filter((other) => other !== target);
    for (const guest of guests) {
      if (guest.piste === target) {
        guest.piste = null;
        decideNextActivity(guest);
      }
    }
  } else {
    state.b = state.b.filter((other) => other !== target);
    for (const guest of guests) {
      if (guest.hotel === target) {
        guest.hotel = null;
      }
      if (guest.b === target) {
        if (guest.st !== 'sled' && guest.st !== 'down') {
          guest.b = null;
          guest.vis = true;
          decideNextActivity(guest);
        }
      }
    }
  }
  refreshNetwork();
  beep(180);
}

// Gør løjpen mørkere, jo mere slidt den er.
const tintPiste = (p) =>
  p.mesh.userData.m?.color.setRGB(
    lerp(0.74, 1, clamp(p.q / 70)),
    lerp(0.72, 1, clamp(p.q / 70)),
    lerp(0.68, 1, clamp(p.q / 70)),
  );
