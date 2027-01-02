/*
  Når man selv kører: fin løjpe, skispor, snesprøjt og en detaljeret figur
  Kameraet, der følger efter løberen
  Slutter løbet og fordeler penge, pokaler og stjerner
*/

// Når man selv kører: løjpen bygges i fin kvalitet, og løberen er en detaljeret figur
// Alt det ekstra fine, der kun bygges, mens man selv kører.
let closeUp = null;

// Bjergets højde, blandet lidt med naboerne, så løjpen bliver jævn.
const smoothHeight = (x, z) =>
  (heightAt(x, z) * 4 +
    heightAt(x + 1.3, z) +
    heightAt(x - 1.3, z) +
    heightAt(x, z + 1.3) +
    heightAt(x, z - 1.3)) /
  8;

// Det sidste punkt fra den bløde linje. Genbruges hver gang for at spare tid.
const smoothPoint = {};

// Finder et punkt på løjpen med bløde sving i stedet for knæk.
function smoothPistePoint(piste, distance) {
  const samples = piste.s;
  const sampleCount = samples.length;
  let low = 0;
  let high = sampleCount - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    samples[middle].d <= distance ? (low = middle) : (high = middle);
  }
  const P1 = samples[low];
  const P2 = samples[high];
  const P0 = samples[Math.max(0, low - 1)];
  const P3 = samples[Math.min(sampleCount - 1, high + 1)];
  const segmentLength = P2.d - P1.d || 1;
  const fraction = clamp((distance - P1.d) / segmentLength);
  const u2 = fraction * fraction;
  const u3 = u2 * fraction;
  for (const k of ['x', 'z']) {
    const m1 = (P2[k] - P0[k]) / 2;
    const m2 = (P3[k] - P1[k]) / 2;
    const tangentKey = k === 'x' ? 'tx' : 'tz';
    smoothPoint[k] =
      (2 * u3 - 3 * u2 + 1) * P1[k] +
      (u3 - 2 * u2 + fraction) * m1 +
      (3 * u2 - 2 * u3) * P2[k] +
      (u3 - u2) * m2;
    smoothPoint[tangentKey] =
      ((6 * u2 - 6 * fraction) * P1[k] +
        (3 * u2 - 4 * fraction + 1) * m1 +
        (6 * fraction - 6 * u2) * P2[k] +
        (3 * u2 - 2 * fraction) * m2) /
      segmentLength;
  }
  const tangentLength = Math.hypot(smoothPoint.tx, smoothPoint.tz) || 1;
  smoothPoint.tx /= tangentLength;
  smoothPoint.tz /= tangentLength;
  return smoothPoint;
}

// Bruges ikke længere. Var formen på løjpens kant.
const EDGE_PROFILE_UNUSED = [
  [0, 0],
  [0.5, 0],
  [0.8, 0.02],
  [1, 0.06],
];

// Formen på tværs af løjpen: flad i midten, med en lille vold ved kanten.
const pisteEdgeHeight = (o, hw) => {
  const a = Math.abs(o);
  return a < hw - 0.5
    ? 0.06 * Math.pow(a / (hw - 0.5), 3)
    : a < hw + 0.4
      ? lerp(0.06, 0.34, (a - hw + 0.5) / 0.9)
      : a < hw + 1.1
        ? lerp(0.34, 0.2, (a - hw - 0.4) / 0.7)
        : lerp(0.2, -0.25, clamp((a - hw - 1.1) / 0.9));
};

// Højden på løjpens overflade, når den vises helt tæt på.
const pisteSurfaceHeight = (p, x, z, o) =>
  p.up?.puk ? heightAt(x, z) + 0.2 : smoothHeight(x, z) + 0.3 + pisteEdgeHeight(o, (p.w || PISTE_WIDTH) / 2);

// Det højeste af hop og rails under ens egen løber. Et meget lavt tal betyder, at der ikke er noget.
const selfJumpTop = (raceData, x, z) => {
  let top = raceData.p.up?.park ? parkTop(raceData.p, x, z) : -1e9;
  if (raceData.ev?.k === 'mo') {
    for (const k of raceData.gates) {
      top = Math.max(top, jumpTop(k, x, z));
    }
  }
  return top;
};

// Mønster af fine riller til den nykørte sne.
const fineGroomNormal = groomedNormalMap.clone();

fineGroomNormal.needsUpdate = true;

fineGroomNormal.wrapS = fineGroomNormal.wrapT = three.RepeatWrapping;

fineGroomNormal.anisotropy = 8;

// Hvor mange stykker skispor der huskes, før de ældste overskrives.
const TRACK_PIECES = 360;

// Gør plads til skisporene, så de kan tegnes løbende.
const makeTrackGeo = () => {
  const g = new three.BufferGeometry();
  g.setAttribute(
    'position',
    new three.BufferAttribute(new Float32Array(TRACK_PIECES * 54), 3).setUsage(three.DynamicDrawUsage),
  );
  g.setAttribute(
    'color',
    new three.BufferAttribute(new Float32Array(TRACK_PIECES * 72), 4).setUsage(three.DynamicDrawUsage),
  );
  return g;
};

