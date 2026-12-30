/*
  Spillerfiguren: krop, trøje, knogler og bevægelser. Selve formen ligger som tal i body.js.
*/

// Målstorm: spillerfigur med én sammenhængende krop, knogler og bevægelser
const bodyGeometries = {};

// Pakker figurens form ud fra body.js.
function decodeBody(packed) {
  const text = atob(packed.b);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    bytes[i] = text.charCodeAt(i);
  }
  const count = packed.nv;
  const buffer = bytes.buffer;
  let offset = 0;
  const positions = new Int16Array(buffer.slice(offset, (offset += count * 6)));
  const uvs = new Int16Array(buffer.slice(offset, (offset += count * 4)));
  const normals = new Int8Array(buffer.slice(offset, (offset += count * 3)));
  const shades = new Uint8Array(buffer.slice(offset, (offset += count)));
  const joints = new Uint8Array(buffer.slice(offset, (offset += count * 4)));
  const weights = new Uint8Array(buffer.slice(offset, (offset += count * 4)));
  const triangles = new Uint16Array(buffer.slice(offset, (offset += packed.nt * 6)));
  return { n: count, P: positions, U: uvs, N: normals, C: shades, J: joints, W: weights, T: triangles };
}

// Sætter krop og hår sammen til én form.
function bodyGeometry(isKeeper, hairStyle) {
  const key = (isKeeper ? 'mm' : 'ude') + hairStyle;
  if (bodyGeometries[key]) {
    return bodyGeometries[key];
  }
  const parts = [decodeBody(BODY[isKeeper ? 'mm' : 'ude'])];
  if (BODY['h' + hairStyle]) {
    parts.push(decodeBody(BODY['h' + hairStyle]));
  }
  const count = parts.reduce((s, q) => s + q.n, 0);
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const colors = new Float32Array(count * 3);
  const joints = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  const indices = [];
  let base = 0;
  for (const q of parts) {
    for (let i = 0; i < q.n; i++) {
      for (let a = 0; a < 3; a++) {
        positions[(base + i) * 3 + a] = q.P[i * 3 + a] / 600;
        normals[(base + i) * 3 + a] = q.N[i * 3 + a] / 127;
        colors[(base + i) * 3 + a] = Math.pow(q.C[i] / 255, 1.5);
      }
      uvs[(base + i) * 2] = q.U[i * 2] / 30000;
      uvs[(base + i) * 2 + 1] = q.U[i * 2 + 1] / 30000;
      for (let a = 0; a < 4; a++) {
        joints[(base + i) * 4 + a] = q.J[i * 4 + a];
        weights[(base + i) * 4 + a] = q.W[i * 4 + a] / 255;
      }
    }
    for (const t of q.T) {
      indices.push(t + base);
    }
    base += q.n;
  }
  const geometry = new THREE.BufferGeometry();
  const setAttribute = (k, a, s) => geometry.setAttribute(k, new THREE.BufferAttribute(a, s));
  setAttribute('position', positions, 3);
  setAttribute('normal', normals, 3);
  setAttribute('uv', uvs, 2);
  setAttribute('color', colors, 3);
  setAttribute('skinIndex', joints, 4);
  setAttribute('skinWeight', weights, 4);
  geometry.setIndex(indices);
  geometry.boundingSphere = new THREE.Sphere(vector(0, 20, 0), 60);
  return (bodyGeometries[key] = geometry);
}

