/*
  Hvad der sker, når man trykker eller trækker med et værktøj
  Tegner løjper og veje og kobler dem på det, der ligger tæt på
  Knapperne i byggeværktøjet, også den, der bygger og betaler
*/

// Afgør, hvad et tryk på bjerget gør med det valgte værktøj.
function toolTap(tapSpot) {
  const draft = tool;
  if (!tapSpot) {
    return;
  }
  if (draft.k === 'b') {
    draft.at = tapSpot;
    draft.flyt = true;
  } else if (draft.k === 'lift') {
    if (!draft.a) {
      draft.a = tapSpot;
    } else {
      draft.b = tapSpot;
    }
  } else if (draft.k === 'vej' && !draft.edit) {
    tapSpot = snapToPath(tapSpot);
    if (!draft.pts.length) {
      draft.pts.push(tapSpot);
    } else {
      addPathPoint(tapSpot);
    }
  } else if (draft.edit) {
    let b = -1;
    let bestDist = 9;
    draft.sm.s.forEach((q, i) => {
      const d = distanceBetween(q.x, q.z, ...tapSpot);
      if (d < bestDist) {
        bestDist = d;
        b = i;
      }
    });
    if (b < 0) {
      if (draft.k === 'vej') {
        if (!draft.loop && !draft.hel) {
          const n = draft.pts;
          const a = n[0];
          const e = n[n.length - 1];
          if (distanceBetween(...tapSpot, ...a) < distanceBetween(...tapSpot, ...e)) {
            n.unshift(snapToPath(tapSpot));
          } else {
            n.push(snapToPath(tapSpot));
          }
          draft.sel = null;
        }
      } else if (addPistePoint(tapSpot)) {
        snapJoin();
      }
    } else if (!draft.hel) {
      const d = draft.sm.s[b].d;
      let k = 1;
      const pointDistances = draft.pts.map((q) => {
        let e = 1e9;
        let o = 0;
        for (const s of draft.sm.s) {
          const v = distanceBetween(s.x, s.z, ...q);
          if (v < e) {
            e = v;
            o = s.d;
          }
        }
        return o;
      });
      while (k < pointDistances.length - 1 && pointDistances[k] < d) {
        k++;
      }
      draft.pts.splice(k, 0, [draft.sm.s[b].x, draft.sm.s[b].z]);
      draft.sel = k;
    }
  } else if (!draft.pts.length) {
    let l = null;
    let bestDist = 20;
    for (const q of state.lifts) {
      const d = distanceBetween(...tapSpot, ...q.b);
      if (d < bestDist) {
        bestDist = d;
        l = q;
      }
    }
    const branchFrom = draft.t !== 'kaelk' && findJoin(...tapSpot, heightAt(...tapSpot), null, 1);
    if (branchFrom && (!l || bestDist > 9)) {
      pointOnPiste(branchFrom.p, branchFrom.d, curvePoint);
      draft.pts.push([curvePoint.x, curvePoint.z]);
      draft.fk = branchFrom.p;
      return refreshTool();
    }
    if (!l) {
      return toast(
        draft.t === 'kaelk'
          ? 'Tryk tættere på toppen af en lift'
          : 'Tryk på toppen af en lift eller på en løjpe',
      );
    }
    draft.pts.push([l.b[0] - l.dx * 1 + l.dz * 5.5, l.b[1] - l.dz * 1 - l.dx * 5.5]);
    const q = draft.pts[0];
    if (state.pistes.some((o) => distanceBetween(o.pts[0][0], o.pts[0][1], ...q) < 4)) {
      q[0] = l.b[0] - l.dz * 5.5;
      q[1] = l.b[1] + l.dx * 5.5;
    }
  } else if (
    draft.k === 'piste' &&
    draft.pts.length === 1 &&
    draft.fk &&
    isInsideTrack(tapSpot[0], tapSpot[1], [draft.fk], -0.5)
  ) {
    const q = findJoin(...tapSpot, heightAt(...tapSpot), null, 1);
    if (q) {
      pointOnPiste(q.p, q.d, curvePoint);
      draft.pts = [[curvePoint.x, curvePoint.z]];
      draft.fk = q.p;
    }
  } else if (draft.k === 'piste') {
    extendPiste(tapSpot);
  } else if (addPistePoint(tapSpot)) {
    snapJoin();
  }
  refreshTool();
}

