/*
  Alt det, der gør byen levende: pynt, fyrværkeri, bus, biler, snefnug og skilte.
  Her er også rummene, man kan kigge ind i, og gæsterne på terrasser, skøjtebane, i bad og i karrusel.
  openInterior har b (huset), m (rummet), sæ (siddepladserne) og tj (dem, der står bag disken).
*/

// Tegning
// Pynten i byen lige nu, eller ingenting.
let decorationMesh = null;

// Hvilken pynt der står fremme og hvor, så den kun laves om ved ændringer.
let decorationKey = '';

// Julemandens slæde. Den laves først, når den skal bruges.
let santa = null;

// Sætter pynt op til jul, vinter og påske på et frit sted i byen.
function decorate() {
  const phaseKey = phase().k;
  const theme = { jul: 'jul', vinter: 'vinter', påske: 'påske' }[phaseKey] || '';
  const decorationSpot = [
    [9, 86],
    [-9, 60],
    [9, 60],
    [-9, 87],
    [20, 86],
    [-20, 60],
    [22, 60],
    [34, 86],
  ].find(
    ([x, z]) =>
      !state.b.some(
        (building) => distanceBetween(building.x, building.z, x, z) < BUILDING_TYPES[building.t].r + 3.6,
      ) &&
      !isInsideTrack(x, z, state.paths, 3) &&
      !state.pistes.some((q) => isInsideTrack(x, z, [q], 3)) &&
      !state.lifts.some((lift) => distanceBetween(x, z, ...lift.a) < 10),
  );
  const q = state.slot + theme + (decorationSpot || '');
  if (q === decorationKey) {
    return;
  }
  decorationKey = q;
  if (decorationMesh) {
    removeFromScene(decorationMesh);
  }
  decorationMesh = theme ? seasonDecorMesh(theme, decorationSpot) : null;
  if (decorationMesh) {
    scene.add(decorationMesh);
  }
}

// Antal lysende prikker i fyrværkeriet.
const FIREWORK_POINTS = 900;

// Sted og farve for alle prikker i fyrværkeriet.
const fireworkGeometry = new three.BufferGeometry();

fireworkGeometry.setAttribute(
  'position',
  new three.BufferAttribute(new Float32Array(FIREWORK_POINTS * 3), 3),
);

fireworkGeometry.setAttribute('color', new three.BufferAttribute(new Float32Array(FIREWORK_POINTS * 3), 3));

// Selve fyrværkeriet på skærmen.
let fireworkMesh = null;

// Hvor længe der endnu skal være fyrværkeri efter en sejr.
let fireworkTime = 0;

// Sidste brag fra hver raket, så lyden kun kommer én gang.
let lastBursts = [];

// Tegner raketter efter sejre og sent om aftenen på vinterens tiende dag.
function drawFireworks() {
  const isActive =
    fireworkTime > 0 ||
    (phase().k === 'jul' && dayOfSeason() === 10 && (state.h > 20.5 || state.h < 1) && playing);
  if (!fireworkMesh) {
    fireworkMesh = new three.Points(
      fireworkGeometry,
      new three.PointsMaterial({
        size: 2.2,
        map: softDotTexture,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: three.AdditiveBlending,
        fog: false,
      }),
    );
    fireworkMesh.frustumCulled = false;
    fireworkMesh.renderOrder = 25;
    scene.add(fireworkMesh);
  }
  fireworkMesh.visible = isActive;
  if (!isActive) {
    return;
  }
  const positions = fireworkGeometry.attributes.position.array;
  const colors = fireworkGeometry.attributes.color.array;
  const rocketCount = 6;
  const sparksPerRocket = FIREWORK_POINTS / rocketCount;
  for (let rocket = 0; rocket < rocketCount; rocket++) {
    const cycle = animationTime / 2.6 + rocket / rocketCount;
    const burstNumber = Math.floor(cycle);
    const progress = cycle - burstNumber;
    const x = (hash(burstNumber, rocket, 1) - 0.5) * 130 + cameraView.x * 0.4;
    const z = 20 + (hash(burstNumber, rocket, 2) - 0.5) * 80;
    const y = 48 + hash(burstNumber, rocket, 3) * 26;
    const burstRadius = 13 + hash(burstNumber, rocket, 4) * 9;
    const isRising = progress < 0.22;
    tempColorB.setHSL(hash(burstNumber, rocket, 5), 0.9, 0.6);
    if (!isRising && lastBursts[rocket] !== burstNumber) {
      lastBursts[rocket] = burstNumber;
      Lyd.fx('bom', 0.7);
    }
    for (let i = 0; i < sparksPerRocket; i++) {
      const offset = (rocket * sparksPerRocket + i) * 3;
      if (isRising) {
        const v = progress / 0.22 - (i / sparksPerRocket) * 0.12;
        positions[offset] = x;
        positions[offset + 1] = Math.max(0, y * (1 - (1 - v) * (1 - v)));
        positions[offset + 2] = z;
        const brightness = i < 18 ? 1 - i / 18 : 0;
        colors[offset] = brightness;
        colors[offset + 1] = brightness * 0.8;
        colors[offset + 2] = brightness * 0.5;
      } else {
        const v = (progress - 0.22) / 0.78;
        const angle = i * 2.39996;
        const sparkHeight = 1 - (2 * (i + 0.5)) / sparksPerRocket;
        const ringRadius = Math.sqrt(1 - sparkHeight * sparkHeight);
        const spread = burstRadius * (1 - Math.pow(1 - v, 3));
        positions[offset] = x + Math.cos(angle) * ringRadius * spread;
        positions[offset + 1] = y + sparkHeight * spread - v * v * 9;
        positions[offset + 2] = z + Math.sin(angle) * ringRadius * spread;
        const brightness =
          (1 - v) * (v > 0.6 && hash(i, burstNumber, Math.floor(animationTime * 20) % 9) > 0.5 ? 0.3 : 1);
        colors[offset] = tempColorB.r * brightness;
        colors[offset + 1] = tempColorB.g * brightness;
        colors[offset + 2] = tempColorB.b * brightness;
      }
    }
  }
  fireworkGeometry.attributes.position.needsUpdate = fireworkGeometry.attributes.color.needsUpdate = true;
}

