/*
  Panelet, der kommer frem, når man trykker på noget på bjerget: en lift, en vej, en løjpe, en bygning eller en gæst.
  Hver funktion giver en overskrift og selve teksten. o er det, der er trykket på.
*/

// Knappen, der river det valgte ned.
const demolishButtonFor = (o) =>
  `<div class="act"><button data-a="kill">Riv ned (+${formatKr(o.kind ? resaleValue(o) : 0)})</button>`;

// Hvor megen vind liften tåler, og knappen til at køre alligevel.
function liftWindInfo(o) {
  const t = LIFT_TYPES[o.type];
  return ['mat', 'funi'].includes(t.k)
    ? ''
    : infoLine(
        'Tåler vind op til',
        formatNumber(windLimit(o)) + ' m/s',
        `Lige nu ${formatNumber(windSpeed())} m/s` +
          (o.vindluk
            ? '. Holder stille, til vinden lægger sig'
            : o.uro
              ? '. Kører langsomt og svajer'
              : ''),
      ) +
      `<div class="act"><button data-a="trods" ${pressedAttribute(!!o.trods, true)}>${o.trods ? 'Kører trods hård vind' : 'Kør trods hård vind'}</button></div>` +
      (o.trods
        ? '<p style="font-size:15px;' +
          'margin:6px 0">Tåler 5 m/s mere, men kører langsomt, slides hurtigere og skræmmer gæsterne.</p>'
        : '');
}

// Knapperne til at skifte liftens type.
function liftTypeButtons(o) {
  return Object.entries(LIFT_GROUPS)
    .map(
      ([q, n]) =>
        `<p class="lg">${n}</p><div class="types">` +
        Object.entries(LIFT_TYPES)
          .filter((x) => x[1].g === q)
          .map(([k, v]) => {
            const c = liftCost(k, o.len) - liftCost(o.type, o.len);
            const isCurrentType = k === o.type;
            const tooLong = o.len > v.max;
            return (
              `<button data-ty="${k}" ${pressedAttribute(isCurrentType, true)} ${isCurrentType || tooLong || (c > 0 && !canAfford(c)) ? 'disabled' : ''}><b>${v.name}</b>` +
              `<span>${v.cap} ${v.cap > 1 ? 'pladser' : 'plads'}<br>` +
              (isCurrentType
                ? 'Den har du nu'
                : tooLong
                  ? 'For kort rækkevidde'
                  : c > 0
                    ? formatKr(c)
                    : 'Får ' + formatKr(-c * 0.5)) +
              '</span></button>'
            );
          })
          .join('') +
        '</div>',
    )
    .join('');
}

// Oplysninger om en lift.
function liftSheet(o) {
  const demolishButton = demolishButtonFor(o);
  const t = LIFT_TYPES[o.type];
  return [
    o.name + '-liften',
    infoLine(
      'Type',
      t.name,
      `${t.cap} ${t.cap > 1 ? 'pladser' : 'plads'}, ${formatNumber(o.len * 10)} m lang`,
    ) +
      infoLine('Kapacitet', 'ca. ' + formatNumber(guestsPerHour(t, o.len, o.up)) + ' i timen') +
      infoLine(
        'Status',
        o.broken > 0
          ? '<span class="low">Gået i stå</span>'
          : !o.runs.length && !o.feeds.length
            ? '<span class="low">Mangler en løjpe fra toppen</span>'
            : state.h < 8 || state.h > 16.8
              ? 'Lukket for natten'
              : 'Kører',
      ) +
      infoLine('I kø', o.q.length) +
      infoLine('Ture i dag', formatNumber(o.rode)) +
      infoLine(
        'Løjper fra toppen',
        o.runs.length ? o.runs.map((p) => `<i class="dot d${p.diff}"></i>`).join('') : '0',
      ) +
      infoLine('Drift pr. dag', formatKr(t.run * (1 + 0.12 * (o.up.motor || 0)))) +
      (o.sne > 0
        ? `<p class="low">Liften er begravet i sne. ${formatNumber((1 - o.sne) * 100)} % er ryddet.</p>` +
          (state.staff.ryd
            ? `<div class="act"><button class="go" data-a="rydf" ${state.rydF === o.name ? 'disabled' : ''}>` +
              (state.rydF === o.name ? 'Bliver ryddet som den næste' : 'Ryd denne først') +
              '</button></div>'
            : '<p style="font-size:15px;' +
              'margin:6px 0">Ansæt snerydning under Ansatte, så går det meget hurtigere.</p>')
        : '') +
      liftWindInfo(o) +
      ((n) =>
        n
          ? `<div class="act"><button class="go" data-a="kobla">Kobl ${n} ${n === 1 ? 'løjpe' : 'løjper'} på køen</button>` +
            '</div>'
          : '')(state.pistes.filter((p) => hasLooseEnd(p) && rerouteToQueue(p)?.l === o).length) +
      '<h3>Skift type</h3>' +
      liftTypeButtons(o) +
      upgradeList(o) +
      (['mat', 'drag'].includes(t.k) ? '' : lookButtons(o, 'l')) +
      `<div class="act"><button data-a="edit">Flyt eller forlæng</button></div>` +
      demolishButton +
      (o.broken > 0
        ? `<button class="go" data-a="fix">Reparér nu, 6.000 kr</button>`
        : `<button class="go" data-a="pis">Tegn løjpe</button>`) +
      '</div>',
  ];
}

