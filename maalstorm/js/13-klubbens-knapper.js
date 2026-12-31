/*
  Hvad der sker, når man trykker på noget i klubben, og spillerens profil.
*/

// Spillerprofil og forhandling i samme vindue
// Viser et vindue oven på siden.
function showModal(h, b) {
  byId('modH').innerHTML = h;
  byId('modB').innerHTML = fixMoneyDots(b);
  byId('mod').hidden = false;
}

const closeModal = () => (byId('mod').hidden = true);

const findPlayer = (id) =>
  state.sq.find((p) => p.id == id) ||
  career.pool.find((p) => p.id == id) ||
  career.kids.find((p) => p.id == id);

// Spillerens profil.
function showProfile(id) {
  const player = findPlayer(id);
  if (!player) {
    return;
  }
  const isMine = state.sq.includes(player);
  const position = naturalPosition(player.ty);
  showModal(
    `${escapeHtml(player.n)} ${strengthPill(naturalStrength(player))} ${helpButton('evner')}`,
    `<p>${position}, ${player.age} år. Kan blive ${player.pot}. Værdi ${formatMoney(playerValue(player))}.` +
      (player.loan
        ? ' Lejet til sæsonen slutter.'
        : player.con && isMine
          ? ' Kontrakt i ' + player.con + (player.con > 1 ? ' sæsoner.' : ' sæson.')
          : '') +
      ` Løn ${formatMoney(player.wage)} pr. uge.</p>` +
      (player.sp
        ? '<p>' +
          player.sp.map((s) => `<span class="tag">${s}</span> ${SPECIAL_SKILLS[s]}`).join('<br>') +
          '</p>'
        : '') +
      '<div class="att">' +
      DETAIL_SKILLS.map((s, k) =>
        k === 5 && position !== 'Målmand'
          ? ''
          : `<div><b>${SKILL_NAMES[k]}</b>` +
            s
              .map((n, j) => {
                const v = detailSkill(player, k, j);
                return `<div><span>${n}</span><b class="a${v >= 15 ? 3 : v >= 11 ? 2 : v >= 7 ? 1 : 0}">${v}</b></div>`;
              })
              .join('') +
            `${isMine ? actionButton('tr3:' + player.id + ':' + k, 'Træn +3') : ''}</div>`,
      ).join('') +
      '</div><h3>Bedste roller</h3><div class="ro">' +
      (ROLES[position] || [])
        .map((r) => `<div><span>${r[0]}</span>${starBar(roleFit(player, r))}</div>`)
        .join('') +
      '</div>' +
      (isMine
        ? `<p class="note">${state.tp} træningspoint. Kampe ${player.ap}, mål ${player.g}, oplæg ${player.as}, karakter ${averageRating(player)}.</p>` +
          '<div class="bar">' +
          (player.loan
            ? (player.buy
                ? actionButton('keep:' + player.id, 'Køb ham for ' + formatMillions(player.buy), 'go')
                : '') + actionButton('endl:' + player.id, 'Send ham hjem')
            : actionButton('con:' + player.id, 'Forlæng kontrakt') +
              actionButton('sell:' + player.id, 'Sælg')) +
          (player.sp && player.sp.length > 1
            ? ''
            : actionButton('spec:' + player.id, 'Lær en særlig evne (6 point)')) +
          `${actionButton('look:' + player.id, 'Navn og udseende')}</div>`
        : ''),
  );
}

let negotiation = null;

