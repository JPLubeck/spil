/*
  Opskrifter på alle bygninger og ting i byen, fra café og hotel til hospital, snemand og træer.
  Udbygninger: etage = ekstra etager, std = stjerner, spa = pool, dæk = parkeringsdæk, amb = ambulancer, heli = landingsplads.
  Længst nede er de enkle udgaver til det, der er langt væk.
*/

// Farvevalg til byhuse, så naboer ikke er ens.
let houseVariant = 0;

// Udbygningerne på det hus, der bygges lige nu.
let buildingUpgrades = {};

// Købt udseende til det hus, der bygges lige nu.
let buildingLook = null;

// Sand, når rigtige gæster og dele bevæger sig, så modellen skal bygges uden dem.
let hasLivePeople = 0;

// Opskrifter på alle bygninger og ting. Hver opskrift bygger på en ModelBuilder.
const MODELS = {
  flad(builder, windows) {
    const groundColor = summerMode ? 0x8fae5a : 0xeef4fa;
    builder.cyl(9, 9.4, 0.5, 0, -0.35, 0, groundColor, 40);
    builder.cyl(9.3, 9.3, 0.12, 0, 0.02, 0, 0xf0b323, 40);
    builder.cyl(8.9, 8.9, 0.14, 0, 0.03, 0, groundColor, 40);
    const addDigger = (x, z, r) => {
      for (const s of [-1, 1]) {
        builder.rb(0.7, 0.8, 3.4, x + s * 0.95, 0.1, z, 0x2b3036, 0.25);
      }
      builder.rb(2.3, 1, 2.8, x, 0.9, z, 0xf0b323, 0.15);
      builder.rb(1.2, 1.3, 1.4, x - 0.4, 1.9, z - 0.2, 0xf0b323, 0.15);
      builder.box(1.24, 0.7, 1, x - 0.4, 2.3, z, 0x20384c);
      builder.beam(vector3(x + 0.6, 1.8, z + 1), vector3(x + 0.6, 4.4, z + 3), 0.2, 0xf0b323);
      builder.beam(vector3(x + 0.6, 4.4, z + 3), vector3(x + 0.6, 1.8, z + 4.6), 0.16, 0xf0b323);
      builder.rb(1.1, 0.8, 0.8, x + 0.6, 1.1, z + 4.5, 0x39424a, 0.12);
    };
    addDigger(-2.4, -2);
    for (const [x, z] of [
      [4, 2],
      [5, 0.4],
      [3.4, 0.2],
    ]) {
      builder.at(new three.DodecahedronGeometry(1), 0x8d8a86, x, 0.5, z);
    }
    windows.box(0.01, 0.01, 0.01, 0, -3, 0, SNOW);
  },
  udsigt(builder, windows) {
    for (const x of [-2.2, 2.2]) {
      for (const z of [-1.8, 1.8]) {
        builder.cyl(0.16, 0.2, 4.4, x, -3, z, 0x6b4426, 7);
      }
    }
    for (let i = 0; i < 9; i++) {
      builder.rb(5.2, 0.14, 0.44, 0, 1.3, -1.9 + i * 0.475, i % 2 ? 0x9c6b3c : 0x87592f, 0.03);
    }
    for (const x of [-2.5, 0, 2.5]) {
      builder.cyl(0.06, 0.06, 1.1, x, 1.4, 2, 0x5f3b25, 6);
    }
    builder.rb(5.2, 0.12, 0.12, 0, 2.45, 2, 0x5f3b25, 0.03);
    builder.rb(5.2, 0.1, 0.1, 0, 1.95, 2, 0x5f3b25, 0.03);
    for (const s of [-1, 1]) {
      builder.rb(0.12, 0.12, 4, s * 2.5, 2.45, 0, 0x5f3b25, 0.03);
      builder.cyl(0.06, 0.06, 1.1, s * 2.5, 1.4, -1.8, 0x5f3b25, 6);
    }
    for (let i = 0; i < 4; i++) {
      builder.rb(1.8, 0.16, 0.5, 0, 1.05 - i * 0.34, -2.4 - i * 0.45, 0x87592f, 0.03);
    }
    builder.cyl(0.07, 0.1, 1.1, 1.3, 1.4, 1.3, 0x2f5d8a, 8);
    builder.rb(0.42, 0.3, 0.62, 1.3, 2.45, 1.35, 0x2f5d8a, 0.1);
    builder.rb(1.8, 0.12, 0.5, -1.2, 1.85, -0.2, 0xb8762b, 0.04);
    for (const s of [-0.7, 0.7]) {
      builder.box(0.12, 0.45, 0.4, -1.2 + s, 1.4, -0.2, 0x5f3b25);
    }
    builder.cyl(0.06, 0.06, 3.6, -2.5, 1.4, 2, 0x8a939b, 6);
    builder.box(1.3, 0.8, 0.05, -1.8, 4.1, 2, 0xd3222c);
    windows.box(0.01, 0.01, 0.01, 0, -3, 0, SNOW);
  },
  sø(builder, windows) {
    const summer = summerMode;
    builder.cyl(8.6, 9.6, 3, 0, -2.86, 0, summer ? 0x6a8f3c : 0xe3edf5, 32);
    builder.cyl(7.6, 7.6, 0.1, 0, 0.12, 0, summer ? 0x2b86b8 : 0xcdeaf7, 36);
    builder.cyl(5.4, 5.4, 0.06, 0.5, 0.19, -0.3, summer ? 0x1f6f9f : 0xdff3fb, 30);
    for (let i = 0; i < 17; i++) {
      const a = i * 0.37 + hash(i, 1, 1) * 0.2;
      const q = 7.9 + hash(i, 2, 1) * 0.6;
      builder.at(
        new three.DodecahedronGeometry(0.4 + hash(i, 3, 1) * 0.5),
        0x8d938f,
        Math.cos(a) * q,
        0.15,
        Math.sin(a) * q,
      );
    }
    if (summer) {
      for (let i = 0; i < 12; i++) {
        const a = 3.9 + i * 0.09;
        const q = 7.2 - hash(i, 5, 1);
        builder.cyl(0.04, 0.05, 1.2 + hash(i, 4, 1), Math.cos(a) * q, 0.1, Math.sin(a) * q, 0x4c8a35, 4);
      }
      builder.rb(1.1, 0.45, 2.8, 2.2, 0.12, 1.4, 0xb8452b, 0.25, 0.7);
      builder.rb(0.75, 0.2, 2.2, 2.2, 0.42, 1.4, 0xe2c79a, 0.1, 0.7);
    }
    for (let i = 0; i < 6; i++) {
      builder.rb(1.5, 0.12, 0.42, -6.2, 0.42, 5.2 - i * 0.47, 0x9c6b3c, 0.03, -0.6);
    }
    windows.box(0.01, 0.01, 0.01, 0, -3, 0, SNOW);
  },
  scene(builder, windows) {
    builder.rb(11, 1.6, 7, 0, -0.4, 0, 0x5f3b25, 0.1);
    builder.rb(11.2, 0.16, 7.2, 0, 1.2, 0, 0xb8762b, 0.04);
    for (const s of [-1, 1]) {
      for (const z of [-3, 3]) {
        builder.cyl(0.14, 0.16, 5.6, s * 5.1, 1.2, z, 0x39424a, 8);
      }
      builder.rb(1.3, 2.6, 1.2, s * 4.3, 1.3, 2.6, 0x1f2429, 0.1);
      for (const y of [2, 3]) {
        builder.at(new three.CylinderGeometry(0.4, 0.4, 0.1, 14), 0x4a535c, s * 4.3, y, 3.24, Math.PI / 2);
      }
    }
    for (let i = 0; i < 7; i++) {
      const a = ((i + 0.5) / 7) * Math.PI;
      builder.box(
        2.6,
        0.22,
        7.4,
        -Math.cos(a) * 5.2,
        6.5 + Math.sin(a) * 1.7,
        0,
        i % 2 ? 0xd3222c : 0xf0b323,
        0,
        Math.cos(a) * -0.9,
      );
    }
    builder.box(10.4, 5, 0.2, 0, 1.3, -3.2, 0x2b3a55);
    for (const s of [-1, 1]) {
      builder.beam(vector3(s * 4.6, 1.2, -3.4), vector3(s * 1.2, 6, -3.4), 0.09, 0x9c6b3c);
      builder.box(0.2, 5, 0.12, s * 4.9, 1.3, -3.36, 0x9c6b3c);
    }
    builder.rb(4.2, 2.2, 0.12, 0, 2.6, -3.42, 0xd3222c, 0.05);
    builder.at(new three.CylinderGeometry(0.55, 0.55, 0.1, 18), 0xf0b323, -1, 3.7, -3.52, 0, 0, Math.PI / 2);
    builder.box(1.6, 0.3, 0.1, 0.8, 3.9, -3.52, 0xffffff);
    builder.box(1.1, 0.24, 0.1, 0.6, 3.3, -3.52, 0xffffff);
    for (let i = 0; i < 5; i++) {
      windows.at(
        new three.SphereGeometry(0.26, 8, 6),
        [0xffd84d, 0xff5a8a, 0x5ad1ff, 0x9dff5a, 0xffa03c][i],
        -3.6 + i * 1.8,
        6.4,
        3.2,
      );
    }
    addPerson(builder, -1.7, 1.35, 1.3, 0, 0xe05592);
    addPerson(builder, 1.6, 1.35, 0.9, -0.3, 0x1c6fd0);
    addPerson(builder, 0, 1.35, -1.2, 0, 0xf0b323);
    builder.rb(0.9, 0.35, 0.16, -1.7, 2.35, 1.75, 0xb8452b, 0.08, 0);
    builder.cyl(0.7, 0.7, 0.7, 0, 1.35, -0.3, 0xd3222c, 14);
    builder.cyl(0.03, 0.03, 1.5, 1.6, 1.35, 1.6, 0x222222, 5);
    for (let i = 0; i < 3; i++) {
      builder.box(1.6, 0.4 * (3 - i), 0.4, 0, 0, 3.7 + i * 0.4, 0x87592f);
    }
  },
  parkering(builder, windows) {
    const drawParkingLines = (y) => {
      for (const z of [-6.2, 0, 6.2]) {
        for (let i = 0; i < 8; i++) {
          builder.box(0.12, 0.03, 4.5, (i - 3.5) * 2.45, y, z, 0xf4f6f7);
        }
      }
    };
    builder.box(18.8, 2.6, 17.8, 0, -2.4, 0, 0x4d555e);
    drawParkingLines(0.2);
    for (const x of [-9.3, 9.3]) {
      builder.rb(0.7, 0.7, 17.4, x, 0.1, 0, SNOW, 0.25);
    }
    builder.rb(18, 0.7, 0.7, 0, 0.1, -9, SNOW, 0.25);
    for (let floor = 1; floor <= (buildingUpgrades.dæk || 0); floor++) {
      builder.box(18.8, 0.35, 17.8, 0, floor * 3 - 0.15, 0, 0x6a737c);
      drawParkingLines(floor * 3 + 0.2);
      for (const x of [-9.1, 0, 9.1]) {
        for (const z of [-8.5, 8.5]) {
          builder.box(0.45, 2.9, 0.45, x, floor * 3 - 3, z, 0x8a939b);
        }
      }
      for (const s of [-1, 1]) {
        builder.box(0.2, 0.8, 17.8, s * 9.3, floor * 3 + 0.2, 0, 0xd3222c);
        builder.box(18.8, 0.8, 0.2, 0, floor * 3 + 0.2, s * 8.8, 0xd3222c);
      }
    }
    builder.cyl(0.1, 0.1, 4.2, 10.2, 0, 8.6, 0x8a939b, 6);
    builder.rb(1.7, 1.7, 0.2, 10.2, 4, 8.6, 0x1c5fbf, 0.1);
    builder.box(0.26, 1.1, 0.1, 9.9, 4.3, 8.75, SNOW);
    builder.box(0.7, 0.24, 0.1, 10.1, 5.16, 8.75, SNOW);
    builder.box(0.7, 0.24, 0.1, 10.1, 4.75, 8.75, SNOW);
    builder.box(0.24, 0.6, 0.1, 10.4, 4.78, 8.75, SNOW);
    windows.box(0.01, 0.01, 0.01, 0, -3, 0, SNOW);
  },
  cafe(builder, windows) {
    chalet(builder, windows, { w: 6, d: 5, f: 1, col: PLASTER });
    addSignBoard(builder, 0, 3.1, 2.75, 0xd98b1f);
    addTable(builder, -2.6, 4.6, 0xe2a12c);
    addTable(builder, 2.6, 4.6, 0xe2a12c);
  },
  restaurant(builder, windows) {
    chalet(builder, windows, { w: 10, d: 7, f: 2, col: PLASTER });
    builder.box(11, 0.5, 4.6, 0, -0.1, 6, 0xb98a58);
    for (const x of [-3.8, 0, 3.8]) {
      addTable(builder, x, 6.2, 0xc9302c);
    }
    addSignBoard(builder, 0, 3.2, 3.95, 0xc9302c, 4);
  },
  bar(builder, windows) {
    chalet(builder, windows, { w: 7, d: 6, f: 1, col: 0x7d4b2c });
    addSignBoard(builder, 0, 3.1, 3.25, 0x7a3fa0);
    builder.box(5, 1.1, 0.8, 0, 0, 5, 0x5f3b25);
    builder.box(5.3, 0.15, 1.1, 0, 1.1, 5, 0xd9b07a);
    for (let i = -2; i < 3; i++) {
      builder.cyl(0.06, 0.06, 3, i * 1.7, 0, 6.6, 0x555555, 4);
      windows.box(0.28, 0.28, 0.28, i * 1.7, 3, 6.6, SNOW);
    }
  },
  hytte(builder, windows) {
    chalet(builder, windows, {
      w: 5,
      d: 5.5,
      f: 1 + (buildingUpgrades.etage || 0),
      col: buildingUpgrades.std ? 0x7d4b2c : WOOD,
    });
    addHotelStars(builder, 3, 2.9);
  },
  hotel(builder, windows) {
    if (buildingUpgrades.spa) {
      addPool(builder, windows, -7);
    }
    addHotelStars(builder, 4, 4.7);
    chalet(builder, windows, {
      w: 12,
      d: 8,
      f: 3 + (buildingUpgrades.etage || 0),
      col: PLASTER,
      base: 0x8d7f73,
    });
    addSignBoard(builder, 0, 3.1, 4.6, 0x1c5d99, 4);
  },
  grand(builder, windows) {
    if (buildingUpgrades.spa) {
      addPool(builder, windows, -8);
    }
    addHotelStars(builder, 4.2, 5.2);
    chalet(builder, windows, { w: 11, d: 9, f: 4 + (buildingUpgrades.etage || 0), col: 0xf3e3c3 });
    chalet(builder, windows, {
      w: 8,
      d: 7,
      f: 3 + (buildingUpgrades.etage || 0),
      x: -9,
      z: -0.6,
      col: PLASTER,
    });
    chalet(builder, windows, {
      w: 8,
      d: 7,
      f: 3 + (buildingUpgrades.etage || 0),
      x: 9,
      z: -0.6,
      col: PLASTER,
    });
    addSignBoard(builder, 0, 3.2, 5.1, 0x8f1d2c, 5);
    for (const s of [-1, 1]) {
      builder.cyl(0.06, 0.06, 7, s * 3.4, 0, 7, 0xcccccc, 5);
      builder.box(1.5, 1, 0.08, s * 3.4 + 0.75, 5.8, 7, s < 0 ? 0xc9302c : 0x1c5d99);
    }
  },
  leje(builder, windows) {
    chalet(builder, windows, { w: 6.5, d: 5, f: 1, col: 0xc7ccd1, rf: 0x44525c });
    addSignBoard(builder, 0, 3.1, 2.75, 0x1c6fd0);
    builder.box(3.4, 0.12, 0.12, -2.4, 1.3, 4, DARK_WOOD);
    ['#d3222c', '#1c6fd0', '#f0b323', '#1f8f4d', '#7a3fa0'].forEach((c, i) =>
      builder.box(0.2, 2.6, 0.08, -3.7 + i * 0.65, 0, 4.15, c, 0, 0, -0.12),
    );
  },
  skole(builder, windows) {
    chalet(builder, windows, { w: 6, d: 5, f: 1, col: 0xd9483b, rf: 0x44525c });
    addSignBoard(builder, 0, 3.1, 2.75, 0x1f8f4d);
    ['#d3222c', '#1c6fd0', '#f0b323', '#1f8f4d'].forEach((c, i) => {
      builder.cyl(0.05, 0.45, 1.1, -3 + i * 2, 0, 5 + (i % 2), c, 8);
    });
    builder.cyl(0.06, 0.06, 4, 4, 0, 4, 0xcccccc, 5);
    builder.box(1.6, 1, 0.06, 4.8, 3, 4, 0xf0b323);
  },
  butik(builder, windows) {
    chalet(builder, windows, { w: 7, d: 6, f: 2, col: 0xe9c9a0 });
    addSignBoard(builder, 0, 3.1, 3.4, 0x7a3fa0, 3.6);
    builder.rb(6.4, 0.16, 1.5, 0, 2.9, 3.9, 0x7a3fa0, 0.06, 0, 0, 0.18);
    for (const s of [-1, 1]) {
      windows.box(1.9, 1.5, 0.14, s * 2, 1.4, 3.03, SNOW);
      builder.cap(0.22, 0.5, s * 2.2, 1.7, 3.3, s < 0 ? 0xd3222c : 0x1c6fd0);
    }
  },
  bageri(builder, windows) {
    chalet(builder, windows, { w: 6, d: 5.5, f: 1, col: 0xf3dcc0, rf: 0x8a4b2c });
    addSignBoard(builder, 0, 3.1, 3, 0xb8762b);
    builder.rb(5.4, 0.16, 1.4, 0, 2.8, 3.5, 0xb8762b, 0.06, 0, 0, 0.18);
    builder.at(new three.TorusGeometry(0.45, 0.13, 7, 14), 0xb8762b, 2.6, 4.1, 3.2);
    addTable(builder, -2.6, 5, 0xf3dcc0);
  },
  byhus(builder, windows) {
    chalet(builder, windows, {
      w: 6,
      d: 6,
      f: 2,
      col: [0xe7b7a0, 0xc4d3bd, 0xf0dfae, 0xb9cbd8][houseVariant],
      rf: [0x5f3b25, 0x44525c][houseVariant % 2],
    });
  },
  skojte(builder, windows) {
    if (summerMode) {
      builder.rb(17, 0.5, 12, 0, -0.35, 0, 0xe8dcc4, 0.2);
      builder.rb(15.6, 0.12, 10.6, 0, 0.14, 0, 0xf4f9fd, 0.05);
      builder.rb(14.4, 0.08, 9.4, 0, 0.24, 0, 0x3fb8e0, 0.02);
      for (let i = 0; i < 4; i++) {
        builder.box(0.16, 0.05, 9, -5.4 + i * 3.6, 0.32, 0, i % 2 ? 0xd3222c : 0xffffff);
      }
      if (!hasLivePeople) {
        [
          [-6.4, 2],
          [-1.6, -2.4],
          [2.2, 1.5],
          [5.8, -1],
        ].forEach(([x, z], i) => {
          builder.at(new three.SphereGeometry(0.24, 10, 8), 0xf0bd98, x, 0.62, z);
          builder.at(
            new three.SphereGeometry(0.25, 8, 5, 0, 6.3, 0, 1.4),
            [0x3a2a1e, 0xc9a25e, 0xd3222c, 0x1c6fd0][i],
            x,
            0.66,
            z,
          );
        });
      }
      builder.at(new three.TorusGeometry(0.6, 0.2, 8, 16), 0xf0b323, 4, 0.4, 3, Math.PI / 2);
      for (let i = 0; i < 4; i++) {
        const x = -6 + i * 4;
        const z = -6.9;
        builder.rb(0.8, 0.2, 2, x, 0.3, z, [0xd3222c, 0x1c6fd0, 0xf0b323, 0x1f8f4d][i], 0.06);
        builder.cyl(0.05, 0.05, 2.6, x + 0.9, 0, z, 0xffffff, 6);
        builder.at(
          new three.ConeGeometry(1.2, 0.6, 10),
          [0xf0b323, 0xd3222c, 0x1c6fd0, 0xe05592][i],
          x + 0.9,
          2.7,
          z,
        );
      }
      windows.box(0.01, 0.01, 0.01, 0, -3, 0, SNOW);
      return;
    }
    builder.rb(17, 0.5, 12, 0, -0.35, 0, 0xb9c0c5, 0.2);
    builder.rb(15.6, 0.12, 10.6, 0, 0.14, 0, 0xbfe6f5, 0.05);
    builder.rb(14.8, 0.06, 9.8, 0, 0.23, 0, 0xd9f3fc, 0.02);
    builder.box(0.14, 0.08, 9.6, 0, 0.25, 0, 0xd3222c);
    builder.at(new three.TorusGeometry(1.7, 0.07, 5, 28), 0x1c6fd0, 0, 0.28, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1;
      const l = i < 2;
      builder.rb(
        l ? 16.4 : 0.22,
        0.9,
        l ? 0.22 : 11.4,
        l ? 0 : s * 8.1,
        0.1,
        l ? s * 5.6 : 0,
        i < 2 ? 0xf4f6f7 : 0xf4f6f7,
        0.08,
      );
      builder.rb(l ? 16.4 : 0.26, 0.14, l ? 0.26 : 11.4, l ? 0 : s * 8.1, 1, l ? s * 5.6 : 0, 0x1c6fd0, 0.05);
    }
    for (const x of [-8, 8]) {
      for (const z of [-5.5, 5.5]) {
        builder.cyl(0.08, 0.1, 4.6, x, 0, z, 0x39424a, 7);
        windows.at(new three.SphereGeometry(0.32, 10, 8), SNOW, x, 4.7, z);
      }
    }
    if (!hasLivePeople) {
      [
        [-3, 1.5, 0.6, 0xd3222c],
        [2, -2, 2.4, 0x1c6fd0],
        [4.6, 2.2, 4, 0xf0b323],
        [-5, -2.6, 5.2, 0x7a3fa0],
      ].forEach(([x, z, r, k]) => addPerson(builder, x, 0.28, z, r, k));
    }
  },
  karrusel(builder, windows) {
    builder.cyl(4.2, 4.4, 0.6, 0, -0.2, 0, 0xd3222c, 24);
    if (hasLivePeople) {
      windows.box(0.01, 0.01, 0.01, 0, -3, 0, SNOW);
      return;
    }
    builder.cyl(4.05, 4.05, 0.08, 0, 0.4, 0, 0xf6e3b4, 24);
    builder.cyl(0.5, 0.6, 4.2, 0, 0.4, 0, 0xf0b323, 12);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const stripeColor = new three.Color(i % 2 ? 0xf4f6f7 : 0xd3222c);
      const p = vector3(0, 6.4, 0);
      const q = vector3(Math.cos(a) * 4.5, 4.5, Math.sin(a) * 4.5);
      const z = vector3(Math.cos(a + Math.PI / 6) * 4.5, 4.5, Math.sin(a + Math.PI / 6) * 4.5);
      builder.tri(p, z, q, stripeColor, stripeColor, stripeColor);
      builder.tri(p, q, z, stripeColor, stripeColor, stripeColor);
      windows.at(new three.SphereGeometry(0.14, 6, 5), SNOW, q.x, 4.4, q.z);
    }
    builder.at(new three.SphereGeometry(0.35, 10, 8), 0xf0b323, 0, 6.6, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const x = Math.cos(a) * 3.1;
      const z = Math.sin(a) * 3.1;
      const y = 1.3 + (i % 2) * 0.5;
      const k = [0xf4f6f7, 0x8a5a35, 0x27313c, 0xd9b07a][i % 4];
      builder.cyl(0.05, 0.05, 4, x, 0.4, z, 0xf0b323, 6);
      builder.at(new three.CapsuleGeometry(0.32, 0.9, 3, 8), k, x, y + 0.2, z, -a, 0, Math.PI / 2);
      const hx = x - Math.sin(a) * 0.75;
      const hz = z + Math.cos(a) * 0.75;
      builder.at(new three.CapsuleGeometry(0.17, 0.42, 3, 8), k, hx, y + 0.75, hz, -a, 0, 0.5);
      for (const e of [-1, 1]) {
        for (const s of [-1, 1]) {
          builder.beam(
            vector3(
              x - Math.sin(a) * 0.4 * e + Math.cos(a) * 0.18 * s,
              y,
              z + Math.cos(a) * 0.4 * e + Math.sin(a) * 0.18 * s,
            ),
            vector3(
              x - Math.sin(a) * 0.6 * e + Math.cos(a) * 0.18 * s,
              y - 0.65,
              z + Math.cos(a) * 0.6 * e + Math.sin(a) * 0.18 * s,
            ),
            0.07,
            k,
          );
        }
      }
    }
  },
  isslot(builder, windows) {
    const lightIce = 0xbfe3f5;
    const darkIce = 0x9fd2ec;
    builder.rb(8, 3.4, 1.4, 0, -0.4, 0, lightIce, 0.1);
    for (let i = 0; i < 7; i++) {
      builder.rb(0.7, 0.8, 1.5, -3.3 + i * 1.1, 3, 0, darkIce, 0.08);
    }
    for (const s of [-1, 1]) {
      builder.cyl(1.3, 1.5, 6.4, s * 4.4, -0.6, 0, darkIce, 14);
      builder.at(new three.ConeGeometry(1.7, 3.2, 14), lightIce, s * 4.4, 7.3, 0);
      builder.at(new three.ConeGeometry(0.8, 1.5, 14), SNOW, s * 4.4, 8.2, 0);
      windows.box(0.5, 1, 0.2, s * 4.4, 3.4, 1.4, SNOW);
    }
    builder.box(1.9, 2.6, 1.6, 0, -0.2, 0, 0x5b94b5);
    builder.at(new three.CylinderGeometry(0.95, 0.95, 1.62, 18), 0x5b94b5, 0, 2.4, 0, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) {
      builder.at(new three.OctahedronGeometry(0.5), lightIce, s * 2, 0.5, 2.4);
    }
  },
  kirke(builder, windows) {
    chalet(builder, windows, { w: 6.5, d: 11, f: 2, col: 0xf7f3ea, rf: 0x44525c, enkel: 1 });
    builder.box(3.6, 12, 3.6, 0, -1, 6.6, 0xf7f3ea);
    builder.box(4, 0.4, 4, 0, 11, 6.6, 0x44525c);
    builder.at(new three.ConeGeometry(2.9, 6, 4), 0x8a3b2c, 0, 14.3, 6.6, Math.PI / 4);
    builder.at(new three.ConeGeometry(1.7, 3.3, 4), SNOW, 0, 15.75, 6.6, Math.PI / 4);
    builder.box(0.14, 1.5, 0.14, 0, 17, 6.6, 0xf0b323);
    builder.box(0.8, 0.14, 0.14, 0, 17.9, 6.6, 0xf0b323);
    for (const s of [-1, 1]) {
      windows.box(0.1, 1.8, 1, s * 1.82, 8, 6.6, SNOW);
    }
    windows.box(1, 1.8, 0.1, 0, 8, 8.42, SNOW);
    builder.box(1.5, 2.4, 0.2, 0, 0.6, 8.4, 0x5a3520);
    builder.at(new three.CylinderGeometry(0.7, 0.7, 0.12, 16), 0xfdfdfb, 0, 6.4, 8.42, 0, 0, Math.PI / 2);
    builder.box(0.08, 0.5, 0.1, 0, 6.4, 8.5, 0x222222);
  },
  toilet(builder, windows) {
    builder.box(3.4, 4.6, 2.8, 0, -2, 0, 0x6f9db5);
    builder.box(3.9, 0.2, 3.3, 0, 2.6, 0, 0x44525c);
    builder.box(3.7, 0.4, 3.1, 0, 2.8, 0, SNOW);
    for (let i = 0; i < 7; i++) {
      builder.box(0.07, 2.5, 0.05, -1.5 + i * 0.5, 0.05, -1.43, 0x5b879d);
    }
    builder.box(1.5, 0.5, 0.08, 0, 1.7, -1.44, 0xf6efe2);
    windows.box(1.3, 0.34, 0.1, 0, 1.78, -1.46, SNOW);
    builder.cyl(0.09, 0.09, 3.4, 1.45, 0, -1.55, 0x39424a, 6);
    builder.box(0.8, 0.7, 0.45, -1.1, 0, -1.75, 0x1f8f4d);
    for (const s of [-1, 1]) {
      builder.box(0.9, 1.9, 0.1, s * 0.8, 0.2, 1.42, 0xf1f4f5);
      builder.cyl(0.13, 0.13, 0.12, s * 0.8, 1.5, 1.5, s < 0 ? 0x1c6fd0 : 0xd3222c, 8, 0, Math.PI / 2);
    }
  },
  redning(builder, windows) {
    chalet(builder, windows, { w: 6, d: 5.5, f: 1, col: 0xf4f5f5, rf: 0xb3202a });
    builder.box(1.6, 0.5, 0.15, 1.9, 2.8, 2.85, 0xd3222c);
    builder.box(0.5, 1.6, 0.16, 1.9, 2.25, 2.85, 0xd3222c);
    for (let i = 0; i <= (buildingUpgrades.redder || 0); i++) {
      addSnowmobile(builder, -4.4 - (i % 2) * 1.5, 0, 3 - Math.floor(i / 2) * 2.8, 0xd3222c);
    }
    if (buildingUpgrades.klinik) {
      builder.box(6.2, 5, 6.2, 6.2, -4, -0.3, STONE);
      builder.rb(6, 3.3, 6, 6.2, 1, -0.3, 0xf8fafb, 0.15);
      builder.box(6.1, 0.55, 6.1, 6.2, 3.1, -0.3, 0xd3222c);
      builder.rb(6.4, 0.45, 6.4, 6.2, 4.2, -0.3, SNOW, 0.18);
      windows.box(1.5, 1.5, 0.1, 4.6, 1.6, 2.72, SNOW);
      windows.box(1.5, 1.5, 0.1, 7.9, 1.6, 2.72, SNOW);
      windows.box(0.1, 1.3, 3, 9.22, 1.7, -0.3, SNOW);
      builder.box(1.2, 2, 0.12, 6.25, 1, 2.74, 0x2b6f8f);
      builder.rb(2.4, 0.2, 1.6, 6.25, 3.05, 3.4, 0xd3222c, 0.06);
      addRedCross(builder, 6.2, 4.6, 1.4, 2.6);
      builder.cyl(0.2, 0.2, 0.35, 8.8, 4.6, 2, 0x2f8fe0, 10);
      for (const s of [-1, 1]) {
        builder.beam(vector3(8.4 + s * 0.35, 0.55, 3.2), vector3(8.4 + s * 0.35, 0.55, 5.4), 0.05, 0x39424a);
      }
      builder.rb(0.8, 0.16, 2, 8.4, 0.6, 4.3, 0xf0a61d, 0.05);
    }
  },
  hospital(builder, windows) {
    const whiteWall = 0xf6f8f9;
    const redTrim = 0xd3222c;
    builder.box(16.4, 6, 9.4, 0, -5.4, 0, STONE);
    builder.rb(16, 6.4, 9, 0, 0.6, 0, whiteWall, 0.18);
    builder.box(16.1, 0.6, 9.1, 0, 3.45, 0, redTrim);
    builder.box(6.6, 5, 7.4, -10.6, -4.4, 0.6, STONE);
    builder.rb(6.4, 3.4, 7.2, -10.6, 0.6, 0.6, whiteWall, 0.15);
    builder.box(6.5, 0.4, 7.3, -10.6, 3.5, 0.6, redTrim);
    builder.rb(6.8, 0.45, 7.6, -10.6, 4, 0.6, SNOW, 0.18);
    for (const y of [1.5, 4.5]) {
      for (let i = 0; i < 7; i++) {
        if (y < 2 && Math.abs(i - 3) < 2) {
          continue;
        }
        windows.box(1.4, 1.3, 0.1, -6.6 + i * 2.2, y, 4.52, SNOW);
        windows.box(1.4, 1.3, 0.1, -6.6 + i * 2.2, y, -4.52, SNOW);
      }
    }
    for (const y of [1.5, 4.5]) {
      for (const z of [-2.4, 0.2, 2.8]) {
        windows.box(0.1, 1.3, 1.5, 8.02, y, z, SNOW);
      }
    }
    for (const x of [-12.4, -10.6, -8.8]) {
      windows.box(1.2, 1.2, 0.1, x, 1.6, 4.22, SNOW);
      windows.box(1.2, 1.2, 0.1, x, 1.6, -3.02, SNOW);
    }
    builder.box(2.6, 2.3, 0.16, 0, 0.6, -4.56, 0x39424a);
    for (const s of [-1, 1]) {
      windows.box(1.1, 1.7, 0.1, s * 0.62, 0.9, -4.66, SNOW);
    }
    builder.rb(3.6, 0.25, 1.6, 0, 3.05, -5.2, 0xd3222c, 0.08);
    for (const s of [-1, 1]) {
      builder.cyl(0.09, 0.09, 3, s * 1.6, 0.1, -5.8, 0xd5dade, 6);
    }
    addRedCross(builder, 5.6, 3.6, -4.6, 2.2);
    builder.rb(1.8, 1.2, 1, -5.4, -0.1, -5.1, 0xb9c0c5, 0.08);
    builder.cyl(0.42, 0.42, 0.06, -5.4, 1.1, -5.1, 0x39424a, 14);
    builder.box(0.35, 5.6, 0.35, 7.4, 0.6, -4.7, 0xb9c0c5);
    windows.box(4.6, 2.4, 0.1, 0, 0.7, 4.54, SNOW);
    for (const x of [-2.3, -0.8, 0.8, 2.3]) {
      builder.box(0.14, 2.5, 0.16, x, 0.7, 4.58, 0x39424a);
    }
    builder.rb(6.6, 0.35, 3.6, 0, 3.15, 6, redTrim, 0.1);
    builder.rb(6.4, 0.25, 3.4, 0, 3.5, 6, SNOW, 0.1);
    for (const s of [-1, 1]) {
      builder.cyl(0.14, 0.14, 3.4, s * 2.9, -0.2, 7.4, 0xd5dade, 8);
    }
    builder.box(7, 0.35, 4.4, 0, 0.02, 6.6, 0xb9c0c5);
    builder.rb(16.4, 0.5, 9.4, 0, 7, 0, SNOW, 0.2);
    addRedCross(builder, 5.4, 7.4, 3.9, 3.4);
    addRedCross(builder, -10.6, 4.3, 4, 1.9);
    for (let i = 0; i <= (buildingUpgrades.amb || 0); i++) {
      addSnowAmbulance(builder, 6.4 + i * 3.4, 0.05, 8.2 - i * 0.6);
    }
    builder.box(1.6, 3, 0.3, -6.6, 0, 7.6, redTrim);
    builder.box(1.1, 0.32, 0.34, -6.6, 1.95, 7.6, SNOW);
    builder.box(0.32, 1.1, 0.34, -6.6, 1.56, 7.6, SNOW);
    if (buildingUpgrades.heli) {
      builder.cyl(4.7, 4.7, 0.5, -2.6, 7.45, -0.3, 0x59626b, 28);
      builder.cyl(4.2, 4.2, 0.05, -2.6, 7.95, -0.3, 0xf0b323, 28);
      builder.cyl(3.9, 3.9, 0.06, -2.6, 7.95, -0.3, 0x59626b, 28);
      for (const s of [-1, 1]) {
        builder.box(0.45, 0.05, 3, -2.6 + s * 1.1, 7.99, -0.3, SNOW);
      }
      builder.box(2.2, 0.05, 0.45, -2.6, 7.99, -0.3, SNOW);
      for (let i = 0; i < 12; i++) {
        builder.cyl(
          0.13,
          0.13,
          0.2,
          -2.6 + Math.cos(i * 0.5236) * 4.5,
          7.95,
          -0.3 + Math.sin(i * 0.5236) * 4.5,
          i % 2 ? 0xffd24d : redTrim,
          6,
        );
      }
    }
  },
  kanon(builder) {
    builder.cyl(0.5, 0.8, 0.4, 0, 0, 0, 0x39424a, 8);
    builder.cyl(0.14, 0.14, 1.7, 0, 0.3, 0, 0x39424a, 6);
    builder.at(new three.CylinderGeometry(0.72, 0.6, 1.9, 12), 0xf0a61d, 0, 2.4, 0, 0, 0, Math.PI / 2 - 0.35);
    builder.at(
      new three.CylinderGeometry(0.82, 0.82, 0.25, 12),
      0x39424a,
      0,
      2.7,
      0.9,
      0,
      0,
      Math.PI / 2 - 0.35,
    );
    builder.at(
      new three.CylinderGeometry(0.5, 0.5, 0.3, 12),
      0x222222,
      0,
      2.76,
      1.02,
      0,
      0,
      Math.PI / 2 - 0.35,
    );
  },
  baal(builder, windows) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      builder.at(new three.DodecahedronGeometry(0.35), 0x8d8b88, Math.cos(a) * 1.1, 0.2, Math.sin(a) * 1.1);
    }
    for (let i = 0; i < 4; i++) {
      builder.box(1.5, 0.22, 0.22, 0, 0.2, 0, DARK_WOOD, i * 0.8, 0.3);
    }
    windows.cyl(0.02, 0.5, 1.5, 0, 0.3, 0, SNOW, 6);
    for (const a of [0, 2.1, 4.2]) {
      builder.box(2.6, 0.5, 0.6, Math.cos(a) * 3, 0, Math.sin(a) * 3, 0x8a5a35, -a + Math.PI / 2);
    }
  },
  snemand(builder) {
    builder.at(new three.SphereGeometry(1, 10, 8), SNOW, 0, 0.8, 0);
    builder.at(new three.SphereGeometry(0.72, 10, 8), SNOW, 0, 2.1, 0);
    builder.at(new three.SphereGeometry(0.5, 10, 8), SNOW, 0, 3.1, 0);
    builder.cyl(0.38, 0.38, 0.6, 0, 3.5, 0, 0x2a5b46, 10);
    builder.cyl(0.62, 0.62, 0.08, 0, 3.45, 0, 0x2a5b46, 10);
    builder.at(new three.ConeGeometry(0.1, 0.6, 6), 0xe8791c, 0, 3.1, 0.7, 0, 0, Math.PI / 2);
    builder.at(new three.TorusGeometry(0.5, 0.13, 6, 12), 0x1c6fd0, 0, 2.72, 0, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) {
      builder.box(0.1, 0.1, 0.1, s * 0.18, 3.25, 0.45, 0x222222);
    }
  },
  traeer(builder) {
    addTree(builder, 0, 0, 1);
    addTree(builder, 2.4, 1, 0.75);
    addTree(builder, -2, 1.4, 0.62);
  },
};

