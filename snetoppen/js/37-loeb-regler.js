/*
  Hvordan cykler, skiløbere og langrendsløbere bevæger sig
  Gør baner, porte, startliste og resultater klar
  race: p er løjpen, b skihoppet, x sporet, ev stævnet, free om det bare er en tur
  En løber: d er hvor langt nede, o på tværs, a retning, v fart, e kræfter, r resultat
*/

// Det løb, der er i gang eller gøres klar, ellers tomt.
let race = null;

// Det, man har valgt i vinduet, hvor man planlægger et stævne.
let eventPlan = { k: 'sl', lvl: 0, v: '', d: 1 };

// Skiløb: d = ned ad løjpen, o = på tværs, a = retning, v = fart
// Mountainbike i stævner og når man kører selv. Svingene trækker cyklen udad, så man skal styre imod eller bremse
// Finder det punkt på cykelruten, der passer til en afstand.
const mtbSampleIndex = (p, d) => clamp(Math.round((d / p.len) * (p.s.length - 1)), 0, p.s.length - 1);

// Hvor skarpt ruten svinger lige foran cyklen.
const mtbCurveAhead = (p, d) => {
  let m = 0;
  for (const e of [0, 4, 8, 12]) {
    m = Math.max(m, Math.abs(p.s[mtbSampleIndex(p, Math.min(p.len, d + e))].cv || 0));
  }
  return m / 2.5;
};

// Flytter cyklen et øjeblik frem med fart, bremse, styring og træk udad i sving.
function mtbGlide(rider, bikeTrack, steer, brake, dt, bonus = 0) {
  const sample = bikeTrack.s[mtbSampleIndex(bikeTrack, rider.d)];
  const slope = sample.sl;
  const curve = (sample.cv || 0) / 2.5;
  const offTrack = Math.abs(rider.o) > 1.55;
  rider.v +=
    (((15 * slope) / Math.sqrt(1 + slope * slope)) * (1 + bonus) +
      1.9 -
      0.034 * rider.v * rider.v -
      brake * 13 -
      (offTrack ? rider.v * 0.5 : 0) -
      Math.abs(steer) * rider.v * 0.06) *
    dt;
  rider.v = Math.max(3.5, rider.v);
  rider.a = clamp(rider.a + steer * dt * 2.9, -0.55, 0.55);
  rider.a *= 1 - dt * (steer ? 1.3 : 4);
  const sidePull = rider.v * rider.v * curve;
  const drift = -(sidePull * 0.045 + Math.sign(sidePull) * Math.max(0, Math.abs(sidePull) - 9) * 0.3);
  rider.o = clamp(rider.o + (rider.v * Math.sin(rider.a) * 0.8 + drift) * dt, -3, 3);
  rider.d += rider.v * Math.cos(rider.a) * dt;
  rider.ud = offTrack;
  rider.g = sidePull;
  return rider;
}

// Starten ligger fri af liftstationen, så kameraet kan se rytteren
// Finder en start på ruten, der er fri af liftstationerne.
const mtbStartDist = (p) => {
  let d = 9;
  while (
    d < p.len * 0.25 &&
    state.lifts.some((l) => {
      const q = p.s[mtbSampleIndex(p, d - 4)];
      return distanceBetween(q.x, q.z, ...l.b) < 14 || distanceBetween(q.x, q.z, ...l.a) < 11;
    })
  ) {
    d++;
  }
  return d;
};

// Computerens tur ned ad cykelruten, som de andre ryttere måles efter.
function mtbReferenceRun(p) {
  const s = { d: mtbStartDist(p), o: 0, a: 0, v: 5 };
  const tr = [];
  let t = 0;
  while (s.d < p.len - 1 && t < 200) {
    const mål = Math.sqrt(15 / Math.max(0.01, mtbCurveAhead(p, s.d)));
    mtbGlide(s, p, 0, s.v > mål ? 1 : 0, 1 / 40);
    s.o = clamp(s.o, -0.7, 0.7);
    t += 1 / 40;
    tr.push([s.d, s.o, 0]);
  }
  return { t, tr };
}

