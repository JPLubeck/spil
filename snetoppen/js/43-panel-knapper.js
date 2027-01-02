/*
  Åbner, lukker og opdaterer panelerne og udfører det, spilleren trykker på.
  Her er også de korte beskeder, de gode råd, tallene øverst på skærmen og valget af musik og lyde.
  Data-mærker: open2 åbner et panel, a er en handling, u en opgradering, f antal ansatte, b noget at bygge.
*/

// De ting, der står på listen i det åbne panel, så et tryk kan finde den rigtige.
let listedPlaces = [];

// Husker, om listen med musiknumre er foldet ud.
let songListOpen = false;

byId('sB').addEventListener('click', (e) => {
  const s = e.target.closest('summary');
  if (s) {
    e.preventDefault();
    if (s.closest('.rks')) {
      colorHelpOpen = !colorHelpOpen;
    } else {
      songListOpen = !songListOpen;
    }
    renderSheet();
  }
});

// Tegner det åbne panel igen, men kun hvis indholdet er ændret.
function renderSheet() {
  if (!sheet) {
    return;
  }
  let [h, b] = SHEETS[sheet]();
  if (sheet === 'obj' && selected && tappedObjects.length > 1 && tappedObjects.includes(selected)) {
    b =
      '<div class="chips nb">' +
      tappedObjects
        .map(
          (o, i) => `<button data-nb="${i}" ${pressedAttribute(o === selected, true)}>${nameOf(o)}</button>`,
        )
        .join('') +
      '</div>' +
      b;
  }
  b = helpBox() + b;
  byId('sH').textContent = h;
  const e = byId('sB');
  if (e._h !== b) {
    e.innerHTML = b;
    e._h = b;
  }
}

// Åbner et panel og skjuler knapperne i bunden.
function openSheet(k, o) {
  if (isSummerNow() && ['show', 'ol'].includes(k)) {
    k = 'vting';
  }
  if (sheet === 'resultat' && k !== 'resultat' && !speed) {
    speed = state.spd || 1;
    updateSpeedButtons();
  }
  if (race && race.mode && !race.res) {
    return;
  }
  if (tool) {
    endTool();
  }
  selected = o || null;
  if (k !== 'obj') {
    selected = null;
  }
  const same = sheet === k;
  sheet = k;
  if (!same || k === 'obj') {
    helpOpen = false;
    snowHelpOpen = false;
  }
  byId('sheet').hidden = false;
  byId('dock').hidden = true;
  byId('sB')._h = null;
  renderSheet();
  if (!same || k === 'obj') {
    byId('sB').scrollTop = 0;
  }
}

// Lukker panelet og viser knapperne i bunden igen.
function closeSheet() {
  if (sheet === 'resultat' && state?.ol?.vis) {
    state.ol.vis = 0;
    setTimeout(() => openSheet('ol'), 60);
  }
  sheet = null;
  selected = null;
  byId('sheet').hidden = true;
  if (!tool && !followed) {
    byId('dock').hidden = false;
  }
}

byId('sX').onclick = () => {
  if (sheet === 'løbsdag' && race && !race.mode) {
    return startWatch();
  }
  if (sheet === 'resultat') {
    speed = state.spd || 1;
    updateSpeedButtons();
  }
  closeSheet();
};

byId('rB').onclick = quitRace;

byId('sheet').addEventListener('pointerdown', () => (sheetBusy = true));

for (const e of ['pointerup', 'pointercancel']) {
  addEventListener(e, () => setTimeout(() => (sheetBusy = false), 120));
}

byId('hud').addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]');
  if (o) {
    sheet === o.dataset.open ? closeSheet() : openSheet(o.dataset.open);
  }
});

