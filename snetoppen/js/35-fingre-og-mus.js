/*
  Tryk, træk, zoom og drejning med fingre og mus
  Genveje på tastaturet
  Finder ud af, hvad man trykker eller peger på
*/

// Fingre og mus
// De fingre eller den mus, der rører skærmen lige nu.
const activePointers = new Map();

// Stedet, hvor fingeren blev sat ned, og hvor langt væk den har været.
let pointerDownPos = [0, 0, 0];

// Hvor langt fingeren har flyttet sig, så et tryk kan kendes fra et træk.
let pointerTravel = 0;

// Det punkt, man har taget fat i og trækker rundt med.
let grabbedPoint = null;

// To fingres sidste afstand og vinkel, til at zoome og dreje med.
let lastPinch = null;

// Tidspunktet, da fingeren blev sat ned.
let pointerDownTime = 0;

canvas.addEventListener('pointerdown', (e) => {
  if (race?.self) {
    race.hd = true;
    race.px = e.clientX;
    race.py = e.clientY;
    race.self.steer = race.self.br = 0;
    raceTap();
    return;
  }
  canvas.setPointerCapture?.(e.pointerId);
  activePointers.set(e.pointerId, [e.clientX, e.clientY, e.button]);
  pointerTravel = activePointers.size > 1 ? 99 : 0;
  pointerDownTime = performance.now();
  grabbedPoint = null;
  if (activePointers.size === 1) {
    pointerDownPos = [e.clientX, e.clientY, 0];
  }
  if (activePointers.size === 1 && tool) {
    const c = (p, dy = 0.8) => {
      if (!p) {
        return 1e9;
      }
      const s = toScreen(p[0], heightAt(...p) + dy, p[1]);
      return distanceBetween(s[0], s[1], e.clientX, e.clientY);
    };
    if (tool.k === 'b' && c(tool.at, 2) < 46) {
      grabbedPoint = 'at';
    } else if (tool.k === 'lift') {
      if (c(tool.b) < 36) {
        grabbedPoint = 'b';
      } else if (c(tool.a) < 36) {
        grabbedPoint = 'a';
      }
    } else if ((tool.k === 'piste' || tool.k === 'vej') && tool.edit) {
      let m = 34;
      tool.pts.forEach((p, i) => {
        const d = c(p);
        if (d < m) {
          m = d;
          grabbedPoint = i;
        }
      });
      if (typeof grabbedPoint === 'number' && grabbedPoint !== tool.sel) {
        tool.sel = grabbedPoint;
        refreshTool();
      }
    } else if (tool.pts?.length && c(tool.pts[tool.pts.length - 1]) < 56) {
      grabbedPoint = 'pen';
    } else if (tool.k === 'piste' && !tool.pts.length) {
      const l = state.lifts.map((l) => [c(l.b, 3), l]).sort((a, b) => a[0] - b[0])[0];
      if (l && l[0] < 46) {
        toolTap([...l[1].b]);
        if (tool.pts.length) {
          grabbedPoint = 'pen';
          tool.ny = true;
        }
      } else if (e.pointerType === 'mouse') {
        const q = pickGround(e.clientX, e.clientY);
        const j = q && e.button === 0 && tool.t !== 'kaelk' && findJoin(...q, heightAt(...q), null, 0);
        if (j) {
          toolTap(q);
          if (tool.pts.length) {
            grabbedPoint = 'pen';
            tool.ny = true;
          }
        }
      }
    }
    if (grabbedPoint === 'pen') {
      tool.n0 = tool.pts.length;
    }
  }
  lastPinch = null;
});

