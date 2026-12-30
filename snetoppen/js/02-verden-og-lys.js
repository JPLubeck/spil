/*
  Verdens størrelse, de tre skisteder og formen på deres bjerge. Her er også skærm, sollys, himmel og lyskort.
  x går fra vest mod øst, y er højden, og z går fra bjerget (minus) ned mod byen (plus).
  Skistedernes felter: H = bjergets højde, pow = hvor brat det stiger, seed = tilfældighed, treeline = trægrænse.
*/

// Verden: terræn, 3D-modeller, lys og kamera
// Kort navn til 3D-biblioteket Three.js.
const three = THREE;

// Terrænet er delt i felter på 2 meter.
const CELL_SIZE = 2;

// Verdens bredde i meter. Vokser, når dalene mod øst eller vest købes.
let worldWidth = 480;

// Verdens dybde i meter.
let worldDepth = 540;

// Antal terrænfelter på tværs.
let cellsX = (worldWidth / CELL_SIZE) | 0;

// Antal terrænfelter fra byen og op bag bjerget.
let cellsZ = (worldDepth / CELL_SIZE) | 0;

// Verdens venstre kant.
let worldLeft = -worldWidth / 2;

// Verdens bageste kant, bag bjerget. Byen ligger omkring z = 50-110.
let worldBack = -360;

// Oplåste områder gør verden større. Den, der ikke har købt noget, betaler ikke for det i ydeevne
// Sætter verdens størrelse efter de områder, der er købt.
function setWorldSize(o) {
  worldWidth = o.includes('vest') || o.includes('øst') ? 720 : 480;
  worldBack = o.includes('gletsjer') ? -700 : o.includes('nord') ? -540 : -360;
  worldDepth = 180 - worldBack;
  cellsX = (worldWidth / CELL_SIZE) | 0;
  cellsZ = (worldDepth / CELL_SIZE) | 0;
  worldLeft = -worldWidth / 2;
  const n = (cellsX + 1) * (cellsZ + 1);
  if (heights.length !== n || originalHeights.length !== n) {
    heights = new Float32Array(n);
    originalHeights = new Float32Array(n);
  }
}

// Holder et tal mellem en mindste og en største værdi.
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// Finder et tal mellem a og b. t = 0 giver a, t = 1 giver b.
const lerp = (a, b, t) => a + (b - a) * t;

// Tilfældigt tal. Med ét tal fra 0 op til det, med to tal imellem dem.
const randomRange = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

// De tre skisteder: navn, tekst, omrids til menuen og bjergets form.
const RESORTS = {
  arlberg: {
    name: 'Arlberg',
    sub: 'Østrig. Højt og stejlt, inspireret af St. Anton',
    path: 'M0 48 12 30 22 34 38 4 48 20 58 12 70 30 84 24V48Z',
    H: 80,
    pow: 1.5,
    seed: 3,
    sky: 0xbfdcf0,
    treeline: 0.5,
  },
  salen: {
    name: 'Sälen',
    sub: 'Sverige. Lave, brede fjelde. God til begyndere',
    path: 'M0 48V38Q22 20 42 24T84 32V48Z',
    H: 32,
    pow: 1.1,
    seed: 11,
    sky: 0xd3e3ea,
    treeline: 0.72,
  },
  trysil: {
    name: 'Trysil',
    sub: 'Norge. Ét stort, rundt fjeld med løjper hele vejen',
    path: 'M0 48Q14 42 24 24T44 8T64 26T84 46V48Z',
    H: 54,
    pow: 1.2,
    seed: 23,
    sky: 0xc8dfee,
    treeline: 0.6,
  },
};

// Det skisted, der spilles på nu.
let resort = RESORTS.arlberg;

// Terrænets højde i hvert punkt, række for række.
let heights = new Float32Array((cellsX + 1) * (cellsZ + 1));

// Tilfældigt tal ud fra et sted. Samme sted giver altid samme tal.
const hash = (x, y, s) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

