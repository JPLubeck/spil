/*
  Legepladsen, der åbner, når man har nået pokalen.
*/

currentGroup = PARK_GROUP;

const PARK_FORWARD = 168.6;
const PARK_HEIGHT = 3;
const parkStart = toWorld(PARK_FORWARD - 14, 0, PARK_HEIGHT);
const parkCenter = toWorld(PARK_FORWARD, 0, PARK_HEIGHT);

// Startstedet på legepladsen.
const PARK = { x: parkStart.x, y: parkStart.y, z: parkStart.z, h: cursor.h, name: 'Legepladsen', free: true };
const powerPads = [];
const flyingRings = [];

// Et skilt med tekst.
const makeSign = (text, c) => {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 144;
  const t = new three.CanvasTexture(cv);
  t.colorSpace = three.SRGBColorSpace;
  const d = () => {
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 512, 144);
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(6, 6, 500, 132, 50);
    g.fill();
    g.fillStyle = '#fff';
    g.font = '700 84px Fredoka,"Trebuchet MS",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 78);
    t.needsUpdate = true;
  };
  d();
  document.fonts?.load?.('700 84px Fredoka').then(d, () => {});
  const m = new three.Sprite(new three.SpriteMaterial({ map: t }));
  m.scale.set(3.4, 0.96, 1);
  return m;
};

