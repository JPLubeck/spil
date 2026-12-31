/*
  De seks andre verdener med hver 12 baner: egne farver, pynt og forhindringer. De sidste fire baner er svære.
*/

currentGroup = -1;

// Et materiale, der lyser.
const glowMaterial = (c, k = 0.5) =>
  new three.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: k });
const groupOf = (...o) => {
  const g = new three.Group();
  g.add(...o);
  return g;
};
const placeAt = (m, x, y, z) => {
  m.position.set(x, y, z);
  return m;
};

const makeSphere = (r, c, w = 18) =>
  makeMesh(
    new three.SphereGeometry(r, w, Math.round(w * 0.75)),
    typeof c === 'string' ? material(c) : c,
    false,
    false,
  );

const makeCylinder = (a, b, h, c, n = 14) =>
  makeMesh(new three.CylinderGeometry(a, b, h, n), typeof c === 'string' ? material(c) : c, false, false);

const makeCone = (r, h, c, n = 16) =>
  makeMesh(new three.ConeGeometry(r, h, n), typeof c === 'string' ? material(c) : c, false, false);

const makeTorus = (r, t, c, a = Math.PI * 2) =>
  makeMesh(new three.TorusGeometry(r, t, 12, 36, a), typeof c === 'string' ? material(c) : c, false, false);
const pickRandom = (a) => a[Math.floor(seededRandom() * a.length)];

const addEyes = (g, x, y, z, r = 0.16) => {
  for (const s of [-1, 1]) {
    g.add(
      placeAt(makeSphere(r, '#ffffff'), s * x, y, z),
      placeAt(makeSphere(r * 0.55, '#1c1440'), s * x, y, z - r * 0.7),
    );
  }
  return g;
};

const lollyMaterial = (c) => {
  const t = makeTexture((g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = c;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.moveTo(64, 64);
      const a = (k * Math.PI) / 2;
      g.arc(64, 64, 92, a, a + Math.PI / 4);
      g.fill();
    }
  }, 1);
  return new three.MeshLambertMaterial({ map: t });
};

const lollyMaterials = [COLORS.red, COLORS.teal, COLORS.violet, COLORS.orange].map(lollyMaterial);
const blackYellowTexture = stripes('#ffd23f', '#2b1a3a', 1);

// Dyr og ting, der flyver på tværs af banen, ét slags for hver verden.
const creatures = {
  rock() {
    const m = makeMesh(new three.IcosahedronGeometry(1.15, 0), material('#9a86b8'));
    const g = groupOf(
      m,
      placeAt(makeSphere(0.3, '#7d6a9c', 8), 0.6, 0.6, -0.5),
      placeAt(makeSphere(0.22, '#7d6a9c', 8), -0.5, -0.3, -0.9),
    );
    return g;
  },
  shark() {
    const g = new three.Group();
    const b = makeSphere(1, '#5f86b8');
    b.scale.set(1.5, 0.85, 0.8);
    const w = makeSphere(0.85, '#e8f3ff');
    w.scale.set(1.45, 0.6, 0.75);
    w.position.y = -0.22;
    const f = makeCone(0.35, 0.9, '#4a6d9c', 4);
    f.position.y = 0.95;
    f.rotation.z = 0.35;
    const t = makeCone(0.5, 1, '#4a6d9c', 4);
    t.position.x = -1.75;
    t.rotation.z = -Math.PI / 2;
    g.add(b, w, f, t);
    for (const s of [-1, 1]) {
      g.add(
        placeAt(makeSphere(0.13, '#ffffff', 10), 1, 0.18, s * 0.55),
        placeAt(makeSphere(0.08, '#1c1440', 8), 1.07, 0.18, s * 0.62),
      );
    }
    g.userData.flip = 1;
    return g;
  },
  candy() {
    const m = makeMesh(
      new three.SphereGeometry(1.1, 22, 16),
      new three.MeshLambertMaterial({ map: ballTexture('#ff4f9a') }),
    );
    const a = makeCone(0.5, 0.8, '#ffd23f', 8);
    const b = a.clone();
    a.position.x = 1.4;
    a.rotation.z = Math.PI / 2;
    b.position.x = -1.4;
    b.rotation.z = -Math.PI / 2;
    return groupOf(m, a, b);
  },
  fire() {
    const g = groupOf(
      makeMesh(new three.SphereGeometry(0.95, 16, 12), glowMaterial('#ff5a1f', 0.8)),
      makeSphere(0.6, glowMaterial('#ffd23f', 1)),
    );
    for (let k = 0; k < 6; k++) {
      const c = makeCone(0.32, 0.9, glowMaterial('#ff9222', 0.8), 8);
      const a = (k * Math.PI) / 3;
      c.position.set(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0);
      c.rotation.z = a - Math.PI / 2;
      g.add(c);
    }
    return g;
  },
  bee() {
    const g = new three.Group();
    const b = makeMesh(
      new three.SphereGeometry(0.95, 20, 14),
      new three.MeshLambertMaterial({
        map: (() => {
          const t = makeTexture((g) => {
            g.fillStyle = '#ffd23f';
            g.fillRect(0, 0, 128, 128);
            g.fillStyle = '#2b1a3a';
            g.fillRect(0, 0, 128, 40);
          }, 1);
          t.repeat.set(1, 3);
          return t;
        })(),
      }),
    );
    b.scale.set(1.2, 1, 1);
    g.add(b);
    for (const s of [-1, 1]) {
      const w = makeSphere(
        0.55,
        new three.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }),
      );
      w.scale.set(0.6, 1, 0.2);
      w.position.set(0, 0.95, s * 0.35);
      w.rotation.x = s * 0.5;
      g.add(w);
    }
    g.add(
      placeAt(makeSphere(0.16, '#ffffff', 10), 0.85, 0.25, -0.55),
      placeAt(makeSphere(0.09, '#1c1440', 8), 0.92, 0.25, -0.66),
    );
    return g;
  },
  ghost() {
    const g = new three.Group();
    const m = new three.MeshLambertMaterial({
      color: '#ffffff',
      emissive: '#b9a8ff',
      emissiveIntensity: 0.35,
    });
    const b = makeMesh(new three.CapsuleGeometry(0.8, 0.7, 8, 20), m);
    g.add(b);
    for (let k = 0; k < 5; k++) {
      const a = k * Math.PI * 0.4;
      g.add(placeAt(makeSphere(0.28, m, 10), Math.cos(a) * 0.55, -0.95, Math.sin(a) * 0.55));
    }
    addEyes(g, 0.28, 0.35, -0.72, 0.2);
    const o = makeSphere(0.15, '#1c1440', 10);
    o.position.set(0, -0.05, -0.78);
    o.scale.y = 1.4;
    g.add(o);
    return g;
  },
};