// Bløde, tilfældige bølger mellem 0 og 1.
function noise(x, y, s) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  let u = x - i;
  let v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return lerp(
    lerp(hash(i, j, s), hash(i + 1, j, s), u),
    lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), u),
    v,
  );
}

// Store, mellemstore og små bølger lagt oven i hinanden, så det ligner natur.
const layeredNoise = (x, y, s) =>
  noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 1) * 0.3 + noise(x * 4.3, y * 4.3, s + 2) * 0.15;

// Den forreste del er den samme som før (så gamle skisteder passer). Bagved og til siderne fortsætter bjerget
// Regner bjergets form ud: højden i et punkt, før spilleren har bygget noget.
function naturalHeight(x, z, id) {
  const climb = clamp((54 - z) / 150, 0, 1.12);
  const seed = resort.seed;
  const behindStart = Math.pow(clamp((-78 - z) / 240), 1.15);
  const sideDistance = Math.abs(x);
  let height;
  const hill = (hillX, hillZ, hillHeight, hillWidth) =>
    Math.exp(-((x - hillX) ** 2 + (z - hillZ) ** 2) / (hillWidth * hillWidth * 2)) * hillHeight;
  if (id === 'trysil') {
    const stretchedX = sideDistance < 80 ? sideDistance : 80 + (sideDistance - 80) * 0.42;
    const peakDistance = Math.hypot(stretchedX * 0.92, Math.max(z + 92, (z + 92) * 0.12));
    height = resort.H * Math.pow(clamp(1 - peakDistance / 150), 1.05) * 1.25;
    height = Math.min(height, resort.H * 0.92 + height * 0.08);
    height *= clamp(climb * 1.7);
    height += behindStart * 46 + hill(-20, -255, 34, 85) * clamp(behindStart * 4);
  } else if (id === 'salen') {
    height = resort.H * Math.pow(climb, resort.pow) * (0.78 + 0.42 * noise(x / 60 + 4, 1, seed));
    height = height > 25 ? 25 + (height - 25) * 0.5 : height;
    height +=
      behindStart * 24 + (hill(-130, -250, 20, 60) + hill(110, -290, 24, 70)) * clamp(behindStart * 4);
  } else {
    const peakHeight =
      Math.exp(-((x - 12) ** 2 + (z + 98) ** 2) / 1500) * 24 +
      Math.exp(-((x + 68) ** 2 + (z + 84) ** 2) / 900) * 17 +
      Math.exp(-((x - 84) ** 2 + (z + 70) ** 2) / 900) * 14;
    height =
      resort.H * 0.8 * Math.pow(climb, resort.pow) * (0.82 + 0.3 * noise(x / 38, z / 60, seed)) +
      peakHeight * climb * climb;
    height +=
      behindStart * 62 +
      (hill(-95, -272, 46, 60) +
        hill(18, -325, 58, 66) +
        hill(125, -262, 42, 58) +
        hill(200, -325, 46, 60) +
        hill(-195, -315, 42, 60)) *
        clamp(behindStart * 3.5);
    height +=
      Math.abs(layeredNoise(x / 20, z / 20, seed + 5) - 0.5) *
      44 *
      Math.pow(clamp(climb - 0.52), 1.25) *
      1.6 *
      lerp(1, 0.18, clamp((-88 - z) / 55));
  }
  height += (layeredNoise(x / 26, z / 26, seed) - 0.42) * clamp(climb * 5) * (id === 'salen' ? 3.5 : 6);
  height +=
    (noise(x / 70 + 3, z / 70, seed + 6) - 0.5) *
    clamp((sideDistance - 100) / 40) *
    clamp(climb * 2) *
    (id === 'salen' ? 10 : 22);
  if (z > 164) {
    height += (z - 164) * 0.05 * layeredNoise(x / 14, z / 14, seed) * 4;
  }
  // Nye områder: sidedale mod øst og vest, højfjeld og gletsjer bagved
  const sideValley = clamp((sideDistance - 236) / 70);
  const northArea = clamp((-356 - z) / 60);
  const resortScale = id === 'arlberg' ? 1 : id === 'salen' ? 0.42 : 0.64;
  if (sideValley) {
    height +=
      sideValley *
      resortScale *
      (hill(-326, -140, 50, 46) +
        hill(-318, -275, 62, 54) +
        hill(318, -120, 44, 48) +
        hill(326, -262, 66, 56)) *
      clamp((45 - z) / 60);
  }
  if (northArea) {
    height +=
      northArea *
      resortScale *
      (hill(-120, -458, 56, 60) +
        hill(58, -436, 40, 48) +
        hill(176, -486, 62, 58) +
        hill(-205, -500, 40, 55) +
        hill(-10, -560, 44, 74) +
        hill(48, -636, 58, 86) +
        hill(-150, -628, 64, 68) +
        hill(200, -640, 46, 60) -
        17 * Math.exp(-(((z + 396 + 20 * Math.sin(x / 52 + 1)) / 30) ** 2)) -
        15 * Math.exp(-(((z + 548 + 18 * Math.sin(x / 44)) / 26) ** 2)) +
        Math.abs(noise(x / 52, z / 46, seed + 15) - 0.5) * 34 +
        (layeredNoise(x / 30, z / 30, seed + 16) - 0.5) * 11 +
        20 * clamp((-500 - z) / 120) +
        (noise(x / 85, z / 70, seed + 17) - 0.5) * 30);
  }
  return Math.max(0, height);
}

