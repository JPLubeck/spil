/*
  Forklaringerne bag spørgsmålstegnet øverst i panelerne.
  Hver forklaring er en liste med korte afsnit. Har et panel ingen forklaring, er spørgsmålstegnet skjult.
  Ændres en regel i spillet, skal teksten her rettes med.
*/

// Husker, om forklaringen er foldet ud i det åbne panel.
let helpOpen = false;

// Husker, om forklaringen om slidt sne er foldet ud.
let snowHelpOpen = false;

// Teksterne bag spørgsmålstegnene.
const HELP_TEXTS = {
  garage: [
    '<b>Hvad gør maskinerne?</b> De kører løjperne glatte fra kl. 17 til 7.30. Om dagen holder de i garagen.',
    '<b>Dine løjper i alt</b> er længden af alle dine løjper lagt sammen.',
    '<b>Maskinerne når på en nat</b> skal helst være det højeste tal af de to. Ellers bliver nogle løjper ikke kørt, og så bliver de slidte.',
    '<b>Førere:</b> Hver maskine skal bruge 3 førere for at nå så meget som muligt. Øvede førere når mere.',
    '<b>3 / 6</b> betyder, at du har 3 maskiner, og at der er plads til 6 i garagen. Tryk på + for at købe en mere.',
  ],
  natten: [
    '<b>Maskinerne når</b> viser, hvor stor en del af løjperne der bliver kørt på en nat. Under 100 % mangler du maskiner eller førere.',
    '<b>Rækkefølgen:</b> Tryk på de løjper, der er vigtigst. De bliver kørt først. Resten tages efter, hvor slidte de er.',
    '<b>Procenten ved løjpen</b> er sneens tilstand. 100 % er helt glat.',
  ],
  lift: [
    '<b>Kapacitet</b> er, hvor mange gæster liften højst kan køre op i timen. Er køen lang, så køb flere vogne, en hurtigere motor eller en større lift.',
    '<b>Løjper fra toppen:</b> Liften skal have mindst én løjpe, ellers bruger gæsterne den ikke.',
    '<b>Tåler vind op til:</b> Blæser det mere, holder liften stille. Høje toppe er mest udsatte.',
    '<b>Lys på liften:</b> Både liften og en af dens løjper skal have lys. Så holder de åbent til kl. 20.',
    '<b>Gået i stå:</b> Lifte bliver slidte. Teknikere forebygger det og reparerer dem.',
  ],
  piste: [
    '<b>Farven</b> viser, hvor stejl løjpen er: grøn er lettest, så blå, rød og sort.',
    '<b>Sneens tilstand:</b> 100 % er helt glat. Gæsterne slider løjpen om dagen, og pistemaskinerne gør den glat om natten. Under 30 % brokker gæsterne sig.',
    '<b>Det hjælper på slidt sne:</b> Pistemaskinerne gør løjpen helt glat på en nat, hvis de når den. Snekanoner giver ny sne hver nat, så ét trin får tit en slidt løjpe op igen på få dage. En bredere løjpe slides langsommere, og snevejr hjælper også.',
    '<b>Gæsternes bedømmelse</b> bliver bedst, når sneen er god, og løjpen passer til det, gæsten kan.',
    '<b>Lavinerisiko:</b> Er der en stejl side ovenover, kan en lavine lukke løjpen. Et lavinehegn holder den åben.',
    '<b>Lys til aftenski</b> virker kun, når liften også har lys.',
  ],
  hotel: [
    '<b>Senge optaget</b> viser, hvor mange der bor her nu. Er alt optaget, mangler der senge til flere.',
    '<b>Pris</b> er for én gæst én nat. Den ændrer du under Økonomi for alle hoteller på én gang.',
    '<b>Drift pr. dag</b> er det, huset koster dig hver dag, også når det er tomt.',
  ],
  hus: [
    '<b>Gæster inde</b> viser, hvor mange der er plads til. Er her tit fyldt, så køb flere pladser eller byg et sted mere.',
    '<b>Pris</b> er det, en gæst betaler for ét besøg.',
    '<b>Drift pr. dag</b> er det, huset koster dig hver dag, også når det er tomt.',
  ],
  redning: [
    '<b>Reddere</b> henter gæster, der er faldet. Den nærmeste station rykker ud.',
    '<b>Ventetid på hjælp</b> skal være så lav som muligt. Venter gæsterne længe, bliver de sure.',
    '<b>Gør det hurtigere:</b> Stil en station oppe ved løjperne, eller køb hurtigere snescootere.',
  ],
  hospital: [
    '<b>Patienter</b> viser, hvor mange der bliver behandlet, og hvor mange der er plads til.',
    '<b>Sneambulancer</b> henter patienterne på redningsstationerne og kører dem hertil.',
    '<b>Redningshelikopteren</b> henter de alvorligt skadede på få sekunder.',
  ],
  parkering: [
    '<b>Biler parkeret</b> viser, hvor mange p-pladser der er brugt.',
    '<b>Er der fyldt,</b> holder bilerne i kø på landevejen. Venter de for længe, kører de hjem, og dit omdømme falder lidt.',
    '<b>Prisen</b> giver dig penge, men en høj pris gør familierne sure fra start.',
  ],
  skole: [
    '<b>Hold ude lige nu:</b> Hver skilærer kan have ét hold med op til 6 begyndere.',
    '<b>Øver på:</b> Skolen skal have en grøn eller blå løjpe fra en lift i nærheden. Ellers undervises der kun ved skolen.',
  ],
  eco: [
    '<b>Liftkort:</b> Under skyderen står den pris, gæsterne synes er rimelig. Er kortet dyrere, kommer der færre. Flere lifte og løjper gør, at du kan tage mere.',
    '<b>Overnatning:</b> 100 % er den normale pris. Over 140 % bliver hotelgæsterne sure.',
    '<b>Mad og drikke:</b> Op til 120 % er gæsterne tilfredse. Er det dyrere, går flere uden at købe noget, og de andre bliver lidt sure. Bageriet har altid samme pris.',
    '<b>Lån:</b> Du kan højst låne 500.000 kr. Renten er 0,4 % om dagen, så 100.000 kr koster 400 kr om dagen.',
    '<b>Resultat de seneste dage:</b> Søjler opad er dage med overskud. Røde søjler nedad er underskud.',
  ],
  gst: [
    '<b>Humør lige nu</b> er gennemsnittet for de gæster, der er her.',
    '<b>Dit omdømme</b> flytter sig lidt, hver gang en gæst går hjem. Glade gæster trækker det op, og sure trækker det ned. Et godt omdømme giver flere gæster.',
    '<b>Ventet i dag</b> er, hvor mange der gerne vil komme. Vejret, prisen på liftkort, reklamer og omdømmet tæller med, og weekenden giver flere.',
    '<b>Det brokker de sig over</b> er det bedste sted at se, hvad du skal gøre noget ved først.',
  ],
  stf: [
    '<b>3 / 5</b> betyder, at du har ansat 3, og at der er brug for 5. Tallet er rødt, når du mangler folk.',
    '<b>Ansæt automatisk:</b> Når den er slået til, ansætter spillet selv dem, der mangler, når du bygger nyt.',
    '<b>Løn</b> bliver betalt hver nat. Har du flere folk, end der er brug for, koster det bare ekstra.',
  ],
  riv: [
    '<b>Frostkammen</b> er nabostedet, der kæmper om de samme gæster. Bjælken viser, hvor stor en del du får.',
    '<b>Få en større del:</b> Et bedre omdømme, flere lifte, flere løjper og flere huse gør dig stærkere.',
    '<b>Byduel:</b> Du skal have et skihold. Jo mere holdet træner, jo større er chancen for at vinde.',
  ],
  rek: [
    '<b>Interesserede i dag</b> er, hvor mange der gerne vil komme.',
    '<b>Plads på én gang</b> er, hvor mange der højst kan være på skistedet samtidig.',
    '<b>Hvornår skal jeg købe?</b> Reklame virker bedst, når dit omdømme er godt. Ellers bliver de nye gæster lettere skuffede.',
    '<b>Den samme reklame igen</b> virker kun halvt, hvis folk lige har set den.',
  ],
  vip: [
    '<b>Kendte gæster</b> har nogle ønsker. Jo flere du opfylder, jo flere stjerner giver de i anmeldelsen.',
    '<b>Efter en god anmeldelse</b> kommer der flere gæster i tre dage. Efter en dårlig kommer der færre.',
    '<b>God sne:</b> Kører gæsten på bare én løjpe, hvor sneens tilstand er under 30 %, er ønsket ikke opfyldt.',
  ],
  trafik: [
    '<b>Plads til gæster på én gang</b> bliver større, når du bygger parkering, skitog eller låser nye områder op.',
    '<b>Bussen</b> kører altid. Biler kræver en p-plads tæt på landevejen.',
    '<b>Skitoget</b> kører også, når vejen er sneet til, men koster 6.000 kr om dagen.',
  ],
};

