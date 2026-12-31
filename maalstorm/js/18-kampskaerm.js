/*
  Det, man ser under kampen, og hvordan en kamp starter og slutter.
*/

// Skærm under kampen
const difficulty = () => +state.lv;

// Modstanderens styrke, iver og fart på let, mellem og svær.
const RIVAL_STRENGTH = [0.62, 0.86, 1.08];
const RIVAL_EAGERNESS = [0.22, 0.55, 0.9];
const RIVAL_SPEED = [0.78, 0.93, 1.02];

// Kort hjælpetekst på skærmen.
function showTip(t) {
  byId('tip').textContent = t;
  byId('tip').hidden = !t;
}

let lastHudText = '';
let lastSetPiece = '';

// Stilling, ur, beskeder, kræfter og det lille kort.
function drawHud() {
  const score = penalty && !penalty.single ? penalty.k.map((q) => q.filter(Boolean).length) : match.score;
  const minute =
    penalty && !penalty.single
      ? ''
      : match.prac
        ? 'Øv'
        : Math.min(90, Math.floor((match.t / match.len) * 90)) + "'";
  const m = penalty ? (penalty.ph === 'done' ? penalty.res : '') : match.msg;
  const k = score + minute + m + match.sub;
  if (k !== lastHudText) {
    lastHudText = k;
    byId('pts').textContent = score[0] + ' - ' + score[1];
    byId('clock').textContent = minute;
    byId('clock').hidden = !minute;
    byId('msgT').textContent = m;
    byId('msgS').textContent = penalty ? '' : match.sub;
  }
  byId('radar').style.visibility =
    byId('legend').style.visibility =
    byId('pc0').style.visibility =
      penalty || match.phase === 'rep' ? 'hidden' : '';
  const isReplay = match.phase === 'rep';
  byId('rep').hidden = !isReplay;
  if (isReplay) {
    const isSlow = !!match.rp && match.rp.i >= replayCut(match.rp.f.length);
    byId('rep').classList.toggle('slow', isSlow);
    const text = isSlow ? 'Slowmotion' : 'Reprise';
    if (byId('repT').textContent !== text) {
      byId('repT').textContent = text;
    }
  }
  {
    const k =
      !penalty && match.set && (online ? match.set.p.t === myTeam() : match.hum[match.set.p.t])
        ? match.set.kind
        : '';
    if (k !== lastSetPiece) {
      lastSetPiece = k;
      showTip(
        k
          ? {
              ind: 'Indkast: vælg en retning, og kast til en medspiller.',
              hj: 'Hjørnespark: hold op eller ned for at vælge, hvor i feltet bolden skal hen, og tryk.',
              fk: 'Frispark: vælg en retning, og aflever eller skyd.',
            }[k]
          : '',
      );
    }
  }
  for (const t of [0, 1]) {
    const e = byId('pc' + t);
    const p = !penalty && match.hum[t] && match.act[t];
    e.hidden = !p || (!!online && (t !== myTeam() || touchEnabled));
    if (p) {
      const n = p.who.no + '  ' + p.who.n;
      if (e.dataset.n !== n) {
        e.dataset.n = n;
        e.children[0].textContent = n;
      }
      e.children[1].firstChild.style.width = Math.max(0, p.st) * 100 + '%';
      const c = inputs[t].ch;
      if (t === myTeam()) {
        drawLegend(p);
      }
      e.children[2].firstChild.style.width = c * 100 + '%';
      e.children[2].firstChild.style.background = c > 0.92 ? '#e8361c' : '#ffd93b';
    }
  }
  const radar = byId('radar');
  if (!radar.hidden) {
    const x = radar.getContext('2d');
    const w = radar.width;
    const h = radar.height;
    x.clearRect(0, 0, w, h);
    x.strokeStyle = '#ffffffa0';
    x.lineWidth = 2;
    x.strokeRect(1, 1, w - 2, h - 2);
    x.beginPath();
    x.moveTo(w / 2, 0);
    x.lineTo(w / 2, h);
    x.stroke();
    for (const p of match.pl) {
      x.fillStyle = kitsInPlay[p.t].a;
      x.beginPath();
      x.arc((p.x / PITCH_LENGTH) * w, (p.y / PITCH_WIDTH) * h, 6, 0, 7);
      x.fill();
      x.stroke();
    }
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc((match.ball.x / PITCH_LENGTH) * w, (match.ball.y / PITCH_WIDTH) * h, 4, 0, 7);
    x.fill();
  }
}

