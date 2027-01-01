/*
  Personerne: stillinger, tøj, ansigt, hjelm, ski, snowboard og stave.
  Jakke, bukser og hjelm bygges hvide, så hver person kan få sine egne farver.
*/

// Figurer: fem kropsstillinger. Jakke, bukser og hjelm farves hver for sig
// T: krop [y,z,hældning], a: arme [x,y,z,rx,rz], u/l: lår og skinneben [x,y,z,rx,længde,rz], f: fødder [x,z], h: hovedets forskydning
// Kroppens stillinger, fx stå, gå, køre på ski, sidde i lift og falde.
const POSES = {
  stand: {
    t: [1.25, 0, 0],
    a: [0.4, 1.24, 0.03, -0.12, 0.22],
    u: [0.18, 0.62, 0, 0, 0.3],
    l: [0.18, 0.3, 0, 0, 0.26],
    f: [0.19, 0.05],
    h: [0, 0],
  },
  gaA: {
    t: [1.24, 0.01, 0.07],
    a: [0.4, 1.24, 0.03, -0.12, 0.22],
    u: [0.18, 0.62, 0, 0, 0.3],
    l: [0.18, 0.3, 0, 0, 0.26],
    f: [0.19, 0.05],
    h: [0, 0],
    sw: 0.85,
  },
  gaB: {
    t: [1.24, 0.01, 0.07],
    a: [0.4, 1.24, 0.03, -0.12, 0.22],
    u: [0.18, 0.62, 0, 0, 0.3],
    l: [0.18, 0.3, 0, 0, 0.26],
    f: [0.19, 0.05],
    h: [0, 0],
    sw: -0.85,
  },
  vink: {
    t: [1.25, 0, 0],
    a: [0.4, 1.24, 0.03, -0.12, 0.22],
    u: [0.18, 0.62, 0, 0, 0.3],
    l: [0.18, 0.3, 0, 0, 0.26],
    f: [0.19, 0.05],
    h: [0, 0],
    a2: [0.47, 1.62, 0.02, 0, 2.72],
  },
  snak: {
    t: [1.25, 0, 0],
    a: [0.4, 1.24, 0.03, -0.12, 0.22],
    u: [0.18, 0.62, 0, 0, 0.3],
    l: [0.18, 0.3, 0, 0, 0.26],
    f: [0.19, 0.05],
    h: [0, 0],
    a2: [0.36, 1.2, 0.2, -1.05, 0.05],
  },
  ski: {
    t: [1.09, 0.1, 0.45],
    a: [0.4, 1.04, 0.32, -0.95, 0.22],
    u: [0.2, 0.72, 0.1, -0.85, 0.24],
    l: [0.2, 0.34, 0.08, 0.4, 0.24],
    f: [0.2, 0.06],
    h: [-0.17, 0.24],
  },
  plow: {
    t: [1.16, 0.04, 0.26],
    a: [0.56, 1.12, 0.2, -0.6, 0.85],
    u: [0.25, 0.72, 0.08, -0.5, 0.24, 0.15],
    l: [0.36, 0.35, 0.06, 0.2, 0.24, 0.3],
    f: [0.43, 0.06],
    h: [-0.09, 0.12],
  },
  vakl: {
    t: [1.18, 0.02, 0.1],
    a: [0.6, 1.5, 0.02, 0, 2.05],
    u: [0.25, 0.72, 0.08, -0.5, 0.24, 0.15],
    l: [0.36, 0.35, 0.06, 0.2, 0.24, 0.3],
    f: [0.43, 0.06],
    h: [-0.07, 0.05],
  },
  sid: {
    t: [0.62, -0.16, -0.3],
    a: [0.44, 0.5, -0.24, 0.4, 0.5],
    u: [0.2, 0.2, 0.18, -1.45, 0.34],
    l: [0.24, 0.16, 0.6, -1.25, 0.3],
    f: [0.24, 0.86],
    h: [-0.64, -0.26],
  },
  carv: {
    t: [0.98, 0.1, 0.55],
    a: [0.5, 0.92, 0.34, -0.95, 0.62],
    u: [0.2, 0.64, 0.12, -1, 0.26],
    l: [0.2, 0.3, 0.08, 0.5, 0.24],
    f: [0.2, 0.06],
    h: [-0.28, 0.3],
  },
  sit: {
    t: [1.17, -0.04, -0.08],
    a: [0.37, 1.05, 0.22, -1.05, 0.1],
    u: [0.2, 0.76, 0.24, -1.5, 0.34],
    l: [0.2, 0.4, 0.52, -0.05, 0.3],
    f: [0.2, 0.56],
    h: [-0.09, -0.05],
  },
  // Stå i en slæbelift: let bagover med begge hænder om stangen
  traek: {
    t: [1.24, -0.02, -0.07],
    a: [0.3, 1.17, 0.19, -1.1, -0.45],
    u: [0.18, 0.64, 0.03, -0.14, 0.28],
    l: [0.18, 0.32, 0.03, 0.05, 0.26],
    f: [0.19, 0.06],
    h: [-0.02, -0.04],
  },
  // Glide roligt væk fra liften med let bøjede knæ
  glid: {
    t: [1.2, 0.05, 0.2],
    a: [0.4, 1.15, 0.15, -0.5, 0.25],
    u: [0.19, 0.67, 0.06, -0.42, 0.27],
    l: [0.19, 0.33, 0.05, 0.18, 0.26],
    f: [0.2, 0.06],
    h: [-0.06, 0.1],
  },
  xcA: {
    t: [1.14, 0.08, 0.34],
    a: [0.33, 1.06, 0.2, -0.7, 0.1],
    u: [0.15, 0.68, 0.04, -0.25, 0.28],
    l: [0.15, 0.33, 0, 0.12, 0.26],
    f: [0.15, 0.05],
    h: [-0.11, 0.17],
    sw: 1,
  },
  xcB: {
    t: [1.14, 0.08, 0.34],
    a: [0.33, 1.06, 0.2, -0.7, 0.1],
    u: [0.15, 0.68, 0.04, -0.25, 0.28],
    l: [0.15, 0.33, 0, 0.12, 0.26],
    f: [0.15, 0.05],
    h: [-0.11, 0.17],
    sw: -1,
  },
  tuck: {
    t: [0.86, 0.24, 1.12],
    a: [0.24, 0.78, 0.6, -1.5, -0.1],
    u: [0.2, 0.56, 0.1, -1.15, 0.28],
    l: [0.2, 0.3, 0.06, 0.6, 0.22],
    f: [0.2, 0.04],
    h: [-0.58, 0.66],
  },
};

