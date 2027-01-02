/*
  Kører lifterne og hele døgnet: gæster med bussen, regnskab ved midnat, vejr og ny sæson.
  En lift har q (køen), seats (gæster i hver stol eller kabine), off (hvor langt den er kørt), broken (tid til den virker) og wear (slid).
  state.h er klokken, state.day dagen, state.rep omdømmet fra 0 til 100, state.wx vejret, state.nwx vejret i morgen og state.today dagens penge.
*/

// Lifte
// Kører en lift: slid, nedbrud, og gæster der stiger på og af.
function updateLift(lift, dt) {
  if (lift.uro) {
    dt *= 0.6;
    lift.wear += (dt / 16) * 2;
  }
  const liftType = LIFT_TYPES[lift.type];
  const isOpen = state.h >= 8 && state.h < liftClosingHour(lift);
  const efficiency = lerp(0.45, 1, staffCoverage('lift'));
  if (lift.broken > 0) {
    lift.broken -= dt;
    if (!lift.sent && state.staff.tek) {
      lift.sent = true;
      movers.push({
        k: 'tek',
        x: 8,
        z: 88,
        home: [8, 88],
        to: lift,
        mesh: createSnowmobileMesh(0xf0a61d),
        t: 0,
      });
    }
    if (lift.broken <= 0) {
      lift.sent = false;
      pay('Reparationer', 6000);
      toast(lift.name + '-liften blev repareret af et firma udefra');
    }
    for (const riders of lift.seats) {
      for (const guest of riders) {
        if (Math.random() < dt * 0.05) {
          gripe(guest, 'ned', 5);
        }
      }
    }
    return;
  }
  if (!isOpen && !lift.seats.some((riders) => riders.length) && !lift.q.length) {
    return;
  }
  const travel =
    liftType.v *
    (1 + 0.15 * (lift.up.motor || 0)) *
    efficiency *
    (isWindy() && !lift.up.vind ? 0.75 : 1) *
    dt;
  lift.wear +=
    (dt / 16) * (lift.up.serv ? 0.5 : 1) * (staffCoverage('tek') < 1 ? 2.5 : 1) * (isWindy() ? 1.5 : 1);
  if (
    !(window.SAM?.form === 'sammen' && !SAM.v()) &&
    Math.random() < (dt / 16) * 0.0011 * lift.wear &&
    guests.length > 10
  ) {
    lift.broken = 70;
    toast(lift.name + '-liften er gået i stå', 'bad');
  }
  const liftKind = liftType.k;
  const boardCar = (i) => {
    const riders = lift.seats[i];
    if (riders.length || (!isOpen && state.h > liftClosingHour(lift) - 0.1)) {
      return;
    }
    while (lift.q.length && riders.length < liftType.cap) {
      const guest = lift.q.shift();
      guest.st = 'board';
      guest.car = i;
      guest.seat = riders.length;
      guest.bt = liftType.hold ? -riders.length * 0.05 : 0;
      riders.push(guest);
    }
  };
  const departCar = (i) => {
    for (const guest of lift.seats[i]) {
      if (guest.st === 'board') {
        guest.st = 'ride';
        guest.vis = !hasCabin(lift);
        lift.rode++;
        lift.sum++;
        guest.rides[lift.name] = (guest.rides[lift.name] || 0) + 1;
        if (guest.t < 8) {
          guest.mood = clamp(guest.mood + 1, 0, 100);
        }
      }
    }
  };
  const unloadCar = (i) => {
    lift.seats[i].forEach((guest, k) => {
      guest.st = 'off';
      guest.ov = 0;
      guest.ot = hasCabin(lift) ? -(k * 0.13 + (liftType.hold ? 0.3 : 0)) : 0;
      guest.oe = hasCabin(lift) ? randomRange(4, 8) : randomRange(0.6, 1.8);
      guest.ox =
        (liftType.hold ? (i ? 1 : -1) * lift.w : -lift.w) * (hasCabin(lift) ? randomRange(0.3, 1.3) : 1) +
        (hasCabin(lift) ? randomRange(-2, 2) : seatSideOffset(liftType, guest.seat) * 1.25);
      if (hasCabin(lift)) {
        carPosition(lift, lift.off + i * lift.gap, curvePoint, liftType.hold ? (i ? 1 : -1) : 0);
        guest.x = curvePoint.x;
        guest.z = curvePoint.z;
        guest.y = heightAt(curvePoint.x, curvePoint.z);
        guest.vis = false;
      }
      guest.en -= lift.up.komf ? 0 : 2;
      if (lift.up.komf) {
        guest.mood = Math.min(100, guest.mood + 1.5);
      }
    });
    lift.seats[i] = [];
  };
  // Svævebaner og skinnebaner holder ved stationen, mens folk går om bord
  if (liftType.hold) {
    if (lift.hold > 0) {
      lift.hold -= dt * efficiency;
      if (lift.hold <= 0) {
        const riders = lift.seats[lift.dock];
        if (!riders.length && lift.q.length) {
          boardCar(lift.dock);
          lift.hold = liftType.hold * 0.6;
          return;
        }
        if (!lift.seats.some((riders) => riders.length)) {
          lift.hold = 0.4;
          return;
        }
        departCar(lift.dock);
      }
      return;
    }
    const stationBefore = Math.floor(lift.off / lift.gap);
    lift.off += travel;
    const stationAfter = Math.floor(lift.off / lift.gap);
    if (stationAfter !== stationBefore) {
      const i = ((-stationAfter % 2) + 2) % 2;
      lift.off = stationAfter * lift.gap;
      lift.hold = liftType.hold;
      lift.dock = i;
      unloadCar(1 - i);
      boardCar(i);
    }
    return;
  }
  const runsInLoop = isLoopLift(liftKind);
  const loopLength = lift.P;
  const departPhase = runsInLoop ? phaseAtDistance(lift, liftKind === 'gondola' ? 0.5 : 1.5) : 0.5;
  const unloadPhase = runsInLoop
    ? phaseAtDistance(
        lift,
        lift.len - (liftKind === 'drag' ? 1.5 : liftKind === 'chair' ? 0.6 : -lift.w * 0.9),
      )
    : lift.len - 0.6;
  const boardingLead = ((2 * travel) / dt) * (runsInLoop ? 1 : 0.6);
  const previousOffset = lift.off;
  lift.off += travel;
  for (let i = 0; i < lift.nc; i++) {
    const placeOnLoop = (((previousOffset + i * lift.gap) % loopLength) + loopLength) % loopLength;
    const passesPoint = (x) => {
      x = ((x % loopLength) + loopLength) % loopLength;
      const d = (x - placeOnLoop + loopLength) % loopLength;
      return d < travel;
    };
    if (passesPoint(departPhase - boardingLead)) {
      boardCar(i);
    }
    if (passesPoint(departPhase)) {
      departCar(i);
    }
    if (passesPoint(unloadPhase) && lift.seats[i].length) {
      unloadCar(i);
    }
  }
}