// Lader julemanden flyve over byen om aftenen på vinterens ottende dag.
function drawSleigh() {
  const on = playing && phase().k === 'jul' && dayOfSeason() === 8 && state.h > 16.5 && state.h < 23.9;
  if (!on) {
    if (santa) {
      santa.visible = false;
    }
    return;
  }
  if (!santa) {
    santa = santaMesh();
    scene.add(santa);
  }
  santa.visible = true;
  const a = animationTime * 0.16;
  const x = Math.cos(a) * 95;
  const z = 10 + Math.sin(a) * 70;
  santa.position.set(x, Math.max(48, heightAt(x, z) + 26) + Math.sin(animationTime) * 2, z);
  santa.rotation.set(0, Math.atan2(-Math.sin(a) * 95, Math.cos(a) * 70), 0);
}

// Bussen, som den ser ud.
const busMesh = new three.Group();

busMesh.add(
  new three.Mesh(
    buildGeometry((b) => {
      b.rb(10, 2.8, 2.7, 0, 0.6, 0, 0xf0b323, 0.35);
      b.rb(10.08, 0.95, 2.5, 0, 1.95, 0, 0x20384c, 0.1);
      for (let i = 0; i < 5; i++) {
        b.rb(1.5, 0.95, 2.78, -3.8 + i * 1.8, 1.95, 0, 0x20384c, 0.1);
      }
      b.rb(9.6, 0.4, 2.45, 0, 3.25, 0, SNOW, 0.18);
      for (const x of [-3.3, 3.3]) {
        for (const s of [-1, 1]) {
          b.at(
            new three.CylinderGeometry(0.55, 0.55, 0.3, 10),
            0x222222,
            x,
            0.55,
            s * 1.25,
            0,
            0,
            Math.PI / 2,
          );
        }
      }
    }),
    modelMaterial,
  ),
);

busMesh.children[0].castShadow = true;

scene.add(busMesh);

// Formen på en pistemaskine.
const groomerGeometry = buildGeometry((b) => addGroomerShape(b, 0, 0, 0));

// Så mange pistemaskiner kan der højst tegnes på én gang.
const MAX_GROOMERS = 24;

// Tegner alle pistemaskiner på én gang.
const groomerMeshes = new three.InstancedMesh(groomerGeometry, modelMaterial, MAX_GROOMERS);

groomerMeshes.castShadow = true;

groomerMeshes.frustumCulled = false;

groomerMeshes.count = 0;

scene.add(groomerMeshes);

// Lygterne på pistemaskinerne. De bliver kun tegnet, når det er mørkt.
const groomerLamps = new three.InstancedMesh(buildGeometry(addGroomerLamps), glowMaterial, MAX_GROOMERS);

// Lyset fra maskinernes lygter hen over sneen. Det er kraftigst ved maskinen og forsvinder udad.
const groomerBeams = new three.InstancedMesh(
  (() => {
    const builder = new ModelBuilder();
    const near = new three.Color(0x8a7448);
    const dark = new three.Color(0x000000);
    const middle = new three.Color(0x453a24);
    const point = (x, z) => vector3(x, 0.35, z);
    for (const s of [-1, 1]) {
      builder.tri(point(0, 3.1), point(s * 2.2, 3.1), point(s * 4.2, 9), near, dark, dark);
      builder.tri(point(0, 3.1), point(s * 4.2, 9), point(0, 9), near, dark, middle);
      builder.tri(point(0, 9), point(s * 4.2, 9), point(s * 4.5, 16), middle, dark, dark);
      builder.tri(point(0, 9), point(s * 4.5, 16), point(0, 18), middle, dark, dark);
    }
    return builder.geo();
  })(),
  new three.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: three.AdditiveBlending,
    depthWrite: false,
    side: three.DoubleSide,
    fog: false,
  }),
  MAX_GROOMERS,
);

for (const mesh of [groomerLamps, groomerBeams]) {
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.count = 0;
  scene.add(mesh);
}

groomerBeams.renderOrder = 3;

// Formen på en bil.
const carGeometry = buildGeometry((b) => {
  b.rb(1.9, 0.75, 4.2, 0, 0.35, 0, SNOW, 0.25);
  b.rb(1.65, 0.7, 2.3, 0, 1, -0.2, 0x20384c, 0.22);
  b.rb(1.5, 0.16, 2, 0, 1.62, -0.2, 0xf4f9fd, 0.07);
  for (const x of [-0.9, 0.9]) {
    for (const z of [-1.3, 1.3]) {
      b.at(new three.CylinderGeometry(0.38, 0.38, 0.25, 10), 0x222222, x, 0.38, z, 0, Math.PI / 2);
    }
  }
  for (const s of [-1, 1]) {
    b.box(0.35, 0.18, 0.05, s * 0.6, 0.75, 2.1, 0xfff3c4);
  }
});

// Tegner bilerne på vejene på én gang.
const roadCarMeshes = new three.InstancedMesh(carGeometry, modelMaterial, 24);

roadCarMeshes.castShadow = true;

roadCarMeshes.frustumCulled = false;

roadCarMeshes.setColorAt(0, new three.Color(1, 1, 1));

scene.add(roadCarMeshes);

