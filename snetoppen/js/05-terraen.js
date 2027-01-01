/*
  Bjerget med skov og klipper, sneens overflade, tøvejr og højdekort.
  Her jævnes jorden også under lifte og på flade pladser.
  Et træ og en klippe har x, z = sted, s = størrelse, og et træ har r = drejning.
*/

// Terræn
// Selve bjerget.
let terrain;

// Skoven i klynger: hi = flotte træer, lo = enkle træer, c = midten.
let trees = [];

// Alle træer med sted, størrelse og drejning. on = træet kan ses.
let treeList = [];

// Alle klipper samlet i én 3D-figur.
let rocks;

// Alle klipper med sted og størrelse.
let rockList = [];

// Læskuret ved vejen nede i byen.
let busShelter;

// Bjergene i det fjerne, uden for den del man kan bygge på.
let distantMountains;

// Fjerner en ting fra scenen og frigiver hukommelsen.
function removeFromScene(o) {
  if (!o) {
    return;
  }
  scene.remove(o);
  o.traverse?.((m) => {
    if (m.geometry && !m.geometry.userData.fælles) {
      m.geometry.dispose();
    }
  });
}

// Tre forskellige grantræer med mere eller mindre sne.
const treeGeometries = [0, 1, 2].map((v) =>
  buildGeometry((b) => addTree(b, 0, 0, 1, v, [0.62, 0.48, 0.8][v])),
);

// En ujævn klippe med sne på toppen.
const rockGeometry = buildGeometry((builder) => {
  const geometry = new three.IcosahedronGeometry(1, 1);
  const positions = geometry.attributes.position;
  const points = [];
  for (let i = 0; i < positions.count; i++) {
    const v = vector3(positions.getX(i), positions.getY(i), positions.getZ(i));
    const n = 0.72 + noise(v.x * 1.6 + 5, v.y * 1.6 + v.z * 1.3 + 5, 4) * 0.6;
    points.push(vector3(v.x * n * 1.15, v.y * n * 0.85 + 0.25, v.z * n));
  }
  for (let i = 0; i < points.length; i += 3) {
    const [a, c, d] = [points[i], points[i + 1], points[i + 2]];
    const n = c.clone().sub(a).cross(d.clone().sub(a)).normalize();
    const color =
      n.y > 0.55
        ? new three.Color(0xf4f8fc).multiplyScalar(0.92 + hash(i, 3, 1) * 0.08)
        : new three.Color(0x6a6762).multiplyScalar(0.7 + hash(i, 1, 1) * 0.45);
    builder.tri(a, c, d, color, color, color);
  }
});

// Overflader: snekorn og pistemaskinens riller
// Laver et mønster, der får en flad overflade til at se ujævn ud.
function makeNormalMap(size, heightFunction, strength) {
  const heightValues = new Float32Array(size * size);
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const context = bumpCanvas.getContext('2d');
  const imageData = context.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      heightValues[j * size + i] = heightFunction(i / size, j / size);
    }
  }
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const slopeX =
        (heightValues[j * size + ((i + 1) % size)] - heightValues[j * size + ((i + size - 1) % size)]) *
        strength;
      const b =
        (heightValues[((j + 1) % size) * size + i] - heightValues[((j + size - 1) % size) * size + i]) *
        strength;
      const normalLength = Math.hypot(slopeX, b, 1);
      const pixelIndex = (j * size + i) * 4;
      imageData.data[pixelIndex] = ((-slopeX / normalLength) * 0.5 + 0.5) * 255;
      imageData.data[pixelIndex + 1] = ((b / normalLength) * 0.5 + 0.5) * 255;
      imageData.data[pixelIndex + 2] = ((1 / normalLength) * 0.5 + 0.5) * 255;
      imageData.data[pixelIndex + 3] = 255;
    }
  }
  context.putImageData(imageData, 0, 0);
  const texture = new three.CanvasTexture(bumpCanvas);
  texture.wrapS = texture.wrapT = three.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// Bølger, der passer sammen i kanterne, så mønstret kan gentages.
const tilingNoise = (u, v, n, s, m = n) => {
  const x = u * n;
  const y = v * m;
  const i = Math.floor(x);
  const j = Math.floor(y);
  let a = x - i;
  let b = y - j;
  a = a * a * (3 - 2 * a);
  b = b * b * (3 - 2 * b);
  const q = (p, r) => hash((p + n * 9) % n, (r + m * 9) % m, s);
  return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b);
};

// Ujævnheder i den løse sne: bløde driver, som vinden har trukket ud i én retning.
const snowNormalMap = makeNormalMap(
  256,
  (u, v) => {
    const bend = (tilingNoise(u, v, 4, 6) - 0.5) * 0.16;
    const drift = tilingNoise(u, v + bend, 4, 1, 9) + tilingNoise(u, v + bend, 9, 2, 22) * 0.42;
    return drift * 0.9 + tilingNoise(u, v, 30, 3, 46) * 0.13 + tilingNoise(u, v, 90, 4) * 0.05;
  },
  7,
);

// Naturens mønster til grafikkortet: rød = store pletter, grøn = revner og lag i klippen, blå = små pletter.
const NATURE_MAP = { value: null };