// Alt, hvad knapperne kan. Navnet står i knappens data-a, fx "bid:12:3.5". Navnene må ikke ændres. Svarer funktionen 1, tegnes siden ikke igen.
const ACTIONS = {
  msg(i) {
    selectedMail = +i;
  },
  ans(id, k, ...a) {
    const m = career.inbox.find((x) => x.id == id);
    if (m) {
      m.a = null;
    }
    ACTIONS[k] && ACTIONS[k](...a);
  },
  okm() {},
  own(id) {
    const q = state.own.find((p) => p.id == id);
    if (!q) {
      return;
    }
    const p = JSON.parse(JSON.stringify(q));
    Object.assign(p, {
      id: nextId++,
      own: false,
      wage: 0.01,
      con: 4,
      g: 0,
      as: 0,
      ap: 0,
      rs: [],
      mor: 85,
      fit: 100,
      inj: 0,
    });
    addToSquad(p);
    hubMessage = p.n + ' er klubbens første spiller!';
  },
  bid(id, b) {
    const p = state.sq.find((q) => q.id == id);
    if (!p) {
      return;
    }
    bookMoney('Salg af ' + p.n, +b);
    removeFromSquad(p);
    hubMessage = p.n + ' er solgt for ' + formatMoney(+b);
  },
  ev(e, k) {
    (k === '0' ? CLUB_EVENTS[e].a : CLUB_EVENTS[e].b)[1]();
  },
  talk(id, k) {
    const p = state.sq.find((q) => q.id == id);
    if (p) {
      p.mor = clamp((p.mor ?? 40) + (k === '1' ? 25 : random() < 0.5 ? 20 : -8), 5, 100);
      hubMessage = p.mor > 40 ? p.n + ' er blevet i bedre humør.' : p.n + ' er stadig sur.';
    }
  },
  play() {
    if (state.sq[0].tmp && realPlayers().length < 7) {
      hubMessage =
        'I har kun ' + realPlayers().length + ' spillere. Resten er ungdomsspillere, så det bliver svært.';
    }
    beginMatch('karriere');
    return 1;
  },
  coach() {
    beginMatch('karriere', true);
    return 1;
  },
  sim() {
    const o = nextOpponent();
    const fr = startingEleven().reduce((s, p) => s + p.fit, 0) / 1100;
    const g = simulateScore(
      myTeamFactor() * (0.86 + 0.15 * fr) * (o.home ? 1.03 : 0.98),
      o.f * DIFFICULTY_STRENGTH[+state.lv],
    );
    const at = startingEleven().filter((p, i) => i > 4 && !p.tmp);
    const gl = [];
    for (let i = 0; i < g[0]; i++) {
      if (at.length) {
        gl.push({ id: randomItem(at).id, as: randomItem(at).id });
      }
    }
    finishCareerMatch(g, gl, o.cup && g[0] === g[1] ? (random() < 0.5 ? 0 : 1) : null);
    state.tp += 1;
    activeTab = 'portal';
  },
  auto() {
    pickBestTeam();
    hubMessage = 'Assistenten har valgt det stærkeste og friskeste hold.';
  },
  sqed() {
    openSquad(true);
    return 1;
  },
  look(id) {
    closeModal();
    selectedPlayer = state.sq.findIndex((p) => p.id == id);
    openSquad(true, true);
    return 1;
  },
  find(g) {
    activeTab = 'rek';
    recruitFilter.g = g;
    byId('hubB').scrollTop = 0;
  },
  pl(id) {
    showProfile(id);
    return 1;
  },
  vt(k) {
    tacticView = k;
  },
  out(i) {
    pickSubstitute(+i, (j) => {
      [state.sq[i], state.sq[j]] = [state.sq[j], state.sq[i]];
      fillEmptySlots();
      saveState();
      drawHub();
    });
    return 1;
  },
  rol(i) {
    i = +i;
    const p = state.sq[i];
    const g = slotPosition(i);
    const now = (state.tac.ro && state.tac.ro[i]) || 0;
    showModal(
      p.tmp ? 'Tom plads' : escapeHtml(p.n),
      (p.inj > 0 ? `<p class="inj"><b>Skadet i ${injuryDays(p)}.</b> Skift ham ud, til han er klar igen.</p>` : '') +
        `<p>${g}. Vælg rolle. Stjernerne viser, hvor godt ${p.tmp ? 'spilleren' : escapeHtml(p.n)} passer til den.</p>` +
        '<div class="ro">' +
        ROLES[g]
          .map(
            (r, k) =>
              `<button data-a="setr:${i}:${k}" class="${k === now ? 'on' : ''}">` +
              `<span>${r[0]}</span>${starBar(roleFit(p, r))}</button>`,
          )
          .join('') +
        `</div><div class="bar">${actionButton('mout:' + i, 'Skift spiller')}` +
        (p.tmp
          ? actionButton('mfind:' + g, 'Find en ny spiller', 'go')
          : actionButton('pl:' + p.id, 'Se profil') +
            (p.inj > 0 ? actionButton('mfind:' + g, 'Find en ny spiller') : '')) +
        '</div>',
    );
    return 1;
  },
  setr(i, k) {
    state.tac.ro = { ...(state.tac.ro || {}), [i]: +k };
    closeModal();
  },
  mout(i) {
    closeModal();
    return ACTIONS.out(i);
  },
  mfind(g) {
    closeModal();
    ACTIONS.find(g);
  },
  mg(k) {
    recruitFilter.g = k;
  },
  mk(k) {
    recruitFilter.k = k;
  },
  ms(k) {
    recruitFilter.s = k;
  },
  mr() {
    recruitFilter.r = !recruitFilter.r;
  },
  free(id) {
    const p = career.pool.find((q) => q.id == id);
    if (realPlayers().length >= 28) {
      return void (hubMessage = 'Truppen er fuld.');
    }
    career.pool.splice(career.pool.indexOf(p), 1);
    p.con = 1;
    addToSquad(p);
    hubMessage = p.n + ' har skrevet kontrakt. Han koster kun løn.';
  },
  loan(id) {
    const p = career.pool.find((q) => q.id == id);
    const n = realPlayers().filter((q) => q.loan).length;
    if (n >= 6) {
      return void (hubMessage = 'Du må højst leje seks spillere ad gangen.');
    }
    if (realPlayers().length >= 28) {
      return void (hubMessage = 'Truppen er fuld.');
    }
    career.pool.splice(career.pool.indexOf(p), 1);
    p.loan = { club: p.club, fee: p.lo };
    p.buy = p.ask;
    addToSquad(p);
    hubMessage = p.n + ' er lejet til sæsonen slutter for ' + formatMoney(p.lo) + ' om ugen plus halv løn.';
  },
  offer(id) {
    const p = career.pool.find((q) => q.id == id);
    negotiation = {
      p,
      try: 0,
      min: p.ask * (0.8 + random() * 0.17),
      d: 'De vil have ' + formatMoney(p.ask) + '.',
    };
    return showNegotiation();
  },
  bud(k) {
    const p = negotiation.p;
    const b = p.ask * +k;
    if (b > career.money) {
      negotiation.d =
        'Det har du ikke råd til. Du har ' + formatMoney(career.money) + '. Måske kan han lejes?' +
        (possibleLoans().length ? ' Du kan også låne penge i banken under Klub.' : '');
      return showNegotiation();
    }
    if (b >= negotiation.min) {
      bookMoney('Køb af ' + p.n, -b);
      career.pool.splice(career.pool.indexOf(p), 1);
      p.con = 3;
      addToSquad(p);
      closeModal();
      hubMessage = p.n + ' er købt for ' + formatMoney(b);
      return;
    }
    negotiation.try++;
    if (negotiation.try > 2) {
      career.pool.splice(career.pool.indexOf(p), 1);
      closeModal();
      hubMessage = p.club + ' blev trætte af at forhandle og vil ikke sælge ' + p.n + '.';
      return;
    }
    negotiation.d =
      p.club +
      ' siger nej til ' +
      formatMoney(b) +
      '. ' +
      (negotiation.min / p.ask > 0.9
        ? 'De vil have tæt på fuld pris.'
        : 'De lyder til at kunne rokkes lidt.') +
      ' Du har ' +
      (3 - negotiation.try) +
      ' forsøg tilbage.';
    return showNegotiation();
  },
  kid(id) {
    const p = career.kids.find((q) => q.id == id);
    if (realPlayers().length >= 28) {
      return void (hubMessage = 'Truppen er fuld.');
    }
    career.kids.splice(career.kids.indexOf(p), 1);
    p.ask = 0;
    addToSquad(p);
    hubMessage = p.n + ' har skrevet kontrakt i tre sæsoner.';
  },
  sell(id) {
    const p = state.sq.find((q) => q.id == id);
    const b = +(playerValue(p) * (0.78 + random() * 0.3)).toFixed(3);
    showModal(
      'Sælg ' + escapeHtml(p.n),
      `<p>${escapeHtml(randomItem(RIVALS)[0])} byder ${formatMoney(b)}. Han er ${formatMoney(playerValue(p))} værd.</p>` +
        `<div class="bar">${actionButton('dosell:' + id + ':' + b, 'Sælg ham', 'go')}${actionButton('pl:' + id, 'Behold ham')}</div>`,
    );
    return 1;
  },
  dosell(id, b) {
    closeModal();
    ACTIONS.bid(id, b);
  },
  con(id) {
    const p = state.sq.find((q) => q.id == id);
    p.con = Math.min(5, p.con + 2);
    p.wage = +(Math.max(p.wage, fairWage(p)) * 1.08).toFixed(4);
    p.mor = clamp((p.mor ?? 60) + 8, 0, 100);
    hubMessage = p.n + ' har forlænget. Ny løn: ' + formatMoney(p.wage) + ' pr. uge.';
    showProfile(id);
  },
  keep(id) {
    const p = state.sq.find((q) => q.id == id);
    if (p.buy > career.money) {
      return void ((hubMessage = 'Det har du ikke råd til endnu.'), closeModal());
    }
    bookMoney('Køb af ' + p.n, -p.buy);
    p.loan = null;
    p.con = 3;
    closeModal();
    hubMessage = p.n + ' er nu jeres egen spiller.';
  },
  endl(id) {
    const p = state.sq.find((q) => q.id == id);
    removeFromSquad(p);
    closeModal();
    hubMessage = p.n + ' er sendt hjem til ' + p.loan.club + '.';
  },
  tr3(id, k) {
    const p = state.sq.find((q) => q.id == id);
    if (state.tp < 1) {
      return void (
        (hubMessage = 'Du har ingen træningspoint. Du får flere ved at spille kampe.'),
        closeModal()
      );
    }
    const d = Math.min(3, 99 - p.a[k]);
    p.a[k] += d;
    p.cap += d;
    p.pot = Math.max(p.pot, naturalStrength(p));
    state.tp--;
    playTone(520, 0.18, 0.12, 'triangle', 880);
    showProfile(id);
  },
  spec(id) {
    const p = state.sq.find((q) => q.id == id);
    showModal(
      'Særlig evne til ' + escapeHtml(p.n),
      `<p>Det koster 6 træningspoint. Du har ${state.tp}.</p><div` +
        ' class="ro">' +
        Object.entries(SPECIAL_SKILLS)
          .filter(([k]) => !(p.sp || []).includes(k) && (k !== 'Straffedræber' || p.ty === 'Målmand'))
          .map(
            ([k, t]) =>
              `<button data-a="dosp:${id}:${k}"${state.tp < 6 ? ' disabled' : ''}>` +
              `<span><b>${k}</b><br>${t}</span></button>`,
          )
          .join('') +
        '</div>',
    );
    return 1;
  },
  dosp(id, k) {
    const p = state.sq.find((q) => q.id == id);
    if (state.tp < 6) {
      return;
    }
    state.tp -= 6;
    p.sp = [...(p.sp || []), k];
    showProfile(id);
  },
  sco(g) {
    if (career.money < 0.05) {
      return void (hubMessage = 'Det har du ikke råd til.');
    }
    bookMoney('Spejder på tur', -0.05);
    career.sco = { g, d: 10 };
    hubMessage = 'Spejderen er taget af sted.';
  },
  // Viser, hvad lånet koster, før man siger ja.
  laan(v) {
    const debt = bankDebt() + loanWithFee(+v);
    showModal(
      'Lån i banken',
      `<p>Du får <b>${formatMoney(+v)}</b> nu og skal betale <b>${formatMoney(loanWithFee(+v))}</b> tilbage.</p>` +
        `<p>Hver mandag betaler klubben ${formatMoney(debt / LOAN_WEEKS)}${bankDebt() ? ' for alle lån' : ''}. Er kontoen tom, venter banken.</p>` +
        (weeklyExpenses() > weeklyIncome()
          ? '<p><b>Pas på:</b> Lønnen er højere end den faste indtægt. Sælg en dyr spiller, så pengene ikke slipper op.</p>'
          : '') +
        `<div class="bar">${actionButton('dolaan:' + v, 'Lån pengene', 'go')}${actionButton('nejlaan', 'Nej tak')}</div>`,
    );
    return 1;
  },
  dolaan(v) {
    closeModal();
    if (!possibleLoans().includes(+v)) {
      return void (hubMessage = 'Banken siger nej. Betal først noget tilbage.');
    }
    borrowMoney(+v);
    hubMessage = 'Du har lånt ' + formatMoney(+v) + ' i banken.';
  },
  nejlaan() {
    closeModal();
  },
  afdrag() {
    const paid = repayLoan(bankDebt());
    hubMessage = bankDebt()
      ? 'Du har betalt ' + formatMoney(paid) + '. Klubben skylder ' + formatMoney(bankDebt()) + '.'
      : 'Hele lånet er betalt.';
  },
  up(k, q) {
    const pr = (k === 'fac' ? 1.2 : 0.4) * Math.pow(2, career[k][q] - 1);
    if (pr > career.money) {
      return void (hubMessage = 'Det koster ' + formatMoney(pr) + ', og det har klubben ikke.');
    }
    bookMoney('Forbedring af klubben', -pr);
    career[k][q]++;
    hubMessage = 'Klubben er blevet bedre.';
  },
};

