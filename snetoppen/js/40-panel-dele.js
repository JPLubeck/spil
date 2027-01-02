/*
  Små byggesten, som panelerne bruger igen og igen: linjer, målere, billeder, ansigter og knapper.
  Billederne af huse og lifte bliver taget af spillets egne 3D-modeller, når spillet starter.
*/

// Paneler
// Små billeder af huse og lifte til menuerne, gemt under tingens navn.
const thumbnails = {};

// Tager et lille billede af hvert hus, hop og hver lift, som bruges på knapperne.
function thumbs() {
  const s = new three.Scene();
  const c = new three.PerspectiveCamera(26, 1.5, 1, 900);
  const sunLight = new three.DirectionalLight(0xffffff, 2.6);
  sunLight.position.set(-6, 12, 9);
  s.add(sunLight, new three.HemisphereLight(0xffffff, 0xc5d2e4, 1.7));
  const oldPixelRatio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(300, 200, false);
  renderer.setClearColor(0, 0);
  renderer.clippingPlanes = [new three.Plane(vector3(0, 1, 0), 0.12)];
  const takePicture = (k, o) => {
    s.add(o);
    const boundingBox = new three.Box3().setFromObject(o);
    boundingBox.min.y = Math.max(boundingBox.min.y, 0);
    const center = boundingBox.getCenter(vector3(0, 0, 0));
    const radius = boundingBox.getSize(vector3(0, 0, 0)).length() * 0.5;
    const cameraDistance = radius / Math.sin(0.21);
    c.position.set(
      center.x + cameraDistance * 0.5,
      center.y + cameraDistance * 0.38,
      center.z + cameraDistance * 0.75,
    );
    c.lookAt(center);
    renderer.render(s, c);
    thumbnails[k] = canvas.toDataURL();
    s.remove(o);
  };
  for (const k in MODELS) {
    if (k !== 'kanon') {
      takePicture(k, makeModel(k, modelMaterial, windowMaterial, k === 'garage' ? { vis: 1 } : {}));
    }
  }
  takePicture('tog', new three.Mesh(makeTrainCarGeometry(0), modelMaterial));
  for (const k of ['hop1', 'hop2']) {
    takePicture(k, skiJumpMesh(0, 0, -0.9, BUILDING_TYPES[k].hop));
  }
  for (const k in CAR_GEOMETRIES) {
    takePicture(
      k,
      (() => {
        const liftType = LIFT_TYPES[k];
        const cabinGroup = new three.Group();
        const cabinHeight = liftType.k === 'mat' ? 0.5 : liftType.k === 'funi' ? 0.8 : 9;
        const addPart = (partGeometry, partMaterial, x, y, z) => {
          const e = new three.Mesh(partGeometry, partMaterial);
          e.position.set(x, y, z);
          cabinGroup.add(e);
          return e;
        };
        addPart(CAR_GEOMETRIES[k], modelMaterial, 0, cabinHeight, 0);
        if (liftType.k === 'mat') {
          addPart(
            buildGeometry((b) => {
              b.rb(1.4, 0.3, 6, 0, 0.15, 0, 0x2b3136, 0.1);
              for (const s of [-1, 1]) {
                b.rb(0.25, 0.5, 6.2, s * 0.85, 0.15, 0, 0x1c6fd0, 0.1);
              }
            }),
            modelMaterial,
            0,
            0,
            0,
          );
        }
        if (liftType.k === 'funi') {
          addPart(
            buildGeometry((b) => {
              for (const s of [-1, 1]) {
                b.box(0.18, 0.2, liftType.sz[2] * 1.3, s * liftType.sz[0] * 0.36, 0.1, 0, 0x5c6a74);
              }
              for (let z = -liftType.sz[2] * 0.6; z < liftType.sz[2] * 0.65; z += 1) {
                b.box(liftType.sz[0] + 0.4, 0.14, 0.35, 0, 0, z, 0x6b4a33);
              }
            }),
            modelMaterial,
            0,
            0,
            0,
          );
        }
        if (!hasCabin({ type: k })) {
          for (let i = 0; i < liftType.cap; i++) {
            const o = (i - (liftType.cap - 1) / 2) * 0.85;
            const figure = FIGURES[liftType.k === 'chair' ? 'sit' : 'stand'];
            const y = liftType.k === 'mat' ? 0.6 : cabinHeight - (liftType.k === 'drag' ? 3.3 : 3.5);
            const clothesMaterial = (c) => new three.MeshLambertMaterial({ vertexColors: true, color: c });
            const headOffset = POSES[liftType.k === 'chair' ? 'sit' : 'stand'].h;
            addPart(figure.J, clothesMaterial(JACKET_COLORS[i]), o, y, 0);
            addPart(figure.P, clothesMaterial(0x27313c), o, y, 0);
            addPart(figure.B, modelMaterial, o, y, 0);
            addPart(
              helmetGeometry,
              clothesMaterial(HELMET_COLORS[i % 4]),
              o,
              y + headOffset[0],
              headOffset[1],
            );
            if (liftType.k !== 'mat') {
              addPart(
                skiGeometry,
                clothesMaterial(JACKET_COLORS[(i + 3) % 10]),
                o,
                y,
                liftType.k === 'chair' ? 0.5 : 0,
              );
            }
          }
        }
        return cabinGroup;
      })(),
    );
  }
  renderer.clippingPlanes = [];
  renderer.setPixelRatio(oldPixelRatio);
  fitToWindow();
}

