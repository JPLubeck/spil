/*
  Reklamer, ranglisten over løjper, reklameflyet og kameraet, der følger en gæst.
  En reklame: c = pris, d = dage, x = ekstra gæster, w = dage før den virker, m = hvem den trækker til
  state.rek = købte reklamer, state.pst = løjpernes bedømmelser: s = sum, n = antal, g = ture i går, state.fav = favoritten
*/

// Reklame: hver kampagne trækker sin slags gæster og virker dårligere, hvis den gentages for hurtigt
// Reklamerne med pris, varighed og hvem de trækker til.
const CAMPAIGNS = {
  flyers: { n: 'Flyers i byen', c: 15e3, d: 2, x: 0.08, i: 'Billigt og hurtigt', w: 1 },
  famavis: {
    n: 'Annonce i familiebladet',
    c: 45e3,
    d: 4,
    x: 0.15,
    i: 'Trækker børnefamilier. Hav skiskole, kælkebakke og toiletter klar',
    w: 1,
    m: 'fam',
  },
  some: {
    n: 'Opslag på sociale medier',
    c: 60e3,
    d: 3,
    x: 0.2,
    i: 'Trækker unge på snowboard. De elsker funpark og afterski',
    w: 1,
    m: 'ung',
  },
  film: {
    n: 'Skifilm med vilde løjper',
    c: 90e3,
    d: 4,
    x: 0.16,
    i: 'Trækker dygtige skiløbere. De vil have røde og sorte løjper',
    w: 1,
    m: 'pro',
  },
  messe: {
    n: 'Stand på rejsemesse',
    c: 140e3,
    d: 6,
    x: 0.2,
    i: 'Virker først om tre dage. Trækker hotelgæster, der bliver flere nætter',
    w: 3,
    m: 'rejse',
  },
  tv: {
    n: 'Tv-reklame',
    c: 260e3,
    d: 5,
    x: 0.42,
    i: 'Når ud til alle. Sørg for, at lifterne kan følge med',
    w: 1,
  },
};

// Hvor mange der kan være på skistedet på én gang. Nye områder og reklame giver plads til flere
// Hvor mange gæster der er plads til på skistedet på én gang.
const guestCapacity = () =>
  Math.min(
    MAX_GUESTS - 40,
    (320 + 40 * (state.omr?.length || 0) + Math.min(150, totalParking() * 1.2) + (state.tog ? 70 : 0)) *
      (1 + campaignBoost() * 0.9) *
      rivalGuestFactor(),
  );

// De reklamer, der kører i dag.
const activeCampaigns = () => (state.rek || []).filter((q) => state.day >= q.fra && state.day <= q.til);

// Hvor mange ekstra gæster reklamerne trækker tilsammen.
const campaignBoost = () => activeCampaigns().reduce((a, q) => a + q.x, 0);

// Om en reklame er brugt for nylig og derfor virker dårligere.
const isCampaignTired = (k) => state.rekH?.[k] && state.day - state.rekH[k] < 10;

// Køber en reklame og sætter dens første og sidste dag.
function buyCampaign(k) {
  const q = CAMPAIGNS[k];
  state.rek = state.rek || [];
  if (state.rek.length > 1 || state.rek.some((o) => o.k === k) || !canAfford(q.c)) {
    return;
  }
  pay('Reklame', q.c);
  const fra = state.day + q.w;
  state.rek.push({ k, fra, til: fra + q.d - 1, x: q.x * (isCampaignTired(k) ? 0.5 : 1), g: 0, kr: 0 });
  state.rekH = { ...state.rekH, [k]: fra + q.d - 1 };
  beep(700);
  toast(`${q.n} starter ${q.w > 1 ? 'om ' + q.w + ' dage' : 'i morgen'}`);
}