// Sætter liftens stole eller kabiner og deres passagerer på plads.
function drawLift(lift) {
  const liftType = LIFT_TYPES[lift.type];
  const liftKind = liftType.k;
  const runsInLoop = isLoopLift(liftKind);
  if (liftKind === 'drag' && lift.reach?.length !== lift.nc) {
    lift.reach = Array(lift.nc).fill(0);
  }
  for (let i = 0; i < lift.nc; i++) {
    carPosition(lift, lift.off + i * lift.gap, curvePoint, liftType.hold ? (i ? 1 : -1) : 0);
    dummyObject.position.set(
      curvePoint.x,
      curvePoint.y - (liftKind === 'mat' ? -0.14 : liftKind === 'funi' ? -0.35 : 0.1),
      curvePoint.z,
    );
    dummyObject.rotation.order = 'YXZ';
    dummyObject.rotation.set(
      liftKind === 'funi' || liftKind === 'mat' ? -Math.atan(curvePoint.sl) : 0,
      runsInLoop ? curvePoint.yaw : lift.yaw + (curvePoint.up || liftType.hold ? 0 : Math.PI),
      0,
    );
    dummyObject.scale.setScalar(liftKind === 'mat' && !curvePoint.up ? 0 : 1);
    if (liftKind === 'drag') {
      // En tom stang er trukket op. Med folk på trækkes den ned og skråt bagud til hoften
      const isLoaded = lift.seats[i].some((guest) => guest.st === 'ride');
      const reach = (lift.reach[i] = lerp(lift.reach[i], isLoaded ? 1 : 0, 0.14));
      const back = (DRAG_BAR.behind - DRAG_BAR.hook + 0.2) * reach;
      const hipX = curvePoint.x - Math.sin(curvePoint.yaw) * DRAG_BAR.behind;
      const hipZ = curvePoint.z - Math.cos(curvePoint.yaw) * DRAG_BAR.behind;
      const drop = lerp(
        DRAG_BAR.length * 0.42,
        Math.max(1, dummyObject.position.y - heightAt(hipX, hipZ) - 0.62),
        reach,
      );
      dummyObject.rotation.x = Math.atan2(back, drop);
      dummyObject.scale.y = Math.hypot(drop, back) / DRAG_BAR.length;
    }
    dummyObject.updateMatrix();
    dummyObject.rotation.order = 'XYZ';
    lift.cars.setMatrixAt(i, dummyObject.matrix);
    const carX = curvePoint.x;
    const carZ = curvePoint.z;
    const carY = curvePoint.y;
    const carYaw = runsInLoop ? curvePoint.yaw : lift.yaw;
    for (const guest of lift.seats[i]) {
      if (guest.st !== 'ride') {
        continue;
      }
      guest.yaw = carYaw;
      const sideOffset = seatSideOffset(liftType, guest.seat);
      if (hasCabin(lift)) {
        guest.vis = false;
        guest.x = carX;
        guest.z = carZ;
        guest.y = carY - 3;
      } else {
        guest.vis = true;
        const behind = liftKind === 'drag' ? DRAG_BAR.behind : 0;
        guest.x = carX - Math.cos(carYaw) * sideOffset - Math.sin(carYaw) * behind;
        guest.z = carZ + Math.sin(carYaw) * sideOffset - Math.cos(carYaw) * behind;
        const along = (guest.x - lift.a[0]) * lift.dx + (guest.z - lift.a[1]) * lift.dz;
        const ground = heightAt(guest.x, guest.z);
        if (liftKind === 'mat') {
          guest.y = carY + 0.2;
        } else if (liftKind === 'drag') {
          guest.y = Math.max(ground + 0.2, rampHeightAt(lift, along, -lift.w) + 0.06);
        } else {
          // Man sætter sig, mens stolen løfter en fri af gulvet
          guest.y = lerp(ground + 0.38, carY - 3.6, smoothStep(1.3, 3, along));
        }
      }
    }
  }
  lift.cars.instanceMatrix.needsUpdate = true;
}

