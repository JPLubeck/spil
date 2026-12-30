/*
  Multiplayer på hver sin skærm. Skærmene forbindes direkte med en rumkode gennem den gratis tjeneste PeerJS.
  Den, der laver rummet, sender videre til de andre.

  Beskederne mellem skærmene må ikke ændres, for ellers kan nye og gamle udgaver ikke tale sammen:
    hej = jeg vil ind, velkommen = du er inde, fuld = ingen plads, p = en skærms status, x = en skærm er væk
*/

(() => {
  const ID_PREFIX = 'sjoveobby-v1-';
  const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const CODE_LENGTH = 5;
  const MAX_SCREENS = 8;
  const PEER_OPTIONS = window.RUM_SERVER || {};
  const makeId = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
  // Koden har ingen tegn, der ligner hinanden, fx O og 0.
  const makeCode = () =>
    Array.from(
      crypto.getRandomValues(new Uint32Array(CODE_LENGTH)),
      (n) => CODE_LETTERS[n % CODE_LETTERS.length],
    ).join('');
  const myId = makeId();
  const otherScreens = new Map();
  const peerListeners = new Set();
  const connectionListeners = new Set();
  // Det, denne skærm fortæller de andre.
  let myStatus = Object.freeze({});
  let allScreens = [];
  let peer = null;
  let isHost = false;
  let roomCode = '';
  let guestConnections = new Map();
  let hostConnection = null;
  let state = 'ingen';
  let message = '';
  let attempt = 0;
  let retries = 0;
  let updateQueued = 0;
  let sendTimer = 0;
  const makeScreen = (id, pr, me) =>
    Object.freeze({
      peer: id,
      by: null,
      isMe: me,
      sameTab: me,
      kind: 'viewer',
      guest: false,
      presence: pr,
      updatedAt: Date.now(),
    });
  let myScreen = makeScreen(myId, myStatus, true);

  function rebuildList() {
    allScreens = Object.freeze([myScreen, ...[...otherScreens.values()].map((a) => a.p)]);
  }
  rebuildList();
  // Giver spillet besked, når listen over skærme er ændret.
  function notifyListeners() {
    rebuildList();
    if (updateQueued) {
      return;
    }
    updateQueued = 1;
    queueMicrotask(() => {
      updateQueued = 0;
      const c = { peers: allScreens, joined: [], left: [], updated: [] };
      for (const f of [...peerListeners]) {
        try {
          f(c);
        } catch (e) {
          console.error(e);
        }
      }
      drawLobby();
    });
  }
  // Tilstanden er "ingen", "venter" eller "klar".
  function setState(t, b = '') {
    const f = state === 'klar';
    state = t;
    message = b;
    if (f !== (t === 'klar')) {
      for (const h of [...connectionListeners]) {
        try {
          h(t === 'klar');
        } catch {}
      }
    }
    drawLobby();
  }
  // Sender ikke mere, hvis forbindelsen allerede halter bagud.
  const canSend = (c) => c && c.open && (c.dataChannel?.bufferedAmount || 0) < 65536;
  const sendTo = (c, m) => {
    if (canSend(c)) {
      try {
        c.send(m);
      } catch {}
    }
  };
  // Sender til alle andre. Gæster sender kun til værten, som sender videre.
  function broadcast(m, uden) {
    if (isHost) {
      for (const c of guestConnections.values()) {
        if (c !== uden) {
          sendTo(c, m);
        }
      }
    } else if (hostConnection) {
      sendTo(hostConnection, m);
    }
  }

  function sendMyStatus() {
    sendTimer = 0;
    broadcast({ t: 'p', id: myId, s: myStatus });
  }
  // Gemmer en anden skærms status, hvis den er i orden.
  function saveScreen(id, s) {
    if (
      typeof id !== 'string' ||
      id === myId ||
      !s ||
      typeof s !== 'object' ||
      Array.isArray(s) ||
      JSON.stringify(s).length > 8192
    ) {
      return false;
    }
    otherScreens.set(id, { p: makeScreen(id, Object.freeze(s), false), t: Date.now() });
    notifyListeners();
    return true;
  }

  function removeScreen(id) {
    if (otherScreens.delete(id)) {
      notifyListeners();
      if (isHost) {
        broadcast({ t: 'x', id });
      }
    }
  }
  // Lukker alle forbindelser.
  function closeEverything() {
    attempt++;
    for (const c of guestConnections.values()) {
      try {
        c.close();
      } catch {}
    }
    guestConnections.clear();
    hostConnection = null;
    const p = peer;
    peer = null;
    isHost = false;
    otherScreens.clear();
    try {
      p?.destroy();
    } catch {}
    notifyListeners();
  }

  function leaveRoom(b = '') {
    closeEverything();
    roomCode = '';
    retries = 0;
    setState('ingen', b);
  }
  const ERRORS = {
    net: 'Der er ingen forbindelse til nettet lige nu. Prøv igen om lidt.',
    ikke: 'Der er ikke noget rum med den kode. Tjek koden, og at den anden skærm stadig er åben.',
    nej: 'Skærmene kunne ikke finde hinanden. Prøv med alle skærme på samme wifi.',
    fuld: 'Rummet er fyldt.',
    lukket: 'Rummet er lukket. Lav et nyt.',
  };
  // Denne skærm bliver vært.
  function createRoom(gammel) {
    closeEverything();
    const g = attempt;
    isHost = true;
    roomCode = gammel || makeCode();
    setState('venter', 'Laver rummet …');
    const p = (peer = new Peer(ID_PREFIX + roomCode, PEER_OPTIONS));
    p.on('open', () => {
      if (g === attempt) {
        retries = 0;
        setState('klar');
      }
    });
    p.on('connection', (c) => {
      let id = null;
      c.on('open', () => {
        if (g !== attempt) {
          return c.close();
        }
        if (guestConnections.size >= MAX_SCREENS - 1) {
          sendTo(c, { t: 'fuld' });
          setTimeout(() => c.close(), 500);
        }
      });
      c.on('data', (m) => {
        if (g !== attempt || !m || typeof m !== 'object') {
          return;
        }
        if (
          m.t === 'hej' &&
          !id &&
          typeof m.id === 'string' &&
          /^[0-9a-f]{16}$/.test(m.id) &&
          m.id !== myId
        ) {
          if (guestConnections.size >= MAX_SCREENS - 1 && !guestConnections.has(m.id)) {
            return;
          }
          const gl = guestConnections.get(m.id);
          id = m.id;
          guestConnections.set(id, c);
          if (gl && gl !== c) {
            gl.close();
          }
          sendTo(c, { t: 'velkommen' });
          sendTo(c, { t: 'p', id: myId, s: myStatus });
          for (const [k, a] of otherScreens) {
            if (k !== id) {
              sendTo(c, { t: 'p', id: k, s: a.p.presence });
            }
          }
          return;
        }
        if (m.t === 'p' && id && guestConnections.get(id) === c && saveScreen(id, m.s)) {
          broadcast({ t: 'p', id, s: m.s }, c);
        }
      });
      const slut = () => {
        if (g === attempt && id && guestConnections.get(id) === c) {
          guestConnections.delete(id);
          removeScreen(id);
        }
      };
      c.on('close', slut);
      c.on('error', slut);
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
      if (e.type === 'unavailable-id' && retries++ < 4) {
        return createRoom();
      }
      if (state !== 'klar') {
        leaveRoom(ERRORS.net);
      }
    });
  }
  // Denne skærm går ind i et rum. Ryger forbindelsen, prøver den igen op til 6 gange.
  function joinRoom(k, igen) {
    closeEverything();
    const g = attempt;
    roomCode = k;
    if (!igen) {
      retries = 0;
    }
    setState('venter', igen ? 'Forbindelsen røg. Prøver igen …' : 'Leder efter rummet …');
    let inde = false;
    const op = (b) => {
      if (g !== attempt) {
        return;
      }
      if ((inde || igen) && retries < 6) {
        retries++;
        closeEverything();
        const h = attempt;
        roomCode = k;
        setState('venter', 'Forbindelsen røg. Prøver igen …');
        setTimeout(
          () => {
            if (h === attempt) {
              joinRoom(k, true);
            }
          },
          Math.min(1000 * retries, 4000),
        );
      } else {
        leaveRoom(inde || igen ? ERRORS.lukket : b);
      }
    };
    setTimeout(() => {
      if (!inde) {
        op(ERRORS.nej);
      }
    }, 15000);
    const p = (peer = new Peer(PEER_OPTIONS));
    p.on('open', () => {
      if (g !== attempt || hostConnection) {
        return;
      }
      const c = (hostConnection = p.connect(ID_PREFIX + k, { reliable: true, serialization: 'json' }));
      c.on('open', () => sendTo(c, { t: 'hej', id: myId }));
      c.on('data', (m) => {
        if (g !== attempt || !m || typeof m !== 'object') {
          return;
        }
        if (m.t === 'velkommen') {
          inde = true;
          retries = 0;
          igen = false;
          setState('klar');
          sendMyStatus();
        } else if (m.t === 'fuld') {
          leaveRoom(ERRORS.fuld);
        } else if (m.t === 'p') {
          saveScreen(m.id, m.s);
        } else if (m.t === 'x') {
          removeScreen(m.id);
        }
      });
      c.on('close', () => op(ERRORS.lukket));
      c.on('error', () => op(ERRORS.nej));
    });
    p.on('error', (e) => {
      if (g !== attempt || inde) {
        return;
      }
      op(
        e.type === 'peer-unavailable'
          ? ERRORS.ikke
          : e.type === 'webrtc' || e.type === 'browser-incompatible'
            ? ERRORS.nej
            : ERRORS.net,
      );
    });
  }

  /* livstegn: en skærm, der er væk i 20 sekunder, fjernes */
  setInterval(() => {
    if (state !== 'klar') {
      return;
    }
    sendMyStatus();
    const n = Date.now();
    for (const [k, a] of [...otherScreens]) {
      if (n - a.t > 20000) {
        const c = guestConnections.get(k);
        guestConnections.delete(k);
        try {
          c?.close();
        } catch {}
        removeScreen(k);
      }
    }
  }, 3000);
  addEventListener('pagehide', () => {
    if (peer) {
      try {
        peer.destroy();
      } catch {}
    }
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted && roomCode) {
      isHost ? createRoom(roomCode) : joinRoom(roomCode, true);
    }
  });
  // Det, resten af spillet bruger rummet gennem.
  const room = {
    presence(p) {
      const o = { ...myStatus };
      for (const k in p) {
        if (p[k] === null) {
          delete o[k];
        } else {
          o[k] = p[k];
        }
      }
      const s = JSON.stringify(o);
      if (s.length > 8192) {
        return Promise.reject(new Error('for stor'));
      }
      if (s !== JSON.stringify(myStatus)) {
        myStatus = Object.freeze(JSON.parse(s));
        myScreen = makeScreen(myId, myStatus, true);
        notifyListeners();
        if (!sendTimer) {
          sendTimer = setTimeout(sendMyStatus, 40);
        }
      }
      return Promise.resolve();
    },
    peers: () => allScreens,
    onPeers(f) {
      peerListeners.add(f);
      queueMicrotask(
        () => peerListeners.has(f) && f({ peers: allScreens, joined: allScreens, left: [], updated: [] }),
      );
      return () => peerListeners.delete(f);
    },
    connected: () => state === 'klar',
    onConnection(f) {
      connectionListeners.add(f);
      queueMicrotask(() => connectionListeners.has(f) && f(state === 'klar'));
      return () => connectionListeners.delete(f);
    },
    emit: () => Promise.resolve(),
    on: () => () => {},
  };
  window.claude = {
    use: (n) => Promise.resolve(n === 'room' && window.Peer && window.RTCPeerConnection ? room : null),
  };
  let lobby = null;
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
  // Laver felterne i lobbyen.
  function buildLobby() {
    const r = document.getElementById('rum');
    if (!r || lobby) {
      return;
    }
    lobby = { r, a: makeElement('div'), b: makeElement('div'), v: makeElement('p', 'rumv') };
    const ny = makeElement('button', 'go alt', 'Lav et rum');
    const el2 = makeElement('div', 'lab', 'Eller skriv koden fra den anden skærm');
    const f = makeElement('form', 'rumf');
    const i = makeElement('input');
    const g = makeElement('button', 'hat', 'Gå ind');
    i.id = 'rumkode';
    i.maxLength = CODE_LENGTH;
    i.autocomplete = 'off';
    i.autocapitalize = 'characters';
    i.spellcheck = false;
    i.placeholder = 'Kode';
    i.setAttribute('aria-label', 'Rumkode');
    g.type = 'submit';
    ny.type = 'button';
    ny.id = 'rumny';
    g.id = 'rumind';
    f.append(i, g);
    i.oninput = () => {
      i.value = i.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    };
    for (const h of ['keydown', 'keyup']) {
      i.addEventListener(h, (e) => e.stopPropagation());
    }
    ny.onclick = () => createRoom();
    f.onsubmit = (e) => {
      e.preventDefault();
      i.blur();
      if (i.value.length !== CODE_LENGTH) {
        message = 'Koden skal være på ' + CODE_LENGTH + ' tegn.';
        drawLobby();
        return;
      }
      joinRoom(i.value);
    };
    lobby.a.append(ny, el2, f);
    const l = makeElement('div', 'lab', 'Rummets kode');
    const k = makeElement('div', 'rumk');
    const ud = makeElement('button', 'hat', 'Forlad rummet');
    ud.type = 'button';
    ud.id = 'rumud';
    ud.onclick = () => leaveRoom();
    lobby.k = k;
    lobby.b.append(l, k, ud);
    r.append(lobby.a, lobby.b, lobby.v);
    drawLobby();
  }
  // Viser enten "Lav et rum" eller rummets kode.
  function drawLobby() {
    if (!lobby) {
      return;
    }
    const ude = state === 'ingen';
    lobby.a.hidden = !ude;
    lobby.b.hidden = ude;
    lobby.k.textContent = roomCode;
    lobby.v.textContent = message;
    lobby.v.hidden = !message;
  }
  addEventListener('DOMContentLoaded', buildLobby);
  window.RUM = {
    get kode() {
      return roomCode;
    },
    get tilstand() {
      return state;
    },
    get antal() {
      return otherScreens.size;
    },
  };
})();
