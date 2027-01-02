/*
  Veje, stier, transportbånd og langrendsspor. En vej har t = type, s = punkter og len = længde.
  Her er også skihoppet, pynten til højtiderne, julemandens kane og redningshelikopteren.
*/

// Veje og stier
// Vejtyper: navn, bredde (w), pris pr. meter (per) og forklaring.
const PATH_TYPES = {
  gade: {
    name: 'Gågade',
    w: 5,
    per: 90,
    info: 'Brosten og gadelygter. Gæsterne går hurtigere og bliver glade. Kan få broer og tunneler',
  },
  sti: { name: 'Gangsti', w: 2.6, per: 35, info: 'Smal og billig sti mellem husene. Kan gå på bro over en løjpe' },
  lang: {
    name: 'Langrendsspor',
    w: 4.6,
    per: 55,
    info: 'Fladt spor til langrendsløbere. Kan gå på bro over veje og løjper og i tunnel under huse',
  },
  baand: {
    name: 'Transportbånd',
    w: 3.6,
    per: 260,
    info: 'Kører gæsterne hen over de flade stykker, også mellem to lifte. Der er et bånd hver vej',
  },
  vandre: {
    name: 'Vandresti',
    w: 1.9,
    per: 22,
    info: 'Gerne op ad bjerget, forbi hytter, søer og udsigtspunkter',
  },
  bil: { name: 'Bilvej', w: 6, per: 150, info: 'Asfalt med biler, så byen får liv' },
};

// Tegner et mønster, der kan gentages hen ad en vej.
const patternTexture = (f, u, v) => {
  const c = document.createElement('canvas');
  c.width = u;
  c.height = v;
  f(c.getContext('2d'));
  const t = new three.CanvasTexture(c);
  t.wrapS = t.wrapT = three.RepeatWrapping;
  t.colorSpace = three.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// Mønstre til vejene: brosten, grus, asfalt, skispor og rullebånd.
const PATH_TEXTURES = {
  vandre: patternTexture(
    (context) => {
      context.fillStyle = '#c8a873';
      context.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 420; i++) {
        context.fillStyle = ['#a98754', '#d9bf8f', '#8f7146', '#e3d0a8'][i % 4];
        context.fillRect(hash(i, 5, 1) * 128, hash(i, 6, 1) * 128, 3 + hash(i, 7, 1) * 7, 3);
      }
    },
    128,
    128,
  ),
  baand: patternTexture(
    (context) => {
      context.fillStyle = '#2b3036';
      context.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 8; i++) {
        context.fillStyle = i % 2 ? '#343a41' : '#262b30';
        context.fillRect(0, i * 16, 128, 9);
      }
      context.strokeStyle = '#f0b323';
      context.lineWidth = 9;
      context.beginPath();
      context.moveTo(36, 84);
      context.lineTo(64, 50);
      context.lineTo(92, 84);
      context.stroke();
    },
    128,
    128,
  ),
  lang: patternTexture(
    (context) => {
      context.fillStyle = '#fbfdff';
      context.fillRect(0, 0, 256, 64);
      context.fillStyle = '#dfe9f3';
      for (let i = 0; i < 16; i++) {
        context.fillRect(i * 16, 0, 5, 64);
      }
      for (const u of [52, 72, 184, 204]) {
        context.fillStyle = '#9db8d3';
        context.fillRect(u, 0, 9, 64);
        context.fillStyle = '#c9dbec';
        context.fillRect(u + 6, 0, 3, 64);
      }
    },
    256,
    64,
  ),
  gade: patternTexture(
    (context) => {
      context.fillStyle = '#a08f7c';
      context.fillRect(0, 0, 256, 256);
      for (let j = 0; j < 8; j++) {
        for (let i = -1; i < 6; i++) {
          const shade = 0.82 + hash(i + (i < 0 ? 6 : 0), j, 1) * 0.25;
          context.fillStyle = `rgb(${(205 * shade) | 0},${(188 * shade) | 0},${(164 * shade) | 0})`;
          context.beginPath();
          context.roundRect(i * 51.2 + (j % 2) * 25.6 + 2, j * 32 + 2, 47, 28, 6);
          context.fill();
        }
      }
    },
    256,
    256,
  ),
  sti: patternTexture(
    (context) => {
      context.fillStyle = '#c9b18c';
      context.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 500; i++) {
        context.fillStyle = ['#b59a72', '#d9c5a4', '#a88c66', '#e6d9c2'][i % 4];
        context.fillRect(hash(i, 1, 1) * 128, hash(i, 2, 1) * 128, 3 + hash(i, 3, 1) * 5, 2);
      }
    },
    128,
    128,
  ),
  bil: patternTexture(
    (context) => {
      context.fillStyle = '#565e67';
      context.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 900; i++) {
        context.fillStyle = i % 2 ? '#5e6670' : '#4e565e';
        context.fillRect(hash(i, 1, 1) * 128, hash(i, 2, 1) * 256, 2, 2);
      }
      context.fillStyle = '#e9edf0';
      context.fillRect(61, 30, 6, 110);
    },
    128,
    256,
  ),
};

