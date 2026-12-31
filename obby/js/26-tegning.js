/*
  Tegner billedet og holder spillet i gang. Denne fil skal indlæses til sidst, for den starter spillet.
*/

const cameraPosition = new three.Vector3();
const cameraTarget = new three.Vector3();
const tmpVector = new three.Vector3();
let cameraHeight = 0;
let runAnimation = 0;

// Tilpasser billedet til vinduet.
function resizeCanvas() {
  const width = innerWidth;
  const height = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.6 : 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.fov = width < height ? 70 : 58;
  camera.updateProjectionMatrix();
}

addEventListener('resize', resizeCanvas);

resizeCanvas();

// Det, der står mellem kameraet og spilleren, bliver gennemsigtigt
function renderWithSeeThrough(x, y, z) {
  const cameraAt = camera.position;
  const changed = [];
  for (const o of nearby.s) {
    if (!o.on || !o.m.visible) {
      continue;
    }
    let hit = false;
    for (let k = 2; k <= 24 && !hit; k++) {
      const t = k / 24;
      const lineY = y + (cameraAt.y - y) * t;
      if (lineY > o.y + 0.2 || lineY < o.y - o.t - 0.2) {
        continue;
      }
      const [localX, localZ] = toLocal(o, x + (cameraAt.x - x) * t, z + (cameraAt.z - z) * t, o.yaw);
      hit = o.r
        ? Math.hypot(localX, localZ) < o.r + 0.25
        : Math.abs(localX) < o.w / 2 + 0.25 && Math.abs(localZ) < o.d / 2 + 0.25;
    }
    if (hit) {
      const m = o.m.material;
      o.gm ??= (Array.isArray(m) ? m : [m]).map((q) => {
        const g = q.clone();
        g.transparent = true;
        g.opacity = 0.2;
        g.depthWrite = false;
        return g;
      });
      changed.push([o.m, m]);
      o.m.material = Array.isArray(m) ? o.gm : o.gm[0];
    }
  }
  renderer.render(scene, camera);
  for (const [m, q] of changed) {
    m.material = q;
  }
}

// Tegner bunden i de verdener, der har en.
function drawGround(dt, x, z) {
  ground.visible = world >= 0 && !!WORLDS[world].floor;
  if (ground.visible) {
    const L = WORLDS[world];
    const k = 520 / 36;
    ground.position.set(
      x,
      world === OWN_WORLD
        ? -21
        : (ground.gy =
            (ground.gy ?? currentPlace().y) +
            (currentPlace().y - (ground.gy ?? currentPlace().y)) * Math.min(1, dt * 2)) - 21,
      z,
    );
    floorTexture.offset.set((x / k) % 1, (-z / k + (L.lava ? gameTime * 0.05 : 0)) % 1);
    ground.material.color.set(L.floor[0]);
    ground.material.emissive.set(L.lava ? '#ff3d00' : '#000000');
    ground.material.emissiveIntensity = L.lava ? 0.55 : 0;
  }
}

// Flytter konfettien.
function updateConfetti(dt) {
  const placer = (updateConfetti.M ??= new three.Object3D());
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    const piece = confettiPieces[i];
    if (piece.l > 0) {
      piece.l -= dt;
      piece.v.y -= piece.g * dt;
      piece.p.addScaledVector(piece.v, dt);
      placer.position.copy(piece.p);
      placer.rotation.set(piece.l * 9, piece.l * 7, i);
      placer.scale.setScalar(Math.max(0, Math.min(1, piece.l * 2)));
    } else {
      placer.scale.setScalar(0);
    }
    placer.updateMatrix();
    confettiMesh.setMatrixAt(i, placer.matrix);
  }
  confettiMesh.instanceMatrix.needsUpdate = true;
}

