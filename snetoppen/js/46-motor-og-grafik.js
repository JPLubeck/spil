/*
  Starter spillet og kører det billede for billede.
  Hakker det, sættes skarpheden ned lidt ad gangen og op igen, når det kører godt.
  Felter i kvaliteterne: p og m er grænser for skarpheden, s skyggernes størrelse, l afstanden for detaljer og v hvor tit skyggerne tegnes.
*/

// Kør
fitToWindow();

thumbs();

// Tidspunktet for det sidste billede.
let lastFrameTime = performance.now();

// Tid siden tallene og lyden sidst blev opdateret.
let secondsSinceHud = 0;

// Tid siden spillet sidst blev gemt.
let secondsSinceSave = 0;

// Er sand, hvis spilleren har bedt sin enhed om færre bevægelser på skærmen.
const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;

// Flytter spillet frem i små bidder, så intet springer, når det går hurtigt.
function simulate(dt) {
  let t = dt;
  while (t > 0) {
    const s = Math.min(0.08, t);
    stepGame(s);
    t -= s;
  }
}

// Grafikkvalitet: gemmes på telefonen, ikke i selve spillet
// Grafikkens niveauer med skarphed, skygger og hvor langt væk der vises detaljer.
const QUALITY_LEVELS = {
  auto: {
    n: 'Automatisk',
    i: 'Spillet sænker selv skarpheden, hvis det hakker',
    p: 2.6,
    s: 2048,
    l: 150,
    m: 2.5,
    n: 'Automatisk',
    v: 2,
  },
  lav: { n: 'Lav', i: 'Sparer mest strøm. Ingen skygger', p: 1, s: 0, l: 45, m: 1.3, v: 4 },
  mel: { n: 'Mellem', i: 'God balance mellem strøm og kvalitet', p: 1.6, s: 1024, l: 90, m: 2, v: 3 },
  høj: { n: 'Høj', i: 'Skarpt billede og bløde skygger', p: 2.4, s: 2048, l: 170, m: 4, v: 2 },
  ultra: {
    n: 'Ultra',
    i: 'Fuld skarphed og flest detaljer. Bruger mest strøm',
    p: 3,
    s: 4096,
    l: 340,
    m: 99,
    v: 2,
  },
};

// Skarpheden følger både kvaliteten og vinduets størrelse, så et stort vindue ikke kræver mange gange mere
// Hvor meget skarpheden er sat ned, hvor 1 er fuld skarphed.
let resolutionScale = 1;

// Hvor mange gange detaljer og skygger er sat ned for at spare.
let effectCutStep = 0;

// Antal målinger, der springes over efter en ændring af grafikken.
let measuringPause = 2;

// Hvor mange gange skarpheden er sat op igen, højst to.
let scaleUpCount = 0;

// Antal målinger i træk, hvor spillet kører flydende.
let smoothRounds = 0;

// Tiden pr. billede, da spillet første gang var for langsomt.
let firstSlowAverage = 0;

// Gennemsnitlig tid, processoren bruger på at tegne et billede.
let scriptTime = 4;

// Er sand, når det ikke hjælper at sænke skarpheden mere.
let scaleLocked = false;

// Sætter skarpheden ud fra kvalitet, skærm og vinduets størrelse.
function updatePixelRatio() {
  const q = QUALITY_LEVELS[qualityMode];
  pixelRatio = Math.max(
    0.75,
    Math.min(devicePixelRatio || 1, q.p, Math.sqrt((q.m * 1e6) / (innerWidth * innerHeight))) *
      resolutionScale *
      (tool && resolutionScale < 1 ? 0.88 : 1),
  );
  renderer.setPixelRatio(pixelRatio);
}

// Navnet på enhedens grafikchip.
const graphicsCardName = (() => {
  try {
    const c = renderer.getContext();
    const e = c.getExtension('WEBGL_debug_renderer_info');
    return String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER));
  } catch {
    return '';
  }
})();

