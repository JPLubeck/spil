/*
  De 20 samarbejdsbaner til multiplayer. De bruger de samme moduler plus nogle, der kræver to spillere.
*/

currentGroup = -1;

Object.assign(cursor, { x: -900, y: 0, z: 900, h: 0 });

let lastButtonId = 0;

// Skriver ned, hvordan banen kan løses. p er spilleren (0 eller 1).
const addSolutionStep = (p, f, s, u = 0, x) => {
  const q = toWorld(f, s, currentHeight + u);
  currentCourse.sol.push({ p, x: q.x, y: q.y, z: q.z, ...x });
};

const addSolutionWait = (o, k) => currentCourse.sol.push({ wait: o, k });
const makeTrophy = () => shared.cup.clone();
const newButtonId = () => 'k' + ++lastButtonId;

const addStartPlate = (w = 6, d = 4) => {
  const f = frontEdge + 1.6 + d / 2;
  addPiece({ f, u: currentHeight, w, d, c: paletteColor(5) });
  frontEdge = f + d / 2;
  return f;
};

// En knap, man skal stå på.
const addButton = (id, f, s, c) => {
  const o = addPiece({
    f,
    s,
    u: currentHeight + 0.16,
    r: 1.05,
    t: 0.34,
    map: dots(c, '#ffffff', 0.8),
    side: c,
  });
  coopButtons.push({ id, o, x: o.x, y: o.y, z: o.z, stg: currentGroup });
};

// En bro eller plade, der kun er der, når dens knap holdes nede.
const addGate = (id, o) => {
  const q = addPiece({ t: 0.4, ...o });
  q.gate = id;
  q.on = false;
  q.m.visible = false;
  const g = makeMesh(
    q.r ? discGeometry(q.r, q.t) : boxGeometry(q.w, q.t, q.d),
    new three.MeshLambertMaterial({ color: o.c, transparent: true, opacity: 0.2, depthWrite: false }),
    false,
    false,
  );
  g.position.copy(q.m.position);
  g.rotation.copy(q.m.rotation);
  scene.add(g);
  return q;
};

const BRIDGE_LENGTH = 7.8;

