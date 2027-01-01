/*
  Menuen Byg med otte grupper og forslag til, hvad skistedet mangler.
  Hver ting har et mærke som lift:chair eller b:hotel: først slagsen, så typen.
  Forslagene bruger gæsternes klager (state.say), deres ønsker (state.ons) og det næste gode råd.
*/

// Byg-menuen: otte faste grupper, korte linjer og et forslag til, hvad der mangler
// Husker, om hjælpen om løjpernes farver er foldet ud.
let colorHelpOpen = 0;

// Den størrelse lifte, der vises i Byg-menuen: små, stole, gondoler eller baner.
let liftGroupTab = 'sm';

// De ting, man har bygget for nylig, så de er hurtige at finde igen.
let recentBuilds = [];

try {
  recentBuilds = JSON.parse(localStorage.getItem('snetoppen-sidst') || '[]');
  if (!Array.isArray(recentBuilds)) {
    recentBuilds = [];
  }
} catch {}

// De otte grupper i Byg-menuen med navn, tilpasset sommer eller vinter.
const buildTabs = () => [
  ['forslag', 'Forslag'],
  ['løj', isSummerNow() ? 'Ruter' : 'Løjper'],
  ['lift', 'Lifte'],
  ['vej', 'Vej og grund'],
  ['hus', 'Hotel og mad'],
  ['drift', 'Service'],
  ['sjov', 'Sjov'],
  ['pynt', 'Pynt'],
];

// Billedet på hver gruppe i Byg-menuen.
const buildTabIcons = {
  løj: () => pisteIcon,
  lift: () => `<img src="${thumbnails.chair4}" alt="">`,
  vej: () => pathIcons.gade,
  hus: () => `<img src="${thumbnails.hotel}" alt="">`,
  drift: () => `<img src="${thumbnails.redning}" alt="">`,
  sjov: () => `<img src="${thumbnails.karrusel}" alt="">`,
  pynt: () => `<img src="${thumbnails.traeer}" alt="">`,
  forslag: () => `<svg class="pi" viewBox="0 0 24 24" aria-hidden="true">${ICONS.star}</svg>`,
};

// Laver en knap i Byg-menuen med billede, navn, forklaring og pris.
const buildRow = (at, img, n, i, p, kl = '', hv = '') =>
  `<button class="rk" ${at}>${img}<span><b>${n}</b>${hv ? `<i>${hv}</i>` : ''}<small>${i}</small>` +
  `</span><em class="${kl}">${p}</em></button>`;

// Navn, forklaring og ikon til løjper, kælkebakker og cykelruter, som man selv tegner.
const DRAWN_RUNS = {
  piste: ['Løjpe', 'Tegn den selv fra en lift eller midt på en anden løjpe', () => pisteIcon],
  kaelk: ['Kælkebakke', 'For alle, også dem uden ski', () => pisteIcon.replaceAll('#1c6fd0', '#e8791c')],
  mtb: [
    'Cykelrute',
    'Tegn den fra toppen af en lift. Hop og broer kommer selv',
    () => pisteIcon.replaceAll('#fff', '#9b6a3f'),
  ],
};

// Finder den rigtige knap til en ting i Byg-menuen, eller ingen hvis årstiden ikke passer.
function buildRowFor(id, reason) {
  const [kind, buildType] = id.split(':');
  if (kind === 'piste') {
    const drawnRun = DRAWN_RUNS[buildType];
    return drawnRun && (buildType === 'mtb') === isSummerNow()
      ? buildRow(`data-b="${id}"`, drawnRun[2](), drawnRun[0], drawnRun[1], 'Efter længde', '', reason)
      : '';
  }
  if (kind === 'vej') {
    const pathType = PATH_TYPES[buildType];
    if (!pathType || (buildType === 'lang' && isSummerNow()) || (buildType === 'vandre' && !isSummerNow())) {
      return '';
    }
    return buildRow(
      `data-b="${id}"`,
      pathIcons[buildType],
      pathType.name,
      pathType.info,
      'Efter længde',
      '',
      reason,
    );
  }
  if (kind === 'lift') {
    const liftType = LIFT_TYPES[buildType];
    return liftType
      ? buildRow(
          `data-b="${id}"`,
          `<img src="${thumbnails[buildType]}" alt="">`,
          liftType.name,
          `${liftType.cap} ${liftType.cap > 1 ? 'pladser' : 'plads'}, op til ${formatNumber(liftType.max * 10)} m. ${liftType.info}`,
          'fra ' + formatKr(liftType.base),
          canAfford(liftType.base) ? '' : 'low',
          reason,
        )
      : '';
  }
  const buildingType = BUILDING_TYPES[buildType];
  if (
    !buildingType ||
    (buildType === 'scene' && !isSummerNow()) ||
    (buildType === 'isslot' && isSummerNow()) ||
    (['udsigt', 'sø'].includes(buildType) && !isSummerNow()) ||
    (buildingType.hop && isSummerNow())
  ) {
    return '';
  }
  const imageHtml = `<img src="${thumbnails[buildType]}" alt="">`;
  if (buildingType.shop && !starProfile.own.includes(buildingType.shop)) {
    return reason
      ? ''
      : buildRow(
          'data-open2="butik"',
          imageHtml,
          buildingType.n,
          'Lås op i butikken',
          SHOP_ITEMS[buildingType.shop].c + ' ' + starIcon,
          'laas',
        );
  }
  return buildRow(
    `data-b="${id}"`,
    imageHtml,
    buildingType.n,
    buildingType.i,
    buildType === 'flad' ? 'Efter størrelse' : formatKr(buildingType.c),
    buildType === 'flad' || canAfford(buildingType.c) ? '' : 'low',
    reason,
  );
}

