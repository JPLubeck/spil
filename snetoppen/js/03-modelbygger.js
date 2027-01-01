/*
  Fælles overflader og ModelBuilder, som samler simple former til én figur.
  box = kasse, rb = kasse med runde kanter, cyl = cylinder, cap = pille, beam = stang, roof = tag, tri = trekant, at = sæt en form ind, geo = den færdige form.
  Her bygges også alpehuset, som de fleste bygninger er lavet af, og ting til dem: skilt, stjerner, pool og bord.
*/

// Modelbygger: samler simple former til én figur med farver
// Laver et punkt i 3D.
const vector3 = (x, y, z) => new three.Vector3(x, y, z);

// Tøvejr: v = højden, sneen er væk under, g = 1 om sommeren.
const THAW = { v: { value: -20 }, g: { value: 0 } };

// Fælles overflade til huse, lifte og ting. Sneen på den kan smelte.
const modelMaterial = new three.MeshLambertMaterial({ vertexColors: true });

// Som den almindelige overflade, men sneen smelter ikke. Til snemænd, isslot og snebunker.
const frozenMaterial = new three.MeshLambertMaterial({ vertexColors: true });

// Overflade til træer. Sneen på grenene kan smelte.
const treeMaterial = new three.MeshLambertMaterial({ vertexColors: true, shadowSide: three.DoubleSide });

// Vinduer: spejler himlen om dagen og viser lys og gardiner om natten.
const windowMaterial = withoutToneMapping(new three.MeshBasicMaterial({ color: 0x6d8ca5 }));

windowMaterial.onBeforeCompile = (s) => {
  s.uniforms.uNat = LIGHT_MAP.n;
  s.uniforms.uHa = sky.material.uniforms.a;
  s.uniforms.uHb = sky.material.uniforms.b;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 wi;varying vec3 vWi;varying vec3 vWq;')
    .replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n' +
        'vWi=wi;{vec4 q=vec4(transformed,1.);\n' +
        '#ifdef USE_INSTANCING\n' +
        'q=instanceMatrix*q;\n' +
        '#endif\n' +
        'vWq=(modelMatrix*q).xyz;}',
    );
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vWi;varying vec3 vWq;uniform float uNat;uniform vec3 uHa,uHb;',
    )
    .replace(
      '#include <opaque_fragment>',
      `{vec3 N=normalize(cross(dFdx(vWq),dFdy(vWq))),E=normalize(cameraPosition-vWq);if(dot(N,E)<0.)N=-N;vec3 R=reflect(-E,N);float fr=pow(1.-max(dot(N,E),0.),3.);
 vec3 hi=mix(uHa*.9,uHb*.75,clamp(R.y*1.6+.25,0.,1.));hi=mix(hi,uHb*.42+uHa*.12,smoothstep(.02,-.25,R.y));float st=smoothstep(.0,.06,sin((vWq.x+vWq.z)*1.1+vWq.y*1.3+E.x*2.))*.08;
 vec3 inde=vec3(.045,.055,.07);vec3 lys=diffuse;float gl=1.;if(vWi.z>0.){float h=vWi.z,u=abs(vWi.x),v=vWi.y,k=fract(h*7.3),aa=fwidth(vWi.x)+.02;float g=smoothstep(mix(.42,.78,k)-aa,mix(.42,.78,k)+aa,u+.10*(1.-v));g=max(g,smoothstep(.80,.86,v)*step(.35,k));if(k>.88)g=smoothstep(.40,.44,v);
  vec3 st9=mix(vec3(.80,.72,.60),mix(vec3(.62,.14,.12),vec3(.80,.78,.72),step(.4,fract(h*13.7))),step(.45,fract(h*3.1)));st9*=.82+.18*sin(vWi.x*34.);inde=mix(mix(inde,vec3(.16,.11,.075),(1.-v)*.55),st9*.62,g);gl=1.-g*.55;
  float til=step(.32,fract(h*5.9));vec3 rum=mix(vec3(1.25,.66,.22),vec3(1.1,.80,.42),fract(h*9.1))*(.62+.5*v);rum=mix(rum,rum*st9*1.25,g);lys=mix(vec3(.028,.036,.062)+hi*.25,rum,til);}
 vec3 dag=mix(inde,hi,clamp(.26+fr*.7,0.,.92)*gl)+hi*st*gl;outgoingLight=mix(dag,lys,vWi.z>0.?smoothstep(.0,.55,uNat):smoothstep(.0,.7,uNat));}
 #include <opaque_fragment>`,
    );
};