// To bånd side om side: højre side kører frem, venstre side tilbage
// Transportbåndets to baner: en frem og en tilbage.
const WALKWAY_LANES = [1, -1].map((e) => {
  const t = PATH_TEXTURES.baand.clone();
  t.needsUpdate = true;
  return { e, t, m: new three.MeshLambertMaterial({ map: t, side: three.DoubleSide }) };
});

// Får transportbåndene til at køre.
const moveWalkways = (t) => {
  for (const b of WALKWAY_LANES) {
    b.t.offset.y = (((-t * 3.2) % 1) + 1) % 1;
  }
};

// Bygger et transportbånd med gelænder og skilte.
function walkwayMesh(path, isPreview) {
  const group = new three.Group();
  const builder = new ModelBuilder();
  // Båndets højde, også på broer. Inde i en tunnel bliver det ikke tegnet
  const beltHeight = (point, x, z) =>
    trackLift(path, point.d) > 0
      ? trackSurfaceHeight(path, point.d, x, z)
      : Math.max(heightAt(x, z), point.y);
  const isHidden = (point) => isInTunnel(path, point.d);
  const crossings = crossingsMesh(path, isPreview);
  if (crossings) {
    group.add(crossings);
  }
  const addRibbon = (innerEdge, outerEdge, heightOffset, m, direction) => {
    const positions = [];
    const textureCoords = [];
    const triangles = [];
    path.s.forEach((point, i) => {
      [innerEdge, outerEdge].forEach((sideOffset, j) => {
        const x = point.x - point.tz * sideOffset;
        const z = point.z + point.tx * sideOffset;
        positions.push(x, beltHeight(point, x, z) + heightOffset, z);
        textureCoords.push(direction > 0 ? j : 1 - j, (point.d * direction) / 2.5);
      });
      if (i && !isHidden(point)) {
        const k = i * 2 - 2;
        triangles.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    });
    const e = new three.BufferGeometry();
    e.setAttribute('position', new three.Float32BufferAttribute(positions, 3));
    e.setAttribute('uv', new three.Float32BufferAttribute(textureCoords, 2));
    e.setIndex(triangles);
    e.computeVertexNormals();
    const h = new three.Mesh(e, m);
    h.receiveShadow = true;
    group.add(h);
  };
  for (const { e, m } of WALKWAY_LANES) {
    addRibbon(Math.min(e * 0.2, e * 1.45), Math.max(e * 0.2, e * 1.45), 0.32, m, e);
  }
  const addRail = (sideOffset, h, k, railRadius) => {
    let f = null;
    for (let i = 0; i < path.s.length; i += 2) {
      const point = path.s[Math.min(i, path.s.length - 1)];
      const x = point.x - point.tz * sideOffset;
      const z = point.z + point.tx * sideOffset;
      const v = isHidden(point) ? null : vector3(x, beltHeight(point, x, z) + h, z);
      if (f && v) {
        builder.beam(f, v, railRadius, k);
      }
      f = v;
    }
  };
  addRail(-1.62, 0.26, 0xe6ebee, 0.17);
  addRail(1.62, 0.26, 0xe6ebee, 0.17);
  addRail(0, 0.3, 0xf0b323, 0.11);
  addRail(-1.7, 1.05, 0xd3222c, 0.06);
  addRail(1.7, 1.05, 0xd3222c, 0.06);
  let nextPost = 0.5;
  for (const point of path.s) {
    if ((point.d >= nextPost || point.d >= path.len - 0.01) && !isHidden(point)) {
      nextPost = point.d + 4.5;
      for (const e of [-1, 1]) {
        const x = point.x - point.tz * e * 1.7;
        const z = point.z + point.tx * e * 1.7;
        builder.cyl(0.05, 0.05, 1.05, x, beltHeight(point, x, z), z, 0x5c6a74, 5);
      }
    }
  }
  for (const point of [path.s[0], path.s[path.s.length - 1]]) {
    const yaw = Math.atan2(point.tx, point.tz);
    const s = point === path.s[0] ? -1 : 1;
    const x = point.x + point.tx * s * 0.5;
    const z = point.z + point.tz * s * 0.5;
    builder.rb(3.5, 0.42, 1.5, x, point.y - 0.06, z, 0xb9c0c5, 0.08, yaw);
    const X = x - point.tz * 2.3;
    const Z = z + point.tx * 2.3;
    const y = heightAt(X, Z);
    builder.cyl(0.07, 0.07, 2.7, X, y, Z, 0x39424a, 6);
    builder.rb(1.3, 0.9, 0.12, X, y + 1.9, Z, 0x1c6fd0, 0.06, yaw);
    builder.box(0.75, 0.14, 0.18, X, y + 2.35, Z, 0xffffff, yaw);
    builder.box(0.28, 0.36, 0.18, X, y + 2.12, Z, 0xffffff, yaw);
  }
  const m = new three.Mesh(builder.geo(), modelMaterial);
  m.castShadow = !isPreview;
  group.add(m);
  return group;
}

// Bygger en vandresti med pæle, vejvisere og trin, hvor der er stejlt.
function hikingTrailMesh(path, isPreview, drawOrder) {
  const group = new three.Group();
  const halfWidth = 0.95;
  const material = addThawLayer(
    new three.MeshLambertMaterial({
      map: PATH_TEXTURES.vandre,
      vertexColors: true,
      opacity: isPreview ? 0.75 : 1,
      ...overlayOptions(2),
    }),
    THAW.v,
    'sti',
  );
  group.add(
    stripMesh(
      path.s,
      path.len,
      0.11,
      [
        [-halfWidth - 0.5, -0.04, 0],
        [-halfWidth, 0.02, 1],
        [0, 0.03, 1],
        [halfWidth, 0.02, 1],
        [halfWidth + 0.5, -0.04, 0],
      ],
      material,
      0.6 + drawOrder * 0.004,
      { uv: [2.6, 2.6], fade: false, mask: () => 1, ...crossingStrip(path) },
    ),
  );
  const crossings = crossingsMesh(path, isPreview);
  if (crossings) {
    group.add(crossings);
  }
  if (isPreview) {
    return group;
  }
  const builder = new ModelBuilder();
  let nextPost = 3;
  let postCount = 0;
  for (const point of path.s) {
    if (point.d >= nextPost && !crossingAt(path, point.d)) {
      nextPost = point.d + 20;
      const e = postCount++ % 2 ? 1 : -1;
      const x = point.x - point.tz * e * 1.7;
      const z = point.z + point.tx * e * 1.7;
      const y = heightAt(x, z);
      const yaw = Math.atan2(point.tx, point.tz);
      builder.cyl(0.08, 0.1, 1.5, x, y - 0.1, z, 0x7a5230, 6);
      builder.rb(0.3, 0.3, 0.2, x, y + 1.05, z, 0xf4f6f7, 0.03, yaw);
      builder.rb(0.31, 0.11, 0.22, x, y + 1.15, z, 0xd3222c, 0.02, yaw);
      if (postCount % 3 === 1) {
        builder.cyl(0.09, 0.11, 2.6, x, y - 0.1, z, 0x7a5230, 6);
        builder.rb(
          1.5,
          0.38,
          0.12,
          x + point.tx * 0.5,
          y + 2,
          z + point.tz * 0.5,
          0xe2b13c,
          0.05,
          yaw + Math.PI / 2,
        );
      }
    }
  }
  // Trappetrin, hvor det er stejlt
  let nextStep = 2;
  for (const point of path.s) {
    if (point.d >= nextStep) {
      nextStep += 0.9;
      if (Math.abs(point.sl) > 0.3 && !crossingAt(path, point.d)) {
        builder.rb(
          1.8,
          0.2,
          0.24,
          point.x,
          heightAt(point.x, point.z) - 0.02,
          point.z,
          0x87592f,
          0.03,
          Math.atan2(point.tx, point.tz),
        );
      }
    }
  }
  const mesh = new three.Mesh(builder.geo(), modelMaterial);
  mesh.castShadow = true;
  group.add(mesh);
  return group;
}

// Bygger en vej eller sti med snekanter og lygter.
function pathMesh(path, others = [], isPreview, drawOrder = 0) {
  if (path.t === 'vandre') {
    return hikingTrailMesh(path, isPreview, drawOrder);
  }
  if (path.t === 'baand') {
    return walkwayMesh(path, isPreview);
  }
  const pathType = PATH_TYPES[path.t];
  const halfWidth = pathType.w / 2;
  const group = new three.Group();
  const m = addThawLayer(
    new three.MeshLambertMaterial({
      map: PATH_TEXTURES[path.t],
      vertexColors: true,
      opacity: isPreview ? 0.75 : 1,
      ...overlayOptions(2),
    }),
    THAW.v,
    'sti',
  );
  const textureSize =
    path.t === 'bil'
      ? [pathType.w, 8]
      : path.t === 'lang'
        ? [pathType.w, 4]
        : path.t === 'gade'
          ? [4, 4]
          : [2.6, 2.6];
  const surface = stripMesh(
    path.s,
    path.len,
    0.12,
    [
      [-halfWidth, 0, 1],
      [0, 0.02, 1],
      [halfWidth, 0, 1],
    ],
    m,
    0.5 + drawOrder * 0.004 + (path.t === 'bil' ? 0 : 0.2),
    { uv: textureSize, fade: false, ...crossingStrip(path) },
  );
  const uvAttribute = surface.geometry.attributes.uv;
  if (path.t === 'bil' || path.t === 'lang') {
    for (let i = 0; i < uvAttribute.count; i++) {
      uvAttribute.setX(i, uvAttribute.getX(i) + 0.5);
    }
  }
  group.add(surface);
  const snowLine =
    path.t === 'lang' ? (group.userData.uS = { value: isPreview ? -20 : (path.uS ?? THAW.v.value) }) : THAW.v;
  const edgeMaterial = addThawLayer(
    new three.MeshLambertMaterial({ vertexColors: true, ...overlayOptions(1) }),
    snowLine,
    'spor',
  );
  const edgeMask = (x, z) => (isInsideTrack(x, z, others, 0.2) ? 0 : 1);
  if (path.t === 'lang' && !isPreview) {
    surface.material = m.clone();
    addThawLayer(surface.material, snowLine, 'spor');
  }
  for (const e of [-1, 1]) {
    group.add(
      stripMesh(
        path.s,
        path.len,
        0.1,
        [
          [e * (halfWidth + 1.3), -0.08, 0],
          [e * (halfWidth + 0.7), 0.24, 0.9],
          [e * (halfWidth + 0.2), 0.26, 1],
          [e * (halfWidth - 0.12), 0.02, 0.9],
        ].sort((a, b) => a[0] - b[0]),
        edgeMaterial,
        0.8,
        { fade: false, mask: (x, z, point) => (crossingAt(path, point.d) ? 0 : edgeMask(x, z)) },
      ),
    );
  }
  const crossings = crossingsMesh(path, isPreview);
  if (crossings) {
    group.add(crossings);
  }
  // Rækkernes egen synlighed ligger i masken
  if (!isPreview && path.t === 'lang') {
    const b = new ModelBuilder();
    let nextPost = 4;
    let postCount = 0;
    for (const point of path.s) {
      if (point.d >= nextPost) {
        nextPost += 17;
        const e = postCount++ % 2 ? 1 : -1;
        const x = point.x - point.tz * e * (halfWidth + 0.7);
        const z = point.z + point.tx * e * (halfWidth + 0.7);
        const y = heightAt(x, z);
        if (isInsideTrack(x, z, others, 0.3) || crossingAt(path, point.d)) {
          continue;
        }
        b.cyl(0.06, 0.06, 1.9, x, y, z, 0xf2f4f5, 6);
        b.rb(0.75, 0.42, 0.09, x, y + 1.45, z, 0x7a3fa0, 0.04, Math.atan2(point.tx, point.tz));
        b.rb(0.45, 0.1, 0.12, x, y + 1.61, z, 0xffffff, 0.02, Math.atan2(point.tx, point.tz));
      }
    }
    if (b.p.length) {
      const m = new three.Mesh(b.geo(), modelMaterial);
      m.castShadow = true;
      group.add(m);
    }
  } else if (!isPreview && path.t !== 'sti') {
    const b = new ModelBuilder();
    const lamps = new ModelBuilder();
    let nextPost = 5;
    let postCount = 0;
    for (const point of path.s) {
      if (point.d >= nextPost) {
        nextPost += 11;
        const e = postCount++ % 2 ? 1 : -1;
        const x = point.x - point.tz * e * (halfWidth + 0.7);
        const z = point.z + point.tx * e * (halfWidth + 0.7);
        const y = heightAt(x, z);
        if (isInsideTrack(x, z, others, 0.4) || crossingAt(path, point.d)) {
          continue;
        }
        b.cyl(0.13, 0.2, 0.5, x, y, z, 0x27313c, 8);
        b.cyl(0.06, 0.09, 3.7, x, y, z, 0x27313c, 8);
        b.rb(0.75, 0.14, 0.75, x, y + 4.3, z, 0x27313c, 0.05);
        b.at(new three.ConeGeometry(0.36, 0.35, 6), 0x27313c, x, y + 4.6, z);
        b.rb(0.55, 0.14, 0.55, x, y + 4.68, z, SNOW, 0.06);
        lamps.rb(0.42, 0.6, 0.42, x, y + 3.7, z, SNOW, 0.1);
      }
    }
    if (b.p.length) {
      const a = new three.Mesh(b.geo(), modelMaterial);
      a.castShadow = true;
      group.add(a);
      group.add(new three.Mesh(lamps.geo(), windowMaterial));
    }
  }
  return group;
}

// Gaderne og bilvejen, som byen starter med.
const START_PATHS = [
  [
    [0, 95],
    [0, 56],
  ],
  [
    [-34, 56],
    [34, 56],
  ],
  [
    [-13, 92],
    [13, 92],
  ],
].map((pts) => ({ t: 'gade', base: true, pts }));

START_PATHS.push({
  t: 'bil',
  base: true,
  pts: [
    [-238, 100],
    [-80, 100],
    [80, 100],
    [238, 100],
  ],
});

// Finder stedet på en løjpe, når man er kørt d meter ned ad den.
function pointOnPiste(sm, d, o) {
  const s = sm.s;
  let a = 0;
  let b = s.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    s[m].d <= d ? (a = m) : (b = m);
  }
  const p = s[a];
  const q = s[b];
  const t = clamp((d - p.d) / (q.d - p.d || 1));
  o.x = lerp(p.x, q.x, t);
  o.z = lerp(p.z, q.z, t);
  o.tx = p.tx;
  o.tz = p.tz;
  return o;
}