// Hvilke bygninger der hjælper på gæsternes forskellige klager.
const COMPLAINT_FIXES = {
  mad: ['restaurant', 'cafe'],
  fuld: ['restaurant', 'cafe'],
  toilet: ['toilet'],
  seng: ['hotel', 'hytte'],
  leje: ['leje'],
  hjælp: ['redning'],
  park: ['parkering'],
};

// Foreslår højst fire ting at bygge ud fra klager, ønsker og næste skridt i spillet.
function buildSuggestions() {
  const suggestions = [];
  const alreadyAdded = new Set();
  const addSuggestion = (id, reason) => {
    if (alreadyAdded.has(id) || suggestions.length > 3) {
      return;
    }
    const rowHtml = buildRowFor(id, reason);
    if (rowHtml) {
      alreadyAdded.add(id);
      suggestions.push(rowHtml);
    }
  };
  for (const [k, complaintCount] of Object.entries(state.say || {})
    .filter((x) => x[1] > 3)
    .sort((a, b) => b[1] - a[1])) {
    const reason = `${complaintCount} gæster klager: ${COMPLAINTS[k]}`;
    if (COMPLAINT_FIXES[k]) {
      const options = COMPLAINT_FIXES[k];
      addSuggestion(
        'b:' + (options.find((t) => canAfford(BUILDING_TYPES[t].c)) || options[options.length - 1]),
        reason,
      );
    } else if (k === 'let' || k === 'svær') {
      addSuggestion(
        isSummerNow() ? 'piste:mtb' : 'piste:piste',
        `${complaintCount} gæster vil have ${k === 'let' ? 'sværere' : 'lettere'} ${isSummerNow() ? 'ruter' : 'løjper'}`,
      );
    } else if (k === 'kø') {
      addSuggestion(
        'lift:' + (['chair4', 'chair', 'tbar'].find((t) => canAfford(LIFT_TYPES[t].base)) || 'tbar'),
        reason,
      );
    }
  }
  (state.ons || []).forEach((wish, i) => {
    if (wish.k !== 'hund' && suggestions.length < 4) {
      const wishHelp = wishAction(wish);
      const t =
        wish.b && thumbnails[wish.b] ? `<img src="${thumbnails[wish.b]}" alt="">` : buildTabIcons.forslag();
      suggestions.push(
        buildRow(
          `data-hj="${i}"`,
          t,
          wish.t,
          wishHelp[0],
          '+' + formatKr(wish.r),
          'plus',
          `${wish.g} ønsker sig`,
        ),
      );
    }
  });
  const t = TIPS.findIndex((x) => !x[1]());
  const buildForTip = {
    0: 'lift:chair',
    1: 'piste:piste',
    2: 'b:garage',
    3: 'b:hotel',
    4: 'b:restaurant',
    5: 'b:redning',
    6: 'b:bar',
    7: 'piste:piste',
    9: 'vej:gade',
    11: 'lift:gondola',
  };
  if (buildForTip[t]) {
    addSuggestion(buildForTip[t], 'Næste skridt: ' + TIPS[t][0]);
  }
  return suggestions.join('');
}