// Terrænets højde på et sted, også midt mellem to målepunkter.
function heightAt(x, z) {
  let fx = clamp((x - worldLeft) / CELL_SIZE, 0, cellsX - 0.001);
  let fz = clamp((z - worldBack) / CELL_SIZE, 0, cellsZ - 0.001);
  const i = fx | 0;
  const j = fz | 0;
  fx -= i;
  fz -= j;
  const k = j * (cellsX + 1) + i;
  const a = heights[k];
  const b = heights[k + 1];
  const c = heights[k + cellsX + 1];
  const d = heights[k + cellsX + 2];
  return fx + fz < 1 ? a + fx * (b - a) + fz * (c - a) : d + (1 - fx) * (c - d) + (1 - fz) * (b - d);
}

// Hvor stejlt er der her? 1 betyder 45 grader.
const slopeAt = (x, z) =>
  Math.hypot(heightAt(x + 2, z) - heightAt(x - 2, z), heightAt(x, z + 2) - heightAt(x, z - 2)) / 4;

// Feltet på siden, som spillet tegnes i.
const canvas = document.getElementById('c');

// Tegner 3D-verdenen på skærmen.
const renderer = new three.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});

// Bløde skygger med 5 opslag i stedet for 17
// Lyset rundes af som i et kamera, så sneen beholder sin form i stedet for at blive helt hvid
{
  const t = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  const N =
    'vec3 CustomToneMapping(vec3 c){c=1.-exp(-c*1.60);c=pow(c,vec3(1.26));' +
    'float l=dot(c,vec3(.2126,.7152,.0722));return clamp(mix(vec3(l),c,1.20),0.,1.);}';
  if (three.ShaderChunk.tonemapping_pars_fragment.includes(t)) {
    three.ShaderChunk.tonemapping_pars_fragment = three.ShaderChunk.tonemapping_pars_fragment.replace(t, N);
    renderer.toneMapping = three.CustomToneMapping;
  }
}

