/*
  Kampens regler: opgiverbold, frispark, offside, afleveringer, skud, mål og kort.

  Vigtige felter i match:
    pl = spillere på banen, ball = bold, hum = hvilke hold styres af mennesker, act = den spiller, man styrer,
    tgt = den, der får bolden ved en aflevering, k = fart, ez = hvor let modstanderen er, ts = tempo,
    phase = play, stop, goal, rep (reprise), half, pen eller end, set = dødbold, sh = trænerens råb, gl = mål.
  Vigtige felter på en spiller på banen:
    t = hold, i = plads, q = evner omkring 0, dx/dy = retning, cd = må ikke røre bolden endnu, th = tænketid,
    st = løbekræfter, en = friskhed, rec = skal modtage bolden, lun = tackler, safe = kan ikke tackles, sk = finte.
*/

// Kampmotor
// Den kamp, der spilles lige nu.
let match = null;

// Det straffespark, der er i gang. Ellers null.
let penalty = null;
let isPaused = false;
let matchSpeed = 1;

// Styringen for de to hold. Menneskets tryk bliver lagt her og læst i stepMatch.
const inputs = [0, 1].map(() => ({
  x: 0,
  y: 0,
  run: false,
  hold: '',
  pass: false,
  shot: '',
  thr: false,
  lob: false,
  skill: false,
  smart: false,
  ch: 0,
  m: null,
}));

// En spiller på banen. who er spilleren fra truppen.
const createPitchPlayer = (t, i, who) => ({
  t,
  i,
  who,
  q: who.a.map((v) => (v - 60) / 100),
  gk: i === 0,
  kt: 0,
  num: who.no,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  dx: t ? -1 : 1,
  dy: 0,
  cd: 0,
  th: 0,
  st: 1,
  en: clamp((who.fit ?? 100) / 100, 0.4, 1),
  run: 0,
  rec: 0,
  lun: 0,
  safe: 0,
  hold: 0,
  sk: 0,
  skc: 0,
  thr: 0,
  rt: 0,
  sd: 1,
  slow: 0,
  burst: 0,
  yel: 0,
});

// Laver en ny kamp. De angivne indstillinger erstatter standardværdierne.
function createMatch(o) {
  o = { sq: [myStartingEleven(), rivalSquad(0.8)], ...o };
  match = {
    demo: false,
    coach: false,
    hum: [false, false],
    k: [1, 1],
    ez: 1,
    ts: 1,
    help: 0,
    easy: false,
    kb: false,
    swT: 0,
    offs: false,
    cards: false,
    tac: [state.tac, { f: '4-4-2', s: '0', p: '0' }],
    score: [0, 0],
    shots: [0, 0],
    on: [0, 0],
    fouls: [0, 0],
    corn: [0, 0],
    poss: [1, 1],
    t: 0,
    len: 120,
    half: 1,
    phase: 'play',
    ph: 0,
    act: [null, null],
    lock: [0, 0],
    tgt: [null, null],
    msg: '',
    sub: '',
    gl: [],
    cd: [],
    subs: 0,
    sh: null,
    rec: [],
    set: null,
    done: {},
    ...o,
  };
  match.pl = [];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 11; i++) {
      if (!(match.prac && t === 1 && i)) {
        match.pl.push(createPitchPlayer(t, i, match.sq[t][i]));
      }
    }
  }
  match.ball = {
    x: PITCH_LENGTH / 2,
    y: MID_Y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    own: null,
    last: null,
    spin: 0,
    cv: 0,
    off: null,
  };
  takeKickoff(0);
  createTeamModels();
}

// Angrebsretning: 1 mod højre og -1 mod venstre.
const attackDirection = (t) => (t ? -1 : 1);

// Hvor langt fremme på banen et punkt er for et hold, fra 0 til 1.
const progressToGoal = (t, x) => (t ? 1 - x / PITCH_LENGTH : x / PITCH_LENGTH);
const xFromProgress = (t, p) => (t ? PITCH_LENGTH * (1 - p) : PITCH_LENGTH * p);

// Spillerens plads i opstillingen, med eller uden bold.
const formationSpot = (p, has = true) => {
  const T = match.tac[p.t];
  return FORMATIONS[(!has && T.f2) || T.f][p.i - 1] || [0.5, 0.5];
};