// Lynlås, krave, lommer og farvefelter på jakken. Farverne er gråtoner, som ganges med jakkens egen farve
// Stillinger, hvor man ser øjnene og en rygsæk, fordi personen ikke står på ski.
const OPEN_FACE_POSES = new Set(['stand', 'gaA', 'gaB', 'vink', 'snak']);

// Lynlås, krave, lommer og striber på jakken.
const addJacketDetails = (builder, torso) => {
  if (lowPoly) {
    return;
  }
  const [centerY, centerZ, tilt] = torso;
  const gray = (v) => new three.Color(v, v, v);
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);
  const addPart = (g, k, x, y, z, rx = 0) =>
    builder.at(
      g,
      k,
      x,
      centerY + y * cosTilt - z * sinTilt,
      centerZ + y * sinTilt + z * cosTilt,
      0,
      0,
      tilt + rx,
    );
  addPart(new three.CylinderGeometry(0.313, 0.309, 0.17, highPoly ? 26 : 14), gray(0.52), 0, 0.15, 0);
  addPart(new three.CylinderGeometry(0.315, 0.311, 0.035, highPoly ? 26 : 14), gray(1.9), 0, 0.055, 0);
  addPart(new three.CylinderGeometry(0.311, 0.3, 0.09, highPoly ? 26 : 14), gray(0.42), 0, -0.31, 0);
  addPart(new three.CylinderGeometry(0.2, 0.262, 0.1, highPoly ? 24 : 12), gray(0.6), 0, 0.385, 0);
  addPart(new three.BoxGeometry(0.03, 0.62, 0.03), gray(0.22), 0, 0.02, 0.302);
  for (const e of [-1, 1]) {
    addPart(new three.BoxGeometry(0.13, 0.026, 0.03), gray(0.25), e * 0.155, -0.14, 0.268);
  }
  addPart(new three.BoxGeometry(0.09, 0.07, 0.02), gray(2.4), 0.15, 0.0, 0.268);
};

