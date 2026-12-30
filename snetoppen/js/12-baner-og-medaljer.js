/*
  De 17 baner med mål, medaljerne, stjernerne og det, man kan købe for dem.
  I banerne: map = bjerg, money = startpenge, d = dage til guld og sølv, g = mål (tekst, måling, tal der skal nås)
  state.c er tællere, fx sled = kælketure, eve = aftenture, bod = bøder. state.rep er omdømmet, og 20 point er én stjerne
*/

// Baner med mål. d: dage til guld og sølv
// Tæller de bygninger, der passer til en betingelse.
const countBuildings = (f) => state.b.filter(f).length;

// Laver en tæller for løjper med en bestemt farve.
const pisteCounter = (n) => () => state.pistes.filter((p) => !p.t && p.diff === n).length;

// Banerne med mål: bjerg, startpenge, frister til medaljer og opgaver.
const CAREER_LEVELS = {
  b1: {
    n: 'Den første sæson',
    map: 'salen',
    i: 'Lær at bygge lifte og løjper',
    money: 220e3,
    d: [3, 6],
    g: [
      ['Byg 3 lifte', () => state.lifts.length, 3],
      ['Hav 4 løjper', () => state.pistes.length, 4],
      ['Få 250 gæster i alt', () => state.total, 250],
    ],
  },
  b2: {
    n: 'Familiestedet',
    map: 'salen',
    i: 'Børnene skal have det sjovt',
    money: 200e3,
    d: [4, 7],
    g: [
      ['Byg en kælkebakke', () => state.pistes.filter((p) => p.t).length, 1],
      ['Byg en skiskole', () => countBuildings((b) => b.t === 'skole'), 1],
      ['100 ture på kælk', () => state.c.sled, 100],
      ['Nå 3,5 stjerner', () => state.rep / 20, 3.5],
    ],
  },
  b3: {
    n: 'Aftenski i Trysil',
    map: 'trysil',
    i: 'Hold stedet åbent, når solen går ned',
    money: 260e3,
    d: [4, 7],
    g: [
      ['2 løjper med lys', () => state.pistes.filter((p) => p.up.lys).length, 2],
      ['Byg en afterski-bar', () => countBuildings((b) => b.t === 'bar'), 1],
      ['150 ture efter kl. 17', () => state.c.eve, 150],
    ],
  },
  b4: {
    n: 'Byen ved fjeldet',
    map: 'trysil',
    i: 'Byg en rigtig alpeby',
    money: 350e3,
    d: [6, 10],
    g: [
      ['120 senge', () => state.b.reduce((a, b) => a + bedsOf(b), 0), 120],
      [
        'Butik, bageri og kirke',
        () => ['butik', 'bageri', 'kirke'].filter((t) => state.b.some((b) => b.t === t)).length,
        3,
      ],
      ['1.500 m gader og stier', () => state.paths.reduce((a, p) => a + p.len * 10, 0), 1500],
      ['60 gæster sover over samme nat', () => state.c.bed, 60],
    ],
  },
  b5: {
    n: 'Sikker på ski',
    map: 'arlberg',
    i: 'Pas godt på gæsterne på de stejle bjerge',
    money: 430e3,
    d: [5, 9],
    g: [
      ['Et hospital i dalen', () => countBuildings((b) => b.t === 'hospital'), 1],
      ['Hent 20 tilskadekomne', () => state.c.res, 20],
      ['Hav 2 sorte løjper', pisteCounter(3), 2],
      ['Nå 3,8 stjerner', () => state.rep / 20, 3.8],
    ],
  },
  b6: {
    n: 'Julerush',
    map: 'arlberg',
    i: 'Julegæsterne kommer om to dage. Er du klar?',
    money: 420e3,
    day: 4,
    d: [3, 6],
    g: [
      ['200 gæster på samme tid', () => state.c.max, 200],
      ['Tjen 100.000 kr på én dag', () => state.c.best, 1e5, 1],
    ],
  },
  b7: {
    n: 'Hopugen',
    map: 'trysil',
    i: 'Alle vil se de modige springere',
    money: 480e3,
    d: [5, 9],
    g: [
      ['Byg en stor skihop', () => countBuildings((b) => b.t === 'hop2'), 1],
      ['En løjpe med fuldt udbygget funpark', () => state.pistes.filter((p) => p.up.park > 1).length, 1],
      ['40 spring på skihoppet', () => state.c.hop, 40],
    ],
  },
  b8: {
    n: 'Helt til tops',
    map: 'arlberg',
    i: 'Før gæsterne op på de højeste tinder',
    money: 700e3,
    d: [5, 9],
    g: [
      [
        'En lift, der når 1.700 m op',
        () => Math.max(0, ...state.lifts.map((l) => heightAt(...l.b) * 10)),
        1700,
      ],
      ['En løjpe på mindst 3 km', () => Math.max(0, ...state.pistes.map((p) => p.len * 10)), 3000],
      [
        'Byg en svævebane eller 3S-gondol',
        () => state.lifts.filter((l) => ['tram', 'tram100', 'gon3s'].includes(l.type)).length,
        1,
      ],
    ],
  },
  b9: {
    n: 'Gæld til halsen',
    map: 'salen',
    i: 'Den forrige ejer efterlod en slem regning',
    money: 90e3,
    loan: 400e3,
    day: 13,
    rep: 35,
    d: [7, 12],
    g: [
      ['Betal hele lånet tilbage', () => 400e3 - state.loan, 400e3, 1],
      ['Hav 150.000 kr i kassen', () => state.money, 150e3, 1],
    ],
  },
  b10: {
    n: 'Verdensklasse',
    map: 'arlberg',
    i: 'Den ultimative prøve',
    money: 500e3,
    d: [12, 20],
    g: [
      [
        'Alle fire farver på løjperne',
        () => new Set(state.pistes.filter((p) => !p.t).map((p) => p.diff)).size,
        4,
      ],
      ['Nå 4,6 stjerner', () => state.rep / 20, 4.6],
      ['240 gæster på samme tid', () => state.c.max, 240],
      ['Tjen 200.000 kr på én dag', () => state.c.best, 2e5, 1],
    ],
  },
};

