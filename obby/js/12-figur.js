/*
  Figuren, man spiller: krop, ansigt, hatte, briller, rygting, mønstre og kæledyr. Her er også konfettien.
*/

// Selve figuren.
const hero = new three.Group();
const body = new three.Group();

hero.add(body);

scene.add(hero);

const skinMaterial = new three.MeshLambertMaterial({ color: COLORS.pink });
const darkMaterial = material('#2b1a5a');

// Laver en 3D-figur og sætter den fast på noget andet.
const addMeshTo = (g, m, x, y, z, p = body) => {
  const o = makeMesh(g, m, true, false);
  o.position.set(x, y, z);
  p.add(o);
  return o;
};

addMeshTo(new three.CapsuleGeometry(0.44, 0.5, 10, 24), skinMaterial, 0, 0.84, 0);

const belly = addMeshTo(new three.SphereGeometry(0.34, 20, 16), material('#fff4e2'), 0, 0.62, -0.16);

belly.scale.set(1, 1.05, 0.95);

for (const s of [-1, 1]) {
  const e = addMeshTo(new three.SphereGeometry(0.145, 16, 14), material('#ffffff'), s * 0.17, 1.12, -0.36);
  e.scale.y = 1.25;
  addMeshTo(new three.SphereGeometry(0.082, 12, 10), darkMaterial, s * 0.165, 1.12, -0.475);
  addMeshTo(new three.SphereGeometry(0.028, 8, 6), material('#ffffff'), s * 0.165 + 0.03, 1.17, -0.545);
  const c = addMeshTo(new three.SphereGeometry(0.07, 10, 8), material('#ff8fae'), s * 0.31, 0.95, -0.33);
  c.scale.y = 0.6;
}

const faceGroup = new three.Group();
const glassesGroup = new three.Group();
const backGroup = new three.Group();

body.add(faceGroup, glassesGroup, backGroup);

const shoeMaterial = new three.MeshLambertMaterial({ color: '#2b1a5a' });

const makeLimb = (x, y, g, m) => {
  const p = new three.Group();
  p.position.set(x, y, 0);
  body.add(p);
  addMeshTo(g, m, 0, -0.14, 0, p);
  return p;
};
const armGeometry = new three.CapsuleGeometry(0.1, 0.2, 6, 10);
const footGeometry = new three.SphereGeometry(0.17, 14, 10);

const arms = [-1, 1].map((s) => {
  const a = makeLimb(s * 0.47, 0.88, armGeometry, skinMaterial);
  a.rotation.z = s * 0.35;
  return a;
});
const feet = [-1, 1].map((s) => makeLimb(s * 0.2, 0.26, footGeometry, shoeMaterial));
const hatGroup = new three.Group();

hatGroup.position.y = 1.5;

body.add(hatGroup);

let propeller = null;

const HATS = [
  'Kasket',
  'Krone',
  'Kaninører',
  'Propel',
  'Kattører',
  'Enhjørning',
  'Troldmand',
  'Cowboy',
  'Sløjfe',
  'Blomster',
  'Høretelefoner',
  'Festhat',
  'Nissehue',
  'Ingen',
  'Glorie',
  'Krystalkrone',
  'Dragehorn',
];

const skinPlain = new three.MeshLambertMaterial();
const hatStripe = stripes('#ffffff', COLORS.pink, 1);

hatStripe.repeat.set(3, 2);

const FACES = ['Smil', 'Grin', 'Overrasket', 'Rækker tunge', 'Overskæg', 'Kattemund'];
const GLASSES = ['Ingen', 'Solbriller', 'Runde', 'Hjerter', 'Stjerner', 'Superhelt'];

const BACK_ITEMS = [
  'Ingen',
  'Kappe',
  'Rygsæk',
  'Sommerfugl',
  'Ballon',
  'Regnbuehale',
  'Skjold',
  'Englevinger',
  'Dragevinger',
  'Jetpack',
];
const PETS = ['Intet', 'Stjerneven', 'Skyven', 'Drageunge'];

const PATTERNS = [
  'Ensfarvet',
  'Prikker',
  'Striber',
  'Regnbue',
  'Stjerner',
  'Hjerter',
  'Zebra',
  'Galakse',
  'Guld',
];