// Støvler med skaft og spænder, og ansigt med øjne, næse og mund
// Bygger en støvle med spænder.
const addBoot = (b, x, y, z) => {
  b.rb(0.25, 0.2, 0.5, x, y, z, 0x2b333b, 0.08);
  if (lowPoly) {
    return;
  }
  b.rb(0.23, 0.3, 0.27, x, y + 0.1, z - 0.07, 0x39424a, 0.07);
  for (const q of [0.17, 0.27]) {
    b.rb(0.245, 0.035, 0.05, x, y + q, z + (q < 0.2 ? 0.1 : 0.055), 0xc9d1d7, 0.012);
  }
  b.rb(0.27, 0.05, 0.52, x, y - 0.005, z, 0x15191d, 0.02);
};

// Bygger ansigtet, med øjne eller med skibriller på.
const addFace = (builder, x, y, z, showEyes) => {
  builder.at(new three.SphereGeometry(0.24, highPoly ? 26 : 12, highPoly ? 18 : 9), 0xf0bd98, x, y, z);
  if (lowPoly) {
    builder.rb(0.46, 0.17, 0.16, x, y - 0.04, z + 0.17, 0x39424a, 0.07);
    return;
  }
  builder.at(new three.SphereGeometry(0.036, 7, 6), 0xe5a680, x, y - 0.105, z + 0.232);
  builder.rb(0.1, 0.02, 0.03, x, y - 0.158, z + 0.184, 0x9c3f35, 0.008);
  for (const side of [-1, 1]) {
    builder.at(new three.SphereGeometry(0.028, 6, 5), 0xf0a184, x + side * 0.13, y - 0.12, z + 0.172);
  }
  if (showEyes) {
    for (const side of [-1, 1]) {
      builder.at(new three.SphereGeometry(0.034, 8, 6), 0x1a1512, x + side * 0.086, y - 0.052, z + 0.212);
      builder.at(
        new three.SphereGeometry(0.012, 5, 4),
        0xffffff,
        x + side * 0.086 + 0.012,
        y - 0.04,
        z + 0.243,
      );
    }
    builder.rb(0.44, 0.15, 0.12, x, y + 0.1, z + 0.215, 0x2b333b, 0.055);
    builder.rb(0.38, 0.1, 0.07, x, y + 0.125, z + 0.27, 0xf0a61d, 0.04);
  } else {
    builder.rb(0.46, 0.18, 0.16, x, y - 0.045, z + 0.17, 0x2b333b, 0.07);
    builder.rb(0.4, 0.12, 0.1, x, y - 0.015, z + 0.23, 0xf0a61d, 0.05);
    builder.rb(0.13, 0.03, 0.02, x - 0.08, y + 0.055, z + 0.325, 0xffe9a8, 0.008);
  }
};

// Bygger en handske.
const addGlove = (b, x, y, z) => {
  b.at(new three.SphereGeometry(0.122, 8, 6), 0x20262c, x, y, z);
  if (!lowPoly) {
    b.at(new three.SphereGeometry(0.05, 6, 5), 0x20262c, x + (x > 0 ? -0.09 : 0.09), y + 0.02, z + 0.06);
  }
};

