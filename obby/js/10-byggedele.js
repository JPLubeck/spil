/*
  Delene, man selv kan bygge baner af, og koden, der gør en gemt bane til 3D.
*/

// Hjemmelavede baner opfører sig som en ekstra verden sidst på listen.
const OWN_WORLD = WORLDS.length;
const OWN_GROUP = WORLD_GROUP + OWN_WORLD * 20;
const OWN_X = -900;
const OWN_Z = 3500;
const OWN_COLORS = [...RAINBOW, COLORS.pink];

WORLDS.push({ n: 'Din egen bane', g: 1, up: 0, st: [], own: 1, th: -1, bg: '#ff8a1f' });

// bk/fr = hvor langt delen går bagud og fremad, dy = højden af næste del, nx = afstand til næste del, on = ligger oven på en plade
// Delene i værkstedet.
const BUILD_PARTS = {
  blok: { n: 'Klods', bk: 1.5, fr: 1.5, b: (c) => addPlatform({ f: 0, u: 0, w: 3, d: 3, c }) },
  lang: { n: 'Lang plade', bk: 4, fr: 4, b: (c) => addPlatform({ f: 0, u: 0, w: 3, d: 8, c }) },
  rund: { n: 'Rund', bk: 1.7, fr: 1.7, b: (c) => addPlatform({ f: 0, u: 0, r: 1.7, c }) },
  bom: {
    n: 'Smal bom',
    bk: 4,
    fr: 4,
    b: (c) => addPlatform({ f: 0, u: 0, w: 1, d: 8, t: 0.55, map: stripes('#ffffff', c, 1.6), side: c }),
  },
  trap: {
    n: 'Trappe',
    bk: 0.9,
    fr: 6.9,
    dy: 3.6,
    b: (c) => {
      for (let i = 0; i < 4; i++) {
        addPlatform({ f: i * 2, u: i * 1.2, w: 3, d: 1.8, t: 1, c });
      }
    },
  },
  rutsj: {
    n: 'Rutsjebane',
    bk: 1.2,
    fr: 16.4,
    dy: -6.8,
    b: () => {
      frontEdge = -2.7;
      currentHeight = 0;
      currentCourse = { way: [] };
      variation = 1;
      const n = stars.length;
      MODULES.rutsj();
      while (stars.length > n) {
        const q = stars.pop();
        q.m.parent.remove(q.m);
      }
    },
  },
  pude: {
    n: 'Hoppepude',
    bk: 1.7,
    fr: 1.7,
    dy: 2.5,
    b: (c) =>
      addPlatform({
        f: 0,
        u: 0,
        r: 1.7,
        t: 1,
        map: dots(c, '#ffffff', 1.2),
        side: shade(c, -0.08),
        bounce: 17,
      }),
  },
  is: {
    n: 'Is',
    bk: 4,
    fr: 4,
    b: () =>
      addPlatform({
        f: 0,
        u: 0,
        w: 3.2,
        d: 8,
        map: stripes('#bfeeff', '#e6faff', 3),
        side: '#7fd0f2',
        ice: 1,
      }),
  },
  baand: { n: 'Rullebånd', bk: 4, fr: 4, b: (c) => shared.belt(0, 8, 2.8, c) },
  smuld: {
    n: 'Smuldreflise',
    bk: 1.3,
    fr: 1.3,
    b: (c) => addPlatform({ f: 0, u: 0, w: 2.6, d: 2.6, t: 0.45, c, own: true, vanish: true }),
  },
  blink: {
    n: 'Blinkeflise',
    bk: 1.4,
    fr: 1.4,
    b: (c, k) => {
      const o = addPlatform({ f: 0, u: 0, w: 2.8, d: 2.8, t: 0.5, c });
      o.blink = (k % 2) * 0.5;
      const g = makeMesh(
        boxGeometry(2.8, 0.5, 2.8),
        new three.MeshLambertMaterial({ color: c, transparent: true, opacity: 0.22, depthWrite: false }),
        false,
        false,
      );
      g.position.copy(toWorld(0, 0, -0.25));
      g.rotation.y = cursor.h;
      scene.add(g);
    },
  },
  flyv: {
    n: 'Flyveplade',
    bk: 1.6,
    fr: 1.6,
    b: (c, k) => {
      const r = rightDirection();
      const o = addPlatform({ f: 0, u: 0, w: 3.2, d: 3.2, c });
      o.move = (t) => {
        const q = Math.sin(t * 1.05 + k) * 3;
        o.x = o.base.x + r.x * q;
        o.z = o.base.z + r.z * q;
      };
    },
  },
  lift: {
    n: 'Elevator',
    bk: 1.6,
    fr: 1.6,
    dy: 4,
    b: (c, k) => {
      const o = addPlatform({ f: 0, u: 0, w: 3.2, d: 3.2, c });
      o.move = (t) => {
        o.y = o.base.y + 2.05 - 2.15 * Math.cos(t * 0.9 + k);
      };
    },
  },
  snur: { n: 'Snurrebom', bk: 4.4, fr: 4.4, b: (c) => addSpinner(0, 0, 4.4, 2, 1.1, c) },
  kanon: {
    n: 'Kanon',
    bk: 1.8,
    fr: 1.8,
    nx: 16,
    b: (c) => {
      const m = chevron(c, '#ffffff');
      addPlatform({ f: 0, u: 0, r: 1.8, t: 0.8, map: m, side: shade(c, -0.12), launch: [14, 16] });
      ticks.push((t) => (m.offset.y = -(t * 1.6) % 1));
      for (let i = 1; i < 5; i++) {
        const x = ((16 / 14) * i) / 5;
        const q = makeMesh(new three.TorusGeometry(1.7, 0.13, 10, 32), material(OWN_COLORS[i]), false);
        q.position.copy(toWorld(14 * x, 0, 16 * x - 14 * x * x + 0.75));
        q.lookAt(toWorld(14 * (x + 0.05), 0, 16 * (x + 0.05) - 14 * (x + 0.05) ** 2 + 0.75));
        scene.add(q);
      }
    },
  },
  vind: { n: 'Vind', bk: 2, fr: 2, dy: 7, nx: 5.6, b: () => shared.fan(0, 0) },
  flag: {
    n: 'Flag',
    bk: 2,
    fr: 2,
    b: (c) => {
      const o = addPlatform({ f: 0, u: 0, w: 4, d: 4, t: 1, map: dots('#ffffff', c, 1.25), side: c });
      addOwnFlag(o, c, 1.6);
    },
  },
  maal: {
    n: 'Mål',
    bk: 3,
    fr: 3,
    b: (c) => {
      const o = addPlatform({ f: 0, u: 0, r: 3, t: 1.1, map: dots(c, '#ffffff', 1.6), side: shade(c, -0.1) });
      o.fin = 1;
      const q = shared.cup.clone();
      q.scale.setScalar(0.6);
      q.position.copy(toWorld(1, 0, 0.1));
      scene.add(q);
    },
  },
  stjerne: { n: 'Stjerne', on: 1, b: () => addStar(0, 0, 0) },
  rod: { n: 'Rød klods', on: 1, b: () => shared.kill(0, 0, 1.4, 0.9) },
  laser: {
    n: 'Laser',
    on: 1,
    b: (c, k) => {
      for (const e of [-1, 1]) {
        const p = makeMesh(new three.CylinderGeometry(0.13, 0.17, 3.6, 12), material('#2b1a5a'));
        p.position.copy(toWorld(0, e * 1.75, 1.5));
        scene.add(p);
      }
      const m = makeMesh(
        new three.CapsuleGeometry(0.09, 3.4, 4, 10),
        new three.MeshBasicMaterial({ color: '#ff1744' }),
        false,
        false,
      );
      const b = new three.Group();
      m.rotation.z = Math.PI / 2;
      b.add(m);
      b.position.copy(toWorld(0, 0, 1));
      b.rotation.y = cursor.h;
      addHazard({ m: b, kind: 'kill', w: 1.7, h: 0.12, d: 0.1, yaw: cursor.h, laser: 1 });
      const y = b.position.y + 0.5;
      ticks.push((t) => (b.position.y = y + 1.42 * Math.sin(t * 1.5 + k)));
    },
  },
  ild: {
    n: 'Flammer',
    on: 1,
    b: (c, k) => {
      const g = new three.Group();
      g.position.copy(toWorld(0, 0, 0.95));
      g.rotation.y = cursor.h;
      const L = [-0.9, 0, 0.9].map((x, i) => {
        const q = makeMesh(
          new three.ConeGeometry(0.42, 1.9, 10),
          glowMaterial(i % 2 ? '#ffb400' : '#ff5a1f', 0.9),
          false,
          false,
        );
        q.position.x = x;
        g.add(q);
        return q;
      });
      const pit = makeMesh(boxGeometry(2.8, 0.24, 0.9), glowMaterial('#ff7a1f', 0.2), false, false);
      pit.position.copy(toWorld(0, 0, 0.03));
      pit.rotation.y = cursor.h;
      scene.add(pit);
      const h = addHazard({ m: g, kind: 'kill', w: 1.35, h: 0.95, d: 0.25, yaw: cursor.h, fire: 1 });
      ticks.push((t) => {
        const q = (t / 3.4 + k * 0.37) % 1;
        h.off = q > 0.4;
        g.visible = !h.off;
        pit.material.emissiveIntensity = q > 0.85 ? 1 : 0.2;
        L.forEach((m, i) => (m.scale.y = 0.8 + Math.sin(t * 17 + i * 2) * 0.25));
      });
    },
  },
  kugle: {
    n: 'Skykugle',
    on: 1,
    b: (c, k) => {
      const r = rightDirection();
      const g = new three.Group();
      g.position.copy(toWorld(0, 0, 8));
      g.rotation.y = cursor.h;
      const a = new three.Group();
      const p = makeMesh(new three.CylinderGeometry(0.06, 0.06, 6.2, 8), material('#ffffff'), false);
      const b = makeMesh(new three.SphereGeometry(1.15, 22, 16), material(c));
      p.position.y = -3.1;
      b.position.y = -6.4;
      a.add(p, b);
      g.add(a);
      for (const [x, y, z] of [
        [0, 0.3, 1.1],
        [-1.1, 0.1, 0.8],
        [1.1, 0.1, 0.85],
      ]) {
        const q = makeMesh(new three.SphereGeometry(z, 14, 10), material('#ffffff'), false, false);
        q.position.set(x, y, 0);
        g.add(q);
      }
      const h = addHazard({ m: g, kind: 'ball', r: 1.15, p: new three.Vector3(), rx: r, swing: 1 });
      const O = g.position;
      ticks.push((t) => {
        const w = t * 1.5 + k * 1.3;
        const q = Math.sin(w) * 0.95;
        a.rotation.z = q;
        const d = Math.sin(q) * 6.4;
        h.p.set(O.x + r.x * d, O.y - Math.cos(q) * 6.4, O.z + r.z * d);
        h.dir = Math.sign(Math.cos(w));
      });
    },
  },
};