{
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  const layered = (u, v, n, s) =>
    tilingNoise(u, v, n, s) * 0.5 +
    tilingNoise(u, v, n * 2, s + 1) * 0.28 +
    tilingNoise(u, v, n * 4, s + 2) * 0.22;
  for (let j = 0, k = 0; j < size; j++) {
    for (let i = 0; i < size; i++, k += 4) {
      const u = i / size;
      const v = j / size;
      const big = layered(u, v, 5, 31);
      const ridge = (n, s, m) => 1 - Math.abs(tilingNoise(u, v, n, s, m) * 2 - 1);
      const layers = ridge(5, 41, 14) * 0.5 + ridge(11, 43, 20) * 0.3 + ridge(34, 47, 52) * 0.2;
      pixels[k] = 255 * clamp(big * 1.6 - 0.3);
      pixels[k + 1] = 255 * clamp(layers * 1.5 - 0.42);
      pixels[k + 2] = 255 * clamp(layered(u, v, 22, 53) * 1.6 - 0.3);
      pixels[k + 3] = 255;
    }
  }
  const t = new three.DataTexture(pixels, size, size, three.RGBAFormat);
  t.wrapS = t.wrapT = three.RepeatWrapping;
  t.magFilter = three.LinearFilter;
  t.minFilter = three.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  NATURE_MAP.value = t;
}

// Maler klippevægge med sne på hylderne, hvor bjerget er stejlt, og bløde farveskift i sneen.
const addRockAndSnowTint = (shader, fragmentCode) => {
  shader.uniforms.uNa = NATURE_MAP;
  return fragmentCode
    .replace('varying vec3 vWp;', 'varying vec3 vWp;uniform sampler2D uNa;float kl=0.;')
    .replace(
      '#include <emissivemap_fragment>',
      '{float ny=dot(normalize(vNormal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz);' +
        'vec3 n1=texture2D(uNa,vWp.xz*.0171).rgb;' +
        'diffuseColor.rgb*=mix(vec3(.90,.945,1.),vec3(1.03,1.015,.985),n1.r);' +
        'vec2 q=vec2((vWp.x+vWp.z)*.032,vWp.y*.058),qx=dFdx(q),qy=dFdy(q);if(ny<.90){' +
        'vec3 n2=textureGrad(uNa,q,qx,qy).rgb,n3=textureGrad(uNa,q*3.3+.37,qx*3.3,qy*3.3).rgb;' +
        'float e=.655-ny+(n1.r-.5)*.16+(n2.g-.5)*.30+(n3.b-.5)*.10;kl=smoothstep(0.,.05,e);' +
        'vec3 st=mix(vec3(.045,.052,.068),vec3(.235,.235,.25),n2.g*.6+n3.g*.5)*mix(.65,1.25,n3.b);' +
        'diffuseColor.rgb=mix(diffuseColor.rgb,st,kl*.94);}}\n#include <emissivemap_fragment>',
    );
};

// Pistemaskinens riller i løjpen.
const groomedNormalMap = makeNormalMap(
  128,
  (u, v) => Math.pow(Math.abs(Math.sin(u * Math.PI * 8)), 0.6) * 0.5 + tilingNoise(u, v, 24, 5) * 0.1,
  5,
);

// Får sneen til at glimte, når man er tæt på.
const addGlitter = (material) => {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\n' +
          'varying vec3 vWp;float hs(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);' +
          'return fract((p.x+p.y)*p.x*7.);}',
      )
      .replace(
        '#include <opaque_fragment>',
        '{vec2 q=floor(vWp.xz*20.);float f=1.-smoothstep(.03,.09,fwidth(vWp.x)+fwidth(vWp.z));' +
          'float k=hs(q);k*=.5+.5*sin(k*90.+cameraPosition.x*.9+cameraPosition.z*.7);' +
          'outgoingLight+=smoothstep(.95,1.,k)*f*.4*directLight.color*.3;}\n' +
          '#include <opaque_fragment>',
      )
      .replace('directLight.color*.3', 'vec3(1.)');
  };
  return material;
};

// Højdekort: farver fra lavt til højt og en kurve for hver 50 m. Styrken er 0, når det er slukket
// Højdekortet: v = tændt, m = højeste punkt, o = hvor kraftige farverne er.
const HEIGHT_OVERLAY = { v: { value: 0 }, m: { value: 100 }, o: { value: 0.45 } };

// Snegrænsen: under højden uS er sneen væk. Uden tøvejr springes det hele over
// Fælles kode til grafikkortet: snegrænsens værdier og tilfældige pletter.
const THAW_SHADER =
  'uniform float uS;uniform float uG;float bar=0.;' +
  'float th(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);' +
  'return fract((p.x+p.y)*p.x*7.);}float tn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);' +
  'return mix(mix(th(i),th(i+vec2(1.,0.)),f.x),mix(th(i+vec2(0.,1.)),th(i+vec2(1.,1.)),f.x),f.y);' +
  '}';