// Dagens gang
// Tid siden redderne sidst blev sendt ud. Det sker hvert halve sekund.
let dispatchTimer = 0;

// Hvor mange gæster der er på vej med bussen.
let waitingBusGuests = 0;

// Bussen: hvor den er, om den er væk, på vej ind, holder eller kører, og hvor længe.
let bus = { x: -250, st: 'væk', t: 4 };

// Hvor mange gæster der gerne vil komme i dag.
let demand = 0;

// Regner ud, hvor mange der vil komme i dag, ud fra lifte, løjper, pris, vejr og omdømme.
function planDay() {
  const liftDemand = state.lifts.reduce(
    (sum, lift) => sum + (lift.runs.length || lift.feeds?.length ? LIFT_TYPES[lift.type].dr : 0),
    0,
  );
  const attractionDemand =
    state.pistes.filter((p) => p.open && !p.luk && !p.tø).length * 9 +
    new Set(state.pistes.map((p) => p.diff)).size * 5 +
    state.pistes.reduce((sum, p) => sum + (p.up.park || 0) * 7 + (p.up.puk || 0) * 4 + (p.t ? 8 : 0), 0) +
    state.b.reduce(
      (sum, building) =>
        sum +
        (building.t === 'hop1' ? 12 : building.t === 'hop2' ? 34 : 0) +
        (building.up.spa ? 6 : 0) +
        (building.up.std || 0) * 2,
      0,
    ) +
    state.b.length * 1.5 +
    state.b.filter((building) => building.t === 'kirke').length * 8 +
    state.b.filter((building) => building.t === 'byhus').length * 2;
  const weekendFactor = state.day % 7 >= 5 || state.day % 7 === 0 ? 1.25 : 1;
  demand =
    state.ev.reduce(
      (sum, contest) =>
        sum + (contest.day === state.day && !contest.done ? EVENT_LEVELS[contest.lvl].crowd : 0),
      0,
    ) +
    phase().dm *
      (liftDemand +
        attractionDemand +
        countBuildings((building) => building.t === 'isslot') * 10 +
        countBuildings((building) => building.t === 'karrusel') * 6 +
        countBuildings((building) => building.t === 'skojte') * 8 +
        Math.min(34, openTracks().reduce((sum, p) => sum + p.len, 0) / 9)) *
      lerp(0.35, 1.35, state.rep / 100) *
      clamp(1.9 - (0.9 * state.p.kort) / fairPassPrice(), 0.05, 1.5) *
      WEATHER_TYPES[state.wx].a *
      (['sne', 'storm'].includes(state.før) && !isSnowing() && !isWindy() ? 1.2 : 1) *
      vipReviewEffect() *
      (1 + campaignBoost()) *
      weekendFactor *
      (isSummerNow() ? 1 : clamp(state.snow / 40, 0.25, 1)) +
    (isSummerNow() ? 0 : 0);
  if (!liftDemand && !(isSummerNow() && openTracks().length)) {
    demand = 0;
  }
  if (isSummerNow()) {
    demand +=
      phase().dm *
      lerp(0.35, 1.35, state.rep / 100) *
      (countBuildings((building) => building.t === 'udsigt') * 9 +
        countBuildings((building) => building.t === 'sø') * 12 +
        Math.min(60, openTracks().reduce((sum, p) => sum + p.len, 0) / 6)) *
      WEATHER_TYPES[state.wx].a;
  }
}