// Lader biler køre på hovedvejen og frem og tilbage på byens veje.
function drawRoadCars() {
  let carCount = 0;
  const placeCar = (x, z, yaw, i, y = heightAt(x, z), pitch = 0) => {
    if (carCount >= 24) {
      return;
    }
    dummyObject.position.set(x, y + 0.12, z);
    dummyObject.rotation.order = 'YXZ';
    dummyObject.rotation.set(pitch, yaw, 0);
    dummyObject.scale.setScalar(1);
    dummyObject.updateMatrix();
    dummyObject.rotation.order = 'XYZ';
    roadCarMeshes.setMatrixAt(carCount, dummyObject.matrix);
    roadCarMeshes.setColorAt(
      carCount++,
      tempColorB.set(['#d3222c', '#4c86c6', '#f1f3f5', '#f0b323', '#5b6670', '#3d8f6a'][i % 6]),
    );
  };
  for (let i = 0; i < 4; i++) {
    placeCar(
      -worldLeft - 10 - ((animationTime * (13 + i) + i * 131) % (worldWidth - 20)),
      101.8,
      -Math.PI / 2,
      i,
    );
  }
  state.paths.forEach((carRoad, roadIndex) => {
    if (carRoad.t !== 'bil') {
      return;
    }
    for (let i = 0; i < Math.max(1, (carRoad.len / 45) | 0); i++) {
      const roadLength = carRoad.len;
      const travelled = (animationTime * 7 + i * 45 + roadIndex * 17) % (2 * roadLength);
      const isForward = travelled < roadLength;
      const along = isForward ? travelled : 2 * roadLength - travelled;
      // Biler inde i en tunnel bliver ikke tegnet
      if (isInTunnel(carRoad, along)) {
        continue;
      }
      pointOnPiste(carRoad, along, curvePoint);
      const direction = isForward ? 1 : -1;
      const x = curvePoint.x - curvePoint.tz * 1.5 * direction;
      const z = curvePoint.z + curvePoint.tx * 1.5 * direction;
      placeCar(
        x,
        z,
        Math.atan2(curvePoint.tx * direction, curvePoint.tz * direction),
        i + roadIndex,
        trackSurfaceHeight(carRoad, along, x, z),
        Math.atan((trackLift(carRoad, along - direction) - trackLift(carRoad, along + direction)) / 2),
      );
    }
  });
  roadCarMeshes.count = carCount;
  roadCarMeshes.instanceMatrix.needsUpdate = true;
  roadCarMeshes.instanceColor.needsUpdate = true;
}

// Antal snefnug.
const FLAKE_COUNT = 700;

// Hvert snefnugs tilfældige plads omkring kameraet.
const flakeOffsets = new Float32Array(FLAKE_COUNT * 3).map(() => Math.random());

// Snefnuggenes steder, som skærmkortet tegner efter.
const flakeGeometry = new three.BufferGeometry();

flakeGeometry.setAttribute('position', new three.BufferAttribute(new Float32Array(FLAKE_COUNT * 3), 3));

// Et blødt, rundt billede, der bruges til sne, røg og fyrværkeri.
const softDotTexture = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.5, '#fffc');
  g.addColorStop(1, '#fff0');
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  return new three.CanvasTexture(c);
})();

// Snefnuggene i luften.
const flakes = new three.Points(
  flakeGeometry,
  new three.PointsMaterial({
    size: 0.85,
    map: softDotTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.95,
  }),
);

flakes.frustumCulled = false;

flakes.renderOrder = 22;

scene.add(flakes);

// Antal prikker i sneen fra snekanoner og snefræsere.
const SPRAY_COUNT = 420;

// Stederne for prikkerne i sneen fra kanonerne.
const sprayGeometry = new three.BufferGeometry();

sprayGeometry.setAttribute('position', new three.BufferAttribute(new Float32Array(SPRAY_COUNT * 3), 3));

// Sneen, der sprøjter ud af snekanoner og snefræsere.
const spray = new three.Points(
  sprayGeometry,
  new three.PointsMaterial({
    size: 1.9,
    map: softDotTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
    color: 0xeaf5ff,
  }),
);

spray.frustumCulled = false;

spray.renderOrder = 21;

scene.add(spray);

// Laver et rundt mærke med udråbstegn i en valgt farve.
const createAlertMaterial = (color) =>
  new three.SpriteMaterial({
    toneMapped: false,
    map: (() => {
      const iconCanvas = document.createElement('canvas');
      iconCanvas.width = iconCanvas.height = 64;
      const context = iconCanvas.getContext('2d');
      context.fillStyle = color;
      context.beginPath();
      context.arc(32, 28, 25, 0, 7);
      context.fill();
      context.beginPath();
      context.moveTo(22, 48);
      context.lineTo(42, 48);
      context.lineTo(32, 63);
      context.fill();
      context.fillStyle = '#fff';
      context.font = '700 38px sans-serif';
      context.textAlign = 'center';
      context.fillText('!', 32, 42);
      const texture = new three.CanvasTexture(iconCanvas);
      texture.colorSpace = three.SRGBColorSpace;
      return texture;
    })(),
    depthTest: false,
    sizeAttenuation: false,
  });

// Et udråbstegn i hver farve efter, hvor alvorligt det er.
const alertMaterials = INJURY_COLORS.map(createAlertMaterial);

// De 26 mærker, der kan vises over ulykker, laviner og lifte, der ikke virker.
const alerts = Array.from({ length: 26 }, () => {
  const s = new three.Sprite(alertMaterials[3]);
  s.center.set(0.5, 0);
  s.visible = false;
  s.renderOrder = 9;
  scene.add(s);
  return s;
});

// De runde nummerskilte ved toppen af løjperne.
const signs = [];

// Færdige billeder af nummerskiltene, så de kun tegnes én gang.
const signTextures = {};