// Skilt med hvidt kors på rødt
// Skilt med hvidt kors på rødt.
const addRedCross = (b, x, y, z, s) => {
  b.rb(s, s, 0.28, x, y, z, 0xd3222c, 0.1);
  b.box(s * 0.66, s * 0.2, 0.34, x, y + s * 0.4, z, SNOW);
  b.box(s * 0.2, s * 0.66, 0.34, x, y + s * 0.17, z, SNOW);
};

// Sneambulance på bælter
// Bygger en sneambulance på bælter.
function addSnowAmbulance(b, x, y, z) {
  for (const s of [-1, 1]) {
    b.rb(0.5, 0.6, 3.9, x + s * 0.95, y, z, 0x2b3036, 0.2);
  }
  b.rb(2, 1.7, 2.7, x, y + 0.5, z - 0.6, 0xf8fafb, 0.15);
  b.rb(1.9, 1.15, 1.3, x, y + 0.5, z + 1.3, 0xf8fafb, 0.2);
  b.box(1.7, 0.6, 0.1, x, y + 1, z + 1.96, 0x20384c);
  b.box(2.04, 0.3, 2.6, x, y + 1, z - 0.6, 0xd3222c);
  b.rb(1.3, 0.22, 0.35, x, y + 2.2, z + 0.4, 0x2f8fe0, 0.08);
  b.box(0.9, 0.26, 0.9, x, y + 2.18, z - 0.9, 0xd3222c);
  b.box(0.7, 0.1, 0.2, x, y + 2.4, z - 0.9, SNOW);
  b.box(0.2, 0.1, 0.7, x, y + 2.4, z - 0.9, SNOW);
}