// Pynt til verdenerne.
const sceneryBuilders = {
  planet() {
    const r = 3 + seededRandom() * 5;
    const g = groupOf(
      makeMesh(
        new three.SphereGeometry(r, 28, 20),
        new three.MeshLambertMaterial({
          map: pickRandom([
            stripes('#ff9222', '#ffd08a', 1),
            stripes('#4a78ff', '#8fd0ff', 1),
            dots('#9b5de5', '#c9a3ff', 1),
            dots('#ff6fb5', '#ffb3dd', 1),
          ]).clone(),
        }),
        false,
        false,
      ),
    );
    g.children[0].material.map.repeat.set(3, 2);
    g.children[0].material.map.needsUpdate = true;
    if (seededRandom() < 0.5) {
      const q = makeMesh(
        new three.RingGeometry(r * 1.35, r * 2, 48),
        new three.MeshLambertMaterial({
          color: pickRandom(['#ffe2a8', '#b8e6ff', '#ffc4e6']),
          side: three.DoubleSide,
          transparent: true,
          opacity: 0.8,
        }),
        false,
        false,
      );
      q.rotation.x = 1.2;
      q.rotation.y = 0.3;
      g.add(q);
    }
    g.userData.d = 26;
    return g;
  },
  stone() {
    const m = makeMesh(
      new three.IcosahedronGeometry(0.8 + seededRandom() * 2.4, 0),
      material(pickRandom(['#8d7bb0', '#6f6496', '#a392c4'])),
      false,
      false,
    );
    const q = seededRandom() * 6;
    ticks.push((t) => {
      m.rotation.set(t * 0.3 + q, t * 0.2, 0);
    });
    return groupOf(m);
  },
  rocket() {
    const g = groupOf(
      placeAt(makeCylinder(0.8, 1, 3.4, '#ffffff', 20), 0, 0, 0),
      placeAt(makeCone(0.8, 1.6, '#ff5a5f', 20), 0, 2.5, 0),
      placeAt(makeCone(0.55, 1.6, glowMaterial('#ffb400', 0.9), 12), 0, -2.4, 0),
      placeAt(makeSphere(0.42, '#8fd0ff'), 0, 0.6, -0.72),
    );
    g.children[2].rotation.x = Math.PI;
    for (let k = 0; k < 3; k++) {
      const f = makeMesh(new three.BoxGeometry(0.15, 1.3, 0.9), material('#4a78ff'), false, false);
      const a = k * 2.09;
      f.position.set(Math.cos(a) * 1.1, -1.3, Math.sin(a) * 1.1);
      f.rotation.y = -a + Math.PI / 2;
      g.add(f);
    }
    g.rotation.z = 0.4;
    return g;
  },
  ufo() {
    const d = makeSphere(1.9, '#b9c4e8');
    d.scale.y = 0.32;
    const c = makeSphere(
      0.95,
      new three.MeshLambertMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.7 }),
    );
    c.position.y = 0.45;
    const g = groupOf(d, c, placeAt(makeSphere(0.4, '#38d67a'), 0, 0.55, 0));
    for (let k = 0; k < 7; k++) {
      g.add(
        placeAt(
          makeSphere(0.16, glowMaterial(RAINBOW[k], 0.8), 8),
          Math.cos(k * 0.9) * 1.55,
          -0.18,
          Math.sin(k * 0.9) * 1.55,
        ),
      );
    }
    const q = seededRandom() * 6;
    ticks.push((t) => {
      d.rotation.y = t;
      g.rotation.z = Math.sin(t + q) * 0.15;
    });
    return g;
  },
  fish() {
    const c = pickRandom(RAINBOW);
    const g = new three.Group();
    const b = makeSphere(0.8, c);
    b.scale.set(1.3, 0.9, 0.55);
    const t = makeCone(0.6, 0.9, pickRandom(RAINBOW), 4);
    t.position.x = -1.3;
    t.rotation.z = -Math.PI / 2;
    t.scale.z = 0.3;
    const f = makeCone(0.3, 0.6, '#ffffff', 4);
    f.position.y = 0.8;
    f.scale.z = 0.3;
    g.add(b, t, f);
    for (const s of [-1, 1]) {
      g.add(
        placeAt(makeSphere(0.15, '#ffffff', 10), 0.65, 0.2, s * 0.36),
        placeAt(makeSphere(0.08, '#1c1440', 8), 0.72, 0.2, s * 0.44),
      );
    }
    const h = groupOf(g);
    const R = 3 + seededRandom() * 4;
    const q = seededRandom() * 6;
    const v = 0.4 + seededRandom() * 0.4;
    ticks.push((t) => {
      const a = t * v + q;
      g.position.set(Math.cos(a) * R, Math.sin(t + q) * 0.6, -Math.sin(a) * R);
      g.rotation.y = a + Math.PI / 2;
    });
    return h;
  },
  weed() {
    const g = new three.Group();
    const c = pickRandom(['#1fae63', '#38d67a', '#17a38a']);
    for (let k = 0; k < 4; k++) {
      const h = 8 + seededRandom() * 9;
      const m = makeMesh(new three.CapsuleGeometry(0.35, h, 5, 10), material(c), false, false);
      m.position.set((seededRandom() - 0.5) * 4, h / 2, (seededRandom() - 0.5) * 4);
      m.rotation.z = (seededRandom() - 0.5) * 0.35;
      g.add(m);
    }
    g.userData.low = 1;
    return g;
  },
  coral() {
    const g = new three.Group();
    const c = pickRandom(['#ff6fb5', '#ff9222', '#ff5a5f', '#c04dff']);
    for (let k = 0; k < 8; k++) {
      const h = 3 + seededRandom() * 5;
      const m = makeMesh(new three.CapsuleGeometry(0.4, h, 5, 10), material(c), false, false);
      const a = k * 0.8;
      m.position.set(Math.cos(a) * 1.4, h / 2 + 4, Math.sin(a) * 1.4);
      m.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
      g.add(m, placeAt(makeSphere(0.65, '#ffffff', 10), m.position.x * 2.1, h + 4, m.position.z * 2.1));
    }
    g.add(placeAt(makeCone(5, 7, '#3f6fa8', 10), 0, 1.5, 0));
    g.userData.low = 1;
    return g;
  },
  jelly() {
    const m = new three.MeshLambertMaterial({
      color: pickRandom(['#ff9fd0', '#c9a3ff', '#8ff0ff']),
      transparent: true,
      opacity: 0.8,
    });
    const d = makeMesh(new three.SphereGeometry(1.4, 20, 12, 0, 6.3, 0, 1.7), m, false, false);
    const g = groupOf(d);
    for (let k = 0; k < 6; k++) {
      g.add(placeAt(makeCylinder(0.07, 0.04, 2.4, m, 6), Math.cos(k) * 0.8, -1.2, Math.sin(k) * 0.8));
    }
    const h = groupOf(g);
    const q = seededRandom() * 6;
    ticks.push((t) => {
      g.position.y = Math.sin(t * 0.9 + q) * 1.4;
      d.scale.y = 0.85 + Math.sin(t * 1.8 + q) * 0.15;
    });
    return h;
  },
  bubbles() {
    const g = new three.Group();
    const m = new three.MeshLambertMaterial({ color: '#dff8ff', transparent: true, opacity: 0.45 });
    const L = [0, 1, 2, 3, 4].map(() => {
      const b = makeSphere(0.25 + seededRandom() * 0.5, m, 12);
      b.position.set((seededRandom() - 0.5) * 3, 0, (seededRandom() - 0.5) * 3);
      g.add(b);
      return b;
    });
    ticks.push((t) => L.forEach((b, i) => (b.position.y = ((t * 0.09 + i / 5) % 1) * 26 - 13)));
    return g;
  },
  lolly() {
    const h = 9 + seededRandom() * 8;
    const g = groupOf(placeAt(makeCylinder(0.28, 0.28, h, '#ffffff', 10), 0, h / 2, 0));
    const d = makeMesh(
      new three.CylinderGeometry(2.4, 2.4, 0.8, 36),
      lollyMaterials[Math.floor(seededRandom() * 4)],
      false,
      false,
    );
    d.rotation.x = Math.PI / 2;
    d.position.y = h + 1.6;
    g.add(d);
    g.rotation.y = seededRandom() * 3;
    g.userData.low = 1;
    return g;
  },
  cane() {
    const h = 8 + seededRandom() * 7;
    const m = new three.MeshLambertMaterial({ map: caneTexture });
    const g = groupOf(placeAt(makeCylinder(0.55, 0.55, h, m, 16), 0, h / 2, 0));
    const t = makeTorus(1.5, 0.55, m, Math.PI);
    t.position.set(1.5, h, 0);
    g.add(t);
    g.rotation.y = seededRandom() * 6;
    g.userData.low = 1;
    return g;
  },
  donut() {
    const d = makeTorus(1.9, 0.85, pickRandom(['#ff9fd0', '#8b5a3c', '#c9a3ff']));
    const b = makeTorus(1.88, 0.84, '#e8b273');
    b.position.z = 0.14;
    const g = groupOf(d, b);
    for (let k = 0; k < 14; k++) {
      const a = k * 0.45;
      const s = makeMesh(new three.CapsuleGeometry(0.07, 0.25, 4, 6), material(RAINBOW[k % 7]), false, false);
      s.position.set(Math.cos(a) * 1.9, Math.sin(a) * 1.9, -0.83);
      s.rotation.z = k;
      g.add(s);
    }
    g.rotation.y = (seededRandom() - 0.5) * 2;
    const q = seededRandom() * 6;
    ticks.push((t) => (g.rotation.z = Math.sin(t * 0.4 + q) * 0.5));
    return g;
  },
  fluff() {
    const g = new three.Group();
    const c = pickRandom(['#ffd6ec', '#ffffff', '#e6d6ff']);
    for (let k = 0; k < 5; k++) {
      const b = makeSphere(1.6 + seededRandom() * 1.6, c);
      b.scale.y = 0.7;
      b.position.set((k - 2) * 1.7, seededRandom() * 0.8, (seededRandom() - 0.5) * 2);
      g.add(b);
    }
    return g;
  },
  volcano() {
    const h = 12 + seededRandom() * 10;
    const g = groupOf(
      placeAt(makeCylinder(2.4, 8, h, '#5c3344', 18), 0, h / 2, 0),
      placeAt(makeCylinder(2.1, 2.1, 0.4, glowMaterial('#ff6a1f', 1), 18), 0, h + 0.05, 0),
    );
    const L = [0, 1, 2, 3].map((i) => {
      const b = makeSphere(0.5, glowMaterial('#ff8a1f', 0.9), 10);
      g.add(b);
      return b;
    });
    const q = seededRandom() * 5;
    ticks.push((t) =>
      L.forEach((b, i) => {
        const k = (t * 0.35 + i / 4 + q) % 1;
        b.position.set(Math.cos(i * 1.7) * k * 4, h + k * 9 - k * k * 12, Math.sin(i * 1.7) * k * 4);
      }),
    );
    g.userData.low = 1;
    g.userData.d = 22;
    return g;
  },
  spike() {
    const g = new three.Group();
    for (let k = 0; k < 4; k++) {
      const h = 6 + seededRandom() * 12;
      g.add(
        placeAt(
          makeCone(1.2 + seededRandom() * 1.3, h, pickRandom(['#4a2a3a', '#6b3b47', '#3a2233']), 6),
          (seededRandom() - 0.5) * 6,
          h / 2,
          (seededRandom() - 0.5) * 6,
        ),
      );
    }
    g.userData.low = 1;
    return g;
  },
  ember() {
    const g = new three.Group();
    const L = [0, 1, 2, 3, 4, 5].map((i) => {
      const b = makeSphere(0.18, glowMaterial('#ffb400', 1), 8);
      b.position.set((seededRandom() - 0.5) * 8, 0, (seededRandom() - 0.5) * 8);
      g.add(b);
      return b;
    });
    ticks.push((t) => L.forEach((b, i) => (b.position.y = ((t * 0.12 + i / 6) % 1) * 24 - 12)));
    return g;
  },
  tree() {
    const h = 12 + seededRandom() * 8;
    const g = groupOf(placeAt(makeCylinder(0.7, 1.2, h, '#8a5a34', 10), 0, h / 2, 0));
    for (let k = 0; k < 6; k++) {
      const b = makeSphere(2.2 + seededRandom() * 1.5, pickRandom(['#2fae57', '#48cf6c', '#1f8f4a']), 12);
      b.position.set(
        (seededRandom() - 0.5) * 5,
        h + (seededRandom() - 0.2) * 2.4,
        (seededRandom() - 0.5) * 5,
      );
      b.scale.y = 0.75;
      g.add(b);
    }
    for (let k = 0; k < 3; k++) {
      g.add(
        placeAt(
          makeCylinder(0.07, 0.07, 5, '#5fae3a', 6),
          (seededRandom() - 0.5) * 5,
          h - 3,
          (seededRandom() - 0.5) * 5,
        ),
      );
    }
    g.userData.low = 1;
    return g;
  },
  dino() {
    const c = pickRandom(['#5ec26a', '#4aa8c9', '#e58a4a']);
    const g = new three.Group();
    const b = makeSphere(3.2, c);
    b.scale.set(1.5, 1, 1);
    b.position.y = 9;
    g.add(b);
    for (let k = 0; k < 6; k++) {
      const n = makeSphere(1.25 - k * 0.09, c, 12);
      n.position.set(4 + k * 0.75, 10.5 + k * 1.55, 0);
      g.add(n);
    }
    const H = groupOf(placeAt(makeSphere(1.25, c), 0, 0, 0));
    H.children[0].scale.set(1.35, 0.95, 1);
    H.position.set(8.7, 19.6, 0);
    for (const s of [-1, 1]) {
      H.add(
        placeAt(makeSphere(0.3, '#ffffff', 10), 0.35, 0.65, s * 0.65),
        placeAt(makeSphere(0.16, '#1c1440', 8), 0.5, 0.68, s * 0.85),
      );
    }
    g.add(H);
    for (const x of [-2.4, 2.4]) {
      for (const z of [-1.5, 1.5]) {
        g.add(placeAt(makeCylinder(0.8, 0.95, 8, c, 12), x, 4, z));
      }
    }
    for (let k = 0; k < 4; k++) {
      const n = makeSphere(1.4 - k * 0.3, c, 12);
      n.position.set(-5 - k * 1.3, 9 - k * 0.6, 0);
      g.add(n);
    }
    g.rotation.y = seededRandom() * 6;
    const q = seededRandom() * 6;
    ticks.push((t) => {
      H.rotation.z = Math.sin(t * 0.8 + q) * 0.18;
    });
    g.userData.low = 1;
    g.userData.d = 24;
    return g;
  },
  fern() {
    const g = new three.Group();
    for (let k = 0; k < 7; k++) {
      const l = makeSphere(1, pickRandom(['#3fc463', '#2a9a50']), 10);
      const a = k * 0.9;
      l.scale.set(0.5, 3.4, 0.16);
      l.position.set(Math.cos(a) * 1.6, 6, Math.sin(a) * 1.6);
      l.rotation.set(Math.sin(a) * 0.6, -a + Math.PI / 2, -Math.cos(a) * 0.6);
      g.add(l);
    }
    g.add(placeAt(makeCone(3.4, 7, '#7a5a3a', 9), 0, 1, 0));
    g.userData.low = 1;
    return g;
  },
  pumpkin() {
    const g = new three.Group();
    for (let k = 0; k < 7; k++) {
      const s = makeSphere(1.2, '#ff8a1f', 12);
      const a = k * 0.9;
      s.position.set(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7);
      g.add(s);
    }
    g.add(placeAt(makeCylinder(0.18, 0.25, 0.8, '#3f8f4a', 8), 0, 1.3, 0));
    const m = glowMaterial('#ffe14d', 1);
    for (const s of [-1, 1]) {
      const e = makeCone(0.32, 0.5, m, 3);
      e.position.set(s * 0.6, 0.3, -1.75);
      g.add(e);
    }
    const q = makeTorus(0.55, 0.12, m, Math.PI);
    q.rotation.z = Math.PI;
    q.position.set(0, -0.15, -1.82);
    g.add(q);
    g.rotation.y = (seededRandom() - 0.5) * 2.4;
    return g;
  },
  tower() {
    const h = 12 + seededRandom() * 10;
    const g = groupOf(
      placeAt(makeCylinder(2.2, 2.6, h, '#4b4270', 14), 0, h / 2, 0),
      placeAt(makeCone(3, 4.4, '#7b3fa8', 14), 0, h + 2.2, 0),
    );
    for (let k = 0; k < 7; k++) {
      const a = k * 1.7;
      g.add(
        placeAt(
          makeSphere(0.45, glowMaterial('#ffe14d', 0.9), 10),
          Math.cos(a) * 2.3,
          h * 0.35 + k * 1.2,
          Math.sin(a) * 2.3,
        ),
      );
    }
    g.userData.low = 1;
    return g;
  },
  bat() {
    const g = groupOf(makeSphere(0.45, '#2b1a3a', 12));
    const W2 = [-1, 1].map((s) => {
      const w = makeCone(0.5, 1.6, '#3d2a58', 3);
      w.scale.z = 0.2;
      const p = groupOf(w);
      w.position.x = s * 0.9;
      w.rotation.z = (-s * Math.PI) / 2;
      g.add(p);
      return [p, s];
    });
    g.add(
      placeAt(makeSphere(0.1, glowMaterial('#ffe14d', 1), 8), 0.16, 0.1, -0.4),
      placeAt(makeSphere(0.1, glowMaterial('#ffe14d', 1), 8), -0.16, 0.1, -0.4),
    );
    const h = groupOf(g);
    const R = 4 + seededRandom() * 4;
    const q = seededRandom() * 6;
    ticks.push((t) => {
      const a = t * 0.7 + q;
      g.position.set(Math.cos(a) * R, Math.sin(a * 2) * 1.5, Math.sin(a) * R);
      g.rotation.y = -a;
      for (const [p, s] of W2) {
        p.rotation.z = s * Math.sin(t * 12) * 0.6;
      }
    });
    return h;
  },
  deadtree() {
    const g = groupOf(placeAt(makeCylinder(0.5, 1.1, 11, '#3a2a4a', 9), 0, 5.5, 0));
    for (let k = 0; k < 6; k++) {
      const b = makeCylinder(0.12, 0.3, 5, '#3a2a4a', 7);
      const a = k * 1.05;
      b.position.set(Math.cos(a) * 1.9, 9 + k * 0.5, Math.sin(a) * 1.9);
      b.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      g.add(b);
    }
    g.userData.low = 1;
    return g;
  },
  spook() {
    const m = creatures.ghost();
    const h = groupOf(m);
    const q = seededRandom() * 6;
    m.scale.setScalar(1.4);
    ticks.push((t) => {
      m.position.y = Math.sin(t * 1.2 + q) * 1.2;
      m.rotation.y = Math.sin(t * 0.5 + q) * 0.8;
    });
    return h;
  },
};

