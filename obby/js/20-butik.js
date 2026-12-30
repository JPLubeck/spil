/*
  Butikken: snyd til én bane og tøj for stjerner eller krystaller.
*/

// Snyd: gemt navn, dansk navn, forklaring og ikon.
const CHEATS = [
  [
    'skip',
    'Spring over',
    'Du hopper direkte til næste bane.',
    '<path d="M22 28l26 22-26 22zM50 28l26 22-26 22z" fill="#ff4f9a"/>' +
      '<rect x="77" y="28" width="8" height="44" rx="3" fill="#2b1a5a"/>',
  ],
  [
    'fly',
    'Vinger',
    'Flyv på hele banen. Hold hop nede for at flyve op.',
    '<path d="M50 62C30 72 10 60 10 34c14 8 18 2 26 6 8 3 12 10 14 22zM50 62c20 10 40-2 40-28-14 8-18 2-26 6-8 3-12 10-14 22z"' +
      ' fill="#fff" stroke="#4a78ff" stroke-width="4" stroke-linejoin="round"/>',
  ],
  [
    'jump',
    'Superhop',
    'Hop dobbelt så højt på hele banen.',
    '<path d="M50 14l24 28H60v18H40V42H26z" fill="#38d67a"/>' +
      '<path d="M28 68h44M34 78h32M28 88h44" stroke="#9b5de5" stroke-width="7"' +
      ' stroke-linecap="round"/>',
  ],
  [
    'shield',
    'Boble',
    'Bomme, kugler og røde klodser kan ikke røre dig.',
    '<circle cx="50" cy="50" r="33" fill="#7fe3ff" stroke="#17a5d6" stroke-width="5"/>' +
      '<path d="M32 42q5-13 17-16" fill="none" stroke="#fff" stroke-width="7"' +
      ' stroke-linecap="round"/>',
  ],
  [
    'slow',
    'Langsom tid',
    'Alt på banen bevæger sig langsomt, undtagen dig.',
    '<circle cx="50" cy="53" r="31" fill="#fff" stroke="#ff9222" stroke-width="7"/>' +
      '<path d="M50 35v18l12 9" fill="none" stroke="#2b1a5a" stroke-width="6"' +
      ' stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="43" y="9" width="14" height="10" rx="3" fill="#ff9222"/>',
  ],
  [
    'net',
    'Redningsnet',
    'Griber dig tre gange, når du falder ned.',
    '<path d="M12 36q38 58 76 0" fill="#fff" stroke="#ff5a5f" stroke-width="6"' +
      ' stroke-linecap="round"/><path d="M27 52l18 14M45 45l16 18M63 45L45 64M75 51L57 66"' +
      ' stroke="#ff5a5f" stroke-width="3.5"/><path d="M12 36h76"' +
      ' stroke="#ffb700" stroke-width="7" stroke-linecap="round"/>',
  ],
  [
    'komp',
    'Kompas',
    'Siger varmt eller koldt, hvis en krystalbane gemmer sig her.',
    '<circle cx="50" cy="50" r="34" fill="#fff" stroke="#8a3ffc" stroke-width="7"/>' +
      '<path d="M50 24l9 26H41z" fill="#ff3d5a"/><path d="M50 76l9-26H41z" fill="#8b93b5"/>' +
      '<circle cx="50" cy="50" r="5" fill="#2b1a5a"/>',
  ],
];

STAR_PRICES.che = [10, 12, 5, 6, 6, 4, 8];

// Snydets pris. At springe over er gratis efter 10 fald.
const cheatPrice = (cheatNumber) =>
  cheatNumber === 0 && (courseFalls >= 10 || courseIndex < highestCourse) ? 0 : STAR_PRICES.che[cheatNumber];

const isOnCourse = () =>
  (previousScreen === 'play' || previousScreen === 'pause') &&
  !activePark &&
  !crystalCourse &&
  world !== OWN_WORLD;

