/*
  Menuerne, hvor man vælger verden og bane.
*/

// En verden åbner, når den forrige er klaret, eller hvis man køber den
// Prisen for at låse en verden op: stjerner og krystaller.
const WORLD_PRICES = [
  [20, 4],
  [30, 6],
  [40, 8],
  [50, 10],
  [60, 12],
  [70, 14],
];

let openedWorlds = store.get('openL', null);

if (!openedWorlds) {
  openedWorlds = {};
  for (let w = 0; w < OWN_WORLD; w++) {
    if (store.get('peakL' + w, 0) > 0 || store.get('doneL' + w, 0) || store.get('runL' + w, null)) {
      openedWorlds[w] = 1;
    }
  }
  store.set('openL', openedWorlds);
}

// Har man klaret en verden, før de svære baner kom til, må man gå direkte til den første af dem.
for (let w = 0; w < OWN_WORLD; w++) {
  if (store.get('doneL' + w, 0) && store.get('peakL' + w, 0) < EASY_COURSES) {
    store.set('peakL' + w, EASY_COURSES);
  }
}

const hasEarnedWorld = (worldNumber) =>
  worldNumber
    ? !!store.get('doneL' + (worldNumber - 1), 0) || store.get('peakL' + (worldNumber - 1), 0) >= EASY_COURSES
    : store.get('peak', 0) >= 10 || !!store.get('done50', 0);

const isWorldOpen = (worldNumber) =>
  worldNumber < 0 || !!openedWorlds[worldNumber] || hasEarnedWorld(worldNumber);

const unlockRequirement = (worldNumber) =>
  worldNumber ? `Klar de første ${EASY_COURSES} baner i ${WORLDS[worldNumber - 1].n}` : 'Klar de første 10 baner i Himlen';

// Tilbyder at låse en verden op.
function offerWorld(worldNumber) {
  const [starPrice, crystalPrice2] = WORLD_PRICES[worldNumber];
  const box = byId('wbuy');
  const missingStars = Math.max(0, starPrice - starWallet);
  const missingCrystals = Math.max(0, crystalPrice2 - crystalWallet);
  box.hidden = false;
  box.innerHTML =
    `<p><strong>${WORLDS[worldNumber].n} er låst.</strong> ${unlockRequirement(worldNumber)}, ` +
    `eller lås op med det samme for <span class="w">${STAR_ICON}${starPrice}</span> og <span` +
    ` class="w">${CRYSTAL_ICON}${crystalPrice2}</span>.</p><button class="go"` +
    ` id="wb-${worldNumber}" ${missingStars || missingCrystals ? 'disabled' : ''}>${missingStars || missingCrystals ? `Du mangler ${[missingStars ? missingStars + (missingStars === 1 ? ' stjerne' : ' stjerner') : '', missingCrystals ? missingCrystals + (missingCrystals === 1 ? ' krystal' : ' krystaller') : ''].filter(Boolean).join(' og ')}` : 'Lås op nu'}</button>`;
  box.scrollIntoView({ block: 'nearest' });
}

byId('wbuy').addEventListener('click', (e) => {
  const m = /^wb-(\d)$/.exec(e.target.id);
  if (!m) {
    return;
  }
  const w = +m[1];
  const [a, b] = WORLD_PRICES[w];
  if (starWallet < a || crystalWallet < b || isWorldOpen(w)) {
    sounds.no();
    return;
  }
  starWallet -= a;
  crystalWallet -= b;
  openedWorlds[w] = 1;
  store.set('wallet', starWallet);
  store.set('gemW', crystalWallet);
  store.set('openL', openedWorlds);
  updateWallets();
  openWorlds();
  sounds.win();
  throwConfetti(player.x, player.y + 1, player.z, 60, 8);
  showToast(`${WORLDS[w].n} er låst op!`);
});

