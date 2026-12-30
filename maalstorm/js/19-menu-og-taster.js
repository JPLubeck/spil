/*
  Menuen, trøjerne, lydknappen og valg af taster.
*/

// Menu
const TACTIC_CHOICES = [
  ['f', 'Opstilling', Object.keys(FORMATIONS).map((f) => [f, f.replace(/-/g, '\u2011')])],
  [
    's',
    'Stil',
    [
      ['-1', 'Forsvar'],
      ['0', 'Balance'],
      ['1', 'Angreb'],
    ],
  ],
  [
    'p',
    'Pres',
    [
      ['0', 'Vent'],
      ['1', 'Pres højt'],
    ],
  ],
];

// En række knapper, hvor man vælger én.
const choiceRow = (id, n, ti, o, v) =>
  `<fieldset><legend>${ti}</legend><div class="seg">` +
  o
    .map(
      ([a, t]) =>
        `<label><input type="radio" name="${id + n}" id="${id + n + a}" value="${a}"${a === v ? ' checked' : ''}>${t}</label>`,
    )
    .join('') +
  '</div></fieldset>';

const bindTacticChoices = (el, id) => {
  el.onchange = (e) => {
    const n = e.target.name;
    if (n === id + 'v') {
      matchSpeed = +e.target.value;
    } else if (n.startsWith(id)) {
      state.tac[n.slice(id.length)] = e.target.value;
      saveState();
    }
  };
};

// Trænerens knapper under kampen.
function showCoachPanel() {
  byId('live').innerHTML =
    TACTIC_CHOICES.map(([n, t, o]) => choiceRow('lv-', n, t, o, state.tac[n])).join('') +
    choiceRow(
      'lv-',
      'v',
      'Fart',
      [
        ['1', '1x'],
        ['2', '2x'],
        ['4', '4x'],
      ],
      '1',
    ) +
    ('<fieldset><legend>Råb til holdet</legend><div class="seg">' +
      [
        ['kom', 'Kom så!'],
        ['ro', 'Ro på'],
        ['pres', 'Pres dem!'],
        ['ned', 'Fald tilbage'],
      ]
        .map(([k, t]) => `<button data-sh="${k}">${t}</button>`)
        .join('') +
      '</div></fieldset><fieldset><legend>Kamera</legend><div class="seg">' +
      '<button data-cam="0">TV</button><button data-cam="1">Taktisk</button>' +
      '<button id="lvSub">Udskift</button></div></fieldset>');
  bindTacticChoices(byId('live'), 'lv-');
  byId('live').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) {
      return;
    }
    if (b.dataset.cam) {
      tacticalCamera = b.dataset.cam === '1';
    } else if (b.id === 'lvSub') {
      showSubstitution();
    } else if (b.dataset.sh && !match.sh) {
      match.sh = { k: b.dataset.sh, t: 35 };
      showTip(
        {
          kom: 'Spillerne løber hurtigere i et stykke tid.',
          ro: 'Spillerne afleverer mere præcist i et stykke tid.',
          pres: 'Holdet presser højt i et stykke tid.',
          ned: 'Holdet trækker sig tilbage i et stykke tid.',
        }[b.dataset.sh],
      );
      setTimeout(() => showTip(''), 3500);
    }
  };
}