// Tegner et skilt med løjpens nummer og farve. Yndlingsløjpen får guldkant.
function runNumberTexture(runNumber, colorIndex, isFavorite) {
  const cacheKey = runNumber + '_' + colorIndex + (isFavorite ? 'f' : '');
  if (signTextures[cacheKey]) {
    return signTextures[cacheKey];
  }
  const signCanvas = document.createElement('canvas');
  signCanvas.width = signCanvas.height = 96;
  const context = signCanvas.getContext('2d');
  context.fillStyle = isFavorite ? '#e2a71e' : '#fff';
  context.beginPath();
  context.arc(48, 48, 46, 0, 7);
  context.fill();
  context.fillStyle = ['#1f8f4d', '#1c6fd0', '#d3222c', '#20242a', '#e8791c'][colorIndex];
  context.beginPath();
  context.arc(48, 48, 39, 0, 7);
  context.fill();
  context.fillStyle = '#fff';
  context.font = '700 ' + (runNumber > 9 ? 40 : 50) + 'px Barlow,sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(runNumber, 48, 51);
  const texture = new three.CanvasTexture(signCanvas);
  texture.colorSpace = three.SRGBColorSpace;
  return (signTextures[cacheKey] = texture);
}

// Kig indenfor: taget løftes af, og man ser gæsterne ved bordene
// Rød til redderes jakker.
const COLOR_RED = new three.Color(0xd3222c);

// Sort til fotografer, bukser og sko.
const COLOR_BLACK = new three.Color(0x23272d);

// Hvid til redderes hjelme og personalet indendørs.
const COLOR_WHITE = new three.Color(0xf4f6f7);

// Hårfarver til dem, der ikke har hjelm på.
const HAIR_COLORS = [0x3a2a1e, 0x6b4a2f, 0xc9a25e, 0x1f1a17, 0x8a3b1c, 0xb8b2aa].map(
  (c) => new three.Color(c),
);

// Bredde og dybde på de huse, man kan kigge ind i.
const INTERIOR_SIZES = {
  cafe: { w: 6, d: 5 },
  restaurant: { w: 10, d: 7 },
  bar: { w: 7, d: 6 },
  bageri: { w: 6, d: 5.5 },
};

// Det hus, der er kigget ind i lige nu, med rum og siddepladser.
let openInterior = null;

// Lægger taget på igen og viser huse og træer som før.
function closeInterior() {
  if (!openInterior) {
    return;
  }
  removeFromScene(openInterior.m);
  for (const b of state.b) {
    if (b.mesh) {
      b.mesh.visible = true;
    }
  }
  clearTrees();
  openInterior = null;
}

// Løfter taget af et hus og viser rummet med disk, pejs og borde.
function showInterior(building) {
  closeInterior();
  const roomSize = INTERIOR_SIZES[building.t];
  const builder = new ModelBuilder();
  const roomWidth = roomSize.w;
  const roomDepth = roomSize.d;
  const seats = [];
  const woodColor = 0xb98a58;
  const wallColor = building.t === 'bar' ? 0x7d4b2c : building.t === 'bageri' ? 0xf3dcc0 : 0xead9bf;
  builder.box(roomWidth + 0.3, 5.2, roomDepth + 0.3, 0, -4, 0, 0x9a948c);
  for (let i = 0; i < roomWidth * 2; i++) {
    builder.box(0.48, 0.06, roomDepth, -roomWidth / 2 + 0.25 + i * 0.5, 1.2, 0, i % 2 ? 0xc39a68 : woodColor);
  }
  builder.box(roomWidth, 2.5, 0.22, 0, 1.2, -roomDepth / 2, wallColor);
  for (const s of [-1, 1]) {
    builder.box(0.22, 2.5, roomDepth, (s * roomWidth) / 2, 1.2, 0, wallColor);
  }
  for (const s of [-1, 1]) {
    builder.box(roomWidth / 2 - 0.9, 0.9, 0.22, s * (roomWidth / 4 + 0.45), 1.2, roomDepth / 2, wallColor);
  }
  for (const x of [-roomWidth / 3, roomWidth / 3]) {
    builder.box(1.3, 1, 0.26, x, 2.15, -roomDepth / 2, 0x9fd0ea);
  }
  // Disk og hylder
  builder.box(
    roomWidth * 0.62,
    1,
    0.7,
    0,
    1.2,
    -roomDepth / 2 + 1.1,
    building.t === 'bar' ? 0x5f3b25 : 0x8a5a35,
  );
  builder.box(roomWidth * 0.64, 0.09, 0.86, 0, 2.2, -roomDepth / 2 + 1.1, 0xd9b07a);
  for (let i = 0; i < 9; i++) {
    builder.cyl(
      0.07,
      0.08,
      0.36,
      -roomWidth * 0.26 + i * roomWidth * 0.065,
      2.9,
      -roomDepth / 2 + 0.25,
      [0x1f8f4d, 0xd3222c, 0xf0b323, 0x1c6fd0, 0xffffff][i % 5],
      6,
    );
  }
  builder.box(roomWidth * 0.62, 0.07, 0.32, 0, 2.83, -roomDepth / 2 + 0.25, 0x8a5a35);
  // Pejs i hjørnet
  builder.box(0.9, 1.9, 0.9, -roomWidth / 2 + 0.6, 1.2, -roomDepth / 2 + 0.7, 0x8d8a86);
  builder.box(0.5, 0.6, 0.12, -roomWidth / 2 + 0.6, 1.35, -roomDepth / 2 + 1.18, 0xff8a2a);
  const placeTable = (x, z) => {
    builder.cyl(0.48, 0.48, 0.09, x, 1.98, z, 0xd9b07a, 12);
    builder.cyl(0.06, 0.06, 0.8, x, 1.2, z, 0x555555, 6);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + 0.785;
      const chairX = x + Math.cos(a) * 0.9;
      const chairZ = z + Math.sin(a) * 0.9;
      builder.box(0.44, 0.42, 0.44, chairX, 1.2, chairZ, 0x7a4a2b, -a);
      seats.push([chairX, chairZ, Math.atan2(x - chairX, z - chairZ), 1]);
      builder.cyl(
        0.07,
        0.06,
        0.17,
        x + Math.cos(a) * 0.28,
        2.07,
        z + Math.sin(a) * 0.28,
        [0xffffff, 0xf0b323, 0xd3222c][k % 3],
        7,
      );
    }
  };
  const tablesAcross = building.t === 'restaurant' ? 4 : 2;
  const firstRowZ = -roomDepth / 2 + 2.7;
  const tableRows = building.t === 'bar' ? 1 : 2;
  for (let j = 0; j < tableRows; j++) {
    for (let i = 0; i < tablesAcross; i++) {
      placeTable(
        ((i - (tablesAcross - 1) / 2) * (roomWidth - 1.2)) / tablesAcross,
        firstRowZ + ((j * (roomDepth / 2 - 0.9 - firstRowZ)) / Math.max(1, tableRows - 1)) * 0.98,
      );
    }
  }
  if (building.t === 'bar') {
    for (let i = 0; i < 14; i++) {
      seats.push([
        -roomWidth / 2 + 0.7 + ((i % 7) * (roomWidth - 1.4)) / 6,
        roomDepth / 2 - (i < 7 ? 1.9 : 0.8),
        i,
        0,
      ]);
    }
  }
  for (let i = -2; i < 3; i++) {
    const [x, z] = [(i * roomWidth) / 5.5, roomDepth / 2 - 0.15];
    builder.cyl(0.09, 0.09, 0.16, x, 3.3, z - roomDepth * 0.35, 0xffe9a8, 6);
  }
  // Terrassen udenfor er der stadig
  if (building.t === 'restaurant') {
    builder.box(11, 0.5, 4.6, 0, -0.1, 6, woodColor);
    for (const x of [-3.8, 0, 3.8]) {
      addTable(builder, x, 6.2, 0xc9302c);
    }
  } else if (building.t === 'cafe') {
    for (const x of [-2.6, 2.6]) {
      addTable(builder, x, 4.6, 0xe2a12c);
    }
  } else if (building.t === 'bar') {
    builder.box(5, 1.1, 0.8, 0, 0, 5, 0x5f3b25);
    builder.box(5.3, 0.15, 1.1, 0, 1.1, 5, 0xd9b07a);
  }
  const roomMesh = new three.Mesh(builder.geo(), modelMaterial);
  roomMesh.castShadow = roomMesh.receiveShadow = true;
  roomMesh.position.set(building.x, building.y, building.z);
  roomMesh.rotation.y = building.r;
  scene.add(roomMesh);
  openInterior = {
    b: building,
    m: roomMesh,
    sæ: seats,
    tj: [
      [-roomWidth * 0.15, -roomDepth / 2 + 0.55, 0],
      [roomWidth * 0.18, -roomDepth / 2 + 0.55, 0],
    ],
  };
  cameraView.x = building.x;
  cameraView.z = building.z + 1;
  cameraView.dist = 30;
  cameraView.yaw = Math.atan2(Math.sin(building.r), Math.cos(building.r));
}

