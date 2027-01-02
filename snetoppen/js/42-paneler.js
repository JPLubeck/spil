/*
  Indholdet af alle paneler, fx økonomi, ansatte, gæster, stævner og sæson.
  Hver funktion i tabellen giver en overskrift og panelets indhold.
  Knapperne har et data-mærke, fx data-a eller data-f. Filen panel-knapper bestemmer, hvad der sker ved et tryk.
  Korte felter: state.p er priser, state.b bygninger, state.ev stævner, state.rep omdømme fra 0 til 100, og up er opgraderinger.
*/

// Den fane, der er åben under Ansatte: overblik, folk eller skihold.
let staffTab = 'alle';

// Den slags ansatte, der vises på fanen Folk.
let shownStaffRole = 'lift';

// De tre faner øverst under Ansatte.
const staffTabButtons = () =>
  '<div class="tabs three">' +
  [
    ['alle', 'Overblik'],
    ['folk', 'Folk'],
    ['hold', 'Skihold'],
  ]
    .map((t) => `<button data-stab="${t[0]}" ${pressedAttribute(staffTab, t[0])}>${t[1]}</button>`)
    .join('') +
  '</div>';

// Viser de ansatte én for én med erfaring, løn og knapper til kursus, leder og fyring.
const employeeSheet = () => {
  syncStaffList();
  const employees = state.folk
    .filter((employee) => employee.r === shownStaffRole)
    .sort((a, b) => b.l - a.l || b.x - a.x);
  return (
    '<div class="chips">' +
    Object.entries(STAFF_TYPES)
      .map(
        ([k, role]) => `<button data-role="${k}" ${pressedAttribute(shownStaffRole, k)}>${role.n}</button>`,
      )
      .join('') +
    '</div>' +
    (employees.length
      ? employees
          .map((employee) => {
            const i = state.folk.indexOf(employee);
            const experienceLevel = skillLevel(employee);
            return (
              '<div class="fk">' +
              staffFace(
                employee.f,
                {
                  lift: '#e8791c',
                  prep: '#c9302c',
                  red: '#d3222c',
                  tek: '#f0b323',
                  lær: '#1f8f4d',
                  lav: '#e8791c',
                  pat: '#7a3fa0',
                  serv: '#1c6fd0',
                }[employee.r],
                employee.n,
              ) +
              `<div><b>${employee.n}${employee.l ? ' (leder)' : ''}</b><small>${SKILL_NAMES[experienceLevel]}, ${formatNumber(employee.x)} dage. ${formatKr(staffWage(employee))} om dagen${employee.k ? `. På kursus i ${employee.k} dage` : ''}</small>` +
              `<div class="mini"><button data-fk="${i}:k" ${employee.k || experienceLevel > 2 || !canAfford(3500) ? 'disabled' : ''}>Kursus 3.500 kr</button>` +
              `<button data-fk="${i}:l">${employee.l ? 'Fjern som leder' : 'Gør til leder'}</button>` +
              `<button data-fk="${i}:f">Fyr</button></div></div></div>`
            );
          })
          .join('')
      : '<p>Der er ingen ansat her endnu.</p>') +
    ('<p class="note">Erfaring kommer med tiden. ' +
      'Et kursus tager 2 dage og giver 8 dages erfaring. ' +
      'En leder gør hele gruppen 10 % bedre.</p>')
  );
};

// Viser skiholdet og de talenter, man kan ansætte lige nu.
const teamSheet = () => {
  if (!state.cand.length) {
    state.cand = [makeTalent(), makeTalent(), makeTalent()];
  }
  const athleteRow = (t, buttonsHtml) =>
    `<div class="fk">${staffFace(t.f, '#1c6fd0', t.n)}<div><b>${t.n}</b><small>Niveau ${formatNumber(t.niv)}. Bedst til ${DISCIPLINES[t.sp].n.toLowerCase()}</small>${progressBar(Math.max(36, t.niv))}<div` +
    ` class="mini">${buttonsHtml}</div></div></div>`;
  return (
    `<h3>Dit hold (${state.team.length} af 4)</h3>` +
    (state.team.length
      ? state.team
          .map((t, i) =>
            athleteRow(
              t,
              TRAINING_LEVELS.map(
                (training, k) =>
                  `<button data-traen="${i}:${k}" ${pressedAttribute(t.tr, k)}>${training.n}${training.c ? ' ' + formatKr(training.c) : ''}</button>`,
              ).join('') + `<button data-tf="${i}">Opsig</button>`,
            ),
          )
          .join('')
      : '<p>Du har ingen løbere endnu. De kan vinde præmier til stævnerne.</p>') +
    '<h3>Talenter lige nu</h3>' +
    state.cand
      .map((t, i) => {
        const hirePrice = Math.round((t.niv * t.niv * 9) / 500) * 500;
        return athleteRow(
          t,
          `<button data-th="${i}" ${state.team.length > 3 || !canAfford(hirePrice) ? 'disabled' : ''}>Ansæt for ${formatKr(hirePrice)}</button>`,
        );
      })
      .join('') +
    ('<p class="note">Der kommer nye talenter hver femte dag. ' + 'Løn er 600 kr om dagen plus træning.</p>')
  );
};