// Landingsplads på ben, så den også kan stå på en skråning. dn er, hvor langt der er ned til sneen
// Bygger helikopterens landingsplads på ben med en lille bro.
function helipadMesh(legDepth, bridgeRise) {
  const group = new three.Group();
  const mesh = new three.Mesh(
    buildGeometry((builder) => {
      builder.cyl(4.7, 4.7, 0.5, 0, -0.5, 0, 0x59626b, 28);
      builder.cyl(4.75, 4.75, 0.18, 0, -0.62, 0, 0xb9c0c5, 28);
      builder.cyl(4.25, 4.25, 0.05, 0, 0, 0, 0xf0b323, 28);
      builder.cyl(3.95, 3.95, 0.06, 0, 0, 0, 0x59626b, 28);
      for (const s of [-1, 1]) {
        builder.box(0.45, 0.05, 3, s * 1.1, 0.04, 0, SNOW);
      }
      builder.box(2.2, 0.05, 0.45, 0, 0.04, 0, SNOW);
      for (let i = 0; i < 12; i++) {
        builder.cyl(
          0.14,
          0.14,
          0.25,
          Math.cos(i * 0.5236) * 4.5,
          0,
          Math.sin(i * 0.5236) * 4.5,
          i % 2 ? 0xffd24d : 0xd3222c,
          6,
        );
      }
      for (const [x, z] of [
        [3, 3],
        [-3, 3],
        [3, -3],
        [-3, -3],
      ]) {
        builder.cyl(0.28, 0.34, legDepth + 2, x, -legDepth - 2.4, z, 0x8b949b, 8);
      }
      builder.beam(vector3(0, 0.05, 4.5), vector3(0, bridgeRise, 8.4), 0.12, 0x8b949b);
      for (const s of [-1, 1]) {
        builder.beam(vector3(s * 0.8, -0.1, 4.4), vector3(s * 0.8, bridgeRise - 0.1, 8.6), 0.1, 0x8b949b);
        builder.beam(vector3(s * 0.8, 0.9, 4.4), vector3(s * 0.8, bridgeRise + 0.9, 8.6), 0.06, 0xd3222c);
      }
      for (let i = 0; i < 9; i++) {
        builder.box(
          1.7,
          0.08,
          0.42,
          0,
          lerp(-0.05, bridgeRise - 0.05, i / 8),
          lerp(4.6, 8.5, i / 8),
          0xaab2b8,
        );
      }
      builder.cyl(0.07, 0.07, 3.4, 4.6, -0.4, -1.6, 0xd5dade, 6);
      builder.at(new three.ConeGeometry(0.32, 1.7, 10, 1, true), 0xe8791c, 5.4, 2.75, -1.6, 0, 1.45);
    }),
    modelMaterial,
  );
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

// Bygger en snescooter.
function addSnowmobile(b, x, y, z, col) {
  b.box(0.9, 0.6, 2.2, x, y + 0.35, z, col);
  b.box(0.75, 0.35, 1.1, x, y + 0.95, z - 0.4, 0x222222);
  b.box(0.8, 0.6, 0.1, x, y + 0.95, z + 0.7, 0x9fc4d8, 0, 0, -0.4);
  for (const s of [-1, 1]) {
    b.box(0.16, 0.12, 1.3, x + s * 0.5, y, z + 0.8, 0x444444);
  }
  b.box(0.5, 0.3, 1.6, x, y + 0.05, z - 0.5, 0x222222);
}

// Grantræets mørkeste grønne, på undersiden.
const PINE_DARK = new three.Color(0x0f3d2a);

// Grantræets lyseste grønne, ude på spidserne.
const PINE_LIGHT = new three.Color(0x2f8a55);

// Grantræets mellemgrønne.
const PINE_MEDIUM = new three.Color(0x1c6641);

// Hvid sne øverst på grenene.
const SNOW_LIT = new three.Color(0xffffff);

// Blålig sne yderst på grenene.
const SNOW_SHADED = new three.Color(0xcfe0f3);

// Bygger et grantræ i seks lag med sne på grenene.
function addTree(builder, x, z, size = 1, variant = 0, snowCover = 0.62) {
  builder.cyl(0.2 * size, 0.34 * size, 1.4 * size, x, 0, z, 0x6b4327, 6);
  const layerCount = 6;
  for (let i = 0; i < layerCount; i++) {
    const layerShare = i / (layerCount - 1);
    const layerRadius =
      lerp(2.25, 0.62, Math.pow(layerShare, 0.85)) * size * (1 + (hash(i, variant, 3) - 0.5) * 0.16);
    const y = (0.85 + i * 0.98) * size;
    const layerHeight = lerp(1.9, 1.75, layerShare) * size;
    const tipCount = i < 3 ? 9 : 7;
    const treetop = vector3(x, y + layerHeight, z);
    const underside = vector3(x, y + layerHeight * 0.28, z);
    const edgePoints = [];
    const snowPoints = [];
    for (let k = 0; k < tipCount * 2; k++) {
      const angle = ((k + hash(i, variant, 7) * 2 + hash(k, i, variant) * 0.35) * Math.PI) / tipCount;
      const isTip = k % 2 === 0;
      const q = layerRadius * (isTip ? 1 : 0.66) * (1 + (hash(k, i + 4, variant) - 0.5) * 0.2);
      const droop = (isTip ? -0.3 : 0.12) * size * (1 - layerShare * 0.4);
      edgePoints.push(vector3(x + Math.cos(angle) * q, y + droop, z + Math.sin(angle) * q));
      const snowRadius = q * snowCover * (isTip ? 1 : 0.78) * (0.85 + hash(k, i, variant + 2) * 0.3);
      snowPoints.push(
        vector3(
          x + Math.cos(angle) * snowRadius,
          y + layerHeight - (layerHeight - droop) * (snowRadius / q) + 0.09 * size,
          z + Math.sin(angle) * snowRadius,
        ),
      );
    }
    for (let k = 0; k < tipCount * 2; k++) {
      const p = edgePoints[k];
      const q = edgePoints[(k + 1) % (tipCount * 2)];
      const startsAtTip = k % 2 === 0;
      builder.tri(
        treetop,
        q,
        p,
        PINE_MEDIUM,
        startsAtTip ? PINE_MEDIUM : PINE_LIGHT,
        startsAtTip ? PINE_LIGHT : PINE_MEDIUM,
      );
      builder.tri(underside, p, q, PINE_DARK, PINE_DARK, PINE_DARK);
      builder.tri(
        vector3(x, y + layerHeight + 0.1 * size, z),
        snowPoints[(k + 1) % (tipCount * 2)],
        snowPoints[k],
        SNOW_LIT,
        SNOW_SHADED,
        SNOW_SHADED,
      );
    }
  }
}

// Enkelt grantræ i tre lag til skov, der er langt væk.
const farTreeGeometry = (() => {
  const builder = new ModelBuilder();
  for (let i = 0; i < 3; i++) {
    const layerRadius = [2.1, 1.6, 1][i];
    const y = [0.7, 2.4, 4.2][i];
    const layerHeight = [3.4, 3, 2.8][i];
    const tipCount = 5;
    for (let k = 0; k < tipCount * 2; k++) {
      const edgePoint = (k, q) => {
        const a = ((k + i) * Math.PI) / tipCount;
        const e = q * (k % 2 ? 0.68 : 1);
        return vector3(Math.cos(a) * e, 0, Math.sin(a) * e);
      };
      const p = edgePoint(k, layerRadius);
      const q = edgePoint((k + 1) % (tipCount * 2), layerRadius);
      const top = vector3(0, y + layerHeight, 0);
      p.y = q.y = y;
      builder.tri(top, q, p, PINE_MEDIUM, PINE_MEDIUM, PINE_LIGHT);
      const snowShare = 0.55;
      const a = top.clone().lerp(p, snowShare);
      const c = top.clone().lerp(q, snowShare);
      a.multiplyScalar(1.02);
      c.multiplyScalar(1.02);
      builder.tri(vector3(0, y + layerHeight + 0.12, 0), c, a, SNOW_LIT, SNOW_SHADED, SNOW_SHADED);
    }
  }
  return builder.geo();
})();

// Så tæt på skal en skov være, før træerne vises med alle detaljer.
let treeDetailDistance = 150;

// Skifter mellem de flotte og de enkle træer efter afstanden til kameraet.
function updateTreeDetail() {
  for (const t of trees) {
    const f = t.c.distanceTo(camera.position) < treeDetailDistance;
    t.hi.visible = f;
    t.lo.visible = !f;
  }
}

// Bygger en bygning som 3D-figur med vinduer og skilt.
function makeModel(type, material = modelMaterial, glassMaterial = windowMaterial, upgrades = {}) {
  buildingUpgrades = upgrades;
  const builder = new ModelBuilder();
  const windows = new ModelBuilder();
  signTarget = windows;
  MODELS[type](builder, windows);
  signTarget = null;
  const group = new three.Group();
  const mesh = new three.Mesh(builder.geo(), material);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  if (windows.p.length) {
    group.add(new three.Mesh(paneGeometry(windows), glassMaterial));
  }
  const signText = SIGN_TEXTS[type];
  if (signText && windows.sk && material === modelMaterial) {
    const [x, y, z, signWidth] = windows.sk;
    const signMesh = new three.Mesh(
      new three.PlaneGeometry(signWidth - 0.24, 0.68),
      signMaterialFor(signText, signWidth),
    );
    signMesh.position.set(x, y + 0.45, z + 0.125);
    group.add(signMesh);
  }
  return group;
}

// Teksten på bygningernes skilte.
const SIGN_TEXTS = {
  cafe: 'VARMESTUE',
  restaurant: 'RESTAURANT',
  bar: 'AFTERSKI',
  hotel: 'HOTEL',
  grand: 'GRANDHOTEL',
  leje: 'SKILEJE',
  skole: 'SKISKOLE',
  butik: 'BUTIK',
  bageri: 'BAGERI',
};

// Skilte, der allerede er tegnet, så de kan bruges igen.
const signMaterialCache = {};

// Tegner et skilts tekst og gemmer det.
const signMaterialFor = (text, signWidth) =>
  (signMaterialCache[text] =
    signMaterialCache[text] ||
    (() => {
      const signCanvas = document.createElement('canvas');
      signCanvas.height = 96;
      signCanvas.width = Math.round((96 * (signWidth - 0.24)) / 0.68);
      const context = signCanvas.getContext('2d');
      context.fillStyle = '#fff8ea';
      let fontSize = 70;
      do {
        context.font = `800 ${fontSize}px Georgia,serif`;
        fontSize -= 2;
      } while (context.measureText(text).width > signCanvas.width - 26);
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.shadowColor = '#0008';
      context.shadowBlur = 5;
      context.shadowOffsetY = 3;
      context.fillText(text, signCanvas.width / 2, 51);
      const texture = new three.CanvasTexture(signCanvas);
      texture.colorSpace = three.SRGBColorSpace;
      texture.anisotropy = 8;
      return new three.MeshLambertMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        emissive: 0xfff0d0,
        emissiveMap: texture,
        emissiveIntensity: 0.25,
      });
    })());