// Alt, der sker ved midnat: løn, regnskab, vejr, sne og ny sæson.
function newDay() {
  syncStaffList();
  pay('Lønninger', totalWages() + state.team.reduce((sum, t) => sum + 600 + TRAINING_LEVELS[t.tr].c, 0));
  dayPeople();
  pay(
    'Drift',
    state.lifts.reduce(
      (sum, lift) => sum + LIFT_TYPES[lift.type].run * (1 + 0.12 * (lift.up.motor || 0)),
      0,
    ) +
      state.pistes.reduce((sum, p) => sum + (p.up.sne || 0) * 350 + (p.up.lys || 0) * 500, 0) +
      state.b.reduce((sum, building) => sum + BUILDING_TYPES[building.t].up, 0) +
      (state.tog ? 6000 : 0),
  );
  if (state.loan) {
    pay('Renter', state.loan * 0.004);
  }
  const dayResult = Object.entries(state.today).reduce((sum, [k, v]) => sum + (k === 'Lån' ? 0 : v), 0);
  state.hist.push(Math.round(dayResult));
  state.hist = state.hist.slice(-14);
  state.yest = state.today;
  state.today = {};
  state.acc = { n: [0, 0, 0], w: 0, c: 0 };
  state.day++;
  checkSeasonChange();
  for (const k in state.say) {
    state.say[k] = Math.floor(state.say[k] * 0.35);
  }
  state.c.best = Math.max(state.c.best, dayResult);
  state.s0.inc += dayResult;
  const previousPhase = phase(state.day - 1);
  const currentPhase = phase();
  state.før = state.wx;
  state.wx = state.nwx || rollWeather(state.day);
  state.nwx = rollWeather(state.day + 1);
  state.snow = clamp(
    state.snow +
      (state.wx === 'storm'
        ? randomRange(26, 44)
        : isSnowing()
          ? randomRange(12, 26)
          : state.wx === 'tø'
            ? -randomRange(9, 16)
            : -randomRange(1, 4)) -
      currentPhase.melt * (state.wx === 'sol' ? 1 : 0.5),
    0,
    180,
  );
  if (isSummerNow()) {
    state.snow = 0;
  }
  updateFavorite();
  endCampaigns();
  wearUngroomed();
  rivalDay();
  showDaily();
  updateAnimalsDaily();
  waitingByCar = waitingByTrain = 0;
  for (const k in state.kn || {}) {
    state.kn[k].d = 0;
  }
  updateSnowLine(currentPhase);
  updateAvalancheDanger(currentPhase);
  for (const lift of state.lifts) {
    lift.rode = 0;
    lift.wear *= lerp(1, 0.35, state.staff.tek ? staffCoverage('tek') : 0);
  }
  for (const p of state.paths) {
    p.rode = 0;
  }
  for (const q of state.pistes) {
    q.rode = 0;
    q.q = clamp(q.q + (isSnowing() ? 25 : 0) - (state.snow < 35 && !q.guns ? 14 : 0) + q.guns * 12, 0, 100);
    tintPiste(q);
  }
  if (state.money < 0 && state.mode === 'svær') {
    state.bad++;
    if (state.bad >= 4) {
      toast('Banken har lukket kassen. Du er gået konkurs', 'bad');
      speed = 0;
      updateSpeedButtons();
      openSheet('konkurs');
    } else {
      toast(`Kontoen er i minus. Om ${4 - state.bad} dage lukker banken`, 'bad');
    }
  } else {
    state.bad = 0;
  }
  if (state.money < 0 && state.mode === 'let' && !state.loan) {
    state.loan += 1e5;
    state.money += 1e5;
    toast('Banken gav dig et lån på 100.000 kr');
  }
  planDay();
  if (dayOfSeason() === 1 && state.day > 1) {
    const lastSeason = state.gl || { k: 'v', dage: 30 };
    const playedShare = Math.min(1, lastSeason.dage / (lastSeason.k === 's' ? 20 : 30));
    state.last = {
      n: seasonNumber() - 1,
      k: lastSeason.k,
      g: state.total - state.s0.total,
      inc: state.s0.inc,
      rep: state.rep,
      bonus: Math.round((state.rep * 2000 * (lastSeason.k === 's' ? 0.67 : 1) * playedShare) / 1000) * 1000,
    };
    state.gl = null;
    state.s0 = { total: state.total, inc: 0 };
    earn('Sæsonbonus', state.last.bonus);
    if (playedShare > 0.7) {
      awardStar(
        state.slot + '-s' + state.last.n + '-' + (state.last.g % 9973),
        state.last.rep >= 80 ? 4 : state.last.rep >= 60 ? 3 : 2,
      );
    }
    if (isSummerNow()) {
      state.snow = 0;
      state.sl = 0.93;
    } else {
      state.snow = 60;
      state.sl = lastSeason.k === 's' ? 0.06 : 0.18;
    }
    if (playing) {
      speed = 0;
      updateSpeedButtons();
      Lyd.fx('sejr');
      if (!state.byt) {
        openSheet('slut');
      }
    }
  } else if (previousPhase !== currentPhase) {
    toast(`${currentPhase.n}! ${currentPhase.i}`);
  } else {
    const q = windForecast();
    toast(
      `Dag ${state.day}: ${WEATHER_TYPES[state.wx].n.toLowerCase()}${isSummerNow() ? '' : ` og ${formatNumber(state.snow)} cm sne`}` +
        (q.luk.length
          ? `. Vinden topper kl. ${formatHour(q.top)} med ${formatNumber(q.v)} m/s. ${forecastText(q)}`
          : ['sne', 'storm'].includes(state.før) && !isSnowing()
            ? '. Nysne og klart vejr trækker flere gæster til'
            : ''),
    );
  }
  checkSnowCover(true);
  if (state.før === 'storm') {
    buryInSnow();
  }
  olympicsNewDay();
  planVipVisit();
  decorate();
  saveGame();
}

