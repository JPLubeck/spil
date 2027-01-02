/*
  Byg på samme bjerg, eller kæmp på hver sit. Den, der lavede rummet, er vært og styrer tid, penge, vejr og gæster.
  Feltet k i en besked fortæller, hvad den er:
  fuld: hele bjerget (p spillet, n tingenes numre, navn). klar?: en gæst beder værten om hele bjerget.
  æ: ændringer, hvor u er ting (i nummer, k slags, o tingen eller tom, hvis den er revet ned), og s er indstillinger.
  t: værtens hurtige status (m penge, d dag, h klokken, wx vejr, l lifte, q løjper). g: regnskab, ansatte, klager og stævner (o).
  kr: en gæst har brugt eller tjent penge (n hvad, v beløb). ord: en kort tekst til gæsterne (t teksten, c farven).
  fix: en lift er repareret. åbn: en løjpe er ryddet for en lavine. rydf: grav denne lift fri først (i er tingens nummer).
  her: hvor en spiller kigger (x, z). start: en dyst begynder (bjerg, dage, maal, vejr).
  tal: stillingen i en dyst (n navn, d dag, v tal, f færdig).
*/

// Snetoppen for flere: byg sammen på samme bjerg, eller kæmp om det bedste skisted
// Oplysninger om det fælles spil, eller tom når man spiller alene.
var SAM = null;

// Vejret dag for dag i en dyst, så alle får det samme.
var SAMVEJR = null;

