/*
  Sangknappen og hjælpen bag spørgsmålstegnene.
*/

document.querySelectorAll('.sg').forEach((b) =>
  b.addEventListener('click', () => {
    chosenSong = chosenSong >= SONGS.length - 1 ? -1 : chosenSong + 1;
    store.set('song', chosenSong);
    if (musicOff) {
      musicOff = false;
      store.set('nosong', false);
      updateSoundIcons();
    }
    updateSongButtons();
  }),
);

updateSongButtons();

// Ikoner til hjælpen
const HELP_ICONS = {
  go:
    '<circle cx="24" cy="24" r="20" fill="#e3d6ff"/><path d="M15 9v31"' +
    ' stroke="#8b93b5" stroke-width="4" stroke-linecap="round"/><path d="M17 11l20 8-20 8z"' +
    ' fill="#ff4f9a"/>',
  key:
    '<rect x="17" y="8" width="14" height="14" rx="4" fill="#4a78ff"/>' +
    '<rect x="2" y="24" width="14" height="14" rx="4" fill="#4a78ff"/>' +
    '<rect x="17" y="24" width="14" height="14" rx="4" fill="#4a78ff"/>' +
    '<rect x="32" y="24" width="14" height="14" rx="4" fill="#4a78ff"/>' +
    '<path d="M24 12l4 6h-8zM24 34l-4-6h8zM6 31l6-4v8zM42 31l-6-4v8z" fill="#fff"/>',
  fall:
    '<path d="M24 5v24M14 20l10 11 10-11" fill="none" stroke="#ff5a5f" stroke-width="5"' +
    ' stroke-linecap="round" stroke-linejoin="round"/><g fill="#b9d3f5">' +
    '<circle cx="13" cy="39" r="6"/><circle cx="24" cy="37" r="8"/>' +
    '<circle cx="35" cy="39" r="6"/></g>',
  star:
    '<path' +
    ' fill="#ffb700" d="M24 4l6 12.6 13.8 1.8-10 9.6 2.500 13.700L24 35l-12.300 6.700 2.500-13.700-10-9.600L18 16.600z"/>',
  gem:
    '<path d="M24 3l17 15-17 27L7 18z" fill="#a35cff"/><path d="M24 3l-7 15 7 27 7-27zM7 18h34"' +
    ' fill="#d6b5ff" stroke="#5b1fc4" stroke-width="1.500"/>',
  cup:
    '<path d="M12 7h24v9a12 12 0 0 1-24 0z" fill="#ffc928"/>' +
    '<path d="M12 10H6a7 7 0 0 0 8 10M36 10h6a7 7 0 0 1-8 10" fill="none"' +
    ' stroke="#ffc928" stroke-width="4"/><path d="M21 27h6v8h7v6H14v-6h7z" fill="#e59f00"/>',
  cloud:
    '<g fill="#a9c8f0"><circle cx="14" cy="30" r="9"/><circle cx="25" cy="24" r="12"/>' +
    '<circle cx="36" cy="30" r="8"/></g><path d="M22 19q1-5 5-4 4 2 0 6-2 1-2 4M25 30v.500"' +
    ' stroke="#8a3ffc" stroke-width="3.500" fill="none" stroke-linecap="round"/>',
  bag:
    '<path d="M9 18h30l-3 24H12z" fill="#ff4f9a"/><path d="M16 21v-7a8 8 0 0 1 16 0v7"' +
    ' fill="none" stroke="#2b1a5a" stroke-width="4" stroke-linecap="round"/>',
  two:
    '<circle cx="16" cy="26" r="11" fill="#ff6fb5"/><circle cx="33" cy="26" r="11"' +
    ' fill="#4a78ff"/><g fill="#2b1a5a"><circle cx="13" cy="24" r="2"/>' +
    '<circle cx="20" cy="24" r="2"/><circle cx="30" cy="24" r="2"/>' +
    '<circle cx="37" cy="24" r="2"/></g>',
  lock:
    '<rect x="10" y="21" width="28" height="22" rx="6" fill="#ffb400"/>' +
    '<path d="M16 21v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#7d7a96" stroke-width="5"/>' +
    '<circle cx="24" cy="31" r="3.500" fill="#2b1a5a"/>',
  hand:
    '<rect x="5" y="30" width="38" height="11" rx="4" fill="#38d67a"/>' +
    '<path d="M24 4v18M16 14l8 9 8-9" fill="none" stroke="#8a3ffc" stroke-width="5"' +
    ' stroke-linecap="round" stroke-linejoin="round"/>',
  move:
    '<rect x="13" y="17" width="22" height="14" rx="4" fill="#ff9222"/>' +
    '<path d="M8 18l-6 6 6 6M40 18l6 6-6 6M18 10l6-6 6 6M18 38l6 6 6-6" fill="none"' +
    ' stroke="#2b1a5a" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>',
  turn:
    '<path d="M38 24a14 14 0 1 1-5-11" fill="none" stroke="#17c3d6" stroke-width="5"' +
    ' stroke-linecap="round"/><path d="M36 4v11H25z" fill="#17c3d6"/>',
};