canvas.addEventListener('pointermove', (e) => {
  if (race?.self) {
    if (race.px !== undefined && (e.buttons || e.pointerType === 'touch')) {
      race.self.steer = clamp((e.clientX - race.px) / 75, -1, 1);
      race.self.br = clamp((e.clientY - race.py - 35) / 45);
    }
    return;
  }
  const p = activePointers.get(e.pointerId);
  if (!p) {
    return;
  }
  const ox = p[0];
  const oy = p[1];
  pointerTravel += Math.abs(e.clientX - ox) + Math.abs(e.clientY - oy);
  p[0] = e.clientX;
  p[1] = e.clientY;
  if (activePointers.size === 1) {
    pointerDownPos[2] = Math.max(
      pointerDownPos[2],
      distanceBetween(e.clientX, e.clientY, pointerDownPos[0], pointerDownPos[1]),
    );
    if (pointerDownPos[2] < (e.pointerType === 'touch' ? 11 : 6)) {
      return;
    }
    pointerTravel = Math.max(pointerTravel, 20);
    if (grabbedPoint !== null) {
      // Gør panelet lille på telefonen, så man kan se, hvor man trækker hen
      byId('tool').classList.add('trk');
      const q = pickGround(
        e.clientX,
        e.clientY -
          (e.pointerType === 'touch' && grabbedPoint !== 'pen' && typeof grabbedPoint !== 'number' ? 26 : 0),
      );
      if (!q) {
        return;
      }
      if (typeof grabbedPoint === 'number') {
        if (isInBuildArea(q)) {
          if (tool.k === 'vej') {
            const L = tool.pts;
            const n = L.length - 1;
            const o = L[grabbedPoint];
            if (tool.hel) {
              const dx = q[0] - o[0];
              const dz = q[1] - o[1];
              tool.pts = L.map((p) => [p[0] + dx, p[1] + dz]);
            } else {
              L[grabbedPoint] = q;
              if (tool.loop && (grabbedPoint === 0 || grabbedPoint === n)) {
                L[0] = [...q];
                L[n] = [...q];
              }
            }
          } else {
            tool.pts[grabbedPoint] = q;
          }
          const n = performance.now();
          if (n - (tool.last || 0) > 45) {
            tool.last = n;
            refreshTool();
          }
        }
      } else if (grabbedPoint === 'pen') {
        if (tool.k === 'vej') {
          if (addPathPoint(q, true)) {
            refreshSoon();
          }
        } else {
          drawStroke(q);
        }
      } else {
        tool[grabbedPoint] = q;
        if (grabbedPoint === 'at') {
          tool.flyt = true;
        }
        refreshSoon();
      }
      return;
    }
    if (p[2] === 2) {
      cameraView.yaw -= (e.clientX - ox) * 0.006;
      return;
    }
    if (selected && !selected.kind) {
      closeSheet();
    }
    const a = pointAtHeight(ox, oy, cameraView.y);
    const b = pointAtHeight(e.clientX, e.clientY, cameraView.y);
    const dx = clamp(a[0] - b[0], -20, 20);
    const dz = clamp(a[1] - b[1], -20, 20);
    cameraView.x += dx;
    cameraView.z += dz;
    placeCamera(0);
  } else if (activePointers.size === 2) {
    const [a, b] = [...activePointers.values()];
    const n = {
      d: distanceBetween(a[0], a[1], b[0], b[1]),
      a: Math.atan2(b[1] - a[1], b[0] - a[0]),
      x: (a[0] + b[0]) / 2,
      y: (a[1] + b[1]) / 2,
    };
    if (lastPinch) {
      cameraView.dist *= lastPinch.d / n.d;
      let r = n.a - lastPinch.a;
      if (r > 3) {
        r -= 2 * Math.PI;
      }
      if (r < -3) {
        r += 2 * Math.PI;
      }
      cameraView.yaw += r;
      const u = pointAtHeight(lastPinch.x, lastPinch.y, cameraView.y);
      const v = pointAtHeight(n.x, n.y, cameraView.y);
      cameraView.x += clamp(u[0] - v[0], -20, 20);
      cameraView.z += clamp(u[1] - v[1], -20, 20);
      placeCamera(0);
    }
    lastPinch = n;
  }
});