// Lille tegning af en løjpe til Byg-menuen.
const pisteIcon =
  '<svg class="pi" viewBox="0 0 150 84" aria-hidden="true">' +
  '<path d="M60 2q40 20 5 38T80 84h36Q74 60 104 40T86 2z" fill="#fff"/>' +
  '<path d="M60 2q40 20 5 38T80 84M86 2q48 18 18 38t12 44" fill="none" stroke="#1c6fd0" stroke-width="3"/>' +
  '</svg>';

// Små billeder af vejenes og stiernes belægning til knapperne.
const pathIcons = Object.fromEntries(
  Object.keys(PATH_TYPES).map((k) => [
    k,
    `<img src="${PATH_TEXTURES[k].image.toDataURL()}" alt="" style="object-fit:cover;border-radius:10px">`,
  ]),
);

// Skala, der viser hvornår en løjpe er grøn, blå, rød eller sort
// Tegner skalaen, der viser, hvor stejl en grøn, blå, rød og sort løjpe er.
const gradeScale = (steepness) =>
  '<div class="scale"><div class="sb">' +
  [28, 13, 17, 22].map((w, i) => `<u class="d${i}" style="width:${w / 0.8}%"></u>`).join('') +
  (steepness < 0 ? '' : `<s style="left:${clamp((steepness * 100) / 80, 0.02, 0.98) * 100}%"></s>`) +
  '</div><div class="sl">' +
  [
    ['Grøn', 'under 28 %', 28],
    ['Blå', '28–41 %', 13],
    ['Rød', '41–58 %', 17],
    ['Sort', 'over 58 %', 22],
  ]
    .map(
      ([gradeLabel, rangeText, w], i) =>
        `<span class="${steepness >= 0 && difficultyOf(steepness) === i ? 'on' : ''}"><i class="dot d${i}"></i><b>${gradeLabel}</b>` +
        `<br>${rangeText}</span>`,
    )
    .join('') +
  '</div></div>';

// Bliver der færre senge, finder de overskydende gæster et andet sted
// Sender gæster væk fra et hus, når der er blevet færre senge end gæster.
function trimBeds(b) {
  for (const g of guests) {
    if (g.hotel === b && b.beds > bedsOf(b)) {
      b.beds--;
      g.hotel = null;
      if (g.st === 'sleep') {
        g.st = 'idle';
        g.vis = true;
        g.t = 1;
      }
    }
  }
}

// Tjekker, om der er plads til en større bygning mellem huse, løjper, veje og lifte.
const hasRoomFor = (b, t) => {
  const R0 = BUILDING_TYPES[t].r;
  return (
    !state.b.some(
      (o) => o !== b && distanceBetween(o.x, o.z, b.x, b.z) < BUILDING_TYPES[o.t].r + R0 * 0.85,
    ) &&
    !isInsideTrack(b.x, b.z, state.pistes, R0 * 0.7) &&
    !isInsideTrack(b.x, b.z, streets(), R0 * 0.5) &&
    !state.lifts.some(
      (l) => distanceBetween(b.x, b.z, ...l.a) < R0 + 4 || distanceBetween(b.x, b.z, ...l.b) < R0 + 4,
    )
  );
};