// Køber snyd.
function buyCheat() {
  const [cheatKey, cheatName] = CHEATS[shopChoice];
  const price = cheatPrice(shopChoice);
  if (
    !isOnCourse() ||
    starWallet < price ||
    activeCheats[cheatKey] ||
    (cheatKey === 'skip' && courseIndex === worldCourses.length - 1)
  ) {
    sounds.no();
    return;
  }
  if (cheatKey === 'komp' && (world >= 0 || !portals.some((q) => q.n === courseIndex))) {
    previousScreen = 'play';
    closeShop();
    showToast('Kompasset siger, at her ikke er nogen krystalbane. Det kostede ikke noget', 4000);
    return;
  }
  starWallet -= price;
  store.set('wallet', starWallet);
  updateWallets();
  if (cheatKey !== 'skip') {
    activeCheats[cheatKey] = cheatKey === 'net' ? 3 : 1;
    if (cheatKey === 'fly') {
      setPower('fly');
    }
    saveRun();
  }
  previousScreen = 'play';
  closeShop();
  sounds.buy();
  if (cheatKey === 'skip') {
    hasSkipped = true;
    reachCourse(courseIndex + 1);
    spawnPlayer();
    cameraYaw = worldCourses[courseIndex].h;
  } else {
    throwConfetti(player.x, player.y + 1, player.z, 40, 6);
    showToast(
      cheatKey === 'fly'
        ? isTouch
          ? 'Hold Flyv nede for at flyve op'
          : 'Hold mellemrum nede for at flyve op'
        : cheatName + ' virker, til du når næste flag',
    );
  }
}

let shopCategory = 'che';
let shopChoice = null;
let previousScreen = 'menu';
const thumbnails = {};

// En lille scene, hvor butikkens billeder bliver taget.
const thumbnailScene = new three.Scene();
const thumbnailCamera = new three.PerspectiveCamera(30, 1, 0.1, 40);

thumbnailScene.background = new three.Color('#cfe9ff');

{
  thumbnailScene.add(new three.HemisphereLight('#ffffff', '#ffc4e4', 2.3));
  const l = new three.DirectionalLight('#fff3d6', 2);
  l.position.set(-3, 5, -6);
  const l2 = l.clone();
  l2.position.set(4, 4, 6);
  thumbnailScene.add(l, l2);
}

// Tager et billede af en ting til butikken.
function drawThumbnail(category, item) {
  const id = category + item;
  if (thumbnails[id]) {
    return thumbnails[id];
  }
  const picture = document.createElement('canvas');
  picture.width = picture.height = 150;
  const g = picture.getContext('2d');
  if (category === 'tra') {
    g.fillStyle = '#cfe9ff';
    g.fillRect(0, 0, 150, 150);
    if (item === 1) {
      for (let q = 0; q < 26; q++) {
        g.fillStyle = RAINBOW[q % 7];
        g.fillRect(12 + ((q * 47) % 122), 14 + ((q * 31) % 118), 13, 13);
      }
    }
    if (item === 2) {
      RAINBOW.forEach((r, q) => {
        g.strokeStyle = r;
        g.lineWidth = 9;
        g.beginPath();
        g.arc(75, 125, 100 - q * 9, Math.PI * 1.12, Math.PI * 1.88);
        g.stroke();
      });
    }
    return (thumbnails[id] = picture);
  }
  const clothes = {
    col: 7,
    pat: 0,
    hat: category === 'hat' || category === 'col' || category === 'pat' ? 13 : 2,
    gla: 0,
    fac: 0,
    bac: 0,
    sko: 0,
    pet: 0,
    [category]: item,
  };
  wearOutfit(clothes);
  const pp = hero.position.clone();
  const pr = hero.rotation.y;
  const bs = body.scale.clone();
  const br = body.rotation.x;
  const by = body.position.y;
  const bv = backGroup.visible;
  const wv = wings[0].visible;
  const ar = arms.map((q) => [q.rotation.x, q.rotation.z]);
  hero.position.set(0, 0, 0);
  hero.rotation.y = category === 'bac' ? 2.6 : -0.25;
  body.scale.setScalar(1);
  body.rotation.x = 0;
  body.position.y = 0;
  backGroup.visible = true;
  wings.forEach((w) => (w.visible = false));
  arms.forEach((q, n) => q.rotation.set(0, 0, n ? 0.35 : -0.35));
  thumbnailScene.add(hero);
  if (category === 'pet') {
    hero.visible = false;
    thumbnailScene.add(petGroup);
    petGroup.visible = true;
    petGroup.position.set(0, 0.85, 0);
    petGroup.rotation.y = -0.3;
    petGroup.scale.setScalar(1.9);
  }
  const [y, d] = { hat: [1.45, 4.2], gla: [1.1, 3], fac: [1.05, 2.8], sko: [0.45, 3.2], bac: [1.15, 6.4] }[
    category
  ] || [0.85, 4.4];
  thumbnailCamera.position.set(0, y + 0.3, -d);
  thumbnailCamera.lookAt(0, y, 0);
  const pictureSize = Math.min(150, innerWidth, innerHeight);
  const pixelRatio = renderer.getPixelRatio();
  const au = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  renderer.setViewport(0, 0, pictureSize, pictureSize);
  renderer.setScissor(0, 0, pictureSize, pictureSize);
  renderer.setScissorTest(true);
  renderer.render(thumbnailScene, thumbnailCamera);
  g.drawImage(
    canvas,
    0,
    canvas.height - pictureSize * pixelRatio,
    pictureSize * pixelRatio,
    pictureSize * pixelRatio,
    0,
    0,
    150,
    150,
  );
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.shadowMap.autoUpdate = au;
  if (category === 'pet') {
    hero.visible = true;
    scene.add(petGroup);
    petGroup.scale.setScalar(1);
    petGroup.position.copy(pp);
  }
  scene.add(hero);
  hero.position.copy(pp);
  hero.rotation.y = pr;
  body.scale.copy(bs);
  body.rotation.x = br;
  body.position.y = by;
  backGroup.visible = bv;
  wings.forEach((w) => (w.visible = wv));
  arms.forEach((q, n) => {
    q.rotation.x = ar[n][0];
    q.rotation.z = ar[n][1];
  });
  return (thumbnails[id] = picture);
}