const keyLabel = (g, a) => state.keys[g][a].t;
let lastLegendKey = '';

// Listen over taster nederst til højre.
function drawLegend(p) {
  const e = byId('legend');
  if (e.hidden) {
    return;
  }
  const b = match.ball.own === p;
  const k = match.prac ? JSON.stringify(match.done) + b : String(b);
  if (k === lastLegendKey) {
    return;
  }
  lastLegendKey = k;
  if (match.prac) {
    e.innerHTML =
      '<b>Øv styringen</b>' +
      [
        ['move', 'Løb rundt', 'pil'],
        ['run', 'Løb hurtigt', 'run'],
        ['pass', 'Aflever', 'pass'],
        ['thr', 'Stikning frem ad banen', 'thr'],
        ['lob', 'Høj bold', 'lob'],
        ['skill', 'Lav en finte', 'skill'],
        ['shot', 'Skyd på mål', 'shot'],
        ['curl', 'Skruet skud', 'curl'],
      ]
        .filter((x) => !(touchEnabled && x[0] === 'curl'))
        .map(
          ([d, t, a]) =>
            `<span class="${match.done[d] ? 'ok' : ''}">${t}<kbd>${a === 'pil' ? 'retning' : escapeHtml(touchEnabled ? 'knap' : keyLabel('solo', a))}</kbd></span>`,
        )
        .join('');
    return;
  }
  if (match.easy || state.ctl === '1') {
    const mo = state.ctl === '1';
    e.innerHTML = [
      [b ? 'Aflever eller skyd' : 'Tackl eller skift spiller', mo ? 'Klik' : keyLabel('solo', 'shot')],
      ['Løb', mo ? 'Flyt musen' : 'Retning'],
      ...(b
        ? [
            ['Finte', keyLabel('solo', 'skill')],
            ['Stikning', keyLabel('solo', 'thr')],
          ]
        : []),
    ]
      .map(([t, k]) => `<span>${t}<kbd>${escapeHtml(k)}</kbd></span>`)
      .join('');
    return;
  }
  e.innerHTML = (
    b
      ? [
          ['pass', 'Aflever'],
          ['thr', 'Stikning'],
          ['lob', 'Høj bold'],
          ['shot', 'Skyd'],
          ['curl', 'Skruet skud'],
          ['skill', 'Finte'],
          ['run', 'Løb'],
        ]
      : [
          ['pass', 'Skift spiller'],
          ['shot', 'Tackling'],
          ['run', 'Løb'],
        ]
  )
    .map(([a, t]) => `<span>${t}<kbd>${escapeHtml(keyLabel('solo', a))}</kbd></span>`)
    .join('');
}

const chosenWeather = () =>
  ['', ['sol', 'sol', 'aften', 'aften', 'regn', 'sne'][(random() * 6) | 0], 'sol', 'aften', 'regn', 'sne'][
    +state.wx + 1 || 1
  ];
let careerOpponent = null;
let playAsCoach = false;
let substitutedPlayers = [];

