/*
  Grundlaget for hele spillet: farver, det gemte i browseren, 3D-scenen, himlen og de former og mønstre, alt andet bygges af.
*/

// Finder et element på siden ud fra dets id.
const byId = (i) => document.getElementById(i);
const three = window.THREE;

const COLORS = {
  red: '#ff5a5f',
  orange: '#ff9222',
  yellow: '#ffd23f',
  green: '#38d67a',
  teal: '#17c3d6',
  blue: '#4a78ff',
  violet: '#9b5de5',
  pink: '#ff6fb5',
  white: '#ffffff',
};

// Regnbuens syv farver, som bruges overalt.
const RAINBOW = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet'].map((k) => COLORS[k]);

// Gemmer og henter i browseren. "himmelhop." foran navnet må ikke ændres, for så mister spillerne det, de har gemt.
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem('himmelhop.' + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('himmelhop.' + k, JSON.stringify(v));
    } catch {}
    // js/25a-gem-online.js lytter med her.
    store.changed?.(k);
  },
};

let renderer;

try {
  renderer = new three.WebGLRenderer({ canvas: byId('c'), antialias: true });
} catch (e) {
  byId('help').textContent =
    'Spillet kunne ikke starte 3D-grafikken i denne browser. Prøv Chrome, Edge eller Safari.';
  byId('start').hidden = true;
  throw e;
}

renderer.shadowMap.enabled = true;

renderer.shadowMap.type = three.PCFSoftShadowMap;

const scene = new three.Scene();

scene.fog = new three.Fog('#c4e6ff', 55, 190);

const camera = new three.PerspectiveCamera(58, 1, 0.1, 600);

scene.add(new three.HemisphereLight('#ffffff', '#ffc4e4', 2.1));

const sun = new three.DirectionalLight('#fff3d6', 2.3);

sun.castShadow = true;

sun.shadow.mapSize.set(2048, 2048);

Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 });

sun.shadow.bias = -0.0006;

sun.shadow.normalBias = 0.04;

scene.add(sun, sun.target);

// Himlen er en stor kugle, der farves fra top til bund.
const sky = new three.Mesh(
  new three.SphereGeometry(400, 32, 20),
  new three.ShaderMaterial({
    side: three.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader:
      'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    uniforms: {
      a: { value: new three.Vector3(0.1, 0.42, 0.95) },
      b: { value: new three.Vector3(0.5, 0.83, 1) },
      c: { value: new three.Vector3(1, 0.86, 0.94) },
      n: { value: 0 },
    },
    fragmentShader: `varying vec3 v;
    uniform vec3 a,b,c;
    uniform float n;
    void main(){float h=normalize(v).y;
    vec3 k=h>.12?mix(b,a,smoothstep(.12,.8,h)):mix(c,b,smoothstep(-.12,.12,h));
    float s=max(dot(normalize(v),normalize(vec3(.45,.55,.35))),0.);
    k+=vec3(1.,.9,.6)*(pow(s,350.)*1.2+pow(s,14.)*.22);
    vec3 q=floor(normalize(v)*90.);
    float r=fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);
    k+=n*step(.9965,r)*smoothstep(.0,.3,h)*vec3(1.,1.,.85);
    gl_FragColor=vec4(k,1.);
    }`,
  }),
);

sky.renderOrder = -1;

scene.add(sky);

const hemi = scene.children.find((o) => o.isHemisphereLight);

// Himlens udseende: navn, tre farver fra top til bund, tåge, skyer, stjerner, lysstyrke og knapfarve.
const SKIES = [
  ['Dagshimlen', [0.1, 0.42, 0.95], [0.5, 0.83, 1], [1, 0.86, 0.94], '#c4e6ff', '#ffffff', 0, 1, '#8fd0ff'],
  [
    'Solnedgangen',
    [0.36, 0.3, 0.85],
    [1, 0.62, 0.55],
    [1, 0.87, 0.55],
    '#ffd2b0',
    '#ffe9dc',
    0,
    0.95,
    '#ffb08a',
  ],
  [
    'Mynteskyerne',
    [0, 0.62, 0.68],
    [0.55, 0.95, 0.85],
    [1, 0.97, 0.75],
    '#c9f5e6',
    '#ffffff',
    0,
    1,
    '#7fe8c8',
  ],
  [
    'Stjernenatten',
    [0.05, 0.05, 0.28],
    [0.22, 0.16, 0.55],
    [0.75, 0.35, 0.75],
    '#5b4a9e',
    '#b9a8ff',
    1,
    0.8,
    '#b9a5ff',
  ],
  [
    'Drømmehimlen',
    [0.55, 0.2, 0.85],
    [1, 0.55, 0.85],
    [1, 0.92, 0.6],
    '#ffc4e6',
    '#fff0fa',
    0.25,
    1,
    '#ffb3dd',
  ],
  [
    'Krystalhulen',
    [0.03, 0.02, 0.14],
    [0.16, 0.07, 0.42],
    [0.05, 0.45, 0.6],
    '#2a1a66',
    '#6f5bd0',
    1,
    0.95,
    '#a35cff',
  ],
];