// Forlænger løjpen til et tryk og finder selv vej uden om huse og stigninger.
function extendPiste(tapSpot) {
  const draft = tool;
  const lastPoint = draft.pts[draft.pts.length - 1];
  const pisteWidth = draft.w || PISTE_WIDTH;
  draft.rutN = 0;
  const l = state.lifts.find((l) => distanceBetween(...tapSpot, ...l.a) < 14);
  if (l && heightAt(...l.a) < heightAt(...lastPoint) && draft.t !== 'kaelk') {
    const n = draft.pts.length;
    const q = findRouteToLift(l, lastPoint, pisteWidth, false);
    if (q) {
      draft.pts.push(...q);
      draft.rutN = n;
      return toast(`Koblet til ${l.name}-liften`);
    }
  }
  if (
    distanceBetween(...tapSpot, ...lastPoint) > 12 &&
    isInBuildArea(tapSpot) &&
    heightAt(...tapSpot) <= heightAt(...lastPoint) + 0.8
  ) {
    const s = samplePiste([lastPoint, tapSpot]).s;
    let lowest = 1e9;
    let worstClimb = 0;
    let blocked = false;
    for (const c of s) {
      lowest = Math.min(lowest, c.y);
      worstClimb = Math.max(worstClimb, c.y - lowest);
      if (
        c.d > 8 &&
        c.d < s[s.length - 1].d - 4 &&
        (hitsBuilding(c.x, c.z, pisteWidth / 2 - 0.5) ||
          state.lifts.some((l) => isInsideStation(l, c.x, c.z)))
      ) {
        blocked = true;
      }
    }
    if (blocked || worstClimb > 3) {
      const q = findRouteDown(lastPoint, tapSpot, pisteWidth, false);
      if (q) {
        draft.pts.push(...q);
        return snapJoin();
      }
    }
  }
  if (addPistePoint(tapSpot)) {
    snapJoin();
  }
}

// Slipper man inde på en anden løjpe, drejes enden pænt ind i den
// Kobler løjpens ende på en lift eller løjpe, der ligger tæt på.
function snapJoin() {
  const draft = tool;
  const pointCount = draft.pts.length;
  if (pointCount < 2) {
    return;
  }
  {
    const endPoint = draft.pts[pointCount - 1];
    const suggestion = findConnection(
      endPoint,
      draft.w || PISTE_WIDTH,
      draft.t === 'kaelk' ? 'kaelk' : '',
      draft.edit,
    );
    if (suggestion?.l && distanceBetween(...endPoint, ...suggestion.l.a) < 20) {
      draft.pts.push(...suggestion.pts);
      draft.sel = null;
      if (findUphillParts(draft.pts).length) {
        draft.pts.splice(pointCount);
      } else {
        return toast(`Koblet til ${suggestion.n}`);
      }
    }
  }
  const endPoint = draft.pts[pointCount - 1];
  const y = heightAt(...endPoint);
  if (liftAtPoint(...endPoint)) {
    return;
  }
  const joinSpot = findJoin(endPoint[0], endPoint[1], y, null, 3, draft.t === 'kaelk' ? 'kaelk' : '');
  if (
    !joinSpot ||
    draft.pts.reduce((a, q, i) => (i ? a + distanceBetween(...q, ...draft.pts[i - 1]) : 0), 0) < 35
  ) {
    return;
  }
  pointOnPiste(joinSpot.p, Math.min(joinSpot.p.len - 8, joinSpot.d + 8), curvePoint);
  if (heightAt(curvePoint.x, curvePoint.z) <= heightAt(...draft.pts[pointCount - 2]) + 0.8) {
    draft.pts[pointCount - 1] = [curvePoint.x, curvePoint.z];
  }
}