// Starter en kamp, straffespark, øvebanen eller en karrierekamp.
function beginMatch(mode, asCoachNow) {
  byId('dr').hidden = true;
  byId('score').style.display = '';
  const isCareer = mode === 'karriere';
  const isPractice = mode === 'ovelse';
  switchSquad(isCareer ? 'car' : 'own');
  match && (match.rec = []);
  setWeather(isPractice ? 'sol' : chosenWeather());
  tacticalCamera = false;
  if (!isPractice) {
    state.mode = mode;
  }
  saveState();
  careerOpponent = isCareer ? nextOpponent() : null;
  playAsCoach = !!asCoachNow;
  substitutedPlayers = [];
  const rivalKit = isCareer && rivalColors(careerOpponent.n);
  const opponentTeam = isCareer
    ? { name: careerOpponent.n, a: rivalKit[1], b: rivalKit[2], p: rivalKit[3] }
    : state.t[1];
  chooseKits(opponentTeam);
  recolorStadium();
  startAudio();
  clearInputs();
  isPaused = false;
  matchSpeed = 1;
  penalty = null;
  for (const i of ['menu', 'squad', 'box', 'pens', 'keys', 'hub', 'sub']) {
    byId(i).hidden = true;
  }
  byId('hud').hidden = false;
  lastHudText = '';
  lastLegendKey = '';
  showTip('');
  [state.t[0], opponentTeam].forEach((T, t) => {
    byId('n' + t).textContent = shortTeamName(T.name);
    byId('c' + t).style.background = kitsInPlay[t].a;
  });
  const twoPlayers = state.pl === '2' && (mode === 'kamp' || mode === 'pen');
  const isCoach = mode === 'coach' || playAsCoach;
  const average = averageStrength();
  const rivals = isCareer
    ? rivalSquad(careerOpponent.f * DIFFICULTY_STRENGTH[difficulty()], careerOpponent.st)
    : rivalSquad(twoPlayers ? average / 72 : RIVAL_STRENGTH[difficulty()]);
  byId('live').hidden = !isCoach;
  if (mode === 'pen') {
    createMatch({ demo: true });
    createShootout(twoPlayers, difficulty(), [myStartingEleven(), rivals]);
  } else {
    const isRealistic = state.feel === '1';
    createMatch({
      coach: isCoach,
      prac: isPractice,
      sq: [myStartingEleven(), rivals],
      hum: isCoach ? [false, false] : [true, twoPlayers],
      k: twoPlayers
        ? [1, 1]
        : [
            isCareer ? 0.92 + (0.13 * tacticEffect().t) / 100 : 1,
            isCoach && isCareer ? 1 : RIVAL_SPEED[difficulty()],
          ],
      ez: twoPlayers ? 0.75 : RIVAL_EAGERNESS[difficulty()],
      help: Math.min(2, +state.help),
      easy: state.help === '3',
      kb: state.ctl !== '1' || twoPlayers,
      ts:
        (isRealistic ? 0.86 : twoPlayers ? 1 : [0.86, 0.95, 1][difficulty()]) *
        (state.help === '3' ? 0.92 : 1),
      offs: isRealistic,
      cards: !isPractice,
      len: state.len * 60,
      tac: [
        state.tac,
        {
          f: isCareer ? careerOpponent.fo : randomItem(Object.keys(FORMATIONS)),
          s: isCareer ? careerOpponent.sy : String(randomInt(-1, 1)),
          p: twoPlayers || difficulty() === 0 ? '0' : String(randomInt(0, 1)),
        },
      ],
    });
    if (isCoach) {
      showCoachPanel();
    } else if (twoPlayers) {
      showTip(
        ['p1', 'p2']
          .map(
            (g, i) =>
              `${kitsInPlay[i].name}: aflever ${keyLabel(g, 'pass')}, skyd ${keyLabel(g, 'shot')}, løb ${keyLabel(g, 'run')}, stikning ${keyLabel(g, 'thr')}`,
          )
          .join('.  '),
      );
    }
    const thisMatch = match;
    setTimeout(() => {
      if (match === thisMatch && !penalty) {
        showTip('');
      }
    }, 9000);
    playWhistle();
  }
  byId('legend').hidden = !!penalty || isCoach || twoPlayers || (touchEnabled && !isPractice);
  byId('radar').hidden = !!penalty || isPractice || (touchEnabled && viewWidth < 900 && !isCoach);
  byId('radar').style.bottom = (isCoach ? byId('live').offsetHeight + 10 : 12) + 'px';
  byId('play').blur();
  updateTouchButtons();
}

// Går tilbage til menuen.
function showMenu() {
  if (online) {
    onlineMatch.hjem();
  }
  byId('dr').hidden = true;
  byId('score').style.display = '';
  switchSquad('own');
  setWeather('sol');
  penalty = null;
  isPaused = false;
  matchSpeed = 1;
  clearInputs();
  for (const i of [
    'hud',
    'pens',
    'live',
    'box',
    'touch',
    'radar',
    'pc0',
    'pc1',
    'squad',
    'keys',
    'hub',
    'legend',
    'sub',
  ]) {
    byId(i).hidden = true;
  }
  showTip('');
  byId('msgT').textContent = byId('msgS').textContent = '';
  byId('menu').hidden = false;
  chooseKits();
  recolorStadium();
  showPreview(null);
  createMatch({ demo: true, len: 300, sq: [myStartingEleven(), rivalSquad(0.9)] });
  syncMenu();
}