// Når den er sand, bygges figurer med få flader til det, der er langt væk.
let lowPoly = false;

// Når den er sand, bygges figurer med ekstra mange flader, fx når man selv kører.
let highPoly = false;

// Samler kasser, kugler og stænger til én figur med farver.
class ModelBuilder {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.r = [];
  }
  add(geometry, col, matrix) {
    this.r.push(this.p.length / 3);
    geometry = geometry.index ? geometry.toNonIndexed() : geometry;
    if (matrix) {
      geometry.applyMatrix4(matrix);
    }
    const positions = geometry.attributes.position.array;
    const n = geometry.attributes.normal.array;
    const c = new three.Color(col);
    for (let i = 0; i < positions.length; i++) {
      this.p.push(positions[i]);
      this.n.push(n[i]);
    }
    for (let i = 0; i < positions.length / 3; i++) {
      this.c.push(c.r, c.g, c.b);
    }
    return this;
  }
  merge(geometry, x, y, z, ry = 0, tint) {
    const matrix = new three.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    const positions = geometry.attributes.position;
    const n = geometry.attributes.normal;
    const c = geometry.attributes.color;
    const v = vector3(0, 0, 0);
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i).applyMatrix4(matrix);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).transformDirection(matrix);
      this.n.push(v.x, v.y, v.z);
      tint
        ? this.c.push(c.getX(i) * tint.r, c.getY(i) * tint.g, c.getZ(i) * tint.b)
        : this.c.push(c.getX(i), c.getY(i), c.getZ(i));
    }
    return this;
  }
  at(geometry, col, x, y, z, ry = 0, rz = 0, rx = 0) {
    if (lowPoly) {
      const q = geometry.parameters || {};
      if (geometry.type === 'SphereGeometry') {
        geometry = new three.SphereGeometry(
          q.radius,
          6,
          4,
          q.phiStart,
          q.phiLength,
          q.thetaStart,
          q.thetaLength,
        );
      } else if (geometry.type === 'TorusGeometry') {
        return this;
      }
    }
    return this.add(
      geometry,
      col,
      new three.Matrix4().compose(
        vector3(x, y, z),
        new three.Quaternion().setFromEuler(new three.Euler(rx, ry, rz)),
        vector3(1, 1, 1),
      ),
    );
  }
  // Trekant med egen farve i hvert hjørne
  tri(a, b, c, ca, cb, cc) {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (const [v, k] of [
      [a, ca],
      [b, cb],
      [c, cc],
    ]) {
      this.p.push(v.x, v.y, v.z);
      this.n.push(n.x, n.y, n.z);
      this.c.push(k.r, k.g, k.b);
    }
    return this;
  }
  // Kasse med runde kanter
  rb(w, h, d, x, y, z, col, e = 0.2, ry = 0, rz = 0, rx = 0) {
    if (lowPoly) {
      return this.box(w, h, d, x, y, z, col, ry, rz, rx);
    }
    e = Math.min(e, w * 0.45, h * 0.45, d * 0.45);
    const s = new three.Shape();
    const a = w / 2 - e;
    const b = h / 2 - e;
    s.moveTo(-a, -b);
    s.lineTo(a, -b);
    s.lineTo(a, b);
    s.lineTo(-a, b);
    const geometry = new three.ExtrudeGeometry(s, {
      depth: d - 2 * e,
      bevelEnabled: true,
      bevelThickness: e,
      bevelSize: e,
      bevelSegments: 3,
      curveSegments: 1,
    });
    geometry.translate(0, 0, -d / 2 + e);
    const positions = geometry.attributes.position;
    const n = geometry.attributes.normal;
    for (let i = 0; i < positions.count; i++) {
      const q = vector3(positions.getX(i), positions.getY(i), positions.getZ(i));
      const c = vector3(clamp(q.x, -a, a), clamp(q.y, -b, b), clamp(q.z, -d / 2 + e, d / 2 - e));
      q.sub(c);
      if (q.lengthSq() > 1e-8) {
        q.normalize();
        n.setXYZ(i, q.x, q.y, q.z);
      }
    }
    return this.at(geometry, col, x, y + h / 2, z, ry, rz, rx);
  }
  cap(r, l, x, y, z, col, rx = 0, rz = 0, ry = 0) {
    return this.at(
      new three.CapsuleGeometry(r, l, highPoly ? 8 : lowPoly ? 1 : 3, highPoly ? 22 : lowPoly ? 5 : 8),
      col,
      x,
      y,
      z,
      ry,
      rz,
      rx,
    );
  }
  box(w, h, d, x, y, z, col, ry, rz, rx) {
    return this.at(new three.BoxGeometry(w, h, d), col, x, y + h / 2, z, ry, rz, rx);
  }
  cyl(r1, r2, h, x, y, z, col, s = 8, rz, rx) {
    return this.at(
      new three.CylinderGeometry(r1, r2, h, lowPoly ? Math.min(s, 5) : s),
      col,
      x,
      y + h / 2,
      z,
      0,
      rz,
      rx,
    );
  }
  beam(a, b, r, col) {
    const d = b.clone().sub(a);
    const q = new three.Quaternion().setFromUnitVectors(vector3(0, 1, 0), d.clone().normalize());
    return this.add(
      new three.CylinderGeometry(r, r, d.length(), 5, 1),
      col,
      new three.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, vector3(1, 1, 1)),
    );
  }
  roof(w, h, d, x, y, z, col, ry = 0) {
    const s = new three.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, h);
    const geometry = new three.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    geometry.translate(0, 0, -d / 2);
    return this.at(geometry, col, x, y, z, ry);
  }
  geo() {
    const geometry = new three.BufferGeometry();
    geometry.setAttribute('position', new three.Float32BufferAttribute(this.p, 3));
    geometry.setAttribute('normal', new three.Float32BufferAttribute(this.n, 3));
    geometry.setAttribute('color', new three.Float32BufferAttribute(this.c, 3));
    return geometry;
  }
}

