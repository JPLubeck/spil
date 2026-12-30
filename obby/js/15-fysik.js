/*
  Bevægelse, tyngdekraft og sammenstød. simulateStep kører 120 gange i sekundet.
*/

// Omregner et sted til pladens egne mål, også når pladen er drejet.
const toLocal = (o, x, z, angle) => {
  const dx = x - o.x;
  const dz = z - o.z;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [dx * cos - dz * sin, dx * sin + dz * cos];
};

// Holder en vinkel mellem en halv omgang til hver side.
const normalizeAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Finder højden af pladen lige under et sted.
function groundBelow(x, y, z, margin = 0.0) {
  let highest = -1e9;
  for (const o of nearby.s) {
    if (!o.on || o.y > y + 0.3 || o.y < highest) {
      continue;
    }
    const [localX, localZ] = toLocal(o, x, z, o.yaw);
    if (
      o.r
        ? Math.hypot(localX, localZ) < o.r + margin
        : Math.abs(localX) < o.w / 2 + margin && Math.abs(localZ) < o.d / 2 + margin
    ) {
      highest = o.y;
    }
  }
  return highest;
}

// Tyngdekraften i den verden, man er i.
const worldGravity = () => (world >= 0 ? WORLDS[world].g : 1);

// Flytter spilleren og alt på banen et lille stykke tid frem.
function simulateStep(dt, controls, worldAlreadyMoved) {
  if (!worldAlreadyMoved) {
    if (multiplayer) {
      updateMultiplayerWorld(dt);
    }
    if (!multiplayer && mode === 'co') {
      return;
    }
    const worldDt = activeCheats.slow ? dt * 0.4 : dt;
    gameTime += worldDt;
    for (const f of nearby.t) {
      f(gameTime);
    }
    for (const o of nearby.s) {
      if (o.blink !== undefined) {
        const k = (gameTime / 3.6 + o.blink) % 1;
        o.on = k < 0.72;
        o.m.visible = o.on;
        o.m.position.x = o.x + (k > 0.56 && o.on ? Math.sin(gameTime * 55) * 0.05 : 0);
      }
      if (o.move) {
        Object.assign(o.p, { x: o.x, y: o.y, z: o.z, yaw: o.yaw });
        o.move(gameTime);
        syncMesh(o);
      }
      if (o.vt > 0) {
        o.vt -= o.on ? worldDt : dt;
        if (o.on) {
          const k = o.vt;
          o.m.position.x = o.x + Math.sin(gameTime * 60) * 0.04;
          if (k <= 0) {
            o.on = false;
            o.vt = 2.4;
            sounds.pop();
            o.m.visible = false;
            o.m.position.x = o.x;
            throwConfetti(o.x, o.y, o.z, 5, 3);
          }
        } else if (o.vt <= 0) {
          o.on = true;
          o.m.visible = true;
        }
      }
    }
  }
  const standingOn = player.ground;
  if (standingOn?.move) {
    player.x += standingOn.x - standingOn.p.x;
    player.y += standingOn.y - standingOn.p.y;
    player.z += standingOn.z - standingOn.p.z;
    const w = standingOn.yaw - standingOn.p.yaw;
    if (w) {
      const x = player.x - standingOn.x;
      const z = player.z - standingOn.z;
      const cos = Math.cos(w);
      const sin = Math.sin(w);
      player.x = standingOn.x + x * cos + z * sin;
      player.z = standingOn.z - x * sin + z * cos;
      player.face += w;
    }
  }
  if (standingOn?.belt) {
    player.x -= Math.sin(standingOn.hd) * standingOn.belt * dt;
    player.z -= Math.cos(standingOn.hd) * standingOn.belt * dt;
  }
  if (standingOn && standingOn.note && player.key !== standingOn) {
    playNote(standingOn.note, 0.5, { v: 0.2 });
    playNote(standingOn.note * 2, 0.3, { v: 0.05 });
    player.sq = -0.1;
  }
  if (standingOn) {
    player.key = standingOn;
  }
  player.stun = Math.max(0, player.stun - dt);
  player.boost = Math.max(0, player.boost - dt);
  player.buf = Math.max(0, player.buf - dt);
  player.coy = standingOn ? 0.12 : Math.max(0, player.coy - dt);
  let moveX = controls.x;
  let moveZ = controls.y;
  const moveLength = Math.hypot(moveX, moveZ);
  if (moveLength > 1) {
    moveX /= moveLength;
    moveZ /= moveLength;
  }
  const cos = Math.cos(controls.yaw);
  const sin = Math.sin(controls.yaw);
  const worldX = cos * moveX - sin * moveZ;
  const worldZ = -sin * moveX - cos * moveZ;
  const flying = power === 'fly';
  const speed =
    player.boost > 0 ? 14.5 : flying ? 10.5 : power === 'fast' ? 16 : power === 'slow' ? 2.4 : WALK_SPEED;
  const acceleration =
    (player.fling
      ? 0
      : player.stun > 0
        ? 6
        : standingOn?.ice
          ? moveLength > 0.1
            ? 13
            : 4
          : standingOn
            ? 70
            : 38) * dt;
  const missingX = worldX * speed - player.vx;
  const missingZ = worldZ * speed - player.vz;
  const missingLength = Math.hypot(missingX, missingZ);
  if (missingLength > 0) {
    const k = Math.min(1, acceleration / missingLength);
    player.vx += missingX * k;
    player.vz += missingZ * k;
  }
  if (moveLength > 0.15 && player.stun <= 0) {
    player.face += normalizeAngle(Math.atan2(-worldX, -worldZ) - player.face) * Math.min(1, dt * 14);
  }
  if (player.buf > 0 && player.coy > 0 && player.stun <= 0) {
    player.vy = activeCheats.jump ? JUMP_SPEED * 1.45 : JUMP_SPEED;
    player.buf = player.coy = 0;
    player.ground = null;
    player.sq = 0.25;
    player.jumped = true;
    sounds.jump();
  }
  if (player.jumped && !controls.jump && player.vy > 5) {
    player.vy -= GRAVITY * worldGravity() * 0.9 * dt;
  }
  if (flying && !(player.vy > 8)) {
    const want = controls.jump ? 7.5 : -2.6;
    player.vy += (want - player.vy) * Math.min(1, dt * 6);
    if (player.y > currentPlace().y + 38 && player.vy > 0) {
      player.vy = 0;
    }
    if (controls.jump && standingOn) {
      player.y += 0.06;
    }
  } else {
    player.vy = Math.max(-26, player.vy - GRAVITY * worldGravity() * dt);
  }
  for (const w of nearby.w) {
    if (player.y > w.y0 && player.y < w.y1 && Math.hypot(player.x - w.x, player.z - w.z) < w.r + 0.1) {
      player.vy += (14 - player.vy) * Math.min(1, dt * 6);
      player.jumped = false;
      if ((player.wt = (player.wt || 0) - dt) <= 0) {
        player.wt = 0.35;
        sounds.wind();
      }
    }
  }
  if (standingOn?.slide && !player.jumped && !flying) {
    player.vx = -Math.sin(standingOn.hd) * standingOn.slide;
    player.vz = -Math.cos(standingOn.hd) * standingOn.slide;
    player.vy = -10;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.z += player.vz * dt;
  const wasOnGround = !!standingOn;
  const fallSpeed = player.vy;
  player.ground = null;
  for (const o of nearby.s) {
    if (!o.on || (multiplayer && o.only !== undefined && o.only !== player.slot % 2)) {
      continue;
    }
    const top = o.y;
    const bottom = o.y - o.t;
    if (player.y > top + 0.05 || player.y + PLAYER_HEIGHT < bottom) {
      continue;
    }
    const [localX, localZ] = toLocal(o, player.x, player.z, o.yaw);
    let normalX;
    let normalZ;
    let overlap;
    if (o.r) {
      const d = Math.hypot(localX, localZ) || 0.001;
      overlap = o.r + PLAYER_RADIUS - d;
      if (overlap <= 0) {
        continue;
      }
      normalX = localX / d;
      normalZ = localZ / d;
    } else {
      const halfWidth = o.w / 2;
      const halfDepth = o.d / 2;
      const nearestX = Math.max(-halfWidth, Math.min(halfWidth, localX));
      const nearestZ = Math.max(-halfDepth, Math.min(halfDepth, localZ));
      const dx = localX - nearestX;
      const dz = localZ - nearestZ;
      const d = Math.hypot(dx, dz);
      if (d >= PLAYER_RADIUS) {
        continue;
      }
      if (d > 0.0001) {
        normalX = dx / d;
        normalZ = dz / d;
        overlap = PLAYER_RADIUS - d;
      } else {
        const overlapX = halfWidth - Math.abs(localX);
        const overlapZ = halfDepth - Math.abs(localZ);
        if (overlapX < overlapZ) {
          normalX = Math.sign(localX) || 1;
          normalZ = 0;
          overlap = overlapX + PLAYER_RADIUS;
        } else {
          normalX = 0;
          normalZ = Math.sign(localZ) || 1;
          overlap = overlapZ + PLAYER_RADIUS;
        }
      }
    }
    if (player.vy <= 0.01 && player.y > top - Math.max(0.45, -player.vy * dt + 0.15)) {
      player.y = top;
      player.ground = o;
      player.jumped = false;
      player.fling = false;
      if (!o.move && !o.vanish && !o.bounce && !o.launch && !o.fixed && !o.gate && o.only === undefined) {
        player.floor = o.y;
        player.safe = [player.x + (o.x - player.x) * 0.25, o.y, player.z + (o.z - player.z) * 0.25];
      }
      if (o.bounce) {
        player.vy = o.bounce;
        player.ground = null;
        player.sq = 0.35;
        player.coy = 0;
        sounds.bounce();
        throwConfetti(player.x, player.y, player.z, 6, 3);
      } else if (o.launch) {
        player.x = o.x;
        player.z = o.z;
        player.vx = -Math.sin(o.hd) * o.launch[0];
        player.vz = -Math.cos(o.hd) * o.launch[0];
        player.vy = o.launch[1];
        player.ground = null;
        player.coy = player.buf = 0;
        player.fling = true;
        player.face = o.hd;
        player.sq = 0.4;
        sounds.boost();
        sounds.bounce();
        throwConfetti(player.x, player.y, player.z, 26, 8);
      } else {
        player.vy = 0;
        if (!wasOnGround && fallSpeed < -6 && !o.slide) {
          player.sq = -0.25;
          sounds.land();
        }
      }
      if (o.vanish && !(o.vt > 0)) {
        o.vt = 0.75;
      }
      if (o.boost && player.boost < 0.9) {
        if (player.boost <= 0) {
          sounds.boost();
        }
        player.boost = 1.1;
        player.vx = -Math.sin(o.hd) * 14.5;
        player.vz = -Math.cos(o.hd) * 14.5;
      }
    } else if (player.y + PLAYER_HEIGHT < bottom + 0.45 && player.vy > 0) {
      player.y = bottom - PLAYER_HEIGHT;
      player.vy = 0;
    } else if (player.y < top - 0.3) {
      const cosPart = Math.cos(o.yaw);
      const sinPart = Math.sin(o.yaw);
      const pushX = normalX * cosPart + normalZ * sinPart;
      const pushZ = -normalX * sinPart + normalZ * cosPart;
      player.x += pushX * overlap;
      player.z += pushZ * overlap;
      const v = player.vx * pushX + player.vz * pushZ;
      if (v < 0) {
        player.vx -= v * pushX;
        player.vz -= v * pushZ;
      }
    }
  }
  {
    const v = Math.hypot(player.vx, player.vz);
    if (
      player.ground &&
      v > 1.5 &&
      !player.ground.ice &&
      !player.ground.slide &&
      (player.ft = (player.ft || 0) + v * dt) > 2.1
    ) {
      player.ft = 0;
      sounds.step();
    }
    if ((multiplayer ? player.tra : avatar.tra) && v > 2 && (player.tt = (player.tt || 0) - dt) <= 0) {
      if ((multiplayer ? player.tra : avatar.tra) === 1) {
        player.tt = 0.05;
        throwConfetti(player.x, player.y + 0.3, player.z, 1, 2);
      } else {
        player.tt = 0.03;
        const rx = Math.cos(player.face);
        const rz = -Math.sin(player.face);
        for (let k = 0; k < 7; k++) {
          nextPiece = (nextPiece + 1) % CONFETTI_COUNT;
          const b = confettiPieces[nextPiece];
          const o = ((nextPiece % 7) - 3) * 0.13;
          b.l = 0.9;
          b.g = 0;
          b.v.set(0, 0, 0);
          b.p.set(player.x + rx * o, player.y + 0.35, player.z + rz * o);
        }
      }
    }
  }
  for (const danger of nearby.h) {
    if (danger.kind === 'spin') {
      const dx = player.x - danger.m.position.x;
      const dz = player.z - danger.m.position.z;
      const d = Math.hypot(dx, dz);
      if (
        d > danger.r + 0.2 ||
        d < 0.5 ||
        player.y > danger.m.position.y + 0.22 ||
        player.y + PLAYER_HEIGHT < danger.m.position.y - 0.3 ||
        player.stun > 0
      ) {
        continue;
      }
      const a = Math.atan2(-dz, dx);
      for (let i = 0; i < danger.arms; i++) {
        const q = normalizeAngle(a - danger.a - (i * Math.PI * 2) / danger.arms);
        if (Math.abs(Math.sin(q) * d) < 0.27 + PLAYER_RADIUS * 0.8 && Math.cos(q) > 0) {
          const w = Math.sign(danger.speed);
          knockPlayer(
            (-dz / d) * 0 + -Math.sin(a) * w * 8 + (dx / d) * 3,
            -Math.cos(a) * w * 8 + (dz / d) * 3,
          );
          break;
        }
      }
    } else if (danger.kind === 'ball') {
      const cy = Math.max(
        player.y + PLAYER_RADIUS,
        Math.min(player.y + PLAYER_HEIGHT - PLAYER_RADIUS, danger.p.y),
      );
      if (
        Math.hypot(player.x - danger.p.x, cy - danger.p.y, player.z - danger.p.z) <
          danger.r + PLAYER_RADIUS - 0.08 &&
        player.stun <= 0
      ) {
        knockPlayer(danger.rx.x * danger.dir * 10, danger.rx.z * danger.dir * 10);
      }
    } else if (!activeCheats.shield && !danger.off) {
      const q = danger.m.position;
      const [localX, localZ] = toLocal(q, player.x, player.z, danger.yaw);
      if (
        Math.abs(localX) < danger.w + PLAYER_RADIUS * 0.6 &&
        Math.abs(localZ) < danger.d + PLAYER_RADIUS * 0.6 &&
        player.y < q.y + danger.h - 0.06 &&
        player.y + PLAYER_HEIGHT > q.y - danger.h
      ) {
        throwConfetti(player.x, player.y + 1, player.z, 14);
        die();
        return;
      }
    }
  }
  if (crystalCourse) {
    applyCrystalRules();
    return;
  }
  if (multiplayer) {
    applyMultiplayerRules(dt);
    return;
  }
  if (!activePark && world < 0) {
    for (const q of portals) {
      if (
        Math.abs(q.n - courseIndex) < 2 &&
        Math.hypot(player.x - q.x, player.z - q.z) < 1.7 &&
        Math.abs(player.y - q.y) < 1.5
      ) {
        enterCrystalCourse(q);
        return;
      }
    }
  }
  if (activePark) {
    for (const q of powerPads) {
      if (
        q.k !== power &&
        Math.hypot(player.x - q.x, player.z - q.z) < 1.35 &&
        player.y < q.y + 2.6 &&
        player.y > q.y - 0.5
      ) {
        setPower(q.k);
        sounds.boost();
        throwConfetti(player.x, player.y + 1, player.z, 24, 6);
        showToast(
          q.k === 'fly'
            ? isTouch
              ? 'Hold Flyv nede for at flyve op'
              : 'Hold mellemrum nede for at flyve op'
            : q.k === 'fast'
              ? 'Nu løber du superhurtigt'
              : q.k === 'slow'
                ? 'Nu går du helt langsomt'
                : 'Nu er du normal igen',
        );
      }
    }
    for (const r of flyingRings) {
      r.t = Math.max(0, r.t - dt);
      const q = r.m.position;
      if (!r.t && Math.hypot(player.x - q.x, player.y + 0.8 - q.y, player.z - q.z) < 1.9) {
        r.t = 3;
        sounds.star();
        throwConfetti(q.x, q.y, q.z, 22, 6);
      }
    }
    if (
      power === 'fast' &&
      player.ground &&
      Math.hypot(player.vx, player.vz) > 12 &&
      Math.random() < dt * 22
    ) {
      throwConfetti(player.x, player.y + 0.2, player.z, 1, 2);
    }
    const dx = player.x - parkCenter.x;
    const dz = player.z - parkCenter.z;
    const d = Math.hypot(dx, dz);
    if (d > 62) {
      player.x = parkCenter.x + (dx * 62) / d;
      player.z = parkCenter.z + (dz * 62) / d;
    }
  } else {
    for (const st of stars) {
      if (!st.got) {
        const m = st.m.position;
        if (Math.hypot(player.x - m.x, player.y + 0.7 - m.y, player.z - m.z) < 1.15) {
          st.got = true;
          st.m.visible = false;
          if (world !== OWN_WORLD) {
            starWallet++;
            store.set('wallet', starWallet);
            updateWallets();
          }
          throwConfetti(m.x, m.y, m.z, 10, 4);
          sounds.star();
          updateHud();
          saveRun();
        }
      }
    }
  }
  if (!activePark) {
    for (let i = courseIndex + 1; i < worldCourses.length; i++) {
      const q = worldCourses[i];
      if (player.ground === q.o && (!activeCheats.fly || i === courseIndex + 1)) {
        sounds.cp();
        throwConfetti(q.x, q.y + 1, q.z, 40, 8);
        reachCourse(i);
      }
    }
  }
  if (world === OWN_WORLD) {
    if (player.ground?.fin) {
      finishRun();
      return;
    }
  } else if (world >= 0) {
    if (courseIndex === worldCourses.length - 1 && player.ground === worldCourses[courseIndex].goal) {
      finishRun();
      return;
    }
  } else if (
    !activePark &&
    Math.hypot(player.x - goalPosition.x, player.z - goalPosition.z) < 6.5 &&
    player.ground &&
    player.y > goalPosition.y - 0.2 &&
    courseIndex === worldCourses.length - 1
  ) {
    finishRun();
    return;
  }
  if (player.y < (currentPlace().low ?? currentPlace().y - 13)) {
    if (activeCheats.net && player.safe) {
      activeCheats.net--;
      Object.assign(player, {
        x: player.safe[0],
        y: player.safe[1] + 0.6,
        z: player.safe[2],
        vx: 0,
        vy: 0,
        vz: 0,
        ground: null,
        fling: false,
        stun: 0,
        boost: 0,
      });
      cameraHeight = player.y;
      sounds.bounce();
      throwConfetti(player.x, player.y, player.z, 24, 6);
      showToast(
        activeCheats.net
          ? `Nettet greb dig. ${activeCheats.net} tilbage`
          : 'Nettet greb dig. Det var sidste gang',
      );
      updateCheatChips();
      saveRun();
    } else {
      die();
    }
  }
}

// Skubber spilleren væk.
function knockPlayer(speedX, speedZ) {
  if (activeCheats.shield) {
    return;
  }
  player.vx = speedX;
  player.vz = speedZ;
  player.vy = 7;
  player.stun = 0.55;
  player.ground = null;
  player.fling = false;
  player.coy = 0;
  cameraShake = 0.3;
  sounds.hit();
  throwConfetti(player.x, player.y + 0.8, player.z, 10, 4);
}
