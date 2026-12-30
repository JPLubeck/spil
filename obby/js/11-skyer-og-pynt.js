/*
  Skyer, svævende øer, luftballoner og regnbuen rundt om banerne.
*/

const isClear = (p, d) =>
  solids.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > d + (o.r || Math.max(o.w, o.d) / 2));

stages.forEach(
  (q, i) =>
    (q.goal = stages[i + 1]?.o || { x: goalPosition.x, y: goalPosition.y, z: goalPosition.z, big: 5.5 }),
);

currentGroup = -1;

for (let k = 0; k <= PARK_GROUP / 5 + 14; k++) {
  const D = new three.Group();
  const bw = k > PARK_GROUP / 5 + 4;
  const bi = k - PARK_GROUP / 5 - 5;
  const cw = !bw && k > PARK_GROUP / 5;
  const ck = (k - PARK_GROUP / 5 - 1) * 5;
  addToScene(D);
  decorations.push({ k, g: D, co: cw, bo: bw ? bi : -1 });
  const last = k === PARK_GROUP / 5;
  const rp = () => {
    const q = bw
      ? crystalCourses[bi]
      : last
        ? parkCenter
        : cw
          ? coopCourses[ck + Math.floor(seededRandom() * 5)]
          : stages[Math.min(stages.length - 1, k * 5 + Math.floor(seededRandom() * 5))];
    return new three.Vector3(
      q.x + (seededRandom() - 0.5) * (last ? 200 : 170),
      q.y,
      q.z + (seededRandom() - 0.5) * (last ? 200 : 170),
    );
  };
  const near = solids.filter((o) =>
    bw
      ? o.stg === CRYSTAL_GROUP + bi
      : cw
        ? o.stg >= COOP_GROUP + ck - 4 && o.stg <= COOP_GROUP + ck + 8
        : o.stg >= COOP_GROUP
          ? false
          : last
            ? o.stg >= 48
            : Math.abs(o.stg - k * 5 - 2) <= 8,
  );
  const clr = (p, d) =>
    near.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > d + (o.r || Math.max(o.w, o.d) / 2));
  const puffs = [];
  for (let i = 0; i < 190 && puffs.length < 480; i++) {
    const p = rp();
    const low = i % 3 < 2;
    p.y += low ? -22 - seededRandom() * 12 : seededRandom() * 34 - 4;
    const s = low ? 5 + seededRandom() * 6 : 2 + seededRandom() * 2.5;
    if (
      (!low && !clr(p, 20)) ||
      near.some(
        (o) => o.y - 13 - s < p.y && p.y < o.y + 30 && Math.hypot(o.x - p.x, o.z - p.z) < 17 + s * 2.6,
      )
    ) {
      continue;
    }
    for (let q = 0; q < 6; q++) {
      puffs.push([
        p.x + (q - 2.5) * s * 0.65,
        p.y + (seededRandom() - 0.2) * s * 0.35,
        p.z + (seededRandom() - 0.5) * s,
        s * (1 - Math.abs(q - 2.5) * 0.22),
      ]);
    }
  }
  const im = new three.InstancedMesh(cloudGeo, cloudMat, puffs.length);
  const M = new three.Matrix4();
  puffs.forEach(([x, y, z, s], i) => {
    M.makeScale(s, s * 0.72, s);
    M.setPosition(x, y, z);
    im.setMatrixAt(i, M);
  });
  im.frustumCulled = false;
  D.add(im);
  let n = 0;
  for (let i = 0; i < 80 && n < (bw ? 0 : 8); i++) {
    const p = rp();
    p.y += seededRandom() * 22 - 12;
    if (!clr(p, 17)) {
      continue;
    }
    n++;
    const g = new three.Group();
    const r = 2.5 + seededRandom() * 3.5;
    if (n % 3) {
      const top = makeMesh(
        discGeometry(Math.round(r), 1),
        material(['#5fe08d', '#ff9fd0', '#ffe07a'][n % 3]),
        false,
        false,
      );
      const k = makeMesh(
        new three.ConeGeometry(Math.round(r) * 0.93, r * 1.7, 14),
        material('#b78bea'),
        false,
        false,
      );
      k.rotation.x = Math.PI;
      k.position.y = -r * 0.85 - 0.4;
      g.add(top, k);
      for (let j = 0; j < 4; j++) {
        const a = seededRandom() * 6.28;
        const q = r * 0.55;
        const t = makeMesh(new three.CylinderGeometry(0.12, 0.16, 1.4, 8), material('#ffffff'), false, false);
        t.position.set(Math.cos(a) * q, 1.1, Math.sin(a) * q);
        const b = makeMesh(
          new three.SphereGeometry(0.7 + seededRandom() * 0.5, 14, 10),
          material(RAINBOW[(n + j) % 7]),
          false,
          false,
        );
        b.position.copy(t.position).y += 1.2;
        g.add(t, b);
      }
    } else {
      const c = RAINBOW[n % 7];
      const b = makeMesh(
        new three.SphereGeometry(3, 28, 20),
        new three.MeshLambertMaterial({
          map: (() => {
            const t = makeTexture((x) => {
              x.fillStyle = c;
              x.fillRect(0, 0, 128, 128);
              x.fillStyle = '#fff';
              x.fillRect(0, 0, 64, 128);
            }, 1);
            t.repeat.set(7, 1);
            return t;
          })(),
        }),
        false,
        false,
      );
      b.scale.y = 1.15;
      b.position.y = 4;
      const k = makeMesh(new three.CylinderGeometry(0.8, 0.65, 1, 14), material('#c98a4b'), false, false);
      k.position.y = -1;
      g.add(b, k);
      for (const [x, z] of [
        [0.6, 0],
        [-0.6, 0],
        [0, 0.6],
        [0, -0.6],
      ]) {
        const l = makeMesh(new three.CylinderGeometry(0.03, 0.03, 2.4, 5), material('#ffffff'), false, false);
        l.position.set(x, 0.4, z);
        g.add(l);
      }
    }
    g.position.copy(p);
    const y = p.y;
    const ph = seededRandom() * 6;
    const f = (t) => {
      if (D.visible) {
        g.position.y = y + Math.sin(t * 0.5 + ph) * 0.8;
      }
    };
    ticks.push(f);
    D.add(g);
  }
}

// Den store regnbue følger med foran spilleren
const rainbow = new three.Group();

RAINBOW.forEach((c, i) => {
  const m = new three.Mesh(
    new three.TorusGeometry(100 - i * 3, 1.55, 8, 60, Math.PI),
    new three.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.5, fog: false, depthWrite: false }),
  );
  rainbow.add(m);
});

scene.add(rainbow);
