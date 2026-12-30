/*
  Bane 15-49 sættes sammen af moduler. Bane 50 og øen med pokalen er bygget i hånden.
*/

// Banens navn, et råd og så modulerne med deres tal
[
  ['Laserporten', 'Løb under, når strålen er oppe', ['laser', 3], ['hop', 4]],
  ['Blinkefliserne', 'Vent, til flisen kommer frem', ['blink', 6]],
  ['Den store rutsjebane', 'Klatr op, og sus ned igen', ['trap', 4], ['rutsj']],
  ['Pariserhjulet', 'Hop på en gondol, og kør med', ['hjul'], ['hop', 4]],
  ['Søjleskoven', 'Fra top til top', ['pind', 7], ['bom', 2]],
  ['Kuglebanen', 'Kuglerne ruller lige mod dig', ['rul', 4], ['hop', 3]],
  ['Hop og snur', 'Først hop, så snurren', ['pude', 2], ['snur', 2, 1.1], ['hop', 3]],
  ['Skyelevatoren', 'Vent, til den er nede', ['lift', 2, 4], ['flyt', 2]],
  ['Lynets vej', 'Fuld fart over hullet', ['fart'], ['laser', 2]],
  ['Issøjlerne', 'Glat og højt', ['is', 2], ['pind', 5]],
  ['Dobbeltkanonen', 'Bum, bum!', ['kanon', 0], ['kanon', 4]],
  ['Broen og blinket', 'Tag den med ro', ['bro', true, 0.5], ['blink', 4]],
  ['Vindtrappen', 'Op med vinden, op ad trinnene', ['vind'], ['trap', 4]],
  ['Tivolituren', 'Lidt af det hele', ['hjul'], ['pude', 2]],
  ['Mynteklaveret', 'Spil dig frem', ['klaver', 9], ['hop', 4, 2.2]],
  ['De farlige kugler', 'Kig til begge sider', ['kugle', 3], ['rul', 4]],
  ['Smuldrefliserne', 'Løb, før de falder', ['flise', '101 111 010 110 011 010 111'], ['bom', 2]],
  ['Flyvende pudefest', 'Hop fra pude til pude', ['flyt', 3], ['pude', 3]],
  ['Båndfabrikken', 'Båndet vil den ene vej, du vil den anden', ['baand'], ['hop', 3, 2.2], ['baand']],
  ['Pebermyntetårnet', 'Trin for trin til tops', ['trap', 5, 1.5], ['vind'], ['rutsj']],
  ['Stjerneporten', 'Laserstråler i mørket', ['laser', 4], ['blink', 4]],
  ['Månehoppet', 'Højt op og langt frem', ['pude', 3, 2.8], ['kanon', 0]],
  ['Natekspressen', 'Hurtigt gennem natten', ['fart'], ['fart']],
  ['Snurretoppene', 'To toppe, to retninger', ['snur', 2, 1.2], ['snur', 3, -0.9]],
  ['Nattehjulet', 'Se stjernerne fra toppen', ['hjul'], ['pind', 5]],
  ['Isstormen', 'Glat og blæsende', ['is', 3], ['vind'], ['is', 1]],
  ['Meteorregnen', 'Undvig, og løb videre', ['rul', 4], ['kugle', 2], ['hop', 3]],
  ['Mørkets broer', 'De drejer hver sin vej', ['bro', false, 0.5], ['bro', true, -0.45]],
  ['Stjerneklaveret', 'Den lange melodi', ['klaver', 8], ['laser', 2], ['hop', 3]],
  ['Galaksens elevator', 'Tre etager op', ['lift', 3, 4], ['rutsj']],
  ['Drømmefliserne', 'Nu ser du dem, nu gør du ikke', ['blink', 5], ['flise', '010 110 011 111 101']],
  ['Kanonfesten', 'Tre skud i træk', ['kanon', 0], ['kanon', 4], ['kanon', 0]],
  ['Den vilde blanding', 'Alt kan ske', ['laser', 2], ['snur', 3, 1.1], ['pude', 2]],
  ['Den lange balance', 'Kig frem, ikke ned', ['bom', 4, 2.8], ['kugle', 2], ['bom', 2]],
  ['Sidste prøve', 'Du er næsten ved pokalen', ['klaver', 5], ['hjul'], ['rul', 4], ['trap', 3]],
].forEach(([n, tip, ...m], q) => {
  variation = q;
  currentCourse = nameCourse(n, tip);
  frontEdge = 2.5;
  currentHeight = 0;
  for (const [k, ...a] of m) {
    MODULES[k](...a);
  }
  addFlagPad(frontEdge + 1.7 + 2.5, currentHeight, q % 2 ? TURN_LEFT : TURN_RIGHT);
});

