/*
  Multiplayer: op til fire på samme skærm og flere på andre skærme. Selve forbindelsen ligger i rum.js.

  OBS: De korte navne i beskederne mellem skærmene (g, a, m, s, w, c, e, d, pl) må ikke ændres.
  Ellers kan skærme med forskellige udgaver af spillet ikke forstå hinanden.
*/

// Multiplayer-valg, som huskes til næste gang.
let localPlayers = Math.min(4, Math.max(2, store.get('coN', 2) | 0));
let highestCoopCourse = store.get('coPeak', 0);
let separateScreens = !!store.get('coFar', false);
let playsNormalCourses = store.get('coKind', store.get('coNorm', false) ? 1 : 0) === 1;
let playsOwnCourses = store.get('coKind', 0) === 2;
let chosenOwnCourse = 0;
let friendCourse = null;
let hasChosenCourses = false;
let room = null;
let roomState = '';
let lastSendTime = 0;

// Tøjet til spiller 2, 3 og 4.
const extraOutfits = [
  null,
  { col: 5, pat: 1, hat: 0, gla: 0, fac: 0, bac: 0, sko: 1, tra: 0 },
  { col: 3, pat: 0, hat: 1, gla: 0, fac: 1, bac: 0, sko: 2, tra: 0 },
  { col: 2, pat: 1, hat: 3, gla: 0, fac: 0, bac: 0, sko: 3, tra: 0 },
];

const outfitFor = (n) => (n ? extraOutfits[n] : avatar);
const dolls = {};
const blobs = {};

// Laver en figur til en af de andre spillere.
function getDoll(key, clothes, slot) {
  const id = JSON.stringify(clothes);
  let figure = dolls[key];
  if (figure && figure.id === id) {
    return figure;
  }
  if (figure) {
    scene.remove(figure.g);
  }
  const visibleBefore = [shieldBubble.visible, wings[0].visible, backGroup.visible, hero.visible];
  shieldBubble.visible = false;
  wings.forEach((w) => (w.visible = false));
  backGroup.visible = true;
  hero.visible = true;
  body.name = 'body';
  arms.forEach((a, i) => (a.name = 'arm' + i));
  feet.forEach((a, i) => (a.name = 'foot' + i));
  wearOutfit(clothes);
  const g = hero.clone(true);
  g.traverse((m) => {
    if (
      m.isMesh &&
      (m.material === skinMaterial || m.material === shoeMaterial || m.material === skinPlain)
    ) {
      m.material = m.material.clone();
    }
  });
  const marker = makeMesh(
    new three.ConeGeometry(0.16, 0.3, 12),
    new three.MeshBasicMaterial({ color: '#fff' }),
    false,
    false,
  );
  marker.rotation.x = Math.PI;
  marker.position.y = 2.55;
  g.add(marker);
  const shadow = heroShadow.clone();
  scene.add(g, shadow);
  if (figure) {
    scene.remove(figure.bl);
  }
  [shieldBubble.visible, , backGroup.visible, hero.visible] = visibleBefore;
  wings.forEach((w) => (w.visible = visibleBefore[1]));
  wearOutfit(avatar);
  const q = (n) => g.getObjectByName(n);
  return (dolls[key] = {
    id,
    g,
    bl: shadow,
    mk: marker,
    body: q('body'),
    arm: [q('arm0'), q('arm1')],
    foot: [q('foot0'), q('foot1')],
    run: 0,
  });
}

// Stiller figuren, som spilleren bevæger sig.
function poseDoll(figure, state, slot, dt) {
  figure.g.visible = true;
  figure.g.position.set(state.x, state.y, state.z);
  figure.g.rotation.y = state.face;
  const speed = Math.hypot(state.vx || 0, state.vz || 0);
  figure.run += speed * dt * 2.1;
  const onGround = !!state.ground;
  const swing = onGround ? Math.sin(figure.run) * Math.min(1, speed / 5) : 0;
  figure.body.scale.set(1 - (state.sq || 0) * 0.5, 1 + (state.sq || 0), 1 - (state.sq || 0) * 0.5);
  if (state.sq) {
    state.sq *= Math.exp(-dt * 9);
  }
  figure.body.rotation.x = state.stun > 0 ? Math.sin(state.stun * 18) * 0.6 : -Math.min(0.22, speed * 0.02);
  figure.foot[0].rotation.x = swing * 1.1;
  figure.foot[1].rotation.x = -swing * 1.1;
  figure.arm[0].rotation.set(-swing, 0, onGround ? -0.35 : -2.3);
  figure.arm[1].rotation.set(swing, 0, onGround ? 0.35 : 2.3);
  const place = currentPlace();
  place.two ??= !!place.sol?.some((q) => q.mark === 'farv');
  figure.mk.material.color.set(place.two ? TEAM_COLORS[slot % 2] : PLAYER_COLORS[slot % 8]);
  figure.mk.position.y = 2.6 + Math.sin(gameTime * 3) * 0.06;
  const groundY = groundBelow(state.x, state.y, state.z, 0.1);
  figure.bl.visible = groundY > -1e8;
  figure.bl.position.set(state.x, groundY + 0.03, state.z);
}

