/*
  Stadion i 3D: lys, himmel, vejr, bane, tribuner, mål og bold.
*/

// Målstorm: 3D-stadion og spillere (three.js)
const PENALTY_SPOT = 175;

// Lærredet, som 3D-billedet tegnes på.
const gameCanvas = byId('c');
let viewWidth = innerWidth;
let viewHeight = innerHeight;
let renderer = null;
let scene;
let camera;
let sunLight;
let isLowPower = matchMedia('(pointer:coarse)').matches;

// Små hjælpere til 3D.
const vector = (x, y, z) => new THREE.Vector3(x, y, z);
const linearColor = (h) => new THREE.Color(h).convertSRGBToLinear();

// Fra banens koordinater til 3D-verdenens.
const worldX = (x) => x - PITCH_LENGTH / 2;
const worldZ = (y) => y - MID_Y;

const createCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};

const createTexture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
};

const standardMaterial = (c, o = {}) =>
  new THREE.MeshStandardMaterial({ color: linearColor(c), roughness: 0.82, ...o });

const addMesh = (g, m, p, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  p.add(o);
  return o;
};
let skyLight;
let skyMesh;
let pitchMaterials = [];
let rainLines;
let snowPoints;
let snowCover;
let currentWeather = 'sol';
let tacticalCamera = false;
let ballMesh;
let previewModel = null;
let playerModels = [];
let fanGroups = [];
let fanBodies = [];
let adBoards = [];
let playerRings = [];
let playerArrows = [];
let passMarkers = [];
let aimReticle;
let penaltyModels = [];

// Hvor kameraet kigger hen.
const cameraState = { x: 0, z: 0, w: 560, init: false };

// Bygger stadion, lys og himmel. Svarer false, hvis browseren ikke kan vise 3D.
function initScene3d() {
  if (!window.THREE) {
    return false;
  }
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: gameCanvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (e) {
    return false;
  }
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(linearColor('#cfe3ee'), 2200, 5200);
  camera = new THREE.PerspectiveCamera(30, 1, 10, 6000);
  skyLight = new THREE.HemisphereLight(linearColor('#d4e9ff'), linearColor('#4d6a3a'), 0.62);
  scene.add(skyLight);
  sunLight = new THREE.DirectionalLight(linearColor('#ffedc8'), 2.0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(isLowPower ? 1024 : 2048, isLowPower ? 1024 : 2048);
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.6;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 1900;
  scene.add(sunLight, sunLight.target);
  createSky();
  createPitch();
  createStands();
  createGoals();
  ballMesh = addMesh(
    new THREE.SphereGeometry(5, 24, 18),
    new THREE.MeshStandardMaterial({ map: createBallTexture(), roughness: 0.45 }),
    scene,
  );
  for (const c of ['#ffd93b', '#4fe0ff']) {
    const m = new THREE.MeshBasicMaterial({
      color: linearColor(c),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      toneMapped: false,
    });
    const r = new THREE.Mesh(new THREE.RingGeometry(9.5, 12, 36), m);
    r.rotation.x = -Math.PI / 2;
    r.position.y = 0.6;
    scene.add(r);
    playerRings.push(r);
    const t = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.5, 4), m);
    t.rotation.x = Math.PI;
    scene.add(t);
    playerArrows.push(t);
    const w = new THREE.Mesh(
      new THREE.RingGeometry(12, 14, 36),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    w.rotation.x = -Math.PI / 2;
    scene.add(w);
    passMarkers.push(w);
  }
  aimReticle = new THREE.Group();
  const rm = new THREE.MeshBasicMaterial({
    color: linearColor('#ffd93b'),
    side: 2,
    depthTest: false,
    transparent: true,
    toneMapped: false,
  });
  aimReticle.add(new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), rm));
  aimReticle.dot = new THREE.Mesh(new THREE.CircleGeometry(1.6, 16), rm);
  aimReticle.dot.rotation.y = -Math.PI / 2;
  scene.add(aimReticle.dot);
  aimReticle.rotation.y = -Math.PI / 2;
  scene.add(aimReticle);
  resizeView();
  addEventListener('resize', resizeView);
  return true;
}

let pixelRatio = 0;