// Skihop: s = afstand fra hoppekanten langs faldretningen, k = størrelse
// Resultatet fra skiJumpPoint. Den samme genbruges hver gang.
const jumpPoint = {};

// Hvor er skihopperen? Først ned ad rampen, så gennem luften og til sidst på sneen.
function skiJumpPoint(x, z, r, k, s, q = 1) {
  const X = x + Math.sin(r) * s;
  const Z = z + Math.cos(r) * s;
  const y0 = heightAt(x, z) + 2.4 * k;
  const sL = 36 * k * q;
  jumpPoint.x = X;
  jumpPoint.z = Z;
  if (s <= 0) {
    jumpPoint.y = y0 + 17 * k * Math.pow(-s / (28 * k), 1.45);
  } else if (s < sL) {
    const u = s / sL;
    const lx = x + Math.sin(r) * sL;
    const lz = z + Math.cos(r) * sL;
    jumpPoint.y = Math.max(
      heightAt(X, Z) + 0.1,
      lerp(y0, heightAt(lx, lz) + 0.1, u) + 4 * 2.6 * k * u * (1 - u),
    );
  } else {
    jumpPoint.y = heightAt(X, Z) + 0.1;
  }
  return jumpPoint;
}

// Om bjerget er så stejlt oven for hoppet, at rampen ville gå ned i sneen.
const isJumpRampBuried = (x, z, r, k) => {
  for (let s = -28 * k; s < 0; s += k) {
    const p = skiJumpPoint(x, z, r, k, s);
    if (heightAt(p.x, p.z) > p.y + 0.3) {
      return true;
    }
  }
  return false;
};