// Tegner løjpen med, mens fingeren trækker, og visker ud, når man går tilbage.
function drawStroke(fingerSpot) {
  const draft = tool;
  const points = draft.pts;
  draft.rutN = 0;
  for (let i = 1; i < points.length - 2; i++) {
    if (distanceBetween(...fingerSpot, ...points[i]) < 4.5) {
      points.length = i + 1;
      draft.n0 = Math.min(draft.n0, i + 1);
      draft.visk = true;
      break;
    }
  }
  const lastPoint = points[points.length - 1];
  const isUphill = heightAt(...fingerSpot) > heightAt(...lastPoint) + 0.8;
  if (distanceBetween(...fingerSpot, ...lastPoint) >= 3.5 && !isUphill && isInBuildArea(fingerSpot)) {
    points.push(fingerSpot);
  }
  const now = performance.now();
  if (now - (draft.last || 0) < 28) {
    return;
  }
  draft.last = now;
  if (draft.visk) {
    draft.visk = false;
    if (points.length > 1) {
      refreshTool();
    }
  }
  const redrawFrom = Math.max(0, draft.n0 - 2);
  const sketch = showPreviewBand(
    isUphill
      ? [...points.slice(-2), fingerSpot]
      : distanceBetween(...fingerSpot, ...points[points.length - 1]) > 1
        ? [...points.slice(redrawFrom), fingerSpot]
        : points.slice(redrawFrom),
    draft.w || PISTE_WIDTH,
    isUphill,
  );
  if (!sketch) {
    return;
  }
  byId('tE').className = isUphill ? 'low' : '';
  byId('tE').textContent = isUphill
    ? 'Her går det opad. Før den nedad igen'
    : 'Slip, når den er færdig. Træk tilbage for at viske ud';
  if (!isUphill) {
    setHtmlIfChanged(
      'tT',
      `<i class="dot d${sketch.diff}"></i>${DIFFICULTY_NAMES[sketch.diff]} løjpe, ${formatNumber(sketch.len * 10)} m`,
    );
  }
}

// Når man slipper: glat stregen ud, så løjpen får rolige sving
// Glatter den tegnede streg ud, når man slipper, så løjpen får rolige sving.
function finishStroke() {
  const t = tool;
  const k = Math.max(0, t.n0 - 1);
  const A = t.pts.slice(k);
  removePreviewBand();
  if (A.length > 3) {
    let L = A;
    for (let i = 0; i < 3; i++) {
      L = L.map((p, j) =>
        j && j < L.length - 1
          ? [(L[j - 1][0] + 2 * p[0] + L[j + 1][0]) / 4, (L[j - 1][1] + 2 * p[1] + L[j + 1][1]) / 4]
          : p,
      );
    }
    const o = thinPoints(
      L.map((p) => ({ x: p[0], z: p[1] })),
      1.3,
    );
    if (!findUphillParts(o).length) {
      t.pts = [...t.pts.slice(0, k), ...o];
    }
  }
  t.ny = false;
  snapJoin();
}

// Flytter punktet hen på en vej i nærheden, så vejene hænger sammen.
function snapToPath(p) {
  let b = p;
  let m = 5;
  const ln = tool.t === 'lang';
  if (
    (ln || tool.t === 'vandre') &&
    !tool.edit &&
    tool.pts.length > 3 &&
    distanceBetween(...p, ...tool.pts[0]) < 9
  ) {
    return [...tool.pts[0]];
  }
  for (const w of streets().filter((w) => w !== tool.edit && (w.t === 'lang') === ln)) {
    for (const q of w.s) {
      const d = distanceBetween(q.x, q.z, ...p);
      if (d < m) {
        m = d;
        b = [q.x, q.z];
      }
    }
  }
  if (!ln && Math.abs(p[1] - 100) < 8) {
    b = [p[0], 100];
  }
  return b;
}

// Lægger et nyt punkt til vejen, hvis det er langt nok væk og inden for området.
function addPathPoint(p, drag) {
  const t = tool;
  const e = t.pts[t.pts.length - 1];
  if (state.tog && p[1] > 154.5 && Math.abs(p[0] - state.togx) < 18) {
    p = [clamp(p[0], state.togx - 12.5, state.togx + 12.5), 162];
  }
  if (distanceBetween(...p, ...e) < (drag ? 6 : 3) && !(p[1] === 162 && e[1] < 161)) {
    return false;
  }
  if (!isInBuildArea(p) && !isOnPlatform(...p)) {
    if (!drag) {
      toast('Uden for området, eller ikke låst op endnu');
    }
    return false;
  }
  t.pts.push(p);
  return true;
}