// Bygger løjpen i fin kvalitet, med kantstriber, skispor og snesprøjt.
function buildCloseUp(raceData) {
  removeCloseUp();
  const piste = raceData.p;
  const group = new three.Group();
  const halfWidth = (piste?.w || PISTE_WIDTH) / 2;
  closeUp = { G: group, p: piste, skjult: [], vd: cameraView.dist, ti: 0, last: null, puf: [], pi: 0 };
  cameraView.dist = 44;
  const hideObject = (o) => {
    if (o?.visible) {
      o.visible = false;
      closeUp.skjult.push(o);
    }
  };
  borderSigns.forEach(hideObject);
  if (piste && !piste.mtb && !raceData.b) {
    plazaMeshes.forEach(hideObject);
  }
  for (const q of state.pistes) {
    (q.mesh?.userData.spor || []).forEach(hideObject);
  }
  if (piste && !piste.mtb && !raceData.b) {
    (piste.mesh?.userData.kant || []).forEach(hideObject);
    const otherPistes = state.pistes.filter((q) => q !== piste);
    const stepCount = Math.ceil(piste.len / 0.6);
    if (!piste.up.puk) {
      hideObject(piste.mesh?.userData.fl);
      const crossOffsets = [];
      for (let o = -halfWidth - 2; o <= halfWidth + 2.01;) {
        crossOffsets.push(o);
        o += Math.abs(o) > halfWidth - 0.9 ? 0.3 : Math.min(0.7, halfWidth / 8);
      }
      const crossCount = crossOffsets.length;
      const positions = new Float32Array((stepCount + 1) * crossCount * 3);
      const uvs = new Float32Array((stepCount + 1) * crossCount * 2);
      const colors = new Float32Array((stepCount + 1) * crossCount * 4);
      const indices = [];
      for (let i = 0; i <= stepCount; i++) {
        const d = (i / stepCount) * piste.len;
        smoothPistePoint(piste, d);
        const e = clamp((Math.min(d, piste.len - d) / 4) * 1.5);
        for (let j = 0; j < crossCount; j++) {
          const o = crossOffsets[j];
          const a = i * crossCount + j;
          const x = smoothPoint.x - smoothPoint.tz * o;
          const z = smoothPoint.z + smoothPoint.tx * o;
          const A = Math.abs(o);
          positions[a * 3] = x;
          positions[a * 3 + 1] = pisteSurfaceHeight(piste, x, z, o);
          positions[a * 3 + 2] = z;
          uvs[a * 2] = o / 0.9;
          uvs[a * 2 + 1] = d / 0.9;
          const v = 0.965 + 0.035 * Math.sin(d * 0.31 + o * 0.9) * Math.sin(d * 0.13 - o * 0.5);
          colors[a * 4] = v;
          colors[a * 4 + 1] = v;
          colors[a * 4 + 2] = Math.min(1, v + 0.012);
          colors[a * 4 + 3] = e * clamp((halfWidth + 2 - A) / 0.9);
          if (i < stepCount && j < crossCount - 1) {
            indices.push(a, a + crossCount, a + 1, a + 1, a + crossCount, a + crossCount + 1);
          }
        }
      }
      const q = new three.BufferGeometry();
      q.setAttribute('position', new three.BufferAttribute(positions, 3));
      q.setAttribute('uv', new three.BufferAttribute(uvs, 2));
      q.setAttribute('color', new three.BufferAttribute(colors, 4));
      q.setIndex(indices);
      q.computeVertexNormals();
      if (q.attributes.normal.array[1] < 0) {
        for (let i = 0; i < indices.length; i += 3) {
          const t = indices[i + 1];
          indices[i + 1] = indices[i + 2];
          indices[i + 2] = t;
        }
        q.setIndex(indices);
        q.computeVertexNormals();
      }
      const m = new three.MeshLambertMaterial({
        vertexColors: true,
        normalMap: fineGroomNormal,
        normalScale: new three.Vector2(0.3, 0.3),
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -7,
        polygonOffsetUnits: -20,
      });
      addThawLayer(m, piste.mesh.userData.uS || THAW.v, 'løjpe');
      const h = new three.Mesh(q, m);
      h.receiveShadow = true;
      h.renderOrder = 1;
      group.add(h);
    }
    for (const e of [-1, 1]) {
      const positions = [];
      const colors = [];
      const indices = [];
      const c = new three.Color(DIFFICULTY_COLORS[piste.ci ?? piste.diff]);
      for (let i = 0; i <= stepCount; i++) {
        const d = (i / stepCount) * piste.len;
        smoothPistePoint(piste, d);
        for (const w of [-0.055, 0.055]) {
          const o = e * (halfWidth + 0.1) + w;
          const x = smoothPoint.x - smoothPoint.tz * o;
          const z = smoothPoint.z + smoothPoint.tx * o;
          positions.push(x, pisteSurfaceHeight(piste, x, z, o) + 0.06, z);
          colors.push(c.r, c.g, c.b, isInsideTrack(x, z, otherPistes, -0.2) ? 0 : 0.9);
        }
        if (i < stepCount) {
          const a = i * 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const q = new three.BufferGeometry();
      q.setAttribute('position', new three.Float32BufferAttribute(positions, 3));
      q.setAttribute('color', new three.Float32BufferAttribute(colors, 4));
      q.setIndex(indices);
      const h = new three.Mesh(
        q,
        new three.MeshBasicMaterial({
          toneMapped: false,
          vertexColors: true,
          transparent: true,
          side: three.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -9,
          polygonOffsetUnits: -30,
        }),
      );
      h.renderOrder = 2;
      group.add(h);
    }
  }
  closeUp.spor = new three.Mesh(
    makeTrackGeo(),
    new three.MeshBasicMaterial({
      toneMapped: false,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: three.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -16,
      polygonOffsetUnits: -160,
    }),
  );
  closeUp.spor.frustumCulled = false;
  closeUp.spor.renderOrder = 3;
  group.add(closeUp.spor);
  {
    const g = new three.BufferGeometry();
    const N = 460;
    closeUp.N = N;
    g.setAttribute('position', new three.BufferAttribute(new Float32Array(N * 3).fill(-999), 3));
    if (!buildCloseUp.t) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      const r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,.95)');
      r.addColorStop(0.5, 'rgba(255,255,255,.45)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = r;
      x.fillRect(0, 0, 64, 64);
      buildCloseUp.t = new three.CanvasTexture(c);
    }
    closeUp.sky = new three.Points(
      g,
      new three.PointsMaterial({
        map: buildCloseUp.t,
        color: 0xd9e7f7,
        size: 0.52,
        transparent: true,
        depthWrite: false,
        opacity: 0.8,
      }),
    );
    closeUp.sky.frustumCulled = false;
    closeUp.sky.renderOrder = 4;
    group.add(closeUp.sky);
    {
      const g2 = new three.BufferGeometry();
      g2.setAttribute('position', new three.BufferAttribute(new Float32Array(90 * 3).fill(-999), 3));
      closeUp.røg = new three.Points(
        g2,
        new three.PointsMaterial({
          map: buildCloseUp.t,
          color: 0xcfe0f3,
          size: 1.7,
          transparent: true,
          depthWrite: false,
          opacity: 0.26,
        }),
      );
      closeUp.røg.frustumCulled = false;
      closeUp.røg.renderOrder = 4;
      group.add(closeUp.røg);
    }
    for (let i = 0; i < N; i++) {
      closeUp.puf.push({ t: 9, x: 0, y: 0, z: 0, a: 0, b: 0, c: 0 });
    }
  }
  scene.add(group);
}

// Fjerner den fine løjpe og viser det almindelige bjerg igen.
function removeCloseUp() {
  if (!closeUp) {
    return;
  }
  for (const o of closeUp.skjult) {
    o.visible = true;
  }
  scene.remove(closeUp.G);
  closeUp.G.traverse((o) => {
    o.geometry?.dispose();
    if (o.material) {
      o.material.dispose();
    }
  });
  cameraView.dist = closeUp.vd;
  closeUp = null;
  if (heroGroup) {
    heroGroup.visible = false;
  }
  setCameraNear(4);
  fitToWindow();
}

// Spor efter skiene og sne, der sprøjter i svingene
// Tegner spor efter skiene og får sneen til at sprøjte i svingene.
function updateSkiTracks(raceData, player, playerPos, dt) {
  if (!closeUp || raceData.b || raceData.p?.mtb || raceData.p?.t) {
    return;
  }
  const cosYaw = Math.cos(playerPos.yaw);
  const sinYaw = Math.sin(playerPos.yaw);
  const airborne = player.air > 0 || player.t < 0;
  const skiSpots = [-1, 1].map((e) => [playerPos.x + cosYaw * 0.2 * e, playerPos.z - sinYaw * 0.2 * e]);
  if (airborne) {
    closeUp.last = null;
  } else if (!closeUp.last) {
    closeUp.last = skiSpots;
  } else if (distanceBetween(...skiSpots[0], ...closeUp.last[0]) > 0.3) {
    const trackPositions = closeUp.spor.geometry.attributes.position;
    const trackColors = closeUp.spor.geometry.attributes.color;
    const carveAmount = Math.min(1, Math.abs(player.a) * 1.3);
    const baseWidth = 0.055 + carveAmount * 0.06;
    const outerSide = player.a > 0 ? 1 : -1;
    const prevSkiSpots = closeUp.last;
    const midPoint = (L) => [(L[0][0] + L[1][0]) / 2, (L[0][1] + L[1][1]) / 2];
    const prevMid = midPoint(prevSkiSpots);
    const newMid = midPoint(skiSpots);
    const moveLength = distanceBetween(...prevMid, ...newMid) || 1;
    const nx = -(newMid[1] - prevMid[1]) / moveLength;
    const nz = (newMid[0] - prevMid[0]) / moveLength;
    const skiSpread = nx * (skiSpots[1][0] - skiSpots[0][0]) + nz * (skiSpots[1][1] - skiSpots[0][1]);
    const skidding = Math.abs(skiSpread) < 0.3;
    const y = (x, z) => (raceData.x ? heightAt(x, z) + 0.15 + playerPos.lift : pisteSurfaceHeight(raceData.p, x, z, player.o));
    if (skidding !== closeUp.slip) {
      closeUp.slip = skidding;
      closeUp.kl = null;
    }
    // Kører skiene pænt, laver de hver sin fure. Skrider de på tværs, bliver det til ét bredt skrabespor. Volden er størst på ydersiden
    const trackEdges = [];
    for (let e = 0; e < 2; e++) {
      const i0 = (closeUp.ti * 2 + e) % TRACK_PIECES;
      const sk = skidding && e;
      const c0 = skidding ? 0 : ((e ? 1 : -1) * skiSpread) / 2;
      const W1 = skidding ? Math.abs(skiSpread) / 2 + baseWidth : baseWidth;
      const strips = [
        [-W1, W1, 0, 0, [0.3, 0.42, 0.64, 0.7], [0.42, 0.54, 0.75, 0.7]],
        [
          -W1 - 0.07 - (outerSide < 0 ? carveAmount * 0.1 : 0),
          -W1,
          0,
          0.055 + (outerSide < 0 ? carveAmount * 0.07 : 0),
          [1, 1, 1, 0],
          [1, 1, 1, 0.92],
        ],
        [
          W1,
          W1 + 0.07 + (outerSide > 0 ? carveAmount * 0.1 : 0),
          0.055 + (outerSide > 0 ? carveAmount * 0.07 : 0),
          0,
          [0.8, 0.88, 0.97, 0.88],
          [1, 1, 1, 0],
        ],
      ];
      trackEdges[e] = [];
      strips.forEach(([a, b, ya, yb, ka, kb], r9) => {
        const e1 = [newMid[0] + nx * (c0 + a), newMid[1] + nz * (c0 + a)];
        const e2 = [newMid[0] + nx * (c0 + b), newMid[1] + nz * (c0 + b)];
        const f = closeUp.kl?.[e]?.[r9] || [
          [prevMid[0] + nx * (c0 + a), prevMid[1] + nz * (c0 + a)],
          [prevMid[0] + nx * (c0 + b), prevMid[1] + nz * (c0 + b)],
        ];
        trackEdges[e][r9] = [e1, e2];
        const V1 = [
          [...f[0], ya, ka],
          [...f[1], yb, kb],
          [...e1, ya, ka],
          [...e2, yb, kb],
        ];
        [0, 1, 2, 1, 3, 2].forEach((v, k) => {
          const [x, z, h, c9] = V1[v];
          const i9 = r9 ? TRACK_PIECES * 6 + i0 * 12 + (r9 - 1) * 6 + k : i0 * 6 + k;
          trackPositions.setXYZ(i9, x, sk ? -999 : y(x, z) + 0.07 + h, z);
          trackColors.setXYZW(i9, ...c9);
        });
      });
    }
    closeUp.kl = trackEdges;
    closeUp.ti++;
    trackPositions.needsUpdate = trackColors.needsUpdate = true;
    closeUp.last = skiSpots;
  }
  const m = Math.abs(player.a) * player.v * (player.edge ? 1.5 : 1);
  const newFlakes = airborne ? 0 : clamp((m - 0.9) * 0.42 + (player.v > 9 ? 0.5 : 0), 0, 9);
  if (airborne) {
    closeUp.kl = null;
  }
  if (closeUp.luft && !airborne && player.t > 0) {
    closeUp.rest = (closeUp.rest || 0) + 110;
  }
  closeUp.luft = airborne;
  closeUp.rest = Math.min(160, (closeUp.rest || 0) + newFlakes * dt * 60);
  while (closeUp.rest >= 1) {
    closeUp.rest--;
    const f = closeUp.puf[closeUp.pi++ % closeUp.N];
    const e = player.a > 0 ? -1 : 1;
    const u = randomRange(-0.6, 0.5);
    f.t = 0;
    f.x = playerPos.x - sinYaw * (0.5 + u) + cosYaw * randomRange(-0.25, 0.25);
    f.z = playerPos.z - cosYaw * (0.5 + u) - sinYaw * randomRange(-0.25, 0.25);
    f.y = playerPos.y + 0.05;
    const k = clamp(m / 7, 0.2, 1.15);
    f.a = sinYaw * player.v * 0.35 + cosYaw * -e * randomRange(1, 4) * k * -1;
    f.c = cosYaw * player.v * 0.35 - sinYaw * -e * randomRange(1, 4) * k * -1;
    f.b = randomRange(0.9, 4.2) * k + 0.5;
  }
  const a = closeUp.sky.geometry.attributes.position;
  for (let i = 0; i < closeUp.N; i++) {
    const f = closeUp.puf[i];
    if (f.t < 0.75) {
      f.t += dt;
      f.x += f.a * dt;
      f.y += f.b * dt;
      f.z += f.c * dt;
      f.b -= 7 * dt;
      f.a *= 1 - dt * 2;
      f.c *= 1 - dt * 2;
      a.setXYZ(i, f.x, f.y, f.z);
    } else {
      a.setXYZ(i, 0, -999, 0);
    }
  }
  a.needsUpdate = true;
  {
    const b = closeUp.røg.geometry.attributes.position;
    for (let i = 0; i < 90; i++) {
      const f = closeUp.puf[i * 5];
      f.t < 0.7 ? b.setXYZ(i, f.x, f.y + 0.1, f.z) : b.setXYZ(i, 0, -999, 0);
    }
    b.needsUpdate = true;
  }
}

// Den detaljerede løber
// Den detaljerede figur, man ser, når man selv kører.
let heroGroup = null;

// Figurens dele: hjelm, ski, rygsæk, stave og kroppens stillinger.
let heroParts = {};

// Laver en kropsdel med rundere og finere former.
const makeDetailedGeo = (g) => {
  highPoly = true;
  const q = buildGeometry(g.userData.src);
  highPoly = false;
  return q;
};

// Bygger et par detaljerede ski med bindinger.
const makeHeroSkis = () =>
  buildGeometry((builder) => {
    const top = new three.Color(0xffffff);
    const edgeColor = new three.Color(0x20262c);
    const bindingColor = new three.Color(0x3a4048);
    for (const s of [-1, 1]) {
      const segments = 26;
      const skiShape = [];
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const z = lerp(-1.08, 1.42, u);
        const w =
          0.088 +
          0.034 * Math.pow(Math.abs(u - 0.46) * 2, 2) -
          (u > 0.93 ? (u - 0.93) * 0.9 : 0) -
          (u < 0.03 ? 0.02 : 0);
        const y =
          0.01 + (u > 0.82 ? Math.pow((u - 0.82) / 0.18, 2) * 0.26 : 0) + (u < 0.05 ? (0.05 - u) * 0.8 : 0);
        skiShape.push([z, w, y]);
      }
      for (let i = 0; i < segments; i++) {
        const [a, A, h] = skiShape[i];
        const [c, C, k] = skiShape[i + 1];
        const X = s * 0.2;
        const t = i % 9 === 4 ? edgeColor : top;
        const addQuad = (x1, y1, z1, x2, y2, z2, x3, y3, z3, x4, y4, z4, f) => {
          builder.tri(vector3(x1, y1, z1), vector3(x2, y2, z2), vector3(x3, y3, z3), f, f, f);
          builder.tri(vector3(x1, y1, z1), vector3(x3, y3, z3), vector3(x4, y4, z4), f, f, f);
        };
        addQuad(X - A, h + 0.045, a, X - C, k + 0.045, c, X + C, k + 0.045, c, X + A, h + 0.045, a, t);
        addQuad(X + A, h + 0.045, a, X + C, k + 0.045, c, X + C, k, c, X + A, h, a, edgeColor);
        addQuad(X - A, h, a, X - C, k, c, X - C, k + 0.045, c, X - A, h + 0.045, a, edgeColor);
        addQuad(X - A, h, a, X + A, h, a, X + C, k, c, X - C, k, c, edgeColor);
      }
      builder.rb(0.13, 0.07, 0.18, s * 0.2, 0.05, 0.33, bindingColor, 0.03);
      builder.rb(0.14, 0.11, 0.2, s * 0.2, 0.05, -0.24, bindingColor, 0.03);
    }
  });