// Farven på lyst træ.
const WOOD = 0x9a6238;

// Farven på mørkt træ.
const DARK_WOOD = 0x5f3b25;

// Farven på sten.
const STONE = 0x9b9a98;

// Hvid farve til sne.
const SNOW = 0xffffff;

// Farven på pudsede vægge.
const PLASTER = 0xf1e6d2;

// Bygger et alpehus med sten, altaner, vinduer, dør, skorsten og sne på taget.
function chalet(builder, windows, options) {
  if (buildingLook) {
    options = { ...options, col: buildingLook.col, rf: buildingLook.rf };
  }
  if (buildingLook?.tower) {
    for (const s of [-1, 1]) {
      const towerX = (options.x || 0) + (s * options.w) / 2;
      const towerZ = (options.z || 0) + options.d / 2;
      const towerHeight = options.f * 2.3 + 1.6;
      builder.cyl(0.95, 1.05, towerHeight + 4, towerX, -3, towerZ, buildingLook.col, 12);
      builder.at(new three.ConeGeometry(1.45, 3, 12), buildingLook.rf, towerX, towerHeight + 2.5, towerZ);
      builder.at(new three.ConeGeometry(0.8, 1.65, 12), SNOW, towerX, towerHeight + 3.25, towerZ);
      builder.at(new three.SphereGeometry(0.16, 8, 6), 0xf0b323, towerX, towerHeight + 4.1, towerZ);
      for (let i = 0; i < options.f; i++) {
        windows.box(0.5, 0.8, 0.12, towerX, 1.7 + i * 2.3, towerZ + 1, SNOW);
      }
    }
  }
  const {
    w: width,
    d: depth,
    f: floors,
    x = 0,
    z = 0,
    col: wallColor = WOOD,
    base: baseColor = STONE,
    rf: roofColor = DARK_WOOD,
  } = options;
  const floorHeight = 2.3;
  const wallHeight = floors * floorHeight;
  const isWood = buildingLook ? !!buildingLook.wood : wallColor === WOOD || wallColor === 0x7d4b2c;
  const darkColor = '#' + new three.Color(wallColor).multiplyScalar(0.72).getHexString();
  builder.box(width + 0.3, 5.2, depth + 0.3, x, -4, z, baseColor);
  for (let k = 0; k < width * 1.6; k++) {
    builder.rb(
      0.55 + hash(k, 1, 2) * 0.4,
      0.34,
      0.16,
      x - width / 2 + 0.3 + k * (width / (width * 1.6)),
      0.15 + (k % 2) * 0.42,
      z + depth / 2 + 0.17,
      k % 3 ? 0xb4b0aa : 0x84817e,
      0.07,
    );
  }
  builder.box(width, wallHeight, depth, x, 1.1, z, wallColor);
  if (isWood) {
    for (let y = 1.4; y < 1.1 + wallHeight; y += 0.42) {
      builder.box(width + 0.07, 0.07, depth + 0.07, x, y, z, darkColor);
    }
  }
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) {
      builder.box(
        0.28,
        wallHeight,
        0.28,
        x + (s * width) / 2,
        1.1,
        z + (e * depth) / 2,
        isWood ? darkColor : DARK_WOOD,
      );
    }
  }
  const frontWindows = Math.max(1, Math.round(width / 2.2));
  const sideWindows = Math.max(1, Math.round(depth / 2.6));
  for (let i = 1; i < floors; i++) {
    const y = 1.1 + i * floorHeight;
    builder.box(width + 0.9, 0.16, 1.05, x, y - 0.1, z + depth / 2 + 0.45, DARK_WOOD);
    builder.box(width + 0.9, 0.1, 0.12, x, y + 0.82, z + depth / 2 + 0.92, 0x7a4a2b);
    for (let k = 0; k <= width * 2.2; k++) {
      builder.box(
        0.1,
        0.8,
        0.06,
        x - width / 2 - 0.4 + (k * (width + 0.8)) / ((width * 2.2) | 0),
        y,
        z + depth / 2 + 0.92,
        k % 2 ? 0x8a5a35 : 0x7a4a2b,
      );
    }
    builder.rb(width + 0.8, 0.14, 0.3, x, y + 0.9, z + depth / 2 + 0.92, SNOW, 0.06);
    for (let k = 0; k < frontWindows; k++) {
      builder.rb(
        1.1,
        0.26,
        0.24,
        x + (k - (frontWindows - 1) / 2) * (width / frontWindows),
        y + 0.62,
        z + depth / 2 + 1.05,
        k % 2 ? 0xc9302c : 0xe05592,
        0.1,
      );
    }
  }
  const roofBottom = 1.1 + wallHeight;
  const roofHeight = width * 0.3;
  builder.roof(width, roofHeight, depth, x, roofBottom, z, wallColor);
  const roofLength = Math.hypot(width / 2 + 1, (roofHeight * (width / 2 + 1)) / (width / 2));
  const roofAngle = Math.atan2(roofHeight, width / 2);
  for (const s of [-1, 1]) {
    const roofX = x + s * (width / 4 + 0.45);
    const roofY = roofBottom + roofHeight / 2 - 0.28;
    builder.box(roofLength, 0.22, depth + 2, roofX, roofY, z, roofColor, 0, -s * roofAngle);
    builder.rb(
      roofLength - 0.1,
      0.62,
      depth + 1.75,
      roofX + s * 0.04,
      roofY + 0.16,
      z,
      SNOW,
      0.28,
      0,
      -s * roofAngle,
    );
    for (const e of [-1, 1]) {
      builder.box(
        roofLength,
        0.34,
        0.16,
        roofX,
        roofY - 0.1,
        z + e * (depth / 2 + 1),
        0x7a4a2b,
        0,
        -s * roofAngle,
      );
    }
    for (let k = 0; k < depth * 1.3; k++) {
      const icicleLength = 0.3 + hash(k, s, 5) * 0.6;
      builder.at(
        new three.ConeGeometry(0.06, icicleLength, 5),
        0xd8ecfa,
        x + s * (width / 2 + 0.9),
        roofBottom - (roofHeight * 0.9) / (width / 2) - 0.2 - icicleLength / 2 + 0.12,
        z - depth / 2 - 0.6 + k * 0.86,
        0,
        Math.PI,
      );
    }
  }
  builder.cyl(
    0.2,
    0.2,
    depth + 1.6,
    x,
    roofBottom + roofHeight + 0.02 - depth / 2 - 0.8 + depth / 2 + 0.8 - (depth + 1.6) / 2,
    z,
    SNOW,
    8,
    0,
    Math.PI / 2,
  );
  const addWindow = (px, py, pz, onSide) => {
    const facing = !onSide && pz < z ? -1 : 1;
    const wx = onSide ? 0.14 : 1;
    const wz = onSide ? 1 : 0.14;
    windows.box(onSide ? 0.12 : 0.92, 1.1, onSide ? 0.92 : 0.12, px, py, pz, SNOW);
    const offsetX = onSide ? Math.sign(px - x) * 0.05 : 0;
    const offsetZ = onSide ? 0 : 0.05 * facing;
    builder.box(
      onSide ? 0.1 : 1.14,
      0.12,
      onSide ? 1.14 : 0.1,
      px + offsetX,
      py - 0.1,
      pz + offsetZ,
      0xf6efe2,
    );
    builder.box(
      onSide ? 0.1 : 1.14,
      0.1,
      onSide ? 1.14 : 0.1,
      px + offsetX,
      py + 1.1,
      pz + offsetZ,
      0xf6efe2,
    );
    builder.box(
      onSide ? 0.2 : 1.06,
      0.09,
      onSide ? 1.06 : 0.2,
      px + offsetX * 2.6,
      py + 0.02,
      pz + offsetZ * 2.6,
      SNOW,
    );
    builder.box(
      onSide ? 0.1 : 0.07,
      1.1,
      onSide ? 0.07 : 0.1,
      px + offsetX * 1.4,
      py,
      pz + offsetZ * 1.4,
      0xf6efe2,
    );
    for (const s of [-1, 1]) {
      builder.box(
        onSide ? 0.09 : 0.34,
        1.16,
        onSide ? 0.34 : 0.09,
        px + offsetX + (onSide ? 0 : s * 0.72),
        py - 0.03,
        pz + offsetZ + (onSide ? s * 0.72 : 0),
        isWood ? 0x2f6b4c : 0x8a5a35,
      );
    }
  };
  for (let i = 0; i < floors; i++) {
    for (let k = 0; k < frontWindows; k++) {
      const px = x + (k - (frontWindows - 1) / 2) * (width / frontWindows);
      if (i || Math.abs(px - x) > 0.7) {
        addWindow(px, 1.6 + i * floorHeight, z + depth / 2, 0);
      }
    }
    for (let k = 0; k < sideWindows; k++) {
      for (const s of [-1, 1]) {
        addWindow(
          x + (s * width) / 2,
          1.6 + i * floorHeight,
          z + (k - (sideWindows - 1) / 2) * (depth / sideWindows),
          1,
        );
      }
    }
  }
  // Bagsiden: vinduer på alle etager, bagdør, altaner, bjælker, brænde og ting, der hører til
  {
    const backZ = z - depth / 2;
    const beamColor = isWood ? darkColor : 0x7a4a2b;
    const hasDetails = !options.enkel;
    for (let i = 0; i < floors; i++) {
      for (let k = 0; k < frontWindows; k++) {
        const px = x + (k - (frontWindows - 1) / 2) * (width / frontWindows);
        if (i || Math.abs(px - x - width * 0.22) > 0.95) {
          addWindow(px, 1.6 + i * floorHeight, backZ, 0);
        }
      }
    }
    addWindow(x, roofBottom + 0.35, backZ - (!isWood && hasDetails ? 0.14 : 0), 0);
    if (!isWood && hasDetails) {
      builder.roof(width * 0.985, roofHeight * 0.985, 0.14, x, roofBottom + 0.02, backZ - 0.02, WOOD);
      for (let k = 1; k < 5; k++) {
        builder.box(
          width * 0.985 * (1 - k / 5),
          0.06,
          0.06,
          x,
          roofBottom + (roofHeight * k) / 5,
          backZ - 0.12,
          DARK_WOOD,
        );
      }
    }
    for (let i = 1; i <= floors; i++) {
      builder.box(width + 0.16, 0.2, 0.16, x, 1 + i * floorHeight, backZ - 0.06, beamColor);
    }
    if (hasDetails) {
      for (let i = 1; i < floors; i++) {
        if (floors > 2 && i % 2 === 0 && width > 9) {
          continue;
        }
        const y = 1.1 + i * floorHeight;
        const balconyWidth = Math.min(width * 0.62, width - 1.6);
        builder.box(balconyWidth, 0.14, 1, x, y - 0.1, backZ - 0.5, DARK_WOOD);
        builder.box(balconyWidth, 0.1, 0.1, x, y + 0.82, backZ - 0.95, 0x7a4a2b);
        for (let k = 0; k <= balconyWidth * 1.5; k++) {
          builder.box(
            0.1,
            0.8,
            0.06,
            x - balconyWidth / 2 + 0.05 + (k * (balconyWidth - 0.1)) / ((balconyWidth * 1.5) | 0),
            y,
            backZ - 0.95,
            k % 2 ? 0x8a5a35 : 0x7a4a2b,
          );
        }
        for (const s of [-1, 1]) {
          builder.box(0.1, 0.8, 0.9, x + s * (balconyWidth / 2 - 0.05), y, backZ - 0.5, 0x7a4a2b);
        }
        builder.rb(balconyWidth, 0.13, 0.28, x, y + 0.9, backZ - 0.95, SNOW, 0.06);
        for (let k = 0; k < 3; k++) {
          builder.rb(
            balconyWidth / 4,
            0.24,
            0.22,
            x + ((k - 1) * balconyWidth) / 3.2,
            y + 0.6,
            backZ - 1.06,
            (k + i) % 2 ? 0xf0b323 : 0xd3222c,
            0.1,
          );
        }
      }
    }
    const doorX = x + width * 0.22;
    builder.box(1.25, 2, 0.16, doorX, 1.1, backZ - 0.02, 0xf6efe2);
    builder.box(1.02, 1.86, 0.24, doorX, 1.1, backZ - 0.02, isWood ? 0x2f6b4c : 0x5a3520);
    builder.at(new three.SphereGeometry(0.07, 6, 5), 0xf0b323, doorX - 0.34, 2, backZ - 0.18);
    builder.box(1.7, 0.5, 1, doorX, 0.6, backZ - 0.5, STONE);
    builder.box(1.7, 0.4, 0.6, doorX, 0.2, backZ - 1.2, STONE);
    builder.rb(1.9, 0.16, 1.1, doorX, 3.12, backZ - 0.5, roofColor, 0.05, 0, 0, -0.2);
    builder.rb(1.95, 0.18, 1.05, doorX, 3.24, backZ - 0.5, SNOW, 0.07, 0, 0, -0.2);
    windows.at(new three.SphereGeometry(0.16, 8, 6), SNOW, doorX + 0.95, 2.8, backZ - 0.2);
    if (hasDetails) {
      const woodpileX = x - width * 0.27;
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 5 - j; k++) {
          builder.at(
            new three.CylinderGeometry(0.15, 0.15, 0.7, 7),
            k % 2 ? 0xb98a58 : 0x9c6b3c,
            woodpileX - 0.62 + k * 0.31 + j * 0.15,
            0.35 + j * 0.27,
            backZ - 0.5,
            0,
            0,
            Math.PI / 2,
          );
        }
      }
      builder.box(1.9, 0.1, 0.9, woodpileX, 1.3, backZ - 0.5, roofColor, 0, 0, -0.18);
      builder.rb(1.9, 0.16, 0.9, woodpileX, 1.38, backZ - 0.5, SNOW, 0.06, 0, 0, -0.18);
      for (const s of [-1, 1]) {
        builder.box(0.1, 1.3, 0.1, woodpileX + s * 0.9, 0, backZ - 0.85, DARK_WOOD);
      }
      if (width >= 6) {
        for (let k = 0; k < 3; k++) {
          builder.box(
            0.13,
            1.9,
            0.07,
            x + width * 0.44 - k * 0.28,
            0.35,
            backZ - 0.3,
            ['#d3222c', '#1c6fd0', '#f0b323'][(k + (width | 0)) % 3],
            0,
            0,
            0.1,
          );
        }
      }
    }
    for (const s of [-1, 1]) {
      builder.cyl(0.07, 0.07, wallHeight + 0.6, x + s * (width / 2 + 0.02), 0.5, backZ - 0.16, 0x6b7278, 6);
    }
  }
  addWindow(x, roofBottom + 0.35, z + depth / 2, 0);
  builder.box(1.35, 2.05, 0.2, x, 1.1, z + depth / 2, 0xf6efe2);
  builder.box(1.1, 1.9, 0.3, x, 1.1, z + depth / 2, 0x5a3520);
  builder.at(new three.SphereGeometry(0.07, 6, 5), 0xf0b323, x + 0.35, 2, z + depth / 2 + 0.18);
  builder.box(1.8, 0.5, 1.2, x, 0.6, z + depth / 2 + 0.6, STONE);
  builder.rb(2.4, 0.4, 1.6, x, -0.1, z + depth / 2 + 1.1, SNOW, 0.15);
  for (const s of [-1, 1]) {
    builder.rb(0.1, 0.1, 0.3, x + s * 0.95, 2.95, z + depth / 2 + 0.16, 0x27313c, 0.03);
    builder.rb(0.26, 0.08, 0.26, x + s * 0.95, 2.86, z + depth / 2 + 0.3, 0x27313c, 0.03);
    windows.cyl(0.09, 0.11, 0.26, x + s * 0.95, 2.6, z + depth / 2 + 0.3, SNOW, 8);
    builder.rb(0.24, 0.05, 0.24, x + s * 0.95, 2.55, z + depth / 2 + 0.3, 0x27313c, 0.02);
  }
  {
    const rafterCount = Math.max(2, Math.round(depth / 2));
    for (const s of [-1, 1]) {
      for (let k = 0; k <= rafterCount; k++) {
        builder.beam(
          vector3(
            x + (s * width) / 2,
            roofBottom - 0.55,
            z - depth / 2 + 0.2 + (k * (depth - 0.4)) / rafterCount,
          ),
          vector3(
            x + s * (width / 2 + 0.7),
            roofBottom - 0.12 - roofHeight * 0.08,
            z - depth / 2 + 0.2 + (k * (depth - 0.4)) / rafterCount,
          ),
          0.07,
          0x6b4326,
        );
      }
    }
    for (const e of [-1, 1]) {
      builder.rb(
        0.34,
        0.34,
        0.16,
        x,
        roofBottom + roofHeight - 0.1,
        z + e * (depth / 2 + 1.02),
        0x7a4a2b,
        0.05,
      );
    }
  }
  builder.box(0.9, 2.2, 0.9, x + width * 0.22, roofBottom + roofHeight * 0.35, z - depth * 0.2, STONE);
  builder.box(
    1.06,
    0.14,
    1.06,
    x + width * 0.22,
    roofBottom + roofHeight * 0.35 + 1.9,
    z - depth * 0.2,
    0x7d7a76,
  );
  builder.rb(
    1.15,
    0.36,
    1.15,
    x + width * 0.22,
    roofBottom + roofHeight * 0.35 + 2.15,
    z - depth * 0.2,
    SNOW,
    0.14,
  );
}

