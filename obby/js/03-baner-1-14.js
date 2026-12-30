/*
  Bane 1-14. De er bygget i hånden, én ad gangen.
*/

// Bane 1
addFlagPad(0, 0, 0);

nameCourse('Regnbuehop', 'Hop fra farve til farve');

for (let i = 0; i < 7; i++) {
  const s = [0, 1.2, -1.2, 0, 1.4, -1.4, 0][i];
  const u = 0.4 * (i + 1);
  const f = 5.8 + i * 4.6;
  addPlatform({ f, s, u, w: 2.6, d: 2.6, c: RAINBOW[i] });
  if (i % 2) {
    addStar(f, s, u);
  }
}

addFlagPad(39.2, 3.2, TURN_RIGHT);

// Bane 2
{
  nameCourse('Slikstængerne', 'Hold balancen');
  const P = [
    [2, 0],
    [11.5, 0],
    [18.5, 4.5],
    [25.5, -1],
    [33, 0],
  ];
  P.forEach(([f, s], i) => {
    if (i && i < 4) {
      addPlatform({ f, s, u: 0, r: 1.6, c: RAINBOW[i * 2] });
      addStar(f, s, 0);
    }
    if (i < 4) {
      const [a, b] = [P[i], P[i + 1]];
      const df = b[0] - a[0];
      const ds = b[1] - a[1];
      addPlatform({
        f: (a[0] + b[0]) / 2,
        s: (a[1] + b[1]) / 2,
        u: -0.05,
        w: 0.95,
        d: Math.hypot(df, ds) - 1,
        t: 0.55,
        yaw: Math.atan2(-ds, df),
        map: stripes('#ffffff', COLORS.pink, 1.6),
        side: COLORS.pink,
      });
    }
  });
  addFlagPad(35, 0, TURN_LEFT);
}

// Bane 3
nameCourse('Hoppepuderne', 'Puderne skyder dig op');

[
  [6, 0],
  [12, 3],
  [18, 6],
].forEach(([f, u], i) => {
  const o = addPlatform({
    f,
    u,
    r: 1.7,
    t: 1,
    map: dots([COLORS.violet, COLORS.teal, COLORS.orange][i], '#ffffff', 1.2),
    side: shade([COLORS.violet, COLORS.teal, COLORS.orange][i], -0.08),
    bounce: 17,
  });
  addStar(f + 3, 0, u + 4.6);
});

addFlagPad(24.6, 8, TURN_RIGHT);

// Bane 4
nameCourse('Snurrebommen', 'Hop over bommene');

// En rund plade med bomme, der drejer rundt.
function addSpinner(f, u, radius, arms, speed, colour) {
  addPlatform({
    f,
    u,
    r: radius,
    t: 0.9,
    map: dots(colour, shade(colour, 0.12), 2.2),
    side: shade(colour, -0.12),
  });
  addPlatform({ f, u: u + 1.7, r: 0.6, t: 1.7, c: COLORS.yellow });
  const g = new three.Group();
  g.position.copy(toWorld(f, 0, u + 0.5));
  for (let i = 0; i < arms; i++) {
    const b = makeMesh(
      new three.CapsuleGeometry(0.27, radius - 1.3, 6, 14),
      new three.MeshLambertMaterial({ color: COLORS.red }),
    );
    b.rotation.z = Math.PI / 2;
    b.position.x = (radius - 0.3) / 2 + 0.3;
    const q = new three.Group();
    q.rotation.y = (i * Math.PI * 2) / arms;
    q.add(b);
    g.add(q);
  }
  const h = addHazard({ m: g, kind: 'spin', arms, r: radius - 0.1, speed, a: 0, y: 0 });
  ticks.push((t) => {
    h.a = t * speed;
    g.rotation.y = h.a;
  });
}

addSpinner(10.3, 0, 6, 2, 1.15, COLORS.teal);

addStar(10.3, 4.3, 0);

addStar(10.3, -4.3, 0);

addSpinner(24.4, 0, 6, 3, -0.95, COLORS.violet);

addStar(24.4, 4.3, 0);

addFlagPad(35, 0, TURN_LEFT);

