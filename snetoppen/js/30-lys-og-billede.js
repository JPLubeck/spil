/*
  Lyskortet med skygger og lys fra vinduer og lamper
  Tegner hele billedet, hver gang skærmen opdateres
  state er det gemte spil: h er klokken, wx vejret, b huse, og lifts, pistes og paths er lifte, løjper og veje
  For gæster: st er det, de laver, sk hvor dygtige de er, og yaw hvilken vej de vender
*/

// Lyskortet tegnes om, når der bygges, flyttes eller fældes
// Kendetegn for det sidste lyskort, så det kun tegnes om, når noget er ændret.
let lightMapKey = '';

// Tidspunkt for næste kontrol af, om lyskortet skal tegnes om.
let nextLightCheck = 0;

// Bløde lyspletter ved de lamper, der tændes om aftenen.
let halo = null;

// Ser cirka to gange i sekundet efter ændringer og tegner lyskortet om, hvis der er nogen.
function updateLightMap() {
  if (!playing || realTime < nextLightCheck) {
    return;
  }
  nextLightCheck = realTime + 0.6;
  let signature =
    state.slot + worldLeft + ',' + worldBack + '|' + state.lifts.length + '|' + state.paths.length;
  for (const b of state.b) {
    if (b.mesh) {
      signature += b.mesh.id + ',';
    }
  }
  for (const p of state.paths) {
    signature += (p.mesh?.id || 0) + ',';
  }
  for (const l of state.lifts) {
    signature += (l.mesh?.id || 0) + ',';
  }
  let treeCount = 0;
  let treeHash = 0;
  for (const t of treeList) {
    if (t.on !== false) {
      treeCount++;
      treeHash = (treeHash * 31 + ((t.x * 7) | 0)) | 0;
    }
  }
  signature += treeCount + '/' + treeHash;
  if (signature === lightMapKey) {
    return;
  }
  lightMapKey = signature;
  drawLightMap();
}

// Gør et gitter af tal blødt ved at blande hvert felt med sine naboer.
function blurGrid(values, columns, rowCount, radius) {
  const buffer = new Float32Array(values.length);
  const windowSize = 2 * radius + 1;
  for (let j = 0; j < rowCount; j++) {
    let total = 0;
    const rowStart = j * columns;
    for (let i = -radius; i <= radius; i++) {
      total += values[rowStart + clamp(i, 0, columns - 1)];
    }
    for (let i = 0; i < columns; i++) {
      buffer[rowStart + i] = total / windowSize;
      total +=
        values[rowStart + Math.min(columns - 1, i + radius + 1)] - values[rowStart + Math.max(0, i - radius)];
    }
  }
  for (let i = 0; i < columns; i++) {
    let total = 0;
    for (let j = -radius; j <= radius; j++) {
      total += buffer[clamp(j, 0, rowCount - 1) * columns + i];
    }
    for (let j = 0; j < rowCount; j++) {
      values[j * columns + i] = total / windowSize;
      total +=
        buffer[Math.min(rowCount - 1, j + radius + 1) * columns + i] -
        buffer[Math.max(0, j - radius) * columns + i];
    }
  }
}

// Husker, hvilken størrelse kort sneens variation sidst blev regnet ud til.
let snowVariationKey = '';

// De udregnede lyse og mørke pletter i sneen, så de kan bruges igen.
let snowVariationMap = null;

// Regner bløde, tilfældige pletter ud, så sneen ikke ser helt ens ud overalt.
const getSnowVariation = (w, h, x) => {
  const k = [w, h, worldLeft, worldBack].join();
  if (k === snowVariationKey) {
    return snowVariationMap;
  }
  snowVariationKey = k;
  snowVariationMap = new Uint8Array(w * h);
  for (let k = 0, j = 0; j < h; j++) {
    for (let i = 0; i < w; i++, k++) {
      const X = worldLeft + i * x;
      const Z = worldBack + j * x;
      const e = clamp(
        (noise(X * 0.045 + 40, Z * 0.045 + 40, 3) * 0.6 +
          noise(X * 0.16 + 45, Z * 0.16 + 45, 4) * 0.4 -
          0.25) *
          2,
      );
      snowVariationMap[k] = 255 * e * e * (3 - 2 * e);
    }
  }
  return snowVariationMap;
};

