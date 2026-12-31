/*
  Alt, der gemmes, og hvordan det gemmes. Nøglen i browseren hedder "maalstorm" og må ikke ændres.

  Vigtige felter i state:
    t = de to hold, tac = taktik, sq = trup, own = eget hold, car = karriere, slots = fem gemte karrierer,
    tp = træningspoint, rec = sejre, uafgjorte og nederlag, lv = sværhedsgrad, len = længde, ctl = taster eller mus.
*/

// Alt, der bliver gemt. Felterne må ikke skifte navn, for så kan gamle spil ikke hentes.
let state = {
  at: 0,
  v: 4,
  t: [
    { name: 'Tigerne', a: '#e8361c', b: '#ffffff', p: 1 },
    { name: 'Fjordens Lyn', a: '#1b4fd8', b: '#ffffff', p: 0 },
  ],
  who: 'own',
  own: null,
  ownX: null,
  slots: [null, null, null, null, null],
  sat: [0, 0, 0, 0, 0],
  slot: 0,
  wx: '0',
  tac: { f: '4-3-3', f2: '4-4-2', s: '0', p: '0', w: '1', d: '1', ro: {} },
  mode: 'karriere',
  pl: '1',
  lv: '0',
  len: '4',
  feel: '0',
  help: '3',
  ctl: '0',
  snd: true,
  sq: startingSquad(),
  tp: 5,
  rec: [0, 0, 0],
  car: null,
};

// Holdet skal have 18 spillere, gamle hold på ni bliver fyldt op
// Fem gemte karrierer. Trøje, taktik og træningspoint hører til det spil, man er i
// Trøje, taktik og træningspoint hører til det spil, man er i gang med.
const getTeamSetup = () => ({ t: state.t[0], tac: state.tac, tp: state.tp });

const applyTeamSetup = (x) => {
  if (x) {
    state.t = [x.t, state.t[1]];
    state.tac = x.tac;
    state.tp = x.tp;
  }
};

// Lægger den aktuelle trup tilbage i karrieren eller i det egne hold.
function syncSquad() {
  if (state.who === 'car' && state.car) {
    state.car.sq = state.sq;
    state.car.x = getTeamSetup();
    state.slots[state.slot] = state.car;
  } else if (state.who === 'own') {
    state.own = state.sq;
    state.ownX = getTeamSetup();
  }
}

// Retter gamle eller ødelagte gemte spil, så de passer til denne udgave.
function repairState() {
  if (state.own) {
    state.sq = state.own;
  }
  state.who = 'own';
  applyTeamSetup(state.ownX);
  if (!Array.isArray(state.slots) || state.slots.length !== 5) {
    state.slots = [null, null, null, null, null];
  }
  if (!Array.isArray(state.sat)) {
    state.sat = [0, 0, 0, 0, 0];
  }
  state.slots = state.slots.map((c) => (c && c.v === 2 ? c : null));
  state.car = state.slots[state.slot] || null;
  state.tac = { f2: '4-4-2', w: '1', d: '1', ro: {}, ...state.tac };
  if (!FORMATIONS[state.tac.f]) {
    state.tac = { ...state.tac, f: '4-3-3' };
  }
  if (!Array.isArray(state.sq) || state.sq.length < 6) {
    state.sq = startingSquad();
  }
  state.sq.forEach((p) => {
    p.id = p.id || nextId++;
    for (const [k, v] of [
      ['age', 20],
      ['pot', 92],
      ['fit', 100],
      ['inj', 0],
      ['as', 0],
      ['ap', 0],
    ]) {
      if (p[k] == null) {
        p[k] = v;
      }
    }
    if (p.own == null) {
      p.own = true;
    }
  });
  if (state.sq.length < 14) {
    const have = {};
    state.sq.forEach((p) => (have[p.ty] = (have[p.ty] || 0) + 1));
    for (const ty of FILL_TYPES) {
      if (state.sq.length >= 18) {
        break;
      }
      if (have[ty] > 0 && ty !== 'Mur') {
        have[ty]--;
        continue;
      }
      if (ty === 'Mur' && have.Mur > 0) {
        have.Mur--;
        continue;
      }
      state.sq.push(generatePlayer(ty, 0.84, randomInt(18, 27)));
    }
    while (state.sq.length < 18) {
      state.sq.push(generatePlayer(randomItem(FILL_TYPES), 0.8, randomInt(17, 24)));
    }
    const usedNumbers = new Set();
    state.sq.forEach((p) => {
      while (usedNumbers.has(p.no)) {
        p.no = randomInt(2, 60);
      }
      usedNumbers.add(p.no);
    });
    pickStrongestTeam();
  }
  state.own = state.sq;
  if (state.v !== 4) {
    state.v = 4;
    state.lv = '0';
    state.mode = 'karriere';
    state.len = '4';
    state.help = '3';
  }
}

// Sætter de stærkeste og friskeste spillere på pladserne.
function pickStrongestTeam() {
  const available = [...state.sq];
  const out = [];
  const injuryPenalty = (p) => (p.inj > 0 ? -60 : 0);
  for (let i = 0; i < 11; i++) {
    const position = positionOfSlot(i);
    let best = null;
    let bestScore = -1e9;
    for (const p of available) {
      const score =
        strengthAt(p, position) +
        injuryPenalty(p) -
        (100 - p.fit) * 0.25 +
        (naturalPosition(p.ty) === position ? 11 : 0) -
        (p.ty === 'Målmand' && position !== 'Målmand' ? 30 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    available.splice(available.indexOf(best), 1);
    out.push(best);
  }
  available.sort(
    (a, best) => (best.ty === 'Målmand') - (a.ty === 'Målmand') || naturalStrength(best) - naturalStrength(a),
  );
  state.sq = [...out, ...available];
}

// Lageret på nettet. js/20a-gem-online.js bestemmer, hvad der sendes og hentes.
const cloudSave = lavOnline('maalstorm');

// Lægger et gemt spil ind i state.
const loadState = (o) => {
  if (!o || !o.t) {
    return;
  }
  const v = o.v;
  state = { ...state, ...o };
  state.v = v;
  repairState();
};

const packLocalSave = () => JSON.stringify({ ...state, sq: undefined, car: undefined });

// Gemmer i browseren og lidt efter online, hvis det er slået til.
function saveState() {
  if (online) {
    return;
  }
  syncSquad();
  state.at = Date.now();
  if (state.who === 'car') {
    markSlotChanged(state.slot);
  }
  try {
    localStorage.setItem('maalstorm', packLocalSave());
  } catch (e) {}
  synk.snart();
}

// Husker, at et gemt spil er ændret.
function markSlotChanged(i) {
  state.sat[i] = Date.now();
}

try {
  const o = JSON.parse(localStorage.getItem('maalstorm'));
  if (o && o.t) {
    loadState(o);
  }
} catch (e) {}

repairState();