// Liv på skøjtebanen, i friluftsbadet og i karrusellen
// Jakkefarver til de ekstra figurer på skøjtebanen og i karrusellen.
const SKATER_JACKET_COLORS = JACKET_COLORS.map((c) => new three.Color(c));

// Karrusellens dele: tag og gulv, lamper og to sæt heste.
let carouselParts = null;

// Om karrusellen skal køre. Den holder stille om natten og i storm.
const carouselTargetSpeed = () => (state.h > 7.5 && state.h < 22.5 && state.wx !== 'storm' ? 1 : 0);

// Hvor langt karrusellen er drejet.
let carouselAngle = 0;

// Karrusellens fart lige nu. Den ændrer sig blødt.
let carouselSpeed = 0;

// Hvornår skøjtebane og karrusel sidst blev tegnet.
let lastLifeTime = 0;

// Bygger den del af karrusellen, der drejer, og sætter den på huset.
function addCarouselParts(building) {
  if (!carouselParts) {
    const frameBuilder = new ModelBuilder();
    const lampBuilder = new ModelBuilder();
    frameBuilder.cyl(4.05, 4.05, 0.08, 0, 0.42, 0, 0xf6e3b4, 24);
    for (let i = 0; i < 8; i++) {
      const angle = ((i + 0.5) * Math.PI) / 4;
      frameBuilder.box(
        1.3,
        0.03,
        0.16,
        Math.cos(angle) * 3.1,
        0.5,
        Math.sin(angle) * 3.1,
        i % 2 ? 0xd3222c : 0x1c6fd0,
        -angle,
      );
    }
    frameBuilder.cyl(0.5, 0.6, 4.2, 0, 0.4, 0, 0xf0b323, 12);
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      frameBuilder.box(
        0.08,
        2.4,
        0.42,
        Math.cos(angle) * 0.58,
        1.1,
        Math.sin(angle) * 0.58,
        i % 2 ? 0xd3222c : 0xf4f6f7,
        -angle,
      );
    }
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      const roofColor = new three.Color(i % 2 ? 0xf4f6f7 : 0xd3222c);
      const p = vector3(0, 6.4, 0);
      const q = vector3(Math.cos(angle) * 4.5, 4.5, Math.sin(angle) * 4.5);
      const z = vector3(Math.cos(angle + Math.PI / 6) * 4.5, 4.5, Math.sin(angle + Math.PI / 6) * 4.5);
      frameBuilder.tri(p, z, q, roofColor, roofColor, roofColor);
      frameBuilder.tri(p, q, z, roofColor, roofColor, roofColor);
      frameBuilder.at(
        new three.SphereGeometry(0.26, 8, 6),
        i % 2 ? 0xd3222c : 0xf0b323,
        (q.x + z.x) / 2,
        4.42,
        (q.z + z.z) / 2,
      );
      lampBuilder.at(new three.SphereGeometry(0.14, 6, 5), SNOW, q.x, 4.4, q.z);
    }
    frameBuilder.at(new three.SphereGeometry(0.35, 10, 8), 0xf0b323, 0, 6.6, 0);
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      frameBuilder.cyl(0.05, 0.05, 4.05, Math.cos(angle) * 3.1, 0.4, Math.sin(angle) * 3.1, 0xf0b323, 6);
    }
    const horseGeometries = [0, 1].map((o) => {
      const horseBuilder = new ModelBuilder();
      for (let i = o; i < 8; i += 2) {
        const angle = (i * Math.PI) / 4;
        const x = Math.cos(angle) * 3.1;
        const z = Math.sin(angle) * 3.1;
        const y = 1.3;
        const horseColor = [0xf4f6f7, 0x8a5a35, 0x27313c, 0xd9b07a][(i >> 1) % 4];
        const forwardX = -Math.sin(angle);
        const forwardZ = Math.cos(angle);
        horseBuilder.at(
          new three.CapsuleGeometry(0.32, 0.9, 3, 8),
          horseColor,
          x,
          y + 0.2,
          z,
          -angle,
          0,
          Math.PI / 2,
        );
        horseBuilder.at(
          new three.CapsuleGeometry(0.17, 0.42, 3, 8),
          horseColor,
          x + forwardX * 0.75,
          y + 0.75,
          z + forwardZ * 0.75,
          -angle,
          0,
          0.5,
        );
        horseBuilder.at(
          new three.CapsuleGeometry(0.14, 0.28, 3, 7),
          horseColor,
          x + forwardX * 1.02,
          y + 1.02,
          z + forwardZ * 1.02,
          -angle,
          0,
          1.35,
        );
        horseBuilder.rb(
          0.56,
          0.16,
          0.52,
          x,
          y + 0.44,
          z,
          [0xd3222c, 0x1c6fd0, 0x7a3fa0, 0x1f8f4d][(i >> 1) % 4],
          0.06,
          -angle,
        );
        horseBuilder.at(
          new three.SphereGeometry(0.15, 7, 5),
          0xf0b323,
          x - forwardX * 0.85,
          y + 0.25,
          z - forwardZ * 0.85,
        );
        for (const e of [-1, 1]) {
          for (const s of [-1, 1]) {
            horseBuilder.beam(
              vector3(
                x + forwardX * 0.4 * e + Math.cos(angle) * 0.18 * s,
                y,
                z + forwardZ * 0.4 * e + Math.sin(angle) * 0.18 * s,
              ),
              vector3(
                x + forwardX * 0.62 * e + Math.cos(angle) * 0.18 * s,
                y - 0.62,
                z + forwardZ * 0.62 * e + Math.sin(angle) * 0.18 * s,
              ),
              0.07,
              horseColor,
            );
          }
        }
      }
      return horseBuilder.geo();
    });
    carouselParts = [frameBuilder.geo(), lampBuilder.geo(), ...horseGeometries];
    carouselParts.forEach((g) => (g.userData.fælles = true));
  }
  const spinGroup = new three.Group();
  const partMeshes = carouselParts.map((g, i) => {
    const m = new three.Mesh(g, i === 1 ? windowMaterial : modelMaterial);
    m.castShadow = i !== 1;
    spinGroup.add(m);
    return m;
  });
  spinGroup.position.y = 0.02;
  building.mesh.add(spinGroup);
  building.spin = spinGroup;
  building.hest = [partMeshes[2], partMeshes[3]];
}