// Ikonerne i menuen med verdener
const WORLD_ICONS = [
  '<circle cx="36" cy="22" r="9" fill="#ffd23f"/><g fill="#fff">' +
    '<circle cx="20" cy="42" r="11"/><circle cx="33" cy="38" r="13"/>' +
    '<circle cx="46" cy="43" r="10"/></g>',
  '<circle cx="31" cy="32" r="15" fill="#ffb347"/><path d="M18 27q13 6 27 0M17 36q14 6 28 0"' +
    ' stroke="#fff3d6" stroke-width="3.5" fill="none"/><ellipse cx="31" cy="33" rx="28" ry="8"' +
    ' fill="none" stroke="#fff" stroke-width="4" transform="rotate(-18 31 33)"/>' +
    '<path d="M31 17a15 15 0 0 1 13 8L18 34a15 15 0 0 1 13-17z" fill="#ffb347"/>' +
    '<circle cx="54" cy="10" r="2.5" fill="#fff"/><circle cx="8" cy="12" r="2" fill="#fff"/>' +
    '<circle cx="52" cy="54" r="2" fill="#fff"/>',
  '<path d="M14 32c8-14 28-14 36 0-8 14-28 14-36 0z" fill="#ff9222"/>' +
    '<path d="M16 32L4 22v20z" fill="#ffd23f"/><path d="M30 22v20"' +
    ' stroke="#fff" stroke-width="5"/><circle cx="42" cy="29" r="4" fill="#fff"/>' +
    '<circle cx="43" cy="29" r="2" fill="#1c1440"/><g fill="none"' +
    ' stroke="#fff" stroke-width="2.5"><circle cx="54" cy="14" r="4"/>' +
    '<circle cx="46" cy="7" r="2.5"/></g>',
  '<path d="M32 34v26" stroke="#fff" stroke-width="5" stroke-linecap="round"/>' +
    '<circle cx="32" cy="24" r="19" fill="#fff"/>' +
    '<path d="M32 24a6 6 0 0 1 6 6 11 11 0 0 1-17-5 13 13 0 0 1 22-9" fill="none"' +
    ' stroke="#ff3d8a" stroke-width="6" stroke-linecap="round"/>',
  '<path d="M24 20h16l18 38H6z" fill="#5c3344"/><path d="M24 20h16l5 11-6 6-5-7-6 9-7-6z"' +
    ' fill="#ff7a1f"/><path d="M32 4q8 8 0 15-8-7 0-15z" fill="#ffd23f"/>' +
    '<circle cx="17" cy="11" r="3" fill="#ffb400"/><circle cx="48" cy="10" r="3.5"' +
    ' fill="#ffb400"/>',
  '<path d="M8 50c0-14 10-20 20-19 8 0 9-6 9-13 0-8 5-13 12-13s11 5 10 9c-1 4-6 4-9 4 0 14 2 32-6 32h-6v8h-8v-8h-8v8h-8v-8z"' +
    ' fill="#c8f27a"/><circle cx="49" cy="11" r="2.4" fill="#1c1440"/>' +
    '<path d="M14 36l4-6 4 5 4-6 5 5" fill="none"' +
    ' stroke="#2a9a50" stroke-width="3" stroke-linejoin="round"/>',
  '<path d="M12 56V28a20 20 0 0 1 40 0v28l-7-6-6 6-7-6-7 6-6-6z" fill="#fff"/>' +
    '<circle cx="25" cy="28" r="4.5" fill="#1c1440"/><circle cx="39" cy="28" r="4.5"' +
    ' fill="#1c1440"/><ellipse cx="32" cy="39" rx="4" ry="5" fill="#1c1440"/>',
];

// Viser menuen med verdener.
function openWorlds() {
  previousScreen = 'menu';
  byId('wbuy').hidden = true;
  const c = (w, n, t, bg, p, m) =>
    `<button id="wl-${w}" style="background:${bg}"` +
    ` class="${isWorldOpen(w) ? '' : 'lk'}" ${isWorldOpen(w) ? '' : `aria-label="${n}, låst"`}><svg viewBox="0 0 64 64"` +
    ` aria-hidden="true">${WORLD_ICONS[w + 1]}</svg><strong>${n}</strong>` +
    `<span>${p}</span></button>`;
  byId('wgrid').innerHTML =
    c(-1, 'Himlen', '', '#2b7bff', `Bane ${highestCourse + 1} af 50`) +
    WORLDS.slice(0, OWN_WORLD)
      .map((L, w) =>
        c(
          w,
          L.n,
          L.t,
          L.bg,
          !isWorldOpen(w)
            ? `Låst <span class="w">${STAR_ICON}${WORLD_PRICES[w][0]}</span> <span` +
                ` class="w">${CRYSTAL_ICON}${WORLD_PRICES[w][1]}</span>`
            : store.get('doneL' + w, 0) && store.get('peakL' + w, 0) >= L.st.length - 1
              ? 'Klaret! Spil igen'
              : store.get('peakL' + w, 0)
                ? `Bane ${store.get('peakL' + w, 0) + 1} af ${L.st.length}`
                : L.t,
        ),
      )
      .join('');
  showScreen('worlds');
  byId('worlds').scrollTop = 0;
}