byId('sB').addEventListener('input', (e) => {
  const v = e.target.dataset.v;
  if (v) {
    Lyd.setVol(v, +e.target.value);
    e.target.previousElementSibling.querySelector('b').textContent = e.target.value + ' %';
    if (v === 'e') {
      Lyd.fx('køb');
    }
    return;
  }
  const p = e.target.dataset.p;
  if (!p) {
    return;
  }
  state.p[p] = +e.target.value;
  const l = e.target.previousElementSibling;
  l.querySelector('b').textContent =
    p === 'kort' ? formatKr(state.p.kort) : formatNumber(state.p[p] * 100) + ' %';
  planDay();
});

byId('sB').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) {
    return;
  }
  const d = b.dataset;
  if (d.nb !== undefined) {
    sheetBusy = false;
    return openSheet('obj', tappedObjects[+d.nb]);
  }
  if (d.go !== undefined) {
    const o = listedPlaces[+d.go];
    if (!o) {
      return;
    }
    const q =
      o.kind === 'b'
        ? [o.x, o.z]
        : o.kind === 'lift'
          ? [...o.a]
          : [o.s[o.s.length >> 1].x, o.s[o.s.length >> 1].z];
    cameraView.dist = Math.min(cameraView.dist, o.kind === 'b' ? 70 : 110);
    cameraView.x = q[0];
    cameraView.z = q[1] + (innerWidth < 900 ? cameraView.dist * 0.33 : 0);
    tappedObjects = [];
    sheetBusy = false;
    return openSheet('obj', o);
  }
  if (d.open2) {
    return openSheet(d.open2);
  }
  if (d.dyr) {
    return viewAnimal(state.dyr[+d.dyr]);
  }
  if (d.rek) {
    buyCampaign(d.rek);
  } else if (d.valg) {
    state.valg = d.valg;
  } else if (d.rv) {
    rivalAction(d.rv);
  } else if (d.prep) {
    const n = state.pistes[+d.prep].name;
    state.prep = state.prep || [];
    state.prep = state.prep.includes(n) ? state.prep.filter((q) => q !== n) : [...state.prep, n];
    beep(560);
  } else if (d.sh) {
    showClick(d.sh);
  } else if (d.tr) {
    trafficClick(d.tr);
  } else if (d.kn) {
    const [k, l] = d.kn.split(':');
    state.kn = state.kn || {};
    state.kn[k] = { ...state.kn[k], l: +l };
    beep(560);
  } else if (d.rgt) {
    rankingSort = d.rgt;
  } else if (d.stab) {
    staffTab = d.stab;
    byId('sB').scrollTop = 0;
  } else if (d.role) {
    shownStaffRole = d.role;
  } else if (d.fk) {
    const [i, a] = d.fk.split(':');
    const f = state.folk[+i];
    if (!f) {
      return;
    }
    if (a === 'k') {
      pay('Kurser', 3500);
      f.k = 2;
      beep(620);
    } else if (a === 'l') {
      const v = f.l ? 0 : 1;
      for (const q of state.folk) {
        if (q.r === f.r) {
          q.l = 0;
        }
      }
      f.l = v;
    } else {
      state.folk.splice(+i, 1);
      state.staff[f.r] = Math.max(0, state.staff[f.r] - 1);
      state.auto = false;
    }
  } else if (d.traen) {
    const [i, k] = d.traen.split(':');
    state.team[+i].tr = +k;
  } else if (d.tf) {
    state.team.splice(+d.tf, 1);
  } else if (d.th) {
    const t = state.cand[+d.th];
    const c = Math.round((t.niv * t.niv * 9) / 500) * 500;
    if (!canAfford(c) || state.team.length > 3) {
      return;
    }
    pay('Skihold', c);
    state.team.push(t);
    state.cand.splice(+d.th, 1);
    beep(620);
  } else if (d.buy) {
    const s = SHOP_ITEMS[d.buy];
    if (starProfile.own.includes(d.buy) || starBalance() < s.c) {
      return;
    }
    starProfile.own.push(d.buy);
    saveMedals();
    beep(620);
    toast(s.n + ' er din');
  } else if (d.look !== undefined) {
    const o = selected;
    o.look = shopLook(d.look);
    if (o.kind === 'lift') {
      rebuildLift(o);
    } else {
      buildBuildingMesh(o);
    }
    beep(620);
    saveGame();
  } else if (d.pl) {
    const i = d.pl.indexOf(':');
    const k = d.pl.slice(0, i);
    const v = d.pl.slice(i + 1);
    eventPlan[k] = k === 'lvl' || k === 'd' ? +v : v;
  } else if (d.a === 'planlæg') {
    const e = { k: eventPlan.k, lvl: eventPlan.lvl, v: eventPlan.v, day: state.day + eventPlan.d, done: 0 };
    if (missingForEvent(e).length) {
      return;
    }
    pay('Stævner', EVENT_LEVELS[e.lvl].fee);
    state.ev = [...state.ev.filter((q) => q.day > state.day - 20), e];
    checkSnowCover();
    beep(520);
    toast(`${DISCIPLINES[e.k].n} er planlagt. Det begynder kl. 10`);
    saveGame();
  } else if (d.a === 'se') {
    return startWatch();
  } else if (d.a === 'selv') {
    return startSelf();
  } else if (d.a === 'kunres') {
    race.mode = 'res';
    return finishEvent();
  } else if (d.a === 'færdig') {
    speed = state.spd || 1;
    updateSpeedButtons();
    return closeSheet();
  } else if (d.a === 'løb') {
    const x = selected;
    closeSheet();
    race = setupRace({ k: x.t === 'vandre' ? 'bl' : 'xc', lvl: 0 }, { x }, true);
    return startSelf(true);
  } else if (d.a === 'kort') {
    toggleHeightMap();
  } else if (d.a === 'huse') {
    const n = alignHousesToRoad(selected);
    beep(620);
    toast(`${n} ${n > 1 ? 'huse' : 'hus'} vender nu ud mod vejen`);
  } else if (d.omr) {
    return buyArea(d.omr);
  } else if (d.a === 'ansøg') {
    applyForOlympics();
  } else if (d.a === 'byt') {
    return endSeasonNow();
  } else if (d.a === 'autor') {
    speed = 1;
    updateSpeedButtons();
    closeSheet();
    return createStarterTrails();
  } else if (d.a === 'følg' || d.a === 'følgø') {
    return startFollow(selected, d.a === 'følgø');
  } else if (d.a === 'følgny') {
    return startFollow(pickNextFollow());
  } else if (d.a === 'følgkat') {
    return startFollow(groomers.find((k) => k.p));
  } else if (d.a === 'showkig') {
    return watchShow();
  } else if (d.a === 'prepnul') {
    state.prep = [];
  } else if (d.a === 'vfri') {
    if (canAfford(VIP_SKIP_QUEUE_PRICE) && !state.vip.fri) {
      pay('Særbehandling', VIP_SKIP_QUEUE_PRICE);
      state.vip.fri = 1;
      beep(620);
    }
  } else if (d.a === 'vgave') {
    if (canAfford(VIP_GIFT_PRICE) && !state.vip.gave) {
      pay('Særbehandling', VIP_GIFT_PRICE);
      state.vip.gave = 1;
      beep(620);
    }
  } else if (d.a === 'vfølg') {
    closeSheet();
    followingVip = true;
    cameraView.dist = Math.min(cameraView.dist, 70);
    return;
  } else if (d.a === 'gren') {
    const p = selected;
    const q = pickGround(pointerDownPos[0], pointerDownPos[1]) || [cameraView.x, cameraView.z];
    let b = null;
    let m = 1e9;
    for (const s of p.s) {
      if (s.d < 4 || s.d > p.len - 12) {
        continue;
      }
      const v = distanceBetween(s.x, s.z, ...q);
      if (v < m) {
        m = v;
        b = s;
      }
    }
    if (!b) {
      return toast('Løjpen er for kort til at dele', 'bad');
    }
    startTool('piste');
    tool.pts = [[b.x, b.z]];
    tool.fk = p;
    cameraView.x = b.x;
    cameraView.z = b.z + (innerWidth < 900 ? 14 : 6);
    refreshTool();
    return;
  } else if (d.a === 'kobl') {
    if (connectNow(selected)) {
      beep(620);
      toast('Løjpen fører nu lige hen til køen');
      saveGame();
    } else {
      toast('Der er ikke plads til at koble dem sammen her', 'bad');
    }
  } else if (d.hj) {
    const o = state.ons[+d.hj];
    if (o) {
      wishAction(o)[2]();
    }
    return;
  } else if (d.hund) {
    const o = state.ons[+d.hund];
    if (o) {
      closeSheet();
      cameraView.x = o.x + (o.x > 0 ? -1 : 1) * 14;
      cameraView.z = o.z + 12;
      cameraView.dist = 80;
    }
    return;
  } else if (d.a === 'inde') {
    const b = selected;
    closeSheet();
    if (openInterior?.b === b) {
      closeInterior();
    } else {
      showInterior(b);
      toast('Zoom ud for at lægge taget på igen');
    }
    return;
  } else if (d.a === 'rydf') {
    state.rydF = selected.name;
    const m = movers
      .filter((m) => m.k === 'ryd' && !m.back && m.t <= 0 && m.to !== selected)
      .sort((a, b) => distanceBetween(a.x, a.z, ...selected.a) - distanceBetween(b.x, b.z, ...selected.a))[0];
    if (m && !movers.some((q) => q.k === 'ryd' && q.to === selected)) {
      m.to = selected;
      m.rute = undefined;
      m.rb = undefined;
    }
    toast(selected.name + '-liften bliver ryddet først');
  } else if (d.a === 'spsne') {
    const c = trackSnowCost(selected);
    if (!canAfford(c) || selected.sne) {
      return;
    }
    pay('Byggeri', c);
    selected.sne = 1;
    checkSnowCover();
    planDay();
    beep(620);
    toast('Snekanonerne kører. Sporet er hvidt hele vinteren');
    saveGame();
  } else if (d.a === 'trods') {
    selected.trods = selected.trods ? 0 : 1;
    windCheckTimer = 0;
    saveGame();
  } else if (d.a === 'kobla') {
    let n = 0;
    for (const p of state.pistes.filter((p) => hasLooseEnd(p) && rerouteToQueue(p)?.l === selected)) {
      if (connectNow(p)) {
        n++;
      }
    }
    beep(620);
    toast(`${n} ${n === 1 ? 'løjpe er' : 'løjper er'} koblet på`);
    saveGame();
  } else if (d.a === 'ryd') {
    if (!canAfford(12e3) || !selected?.lav) {
      return;
    }
    pay('Rydning', 12e3);
    reopenPiste(selected);
    beep(620);
    saveGame();
  } else if (d.a === 'prøv') {
    if (selected.luk) {
      return toast('Løjpen er lukket, til lavinen er ryddet');
    }
    const p = selected;
    closeSheet();
    race = setupRace({ k: p.mtb ? 'ds' : p.up.park ? 'fs' : 'free', lvl: 0 }, { p }, true);
    return startSelf(true);
  } else if (d.nr) {
    Lyd.valg(d.nr);
  } else if (d.a === 'næste') {
    Lyd.naeste();
    setTimeout(() => {
      if (sheet === 'set') {
        renderSheet();
      }
    }, 900);
  } else if (d.ly) {
    Lyd.flip(d.ly);
  } else if (d.q) {
    setQuality(d.q);
  } else if (d.uh) {
    state.uh = d.uh;
  } else if (d.lv) {
    saveGame(true);
    closeSheet();
    return startGame(d.lv, null);
  } else if (d.bt) {
    const o = selected;
    const c = BUILDING_TYPES[d.bt].c - BUILDING_TYPES[o.t].c;
    if (!hasRoomFor(o, d.bt)) {
      return toast('Der er ikke plads her. Flyt bygningen først');
    }
    if (c > 0) {
      if (!canAfford(c)) {
        return;
      }
      pay('Opgraderinger', c);
    } else {
      earn('Salg', -c * 0.5);
    }
    for (const k in o.up) {
      if (!UPGRADES_BY_BUILDING[d.bt].includes(k)) {
        earn('Salg', o.up[k] * upgradeCost(o, k) * 0.5);
        delete o.up[k];
      }
    }
    o.t = d.bt;
    trimBeds(o);
    buildBuildingMesh(o);
    refreshNetwork();
    planDay();
    beep(620);
    saveGame();
  } else if (d.u) {
    const [k, n] = d.u.split(':');
    const o = selected;
    const c = upgradeCost(o, k);
    if (+n > 0) {
      if (!canAfford(c)) {
        return;
      }
      pay('Opgraderinger', c);
    } else {
      earn('Salg', c * 0.5);
    }
    o.up[k] = (o.up[k] || 0) + +n;
    if (o.kind === 'b') {
      if (k === 'redder') {
        state.staff.red = Math.max(0, state.staff.red + 2 * n);
      }
      trimBeds(o);
      buildBuildingMesh(o);
      refreshNetwork();
      // Sælges en maskine, skal dens førere heller ikke have løn. Ved køb ansætter refreshNetwork selv
      if (k === 'maskine' && +n < 0 && state.auto && !isSummerNow()) {
        state.staff.prep = Math.min(state.staff.prep, staffNeeded().prep);
      }
      planDay();
    } else {
      o.kind === 'lift' ? rebuildLift(o) : refreshPiste(o);
      if (k === 'lys' && +n > 0) {
        const pairs = state.lifts.filter((lift) => (o.kind === 'lift' ? lift === o : lift.runs.includes(o)));
        if (pairs.length && !pairs.some(hasNightLights)) {
          toast(
            o.kind === 'lift'
              ? 'Liften har lys. Køb også lys til en af dens løjper, så kører den til kl. 20'
              : `Løjpen har lys. Køb også lys til ${pairs[0].name}-liften, så kører den til kl. 20`,
          );
        }
      }
    }
    beep(+n > 0 ? 620 : 220);
    saveGame();
  } else if (d.ty) {
    const o = selected;
    const c = liftCost(d.ty, o.len) - liftCost(o.type, o.len);
    if (c > 0) {
      if (!canAfford(c)) {
        return;
      }
      pay('Opgraderinger', c);
    } else {
      earn('Salg', -c * 0.5);
    }
    rebuildLift(o, { type: d.ty, broken: 0, sent: false });
    beep(620);
    toast(o.name + '-liften er skiftet til: ' + LIFT_TYPES[d.ty].name);
    saveGame();
  } else if (d.vt) {
    const o = selected;
    const c = (PATH_TYPES[d.vt].per - PATH_TYPES[o.t].per) * o.len;
    if (c > 0) {
      pay('Byggeri', c);
    }
    o.t = d.vt;
    o.w = PATH_TYPES[o.t].w;
    drawnStreetsKey = '';
    refreshNetwork();
    saveGame();
  } else if (d.a === 'edit') {
    const o = selected;
    return startTool(o.kind, o.kind === 'lift' ? o.type : o.t, o);
  } else if (d.tab) {
    buildTab = d.tab;
    byId('sB').scrollTop = 0;
  } else if (d.lg) {
    liftGroupTab = d.lg;
  } else if (d.b) {
    recentBuilds = [d.b, ...recentBuilds.filter((x) => x !== d.b)].slice(0, 8);
    try {
      localStorage.setItem('snetoppen-sidst', JSON.stringify(recentBuilds));
    } catch {}
    const [k, t] = d.b.split(':');
    if (k === 'piste' && !state.lifts.length) {
      return toast('Byg en lift først');
    }
    return startTool(k, t);
  } else if (d.f) {
    const [k, n] = d.f.split(':');
    state.staff[k] = Math.max(0, state.staff[k] + +n);
    if (+n < 0) {
      state.auto = false;
    }
  } else if (d.l) {
    state.loan += +d.l;
    state.money += +d.l;
    state.today['Lån'] = (state.today['Lån'] || 0) + +d.l;
  } else if (d.m) {
    state.mode = d.m;
    state.bad = 0;
    if (d.m === 'fri') {
      state.money = Math.max(state.money, 0);
    }
    toast('Sværhedsgrad: ' + GAME_MODES[d.m].n);
  } else if (d.a === 'auto') {
    state.auto = !state.auto;
    if (state.auto) {
      hireMissingStaff();
    }
  } else if (d.a === 'hire') {
    state.staff = staffNeeded();
  } else if (d.a === 'kill') {
    if (d.sure) {
      const o = selected;
      closeSheet();
      demolish(o);
      saveGame();
      return;
    }
    d.sure = 1;
    b.textContent = 'Tryk igen for at rive ned';
    b.classList.add('low');
    sheetBusy = true;
    setTimeout(() => (sheetBusy = false), 2500);
    return;
  } else if (d.a === 'fix') {
    pay('Reparationer', 6000);
    selected.broken = 0;
    selected.wear = 0;
    selected.sent = false;
  } else if (d.a === 'pis') {
    return startTool('piste');
  } else if (d.a === 'luk') {
    return closeSheet();
  } else if (d.a === 'ny') {
    speed = 1;
    updateSpeedButtons();
    return closeSheet();
  } else if (d.a === 'menu') {
    saveGame(true);
    return showMenu();
  } else if (d.a === 'save') {
    state.mode = 'let';
    state.bad = 0;
    state.loan += Math.max(0, 1e5 - state.money);
    state.money = Math.max(state.money, 1e5);
    speed = 1;
    updateSpeedButtons();
    return closeSheet();
  }
  sheetBusy = false;
  renderSheet();
});

