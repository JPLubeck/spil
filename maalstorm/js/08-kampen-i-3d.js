/*
  Tegner kampen: figurer, bold, ringe, kamera og straffespark.
*/

// Målmændenes trøjer.
const KEEPER_KITS = [
  { a: '#ffd021', b: '#17191c', p: 0 },
  { a: '#35c9b4', b: '#17191c', p: 0 },
];

// Drejer en figur blødt mod en retning.
const turnModel = (model, dx, dy, amount) => {
  const rig = model.userData;
  const angle = Math.atan2(dx, dy);
  let difference = angle - rig.yaw;
  difference = Math.atan2(Math.sin(difference), Math.cos(difference));
  rig.yaw += difference * amount;
  model.rotation.y = rig.yaw;
};

let modelOfPlayer = new Map();

// Laver 3D-figurer til alle spillere.
function createTeamModels() {
  if (!renderer || !match) {
    return;
  }
  playerModels.forEach(disposeModel);
  modelOfPlayer = new Map();
  playerModels = match.pl.map((p) => {
    const m = createPlayerModel(p.who, p.gk ? KEEPER_KITS[p.t] : kitsInPlay[p.t], p.gk, true);
    modelOfPlayer.set(p, m);
    return m;
  });
  cameraState.init = false;
}

// Viser kun de spillere, der er på banen.
function showActiveModels(show) {
  const alive = new Set(match.pl.map((p) => modelOfPlayer.get(p)));
  for (const m of playerModels) {
    m.visible = show && alive.has(m);
  }
}

// Viser en enkelt spiller på siden Mit hold.
function showPreview(i) {
  if (!renderer) {
    return;
  }
  disposeModel(previewModel);
  previewModel =
    i == null ? null : createPlayerModel(state.sq[i], i === 0 ? KEEPER_KITS[0] : kitsInPlay[0], i === 0);
}

// Giver publikum og reklamer holdenes farver.
function recolorStadium() {
  if (!renderer) {
    return;
  }
  const cs = [
    kitsInPlay[0].a,
    kitsInPlay[0].a,
    kitsInPlay[0].b,
    kitsInPlay[1].a,
    kitsInPlay[1].b,
    '#e7e2d6',
    '#3c4c5c',
    '#a8b3ba',
  ].map(linearColor);
  for (const b of fanBodies) {
    b.userData.r.forEach((r, i) => b.setColorAt(i, cs[(r * 8) | 0]));
    b.instanceColor.needsUpdate = true;
  }
  for (const m of adBoards) {
    const n = Math.round(m.userData.len / 145);
    const [c, x] = createCanvas(n * 256, 48);
    for (let i = 0; i < n; i++) {
      const k = i % 3 === 2 ? { a: '#10281b', name: 'Målstorm' } : kitsInPlay[i % 3];
      x.fillStyle = k.a;
      x.fillRect(i * 256, 0, 255, 48);
      x.fillStyle = colorDistance(k.a, '#ffffff') < 230 ? '#10281b' : '#fff';
      x.font = 'italic 800 35px "Barlow Condensed",sans-serif';
      x.textAlign = 'center';
      x.fillText(k.name, i * 256 + 128, 36, 236);
    }
    if (m.material.map) {
      m.material.map.dispose();
    }
    m.material.map = createTexture(c);
    m.material.needsUpdate = true;
  }
}

let sceneClock = 0;
let penaltyModelKey = '';

// Sætter kameraet.
const placeCamera = (px, py, pz, tx, ty, tz, ox, oy) => {
  camera.position.set(px, py, pz);
  camera.aspect = viewWidth / viewHeight;
  if (ox || oy) {
    camera.setViewOffset(viewWidth, viewHeight, -ox, oy, viewWidth, viewHeight);
  } else {
    camera.clearViewOffset();
  }
  camera.updateProjectionMatrix();
  camera.lookAt(tx, ty, tz);
};

// Flytter solens skygger derhen, hvor kameraet kigger.
function aimSunlight(x, z, r) {
  sunLight.position.set(x - 300, 560, z + 270);
  sunLight.target.position.set(x, 0, z);
  const c = sunLight.shadow.camera;
  if (c.right !== r) {
    c.left = -r;
    c.right = r;
    c.top = r;
    c.bottom = -r;
    c.updateProjectionMatrix();
  }
}