// Finder ud af, hvilken forklaring der passer til det åbne panel.
function helpKey() {
  if (sheet !== 'obj') {
    return sheet === 'natten' && (isSummerNow() || !ownedGroomers()) ? '' : sheet;
  }
  if (!selected) {
    return '';
  }
  if (selected.kind === 'lift') {
    return 'lift';
  }
  if (selected.kind === 'piste') {
    return selected.t || selected.mtb ? '' : 'piste';
  }
  if (selected.kind !== 'b') {
    return '';
  }
  const type = BUILDING_TYPES[selected.t];
  return HELP_TEXTS[selected.t] ? selected.t : type.beds ? 'hotel' : type.cap && type.price ? 'hus' : '';
}

// Viser eller skjuler spørgsmålstegnet og giver forklaringen, hvis den er foldet ud.
function helpBox() {
  const texts = HELP_TEXTS[helpKey()];
  const button = byId('sQ');
  button.hidden = !texts;
  button.setAttribute('aria-expanded', String(!!texts && helpOpen));
  return texts && helpOpen
    ? `<div class="forkl">${texts.map((text) => `<p>${text}</p>`).join('')}` +
        '<button data-forkl="luk">Luk forklaringen</button></div>'
    : '';
}

// Under så mange procent er sneen så slidt, at panelet tilbyder en forklaring.
const WORN_SNOW = 50;