const safeColor = (h) => (/^#[0-9a-f]{6}$/i.test(h) ? h : '#888888');

// Tegner en trøje.
function shirtSvg(k) {
  const q =
    k.p == 1
      ? [14, 30, 46].map((x) => `<rect x="${x + 2}" width="7" height="70"/>`).join('')
      : k.p == 2
        ? '<rect x="37" width="40" height="70"/>'
        : k.p == 3
          ? '<rect y="28" width="74" height="16"/>'
          : '';
  const o = 'M24 4 4 14l6 17 9-4v41h36V27l9 4 6-17L50 4q-13 9-26 0z';
  return (
    `<defs><clipPath id="k${k.i}"><path d="${o}"/>` +
    `</clipPath></defs><g clip-path="url(#k${k.i})">` +
    `<rect width="74" height="70" fill="${safeColor(k.a)}"/><g fill="${safeColor(k.b)}">${q}</g>` +
    `</g><path d="${o}" fill="none" stroke="#10281b" stroke-width="2.5" stroke-linejoin="round"/>`
  );
}

let previewTimer = 0;

const delayPreview = (f) => {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(f, 120);
};

// Navn, farver og mønster for et hold.
function showTeamEditor(team) {
  const element = byId('t' + team);
  const settings = state.t[team];
  element.innerHTML =
    '<svg viewBox="0 0 74 72" aria-hidden="true"></svg><div>' +
    `<input type="text" id="nm${team}" maxlength="18"` +
    ` aria-label="Holdnavn"><div class="row"><input type="color" id="ca${team}"` +
    ` aria-label="Trøjefarve"><input type="color" id="cb${team}"` +
    ` aria-label="Anden farve"><button id="pt${team}"></button>${team ? '<button id="rnd">Skift hold</button>' : ''}</div>` +
    '</div>';
  const drawShirt = () => {
    element.firstChild.innerHTML = shirtSvg({ ...settings, i: team });
    byId('pt' + team).textContent = SHIRT_PATTERNS[settings.p];
  };
  const handleChange = () => {
    drawShirt();
    saveState();
    delayPreview(() => {
      chooseKits();
      recolorStadium();
      if (team) {
        createTeamModels();
      } else {
        showPreview(selectedPlayer);
      }
    });
  };
  byId('nm' + team).value = settings.name;
  byId('ca' + team).value = safeColor(settings.a);
  byId('cb' + team).value = safeColor(settings.b);
  byId('nm' + team).oninput = (v) => {
    settings.name = v.target.value.trim() || 'Hold ' + (team + 1);
    handleChange();
  };
  byId('ca' + team).oninput = (v) => {
    settings.a = v.target.value;
    handleChange();
  };
  byId('cb' + team).oninput = (v) => {
    settings.b = v.target.value;
    handleChange();
  };
  byId('pt' + team).onclick = () => {
    settings.p = (settings.p + 1) % 4;
    handleChange();
  };
  if (team) {
    byId('rnd').onclick = () => {
      const i = RIVALS.findIndex((r) => r[0] === settings.name);
      const r = RIVALS[(i + 1) % RIVALS.length];
      state.t[1] = { name: r[0], a: r[1], b: r[2], p: r[3] };
      showTeamEditor(1);
      saveState();
      chooseKits();
      recolorStadium();
      createTeamModels();
    };
  }
  drawShirt();
}

// Viser de rigtige valg i menuen.
function syncMenu() {
  const mode = state.mode;
  const isCoach = mode === 'coach';
  for (const n of ['mode', 'pl', 'lv', 'len', 'feel', 'help', 'ctl', 'wx']) {
    for (const r of document.getElementsByName(n)) {
      r.checked = r.value === state[n];
    }
  }
  byId('hint').textContent =
    {
      karriere: 'Bliv manager: Køb og lej dit eget hold, læg taktikken, og ryk op gennem ligaerne.',
      kamp: 'Styr dit eget hold på banen. Aflever, løb og skyd.',
      pen: 'Fem skud til hvert hold. Du skyder, og du står på mål.',
      coach: 'Vælg taktikken, se kampen, og skift undervejs.',
    }[mode] +
    (mode === 'kamp' && state.pl === '2' && touchEnabled
      ? ' To mod hinanden i Kamp kræver et tastatur.'
      : '') +
    (state.pl === '3' && (mode === 'kamp' || mode === 'pen')
      ? ' I spiller mod hinanden på hver jeres skærm med en rumkode.'
      : '');
  const isCareer = mode === 'karriere';
  byId('tacBox').hidden = !isCoach;
  byId('plBox').hidden = isCoach || isCareer;
  byId('lenBox').hidden = mode === 'pen';
  byId('lvBox').hidden = !isCoach && !isCareer && state.pl !== '1';
  byId('opBox').hidden = isCareer || (state.pl === '3' && !isCoach);
  byId('ownBox').hidden = isCareer;
  byId('feelBox').hidden = mode === 'pen';
  byId('helpBox').hidden = isCoach || mode === 'pen';
  byId('ctlBox').hidden = isCoach || mode === 'pen' || touchEnabled || (state.pl === '2' && !isCareer);
  byId('helpT').textContent = [
    'Du styrer det hele selv.',
    'Lidt hjælp til at ramme.',
    'Bolden finder lettere medspillere og mål.',
    'Én knap afleverer, skyder og tackler.',
  ][+state.help];
  byId('play').textContent = isCareer
    ? state.slots.some((x) => x)
      ? 'Vælg karriere'
      : 'Start karriere'
    : 'Spil';
  if (isCoach) {
    byId('tacBox').innerHTML = TACTIC_CHOICES.map(([n, t, o]) =>
      choiceRow('tc-', n, t, o, state.tac[n]),
    ).join('');
    bindTacticChoices(byId('tacBox'), 'tc-');
  }
  byId('mySh').innerHTML = shirtSvg({ ...state.t[0], i: 9 });
  byId('myN').textContent = state.t[0].name;
  const a = averageStrength();
  byId('myI').textContent =
    `Styrke ${a}. ${state.tp} træningspoint. ${state.rec[0]} sejre, ${state.rec[1]} uafgjorte, ${state.rec[2]} nederlag.`;
}

for (const n of ['mode', 'pl', 'lv', 'len', 'feel', 'help', 'ctl', 'wx']) {
  for (const r of document.getElementsByName(n)) {
    r.addEventListener('change', () => {
      state[n] = r.value;
      saveState();
      syncMenu();
    });
  }
}

byId('play').onclick = () => {
  if (state.mode === 'karriere') {
    startAudio();
    showCareerSlots();
  } else if (state.pl === '3' && state.mode !== 'coach') {
    startAudio();
    onlineMatch.aabn();
  } else {
    beginMatch(state.mode);
  }
};

byId('prac').onclick = () => beginMatch('ovelse');

byId('hq').onclick = () => {
  if (isPlaying()) {
    togglePause();
  }
  ACTIONS.hj(penalty ? 'styr' : 'kamp');
};

byId('pause').onclick = togglePause;

byId('bx3').onclick = () => {
  if (state.mode === 'karriere' && state.car && state.who === 'car') {
    showHub();
  } else {
    showMenu();
  }
};

const updateSoundButton = () => {
  byId('snd').textContent = state.snd ? 'Lyd til' : 'Lyd fra';
  byId('snd').setAttribute('aria-pressed', state.snd);
};

byId('snd').onclick = () => {
  state.snd = !state.snd;
  if (state.snd) {
    startAudio();
  } else if (audioContext) {
    audioContext.suspend();
  }
  updateSoundButton();
  saveState();
  byId('snd').blur();
};

updateSoundButton();

// Taster
let keySet = 'solo';

function showKeyChooser() {
  byId('keyT').innerHTML = [
    ['solo', 'Alene'],
    ['p1', 'Spiller 1'],
    ['p2', 'Spiller 2'],
  ]
    .map(
      ([v, t]) =>
        `<label><input type="radio" name="kg" id="kg-${v}" value="${v}"${v === keySet ? ' checked' : ''}>${t}</label>`,
    )
    .join('');
  for (const r of document.getElementsByName('kg')) {
    r.onchange = () => {
      keySet = r.value;
      keyBeingChosen = null;
      showKeyChooser();
    };
  }
  byId('keyL').innerHTML = '';
  for (const [a, t] of CONTROLS) {
    const d = document.createElement('div');
    const s = document.createElement('span');
    const b = document.createElement('button');
    s.textContent = t;
    b.textContent = keyBeingChosen === a ? 'Tryk en tast …' : state.keys[keySet][a].t;
    b.id = 'kb-' + a;
    if (keyBeingChosen === a) {
      b.className = 'go';
    }
    b.setAttribute('aria-label', t + ': ' + b.textContent);
    b.onclick = () => {
      keyBeingChosen = a;
      showKeyChooser();
      byId('kb-' + a).focus();
    };
    d.append(s, b);
    byId('keyL').append(d);
  }
}

// Gemmer en ny tast. Var den i brug, bytter de to handlinger.
function saveKey(a, e) {
  const N = {
    ' ': 'Mellemrum',
    ArrowUp: 'Pil op',
    ArrowDown: 'Pil ned',
    ArrowLeft: 'Pil venstre',
    ArrowRight: 'Pil højre',
    Control: 'Ctrl',
    Meta: 'Cmd',
    Dead: e.code,
  };
  const t = N[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
  const old = state.keys[keySet][a];
  for (const g of keySet === 'solo' ? ['solo'] : ['p1', 'p2']) {
    for (const [o] of CONTROLS) {
      if (state.keys[g][o].c === e.code) {
        state.keys[g][o] = old;
      }
    }
  }
  state.keys[keySet][a] = { c: e.code, t };
  saveState();
}

byId('keyBtn').onclick = () => {
  keyBeingChosen = null;
  showKeyChooser();
  byId('keys').hidden = false;
};

byId('keyX').onclick = () => {
  keyBeingChosen = null;
  byId('keys').hidden = true;
};

byId('keyR').onclick = () => {
  keyBeingChosen = null;
  state.keys = defaultKeys();
  saveState();
  showKeyChooser();
};
