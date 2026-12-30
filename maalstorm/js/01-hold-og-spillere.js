/*
  Holdene: bane, opstillinger, modstandere, spillertyper og nye spillere.

  En spillers felter:
    n = navn, no = nummer, ty = type, a = de seks evner, cap = point i alt, pot = højeste styrke, fit = frisk,
    inj = skadet i dage, mor = humør, g = mål, as = oplæg, ap = kampe, h = højde, hs = frisure, hc = hårfarve.
  Evnerne i a: fart, skud, aflevering, dribling, forsvar og redning.
*/

// Målstorm: hold, kampmotor og straffespark
// Finder et element på siden ud fra dets id.
const byId = (i) => document.getElementById(i);
const random = Math.random;

// Holder et tal mellem en mindste og en største værdi.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const distance = Math.hypot;

// Spilleren har bedt om færre bevægelser i sin computers indstillinger.
const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;

// Bane, opstillinger og hold
// Banens mål. Længden er langs x, og bredden er langs y.
const PITCH_LENGTH = 1700;
const PITCH_WIDTH = 1100;
const MID_Y = PITCH_WIDTH / 2;
const GOAL_HALF_WIDTH = 78;
const CROSSBAR_HEIGHT = 50;
const PENALTY_BOX_DEPTH = 230;
const PENALTY_BOX_HALF_WIDTH = 290;
const SHIRT_PATTERNS = ['Ensfarvet', 'Striber', 'Halveret', 'Bånd'];

// Fire forsvarsspillere, som flere opstillinger deler.
const BACK_FOUR = [
  [0.2, 0.13],
  [0.14, 0.37],
  [0.14, 0.63],
  [0.2, 0.87],
];

// Pladser for de ti markspillere: hvor langt fremme (0-1) og hvor på tværs (0-1).
const FORMATIONS = {
  '4-3-3': [...BACK_FOUR, [0.4, 0.5], [0.5, 0.28], [0.5, 0.72], [0.8, 0.15], [0.86, 0.5], [0.8, 0.85]],
  '4-4-2': [...BACK_FOUR, [0.52, 0.13], [0.43, 0.38], [0.43, 0.62], [0.52, 0.87], [0.84, 0.38], [0.84, 0.62]],
  '4-2-3-1': [...BACK_FOUR, [0.36, 0.37], [0.36, 0.63], [0.66, 0.15], [0.64, 0.5], [0.66, 0.85], [0.87, 0.5]],
  '3-5-2': [
    [0.15, 0.27],
    [0.13, 0.5],
    [0.15, 0.73],
    [0.46, 0.1],
    [0.38, 0.5],
    [0.54, 0.34],
    [0.54, 0.66],
    [0.46, 0.9],
    [0.84, 0.38],
    [0.84, 0.62],
  ],
  '5-3-2': [
    [0.21, 0.1],
    [0.14, 0.3],
    [0.12, 0.5],
    [0.14, 0.7],
    [0.21, 0.9],
    [0.48, 0.27],
    [0.4, 0.5],
    [0.48, 0.73],
    [0.83, 0.38],
    [0.83, 0.62],
  ],
};

// Modstanderhold: navn, to trøjefarver og mønster.
const RIVALS = [
  ['Fjordens Lyn', '#1b4fd8', '#ffffff', 0],
  ['Bakkens Bisser', '#7a1fa2', '#ffd93b', 1],
  ['Skovens Ulve', '#1d1d1d', '#9be15d', 3],
  ['Havnens Hajer', '#00a6b4', '#ffffff', 2],
  ['Månens Stjerner', '#f4f4f4', '#d6249f', 3],
  ['Klitby Boldklub', '#ffd021', '#17191c', 1],
  ['Åens Oddere', '#2e7d4f', '#ffffff', 0],
  ['Mosens Hejrer', '#8fc1ea', '#1c2f5c', 3],
  ['Stenhøj IF', '#8a1c2b', '#f3e3c3', 2],
  ['Nordvinden', '#0f2a52', '#ff7a2f', 3],
  ['Vestens Vikinger', '#c8102e', '#17191c', 1],
  ['Søby Svaner', '#ffffff', '#1b4fd8', 0],
  ['Tordenby FC', '#4a2bbf', '#ffffff', 1],
  ['Engens Harer', '#6fbf3a', '#ffffff', 2],
  ['Kobberkøbing', '#b4622d', '#ffffff', 0],
  ['Isbjergets IK', '#d9f3ff', '#1b4fd8', 1],
];

const SKILL_NAMES = ['Fart', 'Skud', 'Aflevering', 'Dribling', 'Forsvar', 'Redning'];

// Spillertyper med tal for fart, skud, aflevering, dribling, forsvar og redning.
const PLAYER_TYPES = {
  Allround: [62, 62, 62, 62, 62, 20],
  Lynhurtig: [85, 60, 50, 70, 45, 20],
  Skarpskytte: [65, 88, 52, 65, 40, 20],
  Playmaker: [58, 58, 88, 66, 40, 20],
  Mur: [62, 38, 60, 50, 90, 30],
  Målmand: [52, 35, 58, 35, 65, 85],
};

const SKIN_COLORS = ['#f6d3b3', '#e3ae84', '#bd8053', '#8a5634', '#5a3720'];

