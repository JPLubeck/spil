/*
  Gæsternes ønsker, den bortløbne hund, løjpernes nummerskilte, snefog og røg.
  Et ønske i state.ons har k (slags), t (teksten), g (gæstens navn), b (huset, der ønskes), v (højeste pris), til (sidste dag) og r (belønning).
  state.ønF husker de seneste opfyldte ønsker, så de ikke kommer igen med det samme.
*/

// Ønsker fra gæsterne
// Ønsker, der går i opfyldelse, når man bygger et bestemt hus.
const BUILDING_WISHES = {
  bageri: ['Et bageri med friske boller', 'bageri'],
  restaurant: ['Et sted, hvor vi kan spise aftensmad', 'restaurant'],
  bar: ['Et sted med afterski', 'bar'],
  butik: ['En sportsbutik. Jeg har glemt mine handsker', 'butik'],
  skole: ['En skiskole til børnene', 'skole'],
  baal: ['En bålplads at varme sig ved', 'baal'],
  hop1: ['En skihop. Jeg vil flyve!', 'hop1'],
};

// Navne til hunde, der er løbet væk.
const DOG_NAMES = ['Bamse', 'Trofast', 'Vaks', 'Futte', 'Sigurd'];

// Ønsker om løjper, stævner og andet, med en regel for, hvornår de er opfyldt.
const FEATURE_WISHES = {
  kaelk: ['En kælkebakke til børnene', () => state.pistes.some((p) => p.t)],
  lang: ['Et langrendsspor', () => openTracks().length],
  puk: ['En løjpe med pukler', () => state.pistes.some((p) => p.up.puk)],
  park: ['En funpark med hop', () => state.pistes.some((p) => p.up.park)],
  lys: ['Aftenski på en løjpe med lys', () => state.pistes.some((p) => p.up.lys)],
  hytte: [
    'En varmestue oppe på bjerget',
    () => state.b.some((b) => ['cafe', 'restaurant'].includes(b.t) && heightAt(b.x, b.z) > 22),
  ],
  stævne: ['Et stævne, vi kan se på', () => state.ev.some((e) => !e.done) || state.trof.length > 0],
  baand: ['Et transportbånd. Der er langt mellem lifterne', () => state.paths.some((p) => p.t === 'baand')],
};

// Om et ønske er opfyldt. Hunden tæller først, når man trykker på den.
const isWishFulfilled = (o) =>
  o.k === 'hund'
    ? false
    : o.k === 'pris'
      ? state.p.kort <= o.v
      : o.b
        ? state.b.some((b) => b.t === o.b)
        : !!FEATURE_WISHES[o.k][1]();

// Tid til ønskerne bliver tjekket igen.
let wishTimer = 0;

