/*
  Broer og tunneler til langrendsspor, stier, gader, bilveje og transportbånd.
  path.kryds = det, spilleren har valgt: 'bro', 'tunnel' eller '' (krydser i samme højde).
  path.over = de færdige broer og tunneler: k = slags, a og b = hvor på sporet den begynder og slutter, hits = det, der krydses.
  path.meets = om den overhovedet møder noget, man kan gå over eller under.
  path.trang = det sted, hvor der ikke er plads til en bro eller tunnel, der er nødvendig.
*/

// Hvor højt broen går over jorden, og hvor lange ramperne er. Til fods må de være stejlere.
const BRIDGE_HEIGHT = 4.4;
const BRIDGE_RAMP = 17;
const FOOT_RAMP = 12;
const FOOT_PATHS = ['sti', 'gade', 'vandre'];
// Halvdelen af broens og tunnelens bredde.
const bridgeHalfWidth = (path) => PATH_TYPES[path.t].w / 2 + 0.5;
const tunnelHalfWidth = (path) => PATH_TYPES[path.t].w / 2 + 0.4;
// Hvor langt tunnelens indgang stikker frem, og hvor langt jordvolden går ind bag den.
const PORTAL_LENGTH = 4;
const PORTAL_MOUND = 3.6;
// Hvor langt nede løberne er, når de er inde i tunnelen og ikke skal ses.
const TUNNEL_DEPTH = 7;
// Pris pr. meter bro og tunnel.
const CROSSING_PRICE = { bro: 300, tunnel: 700 };

// Den plads, en bro eller tunnel skal bruge på hver side.
const crossingRoom = (k, path) =>
  k !== 'bro' ? PORTAL_LENGTH + 1 : FOOT_PATHS.includes(path.t) ? FOOT_RAMP : BRIDGE_RAMP;

// De veje, denne slags vej kan gå over eller under. Gågader og stier mødes i stedet i et kryds.
// settled er de veje, hvis broer og tunneler allerede er lagt fast. Dem skal man ikke også gå over.
function roadsToCross(path, skip, settled) {
  const roads = streets().filter(
    (o) =>
      o !== path && o !== skip && o.t !== path.t && (path.t === 'lang' || o.t === 'lang' || o.t === 'bil'),
  );
  return roads.map((o) => {
    const bridged = settled.includes(o) && o.over?.length;
    // Ender en vej her, er det et kryds og ikke noget, der skal krydses
    const ends = path.t === 'lang' || isLoop(o) ? 0 : 8;
    return bridged || ends
      ? { ...o, s: o.s.filter((q) => q.d >= ends && q.d <= o.len - ends && !(bridged && isCrossedAt(o, q.d))) }
      : o;
  });
}

// Hvad sporet møder et sted: 0 = ingenting, 1 = en vej, 2 = en løjpe, 3 = en bygning eller en lift.
function obstacleAt(q, halfWidth, roads, runs) {
  if (
    hitsBuilding(q.x, q.z, halfWidth + 1.4) ||
    state.lifts.some((l) => distanceBetween(q.x, q.z, ...l.a) < 6 || distanceBetween(q.x, q.z, ...l.b) < 6)
  ) {
    return 3;
  }
  return isInsideTrack(q.x, q.z, runs, halfWidth + 0.5)
    ? 2
    : isInsideTrack(q.x, q.z, roads, halfWidth + 0.5)
      ? 1
      : 0;
}

