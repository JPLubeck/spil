/*
  Siden, hvor man gør multiplayer klar, og knapperne på forsiden.
*/

// Viser, om de andre skærme er klar.
function updateLobbyInfo() {
  const n = countOtherScreens();
  const e = byId('conet');
  const b = document.createElement('b');
  e.replaceChildren(b);
  const t =
    roomState === 'on'
      ? n
        ? n === 1
          ? '1 anden skærm er klar!'
          : n + ' andre skærme er klar!'
        : separateScreens
          ? window.RUM?.tilstand === 'klar'
            ? 'Venter på den anden skærm. '
            : ''
          : ''
      : roomState === 'wait'
        ? 'Forbinder …'
        : separateScreens
          ? 'Denne skærm kan ikke forbindes lige nu.'
          : '';
  b.textContent = t;
  if (separateScreens && !n) {
    e.append(
      roomState === 'off'
        ? 'Denne browser kan ikke spille på hver sin skærm. Prøv Chrome eller Safari.'
        : window.RUM?.tilstand === 'klar'
          ? 'Skriv koden på den anden skærm. Tryk så på Start på begge skærme.'
          : '',
    );
  }
  if (!multiplayer && room) {
    const p = room.peers().find((p) => !p.sameTab && p.presence?.g === 'co1' && p.presence.a);
    const f = p && p.presence.m === 2 ? unpackCourse(p.presence.w) : null;
    const k0 = friendCourse && JSON.stringify(friendCourse);
    const ch = (f && JSON.stringify(f)) !== k0;
    friendCourse = f;
    if (!f && chosenOwnCourse === 'f') {
      chosenOwnCourse = 0;
    }
    let re = ch;
    if (p && !hasChosenCourses && courseKindOf(p.presence) !== chosenCourseKind()) {
      playsNormalCourses = p.presence.m === 1;
      playsOwnCourses = p.presence.m === 2;
      re = true;
    }
    if (f && ch && !hasChosenCourses) {
      chosenOwnCourse = 'f';
    }
    if (re && mode === 'coop') {
      updateLobby();
    }
  }
}

// Viser eller skjuler vejledningen.
function showMultiplayerHelp(visible) {
  byId('colob').hidden = visible;
  byId('cohow').hidden = !visible;
  byId('coq').hidden = visible;
  byId('coh').textContent = visible ? 'Sådan gør I' : 'Multiplayer';
  byId('coop').scrollTop = 0;
  byId('howk').textContent = isTouch
    ? 'Styr med cirklen til venstre i dit felt, og hop med knappen til højre.'
    : `Spiller 1 bruger ${keyDescription(0)}. Spiller 2 bruger ${keyDescription(1)}. I kan ændre det under "Vælg taster".`;
}

byId('coq').onclick = () => showMultiplayerHelp(true);

byId('howok').onclick = () => showMultiplayerHelp(false);