// Markerer den knap, der passer til spillets hastighed.
const updateSpeedButtons = () =>
  [...byId('spd').children].forEach((b) => b.setAttribute('aria-pressed', +b.dataset.s === speed));

byId('spd').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) {
    speed = +b.dataset.s;
    updateSpeedButtons();
  }
};

// Viser en kort besked, der forsvinder igen, eventuelt med en knap.
function toast(message, className, action) {
  const box = document.createElement('div');
  box.textContent = message;
  if (className) {
    box.className = className;
  }
  if (action) {
    const button = document.createElement('button');
    button.textContent = action[0];
    button.onclick = () => {
      box.remove();
      action[1]();
    };
    box.append(button);
  }
  const holder = byId('toast');
  holder.append(box);
  while (holder.children.length > 2) {
    holder.firstChild.remove();
  }
  setTimeout(() => box.remove(), action ? 9000 : 4200);
}

// Gode råd i rækkefølge, hver med et tjek af, om spilleren allerede har gjort det.
const TIPS = [
  ['Byg en større lift op ad bjerget', () => state.lifts.some((l) => LIFT_TYPES[l.type].g !== 'sm')],
  [
    'Tegn en løjpe fra den nye lifts top',
    () =>
      isSummerNow() || (state.lifts.length > 1 && state.lifts.every((l) => l.runs.length || l.feeds?.length)),
  ],
  [
    'Byg en garage med en pistemaskine, så løjperne bliver glatte',
    () => isSummerNow() || ownedGroomers() > 0,
  ],
  ['Byg et hotel, så gæsterne kan overnatte', () => state.b.some((b) => b.t === 'hotel' || b.t === 'grand')],
  ['Byg en restaurant', () => state.b.some((b) => b.t === 'restaurant')],
  ['Byg en redningsstation til uheldene', () => state.b.some((b) => b.t === 'redning')],
  ['Giv gæsterne afterski', () => state.b.some((b) => b.t === 'bar')],
  ['Få alle fire sværhedsgrader', () => new Set(state.pistes.map((p) => p.diff)).size > 3],
  ['Opgradér en lift: tryk på den', () => state.lifts.some((l) => Object.values(l.up).some((n) => n))],
  ['Anlæg en gågade i byen', () => state.paths.length],
  ['Hold dit første stævne', () => state.c.ev0 + state.c.ev1 + state.c.ev2],
  [
    'Byg en gondol eller svævebane',
    () => state.lifts.some((l) => ['go', 'xl'].includes(LIFT_TYPES[l.type].g)),
  ],
  ['Nå 4,5 stjerner', () => state.rep >= 90],
];