let ownFlags = [];

// Sætter et flag på en hjemmelavet bane.
function addOwnFlag(o, c, e) {
  const pole = makeMesh(new three.CylinderGeometry(0.07, 0.07, 3, 10), material('#ffffff'));
  pole.position.copy(toWorld(e, -e, 1.5));
  const fs = new three.Shape();
  fs.moveTo(0, 0);
  fs.lineTo(1.3, 0.42);
  fs.lineTo(0, 0.84);
  const flag = makeMesh(
    new three.ShapeGeometry(fs),
    new three.MeshLambertMaterial({ color: '#c3cbe0', side: three.DoubleSide }),
    true,
    false,
  );
  flag.position.copy(toWorld(e, -e, 2.1));
  flag.rotation.y = cursor.h;
  scene.add(pole, flag);
  ownFlags.push({
    x: cursor.x,
    y: cursor.y,
    z: cursor.z,
    h: cursor.h,
    flag,
    c,
    o,
    name: 'Flag',
    tip: '',
    way: [],
    free: true,
  });
}

// Fjerner alt fra én gruppe.
const removeGroupObjects = (g) => {
  for (const L of [solids, hazards, ticks, stars, winds]) {
    const k = L.filter((o) => o.stg !== g);
    L.length = 0;
    for (const o of k) {
      Array.prototype.push.call(L, o);
    }
  }
};

