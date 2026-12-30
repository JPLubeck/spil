/*
  Styring med taster, mus og finger.
*/

// Målstorm: styring, menuer og holdside
const pressedKeys = new Set();
let touchEnabled = matchMedia('(pointer:coarse)').matches;
let joystick = null;
let touchRun = false;

// Alt, hvad der kan styres med en tast.
const CONTROLS = [
  ['u', 'Op'],
  ['d', 'Ned'],
  ['l', 'Venstre'],
  ['r', 'Højre'],
  ['pass', 'Aflever / skift spiller'],
  ['shot', 'Skyd / tackling'],
  ['run', 'Løb hurtigt'],
  ['thr', 'Stikning'],
  ['lob', 'Høj bold'],
  ['skill', 'Finte'],
  ['curl', 'Skruet skud'],
];

const keyMap = (a) => Object.fromEntries(a.map(([k, c, t]) => [k, { c, t }]));

// Standardtaster for én spiller og for to på samme tastatur.
const defaultKeys = () => ({
  solo: keyMap([
    ['u', 'ArrowUp', 'Pil op'],
    ['d', 'ArrowDown', 'Pil ned'],
    ['l', 'ArrowLeft', 'Pil venstre'],
    ['r', 'ArrowRight', 'Pil højre'],
    ['pass', 'KeyF', 'F'],
    ['shot', 'Space', 'Mellemrum'],
    ['run', 'ShiftLeft', 'Shift'],
    ['thr', 'KeyD', 'D'],
    ['lob', 'KeyS', 'S'],
    ['skill', 'KeyA', 'A'],
    ['curl', 'KeyE', 'E'],
  ]),
  p1: keyMap([
    ['u', 'KeyW', 'W'],
    ['d', 'KeyS', 'S'],
    ['l', 'KeyA', 'A'],
    ['r', 'KeyD', 'D'],
    ['pass', 'KeyF', 'F'],
    ['shot', 'KeyG', 'G'],
    ['run', 'KeyH', 'H'],
    ['thr', 'KeyR', 'R'],
    ['lob', 'KeyT', 'T'],
    ['skill', 'KeyY', 'Y'],
    ['curl', 'KeyV', 'V'],
  ]),
  p2: keyMap([
    ['u', 'ArrowUp', 'Pil op'],
    ['d', 'ArrowDown', 'Pil ned'],
    ['l', 'ArrowLeft', 'Pil venstre'],
    ['r', 'ArrowRight', 'Pil højre'],
    ['pass', 'Comma', ','],
    ['shot', 'Period', '.'],
    ['run', 'Slash', '-'],
    ['thr', 'KeyN', 'N'],
    ['lob', 'KeyM', 'M'],
    ['skill', 'KeyL', 'L'],
    ['curl', 'KeyK', 'K'],
  ]),
});

// Fylder manglende taster ud, uden at to handlinger får den samme.
const repairKeys = () => {
  const d = defaultKeys();
  state.keys = state.keys || d;
  for (const g in d) {
    state.keys[g] = { ...d[g], ...(state.keys[g] || {}) };
  } // Nye handlinger må ikke dele tast med en, der allerede er valgt
  const free = 'DSAEFWQRCXZV';
  for (const g in d) {
    const k = state.keys[g];
    for (const a of ['thr', 'lob', 'skill', 'curl']) {
      if (Object.keys(k).some((o) => o !== a && k[o].c === k[a].c)) {
        const c = [...free].find((c) => !Object.values(state.keys.solo).some((v) => v.c === 'Key' + c));
        if (c && g === 'solo') {
          k[a] = { c: 'Key' + c, t: c };
        }
      }
    }
  }
};

repairKeys();

const isDown = (g, a) => (pressedKeys.has(state.keys[g][a].c) ? 1 : 0);
const penaltyKeySets = () => (penalty && penalty.two && !online ? ['p1', 'p2'] : ['solo']);

function penaltyKey(...c) {
  if (!penalty) {
    return 0;
  }
  const a = c[0] === 'ArrowRight' ? 'r' : c[0] === 'ArrowLeft' ? 'l' : c[0] === 'ArrowUp' ? 'u' : 'd';
  return penaltyKeySets().some((g) => isDown(g, a)) ? 1 : 0;
}

const isPitchVisible = () => byId('menu').hidden && byId('squad').hidden && byId('hub').hidden;
const isPlaying = () => isPitchVisible() && !isPaused;
let keyBeingChosen = null;