// Oplysninger om et transportbånd.
function walkwaySheet(o) {
  const v = PATH_TYPES[o.t];
  const demolishButton = demolishButtonFor(o);
  return [
    v.name,
    infoLine('Længde', formatNumber(o.len * 10) + ' m', 'Et bånd hver vej') +
      crossingsLine(o) +
      infoLine('Ture i dag', formatNumber(o.rode)) +
      `<p>${v.info}.</p>` +
      demolishButton +
      '<button class="go" data-a="edit">Ret eller flyt</button></div>',
  ];
}

// Oplysninger om en vandresti.
function hikingTrailSheet(o) {
  const v = PATH_TYPES[o.t];
  const demolishButton = demolishButtonFor(o);
  return [
    v.name,
    infoLine(
      'Længde',
      formatNumber(o.len * 10) + ' m',
      isLoop(o) ? 'Rundtur' : 'Ud og hjem ad samme vej',
    ) +
      infoLine('Højeste punkt', formatNumber(Math.max(...o.s.map((q) => q.y)) * 10) + ' m') +
      crossingsLine(o) +
      infoLine('Ture i dag', formatNumber(o.rode)) +
      '<h3>Det kan man opleve</h3>' +
      (o.mål?.length
        ? o.mål.map((m) => infoLine(BUILDING_TYPES[m.b.t].n, '')).join('')
        : '<p>Ikke noget endnu. Byg et udsigtspunkt, en bjergsø eller en varmestue tæt på stien.</p>') +
      (o.rec ? infoLine('Din rekord', formatRaceTime(o.rec)) : '') +
      ('<div class="act"><button class="go" data-a="løb">Løb den selv</button>' +
        '<button data-open2="stævne">Hold stævne</button></div>') +
      demolishButton +
      '<button class="go" data-a="edit">Ret eller flyt</button></div>',
  ];
}

// Oplysninger om et langrendsspor.
function skiTrackSheet(o) {
  const v = PATH_TYPES[o.t];
  const demolishButton = demolishButtonFor(o);
  return [
    v.name,
    infoLine(
      'Længde',
      formatNumber(o.len * 10) + ' m',
      isLoop(o) ? 'Rundt i ring' : 'Frem og tilbage',
    ) +
      infoLine('Ture i dag', formatNumber(o.rode)) +
      (o.tø
        ? '<p class="low">Sporet er lukket, fordi der mangler sne. ' +
          'Køb kunstsne, eller vent på snevejr.</p>'
        : '') +
      crossingsLine(o) +
      '<p>Langrendsløbere kommer af sig selv, når der er et spor. De behøver ingen lift.</p>' +
      (o.kryds
        ? ''
        : '<p>Tryk på Ret eller flyt, hvis sporet skal på bro over veje og løjper eller i tunnel.</p>') +
      (o.sne
        ? infoLine('Kunstsne', 'Ja', 'Sporet er hvidt hele vinteren')
        : `<div class="act"><button data-a="spsne" ${canAfford(trackSnowCost(o)) ? '' : 'disabled'}>Kunstsne på sporet, ${formatKr(trackSnowCost(o))}</button>` +
          '</div>') +
      (o.rec ? infoLine('Din rekord', formatRaceTime(o.rec), o.len < 50 ? '' : 'Én tur') : '') +
      '<div class="act">' +
      (o.tø ? '' : '<button class="go" data-a="løb">Løb den selv</button>') +
      '<button data-open2="stævne">Hold stævne</button></div>' +
      demolishButton +
      '<button data-a="edit">Ret eller flyt</button></div>',
  ];
}

