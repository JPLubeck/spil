/*
  Flytter hver gæst lidt ad gangen: gang, kø, lift, ski, langrend, fald og søvn.
  g.st er det, gæsten er i gang med, fx walk (går), queue (kø), ride (i lift), ski, xc (langrend eller vandring), in (indenfor) eller down (faldet).
  g.d er, hvor langt gæsten er nede ad løjpen, v er farten, t er en tæller, og vis er, om gæsten kan ses.
*/

// Steder ved en lift: d langs liften, x på tværs
// Et sted ved liften, målt langs med den og til siden.
const liftSpot = (l, d, x) => [l.a[0] + l.dx * d + l.dz * x, l.a[1] + l.dz * d - l.dx * x];

// Hvor langt til siden en plads i stoleliften eller slæbeliften sidder.
const seatSideOffset = (t, k) => (k - (t.cap - 1) / 2) * (t.k === 'chair' || t.k === 'drag' ? -0.85 : 0);

// Hvor nummer så og så mange i køen skal stå.
function queuePosition(l, i) {
  const t = LIFT_TYPES[l.type];
  const K = t.k;
  const n = K === 'mat' ? 1 : t.hold ? 7 : Math.min(8, Math.max(t.cap, 2));
  const r = (i / n) | 0;
  const back = {
    mat: 1.6,
    drag: l.w + 3.4,
    chair: l.w + 3.4,
    gondola: l.w + 6,
    tram: (t.sz?.[2] || 6) * 0.82 + 4,
    funi: (t.sz?.[2] || 6) * 0.86 + 4,
  }[K];
  const bl = (r / 9) | 0;
  const rr = bl % 2 ? 8 - (r % 9) : r % 9;
  return liftSpot(
    l,
    -back - rr * 1.35,
    (t.hold || K === 'mat' ? 0 : -l.w) +
      ((i % n) - (n - 1) / 2) * 0.95 +
      (r % 2 ? 0.12 : -0.12) -
      bl * (n * 0.95 + 1.3),
  );
}

// Fælles plads til det punkt på en løjpe, vej eller lift, der lige er slået op.
const curvePoint = {};

// Glider væk fra liften: et kort stykke ligeud ned ad rampen, og så i et blødt sving ud på løjpen.
function glideOffLift(guest, lift, dt) {
  guest.vis = true;
  const along = (guest.x - lift.a[0]) * lift.dx + (guest.z - lift.a[1]) * lift.dz;
  const across = (guest.x - lift.a[0]) * lift.dz - (guest.z - lift.a[1]) * lift.dx;
  guest.ov = lerp(guest.ov || 2, 4.8, clamp(dt * 1.1));
  const nextAlong = along + guest.ov * dt;
  const nextAcross = lerp(across, guest.ox, clamp(dt * 0.9));
  [guest.x, guest.z] = liftSpot(lift, nextAlong, nextAcross);
  const ground = Math.max(
    heightAt(guest.x, guest.z) + 0.2,
    rampHeightAt(lift, nextAlong, nextAcross) + 0.06,
  );
  guest.y = Math.max(ground, lerp(guest.y, ground, clamp(dt * 5)));
  const heading = lift.yaw + Math.atan2(nextAcross - across, Math.max(0.01, nextAlong - along));
  guest.yaw = heading;
  if (nextAlong >= lift.len + lift.w + guest.oe) {
    const v = guest.ov;
    guest.ov = 0;
    chooseRun(guest, lift);
    if (guest.st === 'ski' && guest.d === 0) {
      startTurn(guest, lift, v, heading);
    }
  }
}

// Hvor meget en gående gæst er løftet fra jorden af en bro. Minus betyder nede i en tunnel.
function walkLift(guest) {
  const { fra, til } = guest;
  if (!fra || !til || fra.path !== til.path || !til.path.over?.length) {
    return 0;
  }
  const left = distanceBetween(guest.x, guest.z, guest.tx, guest.tz);
  const d = lerp(fra.d, til.d, clamp(1 - left / (guest.trin || 1)));
  return trackLift(til.path, d)
    ? trackSurfaceHeight(til.path, d, guest.x, guest.z) - heightAt(guest.x, guest.z)
    : 0;
}

// Et punkt på den bløde bue gennem fire punkter. u går fra 0 til 1.
const arcAt = (p, u, axis) => {
  const w = 1 - u;
  return (
    w * w * w * p[0][axis] + 3 * w * w * u * p[1][axis] + 3 * w * u * u * p[2][axis] + u * u * u * p[3][axis]
  );
};

// Buen mellem to steder, der hver har en retning. size er, hvor langt den følger retningen.
const arcBetween = (from, to, size) => [
  [from[0], from[1]],
  [from[0] + from[2] * size, from[1] + from[3] * size],
  [to[0] - to[2] * size, to[1] - to[3] * size],
  [to[0], to[1]],
];