// Farver, mønster, navn og nummer i ét billede
// Maler trøje, navn, nummer, hud og hår i ét billede.
function createKitTexture(player, kit, isKeeper, isSmall) {
  const scale = isSmall ? 0.5 : 1;
  const [canvas, ctx] = createCanvas(1024 * scale, 512 * scale);
  ctx.scale(scale, scale);
  const H = 384;
  ctx.fillStyle = kit.a;
  ctx.fillRect(0, 0, 1024, H);
  ctx.fillStyle = kit.b;
  const X0 = 0.03 * 1024;
  const WW = 0.94 * 1024;
  if (kit.p == 1) {
    for (let i = 0; i < 11; i++) {
      ctx.fillRect(X0 + (i * WW) / 10 - 24, 0, 48, H);
    }
  }
  if (kit.p == 2) {
    ctx.fillRect(X0, 0, WW / 2, H);
  }
  if (kit.p == 3) {
    ctx.fillRect(0, 150, 1024, 74);
  }
  const useDarkText =
    (colorDistance(kit.a, '#ffffff') < 250 &&
      ((kit.p != 1 && kit.p != 2) || colorDistance(kit.b, '#ffffff') < 250)) ||
    (kit.p == 1 && colorDistance(kit.b, '#ffffff') < 120) ||
    (kit.p == 2 && colorDistance(kit.b, '#ffffff') < 120);
  const textColor = useDarkText ? '#14181c' : '#ffffff';
  const outlineColor = useDarkText ? '#ffffff' : '#14181c';
  ctx.fillStyle = kit.b;
  ctx.fillRect(0, 0, 1024, 16);
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  const drawText = (t, X, Y, f, lw, mw = 230) => {
    ctx.font = `italic 800 ${f}px "Barlow Condensed","Arial Narrow",sans-serif`;
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = lw;
    ctx.strokeText(t, X, Y, mw);
    ctx.fillStyle = textColor;
    ctx.fillText(t, X, Y, mw);
  };
  const cx = X0 + WW / 2;
  drawText(String(player.no), cx, 300, 170, 15);
  drawText(player.n.replace(/^.\. /, '').toUpperCase(), cx, 132, 44, 8);
  for (const q of [X0 + 58, X0 + WW + 58]) {
    drawText(String(player.no), q, 178, 64, 8);
  }
  const swatches = [
    SKIN_COLORS[player.skin],
    isKeeper ? '#17191c' : kit.b,
    kit.a,
    BOOT_COLORS[player.boot],
    HAIR_COLORS[player.hc],
    '#f7f5f0',
    '#20150f',
    ['#c9776a', '#b5655a', '#94503f', '#6b382b', '#4a271d'][player.skin],
    kit.a,
    '#ffffff',
  ];
  swatches.forEach((q, i) => {
    ctx.fillStyle = q;
    ctx.fillRect(i * 64, H, 64, 128);
  });
  const t = createTexture(canvas);
  return t;
}

let clothTexture = null;

function createClothTexture() {
  if (clothTexture) {
    return clothTexture;
  }
  const [c, x] = createCanvas(128, 128);
  const d = x.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) {
    const a = i % 128;
    const b = (i / 128) | 0;
    const v = 128 + 22 * ((a + b) % 4 < 2 ? 1 : -1) + random() * 30 - 15;
    d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v;
    d.data[i * 4 + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  clothTexture = new THREE.CanvasTexture(c);
  clothTexture.wrapS = clothTexture.wrapT = THREE.RepeatWrapping;
  return clothTexture;
}

const ARM_REST_ANGLE = 0.42;

// Laver en spillerfigur med knogler.
function createPlayerModel(player, kit, isKeeper, isSmall) {
  const root = new THREE.Group();
  const bones = [];
  const addBone = (p, x, y, z, rz = 0) => {
    const b = new THREE.Bone();
    b.position.set(x, y, z);
    b.rotation.z = rz;
    if (p) {
      p.add(b);
    }
    bones.push(b);
    return b;
  };
  const hips = addBone(null, 0, 20.6, 0);
  const spine = addBone(hips, 0, 2, 0);
  const head = addBone(spine, 0, 12.6, -0.2);
  const armLeft = addBone(spine, -6.3, 9.4, 0, -ARM_REST_ANGLE);
  const forearmLeft = addBone(armLeft, 0, -7.2, 0);
  const armRight = addBone(spine, 6.3, 9.4, 0, ARM_REST_ANGLE);
  const forearmRight = addBone(armRight, 0, -7.2, 0);
  const thighLeft = addBone(hips, -2.75, -0.6, 0);
  const shinLeft = addBone(thighLeft, 0, -10, 0.25);
  const footLeft = addBone(shinLeft, 0, -8.1, -0.5);
  const thighRight = addBone(hips, 2.75, -0.6, 0);
  const shinRight = addBone(thighRight, 0, -10, 0.25);
  const footRight = addBone(shinRight, 0, -8.1, -0.5);
  const texture = createKitTexture(player, kit, isKeeper, isSmall);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    vertexColors: true,
    skinning: true,
    roughness: 0.72,
  });
  const skinnedMesh = new THREE.SkinnedMesh(bodyGeometry(isKeeper, player.hs), material);
  skinnedMesh.add(hips);
  root.add(skinnedMesh);
  root.updateMatrixWorld(true);
  skinnedMesh.bind(new THREE.Skeleton(bones));
  skinnedMesh.castShadow = skinnedMesh.receiveShadow = true;
  skinnedMesh.frustumCulled = false;
  root.scale.setScalar(player.h || 1);
  root.userData = {
    piv: hips,
    sp: spine,
    hd: head,
    A: [
      [armLeft, forearmLeft, -1],
      [armRight, forearmRight, 1],
    ],
    G: [
      [thighLeft, shinLeft, footLeft, -1],
      [thighRight, shinRight, footRight, 1],
    ],
    yaw: 0,
    roll: 0,
    tx: texture,
    mats: [material],
    me: skinnedMesh,
    ph0: random() * 6,
  };
  scene.add(root);
  return root;
}