// Lægger et nyt punkt til løjpen, hvis den stadig går nedad.
function addPistePoint(newPoint, drag) {
  const draft = tool;
  const lastPoint = draft.pts[draft.pts.length - 1];
  const distance = distanceBetween(...newPoint, ...lastPoint);
  if (distance < (drag ? 7 : 4)) {
    return false;
  }
  if (!isInBuildArea(newPoint)) {
    if (!drag) {
      toast('Uden for området, eller ikke låst op endnu');
    }
    return false;
  }
  for (const l of state.lifts) {
    if (distanceBetween(...newPoint, ...l.a) < 8) {
      newPoint = [l.a[0] - l.dx * 2 + l.dz * 8, l.a[1] - l.dz * 2 - l.dx * 8];
      if (distanceBetween(...newPoint, ...lastPoint) < 4) {
        return false;
      }
    }
  }
  if (heightAt(...newPoint) > heightAt(...lastPoint) + 0.8) {
    if (!drag) {
      toast('Løjpen skal gå nedad');
    }
    return false;
  }
  draft.pts.push(newPoint);
  return true;
}

// Slår højderne i byggeværktøjet til eller fra og husker valget.
const toggleToolHeightMap = () => {
  heightMapInTool = !heightMapInTool;
  try {
    localStorage.setItem('snetoppen-kortv', heightMapInTool ? '1' : '0');
  } catch {}
  refreshTool();
};

// Viser eller skjuler farveskala, højder og tegning i byggeværktøjet. Knappen ses kun på små skærme.
const showToolDetails = (show) => {
  byId('tool').classList.toggle('aaben', show);
  byId('tD').setAttribute('aria-expanded', show);
  byId('tD').textContent = show ? 'Skjul' : 'Detaljer';
};

byId('tD').onclick = () => showToolDetails(!byId('tool').classList.contains('aaben'));

byId('tS').onclick = (e) => {
  if (e.target.closest('[data-t=kort]')) {
    toggleToolHeightMap();
  }
};