const heartShape = (k) => {
  const h = new three.Shape();
  h.moveTo(0, -0.17 * k);
  h.bezierCurveTo(-0.3 * k, 0.02 * k, -0.16 * k, 0.24 * k, 0, 0.1 * k);
  h.bezierCurveTo(0.16 * k, 0.24 * k, 0.3 * k, 0.02 * k, 0, -0.17 * k);
  return h;
};

// Tegner munden.
function setFace(i) {
  faceGroup.clear();
  const a = (g, m, x, y, z) => addMeshTo(g, m, x, y, z, faceGroup);
  const arc = (x, y, r) => {
    a(new three.TorusGeometry(r, 0.022, 8, 14, Math.PI), darkMaterial, x, y, -0.435).rotation.z = Math.PI;
  };
  if (i === 0 || i === 3 || i === 4) {
    arc(0, 0.96, 0.085);
  }
  if (i === 1) {
    const m = a(
      new three.CircleGeometry(0.13, 20, Math.PI, Math.PI),
      new three.MeshBasicMaterial({ color: '#7a1f4a' }),
      0,
      0.98,
      -0.455,
    );
    m.rotation.y = Math.PI;
    const t = a(new three.BoxGeometry(0.2, 0.04, 0.02), material('#ffffff'), 0, 0.96, -0.46);
  }
  if (i === 2) {
    const m = a(new three.SphereGeometry(0.075, 14, 12), material('#7a1f4a'), 0, 0.93, -0.42);
    m.scale.set(1, 1.25, 0.5);
  }
  if (i === 3) {
    const t = a(new three.CapsuleGeometry(0.045, 0.05, 6, 10), material('#ff5a7a'), 0.03, 0.85, -0.45);
    t.scale.z = 0.6;
  }
  if (i === 4) {
    for (const s of [-1, 1]) {
      const m = a(
        new three.CapsuleGeometry(0.045, 0.13, 6, 10),
        material('#6b3f1d'),
        s * 0.095,
        0.985,
        -0.45,
      );
      m.rotation.z = Math.PI / 2 + s * 0.35;
    }
  }
  if (i === 5) {
    arc(-0.06, 0.95, 0.06);
    arc(0.06, 0.95, 0.06);
    a(new three.SphereGeometry(0.04, 10, 8), material('#ff5a9a'), 0, 0.99, -0.45);
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) {
        const w = a(
          new three.CylinderGeometry(0.01, 0.01, 0.26, 5),
          darkMaterial,
          s * 0.4,
          0.95 + k * 0.035,
          -0.34,
        );
        w.rotation.z = Math.PI / 2 + s * k * 0.18;
        w.rotation.y = s * -0.5;
      }
    }
  }
}

// Tager briller på.
function setGlasses(i) {
  glassesGroup.clear();
  const a = (g, m, x, y, z = -0.58) => addMeshTo(g, m, x, y, z, glassesGroup);
  if (!i) {
    return;
  }
  const c = [0, '#1d1740', COLORS.red, '#ff3d8a', '#ffc928', '#2b6bff'][i];
  if (i === 5) {
    const m = a(
      new three.SphereGeometry(0.47, 28, 14, 0, Math.PI * 2, 1.15, 0.72),
      new three.MeshLambertMaterial({ color: c, side: three.DoubleSide }),
      0,
      1.1,
      0,
    );
    m.scale.y = 0.8;
    for (const s of [-1, 1]) {
      const e = a(new three.SphereGeometry(0.13, 16, 12), material('#ffffff'), s * 0.17, 1.12, -0.41);
      e.scale.y = 1.1;
      a(new three.SphereGeometry(0.075, 12, 10), darkMaterial, s * 0.165, 1.12, -0.52);
    }
    return;
  }
  a(new three.BoxGeometry(0.12, 0.035, 0.03), material(c), 0, 1.14);
  for (const s of [-1, 1]) {
    const arm = a(new three.BoxGeometry(0.03, 0.035, 0.5), material(c), s * 0.39, 1.14, -0.32);
    arm.rotation.y = s * 0.22;
    if (i === 1) {
      const g = a(new three.CapsuleGeometry(0.12, 0.08, 6, 16), material(c), s * 0.18, 1.11);
      g.rotation.z = Math.PI / 2;
      g.scale.z = 0.25;
      const q = a(
        new three.BoxGeometry(0.03, 0.12, 0.01),
        material('#8f9cff'),
        s * 0.18 + 0.05,
        1.13,
        -0.612,
      );
      q.rotation.z = -0.5;
    }
    if (i === 2) {
      a(new three.TorusGeometry(0.16, 0.028, 10, 26), material(c), s * 0.18, 1.12);
    }
    if (i === 3 || i === 4) {
      const sh = i === 3 ? heartShape(1.05) : null;
      const g = sh ? new three.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }) : starGeometry;
      const m = a(g, material(c), s * 0.19, 1.12, i === 3 ? -0.6 : -0.58);
      if (i === 4) {
        m.scale.set(0.34, 0.34, 0.2);
      }
    }
  }
}