const sharedGeometries = () => new Set(Object.values(geometryCache));

// Rydder op, så gamle figurer ikke fylder i hukommelsen.
const disposeMeshes = (root, k) =>
  root.traverse((m) => {
    if (!m.isMesh) {
      return;
    }
    if (!k.has(m.geometry) && m.geometry !== starGeometry) {
      m.geometry.dispose();
    }
    for (const q of [].concat(m.material)) {
      q.map?.dispose();
    }
  });

// En del gemmes som [type, x, y, z, kvarte omgange, farve]
function buildPart(part, partNumber, groupNumber) {
  const [type, x, y, z, turns, colour] = part;
  const previousGroup = currentGroup;
  const previousCursor = { ...cursor };
  currentGroup = groupNumber;
  Object.assign(cursor, { x: OWN_X + x, y, z: OWN_Z + z, h: (-turns * Math.PI) / 2 });
  const partGroup = new three.Group();
  partGroup.userData.k = partNumber;
  groupFor(groupNumber).add(partGroup);
  shared.into = partGroup;
  try {
    type === 'start'
      ? addOwnFlag(
          addPlatform({
            f: 0,
            u: 0,
            w: 5,
            d: 5,
            t: 1.1,
            map: dots('#ffffff', OWN_COLORS[colour], 1.25),
            side: OWN_COLORS[colour],
          }),
          OWN_COLORS[colour],
          2.1,
        )
      : BUILD_PARTS[type].b(OWN_COLORS[colour], partNumber);
  } finally {
    shared.into = null;
    currentGroup = previousGroup;
    Object.assign(cursor, previousCursor);
  }
  return partGroup;
}