// Lader en ny gæst komme på grund af en reklame og passe til dens publikum.
function assignCampaignGuest(guest) {
  const active = activeCampaigns();
  const boost = campaignBoost();
  if (!boost || Math.random() > boost / (1 + boost)) {
    return;
  }
  let roll = Math.random() * boost;
  let campaign = active[0];
  for (const candidate of active) {
    if (roll < candidate.x) {
      campaign = candidate;
      break;
    }
    roll -= candidate.x;
  }
  guest.rk = campaign;
  campaign.g++;
  const audience = CAMPAIGNS[campaign.k].m;
  const makeChild = () => {
    guest.age = randomRange(6, 13) | 0;
    guest.sc = lerp(0.6, 0.88, (guest.age - 5) / 9);
    guest.sk = Math.min(guest.sk, 1);
    guest.ty = 'alm';
    guest.br = false;
    guest.xc = false;
  };
  if (audience === 'fam' && Math.random() < 0.55) {
    makeChild();
  } else if (audience === 'ung') {
    guest.age = randomRange(16, 27) | 0;
    guest.br = Math.random() < 0.7;
    guest.sc = randomRange(0.92, 1.06);
    guest.sk = Math.max(1, guest.sk);
    guest.xc = false;
  } else if (audience === 'pro') {
    if (guest.age < 16) {
      guest.age = randomRange(18, 50) | 0;
    }
    guest.sc = Math.max(0.92, guest.sc);
    guest.sk = Math.random() < 0.5 ? 3 : 2;
    guest.gear = true;
    guest.xc = false;
    if (guest.ty === 'bange') {
      guest.ty = 'alm';
    }
  } else if (audience === 'rejse' && !guest.nat) {
    guest.stay = (2 + randomRange(2)) | 0;
  }
  if (state.rep < 45) {
    guest.mood -= 10;
  }
}

// Lægger det, gæsten har brugt, til reklamens resultat.
const settleCampaignGuest = (g) => {
  if (g.rk) {
    g.rk.kr += g.spent;
    g.rk = null;
  }
};

// Afslutter reklamer, der er udløbet, og viser resultatet.
function endCampaigns() {
  for (const q of [...(state.rek || [])]) {
    if (state.day > q.til) {
      for (const g of guests) {
        if (g.rk === q) {
          settleCampaignGuest(g);
        }
      }
      state.rek.splice(state.rek.indexOf(q), 1);
      state.rekS = { k: q.k, g: q.g, kr: Math.round(q.kr), c: CAMPAIGNS[q.k].c, day: state.day };
      toast(`${CAMPAIGNS[q.k].n} er slut. Den gav ca. ${formatNumber(q.g)} ekstra gæster`, '', [
        'Se resultat',
        () => openSheet('rek'),
      ]);
    }
  }
}

// Løjpernes rangliste: gæsterne giver 1 til 5, hver gang de har kørt en løjpe
// Henter løjpens bedømmelser og opretter dem, hvis de mangler.
const pisteRating = (p) => {
  state.pst = state.pst || {};
  return (state.pst[p.name] = state.pst[p.name] || { s: 0, n: 0, g: 0 });
};

// Løjpens gennemsnit fra 1 til 5. 0 ved færre end fire bedømmelser.
const pisteScore = (p) => {
  const q = state.pst?.[p.name];
  return q && q.n >= 4 ? q.s / q.n : 0;
};

// Lader en gæst give løjpen en bedømmelse efter turen.
function ratePiste(g, p, ny1) {
  const q = pisteRating(p);
  const v = clamp(
    2.35 +
      (p.t
        ? 0.7
        : p.diff === g.sk
          ? 0.9
          : p.diff > g.sk
            ? -0.5
            : p.diff < g.sk - 1 && !p.up.park && !p.up.puk
              ? -1
              : 0.2) +
      ((p.q - 60) / 40) * 0.9 +
      ((p.up.park || p.up.puk) && g.sk > 1 ? 0.5 : 0) +
      clamp((p.len - 60) / 120, -0.3, 0.5) +
      (state.wx === 'sol' ? 0.2 : 0) +
      (ny1 ? 0.5 : 0) +
      randomRange(-0.5, 0.5),
    1,
    5,
  );
  q.s += v;
  q.n++;
  if (q.n > 80) {
    q.s *= 0.5;
    q.n *= 0.5;
  }
  if (state.fav === p.name) {
    g.mood = Math.min(100, g.mood + 1.5);
  }
}

