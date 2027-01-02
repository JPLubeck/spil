/*
  Priser, tekster, ikoner og navne, som resten af spillet slår op i. Her er også vind og vejrtyper.
  I tabellerne: n = navn, i = forklaring, c = pris, r = radius, cap = pladser, t = tid i sekunder pr. gæst
  beds = senge, price = pris pr. gæst, st = ansatte, up = drift pr. dag, w = løn, max = flest trin, k = pris i forhold til grundprisen
  På en lift: a = bund, b = top, up = købt udstyr, runs = løjper fra toppen, vindluk = lukket af vind, trods = kører trods blæst
*/

// Finder et element på siden ud fra dets id.
const byId = (s) => document.getElementById(s);

// Skriver et tal som hele kroner, fx 1.500 kr.
const formatKr = (n) => Math.round(n).toLocaleString('da-DK') + ' kr';

// Skriver et tal afrundet og med danske tusindpunktummer.
const formatNumber = (n) => Math.round(n).toLocaleString('da-DK');

// Skriver store tal kort, fx 1,25 mio.
const formatShort = (n) =>
  Math.abs(n) >= 1e6
    ? (n / 1e6).toLocaleString('da-DK', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) + ' mio.'
    : formatNumber(n);

// Tegningerne til de små ikoner i menuer og paneler.
const ICONS = {
  coin:
    '<circle cx="12" cy="12" r="9.5" fill="#f0b323"/><circle cx="12" cy="12" r="6.3"' +
    ' fill="none" stroke="#9a6a08" stroke-width="1.8"/>',
  guest: '<circle cx="12" cy="7" r="4.2" fill="#1c6fd0"/><path d="M4 21q0-8 8-8t8 8z"' + ' fill="#1c6fd0"/>',
  star:
    '<path d="m12 2 3 6.6 7 .8-5.200 4.800 1.500 7.100L12 17.700 5.700 21.300l1.500-7.100L2 9.400l7-.8z"' +
    ' fill="#f0b323"/>',
  sun:
    '<circle cx="12" cy="12" r="5" fill="#f0a61d"/>' +
    '<path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2 2M17.400 17.400l2 2M19.400 4.600l-2 2M6.600 17.400l-2 2"' +
    ' stroke="#f0a61d" stroke-width="2.2" stroke-linecap="round"/>',
  cloud:
    '<path d="M6 19a5 5 0 0 1 .5-10A6.500 6.500 0 0 1 19 10.500 4.300 4.300 0 0 1 18 19z"' +
    ' fill="#8fa3b0"/>',
  snow:
    '<path d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M9 3.500l3 3 3-3M9 20.500l3-3 3 3"' +
    ' stroke="#1c6fd0" stroke-width="2" fill="none" stroke-linecap="round"/>',
  rain:
    '<path d="M7 13a4.500 4.500 0 1 1 1-8.900A5.500 5.500 0 0 1 18.500 6 3.600 3.600 0 0 1 18 13z"' +
    ' fill="#8fa3b0"/><path d="m8 16-1.500 5M13 16l-1.500 5M18 16l-1.500 5"' +
    ' stroke="#1c6fd0" stroke-width="2.200" fill="none" stroke-linecap="round"/>',
  wind:
    '<path d="M2 9h12a3 3 0 1 0-3-3M2 14h16a3 3 0 1 1-3 3M2 19h7"' +
    ' stroke="#5a6b69" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  moon: '<path d="M20 14A8.500 8.500 0 0 1 10 4a8.500 8.500 0 1 0 10 10z" fill="#3a4f8f"/>',
  pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/>',
  x:
    '<path d="M5 5l14 14M19 5 5 19" stroke="currentColor" stroke-width="2.600"' + ' stroke-linecap="round"/>',
  chart:
    '<path d="M3 20h18" stroke="currentColor" stroke-width="2"/>' +
    '<path d="M5 12h3v6H5zM10.500 8h3v10h-3zM16 4h3v14h-3z" fill="currentColor"/>',
  staff:
    '<path d="M5 9q0-6 7-6t7 6z" fill="currentColor"/><path d="M3 9h18v2H3z"' +
    ' fill="currentColor"/><path d="M7.500 12.500a4.500 4.500 0 0 0 9 0zM4 22q1-5 8-5t8 5z"' +
    ' fill="currentColor"/>',
  hammer:
    '<path d="M4 7 10 2l7 3 4 5-3 3-4-3-2 1-2-2z" fill="currentColor"/>' +
    '<path d="m9.500 9.500 3 3L6 21l-3.500-3z" fill="currentColor"/>',
  smile:
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.200"/>' +
    '<path d="M7.500 13.500q4.500 5 9 0" stroke="currentColor" stroke-width="2.200" fill="none"' +
    ' stroke-linecap="round"/><circle cx="9" cy="9.500" r="1.400" fill="currentColor"/>' +
    '<circle cx="15" cy="9.500" r="1.400" fill="currentColor"/>',
  gear:
    '<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.400"' +
    ' stroke-linecap="round"/>',
};