// Vinduet, hvor man byder på en spiller.
function showNegotiation() {
  const p = negotiation.p;
  showModal(
    'Køb ' + escapeHtml(p.n),
    `<p>${naturalPosition(p.ty)}, styrke ${naturalStrength(p)}, ${p.age} år, fra ${escapeHtml(p.club)}.</p>` +
      `<p class="big1">${escapeHtml(negotiation.d)}</p><div class="ro">` +
      [
        [0.8, 'Lavt bud'],
        [0.9, 'Lidt under'],
        [1, 'Fuld pris'],
      ]
        .map(
          ([k, t]) => `<button data-a="bud:${k}"><span>${t}</span><b>${formatMoney(p.ask * k)}</b></button>`,
        )
        .join('') +
      '</div>' +
      (p.lo
        ? `<div class="bar">${actionButton('mloan:' + p.id, 'Lej ham for ' + formatMillions(p.lo) + ' om ugen')}</div>`
        : ''),
  );
  return 1;
}

ACTIONS.mloan = (id) => {
  closeModal();
  ACTIONS.loan(id);
};

// Finder ud af, hvilken knap der blev trykket på.
function handleAction(e) {
  const t = e.target.closest('[data-t]');
  const a = e.target.closest('[data-a]');
  if (t) {
    activeTab = t.dataset.t;
    byId('hubB').scrollTop = 0;
    drawHub();
    return;
  }
  if (!a) {
    return;
  }
  const [k, ...v] = a.dataset.a.split(':');
  if (ACTIONS[k](...v)) {
    return;
  }
  saveState();
  if (!byId('hub').hidden) {
    drawHub();
  }
}