// Opfylder og fjerner ønsker og finder på nye. Der er højst tre ad gangen.
function updateWishes(dt) {
  wishTimer -= dt;
  if (wishTimer > 0 || !playing) {
    return;
  }
  wishTimer = 1.5;
  state.ons = state.ons || [];
  for (const wish of [...state.ons]) {
    if (isWishFulfilled(wish)) {
      completeWish(wish);
    } else if (state.day > wish.til) {
      state.ons.splice(state.ons.indexOf(wish), 1);
      state.rep = clamp(state.rep - 0.3, 0, 100);
    }
  }
  if (
    state.ons.length > 2 ||
    state.h < 9 ||
    state.h > 19 ||
    guests.length < 20 ||
    state.day < 2 ||
    state.ønN === state.day * 24 + (state.h | 0)
  ) {
    return;
  }
  state.ønN = state.day * 24 + (state.h | 0);
  if (Math.random() > 0.2) {
    return;
  }
  const usedWishes = new Set([...state.ons.map((wish) => wish.k), ...(state.ønF || [])]);
  const wishOptions = [];
  for (const [k, [wishText, b]] of Object.entries(BUILDING_WISHES)) {
    if (
      (!isSummerNow() || k === 'bageri' || k === 'restaurant') &&
      !usedWishes.has(k) &&
      !state.b.some((q) => q.t === b)
    ) {
      wishOptions.push({ k, b, t: wishText });
    }
  }
  for (const [k, [wishText, isAlreadyDone]] of Object.entries(FEATURE_WISHES)) {
    if (
      !isSummerNow() &&
      !usedWishes.has(k) &&
      !isAlreadyDone() &&
      (k !== 'hytte' || state.lifts.some((l) => heightAt(...l.b) > 40))
    ) {
      wishOptions.push({ k, t: wishText });
    }
  }
  if (state.p.kort > fairPassPrice() * 0.9 && !usedWishes.has('pris')) {
    wishOptions.push({
      k: 'pris',
      v: Math.floor((fairPassPrice() * 0.85) / 10) * 10,
      t: `Et liftkort til højst ${Math.floor((fairPassPrice() * 0.85) / 10) * 10} kr`,
    });
  }
  const longRuns = state.pistes.filter((run) => !run.t && run.len > 40);
  if (
    longRuns.length &&
    !state.ons.some((wish) => wish.k === 'hund') &&
    (Math.random() < 0.3 || !wishOptions.length)
  ) {
    for (let k = 0; k < 30; k++) {
      const run = longRuns[randomRange(longRuns.length) | 0];
      pointOnPiste(run, run.len * randomRange(0.25, 0.8), curvePoint);
      const sideOffset = (Math.random() < 0.5 ? -1 : 1) * (run.w / 2 + randomRange(6, 13));
      const x = clamp(curvePoint.x - curvePoint.tz * sideOffset, worldLeft + 35, -worldLeft - 35);
      const z = clamp(curvePoint.z + curvePoint.tx * sideOffset, worldBack + 30, 90);
      const dogName = DOG_NAMES[randomRange(DOG_NAMES.length) | 0];
      if (k < 29 && (!isFreeGround(x, z, 3.5) || treesNear(x, z, 9) > 0)) {
        continue;
      }
      wishOptions.length = 0;
      wishOptions.push({
        k: 'hund',
        x,
        z,
        n: dogName,
        t: `Min hund ${dogName} er løbet væk. Den blev sidst set ved ${run.name}`,
      });
      break;
    }
  }
  if (!wishOptions.length) {
    return;
  }
  const wish = wishOptions[randomRange(wishOptions.length) | 0];
  const visibleGuests = guests.filter((guest) => guest.vis && !guest.staff);
  if (!visibleGuests.length) {
    return;
  }
  wish.g = visibleGuests[randomRange(visibleGuests.length) | 0].name;
  wish.til = state.day + (wish.k === 'hund' ? 1 : 3);
  wish.r = wish.k === 'hund' ? 6000 : wish.k === 'pris' ? 8000 : 15000;
  state.ons.push(wish);
  if (speed < 5 && !race?.mode) {
    toast(`${wish.g} ønsker: ${wish.t}`, '', ['Hjælp', () => openSheet('ønske')]);
  }
}

// Giver penge og bedre omdømme for et opfyldt ønske.
function completeWish(o) {
  state.ons.splice(state.ons.indexOf(o), 1);
  earn('Opfyldte ønsker', o.r);
  state.rep = clamp(state.rep + 1.2, 0, 100);
  if (o.k !== 'hund') {
    state.ønF = [...(state.ønF || []), o.k].slice(-5);
  }
  Lyd.fx('heja');
  toast(
    o.k === 'hund'
      ? `Du fandt ${o.n}! ${o.g} giver ${formatKr(o.r)} i findeløn`
      : `Ønske opfyldt. ${o.g} er glad, og du får ${formatKr(o.r)}`,
  );
}