// Når man slipper: afgør, om det var et tryk eller et træk, og gør det færdigt.
const endPointer = (evt) => {
  if (race?.self) {
    race.hd = false;
    race.px = undefined;
    race.self.steer = race.self.br = 0;
    return;
  }
  const pointer = activePointers.get(evt.pointerId);
  activePointers.delete(evt.pointerId);
  byId('tool').classList.remove('trk');
  lastPinch = null;
  if (!pointer || evt.type === 'pointercancel') {
    removePreviewBand();
    if (tool) {
      refreshTool();
    }
    return;
  }
  if (
    playing &&
    !activePointers.size &&
    pointerTravel < 99 &&
    pointerDownPos[2] < (evt.pointerType === 'touch' ? 11 : 6) &&
    pointer[2] !== 2 &&
    performance.now() - pointerDownTime < 1200
  ) {
    if (tool) {
      if (
        grabbedPoint === null ||
        tool.k === 'lift' ||
        tool.k === 'b' ||
        (grabbedPoint === 'pen' && !tool.ny)
      ) {
        toolTap(pickGround(pointer[0], pointer[1]));
      }
      if (tool) {
        tool.ny = false;
      }
      removePreviewBand();
    } else {
      tapWorld(pointerDownPos[0], pointerDownPos[1], evt.pointerType !== 'mouse');
    }
  } else if (tool && grabbedPoint === 'pen') {
    if (tool.k === 'vej') {
      const n = tool.pts.length - 1;
      if (n > 0) {
        tool.pts[n] = snapToPath(tool.pts[n]);
      }
    } else {
      finishStroke();
    }
    refreshTool();
  } else if (tool && typeof grabbedPoint === 'number' && tool.k === 'vej') {
    const t = tool;
    const n = t.pts.length - 1;
    if (!t.hel && !t.loop && (grabbedPoint === 0 || grabbedPoint === n)) {
      t.pts[grabbedPoint] = snapToPath(t.pts[grabbedPoint]);
    }
    refreshTool();
  } else if (tool && typeof grabbedPoint === 'number') {
    const t = tool;
    const n = t.pts.length - 1;
    if (grabbedPoint === n) {
      const l = state.lifts.find((l) => distanceBetween(...t.pts[n], ...l.a) < 9);
      if (l) {
        t.pts[n] = [l.a[0] - l.dx * 2 + l.dz * 8, l.a[1] - l.dz * 2 - l.dx * 8];
      } else {
        snapJoin();
      }
    }
    if (grabbedPoint === 0) {
      const l = state.lifts.find((l) => distanceBetween(...t.pts[0], ...l.b) < 18);
      if (l && distanceBetween(...t.pts[0], ...l.b) < 4.5) {
        t.pts[0] = [l.b[0] - l.dx + l.dz * 5.5, l.b[1] - l.dz - l.dx * 5.5];
      }
    }
    refreshTool();
  }
  grabbedPoint = null;
};

canvas.addEventListener('pointerup', endPointer);

canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

addEventListener(
  'wheel',
  (e) => {
    if (!e.ctrlKey) {
      return;
    }
    e.preventDefault();
    if (e.target !== canvas && playing && !race?.mode) {
      cameraView.dist *= Math.exp(clamp(e.deltaY, -40, 40) * 0.01);
    }
  },
  { passive: false },
);

canvas.addEventListener('pointerdown', () => {
  followingVip = false;
  if (activeShow) {
    activeShow.kig = 0;
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    cameraView.dist *= Math.exp(e.ctrlKey ? clamp(e.deltaY, -40, 40) * 0.01 : e.deltaY * 0.0012);
  },
  { passive: false },
);

document.addEventListener('gesturestart', (e) => e.preventDefault());

// De taster, der holdes nede lige nu.
const keys = new Set();

addEventListener('keydown', (e) => {
  if (!playing || (/INPUT/.test(e.target.tagName) && e.target.type !== 'range') || e.metaKey || e.ctrlKey) {
    return;
  }
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (race?.self) {
    keys.add(k);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) {
      e.preventDefault();
      if (k === ' ' && !e.repeat) {
        raceTap();
      }
    }
    if (k === 'Escape') {
      quitRace();
    }
    return;
  }
  if (k === 'Escape') {
    tool ? endTool() : closeSheet();
  }
  if (k === ' ') {
    e.preventDefault();
    byId('spd').children[speed ? 0 : 1].click();
  }
  if ('123'.includes(k) && k) {
    byId('spd').children[+k].click();
  }
  if (k === 'h') {
    if (tool) {
      toggleToolHeightMap();
    } else {
      toggleHeightMap();
    }
  }
  if (k === 'b' && !tool) {
    sheet === 'bld' ? closeSheet() : openSheet('bld');
  }
  if (k === 'r' && tool?.k === 'b') {
    document.querySelector('[data-t=rot]')?.click();
  }
  if (k === 'Enter' && tool) {
    document.querySelector('#tB .go:not(:disabled)')?.click();
  }
  if (/^Arrow/.test(k) || 'wasdqe+-'.includes(k)) {
    keys.add(k);
    if (k !== '+' && k !== '-') {
      e.preventDefault();
    }
  }
});

addEventListener('keyup', (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));