// Pakker et ikon ind, så det kan sættes på siden.
const iconSvg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

document.querySelectorAll('[data-i]').forEach((e) => (e.innerHTML = iconSvg(e.dataset.i)));

// Løjpernes fire farver, fra lettest til sværest.
const DIFFICULTY_NAMES = ['Grøn', 'Blå', 'Rød', 'Sort'];

// Hvem hver løjpefarve passer til.
const DIFFICULTY_AUDIENCE = ['begyndere', 'let øvede', 'øvede', 'eksperter'];

// Data
// Alle bygninger med pris, størrelse, plads og udgifter.
const BUILDING_TYPES = {
  // Navn, pris, radius, kapacitet, tid i sek, pris pr. gæst, personale, drift/dag
  hytte: { n: 'Hytte', c: 30e3, r: 4, beds: 6, price: 650, st: 1, up: 300, i: '6 senge' },
  hotel: { n: 'Hotel', c: 110e3, r: 7.5, beds: 26, price: 850, st: 3, up: 1500, i: '26 senge' },
  grand: {
    n: 'Grandhotel',
    c: 290e3,
    r: 13,
    beds: 64,
    price: 1250,
    st: 7,
    up: 4200,
    i: '64 senge. Forkæler gæsterne',
  },
  cafe: { n: 'Varmestue', c: 28e3, r: 4.5, cap: 10, t: 9, price: 95, st: 1, up: 250, i: 'Kakao og pølser' },
  restaurant: {
    n: 'Restaurant',
    c: 75e3,
    r: 7,
    cap: 28,
    t: 14,
    price: 210,
    st: 3,
    up: 900,
    i: 'Mætter mange på én gang',
  },
  bar: {
    n: 'Afterski',
    c: 60e3,
    r: 5.5,
    cap: 30,
    t: 18,
    price: 240,
    st: 2,
    up: 600,
    i: 'Åben fra kl. 15. Løfter humøret',
  },
  leje: {
    n: 'Skiudlejning',
    c: 35e3,
    r: 4.5,
    cap: 14,
    t: 6,
    price: 260,
    st: 1,
    up: 300,
    i: 'Til gæster uden eget udstyr',
  },
  skole: {
    n: 'Skiskole',
    c: 45e3,
    r: 4.5,
    cap: 14,
    t: 16,
    price: 320,
    st: 0,
    up: 300,
    i: 'Skilæreren tager begyndere med op og kører forrest ned',
  },
  parkering: {
    n: 'P-plads',
    c: 65e3,
    r: 11,
    st: 1,
    up: 500,
    i: 'Plads til 21 biler. Familier kommer hellere i egen bil end med bussen',
  },
  udsigt: {
    n: 'Udsigtspunkt',
    c: 24e3,
    r: 3,
    st: 0,
    up: 100,
    i: 'En platform med kikkert. Stil den ved en vandresti',
  },
  sø: {
    n: 'Bjergsø',
    c: 48e3,
    r: 9,
    st: 0,
    up: 150,
    i: 'Vandrerne elsker at holde pause her. Kræver et fladt sted',
  },
  scene: {
    n: 'Musikscene',
    c: 120e3,
    r: 7,
    st: 1,
    up: 700,
    i: 'Koncert hver sommeraften. Trækker ekstra gæster',
  },
  toilet: {
    n: 'Toiletter',
    c: 9e3,
    r: 2.8,
    cap: 8,
    t: 4,
    price: 0,
    st: 0,
    up: 120,
    i: 'Gæsterne savner dem hurtigt',
  },
  garage: {
    n: 'Garage',
    c: 35e3,
    r: 11.5,
    st: 0,
    up: 400,
    i: 'Med 1 pistemaskine. Den kører løjperne glatte om natten og holder i garagen om dagen',
  },
  redning: {
    n: 'Redningsstation',
    c: 30e3,
    r: 4.5,
    st: 0,
    up: 300,
    i: 'Lille station. Stil den gerne oppe ved løjperne, så hjælpen er tæt på',
  },
  hospital: {
    n: 'Hospital',
    c: 190e3,
    r: 10.5,
    cap: 6,
    st: 4,
    up: 2200,
    i: 'Tager imod fra redningsstationerne og får selv de alvorligt skadede på benene igen',
  },
  butik: {
    n: 'Sportsbutik',
    c: 55e3,
    r: 5,
    cap: 16,
    t: 9,
    price: 190,
    st: 2,
    up: 500,
    i: 'Gæsterne shopper, især om eftermiddagen',
  },
  bageri: {
    n: 'Bageri',
    c: 32e3,
    r: 4.5,
    cap: 12,
    t: 7,
    price: 70,
    st: 1,
    up: 260,
    i: 'Hurtig snack, der stiller den lille sult',
  },
  byhus: { n: 'Byhus', c: 18e3, r: 4.5, st: 0, up: 0, i: 'Giver byen sjæl og løfter omdømmet lidt' },
  kirke: { n: 'Kirke', c: 70e3, r: 8, st: 0, up: 200, i: 'Byens vartegn. Trækker flere gæster til' },
  baal: { n: 'Bålplads', c: 5e3, r: 2.8, st: 0, up: 40, i: 'Hygge. Løfter humøret nær ved' },
  skojte: {
    n: 'Skøjtebane',
    c: 65e3,
    r: 9,
    cap: 18,
    t: 12,
    price: 80,
    st: 1,
    up: 500,
    shop: 't:skojte',
    i: 'Hygge for alle, også dem uden ski',
  },
  karrusel: {
    n: 'Karrusel',
    c: 48e3,
    r: 5,
    cap: 12,
    t: 9,
    price: 60,
    st: 1,
    up: 300,
    shop: 't:karrusel',
    i: 'Børnene elsker den',
  },
  isslot: {
    n: 'Isslot',
    c: 25e3,
    r: 6,
    st: 0,
    up: 0,
    shop: 't:isslot',
    i: 'Vartegn af is. Trækker flere gæster til',
  },
  hop1: {
    n: 'Lille skihop',
    c: 60e3,
    r: 4.5,
    hop: 0.62,
    cap: 6,
    t: 13,
    price: 90,
    st: 1,
    up: 500,
    i: 'Modige gæster prøver hoppet. Trækker flere til',
  },
  hop2: {
    n: 'Stor skihop',
    c: 195e3,
    r: 7,
    hop: 1.2,
    cap: 10,
    t: 16,
    price: 170,
    st: 2,
    up: 1600,
    i: 'Byens store attraktion',
  },
  snemand: { n: 'Snemand', c: 800, r: 1.3, st: 0, up: 0, i: 'Pynt' },
  flad: {
    n: 'Jævn grunden',
    c: 0,
    r: 9,
    st: 0,
    up: 0,
    i: 'Gør et stykke af bjerget plant, så du kan bygge på det',
  },
  traeer: { n: 'Trægruppe', c: 1200, r: 2.2, st: 0, up: 0, i: 'Pynt' },
};

