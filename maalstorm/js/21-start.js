/*
  Starter spillet. Denne fil skal indlæses til sidst.
*/

// Start
byId('reset').onclick = () => {
  if (byId('reset').dataset.y) {
    state.sq = startingSquad();
    repairState();
    state.tp = 5;
    state.rec = [0, 0, 0];
    selectedPlayer = 9;
    saveState();
    drawSquadList();
    drawPlayerEditor();
    byId('reset').dataset.y = '';
    byId('reset').textContent = 'Nulstil alle spillere';
  } else {
    byId('reset').dataset.y = 1;
    byId('reset').textContent = 'Tryk igen for at slette holdet og starte forfra';
  }
};

const has3d = initScene3d();

if (!has3d) {
  byId('no3d').hidden = false;
}

onCloudLoaded = () => {
  repairKeys();
  showTeamEditor(1);
  updateSoundButton();
  if (!byId('menu').hidden) {
    showMenu();
  } else if (!byId('squad').hidden) {
    openSquad(openedFromHub);
  } else if (!byId('hub').hidden) {
    showHub();
  }
};

chooseKits();

showTeamEditor(1);

showMenu();

document.fonts &&
  document.fonts.ready.then(() => {
    if (has3d) {
      recolorStadium();
      if (match.demo) {
        createTeamModels();
      }
    }
  });

connectCloud();

let lastFrameTime = performance.now();
let frameRemainder = 0;

// Kører for hvert billede: regner kampen 60 gange i sekundet og tegner bagefter.
function gameFrame(now) {
  readGamepad();
  const rawDt = (now - lastFrameTime) / 1000;
  const dt = Math.min(0.1, rawDt);
  lastFrameTime = now;
  if (online) {
    onlineMatch.frame(dt);
  }
  if (!isPaused && !(online && online.g)) {
    if (penalty) {
      if (penalty.dr) {
        stepDrill(Math.min(dt, 0.05));
      }
      if (penalty && penalty.ph !== 'end') {
        stepPenalty(Math.min(dt, 0.05));
      }
    } else if (!(!byId('hub').hidden || (match.demo && (reducedMotion || !byId('squad').hidden)))) {
      frameRemainder += dt * matchSpeed;
      while (frameRemainder > 1 / 60) {
        if (!match.demo) {
          readInputs();
        }
        if (match.drill) {
          if (match.drill.rest > 0) {
            const i = inputs[0];
            i.pass = i.smart = i.thr = i.lob = false;
            i.shot = '';
          }
          if (!(match.drill.cd > 0) && !match.drill.end) {
            stepMatch(1 / 60);
          }
          stepDrill(1 / 60);
        } else {
          stepMatch(1 / 60);
        }
        frameRemainder -= 1 / 60;
      }
    }
  }
  if (has3d && byId('hub').hidden) {
    renderScene(dt);
    lowerQualityIfSlow(rawDt);
  }
  if (isPitchVisible()) {
    drawHud();
  }
  drawDrillHud();
  requestAnimationFrame(gameFrame);
}

requestAnimationFrame(gameFrame);
