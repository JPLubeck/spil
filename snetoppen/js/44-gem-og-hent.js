/*
  Gemmer spillet i browseren og i et lager uden for enheden, når der er adgang til et. Den nyeste udgave vinder.
  Her bygges bjerget også op, når et spil hentes eller begynder forfra.
  Vigtige felter i state: slot er pladsen, saved tidspunktet, d0 den første dag, h klokken, wx vejret og nwx vejret i morgen.
  En løjpe gemmer pts (punkter), q (sneens tilstand), t (type) og lav (lavine). state.hvile er løjperne fra den anden årstid.
*/

// Gem og hent
// Lageret uden for enheden, når spillet har adgang til et.
let cloudDatabase = null;

// De spil, der er hentet fra lageret uden for enheden.
let cloudSaves = {};

// Hvornår spillet sidst blev sendt til lageret uden for enheden.
let lastCloudSaveTime = 0;

// Er sand, når lageret uden for enheden er hentet og klar.
let cloudReady = false;

// Er sand, mens et spil er ved at blive sendt til lageret.
let cloudWriting = false;

// Laver det navn, et spil gemmes under i browseren.
const storageKey = (id) => 'snetoppen-' + id;

// Flere spil på samme bjerg: det første hedder som bjerget, de næste får _2, _3 og så videre
// Så mange spil kan man højst have på hvert bjerg.
const MAX_SAVES_PER_RESORT = 6;

// Finder bjergets navn ud fra spillets plads.
const resortOfSlot = (s) => s.split('_')[0];

// Alle seks pladser til gemte spil på et bjerg.
const slotsForResort = (k) =>
  Array.from({ length: MAX_SAVES_PER_RESORT }, (_, i) => (i ? k + '_' + (i + 1) : k));

// De pladser på et bjerg, hvor der ligger et gemt spil.
const usedSlots = (k) => slotsForResort(k).filter((s) => newestSave(s));

// Den første tomme plads på et bjerg.
const firstFreeSlot = (k) => slotsForResort(k).find((s) => !newestSave(s));

// Finder et ledigt navn som Spil 1 eller Spil 2 til et nyt spil.
const newSaveName = (k, s) => {
  const L = new Set(
    usedSlots(k)
      .filter((q) => q !== s)
      .map((q) => saveNameOf(q)),
  );
  let i = 1;
  while (L.has('Spil ' + i)) {
    i++;
  }
  return 'Spil ' + i;
};

// Navnet på et gemt spil, eller Spil og et nummer hvis det ikke har fået et.
const saveNameOf = (s) => newestSave(s)?.navn || 'Spil ' + (+s.split('_')[1] || 1);

// Finder det spil på listen, der sidst blev gemt.
const latestSlot = (L) =>
  L.map((s) => [s, newestSave(s)?.saved || 0])
    .filter((q) => q[1])
    .sort((a, b) => b[1] - a[1])[0]?.[0];

// Gør et navn sikkert at vise, så tegn i det ikke bliver læst som kode.
const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (q) => '&#' + q.charCodeAt(0) + ';');

// Hvornår spil er slettet, så gamle kopier fra andre enheder ikke dukker op igen.
let deletedSaves = {};

try {
  deletedSaves = JSON.parse(localStorage.getItem('snetoppen-slettet') || '{}') || {};
} catch {}

// Sletter et spil både på enheden og i lageret uden for den.
function deleteSave(s) {
  const t = Date.now();
  deletedSaves[s] = t;
  delete cloudSaves[s];
  try {
    localStorage.removeItem(storageKey(s));
    localStorage.setItem('snetoppen-slettet', JSON.stringify(deletedSaves));
  } catch {}
  if (queuedCloudSave?.slot === s) {
    queuedCloudSave = null;
  }
  if (cloudDatabase && cloudReady) {
    cloudDatabase
      .doc('saves/' + s)
      .set({ v: 0, slettet: t })
      .catch(() => {});
  }
}

