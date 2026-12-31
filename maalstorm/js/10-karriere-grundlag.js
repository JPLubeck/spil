/*
  Karrierens grundlag: ligaer, penge, roller, særlige evner, trup og transferliste.

  Vigtige felter i career:
    div = liga, day = dag, money = penge i mio. kr., trust = bestyrelsens tillid, inbox = beskeder, teams = stilling,
    cal = kampprogram, wk = næste kamp i programmet, pool = spillere til salg, kids = akademi, plan = ugens træning,
    fam = hvor godt holdet kan taktikken, fac = faciliteter, staff = stab, led = regnskab, sc = topscorere,
    bank = lån i banken (debt = gæld, rate = afdrag pr. uge). Mangler i karrierer uden lån.
*/

// Målstorm: manager. Tom trup fra start, dag for dag, med indbakke, transfers, leje, taktik og træning
// Gør en tekst sikker at vise på siden.
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

// De tre ligaer og hvor stærke holdene er i dem.
const DIVISIONS = ['', 'Stjerneligaen', 'Guldligaen', 'Kystligaen'];
const DIVISION_STRENGTH = [0, [0.97, 1.15], [0.83, 0.97], [0.68, 0.83]];
const DIFFICULTY_STRENGTH = [0.9, 1, 1.08];

const formatMillions = (v) =>
  Math.abs(v) >= 1 ? v.toFixed(1).replace('.', ',') + ' mio.' : Math.round(v * 1000) + '.000';
const formatMoney = (v) => (v === 0 ? '0 kr.' : formatMillions(v) + ' kr.');

// Hvad spilleren er værd i mio. kr.
const playerValue = (player) => {
  const strength = naturalStrength(player);
  let value = 0.2 * Math.pow(1.137, strength - 50);
  value *=
    player.age < 24
      ? 1 + Math.max(0, player.pot - strength) * 0.05
      : player.age > 30
        ? Math.max(0.2, 1 - (player.age - 30) * 0.17)
        : 1;
  return Math.max(0.02, value);
};

// En rimelig løn pr. uge.
const fairWage = (p) => +Math.max(0.004, playerValue(p) * 0.0065 + 0.004).toFixed(4);

// De 11, der starter inde.
const startingEleven = () => state.sq.slice(0, 11);

// Truppen uden de ungdomsspillere, der fylder tomme pladser.
const realPlayers = () => state.sq.filter((p) => !p.tmp);

const averageStrength = () =>
  Math.round(
    startingEleven().reduce((s, p, i) => s + strengthInSlot(p, i), 0) / Math.max(1, startingEleven().length),
  );

// Roller: vægt på evner, forskydning med og uden bold
// Roller: navn, vægt på evnerne og hvor meget spilleren flytter sig med og uden bold.
const ROLES = {
  Målmand: [
    ['Målmand', [0.1, 0, 0.1, 0, 0.05, 0.75], 0, 0],
    ['Fejende målmand', [0.25, 0, 0.25, 0, 0.1, 0.4], 0.04, 0],
  ],
  Forsvar: [
    ['Stopper', [0.2, 0, 0.1, 0.05, 0.65, 0], 0, 0],
    ['Offensiv back', [0.35, 0.05, 0.25, 0.15, 0.2, 0], 0.16, 0],
    ['Opbygger', [0.1, 0.05, 0.4, 0.15, 0.3, 0], 0.03, 0],
  ],
  Midtbane: [
    ['Alsidig', [0.2, 0.15, 0.3, 0.2, 0.15, 0], 0, 0],
    ['Box til box', [0.3, 0.2, 0.2, 0.1, 0.2, 0], 0.13, -0.06],
    ['Anker', [0.1, 0, 0.3, 0.1, 0.5, 0], -0.1, -0.06],
    ['Playmaker', [0.05, 0.1, 0.55, 0.3, 0, 0], 0.02, 0],
    ['Kant', [0.35, 0.1, 0.2, 0.35, 0, 0], 0.08, 0],
  ],
  Angreb: [
    ['Målræver', [0.25, 0.6, 0.05, 0.1, 0, 0], 0.05, 0.06],
    ['Falsk nier', [0.1, 0.25, 0.35, 0.3, 0, 0], -0.12, 0],
    ['Kant', [0.4, 0.15, 0.15, 0.3, 0, 0], 0, -0.04],
    ['Presspiller', [0.4, 0.3, 0.1, 0.1, 0.1, 0], 0, 0.05],
  ],
};