// Højden over jorden på ramper, broer og i luften
// Hvor højt cyklen er over jorden på ramper, broer og i hop.
const mtbExtraHeight = (p, d, k) => {
  let h = 0;
  for (const e of p.hopd || []) {
    const s = d - e;
    if (s > -2.6 && s <= 0) {
      h = 0.75 * (1 + s / 2.6);
    } else if (s > 0 && s < 9 && k) {
      const u = s / 9;
      h = 0.75 * (1 - u) + k * 4 * u * (1 - u);
    }
  }
  for (const b of p.bro || []) {
    if (d > b[0] && d < b[1]) {
      h = Math.max(h, 1.05 * clamp(Math.min(d - b[0], b[1] - d) / 2.6));
    }
  }
  return h;
};

// Gør cykelruten klar til løb og bygger målportalen.
function mtbSetup(raceData, contest, free) {
  const bikeTrack = raceData.p;
  raceData.tr = mtbReferenceRun(bikeTrack);
  raceData.gates = [];
  bikeTrack.ev = !free;
  const builder = new ModelBuilder();
  const finishPoint = bikeTrack.s[mtbSampleIndex(bikeTrack, bikeTrack.len - 3)];
  const heading = Math.atan2(finishPoint.tx, finishPoint.tz);
  const y = heightAt(finishPoint.x, finishPoint.z);
  for (const s of [-1, 1]) {
    const x = finishPoint.x - finishPoint.tz * s * 2.9;
    const z = finishPoint.z + finishPoint.tx * s * 2.9;
    builder.cyl(0.13, 0.16, 4.4, x, heightAt(x, z) - 0.3, z, 0xd3222c, 8);
  }
  builder.rb(6.3, 0.95, 0.24, finishPoint.x, y + 3.3, finishPoint.z, 0xd3222c, 0.08, heading);
  for (let k = 0; k < 11; k++) {
    for (let m = 0; m < 2; m++) {
      builder.box(
        0.52,
        0.23,
        0.3,
        finishPoint.x - finishPoint.tz * (k - 5) * 0.54,
        y + 3.48 + m * 0.25,
        finishPoint.z + finishPoint.tx * (k - 5) * 0.54,
        (k + m) % 2 ? 0x20242a : 0xffffff,
        heading,
      );
    }
  }
  raceData.mesh = new three.Mesh(builder.geo(), modelMaterial);
  raceData.mesh.castShadow = true;
  scene.add(raceData.mesh);
}

// Rytteren styrter: farten ryger, og der vises en besked.
function mtbCrash(q, t) {
  q.ned = 1.5;
  q.air = 0;
  q.rot = q.spin = 0;
  q.v = 0;
  q.styrt = (q.styrt || 0) + 1;
  q.say = t;
  q.sayT = 1.6;
  Lyd.fx('riv');
}

// Styrer cyklen, når man selv kører, med bremser, hop, saltoer og styrt.
function mtbSelf(raceData, rider, steer, dt) {
  const bikeTrack = raceData.p;
  const brake = keys.has('ArrowDown') || keys.has('s') ? 1 : rider.br || 0;
  const isSlopestyle = raceData.ev.k === 'ss';
  const showStatus = () => {
    rider.sayT = (rider.sayT || 0) - dt;
    byId('rT').textContent =
      rider.sayT > 0
        ? rider.say
        : (isSlopestyle ? rider.pts + ' p.' : formatRaceTime(rider.t * RACE_CLOCK_FACTOR)) +
          `   ${Math.round(rider.v * 4.2)} km/t`;
  };
  if (rider.ned > 0) {
    rider.ned -= dt;
    rider.o = lerp(rider.o, 0, clamp(dt * 2.5));
    rider.a = 0;
    if (rider.ned <= 0) {
      rider.v = 5;
    }
    showStatus();
    return updateChaseCam(raceData, rider);
  }
  const prevDist = rider.d;
  if (rider.air > 0) {
    rider.d += rider.v * dt;
  } else {
    mtbGlide(rider, bikeTrack, steer, brake, dt, rider.bonus);
  }
  if (!rider.air && (brake > 0.5 || Math.abs(steer) > 0.7) && Math.random() < dt * 2) {
    Lyd.fx('sus', 0.5);
  }
  if (!rider.air) {
    for (const b of bikeTrack.bro || []) {
      if (rider.d > b[0] + 1.5 && rider.d < b[1] - 1.5 && Math.abs(rider.o) > 1.45) {
        mtbCrash(rider, 'Du kørte ud over kanten på broen!');
        showStatus();
        return updateChaseCam(raceData, rider);
      }
    }
    if (Math.abs(rider.o) > 2.6 && rider.v > 10.5) {
      mtbCrash(rider, 'For hurtigt i svinget!');
      showStatus();
      return updateChaseCam(raceData, rider);
    }
    for (const d of bikeTrack.hopd || []) {
      if (prevDist < d && rider.d >= d && Math.abs(rider.o) < 1.7 && rider.v > 6) {
        rider.air = 0.001;
        rider.kd = d;
        rider.kh = 0.75;
        rider.al = clamp(rider.v * 0.85, 7, 15);
        rider.spin = rider.rot = 0;
        Lyd.fx('sus', 1);
      }
    }
  } else {
    rider.rot = Math.min(rider.spin, rider.rot + dt * 10.5);
    if (rider.d - rider.kd > rider.al) {
      const flips = Math.round(rider.rot / 6.283);
      if (rider.spin - rider.rot > 1.3) {
        mtbCrash(rider, 'Av! Du nåede ikke hele vejen rundt');
      } else {
        rider.air = 0;
        rider.pts += Math.round((50 + rider.v * 3 + flips * 170 + (flips > 1 ? 120 : 0)) / 5) * 5;
        rider.say = flips > 1 ? 'Dobbelt salto!' : flips ? 'Salto!' : 'Flot hop';
        rider.sayT = 1.3;
        rider.v = Math.min(20, rider.v + 0.6);
        Lyd.fx('køb');
      }
      rider.spin = rider.rot = 0;
    }
  }
  if (rider.t > 5 && byId('rI').textContent) {
    byId('rI').textContent = '';
  }
  showStatus();
  if (rider.d >= bikeTrack.len - 1) {
    rider.done = 1;
    rider.r = isSlopestyle ? rider.pts : rider.t * RACE_CLOCK_FACTOR;
    finishSelf();
  }
  updateChaseCam(raceData, rider);
}