function playerRole(p) {
  if (p.rl) {
    return p.rl;
  }
  const tactic = match.tac[p.t];
  const x = (FORMATIONS[tactic.f][p.i - 1] || [0.5])[0];
  const position = p.gk ? 'Målmand' : x < 0.3 ? 'Forsvar' : x < 0.72 ? 'Midtbane' : 'Angreb';
  return (p.rl = ROLES[position][(tactic.ro && tactic.ro[p.i]) || 0] || ROLES[position][0]);
}

// Stiller holdene op og giver bolden op.
function takeKickoff(team) {
  const ball = match.ball;
  match.set = null;
  ball.off = null;
  for (const p of match.pl) {
    const spot = p.gk ? [0.02, 0.5] : formationSpot(p);
    p.x = xFromProgress(p.t, p.gk ? 0.02 : spot[0] * 0.5 + 0.02);
    p.y = spot[1] * PITCH_WIDTH;
    p.vx = p.vy = 0;
    p.cd = 0;
    p.hold = 0;
    p.dx = attackDirection(p.t);
    p.dy = 0;
    p.rec = 0;
  }
  const teammates = match.pl
    .filter((p) => p.t === team && !p.gk)
    .sort((a, c) => formationSpot(c)[0] - formationSpot(a)[0]);
  const starter = teammates[0] || match.pl.find((p) => p.t === team);
  starter.x = PITCH_LENGTH / 2 - attackDirection(team) * 12;
  starter.y = MID_Y;
  if (teammates[1]) {
    teammates[1].x = PITCH_LENGTH / 2 - attackDirection(team) * 50;
    teammates[1].y = MID_Y + 60;
  }
  for (const p of match.pl) {
    if (p.t !== team && distance(p.x - PITCH_LENGTH / 2, p.y - MID_Y) < 140) {
      p.x = PITCH_LENGTH / 2 + attackDirection(team) * 145;
    }
  }
  Object.assign(ball, { x: PITCH_LENGTH / 2, y: MID_Y, z: 0, vx: 0, vy: 0, vz: 0, cv: 0 });
  gainBall(starter);
  starter.safe = 1;
  starter.th = 0.5;
  match.phase = 'play';
}

// En spiller får bolden. Her opdages offside også.
function gainBall(player) {
  const ball = match.ball;
  if (ball.off && ball.off.includes(player)) {
    ball.off = null;
    scheduleRestart(1 - player.t, player.x, player.y, 'Offside', 'fk');
    return;
  }
  ball.off = null;
  if (ball.last && ball.last.t !== player.t) {
    ball.last.rt -= 0.04;
    ball.pass = null;
  } else if (ball.pass && ball.pass !== player && ball.last !== player) {
    ball.pass.rt += 0.04;
  }
  ball.own = player;
  ball.last = player;
  ball.z = 0;
  ball.vx = ball.vy = ball.vz = ball.cv = 0;
  player.hold = 0;
  player.rec = 0;
  player.th = 0.15 + random() * 0.2;
  for (const other of match.pl) {
    other.rec = 0;
  }
  if (match.hum[player.t]) {
    player.safe = Math.max(player.safe, match.easy ? 1.3 : [0.1, 0.35, 0.7][match.help]);
  }
}

// Sender bolden af sted.
function kickBall(player, vx, vy, vz) {
  const ball = match.ball;
  match.set = null;
  ball.own = null;
  ball.last = ball.kicker = player;
  player.kt = 0.35;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.cv = 0;
  ball.z = Math.max(1, ball.z);
  player.cd = 0.35;
  player.hold = 0;
  playKickSound();
}

// Stopper spillet og gør klar til fx frispark, indkast eller målspark.
function scheduleRestart(team, x, y, text, kind) {
  match.phase = 'stop';
  match.ph = match.demo ? 0.4 : 1.1;
  match.msg = text;
  match.re = { t: team, x: clamp(x, 3, PITCH_LENGTH - 3), y: clamp(y, 3, PITCH_WIDTH - 3), kind };
  match.set = null;
  playWhistle();
}

