/*
  Karrierens gang: ny karriere, sæson, dage, taktik, kampe og sæsonslut.
*/

// Starter en ny karriere med tom trup.
function createCareer() {
  const pool = [...RIVALS].filter((r) => r[0] !== state.t[0].name).sort(() => random() - 0.5);
  state.car = career = {
    v: 2,
    season: 1,
    div: 3,
    day: -21,
    money: 9,
    trust: 60,
    inbox: [],
    teams: [],
    cal: [],
    pool: [],
    cup: true,
    sc: {},
    hist: [],
    kids: [],
    shop: [],
    plan: ['Fysik', 'Taktik', 'Boldspil', 'Angreb', 'Forsvar', null, 'Hvile'],
    fam: {},
    fac: { tr: 1, yo: 1, st: 1 },
    staff: { as: 1, sc: 1, fy: 1 },
    sco: null,
    info: 30,
    led: [],
    used: pool.slice(0, 7).map((r) => r[0]),
    sq: [],
  };
  state.who = 'car';
  state.sq = [];
  fillEmptySlots();
  startSeason();
  career.inbox = [];
  addMail(
    'Bestyrelsens mål',
    'Vi vil slutte i top 4 i ' +
      DIVISIONS[3] +
      '. Hold lønnen nede, og brug ikke alle pengene den første dag.',
  );
  if (state.own && state.own.some((p) => p.own)) {
    addMail(
      'Tag én af dine egne spillere med',
      'Vil du have en af de spillere, du selv har lavet, med som klubbens første spiller? ' +
        'Han er gratis.',
      [...state.own]
        .filter((p) => p.own)
        .slice(0, 8)
        .map((p) => [p.n, 'own:' + p.id])
        .concat([['Nej tak', 'okm']]),
    );
  }
  addMail(
    'Velkommen til ' + state.t[0].name,
    'Klubben har ingen spillere. Du skal selv samme hele truppen før den første kamp den ' +
      formatDate(5) +
      '. Du har ' +
      formatMoney(career.money) +
      (' at købe for.\n\nSådan får du et hold: ' +
        'Køb spillere, lej dem for en lille ugentlig pris, eller hent spillere uden klub gratis under Rekruttering. ' +
        'Du skal bruge mindst 11, og helst 16. ' +
        'Tomme pladser bliver fyldt med svage ungdomsspillere.'),
  );
  selectedMail = 0;
  career.halt = false;
  saveState();
}

// Laver hold, kampprogram, pokal og nye talenter til en sæson.
function startSeason() {
  const [a, b] = DIVISION_STRENGTH[career.div];
  career.teams = [
    { n: state.t[0].name, me: true },
    ...career.used.map((n, i) => ({
      n,
      f: +(a + (b - a) * (i / 6) + (random() - 0.5) * 0.04).toFixed(3),
      st: [0, 1, 2].map(() => randomItem(FIRST_NAMES)[0] + '. ' + randomItem(LAST_NAMES)),
      fo: randomItem(Object.keys(FORMATIONS)),
      sy: String(randomInt(-1, 1)),
    })),
  ].map((t) => ({ ...t, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, fr: '' }));
  const order = [...Array(8).keys()];
  const rounds = [];
  for (let r = 0; r < 7; r++) {
    const m = [];
    for (let i = 0; i < 4; i++) {
      const x = order[i];
      const y = order[7 - i];
      m.push(r % 2 ? [x, y] : [y, x]);
    }
    rounds.push(m);
    order.splice(1, 0, order.pop());
  }
  career.cal = [];
  [...rounds, ...rounds.map((m) => m.map(([x, y]) => [y, x]))].forEach((m, i) =>
    career.cal.push({ d: 5 + i * 7, k: 'L', r: i + 1, m }),
  );
  ['1. runde', 'Kvartfinale', 'Semifinale', 'Finale'].forEach((nm, i) => {
    const r = randomItem(RIVALS.filter((r) => r[0] !== state.t[0].name));
    const t = career.teams.find((t) => t.n === r[0]);
    career.cal.push({
      d: 16 + i * 21,
      k: 'C',
      nm,
      o: r[0],
      f: +(0.72 + i * 0.1 + random() * 0.1).toFixed(3),
      st: (t && t.st) || [0, 1, 2].map(() => randomItem(FIRST_NAMES)[0] + '. ' + randomItem(LAST_NAMES)),
      fo: randomItem(Object.keys(FORMATIONS)),
      sy: '0',
    });
  });
  career.cal.sort((x, y) => x.d - y.d);
  career.wk = 0;
  career.cup = true;
  career.sc = {};
  career.pool = [];
  fillMarket(84);
  career.kids = [0, 1, 2].map(() => {
    const p = generatePlayer(
      randomItem(FILL_TYPES),
      0.5 + career.fac.yo * 0.05 + random() * 0.14,
      randomInt(16, 17),
    );
    p.pot = clamp(randomInt(62, 84) + career.fac.yo * 4, 50, 97);
    p.wage = 0.003;
    p.con = 3;
    return p;
  });
}

