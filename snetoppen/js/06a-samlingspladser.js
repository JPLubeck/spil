/*
  Samlingspladser: den kørte sne, hvor løjperne mødes ved en liftstation, og hvor en løjpe munder ud i en anden.
  En plads er sat sammen af afrundede stykker, der smelter sammen til én blød form.
  Et stykke går fra a til b og har en radius i hver ende. Tallet fra plazaField er negativt inde på pladsen.
*/

// De pladser, der findes lige nu: parts = stykkerne, deck = stationens gulv, piste = en af løjperne.
let snowPlazas = [];

// Pladserne, som de er tegnet i 3D.
let plazaMeshes = [];

// Sneen på pladserne er kørt ud i alle retninger, så den har ingen riller.
const makePlazaMaterial = () =>
  new three.MeshLambertMaterial({
    vertexColors: true,
    normalMap: snowNormalMap,
    normalScale: new three.Vector2(0.3, 0.3),
    ...overlayOptions(0.3),
  });

// Blød overgang fra 0 til 1, når v går fra a til b.
const smoothStep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Det mindste af to tal, men med en rund overgang, så to former smelter sammen.
const smoothMin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

// Afstanden til et afrundet stykke. Negativ inde i det.
function partDistance(part, x, z) {
  const dx = part.b[0] - part.a[0];
  const dz = part.b[1] - part.a[1];
  const t = clamp(((x - part.a[0]) * dx + (z - part.a[1]) * dz) / (dx * dx + dz * dz || 1));
  return Math.hypot(x - part.a[0] - dx * t, z - part.a[1] - dz * t) - lerp(part.ra, part.rb, t);
}

// Afstanden til kanten af stationens gulv. Negativ inde på gulvet.
function distanceToDeck(deck, x, z) {
  const along = Math.abs((x - deck.x) * deck.dx + (z - deck.z) * deck.dz) - deck.halfLength;
  const across = Math.abs((x - deck.x) * deck.dz - (z - deck.z) * deck.dx) - deck.halfWidth;
  return Math.hypot(Math.max(along, 0), Math.max(across, 0)) + Math.min(Math.max(along, across), 0);
}

// Afstanden til kanten af én plads.
function distanceToPlaza(plaza, x, z) {
  let distance = 1e9;
  for (const part of plaza.parts) {
    distance = smoothMin(distance, partDistance(part, x, z), 4);
  }
  return plaza.deck ? smoothMin(distance, distanceToDeck(plaza.deck, x, z) - 2.2, 4) : distance;
}

// Afstanden til den nærmeste plads. Langt væk er svaret bare et stort tal.
function plazaField(x, z) {
  let distance = 1e9;
  for (const plaza of snowPlazas) {
    if (x > plaza.x0 && x < plaza.x1 && z > plaza.z0 && z < plaza.z1) {
      distance = Math.min(distance, distanceToPlaza(plaza, x, z));
    }
  }
  return distance;
}

// Hvor meget sne der må ligge ved en gade: 0 på selve gaden og 1 et stykke fra den.
function snowBesideStreets(x, z) {
  let distance = 1e9;
  for (const street of streets()) {
    if (!['gade', 'bil', 'sti'].includes(street.t)) {
      continue;
    }
    const halfWidth = PATH_TYPES[street.t].w / 2;
    const m = halfWidth + 3;
    if (x < street.x0 - m || x > street.x1 + m || z < street.z0 - m || z > street.z1 + m) {
      continue;
    }
    for (const q of street.s) {
      if (crossingAt(street, q.d)) {
        continue;
      }
      distance = Math.min(distance, Math.hypot(q.x - x, q.z - z) - halfWidth);
    }
  }
  return smoothStep(0, 1.3, distance);
}

