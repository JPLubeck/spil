/*
  Siden Mit hold, hvor man bygger og træner sine egne spillere. Her læses en spilcontroller også.
*/

// Mit hold
let selectedPlayer = 9;
let openedFromHub = false;

// Åbner siden Mit hold.
function openSquad(fh, go) {
  openedFromHub = fh === true;
  byId('squad').classList.toggle('look', openedFromHub);
  byId('mod').hidden = true;
  byId('hub').hidden = true;
  byId('legend').hidden = true;
  for (const i of ['hud', 'pens', 'live', 'box', 'touch', 'radar', 'pc0', 'pc1', 'menu']) {
    byId(i).hidden = true;
  }
  showTip('');
  byId('msgT').textContent = byId('msgS').textContent = '';
  penalty = null;
  isPaused = false;
  if (!match.demo) {
    createMatch({ demo: true, len: 300 });
  }
  byId('squad').hidden = false;
  chooseKits();
  recolorStadium();
  showTeamEditor(0);
  showFormationChoice();
  drawSquadList();
  drawPlayerEditor();
  byId('squad').scrollTop = 0;
  if (go) {
    byId('sqE').scrollIntoView();
  }
}

byId('toSquad').onclick = () => openSquad();

byId('sqDone').onclick = () => {
  if (openedFromHub) {
    byId('squad').hidden = true;
    showPreview(null);
    showHub();
  } else {
    showMenu();
  }
};

function showFormationChoice() {
  byId('sqF').innerHTML = choiceRow('sq-', 'f', 'Opstilling', TACTIC_CHOICES[0][2], state.tac.f);
  byId('sqF').onchange = (e) => {
    state.tac.f = e.target.value;
    saveState();
    drawSquadList();
    drawPlayerEditor(true);
  };
}