// En kort bemærkning om løjpen til ranglisten.
const pisteRemark = (piste) =>
  piste.mtb && piste.open
    ? piste.q < 35
      ? 'Slidt og hullet'
      : piste.hopd?.length > 3
        ? 'Masser af hop'
        : piste.bro?.length
          ? 'Smukke træbroer'
          : piste.len > 150
            ? 'En rigtig lang tur'
            : DIFFICULTY_NAMES[piste.diff] + ' rute'
    : !piste.open
      ? 'Ingen kan komme derhen'
      : piste.tø
        ? 'Lukket af tøvejr'
        : isFreshGroomed(piste)
          ? 'Nypræpareret, glat som fløjl'
          : piste.q < 35
            ? 'Sneen er slidt'
            : piste.t
              ? 'Børnenes favorit'
              : piste.up.puk
                ? 'Pukler til de modige'
                : piste.up.park
                  ? 'Hop og rails'
                  : piste.len > 130
                    ? 'En rigtig lang tur'
                    : piste.q > 80
                      ? 'God sne'
                      : piste.len < 45
                        ? 'Lidt for kort'
                        : DIFFICULTY_NAMES[piste.diff] + ' løjpe';

// Finder gæsternes favoritløjpe hver dag.
function updateFavorite() {
  for (const p of state.pistes) {
    pisteRating(p).g = p.rode;
  }
  for (const k in state.pst || {}) {
    if (![...state.pistes, ...(state.hvile || [])].some((p) => p.name === k)) {
      delete state.pst[k];
    }
  }
  const b = state.pistes
    .filter((p) => pisteScore(p) && state.pst[p.name].n > 7)
    .sort((a, b) => pisteScore(b) - pisteScore(a))[0];
  if (b && b.name !== state.fav) {
    state.fav = b.name;
    toast(`${b.name} er gæsternes favorit`, '', ['Se ranglisten', () => openSheet('rang')]);
  }
}

// Hvordan ranglisten over løjper er sorteret.
let rankingSort = 'bed';

// Et lille fly trækker et banner hen over byen, mens en kampagne kører
// Flyet med reklamebanneret.
let planeMesh = null;

// Flyver reklameflyet hen over byen, mens en reklame kører.
function drawAdPlane() {
  const flying =
    playing && state.h > 8 && state.h < 17 && state.wx !== 'storm' && activeCampaigns().length > 0;
  if (!flying) {
    if (planeMesh) {
      planeMesh.visible = false;
    }
    return;
  }
  if (!planeMesh) {
    planeMesh = new three.Group();
    const plane = new three.Mesh(
      buildGeometry((builder) => {
        builder.cap(0.9, 4, 0, 0, 0, 0xd3222c, 0, Math.PI / 2);
        builder.rb(1.5, 0.22, 9, 0.5, 0.75, 0, 0xf4f6f7, 0.1);
        builder.rb(0.9, 0.16, 3.2, -2.6, 0.2, 0, 0xf4f6f7, 0.08);
        builder.rb(1, 1.5, 0.16, -2.7, 0.3, 0, 0xd3222c, 0.08);
        builder.rb(1, 0.6, 1, 0.7, 0.4, 0, 0x20384c, 0.2);
        builder.beam(vector3(-3, 0, 0), vector3(-8, -0.2, 0), 0.05, 0x39424a);
      }),
      modelMaterial,
    );
    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 1024;
    bannerCanvas.height = 160;
    const context = bannerCanvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 1024, 160);
    context.fillStyle = '#d3222c';
    context.fillRect(0, 0, 1024, 12);
    context.fillRect(0, 148, 1024, 12);
    context.font = '800 104px Barlow,sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('TAG TIL SNETOPPEN', 512, 84, 980);
    const texture = new three.CanvasTexture(bannerCanvas);
    texture.colorSpace = three.SRGBColorSpace;
    const material = new three.MeshLambertMaterial({ map: texture });
    for (const turn of [0, Math.PI]) {
      const banner = new three.Mesh(new three.PlaneGeometry(25, 3.9), material);
      banner.position.set(-20.5, -0.2, turn ? -0.03 : 0.03);
      banner.rotation.y = turn;
      planeMesh.add(banner);
    }
    planeMesh.add(plane);
    scene.add(planeMesh);
  }
  const progress = (animationTime % 46) / 46;
  planeMesh.visible = progress < 0.8;
  planeMesh.position.set(-240 + progress * 640, 44 + Math.sin(animationTime * 0.7) * 1.2, 52);
  planeMesh.rotation.z = Math.sin(animationTime * 0.9) * 0.03;
}

// Følg en gæst: kameraet kører med hele vejen, bagfra eller gennem gæstens egne øjne
// Den gæst eller maskine, kameraet følger.
let followed = null;