const CRYSTAL_ICON = byId('shopbtn').querySelectorAll('.w svg')[1].outerHTML;
const STAR_ICON = byId('shopbtn').querySelector('.w svg').outerHTML;

// Tegner butikkens hylde.
function updateShop() {
  const showsCheats = shopCategory === 'che';
  byId('sdesc').hidden = !showsCheats;
  if (showsCheats) {
    byId('sdesc').textContent = !isOnCourse()
      ? 'Snyd kan kun købes, mens du er i gang med en bane.'
      : shopChoice === null
        ? `Virker kun på den bane, du er ved nu: ${worldCourses[courseIndex].name}.`
        : CHEATS[shopChoice][2];
  }
  const category = showsCheats
    ? ['che', 'Snyd', CHEATS.map((c) => c[1])]
    : WARDROBE.find((w) => w[0] === shopCategory);
  const scrollBefore = byId('goods').scrollTop;
  byId('stabs').innerHTML = [['che', 'Snyd'], ...WARDROBE]
    .map(([k, n]) => `<button role="tab" id="st-${k}" aria-selected="${k === shopCategory}">${n}</button>`)
    .join('');
  const items = showsCheats
    ? CHEATS.map((c, i) => [c[1], i])
    : category[2]
        .map((n, i) => [n, i])
        .sort(
          (a, b) =>
            ownsItem(shopCategory, a[1]) - ownsItem(shopCategory, b[1]) ||
            crystalPrice(shopCategory, a[1]) - crystalPrice(shopCategory, b[1]) ||
            (STAR_PRICES[shopCategory][a[1]] || 0) - (STAR_PRICES[shopCategory][b[1]] || 0),
        );
  byId('goods').replaceChildren(
    ...items.map(([n, i]) => {
      const b = document.createElement('button');
      b.className = !showsCheats && crystalPrice(shopCategory, i) ? 'card x' : 'card';
      b.id = 'g-' + i;
      b.setAttribute('aria-pressed', shopChoice === i);
      if (showsCheats) {
        b.innerHTML = `<svg class="ico" viewBox="0 0 100 100">${CHEATS[i][3]}</svg>`;
      } else {
        b.append(drawThumbnail(shopCategory, i));
      }
      b.insertAdjacentHTML(
        'beforeend',
        `<span>${n}</span>` +
          (showsCheats
            ? activeCheats[CHEATS[i][0]]
              ? '<small>Virker nu</small>'
              : cheatPrice(i)
                ? `<span class="w">${STAR_ICON}${cheatPrice(i)}</span>`
                : '<small>Gratis</small>'
            : ownsItem(shopCategory, i)
              ? '<small>Din</small>'
              : crystalPrice(shopCategory, i)
                ? `<span class="w">${CRYSTAL_ICON}${crystalPrice(shopCategory, i)}</span>`
                : `<span class="w">${STAR_ICON}${STAR_PRICES[shopCategory][i]}</span>`),
      );
      return b;
    }),
  );
  byId('goods').scrollTop = scrollBefore;
  wearOutfit({ ...avatar, ...(shopChoice === null || showsCheats ? {} : { [shopCategory]: shopChoice }) });
  updateBuyButton();
}