// Sætter noget på ryggen.
function setBackItem(i) {
  backGroup.clear();
  jetpackFlame = null;
  const a = (g, m, x, y, z) => addMeshTo(g, m, x, y, z, backGroup);
  const S = (r) => new three.SphereGeometry(r, 18, 14);
  if (i === 1) {
    const m = a(
      new three.CylinderGeometry(0.47, 0.78, 1, 20, 1, true, -1.15, 2.3),
      new three.MeshLambertMaterial({ color: '#e5283a', side: three.DoubleSide }),
      0,
      0.68,
      0.02,
    );
    a(new three.TorusGeometry(0.43, 0.05, 8, 28), material('#ffd23f'), 0, 1.02 - 0.12, 0).rotation.x =
      Math.PI / 2;
  }
  if (i === 2) {
    a(boxGeometry(0.62, 0.66, 0.36), material(COLORS.teal), 0, 0.82, 0.52);
    a(boxGeometry(0.42, 0.3, 0.22), material(COLORS.yellow), 0, 0.7, 0.72);
    for (const s of [-1, 1]) {
      const t = a(new three.TorusGeometry(0.24, 0.04, 8, 20), material(COLORS.teal), s * 0.25, 0.86, -0.02);
      t.rotation.y = Math.PI / 2;
      t.scale.set(1.75, 1, 1);
    }
  }
  if (i === 3) {
    for (const s of [-1, 1]) {
      for (const [x, y, r, c] of [
        [0.52, 1.18, 0.4, COLORS.violet],
        [0.42, 0.6, 0.28, COLORS.pink],
        [0.56, 1.22, 0.2, COLORS.yellow],
        [0.45, 0.6, 0.13, '#ffffff'],
      ]) {
        const w = a(S(r), material(c), s * x, y, 0.46 + (r < 0.25 ? 0.05 : 0));
        w.scale.z = r < 0.25 ? 0.3 : 0.18;
        w.scale.x = 1.1;
      }
    }
  }
  if (i === 4) {
    const b = a(S(0.42), material(COLORS.red), 0.55, 2.5, 0.4);
    b.scale.y = 1.15;
    a(new three.ConeGeometry(0.08, 0.12, 10), material(COLORS.red), 0.55, 1.99, 0.4);
    const l = a(new three.CylinderGeometry(0.012, 0.012, 1.15, 5), material('#ffffff'), 0.5, 1.42, 0.4);
    l.rotation.z = -0.08;
    a(S(0.1), material('#ffffff'), 0.4, 2.68, 0.72).scale.set(0.6, 1, 0.3);
  }
  if (i === 5) {
    RAINBOW.forEach((c, k) => {
      const t = a(new three.TorusGeometry(0.62 - k * 0.05, 0.032, 8, 22, 2.3), material(c), 0, 0.35, 0.95);
      t.rotation.y = -Math.PI / 2;
      t.rotation.order = 'YXZ';
      t.rotation.z = 0.8;
    });
  }
  if (i === 7) {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const f = a(
          S(0.2),
          material(k % 2 ? '#ffffff' : '#eaf1ff'),
          s * (0.36 + k * 0.13),
          1.02 + k * 0.12 - (k > 3 ? (k - 3) * 0.07 : 0),
          0.5,
        );
        f.scale.set(1.15, 2.1 - k * 0.12, 0.35);
        f.rotation.z = s * (0.25 + k * 0.1);
      }
    }
  }
  if (i === 8) {
    for (const s of [-1, 1]) {
      const w = new three.Shape();
      w.moveTo(0, 0);
      w.lineTo(0.42, 0.62);
      w.lineTo(1.15, 0.72);
      w.quadraticCurveTo(1.02, 0.42, 1.1, 0.12);
      w.quadraticCurveTo(0.86, 0.2, 0.74, -0.12);
      w.quadraticCurveTo(0.54, 0.06, 0.36, -0.22);
      w.quadraticCurveTo(0.2, -0.1, 0, -0.25);
      const g = new three.ExtrudeGeometry(w, { depth: 0.05, bevelEnabled: false });
      const m = a(g, material('#8a35ff'), s * 0.16, 0.95, 0.46);
      m.scale.x = s;
      m.material = new three.MeshLambertMaterial({ color: '#8a35ff', side: three.DoubleSide });
      m.rotation.y = -s * 0.3;
      const b = a(new three.CylinderGeometry(0.03, 0.045, 0.8, 8), material('#3a2a70'), s * 0.36, 1.27, 0.5);
      b.rotation.z = -s * 0.6;
    }
  }
  if (i === 9) {
    for (const s of [-1, 1]) {
      a(new three.CapsuleGeometry(0.17, 0.42, 8, 16), material('#ff5a5f'), s * 0.21, 0.85, 0.56);
      a(new three.ConeGeometry(0.17, 0.22, 16), material('#ffffff'), s * 0.21, 1.32, 0.56);
      a(new three.CylinderGeometry(0.1, 0.16, 0.14, 14), material('#3a2a70'), s * 0.21, 0.42, 0.56);
    }
    a(boxGeometry(0.3, 0.3, 0.24), material('#ffd23f'), 0, 0.88, 0.52);
    jetpackFlame = new three.Group();
    backGroup.add(jetpackFlame);
    for (const s of [-1, 1]) {
      const f = addMeshTo(
        new three.ConeGeometry(0.12, 0.5, 12),
        new three.MeshBasicMaterial({ color: '#ffb400' }),
        s * 0.21,
        0.12,
        0.56,
        jetpackFlame,
      );
      f.rotation.x = Math.PI;
    }
  }
  if (i === 6) {
    const d = a(new three.CylinderGeometry(0.46, 0.46, 0.1, 30), material(COLORS.blue), 0, 0.82, 0.5);
    d.rotation.x = Math.PI / 2;
    const e = a(new three.TorusGeometry(0.46, 0.05, 10, 30), material('#ffd23f'), 0, 0.82, 0.5);
    const q = a(starGeometry, starMaterial, 0, 0.82, 0.58);
    q.scale.setScalar(0.5);
  }
}