byId('tip').onclick = () => {
  if (currentLevel() && !state.done) {
    return openSheet('mål');
  }
  const tx = byId('tip').textContent;
  if (tx.startsWith('Ønske')) {
    return openSheet('ønske');
  }
  if (tx.startsWith('Vind') || tx.startsWith('Sne:')) {
    return openSheet('sæson');
  }
  if (state.vip?.st === 'meldt' && tx.includes(VIP_TYPES[state.vip.k].n)) {
    return openSheet('vip');
  }
  const t = TIPS.find((x) => !x[1]());
  if (!t) {
    return;
  }
  const i = TIPS.indexOf(t);
  if (i === 1) {
    startTool('piste');
  } else {
    if (i === 8) {
      const l = state.lifts[0];
      cameraView.x = l.a[0];
      cameraView.z = l.a[1];
      return openSheet('obj', l);
    }
    if (i === 10) {
      return openSheet('stævne');
    }
    buildTab =
      i === 0 || i === 11
        ? 'lift'
        : i === 7
          ? 'løj'
          : i === 2 || i === 5
            ? 'drift'
            : i === 9
              ? 'vej'
              : 'hus';
    if (i === 0) {
      liftGroupTab = 'ch';
    }
    if (i === 11) {
      liftGroupTab = 'go';
    }
    openSheet(i === 12 ? 'gst' : 'bld');
  }
};