addEventListener('blur', () => keys.clear());

// Flytter, drejer og zoomer kameraet med tasterne.
function moveKeys(dt) {
  if (!keys.size || race?.self) {
    return;
  }
  const isHeld = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  const moveRight = isHeld('d', 'ArrowRight') - isHeld('a', 'ArrowLeft');
  const moveDown = isHeld('s', 'ArrowDown') - isHeld('w', 'ArrowUp');
  const moveStep = cameraView.dist * 0.9 * dt;
  const cosYaw = Math.cos(cameraView.yaw);
  const sinYaw = Math.sin(cameraView.yaw);
  cameraView.x += (cosYaw * moveRight + sinYaw * moveDown) * moveStep;
  cameraView.z += (-sinYaw * moveRight + cosYaw * moveDown) * moveStep;
  cameraView.yaw += ((keys.has('q') ? 1 : 0) - (keys.has('e') ? 1 : 0)) * dt * 1.5;
  cameraView.dist *= 1 + ((keys.has('-') ? 1 : 0) - (keys.has('+') ? 1 : 0)) * dt * 1.3;
}

// Hvad er der under fingeren? Huse og lifte går forud for de gæster, der myldrer omkring dem
// Det, der lå under det sidste tryk, så man kan vælge mellem dem.
let tappedObjects = [];

// Navnet på en bygning, lift, løjpe, vej eller gæst.
const nameOf = (o) =>
  o.kind === 'b'
    ? BUILDING_TYPES[o.t].n
    : o.kind === 'lift'
      ? o.name + '-liften'
      : o.kind === 'piste'
        ? o.name
        : o.kind === 'vej'
          ? PATH_TYPES[o.t].name
          : o.name;

// Finder alt under fingeren, med det mest sandsynlige først.
function objectsUnder(x, y, reach, quick) {
  const found = new Map();
  const addCandidate = (o, d) => {
    if (o && d < (found.get(o) ?? 1e9)) {
      found.set(o, d);
    }
  };
  const meshes = [...state.b.map((b) => b.mesh), ...state.lifts.map((l) => l.solid)];
  const groundSpot = pickGround(x, y);
  const castRay = (a, b, d) => {
    rayFromPointer(a, b);
    const h = raycaster.intersectObjects(meshes, true);
    if (!h.length) {
      return;
    }
    const q = d ? pickGround(a, b) : groundSpot;
    if (q && h[0].distance >= distanceBetween(q[0], q[1], camera.position.x, camera.position.z) * 1.5) {
      return;
    }
    let m = h[0].object;
    while (m && !m.userData.o) {
      m = m.parent;
    }
    addCandidate(m?.userData.o, d);
  };
  castRay(x, y, 0);
  if (!quick) {
    for (const f of [0.5, 1]) {
      for (let k = 0; k < 8; k++) {
        castRay(x + Math.cos(k * 0.785) * reach * f, y + Math.sin(k * 0.785) * reach * f, reach * f);
      }
    }
  }
  for (const b of state.b) {
    const s = toScreen(b.x, heightAt(b.x, b.z) + 1.5, b.z);
    const d = distanceBetween(s[0], s[1], x, y);
    if (s[2] < 1 && d < reach * 1.2) {
      addCandidate(b, d * 0.8);
    }
  }
  for (const l of state.lifts) {
    for (const e of [l.a, l.b]) {
      const s = toScreen(e[0], heightAt(...e) + 2.5, e[1]);
      const d = distanceBetween(s[0], s[1], x, y);
      if (s[2] < 1 && d < reach * 1.2) {
        addCandidate(l, d * 0.9);
      }
    }
  }
  const zoomedIn = cameraView.dist < 48;
  let nearestGuest = null;
  let guestDist = zoomedIn ? 16 : cameraView.dist < 130 ? 20 : 10;
  for (const g of guests) {
    if (g.vis) {
      const hurt = g.st === 'down' && g.sev > 1;
      const s = toScreen(g.x, g.y + 1, g.z);
      const d = distanceBetween(s[0], s[1], x, y) * (hurt ? 0.5 : 1);
      if (s[2] < 1 && d < guestDist) {
        guestDist = d;
        nearestGuest = g;
      }
    }
  }
  if (nearestGuest) {
    addCandidate(
      nearestGuest,
      nearestGuest.st === 'down' && nearestGuest.sev > 1
        ? -1
        : zoomedIn && guestDist < 9
          ? -0.5
          : guestDist + 7,
    );
  }
  let m = 20;
  state.pistes.forEach((q) => {
    const a = q.s[Math.min(4, q.s.length - 1)];
    const s = toScreen(a.x, a.y + 4, a.z);
    const d = distanceBetween(s[0], s[1], x, y);
    if (d < m) {
      addCandidate(q, d < 13 ? -0.2 : d + 4);
    }
  });
  if (groundSpot) {
    for (const q of state.pistes) {
      if (isInsideTrack(groundSpot[0], groundSpot[1], [q])) {
        addCandidate(q, reach + 4);
      }
    }
    for (const q of state.paths) {
      if (isInsideTrack(groundSpot[0], groundSpot[1], [q], 0.5)) {
        addCandidate(q, reach + 5);
      }
    }
  }
  return [...found].sort((a, b) => a[1] - b[1]).map((e) => e[0]);
}