// Formen på hunden.
const dogGeometry = buildGeometry((b) => {
  const c = 0x8a5a2c;
  const h = 0xf4ead9;
  b.rb(0.42, 0.46, 1.05, 0, 0.42, 0, c, 0.16);
  b.rb(0.4, 0.42, 0.46, 0, 0.82, 0.62, c, 0.14);
  b.rb(0.22, 0.2, 0.26, 0, 0.84, 0.92, h, 0.08);
  b.rb(0.09, 0.08, 0.08, 0, 0.96, 1.05, 0x1f1a17, 0.03);
  for (const s of [-1, 1]) {
    b.rb(0.1, 0.3, 0.18, s * 0.22, 0.88, 0.56, 0x5f3b1c, 0.04);
    for (const z of [-0.36, 0.36]) {
      b.rb(0.13, 0.46, 0.14, s * 0.14, 0, z, h, 0.05);
    }
  }
  b.beam(vector3(0, 0.78, -0.48), vector3(0, 1.15, -0.8), 0.06, c);
  b.rb(0.44, 0.11, 0.48, 0, 0.76, 0.4, 0xd3222c, 0.04);
});

// Hunden, der er løbet væk.
let dogMesh = null;

// Lader hunden løbe rundt, dér hvor den er blevet væk.
function drawDog() {
  drawDogMarker();
  const wish = playing && state.ons?.find((wish) => wish.k === 'hund');
  if (!wish) {
    if (dogMesh) {
      dogMesh.visible = false;
    }
    return;
  }
  if (!dogMesh) {
    dogMesh = new three.Mesh(dogGeometry, modelMaterial);
    dogMesh.castShadow = true;
    scene.add(dogMesh);
  }
  const runningPhase = animationTime * 0.35;
  const x = wish.x + Math.sin(runningPhase) * 3.2;
  const z = wish.z + Math.sin(runningPhase * 2) * 1.7;
  dogMesh.visible = true;
  dogMesh.scale.setScalar(1.5);
  dogMesh.position.set(x, heightAt(x, z) + 0.05 + Math.abs(Math.sin(animationTime * 7)) * 0.18, z);
  dogMesh.rotation.y = Math.atan2(Math.cos(runningPhase) * 3.2, Math.cos(runningPhase * 2) * 3.4);
}

// Ønsker: boksen øverst er en knap, der viser, hvad gæsten vil have, og hvor man gør det
// Bliver ikke brugt.
let unusedWishTip = null;

// Pilen over hunden.
let dogMarker = null;

// Flytter kameraet hen til hunden og viser pilen over den.
const showDog = (o) => {
  closeSheet();
  stopFollow();
  o.vist = 1;
  cameraView.x = o.x;
  cameraView.z = o.z;
  cameraView.dist = 62;
  toast(`${o.n} er under pilen. Tryk på hunden for at redde den`);
};

// Den åbne løjpe med flest ture i dag. Grønne løjper kommer sidst.
const bestOpenRun = () =>
  state.pistes
    .filter((p) => !p.t && !p.mtb && p.open)
    .sort((a, b) => (b.diff > 0) - (a.diff > 0) || b.rode - a.rode)[0];

// Hvad man skal gøre for at opfylde et ønske, og hvad knappen starter.
const WISH_ACTIONS = {
  kaelk: [
    'Tegn en kælkebakke fra toppen af en lift.',
    'Tegn en kælkebakke',
    () => startTool('piste', 'kaelk'),
  ],
  lang: ['Tegn et langrendsspor på et fladt sted nær byen.', 'Tegn et spor', () => startTool('vej', 'lang')],
  baand: [
    'Byg et transportbånd, hvor folk går langt.',
    'Byg et transportbånd',
    () => startTool('vej', 'baand'),
  ],
  puk: [
    'Køb pukler til en løjpe. Du finder dem under Udstyr og opgraderinger.',
    'Vis en god løjpe',
    () => openSheet('obj', bestOpenRun()),
  ],
  park: [
    'Køb en funpark til en løjpe. Du finder den under Udstyr og opgraderinger.',
    'Vis en god løjpe',
    () => openSheet('obj', bestOpenRun()),
  ],
  lys: [
    'Køb lys til en løjpe og til dens lift. Du finder det under Udstyr og opgraderinger.',
    'Vis en god løjpe',
    () => openSheet('obj', bestOpenRun()),
  ],
  hytte: [
    'Byg en varmestue eller restaurant mindst 220 m oppe på bjerget.',
    'Placér en varmestue',
    () => startTool('b', 'cafe'),
  ],
  stævne: [
    'Planlæg et stævne. Det må gerne være et lille et.',
    'Planlæg et stævne',
    () => openSheet('stævne'),
  ],
};