const currentFixture = () => career.cal[career.wk];

// Næste modstander.
function nextOpponent() {
  const fixture = currentFixture();
  if (!fixture) {
    return null;
  }
  if (fixture.k === 'C') {
    return {
      n: fixture.o,
      f: fixture.f,
      st: fixture.st,
      fo: fixture.fo,
      sy: fixture.sy,
      cup: fixture.nm,
      home: fixture.d % 2 === 0,
      d: fixture.d,
    };
  }
  const pairing = fixture.m.find((pairing) => pairing.includes(0));
  const isHome = pairing[0] === 0;
  return { ...career.teams[isHome ? pairing[1] : pairing[0]], home: isHome, d: fixture.d };
}

const rivalColors = (n) => RIVALS.find((r) => r[0] === n) || RIVALS[0];

const leagueTable = () =>
  [...career.teams].sort((a, b) => b.p - a.p || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf);
const myLeaguePosition = () => leagueTable().findIndex((t) => t.me) + 1;

// Taktisk effektivitet: forståelse, evner, tro på taktikken og viden om modstanderen
const TACTIC_KEYS = ['f', 'f2', 's', 'p', 'w', 'd'];

// Hvor godt holdet kan udføre taktikken, i procent.
function tacticEffect() {
  const tactic = state.tac;
  const understanding = TACTIC_KEYS.reduce((s, k) => s + (career.fam[k + tactic[k]] ?? 15), 0) / 6;
  const roleSkill = startingEleven().reduce((s, p, i) => s + roleFit(p, roleOfSlot(i)), 0) / 11;
  const needed = DIVISION_STRENGTH[career.div][1] * 78;
  const ability = clamp((roleSkill / needed) * 92, 10, 100);
  const belief = startingEleven().reduce((s, p) => s + (p.mor ?? 50), 0) / 11;
  const knowledge = career.info;
  return {
    u: Math.round(understanding),
    a: Math.round(ability),
    b: Math.round(belief),
    n: Math.round(knowledge),
    t: Math.round(understanding * 0.35 + ability * 0.3 + belief * 0.25 + knowledge * 0.1),
  };
}

const myTeamFactor = () => (averageStrength() / 72) * (0.9 + (0.17 * tacticEffect().t) / 100);

// Holdet lærer den taktik, det bruger, og glemmer langsomt de andre.
function learnTactic(x) {
  for (const k of TACTIC_KEYS) {
    const q = k + state.tac[k];
    career.fam[q] = clamp((career.fam[q] ?? 15) + x, 0, 100);
  }
  for (const q in career.fam) {
    if (!TACTIC_KEYS.some((k) => k + state.tac[k] === q)) {
      career.fam[q] = Math.max(0, career.fam[q] - 0.4);
    }
  }
}

// Løn, leje og stab pr. uge.
const weeklyExpenses = () =>
  realPlayers().reduce((s, p) => s + (p.loan ? p.loan.fee + p.wage * 0.5 : p.wage), 0) +
  (career.staff.as + career.staff.sc + career.staff.fy) * 0.008;

const weeklyIncome = () => [0, 1.5, 0.8, 0.36][career.div] + career.fac.st * 0.04;

// Lægger penge til eller trækker dem fra kontoen og skriver det i regnskabet.
const bookMoney = (t, v) => {
  career.money = +(career.money + v).toFixed(4);
  career.led.unshift([career.day, t, v]);
  career.led.length = Math.min(career.led.length, 30);
};