const caneTexture = stripes('#ffffff', '#ff3d5a', 1.01);

caneTexture.repeat.set(2, 5);

Object.assign(MODULES, {
  kryds(n = 3, width = 4, spacing = 5.4) {
    const d = n * spacing + 1.4;
    const q0 = frontEdge + 1.2;
    const r = rightDirection();
    addPiece({
      f: q0 + d / 2,
      u: currentHeight,
      w: width,
      d,
      t: 0.8,
      map: stripes(paletteColor(1), shade(paletteColor(1), 0.13), 3.4),
      side: shade(paletteColor(1), -0.1),
    });
    for (let i = 0; i < n; i++) {
      const f = q0 + spacing * (2 / 3) + i * spacing;
      const g = new three.Group();
      g.position.copy(toWorld(f, 0, currentHeight));
      g.rotation.y = cursor.h;
      const m = creatures[currentCreature]();
      m.position.y = 1.1;
      g.add(m);
      const h = addHazard({ m: g, kind: 'ball', r: 1, p: new three.Vector3(), rx: r, swing: 1 });
      const O = g.position;
      const w = 1.15 * speedFactor() + i * 0.07;
      const fl = m.userData.flip;
      ticks.push((t) => {
        const a = t * w + i * 1.6;
        const k = Math.sin(a) * 6.6;
        m.position.x = k;
        h.dir = Math.sign(Math.cos(a));
        if (fl) {
          m.rotation.y = h.dir > 0 ? 0 : Math.PI;
        } else {
          m.rotation.z = -k * 0.25 * (currentCreature === 'ghost' || currentCreature === 'bee' ? 0.2 : 1);
        }
        h.p.set(O.x + r.x * k, O.y + 1.1, O.z + r.z * k);
      });
    }
    addStar(q0 + 6.3, 0, currentHeight);
    addWaypoint(q0 + 1, 0);
    addWaypoint(q0 + d - 0.8, 0);
    frontEdge = q0 + d;
  },
  // share = hvor stor en del af tiden ilden brænder, period = sekunder mellem hvert blus.
  ild(n = 3, share = 0.4, period = 3.4) {
    const d = n * 4.4 + 2;
    const q0 = frontEdge + 1.2;
    addPiece({
      f: q0 + d / 2,
      u: currentHeight,
      w: 4.4,
      d,
      t: 0.8,
      map: stripes(paletteColor(1), shade(paletteColor(1), 0.1), 3),
      side: shade(paletteColor(1), -0.1),
    });
    for (let i = 0; i < n; i++) {
      const f = q0 + 3.4 + i * 4.4;
      const g = new three.Group();
      g.position.copy(toWorld(f, 0, currentHeight + 0.95));
      g.rotation.y = cursor.h;
      const fl = [-1.6, -0.8, 0, 0.8, 1.6].map((x, k) => {
        const c = makeMesh(
          new three.ConeGeometry(0.42, 1.9, 10),
          glowMaterial(k % 2 ? '#ffb400' : '#ff5a1f', 0.9),
          false,
          false,
        );
        c.position.x = x;
        g.add(c);
        return c;
      });
      const pit = makeMesh(boxGeometry(4.1, 0.24, 0.9), glowMaterial('#ff7a1f', 0.2), false, false);
      pit.position.copy(toWorld(f, 0, currentHeight + 0.02));
      pit.rotation.y = cursor.h;
      scene.add(pit);
      const h = addHazard({ m: g, kind: 'kill', w: 2, h: 0.95, d: 0.25, yaw: cursor.h, fire: 1 });
      ticks.push((t) => {
        const k = (t / period + i * 0.37) % 1;
        h.off = k > share;
        h.next = (1 - k) * period;
        g.visible = !h.off;
        pit.material.emissiveIntensity = k > 0.85 ? 1 : 0.2;
        fl.forEach((c, q) => (c.scale.y = 0.8 + Math.sin(t * 17 + q * 2) * 0.25));
      });
      addWaypoint(f - 1.7, 0);
      addWaypoint(f + 1.5, 0);
      addStar(f + 2.1, 1.1, currentHeight);
    }
    frontEdge = q0 + d;
  },
});