const PLAYER_COLORS = [
  '#ff4f9a',
  '#2b7bff',
  '#ffb400',
  '#22b566',
  '#9b5de5',
  '#17c3d6',
  '#ff7a1a',
  '#ffffff',
];

// Alle spillere i samme rækkefølge på alle skærme.
function allPlayers() {
  const me = room?.peers().find((p) => p.sameTab)?.peer || '~';
  const L = multiplayer.pl.map((s, i) => ({ k: me + ':' + i, s, i }));
  for (const [k, r] of multiplayer.rem) {
    L.push({ k, s: r, far: true });
  }
  L.sort((a, b) => (a.k < b.k ? -1 : 1));
  L.forEach((q, i) => (q.s.slot = i));
  return L;
}

// Tjekker tal fra andre skærme.
const safeNumber = (value, fallback = 0) =>
  Number.isFinite(value) && Math.abs(value) < 1e5 ? value : fallback;

// En hjemmelavet bane sendes til de andre skærme som korte tekster
const PART_KEYS = ['start', ...Object.keys(BUILD_PARTS)];

// Pakker en hjemmelavet bane, så den kan sendes til de andre skærme.
const packCourse = (d) => {
  const t = d.p
    .map((p) => [PART_KEYS.indexOf(p[0]), p[1] * 2, p[2] * 2, p[3] * 2, p[4], p[5]].join())
    .join(';');
  const L = [];
  for (let i = 0; i < t.length; i += 900) {
    L.push(t.slice(i, i + 900));
  }
  return { n: d.n.slice(0, 24), w: d.w, p: L };
};

// Pakker en modtaget bane ud og tjekker, at den er i orden.
const unpackCourse = (q) => {
  try {
    if (!q || typeof q.n !== 'string' || !Array.isArray(q.p) || q.p.length > 4) {
      return null;
    }
    const L = q.p
      .join('')
      .slice(0, 3600)
      .split(';')
      .slice(0, MAX_PARTS)
      .map((t) => {
        const v = t.split(',').map(Number);
        return [
          PART_KEYS[v[0]],
          v[1] / 2,
          v[2] / 2,
          v[3] / 2,
          (((v[4] | 0) % 4) + 4) % 4,
          (((v[5] | 0) % 8) + 8) % 8,
        ];
      });
    if (
      !L.every(isValidPart) ||
      L[0][0] !== 'start' ||
      L.slice(1).some((p) => p[0] === 'start') ||
      L.some((p) => Math.abs(p[1]) > 900 || Math.abs(p[2]) > 700 || Math.abs(p[3]) > 900)
    ) {
      return null;
    }
    return {
      n: q.n.replace(/[\u0000-\u001f]/g, '').slice(0, 24) || 'Vens bane',
      w: Math.max(-1, Math.min(OWN_WORLD - 1, q.w | 0)),
      p: L,
    };
  } catch {
    return null;
  }
};

const courseKindOf = (q) => (q?.m === 1 ? 1 : q?.m === 2 ? 2 : 0);
const chosenCourseKind = () => (playsOwnCourses ? 2 : playsNormalCourses ? 1 : 0);

function loadSharedCourse(course) {
  activateOwnCourse(0, course);
  const startFlag = ownFlags[0];
  const finish = solids.find((o) => o.stg === OWN_GROUP && o.fin);
  startFlag.goal = finish ? { x: finish.x, y: finish.y, z: finish.z, big: 3.3 } : { x: 1e6, y: 0, z: 0 };
  multiplayer.data = course;
  multiplayer.pack = packCourse(course);
  multiplayer.key = JSON.stringify(multiplayer.pack);
}