// Bløde skygger: otte prøver, der drejes fra punkt til punkt, så kanten ikke bliver takket
{
  const c = three.ShaderChunk.shadowmap_pars_fragment;
  const a = c.indexOf('#if defined( SHADOWMAP_TYPE_PCF )');
  const b = c.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
  if (a > 0 && b > a) {
    const P = [
      [-0.62, -0.38],
      [-0.42, 0.7],
      [0.3, 0.22],
      [0.88, -0.12],
      [0.1, -0.86],
    ];
    three.ShaderChunk.shadowmap_pars_fragment =
      c.slice(0, a) +
      ('#if defined( SHADOWMAP_TYPE_PCF )\n' +
        'vec2 tS=vec2(1.)/shadowMapSize*shadowRadius;' +
        'float sv=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));' +
        'vec2 r1=vec2(cos(sv),sin(sv))*tS;mat2 rM=mat2(r1.x,r1.y,-r1.y,r1.x);shadow=(') +
      P.map(
        (p) =>
          `texture2DCompare(shadowMap,shadowCoord.xy+rM*vec2(${p[0].toFixed(3)},${p[1].toFixed(3)}),shadowCoord.z)`,
      ).join('+') +
      ')/5.;\n' +
      c.slice(b);
  }
}

// Billedets skarphed: hvor mange punkter der tegnes. Sættes ned på langsomme skærme.
let pixelRatio = Math.min(devicePixelRatio || 1, 2.6);

renderer.setPixelRatio(pixelRatio);

renderer.shadowMap.enabled = true;

renderer.shadowMap.type = three.PCFShadowMap;

// Alt, der kan ses i 3D.
const scene = new three.Scene();

// Kameraet, man ser gennem.
const camera = new three.PerspectiveCamera(32, 1, 4, 1700);

// Sollyset, som også giver skygger.
const sun = new three.DirectionalLight(0xffffff, 2.5);

// Blødt lys fra himlen og tilbage fra sneen.
const skyLight = new three.HemisphereLight(0xdcecff, 0xbfcfe6, 1.5);

sun.castShadow = true;

sun.shadow.mapSize.set(2048, 2048);

sun.shadow.bias = -0.0005;

sun.shadow.normalBias = 0.3;

sun.shadow.radius = 2.5;

scene.add(sun, sun.target, skyLight);

scene.fog = new three.Fog(0xbfdcf0, 190, 430);

scene.background = new three.Color(0xbfdcf0);

// Himlen: en stor kugle med sol, skyer, stjerner og fjerne bjergkamme.
const sky = new three.Mesh(
  new three.SphereGeometry(1400, 32, 20),
  new three.ShaderMaterial({
    side: three.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      a: { value: new three.Color() },
      b: { value: new three.Color() },
      s: { value: new three.Vector3(0, 1, 0) },
      sc: { value: new three.Color() },
      n: { value: 0 },
      t: { value: 0 },
      k: { value: 0.4 },
      f: { value: 1 },
    },
    vertexShader:
      'varying vec3 v;void main(){v=normalize(position);' +
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);' +
      'gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec3 v;
    uniform vec3 a,b,s,sc;
    uniform float n,t,k,f;
    float h1(vec2 p){p=fract(p*vec2(.1031,.1137));
    p+=dot(p,p.yx+33.33);
    return fract((p.x+p.y)*p.x*7.);
    }
float n2(vec2 p){vec2 i=floor(p),q=fract(p);
    q=q*q*(3.-2.*q);
    return mix(mix(h1(i),h1(i+vec2(1.,0.)),q.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),q.x),q.y);
    }
float fb(vec2 p){return n2(p)*.5+n2(p*2.1+7.)*.27+n2(p*4.3+3.)*.15+n2(p*8.9)*.08;
    }
float ry(vec2 c,float q,float o){vec2 p=c*q+o;
    float e=1.-abs(n2(p)*2.-1.),d=1.-abs(n2(p*2.3+5.)*2.-1.);
    return e*.6+d*.27+n2(p*6.)*.09+n2(p*15.)*.04;
    }