// Reprisens kamera: først fra siden, derefter bag målet.
const replayCamera = { part: -1, x: 0, y: 0, z: 0, tx: 0, tz: 0 };

function placeReplayCamera(dt, aspect) {
  const side = match.gt === 0 ? 1 : -1;
  const goalX = (side * PITCH_LENGTH) / 2;
  const ball = ballMesh.position;
  const length = match.rp ? match.rp.f.length : 1;
  const progress = match.rp ? match.rp.i / length : 0;
  const part = match.rp && match.rp.i >= replayCut(length) ? 1 : 0;
  const isTall = aspect < 1;
  let goal;
  if (part === 0) {
    const away = (isTall ? 330 : 255) - progress * 75;
    goal = [ball.x - side * 60, 58, ball.z + away, ball.x + side * 22, ball.z - 8];
    camera.fov = 30;
  } else {
    const corner = replayCamera.part === 1 ? replayCamera.corner : ball.z > 0 ? -1 : 1;
    replayCamera.corner = corner;
    const slide = (progress - 2 / 3) * 3;
    goal = [goalX + side * 80, 70 - slide * 10, corner * (62 - slide * 22), side * Math.min(side * ball.x, side * goalX - 6), ball.z * (isTall ? 1 : 0.85)];
    camera.fov = isTall ? 54 : 38;
  }
  const c = replayCamera;
  const amount = c.part === part ? Math.min(1, dt * 7) : 1;
  c.part = part;
  ['x', 'y', 'z', 'tx', 'tz'].forEach((k, i) => (c[k] += (goal[i] - c[k]) * amount));
  placeCamera(c.x, c.y, c.z, c.tx, 17, c.tz, 0, 0);
  aimSunlight(c.tx, c.tz, isTall ? 260 : 220);
}

// Skjuler spillere, der står lige foran kameraet i reprisen.
function hidePlayersAtCamera() {
  for (const m of playerModels) {
    if (m.visible && distance(m.position.x - camera.position.x, m.position.z - camera.position.z) < 85) {
      m.visible = false;
    }
  }
}

// Reprisen vises skarpere end kampen, hvis enheden kan følge med.
let canShowSharpReplay = true;
let startPixelRatio = 0;

function setReplaySharpness(isReplay) {
  startPixelRatio = startPixelRatio || pixelRatio;
  const isSharp = isReplay && canShowSharpReplay && pixelRatio === startPixelRatio;
  const wanted = isSharp ? Math.max(pixelRatio, Math.min(devicePixelRatio || 1, isLowPower ? 2.4 : 2)) : pixelRatio;
  if (renderer.getPixelRatio() !== wanted) {
    renderer.setPixelRatio(wanted);
  }
}

