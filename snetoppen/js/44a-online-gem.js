/*
  Holder de gemte spil ens på alle spillerens enheder. online.js taler med lageret, og her bestemmes, hvad der skal hvorhen.
  Browseren på enheden har altid en hel kopi, så spillet virker uden net.
  Har to enheder spillet videre hver for sig, bliver begge spil gemt, så intet går tabt.
*/

const online = lavOnline('snetoppen');

// Browserens navn for det, enheden ved om lageret.
const SYNC_KEY = 'snetoppen-online';

// Så ofte sendes spillet, mens man spiller, og lige efter man har bygget noget (millisekunder).
const UPLOAD_EVERY = 45e3;
const UPLOAD_SOON = 8e3;

// Så lidt spilletid må gå tabt uden at spørge, når en anden enhed er længere fremme (millisekunder).
const SMALL_REST = 60e3;

/*
  Det, enheden ved om hver plads i lageret:
  u er lagerets udgave, s er tidspunktet i spillet dér, p er udgaver, der er sendt uden svar endnu,
  b er de udgaver fra andre enheder, spillet bygger videre på, og j er medaljerne som tekst.
*/
let syncState = { k: '', t: {} };

try {
  syncState = JSON.parse(localStorage.getItem(SYNC_KEY)) || syncState;
} catch {}

let syncing = false;
let syncAgain = false;
let uploadTimer = 0;
let lastUpload = 0;
let lastSync = 0;

// Et spil, der er spillet videre på en anden enhed, mens det også er åbent her.
let saveConflict = null;

// Alle pladser, hvor der kan ligge et spil.
const allSlots = () => [...Object.keys(RESORTS).flatMap(slotsForResort), ...Object.keys(CAREER_LEVELS)];

const storeSyncState = () => {
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(syncState));
  } catch {}
};

// Det, enheden ved om en plads. Bruges en anden kode end sidst, begyndes der forfra.
const known = (slot) => {
  if (syncState.k !== online.noegle) {
    syncState = { k: online.noegle, t: {} };
  }
  return (syncState.t[slot] ||= { u: '', s: 0, p: [], b: [] });
};

// Medaljer, stjerner og køb som tekst, altid i samme rækkefølge.
const medalText = () => {
  const sorted = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  return JSON.stringify({ m: sorted(medals), st: sorted(starProfile.st), own: [...starProfile.own].sort() });
};

// Lægger medaljer fra en anden enhed sammen med dem, der er her.
function mergeMedals(o) {
  starProfile.st = { ...o.st, ...starProfile.st };
  starProfile.own = [...new Set([...(o.own || []), ...starProfile.own])].filter(
    (k) => SHOP_ITEMS[k] || k.startsWith('o:'),
  );
  for (const k in CAREER_LEVELS) {
    medals[k] = Math.max(medals[k] || 0, +o.m?.[k] || 0);
  }
  storeMedals();
}

// Skriver et spil fra lageret ned i browseren.
function storeCloudSave(slot, o) {
  delete deletedSaves[slot];
  localStorage.setItem(storageKey(slot), JSON.stringify(o));
  localStorage.setItem('snetoppen-slettet', JSON.stringify(deletedSaves));
}

// Sender én plads, hvis den er ændret siden sidst. Giver falsk, hvis en anden enhed er kommet først.
async function uploadSlot(slot, text) {
  const k = known(slot);
  const local = text ? null : readLocalSave(slot);
  const s = text ? Date.now() : local ? local.saved : -(deletedSaves[slot] || 0);
  if (!s || (text ? k.j === text : k.s === s)) {
    return true;
  }
  k.p = [...k.p, s].slice(-6);
  storeSyncState();
  try {
    k.u = await online.skriv(
      slot,
      { s, d: text || (local ? JSON.stringify(local) : ''), h: k.b.slice(-30).join() },
      k.u,
    );
    k.s = s;
    k.p = [];
    if (text) {
      k.j = text;
    }
    storeSyncState();
    return true;
  } catch (e) {
    if (e.message === 'konflikt') {
      return false;
    }
    throw e;
  }
}

// Sender alt det, der er ændret på denne enhed.
async function uploadChanges() {
  const hasMedals = Object.values(medals).some(Boolean) || Object.keys(starProfile.st).length || starProfile.own.length;
  let clear = !hasMedals || (await uploadSlot('medaljer', medalText()));
  for (const slot of allSlots()) {
    const k = known(slot);
    if (saveConflict?.slot === slot || k.full || (!readLocalSave(slot) && !(k.s > 0))) {
      continue;
    }
    clear = (await uploadSlot(slot)) && clear;
  }
  return clear;
}

