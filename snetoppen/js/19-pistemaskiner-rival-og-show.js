/*
  Nattens arbejde på løjperne, naboskistedet Frostkammen og skishow i mørke.
  state.prep = spillerens rækkefølge, state.prepF = hvor langt en løjpe er, state.prepG = dagen løjpen er klar til
  state.riv: s = styrke, l = antal lifte, m = det de har gang i, til = sidste dag, tyv = ansat de vil have, købt = købt af spilleren
  state.show = bestilt show, state.showU = fast ugentligt show, state.showS = seneste resultat
*/

// Pistemaskiner: spilleren vælger, hvad der køres i nat. Resten tages efter, hvor slidt det er
// Alle spillerens pistemaskiner. De holder i garagen om dagen, se js/19a-pistegarage.js.
let groomers = [];

// Om det er tid til at køre løjperne glatte.
const isGroomingTime = (h = state.h) => h >= 17 || h < 7.5;

// Om en løjpe kan køres glat lige nu.
const canGroomNow = (p) =>
  !p.lav && !(activeShow?.p === p) && !(p.up.lys && state.h >= 17 && state.h < 20.5) && !p.tø;

// Den dag, nattens arbejde tæller for.
const groomingDay = () => (state.h >= 17 ? state.day + 1 : state.day);

// Om løjpen allerede er kørt glat til næste skidag.
const isGroomed = (p) => state.prepG?.[p.name] === groomingDay();

// Om løjpen er nykørt og næsten ikke brugt endnu.
const isFreshGroomed = (p) => state.prepG?.[p.name] === state.day && state.h < 15 && p.rode < 12 + p.len / 6;

// Hvor mange meter løjpe holdet kan nå på en time i spillet.
const groomingRate = () => (groomingDrivers() * 150 * Math.min(1.3, staffCoverage('prep')) * 0.88) / 14;

// Rækkefølgen for løjperne: spillerens valg først, så de mest slidte.
const groomingQueue = () => {
  const V1 = state.prep || [];
  return [
    ...V1.map((n) => state.pistes.find((p) => p.name === n)).filter(Boolean),
    ...state.pistes.filter((p) => !V1.includes(p.name)).sort((a, b) => a.q - b.q),
  ];
};

// Fordeler pistemaskinerne og gør løjperne glatte om natten.
function stepGroomers(hours) {
  syncGroomers();
  assignGroomers(hours);
  moveGroomers(hours);
}

// Giver maskinerne deres løjper og regner ud, hvor meget de når.
function assignGroomers(hours) {
  if (isSummerNow()) {
    for (const machine of groomers) {
      machine.p = null;
    }
    for (const piste of state.pistes) {
      piste.q = Math.min(100, piste.q + hours * 7 * staffCoverage('prep'));
    }
    return;
  }
  // Kun de maskiner, der er førere til, kører ud. Resten bliver i garagen
  const machineCount = isGroomingTime() ? Math.ceil(groomingDrivers() / DRIVERS_PER_GROOMER) : 0;
  for (const machine of groomers.slice(machineCount)) {
    machine.p = null;
  }
  if (!machineCount) {
    return;
  }
  state.prepG = state.prepG || {};
  const metersEach = (groomingRate() / machineCount) * hours;
  state.prepF = state.prepF || {};
  const progress = state.prepF;
  const machinesOn = (piste) => groomers.filter((other) => other.p === piste).length;
  for (const machine of groomers.slice(0, machineCount)) {
    if (machine.p && (!state.pistes.includes(machine.p) || !canGroomNow(machine.p) || isGroomed(machine.p))) {
      machine.p = null;
    }
    if (!machine.p) {
      const candidates = groomingQueue().filter((piste) => canGroomNow(piste) && !isGroomed(piste));
      machine.p = candidates.find((piste) => machinesOn(piste) < Math.ceil(piste.len / 320)) || null;
      if (!machine.p) {
        continue;
      }
      machine.n = machinesOn(machine.p) - 1;
    }
    const piste = machine.p;
    progress[piste.name] = (progress[piste.name] || 0) + metersEach / piste.len;
    piste.q = Math.min(100, piste.q + (metersEach / piste.len) * 110);
    machine.f = Math.min(0.999, (progress[piste.name] + machine.n * 0.17) % 1);
    if (progress[piste.name] >= 1) {
      piste.q = 100;
      state.prepG[piste.name] = groomingDay();
      delete progress[piste.name];
      machine.p = null;
    }
  }
}

