/*
  Gem online: fortæller synk.js, hvordan de fem karrierer og det egne hold gemmes og hentes.
  Lyd, taster og valg i menuen hører til enheden og bliver ikke sendt.
*/

// Teksten med alle felter i alfabetisk orden, så to enheder altid skriver det samme på samme måde.
const sortedJson = (o) =>
  JSON.stringify(o, (k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort((a, b) => (a[0] < b[0] ? -1 : 1)))
      : v,
  );

const CAREER_SLOTS = [0, 1, 2, 3, 4].map((i) => 'spil' + i);

// Er sand, når den åbne karriere er skiftet ud med en nyere.
let careerReplaced = false;

const gamesPlayed = (o) => (o.rec || []).reduce((a, b) => a + b, 0);

// Det egne hold til Kamp, Straffe og Træner. Der er kun ét, så det, der har spillet flest kampe, vinder.
function receiveOwnTeam(text, info) {
  const o = JSON.parse(text || 'null');
  if (!o || !Array.isArray(o.own) || (info.alene && gamesPlayed(state) > gamesPlayed(o))) {
    return true;
  }
  state.own = o.own;
  state.ownX = o.ownX;
  state.rec = o.rec || [0, 0, 0];
  state.best = o.best;
  if (state.who === 'own') {
    state.sq = state.own;
    applyTeamSetup(state.ownX);
  }
  return true;
}

// En karriere. Er der spillet videre på to enheder, flytter den herfra over på en tom plads.
function receiveCareer(i, text, info) {
  const isOpen = state.who === 'car' && state.slot === i;
  if (!text) {
    // Slettet på en anden enhed. Er den åben eller spillet videre her, beholdes den.
    if (!info.alene && !isOpen) {
      state.slots[i] = null;
      state.sat[i] = 0;
      if (state.slot === i) {
        state.car = null;
      }
    }
    return true;
  }
  const c = JSON.parse(text);
  if (c?.v !== 2) {
    return false;
  }
  if (info.alene) {
    const free = CAREER_SLOTS.findIndex((s, j) => !state.slots[j] && !info.optaget(s));
    if (free < 0) {
      return false;
    }
    state.slots[free] = state.slots[i];
    state.sat[free] = Date.now();
    if (state.slot === i) {
      state.slot = free;
    }
  } else if (state.slot === i) {
    state.car = c;
    if (isOpen) {
      // Så lægger syncSquad ikke den gamle trup ind i den nye karriere.
      state.who = 'tmp';
      careerReplaced = true;
    }
  }
  state.slots[i] = c;
  state.sat[i] = info.tid;
  return true;
}

const synk = lavSynk(cloudSave, 'maalstorm-online', {
  pladser: ['hold', ...CAREER_SLOTS],
  laes(slot) {
    if (slot === 'hold') {
      return state.at ? sortedJson({ own: state.own, ownX: state.ownX, rec: state.rec, best: state.best }) : null;
    }
    const i = CAREER_SLOTS.indexOf(slot);
    return state.slots[i] ? JSON.stringify(state.slots[i]) : state.sat[i] ? '' : null;
  },
  modtag(slot, text, info) {
    try {
      return slot === 'hold' ? receiveOwnTeam(text, info) : receiveCareer(CAREER_SLOTS.indexOf(slot), text, info);
    } catch {
      return false;
    }
  },
  // Kun i menuen eller klubben, og ikke mens et vindue er åbent. Listen over karrierer må gerne være åben.
  rolig: () =>
    !online && (!byId('menu').hidden || !byId('hub').hidden) && (byId('mod').hidden || !!byId('modB').querySelector('.sl')),
  efter() {
    state.at = state.at || Date.now();
    try {
      localStorage.setItem('maalstorm', packLocalSave());
    } catch {}
    const listOpen = !byId('mod').hidden;
    if (!byId('hub').hidden) {
      showHub();
      if (careerReplaced) {
        showModal('Klubben er opdateret', '<p>Det nyeste er hentet fra din anden enhed.</p>');
      }
    } else {
      showTeamEditor(1);
      showMenu();
      if (listOpen) {
        showCareerSlots();
      }
    }
    careerReplaced = false;
  },
  besked() {
    const n = state.slots.filter(Boolean).length;
    return n === 1 ? 'Du har 1 gemt karriere.' : `Du har ${n} gemte karrierer.`;
  },
});

const updateOnlineButton = () => {
  byId('gemO').textContent = cloudSave.til ? 'Gem online: ' + cloudSave.navn : 'Gem online';
};

byId('gemO').onclick = () => {
  synk.vindue();
};

// Når vinduet lukkes, vises spillernavnet på knappen.
cloudSave.lukket = updateOnlineButton;

updateOnlineButton();