// Får sneen på en overflade til at smelte under snegrænsen. slags fortæller hvilken overflade.
const addThawLayer = (material, snowLine, kind) => {
  const previousHook = kind === 'jord' ? material.onBeforeCompile : null;
  material.onBeforeCompile = (shader) => {
    previousHook?.(shader);
    shader.uniforms.uS = snowLine;
    shader.uniforms.uG = THAW.g;
    let fragmentCode = shader.fragmentShader;
    if (kind !== 'jord') {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n' +
            '{vec4 q=vec4(transformed,1.);\n' +
            '#ifdef USE_INSTANCING\n' +
            'q=instanceMatrix*q;\n' +
            '#endif\n' +
            'vWp=(modelMatrix*q).xyz;}',
        );
      fragmentCode = fragmentCode.replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWp;' + THAW_SHADER,
      );
    } else {
      fragmentCode = fragmentCode.replace('varying vec3 vWp;', 'varying vec3 vWp;' + THAW_SHADER);
    }
    if (kind === 'tag') {
      fragmentCode = fragmentCode.replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n' +
          '#ifndef USE_INSTANCING\n' +
          'if(uS>-14.){float w=min(vColor.r,min(vColor.g,vColor.b)),n=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);' +
          'float k=step(.985,w)*smoothstep(.15,.4,n)*(1.-smoothstep(uS-1.,uS+8.,vWp.y-9.));' +
          'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.066,.058),k);}\n' +
          '#endif',
      );
    } else if (kind === 'træ') {
      fragmentCode = fragmentCode.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n' +
          'if(uS>-14.){float w=min(vColor.r,min(vColor.g,vColor.b));' +
          'float k=smoothstep(.035,.11,w)*(1.-smoothstep(uS-2.,uS+9.,vWp.y-4.+(tn(vWp.xz*.3)-.5)*8.));' +
          'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.2,.085),k);}',
      );
    } else if (kind !== 'sti') {
      fragmentCode = fragmentCode.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n' +
          'if(uS>-14.){vec2 q=vWp.xz;' +
          'bar=1.-smoothstep(uS-6.,uS+6.,vWp.y+(tn(q*.09)-.5)*15.+(tn(q*.5)-.5)*7.);if(bar>0.){' +
          (kind === 'spor'
            ? 'diffuseColor.a*=1.-bar;'
            : 'float a=smoothstep(' +
              (kind === 'løjpe' ? '.18,.62' : '.42,.8') +
              (',tn(q*.07+9.))*(1.-uG*.8);' +
                'vec3 j=mix(mix(vec3(.13,.235,.05),mix(vec3(.12,.30,.045),vec3(.22,.34,.06),tn(q*.03+4.)),uG),vec3(.235,.16,.085),a)*(.8+.4*tn(q*1.6));' +
                'diffuseColor.rgb=mix(diffuseColor.rgb,j*clamp(dot(diffuseColor.rgb,vec3(.36)),.3,1.),bar);')) +
          '}}',
      );
    }
    if (kind === 'jord') {
      fragmentCode = fragmentCode.replace('*f*.4*', '*f*.4*(1.-bar)*(1.-kl)*');
      fragmentCode = addRockAndSnowTint(shader, fragmentCode);
    }
    if (kind === 'tag') {
      fragmentCode = fragmentCode
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n' +
            '#ifndef USE_INSTANCING\n' +
            'if(min(vColor.r,min(vColor.g,vColor.b))<.8)diffuseColor.rgb*=.88+.24*tn(vec2(vWp.x+vWp.z,vWp.y*2.6)*1.9);' +
            '\n' +
            '{vec3 c=vColor;vec3 gN=normalize(cross(dFdx(vWp),dFdy(vWp)));' +
            'float px=fwidth(vWp.x)+fwidth(vWp.y)+fwidth(vWp.z),u=abs(gN.x)>abs(gN.z)?vWp.z:vWp.x,na=1.-smoothstep(.05,.22,px);' +
            'if(na>0.&&abs(gN.y)<.35){if(c.r>c.b*3.&&c.r<.42&&c.r<c.g*3.6){float a=tn(vec2(u*1.1,vWp.y*17.)),e=tn(vec2(u*5.+vWp.y*3.,vWp.y*46.));' +
            'diffuseColor.rgb*=mix(1.,.66+.44*a+.22*e,na);}' +
            'else if(abs(c.r-c.b)<.022&&c.r>=c.b&&c.r>.2&&c.r<.46){float ry=vWp.y/.42,rk=floor(ry),ux=u/.95+.5*mod(rk,2.)+.3*th(vec2(rk,3.));' +
            'vec2 q=vec2(fract(ux),fract(ry));' +
            'float fu=smoothstep(.0,.09,q.x)*smoothstep(1.,.91,q.x)*smoothstep(.0,.16,q.y)*smoothstep(1.,.84,q.y);' +
            'diffuseColor.rgb*=mix(1.,mix(.50,.86+.34*th(vec2(floor(ux),rk)),fu),na);}' +
            'else if(c.b>.3&&min(c.r,c.g)>.4&&c.b<.93){float a=tn(vec2(u,vWp.y)*7.),e=tn(vec2(u,vWp.y)*22.);' +
            'diffuseColor.rgb*=mix(1.,.90+.10*a+.10*e,na);}}}\n' +
            '#endif',
        )
        .replace(
          '#include <opaque_fragment>',
          '{vec3 E=normalize(vViewPosition);' +
            'float hv=smoothstep(.55,.95,min(vColor.r,min(vColor.g,vColor.b)));' +
            'float rm=pow(1.-max(dot(normal,E),0.),3.);' +
            'outgoingLight+=rm*hemisphereLights[0].skyColor*.075*(1.-hv*.6);\n' +
            '#if NUM_DIR_LIGHTS>0\n' +
            'outgoingLight+=pow(max(dot(normal,normalize(E+directionalLights[0].direction)),0.),42.)*directionalLights[0].color*.13*(1.-hv);' +
            '\n' +
            '#endif\n' +
            '}\n' +
            '#include <opaque_fragment>',
        );
    }
    if (kind === 'træ') {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vTy;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTy=position.y;');
      fragmentCode = fragmentCode
        .replace('#include <common>', '#include <common>\nvarying float vTy;')
        .replace(
          '#include <opaque_fragment>',
          '{vec3 E=normalize(vViewPosition);float rm=pow(1.-max(dot(normal,E),0.),2.5);' +
            'outgoingLight*=mix(.60,1.10,smoothstep(.2,6.,vTy))*(.84+.32*tn(vWp.xz*1.9+vWp.y*1.3));' +
            'outgoingLight+=rm*hemisphereLights[0].skyColor*.05;}\n' +
            '#include <opaque_fragment>',
        );
    }
    if (kind === 'jord' || kind === 'løjpe') {
      fragmentCode = fragmentCode.replace(
        '#include <opaque_fragment>',
        '{vec3 E=normalize(vViewPosition);outgoingLight+=pow(1.-max(dot(normal,E),0.),4.)*hemisphereLights[0].skyColor*.05;' +
          (kind === 'løjpe'
            ? 'vec2 gq=floor(vWp.xz*75.);float gf=1.-smoothstep(.012,.045,fwidth(vWp.x)+fwidth(vWp.z));' +
              'float gk=th(gq);gk*=.5+.5*sin(gk*90.+cameraPosition.x*1.3+cameraPosition.z);' +
              'outgoingLight+=smoothstep(.95,1.,gk)*gf*.8*(1.-bar)*min(1.,reflectedLight.directDiffuse.g*1.4);'
            : '') +
          '}\n#include <opaque_fragment>',
      );
    }
    fragmentCode = addLightMap(shader, fragmentCode, kind !== 'tag' && kind !== 'træ');
    if (kind === 'jord') {
      fragmentCode = fragmentCode.replace(
        '*f*.4*(1.-bar)*(1.-kl)*',
        '*f*.4*(1.-bar)*(1.-kl)*min(1.,reflectedLight.directDiffuse.g*1.4)*',
      );
    }
    shader.fragmentShader = fragmentCode;
  };
  material.customProgramCacheKey = () => 'tø' + kind;
  return material;
};