// Fjerner en figur og frigør hukommelsen.
function disposeModel(m) {
  if (!m) {
    return;
  }
  scene.remove(m);
  m.userData.tx.dispose();
  m.userData.mats.forEach((q) => q.dispose());
  m.userData.me.skeleton.dispose && m.userData.me.skeleton.dispose();
}

// Løbecyklus målt i grader: hofte, knæ og ankel gennem et helt skridt
// Løbets bevægelser i grader for hofte, knæ og ankel gennem et helt skridt.
const cycleAngle = (a, u) => {
  u = (((u % 1) + 1) % 1) * a.length;
  const i = u | 0;
  const f = u - i;
  const n = a.length;
  const p = a[(i + n - 1) % n];
  const q = a[i];
  const r = a[(i + 1) % n];
  const s = a[(i + 2) % n];
  return (
    ((q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p)))) * Math.PI) / 180
  );
};

const RUN_HIP = [36, 24, 6, -10, -18, -4, 22, 46, 58, 54];
const RUN_KNEE = [14, 36, 38, 22, 28, 68, 104, 108, 68, 22];
const RUN_ANKLE = [4, 16, 22, -8, -24, -16, -2, 6, 8, 6];
const WALK_HIP = [24, 16, 8, -4, -14, -16, -4, 12, 24, 28];
const WALK_KNEE = [6, 16, 14, 8, 10, 34, 58, 52, 24, 6];
const mix = (a, b, t) => a + (b - a) * t;