// Hudfarver til gæsterne i friluftsbadet.
const SWIMMER_SKIN_COLORS = [0xf0bd98, 0xe0a87e, 0xc98d62, 0xf6cdae].map((c) => new three.Color(c));

// Tegner gæster, der skøjter, svømmer eller rider i karrusellen.
function drawRinkAndCarousel() {
  const dt = clamp(animationTime - lastLifeTime, 0, 0.2);
  lastLifeTime = animationTime;
  if (!playing) {
    return;
  }
  carouselSpeed = lerp(carouselSpeed, carouselTargetSpeed(), clamp(dt * 0.6));
  carouselAngle += dt * carouselSpeed * 0.62;
  let nearbyVenues = state.b.filter((building) => building.t === 'karrusel' || building.t === 'skojte');
  if (!nearbyVenues.length) {
    return;
  }
  for (const building of nearbyVenues) {
    if (building.spin) {
      building.spin.rotation.y = -carouselAngle;
      building.hest.forEach(
        (m, i) => (m.position.y = 0.26 + Math.sin(carouselAngle * 4.4 + i * Math.PI) * 0.26),
      );
    }
  }
  nearbyVenues = nearbyVenues.filter(
    (building) =>
      distanceBetween(building.x, building.z, cameraView.x, cameraView.z) < 150 && cameraView.dist < 230,
  );
  if (!nearbyVenues.length) {
    return;
  }
  const visitorsByBuilding = new Map(nearbyVenues.map((building) => [building, []]));
  for (const guest of guests) {
    if (guest.st === 'in' && visitorsByBuilding.has(guest.b)) {
      visitorsByBuilding.get(guest.b).push(guest);
    }
  }
  const isNight = state.h < 7.5 || state.h > 22.5;
  for (const [building, visitors] of visitorsByBuilding) {
    const sine = Math.sin(building.r);
    const cosine = Math.cos(building.r);
    const placeFigure = (pose, x, y, z, turn, options) => {
      dummyObject.position.set(
        building.x + x * cosine + z * sine,
        building.y + y,
        building.z - x * sine + z * cosine,
      );
      dummyObject.rotation.order = 'YXZ';
      dummyObject.rotation.set(options.pi || 0, building.r + turn, options.le || 0);
      dummyObject.scale.setScalar(options.sc || 0.95);
      dummyObject.updateMatrix();
      dummyObject.rotation.order = 'XYZ';
      drawFigure(pose, dummyObject.matrix, { gear: '', sc: COLOR_BLACK, ...options });
    };
    const figureLook = (i, j) => {
      const guest = visitors[i];
      return guest
        ? {
            jc: summerMode ? guest.col : guest.col,
            pc: guest.pc,
            hc: summerMode
              ? HAIR_COLORS[guest.id % 6]
              : HELMET_COLORS[guest.id % 4] || HAIR_COLORS[guest.id % 6],
            sc: (guest.sc || 1) * 0.95,
            id: guest.id,
          }
        : {
            jc: SKATER_JACKET_COLORS[((j * 3 + (building.x | 0)) & 7) % SKATER_JACKET_COLORS.length],
            pc: PANTS_COLORS[j % PANTS_COLORS.length],
            hc: HAIR_COLORS[j % 6],
            sc: j % 3 ? 0.95 : 0.72,
            id: j * 7 + 3,
          };
    };
    if (building.t === 'karrusel') {
      const figureCount = isNight
        ? 0
        : Math.min(8, Math.max(visitors.length, state.h > 8.5 && state.h < 21 ? 3 : 0));
      for (let k = 0; k < figureCount; k++) {
        const i = (k * 3) % 8;
        const a = (i * Math.PI) / 4 + carouselAngle;
        const look = figureLook(k, k);
        placeFigure(
          'sit',
          Math.cos(a) * 3.1,
          1.04 + 0.26 + Math.sin(carouselAngle * 4.4 + (i % 2) * Math.PI) * 0.26,
          Math.sin(a) * 3.1,
          Math.atan2(-Math.sin(a), Math.cos(a)),
          { ...look, sc: Math.min(look.sc, 0.82) },
        );
      }
      continue;
    }
    const figureCount = isNight ? 0 : Math.min(16, visitors.length + (state.wx === 'storm' ? 0 : 5));
    if (summerMode) {
      for (let k = 0; k < figureCount; k++) {
        const look = figureLook(k, k);
        const randomA = hash(look.id, 3, 1);
        const randomB = hash(look.id, 5, 2);
        const isSwimming = randomA > 0.45;
        const u = animationTime * (0.14 + randomB * 0.12) + randomA * 9;
        let x;
        let z;
        let turn;
        if (isSwimming) {
          const laneX = -5.4 + Math.floor(randomB * 4) * 3.6 * 0.8;
          const q = Math.sin(u * 2);
          x = laneX;
          z = q * 3.7;
          turn = Math.cos(u * 2) > 0 ? 0 : Math.PI;
        } else {
          x = (randomB - 0.5) * 12 + Math.sin(u) * 0.6;
          z = (hash(look.id, 7, 3) - 0.5) * 6.5 + Math.cos(u * 1.3) * 0.6;
          turn = u;
        }
        const skinColor = SWIMMER_SKIN_COLORS[look.id % 4];
        if (isSwimming) {
          placeFigure(
            Math.sin(animationTime * 5 + randomA * 6) > 0 ? 'xcA' : 'xcB',
            x,
            -0.78 + Math.sin(animationTime * 5 + randomA * 6) * 0.05,
            z - Math.cos(turn) * 0.7,
            turn,
            { jc: skinColor, pc: look.jc, hc: look.hc, sc: look.sc, pi: 0.75 },
          );
        } else {
          placeFigure('stand', x, -1.12 + Math.sin(animationTime * 2 + randomA * 8) * 0.08, z, turn, {
            jc: skinColor,
            pc: look.jc,
            hc: look.hc,
            sc: look.sc,
          });
        }
      }
      continue;
    }
    // Skøjteløb: baner rundt i samme retning. Nogle snurrer på midten, og begyndere vakler og falder
    for (let k = 0; k < figureCount; k++) {
      const look = figureLook(k, k);
      const randomA = hash(look.id, 3, 1);
      const randomB = hash(look.id, 5, 2);
      const skaterTime = animationTime + randomA * 60;
      if (randomB > 0.86) {
        const q = skaterTime * 0.2;
        const spinCycle = skaterTime % 14;
        const spinSpeed = spinCycle < 5 ? Math.sin((spinCycle / 5) * Math.PI) * 9 : 0;
        placeFigure(
          spinCycle < 5 ? 'vakl' : 'ski',
          Math.sin(q) * 1.5,
          0.3,
          Math.cos(q) * 1.2,
          spinCycle < 5 ? skaterTime * spinSpeed * 0.9 : q + Math.PI / 2,
          { jc: look.jc, pc: look.pc, hc: look.hc, sc: look.sc },
        );
        continue;
      }
      const isBeginner = randomA < 0.28;
      const skateSpeed = isBeginner ? 0.23 : 0.33 + randomB * 0.24;
      const isFalling = isBeginner && skaterTime % 17 < 1.9;
      const radiusX = 3.3 + randomA * 3.3;
      const radiusZ = 2 + randomA * 2.3;
      const cycleTime = skaterTime % 17;
      const cyclesDone = Math.floor(skaterTime / 17);
      const u =
        (isBeginner
          ? cyclesDone * 17 * skateSpeed -
            cyclesDone * 1.9 * skateSpeed +
            Math.max(0, cycleTime - 1.9) * skateSpeed
          : skaterTime * skateSpeed) +
        randomB * 6.283;
      const x = Math.cos(u) * radiusX;
      const z = Math.sin(u) * radiusZ * 1.05;
      const yaw = Math.atan2(-Math.sin(u) * radiusX, Math.cos(u) * radiusZ * 1.05);
      const stride = Math.sin(skaterTime * (isBeginner ? 3 : 4.2));
      if (isFalling) {
        placeFigure('sit', x, -0.12, z, yaw + cycleTime * 0.6, {
          jc: look.jc,
          pc: look.pc,
          hc: look.hc,
          sc: look.sc,
          pi: -0.25,
        });
      } else {
        placeFigure(
          isBeginner ? 'vakl' : Math.abs(stride) < 0.3 ? 'ski' : stride > 0 ? 'xcA' : 'xcB',
          x,
          0.3,
          z,
          yaw + stride * 0.16,
          {
            jc: look.jc,
            pc: look.pc,
            hc: look.hc,
            sc: look.sc,
            le: stride * (isBeginner ? 0.14 : 0.09) + 0.06,
          },
        );
      }
    }
  }
}

