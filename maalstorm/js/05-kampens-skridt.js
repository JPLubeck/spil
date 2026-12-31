/*
  Hjertet i kampen: Her bliver alt flyttet et lille skridt ad gangen, og computerens spillere tænker.
*/

// Reprisen viser først hele angrebet fra siden og derefter den sidste del igen bag målet i slowmotion.
const REPLAY_FRAMES = 108;
const FRAMES_AFTER_GOAL = 22;
const replayCut = (length) => Math.round((length * 2) / 3);

// Optager et billede til reprisen.
function recordFrame() {
  const ball = match.ball;
  match.rec.push({
    b: [ball.x, ball.y, ball.z],
    own: ball.own,
    p: match.pl.map((p) => [p, p.x, p.y, p.dx, p.dy, p.run, p.kt, p.lun, distance(p.vx, p.vy)]),
  });
  if (match.rec.length > 130) {
    match.rec.shift();
  }
}

// Optager lidt efter målet, så reprisen viser bolden i nettet. Spillerne løber ud af farten.
function recordAfterGoal(runs) {
  const seconds = match.after / 60;
  const slowdown = Math.exp(-2.2 * seconds);
  const glide = (1 - slowdown) / 2.2;
  const ball = match.ball;
  match.rec.push({
    b: [ball.x, ball.y, ball.z],
    own: null,
    p: match.pl.map((p, i) => {
      const speed = distance(p.vx, p.vy);
      return [
        p,
        p.x + p.vx * glide,
        p.y + p.vy * glide,
        p.dx,
        p.dy,
        (runs[i] || 0) + speed * glide * 0.075,
        p.kt,
        p.lun,
        speed * slowdown,
      ];
    }),
  });
}

// Bolden rammer nettet, bliver bremset og falder ned.
function moveBallInGoal(ball, dt) {
  const side = ball.x < PITCH_LENGTH / 2 ? -1 : 1;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vz = (ball.vz || 0) - 400 * dt;
  ball.z += ball.vz * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = Math.abs(ball.vz) > 40 ? Math.abs(ball.vz) * 0.4 : 0;
    ball.vx *= 0.96;
    ball.vy *= 0.96;
  }
  const behindLine = side < 0 ? -ball.x : ball.x - PITCH_LENGTH;
  if (behindLine < 0) {
    return;
  }
  const roof = CROSSBAR_HEIGHT - 9;
  if (ball.z > roof) {
    ball.z = roof;
    ball.vz = Math.min(0, ball.vz);
  }
  const stretch = behindLine - (netDepth(ball.z + 5) - 5);
  if (stretch > 0) {
    ball.vx = (ball.vx - side * stretch * 900 * dt) * 0.9;
    ball.vy *= 0.9;
  }
  const edge = GOAL_HALF_WIDTH - 6;
  if (Math.abs(ball.y - MID_Y) > edge) {
    ball.y = MID_Y + Math.sign(ball.y - MID_Y) * edge;
    ball.vy *= -0.2;
  }
}

// Viser et punkt i reprisen. Mellem to optagne billeder regnes en jævn overgang ud.
function showReplayFrame(replay) {
  const frames = replay.f;
  const index = Math.min(frames.length - 1, replay.i | 0);
  const now = frames[index];
  const isLast = index + 1 >= frames.length || index + 1 === replayCut(frames.length);
  const next = isLast ? now : frames[index + 1];
  const part = isLast ? 0 : replay.i - index;
  const between = (a, b) => a + (b - a) * part;
  const ball = match.ball;
  [ball.x, ball.y, ball.z] = now.b.map((v, i) => between(v, next.b[i]));
  ball.vx = (next.b[0] - now.b[0]) * 30;
  ball.vy = (next.b[1] - now.b[1]) * 30;
  ball.own = now.own;
  now.p.forEach((a, i) => {
    const p = a[0];
    const b = next.p[i] && next.p[i][0] === p ? next.p[i] : a;
    p.vx = (b[1] - a[1]) * 30;
    p.vy = (b[2] - a[2]) * 30;
    p.x = between(a[1], b[1]);
    p.y = between(a[2], b[2]);
    p.dx = between(a[3], b[3]);
    p.dy = between(a[4], b[4]);
    p.run = between(a[5], b[5]);
    p.kt = between(a[6], b[6]);
    p.lun = a[7];
    p.spd = between(a[8], b[8]);
  });
}