// De ni slags ansatte med grundløn og opgave.
const STAFF_TYPES = {
  lift: { n: 'Liftpersonale', w: 800, i: 'Uden nok folk kører lifterne langsommere' },
  prep: { n: 'Pistemaskineførere', w: 1000, i: 'Gør løjperne glatte om natten. 3 til hver pistemaskine' },
  red: { n: 'Reddere', w: 950, i: 'Henter gæster, der er faldet' },
  tek: { n: 'Teknikere', w: 1000, i: 'Reparerer og forebygger nedbrud' },
  lær: { n: 'Skilærere', w: 850, i: 'Underviser på skiskolen' },
  lav: {
    n: 'Lavineteknikere',
    w: 1200,
    i: 'Sprænger farlig sne løs om morgenen og rydder løjper efter laviner',
  },
  ryd: { n: 'Snerydning', w: 900, i: 'Graver lifte og veje fri efter snestorm. Uden dem åbner alt sent' },
  pat: { n: 'Skipatrulje', w: 900, i: 'Stopper dem, der kører uden for løjperne' },
  serv: { n: 'Servicepersonale', w: 700, i: 'Hoteller, mad og udlejning' },
};

// Det udstyr, man kan købe til en lift.
const LIFT_UPGRADES = {
  motor: { n: 'Hurtigere motor', max: 3, k: 0.18, i: '15 % højere fart pr. trin' },
  vogne: { n: 'Flere vogne', max: 2, k: 0.24, i: 'Kortere afstand, så køen forsvinder hurtigere' },
  komf: { n: 'Varme sæder', max: 1, k: 0.2, i: 'Gæsterne bliver gladere på vej op' },
  vind: { n: 'Vindsikring', max: 1, k: 0.14, i: 'Fuld fart i blæst, og tåler 6 m/s mere vind' },
  serv: { n: 'Overvågning', max: 1, k: 0.16, i: 'Halverer slid og nedbrud' },
  lys: {
    n: 'Lys på liften',
    max: 1,
    k: 0.12,
    i: 'Liften kører til kl. 20, når en af dens løjper også har lys til aftenski',
  },
};