// Oplysninger om en gågade, gangsti eller bilvej.
function streetSheet(o) {
  const v = PATH_TYPES[o.t];
  const demolishButton = demolishButtonFor(o);
  return [
    v.name,
    infoLine('Længde', formatNumber(o.len * 10) + ' m') +
      crossingsLine(o) +
      `<p>${v.info}.</p><h3>Skift type</h3><div class="types">` +
      Object.entries(PATH_TYPES)
        .filter(([k]) => k !== 'lang' && k !== 'baand' && k !== 'vandre')
        .map(([k, q]) => {
          const c = (q.per - v.per) * o.len;
          return (
            `<button data-vt="${k}" ${pressedAttribute(k === o.t, true)} ${k === o.t || (c > 0 && !canAfford(c)) ? 'disabled' : ''}><b>${q.name}</b>` +
            `<span>${k === o.t ? 'Nu' : c > 0 ? formatKr(c) : 'Gratis'}</span></button>`
          );
        })
        .join('') +
      '</div>' +
      (countCrookedHouses(o)
        ? `<div class="act"><button data-a="huse">Ret ${countCrookedHouses(o)} ${countCrookedHouses(o) > 1 ? 'huse' : 'hus'} ind efter vejen</button>` +
          '</div>'
        : '') +
      demolishButton +
      '<button class="go" data-a="edit">Ret eller flyt</button></div>',
  ];
}