// Gør løjper lidt dårligere, hvis de ikke blev kørt i nat.
function wearUngroomed() {
  if (isSummerNow()) {
    return;
  }
  for (const p of state.pistes) {
    if (!p.tø && state.prepG?.[p.name] !== state.day && !state.prepF?.[p.name]) {
      p.q = Math.max(0, p.q - 5);
    }
  }
}

// Tegner alle pistemaskiner, både dem i garagen og dem, der er ude at køre.
function drawGroomers() {
  let count = 0;
  let litCount = 0;
  const isDark = LIGHT_MAP.n.value > 0.15;
  for (const machine of groomers) {
    if (count >= MAX_GROOMERS) {
      break;
    }
    const { x, z, yaw } = machine;
    const inGarage = ['hal', 'ud', 'ind'].includes(machine.sted) && distanceOutOfGarage(machine) < 8;
    const dx = Math.sin(yaw) * 2;
    const dz = Math.cos(yaw) * 2;
    const rise = inGarage ? 0 : heightAt(x + dx, z + dz) - heightAt(x - dx, z - dz);
    machine.y = inGarage ? machine.garage.y + 0.3 : heightAt(x, z) + 0.25;
    dummyObject.position.set(x, machine.y, z);
    dummyObject.rotation.order = 'YXZ';
    dummyObject.rotation.set(-Math.atan(rise / 4), yaw, 0);
    dummyObject.scale.setScalar(1);
    dummyObject.updateMatrix();
    dummyObject.rotation.order = 'XYZ';
    groomerMeshes.setMatrixAt(count++, dummyObject.matrix);
    if (isDark && !inGarage) {
      groomerLamps.setMatrixAt(litCount, dummyObject.matrix);
      groomerBeams.setMatrixAt(litCount++, dummyObject.matrix);
    }
  }
  for (const mesh of [groomerLamps, groomerBeams]) {
    mesh.visible = litCount > 0;
    mesh.count = litCount;
    mesh.instanceMatrix.needsUpdate = true;
  }
  return count;
}

// Rivalen: et nabosted, der kæmper om de samme gæster
// Det, naboskistedet kan finde på, og hvor meget det ændrer dets styrke.
const RIVAL_MOVES = {
  pris: { t: 'sætter prisen på liftkort ned', d: 4, x: 13 },
  tv: { t: 'kører tv-reklamer på alle kanaler', d: 3, x: 15 },
  lift: { t: 'har åbnet en ny lift', d: 0, x: 4 },
  fest: { t: 'holder stor vinterfestival', d: 2, x: 12 },
  stop: { t: 'har fået stoppet deres kabinebane', d: 3, x: -15 },
};

// Hvor stærkt spillerens eget skisted er.
const ownStrength = () =>
  state.rep * 0.55 +
  Math.min(26, state.lifts.length * 2.6) +
  Math.min(14, state.pistes.length * 0.7) +
  Math.min(8, state.b.length * 0.25);

// Hvor stærk rivalen er lige nu med det, de har gang i.
const rivalStrength = () => {
  const R1 = state.riv;
  return R1
    ? Math.max(5, R1.s + (R1.m && state.day <= R1.til ? RIVAL_MOVES[R1.m].x * (R1.mod ? 0.35 : 1) : 0))
    : 0;
};

// Spillerens del af gæsterne i forhold til rivalen.
const marketShare = () => {
  const v = state.riv;
  if (!v) {
    return 1;
  }
  return ownStrength() / (ownStrength() + rivalStrength());
};