let jetpackFlame = null;
const petGroup = new three.Group();

scene.add(petGroup);

let currentPet = 0;

// Skifter kæledyr.
function setPet(i) {
  petGroup.clear();
  currentPet = i;
  if (!i) {
    return;
  }
  const S = (r) => new three.SphereGeometry(r, 18, 14);
  const a = (g, m, x, y, z) => addMeshTo(g, m, x, y, z, petGroup);
  const eyes = (y, z, d = 0.1) => {
    for (const s of [-1, 1]) {
      a(S(0.055), darkMaterial, s * d, y, z);
      a(S(0.018), material('#ffffff'), s * d + 0.015, y + 0.02, z - 0.045);
    }
  };
  if (i === 1) {
    const m = a(
      starGeometry,
      new three.MeshLambertMaterial({ color: '#ffd23f', emissive: '#ff9d00', emissiveIntensity: 0.5 }),
      0,
      0,
      0,
    );
    m.scale.set(0.75, 0.75, 1.1);
    eyes(0.04, -0.17);
    a(S(0.03), material('#ff6fb5'), 0, -0.06, -0.17);
  }
  if (i === 2) {
    for (const [x, y, z, r] of [
      [0, 0.02, 0, 0.27],
      [-0.25, -0.04, 0, 0.19],
      [0.25, -0.04, 0, 0.19],
      [0.08, 0.18, 0.04, 0.18],
    ]) {
      a(S(r), material('#ffffff'), x, y, z);
    }
    eyes(0.03, -0.25);
    for (const s of [-1, 1]) {
      a(S(0.04), material('#ff9fc4'), s * 0.17, -0.04, -0.21);
    }
  }
  if (i === 3) {
    const c = material('#38d67a');
    a(S(0.24), c, 0, -0.05, 0.06).scale.set(1, 1, 1.2);
    a(S(0.2), c, 0, 0.22, -0.14);
    a(S(0.1), material('#8ff0b4'), 0, 0.17, -0.3);
    eyes(0.28, -0.3, 0.09);
    for (const s of [-1, 1]) {
      const h = a(new three.ConeGeometry(0.035, 0.13, 8), material('#ffd23f'), s * 0.09, 0.44, -0.1);
      const w = a(S(0.2), material('#ff9222'), s * 0.33, 0.1, 0.08);
      w.scale.set(1, 0.55, 0.18);
      w.rotation.z = s * 0.5;
      w.name = 'pw' + s;
    }
    const t = a(new three.ConeGeometry(0.1, 0.42, 10), c, 0, -0.06, 0.45);
    t.rotation.x = Math.PI / 2;
  }
}