// Bane 5
{
  nameCourse('Flyvepladerne', 'Vent, til pladen er tæt på');
  const r = rightDirection();
  [0, 1, 2].forEach((i) => {
    const o = addPlatform({ f: 6.2 + i * 5, u: 0, w: 3.2, d: 3, c: RAINBOW[i + 1] });
    o.move = (t) => {
      const k = Math.sin(t * 1.05 + i * 1.9) * 3.3;
      o.x = o.base.x + r.x * k;
      o.z = o.base.z + r.z * k;
    };
    addStar(6.2 + i * 5, 0, 0, o);
  });
  const e = addPlatform({ f: 21.3, u: 0, w: 3.4, d: 3.2, c: COLORS.pink });
  e.move = (t) => {
    e.y = e.base.y + 2.6 - 2.7 * Math.cos(t * 0.8);
  };
  addFlagPad(27.6, 5, TURN_RIGHT);
}

// Bane 6
nameCourse('Forsvindingsfliserne', 'Bliv ikke stående');

['101', '111', '010', '110', '011', '101', '111', '010'].forEach((row, r) =>
  [...row].forEach((v, c) => {
    if (v === '1') {
      addPlatform({
        f: 5.2 + r * 2.5,
        s: (c - 1) * 2.5,
        u: 0,
        w: 2.25,
        d: 2.25,
        t: 0.45,
        c: RAINBOW[(r + c) % 7],
        own: true,
        vanish: true,
      });
    }
  }),
);

addStar(7.7, 2.5, 0);

addStar(17.7, -2.5, 0);

addStar(20.2, 2.5, 0);

addFlagPad(27.8, 0, TURN_LEFT);

// Bane 7
{
  nameCourse('Rullebåndet', 'Rør ikke de røde klodser');
  const belt = (shared.belt = (f, d, v, c, u = 0) => {
    const m = chevron(c, '#ffffff');
    const o = addPlatform({ f, u, w: 4.4, d, t: 0.8, map: m, side: shade(c, -0.12), belt: v });
    if (v < 0) {
      m.rotation = Math.PI;
    }
    ticks.push((t) => {
      m.offset.y = -((t * Math.abs(v)) / 2) % 1;
    });
  });
  belt(9.5, 14, -2.6, COLORS.blue);
  belt(23.5, 14, 2.6, COLORS.green);
  const kill = (shared.kill = (f, s, w, h, u = 0) => {
    const p = toWorld(f, s, u + h / 2);
    const m = makeMesh(
      boxGeometry(w, h, 0.7),
      new three.MeshLambertMaterial({ color: '#ff2d3d', emissive: '#ff0030', emissiveIntensity: 0.35 }),
    );
    m.position.copy(p);
    m.rotation.y = cursor.h;
    addHazard({ m, kind: 'kill', w: w / 2, h: h / 2, d: 0.35, yaw: cursor.h });
  });
  kill(7.5, 0, 4.2, 0.6);
  kill(12, -1.1, 2.1, 2);
  addStar(12, 1.2, 0);
  kill(18, 1.1, 2.1, 2);
  addStar(18, -1.2, 0);
  kill(22.5, 0, 4.2, 0.6);
  kill(27, -1.1, 2.1, 2);
  addFlagPad(33, 0, TURN_RIGHT);
}