// Tegner kortet med skygger ved huse og træer og lys fra vinduer, lamper og bål.
function drawLightMap() {
  const cellSize = LIGHT_MAP.TX;
  const columns = Math.round(worldWidth / cellSize);
  const rowCount = Math.round(worldDepth / cellSize);
  const shade = new Float32Array(columns * rowCount);
  const light = new Float32Array(columns * rowCount);
  const wideGlow = new Float32Array(columns * rowCount);
  const cellIndex = (a, b) => {
    const i = ((a - worldLeft) / cellSize) | 0;
    const j = ((b - worldBack) / cellSize) | 0;
    return i < 0 || j < 0 || i >= columns || j >= rowCount ? -1 : j * columns + i;
  };
  for (const b of state.b) {
    if (!b.mesh || (WALK_THROUGH_BUILDINGS.has(b.t) && b.t !== 'baal')) {
      continue;
    }
    const s = Math.sin(b.r);
    const c = Math.cos(b.r);
    for (const [p, q] of buildingFootprint(b)) {
      const k = cellIndex(b.x + p * c + q * s, b.z - p * s + q * c);
      if (k >= 0) {
        shade[k] = 1;
      }
    }
  }
  // Stationer og master
  const v = vector3(0, 0, 0);
  for (const l of state.lifts) {
    const K = LIFT_TYPES[l.type].k;
    const e = K === 'mat' ? 1.5 : K === 'drag' ? 2 : 4;
    for (const p of [l.a, l.b]) {
      for (let a = -e; a <= e; a += 0.5) {
        for (let b = -e; b <= e; b += 0.5) {
          const k = cellIndex(p[0] + l.dx * a + l.dz * b, p[1] + l.dz * a - l.dx * b);
          if (k >= 0) {
            shade[k] = Math.max(shade[k], 0.55);
          }
        }
      }
    }
  }
  const lampPositions = [];
  const addLamp = (m, strength, keepPosition) => {
    if (!m.isMesh || m.material !== windowMaterial || !m.geometry.attributes.position) {
      return;
    }
    m.updateWorldMatrix(true, false);
    const a = m.geometry.attributes.position;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let n = 0;
    let lx = 1e9;
    let lz = 1e9;
    const flushLamp = () => {
      if (n && keepPosition) {
        lampPositions.push(sx / n, sy / n, sz / n);
      }
      sx = sy = sz = n = 0;
    };
    for (let i = 0; i < a.count; i += 3) {
      v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld);
      const y = v.y - heightAt(v.x, v.z);
      if (y > -1 && y < 9) {
        const k = cellIndex(v.x, v.z);
        if (k >= 0) {
          light[k] = Math.min(5, light[k] + strength);
        }
      }
      if (keepPosition) {
        if (n && Math.hypot(v.x - lx, v.z - lz) > 1.4) {
          flushLamp();
        }
        lx = v.x;
        lz = v.z;
        sx += v.x;
        sy += v.y;
        sz += v.z;
        n++;
      }
    }
    if (keepPosition) {
      flushLamp();
    }
  };
  for (const b of state.b) {
    b.mesh?.traverse((m) => addLamp(m, 0.3));
  }
  for (const p of state.paths) {
    p.mesh?.traverse((m) => addLamp(m, 0.7, 1));
  }
  for (const l of state.lifts) {
    l.mesh?.traverse((m) => addLamp(m, 0.25));
    // Projektørerne på en lift med lys er stærkere end vinduerne
    for (const [x, z] of l.lamper || []) {
      const k = cellIndex(x, z);
      if (k >= 0) {
        light[k] = 16;
      }
    }
  }
  for (const b of state.b) {
    if (b.t === 'baal') {
      const k = cellIndex(b.x, b.z);
      if (k >= 0) {
        light[k] = 26;
      }
    }
  }
  blurGrid(shade, columns, rowCount, 1);
  blurGrid(shade, columns, rowCount, 2);
  wideGlow.set(light);
  blurGrid(light, columns, rowCount, 2);
  blurGrid(light, columns, rowCount, 3);
  blurGrid(light, columns, rowCount, 3);
  blurGrid(wideGlow, columns, rowCount, 7);
  blurGrid(wideGlow, columns, rowCount, 7);
  for (const t of treeList) {
    if (t.on === false) {
      continue;
    }
    const treeRadius = 2.5 * t.s + 0.9;
    const i0 = Math.floor((t.x - treeRadius - worldLeft) / cellSize);
    const i1 = Math.ceil((t.x + treeRadius - worldLeft) / cellSize);
    const j0 = Math.floor((t.z - treeRadius - worldBack) / cellSize);
    const j1 = Math.ceil((t.z + treeRadius - worldBack) / cellSize);
    for (let j = Math.max(0, j0); j <= Math.min(rowCount - 1, j1); j++) {
      for (let i = Math.max(0, i0); i <= Math.min(columns - 1, i1); i++) {
        const d =
          Math.hypot(worldLeft + (i + 0.5) * cellSize - t.x, worldBack + (j + 0.5) * cellSize - t.z) /
          treeRadius;
        if (d < 1) {
          const k = j * columns + i;
          const q = 1 - d * d;
          shade[k] = 1 - (1 - shade[k]) * (1 - 0.62 * q * q);
        }
      }
    }
  }
  const snowVariation = getSnowVariation(columns, rowCount, cellSize);
  const pixels = new Uint8Array(columns * rowCount * 4);
  for (let k = 0, j = 0; j < rowCount; j++) {
    for (let i = 0; i < columns; i++, k++) {
      pixels[k * 4] = 255 * (1 - 0.78 * Math.min(1, shade[k] * 1.15));
      pixels[k * 4 + 1] =
        light[k] + wideGlow[k] > 0.001 ? 255 * (1 - Math.exp(-(light[k] * 2.3 + wideGlow[k] * 1.5))) : 0;
      pixels[k * 4 + 2] = snowVariation[k];
      pixels[k * 4 + 3] = 255;
    }
  }
  const t = new three.DataTexture(pixels, columns, rowCount, three.RGBAFormat);
  t.unpackAlignment = 1;
  t.minFilter = t.magFilter = three.LinearFilter;
  t.needsUpdate = true;
  LIGHT_MAP.t.value.dispose();
  LIGHT_MAP.t.value = t;
  LIGHT_MAP.b.value.set(worldLeft, worldBack, 1 / (columns * cellSize), 1 / (rowCount * cellSize));
  if (!halo) {
    halo = new three.Points(
      new three.BufferGeometry(),
      new three.PointsMaterial({
        size: 7.5,
        map: makeHaloTexture(),
        color: 0xffb45a,
        transparent: true,
        depthWrite: false,
        blending: three.AdditiveBlending,
        fog: false,
        toneMapped: false,
      }),
    );
    halo.frustumCulled = false;
    halo.renderOrder = 24;
    scene.add(halo);
  }
  halo.geometry.dispose();
  halo.geometry = new three.BufferGeometry();
  halo.geometry.setAttribute('position', new three.BufferAttribute(new Float32Array(lampPositions), 3));
}