// Retningen lige ned ad bakken.
const downhillDirection = (x, z) =>
  Math.atan2(heightAt(x - 3, z) - heightAt(x + 3, z), heightAt(x, z - 3) - heightAt(x, z + 3));

// Bygger skihoppet med rampe, dommertårn, længdestreger og flag.
function skiJumpMesh(x, z, direction, size, material = modelMaterial) {
  const builder = new ModelBuilder();
  const halfWidth = 1.5 * size + 0.5;
  const forwardX = Math.sin(direction);
  const forwardZ = Math.cos(direction);
  const pointAt = (along, e, h = 0, g) => {
    const q = skiJumpPoint(x, z, direction, size, along);
    const X = q.x + forwardZ * e;
    const Z = q.z - forwardX * e;
    return vector3(X, (g ? heightAt(X, Z) : q.y) + h, Z);
  };
  const snowColor = new three.Color(0xf7fbff);
  const segments = 18;
  const edgeColor = new three.Color(0xd3222c);
  const addQuad = (a, c, d, e, q) => {
    for (const t of [
      [a, c, d],
      [a, d, e],
    ]) {
      builder.tri(t[0], t[1], t[2], q, q, q);
      builder.tri(t[0], t[2], t[1], q, q, q);
    }
  };
  for (let i = 0; i < segments; i++) {
    const along = (-28 * size * i) / segments;
    const t = (-28 * size * (i + 1)) / segments;
    addQuad(
      pointAt(along, -halfWidth),
      pointAt(along, halfWidth),
      pointAt(t, halfWidth),
      pointAt(t, -halfWidth),
      snowColor,
    );
    for (const e of [-1, 1]) {
      addQuad(
        pointAt(along, e * halfWidth, -0.5),
        pointAt(along, e * halfWidth, 0.7),
        pointAt(t, e * halfWidth, 0.7),
        pointAt(t, e * halfWidth, -0.5),
        edgeColor,
      );
    }
    if (i % 3 === 1 || i === segments - 1) {
      for (const e of [-1, 1]) {
        const u = pointAt(t, e * halfWidth, -0.4);
        const v = pointAt(t, e * halfWidth * 1.5, -1, true);
        builder.beam(v, u, 0.16, 0x8d99a1);
      }
      builder.beam(pointAt(t, -halfWidth * 1.5, -0.5, true), pointAt(t, halfWidth, -0.4), 0.08, 0x9aa6ae);
      builder.beam(pointAt(t, halfWidth * 1.5, -0.5, true), pointAt(t, -halfWidth, -0.4), 0.08, 0x9aa6ae);
    }
  }
  const q = pointAt(-29 * size, 0);
  builder.rb(halfWidth * 2.4, 2.6, 2.8, q.x, q.y - 0.6, q.z, 0xf4f6f7, 0.2, direction);
  builder.rb(halfWidth * 2.6, 0.5, 3.1, q.x, q.y + 2, q.z, 0xd3222c, 0.15, direction);
  builder.rb(halfWidth * 2.4, 0.3, 2.8, q.x, q.y + 2.5, q.z, SNOW, 0.12, direction);
  [
    [18, 0x1c6fd0],
    [25, 0xf0b323],
    [32, 0xd3222c],
  ].forEach(([along, c]) => {
    for (let e = -5; e < 5; e++) {
      builder.beam(
        pointAt(along * size, e * size, 0.14, true),
        pointAt(along * size, (e + 1) * size, 0.14, true),
        0.13,
        c,
      );
    }
  });
  for (let along = 6; along < 46; along += 4) {
    for (const e of [-1, 1]) {
      builder.beam(
        pointAt(along * size, e * 5.4 * size, 0.35, true),
        pointAt((along + 4) * size, e * 5.4 * size, 0.35, true),
        0.16,
        along % 8 ? 0xf4f6f7 : 0x1c6fd0,
      );
      const p = pointAt(along * size, e * 5.4 * size, 0, true);
      builder.cyl(0.06, 0.06, 0.7, p.x, p.y - 0.1, p.z, 0x39424a, 5);
    }
  }
  const judgeTower = pointAt(15 * size, 8 * size, 0, true);
  builder.box(2.2, 4.4 * size + 1, 2.2, judgeTower.x, judgeTower.y - 1, judgeTower.z, 0xe6ebee, direction);
  builder.rb(2.8, 1.5, 2.8, judgeTower.x, judgeTower.y + 4.4 * size, judgeTower.z, 0x20384c, 0.1, direction);
  builder.rb(
    3.1,
    0.35,
    3.1,
    judgeTower.x,
    judgeTower.y + 4.4 * size + 1.5,
    judgeTower.z,
    SNOW,
    0.12,
    direction,
  );
  for (const e of [-1, 1]) {
    const p = pointAt(48 * size, e * 6.5 * size, 0, true);
    builder.cyl(0.06, 0.06, 4.5, p.x, p.y, p.z, 0xcccccc, 5);
    builder.box(1.5, 1, 0.06, p.x + 0.75, p.y + 3.4, p.z, e < 0 ? 0x1c6fd0 : 0xf0b323);
  }
  const g = new three.Group();
  const o = new three.Mesh(builder.geo(), material);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return g;
}

