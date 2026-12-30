/*
  Værktøjer til at bygge baner: plader, stjerner, flag og farer.

  Man bygger ved at flytte en usynlig markør (cursor) hen ad banen. Pladser angives sådan her:
    f = frem, s = til siden, u = op (højden af pladens overside)
  En plade beskrives med:
    w = bredde, d = dybde, t = tykkelse, r = radius (runde plader), c = farve, m = 3D-figuren
  En plade kan også have særlige egenskaber:
    bounce = hoppepude, launch = kanon, belt = rullebånd, ice = is, slide = rutsjebane,
    boost = fartpil, vanish = smuldrer, blink = blinker, move = funktion, der flytter pladen, note = klavertone

  Alt, der bygges, får et gruppenummer (stg), så kun de nærmeste baner tegnes:
    0-49 = de 50 baner, 50 = legepladsen, 100+ = samarbejdsbaner, 200+ = krystalbaner, 300+ = de andre verdener

  Listerne: solids = plader, hazards = farer, stars = stjerner, winds = vind,
  ticks = funktioner, der køres hele tiden, stages = de 50 baner.
  En bane har sted (x, y, z), retning (h), navn (name) og råd (tip).
*/

const winds = [];
const solids = [];
const hazards = [];
const stars = [];
const stages = [];
const ticks = [];

// Markøren: her og i denne retning bygges der lige nu.
const cursor = { x: 0, y: 0, z: 0, h: 0 };

// Alt til bane n ligger i gruppe n, så kun de nærmeste baner bliver tegnet
// Nummeret på den gruppe, der bygges i lige nu. -1 betyder, at tingen altid vises.
let currentGroup = 0;
const groups = [];
const addToScene = scene.add.bind(scene);
const shared = {};

const groupFor = (n) =>
  (groups[n] ??= (() => {
    const g = new three.Group();
    addToScene(g);
    return g;
  })());

scene.add = (...o) => {
  shared.into
    ? shared.into.add(...o)
    : currentGroup < 0
      ? addToScene(...o)
      : groupFor(currentGroup).add(...o);
  return scene;
};

for (const L of [solids, hazards, ticks, stars, winds]) {
  L.push = (o) => {
    o.stg = currentGroup;
    return Array.prototype.push.call(L, o);
  };
}

// Det, der er tæt nok på lige nu: s = plader, h = farer, t = bevægelser, w = vind, p = knapper.
const nearby = { s: [], h: [], t: [], w: [], p: [] };

// Finder ud af, hvad der er i nærheden, og skjuler resten.
function updateNearby() {
  const near = (g, a, b) =>
    g < 0 ||
    (isCoopCourse()
      ? g >= COOP_GROUP && Math.abs(g - COOP_GROUP - multiplayer.c) <= 1
      : crystalCourse
        ? g === CRYSTAL_GROUP + crystalCourse.i
        : world === OWN_WORLD
          ? g === OWN_GROUP || g === OWN_GROUP + 1
          : world >= 0
            ? g >= WORLD_GROUP + world * 20 &&
              g < WORLD_GROUP + world * 20 + 20 &&
              g - WORLD_GROUP - world * 20 >= courseIndex - a &&
              g - WORLD_GROUP - world * 20 <= courseIndex + b
            : g >= COOP_GROUP
              ? false
              : activePark
                ? g === PARK_GROUP
                : (g >= courseIndex - a && g <= courseIndex + b) ||
                  (g === PARK_GROUP && courseIndex >= stages.length - 2));
  nearby.s = solids.filter((o) => near(o.stg, 1, 2));
  nearby.h = hazards.filter((o) => near(o.stg, 1, 2));
  nearby.t = ticks.filter((o) => near(o.stg, 1, 3));
  nearby.w = winds.filter((o) => near(o.stg, 1, 2));
  nearby.p = coopButtons.filter((o) => near(o.stg, 1, 2));
  groups.forEach((g, n) => (g.visible = near(n, 2, 3)));
  decorations.forEach(
    (d) =>
      (d.g.visible =
        world >= 0
          ? false
          : crystalCourse || d.bo >= 0
            ? !!(crystalCourse && d.bo === crystalCourse.i)
            : isCoopCourse() || d.co
              ? !!(isCoopCourse() && d.co)
              : activePark
                ? d.k === PARK_GROUP / 5
                : d.k === PARK_GROUP / 5
                  ? courseIndex >= stages.length - 3
                  : Math.abs(d.k * 5 + 2 - courseIndex) <= 7),
  );
}

const decorations = [];
const PARK_GROUP = 50;
const COOP_GROUP = 100;
const coopCourses = [];
const coopButtons = [];
const buttonPairs = [];
const TEAM_COLORS = [COLORS.pink, COLORS.blue];

const multiplayerCourses = () => (multiplayer.own ? [ownFlags[0]] : multiplayer.norm ? stages : coopCourses);
const isCoopCourse = () => !!multiplayer && !multiplayer.norm && !multiplayer.own;
const WORLD_GROUP = 300;
let world = -1;
let bodies = [];
let multiplayer = null;
let crystalCourse = null;
const CRYSTAL_GROUP = 200;
const crystalCourses = [];
const portals = [];
const crystals = [];

// Omregner frem, til siden og op fra markøren til et sted i verden.
const toWorld = (forward, side, up) =>
  new three.Vector3(
    cursor.x - Math.sin(cursor.h) * forward + Math.cos(cursor.h) * side,
    cursor.y + up,
    cursor.z - Math.cos(cursor.h) * forward - Math.sin(cursor.h) * side,
  );