// Finder de steder, hvor vejen skal have en bro eller en tunnel. skip er den vej, der bliver rettet.
function findCrossings(path, skip, settled = state.paths) {
  path.over = [];
  path.trang = null;
  path.meets = false;
  const loop = isLoop(path);
  const roads = roadsToCross(path, skip, settled);
  const runs = [...state.pistes, ...(state.hvile || [])];
  const samples = loop ? path.s.slice(0, -1) : path.s;
  const marks = samples.map((q) => obstacleAt(q, path.w / 2, roads, runs));
  path.meets = marks.some((level) => level > 0);
  if (!path.meets || !path.kryds) {
    return;
  }
  // En vandresti må gerne gå tværs over en løjpe, for den bliver brugt om sommeren
  if (path.t === 'vandre') {
    marks.forEach((level, i) => level === 2 && (marks[i] = 1));
  }
  // En ring læses fra et frit sted, så en bro godt kan ligge hen over starten
  const first = loop ? marks.indexOf(0) : 0;
  if (first < 0) {
    path.trang = samples[0];
    return;
  }
  let found = [];
  let current = null;
  for (let n = 0; n < samples.length; n++) {
    const i = (first + n) % samples.length;
    const level = marks[i];
    const d = samples[i].d + (i < first ? path.len : 0);
    const k = level === 3 ? 'tunnel' : path.kryds;
    if (!level) {
      current = null;
    } else if (current && current.k === k) {
      current.hits[0][1] = d + 0.6;
      current.level = Math.max(current.level, level);
    } else {
      current = { k, level, hits: [[d - 0.6, d + 0.6]], at: samples[i] };
      found.push(current);
    }
  }
  const measure = (c) => {
    const mound = c.k === 'tunnel' ? PORTAL_MOUND : 0.4;
    c.a = c.hits[0][0] - mound;
    c.b = c.hits[c.hits.length - 1][1] + mound;
    return c;
  };
  // Løber sporet langs med en vej, skal det ikke op på en bro hele vejen
  found = found.map(measure).filter((c) => c.level > 1 || c.b - c.a < 60);
  // Møder rampen en anden gade eller sti, skal broen også gå over den
  const joining = path.t === 'lang' ? [] : streets().filter((o) => o !== path && o !== skip && FOOT_PATHS.includes(o.t));
  for (const c of found) {
    if (c.k !== 'bro' || !joining.length) {
      continue;
    }
    const room = crossingRoom(c.k, path) - 3;
    for (const q of samples) {
      for (const d of loop ? [q.d, q.d + path.len] : [q.d]) {
        if (d > c.a - room && d < c.b + room && (d < c.a || d > c.b) && isInsideTrack(q.x, q.z, joining, path.w / 2 + 0.5)) {
          c.hits.push([d - 0.6, d + 0.6]);
        }
      }
    }
    c.hits.sort((a, b) => a[0] - b[0]);
    measure(c);
  }
  // To krydsninger tæt på hinanden bliver til én
  for (let i = 1; i < found.length; i++) {
    const before = found[i - 1];
    const c = found[i];
    if (c.a - before.b < crossingRoom(before.k, path) + crossingRoom(c.k, path)) {
      before.k = before.k === c.k ? c.k : 'tunnel';
      before.level = Math.max(before.level, c.level);
      before.hits.push(...c.hits);
      measure(before);
      found.splice(i--, 1);
    }
  }
  for (const c of found) {
    const room = crossingRoom(c.k, path);
    c.room = room;
    const fits = loop ? c.b - c.a + room * 2 < path.len : c.a - room >= 0 && c.b + room <= path.len;
    if (fits) {
      path.over.push(c);
    } else if (c.level > 1) {
      path.trang = c.at;
    }
  }
}

// Broen eller tunnelen et sted på sporet, med ramper og indgange. Giver også afstanden regnet som broens egen.
function crossingAt(path, d) {
  for (const c of path.over || []) {
    const { room } = c;
    for (const q of [d, d + path.len, d - path.len]) {
      if (q > c.a - room && q < c.b + room) {
        return { c, q };
      }
    }
  }
  return null;
}

// Om sporet går over eller under noget lige her, så det ikke er i vejen.
const isCrossedAt = (path, d) => {
  const f = crossingAt(path, d);
  return !!f && f.q >= f.c.a && f.q <= f.c.b;
};

// Om sporet er nede i en tunnel lige her.
const isInTunnel = (path, d) => trackLift(path, d) < 0;