// Sætter figurens stilling: løb, spark, jubel, glid, kast og hop.
function poseModel(model, motion) {
  const rig = model.userData;
  const {
    ph: phase = 0,
    mv: movement = 0,
    kick = 0,
    joy = 0,
    slide = 0,
    roll = 0,
    ready = 0,
    t = 0,
    throwIn = 0,
    holding = false,
    head = 0,
  } = motion;
  const c = phase / 6.2832;
  const run = clamp((movement - 0.25) / 0.5, 0, 1);
  const amount = clamp(movement * 1.6, 0, 1);
  const time = t + rig.ph0;
  const swing = Math.sin(phase);
  const breath = Math.sin(time * 1.9);
  rig.G.forEach(([thigh, shin, foot, d]) => {
    const q = c + (d < 0 ? 0 : 0.5);
    const h = mix(cycleAngle(WALK_HIP, q), cycleAngle(RUN_HIP, q), run) * amount;
    const k = mix(cycleAngle(WALK_KNEE, q), cycleAngle(RUN_KNEE, q), run) * amount;
    const a = cycleAngle(RUN_ANKLE, q) * amount * run;
    let hipAngle = h + ready * 0.55;
    let kneeAngle = k + ready * 0.95 + (1 - amount) * 0.05;
    let ankleAngle = a - ready * 0.38;
    let z = d * (0.045 + ready * 0.2);
    let y = d * (0.1 + ready * 0.1) * (1 - amount);
    if (kick > 0) {
      const e = 1 - kick;
      if (d > 0) {
        const g =
          e < 0.3
            ? (-0.75 * e) / 0.3
            : e < 0.55
              ? mix(-0.75, 1.05, (e - 0.3) / 0.25)
              : mix(1.05, 1.35, (e - 0.55) / 0.45) * (e > 0.8 ? 1 - (e - 0.8) * 3 : 1);
        hipAngle = g;
        kneeAngle = e < 0.3 ? (1.5 * e) / 0.3 : e < 0.5 ? mix(1.5, 0.1, (e - 0.3) / 0.2) : 0.12;
        ankleAngle = -0.5;
        z = d * (0.12 - e * 0.25);
      } else {
        hipAngle = 0.15 - e * 0.2;
        kneeAngle = 0.32;
      }
    }
    if (slide) {
      hipAngle = d > 0 ? 0.75 : 0.15;
      kneeAngle = d > 0 ? 0.05 : 1.5;
      ankleAngle = -0.3;
    }
    if (roll) {
      const r = Math.min(1, Math.abs(roll));
      hipAngle = mix(hipAngle, d * Math.sign(roll) > 0 ? 0.15 : 0.8, r);
      kneeAngle = mix(kneeAngle, d * Math.sign(roll) > 0 ? 0.2 : 1.15, r);
      z = d * mix(0.05, 0.22, r);
    }
    if (joy && !amount) {
      hipAngle = 0.1;
      kneeAngle = 0.2;
    }
    thigh.rotation.set(-hipAngle, y, z);
    shin.rotation.x = kneeAngle;
    foot.rotation.x = -ankleAngle + (kick || slide ? 0.0 : 0);
  });
  rig.A.forEach(([a, e, d]) => {
    const q = d < 0 ? swing : -swing;
    let armX = q * mix(0.42, 0.85, run) * amount + 0.06;
    let armZ = d * (0.13 + 0.1 * run * amount + ready * 0.42 + breath * 0.008);
    let elbow = -0.2 - amount * mix(0.25, 1.35, run) - ready * 0.75 - q * 0.25 * amount * run;
    let armY = -d * 0.25 * amount * run;
    if (kick > 0) {
      armZ = d * (d < 0 ? 1.05 : 0.55);
      armX = d < 0 ? -0.55 : 0.6;
      elbow = -0.45;
    }
    if (joy) {
      armX = -0.25 + Math.sin(time * 7 + d) * 0.12;
      armZ = d * (2.55 + Math.sin(phase * 0.8) * 0.2);
      elbow = -0.35;
      armY = 0;
    }
    if (slide) {
      armZ = d * 1.0;
      armX = 0.55;
      elbow = -0.3;
    }
    if (roll) {
      const r = Math.min(1, Math.abs(roll));
      armZ = d * mix(0.2, 2.85, r);
      armX = 0;
      elbow = -0.12;
      armY = 0;
    }
    if (throwIn) {
      armX = holding ? -2.9 : -2.9 + throwIn * 1.9;
      armZ = -d * 0.1;
      elbow = holding ? -0.95 : -0.1;
      armY = 0;
    }
    a.rotation.set(armX, armY, armZ);
    e.rotation.x = elbow;
  });
  const lean =
    0.05 +
    0.23 * run * amount +
    ready * 0.42 +
    (throwIn && !holding ? 0.35 : holding ? -0.2 : 0) +
    (kick > 0 ? 0.12 - (0.5 - kick) * 0.3 : 0);
  rig.sp.rotation.set(
    lean * 0.7 + breath * 0.008,
    (swing * 0.2 * run + swing * 0.08) * amount + (kick > 0 ? (kick - 0.5) * -0.7 : 0),
    joy ? swing * 0.05 : 0,
  );
  rig.hd.rotation.set(
    -lean * 0.75 + (joy ? -0.25 : 0) + head,
    -rig.sp.rotation.y * 0.7 + (amount ? 0 : Math.sin(time * 0.6) * 0.22),
    0,
  );
  rig.piv.rotation.set(
    slide ? -1.0 : lean * 0.22,
    -swing * 0.1 * amount * run,
    -roll * 1.38 + (amount ? 0 : Math.sin(time * 0.8) * 0.018),
  );
  const bob = -Math.cos(2 * (phase - 0.95)) * mix(0.35, 0.95, run) * amount;
  rig.piv.position.y = slide
    ? 5.6
    : 20.6 - ready * 2.9 - run * amount * 0.7 + bob - (kick > 0 ? 0.6 : 0) - (1 - amount) * 0.05;
  rig.piv.position.x = amount ? 0 : Math.sin(time * 0.8) * 0.28;
}
