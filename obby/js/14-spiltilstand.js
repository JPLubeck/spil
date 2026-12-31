/*
  Hvor langt man er: aktuel bane, tid, fald, gemte fremskridt og hvilken skærm der vises.
*/

const PLAYER_RADIUS = 0.4;
const PLAYER_HEIGHT = 1.45;
const WALK_SPEED = 7.2;
const JUMP_SPEED = 11.4;
const GRAVITY = 28;

// Spilleren: sted (x, y, z), fart (vx, vy, vz), pladen under fødderne (ground) og retning (face).
const player = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  ground: null,
  coy: 0,
  buf: 0,
  stun: 0,
  boost: 0,
  face: Math.PI,
  sq: 0,
};

// Den skærm, der vises: menu, play, pause, win, shop, levels, coop, co, keys, worlds, builds eller edit.
let mode = 'menu';
let gameTime = 0;
let runTime = 0;
let falls = 0;
let courseIndex = 0;
let courseFalls = 0;
let cameraYaw = 0;
let cameraPitch = 0.42;
let manualCamera = 0;
let cameraShake = 0;
let worldCourses = stages;
let worldStars = stars.filter((q) => q.stg < COOP_GROUP);

// De navne, som fremskridtet gemmes under i browseren.
const runKey = () => (world < 0 ? 'run' : 'runL' + world);
const peakKey = () => (world < 0 ? 'peak' : 'peakL' + world);

// Skifter verden. -1 er Himlen med de 50 baner.
function setWorld(worldNumber) {
  if (worldNumber === world) {
    return;
  }
  world = worldNumber;
  worldCourses = worldNumber < 0 ? stages : WORLDS[worldNumber].st;
  worldStars = stars.filter((q) =>
    worldNumber < 0
      ? q.stg < COOP_GROUP
      : q.stg >= WORLD_GROUP + worldNumber * 20 && q.stg < WORLD_GROUP + worldNumber * 20 + 20,
  );
  highestCourse = store.get(peakKey(), 0);
  courseIndex = 0;
}

let activePark = null;
let power = '';
let activeCheats = {};
let highestCourse = 0;
let hasSkipped = false;

// Den bane eller det sted, spilleren er lige nu.
const currentPlace = () =>
  crystalCourse
    ? crystalCourses[crystalCourse.i]
    : multiplayer
      ? multiplayerCourses()[multiplayer.c]
      : activePark || worldCourses[courseIndex];

const SKIN_COLORS = [...RAINBOW, COLORS.pink, '#ffffff', '#7ff0c5', '#ffb98a', '#4b3f8f'];
const pressedKeys = {};
const touchStick = { x: 0, y: 0 };

// Sætter spilleren tilbage ved det sidste flag.
function spawnPlayer() {
  const place = currentPlace();
  Object.assign(player, {
    x: place.x,
    y: place.y + 0.6,
    z: place.z,
    vx: 0,
    vy: 0,
    vz: 0,
    ground: null,
    stun: 0,
    boost: 0,
    buf: 0,
    fling: false,
    key: null,
    safe: null,
    floor: place.y,
    face: place.h,
  });
  manualCamera = 0;
}

// Viser en kort besked midt på skærmen.
function showToast(text, milliseconds = 2200) {
  byId('toast').textContent = text;
  byId('toast').classList.add('on');
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => byId('toast').classList.remove('on'), milliseconds);
}

// Laver sekunder om til fx 1:05.
const formatTime = (seconds) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

// Opdaterer tallene øverst på skærmen.
function updateHud() {
  byId('gnum').textContent = crystalCourse
    ? crystals.filter((g) => g.b === crystalCourse.i && g.got).length +
      ' / ' +
      crystals.filter((g) => g.b === crystalCourse.i).length
    : '';
  if (crystalCourse) {
    byId('lvl').textContent = 'Krystalbane';
    byId('prev').disabled = byId('next').disabled = true;
    return;
  }
  byId('stars').textContent = worldStars.filter((s) => s.got).length + ' / ' + worldStars.length;
  if (world === OWN_WORLD) {
    byId('lvl').textContent = WORLDS[OWN_WORLD].n;
    byId('prev').disabled = byId('next').disabled = true;
    return;
  }
  byId('lvl').textContent = `Bane ${courseIndex + 1} / ${worldCourses.length}`;
  byId('lvl').setAttribute('aria-label', `Bane ${courseIndex + 1} af ${worldCourses.length}. Vælg bane`);
  byId('prev').disabled = courseIndex === 0;
  byId('next').disabled = courseIndex >= highestCourse;
}

