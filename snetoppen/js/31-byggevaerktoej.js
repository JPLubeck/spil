/*
  Starter og slutter byggeværktøjet, og viser prikker på bjerget
  Områder, man kan købe, og grænsen for, hvor man må bygge
  Tjekker veje og drejer huse, så de vender mod vejen
  tool: k er slags (b hus, lift, piste, vej), t typen, pts punkterne, edit det, man retter
*/

// Byggeværktøj
// Den gennemsigtige model af det, man er ved at bygge.
let ghost = null;

// Det gennemsigtige materiale, som modellen vises med. Bliver rødt ved fejl.
const ghostMat = new three.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.72 });

// De prikker og skilte, der vises på bjerget, mens man bygger.
const marks = [];

// Grøn farve til stykket, der viser, hvordan løjpen kan kobles på.
const connectMat = new three.MeshBasicMaterial({
  toneMapped: false,
  color: 0x23a55a,
  transparent: true,
  opacity: 0.62,
  depthWrite: false,
  side: three.DoubleSide,
});

// Lilla farve til det stykke af løjpen, der går opad.
const uphillMat = new three.MeshBasicMaterial({
  toneMapped: false,
  color: 0x9b30d9,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
  side: three.DoubleSide,
});

// Prikkernes udseende, gemt pr. farve, så hver kun tegnes én gang.
const markerMaterials = {};