// Særlige evner og hvad de gør.
const SPECIAL_SKILLS = {
  Kanonskud: 'Skyder hårdere',
  Skruekonge: 'Mere præcise skruede skud',
  Lynstart: 'Hurtigere efter en finte',
  Luftspecialist: 'Stærk i hovedspil',
  Finteekspert: 'Mister sjældnere bolden',
  'Præcis fod': 'Mere præcise afleveringer',
  Støvsuger: 'Vinder flere tacklinger',
  Straffedræber: 'Bedre til at redde straffe',
  Udholdende: 'Bliver langsommere træt',
};

const slotPosition = (i) => positionOfSlot(i);

const roleOfSlot = (i) => {
  const l = ROLES[slotPosition(i)] || ROLES.Midtbane;
  return l[(state.tac.ro && state.tac.ro[i]) || 0] || l[0];
};

// Hvor godt en spiller passer til en rolle.
const roleFit = (p, r) => clamp(Math.round(p.a.reduce((s, v, k) => s + v * r[1][k], 0)), 1, 99);

const starBar = (n) => {
  const k = clamp(Math.round((n - 32) / 6) / 1, 1, 10) / 2;
  return `<span class="st" title="${k} af 5"><i style="width:${k * 20}%"></i></span>`;
};

// 18 evner fra 1 til 20, afledt af de seks hovedtal
// 18 små evner fra 1 til 20, regnet ud fra de seks hovedtal.
const DETAIL_SKILLS = [
  ['Acceleration', 'Topfart', 'Udholdenhed'],
  ['Afslutning', 'Langskud', 'Hovedspil'],
  ['Korte afleveringer', 'Indlæg', 'Overblik'],
  ['Førsteberøring', 'Dribling', 'Teknik'],
  ['Tackling', 'Markering', 'Styrke'],
  ['Reflekser', 'Boldgreb', 'Udspark'],
];

const detailSkill = (p, k, j) => {
  const h = ((p.id * (k * 7 + 3) * 31 + k * 17) % 9) - 4;
  const d = [h, -Math.round(h / 2), Math.round(h / 2) - h][j];
  return clamp(Math.round((p.a[k] + d * 1.6) / 5), 1, 20);
};

// Den karriere, der er i gang. Felterne bliver gemt og må ikke skifte navn.
let career = state.car;
let activeTab = 'portal';
let hubMessage = '';
let recruitFilter = { g: 'Alle', k: 'Alle', s: 'styrke', m: 99 };
let selectedMail = 0;
const WEEKDAYS = ['man.', 'tirs.', 'ons.', 'tors.', 'fre.', 'lør.', 'søn.'];

// De ting, holdet kan træne.
const TRAINING_SESSIONS = {
  Hvile: 'Spillerne bliver friske',
  Fysik: 'Fart og udholdenhed',
  Angreb: 'Skud og dribling',
  Boldspil: 'Aflevering og dribling',
  Forsvar: 'Forsvar',
  Målmænd: 'Redning',
  Taktik: 'Holdet lærer taktikken',
};

const formatDate = (d = career.day) => {
  const t = new Date(2026 + career.season, 6, 5 + d);
  return (
    WEEKDAYS[((d % 7) + 7) % 7] +
    ' ' +
    t.getDate() +
    '. ' +
    ['jan', 'feb', 'mar', 'apr', 'maj', 'juni', 'juli', 'aug', 'sep', 'okt', 'nov', 'dec'][t.getMonth()]
  );
};

const weekday = (d = career.day) => ((d % 7) + 7) % 7;

// Skift mellem eget hold (kamp, straffe, træner) og karrierens trup
// Skifter mellem det egne hold og karrierens trup.
function switchSquad(w) {
  syncSquad();
  if (w === 'car' && state.car) {
    state.who = 'car';
    state.sq = state.car.sq;
    applyTeamSetup(state.car.x);
  } else {
    state.who = 'own';
    state.sq = state.own;
    applyTeamSetup(state.ownX);
  }
}

const fixMoneyDots = (t) => t.replace(/kr\.\./g, 'kr.');

// Lægger en besked i indbakken. Vigtige beskeder stopper tiden.
function addMail(h, t, a, stop) {
  t = fixMoneyDots(t);
  career.inbox.unshift({ id: nextId++, d: career.day, h, t, a: a || null });
  career.inbox.length = Math.min(career.inbox.length, 40);
  if (stop || a) {
    career.halt = true;
  }
}

// En svag ungdomsspiller til en tom plads.
const createYouthPlayer = (g) => {
  const p = generatePlayer(
    g === 'Målmand' ? 'Målmand' : g === 'Forsvar' ? 'Mur' : g === 'Angreb' ? 'Lynhurtig' : 'Allround',
    0.5,
    16,
  );
  p.tmp = true;
  p.no = 60 + (nextId % 39);
  p.n = 'Ungdomsspiller';
  p.pot = 45;
  return p;
};