addEventListener(
  'keydown',
  (e) => {
    if (keyBeingChosen) {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape') {
        saveKey(keyBeingChosen, e);
      }
      keyBeingChosen = null;
      showKeyChooser();
      return;
    }
    if (!isPitchVisible() || e.target.matches('input[type=text]')) {
      return;
    }
    if (e.code === 'Escape') {
      if (!e.repeat) {
        togglePause();
      }
      return;
    }
    if (!isPlaying()) {
      return;
    }
    const sets = penalty
      ? penaltyKeySets()
      : match.hum[1] && !online
        ? ['p1', 'p2']
        : match.hum[0]
          ? ['solo']
          : [];
    let hit = null;
    sets.forEach((g, i) => {
      for (const [a] of CONTROLS) {
        if (state.keys[g][a].c === e.code) {
          hit = [i, a];
        }
      }
    });
    if (!hit && !penalty && match.easy && (!match.hum[1] || online) && e.code === 'Space') {
      hit = [0, 'shot'];
    }
    if (match && match.phase === 'rep' && !e.repeat && (hit || e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      onlineMatch.skip();
      return;
    }
    if (!hit) {
      return;
    }
    e.preventDefault();
    if (e.repeat) {
      return;
    }
    pressedKeys.add(e.code);
    if (penalty) {
      if (hit[1] === 'shot' && penalty.ph === 'aim') {
        shootPenalty();
      } else if ('udlr'.includes(hit[1]) && penalty.ph !== 'aim') {
        setTimeout(() => {
          if (penalty) {
            divePenalty(
              (penaltyKey('ArrowRight') - penaltyKey('ArrowLeft')) * 0.62,
              penaltyKey('ArrowUp') ? 0.75 : 0.3,
            );
          }
        }, 45);
      }
      return;
    }
    const I = inputs[hit[0]];
    const a = hit[1];
    if (match.easy && (a === 'pass' || a === 'shot')) {
      I.smart = true;
      return;
    }
    if (['pass', 'thr', 'lob', 'skill'].includes(a)) {
      I[a] = true;
    }
    if (a === 'shot' || a === 'curl') {
      I.hold = a;
    }
  },
  true,
);

addEventListener('keyup', (e) => {
  pressedKeys.delete(e.code);
  if (penalty || !match) {
    return;
  }
  (match.hum[1] && !online ? ['p1', 'p2'] : ['solo']).forEach((g, t) => {
    const i = inputs[t];
    if (i.hold && state.keys[g][i.hold].c === e.code) {
      i.shot = i.hold;
      i.hold = '';
    }
  });
});

function clearInputs() {
  pressedKeys.clear();
  joystick = null;
  touchRun = false;
  for (const i of inputs) {
    Object.assign(i, {
      x: 0,
      y: 0,
      run: false,
      hold: '',
      pass: false,
      shot: '',
      thr: false,
      lob: false,
      skill: false,
      smart: false,
      ch: 0,
      m: null,
    });
  }
  byId('knob').style.transform = '';
}

addEventListener('blur', () => {
  clearInputs();
  if (!online && isPlaying() && match && match.phase !== 'end') {
    togglePause();
  }
});

// Samler taster, finger og mus til retning og løb.
function readInputs() {
  (match.hum[1] && !online ? ['p1', 'p2'] : ['solo']).forEach((keySetName, t) => {
    inputs[t].x = isDown(keySetName, 'r') - isDown(keySetName, 'l');
    inputs[t].y = isDown(keySetName, 'd') - isDown(keySetName, 'u');
    inputs[t].run = !!isDown(keySetName, 'run') || (!t && touchRun);
  });
  if (joystick) {
    inputs[0].x = joystick.dx;
    inputs[0].y = joystick.dy;
  }
  const useMouse = state.ctl === '1' && match.hum[0] && (!match.hum[1] || online) && mouseState;
  const controlled =
    useMouse && (match.ball.own && match.ball.own.t === myTeam() ? match.ball.own : match.act[myTeam()]);
  inputs[0].m = null;
  if (controlled) {
    const keySetName = pitchPointAt(mouseState.x, mouseState.y);
    if (keySetName) {
      inputs[0].m = keySetName;
      const x = keySetName.x - controlled.x;
      const y = keySetName.y - controlled.y;
      const d = distance(x, y);
      if (d > 28 && !inputs[0].x && !inputs[0].y) {
        inputs[0].x = x / d;
        inputs[0].y = y / d;
      }
      if (mouseState.r) {
        inputs[0].run = true;
      }
    }
  }
}

let mouseState = null;