// Hjælpeteksterne.
const HELP_TEXTS = {
  menu: () => [
    'Sådan spiller du',
    [
      [
        'go',
        '<b>Målet:</b> Hop fra plade til plade, til du når det næste flag. Så er banen klaret. ' +
          'Efter bane 50 venter pokalen og legepladsen.',
      ],
      [
        'key',
        isTouch
          ? '<b>Styring:</b> Løb med venstre tommel, og hop med knappen til højre. ' +
            'Træk på himlen for at kigge rundt.'
          : `<b>Styring:</b> Løb med ${escapeHtml([0, 2, 1, 3].map((i) => keyLabel(playerKeys[0][i])).join(', '))}, og hop med ${escapeHtml(keyLabel(playerKeys[0][4]))}. ` +
            'Træk med musen for at kigge rundt.',
      ],
      [
        'fall',
        '<b>Falder du ned?</b> Så starter du igen ved det sidste flag. ' +
          'Du kan prøve lige så mange gange, du vil.',
      ],
      ['star', '<b>Stjerner:</b> Saml dem på vejen, og brug dem i butikken til tøj og snyd.'],
      [
        'cloud',
        '<b>Hemmeligt:</b> Der gemmer sig krystalbaner i nogle af skyerne lige under banerne. ' +
          'Tør du hoppe ned i dem?',
      ],
      ['lock', '<b>Verdener:</b> Lås nye steder op, for eksempel Rummet og Slikland.'],
      [
        'two',
        '<b>Multiplayer:</b> Spil sammen på samme skærm eller på hver sin skærm. ' +
          'I kan også spille de baner, I selv har bygget.',
      ],
      ['hand', '<b>Byg din egen bane:</b> Lav en bane, og prøv den selv.'],
    ],
  ],
  shop: () => [
    'Sådan optjener du',
    [
      ['star', '<b>Stjerner:</b> Du får 1 for hver stjerne, du samler på banerne.'],
      ['cup', 'Du får 10 stjerner, når du når pokalen eller klarer en af de andre verdener.'],
      ['two', 'I multiplayer får du 3 stjerner for hver bane, I klarer, og 15, når I har klaret dem alle.'],
      [
        'gem',
        '<b>Krystaller:</b> Find de hemmelige krystalbaner. Hver krystal kan kun tages én gang. ' +
          'Du får 10 ekstra, første gang du når igennem en krystalbane.',
      ],
      ['lock', 'Første gang du klarer en ny verden, får du også 10 krystaller.'],
      [
        'bag',
        '<b>Brug dem:</b> Stjerner køber tøj og snyd. ' +
          'Krystaller køber de lilla ting, for eksempel vinger og kæledyr. ' +
          'Skal du låse en verden op, bruger du begge dele.',
      ],
      ['hand', 'På baner, du selv har bygget, får man ikke stjerner til butikken.'],
    ],
  ],
  worlds: () => [
    'Sådan låser du op',
    [
      [
        'go',
        '<b>Klar en verden:</b> Når du klarer de første 8 baner i en verden, åbner den næste. ' +
          'De sidste 4 baner er svære. ' +
          'Rummet åbner, når du har klaret de første 10 baner i Himlen.',
      ],
      [
        'lock',
        '<b>Eller køb den:</b> Tryk på en låst verden for at se, hvor mange stjerner og krystaller den koster.',
      ],
      ['gem', 'Du får 10 krystaller, første gang du klarer en verden.'],
      ['star', 'Skal du bruge flere stjerner? Så spil baner, og saml dem på vejen.'],
    ],
  ],
  builds: () => [
    'Sådan bygger du',
    [
      ['hand', '<b>Tryk på en ting forneden.</b> Så lægger den sig foran den, du har valgt.'],
      ['move', '<b>Træk i en ting</b> for at flytte den. Træk i himlen for at se dig omkring.'],
      [
        'turn',
        '<b>Drej</b> en plade, hvis banen skal svinge. ' + 'Den næste ting lægger sig den vej, pladen peger.',
      ],
      [
        'star',
        '<b>Pynt og farer:</b> Stjerner, flammer, lasere og kugler lægger sig oven på den plade, du har valgt.',
      ],
      [
        'go',
        '<b>Flag og mål:</b> Et flag er et sted, man starter igen, når man falder. ' + 'Målet slutter banen.',
      ],
      [
        'cup',
        '<b>Prøv banen</b>, når du er klar. Du kan altid bygge videre bagefter. ' +
          'Banen bliver gemt i den browser, du bygger i.',
      ],
    ],
  ],
};

let focusBeforeHelp = null;

// Viser hjælpen.
function openHelp(topic) {
  const [title, lines] = HELP_TEXTS[topic]();
  focusBeforeHelp = document.activeElement;
  byId('ht').textContent = title;
  byId('hbody').innerHTML = lines
    .map(
      ([i, x]) =>
        `<div class="hw"><svg viewBox="0 0 48 48" aria-hidden="true">${HELP_ICONS[i]}</svg>` +
        `<p>${x}</p></div>`,
    )
    .join('');
  byId('hback').hidden = false;
  byId('hbox').scrollTop = 0;
  byId('hok').focus({ preventScroll: true });
  sounds.click();
}

// Lukker hjælpen.
const closeHelp = () => {
  byId('hback').hidden = true;
  focusBeforeHelp?.blur?.();
  document.activeElement?.blur();
};

document
  .querySelectorAll('[data-h]')
  .forEach((b) => b.addEventListener('click', () => openHelp(b.dataset.h)));

byId('hx').onclick = byId('hok').onclick = closeHelp;

byId('hback').addEventListener('click', (e) => {
  if (e.target === byId('hback')) {
    closeHelp();
  }
});

addEventListener(
  'keydown',
  (e) => {
    if (byId('hback').hidden) {
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      closeHelp();
    }
    if ((e.code !== 'Enter' && e.code !== 'Space' && e.code !== 'Tab') || e.code === 'Escape') {
      e.stopImmediatePropagation();
    }
  },
  true,
);
