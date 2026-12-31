/*
  Menuen, hvor man vælger bjerg, gemt spil eller bane og kan omdøbe eller slette et spil.
  Det valgte bjerg vises bag menuen.
*/

// Det spil eller den bane, der er valgt i menuen.
let pickedSlot = 'arlberg';

// Den fane, der er åben i menuen: frie skisteder eller baner.
let menuTab = 'fri';

// Det spil, man er ved at omdøbe i menuen.
let renamingSlot = '';

// Er sand, når spilleren selv har valgt noget i menuen.
let menuTouched = false;

// Tegner menuens liste over bjerge, gemte spil og baner og retter knappernes tekst.
function renderMenuChoices() {
  const s = newestSave(pickedSlot);
  const saveSummary = (b) =>
    `Gemt: dag ${+b.day}, ${b.lifts.length} ${b.lifts.length === 1 ? 'lift' : 'lifte'}`;
  document
    .querySelectorAll('[data-mt]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.mt === menuTab));
  byId('resorts').innerHTML =
    menuTab === 'fri'
      ? Object.entries(RESORTS)
          .map(([k, resort]) => {
            const slots = usedSlots(k);
            const isPicked = resortOfSlot(pickedSlot) === k;
            const n = slots.length;
            return (
              `<button data-r="${k}" aria-pressed="${isPicked}">` +
              '<svg viewBox="0 0 84 48" aria-hidden="true">' +
              `<rect width="84" height="48" rx="8" fill="#5b9fd6"/><path d="${resort.path}" fill="#fff"/>` +
              `</svg><span style="opacity:1"><b>${resort.name}</b><span>${n > 1 ? n + ' gemte spil' : n ? saveSummary(newestSave(slots[0])) : resort.sub}</span>` +
              '</span></button>' +
              (isPicked && n
                ? `<div class="spil" role="group" aria-label="Dine spil på ${resort.name}">` +
                  slots
                    .map((s) => {
                      const b = newestSave(s);
                      return renamingSlot === s && s === pickedSlot
                        ? `<form class="navn"><input id="nyN" maxlength="24" value="${escapeHtml(saveNameOf(s))}"` +
                            ' aria-label="Spillets navn" autocomplete="off"><button' +
                            ' class="go">Gem</button></form>'
                        : `<button class="sp" data-sp="${s}" ${pressedAttribute(pickedSlot, s)}><b>${escapeHtml(saveNameOf(s))}</b>` +
                            `<span>Dag ${+b.day}, ${b.pistes.length} ${b.pistes.length === 1 ? 'løjpe' : 'løjper'}</span>` +
                            '</button>';
                    })
                    .join('') +
                  (firstFreeSlot(k)
                    ? `<button class="sp ny" data-sp="${firstFreeSlot(k)}" ${pressedAttribute(pickedSlot, firstFreeSlot(k))}>` +
                      '<b>+ Nyt spil</b><span>Begynd forfra</span></button>'
                    : '') +
                  '</div>'
                : '')
            );
          })
          .join('')
      : Object.entries(CAREER_LEVELS)
          .map(([k, levelInfo], i) => {
            const b = newestSave(k);
            return (
              `<button data-r="${k}" ${pressedAttribute(pickedSlot, k)}><span class="lvn"` +
              ` style="opacity:1">${medalSvg(medals[k] || 0, 34)}</span><span style="opacity:1"><b>${i + 1}. ${levelInfo.n}</b>` +
              `<span>${b && !b.done ? saveSummary(b) : RESORTS[levelInfo.map].name + '. ' + levelInfo.i}</span></span></button>`
            );
          })
          .join('');
  byId('play').textContent =
    s && !(CAREER_LEVELS[pickedSlot] && s.done)
      ? 'Fortsæt'
      : CAREER_LEVELS[pickedSlot]
        ? s
          ? 'Spil banen igen'
          : 'Start banen'
        : 'Åbn skistedet';
  byId('play').disabled = false;
  byId('fresh').hidden = !s || !!(CAREER_LEVELS[pickedSlot] && s.done) || !CAREER_LEVELS[pickedSlot];
  delete byId('fresh').dataset.s;
  byId('fresh').textContent = 'Start banen forfra';
  if (!CAREER_LEVELS[pickedSlot]) {
    byId('play').textContent = s
      ? 'Fortsæt ' + saveNameOf(pickedSlot)
      : usedSlots(resortOfSlot(pickedSlot)).length
        ? 'Start nyt spil'
        : 'Åbn skistedet';
  }
  byId('onlO').textContent = online.til ? 'Gem online: ' + online.navn : 'Gem online';
  byId('spilK').hidden = !!CAREER_LEVELS[pickedSlot] || !s;
  delete byId('spilS').dataset.s;
  byId('spilS').textContent = 'Slet spillet';
}

byId('mtabs').onclick = (e) => {
  const t = e.target.closest('[data-mt]')?.dataset.mt;
  if (!t || t === menuTab) {
    return;
  }
  menuTouched = true;
  renamingSlot = '';
  menuTab = t;
  pickedSlot =
    t === 'fri'
      ? latestSlot(Object.keys(RESORTS).flatMap(slotsForResort)) || 'arlberg'
      : Object.keys(CAREER_LEVELS).find((k) => !medals[k]) || 'b1';
  previewGame();
  renderMenuChoices();
  document.querySelector(`[data-r=${resortOfSlot(pickedSlot)}]`)?.scrollIntoView({ block: 'nearest' });
};

// Viser det valgte bjerg bag menuen med et roligt kamera.
function previewGame() {
  loadGame(pickedSlot, newestSave(pickedSlot));
  state.h = 10;
  cameraView.x = 4;
  cameraView.z = -20;
  cameraView.pitch = 0.2;
  cameraView.dist = innerWidth < innerHeight ? 205 : 180;
  cameraView.y = heightAt(4, -20);
}

// Lukker spillet ned og går tilbage til menuen.
function showMenu() {
  fireworkTime = 0;
  menuTab = currentLevel() ? 'baner' : 'fri';
  pickedSlot = state.slot;
  playing = false;
  closeSheet();
  if (tool) {
    endTool();
  }
  byId('hud').hidden = true;
  byId('menu').hidden = false;
  previewGame();
  renderMenuChoices();
  syncSaves();
}

byId('resorts').onclick = (e) => {
  const p = e.target.closest('[data-sp]');
  if (p) {
    menuTouched = true;
    if (p.dataset.sp === pickedSlot) {
      return;
    }
    renamingSlot = '';
    pickedSlot = p.dataset.sp;
    previewGame();
    renderMenuChoices();
    byId('resorts')
      .querySelector('[data-sp="' + pickedSlot + '"]')
      ?.scrollIntoView({ block: 'nearest' });
    return;
  }
  const b = e.target.closest('[data-r]');
  if (b) {
    menuTouched = true;
    renamingSlot = '';
    const k = b.dataset.r;
    if (CAREER_LEVELS[k]) {
      pickedSlot = k;
    } else {
      if (resortOfSlot(pickedSlot) === k) {
        return;
      }
      pickedSlot = latestSlot(slotsForResort(k)) || k;
    }
    previewGame();
    renderMenuChoices();
    byId('resorts').querySelector('.spil')?.scrollIntoView({ block: 'nearest' });
  }
};

byId('resorts').onsubmit = (e) => {
  e.preventDefault();
  renameSave(pickedSlot, byId('nyN').value);
  renamingSlot = '';
  renderMenuChoices();
};

byId('spilO').onclick = () => {
  menuTouched = true;
  if (renamingSlot) {
    renameSave(pickedSlot, byId('nyN')?.value || '');
    renamingSlot = '';
    return renderMenuChoices();
  }
  renamingSlot = pickedSlot;
  renderMenuChoices();
  const i = byId('nyN');
  i?.scrollIntoView({ block: 'nearest' });
  i?.focus();
  i?.select();
};

byId('spilS').onclick = (e) => {
  menuTouched = true;
  const b = e.currentTarget;
  if (!b.dataset.s) {
    b.dataset.s = 1;
    b.textContent = 'Tryk igen for at slette';
    return;
  }
  const k = resortOfSlot(pickedSlot);
  deleteSave(pickedSlot);
  renamingSlot = '';
  pickedSlot = latestSlot(slotsForResort(k)) || k;
  previewGame();
  renderMenuChoices();
};

byId('play').onclick = () => {
  const s = newestSave(pickedSlot);
  if (CAREER_LEVELS[pickedSlot] && s?.done) {
    startGame(pickedSlot, null);
    saveGame(true);
  } else {
    if (renamingSlot) {
      renameSave(pickedSlot, byId('nyN')?.value || '');
    }
    renamingSlot = '';
    const q = newestSave(pickedSlot);
    const n = newSaveName(resortOfSlot(pickedSlot), pickedSlot);
    startGame(pickedSlot, q);
    if (!q && !CAREER_LEVELS[pickedSlot]) {
      state.navn = n;
      saveGame(true);
    }
  }
};

byId('fresh').onclick = (e) => {
  if (!e.target.dataset.s) {
    e.target.dataset.s = 1;
    e.target.textContent = 'Tryk igen for at slette det gemte spil';
    return;
  }
  delete e.target.dataset.s;
  startGame(pickedSlot, null);
  saveGame(true);
};
