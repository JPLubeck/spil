/*
  De seks træningsøvelser, en til hver evne.

  Felter i en øvelse: k = hvilken, s = point, n = skud, on = næste port, gates = porte, lim = tid, cd = nedtælling.
*/

// Målstorm: seks træningsøvelser, en til hver evne
// De seks øvelser: navn, evne, forklaring og tip.
const DRILLS = {
  fart: {
    n: 'Portløb',
    k: 0,
    t: 'Løb gennem portene så hurtigt, du kan. Den gule port er den næste.',
    how: 'Styr med retning. Løb hurtigt, når der er langt til den næste port.',
  },
  skud: {
    n: 'Skydeskiven',
    k: 1,
    t: 'Fem skud på mål. Ram skiven: midten giver 2 point, kanten giver 1.',
    how: 'Sigt på skiven, og skyd, når den gule ring er lille.',
  },
  aflevering: {
    n: 'Den gule mand',
    k: 2,
    t: 'Aflever til den medspiller, der står i det gule lys. Du har 30 sekunder.',
    how: 'Peg mod ham, og aflever. Den hvide ring viser, hvem der får bolden.',
  },
  dribling: {
    n: 'Slalom',
    k: 3,
    t: 'Før bolden gennem portene så hurtigt, du kan.',
    how: 'Drej lidt før porten, så du ikke kommer for langt ud.',
  },
  forsvar: {
    n: 'Tyv på banen',
    k: 4,
    t: 'Tag bolden fra angriberen så mange gange, du kan, på 40 sekunder.',
    how: 'Løb ind foran ham. Tryk på knappen for at tackle, når du er tæt på.',
  },
  redning: {
    n: 'Sidste mand',
    k: 5,
    t: 'Seks skud mod dit mål. Red så mange, du kan.',
    how: 'Vent, til han sparker, og tryk så der, hvor du vil kaste dig.',
  },
};