// Tegner det lille billede af en blød, rund lysplet.
const makeHaloTexture = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const q = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, '#fff');
  q.addColorStop(0.12, '#ffffff88');
  q.addColorStop(0.4, '#ffffff26');
  q.addColorStop(1, '#fff0');
  x.fillStyle = q;
  x.fillRect(0, 0, 64, 64);
  return new three.CanvasTexture(c);
};

// Sand, når spillet er sat på pause, og der ikke køres løb.
const isPaused = () => playing && !speed && !race?.mode;

// Sekunder, der er gået i alt, også mens spillet er på pause.
let realTime = 0;

// Dagens lys lige nu: strength er 0 om natten og 1 midt på dagen, sunset er solnedgangens skær, og weather er mindre i gråvejr.
const dayLight = { strength: 1, sunset: 0, weather: 1 };

// Regner ud, hvor lyst det er efter klokken, årstiden og vejret.
function measureDayLight() {
  const h = state.h;
  dayLight.strength = clamp((h - 6) / 1.4) * clamp(((summerMode ? 21.2 : 19.3) - h) / 1.9);
  dayLight.sunset = clamp(1 - Math.abs(h - (summerMode ? 19 : 17)) / 2) + clamp(1 - Math.abs(h - 7.5) / 1.5);
  dayLight.weather =
    { sol: 1, sky: 0.72, sne: 0.6, blæst: 0.75, storm: 0.48, tø: 0.64, regn: 0.68 }[state.wx] || 0.8;
}

// Giver solen, himmellyset og tågen farve og styrke.
function colorSunAndFog() {
  sun.intensity =
    lerp(0.42, lerp(1.05, 3.25, clamp((dayLight.weather - 0.6) / 0.4)), Math.sqrt(dayLight.strength)) *
    (1 - 0.3 * clamp(dayLight.sunset) * dayLight.strength);
  sun.color
    .setRGB(1, 0.9, 0.72)
    .lerp(tempColorA.setRGB(1, 0.95, 0.9), 1 - dayLight.weather)
    .lerp(tempColorA.setRGB(1, 0.5, 0.13), clamp(dayLight.sunset * 1.3) * dayLight.strength)
    .lerp(tempColorA.setRGB(0.35, 0.5, 1), 1 - dayLight.strength);
  skyLight.intensity = lerp(
    0.8,
    lerp(2.35, 1.12 - 0.42 * clamp(dayLight.sunset), clamp((dayLight.weather - 0.6) / 0.4)),
    dayLight.strength,
  );
  skyLight.color
    .setRGB(0.44, 0.67, 1)
    .lerp(tempColorA.setRGB(0.84, 0.91, 1), clamp((1 - dayLight.weather) * 2))
    .lerp(tempColorA.setRGB(0.2, 0.3, 0.75), 1 - dayLight.strength);
  skyLight.groundColor.setRGB(0.5, 0.6, 0.8);
  tempColorA
    .set(0xc6e0f4)
    .lerp(tempColorB.set(0xcfd9e2), clamp((1 - dayLight.weather) * 2))
    .lerp(tempColorB.set(0xffc08c), clamp(dayLight.sunset) * 0.7 * Math.sqrt(dayLight.strength))
    .lerp(tempColorB.set(0x1b2a55), 1 - dayLight.strength);
  scene.fog.color.copy(tempColorA);
  scene.background.copy(tempColorA);
  sky.material.uniforms.a.value.copy(tempColorA);
}

// Farver himlen og lyset fra lamper og vinduer.
function colorSky() {
  const u = sky.material.uniforms;
  u.s.value.copy(sun.position).sub(sun.target.position).normalize();
  if (dayLight.sunset > 0 && dayLight.strength > 0) {
    u.s.value.y *= 1 - 0.72 * clamp(dayLight.sunset);
  }
  u.s.value.normalize();
  u.sc.value.copy(sun.color);
  u.n.value = 1 - dayLight.strength;
  u.t.value = animationTime;
  u.k.value = state.wx === 'sol' ? 0.4 : dayLight.weather < 0.7 ? 0.95 : 0.68;
  u.f.value = dayLight.strength * clamp((dayLight.weather - 0.5) * 2);
  LIGHT_MAP.n.value = clamp((1 - dayLight.strength) * 1.3 - 0.12);
  updateLightMap();
  if (halo) {
    halo.visible = LIGHT_MAP.n.value > 0.02 && qualityMode !== 'lav';
    halo.material.opacity = LIGHT_MAP.n.value * 0.62;
  }
  sky.material.uniforms.b.value
    .set(0x3f8bd8)
    .lerp(tempColorB.set(0xa9bccb), clamp((1 - dayLight.weather) * 2))
    .lerp(tempColorB.set(0x0a1230), 1 - dayLight.strength);
  scene.userData.fogFar = state.wx === 'storm' ? 165 : isSnowing() ? 230 : 420;
  windowMaterial.color.set(0x5f7f9b).lerp(tempColorA.set(0xffcf6b), clamp((1 - dayLight.strength) * 1.4));
}