// Oplysninger om en løjpe, kælkebakke eller cykelrute.
function pisteSheet(o) {
  const demolishButton = demolishButtonFor(o);
  return [
    `${state.pistes.indexOf(o) + 1}. ${o.name}`,
    infoLine(
      o.t ? 'Type' : 'Sværhedsgrad',
      `<i class="dot d${o.ci}"></i>${o.t ? 'Kælkebakke' : DIFFICULTY_NAMES[o.diff]}`,
      `Til ${o.t ? 'alle' : DIFFICULTY_AUDIENCE[o.diff]}. Stejlhed ${formatNumber(o.steep * 100)} %`,
    ) +
      (o.from ? infoLine('Deler sig fra', `<i class="dot d${o.from.p.ci}"></i>${o.from.p.name}`) : '') +
      (o.forks.length
        ? infoLine(
            'Gren til',
            o.forks.map((f) => `<i class="dot d${f.p.ci}"></i>${f.p.name}`).join('<br>'),
          )
        : '') +
      gradeScale(o.steep) +
      infoLine('Længde', formatNumber(o.len * 10) + ' m') +
      (o.join ? infoLine('Løber over i', `<i class="dot d${o.join.p.diff}"></i>${o.join.p.name}`) : '') +
      (o.til ? infoLine('Fører til', o.til.name + '-liften') : '') +
      (hasLooseEnd(o)
        ? `<div class="act"><button class="go" data-a="kobl">Kobl til køen ved ${(rerouteToQueue(o)?.l || {}).name}-liften</button>` +
          '</div>'
        : '') +
      (o.t
        ? ''
        : '<div class="act"><button data-a="gren">Tegn en ny ' +
          (o.mtb ? 'rute' : 'løjpe') +
          ' herfra</button></div>') +
      (o.tø
        ? '<p class="low">Løjpen er lukket, fordi der mangler sne. ' +
          'Køb snekanoner, eller vent på snevejr.</p>'
        : o.bar > 0.08
          ? `<p class="low">${formatNumber(o.bar * 100)} % af løjpen mangler sne. Snekanoner holder den hvid.</p>`
          : '') +
      (o.stop
        ? '<p class="low" style="margin:8px 0">Løjpen ender midt på bjerget. ' +
          'Tegn en ny, der fører videre ned</p>'
        : '') +
      (o.lav
        ? '<p class="low"' +
          ` style="margin:8px 0">Lukket af en lavine. Klar igen om ca. ${formatNumber(clearingHours(o))} ${formatNumber(clearingHours(o)) === '1' ? 'time' : 'timer'}</p>` +
          `<div class="act"><button class="go" data-a="ryd" ${canAfford(12e3) ? '' : 'disabled'}>Ryd med det samme, 12.000 kr</button>` +
          '</div>'
        : '') +
      (o.t || o.mtb
        ? ''
        : infoLine(
            'Lavinerisiko',
            o.up.hegn ? 'Sikret med hegn' : avalancheStart(o) ? 'Stejl side ovenover' : 'Ingen',
          )) +
      infoLine('Ture i dag', formatNumber(o.rode)) +
      (pisteScore(o)
        ? infoLine(
            'Gæsternes bedømmelse',
            pisteScore(o).toLocaleString('da-DK', { maximumFractionDigits: 1 }) + ' ' + starIcon,
            state.fav === o.name ? 'Gæsternes favorit' : '',
          )
        : '') +
      infoLine(o.mtb ? 'Rutens tilstand' : 'Sneens tilstand', formatNumber(o.q) + ' %') +
      progressBar(o.q) +
      pisteSnowHelp(o) +
      (o.open
        ? ''
        : '<p class="low" style="margin-top:8px">Den starter hverken ved en lift eller på en åben løjpe, så ingen bruger den</p>') +
      (o.rec ? infoLine('Din rekord', formatRaceTime(o.rec)) : '') +
      (o.mtb
        ? infoLine('Hop', o.hopd?.length || 0) +
          infoLine('Træbroer', o.bro?.length || 0) +
          ('<div class="act"><button class="go" data-a="prøv">Kør den selv</button>' +
            '<button data-open2="stævne">Hold stævne</button></div>')
        : `<div class="act"><button class="go" data-a="prøv">${o.t ? 'Kælk' : 'Kør'} den selv</button>${o.t ? '' : '<button data-open2="stævne">Hold stævne</button>'}</div>` +
          upgradeList(o)) +
      demolishButton +
      '<button class="go" data-a="edit">Ret ' +
      (o.mtb ? 'ruten' : 'løjpen') +
      '</button></div>',
  ];
}

// Øverst i en bygnings panel: senge, gæster inde, reddere på vagt eller en kort forklaring.
function buildingStatus(o) {
  const t = BUILDING_TYPES[o.t];
  const B1 = bedsOf(o);
  const capacity = capacityOf(o);
  return t.beds
    ? infoLine('Senge optaget', `${o.beds} af ${B1}`) + progressBar((o.beds / B1) * 100 + 36)
    : capacity
      ? infoLine(o.t === 'hospital' ? 'Patienter' : 'Gæster inde', `${o.in} af ${capacity}`) +
        (o.t === 'hospital'
          ? progressBar((o.in / capacity) * 100) +
            infoLine(
              'Sneambulancer',
              1 + (o.up.amb || 0),
              `${movers.filter((m) => m.k === 'amb' && m.st === o).length} henter patienter lige nu`,
            ) +
            infoLine('Raske igen i alt', formatNumber(o.vis)) +
            ('<p style="font-size:15px;' +
              'margin:8px 0">Sneambulancen henter patienter på redningsstationerne. ' +
              'Har du en helikopter, flyver den med de alvorligt skadede.</p>')
          : '')
      : o.t === 'redning'
        ? infoLine(
            'Reddere på stationen',
            rescueCrewSize(o),
            `${movers.filter((m) => m.st === o).length} er ude lige nu`,
          ) +
          infoLine(
            'Ventetid på hjælp i dag',
            state.acc.c ? formatNumber(state.acc.w / state.acc.c) + ' sek.' : 'Ingen hentet endnu',
          ) +
          (state.staff.red < staffNeeded().red
            ? `<p class="low">Du har kun ansat ${state.staff.red} af ${staffNeeded().red} reddere. Ansæt flere under Ansatte.</p>`
            : '') +
          ('<p style="font-size:15px;margin:8px 0">Den nærmeste station rykker altid ud. ' +
            'Stil derfor gerne en station oppe ved løjperne. ' +
            'Læge og helikopter hører til på hospitalet.</p>') +
          infoLine(
            'Venter på at komme på hospitalet',
            guests.filter((g) => g.b === o && g.flyt).length,
            state.b.some((b) => b.t === 'hospital')
              ? 'Sneambulancen eller hospitalets helikopter henter dem'
              : 'Byg et hospital i dalen, så de alvorligt skadede kan blive raske',
          )
        : `<p>${o.t === 'garage' ? 'Maskinerne kører løjperne glatte om natten og holder her om dagen' : t.i}</p>`;
}