{
  const at = (f, s, u = 0) => ({ f: PARK_FORWARD + f, s, u: PARK_HEIGHT + u });
  const V = (f, s, u = 0) => toWorld(PARK_FORWARD + f, s, PARK_HEIGHT + u);
  addPlatform({ ...at(0, 0), r: 22, t: 1.4, c: '#5fe08d', side: '#38b86a' });
  const rock = makeMesh(new three.ConeGeometry(21, 20, 36), material('#c48be8'), false);
  rock.rotation.x = Math.PI;
  rock.position.copy(V(0, 0, -11.3));
  scene.add(rock);
  RAINBOW.forEach((c, i) => {
    const m = makeMesh(new three.RingGeometry(17.2 + i * 0.5, 17.72 + i * 0.5, 80), material(c), false);
    m.rotation.x = -Math.PI / 2;
    m.position.copy(V(0, 0, 0.03));
    scene.add(m);
  });
  // Portene, der giver kræfter: gå igennem buen
  [
    ['Flyv', 'fly', '#4a78ff', -7.5],
    ['Hurtig', 'fast', '#ff4f5e', -2.5],
    ['Langsom', 'slow', '#8a4fe0', 2.5],
    ['Normal', '', '#1fae63', 7.5],
  ].forEach(([n, k, c, s]) => {
    addPlatform({ ...at(-7, s, 0.18), r: 1.5, t: 0.36, map: dots(c, '#ffffff', 0.9), side: c });
    const a = makeMesh(new three.TorusGeometry(1.75, 0.2, 12, 36, Math.PI), material(c));
    a.position.copy(V(-7, s, 1.3));
    a.rotation.y = cursor.h;
    scene.add(a);
    for (const q of [-1, 1]) {
      const l = makeMesh(new three.CylinderGeometry(0.2, 0.2, 1.4, 14), material(c));
      l.position.copy(V(-7, s + q * 1.75, 0.65));
      scene.add(l);
    }
    const g = new three.Mesh(
      new three.CircleGeometry(1.6, 32),
      new three.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: 0.28,
        side: three.DoubleSide,
        depthWrite: false,
      }),
    );
    g.position.copy(V(-7, s, 1.4));
    g.rotation.y = cursor.h;
    scene.add(g);
    const l = makeSign(n, c);
    l.position.copy(V(-7, s, 3.85));
    scene.add(l);
    const o = V(-7, s);
    powerPads.push({ n, k, c, x: o.x, y: o.y, z: o.z });
  });
  // Karrusel
  const ca = addPlatform({
    ...at(3, -9.5, 0.45),
    r: 3.6,
    t: 0.45,
    map: dots(COLORS.pink, '#ffffff', 1.6),
    side: COLORS.violet,
  });
  ca.move = (t) => {
    ca.yaw = ca.base.yaw + t * 0.9;
  };
  {
    const g = new three.Group();
    ca.m.add(g);
    const pole = makeMesh(new three.CylinderGeometry(0.22, 0.22, 4, 14), material('#ffffff'));
    pole.position.y = 2;
    const roof = makeMesh(new three.ConeGeometry(3.7, 1.5, 28), material(COLORS.yellow));
    roof.position.y = 4.6;
    g.add(pole, roof);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const b = makeMesh(new three.CylinderGeometry(0.06, 0.06, 3.7, 8), material(RAINBOW[i]));
      b.position.set(Math.cos(a) * 3, 2, Math.sin(a) * 3);
      const k = makeMesh(new three.SphereGeometry(0.2, 12, 10), material(RAINBOW[i]));
      k.position.set(Math.cos(a) * 3, 3.9, Math.sin(a) * 3);
      g.add(b, k);
    }
  }
  // Trampoliner
  [
    [1, 8.5, COLORS.teal, 17],
    [2.5, 13, COLORS.orange, 21],
    [6.3, 10.3, COLORS.pink, 25],
  ].forEach(([f, s, c, b]) =>
    addPlatform({
      ...at(f, s, 0.5),
      r: 1.6,
      t: 0.5,
      map: dots(c, '#ffffff', 1.1),
      side: shade(c, -0.1),
      bounce: b,
    }),
  );
  // Tårn, trappe og rutsjebane
  addPlatform({ ...at(13, 0, 4.8), w: 3.6, d: 3.4, t: 0.5, c: COLORS.yellow });
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const l = makeMesh(new three.CylinderGeometry(0.16, 0.16, 8, 12), material(COLORS.red));
      l.position.copy(V(13 + a * 1.45, b * 1.55, 4));
      scene.add(l);
    }
  }
  const roof = makeMesh(new three.ConeGeometry(3.1, 2, 4), material(COLORS.blue));
  roof.rotation.y = cursor.h + Math.PI / 4;
  roof.position.copy(V(13, 0, 9));
  scene.add(roof);
  for (let k = 0; k < 5; k++) {
    addPlatform({ ...at(13, 2.45 + k * 1.3, 4 - 0.8 * k), w: 1.35, d: 2.4, t: 0.4, c: RAINBOW[k] });
  }
  for (let i = 0; i < 24; i++) {
    const o = addPlatform({
      ...at(11.15 - i * 0.3, 0, 4.7 - i * 0.196),
      w: 1.9,
      d: 0.34,
      t: 0.4,
      c: COLORS.pink,
      slide: -9,
    });
    o.m.visible = false;
  }
  {
    const g = new three.Group();
    const L = Math.hypot(7.2, 4.7);
    g.position.copy(V(7.7, 0, 2.28));
    g.rotation.y = cursor.h;
    const q = new three.Group();
    q.rotation.x = -Math.atan2(4.7, 7.2) * -1;
    g.add(q);
    const b = makeMesh(new three.BoxGeometry(2, 0.16, L), material(COLORS.teal));
    q.add(b);
    for (const a of [-1, 1]) {
      const r = makeMesh(new three.CapsuleGeometry(0.15, L - 0.2, 6, 12), material(COLORS.orange));
      r.rotation.x = Math.PI / 2;
      r.position.set(a * 1.05, 0.2, 0);
      q.add(r);
    }
    scene.add(g);
  }
  // Gynger
  {
    const g = new three.Group();
    g.position.copy(V(11, -8.5));
    g.rotation.y = cursor.h;
    const bar = makeMesh(new three.CylinderGeometry(0.14, 0.14, 6, 12), material(COLORS.red));
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 4;
    g.add(bar);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        const l = makeMesh(new three.CylinderGeometry(0.12, 0.12, 4.3, 10), material(COLORS.yellow));
        l.position.set(a * 2.9, 2, b * 0.75);
        l.rotation.x = -b * 0.36;
        g.add(l);
      }
    }
    [-1.2, 1.2].forEach((x, i) => {
      const w = new three.Group();
      w.position.set(x, 4, 0);
      for (const a of [-0.4, 0.4]) {
        const r = makeMesh(new three.CylinderGeometry(0.03, 0.03, 3, 6), material('#ffffff'));
        r.position.set(a, -1.5, 0);
        w.add(r);
      }
      const s = makeMesh(new three.BoxGeometry(1, 0.12, 0.5), material([COLORS.blue, COLORS.pink][i]));
      s.position.y = -3;
      w.add(s);
      g.add(w);
      ticks.push((t) => (w.rotation.x = Math.sin(t * 1.9 + i * 1.4) * 0.6));
    });
    scene.add(g);
  }
  // Ringe og små øer, man kan flyve til
  [
    [15, -13, 8],
    [25, -20, 12],
    [33, -6, 16],
    [31, 12, 19],
    [17, 24, 16],
    [-2, 30, 12],
    [-16, 20, 9],
    [-20, 0, 11],
    [-12, -20, 9],
  ].forEach(([f, s, u], i, A) => {
    const n = A[(i + 1) % A.length];
    const m = makeMesh(
      new three.TorusGeometry(1.9, 0.22, 12, 36),
      new three.MeshLambertMaterial({
        color: RAINBOW[i % 7],
        emissive: RAINBOW[i % 7],
        emissiveIntensity: 0.25,
      }),
    );
    m.position.copy(V(f, s, u));
    m.lookAt(V(...n));
    scene.add(m);
    flyingRings.push({ m, t: 0 });
  });
  [
    [31, -15, 9],
    [34, 4, 13],
    [8, 31, 10],
    [-22, -13, 7],
  ].forEach(([f, s, u], i) => {
    const c = RAINBOW[i * 2];
    addPlatform({ ...at(f, s, u), r: 3, t: 0.8, map: dots(c, '#ffffff', 1.6), side: c });
    const k = makeMesh(new three.ConeGeometry(2.7, 3.4, 18), material('#b78bea'), false);
    k.rotation.x = Math.PI;
    k.position.copy(V(f, s, u - 2.4));
    scene.add(k);
  });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283 + 0.3;
    const p = V(21.3 * Math.cos(a), 21.3 * Math.sin(a));
    const tr = makeMesh(new three.CylinderGeometry(0.14, 0.18, 1.6, 10), material('#ffffff'));
    tr.position.copy(p).y += 0.8;
    const b = makeMesh(new three.SphereGeometry(0.8, 18, 14), material(RAINBOW[i % 7]));
    b.position.copy(p).y += 2.1;
    scene.add(tr, b);
  }
}