// Laver en rund prik på bjerget i en farve, med pil op eller med udråbstegn.
const addMarker = (colorOrSymbol) => {
  const spriteMaterial = (markerMaterials[colorOrSymbol] =
    markerMaterials[colorOrSymbol] ||
    (() => {
      const canvasEl = document.createElement('canvas');
      canvasEl.width = canvasEl.height = 96;
      const ctx = canvasEl.getContext('2d');
      ctx.fillStyle = '#1c2b2a55';
      ctx.beginPath();
      ctx.arc(48, 50, 46, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(48, 48, 42, 0, 7);
      ctx.fill();
      ctx.fillStyle =
        colorOrSymbol === 'op'
          ? '#9b30d9'
          : colorOrSymbol === '!'
            ? '#e8791c'
            : '#' + colorOrSymbol.toString(16).padStart(6, '0');
      ctx.beginPath();
      ctx.arc(48, 48, colorOrSymbol === 'op' || colorOrSymbol === '!' ? 37 : 31, 0, 7);
      ctx.fill();
      if (colorOrSymbol === 'op') {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(48, 20);
        ctx.lineTo(70, 48);
        ctx.lineTo(56, 48);
        ctx.lineTo(56, 74);
        ctx.lineTo(40, 74);
        ctx.lineTo(40, 48);
        ctx.lineTo(26, 48);
        ctx.fill();
      }
      if (colorOrSymbol === '!') {
        ctx.fillStyle = '#fff';
        ctx.fillRect(43, 22, 10, 32);
        ctx.beginPath();
        ctx.arc(48, 66, 6, 0, 7);
        ctx.fill();
      }
      const texture = new three.CanvasTexture(canvasEl);
      texture.colorSpace = three.SRGBColorSpace;
      return new three.SpriteMaterial({
        toneMapped: false,
        map: texture,
        sizeAttenuation: false,
        depthTest: false,
        transparent: true,
      });
    })());
  const sprite = new three.Sprite(spriteMaterial);
  sprite.scale.set(0.034, 0.034, 1);
  sprite.renderOrder = 30;
  scene.add(sprite);
  marks.push(sprite);
  return sprite;
};

// Sætter en prik eller et skilt på et punkt lige over sneen.
const placeMarker = (m, p, dy = 0.8) => m.position.set(p[0], heightAt(...p) + dy, p[1]);

// Fjerner modellen og alle prikker fra bjerget.
const clearGhost = () => {
  if (ghost) {
    removeFromScene(ghost);
    ghost = null;
  }
  while (marks.length) {
    scene.remove(marks.pop());
  }
};

// Den plads, der lige er gjort plan, så det næste hus bliver sat der.
let pendingBuildSpot = null;

// Begynder at bygge noget nyt eller rette noget, der står der i forvejen.
function startTool(toolKind, buildType, edit) {
  const pendingSpot = pendingBuildSpot;
  pendingBuildSpot = null;
  if (pendingSpot && toolKind === 'b' && !edit) {
    cameraView.x = pendingSpot[0];
    cameraView.z = pendingSpot[1];
  }
  if (toolKind === 'piste' && !edit && isSummerNow()) {
    buildType = 'mtb';
  }
  stopFollow();
  closeSheet();
  clearGhost();
  tool = { k: toolKind, t: buildType, r: 0, pts: [], edit };
  if (toolKind === 'vej') {
    // Gader og stier mødes normalt i samme højde, indtil spilleren vælger andet
    tool.kryds = edit ? edit.kryds || '' : ['lang', 'baand'].includes(buildType) ? 'bro' : '';
  }
  if (toolKind === 'b') {
    const p = edit
      ? [edit.x, edit.z]
      : pendingSpot
        ? pendingSpot
        : pickGround(innerWidth / 2, innerHeight * 0.42) || [cameraView.x, cameraView.z];
    tool.at = p;
    if (edit) {
      tool.r = edit.r;
      edit.mesh.visible = false;
    }
    ghost = BUILDING_TYPES[buildType].hop
      ? new three.Group()
      : makeModel(buildType, ghostMat, windowMaterial, edit?.up);
    scene.add(ghost);
  }
  if (toolKind === 'piste' && !edit) {
    tool.w = buildType === 'kaelk' ? 6 : buildType === 'mtb' ? 2.6 : PISTE_WIDTH;
  }
  if (toolKind === 'lift' && edit) {
    tool.a = [...edit.a];
    tool.b = [...edit.b];
  }
  if (toolKind === 'piste' && edit) {
    tool.pts = thinPoints(edit.s, 1.8);
    tool.w = edit.w;
    edit.mesh.visible = false;
    const midPoint = edit.s[edit.s.length >> 1];
    cameraView.x = midPoint.x;
    cameraView.z = midPoint.z;
    cameraView.dist = clamp(edit.len * 1.15, 80, 330);
  }
  if (toolKind === 'vej' && edit) {
    const s = edit.s;
    tool.loop = isLoop(edit) && s.length > 8;
    tool.pts = tool.loop
      ? [...thinPoints(s.slice(0, (s.length >> 1) + 1), 1), ...thinPoints(s.slice(s.length >> 1), 1).slice(1)]
      : thinPoints(s, 1);
    edit.mesh.visible = false;
    const midPoint = s[s.length >> 1];
    cameraView.x = midPoint.x;
    cameraView.z = midPoint.z;
    tool.før = pathErrors(edit, edit.t);
  }
  if ((toolKind === 'lift' || toolKind === 'piste') && !edit && cameraView.dist < 95) {
    cameraView.dist = 95;
  }
  if (toolKind === 'vej') {
    cameraView.dist = edit
      ? clamp(edit.len * (innerWidth < innerHeight ? 3.9 : 1.6), 60, 330)
      : clamp(cameraView.dist, 60, 130);
  }
  if (resolutionScale < 1) {
    updatePixelRatio();
    fitToWindow();
  }
  refreshTool();
  byId('dock').hidden = true;
  byId('tool').hidden = false;
}

// Færre punkter, samme form (så de er til at trække i)
// Fjerner overflødige punkter på en streg uden at ændre dens form ret meget.
function thinPoints(s, e) {
  const f = (a, b) => {
    let m = 0;
    let k = -1;
    const p = s[a];
    const q = s[b];
    const l = distanceBetween(p.x, p.z, q.x, q.z) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((q.x - p.x) * (p.z - s[i].z) - (p.x - s[i].x) * (q.z - p.z)) / l;
      if (d > m) {
        m = d;
        k = i;
      }
    }
    return m > e ? [...f(a, k).slice(0, -1), ...f(k, b)] : [a, b];
  };
  let o = f(0, s.length - 1).map((i) => [s[i].x, s[i].z]);
  if (o.length < 3) {
    const m = s[s.length >> 1];
    o = [o[0], [m.x, m.z], o[1]];
  }
  return o;
}

// Lukker byggeværktøjet og rydder op efter det.
function endTool() {
  const k = tool?.k;
  if (tool && resolutionScale < 1) {
    setTimeout(() => {
      if (!tool) {
        updatePixelRatio();
        fitToWindow();
      }
    }, 0);
  }
  if (tool?.edit?.mesh) {
    tool.edit.mesh.visible = true;
  }
  tool = null;
  removePreviewBand();
  canvas.style.cursor = '';
  if (k === 'piste') {
    clearTrees();
  }
  clearGhost();
  byId('tool').hidden = true;
  byId('dock').hidden = false;
}

// Er punktet inde på kortet og ikke for tæt på kanten.
const isInsideWorld = (x, z) => Math.abs(x) < -worldLeft - 20 && z > worldBack + 18;

