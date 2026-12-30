/*
  De 10 hemmelige krystalbaner og de portaler, der gemmer sig i skyerne.
*/

const positiveAngle = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

// Giver samme "tilfældige" tal hver gang for samme n.
const fixedRandom = (n) => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5;
  return x - Math.floor(x);
};
let randomSeed = 7;
const cloudGeo = new three.SphereGeometry(1, 14, 10);

// Tilfældige tal i en fast rækkefølge, så verden ser ens ud hver gang.
const seededRandom = () => (randomSeed = (randomSeed * 16807) % 2147483647) / 2147483647;

currentGroup = -1;

palette = ['#7b5cff', '#19c9d8', '#c04dff', '#3f7bff', '#ff5fd2', '#2ee6b0', '#5a49d6'];

const makePortalRing = (c, r = 1.25) => {
  const g = new three.Group();
  const o = makeMesh(
    new three.TorusGeometry(r, 0.16, 12, 36),
    new three.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.5 }),
  );
  const d = new three.Mesh(
    new three.CircleGeometry(r, 32),
    new three.MeshBasicMaterial({
      map: swirlTexture,
      transparent: true,
      opacity: 0.85,
      side: three.DoubleSide,
      depthWrite: false,
    }),
  );
  g.add(o, d);
  ticks.push((t) => (d.rotation.z = t * 1.6));
  return g;
};

const swirlTexture = makeTexture((g) => {
  g.fillStyle = '#6a35ff';
  g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 4; k++) {
    g.strokeStyle = ['#d9b8ff', '#19c9d8', '#ffffff', '#ff5fd2'][k];
    g.lineWidth = 7;
    g.beginPath();
    for (let a = 0; a < 9; a += 0.15) {
      const r = a * 6.6;
      const q = a * 0.75 + (k * Math.PI) / 2;
      g.lineTo(64 + Math.cos(q) * r, 64 + Math.sin(q) * r);
    }
    g.stroke();
  }
}, 1);

const makeCrystal = (h, c) => {
  const m = makeMesh(
    new three.ConeGeometry(h * 0.26, h, 6),
    new three.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.35 }),
  );
  m.position.y = h / 2;
  return m;
};

// Portalerne gemmer sig i almindelige skyer lidt under banerne. Andre af skyerne er tomme
const addHidingCloud = (x, y, z, r) => {
  for (const [a, b, c, q] of [
    [0, 0, 0, 2.5],
    [1.7, -0.3, 0.4, 1.9],
    [-1.8, -0.2, -0.3, 2],
    [0.4, -0.5, 1.7, 1.8],
    [-0.3, -0.4, -1.8, 1.9],
    [0.5, 1.3, 0.2, 1.7],
    [3.1, -0.8, -0.4, 1.3],
    [-3.2, -0.7, 0.5, 1.4],
  ]) {
    const m = new three.Mesh(cloudGeo, cloudMat);
    m.scale.set(q, q * 0.86, q);
    m.position.set(x + a * Math.cos(r) + c * Math.sin(r), y + b, z - a * Math.sin(r) + c * Math.cos(r));
    scene.add(m);
  }
};

// Finder et ledigt sted under en bane, hvor en portal kan gemme sig.
const findHidingPlace = (n) => {
  const near = solids.filter((o) => o.stg >= n - 2 && o.stg <= n + 1);
  const big = (o) => o.r || Math.max(o.w, o.d) / 2;
  const c0 = near.filter(
    (o) =>
      o.stg === n &&
      !o.move &&
      !o.vanish &&
      o.blink === undefined &&
      !o.launch &&
      !o.bounce &&
      !o.slide &&
      !o.fixed &&
      !o.boost &&
      !o.belt &&
      o.m.visible &&
      (o.r ? o.r < 2.2 : o.yaw === o.hd),
  );
  const q = stages[n];
  const fz = [-Math.sin(q.h), -Math.cos(q.h)];
  const sx = [Math.cos(q.h), -Math.sin(q.h)];
  const L = [];
  for (const o of c0) {
    for (const e of [-1, 1]) {
      for (const u of [-4.5, -5.5, -3.5]) {
        for (const g of [0, 1.2]) {
          const d = (o.r || o.w / 2) + 3.5 + g * 0.4;
          const x = o.x + sx[0] * e * d - fz[0] * g;
          const z = o.z + sx[1] * e * d - fz[1] * g;
          const y = o.y + u;
          if (q.y - y > 10) {
            continue;
          }
          if (
            near.every(
              (k) =>
                k === o || Math.hypot(k.x - x, k.z - z) > big(k) + 2.6 || k.y < y - 9 || k.y - k.t > y + 7,
            ) &&
            hazards.every((h) => h.stg !== n || Math.hypot(h.m.position.x - x, h.m.position.z - z) > 4)
          ) {
            L.push({ x, y, z });
          }
        }
      }
    }
  }
  return L.length ? L[Math.floor(fixedRandom(n * 3.7) * L.length)] : null;
};