// Lægger en blød bue fra liften ud på løjpen uden om stationen, så gæsten holder farten og ikke vender på stedet.
function startTurn(guest, lift, v, heading) {
  const trail = guest.piste;
  const [topX, topZ] = lift.b;
  const clearance = lift.w + 1.4;
  const { hut } = lift;
  const [hutX, hutZ] = hut ? liftSpot(lift, lift.len + hut.along, hut.across) : [1e9, 1e9];
  // Nogle løjper begynder over liften og går ned forbi den. Så kommer gæsten først ind på løjpen efter stationen
  const furthest = Math.min(24, trail.len * 0.4);
  let d = Math.min(3, furthest);
  for (let q = 0; q < furthest; q++) {
    pointOnPiste(trail, q, curvePoint);
    if (
      distanceBetween(curvePoint.x, curvePoint.z, topX, topZ) < clearance + 2.2 ||
      distanceBetween(curvePoint.x, curvePoint.z, hutX, hutZ) < 7
    ) {
      d = Math.max(d, q + 1);
    }
  }
  pointOnPiste(trail, d, curvePoint);
  // De, der sad ved siden af hinanden, bliver ved siden af hinanden
  const across = (guest.x - lift.a[0]) * lift.dz - (guest.z - lift.a[1]) * lift.dx;
  const room = Math.max(0, trail.w / 2 - 1);
  const side = clamp(-(across + lift.w) * 0.9 + randomRange(-0.4, 0.4), -room, room);
  const endX = curvePoint.x - curvePoint.tz * side;
  const endZ = curvePoint.z + curvePoint.tx * side;
  const reach = distanceBetween(guest.x, guest.z, endX, endZ);
  const start = [guest.x, guest.z, Math.sin(heading), Math.cos(heading)];
  const end = [endX, endZ, curvePoint.tx, curvePoint.tz];
  let arcs = [arcBetween(start, end, reach * 0.35)];
  let nearest = 1e9;
  let highest = 0;
  for (let u = 0.1; u < 1; u += 0.1) {
    const x = arcAt(arcs[0], u, 0);
    const z = arcAt(arcs[0], u, 1);
    nearest = Math.min(
      nearest,
      distanceBetween(x, z, topX, topZ),
      distanceBetween(x, z, hutX, hutZ) - 2.3 + clearance,
    );
    highest = Math.max(highest, (x - guest.x) * lift.dx + (z - guest.z) * lift.dz);
  }
  const endAlong = (endX - topX) * lift.dx + (endZ - topZ) * lift.dz;
  if (endAlong < clearance && (nearest < clearance || highest > 3)) {
    // Løjpen går ned forbi liften. Så vender gæsten tæt rundt om hjulet eller lige ud til siden
    const startAlong = (guest.x - topX) * lift.dx + (guest.z - topZ) * lift.dz;
    const endAcross = (endX - topX) * lift.dz - (endZ - topZ) * lift.dx;
    const way = endAcross > across ? 1 : -1;
    const passesHut = way > 0 && hut && endAlong < hut.along + 2;
    const turnAlong = Math.max(startAlong + 1.4, clearance + 0.3, passesHut ? hut.along + 2.6 : 0) + Math.abs(side) * 0.3;
    const turnAcross = way > 0 ? Math.max(across + 1.4, Math.min(0, endAcross - 1)) : across - 1.8;
    const stops = [
      start,
      [...liftSpot(lift, lift.len + turnAlong, turnAcross), lift.dz * way, -lift.dx * way],
    ];
    if (passesHut && endAcross > 0 && endAcross < hut.across + 4) {
      // Uden om huset og nedad på den anden side af det
      stops[1] = [...liftSpot(lift, lift.len + turnAlong, hut.across - 0.5), lift.dz, -lift.dx];
      stops.push([
        ...liftSpot(lift, lift.len + hut.along - 0.6, hut.across + 2.6 + Math.abs(side) * 0.3),
        -lift.dx,
        -lift.dz,
      ]);
    }
    stops.push(end);
    arcs = stops
      .slice(1)
      .map((to, i) =>
        arcBetween(stops[i], to, distanceBetween(stops[i][0], stops[i][1], to[0], to[1]) * 0.38),
      );
  }
  guest.turn = { arcs, u: 0, lift };
  guest.d = d;
  guest.x0 = endX - curvePoint.x;
  guest.z0 = endZ - curvePoint.z;
  guest.v = v;
  // Steder, hvor gæsten sætter sig eller falder, regnes fra enden af svinget
  guest.plop = guest.plop && guest.plop + d;
  guest.fall = guest.fall && Math.max(guest.fall, d + 4);
}