// Er sand, når billedet tegnes uden hjælp fra en grafikchip.
const usesSoftwareGraphics = /swiftshader|software|llvmpipe|basic render/i.test(graphicsCardName);

// Den grafikkvalitet, spilleren har valgt.
let qualityMode = 'auto';

// Cirka hvor mange billeder der vises i sekundet.
let framesPerSecond = 60;

// Skifter grafikkvalitet og retter skygger, skarphed og detaljer til.
function setQuality(mode) {
  if (!QUALITY_LEVELS[mode]) {
    mode = 'auto';
  }
  qualityMode = mode;
  const settings = QUALITY_LEVELS[mode];
  resolutionScale = 1;
  try {
    resolutionScale = clamp(+JSON.parse(localStorage.getItem('snetoppen-skala') || '{}')[mode] || 1, 0.4, 1);
  } catch {}
  effectCutStep = 0;
  measuringPause = 2;
  scaleUpCount = 0;
  smoothRounds = 0;
  firstSlowAverage = 0;
  scaleLocked = false;
  shadowInterval = settings.v;
  {
    const shadowType = mode === 'ultra' ? three.PCFSoftShadowMap : three.PCFShadowMap;
    if (renderer.shadowMap.type !== shadowType) {
      renderer.shadowMap.type = shadowType;
      scene.traverse((m) => {
        if (m.material) {
          [].concat(m.material).forEach((x) => (x.needsUpdate = true));
        }
      });
    }
  }
  updatePixelRatio();
  treeDetailDistance = settings.l;
  detailDistanceSquared =
    mode === 'ultra' ? 16900 : mode === 'høj' ? 6400 : mode === 'lav' || mode === 'mel' ? 1600 : 2600;
  sun.castShadow = settings.s > 0;
  if (settings.s) {
    sun.shadow.mapSize.set(settings.s, settings.s);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  puffMesh.visible = smoke.visible = mode !== 'lav';
  recentFrameTimes = [];
  fitToWindow();
  try {
    localStorage.setItem('snetoppen-grafik', mode);
  } catch {}
}

// Hakker billedet, sænkes skarpheden trin for trin, til det er flydende. Skærmen viser kun hele trin (60, 30, 20), så ét trin alene kan godt se ud til ikke at hjælpe
// Tiden for de seneste billeder, op til 40 ad gangen.
let recentFrameTimes = [];

// Ændrer skarpheden og husker den til næste gang.
const setResolutionScale = (v) => {
  resolutionScale = v;
  updatePixelRatio();
  fitToWindow();
  measuringPause = 1;
  try {
    const o = JSON.parse(localStorage.getItem('snetoppen-skala') || '{}');
    o[qualityMode] = v;
    localStorage.setItem('snetoppen-skala', JSON.stringify(o));
  } catch {}
};

// Måler, om spillet hakker, og sætter skarpheden ned eller op igen.
function adaptQuality(frameTime) {
  if (frameTime < 400) {
    framesPerSecond = lerp(framesPerSecond, 1000 / Math.max(1, frameTime), 0.05);
  }
  if (frameTime > 400) {
    return;
  }
  recentFrameTimes.push(frameTime);
  if (recentFrameTimes.length < 40) {
    return;
  }
  const averageTime = recentFrameTimes.reduce((a, b) => a + b, 0) / 40;
  recentFrameTimes = [];
  if (measuringPause > 0) {
    measuringPause--;
    return;
  }
  if (scaleLocked) {
    return;
  }
  if (averageTime > 19.5) {
    smoothRounds = 0;
    if (!firstSlowAverage) {
      firstSlowAverage = averageTime;
    }
    if (pixelRatio > 0.78 && scriptTime < 13) {
      setResolutionScale(resolutionScale * (averageTime > 28 ? 0.78 : 0.87));
    } else if (qualityMode === 'auto' && effectCutStep < 2) {
      cutEffects();
    } else if (averageTime > firstSlowAverage * 0.93) {
      scaleLocked = true;
      setResolutionScale(1);
    } else {
      scaleLocked = true;
    }
  } else if (averageTime < 17.5 && resolutionScale < 1 && scaleUpCount < 2 && ++smoothRounds > 30) {
    smoothRounds = 0;
    scaleUpCount++;
    setResolutionScale(Math.min(1, resolutionScale * 1.12));
  }
}

// Fjerner først fjerne detaljer og derefter skygger, når skarpheden ikke er nok.
function cutEffects() {
  effectCutStep++;
  if (effectCutStep === 1) {
    treeDetailDistance = 70;
    shadowInterval = 4;
  } else {
    sun.castShadow = false;
  }
  measuringPause = 2;
}

addEventListener('resize', () => {
  updatePixelRatio();
  fitToWindow();
});

// Kører for hvert billede: flytter spillet frem, gemmer jævnligt og tegner.
function gameLoop(now) {
  if (now - lastFrameTime < 11.5 && now > lastFrameTime && !window.STOP) {
    requestAnimationFrame(gameLoop);
    return;
  }
  if (playing && !document.hidden) {
    adaptQuality(now - lastFrameTime);
  }
  const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  moveKeys(dt);
  if (playing) {
    stepRace(dt);
  }
  if (!document.hidden) {
    if (playing) {
      simulate(dt * speed * (tool ? Math.min(1, 1 / speed || 0) : 1));
      secondsSinceHud += dt;
      secondsSinceSave += dt;
      if (secondsSinceHud > 0.35) {
        secondsSinceHud = 0;
        updateHud();
        updateSound();
      }
      if (secondsSinceSave > 15) {
        secondsSinceSave = 0;
        for (const p of state.pistes) {
          tintPiste(p);
        }
        saveGame();
      }
    } else {
      simulate(dt);
      state.h = Math.min(state.h, 15);
      secondsSinceHud += dt;
      if (secondsSinceHud > 1) {
        secondsSinceHud = 0;
        updateSound();
      }
      if (!reducedMotion) {
        cameraView.yaw = 0.35 + Math.sin(now / 9000) * 0.22;
      }
    }
    const drawStart = performance.now();
    draw(dt);
    scriptTime = lerp(scriptTime, performance.now() - drawStart, 0.05);
  }
  if (!window.STOP) {
    requestAnimationFrame(gameLoop);
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    saveGame(true);
  } else {
    fetchNewerSave();
  }
  lastFrameTime = performance.now();
});