byId('hub').addEventListener('click', handleAction);

byId('mod').addEventListener('click', (e) => {
  if (e.target === byId('mod') || e.target.closest('#modX')) {
    closeModal();
    if (!byId('hub').hidden) {
      drawHub();
    }
    return;
  }
  handleAction(e);
});

byId('hub').addEventListener('change', (e) => {
  const n = e.target;
  if (n.name && n.name.startsWith('hb-')) {
    state.tac[n.name.slice(3)] = n.value;
    state.tac.ro = n.name === 'hb-f' ? {} : state.tac.ro;
    if (n.name === 'hb-f') {
      fillEmptySlots();
    }
  } else if (n.dataset.p) {
    career.plan[+n.dataset.p] = n.value;
  } else if (n.dataset.f) {
    const p = state.sq.find((q) => q.id == n.dataset.f);
    p.fo = n.value === '' ? null : +n.value;
  } else {
    return;
  }
  saveState();
  drawHub();
});

byId('hubC').onclick = () => {
  if (nextOpponent() && nextOpponent().d === career.day) {
    activeTab = 'portal';
    byId('hubB').scrollTop = 0;
    drawHub();
    return;
  }
  advanceToNextEvent();
  activeTab = 'portal';
  byId('hubB').scrollTop = 0;
  drawHub();
};