// Færdige figurer i hver stilling: J = jakke, P = bukser, B = støvler, hænder og ansigt.
const FIGURES = Object.fromEntries(
  Object.entries(POSES).map(([poseName, pose]) => [
    poseName,
    {
      J: buildGeometry((builder) => {
        builder.cap(0.3, 0.42, 0, pose.t[0], pose.t[1], SNOW, pose.t[2]);
        for (const side of [-1, 1]) {
          const arm = (side > 0 && pose.a2) || pose.a;
          builder.cap(
            0.11,
            0.42,
            side * arm[0],
            arm[1],
            arm[2] + side * (pose.sw || 0) * 0.16,
            SNOW,
            arm[3] - side * (pose.sw || 0) * 0.75,
            side * arm[4],
          );
        }
        addJacketDetails(builder, pose.t);
      }),
      P: buildGeometry((builder) => {
        for (const side of [-1, 1]) {
          for (const part of [pose.u, pose.l]) {
            builder.cap(
              part === pose.u ? 0.155 : 0.14,
              part[4],
              side * part[0],
              part[1],
              part[2] - side * (pose.sw || 0) * (part === pose.u ? 0.12 : 0.27),
              SNOW,
              part[3] + side * (pose.sw || 0) * 0.42,
              side * (part[5] || 0),
            );
          }
        }
      }),
      B: buildGeometry((builder) => {
        const [y, z] = pose.h;
        for (const side of [-1, 1]) {
          addBoot(builder, side * pose.f[0], 0, pose.f[1] - side * (pose.sw || 0) * 0.36);
          const arm = (side > 0 && pose.a2) || pose.a;
          const forearmLength = 0.34;
          const rx = arm[3] - side * (pose.sw || 0) * 0.75;
          addGlove(
            builder,
            side * (arm[0] + Math.sin(arm[4]) * forearmLength * Math.cos(rx)),
            arm[1] - Math.cos(rx) * forearmLength * Math.cos(arm[4]),
            arm[2] + side * (pose.sw || 0) * 0.16 - Math.sin(rx) * forearmLength,
          );
        }
        addFace(builder, 0, 1.86 + y, 0.02 + z, OPEN_FACE_POSES.has(poseName));
        if (OPEN_FACE_POSES.has(poseName)) {
          builder.rb(0.38, 0.46, 0.22, 0, 1.05, -0.33, 0x39424a, 0.1);
        }
      }),
    },
  ]),
);