// Indholdet af alle paneler: hver funktion giver en overskrift og selve teksten.
const SHEETS = {
  butik: () => {
    const shopSection = (t, n, i) =>
      `<h3>${n}</h3><p class="note">${i}</p><div class="types">` +
      Object.entries(SHOP_ITEMS)
        .filter((x) => x[1].t === t)
        .map(([k, s]) => {
          const o = starProfile.own.includes(k);
          return (
            `<button data-buy="${k}" ${pressedAttribute(o, true)} ${o || starBalance() < s.c ? 'disabled' : ''}>` +
            (s.b
              ? `<img src="${thumbnails[s.b]}" alt="">`
              : `<i class="sw" style="background:#${s.col.toString(16).padStart(6, '0')};border-color:#${(s.bub || s.rf).toString(16).padStart(6, '0')}"></i>`) +
            `<b>${s.n}</b><span>${o ? 'Din' : s.c + ' ' + starIcon}</span></button>`
          );
        })
        .join('') +
      '</div>';
    return [
      'Butik',
      infoLine(
        'Dine stjerner',
        starBalance() + ' ' + starIcon,
        'Fra medaljer, stævner og sæsoner. Kan ikke købes for rigtige penge',
      ) +
        shopSection('l', 'Farver til lifte', 'Tryk på en lift for at give den farve på.') +
        shopSection('h', 'Hustyper', 'Tryk på en bygning for at skifte udseende.') +
        shopSection('t', 'Til byen', 'Låser op for nyt i Byg under By og veje.'),
    ];
  },
  stævne: () => {
    if (!!DISCIPLINES[eventPlan.k].s !== isSummerNow()) {
      eventPlan.k = isSummerNow() ? 'ds' : 'sl';
    }
    const possibleVenues = findVenues(eventPlan.k, eventPlan.lvl);
    if (!possibleVenues.some((v) => v.id === eventPlan.v)) {
      eventPlan.v = possibleVenues[0]?.id || '';
    }
    const e = { ...eventPlan, day: state.day + eventPlan.d };
    const m = missingForEvent(e);
    const L = EVENT_LEVELS[eventPlan.lvl];
    const dayTaken = state.ev.some((q) => q.day === e.day && !q.done);
    const plannedEvents = state.ev.filter((q) => !q.done && q.day >= state.day);
    return [
      'Stævner',
      (isSummerNow() ? '' : '<div class="act"><button class="go" data-open2="ol">Vinter-OL</button></div>') +
        (plannedEvents.length
          ? '<h3>Planlagt</h3>' +
            plannedEvents
              .map((q) =>
                infoLine(
                  `${DISCIPLINES[q.k].n}, ${EVENT_LEVELS[q.lvl].n.toLowerCase()}`,
                  q.day === state.day
                    ? 'I dag kl. 10'
                    : 'Om ' + (q.day - state.day) + (q.day - state.day > 1 ? ' dage' : ' dag'),
                  q.k === 'hop' ? 'Skihoppet' : q.v,
                ),
              )
              .join('')
          : '') +
        '<h3>Planlæg et nyt</h3><div class="types">' +
        Object.entries(DISCIPLINES)
          .filter(([, d]) => !!d.s === isSummerNow())
          .map(
            ([k, d]) =>
              `<button data-pl="k:${k}" ${pressedAttribute(eventPlan.k, k)}><b>${d.n}</b>` +
              `<span>${d.i}</span></button>`,
          )
          .join('') +
        '</div><p class="lg">Niveau</p><div class="types">' +
        EVENT_LEVELS.map((l, i) =>
          l.ol
            ? ''
            : `<button data-pl="lvl:${i}" ${pressedAttribute(eventPlan.lvl, i)}><b>${l.n}</b>` +
              `<span>Koster ${formatKr(l.fee)}<br>Sponsor: ${formatKr(l.sp)}</span></button>`,
        ).join('') +
        '</div>' +
        (possibleVenues.length > 1
          ? '<p class="lg">Hvor</p><div class="types">' +
            possibleVenues
              .map(
                (v) =>
                  `<button data-pl="v:${v.id}" ${pressedAttribute(eventPlan.v, v.id)}><b>${v.n}</b></button>`,
              )
              .join('') +
            '</div>'
          : possibleVenues.length
            ? infoLine('Hvor', possibleVenues[0].n)
            : '') +
        '<p class="lg">Hvornår</p><div class="chips">' +
        [1, 2, 3, 4, 5]
          .map(
            (d) =>
              `<button data-pl="d:${d}" ${pressedAttribute(eventPlan.d, d)}>${d === 1 ? 'I morgen' : 'Om ' + d + ' dage'}</button>`,
          )
          .join('') +
        '</div>' +
        (m.length
          ? `<h3>Det mangler du</h3><ul class="mg">${m.map((x) => `<li>${x}</li>`).join('')}</ul>`
          : dayTaken
            ? '<p class="low" style="margin-top:10px">Der er allerede et stævne den dag</p>'
            : '') +
        (`<div class="act"><button class="go" data-a="planlæg" ${m.length || dayTaken || !canAfford(L.fee) ? 'disabled' : ''}>Hold stævnet, ${formatKr(L.fee)}</button>` +
          '</div>') +
        (state.trof.length
          ? '<h3>Pokalskab</h3>' +
            [...state.trof]
              .reverse()
              .slice(0, 12)
              .map(
                (t) =>
                  `<div class="ln"><span style="display:flex;gap:8px;align-items:center">${medalSvg(4 - t.pl, 26)}<span>${t.n}<small>${DISCIPLINES[t.k].n}, ${EVENT_LEVELS[t.lvl].n.toLowerCase()}, dag ${t.day}</small>` +
                  `</span></span><b>Nr. ${t.pl}</b></div>`,
              )
              .join('')
          : ''),
    ];
  },
  natten: () => {
    if (isSummerNow()) {
      return [
        'Rutefolk',
        '<p>Rutefolkene retter mountainbike-ruterne hele døgnet. ' +
          'Slidte ruter giver flere styrt og sure gæster.</p>' +
          infoLine('Ansatte rutefolk', `${state.staff.prep} af ${staffNeeded().prep}`) +
          state.pistes
            .map((p) => infoLine(`<i class="dot d${p.ci}"></i>${p.name}`, formatNumber(p.q) + ' %'))
            .join(''),
      ];
    }
    const L = groomingQueue();
    const groomerCount = groomingDrivers();
    const chosenFirst = state.prep || [];
    const nightCapacity = groomingRate() * 14;
    let lengthSoFar = 0;
    const isNight = isGroomingTime();
    return [
      'Nattens løjper',
      !ownedGroomers()
        ? '<p class="low">Du har ingen pistemaskiner, så løjperne bliver slidte. ' +
          'Byg en garage. Den første maskine følger med.</p>' +
          `<div class="rks">${buildRowFor('b:garage')}</div>`
        : !groomerCount
        ? '<p class="low">Du har ingen pistemaskineførere. Ansæt dem først under Ansatte.</p>'
        : '<p>Tryk på de løjper, der skal køres først i nat. ' +
          'Resten tager maskinerne efter, hvor slidte de er. ' +
          'En nypræpareret løjpe gør gæsterne gladere næste dag.</p>' +
          infoLine(
            'Maskinerne når',
            'ca. ' +
              formatNumber(
                Math.min(
                  100,
                  (nightCapacity /
                    Math.max(
                      1,
                      state.pistes.reduce((a, p) => a + p.len, 0),
                    )) *
                    100,
                ),
              ) +
              ' %',
            `af løjperne på en nat. Du har ${ownedGroomers()} ${ownedGroomers() > 1 ? 'pistemaskiner' : 'pistemaskine'} og ${state.staff.prep} af ${staffNeeded().prep} førere`,
          ) +
          (groomers.some((k) => k.p)
            ? '<div class="act"><button' +
              ' class="go" data-a="følgkat">Kør med en pistemaskine</button></div>'
            : '') +
          (chosenFirst.length
            ? '<div class="act"><button data-a="prepnul">Lad maskinerne vælge selv</button></div>'
            : '') +
          '<ol class="rang nat">' +
          L.map((p) => {
            const v = chosenFirst.indexOf(p.name);
            const i = state.pistes.indexOf(p);
            const groomedTonight = isNight && isGroomed(p);
            const currentGroomer = groomers.find((k) => k.p === p);
            if (!groomedTonight) {
              lengthSoFar += p.len;
            }
            const t = p.lav
              ? 'Lukket af en lavine'
              : p.tø
                ? 'Lukket af tøvejr'
                : groomedTonight
                  ? 'Kørt i nat'
                  : currentGroomer
                    ? `Køres nu, ${formatNumber((state.prepF?.[p.name] || 0) * 100)} % færdig`
                    : lengthSoFar <
                        nightCapacity *
                          (state.h >= 17
                            ? (31.5 - state.h) / 14.5
                            : state.h < 7.5
                              ? (7.5 - state.h) / 14.5
                              : 1)
                      ? 'Nås i nat'
                      : 'Nås nok ikke';
            return (
              `<li><button data-prep="${i}" ${pressedAttribute(v >= 0, true)}><i>${v >= 0 ? v + 1 : ''}</i>` +
              `<u class="d${p.ci}">${i + 1}</u><span><b>${p.name}</b>` +
              `<small>${t}</small></span><em>${formatNumber(p.q)} %</em></button>` +
              '</li>'
            );
          }).join('') +
          '</ol><p class="note">Tallet til højre er sneens tilstand.</p>',
    ];
  },
  riv: () => {
    const v = state.riv;
    if (!v) {
      return [
        'Rivalen',
        currentLevel()
          ? '<p>I baner med mål er du alene i dalen.</p>'
          : '<p>Der er ingen konkurrenter endnu. Når du har mindst 3 lifte, dukker der nok en op.</p>',
      ];
    }
    if (v.købt) {
      return [
        'Frostkammen er din',
        '<p>Du har købt nabostedet. Gæsterne kører frit mellem de to bjerge.</p>' +
          infoLine('Fast indtægt pr. dag', formatKr(38e3)) +
          infoLine('Flere gæster', '+15 %'),
      ];
    }
    const a = marketShare();
    const campaignRunning = v.m && state.day <= v.til;
    return [
      'Frostkammen',
      '<p>Nabostedet kæmper om de samme gæster som dig.</p>' +
        (`<div class="duel" role="img" aria-label="Du får ${formatNumber(a * 100)} procent af gæsterne">` +
          `<u style="width:${a * 100}%">Dig ${formatNumber(a * 100)} %</u><i>${formatNumber(100 - Math.round(a * 100))} %</i>` +
          '</div>') +
        (campaignRunning
          ? `<p class="${RIVAL_MOVES[v.m].x > 0 ? 'low' : ''}">Frostkammen ${RIVAL_MOVES[v.m].t}.${v.mod ? ' Dit modtræk dæmper det.' : ''}</p>`
          : '') +
        (campaignRunning && RIVAL_MOVES[v.m].x > 0 && !v.mod
          ? `<div class="act"><button class="go" data-rv="mod" ${canAfford(RIVAL_COSTS.mod) ? '' : 'disabled'}>Modtræk, ${formatKr(RIVAL_COSTS.mod)}</button>` +
            '</div>'
          : '') +
        (v.tyv
          ? `<p class="low">De har tilbudt ${v.tyv.n} fra ${STAFF_TYPES[v.tyv.r].n.toLowerCase()} et job.</p>` +
            `<div class="act"><button class="go" data-rv="tyv" ${canAfford(RIVAL_COSTS.tyv) ? '' : 'disabled'}>Giv en bonus på ${formatKr(RIVAL_COSTS.tyv)}</button>` +
            '</div>'
          : '') +
        '<h3>Sammenlign</h3><table class="cmp"><tr><th></th><th>Dig</th><th>Dem</th></tr>' +
        [
          [
            'Omdømme',
            (state.rep / 20).toFixed(1).replace('.', ','),
            clamp(1.5 + rivalStrength() / 22, 1, 5)
              .toFixed(1)
              .replace('.', ','),
          ],
          ['Liftkort', formatKr(state.p.kort), formatKr(rivalPassPrice())],
          ['Lifte', state.lifts.length, v.l],
          ['Vundne byduller', v.sejr || 0, v.tab || 0],
        ]
          .map((q) => `<tr><td>${q[0]}</td><td>${q[1]}</td><td>${q[2]}</td></tr>`)
          .join('') +
        ('</table><h3>Byduel</h3><p>De to byer mødes i en skikonkurrence. ' +
          'Vinder du, får du 2 stjerner, og Frostkammen mister gæster.</p>') +
        infoLine(
          'Din chance',
          state.team.length ? formatNumber(duelChance() * 100) + ' %' : 'Intet hold',
          'Stiger, når dit skihold træner',
        ) +
        ('<div class="act"><button class="go" data-rv="duel" ' +
          (state.team.length && canAfford(RIVAL_COSTS.duel) && state.day - (v.duel || -9) >= 7
            ? ''
            : 'disabled') +
          '>' +
          (state.day - (v.duel || -9) < 7
            ? `Klar igen om ${7 - (state.day - v.duel)} dage`
            : 'Udfordr dem, ' + formatKr(RIVAL_COSTS.duel)) +
          '</button></div><h3>Køb Frostkammen</h3>' +
          '<p>Giver 15 % flere gæster, en fast indtægt og 10 stjerner.</p>') +
        infoLine('Du skal have 70 % af gæsterne', formatNumber(a * 100) + ' %') +
        infoLine('Deres styrke skal være højst 45', formatNumber(v.s), 'Vind byduller for at svække dem') +
        `<div class="act"><button data-rv="køb" ${canBuyRival() && canAfford(RIVAL_COSTS.køb) ? '' : 'disabled'}>Køb for ${formatKr(RIVAL_COSTS.køb)}</button></div>`,
    ];
  },
  show: () => {
    const m = showMissing(showChoice.k);
    const s = SHOW_TYPES[showChoice.k];
    const L = showPistes();
    if (!L.some((p) => p.name === showChoice.p)) {
      showChoice.p = L[0]?.name || '';
    }
    const latestResult = state.showS;
    return [
      'Skishow',
      (activeShow
        ? `<p>${SHOW_TYPES[activeShow.k].n} er i gang på ${activeShow.p.name}.</p><div class="act">` +
          '<button class="go" data-a="showkig">Se showet</button></div>'
        : state.show
          ? `<p><b>${SHOW_TYPES[state.show.k].n}</b> på ${state.show.p} ${state.show.dag === state.day ? 'i aften' : 'i morgen'} kl. 20. Der kommer ekstra gæster i løbet af eftermiddagen.</p>`
          : '<p>Når mørket falder på, kører skilærerne ned med fakler, og gæsterne samles ved foden af løjpen.</p>') +
        (latestResult
          ? infoLine(
              'Seneste show',
              formatNumber(latestResult.n) + ' tilskuere',
              `${SHOW_TYPES[latestResult.k].n}. Gløgg for ${formatKr(latestResult.ind)}, og dit omdømme steg`,
            )
          : '') +
        '<h3>Vælg show</h3><div class="opt">' +
        Object.entries(SHOW_TYPES)
          .map(
            ([k, q]) =>
              `<button data-sh="k:${k}" ${pressedAttribute(showChoice.k, k)}><b>${q.n}, ${formatKr(q.c)}</b>` +
              `<span>${q.i}</span></button>`,
          )
          .join('') +
        '</div>' +
        (L.length
          ? '<h3>På hvilken løjpe?</h3><div class="chips nb">' +
            L.map(
              (p) =>
                `<button data-sh="p:${state.pistes.indexOf(p)}" ${pressedAttribute(showChoice.p, p.name)}>${p.name}</button>`,
            ).join('') +
            '</div>'
          : '') +
        (m.length ? `<p class="low">Du mangler ${m.join(' og ')}.</p>` : '') +
        (`<div class="act"><button class="go" data-sh="køb" ${state.show || activeShow || m.length || !canAfford(s.c) ? 'disabled' : ''}>Hold det ${state.h < 18.5 ? 'i aften' : 'i morgen'}</button>` +
          `</div><div class="opt"><button data-sh="u" ${pressedAttribute(!!state.showU, true)}>` +
          `<b>Hver lørdag: ${state.showU ? 'til' : 'fra'}</b><span>` +
          (state.showU
            ? SHOW_TYPES[state.showU.k].n + ' på ' + state.showU.p + ', betales samme dag'
            : 'Gentag det valgte show hver lørdag aften') +
          '</span></button></div>'),
    ];
  },
  trafik: () => {
    const L = parkingLots();
    const n = guestCars.filter((c) => c.st === 'park').length;
    const capacity = totalParking();
    const queuedCars = guestCars.filter((c) => c.st === 'kø').length;
    const f = buildingsOnRailway();
    const G = guests.filter((g) => !g.staff);
    const t = G.filter((g) => g.tog).length;
    const b = G.filter((g) => g.bil).length;
    return [
      'Trafik',
      '<p>Jo flere måder gæsterne kan komme på, jo flere er der plads til på skistedet.</p>' +
        infoLine('Plads til gæster på én gang', formatNumber(guestCapacity())) +
        infoLine('Kommet med bus', formatNumber(G.length - t - b)) +
        infoLine('Kommet i egen bil', formatNumber(b)) +
        infoLine('Kommet med toget', formatNumber(t)) +
        '<h3>Parkering</h3>' +
        (L.length
          ? infoLine('Biler parkeret', `${n} af ${capacity}`) +
            progressBar((n / capacity) * 100 + 36) +
            (queuedCars
              ? `<p class="low">${queuedCars} ${queuedCars > 1 ? 'biler' : 'bil'} holder i kø på landevejen.</p>`
              : '') +
            parkingPriceButtons()
          : '<p>Du har ingen p-plads, så alle kommer med bussen. Du finder den i Byg under Service. ' +
            'Den skal ligge tæt på landevejen.</p>') +
        '<h3>Skitog</h3>' +
        (state.tog
          ? `<p>Toget kører fra morgen til aften, også når vejen er sneet til.</p>` +
            infoLine('Drift pr. dag', formatKr(6000))
          : '<p>En jernbane syd for byen med egen station. Hvert tog har plads til 70 gæster, ' +
            'og det kører også efter en snestorm.</p>' +
            (f.length
              ? `<p class="low">Flyt først ${f
                  .slice(0, 3)
                  .map((b) => BUILDING_TYPES[b.t].n.toLowerCase())
                  .join(', ')}, som står der, hvor banen skal gå.</p>`
              : '') +
            (`<div class="act"><button class="go" data-tr="tog" ${!canAfford(TRAIN_STATION_COST) || f.length ? 'disabled' : ''}>Byg skitoget, ${formatKr(TRAIN_STATION_COST)}</button>` +
              '</div>')),
    ];
  },
  dyr: () => {
    listedPlaces = [];
    const L = state.dyr || [];
    const p = wildlifeShare();
    return [
      'Dyreliv',
      '<p>Dyrene bor, hvor der er ro. Bygger du for tæt på, flytter de. ' +
        'Er der ikke flere rolige steder, forsvinder de helt.</p>' +
        infoLine(
          'Naturen har det',
          p > 0.8 ? 'Rigtig godt' : p > 0.5 ? 'Godt' : p > 0.25 ? 'Skidt' : 'Meget skidt',
          p >= 0.5 ? 'Giver lidt bedre omdømme hver dag' : 'Koster lidt omdømme hver dag',
        ) +
        progressBar(p * 100) +
        infoLine('Gæster, der har set dyr i dag', formatNumber(state.dyrS || 0)) +
        Object.entries(ANIMALS)
          .map(([k, d]) => {
            const animalsOfKind = L.filter((o) => o.k === k);
            const animalsStillHere = animalsOfKind.filter((o) => !o.væk);
            return (
              `<div class="ln"><span>${d.n}<small>${d.i}</small>` +
              `</span><b>${animalsStillHere.length} af ${animalsOfKind.length}</b></div>` +
              (animalsStillHere.length
                ? '<div class="act" style="margin:4px 0 10px">' +
                  animalsStillHere
                    .map(
                      (o, i) =>
                        `<button data-dyr="${L.indexOf(o)}">Find ${animalsStillHere.length > 1 ? 'nr. ' + (i + 1) : 'dem'}</button>`,
                    )
                    .join('') +
                  '</div>'
                : '')
            );
          })
          .join(''),
    ];
  },
  rek: () => {
    const L = state.rek || [];
    const latestResult = state.rekS;
    const interestedGuests = Math.round(demand);
    return [
      'Reklame',
      infoLine(
        'Interesserede i dag',
        'ca. ' + formatNumber(interestedGuests),
        campaignBoost() ? `Reklamer giver +${formatNumber(campaignBoost() * 100)} % lige nu` : 'Uden reklame',
      ) +
        infoLine(
          'Plads på én gang',
          formatNumber(guestCapacity()),
          'Reklame og nye områder giver plads til flere',
        ) +
        (state.rep < 45
          ? '<p class="low">Dit omdømme er lavt. ' +
            'Gæster, der kommer på grund af reklamer, bliver lettere skuffede.</p>'
          : '') +
        (L.length
          ? '<h3>Kører nu</h3>' +
            L.map((q) =>
              infoLine(
                CAMPAIGNS[q.k].n,
                state.day < q.fra
                  ? q.fra - state.day > 1
                    ? 'Om ' + (q.fra - state.day) + ' dage'
                    : 'I morgen'
                  : q.til - state.day
                    ? 'Slutter om ' + (q.til - state.day) + (q.til - state.day > 1 ? ' dage' : ' dag')
                    : 'Sidste dag',
                `+${formatNumber(q.x * 100)} % gæster. ${formatNumber(q.g)} er kommet indtil nu`,
              ),
            ).join('')
          : '') +
        (latestResult
          ? '<h3>Seneste resultat</h3>' +
            infoLine(
              CAMPAIGNS[latestResult.k].n,
              formatNumber(latestResult.g),
              `Ekstra gæster. De brugte ${formatKr(latestResult.kr)}, og reklamen kostede ${formatKr(latestResult.c)}`,
            )
          : '') +
        '<h3>Køb reklame</h3>' +
        (L.length > 1 ? '<p class="note">Du kan have to i gang ad gangen.</p>' : '') +
        '<div class="opt">' +
        Object.entries(CAMPAIGNS)
          .map(
            ([k, q]) =>
              `<button data-rek="${k}" ${L.length > 1 || L.some((o) => o.k === k) || !canAfford(q.c) ? 'disabled' : ''}><b>${q.n}, ${formatKr(q.c)}</b>` +
              `<span>+${formatNumber(q.x * 100 * (isCampaignTired(k) ? 0.5 : 1))} % gæster i ${q.d} dage. ${q.i}` +
              (isCampaignTired(k) && !L.some((o) => o.k === k)
                ? '. Folk har lige set den, så den virker kun halvt'
                : '') +
              '</span></button>',
          )
          .join('') +
        '</div>',
    ];
  },
  kneb: () => [
    'Små kneb',
    '<p>Sæt ekstra til salg. ' +
      'En høj pris går fint på den rigtige dag, men på den forkerte brokker gæsterne sig.</p>' +
      infoLine('Tjent i dag', formatKr(Object.values(state.kn || {}).reduce((a, q) => a + (q.d || 0), 0))) +
      Object.entries(EXTRA_SALES)
        .map(
          ([k, q]) =>
            `<div class="kn"><div><b>${q.n}</b>` +
            (!['salt', 'hurtig'].includes(k) && q.ok() ? '<em>God dag til det</em>' : '') +
            `<small>${q.i}${state.kn?.[k]?.d ? `. I dag: ${formatKr(state.kn[k].d)}` : ''}</small></div><div` +
            ' class="tabs three">' +
            [
              'Fra',
              k === 'salt' ? 'Lidt' : formatKr(q.pr),
              k === 'salt' ? 'Meget' : formatKr(Math.round(q.pr * 1.8)),
            ]
              .map(
                (t, i) =>
                  `<button data-kn="${k}:${i}" ${pressedAttribute(extraSaleLevel(k), i)}>${t}</button>`,
              )
              .join('') +
            '</div></div>',
        )
        .join(''),
  ],
  ønske: () => [
    'Ønsker fra gæsterne',
    (state.ons || []).length ? state.ons.map(wishRowHtml).join('') : '<p>Der er ingen ønsker lige nu.</p>',
  ],
  rang: () => {
    listedPlaces = [];
    const L = state.pistes
      .map((p, i) => ({ p, i, b: pisteScore(p), t: p.rode + (state.pst?.[p.name]?.g || 0) }))
      .sort((a, b) => (rankingSort === 'bed' ? b.b - a.b || b.t - a.t : b.t - a.t));
    return [
      'Løjperangliste',
      `<div class="tabs to"><button data-rgt="bed" ${pressedAttribute(rankingSort, 'bed')}>Bedst bedømt</button>` +
        `<button data-rgt="tur" ${pressedAttribute(rankingSort, 'tur')}>Flest ture</button></div>` +
        '<ol class="rang">' +
        L.map((q, n) => {
          listedPlaces.push(q.p);
          return (
            `<li><button data-go="${n}"><i>${n + 1}</i><u class="d${q.p.ci}">${q.i + 1}</u>` +
            `<span><b>${q.p.name}</b><small>${state.fav === q.p.name ? 'Gæsternes favorit. ' : ''}${pisteRemark(q.p)}</small>` +
            '</span><em>' +
            (rankingSort === 'bed'
              ? q.b
                ? q.b.toLocaleString('da-DK', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) +
                  ' ' +
                  starIcon
                : 'Ny'
              : formatNumber(q.t)) +
            '</em></button></li>'
          );
        }).join('') +
        '</ol><p class="note">' +
        (rankingSort === 'bed'
          ? 'Gæsterne giver 1 til 5 efter hver tur. ' +
            'God sne, den rette sværhed og sjove ting på løjpen tæller op. ' +
            'Favoritten får guldkant på skiltet.'
          : 'Ture i dag og i går.') +
        '</p>',
    ];
  },
  vip: () => {
    const famousGuest = state.vip;
    if (!famousGuest) {
      return [
        'Kendt gæst',
        '<p>Der er ingen kendte gæster på vej lige nu. De melder sig dagen før, de kommer.</p>',
      ];
    }
    const guestInfo = VIP_TYPES[famousGuest.k];
    const introHtml = `<p><b>${guestInfo.n}</b><br>${guestInfo.r}</p>`;
    const wishLines = guestInfo.k
      .map((k) => {
        const ok = famousGuest.L && VIP_WISHES[k].ok(famousGuest.L);
        return `<div class="ln"><span>${VIP_WISHES[k].t}</span><b class="${ok ? 'ja' : ''}">${ok ? 'Ja' : famousGuest.st === 'her' ? 'Ikke endnu' : ''}</b></div>`;
      })
      .join('');
    if (famousGuest.st === 'slut') {
      return [
        'Anmeldelse',
        introHtml +
          starRatingHtml(famousGuest.p) +
          ('<blockquote class="anm"><b>' +
            (famousGuest.p >= 4.5
              ? 'Et sted, du skal opleve'
              : famousGuest.p >= 3.5
                ? VIP_TYPES[famousGuest.k].s
                  ? 'En rigtig god sommerdag'
                  : 'En rigtig god skidag'
                : famousGuest.p >= 2.5
                  ? 'Godt, men ikke fantastisk'
                  : 'Det bliver ikke her igen') +
            `</b>${famousGuest.K.map((q) => reviewLine(famousGuest, q)).join(' ')}</blockquote>`) +
          reviewSnowHelp(famousGuest) +
          infoLine(
            'Gæster de næste tre dage',
            Math.abs(state.hype.a - 1) < 0.005
              ? 'Uændret'
              : (state.hype.a > 1 ? '+' : '−') + Math.abs(Math.round((state.hype.a - 1) * 100)) + ' %',
          ) +
          (famousGuest.s ? infoLine('Stjerner', '+' + famousGuest.s + ' ' + starIcon) : ''),
      ];
    }
    return [
      'Kendt gæst',
      introHtml +
        ('<p>' +
          (famousGuest.st === 'meldt'
            ? state.day >= famousGuest.dag
              ? 'Kommer i dag omkring kl. 8.30.'
              : 'Kommer i morgen omkring kl. 8.30. Du kan nå at gøre klar.'
            : 'Er på skistedet lige nu og skriver en anmeldelse til aften.') +
          '</p><h3>Ønsker</h3>') +
        wishLines +
        '<h3>Særbehandling</h3>' +
        (`<div class="act"><button data-a="vfri" ${famousGuest.fri || !canAfford(VIP_SKIP_QUEUE_PRICE) ? 'disabled' : ''}>` +
          (famousGuest.fri
            ? 'Springer køen over'
            : 'Lad gæsten springe køen over, ' + formatKr(VIP_SKIP_QUEUE_PRICE)) +
          '</button></div>') +
        (famousGuest.st === 'meldt'
          ? `<div class="act"><button data-a="vgave" ${famousGuest.gave || !canAfford(VIP_GIFT_PRICE) ? 'disabled' : ''}>${famousGuest.gave ? 'Velkomstgaven er klar' : 'Velkomstgave, ' + formatKr(VIP_GIFT_PRICE)}</button></div>`
          : '') +
        (famousGuest.st === 'her'
          ? '<div class="act"><button class="go" data-a="vfølg">Følg gæsten</button></div>'
          : ''),
    ];
  },
  ol: () => {
    const olympics = state.ol;
    const medalTable = () => {
      const L = Object.entries(olympics.m || {}).sort(
        (a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1] || b[1][2] - a[1][2],
      );
      return L.length
        ? '<h3>Medaljer</h3><table class="mt"><tr><th>Land</th><th>Guld</th><th>Sølv</th>' +
            '<th>Bronze</th></tr>' +
            L.map(
              ([n, q]) => `<tr><td>${n}</td><td>${q[0]}</td><td>${q[1]}</td>` + `<td>${q[2]}</td></tr>`,
            ).join('') +
            '</table>'
        : '';
    };
    if (olympics?.st === 'klar') {
      return [
        'Vinter-OL',
        '<p>' +
          (state.day < olympics.fra
            ? `Legene begynder om ${olympics.fra - state.day} ${olympics.fra - state.day > 1 ? 'dage' : 'dag'}.`
            : 'Legene er i gang.') +
          ' Der er én konkurrence om dagen kl. 10.</p>' +
          medalTable() +
          '<h3>Program</h3>' +
          state.ev
            .filter((e) => e.lvl === 3 && e.day >= olympics.fra)
            .map((e) =>
              infoLine(
                DISCIPLINES[e.k].n,
                e.done ? 'Afholdt' : e.day === state.day ? 'I dag kl. 10' : 'Dag ' + dayOfSeason(e.day),
                e.k === 'hop' ? 'Skihoppet' : e.k === 'xc' ? 'Langrendssporet' : e.v,
              ),
            )
            .join(''),
      ];
    }
    if (olympics?.st === 'søgt') {
      return ['Vinter-OL', '<p>Ansøgningen er sendt. Svaret kommer i morgen tidlig.</p>'];
    }
    const requirements = olympicDemands();
    const ok = requirements.every((k) => k[1]);
    const gamesOver = olympics?.st === 'slut' && state.olS === seasonNumber();
    return [
      'Vinter-OL',
      (gamesOver
        ? `<p>Legene er slut. ${olympics.n || 0} af 7 konkurrencer blev holdt` +
          (olympics.eg
            ? `, og dit hold vandt ${olympics.eg} ${olympics.eg > 1 ? 'medaljer' : 'medalje'}`
            : '') +
          '.</p>' +
          infoLine('OL-bonus', formatKr(olympics.b || 0)) +
          infoLine('Stjerner', '+' + Math.round(((olympics.n || 0) / 7) * 12) + ' ' + starIcon) +
          medalTable()
        : `<p>Syv konkurrencer på syv dage, fulde hoteller og hele verden som publikum. Det giver op til 2 mio. kr i bonus, sponsorpenge for hver konkurrence og 12 ekstra stjerner.</p>`) +
        (gamesOver
          ? ''
          : '<h3>Det kræver det</h3>' +
            requirements
              .map(
                (k) =>
                  `<div class="ln"><span>${k[0]}${k[2] ? `<small>${k[2]}</small>` : ''}</span><b class="${k[1] ? 'ja' : 'nej'}">${k[1] ? 'Klar' : 'Mangler'}</b>` +
                  '</div>',
              )
              .join('') +
            (`<div class="act"><button class="go" data-a="ansøg" ${ok && canAfford(OLYMPIC_FEE) ? '' : 'disabled'}>Ansøg om OL, ${formatKr(OLYMPIC_FEE)}</button>` +
              '</div>')),
    ];
  },
  kort: () => {
    const f = (k) => (ownsArea(k) ? '#4aa56a' : canUnlockArea(k) ? '#f0b323' : '#c3ccd0');
    const B1 = (k, x, y, w1, h) =>
      `<rect x="${x}" y="${y}" width="${w1}" height="${h}" rx="5" fill="${f(k)}"/>` +
      `<text x="${x + w1 / 2}" y="${y + h / 2 + 4}" text-anchor="middle">${AREAS[k].n}</text>`;
    return [
      'Udvid kortet',
      infoLine('Dine stjerner', starBalance() + ' ' + starIcon, 'Du får flest ved at holde stævner') +
        ('<svg class="okort" viewBox="0 0 300 190" role="img"' +
          ` aria-label="Kort over områderne">${B1('gletsjer', 85, 4, 130, 42)}${B1('nord', 85, 50, 130, 42)}<rect x="85" y="96" width="130" height="90" rx="5" fill="#4aa56a"/>` +
          `<text x="150" y="145" text-anchor="middle">Dit skisted</text>${B1('vest', 4, 96, 77, 90)}${B1('øst', 219, 96, 77, 90)}</svg>`) +
        (currentLevel()
          ? '<p class="low">Kortet kan kun udvides i de frie skisteder, ikke i baner med mål.</p>'
          : Object.entries(AREAS)
              .map(([k, o]) => {
                const s = areaStarPrice(k);
                const e = ownsArea(k);
                return (
                  `<h3>${o.n}</h3><p>${o.i}.</p>` +
                  (e
                    ? '<p class="note">Låst op</p>'
                    : `<div class="act"><button class="go" data-omr="${k}" ${canUnlockArea(k) && canAfford(o.c) && starBalance() >= s ? '' : 'disabled'}>Lås op: ${formatKr(o.c)}${s ? ` og ${s} ${starIcon}` : ''}</button>` +
                      '</div>' +
                      (!canUnlockArea(k)
                        ? `<p class="note">Kræver ${AREAS[o.kr].n} først</p>`
                        : starBalance() < s
                          ? `<p class="note">Du mangler ${s - starBalance()} stjerner</p>`
                          : !canAfford(o.c)
                            ? `<p class="note">Du mangler ${formatKr(o.c - state.money)}</p>`
                            : ''))
                );
              })
              .join('')),
    ];
  },
  løbsdag: () => {
    const currentRace = race;
    if (!currentRace) {
      return ['Stævne', ''];
    }
    const e = currentRace.ev;
    return [
      `${DISCIPLINES[e.k].n} i dag`,
      `<p>${EVENT_LEVELS[e.lvl].n}` +
        (currentRace.x
          ? `, ${formatNumber(currentRace.D * 10)} m på ${currentRace.bl ? 'vandrestien' : 'langrendssporet'}`
          : currentRace.p
            ? ' på ' + currentRace.p.name
            : ' på skihoppet') +
        `. ${currentRace.field.length} deltagere${state.team.length ? `, og ${state.team.length} fra dit hold` : ''}.</p><div class="opt"` +
        ' style="margin-top:12px"><button data-a="se"><b>Se løbet</b><span>' +
        (currentRace.x ? 'Kameraet følger dem, der fører' : 'Kameraet følger løberne én efter én') +
        '</span></button><button data-a="selv"><b>Kør selv' +
        (state.team.length ? ' som ' + [...state.team].sort((a, b) => b.niv - a.niv)[0].n : '') +
        '</b><span>' +
        (currentRace.p?.mtb
          ? e.k === 'ss'
            ? 'Lav saltoer på hoppene, og bliv på ruten'
            : 'Styr imod i svingene, og brems i tide'
          : currentRace.x
            ? 'Alle starter samtidig. Hold igen med kræfterne, lig i læ af de andre, og spurt til sidst'
            : currentRace.b
              ? 'Ram kanten, og hold balancen i luften'
              : e.k === 'fs'
                ? 'Lav tricks på hoppene'
                : e.k === 'mo'
                  ? 'Sving mellem puklerne, og snur på de to hop'
                  : 'Styr gennem portene. En misset port koster 2 sekunder') +
        '</span></button><button data-a="kunres"><b>Vis bare resultatet</b>' +
        '<span>Hvis du har travlt</span></button></div>',
    ];
  },
  resultat: () => {
    const q = state.res;
    if (!q) {
      return ['', ''];
    }
    return [
      `${DISCIPLINES[q.k].n}, resultat`,
      '<ol class="rs">' +
        q.l
          .map(
            (x) =>
              `<li class="${x.own ? 'own' : ''}"><b>${x.p}</b><span>${x.nat} ${x.n}</span>` +
              `<em>${x.r}</em></li>`,
          )
          .join('') +
        '</ol>' +
        infoLine(
          'Sponsorer',
          '+' + formatKr(q.sp),
          q.q > 0.9
            ? 'Perfekte forhold'
            : q.q > 0.65
              ? 'Fornuftige forhold'
              : isSummerNow()
                ? 'Slidt rute eller dårligt vejr trak ned'
                : 'Dårlig sne eller vejr trak ned',
        ) +
        (q.pz ? infoLine('Præmier til dit hold', '+' + formatKr(q.pz)) : '') +
        infoLine('Omdømme', '+' + (q.rep / 20).toLocaleString('da-DK', { maximumFractionDigits: 2 })) +
        infoLine('Stjerner til butikken', '+' + q.st + ' ' + starIcon) +
        ('<div class="act"><button data-open2="stævne">Planlæg nyt</button>' +
          '<button class="go" data-a="færdig">Færdig</button></div>'),
    ];
  },
  mål: () => {
    const L = currentLevel();
    return [
      L.n,
      `<p>${L.i}${/[?!]$/.test(L.i) ? '' : '.'}</p>` +
        goalList() +
        infoLine('Dage brugt', daysUsed()) +
        medalRow(L, daysUsed()),
    ];
  },
  sejr: () => {
    const L = currentLevel();
    const k = Object.keys(CAREER_LEVELS);
    const n = k[k.indexOf(state.slot) + 1];
    return [
      'Banen er klaret!',
      `<div style="text-align:center;padding:6px 0 10px">${medalSvg(state.done, 96)}<p` +
        ` style="font-size:22px;font-weight:700">${MEDAL_NAMES[state.done]}</p><p>${L.n} på ${state.dage} ${state.dage === 1 ? 'dag' : 'dage'}</p>` +
        (state.done < 3 ? `<p style="color:var(--soft)">Guld kræver højst ${L.d[0]} dage</p>` : '') +
        '</div><div class="act"><button data-a="luk">Spil videre her</button>' +
        (n
          ? `<button class="go" data-lv="${n}">Næste: ${CAREER_LEVELS[n].n}</button>`
          : '<button class="go" data-a="menu">Til menuen</button>') +
        '</div>',
    ];
  },
  vting: () => [
    'Venter på sne',
    '<p>Skishow og Vinter-OL holder pause, til sneen kommer igen.</p>' +
      (currentLevel() ? '' : '<div class="act"><button data-open2="sæson">Se sæsonen</button></div>'),
  ],
  slut: () => {
    const L = state.last;
    return [
      L.k === 's' ? 'Sommeren er slut' : 'Vinteren er slut',
      (isSummerNow()
        ? summerStartHtml()
        : '<p>' +
          (L.k === 's'
            ? 'Den første sne er faldet, og dine skiløjper er klar igen. ' +
              'Cykelruterne venter til næste sommer.'
            : 'Sneen fylder på til en ny vinter.') +
          '</p>') +
        '<h3>Sådan gik det</h3>' +
        infoLine('Gæster i sæsonen', formatNumber(L.g)) +
        infoLine('Resultat', formatKr(L.inc)) +
        infoLine('Omdømme', (L.rep / 20).toLocaleString('da-DK', { maximumFractionDigits: 1 }) + ' af 5') +
        infoLine('Sæsonbonus fra turistforeningen', '+' + formatKr(L.bonus)) +
        '<div class="act"><button class="go" data-a="ny">' +
        (isSummerNow() ? 'Start sommeren' : 'Start vinteren') +
        '</button></div>',
    ];
  },
  sæson: () => {
    const d = dayOfSeason();
    const p = phase();
    if (isSummerNow()) {
      return [
        `Sommer, dag ${d} af 20`,
        '<div class="cal">' +
          SUMMER_PHASES.map((x) => `<u style="width:${(x.b - x.a + 1) / 0.2}%;background:${x.c}"></u>`).join(
            '',
          ) +
          `<s style="left:${(d - 0.5) / 0.2}%"></s></div>` +
          infoLine('Lige nu', p.n, p.i) +
          infoLine('Vejret i dag', WEATHER_TYPES[state.wx].n) +
          infoLine('I morgen', WEATHER_TYPES[state.nwx || 'sky'].n) +
          infoLine('Mountainbike-ruter', state.pistes.length) +
          infoLine('Vandrestier', openTracks().length) +
          (state.pistes.length || state.autoR
            ? ''
            : '<div class="act"><button class="go" data-a="autor">Lav de første ruter for mig</button>' +
              '</div>') +
          state.ev
            .filter((e) => !e.done && e.day >= state.day)
            .map((e) =>
              infoLine(
                DISCIPLINES[e.k].n + ', ' + EVENT_LEVELS[e.lvl].n.toLowerCase(),
                e.day === state.day ? 'I dag kl. 10' : 'Dag ' + dayOfSeason(e.day),
              ),
            )
            .join('') +
          ('<div class="act"><button class="go" data-open2="stævne">Stævner</button></div>' +
            '<div class="act"><button data-open2="kort">Udvid kortet</button>' +
            '<button data-open2="butik">Butik</button></div>') +
          seasonChoiceHtml() +
          '<h3>Sommerens gang</h3>' +
          SUMMER_PHASES.map((x) =>
            infoLine(
              `<i class="dot" style="background:${x.c}"></i>${x === p ? '<b>' + x.n + '</b>' : x.n}`,
              x.dm > 1.2 ? 'Travlt' : 'Normalt',
              `Dag ${x.a} til ${x.b}. ${x.i}`,
            ),
          ).join(''),
      ];
    }
    return [
      `Vinter, dag ${d} af 30`,
      '<div class="cal">' +
        WINTER_PHASES.map((x) => `<u style="width:${(x.b - x.a + 1) / 0.3}%;background:${x.c}"></u>`).join(
          '',
        ) +
        `<s style="left:${(d - 0.5) / 0.3}%"></s></div>` +
        infoLine('Lige nu', p.n, p.i) +
        infoLine('Vejret i dag', WEATHER_TYPES[state.wx].n, formatNumber(state.snow) + ' cm sne') +
        infoLine(
          'Snegrænse',
          (state.sl ?? -0.1) <= 0
            ? 'Sne helt ned i dalen'
            : formatNumber(Math.max(0, currentSnowLine()) * 10) + ' m',
          state.pistes.some((p) => p.tø)
            ? `Lukket på grund af snemangel: ${state.pistes
                .filter((p) => p.tø)
                .map((p) => p.name)
                .join(', ')}`
            : 'Under den er der kun sne på løjper med snekanoner',
        ) +
        infoLine(
          'Lavinefare i dag',
          `<i class="dot" style="background:${DANGER_COLORS[state.fare || 1]}"></i>${state.fare || 1} af 5`,
          DANGER_NAMES[state.fare || 1] +
            '. ' +
            (state.fare > 3
              ? 'Store laviner kan lukke løjper om morgenen'
              : 'Laviner løsner sig kun i de vilde sider'),
        ) +
        ((p) =>
          infoLine(
            'Vinden i dag',
            `Op til ${formatNumber(p.v)} m/s`,
            `Topper kl. ${formatHour(p.top)}. ${forecastText(p)}`,
          ))(windForecast()) +
        ((p) =>
          infoLine(
            'I morgen',
            WEATHER_TYPES[state.nwx || 'sky'].n,
            `Vind op til ${formatNumber(p.v)} m/s kl. ${formatHour(p.top)}. ${forecastText(p)}`,
          ))(windForecast(state.day + 1, state.nwx || 'sky')) +
        ('<div class="act"><button class="go" data-open2="stævne">Stævner</button>' +
          '<button class="go" data-open2="show">Skishow</button>' +
          '<button data-open2="butik">Butik</button></div><div class="act">' +
          '<button data-open2="kort">Udvid kortet</button><button data-open2="ol">Vinter-OL</button>' +
          '</div>') +
        state.ev
          .filter((e) => !e.done && e.day >= state.day)
          .map((e) =>
            infoLine(
              DISCIPLINES[e.k].n + ', ' + EVENT_LEVELS[e.lvl].n.toLowerCase(),
              e.day === state.day ? 'I dag kl. 10' : 'Dag ' + dayOfSeason(e.day),
            ),
          )
          .join('') +
        seasonChoiceHtml() +
        '<h3>Sæsonens gang</h3>' +
        WINTER_PHASES.map((x) =>
          infoLine(
            `<i class="dot" style="background:${x.c}"></i>${x === p ? '<b>' + x.n + '</b>' : x.n}`,
            x.dm > 1.2 ? 'Travlt' : x.dm < 0.8 ? 'Stille' : 'Normalt',
            `Dag ${x.a} til ${x.b}. ${x.i}`,
          ),
        ).join(''),
    ];
  },
  bld: () => ['Byg', buildSheet()],
  eco: () => {
    const priceSlider = (id, n, v, a, b, s, t, u) =>
      `<label class="ln" for="${id}"><span>${n}<small>${t}</small>` +
      `</span><b>${u}</b></label><input type="range" id="${id}" data-p="${id}" min="${a}" max="${b}" step="${s}" value="${v}">`;
    const priceWord = (v) => (v < 0.85 ? 'Billigt' : v < 1.2 ? 'Normalt' : v < 1.45 ? 'Dyrt' : 'Meget dyrt');
    const dailyResults = state.hist;
    const m = Math.max(1, ...dailyResults.map(Math.abs));
    return [
      'Økonomi',
      infoLine('Kasse', state.mode === 'fri' ? 'Uendelig' : formatKr(state.money)) +
        ('<div class="act"><button data-open2="rek">Reklame</button>' +
          '<button data-open2="kneb">Små kneb</button></div><div class="act">' +
          '<button data-open2="riv">Rivalen</button><button data-open2="trafik">Trafik</button></div>' +
          '<h3>Priser</h3>') +
        priceSlider(
          'kort',
          'Liftkort',
          state.p.kort,
          50,
          1000,
          10,
          `Gæsterne synes, ca. ${formatKr(Math.round(fairPassPrice() / 10) * 10)} er rimeligt`,
          formatKr(state.p.kort),
        ) +
        priceSlider(
          'hotel',
          'Overnatning',
          state.p.hotel,
          0.6,
          1.8,
          0.05,
          priceWord(state.p.hotel),
          formatNumber(state.p.hotel * 100) + ' %',
        ) +
        priceSlider(
          'mad',
          'Mad og drikke',
          state.p.mad,
          0.6,
          1.8,
          0.05,
          priceWord(state.p.mad) + (foodOverprice() ? '. Nogle gæster går uden at købe noget' : ''),
          formatNumber(state.p.mad * 100) + ' %',
        ) +
        (`<h3>Lån</h3><div class="ln"><span>${formatKr(state.loan)}<small>Renten er 0,4 % om dagen. Højst 500.000 kr</small>` +
          '</span><div class="step"><button data-l="-50000"' +
          ` aria-label="Betal 50.000 af" ${state.loan <= 0 || state.money < 5e4 ? 'disabled' : ''}>−</button>` +
          `<button data-l="50000" aria-label="Lån 50.000 mere" ${state.loan >= 5e5 ? 'disabled' : ''}>+</button>` +
          '</div></div>') +
        (dailyResults.length
          ? '<h3>Resultat de seneste dage</h3><div class="hist">' +
            dailyResults
              .map((v) => {
                const h = (Math.abs(v) / m) * 48;
                return `<div><u class="${v < 0 ? 'r' : ''}" style="height:${Math.max(2, h)}%;${v < 0 ? 'top:50%' : 'bottom:50%'}"></u></div>`;
              })
              .join('') +
            '</div>'
          : '') +
        '<h3>I dag</h3>' +
        accountRows(state.today) +
        '<h3>I går</h3>' +
        accountRows(state.yest),
    ];
  },
  stf: () => {
    if (staffTab === 'folk') {
      return ['Ansatte', staffTabButtons() + employeeSheet()];
    }
    if (staffTab === 'hold') {
      return ['Ansatte', staffTabButtons() + teamSheet()];
    }
    const n = staffNeeded();
    syncStaffList();
    const w = totalWages();
    return [
      'Ansatte',
      staffTabButtons() +
        '<div class="act"><button class="go" data-open2="natten">' +
        (isSummerNow() ? 'Se ruternes tilstand' : 'Vælg nattens løjper') +
        '</button></div>' +
        (`<div class="opt"><button data-a="auto" ${pressedAttribute(state.auto, true)}>` +
          `<b>Ansæt automatisk: ${state.auto ? 'til' : 'fra'}</b>` +
          '<span>Når du bygger nyt, ansættes de folk, der mangler</span></button>' +
          '</div>') +
        Object.entries(STAFF_TYPES)
          .map(
            ([k, s]) =>
              `<div class="ln"><span>${s.n}<small>${s.i}. ${formatKr(s.w)} om dagen</small>` +
              `</span><div class="step"><button data-f="${k}:-1"` +
              ` aria-label="Færre ${s.n}" ${state.staff[k] ? '' : 'disabled'}>−</button><b class="${state.staff[k] < n[k] ? 'low' : ''}">${state.staff[k]} / ${n[k]}</b>` +
              `<button data-f="${k}:1" aria-label="Flere ${s.n}">+</button>` +
              '</div></div>',
          )
          .join('') +
        infoLine('Løn i alt pr. dag', formatKr(w)) +
        '<div class="act"><button data-a="hire">Tilpas alle til behovet</button></div>',
    ];
  },
  gst: () => {
    const m = guests.length ? guests.reduce((a, g) => a + g.mood, 0) / guests.length : state.rep;
    const sk = [0, 0, 0, 0];
    guests.forEach((g) => sk[g.sk]++);
    const topComplaints = Object.entries(state.say)
      .filter((x) => x[1] > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const totalBeds = state.b.reduce((a, b) => a + bedsOf(b), 0);
    const usedBeds = state.b.reduce((a, b) => a + b.beds, 0);
    return [
      'Gæster',
      ((state.vip && state.vip.st !== 'slut') || (state.vip?.st === 'slut' && state.day - state.vip.dag < 3)
        ? '<div class="act" style="margin-top:0"><button' +
          ' class="go" data-open2="vip">' +
          (state.vip.st === 'slut'
            ? 'Læs anmeldelsen fra'
            : state.vip.st === 'her'
              ? 'På besøg:'
              : 'På vej:') +
          ` ${VIP_TYPES[state.vip.k].n}</button></div>`
        : '') +
        ((state.ons || []).length
          ? '<h3>Ønsker fra gæsterne</h3>' +
            state.ons
              .map(
                (q, i) =>
                  `<div class="ln"><span>${q.t}<small>${q.g}. ` +
                  (q.til > state.day
                    ? `Senest om ${q.til - state.day} ${q.til - state.day > 1 ? 'dage' : 'dag'}`
                    : 'Senest i dag') +
                  `. Giver ${formatKr(q.r)}</small></span><div class="act"` +
                  ` style="margin:0;flex:none"><button data-hj="${i}">${q.k === 'hund' ? 'Vis mig' : 'Gør det'}</button>` +
                  '</div></div>',
              )
              .join('') +
            '<h3>Overblik</h3>'
          : '') +
        ('<div class="act"><button class="go" data-a="følgny">Følg en gæst</button>' +
          '<button data-open2="rang">Løjperangliste</button></div><div class="act">' +
          '<button data-open2="rek">Reklame</button><button data-open2="dyr">Dyreliv</button></div>') +
        infoLine('Humør lige nu', formatNumber(m) + ' %') +
        progressBar(m) +
        infoLine(
          'Dit omdømme',
          (state.rep / 20).toLocaleString('da-DK', { maximumFractionDigits: 1 }) + ' af 5',
          'Et godt omdømme giver flere gæster',
        ) +
        progressBar(state.rep) +
        infoLine(
          'Gæster nu',
          guests.length,
          `${guests.filter((g) => g.br && g.age > 9 && !g.xc).length} snowboardere og ${guests.filter((g) => g.xc).length} langrendsløbere`,
        ) +
        Object.entries(GUEST_TYPES)
          .map(([k, t]) => infoLine(t.n, guests.filter((g) => (g.ty || 'alm') === k && !g.staff).length, t.i))
          .join('') +
        infoLine('Kører offpiste lige nu', guests.filter((g) => g.st === 'pud').length) +
        infoLine(
          'Bøder i dag',
          state.bod || 0,
          `${state.kort || 0} har mistet liftkortet. Første gang koster 1.500 kr, anden gang ryger kortet`,
        ) +
        (state.staff.pat
          ? ''
          : '<p class="low">Du har ingen skipatrulje, så ingen får bøder. Ansæt dem under Ansatte.</p>') +
        infoLine(
          'Ventet i dag',
          'ca. ' + formatNumber(demand),
          eveningDemand() > 1
            ? `Og ca. ${formatNumber(eveningDemand())} aftengæster fra kl. 15`
            : 'Lys på en løjpe og afterski giver også aftengæster',
        ) +
        infoLine('Senge optaget', `${usedBeds} af ${totalBeds}`) +
        infoLine('Gæster i alt', formatNumber(state.total)) +
        `<h3>Skader i dag</h3>` +
        [1, 2, 3]
          .map((i) =>
            infoLine(
              `<i class="dot" style="background:${INJURY_COLORS[i]}"></i>${INJURY_NAMES[i]}`,
              state.acc.n[i - 1],
              [
                '',
                'Rejser sig selv efter lidt tid',
                'Skal hentes på snescooter',
                'Haster. Helikopter er hurtigst',
              ][i],
            ),
          )
          .join('') +
        infoLine(
          'Ventetid på hjælp',
          state.acc.c ? formatNumber(state.acc.w / state.acc.c) + ' sek.' : 'Ingen hentet endnu',
        ) +
        infoLine('Reddere', `${movers.filter((m) => m.k === 'red').length} ude af ${state.staff.red}`) +
        '<h3>Det brokker de sig over</h3>' +
        (topComplaints.length
          ? topComplaints.map(([k, v]) => infoLine(COMPLAINTS[k], v)).join('')
          : '<p>Ikke noget særligt. Godt gået!</p>') +
        ('<h3>Gæsternes niveau</h3><p style="font-size:14px;' +
          'color:var(--soft)">Hjelmens farve viser niveauet. ' +
          'Begyndere har gul vest, kører langsomt i plov og sætter sig tit i sneen. </p>') +
        sk.map((n, i) => infoLine(`<i class="dot d${i}"></i>${DIFFICULTY_NAMES[i]} niveau`, n)).join('') +
        '<h3>De dygtiges kørestil</h3>' +
        Object.entries(SKI_STYLES)
          .map(([k, q]) => infoLine(q.n, guests.filter((g) => !g.staff && skiStyleOf(g) === k).length, q.i))
          .join(''),
    ];
  },
  steder: () => {
    const G = [
      ['Lifte', state.lifts],
      ['Hoteller', state.b.filter((b) => BUILDING_TYPES[b.t].beds)],
      [
        'Mad, service og andet',
        state.b.filter((b) => !BUILDING_TYPES[b.t].beds && !['snemand', 'traeer'].includes(b.t)),
      ],
      [isSummerNow() ? 'Mountainbike-ruter' : 'Løjper', state.pistes],
      [isSummerNow() ? 'Vandrestier' : 'Langrend', openTracks()],
      ['Veje og stier', state.paths.filter((p) => p.t !== 'lang' && p.t !== 'vandre')],
    ];
    listedPlaces = [];
    return [
      'Dine steder',
      G.filter((q) => q[1].length)
        .map(
          ([n, L]) =>
            `<h3>${n}</h3><div class="opt">` +
            L.map((o) => {
              const i = listedPlaces.push(o) - 1;
              const k = o.kind === 'b' || o.kind === 'vej' ? L.filter((x) => x.t === o.t) : [];
              return (
                `<button data-go="${i}"><b>${nameOf(o)}${k.length > 1 ? ' ' + (k.indexOf(o) + 1) : ''}</b>` +
                '<span>' +
                (o.kind === 'lift'
                  ? LIFT_TYPES[o.type].name
                  : o.kind === 'piste'
                    ? o.t
                      ? 'Kælkebakke'
                      : DIFFICULTY_NAMES[o.diff]
                    : o.kind === 'b'
                      ? BUILDING_TYPES[o.t].beds
                        ? o.beds + ' af ' + bedsOf(o) + ' senge optaget'
                        : BUILDING_TYPES[o.t].cap
                          ? o.in + ' af ' + capacityOf(o) + ' inde'
                          : BUILDING_TYPES[o.t].i
                      : formatNumber(o.len * 10) + ' m') +
                '</span></button>'
              );
            }).join('') +
            '</div>',
        )
        .join(''),
    ];
  },
  set: () => [
    'Mere',
    '<div class="act" style="margin:0 0 8px">' +
      '<button data-open2="steder">Find dine huse, lifte og løjper</button></div>' +
      '<div class="act" style="margin:0 0 8px"><button data-a="kort" ' +
      pressedAttribute(heightMapOn, true) +
      '>Højdekort: ' +
      (heightMapOn ? 'til' : 'fra') +
      ('</button></div><div class="act" style="margin:0 0 6px">' +
        '<button class="go" data-open2="stævne">Stævner</button>' +
        '<button class="go" data-open2="show">Skishow</button><button data-open2="butik">Butik ') +
      starBalance() +
      ' ' +
      starIcon +
      '</button></div>' +
      '<h3>Sværhedsgrad</h3><div class="opt">' +
      Object.entries(GAME_MODES)
        .filter(([k]) => k !== 'fri' || !currentLevel())
        .map(
          ([k, m]) =>
            `<button data-m="${k}" ${pressedAttribute(state.mode, k)}><b>${m.n}</b>` +
            `<span>${m.i}</span></button>`,
        )
        .join('') +
      `</div><h3>Uheld på løjperne</h3><div class="types">` +
      Object.entries(ACCIDENT_RATES)
        .map(([k, a]) => `<button data-uh="${k}" ${pressedAttribute(state.uh, k)}><b>${a.n}</b></button>`)
        .join('') +
      (`</div><h3>Lyd</h3><label class="ln" for="vm"><span>Musik</span><b>${Lyd.vol.m} %</b>` +
        '</label><input type="range"' +
        ` id="vm" data-v="m" min="0" max="100" step="5" value="${Lyd.vol.m}">` +
        `<label class="ln" for="ve"><span>Lyde</span><b>${Lyd.vol.e} %</b>` +
        '</label><input type="range"' +
        ` id="ve" data-v="e" min="0" max="100" step="5" value="${Lyd.vol.e}">` +
        `<div class="ln"><span>Musik lige nu<small>${Lyd.nu || 'Pause mellem to numre'}</small>` +
        '</span><button class="go" data-a="næste"' +
        ' style="border-radius:12px;padding:0 16px;font-weight:700">Næste</button>' +
        `</div><details ${songListOpen ? 'open' : ''}><summary data-a="numre">Vælg numre (${Object.keys(Lyd.NR).filter((k) => !Lyd.vol.ej[k]).length} af ${Object.keys(Lyd.NR).length} er slået til)</summary>` +
        '<div class="types two">' +
        Object.entries(Lyd.NR)
          .map(
            ([k, s]) =>
              `<button data-nr="${k}" ${pressedAttribute(!Lyd.vol.ej[k], true)}><b>${s.n}</b>` +
              `<span>${Lyd.vol.ej[k] ? 'Fra' : s.m === 'jul' ? 'Kun i julen' : 'Til'}</span></button>`,
          )
          .join('') +
        '</div></details><p class="lg">Hvilke lyde vil du høre?</p><div' +
        ' class="types">') +
      Object.entries({
        snak: 'Snak og jubel',
        fugle: 'Fugle',
        lift: 'Lifte',
        ski: 'Ski i sneen',
        vind: 'Vind',
        heli: 'Helikopter og alarm',
        lavine: 'Laviner',
        klokke: 'Kirkeklokker',
        knap: 'Knapper og byggeri',
      })
        .map(
          ([k, n]) =>
            `<button data-ly="${k}" ${pressedAttribute(Lyd.on(k), true)}><b>${n}</b>` +
            `<span>${Lyd.on(k) ? 'Til' : 'Fra'}</span></button>`,
        )
        .join('') +
      ('</div><p' +
        ' style="font-size:14px;color:var(--soft)">Hører du ingenting? Tjek, at telefonen ikke er sat på lydløs.</p>' +
        '<h3>Spil på computeren</h3><p' +
        ' style="font-size:15px">Åbn den samme adresse i browseren på computeren. Skistedet gemmes på hver enhed for sig. Genveje: piletaster flytter, Q og E drejer, + og − zoomer, mellemrum holder pause, H viser højdekortet, ' +
        'og B åbner Byg.</p><h3>Grafik</h3><div class="opt">') +
      Object.entries(QUALITY_LEVELS)
        .map(
          ([k, q]) =>
            `<button data-q="${k}" ${pressedAttribute(qualityMode, k)}><b>${q.n}</b>` +
            `<span>${q.i}</span></button>`,
        )
        .join('') +
      ('</div><p' +
        ` style="font-size:14px;color:var(--soft);margin-top:6px">Lige nu: ca. ${formatNumber(framesPerSecond)} billeder i sekundet, ${renderer.domElement.width} × ${renderer.domElement.height} punkter, ${scriptTime.toFixed(1).replace('.', ',')} ms pr. billede i processoren. 60 er helt flydende. Spillet sænker selv skarpheden, hvis det hakker.</p>${usesSoftwareGraphics ? softwareGraphicsText : ''}<h3>Bjerget</h3>` +
        '<div class="act" style="margin-top:0">' +
        '<button data-a="menu">Skift spil, bjerg eller bane</button></div><p' +
        ' id="svd" style="margin-top:12px;font-size:14px;color:var(--soft)">' +
        (currentLevel()
          ? ''
          : 'Du spiller ' +
            escapeHtml(state.navn || saveNameOf(state.slot)) +
            ' på ' +
            RESORTS[resortOfSlot(state.slot)].name +
            '. Tryk på knappen ovenfor for at skifte til et andet spil eller starte et nyt. ') +
        `${saveInfoText()}</p>`),
  ],
  konkurs: () => [
    'Konkurs',
    '<p>Kontoen har været i minus for længe. ' +
      'Du kan få et redningslån og skifte til Afslappet, eller starte forfra fra menuen.</p>' +
      '<div class="act"><button data-a="menu">Til menuen</button>' +
      '<button class="go" data-a="save">Red stedet</button></div>',
  ],
  obj: () => objectSheet(selected),
};