// Giver et gemt spil et nyt navn på højst 24 tegn.
function renameSave(s, n) {
  n = String(n).replace(/\s+/g, ' ').trim().slice(0, 24);
  const o = newestSave(s);
  if (!o || !n) {
    return;
  }
  const q = { ...o, navn: n, saved: Math.max(Date.now(), o.saved + 1) };
  try {
    localStorage.setItem(storageKey(s), JSON.stringify(q));
  } catch {}
  if (cloudDatabase && cloudReady) {
    saveToCloud(q);
  } else if (cloudSaves[s]) {
    cloudSaves[s] = q;
  }
}

// Det nyeste spil, der venter på at blive sendt, mens et andet er på vej.
let queuedCloudSave = null;

// Sender et spil til lageret, ét ad gangen, så de ikke overhaler hinanden.
function saveToCloud(o) {
  if (cloudWriting) {
    queuedCloudSave = o;
    return;
  }
  cloudWriting = true;
  cloudDatabase
    .doc('saves/' + o.slot)
    .set(o)
    .then(() => {
      if (!(deletedSaves[o.slot] >= o.saved)) {
        cloudSaves[o.slot] = o;
      }
    })
    .catch(() => {})
    .finally(() => {
      cloudWriting = false;
      if (queuedCloudSave) {
        const q = queuedCloudSave;
        queuedCloudSave = null;
        saveToCloud(q);
      }
    });
}

// Pakker en løjpe, så kun det nødvendige bliver gemt.
const packPiste = (p) => ({
  pts: p.pts.map((q) => ({ x: q[0], z: q[1] })),
  name: p.name,
  q: p.q,
  sum: p.sum,
  up: p.up,
  t: p.t,
  mtb: p.mtb ? 1 : 0,
  rec: p.rec || 0,
  lav: p.lav || null,
});

// Pakker hele spillet til gemning uden 3D-figurer og andet, der kan bygges igen.
const packGame = () => {
  const snapshot = {
    ...state,
    stier: 1,
    saved: Date.now(),
    lifts: state.lifts.map((l) => ({
      type: l.type,
      a: l.a,
      b: l.b,
      name: l.name,
      wear: l.wear,
      sum: l.sum,
      up: l.up,
      trods: l.trods || 0,
      sne: l.sne || 0,
      look: l.look || null,
    })),
    paths: state.paths.map((p) => ({
      t: p.t,
      sne: p.sne || 0,
      rec: p.rec || 0,
      pts: p.pts.map((q) => ({ x: q[0], z: q[1] })),
    })),
    pistes: state.pistes.map(packPiste),
    hvile: (state.hvile || []).map(packPiste),
    b: state.b.map((b) => ({
      t: b.t,
      x: b.x,
      z: b.z,
      r: b.r,
      sum: b.sum,
      vis: b.vis,
      up: b.up,
      look: b.look || null,
    })),
  };
  return JSON.parse(JSON.stringify(snapshot));
};

// Læser et gemt spil fra browseren, medmindre det er slettet.
const readLocalSave = (id) => {
  try {
    const o = JSON.parse(localStorage.getItem(storageKey(id)));
    return o?.v === 1 && !(deletedSaves[id] >= o.saved) ? o : null;
  } catch {
    return null;
  }
};

// Vælger det nyeste af det spil, der ligger på enheden, og det i lageret.
const newestSave = (id) => {
  const a = readLocalSave(id);
  const b = cloudSaves[id];
  return a && b ? (a.saved >= b.saved ? a : b) : a || b || null;
};

// Gemmer spillet i browseren og højst hvert 25. sekund i lageret uden for enheden.
function saveGame(now) {
  if (!state || !playing) {
    return;
  }
  const o = packGame();
  lastSavedAt = o.saved;
  try {
    localStorage.setItem(storageKey(state.slot), JSON.stringify(o));
  } catch {}
  if (
    cloudDatabase &&
    cloudReady &&
    (!cloudWriting || now) &&
    !(cloudSaves[state.slot] && cloudSaves[state.slot].saved > o.saved) &&
    !state.ask &&
    (now || Date.now() - lastCloudSaveTime > 25e3)
  ) {
    lastCloudSaveTime = Date.now();
    saveToCloud(o);
  }
}

// Hjælp til spilleren, når browseren ikke bruger computerens grafikchip.
const softwareGraphicsText =
  '<p class="low" style="margin:8px 0">Browseren bruger ikke computerens grafikchip, så spillet hakker. ' +
  'I Chrome: ' +
  'Åbn Indstillinger, vælg System, slå "Brug grafikacceleration, når det er muligt" til, og genstart Chrome.</p>';

