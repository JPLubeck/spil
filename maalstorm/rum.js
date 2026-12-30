/*
  Rum med kode. Skærmene forbindes direkte med hinanden gennem den gratis tjeneste PeerJS.
  Den, der laver rummet, er vært og sender videre til de andre.

  Beskederne mellem skærmene (feltet t) må ikke ændres, for så kan nye og gamle udgaver ikke tale sammen:
    hej = jeg vil ind, velkommen = du er inde, fuld = ingen plads, ind = en ny er kommet, ud = en er gået,
    m = en besked fra spillet, liv = jeg er her stadig, farvel = rummet lukker.

  Resten af spillet bruger window.lavNet (lav et rum), window.rumFelt (felterne på siden) og window.navnRen.
*/

// Rum med kode: skærmene forbindes direkte. Den, der laver rummet, sender videre til de andre.
(() => {
  const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const CODE_LENGTH = 5;
  const CHUNK_SIZE = 4500;
  const ERRORS = {
    net: 'Der er ingen forbindelse til nettet lige nu. Prøv igen om lidt.',
    ikke: 'Der er ikke noget rum med den kode. Tjek koden, og at den anden skærm stadig er åben.',
    nej: 'Skærmene kunne ikke finde hinanden. Prøv med alle skærme på samme wifi.',
    fuld: 'Rummet er fyldt.',
    lukket: 'Forbindelsen til rummet er væk.',
  };
  // Koden har ingen tegn, der ligner hinanden, fx O og 0.
  const makeRoomCode = () =>
    Array.from(
      crypto.getRandomValues(new Uint32Array(CODE_LENGTH)),
      (n) => CODE_LETTERS[n % CODE_LETTERS.length],
    ).join('');
  const makeId = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
  // Fjerner tegn, der kan ødelægge siden, og gør navnet højst 14 tegn langt.
  const cleanName = (n) =>
    String(n || '')
      .replace(/[\u0000-\u001f<>&"]/g, '')
      .trim()
      .slice(0, 14) || 'Spiller';
  window.navnRen = cleanName;
  window.lavNet = function ({ praefiks: prefix, max = 4 }) {
    const PEER_OPTIONS = window.RUM_SERVER || {};
    let attempt = 0;
    let peer = null;
    let guestConnections = new Map();
    let hostConnection = null;
    let retries = 0;
    let lastHeardFrom = new Map();
    const room = {
      id: makeId(),
      navn: cleanName(
        (() => {
          try {
            return localStorage.getItem('spil-navn');
          } catch {}
        })(),
      ),
      kode: '',
      vaert: false,
      vaertId: '',
      st: 'ingen',
      tekst: '',
      folk: new Map(),
      paa: {},
    };
    // Fortæller spillet, at der er sket noget. Spillet lytter med N.paa.
    const callListener = (k, ...a) => {
      try {
        room.paa[k]?.(...a);
      } catch (e) {
        console.error(e);
      }
    };
    // Tilstanden st er "ingen", "venter" eller "klar".
    const setState = (s, t = '') => {
      room.st = s;
      room.tekst = t;
      callListener('skift');
    };
    // Sender en besked. Lange beskeder bliver delt i stykker.
    const sendRaw = (c, o) => {
      if (!c || !c.open) {
        return;
      }
      try {
        const s = JSON.stringify(o);
        if (s.length <= CHUNK_SIZE) {
          return c.send({ h: s });
        }
        const k = makeId();
        const n = Math.ceil(s.length / CHUNK_SIZE);
        for (let i = 0; i < n; i++) {
          c.send({ k, i, n, d: s.slice(i * CHUNK_SIZE, i * CHUNK_SIZE + CHUNK_SIZE) });
        }
      } catch {}
    };
    // Samler stykkerne igen og læser beskeden.
    const receive = (c, f) => {
      const b = new Map();
      c.on('data', (m) => {
        if (!m || typeof m !== 'object') {
          return;
        }
        lastHeardFrom.set(c, Date.now());
        let s = m.h;
        if (m.k) {
          if (!(m.n > 0 && m.n < 2000 && m.i >= 0 && m.i < m.n) || typeof m.d !== 'string') {
            return;
          }
          let q = b.get(m.k);
          if (!q) {
            if (b.size > 4) {
              b.clear();
            }
            b.set(m.k, (q = { d: [], a: 0 }));
          }
          if (q.d[m.i] === undefined) {
            q.d[m.i] = m.d;
            q.a++;
          }
          if (q.a < m.n) {
            return;
          }
          b.delete(m.k);
          s = q.d.join('');
        }
        if (typeof s !== 'string') {
          return;
        }
        let o;
        try {
          o = JSON.parse(s);
        } catch {
          return;
        }
        if (o && typeof o === 'object') {
          f(o);
        }
      });
    };
    // Værten sender til alle gæster, evt. undtagen én.
    const broadcast = (o, exceptId) => {
      for (const [k, c] of guestConnections) {
        if (k !== exceptId) {
          sendRaw(c, o);
        }
      }
    };
    // Lukker alle forbindelser.
    function closeEverything() {
      attempt++;
      for (const c of guestConnections.values()) {
        try {
          c.close();
        } catch {}
      }
      guestConnections = new Map();
      hostConnection = null;
      lastHeardFrom = new Map();
      const p = peer;
      peer = null;
      room.folk = new Map();
      try {
        p?.destroy();
      } catch {}
    }
    room.forlad = (t = '') => {
      if (room.vaert && room.st === 'klar' && guestConnections.size) {
        broadcast({ t: 'farvel' });
        const c = [...guestConnections.values()];
        const p = peer;
        guestConnections = new Map();
        peer = null;
        setTimeout(() => {
          for (const q of c) {
            try {
              q.close();
            } catch {}
          }
          try {
            p?.destroy();
          } catch {}
        }, 400);
      }
      closeEverything();
      room.kode = '';
      room.vaert = false;
      retries = 0;
      setState('ingen', t);
    };
    room.saetNavn = (n) => {
      room.navn = cleanName(n);
      try {
        localStorage.setItem('spil-navn', room.navn);
      } catch {}
    };
    // Send til alle, eller til én med o.til. let: må springes over, når linjen er fyldt
    room.send = (d, o = {}) => {
      if (room.st !== 'klar') {
        return;
      }
      if (room.vaert) {
        for (const [k, c] of guestConnections) {
          if ((!o.til || o.til === k) && !(o.let && (c.dataChannel?.bufferedAmount || 0) > 40000)) {
            sendRaw(c, { t: 'm', f: room.id, d });
          }
        }
      } else if (!(o.let && (hostConnection?.dataChannel?.bufferedAmount || 0) > 40000)) {
        sendRaw(hostConnection, { t: 'm', d, til: o.til });
      }
    };
    room.lav = (oldCode) => {
      closeEverything();
      const g = attempt;
      room.vaert = true;
      room.vaertId = room.id;
      room.kode = oldCode || makeRoomCode();
      setState('venter', 'Laver rummet …');
      const p = (peer = new Peer(prefix + room.kode, PEER_OPTIONS));
      p.on('open', () => {
        if (g === attempt && room.st !== 'klar') {
          retries = 0;
          setState('klar');
        }
      });
      p.on('connection', (c) => {
        let id = null;
        lastHeardFrom.set(c, Date.now());
        receive(c, (m) => {
          if (g !== attempt) {
            return;
          }
          if (m.t === 'hej' && !id && /^[0-9a-f]{16}$/.test(m.id) && m.id !== room.id) {
            const oldConnection = guestConnections.get(m.id);
            if (!oldConnection && guestConnections.size >= max - 1) {
              sendRaw(c, { t: 'fuld' });
              setTimeout(() => c.close(), 600);
              return;
            }
            id = m.id;
            guestConnections.set(id, c);
            if (oldConnection) {
              oldConnection.close();
            }
            const navn = cleanName(m.navn);
            sendRaw(c, {
              t: 'velkommen',
              id: room.id,
              navn: room.navn,
              s: [...room.folk].filter((q) => q[0] !== id),
            });
            room.folk.set(id, navn);
            broadcast({ t: 'ind', id, navn }, id);
            callListener('ind', id, navn);
            callListener('skift');
            return;
          }
          if (!id || guestConnections.get(id) !== c) {
            return;
          }
          if (m.t === 'm') {
            if (m.til && m.til !== room.id) {
              sendRaw(guestConnections.get(m.til), { t: 'm', f: id, d: m.d });
              return;
            }
            if (!m.til) {
              broadcast({ t: 'm', f: id, d: m.d }, id);
            }
            callListener('besked', id, m.d);
          }
        });
        // En gæst er væk.
        const connectionEnded = () => {
          lastHeardFrom.delete(c);
          if (g === attempt && id && guestConnections.get(id) === c) {
            guestConnections.delete(id);
            const n = room.folk.get(id);
            room.folk.delete(id);
            broadcast({ t: 'ud', id });
            callListener('ud', id, n);
            callListener('skift');
          }
        };
        c.on('close', connectionEnded);
        c.on('error', connectionEnded);
        c.slut = connectionEnded;
      });
      p.on('disconnected', () => {
        if (g === attempt) {
          setTimeout(() => {
            if (g === attempt && !p.destroyed && p.disconnected) {
              try {
                p.reconnect();
              } catch {}
            }
          }, 1500);
        }
      });
      p.on('error', (e) => {
        if (g !== attempt) {
          return;
        }
        if (e.type === 'unavailable-id' && retries++ < (oldCode ? 12 : 4)) {
          if (!oldCode) {
            return room.lav();
          }
          closeEverything();
          const h = attempt;
          room.kode = oldCode;
          setState('venter', 'Åbner rummet igen …');
          setTimeout(() => {
            if (h === attempt) {
              room.lav(oldCode);
            }
          }, 3000);
          return;
        }
        if (room.st !== 'klar') {
          room.forlad(ERRORS.net);
        }
      });
    };
    room.ind = (k, isRetry) => {
      closeEverything();
      const g = attempt;
      room.vaert = false;
      room.kode = k;
      if (!isRetry) {
        retries = 0;
      }
      setState('venter', isRetry ? 'Forbindelsen røg. Prøver igen …' : 'Leder efter rummet …');
      let isInside = false;
      // Prøver igen op til 10 gange, før den giver op.
      const connectionFailed = (b) => {
        if (g !== attempt) {
          return;
        }
        if ((isInside || isRetry) && retries < 10) {
          retries++;
          closeEverything();
          const h = attempt;
          room.kode = k;
          setState('venter', 'Forbindelsen røg. Prøver igen …');
          setTimeout(
            () => {
              if (h === attempt) {
                room.ind(k, true);
              }
            },
            Math.min(1000 * retries, 4000),
          );
        } else {
          const v = isInside || isRetry;
          room.forlad(v ? ERRORS.lukket : b);
          if (v) {
            callListener('lukket');
          }
        }
      };
      setTimeout(() => {
        if (!isInside) {
          connectionFailed(ERRORS.nej);
        }
      }, 15000);
      const p = (peer = new Peer(PEER_OPTIONS));
      p.on('open', () => {
        if (g !== attempt || hostConnection) {
          return;
        }
        const c = (hostConnection = p.connect(prefix + k, { reliable: true, serialization: 'json' }));
        c.on('open', () => sendRaw(c, { t: 'hej', id: room.id, navn: room.navn }));
        receive(c, (m) => {
          if (g !== attempt) {
            return;
          }
          if (m.t === 'velkommen') {
            isInside = true;
            isRetry = false;
            retries = 0;
            room.vaertId = String(m.id);
            room.folk = new Map([
              [room.vaertId, cleanName(m.navn)],
              ...(Array.isArray(m.s) ? m.s : []).slice(0, 8).map((q) => [String(q[0]), cleanName(q[1])]),
            ]);
            setState('klar');
            callListener('inde');
          } else if (m.t === 'fuld') {
            room.forlad(ERRORS.fuld);
          } else if (m.t === 'farvel') {
            room.forlad('Rummet er lukket.');
            callListener('lukket');
          } else if (m.t === 'ind') {
            room.folk.set(String(m.id), cleanName(m.navn));
            callListener('ind', m.id, cleanName(m.navn));
            callListener('skift');
          } else if (m.t === 'ud') {
            const n = room.folk.get(m.id);
            room.folk.delete(m.id);
            callListener('ud', m.id, n);
            callListener('skift');
          } else if (m.t === 'm') {
            callListener('besked', String(m.f), m.d);
          }
        });
        c.on('close', () => connectionFailed(ERRORS.lukket));
        c.on('error', () => connectionFailed(ERRORS.nej));
      });
      p.on('error', (e) => {
        if (g !== attempt || isInside) {
          return;
        }
        connectionFailed(
          e.type === 'peer-unavailable'
            ? ERRORS.ikke
            : e.type === 'webrtc' || e.type === 'browser-incompatible'
              ? ERRORS.nej
              : ERRORS.net,
        );
      });
    };
    setInterval(() => {
      if (room.st !== 'klar') {
        return;
      }
      const n = Date.now();
      if (room.vaert) {
        broadcast({ t: 'liv' });
        for (const c of [...guestConnections.values()]) {
          if (n - (lastHeardFrom.get(c) || n) > 25000) {
            try {
              c.close();
            } catch {}
            c.slut?.();
          }
        }
      } else {
        sendRaw(hostConnection, { t: 'liv' });
        if (hostConnection && n - (lastHeardFrom.get(hostConnection) || n) > 25000) {
          try {
            hostConnection.close();
          } catch {}
        }
      }
    }, 4000);
    addEventListener('pagehide', () => {
      try {
        peer?.destroy();
      } catch {}
    });
    addEventListener('pageshow', (e) => {
      if (e.persisted && room.kode) {
        room.vaert ? room.lav(room.kode) : room.ind(room.kode, true);
      }
    });
    return room;
  };
  // Fælles felter: navn, lav et rum, skriv en kode, og hvem der er med
  window.rumFelt = function (el, room) {
    const makeElement = (t, c, x) => {
      const e = document.createElement(t);
      if (c) {
        e.className = c;
      }
      if (x) {
        e.textContent = x;
      }
      return e;
    };
    el.textContent = '';
    el.className = 'rumf';
    const a = makeElement('div');
    const b = makeElement('div');
    const v = makeElement('p', 'rumv');
    const l0 = makeElement('label', '', 'Dit navn');
    const nameInput = makeElement('input');
    nameInput.maxLength = 14;
    nameInput.id = 'rumnavn';
    nameInput.autocomplete = 'off';
    nameInput.value = room.navn === 'Spiller' ? '' : room.navn;
    nameInput.oninput = () => room.saetNavn(nameInput.value);
    l0.append(nameInput);
    const createButton = makeElement('button', 'go', 'Lav et rum');
    const f = makeElement('form');
    const l1 = makeElement('label', '', 'Eller skriv koden fra den anden skærm');
    const r = makeElement('div', 'rumr');
    const k = makeElement('input');
    const g = makeElement('button', '', 'Gå ind');
    createButton.type = 'button';
    createButton.id = 'rumny';
    g.id = 'rumind';
    k.id = 'rumkode';
    k.maxLength = CODE_LENGTH;
    k.autocomplete = 'off';
    k.autocapitalize = 'characters';
    k.spellcheck = false;
    k.setAttribute('aria-label', 'Rumkode');
    k.oninput = () => {
      k.value = k.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    };
    r.append(k, g);
    f.append(l1, r);
    createButton.onclick = () => room.lav();
    f.onsubmit = (e) => {
      e.preventDefault();
      k.blur();
      if (k.value.length !== CODE_LENGTH) {
        room.tekst = 'Koden skal være på ' + CODE_LENGTH + ' tegn.';
        return redraw();
      }
      room.ind(k.value);
    };
    a.append(l0, createButton, f);
    const codeLabel = makeElement('span', '', 'Rummets kode');
    const codeText = makeElement('strong', 'rumk');
    const peopleText = makeElement('p', 'rumn');
    const leaveButton = makeElement('button', '', 'Forlad rummet');
    leaveButton.type = 'button';
    leaveButton.id = 'rumud';
    leaveButton.onclick = () => {
      if (room.paa.gaa) {
        room.paa.gaa();
      } else {
        room.forlad();
      }
    };
    b.append(codeLabel, codeText, peopleText, leaveButton);
    el.append(a, b, v);
    for (const i of [nameInput, k]) {
      for (const t of ['keydown', 'keyup']) {
        i.addEventListener(t, (e) => e.stopPropagation());
      }
    }
    // Viser enten "Lav et rum" eller rummets kode.
    function redraw() {
      const u = room.st === 'ingen';
      a.hidden = !u;
      b.hidden = u;
      codeText.textContent = room.kode;
      const n = [...room.folk.values()];
      peopleText.textContent =
        room.st === 'klar'
          ? n.length
            ? 'Med i rummet: ' + [room.navn + ' (dig)', ...n].join(', ')
            : 'Giv koden til den anden. Venter …'
          : '';
      v.textContent = room.tekst;
      v.hidden = !room.tekst;
    }
    redraw();
    return redraw;
  };
})();
