/*
  Klubbens sider: portal, trup, taktik, rekruttering, træning, kampe og klub.
*/

// Skærme
const HUB_TABS = [
  ['portal', 'Portal'],
  ['trup', 'Trup'],
  ['taktik', 'Taktik'],
  ['rek', 'Rekruttering'],
  ['traen', 'Træning'],
  ['liga', 'Kampe'],
  ['klub', 'Klub'],
];

// Viser klubbens sider.
function showHub(t) {
  if (t) {
    activeTab = t === 'hjem' ? 'portal' : t;
  }
  career = state.car;
  if (!career) {
    showMenu();
    return;
  }
  switchSquad('car');
  career = state.car;
  fillEmptySlots();
  career.teams[0].n = state.t[0].name;
  for (const i of [
    'menu',
    'hud',
    'pens',
    'live',
    'box',
    'touch',
    'radar',
    'pc0',
    'pc1',
    'squad',
    'legend',
    'rep',
  ]) {
    byId(i).hidden = true;
  }
  showTip('');
  byId('msgT').textContent = byId('msgS').textContent = '';
  penalty = null;
  isPaused = false;
  byId('hub').hidden = false;
  drawHub();
}

const actionButton = (id, t, c = '') => `<button data-a="${id}" class="${c}">${t}</button>`;

const progressBar = (v, c) =>
  `<i class="br"><u style="width:${clamp(v, 0, 100)}%${c ? ';background:' + c : ''}"></u></i>`;
const levelColor = (v) => (v < 40 ? '#e8361c' : v < 65 ? '#e9a800' : '');

const strengthPill = (v) =>
  `<b class="ovp o${v >= 78 ? 4 : v >= 68 ? 3 : v >= 58 ? 2 : v >= 48 ? 1 : 0}">${v}</b>`;

const averageRating = (p) =>
  p.rs && p.rs.length ? (p.rs.reduce((a, b) => a + b, 0) / p.rs.length).toFixed(1).replace('.', ',') : '-';

const tacticChoice = (k, ti, o) =>
  `<fieldset><legend>${ti}</legend><div class="seg">` +
  o
    .map(
      ([a, t]) =>
        `<label><input type="radio" name="hb-${k}" id="hb-${k}${a}" value="${a}"${String(state.tac[k]) === a ? ' checked' : ''}>${t}</label>`,
    )
    .join('') +
  '</div></fieldset>';

// Tegner den side i klubben, der er valgt.
function drawHub() {
  const scrollBefore = byId('hubB').scrollTop;
  const opponent = nextOpponent();
  const isMatchDay = opponent && opponent.d === career.day;
  const unanswered = career.inbox.filter((m) => m.a).length;
  byId('hubN').textContent = state.t[0].name;
  byId('hubI').textContent =
    `${formatDate()}, sæson ${career.season}. ${DIVISIONS[career.div]}, nr. ${myLeaguePosition()}`;
  byId('hubS').innerHTML = shirtSvg({ ...state.t[0], i: 7 });
  byId('hubM').innerHTML = `<b>${formatMoney(career.money)}</b><span>${realPlayers().length} spillere</span>`;
  byId('hubC').textContent = isMatchDay ? 'Til kampen' : 'Fortsæt';
  byId('hubT').innerHTML = HUB_TABS.map(
    ([k, n]) =>
      `<button data-t="${k}" aria-current="${k === activeTab}">${n}${k === 'portal' && unanswered ? ` <em>${unanswered}</em>` : ''}</button>`,
  ).join('');
  if (activeTab === 'taktik') {
    career.seenT = 1;
  }
  byId('hubB').innerHTML =
    (hubMessage ? `<p class="big1" role="status">${escapeHtml(fixMoneyDots(hubMessage))}</p>` : '') +
    HUB_VIEWS[activeTab](opponent, isMatchDay);
  hubMessage = '';
  byId('hubB').scrollTop = scrollBefore;
  byId('hubF').innerHTML = '';
  byId('hubF').hidden = true;
}

const formBadges = (f) => [...(f || '')].map((x) => `<i class="f${x}">${x}</i>`).join('');

