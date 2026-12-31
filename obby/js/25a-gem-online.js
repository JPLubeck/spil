/*
  Gem online: fortæller synk.js, hvad der hører til spillerens fremskridt, og lægger det sammen fra to enheder.
  Lyd, taster og valg i lobbyen hører til enheden og bliver ikke sendt.
*/

// Navnene på det, der sendes. De svarer til navnene i browseren uden "himmelhop." foran.
const WORLD_NUMBERS = Array.from({ length: OWN_WORLD }, (_, w) => w);
const MAX_KEYS = ['peak', 'done50', 'coPeak', 'wallet', 'gemW', ...WORLD_NUMBERS.flatMap((w) => ['peakL' + w, 'doneL' + w])];
const TIME_KEYS = ['best', 'best50'];
const RUN_KEYS = ['run', ...WORLD_NUMBERS.map((w) => 'runL' + w)];
const SET_KEYS = ['found', 'own', 'openL'];
const LAST_KEYS = ['coLast', 'nmLast'];
const OUTFIT_KEYS = Object.keys(avatar);
const PROGRESS_KEYS = [
  ...MAX_KEYS,
  ...TIME_KEYS,
  ...RUN_KEYS,
  ...SET_KEYS,
  ...LAST_KEYS,
  ...OUTFIT_KEYS,
  'gemGot',
  'works',
].sort();

const cloudSave = lavOnline('obby');

// Alt fremskridt som tekst, altid i samme rækkefølge.
const packProgress = () => {
  const o = {};
  for (const k of PROGRESS_KEYS) {
    const v = store.get(k, null);
    if (v !== null) {
      o[k] = v;
    }
  }
  return JSON.stringify(o);
};

// Lægger egne baner fra to enheder sammen. Har de samme navn, men er forskellige, beholdes begge.
function mergeCourses(here, there) {
  const result = [...there];
  for (const w of here) {
    const same = result.find((q) => JSON.stringify(q.p) === JSON.stringify(w.p));
    if (same) {
      same.done = same.done || w.done;
    } else {
      result.push(result.some((q) => q.n === w.n) ? { ...w, n: w.n.slice(0, 17) + ' (kopi)' } : w);
    }
  }
  return result;
}

// Er der spillet på to enheder hver for sig, beholdes det bedste fra begge, så ingen mister noget.
function mergeProgress(here, there, newDevice) {
  const o = { ...here, ...there };
  for (const k of MAX_KEYS) {
    if (k in o) {
      o[k] = Math.max(+here[k] || 0, +there[k] || 0);
    }
  }
  for (const k of TIME_KEYS) {
    if (k in here && k in there) {
      o[k] = Math.min(here[k], there[k]);
    }
  }
  for (const k of RUN_KEYS) {
    if (here[k] && (here[k].cp || 0) > (there[k]?.cp ?? -1)) {
      o[k] = here[k];
    }
  }
  for (const k of SET_KEYS) {
    if (k in o) {
      o[k] = { ...there[k] };
      for (const i in here[k]) {
        o[k][i] = Math.max(+here[k][i] || 0, +o[k][i] || 0);
      }
    }
  }
  if (!newDevice) {
    for (const k of [...LAST_KEYS, ...OUTFIT_KEYS]) {
      if (k in here) {
        o[k] = here[k];
      }
    }
  }
  o.gemGot = [...new Set([...(there.gemGot || []), ...(here.gemGot || [])])];
  o.works = mergeCourses(here.works || [], there.works || []);
  return o;
}

// Læser fremskridtet fra browseren igen og viser det på forsiden.
function reloadProgress() {
  highestCourse = store.get(peakKey(), 0);
  highestCoopCourse = store.get('coPeak', 0);
  foundCrystalCourses = store.get('found', {});
  takenCrystals = new Set(store.get('gemGot', []));
  crystalWallet = store.get('gemW', 0);
  starWallet = store.get('wallet', 0);
  ownedItems = store.get('own', {});
  openedWorlds = store.get('openL', {});
  ownCourses = store.get('works', []).filter(isValidCourse);
  for (const [k, , names] of WARDROBE) {
    const v = store.get(k, avatar[k]);
    if (names[v] !== undefined) {
      avatar[k] = v;
    }
  }
  wearOutfit(avatar);
  updateWardrobe();
  updateWallets();
  if (mode === 'menu') {
    showScreen('menu');
  }
}

const synk = lavSynk(cloudSave, 'himmelhop.online', {
  pladser: ['fremskridt'],
  laes: packProgress,
  modtag(slot, text, info) {
    let there;
    try {
      there = JSON.parse(text);
    } catch {
      return false;
    }
    const o = info.alene ? mergeProgress(JSON.parse(packProgress()), there, info.foerste) : there;
    for (const k of PROGRESS_KEYS) {
      if (k in o || store.get(k, null) !== null) {
        store.set(k, o[k] ?? null);
      }
    }
    return true;
  },
  // Kun på forsiden, så intet skifter midt i en bane.
  rolig: () => mode === 'menu',
  efter: reloadProgress,
  besked: () => `Du er nået til bane ${store.get('peak', 0) + 1} i Himlen og har ${starWallet} stjerner.`,
});

// Hver gang fremskridt gemmes i browseren, sendes det lidt efter.
store.changed = (k) => {
  if (PROGRESS_KEYS.includes(k)) {
    synk.snart();
  }
};

const updateOnlineButton = () => {
  byId('gemO').textContent = cloudSave.til ? 'Gem online: ' + cloudSave.navn : 'Gem online';
};

byId('gemO').onclick = () => {
  synk.vindue();
};

// Når vinduet lukkes, vises spillernavnet på knappen.
cloudSave.lukket = updateOnlineButton;

updateOnlineButton();