// Banken: hvor meget klubben må skylde i hver liga, og hvor store lån man kan vælge (mio. kr.).
const MAX_DEBT = [0, 21, 10.5, 5.25];
const LOAN_SIZES = [1, 2, 5, 10, 20];
const LOAN_FEE = 0.05;
const LOAN_WEEKS = 20;

const bankDebt = () => career.bank?.debt || 0;

const weeklyRepayment = () => Math.min(bankDebt(), career.bank?.rate || 0);

// Det, man skal betale tilbage, når man låner v.
const loanWithFee = (v) => +(v * (1 + LOAN_FEE)).toFixed(4);

// De lån, banken siger ja til lige nu.
const possibleLoans = () =>
  LOAN_SIZES.filter((v) => bankDebt() + loanWithFee(v) <= MAX_DEBT[career.div] + 0.0001);

// Låner penge i banken.
function borrowMoney(v) {
  const debt = +(bankDebt() + loanWithFee(v)).toFixed(4);
  career.bank = { debt, rate: +(debt / LOAN_WEEKS).toFixed(4) };
  bookMoney('Lån i banken', v);
}

// Betaler af på lånet. Der betales aldrig mere, end der er på kontoen.
function repayLoan(v) {
  const paid = Math.min(v, bankDebt(), Math.max(0, career.money));
  if (paid <= 0) {
    return 0;
  }
  bookMoney('Afdrag på lån', -paid);
  career.bank.debt = +(career.bank.debt - paid).toFixed(4);
  if (career.bank.debt <= 0) {
    career.bank = null;
  }
  return paid;
}