// Flytter solen og skyggerne med kameraet.
function moveSunShadow() {
  const sunAzimuth = lerp(-1.35, 0.95, clamp((state.h - 7) / 11)) - 0.15;
  sun.shadow.radius = race?.self ? 2.2 : lerp(2.2, 1.3, clamp((cameraView.dist - 60) / 160));
  const shadowSize = race?.self ? 24 : clamp(cameraView.dist * 0.75, 40, 240);
  const shadowX = Math.round(cameraView.x / 2) * 2;
  const shadowZ = Math.round(cameraView.z / 2) * 2;
  sun.target.position.set(shadowX, cameraView.y, shadowZ - shadowSize * 0.15);
  sun.position.set(
    shadowX + Math.sin(sunAzimuth) * 190,
    cameraView.y + (82 + 58 * dayLight.strength) * (1 - 0.42 * clamp(dayLight.sunset)),
    shadowZ + 70,
  );
  const shadowCam = sun.shadow.camera;
  if (Math.abs(shadowCam.right - shadowSize) > 2) {
    shadowCam.left = -shadowSize;
    shadowCam.right = shadowSize;
    shadowCam.top = shadowSize;
    shadowCam.bottom = -shadowSize;
    shadowCam.near = 5;
    shadowCam.far = 520;
    shadowCam.updateProjectionMatrix();
  }
}

// Hvad der gælder for den gæst, der bliver tegnet lige nu. Genbruges, så der ikke laves nyt for hver gæst.
// onSkis = har udstyret på, hasGear = har udstyret med, walksOnSkis = går på ski, onSled = på kælk, waits = er ved en lift.
const guestLook = {
  liftKind: '',
  onSled: false,
  waits: false,
  hasGear: false,
  walksOnSkis: false,
  onSkis: false,
  onSnowboard: false,
  lyingDown: false,
};

// Finder ud af, om gæsten har udstyr på, sidder på kælk eller venter ved en lift.
function readGuestLook(g, bareGround) {
  const st = g.st;
  const liftKind = g.lift && LIFT_TYPES[g.lift.type].k;
  const onSled = st === 'ski' && g.piste?.t;
  const waits = st === 'board' || st === 'off' || st === 'queue';
  const hasGear =
    g.gear &&
    !onSled &&
    (g.out ||
      (state.h > 7.4 && state.h < 17.4) ||
      (state.h < 20.4 && state.h > 12 && (g.nat || (g.eve?.d === state.day && g.eve.v))));
  const walksOnSkis =
    hasGear &&
    !bareGround &&
    !g.xc &&
    (st === 'walk' || st === 'idle') &&
    (g.y - (st === 'walk' ? g.haev || 0 : 0) > 4.5 || ((g.skub || g.bd) && st === 'walk'));
  const onSkis =
    walksOnSkis ||
    (st === 'off' && hasGear) ||
    st === 'xc' ||
    st === 'pud' ||
    st === 'stop' ||
    st === 'klasse' ||
    st === 'lær' ||
    (g.staff && !g.lift) ||
    st === 'plop' ||
    st === 'ski' ||
    st === 'ride' ||
    g.glide ||
    (waits && liftKind && !hasCabin(g.lift)) ||
    st === 'down';
  guestLook.liftKind = liftKind;
  guestLook.onSled = onSled;
  guestLook.waits = waits;
  guestLook.hasGear = hasGear;
  guestLook.walksOnSkis = walksOnSkis;
  guestLook.onSkis = onSkis;
  guestLook.onSnowboard = g.br && g.age > 9 && !g.xc;
  guestLook.lyingDown = st === 'down' || st === 'sled';
}

// Stillingen for en gæst, der kører ned ad en løjpe eller glider.
function slidingPose(g) {
  const isSkiing = g.st === 'ski';
  const wobbles = g.sk === 0 && g.va;
  if (guestLook.onSled) {
    return 'sit';
  }
  if (isSkiing && g.flyver) {
    return 'grab';
  }
  if (isSkiing && g.sk > 1 && !(g.puk && g.piste?.up.puk)) {
    return poseForStyle(g, guestLook.onSnowboard);
  }
  if (guestLook.onSnowboard) {
    return wobbles ? 'vakl' : g.sk === 3 ? 'carv' : 'ski';
  }
  if (g.sk === 0) {
    return wobbles && isSkiing ? 'vakl' : 'plow';
  }
  if (g.sk === 1) {
    return isSkiing && Math.abs(g.sv || 0) > 0.78 ? 'plow' : 'ski';
  }
  return g.sk === 3 ? 'carv' : 'ski';
}