// Modtager, hvad de andre skærme laver.
function receivePlayers(peers) {
  if (!multiplayer) {
    return;
  }
  if (multiplayer.own && !multiplayer.rem.size) {
    for (const peer of peers) {
      const status = peer.presence;
      if (
        peer.sameTab ||
        peer.kind !== 'viewer' ||
        status?.g !== 'co1' ||
        !status.a ||
        status.m !== 2 ||
        !status.w
      ) {
        continue;
      }
      const d = unpackCourse(status.w);
      if (!d || JSON.stringify(packCourse(d)) === multiplayer.key || safeNumber(status.s) > multiplayer.t0) {
        continue;
      }
      loadSharedCourse(d);
      multiplayer.t0 = safeNumber(status.s);
      setMultiplayerCourse(0, safeNumber(status.e) | 0);
      break;
    }
  }
  const stillHere = new Set();
  for (const peer of peers) {
    if (peer.sameTab || peer.kind !== 'viewer') {
      continue;
    }
    const status = peer.presence;
    if (
      !status ||
      status.g !== 'co1' ||
      !Array.isArray(status.pl) ||
      !status.a ||
      courseKindOf(status) !== multiplayer.kind ||
      (multiplayer.own &&
        (() => {
          const d = unpackCourse(status.w);
          return !d || JSON.stringify(packCourse(d)) !== multiplayer.key;
        })())
    ) {
      continue;
    }
    const theirRound = safeNumber(status.e) | 0;
    const theirCourse = Math.max(0, Math.min(multiplayerCourses().length - 1, safeNumber(status.c) | 0));
    if (
      theirRound < 1e4 &&
      (theirRound > multiplayer.e || (theirRound === multiplayer.e && theirCourse > multiplayer.c))
    ) {
      setMultiplayerCourse(theirCourse, theirRound);
    }
    if (theirRound === multiplayer.e && theirCourse === multiplayer.c && Array.isArray(status.d)) {
      for (const x of status.d.slice(0, 20)) {
        if (typeof x === 'string' && /^k\d{1,4}$/.test(x)) {
          multiplayer.latch.add(x);
        }
      }
    }
    status.pl.slice(0, 4).forEach((playerData, i) => {
      if (
        !Array.isArray(playerData) ||
        (multiplayer.rem.size >= 8 && !multiplayer.rem.has(peer.peer + ':' + i))
      ) {
        return;
      }
      const k = peer.peer + ':' + i;
      const clothes = {};
      let remote = multiplayer.rem.get(k);
      WARDROBE.forEach(([w, , n], j) => {
        const v = playerData[6]?.[j] | 0;
        clothes[w] = n[v] !== undefined ? v : 0;
      });
      const target = {
        x: safeNumber(playerData[0]),
        y: safeNumber(playerData[1]),
        z: safeNumber(playerData[2]),
        face: safeNumber(playerData[3]),
        ground: !!playerData[4],
        stun: safeNumber(playerData[5]),
      };
      if (!remote) {
        multiplayer.rem.set(k, (remote = { ...target, vx: 0, vz: 0 }));
      }
      remote.t = target;
      remote.o = clothes;
      remote.same = theirRound === multiplayer.e && theirCourse === multiplayer.c;
      stillHere.add(k);
    });
  }
  for (const k of [...multiplayer.rem.keys()]) {
    if (!stillHere.has(k)) {
      multiplayer.rem.delete(k);
      const d = dolls[k];
      if (d) {
        scene.remove(d.g, d.bl);
        delete dolls[k];
      }
    }
  }
  updateMultiplayerHud();
}

const roundTwoDecimals = (v) => Math.round(v * 100) / 100;

// Fortæller de andre skærme, hvor vores spillere er.
function sendStatus(stillPlaying = 1) {
  if (!room) {
    return;
  }
  room
    .presence(
      multiplayer && stillPlaying
        ? {
            g: 'co1',
            a: 1,
            m: multiplayer.kind,
            s: multiplayer.t0,
            w: multiplayer.own ? multiplayer.pack : null,
            c: multiplayer.c,
            e: multiplayer.e,
            d: [...multiplayer.latch],
            pl: multiplayer.pl.map((s, i) => [
              roundTwoDecimals(s.x),
              roundTwoDecimals(s.y),
              roundTwoDecimals(s.z),
              roundTwoDecimals(s.face),
              s.ground ? 1 : 0,
              roundTwoDecimals(s.stun),
              WARDROBE.map((w) => outfitFor(i)[w[0]]),
            ]),
          }
        : { g: 'co1', a: 0, m: chosenCourseKind(), w: null, s: null, pl: null, d: null },
    )
    .catch(() => {});
}

// Kobler sig på rummet fra rum.js.
async function connectRoom() {
  if (room || roomState === 'wait') {
    return;
  }
  roomState = 'wait';
  updateLobbyInfo();
  try {
    const c = window.claude;
    const r = c?.use ? await c.use('room') : null;
    if (!r) {
      roomState = 'off';
      updateLobbyInfo();
      return;
    }
    const err = () => {
      room = null;
      roomState = 'off';
      multiplayer?.rem.clear();
      updateLobbyInfo();
    };
    room = r;
    roomState = 'on';
    if (!multiplayer) {
      sendStatus(0);
    }
    r.onPeers((ch) => {
      receivePlayers(ch.peers);
      updateLobbyInfo();
    }, err);
    r.onConnection(() => updateLobbyInfo());
  } catch {
    room = null;
    roomState = 'off';
  }
  updateLobbyInfo();
}

// Hvor mange andre skærme er der?.
function countOtherScreens() {
  return room
    ? room.peers().filter((p) => !p.sameTab && p.kind === 'viewer' && p.presence?.g === 'co1').length
    : 0;
}

// Holder nogen knappen nede?.
function isButtonActive(buttonId) {
  return !!multiplayer && (multiplayer.on[buttonId] > 0 || multiplayer.latch.has(buttonId));
}

// Flytter et tal roligt hen mod et andet.
const moveToward = (value, target, speed) =>
  value < target ? Math.min(target, value + TIME_STEP * speed) : Math.max(target, value - TIME_STEP * speed);