// Bygger rygsækken.
const makeHeroBackpack = () =>
  buildGeometry((b) => {
    b.rb(0.4, 0.5, 0.2, 0, -0.13, -0.38, 0x27313c, 0.09);
    b.rb(0.3, 0.2, 0.1, 0, -0.08, -0.49, 0x39424a, 0.04);
    b.rb(0.31, 0.05, 0.11, 0, 0.05, -0.49, 0xf0b323, 0.02);
    for (const s of [-1, 1]) {
      b.rb(0.07, 0.46, 0.05, s * 0.17, -0.1, 0.285, 0x27313c, 0.02);
      b.rb(0.07, 0.05, 0.56, s * 0.17, 0.34, -0.02, 0x27313c, 0.02);
    }
    b.rb(0.24, 0.05, 0.03, 0, -0.3, -0.485, 0xf4f6f7, 0.01);
  });

// Bygger hjelmen.
const makeHeroHelmet = () =>
  buildGeometry((b) => {
    b.at(new three.SphereGeometry(0.31, 30, 18, 0, 7, 0, 1.78), SNOW, 0, 1.93, -0.02);
    b.at(new three.TorusGeometry(0.302, 0.03, 8, 34), 0x20262c, 0, 1.875, -0.02, 0, 0, Math.PI / 2);
    b.at(new three.TorusGeometry(0.3, 0.034, 6, 34), 0x20262c, 0, 1.93, -0.015, 0, 0, Math.PI / 2 + 0.22);
    for (const x of [-0.11, 0, 0.11]) {
      b.rb(0.05, 0.03, 0.22, x, 2.2 - Math.abs(x) * 0.35, -0.06, 0x39424a, 0.014);
    }
    b.rb(0.12, 0.05, 0.05, 0, 1.93, -0.33, 0xf0b323, 0.015);
  });