// Gemmer, hvor langt man er.
function saveRun() {
  if (activePark || crystalCourse || world === OWN_WORLD) {
    return;
  }
  store.set(runKey(), {
    v: 3,
    cp: courseIndex,
    dirty: hasSkipped,
    run: runTime,
    falls,
    cheat: activeCheats,
    stars: worldStars.map((s) => (s.got ? 1 : 0)),
  });
}

{
  const r = store.get('run', null);
  const n = worldStars.length;
  if (r) {
    let a = r.stars || [];
    if (!r.v) {
      if (r.cp === 9) {
        r.cp = 14;
      }
      a = [...a.slice(0, 26), ...Array(15).fill(0), ...a.slice(26)];
      r.v = 2;
    }
    if (r.v === 2) {
      a = [...a.slice(0, 41), ...Array(n - 43).fill(0), ...a.slice(41)];
      r.v = 3;
      r.stars = a;
      store.set('run', r);
    }
  }
  highestCourse = store.get('peak', Math.max(r?.cp || 0, store.get('best', null) === null ? 0 : 14));
  store.set('peak', highestCourse);
}

// Viser, hvilket snyd der virker.
function updateCheatChips() {
  byId('act').innerHTML =
    mode !== 'play'
      ? ''
      : CHEATS.filter((c) => activeCheats[c[0]])
          .map(
            (c) =>
              `<span>${c[1]}${c[0] === 'net' ? ' ' + activeCheats.net : c[0] === 'komp' ? ': ' + compassText() : ''}</span>`,
          )
          .join('');
}

// Spilleren er nået til en ny bane.
function reachCourse(newIndex) {
  crystalCourse = null;
  if (activeCheats.fly) {
    setPower('');
  }
  activeCheats = {};
  updateCheatChips();
  courseIndex = newIndex;
  courseFalls = 0;
  if (newIndex > highestCourse) {
    const nextWorld = world + 1;
    if (world >= 0 && newIndex === EASY_COURSES && nextWorld < OWN_WORLD && !isWorldOpen(nextWorld)) {
      setTimeout(() => {
        if (mode === 'play') {
          sounds.cp();
          showToast(`${WORLDS[nextWorld].n} er låst op! Find den under Verdener`, 4000);
        }
      }, 3400);
    }
    highestCourse = newIndex;
    if (world < 0 && newIndex === 10 && !openedWorlds[0]) {
      setTimeout(() => {
        if (mode === 'play') {
          sounds.cp();
          showToast('Rummet er låst op! Find det under Verdener', 4000);
        }
      }, 3400);
    }
  }
  if (world !== OWN_WORLD) {
    store.set(peakKey(), highestCourse);
  }
  updateNearby();
  for (let k = 0; k <= highestCourse; k++) {
    worldCourses[k].flag.material.color.set(COLORS.pink);
  }
  updateHud();
  saveRun();
  if (world === OWN_WORLD) {
    showToast(newIndex ? 'Flag nået!' : WORLDS[OWN_WORLD].n);
  } else {
    showToast(`Bane ${newIndex + 1}: ${worldCourses[newIndex].name}. ${worldCourses[newIndex].tip}`, 2800);
  }
}

// Krystalbanerne: hver krystal kan kun tages én gang
let foundCrystalCourses = store.get('found', {});
let crystalWallet = store.get('gemW', 0);
let takenCrystals = new Set(store.get('gemGot', []));

// Går ind i en krystalbane.
function enterCrystalCourse(portal) {
  const firstVisit = !foundCrystalCourses[portal.i];
  foundCrystalCourses[portal.i] = foundCrystalCourses[portal.i] || 1;
  store.set('found', foundCrystalCourses);
  saveRun();
  crystalCourse = { i: portal.i, n: portal.n, cheat: activeCheats };
  activeCheats = {};
  setPower('');
  updateCheatChips();
  crystals.forEach((crystalItem) => {
    crystalItem.got = takenCrystals.has(crystalItem.id);
    crystalItem.m.visible = !crystalItem.got;
  });
  updateNearby();
  updateSky(1);
  spawnPlayer();
  cameraYaw = currentPlace().h;
  cameraHeight = player.y;
  showScreen('play');
  updateHud();
  sounds.boost();
  sounds.star();
  throwConfetti(player.x, player.y + 1, player.z, 40, 7);
  showToast((firstVisit ? 'Du fandt en skjult krystalbane! ' : 'Krystalbane: ') + currentPlace().name, 3500);
}