// Én dag frem
// Én dag frem: træning, skader, penge, bud og beskeder.
function advanceDay() {
  career.day++;
  const dayOfWeek = weekday();
  const session = career.plan[dayOfWeek];
  const isMatchDay = currentFixture() && currentFixture().d === career.day;
  career.info = Math.min(100, career.info + 4 + career.staff.as * 3);
  for (const p of realPlayers()) {
    if (p.inj > 0) {
      p.inj--;
      if (!p.inj) {
        addMail(p.n + ' er klar igen', 'Skaden er væk, og ' + p.n + ' kan spille.');
      }
    }
    if (isMatchDay) {
      continue;
    }
    const isRest = session === 'Hvile' || !session;
    p.fit = clamp(
      p.fit + (isRest ? 14 : 6) + career.staff.fy - (session === 'Fysik' ? 5 : isRest ? 0 : 1),
      30,
      100,
    );
    const trainedSkills = { Fysik: [0], Angreb: [1, 3], Boldspil: [2, 3], Forsvar: [4], Målmænd: [5] }[
      session
    ];
    if (trainedSkills && !p.inj && naturalStrength(p) < p.pot) {
      const chance = p.age < 20 ? 0.085 : p.age < 23 ? 0.06 : p.age < 27 ? 0.035 : p.age < 31 ? 0.015 : 0;
      if (random() < chance * (1 + 0.18 * career.fac.tr + 0.1 * career.staff.as)) {
        const q =
          p.fo != null && random() < 0.6
            ? p.fo
            : p.ty === 'Målmand' && random() < 0.7
              ? 5
              : randomItem(trainedSkills);
        if (p.a[q] < 99) {
          p.a[q]++;
          p.cap++;
        }
      }
    }
    if (session === 'Fysik' && random() < 0.004 * (p.fit < 60 ? 3 : 1)) {
      p.inj = randomInt(4, 16);
      addMail(p.n + ' blev skadet til træning', 'Han er ude i cirka ' + p.inj + ' dage.');
    }
  }
  if (session === 'Taktik' && !isMatchDay) {
    learnTactic(5 + career.staff.as);
  }
  if (dayOfWeek === 0) {
    const i = weeklyIncome();
    const u = weeklyExpenses();
    bookMoney('Sponsorer og abonnementer', i);
    bookMoney('Løn og lejeaftaler', -u);
    if (repayLoan(weeklyRepayment()) && !bankDebt()) {
      addMail('Lånet er betalt', 'Klubben skylder ikke banken noget mere. Godt klaret!');
    }
    fillMarket();
    if (career.money < 0) {
      career.trust = clamp(career.trust - 5, 0, 100);
      addMail(
        'Klubben mangler penge',
        'Kontoen er i minus. Sælg en spiller, eller afslut en dyr lejeaftale. ' +
          (possibleLoans().length ? 'Du kan også låne penge i banken under Klub. ' : '') +
          'Bestyrelsen er bekymret.',
      );
    }
    for (const p of career.pool.slice(0, 3)) {
      if (p.ask > 0.1 && random() < 0.4) {
        p.ask = +(p.ask * 0.88).toFixed(3);
      }
    }
  }
  if (career.sco && --career.sco.d <= 0) {
    const f = [0, 1, 2].map(() => {
      let p;
      for (let i = 0; i < 40; i++) {
        p = createMarketPlayer(random() < 0.2);
        if (career.sco.g === 'Alle' || naturalPosition(p.ty) === career.sco.g) {
          break;
        }
      }
      p.pot = clamp(p.pot + 4 + career.staff.sc * 3, 1, 97);
      p.ask = +(p.ask * 0.8).toFixed(3);
      p.tip = true;
      career.pool.push(p);
      return p;
    });
    career.sco = null;
    addMail(
      'Rapport fra spejderen',
      'Jeg har fundet tre spillere, som er billigere, end de burde være: ' +
        f.map((p) => p.n + ' (' + naturalStrength(p) + ', kan blive ' + p.pot + ')').join(', ') +
        '. De er mærket "Spejderens tip" under Rekruttering.',
    );
  }
  const own = realPlayers().filter((p) => !p.loan);
  if (own.length > 12 && random() < 0.05) {
    const p = randomItem(own);
    const b = +(playerValue(p) * (0.85 + random() * 0.6)).toFixed(3);
    addMail(
      'Bud på ' + p.n,
      randomItem(RIVALS)[0] +
        ' byder ' +
        formatMoney(b) +
        ' for ' +
        p.n +
        '. Han er ' +
        formatMoney(playerValue(p)) +
        ' værd.',
      [
        ['Sælg ham', 'bid:' + p.id + ':' + b],
        ['Sig nej', 'okm'],
      ],
    );
  }
  if (random() < 0.03 && career.day > 7) {
    const e = randomInt(0, CLUB_EVENTS.length - 1);
    addMail(CLUB_EVENTS[e].h, CLUB_EVENTS[e].t, [
      [CLUB_EVENTS[e].a[0], 'ev:' + e + ':0'],
      [CLUB_EVENTS[e].b[0], 'ev:' + e + ':1'],
    ]);
  }
  const unhappy = own.filter((p) => !p.tmp && (p.mor ?? 60) < 28);
  if (dayOfWeek === 3 && unhappy.length) {
    const p = unhappy[0];
    addMail(p.n + ' er utilfreds', '"Jeg spiller for lidt, og det går ikke godt nok."', [
      ['Lov ham mere spilletid', 'talk:' + p.id + ':1'],
      ['Bed ham kæmpe for pladsen', 'talk:' + p.id + ':0'],
    ]);
  }
  if (currentFixture() && currentFixture().d - career.day === 1) {
    const o = nextOpponent();
    const n = realPlayers().length;
    addMail(
      'I morgen: ' + (o.home ? 'hjemme' : 'ude') + ' mod ' + o.n,
      'De plejer at spille ' +
        o.fo.replace(/-/g, '\u2011') +
        ' og ' +
        { '-1': 'forsvarer sig', 0: 'spiller afbalanceret', 1: 'angriber' }[o.sy] +
        '. Styrke: ' +
        Math.round(o.f * 72 * DIFFICULTY_STRENGTH[+state.lv]) +
        '. Jeres styrke: ' +
        averageStrength() +
        '.' +
        (n < 11
          ? '\n\nPas på: I har kun ' + n + ' spillere. Resten af pladserne bliver fyldt med ungdomsspillere.'
          : ''),
      null,
      true,
    );
  }
  if (isMatchDay) {
    career.halt = true;
  }
}