// Sæsonpynt i byen
// Overflade til lys, der skinner af sig selv.
const glowMaterial = new three.MeshBasicMaterial({ toneMapped: false, vertexColors: true });

// Farverne på julens lyskæder.
const LIGHT_CHAIN_COLORS = [0xff4d4d, 0xffd24d, 0x4dc3ff, 0x7dff7d, 0xff8ad8];

// Pynter byen til jul, påske eller resten af vinteren.
function seasonDecorMesh(season, spot) {
  const group = new three.Group();
  const builder = new ModelBuilder();
  const lights = new ModelBuilder();
  const lines = [70, 80, 88];
  lines.forEach((z, i) => {
    for (const s of [-1, 1]) {
      builder.cyl(0.08, 0.12, 5.6, s * 4.6, 0, z, 0x39424a, 7);
    }
    let p = null;
    for (let q = 0; q <= 14; q++) {
      const u = q / 14;
      const v = vector3(lerp(-4.6, 4.6, u), 5.5 - 1.3 * 4 * u * (1 - u), z);
      if (p) {
        builder.beam(p, v, 0.03, 0x39424a);
        const m = p.clone().add(v).multiplyScalar(0.5);
        if (season === 'jul') {
          lights.at(
            new three.SphereGeometry(0.17, 7, 5),
            LIGHT_CHAIN_COLORS[(q + i) % 5],
            m.x,
            m.y - 0.15,
            m.z,
          );
        } else {
          const color = (
            season === 'påske'
              ? [0xffe066, 0xb8e986, 0xffb3c7, 0xa8d8ff]
              : [0xd3222c, 0xffffff, 0x1c6fd0, 0xf0b323]
          )[(q + i) % 4];
          const flagColor = new three.Color(color);
          const a = vector3(m.x - 0.26, m.y, m.z);
          const c = vector3(m.x + 0.26, m.y, m.z);
          const e = vector3(m.x, m.y - 0.65, m.z);
          builder.tri(a, e, c, flagColor, flagColor, flagColor);
          builder.tri(a, c, e, flagColor, flagColor, flagColor);
        }
      }
      p = v;
    }
  });
  if (spot) {
    const [x, z] = spot;
    if (season === 'jul') {
      addTree(builder, x, z, 1.9, 2, 0.4);
      for (let i = 0; i < 70; i++) {
        const u = i / 70;
        const a = i * 2.4;
        const q = lerp(4, 0.5, u) * (0.9 + hash(i, 1, 1) * 0.1);
        lights.at(
          new three.SphereGeometry(0.17, 6, 5),
          LIGHT_CHAIN_COLORS[i % 5],
          x + Math.cos(a) * q,
          1.7 + u * 9.4,
          z + Math.sin(a) * q,
        );
      }
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 0.4;
        lights.beam(
          vector3(x, 14, z),
          vector3(x + Math.cos(a) * 0.9, 14 + Math.sin(a) * 0.9, z),
          0.16,
          0xffd24d,
        );
      }
      [
        [2.6, 1.8, 0xd3222c],
        [-2.4, 2.2, 0x1c6fd0],
        [1.2, 3, 0x1f8f4d],
        [-1, 3.1, 0xf0b323],
      ].forEach(([a, d, color]) => {
        builder.rb(1, 0.9, 1, x + a, 0, z + d, color, 0.08);
        builder.box(1.05, 0.95, 0.16, x + a, 0, z + d, SNOW);
        builder.box(0.16, 0.95, 1.05, x + a, 0, z + d, SNOW);
      });
    } else if (season === 'påske') {
      [
        [0, 0, 1.5, 0xffe066, 0xff8ab0],
        [2.6, 1.2, 1, 0xa8d8ff, 0xffffff],
        [-2.4, 1, 1.1, 0xb8e986, 0xffe066],
        [1.2, -2, 0.8, 0xffb3c7, 0x7a3fa0],
      ].forEach(([a, d, s, color, q]) => {
        const e = new three.SphereGeometry(s, 16, 12);
        e.scale(1, 1.35, 1);
        builder.at(e, color, x + a, s * 1.2, z + d);
        for (const y of [0.75, 1.25, 1.7]) {
          const ringRadius = s * Math.sqrt(Math.max(0.02, 1 - ((y - 1.2) / 1.35) ** 2));
          builder.at(
            new three.TorusGeometry(ringRadius, 0.09 * s, 6, 20),
            q,
            x + a,
            y * s,
            z + d,
            0,
            0,
            Math.PI / 2,
          );
        }
      });
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4;
        const q = 2.6 + hash(i, 2, 2) * 1.8;
        const X = x + Math.cos(a) * q;
        const Z = z + Math.sin(a) * q;
        builder.cyl(0.03, 0.03, 0.6, X, 0, Z, 0x3d8f4a, 4);
        builder.at(new three.SphereGeometry(0.17, 6, 5), 0xffdf33, X, 0.68, Z);
      }
    } else {
      for (const [a, s] of [
        [-1.6, 1.2],
        [1.6, 0.85],
      ]) {
        const snowman = new ModelBuilder();
        MODELS.snemand(snowman);
        const m = new three.Mesh(snowman.geo(), modelMaterial);
        m.position.set(x + a, 0, z);
        m.scale.setScalar(s);
        m.castShadow = true;
        group.add(m);
      }
    }
  }
  const m = new three.Mesh(builder.geo(), modelMaterial);
  m.castShadow = true;
  group.add(m);
  if (lights.p.length) {
    group.add(new three.Mesh(lights.geo(), glowMaterial));
  }
  return group;
}