// Hvor meget rivalen ændrer antallet af gæster.
const rivalGuestFactor = () =>
  state.riv ? (state.riv.købt ? 1.15 : clamp(0.52 + marketShare() * 0.8, 0.78, 1.14)) : 1;

// Rivalens pris på et liftkort.
const rivalPassPrice = () =>
  Math.round((fairPassPrice() * (state.riv.m === 'pris' && state.day <= state.riv.til ? 0.6 : 0.9)) / 10) *
  10;

// Rivalens dag: nye tiltag og forsøg på at ansætte dine folk.
function rivalDay() {
  if (currentLevel()) {
    return;
  }
  if (!state.riv) {
    if (state.day - state.d0 < 2 || state.lifts.length < 3) {
      return;
    }
    state.riv = { n: 'Frostkammen', s: 36, l: 4, næste: state.day + 3 };
    toast('Et nyt skisted er åbnet i nabodalen: Frostkammen', '', ['Se rivalen', () => openSheet('riv')]);
    return;
  }
  const rival = state.riv;
  if (rival.købt) {
    earn('Frostkammen', 38e3);
    return;
  }
  rival.s = clamp(rival.s + (ownStrength() * 0.55 - rival.s) * 0.03 + randomRange(-0.5, 1), 20, 75);
  if (rival.tyv && state.day > rival.tyv.dag) {
    const employee = state.folk.find((q) => q.f === rival.tyv.f);
    if (employee) {
      state.folk = state.folk.filter((q) => q !== employee);
      syncStaffList();
      toast(`${employee.n} er skiftet til Frostkammen`, 'bad');
    }
    rival.tyv = null;
  }
  if (rival.m && state.day > rival.til) {
    rival.m = null;
    rival.mod = 0;
  }
  if (state.day < rival.næste) {
    return;
  }
  rival.næste = (state.day + 4 + randomRange(4)) | 0;
  const experienced = state.folk.filter((employee) => skillLevel(employee) > 1 && !employee.l && !employee.k);
  if (experienced.length && Math.random() < 0.25) {
    const employee = experienced[randomRange(experienced.length) | 0];
    rival.tyv = { f: employee.f, n: employee.n, r: employee.r, dag: state.day };
    toast(`Frostkammen vil ansætte ${employee.n}`, 'bad', ['Giv et modbud', () => openSheet('riv')]);
    return;
  }
  const moves = Object.keys(RIVAL_MOVES).filter((move) => move !== rival.sidst);
  const move = moves[randomRange(moves.length) | 0];
  rival.sidst = rival.m = move;
  rival.mod = 0;
  rival.til = state.day + Math.max(0, RIVAL_MOVES[move].d - 1);
  if (move === 'lift') {
    rival.l++;
    rival.s = Math.min(75, rival.s + 4);
  }
  toast(`Frostkammen ${RIVAL_MOVES[move].t}`, RIVAL_MOVES[move].x > 0 ? 'bad' : '', [
    'Se rivalen',
    () => openSheet('riv'),
  ]);
}

// Prisen på modtræk, byduel, modbud og køb af rivalen.
const RIVAL_COSTS = { mod: 45e3, duel: 25e3, tyv: 12e3, køb: 12e6 };

// Skiholdets gennemsnitlige niveau.
const teamAverage = () =>
  state.team.length ? state.team.reduce((a, t) => a + t.niv, 0) / state.team.length : 0;

// Chancen for at vinde byduellen.
const duelChance = () => clamp(0.5 + (teamAverage() - (42 + state.riv.s * 0.45)) / 60, 0.08, 0.92);

// Om man er stærk nok til at købe rivalen.
const canBuyRival = () => marketShare() >= 0.7 && state.riv.s <= 45;

