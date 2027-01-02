/*
  Kører et løb, både når man ser på, og når man selv er med
  Styring, porte, hop, tricks og point
  Løberen selv: t er tiden, air om man er i luften, spin og rot drejning, miss missede porte
*/

// Begynder løbet, når man vil se på.
function startWatch() {
  const R = race;
  R.mode = 'se';
  speed = 1;
  updateSpeedButtons();
  closeSheet();
  R.next = 0;
  R.wait = 1;
  R.done = [];
  if (R.x) {
    xcStart(R);
    R.next = R.field.length;
  }
  raceHud(true);
}

// Begynder løbet, når man selv vil køre, alene eller i et stævne.
function startSelf(free) {
  const raceData = race;
  raceData.mode = 'selv';
  if (!free) {
    speed = 1;
    updateSpeedButtons();
  }
  closeSheet();
  const own = state.team.length ? [...state.team].sort((a, b) => b.niv - a.niv)[0] : null;
  raceData.self = {
    d: 2,
    o: 0,
    a: 0,
    v: 4,
    t: -2.6,
    miss: 0,
    pts: 0,
    gi: 0,
    steer: 0,
    bonus: own ? (own.niv - 50) * 0.0012 : 0,
    name: own ? own.n : 'Dig',
    own,
    air: 0,
    spin: 0,
    rot: 0,
  };
  if (raceData.b) {
    Object.assign(raceData.self, {
      s: -28 * BUILDING_TYPES[raceData.b.t].hop,
      k: BUILDING_TYPES[raceData.b.t].hop,
      bal: 0,
      bad: 0,
      tap: null,
      ph: 0,
    });
  }
  if (raceData.p?.mtb) {
    raceData.self.d = mtbStartDist(raceData.p);
  } else if (raceData.p) {
    const startDist = selfStartDist(raceData.p, raceData);
    const i = raceData.tr.tr.findIndex((q) => q[0] >= startDist);
    raceData.self.d = startDist;
    raceData.mål = selfEndDist(raceData.p, raceData);
    raceData.kr = referenceTimeAt(raceData, startDist) - referenceTimeAt(raceData, 2);
    if (i > 4) {
      const a = raceData.tr.tr[i - 4];
      const b = raceData.tr.tr[i];
      raceData.self.v = clamp((b[0] - a[0]) * 10, 4, 12);
    }
  }
  buildCloseUp(raceData);
  if (raceData.x) {
    const levelInfo = EVENT_LEVELS[raceData.ev.lvl];
    raceData.self.pw = clamp(
      Math.max(own ? own.niv / 100 : 0, (levelInfo.lo + levelInfo.hi) / 200 + 0.04),
      0,
      1,
    );
    if (raceData.free) {
      raceData.field = [];
    }
    xcStart(raceData, raceData.self);
    raceData.self.t = -3;
  }
  cameraView.cut = true;
  fireworkTime = 0;
  raceHud(true);
}

// Viser eller skjuler tekster, knapper og hjælp under et løb.
function raceHud(showHud) {
  byId('race').hidden = !showHud;
  byId('dock').hidden = showHud;
  document.querySelector('.top').hidden = document.querySelector('.row2').hidden = showHud;
  if (showHud) {
    const raceData = race;
    byId('rN').textContent = raceData.free
      ? raceData.p
        ? raceData.p.name
        : raceData.bl
          ? 'Bjergløb'
          : 'Langrend'
      : `${DISCIPLINES[raceData.ev.k].n}, ${EVENT_LEVELS[raceData.ev.lvl].n}`;
    byId('rB').textContent = raceData.mode === 'selv' ? 'Stop' : 'Til resultatet';
    byId('rI').textContent =
      raceData.mode !== 'selv'
        ? ''
        : raceData.p?.mtb
          ? matchMedia('(pointer:fine)').matches
            ? 'Sving med piletasterne, og brems med pil ned før de skarpe sving. ' +
              'Tryk mellemrum i luften for at lave en salto'
            : 'Træk til siden for at svinge, og træk nedad for at bremse. ' +
              'Tryk i luften for at lave en salto'
          : raceData.x
            ? (matchMedia('(pointer:fine)').matches
                ? 'Hold mellemrum nede for at give gas'
                : 'Hold fingeren nede for at give gas') + '. Slip, så du får kræfterne igen'
            : raceData.b
              ? 'Tryk præcis, når du når kanten. Hold derefter balancen'
              : raceData.ev.k === 'mo'
                ? matchMedia('(pointer:fine)').matches
                  ? 'Sving fra side til side med piletasterne, så du kører mellem puklerne. ' +
                    'Tryk mellemrum i luften for at snurre'
                  : 'Træk fingeren fra side til side, så du kører mellem puklerne. Tryk i luften for at snurre'
                : raceData.ev.k === 'fs' || (raceData.free && raceData.gates.length)
                  ? 'Træk fingeren til siden for at svinge. Tryk i luften for at snurre'
                  : matchMedia('(pointer:fine)').matches
                    ? 'Sving med piletasterne'
                    : 'Hold fingeren på skærmen, og træk til siden for at svinge';
    byId('rL').innerHTML = '';
    byId('rE').hidden = !(raceData.x && raceData.mode === 'selv');
  }
}