// Går ud af krystalbanen igen.
function leaveCrystalCourse(completed) {
  const visit = crystalCourse;
  if (!visit) {
    return;
  }
  let message = '';
  if (completed && foundCrystalCourses[visit.i] !== 2) {
    foundCrystalCourses[visit.i] = 2;
    store.set('found', foundCrystalCourses);
    crystalWallet += 10;
    store.set('gemW', crystalWallet);
    updateWallets();
    message = 'Du nåede igennem! 10 ekstra krystaller';
  }
  crystalCourse = null;
  activeCheats = visit.cheat;
  if (activeCheats.fly) {
    setPower('fly');
  }
  updateNearby();
  updateSky(1);
  spawnPlayer();
  cameraYaw = currentPlace().h;
  cameraHeight = player.y;
  showScreen('play');
  updateHud();
  saveRun();
  completed ? sounds.win() : sounds.pop();
  if (message) {
    showToast(message, 3500);
  }
}

// Samler krystaller op og ser, om man er i mål.
function applyCrystalRules() {
  for (const crystalItem of crystals) {
    if (crystalItem.b !== crystalCourse.i || crystalItem.got) {
      continue;
    }
    const position = crystalItem.m.position;
    if (Math.hypot(player.x - position.x, player.y + 0.7 - position.y, player.z - position.z) < 1.2) {
      crystalItem.got = true;
      crystalItem.m.visible = false;
      takenCrystals.add(crystalItem.id);
      store.set('gemGot', [...takenCrystals]);
      crystalWallet++;
      store.set('gemW', crystalWallet);
      updateWallets();
      updateHud();
      playSequence([1047, 1568, 2093, 2637], 0.05, 0.3, 0.08);
      throwConfetti(position.x, position.y, position.z, 14, 5);
    }
  }
  if (
    player.ground === currentPlace().goal &&
    Math.hypot(player.x - currentPlace().gx.x, player.z - currentPlace().gx.z) < 2.6
  ) {
    leaveCrystalCourse(true);
    return;
  }
  if (player.y < player.floor - 14 || player.y < -30) {
    die();
  }
}

// Siger, hvor tæt man er på en portal.
const compassText = () => {
  const q = portals.find((q) => q.n === courseIndex);
  if (!q) {
    return '';
  }
  const distance = Math.hypot(player.x - q.x, player.y - q.y, player.z - q.z);
  return distance < 7 ? 'brandvarmt!' : distance < 13 ? 'varmt' : distance < 22 ? 'lunkent' : 'koldt';
};

// Springer til en bane, man allerede har nået.
function goToCourse(newIndex) {
  if (newIndex < 0 || newIndex > highestCourse || activePark) {
    return;
  }
  if (newIndex > courseIndex) {
    hasSkipped = true;
  }
  reachCourse(newIndex);
  spawnPlayer();
  cameraYaw = worldCourses[courseIndex].h;
  document.activeElement?.blur();
}

// Spilleren faldt ned eller ramte noget farligt.
function die() {
  if (crystalCourse) {
    sounds.fall();
    spawnPlayer();
    cameraYaw = currentPlace().h;
    return;
  }
  if (multiplayer) {
    returnToSafePlace();
    return;
  }
  if (activePark) {
    sounds.fall();
    spawnPlayer();
    cameraYaw = activePark.h;
    return;
  }
  falls++;
  courseFalls++;
  sounds.fall();
  spawnPlayer();
  cameraYaw = worldCourses[courseIndex].h;
  updateHud();
  saveRun();
  if (courseFalls === 5) {
    showToast('Svært? Køb hjælp i butikken', 3500);
  }
  if (courseFalls === 10 && courseIndex < worldCourses.length - 1) {
    showToast('Nu er det gratis at springe banen over i butikken', 4000);
  }
}