void main(){vec3 d=normalize(v);
    float y=d.y;
    vec3 c=mix(a,b,pow(clamp(y*1.7,0.,1.),.7));
    float m=max(dot(d,s),0.);
    c+=sc*(pow(m,900.)*2.5+pow(m,40.)*.22+pow(m,6.)*.10)*f;
    if(y>.015){vec2 q=d.xz/(y+.12)*1.15+t*.006;
    float w=smoothstep(1.-k,1.-k+.34,fb(q)+.12);
    float l=fb(q+s.xz*.12);
    c=mix(c,mix(mix(a,vec3(1.),.75),a*.80+b*.05,clamp((l-.35)*1.6,0.,1.))*mix(1.,.35,n),w*smoothstep(.015,.16,y)*.85);
    }
if(n>.3&&y>.05){vec2 q=floor(d.xz/(y+.35)*150.);
    c+=step(.9965,h1(q))*(n-.3)*.9*h1(q+3.);
    }
vec2 u=normalize(d.xz);
    for(int i=0;
    i<2;
    i++){float o=float(i),H=ry(u,i==0?3.2:4.6,11.+o*19.)*(i==0?.215:.135)-(i==0?.015:.020);
    if(y<H){float z=(H-y)*26.;
    vec2 p=u*(i==0?34.:46.);
    float g=n2(vec2(p.x+p.y*.7,y*60.+p.y*2.)),sn=smoothstep(.30,.62,g+.22-z*.10+(n2(p*3.+y*150.)-.5)*.35);
    vec3 rk=mix(a*.42,b*.55,.4),lys=mix(a,vec3(1.),.35)*mix(1.,.78,step(.5,n2(p*1.7+vec2(y*40.))));
    vec3 q=mix(rk,lys,sn);
    c=mix(q,a,(i==0?.66:.48)+clamp(z*.05,0.,.30));
    }}
gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
}`,
  }),
);

sky.renderOrder = 5;

sky.frustumCulled = false;

scene.add(sky);

// Skilte, prikker og ruder skal ikke dæmpes af kameratonen
// Overflade, der ikke påvirkes af lys. Kort navn til Three.js.
const BasicMaterial = three.MeshBasicMaterial;

// Overflade til flade billeder, der altid vender mod kameraet.
const SpriteMaterial = three.SpriteMaterial;

// Slår kameraets farvetone fra, så farven bliver vist præcis, som den er valgt.
const withoutToneMapping = (m) => {
  m.toneMapped = false;
  return m;
};

// Lyskort over hele bjerget: rød er skygge ved foden af huse og træer, grøn er lys fra lamper og vinduer
// Lyskortet: t = billedet, b = placering, n = nattens styrke, TX = meter pr. punkt.
const LIGHT_MAP = {
  t: { value: null },
  b: { value: new three.Vector4(0, 0, 1, 1) },
  n: { value: 0 },
  TX: 0.75,
};

LIGHT_MAP.t.value = new three.DataTexture(new Uint8Array([255, 0, 200, 255]), 1, 1, three.RGBAFormat);

LIGHT_MAP.t.value.needsUpdate = true;

// De værdier, grafikkortet skal bruge for at læse lyskortet.
const LIGHT_MAP_UNIFORMS = 'uniform sampler2D uLK;uniform vec4 uLB;uniform float uLN;';

// Lægger lyskortets skygger og lampelys på en overflade.
const addLightMap = (shader, fragmentCode, isSnow) => {
  shader.uniforms.uLK = LIGHT_MAP.t;
  shader.uniforms.uLB = LIGHT_MAP.b;
  shader.uniforms.uLN = LIGHT_MAP.n;
  return fragmentCode
    .replace('#include <common>', '#include <common>\n' + LIGHT_MAP_UNIFORMS)
    .replace(
      '#include <opaque_fragment>',
      '{vec4 lk=texture2D(uLK,(vWp.xz-uLB.xy)*uLB.zw);' +
        (isSnow
          ? 'outgoingLight*=mix(vec3(.40,.50,.68),vec3(1.),lk.r)*mix(vec3(.90,.935,.985),vec3(1.02,1.01,1.),lk.b);'
          : '') +
        'if(uLN>0.)outgoingLight+=diffuseColor.rgb*vec3(1.,.56,.20)*lk.g*uLN*' +
        (isSnow ? '.95' : '.5*(1.-smoothstep(.1,.5,dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz))*.92)') +
        ';}\n#include <opaque_fragment>',
    );
};