addThawLayer(modelMaterial, THAW.v, 'tag');

addThawLayer(treeMaterial, THAW.v, 'træ');

// Lægger højdekortets farver og kurver oven på sneen.
const addHeightOverlay = (material) => {
  const previousHook = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    previousHook(shader);
    shader.uniforms.uK = HEIGHT_OVERLAY.v;
    shader.uniforms.uM = HEIGHT_OVERLAY.m;
    shader.uniforms.uF = HEIGHT_OVERLAY.o;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'varying vec3 vWp;',
        'varying vec3 vWp;uniform float uK;uniform float uM;uniform float uF;' +
          'vec3 ramp(float t){vec3 a=vec3(.10,.42,.62),b=vec3(.16,.66,.55),c=vec3(.98,.82,.30),d=vec3(.93,.45,.16),e=vec3(.62,.10,.36);' +
          'return t<.25?mix(a,b,t*4.):t<.5?mix(b,c,t*4.-1.):t<.75?mix(c,d,t*4.-2.):mix(d,e,clamp(t*4.-3.,0.,1.));' +
          '}',
      )
      .replace(
        '#include <opaque_fragment>',
        'if(uK>0.){float y=vWp.y;float l=max(dot(outgoingLight,vec3(.33)),.30);' +
          'outgoingLight=mix(outgoingLight,pow(ramp(clamp(y/uM,0.,1.)),vec3(2.2))*(.35+l*1.1),uF*uK);' +
          'float a=y/5.,b=y/20.;float w1=fwidth(a),w2=fwidth(b);' +
          'float k1=1.-smoothstep(.6,1.5,abs(fract(a-.5)-.5)/max(w1,1e-4)),k2=1.-smoothstep(1.1,2.3,abs(fract(b-.5)-.5)/max(w2,1e-4));' +
          'k1*=1.-smoothstep(.25,.6,w1);' +
          'outgoingLight=mix(outgoingLight,vec3(.03,.07,.13),uK*step(.8,y)*max(k1*.38,k2*.72));}\n' +
          '#include <opaque_fragment>',
      );
  };
  return material;
};

// Overfladen på sneen i terrænet.
const snowMaterial = addThawLayer(
  addHeightOverlay(
    addGlitter(
      new three.MeshLambertMaterial({
        vertexColors: true,
        normalMap: snowNormalMap,
        normalScale: new three.Vector2(0.5, 0.5),
      }),
    ),
  ),
  THAW.v,
  'jord',
);

// Bliver ikke brugt.
const spareMatrix = new three.Matrix4();

// Usynlig hjælpefigur, der bruges til at regne sted, drejning og størrelse ud.
const dummyObject = new three.Object3D();

// Gør en ting så lille, at den forsvinder.
const HIDDEN_MATRIX = new three.Matrix4().makeScale(0, 0, 0);

// Terrænet jævnes under hver liftstation, så folk kan stå i kø og komme af på fladt underlag
// Bjergtoppene, højeste først.
let peaks = [];

// Bjergets højeste punkt.
let highestPoint = 100;