// Fortæller spilleren, hvor spillet bliver gemt.
const saveInfoText = () =>
  'Spillet gemmer selv. ' +
  (cloudReady
    ? 'Det ligger også uden for telefonen, så du kan fortsætte på en anden enhed.'
    : 'Lige nu gemmes det kun på denne enhed.');

// Henter gemte spil og medaljer fra lageret og tilbyder et nyere spil, hvis der er et.
async function connectCloud() {
  try {
    const database = await window.claude?.use?.('db');
    if (!database) {
      return;
    }
    const documentIds = [
      ...Object.keys(RESORTS).flatMap(slotsForResort),
      ...Object.keys(CAREER_LEVELS),
      'medaljer',
    ];
    const documents = await Promise.all(documentIds.map((id) => database.doc('saves/' + id).get()));
    for (const [i, s] of documents.entries()) {
      if (s.metadata?.fromCache && !s.exists) {
        return;
      }
      if (!s.exists) {
        continue;
      }
      const o = JSON.parse(JSON.stringify(s.data()));
      if (documentIds[i] === 'medaljer') {
        starProfile.st = { ...o.st, ...starProfile.st };
        starProfile.own = [...new Set([...(o.own || []), ...starProfile.own])].filter(
          (k) => SHOP_ITEMS[k] || k.startsWith('o:'),
        );
        for (const k in CAREER_LEVELS) {
          medals[k] = Math.max(medals[k] || 0, +o.m?.[k] || 0);
        }
      } else if (o.slettet) {
        if (!(deletedSaves[documentIds[i]] >= o.slettet)) {
          deletedSaves[documentIds[i]] = o.slettet;
        }
      } else if (o.v === 1 && deletedSaves[documentIds[i]] >= o.saved) {
        database
          .doc('saves/' + documentIds[i])
          .set({ v: 0, slettet: deletedSaves[documentIds[i]] })
          .catch(() => {});
      } else if (o.v === 1) {
        cloudSaves[documentIds[i]] = o;
      }
    }
    try {
      localStorage.setItem('snetoppen-slettet', JSON.stringify(deletedSaves));
    } catch {}
    cloudDatabase = database;
    cloudReady = true;
    if (!playing) {
      const s = !menuTouched && latestSlot(Object.keys(RESORTS).flatMap(slotsForResort));
      if (s) {
        pickedSlot = s;
        menuTab = 'fri';
        previewGame();
      }
      renderMenuChoices();
    } else {
      const newerSave = cloudSaves[state.slot];
      if (newerSave && newerSave.saved > (state.from || 0) && newerSave.saved !== state.from) {
        state.ask = true;
        toast('Der ligger et nyere gemt spil', '', [
          'Hent det',
          () => {
            startGame(state.slot, newerSave);
          },
        ]);
        setTimeout(() => {
          if (state) {
            state.ask = false;
          }
        }, 9500);
      }
    }
  } catch {}
}

// Rydder bjerget for gæster, bygninger, løjper og køretøjer, før et spil hentes.
function clearGame() {
  stopFollow();
  groomers = [];
  activeShow = null;
  guestCars = [];
  waitingByCar = waitingByTrain = 0;
  train = { x: 0, st: 'væk', t: 6 };
  closeRace();
  for (const o of [
    ...(state?.lifts || []),
    ...(state?.pistes || []),
    ...(state?.b || []),
    ...(state?.paths || []),
    ...baseRoads,
  ]) {
    removeFromScene(o.mesh);
  }
  baseRoads = [];
  closeInterior();
  playing = false;
  clearMountain();
  roadSnowMeshes.forEach(removeFromScene);
  roadSnowMeshes = [];
  state?.lifts?.forEach((l) => {
    if (l.dyn) {
      scene.remove(l.dyn);
    }
  });
  funnelMeshes.forEach((h) => removeFromScene(h.m));
  funnelMeshes = [];
  for (const m of movers) {
    scene.remove(m.mesh);
  }
  guests = [];
  movers = [];
  skiClasses = [];
  waitingBusGuests = 0;
  bus = { x: -250, st: 'væk', t: 2 };
  selected = null;
}