// Stopper turen: lukker den, udgår af stævnet eller går til resultatet.
function quitRace() {
  if (!race) {
    return;
  }
  if (race.free) {
    closeRace();
    return;
  }
  if (race.mode === 'selv' && race.self && !race.self.done) {
    race.self.done = 1;
    race.self.dnf = 1;
    finishSelf();
  } else {
    finishEvent();
  }
}

// Et tryk under løbet: sætter af på skihoppet eller laver tricks i luften.
function raceTap() {
  const q = race?.self;
  if (!q || q.t < 0 || race.x) {
    return;
  }
  if (race.b) {
    if (q.tap === null && q.s < 2 * q.k) {
      q.tap = q.s;
      Lyd.fx('sus', 1);
    }
  } else if (q.air > 0) {
    q.spin += race.p?.mtb ? Math.PI * 2 : Math.PI;
  }
}

// Bruges ikke længere.
let slowUnused = 0;

// Kører løbet et øjeblik frem, sender løbere af sted og viser stillingen.
function stepRace(dt) {
  const raceData = race;
  if (!raceData || !raceData.mode) {
    return;
  }
  if (raceData.mode === 'selv') {
    return stepSelf(dt);
  }
  const gameSpeed = Math.max(1, speed);
  dt *= gameSpeed;
  if (raceData.x) {
    return xcWatch(raceData, dt);
  }
  raceData.clock += dt;
  raceData.wait -= dt;
  if (raceData.wait <= 0 && raceData.next < raceData.field.length) {
    const q = raceData.field[raceData.next++];
    q.t = 0;
    raceData.run.push(q);
    raceData.wait = raceData.b ? 5.5 : 4.5;
  }
  for (const q of raceData.run) {
    q.t += dt;
    if ((q.dnf && q.t > q.T * q.dnf) || q.t >= q.T) {
      q.fin = 1;
      raceData.done.push(q);
      if (q.own) {
        Lyd.fx('køb');
      }
    }
  }
  raceData.run = raceData.run.filter((q) => !q.fin);
  raceData.done.sort(compareResults(raceData));
  const shownRacer = raceData.run[0];
  if (shownRacer) {
    const shownPos = racerPosition(raceData, shownRacer);
    if (shownPos) {
      cameraView.x = lerp(cameraView.x, shownPos.x, clamp(dt * 4));
      cameraView.z = lerp(cameraView.z, shownPos.z, clamp(dt * 4));
      cameraView.dist = lerp(cameraView.dist, raceData.b ? 78 : 52, clamp(dt * 2));
    }
    byId('rT').textContent =
      shownRacer.n +
      (shownRacer.own ? ' (dit hold)' : '') +
      (raceData.b
        ? ''
        : '  ' +
          (['fs', 'mo'].includes(raceData.ev.k) ? '' : formatRaceTime(shownRacer.t * RACE_CLOCK_FACTOR)));
  }
  byId('rL').innerHTML = raceData.done
    .slice(0, 5)
    .map(
      (q, i) =>
        `<li class="${q.own ? 'own' : ''}"><b>${i + 1}</b> ${q.nat} ${q.n}<span>${resultText(raceData, q)}</span>` +
        '</li>',
    )
    .join('');
  if (
    !raceData.run.length &&
    raceData.next >= raceData.field.length &&
    (raceData.end = (raceData.end || 0) + dt) > 1.5
  ) {
    finishEvent();
  }
}

