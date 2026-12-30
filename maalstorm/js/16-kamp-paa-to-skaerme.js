/*
  Kamp på hver sin skærm. Værten kører kampen, og gæsten sender styring og viser billedet.

  Beskederne mellem skærmene (feltet k) må ikke ændres, for så kan nye og gamle udgaver ikke tale sammen:
    hold = gæstens hold, start = kampen begynder, i = gæstens styring, s = et billede af kampen i tal,
    sk = skud på straffe, dv = målmandens kast, pa = pause, sp = spring reprisen over, slut = resultat,
    igen = spil igen.
*/

// Målstorm på hver sin skærm: værten kører kampen, og den anden skærm sender styring og viser billedet
// Den kamp, der spilles over nettet. Ellers null.
var online = null;
const myTeam = () => (online ? online.me : 0);
const isMyShot = () => isShooterHuman() && (!online || penalty.turn === online.me);
const isMyKeeper = () => isKeeperHuman() && (!online || penalty.turn !== online.me);

// Kamp på hver sin skærm.
const onlineMatch = (() => {
  const room = lavNet({ praefiks: 'maalstorm-v1-', max: 2 });
  const VIEW_DELAY = 80;
  let redrawRoom = null;
  let choices = { hold: 'own', lige: false };
  let guestTeam = null;
  let sendTime = 0;
  let inputTime = 0;
  let lastInput = '';
  let queuedActions = [];
  let snaps = [];
  let clockOffset = null;
  let lastPenaltyTurn = null;
  const safeNumber = (v, a, b, d) => (Number.isFinite(+v) ? clamp(+v, a, b) : d);
  const safeHex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);
  const safeText = (v, n) =>
    String(v ?? '')
      .replace(/[<>&]/g, '')
      .slice(0, n);
  // Alt, der kommer fra den anden skærm, bliver renset, før det bruges.
  const cleanPlayer = (p) => ({
    id: 0,
    n: safeText(p?.n, 12) || 'Spiller',
    no: safeNumber(p?.no, 1, 99, 9) | 0,
    ty: safeText(p?.ty, 12),
    a: Array.from({ length: 6 }, (_, i) => safeNumber(p?.a?.[i], 10, 99, 50) | 0),
    skin: safeNumber(p?.skin, 0, 4, 0) | 0,
    hs: safeNumber(p?.hs, 0, 5, 0) | 0,
    hc: safeNumber(p?.hc, 0, 7, 0) | 0,
    boot: safeNumber(p?.boot, 0, 5, 0) | 0,
    h: safeNumber(p?.h, 0.85, 1.15, 1),
    fit: safeNumber(p?.fit, 20, 100, 100),
    inj: 0,
    age: 20,
    pot: 90,
    cap: 600,
    g: 0,
    own: true,
    ...(Array.isArray(p?.sp) ? { sp: p.sp.slice(0, 6).map((s) => safeText(s, 24)) } : {}),
  });
  const cleanTeam = (t) => ({
    name: safeText(t?.name, 18) || 'Hold',
    a: safeHex(t?.a, '#1b4fd8'),
    b: safeHex(t?.b, '#ffffff'),
    p: safeNumber(t?.p, 0, 3, 0) | 0,
  });
  const cleanTactic = (t) => ({
    f: FORMATIONS[t?.f] ? t.f : '4-3-3',
    f2: FORMATIONS[t?.f2] ? t.f2 : '4-4-2',
    s: ['-1', '0', '1'].includes(t?.s) ? t.s : '0',
    p: t?.p === '1' ? '1' : '0',
    w: ['0', '1', '2'].includes(t?.w) ? t.w : '1',
    d: ['0', '1', '2'].includes(t?.d) ? t.d : '1',
    ro: Object.fromEntries(
      Object.entries(t?.ro || {})
        .slice(0, 11)
        .filter(([k, v]) => +k > 0 && +k < 11 && v >= 0 && v < 4)
        .map(([k, v]) => [k, v | 0]),
    ),
  });
  const savedCareers = () =>
    state.slots.map((c, i) => ({ c, i })).filter((q) => q.c && q.c.x && q.c.sq && q.c.sq.length >= 11);
  // Det hold, denne spiller har valgt at bruge.
  function myTeamData() {
    const k = choices.hold.startsWith('k') && savedCareers().find((q) => 'k' + q.i === choices.hold);
    const T = k ? k.c.x.t : state.who === 'own' ? state.t[0] : state.ownX.t;
    const sq = k ? k.c.sq : state.own;
    const tac = k ? k.c.x.tac : state.who === 'own' ? state.tac : state.ownX.tac;
    return JSON.parse(
      JSON.stringify({ t: cleanTeam(T), tac: cleanTactic(tac), sq: sq.slice(0, 11).map(cleanPlayer) }),
    );
  }
  // Gør holdet lige så stærkt som et gennemsnitshold.
  const evenOut = (sq) => {
    const m = sq.reduce((a, p) => a + naturalStrength(p), 0) / 11;
    const f = 72 / Math.max(20, m);
    return sq.map((p) => ({ ...p, a: p.a.map((v) => clamp(Math.round(v * f), 12, 99)) }));
  };
  // Lobbyen
  function openLobby() {
    byId('onl').hidden = false;
    if (!redrawRoom) {
      redrawRoom = rumFelt(byId('onlR'), room);
    }
    drawLobby();
  }
  // Viser lobbyen.
  function drawLobby() {
    if (!redrawRoom) {
      return;
    }
    redrawRoom();
    const K = savedCareers();
    const k = room.st === 'klar';
    const hs2 = [
      ['own', (state.ownX || { t: state.t[0] }).t.name],
      ...K.map((q) => ['k' + q.i, q.c.x.t.name + ' (karriere)']),
    ];
    if (!hs2.some((h) => h[0] === choices.hold)) {
      choices.hold = 'own';
    }
    byId('onlH').innerHTML = hs2
      .map(([v, t]) => `<option value="${v}"${v === choices.hold ? ' selected' : ''}></option>`)
      .join('');
    [...byId('onlH').options].forEach((o, i) => (o.textContent = hs2[i][1]));
    byId('onlV').hidden = !k || !room.vaert;
    byId('onlS').hidden = !k || !room.vaert;
    byId('onlS').disabled = !room.folk.size;
    byId('onlG').hidden = !(k && !room.vaert);
    byId('onlG').textContent =
      'Vent på, at ' + ([...room.folk.values()][0] || 'den anden') + ' starter kampen.';
    byId('onlL').checked = choices.lige;
    for (const b of byId('onlM').children) {
      b.setAttribute('aria-pressed', b.dataset.m === (state.mode === 'pen' ? 'pen' : 'kamp'));
    }
  }
  byId('onlH').onchange = (e) => {
    choices.hold = e.target.value;
    sendMyTeam();
  };
  byId('onlL').onchange = (e) => (choices.lige = e.target.checked);
  byId('onlM').onclick = (e) => {
    const b = e.target.closest('button');
    if (b) {
      state.mode = b.dataset.m;
      drawLobby();
    }
  };
  byId('onlS').onclick = () => startAsHost(state.mode === 'pen' ? 'pen' : 'kamp');
  byId('onlX').onclick = () => {
    byId('onl').hidden = true;
    room.forlad();
    guestTeam = null;
    syncMenu();
  };
  const sendMyTeam = () => {
    if (room.st === 'klar' && !room.vaert) {
      room.send({ k: 'hold', h: myTeamData() });
    }
  };
  room.paa.skift = () => {
    drawLobby();
    if (online && room.st === 'venter') {
      showTip(room.tekst);
    }
    if (online && room.st === 'klar') {
      showTip('');
    }
  };
  room.paa.inde = sendMyTeam;
  room.paa.ud = (id, n) => {
    guestTeam = null;
    if (online) {
      abortMatch((n || 'Den anden') + ' har forladt kampen.');
    }
  };
  room.paa.lukket = () => {
    if (online) {
      abortMatch('Forbindelsen til den anden skærm er væk.');
    }
  };
  // Afbryder kampen, hvis den anden forsvinder.
  function abortMatch(t) {
    online.væk = true;
    isPaused = true;
    showBox('Kampen er afbrudt', t, ['Til menuen', () => showMenu()]);
  }
  room.paa.besked = (f, d) => {
    if (!d || typeof d !== 'object') {
      return;
    }
    if (room.vaert) {
      if (d.k === 'hold') {
        guestTeam = {
          t: cleanTeam(d.h?.t),
          tac: cleanTactic(d.h?.tac),
          sq: Array.from({ length: 11 }, (_, i) => cleanPlayer(d.h?.sq?.[i])),
        };
        return;
      }
      if (d.k === 'igen') {
        startAsHost(d.m === 'pen' ? 'pen' : 'kamp');
        return;
      }
      if (!online) {
        return;
      }
      if (d.k === 'i' && match) {
        const I = inputs[1];
        I.x = safeNumber(d.x, -1, 1, 0);
        I.y = safeNumber(d.y, -1, 1, 0);
        I.run = !!d.r;
        I.hold = ['shot', 'curl'].includes(d.h) ? d.h : '';
        I.m = d.m
          ? {
              x: safeNumber(d.m[0], -200, PITCH_LENGTH + 200, 0),
              y: safeNumber(d.m[1], -200, PITCH_WIDTH + 200, 0),
            }
          : null;
        for (const e of Array.isArray(d.e) ? d.e : []) {
          if (['pass', 'thr', 'lob', 'skill', 'smart'].includes(e)) {
            I[e] = true;
          } else if (e === 'shot' || e === 'curl') {
            I.shot = e;
          }
        }
      } else if (d.k === 'pa') {
        setPause(!!d.v, d.v);
      } else if (d.k === 'sp') {
        if (match) {
          match.skip = true;
        }
      } else if (d.k === 'sk' && penalty && penalty.ph === 'aim' && penalty.turn === 1) {
        penalty.au = safeNumber(d.u, -1.15, 1.15, 0);
        penalty.av = safeNumber(d.v, 0.03, 1.15, 0.4);
        if (Math.abs(d.r - penalty.ring) < 1.2) {
          penalty.ring = +d.r;
        }
        shootPenalty(true);
      } else if (d.k === 'dv' && penalty && penalty.turn === 0) {
        divePenalty(safeNumber(d.u, -1, 1, 0), safeNumber(d.v, 0.15, 0.95, 0.4), true);
      }
      return;
    }
    if (d.k === 'start') {
      return startAsGuest(d);
    }
    if (!online) {
      return;
    }
    if (d.k === 's') {
      snaps.push(d);
      if (snaps.length > 12) {
        snaps.shift();
      }
      const e = performance.now() - d.T;
      clockOffset = clockOffset == null ? e : Math.min(clockOffset + 0.25, e);
    } else if (d.k === 'slut') {
      showResult(d);
    } else if (d.k === 'pa') {
      setPause(!!d.v, d.v);
    }
  };
  // Start
  function prepareScreen() {
    for (const i of [
      'menu',
      'squad',
      'box',
      'pens',
      'keys',
      'hub',
      'sub',
      'onl',
      'live',
      'dr',
      'rep',
      'legend',
    ]) {
      byId(i).hidden = true;
    }
    byId('score').style.display = '';
    byId('hud').hidden = false;
    lastHudText = '';
    lastLegendKey = '';
    lastSetPiece = '';
    showTip('');
    startAudio();
    clearInputs();
    isPaused = false;
    matchSpeed = 1;
    penalty = null;
    Object.assign(inputs[1], {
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
    });
  }

  function showMatchScreen() {
    [0, 1].forEach((t) => {
      byId('n' + t).textContent = shortTeamName(state.t[t].name);
      byId('c' + t).style.background = kitsInPlay[t].a;
    });
    byId('legend').hidden = !!penalty || touchEnabled;
    byId('radar').hidden = !!penalty || (touchEnabled && viewWidth < 900);
    byId('radar').style.bottom = '12px';
    updateTouchButtons();
    if (!penalty) {
      showTip(
        'Du spiller for ' +
          state.t[online.me].name +
          '. I skyder mod ' +
          (online.me ? 'venstre' : 'højre') +
          '.',
      );
      const n = online;
      setTimeout(() => {
        if (online === n && !penalty && !n.væk) {
          showTip('');
        }
      }, 6000);
    }
    playWhistle();
  }

  function setOnline(o) {
    if (!online) {
      switchSquad('own');
      saveState();
      o.gem = state.t;
      o.stop = saveState;
    } else {
      o.gem = online.gem;
    }
    online = o;
  }
  // Værten starter kampen og sender holdene til gæsten.
  function startAsHost(mode) {
    if (!guestTeam || !room.folk.size || !room.vaert) {
      return;
    }
    const a = myTeamData();
    const b = guestTeam;
    const sq = choices.lige ? [evenOut(a.sq), evenOut(b.sq)] : [a.sq, b.sq];
    const lg = safeNumber(state.len, 1, 20, 4);
    const o = {
      k: 'start',
      mode,
      t: [a.t, b.t],
      sq,
      len: lg * 60,
      easy: state.help === '3',
      help: Math.min(2, +state.help),
      real: state.feel === '1',
      wx: chosenWeather(),
    };
    setOnline({ me: 0, g: false, mode, sq, rør: 0 });
    state.t = o.t;
    prepareScreen();
    chooseKits();
    setWeather(o.wx);
    recolorStadium();
    if (mode === 'pen') {
      createMatch({ demo: true });
      createShootout(true, 1, sq);
    } else {
      createMatch({
        sq,
        hum: [true, true],
        k: [1, 1],
        ez: 0.75,
        help: o.help,
        easy: o.easy,
        kb: true,
        ts: (o.real ? 0.86 : 1) * (o.easy ? 0.92 : 1),
        offs: o.real,
        cards: true,
        len: o.len,
        tac: [a.tac, b.tac],
      });
    }
    online.o = o;
    room.send(o);
    sendTime = 0;
    showMatchScreen();
  }
  // Gæsten gør klar til at vise værtens kamp.
  function startAsGuest(d) {
    const sq = [0, 1].map((t) => Array.from({ length: 11 }, (_, i) => cleanPlayer(d.sq?.[t]?.[i])));
    const mode = d.mode === 'pen' ? 'pen' : 'kamp';
    setOnline({ me: 1, g: true, mode, sq });
    state.t = [cleanTeam(d.t?.[0]), cleanTeam(d.t?.[1])];
    snaps = [];
    clockOffset = null;
    lastPenaltyTurn = null;
    queuedActions = [];
    lastInput = '';
    prepareScreen();
    chooseKits();
    setWeather(['sol', 'aften', 'regn', 'sne'].includes(d.wx) ? d.wx : 'sol');
    recolorStadium();
    createMatch({
      sq,
      demo: mode === 'pen',
      hum: [true, true],
      help: safeNumber(d.help, 0, 2, 2),
      easy: !!d.easy,
      kb: true,
      cards: true,
      len: safeNumber(d.len, 60, 1200, 240),
      tac: [cleanTactic(), cleanTactic()],
    });
    if (mode === 'pen') {
      createShootout(true, 1, sq);
    }
    showMatchScreen();
  }
  // Værten sender
  const round1 = (v) => Math.round(v * 10) / 10;
  const playerIndex = (p) => (p ? p.t * 11 + p.i : -1);
  const round2 = (v) => Math.round(v * 100) / 100;
  // Et billede af kampen i tal, som værten sender 25 gange i sekundet.
  function takeSnapshot() {
    const b = match.ball;
    const o = { k: 's', T: Math.round(performance.now()) };
    if (penalty) {
      o.P = [
        penalty.turn,
        penalty.ph,
        round2(penalty.t),
        round2(penalty.ring),
        round2(penalty.u),
        round2(penalty.v),
        round2(penalty.ku),
        round2(penalty.kv),
        penalty.dv ? round2(penalty.dv.t) : null,
        penalty.res,
        penalty.k,
        round2(penalty.T || 1),
        penalty.sv ? 1 : 0,
        penalty.out ? 1 : 0,
        penalty.single ? 1 : 0,
        online.sq[penalty.turn].indexOf(penalty.sh),
        online.sq[1 - penalty.turn].indexOf(penalty.gk),
        round2(penalty.au),
        round2(penalty.av),
      ];
    }
    if (!match.demo) {
      const a = [];
      for (const p of match.pl) {
        a.push(
          playerIndex(p),
          round1(p.x),
          round1(p.y),
          round2(p.dx),
          round2(p.dy),
          Math.round(p.vx),
          Math.round(p.vy),
          round2(p.run),
          round2(p.kt),
          round2(p.lun),
          round2(p.sk),
          round2(p.thr),
          round2(p.st),
          Math.round(p.spd || 0),
        );
      }
      Object.assign(o, {
        p: a,
        b: [
          round1(b.x),
          round1(b.y),
          round1(b.z),
          Math.round(b.vx),
          Math.round(b.vy),
          Math.round(b.vz),
          playerIndex(b.own),
        ],
        a: [playerIndex(match.act[0]), playerIndex(match.act[1])],
        g: playerIndex(match.tgt[1]),
        ph: match.phase,
        sc: match.score,
        ms: match.msg,
        sb: match.sub,
        t: round2(match.t),
        gt: match.gt,
        sr: playerIndex(match.scorer),
        st: match.set ? [playerIndex(match.set.p), match.set.kind] : 0,
        rp: match.rp ? [round1(match.rp.i), match.rp.f.length] : 0,
        ch: [round2(inputs[0].ch), round2(inputs[1].ch)],
      });
    }
    return o;
  }
  // Gæsten sender sin styring, når den ændrer sig.
  function sendInput(dt) {
    inputTime += dt;
    const i = inputs[0];
    for (const e of ['pass', 'thr', 'lob', 'skill', 'smart']) {
      if (i[e]) {
        queuedActions.push(e);
        i[e] = false;
      }
    }
    if (i.shot) {
      queuedActions.push(i.shot);
      i.shot = '';
    }
    const o = {
      k: 'i',
      x: round2(i.x),
      y: round2(i.y),
      r: i.run ? 1 : 0,
      h: i.hold,
      m: i.m ? [Math.round(i.m.x), Math.round(i.m.y)] : 0,
    };
    const s = JSON.stringify(o);
    if (queuedActions.length || (s !== lastInput && inputTime > 0.033) || inputTime > 0.5) {
      inputTime = 0;
      lastInput = s;
      room.send({ ...o, e: queuedActions });
      queuedActions = [];
    }
  }
  // Gæsten viser værtens tal og glider blødt fra det ene til det næste.
  function showSnapshot(dt) {
    if (!snaps.length || clockOffset == null) {
      return;
    }
    const T = performance.now() - clockOffset - VIEW_DELAY;
    let i = snaps.length - 1;
    while (i > 0 && snaps[i].T > T) {
      i--;
    }
    const a = snaps[i];
    const b = snaps[i + 1] || a;
    const u = b === a ? 0 : clamp((T - a.T) / (b.T - a.T || 1), 0, 1);
    if (i > 1) {
      snaps.splice(0, i - 1);
    }
    if (a.p && !match.demo) {
      const F = new Map(match.pl.map((p) => [playerIndex(p), p]));
      const be = new Map();
      for (let j = 0; j < b.p.length; j += 14) {
        be.set(b.p[j], j);
      }
      const med = new Set();
      const ph0 = match.phase;
      const s0 = match.score[0] + match.score[1];
      for (let j = 0; j < a.p.length; j += 14) {
        const q = a.p;
        const p = F.get(q[j]);
        if (!p) {
          continue;
        }
        med.add(p);
        const k = be.get(q[j]);
        const e = k === undefined ? q : b.p;
        const z = k === undefined ? j : k;
        const hop = distance(e[z + 1] - q[j + 1], e[z + 2] - q[j + 2]) > 90;
        const l = (n) => (hop ? q[j + n] : q[j + n] + (e[z + n] - q[j + n]) * u);
        p.x = l(1);
        p.y = l(2);
        p.dx = l(3);
        p.dy = l(4);
        p.vx = q[j + 5];
        p.vy = q[j + 6];
        p.run = l(7);
        if (q[j + 8] > p.kt + 0.15 && a.ph !== 'rep') {
          playKickSound();
        }
        p.kt = q[j + 8];
        p.lun = q[j + 9];
        p.sk = q[j + 10];
        p.thr = q[j + 11];
        p.st = q[j + 12];
        p.spd = q[j + 13];
      }
      if (med.size && med.size < match.pl.length) {
        match.pl = match.pl.filter((p) => med.has(p));
      }
      const c = match.ball;
      const x = a.b;
      const y = b.b;
      const hop = distance(x[0] - y[0], x[1] - y[1]) > 140;
      const l = (n) => (hop ? x[n] : x[n] + (y[n] - x[n]) * u);
      const w = (n) => F.get(n) || null;
      c.x = l(0);
      c.y = l(1);
      c.z = l(2);
      c.vx = x[3];
      c.vy = x[4];
      c.vz = x[5];
      c.own = w(x[6]);
      match.act = [w(a.a[0]), w(a.a[1])];
      match.tgt = [null, w(a.g)];
      match.score = a.sc;
      match.msg = String(a.ms);
      match.sub = String(a.sb);
      match.t = a.t;
      match.gt = a.gt;
      match.scorer = w(a.sr);
      match.set = a.st ? { p: w(a.st[0]), kind: a.st[1], t: 0 } : null;
      if (match.set && !match.set.p) {
        match.set = null;
      }
      match.rp = a.rp ? { i: a.rp[0], f: { length: a.rp[1] } } : null;
      match.phase = a.ph;
      inputs[0].ch = a.ch[0];
      inputs[1].ch = a.ch[1];
      if (match.phase !== ph0 && ['stop', 'goal', 'half', 'pen', 'end'].includes(match.phase)) {
        playWhistle();
      }
      if (match.score[0] + match.score[1] > s0) {
        playCheer();
      }
    }
    if (a.P) {
      const q = a.P;
      const ny = !penalty;
      if (ny) {
        penalty = {
          single: !!q[14],
          two: true,
          lv: 1,
          sq: online.sq,
          k: [[], []],
          turn: q[0],
          ph: 'aim',
          t: 0,
          ring: 0,
          au: 0,
          av: 0.45,
          dv: null,
          res: '',
          u: 0,
          v: 0.3,
          ku: 0,
          kv: 0.36,
        };
      }
      if (ny) {
        byId('touch').hidden = true;
        if (penalty.single) {
          byId('pens').hidden = true;
        } else {
          byId('pens').hidden = false;
        }
      }
      const nr = q[0] + '|' + q[10].flat().length;
      penalty.single = !!q[14];
      penalty.sh = online.sq[q[0]][q[15]] || online.sq[q[0]][10];
      penalty.gk = online.sq[1 - q[0]][q[16]] || online.sq[1 - q[0]][0];
      if (lastPenaltyTurn !== nr && (ny || q[1] === 'aim')) {
        lastPenaltyTurn = nr;
        penalty.turn = q[0];
        penalty.k = q[10];
        const { sh, gk } = penalty;
        startPenaltyTurn();
        penalty.sh = sh;
        penalty.gk = gk;
      }
      const ph0 = penalty.ph;
      penalty.turn = q[0];
      penalty.k = q[10];
      if (penalty.ph !== q[1] || Math.abs(penalty.t - q[2]) > 0.12) {
        penalty.t = q[2];
      } else {
        penalty.t += dt;
      }
      penalty.ph = q[1];
      if (Math.abs(penalty.ring - q[3]) > 0.12) {
        penalty.ring = q[3];
      } else {
        penalty.ring += dt;
      }
      penalty.u = q[4];
      penalty.v = q[5];
      penalty.ku = q[6];
      penalty.kv = q[7];
      penalty.dv = q[8] == null ? null : { t: q[8] };
      penalty.res = String(q[9]);
      penalty.T = q[11];
      penalty.sv = !!q[12];
      penalty.out = !!q[13];
      if (penalty.ph === 'aim') {
        if (isMyShot()) {
          penalty.au = clamp(
            penalty.au + (penaltyKey('ArrowRight') - penaltyKey('ArrowLeft')) * dt * 1.5,
            -1.15,
            1.15,
          );
          penalty.av = clamp(
            penalty.av + (penaltyKey('ArrowUp') - penaltyKey('ArrowDown')) * dt * 1.4,
            0.03,
            1.15,
          );
        } else {
          penalty.au = q[17];
          penalty.av = q[18];
        }
      }
      if (penalty.ph !== ph0) {
        if (penalty.ph === 'fly') {
          playKickSound();
        }
        if (penalty.ph === 'done') {
          if (penalty.res === 'MÅL!') {
            playCheer();
          } else {
            playTone(200, 0.4, 0.1, 'triangle', 90);
          }
        }
      }
    } else if (penalty && online.mode !== 'pen') {
      penalty = null;
      lastPenaltyTurn = null;
      showTip('');
      byId('pens').hidden = true;
      updateTouchButtons();
    }
  }
  // Kaldes for hvert billede
  // Kaldes for hvert billede.
  function frame(dt) {
    if (online.væk) {
      return;
    }
    if (online.g) {
      if (match && !match.demo && !penalty && !isPaused) {
        readInputs();
      }
      sendInput(dt);
      showSnapshot(dt);
      return;
    }
    sendTime += dt;
    if (sendTime >= 0.04) {
      sendTime = Math.min(sendTime - 0.04, 0.04);
      room.send(takeSnapshot(), { let: true });
    }
  }
  // Pause og slut
  // Pause gælder på begge skærme.
  function setPause(v, hvem) {
    if (!online || online.slut || online.væk) {
      return;
    }
    isPaused = v;
    clearInputs();
    if (room.vaert) {
      room.send({ k: 'pa', v: v ? String(hvem === true ? room.navn : hvem) : 0 });
    }
    if (v) {
      const n = typeof hvem === 'string' ? navnRen(hvem) : room.navn;
      showBox('Pause', n + ' har sat kampen på pause.', ['Fortsæt', () => pause()]);
    } else {
      byId('box').hidden = true;
      updateTouchButtons();
    }
  }

  function pause() {
    if (!online || online.slut || online.væk) {
      return;
    }
    const v = !isPaused;
    if (room.vaert) {
      setPause(v, room.navn);
    } else {
      room.send({ k: 'pa', v: v ? room.navn : 0 });
      setPause(v, room.navn);
    }
  }

  function finishOnline() {
    const pen = penalty && !penalty.single;
    const d = {
      k: 'slut',
      pen: pen ? 1 : 0,
      s: pen ? penalty.k.map((q) => q.filter(Boolean).length) : [...match.score],
      gl: match.gl.map((g) => [g[0], g[1], g[2]]),
      sh: match.shots,
      on: match.on,
      po: match.poss.map(Math.round),
      co: match.corn,
    };
    room.send(takeSnapshot());
    room.send(d);
    showResult(d);
  }
  // Viser resultatet på begge skærme.
  function showResult(d) {
    if (!online || online.slut) {
      return;
    }
    online.slut = true;
    const s = d.s;
    const w = s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1;
    const iWon = w === online.me;
    const n = online;
    const tp = w < 0 ? 2 : iWon ? 3 : 1;
    state.tp += tp;
    if (iWon) {
      playCheer();
    }
    const po = d.po[0] + d.po[1] || 1;
    const pc = Math.round((d.po[0] / po) * 100);
    const st = d.pen
      ? ''
      : (d.gl.length
          ? '\n' +
            d.gl
              .map((g) => `${g[2] | 0}' ${safeText(g[1], 14)}, ${shortTeamName(state.t[g[0] ? 1 : 0].name)}`)
              .join('\n')
          : '') +
        `\nSkud: ${d.sh[0] | 0} - ${d.sh[1] | 0} (på mål ${d.on[0] | 0} - ${d.on[1] | 0})\nBoldbesiddelse: ${pc} % - ${100 - pc} %\nHjørnespark: ${d.co[0] | 0} - ${d.co[1] | 0}`;
    const playAgain = (m) => () => {
      if (room.vaert) {
        startAsHost(m);
      } else {
        room.send({ k: 'igen', m });
        showTip('Venter på den anden skærm …');
      }
    };
    setTimeout(() => {
      if (online !== n || n.væk) {
        return;
      }
      showBox(
        w < 0 ? 'Uafgjort' : iWon ? 'Du vandt!' : 'Du tabte',
        `${state.t[0].name} ${s[0] | 0} - ${s[1] | 0} ${state.t[1].name}${st}\n\nDu fik ${tp} træningspoint.`,
        ['Spil igen', playAgain(online.mode)],
        w < 0 && !d.pen ? ['Afgør på straffe', playAgain('pen')] : null,
      );
    }, 900);
  }

  function leaveOnline() {
    if (!online) {
      return;
    }
    const g = online.gem;
    online = null;
    state.t = g;
    state.pl = '3';
    room.forlad();
    guestTeam = null;
    saveState();
  }
  const penTip = () =>
    penalty.turn === online.me
      ? penalty.sh.n +
        ' skyder: peg i målet, og tryk, når ringen er lille.' +
        (touchEnabled ? '' : ' Tasten ' + state.keys.solo.shot.t + ' skyder også.')
      : 'Du er målmand: tryk, hvor du vil kaste dig, når bolden er på vej.' +
        (touchEnabled ? '' : ' Eller brug retningstasterne.');
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && online && !isPaused && !online.slut) {
      pause();
    }
  });
  return {
    N: room,
    aabn: openLobby,
    frame,
    pause,
    slut: finishOnline,
    hjem: leaveOnline,
    penTip,
    skip() {
      if (online && online.g) {
        room.send({ k: 'sp' });
      } else {
        match.skip = true;
      }
    },
    skyd() {
      room.send({ k: 'sk', u: penalty.au, v: penalty.av, r: penalty.ring });
    },
    dyk(u, v) {
      room.send({ k: 'dv', u, v });
    },
  };
})();