// Hvor ens egen cykel er lige nu, og hvilken vej den vender.
const mtbSelfPos = (R, q) => {
  pointOnPiste(R.p, q.d, curvePoint);
  const x = curvePoint.x - curvePoint.tz * q.o;
  const z = curvePoint.z + curvePoint.tx * q.o;
  let y = heightAt(x, z) + 0.15 + Math.min(0.25, Math.abs(q.g || 0) * 0.022);
  if (q.air > 0) {
    const u = clamp((q.d - q.kd) / q.al);
    y += q.kh * (1 - u) + q.al * 0.26 * 4 * u * (1 - u);
  } else if (!(q.ned > 0)) {
    y += Math.abs(q.o) < 1.5 ? mtbExtraHeight(R.p, q.d, 0) : 0;
  }
  return {
    x,
    y,
    z,
    yaw: Math.atan2(curvePoint.tx, curvePoint.tz) - q.a,
    fx: curvePoint.tx,
    fz: curvePoint.tz,
  };
};

// Hvor en af de andre cykelryttere er lige nu.
const mtbRunPos = (R, q) => {
  const T1 = R.tr;
  const i = Math.min(T1.tr.length - 1, ((q.t / q.T) * T1.tr.length) | 0);
  const [d, o] = T1.tr[i];
  pointOnPiste(R.p, d, curvePoint);
  const x = curvePoint.x - curvePoint.tz * o;
  const z = curvePoint.z + curvePoint.tx * o;
  const c = R.p.s[mtbSampleIndex(R.p, d)].cv || 0;
  let f = 0;
  if (R.ev.k === 'ss') {
    for (const e of R.p.hopd) {
      if (d > e && d < e + 9) {
        f = ((d - e) / 9) * 6.283 * (q.sk > 55 ? 1 : 0);
      }
    }
  }
  return {
    x,
    y: heightAt(x, z) + 0.09 + mtbExtraHeight(R.p, d, 2.2),
    z,
    yaw: Math.atan2(curvePoint.tx, curvePoint.tz),
    lean: clamp(c * 5, -0.55, 0.55),
    pitch: -f,
    pose: 'cykel',
  };
};