// Lader dagene gå, til der sker noget vigtigt.
function advanceToNextEvent() {
  if (nextOpponent() && nextOpponent().d <= career.day) {
    return;
  }
  career.halt = false;
  let n = 0;
  while (!career.halt && n++ < 14 && currentFixture()) {
    advanceDay();
  }
  selectedMail = 0;
  saveState();
}

// Små hændelser med to valg.
const CLUB_EVENTS = [
  {
    h: 'Sponsoren ringer',
    t: 'Sponsoren vil have spillerne med til et arrangement midt i ugen.',
    a: [
      'Sig ja til 300.000 kr.',
      () => {
        bookMoney('Sponsorarrangement', 0.3);
        realPlayers().forEach((p) => (p.fit = Math.max(40, p.fit - 10)));
      },
    ],
    b: ['Sig nej, holdet skal hvile', () => realPlayers().forEach((p) => (p.fit = Math.min(100, p.fit + 6)))],
  },
  {
    h: 'Banen er slidt',
    t: 'Banemanden siger, at banen skal laves nu.',
    a: [
      'Betal 200.000 kr.',
      () => {
        bookMoney('Ny bane', -0.2);
        career.trust = clamp(career.trust + 6, 0, 100);
      },
    ],
    b: [
      'Vent til næste år',
      () => {
        career.trust = clamp(career.trust - 4, 0, 100);
      },
    ],
  },
  {
    h: 'Avisen vil lave et interview',
    t: 'Journalisten spørger, om I vinder ligaen.',
    a: [
      '"Ja, vi går efter guld"',
      () => {
        startingEleven().forEach((p) => (p.mor = clamp((p.mor ?? 60) + 6, 0, 100)));
        career.trust = clamp(career.trust - 2, 0, 100);
      },
    ],
    b: [
      '"Vi tager én kamp ad gangen"',
      () => {
        career.trust = clamp(career.trust + 3, 0, 100);
      },
    ],
  },
  {
    h: 'Fansene vil lave fest',
    t: 'Fanklubben vil fylde tribunen med flag og trommer.',
    a: [
      'Giv dem 50.000 kr.',
      () => {
        bookMoney('Støtte til fanklubben', -0.05);
        realPlayers().forEach((p) => (p.mor = clamp((p.mor ?? 60) + 5, 0, 100)));
      },
    ],
    b: ['Sig pænt nej', () => {}],
  },
];

// Efter kampen
// Tilfældigt antal mål ud fra et gennemsnit.
function randomGoals(l) {
  let k = 0;
  let p = Math.exp(-l);
  let s = p;
  let u = random();
  while (u > s && k < 9) {
    k++;
    p *= l / k;
    s += p;
  }
  return k;
}

// Resultatet af en kamp, der ikke bliver spillet.
const simulateScore = (a, b) => [
  randomGoals(1.4 * Math.pow(a / b, 3)),
  randomGoals(1.25 * Math.pow(b / a, 3)),
];

const countGoalScorer = (n, t) => {
  const k = n + '|' + t;
  career.sc[k] = (career.sc[k] || 0) + 1;
};

// Skriver et resultat ind i stillingen.
function updateTable(i, j, goals) {
  const home = career.teams[i];
  const away = career.teams[j];
  home.gf += goals[0];
  home.ga += goals[1];
  away.gf += goals[1];
  away.ga += goals[0];
  const addForm = (t, x) => (t.fr = (t.fr + x).slice(-5));
  if (goals[0] > goals[1]) {
    home.w++;
    home.p += 3;
    away.l++;
    addForm(home, 'V');
    addForm(away, 'T');
  } else if (goals[0] < goals[1]) {
    away.w++;
    away.p += 3;
    home.l++;
    addForm(away, 'V');
    addForm(home, 'T');
  } else {
    home.d++;
    away.d++;
    home.p++;
    away.p++;
    addForm(home, 'U');
    addForm(away, 'U');
  }
}