// Tegner lobbyen.
function updateLobby() {
  const playerCount = separateScreens ? 1 : Math.max(2, localPlayers);
  for (const i of [0, 1, 2]) {
    byId('wo-' + i).setAttribute('aria-pressed', i === chosenCourseKind());
  }
  byId('cowk').innerHTML = !playsOwnCourses
    ? ''
    : (friendCourse
        ? `<button class="hat" id="wk-f" aria-pressed="${chosenOwnCourse === 'f'}">Din vens bane: ${escapeHtml(friendCourse.n)}</button>`
        : '') +
        ownCourses
          .map(
            (w, i) =>
              `<button class="hat" id="wk-${i}" aria-pressed="${chosenOwnCourse === i}">${escapeHtml(w.n)}</button>`,
          )
          .join('') ||
      (playsOwnCourses
        ? '<p>Byg en bane først. Det gør du på forsiden under "Byg din egen bane". ' +
          'Eller vent, til din ven starter en bane.</p>'
        : '');
  byId('cogo').disabled =
    playsOwnCourses && !(chosenOwnCourse === 'f' ? friendCourse : ownCourses[chosenOwnCourse]);
  [0, 1].forEach((i) => {
    byId('wa-' + i).setAttribute('aria-pressed', (i === 1) === separateScreens);
  });
  byId('conw').hidden = separateScreens;
  byId('rum').hidden = !separateScreens;
  byId('con').innerHTML = [2, 3, 4]
    .map((i) => `<button class="hat" id="con-${i}" aria-pressed="${i === playerCount}">${i}</button>`)
    .join('');
  byId('cop').innerHTML = Array.from(
    { length: playerCount },
    (_, i) =>
      `<div class="cp"><i style="background:${SKIN_COLORS[outfitFor(i).col]}"></i><div><strong>${separateScreens ? 'Dig' : 'Spiller ' + (i + 1)}</strong>` +
      `<span>${isTouch ? (playerCount > 1 ? 'Eget felt på skærmen' : 'Styr til venstre, hop til højre') : escapeHtml(keyDescription(i))}</span></div>${i ? `<button class="hat" id="cod-${i}">Nyt tøj</button>` : ''}</div>`,
  ).join('');
  updateLobbyInfo();
}

byId('cowk').addEventListener('click', (e) => {
  const m = /^wk-(f|\d+)$/.exec(e.target.id);
  if (!m) {
    return;
  }
  chosenOwnCourse = m[1] === 'f' ? 'f' : +m[1];
  hasChosenCourses = true;
  updateLobby();
});

for (const i of [0, 1, 2]) {
  byId('wo-' + i).onclick = () => {
    playsNormalCourses = i === 1;
    playsOwnCourses = i === 2;
    hasChosenCourses = true;
    store.set('coKind', i);
    if (i === 2 && chosenOwnCourse !== 'f' && !ownCourses[chosenOwnCourse]) {
      chosenOwnCourse = friendCourse ? 'f' : 0;
    }
    updateLobby();
  };
}

for (const i of [0, 1]) {
  byId('wa-' + i).onclick = () => {
    separateScreens = i === 1;
    store.set('coFar', separateScreens);
    updateLobby();
  };
}

byId('mco').onclick = () => {
  showMultiplayerHelp(false);
  previousScreen = 'menu';
  hasChosenCourses = false;
  showScreen('coop');
  updateLobby();
  connectRoom();
  if (room) {
    sendStatus(0);
  }
};

byId('cox').onclick = () => (byId('cohow').hidden ? showScreen('menu') : showMultiplayerHelp(false));

byId('cogo').onclick = () => startMultiplayer();

byId('con').addEventListener('click', (e) => {
  const m = /^con-(\d)$/.exec(e.target.id);
  if (!m) {
    return;
  }
  localPlayers = +m[1];
  store.set('coN', localPlayers);
  updateLobby();
  byId(e.target.id).focus();
});

byId('cop').addEventListener('click', (e) => {
  const m = /^cod-(\d)$/.exec(e.target.id);
  if (!m) {
    return;
  }
  const o = extraOutfits[+m[1]];
  for (const [q, , n] of WARDROBE) {
    const L = n.map((_, i) => i).filter((i) => ownsItem(q, i));
    o[q] = L[Math.floor(Math.random() * L.length)];
  }
  updateLobby();
  wearOutfit(o);
  player.sq = 0.3;
  byId(e.target.id).focus();
});

byId('start').onclick = () => startRun(false);

byId('cont').onclick = () => startRun(true);

byId('again').onclick = () => startRun(false);

byId('pbtn').onclick = () => showScreen('pause');

byId('resume').onclick = () => {
  showScreen('play');
  document.activeElement?.blur();
};

byId('home').onclick = () => showScreen('menu');

byId('mpark').onclick = byId('wpark').onclick = enterPark;

byId('skip').onclick = () => {
  openShop('che');
  shopChoice = 0;
  updateShop();
};