const threeStars = (n) =>
  '<span class="stj" role="img" aria-label="' +
  n +
  ' af 3 stjerner">' +
  [1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('') +
  '</span>';
const weekNumber = () => career.season * 100 + Math.floor((career.day + 21) / 7);

// Man kan lave tre øvelser om ugen i karrieren.
const drillsLeft = () => (career.dw === weekNumber() ? Math.max(0, 3 - (career.dn || 0)) : 3);
let lastDrill = null;

// Car = karriere, så resultatet tæller for spilleren
// Starter en øvelse. inCareer betyder, at stjernerne gør spilleren bedre.
function startDrill(kind, player, inCareer) {
  lastDrill = [kind, player, inCareer];
  const drill = DRILLS[kind];
  setWeather('sol');
  chooseKits();
  recolorStadium();
  startAudio();
  clearInputs();
  isPaused = false;
  matchSpeed = 1;
  penalty = null;
  for (const i of [
    'menu',
    'squad',
    'box',
    'pens',
    'keys',
    'hub',
    'sub',
    'mod',
    'live',
    'radar',
    'pc0',
    'pc1',
    'legend',
    'rep',
  ]) {
    byId(i).hidden = true;
  }
  byId('hud').hidden = false;
  byId('score').style.display = 'none';
  lastHudText = '';
  showTip('');
  const eleven = myStartingEleven();
  const i = eleven.indexOf(player);
  if (kind === 'redning') {
    if (i > 0) {
      eleven[i] = eleven[0];
    }
    eleven[0] = player;
  } else {
    if (i >= 0) {
      eleven[i] = eleven[9];
    }
    eleven[9] = player;
  }
  createMatch({
    prac: true,
    hum: [true, false],
    k: [1, 0.9],
    ez: 0.6,
    help: Math.min(2, +state.help),
    easy: state.help === '3',
    kb: state.ctl !== '1',
    ts: 1,
    sq: [eleven, rivalSquad(0.8)],
    drill: {
      k: kind,
      car: inCareer,
      who: player,
      cd: 3,
      t: 0,
      s: 0,
      n: 0,
      on: 0,
      gates: [],
      lim: { aflevering: 30, forsvar: 40 }[kind] || 0,
    },
  });
  const drillState = match.drill;
  const runner = match.pl.find((p) => p.t === 0 && p.i === 9);
  const ball = match.ball;
  drillState.me = runner;
  match.act[0] = runner;
  if (kind === 'fart' || kind === 'dribling') {
    match.pl = [runner];
    const n = kind === 'fart' ? 14 : 16;
    for (let i = 0; i < n; i++) {
      drillState.gates.push(
        kind === 'fart'
          ? {
              x: 430 + (i < 7 ? i : 13 - i) * 105 + (i < 7 ? 0 : 40),
              y: MID_Y + (i < 7 ? -150 : 150) + (i % 2 ? -1 : 1) * (40 + ((i * 37) % 50)),
            }
          : { x: 420 + (i < 8 ? i : 15 - i) * 92, y: MID_Y + (i < 8 ? -95 : 95) + (i % 2 ? -1 : 1) * 42 },
      );
    }
    runner.x = 330;
    runner.y = MID_Y - 120;
    runner.dx = 1;
    runner.dy = 0;
    let courseLength = 0;
    let a = runner;
    for (const g of drillState.gates) {
      courseLength += distance(g.x - a.x, g.y - a.y);
      a = g;
    }
    drillState.par = courseLength / (kind === 'fart' ? 168 : 150) / (1 + 0.36 * runner.q[0]);
    if (kind === 'fart') {
      Object.assign(ball, { own: null, last: null, x: 8, y: 8 });
    } else {
      ball.x = runner.x;
      ball.y = runner.y;
      gainBall(runner);
    }
  }
  if (kind === 'aflevering') {
    const m = match.pl.filter((p) => p.t === 0 && !p.gk && p !== runner).slice(0, 6);
    match.pl = [runner, ...m];
    runner.x = PITCH_LENGTH / 2;
    runner.y = MID_Y;
    drillState.home = m.map((p, i) => {
      const a = (i / 6) * 6.283 + 0.5;
      const w = viewWidth < viewHeight ? 145 : 215;
      p.x = PITCH_LENGTH / 2 + Math.cos(a) * w;
      p.y = MID_Y + Math.sin(a) * (viewWidth < viewHeight ? 195 : 165);
      p.dx = -Math.cos(a);
      p.dy = -Math.sin(a);
      return [p, p.x, p.y];
    });
    ball.x = runner.x;
    ball.y = runner.y;
    gainBall(runner);
    drillState.lit = randomItem(m);
  }
  if (kind === 'forsvar') {
    const f = createPitchPlayer(1, 9, match.sq[1][9]);
    match.pl = [runner, f];
    drillState.foe = f;
    resetDefenceDrill();
  }
  if (kind === 'skud' || kind === 'redning') {
    const o = match.sq[1];
    penalty = {
      dr: drillState,
      single: true,
      two: false,
      lv: difficulty(),
      k: [[], []],
      turn: kind === 'skud' ? 0 : 1,
      ring: 0,
      sh: kind === 'skud' ? player : o[9],
      gk: kind === 'skud' ? o[0] : player,
      noGk: kind === 'skud',
    };
    placeTarget();
    startPenaltyTurn();
    penalty.hold = true;
  }
  match.phase = 'play';
  match.msg = '';
  match.set = null;
  createTeamModels();
  byId('dr').hidden = false;
  showTip(drill.how);
  const thisMatch = match;
  setTimeout(() => {
    if (match === thisMatch && !isPaused) {
      showTip('');
    }
  }, 7000);
  updateTouchButtons();
  drawDrillHud();
}

// Sætter skydeskiven et nyt sted.
function placeTarget() {
  if (penalty && penalty.noGk) {
    penalty.mv = (match.drill.n || 0) > 1 ? (random() < 0.5 ? -1 : 1) * (0.25 + match.drill.n * 0.09) : 0;
    penalty.tu = (random() < 0.5 ? -1 : 1) * (0.3 + random() * 0.5);
    penalty.tv = 0.28 + random() * 0.5;
  }
}

function resetDefenceDrill() {
  const drill = match.drill;
  const attacker = drill.foe;
  const defender = drill.me;
  attacker.x = 900;
  attacker.y = MID_Y + (random() - 0.5) * 420;
  attacker.vx = attacker.vy = 0;
  attacker.dx = -1;
  attacker.dy = 0;
  attacker.cd = 0;
  defender.x = 340;
  defender.y = MID_Y;
  defender.vx = defender.vy = 0;
  defender.cd = 0;
  defender.dx = 1;
  defender.dy = 0;
  match.ball.own = null;
  match.ball.last = null;
  match.ball.x = attacker.x;
  match.ball.y = attacker.y;
  gainBall(attacker);
  attacker.safe = 0.6;
  attacker.q = [0.1, 0, 0, 0.62, 0, 0];
  match.act[0] = defender;
  match.lock[0] = 9;
}

// Kaldes efter hvert lille skridt i spillet
// Kaldes efter hvert lille skridt i spillet.
function stepDrill(realDt) {
  const drill = match.drill;
  if (!drill || drill.end) {
    return;
  }
  if (drill.cd > 0) {
    const countBefore = Math.ceil(drill.cd);
    drill.cd -= realDt;
    if (Math.ceil(drill.cd) !== countBefore || drill.beep == null) {
      drill.beep = 1;
      playTone(drill.cd <= 0 ? 1100 : 640, 0.15, 0.1, 'triangle');
    }
    if (drill.cd <= 0 && penalty) {
      penalty.hold = false;
    }
    return;
  }
  if (penalty) {
    if (penalty.mv && penalty.ph !== 'done') {
      penalty.tu += penalty.mv * realDt;
      if (Math.abs(penalty.tu) > 0.8) {
        penalty.tu = Math.sign(penalty.tu) * 0.8;
        penalty.mv *= -1;
      }
    }
    return;
  }
  drill.t += realDt;
  drill.say = Math.max(0, (drill.say || 0) - realDt);
  const runner = drill.me;
  const ball = match.ball;
  match.act[0] = runner;
  match.lock[0] = 9;
  if (drill.k === 'fart' || drill.k === 'dribling') {
    const g = drill.gates[drill.on];
    if (drill.k === 'dribling' && ball.own !== runner) {
      ball.x = runner.x;
      ball.y = runner.y;
      gainBall(runner);
    }
    if (g && distance(runner.x - g.x, runner.y - g.y) < (drill.k === 'fart' ? 36 : 30)) {
      drill.on++;
      playTone(700 + drill.on * 50, 0.12, 0.12, 'triangle', 900 + drill.on * 50);
      if (drill.on === drill.gates.length) {
        return endDrill();
      }
    }
    if (drill.t > 60) {
      return endDrill();
    }
  }
  if (drill.k === 'aflevering') {
    if (drill.rest > 0) {
      drill.rest -= realDt;
      if (drill.rest <= 0) {
        drill.go();
      }
    }
    const back = (ok) => {
      drill.rest = 0.45;
      drill.go = () => {
        match.act[0] = runner;
      };
      if (ok) {
        drill.s++;
        playTone(880, 0.14, 0.12, 'triangle', 1200);
      } else if (ok === false) {
        playTone(220, 0.2, 0.1, 'triangle', 150);
      }
      ball.own = null;
      ball.last = null;
      for (const [p, x, y] of drill.home) {
        p.x = x;
        p.y = y;
        p.vx = p.vy = 0;
        p.rec = 0;
      }
      runner.x = clamp(runner.x, PITCH_LENGTH / 2 - 60, PITCH_LENGTH / 2 + 60);
      runner.y = clamp(runner.y, MID_Y - 50, MID_Y + 50);
      ball.x = runner.x;
      ball.y = runner.y;
      runner.cd = 0;
      gainBall(runner);
      match.act[0] = runner;
      const l = drill.home.map((h) => h[0]).filter((p) => p !== drill.lit);
      drill.lit = randomItem(l);
      drill.w = 0;
    };
    if (drill.rest > 0) {
      match.lock[0] = 9;
      runner.safe = 9;
    } else if (ball.own && ball.own !== runner) {
      back(ball.own === drill.lit);
    } else if (!ball.own) {
      drill.w = (drill.w || 0) + realDt;
      if (drill.w > 1.7) {
        back(false);
      }
    }
  }
  if (drill.k === 'forsvar') {
    const f = drill.foe;
    f.th = 9;
    if (ball.own === runner) {
      drill.s++;
      playTone(880, 0.14, 0.12, 'triangle', 1200);
      resetDefenceDrill();
    } else if (f.x < 95) {
      playTone(220, 0.2, 0.1, 'triangle', 150);
      resetDefenceDrill();
    } else if (!ball.own && drill.t - (drill.lt || 0) > 2.5) {
      resetDefenceDrill();
    }
    if (ball.own) {
      drill.lt = drill.t;
    }
  }
  if (drill.lim && drill.t >= drill.lim) {
    endDrill();
  }
}

// Efter hvert spark i Skydeskiven og Sidste mand
// Efter hvert spark i Skydeskiven og Sidste mand.
function nextDrillShot() {
  const d = match.drill;
  d.n++;
  if (d.n >= (d.k === 'skud' ? 5 : 6)) {
    penalty = null;
    return endDrill();
  }
  placeTarget();
  startPenaltyTurn();
}

// Giver point for skuddet.
function scoreDrillShot() {
  const d = match.drill;
  if (d.k === 'skud') {
    const q = distance(penalty.u - penalty.tu, (penalty.v - penalty.tv) * 0.64);
    const p = q < 0.105 ? 2 : q < 0.235 ? 1 : 0;
    d.s += p;
    penalty.res = ['Ved siden af!', 'Kanten, 1 point!', 'Plet, 2 point!'][p];
    penalty.good = p > 0;
  } else {
    if (penalty.res === 'Reddet!') {
      d.s++;
    }
    penalty.good = penalty.res === 'Reddet!';
  }
  playTone(penalty.good ? 880 : 220, 0.18, 0.12, 'triangle', penalty.good ? 1250 : 150);
}

// Regner 0 til 3 stjerner ud.
function drillStars(d) {
  if (d.k === 'fart' || d.k === 'dribling') {
    if (d.on < d.gates.length) {
      return 0;
    }
    const r = d.t / d.par;
    return r < (d.k === 'fart' ? 0.95 : 0.92) ? 3 : r < 1.28 ? 2 : r < 2 ? 1 : 0;
  }
  const L3 = { skud: [2, 4, 6], aflevering: [6, 11, 16], forsvar: [4, 8, 12], redning: [3, 5, 6] }[d.k];
  return L3.filter((x) => d.s >= x).length;
}

const drillResultText = (d) =>
  d.k === 'fart' || d.k === 'dribling'
    ? d.t.toFixed(1).replace('.', ',') + ' sekunder'
    : d.k === 'skud'
      ? d.s + ' af 10 point'
      : d.k === 'redning'
        ? d.s + ' af 6 reddet'
        : d.k === 'aflevering'
          ? d.s + ' rigtige afleveringer'
          : d.s + (d.s === 1 ? ' erobring' : ' erobringer');

// Viser resultatet og gør spilleren bedre.
function endDrill() {
  const drill = match.drill;
  const kind = drill.k;
  const stars = drillStars(drill);
  const info = DRILLS[kind];
  const player = drill.who;
  drill.end = true;
  drill.stars = stars;
  showTip('');
  playWhistle();
  if (stars === 3) {
    playCheer();
  }
  let text = drillResultText(drill);
  state.best = state.best || {};
  state.best[kind] = Math.max(state.best[kind] || 0, stars);
  if (drill.car && career) {
    if (career.dw !== weekNumber()) {
      career.dw = weekNumber();
      career.dn = 0;
    }
    career.dn++;
    const gained = Math.min(stars, 99 - player.a[info.k]);
    if (gained > 0) {
      player.a[info.k] += gained;
      player.cap += gained;
      player.pot = Math.max(player.pot, naturalStrength(player));
    }
    player.mor = clamp((player.mor ?? 60) + stars * 2, 0, 100);
    text +=
      gained > 0
        ? `\n\n${player.n} er blevet ${gained} bedre til ${SKILL_NAMES[info.k].toLowerCase()}: ${player.a[info.k]}.`
        : stars
          ? ''
          : '\n\nDer skal mindst én stjerne til, før spilleren bliver bedre.';
    text += `\nI har ${drillsLeft()} af 3 øvelser tilbage i denne uge.`;
  }
  saveState();
  const mm = match;
  setTimeout(() => {
    if (match !== mm) {
      return;
    }
    isPaused = true;
    const mayRepeat = !drill.car || drillsLeft() > 0;
    showBox(
      ['Prøv igen en anden gang', 'Godt arbejde', 'Rigtig flot', 'Perfekt!'][stars],
      text,
      mayRepeat
        ? ['Én gang til', () => startDrill(kind, player, drill.car)]
        : ['Tilbage til træning', backToDrillMenu],
      mayRepeat ? ['Vælg en anden øvelse', backToDrillMenu] : null,
    );
    byId('bx3').hidden = true;
    byId('boxTitle').insertAdjacentHTML('beforeend', '<br>' + threeStars(stars));
  }, 700);
}

function backToDrillMenu() {
  const c = match.drill && match.drill.car;
  byId('dr').hidden = true;
  byId('score').style.display = '';
  if (c) {
    showHub('traen');
  } else {
    showMenu();
    showDrillMenu();
  }
}

// Tallene øverst under en øvelse.
function drawDrillHud() {
  const drill = match && match.drill;
  const element = byId('dr');
  if (!drill || element.hidden) {
    return;
  }
  const progressText = drill.end
    ? drillResultText(drill)
    : drill.k === 'fart' || drill.k === 'dribling'
      ? `Port ${Math.min(drill.on + 1, drill.gates.length)} af ${drill.gates.length}`
      : drill.k === 'skud'
        ? `Skud ${Math.min(5, drill.n + 1)} af 5. ${drill.s} point`
        : drill.k === 'redning'
          ? `Skud ${Math.min(6, drill.n + 1)} af 6. ${drill.s} reddet`
          : `${drill.s} ${drill.k === 'forsvar' ? (drill.s === 1 ? 'erobring' : 'erobringer') : 'rigtige'}`;
  const timeText = drill.end
    ? ''
    : drill.lim
      ? Math.max(0, Math.ceil(drill.lim - drill.t)) + ' s'
      : drill.gates.length
        ? drill.t.toFixed(1).replace('.', ',') + ' s'
        : '';
  const hudText = DRILLS[drill.k].n + '|' + progressText + '|' + timeText;
  if (element.dataset.h !== hudText) {
    element.dataset.h = hudText;
    element.children[0].textContent = DRILLS[drill.k].n;
    element.children[1].textContent = progressText;
    element.children[2].textContent = timeText;
    element.children[2].hidden = !timeText;
  }
  byId('msgT').textContent =
    drill.cd > 0
      ? Math.ceil(drill.cd)
      : !penalty && !drill.end && drill.t < 0.7
        ? 'Nu!'
        : penalty && penalty.ph === 'done'
          ? penalty.res
          : '';
}

// 3D: porte, lys og skydeskive
let drillGroup = null;
let drillInScene = null;

// Porte, lys og skydeskive i 3D.
function updateDrillScene() {
  const drill = match && match.drill;
  if (!renderer) {
    return;
  }
  if (drillGroup && drillInScene !== drill) {
    scene.remove(drillGroup);
    drillGroup.traverse((o) => {
      if (o.geometry) {
        o.geometry.dispose();
      }
      if (o.material) {
        o.material.dispose();
      }
    });
    drillGroup = null;
  }
  drillInScene = drill;
  if (!drill) {
    return;
  }
  if (!drillGroup) {
    drillGroup = new THREE.Group();
    scene.add(drillGroup);
    const cone = new THREE.ConeGeometry(4.2, 12, 16);
    const base = new THREE.BoxGeometry(11, 1.2, 11);
    drill.gm = drill.gates.map((g, i) => {
      const n = drill.gates[i + 1] || g;
      const q = drill.gates[i - 1] || { x: 330, y: MID_Y - 120 };
      const a = Math.atan2(n.y - q.y, n.x - q.x) + Math.PI / 2;
      const w = drill.k === 'fart' ? 34 : 27;
      const ms = [-1, 1].map((s) => {
        const m = standardMaterial('#ff6a1c');
        const x = worldX(g.x + Math.cos(a) * w * s);
        const z = worldZ(g.y + Math.sin(a) * w * s);
        addMesh(cone, m, drillGroup, x, 6.6, z);
        addMesh(base, m, drillGroup, x, 0.7, z);
        return m;
      });
      return ms;
    });
    const beamMaterial = new THREE.MeshBasicMaterial({
      color: linearColor('#ffd93b'),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: 2,
      toneMapped: false,
    });
    drill.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(drill.gates.length ? 26 : 17, drill.gates.length ? 26 : 17, 70, 28, 1, true),
      beamMaterial,
    );
    drillGroup.add(drill.beam);
    drill.spot = new THREE.Mesh(
      new THREE.CircleGeometry(drill.gates.length ? 26 : 20, 32),
      new THREE.MeshBasicMaterial({
        color: linearColor('#ffd93b'),
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    drill.spot.rotation.x = -Math.PI / 2;
    drillGroup.add(drill.spot);
    if (drill.k === 'skud') {
      drill.disc = new THREE.Group();
      [
        [0.235, '#e8361c'],
        [0.17, '#ffffff'],
        [0.105, '#e8361c'],
        [0.04, '#ffffff'],
      ].forEach(([r, c], i) => {
        const m = new THREE.Mesh(
          new THREE.CircleGeometry(r * GOAL_HALF_WIDTH, 40),
          new THREE.MeshBasicMaterial({ color: linearColor(c), side: 2, toneMapped: false }),
        );
        m.rotation.y = -Math.PI / 2;
        m.position.x = -i * 0.25;
        drill.disc.add(m);
      });
      drillGroup.add(drill.disc);
    }
  }
  const g = drill.gates[drill.on];
  const l = drill.k === 'aflevering' && drill.lit;
  drill.beam.visible = drill.spot.visible = !!(g || l) && !drill.end;
  if (g || l) {
    const x = worldX((g || l).x);
    const z = worldZ((g || l).y);
    drill.beam.position.set(x, 35, z);
    drill.spot.position.set(x, 0.9, z);
  }
  drill.gm.forEach((ms, i) =>
    ms.forEach((m) =>
      m.color.copy(linearColor(i < drill.on ? '#2c9a48' : i === drill.on ? '#ffd93b' : '#ff6a1c')),
    ),
  );
  if (drill.disc) {
    drill.disc.visible = !!penalty;
    if (penalty) {
      drill.disc.position.set(
        PITCH_LENGTH / 2 - 3,
        penalty.tv * CROSSBAR_HEIGHT,
        penalty.tu * GOAL_HALF_WIDTH,
      );
    }
  }
}

// Valg af øvelse
let drillPlayerId = null;

const drillCards = (act, off) =>
  '<div class="dk">' +
  Object.entries(DRILLS)
    .map(
      ([k, D]) =>
        `<div><div><b>${D.n}</b>${threeStars((state.best || {})[k] || 0)}</div><small>${SKILL_NAMES[D.k]}</small>` +
        `<p>${D.t}</p>` +
        actionButton(act + ':' + k, 'Start', off ? '' : 'go').replace(
          '<button',
          '<button' + (off ? ' disabled' : ''),
        ) +
        '</div>',
    )
    .join('') +
  '</div>';

function drillPlayerPicker(l) {
  if (!l.some((p) => p.id === drillPlayerId)) {
    drillPlayerId = (
      l.reduce((a, b) => (!a || b.pot - naturalStrength(b) > a.pot - naturalStrength(a) ? b : a), null) || {}
    ).id;
  }
  return (
    '<label class="dp" for="dWho">Hvem skal træne?<select id="dWho">' +
    l
      .map(
        (p) =>
          `<option value="${p.id}"${p.id === drillPlayerId ? ' selected' : ''}>${escapeHtml(p.n)}, ${naturalPosition(p.ty).toLowerCase()}, ${naturalStrength(p)}</option>`,
      )
      .join('') +
    '</select></label>'
  );
}

function drillHubHtml() {
  const l = realPlayers().filter((p) => !(p.inj > 0));
  return (
    `<h3>Træningsøvelser ${helpButton('ovelser')}</h3>` +
    (l.length
      ? '<p>Spil selv en øvelse, ' +
        'og gør spilleren bedre: 1 stjerne giver 1, 2 giver 2, ' +
        `og 3 giver 3. <b>${drillsLeft()} af 3 øvelser tilbage i denne uge.</b>` +
        `</p>${drillPlayerPicker(l)}${drillCards('dr', drillsLeft() < 1)}`
      : '<p>Du skal have en spiller, før I kan træne.</p>')
  );
}

function showDrillMenu() {
  switchSquad('own');
  showModal(
    'Træningsøvelser ' + helpButton('ovelser'),
    `<p>Øv dig frit her. I karrieren gør øvelserne dine spillere bedre.</p>${drillPlayerPicker(state.sq)}${drillCards('drf')}`,
  );
}

HELP_TEXTS.ovelser = [
  'Træningsøvelser',
  [
    'Der er en øvelse til hver af de seks evner. ' + 'Du styrer selv spilleren og får 0 til 3 stjerner.',
    'I karrieren gør hver stjerne spilleren 1 bedre til den evne. ' +
      'I kan lave tre øvelser om ugen. Tryk Fortsæt under Portal for at komme til næste uge.',
    '<b>Målmænd</b> får mest ud af Sidste mand. ' +
      'Unge spillere er gode at bruge tid på, fordi de er på holdet længe.',
    'Stjernerne på kortene viser dit bedste resultat.',
  ],
];

Object.assign(ACTIONS, {
  dr(k) {
    const p = realPlayers().find((p) => p.id === drillPlayerId);
    if (!p || drillsLeft() < 1) {
      return;
    }
    startDrill(k, p, true);
    return 1;
  },
  drf(k) {
    const p = state.sq.find((p) => p.id === drillPlayerId) || state.sq[9];
    closeModal();
    startDrill(k, p, false);
    return 1;
  },
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'dWho') {
    drillPlayerId = +e.target.value;
  }
});

byId('drills').onclick = () => {
  startAudio();
  showDrillMenu();
};