// Efter en karrierekamp: stilling, penge, humør, skader og beskeder.
function finishCareerMatch(result, goals, shootoutWinner, ratings) {
  const fixture = currentFixture();
  const opponent = nextOpponent();
  const isWin = result[0] > result[1] || (result[0] === result[1] && shootoutWinner === 0);
  const isDraw = result[0] === result[1] && shootoutWinner == null;
  let income =
    fixture.k === 'L'
      ? opponent.home
        ? [0, 0.7, 0.4, 0.18][career.div] * (0.8 + career.fac.st * 0.2)
        : 0.03
      : 0.12;
  const results = [];
  if (fixture.k === 'L') {
    for (const [x, y] of fixture.m) {
      let g;
      if (x === 0 || y === 0) {
        g = x === 0 ? result : [result[1], result[0]];
        updateTable(x, y, g);
        const e = career.teams[x === 0 ? y : x];
        for (let i = 0; i < result[1]; i++) {
          countGoalScorer(randomItem(e.st), e.n);
        }
      } else {
        g = simulateScore(career.teams[x].f * 1.04, career.teams[y].f);
        updateTable(x, y, g);
        for (let i = 0; i < g[0]; i++) {
          countGoalScorer(randomItem(career.teams[x].st), career.teams[x].n);
        }
        for (let i = 0; i < g[1]; i++) {
          countGoalScorer(randomItem(career.teams[y].st), career.teams[y].n);
        }
      }
      results.push(career.teams[x].n + ' ' + g[0] + ' - ' + g[1] + ' ' + career.teams[y].n);
    }
    if (isWin) {
      income += [0, 0.5, 0.25, 0.12][career.div];
    } else if (isDraw) {
      income += 0.04;
    }
  } else if (isWin) {
    income += 0.25;
    if (fixture.nm === 'Finale') {
      income += 2.5;
      career.hist.push('Sæson ' + career.season + ': Vandt pokalen');
      addMail('I har vundet pokalen!', 'Hele byen fejrer jer. Præmie: 2,5 mio. kr.');
    }
  } else {
    career.cup = false;
  }
  bookMoney('Kampindtægt mod ' + opponent.n, income);
  career.trust = clamp(career.trust + (isWin ? 4 : isDraw ? 0 : -4) * (fixture.k === 'C' ? 0.5 : 1), 0, 100);
  learnTactic(4);
  startingEleven().forEach((p, i) => {
    if (p.tmp) {
      return;
    }
    p.ap++;
    const base =
      ratings && ratings[p.id] != null
        ? ratings[p.id]
        : clamp(6.4 + (isWin ? 0.5 : isDraw ? 0 : -0.5) + (random() - 0.5) * 1.4, 4, 10);
    p.rs = [...(p.rs || []), +base.toFixed(1)].slice(-10);
    p.fit = clamp(p.fit - randomInt(16, 24), 30, 100);
    p.mor = clamp(
      (p.mor ?? 60) + (isWin ? 6 : isDraw ? 0 : -6) + (base > 7.3 ? 3 : base < 5.6 ? -3 : 0),
      5,
      100,
    );
    if (random() < 0.022 + (80 - Math.min(80, p.fit)) * 0.0006) {
      p.inj = randomInt(4, 28);
      addMail(p.n + ' blev skadet i kampen', 'Han er ude i cirka ' + p.inj + ' dage.');
    }
  });
  state.sq.slice(11).forEach((p) => {
    p.mor = clamp((p.mor ?? 60) + (isWin ? 1 : -1) - 2, 5, 100);
  });
  for (const g of goals) {
    const p = state.sq.find((q) => q.id === g.id);
    if (p) {
      p.g++;
      if (fixture.k === 'L') {
        countGoalScorer(p.n, state.t[0].name);
      }
    }
    const a = state.sq.find((q) => q.id === g.as);
    if (a) {
      a.as++;
    }
  }
  const bestPlayer = [...startingEleven()]
    .filter((p) => !p.tmp && p.rs)
    .sort((a, b) => b.rs.at(-1) - a.rs.at(-1))[0];
  career.last = { r: result, o: opponent.n, cup: opponent.cup, pw: shootoutWinner, home: opponent.home };
  career.info = 25;
  career.wk++;
  while (currentFixture() && currentFixture().k === 'C' && !career.cup) {
    career.wk++;
  }
  addMail(
    (isWin ? 'Sejr' : isDraw ? 'Uafgjort' : 'Nederlag') +
      ' mod ' +
      opponent.n +
      ', ' +
      result[0] +
      ' - ' +
      result[1] +
      (shootoutWinner != null ? ' og ' + (shootoutWinner ? 'tabt' : 'vundet') + ' på straffe' : ''),
    (bestPlayer
      ? 'Kampens spiller: ' + bestPlayer.n + ' (' + String(bestPlayer.rs.at(-1)).replace('.', ',') + ').\n'
      : '') +
      'Indtægt: ' +
      formatMoney(income) +
      '.' +
      (results.length ? '\n\nRunde ' + fixture.r + ':\n' + results.join('\n') : ''),
  );
  selectedMail = 0;
  if (career.cal.length - career.wk === 3) {
    const x = realPlayers().filter((p) => !p.loan && p.con === 1);
    if (x.length) {
      addMail(
        'Kontrakter, der udløber',
        'Disse spillere forlader klubben gratis efter sæsonen, hvis de ikke får en ny kontrakt: ' +
          x.map((p) => p.n).join(', ') +
          '. Tryk på spilleren under Trup, og vælg "Forlæng kontrakt".',
      );
    }
  }
  if (!currentFixture()) {
    endSeason();
  }
  fillEmptySlots();
  saveState();
}