// Henter det nye fra lageret og sender det nye herfra. Kan altid kaldes; den kører kun én ad gangen.
async function syncSaves() {
  if (!online.til || window.SAM) {
    return;
  }
  if (syncing) {
    syncAgain = true;
    return;
  }
  syncing = true;
  lastSync = Date.now();
  try {
    await downloadChanges();
    if (!(await uploadChanges())) {
      // En anden enhed gemte midt i det hele. Se efter en gang til.
      await downloadChanges();
      await uploadChanges();
    }
    lastUpload = Date.now();
  } catch {
  } finally {
    syncing = false;
  }
  if (syncAgain) {
    syncAgain = false;
    scheduleUpload(UPLOAD_SOON);
  }
}

// Sammenligner hver plads med lageret og vælger, hvad der skal ske.
async function downloadChanges() {
  saveConflict = null;
  byId('onlineV')?.remove();
  const key = online.noegle;
  const slots = allSlots();
  const seen = await online.hent([...slots, 'medaljer'], false);
  const wanted = [];
  for (const slot of [...slots, 'medaljer']) {
    const cloud = seen.get(slot);
    const k = known(slot);
    if (!cloud) {
      if (k.u) {
        delete syncState.t[slot];
      }
      continue;
    }
    // Vores egen udgave, som er nået frem, selv om vi ikke fik svar på det.
    if (k.u !== cloud.u && slot !== 'medaljer' && (k.p.includes(cloud.s) || cloud.s === readLocalSave(slot)?.saved)) {
      Object.assign(k, { u: cloud.u, s: cloud.s, p: [], b: cloud.h ? cloud.h.split(',').map(Number) : [] });
    }
    if (k.u !== cloud.u) {
      wanted.push(slot);
    }
  }
  const contents = await online.hent(wanted, true);
  if (window.SAM || online.noegle !== key) {
    return;
  }
  let changed = false;
  let reload = null;
  const isTaken = (slot) => readLocalSave(slot) || (contents.get(slot) || seen.get(slot))?.s > 0;
  for (const [slot, cloud] of contents) {
    const k = known(slot);
    if (slot === 'medaljer') {
      try {
        mergeMedals(JSON.parse(cloud.d));
      } catch {}
      Object.assign(k, { u: cloud.u, j: cloud.d });
      changed = true;
      continue;
    }
    const local = readLocalSave(slot);
    const isOpen = playing && state.slot === slot;
    // Den nyeste udgave, som både er her og i lageret. Alt derefter er kun spillet her.
    // Lageret bygger altid videre på det, det svarede ja til (k.s). Resten skal findes i dets liste over udgaver.
    const history = [...(cloud.h ? cloud.h.split(',').map(Number) : []), cloud.s];
    const shared = Math.max(0, k.s, ...[...k.p, local?.saved].filter((s) => history.includes(s)));
    const onlyHere = !!local && !(shared && local.saved - shared < (isOpen ? SMALL_REST / 3 : SMALL_REST));
    const accept = () => {
      Object.assign(k, { u: cloud.u, s: cloud.s, p: [], b: history });
      delete k.full;
    };
    if (cloud.s < 0) {
      // Slettet på en anden enhed. Er der spillet videre her, beholdes spillet.
      if (local && !onlyHere && !isOpen) {
        deletedSaves[slot] = Math.max(-cloud.s, local.saved);
        localStorage.removeItem(storageKey(slot));
        localStorage.setItem('snetoppen-slettet', JSON.stringify(deletedSaves));
        changed = true;
      }
      accept();
      continue;
    }
    let o = null;
    try {
      o = JSON.parse(cloud.d);
    } catch {}
    if (o?.v !== 1) {
      continue;
    }
    o.slot = slot;
    if (isOpen && onlyHere) {
      saveConflict = { slot, o, accept };
      continue;
    }
    if (onlyHere && CAREER_LEVELS[slot]) {
      // En bane har kun én plads, så dér vinder den nyeste.
      if (local.saved > o.saved) {
        accept();
        continue;
      }
    } else if (onlyHere) {
      const free = slotsForResort(resortOfSlot(slot)).find((s) => !isTaken(s));
      if (!free) {
        k.full = 1;
        continue;
      }
      copyToSlot(local, free);
    }
    storeCloudSave(slot, o);
    accept();
    changed = true;
    if (isOpen) {
      reload = o;
    }
  }
  online.besked = slots.some((slot) => known(slot).full)
    ? 'Et spil fra en anden enhed kunne ikke hentes, for der er ikke flere ledige pladser. Slet et spil på bjerget, så kommer det.'
    : '';
  storeSyncState();
  if (reload && playing) {
    startGame(reload.slot, reload);
    toast('Hentede det nyeste fra din anden enhed');
  } else if (changed && !playing && !renamingSlot) {
    const newest = !menuTouched && latestSlot(Object.keys(RESORTS).flatMap(slotsForResort));
    if (newest) {
      pickedSlot = newest;
      menuTab = 'fri';
    }
    previewGame();
    renderMenuChoices();
  }
  if (saveConflict) {
    askAboutConflict();
  }
}