// Det udstyr, man kan købe til en løjpe.
const PISTE_UPGRADES = {
  sne: {
    n: 'Snekanoner',
    max: 3,
    k: 110,
    i:
      'Ny sne på løjpen hver nat, og den holder sig hvid i tøvejr. ' +
      'Trin 1 klarer almindeligt tø, trin 2 det meste af foråret og trin 3 det hele',
  },
  bred: { n: 'Bredere løjpe', max: 2, k: 100, i: '3 bredere trin for trin. Slides langsommere' },
  net: { n: 'Sikkerhedsnet', max: 1, k: 55, i: 'Mere end halverer antallet af fald' },
  arena: {
    n: 'Stævneudstyr',
    max: 1,
    k: 230,
    i: 'Startskur, målportal og tribune, så du kan holde stævner her',
  },
  puk: {
    n: 'Pukkelpist',
    max: 2,
    k: 75,
    i: 'Pukler i højre side af løjpen, så resten stadig er glat. Trin 2 er næsten hele vejen ned',
  },
  park: { n: 'Funpark', max: 2, k: 130, i: 'Hop og rails på løjpen. De øvede elsker det' },
  lys: { n: 'Lys til aftenski', max: 1, k: 85, i: 'Løjpen holder åbent til kl. 20. Liften skal også have lys' },
};

PISTE_UPGRADES.hegn = {
  n: 'Lavinehegn',
  max: 1,
  k: 150,
  i: 'Hegn oven over løjpen, så laviner ikke kan lukke den',
};

PISTE_UPGRADES.bred.i = 'Mere plads. Slides langsommere';

// Opgraderinger til bygninger
// De udvidelser, man kan købe til bygninger.
const BUILDING_UPGRADES = {
  etage: { n: 'Ekstra etage', max: 3, k: 0.45, i: '40 % flere senge pr. etage' },
  std: { n: 'Finere værelser', max: 2, k: 0.3, i: '20 % højere pris og gladere gæster' },
  morgen: { n: 'Morgenbuffet', max: 1, k: 0.2, i: 'Gæsterne starter dagen mætte. Giver ekstra indtjening' },
  spa: { n: 'Wellness og pool', max: 1, k: 0.4, i: 'Løfter humøret hver nat' },
  plads: { n: 'Flere pladser', max: 2, k: 0.4, i: '50 % flere gæster ad gangen' },
  redder: {
    n: 'Flere reddere',
    max: 4,
    k: 0.5,
    i: '2 reddere og 2 snescootere mere. De bliver ansat med det samme',
  },
  scoot: { n: 'Hurtigere snescootere', max: 2, k: 0.4, i: '35 % hurtigere fremme' },
  klinik: { n: 'Lægeklinik', max: 1, k: 1.5, i: 'En ny fløj med læge. Lettere skader klares på stedet' },
  heli: {
    n: 'Redningshelikopter',
    max: 1,
    k: 4,
    i: 'Med egen landingsplads. Henter de alvorligt skadede på få sekunder',
  },
  senge: { n: 'Flere senge', max: 2, k: 0.3, i: '3 patienter mere ad gangen' },
  amb: { n: 'Flere sneambulancer', max: 2, k: 0.2, i: 'Henter flere patienter på stationerne ad gangen' },
};