// Viser de fem forreste i langrend og bjergløb.
const xcShowStandings = (R, A) => {
  const L = [...A].sort((a, b) => (b.fin || 0) - (a.fin || 0) || (a.fin ? a.r - b.r : b.d - a.d));
  const f = L[0];
  byId('rL').innerHTML = L.slice(0, 5)
    .map(
      (q, i) =>
        `<li class="${q.own || q === R.self ? 'own' : ''}"><b>${i + 1}</b> ${q.nat || 'DEN'} ${q.n || q.name}<span>` +
        (q.fin
          ? formatRaceTime(q.r)
          : i && !f.fin
            ? '+' + (((f.d - q.d) / (R.bl ? 3.3 : 6)) * clockFactorFor(R)).toFixed(1).replace('.', ',')
            : '') +
        '</span></li>',
    )
    .join('');
};

// Kører langrendsløbet frem, når man ser på, og følger den forreste.
function xcWatch(raceData, dt) {
  for (let stepsLeft = Math.ceil(dt / 0.05), stepTime = dt / stepsLeft; stepsLeft--;) {
    xcStepAll(stepTime);
  }
  const leader = [...raceData.run].filter((q) => !q.fin).sort((a, b) => b.d - a.d)[0];
  if (leader) {
    const cameraSpot = xcPositionAt(raceData, leader.d - 3, 0);
    cameraView.x = lerp(cameraView.x, cameraSpot.x, clamp(dt * 4));
    cameraView.z = lerp(cameraView.z, cameraSpot.z, clamp(dt * 4));
    cameraView.dist = lerp(cameraView.dist, 46, clamp(dt * 2));
    byId('rT').textContent =
      (raceData.laps > 1
        ? `Omgang ${Math.min(raceData.laps, (1 + Math.max(0, leader.d) / raceData.x.len) | 0)}/${raceData.laps}   `
        : '') + formatRaceTime(raceData.clock * clockFactorFor(raceData));
  }
  raceData.li = (raceData.li || 0) - dt;
  if (raceData.li < 0) {
    raceData.li = 0.4;
    xcShowStandings(raceData, raceData.run);
  }
  if ((!leader && (raceData.end = (raceData.end || 0) + dt) > 1.5) || raceData.clock > 200) {
    finishEvent();
  }
}

// Kører langrendsløbet frem, når man selv er med, med nedtælling og kræfter.
function xcSelf(raceData, player, dt) {
  const countBefore = Math.ceil(-player.t);
  player.t += dt;
  if (player.t < 0) {
    if (countBefore !== raceData.cn) {
      raceData.cn = countBefore;
      Lyd.fx('bip', 1);
    }
    byId('rT').textContent = String(Math.ceil(-player.t));
    updateChaseCam(raceData, player);
    return;
  }
  if (raceData.cn !== 0) {
    raceData.cn = 0;
    Lyd.fx('bip', 2);
  }
  raceData.hold = !!(raceData.hd || keys.has(' ') || keys.has('ArrowUp') || keys.has('w'));
  if (player.t > 6 && byId('rI').textContent) {
    byId('rI').textContent = '';
  }
  const tiredBefore = player.ti;
  xcStepAll(dt, player);
  if (player.ti > 0 && tiredBefore <= 0) {
    Lyd.fx('pust');
  }
  player.ph2 = (player.ph2 || 0) + dt * (raceData.hold && player.ti <= 0 ? 3.1 : 2);
  if (((player.ph2 * 2) | 0) !== player.pk) {
    player.pk = (player.ph2 * 2) | 0;
    if (player.sl < 0.06 && player.pk % 2) {
      Lyd.fx('stav');
    }
  }
  const racerCount = raceData.run.length + 1;
  byId('rT').textContent =
    player.ti > 0
      ? 'Syret til! Få luft'
      : (raceData.free ? '' : `Nr. ${raceData.pl || player.pl || 1} af ${racerCount}   `) +
        (raceData.laps > 1
          ? `Omgang ${Math.min(raceData.laps, (1 + Math.max(0, player.d) / raceData.x.len) | 0)}/${raceData.laps}   `
          : '') +
        formatRaceTime(player.t * clockFactorFor(raceData));
  const energyBar = byId('rE');
  energyBar.className = player.ti > 0 || player.e < 0.2 ? 'low' : player.læ ? 'lee' : '';
  energyBar.firstElementChild.style.width = player.e * 100 + '%';
  raceData.li = (raceData.li || 0) - dt;
  if (!raceData.free && raceData.li < 0) {
    raceData.li = 0.25;
    xcShowStandings(raceData, [...raceData.run, player]);
    raceData.pl = player.pl;
  }
  if (player.fin) {
    player.done = 1;
    finishSelf();
  }
  updateChaseCam(raceData, player);
}