// Knapper, broer og mål, som alle spillere er fælles om.
function updateMultiplayerWorld(dt) {
  const clock = (Date.now() / 1000) % 4000;
  gameTime =
    Math.abs(clock - gameTime) > 0.3 || multiplayer.test
      ? multiplayer.test
        ? gameTime
        : clock
      : gameTime + (clock - gameTime) * 0.01;
  for (const remote of multiplayer.rem.values()) {
    if (remote.t) {
      const k = Math.min(1, dt * 12);
      const oldX = remote.x;
      const oldZ = remote.z;
      const far = Math.hypot(remote.t.x - remote.x, remote.t.z - remote.z) > 6;
      if (far) {
        Object.assign(remote, { x: remote.t.x, y: remote.t.y, z: remote.t.z });
      } else {
        remote.x += (remote.t.x - remote.x) * k;
        remote.y += (remote.t.y - remote.y) * k;
        remote.z += (remote.t.z - remote.z) * k;
        remote.vx += ((remote.x - oldX) / dt - remote.vx) * 0.1;
        remote.vz += ((remote.z - oldZ) / dt - remote.vz) * 0.1;
      }
      remote.face += normalizeAngle(remote.t.face - remote.face) * k;
      remote.ground = remote.t.ground;
      remote.stun = remote.t.stun;
    }
  }
  bodies = [...multiplayer.pl, ...multiplayer.rem.values()];
  const pressedNow = {};
  for (const p of nearby.p) {
    const d = bodies.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 1.3 && Math.abs(b.y - p.y) < 0.45);
    if (d !== !!p.dn) {
      p.dn = d;
      if (d) {
        sounds.click();
      }
    }
    if (d) {
      pressedNow[p.id] = 1;
      multiplayer.on[p.id] = 0.7;
    }
    p.o.m.position.y = p.y - 0.17 - (d ? 0.12 : 0);
  }
  for (const k in multiplayer.on) {
    if (!pressedNow[k]) {
      multiplayer.on[k] -= dt;
    }
  }
  for (const q of buttonPairs) {
    if (
      !multiplayer.latch.has(q.id) &&
      q.stg === COOP_GROUP + multiplayer.c &&
      q.need.every((k) => pressedNow[k])
    ) {
      multiplayer.latch.add(q.id);
      sounds.cp();
      showToast('Sådan! Broen er åben');
    }
  }
  for (const o of nearby.s) {
    if (o.gate) {
      const a = isButtonActive(o.gate);
      if (a !== o.on) {
        o.on = a;
        o.m.visible = a;
      }
    }
  }
  for (const h of nearby.h) {
    if (h.gate) {
      h.m.visible = !(h.off = isButtonActive(h.gate));
    }
  }
  if (multiplayer.norm || multiplayer.own) {
    for (const o of nearby.s) {
      if (o.vanish && o.on && !(o.vt > 0)) {
        for (const b of multiplayer.rem.values()) {
          if (b.same && b.ground && Math.abs(b.y - o.y) < 0.3) {
            const [lx, lz] = toLocal(o, b.x, b.z, o.yaw);
            if (Math.abs(lx) < o.w / 2 + 0.2 && Math.abs(lz) < o.d / 2 + 0.2) {
              o.vt = 0.75;
            }
          }
        }
      }
    }
  }
  if (multiplayer.own && multiplayer.fin && multiplayer.done <= 0) {
    multiplayer.fin = false;
    setMultiplayerCourse(0, multiplayer.e + 1);
  }
  const goalPlace = currentPlace().goal;
  const goalRadius = goalPlace.big || (multiplayer.norm ? 2.95 : 3.6);
  const present = bodies.filter((b) => !b.t || b.same !== false);
  const insideGoal = present.filter(
    (b) =>
      Math.abs(b.x - goalPlace.x) < goalRadius &&
      Math.abs(b.z - goalPlace.z) < goalRadius &&
      Math.abs(b.y - goalPlace.y) < 1.2,
  ).length;
  if (insideGoal !== multiplayer.inn && multiplayer.done <= 0) {
    multiplayer.inn = insideGoal;
    updateMultiplayerHud();
  }
  if (multiplayer.done <= 0 && present.length >= 2 && insideGoal === bodies.length) {
    multiplayer.done = 1;
    sounds.cp();
    throwConfetti(goalPlace.x, goalPlace.y + 1, goalPlace.z, 60, 9);
    if (multiplayer.c === multiplayerCourses().length - 1) {
      winMultiplayer();
      return;
    }
    starWallet += 3;
    store.set('wallet', starWallet);
    updateWallets();
    setMultiplayerCourse(multiplayer.c + 1, multiplayer.e + 1);
  }
  multiplayer.done = Math.max(0, multiplayer.done - dt);
}

const FRIEND_HEAD = { hd: 0, t: 0, y: 0 };

// Spillerne kan skubbe til hinanden og stå på hovedet af hinanden.
function applyMultiplayerRules(dt) {
  for (const other of bodies) {
    if (other === multiplayer.pl[multiplayer.cur]) {
      continue;
    }
    const dx = player.x - other.x;
    const dz = player.z - other.z;
    const distance = Math.hypot(dx, dz);
    const heightDifference = player.y - other.y;
    if (distance > 0.86 || heightDifference < -1.5 || heightDifference > 1.62) {
      continue;
    }
    if (heightDifference > 1.05 && player.vy <= 0.01) {
      player.y = other.y + 1.5;
      player.vy = 0;
      player.ground = FRIEND_HEAD;
      player.jumped = false;
      player.x += (other.x - player.x) * Math.min(1, dt * 3);
      player.z += (other.z - player.z) * Math.min(1, dt * 3);
    } else if (heightDifference < 1.05 && heightDifference > -1.05) {
      const k = (0.86 - distance) * 0.25;
      const q = distance || 1;
      player.x += (distance ? dx / q : 1) * k;
      player.z += (dz / q) * k;
    }
  }
  if (multiplayer.norm || multiplayer.own) {
    for (const st of multiplayer.own ? worldStars : stars) {
      if (!st.got) {
        const m = st.m.position;
        if (Math.hypot(player.x - m.x, player.y + 0.7 - m.y, player.z - m.z) < 1.15) {
          st.got = true;
          st.m.visible = false;
          if (multiplayer.norm) {
            starWallet++;
            store.set('wallet', starWallet);
            updateWallets();
          }
          throwConfetti(m.x, m.y, m.z, 10, 4);
          sounds.star();
        }
      }
    }
  }
  if (player.y < (currentPlace().low ?? currentPlace().y - 13)) {
    die();
  }
}