const HAIR_COLORS = ['#17120f', '#4a2c17', '#8a4a1f', '#d8a748', '#b5371f', '#d9d9d9', '#2f6fe0', '#e04fa0'];
const HAIR_STYLES = ['Kort', 'Krøller', 'Langt', 'Skaldet', 'Hestehale', 'Hanekam'];
const BOOT_COLORS = ['#f4f4f4', '#17191c', '#e8361c', '#ffd93b', '#19b7ff', '#e04fa0'];
const randomInt = (a, b) => a + Math.floor(random() * (b - a + 1));
const randomItem = (a) => a[(random() * a.length) | 0];

const FIRST_NAMES = [
  'Bo',
  'Rask',
  'Knud',
  'Gorm',
  'Skjold',
  'Ulf',
  'Sejr',
  'Eske',
  'Frej',
  'Balder',
  'Ask',
  'Hroar',
  'Ravn',
  'Lynge',
  'Holger',
  'Troels',
  'Vidar',
  'Sten',
  'Malthe',
  'Emil',
  'Noah',
  'Oskar',
  'Karlo',
  'Elias',
  'August',
  'Victor',
  'Anton',
  'Theo',
  'Arthur',
  'Magnus',
  'Silas',
  'Valdemar',
  'Konrad',
  'Tobias',
  'Sylvester',
  'Hjalte',
  'Birk',
  'Mikkel',
];

const LAST_NAMES = [
  'Lund',
  'Bæk',
  'Krogh',
  'Dahl',
  'Holm',
  'Skov',
  'Vang',
  'Friis',
  'Toft',
  'Bjerg',
  'Kjær',
  'Lind',
  'Møller',
  'Brandt',
  'Juhl',
  'Høj',
  'Winther',
  'Ager',
  'Damgaard',
  'Ravn',
];
let nextId = Date.now() % 1e9;

// En af spillerens egne spillere.
const createOwnPlayer = (n, no, ty, skin, hs, hc, boot, h = 1) => ({
  id: nextId++,
  n,
  no,
  ty,
  a: [...PLAYER_TYPES[ty]],
  cap: 330,
  skin,
  hs,
  hc,
  boot,
  h,
  g: 0,
  as: 0,
  ap: 0,
  age: 20,
  pot: 92,
  fit: 100,
  inj: 0,
  own: true,
});

// Laver en tilfældig spiller af en bestemt type og styrke.
function generatePlayer(type, factor, age) {
  const p = createOwnPlayer(
    randomItem(FIRST_NAMES)[0] + '. ' + randomItem(LAST_NAMES),
    randomInt(2, 40),
    type,
    (random() * 5) | 0,
    (random() * 6) | 0,
    (random() * 6) | 0,
    (random() * 6) | 0,
    0.95 + random() * 0.12,
  );
  p.own = false;
  p.age = age || randomInt(18, 33);
  p.a = p.a.map((v) => clamp(Math.round(v * factor + random() * 10 - 5), 12, 99));
  p.cap = p.a.reduce((a, b) => a + b, 0);
  const strength = naturalStrength(p);
  p.pot = clamp(Math.round(strength + Math.max(0, (27 - p.age) * (1 + random() * 1.6))), strength, 97);
  return p;
}

// Den plads på holdet, en spillertype hører til.
const naturalPosition = (ty) =>
  ty === 'Målmand'
    ? 'Målmand'
    : ty === 'Mur'
      ? 'Forsvar'
      : ty === 'Playmaker' || ty === 'Allround'
        ? 'Midtbane'
        : 'Angreb';

// Plads på holdet ud fra nummer i truppen: 0 er målmand, over 10 er bænken.
const positionOfSlot = (i) => {
  if (i === 0) {
    return 'Målmand';
  }
  if (i > 10) {
    return 'Bænk';
  }
  const x = FORMATIONS[state.tac.f][i - 1][0];
  return x < 0.3 ? 'Forsvar' : x < 0.72 ? 'Midtbane' : 'Angreb';
};

// Hvor meget hver evne tæller på de forskellige pladser.
const POSITION_WEIGHTS = {
  Målmand: [0.1, 0, 0.15, 0, 0.05, 0.7],
  Forsvar: [0.2, 0.05, 0.2, 0.1, 0.45, 0],
  Midtbane: [0.15, 0.1, 0.4, 0.25, 0.1, 0],
  Angreb: [0.25, 0.4, 0.1, 0.25, 0, 0],
};

// Samlet styrke på en bestemt plads.
const strengthAt = (p, g) => Math.round(p.a.reduce((s, v, k) => s + v * POSITION_WEIGHTS[g][k], 0));
const naturalStrength = (p) => strengthAt(p, naturalPosition(p.ty));

const strengthInSlot = (p, i) =>
  strengthAt(p, POSITION_WEIGHTS[positionOfSlot(i)] ? positionOfSlot(i) : naturalPosition(p.ty));

// Det hold, man begynder med.
const startingSquad = () => [
  createOwnPlayer('Viggo', 1, 'Målmand', 0, 0, 1, 1),
  createOwnPlayer('Bjørn', 4, 'Mur', 1, 2, 3, 1, 1.05),
  createOwnPlayer('Storm', 5, 'Mur', 3, 0, 0, 0),
  createOwnPlayer('Aksel', 10, 'Playmaker', 0, 1, 2, 3),
  createOwnPlayer('Loke', 7, 'Lynhurtig', 2, 5, 0, 4, 0.95),
  createOwnPlayer('Falk', 19, 'Skarpskytte', 1, 0, 3, 2),
];

const FILL_TYPES = [
  'Målmand',
  'Mur',
  'Mur',
  'Mur',
  'Mur',
  'Playmaker',
  'Allround',
  'Allround',
  'Playmaker',
  'Lynhurtig',
  'Skarpskytte',
  'Lynhurtig',
];