BUILDING_UPGRADES.maskine = {
  n: 'Pistemaskiner',
  max: 5,
  k: 0.7,
  i: 'Den første fulgte med garagen. Hver maskine når op til 4.000 m løjpe på en nat og skal bruge 3 førere',
  // Den maskine, der følger med, tælles med i panelet, så tallet er det, man har i alt
  med: 1,
};

BUILDING_UPGRADES.dæk = { n: 'Etage mere', max: 2, k: 1.2, i: '21 pladser mere oven på' };

// Hvilke udvidelser hver slags bygning kan få.
const UPGRADES_BY_BUILDING = {
  parkering: ['dæk'],
  hytte: ['etage', 'std', 'morgen'],
  hotel: ['etage', 'std', 'morgen', 'spa'],
  grand: ['etage', 'std', 'morgen', 'spa'],
  garage: ['maskine'],
  redning: ['redder', 'scoot'],
  hospital: ['senge', 'amb', 'redder', 'heli'],
  ...Object.fromEntries(
    ['cafe', 'restaurant', 'bar', 'bageri', 'butik', 'leje', 'skole', 'toilet'].map((k) => [k, ['plads']]),
  ),
};

// Antal senge i en bygning med de ekstra etager talt med.
const bedsOf = (b) => Math.floor((BUILDING_TYPES[b.t].beds || 0) * (1 + 0.4 * (b.up.etage || 0)));

// Hvor mange gæster en bygning har plads til med udvidelser.
const capacityOf = (b) =>
  Math.floor((BUILDING_TYPES[b.t].cap || 0) * (1 + 0.5 * ((b.up.plads || 0) + (b.up.senge || 0))));

// Hvor mange reddere en redningsstation eller et hospital skal bruge.
const rescueCrewSize = (b) => 2 + 2 * (b.up.redder || 0);

// Skader: let, middel, alvorlig
// Navne på de tre grader af skader.
const INJURY_NAMES = ['', 'Let skade', 'Middel skade', 'Alvorlig skade'];

// Farver til de tre grader af skader.
const INJURY_COLORS = ['#1c6fd0', '#f0b323', '#e8791c', '#d3222c'];

// Prisen på en opgradering af en bygning, lift eller løjpe.
const upgradeCost = (o, k) =>
  o.kind === 'b'
    ? Math.max(
        2,
        Math.round(
          (o.t === 'hospital' && k === 'redder'
            ? 15e3
            : o.t === 'hospital' && k === 'heli'
              ? 12e4
              : BUILDING_TYPES[o.t].c * BUILDING_UPGRADES[k].k) / 500,
        ),
      ) * 500
    : o.kind === 'lift'
      ? Math.max(2, Math.round((LIFT_TYPES[o.type].base * LIFT_UPGRADES[k].k) / 500)) * 500
      : Math.max(4, Math.round((o.len * PISTE_UPGRADES[k].k) / 500)) * 500;

// Hvad alle købte opgraderinger på en ting har kostet i alt.
const upgradeTotal = (o) => Object.entries(o.up || {}).reduce((a, [k, n]) => a + n * upgradeCost(o, k), 0);

// Om liften har lys og fører til en løjpe med lys til aftenski.
const hasNightLights = (l) => !!l.up?.lys && !!l.runs?.some((p) => p.up.lys);

// Hvornår liften lukker. 0 betyder lukket af vind eller sne.
const liftClosingHour = (l) => (l.vindluk || l.sne > 0 ? 0 : hasNightLights(l) ? 20.2 : 16.8);