// Bane 8
{
  nameCourse('Skykuglerne', 'Løb, når kuglen er væk');
  addPlatform({
    f: 18.5,
    u: 0,
    w: 2.8,
    d: 32,
    t: 0.8,
    map: stripes(COLORS.yellow, '#fff3bf', 2.6),
    side: COLORS.orange,
  });
  const r = rightDirection();
  [8, 14.5, 21, 27.5].forEach((f, i) => {
    const g = new three.Group();
    g.position.copy(toWorld(f, 0, 8));
    g.rotation.y = cursor.h;
    const arm = new three.Group();
    const rope = makeMesh(new three.CylinderGeometry(0.06, 0.06, 6.2, 8), material('#ffffff'), false);
    rope.position.y = -3.1;
    const ball = makeMesh(
      new three.SphereGeometry(1.15, 24, 18),
      material([COLORS.pink, COLORS.teal, COLORS.violet, COLORS.red][i]),
    );
    ball.position.y = -6.4;
    const band = makeMesh(new three.TorusGeometry(1.13, 0.13, 8, 28), material('#ffffff'), false);
    band.rotation.x = Math.PI / 2;
    band.position.y = -6.4;
    arm.add(rope, ball, band);
    g.add(arm);
    for (const [x, y, s] of [
      [0, 0.3, 1.1],
      [-1.1, 0.1, 0.8],
      [1.1, 0.1, 0.85],
      [0.4, 0.7, 0.8],
    ]) {
      const c = makeMesh(new three.SphereGeometry(s, 14, 10), material('#ffffff'), false, false);
      c.position.set(x, y, 0);
      g.add(c);
    }
    const h = addHazard({ m: g, kind: 'ball', r: 1.15, p: new three.Vector3(), vx: 0, rx: r });
    const O = g.position;
    ticks.push((t) => {
      const a = Math.sin(t * 1.5 + i * 1.3) * 0.95;
      arm.rotation.z = a;
      const k = Math.sin(a) * 6.4;
      h.p.set(O.x + r.x * k, O.y - Math.cos(a) * 6.4, O.z + r.z * k);
      h.dir = Math.sign(Math.cos(t * 1.5 + i * 1.3));
    });
    if (i < 3) {
      addStar(f + 3.2, 0, 0);
    }
  });
  addFlagPad(37, 0, TURN_LEFT);
}

// Bane 9
{
  const st = nameCourse('Sliktårnet', 'Kravl rundt om tårnet');
  const F = 11.5;
  const Rr = 5.2;
  const tw = makeMesh(
    new three.CylinderGeometry(2.6, 2.6, 22, 36),
    new three.MeshLambertMaterial({
      map: (() => {
        const t = stripes('#ffffff', COLORS.red, 1);
        t.repeat.set(4, 4);
        return t;
      })(),
    }),
  );
  tw.position.copy(toWorld(F, 0, 4));
  scene.add(tw);
  const ball = makeMesh(new three.SphereGeometry(3.6, 28, 20), material(COLORS.pink));
  ball.position.copy(toWorld(F, 0, 17));
  scene.add(ball);
  solids.push({
    x: tw.position.x,
    z: tw.position.z,
    y: cursor.y + 15,
    t: 22,
    r: 2.6,
    yaw: 0,
    on: true,
    p: {},
    base: {},
    m: tw,
    fixed: true,
  });
  for (let k = 0; k < 13; k++) {
    const a = (k * Math.PI) / 4;
    const f = F - Rr * Math.cos(a);
    const s = Rr * Math.sin(a);
    const u = 0.3 + k * 0.9;
    addPlatform({ f, s, u, w: 2.6, d: 2.6, yaw: -a, c: RAINBOW[k % 7] });
    if (k % 4 === 2) {
      addStar(f, s, u);
    }
  }
  const c0 = { ...cursor };
  st.look = (p) => {
    const dx = p.x - c0.x;
    const dz = p.z - c0.z;
    const f = -Math.sin(c0.h) * dx - Math.cos(c0.h) * dz;
    const s = Math.cos(c0.h) * dx - Math.sin(c0.h) * dz;
    if ((f < 4.2 && p.y < c0.y + 0.9) || p.y > c0.y + 10.7) {
      return c0.h;
    }
    const a = Math.atan2(s, F - f) + 0.25;
    return c0.h + Math.atan2(-Math.cos(a), Math.sin(a));
  };
  addFlagPad(22.8, 11.3, TURN_RIGHT);
}