// En nissehue.
const santaHatGeometry = buildGeometry((b) => {
  b.at(new three.TorusGeometry(0.29, 0.08, 6, 12), SNOW, 0, 2.02, -0.02, 0, 0, Math.PI / 2);
  b.at(new three.ConeGeometry(0.29, 0.55, 10), 0xd3222c, 0, 2.3, -0.05, 0, 0, -0.2);
  b.at(new three.SphereGeometry(0.1, 8, 6), SNOW, 0, 2.57, -0.11);
});

// Julemandens kane med rensdyr.
const santaMesh = () => {
  const group = new three.Group();
  const mesh = new three.Mesh(
    buildGeometry((builder) => {
      builder.rb(2, 1.1, 3, 0, 0.5, 0, 0xc9302c, 0.3);
      builder.rb(1.8, 1, 0.4, 0, 1.3, -1.3, 0xc9302c, 0.15);
      for (const s of [-1, 1]) {
        builder.beam(vector3(s * 0.8, 0.1, -1.6), vector3(s * 0.8, 0.1, 1.8), 0.09, 0xf0b323);
        builder.beam(vector3(s * 0.8, 0.1, 1.8), vector3(s * 0.8, 0.9, 2.4), 0.09, 0xf0b323);
      }
      builder.at(new three.SphereGeometry(0.75, 10, 8), 0x8a5a35, 0, 1.8, -0.8);
      builder.at(new three.SphereGeometry(0.55, 10, 8), 0xc9302c, 0, 1.8, 0.4);
      builder.at(new three.SphereGeometry(0.33, 10, 8), 0xf0bd98, 0, 2.5, 0.45);
      builder.at(new three.SphereGeometry(0.36, 10, 8), SNOW, 0, 2.33, 0.55);
      builder.at(new three.ConeGeometry(0.34, 0.7, 10), 0xc9302c, 0, 3, 0.4);
      for (let i = 0; i < 3; i++) {
        for (const s of [-1, 1]) {
          const x = s * 0.75;
          const z = 4.5 + i * 2.6;
          builder.cap(0.36, 1, x, 1.2, z, 0x7a5232, Math.PI / 2);
          builder.cap(0.17, 0.5, x, 1.75, z + 0.8, 0x7a5232, 0.5);
          builder.at(new three.SphereGeometry(0.24, 8, 6), 0x7a5232, x, 2.1, z + 1.1);
          builder.at(new three.SphereGeometry(0.09, 6, 5), i === 2 ? 0xff3b3b : 0x222222, x, 2.08, z + 1.36);
          for (const e of [-1, 1]) {
            builder.beam(
              vector3(x + e * 0.1, 2.25, z + 1),
              vector3(x + e * 0.45, 2.9, z + 0.9),
              0.04,
              0xd9b07a,
            );
            builder.beam(
              vector3(x + e * 0.3, 2.6, z + 0.95),
              vector3(x + e * 0.5, 2.6, z + 1.2),
              0.03,
              0xd9b07a,
            );
            for (const q of [-0.5, 0.5]) {
              builder.beam(
                vector3(x + e * 0.18, 1, z + q),
                vector3(x + e * 0.18, 0.2, z + q * 1.7),
                0.07,
                0x5f3b25,
              );
            }
          }
        }
      }
      for (const s of [-1, 1]) {
        builder.beam(vector3(s * 0.5, 1.2, 1.4), vector3(s * 0.75, 1.4, 10), 0.03, 0xf0b323);
      }
    }),
    modelMaterial,
  );
  group.add(mesh);
  return group;
};