// Finder forklaring og knap til et bestemt ønske.
const wishAction = (o) =>
  o.k === 'hund'
    ? ['Hunden løber rundt i sneen ved løjpen. Find den, og tryk på den.', 'Vis mig hunden', () => showDog(o)]
    : o.k === 'pris'
      ? [
          `Sæt prisen på liftkortet ned til højst ${formatKr(o.v)}.`,
          'Gå til priserne',
          () => openSheet('eco'),
        ]
      : o.b
        ? [
            `Byg det her: ${BUILDING_TYPES[o.b].n}, ${formatKr(BUILDING_TYPES[o.b].c)}.`,
            'Byg det nu',
            () => startTool('b', o.b),
          ]
        : WISH_ACTIONS[o.k];

// Viser et ønske med belønning, frist og en knap, der hjælper.
const wishRowHtml = (o, i) =>
  `<h3>${o.t}</h3><p>${o.g} beder om det. ${wishAction(o)[0]}</p>` +
  infoLine(
    'Du får',
    formatKr(o.r),
    o.til > state.day
      ? `Senest om ${o.til - state.day} ${o.til - state.day > 1 ? 'dage' : 'dag'}`
      : 'Senest i dag',
  ) +
  `<div class="act"><button class="go" data-hj="${i}">${wishAction(o)[1]}</button></div>`;

// Tegner den røde pil, der hopper over hunden.
function drawDogMarker() {
  const wish = playing && !tool && !race?.mode && state.ons?.find((wish) => wish.k === 'hund' && wish.vist);
  if (!wish || !dogMesh?.visible) {
    if (dogMarker) {
      dogMarker.visible = false;
    }
    return;
  }
  if (!dogMarker) {
    const arrowCanvas = document.createElement('canvas');
    arrowCanvas.width = arrowCanvas.height = 96;
    const context = arrowCanvas.getContext('2d');
    context.fillStyle = '#fff';
    context.beginPath();
    context.moveTo(12, 8);
    context.lineTo(84, 8);
    context.lineTo(48, 92);
    context.fill();
    context.fillStyle = '#d3222c';
    context.beginPath();
    context.moveTo(22, 14);
    context.lineTo(74, 14);
    context.lineTo(48, 78);
    context.fill();
    const texture = new three.CanvasTexture(arrowCanvas);
    texture.colorSpace = three.SRGBColorSpace;
    dogMarker = new three.Sprite(
      new three.SpriteMaterial({ toneMapped: false, map: texture, depthTest: false, sizeAttenuation: false }),
    );
    dogMarker.scale.set(0.05, 0.05, 1);
    dogMarker.center.set(0.5, 0);
    dogMarker.renderOrder = 11;
    scene.add(dogMarker);
  }
  dogMarker.visible = true;
  dogMarker.position.copy(dogMesh.position);
  dogMarker.position.y += 2.6 + Math.sin(animationTime * 4) * 0.3;
}

// Redder hunden, når man trykker på den.
function tapDog(x, y, R1) {
  const o = state.ons?.find((o) => o.k === 'hund');
  if (!o || !dogMesh?.visible) {
    return false;
  }
  const s = toScreen(dogMesh.position.x, dogMesh.position.y + 0.8, dogMesh.position.z);
  if (s[2] > 1 || distanceBetween(s[0], s[1], x, y) > R1) {
    return false;
  }
  completeWish(o);
  return true;
}