// Hver rude får sin egen plads i vinduet og sit eget nummer, så der kan være gardiner og lys i nogle af dem
// Giver hver rude et nummer, så der kan være gardiner og lys i nogle af dem.
const paneGeometry = (windows) => {
  const geometry = windows.geo();
  const vertexCount = windows.p.length / 3;
  const paneData = new Float32Array(vertexCount * 3);
  for (let i = 0; i < windows.r.length; i++) {
    const firstVertex = windows.r[i];
    const endVertex = windows.r[i + 1] ?? vertexCount;
    if (endVertex - firstVertex !== 36) {
      continue;
    }
    let smallest = [1e9, 1e9, 1e9];
    let largest = [-1e9, -1e9, -1e9];
    for (let k = firstVertex; k < endVertex; k++) {
      for (let j = 0; j < 3; j++) {
        const v = windows.p[k * 3 + j];
        smallest[j] = Math.min(smallest[j], v);
        largest[j] = Math.max(largest[j], v);
      }
    }
    const size = [0, 1, 2].map((j) => largest[j] - smallest[j]);
    const widthAxis = size[0] < size[2] ? 2 : 0;
    if (size[1] < 0.5 || size[widthAxis] < 0.4) {
      continue;
    }
    const paneNumber =
      0.05 + 0.95 * hash(Math.round(smallest[0] * 7 + smallest[2] * 13), Math.round(smallest[1] * 11), 3);
    for (let k = firstVertex; k < endVertex; k++) {
      paneData[k * 3] = ((windows.p[k * 3 + widthAxis] - smallest[widthAxis]) / size[widthAxis]) * 2 - 1;
      paneData[k * 3 + 1] = (windows.p[k * 3 + 1] - smallest[1]) / size[1];
      paneData[k * 3 + 2] = paneNumber;
    }
  }
  geometry.setAttribute('wi', new three.BufferAttribute(paneData, 3));
  return geometry;
};

// Bygger en form ud fra en opskrift og husker opskriften.
const buildGeometry = (f) => {
  const b = new ModelBuilder();
  f(b);
  const g = b.geo();
  g.userData.src = f;
  return g;
};

// Samme model med langt færre flader, til alt det, der er langt væk
// Laver samme form med langt færre flader.
const lowPolyCopy = (g) => {
  lowPoly = true;
  const q = buildGeometry(g.userData.src);
  lowPoly = false;
  return q;
};