// Skæve stillinger bygget af led. Inderside er -x og spejles til den anden side. H hofte, N skuldre, I hoved,
// A: arme [albue, hånd] og l: ben [knæ, fod], først indersiden og så ydersiden. st: stave plantet i hænderne
// Stillinger bygget af led, fx sving, telemark, tricks og cykling.
const JOINT_POSES = {
  carv: {
    H: [-0.2, 0.68, -0.08],
    N: [-0.02, 1.26, 0.3],
    I: [0.07, 1.6, 0.46],
    a: [
      [
        [-0.52, 1, 0.5],
        [-0.62, 0.72, 0.78],
      ],
      [
        [0.5, 1.14, 0.5],
        [0.56, 0.98, 0.84],
      ],
    ],
    l: [
      [
        [-0.46, 0.52, 0.32],
        [-0.26, 0.16, 0.02],
      ],
      [
        [0.1, 0.42, 0.2],
        [0.25, 0.14, 0.02],
      ],
    ],
    st: 0.9,
  },
  kort: {
    H: [-0.14, 0.78, -0.02],
    N: [0.02, 1.42, 0.13],
    I: [0.05, 1.78, 0.21],
    a: [
      [
        [-0.46, 1.16, 0.36],
        [-0.5, 1.16, 0.76],
      ],
      [
        [0.5, 1.12, 0.26],
        [0.56, 0.96, 0.56],
      ],
    ],
    l: [
      [
        [-0.2, 0.46, 0.26],
        [-0.14, 0.15, 0],
      ],
      [
        [0.06, 0.46, 0.22],
        [0.13, 0.15, 0],
      ],
    ],
    st: 0.25,
  },
  tele: {
    H: [-0.02, 0.68, 0],
    N: [0.02, 1.3, 0.13],
    I: [0.03, 1.65, 0.2],
    a: [
      [
        [-0.5, 1.12, 0.34],
        [-0.6, 0.94, 0.66],
      ],
      [
        [0.52, 1.12, 0.2],
        [0.68, 0.92, 0.4],
      ],
    ],
    l: [
      [
        [-0.17, 0.28, 0.2],
        [-0.15, 0.17, -0.44],
      ],
      [
        [0.18, 0.54, 0.56],
        [0.17, 0.15, 0.42],
      ],
    ],
    st: 0.5,
  },
  toe: {
    H: [0, 0.62, 0.02],
    N: [-0.06, 1.06, 0.36],
    I: [-0.12, 1.36, 0.54],
    a: [
      [
        [-0.42, 0.78, 0.62],
        [-0.38, 0.34, 0.86],
      ],
      [
        [0.56, 1.12, 0.2],
        [0.86, 1.1, 0.06],
      ],
    ],
    l: [
      [
        [-0.4, 0.42, 0.3],
        [-0.34, 0.15, 0],
      ],
      [
        [0.4, 0.42, 0.3],
        [0.34, 0.15, 0],
      ],
    ],
  },
  heel: {
    H: [0, 0.56, -0.32],
    N: [-0.04, 1.12, -0.06],
    I: [-0.1, 1.46, 0.06],
    a: [
      [
        [-0.52, 1.02, 0.2],
        [-0.82, 0.96, 0.36],
      ],
      [
        [0.5, 0.98, -0.2],
        [0.78, 0.86, -0.36],
      ],
    ],
    l: [
      [
        [-0.36, 0.52, 0.18],
        [-0.34, 0.15, 0],
      ],
      [
        [0.36, 0.52, 0.18],
        [0.34, 0.15, 0],
      ],
    ],
  },
  fri: {
    H: [0, 0.68, -0.12],
    N: [0, 1.24, 0.14],
    I: [0, 1.58, 0.26],
    a: [
      [
        [-0.52, 1.08, 0.14],
        [-0.72, 0.84, 0.34],
      ],
      [
        [0.52, 1.08, 0.14],
        [0.72, 0.84, 0.34],
      ],
    ],
    l: [
      [
        [-0.32, 0.44, 0.2],
        [-0.24, 0.15, 0],
      ],
      [
        [0.32, 0.44, 0.2],
        [0.24, 0.15, 0],
      ],
    ],
  },
  cykel: {
    H: [0, 1.12, -0.3],
    N: [0, 1.56, 0.08],
    I: [0, 1.9, 0.24],
    a: [
      [
        [-0.46, 1.36, 0.26],
        [-0.35, 1.25, 0.43],
      ],
      [
        [0.46, 1.36, 0.26],
        [0.35, 1.25, 0.43],
      ],
    ],
    l: [
      [
        [-0.2, 0.84, 0.12],
        [-0.17, 0.56, -0.18],
      ],
      [
        [0.2, 0.9, 0.2],
        [0.17, 0.48, 0.06],
      ],
    ],
  },
  grab: {
    H: [0, 0.5, -0.3],
    N: [0, 0.98, 0.08],
    I: [0.02, 1.34, 0.2],
    a: [
      [
        [-0.46, 0.66, 0.2],
        [-0.3, 0.2, 0.3],
      ],
      [
        [0.6, 1.2, 0],
        [0.9, 1.46, -0.1],
      ],
    ],
    l: [
      [
        [-0.3, 0.62, 0.2],
        [-0.22, 0.16, 0],
      ],
      [
        [0.3, 0.62, 0.2],
        [0.22, 0.16, 0],
      ],
    ],
  },
};