// Stillingen for en gæst på langrendssporet.
function trackPose(g) {
  if (g.v < 0.2) {
    return 'stand';
  }
  if (g.xs > 0.06) {
    return 'tuck';
  }
  return (animationTime * (1.7 + g.sk * 0.35) + g.off) % 1 < 0.5 ? 'xcA' : 'xcB';
}

// Stillingen for en gæst på et skihold.
function lessonPose(g) {
  if (g.v < 0.2) {
    return 'stand';
  }
  if (g.staff) {
    return 'ski';
  }
  return g.va ? 'vakl' : guestLook.onSnowboard ? 'ski' : 'plow';
}

// Vælger den stilling, gæsten skal tegnes i.
function guestPose(g) {
  const { liftKind, onSnowboard, walksOnSkis, onSkis, lyingDown } = guestLook;
  const st = g.st;
  if (walksOnSkis && st === 'walk' && !g.glide && !onSnowboard) {
    return (animationTime * 1.5 + g.off) % 1 < 0.5 ? 'xcA' : 'xcB';
  }
  if (st === 'klasse' || st === 'stop') {
    return 'stand';
  }
  if (st === 'pud') {
    return g.sk > 1 ? 'carv' : 'ski';
  }
  if (st === 'lær') {
    return lessonPose(g);
  }
  if (st === 'plop') {
    return 'sid';
  }
  if (st === 'xc') {
    return trackPose(g);
  }
  if (lyingDown) {
    return 'stand';
  }
  if (st === 'ride') {
    return liftKind === 'chair' ? 'sit' : liftKind === 'drag' ? 'traek' : 'stand';
  }
  if (st === 'off' && onSkis) {
    return 'glid';
  }
  return st === 'ski' || g.glide ? slidingPose(g) : 'stand';
}

// Lægger gæstens sted, drejning og størrelse i dummyObject.
function placeGuestFigure(g) {
  const { onSled, waits, walksOnSkis, onSkis, lyingDown } = guestLook;
  const st = g.st;
  const walkBounce =
    ((st === 'walk' && !walksOnSkis && !g.bd) || (waits && !onSkis)) && !g.glide
      ? Math.abs(Math.sin(animationTime * 9 + g.off)) * 0.12
      : 0;
  dummyObject.position.set(g.x, g.y + walkBounce + (onSkis ? 0.05 : 0.02) + (onSled ? 0.05 : 0), g.z);
  const tilt = st === 'ski' ? g.pit || 0 : 0;
  dummyObject.rotation.order = tilt ? 'YXZ' : 'XYZ';
  dummyObject.rotation.set(
    tilt,
    g.yaw,
    lyingDown ? 1.45 : st === 'ski' || st === 'pud' || st === 'lær' ? g.lean || 0 : 0,
  );
  dummyObject.scale.setScalar(g.sc);
  dummyObject.updateMatrix();
  dummyObject.rotation.order = 'XYZ';
}

// Jakkens farve. styleJacket er farven fra gæstens måde at stå på ski.
function jacketColor(g, styleJacket) {
  if (g.staff) {
    return STAFF_JACKET_COLOR;
  }
  if (summerMode) {
    return g.col;
  }
  if (g.xc) {
    return g.neo;
  }
  return g.ty === 'rig' ? COLOR_GOLD : g.ty === 'våge' ? DAREDEVIL_JACKET_COLOR : styleJacket || g.col;
}

// Buksernes farve. stylePants er farven fra gæstens måde at stå på ski.
function pantsColor(g, stylePants) {
  if (summerMode) {
    return SHORTS_COLORS[g.id % 4];
  }
  if (g.xc) {
    return g.pro;
  }
  return g.ty === 'rig' ? STAFF_HELMET_COLOR : g.ty === 'våge' ? g.neo : stylePants || g.pc;
}

// Om gæsten har stave i hænderne om vinteren.
function usesPoles(g, pose, styleName) {
  const { onSnowboard, walksOnSkis, waits, onSkis } = guestLook;
  return (
    !onSnowboard &&
    styleName !== 'leg' &&
    !POSES_WITHOUT_POLES.has(pose) &&
    !(g.sk === 0 && g.va) &&
    (['ski', 'pud', 'stop', 'lær', 'xc'].includes(g.st) || g.staff || walksOnSkis || (waits && onSkis) || g.glide)
  );
}

// Hvilket udstyr gæsten har på eller bærer om vinteren.
function winterGear(g, pose) {
  const { onSled, onSkis, hasGear, onSnowboard } = guestLook;
  const st = g.st;
  if (onSled) {
    return 'kælk';
  }
  if (!onSkis) {
    return hasGear && ['walk', 'idle', 'queue', 'board'].includes(st) ? 'bær' : '';
  }
  if (onSnowboard) {
    return 'bræt';
  }
  const isPlowing = pose === 'plow' || pose === 'vakl';
  if ((g.sk === 0 || (g.sk === 1 && st === 'ski')) && isPlowing && st !== 'ride') {
    return 'plov';
  }
  return pose === 'teleV' || pose === 'teleH' ? 'tele' : 'ski';
}