// Tegner spillet for én spiller.
function drawGame(dt) {
  hero.position.set(player.x, player.y, player.z);
  heroTurn += (heroTurnTarget - heroTurn) * Math.min(1, dt * 6);
  hero.rotation.y = player.face + (mode === 'menu' || mode === 'shop' ? heroTurn : 0);
  const speed = Math.hypot(player.vx, player.vz);
  runAnimation += speed * dt * 2.1;
  player.sq *= Math.exp(-dt * 9);
  body.scale.set(1 - player.sq * 0.5, 1 + player.sq, 1 - player.sq * 0.5);
  body.rotation.x = player.fling
    ? -1.15
    : player.stun > 0
      ? Math.sin(player.stun * 18) * 0.6
      : -Math.min(0.22, speed * 0.02);
  const swing = player.ground ? Math.sin(runAnimation) * Math.min(1, speed / 5) : 0;
  feet[0].rotation.x = swing * 1.1;
  feet[1].rotation.x = -swing * 1.1;
  const facesCamera =
    mode === 'menu' ||
    mode === 'win' ||
    mode === 'shop' ||
    mode === 'coop' ||
    ((mode === 'levels' || mode === 'keys' || mode === 'worlds' || mode === 'builds') &&
      previousScreen === 'menu');
  const inAir = !player.ground && !facesCamera;
  arms[0].rotation.x = -swing;
  arms[1].rotation.x = swing;
  arms[0].rotation.z = inAir ? -2.3 : -0.35;
  arms[1].rotation.z = inAir ? 2.3 : 0.35;
  if (facesCamera) {
    arms[1].rotation.z = 2.5 + Math.sin(gameTime * 7) * 0.3;
    body.position.y = Math.abs(Math.sin(gameTime * 3.2)) * 0.12;
  } else {
    body.position.y = 0;
  }
  shieldBubble.visible = !!activeCheats.shield && mode === 'play';
  backGroup.visible = !wings[0].visible;
  if (wings[0].visible) {
    wings.forEach(
      (w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(gameTime * (player.ground ? 3 : 14)) * 0.45),
    );
  }
  if (propeller) {
    propeller.rotation.y += dt * (inAir ? 30 : 8);
  }
  const groundY = groundBelow(player.x, player.y, player.z, 0.1);
  heroShadow.visible = groundY > -1e8;
  heroShadow.position.set(player.x, groundY + 0.03, player.z);
  heroShadow.scale.setScalar(Math.max(0.5, 1 - (player.y - groundY) * 0.05));
  stars.forEach((place, i) => {
    if (place.got) {
      return;
    }
    place.m.rotation.y = gameTime * 2 + i;
    if (place.on) {
      place.m.position.set(place.on.x + place.off.x, place.on.y + place.off.y, place.on.z + place.off.z);
    }
  });
  updateConfetti(dt);
  movePet(dt, facesCamera);
  if (jetpackFlame) {
    jetpackFlame.scale.y = 0.8 + Math.random() * 0.5;
    jetpackFlame.visible = !player.ground || facesCamera;
  }
  if (crystalCourse) {
    for (const g of crystals) {
      if (g.b === crystalCourse.i && !g.got) {
        g.m.rotation.y = gameTime * 2 + g.id;
        if (g.on) {
          g.m.position.set(g.on.x + g.off.x, g.on.y + g.off.y, g.on.z + g.off.z);
        }
      }
    }
  }
  if (facesCamera) {
    const portrait = innerWidth < innerHeight && innerWidth <= 640;
    const h = player.face;
    const off = portrait ? 0 : mode === 'shop' ? -1.5 : 1.5;
    const distance = portrait ? 6.4 : 5.2;
    tmpVector.set(-Math.sin(h), 0, -Math.cos(h));
    const rx = -tmpVector.z;
    const rz = tmpVector.x; // venstre på skærmen, når man ser figuren forfra
    cameraPosition.set(
      player.x + tmpVector.x * distance,
      player.y + (portrait ? 1.6 : 2),
      player.z + tmpVector.z * distance,
    );
    cameraTarget.set(player.x + rx * off, player.y + (portrait ? -1.1 : 0.95), player.z + rz * off);
    if (mode === 'win' && Math.random() < dt * 5) {
      throwConfetti(
        player.x + (Math.random() - 0.5) * 9,
        player.y + 4 + Math.random() * 3,
        player.z + (Math.random() - 0.5) * 9,
        16,
        5,
      );
    }
    camera.position.copy(cameraPosition);
    if (mode !== 'shop' || (previousScreen !== 'play' && previousScreen !== 'pause')) {
      cameraHeight = player.y;
      cameraYaw = h;
    }
  } else {
    const place = currentPlace();
    manualCamera = Math.max(0, manualCamera - dt);
    if (place.free) {
      if (!manualCamera) {
        cameraYaw -= readInput().x * dt * (power === 'slow' ? 0.9 : 1.8);
        cameraPitch += (0.36 - cameraPitch) * Math.min(1, dt * 2);
      }
    } else if (!manualCamera) {
      cameraYaw +=
        normalizeAngle((place.look ? place.look(player) : place.h) - cameraYaw) * Math.min(1, dt * 2.6);
      cameraPitch += (0.42 - cameraPitch) * Math.min(1, dt * 2);
    }
    cameraHeight += (player.y - cameraHeight) * Math.min(1, dt * (player.y < cameraHeight ? 9 : 5));
    const distance = innerWidth < innerHeight ? 9.5 : 8.2;
    const flatDistance = Math.cos(cameraPitch) * distance;
    camera.position.set(
      player.x + Math.sin(cameraYaw) * flatDistance,
      cameraHeight + 1.4 + Math.sin(cameraPitch) * distance,
      player.z + Math.cos(cameraYaw) * flatDistance,
    );
    cameraTarget.set(
      player.x - Math.sin(cameraYaw) * 1.8,
      cameraHeight + 1.3,
      player.z - Math.cos(cameraYaw) * 1.8,
    );
    if (cameraShake > 0) {
      cameraShake -= dt;
      camera.position.x += (Math.random() - 0.5) * cameraShake * 0.7;
      camera.position.y += (Math.random() - 0.5) * cameraShake * 0.7;
    }
  }
  if (activeCheats.komp && mode === 'play' && !crystalCourse) {
    const c = compassText();
    if (c !== compassText.l) {
      compassText.l = c;
      updateCheatChips();
    }
  }
  updateSky(Math.min(1, dt * 1.5));
  camera.lookAt(cameraTarget);
  sky.position.copy(camera.position);
  sun.target.position.set(player.x, player.y, player.z);
  sun.position.set(player.x + 22, player.y + 42, player.z + 17);
  drawGround(dt, player.x, player.z);
  const courseDirection = currentPlace().h;
  rainbow.position.set(
    player.x - Math.sin(courseDirection) * 170,
    player.y - 30,
    player.z - Math.cos(courseDirection) * 170,
  );
  rainbow.rotation.y = courseDirection;
  if (facesCamera) {
    renderer.render(scene, camera);
  } else {
    renderWithSeeThrough(player.x, player.y + 1, player.z);
  }
}

