/*
  Byggeklodser til banerne fra 15 og frem. Hvert modul er en lille forhindring, der lægges i forlængelse af den forrige.
*/

// Hvor langt banen er nået frem, og hvor højt den er.
let frontEdge = 0;
let currentHeight = 0;
let currentCourse = null;
let variation = 0;
let palette = RAINBOW;
const paletteColor = (i) => palette[(variation * 3 + i + 70) % 7];

// Farten på det, der bevæger sig. Den stiger lidt for hver bane.
let extraSpeed = 0;
const speedFactor = () => 1 + variation * 0.007 + extraSpeed;

// De første baner i hver af de andre verdener er de almindelige. Resten er svære.
const EASY_COURSES = 8;

// Husker et punkt på den rigtige vej gennem banen.
const addWaypoint = (f, s, u = currentHeight) => {
  const p = toWorld(f, s, u);
  currentCourse.way.push({ x: p.x, y: p.y, z: p.z, pt: 1 });
};

const addWaypointPlatform = (o) => (currentCourse.way.push(o), o);
const addPiece = (o) => addPlatform(o);

// En rolig plade at hvile på.
const addRestPlatform = (w = 3.4, d = 2.8) => {
  const f = frontEdge + 1.7 + d / 2;
  addWaypointPlatform(addPiece({ f, u: currentHeight, w, d, c: paletteColor(5) }));
  frontEdge = f + d / 2;
};

const addPost = (f, s, h, c) => {
  const p = makeMesh(new three.CylinderGeometry(0.14, 0.18, h, 12), material(c));
  p.position.copy(toWorld(f, s, currentHeight + h / 2 - 0.4));
  scene.add(p);
};