// Hvor en løber er lige nu, og hvordan figuren skal stå.
function racerPosition(raceData, racer) {
  if (raceData.x) {
    const P = xcPositionAt(raceData, racer.d, racer.o || 0);
    return {
      x: P.x,
      y: P.y,
      z: P.z,
      yaw: Math.atan2(P.tx, P.tz),
      lean: 0,
      pose:
        racer.fin || racer.v < 0.3
          ? 'stand'
          : racer.sl > 0.07 && !raceData.bl
            ? 'tuck'
            : (raceData.clock *
                  (raceData.bl ? 1.3 : 1) *
                  (racer.gas || (racer === raceData.self && raceData.hold && racer.ti <= 0) ? 3.1 : 2) +
                  (racer.pw || 0) * 7) %
                  1 <
                0.5
              ? 'xcA'
              : 'xcB',
    };
  }
  if (raceData.b) {
    const hopHouse = raceData.b;
    const k = BUILDING_TYPES[hopHouse.t].hop;
    const progress = racer.t / racer.T;
    const lengthRatio = racer.dist / (hopHouse.t === 'hop2' ? 125 : 62);
    const s =
      progress < 0.45
        ? -28 * k * (1 - Math.pow(progress / 0.45, 1.8))
        : progress < 0.8
          ? (36 * k * lengthRatio * (progress - 0.45)) / 0.35
          : 36 * k * lengthRatio + 14 * k * (1 - Math.pow(1 - (progress - 0.8) / 0.2, 2));
    const h = skiJumpPoint(hopHouse.x, hopHouse.z, hopHouse.r, k, s, lengthRatio);
    return {
      x: h.x,
      y: h.y,
      z: h.z,
      yaw: hopHouse.r,
      pitch: progress < 0.45 ? 0.45 : progress < 0.8 ? 0.6 : 0,
      pose: 'tuck',
    };
  }
  if (raceData.p.mtb) {
    return mtbRunPos(raceData, racer);
  }
  const referenceRun = raceData.tr;
  const i = Math.min(referenceRun.tr.length - 1, ((racer.t / racer.T) * referenceRun.tr.length) | 0);
  let [d, o, a] = referenceRun.tr[i];
  const isFreestyle = raceData.ev.k === 'fs';
  let rail = null;
  if (isFreestyle || raceData.ev.k === 'mo') {
    // Løberen skal ramme midten af hoppet og lande lige
    for (const k of raceData.gates) {
      const near = clamp((9 - Math.abs(d - k.d)) / 4);
      o = lerp(o, k.o, near);
      a *= 1 - near;
    }
    // I freestyle glider løberne på rails. På pukkelpisten kører de uden om
    for (const k of raceData.p.rail || []) {
      const s = d - k.d;
      const near = clamp(Math.min(s + 7, RAIL_LENGTH + 7 - s) / 5);
      if (isFreestyle) {
        o = lerp(o, k.o, near);
        a *= 1 - near;
        if (near > 0) {
          rail = k;
        }
        continue;
      }
      const away = o === k.o ? -Math.sign(k.o) || 1 : Math.sign(o - k.o);
      o += away * Math.max(0, 2.1 - Math.abs(o - k.o)) * near;
    }
  }
  pointOnPiste(raceData.p, d, curvePoint);
  let x = curvePoint.x - curvePoint.tz * o;
  let z = curvePoint.z + curvePoint.tx * o;
  const spot = rail && railPoint(rail, x, z);
  if (spot) {
    x = spot.x;
    z = spot.z;
  }
  let y = heightAt(x, z) + 0.25 + mogulHeight(raceData.p, d, o);
  let spinAngle = 0;
  let pitch = 0;
  let onJump = false;
  if (spot?.near > 0) {
    // Løberen drejer sig på tværs og glider hen over railen
    y = Math.max(y, jumpTop(rail, x, z, true) + 0.12);
    spinAngle = 1.57 * spot.near;
    onJump = true;
  }
  let inAir = false;
  if (isFreestyle || raceData.ev.k === 'mo') {
    for (const k of raceData.gates) {
      const s = d - k.d;
      if (s > -k.length - 0.6 && s <= 0) {
        y = Math.max(y, jumpTop(k, x, z) + 0.12);
        pitch = k.pitch * clamp((s + k.length) / 0.8);
        onJump = true;
      }
      if (s > 0 && s < 10) {
        const progress = s / 10;
        pitch = k.pitch * (1 - progress);
        inAir = progress > 0.12 && progress < 0.85;
        // Flugten begynder præcis på hoppets kant
        const edgeTop = (k.corners[2] + k.corners[3]) / 2 + 0.12;
        const takeoff = Math.max(0.3, edgeTop - heightAt(k.x, k.z) - 0.25);
        y = heightAt(x, z) + 0.25 + mogulHeight(raceData.p, d, o) * progress;
        y += takeoff * (1 - progress) + k.h * 5 * progress * (1 - progress);
        spinAngle = progress * Math.PI * 2 * (1 + Math.round(racer.sk / 45));
      }
    }
  }
  return {
    x,
    y,
    z,
    yaw: Math.atan2(curvePoint.tx, curvePoint.tz) - a + spinAngle,
    lean: a * 0.5,
    pitch,
    onJump,
    pose: inAir ? 'grab' : ['sl', 'fs', 'mo'].includes(raceData.ev.k) ? 'ski' : 'tuck',
  };
}