// Bygger stavene.
const makeHeroPoles = () =>
  buildGeometry((b) => {
    for (const s of [-1, 1]) {
      b.cyl(0.017, 0.021, 1.15, s * 0.62, 0, -0.1, 0xd5dade, 10, s * 0.12, 0.4);
      b.cyl(0.075, 0.055, 0.03, s * 0.66, 0.1, -0.32, 0x20262c, 14);
    }
  });

// Farverne på figurens jakke, bukser, hjelm og ski.
const heroMaterials = { J: null, P: null, H: null, S: null };

// Viser den detaljerede figur i den rigtige stilling, med de rigtige farver.
function drawHero(pose, matrix, outfit) {
  if (!heroGroup) {
    heroGroup = new three.Group();
    heroGroup.matrixAutoUpdate = false;
    scene.add(heroGroup);
    const addPart = (g, k) => {
      const m = new three.Mesh(
        g,
        k ? (heroMaterials[k] = new three.MeshLambertMaterial({ vertexColors: true })) : modelMaterial,
      );
      m.castShadow = true;
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      heroGroup.add(m);
      return m;
    };
    heroParts = {
      H: addPart(makeHeroHelmet(), 'H'),
      S: addPart(makeHeroSkis(), 'S'),
      R: addPart(makeHeroBackpack()),
      St: addPart(makeHeroPoles()),
      pose: {},
    };
    heroMaterials.J = new three.MeshLambertMaterial({ vertexColors: true });
    heroMaterials.P = new three.MeshLambertMaterial({ vertexColors: true });
  }
  heroGroup.visible = true;
  if (!heroParts.pose[pose]) {
    const f = FIGURES[pose];
    const g = new three.Group();
    for (const k of ['J', 'P', 'B']) {
      const m = new three.Mesh(makeDetailedGeo(f[k]), k === 'B' ? modelMaterial : heroMaterials[k]);
      m.castShadow = true;
      m.frustumCulled = false;
      g.add(m);
    }
    heroGroup.add(g);
    heroParts.pose[pose] = g;
  }
  for (const k in heroParts.pose) {
    heroParts.pose[k].visible = k === pose;
  }
  heroGroup.matrix.copy(matrix);
  heroGroup.matrixWorldNeedsUpdate = true;
  heroMaterials.J.color.copy(outfit.jc);
  heroMaterials.P.color.copy(outfit.pc);
  heroMaterials.H.color.copy(outfit.hc);
  heroMaterials.S.color.copy(outfit.sc);
  const poseInfo = POSES[pose];
  const [hy, hz, hx = 0] = poseInfo.h;
  const placePart = (m, x, y, z, rx = 0) => {
    m.matrix.makeRotationX(rx).setPosition(x, y, z);
    m.matrixWorldNeedsUpdate = true;
  };
  placePart(heroParts.H, hx, hy, hz);
  placePart(heroParts.R, 0, poseInfo.t[0], poseInfo.t[1], poseInfo.t[2]);
  placePart(heroParts.S, 0, 0, 0);
  heroParts.St.visible = !!outfit.pole;
  placePart(heroParts.St, 0, pose === 'tuck' ? 0.25 : 0, 0, pose === 'tuck' ? 0.9 : 0);
}