// Flytter en skiløber et øjeblik frem med fart, sving og løjpens kant.
function skiGlide(skier, piste, steer, tuck, dt, bonus = 0) {
  let sample = piste.s[0];
  let i = skier.i || 0;
  while (i < piste.s.length - 2 && piste.s[i + 1].d < skier.d) {
    i++;
  }
  skier.i = i;
  sample = piste.s[i];
  const slope = Math.max(0.08, sample.sl);
  skier.v +=
    (((17 * slope) / Math.sqrt(1 + slope * slope)) * (1 + bonus) +
      1.3 -
      (tuck ? 0.02 : 0.03) * skier.v * skier.v -
      skier.v * 0.42 * Math.abs(steer) * Math.abs(steer)) *
    dt;
  skier.v = Math.max(3, skier.v);
  skier.a = clamp(skier.a + steer * dt * 3, -1.15, 1.15);
  skier.a *= 1 - dt * 0.7;
  skier.d += skier.v * Math.cos(skier.a) * dt;
  skier.o += skier.v * Math.sin(skier.a) * dt;
  const edgeLimit = piste.w / 2 - 0.35;
  if (Math.abs(skier.o) > edgeLimit) {
    skier.o = clamp(skier.o, -edgeLimit, edgeLimit);
    skier.a *= 0.6;
    skier.v *= 1 - dt * 1.4;
    skier.edge = 1;
  } else {
    skier.edge = 0;
  }
  return skier;
}

// Pukkelpist: to hop på banen, og en løber, der svinger ned mellem puklerne
// Computerens tur ned ad pukkelpisten, svingende mellem puklerne.
const mogulReferenceRun = (p) => {
  const z = mogulCourse(p);
  const tr = [];
  let d = 2;
  let v = 5;
  let t = 0;
  while (d < p.len - 1) {
    const i = clamp((d - z.d0 + 8) / 8) * clamp((z.d1 + 6 - d) / 6);
    const o = i * (z.c + Math.sin((d / MOGUL_SIZE.l) * 3.142) * 0.85);
    const a = i * Math.cos((d / MOGUL_SIZE.l) * 3.142) * 0.55;
    v = lerp(v, i > 0.5 ? 8.6 : 10, 0.06);
    d += v / 40;
    t += 1 / 40;
    tr.push([d, o, a]);
  }
  return { t, tr };
};

// Laver portene eller hoppene til disciplinen.
function makeGates(p, k) {
  if (k === 'mo') {
    const z = mogulCourse(p);
    return [0.24, 0.74].map((u) => ({ d: z.d0 + z.len * u, o: z.c, h: 1.9 }));
  }
  if (k === 'fs') {
    return (p.kick || []).map((q) => ({ d: q.d, o: q.o, h: q.h }));
  }
  const D = DISCIPLINES[k];
  const g = [];
  let i = 0;
  for (let d = 13; d < p.len - 9; d += D.gap) {
    g.push({ d, o: (((i++ % 2 ? 1 : -1) * p.w) / 2) * D.amp * (0.8 + hash(i, 3, 7) * 0.4) });
  }
  return g;
}

// Computerens linje gennem portene bruges som målestok for alle løbere
// Computerens tur gennem portene, som de andre løbere måles efter.
function gateReferenceRun(p, gates) {
  const s = { d: 2, o: 0, a: 0, v: 5 };
  const tr = [];
  let t = 0;
  let gi = 0;
  while (s.d < p.len - 1 && t < 90) {
    while (gi < gates.length && gates[gi].d < s.d + 0.8) {
      gi++;
    }
    const n = gates[gi];
    const w = n ? Math.atan2(n.o - s.o, n.d - s.d + 1) : -s.o * 0.1;
    const st = clamp((w - s.a) * 3.2, -1, 1);
    skiGlide(s, p, st, Math.abs(st) < 0.18, 1 / 40);
    t += 1 / 40;
    tr.push([s.d, s.o, s.a]);
  }
  return { t, tr };
}

// Ét sekund i spillet vises som fem sekunder på uret.
const RACE_CLOCK_FACTOR = 5;

// Ét sekund i spillet vises som fem sekunder på uret
// Laver startlisten med rivaler og ens eget hold, de svageste først.
function makeStartList(contest, v) {
  const levelInfo = EVENT_LEVELS[contest.lvl];
  const rivals = [];
  const ownSkiers = state.team.map((t) => ({ ...t, own: t, sk: t.niv + (t.sp === contest.k ? 9 : 0) }));
  const rivalCount = Math.max(6, 11 - ownSkiers.length);
  const usedNames = new Set();
  const uniqueRival = (f) => {
    let q = f();
    for (let i = 0; i < 9 && usedNames.has(q.n); i++) {
      q = f();
    }
    usedNames.add(q.n);
    return q;
  };
  for (let i = 0; i < rivalCount; i++) {
    rivals.push({
      ...uniqueRival(() =>
        randomRival(contest.lvl === 2 ? i % 10 : contest.lvl ? randomRange(4) | 0 : randomRange(3) | 0),
      ),
      sk: randomRange(levelInfo.lo, levelInfo.hi),
    });
  }
  return [...rivals, ...ownSkiers].sort((a, b) => a.sk - b.sk);
}