// Skifter vejr: sol, aften, regn eller sne.
function setWeather(kind) {
  if (!renderer || kind === currentWeather) {
    return;
  }
  currentWeather = kind;
  skyMesh.material.map = skyTextures[kind] = skyTextures[kind] || createSky(kind);
  skyMesh.material.needsUpdate = true;
  const look = {
    sol: [0.62, '#d4e9ff', 2, '#ffedc8', '#cfe3ee'],
    aften: [0.26, '#8fa9e0', 1.55, '#eef4ff', '#26365c'],
    regn: [0.95, '#cfdbe4', 0.75, '#e8eef2', '#aab5ba'],
    sne: [1.0, '#e4eef6', 0.85, '#f3f6fa', '#dbe4e8'],
  }[kind];
  skyLight.intensity = look[0];
  skyLight.color.copy(linearColor(look[1]));
  sunLight.intensity = look[2];
  sunLight.color.copy(linearColor(look[3]));
  scene.fog.color.copy(linearColor(look[4]));
  for (const m of pitchMaterials) {
    m.roughness = kind === 'regn' ? 0.42 : 1;
  }
  snowCover.visible = kind === 'sne';
  ballMesh.material.color.copy(linearColor(kind === 'sne' ? '#ff9a3c' : '#ffffff'));
  if (kind === 'regn' && !rainLines) {
    const n = 1500;
    const a = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = (random() - 0.5) * 1100;
      const y = random() * 420;
      const z = (random() - 0.5) * 900;
      a.set([x, y, z, x - 2.5, y - 15, z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    rainLines = new THREE.LineSegments(
      g,
      new THREE.LineBasicMaterial({ color: '#dfe9ef', transparent: true, opacity: 0.35 }),
    );
    rainLines.frustumCulled = false;
    scene.add(rainLines);
  }
  if (kind === 'sne' && !snowPoints) {
    const n = 1400;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a.set([(random() - 0.5) * 1100, random() * 420, (random() - 0.5) * 900], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    snowPoints = new THREE.Points(
      g,
      new THREE.PointsMaterial({ color: '#ffffff', size: 3.2, transparent: true, opacity: 0.9 }),
    );
    snowPoints.frustumCulled = false;
    scene.add(snowPoints);
  }
  if (rainLines) {
    rainLines.visible = kind === 'regn';
  }
  if (snowPoints) {
    snowPoints.visible = kind === 'sne';
  }
}

function resizeView() {
  viewWidth = innerWidth;
  viewHeight = innerHeight;
  pixelRatio = pixelRatio || Math.min(devicePixelRatio || 1, isLowPower ? 1.6 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(viewWidth, viewHeight, false);
}

const SKY_COLORS = {
  sol: ['#2f77c4', '#7db8e4', '#e6eff0', '40'],
  aften: ['#071227', '#1b2f59', '#6a5f86', '0c'],
  regn: ['#6f7d88', '#8d9aa2', '#b9c2c4', '55'],
  sne: ['#9fb0bf', '#c4d0d8', '#eef2f3', '60'],
};

const skyTextures = {};

// Maler himlen.
function createSky(kind = 'sol') {
  const colors = SKY_COLORS[kind];
  const [c, x] = createCanvas(2048, 1024);
  const g = x.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, colors[0]);
  g.addColorStop(0.6, colors[1]);
  g.addColorStop(1, colors[2]);
  x.fillStyle = g;
  x.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 26; i++) {
    const X = random() * 2048;
    const Y = 250 + random() * 200;
    const w = 60 + random() * 130;
    for (let kind = 0; kind < 22; kind++) {
      const a = X + (random() - 0.5) * w * 2;
      const b = Y + (random() - 0.5) * w * 0.22;
      const r = 10 + random() * w * 0.26;
      const h = x.createRadialGradient(a, b, 0, a, b, r);
      h.addColorStop(0, '#ffffff' + colors[3]);
      h.addColorStop(1, '#ffffff00');
      x.fillStyle = h;
      x.fillRect(a - r, b - r, 2 * r, 2 * r);
    }
  }
  for (let kind = 0; kind < 3; kind++) {
    x.fillStyle = (
      colors === SKY_COLORS.aften
        ? ['#27365a', '#1a2a44', '#101d30']
        : colors === SKY_COLORS.sne
          ? ['#c3d0d2', '#a7b8b6', '#8ea39e']
          : ['#8fae9f', '#56805f', '#33603f']
    )[kind];
    for (let X = 0; X < 2048; X += 7) {
      const h = [34, 24, 15][kind] + Math.sin(X * 0.012 + kind * 2) * 8 + random() * 8;
      x.beginPath();
      x.ellipse(X, 524 - h * 0.3, 8, h, 0, 0, 7);
      x.fill();
    }
  }
  x.fillStyle = colors === SKY_COLORS.aften ? '#101d30' : '#33603f';
  x.fillRect(0, 520, 2048, 504);
  if (skyMesh) {
    return createTexture(c);
  }
  skyTextures[kind] = createTexture(c);
  const m = (skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3300, 40, 24),
    new THREE.MeshBasicMaterial({
      map: skyTextures[kind],
      side: THREE.BackSide,
      fog: false,
      toneMapped: false,
    }),
  ));
  scene.add(m);
}