// Lader kæledyret svæve efter figuren.
function movePet(dt, front) {
  petGroup.visible = !!currentPet && !multiplayer;
  if (!petGroup.visible) {
    return;
  }
  const f = player.face + (front ? 0 : 0);
  const rx = Math.cos(f);
  const rz = -Math.sin(f);
  const bx = Math.sin(f);
  const bz = Math.cos(f);
  const sd = front ? -1.05 : 0.95;
  const b = front ? -0.1 : 0.75;
  tmpVector.set(
    player.x + rx * sd + bx * b,
    player.y + (front ? 1.35 : 1.55) + Math.sin(gameTime * 2.6) * 0.12,
    player.z + rz * sd + bz * b,
  );
  if (petGroup.position.distanceTo(tmpVector) > 9) {
    petGroup.position.copy(tmpVector);
  } else {
    petGroup.position.lerp(tmpVector, Math.min(1, dt * 6));
  }
  petGroup.rotation.y += normalizeAngle(player.face - petGroup.rotation.y) * Math.min(1, dt * 8);
  for (const s of [-1, 1]) {
    const w = petGroup.getObjectByName('pw' + s);
    if (w) {
      w.rotation.z = s * (0.4 + Math.sin(gameTime * 16) * 0.5);
    }
  }
}

let skinTexture = null;

// Maler figuren i en farve og et mønster.
function paintSkin(i, c) {
  const l = new three.Color(c).getHSL({}).l > 0.75;
  const b = l ? '#ff9fd0' : '#ffffff';
  skinTexture?.dispose();
  skinTexture = makeTexture((g) => {
    g.fillStyle = c;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = g.strokeStyle = b;
    if (i === 1) {
      for (const [x, y] of [
        [32, 32],
        [96, 96],
      ]) {
        g.beginPath();
        g.arc(x, y, 15, 0, 7);
        g.fill();
      }
    }
    if (i === 2) {
      g.fillRect(0, 0, 128, 56);
    }
    if (i === 3) {
      RAINBOW.forEach((k, n) => {
        g.fillStyle = k;
        g.fillRect(0, (n * 128) / 7, 128, 19);
      });
    }
    if (i === 4) {
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        const r = k % 2 ? 17 : 40;
        g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
      }
      g.fill();
    }
    if (i === 5) {
      g.beginPath();
      g.moveTo(64, 102);
      g.bezierCurveTo(-6, 56, 30, 8, 64, 44);
      g.bezierCurveTo(98, 8, 134, 56, 64, 102);
      g.fill();
    }
    if (i === 7) {
      g.fillStyle = '#24105c';
      g.fillRect(0, 0, 128, 128);
      for (let k = 0; k < 5; k++) {
        const x = [20, 90, 50, 110, 30][k];
        const y = [30, 20, 75, 95, 110][k];
        const q = g.createRadialGradient(x, y, 2, x, y, 34);
        q.addColorStop(0, ['#ff5fd2', '#19c9d8', '#8a5cff', '#ff5fd2', '#19c9d8'][k]);
        q.addColorStop(1, '#24105c00');
        g.fillStyle = q;
        g.fillRect(0, 0, 128, 128);
      }
      g.fillStyle = '#ffffff';
      for (let k = 0; k < 34; k++) {
        g.beginPath();
        g.arc((k * 47) % 128, (k * 83) % 128, k % 5 ? 1.3 : 2.8, 0, 7);
        g.fill();
      }
    }
    if (i === 8) {
      const q = g.createLinearGradient(0, 0, 128, 128);
      [
        ['#ffe98a', 0],
        ['#ffb800', 0.3],
        ['#fff6c8', 0.5],
        ['#f29a00', 0.72],
        ['#ffd94d', 1],
      ].forEach(([c, o]) => q.addColorStop(o, c));
      g.fillStyle = q;
      g.fillRect(0, 0, 128, 128);
    }
    if (i === 6) {
      g.strokeStyle = l ? '#2b1a5a' : '#2b1a5a';
      g.lineWidth = 20;
      for (const y of [0, 64, 128]) {
        g.beginPath();
        g.moveTo(-4, y);
        g.bezierCurveTo(32, y + 26, 96, y - 26, 132, y);
        g.stroke();
      }
    }
  }, 1);
  skinTexture.repeat.set(
    ...[
      [1, 1],
      [5, 4],
      [1, 6],
      [1, 1.02],
      [7, 4],
      [7, 4],
      [4, 3],
      [2, 2],
      [1, 1],
    ][i],
  );
  skinMaterial.color.set('#ffffff');
  skinMaterial.map = skinTexture;
  skinMaterial.needsUpdate = true;
  skinPlain.color.set(c);
}

