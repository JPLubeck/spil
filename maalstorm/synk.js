/*
  Holder det gemte ens på alle spillerens enheder. Filen er den samme i Målstorm og obbyen. online.js taler med lageret.

  Spillet fortæller, hvad der skal gemmes, med disse felter i "game":
  pladser: navnene på det, der gemmes hver for sig.
  laes(plads): det gemte som tekst. Tom tekst betyder slettet, og null betyder, at der aldrig har været noget.
  modtag(plads, tekst, info): tager imod noget nyt fra en anden enhed. Svarer falsk, hvis der ikke er plads til det.
    info.alene: der er også spillet videre her, siden enhederne sidst var ens. info.foerste: enheden er lige slået til.
    info.tid: hvornår det blev gemt. info.optaget(plads): om der ligger noget på en plads i lageret.
  rolig(): om spillet må ændres lige nu. efter(): vis det nye på skærmen. besked(): teksten efter tilslutning.
*/

const lavSynk = (cloud, memoryKey, game) => {
  // Så længe ventes der efter en ændring, og så længe går der mindst mellem to gange (millisekunder).
  const WAIT = 3e3;
  const PAUSE = 10e3;

  // Et kort fingeraftryk af en tekst, så man kan se, om den er ændret, uden at gemme den to gange.
  const print = (t) => {
    if (!t) {
      return '';
    }
    let a = 5381;
    let b = 52711;
    for (let i = 0; i < t.length; i++) {
      const c = t.charCodeAt(i);
      a = (Math.imul(a, 33) ^ c) | 0;
      b = (Math.imul(b, 65599) + c) | 0;
    }
    return t.length + '.' + (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
  };

  /*
    Det, enheden ved om hver plads i lageret:
    u er lagerets udgave, f er fingeraftrykket af den, p er udgaver, der er sendt uden svar endnu (tidspunkt og fingeraftryk),
    b er de udgaver fra andre enheder, det her bygger videre på, og fuld er sat, når der ikke var plads til at hente.
  */
  let memory = { k: '', t: {} };

  try {
    memory = JSON.parse(localStorage.getItem(memoryKey)) || memory;
  } catch {}

  let working = false;
  // Er sand, når der skal ses efter nyt, så snart spillet er roligt.
  let lookAgain = false;
  let timer = 0;
  let lastSend = 0;
  let lastLook = 0;

  const store = () => {
    try {
      localStorage.setItem(memoryKey, JSON.stringify(memory));
    } catch {}
  };

  // Det, enheden ved om en plads. Bruges en anden kode end sidst, begyndes der forfra.
  const known = (slot) => {
    if (memory.k !== cloud.noegle) {
      memory = { k: cloud.noegle, t: {} };
    }
    return (memory.t[slot] ||= { u: '', f: '', p: [], b: [] });
  };

  const historyOf = (save) => (save.h ? save.h.split(',').map(Number) : []);

  // Henter det, der er nyt i lageret. Giver falsk, hvis spillet er i gang, så det må vente.
  const download = async () => {
    const key = cloud.noegle;
    const seen = await cloud.hent(game.pladser, false);
    const wanted = [];
    for (const slot of game.pladser) {
      const save = seen.get(slot);
      const k = known(slot);
      if (!save || (game.laes(slot) === null && k.f)) {
        // Væk fra lageret eller væk fra browseren: glem, hvad vi vidste.
        delete memory.t[slot];
        if (save) {
          wanted.push(slot);
        }
        continue;
      }
      const own = k.u !== save.u && k.p.find((q) => q[0] === save.s);
      if (own) {
        // Vores egen udgave, som er nået frem, selv om vi ikke fik svar på det.
        Object.assign(k, { u: save.u, f: own[1], p: [], b: historyOf(save) });
      }
      if (k.u !== save.u) {
        wanted.push(slot);
      }
    }
    if (wanted.length && !game.rolig()) {
      store();
      return false;
    }
    const contents = await cloud.hent(wanted, true);
    if (cloud.noegle !== key) {
      return true;
    }
    if (contents.size && !game.rolig()) {
      return false;
    }
    let changed = false;
    for (const [slot, save] of contents) {
      const k = known(slot);
      const history = [...historyOf(save), save.s];
      const local = game.laes(slot);
      const now = print(local);
      // Lageret bygger altid videre på det, det svarede ja til (k.f). Resten skal findes i dets liste over udgaver.
      const shared = [...(k.u ? [k.f] : []), ...k.p.filter((q) => history.includes(q[0])).map((q) => q[1])];
      const text = save.s < 0 ? '' : save.d;
      const taken = game.modtag(slot, text, {
        alene: !!local && !shared.includes(now) && now !== print(text),
        foerste: !k.u,
        tid: Math.abs(save.s),
        optaget: (s) => ((contents.get(s) || seen.get(s))?.s || 0) > 0,
      });
      if (taken) {
        Object.assign(k, { u: save.u, f: print(text), p: [], b: history });
        delete k.fuld;
      } else {
        k.fuld = 1;
      }
      changed = true;
    }
    cloud.besked = game.pladser.some((slot) => known(slot).fuld)
      ? 'Et spil fra en anden enhed kunne ikke hentes, for alle pladser er i brug. Slet et spil, så kommer det.'
      : '';
    store();
    if (changed) {
      game.efter();
    }
    return true;
  };

  // Sender det, der er ændret her. Giver falsk, hvis en anden enhed er kommet først.
  const upload = async () => {
    let clear = true;
    for (const slot of game.pladser) {
      const k = known(slot);
      const text = game.laes(slot);
      const now = print(text);
      if (text === null || k.fuld || now === k.f) {
        continue;
      }
      const time = Date.now();
      const s = text ? time : -time;
      k.p = [...k.p, [s, now]].slice(-6);
      store();
      try {
        k.u = await cloud.skriv(slot, { s, d: text, h: k.b.slice(-30).join() }, k.u);
        k.f = now;
        k.p = [];
        store();
      } catch (e) {
        if (e.message !== 'konflikt') {
          throw e;
        }
        clear = false;
      }
    }
    return clear;
  };

  const synk = {};

  // Henter det nye og sender det nye. Kan altid kaldes; den kører kun én ad gangen.
  synk.alt = async () => {
    if (!cloud.til) {
      return;
    }
    if (working) {
      lookAgain = true;
      return;
    }
    working = true;
    lookAgain = false;
    lastLook = Date.now();
    try {
      const done = await download();
      // Er spillet i gang, må det nye vente. Så længe sendes der heller ikke noget.
      if (!done || !(await upload())) {
        lookAgain = true;
      }
      lastSend = Date.now();
    } catch {
    } finally {
      working = false;
    }
  };

  // Sender ændringer med det samme. Bruges også, når siden lukkes.
  synk.send = async () => {
    clearTimeout(timer);
    timer = 0;
    if (!cloud.til) {
      return;
    }
    if (working) {
      synk.snart();
      return;
    }
    working = true;
    lastSend = Date.now();
    try {
      if (!(await upload())) {
        lookAgain = true;
      }
    } catch {
    } finally {
      working = false;
    }
  };

  // Spillet kalder denne, hver gang noget er gemt i browseren.
  synk.snart = () => {
    if (cloud.til && !timer) {
      timer = setTimeout(synk.send, Math.max(WAIT, lastSend + PAUSE - Date.now()));
    }
  };

  // Åbner vinduet Gem online.
  synk.vindue = () =>
    cloud.vindue(async () => {
      await synk.alt();
      return cloud.fejl ? '' : game.besked();
    });

  document.addEventListener('visibilitychange', () => (document.hidden ? synk.send() : synk.alt()));
  addEventListener('pagehide', () => synk.send());
  addEventListener('online', () => synk.alt());
  addEventListener('focus', () => {
    if (Date.now() - lastLook > 20e3) {
      synk.alt();
    }
  });
  setInterval(() => {
    if (lookAgain && !document.hidden && game.rolig()) {
      synk.alt();
    }
  }, 4e3);

  return synk;
};