// Rykker spillet frem og gør det, der hører til en ny time, fx kirkeklokker.
function stepGame(dt) {
  const hr = state.h | 0;
  stepDay(dt);
  if (state.byt && playing) {
    return performSeasonChange();
  }
  state.c.max = Math.max(state.c.max, guests.length);
  if ((state.h | 0) !== hr) {
    if (playing && (state.h | 0) === 10) {
      startEventToday();
    }
    if (state.h >= 23 && state.h < 24) {
      state.c.bed = Math.max(
        state.c.bed,
        state.b.reduce((a, b) => a + b.beds, 0),
      );
    }
    if (playing && [8, 12, 17].includes(state.h | 0) && state.b.some((b) => b.t === 'kirke')) {
      Lyd.fx('klokke', (state.h | 0) === 12 ? 4 : 2);
    }
  }
}

// Lader uret gå og flytter bus, lifte, gæster, reddere og maskiner. Natten går hurtigere.
function stepDay(dt) {
  const isNight = state.h >= 22.5 || state.h < 6.5;
  const timeFactor = isNight ? 5 : 1;
  const previousHour = state.h;
  state.h += (dt / 16) * timeFactor;
  if (state.h >= 24) {
    state.h -= 24;
    newDay();
  }
  if (previousHour < 7 && state.h >= 7) {
    planDay();
  }
  if (
    state.h > 15.2 &&
    state.h < 18.8 &&
    guests.length + guestsOnTheWay() < guestCapacity() + showCrowdBonus()
  ) {
    addArrivals((((eveningDemand() + showCrowdBonus()) / 3.6) * dt) / 16);
  }
  if (state.h > 7.8 && state.h < 13 && guests.length + guestsOnTheWay() < guestCapacity()) {
    addArrivals(((demand / 5.2) * dt) / 16);
  }
  stepCars(dt * timeFactor);
  stepTrain(dt * timeFactor);
  // Bus
  bus.t -= dt;
  if (bus.st === 'væk' && bus.t <= 0 && waitingBusGuests >= 3 && !(state.vejsne > 0)) {
    bus.st = 'ind';
    bus.x = -215;
  } else if (bus.st === 'ind') {
    bus.x += 40 * dt * clamp((-7 - bus.x) / 16 + 0.12, 0.12, 1);
    if (bus.x > -7.3) {
      bus.st = 'stop';
      bus.t = 2.5;
      const passengers = Math.min(26, waitingBusGuests | 0);
      waitingBusGuests -= passengers;
      for (let i = 0; i < passengers; i++) {
        const guest = spawnGuest(-7 + randomRange(-5, 5), 95 + randomRange(-0.5, 0.5));
        assignCampaignGuest(guest);
        guest.t = i * 0.12;
      }
    }
  } else if (bus.st === 'stop' && bus.t <= 0) {
    bus.st = 'ud';
  } else if (bus.st === 'ud') {
    bus.x += 30 * dt;
    if (bus.x > 215) {
      bus.st = 'væk';
      bus.t = 1.5;
    }
  }
  const guestStep = isNight ? dt * 4 : dt;
  for (const lift of state.lifts) {
    updateLift(lift, guestStep);
  }
  for (const guest of guests) {
    updateGuest(guest, guestStep);
  }
  updateSkiClasses(dt);
  stepAvalanches(dt, timeFactor);
  checkWind(dt);
  updateWishes(dt);
  stepPlowing(dt);
  if (playing) {
    updateVip();
    stepShow(dt);
    updateAnimals(dt);
  }
  for (const guest of guests) {
    if (guest.dead && guest === selected) {
      closeSheet();
    }
  }
  for (const guest of guests) {
    if (guest.dead && guest.hotel) {
      guest.hotel.beds--;
      guest.hotel = null;
    }
  }
  guests = guests.filter((guest) => !guest.dead);
  if ((dispatchTimer = dispatchTimer + dt) > 0.5) {
    dispatchTimer = 0;
    dispatchRescuers();
  }
  updateMovers(dt);
  // Pistemaskiner
  stepGroomers((dt / 16) * timeFactor);
  for (const run of state.pistes) {
    if (run.guns && state.snow < 70) {
      run.q = Math.min(100, run.q + (dt / 16) * run.guns * 0.8);
    }
  }
  for (const building of state.b) {
    if (building.t === 'baal') {
      for (const guest of guests) {
        if (
          guest.vis &&
          guest.st !== 'ski' &&
          distanceBetween(guest.x, guest.z, building.x, building.z) < 14
        ) {
          guest.mood = Math.min(100, guest.mood + dt * 0.05);
        }
      }
    }
  }
}