// Bane 10
{
  nameCourse('Isbanen', 'Pas på, det er glat!');
  const ice = () => stripes('#bfeeff', '#e6faff', 3);
  addPlatform({ f: 8.5, u: 0, w: 3.4, d: 10, map: ice(), side: '#7fd0f2', ice: 1 });
  addPlatform({ f: 19.5, s: 3, u: 0, w: 3.4, d: 10, map: ice(), side: '#7fd0f2', ice: 1 });
  addPlatform({ f: 30.2, u: 0, w: 2.8, d: 9, map: ice(), side: '#7fd0f2', ice: 1 });
  for (const [f, s] of [
    [10, 0.6],
    [19.5, 2.4],
  ]) {
    const o = addPlatform({ f, s, u: 1.7, r: 0.55, t: 1.7, c: '#ffffff' });
    o.m.visible = false;
    const g = new three.Group();
    g.position.copy(toWorld(f, s, 0));
    g.rotation.y = cursor.h + Math.PI;
    for (const [y, r] of [
      [0.5, 0.62],
      [1.25, 0.45],
      [1.85, 0.33],
    ]) {
      const b = makeMesh(new three.SphereGeometry(r, 20, 16), material('#ffffff'));
      b.position.y = y;
      g.add(b);
    }
    const n = makeMesh(new three.ConeGeometry(0.07, 0.4, 10), material(COLORS.orange));
    n.rotation.x = -Math.PI / 2;
    n.position.set(0, 1.85, -0.48);
    g.add(n);
    for (const q of [-1, 1]) {
      const e = makeMesh(new three.SphereGeometry(0.05, 8, 8), material('#2b1a5a'));
      e.position.set(q * 0.13, 1.97, -0.28);
      g.add(e);
    }
    const h = makeMesh(new three.CylinderGeometry(0.24, 0.28, 0.35, 16), material(COLORS.violet));
    h.position.y = 2.25;
    const k = makeMesh(new three.TorusGeometry(0.36, 0.1, 8, 20), material(COLORS.pink));
    k.rotation.x = Math.PI / 2;
    k.position.y = 1.58;
    g.add(h, k);
    g.rotation.y = cursor.h;
    scene.add(g);
  }
  addStar(10, -1, 0);
  addStar(21, 4, 0);
  addStar(31, 0, 0);
  addFlagPad(38.6, 0, TURN_LEFT);
}

// Bane 11
{
  nameCourse('Klaveret', 'Spil en melodi med fødderne');
  const NT = [262, 294, 330, 349, 392, 440, 494, 523, 587, 659, 698, 784, 880, 1047];
  for (let i = 0; i < 14; i++) {
    const small = i % 4 === 3;
    const o = addPlatform({
      f: 4.3 + i * 2.1,
      s: small ? (i % 8 === 3 ? 1 : -1) : 0,
      u: 0,
      w: small ? 2.4 : 4.6,
      d: 1.7,
      t: 1,
      c: small ? '#3a2a70' : RAINBOW[i % 7],
      side: small ? '#2b1a5a' : undefined,
    });
    o.note = NT[i];
    o.move = (t) => {
      o.y = o.base.y + 1.15 * Math.sin(t * 1.6 - i * 0.85);
    };
    if (i % 4 === 3) {
      addStar(4.3 + i * 2.1, i % 8 === 3 ? 1 : -1, 0, o);
    }
  }
  addFlagPad(36, 0, TURN_RIGHT);
}

// Bane 12
{
  nameCourse('Kanonerne', 'Gå ind på pilene og flyv');
  const gun = (f, u, vf, vy, c) => {
    const m = chevron(c, '#ffffff');
    addPlatform({ f, u, r: 1.8, t: 0.8, map: m, side: shade(c, -0.12), launch: [vf, vy] });
    ticks.push((t) => (m.offset.y = -(t * 1.6) % 1));
    const n = Math.floor(
      (vy + Math.sqrt(vy * vy - 56 * (u === 4 ? 4 : u === 0 && vy > 17 ? 4 : 0))) / 28 / 0.2,
    );
    for (let i = 1; i < n; i += 1.5) {
      const a = 0.2 * i;
      const q = makeMesh(
        new three.TorusGeometry(1.7, 0.13, 10, 32),
        material(RAINBOW[Math.floor(i) % 7]),
        false,
      );
      q.position.copy(toWorld(f + vf * a, 0, u + vy * a - 14 * a * a + 0.75));
      q.lookAt(toWorld(f + vf * (a + 0.05), 0, u + vy * (a + 0.05) - 14 * (a + 0.05) ** 2 + 0.75));
      scene.add(q);
    }
  };
  gun(6.6, 0, 14, 16, COLORS.red);
  addPlatform({ f: 22.6, u: 0, r: 3.6, t: 0.9, map: dots(COLORS.teal, '#ffffff', 1.7), side: COLORS.teal });
  addStar(14.6, 0, 4.2);
  gun(29.2, 0, 13, 19, COLORS.orange);
  addPlatform({
    f: 43.4,
    u: 4,
    r: 3.6,
    t: 0.9,
    map: dots(COLORS.violet, '#ffffff', 1.7),
    side: COLORS.violet,
  });
  addStar(38, 0, 5.8);
  gun(50, 4, 15, 22, COLORS.pink);
  addStar(61.8, 0, 12.2);
  addFlagPad(70.4, 8, TURN_LEFT);
}