// Tegner et billede: figurer, bold, ringe og kamera.
function renderScene(dt) {
  sceneClock += dt;
  {
    const o = currentWeather === 'regn' ? rainLines : currentWeather === 'sne' ? snowPoints : null;
    if (o && !reducedMotion) {
      const a = o.geometry.attributes.position;
      const s = currentWeather === 'regn' ? 620 : 55;
      const n = a.array;
      const st = currentWeather === 'regn' ? 6 : 3;
      for (let i = 1; i < n.length; i += st) {
        n[i] -= s * dt;
        if (st === 6) {
          n[i + 3] -= s * dt;
        }
        if (n[i] < 0) {
          n[i] += 420;
          if (st === 6) {
            n[i + 3] += 420;
          }
        }
      }
      a.needsUpdate = true;
      o.position.set(penalty ? PITCH_LENGTH / 2 - 150 : cameraState.x, 0, penalty ? 0 : cameraState.z);
    }
  }
  const squadOpenNow = !byId('squad').hidden;
  const menuOpen = !byId('menu').hidden;
  const isWide = viewWidth > 800;
  const panelWidth = (squadOpenNow || menuOpen) && isWide ? 470 : 0;
  const freeWidth = viewWidth - panelWidth;
  const isCelebrating =
    match.phase === 'goal' || (penalty && penalty.ph === 'done' && penalty.res === 'MÅL!');
  if (!reducedMotion) {
    fanGroups.forEach(
      (g, i) =>
        (g.position.y =
          Math.max(0, Math.sin(sceneClock * (isCelebrating ? 11 : 1.7) + i * 2.1)) *
          (isCelebrating ? 8 : 0.9)),
    );
  }
  for (const t of [0, 1]) {
    playerRings[t].visible = playerArrows[t].visible = passMarkers[t].visible = false;
  }
  aimReticle.visible = aimReticle.dot.visible = false;
  ballMesh.visible = true;
  if (!penalty && penaltyModels.length) {
    penaltyModels.forEach(disposeModel);
    penaltyModels = [];
    penaltyModelKey = '';
  }
  if (squadOpenNow) {
    if (previewModel) {
      previewModel.position.set(0, 0, 0);
      previewModel.rotation.y = reducedMotion
        ? 0.35
        : Math.sin(sceneClock * 0.55) * 1.1 +
          ((sceneClock * 0.55) % 12.56 > 6.28 ? Math.PI : 0) * 0 +
          previewSpin;
      poseModel(previewModel, { t: sceneClock, ready: 0 });
      ballMesh.position.set(12, 5, 8);
    }
    camera.fov = isWide ? 27 : 30;
    const d = isWide ? 112 : 225;
    placeCamera(-20, 33, d, 0, isWide ? 20 : 20, 0, panelWidth / 2, isWide ? 0 : viewHeight * 0.285);
    aimSunlight(0, 0, 130);
  } else if (penalty) {
    renderPenalty(dt);
  } else {
    const b = match.ball;
    const f = Math.min(1, dt * 14);
    match.pl.forEach((p, i) => {
      const m = modelOfPlayer.get(p);
      if (!m) {
        return;
      }
      const sp = match.phase === 'rep' ? p.spd || 0 : distance(p.vx, p.vy);
      const isCheering = match.phase === 'goal' && p.t === match.gt ? 1 : 0;
      if (match.phase !== 'rep') {
        p.kt = Math.max(0, p.kt - dt * matchSpeed);
      }
      let roll = 0;
      let jump = 0;
      if (
        p.gk &&
        !b.own &&
        distance(b.vx, b.vy) > 300 &&
        Math.abs(b.x - p.x) < 85 &&
        b.vx * attackDirection(p.t) < 0
      ) {
        const z = b.y + (b.vy * (p.x - b.x)) / (b.vx || 1) - p.y;
        if (Math.abs(z) > 9) {
          roll = clamp(z / 22, -1, 1) * (p.t ? 1 : -1);
        }
        jump = Math.min(16, b.z * 0.4);
      }
      const u = m.userData;
      u.roll += (roll - u.roll) * Math.min(1, dt * 13);
      const j = isCheering && !reducedMotion ? Math.abs(Math.sin(p.run * 0.45)) * 9 : 0;
      m.position.set(worldX(p.x), j + jump * Math.abs(u.roll), worldZ(p.y));
      if (u.roll * u.roll > 0.02) {
        turnModel(m, attackDirection(p.t), 0, 0.4);
      } else if (p.sk > 0 && b.own === p) {
        m.userData.yaw += dt * 17;
        m.rotation.y = m.userData.yaw;
      } else if (sp < 20 && b.own !== p) {
        turnModel(m, b.x - p.x, b.y - p.y, Math.min(1, dt * 5));
      } else {
        turnModel(m, p.dx, p.dy, match.kb && p === match.act[p.t] ? Math.min(1, dt * 24) : f);
      }
      const hold = match.set && match.set.kind === 'ind' && match.set.p === p;
      const th = p.thr > 0;
      poseModel(m, {
        ph: p.run,
        mv: isCheering ? 0.35 : clamp(sp / 165, 0, 1.1),
        kick: th ? 0 : p.kt / 0.35,
        joy: isCheering,
        throwIn: hold ? 1 : th ? 1 - p.thr / 0.45 : 0,
        holding: hold,
        slide: p.lun > 0,
        roll: Math.abs(u.roll) > 0.03 ? u.roll : 0,
        ready: p.gk && sp < 60 ? 1 : 0,
        t: sceneClock + i,
      });
    });
    const bx = worldX(b.x);
    const bz = worldZ(b.y);
    const q = ballMesh.position;
    const dx = bx - q.x;
    const dz = bz - q.z;
    const dd = distance(dx, dz);
    if (dd > 0.01 && dd < 80) {
      ballMesh.rotateOnWorldAxis(vector(dz / dd, 0, -dx / dd), dd / 5);
    }
    q.set(bx, 5 + b.z, bz);
    if (match.set && match.set.kind === 'ind' && b.own === match.set.p) {
      const p = b.own;
      q.set(worldX(p.x) - p.dx * 2, 47, worldZ(p.y) - p.dy * 2);
    }
    if (!match.demo) {
      for (const t of [0, 1]) {
        if (match.hum[t] && match.act[t] && match.phase !== 'goal' && match.phase !== 'rep') {
          const p = match.act[t];
          const q = match.tgt[t];
          if (q && (!online || t === myTeam())) {
            passMarkers[t].visible = true;
            passMarkers[t].position.set(worldX(q.x), 0.7, worldZ(q.y));
          }
          playerRings[t].visible = playerArrows[t].visible = true;
          playerRings[t].position.set(worldX(p.x), 0.7, worldZ(p.y));
          playerArrows[t].position.set(worldX(p.x), 53 + Math.sin(sceneClock * 4), worldZ(p.y));
          playerArrows[t].rotation.y = sceneClock * 2;
        }
      }
    }
    const aspect = freeWidth / viewHeight;
    const goalCamera = match.phase === 'goal' && match.scorer && !match.demo;
    const targetWidth = goalCamera
      ? aspect > 1
        ? 250
        : 170
      : tacticalCamera && match.coach
        ? aspect > 1
          ? 1500
          : 900
        : aspect > 1
          ? match.demo
            ? 560
            : 690
          : 400;
    let focusX = bx + (b.own ? b.own.dx * 45 : clamp(b.vx * 0.12, -60, 60));
    let focusZ = bz;
    if (match.drill && !match.drill.end) {
      const p = match.drill.me;
      const k = match.drill.k;
      if (k === 'fart' || k === 'dribling') {
        const g = match.drill.gates[match.drill.on] || p;
        focusX = worldX(p.x * 0.6 + g.x * 0.4);
        focusZ = worldZ(p.y * 0.6 + g.y * 0.4);
        if (k === 'fart') {
          ballMesh.visible = false;
        }
      } else if (k === 'forsvar') {
        focusX = (worldX(p.x) + bx) / 2;
        focusZ = (worldZ(p.y) + bz) / 2;
      }
    }
    if (match.set && match.set.kind === 'hj') {
      focusX *= 0.8;
      focusZ *= 0.45;
    }
    if (goalCamera) {
      focusX = worldX(match.scorer.x);
      focusZ = worldZ(match.scorer.y);
    }
    const limitX = Math.max(0, PITCH_LENGTH / 2 - targetWidth * 0.33);
    focusX = clamp(focusX, -limitX, limitX);
    if (!goalCamera) {
      focusZ = clamp(focusZ, -MID_Y + 150, MID_Y - (aspect > 1 ? 190 : 230));
    }
    const e = cameraState.init ? Math.min(1, dt * 3.2) : 1;
    cameraState.init = true;
    cameraState.x += (focusX - cameraState.x) * e;
    cameraState.z += (focusZ - cameraState.z) * e;
    cameraState.w += (targetWidth - cameraState.w) * Math.min(1, dt * 2.2);
    camera.fov = 30;
    const d = cameraState.w / (2 * 0.268 * aspect);
    const elevation = tacticalCamera && match.coach ? 1.25 : aspect > 1 ? 0.53 : 0.8;
    const oy = match.coach ? byId('live').offsetHeight / 2 : 0;
    if (match.phase === 'rep') {
      placeReplayCamera(dt, aspect);
    } else {
      replayCamera.part = -1;
      placeCamera(
        cameraState.x,
        Math.sin(elevation) * d,
        cameraState.z + Math.cos(elevation) * d,
        cameraState.x,
        8,
        cameraState.z,
        panelWidth / 2,
        oy,
      );
    }
    if (match.phase !== 'rep') {
      aimSunlight(cameraState.x, cameraState.z, aspect > 1 ? 560 : 640);
    }
  }
  updateDrillScene();
  showActiveModels(!squadOpenNow && !penalty);
  const isReplay = !squadOpenNow && !penalty && match.phase === 'rep';
  if (isReplay) {
    hidePlayersAtCamera();
  }
  setReplaySharpness(isReplay);
  moveNets();
  renderer.render(scene, camera);
}