Object.assign(MODULES, {
  kbro() {
    const i = newButtonId();
    const c = paletteColor(0);
    const a = addStartPlate();
    addButton(i, a, -2, c);
    addGate(i, { f: frontEdge + BRIDGE_LENGTH / 2, u: currentHeight - 0.03, w: 2.4, d: BRIDGE_LENGTH, c });
    frontEdge += BRIDGE_LENGTH;
    const b = frontEdge + 2;
    addPiece({ f: b, u: currentHeight, w: 6, d: 4, c: paletteColor(5) });
    addButton(i, b, 2, c);
    frontEdge = b + 2;
    addSolutionStep(0, a, -2);
    addSolutionStep(1, a + 1, 0);
    addSolutionStep(1, b - 1, 0);
    addSolutionStep(1, b, 2);
    addSolutionStep(0, a + 1, 0);
    addSolutionStep(0, b - 1, 0);
    addSolutionStep(0, b + 1, -1);
  },
  dor() {
    const i = newButtonId();
    const c = paletteColor(1);
    const q = frontEdge + 1.6;
    addPiece({ f: q + 7, u: currentHeight, w: 5.4, d: 14, t: 0.8, c: paletteColor(4) });
    addButton(i, q + 3.5, -1.5, c);
    addButton(i, q + 10.5, 1.5, c);
    const o = addPiece({
      f: q + 7,
      u: currentHeight + 5,
      w: 9,
      d: 0.7,
      t: 5,
      map: stripes(c, '#ffffff', 2),
      side: c,
    });
    o.k = 0;
    o.move = () => {
      o.k = moveToward(o.k, isButtonActive(i) ? 1 : 0, 1.6);
      o.y = o.base.y - 5.05 * o.k;
    };
    frontEdge = q + 14;
    addSolutionStep(0, q + 3.5, -1.5);
    addSolutionStep(1, q + 3, 1);
    addSolutionWait(o, 1);
    addSolutionStep(1, q + 10, 0);
    addSolutionStep(1, q + 10.5, 1.5);
    addSolutionStep(0, q + 4, 0);
    addSolutionWait(o, 1);
    addSolutionStep(0, q + 10, -1);
  },
  skul() {
    const i = newButtonId();
    const c = paletteColor(2);
    const q = frontEdge + 1.6;
    addPiece({ f: q + 3.5, u: currentHeight, w: 6.4, d: 7, c: paletteColor(5) });
    addPiece({ f: q + 9.5, u: currentHeight + 3.3, w: 6.4, d: 5, t: 4.4, c: paletteColor(3) });
    addGate(i, { f: q + 5.9, s: 2, u: currentHeight + 1.65, w: 2, d: 2, t: 1.6, c });
    addSolutionStep(0, q + 6.2, -1.4);
    currentCourse.sol.push({ p: 1, head: 0 });
    addSolutionStep(1, q + 8.6, -1.4, 3.3, { jump: 1 });
    currentHeight += 3.3;
    addButton(i, q + 9.5, -1.8, c);
    addSolutionStep(1, q + 9.5, -1.8);
    currentHeight -= 3.3;
    addSolutionStep(0, q + 3, 2);
    addSolutionStep(0, q + 5.9, 2, 1.65, { jump: 1 });
    addSolutionStep(0, q + 8.6, 2, 3.3, { jump: 1 });
    currentHeight += 3.3;
    frontEdge = q + 12;
  },
  hejs() {
    const i = newButtonId();
    const c = paletteColor(3);
    const f = frontEdge + 1 + 2.3;
    const o = addPiece({
      f,
      u: currentHeight,
      w: 4.6,
      d: 4.6,
      t: 0.6,
      map: dots(c, '#ffffff', 1.5),
      side: c,
    });
    o.k = 0;
    o.hold = 0;
    const H = 6.5;
    o.move = () => {
      let n = 0;
      for (const b of bodies) {
        if (Math.abs(b.y - o.y) < 0.7 && Math.hypot(b.x - o.x, b.z - o.z) < 2.9) {
          n++;
        }
      }
      if (o.k > 0.98 && n) {
        o.hold = Math.max(o.hold, 0.01);
      }
      o.hold = n >= 2 ? 4 : Math.max(0, o.hold - TIME_STEP);
      o.k = moveToward(o.k, n >= 2 || o.hold > 0 || isButtonActive(i) ? 1 : 0, 0.4);
      o.y = o.base.y + H * o.k;
    };
    for (const e of [-1, 1]) {
      const p = makeMesh(new three.CylinderGeometry(0.13, 0.13, H + 3, 10), material('#ffffff'));
      p.position.copy(toWorld(f, e * 2.7, currentHeight + H / 2));
      scene.add(p);
    }
    const l = makeSign('2 spillere', c);
    l.position.copy(toWorld(f + 2.6, 0, currentHeight + 3));
    l.scale.set(3, 0.85, 1);
    scene.add(l);
    addSolutionStep(0, f, -1);
    addSolutionStep(1, f, 1);
    addSolutionWait(o, 1);
    currentHeight += H;
    frontEdge = f + 2.3 + 0.7;
    addPiece({ f: frontEdge + 2, u: currentHeight, w: 6, d: 4, c: paletteColor(5) });
    addButton(i, frontEdge + 2, -2, c);
    addSolutionStep(0, frontEdge + 1.5, 0);
    addSolutionStep(0, frontEdge + 3, 1);
    addSolutionStep(1, frontEdge + 1.5, 0);
    frontEdge += 4;
  },
  farv() {
    for (const e of [0, 1]) {
      const i = newButtonId();
      const c = paletteColor(4 + e);
      const a = addStartPlate(7.4, 4);
      for (let k = 0; k < 3; k++) {
        const o = addPiece({
          f: frontEdge + 1.9 + k * 3.3,
          s: -1.9,
          u: currentHeight,
          w: 2.2,
          d: 2.2,
          t: 0.5,
          c: TEAM_COLORS[e],
        });
        o.only = e;
      }
      const L = 10.4;
      addGate(i, { f: frontEdge + L / 2, s: 1.9, u: currentHeight - 0.03, w: 2.2, d: L, c });
      const f0 = frontEdge;
      frontEdge += L;
      const b = frontEdge + 2;
      addPiece({ f: b, u: currentHeight, w: 7.4, d: 4, c: paletteColor(5) });
      addButton(i, b, -2.4, c);
      frontEdge = b + 2;
      addSolutionStep(e, a + 1, -1.9);
      for (let k = 0; k < 3; k++) {
        addSolutionStep(e, f0 + 1.9 + k * 3.3, -1.9);
      }
      addSolutionStep(e, b - 1, -1.9);
      addSolutionStep(e, b, -2.4);
      addSolutionStep(1 - e, a, 1.9);
      addSolutionStep(1 - e, b - 1, 1.9);
    }
  },
  skift() {
    const I = [0, 1, 2, 3].map(newButtonId);
    const s = 3.3;
    const a = addStartPlate(10, 3.4);
    const f1 = frontEdge + BRIDGE_LENGTH + 1.6;
    const b0 = frontEdge + BRIDGE_LENGTH / 2;
    const br = (i, f, e, k) =>
      addGate(I[i], { f, s: e * s, u: currentHeight - 0.03, w: 2.2, d: BRIDGE_LENGTH, c: paletteColor(k) });
    addButton(I[0], a, s, paletteColor(0));
    br(0, b0, -1, 0);
    addPiece({ f: f1, s: -s, u: currentHeight, w: 3.6, d: 3.2, c: paletteColor(5) });
    addPiece({ f: f1, s, u: currentHeight, w: 3.6, d: 3.2, c: paletteColor(5) });
    addButton(I[1], f1, -s, paletteColor(1));
    br(1, b0, 1, 1);
    addButton(I[2], f1, s, paletteColor(2));
    const b1 = f1 + 1.6 + BRIDGE_LENGTH / 2;
    br(2, b1, -1, 2);
    br(3, b1, 1, 3);
    const f2 = f1 + 1.6 + BRIDGE_LENGTH + 1.7;
    addPiece({ f: f2, u: currentHeight, w: 10, d: 3.4, c: paletteColor(5) });
    addButton(I[3], f2, -s, paletteColor(3));
    frontEdge = f2 + 1.7;
    addSolutionStep(1, a, s);
    addSolutionStep(0, a, -s);
    addSolutionStep(0, f1, -s);
    addSolutionStep(1, f1, s);
    addSolutionStep(0, f2, -s);
    addSolutionStep(1, f2, s);
    addSolutionStep(0, f2, -0.8);
  },
  sam() {
    const x = newButtonId();
    const i = newButtonId();
    const j = newButtonId();
    const c = paletteColor(6);
    const a = addStartPlate(6.4, 4);
    for (const [e, id] of [
      [-1, i],
      [1, j],
    ]) {
      addPiece({ f: a, s: e * 5.6, u: currentHeight + 0.5, r: 1.2, c: paletteColor(e + 2) });
      addPiece({ f: a, s: e * 9, u: currentHeight + 1, w: 2.8, d: 2.8, c });
      currentHeight += 1;
      addButton(id, a, e * 9, c);
      currentHeight -= 1;
    }
    buttonPairs.push({ id: x, need: [i, j], stg: currentGroup });
    addGate(x, { f: frontEdge + BRIDGE_LENGTH / 2, u: currentHeight - 0.03, w: 2.6, d: BRIDGE_LENGTH, c });
    frontEdge += BRIDGE_LENGTH;
    addPiece({ f: frontEdge + 2, u: currentHeight, w: 6, d: 4, c: paletteColor(5) });
    addSolutionStep(0, a, -2.4);
    addSolutionStep(0, a, -5.6, 0.5);
    addSolutionStep(0, a, -9, 1);
    addSolutionStep(1, a, 2.4);
    addSolutionStep(1, a, 5.6, 0.5);
    addSolutionStep(1, a, 9, 1);
    for (const [p, e] of [
      [0, -1],
      [1, 1],
    ]) {
      addSolutionStep(p, a, e * 5.6, 0.5);
      addSolutionStep(p, a, e * 2);
      addSolutionStep(p, a + 1, 0);
      addSolutionStep(p, frontEdge + 1, 0);
      addSolutionStep(p, frontEdge + 2, e * 1.5);
    }
    frontEdge += 4;
  },
  faer() {
    const i = newButtonId();
    const c = paletteColor(1);
    const a = addStartPlate();
    addButton(i, a, -2, c);
    const D = 9.5;
    const f = frontEdge + 0.25 + 1.6;
    const w = forwardDirection();
    const o = addPiece({
      f,
      s: 0.9,
      u: currentHeight,
      w: 3.2,
      d: 3.2,
      t: 0.5,
      map: dots(c, '#ffffff', 1.2),
      side: c,
    });
    o.k = 0;
    o.move = () => {
      o.k = moveToward(o.k, isButtonActive(i) ? 1 : 0, 0.42);
      o.x = o.base.x + w.x * D * o.k;
      o.z = o.base.z + w.z * D * o.k;
    };
    frontEdge = f + D + 1.6 + 0.25;
    const b = frontEdge + 2;
    addPiece({ f: b, u: currentHeight, w: 6, d: 4, c: paletteColor(5) });
    addButton(i, b, -2, c);
    frontEdge = b + 2;
    addSolutionStep(1, a + 1, 0.9);
    currentCourse.sol.push({ p: 1, o });
    addSolutionStep(0, a, -2);
    addSolutionWait(o, 1);
    addSolutionStep(1, b - 1, 1);
    addSolutionStep(0, a + 1, 0.9);
    addSolutionWait(o, 0);
    currentCourse.sol.push({ p: 0, o });
    addSolutionStep(1, b, -2);
    addSolutionWait(o, 1);
    addSolutionStep(0, b - 1, 1);
  },
  lasr() {
    const i = newButtonId();
    const c = paletteColor(3);
    const q = frontEdge + 1.4;
    addPiece({
      f: q + 8.5,
      u: currentHeight,
      w: 5,
      d: 17,
      t: 0.8,
      map: stripes('#ffffff', paletteColor(5), 3),
      side: paletteColor(5),
    });
    addButton(i, q + 1.8, -1.3, c);
    addButton(i, q + 15.2, 1.3, c);
    for (let k = 0; k < 3; k++) {
      const g = q + 5 + k * 3.4;
      const m = new three.Group();
      for (const y of [-1, -0.35, 0.3, 0.95]) {
        const r = makeMesh(
          new three.CapsuleGeometry(0.08, 5, 4, 8),
          new three.MeshBasicMaterial({ color: '#ff1744' }),
          false,
          false,
        );
        r.rotation.z = Math.PI / 2;
        r.position.y = y;
        m.add(r);
      }
      m.position.copy(toWorld(g, 0, currentHeight + 1.35));
      m.rotation.y = cursor.h;
      addHazard({ m, kind: 'kill', w: 2.5, h: 1.4, d: 0.15, yaw: cursor.h, gate: i });
      for (const e of [-1, 1]) {
        const p = makeMesh(new three.CylinderGeometry(0.15, 0.18, 3.2, 10), material('#2b1a5a'));
        p.position.copy(toWorld(g, e * 2.6, currentHeight + 1.3));
        scene.add(p);
      }
    }
    frontEdge = q + 17;
    addSolutionStep(0, q + 1.8, -1.3);
    addSolutionStep(1, q + 2, 1);
    addSolutionStep(1, q + 15, 0);
    addSolutionStep(1, q + 15.2, 1.3);
    addSolutionStep(0, q + 15, -1);
  },
});