// Opdaterer penge, gæster, stjerner, ur, vejr og rådet på skærmen og tjekker banens mål.
function updateHud() {
  byId('hM').textContent = state.mode === 'fri' ? 'Uendelig' : formatShort(state.money);
  byId('hM').className = state.money < 0 && state.mode !== 'fri' ? 'neg' : '';
  byId('hG').textContent = guests.length;
  byId('hR').textContent = (state.rep / 20).toLocaleString('da-DK', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const hour = state.h | 0;
  const minutes = (((state.h - hour) * 6) | 0) * 10;
  byId('hT').textContent =
    `${DAYS[(state.day - 1) % 7]} ${String(hour).padStart(2, 0)}.${String(minutes).padStart(2, '0')}`;
  const weatherIcon = state.h > 19 || state.h < 6.5 ? 'moon' : WEATHER_TYPES[state.wx].ic;
  if (byId('hW')._i !== weatherIcon) {
    byId('hW').innerHTML = iconSvg(weatherIcon);
    byId('hW')._i = weatherIcon;
  }
  const level = currentLevel();
  if (level && !state.done && playing) {
    if (level.g.every((q) => goalProgress(q)[2]) && !tool) {
      state.done = earnedMedal();
      state.dage = daysUsed();
      if (state.done > (medals[state.slot] || 0)) {
        medals[state.slot] = state.done;
        saveMedals();
      }
      fireworkTime = 14;
      Lyd.fx('sejr');
      openSheet('sejr');
      saveGame(true);
    }
  }
  const openGoal = level && !state.done ? level.g.find((q) => !goalProgress(q)[2]) : null;
  const nextTip = TIPS.find((x) => !x[1]());
  const tipText = openGoal
    ? `Mål ${level.g.filter((q) => goalProgress(q)[2]).length + 1} af ${level.g.length}: ${openGoal[0]} (${formatGoal(openGoal, goalProgress(openGoal)[0])})`
    : state.h > 6 && state.h < 21 && (buriedLifts().length || state.vejsne > 0)
      ? buriedLifts().length
        ? `Sne: ${buriedLifts().length} ${buriedLifts().length > 1 ? 'lifte' : 'lift'} skal graves fri`
        : 'Sne: vejen skal ryddes, før bussen kan komme'
      : state.lifts.some((l) => l.vindluk) && state.h > 8 && state.h < 20
        ? `Vind ${formatNumber(windSpeed())} m/s: ${state.lifts.filter((l) => l.vindluk).length} ${state.lifts.filter((l) => l.vindluk).length > 1 ? 'lifte' : 'lift'} holder stille`
        : state.vip?.st === 'meldt'
          ? `${state.day >= state.vip.dag ? 'I dag' : 'I morgen'} kommer ${VIP_TYPES[state.vip.k].n}`
          : state.ons?.length && ((animationTime / 12) | 0) % 2
            ? `Ønske: ${state.ons[((animationTime / 24) | 0) % state.ons.length].t}. Tryk her for hjælp`
            : nextTip
              ? 'Næste: ' + nextTip[0]
              : '';
  if (byId('tip').textContent !== tipText) {
    byId('tip').textContent = tipText;
  }
  if (sheet && !sheetBusy) {
    renderSheet();
  }
  updateFollowPanel();
}

// Musik og lyde passer til tid, sted og det, man kigger på
// Vælger musik og lydstyrker ud fra tid, vejr og det, man kigger på.
function updateSound() {
  const hour = state.h;
  const seasonPart = phase().k;
  const nearTown = distanceBetween(cameraView.x, cameraView.z, 5, 70) < 70;
  const closeness = clamp(1 - (cameraView.dist - 40) / 260);
  const liftVolume = state.lifts.reduce(
    (a, l) =>
      Math.max(
        a,
        l.broken > 0 || hour < 8 || hour > liftClosingHour(l)
          ? 0
          : 1 -
              Math.min(
                distanceBetween(cameraView.x, cameraView.z, ...l.a),
                distanceBetween(cameraView.x, cameraView.z, ...l.b),
                distanceBetween(cameraView.x, cameraView.z, (l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2),
              ) /
                60,
      ),
    0,
  );
  const nearbyGuests = guests.filter(
    (g) => g.vis && distanceBetween(g.x, g.z, cameraView.x, cameraView.z) < 45,
  );
  const helicopter = movers.find((m) => m.k === 'heli');
  const barIsBusy = state.b.some((b) => b.t === 'bar' && b.in > 2) && hour > 15 && hour < 22.5;
  Lyd.set({
    mood: !playing
      ? 'dag'
      : seasonPart === 'jul'
        ? 'jul'
        : barIsBusy && nearTown && cameraView.dist < 140
          ? 'fest'
          : hour > 18.5 || hour < 6.5
            ? 'aften'
            : seasonPart === 'påske'
              ? 'påske'
              : seasonPart === 'vinter'
                ? 'fest'
                : 'dag',
    wind: isWindy() ? 0.5 : isSnowing() ? 0.08 : 0,
    lift: clamp(liftVolume) * closeness * (cameraView.dist < 150 ? 1 : 0.3),
    crowd: clamp(nearbyGuests.length / 22) * closeness,
    bird: hour > 7.5 && hour < 18 && !isWindy() && !nearTown ? closeness : 0,
    heli: helicopter
      ? clamp(1 - distanceBetween(helicopter.x, helicopter.z, cameraView.x, cameraView.z) / 150)
      : 0,
    ...(isPaused() ? { wind: 0, lift: 0, crowd: 0, bird: 0, heli: 0 } : {}),
  });
  if (
    playing &&
    speed &&
    cameraView.dist < 75 &&
    Math.random() < 0.09 &&
    nearbyGuests.some((g) => g.st === 'ski' && g.sk > 1)
  ) {
    Lyd.fx('sus', 0.5);
  }
}

// Spiller en af tre små lyde: køb, byg eller riv ned.
const beep = (f) => Lyd.fx(f > 600 ? 'køb' : f > 500 ? 'byg' : 'riv');