// Begynder forfra eller fortsætter.
function startRun(continueRun) {
  startAudio();
  activePark = null;
  setPower('');
  updateParkHud();
  const savedRun = continueRun && store.get(runKey(), null);
  courseIndex = 0;
  runTime = 0;
  falls = 0;
  hasSkipped = !!savedRun?.dirty;
  worldCourses.forEach((s) => s.flag.material.color.set('#c3cbe0'));
  worldStars.forEach((s, i) => {
    s.got = !!savedRun?.stars?.[i];
    s.m.visible = !s.got;
  });
  if (savedRun) {
    runTime = savedRun.run || 0;
    falls = savedRun.falls || 0;
    courseIndex = Math.min(savedRun.cp || 0, worldCourses.length - 1);
  }
  solids.forEach((o) => {
    if (o.vanish) {
      o.on = true;
      o.vt = 0;
      o.m.visible = true;
      o.m.scale.setScalar(1);
    }
  });
  reachCourse(courseIndex);
  if (savedRun?.cheat) {
    activeCheats = { ...savedRun.cheat };
    if (activeCheats.fly) {
      setPower('fly');
    }
    saveRun();
  }
  spawnPlayer();
  cameraYaw = worldCourses[courseIndex].h;
  showScreen('play');
}

const POWER_NAMES = { fly: 'Du flyver', fast: 'Hurtig', slow: 'Langsom', '': 'Normal' };

// Skifter mellem at flyve, løbe hurtigt, gå langsomt og være normal.
function setPower(newPower) {
  power = newPower;
  wings.forEach((w) => (w.visible = newPower === 'fly'));
  byId('jump').textContent = newPower === 'fly' ? 'Flyv' : 'Hop';
}

function updateParkHud() {
  byId('prog').hidden = byId('sbox').hidden = !!activePark;
  byId('skip').hidden = world === OWN_WORLD || !!activePark;
}

// Går til legepladsen.
function enterPark() {
  startAudio();
  crystalCourse = null;
  activeCheats = {};
  activePark = PARK;
  updateNearby();
  setPower('');
  updateParkHud();
  spawnPlayer();
  cameraYaw = PARK.h;
  showScreen('play');
  document.activeElement?.blur();
  showToast('Velkommen til legepladsen! Gå ind i en port', 3200);
}

// Skifter skærm og viser de rigtige knapper.
function showScreen(newScreen) {
  if (newScreen === 'menu') {
    crystalCourse = null;
    if (world >= 0) {
      setWorld(-1);
    }
  }
  byId('wpark').hidden = world >= 0;
  byId('wworld').hidden = world < 0 || world === OWN_WORLD;
  byId('wbuild').hidden = byId('pbuild').hidden = world !== OWN_WORLD || !!multiplayer;
  byId('edui').hidden = newScreen !== 'edit';
  if (newScreen !== 'edit') {
    selectionBox.visible = false;
  }
  if (newScreen === 'play' && multiplayer) {
    newScreen = 'co';
  }
  if (newScreen === 'pause' && multiplayer) {
    sendStatus(0);
  }
  if (newScreen === 'menu') {
    if (multiplayer) {
      leaveMultiplayer();
    }
    activePark = null;
    setPower('');
    updateParkHud();
    byId('mpark').hidden = !store.get('done50', 0) && store.get('best50', null) === null;
  }
  mode = newScreen;
  document.body.dataset.m = newScreen;
  for (const [id, k] of [
    ['menu', 'menu'],
    ['pause', 'pause'],
    ['win', 'win'],
    ['shop', 'shop'],
    ['levels', 'levels'],
    ['coop', 'coop'],
    ['keys', 'keys'],
    ['worlds', 'worlds'],
    ['builds', 'builds'],
  ]) {
    byId(id).hidden = k !== newScreen;
  }
  {
    const notPlaying = newScreen !== 'play' && newScreen !== 'co';
    byId('prog').hidden = notPlaying || !!activePark;
    byId('sbox').hidden = notPlaying || !!activePark || !!multiplayer;
    if (crystalCourse) {
      byId('sbox').hidden = true;
    }
    byId('gbox').hidden = notPlaying || !crystalCourse;
    byId('bout').hidden = !crystalCourse;
    byId('time').hidden = byId('pbtn').hidden = notPlaying;
    byId('shopbtn').hidden =
      newScreen === 'shop' ||
      newScreen === 'levels' ||
      newScreen === 'coop' ||
      newScreen === 'keys' ||
      newScreen === 'worlds' ||
      newScreen === 'builds' ||
      newScreen === 'edit' ||
      world === OWN_WORLD ||
      !!multiplayer;
    byId('views').hidden = !multiplayer;
  }
  byId('touch').hidden = newScreen !== 'play' || !isTouch;
  for (const k in pressedKeys) {
    pressedKeys[k] = 0;
  }
  touchStick.x = touchStick.y = 0;
  if (newScreen === 'menu') {
    const r = store.get('run', null);
    byId('cont').hidden = !(r && r.cp > 0);
    if (r) {
      byId('cont').textContent = 'Fortsæt på bane ' + (r.cp + 1);
    }
    byId('mlev').hidden = !highestCourse;
    courseIndex = 0;
    updateNearby();
    updateSky(1);
    spawnPlayer();
  }
  updateCheatChips();
  byId('skip').hidden = !!activePark || !!multiplayer || !!crystalCourse;
  if (newScreen === 'co') {
    updateMultiplayerHud();
  }
  if (newScreen === 'pause') {
    byId('pinfo').textContent = multiplayer?.own
      ? `Bane: ${multiplayer.data.n}`
      : crystalCourse
        ? `Krystalbane: ${currentPlace().name}.`
        : multiplayer
          ? `Bane ${multiplayer.c + 1}: ${currentPlace().name}.`
          : activePark
            ? 'Du er på legepladsen.'
            : `Bane ${courseIndex + 1}: ${worldCourses[courseIndex].name}. Tid ${formatTime(runTime)}, ${falls} fald.`;
  }
}