// Den lille boks med oplysninger om den, man følger.
const followPanel = document.createElement('div');

followPanel.id = 'følg';

followPanel.hidden = true;

byId('hud').append(followPanel);

// Bestemmer, hvor tæt på kameraet ting stadig bliver vist.
const setCameraNear = (v) => {
  if (camera.near !== v) {
    camera.near = v;
    camera.updateProjectionMatrix();
  }
};

// Lader kameraet følge en gæst eller en pistemaskine.
function startFollow(o, øje = false) {
  if (!o) {
    return toast('Der er ingen ude at køre lige nu');
  }
  closeSheet();
  followingVip = false;
  followed = { o, øje, x: o.x, z: o.z, fx: Math.sin(o.yaw || 0), fz: Math.cos(o.yaw || 0), op: 0, h: o.y };
  cameraView.cut = true;
  cameraView.dist = 60;
  followPanel.hidden = false;
  byId('dock').hidden = true;
  updateFollowPanel();
}

// Slipper den, man følger, og giver kameraet fri.
function stopFollow() {
  if (!followed) {
    return;
  }
  followed = null;
  cameraView.chase = null;
  setCameraNear(4);
  followPanel.hidden = true;
  byId('dock').hidden = !!tool || !!sheet;
}

// Vælger en anden gæst at følge, helst en der lige er startet på en løjpe.
const pickNextFollow = () => {
  const L = guests.filter((q) => !q.staff && q !== followed?.o && !q.dead);
  const S1 = L.filter((q) => q.st === 'ski' && q.d < 12);
  const S2 = L.filter((q) => ['ride', 'board', 'queue', 'ski'].includes(q.st));
  const V1 = S1.length ? S1 : S2.length ? S2 : L.filter((q) => q.vis);
  return V1[randomRange(V1.length) | 0];
};

// Beskriver med ord, hvad gæsten eller maskinen laver.
const followStatusText = (target) =>
  target.mask
    ? target.p
      ? `Præparerer ${target.p.name}, ${formatNumber(Math.min(99, (state.prepF?.[target.p.name] || 0) * 100))} %`
      : groomerRestText(target)
    : {
        queue: `Står i kø til ${target.lift?.name}-liften`,
        board: `Stiger på ${target.lift?.name}-liften`,
        ride: `På vej op med ${target.lift?.name}-liften`,
        off: 'Er nået toppen',
        ski: `Kører ned ad ${target.piste?.name}`,
        pud: 'Kører offpiste',
        in: `Er inde: ${target.b ? BUILDING_TYPES[target.b.t].n : ''}`,
        sleep: 'Sover på hotellet',
        down: 'Er faldet og venter på hjælp',
        sled: 'Bliver hentet af redderne',
        xc: summerMode
          ? target.pau > 0
            ? 'Holder pause og nyder udsigten'
            : 'På vandretur'
          : 'Løber langrend',
        klasse: 'Er på skiskole',
        lær: 'Er på skiskole',
      }[target.st] || (target.out ? 'Er på vej hjem' : target.vis === false ? 'Er inde' : 'Går rundt');

// Skriver navn, humør og knapper i boksen.
function updateFollowPanel() {
  if (!followed) {
    return;
  }
  const target = followed.o;
  const html =
    `<div><b>${target.mask ? target.navn : `${target.name}, ${target.age} år`}</b><span>${followStatusText(target)}</span>${target.mask ? '' : `<em>${target.say ? `”${target.say}”` : ''}</em>${progressBar(target.mood)}`}</div>` +
    `<nav><button data-f="øje" aria-pressed="${followed.øje}">` +
    (followed.øje ? 'Se bagfra' : target.mask ? 'Se fra førerhuset' : 'Se med gæstens øjne') +
    `</button>${target.mask ? '' : '<button data-f="ny">Næste gæst</button>'}<button data-f="stop">Stop</button></nav>`;
  if (followPanel._h !== html && !followPanel._p) {
    followPanel.innerHTML = followPanel._h = html;
  }
}

followPanel.addEventListener('pointerdown', () => {
  followPanel._p = 1;
  setTimeout(() => (followPanel._p = 0), 400);
});