// Sætter spillet i gang igen efter en pause.
function performRestart() {
  const { t: team, x, y, kind } = match.re;
  let taker;
  if (kind === 'goal') {
    taker = match.pl.find((p) => p.t === team && p.gk);
  } else {
    let d = 1e9;
    for (const p of match.pl) {
      if (p.t === team && !p.gk) {
        const q =
          distance(p.x - x, p.y - y) - (kind === 'fk' && progressToGoal(team, x) > 0.72 ? p.q[1] * 250 : 0);
        if (q < d) {
          d = q;
          taker = p;
        }
      }
    }
  }
  if (!taker) {
    taker = match.pl.find((p) => p.t === team);
  }
  taker.x = x;
  taker.y = y;
  taker.vx = taker.vy = 0;
  const angle = Math.atan2(MID_Y - y, xFromProgress(team, 1) - x);
  taker.dx = Math.cos(angle);
  taker.dy = Math.sin(angle);
  if (kind === 'ind') {
    taker.dx = attackDirection(team) * 0.5;
    taker.dy = y < MID_Y ? 0.85 : -0.85;
  }
  for (const p of match.pl) {
    if (p.t !== team && !p.gk) {
      const d = distance(p.x - x, p.y - y) || 1;
      if (d < 125) {
        const a = Math.atan2(MID_Y - y + 0.1, xFromProgress(p.t, 0) - x) + (p.i - 5) * 0.16;
        p.x = clamp(x + Math.cos(a) * 130, 10, PITCH_LENGTH - 10);
        p.y = clamp(y + Math.sin(a) * 130, 10, PITCH_WIDTH - 10);
      }
    }
  }
  // Spillerne når på plads, mens bolden hentes
  const sideSign = y < MID_Y ? 1 : -1;
  if (kind === 'hj') {
    for (const p of match.pl) {
      if (p !== taker && !p.gk && formationSpot(p)[0] > (p.t === team ? 0.3 : 0.1)) {
        const X =
          xFromProgress(team, 1) - attackDirection(team) * (45 + (p.i % 4) * 42 - (p.t === team ? 0 : 14));
        const Y = MID_Y + (((p.i * 67) % 230) - 115);
        p.x += (X - p.x) * 0.8;
        p.y += (Y - p.y) * 0.8;
        p.vx = p.vy = 0;
      }
    }
  }
  if (kind === 'ind') {
    match.pl
      .filter((p) => p.t === team && !p.gk && p !== taker)
      .sort((a, b) => distance(a.x - x, a.y - y) - distance(b.x - x, b.y - y))
      .slice(0, 4)
      .forEach((p, i) => {
        const a = [
          [90, 60],
          [150, 60],
          [60, 150],
          [-70, 110],
        ][i];
        p.x += (clamp(x + attackDirection(team) * a[0], 20, PITCH_LENGTH - 20) - p.x) * 0.7;
        p.y += (clamp(y + sideSign * a[1], 20, PITCH_WIDTH - 20) - p.y) * 0.7;
      });
  }
  match.ball.x = x;
  match.ball.y = y;
  gainBall(taker);
  match.phase = 'play';
  match.msg = '';
  if (kind !== 'goal') {
    match.set = { p: taker, kind, t: 0 };
  }
  taker.safe = 1;
}

// Afstanden til den nærmeste modstander og hvem det er.
const nearestOpponent = (player) => {
  let nearest = 1e9;
  let opponent = null;
  for (const other of match.pl) {
    if (other.t !== player.t) {
      const gap = distance(other.x - player.x, other.y - player.y);
      if (gap < nearest) {
        nearest = gap;
        opponent = other;
      }
    }
  }
  return [nearest, opponent];
};

// Hvor langt fremme man må stå uden at være offside.
const offsideLine = (t) => {
  const a = match.pl
    .filter((p) => p.t !== t)
    .map((p) => progressToGoal(t, p.x))
    .sort((x, y) => y - x);
  return Math.max(0.5, a[1] ?? 1);
};

// Husker, hvem der er offside, når bolden bliver spillet.
function markOffsidePlayers(passer) {
  const ball = match.ball;
  ball.off = null;
  if (!match.offs || (match.set && match.set.kind !== 'fk') || passer.gk) {
    return;
  }
  const line = Math.max(offsideLine(passer.t), progressToGoal(passer.t, ball.x)) + 0.008;
  const offside = match.pl.filter(
    (q) => q.t === passer.t && q !== passer && progressToGoal(passer.t, q.x) > line,
  );
  if (offside.length) {
    ball.off = offside;
  }
}