// Tegner straffesparket.
function renderPenalty(dt) {
  const keeperTeam = 1 - penalty.turn;
  const key = penalty.turn + '|' + penalty.sh.n + penalty.sh.no + '|' + penalty.gk.n;
  if (key !== penaltyModelKey) {
    penaltyModelKey = key;
    penaltyModels.forEach(disposeModel);
    penaltyModels = [
      createPlayerModel(penalty.sh, kitsInPlay[penalty.turn], false),
      createPlayerModel(penalty.gk, KEEPER_KITS[keeperTeam], true),
    ];
    for (const m of penaltyModels) {
      m.userData.yaw = 0;
    }
  }
  const [a, k] = penaltyModels;
  const goalX = PITCH_LENGTH / 2;
  const spotX = goalX - PENALTY_SPOT;
  const runUp = penalty.ph === 'run' ? clamp(penalty.t / 0.5, 0, 1) : penalty.ph === 'aim' ? 0 : 1;
  const flight =
    penalty.ph === 'fly'
      ? clamp(penalty.t / penalty.T, 0, 1)
      : penalty.ph === 'done' || penalty.ph === 'end'
        ? 1
        : 0;
  const scored = penalty.ph === 'done' && penalty.res === 'MÅL!';
  const ax = spotX - 62 + runUp * 54;
  const az = -46 + runUp * 38;
  a.position.set(ax, scored && !reducedMotion ? Math.abs(Math.sin(penalty.t * 7)) * 8 : 0, az);
  turnModel(a, spotX + 30 - ax, -az * 0.9, 1);
  poseModel(a, {
    ph: penalty.t * 15,
    mv: penalty.ph === 'run' ? 0.95 : 0,
    kick: penalty.ph === 'fly' && penalty.t < 0.3 ? 0.65 - penalty.t * 2 : 0,
    joy: scored ? 1 : 0,
    t: sceneClock,
  });
  const isDiving = penalty.dv && penalty.dv.t > 0;
  const z = penalty.ku * GOAL_HALF_WIDTH;
  const roll = isDiving ? clamp(penalty.ku * 2.1, -1, 1) : 0;
  k.position.set(goalX - 7, 0, z);
  k.visible = !penalty.noGk;
  turnModel(k, -1, 0, 1);
  poseModel(k, { ph: sceneClock * 5, mv: 0, ready: isDiving ? 0 : 1, roll: roll, t: sceneClock, joy: 0 });
  if (isDiving) {
    k.userData.piv.position.y = Math.max(
      5,
      20.6 +
        (penalty.kv * CROSSBAR_HEIGHT - 20.6) * Math.min(1, Math.abs(roll) + 0.3) -
        (penalty.ph === 'done' ? penalty.t * 34 : 0),
    );
  } else {
    k.position.z += Math.sin(sceneClock * 3) * 4;
  }
  let x = spotX;
  let y = 5;
  let Z = 0;
  if (flight) {
    const f = Math.min(1, flight);
    x = spotX + PENALTY_SPOT * f;
    y = 5 + (Math.max(5, penalty.v * CROSSBAR_HEIGHT) - 5) * f + Math.sin(f * Math.PI) * 7;
    Z = penalty.u * GOAL_HALF_WIDTH * f;
  }
  if (penalty.ph === 'done') {
    const t = penalty.t;
    if (penalty.sv) {
      x = goalX - 12 - t * 70;
      y = Math.max(5, y - t * t * 90);
      Z += Math.sign(penalty.u || 1) * t * 30;
    } else {
      x = goalX + Math.min(penalty.out ? 90 : 20, t * 160);
      y = Math.max(5, y - t * t * 110);
    }
  }
  ballMesh.position.set(x, y, Z);
  if (flight && flight < 1) {
    ballMesh.rotation.z -= dt * 18;
  }
  if (penalty.ph === 'aim' && isMyShot()) {
    const r = aimRingRadius();
    aimReticle.visible = aimReticle.dot.visible = true;
    aimReticle.position.set(goalX - 2, penalty.av * CROSSBAR_HEIGHT, penalty.au * GOAL_HALF_WIDTH);
    aimReticle.dot.position.copy(aimReticle.position);
    aimReticle.scale.set(r * GOAL_HALF_WIDTH, r * 1.3 * CROSSBAR_HEIGHT, 1);
  }
  placePenaltyCamera();
  aimSunlight(goalX - 120, 0, 260);
}