// Har man spillet videre på en anden enhed, hentes det nyeste automatisk
// Henter en nyere udgave af spillet, hvis man har spillet på en anden enhed.
async function fetchNewerSave() {
  if (!cloudDatabase || !state || renamingSlot) {
    return;
  }
  try {
    const id = state.slot;
    const s = await cloudDatabase.doc('saves/' + id).get();
    if (!s.exists || s.metadata?.fromCache) {
      return;
    }
    const o = JSON.parse(JSON.stringify(s.data()));
    if (o.v !== 1 || o.saved <= Math.max(lastSavedAt, state.from || 0) + 1500 || state.slot !== id) {
      return;
    }
    cloudSaves[id] = o;
    if (playing) {
      startGame(id, o);
      toast('Hentede det nyeste fra din anden enhed');
    } else {
      previewGame();
      renderMenuChoices();
    }
  } catch {}
}

addEventListener('focus', () => {
  if (playing && Date.now() - lastSavedAt > 2e4) {
    fetchNewerSave();
  }
});

addEventListener('pagehide', () => saveGame(true));

// Den grafikkvalitet, der blev valgt sidst.
let storedQuality = 'auto';

try {
  storedQuality = localStorage.getItem('snetoppen-grafik') || 'auto';
} catch {}

setQuality(storedQuality);