let lastFrameTime = 0;
let unusedTime = 0;

// Fysikken regner i faste skridt på 1/120 sekund, så spillet er lige hurtigt på alle skærme.
const TIME_STEP = 1 / 120;

// Kører én gang for hvert billede.
function gameFrame(now) {
  requestAnimationFrame(gameFrame);
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000 || 0);
  lastFrameTime = now;
  if (mode === 'play') {
    unusedTime += dt;
    while (unusedTime >= TIME_STEP && mode === 'play') {
      unusedTime -= TIME_STEP;
      runTime += TIME_STEP;
      simulateStep(TIME_STEP, readInput());
    }
    byId('time').textContent = activePark ? POWER_NAMES[power] : formatTime(runTime);
  } else if (mode === 'co') {
    multiplayerFrame(dt);
  } else if (mode === 'edit') {
    gameTime += dt;
    for (const f of nearby.t) {
      f(gameTime);
    }
  } else if (
    mode !== 'pause' &&
    ((mode !== 'shop' && mode !== 'levels' && mode !== 'keys' && mode !== 'worlds' && mode !== 'builds') ||
      previousScreen === 'menu' ||
      previousScreen === 'win')
  ) {
    gameTime += dt;
    for (const f of nearby.t) {
      f(gameTime);
    }
    if (
      mode === 'menu' ||
      mode === 'coop' ||
      ((mode === 'shop' || mode === 'levels' || mode === 'keys' || mode === 'worlds' || mode === 'builds') &&
        previousScreen === 'menu')
    ) {
      player.y = groundBelow(player.x, player.y + 0.1, player.z);
      player.ground = null;
      player.vx = player.vz = 0;
    } else {
      player.vx = player.vz = 0;
      player.ground = solids[0];
    }
  }
  playMusic();
  if (!window.__hold) {
    if (multiplayer) {
      drawMultiplayer(mode === 'pause' ? 0 : dt);
    } else if (mode === 'edit') {
      drawEditor(dt);
    } else {
      drawGame(mode === 'pause' ? 0 : dt);
    }
  }
}

