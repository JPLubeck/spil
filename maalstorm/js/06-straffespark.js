/*
  Straffespark, både i en kamp, som konkurrence og i to af øvelserne.

  Vigtige felter i penalty:
    ph = aim (sigter), run (tilløb), fly (bolden flyver), done (resultat) eller end, au/av = hvor der sigtes,
    u/v = hvor bolden ender, ku/kv = målmanden, dv = kast, k = resultater, sh = skytte, gk = målmand.
*/

// Straffespark
// Starter en straffesparkskonkurrence.
function createShootout(two, lv, sq) {
  penalty = {
    two,
    lv,
    sq,
    k: [[], []],
    turn: 0,
    ph: 'aim',
    t: 0,
    au: 0,
    av: 0.45,
    ring: 0,
    u: 0,
    v: 0.3,
    ku: 0,
    kv: 0.36,
    dv: null,
    res: '',
  };
  byId('pens').hidden = false;
  startPenaltyTurn();
}

const isShooterHuman = () => (penalty.single ? match.hum[penalty.turn] : penalty.two || penalty.turn === 0);

const isKeeperHuman = () =>
  penalty.single ? match.hum[1 - penalty.turn] : penalty.two || penalty.turn === 1;

// Straffespark midt i en kamp.
function startMatchPenalty() {
  const team = match.penT;
  const shooter = match.pl.filter((p) => p.t === team && !p.gk).sort((a, b) => b.who.a[1] - a.who.a[1])[0];
  const keeper = match.pl.find((p) => p.t !== team && p.gk);
  penalty = {
    single: true,
    two: match.hum[0] && match.hum[1],
    lv: difficulty(),
    shp: shooter,
    k: [[], []],
    turn: team,
    ph: 'aim',
    t: 0,
    ring: 0,
    sh: shooter.who,
    gk: keeper.who,
  };
  byId('pens').hidden = true;
  byId('touch').hidden = true;
  startPenaltyTurn();
}

function endMatchPenalty() {
  const t = penalty.turn;
  const g = penalty.k[t][0];
  const sp = penalty.shp;
  penalty = null;
  showTip('');
  match.phase = 'play';
  match.msg = '';
  if (g) {
    scoreGoal(t, sp, null);
    takeKickoff(1 - t);
  } else {
    scheduleRestart(1 - t, xFromProgress(1 - t, 0.045), MID_Y, 'Målspark', 'goal');
  }
  updateTouchButtons();
}

// Gør klar til næste skud.
function startPenaltyTurn() {
  if (!penalty.single) {
    Object.assign(penalty, {
      sh: penalty.sq[penalty.turn][10 - (penalty.k[penalty.turn].length % 11)],
      gk: penalty.sq[1 - penalty.turn][0],
    });
  }
  Object.assign(penalty, { ph: 'aim', t: 0, dv: null, ku: 0, kv: 0.36, au: 0, av: 0.45, res: '' });
  const shooterTeam = state.t[penalty.turn].name;
  const keeperTeam = state.t[1 - penalty.turn].name;
  showTip(
    !isShooterHuman() && !isKeeperHuman()
      ? 'Straffespark'
      : online
        ? onlineMatch.penTip()
        : penalty.two
          ? `${penalty.sh.n} skyder for ${shooterTeam}. ${keeperTeam} redder: tryk, hvor du vil kaste dig, når bolden er på vej.`
          : isShooterHuman()
            ? penalty.sh.n +
              ' skyder: peg i målet, og tryk, når ringen er lille. Eller brug tasterne: ' +
              state.keys.solo.shot.t +
              ' skyder.'
            : 'Du er målmand: tryk hurtigt, hvor du vil kaste dig. Eller brug retningstasterne.',
  );
  byId('pens').innerHTML = '';
  if (!penalty.single) {
    for (let t = 0; t < 2; t++) {
      const d = document.createElement('div');
      const b = document.createElement('b');
      b.textContent = shortTeamName(state.t[t].name);
      d.append(b);
      for (
        let i = 0;
        i < Math.max(5, penalty.k[0].length, penalty.k[1].length + (penalty.k[t].length > 4 ? 1 : 0));
        i++
      ) {
        const u = document.createElement('u');
        if (i < penalty.k[t].length) {
          u.className = penalty.k[t][i] ? 'g' : 'm';
        }
        d.append(u);
      }
      byId('pens').append(d);
    }
  }
  drawHud();
}

// Størrelsen på den gule ring. Lille ring giver et præcist skud.
const aimRingRadius = () =>
  (0.05 + 0.2 * (0.5 + 0.5 * Math.sin(penalty.ring * 4.2))) * (1.5 - penalty.sh.a[1] / 120);

// Skyder. Resultatet er tilfældigt inden for ringen.
function shootPenalty(fromNetwork) {
  if (penalty.ph !== 'aim' || (!fromNetwork && !isMyShot())) {
    return;
  }
  if (online && online.g) {
    return onlineMatch.skyd();
  }
  const radius = aimRingRadius();
  const angle = random() * 6.28;
  const offset = Math.sqrt(random()) * radius;
  penalty.u = penalty.au + Math.cos(angle) * offset;
  penalty.v = Math.max(0.04, penalty.av + Math.sin(angle) * offset * 1.3);
  penalty.ph = 'run';
  penalty.t = 0;
}