// Spilleren er i mål.
function finishRun() {
  if (world === OWN_WORLD) {
    const starsTaken = worldStars.filter((s) => s.got).length;
    const ownCourse = ownCourses[playedOwnCourse];
    if (ownCourse) {
      ownCourse.done = 1;
      saveOwnCourses();
    }
    byId('wt').textContent = formatTime(runTime);
    byId('ws').textContent = starsTaken + '/' + worldStars.length;
    byId('wf').textContent = falls;
    byId('wtext').textContent = `Du klarede "${WORLDS[OWN_WORLD].n}"!`;
    sounds.win();
    showScreen('win');
    return;
  }
  if (world >= 0) {
    const finishedWorld = WORLDS[world];
    const starsTaken = worldStars.filter((s) => s.got).length;
    const firstTime = !store.get('doneL' + world, 0);
    const nextWorldName = world + 1 < OWN_WORLD && !isWorldOpen(world + 1) ? WORLDS[world + 1].n : '';
    store.set('doneL' + world, 1);
    if (firstTime) {
      crystalWallet += 10;
      store.set('gemW', crystalWallet);
    }
    store.set(runKey(), null);
    byId('wt').textContent = formatTime(runTime);
    byId('ws').textContent = starsTaken + '/' + worldStars.length;
    byId('wf').textContent = falls;
    byId('wtext').textContent =
      `${finishedWorld.n} er klaret. Du får 10 stjerner${firstTime ? ' og 10 krystaller' : ''}.${nextWorldName ? ' ' + nextWorldName + ' er låst op!' : ''}`;
    starWallet += 10;
    store.set('wallet', starWallet);
    updateWallets();
    sounds.win();
    showScreen('win');
    return;
  }
  const starsTaken = worldStars.filter((s) => s.got).length;
  const bestTime = store.get('best50', null);
  const isRecord = !hasSkipped && (bestTime === null || runTime < bestTime);
  if (isRecord) {
    store.set('best50', runTime);
  }
  if (store.get('best', null) === null) {
    store.set('best', runTime);
  }
  store.set('done50', 1);
  store.set('run', null);
  byId('wt').textContent = formatTime(runTime);
  byId('ws').textContent = starsTaken + '/' + worldStars.length;
  byId('wf').textContent = falls;
  byId('wtext').textContent =
    (starsTaken === worldStars.length ? 'Alle stjerner er samlet. Flot! ' : '') +
    (hasSkipped
      ? 'Du har klaret den sidste bane. '
      : bestTime === null
        ? 'Kan du gøre det hurtigere næste gang?'
        : isRecord
          ? 'Ny rekord! Den gamle var ' + formatTime(bestTime) + '.'
          : 'Rekorden er ' + formatTime(bestTime) + '.');
  byId('wtext').textContent += ' Du får 10 stjerner i bonus til butikken.';
  starWallet += 10;
  store.set('wallet', starWallet);
  updateWallets();
  sounds.win();
  showScreen('win');
}