// Kører gæsten gennem svinget fra liften til løjpen.
function followTurn(guest, dt) {
  const { arcs, lift } = guest.turn;
  const arc = arcs[0];
  const { x, z } = guest;
  guest.v = lerp(guest.v, guest.sk ? 6.2 : 4.6, clamp(dt * 0.8));
  // Hvor langt et lille skridt på buen er lige her
  const ahead = Math.min(1, guest.turn.u + 0.02);
  const before = ahead - 0.02;
  const pace = Math.hypot(
    arcAt(arc, ahead, 0) - arcAt(arc, before, 0),
    arcAt(arc, ahead, 1) - arcAt(arc, before, 1),
  );
  guest.turn.u = Math.min(1, guest.turn.u + (0.02 * guest.v * dt) / Math.max(0.02, pace));
  guest.x = arcAt(arc, guest.turn.u, 0);
  guest.z = arcAt(arc, guest.turn.u, 1);
  const along = (guest.x - lift.a[0]) * lift.dx + (guest.z - lift.a[1]) * lift.dz;
  const across = (guest.x - lift.a[0]) * lift.dz - (guest.z - lift.a[1]) * lift.dx;
  const ground = Math.max(heightAt(guest.x, guest.z) + 0.24, rampHeightAt(lift, along, across) + 0.06);
  guest.y = Math.max(ground, lerp(guest.y, ground, clamp(dt * 6)));
  if (distanceBetween(x, z, guest.x, guest.z) > 1e-4) {
    const yaw = Math.atan2(guest.x - x, guest.z - z);
    const change = Math.atan2(Math.sin(yaw - guest.yaw), Math.cos(yaw - guest.yaw));
    guest.yaw = yaw;
    // Læner sig ind i svinget
    guest.lean = lerp(guest.lean || 0, clamp(-change / Math.max(dt, 0.001) / 6, -0.3, 0.3), clamp(dt * 5));
  }
  if (guest.turn.u >= 1) {
    guest.turn.u = 0;
    arcs.shift();
    if (!arcs.length) {
      guest.turn = null;
    }
  }
}

// Resultatet fra rideThePark. Det samme genbruges hver gang.
const parkRide = { side: 0, up: 0, spin: 0, pitch: 0, air: false, item: null };

// Funparken: fører gæsten op over hop og rails eller uden om dem. side er, hvor langt fra midten gæsten vil køre.
function rideThePark(guest, trail, side) {
  parkRide.up = parkRide.spin = parkRide.pitch = 0;
  parkRide.air = false;
  parkRide.item = null;
  // På en løjpe med pukler er der ikke plads til at køre uden om, så dér tager alle hoppet
  const joins = guest.trick || (trail.up.puk && !guest.puk);
  for (const k of trail.kick) {
    const s = guest.d - k.d;
    if (s < -11 || s > 11) {
      continue;
    }
    if (!joins) {
      side = keepClearOf(k, trail, side, clamp((10 - Math.max(-s, s * 2)) / 5));
      continue;
    }
    side = lerp(side, k.o, clamp((11 - Math.abs(s)) / 6));
    const flight = !guest.trick ? 5 : k.h > 1.5 ? 11 : 8;
    if (s > -k.length - 0.6 && s <= 0) {
      parkRide.item = k;
      parkRide.pitch = k.pitch;
    } else if (s > 0 && s < flight) {
      const u = s / flight;
      parkRide.up = k.h * (1 - u) + k.h * (guest.trick ? 4.5 : 1.2) * u * (1 - u);
      parkRide.spin = !guest.trick || guest.id % 3 ? 0 : u * 6.283;
      parkRide.pitch = k.pitch * (1 - u);
      parkRide.air = true;
    }
  }
  for (const k of trail.rail) {
    const s = guest.d - k.d;
    if (s < -9 || s > RAIL_LENGTH + 6) {
      continue;
    }
    const near = clamp(Math.min(s + 9, RAIL_LENGTH + 6 - s) / 5);
    if (!guest.trick) {
      side = keepClearOf(k, trail, side, near);
      continue;
    }
    side = lerp(side, k.o, near);
    if (s > -3 && s < RAIL_LENGTH + 4) {
      parkRide.item = k;
    }
  }
  parkRide.side = side;
}

// Flytter gæsten over på den frie side af et hop eller en rail. amount er, hvor meget den skal flytte sig.
function keepClearOf(item, trail, side, amount) {
  const direction = item.o > 0 ? -1 : 1;
  const free = Math.min(trail.w / 2 - 0.5, item.halfSpan + (item.rail ? 1.5 : 0.7) - Math.abs(item.o));
  return direction * lerp(side * direction, Math.max(side * direction, free), amount);
}

// Gæsten går hen ad vejen mod sit mål.
function updateWalking(guest, dt) {
  const dx = guest.tx - guest.x;
  const dz = guest.tz - guest.z;
  const distance = Math.hypot(dx, dz);
  const isGlidingDown = guest.y - (guest.haev || 0) - heightAt(guest.tx, guest.tz) > 7 && guest.gear;
  const v =
    (guest.bd ? 8 : isGlidingDown ? 10 : guest.skub ? 5.2 : guest.sti && guest.way ? 6.2 : 4.6) *
    (guest.vip && !guest.bd ? 1.6 : 1) *
    dt;
  guest.glide = isGlidingDown;
  if (distance <= v && guest.way) {
    if (guest.way.length) {
      nextWaypoint(guest);
    } else {
      guest.tx = guest.fx;
      guest.tz = guest.fz;
      guest.way = null;
      guest.bd = null;
      guest.fra = guest.til = null;
    }
    guest.mood = Math.min(100, guest.mood + 0.05);
  } else if (distance <= v) {
    guest.x = guest.tx;
    guest.z = guest.tz;
    guest.glide = false;
    const f = guest.then;
    guest.st = 'idle';
    guest.t = 1;
    f && f();
  } else {
    guest.x += (dx / distance) * v;
    guest.z += (dz / distance) * v;
    guest.yaw = Math.atan2(dx, dz);
  }
  guest.haev = walkLift(guest);
  guest.tun = guest.haev < 0;
  guest.y = heightAt(guest.x, guest.z) + guest.haev + (guest.bd ? 0.33 : 0);
  if (!isGlidingDown) {
    guest.en -= (dt / 16) * (guest.bd ? 0.5 : 3);
  }
}