const cloudMat = new three.MeshLambertMaterial({
  color: '#ffffff',
  emissive: '#dfe9ff',
  emissiveIntensity: 0.35,
});

// Skifter himlens farver gradvist, så de passer til banen.
function updateSky(amount) {
  const look =
    SKIES[
      crystalCourse
        ? 5
        : world === OWN_WORLD
          ? WORLDS[OWN_WORLD].th < 0
            ? 0
            : 6 + WORLDS[OWN_WORLD].th
          : world >= 0
            ? 6 + world
            : activePark || isCoopCourse()
              ? 0
              : Math.min(4, Math.floor(courseIndex / 10))
    ];
  const uniforms = sky.material.uniforms;
  [
    ['a', 1],
    ['b', 2],
    ['c', 3],
  ].forEach(([q, i]) => uniforms[q].value.lerp(tmpVector.set(...look[i]), amount));
  uniforms.n.value += (look[6] - uniforms.n.value) * amount;
  scene.fog.color.lerp(tmpColor.set(look[4]), amount);
  cloudMat.color.lerp(tmpColor.set(look[5]), amount);
  cloudMat.emissiveIntensity = look[6] === 1 ? 0.12 : 0.35;
  rainbow.visible = world < 0 || (world === OWN_WORLD && WORLDS[OWN_WORLD].th < 0);
  hemi.intensity = 2.1 * look[7];
  sun.intensity = 2.3 * look[7];
}

const tmpColor = new three.Color();
const materialCache = {};

// Giver et materiale i en farve. Samme farve genbruges, så spillet kører hurtigere.
const material = (colour, options) =>
  options
    ? new three.MeshLambertMaterial({ color: colour, ...options })
    : (materialCache[colour] ??= new three.MeshLambertMaterial({ color: colour }));

// Gør en farve lysere eller mørkere.
const shade = (colour, amount) => '#' + new three.Color(colour).offsetHSL(0, 0, amount).getHexString();

// Tegner et lille billede, der kan lægges på en 3D-figur som et mønster.
function makeTexture(paint, size) {
  const canvasElement = document.createElement('canvas');
  canvasElement.width = canvasElement.height = 128;
  paint(canvasElement.getContext('2d'));
  const texture = new three.CanvasTexture(canvasElement);
  texture.colorSpace = three.SRGBColorSpace;
  texture.wrapS = texture.wrapT = three.RepeatWrapping;
  texture.repeat.set(1 / size, 1 / size);
  texture.anisotropy = 4;
  return texture;
}

// Husker resultatet, så det samme mønster ikke tegnes to gange.
const remember = (f) => {
  const m = {};
  return (...a) => (m[a] ??= f(...a));
};

const stripes = remember((a, b, size = 2) =>
  makeTexture((g) => {
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = b;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(64, 0);
    g.lineTo(0, 64);
    g.fill();
    g.beginPath();
    g.moveTo(128, 0);
    g.lineTo(128, 64);
    g.lineTo(64, 128);
    g.lineTo(0, 128);
    g.fill();
  }, size),
);

const dots = remember((a, b, size = 1.4) =>
  makeTexture((g) => {
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = b;
    for (const [x, y] of [
      [32, 32],
      [96, 96],
    ]) {
      g.beginPath();
      g.arc(x, y, 17, 0, 7);
      g.fill();
    }
  }, size),
);

const chevron = (a, b) =>
  makeTexture((g) => {
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = b;
    g.lineWidth = 20;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(16, 92);
    g.lineTo(64, 44);
    g.lineTo(112, 92);
    g.stroke();
  }, 2);

// Gør en flad form til en plade med afrundede kanter.
function extrudeSlab(shape, height) {
  const bevel = 0.1;
  const geometry = new three.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 40,
  });
  geometry.translate(0, 0, -(height - 2 * bevel) / 2);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

const geometryCache = {};

const boxGeometry = (w, h, d) =>
  (geometryCache[[w, h, d]] ??= (() => {
    const x = w / 2 - 0.1;
    const y = d / 2 - 0.1;
    const r = Math.min(0.3, x * 0.6, y * 0.6);
    const s = new three.Shape();
    s.moveTo(-x + r, -y);
    s.lineTo(x - r, -y);
    s.quadraticCurveTo(x, -y, x, -y + r);
    s.lineTo(x, y - r);
    s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y);
    s.quadraticCurveTo(-x, y, -x, y - r);
    s.lineTo(-x, -y + r);
    s.quadraticCurveTo(-x, -y, -x + r, -y);
    return extrudeSlab(s, h);
  })());

const discGeometry = (r, h) =>
  (geometryCache['d' + [r, h]] ??= (() => {
    const s = new three.Shape();
    s.absarc(0, 0, r - 0.1, 0, Math.PI * 2);
    return extrudeSlab(s, h);
  })());

// Laver en 3D-figur af en form og et materiale.
const makeMesh = (geometry, surface, castsShadow = true, receivesShadow = true) => {
  const object = new three.Mesh(geometry, surface);
  object.castShadow = castsShadow;
  object.receiveShadow = receivesShadow;
  return object;
};
