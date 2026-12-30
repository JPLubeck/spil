/*
  Her vælger spillerne deres egne taster.
*/

// Tryk på et felt og så på den ønskede tast. Er tasten i brug, bytter de to plads
let screenBeforeKeys = 'menu';
let selectedKey = null;

// Viser alle spilleres taster.
function updateKeyList() {
  byId('kinfo').textContent = selectedKey
    ? `Spiller ${selectedKey[0] + 1}: Tryk på den tast, du vil bruge til "${KEY_ACTIONS[selectedKey[1]]}".`
    : 'Tryk på et felt, og tryk så på den tast, du vil bruge.';
  byId('klist').innerHTML = playerKeys
    .map(
      (keysOfPlayer, n) =>
        `<div class="kp"><strong><i style="background:${PLAYER_COLORS[n]}">` +
        `</i>Spiller ${n + 1}</strong><div class="kr">${[2, 0, 1, 3, 4].map((a) => `<span>${KEY_ACTIONS[a]}<button id="k-${n}-${a}"` + ` class="${selectedKey && selectedKey[0] === n && selectedKey[1] === a ? 'on' : ''}">${selectedKey && selectedKey[0] === n && selectedKey[1] === a ? '?' : escapeHtml(keyLabel(keysOfPlayer[a]))}</button></span>`).join('')}</div>` +
        '</div>',
    )
    .join('');
}

// Åbner tastevalget.
function openKeys() {
  screenBeforeKeys = mode;
  previousScreen = mode === 'pause' ? 'pause' : 'menu';
  selectedKey = null;
  showScreen('keys');
  updateKeyList();
  byId('keys').scrollTop = 0;
}

// Lukker tastevalget.
function closeKeys() {
  selectedKey = null;
  showScreen(screenBeforeKeys);
  updateHelpText();
  if (screenBeforeKeys === 'coop') {
    updateLobby();
  }
  document.activeElement?.blur();
}

document.querySelectorAll('.kb').forEach((b) => (b.onclick = openKeys));

byId('kx').onclick = byId('kdone').onclick = closeKeys;

byId('kreset').onclick = () => {
  DEFAULT_KEYS.forEach((r, n) => (playerKeys[n] = [...r]));
  store.set('keys', playerKeys);
  selectedKey = null;
  updateKeyList();
};

byId('klist').addEventListener('click', (e) => {
  const m = /^k-(\d)-(\d)$/.exec(e.target.id);
  if (!m) {
    return;
  }
  selectedKey = [+m[1], +m[2]];
  updateKeyList();
  document.activeElement?.blur();
});

let ignoredKeyUp = null;

addEventListener(
  'keydown',
  (e) => {
    if (mode !== 'keys' || !selectedKey) {
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) {
      return;
    }
    const c = e.code;
    if (c === 'Escape') {
      selectedKey = null;
      updateKeyList();
      return;
    }
    if (!c || /^(Meta|F\d|OS)/.test(c)) {
      byId('kinfo').textContent = 'Den tast kan ikke bruges. Prøv en anden.';
      return;
    }
    const [n, a] = selectedKey;
    const old = playerKeys[n][a];
    let sw = '';
    playerKeys.forEach((r, i) =>
      r.forEach((k, q) => {
        if (k === c && (i !== n || q !== a)) {
          r[q] = old;
          sw = ` Spiller ${i + 1} har nu fået "${keyLabel(old)}" til "${KEY_ACTIONS[q]}".`;
        }
      }),
    );
    playerKeys[n][a] = c;
    if (e.key && e.key.length === 1 && e.key !== ' ') {
      savedKeyLabels[c] = e.key.toUpperCase();
      store.set('klab', savedKeyLabels);
    }
    store.set('keys', playerKeys);
    ignoredKeyUp = c;
    selectedKey = null;
    updateKeyList();
    byId('kinfo').textContent = `Gemt: ${keyLabel(c)}.${sw}`;
    sounds.click();
  },
  true,
);

addEventListener(
  'keyup',
  (e) => {
    if (ignoredKeyUp === e.code) {
      ignoredKeyUp = null;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