// Start og mål ligger fri af liftstationerne, og uret får den tid, stykket ville have taget
// Finder en start på løjpen, der er fri af liftstationerne.
const selfStartDist = (p, R) => {
  const g = R.gates.length ? R.gates[0].d - 5 : 1e9;
  let d = 2;
  while (
    d < Math.min(p.len * 0.3, g) &&
    state.lifts.some((l) => {
      smoothPistePoint(p, d);
      const X = smoothPoint.x - smoothPoint.tx * 8;
      const Z = smoothPoint.z - smoothPoint.tz * 8;
      return (
        Math.min(
          distanceBetween(X, Z, ...l.b),
          distanceBetween(X, Z, ...l.a),
          distanceBetween(smoothPoint.x, smoothPoint.z, ...l.b) - 2,
        ) <
        STATION_PAD_RADIUS[LIFT_TYPES[l.type].k] + 7
      );
    })
  ) {
    d++;
  }
  return d;
};

// Finder et mål på løjpen, der er frit af liftstationerne.
const selfEndDist = (p, R) => {
  if (!R.free) {
    return raceEnd(p);
  }
  let d = raceEnd(p);
  while (
    d > p.len * 0.8 &&
    state.lifts.some((l) => {
      smoothPistePoint(p, d);
      return (
        distanceBetween(smoothPoint.x, smoothPoint.z, ...l.a) < 10 ||
        distanceBetween(smoothPoint.x, smoothPoint.z, ...l.b) < 9
      );
    })
  ) {
    d--;
  }
  return d;
};

