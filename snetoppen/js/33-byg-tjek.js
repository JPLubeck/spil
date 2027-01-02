/*
  Tjekker, om noget må bygges, og hvad det koster
  Opdaterer model, tekst og knapper i byggeværktøjet
  tool: err er fejlen, hint hjælpen, cost prisen, sm den udregnede linje, fors et forslag til at koble på
*/

// Tjekker, om det må bygges her, hvad det koster, og hvilken hjælp der skal vises.
function checkBuild() {
  const draft = tool;
  draft.err = '';
  draft.ok = false;
  draft.cost = 0;
  if (draft.k === 'b') {
    const buildingInfo = BUILDING_TYPES[draft.t];
    const [x, z] = draft.at;
    draft.cost = draft.edit
      ? distanceBetween(x, z, draft.edit.x, draft.edit.z) < 1.5
        ? 0
        : Math.round((buildingInfo.c * 0.1) / 100) * 100
      : buildingInfo.c;
    draft.txt = draft.edit ? 'Flyt ' + buildingInfo.n.toLowerCase() : buildingInfo.n;
    let lowest = 1e9;
    let highest = -1e9;
    for (let a = 0; a < 6.2; a += 0.8) {
      const h = heightAt(x + Math.cos(a) * buildingInfo.r * 0.75, z + Math.sin(a) * buildingInfo.r * 0.75);
      lowest = Math.min(lowest, h);
      highest = Math.max(highest, h);
    }
    const hopScale = buildingInfo.hop;
    const hopHits = (f, e) => {
      for (let s = -28; s < 51; s += 4) {
        if (
          f(
            x + Math.sin(draft.r) * s * hopScale,
            z + Math.cos(draft.r) * s * hopScale,
            s < 0 ? 2 * hopScale : 6 * hopScale,
          )
        ) {
          return true;
        }
      }
    };
    if (hopScale) {
      const a = heightAt(x, z);
      const e = heightAt(x + Math.sin(draft.r) * 36 * hopScale, z + Math.cos(draft.r) * 36 * hopScale);
      const slope = (a - e) / (36 * hopScale);
      if (
        !isInBuildArea(draft.at) ||
        !isInBuildArea([x + Math.sin(draft.r) * 50 * hopScale, z + Math.cos(draft.r) * 50 * hopScale])
      ) {
        draft.err = 'Uden for området, eller ikke låst op endnu';
      } else if (slope < 0.1) {
        draft.err = 'Her er for fladt. Stil den på en skråning';
      } else if (slope > 0.72) {
        draft.err = 'Her er for stejlt';
      } else if (isJumpRampBuried(x, z, draft.r, hopScale)) {
        draft.err = 'Rampen går ind i bjerget. Prøv længere nede';
      } else if (hopHits((a, b, q) => hitsBuilding(a, b, q))) {
        draft.err = 'En bygning står i vejen';
      } else if (hopHits((a, b, q) => hitsPiste(a, b, q))) {
        draft.err = 'En løjpe går i vejen';
      } else if (hopHits((a, b, q) => isInsideTrack(a, b, streets(), q))) {
        draft.err = 'En vej går i vejen';
      } else if (
        state.lifts.some(
          (l) => isOnJump(x, z, draft.r, hopScale, ...l.a, 5) || isOnJump(x, z, draft.r, hopScale, ...l.b, 5),
        )
      ) {
        draft.err = 'En lift står i vejen';
      }
    } else if (draft.t === 'flad') {
      draft.sr = draft.sr || 9;
      const levelPlan = planEarthwork(x, z, draft.sr);
      draft.jord = levelPlan;
      draft.gl = flatPadAt(x, z);
      draft.cost = levelPlan.c;
      draft.txt = `Jævn grunden, ${draft.sr * 20} m bred`;
      draft.err = !isInBuildArea(draft.at)
        ? 'Uden for området, eller ikke låst op endnu'
        : levelPlan.D < 0.6
          ? draft.gl
            ? 'Her er allerede plant, så her kan du bygge'
            : 'Her er fladt nok til at bygge'
          : levelPlan.err;
      if (!draft.err) {
        draft.hint = `${formatNumber(levelPlan.D * 10)} m forskel bliver jævnet ud. Tryk et andet sted for at flytte den`;
      }
    } else if (!isInBuildArea(draft.at)) {
      draft.err = 'Uden for området, eller ikke låst op endnu';
    } else if (
      Math.abs(z - 100) < 5 + buildingInfo.r * 0.75 ||
      distanceBetween(x, z, -7, 94) < buildingInfo.r + 3
    ) {
      draft.err = 'Her går landevejen';
    } else if (draft.t === 'parkering' && (Math.abs(z - 100) > 46 || heightAt(x, z) > 5)) {
      draft.err = 'P-pladsen skal ligge tæt på landevejen';
    } else if (draft.t === 'parkering' && highest - lowest > 1.9) {
      draft.err = 'Her er for skråt til en p-plads';
    } else if (draft.t === 'garage' && highest - lowest >= MAX_GARAGE_SLOPE) {
      draft.err = 'Her er for skråt til en garage';
    } else if (state.tog && z > 160 - buildingInfo.r * 0.8) {
      draft.err = 'Her kører skitoget';
    } else if (draft.t === 'sø' && highest - lowest > 2.3) {
      draft.err = 'Søen skal ligge på et fladere sted';
    } else if (draft.t === 'hospital' && heightAt(x, z) > 8) {
      draft.err = 'Hospitalet skal ligge nede i dalen';
    } else if (isInsideTrack(x, z, streets(), buildingInfo.r * 0.62)) {
      draft.err = 'Her går en vej';
    } else if (hitsBuilding(x, z, buildingInfo.r * 0.85)) {
      draft.err = 'Der står allerede noget her';
    } else if (hitsPiste(x, z, buildingInfo.r * 0.7)) {
      draft.err = 'Her går en løjpe';
    } else if (
      state.lifts.some(
        (l) =>
          distanceBetween(x, z, ...l.a) < buildingInfo.r + 4 ||
          distanceBetween(x, z, ...l.b) < buildingInfo.r + 4,
      )
    ) {
      draft.err = 'For tæt på en lift';
    } else if (highest - lowest > (buildingInfo.r > 3 ? 4.3 : 5)) {
      draft.err = 'Her er for stejlt';
    }
    if (draft.t !== 'flad') {
      draft.jord = null;
      if (
        [
          'Her er for stejlt',
          'Søen skal ligge på et fladere sted',
          'Her er for skråt til en p-plads',
          'Her er for skråt til en garage',
        ].includes(draft.err) &&
        !hopScale
      ) {
        const levelPlan = planEarthwork(x, z, buildingInfo.r + 1);
        if (levelPlan.err) {
          draft.err = levelPlan.err;
        } else {
          draft.jord = levelPlan;
          draft.cost += levelPlan.c;
          draft.err = '';
          draft.hint = `Her er stejlt, så grunden bliver gjort plan først. Det koster ${formatKr(levelPlan.c)} ekstra`;
        }
      }
    }
  } else if (draft.k === 'lift') {
    const liftInfo = LIFT_TYPES[draft.t];
    draft.txt = liftInfo.name;
    if (!draft.a) {
      draft.hint = 'Tryk der, hvor liften skal starte (nederst)';
    } else if (!draft.b) {
      draft.hint = 'Tryk der, hvor liften skal ende (øverst)';
    } else {
      const liftLength = distanceBetween(...draft.a, ...draft.b);
      const climb = heightAt(...draft.b) - heightAt(...draft.a);
      const e = draft.edit;
      draft.cost = e
        ? Math.round(
            (LIFT_TYPES[draft.t].base * 0.1 + Math.max(0, liftLength - e.len) * LIFT_TYPES[draft.t].per) /
              500,
          ) * 500
        : liftCost(draft.t, liftLength);
      draft.hint = `${formatNumber(liftLength * 10)} m lang, ${formatNumber(climb * 10)} m op. Træk i punkterne for at flytte dem`;
      if (liftLength > liftInfo.max) {
        draft.err = `For lang. ${liftInfo.name} kan højst være ${liftInfo.max * 10} m`;
      } else if (liftLength < (liftInfo.k === 'mat' ? 12 : 22)) {
        draft.err = 'For kort';
      } else if (climb < (liftInfo.k === 'mat' ? 0.8 : 3)) {
        draft.err = 'Toppen skal ligge højere end starten';
      } else if (!isInBuildArea(draft.a) || !isInBuildArea(draft.b)) {
        draft.err = 'Uden for området, eller ikke låst op endnu';
      } else if ([draft.a, draft.b].some((p) => hitsBuilding(p[0], p[1], 3))) {
        draft.err = 'En bygning står i vejen';
      } else if (
        [draft.a, draft.b].some((p) =>
          state.lifts.some(
            (l) =>
              l !== e &&
              (distanceBetween(...p, ...l.a) <
                (liftInfo.g === 'xl' || LIFT_TYPES[l.type].g === 'xl' ? 14 : 9) ||
                distanceBetween(...p, ...l.b) <
                  (liftInfo.g === 'xl' || LIFT_TYPES[l.type].g === 'xl' ? 14 : 9)),
          ),
        )
      ) {
        draft.err = 'For tæt på en anden lift';
      } else if (
        isInsideTrack(
          draft.a[0],
          draft.a[1],
          e
            ? state.pistes.filter((p) => distanceBetween(pisteEnd(p).x, pisteEnd(p).z, ...e.a) > 13)
            : state.pistes,
        )
      ) {
        draft.err = 'Starten ligger oven i en løjpe';
      }
    }
  } else if (draft.k === 'vej') {
    const pathInfo = PATH_TYPES[draft.t];
    draft.txt = pathInfo.name;
    if (draft.pts.length < 2) {
      draft.hint =
        draft.t === 'vandre'
          ? draft.pts.length
            ? 'Træk stien op til noget, der er værd at se, eller slut ved starten for at lave en rundtur'
            : 'Tryk der, hvor stien skal starte, gerne nær byen'
          : draft.t === 'lang'
            ? draft.pts.length
              ? 'Træk sporet rundt, og slut ved starten for at lave en ring'
              : 'Tryk der, hvor sporet skal starte, gerne nær byen'
            : draft.pts.length
              ? draft.t === 'baand'
                ? 'Tryk der, hvor båndet skal ende. Tryk flere gange for at lave sving'
                : 'Tryk eller træk videre, hvor vejen skal gå'
              : draft.t === 'baand'
                ? 'Tryk der, hvor båndet skal starte, gerne ved en lift'
                : 'Tryk der, hvor vejen skal starte';
    } else {
      draft.cost = pathCost(draft.sm);
      draft.hint = `${formatNumber(draft.sm.len * 10)} m. Træk i den røde prik for at fortsætte`;
      const s = draft.sm.s;
      if (draft.edit) {
        draft.cost = Math.max(0, Math.round(((draft.sm.len - samplePiste(draft.edit.pts).len) * pathInfo.per + Math.max(0, crossingsCost(draft.sm) - crossingsCost(draft.edit))) / 100) * 100);
        draft.txt = 'Ret ' + pathInfo.name.toLowerCase();
        draft.hint = draft.hel
          ? 'Træk i en prik for at flytte det hele'
          : 'Træk i prikkerne. Tryk på stien for at få en ny prik';
      }
      draft.hint = pathJoinHint(draft) || draft.hint;
      if (draft.sm.over.length) {
        draft.hint = `${crossingsText(draft.sm)} bygges med. ${draft.hint}`;
      }
      draft.err = pathErrors(draft.sm, draft.t).find((e) => !draft.før?.includes(e)) || '';
    }
  } else {
    const sledType = draft.t === 'kaelk' ? 'kaelk' : '';
    draft.txt = draft.edit
      ? 'Ret ' + draft.edit.name
      : sledType
        ? 'Ny kælkebakke'
        : isSummerNow()
          ? 'Ny mountainbike-rute'
          : 'Ny løjpe';
    if (!state.lifts.length) {
      draft.err = 'Byg en lift først';
    } else if (!draft.pts.length) {
      draft.hint = sledType
        ? 'Tryk på toppen af en lift (de blå punkter)'
        : 'Tryk på toppen af en lift (de blå punkter) eller midt på en løjpe, du vil dele';
    } else if (draft.pts.length < 2) {
      draft.hint = draft.fk
        ? 'Træk i den røde prik, ' +
          `eller tryk der, hvor den skal hen. Tryk et andet sted på ${draft.fk.name} for at flytte starten`
        : targetLift(draft) && !sledType
          ? 'Træk ned ad bjerget, tryk på en lift forneden, eller lad spillet finde vejen:'
          : 'Tryk eller træk ned ad bjerget. Slut ved en lift, i en anden løjpe eller i dalen';
    } else {
      const s = draft.sm;
      draft.cost = draft.edit
        ? Math.max(2000, Math.round((Math.max(0, s.len - draft.edit.len) * 160) / 500) * 500)
        : pisteCost(s);
      const e = draft.pts[draft.pts.length - 1];
      const nearLift = liftAtPoint(...e);
      const nearPiste = !nearLift && findJoin(e[0], e[1], heightAt(...e), null, 1.5, sledType);
      const endsWell = nearLift || nearPiste || heightAt(...e) < 3.5;
      draft.txt = `<i class="dot d${s.diff}"></i>${sledType ? 'Kælkebakke' : DIFFICULTY_NAMES[s.diff] + (isSummerNow() ? ' rute' : ' løjpe')}, ${formatNumber(s.len * 10)} m`;
      if (draft.edit) {
        draft.hint = 'Træk i prikkerne. Tryk på løjpen for at få en ny prik';
      } else {
        draft.hint = nearPiste
          ? `Løber sammen med ${nearPiste.p.name}. Tegn videre, hvis den skal længere`
          : 'Til ' + DIFFICULTY_AUDIENCE[s.diff] + '. Sving på tværs for at gøre den lettere';
      }
      if (s.s.some((q, i) => i % 2 === 0 && hitsBuilding(q.x, q.z, (draft.w || PISTE_WIDTH) / 2 - 0.5))) {
        draft.err = 'En bygning står i vejen';
      } else if (
        !state.lifts.some((l) => distanceBetween(...draft.pts[0], ...l.b) < 14) &&
        !findJoin(...draft.pts[0], heightAt(...draft.pts[0]), null, 0.5, sledType)
      ) {
        draft.err = sledType
          ? 'Kælkebakken skal starte ved toppen af en lift'
          : 'Løjpen skal starte ved en lifts top eller på en anden løjpe';
      } else if (sledType && s.diff > 2) {
        draft.err = 'For stejl til at kælke. Sving mere på tværs';
      } else if (draft.pts.some((p, i) => i && heightAt(...p) > heightAt(...draft.pts[i - 1]) + 2.5)) {
        draft.err = ((o) =>
          `Det lilla stykke går opad (${formatNumber(o.u * 10)} m). ` +
          'Træk den ene lilla prik op ad bjerget eller den anden ned')(
          findUphillParts(draft.pts).sort((a, b) => b.u - a.u)[0],
        );
      } else if (!endsWell) {
        draft.err = 'Før den til en lift, en anden løjpe eller dalen';
      }
    }
  }
  draft.fors = null;
  draft.autoK = false;
  if (
    draft.k === 'piste' &&
    draft.pts.length > 1 &&
    draft.sm &&
    (!draft.err || draft.err.startsWith('Før den til')) &&
    draft.sm.len > 10
  ) {
    const f = findConnection(
      draft.pts[draft.pts.length - 1],
      draft.w || PISTE_WIDTH,
      draft.t === 'kaelk' ? 'kaelk' : '',
      draft.edit,
    );
    if (f) {
      draft.fors = f;
      const joinedPoints = [...draft.pts, ...f.pts];
      if (draft.err) {
        draft.err = '';
        draft.autoK = true;
        const s = samplePiste(joinedPoints);
        draft.cost = draft.edit
          ? Math.max(2000, Math.round((Math.max(0, s.len - draft.edit.len) * 160) / 500) * 500)
          : pisteCost(s);
        draft.hint = `Kobles selv til ${f.n}, når du trykker ${draft.edit ? 'Gem' : 'Byg'}. Det er det grønne stykke`;
      } else {
        draft.hint = `Tæt på ${f.n}. Det grønne stykke viser, hvordan den kan kobles på`;
      }
    }
  }
  draft.ready =
    draft.k === 'b' ||
    (draft.k === 'lift' && draft.b) ||
    ((draft.k === 'piste' || draft.k === 'vej') && draft.pts.length > 1);
  if (!draft.err && draft.ready && !canAfford(draft.cost)) {
    draft.err = 'Du mangler ' + formatKr(draft.cost - state.money);
  }
  draft.ok = draft.ready && !draft.err;
}