// Udfører spillerens valg: modtræk, modbud, duel eller køb.
function rivalAction(action) {
  const rival = state.riv;
  if (!canAfford(RIVAL_COSTS[action])) {
    return;
  }
  if (action === 'mod') {
    pay('Rivalen', RIVAL_COSTS.mod);
    rival.mod = 1;
    toast('Dit modtræk virker. Flere gæster vælger dig');
  } else if (action === 'tyv') {
    pay('Lønninger', RIVAL_COSTS.tyv);
    toast(`${rival.tyv.n} bliver hos dig`);
    rival.tyv = null;
  } else if (action === 'duel') {
    pay('Rivalen', RIVAL_COSTS.duel);
    rival.duel = state.day;
    if (Math.random() < duelChance()) {
      state.rep = clamp(state.rep + 3, 0, 100);
      rival.s = Math.max(20, rival.s - 6);
      rival.sejr = (rival.sejr || 0) + 1;
      awardStar(`${state.slot}-${state.d0}-duel-${state.day}`, 2);
      fireworkTime = 9;
      Lyd.fx('sejr');
      toast('Dit hold slog Frostkammen! 2 stjerner til dig');
    } else {
      state.rep = clamp(state.rep - 1.5, 0, 100);
      rival.s = Math.min(75, rival.s + 3);
      rival.tab = (rival.tab || 0) + 1;
      toast('Frostkammen vandt byduellen denne gang', 'bad');
    }
  } else if (action === 'køb' && canBuyRival()) {
    pay('Rivalen', RIVAL_COSTS.køb);
    rival.købt = 1;
    rival.m = null;
    rival.tyv = null;
    awardStar(`${state.slot}-${state.d0}-rival`, 10);
    fireworkTime = 16;
    Lyd.fx('sejr');
    toast('Frostkammen er din! 10 stjerner, flere gæster og en fast indtægt');
  }
  saveGame();
}

// Rivalens reklameskilt ved landevejen skifter tekst efter, hvad de har gang i
// Rivalens skilt ved landevejen.
let rivalSign = null;

// Viser rivalens skilt og skifter teksten efter det, de har gang i.
function drawRivalSign() {
  const rival = playing && state.riv;
  if (!rival) {
    if (rivalSign) {
      rivalSign.visible = false;
    }
    return;
  }
  const signText = rival.købt
    ? 'NU EN DEL AF SNETOPPEN'
    : rival.m === 'stop' && state.day <= rival.til
      ? 'LUKKET I DAG, DESVÆRRE'
      : rival.m === 'fest' && state.day <= rival.til
        ? 'STOR VINTERFESTIVAL'
        : rival.m === 'lift' && state.day <= rival.til + 1
          ? 'PRØV VORES NYE LIFT'
          : `LIFTKORT KUN ${rivalPassPrice()} KR`;
  if (!rivalSign) {
    rivalSign = new three.Group();
    rivalSign.add(
      new three.Mesh(
        buildGeometry((b) => {
          for (const x of [-5, 0, 5]) {
            b.beam(vector3(x, -2, -0.3), vector3(x, 3, -0.3), 0.18, 0x5f3b25);
          }
          b.rb(13.4, 5, 0.3, 0, 2.3, -0.2, 0x5f3b25, 0.1);
        }),
        modelMaterial,
      ),
    );
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 768;
    signCanvas.height = 280;
    const x = new three.CanvasTexture(signCanvas);
    x.colorSpace = three.SRGBColorSpace;
    const board = new three.Mesh(
      new three.PlaneGeometry(12.8, 4.5),
      new three.MeshLambertMaterial({ map: x }),
    );
    board.position.set(0, 4.8, 0.06);
    rivalSign.add(board);
    rivalSign.c = signCanvas;
    rivalSign.t = x;
    scene.add(rivalSign);
  }
  rivalSign.visible = true;
  if (rivalSign.k !== signText) {
    rivalSign.k = signText;
    const x = rivalSign.c.getContext('2d');
    x.fillStyle = '#24305e';
    x.fillRect(0, 0, 768, 280);
    x.fillStyle = '#8fd3f4';
    x.beginPath();
    x.moveTo(500, 280);
    x.lineTo(630, 90);
    x.lineTo(768, 280);
    x.fill();
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(588, 152);
    x.lineTo(630, 90);
    x.lineTo(676, 152);
    x.lineTo(652, 140);
    x.lineTo(630, 160);
    x.lineTo(608, 140);
    x.fill();
    x.font = '700 92px "Barlow Condensed",sans-serif';
    x.textBaseline = 'top';
    x.fillText('FROSTKAMMEN', 36, 40, 560);
    x.fillStyle = '#ffd84d';
    x.font = '600 58px "Barlow Condensed",sans-serif';
    x.fillText(signText, 36, 166, 690);
    rivalSign.t.needsUpdate = true;
  }
  const stateKey = state.b.length + '_' + state.paths.length + '_' + state.pistes.length;
  if (rivalSign.s !== stateKey) {
    rivalSign.s = stateKey;
    const x =
      [-88, 88, -118, 118, -150, 150, -60, 60].find(
        (x) =>
          !state.b.some((b) => distanceBetween(b.x, b.z, x, 108) < BUILDING_TYPES[b.t].r + 8) &&
          ![-6, 0, 6].some((d) => isInsideTrack(x + d, 108, [...state.paths, ...state.pistes], 2)),
      ) ?? -190;
    rivalSign.position.set(x, heightAt(x, 108), 108);
    rivalSign.rotation.y = x < 0 ? 0.25 : -0.25;
  }
}

