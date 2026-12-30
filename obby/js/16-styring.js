/*
  Tastatur, mus og fingre.
*/

// Op, ned, venstre, højre og hop for hver af de fire spillere
const DEFAULT_KEYS = [
  ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space'],
  ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'],
  ['KeyI', 'KeyK', 'KeyJ', 'KeyL', 'KeyO'],
  ['Numpad8', 'Numpad5', 'Numpad4', 'Numpad6', 'Numpad0'],
];

const KEY_ACTIONS = ['Op', 'Ned', 'Venstre', 'Højre', 'Hop'];

// De taster, spillerne selv har valgt.
const playerKeys = (() => {
  const v = store.get('keys', null);
  return Array.isArray(v) &&
    v.length === 4 &&
    v.every((r) => Array.isArray(r) && r.length === 5 && r.every((k) => typeof k === 'string'))
    ? v
    : DEFAULT_KEYS.map((r) => [...r]);
})();

const savedKeyLabels = store.get('klab', {});

// Navnet på en tast på dansk.
const keyLabel = (c) =>
  ({
    Space: 'Mellemrum',
    ArrowUp: 'Pil op',
    ArrowDown: 'Pil ned',
    ArrowLeft: 'Pil venstre',
    ArrowRight: 'Pil højre',
    Enter: 'Enter',
    NumpadEnter: 'Tal Enter',
    ShiftLeft: 'Venstre Shift',
    ShiftRight: 'Højre Shift',
    ControlLeft: 'Venstre Ctrl',
    ControlRight: 'Højre Ctrl',
    AltLeft: 'Alt',
    AltRight: 'Alt Gr',
    Tab: 'Tab',
    Backspace: 'Slet',
    CapsLock: 'Caps Lock',
  })[c] || (/^Numpad\d$/.test(c) ? 'Tal ' + c.slice(6) : savedKeyLabels[c] || c.replace(/^(Key|Digit)/, ''));

// Gør tekst sikker at vise på siden.
const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

const keyDescription = (n) => {
  const k = playerKeys[n];
  return `${[0, 2, 1, 3].map((i) => keyLabel(k[i])).join(', ')} og ${keyLabel(k[4])}`;
};
let isTouch = matchMedia('(pointer:coarse)').matches;

// Forklaringen af styringen på forsiden.
const updateHelpText = () => {
  document.querySelectorAll('.kb').forEach((b) => (b.hidden = isTouch));
  const same = playerKeys.slice(0, 2).flat().join() === DEFAULT_KEYS.slice(0, 2).flat().join();
  byId('help').innerHTML = isTouch
    ? 'Styr med venstre tommel, hop med knappen til højre. Træk på himlen for at kigge rundt.'
    : (same
        ? '<b>W A S D</b> eller <b>piletaster</b> for at løbe, <b>mellemrum</b> for at hoppe.'
        : `Løb med <b>${[0, 2, 1, 3].map((i) => escapeHtml(keyLabel(playerKeys[0][i]))).join('</b> <b>')}</b>, og hop med <b>${escapeHtml(keyLabel(playerKeys[0][4]))}</b>.`) +
      ' Træk med musen for at kigge rundt.';
};

updateHelpText();

const pressJump = () => {
  player.buf = 0.14;
  pressedKeys.J = 1;
};

addEventListener('keydown', (e) => {
  const k = e.code;
  if (
    mode === 'play' &&
    (/^(Arrow|Space|Tab)/.test(k) || playerKeys[0].includes(k) || playerKeys[1].includes(k))
  ) {
    e.preventDefault();
  }
  if (e.repeat) {
    return;
  }
  if (k === 'Escape' || (k === 'KeyP' && !playerKeys.flat().includes(k))) {
    if (mode === 'play' || mode === 'co') {
      showScreen('pause');
    } else if (mode === 'pause') {
      showScreen('play');
    } else if (mode === 'shop') {
      closeShop();
    } else if (mode === 'levels') {
      showScreen(previousScreen);
    } else if (mode === 'worlds' || mode === 'builds') {
      showScreen('menu');
    } else if (mode === 'edit') {
      byId('eback').onclick();
    } else if (mode === 'coop') {
      byId('cox').onclick();
    } else if (mode === 'keys') {
      closeKeys();
    }
    return;
  }
  if (mode !== 'play') {
    return;
  }
  pressedKeys[k] = 1;
  if (k === playerKeys[0][4] || k === playerKeys[1][4]) {
    pressJump();
  }
});

addEventListener('keyup', (e) => {
  pressedKeys[e.code] = 0;
  if (e.code === playerKeys[0][4] || e.code === playerKeys[1][4]) {
    pressedKeys.J = 0;
  }
});

addEventListener('blur', () => {
  for (const k in pressedKeys) {
    pressedKeys[k] = 0;
  }
  if (multiplayer) {
    multiplayer.keys = {};
  }
  if (
    (mode === 'play' && runTime > 1) ||
    (mode === 'co' && multiplayer.pl.length === 1 && !multiplayer.rem.size)
  ) {
    showScreen('pause');
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (mode === 'play' || mode === 'co')) {
    showScreen('pause');
  }
});

const canvas = byId('c');
const activePointers = {};

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' && !isTouch) {
    isTouch = true;
    updateHelpText();
    if (mode === 'play') {
      byId('touch').hidden = false;
    }
  }
  if (mode !== 'play') {
    return;
  }
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {}
  const st = e.pointerType === 'touch' && e.clientX < innerWidth * 0.45;
  activePointers[e.pointerId] = { x: e.clientX, y: e.clientY, st };
  if (st) {
    const s = byId('stick').style;
    s.left = e.clientX - 60 + 'px';
    s.top = e.clientY - 60 + 'px';
    s.bottom = 'auto';
  }
});

canvas.addEventListener('pointermove', (e) => {
  const p = activePointers[e.pointerId];
  if (!p) {
    return;
  }
  const dx = e.clientX - p.x;
  const dy = e.clientY - p.y;
  if (p.st) {
    const l = Math.hypot(dx, dy);
    const k = l > 46 ? 46 / l : 1;
    touchStick.x = (dx * k) / 46;
    touchStick.y = (-dy * k) / 46;
    byId('stick').firstChild.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  } else {
    cameraYaw -= dx * 0.006;
    cameraPitch = Math.max(0.08, Math.min(1.15, cameraPitch + dy * 0.004));
    manualCamera = 2.5;
    p.x = e.clientX;
    p.y = e.clientY;
  }
});

const endPointer = (e) => {
  const p = activePointers[e.pointerId];
  delete activePointers[e.pointerId];
  if (p?.st) {
    touchStick.x = touchStick.y = 0;
    byId('stick').firstChild.style.transform = '';
    byId('stick').removeAttribute('style');
  }
};

canvas.addEventListener('pointerup', endPointer);

canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

byId('jump').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  pressJump();
});

for (const v of ['pointerup', 'pointercancel', 'pointerleave']) {
  byId('jump').addEventListener(v, () => (pressedKeys.J = 0));
}

// Samler taster og finger til én styring.
function readInput() {
  const pressed = pressedKeys;
  const [a, b] = playerKeys;
  const q = (i) => (pressed[a[i]] || pressed[b[i]] ? 1 : 0);
  return {
    x: Math.max(-1, Math.min(1, q(3) - q(2) + touchStick.x)),
    y: Math.max(-1, Math.min(1, q(0) - q(1) + touchStick.y)),
    jump: pressed.J,
    yaw: cameraYaw,
  };
}
