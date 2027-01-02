/*
  Løjper, pukler og cykelruter. En løjpe har s = punkter, w = bredde, len = længde, diff = sværhedsgrad og up = udstyr.
  Hvert punkt har x, y, z, d = meter fra starten, tx og tz = retning og sl = stejlhed.
  Udstyr: sne = snekanoner, net = sikkerhedsnet, puk = pukler, park = funpark, lys = lamper, arena = stævneudstyr.
  På løjpen gemmes også kick = hop, cann = snekanoner, hopd = cykelhop og bro = træbroer.
*/

// Løjper
// Løjpernes farver: grøn, blå, rød, sort og orange.
const DIFFICULTY_COLORS = [0x1f8f4d, 0x1c6fd0, 0xd3222c, 0x20242a, 0xe8791c];

// En løjpes normale bredde i meter.
const PISTE_WIDTH = 9;

// Gør spillerens klik til en blød løjpe og måler længde og stejlhed.
function samplePiste(points) {
  const curve = new three.CatmullRomCurve3(
    points.map((p) => vector3(p[0], 0, p[1])),
    false,
    'centripetal',
  );
  const curveLength = curve.getLength();
  const stepCount = Math.max(4, Math.round(curveLength / 1.3));
  const samples = [];
  curve.getSpacedPoints(stepCount).forEach((p, i, a) => {
    samples.push({ x: p.x, z: p.z });
  });
  for (let k = 0; k < 14; k++) {
    for (let i = 1; i < samples.length - 1; i++) {
      const a = samples[i - 1];
      const b = samples[i + 1];
      const p = samples[i];
      p.x = lerp(p.x, (a.x + b.x) / 2, 0.5);
      p.z = lerp(p.z, (a.z + b.z) / 2, 0.5);
    }
  }
  return measureTrack(samples);
}

// Måler højde, afstand, retning og stejlhed for hvert punkt på en løjpe eller vej.
function measureTrack(samples) {
  let totalLength = 0;
  samples.forEach((p, i) => {
    p.y = heightAt(p.x, p.z);
    if (i) {
      const q = samples[i - 1];
      totalLength += Math.hypot(p.x - q.x, p.z - q.z, p.y - q.y);
    }
    p.d = totalLength;
  });
  samples.forEach((p, i) => {
    const a = samples[Math.max(0, i - 1)];
    const b = samples[Math.min(samples.length - 1, i + 1)];
    const tangentLength = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    p.tx = (b.x - a.x) / tangentLength;
    p.tz = (b.z - a.z) / tangentLength;
  });
  const gradients = [];
  for (let i = 0; i + 5 < samples.length; i += 2) {
    const a = samples[i];
    const b = samples[i + 5];
    gradients.push((a.y - b.y) / (Math.hypot(a.x - b.x, a.z - b.z) || 1));
  }
  gradients.sort((a, b) => a - b);
  const steepness = gradients.length ? gradients[Math.floor(gradients.length * 0.82)] : 0.1;
  samples.forEach((p, i) => {
    const a = samples[Math.max(0, i - 3)];
    const b = samples[Math.min(samples.length - 1, i + 3)];
    p.sl = (a.y - b.y) / (Math.hypot(a.x - b.x, a.z - b.z) || 1);
  });
  return { s: samples, len: totalLength, steep: steepness, diff: difficultyOf(steepness) };
}

// Ligger punktet inde på en af de andre løjper eller veje? e = ekstra afstand fra kanten
// Ligger punktet inde på en af løjperne eller vejene? e er ekstra afstand fra kanten.
const isInsideTrack = (x, z, others, e = 0) =>
  others.some((o) => {
    const m = (o.w || PISTE_WIDTH) / 2 + e;
    return (
      x > o.x0 - m &&
      x < o.x1 + m &&
      z > o.z0 - m &&
      z < o.z1 + m &&
      o.s.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < m * m)
    );
  });

// Finder en løjpes yderste kanter, så man hurtigt kan se, om noget er i nærheden.
function setBounds(o) {
  o.x0 = o.z0 = 1e9;
  o.x1 = o.z1 = -1e9;
  for (const q of o.s) {
    o.x0 = Math.min(o.x0, q.x);
    o.x1 = Math.max(o.x1, q.x);
    o.z0 = Math.min(o.z0, q.z);
    o.z1 = Math.max(o.z1, q.z);
  }
  return o;
}