// Vinduet med op til fire knapper, fx pause og resultat.
function showBox(title, text, button1, button2, button4) {
  byId('bx4').hidden = !button4;
  if (button4) {
    byId('bx4').textContent = button4[0];
    byId('bx4').onclick = button4[1];
  }
  byId('bx3').hidden = button1[0] === 'Til klubben';
  byId('bx3').textContent =
    state.mode === 'karriere' && !(match && match.prac) ? 'Til klubben' : 'Til menuen';
  byId('boxTitle').textContent = title;
  byId('boxText').textContent = text;
  byId('bx1').textContent = button1[0];
  byId('bx1').onclick = button1[1];
  byId('bx2').hidden = !button2;
  if (button2) {
    byId('bx2').textContent = button2[0];
    byId('bx2').onclick = button2[1];
  }
  byId('box').hidden = false;
  byId('touch').hidden = true;
  byId('bx1').focus();
}

function togglePause() {
  if (online) {
    return onlineMatch.pause();
  }
  if (penalty ? penalty.ph === 'end' : match.phase === 'end') {
    return;
  }
  isPaused = !isPaused;
  clearInputs();
  if (isPaused) {
    showBox(
      'Pause',
      '',
      ['Fortsæt', togglePause],
      match.drill
        ? ['Vælg en anden øvelse', backToDrillMenu]
        : match.prac
          ? ['Start forfra', () => beginMatch('ovelse')]
          : state.mode === 'karriere'
            ? null
            : ['Start forfra', () => beginMatch(state.mode)],
      penalty || match.prac || match.hum[1]
        ? null
        : ['Udskiftning (' + (5 - match.subs) + ' tilbage)', showSubstitution],
    );
  } else {
    byId('box').hidden = true;
    updateTouchButtons();
  }
}

// Udskiftning: hvem skal ud?.
function showSubstitution() {
  if (match.subs >= 5) {
    return;
  }
  const on = match.pl.filter((p) => p.t === 0).map((p) => p.who);
  byId('subH').textContent = 'Hvem skal ud?';
  byId('subL').innerHTML = '';
  match.pl
    .filter((p) => p.t === 0)
    .sort((a, b) => a.i - b.i)
    .forEach((p, i) => {
      const b = document.createElement('button');
      b.textContent = `${p.who.n}, ${positionOfSlot(p.i)}, kræfter ${Math.round(p.en * 100)} %${p.yel ? ', gult kort' : ''}`;
      b.onclick = () => {
        const l = [p.who];
        l.used = [...on, ...substitutedPlayers];
        pickSubstitute(
          0,
          (j, q) => {
            substitutedPlayers.push(p.who);
            substitutePlayer(p.who, q);
            byId('bx4').textContent = 'Udskiftning (' + (5 - match.subs) + ' tilbage)';
          },
          l,
        );
      };
      byId('subL').append(b);
    });
  byId('sub').hidden = false;
}