const leagueTableHtml = (t, sm) =>
  '<table class="lt"><thead><tr><th></th><th>Hold</th><th>K</th>' +
  (sm ? '' : '<th class="w">V</th><th class="w">U</th><th class="w">T</th>') +
  `<th>Mål</th>${sm ? '' : '<th class="w">Form</th>'}<th>Point</th></tr></thead><tbody>` +
  t
    .map(
      (x, i) =>
        `<tr class="${x.me ? 'me' : ''}${i === 1 && career.div > 1 ? ' ln' : ''}${i === 5 && career.div < 3 ? ' ln2' : ''}"><td>${i + 1}</td>` +
        `<td>${escapeHtml(x.n)}</td><td>${x.w + x.d + x.l}</td>` +
        (sm ? '' : `<td class="w">${x.w}</td><td class="w">${x.d}</td><td` + ` class="w">${x.l}</td>`) +
        `<td>${x.gf}-${x.ga}</td>${sm ? '' : `<td class="w fm">${formBadges(x.fr)}</td>`}<td><b>${x.p}</b>` +
        '</td></tr>',
    )
    .join('') +
  '</tbody></table>';

const gaugeHtml = (t, v, s) =>
  `<div class="ga"><div><b>${t}</b><b>${v} %</b>` +
  `</div>${progressBar(v, levelColor(v))}<span>${s}</span></div>`;