// Hvor meget sporet er løftet fra jorden. Minus betyder nede i en tunnel.
function trackLift(path, d) {
  const f = path.over?.length ? crossingAt(path, d) : null;
  if (!f) {
    return 0;
  }
  const { c, q } = f;
  if (c.k === 'tunnel') {
    return q > c.a && q < c.b ? -TUNNEL_DEPTH : 0;
  }
  // Rampen er lige med en blød overgang i hver ende
  const u = clamp(Math.min(q - c.a + c.room, c.b + c.room - q) / c.room);
  const soft = 0.15;
  const rise =
    u < soft
      ? (u * u) / (2 * soft * (1 - soft))
      : u > 1 - soft
        ? 1 - ((1 - u) * (1 - u)) / (2 * soft * (1 - soft))
        : (u - soft / 2) / (1 - soft);
  return BRIDGE_HEIGHT * rise;
}

// Højden af sporets overflade i et punkt. Broen er vandret på tværs, også hvor jorden er skrå.
function trackSurfaceHeight(path, d, x, z) {
  const ground = heightAt(x, z);
  const lift = trackLift(path, d);
  if (lift <= 0) {
    return ground + lift;
  }
  const p = pointOnPiste(path, ((d % path.len) + path.len) % path.len, {});
  return lerp(ground, heightAt(p.x, p.z), clamp(lift / 1.2)) + lift;
}

// Sådan skal vejens belægning ligge, når den går på broer og i tunneler.
const crossingStrip = (path) =>
  path.over?.length
    ? {
        mask: (x, z, q) => (isInTunnel(path, q.d) ? 0 : 1),
        top: (q, x, z) => (isInTunnel(path, q.d) ? heightAt(x, z) : trackSurfaceHeight(path, q.d, x, z)),
      }
    : {};

// Ramperne gør det tungere at løbe op og lettere at løbe ned.
const bridgeSlope = (path, d) =>
  path.over?.length && !isInTunnel(path, d)
    ? (Math.max(0, trackLift(path, d - 1)) - Math.max(0, trackLift(path, d + 1))) * 0.25
    : 0;

// Hvad broerne og tunnelerne på et spor koster.
const crossingsCost = (path) =>
  (path.over || []).reduce(
    (sum, c) => sum + (c.b - c.a + c.room * 2) * CROSSING_PRICE[c.k],
    0,
  );

// Skriver fx "1 bro og 2 tunneler".
function crossingsText(path) {
  const count = (k) => (path.over || []).filter((c) => c.k === k).length;
  const bridges = count('bro');
  const tunnels = count('tunnel');
  return [
    bridges && `${bridges} ${bridges > 1 ? 'broer' : 'bro'}`,
    tunnels && `${tunnels} ${tunnels > 1 ? 'tunneler' : 'tunnel'}`,
  ]
    .filter(Boolean)
    .join(' og ');
}

// Bygger en flade med tre eller fire hjørner. Den ses fra den side, outward peger mod.
function addPanel(builder, corners, color, outward) {
  const [a, b, c] = corners;
  const normal = b.clone().sub(a).cross(c.clone().sub(a));
  const p = normal.dot(outward) < 0 ? [...corners].reverse() : corners;
  for (let i = 2; i < p.length; i++) {
    builder.tri(p[0], p[i - 1], p[i], color, color, color);
  }
}