function placePenaltyCamera() {
  const gx = PITCH_LENGTH / 2;
  const asp = viewWidth / viewHeight;
  const back = viewWidth > 800 ? 235 : 260;
  camera.fov = Math.max(24, 2 * Math.atan(0.245 / asp) * 57.3);
  placeCamera(gx - PENALTY_SPOT - back, 92, 0, gx, viewWidth / viewHeight > 1 ? 4 : -10, 0, 0, 0);
  camera.updateMatrixWorld();
}

const unusedRay = renderer ? null : { v: null };

// Hvor i målet peger musen eller fingeren?.
function penaltyAimAt(e) {
  placePenaltyCamera();
  const r = new THREE.Raycaster();
  r.setFromCamera({ x: (e.clientX / viewWidth) * 2 - 1, y: 1 - (e.clientY / viewHeight) * 2 }, camera);
  const o = r.ray.origin;
  const d = r.ray.direction;
  const t = (PITCH_LENGTH / 2 - o.x) / d.x;
  return [(o.z + d.z * t) / GOAL_HALF_WIDTH, (o.y + d.y * t) / CROSSBAR_HEIGHT];
}

let previewSpin = 0.3;

// Sænk kvaliteten af sig selv på langsomme enheder
let slowFrameSum = 0;
let slowFrameCount = 0;
let replayFrameSum = 0;
let replayFrameCount = 0;