// Indholdet på klubbens sider, én funktion til hver fane.
const HUB_VIEWS = {
  portal(o, md) {
    const m = career.inbox[selectedMail] || career.inbox[0];
    const e = tacticEffect();
    return (
      (md
        ? `<section class="ban day"><h3>Kampdag: ${escapeHtml(career.teams[0].n)} mod ${escapeHtml(o.n)}</h3>` +
          `<p>${o.cup ? 'Pokalen, ' + o.cup.toLowerCase() + '. ' : ''}Jeres styrke er ${averageStrength()}, deres er ${Math.round(o.f * 72 * DIFFICULTY_STRENGTH[+state.lv])}. Holdet udfører taktikken ${e.t} %.</p>` +
          `<div class="bar">${actionButton('play', 'Spil kampen selv', 'go')}${actionButton('coach', 'Vær træner på sidelinjen')}${actionButton('sim', 'Spring til resultatet')}</div>` +
          '</section>'
        : '') +
      `
 ${starterGuide()}<div class="por"><section class="inb"><h3>Indbakke ${helpButton('portal')}</h3>` +
      '<div class="ml">' +
      career.inbox
        .map(
          (x, i) =>
            `<button data-a="msg:${i}" aria-current="${x === m}"><b>${escapeHtml(x.h)}</b>` +
            `<span>${formatDate(x.d)}${x.a ? '. Venter på svar' : ''}</span></button>`,
        )
        .join('') +
      '</div></section>\n <section class="rd">' +
      (m
        ? `<h3>${escapeHtml(m.h)}</h3><p class="tx">${escapeHtml(m.t)}</p>` +
          (m.a
            ? `<div class="bar">${m.a.map(([t, c]) => actionButton('ans:' + m.id + ':' + c, escapeHtml(t))).join('')}</div>`
            : '')
        : '<p>Ingen beskeder.</p>') +
      `</section>
 <section class="sd"><h3>Næste kamp</h3><p><b>${o ? escapeHtml(o.n) : 'Sæsonen er slut'}</b>` +
      `<br>${o ? formatDate(o.d) + ', ' + (o.home ? 'hjemme' : 'ude') : ''}</p><h3>Taktikken virker ${helpButton('eff')}</h3>${gaugeHtml('Samlet', e.t, 'Se hvorfor under Taktik')}<h3>Bestyrelsens tillid ${helpButton('klub')}</h3>${progressBar(career.trust, levelColor(career.trust))}<h3>Stilling</h3>${leagueTableHtml(leagueTable(), true)}</section>` +
      '</div>'
    );
  },
  trup() {
    const r = realPlayers();
    return (
      `<div class="bar">${actionButton('auto', 'Lad assistenten vælge hold')}${actionButton('sqed', 'Trøjer og udseende')}${helpButton('trup')}</div>` +
      (r.length
        ? ''
        : '<p class="big1">Truppen er tom. Gå til Rekruttering, og hent dine første spillere.</p>') +
      '<div class="scroll"><table class="tr"><thead><tr><th>Plads</th>' +
      '<th>Navn</th><th></th><th class="w">Rolle</th><th class="w">Alder</th>' +
      '<th>Frisk</th><th class="w">Humør</th><th class="w">Karakter</th><th' +
      ' class="w">Mål</th><th class="w">Værdi</th><th></th></tr></thead>' +
      '<tbody>' +
      state.sq
        .map(
          (p, i) =>
            (i === 11 ? '<tr class="sep"><td colspan="11">Bænk</td></tr>' : '') +
            (p.tmp
              ? `<tr class="tmp"><td>${positionOfSlot(i)}</td>` +
                `<td colspan="2">Tom plads <small>(ungdomsspiller, ${strengthInSlot(p, i)})</small>` +
                '</td><td class="w"></td><td class="w"></td><td></td><td class="w">' +
                `</td><td class="w"></td><td class="w"></td><td class="w"></td><td>${actionButton('find:' + positionOfSlot(i), 'Find')}</td>` +
                '</tr>'
              : `<tr${p.inj > 0 ? ' class="inj"' : ''}><td>${positionOfSlot(i)}</td><td><button` +
                ` class="lk" data-a="pl:${p.id}">${p.no} ${escapeHtml(p.n)}</button>${p.loan ? ' <small>lejet</small>' : ''}</td>` +
                `<td>${strengthPill(strengthInSlot(p, i))}</td><td class="w">${i < 11 ? roleOfSlot(i)[0] : naturalPosition(p.ty)}</td><td class="w">${p.age}</td>` +
                `<td>${p.inj > 0 ? injuryDays(p) : progressBar(p.fit, levelColor(p.fit - 5))}</td><td class="w">${progressBar(p.mor ?? 60, levelColor(p.mor ?? 60))}</td><td class="w">${averageRating(p)}</td>` +
                `<td class="w">${p.g}</td><td class="w">${formatMillions(playerValue(p))}</td><td>${actionButton('out:' + i, i < 11 ? 'Skift' : 'Sæt ind')}</td>` +
                '</tr>'),
        )
        .join('') +
      '</tbody></table></div>'
    );
  },
  taktik() {
    const injured = startingEleven().filter((p) => p.inj > 0);
    const e = tacticEffect();
    const f = FORMATIONS[state.tac[tacticView === '1' ? 'f2' : 'f']];
    return (
      `<div class="tak"><section><div class="chips">${actionButton('vt:0', 'Med bolden', tacticView === '0' ? 'on' : '')}${actionButton('vt:1', 'Uden bolden', tacticView === '1' ? 'on' : '')}${helpButton('roller')}</div>` +
      injured
        .map((p) => `<p class="inj"><b>${escapeHtml(p.n)} er skadet i ${injuryDays(p)}.</b> Tryk på ham for at skifte.</p>`)
        .join('') +
      '<div class="pit">' +
      startingEleven()
        .map((p, i) => {
          const h = i ? f[i - 1] : [0.03, 0.5];
          const r = roleOfSlot(i);
          return (
            `<button data-a="rol:${i}" class="${p.tmp ? 'tm' : p.inj > 0 ? 'inj' : ''}"` +
            ` style="left:${h[1] * 86 + 7}%;top:${94 - h[0] * 88}%"><b>${strengthInSlot(p, i)}</b>${p.tmp ? 'Tom' : escapeHtml(p.n)}<small>${p.inj > 0 ? 'Skadet ' + injuryDays(p) : r[0]}</small>` +
            '</button>'
          );
        })
        .join('') +
      '</div><p' +
      ' class="note">Tryk på en spiller for at vælge rolle eller skifte ham ud.</p>' +
      `</section>
 <section><h3>Taktik ${helpButton('taktik')}</h3>` +
      tacticChoice(
        'f',
        'Opstilling med bolden',
        Object.keys(FORMATIONS).map((f) => [f, f.replace(/-/g, '\u2011')]),
      ) +
      tacticChoice(
        'f2',
        'Opstilling uden bolden',
        Object.keys(FORMATIONS).map((f) => [f, f.replace(/-/g, '\u2011')]),
      ) +
      tacticChoice('s', 'Stil', [
        ['-1', 'Forsvar'],
        ['0', 'Balance'],
        ['1', 'Angreb'],
      ]) +
      `${tacticChoice('p', 'Pres', [
        ['0', 'Lav blok'],
        ['1', 'Højt pres'],
      ])}` +
      tacticChoice('w', 'Bredde', [
        ['0', 'Smalt'],
        ['1', 'Normal'],
        ['2', 'Bredt'],
      ]) +
      tacticChoice('d', 'Afleveringer', [
        ['0', 'Korte'],
        ['1', 'Blandet'],
        ['2', 'Lange'],
      ]) +
      `</section>
 <section><h3>Taktisk effektivitet: ${e.t} % ${helpButton('eff')}</h3>` +
      gaugeHtml('Forståelse', e.u, 'Stiger med taktiktræning og kampe. Falder, når du ændrer taktik.') +
      gaugeHtml('Spillernes evner', e.a, 'Passer spillerne til deres roller?') +
      `${gaugeHtml('Tro på taktikken', e.b, 'Spillernes humør.')}` +
      gaugeHtml('Viden om modstanderen', e.n, 'Stiger dag for dag op til kampen.') +
      '<p' +
      ' class="note">Effektiviteten gør holdet bedre eller dårligere i alle kampe.</p>' +
      '</section></div>'
    );
  },
  rek() {
    let l = career.pool.filter(
      (p) =>
        (recruitFilter.g === 'Alle' || naturalPosition(p.ty) === recruitFilter.g) &&
        (recruitFilter.k === 'Alle' ||
          (recruitFilter.k === 'Køb' && p.ask > 0) ||
          (recruitFilter.k === 'Leje' && p.lo) ||
          (recruitFilter.k === 'Fri' && p.club === 'Fri')) &&
        (!recruitFilter.r || p.ask <= career.money),
    );
    l.sort(
      (a, b) =>
        (b.tip ? 1 : 0) - (a.tip ? 1 : 0) ||
        (recruitFilter.s === 'pris'
          ? a.ask - b.ask
          : recruitFilter.s === 'talent'
            ? b.pot - a.pot
            : naturalStrength(b) - naturalStrength(a)),
    );
    const need = ['Målmand', 'Forsvar', 'Midtbane', 'Angreb'].map((g) => [
      g,
      realPlayers().filter((p) => naturalPosition(p.ty) === g).length,
      g === 'Målmand' ? 2 : g === 'Angreb' ? 4 : 5,
    ]);
    return (
      '<div class="need">' +
      need
        .map(
          ([g, n, m]) =>
            `<div class="${n < (g === 'Målmand' ? 1 : g === 'Angreb' ? 2 : 4) ? 'bad' : n < m ? 'mid' : ''}"><b>${n} af ${m}</b>` +
            `<span>${g}</span></div>`,
        )
        .join('') +
      `<div><b>${formatMoney(career.money)}</b><span>at købe for</span></div><div class="${weeklyExpenses() > weeklyIncome() ? 'mid' : ''}">` +
      `<b>${formatMoney(weeklyExpenses())}</b><span>løn pr. uge, indtægt ${formatMoney(weeklyIncome())}</span>` +
      '</div></div>\n ' +
      (career.kids.length
        ? '<h3>Akademiet</h3><div class="scroll"><table class="tr"><tbody>' +
          career.kids.map((p) => marketRow(p, actionButton('kid:' + p.id, 'Giv kontrakt', 'go'))).join('') +
          '</tbody></table></div>'
        : '') +
      `
 <h3>Spillere, du kan få ${helpButton('rek')}</h3><div class="chips">` +
      ['Alle', 'Målmand', 'Forsvar', 'Midtbane', 'Angreb']
        .map((k) => actionButton('mg:' + k, k, recruitFilter.g === k ? 'on' : ''))
        .join('') +
      '</div><div class="chips">' +
      [
        ['Alle', 'Alle aftaler'],
        ['Køb', 'Til salg'],
        ['Leje', 'Kan lejes'],
        ['Fri', 'Gratis'],
      ]
        .map(([k, t]) => actionButton('mk:' + k, t, recruitFilter.k === k ? 'on' : ''))
        .join('') +
      `${actionButton('mr', 'Kun dem jeg har råd til', recruitFilter.r ? 'on' : '')}</div><div class="chips">` +
      [
        ['styrke', 'Bedste først'],
        ['talent', 'Største talent'],
        ['pris', 'Billigste først'],
      ]
        .map(([k, t]) => actionButton('ms:' + k, t, recruitFilter.s === k ? 'on' : ''))
        .join('') +
      '</div>\n <div class="scroll"><table class="tr"><thead><tr><th>Navn</th>' +
      '<th></th><th class="w">Kan blive</th><th class="w">Alder</th><th' +
      ' class="w">Klub</th><th>Pris</th><th class="w">Løn pr. uge</th><th>' +
      '</th></tr></thead><tbody>' +
      l
        .slice(0, 60)
        .map((p) =>
          marketRow(
            p,
            (p.club === 'Fri'
              ? actionButton('free:' + p.id, 'Hent gratis', 'go')
              : actionButton('offer:' + p.id, 'Byd', 'go')) +
              (p.lo ? actionButton('loan:' + p.id, 'Lej ' + formatMillions(p.lo)) : ''),
          ),
        )
        .join('') +
      '</tbody></table></div>\n <h3>Spejderen</h3>' +
      (career.sco
        ? `<p>Spejderen leder efter ${career.sco.g === 'Alle' ? 'spillere' : career.sco.g.toLowerCase()}. Rapport om ${career.sco.d} dage.</p>`
        : '<p>Send spejderen ud i 10 dage. Det koster 50.000 kr., ' +
          'og han finder tre billige spillere.</p><div class="chips">' +
          ['Alle', 'Målmand', 'Forsvar', 'Midtbane', 'Angreb']
            .map((g) => actionButton('sco:' + g, g))
            .join('') +
          '</div>')
    );
  },
  traen() {
    const ld =
      career.plan.reduce((s, x) => s + (x === 'Hvile' ? -14 : x === 'Fysik' ? 16 : x ? 8 : 18), 0) + 20;
    return (
      `${drillHubHtml()}<h3>Ugeplan ${helpButton('traen')}</h3><div class="uge">` +
      WEEKDAYS.map(
        (d, i) =>
          `<label><b>${d}</b>` +
          (i === 5
            ? '<span class="km">Kamp</span>'
            : `<select data-p="${i}" id="pl-${i}">` +
              Object.keys(TRAINING_SESSIONS)
                .map((s) => `<option${s === career.plan[i] ? ' selected' : ''}>${s}</option>`)
                .join('') +
              `</select><small>${TRAINING_SESSIONS[career.plan[i]] || ''}</small>`) +
          '</label>',
      ).join('') +
      '</div>' +
      gaugeHtml(
        'Belastning',
        clamp(ld, 0, 100),
        ld > 75 ? 'Hårdt program. Spillerne bliver trætte og kan blive skadet.' : 'Passende program.',
      ) +
      '\n <h3>Egen træning</h3><p' +
      ` class="note">Vælg, hvad hver spiller skal øve ekstra. Unge spillere lærer hurtigst. Du har ${state.tp} træningspoint, som giver +3 med det samme under spillerens profil.</p>` +
      '<div class="scroll"><table class="tr"><thead><tr><th>Navn</th>' +
      '<th>Nu</th><th>Kan blive</th><th class="w">Alder</th>' +
      '<th>Øver ekstra</th></tr></thead><tbody>' +
      ([...realPlayers()]
        .sort((a, b) => b.pot - naturalStrength(b) - (a.pot - naturalStrength(a)))
        .map(
          (p) =>
            `<tr><td><button class="lk" data-a="pl:${p.id}">${escapeHtml(p.n)}</button>` +
            `</td><td>${strengthPill(naturalStrength(p))}</td><td>${strengthPill(p.pot)}</td><td class="w">${p.age}</td>` +
            `<td><select data-f="${p.id}" id="fo-${p.id}">` +
            '<option value="">Som holdet</option>' +
            SKILL_NAMES.map(
              (s, k) => `<option value="${k}"${p.fo === k ? ' selected' : ''}>${s}</option>`,
            ).join('') +
            '</select></td></tr>',
        )
        .join('') || '<tr><td>Du har ingen spillere endnu.</td></tr>') +
      '</tbody></table></div>'
    );
  },
  liga() {
    const sc = Object.entries(career.sc)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    return (
      `<div class="cols"><section><h3>${DIVISIONS[career.div]} ${helpButton('liga')}</h3>${leagueTableHtml(leagueTable())}</section>` +
      '<section><h3>Program</h3><table><tbody>' +
      career.cal
        .slice(career.wk, career.wk + 8)
        .map((w) => {
          if (w.k === 'C') {
            return career.cup ? `<tr><td>${formatDate(w.d)}</td><td>Pokalen</td><td>${w.nm}</td></tr>` : '';
          }
          const m = w.m.find((m) => m.includes(0));
          const h = m[0] === 0;
          return `<tr><td>${formatDate(w.d)}</td><td>${h ? 'Hjemme' : 'Ude'}</td><td>${escapeHtml(career.teams[h ? m[1] : m[0]].n)}</td></tr>`;
        })
        .join('') +
      '</tbody></table><h3>Topscorere</h3>' +
      (sc.length
        ? '<table><tbody>' +
          sc
            .map(([k, g]) => {
              const [a, b] = k.split('|');
              return (
                `<tr${b === state.t[0].name ? ' class="me"' : ''}><td>${escapeHtml(a)}</td><td>${escapeHtml(b)}</td><td>` +
                `<b>${g}</b></td></tr>`
              );
            })
            .join('') +
          '</tbody></table>'
        : '<p>Ingen mål endnu.</p>') +
      '</section></div>'
    );
  },
  klub() {
    const loans = possibleLoans();
    const bank =
      '<h3>Banken</h3><p>' +
      (bankDebt()
        ? `Klubben skylder <b>${formatMoney(bankDebt())}</b>, og hver mandag betaler I ${formatMoney(weeklyRepayment())} tilbage. Er kontoen tom, venter banken.`
        : 'Mangler du penge til spillere? Lån i banken, og betal lidt tilbage hver uge.') +
      '</p><div class="chips">' +
      loans.map((v) => actionButton('laan:' + v, 'Lån ' + formatMillions(v))).join('') +
      (bankDebt() && career.money > 0
        ? actionButton(
            'afdrag',
            career.money >= bankDebt() ? 'Betal hele lånet' : 'Betal ' + formatMillions(career.money) + ' af',
          )
        : '') +
      '</div>' +
      (loans.length ? '' : '<p>Du kan ikke låne mere, før du har betalt noget tilbage.</p>');
    const F = [
      ['tr', 'Træningsbane', 'Spillerne bliver hurtigere bedre'],
      ['yo', 'Akademi', 'Bedre talenter hver sæson'],
      ['st', 'Stadion', 'Flere penge på hjemmekampe'],
    ];
    const T = [
      ['as', 'Assistenttræner', 'Holdet lærer taktikken hurtigere'],
      ['sc', 'Spejder', 'Finder bedre spillere'],
      ['fy', 'Fysioterapeut', 'Spillerne bliver hurtigere friske'],
    ];
    const lv5 = (l, k, n) =>
      l
        .map(([q, t, s]) => {
          const v = career[k][q];
          const pr = n * Math.pow(2, v - 1);
          return (
            `<div class="up"><div><b>${t}</b><span>${s}</span>` +
            '</div><div class="dots">' +
            [1, 2, 3, 4, 5].map((i) => `<i class="${i <= v ? 'on' : ''}"></i>`).join('') +
            '</div>' +
            (v < 5
              ? actionButton('up:' + k + ':' + q, 'Forbedr for ' + formatMillions(pr))
              : '<span>Bedst muligt</span>') +
            '</div>'
          );
        })
        .join('');
    return (
      `<div class="cols"><section><h3>Økonomi ${helpButton('klub')}</h3><p><b>${formatMoney(career.money)}</b> på kontoen. Hver uge: ${formatMoney(weeklyIncome())} ind og ${formatMoney(weeklyExpenses())} ud, plus kampindtægter.</p>` +
      '<table><tbody>' +
      career.led
        .slice(0, 10)
        .map(
          ([d, t, v]) =>
            `<tr><td>${formatDate(d)}</td><td>${escapeHtml(t)}</td><td class="r ${v < 0 ? 'neg' : ''}">${v < 0 ? '-' : '+'}${formatMillions(Math.abs(v))}</td>` +
            '</tr>',
        )
        .join('') +
      `</tbody></table>${bank}</section><section><h3>Faciliteter</h3>${lv5(F, 'fac', 1.2)}<h3>Stab</h3>${lv5(T, 'staff', 0.4)}<h3>Bestyrelsen</h3>${gaugeHtml('Tillid', Math.round(career.trust), 'Mål: slut i top 4.')}<h3>Historie</h3>` +
      '<ul>' +
      (career.hist.map((h) => `<li>${escapeHtml(h)}</li>`).join('') ||
        '<li>Din første sæson er i gang</li>') +
      '</ul></section></div>'
    );
  },
};

// Fx "1 dag" eller "9 dage".
const injuryDays = (p) => p.inj + (p.inj === 1 ? ' dag' : ' dage');

let tacticView = '0';

const marketRow = (p, b) =>
  `<tr${p.tip ? ' class="tip"' : ''}><td><button class="lk" data-a="pl:${p.id}">${escapeHtml(p.n)}</button>` +
  `<small>${naturalPosition(p.ty)}${p.tip ? '. Spejderens tip' : ''}${p.sp ? '. ' + p.sp[0] : ''}</small></td><td>${strengthPill(naturalStrength(p))}</td>` +
  `<td class="w">${strengthPill(p.pot)}</td><td class="w">${p.age}</td><td` +
  ` class="w">${escapeHtml(p.club || 'Akademiet')}</td><td>${p.ask ? formatMillions(p.ask) : 'Gratis'}</td><td class="w">${formatMillions(p.wage)}</td>` +
  `<td><div class="ac">${b}</div></td></tr>`;