// Hvor højt over sneen løberen er på kanten af hoppet, så flugten begynder præcis dér.
function takeoffHeight(raceData, player, jump) {
  const distance = player.d;
  const isFlying = player.air;
  player.d = jump.d - 0.05;
  player.air = 0;
  const edge = selfPosition(raceData, player);
  player.d = distance;
  player.air = isFlying;
  return clamp(edge.y - pisteSurfaceHeight(raceData.p, edge.x, edge.z, player.o), 0.3, 3.5);
}

// Lader ens egen løber glide på en rail, når man rammer den, og giver point, når man når hele vejen.
function slideOnRail(piste, player, dt) {
  if (player.air > 0) {
    player.rail = null;
    return;
  }
  const rail = (piste.rail || []).find(
    (k) =>
      player.d > k.d - RAIL_ENTRY &&
      player.d < k.d + RAIL_LENGTH + RAIL_EXIT &&
      (player.rail === k || (player.d < k.d + 1 && Math.abs(player.o - k.o) < 1)),
  );
  if (rail) {
    if (!player.rail) {
      Lyd.fx('sus', 1);
    }
    player.o = lerp(player.o, rail.o, clamp(dt * 8));
    player.a = lerp(player.a, 0, clamp(dt * 8));
  } else if (player.rail) {
    player.pts += 80;
    player.say = 'Flot rail!';
    player.sayT = 1.5;
    Lyd.fx('køb');
  }
  const leaving = rail && player.d > rail.d + RAIL_LENGTH;
  player.rot = lerp(player.rot || 0, rail && !leaving ? 1.57 : 0, clamp(dt * 9));
  player.rail = rail || null;
}