// Hvor lang tid computeren brugte på at nå en vis afstand.
const referenceTimeAt = (R, d) => {
  const i = R.tr.tr.findIndex((q) => q[0] >= d);
  return (i < 0 ? R.tr.tr.length : i) / 40;
};

// Hvor man selv er lige nu, og hvilken vej man vender.
function selfPosition(raceData, player) {
  if (raceData.p?.mtb) {
    return mtbSelfPos(raceData, player);
  }
  if (raceData.x) {
    const P = xcPositionAt(raceData, player.d, player.o || 0);
    player.tun = P.lift < 0;
    return { x: P.x, y: P.y, z: P.z, yaw: Math.atan2(P.tx, P.tz), fx: P.tx, fz: P.tz, lift: P.lift };
  }
  if (raceData.b) {
    const h = skiJumpPoint(raceData.b.x, raceData.b.z, raceData.b.r, player.k, player.s, player.rt || 1);
    return {
      x: h.x,
      y: h.y,
      z: h.z,
      yaw: raceData.b.r,
      fx: Math.sin(raceData.b.r),
      fz: Math.cos(raceData.b.r),
    };
  }
  smoothPistePoint(raceData.p, player.d);
  curvePoint.x = smoothPoint.x;
  curvePoint.z = smoothPoint.z;
  curvePoint.tx = smoothPoint.tx;
  curvePoint.tz = smoothPoint.tz;
  let x = curvePoint.x - curvePoint.tz * player.o;
  let z = curvePoint.z + curvePoint.tx * player.o;
  if (player.rail) {
    const spot = railPoint(player.rail, x, z);
    const near = spot.near * clamp(1 - Math.abs(player.o - player.rail.o));
    x = lerp(x, spot.x, near);
    z = lerp(z, spot.z, near);
  }
  let y = pisteSurfaceHeight(raceData.p, x, z, player.o) + 0.03;
  const bump = mogulHeight(raceData.p, player.d, player.o);
  if (!(player.air > 0)) {
    y += bump;
  } else {
    const u = clamp((player.d - player.kd) / player.al);
    // Puklerne nede på sneen mærkes først igen ved landingen
    y += bump * u;
    y += player.kh * (1 - u) + player.kh * 4.5 * u * (1 - u);
  }
  const top = selfJumpTop(raceData, x, z);
  const onJump = top + 0.08 > y;
  if (onJump) {
    y = top + 0.08;
  }
  return {
    x,
    y,
    z,
    onJump,
    yaw: Math.atan2(curvePoint.tx, curvePoint.tz) - player.a,
    fx: curvePoint.tx,
    fz: curvePoint.tz,
  };
}

// Lader kameraet følge efter løberen og ser længere frem ved høj fart.
function updateChaseCam(raceData, player) {
  const playerPos = selfPosition(raceData, player);
  setCameraNear(0.6);
  {
    const baseFov = innerWidth < innerHeight ? 40 : 33;
    const targetFov = baseFov + clamp((player.v - 7) / 11) * 8;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = lerp(camera.fov, targetFov, 0.05);
      camera.updateProjectionMatrix();
    }
  }
  if (raceData.p && !raceData.p.mtb) {
    const k = 0.09;
    player.fx = lerp(player.fx ?? playerPos.fx, playerPos.fx, k);
    player.fz = lerp(player.fz ?? playerPos.fz, playerPos.fz, k);
    const L = Math.hypot(player.fx, player.fz) || 1;
    const dirX = player.fx / L;
    const dirZ = player.fz / L;
    const followDist = 7.8;
    let y = playerPos.y + (raceData.p.up?.puk ? 4.2 : 3.3);
    for (const [u, s] of [
      [1, 0],
      [1, 1.8],
      [1, -1.8],
      [0.6, 0],
      [1.25, 0],
    ]) {
      y = Math.max(
        y,
        heightAt(
          playerPos.x - dirX * followDist * u - dirZ * s,
          playerPos.z - dirZ * followDist * u + dirX * s,
        ) + (raceData.p.up?.puk ? 3.5 : 2.5),
      );
    }
    cameraView.chase = {
      x: playerPos.x - dirX * followDist,
      y,
      z: playerPos.z - dirZ * followDist,
      ...(innerWidth > innerHeight
        ? {
            lx: playerPos.x + dirX * 6,
            ly: Math.min(
              playerPos.y + 0.9,
              smoothHeight(playerPos.x + dirX * 6, playerPos.z + dirZ * 6) + 1.5,
            ),
            lz: playerPos.z + dirZ * 6,
          }
        : {
            lx: playerPos.x + dirX * 9,
            ly: Math.min(
              playerPos.y + 1.7,
              smoothHeight(playerPos.x + dirX * 9, playerPos.z + dirZ * 9) + 3.2,
            ),
            lz: playerPos.z + dirZ * 9,
          }),
      p: playerPos,
    };
    cameraView.x = playerPos.x;
    cameraView.z = playerPos.z;
    return;
  }
  const smoothing = raceData.p?.mtb ? 0.11 : 0.06;
  player.fx = lerp(player.fx ?? playerPos.fx, playerPos.fx, smoothing);
  player.fz = lerp(player.fz ?? playerPos.fz, playerPos.fz, smoothing);
  const L = Math.hypot(player.fx, player.fz) || 1;
  const dirX = player.fx / L;
  const dirZ = player.fz / L;
  const followDist = raceData.b
    ? 13
    : raceData.x
      ? 11.5
      : raceData.p?.mtb
        ? lerp(5, 8.5, clamp((player.d - 9) / 16))
        : 9;
  cameraView.chase = {
    x: playerPos.x - dirX * followDist,
    y: raceData.p?.mtb
      ? Math.max(
          heightAt(playerPos.x, playerPos.z) + 4.2,
          heightAt(playerPos.x - dirX * followDist, playerPos.z - dirZ * followDist) + 3,
        )
      : playerPos.y + (raceData.b ? 6 : raceData.x ? 7 : 4.6) + Math.max(0, -(playerPos.lift || 0)),
    z: playerPos.z - dirZ * followDist,
    lx: playerPos.x + dirX * 6,
    ly: raceData.b ? playerPos.y - 1 : heightAt(playerPos.x + dirX * 6, playerPos.z + dirZ * 6) + 0.9 + Math.max(0, playerPos.lift || 0),
    lz: playerPos.z + dirZ * 6,
  };
  cameraView.x = playerPos.x;
  cameraView.z = playerPos.z;
}