// Skifter hat.
function setHat(i) {
  hatGroup.clear();
  propeller = null;
  const a = (g, m, x, y, z) => addMeshTo(g, m, x, y, z, hatGroup);
  if (i === 0) {
    const d = a(new three.SphereGeometry(0.42, 20, 12, 0, 6.3, 0, 1.6), material(COLORS.blue), 0, -0.1, 0);
    d.scale.y = 0.8;
    const b = a(new three.CylinderGeometry(0.3, 0.3, 0.06, 20), material(COLORS.yellow), 0, -0.08, -0.36);
    b.scale.x = 1.1;
  }
  if (i === 1) {
    const g = material('#ffc928');
    a(new three.CylinderGeometry(0.33, 0.3, 0.2, 20), g, 0, 0.02, 0);
    for (let k = 0; k < 6; k++) {
      const q = (k * Math.PI) / 3;
      a(new three.ConeGeometry(0.1, 0.26, 8), g, Math.cos(q) * 0.25, 0.22, Math.sin(q) * 0.25);
      a(
        new three.SphereGeometry(0.05, 8, 6),
        material(RAINBOW[k]),
        Math.cos(q) * 0.25,
        0.37,
        Math.sin(q) * 0.25,
      );
    }
  }
  if (i === 2) {
    for (const s of [-1, 1]) {
      const e = a(new three.CapsuleGeometry(0.12, 0.5, 6, 12), material('#ffffff'), s * 0.2, 0.26, 0);
      e.rotation.z = -s * 0.2;
      const n = a(new three.CapsuleGeometry(0.065, 0.4, 6, 10), material('#ff9fd0'), s * 0.2, 0.26, -0.075);
      n.rotation.z = -s * 0.2;
    }
  }
  const G = (r1, r2, h) => new three.CylinderGeometry(r1, r2, h, 22);
  const S = (r) => new three.SphereGeometry(r, 14, 10);
  if (i === 4) {
    for (const s of [-1, 1]) {
      const e = a(new three.ConeGeometry(0.17, 0.36, 14), skinPlain, s * 0.25, 0.05, 0);
      e.rotation.z = -s * 0.35;
      const n = a(new three.ConeGeometry(0.1, 0.24, 12), material('#ffc2dc'), s * 0.25, 0.03, -0.08);
      n.rotation.z = -s * 0.35;
    }
  }
  if (i === 5) {
    const h = a(new three.ConeGeometry(0.12, 0.65, 16), material('#ffd23f'), 0, 0.25, -0.12);
    h.rotation.x = -0.25;
    for (let k = 0; k < 3; k++) {
      const q = a(
        new three.TorusGeometry(0.105 - k * 0.028, 0.02, 6, 16),
        material('#ffffff'),
        0,
        0.08 + k * 0.16,
        -0.08 - k * 0.04,
      );
      q.rotation.x = Math.PI / 2 - 0.25;
    }
    for (let k = 0; k < 6; k++) {
      a(S(0.14), material(RAINBOW[k]), 0, 0.02 - k * 0.13, 0.14 + Math.sin((k / 5) * 2.2) * 0.3);
    }
  }
  if (i === 6) {
    a(G(0.55, 0.55, 0.05), material(COLORS.violet), 0, -0.05, 0);
    const h = a(new three.ConeGeometry(0.36, 0.85, 22), material(COLORS.violet), 0, 0.38, 0);
    h.rotation.x = 0.12;
    for (const [x, y, z] of [
      [0.12, 0.25, -0.29],
      [-0.13, 0.4, -0.22],
      [0.02, 0.6, -0.13],
    ]) {
      const q = a(starGeometry, starMaterial, x, y, z);
      q.scale.setScalar(0.15);
    }
  }
  if (i === 7) {
    const b = a(G(0.66, 0.6, 0.06), material('#b8733a'), 0, -0.06, 0);
    b.scale.z = 0.85;
    const c = a(G(0.28, 0.36, 0.36), material('#b8733a'), 0, 0.12, 0);
    c.scale.z = 0.85;
    const r = a(G(0.37, 0.375, 0.08), material(COLORS.red), 0, -0.01, 0);
    r.scale.z = 0.86;
  }
  if (i === 8) {
    for (const s of [-1, 1]) {
      const b = a(S(0.2), material(COLORS.red), s * 0.2, 0.04, -0.1);
      b.scale.set(1.15, 0.85, 0.5);
      b.rotation.z = s * 0.35;
    }
    a(S(0.1), material('#ffffff'), 0, 0.03, -0.16);
  }
  if (i === 9) {
    for (let k = 0; k < 8; k++) {
      const q = (k * Math.PI) / 4;
      const x = Math.cos(q) * 0.36;
      const z = Math.sin(q) * 0.36;
      a(S(0.12), material(RAINBOW[k % 7]), x, -0.1, z);
      a(S(0.06), material(k % 7 === 2 ? '#ffffff' : '#ffe89a'), x * 1.27, -0.07, z * 1.27);
    }
  }
  if (i === 10) {
    const b = a(new three.TorusGeometry(0.47, 0.055, 10, 28, Math.PI), darkMaterial, 0, -0.4, 0);
    b.scale.y = 1.05;
    for (const s of [-1, 1]) {
      const c = a(G(0.17, 0.17, 0.14), material(COLORS.teal), s * 0.48, -0.4, 0);
      c.rotation.z = Math.PI / 2;
    }
  }
  if (i === 11) {
    const h = a(
      new three.ConeGeometry(0.28, 0.65, 20),
      new three.MeshLambertMaterial({ map: hatStripe }),
      0,
      0.24,
      0,
    );
    a(S(0.11), material('#ffd23f'), 0, 0.6, 0);
  }
  if (i === 12) {
    a(new three.TorusGeometry(0.34, 0.1, 10, 24), material('#ffffff'), 0, -0.08, 0).rotation.x = Math.PI / 2;
    const h = a(new three.ConeGeometry(0.34, 0.7, 20), material('#e5283a'), 0, 0.24, 0.06);
    h.rotation.x = 0.25;
    a(S(0.12), material('#ffffff'), 0, 0.58, 0.16);
  }
  const em = (c, k = 0.45) => new three.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: k });
  if (i === 14) {
    const h = a(new three.TorusGeometry(0.33, 0.055, 12, 36), em('#ffd84a', 0.7), 0, 0.32, 0);
    h.rotation.x = Math.PI / 2 - 0.12;
  }
  if (i === 15) {
    a(G(0.35, 0.32, 0.14), em('#a35cff', 0.3), 0, -0.02, 0);
    for (let k = 0; k < 7; k++) {
      const q = (k * Math.PI * 2) / 7 - Math.PI / 2;
      const h = k ? 0.3 : 0.5;
      const c = a(
        new three.ConeGeometry(0.085, h, 6),
        em(['#19c9d8', '#c04dff', '#ff5fd2'][k % 3]),
        Math.cos(q) * 0.28,
        0.05 + h / 2,
        Math.sin(q) * 0.28,
      );
      c.rotation.z = -Math.cos(q) * 0.25;
      c.rotation.x = Math.sin(q) * 0.25;
    }
  }
  if (i === 16) {
    for (const s of [-1, 1]) {
      let x = 0.24;
      let y = -0.08;
      for (let k = 0; k < 4; k++) {
        const c = a(
          G(0.105 - k * 0.026, 0.13 - k * 0.026, 0.17),
          material(k % 2 ? '#3a2a70' : '#5a3fb0'),
          s * x,
          y,
          0,
        );
        c.rotation.z = -s * (0.75 - k * 0.32);
        x += 0.1 - k * 0.02;
        y += 0.1 + k * 0.02;
      }
    }
  }
  if (i === 3) {
    const d = a(new three.SphereGeometry(0.4, 20, 12, 0, 6.3, 0, 1.6), material(COLORS.green), 0, -0.1, 0);
    d.scale.y = 0.75;
    a(new three.CylinderGeometry(0.03, 0.03, 0.25, 8), material('#ffffff'), 0, 0.3, 0);
    propeller = new three.Group();
    propeller.position.y = 0.43;
    hatGroup.add(propeller);
    for (const s of [-1, 1]) {
      addMeshTo(
        new three.BoxGeometry(0.42, 0.03, 0.12),
        material(s > 0 ? COLORS.red : COLORS.yellow),
        s * 0.22,
        0,
        0,
        propeller,
      );
    }
  }
}