// Sætter et nummerskilt ved toppen af hver løjpe.
function drawSigns() {
  state.pistes.forEach((run, i) => {
    let signSprite = signs[i];
    if (!signSprite) {
      signSprite = signs[i] = new three.Sprite(
        new three.SpriteMaterial({
          toneMapped: false,
          sizeAttenuation: false,
          depthTest: false,
          transparent: true,
        }),
      );
      signSprite.scale.set(0.036, 0.036, 1);
      signSprite.renderOrder = 7;
      scene.add(signSprite);
    }
    const signTexture = runNumberTexture(i + 1, run.ci, state.fav === run.name);
    if (signSprite.material.map !== signTexture) {
      signSprite.material.map = signTexture;
      signSprite.material.needsUpdate = true;
    }
    signSprite.visible = playing && !tool && !race?.self;
    const signPoint = run.s[Math.min(4, run.s.length - 1)];
    signSprite.position.set(signPoint.x, signPoint.y + 4, signPoint.z);
  });
  for (let i = state.pistes.length; i < signs.length; i++) {
    signs[i].visible = false;
  }
}

// Den røde ring om det, man har trykket på.
const selectionRing = new three.Mesh(
  new three.RingGeometry(1, 1.18, 36),
  new three.MeshBasicMaterial({ toneMapped: false, color: 0xd3222c, depthTest: false, transparent: true }),
);

selectionRing.rotation.x = -Math.PI / 2;

selectionRing.visible = false;

selectionRing.renderOrder = 8;

scene.add(selectionRing);

// Guldfarven til de rige gæsters jakker.
const COLOR_GOLD = new three.Color(0xe2ad1f);

// Den mørke jakke, som vågehalse har på.
const DAREDEVIL_JACKET_COLOR = new three.Color(0x23272d);

// Personalets røde jakke.
const STAFF_JACKET_COLOR = new three.Color(0xd3222c);

// Personalets hvide hjelm. Bruges også til de rige gæsters bukser.
const STAFF_HELMET_COLOR = new three.Color(0xf4f6f7);

// Tegner stævnet. Selve funktionen bliver sat ind længere nede i koden.
let drawRace = null;

// Farve til mellemregninger, så der ikke laves nye hele tiden.
const tempColorA = new three.Color();

// Endnu en farve til mellemregninger.
const tempColorB = new three.Color();

// Tiden i sekunder, som alle bevægelser på skærmen følger.
let animationTime = 0;

// Tæller billeder, så skyggerne ikke tegnes hver gang.
let frameCount = 0;

// Hvor mange billeder der går mellem, at skyggerne tegnes igen.
let shadowInterval = 2;

// Grænsen for, hvor langt væk gæster skal være, før de tegnes enklere.
let detailDistanceSquared = 2600;

renderer.shadowMap.autoUpdate = false;

// Snefog efter skiløbere og røg fra skorstene
// Antal prikker i snefoget efter skiløbere.
const PUFF_COUNT = 560;

// Stederne for prikkerne i snefoget.
const puffGeometry = new three.BufferGeometry();

puffGeometry.setAttribute('position', new three.BufferAttribute(new Float32Array(PUFF_COUNT * 3), 3));

// Snefoget efter skiløbere. Om sommeren er det støv.
const puffMesh = new three.Points(
  puffGeometry,
  new three.PointsMaterial({
    size: 0.8,
    map: softDotTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
  }),
);

puffMesh.frustumCulled = false;

puffMesh.renderOrder = 20;

scene.add(puffMesh);

// Antal prikker i røgen.
const SMOKE_COUNT = 240;

// Stederne for prikkerne i røgen.
const smokeGeometry = new three.BufferGeometry();

smokeGeometry.setAttribute('position', new three.BufferAttribute(new Float32Array(SMOKE_COUNT * 3), 3));