// Husker, hvor skiltet sidder på det hus, der bygges lige nu.
let signTarget = null;

// Hænger et skilt op på et hus. Teksten kommer på bagefter.
const addSignBoard = (b, x, y, z, col, w = 3) => {
  if (signTarget) {
    signTarget.sk = [x, y, z, w];
  }
  b.rb(w + 0.16, 1.04, 0.14, x, y - 0.07, z - 0.03, 0x4a2e1c, 0.05);
  b.box(w, 0.9, 0.18, x, y, z, col);
  for (const s of [-1, 1]) {
    b.beam(
      vector3(x + s * w * 0.36, y + 0.9, z),
      vector3(x + s * w * 0.36, y + 1.45, z - 0.25),
      0.03,
      0x39424a,
    );
  }
};

// Sætter guldstjerner på et hotel eller en hytte efter dens standard.
const addHotelStars = (b, y, z) => {
  for (let i = 0; i < (buildingUpgrades.std || 0) + 1 && buildingUpgrades.std; i++) {
    b.at(
      new three.CylinderGeometry(0.28, 0.28, 0.1, 5),
      0xf0b323,
      (i - buildingUpgrades.std / 2) * 0.75,
      y + 0.9,
      z,
      0,
      0,
      Math.PI / 2,
    );
  }
};

// Bygger en pool med liggestole.
const addPool = (b, w, z) => {
  b.rb(7, 0.7, 3.4, 0, -0.2, z, 0xd9c3a0, 0.12);
  b.box(6.2, 0.1, 2.6, 0, 0.46, z, 0x39b8cf);
  for (const s of [-1, 1]) {
    b.rb(1.6, 0.3, 0.7, s * 2.2, 0.5, z - 1.4, 0xf4f6f7, 0.1);
  }
};

// Bygger et bord med parasol og to stole.
const addTable = (b, x, z, col) => {
  b.cyl(0.55, 0.55, 0.1, x, 1, z, 0xd9b07a);
  b.cyl(0.06, 0.06, 2.5, x, 0, z, 0x666666, 5);
  b.cyl(0.05, 1.1, 0.55, x, 2.4, z, col, 8);
  for (const s of [-1, 1]) {
    b.box(0.5, 0.55, 0.5, x + s * 0.95, 0, z, 0x7a4a2b);
  }
};
