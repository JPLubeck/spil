/*
  De fem gemte karrierer, ny klub og alle forklaringer bag spørgsmålstegnene.
*/

// Gemte spil
// De fem gemte karrierer.
function showCareerSlots() {
  switchSquad('own');
  showModal(
    'Karrierer ' + helpButton('spil'),
    `<p>Du kan have fem spil i gang. Spillet gemmer selv efter alt, hvad du gør. ${cloudSave.tekst()}</p>` +
      '<div class="ro sl">' +
      state.slots
        .map((c, i) =>
          c
            ? `<div><div><b>${i + 1}. ${escapeHtml((c.x && c.x.t.name) || 'Hold')}</b><small>Sæson ${c.season}, ${DIVISIONS[c.div]}. ${formatMillions(c.money)} kr.` +
              (state.sat[i]
                ? ' Gemt ' +
                  new Date(state.sat[i]).toLocaleString('da-DK', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '') +
              `</small></div><div class="ac2">${actionButton('load:' + i, 'Fortsæt', 'go')}${actionButton('copy:' + i, 'Kopiér')}${actionButton('del:' + i, deleteArmed === i ? 'Tryk igen for at slette' : 'Slet')}</div>` +
              '</div>'
            : `<div><div><b>${i + 1}. Tom plads</b></div><div class="ac2">${actionButton('new:' + i, 'Start nyt spil', state.slots.some((x) => x) ? '' : 'go')}</div></div>`,
        )
        .join('') +
      '</div>',
  );
}

// Man skal trykke to gange for at slette.
let deleteArmed = -1;
let newClub = null;

// Vælg navn og trøje til en ny klub.
function showNewCareer(i) {
  newClub = { i, p: state.t[0].p };
  showModal(
    'Nyt spil',
    '<p>Hvad skal klubben hedde, ' +
      'og hvordan skal trøjen se ud? Truppen starter tom.</p><div class="nf">' +
      '<svg id="nkS" viewBox="0 0 74 72" aria-hidden="true"></svg><div>' +
      '<label for="nkN">Klubbens navn</label><input type="text"' +
      ' id="nkN" maxlength="18"><div class="row"><input type="color" id="nkA"' +
      ' aria-label="Trøjefarve"><input type="color" id="nkB"' +
      ' aria-label="Anden farve"><button data-a="npat" id="nkP"></button>' +
      `</div></div></div><div class="bar">${actionButton('start', 'Start karrieren', 'go')}${actionButton('slots', 'Tilbage')}</div>`,
  );
  byId('nkN').value = state.t[0].name;
  byId('nkA').value = safeColor(state.t[0].a);
  byId('nkB').value = safeColor(state.t[0].b);
  byId('nkA').oninput = byId('nkB').oninput = drawNewClubShirt;
  drawNewClubShirt();
}

function drawNewClubShirt() {
  byId('nkS').innerHTML = shirtSvg({ a: byId('nkA').value, b: byId('nkB').value, p: newClub.p, i: 5 });
  byId('nkP').textContent = SHIRT_PATTERNS[newClub.p];
}

Object.assign(ACTIONS, {
  slots() {
    deleteArmed = -1;
    showCareerSlots();
    return 1;
  },
  new(i) {
    showNewCareer(+i);
    return 1;
  },
  npat() {
    newClub.p = (newClub.p + 1) % 4;
    drawNewClubShirt();
    return 1;
  },
  start() {
    const t = {
      name: byId('nkN').value.trim() || 'Mit hold',
      a: byId('nkA').value,
      b: byId('nkB').value,
      p: newClub.p,
    };
    state.slot = newClub.i;
    state.t = [t, state.t[1]];
    state.tac = { f: '4-3-3', f2: '4-4-2', s: '0', p: '0', w: '1', d: '1', ro: {} };
    state.tp = 5;
    state.who = 'tmp';
    closeModal();
    createCareer();
    showHub('portal');
    return 1;
  },
  load(i) {
    state.slot = +i;
    state.car = state.slots[i];
    closeModal();
    showHub('portal');
    return 1;
  },
  copy(i) {
    const j = state.slots.findIndex((x) => !x);
    if (j < 0) {
      byId('modB').insertAdjacentHTML(
        'afterbegin',
        '<p class="big1">Alle fem pladser er i brug. Slet et spil først.</p>',
      );
      return 1;
    }
    state.slots[j] = JSON.parse(JSON.stringify(state.slots[i]));
    markSlotChanged(j);
    saveState();
    showCareerSlots();
    return 1;
  },
  del(i) {
    i = +i;
    if (deleteArmed !== i) {
      deleteArmed = i;
      showCareerSlots();
      return 1;
    }
    deleteArmed = -1;
    state.slots[i] = null;
    markSlotChanged(i);
    if (state.slot === i) {
      state.car = null;
    }
    saveState();
    showCareerSlots();
    syncMenu();
    return 1;
  },
  hj(k) {
    const h = HELP_TEXTS[k];
    if (!h) {
      return 1;
    }
    const back = byId('mod').hidden ? null : [byId('modH').innerHTML, byId('modB').innerHTML];
    showModal(
      h[0],
      h[1].map((t) => `<p>${t}</p>`).join('') +
        (back ? `<div class="bar"><button id="hjB">Tilbage</button></div>` : ''),
    );
    if (back) {
      byId('hjB').onclick = (e) => {
        e.stopPropagation();
        byId('modH').innerHTML = back[0];
        byId('modB').innerHTML = back[1];
      };
    }
    return 1;
  },
});

// Forklaringer
const helpButton = (k) => `<button class="hj" data-a="hj:${k}" aria-label="Forklaring">?</button>`;

// Teksterne bag spørgsmålstegnene.
const HELP_TEXTS = {
  spil: [
    'Gemte spil',
    [
      'Hver plads er en karriere for sig med eget hold, egne penge og egen taktik.',
      'Du skal ikke trykke gem. Spillet gemmer selv, hver gang du gør noget. ' +
        'Går du ud midt i en kamp, skal kampen spilles forfra.',
      'Vil du prøve noget vildt, så tryk Kopiér først. ' + 'Så har du et ekstra spil at vende tilbage til.',
    ],
  ],
  menu: [
    'Sådan er spillet bygget op',
    [
      '<b>Karriere:</b> Du er manager. ' + 'Du køber og lejer spillere, lægger taktik og prøver at rykke op.',
      '<b>Kamp:</b> En enkelt kamp med det hold, du selv har lavet.',
      '<b>Straffe:</b> Fem straffespark til hvert hold.',
      '<b>Træner:</b> Du styrer taktikken, mens spillerne spiller selv.',
      '<b>Øv styringen:</b> En tom bane, hvor du kan prøve alle knapper i ro og mag.',
    ],
  ],
  svaer: [
    'Sværhedsgrad',
    [
      '<b>Let:</b> Modstanderne er langsommere og går sjældnere til dig.',
      '<b>Mellem:</b> Holdene er næsten lige gode.',
      '<b>Svær:</b> Modstanderne er stærkere og tackler med det samme.',
    ],
  ],
  hjaelp: [
    'Hjælp til styringen',
    [
      '<b>Begynder:</b> Én knap gør alt. Tæt på mål skyder den, ellers afleverer den. ' +
        'Uden bold tackler den eller skifter spiller.',
      '<b>Meget:</b> Hver ting har sin egen knap, men spillet hjælper dig med at ramme.',
      '<b>Lidt</b> og <b>Ingen:</b> Du bestemmer selv retning og kraft.',
    ],
  ],
  styr: [
    'Taster eller mus',
    [
      '<b>Mus:</b> Spilleren løber mod musen. Klik for at aflevere, skyde eller tackle. ' +
        'Hold højre musetast nede for at løbe hurtigt.',
      '<b>Taster:</b> Brug piletasterne og mellemrum. ' +
        'Du kan selv vælge andre taster under "Vælg taster".',
    ],
  ],
  stil: [
    'Spillestil',
    [
      '<b>Hurtig:</b> Kort vej til mål og ingen offside.',
      '<b>Realistisk:</b> Lavere tempo og offside. ' +
        'En spiller er offside, hvis han er tættere på målet end næstsidste modstander, når bolden bliver spillet til ham.',
    ],
  ],
  kamp: [
    'Sådan spiller du',
    [
      'Den <b>gule ring</b> viser, hvem du styrer. ' +
        'Den <b>hvide ring</b> viser, hvem der får bolden, hvis du afleverer nu.',
      '<b>Aflever:</b> Peg i en retning, og tryk. <b>Stikning:</b> Bolden bliver spillet ud i løb foran medspilleren. <b>Høj bold:</b> Over modstanderne.',
      '<b>Skyd:</b> Hold knappen nede for mere kraft. Bliver måleren rød, ryger bolden tit over.',
      '<b>Finte:</b> Et hurtigt skridt til siden. God, når en modstander er tæt på.',
      'Den grønne måler er kræfter. Den falder, når du løber hurtigt, og fyldes op, når du går.',
    ],
  ],
  portal: [
    'Portalen',
    [
      'Her får du beskeder. En rød prik på Portal betyder, at nogen venter på svar.',
      'Tryk <b>Fortsæt</b> for at lade dagene gå. ' +
        'Spillet stopper selv, når der sker noget vigtigt, eller når der er kamp.',
      'På kampdagen vælger du, om du vil spille selv, være træner eller springe til resultatet.',
    ],
  ],
  trup: [
    'Truppen',
    [
      'De øverste 11 starter inde. Tryk på et navn for at se hele profilen.',
      '<b>Tallet i farve</b> er, hvor god spilleren er på sin plads. ' +
        'Rødbrun er svag, grøn er god, blå er stjerne.',
      '<b>Frisk:</b> Trætte spillere løber langsommere og bliver lettere skadet.',
      '<b>Humør:</b> Falder, når holdet taber, eller spilleren sidder på bænken.',
      '<b>Karakter:</b> Gennemsnit for de sidste kampe, fra 1 til 10.',
      'En <b>tom plads</b> bliver fyldt med en svag ungdomsspiller, til du finder en rigtig.',
    ],
  ],
  taktik: [
    'Taktik',
    [
      'Du har én opstilling, når I har bolden, og én, når modstanderen har den.',
      '<b>Højt pres:</b> I jager bolden, men bliver hurtigere trætte.',
      '<b>Bredt:</b> Giver plads til kanterne. <b>Smalt:</b> Samler holdet på midten.',
      '<b>Lange afleveringer:</b> Bolden kommer hurtigt frem, men rammer sjældnere.',
    ],
  ],
  roller: [
    'Roller',
    [
      'Tryk på en spiller på banen for at vælge rolle. ' + 'Stjernerne viser, hvor godt han passer til den.',
      '<b>Offensiv back:</b> Løber med frem. <b>Opbygger:</b> Holder sig lidt fremme og spiller bolden ud.',
      '<b>Box til box:</b> Er med både foran og bagved. <b>Anker:</b> Bliver bagved. <b>Playmaker:</b> Får bolden tit. <b>Kant:</b> Holder sig ude ved siden.',
      '<b>Målræver:</b> Bliver foran mål. <b>Falsk nier:</b> Trækker ned og spiller med.',
    ],
  ],
  eff: [
    'Taktisk effektivitet',
    [
      'Viser, hvor godt holdet kan spille din taktik. Et højt tal gør holdet bedre i alle kampe.',
      '<b>Forståelse:</b> Træn Taktik, og hold fast i den samme taktik.',
      '<b>Evner:</b> Vælg roller, der passer til spillerne.',
      '<b>Tro:</b> Vind kampe, så humøret stiger.',
      '<b>Viden:</b> Stiger af sig selv op til kampen. En bedre assistent gør det hurtigere.',
    ],
  ],
  rek: [
    'Sådan får du spillere',
    [
      '<b>Byd:</b> Du køber spilleren. Klubben kan sige nej til et lavt bud. ' +
        'Efter tre nej stopper de med at forhandle.',
      '<b>Lej:</b> Du betaler lidt hver uge plus halv løn. ' +
        'Han går hjem, når sæsonen slutter, men du kan købe ham undervejs. Du må leje seks.',
      '<b>Hent gratis:</b> Spilleren har ingen klub og koster kun løn.',
      '<b>Akademiet:</b> Unge spillere, der kan blive meget bedre.',
      'De røde felter øverst viser, hvor du mangler folk.',
    ],
  ],
  traen: [
    'Træning',
    [
      'Vælg, hvad holdet øver hver dag. Spillerne bliver langsomt bedre til det, I træner. ' +
        'Unge lærer hurtigst.',
      '<b>Belastning:</b> For hård træning giver trætte ben og skader. Læg en hviledag ind.',
      '<b>Øver ekstra:</b> En spiller kan have sit eget mål.',
      '<b>Træningspoint:</b> Du får dem ved at spille kampe. Ét point gør en spiller 3 bedre med det samme. ' +
        'Åbn hans profil, og tryk "Træn +3".',
    ],
  ],
  liga: [
    'Kampe og liga',
    [
      'En sejr giver 3 point, uafgjort giver 1.',
      'De to øverste rykker op. De to nederste rykker ned.',
      'Pokalen spilles midt på ugen. Taber I, er I ude. Ved uafgjort er der straffespark.',
    ],
  ],
  klub: [
    'Klubben',
    [
      'Hver mandag får I penge fra sponsorer og betaler løn. ' +
        'Bruger I mere, end der kommer ind, går klubben i minus.',
      '<b>Banken:</b> Du kan låne penge, fx til spillere. Du betaler lidt tilbage hver mandag, ' +
        'og i alt lidt mere, end du lånte.',
      '<b>Faciliteter</b> og <b>stab</b> gør klubben bedre for altid, men koster mange penge.',
      '<b>Bestyrelsens tillid</b> stiger, når I vinder, og falder, når I taber eller mangler penge.',
    ],
  ],
  evner: [
    'Evner',
    [
      'Tallene går fra 1 til 20. Grøn er rigtig god, rød er svag.',
      '<b>Kan blive</b> er det højeste, spilleren kan nå med træning.',
      '<b>Særlige evner</b> kan mærkes i kampen. En spiller kan have to.',
      '<b>Kontrakt:</b> Når den udløber, går spilleren gratis. Forlæng den i god tid.',
    ],
  ],
  hold: [
    'Byg dit hold',
    [
      'Hver spiller har et antal point, som du selv kan flytte mellem evnerne med skyderne.',
      'Vælg en <b>spillertype</b> for at få en færdig fordeling.',
      '<b>Træn +3</b> bruger et træningspoint og gør spilleren bedre for altid.',
      'Dette hold bruges i Kamp, Straffe og Træner. I karrieren skal du hente dine egne spillere.',
    ],
  ],
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('.hj');
  if (b && b.isConnected && !b.closest('#hub') && !b.closest('#mod')) {
    e.preventDefault();
    ACTIONS.hj(b.dataset.a.slice(3));
  }
});

// De første skridt i en ny karriere
// De første skridt i en ny karriere.
function starterGuide() {
  if (career.season > 1 || career.wk > 1) {
    return '';
  }
  const r = realPlayers();
  const l = [
    ['Hent en målmand', r.some((p) => p.ty === 'Målmand'), 'rek'],
    ['Få mindst 11 spillere (' + Math.min(11, r.length) + ' af 11)', r.length >= 11, 'rek'],
    ['Kig på din taktik', !!career.seenT, 'taktik'],
    ['Spil den første kamp', career.wk > 0, 'portal'],
  ];
  if (l.every((x) => x[1])) {
    return '';
  }
  return (
    `<section class="ban"><h3>Kom godt i gang ${helpButton('portal')}</h3><div` +
    ' class="gd">' +
    l
      .map(
        ([t, ok, k]) =>
          `<button data-t="${k}" class="${ok ? 'ok' : ''}"><i>${ok ? '✓' : ''}</i>${t}</button>`,
      )
      .join('') +
    '</div></section>'
  );
}