// Tegner en gæst med stilling, farver og udstyr.
function drawGuest(g, isChristmas) {
  const bareGround = !summerMode && THAW.v.value > -14 && g.y < THAW.v.value + 3;
  if (bareGround && g.glide && (g.st === 'walk' || g.st === 'idle')) {
    g.glide = false;
  }
  readGuestLook(g, bareGround);
  placeGuestFigure(g);
  const { liftKind, onSnowboard } = guestLook;
  const st = g.st;
  const pose = guestPose(g);
  tempColorA.setHSL((g.id * 0.37) % 1, 0.75, g.sk === 3 ? 0.3 : 0.45);
  const styleName = !g.staff && !g.vip && skiStyleOf(g);
  const styleJacket = styleName && JACKETS_BY_STYLE[styleName][((g.id / 10) | 0) % 4];
  const stylePants =
    styleName && (PANTS_BY_STYLE[styleName] || (styleName === 'race' ? styleJacket : g.neo));
  const figurePose = summerMode ? summerPose(g, st, liftKind, pose) : pose;
  drawFigure(walkPose(g, figurePose), dummyObject.matrix, {
    hud: SKIN_TONES[[0, 1, 0, 2, 1, 3, 0, 2, 4, 1][(g.id * 7) % 10]],
    ty: summerMode ? 0 : !g.staff && !g.xc && g.ty !== 'alm' ? g.ty : 0,
    jc: jacketColor(g, styleJacket),
    pc: pantsColor(g, stylePants),
    hc: g.staff
      ? STAFF_HELMET_COLOR
      : summerMode && !isOnBike(g, st)
        ? HAIR_COLORS[g.id % 6]
        : g.xc
          ? g.neo
          : HELMET_COLORS[g.sk],
    sc: tempColorA,
    vest: g.sk === 0 && !g.xc && !summerMode,
    hat: isChristmas && g.id % 3 === 0,
    long: g.sk === 3 || g.xc,
    pole: summerMode ? st === 'xc' && !(g.pau > 0) && g.age > 25 : usesPoles(g, pose, styleName),
    br: onSnowboard && !summerMode,
    gear: summerMode ? summerGear(g, st) : winterGear(g, pose),
  });
}

// Tegner alle gæster. Dem langt væk får en enklere figur.
function drawGuests() {
  const isChristmas = phase().k === 'jul';
  const kx = camera.position.x;
  const ky = camera.position.y;
  const kz = camera.position.z;
  for (const g of guests) {
    if (!g.vis || followed?.skjul === g) {
      continue;
    }
    useSimpleFigures = (g.x - kx) ** 2 + (g.y - ky) ** 2 + (g.z - kz) ** 2 > detailDistanceSquared;
    drawGuest(g, isChristmas);
  }
  useSimpleFigures = false;
}

// Tegner springere på skihoppene.
function drawSkiJumpers() {
  for (const b of state.b) {
    const h = BUILDING_TYPES[b.t].hop;
    if (
      summerMode ||
      !h ||
      state.h < 8.5 ||
      state.h > 16.5 ||
      (!b.in && ((animationTime / 9 + b.x) | 0) % 3)
    ) {
      continue;
    }
    const u = (animationTime / 7.5 + hash(b.x | 0, b.z | 0, 1)) % 1;
    let s;
    let air = 0;
    if (u < 0.34) {
      s = -27 * h * (1 - Math.pow(u / 0.34, 1.8));
    } else if (u < 0.68) {
      s = (36 * h * (u - 0.34)) / 0.34;
      air = 1;
    } else {
      s = 36 * h + 17 * h * (1 - Math.pow(1 - (u - 0.68) / 0.32, 2));
    }
    const p = skiJumpPoint(b.x, b.z, b.r, h, s);
    dummyObject.position.set(p.x, p.y + 0.1, p.z);
    dummyObject.rotation.order = 'YXZ';
    dummyObject.rotation.set(air ? 0.5 : u < 0.34 ? 0.45 : 0.1, b.r, 0);
    dummyObject.scale.setScalar(1);
    dummyObject.updateMatrix();
    dummyObject.rotation.order = 'XYZ';
    drawFigure('tuck', dummyObject.matrix, {
      jc: tempColorA.set(JACKET_COLORS[((animationTime / 7.5) | 0) % 10]),
      pc: PANTS_COLORS[7],
      hc: HELMET_COLORS[3],
      sc: NEON_COLORS[4],
      gear: 'ski',
      long: true,
    });
  }
}

// Tegner redderne, når de står på ski.
function drawSkiingRescuers() {
  for (const m of movers) {
    if (m.ski) {
      const y = m.yaw ?? m.mesh.rotation.y;
      const sv = m.load || m.t > 0 ? 0 : Math.sin(animationTime * 2.6 + m.x * 0.05) * 0.42;
      dummyObject.position.set(m.x, m.mesh.position.y + 0.1, m.z);
      dummyObject.rotation.set(0, y + sv, -sv * 0.5);
      dummyObject.scale.setScalar(1.05);
      dummyObject.updateMatrix();
      drawFigure('ski', dummyObject.matrix, {
        jc: COLOR_RED,
        pc: COLOR_BLACK,
        hc: COLOR_WHITE,
        sc: NEON_COLORS[1],
        gear: 'ski',
        pole: !m.load,
        vest: false,
      });
    }
  }
}