Object.assign(CAREER_LEVELS, {
  b11: {
    n: 'Første slalom',
    map: 'trysil',
    i: 'Hold byens første skiløb',
    money: 260e3,
    d: [4, 7],
    g: [
      ['Køb stævneudstyr til en løjpe', () => state.pistes.filter((p) => p.up.arena).length, 1],
      ['Hold 2 lokale stævner', () => state.c.ev0, 2],
    ],
  },
  b12: {
    n: 'Vind med dit eget hold',
    map: 'arlberg',
    i: 'Find talenterne, og træn dem til tops',
    money: 420e3,
    rep: 60,
    d: [7, 12],
    g: [
      ['Hav 3 løbere på holdet', () => state.team.length, 3],
      ['Kom på podiet 3 gange', () => state.c.pod, 3],
      ['Vind et stævne', () => state.c.win, 1],
    ],
  },
  b13: {
    n: 'Freestyle jam',
    map: 'salen',
    i: 'Få de unge til Sälen',
    money: 380e3,
    d: [6, 10],
    g: [
      ['Hold 2 freestyle-stævner', () => state.c.evfs, 2],
      ['Kør selv 3 gange', () => state.c.run, 3],
      ['Nå 3,6 stjerner', () => state.rep / 20, 3.6],
    ],
  },
  b14: {
    n: 'De store hop',
    map: 'trysil',
    i: 'Hele landet skal se med',
    money: 650e3,
    rep: 62,
    d: [7, 12],
    g: [
      ['Hold et landsstævne i skihop', () => state.c.hop1, 1],
      ['Tjen 150.000 kr på én dag', () => state.c.best, 15e4, 1],
    ],
  },
  b15: {
    n: 'World Cup i Arlberg',
    map: 'arlberg',
    i: 'Verdens bedste skal køre på dit bjerg',
    money: 900e3,
    rep: 70,
    d: [10, 16],
    g: [
      ['Hold et World Cup-stævne', () => state.c.ev2, 1],
      ['Nå 4,4 stjerner', () => state.rep / 20, 4.4],
      ['250 gæster på samme tid', () => state.c.max, 250],
    ],
  },
  b16: {
    n: 'Langrendsfesten',
    map: 'salen',
    i: 'Hele dalen spænder de smalle ski på',
    money: 260e3,
    d: [4, 8],
    g: [
      ['Byg langrendsspor på i alt 2.000 m', () => openTracks().reduce((a, p) => a + p.len * 10, 0), 2000],
      ['100 ture på sporet', () => state.c.xc, 100],
      ['Hold 2 langrendsstævner', () => state.c.evxc, 2],
    ],
  },
  b17: {
    n: 'Lavinefare',
    map: 'arlberg',
    i: 'Der er faldet masser af sne, og vågehalsene er på vej',
    money: 520e3,
    rep: 58,
    d: [5, 9],
    g: [
      ['Ansæt 2 lavineteknikere', () => state.staff.lav, 2],
      ['Giv 8 bøder for offpiste', () => state.c.bod, 8],
      ['200 gæster på samme tid', () => state.c.max, 200],
    ],
  },
});

// Medaljernes navne.
const MEDAL_NAMES = ['', 'Bronze', 'Sølv', 'Guld'];

// Medaljernes farver.
const MEDAL_COLORS = ['#c7d0ce', '#b8763a', '#9aa7ad', '#e2a71e'];

// De medaljer, spilleren har vundet. De hentes fra browseren.
let medals = {};

// Spillerens ekstra stjerner og det, der er købt for dem.
let starProfile = { st: {}, own: [] };

try {
  medals = JSON.parse(localStorage.getItem('snetoppen-medaljer') || '{}');
  starProfile = { st: {}, own: [], ...JSON.parse(localStorage.getItem('snetoppen-stjerner') || '{}') };
} catch {}