// Sætter Byg-menuen sammen med grupper øverst og knapper til den valgte gruppe.
function buildSheet() {
  if (!buildTabIcons[buildTab]) {
    buildTab = 'forslag';
  }
  const heading = (t) => `<h3>${t}</h3>`;
  const buildRows = (a) => a.map((x) => buildRowFor(x)).join('');
  const isSummer = isSummerNow();
  let html = '';
  if (buildTab === 'forslag') {
    const suggestionsHtml = buildSuggestions();
    const recentHtml = recentBuilds
      .map((x) => buildRowFor(x))
      .filter(Boolean)
      .slice(0, 5)
      .join('');
    html =
      (suggestionsHtml
        ? heading('Det mangler dit skisted') + suggestionsHtml
        : '<p>Gæsterne savner ikke noget lige nu. Godt gået!</p>') +
      (recentHtml ? heading('Sidst brugt') + recentHtml : '');
  } else if (buildTab === 'løj') {
    html = isSummer
      ? buildRows(['piste:mtb', 'vej:vandre', 'b:udsigt', 'b:sø']) +
        '<p class="note">Skiløjper kan du tegne igen, når det bliver vinter.</p>'
      : buildRows(['piste:piste', 'piste:kaelk', 'vej:lang']) +
        ('<p class="note">Funpark, pukler, lys og snekanoner køber du på selve løjpen: ' +
          'Tryk på en løjpe, og se under Udstyr.</p>');
  } else if (buildTab === 'lift') {
    html =
      '<div class="tabs">' +
      Object.keys(LIFT_GROUPS)
        .map(
          (k) =>
            `<button data-lg="${k}" ${pressedAttribute(liftGroupTab, k)}>${
              { sm: 'Små', ch: 'Stole', go: 'Gondoler', xl: 'Baner' }[k]
            }</button>`,
        )
        .join('') +
      '</div>' +
      buildRows(
        Object.keys(LIFT_TYPES)
          .filter((k) => LIFT_TYPES[k].g === liftGroupTab)
          .map((k) => 'lift:' + k),
      );
  } else if (buildTab === 'vej') {
    html =
      buildRows(['vej:gade', 'vej:sti', 'vej:baand', 'vej:bil']) + heading('Grunden') + buildRows(['b:flad']);
  } else if (buildTab === 'hus') {
    html =
      heading('Overnatning') +
      buildRows(['b:hytte', 'b:hotel', 'b:grand']) +
      heading('Mad og drikke') +
      buildRows(['b:cafe', 'b:bageri', 'b:restaurant', 'b:bar']);
  } else if (buildTab === 'drift') {
    html =
      heading('Til gæsterne') +
      buildRows(['b:toilet', 'b:leje', 'b:skole', 'b:butik']) +
      heading('Løjperne') +
      buildRows(['b:garage']) +
      heading('Sikkerhed') +
      buildRows(['b:redning', 'b:hospital']) +
      heading('Trafik') +
      buildRows(['b:parkering']) +
      buildRow(
        'data-open2="trafik"',
        `<img src="${thumbnails.tog}" alt="">`,
        'Skitog',
        'Kører også, når vejen er sneet til',
        state.tog ? 'Bygget' : formatKr(TRAIN_STATION_COST),
        state.tog || canAfford(TRAIN_STATION_COST) ? '' : 'low',
      );
  } else if (buildTab === 'sjov') {
    html =
      buildRows(['b:karrusel', 'b:skojte', 'b:scene', 'b:hop1', 'b:hop2']) +
      (isSummer ? '' : '<p class="note">Stævner og skishow finder du under Mere.</p>');
  } else {
    html = buildRows(['b:snemand', 'b:traeer', 'b:baal', 'b:byhus', 'b:isslot', 'b:kirke']);
  }
  if (buildTab === 'løj') {
    html +=
      `<details ${colorHelpOpen ? 'open' : ''}><summary>Sådan får ${isSummer ? 'ruten' : 'løjpen'} sin farve</summary>` +
      '<p' +
      ' style="font-size:15px">Farven kommer af, hvor stejl den er. 28 % betyder, at den falder 28 m på 100 m. Sving på tværs af bjerget for at gøre den lettere.</p>' +
      gradeScale(-1) +
      '</details>';
  }
  return (
    '<div class="bgr" role="group" aria-label="Grupper">' +
    buildTabs()
      .map(
        ([k, n]) =>
          `<button data-tab="${k}" ${pressedAttribute(buildTab, k)}>${buildTabIcons[k]()}<b>${n}</b></button>`,
      )
      .join('') +
    `</div><div class="rks">${html}</div>`
  );
}