// Siger, hvorfor sneen på en løjpe er slidt, og hvad der hjælper på netop den.
function snowAdvice(piste) {
  const why = [];
  const help = [];
  const wasGroomed = state.prepG?.[piste.name] >= state.day;
  if (!ownedGroomers()) {
    why.push('Du har ingen pistemaskiner til at køre den glat.');
    help.push('Byg en garage. Den første pistemaskine følger med.');
  } else if (wasGroomed) {
    why.push(`Den er kørt glat, men gæsterne har slidt den igen. Ture i dag: ${formatNumber(piste.rode)}.`);
    help.push('Byg en løjpe mere i nærheden, så gæsterne fordeler sig.');
  } else if (state.prepG) {
    why.push('Pistemaskinerne nåede den ikke sidste nat, og gæsterne slider den hver dag.');
    const pisteLength = state.pistes.reduce((a, p) => a + p.len, 0) * 10;
    const nightLength = groomingRate() * 140;
    if (staffNeeded().prep > state.staff.prep || pisteLength - nightLength >= 50) {
      help.push(groomingAdvice(pisteLength, nightLength).replace(/<[^>]+>/g, ''));
    }
    help.push('Sæt den øverst på listen over nattens løjper, så den bliver kørt først.');
  }
  if (state.snow < 35 && !piste.up.sne) {
    why.push('Der er ikke ret meget sne på bjerget lige nu.');
  }
  if ((piste.up.sne || 0) < PISTE_UPGRADES.sne.max) {
    help.push(
      piste.up.sne
        ? 'Flere snekanoner giver mere ny sne på løjpen hver nat.'
        : 'Køb snekanoner til løjpen. De giver ny sne hver nat, så den tit er god igen på få dage.',
    );
  }
  if ((piste.up.bred || 0) < PISTE_UPGRADES.bred.max) {
    help.push('En bredere løjpe slides langsommere.');
  }
  return (
    why.map((text) => `<p>${text}</p>`).join('') +
    `<p><b>Det hjælper:</b></p><ul>${help.map((text) => `<li>${text}</li>`).join('')}</ul>`
  );
}

// Knappen, der folder en forklaring om sneen ud, og selve forklaringen.
const snowHelpBox = (label, content) =>
  `<div class="act"><button data-forkl="sne" aria-expanded="${snowHelpOpen}"><i class="spm">?</i> ${label}</button></div>` +
  (snowHelpOpen
    ? `<div class="forkl">${content()}` +
      (isSummerNow() || !ownedGroomers() ? '' : '<button data-open2="natten">Vælg nattens løjper</button>') +
      '</div>'
    : '');

// Forklaringen i løjpens eget panel. Den vises kun, når sneen er slidt.
const pisteSnowHelp = (piste) =>
  piste.mtb || piste.q >= WORN_SNOW || isSummerNow()
    ? ''
    : snowHelpBox('Hvorfor er sneen slidt?', () => snowAdvice(piste));

// Forklaringen under en anmeldelse, der klager over sneen: hvilke løjper det var, og hvad der hjælper.
function reviewSnowHelp(vip) {
  if (!vip.L?.ture || !vip.K.some((wish) => wish.k === 'sne' && !wish.ok)) {
    return '';
  }
  return snowHelpBox('Hvorfor var løjperne slidte?', () => {
    // Ældre anmeldelser husker ikke løjperne. Så vises dem, der er slidte nu
    const remembered = Object.keys(vip.L.slidt || {});
    const worn = state.pistes
      .filter((p) => (remembered.length ? remembered.includes(p.name) : !p.mtb && p.q < WORN_SNOW))
      .sort((a, b) => a.q - b.q)
      .slice(0, 3);
    listedPlaces = [...worn];
    return (
      '<p>Gæsten kørte på en løjpe, hvor sneens tilstand var under 30 %.</p>' +
      worn
        .map((p, i) => {
          const then = vip.L.slidt?.[p.name];
          return (
            `<button data-go="${i}"><i class="dot d${p.ci}"></i>${p.name}: ` +
            (then === undefined ? '' : `${then} % den dag, `) +
            `${formatNumber(p.q)} % nu</button>`
          );
        })
        .join('') +
      (worn.length
        ? (worn.length > 1 ? `<p><b>${worn[0].name}</b></p>` : '') + snowAdvice(worn[0])
        : '<p>Løjperne er fine igen nu. Pistemaskiner nok og snekanoner holder dem sådan.</p>')
    );
  });
}

// Folder forklaringen ud eller ind.
function toggleHelp() {
  helpOpen = !helpOpen;
  renderSheet();
  byId('sB').scrollTop = 0;
}

byId('sQ').onclick = toggleHelp;

byId('sB').addEventListener('click', (e) => {
  const button = e.target.closest('[data-forkl]');
  if (button?.dataset.forkl === 'sne') {
    snowHelpOpen = !snowHelpOpen;
    renderSheet();
  } else if (button) {
    toggleHelp();
  }
});