// Pladserne udenfor ved varmestue, restaurant, bar og bageri.
const TERRACE_SPOTS = {
  cafe: [
    [-3.55, 4.6],
    [-1.65, 4.6],
    [1.65, 4.6],
    [3.55, 4.6],
  ],
  restaurant: [
    [-4.75, 6.2],
    [-2.85, 6.2],
    [-0.95, 6.2],
    [0.95, 6.2],
    [2.85, 6.2],
    [4.75, 6.2],
  ],
  bar: [
    [-2, 6],
    [-1, 6],
    [0, 6],
    [1, 6],
    [2, 6],
  ],
  bageri: [
    [-3.55, 5],
    [-1.65, 5],
  ],
};

// Tegner gæsterne på terrasserne og inde i det hus, der er åbnet.
function drawVenueGuests() {
  if (!playing) {
    return;
  }
  if (openInterior) {
    const building = openInterior.b;
    if (
      !state.b.includes(building) ||
      tool ||
      race?.mode ||
      cameraView.dist > 75 ||
      distanceBetween(cameraView.x, cameraView.z, building.x, building.z) > 34
    ) {
      closeInterior();
    } else {
      const cameraX = camera.position.x - building.x;
      const cameraZ = camera.position.z - building.z;
      const cameraDistance = Math.hypot(cameraX, cameraZ) || 1;
      for (const otherBuilding of state.b) {
        if (!otherBuilding.mesh) {
          continue;
        }
        const x = otherBuilding.x - building.x;
        const z = otherBuilding.z - building.z;
        const alongView = (x * cameraX + z * cameraZ) / cameraDistance;
        const besideView = Math.abs(x * cameraZ - z * cameraX) / cameraDistance;
        otherBuilding.mesh.visible = !(
          otherBuilding === building ||
          (alongView > 1 && alongView < cameraDistance && besideView < BUILDING_TYPES[otherBuilding.t].r + 8)
        );
      }
      treeList.forEach((treeItem, i) => {
        if (!treeItem.on) {
          return;
        }
        const x = treeItem.x - building.x;
        const z = treeItem.z - building.z;
        const alongView = (x * cameraX + z * cameraZ) / cameraDistance;
        const besideView = Math.abs(x * cameraZ - z * cameraX) / cameraDistance;
        if (alongView > 1 && alongView < cameraDistance && besideView < 9) {
          setTreeVisible(i, false);
        }
      });
    }
  }
  const isNiceOutside = state.wx !== 'storm' && windSpeed() < 13;
  const busyVenues = state.b.filter(
    (building) =>
      TERRACE_SPOTS[building.t] &&
      building.in > 0 &&
      (building === openInterior?.b ||
        (distanceBetween(building.x, building.z, cameraView.x, cameraView.z) < 90 && cameraView.dist < 150)),
  );
  if (!busyVenues.length && !openInterior) {
    return;
  }
  const visitorsByBuilding = new Map(busyVenues.map((building) => [building, []]));
  for (const guest of guests) {
    if (guest.st === 'in' && visitorsByBuilding.has(guest.b)) {
      visitorsByBuilding.get(guest.b).push(guest);
    }
  }
  const placeFigure = (building, guest, x, z, y, turn, isSitting, i) => {
    const sine = Math.sin(building.r);
    const cosine = Math.cos(building.r);
    dummyObject.position.set(
      building.x + x * cosine + z * sine,
      building.y +
        y +
        (isSitting
          ? 0
          : Math.abs(Math.sin(animationTime * (3 + (i % 3)) + i)) * (building.t === 'bar' ? 0.16 : 0)),
      building.z - x * sine + z * cosine,
    );
    dummyObject.rotation.set(0, building.r + turn + Math.sin(animationTime * 0.7 + i * 2) * 0.18, 0);
    dummyObject.scale.setScalar((guest?.sc || 1) * 0.92);
    dummyObject.updateMatrix();
    drawFigure(isSitting ? 'sit' : 'stand', dummyObject.matrix, {
      jc: guest ? guest.col : COLOR_WHITE,
      pc: guest ? guest.pc : COLOR_BLACK,
      hc: HAIR_COLORS[(guest ? guest.id : i) % HAIR_COLORS.length],
      sc: COLOR_BLACK,
      gear: '',
    });
  };
  for (const [building, visitors] of visitorsByBuilding) {
    let visitorIndex = 0;
    const terraceSpots = TERRACE_SPOTS[building.t];
    const outdoorCount = isNiceOutside ? Math.min(terraceSpots.length, Math.ceil(visitors.length * 0.4)) : 0;
    for (; visitorIndex < outdoorCount; visitorIndex++) {
      const [x, z] = terraceSpots[visitorIndex];
      placeFigure(
        building,
        visitors[visitorIndex],
        x,
        z,
        building.t === 'restaurant' ? 0.4 : 0,
        building.t === 'bar' ? Math.PI : visitorIndex % 2 ? -Math.PI / 2 : Math.PI / 2,
        building.t !== 'bar',
        visitorIndex,
      );
    }
    if (openInterior?.b === building) {
      for (let j = 0; j < openInterior.sæ.length && visitorIndex < visitors.length; j++, visitorIndex++) {
        const q = openInterior.sæ[(j * 5) % openInterior.sæ.length];
        placeFigure(
          building,
          visitors[visitorIndex],
          q[0],
          q[1],
          1.25,
          q[3] ? q[2] : q[2] * 2.4,
          q[3],
          j + 3,
        );
      }
    }
  }
  if (openInterior) {
    openInterior.tj.forEach((q, i) => placeFigure(openInterior.b, null, q[0], q[1], 1.25, 0, 0, i));
  }
}