showScreen('menu');

synk.alt();

player.face = worldCourses[0].h;

requestAnimationFrame(gameFrame);

window.himmelhop = {
  P: player,
  stages,
  solids,
  hazards,
  stars,
  step: simulateStep,
  draw: drawGame,
  start: startRun,
  reach: reachCourse,
  spawn: spawnPlayer,
  goal: goalPosition,
  groundBelow,
  get cp() {
    return courseIndex;
  },
  get mode() {
    return mode;
  },
  get time() {
    return gameTime;
  },
  get falls() {
    return falls;
  },
  DT: TIME_STEP,
  setYaw(y) {
    cameraYaw = y;
  },
  av: avatar,
  look: saveOutfit,
  closet: updateWardrobe,
  openShop,
  goTo: goToCourse,
  A: nearby,
  portals,
  BON: crystalCourses,
  gems: crystals,
  enterBonus: enterCrystalCourse,
  leaveBonus: leaveCrystalCourse,
  get bonus() {
    return crystalCourse;
  },
  get gemW() {
    return crystalWallet;
  },
  set gemW(v) {
    crystalWallet = v;
    updateWallets();
  },
  CO: coopCourses,
  coStart: startMultiplayer,
  coStep: stepMultiplayer,
  coSet: setMultiplayerCourse,
  PARTS: BUILD_PARTS,
  addPart,
  openEd: openEditor,
  playOwn: playOwnCourse,
  newWork: createOwnCourse,
  get ed() {
    return editor;
  },
  get works() {
    return ownCourses;
  },
  OWN: OWN_WORLD,
  LANDS: WORLDS,
  setLand: setWorld,
  SONGS,
  songNow: songForNow,
  get SS() {
    return worldCourses;
  },
  setNorm(a, b, c, d) {
    playsNormalCourses = a;
    separateScreens = b;
    playsOwnCourses = !!c;
    chosenOwnCourse = d || 0;
  },
  coDraw: drawMultiplayer,
  hear: receivePlayers,
  crew: allPlayers,
  active: isButtonActive,
  HEAD: FRIEND_HEAD,
  get co() {
    return multiplayer;
  },
  set coN(n) {
    localPlayers = n;
  },
  get peak() {
    return highestCourse;
  },
  set peak(v) {
    highestCourse = v;
  },
  get cheat() {
    return activeCheats;
  },
  give(n) {
    starWallet = n;
    updateWallets();
  },
  winds,
  get wallet() {
    return starWallet;
  },
  goPark: enterPark,
  PARK,
  pc: parkCenter,
  plates: powerPads,
  rings: flyingRings,
  keys: pressedKeys,
  setPower,
  get power() {
    return power;
  },
};