// Sætter spilleren tilbage på den sidste sikre plade.
function returnToSafePlace() {
  sounds.fall();
  const p = player.safe;
  if (p) {
    Object.assign(player, {
      x: p[0],
      y: p[1] + 0.5,
      z: p[2],
      vx: 0,
      vy: 0,
      vz: 0,
      ground: null,
      fling: false,
      stun: 0,
      boost: 0,
      buf: 0,
    });
  } else {
    spawnInMultiplayer(player.slot || 0);
  }
}

// Sætter spillerne side om side ved starten.
function spawnInMultiplayer(playerNumber) {
  const place = currentPlace();
  const offset = ((playerNumber % 4) - 1.5) * 1.4;
  Object.assign(player, {
    x: place.x + Math.cos(place.h) * offset,
    y: place.y + 0.5,
    z: place.z - Math.sin(place.h) * offset,
    vx: 0,
    vy: 0,
    vz: 0,
    ground: null,
    stun: 0,
    boost: 0,
    buf: 0,
    coy: 0,
    fling: false,
    safe: null,
    face: place.h,
    jumped: false,
    key: null,
    sq: 0,
  });
}

// Fysikken regner på én spiller ad gangen. Her hentes og gemmes spilleren.
const loadPlayer = (n) => {
  multiplayer.cur = n;
  Object.assign(player, multiplayer.pl[n]);
};
const storePlayer = (n) => Object.assign(multiplayer.pl[n], player);

// Skifter bane for alle.
function setMultiplayerCourse(newCourse, newRound) {
  const previousCourse = multiplayer.c;
  multiplayer.c = newCourse;
  multiplayer.e = newRound;
  multiplayer.latch.clear();
  multiplayer.on = {};
  multiplayer.done = 1;
  if (multiplayer.norm) {
    courseIndex = newCourse;
    if (newCourse > highestCourse) {
      highestCourse = newCourse;
      store.set('peak', highestCourse);
    }
    for (let k = 0; k <= highestCourse; k++) {
      worldCourses[k].flag.material.color.set(COLORS.pink);
    }
  } else if (multiplayer.own) {
    stars.forEach((q) => {
      if (q.stg === OWN_GROUP) {
        q.got = false;
        q.m.visible = true;
      }
    });
  } else if (newCourse > highestCoopCourse) {
    highestCoopCourse = newCourse;
    store.set('coPeak', newCourse);
  }
  updateNearby();
  const place = currentPlace();
  multiplayer.pl.forEach((q, i) => {
    if (newCourse === previousCourse + 1 && Math.hypot(q.x - place.x, q.z - place.z) < 6) {
      return;
    }
    loadPlayer(i);
    spawnInMultiplayer(i);
    storePlayer(i);
  });
  updateMultiplayerHud();
  showToast(
    multiplayer.own ? multiplayer.data.n : `Bane ${newCourse + 1}: ${place.name}. ${place.tip}`,
    3200,
  );
  sendStatus();
}

// Opdaterer tallene øverst i multiplayer.
function updateMultiplayerHud() {
  if (!multiplayer) {
    return;
  }
  byId('lvl').textContent = multiplayer.own
    ? multiplayer.data.n
    : `Bane ${multiplayer.c + 1} / ${multiplayerCourses().length}`;
  byId('prev').disabled = multiplayer.own || multiplayer.c === 0;
  byId('next').disabled =
    multiplayer.own || multiplayer.c >= (multiplayer.norm ? highestCourse : highestCoopCourse);
  const n = multiplayer.pl.length + multiplayer.rem.size;
  byId('time').textContent =
    n === 1
      ? 'Venter på en ven'
      : multiplayer.inn > 0 && multiplayer.inn < n
        ? multiplayer.inn + ' af ' + n + ' i mål'
        : n + ' spillere';
}