byId('tB').onclick = (e) => {
  const a = e.target.dataset.t;
  const t = tool;
  if (!a || !t) {
    return;
  }
  if (a === 'no') {
    return endTool();
  }
  if (a === 'vis') {
    cameraView.x = t.sted[0];
    cameraView.z = t.sted[1] + (innerWidth < 900 ? 10 : 4);
    cameraView.dist = Math.min(cameraView.dist, 95);
    return;
  }
  if (a === 'ret') {
    return fixUphill();
  }
  if (a === 'top') {
    return moveLiftToHighest();
  }
  if (a === 'tb') {
    const P = [t.a, t.b];
    endTool();
    startTool('vej', 'baand');
    tool.pts = P.map((p) => snapToPath(p));
    refreshTool();
    return beep(620);
  }
  if (a === 'r1' || a === 'r0') {
    return suggestRoute(a === 'r1');
  }
  if (a === 'kbro' || a === 'ktunnel' || a === 'kingen') {
    t.kryds = a === 'kingen' ? '' : a.slice(1);
    refreshTool();
    return beep(620);
  }
  if (a === 'kobl') {
    t.pts.push(...t.fors.pts);
    t.sel = null;
    refreshTool();
    return beep(620);
  }
  if (a === 'hel') {
    t.hel = !t.hel;
    return refreshTool();
  }
  if (a === 'del') {
    t.pts.splice(t.sel, 1);
    t.sel = null;
    return refreshTool();
  }
  if (a === 'ind') {
    t.rot = false;
    t.ind = true;
    return refreshTool();
  }
  if (a === 'gen') {
    return removeFlatPad(t.gl);
  }
  if (a === 'stm' || a === 'stp') {
    t.sr = clamp(t.sr + (a === 'stp' ? 2 : -2), 5, 21);
    return refreshTool();
  }
  if (a === 'rot') {
    t.rot = true;
    t.r += Math.PI / 4;
    return refreshTool();
  }
  if (a === 'back') {
    if (t.rutN) {
      t.pts.length = t.rutN;
      t.rutN = 0;
    } else {
      t.pts.pop();
    }
    if (t.pts.length < 2) {
      t.sm = null;
    }
    return refreshTool();
  }
  if (!t.ok) {
    return;
  }
  if (t.autoK && t.fors) {
    t.pts = [...t.pts, ...t.fors.pts];
    t.sm = samplePiste(t.pts);
  }
  pay('Byggeri', t.cost);
  if (t.jord) {
    addFlatPad(t.jord.f);
    if (t.t === 'flad') {
      beep(520);
      refreshNetwork();
      saveGame();
      toast('Grunden er plan. Nu kan du bygge her', '', [
        'Byg her',
        () => {
          const p = [...t.at];
          endTool();
          buildTab = 'hus';
          openSheet('bld');
          pendingBuildSpot = p;
        },
      ]);
      endTool();
      return;
    }
  }
  if (t.edit) {
    const o = t.edit;
    if (t.k === 'lift') {
      const a = t.a;
      const b = t.b;
      endTool();
      rebuildLift(o, { a, b });
    } else if (t.k === 'piste') {
      for (const g of guests) {
        if (g.piste === o) {
          g.piste = null;
          g.st = 'idle';
          g.t = 0;
        }
      }
      Object.assign(o, samplePiste(t.pts), { pts: t.pts });
      setBounds(o);
      endTool();
      refreshPiste(o);
    } else if (t.k === 'vej') {
      for (const g of guests) {
        if (g.trk === o) {
          g.st = 'idle';
          g.t = 0;
        }
      }
      const L0 = o.len;
      Object.assign(o, samplePiste(t.pts), { pts: t.pts.map((q) => [...q]), kryds: t.kryds || '' });
      setBounds(o);
      if (Math.abs(L0 - o.len) > 1) {
        o.rec = 0;
      }
      drawnStreetsKey = '';
      endTool();
      refreshNetwork();
      if (o.t === 'lang') {
        planDay();
      }
    } else {
      for (const g of guests) {
        if (g.b === o) {
          g.x = t.at[0];
          g.z = t.at[1];
        }
      }
      Object.assign(o, { x: t.at[0], z: t.at[1], r: t.r });
      buildBuildingMesh(o);
      endTool();
      refreshNetwork();
    }
    beep(520);
    {
      const n = o.kind === 'vej' ? countCrookedHouses(o) : 0;
      if (n) {
        toast(`Ændringen er gemt. ${n} ${n > 1 ? 'huse' : 'hus'} står skævt`, '', [
          'Ret ind',
          () => alignHousesToRoad(o),
        ]);
      } else {
        toast('Ændringen er gemt');
      }
    }
    saveGame();
    return openSheet('obj', o);
  }
  let o;
  if (t.k === 'b') {
    o = addBuilding({ t: t.t, x: t.at[0], z: t.at[1], r: t.r });
  } else if (t.k === 'lift') {
    o = addLift({ type: t.t, a: t.a, b: t.b });
  } else if (t.k === 'vej') {
    o = addPath({ t: t.t, pts: t.pts, kryds: t.kryds });
  } else {
    o = addPiste({ pts: t.pts, t: t.t, mtb: isSummerNow() });
  }
  if (t.t === 'redning' || t.t === 'hospital') {
    state.staff.red += 2;
  }
  refreshNetwork();
  planDay();
  beep(520);
  const k = t.k;
  const ty = t.t;
  endTool();
  if (k === 'lift') {
    toast(
      o.name + '-liften er klar. Tegn en ' + (isSummerNow() ? 'cykelrute' : 'løjpe') + ' fra toppen',
      '',
      [isSummerNow() ? 'Tegn rute' : 'Tegn løjpe', () => startTool('piste')],
    );
  } else if (k === 'piste') {
    toast(
      `${o.name} er åben: ` +
        (o.t ? 'kælkebakke' : DIFFICULTY_NAMES[o.diff].toLowerCase() + (o.mtb ? ' cykelrute' : ' løjpe')) +
        (o.from ? `, der deler sig fra ${o.from.p.name}` : '') +
        (o.join ? `, der løber over i ${o.join.p.name}` : ''),
    );
  } else if (k === 'vej') {
    const n = ty === 'lang' ? 0 : countCrookedHouses(o);
    startTool('vej', ty);
    if (n) {
      toast(`${n} ${n > 1 ? 'huse' : 'hus'} ved stien står skævt`, '', [
        'Ret ind',
        () => alignHousesToRoad(o),
      ]);
    }
  } else if (['snemand', 'traeer', 'baal', 'byhus'].includes(ty) && canAfford(BUILDING_TYPES[ty].c)) {
    startTool('b', ty);
  }
  saveGame();
};