drawRace = () => {
  const R = race;
  if (!R || !R.mode) {
    return;
  }
  useSimpleFigures = false;
  const fig = (P, q, jc, pc, mig) => {
    if (R.p && !R.p.mtb && !mig && !P.onJump && P.y && closeUp && !R.p.up?.puk) {
      P.y += smoothHeight(P.x, P.z) - heightAt(P.x, P.z);
    }
    dummyObject.position.set(P.x, P.y, P.z);
    dummyObject.rotation.order = 'YXZ';
    dummyObject.rotation.set(P.pitch || 0, P.yaw, P.lean || 0);
    dummyObject.scale.setScalar(1.05);
    dummyObject.updateMatrix();
    dummyObject.rotation.order = 'XYZ';
    if (mig && !R.p?.mtb && !q.kl && !R.bl) {
      drawHero(P.pose || 'tuck', dummyObject.matrix, {
        jc,
        pc,
        hc: NEON_COLORS[4],
        sc: NEON_COLORS[1],
        pole: !R.b && !POSES_WITHOUT_POLES.has(P.pose) && P.pose !== 'grab',
      });
      return;
    }
    drawFigure(P.pose || 'tuck', dummyObject.matrix, {
      jc,
      pc,
      hc: NEON_COLORS[4],
      sc: NEON_COLORS[1],
      gear: R.p?.mtb
        ? q.ned > 0
          ? ''
          : 'cykel'
        : R.bl
          ? ''
          : q.kl
            ? 'kælk'
            : R.ev?.k === 'fs' && !q.me && (q.n || '').length % 2
              ? 'bræt'
              : 'ski',
      long: !R.ev || R.ev.k !== 'fs',
      pole: !R.b && !R.bl && !R.p?.mtb,
    });
  };
  for (const q of R.run) {
    if (!(q.fin && R.x && R.clock * clockFactorFor(R) - q.r > 12)) {
      fig(
        racerPosition(R, q),
        q,
        q.own ? NEON_COLORS[0] : RACER_COLORS[NATIONS.indexOf(q.nat) % 5],
        q.own ? PANTS_COLORS[7] : NEON_COLORS[NATIONS.indexOf(q.nat) % 5],
      );
    }
  }
  const q = R.self;
  if (q && R.x) {
    fig(racerPosition(R, q), q, NEON_COLORS[0], PANTS_COLORS[7], true);
    return;
  }
  if (q && !q.gone) {
    const P = selfPosition(R, q);
    if (R.p?.mtb) {
      P.pose = q.ned > 0 ? 'stand' : 'cykel';
      P.pitch =
        q.air > 0
          ? -(q.rot || 0) - 0.15
          : q.ned > 0
            ? 0
            : -Math.atan((heightAt(P.x + P.fx, P.z + P.fz) - heightAt(P.x - P.fx, P.z - P.fz)) / 2);
      P.lean = q.ned > 0 ? 1.35 : (q.steer || 0) * 0.12 + clamp((q.g || 0) * 0.032, -0.6, 0.6) + q.a * 0.3;
      fig(P, q, NEON_COLORS[0], PANTS_COLORS[7]);
      return;
    }
    P.yaw += q.rot || 0;
    q.kl = !!R.p?.t;
    if (R.b) {
      P.lean = (q.bal || 0) * 0.7;
      P.pitch = q.ph === 1 ? 0.6 : q.ph ? 0 : 0.45;
      P.pose = 'tuck';
    } else {
      const s = Math.sin(P.yaw);
      const c = Math.cos(P.yaw);
      const h = (f, o) => {
        const x = P.x + s * f - c * o;
        const z = P.z + c * f + s * o;
        const ground = q.kl || R.p.up?.puk ? heightAt(x, z) : smoothHeight(x, z);
        return P.onJump ? Math.max(ground, selfJumpTop(R, x, z)) : ground;
      };
      const L = q.air > 0;
      // På et hop måles hældningen bagud, for lige foran kanten er der kun luft
      const ahead = P.onJump ? 0 : 1.1;
      q.pt = lerp(
        q.pt ?? 0,
        // På tværs af en rail er der luft foran og bagved, så dér holdes skiene vandret
        q.rail ? 0 : L ? -0.1 : -Math.atan((h(ahead, 0) - h(-1.1, 0)) / (ahead + 1.1)),
        P.onJump ? 0.5 : 0.25,
      );
      q.rl = lerp(q.rl ?? 0, L || q.rail ? 0 : -Math.atan((h(0, 0.6) - h(0, -0.6)) / 1.2) * 0.7, 0.25);
      q.la = lerp(q.la ?? 0, q.a * 0.62, 0.3);
      if (!q.kl && !L) {
        P.y += Math.abs(Math.sin(q.la)) * 0.36;
      }
      P.pitch = q.pt;
      P.lean = q.rl + q.la * (q.kl ? 0.3 : 1);
      P.pose = q.kl
        ? 'sit'
        : L
          ? q.rot > 0.2
            ? 'grab'
            : 'ski'
          : R.ev.k === 'mo'
            ? Math.abs(q.a) < 0.1
              ? 'ski'
              : 'kort' + (q.a > 0 ? 'V' : 'H')
            : q.a > 0.17
              ? 'carvV'
              : q.a < -0.17
                ? 'carvH'
                : Math.abs(q.steer) > 0.3 || R.ev.k === 'fs' || q.v < 7
                  ? 'ski'
                  : 'tuck';
      if (q.t < 0) {
        P.pose = 'ski';
      }
    }
    fig(P, q, NEON_COLORS[0], PANTS_COLORS[7], true);
    updateSkiTracks(R, q, P, Math.min(0.05, animationTime - (closeUp?.tt ?? animationTime)));
    if (closeUp) {
      closeUp.tt = animationTime;
    }
  }
};