// De tre sværhedsgrader og pengene, man starter med.
const GAME_MODES = {
  fri: { n: 'Uendelige penge', i: 'Byg løs uden at tænke på økonomi', start: 1e6 },
  let: { n: 'Afslappet', i: 'Du kan ikke gå konkurs. Banken hjælper, hvis kassen er tom', start: 300e3 },
  svær: { n: 'Realistisk', i: 'Højere udgifter, og du kan gå konkurs', start: 170e3 },
};

// Vejrtyperne med navn, ikon, temperatur og virkning på antallet af gæster.
const WEATHER_TYPES = {
  sol: { n: 'Sol', ic: 'sun', a: 1.15, t: -3 },
  sky: { n: 'Overskyet', ic: 'cloud', a: 1, t: -4 },
  sne: { n: 'Snevejr', ic: 'snow', a: 0.9, t: -6 },
  blæst: { n: 'Blæst', ic: 'wind', a: 0.7, t: -8 },
  storm: { n: 'Snestorm', ic: 'wind', a: 0.5, t: -12 },
  tø: { n: 'Tøvejr', ic: 'rain', a: 0.65, t: 5 },
  regn: { n: 'Regn', ic: 'rain', a: 0.65, t: 12 },
};

// Om det sner eller er snestorm lige nu.
const isSnowing = () => state.wx === 'sne' || state.wx === 'storm';

// Om det blæser eller er snestorm lige nu.
const isWindy = () => state.wx === 'blæst' || state.wx === 'storm';

// Vinden i meter i sekundet time for time. Den topper på et bestemt tidspunkt, så man kan planlægge efter den
// Regner ud, hvor mange meter i sekundet det blæser på et bestemt tidspunkt.
function windSpeed(h = state.h, d = state.day, wx = state.wx) {
  const [a, b] = { sol: [2, 3], sky: [3, 4], sne: [5, 5], blæst: [9, 13], storm: [11, 16], tø: [4, 4] }[
    wx
  ] || [3, 3];
  const top = 9.5 + hash(d, 7, 3) * 5.5;
  const br = 1.5 + hash(d, 8, 3) * 1.7;
  return Math.max(
    0,
    a +
      b * (0.75 + 0.5 * hash(d, 9, 3)) * Math.exp(-(((h - top) / br) ** 2)) +
      a * 0.12 * (Math.sin(h * 5 + d) + 0.7 * Math.sin(h * 11.3)),
  );
}

// Hvor meget vind hver slags lift kan holde til.
const WIND_TOLERANCE = { mat: 99, funi: 99, drag: 28, chair: 16, gondola: 20, tram: 24 };

// Høje toppe er mere udsatte, så de lifte lukker først
// Den vind, hvor en bestemt lift må stoppe. Høje toppe tåler mindre.
const windLimit = (l) => {
  const t = LIFT_TYPES[l.type];
  return (
    ((t.k === 'gondola' && t.span ? 26 : WIND_TOLERANCE[t.k]) + (l.up.vind ? 6 : 0)) /
    (1 + 0.3 * clamp(heightAt(...l.b) / Math.max(60, startAreaTop), 0, 1.3))
  );
};

// Finder dagens hårdeste vind og de lifte, der nok må lukke.
function windForecast(d = state.day, wx = state.wx) {
  let v = 0;
  let top = 0;
  const luk = state.lifts.filter((l) => !l.trods).map((l) => ({ l, a: 0, b: 0 }));
  for (let h = 8; h <= 20; h += 0.25) {
    const x = windSpeed(h, d, wx);
    if (x > v) {
      v = x;
      top = h;
    }
    for (const q of luk) {
      if (x > windLimit(q.l)) {
        if (!q.a) {
          q.a = h;
        }
        q.b = h;
      }
    }
  }
  return { v, top, luk: luk.filter((q) => q.a) };
}

// Skriver et klokkeslæt som en hel time.
const formatHour = (h) => String(Math.round(h));