// Højeste punkt i det område, man starter med.
let startAreaTop = 100;

// Finder bjergtoppene: steder, hvor intet i nærheden er højere.
function findPeaks() {
  const candidates = [];
  highestPoint = startAreaTop = 0;
  for (let j = 0, k = 0; j <= cellsZ; j++) {
    for (let i = 0; i <= cellsX; i++, k++) {
      const v = heights[k];
      if (v > highestPoint) {
        highestPoint = v;
      }
      if (
        v > startAreaTop &&
        Math.abs(worldLeft + i * CELL_SIZE) <= 240 &&
        worldBack + j * CELL_SIZE >= -360
      ) {
        startAreaTop = v;
      }
    }
  }
  for (let j = 6; j < cellsZ - 6; j += 2) {
    for (let i = 6; i < cellsX - 6; i += 2) {
      const y = heights[j * (cellsX + 1) + i];
      if (y < highestPoint * 0.18) {
        continue;
      }
      let isPeak = true;
      for (let a = 1; a <= 11 && isPeak; a += 2) {
        for (let q = 0; q < 12; q++) {
          const nearX = Math.round(i + Math.cos(q * 0.5236) * a);
          const nearZ = Math.round(j + Math.sin(q * 0.5236) * a);
          if (nearX < 0 || nearZ < 0 || nearX > cellsX || nearZ > cellsZ) {
            continue;
          }
          if (heights[nearZ * (cellsX + 1) + nearX] > y) {
            isPeak = false;
            break;
          }
        }
      }
      if (isPeak) {
        candidates.push({ x: worldLeft + i * CELL_SIZE, z: worldBack + j * CELL_SIZE, y });
      }
    }
  }
  candidates.sort((a, b) => b.y - a.y);
  peaks = [];
  for (const p of candidates) {
    if (
      peaks.length < 26 + (worldWidth * worldDepth - 259200) / 9000 &&
      !peaks.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 27)
    ) {
      peaks.push(p);
    }
  }
  HEIGHT_OVERLAY.m.value = highestPoint;
}

// Sneen under en løjpe sænkes en anelse i billedet, så klipper og bump ikke stikker op gennem den
// Sænker sneen lidt under løjperne, så klipper og bump ikke stikker op gennem dem.
function lowerSnowUnderPistes(pistes) {
  const positions = terrain.geometry.attributes.position;
  const vertexValues = positions.array;
  for (let i = 0; i < heights.length; i++) {
    vertexValues[i * 3 + 1] = heights[i];
  }
  for (const piste of pistes) {
    const halfWidth = (piste.w || PISTE_WIDTH) / 2 - 0.3;
    for (const point of piste.s) {
      const firstX = Math.floor((point.x - halfWidth - worldLeft) / CELL_SIZE);
      const lastX = Math.ceil((point.x + halfWidth - worldLeft) / CELL_SIZE);
      const firstZ = Math.floor((point.z - halfWidth - worldBack) / CELL_SIZE);
      const lastZ = Math.ceil((point.z + halfWidth - worldBack) / CELL_SIZE);
      for (let j = Math.max(0, firstZ); j <= Math.min(cellsZ, lastZ); j++) {
        for (let i = Math.max(0, firstX); i <= Math.min(cellsX, lastX); i++) {
          const vertexX = worldLeft + i * CELL_SIZE;
          const vertexZ = worldBack + j * CELL_SIZE;
          if ((vertexX - point.x) ** 2 + (vertexZ - point.z) ** 2 < halfWidth * halfWidth) {
            const vertexIndex = j * (cellsX + 1) + i;
            vertexValues[vertexIndex * 3 + 1] = heights[vertexIndex] - 1.3;
          }
        }
      }
    }
  }
  positions.needsUpdate = true;
}

// Terrænet, som det så ud, før noget blev jævnet.
let originalHeights = new Float32Array(heights.length);

// Husker, hvad der er jævnet, så det kun regnes om ved ændringer.
let lastPadKey = '';

