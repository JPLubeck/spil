/*
  Gemmer spil på nettet, så man kan spille videre på en anden enhed. Lageret er en database hos Google (Firebase).
  Filen er den samme i alle de spil, der bruger den, ligesom rum.js.

  Man skriver to ting én gang på hver enhed: familiens kode og et spillernavn. Tilsammen er de nøglen til ens egne spil.
  Familiens kode er hemmelig. Den står kun i databasens regler og på familiens enheder. Skriv den ALDRIG i en fil her.

  Hvert gemt spil ligger i gem/<nøglen>/<spillet>/<pladsen> med tre felter:
  s: hvornår det er gemt (under nul, når spillet er slettet), d: selve spillet som tekst,
  h: de tidligere udgaver, det bygger på, så man kan se, om to enheder har spillet hver for sig.
*/

// Projektets navn hos Firebase. Det er ikke hemmeligt.
const ONLINE_PROJECT = 'vores-spil-dcb41';

// Laver forbindelsen til lageret for ét spil.
const lavOnline = (gameFolder) => {
  const ROOT = `projects/${ONLINE_PROJECT}/databases/(default)/documents`;
  const SERVER = 'https://firestore.googleapis.com/v1/';
  // Browserens navn for koden. Alle spillene deler den, så den kun skal skrives én gang.
  const STORAGE_KEY = 'spil-online';
  const SHORTEST_CODE = 6;
  let login = null;

  // Store bogstaver, mellemrum og streger er lige meget, når man skriver.
  const cleanCode = (t) =>
    String(t)
      .toLowerCase()
      .replace(/æ/g, 'ae')
      .replace(/ø/g, 'oe')
      .replace(/å/g, 'aa')
      .replace(/[^a-z0-9]/g, '');
  const cleanName = (t) => cleanCode(t).slice(0, 16);

  try {
    const o = JSON.parse(localStorage.getItem(STORAGE_KEY));
    login = o?.f && o?.n ? o : null;
  } catch {}

  const online = {
    // Kort tekst om, hvordan det går: '' (godt), 'net' (ingen forbindelse), 'kode' (forkert kode) eller 'fuld'.
    fejl: '',
    // En ekstra besked fra spillet, som skal vises sammen med teksten.
    besked: '',
    // Hvornår der sidst er gemt eller hentet uden fejl.
    sidst: 0,
    get til() {
      return !!login;
    },
    get navn() {
      return login?.n || '';
    },
    get noegle() {
      return login ? login.f + '-' + login.n : '';
    },
  };

  const folder = (key = online.noegle) => `${ROOT}/gem/${key}/${gameFolder}`;

  // Sender en besked til lageret. Kaster en fejl med navnet på problemet, hvis det ikke går.
  const ask = async (url, options) => {
    let answer;
    try {
      answer = await fetch(SERVER + url, options);
    } catch {
      online.fejl = 'net';
      throw new Error('net');
    }
    if (answer.ok) {
      online.fejl = '';
      online.sidst = Date.now();
      return answer.json();
    }
    const status = (await answer.json().catch(() => null))?.error?.status || '';
    if (/FAILED_PRECONDITION|ALREADY_EXISTS|NOT_FOUND|ABORTED/.test(status)) {
      throw new Error('konflikt');
    }
    online.fejl = answer.status === 403 ? 'kode' : answer.status === 429 ? 'fuld' : 'net';
    throw new Error(online.fejl);
  };

  // Henter de nævnte pladser. Uden indhold hentes kun tidspunkterne, så der ikke bruges unødig data.
  online.hent = async (slots, withContent, key) => {
    const result = new Map();
    if (!slots.length) {
      return result;
    }
    const list = await ask(ROOT + ':batchGet', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: JSON.stringify({
        documents: slots.map((s) => folder(key) + '/' + s),
        ...(withContent ? {} : { mask: { fieldPaths: ['s', 'h'] } }),
      }),
    });
    for (const { found } of list) {
      if (found) {
        const f = found.fields || {};
        result.set(found.name.split('/').pop(), {
          s: +f.s?.integerValue || 0,
          h: f.h?.stringValue || '',
          d: f.d?.stringValue || '',
          u: found.updateTime,
        });
      }
    }
    return result;
  };

  // Gemmer en plads, men kun hvis ingen anden enhed har gemt siden udgaven "known". Giver den nye udgaves navn.
  online.skriv = async (slot, save, known) => {
    const body = JSON.stringify({
      fields: { s: { integerValue: String(save.s) }, d: { stringValue: save.d }, h: { stringValue: save.h } },
    });
    const only = known ? 'updateTime=' + encodeURIComponent(known) : 'exists=false';
    const answer = await ask(`${folder()}/${slot}?currentDocument.${only}`, {
      method: 'PATCH',
      headers: { 'content-type': 'text/plain' },
      body,
      // Små spil når at blive sendt, selv om siden lukkes imens.
      keepalive: body.length < 5e4,
    });
    return answer.updateTime;
  };

  // Prøver koden og slår online-gem til på denne enhed, hvis den virker.
  online.tilslut = async (code, name) => {
    const o = { f: cleanCode(code), n: cleanName(name) };
    if (o.f.length < SHORTEST_CODE) {
      return 'Skriv begge ord i familiens kode.';
    }
    if (o.n.length < 2) {
      return 'Spillernavnet skal være på mindst 2 bogstaver eller tal.';
    }
    try {
      await online.hent(['proeve'], false, o.f + '-' + o.n);
    } catch (e) {
      return e.message === 'kode'
        ? 'Koden virker ikke. Se efter, om den er skrevet rigtigt.'
        : 'Der er ikke forbindelse lige nu. Prøv igen om lidt.';
    }
    login = o;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
    } catch {}
    return '';
  };

  // Slår online-gem fra på denne enhed. Spillene bliver liggende begge steder.
  online.afbryd = () => {
    login = null;
    online.fejl = '';
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  };

  // En kort tekst til spilleren om, hvordan det går.
  online.tekst = () => {
    if (!login) {
      return 'Lige nu gemmes det kun på denne enhed.';
    }
    if (online.fejl) {
      return {
        net: 'Der er ikke forbindelse til nettet lige nu. Spillet gemmes her og sendes, når der er net igen.',
        kode: 'Familiens kode virker ikke længere. Spillet gemmes kun på denne enhed.',
        fuld: 'Lageret på nettet er brugt op for i dag. Spillet gemmes her og sendes senere.',
      }[online.fejl];
    }
    return `Det gemmes også online under navnet ${login.n}, så du kan fortsætte på en anden enhed. ${online.besked}`;
  };

  // Vinduet, hvor online-gem slås til og fra. "synk" henter og sender spillene og giver en tekst om, hvad der skete.
  online.vindue = (synk) => {
    const make = (tag, text, css) => {
      const e = document.createElement(tag);
      if (text) {
        e.textContent = text;
      }
      e.style.cssText = css || '';
      return e;
    };
    const BUTTON =
      'min-height:48px;padding:0 16px;border:0;border-radius:12px;background:#eef3f2;color:#1c2b2a;font:inherit;font-weight:700;cursor:pointer';
    const back = make(
      'div',
      '',
      'position:fixed;inset:0;z-index:99998;display:grid;place-items:center;padding:12px;background:#1c2b2a8c',
    );
    back.id = 'online';
    const box = make(
      'form',
      '',
      'display:grid;gap:12px;width:min(440px,100%);max-height:100%;overflow-y:auto;touch-action:pan-y;box-sizing:border-box;' +
        'margin:0;padding:18px;border-radius:22px;background:#fff;color:#1c2b2a;font-size:16px;line-height:1.35;text-align:left',
    );
    const message = make('p', '', 'margin:0;font-weight:600');
    message.id = 'onlineT';
    message.setAttribute('role', 'status');
    const button = (text, id, action, main) => {
      const b = make('button', text, BUTTON + (main ? ';background:#c8242f;color:#fff' : ''));
      b.type = main ? 'submit' : 'button';
      b.id = id;
      if (action) {
        b.onclick = action;
      }
      return b;
    };
    const field = (text, id, hint) => {
      const l = make('label', text, 'display:grid;gap:4px;font-weight:600');
      const i = make(
        'input',
        '',
        'min-height:48px;box-sizing:border-box;width:100%;padding:6px 12px;border:2px solid #cfd9d7;border-radius:12px;' +
          'background:#fff;color:inherit;font:inherit;font-size:18px;user-select:text;-webkit-user-select:text',
      );
      i.id = id;
      i.autocomplete = 'off';
      i.autocapitalize = 'none';
      i.spellcheck = false;
      l.append(i, make('span', hint, 'font-weight:400;font-size:14px'));
      return [l, i];
    };
    const close = () => {
      back.remove();
      online.lukket?.();
    };
    const draw = () => {
      box.replaceChildren(make('h2', 'Gem online', 'margin:0;font-size:28px;line-height:1.1'));
      if (login) {
        message.textContent = online.tekst();
        const stop = button('Slå fra på denne enhed', 'onlineFra', () => {
          if (!stop.dataset.s) {
            stop.dataset.s = 1;
            stop.textContent = 'Tryk igen for at slå fra';
            return;
          }
          online.afbryd();
          message.textContent = '';
          draw();
        });
        box.append(message, button('Luk', 'onlineLuk', close, true), stop);
        box.onsubmit = (e) => {
          e.preventDefault();
        };
        return;
      }
      const [l1, code] = field('Familiens kode', 'onlineK', 'To ord. Spørg en voksen. Koden skal kun skrives én gang.');
      const [l2, name] = field(
        'Dit spillernavn',
        'onlineN',
        'Find på et kælenavn, ikke dit rigtige navn. Brug det samme på alle dine enheder. Søskende skal have hvert sit.',
      );
      const go = button('Slå til', 'onlineTil', null, true);
      box.append(
        make('p', 'Så kan du spille videre på en anden telefon, tablet eller computer.', 'margin:0'),
        l1,
        l2,
        message,
        go,
        button('Luk', 'onlineLuk', close),
      );
      box.onsubmit = async (e) => {
        e.preventDefault();
        go.disabled = true;
        message.textContent = 'Prøver koden …';
        const problem = await online.tilslut(code.value, name.value);
        if (problem) {
          go.disabled = false;
          message.textContent = problem;
          return;
        }
        message.textContent = 'Henter dine spil …';
        const done = await synk();
        draw();
        message.textContent = done + ' ' + online.tekst();
      };
    };
    // Spillets egne taster skal ikke reagere, mens man skriver.
    for (const t of ['keydown', 'keyup', 'pointerdown', 'touchstart', 'wheel']) {
      back.addEventListener(t, (e) => e.stopPropagation());
    }
    draw();
    back.append(box);
    document.body.append(back);
  };

  return online;
};