// Skriver vindudsigten som en sætning til spilleren.
const forecastText = (p) =>
  p.luk.length
    ? `${p.luk.map((q) => q.l.name).join(', ')} lukker nok kl. ${formatHour(Math.min(...p.luk.map((q) => q.a)))}-${formatHour(Math.max(...p.luk.map((q) => q.b)) + 0.5)}`
    : 'Alle lifte kan køre';

// Tæller ned til næste gang, vinden bliver tjekket.
let windCheckTimer = 0;

// Stopper og starter lifte efter vinden og giver besked om det.
function checkWind(dt) {
  windCheckTimer -= dt;
  if (windCheckTimer > 0) {
    return;
  }
  windCheckTimer = 0.5;
  const wind = windSpeed();
  const stopped = [];
  const reopened = [];
  for (const l of state.lifts) {
    const limit = windLimit(l);
    const wasClosed = !!l.vindluk;
    l.uro = !!l.trods && wind > limit;
    l.vindluk = wind > (wasClosed ? limit - 1.5 : limit) && (!l.trods || wind > limit + 5);
    if (l.vindluk !== wasClosed && state.h > 8 && state.h < 20) {
      (l.vindluk ? stopped : reopened).push(l.name);
    }
  }
  if (!playing || speed > 2) {
    return;
  }
  if (stopped.length) {
    toast(`Vinden er ${formatNumber(wind)} m/s. ${stopped.join(', ')} holder stille`, 'bad');
  } else if (reopened.length && !state.lifts.some((l) => l.vindluk)) {
    toast('Vinden har lagt sig. Lifterne kører igen');
  }
}

// Ugedagene forkortet.
const DAYS = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'];

// Navne, som nye løjper får efter tur.
const PISTE_NAMES = [
  'Rævesporet',
  'Måneskin',
  'Solsiden',
  'Hanekammen',
  'Ulvekløften',
  'Morgenturen',
  'Tyrolerstien',
  'Isbjørnen',
  'Snehvide',
  'Ørnereden',
  'Kælkebakken',
  'Lynet',
  'Den lange',
  'Stjerneskud',
  'Gemsen',
  'Troldespring',
  'Vinterglæde',
  'Fjeldrypen',
];

// Navne, som nye lifte får efter tur.
const LIFT_NAMES = [
  'Bjørn',
  'Gemse',
  'Ørn',
  'Hare',
  'Los',
  'Falk',
  'Elg',
  'Ræv',
  'Ravn',
  'Hermelin',
  'Jærv',
  'Mår',
];

// Fornavne til gæster og ansatte.
const FIRST_NAMES = [
  'Anna',
  'Lars',
  'Mette',
  'Jonas',
  'Freja',
  'Emil',
  'Ida',
  'Oliver',
  'Sofie',
  'Noah',
  'Karen',
  'Hans',
  'Greta',
  'Lukas',
  'Maja',
  'Erik',
  'Astrid',
  'Felix',
  'Nora',
  'Klaus',
  'Signe',
  'Viktor',
  'Ella',
  'Bo',
];

// Det, gæsterne siger, når noget er galt.
const COMPLAINTS = {
  kø: 'Der er for lang kø ved liften',
  blæs: 'Lifterne holder stille i blæsten',
  uro: 'Liften svajede helt vildt i blæsten',
  mad: 'Jeg kan ikke finde noget at spise',
  dyrmad: 'Maden er alt for dyr',
  toilet: 'Hvor er toilettet?',
  seng: 'Der er ingen ledige senge',
  svær: 'Løjperne er for svære til mig',
  let: 'Løjperne er for nemme til mig',
  sne: 'Løjpen er slidt og isnet',
  dyr: 'Liftkortet er dyrt',
  ned: 'Liften står stille!',
  leje: 'Jeg kan ikke leje ski her',
  fuld: 'Der er fyldt op alle steder',
  hjælp: 'Jeg faldt, og hjælpen var længe om at komme',
  park: 'Vi ledte længe efter en p-plads',
  kneb: 'Alt det ekstra er blevet for dyrt',
  hurtig: 'Folk med hurtigkort springer køen over',
};

// Det, gæsterne siger, når de er glade.
const PRAISE_LINES = [
  'Sikke en udsigt!',
  'Det var en fantastisk tur',
  'Endnu en tur!',
  'Sneen er perfekt i dag',
];