// Jævner jorden ved liftstationer og på de pladser, spilleren har gjort flade.
function flattenGround(liftPads, flatAreas = []) {
  const padKey =
    liftPads.map((p) => p.map((v) => v.toFixed(1)).join()).join('|') +
    (flatAreas.length
      ? '#' +
        flatAreas
          .map((flatArea) => [flatArea.x, flatArea.z, flatArea.r, flatArea.y].map((v) => v.toFixed(2)).join())
          .join('|')
      : '');
  if (padKey === lastPadKey) {
    return false;
  }
  lastPadKey = padKey;
  heights.set(originalHeights);
  for (const flatArea of flatAreas) {
    const reach = flatArea.r + 1.4 + flatArea.w;
    const centerX = Math.floor((flatArea.x - worldLeft) / CELL_SIZE);
    const centerZ = Math.floor((flatArea.z - worldBack) / CELL_SIZE);
    const cellReach = Math.ceil(reach / CELL_SIZE) + 1;
    for (let j = Math.max(0, centerZ - cellReach); j <= Math.min(cellsZ, centerZ + cellReach); j++) {
      for (let i = Math.max(0, centerX - cellReach); i <= Math.min(cellsX, centerX + cellReach); i++) {
        const distance = Math.hypot(
          worldLeft + i * CELL_SIZE - flatArea.x,
          worldBack + j * CELL_SIZE - flatArea.z,
        );
        if (distance > reach) {
          continue;
        }
        let blend = clamp((reach - distance) / flatArea.w);
        blend = blend * blend * (3 - 2 * blend);
        const vertexIndex = j * (cellsX + 1) + i;
        heights[vertexIndex] += (flatArea.y - heights[vertexIndex]) * blend;
      }
    }
  }
  const targetHeights = liftPads.map((p) => heightAt(p[0], p[1]));
  liftPads.forEach(([x, z, padRadius], padIndex) => {
    const reach = padRadius + 9;
    const centerX = Math.floor((x - worldLeft) / CELL_SIZE);
    const centerZ = Math.floor((z - worldBack) / CELL_SIZE);
    const cellReach = Math.ceil(reach / CELL_SIZE) + 1;
    for (let j = Math.max(0, centerZ - cellReach); j <= Math.min(cellsZ, centerZ + cellReach); j++) {
      for (let i = Math.max(0, centerX - cellReach); i <= Math.min(cellsX, centerX + cellReach); i++) {
        const distance = Math.hypot(worldLeft + i * CELL_SIZE - x, worldBack + j * CELL_SIZE - z);
        if (distance > reach) {
          continue;
        }
        let blend = clamp((reach - distance) / 9);
        blend = blend * blend * (3 - 2 * blend);
        const vertexIndex = j * (cellsX + 1) + i;
        heights[vertexIndex] += clamp(targetHeights[padIndex] - heights[vertexIndex], -3, 3) * blend;
      }
    }
  });
  const p = terrain.geometry.attributes.position;
  for (let i = 0; i < heights.length; i++) {
    p.array[i * 3 + 1] = heights[i];
  }
  p.needsUpdate = true;
  terrain.geometry.computeVertexNormals();
  return true;
}