// Røgen fra skorstenene.
const smoke = new three.Points(
  smokeGeometry,
  new three.PointsMaterial({
    size: 1.7,
    map: softDotTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.28,
    color: 0xe8edf2,
  }),
);

smoke.frustumCulled = false;

smoke.renderOrder = 21;

scene.add(smoke);

// Mål på de huse, der har skorsten, så røgen kommer det rigtige sted fra.
const CHIMNEYS = {
  hytte: [5, 5.5, 1],
  hotel: [12, 8, 3],
  grand: [11, 9, 4],
  cafe: [6, 5, 1],
  restaurant: [10, 7, 2],
  bar: [7, 6, 1],
  leje: [6.5, 5, 1],
  skole: [6, 5, 1],
  redning: [6, 5.5, 1],
};

// Flytter snefoget bag skiløberne og røgen fra skorstenene.
function updatePuffsAndSmoke() {
  const puffPositions = puffGeometry.attributes.position.array;
  let puffIndex = 0;
  for (const guest of guests) {
    if ((guest.st !== 'ski' && guest.st !== 'pud' && !guest.glide) || puffIndex >= PUFF_COUNT - 8) {
      continue;
    }
    for (let k = 0; k < 8; k++) {
      const age = (animationTime * 1.9 + hash(k, guest.id % 97, 1)) % 1;
      const sideOffset = (hash(k, guest.id % 97, 2) - 0.5) * (0.5 + age * 1.4);
      const spraySize = guest.luft
        ? 0
        : guest.st === 'pud'
          ? 2.9
          : guest.sk > 1 && guest.st === 'ski'
            ? 0.7 + Math.abs(guest.lean || 0) * (guest.sk > 2 ? 3 : 2.2)
            : 0.6;
      const b = 0.4 + age * 2.1 * spraySize;
      puffPositions[puffIndex * 3] = guest.x - Math.sin(guest.yaw) * b + Math.cos(guest.yaw) * sideOffset;
      puffPositions[puffIndex * 3 + 1] =
        guest.y + 0.12 + Math.sin(age * 3) * 0.5 * spraySize * hash(k, guest.id % 97, 3);
      puffPositions[puffIndex * 3 + 2] = guest.z - Math.cos(guest.yaw) * b - Math.sin(guest.yaw) * sideOffset;
      puffIndex++;
    }
  }
  puffGeometry.setDrawRange(0, puffIndex);
  puffMesh.material.color.set(summerMode ? 0xb08a60 : 0xffffff);
  puffGeometry.attributes.position.needsUpdate = true;
  const smokePositions = smokeGeometry.attributes.position.array;
  let smokeIndex = 0;
  for (const b of state.b) {
    const chimney = CHIMNEYS[b.t];
    if (!chimney || smokeIndex > SMOKE_COUNT - 10) {
      continue;
    }
    const chimneyX = chimney[0] * 0.22;
    const chimneyZ = -chimney[1] * 0.2;
    const x = b.x + Math.cos(b.r) * chimneyX + Math.sin(b.r) * chimneyZ;
    const z = b.z - Math.sin(b.r) * chimneyX + Math.cos(b.r) * chimneyZ;
    const y = b.y + 1.1 + (chimney[2] + (b.up.etage || 0)) * 2.3 + chimney[0] * 0.105 + 2.6;
    for (let k = 0; k < 9; k++) {
      const age = (animationTime * 0.13 + k / 9) % 1;
      smokePositions[smokeIndex * 3] = x + age * age * 4 + Math.sin(animationTime + k * 2) * 0.25 * age;
      smokePositions[smokeIndex * 3 + 1] = y + age * 4.5;
      smokePositions[smokeIndex * 3 + 2] = z + Math.sin(k * 3 + animationTime * 0.6) * 0.5 * age;
      smokeIndex++;
    }
  }
  smokeGeometry.setDrawRange(0, smokeIndex);
  smokeGeometry.attributes.position.needsUpdate = true;
}