// Starter multiplayer. c = bane, e = runde, pl = spillere her, rem = spillere på andre skærme, cam = kameraer.
function startMultiplayer() {
  const own = playsOwnCourses ? (chosenOwnCourse === 'f' ? friendCourse : ownCourses[chosenOwnCourse]) : null;
  if (playsOwnCourses && !own) {
    sounds.no();
    return;
  }
  startAudio();
  activePark = null;
  setPower('');
  activeCheats = {};
  document.activeElement?.blur();
  const playerCount = separateScreens ? 1 : Math.max(2, localPlayers);
  const firstCourses = playsNormalCourses ? worldCourses : coopCourses;
  multiplayer = {
    norm: playsNormalCourses,
    own: playsOwnCourses,
    kind: chosenCourseKind(),
    t0: Date.now(),
    c: 0,
    e: 0,
    L: playerCount,
    pl: [],
    cam: [],
    rem: new Map(),
    latch: new Set(),
    on: {},
    done: 0,
    cur: 0,
    keys: {},
    st: [0, 1, 2, 3].map(() => ({ x: 0, y: 0, j: 0 })),
    ptr: {},
  };
  if (own) {
    loadSharedCourse(own);
  }
  if (playsNormalCourses) {
    stars.forEach((q) => {
      q.got = false;
      q.m.visible = true;
    });
  }
  for (let i = 0; i < playerCount; i++) {
    multiplayer.pl.push({ ...player, wt: 0, ft: 0, tt: 0, slot: i, tra: outfitFor(i).tra });
    multiplayer.cam.push({ yaw: firstCourses[0].h, cy: firstCourses[0].y, pitch: 0.42, man: 0 });
  }
  gameTime = (Date.now() / 1000) % 4000;
  {
    const l = playsOwnCourses ? 0 : store.get(playsNormalCourses ? 'nmLast' : 'coLast', 0) | 0;
    setMultiplayerCourse(l <= (playsNormalCourses ? highestCourse : highestCoopCourse) ? l : 0, 0);
  }
  if (room) {
    receivePlayers(room.peers());
  }
  multiplayer.pl.forEach((q, i) => {
    loadPlayer(i);
    spawnInMultiplayer(i);
    storePlayer(i);
    Object.assign(multiplayer.cam[i], { yaw: currentPlace().h, cy: q.y });
  });
  hero.visible = heroShadow.visible = false;
  showScreen('co');
  updateScreenAreas();
  if (playerCount + multiplayer.rem.size < 2) {
    showToast('Venter på din ven. Åbn spillet på den anden skærm, og tryk på Multiplayer', 6000);
  }
}

// Går ud af multiplayer.
function leaveMultiplayer() {
  if (!multiplayer) {
    return;
  }
  if (!multiplayer.own) {
    store.set(multiplayer.norm ? 'nmLast' : 'coLast', multiplayer.fin ? 0 : multiplayer.c);
  }
  sendStatus(0);
  if (multiplayer.own) {
    setWorld(-1);
  }
  for (const k in dolls) {
    scene.remove(dolls[k].g, dolls[k].bl);
    delete dolls[k];
  }
  multiplayer = null;
  hero.visible = true;
  byId('views').replaceChildren();
  updateNearby();
}

// Alle baner er klaret.
function winMultiplayer() {
  if (multiplayer.own) {
    const G = currentPlace().goal;
    sounds.win();
    multiplayer.fin = true;
    multiplayer.done = 6;
    showToast(`I klarede "${multiplayer.data.n}"! Den starter forfra om lidt`, 5500);
    for (let i = 0; i < 5; i++) {
      throwConfetti(G.x + (Math.random() - 0.5) * 6, G.y + 4, G.z + (Math.random() - 0.5) * 6, 40, 8);
    }
    return;
  }
  starWallet += 15;
  store.set('wallet', starWallet);
  updateWallets();
  sounds.win();
  const n = multiplayer.pl.length + multiplayer.rem.size;
  multiplayer.fin = true;
  showToast(`I klarede alle ${multiplayerCourses().length} baner! Alle får 15 stjerner`, 6000);
  if (multiplayer.norm) {
    store.set('done50', 1);
  }
  const s = currentPlace().goal;
  for (let i = 0; i < 8; i++) {
    throwConfetti(s.x + (Math.random() - 0.5) * 8, s.y + 4, s.z + (Math.random() - 0.5) * 8, 40, 8);
  }
  multiplayer.done = 1e9;
}

// Deler skærmen op, så hver spiller får et felt.
function screenAreas() {
  const width = innerWidth;
  const height = innerHeight;
  const playerCount = multiplayer.pl.length;
  if (playerCount === 1) {
    return [[0, 0, width, height]];
  }
  if (playerCount === 2) {
    return width > height
      ? [
          [0, 0, width / 2, height],
          [width / 2, 0, width / 2, height],
        ]
      : [
          [0, 0, width, height / 2],
          [0, height / 2, width, height / 2],
        ];
  }
  const topHalf = [
    [0, 0, width / 2, height / 2],
    [width / 2, 0, width / 2, height / 2],
  ];
  return playerCount === 3
    ? [...topHalf, [0, height / 2, width, height / 2]]
    : [...topHalf, [0, height / 2, width / 2, height / 2], [width / 2, height / 2, width / 2, height / 2]];
}

// Tegner rammerne om felterne.
function updateScreenAreas() {
  if (!multiplayer) {
    return;
  }
  byId('views').replaceChildren(
    ...screenAreas().map(([x, y, w, h], i) => {
      const d = document.createElement('div');
      d.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
      if (multiplayer.pl.length > 1) {
        const b = document.createElement('b');
        b.textContent = 'Spiller ' + (i + 1);
        d.append(b);
      } else {
        d.className = 'one';
      }
      if (isTouch) {
        d.insertAdjacentHTML('beforeend', '<u class="cs"><i></i></u><u class="cj">Hop</u>');
      }
      return d;
    }),
  );
}