// Bygger hele skistedet: bjerg, skov, klipper og fjerne fjelde.
function buildWorld(id, areas = []) {
  setWorldSize(areas);
  resort = RESORTS[id];
  [terrain, rocks, busShelter, distantMountains].forEach(removeFromScene);
  for (const t of trees) {
    scene.remove(t.hi);
    scene.remove(t.lo);
  }
  trees = [];
  for (let j = 0, k = 0; j <= cellsZ; j++) {
    for (let i = 0; i <= cellsX; i++, k++) {
      heights[k] = naturalHeight(worldLeft + i * CELL_SIZE, worldBack + j * CELL_SIZE, id);
    }
  }
  originalHeights.set(heights);
  lastPadKey = '';
  findPeaks();
  const p = new Float32Array(heights.length * 3);
  const c = new Float32Array(heights.length * 3);
  const triangles = [];
  const vertexColor = new three.Color();
  const lightSnow = new three.Color(0xfbfdff);
  const shadedSnow = new three.Color(0xc9dcf0);
  const rockColor = new three.Color(0x7b7f88);
  const uv = new Float32Array(heights.length * 2);
  for (let j = 0, k = 0; j <= cellsZ; j++) {
    for (let i = 0; i <= cellsX; i++, k++) {
      const x = worldLeft + i * CELL_SIZE;
      const z = worldBack + j * CELL_SIZE;
      const s = slopeAt(x, z);
      p.set([x, heights[k], z], k * 3);
      vertexColor
        .copy(lightSnow)
        .lerp(shadedSnow, clamp((s - 0.1) * 0.6 + (layeredNoise(x / 16, z / 16, 7) - 0.5) * 0.3));
      {
        const heightNear = (a, b) =>
          heights[clamp(j + b, 0, cellsZ) * (cellsX + 1) + clamp(i + a, 0, cellsX)];
        const q = 5;
        const neighbourDifference =
          (heightNear(q, 0) +
            heightNear(-q, 0) +
            heightNear(0, q) +
            heightNear(0, -q) +
            heightNear(3, 3) +
            heightNear(-3, 3) +
            heightNear(3, -3) +
            heightNear(-3, -3)) /
            8 -
          heights[k];
        const o = clamp(1 - neighbourDifference * 0.13, 0.74, 1.06);
        vertexColor.r *= o * o;
        vertexColor.g *= lerp(o * o, o, 0.5);
        vertexColor.b *= o;
        uv[k * 2] = x / 15;
        uv[k * 2 + 1] = z / 15;
      }
      c.set([vertexColor.r, vertexColor.g, vertexColor.b], k * 3);
      if (i < cellsX && j < cellsZ) {
        triangles.push(k, k + cellsX + 1, k + 1, k + 1, k + cellsX + 1, k + cellsX + 2);
      }
    }
  }
  const geometry = new three.BufferGeometry();
  geometry.setAttribute('position', new three.BufferAttribute(p, 3));
  geometry.setAttribute('color', new three.BufferAttribute(c, 3));
  geometry.setAttribute('uv', new three.BufferAttribute(uv, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  // Terrænet deles i felter, så kun det, man kan se, bliver tegnet
  terrain = new three.Group();
  terrain.geometry = geometry;
  {
    const chunkCells = 60;
    for (let j = 0; j < cellsZ; j += chunkCells) {
      for (let i = 0; i < cellsX; i += chunkCells) {
        const e = new three.BufferGeometry();
        for (const n in geometry.attributes) {
          e.setAttribute(n, geometry.attributes[n]);
        }
        const q = [];
        let lo = 1e9;
        let hi = -1e9;
        const j1 = Math.min(cellsZ, j + chunkCells);
        const i1 = Math.min(cellsX, i + chunkCells);
        for (let b = j; b < j1; b++) {
          for (let a = i; a < i1; a++) {
            const k = b * (cellsX + 1) + a;
            q.push(k, k + cellsX + 1, k + 1, k + 1, k + cellsX + 1, k + cellsX + 2);
            const v = heights[k];
            if (v < lo) {
              lo = v;
            }
            if (v > hi) {
              hi = v;
            }
          }
        }
        e.setIndex(q);
        const x0 = worldLeft + i * CELL_SIZE;
        const x1 = worldLeft + i1 * CELL_SIZE;
        const z0 = worldBack + j * CELL_SIZE;
        const z1 = worldBack + j1 * CELL_SIZE;
        e.boundingSphere = new three.Sphere(
          vector3((x0 + x1) / 2, (lo + hi) / 2, (z0 + z1) / 2),
          Math.hypot((x1 - x0) / 2, (hi - lo) / 2 + 12, (z1 - z0) / 2) + 4,
        );
        const m = new three.Mesh(e, snowMaterial);
        m.renderOrder = 0.5;
        m.receiveShadow = true;
        terrain.add(m);
      }
    }
  }
  scene.add(terrain);
  treeList = [];
  const newRocks = [];
  for (let n = 0; n < 30000 && treeList.length < 3300; n++) {
    const x = -236 + hash(n, 1, resort.seed) * 472;
    const z = -356 + hash(n, 2, resort.seed) * 532;
    const h = heightAt(x, z);
    const t = h / (resort.H * 1.3);
    const forestNoise = noise(x / 17, z / 17, resort.seed + 9);
    if (z > 50 && z < 111 && Math.abs(x) < 88) {
      continue;
    }
    if (z > 93 && z < 107) {
      continue;
    }
    if (z > 50 && Math.abs(x) < 190 && z < 158 && forestNoise < 0.72) {
      continue;
    }
    if (
      t < resort.treeline &&
      forestNoise > 0.5 + t * 0.22 - (z > 150 || Math.abs(x) > 205 ? 0.25 : 0) &&
      slopeAt(x, z) < 1
    ) {
      treeList.push({ x, z, s: 0.65 + hash(n, 3, 1) * 0.75, r: hash(n, 4, 1) * 6 });
    } else if (t > 0.3 && newRocks.length < 300 && hash(n, 5, 2) < 0.05) {
      newRocks.push({ x, z, s: 0.6 + hash(n, 6, 2) * 1.5 });
    }
  }
  // Skov og klipper i de nye områder
  if (worldWidth * worldDepth > 259200) {
    const treeLimit = treeList.length + (worldWidth * worldDepth - 259200) / 110;
    const rockLimit = newRocks.length + (worldWidth * worldDepth - 259200) / 1300;
    for (let n = 0; n < 60000 && treeList.length < treeLimit; n++) {
      const x = worldLeft + 4 + hash(n, 21, resort.seed) * (worldWidth - 8);
      const z = worldBack + 4 + hash(n, 22, resort.seed) * (worldDepth - 8);
      if (Math.abs(x) < 238 && z > -358) {
        continue;
      }
      if (z > 90 && z < 110) {
        continue;
      }
      const h = heightAt(x, z);
      const t = h / (resort.H * 1.3);
      const forestNoise = noise(x / 17, z / 17, resort.seed + 9);
      if (t < resort.treeline && forestNoise > 0.54 + t * 0.22 && slopeAt(x, z) < 1) {
        treeList.push({ x, z, s: 0.65 + hash(n, 23, 1) * 0.75, r: hash(n, 24, 1) * 6 });
      } else if (t > 0.3 && newRocks.length < rockLimit && hash(n, 25, 2) < 0.05) {
        newRocks.push({ x, z, s: 0.6 + hash(n, 26, 2) * 1.5 });
      }
    }
  }
  const treeChunks = {};
  treeList.forEach((t, i) => {
    const k = Math.floor((t.x - worldLeft) / 60) + '_' + Math.floor((t.z - worldBack) / 60);
    (treeChunks[k] = treeChunks[k] || []).push(i);
  });
  Object.values(treeChunks).forEach((treeIds, v) => {
    const hi = new three.InstancedMesh(treeGeometries[v % 3], treeMaterial, treeIds.length);
    const lo = new three.InstancedMesh(farTreeGeometry, treeMaterial, treeIds.length);
    const boundingBox = new three.Box3();
    treeIds.forEach((i, k) => {
      const t = treeList[i];
      t.y = heightAt(t.x, t.z);
      t.m = hi;
      t.k = k;
      hi.setColorAt(k, vertexColor.setHSL(0.22 + hash(i, 2, 1) * 0.18, 0.16, 0.78 + hash(i, 1, 1) * 0.22));
      setTreeVisible(i, true);
      boundingBox.expandByPoint(vector3(t.x, t.y, t.z));
      boundingBox.expandByPoint(vector3(t.x, t.y + 9, t.z));
    });
    lo.instanceMatrix = hi.instanceMatrix;
    lo.instanceColor = hi.instanceColor;
    const boundingSphere = boundingBox.getBoundingSphere(new three.Sphere());
    boundingSphere.radius += 4;
    for (const m of [hi, lo]) {
      m.boundingSphere = boundingSphere;
      m.castShadow = true;
      scene.add(m);
    }
    hi.receiveShadow = true;
    trees.push({ hi, lo, c: boundingSphere.center });
  });
  rockList = newRocks;
  rocks = new three.InstancedMesh(rockGeometry.clone(), modelMaterial, Math.max(1, newRocks.length));
  rocks.castShadow = rocks.receiveShadow = true;
  rocks.frustumCulled = false;
  newRocks.forEach((q, i) => setRockVisible(i, true));
  scene.add(rocks);
  // Fjelde i det fjerne
  {
    const n = 84;
    const mountainArea = 1700;
    const p = [];
    const mountainColors = [];
    const triangles = [];
    const uv = [];
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const x = (i / n - 0.5) * mountainArea;
        const z = (j / n - 0.5) * mountainArea - 90;
        const edgeX = clamp(x, worldLeft + 1, -worldLeft - 1);
        const edgeZ = clamp(z, worldBack + 1, worldBack + worldDepth - 1);
        const q = Math.hypot(x - edgeX, z - edgeZ);
        const frontFade = clamp((60 - z) / 150, 0.12, 1);
        const ridge = 1 - Math.abs(noise(x / 75 + 9, z / 75 + 9, resort.seed) * 2 - 1);
        const y =
          q === 0
            ? heightAt(edgeX, edgeZ) - 3
            : Math.max(
                0,
                heightAt(edgeX, edgeZ) * clamp(1 - q / 160, 0.25, 1) -
                  1 +
                  Math.pow(q / 120, 1.3) *
                    (id === 'arlberg' ? 62 : id === 'trysil' ? 24 : 15) *
                    (0.35 + ridge) *
                    frontFade *
                    clamp(1.7 - q / 420, 0.4, 1),
              );
        p.push(x, y, z);
        const s = clamp((ridge - 0.55) * 1.4) * (id === 'arlberg' ? 0.55 : 0.12) * clamp(q / 80);
        vertexColor.copy(lightSnow).lerp(shadedSnow, 0.3).lerp(rockColor, s * 0.5);
        mountainColors.push(vertexColor.r, vertexColor.g, vertexColor.b);
        uv.push(x / 15, z / 15);
        if (i < n && j < n) {
          const nextX = ((i + 1) / n - 0.5) * mountainArea;
          const nextZ = ((j + 1) / n - 0.5) * mountainArea - 90;
          if (!(
            x > worldLeft + 3 &&
            nextX < -worldLeft - 3 &&
            z > worldBack + 3 &&
            nextZ < worldBack + worldDepth - 3
          )) {
            const k = j * (n + 1) + i;
            triangles.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
          }
        }
      }
    }
    const o = new three.BufferGeometry();
    o.setAttribute('position', new three.Float32BufferAttribute(p, 3));
    o.setAttribute('color', new three.Float32BufferAttribute(mountainColors, 3));
    o.setAttribute('uv', new three.Float32BufferAttribute(uv, 2));
    o.setIndex(triangles);
    o.computeVertexNormals();
    distantMountains = new three.Mesh(o, snowMaterial);
    scene.add(distantMountains);
  }
  busShelter = new three.Group();
  const b = new ModelBuilder();
  b.box(9, 0.25, 3, -7, 3, 94.5, 0x44525c);
  b.box(8.8, 0.4, 2.8, -7, 3.25, 94.5, SNOW);
  for (const x of [-11, -3]) {
    b.box(0.2, 3, 0.2, x, 0, 95.5, 0x44525c);
  }
  b.box(8, 2.2, 0.1, -7, 0.5, 95.8, 0x9fc4d8);
  b.box(6, 0.5, 0.7, -7, 0, 95, 0x8a5a35);
  const shelterMesh = new three.Mesh(b.geo(), modelMaterial);
  shelterMesh.receiveShadow = shelterMesh.castShadow = true;
  busShelter.add(shelterMesh);
  scene.add(busShelter);
}