// Maler græsset og stregerne.
function createPitch() {
  const texWidth = isLowPower ? 2048 : 4096;
  const texHeight = Math.round((texWidth * (PITCH_WIDTH + 160)) / (PITCH_LENGTH + 200));
  const scale = texWidth / (PITCH_LENGTH + 200);
  const [c, ctx] = createCanvas(texWidth, texHeight);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#3d7f33';
  ctx.fillRect(0, 0, PITCH_LENGTH + 200, PITCH_WIDTH + 160);
  ctx.translate(100, 80);
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = i % 2 ? '#4a9636' : '#37802c';
    ctx.fillRect((i * PITCH_LENGTH) / 18, 0, PITCH_LENGTH / 18 + 0.4, PITCH_WIDTH);
  }
  for (let j = 0; j < 10; j++) {
    if (j % 2) {
      ctx.fillStyle = '#ffffff0c';
      ctx.fillRect(0, (j * PITCH_WIDTH) / 10, PITCH_LENGTH, PITCH_WIDTH / 10);
    }
  }
  for (let i = 0; i < 52000; i++) {
    ctx.fillStyle = random() < 0.5 ? '#ffffff12' : '#00200014';
    ctx.fillRect(
      random() * (PITCH_LENGTH + 190) - 95,
      random() * (PITCH_WIDTH + 150) - 75,
      0.8,
      1.6 + random() * 3,
    );
  }
  for (const [a, b, r] of [
    [30, MID_Y, 70],
    [PITCH_LENGTH - 30, MID_Y, 70],
    [PITCH_LENGTH / 2, MID_Y, 60],
  ]) {
    for (let i = 0; i < 260; i++) {
      const q = random() * 6.3;
      const d = random() * random() * r;
      ctx.fillStyle = '#8a8a4530';
      ctx.fillRect(a + Math.cos(q) * d * 0.7, b + Math.sin(q) * d, 2 + random() * 3, 1 + random() * 3);
    }
  }
  ctx.strokeStyle = '#f6faf3e8';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, PITCH_LENGTH, PITCH_WIDTH);
  ctx.beginPath();
  ctx.moveTo(PITCH_LENGTH / 2, 0);
  ctx.lineTo(PITCH_LENGTH / 2, PITCH_WIDTH);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_LENGTH / 2, MID_Y, 125, 0, 7);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(PITCH_LENGTH / 2, MID_Y, 4, 0, 7);
  ctx.fill();
  for (const s of [0, 1]) {
    ctx.strokeRect(
      s ? PITCH_LENGTH - PENALTY_BOX_DEPTH : 0,
      MID_Y - PENALTY_BOX_HALF_WIDTH,
      PENALTY_BOX_DEPTH,
      PENALTY_BOX_HALF_WIDTH * 2,
    );
    ctx.strokeRect(s ? PITCH_LENGTH - 80 : 0, MID_Y - 140, 80, 280);
    ctx.beginPath();
    ctx.arc(s ? PITCH_LENGTH - PENALTY_SPOT : PENALTY_SPOT, MID_Y, 3, 0, 7);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.rect(s ? 0 : PENALTY_BOX_DEPTH, 0, PITCH_LENGTH - PENALTY_BOX_DEPTH, PITCH_WIDTH);
    ctx.clip();
    ctx.beginPath();
    ctx.arc(s ? PITCH_LENGTH - PENALTY_SPOT : PENALTY_SPOT, MID_Y, 112, 0, 7);
    ctx.stroke();
    ctx.restore();
    for (const y of [0, PITCH_WIDTH]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, PITCH_LENGTH, PITCH_WIDTH);
      ctx.clip();
      ctx.beginPath();
      ctx.arc(s ? PITCH_LENGTH : 0, y, 14, 0, 7);
      ctx.stroke();
      ctx.restore();
    }
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH_LENGTH + 200, PITCH_WIDTH + 160),
    new THREE.MeshStandardMaterial({ map: createTexture(c), roughness: 1 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  scene.add(m);
  pitchMaterials.push(m.material);
  const [d, y] = createCanvas(256, 256);
  for (let i = 0; i < 2600; i++) {
    y.strokeStyle = random() < 0.5 ? '#d8ff9a30' : '#0a2a0a38';
    y.lineWidth = 1;
    const a = random() * 256;
    const b = random() * 256;
    y.beginPath();
    y.moveTo(a, b);
    y.lineTo(a + (random() - 0.5) * 4, b - 3 - random() * 6);
    y.stroke();
  }
  const t = createTexture(d);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(42, 27);
  const o = new THREE.Mesh(
    m.geometry,
    new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  o.rotation.x = -Math.PI / 2;
  o.position.y = 0.15;
  scene.add(o);
  {
    const [c2, q] = createCanvas(512, 512);
    for (let i = 0; i < 2600; i++) {
      const a = random() * 512;
      const b = random() * 512;
      const r = 4 + random() * 26;
      const texHeight = q.createRadialGradient(a, b, 0, a, b, r);
      texHeight.addColorStop(0, '#ffffff3a');
      texHeight.addColorStop(1, '#ffffff00');
      q.fillStyle = texHeight;
      q.fillRect(a - r, b - r, 2 * r, 2 * r);
    }
    const t2 = createTexture(c2);
    t2.wrapS = t2.wrapT = THREE.RepeatWrapping;
    t2.repeat.set(4, 3);
    snowCover = new THREE.Mesh(
      m.geometry,
      new THREE.MeshLambertMaterial({
        map: t2,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    snowCover.rotation.x = -Math.PI / 2;
    snowCover.position.y = 0.08;
    snowCover.visible = false;
    scene.add(snowCover);
  }
  const out = addMesh(
    new THREE.PlaneGeometry(6000, 6000),
    standardMaterial('#5b6a5c'),
    scene,
    0,
    -1.5,
    0,
    false,
  );
  out.rotation.x = -Math.PI / 2;
  for (const X of [-PITCH_LENGTH / 2, PITCH_LENGTH / 2]) {
    for (const Z of [-MID_Y, MID_Y]) {
      addMesh(new THREE.CylinderGeometry(0.7, 0.7, 34, 8), standardMaterial('#f4f4f4'), scene, X, 17, Z);
      const f = addMesh(
        new THREE.PlaneGeometry(13, 9),
        standardMaterial('#e8361c', { side: 2 }),
        scene,
        X + 6.5,
        29,
        Z,
      );
      f.castShadow = true;
    }
  }
}

// Bygger tribuner, publikum, lys og reklamer.
function createStands() {
  const rows = 13;
  const addStand = (length, x, z, angle, hasRoof) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = angle;
    scene.add(g);
    const concrete = standardMaterial('#8d979b');
    const seats = standardMaterial('#2c4a7c');
    addMesh(new THREE.BoxGeometry(length, 16, 6), standardMaterial('#d9dfe0'), g, 0, 8, 0, false);
    for (let i = 0; i < rows; i++) {
      addMesh(
        new THREE.BoxGeometry(length, 14 + i * 13, 22),
        concrete,
        g,
        0,
        (14 + i * 13) / 2,
        -14 - i * 22,
        false,
      );
      addMesh(new THREE.BoxGeometry(length, 8, 2), seats, g, 0, 18 + i * 13, -23 - i * 22, false);
    }
    const n = Math.floor(length / 18);
    const places = [];
    for (let i = 0; i < rows; i++) {
      for (let k = 0; k < n; k++) {
        if (random() < 0.1 || k % 22 === 21) {
          continue;
        }
        places.push([
          (k + 0.5) * 18 - length / 2 + (random() - 0.5) * 4,
          14 + i * 13,
          -16 - i * 22,
          random(),
        ]);
      }
    }
    for (let u = 0; u < 3; u++) {
      const A = places.filter((_, i) => i % 3 === u);
      const bo = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(3.2, 4.3, 13, 7),
        new THREE.MeshLambertMaterial(),
        A.length,
      );
      const he = new THREE.InstancedMesh(
        new THREE.SphereGeometry(2.7, 7, 5),
        new THREE.MeshLambertMaterial(),
        A.length,
      );
      const mx = new THREE.Matrix4();
      A.forEach((a, i) => {
        mx.makeTranslation(a[0], a[1] + 6.5, a[2]);
        bo.setMatrixAt(i, mx);
        mx.makeTranslation(a[0], a[1] + 15.5, a[2]);
        he.setMatrixAt(i, mx);
        he.setColorAt(i, linearColor(SKIN_COLORS[(random() * 5) | 0]));
        bo.setColorAt(i, linearColor('#888888'));
      });
      bo.userData.r = A.map((a) => a[3]);
      const q = new THREE.Group();
      q.add(bo, he);
      g.add(q);
      fanGroups.push(q);
      fanBodies.push(bo);
    }
    if (hasRoof) {
      const top = 14 + rows * 13;
      const depth = rows * 22;
      const roof = addMesh(
        new THREE.BoxGeometry(length + 30, 6, depth + 20),
        standardMaterial('#eef1f2'),
        g,
        0,
        top + 92,
        -depth / 2 - 8,
        false,
      );
      roof.rotation.x = 0.07;
      addMesh(
        new THREE.BoxGeometry(length + 30, 16, 4),
        standardMaterial('#e8361c'),
        g,
        0,
        top + 80,
        5,
        false,
      );
      for (let i = 0; i <= 8; i++) {
        addMesh(
          new THREE.CylinderGeometry(3, 3, top + 90, 8),
          standardMaterial('#cfd6d8'),
          g,
          -length / 2 + (length * i) / 8,
          (top + 90) / 2,
          -depth - 6,
          false,
        );
      }
      addMesh(
        new THREE.BoxGeometry(length, top + 90, 4),
        standardMaterial('#74848c'),
        g,
        0,
        (top + 90) / 2,
        -depth - 12,
        false,
      );
    }
  };
  addStand(PITCH_LENGTH + 240, 0, -MID_Y - 104, 0, true);
  addStand(PITCH_WIDTH + 120, -PITCH_LENGTH / 2 - 134, 0, Math.PI / 2, false);
  addStand(PITCH_WIDTH + 120, PITCH_LENGTH / 2 + 134, 0, -Math.PI / 2, false);
  for (const X of [-1, 1]) {
    const x = X * (PITCH_LENGTH / 2 + 210);
    const z = -MID_Y - 190;
    addMesh(new THREE.CylinderGeometry(5, 9, 520, 10), standardMaterial('#c9d0d2'), scene, x, 260, z, false);
    const p = addMesh(new THREE.BoxGeometry(96, 62, 8), standardMaterial('#5d686c'), scene, x, 540, z, false);
    p.lookAt(0, 60, 0);
    for (let i = 0; i < 12; i++) {
      const b = new THREE.Mesh(
        new THREE.CircleGeometry(8.5, 14),
        new THREE.MeshBasicMaterial({ color: '#fffbe8', toneMapped: false }),
      );
      b.position.set(-34 + (i % 4) * 22.6, -19 + ((i / 4) | 0) * 19, 4.6);
      p.add(b);
    }
  }
  for (const [length, x, z, angle] of [
    [PITCH_LENGTH + 120, 0, -MID_Y - 62, 0],
    [PITCH_WIDTH + 90, -PITCH_LENGTH / 2 - 88, 0, Math.PI / 2],
    [PITCH_WIDTH + 90, PITCH_LENGTH / 2 + 88, 0, -Math.PI / 2],
  ]) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(length, 25),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
    );
    m.position.set(x, 12.5, z);
    m.rotation.y = angle;
    scene.add(m);
    const b = addMesh(
      new THREE.BoxGeometry(length, 25, 4),
      standardMaterial('#22282b'),
      scene,
      x - Math.sin(angle) * 2.6,
      12.5,
      z - Math.cos(angle) * 2.6,
    );
    b.rotation.y = angle;
    m.userData.len = length;
    adBoards.push(m);
  }
}

// Hvor langt nettet er bag målstregen i en bestemt højde.
const netDepth = (height) => 36 - 22 * clamp(height / CROSSBAR_HEIGHT, 0, 1);

let goalNets = [];

// Nettet bliver skubbet ud, hvor bolden rammer det.
function moveNets() {
  const ball = ballMesh.position;
  for (const net of goalNets) {
    const front = net.side * ball.x - PITCH_LENGTH / 2 + 7;
    const isHit = front > 14 && front < 70 && Math.abs(ball.z) < GOAL_HALF_WIDTH && ball.y < CROSSBAR_HEIGHT;
    if (!isHit && !net.moved) {
      continue;
    }
    const a = net.points.array;
    a.set(net.rest);
    if (isHit) {
      for (let i = 0; i < a.length; i += 3) {
        const push = front - net.side * a[i];
        const away = distance(a[i + 1] - ball.y, a[i + 2] - ball.z);
        if (push > 0 && push < 22 && away < 30 && net.side * a[i] > 8) {
          a[i] += net.side * push * (0.5 + 0.5 * Math.cos((away / 30) * Math.PI));
        }
      }
    }
    net.moved = isHit;
    net.points.needsUpdate = true;
  }
}

// Bygger målene med net.
function createGoals() {
  const white = standardMaterial('#ffffff', { roughness: 0.35 });
  const post = new THREE.CylinderGeometry(1.7, 1.7, CROSSBAR_HEIGHT, 12);
  const bar = new THREE.CylinderGeometry(1.7, 1.7, GOAL_HALF_WIDTH * 2 + 3.4, 12);
  for (const s of [-1, 1]) {
    const goal = new THREE.Group();
    goal.position.x = (s * PITCH_LENGTH) / 2;
    scene.add(goal);
    addMesh(post, white, goal, 0, CROSSBAR_HEIGHT / 2, -GOAL_HALF_WIDTH);
    addMesh(post, white, goal, 0, CROSSBAR_HEIGHT / 2, GOAL_HALF_WIDTH);
    addMesh(bar, white, goal, 0, CROSSBAR_HEIGHT, 0).rotation.x = Math.PI / 2;
    const lines = [];
    const depth = s * 36;
    const topDepth = s * 14;
    // Linjerne deles i korte stykker, så nettet kan bule ud.
    const addLine = (a, b) => {
      const pieces = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 6));
      const at = (k) => a.map((v, i) => v + ((b[i] - v) * k) / pieces);
      for (let k = 0; k < pieces; k++) {
        lines.push(...at(k), ...at(k + 1));
      }
    };
    const st = 5;
    for (let z = -GOAL_HALF_WIDTH; z <= GOAL_HALF_WIDTH + 0.1; z += st) {
      addLine([0, CROSSBAR_HEIGHT, z], [topDepth, CROSSBAR_HEIGHT, z]);
      addLine([topDepth, CROSSBAR_HEIGHT, z], [depth, 0, z]);
    }
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      const X = topDepth + (depth - topDepth) * f;
      const Y = CROSSBAR_HEIGHT * (1 - f);
      addLine([X, Y, -GOAL_HALF_WIDTH], [X, Y, GOAL_HALF_WIDTH]);
      for (const z of [-GOAL_HALF_WIDTH, GOAL_HALF_WIDTH]) {
        addLine([0, Y, z], [X, Y, z]);
      }
    }
    addLine(
      [topDepth / 2, CROSSBAR_HEIGHT, -GOAL_HALF_WIDTH],
      [topDepth / 2, CROSSBAR_HEIGHT, GOAL_HALF_WIDTH],
    );
    for (const z of [-GOAL_HALF_WIDTH, GOAL_HALF_WIDTH]) {
      for (let X = 5; X < 36; X += 5) {
        const top = X < 14 ? CROSSBAR_HEIGHT : CROSSBAR_HEIGHT * (1 - (X - 14) / 22);
        addLine([s * X, 0, z], [s * X, top, z]);
      }
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    goalNets.push({ side: s, points: b.attributes.position, rest: Float32Array.from(lines), moved: false });
    goal.add(
      new THREE.LineSegments(
        b,
        new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 }),
      ),
    );
  }
}

// Maler bolden.
function createBallTexture() {
  const [c, x] = createCanvas(512, 256);
  const d = x.createImageData(512, 256);
  const f = (1 + Math.sqrt(5)) / 2;
  const vs = [];
  for (const a of [-1, 1]) {
    for (const b of [-f, f]) {
      vs.push(vector(0, a, b).normalize(), vector(a, b, 0).normalize(), vector(b, 0, a).normalize());
    }
  }
  for (let j = 0; j < 256; j++) {
    for (let i = 0; i < 512; i++) {
      const t = (j / 256) * Math.PI;
      const p = (i / 512) * 6.2832;
      const v = vector(Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p));
      const a = vs.map((q) => q.angleTo(v)).sort((m, n) => m - n);
      const k = a[0] < 0.34 ? 28 : a[1] - a[0] < 0.035 && a[0] > 0.34 ? 150 : 246;
      const o = (j * 512 + i) * 4;
      d.data[o] = d.data[o + 1] = d.data[o + 2] = k;
      d.data[o + 3] = 255;
    }
  }
  x.putImageData(d, 0, 0);
  return createTexture(c);
}