// Har man låst området op.
const ownsArea = (k) => !!state?.omr?.includes(k);

// Må man bygge på punktet, altså ligger det i dalen eller et område, man ejer.
const isInBuildArea = (p) => {
  const [x, z] = p;
  return (
    z < 158 &&
    (Math.abs(x) < 226 || (Math.abs(x) < 346 && ownsArea(x < 0 ? 'vest' : 'øst'))) &&
    (z > -346 || (z > -526 && ownsArea('nord')) || (z > -686 && ownsArea('gletsjer')))
  );
};

// Områder, man kan låse op med penge og stjerner
// De fire områder, man kan købe: navn, pris, stjerner, tekst og skiltets plads.
const AREAS = {
  vest: {
    n: 'Vestdalen',
    c: 1.5e6,
    s: 6,
    i: 'En sidedal med to nye toppe og plads til en landsby',
    at: [-232, 10],
  },
  øst: { n: 'Østdalen', c: 1.5e6, s: 6, i: 'En stejl dal med de bedste sorte løjper', at: [232, 10] },
  nord: {
    n: 'Højfjeldet',
    c: 3e6,
    s: 12,
    i: 'Fem høje toppe bag bjerget. Her er næsten altid sne',
    at: [0, -346],
  },
  gletsjer: {
    n: 'Gletsjeren',
    c: 6e6,
    s: 20,
    i: 'De højeste toppe af alle, med sne hele året',
    kr: 'nord',
    at: [0, -526],
  },
};

// Stjerner, området koster. Gratis, hvis man har købt det på samme bjerg før.
const areaStarPrice = (k) =>
  starProfile.own.some(
    (o) =>
      o.startsWith('o:') && o.endsWith(':' + k) && resortOfSlot(o.split(':')[1]) === resortOfSlot(state.slot),
  )
    ? 0
    : AREAS[k].s;

// Kan området købes nu, eller kræver det et andet område først.
const canUnlockArea = (k) => !currentLevel() && !ownsArea(k) && (!AREAS[k].kr || ownsArea(AREAS[k].kr));

// De røde pæle, der viser grænsen for, hvor man må bygge.
let borderMesh = null;

// Skiltene med "Lås op" ved de områder, man kan købe.
let borderSigns = [];

// Sætter pæle langs grænsen og skilte ved de områder, der kan låses op.
function drawBorders() {
  removeFromScene(borderMesh);
  borderMesh = null;
  borderSigns.forEach((s) => scene.remove(s));
  borderSigns = [];
  if (currentLevel()) {
    return;
  }
  const builder = new ModelBuilder();
  const addPole = (x, z) => {
    const y = heightAt(x, z);
    builder.cyl(0.09, 0.11, 3, x, y - 0.3, z, 0xf4f6f7, 6);
    builder.cyl(0.12, 0.12, 0.5, x, y + 1.8, z, 0xd3222c, 6);
    builder.box(1, 0.6, 0.06, x + 0.55, y + 2.2, z, 0xd3222c);
  };
  const northEdge = ownsArea('gletsjer') ? -686 : ownsArea('nord') ? -526 : -346;
  for (const [k, e] of [
    ['vest', -1],
    ['øst', 1],
  ]) {
    if (!ownsArea(k)) {
      for (let z = 88; z > northEdge; z -= 22) {
        addPole(e * 227, z);
      }
    }
  }
  const k = ownsArea('nord') ? 'gletsjer' : 'nord';
  if (!ownsArea(k)) {
    for (let x = ownsArea('vest') ? -340 : -220; x <= (ownsArea('øst') ? 340 : 220); x += 22) {
      addPole(x, ownsArea('nord') ? -527 : -347);
    }
  }
  if (builder.p.length) {
    borderMesh = new three.Mesh(builder.geo(), modelMaterial);
    scene.add(borderMesh);
  }
  for (const k in AREAS) {
    if (canUnlockArea(k)) {
      const [x, z] = AREAS[k].at;
      const s = makeTextSign('Lås op: ' + AREAS[k].n, '#8a1650');
      s.position.set(x, heightAt(x, z) + 5, z);
      s.userData.omr = k;
      scene.add(s);
      borderSigns.push(s);
    }
  }
}

// Åbner kortet, hvis man trykker på et af skiltene med "Lås op".
function tapAreaSign(x, y, R1) {
  for (const s of borderSigns) {
    const q = toScreen(s.position.x, s.position.y + 1.5, s.position.z);
    if (q[2] < 1 && Math.abs(q[0] - x) < R1 * 2.6 && Math.abs(q[1] - y) < R1 * 1.2) {
      openSheet('kort');
      return true;
    }
  }
  return false;
}