// Fakkelløb og skishow: skilærerne kører ned i mørket, og byen samles ved foden
// Det skishow, der er i gang lige nu.
let activeShow = null;

// De to slags show med pris og krav til skilærere.
const SHOW_TYPES = {
  fakkel: {
    n: 'Fakkelløb',
    c: 25e3,
    lær: 2,
    tr: 50,
    N: 12,
    i: '12 skilærere kører ned i en lang, lysende slange',
  },
  stor: {
    n: 'Stort skishow',
    c: 90e3,
    lær: 4,
    tr: 110,
    N: 20,
    i: 'Fakkelløb, farvede blus, spring og fyrværkeri til sidst',
  },
};

// Op til seks åbne løjper, der egner sig til et show.
const showPistes = () =>
  state.pistes
    .filter((p) => !p.t && p.open && !p.lav && !p.tø && p.len > 40 && p.s[p.s.length - 1].y < 14)
    .sort(
      (a, b) =>
        distanceBetween(a.s[a.s.length - 1].x, a.s[a.s.length - 1].z, 0, 72) -
        distanceBetween(b.s[b.s.length - 1].x, b.s[b.s.length - 1].z, 0, 72),
    )
    .slice(0, 6);

// Hvad der mangler, før man kan holde et show.
const showMissing = (k) =>
  [
    !state.b.some((b) => b.t === 'skole') && 'en skiskole',
    state.staff.lær < SHOW_TYPES[k].lær && `${SHOW_TYPES[k].lær} skilærere (du har ${state.staff.lær})`,
    !showPistes().length && 'en åben løjpe, der ender i dalen',
  ].filter(Boolean);

// Hvor mange ekstra gæster aftenens show trækker.
const showCrowdBonus = () => (state.show?.dag === state.day ? SHOW_TYPES[state.show.k].tr : 0);

// Det show og den løjpe, spilleren har valgt i panelet.
let showChoice = { k: 'fakkel', p: '' };

// Bestiller det faste ugentlige show, hvis det er slået til.
function showDaily() {
  if (isSummerNow()) {
    return;
  }
  if (state.show && state.show.dag < state.day) {
    state.show = null;
  }
  const U = state.showU;
  if (
    U &&
    (state.day - 1) % 7 === 5 &&
    !state.show &&
    !showMissing(U.k).length &&
    canAfford(SHOW_TYPES[U.k].c)
  ) {
    pay('Skishow', SHOW_TYPES[U.k].c);
    state.show = { k: U.k, p: U.p, dag: state.day };
    toast(`I aften kl. 20: ${SHOW_TYPES[U.k].n.toLowerCase()}`);
  }
}