addEventListener('resize', updateScreenAreas);

// Samler taster, finger og controller for én spiller.
function readPlayerInput(playerNumber) {
  const pressed = multiplayer.keys;
  const ownKeys = playerKeys[playerNumber];
  const touch = multiplayer.st[playerNumber];
  let moveX = (pressed[ownKeys[3]] ? 1 : 0) - (pressed[ownKeys[2]] ? 1 : 0) + touch.x;
  let moveY = (pressed[ownKeys[0]] ? 1 : 0) - (pressed[ownKeys[1]] ? 1 : 0) + touch.y;
  let jumping = pressed[ownKeys[4]] || touch.j;
  if (multiplayer.pl.length === 1) {
    const q = playerKeys[1];
    moveX += (pressed[q[3]] ? 1 : 0) - (pressed[q[2]] ? 1 : 0);
    moveY += (pressed[q[0]] ? 1 : 0) - (pressed[q[1]] ? 1 : 0);
    jumping = jumping || pressed[q[4]];
  }
  const gamepad = multiplayer.gp?.[playerNumber];
  if (gamepad) {
    moveX += gamepad.x;
    moveY += gamepad.y;
    jumping = jumping || gamepad.j;
  }
  return { x: moveX, y: moveY, jump: jumping, yaw: multiplayer.cam[playerNumber].yaw };
}

// Læser controllere.
function readGamepads() {
  let L = [];
  try {
    L = [...navigator.getGamepads()].filter(Boolean);
  } catch {}
  const n = multiplayer.pl.length;
  multiplayer.gp = {};
  L.slice(0, n).forEach((g, i) => {
    const t = n - Math.min(L.length, n) + i;
    const dz = (v) => (Math.abs(v) < 0.2 ? 0 : v);
    const b = (q) => (g.buttons[q]?.pressed ? 1 : 0);
    const j = b(0) || b(1);
    multiplayer.gp[t] = { x: dz(g.axes[0] || 0) + b(15) - b(14), y: -dz(g.axes[1] || 0) + b(12) - b(13), j };
    if (j && !multiplayer.gj?.[t]) {
      multiplayer.pl[t].buf = 0.14;
    }
    (multiplayer.gj ??= {})[t] = j;
  });
}

// Kører fysikken for alle på denne skærm.
function stepMultiplayer(testControls) {
  for (let playerNumber = 0; playerNumber < multiplayer.pl.length; playerNumber++) {
    loadPlayer(playerNumber);
    simulateStep(
      TIME_STEP,
      testControls ? testControls[playerNumber] : readPlayerInput(playerNumber),
      playerNumber > 0,
    );
    if (!multiplayer) {
      return;
    }
    if (multiplayer.cur === playerNumber) {
      storePlayer(playerNumber);
    }
  }
}

// Tegner et billede for hver spiller.
function drawMultiplayer(dt) {
  petGroup.visible = false;
  const L = allPlayers();
  const V = screenAreas();
  for (const q of L) {
    const o = q.far ? q.s.o : outfitFor(q.i);
    const d = getDoll(q.k, o);
    poseDoll(d, q.s, q.s.slot, dt);
  }
  for (const k in dolls) {
    if (!L.some((q) => q.k === k)) {
      scene.remove(dolls[k].g, dolls[k].bl);
      delete dolls[k];
    }
  }
  updateConfetti(dt);
  updateSky(Math.min(1, dt * 1.5));
  const H = innerHeight;
  const S = currentPlace();
  stars.forEach((q, i) => {
    if ((multiplayer.norm || multiplayer.own) && !q.got) {
      q.m.rotation.y = gameTime * 2 + i;
      if (q.on) {
        q.m.position.set(q.on.x + q.off.x, q.on.y + q.off.y, q.on.z + q.off.z);
      }
    }
  });
  let mx = 0;
  let my = 0;
  let mz = 0;
  for (const s of multiplayer.pl) {
    mx += s.x;
    my += s.y;
    mz += s.z;
  }
  const n = multiplayer.pl.length;
  sun.target.position.set(mx / n, my / n, mz / n);
  sun.position.set(mx / n + 22, my / n + 42, mz / n + 17);
  rainbow.position.set(mx / n - Math.sin(S.h) * 170, my / n - 30, mz / n - Math.cos(S.h) * 170);
  rainbow.rotation.y = S.h;
  if (n > 1) {
    renderer.setScissorTest(true);
  }
  V.forEach(([x, y, w, h], i) => {
    const s = multiplayer.pl[i];
    const c = multiplayer.cam[i];
    c.man = Math.max(0, c.man - dt);
    if (!c.man) {
      if (multiplayer.own) {
        c.yaw -= readPlayerInput(i).x * dt * 1.8;
      } else {
        c.yaw += normalizeAngle((S.look ? S.look(s) : S.h) - c.yaw) * Math.min(1, dt * 2.6);
      }
      c.pitch += (0.42 - c.pitch) * Math.min(1, dt * 2);
    }
    c.cy += (s.y - c.cy) * Math.min(1, dt * (s.y < c.cy ? 9 : 5));
    if (Math.abs(s.y - c.cy) > 9) {
      c.cy = s.y;
    }
    const d = w < h ? 10.5 : 8.8;
    const ch = Math.cos(c.pitch) * d;
    camera.aspect = w / h;
    camera.fov = w < h ? 70 : 58;
    camera.updateProjectionMatrix();
    camera.position.set(
      s.x + Math.sin(c.yaw) * ch,
      c.cy + 1.4 + Math.sin(c.pitch) * d,
      s.z + Math.cos(c.yaw) * ch,
    );
    cameraTarget.set(s.x - Math.sin(c.yaw) * 1.8, c.cy + 1.3, s.z - Math.cos(c.yaw) * 1.8);
    camera.lookAt(cameraTarget);
    sky.position.copy(camera.position);
    renderer.setViewport(x, H - y - h, w, h);
    renderer.setScissor(x, H - y - h, w, h);
    renderer.shadowMap.autoUpdate = i === 0;
    drawGround(i ? 0 : dt, s.x, s.z);
    renderWithSeeThrough(s.x, s.y + 1, s.z);
  });
  renderer.shadowMap.autoUpdate = true;
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, H);
  if (n) {
    camera.aspect = innerWidth / H;
    camera.fov = innerWidth < H ? 70 : 58;
    camera.updateProjectionMatrix();
  }
}