// Gæsten står i kø og rykker frem. Bliver ventetiden for lang, går den igen.
function updateQueueing(guest, dt) {
  const lift = guest.lift;
  const [x, z] = queuePosition(lift, lift.q.indexOf(guest));
  const v = clamp(dt * 2.2);
  guest.x = lerp(guest.x, x, v);
  guest.z = lerp(guest.z, z, v);
  guest.y = heightAt(guest.x, guest.z) + 0.2;
  guest.yaw = lift.yaw;
  guest.t += dt;
  if (guest.t > 32) {
    gripe(guest, 'kø', 7);
  }
  if (guest.t > 70 || state.h > liftClosingHour(lift) - 0.2) {
    lift.q.splice(lift.q.indexOf(guest), 1);
    guest.rides[lift.name] = (guest.rides[lift.name] || 0) + 3;
    decideNextActivity(guest);
  }
}

// Gæsten stiger på liften.
function updateBoarding(guest, dt) {
  const lift = guest.lift;
  const liftType = LIFT_TYPES[lift.type];
  const liftKind = liftType.k;
  guest.bt += dt;
  if (guest.bt > 0) {
    let x;
    let z;
    if (hasCabin(lift)) {
      carPosition(
        lift,
        lift.off + guest.car * lift.gap,
        curvePoint,
        liftType.hold ? (guest.car ? 1 : -1) : 0,
      );
      x = curvePoint.x;
      z = curvePoint.z;
      if (distanceBetween(guest.x, guest.z, x, z) < 1.3) {
        guest.vis = false;
      }
    } else {
      [x, z] = liftSpot(
        lift,
        liftKind === 'mat' ? 0.5 : liftKind === 'drag' ? 1.5 - DRAG_BAR.behind : 1.5,
        -lift.w + seatSideOffset(liftType, guest.seat),
      );
    }
    const v = clamp(dt * (hasCabin(lift) ? 2.6 : 2.9));
    guest.x = lerp(guest.x, x, v);
    guest.z = lerp(guest.z, z, v);
    guest.y = heightAt(guest.x, guest.z) + (liftKind === 'chair' ? 0.38 : 0.2);
  }
  guest.yaw = lift.yaw;
}

// Gæsten træder ud af en kabine ved toppen.
function leaveCabin(guest, dt) {
  guest.ot += dt;
  const lift = guest.lift;
  if (guest.ot > 0) {
    guest.vis = true;
    const [x, z] = liftSpot(lift, lift.len + lift.w + guest.oe, guest.ox);
    const distance = distanceBetween(guest.x, guest.z, x, z);
    const v = 3.2 * dt;
    guest.yaw = Math.atan2(x - guest.x, z - guest.z);
    if (distance < v + 0.2) {
      guest.y = heightAt(guest.x, guest.z);
      chooseRun(guest, lift);
    } else {
      guest.x += ((x - guest.x) / distance) * v;
      guest.z += ((z - guest.z) / distance) * v;
      guest.y = Math.max(
        heightAt(guest.x, guest.z) + 0.1,
        lerp(guest.y, heightAt(guest.x, guest.z) + 0.1, clamp(dt * 1.7)),
      );
    }
  }
}

// Gæstens plads på løjpen lige nu: side er afstanden fra midten, up er højden over sneen, spin er drejningen i luften,
// og moguls er, hvor meget puklerne bestemmer (0 til 1). Genbruges, så der ikke laves nyt for hver gæst.
const skiMove = { side: 0, up: 0, spin: 0, moguls: 0 };

// Sætter farten op eller ned efter niveau, løjpe og sving.
function updateSkiSpeed(guest, trail, style, dt) {
  const turnCosine = Math.cos(guest.d * guest.freq + guest.off);
  const targetSpeed = trail.t
    ? 8 + trail.diff * 2
    : [4.3, 7.5, 11.5, 15.5][guest.sk] + trail.diff * [0.3, 1, 1.9, 2.3][guest.sk];
  guest.v = lerp(
    guest.v,
    targetSpeed *
      (trail.mtb ? [1.9, 1.5, 1.25, 1.12][guest.sk] : 1) *
      (style ? style.v * (1 - 0.14 * Math.abs(Math.sin(guest.d * guest.freq + guest.off))) : 1) *
      (trail.t || trail.diff <= guest.sk ? 1 : 0.72) *
      (trail.t || guest.sk > 1
        ? 1
        : guest.sk
          ? 0.7 + 0.3 * Math.abs(turnCosine)
          : 0.28 + 0.72 * turnCosine * turnCosine) *
      (trail.til ? 0.36 + 0.64 * clamp((trail.len - guest.d) / 24) : 1) *
      (guest.puk && guest.d > mogulZone(trail)?.d0 - 3 && guest.d < mogulZone(trail)?.d1 ? 0.62 : 1),
    clamp(dt * (guest.sk ? 0.9 : 2.2)),
  );
}