// Slutter sæsonen: præmie, op- og nedrykning, kontrakter og alder.
function endSeason() {
  const position = myLeaguePosition();
  const divisionName = DIVISIONS[career.div];
  const oldDivision = career.div;
  const prize = Math.max(0.3, [0, 7, 3.4, 1.8][career.div] * (1.25 - position * 0.12));
  bookMoney('Præmie for nr. ' + position, prize);
  career.hist.push('Sæson ' + career.season + ': nr. ' + position + ' i ' + divisionName);
  const top = Object.entries(career.sc).sort((a, b) => b[1] - a[1])[0];
  let text = 'I bliver i ' + divisionName + '.';
  if (position <= 2 && career.div > 1) {
    career.div--;
    text = 'I rykker op i ' + DIVISIONS[career.div] + '!';
  } else if (position >= 7 && career.div < 3) {
    career.div++;
    text = 'I rykker ned i ' + DIVISIONS[career.div] + '.';
  } else if (position === 1) {
    text = 'I er mestre!';
  }
  const teamsBefore = career.teams.filter((t) => !t.me).map((t) => t.n);
  career.used = oldDivision === career.div ? [...teamsBefore.sort(() => random() - 0.5).slice(0, 5)] : [];
  const newTeams = RIVALS.map((r) => r[0])
    .filter(
      (n) =>
        !career.used.includes(n) &&
        n !== state.t[0].name &&
        (oldDivision === career.div || !teamsBefore.includes(n)),
    )
    .sort(() => random() - 0.5);
  career.used = [...career.used, ...newTeams].slice(0, 7);
  const leavers = [];
  for (const p of realPlayers()) {
    if (p.loan) {
      leavers.push(p.n + ' (leje slut)');
      removeFromSquad(p);
      continue;
    }
    p.age++;
    p.con--;
    if (p.con <= 0) {
      leavers.push(p.n + ' (kontrakt udløbet)');
      removeFromSquad(p);
      continue;
    }
    p.fit = 100;
    p.inj = 0;
    if (p.age > 31) {
      p.a = p.a.map((v, i) => (i === 0 || random() < 0.4 ? Math.max(12, v - randomInt(1, 3)) : v));
      p.cap = p.a.reduce((a, b) => a + b, 0);
    }
  }
  career.trust = clamp(career.trust + (position <= 4 ? 12 : -14), 10, 100);
  career.season++;
  career.day = -14;
  state.tp += 5;
  startSeason();
  addMail(
    'Sæsonen er slut: nr. ' + position,
    text +
      ' Præmie: ' +
      formatMoney(prize) +
      '.' +
      (top ? ' Topscorer: ' + top[0].replace('|', ', ') + ' med ' + top[1] + ' mål.' : '') +
      (leavers.length ? '\n\nHar forladt klubben: ' + leavers.join(', ') + '.' : '') +
      '\n\nTre unge spillere fra akademiet venter på kontrakt under Rekruttering.',
  );
  career.halt = true;
}