// Bygger en hel gemt bane.
function buildOwnCourse(course) {
  const group = groupFor(OWN_GROUP);
  disposeMeshes(group, sharedGeometries());
  group.clear();
  removeGroupObjects(OWN_GROUP);
  ownFlags = [];
  course.p.forEach((p, k) => buildPart(p, k, OWN_GROUP));
  const low = Math.min(...course.p.map((p) => p[2] - (p[0] === 'rutsj' ? 6.8 : 0))) - 13;
  ownFlags.forEach((q, i) => {
    q.low = low;
    q.goal = {};
  });
  const L = WORLDS[OWN_WORLD];
  L.st = ownFlags;
  L.n = course.n;
  if (L.th !== course.w || !L.made) {
    buildOwnScenery(course.w);
  }
}

// Lægger pynt omkring den hjemmelavede bane.
function buildOwnScenery(themeNumber) {
  const ownWorld = WORLDS[OWN_WORLD];
  const theme = WORLDS[themeNumber];
  ownWorld.th = themeNumber;
  ownWorld.made = 1;
  ownWorld.g = theme?.g || 1;
  ownWorld.up = theme?.up || 0;
  ownWorld.floor = theme?.floor;
  ownWorld.lava = theme?.lava;
  const g = groupFor(OWN_GROUP + 1);
  disposeMeshes(g, sharedGeometries());
  g.clear();
  removeGroupObjects(OWN_GROUP + 1);
  const B0 = currentGroup;
  currentGroup = OWN_GROUP + 1;
  randomSeed = 11;
  if (!theme) {
    const n = 100;
    const im = new three.InstancedMesh(cloudGeo, cloudMat, n * 6);
    const M = new three.Matrix4();
    let i = 0;
    for (let k = 0; k < n; k++) {
      const a = seededRandom() * 6.28;
      const r = 20 + seededRandom() * 110;
      const s = 5 + seededRandom() * 6;
      const x = OWN_X + Math.cos(a) * r;
      const z = OWN_Z - 25 + Math.sin(a) * r;
      const y = -26 - seededRandom() * 10;
      for (let q = 0; q < 6; q++) {
        const e = s * (1 - Math.abs(q - 2.5) * 0.22);
        M.makeScale(e, e * 0.72, e);
        M.setPosition(
          x + (q - 2.5) * s * 0.65,
          y + (seededRandom() - 0.2) * s * 0.35,
          z + (seededRandom() - 0.5) * s,
        );
        im.setMatrixAt(i++, M);
      }
    }
    im.frustumCulled = false;
    g.add(im);
  } else {
    for (let k = 0; k < 20; k++) {
      const o = sceneryBuilders[theme.deco[k % theme.deco.length]]();
      const a = k * 0.9 + seededRandom() * 0.5;
      const r = 42 + seededRandom() * 45;
      o.position.set(
        OWN_X + Math.cos(a) * r,
        o.userData.low ? -20 : seededRandom() * 24 - 8,
        OWN_Z - 20 + Math.sin(a) * r,
      );
      g.add(o);
    }
  }
  currentGroup = B0;
}

const floorTexture = makeTexture((g) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#d8d8d8';
  for (const [x, y, r] of [
    [30, 34, 22],
    [92, 80, 28],
    [20, 104, 14],
    [100, 22, 12],
  ]) {
    g.beginPath();
    g.ellipse(x, y, r, r * 0.6, 0.5, 0, 7);
    g.fill();
  }
}, 1);

floorTexture.repeat.set(36, 36);

const ground = new three.Mesh(
  new three.PlaneGeometry(520, 520),
  new three.MeshLambertMaterial({ map: floorTexture }),
);

ground.rotation.x = -Math.PI / 2;

ground.visible = false;

scene.add(ground);