// Kampen er slut: vis resultatet, og giv point og mål til spillerne.
function finishMatch() {
  if (match.demo && !penalty) {
    return;
  }
  if (online) {
    return onlineMatch.slut();
  }
  const isShootout = penalty && !penalty.single;
  const score = isShootout ? penalty.k.map((q) => q.filter(Boolean).length) : match.score;
  const winner = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
  const thisMatch = penalty || match;
  const isCareer = state.mode === 'karriere';
  const isCoach = state.mode === 'coach';
  const solo = state.pl === '1' || isCoach || isCareer;
  const opponentName = kitsInPlay[1].name;
  match.rec = [];
  const title =
    winner < 0 ? 'Uafgjort' : solo ? (winner ? 'I tabte' : 'I vandt!') : kitsInPlay[winner].name + ' vandt!';
  if (winner === 0 || (!solo && winner >= 0)) {
    playCheer();
  }
  const possessionTotal = match.poss[0] + match.poss[1];
  const possessionPercent = Math.round((match.poss[0] / possessionTotal) * 100);
  const statsText = isShootout
    ? ''
    : (match.gl.length
        ? '\n' + match.gl.map((g) => `${g[2]}' ${g[1]}, ${shortTeamName(kitsInPlay[g[0]].name)}`).join('\n')
        : '') +
      `\nSkud: ${match.shots[0]} - ${match.shots[1]} (på mål ${match.on[0]} - ${match.on[1]})\nBoldbesiddelse: ${possessionPercent} % - ${100 - possessionPercent} %\nHjørnespark: ${match.corn[0]} - ${match.corn[1]}`;
  if (isCareer) {
    const ratings = {};
    for (const p of match.pl) {
      if (p.t === 0) {
        ratings[p.who.id] = clamp(6.3 + p.rt + (winner === 0 ? 0.4 : winner === 1 ? -0.3 : 0), 3, 10);
      }
    }
    const cup = careerOpponent.cup;
    const done = (r, goals, pw) => {
      state.tp += (pw != null ? pw === 0 : r[0] > r[1]) ? 3 + difficulty() : 2;
      state.rec[r[0] > r[1] ? 0 : r[0] === r[1] ? 1 : 2]++;
      finishCareerMatch(r, goals, pw, ratings);
    };
    if (isShootout) {
      const c = careerPenaltyResult;
      careerPenaltyResult = null;
      done(c.r, c.gl, winner);
      setTimeout(
        () =>
          showBox(
            title.replace('!', '') + ' på straffe',
            `${state.t[0].name} ${score[0]} - ${score[1]} ${opponentName}`,
            ['Til klubben', () => showHub('hjem')],
          ),
        900,
      );
      return;
    }
    const r = [...match.score];
    const goals = match.gl.filter((g) => g[0] === 0 && g[3]).map((g) => ({ id: g[3], as: g[4] }));
    startingEleven().forEach((p) => {
      const q = match.pl.find((x) => x.who === p);
      if (q) {
        p.fit = Math.round(p.fit - (1 - q.en) * 6);
      }
    });
    if (cup && winner < 0) {
      careerPenaltyResult = { r, gl: goals };
      setTimeout(() => {
        createMatch({ demo: true });
        showBox('Uafgjort', 'Pokalkampen skal afgøres på straffespark.', [
          'Skyd straffe',
          () => {
            byId('box').hidden = true;
            for (const i of ['live', 'radar', 'pc0', 'legend']) {
              byId(i).hidden = true;
            }
            const two = state.pl;
            state.pl = '1';
            createShootout(false, difficulty(), [
              myStartingEleven(),
              rivalSquad(careerOpponent.f, careerOpponent.st),
            ]);
            state.pl = two;
          },
        ]);
      }, 900);
      return;
    }
    done(r, goals, null);
    setTimeout(() => {
      if ((penalty || match) !== thisMatch) {
        return;
      }
      showBox(title, `${state.t[0].name} ${r[0]} - ${r[1]} ${opponentName}` + statsText, [
        'Til klubben',
        () => showHub('hjem'),
      ]);
    }, 900);
    return;
  }
  const trainingPoints = !solo ? 1 : winner === 0 ? (isShootout ? 2 : 3) + difficulty() : winner < 0 ? 2 : 1;
  state.tp += trainingPoints;
  if (solo && !isShootout) {
    state.rec[winner === 0 ? 0 : winner < 0 ? 1 : 2]++;
  }
  for (const g of match.gl) {
    if (g[0] === 0 && !isShootout) {
      const p = state.sq.find((q) => q.id === g[3]);
      if (p) {
        p.g++;
      }
    }
  }
  saveState();
  const text =
    `${state.t[0].name} ${score[0]} - ${score[1]} ${opponentName}` +
    statsText +
    `\n\nDu fik ${trainingPoints} træningspoint.`;
  setTimeout(() => {
    if ((penalty || match) !== thisMatch) {
      return;
    }
    winner < 0 && !isShootout
      ? showBox(
          title,
          text,
          [
            'Afgør på straffe',
            () => {
              const m = state.mode;
              beginMatch('pen');
              state.mode = m;
              saveState();
            },
          ],
          ['Træn holdet', () => openSquad()],
        )
      : showBox(title, text, ['Spil igen', () => beginMatch(state.mode)], ['Træn holdet', () => openSquad()]);
  }, 900);
}

let careerPenaltyResult = null;