// Et tryk på bjerget: åbner vinduet for det, man ramte, eller lukker det.
function tapWorld(x, y, touch = true) {
  if (
    tapAnimal(x, y, touch ? 26 : 16) ||
    tapVip(x, y, touch ? 30 : 20) ||
    tapDog(x, y, touch ? 30 : 20) ||
    tapAreaSign(x, y, touch ? 34 : 26)
  ) {
    return;
  }
  tappedObjects = objectsUnder(x, y, touch ? 24 : 12).slice(0, 5);
  if (tappedObjects.length) {
    openSheet('obj', tappedObjects[0]);
  } else {
    closeSheet();
  }
}

// Med mus: vis navnet på det, man peger på
// Hvornår der sidst blev set efter, hvad musen peger på.
let lastHoverTime = 0;

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || e.buttons || !playing || race?.mode) {
    byId('hov').hidden = true;
    return;
  }
  if (tool?.k !== 'piste') {
    canvas.style.cursor = '';
  }
  if (tool || heightMapOn) {
    const n = performance.now();
    if (n - lastHoverTime < 45) {
      return;
    }
    lastHoverTime = n;
    const p = pickGround(e.clientX, e.clientY);
    const h = byId('hov');
    const o = !tool && objectsUnder(e.clientX, e.clientY, 12, true)[0];
    h.hidden = !p;
    let sm = '';
    if (p && tool?.k === 'piste' && !tool.edit) {
      canvas.style.cursor = 'crosshair';
      const L = tool.pts;
      const q = L[L.length - 1];
      if (q && distanceBetween(...p, ...q) > 4 && distanceBetween(...p, ...q) < 150) {
        const op = heightAt(...p) > heightAt(...q) + 0.8;
        const l = state.lifts.find((l) => distanceBetween(...p, ...l.a) < 14);
        const s = showPreviewBand([...L.slice(-1), p], tool.w || PISTE_WIDTH, op);
        sm =
          l && !op
            ? `Klik: kobl til ${l.name}-liften, `
            : op
              ? 'Opad, '
              : s
                ? DIFFICULTY_NAMES[s.diff] + ', '
                : '';
      } else {
        removePreviewBand();
      }
    }
    if (p) {
      const y = heightAt(...p);
      const a = tool?.k === 'lift' && tool.a;
      h.textContent =
        (o ? nameOf(o) + ', ' : '') +
        sm +
        heightText(y) +
        (a
          ? ` (${y >= heightAt(...a) ? '+' : '−'}${formatNumber(Math.abs(y - heightAt(...a)) * 10)} m)`
          : '');
      h.style.left = Math.min(innerWidth - 180, e.clientX + 16) + 'px';
      h.style.top = e.clientY + 18 + 'px';
    }
    return;
  }
  const n = performance.now();
  if (n - lastHoverTime < 110) {
    return;
  }
  lastHoverTime = n;
  const o = objectsUnder(e.clientX, e.clientY, 12, true)[0];
  const h = byId('hov');
  canvas.style.cursor = o ? 'pointer' : '';
  h.hidden = !o;
  if (o) {
    h.textContent = nameOf(o);
    h.style.left = Math.min(innerWidth - 160, e.clientX + 14) + 'px';
    h.style.top = e.clientY + 16 + 'px';
  }
});

canvas.addEventListener('pointerleave', () => (byId('hov').hidden = true));