let currentCreature = 'rock';

// Verdenerne: n = navn, t = tekst, g = tyngdekraft, pal = farver, deco = pynt, c = baner.
const WORLDS = [
  {
    n: 'Rummet',
    t: 'Man svæver let mellem planeterne',
    g: 0.7,
    up: -3,
    mob: 'rock',
    pal: ['#7b8cff', '#b05cff', '#19c9d8', '#ff6fb5', '#5a6bd8', '#ffb347', '#8f7bff'],
    bg: '#3a2a8c',
    sky: ['Rummet', [0.01, 0.01, 0.08], [0.07, 0.05, 0.24], [0.22, 0.1, 0.42], '#1d1450', '#9a8fd6', 1, 1.05],
    deco: ['planet', 'stone', 'stone', 'rocket', 'ufo', 'stone'],
    c: [
      ['Månelandingen', 'Små skridt bliver til store hop', ['hop', 5], ['kryds', 2]],
      ['Asteroidebæltet', 'Løb, når stenen er forbi', ['kryds', 3], ['pind', 5]],
      ['Rumstationen', 'Under strålerne og op', ['laser', 3], ['lift', 2, 4]],
      ['Ufo-turen', 'Vent på din ufo', ['flyt', 3], ['hop', 4]],
      ['Satellitten', 'Den drejer langsomt', ['bro', true, 0.45], ['blink', 4]],
      ['Stjernehjulet', 'En tur rundt i rummet', ['hjul'], ['kryds', 2]],
      ['Det sorte hul', 'Hold dig væk fra kanten', ['snur', 3, 0.9], ['bom', 3]],
      [
        'Rejsen til Mars',
        'Den sidste raket går nu',
        ['flise', '101 111 010 110 011'],
        ['laser', 2],
        ['hop', 3],
      ],
      ['Kometspringet', 'Lange svæv til små kometer', ['spring', 6, 5, 1.25, 1.6, 0.5], ['kryds', 3, 3, 4.6]],
      ['Mælkevejen', 'Stjernestøvet falder, så bliv ikke stående', ['smulder', 7, 3.6, 1.1, 0.4], ['glid', 3, 3.2, 2.3, 3.6]],
      ['Satellitstormen', 'Blink, laser og blink igen', ['glimt', 5, 4, 2], ['laser', 5]],
      ['Supernova', 'Rummets sværeste rejse', ['spring', 5, 5.4, 1.1, 1.2, 0.4], ['snur', 4, 0.9], ['smulder', 5, 3.8, 1.05, 0.3]],
    ],
  },
  {
    n: 'Under havet',
    t: 'Blandt fisk, hajer og bobler',
    g: 0.85,
    up: -5,
    mob: 'shark',
    pal: ['#ff8a70', '#ffd06b', '#2ec4b6', '#ff6fb5', '#4aa3ff', '#a77bff', '#5fe0a0'],
    bg: '#1286c4',
    sky: ['Havet', [0.3, 0.8, 0.95], [0.06, 0.5, 0.78], [0.02, 0.22, 0.5], '#1277ad', '#bfefff', 0, 0.95],
    floor: ['#e8cf94', '#dcbf7c'],
    deco: ['fish', 'weed', 'coral', 'jelly', 'bubbles', 'fish', 'fish'],
    c: [
      ['Koralrevet', 'Fra koral til koral', ['hop', 5], ['bom', 2]],
      ['Hajbugten', 'Hajerne svømmer frem og tilbage', ['kryds', 3], ['hop', 3]],
      ['Havstrømmen', 'Strømmen skubber til dig', ['baand'], ['pind', 5]],
      ['Boblerne', 'Lad boblerne løfte dig', ['vind'], ['hop', 3]],
      ['Goplerne', 'De er bløde og hopper', ['pude', 3], ['flyt', 2]],
      ['Det sunkne skib', 'Op i masten og ned igen', ['trap', 4], ['rutsj']],
      ['Muslingerne', 'De åbner og lukker sig', ['blink', 5], ['kryds', 2]],
      ['Havets dyb', 'Næsten nede ved skatten', ['lift', 2, 4], ['klaver', 6], ['kryds', 2]],
      ['Tidevandet', 'Strømmen vil have dig tilbage', ['strom', 4, 3.2], ['hop', 4, 1.7, 1.3, 0.5]],
      ['Hajstimen', 'Smal bro og mange hajer', ['kryds', 5, 2.6, 4.6], ['glid', 2, 3, 2.2, 3]],
      ['Gopledansen', 'Små gopler til højre og venstre', ['sving', 4, 1.7, 2], ['strom', 3, 3.6]],
      ['Havmonsterets hule', 'Hav is i maven', ['spring', 5, 4.4, 1.1, 1.3, 0.3], ['kryds', 4, 2.4, 4.4], ['strom', 3, 3.8]],
    ],
  },
  {
    n: 'Slikland',
    t: 'Alt er lavet af slik',
    g: 1,
    up: 2,
    mob: 'candy',
    pal: ['#ff6fb5', '#ffd23f', '#7ee0c8', '#ff8a70', '#c49bff', '#8fd0ff', '#ff5a7a'],
    bg: '#d42f86',
    sky: ['Slikland', [1, 0.62, 0.84], [1, 0.8, 0.9], [1, 0.95, 0.8], '#ffd6ea', '#ffe3f2', 0, 1.02],
    floor: ['#ffb3d9', '#ffc9e4'],
    deco: ['lolly', 'cane', 'donut', 'fluff', 'fluff', 'lolly'],
    c: [
      ['Vingummihoppet', 'Bløde puder hele vejen', ['pude', 3], ['hop', 3]],
      ['Lakridsstængerne', 'Smalle, men lækre', ['bom', 4, 2.6]],
      ['Sodavandsfloden', 'Den bruser under dig', ['baand'], ['hop', 4]],
      ['Bolsjeregnen', 'Bolsjerne ruller', ['rul', 4], ['kryds', 2]],
      ['Lagkagetårnet', 'Lag på lag, og så ned', ['trap', 5], ['rutsj']],
      ['De to donuts', 'Hop over sukkerstængerne', ['snur', 2, 1.1], ['snur', 3, -0.9]],
      ['Skumfiduserne', 'De smelter, når du står på dem', ['flise', '101 111 010 110 011 010'], ['pude', 2]],
      ['Den søde finale', 'Gem plads til dessert', ['klaver', 7], ['hjul'], ['hop', 3]],
      ['Skumfidusdansen', 'Hop fra side til side', ['sving', 5, 1.8, 2], ['is', 2]],
      ['Sukkerspiralen', 'Rundt og rundt om stangen', ['spiral', 10, 1.4, 1.1], ['rutsj'], ['sving', 2, 1.4, 1.8]],
      ['Karamelgulvet', 'Det knækker under dig', ['smulder', 8, 2.2, 1, 0.3], ['snur', 4, 1]],
      ['Kæmpelagkagen', 'Alle lag på én gang', ['spiral', 10, 1.5, 1], ['smulder', 5, 2.4, 1, 0.2], ['snur', 3, 1.2]],
    ],
  },
  {
    n: 'Vulkanen',
    t: 'Pas på flammerne og ildkuglerne',
    g: 1,
    up: -4,
    mob: 'fire',
    pal: ['#8c5a6e', '#6e4a63', '#c9574a', '#ffb347', '#7a5a8c', '#d9764a', '#a8566b'],
    bg: '#b8321f',
    sky: ['Vulkanen', [0.22, 0.06, 0.16], [0.7, 0.2, 0.14], [1, 0.55, 0.18], '#8c3324', '#8c6470', 0, 1],
    floor: ['#ff5a14', '#ffa31f'],
    lava: 1,
    deco: ['volcano', 'spike', 'ember', 'spike', 'ember'],
    c: [
      ['De varme sten', 'Stenene falder, så skynd dig', ['flise', '101 111 010 110 011'], ['hop', 3]],
      ['Flammerne', 'Gå, når ilden slukker', ['ild', 3], ['hop', 3]],
      ['Ildkuglerne', 'De suser forbi', ['kryds', 3], ['pind', 5]],
      ['Smeltediglen', 'Op over lavaen', ['lift', 2, 4], ['ild', 2]],
      ['Stenbroen', 'Hold balancen over lavaen', ['bro', true, 0.5], ['bom', 2]],
      ['Lavaskredet', 'Undvig, og rutsj ned', ['rul', 4], ['trap', 3], ['rutsj']],
      ['Kraterkanten', 'Kuglerne svinger', ['kugle', 3], ['flyt', 2]],
      ['Vulkanens hjerte', 'Den varmeste bane', ['ild', 3], ['kryds', 2], ['trap', 3]],
      ['Ildstormen', 'Flammerne slukker kun kort', ['ild', 5, 0.58, 2.7], ['linje', 3, 0.55, 2]],
      ['Glødende grus', 'Løb, før det falder', ['smulder', 8, 2.3, 0.95, 0.4], ['ild', 3, 0.58, 2.6]],
      ['Lavalinen', 'Tynd vej over lavaen', ['linje', 5, 0.45, 2.3], ['kryds', 3, 2.6, 4.6]],
      ['Dragens mund', 'Kun for de allermodigste', ['ild', 4, 0.62, 2.5], ['spring', 4, 3.3, 1, 1, 0.4], ['rul', 5], ['smulder', 4, 2.5, 0.95, 0.2]],
    ],
  },
  {
    n: 'Dinojunglen',
    t: 'Høje træer og store dinosaurer',
    g: 1,
    up: 4,
    mob: 'bee',
    pal: ['#8bc34a', '#c98f4e', '#5fbf6b', '#ffd23f', '#3fa9a0', '#e58a4a', '#a4d65e'],
    bg: '#2a9a50',
    sky: ['Junglen', [0.25, 0.7, 0.9], [0.66, 0.93, 0.8], [0.9, 1, 0.72], '#c4efc4', '#ffffff', 0, 1],
    floor: ['#4fb85a', '#66cc6a'],
    deco: ['tree', 'tree', 'dino', 'fern', 'tree', 'fern'],
    c: [
      ['Lianerne', 'Løb, når kokosnødden er væk', ['kugle', 3], ['hop', 3]],
      ['Træstammerne', 'Undvig det, der ruller', ['rul', 4], ['pind', 4]],
      ['Bistadet', 'Bierne flyver på tværs', ['kryds', 3], ['bom', 2]],
      ['Trætoppene', 'Højt oppe i løvet', ['trap', 4], ['flyt', 3]],
      ['Vandfaldet', 'Hele vejen ned', ['trap', 3], ['rutsj'], ['hop', 3]],
      ['Dinoreden', 'Pas på æggene', ['lift', 2, 4], ['hop', 4]],
      ['Den gyngende bro', 'Den drejer sig', ['bro', true, 0.5], ['kugle', 2]],
      ['Dinosaurstien', 'Den længste vej i junglen', ['rul', 4], ['kryds', 2], ['pind', 4]],
      ['Kæmpetræet', 'Rundt om stammen til toppen', ['spiral', 10, 1.5, 1], ['linje', 2, 0.5, 2]],
      ['Abebroen', 'Tynde grene og svingende nødder', ['linje', 4, 0.45, 2.2], ['kugle', 4]],
      ['Bisværmen', 'De er vrede i dag', ['kryds', 5, 2.6, 4.5], ['spring', 4, 3.3, 1.05, 1.3, 0.4]],
      ['T-rex-flugten', 'Se dig ikke tilbage', ['rul', 6], ['smulder', 6, 2.4, 1, 0.3], ['glid', 3, 3.2, 2, 2.5]],
    ],
  },
  {
    n: 'Spøgelsesbyen',
    t: 'Søde spøgelser og gule græskar',
    g: 1,
    up: -7,
    mob: 'ghost',
    pal: ['#8a6fd8', '#ff8a1f', '#5a4a9e', '#7ed957', '#b05cff', '#6b5bb8', '#ffb347'],
    bg: '#4a2f8c',
    sky: [
      'Spøgelsesbyen',
      [0.06, 0.04, 0.2],
      [0.24, 0.14, 0.44],
      [0.86, 0.46, 0.3],
      '#4a3478',
      '#a99ad6',
      1,
      1,
    ],
    floor: ['#3a2c5e', '#46366e'],
    deco: ['pumpkin', 'tower', 'bat', 'deadtree', 'spook', 'pumpkin', 'bat'],
    c: [
      ['De forsvindende sten', 'Nu er de her, nu er de væk', ['blink', 6]],
      ['Spøgelserne', 'De vil bare lege', ['kryds', 3], ['hop', 3]],
      ['Græskarmarken', 'Fra græskar til græskar', ['hop', 5], ['pude', 2]],
      ['Det hemmelige tårn', 'Vinden bærer dig op', ['trap', 4], ['vind']],
      ['Kirkeuret', 'Viserne drejer rundt', ['snur', 2, 1.1], ['bro', false, 0.5]],
      ['Flagermusene', 'Dyb indånding, og afsted', ['kryds', 2], ['kugle', 2], ['bom', 2]],
      ['Det knirkende gulv', 'Bliv ikke stående', ['flise', '111 010 110 011 010 101'], ['blink', 4]],
      ['Spøgelsesslottet', 'Er du modig nok?', ['lift', 2, 4], ['laser', 3], ['kryds', 2]],
      ['Midnat', 'Husk, hvor stenene var', ['glimt', 7, 2.8, 1.9], ['kryds', 2, 2.6, 4.6]],
      ['De løse gravsten', 'De bærer dig kun et øjeblik', ['smulder', 7, 2.4, 0.95, 0.3], ['laser', 4]],
      ['Heksens ur', 'Fire visere på én gang', ['snur', 4, 1], ['glid', 3, 3.2, 2, 2.6], ['snur', 3, -1.2]],
      ['Mareridtet', 'Den sværeste bane af dem alle', ['glimt', 5, 3, 1.8], ['kryds', 4, 2.4, 4.4], ['linje', 3, 0.45, 2.3], ['spring', 4, 3.5, 0.95, 1.2, 0.3]],
    ],
  },
];