// Trækker lod om en løbers resultat ud fra, hvor dygtig løberen er.
function scoreRacer(raceData, racer) {
  const contest = raceData.ev;
  const form = clamp(racer.sk / 100 + randomRange(-0.055, 0.055), 0.1, 1);
  if (contest.k === 'ss') {
    racer.r = Math.round((raceData.p.hopd.length * (55 + form * 215) * randomRange(0.9, 1.08)) / 5) * 5;
    racer.T = raceData.tr.t * 1.08;
  } else if (contest.k === 'xc' || contest.k === 'bl') {
    racer.pw = form;
    racer.d = 0;
    racer.e = 1;
    racer.v = 0;
    racer.ti = 0;
    racer.thr = randomRange(0.45, 0.95);
    racer.lo = form > 0.65 ? randomRange(0.08, 0.2) : randomRange(-0.05, 0.12);
    const trial = { ...racer };
    let elapsed = 0;
    while (trial.d < raceData.D && elapsed < 240) {
      xcStep(raceData, trial, 0.1, xcRivalPushes(raceData, trial), 0);
      elapsed += 0.1;
    }
    racer.r = elapsed * clockFactorFor(raceData);
    racer.T = elapsed;
  } else if (contest.k === 'hop') {
    const kPoint = raceData.b.t === 'hop2' ? 125 : 62;
    racer.dist = kPoint * (0.72 + 0.34 * form);
    racer.r = racer.dist * 1.2 + 40 + form * 18;
    racer.T = 5;
  } else if (contest.k === 'mo') {
    racer.sv = clamp(20 + 40 * form + randomRange(-3, 3), 0, 60);
    racer.ho = clamp(4 + 15 * form + randomRange(-2, 2), 0, 20);
    racer.fa = clamp(5 + 14.5 * form + randomRange(-1.5, 1.5), 0, 20);
    racer.r = racer.sv + racer.ho + racer.fa;
    racer.T = raceData.tr.t * (1.12 - 0.2 * form);
    if (Math.random() < 0.05) {
      racer.dnf = randomRange(0.25, 0.85);
    }
  } else if (contest.k === 'fs') {
    racer.r = raceData.gates.length * (60 + form * 300) * randomRange(0.9, 1.08);
    racer.T = raceData.tr.t * 1.05;
  } else {
    racer.T = raceData.tr.t * (1.035 + (1 - form) * 0.23);
    racer.r = racer.T * RACE_CLOCK_FACTOR;
    if (Math.random() < 0.05 + (contest.k === 'dh' ? 0.03 : 0)) {
      racer.dnf = randomRange(0.25, 0.85);
    }
  }
}

// Sorterer resultater: højeste point eller hurtigste tid først, udgåede sidst.
const compareResults = (R) => (a, b) =>
  (a.dnf ? 1 : 0) - (b.dnf ? 1 : 0) || (['hop', 'fs', 'mo', 'ss'].includes(R.ev.k) ? b.r - a.r : a.r - b.r);

// Skriver et resultat som tid, point, meter eller "Udgået".
const resultText = (R, q) =>
  q.dnf
    ? 'Udgået'
    : R.ev.k === 'hop'
      ? `${q.dist.toFixed(1).replace('.', ',')} m, ${Math.round(q.r)} p.`
      : R.ev.k === 'fs' || R.ev.k === 'ss'
        ? Math.round(q.r) + ' p.'
        : R.ev.k === 'mo'
          ? q.r.toFixed(1).replace('.', ',') + ' p.'
          : formatRaceTime(q.r);