// Tager imod valg og køb i panelet for skishow.
function showClick(value) {
  const [action, choice] = value.split(':');
  if (action === 'k') {
    showChoice.k = choice;
  } else if (action === 'p') {
    showChoice.p = state.pistes[+choice].name;
  } else if (action === 'u') {
    state.showU = state.showU ? null : { k: showChoice.k, p: showChoice.p };
  } else if (action === 'køb') {
    const kind = showChoice.k;
    const showDay = state.h < 18.5 ? state.day : state.day + 1;
    if (state.show || showMissing(kind).length || !canAfford(SHOW_TYPES[kind].c)) {
      return;
    }
    pay('Skishow', SHOW_TYPES[kind].c);
    state.show = { k: kind, p: showChoice.p || showPistes()[0].name, dag: showDay };
    beep(700);
    toast(`${SHOW_TYPES[kind].n} ${showDay === state.day ? 'i aften' : 'i morgen'} kl. 20`);
  }
  saveGame();
}

// Lader kameraet følge showet.
function watchShow() {
  if (!activeShow) {
    return;
  }
  const e = activeShow.p.s[activeShow.p.s.length - 1];
  closeSheet();
  stopFollow();
  activeShow.kig = 1;
  cameraView.dist = 64;
  if (speed !== 1) {
    speed = 1;
    updateSpeedButtons();
  }
}

// Starter showet, holder øje med tiden og gør pengene op til sidst.
function stepShow(dt) {
  const planned = state.show;
  if (!activeShow) {
    if (!planned || planned.dag !== state.day || state.h < 19.2 || state.h > 21) {
      return;
    }
    const piste = state.pistes.find((piste) => piste.name === planned.p) || showPistes()[0];
    const type = SHOW_TYPES[planned.k];
    if (!piste || !piste.open || piste.lav || piste.tø || state.wx === 'storm') {
      earn('Skishow', type.c);
      state.show = null;
      toast(`${type.n} er aflyst på grund af vejret. Du har fået pengene tilbage`, 'bad');
      return;
    }
    const startDistance = Math.max(1, piste.len - 215);
    activeShow = {
      p: piste,
      k: planned.k,
      N: type.N,
      t: -12,
      v: 9,
      d0: startDistance,
      set: 0,
      sl: (piste.len - startDistance + type.N * 4.2) / 9 + 5,
    };
    for (const guest of guests) {
      if (guest.st === 'sleep' && Math.random() < 0.65) {
        guest.st = 'idle';
        guest.vis = true;
        guest.t = randomRange(5);
      }
    }
    toast(`${type.n} på ${piste.name} begynder om lidt`, '', ['Se showet', watchShow]);
    return;
  }
  activeShow.t += dt;
  if (activeShow.k === 'stor' && activeShow.t > activeShow.sl * 0.62 && !activeShow.fw) {
    activeShow.fw = 1;
    fireworkTime = Math.max(fireworkTime, 14);
  }
  if (activeShow.t < activeShow.sl) {
    return;
  }
  const spectators = activeShow.set;
  const kind = activeShow.k;
  const income = spectators * 55;
  const reputation = Math.min(kind === 'stor' ? 5 : 3, spectators / (kind === 'stor' ? 20 : 25));
  earn('Skishow', income);
  state.rep = clamp(state.rep + reputation, 0, 100);
  for (const guest of guests) {
    if (guest.show === state.day) {
      guest.mood = Math.min(100, guest.mood + 12);
      guest.say = 'Sikke et show! Det glemmer jeg aldrig';
      guest.t = Math.min(guest.t, randomRange(4));
    }
  }
  state.showS = { k: kind, n: spectators, ind: income, rp: reputation, day: state.day };
  state.show = null;
  activeShow = null;
  toast(
    `${formatNumber(spectators)} så med til ${SHOW_TYPES[kind].n.toLowerCase()}. De købte gløgg for ${formatKr(income)}`,
  );
}