// Et lille skridt af kampen, 60 gange i sekundet: styring, løb, bold, tacklinger og mål.
function stepMatch(realDt) {
  if (penalty || match.phase === 'end') {
    return;
  }
  const ball = match.ball;
  const dt = realDt * match.ts;
  if (match.phase !== 'play') {
    match.ph -= realDt;
    if (match.phase === 'goal') {
      if (!match.after) {
        match.after = 0;
        match.runs = match.pl.map((p) => p.run);
      }
      match.after++;
      moveBallInGoal(ball, dt);
      if (!match.demo && !match.prac && match.after % 2 === 0 && match.after <= FRAMES_AFTER_GOAL * 2) {
        recordAfterGoal(match.runs);
      }
      for (const p of match.pl) {
        p.run += dt * (p.t === match.gt ? 14 : 3);
      }
    }
    if (match.phase === 'rep') {
      const r = match.rp;
      r.i += realDt * (r.i >= replayCut(r.f.length) ? 15 : 30);
      showReplayFrame(r);
      if (r.i >= r.f.length + 4 || match.skip) {
        match.skip = false;
        match.phase = 'goal';
        match.ph = 0;
        match.rp = null;
        match.rec = [];
      } else {
        return;
      }
    }
    if (match.ph <= 0) {
      match.after = 0;
      if (match.phase === 'stop') {
        match.sub = '';
        performRestart();
      } else if (match.phase === 'pen') {
        match.sub = '';
        startMatchPenalty();
      } else if (match.phase === 'goal' && !match.demo && !match.prac && match.rec.length > 40) {
        match.msg = '';
        match.sub = '';
        match.phase = 'rep';
        match.ph = 99;
        match.skip = false;
        const count = Math.min(REPLAY_FRAMES, match.rec.length) & ~1;
        const frames = match.rec.slice(-count);
        match.rp = { f: [...frames, ...frames.slice(-count / 2)], i: 0 };
        match.rec = [];
      } else if (match.phase === 'goal') {
        match.rec = [];
        match.msg = match.sub = '';
        takeKickoff(match.prac ? 0 : 1 - match.gt);
      } else if (match.phase === 'half') {
        match.msg = '';
        match.half = 2;
        for (const p of match.pl) {
          p.en = Math.min(1, p.en + 0.08);
        }
        takeKickoff(1);
      }
    }
    return;
  }
  if (!match.demo && !match.prac) {
    match.fr = (match.fr || 0) + 1;
    if (match.fr % 2 === 0) {
      recordFrame();
    }
  }
  if (match.sh && (match.sh.t -= realDt) <= 0) {
    match.sh = null;
  }
  if (!match.prac) {
    match.t += realDt;
  }
  if (match.half === 1 && match.t >= match.len / 2 && !match.set) {
    match.phase = 'half';
    match.ph = 2;
    match.msg = 'Pause';
    playWhistle();
    return;
  }
  if (match.t >= match.len && !match.set) {
    if (match.demo) {
      match.t = 0;
      match.half = 1;
      match.score = [0, 0];
      takeKickoff(0);
      return;
    }
    match.phase = 'end';
    match.msg = '';
    playWhistle();
    finishMatch();
    return;
  }
  if (ball.own) {
    match.poss[ball.own.t] += dt;
  } else if (ball.last) {
    match.poss[ball.last.t] += dt;
  }
  const ballProgress = [progressToGoal(0, ball.x), progressToGoal(1, ball.x)];
  const inAir = ball.z > 20 || ball.vz > 60;
  const landingTime = inAir
    ? Math.max(0, (ball.vz + Math.sqrt(ball.vz * ball.vz + 800 * ball.z)) / 400)
    : 0.28;
  const meetingPoint = {
    x: clamp(ball.x + ball.vx * landingTime, 0, PITCH_LENGTH),
    y: clamp(ball.y + ball.vy * landingTime, 0, PITCH_WIDTH),
  };
  if (match.set) {
    match.set.t += dt;
    if (ball.own !== match.set.p) {
      match.set = null;
    }
  }
  for (let t = 0; t < 2; t++) {
    const teamPlayers = match.pl.filter((p) => p.t === t);
    const fieldPlayers = teamPlayers
      .filter((p) => !p.gk)
      .sort(
        (p, q) =>
          distance(p.x - meetingPoint.x, p.y - meetingPoint.y) -
          distance(q.x - meetingPoint.x, q.y - meetingPoint.y),
      );
    const teamHasBall = ball.own && ball.own.t === t;
    const shout = t === 0 && match.sh ? match.sh.k : '';
    const tactic =
      shout === 'pres'
        ? { ...match.tac[t], p: '1' }
        : shout === 'ned'
          ? { ...match.tac[t], s: '-1', p: '0' }
          : match.tac[t];
    const style = +tactic.s;
    const input = inputs[t];
    const isHuman = match.hum[t];
    const againstHuman = match.hum[1 - t] && !isHuman;
    match.lock[t] -= realDt;
    let activePlayer = null;
    match.tgt[t] = null;
    if (isHuman) {
      if (teamHasBall && !ball.own.gk) {
        match.act[t] = ball.own;
      } else if (fieldPlayers.length) {
        const c = match.act[t];
        const receiverInTeam = fieldPlayers.find((p) => p.rec > 0);
        if (!c || c.t !== t || c.gk || !match.pl.includes(c)) {
          match.act[t] = receiverInTeam || fieldPlayers[0];
          match.lock[t] = 0.8;
        } else if (
          match.lock[t] <= 0 &&
          !(ball.last && ball.last.t === t && c.rec > 0) &&
          distance(c.x - meetingPoint.x, c.y - meetingPoint.y) >
            distance(fieldPlayers[0].x - meetingPoint.x, fieldPlayers[0].y - meetingPoint.y) +
              (match.kb ? (ball.own ? 190 : 110) : 85)
        ) {
          match.act[t] = fieldPlayers[0];
          match.lock[t] = match.kb ? 2.2 : 0.9;
        }
        if (input.pass && !teamHasBall) {
          match.act[t] = fieldPlayers.find((p) => p !== match.act[t]) || fieldPlayers[0];
          match.lock[t] = 1.6;
          input.pass = false;
        }
      }
      activePlayer = match.act[t];
      if (activePlayer !== input.la) {
        input.la = activePlayer;
        input.hx = input.x;
        input.hy = input.y;
        input.wait = match.kb && !(ball.own === activePlayer && distance(input.x, input.y) < 0.15) ? 0.4 : 0;
      }
      if (input.wait > 0) {
        input.wait -= realDt;
        if (input.x !== input.hx || input.y !== input.hy) {
          input.wait = 0;
        }
      }
      if (input.smart) {
        input.smart = false;
        if (teamHasBall) {
          const o = ball.own;
          const dg = distance(xFromProgress(t, 1) - o.x, MID_Y - o.y);
          if (match.set && match.set.kind === 'hj') {
            input.lob = true;
          } else if (
            !o.gk &&
            !(match.set && match.set.kind === 'ind') &&
            ((dg < 370 && Math.abs(o.y - MID_Y) < 300) ||
              (input.m &&
                Math.abs(input.m.x - xFromProgress(t, 1)) < 130 &&
                Math.abs(input.m.y - MID_Y) < GOAL_HALF_WIDTH + 70))
          ) {
            input.shot = 'shot';
            input.ch = 0.6;
          } else {
            input.pass = true;
          }
        } else if (activePlayer && distance(activePlayer.x - ball.x, activePlayer.y - ball.y) < 85) {
          input.skill = true;
        } else {
          input.pass = true;
        }
        if (!teamHasBall && input.pass) {
          match.act[t] = fieldPlayers.find((p) => p !== match.act[t]) || fieldPlayers[0];
          match.lock[t] = 1.6;
          input.pass = false;
          activePlayer = match.act[t];
        }
      }
      if (ball.own === activePlayer || (teamHasBall && ball.own.gk)) {
        const o = ball.own;
        const ax = input.x || (o.gk ? attackDirection(t) : o.dx);
        const ay = input.x || input.y ? input.y : o.gk ? 0 : o.dy;
        match.tgt[t] = findBestPass(o, ax, ay, false);
        if (input.hold) {
          input.ch = Math.min(1, input.ch + realDt / 0.8);
        }
        if (input.pass) {
          passBall(o, ax, ay);
        } else if (input.thr) {
          passBall(o, ax, ay, 'thr');
        } else if (input.lob) {
          if (match.set && match.set.kind === 'hj') {
            crossCorner(o, fieldPlayers, input.x, input.y);
          } else {
            passBall(o, ax, ay, 'lob');
          }
        } else if (input.skill && !match.set && !o.gk && o.skc <= 0) {
          o.sk = 0.38;
          o.skc = 2;
          o.burst = 0.8;
          o.safe = Math.max(o.safe, 0.75 + o.q[3] * 0.5);
          const [d, q] = nearestOpponent(o);
          o.sd = q && o.dx * (q.y - o.y) - o.dy * (q.x - o.x) > 0 ? -1 : 1;
          if (q && d < 75 && random() < 0.75 + o.q[3] * 0.5) {
            q.slow = 0.9;
          }
          countPractice(t, 'skill');
        } else if (input.shot && match.set && match.set.kind === 'hj') {
          input.shot = '';
          input.ch = 0;
          crossCorner(o, fieldPlayers, ax, ay);
        } else if (input.shot && !(match.set && match.set.kind === 'ind')) {
          const g = match.pl.find((p) => p.t !== t && p.gk);
          const isCurled = input.shot === 'curl';
          const h = match.help;
          const dg = distance(xFromProgress(t, 1) - o.x, MID_Y - o.y);
          let side =
            Math.abs(input.y) > 0.3
              ? Math.sign(input.y)
              : h && g
                ? g.y > MID_Y + 3
                  ? -1
                  : g.y < MID_Y - 3
                    ? 1
                    : o.y > MID_Y
                      ? -1
                      : 1
                : 0;
          let power = h === 2 ? clamp(input.ch, 0.45, 0.8) : Math.max(0.2, input.ch);
          if (h === 2 && dg < 180) {
            power = Math.min(power, 0.6);
          }
          shootBall(
            o,
            power,
            h === 0
              ? MID_Y + clamp(input.y, -1, 1) * GOAL_HALF_WIDTH * 0.88
              : MID_Y + side * GOAL_HALF_WIDTH * (isCurled ? 0.86 : 0.76),
            h === 2 ? 0.05 : power > 0.92 ? 0.17 : 0.08,
            isCurled,
          );
          input.ch = 0;
        }
      } else {
        input.ch = 0;
        if ((input.shot || input.skill) && activePlayer && activePlayer.lun <= -0.8) {
          activePlayer.lun = 0.3;
          countPractice(t, 'tack');
        }
      }
      if (!input.hold && !input.shot) {
        input.ch = 0;
      }
      input.pass = input.thr = input.lob = input.skill = false;
      input.shot = '';
    }
    // Dødbold: computeren sparker selv, og mennesket får god tid
    if (match.set && match.set.p.t === t && match.set.t > (isHuman ? 12 : 1.2)) {
      const s = match.set.p;
      const k = match.set.kind;
      const dg = distance(xFromProgress(t, 1) - s.x, MID_Y - s.y);
      if (k === 'hj') {
        crossCorner(s, fieldPlayers, 0, random() - 0.5);
      } else if (k === 'fk' && dg < 430 && !isHuman) {
        shootBall(
          s,
          0.5 + random() * 0.25,
          MID_Y + (random() < 0.5 ? -1 : 1) * GOAL_HALF_WIDTH * 0.8,
          0.2,
          true,
        );
      } else {
        passBall(s, 0, 0);
      }
    }
    const offsideX = teamHasBall && match.offs ? offsideLine(t) : 1;
    const chase = teamHasBall ? 0 : +tactic.p ? 2 : 1;
    const corner = match.set && match.set.kind === 'hj';
    const opponents = teamHasBall ? null : match.pl.filter((p) => p.t !== t && !p.gk);
    for (const p of teamPlayers) {
      let moveX = 0;
      let moveY = 0;
      const speedFactor =
        (shout === 'kom' ? 1.05 : 1) * (1 + 0.36 * p.q[0]) * (1 - 0.2 * (1 - p.en)) * (p.slow > 0 ? 0.45 : 1);
      let v = 142 * speedFactor * match.k[t];
      p.cd -= dt;
      p.safe -= dt;
      p.rec -= dt;
      p.lun -= dt;
      p.sk -= dt;
      p.skc -= dt;
      p.slow -= dt;
      p.burst -= dt;
      p.thr -= dt;
      p.st = Math.min(1, p.st + dt * 0.13);
      p.en = Math.max(
        0.35,
        p.en -
          (realDt / match.len) *
            (0.22 + (+tactic.p ? 0.1 : 0)) *
            (match.demo ? 0 : 1) *
            (hasSpecial(p, 'Udholdende') ? 0.6 : 1),
      );
      const go = (x, y) => {
        const dx = x - p.x;
        const dy = y - p.y;
        const d = distance(dx, dy);
        if (d > 4) {
          const s = Math.min(1, d / 25);
          moveX = (dx / d) * s;
          moveY = (dy / d) * s;
        }
      };
      const takesSetPiece = match.set && match.set.p === p;
      const h = p.gk ? null : formationSpot(p, teamHasBall);
      const r = fieldPlayers.indexOf(p);
      if (match.drill && t === 0 && p !== activePlayer && !(p.rec > 0 && !ball.own)) {
        v = 0;
      } else if (takesSetPiece) {
        if (p === activePlayer && distance(input.x, input.y) > 0.3) {
          const n = distance(input.x, input.y);
          p.dx += (input.x / n - p.dx) * 0.15;
          p.dy += (input.y / n - p.dy) * 0.15;
        }
        v = 0;
      } else if (p === activePlayer) {
        const free = input.wait > 0 && ball.own !== p;
        const m = free ? 0 : distance(input.x, input.y);
        const help = match.help;
        if (m > 0.15) {
          moveX = input.x / Math.max(1, m);
          moveY = input.y / Math.max(1, m);
          if (match.prac) {
            match.done.move = 1;
          }
        } else if (match.easy && !match.kb && ball.own === p) {
          const gx = xFromProgress(t, 1);
          const d = distance(gx - p.x, MID_Y - p.y);
          if (d > 210) {
            let ax = (gx - p.x) / d;
            let ay = ((MID_Y - p.y) / d) * (d < 500 ? 1 : 0.3);
            const [opponentGap, o] = nearestOpponent(p);
            if (o && opponentGap < 110) {
              const s = ax * (o.y - p.y) - ay * (o.x - p.x) > 0 ? -1 : 1;
              const ox = ax;
              ax += -ay * s * 0.9;
              ay += ox * s * 0.9;
            }
            const n = distance(ax, ay) || 1;
            moveX = (ax / n) * 0.8;
            moveY = (ay / n) * 0.8;
          }
        }
        v = (match.easy ? (match.kb ? (168 / match.ts) * 0.93 : 176) : 150) * speedFactor;
        if (input.run && p.st > 0.05 && m > 0.15) {
          v = 200 * speedFactor;
          p.st -= dt * (help === 2 ? 0.2 : 0.3);
          if (match.prac) {
            match.done.run = 1;
          }
        }
        if (p.lun > 0) {
          v = 290;
          if (m <= 0.15) {
            moveX = p.dx;
            moveY = p.dy;
          }
        } else if (p.rec > 0 && !ball.own && ((help === 2 && !match.kb) || m <= 0.15)) {
          go(meetingPoint.x, meetingPoint.y);
          v = 195 * speedFactor;
        } else if (m <= 0.15 && help && !teamHasBall && !match.drill) {
          if (ball.own && (ball.own.safe > 0 || match.set)) {
            const a = Math.atan2(p.y - ball.y, p.x - ball.x);
            go(ball.x + Math.cos(a) * (match.set ? 130 : 45), ball.y + Math.sin(a) * (match.set ? 130 : 45));
          } else {
            go(meetingPoint.x, meetingPoint.y);
          }
          v = 165 * speedFactor;
        }
        if (p.burst > 0) {
          v *= hasSpecial(p, 'Lynstart') ? 1.42 : 1.25;
        }
        if (p.sk > 0 && ball.own === p) {
          const s = p.sd;
          moveX += -p.dy * s * 0.8;
          moveY += p.dx * s * 0.8;
        }
      } else if (p.gk) {
        const gx = xFromProgress(t, 0.014);
        const ballToGoal = distance(ball.x - xFromProgress(t, 0), ball.y - MID_Y);
        if (ball.own === p) {
          p.hold += dt;
          const w = isHuman && !match.coach ? (match.help === 2 ? 2.2 : 4) : 1.1;
          if (p.hold > w) {
            passBall(p, 0, 0);
          } else {
            go(xFromProgress(t, 0.05), MID_Y);
          }
        } else if (
          !ball.own &&
          ballToGoal < 230 &&
          distance(ball.vx, ball.vy) < 270 &&
          ball.z < 40 &&
          distance(p.x - ball.x, p.y - ball.y) < 150
        ) {
          go(ball.x, ball.y);
          v = 180;
        } else if (
          ball.own &&
          ball.own.t !== t &&
          ballToGoal < 150 &&
          distance(p.x - ball.x, p.y - ball.y) < 110
        ) {
          go(gx + (ball.x - gx) * 0.55, MID_Y + (ball.y - MID_Y) * 0.6);
          v = 165;
        } else {
          let y = MID_Y + (ball.y - MID_Y) * 0.3;
          const s = ball.vx * attackDirection(t) < -200 && !ball.own;
          if (s) {
            const tt = (gx - ball.x) / ball.vx;
            y = ball.y + ball.vy * tt + 0.5 * (ball.cv ? ball.cv * tt * tt * 0.6 : 0);
          }
          go(
            gx + attackDirection(t) * (s ? 0 : Math.max(0, 34 - ballToGoal * 0.05)),
            clamp(y, MID_Y - GOAL_HALF_WIDTH - 6, MID_Y + GOAL_HALF_WIDTH + 6),
          );
          v = s
            ? (match.coach ? 112 : 150) *
              (againstHuman ? match.k[t] * (0.8 + 0.2 * match.ez) : 1) *
              (1 + 0.5 * p.q[5])
            : 130;
        }
      } else if (ball.own === p) {
        p.th -= dt;
        const gx = xFromProgress(t, 1);
        const dg = distance(gx - p.x, MID_Y - p.y);
        const [opponentGap, o] = nearestOpponent(p);
        let ax = gx - p.x;
        let ay = (MID_Y - p.y) * (dg < 480 ? 1 : 0.25);
        const m = distance(ax, ay) || 1;
        ax /= m;
        ay /= m;
        if (o && opponentGap < 95 && (o.x - p.x) * ax + (o.y - p.y) * ay > -10) {
          const s = ax * (o.y - p.y) - ay * (o.x - p.x) > 0 ? -1 : 1;
          ax += -ay * s * 0.9;
          ay += ax * s * 0.9;
        }
        moveX = ax;
        moveY = ay;
        const n = distance(moveX, moveY) || 1;
        moveX /= n;
        moveY /= n;
        v *= 0.97;
        if (p.th <= 0 && p.safe < 0.7) {
          p.th = 0.16 + random() * 0.16;
          const easiness = againstHuman ? match.ez : 1;
          const progress = progressToGoal(t, p.x);
          if (
            dg < 285 + style * 35 &&
            Math.abs(p.y - MID_Y) < 230 &&
            random() < (dg < 165 ? 0.75 : 0.26) * (0.4 + 0.6 * easiness)
          ) {
            shootBall(
              p,
              0.4 + random() * 0.4,
              MID_Y + (random() < 0.5 ? -1 : 1) * GOAL_HALF_WIDTH * (0.35 + random() * 0.6),
              againstHuman ? 0.3 - 0.12 * match.ez : 0.19,
              random() < 0.25,
            );
          } else if (progress > 0.78 && Math.abs(p.y - MID_Y) > 200 && random() < 0.4) {
            const m = fieldPlayers.find((q) => q !== p && progressToGoal(t, q.x) > 0.84);
            if (m) {
              markOffsidePlayers(p);
              kickHighBall(p, m, m.x, m.y);
              registerPass(p, m);
            } else {
              passBall(p, 0, 0);
            }
          } else if (progress > 0.4 && opponentGap > 45 && random() < 0.05 + 0.03 * style) {
            passBall(p, attackDirection(t), (random() - 0.5) * 0.8, 'thr');
          } else if ((opponentGap < 60 && random() < 0.5) || random() < 0.1) {
            passBall(p, 0, 0);
          }
        }
      } else {
        if (p.rec > 0 && !ball.own) {
          go(meetingPoint.x, meetingPoint.y);
          v *= 1.18;
        } else if (!teamHasBall && !corner && r < chase && !(activePlayer && r === 0 && chase === 1)) {
          const o = ball.own;
          if (o && (o.gk || o.safe > 0 || match.set)) {
            const a = Math.atan2(p.y - ball.y, p.x - ball.x);
            const k = match.set || o.gk ? 135 : 42;
            go(ball.x + Math.cos(a) * k, ball.y + Math.sin(a) * k);
          } else if (o && againstHuman && (match.t * 0.45 + p.i * 0.37) % 1 > match.ez) {
            go(ball.x - attackDirection(1 - t) * -46, ball.y + (MID_Y - ball.y) * 0.1);
            v *= 0.96;
          } else if (r === 0 || !o) {
            go(meetingPoint.x, meetingPoint.y);
          } else {
            go(ball.x - attackDirection(t) * 80, ball.y + (MID_Y - ball.y) * 0.15);
          }
          v *= 1.1;
        } else if (match.set && match.set.kind === 'ind' && r > 0 && r < (teamHasBall ? 5 : 4)) {
          const s = match.set.p;
          const a = [
            [90, 60],
            [150, -60],
            [60, 150],
            [-70, 110],
          ][r - 1];
          const y = s.y < MID_Y ? 1 : -1;
          go(
            clamp(
              s.x + attackDirection(s.t) * a[0] + (teamHasBall ? 0 : -attackDirection(s.t) * 30),
              20,
              PITCH_LENGTH - 20,
            ),
            clamp(s.y + y * (Math.abs(a[1]) + (teamHasBall ? 0 : 18)), 20, PITCH_WIDTH - 20),
          );
          v *= 1.05;
        } else if (corner && h[0] > 0.3) {
          go(
            xFromProgress(match.set.p.t, 1) -
              attackDirection(match.set.p.t) * (50 + (p.i % 4) * 42) -
              attackDirection(match.set.p.t) * (teamHasBall ? 0 : -14),
            MID_Y + (((p.i * 67) % 230) - 115),
          );
        } else {
          const role = playerRole(p);
          let q =
            h[0] * 0.6 +
            ballProgress[t] * 0.42 -
            0.09 +
            style * 0.05 +
            (teamHasBall ? 0.05 + role[2] : -0.02 + role[3]);
          if (teamHasBall && match.offs) {
            q = Math.min(q, Math.max(offsideX, ballProgress[t]) - 0.012);
          }
          let X = xFromProgress(t, clamp(q, 0.06, 0.93));
          let Y = clamp(
            MID_Y +
              (h[1] * PITCH_WIDTH - MID_Y) *
                [0.84, 1, 1.13][+(tactic.w ?? 1)] *
                (role[0] === 'Kant' ? 1.14 : role[0] === 'Målræver' ? 0.8 : 1) +
              (ball.y - MID_Y) * (teamHasBall ? 0.16 : 0.34),
            35,
            PITCH_WIDTH - 35,
          );
          if (opponents && q < 0.62) {
            let d = 135;
            let o = null;
            for (const f of opponents) {
              const e = distance(f.x - X, f.y - Y);
              if (e < d) {
                d = e;
                o = f;
              }
            }
            if (o) {
              X += (o.x - attackDirection(t) * 22 - X) * 0.6;
              Y += (o.y + (MID_Y - o.y) * 0.06 - Y) * 0.6;
            }
          }
          go(X, Y);
          v *= distance(X - p.x, Y - p.y) > 160 ? 1.12 : 0.93;
        }
      }
      if (ball.own === p && !p.gk) {
        v *= match.hum[t] ? 0.96 : 0.92;
      }
      const f = Math.min(
        1,
        p === activePlayer && match.kb
          ? realDt * 24
          : dt * (p === activePlayer ? (match.ts < 1 && match.help < 2 ? 8 : 13) : 8),
      );
      p.vx += (moveX * v - p.vx) * f;
      p.vy += (moveY * v - p.vy) * f;
    }
  }
  for (const p of match.pl) {
    for (const q of match.pl) {
      if (q !== p) {
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        if (dx < 17 && dx > -17 && dy < 17 && dy > -17) {
          const d = distance(dx, dy);
          if (d < 17 && d > 0.01) {
            p.x += (dx / d) * (17 - d) * 0.3;
            p.y += (dy / d) * (17 - d) * 0.3;
          }
        }
      }
    }
    p.x = clamp(p.x + p.vx * dt, -8, PITCH_LENGTH + 8);
    p.y = clamp(p.y + p.vy * dt, -8, PITCH_WIDTH + 8);
    if (match.set && match.set.p === p) {
      p.x = match.re.x;
      p.y = match.re.y;
      continue;
    }
    const s = distance(p.vx, p.vy);
    p.run += s * dt * 0.075;
    if (s > 25) {
      const f = Math.min(1, match.kb && match.hum[p.t] && match.act[p.t] === p ? realDt * 26 : dt * 13);
      p.dx += (p.vx / s - p.dx) * f;
      p.dy += (p.vy / s - p.dy) * f;
    }
  }
  const o = ball.own;
  if (o) {
    const f = Math.min(1, dt * (match.kb && match.hum[o.t] ? 32 : 18));
    ball.x += (o.x + o.dx * 13 - ball.x) * f;
    ball.y += (o.y + o.dy * 13 - ball.y) * f;
    ball.z = o.gk ? 14 : match.set && match.set.kind === 'ind' ? 46 : 0;
    ball.spin += 1;
    if (
      !match.set &&
      !o.gk &&
      (ball.x < -3 || ball.x > PITCH_LENGTH + 3 || ball.y < -3 || ball.y > PITCH_WIDTH + 3) &&
      o.safe < 0.5
    ) {
      ballOutOfPlay(o);
      return;
    }
    if (!o.gk && o.safe <= 0 && !match.set) {
      for (const p of match.pl) {
        if (
          p.t !== o.t &&
          p.cd <= 0 &&
          distance(p.x - ball.x, p.y - ball.y) < (match.hum[p.t] && match.act[p.t] === p ? 25 : 20)
        ) {
          const h = match.hum[p.t] && match.act[p.t] === p;
          const rate =
            (p.lun > 0 ? 9 : h ? [2.2, 3, 4.2][match.help] : 1.6) *
            (match.hum[o.t] && !match.hum[p.t]
              ? match.ez * [1, 0.8, 0.55][match.help] * (match.easy ? 0.6 : 1)
              : 1) *
            Math.max(0.25, 1 + 1.3 * p.q[4]) *
            Math.max(0.25, 1 - 1.2 * o.q[3]) *
            (hasSpecial(p, 'Støvsuger') ? 1.35 : 1) *
            (hasSpecial(o, 'Finteekspert') ? 0.6 : 1);
          if (random() < rate * dt) {
            const fromBehind = (p.x - o.x) * o.dx + (p.y - o.y) * o.dy < -4;
            if (
              !match.prac &&
              random() < (p.lun > 0 ? (fromBehind ? 0.5 : 0.16) : 0.05) * (h && match.help === 2 ? 0.4 : 1)
            ) {
              commitFoul(p, o);
              return;
            }
            o.cd = 0.7;
            p.rt += 0.12;
            o.rt -= 0.05;
            gainBall(p);
            if (match.phase !== 'play') {
              return;
            }
            p.safe = Math.max(p.safe, 0.3);
            break;
          }
        }
      }
    }
  } else {
    if (match.kb && match.help === 2 && ball.last && match.hum[ball.last.t]) {
      const q = match.act[ball.last.t];
      if (q && q !== ball.last && q.rec > 0 && ball.z < 30) {
        const s = distance(ball.vx, ball.vy);
        const x = q.x + q.vx * 0.12 - ball.x;
        const y = q.y + q.vy * 0.12 - ball.y;
        const d = distance(x, y) || 1;
        const k = Math.min(1, dt * 5);
        const w = Math.max(s, 190);
        ball.vx += ((x / d) * w - ball.vx) * k;
        ball.vy += ((y / d) * w - ball.vy) * k;
      }
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.cv) {
      const s = distance(ball.vx, ball.vy) || 1;
      const nx = -ball.vy / s;
      const ny = ball.vx / s;
      ball.vx += nx * ball.cv * dt;
      ball.vy += ny * ball.cv * dt;
    }
    ball.z += ball.vz * dt;
    ball.vz -= 400 * dt;
    if (ball.z < 0) {
      ball.z = 0;
      ball.vz = ball.vz < -60 ? -ball.vz * 0.48 : 0;
      ball.cv *= 0.3;
    }
    const fr = Math.exp(-(ball.z > 2 ? 0.25 : 0.95) * dt);
    ball.vx *= fr;
    ball.vy *= fr;
    const ballSpeed = distance(ball.vx, ball.vy);
    let nearestPlayer = null;
    let nearestGap = 1e9;
    for (const p of match.pl) {
      const d = distance(p.x - ball.x, p.y - ball.y);
      if (
        p.cd <= 0 &&
        d < nearestGap &&
        d <
          (p.gk
            ? 25 + 9 * p.q[5]
            : match.hum[p.t] && match.act[p.t] === p
              ? match.kb && p.rec > 0
                ? 30
                : 22
              : 19) &&
        ball.z < (p.gk ? 46 : 58)
      ) {
        nearestGap = d;
        nearestPlayer = p;
      }
    }
    if (nearestPlayer) {
      const p = nearestPlayer;
      if (ball.off && ball.off.includes(p) && ball.last.t === p.t) {
        ball.off = null;
        scheduleRestart(1 - p.t, p.x, p.y, 'Offside', 'fk');
        return;
      }
      if (ball.last.t !== p.t) {
        ball.off = null;
      }
      if (!p.gk && ball.z > 27) {
        const dg = distance(xFromProgress(p.t, 1) - p.x, MID_Y - p.y);
        if (dg < (hasSpecial(p, 'Luftspecialist') ? 300 : 250) && Math.abs(p.y - MID_Y) < 170) {
          const as = ball.pass;
          ball.vx = ball.vy = 0;
          shootBall(
            p,
            0.3,
            MID_Y + (random() < 0.5 ? -1 : 1) * GOAL_HALF_WIDTH * (0.3 + random() * 0.55),
            0.3,
          );
          ball.z = 36;
          ball.vz = -20;
          ball.pass = as;
        } else if (ball.last.t !== p.t && progressToGoal(p.t, p.x) < 0.35) {
          kickBall(p, attackDirection(p.t) * 330, (random() - 0.5) * 260, 120);
          ball.z = 36;
        } else {
          gainBall(p);
        }
      } else if (
        ballSpeed < 340 ||
        (p.gk && random() < (match.coach || match.demo ? 0.2 : 0.44) + 0.55 * p.q[5]) ||
        (p.t === ball.last.t && !p.gk && ballSpeed < 650)
      ) {
        if (p.gk && ball.sh !== p.t && ballSpeed > 330) {
          match.on[1 - p.t]++;
          ball.sh = null;
          p.rt += 0.2;
        }
        gainBall(p);
      } else {
        p.cd = 0.4;
        if (p.gk || random() < 0.42) {
          const a = Math.atan2(ball.y - p.y, ball.x - p.x) + (random() - 0.5);
          ball.vx = Math.cos(a) * ballSpeed * 0.35;
          ball.vy = Math.sin(a) * ballSpeed * 0.35;
          ball.vz = 60;
          ball.cv = 0;
          ball.last = p;
          if (p.gk && random() < 0.5) {
            ball.vx = -attackDirection(p.t) * ballSpeed * 0.32;
            ball.vy = Math.sign(ball.y - MID_Y || 1) * ballSpeed * 0.55;
            p.cd = 1;
          }
        }
      }
      if (match.phase !== 'play') {
        return;
      }
    }
    if (ball.x < 0 || ball.x > PITCH_LENGTH) {
      const g = ball.x < 0 ? 1 : 0;
      if (Math.abs(ball.y - MID_Y) < GOAL_HALF_WIDTH && ball.z < CROSSBAR_HEIGHT) {
        match.gt = g;
        match.phase = 'goal';
        match.ph = match.demo ? 1.6 : 3;
        match.msg = 'MÅL!';
        scoreGoal(g, ball.kicker, ball.pass);
        ball.vx = clamp(ball.vx, -300, 300);
        ball.cv = 0;
        playWhistle();
        return;
      }
      ballOutOfPlay(ball.last);
    } else if (ball.y < 0 || ball.y > PITCH_WIDTH) {
      ballOutOfPlay(ball.last);
    }
  }
}

// Bolden er ude: målspark, hjørnespark eller indkast.
function ballOutOfPlay(l) {
  const b = match.ball;
  if (match.prac) {
    scheduleRestart(0, PITCH_LENGTH * 0.5, MID_Y, 'Ny bold', 'fk');
    return;
  }
  if (b.x < 0 || b.x > PITCH_LENGTH) {
    const g = b.x < 0 ? 1 : 0;
    if (l.t === g) {
      scheduleRestart(1 - g, xFromProgress(1 - g, 0.045), MID_Y, 'Målspark', 'goal');
    } else {
      match.corn[g]++;
      scheduleRestart(
        g,
        b.x < 0 ? 5 : PITCH_LENGTH - 5,
        b.y < MID_Y ? 5 : PITCH_WIDTH - 5,
        'Hjørnespark',
        'hj',
      );
    }
  } else {
    scheduleRestart(
      1 - l.t,
      clamp(b.x, 20, PITCH_LENGTH - 20),
      b.y < 0 ? 3 : PITCH_WIDTH - 3,
      'Indkast',
      'ind',
    );
  }
}