function drawSquadList() {
  byId('sqL').innerHTML = '';
  state.sq.forEach((p, i) => {
    if (p.tmp) {
      return;
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'pl-' + i;
    b.setAttribute('aria-pressed', i === selectedPlayer);
    for (const [c, t] of [
      ['no', p.no],
      ['nm', p.n],
      ['ps', positionOfSlot(i)],
      ['ov', strengthInSlot(p, i)],
    ]) {
      const s = document.createElement('span');
      s.className = c;
      s.textContent = t;
      b.append(s);
    }
    b.onclick = () => {
      selectedPlayer = i;
      drawSquadList();
      drawPlayerEditor();
    };
    byId('sqL').append(b);
  });
}

const colorSwatches = (id, arr, v, la) =>
  `<fieldset><legend>${la}</legend><div class="sw">` +
  arr
    .map(
      (c, i) =>
        `<label style="background:${c}"><input type="radio" name="${id}"` +
        ` id="${id + i}" value="${i}"${i === v ? ' checked' : ''} aria-label="${la} ${i + 1}">` +
        '</label>',
    )
    .join('') +
  '</div></fieldset>';

function drawSkills() {
  const p = state.sq[selectedPlayer];
  const free = p.cap - p.a.reduce((a, b) => a + b, 0);
  byId('free').textContent = p.own ? `${free} frie point` : `${p.age} år, kan blive ${p.pot}`;
  byId('tpN').textContent = `${state.tp} træningspoint`;
  p.a.forEach((v, k) => {
    byId('sk' + k).value = v;
    byId('sk' + k).disabled = !p.own;
    byId('sv' + k).textContent = v;
    byId('tb' + k).disabled = state.tp < 1 || v >= 99;
  });
}

// Felterne til at ændre én spiller.
function drawPlayerEditor(keepScroll) {
  const player = state.sq[selectedPlayer] || state.sq[(selectedPlayer = 0)];
  const element = byId('sqE');
  const scrollBefore = byId('squad').scrollTop;
  element.innerHTML =
    '<div class="two"><label>Navn<input type="text" id="pn" maxlength="12">' +
    '</label><label>Nummer<input type="number"' +
    ' id="pno" min="1" max="99" inputmode="numeric"></label></div>\n <div' +
    ' class="two"><label>Plads på holdet<select id="pp">' +
    state.sq
      .map(
        (_, i) =>
          `<option value="${i}">${positionOfSlot(i)}` +
          ((i && i < 11) || i > 10
            ? ' ' +
              (i > 10
                ? i - 10
                : state.sq.slice(1, i + 1).filter((_, j) => positionOfSlot(j + 1) === positionOfSlot(i))
                    .length)
            : '') +
          '</option>',
      )
      .join('') +
    '</select></label><label>Spillertype<select id="pt">' +
    `<option value="">Egen blanding</option>${Object.keys(PLAYER_TYPES)
      .map((t) => `<option>${t}</option>`)
      .join('')}</select></label>` +
    '</div>\n <div class="pts"><b id="free"></b><b id="tpN"></b></div>\n ' +
    SKILL_NAMES.map(
      (s, k) =>
        `<div class="sk"><label for="sk${k}">${s}</label>` +
        `<input type="range" id="sk${k}" min="15" max="99"><output` +
        ` id="sv${k}"></output><button id="tb${k}"` +
        ` aria-label="Træn ${s}">Træn +3</button></div>`,
    ).join('') +
    '\n <p class="note">' +
    (player.own
      ? 'Flyt point mellem evnerne med skyderne.'
      : 'Købte spillere og talenter kan kun blive bedre med træning.') +
    ' Træning koster 1 træningspoint og gør spilleren bedre for altid. Du får træningspoint, hver gang du spiller.</p>\n <div' +
    ` class="two">${colorSwatches('sn', SKIN_COLORS, player.skin, 'Hudfarve')}${colorSwatches('hc', HAIR_COLORS, player.hc, 'Hårfarve')}</div>${colorSwatches('bo', BOOT_COLORS, player.boot, 'Støvler')}
 <div` +
    ' class="two"><label>Frisure<select id="ph">' +
    HAIR_STYLES.map((h, i) => `<option value="${i}">${h}</option>`).join('') +
    '</select></label><label>Højde<select id="pq">' +
    '<option value="0.92">Lav</option><option value="1">Mellem</option>' +
    '<option value="1.08">Høj</option></select></label></div>\n <p' +
    ' class="note" id="gls"></p>';
  byId('pt').disabled = !player.own;
  byId('pn').value = player.n;
  byId('pno').value = player.no;
  byId('pp').value = selectedPlayer;
  byId('pt').value =
    Object.keys(PLAYER_TYPES).includes(player.ty) &&
    PLAYER_TYPES[player.ty].every((v, k) => v === player.a[k])
      ? player.ty
      : '';
  byId('ph').value = player.hs;
  byId('pq').value = player.h < 0.97 ? '0.92' : player.h > 1.03 ? '1.08' : '1';
  byId('gls').textContent = `Mål i karrieren: ${player.g || 0}`;
  const savedLook = () => {
    saveState();
    delayPreview(() => showPreview(selectedPlayer));
  };
  byId('pn').oninput = (v) => {
    player.n = v.target.value.trim() || 'Spiller';
    drawSquadList();
    savedLook();
  };
  byId('pno').oninput = (v) => {
    const n = parseInt(v.target.value);
    if (n > 0 && n < 100) {
      player.no = n;
      drawSquadList();
      savedLook();
    }
  };
  byId('pp').onchange = (v) => {
    const j = +v.target.value;
    [state.sq[selectedPlayer], state.sq[j]] = [state.sq[j], state.sq[selectedPlayer]];
    selectedPlayer = j;
    saveState();
    drawSquadList();
    drawPlayerEditor(true);
  };
  byId('pt').onchange = (v) => {
    const t = v.target.value;
    if (!t) {
      return;
    }
    player.ty = t;
    let left = player.cap - 330;
    player.a = [...PLAYER_TYPES[t]];
    const w = [...PLAYER_TYPES[t]].map((x, k) => [x, k]).sort((a, b) => b[0] - a[0]);
    for (let g = 0; left > 0 && g < 400; g++) {
      const k = w[g % 4][1];
      if (player.a[k] < 99) {
        player.a[k]++;
        left--;
      }
    }
    saveState();
    drawSkills();
    drawSquadList();
    showPreview(selectedPlayer);
  };
  byId('ph').onchange = (v) => {
    player.hs = +v.target.value;
    savedLook();
  };
  byId('pq').onchange = (v) => {
    player.h = +v.target.value;
    savedLook();
  };
  for (const [n, f] of [
    ['sn', 'skin'],
    ['hc', 'hc'],
    ['bo', 'boot'],
  ]) {
    for (const r of document.getElementsByName(n)) {
      r.onchange = () => {
        player[f] = +r.value;
        savedLook();
      };
    }
  }
  SKILL_NAMES.forEach((_, k) => {
    byId('sk' + k).oninput = (v) => {
      const o = player.a.reduce((a, b, i) => (i === k ? a : a + b), 0);
      player.a[k] = Math.min(+v.target.value, player.cap - o);
      saveState();
      drawSkills();
      drawSquadList();
      byId('pt').value = '';
    };
    byId('tb' + k).onclick = () => {
      if (state.tp < 1 || player.a[k] >= 99) {
        return;
      }
      const d = Math.min(3, 99 - player.a[k]);
      player.a[k] += d;
      player.cap += d;
      state.tp--;
      saveState();
      drawSkills();
      drawSquadList();
      playTone(520, 0.18, 0.12, 'triangle', 880);
    };
  });
  drawSkills();
  showPreview(selectedPlayer);
  if (keepScroll) {
    byId('squad').scrollTop = scrollBefore;
  }
}

// Controller (hvis browseren giver lov)
let lastPadButtons = [];

// Læser en spilcontroller, hvis der er en.
function readGamepad() {
  let gamepad = null;
  try {
    gamepad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((p) => p && p.connected);
  } catch (e) {
    return;
  }
  if (!gamepad || !isPlaying() || penalty || !match || !match.hum[0]) {
    return;
  }
  const buttons = gamepad.buttons.map((x) => x.pressed);
  const wasPressed = (i) => buttons[i] && !lastPadButtons[i];
  const wasReleased = (i) => !buttons[i] && lastPadButtons[i];
  const input = inputs[0];
  const x = gamepad.axes[0] || 0;
  const y = gamepad.axes[1] || 0;
  if (distance(x, y) > 0.2 || (joystick && joystick.id === 'pad')) {
    joystick = distance(x, y) > 0.2 ? { id: 'pad', dx: x, dy: y } : null;
  }
  touchRun = !!buttons[7];
  if (wasPressed(0)) {
    input.pass = true;
  }
  if (wasPressed(3)) {
    input.thr = true;
  }
  if (wasPressed(2)) {
    input.lob = true;
  }
  if (wasPressed(4)) {
    input.skill = true;
  }
  if (wasPressed(1)) {
    input.hold = buttons[5] ? 'curl' : 'shot';
  }
  if (wasReleased(1) && input.hold) {
    input.shot = input.hold;
    input.hold = '';
  }
  lastPadButtons = buttons;
}