// Gør løbet klar: bane, porte, hop, målportal og startliste.
function setupRace(contest, venueInfo, free) {
  const raceData = {
    ev: contest,
    p: venueInfo.p,
    b: venueInfo.b,
    x: venueInfo.x,
    free,
    go: 0,
    clock: 0,
    self: null,
    field: [],
    run: [],
    gates: [],
    mode: '',
  };
  if (raceData.p?.mtb) {
    mtbSetup(raceData, contest, free);
  } else if (raceData.p) {
    raceData.gates =
      free && !contest.g
        ? (raceData.p.kick || []).map((q) => ({ d: q.d, o: q.o, h: q.h }))
        : makeGates(raceData.p, contest.k);
    raceData.tr =
      contest.k === 'mo' ? mogulReferenceRun(raceData.p) : gateReferenceRun(raceData.p, raceData.gates);
    raceData.p.ev = !free;
    if (contest.k === 'mo') {
      const b = new ModelBuilder();
      const z = mogulCourse(raceData.p);
      const halfWidth = (z.a1 - z.a0) / 2;
      for (const q of raceData.gates) {
        pointOnPiste(raceData.p, q.d, curvePoint);
        const P = (f, s, h) => {
          const o = q.o + s;
          const x = curvePoint.x + curvePoint.tx * f - curvePoint.tz * o;
          const y = curvePoint.z + curvePoint.tz * f + curvePoint.tx * o;
          return vector3(x, heightAt(x, y) + h, y);
        };
        const A = new three.Color(0xf7fbff);
        const E = new three.Color(0xe05592);
        const W = Math.min(1.8, halfWidth);
        const a = P(-4, -W, 0.3);
        const c = P(-4, W, 0.3);
        const d = P(0, -W, q.h);
        const f = P(0, W, q.h);
        const d0 = P(0, -W, -0.3);
        const f0 = P(0, W, -0.3);
        for (const [u, k] of [
          [[a, c, f], A],
          [[a, f, d], A],
          [[d, f, f0], E],
          [[d, f0, d0], E],
          [[a, d, d0], E],
          [[c, f0, f], E],
        ]) {
          b.tri(u[0], u[1], u[2], k, k, k);
          b.tri(u[0], u[2], u[1], k, k, k);
        }
        b.beam(d.clone(), f.clone(), 0.1, E);
      }
      for (const u of [z.d0 - 3, z.d1 + 3]) {
        pointOnPiste(raceData.p, u, curvePoint);
        const heading = Math.atan2(curvePoint.tx, curvePoint.tz);
        const X = (s) => [
          curvePoint.x - curvePoint.tz * (z.c + s * halfWidth),
          curvePoint.z + curvePoint.tx * (z.c + s * halfWidth),
        ];
        const [mx, mz] = X(0);
        const y = heightAt(mx, mz);
        for (const s of [-1, 1]) {
          const [x, q] = X(s);
          b.cyl(0.11, 0.13, 4.2, x, heightAt(x, q) - 0.3, q, 0xe8791c, 8);
        }
        b.rb(halfWidth * 2 + 0.5, 0.9, 0.22, mx, y + 3.3, mz, 0xe8791c, 0.08, heading);
      }
      raceData.mesh = new three.Mesh(b.geo(), modelMaterial);
      raceData.mesh.castShadow = true;
      scene.add(raceData.mesh);
    } else if (!free && contest.k !== 'fs') {
      const b = new ModelBuilder();
      raceData.gates.forEach((q, i) => {
        const col = i % 2 ? 0x1c6fd0 : 0xd3222c;
        const D = DISCIPLINES[contest.k];
        for (const s of [-1, 1]) {
          pointOnPiste(raceData.p, q.d, curvePoint);
          const x = curvePoint.x - curvePoint.tz * (q.o + s * D.hw);
          const z = curvePoint.z + curvePoint.tx * (q.o + s * D.hw);
          const y = heightAt(x, z);
          b.cyl(0.05, 0.05, 2, x, y, z, col, 6);
          if (contest.k !== 'sl') {
            b.box(
              0.9,
              0.8,
              0.05,
              x - curvePoint.tz * s * -0.45,
              y + 1,
              z + curvePoint.tx * s * -0.45,
              col,
              Math.atan2(curvePoint.tx, curvePoint.tz),
            );
          }
        }
      });
      raceData.mesh = new three.Mesh(b.geo(), modelMaterial);
      raceData.mesh.castShadow = true;
      scene.add(raceData.mesh);
    }
  }
  if (raceData.x) {
    const p = raceData.x;
    const isLoop2 = isLoop(p);
    raceData.lp = isLoop2;
    raceData.laps = free
      ? isLoop2
        ? 1
        : 2
      : isLoop2
        ? clamp(Math.round(230 / p.len), 1, 8)
        : 2 * clamp(Math.round(115 / p.len), 1, 6);
    raceData.D = raceData.laps * p.len;
    raceData.d0 = isLoop2 ? 6 : Math.min(14, p.len * 0.3);
    raceData.bl = p.t === 'vandre';
    if (raceData.bl) {
      if (!isLoop2) {
        raceData.laps = 1;
        raceData.D = p.len - raceData.d0 - 1;
      }
    }
    p.ev = !free;
    const b = new ModelBuilder();
    pointOnPiste(p, raceData.bl && !isLoop2 ? p.len - 1 : raceData.d0, curvePoint);
    const X = curvePoint.x;
    const Z = curvePoint.z;
    const tx = curvePoint.tx;
    const tz = curvePoint.tz;
    const heading = Math.atan2(tx, tz);
    const y = heightAt(X, Z);
    for (const s of [-1, 1]) {
      b.cyl(0.14, 0.17, 4.6, X - tz * s * 3.3, y - 0.6, Z + tx * s * 3.3, 0x7a3fa0, 8);
    }
    b.rb(7.2, 1, 0.25, X, y + 3.3, Z, 0x7a3fa0, 0.1, heading);
    for (let k = 0; k < 12; k++) {
      for (let m = 0; m < 2; m++) {
        b.box(
          0.55,
          0.24,
          0.3,
          X - tz * (k - 5.5) * 0.56,
          y + 3.48 + m * 0.26,
          Z + tx * (k - 5.5) * 0.56,
          (k + m) % 2 ? 0x20242a : 0xffffff,
          heading,
        );
      }
    }
    raceData.mesh = new three.Mesh(b.geo(), modelMaterial);
    raceData.mesh.castShadow = true;
    scene.add(raceData.mesh);
  }
  if (!free) {
    raceData.field = makeStartList(contest, venueInfo);
    raceData.field.forEach((q) => scoreRacer(raceData, q));
  }
  return raceData;
}