const addCoopPad = (f, u, turn) => {
  const c = RAINBOW[coopCourses.length % 7];
  const o = addPlatform({ f, u, w: 7, d: 7, t: 1.2, map: dots('#ffffff', c, 1.4), side: c });
  if (coopCourses.length) {
    coopCourses.at(-1).goal = o;
  }
  const p = toWorld(f, 0, u);
  Object.assign(cursor, { x: p.x, y: p.y, z: p.z, h: cursor.h + turn });
  return o;
};

[
  ['Hold knappen', 'Én holder, så den anden kan gå over', ['kbro']],
  ['Døren', 'Hold døren for hinanden', ['dor'], ['hop', 3]],
  ['Stå på skuldrene', 'Hop op på din vens hoved', ['skul']],
  ['Hejsen', 'Stil jer begge to på pladen', ['hejs'], ['hop', 3]],
  ['Jeres egen farve', 'Se trekanten over dit hoved: Du kan kun stå på den farve', ['farv']],
  ['Skift hold', 'Skiftes til at åbne for hinanden', ['skift']],
  ['På samme tid', 'Tryk på begge knapper samtidig', ['sam']],
  ['Færgen', 'Én sejler, og én styrer', ['faer']],
  ['Laserlåsen', 'Sluk strålerne for din ven', ['lasr'], ['bom', 2]],
  ['To døre', 'Den ene efter den anden', ['dor'], ['dor']],
  ['Op ad tårnet', 'Skuldre først, så hejsen', ['skul'], ['hejs']],
  ['Blink og bro', 'Hold øje med fliserne', ['blink', 4], ['kbro']],
  ['Søjler og færge', 'Hold balancen, og sejl videre', ['pind', 4], ['faer']],
  ['Farvernes dør', 'Find jeres farve igen', ['farv'], ['dor']],
  ['Den store tur', 'Sammen hele vejen', ['kbro'], ['skul'], ['hop', 3]],
  ['Laser og hejs', 'Sluk, og kør op', ['lasr'], ['hejs']],
  ['Snurretoppen', 'Pas på bommen, og hold broen', ['snur', 2, 1], ['kbro']],
  ['Dobbelt samtidig', 'Kom langt ud til siderne', ['sam'], ['flyt', 2], ['sam']],
  ['Skift og sejl', 'Nu skal I tale sammen', ['skift'], ['faer']],
  ['Venneprøven', 'Alt, hvad I har lært', ['kbro'], ['skul'], ['lasr'], ['sam']],
].forEach(([n, tip, ...m], q) => {
  if (!q) {
    addCoopPad(0, 0, 0);
  }
  currentGroup = COOP_GROUP + q;
  variation = q * 2 + 1;
  currentCourse = {
    name: n,
    tip,
    x: cursor.x,
    y: cursor.y,
    z: cursor.z,
    h: cursor.h,
    free: false,
    co: true,
    sol: [],
    way: {
      push(o) {
        currentCourse.sol.push({ all: o });
      },
      at() {
        return currentCourse.sol.at(-1).all;
      },
    },
  };
  coopCourses.push(currentCourse);
  frontEdge = 3.5;
  currentHeight = 0;
  for (const [k, ...a] of m) {
    currentCourse.sol.push({ mark: k });
    MODULES[k](...a);
  }
  currentCourse.sol.push({ mark: 'goal' });
  const g = frontEdge + 1.6 + 3.5;
  addSolutionStep(0, g, -1.5);
  addSolutionStep(1, g, 1.5);
  addCoopPad(g, currentHeight, q % 2 ? TURN_LEFT : TURN_RIGHT);
});

{
  const c = toWorld(0, 0, 0);
  const cup = makeTrophy();
  cup.position.copy(c);
  cup.position.y += 0.1;
  cup.scale.setScalar(0.8);
  scene.add(cup);
}