// Slut på ens egen tur: gemmer rekord eller sætter en på resultatlisten.
function finishSelf() {
  const raceData = race;
  const player = raceData.self;
  state.c.run++;
  if (raceData.x) {
    xcFinishRest(raceData);
  }
  if (raceData.free) {
    const finalTime = player.dnf ? 0 : player.t * clockFactorFor(raceData);
    let isRecord = false;
    if (finalTime && (!(raceData.p || raceData.x).rec || finalTime < (raceData.p || raceData.x).rec)) {
      (raceData.p || raceData.x).rec = finalTime;
      isRecord = true;
    }
    const p =
      raceData.p || Object.assign(raceData.x, { name: raceData.bl ? 'vandrestien' : 'langrendssporet' });
    setTimeout(() => {
      closeRace();
      if (finalTime) {
        toast(
          isRecord
            ? `Ny rekord på ${p.name}: ${formatRaceTime(finalTime)}`
            : `Din tid på ${p.name}: ${formatRaceTime(finalTime)}. Rekorden er ${formatRaceTime(p.rec)}`,
        );
        if (isRecord) {
          Lyd.fx('sejr');
        }
      }
    }, 900);
    return;
  }
  const ownResult = {
    n: player.name,
    nat: 'DEN',
    own: player.own || {},
    me: 1,
    r: player.r,
    dist: player.dist,
    dnf: player.dnf ? 1 : 0,
  };
  if (player.own) {
    raceData.field = raceData.field.filter((x) => x.own !== player.own);
  }
  raceData.field.push(ownResult);
  setTimeout(() => race === raceData && finishEvent(), 900);
}

// Slutter stævnet: fordeler penge, pokaler, stjerner og omdømme og viser listen.
function finishEvent() {
  const raceData = race;
  if (!raceData || raceData.res) {
    return;
  }
  raceData.res = 1;
  if (raceData.x && raceData.mode === 'se') {
    xcFinishRest(raceData);
  }
  const contest = raceData.ev;
  const levelInfo = EVENT_LEVELS[contest.lvl];
  const ranking = [...raceData.field].sort(compareResults(raceData));
  const weatherFactor =
    { sol: 1.1, sky: 1, sne: 0.85, blæst: 0.75, storm: 0.6, tø: 0.8, regn: 0.85 }[state.wx] || 1;
  const q = clamp(
    (raceData.p ? raceData.p.q / 100 : 1) *
      weatherFactor *
      (isSummerNow() ? 1 : clamp(state.snow / 40, 0.5, 1)),
    0.3,
    1.1,
  );
  contest.done = 1;
  const sponsorMoney = Math.round((levelInfo.sp * q) / 1000) * 1000;
  const ownPodiums = ranking.map((x, i) => ({ x, i })).filter((o) => o.x.own && !o.x.dnf && o.i < 3);
  let prizeMoney = 0;
  let starsWon = levelInfo.star;
  for (const { x, i } of ownPodiums) {
    prizeMoney += Math.round((levelInfo.pz * [1, 0.6, 0.35][i]) / 1000) * 1000;
    starsWon += [3, 2, 1][i] + contest.lvl;
    state.c.pod++;
    if (!i) {
      state.c.win++;
    }
    state.trof.push({ k: contest.k, lvl: contest.lvl, pl: i + 1, day: state.day, n: x.n });
    if (x.own.niv) {
      x.own.niv = Math.min(97, x.own.niv + 1);
    }
  }
  state.trof = state.trof.slice(-40);
  earn('Stævner', sponsorMoney + prizeMoney);
  state.rep = clamp(state.rep + levelInfo.rep * q, 0, 100);
  state.c['ev' + contest.lvl] = (state.c['ev' + contest.lvl] || 0) + 1;
  state.holdt = [...new Set([...(state.holdt || []), contest.k])];
  if (levelInfo.ol && state.ol) {
    state.ol.n = (state.ol.n || 0) + 1;
    ranking
      .filter((x) => !x.dnf)
      .slice(0, 3)
      .forEach((x, i) => {
        const n = x.nat || 'DEN';
        const q = state.ol.m[n] || (state.ol.m[n] = [0, 0, 0]);
        q[i]++;
        if (x.own) {
          state.ol.eg = (state.ol.eg || 0) + 1;
        }
      });
    if (state.day >= state.ol.fra + 6) {
      setTimeout(endOlympics, 0);
    }
  }
  if (contest.k === 'fs') {
    state.c.evfs++;
  }
  if (contest.k === 'hop' && contest.lvl) {
    state.c.hop1++;
  }
  if (contest.k === 'xc') {
    state.c.evxc++;
  }
  awardStar(
    `${state.slot}-${state.d0}-${state.day}-${contest.k}${contest.lvl}-${Math.round(state.total)}`,
    starsWon,
  );
  state.res = {
    k: contest.k,
    lvl: contest.lvl,
    sp: sponsorMoney,
    pz: prizeMoney,
    st: starsWon,
    q,
    rep: levelInfo.rep * q,
    l: ranking
      .slice(0, 12)
      .map((x, i) => ({ p: i + 1, n: x.n, nat: x.nat, own: x.own ? 1 : 0, r: resultText(raceData, x) })),
  };
  const prevSpeed = raceData.spd;
  closeRace();
  speed = 0;
  updateSpeedButtons();
  state.spd = prevSpeed;
  Lyd.fx('sejr');
  if (ownPodiums.length) {
    fireworkTime = 8;
  }
  openSheet('resultat');
  saveGame(true);
}