// Sætter spillet i gang og viser menuen eller det spil, der var åbent.
const bootGame = (d) => {
  if (d?.save && RESORTS[d.save.id]) {
    pickedSlot = d.save.slot || d.save.id;
    menuTab = CAREER_LEVELS[pickedSlot] ? 'baner' : 'fri';
    startGame(pickedSlot, d.save);
  } else {
    pickedSlot = latestSlot(Object.keys(RESORTS).flatMap(slotsForResort)) || pickedSlot;
    previewGame();
    renderMenuChoices();
  }
  requestAnimationFrame(gameLoop);
};

window.claude?.hot?.snapshot?.(() => (playing ? { save: packGame() } : {}));

window.claude?.hot?.ready ? window.claude.hot.ready(bootGame) : bootGame(window.claude?.hot?.data ?? {});

connectCloud();

window.game = {
  get S() {
    return state;
  },
  forslag: buildSuggestions,
  bRk: buildRowFor,
  LT: LIFT_TYPES,
  showMenu,
  sletSpil: deleteSave,
  bestSave: newestSave,
  spilL: usedSlots,
  get pick() {
    return pickedSlot;
  },
  get sky() {
    return cloudSaves;
  },
  gem: saveGame,
  get fin() {
    return closeUp;
  },
  sneTjek: checkSnowCover,
  tracks: openTracks,
  jordPlan: planEarthwork,
  fladNy: addFlatPad,
  fladVæk: removeFlatPad,
  meshB: buildBuildingMesh,
  addB: addBuilding,
  net: refreshNetwork,
  get tool() {
    return tool;
  },
  toolRef: refreshTool,
  øGør: wishAction,
  ønOk: isWishFulfilled,
  ønFærdig: completeWish,
  ØN: BUILDING_WISHES,
  ØK: FEATURE_WISHES,
  BT: BUILDING_TYPES,
  aftryk: buildingFootprint,
  spær: updateBlockedCells,
  udenom: findDetour,
  friGg: isWalkClear,
  get spærG() {
    return blockedCells;
  },
  cel: cellKey,
  go: walkTo,
  DISC: DISCIPLINES,
  VK: VIP_WISHES,
  setupRace,
  startSelf,
  startWatch,
  mtbTrace: mtbReferenceRun,
  mtbKr: mtbCurveAhead,
  venues: findVenues,
  lack: missingForEvent,
  vipSlut: finishVipVisit,
  closeRace,
  keys,
  stepRace,
  sommer: isSummerNow,
  bytNu: endSeasonNow,
  autoRuter: createStarterTrails,
  udførSkift: performSeasonChange,
  pack: packGame,
  load: loadGame,
  phase,
  sday: dayOfSeason,
  get køer() {
    return cows;
  },
  tracks: openTracks,
  vejErr: pathErrors,
  mkPath: makePath,
  addPath,
  addB: addBuilding,
  addPiste,
  net: refreshNetwork,
  kig: () => watchShow(),
  dyrKig: (o) => viewAnimal(o),
  drawDyr: drawAnimals,
  følgStart: startFollow,
  følgStop: stopFollow,
  følgNæste: pickNextFollow,
  get følg() {
    return followed;
  },
  get kat() {
    return groomers;
  },
  andel: marketShare,
  rivF: rivalGuestFactor,
  rivGør: rivalAction,
  plads: guestCapacity,
  get biler() {
    return guestCars;
  },
  get tog() {
    return train;
  },
  get shw() {
    return activeShow;
  },
  trafikKlik: trafficClick,
  showKlik: showClick,
  showDag: showDaily,
  dyrDag: updateAnimalsDaily,
  erKørt: isGroomed,
  fløjl: isFreshGroomed,
  hint1: () => tool,
  spawn: spawnGuest,
  rekKøb: buyCampaign,
  rekX: campaignBoost,
  KNB: EXTRA_SALES,
  REK: CAMPAIGNS,
  pBed: pisteScore,
  get demand() {
    return demand;
  },
  STIL: SKI_STYLES,
  kstil: skiStyleOf,
  onPiste: pointOnPiste,
  enter: enterRun,
  vipDag: planVipVisit,
  vipG: findVipGuest,
  VT1: VIP_TYPES,
  VK: VIP_WISHES,
  get vipFølg() {
    return followingVip;
  },
  olKrav: olympicDemands,
  olSøg: applyForOlympics,
  olDag: olympicsNewDay,
  olSlut: endOlympics,
  holdt: heldDisciplines,
  købOmr: buyArea,
  OMR: AREAS,
  inMap: isInBuildArea,
  get prof() {
    return starProfile;
  },
  stars: starBalance,
  linje: currentSnowLine,
  sneTjek: checkSnowCover,
  sneDag: updateSnowLine,
  begrav: buryInSnow,
  begravet: buriedLifts,
  TØ: THAW,
  vind: windSpeed,
  grænse: windLimit,
  prognose: windForecast,
  vindTjek: checkWind,
  kRute: findRescueRoute,
  indeÅbn: showInterior,
  ønFærdig: completeWish,
  ønsker: updateWishes,
  hundTap: tapDog,
  get inde() {
    return openInterior;
  },
  ruteNed: findRouteDown,
  ruteTilLift: findRouteToLift,
  foreslå: suggestRoute,
  forslag: buildSuggestions,
  koblLift: connectToLift,
  koblNu: connectNow,
  løsEnde: hasLooseEnd,
  kHale: queueEnd,
  tilTop: moveLiftToHighest,
  kortSkift: toggleHeightMap,
  get toppe() {
    return peaks;
  },
  retHuse: alignHousesToRoad,
  skæve: countCrookedHouses,
  vejVed: nearestRoadFacing,
  retOpad: fixUphill,
  opad: findUphillParts,
  refresh: () => refreshTool(),
  clearTrees: () => clearTrees(),
  skred: startAvalanche,
  vildSkred: startWildAvalanche,
  risiko: avalancheStart,
  planLav: planAvalanches,
  get laviner() {
    return avalanches;
  },
  get rester() {
    return avalancheDebris;
  },
  get lavq() {
    return avalancheQueue;
  },
  set lavq(v) {
    avalancheQueue = v;
  },
  startPud: startOffpiste,
  pudRute: powderRoute,
  get klasser() {
    return skiClasses;
  },
  adapt: adaptQuality,
  get PR() {
    return pixelRatio;
  },
  get GPU() {
    return graphicsCardName;
  },
  get sel() {
    return selected;
  },
  under: objectsUnder,
  tap: tapWorld,
  LV: CAREER_LEVELS,
  val: goalProgress,
  medals,
  phase,
  sday: dayOfSeason,
  decorate,
  get race() {
    return race;
  },
  venues: findVenues,
  lack: missingForEvent,
  raceDay: startEventToday,
  startSelf,
  startWatch,
  setupRace,
  trace: gateReferenceRun,
  glide: skiGlide,
  gatesOf: makeGates,
  stepRace,
  xcAt: xcPositionAt,
  prof: starProfile,
  stars: starBalance,
  get wages() {
    return totalWages();
  },
  get fw() {
    return fireworkTime;
  },
  set fw(v) {
    fireworkTime = v;
  },
  get guests() {
    return guests;
  },
  sim: simulate,
  draw,
  view: cameraView,
  start: startGame,
  startTool,
  toolTap,
  openSheet,
  hud: updateHud,
  rebuildLift,
  redoPiste: refreshPiste,
  setQ: setQuality,
  tumble,
  get movers() {
    return movers;
  },
  route: findWalkRoute,
  add: { addLift, addPiste, addB: addBuilding, addPath, net: refreshNetwork, planDay },
  get tool() {
    return tool;
  },
  get demand() {
    return demand;
  },
  pack: packGame,
  load: loadGame,
};