// Modulerne. Kald dem fra listerne med baner, fx ['hop', 5].
const MODULES = {
  hop(n = 5, w = 2.4, z = 1.1, r = 0.4) {
    for (let i = 0; i < n; i++) {
      const f = frontEdge + 1.85 + w / 2;
      const s = i === n - 1 ? 0 : z * [1, -1, 0.3, -0.7][i % 4];
      currentHeight += r;
      const o = addWaypointPlatform(
        addPiece(
          i % 2
            ? { f, s, u: currentHeight, r: w / 2 + 0.05, c: paletteColor(i) }
            : { f, s, u: currentHeight, w, d: w, c: paletteColor(i) },
        ),
      );
      frontEdge = f + w / 2;
      if (i % 3 === 1) {
        addStar(f, s, currentHeight);
      }
    }
  },
  bom(n = 3, z = 2.6) {
    let a = [frontEdge - 0.4, 0];
    for (let i = 0; i < n; i++) {
      const b = [a[0] + 6.6, i === n - 1 ? 0 : z * (i % 2 ? -1 : 1)];
      const df = b[0] - a[0];
      const ds = b[1] - a[1];
      addPiece({
        f: (a[0] + b[0]) / 2,
        s: (a[1] + b[1]) / 2,
        u: currentHeight - 0.05,
        w: 0.95,
        d: Math.hypot(df, ds) - 0.6,
        t: 0.55,
        yaw: Math.atan2(-ds, df),
        map: stripes('#ffffff', paletteColor(i), 1.6),
        side: paletteColor(i),
      });
      addWaypointPlatform(addPiece({ f: b[0], s: b[1], u: currentHeight, r: 1.45, c: paletteColor(i + 3) }));
      addStar(b[0], b[1], currentHeight);
      a = b;
    }
    frontEdge = a[0] + 1.4;
  },
  pude(n = 3, up = 2.8) {
    let f = frontEdge + 3.4;
    for (let i = 0; i < n; i++) {
      addWaypointPlatform(
        addPiece({
          f,
          u: currentHeight,
          r: 1.7,
          t: 1,
          map: dots(paletteColor(i * 2), '#ffffff', 1.2),
          side: shade(paletteColor(i * 2), -0.08),
          bounce: 17,
        }),
      );
      addStar(f + 3, 0, currentHeight + 4.4);
      currentHeight += up;
      f += 6;
    }
    addWaypointPlatform(addPiece({ f: f + 0.1, u: currentHeight, w: 4, d: 3.6, c: paletteColor(3) }));
    frontEdge = f + 1.9;
  },
  snur(arms = 2, sp = 1.1, r = 5.2) {
    const c = frontEdge + 1.6 + r;
    addSpinner(c, currentHeight, r, arms, sp * speedFactor(), paletteColor(1));
    addStar(c, r * 0.7, currentHeight);
    addWaypoint(c - r + 1, 1.6);
    addWaypoint(c - 2, 3);
    addWaypoint(c + 2, 3);
    addWaypoint(c + r - 0.8, 1.4);
    frontEdge = c + r;
  },
  flyt(n = 3, a = 2.9) {
    const r = rightDirection();
    for (let i = 0; i < n; i++) {
      const f = frontEdge + 1.8 + 1.5;
      const o = addWaypointPlatform(addPiece({ f, u: currentHeight, w: 3.2, d: 3, c: paletteColor(i) }));
      const q = i * 1.9 + variation;
      o.move = (t) => {
        const k = Math.sin(t * 1.05 * speedFactor() + q) * a;
        o.x = o.base.x + r.x * k;
        o.z = o.base.z + r.z * k;
      };
      addStar(f, 0, currentHeight, o);
      frontEdge = f + 1.5;
    }
    addRestPlatform();
  },
  lift(n = 2, h = 4) {
    for (let i = 0; i < n; i++) {
      const f = frontEdge + 1.6 + 1.6;
      const o = addWaypointPlatform(
        addPiece({ f, u: currentHeight, w: 3.4, d: 3.2, c: paletteColor(i * 2) }),
      );
      o.move = (t) => {
        o.y = o.base.y + h / 2 + 0.05 - (h / 2 + 0.15) * Math.cos(t * 0.9 + i * 2);
      };
      addStar(f, 0, currentHeight + h);
      frontEdge = f + 1.6;
      currentHeight += h;
      addRestPlatform(3.6, 2.6);
    }
  },
  blink(n = 6) {
    for (let i = 0; i < n; i++) {
      const f = frontEdge + 1.6 + 1.25;
      const c = paletteColor(i % 2 ? 2 : 5);
      const o = addWaypointPlatform(addPiece({ f, u: currentHeight, w: 2.8, d: 2.5, t: 0.5, c }));
      o.blink = (i % 2) * 0.5;
      const g = makeMesh(
        boxGeometry(2.8, 0.5, 2.5),
        new three.MeshLambertMaterial({ color: c, transparent: true, opacity: 0.22, depthWrite: false }),
        false,
        false,
      );
      g.position.copy(toWorld(f, 0, currentHeight - 0.25));
      g.rotation.y = cursor.h;
      scene.add(g);
      frontEdge = f + 1.25;
      if (i % 3 === 1) {
        addStar(f, 0, currentHeight);
      }
    }
    addRestPlatform();
  },
  laser(n = 3) {
    const d = n * 4.6 + 2;
    const f = frontEdge + 1.2 + d / 2;
    const q0 = frontEdge + 1.2;
    addPiece({
      f,
      u: currentHeight,
      w: 4.4,
      d,
      t: 0.7,
      map: stripes('#ffffff', paletteColor(2), 3),
      side: paletteColor(2),
    });
    for (let i = 0; i < n; i++) {
      const g = q0 + 3.2 + i * 4.6;
      for (const e of [-1, 1]) {
        addPost(g, e * 2.35, 3.9, '#2b1a5a');
      }
      const m = makeMesh(
        new three.CapsuleGeometry(0.09, 4.5, 4, 10),
        new three.MeshBasicMaterial({ color: '#ff1744' }),
        false,
        false,
      );
      const b = new three.Group();
      m.rotation.z = Math.PI / 2;
      b.add(m);
      b.position.copy(toWorld(g, 0, currentHeight + 1));
      b.rotation.y = cursor.h;
      addHazard({ m: b, kind: 'kill', w: 2.2, h: 0.12, d: 0.1, yaw: cursor.h, laser: 1 });
      const y = b.position.y + 0.55;
      const q = i * 1.7;
      ticks.push((t) => (b.position.y = y + 1.42 * Math.sin(t * 1.5 * speedFactor() + q)));
      addWaypoint(g - 1.6, 0);
      addWaypoint(g + 1.7, 0);
      addStar(g + 2.2, 1.2, currentHeight);
    }
    frontEdge = q0 + d;
  },
  rul(n = 4) {
    const d = 22;
    const q0 = frontEdge + 1.2;
    addPiece({
      f: q0 + d / 2,
      u: currentHeight,
      w: 5,
      d,
      t: 0.8,
      map: stripes(paletteColor(3), shade(paletteColor(3), 0.14), 4),
      side: shade(paletteColor(3), -0.12),
    });
    const fw = forwardDirection();
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1.35 : -1.35;
      const m = makeMesh(
        new three.SphereGeometry(0.95, 20, 16),
        new three.MeshLambertMaterial({ map: ballTexture(paletteColor(i)) }),
      );
      const h = addHazard({
        m,
        kind: 'ball',
        r: 0.95,
        p: m.position,
        rx: { x: -fw.x, z: -fw.z },
        dir: 1,
        roll: 1,
        s,
      });
      const a = toWorld(q0 + d - 0.5, s, currentHeight + 0.95);
      m.rotation.order = 'YXZ';
      m.rotation.y = cursor.h;
      ticks.push((t) => {
        const k = (t * 0.2 * speedFactor() + i / n) % 1;
        m.position.set(a.x - fw.x * k * (d - 1), a.y, a.z - fw.z * k * (d - 1));
        m.rotation.x = k * 22;
        m.scale.setScalar(Math.min(1, k * 12, (1 - k) * 12) + 0.01);
      });
    }
    addStar(q0 + 7, 1.35, currentHeight);
    addStar(q0 + 14, -1.35, currentHeight);
    addWaypoint(q0 + 2, 0);
    addWaypoint(q0 + d - 1, 0);
    frontEdge = q0 + d;
  },
  pind(n = 6, r = 1) {
    const hs = [0.5, 1.2, 0.4, 1.3, 0.7, 1.5, 0.9, 1.4];
    let b = currentHeight;
    for (let i = 0; i < n; i++) {
      const f = frontEdge + 1.75 + r;
      const u = b + hs[i % 8];
      const s = i === n - 1 ? 0 : [0.9, -0.9][i % 2];
      addWaypointPlatform(addPiece({ f, s, u, r, t: 7, c: paletteColor(i) }));
      frontEdge = f + r;
      currentHeight = u;
      if (i % 2) {
        addStar(f, s, u);
      }
    }
  },
  hjul() {
    const R = 4.2;
    const c = frontEdge + 1.8 + 1.1 + R;
    const w = forwardDirection();
    for (let i = 0; i < 6; i++) {
      const o = addPiece({ f: c, u: currentHeight, w: 3, d: 2.2, t: 0.45, c: paletteColor(i) });
      o.wheel = 1;
      o.move = (t) => {
        const a = t * 0.55 + (i * Math.PI) / 3;
        o.x = o.base.x - w.x * R * Math.cos(a);
        o.z = o.base.z - w.z * R * Math.cos(a);
        o.y = o.base.y + R * Math.sin(a);
      };
      if (i === 0) {
        currentCourse.way.push(o);
        addStar(c - R, 0, currentHeight + R);
      }
    }
    const g = new three.Group();
    g.position.copy(toWorld(c, 0, currentHeight - 0.2));
    g.rotation.y = cursor.h;
    for (const e of [-1.75, 1.75]) {
      const q = makeMesh(new three.TorusGeometry(R, 0.11, 8, 48), material('#ffffff'));
      q.rotation.y = Math.PI / 2;
      q.position.x = e;
      g.add(q);
    }
    const sp = new three.Group();
    for (let i = 0; i < 3; i++) {
      for (const e of [-1.75, 1.75]) {
        const q = makeMesh(
          new three.CylinderGeometry(0.07, 0.07, R * 2, 6),
          material(paletteColor(i)),
          false,
        );
        q.position.x = e;
        q.rotation.x = (i * Math.PI) / 3;
        sp.add(q);
      }
    }
    g.add(sp);
    ticks.push((t) => (sp.rotation.x = t * 0.55));
    scene.add(g);
    frontEdge = c + R + 1.1;
    addRestPlatform(3.8, 3);
  },
  trap(n = 5, h = 1.5) {
    for (let i = 0; i < n; i++) {
      const f = frontEdge + 1 + 1.1;
      currentHeight += h;
      addWaypointPlatform(addPiece({ f, u: currentHeight, w: 3.2, d: 2.2, t: 1.2, c: paletteColor(i) }));
      frontEdge = f + 1.1;
      if (i % 2) {
        addStar(f, 0, currentHeight);
      }
    }
  },
  rutsj() {
    const q0 = frontEdge + 1.5;
    addWaypointPlatform(addPiece({ f: q0 + 1.2, u: currentHeight, w: 3.2, d: 2.4, c: paletteColor(0) }));
    const a = q0 + 2.4;
    for (let i = 0; i < 34; i++) {
      const o = addPiece({
        f: a + 0.15 + i * 0.3,
        u: currentHeight - 0.05 - i * 0.2,
        w: 2.2,
        d: 0.34,
        t: 0.4,
        c: paletteColor(1),
        slide: 9,
      });
      o.m.visible = false;
    }
    const L = Math.hypot(10.2, 6.8);
    const g = new three.Group();
    g.position.copy(toWorld(a + 5.1, 0, currentHeight - 3.52));
    g.rotation.y = cursor.h;
    const q = new three.Group();
    q.rotation.x = -Math.atan2(6.8, 10.2);
    g.add(q);
    q.add(makeMesh(new three.BoxGeometry(2.3, 0.16, L), material(paletteColor(1))));
    for (const e of [-1, 1]) {
      const r = makeMesh(new three.CapsuleGeometry(0.16, L - 0.2, 6, 12), material(paletteColor(4)));
      r.rotation.x = Math.PI / 2;
      r.position.set(e * 1.2, 0.2, 0);
      q.add(r);
    }
    scene.add(g);
    addStar(a + 4, 0, currentHeight - 2.7);
    addStar(a + 7, 0, currentHeight - 4.7);
    currentHeight -= 6.8;
    const f = a + 10.2 + 2.6;
    addWaypointPlatform(addPiece({ f, u: currentHeight, w: 4, d: 5, c: paletteColor(3) }));
    frontEdge = f + 2.5;
  },
  kanon(up = 0) {
    const f = frontEdge + 1.6 + 1.8;
    const vf = 14;
    const vy = up ? 20 : 16;
    const e = (vy + Math.sqrt(vy * vy - 56 * up)) / 28;
    const m = chevron(paletteColor(0), '#ffffff');
    addWaypointPlatform(
      addPiece({
        f,
        u: currentHeight,
        r: 1.8,
        t: 0.8,
        map: m,
        side: shade(paletteColor(0), -0.12),
        launch: [vf, vy],
      }),
    );
    ticks.push((t) => (m.offset.y = -(t * 1.6) % 1));
    for (let i = 1; i <= 4; i++) {
      const x = (e * i) / 5;
      const q = makeMesh(new three.TorusGeometry(1.7, 0.13, 10, 32), material(paletteColor(i)), false);
      q.position.copy(toWorld(f + vf * x, 0, currentHeight + vy * x - 14 * x * x + 0.75));
      q.lookAt(
        toWorld(f + vf * (x + 0.05), 0, currentHeight + vy * (x + 0.05) - 14 * (x + 0.05) ** 2 + 0.75),
      );
      scene.add(q);
    }
    addStar(f + (vf * e) / 2, 0, currentHeight + (vy * e) / 2 - 3.5 * e * e - 0.4);
    currentHeight += up;
    const g = f + vf * e;
    addWaypointPlatform(
      addPiece({
        f: g,
        u: currentHeight,
        r: 3.3,
        t: 0.9,
        map: dots(paletteColor(2), '#ffffff', 1.7),
        side: paletteColor(2),
      }),
    );
    frontEdge = g + 3.3;
  },
  vind() {
    const f = frontEdge + 3.7;
    shared.fan(f, currentHeight);
    addStar(f, 0, currentHeight + 4);
    addWaypoint(f, 0);
    currentCourse.way.at(-1).wind = currentHeight + 7;
    currentHeight += 7;
    const g = f + 5.6;
    addWaypointPlatform(addPiece({ f: g, u: currentHeight, w: 4, d: 4, c: paletteColor(2) }));
    frontEdge = g + 2;
  },
  bro(cross = true, sp = 0.5) {
    const f = frontEdge + 1 + 5.1;
    shared.br(f, sp, cross, paletteColor(0));
    addWaypoint(f, 0);
    currentCourse.way.at(-1).bridge = 1;
    frontEdge = f + 5.1;
    addRestPlatform(3.6, 2.8);
    currentCourse.way.at(-1).bridge = 1;
  },
  baand() {
    const q0 = frontEdge + 0.8;
    shared.belt(q0 + 6, 12, variation % 2 ? -2.4 : 2.4, paletteColor(2), currentHeight);
    shared.kill(q0 + 3, 0, 4.2, 0.6, currentHeight);
    shared.kill(q0 + 7.5, -1.1, 2.1, 2, currentHeight);
    addStar(q0 + 7.5, 1.2, currentHeight);
    addWaypoint(q0 + 1, 0);
    addWaypoint(q0 + 4.6, 0.8);
    addWaypoint(q0 + 7.5, 1.3);
    addWaypoint(q0 + 11, 0);
    frontEdge = q0 + 12;
  },
  kugle(n = 2) {
    const d = n * 6.5 + 1.5;
    const q0 = frontEdge + 1;
    const r = rightDirection();
    addPiece({
      f: q0 + d / 2,
      u: currentHeight,
      w: 2.8,
      d,
      t: 0.8,
      map: stripes(paletteColor(4), '#ffffff', 2.6),
      side: paletteColor(4),
    });
    for (let i = 0; i < n; i++) {
      const f = q0 + 4 + i * 6.5;
      const g = new three.Group();
      g.position.copy(toWorld(f, 0, currentHeight + 8));
      g.rotation.y = cursor.h;
      const a = new three.Group();
      const rp = makeMesh(new three.CylinderGeometry(0.06, 0.06, 6.2, 8), material('#ffffff'), false);
      const b = makeMesh(new three.SphereGeometry(1.15, 22, 16), material(paletteColor(i + 1)));
      rp.position.y = -3.1;
      b.position.y = -6.4;
      a.add(rp, b);
      g.add(a);
      for (const [x, y, z] of [
        [0, 0.3, 1.1],
        [-1.1, 0.1, 0.8],
        [1.1, 0.1, 0.85],
      ]) {
        const c = makeMesh(new three.SphereGeometry(z, 14, 10), material('#ffffff'), false, false);
        c.position.set(x, y, 0);
        g.add(c);
      }
      const h = addHazard({ m: g, kind: 'ball', r: 1.15, p: new three.Vector3(), rx: r, swing: 1 });
      const O = g.position;
      ticks.push((t) => {
        const w = t * 1.5 * speedFactor() + i * 1.3;
        const q = Math.sin(w) * 0.95;
        a.rotation.z = q;
        const k = Math.sin(q) * 6.4;
        h.p.set(O.x + r.x * k, O.y - Math.cos(q) * 6.4, O.z + r.z * k);
        h.dir = Math.sign(Math.cos(w));
      });
    }
    addStar(q0 + 7.2, 0, currentHeight);
    addWaypoint(q0 + 1, 0);
    addWaypoint(q0 + d - 0.8, 0);
    frontEdge = q0 + d;
  },
  is(n = 2) {
    for (let i = 0; i < n; i++) {
      const s = i === n - 1 ? 0 : 2.4 * (i % 2 ? -1 : 1);
      const f = frontEdge + 1.1 + 4;
      addWaypointPlatform(
        addPiece({
          f,
          s,
          u: currentHeight,
          w: 3,
          d: 8,
          map: stripes('#bfeeff', '#e6faff', 3),
          side: '#7fd0f2',
          ice: 1,
        }),
      );
      addStar(f + 1, s, currentHeight);
      frontEdge = f + 4;
    }
  },
  klaver(n = 7) {
    const NT = [262, 330, 392, 440, 523, 587, 659, 784];
    for (let i = 0; i < n; i++) {
      const f = frontEdge + 0.5 + 0.85;
      const o = addWaypointPlatform(
        addPiece({
          f,
          u: currentHeight,
          w: i % 3 === 2 ? 2.6 : 4.4,
          d: 1.7,
          t: 1,
          c: i % 3 === 2 ? '#3a2a70' : paletteColor(i),
        }),
      );
      o.note = NT[(i * 3 + variation) % 8];
      o.move = (t) => {
        o.y = o.base.y + 1.1 * Math.sin(t * 1.6 - i * 0.85);
      };
      if (i % 3 === 1) {
        addStar(f, 0, currentHeight, o);
      }
      frontEdge = f + 0.85;
    }
    addRestPlatform();
  },
  fart() {
    const q0 = frontEdge + 1;
    addPiece({
      f: q0 + 3.5,
      u: currentHeight,
      w: 4.4,
      d: 7,
      t: 0.6,
      map: stripes(paletteColor(0), paletteColor(1), 2.4),
      side: paletteColor(0),
    });
    const m = chevron(paletteColor(5), '#ffffff');
    const o = addPiece({
      f: q0 + 9,
      u: currentHeight,
      w: 4.4,
      d: 4,
      t: 0.6,
      map: m,
      side: paletteColor(5),
      boost: true,
    });
    ticks.push((t) => (m.offset.y = -(t * 2) % 1));
    addWaypoint(q0 + 2, 0);
    addWaypoint(q0 + 8.5, 0);
    addStar(q0 + 14, 0, currentHeight + 1.6);
    const f = q0 + 11 + 6.2 + 3.5;
    addWaypointPlatform(
      addPiece({
        f,
        u: currentHeight,
        w: 5.4,
        d: 7,
        map: dots(paletteColor(3), '#ffffff', 2),
        side: paletteColor(3),
      }),
    );
    frontEdge = f + 3.5;
  },
  flise(p = '101 111 010 110 011 010') {
    const L = p.split(' ');
    L.forEach((row, r) =>
      [...row].forEach((v, c) => {
        if (v === '1') {
          const o = addPiece({
            f: frontEdge + 1.7 + 1.1 + r * 2.5,
            s: (c - 1) * 2.5,
            u: currentHeight,
            w: 2.25,
            d: 2.25,
            t: 0.45,
            c: paletteColor(r + c),
            own: true,
            vanish: true,
          });
          if (row.indexOf('1') === c || (row[1] === '1' && c === 1)) {
            o.pref = r;
          }
        }
      }),
    );
    L.forEach((row, r) => {
      const c = row[1] === '1' ? 1 : row.indexOf('1');
      addWaypoint(frontEdge + 2.8 + r * 2.5, (c - 1) * 2.5);
      if (r % 3 === 2) {
        addStar(frontEdge + 2.8 + r * 2.5, (c - 1) * 2.5, currentHeight);
      }
    });
    frontEdge += 1.7 + L.length * 2.5 - 0.3;
    addRestPlatform();
  },
};

const ballTexture = remember((c) => {
  const t = makeTexture((g) => {
    g.fillStyle = c;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 64, 64);
    g.fillRect(64, 64, 64, 64);
  }, 1);
  t.repeat.set(4, 3);
  return t;
});