// Kører multiplayer og sender status til de andre skærme.
function multiplayerFrame(dt) {
  readGamepads();
  unusedTime += dt;
  while (unusedTime >= TIME_STEP && multiplayer && mode === 'co') {
    unusedTime -= TIME_STEP;
    stepMultiplayer();
  }
  const t = performance.now();
  if (multiplayer && t - lastSendTime > 70) {
    lastSendTime = t;
    sendStatus();
  }
}

addEventListener('keydown', (e) => {
  if (mode !== 'co') {
    return;
  }
  if (/^(Arrow|Space|Enter|Numpad|Tab)/.test(e.code) || playerKeys.flat().includes(e.code)) {
    e.preventDefault();
  }
  if (e.repeat) {
    return;
  }
  multiplayer.keys[e.code] = 1;
  playerKeys.forEach((m, i) => {
    if (m[4] === e.code) {
      const n = multiplayer.pl.length === 1 && i < 2 ? 0 : i;
      if (multiplayer.pl[n]) {
        multiplayer.pl[n].buf = 0.14;
      }
    }
  });
});

addEventListener('keyup', (e) => {
  if (multiplayer) {
    multiplayer.keys[e.code] = 0;
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'co') {
    return;
  }
  if (e.pointerType === 'touch' && !isTouch) {
    isTouch = true;
    updateScreenAreas();
  }
  const V = screenAreas();
  const n = V.findIndex(
    ([x, y, w, h]) => e.clientX >= x && e.clientX < x + w && e.clientY >= y && e.clientY < y + h,
  );
  if (n < 0) {
    return;
  }
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {}
  const [x, y, w, h] = V[n];
  const t = e.pointerType === 'touch';
  const L = e.clientX < x + w * 0.55;
  const hop = t && !L && (multiplayer.pl.length > 1 || e.clientY > y + h * 0.55);
  multiplayer.ptr[e.pointerId] = { n, x: e.clientX, y: e.clientY, k: t ? (L ? 's' : hop ? 'j' : 'c') : 'c' };
  if (hop) {
    multiplayer.pl[n].buf = 0.14;
    multiplayer.st[n].j = 1;
  }
});

canvas.addEventListener('pointermove', (e) => {
  const p = multiplayer?.ptr[e.pointerId];
  if (!p) {
    return;
  }
  const dx = e.clientX - p.x;
  const dy = e.clientY - p.y;
  if (p.k === 's') {
    const l = Math.hypot(dx, dy);
    const k = l > 42 ? 42 / l : 1;
    multiplayer.st[p.n].x = (dx * k) / 42;
    multiplayer.st[p.n].y = (-dy * k) / 42;
    const i = byId('views').children[p.n]?.querySelector('.cs i');
    if (i) {
      i.style.transform = `translate(${dx * k * 0.7}px,${dy * k * 0.7}px)`;
    }
  } else if (p.k === 'c') {
    const c = multiplayer.cam[p.n];
    c.yaw -= dx * 0.006;
    c.pitch = Math.max(0.08, Math.min(1.15, c.pitch + dy * 0.004));
    c.man = 2.5;
    p.x = e.clientX;
    p.y = e.clientY;
  }
});

for (const v of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(v, (e) => {
    const p = multiplayer?.ptr[e.pointerId];
    if (!p) {
      return;
    }
    delete multiplayer.ptr[e.pointerId];
    if (p.k === 's') {
      multiplayer.st[p.n].x = multiplayer.st[p.n].y = 0;
      const i = byId('views').children[p.n]?.querySelector('.cs i');
      if (i) {
        i.style.transform = '';
      }
    }
    if (p.k === 'j') {
      multiplayer.st[p.n].j = 0;
    }
  });
}