// Bygger en træbro med ramper, gelænder og stolper.
function addBridge(builder, path, c) {
  const wood = new three.Color(0xa87b4c);
  const darkWood = new three.Color(0x6f4a2b);
  const stone = new three.Color(0x8b959c);
  const from = c.a - c.room;
  const length = c.b - c.a + c.room * 2;
  const halfWidth = bridgeHalfWidth(path);
  const steps = Math.ceil(length / 1.6);
  const up = vector3(0, 1, 0);
  const down = vector3(0, -0.55, 0);
  const stations = [];
  for (let i = 0; i <= steps; i++) {
    const q = from + (length * i) / steps;
    const d = ((q % path.len) + path.len) % path.len;
    const p = pointOnPiste(path, d, {});
    const lift = i === 0 || i === steps ? 0 : trackLift(path, q);
    stations.push({ ...p, q, lift, y: heightAt(p.x, p.z) + lift });
  }
  const corner = (s, side, out, y) => vector3(s.x - s.tz * side * out, y, s.z + s.tx * side * out);
  const foot = (s, side) => {
    const out = halfWidth + s.lift * 0.25;
    const p = corner(s, side, out, 0);
    p.y = Math.min(heightAt(p.x, p.z) - 0.4, s.y);
    return p;
  };
  // Så lav er rampen, hvor den ligger på en vold i stedet for stolper
  const solid = 1.7;
  const isSolid = (s) => s.lift < solid && (s.q < c.a || s.q > c.b);
  for (let i = 1; i <= steps; i++) {
    const s = stations[i - 1];
    const t = stations[i];
    const onGround = isSolid(s) && isSolid(t);
    const edges = [-1, 1].map((side) => [
      corner(s, side, halfWidth, s.y),
      corner(t, side, halfWidth, t.y),
    ]);
    addPanel(builder, [edges[0][0], edges[0][1], edges[1][1], edges[1][0]], wood, up);
    [-1, 1].forEach((side, k) => {
      const [u, v] = edges[k];
      const outward = vector3(-s.tz * side, 0, s.tx * side);
      if (onGround) {
        addPanel(builder, [u, v, foot(t, side), foot(s, side)], stone, outward);
      } else {
        addPanel(builder, [u, v, v.clone().add(down), u.clone().add(down)], darkWood, outward);
      }
      if (s.lift > 0.5 || t.lift > 0.5) {
        for (const h of [0.55, 1.05]) {
          builder.beam(
            u.clone().add(vector3(0, h, 0)),
            v.clone().add(vector3(0, h, 0)),
            h > 1 ? 0.14 : 0.08,
            0x7a5230,
          );
        }
        if (i % 2 === 0) {
          builder.beam(u.clone().add(vector3(0, -0.4, 0)), u.clone().add(vector3(0, 1.1, 0)), 0.15, 0x6f4a2b);
        }
      }
    });
    if (!onGround) {
      addPanel(
        builder,
        [edges[0][0], edges[0][1], edges[1][1], edges[1][0]].map((p) => p.clone().add(down)),
        darkWood,
        down,
      );
      // Muren, hvor volden slutter
      const wall = isSolid(s) ? s : isSolid(t) ? t : null;
      if (wall) {
        const way = wall === s ? 1 : -1;
        addPanel(
          builder,
          [
            corner(wall, -1, halfWidth, wall.y),
            corner(wall, 1, halfWidth, wall.y),
            foot(wall, 1),
            foot(wall, -1),
          ],
          stone,
          vector3(wall.tx * way, 0, wall.tz * way),
        );
      }
    }
  }
  // Stolper, men ikke midt på det, broen går over
  let nextPillar = -1e9;
  for (const s of stations) {
    if (isSolid(s) || s.q < nextPillar || c.hits.some(([a, b]) => s.q > a - 0.5 && s.q < b + 0.5)) {
      continue;
    }
    nextPillar = s.q + 5;
    for (const side of [-1, 1]) {
      const top = corner(s, side, halfWidth - 0.5, s.y - 0.3);
      const bottom = top.clone();
      bottom.y = heightAt(top.x, top.z) - 0.4;
      builder.beam(bottom, top, 0.38, 0x6f4a2b);
    }
    builder.beam(
      corner(s, -1, halfWidth, s.y - 0.65),
      corner(s, 1, halfWidth, s.y - 0.65),
      0.32,
      0x6f4a2b,
    );
  }
}