// Bane 50, den sidste
{
  nameCourse('Regnbuevejen', 'Fuld fart på pilene!');
  RAINBOW.forEach((c, i) => addPlatform({ f: 9.5, s: (i - 3) * 0.7, u: 0, w: 0.72, d: 14, t: 0.6, c }));
  const m = chevron(COLORS.pink, '#ffffff');
  addPlatform({ f: 18.5, u: 0, w: 4.9, d: 4.2, t: 0.6, map: m, side: COLORS.pink, boost: true });
  ticks.push((t) => (m.offset.y = -(t * 2) % 1));
  addStar(23.5, 0, 1.6);
  addPlatform({ f: 31, u: 0, w: 6, d: 7, c: COLORS.yellow, map: dots(COLORS.yellow, '#fff3bf', 2) });
  addSpinner(41.8, 0, 5.2, 2, 1.3, COLORS.blue);
  addStar(41.8, 3.6, 0);
  const r = rightDirection();
  const o = addPlatform({ f: 50.8, u: 0, w: 3.4, d: 3.2, c: COLORS.green });
  o.move = (t) => {
    const k = Math.sin(t * 1.1) * 3;
    o.x = o.base.x + r.x * k;
    o.z = o.base.z + r.z * k;
  };
  addPlatform({
    f: 56.4,
    u: 0,
    r: 1.8,
    t: 1,
    map: dots(COLORS.pink, '#ffffff', 1.2),
    side: COLORS.pink,
    bounce: 17,
  });
}

// Øen med pokalen
// Her står pokalen.
const goalPosition = toWorld(68.6, 0, 3);

{
  addPlatform({ f: 68.6, u: 3, r: 7, t: 1.2, c: '#5fe08d', side: '#38b86a' });
  const rock = makeMesh(new three.ConeGeometry(6.6, 8, 20), material('#c48be8'));
  rock.rotation.x = Math.PI;
  rock.position.copy(goalPosition).y -= 5.1;
  scene.add(rock);
  const gold = new three.MeshLambertMaterial({
    color: '#ffc928',
    emissive: '#ff9d00',
    emissiveIntensity: 0.35,
  });
  const cup = new three.Group();
  const pts = [
    [0.0, 0],
    [1, 0],
    [1, 0.3],
    [0.35, 0.6],
    [0.28, 1.3],
    [0.9, 1.9],
    [1.25, 2.7],
    [1.3, 3.4],
    [1.1, 3.4],
    [1, 2.8],
    [0, 2],
  ].map((p) => new three.Vector2(...p));
  cup.add(makeMesh(new three.LatheGeometry(pts, 32), gold));
  for (const s of [-1, 1]) {
    const h = makeMesh(new three.TorusGeometry(0.55, 0.12, 10, 24), gold);
    h.position.set(s * 1.35, 2.65, 0);
    cup.add(h);
  }
  shared.cup = cup;
  cup.position.copy(goalPosition);
  cup.position.y += 0.6;
  scene.add(cup);
  const base = addPlatform({ f: 68.6, u: 3.6, r: 1.5, t: 0.6, c: '#ffffff' });
  ticks.push((t) => (cup.rotation.y = t * 0.8));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283 + 0.45 + Math.PI / 7;
    if (Math.cos(a) < -0.8) {
      continue;
    }
    const p = toWorld(68.6 + 5.6 * Math.cos(a), 5.6 * Math.sin(a), 3);
    const tr = makeMesh(new three.CylinderGeometry(0.14, 0.18, 1.6, 10), material('#ffffff'));
    tr.position.copy(p).y += 0.8;
    const b = makeMesh(new three.SphereGeometry(0.85, 20, 16), material(RAINBOW[i]));
    b.position.copy(p).y += 2.2;
    scene.add(tr, b);
  }
}