// Styrer ens egen tur på ski: styring, porte, hop, tricks, point og mål.
function stepSelf(dt) {
  const raceData = race;
  const player = raceData.self;
  if (player.done) {
    return;
  }
  if (raceData.x) {
    return xcSelf(raceData, player, dt);
  }
  player.t += dt;
  if (player.t < 0) {
    byId('rT').textContent = Math.ceil(-player.t) > 2 ? 'Klar?' : String(Math.ceil(-player.t));
    updateChaseCam(raceData, player);
    return;
  }
  if (raceData.kr) {
    player.t += raceData.kr;
    raceData.t0 = player.t;
    raceData.kr = 0;
  }
  if (player.t > 4 + (raceData.t0 || 0) && byId('rI').textContent) {
    byId('rI').textContent = '';
  }
  const keySteer =
    (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
  const steer = keySteer || player.steer;
  if (raceData.p?.mtb) {
    return mtbSelf(raceData, player, steer, dt);
  }
  if (raceData.b) {
    const k = player.k;
    if (player.ph === 0) {
      const v = (6 + 20 * Math.pow(1 + player.s / (28 * k), 0.7)) * Math.sqrt(k);
      player.s += v * dt;
      player.vv = v;
      byId('rT').textContent = player.s < -6 * k ? 'Vent …' : 'Nu!';
      if (player.s >= 3 * k || (player.tap !== null && player.s >= 0)) {
        const e = player.tap === null ? 1 : Math.min(1, Math.abs(player.tap) / (v * 0.26));
        player.pw = 1 - e;
        player.ph = 1;
        player.s = 0;
        player.air = 0;
        player.w = randomRange(-1, 1) > 0 ? 1 : -1;
      }
    } else if (player.ph === 1) {
      player.air += dt;
      player.w += randomRange(-3.5, 3.5) * dt;
      player.bal = clamp(player.bal + (player.w * 0.9 + player.bal * 0.7 - steer * 3.4) * dt, -1, 1);
      player.bad += Math.abs(player.bal) * dt;
      player.rt =
        0.72 + 0.25 * player.pw + 0.11 * (1 - Math.min(1, (player.bad / Math.max(0.1, player.air)) * 1.3));
      player.s += Math.max(9, 19 * Math.sqrt(k)) * dt;
      byId('rT').textContent =
        Math.abs(player.bal) < 0.35 ? 'Godt!' : player.bal > 0 ? 'Læn mod venstre' : 'Læn mod højre';
      if (player.s >= 36 * k * player.rt) {
        player.ph = 2;
        player.land = player.s;
        player.fall = Math.abs(player.bal) > 0.88;
        Lyd.fx(player.fall ? 'riv' : 'sus', 1);
      }
    } else {
      player.s += 12 * dt * Math.max(0, 1 - (player.s - player.land) / (17 * k));
      player.e2 = (player.e2 || 0) + dt;
      if (player.e2 > 1.7) {
        const K = raceData.b.t === 'hop2' ? 125 : 62;
        player.dist = K * player.rt * (player.fall ? 0.92 : 1);
        player.r =
          player.dist * 1.2 +
          (player.fall ? 18 : 40 + 18 * (1 - Math.min(1, (player.bad / Math.max(0.1, player.air)) * 1.5)));
        player.done = 1;
        finishSelf();
      }
    }
    updateChaseCam(raceData, player);
    return;
  }
  const prevDist = player.d;
  if (player.air > 0) {
    player.d += player.v * dt;
  } else {
    skiGlide(player, raceData.p, steer, Math.abs(steer) < 0.15, dt, player.bonus);
  }
  if (!player.air && Math.abs(steer) > 0.5 && Math.random() < dt * 2) {
    Lyd.fx('sus', 0.7);
  }
  for (const k of raceData.gates) {
    if (!(prevDist < k.d && player.d >= k.d)) {
      continue;
    }
    if (k.h) {
      if (!(player.air > 0) && Math.abs(player.o - k.o) < (k.halfSpan || 1.7) + 0.1) {
        player.air = 0.001;
        player.kh = takeoffHeight(raceData, player, k);
        player.kd = k.d;
        player.spin = player.rot = 0;
        player.al = clamp(player.v * 0.62, 7, 13);
        Lyd.fx('sus', 1);
      }
    } else {
      const ok = Math.abs(player.o - k.o) < DISCIPLINES[raceData.ev.k].hw + 0.25;
      if (!ok) {
        player.miss++;
        Lyd.fx('riv');
      } else {
        Lyd.fx('køb');
      }
    }
  }
  if (raceData.ev.k === 'fs' || raceData.free) {
    slideOnRail(raceData.p, player, dt);
  }
  if (player.air > 0) {
    player.rot = Math.min(player.spin, player.rot + dt * 9.5);
    if (player.d - player.kd > player.al) {
      const left = player.spin - player.rot > 0.9;
      const n = Math.round(player.rot / Math.PI);
      player.air = 0;
      if (left) {
        player.v *= 0.35;
        Lyd.fx('riv');
        player.say = 'Av! Du landede skævt';
      } else {
        player.pts += 60 + n * 110 + (n > 3 ? 120 : 0);
        player.say = n ? `${n * 180} grader!` : 'Pænt hop';
        Lyd.fx('køb');
      }
      player.sayT = 1.5;
      player.spin = player.rot = 0;
    }
  }
  if (raceData.ev.k === 'mo' && !player.air) {
    const mogulZone = mogulCourse(raceData.p);
    if (player.d > mogulZone.d0 + 2 && player.d < mogulZone.d1 - 2) {
      const h = mogulHeight(raceData.p, player.d, player.o) / MOGUL_SIZE.h;
      const insideMoguls = player.o > mogulZone.a0 + 0.2;
      player.zt = (player.zt || 0) + dt;
      if (insideMoguls) {
        player.gd = (player.gd || 0) + dt * clamp(1.35 - h * 1.15);
        if (h > 0.55) {
          player.v *= 1 - dt * 0.9 * h;
        }
        const turnSide = Math.sign(player.a);
        if (Math.abs(player.a) > 0.1 && turnSide !== player.ls) {
          player.ls = turnSide;
          player.sv = (player.sv || 0) + 1;
        }
        if (h > 0.9 && player.v > 12.5 && Math.random() < dt * 3) {
          player.v *= 0.6;
          player.fejl = (player.fejl || 0) + 1;
          player.say = 'Puh, en stor pukkel!';
          player.sayT = 0.9;
          Lyd.fx('riv');
        }
      } else if (!(player.sayT > 0)) {
        player.say = 'Kør ind mellem puklerne til højre';
        player.sayT = 0.3;
      }
    }
  }
  const mogulScore = () => {
    const mogulZone = mogulCourse(raceData.p);
    const n = clamp((player.d - mogulZone.d0) / mogulZone.len, 0.08, 1);
    const turnPoints =
      60 *
      clamp(
        (0.62 * (player.gd || 0)) / Math.max(0.1, player.zt || 0) +
          0.38 * Math.min(1, (player.sv || 0) / (((n * mogulZone.len) / MOGUL_SIZE.l) * 0.7)) -
          0.05 * (player.fejl || 0),
      );
    const speedPoints = 20 * clamp(((player.zt ? (mogulZone.len * n) / player.zt : 0) - 4) / 6);
    return turnPoints + speedPoints * (player.zt ? 1 : 0) + 20 * clamp(player.pts / 520);
  };
  player.sayT = (player.sayT || 0) - dt;
  byId('rT').textContent =
    player.sayT > 0
      ? player.say
      : raceData.ev.k === 'mo'
        ? (player.zt ? mogulScore().toFixed(1).replace('.', ',') + ' p.' : 'Pukler forude') +
          `   ${Math.round(player.v * 4.2)} km/t`
        : raceData.ev.k === 'fs'
          ? player.pts + ' p.'
          : formatRaceTime(player.t * RACE_CLOCK_FACTOR + player.miss * 2) +
            `   ${Math.round(player.v * 4.2)} km/t` +
            (player.miss ? `   ${player.miss} port${player.miss > 1 ? 'e' : ''} misset` : '');
  if (player.d >= (raceData.mål || raceEnd(raceData.p))) {
    if (raceData.mål) {
      player.t += Math.max(
        0,
        referenceTimeAt(raceData, raceEnd(raceData.p)) - referenceTimeAt(raceData, raceData.mål),
      );
    }
    player.done = 1;
    player.r =
      raceData.ev.k === 'mo'
        ? mogulScore()
        : raceData.ev.k === 'fs'
          ? player.pts
          : player.t * RACE_CLOCK_FACTOR + player.miss * 2;
    finishSelf();
  }
  updateChaseCam(raceData, player);
}