// Langrend: d er den tilbagelagte vej, e er kræfterne (0 til 1), og ti er tiden, man er syret til
// Hvor en langrendsløber er på sporet efter en vis afstand, også over flere omgange.
function xcPositionAt(R, d, o) {
  const p = R.x;
  const L = p.len;
  let u = R.d0 + d;
  let dir = 1;
  if (R.lp) {
    u = ((u % L) + L) % L;
  } else {
    u = ((u % (2 * L)) + 2 * L) % (2 * L);
    if (u > L) {
      u = 2 * L - u;
      dir = -1;
    }
  }
  pointOnPiste(p, u, curvePoint);
  const q = p.s[Math.min(p.s.length - 1, Math.max(0, Math.round((u / L) * (p.s.length - 1))))];
  const w = R.bl ? o * 0.55 : (R.lp ? 0 : 1.2) + o * (R.lp ? 1.1 : 0.6);
  const tx = curvePoint.tx * dir;
  const tz = curvePoint.tz * dir;
  const x = curvePoint.x - tz * w;
  const z = curvePoint.z + tx * w;
  return { x, z, y: heightAt(x, z) + 0.18, tx, tz, sl: q.sl * dir };
}

// Hvor hurtigt uret går. Bjergløb viser længere tid end andre løb.
const clockFactorFor = (R) => (R.bl ? 11 : RACE_CLOCK_FACTOR);

// Flytter en langrendsløber frem og bruger eller samler kræfter.
function xcStep(raceData, racer, dt, pushing, drafting) {
  const p = raceData.x;
  const slope = xcPositionAt(raceData, racer.d, 0).sl;
  if (racer.ti > 0) {
    racer.ti -= dt;
    pushing = false;
    if (racer.ti <= 0) {
      racer.e = 0.3;
    }
  }
  const targetSpeed = clamp(
    (racer.ti > 0 ? 2.9 : 4.7 + racer.pw * 1.5 + (pushing ? 2.7 : 0)) + slope * (raceData.bl ? 3.5 : 17),
    2,
    raceData.bl ? 8.5 : 12.5,
  );
  racer.v = lerp(racer.v, targetSpeed, clamp(dt * 1.3));
  racer.d += racer.v * dt * (raceData.bl ? 0.55 : 1);
  racer.sl = slope;
  if (racer.ti <= 0) {
    racer.e = clamp(
      racer.e +
        (pushing
          ? -(0.15 + Math.max(0, -slope) * 0.5)
          : 0.072 + (slope > 0.04 ? 0.06 : 0) + (drafting ? 0.045 : 0)) *
          dt,
      0,
      1,
    );
    if (racer.e <= 0) {
      racer.ti = 3.2;
    }
  }
}

// Afgør, om en af computerens løbere skal give gas lige nu.
function xcRivalPushes(R, q) {
  if (q.d > R.D * 0.88) {
    return q.e > 0.03;
  }
  if (q.gas && q.e < q.lo + 0.1) {
    q.gas = false;
  } else if (!q.gas && q.e > q.thr) {
    q.gas = true;
  }
  return q.gas;
}