// Farver, huse og forlystelser, man kan købe for stjerner.
const SHOP_ITEMS = {
  'l:skov': { n: 'Skovgrøn', c: 2, col: 0x2e7d5b, bub: 0xa9d18e, t: 'l' },
  'l:turkis': { n: 'Turkis', c: 2, col: 0x17a2a8, bub: 0xbfeef0, t: 'l' },
  'l:orange': { n: 'Solnedgang', c: 3, col: 0xe8791c, bub: 0xffd24d, t: 'l' },
  'l:pink': { n: 'Bobslæde-pink', c: 3, col: 0xe05592, bub: 0xffc1da, t: 'l' },
  'l:sort': { n: 'Mat sort', c: 4, col: 0x23272d, bub: 0xd3222c, t: 'l' },
  'l:guld': { n: 'Guld', c: 8, col: 0xd9a21b, bub: 0xfff0b0, t: 'l' },
  'h:falun': { n: 'Nordisk rød', c: 3, col: 0xa03428, rf: 0x3b3f45, wood: 1, t: 'h' },
  'h:blå': { n: 'Fjordblå', c: 3, col: 0x4f7ea3, rf: 0x2f3a44, wood: 1, t: 'h' },
  'h:pastel': { n: 'Pastel', c: 4, col: 0xf5cfc4, rf: 0x8a5a6b, t: 'h' },
  'h:moderne': { n: 'Moderne sort', c: 5, col: 0x33383d, rf: 0x1d2126, wood: 1, t: 'h' },
  'h:slot': { n: 'Eventyrslot', c: 9, col: 0xf3e9f7, rf: 0x7a3fa0, tower: 1, t: 'h' },
  't:karrusel': { n: 'Karrusel', c: 3, t: 't', b: 'karrusel' },
  't:skojte': { n: 'Skøjtebane', c: 4, t: 't', b: 'skojte' },
  't:isslot': { n: 'Isslot', c: 6, t: 't', b: 'isslot' },
};

// Hvor mange stjerner spilleren har tilbage at købe for.
const starBalance = () =>
  Object.values(medals).reduce((a, b) => a + b, 0) +
  Object.values(starProfile.st).reduce((a, b) => a + b, 0) -
  starProfile.own.reduce(
    (a, k) => a + (k.startsWith('o:') ? AREAS[k.split(':')[2]]?.s || 0 : SHOP_ITEMS[k]?.c || 0),
    0,
  );

// Giver stjerner for en bedrift, men kun én gang for hver.
const awardStar = (k, n) => {
  if (starProfile.st[k]) {
    return;
  }
  starProfile.st[k] = n;
  saveMedals();
};

// Henter udseendet for en vare, der er købt i butikken.
const shopLook = (k) => (k ? { id: k, ...SHOP_ITEMS[k] } : null);

// Den bane med mål, man spiller. Tom i det frie spil.
const currentLevel = () => CAREER_LEVELS[state.slot];

// Hvor mange dage man har brugt på banen.
const daysUsed = () => state.day - state.d0 + 1;

// Den medalje, man får med det antal dage, man har brugt.
const earnedMedal = () => {
  const d = currentLevel().d;
  const u = daysUsed();
  return u <= d[0] ? 3 : u <= d[1] ? 2 : 1;
};

// Tegner en medalje i den rigtige farve.
const medalSvg = (m, s = 30) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 30 30"` +
  ` aria-hidden="true"><path d="M8 1h5l3 9h-5zM22 1h-5l-3 9h5z" fill="${m ? '#1c6fd0' : '#d5dcda'}"/>` +
  `<circle cx="15" cy="19" r="9.500" fill="${MEDAL_COLORS[m]}"/>` +
  '<circle cx="15" cy="19" r="6.500" fill="none" stroke="#fff" stroke-width="1.600" opacity=".8"/>' +
  '</svg>';

// Hvor langt man er med et mål, og om det er nået.
const goalProgress = (g) => {
  const v = g[1]();
  return [Math.min(v, g[2]), g[2], v >= g[2] - 1e-6];
};

// Skriver målets tal som kroner, decimaltal eller helt tal.
const formatGoal = (g, v) =>
  g[3]
    ? formatKr(v)
    : g[2] < 10 && g[2] % 1
      ? v.toLocaleString('da-DK', { maximumFractionDigits: 1 })
      : formatNumber(Math.floor(v));

// Indstillingen for, hvor tit gæster falder.
const ACCIDENT_RATES = {
  få: { n: 'Få', k: 0.45 },
  normal: { n: 'Normalt', k: 1 },
  mange: { n: 'Mange', k: 1.7 },
};

// Hele det igangværende spil: penge, dag, vejr, lifte, løjper og bygninger.
let state;

// Alle gæster på skistedet lige nu.
let guests = [];

// Alt på arbejde: snescootere, sneplove, patruljer og helikoptere.
let movers = [];

// Det, spilleren har trykket på og ser oplysninger om.
let selected = null;

// Det, spilleren er ved at bygge.
let tool = null;

// Om spillet er i gang, eller menuen er fremme.
let playing = false;

// Hvor hurtigt tiden går.
let speed = 1;

// Navnet på det panel, der er åbent.
let sheet = null;

// Holder panelet i ro, mens spilleren trykker i det.
let sheetBusy = false;

// Hvornår spillet sidst blev gemt, så ældre udgaver bliver sprunget over.
let lastSavedAt = 0;
