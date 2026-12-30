/*
  Tøjet på forsiden: hvad der findes, hvad det koster, og hvad figuren har på.
*/

const COLOR_NAMES = [
  'Rød',
  'Orange',
  'Gul',
  'Grøn',
  'Turkis',
  'Blå',
  'Lilla',
  'Lyserød',
  'Hvid',
  'Mint',
  'Fersken',
  'Mørkelilla',
];
const SHOE_COLORS = ['#2b1a5a', ...SKIN_COLORS.slice(0, 9)];
const SHOE_NAMES = ['Mørk', ...COLOR_NAMES.slice(0, 9)];

// Tøjskabet: gemt navn, dansk navn, ting og eventuelt farver.
const WARDROBE = [
  ['col', 'Farve', COLOR_NAMES, SKIN_COLORS],
  ['pat', 'Mønster', PATTERNS],
  ['hat', 'Hat', HATS],
  ['gla', 'Briller', GLASSES],
  ['fac', 'Mund', FACES],
  ['bac', 'Ryg', BACK_ITEMS],
  ['sko', 'Sko', SHOE_NAMES, SHOE_COLORS],
  ['tra', 'Spor', ['Intet', 'Konfetti', 'Regnbue']],
  ['pet', 'Kæledyr', PETS],
];

// Ting, der købes med krystaller.
const CRYSTAL_PRICES = {
  hat: { 14: 8, 15: 15, 16: 8 },
  pat: { 7: 12, 8: 10 },
  bac: { 7: 14, 8: 16, 9: 12 },
  pet: { 1: 10, 2: 12, 3: 20 },
};

const crystalPrice = (category, item) => CRYSTAL_PRICES[category]?.[item] || 0;

// Priser i stjerner. 0 er gratis.
const STAR_PRICES = {
  col: [0, 0, 0, 0, 0, 0, 0, 0, 5, 8, 8, 8],
  pat: [0, 0, 6, 15, 10, 10, 8],
  hat: [0, 0, 0, 0, 6, 15, 12, 10, 5, 8, 8, 6, 6, 0],
  gla: [0, 8, 0, 8, 10, 12],
  fac: [0, 0, 3, 3, 6, 5],
  bac: [0, 8, 0, 15, 8, 15, 10],
  sko: [0, 0, 0, 0, 0, 3, 3, 3, 3, 5],
  tra: [0, 10, 20],
  pet: [0],
};

// Det, figuren har på. Tallene er pladser i listerne.
const avatar = { col: 7, pat: 0, hat: 2, gla: 0, fac: 0, bac: 0, sko: 0, tra: 0, pet: 0 };

for (const [k, , n] of WARDROBE) {
  const v = store.get(k, avatar[k]);
  if (n[v] !== undefined) {
    avatar[k] = v;
  }
}

// Det, spilleren har købt.
let ownedItems = store.get('own', null);

if (!ownedItems) {
  ownedItems = {};
  for (const k in avatar) {
    if (STAR_PRICES[k][avatar[k]]) {
      ownedItems[k + avatar[k]] = 1;
    }
  }
  store.set('own', ownedItems);
}

// Stjerner i pungen.
let starWallet = store.get('wallet', null);

if (starWallet === null) {
  starWallet = 10 + (store.get('run', null)?.stars || []).filter(Boolean).length;
  store.set('wallet', starWallet);
}

const ownsItem = (category, item) =>
  (!STAR_PRICES[category][item] && !crystalPrice(category, item)) || !!ownedItems[category + item];

const updateWallets = () => {
  document.querySelectorAll('.wal').forEach((e) => (e.textContent = starWallet));
  document.querySelectorAll('.gal').forEach((e) => (e.textContent = crystalWallet));
};

updateWallets();

let wardrobeTab = 'col';
let heroTurn = 0;
let heroTurnTarget = 0;

// Klæder figuren på.
function wearOutfit(clothes) {
  paintSkin(clothes.pat, SKIN_COLORS[clothes.col]);
  setHat(clothes.hat);
  setGlasses(clothes.gla);
  setFace(clothes.fac);
  setBackItem(clothes.bac);
  setPet(clothes.pet || 0);
  shoeMaterial.color.set(SHOE_COLORS[clothes.sko]);
}

// Klæder figuren på og gemmer det.
function saveOutfit() {
  wearOutfit(avatar);
  for (const k in avatar) {
    store.set(k, avatar[k]);
  }
}

// Tegner tøjskabet på forsiden.
function updateWardrobe() {
  byId('tabs').innerHTML =
    WARDROBE.map(
      ([k, n]) => `<button role="tab" id="tab-${k}" aria-selected="${k === wardrobeTab}">${n}</button>`,
    ).join('') + '<button id="tab-mix">Overrask mig</button>';
  const [k, , names, cols] = WARDROBE.find((w) => w[0] === wardrobeTab);
  byId('opts').innerHTML =
    names
      .map((n, i) =>
        !ownsItem(wardrobeTab, i)
          ? ''
          : cols
            ? `<button class="sw" id="opt-${i}" style="background:${cols[i]}"` +
              ` aria-label="${n}" aria-pressed="${i === avatar[k]}"></button>`
            : `<button class="hat" id="opt-${i}" aria-pressed="${i === avatar[k]}">${n}</button>`,
      )
      .join('') +
    (names.some((_, i) => !ownsItem(wardrobeTab, i))
      ? '<button class="hat more" id="opt-more">Flere i butikken</button>'
      : '');
}

byId('tabs').addEventListener('click', (e) => {
  const k = e.target.id?.slice(4);
  if (!k) {
    return;
  }
  if (k === 'mix') {
    for (const [q, , n] of WARDROBE) {
      const o = n.map((_, i) => i).filter((i) => ownsItem(q, i));
      avatar[q] = o[Math.floor(Math.random() * o.length)];
    }
    saveOutfit();
    player.sq = 0.3;
    heroTurnTarget = 0;
  } else {
    wardrobeTab = k;
    heroTurnTarget = k === 'bac' ? 2.6 : 0;
    byId('opts').scrollTop = 0;
  }
  updateWardrobe();
  byId(e.target.id)?.focus();
});

byId('opts').addEventListener('click', (e) => {
  if (e.target.id === 'opt-more') {
    openShop(wardrobeTab);
    return;
  }
  const m = /^opt-(\d+)$/.exec(e.target.id);
  if (!m) {
    return;
  }
  const y = byId('opts').scrollTop;
  avatar[wardrobeTab] = +m[1];
  saveOutfit();
  updateWardrobe();
  byId('opts').scrollTop = y;
  byId(e.target.id).focus({ preventScroll: true });
  player.sq = 0.3;
});

saveOutfit();

updateWardrobe();

canvas.addEventListener('pointermove', (e) => {
  if ((mode === 'menu' || mode === 'shop') && (e.buttons || e.pointerType === 'touch')) {
    heroTurnTarget = heroTurn = heroTurn + (e.movementX || 0) * 0.012;
  }
});