// Redningshelikopter
// Redningshelikopteren med rotor.
function helicopterMesh() {
  const group = new three.Group();
  const body = new three.Mesh(
    buildGeometry((builder) => {
      builder.rb(1.9, 1.8, 3.4, 0, 0.5, 0.4, 0xd3222c, 0.6);
      builder.rb(1.75, 0.95, 1.3, 0, 1.05, 1.5, 0x20384c, 0.4);
      builder.rb(1.95, 0.35, 2.6, 0, 0.95, 0.2, 0xf4f6f7, 0.1);
      builder.beam(vector3(0, 1.5, -1), vector3(0, 1.9, -5), 0.28, 0xd3222c);
      builder.box(0.12, 1.4, 0.8, 0, 1.6, -5, 0xf4f6f7);
      builder.cyl(0.1, 0.1, 0.6, 0, 2.2, 0.2, 0x39424a, 6);
      for (const s of [-1, 1]) {
        builder.cap(0.07, 3, s * 0.9, 0, 0.3, 0x39424a, Math.PI / 2);
        builder.beam(vector3(s * 0.9, 0, 1), vector3(s * 0.6, 0.7, 1), 0.05, 0x39424a);
        builder.beam(vector3(s * 0.9, 0, -0.5), vector3(s * 0.6, 0.7, -0.5), 0.05, 0x39424a);
      }
      builder.box(0.7, 0.22, 0.05, 0.99, 1.4, -0.2, 0xffffff, Math.PI / 2);
    }),
    modelMaterial,
  );
  const rotor = new three.Mesh(
    buildGeometry((builder) => {
      builder.box(8, 0.06, 0.28, 0, 0, 0, 0x27313c);
      builder.box(0.28, 0.06, 8, 0, 0, 0, 0x27313c);
    }),
    modelMaterial,
  );
  rotor.position.set(0, 2.8, 0.2);
  body.castShadow = rotor.castShadow = true;
  group.add(body, rotor);
  group.userData.rotor = rotor;
  return group;
}