// Gæster, der leger sig ned, laver små hop og drejninger undervejs.
function addPlayfulJumps(guest, trail, style) {
  if (style === SKI_STYLES.leg && !guest.trick && !guest.puk && trail.len - guest.d > 9) {
    const k = (guest.d + guest.id * 7) % 34;
    if (k < 7) {
      if (!guest.luft) {
        guest.luft = [3.142, 6.283, 3.142, 0][((guest.d / 34 + guest.id) | 0) % 4] || 0.001;
      }
      const u = k / 7;
      skiMove.up += 4 * u * (1 - u) * (guest.sk === 3 ? 1.5 : 0.9);
      skiMove.spin += guest.luft * u;
    } else if (guest.luft) {
      if (guest.luft > 3 && guest.luft < 4) {
        guest.bag = 1 - guest.bag;
      }
      guest.luft = 0;
    }
  } else if (guest.luft) {
    guest.luft = 0;
  }
}

// Fører gæsten gennem puklerne eller uden om dem.
function rideMoguls(guest, trail) {
  const mogulStretch = mogulZone(trail);
  if (!mogulStretch) {
    return;
  }
  skiMove.moguls = clamp((guest.d - mogulStretch.d0 + 9) / 9) * clamp((mogulStretch.d1 + 7 - guest.d) / 7);
  if (guest.puk) {
    const w1 = (mogulStretch.a1 - mogulStretch.a0) / 2;
    const c = mogulStretch.a0 + w1 + Math.sin(guest.off * 7) * Math.max(0, w1 - 2);
    const mogulSway = Math.sin((guest.d / MOGUL_SIZE.l) * 3.142 + guest.off) * 0.8;
    skiMove.side = lerp(
      skiMove.side,
      clamp(c + mogulSway, mogulStretch.a0 + 0.5, mogulStretch.a1 - 0.5),
      skiMove.moguls,
    );
    skiMove.up += mogulHeight(trail, guest.d, skiMove.side);
  } else {
    skiMove.side = lerp(
      skiMove.side,
      Math.min(skiMove.side * 0.55 - trail.w * 0.23, mogulStretch.a0 - 0.7),
      skiMove.moguls,
    );
  }
}

// Sætter gæsten på løjpen ud fra skiMove og løfter den op på hop og rails.
function placeSkier(guest, usesPark, dt) {
  let x = curvePoint.x - curvePoint.tz * skiMove.side;
  let z = curvePoint.z + curvePoint.tx * skiMove.side;
  if (usesPark && parkRide.item?.rail) {
    // Railen er lige, også når løjpen svinger
    const rail = parkRide.item;
    const along = (x - rail.x) * rail.tx + (z - rail.z) * rail.tz;
    const near = clamp(Math.min(along + RAIL_ENTRY, RAIL_LENGTH + RAIL_EXIT - along) / RAIL_ENTRY);
    x = lerp(x, rail.x + rail.tx * along, near);
    z = lerp(z, rail.z + rail.tz * along, near);
    skiMove.spin += 1.57 * near;
  }
  const blendIn = guest.blend * guest.blend * (3 - 2 * guest.blend);
  guest.x = lerp(curvePoint.x + guest.x0, x, blendIn);
  guest.z = lerp(curvePoint.z + guest.z0, z, blendIn);
  guest.y = heightAt(guest.x, guest.z) + 0.24 + skiMove.up;
  if (usesPark && parkRide.item) {
    guest.y = Math.max(guest.y, jumpTop(parkRide.item, guest.x, guest.z, parkRide.item.rail) + 0.12);
  }
  guest.flyver = usesPark && parkRide.air && guest.trick;
  guest.pit = usesPark ? lerp(guest.pit || 0, parkRide.pitch, clamp(dt * 12)) : 0;
}

// Drejer gæsten og læner den ind i svinget.
function leanIntoTurn(guest, turnPhase, style) {
  const c = Math.cos(turnPhase) * guest.amp * guest.freq * 1.15;
  guest.yaw = Math.atan2(curvePoint.tx - curvePoint.tz * c, curvePoint.tz + curvePoint.tx * c);
  guest.yaw += skiMove.spin + (guest.bag ? 3.142 : 0);
  guest.sv = Math.sin(turnPhase);
  if (guest.puk && skiMove.moguls > 0.5) {
    guest.yaw =
      Math.atan2(curvePoint.tx, curvePoint.tz) -
      Math.cos((guest.d / MOGUL_SIZE.l) * 3.142 + guest.off) * 0.55;
  }
  guest.lean =
    guest.puk && skiMove.moguls > 0.5
      ? -Math.sin((guest.d / MOGUL_SIZE.l) * 3.142 + guest.off) * 0.3
      : skiMove.up
        ? 0
        : -Math.sin(turnPhase) *
            (style ? style.l * (guest.sk === 3 ? 1 : 0.8) : ([0.05, 0.2][guest.sk] ?? 0.2)) *
            (guest.bag ? -1 : 1) +
          (guest.sk
            ? 0
            : Math.sin(animationTime * (guest.va ? 9 : 3) + guest.off) * (guest.va ? 0.24 : 0.07));
}