gameCanvas.addEventListener('pointerdown', (e) => {
  if (
    e.pointerType === 'mouse' &&
    !penalty &&
    match &&
    isPlaying() &&
    match.phase !== 'rep' &&
    state.ctl === '1' &&
    match.hum[0]
  ) {
    startAudio();
    mouseState = { x: e.clientX, y: e.clientY, r: e.button === 2 || (mouseState && mouseState.r) };
    if (e.button === 0) {
      inputs[0].smart = true;
    }
    return;
  }
  if (!byId('squad').hidden) {
    previewDragX = e.clientX;
    return;
  }
  if (!isPlaying()) {
    return;
  }
  startAudio();
  if (match && match.phase === 'rep') {
    onlineMatch.skip();
    return;
  }
  if (e.pointerType === 'touch' && !touchEnabled) {
    touchEnabled = true;
    updateTouchButtons();
  }
  if (penalty) {
    const [u, v] = penaltyAimAt(e);
    if (penalty.ph === 'aim' && isMyShot()) {
      penalty.au = clamp(u, -1.15, 1.15);
      penalty.av = clamp(v, 0.03, 1.15);
      penalty.down = e.pointerId;
    } else {
      divePenalty(u, v);
    }
    return;
  }
  if (match.hum[0] && e.pointerType === 'touch' && e.clientX < viewWidth * 0.6 && !joystick) {
    joystick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    const s = byId('stick').style;
    s.left = clamp(e.clientX - 60, 0, viewWidth - 120) + 'px';
    s.top = clamp(e.clientY - 60, 0, viewHeight - 120) + 'px';
    s.bottom = 'auto';
  }
});

let previewDragX = null;

addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    mouseState = { x: e.clientX, y: e.clientY, r: !!(e.buttons & 2) };
  }
  if (previewDragX != null) {
    previewSpin += (e.clientX - previewDragX) * 0.012;
    previewDragX = e.clientX;
  }
  if (
    penalty &&
    penalty.ph === 'aim' &&
    isMyShot() &&
    isPlaying() &&
    (e.pointerType === 'mouse' || penalty.down === e.pointerId)
  ) {
    const [u, v] = penaltyAimAt(e);
    penalty.au = clamp(u, -1.15, 1.15);
    penalty.av = clamp(v, 0.03, 1.15);
  }
  if (joystick && joystick.id === e.pointerId) {
    let x = (e.clientX - joystick.x) / 48;
    let y = (e.clientY - joystick.y) / 48;
    const m = Math.max(1, distance(x, y));
    joystick.dx = x / m;
    joystick.dy = y / m;
    byId('knob').style.transform = `translate(${joystick.dx * 36}px,${joystick.dy * 36}px)`;
  }
});

const handlePointerUp = (e) => {
  if (mouseState && e.pointerType === 'mouse') {
    mouseState.r = !!(e.buttons & 2);
  }
  previewDragX = null;
  if (penalty && penalty.down === e.pointerId) {
    penalty.down = null;
    if (e.type === 'pointerup' && isPlaying()) {
      shootPenalty();
    }
  }
  if (joystick && joystick.id === e.pointerId) {
    joystick = null;
    byId('knob').style.transform = '';
  }
};

addEventListener('pointerup', handlePointerUp);

addEventListener('pointercancel', handlePointerUp);

// Forbinder en knap på skærmen med en handling.
const bindTouchButton = (id, a, z) => {
  const b = byId(id);
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    a();
  });
  for (const t of ['pointerup', 'pointercancel']) {
    b.addEventListener(t, z);
  }
};

for (const [b, a] of [
  ['bPass', 'pass'],
  ['bThr', 'thr'],
  ['bLob', 'lob'],
  ['bSk', 'skill'],
]) {
  bindTouchButton(
    b,
    () => (inputs[0][match.easy && a === 'pass' ? 'smart' : a] = true),
    () => {},
  );
}

bindTouchButton(
  'bShoot',
  () => (match.easy ? (inputs[0].smart = true) : (inputs[0].hold = 'shot')),
  () => {
    if (inputs[0].hold) {
      inputs[0].hold = '';
      inputs[0].shot = 'shot';
    }
  },
);

bindTouchButton(
  'bRun',
  () => (touchRun = !touchRun),
  () => {
    byId('bRun').setAttribute('aria-pressed', touchRun);
  },
);

addEventListener('contextmenu', (e) => {
  if (isPitchVisible()) {
    e.preventDefault();
  }
});

// Viser kun fingerknapperne, når der er brug for dem.
const updateTouchButtons = () => {
  byId('touch').hidden = !(
    touchEnabled &&
    match &&
    match.hum[0] &&
    (!match.hum[1] || online) &&
    !penalty &&
    isPitchVisible()
  );
  byId('touch').classList.toggle('one', !!(match && match.easy));
  byId('bShoot').textContent = match && match.easy ? 'Spil' : 'Skyd';
};