WORLDS.forEach((L, w) => {
  L.st = [];
  currentCreature = L.mob;
  palette = L.pal;
  Object.assign(cursor, { x: -900 + w * 450, y: 0, z: 2200, h: 0 });
  SKIES.push(L.sky);
  const padL = (f, u, turn) => {
    const n = L.st.length;
    const c = L.pal[n % 7];
    const o = addPlatform({ f, u, w: 5, d: 5, t: 1.1, c: '#ffffff', map: dots('#ffffff', c, 1.25), side: c });
    const p = toWorld(f, 0, u);
    if (n) {
      L.st[n - 1].goal = o;
    }
    Object.assign(cursor, { x: p.x, y: p.y, z: p.z, h: cursor.h + turn });
    currentGroup = WORLD_GROUP + w * 20 + n;
    const pole = makeMesh(new three.CylinderGeometry(0.07, 0.07, 3, 10), material('#ffffff'));
    pole.position.copy(toWorld(2.1, -2.1, 1.5));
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
    flag.position.copy(toWorld(2.1, -2.1, 2.1));
    flag.rotation.y = cursor.h;
    scene.add(pole, flag);
    currentCourse = {
      x: p.x,
      y: p.y,
      z: p.z,
      h: cursor.h,
      flag,
      c,
      o,
      name: L.c[n][0],
      tip: L.c[n][1],
      way: [],
    };
    L.st.push(currentCourse);
  };
  currentGroup = WORLD_GROUP + w * 20;
  padL(0, 0, 0);
  L.c.forEach(([, , ...m], q) => {
    variation = q * 2;
    extraSpeed = q >= EASY_COURSES ? 0.12 + (q - EASY_COURSES) * 0.04 : 0;
    frontEdge = 2.5;
    currentHeight = 0;
    for (const [k, ...a] of m) {
      MODULES[k](...a);
    }
    if (q < L.c.length - 1) {
      padL(frontEdge + 1.7 + 2.5, currentHeight, q % 2 ? TURN_LEFT : TURN_RIGHT);
    } else {
      const g = frontEdge + 1.7 + 5;
      const o = addPlatform({
        f: g,
        u: currentHeight,
        r: 5,
        t: 1.2,
        map: dots(L.pal[2], '#ffffff', 1.8),
        side: L.pal[2],
      });
      currentCourse.goal = o;
      const cp = shared.cup.clone();
      cp.position.copy(toWorld(g + 1.4, 0, currentHeight + 0.1));
      scene.add(cp);
      addWaypoint(g - 2, 0);
    }
  });
  const own = solids.filter((o) => o.stg >= WORLD_GROUP + w * 20 && o.stg < WORLD_GROUP + w * 20 + 20);
  L.st.forEach((q, i) => {
    currentGroup = WORLD_GROUP + w * 20 + i;
    for (let n = 0, k = 0; k < 60 && n < 10; k++) {
      const p = new three.Vector3(
        q.x + (seededRandom() - 0.5) * 110,
        q.y,
        q.z + (seededRandom() - 0.5) * 110,
      );
      const kind = L.deco[Math.floor(seededRandom() * L.deco.length)];
      const B0 = ticks.length;
      const g = sceneryBuilders[kind]();
      const d = g.userData.d || 15;
      if (!own.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > d + (o.r || Math.max(o.w, o.d) / 2))) {
        ticks.length = B0;
        continue;
      }
      p.y += g.userData.low ? -20 : seededRandom() * 24 - 9;
      g.position.copy(p);
      scene.add(g);
      n++;
    }
  });
});

currentGroup = -1;
extraSpeed = 0;

palette = RAINBOW;