// Gren: vil gæsten dreje fra her? Giver true, hvis den gjorde det.
function takeFork(guest, trail, previousDistance) {
  for (const f of trail.forks) {
    if (
      previousDistance < f.d &&
      guest.d >= f.d &&
      !isPisteClosed(f.p) &&
      f.p.eff <= (guest.ty === 'bange' ? Math.min(1, guest.sk) : guest.sk + 1) &&
      (state.h < 16.9 || f.p.up.lys) &&
      state.pistes.includes(f.p)
    ) {
      const w1 = 2 + 3 * (f.p.diff === guest.sk) - (guest.rides[f.p.name] || 0);
      const w2 = 2 + 3 * (trail.diff === guest.sk) - (guest.rides[trail.name] || 0);
      if (Math.random() < clamp(0.5 + (w1 - w2) * 0.09, 0.15, 0.85)) {
        trail.rode++;
        trail.sum++;
        trail.q = Math.max(0, trail.q - 0.04);
        guest.rides[trail.name] = (guest.rides[trail.name] || 0) + 0.5;
        guest.en -= trail.len * 0.015;
        enterRun(guest, f.p, 0, true);
        return true;
      }
    }
  }
  return false;
}

// Gæsten sætter sig i sneen for at samle mod.
function sitInSnow(guest) {
  guest.plop = guest.sk === 0 && Math.random() < 0.6 ? guest.d + randomRange(12, 34) : 0;
  guest.st = 'plop';
  guest.t = randomRange(2.5, 5);
  guest.v = 0;
  if (Math.random() < 0.35) {
    guest.say = [
      'Ups! Det her er sværere, end det ser ud',
      'Hvordan bremser man?',
      'Jeg sidder lige her lidt',
      'Benene vil hver sin vej',
    ][randomRange(4) | 0];
  }
}

// Gæsten er nået til bunden: bedømmer løjpen og finder på noget nyt.
function finishRun(guest, trail) {
  if (state.h >= 17) {
    state.c.eve++;
  }
  trail.rode++;
  trail.sum++;
  trail.q = Math.max(0, trail.q - 0.085 * (9 / trail.w) * (trail.diff ? 1 : 0.8));
  const levelFit = trail.t
    ? 8
    : trail.diff === guest.sk
      ? 9
      : trail.diff === guest.sk - 1
        ? 4
        : trail.diff > guest.sk
          ? 3
          : -1;
  guest.mood = clamp(
    guest.mood +
      levelFit *
        lerp(0.2, 1, clamp(trail.q / 60)) *
        (state.wx === 'sol' ? 1.15 : 1) *
        (guest.mood > 75 ? 0.5 : 1),
    0,
    100,
  );
  if (trail.t) {
    state.c.sled++;
    earn('Kælkebakke', 45);
    guest.say = 'Kælkebakken er den sjoveste!';
  }
  if (guest.puk) {
    guest.mood = Math.min(100, guest.mood + 4);
    if (Math.random() < 0.35) {
      guest.say = ['Pukkelpisten brænder i lårene!', 'Pukler er det bedste, der findes'][
        randomRange(2) | 0
      ];
    }
  }
  if (trail.up.park && guest.sk) {
    guest.mood = Math.min(100, guest.mood + 3 * trail.up.park);
  }
  if (guest.vip) {
    recordVipRun(trail);
  }
  const isFreshlyGroomed = isFreshGroomed(trail);
  ratePiste(guest, trail, isFreshlyGroomed);
  if (isFreshlyGroomed) {
    guest.mood = Math.min(100, guest.mood + 3);
    if (Math.random() < 0.3) {
      guest.say = 'Nypræpareret! Det er som at køre på fløjl';
    }
  }
  if (trail.q < 30) {
    gripe(guest, 'sne', 6);
    if (guest.vip) {
      recordWornPiste(trail);
    }
  } else if (trail.diff < guest.sk - 1 && !trail.up.park && !trail.t) {
    gripe(guest, 'let', 5);
  } else if (Math.random() < 0.4) {
    guest.say = trail.mtb ? BIKE_TRAIL_PRAISE[randomRange(5) | 0] : PRAISE_LINES[randomRange(4) | 0];
  }
  guest.rides[trail.name] = (guest.rides[trail.name] || 0) + 1;
  guest.en -= 7 + trail.len * 0.035;
  if (Math.random() < 0.05 && guest.sk < 3 && !trail.t) {
    guest.sk++;
  }
  if (trail.join && state.pistes.includes(trail.join.p)) {
    enterRun(guest, trail.join.p, trail.join.d, true);
  } else {
    guest.fraP = trail;
    decideNextActivity(guest);
    guest.fraP = null;
  }
}