// Bane 13
{
  nameCourse('Vindtunnellerne', 'Hop ud i vinden, så løfter den dig');
  const fan = (shared.fan = (f, u) => {
    const p = toWorld(f, 0, u);
    winds.push({ x: p.x, z: p.z, r: 2.1, y0: p.y - 6, y1: p.y + 7 });
    const col = new three.Mesh(
      new three.CylinderGeometry(2.1, 1.7, 13, 28, 1, true),
      new three.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.22,
        side: three.DoubleSide,
        depthWrite: false,
      }),
    );
    col.position.copy(p).y += 0.5;
    scene.add(col);
    const base = makeMesh(new three.CylinderGeometry(2, 2.2, 0.9, 28), material(COLORS.violet));
    base.position.copy(p).y -= 6.6;
    const bl = new three.Group();
    bl.position.copy(p).y -= 6;
    for (let i = 0; i < 4; i++) {
      const b = makeMesh(new three.BoxGeometry(1.7, 0.1, 0.6), material(COLORS.yellow));
      b.position.x = 0.95;
      b.rotation.x = 0.4;
      const q = new three.Group();
      q.rotation.y = (i * Math.PI) / 2;
      q.add(b);
      bl.add(q);
    }
    scene.add(base, bl);
    const rs = [0, 1, 2, 3, 4].map((i) => {
      const m = new three.Mesh(
        new three.TorusGeometry(1.8, 0.07, 6, 32),
        new three.MeshBasicMaterial({ color: RAINBOW[i + 1], transparent: true, opacity: 0.75 }),
      );
      m.rotation.x = Math.PI / 2;
      m.position.copy(p);
      scene.add(m);
      return m;
    });
    ticks.push((t) => {
      bl.rotation.y = t * 9;
      rs.forEach((m, i) => {
        const k = (t * 0.45 + i / 5) % 1;
        m.position.y = p.y - 6 + k * 13;
        m.scale.setScalar(0.85 + k * 0.25);
      });
    });
  });
  fan(6.2, 0);
  addStar(6.2, 0, 4);
  addPlatform({ f: 11.8, u: 7, w: 4, d: 4, c: COLORS.orange });
  fan(17.4, 7);
  addStar(17.4, 0, 11);
  addPlatform({ f: 23, s: 0, u: 14, w: 4, d: 4, c: COLORS.green });
  fan(28.6, 14);
  addStar(28.6, 0, 18);
  addFlagPad(34.9, 21, TURN_RIGHT);
}

// Bane 14
{
  nameCourse('De drejende broer', 'Vent, til broen peger på dig');
  const br = (shared.br = (f, sp, cross, c) => {
    for (let k = 0; k < (cross ? 2 : 1); k++) {
      const o = addPlatform({
        f,
        u: -0.03 * k,
        w: 2.4,
        d: 10,
        t: 0.6,
        yaw: (k * Math.PI) / 2,
        map: stripes(c, '#ffffff', 2.4),
        side: c,
      });
      o.move = (t) => {
        o.yaw = o.base.yaw + t * sp;
      };
    }
    const h = addPlatform({ f, u: 0.06, r: 1.9, t: 0.8, map: dots('#ffffff', c, 1.1), side: c });
    h.move = (t) => {
      h.yaw = h.base.yaw + t * sp;
    };
    addStar(f, 0, 0);
  });
  br(8.7, 0.55, false, COLORS.blue);
  br(20, -0.5, true, COLORS.pink);
  br(31.3, 0.65, true, COLORS.orange);
  addFlagPad(40, 0, TURN_LEFT);
}