// Viser eller skjuler et træ.
function setTreeVisible(i, on) {
  const t = treeList[i];
  const m = t.m;
  if (on) {
    dummyObject.position.set(t.x, t.y - 0.2, t.z);
    dummyObject.rotation.set(0, t.r, 0);
    dummyObject.scale.set(t.s, t.s * (1.02 + hash(i, 9, 1) * 0.25), t.s);
    dummyObject.updateMatrix();
    m.setMatrixAt(t.k, dummyObject.matrix);
  } else {
    m.setMatrixAt(t.k, HIDDEN_MATRIX);
  }
  t.on = on;
  m.instanceMatrix.needsUpdate = true;
}

// Viser eller skjuler en klippe.
function setRockVisible(i, on) {
  const q = rockList[i];
  if (on) {
    dummyObject.position.set(q.x, heightAt(q.x, q.z) - 0.1, q.z);
    dummyObject.rotation.set(0, q.s * 9, 0);
    dummyObject.scale.set(q.s * (1 + hash(i, 1, 4) * 0.5), q.s * (0.7 + hash(i, 2, 4) * 0.6), q.s);
    dummyObject.updateMatrix();
    rocks.setMatrixAt(i, dummyObject.matrix);
  } else {
    rocks.setMatrixAt(i, HIDDEN_MATRIX);
  }
  q.on = on;
  rocks.instanceMatrix.needsUpdate = true;
}