// Lægger et bånd hen over terrænet, fx sne, spor eller vej.
function stripMesh(
  points,
  totalLength,
  heightOffset,
  rows,
  material,
  drawOrder,
  { uv = [2.2, 5], mask, fade = true, col: colorFor, top = (q, x, z) => heightAt(x, z) } = {},
) {
  const positions = [];
  const textureCoords = [];
  const colors = [];
  const triangles = [];
  const rowCount = rows.length;
  points.forEach((q, i) => {
    const e = fade ? clamp(Math.min(q.d, totalLength - q.d) / 4) : 1;
    const pointColor = colorFor ? colorFor(q) : [1, 1, 1];
    const row = typeof rows[0] === 'function' ? rows.map((f) => f(q)) : rows;
    row.forEach(([sideOffset, rowHeight, opacity]) => {
      const x = q.x - q.tz * sideOffset;
      const z = q.z + q.tx * sideOffset;
      positions.push(x, top(q, x, z) + heightOffset + rowHeight * e, z);
      textureCoords.push(sideOffset / uv[0], q.d / uv[1]);
      colors.push(...pointColor, opacity * (mask ? mask(x, z, q) : clamp(e * 1.5)));
    });
    if (i) {
      for (let j = 0; j < rowCount - 1; j++) {
        const e = i * rowCount + j;
        const f = e - rowCount;
        triangles.push(f, f + 1, e, f + 1, e + 1, e);
      }
    }
  });
  const e = new three.BufferGeometry();
  e.setAttribute('position', new three.Float32BufferAttribute(positions, 3));
  e.setAttribute('uv', new three.Float32BufferAttribute(textureCoords, 2));
  e.setAttribute('color', new three.Float32BufferAttribute(colors, 4));
  e.setIndex(triangles);
  e.computeVertexNormals();
  const mesh = new three.Mesh(e, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = drawOrder;
  return mesh;
}

// Samler flere bånd med samme overflade til ét, så grafikkortet kun skal tegne én ting.
function mergeStrips(strips) {
  const merged = new three.BufferGeometry();
  const triangles = [];
  const values = { position: [], uv: [], color: [], normal: [] };
  let first = 0;
  for (const strip of strips) {
    const { attributes, index } = strip.geometry;
    for (const name in values) {
      for (const v of attributes[name].array) {
        values[name].push(v);
      }
    }
    for (const i of index.array) {
      triangles.push(i + first);
    }
    first += attributes.position.count;
    strip.geometry.dispose();
  }
  for (const name in values) {
    merged.setAttribute(name, new three.Float32BufferAttribute(values[name], name === 'uv' ? 2 : name === 'color' ? 4 : 3));
  }
  merged.setIndex(triangles);
  strips[0].geometry = merged;
  return strips[0];
}

// Indstillinger, så et bånd ligger pænt oven på sneen uden at flimre.
const overlayOptions = (o) => ({
  polygonOffset: true,
  polygonOffsetFactor: -o,
  polygonOffsetUnits: -o * 2,
  depthWrite: false,
  transparent: true,
});

// Løjpefarverne som tal, så de kan bruges direkte i 3D-figurer.
const DIFFICULTY_RGB = DIFFICULTY_COLORS.map((c) => {
  const k = new three.Color(c);
  return [k.r, k.g, k.b];
});

// Gør stejlhed til sværhedsgrad: 0 = grøn, 1 = blå, 2 = rød, 3 = sort.
const difficultyOf = (v) => (v < 0.28 ? 0 : v < 0.41 ? 1 : v < 0.58 ? 2 : 3);

// Færdig snekanon, som kopieres langs løjperne.
const snowGunGeometry = buildGeometry((b) => MODELS.kanon(b));

// Pukler i højre side af løjpen. Samme formel bruges til sneen og til skiløberne
// Puklernes mål: l = længde, b = bredde, h = højde.
const MOGUL_SIZE = { l: 4.2, b: 3.1, h: 1.05 };

// Hvor på løjpen puklerne ligger, eller null hvis der ingen er.
function mogulZone(p) {
  const n = p.up?.puk || 0;
  const hw = (p.w || PISTE_WIDTH) / 2;
  return n
    ? { a0: hw * 0.08, a1: hw - 0.3, d0: n > 1 ? 9 : p.len * 0.25, d1: n > 1 ? p.len - 15 : p.len * 0.72 }
    : null;
}

// Pukkelens højde i et punkt på løjpen. d = hvor langt nede, a = hvor langt til siden.
function mogulHeight(p, d, a) {
  const z = mogulZone(p);
  if (!z || a < z.a0 || a > z.a1 || d < z.d0 || d > z.d1) {
    return 0;
  }
  const e = clamp((a - z.a0) / 0.7) * clamp((z.a1 - a) / 0.6) * clamp((d - z.d0) / 3) * clamp((z.d1 - d) / 3);
  return (
    e *
    (MOGUL_SIZE.h *
      (0.5 + 0.5 * Math.cos((d / MOGUL_SIZE.l) * 6.283) * Math.cos(((a - z.a0) / MOGUL_SIZE.b) * 6.283)) +
      0.1)
  );
}

// Bygger puklerne i sneen.
function addMogulMesh(piste, points, group) {
  const zone = mogulZone(piste);
  if (!zone || zone.d1 - zone.d0 < 8) {
    return;
  }
  const positions = [];
  const colors = [];
  const triangles = [];
  const stepsAcross = Math.max(5, Math.round((zone.a1 - zone.a0) / 0.5));
  const stepsAlong = Math.round((zone.d1 - zone.d0) / 0.6);
  let k = 0;
  for (let i = 0; i <= stepsAlong; i++) {
    const d = lerp(zone.d0, zone.d1, i / stepsAlong);
    while (k < points.length - 2 && points[k + 1].d < d) {
      k++;
    }
    const p = points[k];
    const q = points[k + 1];
    const t = clamp((d - p.d) / (q.d - p.d || 1));
    const centerX = lerp(p.x, q.x, t);
    const centerZ = lerp(p.z, q.z, t);
    const tx = lerp(p.tx, q.tx, t);
    const tz = lerp(p.tz, q.tz, t);
    for (let j = 0; j <= stepsAcross; j++) {
      const sideOffset = lerp(zone.a0, zone.a1, j / stepsAcross);
      const x = centerX - tz * sideOffset;
      const y = centerZ + tx * sideOffset;
      const bumpHeight = mogulHeight(piste, d, sideOffset);
      const u = clamp(bumpHeight / MOGUL_SIZE.h);
      positions.push(
        x,
        heightAt(x, y) +
          0.34 +
          bumpHeight -
          (j === 0 || j === stepsAcross || i === 0 || i === stepsAlong ? 0.55 : 0),
        y,
      );
      {
        const v = j === 0 || j === stepsAcross || i < 3 || i > stepsAlong - 3 ? 1 : u;
        colors.push(lerp(0.68, 1, v), lerp(0.78, 1, v), lerp(0.9, 1, v));
      }
      if (i && j) {
        const b = i * (stepsAcross + 1) + j;
        triangles.push(b - stepsAcross - 2, b - stepsAcross - 1, b - 1, b - stepsAcross - 1, b, b - 1);
      }
    }
  }
  const e = new three.BufferGeometry();
  e.setAttribute('position', new three.Float32BufferAttribute(positions, 3));
  e.setAttribute('color', new three.Float32BufferAttribute(colors, 3));
  e.setIndex(triangles);
  e.computeVertexNormals();
  const mesh = new three.Mesh(
    e,
    addThawLayer(
      new three.MeshLambertMaterial({ vertexColors: true, side: three.DoubleSide }),
      group.userData.uS,
      'løjpe',
    ),
  );
  mesh.receiveShadow = true;
  group.userData.pk = mesh.material;
  group.add(mesh);
}

// Er det sommer? Ændrer blandt andet sø, skøjtebane og byggeplads.
let summerMode = false;

// Mountainbike-rute: jordspor med volde i svingene, hop og træbroer
// Jordoverfladen på cykelruterne.
const bikeTrailMaterial = new three.MeshLambertMaterial({
  vertexColors: true,
  color: 0x9b6a3f,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -4,
  depthWrite: false,
  transparent: true,
});

// Bygger en cykelrute med volde i svingene, hop, træbroer og startskilt.
function bikeTrailMesh(trail, heightOffset, drawOrder) {
  const { s: points } = trail;
  const totalLength = trail.len;
  const group = new three.Group();
  const halfWidth = trail.w / 2;
  const builder = new ModelBuilder();
  const signColor = DIFFICULTY_COLORS[trail.ci ?? trail.diff];
  points.forEach((q, i) => {
    const a = points[Math.max(0, i - 3)];
    const c = points[Math.min(points.length - 1, i + 3)];
    q.cv = ((a.tx * c.tz - a.tz * c.tx) / Math.max(1, c.d - a.d)) * 2.5;
  });
  for (let k = 0; k < 3; k++) {
    for (let i = 1; i < points.length - 1; i++) {
      points[i].cv = (points[i - 1].cv + points[i].cv * 2 + points[i + 1].cv) / 4;
    }
  }
  const bermHeight = (q, e) => Math.min(1.1, Math.max(0, -e * q.cv) * 5);
  group.add(
    stripMesh(
      points,
      totalLength,
      0.1,
      [
        (q) => [-halfWidth - 1.1, -0.1, 0],
        (q) => [-halfWidth - 0.35, 0.05 + bermHeight(q, -1), 1],
        (q) => [-halfWidth + 0.5, 0.02 + bermHeight(q, -1) * 0.25, 1],
        (q) => [0, 0, 1],
        (q) => [halfWidth - 0.5, 0.02 + bermHeight(q, 1) * 0.25, 1],
        (q) => [halfWidth + 0.35, 0.05 + bermHeight(q, 1), 1],
        (q) => [halfWidth + 1.1, -0.1, 0],
      ],
      bikeTrailMaterial,
      1 + drawOrder * 0.01,
      {
        mask: (x, z, q) => 1,
        col: (q) => {
          const k = 0.88 + hash(Math.round(q.d * 2), drawOrder, 4) * 0.24;
          return [k, k, k];
        },
      },
    ),
  );
  trail.hopd = [];
  trail.bro = [];
  const difficulty = trail.diff;
  const pointAt = (d) => {
    const i = clamp(Math.round((d / totalLength) * (points.length - 1)), 0, points.length - 1);
    return points[i];
  };
  const besidePoint = (q, a, y) => {
    const x = q.x - q.tz * a;
    const z = q.z + q.tx * a;
    return vector3(x, heightAt(x, z) + y, z);
  };
  const woodMaterial =
    bikeTrailMesh.m ||
    (bikeTrailMesh.m = new three.MeshLambertMaterial({ vertexColors: true, side: three.DoubleSide }));
  const addDeck = (deckStart, deckEnd, deckHeight) => {
    const deckPoints = [];
    for (let u = deckStart; u <= deckEnd + 0.01; u += 0.24) {
      const f = clamp(u / totalLength) * (points.length - 1);
      const i = Math.min(points.length - 2, Math.floor(f));
      const q = f - i;
      const x = points[i];
      const z = points[i + 1];
      const p = { d: u };
      for (const k of ['x', 'z', 'tx', 'tz']) {
        p[k] = lerp(x[k], z[k], q);
      }
      deckPoints.push(p);
    }
    const m = stripMesh(
      deckPoints,
      1e9,
      0.11,
      [(q) => [-1.15, deckHeight(q.d), 1], (q) => [1.15, deckHeight(q.d), 1]],
      woodMaterial,
      0,
      {
        fade: false,
        mask: () => 1,
        col: (q) => {
          const k = Math.floor(q.d / 0.48) % 2 ? 1 : 0.78;
          return [0.42 * k, 0.23 * k, 0.085 * k];
        },
      },
    );
    m.castShadow = true;
    group.add(m);
    for (const e of [-1, 1]) {
      for (let i = 2; i < deckPoints.length; i += 2) {
        builder.beam(
          besidePoint(deckPoints[i - 2], e * 1.15, deckHeight(deckPoints[i - 2].d) + 0.05),
          besidePoint(deckPoints[i], e * 1.15, deckHeight(deckPoints[i].d) + 0.05),
          0.09,
          0x5f3b25,
        );
      }
    }
  };
  for (let d = 16, k = 0; d < totalLength - 16; d += difficulty > 1 ? 21 : 27, k++) {
    const q = pointAt(d);
    if (Math.abs(q.cv) > 0.11) {
      continue;
    }
    if (difficulty && k % 3 === 1 && d < totalLength - 24) {
      const deckEnd = d + 11;
      const deckHeight = (u) => 1.05 * clamp(Math.min(u - d, deckEnd - u) / 2.6);
      trail.bro.push([d, deckEnd]);
      addDeck(d, deckEnd, deckHeight);
      for (let u = d + 2.6; u < deckEnd - 1; u += 2.9) {
        const r = pointAt(u);
        for (const e of [-1, 1]) {
          builder.beam(
            besidePoint(r, e * 0.95, -0.3),
            besidePoint(r, e * 0.95, deckHeight(u)),
            0.09,
            0x5f3b25,
          );
        }
      }
    } else {
      trail.hopd.push(d);
      addDeck(d - 2.6, d, (u) => (0.75 * (u - d + 2.6)) / 2.6);
      const r = pointAt(d);
      for (const e of [-1, 0, 1]) {
        builder.beam(besidePoint(r, e * 0.95, -0.2), besidePoint(r, e * 0.95, 0.7), 0.08, 0x5f3b25);
      }
    }
  }
  let nextPost = 5;
  for (const q of points) {
    if (q.d >= nextPost) {
      nextPost += 13;
      for (const e of [-1, 1]) {
        const c = besidePoint(q, e * (halfWidth + 0.9), 0);
        builder.cyl(0.06, 0.07, 0.9, c.x, c.y - 0.1, c.z, 0xc9a877, 5);
        builder.cyl(0.075, 0.075, 0.24, c.x, c.y + 0.68, c.z, signColor, 5);
      }
    }
  }
  {
    const q = pointAt(3);
    const yaw = Math.atan2(q.tx, q.tz);
    for (const e of [-1, 1]) {
      const c = besidePoint(q, e * (halfWidth + 1.2), -0.3);
      builder.cyl(0.12, 0.14, 4, c.x, c.y, c.z, 0x6b4426, 7);
    }
    const c = besidePoint(q, 0, 3.3);
    builder.rb(trail.w + 2.9, 0.9, 0.18, c.x, c.y - 0.2, c.z, signColor, 0.08, yaw);
    builder.rb(trail.w + 1.5, 0.16, 0.24, c.x, c.y + 0.18, c.z, 0xffffff, 0.03, yaw);
  }
  const m = new three.Mesh(builder.geo(), modelMaterial);
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  return group;
}

// Hvor langt en rail er, og hvor højt den sidder over sneen.
const RAIL_LENGTH = 6;
const RAIL_HEIGHT = 0.95;

// Hvor mange meter man er om at komme op på en rail og ned fra den igen.
const RAIL_ENTRY = 1.6;
const RAIL_EXIT = 2;

// Bygger et hop af sne. spot er midten af løjpen ved hoppets kant, o er hvor langt til siden hoppet står.
// Giver hoppets plads og højder tilbage, så skiløberne kan køre oven på det og ikke igennem det.
function buildJump(builder, spot, o, height, length, halfSpan, low, sideColor) {
  const corner = (f, e, h) => {
    const x = spot.x + spot.tx * f - spot.tz * (o + e);
    const z = spot.z + spot.tz * f + spot.tx * (o + e);
    return vector3(x, heightAt(x, z) + h, z);
  };
  const a = corner(-length, -halfSpan, low);
  const c = corner(-length, halfSpan, low);
  const d = corner(0, -halfSpan, height);
  const f = corner(0, halfSpan, height);
  // Går løjpen på skrå af bjerget, rettes kanten op, så man ikke letter skævt. Forkanten følger sneen.
  const middle = (d.y + f.y) / 2;
  d.y = lerp(middle, d.y, 0.35);
  f.y = lerp(middle, f.y, 0.35);
  const a0 = corner(-length, -halfSpan, -0.3);
  const c0 = corner(-length, halfSpan, -0.3);
  const d0 = corner(0, -halfSpan, -0.3);
  const f0 = corner(0, halfSpan, -0.3);
  const snow = new three.Color(0xf7fbff);
  // Oversiden deles i strimler, så den kan dreje sig blødt fra sneen op til den lige kant
  const top = [];
  const strips = 4;
  for (let i = 0; i < strips; i++) {
    const [l0, r0, l1, r1] = [
      a.clone().lerp(d, i / strips),
      c.clone().lerp(f, i / strips),
      a.clone().lerp(d, (i + 1) / strips),
      c.clone().lerp(f, (i + 1) / strips),
    ];
    top.push([[l0, r0, r1], snow], [[l0, r1, l1], snow]);
  }
  for (const [t, color] of [
    ...top,
    [[d, f, f0], sideColor],
    [[d, f0, d0], sideColor],
    [[a, d, d0], sideColor],
    [[a, d0, a0], sideColor],
    [[c, f0, f], sideColor],
    [[c, c0, f0], sideColor],
  ]) {
    builder.tri(t[0], t[1], t[2], color, color, color);
    builder.tri(t[0], t[2], t[1], color, color, color);
  }
  builder.beam(a.clone(), d.clone(), 0.08, sideColor);
  builder.beam(c.clone(), f.clone(), 0.08, sideColor);
  builder.beam(d.clone(), f.clone(), 0.09, sideColor);
  return {
    x: spot.x - spot.tz * o,
    z: spot.z + spot.tx * o,
    tx: spot.tx,
    tz: spot.tz,
    length,
    halfSpan,
    corners: [a.y, c.y, d.y, f.y],
    pitch: Math.atan((a.y + c.y - d.y - f.y) / 2 / length),
  };
}

// Hvor højt oversiden af et hop eller en rail er på dette sted. Ved siden af giver den et meget lavt tal.
// ignoreSide bruges til gæster, der allerede er på railen, så de ikke falder af i et sving.
function jumpTop(jump, x, z, ignoreSide) {
  const dx = x - jump.x;
  const dz = z - jump.z;
  const along = dx * jump.tx + dz * jump.tz;
  const side = dz * jump.tx - dx * jump.tz;
  if (!ignoreSide && Math.abs(side) > jump.halfSpan) {
    return -1e9;
  }
  const [a, c, d, f] = jump.corners;
  if (jump.rail) {
    if (along < -RAIL_ENTRY || along > RAIL_LENGTH + RAIL_EXIT) {
      return -1e9;
    }
    const offRail = Math.max(clamp(-along / RAIL_ENTRY), clamp((along - RAIL_LENGTH) / RAIL_EXIT));
    return lerp(lerp(a, d, along / RAIL_LENGTH), heightAt(x, z), offRail);
  }
  // Lidt ud over kanten tæller med, så ingen falder ned, lige før de letter
  if (along < -jump.length || along > 0.5) {
    return -1e9;
  }
  const across = (side / jump.halfSpan + 1) / 2;
  return lerp(lerp(a, c, across), lerp(d, f, across), Math.min(1, 1 + along / jump.length));
}

// Det sted på railen, der er tættest på, og hvor meget løberen er oppe på den (0 til 1).
function railPoint(rail, x, z) {
  const along = (x - rail.x) * rail.tx + (z - rail.z) * rail.tz;
  const near = clamp(Math.min(along + RAIL_ENTRY, RAIL_LENGTH + RAIL_EXIT - along) / RAIL_ENTRY);
  return {
    x: lerp(x, rail.x + rail.tx * along, near),
    z: lerp(z, rail.z + rail.tz * along, near),
    near,
  };
}

// Det højeste af alle hop og rails på dette sted af løjpen.
const parkTop = (piste, x, z) => {
  let top = -1e9;
  for (const jump of piste.kick || []) {
    top = Math.max(top, jumpTop(jump, x, z));
  }
  for (const rail of piste.rail || []) {
    top = Math.max(top, jumpTop(rail, x, z));
  }
  return top;
};

// Om noget kan stå her uden at stå på en løjpe, en vej, en bygning eller i vejen for en lift og dens kø.
const isFreeForEquipment = (x, z, piste, others, margin) =>
  !isInsideTrack(x, z, others, margin) &&
  !isInsideTrack(x, z, [piste], 0.5) &&
  !isInsideTrack(x, z, streets(), margin) &&
  !state.b.some((b) => distanceBetween(x, z, b.x, b.z) < BUILDING_TYPES[b.t].r + margin) &&
  !state.lifts.some((lift) => {
    const along = (x - lift.a[0]) * lift.dx + (z - lift.a[1]) * lift.dz;
    const across = Math.abs((x - lift.a[0]) * lift.dz - (z - lift.a[1]) * lift.dx);
    const isStation = along < 12 || along > lift.len - 10;
    return along > -24 && along < lift.len + 12 && across < lift.w + margin + (isStation ? 5.5 : 2);
  });

// Finder gode steder til startportal, målportal, tribune, tavle og startskur på en løjpe.
// Målet ligger et stykke før liften, så køen går fri. En side på 0 betyder, at der ikke er plads.
function raceEquipmentLayout(piste, others) {
  const { s: points, len } = piste;
  const halfWidth = (piste.w || PISTE_WIDTH) / 2;
  const sampleAt = (d) => points[clamp(Math.round((d / len) * (points.length - 1)), 1, points.length - 2)];
  const isFree = (q, sides, alongs, margin) =>
    sides.every((a) =>
      alongs.every((f) =>
        isFreeForEquipment(q.x + q.tx * f - q.tz * a, q.z + q.tz * f + q.tx * a, piste, others, margin),
      ),
    );
  const freeSide = (q, offsets, alongs, margin, first = 1) =>
    [first, -first].find((e) =>
      isFree(
        q,
        offsets.map((o) => e * (halfWidth + o)),
        alongs,
        margin,
      ),
    ) || 0;
  const bestSpot = (from, to, judge) => {
    let best = null;
    const step = from < to ? 1.5 : -1.5;
    for (let d = from; step > 0 ? d <= to : d >= to; d += step) {
      const q = sampleAt(d);
      const spot = { q, ...judge(q) };
      if (isFree(q, [-halfWidth - 1, halfWidth + 1], [0], 0.3)) {
        spot.score += 4;
      }
      if (!best || spot.score > best.score) {
        best = spot;
      }
    }
    return best;
  };
  const startsAtLift = state.lifts.some((lift) => distanceBetween(points[0].x, points[0].z, ...lift.b) < 14);
  const firstStart = Math.min(startsAtLift ? 7 : 3, len * 0.12);
  const start = bestSpot(firstStart, Math.min(firstStart + 6, len * 0.2), (q) => {
    const hut = freeSide(q, [1.6, 4.6], [-2.5, 0.5], 0.6, -1);
    return { hut, score: hut ? 1 : 0 };
  });
  const lastFinish = Math.max(len * 0.7, len - (piste.til ? 28 : 9));
  const finish = bestSpot(lastFinish, Math.max(len * 0.64, lastFinish - 16), (q) => {
    const stand = freeSide(q, [2.7, 5, 7], [-10, -5, 0], 0.5);
    const board = freeSide(q, [3.5], [-3.5, -0.5], 1, -stand || -1);
    return { stand, board: board === stand ? 0 : board, score: (stand ? 2 : 0) + (board && board !== stand ? 1 : 0) };
  });
  return { start, finish };
}

// Bygger en løjpe med kanter, skispor og alt købt udstyr.
function pisteMesh(piste, heightOffset = 0.2, isPreview, others = [], drawOrder = 0) {
  if (piste.mtb && !isPreview) {
    return bikeTrailMesh(piste, heightOffset, drawOrder);
  }
  const { s: points } = piste;
  const difficulty = piste.ci ?? piste.diff;
  const upgrades = piste.up || {};
  const group = new three.Group();
  const halfWidth = (piste.w || PISTE_WIDTH) / 2;
  const totalLength = piste.len;
  const makeStrip = (rows, m, o, x) =>
    stripMesh(points, totalLength, heightOffset, rows, m, o + drawOrder * 0.01, x);
  const addStrip = (rows, m, o, x) => {
    const h = makeStrip(rows, m, o, x);
    group.add(h);
    return h;
  };
  // Sneen toner ud i enderne og lægger sig ikke op på en gade
  const snowMask = (x, z, q) => {
    const fromEnd = Math.min(q.d, totalLength - q.d);
    return clamp(fromEnd / 2.7) * (isPreview || fromEnd > 18 ? 1 : snowBesideStreets(x, z));
  };
  group.userData.spor = [];
  group.userData.kant = [];
  piste.cann = [];
  const groomedMaterial = new three.MeshLambertMaterial({
    vertexColors: true,
    normalMap: groomedNormalMap,
    normalScale: new three.Vector2(0.75, 0.75),
    opacity: isPreview ? 0.85 : 1,
    ...overlayOptions(2),
  });
  group.userData.m = groomedMaterial;
  const snowLine = (group.userData.uS = { value: isPreview ? -20 : (piste.uS ?? -20) });
  addThawLayer(groomedMaterial, snowLine, 'løjpe');
  group.userData.fl = addStrip(
    [
      [-halfWidth - 2, -0.1, 0],
      [-halfWidth - 1.1, 0.2, 0.55],
      [-halfWidth - 0.4, 0.34, 1],
      [-halfWidth + 0.5, 0.06, 1],
      [-halfWidth * 0.55, 0, 1],
      [0, 0, 1],
      [halfWidth * 0.55, 0, 1],
      [halfWidth - 0.5, 0.06, 1],
      [halfWidth + 0.4, 0.34, 1],
      [halfWidth + 1.1, 0.2, 0.55],
      [halfWidth + 2, -0.1, 0],
    ],
    groomedMaterial,
    1,
    { mask: snowMask },
  );
  if (isPreview) {
    const m = new three.MeshBasicMaterial({ toneMapped: false, vertexColors: true, ...overlayOptions(3) });
    addStrip(
      [
        [-halfWidth, 0.1, 0.5],
        [-halfWidth * 0.5, 0.05, 0.38],
        [0, 0.05, 0.38],
        [halfWidth * 0.5, 0.05, 0.38],
        [halfWidth, 0.1, 0.5],
      ],
      m,
      2,
      { col: (q) => DIFFICULTY_RGB[difficultyOf(q.sl)], mask: () => 1 },
    );
  } else {
    const trackMaterial = new three.MeshBasicMaterial({
      toneMapped: false,
      vertexColors: true,
      color: 0x7fa3cf,
      ...overlayOptions(3),
    });
    addThawLayer(trackMaterial, snowLine, 'spor');
    const trackStrips = [];
    for (let t = 0; t < 5; t++) {
      const A = halfWidth * (0.35 + hash(t, drawOrder, 1) * 0.45);
      const F = 0.17 + hash(t, drawOrder, 2) * 0.16;
      const O = hash(t, drawOrder, 3) * 6;
      const trackOffset = (hash(t, drawOrder, 4) - 0.5) * halfWidth * 0.9;
      const F2 = F * (1.7 + hash(t, drawOrder, 5) * 0.5);
      for (const e of [-0.16, 0.16]) {
        const f = (q) =>
          clamp(
            trackOffset + Math.sin(q.d * F + O) * A * 0.65 + Math.sin(q.d * F2 + O * 3) * A * 0.35,
            -halfWidth + 0.7,
            halfWidth - 0.7,
          ) + e;
        const trackOpacity = (q) => 0.3 + 0.2 * Math.sin(q.d * 0.21 + t * 2);
        trackStrips.push(
          makeStrip(
            [(q) => [f(q) - 0.06, 0.05, trackOpacity(q)], (q) => [f(q) + 0.06, 0.05, trackOpacity(q)]],
            trackMaterial,
            2,
          ),
        );
      }
    }
    group.userData.spor.push(mergeStrips(trackStrips));
    group.add(group.userData.spor[0]);
  }
  const crossesItself = (x, z, d, m) => {
    for (let i = 0; i < points.length; i += 2) {
      const c = points[i];
      if (Math.abs(c.d - d) > halfWidth * 2.4 && (c.x - x) ** 2 + (c.z - z) ** 2 < (halfWidth - m) ** 2) {
        return true;
      }
    }
    return false;
  };
  const edgeMaterial = new three.MeshBasicMaterial({
    toneMapped: false,
    vertexColors: true,
    color: DIFFICULTY_COLORS[difficulty],
    ...overlayOptions(4),
  });
  // Den farvede kant toner ud, før løjpen når en samlingsplads
  const edgeMask = (x, z, q) =>
    isInsideTrack(x, z, others, -0.2) || (q && crossesItself(x, z, q.d, 0.3))
      ? 0
      : isPreview
        ? 1
        : smoothStep(0.4, 4, plazaField(x, z)) * (q ? clamp(Math.min(q.d, totalLength - q.d) / 6) : 1);
  const edgeStrips = [];
  for (const e of [-1, 1]) {
    edgeStrips.push(
      makeStrip(
        [
          [e * (halfWidth + 0.1) - 0.17, 0.3, 0.85],
          [e * (halfWidth + 0.1) + 0.17, 0.36, 0.85],
        ],
        edgeMaterial,
        3,
        { mask: edgeMask },
      ),
    );
  }
  group.userData.kant.push(mergeStrips(edgeStrips));
  group.add(group.userData.kant[0]);
  piste.kick = [];
  piste.rail = [];
  if (!isPreview && upgrades.puk) {
    addMogulMesh(piste, points, group);
  }
  if (!isPreview) {
    const builder = new ModelBuilder();
    const lamps = new ModelBuilder();
    const mogulArea = mogulZone(piste);
    let nextPole = mogulArea ? mogulArea.d0 : 1e9;
    let poleCount = 0;
    const raceLayout = upgrades.arena ? raceEquipmentLayout(piste, others) : null;
    piste.maal = raceLayout ? raceLayout.finish.q.d : 0;
    piste.udstyr = [];
    const parkPortalIndex = raceLayout
      ? Math.min(points.length - 3, points.indexOf(raceLayout.start.q) + 5)
      : Math.min(points.length - 3, 4);
    let nextParkItem = Math.max(Math.min(16, totalLength * 0.24), points[parkPortalIndex].d + 5);
    let parkItemCount = 0;
    // Der skal være plads til at lande og rette op før det næste hop
    const parkGap = Math.min(upgrades.park > 1 ? 19 : 27, Math.max(17, totalLength * 0.22));
    const parkEnd = Math.max(
      Math.min(14, totalLength * 0.25),
      raceLayout && !upgrades.puk ? totalLength - piste.maal + 4 : 0,
    );
    // Man skal være landet, før man kommer til målportalen. Det første hop må stå tættere på, hvis løjpen er kort
    const landingRoom = raceLayout && !upgrades.puk ? 7 : 0;
    let nextMarker = 3;
    let nextGun = 16;
    let nextLamp = 8;
    let k = 0;
    const gunGap = upgrades.sne ? 72 / upgrades.sne : 1e9;
    points.forEach((q, i) => {
      const besidePiste = (e, o) => {
        const x = q.x - q.tz * e * (halfWidth + o);
        const z = q.z + q.tx * e * (halfWidth + o);
        return [x, heightAt(x, z), z, isInsideTrack(x, z, others, 0.3) || crossesItself(x, z, q.d, -0.2) || plazaField(x, z) < 1.2];
      };
      if (q.d >= nextMarker) {
        nextMarker += 8;
        for (const e of [-1, 1]) {
          const [x, y0, z, isBlocked] = besidePiste(e, 0.5);
          const y = y0 + 0.2;
          if (isBlocked) {
            continue;
          }
          builder.cyl(0.07, 0.07, 1.3, x, y - 0.2, z, 0xf2f4f5, 6);
          builder.cap(0.15, 0.65, x, y + 1.45, z, DIFFICULTY_COLORS[difficulty]);
          builder.cyl(0.155, 0.155, 0.14, x, y + 1.4, z, SNOW, 8);
        }
      }
      if (upgrades.sne && q.d >= nextGun && q.d < totalLength - 6) {
        nextGun += gunGap;
        const e = k++ % 2 ? 1 : -1;
        const [x, y, z, isBlocked] = besidePiste(e, 2.2);
        if (!isBlocked) {
          const ry = Math.atan2(q.tz * e, -q.tx * e) + 0;
          const dx = q.tz * e;
          const dz = -q.tx * e;
          const a = Math.atan2(dx, dz);
          builder.merge(snowGunGeometry, x, y, z, a);
          piste.cann.push({ x, y, z, r: a });
        }
      }
      // Pukkelpist: orange stokke langs skellet og et skilt ved starten
      if (mogulArea && q.d >= nextPole && q.d <= mogulArea.d1) {
        nextPole += 7;
        const a = mogulArea.a0 - 0.25;
        const x = q.x - q.tz * a;
        const z = q.z + q.tx * a;
        const y = heightAt(x, z);
        builder.cyl(0.05, 0.05, 1.5, x, y, z, 0xe8791c, 5);
        if (!poleCount++) {
          const [X, Y0, Z, isBlocked] = besidePiste(1, 1.1);
          const yaw = Math.atan2(q.tx, q.tz);
          if (!isBlocked) {
            builder.cyl(0.07, 0.07, 2.8, X, Y0, Z, 0x39424a, 6);
            builder.rb(1.5, 1, 0.12, X, Y0 + 1.9, Z, 0xe8791c, 0.06, yaw);
            for (const m of [-0.45, 0, 0.45]) {
              builder.rb(
                0.4,
                0.36,
                0.18,
                X + Math.cos(yaw) * m,
                Y0 + 2.1 + (m ? 0 : 0.18),
                Z - Math.sin(yaw) * m,
                0xffffff,
                0.14,
                yaw,
              );
            }
          }
        }
      }
      // Funpark: hop og rails
      if (upgrades.park && q.d >= nextParkItem && q.d < totalLength - parkEnd - (parkItemCount ? landingRoom : 0)) {
        nextParkItem += parkGap;
        const o = upgrades.puk ? -halfWidth * 0.48 : (parkItemCount % 2 ? 1 : -1) * halfWidth * 0.38;
        const jumpHeight = upgrades.park > 1 && parkItemCount % 3 === 1 ? 2 : 1.4;
        if (parkItemCount++ % 3 === 2) {
          const x = q.x - q.tz * o;
          const z = q.z + q.tx * o;
          const x2 = x + q.tx * RAIL_LENGTH;
          const z2 = z + q.tz * RAIL_LENGTH;
          const a = vector3(x, heightAt(x, z) + RAIL_HEIGHT, z);
          const e = vector3(x2, heightAt(x2, z2) + RAIL_HEIGHT, z2);
          builder.beam(a, e, 0.12, [0xe05592, 0x17a2a8, 0xf0b323][parkItemCount % 3]);
          for (const p of [a, e, a.clone().lerp(e, 0.5)]) {
            builder.cyl(0.09, 0.09, 1.2, p.x, p.y - 1.2, p.z, 0x39424a, 6);
          }
          piste.rail.push({ rail: true, d: q.d, o, x, z, tx: q.tx, tz: q.tz, halfSpan: 0.5, corners: [a.y, a.y, e.y, e.y] });
        } else {
          const sideColor = new three.Color([0xe8791c, 0x1c6fd0, 0xe05592][parkItemCount % 3]);
          const jump = buildJump(builder, q, o, jumpHeight, 3.8, 1.7, 0.15, sideColor);
          const [, , leftTop, rightTop] = jump.corners;
          for (const [e, top] of [
            [-1.7, leftTop],
            [1.7, rightTop],
          ]) {
            const p = vector3(jump.x - q.tz * e, top, jump.z + q.tx * e);
            builder.cyl(0.05, 0.05, 2.4, p.x, p.y - 0.4, p.z, 0x39424a, 5);
            builder.box(
              0.06,
              0.6,
              0.9,
              p.x + q.tx * 0.4,
              p.y + 1.4,
              p.z + q.tz * 0.4,
              sideColor,
              Math.atan2(q.tx, q.tz),
            );
          }
          piste.kick.push({ d: q.d, o, h: jumpHeight, ...jump });
        }
      }
      if (upgrades.park && i === parkPortalIndex) {
        const yaw = Math.atan2(q.tx, q.tz);
        const halfSpan = halfWidth + 0.8;
        let portalTop = q.y + 3.8;
        for (const e of [-1, 1]) {
          const X = q.x - q.tz * e * halfSpan;
          const Z = q.z + q.tx * e * halfSpan;
          const y = heightAt(X, Z);
          builder.cyl(0.3, 0.34, portalTop - y + 0.8, X, y - 0.6, Z, e > 0 ? 0xe05592 : 0x17a2a8, 10);
        }
        builder.rb(halfSpan * 2 + 0.6, 0.9, 0.45, q.x, portalTop - 0.5, q.z, 0xe05592, 0.2, yaw);
        for (let k = 0; k < 7; k++) {
          builder.box(
            halfSpan * 0.16,
            0.4,
            0.52,
            q.x - q.tz * (k - 3) * halfSpan * 0.27,
            portalTop - 0.25,
            q.z + q.tx * (k - 3) * halfSpan * 0.27,
            [0xffffff, 0xf0b323, 0x17a2a8][k % 3],
            yaw,
          );
        }
      }
      if (raceLayout && (q === raceLayout.start.q || q === raceLayout.finish.q)) {
        const F = q === raceLayout.finish.q;
        const yaw = Math.atan2(q.tx, q.tz);
        const halfSpan = halfWidth + 1;
        const placeBeside = (x, f) => {
          const X = q.x + q.tx * f - q.tz * x;
          const Z = q.z + q.tz * f + q.tx * x;
          return [X, heightAt(X, Z), Z];
        };
        const portalTop = Math.max(placeBeside(-halfSpan, 0)[1], placeBeside(halfSpan, 0)[1], q.y) + 4.6;
        for (const e of [-1, 1]) {
          const [x, y, z] = placeBeside(e * halfSpan, 0);
          builder.cyl(0.16, 0.2, portalTop - y + 1, x, y - 1, z, F ? 0xd3222c : 0x1c6fd0, 8);
        }
        builder.rb(
          halfSpan * 2 + 0.6,
          1.35,
          0.3,
          q.x,
          portalTop - 1,
          q.z,
          F ? 0xd3222c : 0x1c6fd0,
          0.12,
          yaw,
        );
        for (let k = 0; k < (F ? 10 : 0); k++) {
          for (let m = 0; m < 2; m++) {
            builder.box(
              halfSpan * 0.18,
              0.3,
              0.36,
              q.x - q.tz * (k - 4.5) * halfSpan * 0.19,
              portalTop - 0.95 + m * 0.32,
              q.z + q.tx * (k - 4.5) * halfSpan * 0.19,
              (k + m) % 2 ? 0x20242a : 0xffffff,
              yaw,
            );
          }
        }
        if (!F) {
          builder.rb(halfSpan * 1.2, 0.35, 0.36, q.x, portalTop - 0.5, q.z, 0xffffff, 0.08, yaw);
        }
        // Mærke på sneen, så man kan se selve start- og mållinjen
        {
          const linePoints = [-0.35, 0.35].map((f) => ({ ...q, d: f, x: q.x + q.tx * f, z: q.z + q.tz * f }));
          const width = (2 * halfWidth - 0.8) / 14;
          const color = (k) => (!F ? [0.02, 0.16, 0.6] : k % 2 ? [0.03, 0.03, 0.04] : [0.75, 0.05, 0.06]);
          const lineMaterial = new three.MeshLambertMaterial({ vertexColors: true, ...overlayOptions(5) });
          group.add(
            mergeStrips(
              Array.from({ length: 14 }, (_, k) =>
                stripMesh(
                  linePoints,
                  1,
                  heightOffset + 0.06,
                  [
                    [(k - 7) * width, 0, 1],
                    [(k - 6) * width, 0, 1],
                  ],
                  lineMaterial,
                  4,
                  { fade: false, mask: () => 1, col: () => color(k) },
                ),
              ),
            ),
          );
        }
        const { stand, board } = raceLayout.finish;
        const { hut } = raceLayout.start;
        if (F && stand) {
          // Alle trin måles fra samme gulv, så tribunen står lige på en skråning
          const floor = Math.max(
            ...[0, 1, 2, 3].map((k) => placeBeside(stand * (halfWidth + 3.2 + k * 1.05), -5)[1] - k * 0.6),
          );
          const [cx, , cz] = placeBeside(stand * (halfWidth + 4.8), -5);
          piste.udstyr.push({ x: cx, z: cz, r: 5.5 });
          for (let k = 0; k < 4; k++) {
            const [x, , z] = placeBeside(stand * (halfWidth + 3.2 + k * 1.05), -5);
            const y = floor;
            builder.rb(1.05, 2.55 + k * 0.6, 9, x, y - 2.2, z, k % 2 ? 0xb9c0c5 : 0xd5dade, 0.05, yaw);
            for (let m = 0; m < 8; m++) {
              if (hash(k, m, 3) > 0.25) {
                const [x2, , z2] = placeBeside(stand * (halfWidth + 3.2 + k * 1.05), -8.7 + m * 1.05);
                addPerson(
                  builder,
                  x2,
                  y + 0.35 + k * 0.6,
                  z2,
                  yaw + (stand * Math.PI) / 2,
                  [0xd3222c, 0x1c6fd0, 0xf0b323, 0x1f8f4d, 0x7a3fa0, 0xe8791c][(k * 3 + m) % 6],
                );
              }
            }
          }
        }
        if (F && board) {
          const [x, y, z] = placeBeside(board * (halfWidth + 3.5), -2);
          const boardYaw = yaw - board * 2.6;
          piste.udstyr.push({ x, z, r: 2 });
          builder.cyl(0.14, 0.14, 5.6, x, y - 0.5, z, 0x39424a, 7);
          builder.rb(3.6, 2.3, 0.35, x, y + 3, z, 0x20242a, 0.1, boardYaw);
          lamps.box(3, 0.3, 0.42, x, y + 4.5, z, SNOW, boardYaw);
          lamps.box(3, 0.22, 0.42, x, y + 3.9, z, SNOW, boardYaw);
          lamps.box(3, 0.22, 0.42, x, y + 3.4, z, SNOW, boardYaw);
        }
        if (!F && hut) {
          const [x, y, z] = placeBeside(hut * (halfWidth + 3), -1);
          piste.udstyr.push({ x, z, r: 2.6 });
          builder.rb(3, 3.9, 3, x, y - 1.4, z, 0xf0f2f4, 0.12, yaw);
          // Blåt bånd, og en åbning ud mod løjpen, hvor løberne kommer ud
          builder.rb(3.1, 0.4, 3.1, x, y + 2.05, z, 0x1c6fd0, 0.06, yaw);
          builder.rb(
            0.14,
            1.95,
            1.5,
            x + q.tz * hut * 1.47,
            y + 0.05,
            z - q.tx * hut * 1.47,
            0x20384c,
            0.05,
            yaw,
          );
          builder.rb(3.4, 0.45, 3.4, x, y + 2.5, z, SNOW, 0.18, yaw);
        }
      }
      if (upgrades.lys && q.d >= nextLamp) {
        nextLamp += 20;
        const e = ((nextLamp / 20) | 0) % 2 ? 1 : -1;
        const [x, y, z, isBlocked] = besidePiste(e, 1.7);
        if (!isBlocked) {
          builder.cyl(0.09, 0.14, 7, x, y - 0.3, z, 0x5c6a74, 7);
          builder.rb(
            1.1,
            0.3,
            0.6,
            x + q.tz * e * 0.5,
            y + 6.6,
            z - q.tx * e * 0.5,
            0x39424a,
            0.08,
            Math.atan2(q.tx, q.tz),
          );
          lamps.box(
            0.9,
            0.12,
            0.45,
            x + q.tz * e * 0.5,
            y + 6.5,
            z - q.tx * e * 0.5,
            SNOW,
            Math.atan2(q.tx, q.tz),
          );
        }
      }
      if (upgrades.net && i && i % 2 === 0 && q.d % 46 < 24) {
        for (const e of [-1, 1]) {
          const [x, y, z, isBlocked] = besidePiste(e, 1.1);
          const p = points[i - 2];
          const x0 = p.x - p.tz * e * (halfWidth + 1.1);
          const z0 = p.z + p.tx * e * (halfWidth + 1.1);
          const y0 = heightAt(x0, z0);
          if (isBlocked || isInsideTrack(x0, z0, others, 0.3) || crossesItself(x0, z0, p.d, -0.2)) {
            continue;
          }
          builder.cyl(0.05, 0.05, 1.5, x, y, z, 0xd3222c, 5);
          for (const h of [0.35, 0.8, 1.25]) {
            builder.beam(vector3(x0, y0 + h, z0), vector3(x, y + h, z), 0.025, 0xe0353f);
          }
          builder.beam(vector3(x0, y0 + 0.35, z0), vector3(x, y + 1.25, z), 0.02, 0xe0353f);
          builder.beam(vector3(x0, y0 + 1.25, z0), vector3(x, y + 0.35, z), 0.02, 0xe0353f);
        }
      }
    });
    if (builder.p.length) {
      const m = new three.Mesh(builder.geo(), modelMaterial);
      m.castShadow = true;
      group.add(m);
    }
    if (lamps.p.length) {
      group.add(new three.Mesh(lamps.geo(), windowMaterial));
    }
  }
  return group;
}