// Sender de figurer, der er tegnet, videre til skærmkortet og skjuler resten.
function showFigures() {
  for (const m of allFigureMeshes) {
    m.visible = m.count > 0;
    if (m.count) {
      const a = m.instanceMatrix;
      const c = m.instanceColor;
      a.clearUpdateRanges();
      a.addUpdateRange(0, m.count * 16);
      a.needsUpdate = true;
      if (c) {
        c.clearUpdateRanges();
        c.addUpdateRange(0, m.count * 3);
        c.needsUpdate = true;
      }
    }
  }
}

// Tegner pistemaskinerne, også dem der rydder op efter en lavine.
function drawAllGroomers() {
  const h = state.h;
  let n = playing ? drawGroomers() : 0;
  for (const p of state.pistes) {
    if (p.lav && n < MAX_GROOMERS && h > 6 && h < 22 && groomingDrivers() + state.staff.lav > 0) {
      const L = 9;
      const u = (animationTime * 3) % (2 * L);
      const s = u < L ? 1 : -1;
      const d = clamp(p.lav.d - L / 2 + (u < L ? u : 2 * L - u) - 4, 1, p.len - 1);
      pointOnPiste(p, d, curvePoint);
      const x = curvePoint.x + curvePoint.tz * 2.2;
      const z = curvePoint.z - curvePoint.tx * 2.2;
      dummyObject.position.set(x, heightAt(x, z) + 0.25, z);
      dummyObject.rotation.set(0, Math.atan2(curvePoint.tx * s, curvePoint.tz * s), 0);
      dummyObject.scale.setScalar(1);
      dummyObject.updateMatrix();
      groomerMeshes.setMatrixAt(n++, dummyObject.matrix);
    }
  }
  groomerMeshes.count = n;
  groomerMeshes.instanceMatrix.needsUpdate = true;
}

// Viser blæst og regn hen over skærmen.
function updateStormLook() {
  const u =
    state.wx === 'storm' && playing
      ? clamp((windSpeed() - 8) / 14) * 0.8 + 0.2
      : ((state.wx === 'tø' && state.h > 5 && state.h < 21) || state.wx === 'regn') && playing
        ? 0.6
        : 0;
  const e = byId('storm');
  const q = Math.round(u * 10) / 10;
  if (e._u !== q) {
    e._u = q;
    e.style.opacity = q;
    e.hidden = !q;
    e.classList.toggle('regn', state.wx === 'tø' || state.wx === 'regn');
  }
}

// Flytter snefnuggene, når det sner eller blæser.
function drawFlakes(gameDt) {
  flakes.visible = isSnowing() || (isWindy() && !summerMode);
  if (flakes.visible) {
    const a = flakeGeometry.attributes.position.array;
    const e = cameraView.dist * 0.9 + 20;
    const w = state.wx === 'storm' ? 0.62 : isWindy() ? 0.35 : 0.05;
    for (let i = 0; i < FLAKE_COUNT; i++) {
      flakeOffsets[i * 3] = (flakeOffsets[i * 3] + gameDt * w) % 1;
      flakeOffsets[i * 3 + 1] = (flakeOffsets[i * 3 + 1] - gameDt * 0.1 + 1) % 1;
      a[i * 3] = cameraView.x + (flakeOffsets[i * 3] - 0.5) * e * 1.3;
      a[i * 3 + 1] = cameraView.y + flakeOffsets[i * 3 + 1] * e * 0.8;
      a[i * 3 + 2] = cameraView.z + (flakeOffsets[i * 3 + 2] - 0.5) * e * 1.3;
    }
    flakeGeometry.attributes.position.needsUpdate = true;
    flakes.material.size = cameraView.dist * 0.0085;
  }
}

// Tegner sneen fra de nærmeste snekanoner og snefræsere.
function drawSnowSpray() {
  const snowGuns = [
    ...movers
      .filter((m) => m.k === 'ryd' && m.t > 0)
      .map((m) => ({ x: m.x, y: m.mesh.position.y, z: m.z, r: m.mesh.rotation.y + 1.2 })),
    ...state.pistes.flatMap((p) => p.cann || []),
  ]
    .sort(
      (a, b) =>
        distanceBetween(a.x, a.z, cameraView.x, cameraView.z) -
        distanceBetween(b.x, b.z, cameraView.x, cameraView.z),
    )
    .slice(0, 12);
  spray.visible = snowGuns.length > 0;
  if (snowGuns.length) {
    const a = sprayGeometry.attributes.position.array;
    for (let i = 0; i < SPRAY_COUNT; i++) {
      const b = snowGuns[i % snowGuns.length];
      const u = (animationTime * 0.4 + hash(i, 1, 1)) % 1;
      const r = u * 11;
      const s = (hash(i, 2, 1) - 0.5) * u * 5;
      const x = b.x + Math.sin(b.r) * (1 + r) + Math.cos(b.r) * s;
      const z = b.z + Math.cos(b.r) * (1 + r) - Math.sin(b.r) * s;
      a[i * 3] = x;
      a[i * 3 + 1] = b.y + 3 + u * 4 - u * u * 7 + hash(i, 3, 1) * u * 1.5;
      a[i * 3 + 2] = z;
    }
    sprayGeometry.attributes.position.needsUpdate = true;
  }
}