followPanel.addEventListener('click', (e) => {
  const k = e.target.closest('button')?.dataset.f;
  if (!k || !followed) {
    return;
  }
  followPanel._p = 0;
  if (k === 'stop') {
    return stopFollow();
  }
  if (k === 'øje') {
    followed.øje = !followed.øje;
    cameraView.cut = true;
  } else {
    const n = pickNextFollow();
    if (n) {
      startFollow(n, followed.øje);
    }
  }
  updateFollowPanel();
});

// Flytter kameraet efter den, man følger, bagfra eller gennem øjnene.
function updateFollowCamera(dt) {
  if (!followed) {
    return;
  }
  const follow = followed;
  const target = follow.o;
  if (!playing || tool || race?.mode) {
    return stopFollow();
  }
  if (target.dead || (!target.mask && !guests.includes(target))) {
    const guestName = target.name;
    stopFollow();
    if (guestName) {
      toast(`${guestName} er taget hjem`, '', ['Følg en anden', () => startFollow(pickNextFollow())]);
    }
    return;
  }
  const isInside = target.vis === false && target.st !== 'ride' && target.st !== 'board';
  const building = target.b || target.hotel;
  const inCabin = ['ride', 'board'].includes(target.st) && target.lift && hasCabin(target.lift);
  cameraView.x = target.x;
  cameraView.z = target.z;
  follow.skjul = null;
  if (isInside) {
    const a = animationTime * 0.15;
    const q = building || target;
    cameraView.chase = {
      x: q.x + Math.sin(a) * 24,
      y: heightAt(q.x, q.z) + 13,
      z: q.z + Math.cos(a) * 24,
      lx: q.x,
      ly: heightAt(q.x, q.z) + 3,
      lz: q.z,
    };
    setCameraNear(1);
    return;
  }
  const dx = target.x - follow.x;
  const dz = target.z - follow.z;
  const moved = Math.hypot(dx, dz);
  follow.x = target.x;
  follow.z = target.z;
  let aimX = Math.sin(target.yaw || 0);
  let aimZ = Math.cos(target.yaw || 0);
  if (target.st === 'ski' && target.piste) {
    pointOnPiste(target.piste, Math.min(target.d + 7, target.piste.len), curvePoint);
    aimX = curvePoint.tx * 0.7 + aimX * 0.3;
    aimZ = curvePoint.tz * 0.7 + aimZ * 0.3;
  } else if (moved > 0.01 && moved < 4 && !target.mask) {
    aimX = dx / moved;
    aimZ = dz / moved;
  }
  const blend = clamp(dt * (target.st === 'ski' ? 4 : 3) * Math.max(1, speed * 0.6));
  follow.fx = lerp(follow.fx, aimX, blend);
  follow.fz = lerp(follow.fz, aimZ, blend);
  const vectorLength = Math.hypot(follow.fx, follow.fz) || 1;
  const dirX = follow.fx / vectorLength;
  const dirZ = follow.fz / vectorLength;
  const onLift = target.st === 'ride';
  // Inde i en tunnel bliver kameraet oppe over jorden
  const underground = ['xc', 'walk'].includes(target.st) && target.tun ? TUNNEL_DEPTH : 0;
  if (follow.øje && !inCabin && target.st !== 'down' && target.st !== 'sled') {
    follow.skjul = target;
    const eyeHeight = target.mask ? 3.6 : 1.75 * (target.sc || 1);
    const q = 9;
    cameraView.chase = {
      x: target.x + dirX * (target.mask ? 1.6 : 0.25),
      y: target.y + eyeHeight + underground,
      z: target.z + dirZ * (target.mask ? 1.6 : 0.25),
      lx: target.x + dirX * q,
      ly: onLift
        ? target.y + eyeHeight + 1.2
        : lerp(target.y + eyeHeight + underground, heightAt(target.x + dirX * q, target.z + dirZ * q) + 1.3, 0.85),
      lz: target.z + dirZ * q,
    };
    setCameraNear(0.4);
  } else {
    const followDistance = inCabin ? 17 : target.mask ? 16 : onLift ? 11 : 8.5;
    cameraView.chase = {
      x: target.x - dirX * followDistance,
      y: target.y + (inCabin ? 6 : target.mask ? 7.5 : onLift ? 3 : 4) + underground,
      z: target.z - dirZ * followDistance,
      lx: target.x + dirX * 5,
      ly: target.y + (inCabin ? 1 : 1.2) + underground,
      lz: target.z + dirZ * 5,
    };
    setCameraNear(1);
  }
}