// Bygger en tunnelindgang af sten med sne på taget og en jordvold bagved. way er 1 ved begyndelsen og -1 ved slutningen.
function addPortal(builder, path, d, way) {
  const p = pointOnPiste(path, ((d % path.len) + path.len) % path.len, {});
  const inX = p.tx * way;
  const inZ = p.tz * way;
  const yaw = Math.atan2(inX, inZ);
  const middle = -PORTAL_LENGTH / 2;
  const inner = tunnelHalfWidth(path);
  const at = (along, side) => [p.x + inX * along + inZ * side, p.z + inZ * along - inX * side];
  const ground = heightAt(...at(middle, 0));
  const block = (w, h, l, along, side, y, color, edge = 0.1) => {
    const [x, z] = at(along, side);
    builder.rb(w, h, l, x, ground + y, z, color, edge, yaw);
  };
  for (const side of [-1, 1]) {
    block(1, 5.4, PORTAL_LENGTH, middle, side * (inner + 0.5), -1.6, 0x8b959c, 0.15);
    block(0.06, 5, PORTAL_LENGTH - 0.5, middle + 0.25, side * (inner - 0.02), -1.4, 0x20262b, 0.02);
    // Kantsten og en lygte ved åbningen
    block(1.3, 5.7, 0.7, -PORTAL_LENGTH, side * (inner + 0.45), -1.6, 0x6d777e, 0.15);
    block(0.4, 0.5, 0.35, -PORTAL_LENGTH - 0.45, side * (inner + 0.45), 2.5, 0xffd27a, 0.08);
  }
  block(inner * 2 + 2, 0.8, PORTAL_LENGTH, middle, 0, 3.4, 0x8b959c, 0.15);
  block(inner * 2, 0.06, PORTAL_LENGTH - 0.5, middle + 0.25, 0, 3.36, 0x20262b, 0.02);
  block(inner * 2 + 2.3, 1, 0.7, -PORTAL_LENGTH, 0, 3.3, 0x6d777e, 0.15);
  block(inner * 2 + 2.5, 0.45, PORTAL_LENGTH + 0.7, middle - 0.1, 0, 4.15, SNOW, 0.2);
  block(inner * 2, 5, 0.2, -0.2, 0, -1.4, 0x0b0e11, 0.02);
  // Volden, der går fra taget ned i jorden
  const snow = new three.Color(SNOW);
  const roof = (side) => {
    const [x, z] = at(-0.1, side * (inner + 1.1));
    return vector3(x, ground + 4.3, z);
  };
  const base = (along, side) => {
    const [x, z] = at(along, side);
    return vector3(x, heightAt(x, z) - 0.3, z);
  };
  const ends = [-1, 1].map((side) => base(PORTAL_MOUND - 0.2, side * (inner + 1.3)));
  addPanel(builder, [roof(-1), roof(1), ends[1], ends[0]], snow, vector3(0, 1, 0));
  [-1, 1].forEach((side, k) => {
    const low = base(-0.1, side * (inner + 1.2));
    addPanel(builder, [roof(side), ends[k], low], snow, vector3(inZ * side, 0, -inX * side));
  });
}

// Samler alle broer og tunnelindgange på et spor i én model. Giver null, hvis der ingen er.
function crossingsMesh(path, isPreview) {
  if (!path.over?.length) {
    return null;
  }
  const builder = new ModelBuilder();
  for (const c of path.over) {
    if (c.k === 'bro') {
      addBridge(builder, path, c);
    } else {
      addPortal(builder, path, c.a, 1);
      addPortal(builder, path, c.b, -1);
    }
  }
  const mesh = new three.Mesh(builder.geo(), modelMaterial);
  mesh.castShadow = !isPreview;
  mesh.receiveShadow = true;
  return mesh;
}

// Gør billedet mørkt, når den, man følger eller selv er, kører gennem en tunnel.
function updateTunnelShade() {
  const self = race?.mode === 'selv' && race.x && race.self;
  const guest = followed?.o;
  document.body.classList.toggle(
    'tunnel',
    !!(self ? self.tun : guest && ['xc', 'walk'].includes(guest.st) && guest.tun),
  );
}