// Betaler for et område, henter bjerget igen og flytter kameraet derhen.
function buyArea(areaId) {
  const area = AREAS[areaId];
  const starPrice = areaStarPrice(areaId);
  if (!canUnlockArea(areaId) || !canAfford(area.c) || starBalance() < starPrice) {
    return;
  }
  pay('Nye områder', area.c);
  if (starPrice) {
    starProfile.own.push('o:' + state.slot + ':' + areaId);
  }
  state.omr = [...(state.omr || []), areaId];
  saveMedals();
  saveGame(true);
  const savedGame = packGame();
  const savedView = { ...cameraView };
  closeSheet();
  loadGame(state.slot, savedGame);
  playing = true;
  Object.assign(cameraView, {
    x: area.at[0],
    z: area.at[1],
    dist: 260,
    yaw: areaId === 'vest' ? 0.6 : areaId === 'øst' ? -0.6 : 0,
  });
  if (areaId === 'vest') {
    cameraView.x = -290;
  }
  if (areaId === 'øst') {
    cameraView.x = 290;
  }
  if (areaId === 'nord') {
    cameraView.z = -430;
  }
  if (areaId === 'gletsjer') {
    cameraView.z = -600;
  }
  if (areaId === 'vest' || areaId === 'øst') {
    cameraView.z = -60;
  }
  updateSpeedButtons();
  updateHud();
  Lyd.fx('sejr');
  fireworkTime = 6;
  toast(`${area.n} er åbnet. Nu kan du bygge her`);
  saveGame(true);
}

// Finder en bygning, der står for tæt på punktet.
const hitsBuilding = (x, z, r) =>
  state.b.find((b) => b !== tool?.edit && distanceBetween(b.x, b.z, x, z) < BUILDING_TYPES[b.t].r + r);

// Er punktet på en løjpe, også dem der er gemt væk til en anden årstid.
const hitsPiste = (x, z, r) =>
  isInsideTrack(x, z, state.pistes, r) || (!!state.hvile?.length && isInsideTrack(x, z, state.hvile, r));

// Hvad står i vejen for en vej eller et spor? Stod det der i forvejen, må stien stadig rettes
// Finder alt, der er i vejen for en vej, en sti, et spor eller et transportbånd.
function pathErrors(path, pathType) {
  // Hvor sporet går på bro eller i tunnel, er der ikke noget i vejen
  const samples = path.over?.length ? path.s.filter((q) => !isCrossedAt(path, q.d)) : path.s;
  const pathInfo = PATH_TYPES[pathType];
  const o = [];
  if (path.s.some((q) => !isInBuildArea([q.x, q.z]) && !isOnPlatform(q.x, q.z))) {
    o.push('Uden for området, eller ikke låst op endnu');
  }
  if (path.trang) {
    o.push('Her er ikke plads til broen eller tunnelen. Træk den længere ud på begge sider');
  }
  if (samples.some((q, i) => i % 2 === 0 && hitsBuilding(q.x, q.z, pathInfo.w / 2 - 1))) {
    o.push('En bygning står i vejen' + (path.kryds ? '' : '. Vælg Bro eller Tunnel'));
  }
  const crossing =
    pathType !== 'vandre' && samples.find((q, i) => i % 2 === 0 && hitsPiste(q.x, q.z, 0));
  if (crossing) {
    const piste = state.pistes.find((other) => isInsideTrack(crossing.x, crossing.z, [other]));
    o.push(
      (piste ? `${piste.name} ligger i vejen. ` : '') +
        (pathType === 'lang' ? 'Sporet' : pathType === 'baand' ? 'Båndet' : pathInfo.name + (pathInfo.name.endsWith('e') ? 'n' : 'en')) +
        ' kan ikke krydse en løjpe' +
        (path.kryds ? '' : '. Vælg Bro eller Tunnel'),
    );
  }
  if (
    pathType === 'baand' &&
    streets().some((o) => o.t === 'bil' && samples.some((q) => isInsideTrack(q.x, q.z, [o], 0.5)))
  ) {
    o.push(
      'Båndet kan ikke krydse en bilvej. ' +
        (path.kryds ? 'Træk det længere ud på begge sider, så der er plads' : 'Vælg Bro eller Tunnel'),
    );
  }
  if (
    samples.some((q) => Math.abs(q.sl) > (pathType === 'lang' ? 0.26 : pathType === 'vandre' ? 0.8 : 0.38))
  ) {
    o.push(
      pathType === 'vandre'
        ? 'Her er for stejlt at gå. Sving på tværs af bjerget'
        : pathType === 'lang'
          ? 'For stejlt til langrend. Hold dig til de flade steder'
          : pathType === 'baand'
            ? 'Her er for stejlt til et transportbånd. Byg en lift i stedet'
            : 'Her er for stejlt til en vej',
    );
  }
  if (
    state.lifts.some((l) =>
      samples.some((q) => distanceBetween(q.x, q.z, ...l.a) < 4 || distanceBetween(q.x, q.z, ...l.b) < 4),
    )
  ) {
    o.push('En lift står i vejen');
  }
  return o;
}