// Gæsten kører ned ad en løjpe.
function updateSkiing(guest, dt) {
  const trail = guest.piste;
  const style = trail.t || trail.mtb ? null : SKI_STYLES[skiStyleOf(guest)];
  updateSkiSpeed(guest, trail, style, dt);
  guest.va = guest.sk === 0 && !trail.t && Math.sin(animationTime * 0.8 + guest.off * 3) > 0.35;
  const previousDistance = guest.d;
  guest.d += guest.v * dt;
  guest.blend = clamp(guest.blend + dt * 0.6);
  pointOnPiste(trail, Math.min(guest.d, trail.len), curvePoint);
  const turnPhase = guest.d * guest.freq + guest.off;
  skiMove.side =
    Math.sin(turnPhase) *
    guest.amp *
    (trail.t ? 0.6 : 1) *
    (trail.til ? 0.25 + 0.75 * clamp((trail.len - guest.d) / 20) : 1);
  skiMove.up = skiMove.spin = skiMove.moguls = 0;
  addPlayfulJumps(guest, trail, style);
  if (trail.up.puk) {
    rideMoguls(guest, trail);
  }
  const usesPark = !!trail.up.park && !!trail.kick;
  if (usesPark) {
    rideThePark(guest, trail, skiMove.side);
    skiMove.side = parkRide.side;
    skiMove.up += parkRide.up;
    skiMove.spin += parkRide.spin;
  }
  placeSkier(guest, usesPark, dt);
  const offGround = skiMove.up > 0.3 || (usesPark && !!parkRide.item);
  leanIntoTurn(guest, turnPhase, style);
  if (trail.mtb) {
    updateBikeRide(guest, trail, dt);
  }
  if (offGround) {
    // I luften kan man hverken dreje fra, falde eller sætte sig
    if (guest.d >= trail.len) {
      finishRun(guest, trail);
    }
    return;
  }
  if (takeFork(guest, trail, previousDistance)) {
    return;
  }
  if (guest.fall && guest.d > guest.fall) {
    tumble(guest);
  } else if (guest.plop && guest.d > guest.plop && guest.d < trail.len - 4) {
    sitInSnow(guest);
  } else if (guest.d >= trail.len) {
    finishRun(guest, trail);
  }
}

// Gæsten løber langrend eller hepper ved et stævne. Vandrere har deres egen funktion.
function updateOnTrack(guest, dt) {
  const trail = guest.trk;
  if (!state.paths.includes(trail) || (trail.tø && !trail.ev)) {
    if (trail.tø) {
      guest.say = 'Der er ingen sne på sporet';
      guest.mood -= 3;
    }
    decideNextActivity(guest);
    return;
  }
  if (trail.t === 'vandre') {
    return updateHiker(guest, trail, dt);
  }
  const trackDistance = guest.d;
  pointOnPiste(trail, trackDistance, curvePoint);
  if (trail.ev) {
    const sideOffset = (guest.id % 2 ? 1 : -1) * (trackLift(trail, guest.d) > 0 ? 2.1 : 3.8);
    guest.v = 0;
    guest.x = lerp(guest.x, curvePoint.x - curvePoint.tz * sideOffset, clamp(dt * 2));
    guest.z = lerp(guest.z, curvePoint.z + curvePoint.tx * sideOffset, clamp(dt * 2));
    guest.y = trackSurfaceHeight(trail, guest.d, guest.x, guest.z) + 0.05;
    guest.yaw = Math.atan2(curvePoint.tz * sideOffset, -curvePoint.tx * sideOffset);
    guest.say = 'Heja, heja!';
    return;
  }
  const s =
    trail.s[
      Math.min(trail.s.length - 1, Math.max(0, Math.round((guest.d / trail.len) * (trail.s.length - 1))))
    ].sl *
      guest.dir +
    bridgeSlope(trail, guest.d) * guest.dir;
  guest.v = lerp(guest.v, clamp(4.4 + guest.sk * 0.7 + s * 14, 1.9, 9), clamp(dt));
  guest.d += guest.v * guest.dir * dt;
  guest.left -= guest.v * dt;
  if (isLoop(trail)) {
    guest.d = (guest.d + trail.len) % trail.len;
  } else if (guest.d >= trail.len || guest.d <= 0) {
    guest.d = clamp(guest.d, 0, trail.len);
    guest.dir *= -1;
  }
  const sideOffset = guest.xo * guest.dir;
  guest.x = curvePoint.x - curvePoint.tz * sideOffset;
  guest.z = curvePoint.z + curvePoint.tx * sideOffset;
  const lift = trackLift(trail, trackDistance);
  guest.tun = lift < 0;
  guest.y = (lift ? trackSurfaceHeight(trail, trackDistance, guest.x, guest.z) : heightAt(guest.x, guest.z)) + 0.18;
  guest.yaw = Math.atan2(curvePoint.tx * guest.dir, curvePoint.tz * guest.dir);
  guest.xs = s;
  if (guest.left <= 0 && !lift) {
    trail.rode++;
    state.c.xc++;
    const k = (trail.t + trail.len) | 0;
    guest.rides[k] = (guest.rides[k] || 0) + 1;
    guest.en -= 16 + trail.len * 0.04;
    guest.hun += 8;
    guest.mood = clamp(guest.mood + 9, 0, 100);
    guest.say = ['Sporet er helt perfekt', 'Frisk luft og høj puls!', 'Så stille og smukt i skoven'][
      randomRange(3) | 0
    ];
    decideNextActivity(guest);
  }
}