byId('hubX').onclick = () => showMenu();

// Vælg en spiller at bytte med.
function pickSubstitute(slot, onPick, pitchList) {
  const leaving = pitchList ? pitchList[slot] : state.sq[slot];
  byId('subH').textContent = leaving.tmp ? 'Hvem skal spille her?' : 'Hvem skal bytte med ' + leaving.n + '?';
  byId('subL').innerHTML = '';
  const position = positionOfSlot(pitchList ? state.sq.indexOf(leaving) : slot);
  const candidates = state.sq
    .map((q, j) => [q, j])
    .filter(
      ([q, j]) => !q.tmp && (pitchList ? j > 10 && !pitchList.used.includes(q) && !(q.inj > 0) : j !== slot),
    )
    .sort(
      (a, b) =>
        strengthAt(b[0], position === 'Bænk' ? naturalPosition(leaving.ty) : position) -
        strengthAt(a[0], position === 'Bænk' ? naturalPosition(leaving.ty) : position),
    );
  candidates.forEach(([q, j]) => {
    const b = document.createElement('button');
    b.textContent = `${q.n}, ${naturalPosition(q.ty)}, styrke ${strengthAt(q, position === 'Bænk' ? (positionOfSlot(j) === 'Bænk' ? naturalPosition(q.ty) : positionOfSlot(j)) : position)}${q.inj > 0 ? ', skadet' : ', frisk ' + Math.round(q.fit) + ' %'}`;
    b.onclick = () => {
      byId('sub').hidden = true;
      onPick(j, q);
    };
    byId('subL').append(b);
  });
  if (!candidates.length) {
    byId('subL').textContent = 'Der er ingen på bænken.';
  }
  byId('sub').hidden = false;
}

byId('subX').onclick = () => (byId('sub').hidden = true);