// Knapperne til at gøre et hotel større eller mindre.
function hotelSizeButtons(o) {
  const t = BUILDING_TYPES[o.t];
  return t.beds
    ? '<h3>Skift størrelse</h3><div class="types">' +
      ['hytte', 'hotel', 'grand']
        .map((k) => {
          const c = BUILDING_TYPES[k].c - t.c;
          const isCurrentType = k === o.t;
          return (
            `<button data-bt="${k}" ${pressedAttribute(isCurrentType, true)} ${isCurrentType || (c > 0 && !canAfford(c)) ? 'disabled' : ''}><b>${BUILDING_TYPES[k].n}</b>` +
            `<span>${BUILDING_TYPES[k].beds} senge<br>${isCurrentType ? 'Det har du nu' : c > 0 ? formatKr(c) : 'Får ' + formatKr(-c * 0.5)}</span></button>`
          );
        })
        .join('') +
      '</div>'
    : '';
}

// Oplysninger om en bygning.
function buildingSheet(o) {
  const demolishButton = demolishButtonFor(o);
  const t = BUILDING_TYPES[o.t];
  return [
    t.n,
    buildingStatus(o) +
      (o.t === 'parkering' ? parkingInfo(o) : '') +
      (o.t === 'garage' ? garageInfo(o) : '') +
      (o.t === 'skole'
        ? infoLine(
            'Hold ude lige nu',
            skiClasses.filter((k) => k.b === o).length + ' af ' + Math.min(4, state.staff.lær),
            'Hver skilærer kan have ét hold med op til 6 begyndere',
          ) +
          (planSkiClass(o)
            ? infoLine('Øver på', planSkiClass(o).p.name)
            : '<p class="low">Der mangler en grøn eller blå løjpe fra en lift i nærheden. ' +
              'Indtil da undervises der kun ved skolen.</p>')
        : '') +
      (t.price
        ? infoLine(
            'Pris',
            formatKr(
              t.price *
                (t.beds
                  ? state.p.hotel * (1 + 0.2 * (o.up.std || 0))
                  : ['cafe', 'restaurant', 'bar'].includes(o.t)
                    ? state.p.mad
                    : 1),
            ),
          ) + infoLine('Indtjening i alt', formatKr(o.sum))
        : '') +
      ((t.cap || t.beds) && o.t !== 'hospital' ? infoLine('Besøg i alt', formatNumber(o.vis)) : '') +
      infoLine('Drift pr. dag', formatKr(t.up)) +
      hotelSizeButtons(o) +
      (UPGRADES_BY_BUILDING[o.t] ? upgradeList(o) : '') +
      (LOOK_BUILDINGS.includes(o.t) ? lookButtons(o, 'h') : '') +
      (INTERIOR_SIZES[o.t]
        ? `<div class="act"><button class="go" data-a="inde">${openInterior?.b === o ? 'Læg taget på' : 'Kig indenfor'}</button></div>`
        : '') +
      demolishButton +
      '<button data-a="edit">Flyt</button></div>',
  ];
}