// Finder alle steder, hvor løjper mødes, og bygger pladsernes form.
function findSnowPlazas() {
  snowPlazas = [];
  const spot = {};
  const pointAt = (piste, d) => {
    pointOnPiste(piste, clamp(d, 0, piste.len), spot);
    return [spot.x, spot.z];
  };
  const addPlaza = (parts, piste, deck) => {
    const plaza = { parts, piste, deck, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
    for (const part of parts) {
      for (const [p, r] of [
        [part.a, part.ra],
        [part.b, part.rb],
      ]) {
        plaza.x0 = Math.min(plaza.x0, p[0] - r - 5);
        plaza.x1 = Math.max(plaza.x1, p[0] + r + 5);
        plaza.z0 = Math.min(plaza.z0, p[1] - r - 5);
        plaza.z1 = Math.max(plaza.z1, p[1] + r + 5);
      }
    }
    snowPlazas.push(plaza);
  };
  const pistes = state.pistes.filter((piste) => !piste.mtb);
  // Ender en løjpe tæt på en lift uden at være koblet til den, får den også sne hen til køen
  const endsNear = (piste, lift) => {
    const end = pisteEnd(piste);
    return !piste.til && !piste.join && distanceBetween(end.x, end.z, ...lift.a) < 24;
  };
  for (const lift of state.lifts) {
    for (const isBottom of [true, false]) {
      const deck = lift.deck?.[isBottom ? 'a' : 'b'];
      if (!deck) {
        continue;
      }
      const linked = pistes.filter((piste) => 
        isBottom ? piste.til === lift || endsNear(piste, lift) : lift.runs?.includes(piste),
      );
      const station = isBottom ? lift.a : lift.b;
      const reach = Math.max(0.1, deck.halfLength - deck.halfWidth);
      const parts = [
        {
          a: [deck.x - lift.dx * reach, deck.z - lift.dz * reach],
          b: [deck.x + lift.dx * reach, deck.z + lift.dz * reach],
          ra: deck.halfWidth + 0.8,
          rb: deck.halfWidth + 0.8,
        },
      ];
      if (isBottom) {
        // Hen til køen, så man går på tråd sne fra gaden
        parts.push({
          a: station,
          b: [station[0] - lift.dx * 15, station[1] - lift.dz * 15],
          ra: 3,
          rb: 2.4,
        });
      }
      for (const piste of linked) {
        const halfWidth = piste.w / 2;
        const inner = pointAt(piste, isBottom ? piste.len - 8 : 8);
        const outer = pointAt(piste, isBottom ? piste.len : 0);
        parts.push({ a: inner, b: outer, ra: halfWidth - 0.9, rb: halfWidth });
        parts.push({ a: outer, b: station, ra: halfWidth, rb: 3.5 });
      }
      addPlaza(parts, linked[0], deck);
    }
  }
  // Hvor en løjpe munder ud i en anden eller begynder fra den
  for (const piste of pistes) {
    for (const [link, isEnd] of [
      [piste.join, true],
      [piste.from, false],
    ]) {
      if (!link?.p || link.p.mtb) {
        continue;
      }
      const halfWidth = piste.w / 2;
      const target = link.p;
      addPlaza(
        [
          {
            a: pointAt(piste, isEnd ? piste.len - 7 : 7),
            b: pointAt(piste, isEnd ? piste.len : 0),
            ra: halfWidth - 1,
            rb: halfWidth - 0.6,
          },
          {
            a: pointAt(target, link.d - 7),
            b: pointAt(target, link.d + 7),
            ra: target.w / 2 - 1.8,
            rb: target.w / 2 - 1.8,
          },
        ],
        piste,
      );
    }
  }
}

// Punkterne langs de lifte, hvor folk står på sneen: slæbelifte og rullebånd.
const liftTracks = () =>
  state.lifts
    .filter((lift) => ['drag', 'mat'].includes(LIFT_TYPES[lift.type].k))
    .map((lift) => {
      const count = Math.max(4, Math.round(lift.len / 1.2));
      const points = Array.from({ length: count + 1 }, (_, i) => {
        const d = (lift.len * i) / count;
        return { d, x: lift.a[0] + lift.dx * d, z: lift.a[1] + lift.dz * d, tx: lift.dx, tz: lift.dz };
      });
      return { lift, points, halfWidth: lift.w + 1.9 };
    });

// Den del af sporene, hvor jorden nedenunder skal sænkes, så klipper ikke stikker op gennem sneen.
// Ved stationer og gader bliver jorden, som den er.
const loweredLiftTracks = () =>
  liftTracks().map(({ lift, points, halfWidth }) => ({
    w: 2 * halfWidth, // lowerSnowUnderPistes trækker selv 0,3 fra
    s: points.filter(
      (q) =>
        q.d > 4 &&
        q.d < lift.len - 4 &&
        [-halfWidth - 1, 0, halfWidth + 1].every((a) => snowBesideStreets(q.x - q.tz * a, q.z + q.tx * a) > 0.99),
    ),
  }));

// Lægger et spor af kørt sne under slæbelifte og rullebånd, så folk ikke kører hen over klipper.
function drawLiftTracks() {
  for (const { lift, points, halfWidth } of liftTracks()) {
    const mesh = stripMesh(
      points,
      lift.len,
      0.17,
      [
        [-halfWidth - 1.5, -0.1, 0],
        [-halfWidth - 0.6, 0, 1],
        [-halfWidth, 0, 1],
        [-halfWidth * 0.66, 0, 1],
        [-halfWidth * 0.33, 0, 1],
        [0, 0, 1],
        [halfWidth * 0.33, 0, 1],
        [halfWidth * 0.66, 0, 1],
        [halfWidth, 0, 1],
        [halfWidth + 0.6, 0, 1],
        [halfWidth + 1.5, -0.1, 0],
      ],
      addThawLayer(makePlazaMaterial(), THAW.v, 'løjpe'),
      0.9,
      { uv: [9, 9], fade: false, mask: snowBesideStreets, col: () => [0.965, 0.975, 0.985] },
    );
    scene.add(mesh);
    plazaMeshes.push(mesh);
  }
}

// Lægger sneen på pladserne. Den følger jorden og går op ad stationens gulv, så gulvet ikke stikker frem.
function drawSnowPlazas() {
  plazaMeshes.forEach(removeFromScene);
  plazaMeshes = [];
  drawLiftTracks();
  for (const plaza of snowPlazas) {
    const x0 = Math.floor(plaza.x0);
    const z0 = Math.floor(plaza.z0);
    const columns = Math.ceil(plaza.x1) - x0 + 1;
    const rowCount = Math.ceil(plaza.z1) - z0 + 1;
    const positions = new Float32Array(columns * rowCount * 3);
    const uvs = new Float32Array(columns * rowCount * 2);
    const colors = new Float32Array(columns * rowCount * 4);
    const triangles = [];
    const { deck } = plaza;
    for (let j = 0, k = 0; j < rowCount; j++) {
      for (let i = 0; i < columns; i++, k++) {
        const x = x0 + i;
        const z = z0 + j;
        const distance = distanceToPlaza(plaza, x, z);
        let y = heightAt(x, z) + 0.2;
        if (deck) {
          const outside = distanceToDeck(deck, x, z);
          y = lerp(y, Math.max(y, deck.y + 0.07), smoothStep(4.5, 1.4, outside));
          // Kabineliftenes gulv er beton og skal kunne ses
          if (deck.isBare && outside < -0.9) {
            y = Math.min(y, deck.y - 0.35);
          }
        }
        positions.set([x, y, z], k * 3);
        uvs.set([x / 9, z / 9], k * 2);
        const shade = 0.95 + 0.05 * noise(x * 0.35, z * 0.35, 21);
        const opacity = distance < 1.2 ? smoothStep(1.2, -1.4, distance) * snowBesideStreets(x, z) : 0;
        colors.set([shade * 0.985, shade * 0.992, shade, opacity], k * 4);
        if (i && j) {
          const a = k - columns - 1;
          if (colors[a * 4 + 3] || colors[a * 4 + 7] || colors[k * 4 - 1] || opacity) {
            triangles.push(a, k - 1, a + 1, a + 1, k - 1, k);
          }
        }
      }
    }
    if (!triangles.length) {
      continue;
    }
    const geometry = new three.BufferGeometry();
    geometry.setAttribute('position', new three.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new three.BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new three.BufferAttribute(colors, 4));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    const snowLine = plaza.piste?.mesh?.userData.uS || THAW.v;
    const mesh = new three.Mesh(geometry, addThawLayer(makePlazaMaterial(), snowLine, 'spor'));
    mesh.receiveShadow = true;
    // Oven på løjpernes riller, men under skispor og farvede kanter
    mesh.renderOrder = 1.9;
    scene.add(mesh);
    plazaMeshes.push(mesh);
  }
}