// Sender en gæst hen for at se showet ved foden af løjpen.
function sendGuestToShow(g) {
  if (
    g.show === state.day ||
    g.vip ||
    g.staff ||
    g.kl ||
    g.y > 16 ||
    activeShow.t > activeShow.sl * 0.6 ||
    state.h < 19
  ) {
    return false;
  }
  g.show = state.day;
  if (Math.random() > 0.9) {
    return false;
  }
  const e = activeShow.p.s[activeShow.p.s.length - 1];
  const u = randomRange(5, 15);
  const v = randomRange(-17, 17);
  walkTo(g, e.x + e.tx * u - e.tz * v, e.z + e.tz * u + e.tx * v, () => {
    if (!activeShow) {
      return;
    }
    activeShow.set++;
    g.st = 'idle';
    g.t = Math.max(1, activeShow.sl - activeShow.t + randomRange(2));
    g.yaw = Math.atan2(-e.tx, -e.tz);
  });
  return true;
}

// Lyset fra faklerne: små flammer og et stort skær.
let torchPoints = null;

// Det højeste antal lyspunkter fra fakler.
const MAX_TORCH_POINTS = 320;

// Tegner skilærerne med fakler, blus og spring.
function drawShow() {
  if (!activeShow || !playing) {
    if (torchPoints) {
      torchPoints[0].visible = torchPoints[1].visible = false;
    }
    return;
  }
  if (!torchPoints) {
    torchPoints = [2.6, 10].map((size) => {
      const q = new three.BufferGeometry();
      q.setAttribute('position', new three.BufferAttribute(new Float32Array(MAX_TORCH_POINTS * 3), 3));
      q.setAttribute('color', new three.BufferAttribute(new Float32Array(MAX_TORCH_POINTS * 3), 3));
      const m = new three.Points(
        q,
        new three.PointsMaterial({
          size: size,
          map: softDotTexture,
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          blending: three.AdditiveBlending,
          fog: false,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 24;
      scene.add(m);
      return m;
    });
  }
  const [flames, glowPoints] = torchPoints;
  const currentShow = activeShow;
  const piste = currentShow.p;
  const finish = piste.s[piste.s.length - 1];
  let n = 0;
  let m = 0;
  const setPoint = (M, i, x, y, z, r, g, b) => {
    const a = M.geometry.attributes;
    a.position.setXYZ(i, x, y, z);
    a.color.setXYZ(i, r, g, b);
  };
  for (let i = 0; i < currentShow.N; i++) {
    let along = currentShow.d0 + Math.max(0, currentShow.t) * currentShow.v - i * 4.2;
    let x;
    let z;
    let yaw;
    let pose = 'stand';
    let hop = 0;
    let spin = 0;
    let lean = 0;
    const hasFlare = i > 11;
    const color = hasFlare ? LIGHT_CHAIN_COLORS[i % 5] : 0xff9a3c;
    tempColorA.set(color);
    if (along <= currentShow.d0) {
      pointOnPiste(piste, currentShow.d0, curvePoint);
      const o = ((i % 8) - 3.5) * 1.1;
      const b = (i >> 3) * 1.6;
      x = curvePoint.x - curvePoint.tz * o - curvePoint.tx * b;
      z = curvePoint.z + curvePoint.tx * o - curvePoint.tz * b;
      yaw = Math.atan2(curvePoint.tx, curvePoint.tz);
    } else if (along >= piste.len - 1) {
      const o = (i - (currentShow.N - 1) / 2) * 1.25;
      x = finish.x + finish.tx * 1.5 - finish.tz * o;
      z = finish.z + finish.tz * 1.5 + finish.tx * o;
      yaw = Math.atan2(finish.tx, finish.tz);
    } else {
      pointOnPiste(piste, along, curvePoint);
      const a = along * (hasFlare ? 0.11 : 0.15);
      const o = Math.sin(a) * piste.w * 0.32;
      x = curvePoint.x - curvePoint.tz * o;
      z = curvePoint.z + curvePoint.tx * o;
      yaw = Math.atan2(curvePoint.tx, curvePoint.tz) - Math.cos(a) * 0.55;
      lean = -Math.sin(a) * 0.3;
      pose = lean > 0 ? 'kortV' : 'kortH';
      if (hasFlare) {
        const u = (along % 32) / 9;
        if (u < 1) {
          hop = 4 * u * (1 - u) * 2.2;
          spin = u * 6.283;
          pose = 'grab';
        } else {
          pose = 'fri';
        }
      }
    }
    const y = heightAt(x, z) + 0.12 + hop;
    dummyObject.position.set(x, y, z);
    dummyObject.rotation.order = 'YXZ';
    dummyObject.rotation.set(0, yaw + spin, lean);
    dummyObject.scale.setScalar(1.06);
    dummyObject.updateMatrix();
    dummyObject.rotation.order = 'XYZ';
    drawFigure(pose, dummyObject.matrix, {
      jc: NEON_COLORS[0],
      pc: COLOR_BLACK,
      hc: HELMET_COLORS[2],
      sc: COLOR_BLACK,
      gear: 'ski',
      pole: false,
    });
    const flicker = 0.8 + 0.2 * Math.sin(animationTime * 23 + i * 4);
    const hx = x + Math.cos(yaw) * 0.7;
    const hz = z - Math.sin(yaw) * 0.7;
    setPoint(
      flames,
      n++,
      hx,
      y + 2.3,
      hz,
      tempColorA.r * flicker,
      tempColorA.g * flicker,
      tempColorA.b * flicker,
    );
    setPoint(
      glowPoints,
      m++,
      hx,
      y + 0.9,
      hz,
      tempColorA.r * 0.24 * flicker,
      tempColorA.g * 0.24 * flicker,
      tempColorA.b * 0.24 * flicker,
    );
    for (let j = 1; j < 9 && n < MAX_TORCH_POINTS; j++) {
      const q = 1 - j / 9;
      const u = (animationTime * 2 + j * 0.37 + i) % 1;
      setPoint(
        flames,
        n++,
        hx -
          curvePoint.tx * j * 0.55 * (along > currentShow.d0 && along < piste.len - 1 ? 1 : 0) +
          Math.sin(j * 7 + i) * 0.15,
        y + 2.3 + u * 0.9 * (j % 3),
        hz - curvePoint.tz * j * 0.55 * (along > currentShow.d0 && along < piste.len - 1 ? 1 : 0),
        tempColorA.r * q * 0.45,
        tempColorA.g * q * 0.38,
        tempColorA.b * q * 0.38,
      );
    }
  }
  if (currentShow.kig) {
    pointOnPiste(
      piste,
      clamp(
        currentShow.d0 + Math.max(0, currentShow.t) * currentShow.v - currentShow.N * 1.7,
        currentShow.d0,
        piste.len,
      ),
      curvePoint,
    );
    const k = clamp(0.03);
    cameraView.x = lerp(cameraView.x, curvePoint.x, currentShow.k1 ? k : 1);
    cameraView.z = lerp(cameraView.z, curvePoint.z, currentShow.k1 ? k : 1);
    const y = Math.atan2(curvePoint.tx, curvePoint.tz);
    const q = Math.atan2(Math.sin(y - cameraView.yaw), Math.cos(y - cameraView.yaw));
    cameraView.yaw += q * (currentShow.k1 ? 0.012 : 1);
    currentShow.k1 = 1;
  }
  [
    [flames, n],
    [glowPoints, m],
  ].forEach(([M, k]) => {
    M.visible = true;
    M.geometry.setDrawRange(0, k);
    M.geometry.attributes.position.needsUpdate = true;
    M.geometry.attributes.color.needsUpdate = true;
  });
}