// Målmanden kaster sig.
function divePenalty(u, v, fromNetwork) {
  if (
    penalty.dv ||
    (!fromNetwork && !isMyKeeper()) ||
    (penalty.ph !== 'fly' && !(penalty.ph === 'run' && !penalty.two))
  ) {
    return;
  }
  if (online && online.g) {
    return onlineMatch.dyk(u, v);
  }
  penalty.dv = { u: clamp(u, -1, 1), v: clamp(v, 0.15, 0.95), t: 0 };
}

// Et lille skridt af straffesparket: sigte, tilløb, skud og resultat.
function stepPenalty(dt) {
  if (penalty.hold) {
    return;
  }
  penalty.t += dt;
  penalty.ring += dt;
  if (penalty.ph === 'aim') {
    if (isShooterHuman()) {
      const mine = +isMyShot();
      const x = mine * (penaltyKey('ArrowRight', 'KeyD') - penaltyKey('ArrowLeft', 'KeyA'));
      const y = mine * (penaltyKey('ArrowUp', 'KeyW') - penaltyKey('ArrowDown', 'KeyS'));
      penalty.au = clamp(penalty.au + x * dt * 1.5, -1.15, 1.15);
      penalty.av = clamp(penalty.av + y * dt * 1.4, 0.03, 1.15);
    } else if (penalty.t > 1.1) {
      const e = 0.3 - penalty.sh.a[1] / 500;
      penalty.u = (random() < 0.5 ? -1 : 1) * (0.25 + random() * 0.65) + (random() - 0.5) * e;
      penalty.v = 0.1 + random() * 0.75 + (random() - 0.5) * e;
      penalty.ph = 'run';
      penalty.t = 0;
    }
  } else if (penalty.ph === 'run' && penalty.t > 0.5) {
    penalty.ph = 'fly';
    penalty.t = 0;
    playKickSound();
    if (!isKeeperHuman()) {
      const guessesRight = random() < [0.3, 0.42, 0.55][penalty.lv] + (penalty.gk.a[5] - 60) / 200;
      penalty.dv = {
        u: guessesRight ? clamp(penalty.u + (random() - 0.5) * 0.42, -0.9, 0.9) : random() * 1.8 - 0.9,
        v: guessesRight ? clamp(penalty.v + (random() - 0.5) * 0.4, 0.2, 0.9) : 0.2 + random() * 0.6,
        t: -0.12,
      };
    }
  }
  if (penalty.dv) {
    penalty.dv.t += dt;
    const q = 1 - (1 - clamp(penalty.dv.t / 0.42, 0, 1)) ** 2;
    penalty.ku = penalty.dv.u * q;
    penalty.kv = 0.36 + (penalty.dv.v - 0.36) * q;
  }
  const flightTime = isKeeperHuman() ? [1.15, 0.95, 0.8][penalty.two ? 1 : penalty.lv] : 0.7;
  penalty.T = flightTime;
  if (penalty.ph === 'fly' && penalty.t >= flightTime) {
    const isWide = Math.abs(penalty.u) > 1 || penalty.v > 1;
    const isSaved =
      !isWide &&
      !penalty.noGk &&
      distance((penalty.u - penalty.ku) / 0.31, (penalty.v - penalty.kv) / 0.45) <
        0.75 + penalty.gk.a[5] / 320 + ((penalty.gk.sp || []).includes('Straffedræber') ? 0.2 : 0);
    penalty.res = isWide ? 'Forbi!' : isSaved ? 'Reddet!' : 'MÅL!';
    penalty.k[penalty.turn].push(!isWide && !isSaved);
    penalty.sv = isSaved;
    penalty.out = isWide;
    const wasDrill = !!penalty.dr;
    if (penalty.res === 'MÅL!') {
      playCheer();
    } else {
      playTone(200, 0.4, 0.1, 'triangle', 90);
    }
    penalty.ph = 'done';
    penalty.t = 0;
    if (wasDrill) {
      scoreDrillShot();
    }
  }
  if (penalty.ph === 'done' && penalty.t > 1.7) {
    if (penalty.dr) {
      return nextDrillShot();
    }
    if (penalty.single) {
      return endMatchPenalty();
    }
    const [a, b] = penalty.k;
    const goals = [a, b].map((q) => q.filter(Boolean).length);
    const n0 = a.length;
    const n1 = b.length;
    let isDecided;
    if (n0 <= 5 && n1 <= 5) {
      isDecided = goals[0] > goals[1] + 5 - n1 || goals[1] > goals[0] + 5 - n0;
    } else {
      isDecided = n0 === n1 && goals[0] !== goals[1];
    }
    if (n0 === 5 && n1 === 5) {
      isDecided = goals[0] !== goals[1];
    }
    penalty.turn = 1 - penalty.turn;
    if (isDecided) {
      penalty.turn = 0;
      startPenaltyTurn();
      penalty.ph = 'end';
      showTip('');
      finishMatch();
    } else {
      startPenaltyTurn();
    }
  }
}