// Viser mærker over lifte i stykker, lukkede løjper og gæster, der er faldet.
function drawAlerts() {
  let q = 0;
  const showAlert = (x, y, z, c = 3, s = 0.044) => {
    if (q < 26 && !tool && !race?.self) {
      const a = alerts[q++];
      a.visible = true;
      a.material = alertMaterials[c];
      a.scale.set(s, s, 1);
      a.position.set(x, y, z);
    }
  };
  for (const l of state.lifts) {
    if (l.broken > 0) {
      showAlert(l.a[0], heightAt(...l.a) + 9, l.a[1]);
    } else if (!l.runs.length && !l.feeds.length) {
      showAlert(l.b[0], heightAt(...l.b) + 8, l.b[1]);
    }
  }
  for (const p of state.pistes) {
    if (p.lav) {
      pointOnPiste(p, p.lav.d, curvePoint);
      showAlert(curvePoint.x, curvePoint.y + 5, curvePoint.z);
    }
  }
  for (const g of guests) {
    if (g.st === 'down') {
      showAlert(g.x, g.y + 2, g.z, g.help ? 0 : g.sev, [0, 0.018, 0.028, 0.036][g.sev] || 0.02);
    }
  }
  while (q < 26) {
    alerts[q++].visible = false;
  }
}

// Lægger ringen under det, spilleren har valgt, og følger en valgt gæst.
function drawSelectionRing(dt) {
  if (selected && !tool) {
    let x;
    let z;
    let r = 2;
    let y;
    if (selected.kind === 'b') {
      x = selected.x;
      z = selected.z;
      r = BUILDING_TYPES[selected.t].r + 1;
    } else if (selected.kind === 'lift') {
      [x, z] = selected.a;
      r = 7;
    } else if (selected.kind === 'vej') {
      const m = selected.s[selected.s.length >> 1];
      x = m.x;
      z = m.z;
      r = 5;
    } else if (selected.kind === 'piste') {
      x = selected.s[0].x;
      z = selected.s[0].z;
      r = 5;
    } else {
      x = selected.x;
      z = selected.z;
      y = selected.y;
      if (speed) {
        cameraView.x = lerp(cameraView.x, x, clamp(dt * 2));
        cameraView.z = lerp(cameraView.z, z, clamp(dt * 2));
      }
    }
    selectionRing.visible = selected.vis !== false;
    selectionRing.position.set(x, (y ?? heightAt(x, z)) + 0.4, z);
    selectionRing.scale.setScalar(r);
  } else {
    selectionRing.visible = false;
  }
}

// Tænder lyset på løjper med lys, når det bliver mørkt.
function lightPistes() {
  for (const p of state.pistes) {
    if (p.up.lys) {
      const m = p.mesh.userData.m;
      if (m) {
        m.emissive.setRGB(1, 0.93, 0.75);
        m.emissiveIntensity = (1 - dayLight.strength) * 0.42;
      }
      const k = p.mesh.userData.pk;
      if (k) {
        k.emissive.setRGB(1, 0.93, 0.75);
        k.emissiveIntensity = (1 - dayLight.strength) * 0.3;
      }
    }
  }
}

// Viser på skærmen, om spillet er sat på pause.
function updatePauseLook(isStopped) {
  const st = byId('storm');
  if (st._p !== isStopped) {
    st._p = isStopped;
    st.classList.toggle('pau', isStopped);
  }
}

// Tegner hele billedet: sol, himmel, vejr, gæster, maskiner, advarsler og kamera.
function draw(dt) {
  const gameDt = isPaused() ? 0 : dt;
  realTime += dt;
  animationTime += gameDt;
  moveWalkways(animationTime);
  updateTunnelShade();
  updatePauseLook(!gameDt);
  measureDayLight();
  colorSunAndFog();
  colorSky();
  moveSunShadow();
  for (const l of state.lifts) {
    drawLift(l);
  }
  for (const m of allFigureMeshes) {
    m.count = 0;
  }
  drawGuests();
  drawSkiJumpers();
  drawSkiingRescuers();
  drawVenueGuests();
  drawRinkAndCarousel();
  drawRetainingWalls();
  drawDog();
  drawVip(dt);
  drawAdPlane();
  drawRivalSign();
  drawCars();
  drawTrain();
  drawShow();
  drawAnimals();
  drawCows();
  drawRace?.();
  drawAvalanches(gameDt);
  drawHeightMap(dt);
  showFigures();
  updatePuffsAndSmoke();
  drawRoadCars();
  drawFireworks();
  drawSleigh();
  fireworkTime -= gameDt;
  busMesh.visible = bus.st !== 'væk';
  busMesh.position.set(bus.x, 0.1, 98.3);
  drawAllGroomers();
  updateStormLook();
  drawFlakes(gameDt);
  drawSnowSpray();
  drawSigns();
  drawAlerts();
  drawSelectionRing(dt);
  lightPistes();
  updateFollowCamera(dt);
  placeCamera(dt);
  updateTreeDetail();
  rocks.castShadow = cameraView.dist < 120;
  renderer.shadowMap.needsUpdate =
    frameCount++ % (shadowInterval * (cameraView.dist > 130 ? 2 : 1) * (tool ? 5 : 1)) === 0;
  renderer.render(scene, camera);
}