// Hvad gæsten er i gang med lige nu, skrevet med ord.
function guestActivity(o) {
  return {
    idle: 'Kigger sig omkring',
    walk: o.out ? 'På vej hjem' : 'På vej',
    queue: 'Står i kø',
    board: 'Stiger på liften',
    off: 'Stiger af liften',
    ride: 'Kører op med liften',
    xc: summerMode ? (o.pau > 0 ? 'Holder pause og nyder udsigten' : 'På vandretur') : 'Løber langrend',
    plop: 'Sidder i sneen og samler mod',
    pud: 'Kører offpiste',
    stop: 'Stoppet af skipatruljen',
    klasse: o.staff ? 'Samler sit hold' : 'Venter på resten af holdet',
    lær: o.staff ? 'Kører forrest for sit hold' : 'Følger efter skilæreren',
    ski: (o.br ? 'Står på snowboard' : 'Står på ski') + (o.piste ? ' på ' + o.piste.name : ''),
    down:
      'Er faldet: ' +
      (INJURY_NAMES[o.sev] || '').toLowerCase() +
      (o.help ? '. Hjælpen er på vej' : o.sev > 1 ? '. Venter på hjælp' : ''),
    sled: 'Bliver kørt til redningsstationen',
    in: 'Er inde i ' + (o.b ? BUILDING_TYPES[o.b.t].n.toLowerCase() : ''),
    sleep: 'Sover på ' + (o.hotel ? BUILDING_TYPES[o.hotel.t].n.toLowerCase() : ''),
  }[o.st];
}

// Oplysninger om en gæst eller en skilærer.
function guestSheet(o) {
  const activityText = guestActivity(o);
  if (o.staff) {
    return [
      o.name + ', skilærer',
      `<p style="font-size:18px;font-weight:600;margin-bottom:6px">”${o.say}”</p>` +
        infoLine('Lige nu', activityText) +
        infoLine('Elever på holdet', o.kl ? o.kl.m.length : 0) +
        (o.kl ? infoLine('Øver på', `<i class="dot d${o.kl.p.diff}"></i>${o.kl.p.name}`) : ''),
    ];
  }
  return [
    `${o.name}, ${o.age} år`,
    (o.say ? `<p style="font-size:18px;font-weight:600;margin-bottom:6px">”${o.say}”</p>` : '') +
      infoLine('Lige nu', activityText) +
      infoLine('Type', GUEST_TYPES[o.ty || 'alm'].n, GUEST_TYPES[o.ty || 'alm'].i) +
      infoLine('Niveau', `<i class="dot d${o.sk}"></i>${DIFFICULTY_NAMES[o.sk]}`) +
      (o.bod
        ? infoLine('Bøder', o.bod > 1 ? 'Har mistet liftkortet' : '1, næste gang ryger liftkortet')
        : '') +
      infoLine('Humør', formatNumber(o.mood) + ' %') +
      progressBar(o.mood) +
      infoLine('Sult', formatNumber(Math.min(100, o.hun)) + ' %') +
      infoLine('Energi', formatNumber(Math.max(0, o.en)) + ' %') +
      infoLine('Har brugt', formatKr(o.spent)) +
      ('<div class="act"><button class="go" data-a="følg">Følg med</button>' +
        '<button data-a="følgø">Se med gæstens øjne</button></div>'),
  ];
}

// Panelerne for de forskellige slags veje. Resten bruger streetSheet.
const PATH_SHEETS = { baand: walkwaySheet, vandre: hikingTrailSheet, lang: skiTrackSheet };

// Vælger det panel, der passer til det, der er trykket på.
function objectSheet(o) {
  if (!o) {
    return ['', ''];
  }
  if (o.kind === 'vej') {
    return (PATH_SHEETS[o.t] || streetSheet)(o);
  }
  return ({ lift: liftSheet, piste: pisteSheet, b: buildingSheet }[o.kind] || guestSheet)(o);
}