// Bygger en plade, man kan stå på.
function addPlatform(o) {
  const position = toWorld(o.f, o.s || 0, o.u || 0);
  const thickness = o.t || 0.8;
  o.x = position.x;
  o.y = position.y;
  o.z = position.z;
  o.yaw = cursor.h + (o.yaw || 0);
  o.t = thickness;
  o.on = true;
  o.hd = cursor.h;
  const colour = o.c || COLORS.blue;
  const topMaterial = o.map ? new three.MeshLambertMaterial({ map: o.map }) : material(colour, o.own && {});
  o.m = makeMesh(o.r ? discGeometry(o.r, thickness) : boxGeometry(o.w, thickness, o.d), [
    topMaterial,
    material(o.side || shade(colour, -0.1)),
  ]);
  o.topMat = topMaterial;
  o.base = { x: o.x, y: o.y, z: o.z, yaw: o.yaw };
  o.p = { x: o.x, y: o.y, z: o.z, yaw: o.yaw };
  syncMesh(o);
  scene.add(o.m);
  solids.push(o);
  return o;
}

// Flytter 3D-figuren hen, hvor pladen er.
function syncMesh(o) {
  o.m.position.set(o.x, o.y - o.t / 2, o.z);
  o.m.rotation.y = o.yaw;
}

const rightDirection = () => ({ x: Math.cos(cursor.h), z: -Math.sin(cursor.h) });
const forwardDirection = () => ({ x: -Math.sin(cursor.h), z: -Math.cos(cursor.h) });
const starShape = new three.Shape();

for (let i = 0; i < 10; i++) {
  const a = (i * Math.PI) / 5 + Math.PI / 2;
  const r = i % 2 ? 0.24 : 0.52;
  starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
}

const starGeometry = new three.ExtrudeGeometry(starShape, {
  depth: 0.12,
  bevelEnabled: true,
  bevelSize: 0.06,
  bevelThickness: 0.07,
  bevelSegments: 2,
});

starGeometry.center();

const starMaterial = new three.MeshLambertMaterial({
  color: '#ffc400',
  emissive: '#ff9d00',
  emissiveIntensity: 0.55,
});
const crystalGeometry = new three.OctahedronGeometry(0.42);

// Sætter en stjerne. På krystalbanerne bliver det en krystal.
function addStar(f, s, u, on) {
  if (currentGroup >= CRYSTAL_GROUP && currentGroup < WORLD_GROUP) {
    const m = makeMesh(
      crystalGeometry,
      new three.MeshLambertMaterial({ color: '#b57aff', emissive: '#8a35ff', emissiveIntensity: 0.7 }),
      true,
      false,
    );
    m.scale.y = 1.45;
    m.position.copy(toWorld(f, s || 0, u + 1.1));
    scene.add(m);
    crystals.push({
      m,
      on,
      off: on ? m.position.clone().sub(new three.Vector3(on.x, on.y, on.z)) : null,
      b: currentGroup - CRYSTAL_GROUP,
      id: crystals.length,
    });
    return;
  }
  if (currentGroup >= COOP_GROUP && currentGroup < WORLD_GROUP) {
    return;
  }
  const m = makeMesh(starGeometry, starMaterial, true, false);
  m.position.copy(toWorld(f, s || 0, u + 1.1));
  scene.add(m);
  stars.push({
    m,
    on,
    off: on ? m.position.clone().sub(new three.Vector3(on.x, on.y, on.z)) : null,
    got: false,
  });
}

// Tilføjer noget farligt.
function addHazard(o) {
  scene.add(o.m);
  hazards.push(o);
  return o;
}

// Bygger en startplade med flag og drejer banen.
function addFlagPad(f, u, turn) {
  const number = stages.length;
  const colour = RAINBOW[number % 7];
  const o = addPlatform({
    f,
    u,
    w: 5,
    d: 5,
    t: 1.1,
    c: '#ffffff',
    map: dots('#ffffff', colour, 1.25),
    side: colour,
  });
  const position = toWorld(f, 0, u);
  Object.assign(cursor, { x: position.x, y: position.y, z: position.z, h: cursor.h + turn });
  const pole = makeMesh(new three.CylinderGeometry(0.07, 0.07, 3, 10), material('#ffffff'));
  pole.position.copy(toWorld(2.1, -2.1, 1.5));
  scene.add(pole);
  const flagShape = new three.Shape();
  flagShape.moveTo(0, 0);
  flagShape.lineTo(1.3, 0.42);
  flagShape.lineTo(0, 0.84);
  const flag = makeMesh(
    new three.ShapeGeometry(flagShape),
    new three.MeshLambertMaterial({ color: '#c3cbe0', side: three.DoubleSide }),
    true,
    false,
  );
  flag.position.copy(toWorld(2.1, -2.1, 2.1));
  flag.rotation.y = cursor.h;
  scene.add(flag);
  stages.push({
    x: position.x,
    y: position.y,
    z: position.z,
    h: cursor.h,
    flag,
    c: colour,
    o,
    name: '',
    way: [],
  });
  currentGroup = stages.length - 1;
}

// Giver den nyeste bane navn og et godt råd.
const nameCourse = (n, tip) => {
  const s = stages.at(-1);
  s.name = n;
  s.tip = tip;
  return s;
};
const TURN_RIGHT = -Math.PI / 2;
const TURN_LEFT = Math.PI / 2;