// Lægger et spil over på en tom plads med (kopi) efter navnet.
function copyToSlot(o, free) {
  const name = (o.navn || 'Spil').slice(0, 17) + ' (kopi)';
  const copy = { ...o, slot: free, navn: name, saved: Date.now() };
  storeCloudSave(free, copy);
  return copy;
}

// Spørger, hvad der skal ske, når det åbne spil også er spillet videre på en anden enhed.
function askAboutConflict() {
  if (byId('onlineV')) {
    return;
  }
  const { slot, o, accept } = saveConflict;
  const box = document.createElement('div');
  box.id = 'onlineV';
  box.className = 'onlV';
  const free = !CAREER_LEVELS[slot] && firstFreeSlot(resortOfSlot(slot));
  box.innerHTML =
    '<div role="alertdialog" aria-label="Spillet på en anden enhed"><h2>Du har også spillet på en anden enhed</h2>' +
    `<p>Der er du nået til dag ${+o.day}. Her er du på dag ${+state.day}.</p>` +
    '<button class="go" data-v="hent">Hent det fra den anden enhed</button>' +
    `<button data-v="her">${free ? 'Behold begge spil' : 'Behold spillet her, og slet det andet'}</button></div>`;
  box.onclick = (e) => {
    const choice = e.target.dataset.v;
    if (!choice) {
      return;
    }
    box.remove();
    saveConflict = null;
    if (!playing || state.slot !== slot) {
      return syncSaves();
    }
    accept();
    if (choice === 'hent') {
      storeCloudSave(slot, o);
      startGame(slot, o);
    } else {
      if (free) {
        // Det åbne spil flytter over på en tom plads, og det andet får sin egen plads igen.
        const copy = copyToSlot(packGame(), free);
        storeCloudSave(slot, o);
        state.slot = pickedSlot = free;
        state.navn = copy.navn;
        toast('Du spiller nu videre i ' + copy.navn);
      }
      saveGame(true);
    }
    storeSyncState();
    syncSaves();
  };
  document.body.append(box);
}

// Sørger for, at ændringer bliver sendt om lidt.
function scheduleUpload(wait) {
  if (!online.til) {
    return;
  }
  const due = Math.max(Date.now() + 200, lastUpload + wait);
  if (uploadTimer && uploadTimer.due <= due) {
    return;
  }
  clearTimeout(uploadTimer?.id);
  uploadTimer = {
    due,
    id: setTimeout(sendNow, due - Date.now()),
  };
}

// Sender det åbne spil med det samme. Bruges også, når siden lukkes.
async function sendNow() {
  clearTimeout(uploadTimer?.id);
  uploadTimer = 0;
  if (!online.til || syncing) {
    syncAgain = syncing;
    return;
  }
  syncing = true;
  lastUpload = Date.now();
  let clear = true;
  try {
    clear = saveConflict ? true : playing ? await uploadSlot(state.slot) : await uploadChanges();
    if (clear && playing) {
      clear = await uploadSlot('medaljer', medalText());
    }
  } catch {
  } finally {
    syncing = false;
  }
  if (!clear) {
    syncSaves();
  } else if (syncAgain) {
    syncAgain = false;
    scheduleUpload(UPLOAD_SOON);
  }
}

// Fortæller efter tilslutning, hvor mange spil der er.
async function syncAfterLogin() {
  await syncSaves();
  if (online.fejl) {
    return '';
  }
  const n = allSlots().filter(readLocalSave).length;
  return n ? `Du har ${n} gemte spil.` : 'Der ligger ingen spil under det navn endnu.';
}

// Åbner vinduet Gem online.
const openOnline = () => online.vindue(syncAfterLogin);

byId('onlO').onclick = openOnline;

// Har man været væk fra siden eller uden net, ses der efter nyt.
addEventListener('online', () => syncSaves());