// Skifter kun indholdet på siden, når det er et andet end sidst.
const setHtmlIfChanged = (id, h) => {
  const e = byId(id);
  if (e._h !== h) {
    e._h = h;
    e.innerHTML = h;
  }
};

// Er der allerede bedt om en opdatering ved næste billede.
let refreshQueued = false;

// Opdaterer byggeriet højst én gang pr. billede, så det ikke hakker.
const refreshSoon = () => {
  if (window.STOP) {
    return refreshTool();
  }
  if (!refreshQueued) {
    refreshQueued = true;
    requestAnimationFrame(() => {
      refreshQueued = false;
      refreshTool();
    });
  }
};

// Opdaterer model, prikker, tekst og knapper for det, man er ved at bygge.
function refreshTool() {
  const draft = tool;
  if (!draft) {
    return;
  }
  if (draft.k === 'piste' || draft.k === 'vej') {
    if (draft.k === 'vej') {
      snapPathToPlatform(draft);
    }
    if (draft.pts.length > 1) {
      draft.sm = samplePiste(draft.pts);
      draft.sm.w = draft.k === 'vej' ? PATH_TYPES[draft.t].w : draft.w || PISTE_WIDTH;
      if (draft.t === 'kaelk') {
        draft.sm.ci = 4;
      }
      if (draft.k === 'vej') {
        draft.sm.t = draft.t;
        setBounds(draft.sm);
        draft.sm.kryds = draft.kryds;
        // Broer på veje, der er bygget før, ligger fast
        const index = state.paths.indexOf(draft.edit);
        findCrossings(draft.sm, draft.edit, index < 0 ? state.paths : state.paths.slice(0, index));
      }
    }
  }
  if (draft.k === 'b' && !draft.rot && BUILDING_TYPES[draft.t].hop) {
    draft.r = downhillDirection(...draft.at);
  } else if (draft.k === 'b' && !draft.rot && (!draft.edit || draft.flyt || draft.ind)) {
    alignGhostToRoad(draft);
  }
  if (draft.k === 'b') {
    draft.kanRet =
      (draft.rot && !!nearestRoadFacing(...draft.at, draft.t, 6.5)) ||
      (draft.edit && !draft.flyt && !draft.ind && !!nearestRoadFacing(...draft.at, draft.t, 6.5));
  }
  checkBuild();
  draft.dyr = animalWarning(draft);
  draft.sted = findErrorSpot(draft);
  if (draft.k === 'b' && BUILDING_TYPES[draft.t].hop) {
    removeFromScene(ghost);
    ghost = skiJumpMesh(...draft.at, draft.r, BUILDING_TYPES[draft.t].hop, ghostMat);
    scene.add(ghost);
    ghostMat.color.set(draft.err && !draft.err.startsWith('Du') ? 0xff6a6a : 0xffffff);
  } else if (draft.k === 'b') {
    ghost.position.set(
      draft.at[0],
      draft.jord && !draft.err ? draft.jord.f.y : heightAt(...draft.at),
      draft.at[1],
    );
    if (draft.t === 'flad') {
      ghost.scale.set(draft.sr / 9, 1, draft.sr / 9);
    }
    ghost.rotation.y = draft.r;
    ghostMat.color.set(draft.err && !draft.err.startsWith('Du') ? 0xff6a6a : 0xffffff);
  } else {
    clearGhost();
    if (draft.k === 'lift') {
      if (draft.a) {
        placeMarker(addMarker(0xd3222c), draft.a);
      }
      if (draft.b) {
        placeMarker(addMarker(0xd3222c), draft.b);
        const b = new ModelBuilder();
        const n = Math.max(3, (distanceBetween(...draft.a, ...draft.b) / 7) | 0);
        for (let i = 0; i < n; i++) {
          const f = (u) => {
            const x = lerp(draft.a[0], draft.b[0], u);
            const z = lerp(draft.a[1], draft.b[1], u);
            return vector3(x, heightAt(x, z) + LIFT_TYPES[draft.t].th * 0.8, z);
          };
          b.beam(
            f(i / n),
            f((i + 1) / n),
            LIFT_TYPES[draft.t].g === 'xl' ? 0.4 : 0.22,
            draft.err ? 0xff5555 : 0xd3222c,
          );
        }
        ghost = new three.Mesh(b.geo(), ghostMat);
        ghostMat.color.set(0xffffff);
        scene.add(ghost);
      }
    } else if (draft.k === 'vej') {
      if (draft.pts.length > 1) {
        ghost = pathMesh(draft.sm, [], true);
        scene.add(ghost);
      }
      if (draft.edit) {
        draft.pts.forEach((p, i) => {
          if (!(draft.loop && i === draft.pts.length - 1)) {
            placeMarker(addMarker(draft.hel ? 0x1c6fd0 : i === draft.sel ? 0xf0a61d : 0xd3222c), p);
          }
        });
      } else if (draft.pts.length) {
        placeMarker(addMarker(0xd3222c), draft.pts[draft.pts.length - 1]);
      }
    } else {
      if (!draft.pts.length) {
        state.lifts.forEach((l) => placeMarker(addMarker(0x1c6fd0), l.b, 3));
      } else {
        if (draft.sm && draft.pts.length > 1) {
          ghost = pisteMesh(draft.sm, 0.35, true);
          scene.add(ghost);
        }
        clearTrees();
        state.lifts.forEach((l) => placeMarker(addMarker(0x1f8f4d), l.a, 3));
        if (draft.edit) {
          draft.pts.forEach((p, i) => {
            const m = addMarker(i === draft.sel ? 0xf0a61d : 0xd3222c);
            placeMarker(m, p);
          });
        } else {
          placeMarker(addMarker(0xd3222c), draft.pts[draft.pts.length - 1]);
        }
      }
    }
  }
  if (heightMapInTool && draft.k === 'lift') {
    for (const [p, f] of [
      [draft.a, '#1f8f4d'],
      [draft.b, '#d3222c'],
    ]) {
      if (p) {
        const s = makeTextSign(heightText(heightAt(...p)), f);
        placeMarker(s, p, 1.5);
        scene.add(s);
        marks.push(s);
      }
    }
  }
  if (heightMapInTool && draft.k !== 'lift' && draft.k !== 'b' && draft.pts?.length) {
    const p = draft.pts[draft.edit && draft.sel != null ? draft.sel : draft.pts.length - 1];
    const s = makeTextSign(heightText(heightAt(...p)));
    placeMarker(s, p, 1.5);
    scene.add(s);
    marks.push(s);
  }
  if (draft.fors && ghost) {
    const e = draft.pts[draft.pts.length - 1];
    const b = draft.pts[draft.pts.length - 2];
    const q = samplePiste([b, e, ...draft.fors.pts]);
    const s = q.s;
    const halfWidth = (draft.w || PISTE_WIDTH) / 2 - 0.6;
    const p = [];
    const indices = [];
    let n = 0;
    for (let i = 0; i < s.length; i++) {
      if (
        distanceBetween(s[i].x, s[i].z, ...e) > distanceBetween(...b, ...e) * 0.9 &&
        s[i].d < distanceBetween(...b, ...e)
      ) {
        continue;
      }
      const c = s[i];
      for (const o of [-1, -0.33, 0.33, 1]) {
        const x = c.x - c.tz * o * halfWidth;
        const z = c.z + c.tx * o * halfWidth;
        p.push(x, heightAt(x, z) + 0.6, z);
      }
      if (n) {
        const k = (n - 1) * 4;
        for (let j = 0; j < 3; j++) {
          indices.push(k + j, k + j + 4, k + j + 1, k + j + 1, k + j + 4, k + j + 5);
        }
      }
      n++;
    }
    const m = new three.BufferGeometry();
    m.setAttribute('position', new three.Float32BufferAttribute(p, 3));
    m.setIndex(indices);
    const M = new three.Mesh(m, connectMat);
    M.renderOrder = 6;
    ghost.add(M);
    placeMarker(addMarker(0x23a55a), draft.fors.pts[draft.fors.pts.length - 1]);
  }
  if (draft.op && ghost) {
    const a = draft.pts[draft.op.i - 1];
    const b = draft.pts[draft.op.i];
    const s = draft.sm.s;
    const nearestSample = (p) =>
      s.reduce(
        (m, q, i) => (distanceBetween(q.x, q.z, ...p) < distanceBetween(s[m].x, s[m].z, ...p) ? i : m),
        0,
      );
    const firstSample = nearestSample(a);
    const lastSample = Math.max(firstSample + 1, nearestSample(b));
    const halfWidth = (draft.w || PISTE_WIDTH) / 2;
    const p = [];
    const indices = [];
    for (let i = firstSample; i <= lastSample; i++) {
      const q = s[i];
      for (const e of [-1, -0.33, 0.33, 1]) {
        const x = q.x - q.tz * e * halfWidth;
        const z = q.z + q.tx * e * halfWidth;
        p.push(x, heightAt(x, z) + 0.7, z);
      }
      if (i < lastSample) {
        const k = (i - firstSample) * 4;
        for (let j = 0; j < 3; j++) {
          indices.push(k + j, k + j + 4, k + j + 1, k + j + 1, k + j + 4, k + j + 5);
        }
      }
    }
    const m = new three.BufferGeometry();
    m.setAttribute('position', new three.Float32BufferAttribute(p, 3));
    m.setIndex(indices);
    const M = new three.Mesh(m, uphillMat);
    M.renderOrder = 7;
    ghost.add(M);
    placeMarker(addMarker(0x9b30d9), a);
    placeMarker(addMarker(0x9b30d9), b);
    for (const u of [0.33, 0.66]) {
      const q = s[Math.round(lerp(firstSample, lastSample, u))];
      placeMarker(addMarker('op'), [q.x, q.z], 2.5);
    }
  } else if (draft.sted) {
    placeMarker(addMarker('!'), draft.sted, 3);
  }
  setHtmlIfChanged('tT', draft.txt + (draft.cost && draft.ready ? ' · ' + formatKr(draft.cost) : ''));
  setHtmlIfChanged(
    'tS',
    (draft.k === 'piste' && draft.sm && draft.pts.length > 1 ? gradeScale(draft.sm.steep) : '') +
      toolHeightHtml(draft),
  );
  byId('tE').textContent =
    draft.err ||
    draft.dyr ||
    draft.hint ||
    (draft.k === 'b'
      ? draft.vej && !draft.rot && (!draft.edit || draft.flyt || draft.ind)
        ? 'Rettet ind efter vejen. Tryk et andet sted for at flytte den'
        : canFaceRoad(draft.t)
          ? 'Tryk for at flytte den. Tæt på en vej retter den sig selv ind'
          : 'Tryk på bjerget for at flytte den'
      : '');
  byId('tE').className = draft.err ? 'low' : '';
  byId('tD').hidden = draft.k === 'b';
  // Forslagene samles i .tr, så de kan stå på én række på telefonen
  byId('tB').innerHTML =
    '<div class="tr">' +
    (draft.t === 'flad' && draft.gl
      ? '<div class="tf"><button data-t="gen">Fjern pladsen, og få bjerget tilbage</button></div>'
      : '') +
    (draft.k === 'lift' &&
    draft.b &&
    !draft.edit &&
    LIFT_TYPES[draft.t].k === 'mat' &&
    draft.err &&
    Math.abs(heightAt(...draft.b) - heightAt(...draft.a)) < 6
      ? '<div class="tf"><button data-t="tb">Byg som transportbånd</button></div>'
      : '') +
    (draft.k === 'lift' && draft.b
      ? '<div class="tf"><button data-t="top">Flyt til højeste sted i nærheden</button></div>'
      : '') +
    (draft.fors && !draft.autoK
      ? `<div class="tf"><button data-t="kobl">Kobl til ${draft.fors.n}</button></div>`
      : '') +
    (draft.k === 'piste' &&
    !draft.edit &&
    draft.t !== 'kaelk' &&
    draft.pts.length &&
    (draft.pts.length === 1 || draft.rutN || draft.err.startsWith('Før den til')) &&
    targetLift(draft)
      ? `<div class="tf"><button data-t="r1">Let vej til ${targetLift(draft).name}</button>` +
        '<button data-t="r0">Hurtig vej</button></div>'
      : '') +
    (draft.k === 'vej' && draft.pts.length > 1 && draft.sm?.meets
      ? `<div class="tf kryds"><button data-t="kbro" ${pressedAttribute(draft.kryds, 'bro')}>Bro</button>` +
        `<button data-t="ktunnel" ${pressedAttribute(draft.kryds, 'tunnel')}>Tunnel</button>` +
        `<button data-t="kingen" ${pressedAttribute(draft.kryds, '')}>Ingen af dem</button></div>`
      : '') +
    (draft.sted
      ? `<div class="tf"><button data-t="vis">Vis stedet</button>${draft.op ? '<button data-t="ret">Ret det for mig</button>' : ''}</div>`
      : '') +
    '</div>' +
    ('<button data-t="no">Fortryd</button>' +
      (draft.t === 'flad'
        ? `<button data-t="stm" aria-label="Mindre" ${draft.sr > 5 ? '' : 'disabled'}>Mindre</button>` +
          `<button data-t="stp" aria-label="Større" ${draft.sr < 21 ? '' : 'disabled'}>Større</button>`
        : draft.k === 'b'
          ? '<button data-t="rot">Drej</button>' +
            (draft.kanRet ? '<button data-t="ind">Ret ind efter vej</button>' : '')
          : '') +
      (draft.edit && draft.k === 'vej'
        ? `<button data-t="hel" ${pressedAttribute(!!draft.hel, true)}>Flyt hele</button>` +
          '<button data-t="del" ' +
          (draft.sel != null &&
          draft.pts.length > (draft.loop ? 4 : 2) &&
          !(draft.loop && (draft.sel === 0 || draft.sel === draft.pts.length - 1))
            ? ''
            : 'disabled') +
          '>Slet prik</button>'
        : draft.edit && draft.k === 'piste'
          ? `<button data-t="del" ${draft.sel > 0 && draft.sel < draft.pts.length - 1 ? '' : 'disabled'}>Slet prik</button>`
          : (draft.k === 'piste' || draft.k === 'vej') && draft.pts.length > 1
            ? '<button data-t="back">Et skridt tilbage</button>'
            : '') +
      `<button class="go" data-t="ok" ${draft.ok ? '' : 'disabled'}>${draft.edit ? 'Gem' : 'Byg'}</button>`);
}