// Flytter alle løbere på sporet, med overhalinger, læ og mål.
function xcStepAll(dt, player) {
  const raceData = race;
  const allRacers = player ? [...raceData.run, player] : raceData.run;
  raceData.clock += dt;
  for (const racer of allRacers) {
    if (racer.fin) {
      continue;
    }
    let drafting = 0;
    let blocked = 0;
    for (const other of allRacers) {
      if (other !== racer && !other.fin) {
        const gap = other.d - racer.d;
        if (gap > 0.3 && gap < 3.6 && Math.abs(other.o - racer.o) < 0.6) {
          drafting = 1;
          if (gap < 2.3 && other.v <= racer.v + 0.1) {
            blocked = 1;
          }
        }
      }
    }
    if (blocked && !(racer.sw > 0)) {
      racer.sd = -(racer.sd || 1);
      racer.sw = 1.2;
    }
    racer.sw = (racer.sw || 0) - dt;
    racer.o = lerp(racer.o, racer.sd, clamp(dt * 2.5));
    racer.læ = drafting;
    xcStep(raceData, racer, dt, racer === player ? raceData.hold : xcRivalPushes(raceData, racer), drafting);
    if (racer.d >= raceData.D) {
      racer.fin = 1;
      racer.r = (raceData.clock - (racer.d - raceData.D) / Math.max(1, racer.v)) * clockFactorFor(raceData);
      if (racer !== player) {
        raceData.done.push(racer);
        if (racer.own) {
          Lyd.fx('køb');
        }
      }
      if (raceData.done.length + (player?.fin ? 1 : 0) === 1) {
        Lyd.fx('heja');
      }
    }
  }
  allRacers
    .filter((racer) => !racer.fin)
    .forEach(
      (racer) =>
        (racer.pl =
          1 + allRacers.filter((other) => other !== racer && (other.fin || other.d > racer.d)).length),
    );
}

// Regner en sluttid ud til dem, der ikke er nået i mål endnu.
const xcFinishRest = (R) => {
  for (const q of R.run || []) {
    if (!q.fin) {
      q.r = (R.clock + (R.D - q.d) / ((5.6 + q.pw * 1.6) * (R.bl ? 0.55 : 1))) * clockFactorFor(R);
      q.fin = 1;
    }
  }
};

// Stiller løberne op to og to, med de stærkeste forrest.
function xcStart(R, me) {
  R.done = [];
  R.clock = 0;
  R.hold = false;
  R.run = R.field.filter((q) => !me || q.own !== me.own || !me.own);
  const A = [...R.run].sort((a, b) => b.pw - a.pw);
  if (me) {
    A.splice(Math.min(3, A.length), 0, me);
  }
  A.forEach((q, i) => {
    q.d = -(i >> 1) * 2.3;
    q.sd = i % 2 ? 1 : -1;
    q.o = q.sd;
    q.v = 0;
    q.e = 1;
    q.ti = 0;
    q.sw = 0;
    q.fin = 0;
    q.gas = false;
  });
}

// Rydder op efter et løb og viser de almindelige knapper igen.
function closeRace() {
  if (!race) {
    return;
  }
  byId('rE').hidden = true;
  if (race.p || race.x) {
    (race.p || race.x).ev = false;
  }
  if (race.mesh) {
    removeFromScene(race.mesh);
  }
  race = null;
  removeCloseUp();
  cameraView.chase = null;
  keys.clear();
  byId('race').hidden = true;
  byId('dock').hidden = false;
  document.querySelector('.top').hidden = document.querySelector('.row2').hidden = false;
}

// Starter dagens stævne eller aflyser det, hvis noget mangler.
function startEventToday() {
  const e = state.ev.find((e) => e.day === state.day && !e.done);
  if (!e || race) {
    return;
  }
  const m = missingForEvent(e);
  if (m.length) {
    e.done = 1;
    state.rep = clamp(state.rep - 1, 0, 100);
    toast(`${DISCIPLINES[e.k].n} blev aflyst. Der mangler: ${m[0].toLowerCase()}`, 'bad');
    return;
  }
  if (tool) {
    endTool();
  }
  race = setupRace(e, chosenVenue(e));
  race.spd = speed || 1;
  speed = 0;
  updateSpeedButtons();
  openSheet('løbsdag');
}