// Finder den bedste medspiller at aflevere til, evt. i den retning, der peges.
function findBestPass(passer, aimX, aimY, forward) {
  let bestScore = -1e9;
  let receiver = null;
  const aimLength = distance(aimX, aimY);
  for (const mate of match.pl) {
    if (mate.t !== passer.t || mate === passer || mate.gk) {
      continue;
    }
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const gap = distance(dx, dy) || 1;
    let score;
    if (aimLength) {
      const alignment = (dx * aimX + dy * aimY) / gap / aimLength;
      score =
        alignment * 420 -
        Math.abs(gap - 190) * 0.42 +
        Math.min(nearestOpponent(mate)[0], 90) * 0.7 -
        (alignment < 0.35 ? 400 : 0) +
        (forward ? dx * attackDirection(passer.t) * 0.3 : 0);
    } else if (passer.gk) {
      score =
        Math.min(nearestOpponent(mate)[0], 150) * 1.6 -
        gap * 0.42 -
        Math.abs(mate.y - MID_Y) * 0.12 +
        random() * 40;
    } else {
      score =
        dx * attackDirection(passer.t) * 0.5 +
        Math.min(nearestOpponent(mate)[0], 120) * 1.3 -
        Math.abs(gap - [160, 210, 300][+(match.tac[passer.t].d ?? 1)]) * 0.36 +
        random() * 60 +
        (playerRole(mate)[0] === 'Playmaker' || playerRole(mate)[0] === 'Falsk nier' ? 45 : 0);
      for (const opponent of match.pl) {
        if (opponent.t !== passer.t) {
          const along = clamp(
            ((opponent.x - passer.x) * dx + (opponent.y - passer.y) * dy) / gap / gap,
            0,
            1,
          );
          if (distance(passer.x + dx * along - opponent.x, passer.y + dy * along - opponent.y) < 30) {
            score -= 110;
          }
        }
      }
      if (match.offs && progressToGoal(passer.t, mate.x) > offsideLine(passer.t) + 0.01) {
        score -= 300;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      receiver = mate;
    }
  }
  return receiver;
}

// Husker i øvebanen, hvad spilleren har prøvet.
const countPractice = (t, k) => {
  if (match.prac && match.hum[t]) {
    match.done[k] = 1;
  }
};

// Høj bold, som lander ved målet.
function kickHighBall(kicker, receiver, targetX, targetY) {
  const gap = distance(targetX - kicker.x, targetY - kicker.y) || 1;
  const lift = clamp(105 + gap * 0.2, 125, 225);
  const airTime = (2 * lift) / 400;
  const speed = (gap / airTime) * (1 + 0.12 * airTime);
  const angle =
    Math.atan2(targetY - kicker.y, targetX - kicker.x) +
    (random() - 0.5) * 0.14 * Math.max(0.15, 1 - 1.6 * kicker.q[2]);
  kickBall(kicker, Math.cos(angle) * speed, Math.sin(angle) * speed, lift);
  if (receiver) {
    receiver.rec = airTime + 0.8;
  }
}

// Husker, hvem der afleverede, og skifter til modtageren.
function registerPass(p, m) {
  if (match.hum[p.t] && m) {
    match.act[p.t] = m;
    match.lock[p.t] = 1.2;
  }
  match.ball.pass = p;
}

// Aflevering. type kan være tom, "thr" (stikning) eller "lob" (høj bold).
function passBall(passer, aimX, aimY, type = '') {
  const receiver = findBestPass(passer, aimX, aimY, type === 'thr');
  if (!receiver) {
    return;
  }
  markOffsidePlayers(passer);
  const isThrowIn = match.set && match.set.kind === 'ind';
  if (isThrowIn) {
    passer.thr = 0.45;
  }
  const gapNow = distance(receiver.x - passer.x, receiver.y - passer.y);
  const direction = attackDirection(passer.t);
  if (type === 'lob' || (passer.gk && gapNow > 330)) {
    kickHighBall(
      passer,
      receiver,
      clamp(receiver.x + receiver.vx * 0.7, 40, PITCH_LENGTH - 40),
      clamp(receiver.y + receiver.vy * 0.7, 40, PITCH_WIDTH - 40),
    );
    countPractice(passer.t, 'lob');
  } else {
    let targetX;
    let targetY;
    if (type === 'thr') {
      const lead = clamp(gapNow * 0.45, 70, 170);
      targetX = clamp(receiver.x + direction * lead, 30, PITCH_LENGTH - 60);
      targetY = clamp(receiver.y + (MID_Y - receiver.y) * 0.12, 30, PITCH_WIDTH - 30);
      countPractice(passer.t, 'thr');
    } else {
      const travelTime = gapNow / 400;
      targetX = clamp(receiver.x + receiver.vx * travelTime, 25, PITCH_LENGTH - 25);
      targetY = clamp(receiver.y + receiver.vy * travelTime, 25, PITCH_WIDTH - 25);
      countPractice(passer.t, 'pass');
    }
    if (hasSpecial(passer, 'Præcis fod')) {
      targetX += 0;
    }
    const d = distance(targetX - passer.x, targetY - passer.y) || 1;
    const v = Math.min(640, d * 0.95 + (type === 'thr' ? 150 : 205));
    const error =
      (random() - 0.5) *
      0.15 *
      Math.max(0.08, 1 - 1.6 * passer.q[2]) *
      (match.hum[passer.t] && match.help === 2 ? 0.35 : 1) *
      (hasSpecial(passer, 'Præcis fod') ? 0.45 : 1) *
      (match.sh && passer.t === 0 && match.sh.k === 'ro' ? 0.5 : 1);
    const angle = Math.atan2(targetY - passer.y, targetX - passer.x) + error;
    kickBall(passer, Math.cos(angle) * v, Math.sin(angle) * v, isThrowIn ? 70 : 12);
    if (isThrowIn) {
      match.ball.z = 46;
      match.ball.vz = 70;
      const q = Math.min(1, 430 / v);
      match.ball.vx *= q;
      match.ball.vy *= q;
    }
    receiver.rec = d / v + 1.3;
  }
  registerPass(passer, receiver);
}

// Hjørnespark: indlæg med skru til den medspiller i feltet, man peger på
// Hjørnespark med skru til en medspiller i feltet.
function crossCorner(taker, fieldPlayers, aimX, aimY) {
  const team = taker.t;
  const targets = fieldPlayers.filter(
    (p) => p !== taker && distance(p.x - xFromProgress(team, 0.95), p.y - MID_Y) < 230,
  );
  const receiver =
    aimY && Math.abs(aimY) > 0.3
      ? targets.sort((angle, ball) => (ball.y - angle.y) * Math.sign(aimY))[0]
      : targets.sort(
          (angle, ball) =>
            nearestOpponent(ball)[0] + ball.q[1] * 40 - nearestOpponent(angle)[0] - angle.q[1] * 40,
        )[0];
  if (!receiver) {
    return passBall(taker, 0, 0);
  }
  const setTime = match.set ? match.set.t : 0;
  kickHighBall(taker, receiver, receiver.x + receiver.vx * 0.5, receiver.y + receiver.vy * 0.5);
  const ball = match.ball;
  const speed = distance(ball.vx, ball.vy);
  const airTime = (2 * ball.vz) / 400;
  const curve = (taker.y < MID_Y ? 1 : -1) * attackDirection(team) * 0.16;
  const angle = Math.atan2(ball.vy, ball.vx) + curve;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.cv = (-2 * curve * speed) / airTime;
  registerPass(taker, receiver);
}

// Skud på mål.
function shootBall(shooter, power, targetY, error, curl) {
  const goalX = shooter.t ? 0 : PITCH_LENGTH;
  const gap = distance(goalX - shooter.x, targetY - shooter.y);
  const speed =
    (430 + power * 350) *
    (1 + 0.3 * shooter.q[1]) *
    (curl ? 0.86 : 1) *
    (hasSpecial(shooter, 'Kanonskud') ? 1.1 : 1);
  let angle =
    Math.atan2(targetY - shooter.y, goalX - shooter.x) +
    (random() - 0.5) *
      error *
      Math.max(0.15, 1 - 1.6 * shooter.q[1]) *
      (curl ? (hasSpecial(shooter, 'Skruekonge') ? 0.35 : 0.7) : 1);
  shooter.rt += 0.03;
  const curve = curl ? (targetY > MID_Y ? -1 : 1) * attackDirection(shooter.t) * 0.17 : 0;
  kickBall(
    shooter,
    Math.cos(angle + curve) * speed,
    Math.sin(angle + curve) * speed,
    38 + power * (gap > 300 ? 165 : 115) + (curl ? 22 : 0),
  );
  if (curl) {
    match.ball.cv = (-2 * curve * speed * speed) / gap;
  }
  match.ball.off = null;
  match.shots[shooter.t]++;
  match.ball.sh = shooter.t;
  countPractice(shooter.t, curl ? 'curl' : 'shot');
}

// Tæller et mål og finder målscorer og oplæg.
function scoreGoal(team, kicker, assist) {
  for (const p of match.pl) {
    if (p.t !== team) {
      p.rt -= p.gk ? 0.22 : 0.08;
    }
  }
  match.score[team]++;
  match.on[team]++;
  const isOwnTeamKick = kicker && kicker.t === team;
  match.scorer = isOwnTeamKick ? kicker : null;
  assist = isOwnTeamKick && assist && assist !== kicker && assist.t === team ? assist : null;
  match.sub = isOwnTeamKick
    ? kicker.who.n + ' (' + kicker.who.no + ')' + (assist ? ', oplæg ' + assist.who.n : '')
    : 'Selvmål';
  if (isOwnTeamKick) {
    kicker.rt += 1;
  }
  if (assist) {
    assist.rt += 0.6;
  }
  match.gl.push([
    team,
    isOwnTeamKick ? kicker.who.n : 'Selvmål',
    Math.min(90, Math.ceil((match.t / match.len) * 90)),
    isOwnTeamKick ? kicker.who.id : 0,
    assist ? assist.who.id : 0,
  ]);
  playCheer();
}

// Frispark, evt. med kort eller straffespark.
function commitFoul(offender, victim) {
  const team = victim.t;
  match.fouls[offender.t]++;
  let text = 'Frispark';
  if (match.cards && random() < (offender.lun > 0 ? 0.45 : 0.18)) {
    offender.yel++;
    const isRedCard = offender.yel > 1 || (offender.lun > 0 && random() < 0.06);
    text = isRedCard ? 'Rødt kort' : 'Gult kort';
    match.sub = offender.who.n + ' (' + offender.who.no + ')';
    match.cd.push([offender.t, offender.who.n, isRedCard]);
    if (isRedCard && !offender.gk) {
      match.pl.splice(match.pl.indexOf(offender), 1);
      if (match.act[offender.t] === offender) {
        match.act[offender.t] = null;
      }
    }
  }
  if (
    progressToGoal(team, victim.x) > 1 - PENALTY_BOX_DEPTH / PITCH_LENGTH &&
    Math.abs(victim.y - MID_Y) < PENALTY_BOX_HALF_WIDTH
  ) {
    match.phase = 'pen';
    match.ph = 1.7;
    match.penT = team;
    match.msg = 'Straffespark!';
    match.ball.own = null;
    match.ball.vx = match.ball.vy = 0;
    match.set = null;
    playWhistle();
  } else {
    scheduleRestart(team, victim.x, victim.y, text, 'fk');
  }
}

// Skifter en spiller ud, mens kampen kører.
function substitutePlayer(out, who) {
  const leaving = match.pl.find((q) => q.who === out);
  if (!leaving) {
    return;
  }
  const entering = createPitchPlayer(leaving.t, leaving.i, who);
  for (const k of ['x', 'y', 'dx', 'dy']) {
    entering[k] = leaving[k];
  }
  match.pl[match.pl.indexOf(leaving)] = entering;
  if (match.ball.own === leaving) {
    match.ball.own = match.ball.last = entering;
  }
  if (match.act[leaving.t] === leaving) {
    match.act[leaving.t] = entering;
  }
  if (match.set && match.set.p === leaving) {
    match.set.p = entering;
  }
  match.subs++;
  createTeamModels();
}