// Den lille skygge under figuren.
const heroShadow = new three.Mesh(
  new three.CircleGeometry(0.48, 24),
  new three.MeshBasicMaterial({ color: '#2b1a5a', transparent: true, opacity: 0.35, depthWrite: false }),
);

heroShadow.rotation.x = -Math.PI / 2;

scene.add(heroShadow);

// Vingerne, man får, når man kan flyve.
const wings = [-1, 1].map((s) => {
  const w = new three.Group();
  w.position.set(s * 0.2, 1, 0.38);
  for (const [x, y, r] of [
    [0.28, 0.1, 0.24],
    [0.55, 0.24, 0.2],
    [0.5, -0.02, 0.15],
  ]) {
    const f = addMeshTo(new three.SphereGeometry(r, 14, 10), material('#ffffff'), s * x, y, 0.05, w);
    f.scale.z = 0.35;
  }
  w.visible = false;
  body.add(w);
  return w;
});

// Boblen, der beskytter.
const shieldBubble = new three.Mesh(
  new three.SphereGeometry(1.15, 28, 20),
  new three.MeshLambertMaterial({
    color: '#7fe3ff',
    emissive: '#3fb8ff',
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  }),
);

shieldBubble.position.y = 0.85;

shieldBubble.visible = false;

hero.add(shieldBubble);

const CONFETTI_COUNT = 490;

// Konfetti.
const confettiMesh = new three.InstancedMesh(
  new three.BoxGeometry(0.16, 0.16, 0.03),
  new three.MeshBasicMaterial(),
  CONFETTI_COUNT,
);

const confettiPieces = [...Array(CONFETTI_COUNT)].map(() => ({
  l: 0,
  p: new three.Vector3(),
  v: new three.Vector3(),
}));
let nextPiece = 0;

confettiMesh.frustumCulled = false;

scene.add(confettiMesh);

{
  const c = new three.Color();
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    confettiMesh.setColorAt(i, c.set(RAINBOW[i % 7]));
  }
}

// Kaster konfetti ud fra et sted.
function throwConfetti(x, y, z, count, power = 6) {
  for (let i = 0; i < count; i++) {
    const piece = confettiPieces[(nextPiece = (nextPiece + 1) % CONFETTI_COUNT)];
    piece.l = 1.3;
    piece.g = 11;
    piece.p.set(x, y, z);
    piece.v.set(
      (Math.random() - 0.5) * power * 1.4,
      Math.random() * power + 2,
      (Math.random() - 0.5) * power * 1.4,
    );
  }
}