// Gæster i timen (spillets ur)
// Regner ud, hvor mange gæster en lift kan køre op i timen.
const guestsPerHour = (t, len = t.max * 0.6, up = {}) => {
  const v = t.v * (1 + 0.15 * (up.motor || 0));
  return Math.round(
    (t.hold ? t.cap / (len / v + t.hold) : (t.cap * v) / (t.sp * (1 - 0.17 * (up.vogne || 0)))) * 16,
  );
};

// Knapper til at skifte farve eller hustype med det, spilleren har købt i butikken.
const lookButtons = (target, shopType) => {
  const ownedLooks = Object.entries(SHOP_ITEMS).filter(
    ([k, s]) => s.t === shopType && starProfile.own.includes(k),
  );
  return (
    '<h3>Udseende</h3><div class="types"><button data-look="" ' +
    pressedAttribute(!target.look, true) +
    '><b>Klassisk</b></button>' +
    ownedLooks
      .map(
        ([k, s]) =>
          `<button data-look="${k}" ${pressedAttribute(target.look?.id, k)}><i class="sw"` +
          ` style="background:#${s.col.toString(16).padStart(6, '0')};border-color:#${(s.bub || s.rf).toString(16).padStart(6, '0')}"></i>` +
          `<b>${s.n}</b></button>`,
      )
      .join('') +
    '<button data-open2="butik"><b>Se flere</b><span>i butikken</span></button></div>'
  );
};

// De bygninger, der kan skifte udseende.
const LOOK_BUILDINGS = [
  'hytte',
  'hotel',
  'grand',
  'cafe',
  'restaurant',
  'bar',
  'leje',
  'skole',
  'butik',
  'bageri',
  'byhus',
  'kirke',
];

// Listen med opgraderinger til en lift, bygning eller løjpe, med pris og plus og minus.
const upgradeList = (target) => {
  const upgrades =
    target.kind === 'lift' ? LIFT_UPGRADES : target.kind === 'b' ? BUILDING_UPGRADES : PISTE_UPGRADES;
  return (
    '<h3>Udstyr og opgraderinger</h3>' +
    Object.entries(upgrades)
      .filter(([k]) =>
        target.kind === 'lift'
          ? canUpgradeLift(target.type, k)
          : target.kind === 'b'
            ? UPGRADES_BY_BUILDING[target.t]?.includes(k)
            : !(target.t && (k === 'park' || k === 'arena' || k === 'puk')) &&
              (k !== 'hegn' || avalancheStart(target) || target.up.hegn),
      )
      .map(([k, upgrade]) => {
        const ownedCount = target.up[k] || 0;
        const cost = upgradeCost(target, k);
        const included = upgrade.med || 0;
        return (
          `<div class="ln"><span>${k === 'komf' && target.kind === 'lift' && hasCabin(target) ? 'Komfortkabiner' : upgrade.n}<small>${upgrade.i}. ` +
          (ownedCount < upgrade.max
            ? (included ? 'En mere koster ' : '') +
              '<b class="' +
              (canAfford(cost) ? '' : 'low') +
              '">' +
              formatKr(cost) +
              '</b>'
            : 'Fuldt udbygget') +
          `</small></span><div class="step"><button data-u="${k}:-1"` +
          ` aria-label="Fjern ${upgrade.n}" ${ownedCount ? '' : 'disabled'}>−</button><b>${ownedCount + included} / ${upgrade.max + included}</b>` +
          `<button data-u="${k}:1" aria-label="Køb ${upgrade.n}" ${ownedCount < upgrade.max && canAfford(cost) ? '' : 'disabled'}>+</button>` +
          '</div></div>'
        );
      })
      .join('')
  );
};

// Den gruppe, der er åben i Byg-menuen.
let buildTab = 'forslag';

// Markerer en knap som valgt, når de to værdier er ens.
const pressedAttribute = (a, b) => `aria-pressed="${a === b}"`;

// Linjen om broer og tunneler i en vejs oplysninger.
const crossingsLine = (path) =>
  path.over?.length ? infoLine('Broer og tunneler', crossingsText(path)) : '';

// Tegner en vandret måler fra 0 til 100, som bliver rød under 35.
const progressBar = (v, r) =>
  `<div class="bar"><u class="${v < 35 ? 'r' : ''}" style="width:${clamp(v, 0, 100)}%"></u></div>`;

// Laver en linje i et panel med tekst til venstre og tal til højre.
const infoLine = (a, b, s) =>
  `<div class="ln"><span>${a}${s ? `<small>${s}</small>` : ''}</span><b>${b}</b></div>`;