// Bygger en figur ud fra leddene. m = -1 spejler den til den anden side.
const buildJointFigure = (joints, mirror) => {
  const jointPoint = (q) => vector3(q[0] * mirror, q[1], q[2]);
  const sideSign = (i) => (i ? 1 : -1);
  const hips = jointPoint(joints.H);
  const shoulders = jointPoint(joints.N);
  const head = jointPoint(joints.I);
  const rotation = new three.Quaternion();
  const addLimb = (builder, radius, from, to, col = SNOW) => {
    const d = to.clone().sub(from);
    const n = d.length();
    builder.add(
      new three.CapsuleGeometry(radius, n, lowPoly ? 1 : 3, lowPoly ? 5 : 8),
      col,
      new three.Matrix4().compose(
        from.clone().add(to).multiplyScalar(0.5),
        rotation.clone().setFromUnitVectors(vector3(0, 1, 0), d.divideScalar(n)),
        vector3(1, 1, 1),
      ),
    );
  };
  return {
    J: buildGeometry((builder) => {
      const d = shoulders.clone().sub(hips).multiplyScalar(0.18);
      addLimb(
        builder,
        0.29,
        hips
          .clone()
          .add(d)
          .add(vector3(0, 0.1, 0)),
        shoulders.clone().sub(d),
      );
      joints.a.forEach((a, i) => {
        const s = shoulders.clone().add(vector3(sideSign(i) * mirror * 0.29, 0.02, 0));
        addLimb(builder, 0.115, s, jointPoint(a[0]));
        addLimb(builder, 0.1, jointPoint(a[0]), jointPoint(a[1]));
      });
      if (!lowPoly) {
        const backLine = shoulders.clone().sub(hips);
        const backLength = backLine.length();
        const jacketMatrix = new three.Matrix4().compose(
          hips
            .clone()
            .add(shoulders)
            .multiplyScalar(0.5)
            .add(vector3(0, 0.05, 0)),
          new three.Quaternion().setFromUnitVectors(vector3(0, 1, 0), backLine.divideScalar(backLength)),
          vector3(0.985, ((backLength * 0.64 - 0.06) / 2 + 0.29) / 0.51, 0.985),
        );
        const q = new ModelBuilder();
        addJacketDetails(q, [0, 0, 0]);
        const jacketGeometry = new three.BufferGeometry();
        jacketGeometry.setAttribute('position', new three.Float32BufferAttribute(q.p, 3));
        jacketGeometry.setAttribute('normal', new three.Float32BufferAttribute(q.n, 3));
        jacketGeometry.applyMatrix4(jacketMatrix);
        builder.p.push(...jacketGeometry.attributes.position.array);
        builder.n.push(...jacketGeometry.attributes.normal.array);
        builder.c.push(...q.c);
      }
    }),
    P: buildGeometry((builder) =>
      joints.l.forEach((l, i) => {
        const s = hips.clone().add(vector3(sideSign(i) * mirror * 0.15, -0.04, 0));
        addLimb(builder, 0.165, s, jointPoint(l[0]));
        addLimb(builder, 0.14, jointPoint(l[0]), jointPoint(l[1]));
      }),
    ),
    B: buildGeometry((builder) => {
      for (const l of joints.l) {
        const f = jointPoint(l[1]);
        addBoot(builder, f.x, f.y - 0.15, f.z + 0.05);
      }
      for (const a of joints.a) {
        const h = jointPoint(a[1]);
        addGlove(builder, h.x, h.y, h.z);
        if (joints.st) {
          builder.beam(
            vector3(h.x, h.y + 0.1, h.z + 0.02),
            vector3(h.x * 1.12, Math.max(0.05, h.y - 0.95), h.z - joints.st),
            0.025,
            0x555c63,
          );
        }
      }
      addFace(builder, head.x, head.y, head.z);
    }),
  };
};

for (const [k, L] of Object.entries(JOINT_POSES)) {
  for (const [m, e] of ['fri', 'grab', 'cykel'].includes(k)
    ? [[1, '']]
    : [
        [1, 'V'],
        [-1, 'H'],
      ]) {
    const M = (L.H[1] + L.N[1]) / 2;
    FIGURES[k + e] = buildJointFigure(L, m);
    POSES[k + e] = {
      t: [M + 0.05, (L.H[2] + L.N[2]) / 2, Math.atan2(L.N[2] - L.H[2], L.N[1] - L.H[1])],
      h: [L.I[1] - 1.86, L.I[2] - 0.02, L.I[0] * m],
    };
  }
}