// De baner, der gemmer på en krystalbane.
const PORTAL_COURSES = [3, 6, 10, 13, 18, 23, 28, 33, 39, 46];
const usedCourses = new Set();

PORTAL_COURSES.forEach((n0, i) => {
  let n = n0;
  let q = null;
  while (n < 49 && (usedCourses.has(n) || !(q = findHidingPlace(n)))) {
    n++;
  }
  usedCourses.add(n);
  currentGroup = n;
  const g = makePortalRing('#a35cff', 1);
  Object.assign(cursor, { x: q.x, y: q.y, z: q.z, h: stages[n].h });
  addPlatform({ f: 0, u: 0, r: 1.9, t: 0.5, c: '#ffffff' });
  g.position.set(q.x, q.y + 1.2, q.z);
  g.rotation.y = stages[n].h;
  scene.add(g);
  addHidingCloud(q.x, q.y + 1.1, q.z, n);
  portals.push({ i, n, x: q.x, y: q.y, z: q.z });
});

for (let n = 2; n < 49; n++) {
  if (usedCourses.has(n) || fixedRandom(n * 9.1) < 0.42) {
    continue;
  }
  const q = findHidingPlace(n);
  if (!q) {
    continue;
  }
  currentGroup = n;
  addHidingCloud(q.x, q.y + 1.1, q.z, n);
  Object.assign(cursor, { x: q.x, y: q.y, z: q.z, h: 0 });
  addPlatform({ f: 0, u: 0, r: 1.9, t: 0.5, c: '#ffffff', bounce: 20 });
}

[
  ['Krystalhoppet', ['hop', 5], ['pude', 2]],
  ['De skjulte søjler', ['pind', 6], ['blink', 4]],
  ['Krystalrutsjen', ['trap', 4], ['rutsj']],
  ['Den syngende hule', ['klaver', 7], ['snur', 2, 1]],
  ['Lilla tivoli', ['hjul'], ['flyt', 3]],
  ['Vindhulen', ['vind'], ['hop', 4]],
  ['Lysstrålerne', ['laser', 3], ['bom', 3]],
  ['Krystalkuglerne', ['kugle', 2], ['is', 2]],
  ['Dybet', ['rul', 4], ['lift', 2, 4]],
  ['Den sidste krystal', ['bro', true, 0.5], ['flise', '101 111 010 110 011'], ['trap', 3]],
].forEach(([n, ...m], i) => {
  Object.assign(cursor, { x: 300 + i * 170, y: 0, z: 900, h: 0 });
  currentGroup = CRYSTAL_GROUP + i;
  variation = i * 4;
  currentCourse = { name: n, tip: '', x: cursor.x, y: 0, z: cursor.z, h: 0, way: [] };
  crystalCourses.push(currentCourse);
  addPlatform({ f: 0, u: 0, r: 3.2, t: 1, map: dots('#4a2fb0', '#8f6bff', 1.3), side: '#38218f' });
  frontEdge = 3;
  currentHeight = 0;
  for (const [k, ...a] of m) {
    MODULES[k](...a);
  }
  const g = frontEdge + 1.7 + 3.2;
  currentCourse.goal = addPlatform({
    f: g,
    u: currentHeight,
    r: 3.2,
    t: 1,
    map: dots('#19c9d8', '#ffffff', 1.3),
    side: '#0f93a8',
  });
  currentCourse.gx = toWorld(g, 0, currentHeight);
  const r = makePortalRing('#19c9d8', 1.5);
  r.position.copy(toWorld(g + 1.6, 0, currentHeight + 1.6));
  scene.add(r);
  for (const [a, h, c] of [
    [-2.2, 2.2, 0],
    [2.2, 2.6, 2],
    [-2.6, 1.3, 4],
    [2.7, 1.4, 1],
  ]) {
    const k = new three.Group();
    k.add(makeCrystal(h, palette[c]));
    k.position.copy(toWorld(g + 1.2, a, currentHeight));
    scene.add(k);
  }
  for (let k = 0; k < 26; k++) {
    const a = fixedRandom(k + i * 31) * 60 - 5;
    const e = fixedRandom(k * 7 + i) > 0.5 ? 1 : -1;
    const h = 5 + fixedRandom(k * 3 + i) * 13;
    const q = new three.Group();
    const z = makeCrystal(h, palette[k % 7]);
    q.add(z);
    q.position.copy(
      toWorld(a, e * (13 + fixedRandom(k * 5 + i) * 24), -14 - fixedRandom(k) * 8 + (k % 4 === 0 ? 20 : 0)),
    );
    if (k % 4 === 0) {
      q.rotation.x = Math.PI;
    }
    scene.add(q);
  }
});

palette = RAINBOW;