// Viser dagens indtægter og udgifter, de største først, og lægger dem sammen.
const accountRows = (o) => {
  const e = Object.entries(o)
    .filter((x) => Math.abs(x[1]) >= 1)
    .sort((a, b) => b[1] - a[1]);
  return e.length
    ? e
        .map(([k, v]) =>
          infoLine(k, `<span class="${v < 0 ? 'low' : ''}">${v > 0 ? '+' : ''}${formatKr(v)}</span>`),
        )
        .join('') + infoLine('I alt', formatKr(e.reduce((a, x) => a + x[1], 0)))
    : '<p>Ingen bevægelser endnu.</p>';
};

// Viser banens mål, og hvor langt man er nået med hvert af dem.
const goalList = () => {
  const L = currentLevel();
  return L.g
    .map((q) => {
      const [v, m, ok] = goalProgress(q);
      return (
        `<div class="ln"><span>${ok ? '<b class="ok">✓</b> ' : ''}${q[0]}</span><b>${ok ? 'Klaret' : formatGoal(q, v) + ' / ' + formatGoal(q, m)}</b></div>` +
        progressBar(ok ? 100 : Math.max(1, (v / m) * 100)).replace('class="r"', '')
      );
    })
    .join('');
};

// Viser, hvor få dage man må bruge for at få guld, sølv og bronze.
const medalRow = (L, u) =>
  '<div class="types" style="margin-top:12px">' +
  [3, 2, 1]
    .map(
      (m) =>
        `<button disabled ${pressedAttribute(u !== undefined && m === (u <= L.d[0] ? 3 : u <= L.d[1] ? 2 : 1), true)}>${medalSvg(m)}<b>${MEDAL_NAMES[m]}</b>` +
        '<span>' +
        (m === 3
          ? 'højst ' + L.d[0] + ' dage'
          : m === 2
            ? 'højst ' + L.d[1] + ' dage'
            : 'når du klarer det') +
        '</span></button>',
    )
    .join('') +
  '</div>';

// Et lille ansigt til hver ansat
// Fornavne på ansatte, der bliver tegnet med langt hår.
const LONG_HAIR_NAMES = new Set([
  'Anna',
  'Mette',
  'Freja',
  'Ida',
  'Sofie',
  'Karen',
  'Greta',
  'Maja',
  'Astrid',
  'Nora',
  'Signe',
  'Ella',
]);

// Tegner et lille ansigt til en ansat eller skiløber, altid det samme for samme person.
const staffFace = (faceNumber, jacketColor = '#d3222c', fullName = '') => {
  const pseudoRandom = (n) => hash(faceNumber, n, 3);
  const skinColor = ['#f3c9a5', '#e8b088', '#c98d62', '#8d5a3a', '#f7d8bd'][(pseudoRandom(1) * 5) | 0];
  const hairColor = ['#2b1d14', '#6b4327', '#c99a4b', '#a83f22', '#8b8f94', '#1c1c1c'][
    (pseudoRandom(2) * 6) | 0
  ];
  const longHair = LONG_HAIR_NAMES.has(fullName.split(' ')[0]);
  return (
    '<svg class="fc" viewBox="0 0 40 40" aria-hidden="true">' +
    '<rect width="40" height="40" rx="12" fill="#e4eae8"/>' +
    `<path d="M6 40q1-11 14-11t14 11z" fill="${jacketColor}"/>` +
    (longHair ? `<path d="M10 17q0-11 10-11t10 11v11H10z" fill="${hairColor}"/>` : '') +
    `<circle cx="20" cy="19" r="8.500" fill="${skinColor}"/><path d="M11 ${pseudoRandom(4) > 0.5 ? 16 : 18}q0-10 9-10t9 10q-4-5-9-5t-9 5z" fill="${hairColor}"/>` +
    '<circle cx="17" cy="19.500" r="1.100"/>' +
    `<circle cx="23" cy="19.500" r="1.100"/><path d="M16.500 23q3.500 ${pseudoRandom(5) * 3 + 1} 7 0" stroke="#7a3b2a" stroke-width="1.400" fill="none" stroke-linecap="round"/>` +
    '</svg>'
  );
};

// Lille stjerne, der vises ved priser i butikken og bedømmelser.
const starIcon = '<svg class="si" viewBox="0 0 24 24" aria-hidden="true">' + ICONS.star + '</svg>';