// Hvilket bjerg og hvilke områder der er bygget nu, så det ikke bygges om uden grund.
let builtWorldKey = '';

// Gemmer medaljer, stjerner og køb fra butikken.
const saveMedals = () => {
  try {
    localStorage.setItem('snetoppen-medaljer', JSON.stringify(medals));
    localStorage.setItem('snetoppen-stjerner', JSON.stringify(starProfile));
  } catch {}
  if (cloudDatabase) {
    cloudDatabase
      .doc('saves/medaljer')
      .set({ v: 2, m: { ...medals }, st: { ...starProfile.st }, own: [...starProfile.own] })
      .catch(() => {});
  }
};

// Lægger bjergets faste stier ind i nye spil og i gemte spil fra ældre udgaver.
const addStartingPaths = () =>
  START_PATHS.filter((p) => p.t !== 'bil').forEach((p) => addPath({ t: p.t, pts: p.pts.map((q) => [...q]) }));

// Bygger et bjerg op, enten fra et gemt spil eller med en lift og nogle få huse.
function loadGame(slot, o) {
  const levelInfo = CAREER_LEVELS[slot];
  const resortId = levelInfo ? levelInfo.map : resortOfSlot(slot);
  clearGame();
  {
    const openedAreas = (o?.omr || []).filter((k) => AREAS[k]);
    const k = resortId + openedAreas.join();
    if (builtWorldKey !== k) {
      buildWorld(resortId, openedAreas);
      builtWorldKey = k;
    }
  }
  state = newGameState(resortId);
  state.slot = slot;
  applySeason(o);
  baseRoads = START_PATHS.filter((p) => p.t === 'bil').map((p) =>
    makePath({
      ...p,
      pts: p.pts.map((q) => (Math.abs(q[0]) > 200 ? [Math.sign(q[0]) * (-worldLeft - 2), q[1]] : q)),
    }),
  );
  drawnStreetsKey = '';
  if (o) {
    const savedCopy = JSON.parse(JSON.stringify(o));
    Object.assign(state, savedCopy, {
      slot,
      staff: { ...state.staff, ...savedCopy.staff },
      c: { ...state.c, ...savedCopy.c },
      s0: { ...state.s0, ...savedCopy.s0 },
      acc: { ...state.acc, ...savedCopy.acc },
      lifts: [],
      pistes: [],
      hvile: [],
      b: [],
      paths: [],
      ask: false,
      from: o.saved,
    });
    savedCopy.lifts.forEach((q) => addLift(q, true));
    updateGroundPads();
    state.lifts.forEach(initLift);
    const makeNamesUnique = (L) => {
      const usedNames = new Set();
      for (const o of L) {
        let n = o.name;
        let i = 2;
        while (usedNames.has(n)) {
          n = o.name.replace(/ \d+$/, '') + ' ' + i++;
        }
        usedNames.add(n);
        o.name = n;
      }
    };
    makeNamesUnique(state.lifts);
    makeNamesUnique(savedCopy.pistes);
    savedCopy.hvile = savedCopy.hvile || [];
    makeNamesUnique(savedCopy.hvile);
    savedCopy.hvile.forEach((p) => addPiste({ ...p, pts: p.pts.map((q) => [q.x, q.z]) }));
    state.hvile = state.pistes;
    state.pistes = [];
    savedCopy.pistes.forEach((p) => addPiste({ ...p, pts: p.pts.map((q) => [q.x, q.z]) }));
    if (!savedCopy.stier) {
      addStartingPaths();
    }
    (savedCopy.paths || []).forEach((p) =>
      addPath({ t: p.t, sne: p.sne, rec: p.rec, pts: p.pts.map((q) => [q.x, q.z]) }),
    );
    // Snekanoner fra før hører nu til den nærmeste løjpe
    let refund = 0;
    savedCopy.b.forEach((b) => {
      if (b.t === 'redning') {
        for (const k of ['klinik', 'heli']) {
          if (b.up?.[k]) {
            refund += upgradeCost({ ...b, kind: 'b' }, k);
            delete b.up[k];
          }
        }
      }
      if (b.t !== 'kanon') {
        return addBuilding(b);
      }
      const p = state.pistes.find((p) => (p.up.sne || 0) < 3 && isInsideTrack(b.x, b.z, [p], 18));
      if (p) {
        p.up.sne = (p.up.sne || 0) + 1;
      } else {
        state.money += 14e3;
      }
    });
    if (refund) {
      state.money += refund;
      setTimeout(
        () =>
          toast(
            `Lægeklinik og helikopter hører nu til på hospitalet. Du har fået ${formatKr(refund)} tilbage`,
          ),
        1200,
      );
    }
    refreshNetwork();
  } else {
    addStartingPaths();
    const liftBottom = [-14, 40];
    const liftTop = { arlberg: [-22, -8], salen: [-22, -18], trysil: [-18, 2] }[resortId];
    addLift({ type: 'drag', a: liftBottom, b: liftTop });
    const firstLift = state.lifts[0];
    addPiste({
      pts: [
        [firstLift.b[0] + 5.5, firstLift.b[1] + 1],
        [10, liftTop[1] + 7],
        [26, 12],
        [18, 28],
        [1, 43],
      ],
      name: 'Kælkebakken',
    });
    for (const b of [
      { t: 'cafe', x: 14, z: 66, r: -0.4 },
      { t: 'leje', x: -14, z: 68, r: 0.5 },
      { t: 'toilet', x: 27, z: 72, r: -0.5 },
      { t: 'hytte', x: -31, z: 64, r: 0.5 },
      { t: 'hytte', x: -34, z: 76, r: 0.9 },
      { t: 'baal', x: 12, z: 77 },
    ]) {
      addBuilding(b);
    }
    refreshNetwork();
    if (levelInfo) {
      state.money = levelInfo.money;
      state.loan = levelInfo.loan || 0;
      state.day = state.d0 = levelInfo.day || 1;
      state.rep = levelInfo.rep || 50;
      if (slot === 'b17') {
        state.snow = 150;
        state.nys = 40;
        state.fare = 5;
      }
    }
  }
  if (o && !state.folk.length) {
    syncStaffList(true);
  } else {
    syncStaffList();
  }
  if (!state.nwx) {
    state.nwx = rollWeather(state.day + 1);
  }
  decorate();
  placeSummerScenery();
  drawBorders();
  planDay();
  const savedMoney = state.money;
  const savedToday = { ...state.today };
  for (const k in savedToday) {
    savedToday[k] = +savedToday[k] || 0;
  }
  if (state.h >= 8 && state.h < 16) {
    for (let i = 0; i < Math.min(60, demand * 0.6); i++) {
      const g = spawnGuest(randomRange(-25, 25), randomRange(50, 72));
      state.total--;
      g.t = randomRange(14);
    }
  }
  if (o && (state.h >= 18 || state.h < 8)) {
    for (const b of state.b) {
      const n = (bedsOf(b) * 0.5) | 0;
      for (let i = 0; i < n && guests.length < 200; i++) {
        const g = spawnGuest(b.x, b.z);
        state.total--;
        g.gear = true;
        g.stay = 2;
        g.hotel = b;
        b.beds++;
        g.st = 'sleep';
        g.vis = false;
      }
    }
  }
  fillParking();
  state.money = savedMoney;
  state.today = savedToday;
  state.c.best = +state.c.best || 0;
  state.s0.inc = +state.s0.inc || 0;
}

// Henter et spil, skjuler menuen og sætter kameraet på plads.
function startGame(id, o) {
  loadGame(id, o);
  playing = true;
  byId('menu').hidden = true;
  byId('hud').hidden = false;
  delete cameraView.pitch;
  cameraView.x = 0;
  cameraView.z = 44;
  cameraView.dist = innerWidth < innerHeight ? 165 : 125;
  cameraView.yaw = 0.42;
  speed = 1;
  updateSpeedButtons();
  updateHud();
  updateSound();
  if (!o) {
    if (currentLevel()) {
      openSheet('mål');
    } else {
      toast(
        matchMedia('(pointer:fine)').matches
          ? 'Træk med musen, zoom med hjulet, og drej med højre museknap'
          : 'Velkommen! Træk for at flytte dig, knib for at zoome',
      );
    }
  }
}