// Huse retter sig ind efter nærmeste vej eller sti: facaden vender lige ud mod vejen, og huset rykker helt hen til kanten
// Skal bygningen vende mod vejen. Gælder ikke bl.a. træer, bål og skihop.
const canFaceRoad = (b) =>
  !['flad', 'snemand', 'traeer', 'baal', 'kanon'].includes(b) && !BUILDING_TYPES[b].hop;

// Finder nærmeste vej og regner ud, hvor huset skal stå, og hvordan det skal vende.
function nearestRoadFacing(x, z, houseType, reach, roads = streets()) {
  if (!canFaceRoad(houseType)) {
    return null;
  }
  const houseRadius = BUILDING_TYPES[houseType].r;
  let best = null;
  let bestDist = 1e9;
  for (const p of roads) {
    if (p.t === 'lang' || p.t === 'baand' || p.t === 'vandre') {
      continue;
    }
    for (let i = 0; i < p.s.length - 1; i++) {
      const a = p.s[i];
      const b = p.s[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const u = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1));
      const px = a.x + dx * u;
      const pz = a.z + dz * u;
      const d = distanceBetween(px, pz, x, z) - p.w / 2;
      if (d < bestDist) {
        bestDist = d;
        best = { p, px, pz, tx: a.tx, tz: a.tz, d };
      }
    }
  }
  if (!best || bestDist > houseRadius * 0.7 + reach) {
    return null;
  }
  let normalX = -best.tz;
  let normalZ = best.tx;
  const side = (x - best.px) * normalX + (z - best.pz) * normalZ;
  if (side < 0) {
    normalX = -normalX;
    normalZ = -normalZ;
  }
  return {
    r: Math.atan2(-normalX, -normalZ),
    x: best.px + normalX * (best.p.w / 2 + houseRadius * 0.66 + 0.4),
    z: best.pz + normalZ * (best.p.w / 2 + houseRadius * 0.66 + 0.4),
    d: best.d,
  };
}

// Drejer og flytter det hus, man er ved at bygge, hen til vejen, hvis der er plads.
function alignGhostToRoad(t) {
  const q = nearestRoadFacing(...t.at, t.t, 6.5);
  t.vej = !!q;
  if (!q) {
    return;
  }
  t.r = q.r;
  const før = t.at;
  if (q.d < BUILDING_TYPES[t.t].r * 0.66 + 5) {
    t.at = [q.x, q.z];
    if (
      (hitsBuilding(q.x, q.z, BUILDING_TYPES[t.t].r * 0.85) &&
        !hitsBuilding(...før, BUILDING_TYPES[t.t].r * 0.85)) ||
      hitsPiste(q.x, q.z, BUILDING_TYPES[t.t].r * 0.7)
    ) {
      t.at = før;
    }
  }
}

// Drejer alle huse langs en vej, så de vender mod den.
function alignHousesToRoad(p) {
  let n = 0;
  for (const b of state.b) {
    const q = nearestRoadFacing(b.x, b.z, b.t, 6.5, [p]);
    if (!q) {
      continue;
    }
    const a = Math.atan2(Math.sin(q.r - b.r), Math.cos(q.r - b.r));
    if (Math.abs(a) < 0.05) {
      continue;
    }
    b.r = q.r;
    buildBuildingMesh(b);
    n++;
  }
  if (n) {
    refreshNetwork();
    saveGame();
  }
  return n;
}

// Tæller husene langs en vej, der ikke vender rigtigt mod den.
const countCrookedHouses = (p) =>
  state.b.filter((b) => {
    const q = nearestRoadFacing(b.x, b.z, b.t, 6.5, [p]);
    return q && Math.abs(Math.atan2(Math.sin(q.r - b.r), Math.cos(q.r - b.r))) > 0.05;
  }).length;