byId('mwo').onclick = openWorlds;

byId('wx').onclick = () => showScreen('menu');

byId('wworld').onclick = () => {
  showScreen('menu');
  openWorlds();
};

byId('wgrid').addEventListener('click', (e) => {
  const m = /^wl-(-?\d)$/.exec(e.target.id);
  if (!m) {
    return;
  }
  if (!isWorldOpen(+m[1])) {
    sounds.click();
    offerWorld(+m[1]);
    return;
  }
  setWorld(+m[1]);
  startRun(!!store.get(runKey(), null));
  document.activeElement?.blur();
});

// Viser listen med baner.
function openLevels() {
  if (mode === 'levels' || multiplayer || crystalCourse || world === OWN_WORLD) {
    return;
  }
  previousScreen = mode;
  byId('lgrid').innerHTML =
    world >= 0
      ? `<h3>${WORLDS[world].n}</h3><div class="lv">${worldCourses.map((q, i) => `${i === EASY_COURSES ? '</div><h3>Svære baner</h3><div class="lv">' : ''}<button id="lv-${i}" style="background:${SKIES[Math.min(4, world)][8]}" ${i > highestCourse ? 'disabled' : ''} aria-current="${i === courseIndex}"` + ` aria-label="Bane ${i + 1}${i > highestCourse ? ', låst' : ': ' + q.name}">${i + 1}</button>`).join('')}</div>`
      : `<p>Skjulte krystalbaner fundet: ${crystalCourses.filter((_, i) => foundCrystalCourses[i]).length} af ${crystalCourses.length}</p>` +
        SKIES.slice(0, 5)
          .map(
            (w, k) =>
              `<h3>${w[0]}</h3><div class="lv">${worldCourses
                .slice(k * 10, k * 10 + 10)
                .map((q, n) => {
                  const i = k * 10 + n;
                  return (
                    `<button id="lv-${i}" style="background:${w[8]}" ${i > highestCourse ? 'disabled' : ''} aria-current="${previousScreen !== 'menu' && i === courseIndex}"` +
                    ` aria-label="Bane ${i + 1}${i > highestCourse ? ', låst' : ': ' + q.name}" title="${i > highestCourse ? 'Låst' : q.name}">${i + 1}</button>`
                  );
                })
                .join('')}</div>`,
          )
          .join('');
  showScreen('levels');
  byId('lv-' + (previousScreen === 'menu' ? highestCourse : courseIndex)).scrollIntoView({
    block: 'nearest',
  });
}

byId('lvl').onclick = openLevels;

byId('mlev').onclick = openLevels;

byId('lx').onclick = () => showScreen(previousScreen);

// Pilene øverst: en bane frem eller tilbage.
const switchCourse = (d) => {
  sounds.click();
  document.activeElement?.blur();
  if (multiplayer) {
    if (multiplayer.own) {
      return;
    }
    const c = multiplayer.c + d;
    if (c >= 0 && c <= (multiplayer.norm ? highestCourse : highestCoopCourse)) {
      setMultiplayerCourse(c, multiplayer.e + 1);
    }
  } else {
    goToCourse(courseIndex + d);
  }
};

byId('bout').onclick = () => {
  document.activeElement?.blur();
  leaveCrystalCourse(false);
};

byId('prev').onclick = () => switchCourse(-1);

byId('next').onclick = () => switchCourse(1);

byId('lgrid').addEventListener('click', (e) => {
  const m = /^lv-(\d+)$/.exec(e.target.id);
  if (!m) {
    return;
  }
  const i = +m[1];
  if (previousScreen === 'menu') {
    startRun(!!store.get(runKey(), null));
  } else {
    showScreen('play');
  }
  goToCourse(i);
});