// Alt om at spille flere: byg på samme bjerg, eller kæmp på hver sit.
const multiplayer = (() => {
  const network = lavNet({ praefiks: 'snetoppen-v1-', max: 4 });
  const ROOM_KEY = 'snetoppen-rum';
  const DAY_CHOICES = [5, 10, 20];
  // De to mål i en dyst: flest gæster eller største formue.
  const CONTEST_GOALS = {
    gst: {
      n: 'Flest gæster',
      e: (v) => formatNumber(v) + ' gæster',
      f: () => state.total,
      i: 'Den, der har haft flest gæster i alt, vinder.',
    },
    kr: {
      n: 'Største formue',
      e: (v) => formatKr(v),
      f: () =>
        state.money -
        state.loan +
        [...state.lifts, ...state.pistes, ...state.b, ...state.paths].reduce(
          (a, o) => a + (resaleValue(o) || 0),
          0,
        ),
      i: 'Penge minus lån plus det, dine bygninger kan sælges for.',
    },
  };
  // Er sand, mens spillet selv regner, så det kan skelnes fra spillerens egne tryk.
  let insideSimulation = false;
  // Er sand, mens ændringer fra andre bygges ind, så de ikke betales eller sendes igen.
  let applyingRemote = false;
  let drawRoomFields = null;
  let playMode = 'sammen';
  let contestDays = 5;
  let contestGoal = 'gst';
  let contestResort = 'arlberg';
  // Det seneste, man har hørt om hver af de andre: stilling eller sted på bjerget.
  let playerInfo = new Map();
  // Sådan så hver ting ud, sidst den blev sendt eller modtaget.
  let knownItems = new Map();
  // Sådan stod de fælles indstillinger, sidst de blev sendt eller modtaget.
  let knownSettings = {};
  let tickCounters = { d: 0, t: 0, l: 0, v: 0 };
  let knownBaseKey = '';
  let contestOver = false;
  let itemCounter = 0;
  // Er sand for den, der bygger med i en andens rum.
  const isGuest = () => SAM?.form === 'sammen' && !network.vaert;
  // Er sand, når man bygger på det samme bjerg.
  const isTogether = () => SAM?.form === 'sammen';
  // Er sand, når man kæmper mod hinanden på hver sit bjerg.
  const isContest = () => SAM?.form === 'dyst';
  // Giver en ting et nummer, der er ens på alle skærme.
  const newItemId = () =>
    network.id.slice(0, 6) + (++itemCounter).toString(36) + Date.now().toString(36).slice(-4);
  // Hvad er en ting, set fra netværket
  const ITEM_LISTS = {
    lift: () => state.lifts,
    piste: () => state.pistes,
    vej: () => state.paths,
    b: () => state.b,
  };
  const roundTo3 = (v) => Math.round(v * 1000) / 1000;
  const roundPoints = (p) => p.map((q) => [roundTo3(q[0]), roundTo3(q[1])]);
  // Pakker en lift, løjpe, vej eller bygning, så den kan sendes til de andre.
  const packItem = {
    lift: (l) => ({
      type: l.type,
      a: roundPoints([l.a])[0],
      b: roundPoints([l.b])[0],
      name: l.name,
      up: l.up,
      trods: l.trods || 0,
      look: l.look || null,
    }),
    piste: (p) => ({ pts: roundPoints(p.pts), name: p.name, up: p.up, t: p.t || '', mtb: p.mtb ? 1 : 0 }),
    vej: (p) => ({ t: p.t, pts: roundPoints(p.pts), kryds: p.kryds || '' }),
    b: (b) => ({
      t: b.t,
      x: roundTo3(b.x),
      z: roundTo3(b.z),
      r: roundTo3(b.r),
      up: b.up,
      look: b.look || null,
    }),
  };
  const toJson = (o) => JSON.stringify(o);
  // De indstillinger, som alle på bjerget deler, fx ansatte og priser.
  const SYNCED_SETTINGS = ['staff', 'auto', 'p', 'mode', 'loan', 'flad', 'uh', 'prep'];
  const specialSettings = {
    kn: () => Object.fromEntries(Object.entries(state.kn || {}).map(([k, v]) => [k, v.l || 0])),
  };
  // Læser en af de indstillinger, som alle skærme deler.
  const settingValue = (k) => (k === 'kn' ? specialSettings.kn() : (state[k] ?? null));
  // Husker, hvordan alt ser ud nu, så kun senere ændringer bliver sendt.
  function rememberEverything() {
    knownItems = new Map();
    for (const k in ITEM_LISTS) {
      for (const o of ITEM_LISTS[k]()) {
        o.nid = o.nid || newItemId();
        knownItems.set(o.nid, k + toJson(packItem[k](o)));
      }
    }
    knownSettings = {};
    for (const k of [...SYNCED_SETTINGS, 'kn']) {
      knownSettings[k] = toJson(settingValue(k));
    }
    knownSettings.speed = speed;
    knownBaseKey = currentBaseKey();
  }
  // Samler områder, årstid og skitog, som kræver, at hele spillet sendes igen.
  const currentBaseKey = () => toJson([state.omr || [], state.sæ, state.tog || 0, state.togx || 0]);
  // Alle tings numre i samme rækkefølge som i spillet.
  const allItemIds = () =>
    Object.fromEntries(Object.keys(ITEM_LISTS).map((k) => [k, ITEM_LISTS[k]().map((o) => o.nid)]));
  // Ændringer på denne skærm, siden der sidst blev kigget
  // Finder det, der er bygget, ændret eller revet ned siden sidst.
  function collectChanges() {
    const changedItems = [];
    const seenIds = new Set();
    for (const k in ITEM_LISTS) {
      for (const o of ITEM_LISTS[k]()) {
        const isNew = !o.nid;
        if (isNew) {
          o.nid = newItemId();
        }
        seenIds.add(o.nid);
        const s = k + toJson(packItem[k](o));
        if (knownItems.get(o.nid) !== s) {
          knownItems.set(o.nid, s);
          changedItems.push({ i: o.nid, k, o: packItem[k](o) });
        }
      }
    }
    for (const i of [...knownItems.keys()]) {
      if (!seenIds.has(i)) {
        knownItems.delete(i);
        changedItems.push({ i, o: null });
      }
    }
    const changedSettings = {};
    for (const k of [...SYNCED_SETTINGS, 'kn']) {
      const s = toJson(settingValue(k));
      if (s !== knownSettings[k]) {
        knownSettings[k] = s;
        changedSettings[k] = settingValue(k);
      }
    }
    if (speed !== knownSettings.speed) {
      knownSettings.speed = speed;
      changedSettings.speed = speed;
    }
    return changedItems.length || Object.keys(changedSettings).length
      ? { k: 'æ', u: changedItems, s: changedSettings }
      : null;
  }
  // Sender egne ændringer, eller hele spillet når værten har ændret noget stort.
  const sendChanges = () => {
    if (!isTogether() || network.st !== 'klar' || !playing) {
      return;
    }
    if (network.vaert && currentBaseKey() !== knownBaseKey) {
      rememberEverything();
      return sendWholeGame();
    }
    const d = collectChanges();
    if (d) {
      network.send(d);
    }
  };
  // Finder en lift, løjpe, vej eller bygning ud fra dens nummer.
  const findItem = (i) => {
    for (const k in ITEM_LISTS) {
      const o = ITEM_LISTS[k]().find((o) => o.nid === i);
      if (o) {
        return [k, o];
      }
    }
    return null;
  };
  // Tjekker, at en modtaget række punkter er rigtige tal.
  const validPoints = (p) =>
    Array.isArray(p) &&
    p.length > 1 &&
    p.length < 400 &&
    p.every((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]));
  // Tjekker, at en modtaget ting kan bygges, før den bruges.
  const validItem = (k, o) =>
    k === 'lift'
      ? LIFT_TYPES[o.type] && validPoints([o.a, o.b])
      : k === 'piste'
        ? validPoints(o.pts)
        : k === 'vej'
          ? PATH_TYPES[o.t] && validPoints(o.pts)
          : k === 'b'
            ? BUILDING_TYPES[o.t] && [o.x, o.z, o.r].every(Number.isFinite)
            : false;
  // Bygger, retter eller river ned på denne skærm, når en anden har gjort det.
  function applyChanges(d, senderId) {
    const ownChanges = collectChanges();
    if (ownChanges) {
      network.send(ownChanges);
    }
    applyingRemote = true;
    let newItem = null;
    let needsRebuild = false;
    try {
      for (const q of Array.isArray(d.u) ? d.u.slice(0, 500) : []) {
        const f = findItem(q.i);
        if (!q.o) {
          if (f) {
            const o = f[1];
            if (selected === o) {
              closeSheet();
            }
            if (tool?.edit === o) {
              endTool();
            }
            demolish(o);
          }
          continue;
        }
        if (!validItem(q.k, q.o)) {
          continue;
        }
        needsRebuild = true;
        const o = q.o;
        if (!f) {
          let n;
          if (q.k === 'lift') {
            n = addLift(o);
          } else if (q.k === 'piste') {
            n = addPiste(o);
          } else if (q.k === 'vej') {
            n = addPath(o);
          } else {
            n = addBuilding(o);
          }
          n.nid = String(q.i);
          newItem = n;
          continue;
        }
        const g = f[1];
        if (tool?.edit === g) {
          endTool();
        }
        if (q.k === 'lift') {
          Object.assign(g, {
            type: o.type,
            a: o.a,
            b: o.b,
            name: o.name,
            up: { ...o.up },
            trods: o.trods,
            look: o.look,
          });
          rebuildLift(g);
        } else if (q.k === 'piste') {
          Object.assign(g, { pts: o.pts, name: o.name, up: { ...o.up } });
          Object.assign(g, samplePiste(g.pts));
          setBounds(g);
          for (const h of guests) {
            if (h.piste === g) {
              h.piste = null;
              h.st = 'idle';
              h.t = 0;
            }
          }
          refreshPiste(g);
        } else if (q.k === 'vej') {
          Object.assign(g, { t: o.t, w: PATH_TYPES[o.t].w, pts: o.pts, kryds: CROSSING_PRICE[o.kryds] ? o.kryds : '' }, samplePiste(o.pts));
          setBounds(g);
          drawnStreetsKey = '';
        } else {
          for (const h of guests) {
            if (h.b === g) {
              h.x = o.x;
              h.z = o.z;
            }
          }
          Object.assign(g, { t: o.t, x: o.x, z: o.z, r: o.r, up: { ...o.up }, look: o.look });
          trimBeds(g);
          buildBuildingMesh(g);
        }
      }
      const s = d.s || {};
      for (const k of SYNCED_SETTINGS) {
        if (k in s) {
          if (k === 'staff' || k === 'p') {
            if (s[k]) {
              state[k] = { ...state[k], ...s[k] };
            }
          } else if (k === 'flad') {
            state.flad = s.flad || undefined;
            for (const l of state.lifts) {
              l.nyT = 1;
            }
            needsRebuild = true;
          } else {
            state[k] = s[k];
          }
        }
      }
      if (s.kn) {
        state.kn = state.kn || {};
        for (const k in s.kn) {
          if (EXTRA_SALES[k]) {
            state.kn[k] = { ...state.kn[k], l: +s.kn[k] || 0 };
          }
        }
      }
      if ('speed' in s && [0, 1, 2, 5].includes(s.speed)) {
        speed = s.speed;
        updateSpeedButtons();
      }
      if (needsRebuild) {
        refreshNetwork();
        planDay();
      }
      syncStaffList();
    } catch (e) {
      console.error(e);
    }
    applyingRemote = false;
    // Det modtagne er nu kendt og skal ikke sendes tilbage
    for (const k in ITEM_LISTS) {
      for (const o of ITEM_LISTS[k]()) {
        if (o.nid) {
          knownItems.set(o.nid, k + toJson(packItem[k](o)));
        }
      }
    }
    for (const i of [...knownItems.keys()]) {
      if (!findItem(i)) {
        knownItems.delete(i);
      }
    }
    for (const k of [...SYNCED_SETTINGS, 'kn']) {
      knownSettings[k] = toJson(settingValue(k));
    }
    knownSettings.speed = speed;
    if (newItem && senderId) {
      originalToast(`${network.folk.get(senderId) || 'En anden'} har bygget ${nameOf(newItem)}`);
    }
    if (sheet) {
      renderSheet();
    }
  }
  // Hele bjerget
  // Sender hele bjerget til alle eller til én spiller.
  const sendWholeGame = (recipientId) =>
    network.send(
      { k: 'fuld', p: packGame(), n: allItemIds(), speed, navn: saveNameOf(state.slot) },
      { til: recipientId },
    );
  // Tager imod hele bjerget fra værten og åbner det.
  function receiveWholeGame(d) {
    if (!d.p || d.p.v !== 1 || !RESORTS[d.p.id]) {
      return;
    }
    const wasPlaying = playing && SAM;
    const v = {
      x: cameraView.x,
      z: cameraView.z,
      dist: cameraView.dist,
      yaw: cameraView.yaw,
      pitch: cameraView.pitch,
    };
    SAM = { v: () => network.vaert, form: 'sammen', bjerg: d.p.id, navn: navnRen(d.navn) };
    applyingRemote = true;
    try {
      if (tool) {
        endTool();
      }
      closeSheet();
      if (wasPlaying) {
        loadGame(d.p.id, d.p);
        playing = true;
        Object.assign(cameraView, v);
      } else {
        startGame(d.p.id, d.p);
      }
    } finally {
      applyingRemote = false;
    }
    for (const k in ITEM_LISTS) {
      const L = ITEM_LISTS[k]();
      const n = d.n?.[k] || [];
      L.forEach((o, i) => {
        o.nid = n[i] || newItemId();
      });
    }
    speed = [0, 1, 2, 5].includes(d.speed) ? d.speed : 1;
    updateSpeedButtons();
    rememberEverything();
    closeRoomPanel();
    rememberRoom();
    if (!wasPlaying) {
      originalToast('Du er med på bjerget. Alt, I bygger, kan I begge se');
    }
    updateRoomButton();
  }
  // Det, værten bestemmer: tid, penge, vejr og drift
  // Samler værtens penge, tid, vejr, lifte og løjper i en kort besked.
  const hostStatus = () => ({
    k: 't',
    m: Math.round(state.money),
    d: state.day,
    h: roundTo3(state.h),
    wx: state.wx,
    nwx: state.nwx,
    før: state.før,
    snow: roundTo3(state.snow),
    sl: state.sl,
    rep: roundTo3(state.rep),
    fare: state.fare,
    nys: state.nys,
    vs: state.vejsne || 0,
    tot: state.total,
    l: state.lifts.map((l) => [
      l.nid,
      l.broken > 0 ? roundTo3(l.broken) : 0,
      roundTo3(l.wear || 0),
      roundTo3(l.sne || 0),
    ]),
    q: state.pistes.map((p) => [p.nid, Math.round(p.q), p.lav || null, p.luk ? 1 : 0, p.sne || 0]),
  });
  // Samler det, der ændrer sig langsomt: regnskab, ansatte, klager og stævner.
  const hostDetails = () => ({
    k: 'g',
    o: JSON.parse(
      toJson({
        today: state.today,
        yest: state.yest,
        hist: state.hist,
        say: state.say,
        c: state.c,
        s0: state.s0,
        last: state.last || null,
        folk: state.folk,
        ev: state.ev,
        rek: state.rek || [],
        rekH: state.rekH || {},
        team: state.team,
        d0: state.d0,
        n: state.n,
      }),
    ),
  });
  // Retter gæstens spil til efter værtens penge, tid, vejr, lifte og løjper.
  function applyHostStatus(d) {
    const oldDay = state.day;
    const oldWeather = state.wx;
    const oldRoadSnow = state.vejsne || 0;
    const oldSnowLine = state.sl;
    state.money = +d.m;
    state.rep = +d.rep;
    state.total = +d.tot;
    state.snow = +d.snow;
    state.sl = d.sl;
    state.fare = d.fare;
    state.nys = d.nys;
    state.nwx = d.nwx;
    state.før = d.før;
    state.vejsne = +d.vs;
    if (WEATHER_TYPES[d.wx]) {
      state.wx = d.wx;
    }
    state.day = d.d | 0;
    let e = d.h - state.h;
    if (e > 12) {
      e -= 24;
    }
    if (e < -12) {
      e += 24;
    }
    if (Math.abs(e) > 0.12) {
      state.h = d.h;
    }
    const L = new Map(state.lifts.map((l) => [l.nid, l]));
    const pistesById = new Map(state.pistes.map((p) => [p.nid, p]));
    let snowChanged = false;
    let closedChanged = false;
    for (const [i, b, w, s] of d.l || []) {
      const l = L.get(i);
      if (!l) {
        continue;
      }
      l.broken = b;
      if (!b) {
        l.sent = false;
      }
      l.wear = w;
      if (l.sne > 0 !== s > 0) {
        snowChanged = true;
      }
      l.sne = s;
    }
    for (const [i, q, lav, closedFlag, sp] of d.q || []) {
      const p = pistesById.get(i);
      if (!p) {
        continue;
      }
      p.q = q;
      if (!!p.luk !== !!closedFlag) {
        closedChanged = true;
      }
      p.lav = lav;
      p.luk = !!closedFlag;
      p.sne = sp || undefined;
    }
    if (oldDay !== state.day || oldWeather !== state.wx || oldSnowLine !== state.sl || closedChanged) {
      applyingRemote = true;
      try {
        checkSnowCover(true);
        planDay();
        if (oldDay !== state.day) {
          decorate();
        }
      } finally {
        applyingRemote = false;
      }
      for (const k of [...SYNCED_SETTINGS, 'kn']) {
        knownSettings[k] = toJson(settingValue(k));
      }
    }
    if (oldRoadSnow > 0 !== state.vejsne > 0) {
      buildRoadSnow();
    }
    if (snowChanged || closedChanged) {
      debrisDirty = true;
    }
  }
  // Beskeder
  network.paa.besked = (f, d) => {
    if (!d || typeof d !== 'object') {
      return;
    }
    try {
      if (d.k === 'start' && !network.vaert && f === network.vaertId && !SAM) {
        return startContest(d);
      }
      if (d.k === 'fuld' && !network.vaert && f === network.vaertId) {
        return receiveWholeGame(d);
      }
      if (d.k === 'tal') {
        playerInfo.set(f, { n: network.folk.get(f) || navnRen(d.n), d: d.d | 0, v: +d.v || 0, f: !!d.f });
        updateRoomButton();
        if (contestOver) {
          showContestResult();
        }
        return;
      }
      if (d.k === 'klar?' && network.vaert) {
        if (isTogether() && playing) {
          sendWholeGame(f);
        }
        return;
      }
      if (!isTogether() || !playing) {
        return;
      }
      if (d.k === 'æ') {
        return applyChanges(d, f);
      }
      if (d.k === 'her') {
        playerInfo.set(f, { n: network.folk.get(f), x: +d.x || 0, z: +d.z || 0 });
        return;
      }
      if (network.vaert) {
        if (d.k === 'kr') {
          const v = +d.v || 0;
          state.money += v;
          state.today[String(d.n).slice(0, 30)] = (state.today[String(d.n).slice(0, 30)] || 0) + v;
        } else if (d.k === 'fix') {
          const l = findItem(d.i)?.[1];
          if (l) {
            l.broken = 0;
            l.wear = 0;
            l.sent = false;
          }
        } else if (d.k === 'åbn') {
          const p = findItem(d.i)?.[1];
          if (p?.lav) {
            reopenPiste(p);
          }
        } else if (d.k === 'rydf') {
          const l = findItem(d.i)?.[1];
          if (l) {
            state.rydF = l.name;
          }
        }
        return;
      }
      if (f !== network.vaertId) {
        return;
      }
      if (d.k === 't') {
        applyHostStatus(d);
      } else if (d.k === 'g') {
        const o = d.o || {};
        for (const k of [
          'today',
          'yest',
          'hist',
          'say',
          'c',
          's0',
          'last',
          'folk',
          'ev',
          'rek',
          'rekH',
          'team',
          'd0',
          'n',
        ]) {
          if (k in o) {
            state[k] = o[k];
          }
        }
      } else if (d.k === 'ord') {
        originalToast(String(d.t).slice(0, 220), d.c === 'bad' ? 'bad' : '');
      }
    } catch (e) {
      console.error(e);
    }
  };
  network.paa.skift = () => {
    updateRoomPanel();
    updateRoomButton();
  };
  network.paa.ind = (id, n) => {
    if (SAM) {
      originalToast(n + ' er med nu');
    }
    if (network.vaert && isTogether() && playing) {
      setTimeout(() => sendWholeGame(id), 200);
    } else if (network.vaert && isContest()) {
      network.send({ k: 'start', igen: 1, ...SAM.o }, { til: id });
    }
  };
  network.paa.inde = () => {
    if (isTogether()) {
      network.send({ k: 'klar?' }, { til: network.vaertId });
    }
  };
  network.paa.ud = (id, n) => {
    if (isTogether()) {
      playerInfo.delete(id);
    }
    if (SAM) {
      originalToast((n || 'En spiller') + ' er gået');
    }
    updateRoomButton();
  };
  network.paa.lukket = () => {
    if (isTogether()) {
      saveOwnCopy();
      resetSession();
      originalToast('Rummet er lukket. Du har fået en kopi af bjerget, som du kan spille videre på');
    } else if (isContest()) {
      originalToast('Forbindelsen er væk. Du kan bygge videre alene');
    }
    updateRoomButton();
    updateRoomPanel();
  };
  // Gemmer en kopi af det fælles bjerg hos gæsten, hvis der er en ledig plads.
  function saveOwnCopy() {
    if (!isGuest()) {
      return;
    }
    const s = firstFreeSlot(SAM.bjerg);
    if (!s) {
      return;
    }
    const o = packGame();
    o.slot = s;
    o.navn = ('Fra ' + (SAM.navn || 'rummet')).slice(0, 24);
    try {
      localStorage.setItem(storageKey(s), JSON.stringify(o));
      state.slot = s;
      pickedSlot = s;
    } catch {}
  }
  // Gå ud af rummet
  // Glemmer det fælles spil og rummet.
  function resetSession() {
    SAM = null;
    SAMVEJR = null;
    contestOver = false;
    playerInfo = new Map();
    knownItems = new Map();
    try {
      localStorage.removeItem(ROOM_KEY);
    } catch {}
    updateRoomButton();
  }
  // Går ud af rummet og gemmer bjerget, så man kan bygge videre alene.
  function leaveRoom() {
    const d = isContest();
    const g = isGuest();
    if (d && playing) {
      const s = firstFreeSlot(SAM.bjerg);
      if (s) {
        const o = packGame();
        o.slot = s;
        o.navn = 'Fra dysten';
        try {
          localStorage.setItem(storageKey(s), JSON.stringify(o));
        } catch {}
        state.slot = s;
        pickedSlot = s;
      }
    } else if (g) {
      saveOwnCopy();
    }
    resetSession();
    network.forlad();
    closeRoomPanel();
    if (playing && (d || g)) {
      toast('Du bygger nu videre alene. Bjerget er gemt i din liste');
    }
  }
  network.paa.gaa = leaveRoom;
  // Husker rummet, så man kan komme ind igen, hvis siden lukkes.
  const rememberRoom = () => {
    try {
      localStorage.setItem(
        ROOM_KEY,
        toJson({
          kode: network.kode,
          id: network.id,
          vaert: network.vaert,
          form: SAM.form,
          slot: state.slot,
          o: SAM.o || null,
          t: Date.now(),
          bjerg: SAM.bjerg,
        }),
      );
    } catch {}
  };
  // Start
  // Starter det valgte bjerg for alle i rummet.
  function startTogether() {
    const o = newestSave(pickedSlot);
    SAM = { v: () => network.vaert, form: 'sammen', bjerg: resortOfSlot(pickedSlot) };
    startGame(pickedSlot, o);
    rememberEverything();
    rememberRoom();
    closeRoomPanel();
    sendWholeGame();
    updateRoomButton();
    originalToast('I bygger nu på det samme bjerg');
  }
  // Starter en dyst med samme bjerg, vejr og mål for alle.
  function startContest(d, savedContest) {
    const o = {
      bjerg: RESORTS[d.bjerg] ? d.bjerg : 'arlberg',
      dage: DAY_CHOICES.includes(d.dage) ? d.dage : 5,
      maal: CONTEST_GOALS[d.maal] ? d.maal : 'gst',
      vejr: (Array.isArray(d.vejr) ? d.vejr : []).slice(0, 60).map((w) => (WEATHER_TYPES[w] ? w : 'sol')),
    };
    SAM = { v: () => network.vaert, form: 'dyst', bjerg: o.bjerg, o };
    SAMVEJR = o.vejr;
    contestOver = false;
    playerInfo = new Map();
    startGame(o.bjerg, savedContest || null);
    state.mode = 'let';
    if (!savedContest) {
      state.nwx = o.vejr[state.day + 1] || state.nwx;
    }
    rememberRoom();
    closeRoomPanel();
    updateRoomButton();
    if (!savedContest) {
      originalToast(`Dysten er i gang: ${CONTEST_GOALS[o.maal].n.toLowerCase()} efter ${o.dage} dage`);
    }
  }
  // Trækker vejret til dysten og sender start til de andre.
  function launchContest() {
    const v = [];
    for (let i = 0; i < 40; i++) {
      v.push(rollWeather(Math.max(1, i)));
    }
    const o = { bjerg: contestResort, dage: contestDays, maal: contestGoal, vejr: v };
    startContest(o);
    network.send({ k: 'start', ...o });
  }
  // Ændringer i spillets egne funktioner
  const originalSimulate = simulate;
  simulate = (dt) => {
    if (contestOver) {
      dt = 0;
    }
    insideSimulation = true;
    try {
      originalSimulate(dt);
    } finally {
      insideSimulation = false;
    }
  };
  const originalToast = toast;
  toast = (t, c, a) => {
    if (applyingRemote) {
      return;
    }
    if (insideSimulation && isGuest()) {
      return;
    }
    if (insideSimulation && isTogether() && !a) {
      network.send({ k: 'ord', t, c: c || '' });
    }
    originalToast(t, c, a);
  };
  const originalOpenSheet = openSheet;
  openSheet = (k, o) => {
    if (insideSimulation && isGuest()) {
      return;
    }
    originalOpenSheet(k, o);
  };
  const originalSave = saveGame;
  saveGame = (now) => {
    if (!SAM) {
      return originalSave(now);
    }
    if (isGuest()) {
      return;
    }
    if (isContest()) {
      if (playing && state) {
        try {
          localStorage.setItem('snetoppen-dyst', JSON.stringify(packGame()));
        } catch {}
      }
      return;
    }
    originalSave(now);
  };
  const originalNewDay = newDay;
  newDay = () => {
    if (isGuest()) {
      return;
    }
    originalNewDay();
    if (isContest() && state.day > SAM.o.dage && !contestOver) {
      contestOver = true;
      sendScore();
      saveGame(true);
      showContestResult();
    }
  };
  const originalPlanAvalanches = planAvalanches;
  planAvalanches = () => {
    if (isGuest()) {
      avalancheDayKey = state.slot + state.day;
      avalancheQueue = [];
      return;
    }
    originalPlanAvalanches();
  };
  const originalRaceDay = startEventToday;
  startEventToday = () => {
    if (!isGuest()) {
      originalRaceDay();
    }
  };
  const originalSwitchSeason = endSeasonNow;
  endSeasonNow = () => {
    if (isContest()) {
      return toast('Årstiden kan ikke skiftes i en dyst', 'bad');
    }
    if (isGuest()) {
      return toast(HOST_ONLY_TEXT, 'bad');
    }
    originalSwitchSeason();
  };
  const originalBuyArea = buyArea;
  buyArea = (k) => (isGuest() ? toast(HOST_ONLY_TEXT, 'bad') : originalBuyArea(k));
  const originalTrafficClick = trafficClick;
  trafficClick = (v) =>
    isGuest() && String(v).startsWith('tog') ? toast(HOST_ONLY_TEXT, 'bad') : originalTrafficClick(v);
  const originalShowMenu = showMenu;
  showMenu = () => {
    if (SAM) {
      openRoomPanel();
      return;
    }
    originalShowMenu();
  };
  const HOST_ONLY_TEXT = 'Det kan kun den, der lavede rummet';
  // Udgifter, som kun den, der lavede rummet, må bruge penge på.
  const HOST_ONLY_COSTS = new Set([
    'Reklame',
    'Rivalen',
    'Skishow',
    'Nye områder',
    'Vinter-OL',
    'Kurser',
    'Skihold',
    'Stævner',
    'Særbehandling',
  ]);
  const originalPay = pay;
  const originalEarn = earn;
  pay = (k, v) => {
    if (applyingRemote) {
      return;
    }
    if (!isGuest()) {
      return originalPay(k, v);
    }
    if (insideSimulation) {
      return;
    }
    if (HOST_ONLY_COSTS.has(k)) {
      sheetBusy = false;
      toast(HOST_ONLY_TEXT, 'bad');
      throw new Error('kun værten');
    }
    const m = state.money;
    originalPay(k, v);
    const x = state.money - m;
    if (k === 'Reparationer' && selected?.nid) {
      network.send({ k: 'fix', i: selected.nid });
    }
    if (k === 'Rydning' && selected?.nid) {
      network.send({ k: 'åbn', i: selected.nid });
    }
    if (x) {
      network.send({ k: 'kr', n: k, v: x }, { til: network.vaertId });
    }
  };
  earn = (k, v) => {
    if (applyingRemote) {
      return;
    }
    if (!isGuest()) {
      return originalEarn(k, v);
    }
    if (insideSimulation) {
      return;
    }
    originalEarn(k, v);
    network.send({ k: 'kr', n: k, v }, { til: network.vaertId });
  };
  const originalFetchNewer = fetchNewerSave;
  fetchNewerSave = () => {
    if (!SAM) {
      return originalFetchNewer();
    }
  };
  // Lobby, oversigt og resultat
  const roomPanel = byId('sam');
  // Åbner vinduet Spil sammen.
  function openRoomPanel() {
    roomPanel.hidden = false;
    if (!drawRoomFields) {
      drawRoomFields = rumFelt(byId('samR'), network);
    }
    if (!SAM) {
      contestResort = CAREER_LEVELS[pickedSlot] ? 'arlberg' : resortOfSlot(pickedSlot);
    }
    updateRoomPanel();
  }
  // Lukker vinduet Spil sammen.
  const closeRoomPanel = () => {
    roomPanel.hidden = true;
  };
  // Opdaterer vinduet med rum, valg af spil og startknap.
  function updateRoomPanel() {
    if (!drawRoomFields) {
      return;
    }
    drawRoomFields();
    const k = network.st === 'klar';
    const v = k && network.vaert && !SAM;
    byId('samF').hidden = !v;
    byId('samG').hidden = !(k && !network.vaert && !SAM);
    byId('samG').textContent = 'Vent på, at ' + (network.folk.get(network.vaertId) || 'værten') + ' starter.';
    for (const b of byId('samM').children) {
      b.setAttribute('aria-pressed', b.dataset.f === playMode);
    }
    byId('samS').hidden = playMode !== 'sammen';
    byId('samD').hidden = playMode !== 'dyst';
    if (v) {
      const s = CAREER_LEVELS[pickedSlot] ? null : newestSave(pickedSlot);
      if (CAREER_LEVELS[pickedSlot]) {
        pickedSlot = 'arlberg';
      }
      byId('samS').textContent = s
        ? `I bygger på "${saveNameOf(pickedSlot)}" (${RESORTS[resortOfSlot(pickedSlot)].name}, dag ${s.day}). Luk vinduet for at vælge et andet bjerg.`
        : `I begynder forfra på ${RESORTS[resortOfSlot(pickedSlot)].name}. Luk vinduet for at vælge et andet bjerg.`;
    }
    byId('samB').innerHTML = Object.entries(RESORTS)
      .map(([i, r]) => `<button data-b="${i}" aria-pressed="${i === contestResort}">${r.name}</button>`)
      .join('');
    byId('samDa').innerHTML = DAY_CHOICES.map(
      (n) => `<button data-n="${n}" aria-pressed="${n === contestDays}">${n} dage</button>`,
    ).join('');
    byId('samMa').innerHTML = Object.entries(CONTEST_GOALS)
      .map(([i, m]) => `<button data-g="${i}" aria-pressed="${i === contestGoal}">${m.n}</button>`)
      .join('');
    byId('samI').textContent = CONTEST_GOALS[contestGoal].i;
    byId('samGo').disabled = !network.folk.size;
    byId('samGo').textContent = network.folk.size ? 'Start' : 'Venter på de andre …';
    drawStandings();
    byId('samMe').hidden = !SAM;
    byId('samH').textContent = !SAM
      ? 'Spil sammen'
      : isTogether()
        ? 'Byg sammen'
        : contestOver
          ? 'Resultatet'
          : 'Dyst';
    byId('samR').hidden = contestOver;
    let r = null;
    try {
      r = JSON.parse(localStorage.getItem(ROOM_KEY));
    } catch {}
    byId('samIg').hidden = !(!SAM && network.st === 'ingen' && r && Date.now() - r.t < 432e5);
  }
  // Stiller alle i dysten op med den bedste først.
  const contestRanking = () =>
    [
      { n: network.navn + ' (dig)', d: state.day, v: CONTEST_GOALS[SAM.o.maal].f(), f: contestOver, mig: 1 },
      ...playerInfo.values(),
    ].sort((a, b) => b.v - a.v);
  // Viser stillingen i dysten eller knapper til at finde de andre på bjerget.
  function drawStandings() {
    const e = byId('samT');
    if (isContest() && playing) {
      const L = contestRanking();
      const m = CONTEST_GOALS[SAM.o.maal];
      const everyoneDone = L.every((r) => r.f);
      e.innerHTML = '';
      if (contestOver) {
        const h = document.createElement('p');
        h.className = 'samv';
        h.textContent = everyoneDone
          ? L[0].mig
            ? 'Du vandt!'
            : L[0].n + ' vandt!'
          : 'Du er færdig. Venter på de andre …';
        e.append(h);
      } else {
        const h = document.createElement('p');
        h.textContent = `${m.n} efter ${SAM.o.dage} dage. ${m.i}`;
        e.append(h);
      }
      for (const r of L) {
        const d = document.createElement('div');
        const a = document.createElement('span');
        const b = document.createElement('b');
        d.className = 'ln';
        a.textContent = r.n + (r.f ? ', færdig' : ', dag ' + Math.min(r.d, SAM.o.dage));
        b.textContent = m.e(Math.round(r.v));
        d.append(a, b);
        e.append(d);
      }
    } else if (isTogether() && playing) {
      e.innerHTML = '';
      for (const [i, q] of playerInfo) {
        if (!q.n) {
          continue;
        }
        const d = document.createElement('div');
        const a = document.createElement('span');
        const b = document.createElement('button');
        d.className = 'ln';
        a.textContent = q.n;
        b.textContent = 'Find på bjerget';
        b.onclick = () => {
          cameraView.x = q.x;
          cameraView.z = q.z;
          closeRoomPanel();
        };
        d.append(a, b);
        e.append(d);
      }
    } else {
      e.innerHTML = '';
    }
  }
  // Stopper spillet og viser resultatet af dysten.
  function showContestResult() {
    speed = 0;
    updateSpeedButtons();
    closeSheet();
    openRoomPanel();
  }
  // Opdaterer den lille knap med placering i dysten eller rummets kode.
  function updateRoomButton() {
    const c = byId('samK');
    c.hidden = !SAM || !playing;
    if (c.hidden) {
      return;
    }
    if (isContest()) {
      const L = contestRanking();
      const i = L.findIndex((r) => r.mig) + 1;
      c.textContent = contestOver
        ? 'Dyst: se resultatet'
        : L.length > 1
          ? `Dyst: du er nr. ${i} af ${L.length}. Dag ${Math.min(state.day, SAM.o.dage)} af ${SAM.o.dage}`
          : `Dyst: dag ${state.day} af ${SAM.o.dage}`;
    } else {
      c.textContent =
        network.st === 'klar'
          ? `Sammen: ${network.folk.size + 1} ${network.folk.size ? 'spillere' : 'spiller'}, kode ${network.kode}`
          : network.tekst || 'Forbinder …';
    }
    if (!roomPanel.hidden) {
      drawStandings();
    }
  }
  // Sender egen dag og stilling til de andre i dysten.
  const sendScore = () =>
    network.send({
      k: 'tal',
      n: network.navn,
      d: state.day,
      v: Math.round(CONTEST_GOALS[SAM.o.maal].f()),
      f: contestOver ? 1 : 0,
    });
  byId('samX').onclick = () => {
    closeRoomPanel();
    if (!SAM && network.st !== 'ingen') {
      network.forlad();
    }
  };
  byId('samO').onclick = () => openRoomPanel();
  byId('samK').onclick = () => openRoomPanel();
  byId('samGo').onclick = () => (playMode === 'dyst' ? launchContest() : startTogether());
  byId('samMe').onclick = () => {
    leaveRoom();
    originalShowMenu();
  };
  byId('samM').onclick = (e) => {
    const b = e.target.closest('button');
    if (b) {
      playMode = b.dataset.f;
      updateRoomPanel();
    }
  };
  byId('samD').onclick = (e) => {
    const d = e.target.closest('button')?.dataset;
    if (!d) {
      return;
    }
    if (d.b) {
      contestResort = d.b;
    }
    if (d.n) {
      contestDays = +d.n;
    }
    if (d.g) {
      contestGoal = d.g;
    }
    updateRoomPanel();
  };
  byId('samIg').onclick = () => {
    let r;
    try {
      r = JSON.parse(localStorage.getItem(ROOM_KEY));
    } catch {}
    if (!r) {
      return;
    }
    network.id = r.id;
    if (r.form === 'dyst') {
      let o = null;
      try {
        o = JSON.parse(localStorage.getItem('snetoppen-dyst'));
      } catch {}
      startContest(r.o, o);
      if (state.day > SAM.o.dage) {
        contestOver = true;
        showContestResult();
      }
    } else if (r.vaert) {
      SAM = { v: () => network.vaert, form: 'sammen', bjerg: r.bjerg };
      startGame(r.slot, newestSave(r.slot));
      rememberEverything();
      closeRoomPanel();
    } else {
      SAM = { v: () => network.vaert, form: 'sammen', bjerg: r.bjerg };
    }
    r.vaert ? network.lav(r.kode) : network.ind(r.kode, true);
    updateRoomPanel();
    updateRoomButton();
  };
  // Fast takt
  setInterval(() => {
    if (!SAM || !playing || !state) {
      return;
    }
    if (isContest()) {
      if (state.mode !== 'let') {
        state.mode = 'let';
        originalToast('Sværhedsgraden er låst i en dyst');
      }
      updateRoomButton();
      if (network.st === 'klar' && ++tickCounters.v % 3 === 0) {
        sendScore();
      }
      return;
    }
    if (network.st !== 'klar') {
      return updateRoomButton();
    }
    sendChanges();
    if (++tickCounters.t % 2 === 0) {
      network.send({ k: 'her', x: Math.round(cameraView.x), z: Math.round(cameraView.z) }, { let: true });
      if (network.vaert) {
        network.send(hostStatus(), { let: true });
      }
    }
    if (network.vaert && tickCounters.t % 12 === 0) {
      network.send(hostDetails(), { let: true });
    }
    if (tickCounters.t % 4 === 0) {
      updateRoomButton();
    }
  }, 400);
  updateRoomPanel();
  return {
    N: network,
    get form() {
      return playMode;
    },
    find: findItem,
    ændret: collectChanges,
    kendt: () => knownItems,
    forlad: leaveRoom,
    luk: closeRoomPanel,
    get slut() {
      return contestOver;
    },
  };
})();