// Gæsten ligger i sneen efter et fald og venter på at komme op eller få hjælp.
function updateFallen(guest, dt) {
  guest.t += dt;
  if (guest.sev === 1) {
    if (guest.t > 8 + (guest.id % 5)) {
      guest.mood = clamp(guest.mood - 3, 0, 100);
      getUpAgain(guest);
    }
  } else if (!guest.help && guest.sev === 2 && guest.t > 55) {
    gripe(guest, 'hjælp', 24);
    guest.sev = 0;
    guest.piste = null;
    guest.gear = false;
    guest.stay = 0;
    leaveResort(guest);
  } else if (!guest.help && guest.sev === 3 && guest.t > 50) {
    pay('Redning udefra', 8000);
    state.rep = clamp(state.rep - 1.5, 0, 100);
    state.say['hjælp'] = (state.say['hjælp'] || 0) + 1;
    toast(guest.name + ' måtte hentes af redning udefra: 8.000 kr', 'bad');
    guest.dead = true;
  }
}

// Gæsten sover og står op, når det bliver morgen.
function updateSleeping(guest) {
  if (state.h >= 8 && state.h < 12 && state.h > 7.8 + (guest.id % 9) * 0.25) {
    guest.vis = true;
    guest.en = 100;
    guest.hun = 25;
    guest.wc = 30;
    const hotelUpgrades = guest.hotel?.up || {};
    guest.mood = clamp(
      guest.mood +
        (guest.hotel?.t === 'grand' ? 14 : 7) +
        3 * (hotelUpgrades.std || 0) +
        6 * (hotelUpgrades.spa || 0),
      0,
      100,
    );
    if (hotelUpgrades.morgen) {
      guest.hun = 0;
      earn('Mad og afterski', 85);
      guest.hotel.sum += 85;
    }
    guest.stay--;
    if (guest.hotel && guest.stay <= 0) {
      guest.hotel.beds--;
      guest.hotel = null;
    }
    guest.rides = {};
    if (guest.hotel || guest.stay <= 0) {
      buyPass(guest);
    }
    decideNextActivity(guest);
  }
}

// Hvad der sker med en gæst i hver tilstand (guest.st). Står tilstanden her ikke, styres gæsten et andet sted.
const GUEST_UPDATES = {
  idle: (guest, dt) => {
    guest.t -= dt;
    if (guest.t <= 0) {
      decideNextActivity(guest);
    }
  },
  walk: updateWalking,
  klasse: (guest) => {
    guest.y = heightAt(guest.x, guest.z) + 0.05;
    if (!guest.kl) {
      decideNextActivity(guest);
    }
  },
  lær: (guest) => {
    if (!guest.kl) {
      decideNextActivity(guest);
    }
  },
  in: (guest, dt) => {
    guest.t -= dt;
    if (guest.t <= 0) {
      guest.done();
    }
  },
  queue: updateQueueing,
  board: updateBoarding,
  off: (guest, dt) => (hasCabin(guest.lift) ? leaveCabin(guest, dt) : glideOffLift(guest, guest.lift, dt)),
  ski: (guest, dt) => (guest.turn ? followTurn(guest, dt) : updateSkiing(guest, dt)),
  xc: updateOnTrack,
  pud: (guest, dt) => stepOffpiste(guest, dt),
  stop: (guest, dt) => {
    guest.t += dt;
    guest.y = heightAt(guest.x, guest.z) + 0.05;
    if (guest.t > 60) {
      continueAfterOffpiste(guest);
    }
  },
  plop: (guest, dt) => {
    guest.t -= dt;
    if (guest.t <= 0) {
      guest.v = 0;
      guest.st = state.pistes.includes(guest.piste) ? 'ski' : 'idle';
    }
  },
  down: updateFallen,
  sleep: updateSleeping,
};

// Rykker en gæst et lille stykke frem i det, den er i gang med.
function updateGuest(guest, dt) {
  const hoursPassed = dt / 16;
  guest.hun += hoursPassed * 8.5;
  guest.wc += hoursPassed * 7;
  guest.seen += dt;
  GUEST_UPDATES[guest.st]?.(guest, dt);
}

// Rejser en gæst efter et lille fald, så den kører videre på samme løjpe.
const getUpAgain = (g) => {
  g.st = 'idle';
  g.t = 1;
  g.help = null;
  g.gear = g.gear;
  if (g.piste) {
    const p = g.piste;
    g.st = 'ski';
    g.v = 0;
    pointOnPiste(p, g.d, curvePoint);
    g.x0 = g.x - curvePoint.x;
    g.z0 = g.z - curvePoint.z;
    g.blend = 0;
    g.fall = 0;
  }
};