// Sænker kvaliteten af sig selv på langsomme enheder.
function lowerQualityIfSlow(raw) {
  if (document.hidden || raw > 0.5) {
    return;
  }
  // I reprisen er det kun reprisens egen skarphed, der bliver sat ned.
  if (match.phase === 'rep' && !penalty) {
    replayFrameCount++;
    replayFrameSum += raw;
    if (replayFrameCount >= 30) {
      canShowSharpReplay = canShowSharpReplay && replayFrameSum / replayFrameCount < 0.034;
      replayFrameCount = replayFrameSum = 0;
    }
    return;
  }
  replayFrameCount = replayFrameSum = 0;
  slowFrameCount++;
  slowFrameSum += raw;
  if (slowFrameCount >= 80) {
    const a = slowFrameSum / slowFrameCount;
    slowFrameCount = slowFrameSum = 0;
    if (a > 0.03) {
      if (pixelRatio > 1) {
        pixelRatio = Math.max(1, pixelRatio - 0.4);
        resizeView();
      } else if (sunLight.castShadow && sunLight.shadow.mapSize.x > 512) {
        sunLight.shadow.mapSize.set(512, 512);
        if (sunLight.shadow.map) {
          sunLight.shadow.map.dispose();
          sunLight.shadow.map = null;
        }
      } else if (pixelRatio > 0.7) {
        pixelRatio = 0.7;
        resizeView();
      }
    }
  }
}

// Hvor på banen peger musen?
// Hvor på banen peger musen?.
function pitchPointAt(cx, cy) {
  const r = new THREE.Raycaster();
  r.setFromCamera({ x: (cx / viewWidth) * 2 - 1, y: 1 - (cy / viewHeight) * 2 }, camera);
  const o = r.ray.origin;
  const d = r.ray.direction;
  if (d.y > -0.01) {
    return null;
  }
  const t = -o.y / d.y;
  return { x: o.x + d.x * t + PITCH_LENGTH / 2, y: o.z + d.z * t + MID_Y };
}