// Teksten på købeknappen.
function updateBuyButton() {
  const button = byId('buy');
  button.disabled = false;
  if (shopCategory === 'che') {
    const c = shopChoice === null ? 0 : cheatPrice(shopChoice);
    const m = c - starWallet;
    const k = shopChoice !== null && CHEATS[shopChoice][0];
    button.disabled = true;
    button.textContent = !isOnCourse()
      ? 'Gå ind på en bane først'
      : shopChoice === null
        ? 'Vælg noget snyd'
        : activeCheats[k]
          ? 'Virker allerede'
          : k === 'skip' && courseIndex === worldCourses.length - 1
            ? 'Sidste bane kan ikke springes over'
            : m > 0
              ? `Du mangler ${m} ${m === 1 ? 'stjerne' : 'stjerner'}`
              : ((button.disabled = false), c ? `Køb for ${c} stjerner` : 'Tag det gratis');
    return;
  }
  if (shopChoice === null) {
    button.disabled = true;
    button.textContent = 'Tryk på en ting for at prøve den';
  } else if (ownsItem(shopCategory, shopChoice)) {
    button.disabled = avatar[shopCategory] === shopChoice;
    button.textContent = avatar[shopCategory] === shopChoice ? 'Den har du på' : 'Tag den på';
  } else if (crystalPrice(shopCategory, shopChoice)) {
    const c = crystalPrice(shopCategory, shopChoice);
    const m = c - crystalWallet;
    button.disabled = m > 0;
    button.textContent =
      m > 0 ? `Du mangler ${m} ${m === 1 ? 'krystal' : 'krystaller'}` : `Køb for ${c} krystaller`;
  } else {
    const m = STAR_PRICES[shopCategory][shopChoice] - starWallet;
    button.disabled = m > 0;
    button.textContent =
      m > 0
        ? `Du mangler ${m} ${m === 1 ? 'stjerne' : 'stjerner'}`
        : `Køb for ${STAR_PRICES[shopCategory][shopChoice]} stjerner`;
  }
}

// Åbner butikken.
function openShop(category) {
  if (mode === 'shop') {
    return;
  }
  startAudio();
  previousScreen = mode;
  shopCategory = category || (isOnCourse() ? 'che' : shopCategory === 'che' ? 'hat' : shopCategory);
  shopChoice = null;
  heroTurnTarget = shopCategory === 'bac' ? 2.6 : 0;
  showScreen('shop');
  byId('goods').scrollTop = 0;
  updateShop();
  sounds.click();
}

// Lukker butikken og tager prøvetøjet af.
function closeShop() {
  shopChoice = null;
  saveOutfit();
  updateWardrobe();
  heroTurnTarget = 0;
  heroTurn = 0;
  sounds.click();
  showScreen(previousScreen);
  document.activeElement?.blur();
}

byId('shopbtn').onclick = () => openShop();

byId('sx').onclick = closeShop;

byId('stabs').addEventListener('click', (e) => {
  const k = e.target.id?.slice(3);
  if (!STAR_PRICES[k]) {
    return;
  }
  shopCategory = k;
  shopChoice = null;
  heroTurnTarget = k === 'bac' ? 2.6 : 0;
  byId('goods').scrollTop = 0;
  updateShop();
  byId('st-' + k).focus({ preventScroll: true });
  byId('st-' + k).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  sounds.click();
});

byId('goods').addEventListener('click', (e) => {
  const m = /^g-(\d+)$/.exec(e.target.id);
  if (!m) {
    return;
  }
  shopChoice = +m[1];
  player.sq = 0.3;
  sounds.click();
  updateShop();
  byId(e.target.id)?.focus({ preventScroll: true });
});

byId('buy').onclick = () => {
  if (shopChoice === null) {
    return;
  }
  if (shopCategory === 'che') {
    buyCheat();
    return;
  }
  if (!ownsItem(shopCategory, shopChoice)) {
    const q = crystalPrice(shopCategory, shopChoice);
    const c = STAR_PRICES[shopCategory][shopChoice];
    if (q ? crystalWallet < q : starWallet < c) {
      sounds.no();
      return;
    }
    if (q) {
      crystalWallet -= q;
      store.set('gemW', crystalWallet);
    } else {
      starWallet -= c;
    }
    ownedItems[shopCategory + shopChoice] = 1;
    store.set('wallet', starWallet);
    store.set('own', ownedItems);
    updateWallets();
    sounds.buy();
    throwConfetti(player.x, player.y + 1.2, player.z, 50, 6);
  } else {
    sounds.click();
  }
  avatar[shopCategory] = shopChoice;
  saveOutfit();
  player.sq = 0.4;
  updateShop();
};

document.addEventListener('click', (e) => {
  if (e.target.closest('.panel button') && !e.target.closest('#shop')) {
    sounds.click();
  }
});