// En hjelm.
const helmetGeometry = buildGeometry((b) => {
  b.at(new three.SphereGeometry(0.31, 14, 9, 0, 7, 0, 1.75), SNOW, 0, 1.93, -0.02);
  b.at(new three.TorusGeometry(0.3, 0.035, 6, 16), 0xd8dee2, 0, 1.89, -0.02, 0, 0, Math.PI / 2);
  if (!lowPoly) {
    for (const x of [-0.1, 0, 0.1]) {
      b.rb(0.045, 0.03, 0.2, x, 2.205 - Math.abs(x) * 0.35, -0.05, 0x4a535c, 0.012);
    }
  }
});

// En gul refleksvest.
const vestGeometry = buildGeometry((b) => {
  b.at(new three.CapsuleGeometry(0.338, 0.26, 3, lowPoly ? 6 : 16), 0xffe600, 0, 0, 0);
  for (const y of [-0.08, 0.12]) {
    b.cyl(0.348, 0.348, 0.07, 0, y - 0.03, 0, 0xf4f6f7, 16);
  }
});

// Et par parallelle ski.
const skiGeometry = buildGeometry((b) => {
  for (const s of [-1, 1]) {
    b.rb(0.17, 0.07, 2.2, s * 0.2, -0.03, 0.12, SNOW, 0.03);
    b.rb(0.17, 0.07, 0.38, s * 0.2, 0.03, 1.34, SNOW, 0.03, 0, 0, -0.42);
  }
});

// Et par ski i plov.
const plowSkiGeometry = buildGeometry((b) => {
  for (const s of [-1, 1]) {
    b.rb(0.19, 0.07, 1.55, s * 0.4, -0.03, 0.12, SNOW, 0.03, -s * 0.36);
    b.rb(0.19, 0.07, 0.3, s * 0.12, 0.02, 0.9, SNOW, 0.03, -s * 0.36, 0, -0.4);
  }
});

// Telemarkski med den ene foran den anden, i to spejlede udgaver.
const telemarkSkiGeometries = [1, -1].map((m) =>
  buildGeometry((b) => {
    for (const s of [-1, 1]) {
      const z = s * m * 0.42;
      b.rb(0.15, 0.06, 2.1, s * 0.17, -0.03, 0.12 + z, SNOW, 0.03);
      b.rb(0.15, 0.06, 0.38, s * 0.17, 0.03, 1.29 + z, SNOW, 0.03, 0, 0, -0.42);
    }
  }),
);

// Et snowboard.
const snowboardGeometry = buildGeometry((b) => {
  b.rb(0.36, 0.08, 1.7, 0, -0.04, 0, SNOW, 0.04);
  for (const e of [-1, 1]) {
    b.rb(0.36, 0.08, 0.35, 0, 0.02, e * 0.95, SNOW, 0.04, 0, 0, -e * 0.4);
  }
});

// Et par skistave.
const poleGeometry = buildGeometry((b) => {
  for (const s of [-1, 1]) {
    b.cyl(0.025, 0.025, 1.15, s * 0.62, 0, -0.1, 0x555c63, 5, s * 0.12, 0.4);
    b.cyl(0.09, 0.09, 0.03, s * 0.66, 0.1, -0.32, 0x222222, 8);
  }
});

// Sætter en stående person ind i en model.
const addPerson = (b, x, y, z, ry, col) => {
  b.merge(FIGURES.stand.J, x, y, z, ry, new three.Color(col));
  b.merge(FIGURES.stand.P, x, y, z, ry, new three.Color(0x27313c));
  b.merge(FIGURES.stand.B, x, y, z, ry);
  b.merge(helmetGeometry, x, y, z, ry, new three.Color(0xf4f6f7));
};