// Fylder tomme pladser og flytter bænkspillere ind.
function fillEmptySlots() {
  const squad = state.sq.filter((p) => p);
  for (let i = 0; i < 11; i++) {
    if (!squad[i]) {
      squad[i] = createYouthPlayer(slotPosition(i));
    }
  }
  for (let i = 0; i < 11; i++) {
    if (squad[i].tmp) {
      const position = slotPosition(i);
      let best = -1;
      let bestScore = -1;
      for (let j = 11; j < squad.length; j++) {
        if (squad[j].tmp || squad[j].inj > 0 || squad[j].sus > 0) {
          continue;
        }
        const score =
          strengthAt(squad[j], position) -
          ((squad[j].ty === 'Målmand') !== (position === 'Målmand') ? 40 : 0);
        if (score > bestScore && score > 20) {
          bestScore = score;
          best = j;
        }
      }
      if (best > 0) {
        squad[i] = squad[best];
        squad.splice(best, 1);
      }
    }
  }
  state.sq = squad.filter((p, i) => i < 11 || !p.tmp);
  career.sq = state.sq;
}

function addToSquad(p) {
  while (state.sq.some((q) => q.no === p.no && !q.tmp)) {
    p.no = randomInt(2, 59);
  }
  p.fit = p.fit ?? 95;
  p.mor = p.mor ?? 70;
  p.club = null;
  state.sq.push(p);
  fillEmptySlots();
}

function removeFromSquad(p) {
  const i = state.sq.indexOf(p);
  if (i < 0) {
    return;
  }
  if (i < 11) {
    state.sq[i] = createYouthPlayer(slotPosition(i));
  } else {
    state.sq.splice(i, 1);
  }
  fillEmptySlots();
}

function pickBestTeam() {
  state.sq = state.sq.filter((p) => !p.tmp);
  while (state.sq.length < 11) {
    state.sq.push(
      createYouthPlayer(
        ['Målmand', 'Forsvar', 'Midtbane', 'Angreb'][
          state.sq.some((p) => p.ty === 'Målmand') ? randomInt(1, 3) : 0
        ],
      ),
    );
  }
  pickStrongestTeam();
  for (let i = 0; i < 11; i++) {
    if (state.sq[i].tmp) {
      state.sq[i] = createYouthPlayer(slotPosition(i));
    }
  }
  fillEmptySlots();
}

// En spiller, der kan købes, lejes eller hentes gratis.
function createMarketPlayer(free) {
  const range = DIVISION_STRENGTH[career.div];
  const r = random();
  const factor = free
    ? range[0] * (0.8 + random() * 0.2)
    : range[0] * 0.9 + (range[1] * 1.18 - range[0] * 0.9) * Math.pow(random(), 1.15);
  const player = generatePlayer(
    randomItem([
      'Målmand',
      'Mur',
      'Mur',
      'Mur',
      'Playmaker',
      'Allround',
      'Allround',
      'Lynhurtig',
      'Skarpskytte',
      'Skarpskytte',
    ]),
    factor,
  );
  if (random() < 0.22) {
    player.sp = [
      randomItem(Object.keys(SPECIAL_SKILLS).filter((k) => k !== 'Straffedræber' || player.ty === 'Målmand')),
    ];
  }
  player.club = free ? 'Fri' : randomItem(RIVALS)[0];
  player.wage = +(fairWage(player) * (free ? 1.25 : 1)).toFixed(4);
  player.ask = free ? 0 : +(playerValue(player) * (0.85 + random() * 0.5)).toFixed(3);
  player.lo = !free && r < 0.42 ? +Math.max(0.006, playerValue(player) * 0.014).toFixed(4) : 0;
  player.fit = 95;
  player.mor = 70;
  player.con = 2;
  return player;
}

// Holder transferlisten fyldt.
function fillMarket(size = 80) {
  career.pool = career.pool.filter(() => random() > 0.14);
  let freeCount = career.pool.filter((p) => p.club === 'Fri').length;
  while (career.pool.length < size) {
    const f = freeCount < 16;
    career.pool.push(createMarketPlayer(f));
    if (f) {
      freeCount++;
    }
  }
  for (const [g, ty, m] of [['Målmand', 'Målmand', 5]]) {
    while (career.pool.filter((p) => p.ty === ty).length < m) {
      const p = createMarketPlayer(random() < 0.4);
      p.ty = ty;
      p.a = PLAYER_TYPES[ty].map((v) => clamp(Math.round(v * (0.66 + random() * 0.25)), 10, 99));
      p.ask = p.club === 'Fri' ? 0 : +playerValue(p).toFixed(3);
      p.pot = Math.max(naturalStrength(p), p.pot);
      career.pool.push(p);
    }
  }
}
