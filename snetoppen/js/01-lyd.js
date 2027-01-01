/*
  Al lyd og musik. Browseren laver selv tonerne, så der er ingen lydfiler.
  Et nummer: n = navn, m = stemning, bpm = fart, k = toneart, sk = skala, st = stilart, ld = instrumenter, f = rækkefølgen af delene A og B, g = ottendedele pr. takt.
  En del har først akkorderne og så melodien: tal er trin i skalaen, ' er op, , er ned, - holder tonen, og . er pause.
  Musikken lægges klar lidt i forvejen, én takt ad gangen.
*/

// Lyd og musik: alt spilles med toner lavet i browseren, ingen lydfiler
// Al lyd og musik i spillet. Resten af spillet bruger kun det, der står efter return nederst.
const Lyd = (() => {
  // Browserens lydmaskine. Den starter først, når man rører skærmen eller en tast.
  let audioContext = null;
  // Styrken på al musik.
  let musicVolume;
  // Her samles alle instrumenter.
  let musicBus;
  // Her samles alle lydeffekter og deres styrke.
  let effectsBus;
  // Lyde, der kører hele tiden: vind og liftens brummen.
  let backgroundSounds = {};
  // Rumklang på musikken.
  let reverb;
  // Tre sekunders sus, som bruges til vind, trommer og ski.
  let noiseBuffer;
  // Gemte valg: m = musik, e = effekter, on = tændte lyde, ej = fravalgte numre.
  let soundSettings = { m: 55, e: 70 };
  // Stemningen: dag, aften, fest, jul eller påske.
  let mood = 'dag';
  // Hvornår den næste takt skal spilles.
  let nextBarTime = 0;
  // Bliver ikke brugt.
  let bar = 0;
  // Uret, der holder musikken i gang.
  let timer = 0;
  // Startal for de tilfældige melodier.
  let seed = 1;
  // Den lille melodi, der er fundet på lige nu.
  let motif = [];
  try {
    Object.assign(soundSettings, JSON.parse(localStorage.getItem('snetoppen-lyd') || '{}'));
  } catch {}
  soundSettings.on = {
    snak: 0,
    fugle: 1,
    lift: 1,
    ski: 1,
    vind: 1,
    heli: 1,
    klokke: 1,
    knap: 1,
    lavine: 1,
    ...soundSettings.on,
  };
  // Er denne slags lyd slået til?.
  const isSoundOn = (k) => !!soundSettings.on[k];
  // Hvilken kontakt i indstillingerne der styrer hver effekt.
  const EFFECT_SWITCHES = {
    byg: 'knap',
    køb: 'knap',
    riv: 'knap',
    alarm: 'heli',
    klokke: 'klokke',
    sus: 'ski',
    pust: 'ski',
    stav: 'ski',
    lavine: 'lavine',
  };
  // Gør et tonenummer til svingninger pr. sekund.
  const midiToHertz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // Tilfældigt tal mellem 0 og 1 til de melodier, spillet selv finder på.
  const seededRandom = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  // Holder et tal mellem en mindste og en største værdi.
  const clampNumber = (v, a, b) => (v < a ? a : v > b ? b : v);
  // Starter lyden og bygger rumklang, vind og liftbrummen.
  function startAudio() {
    if (audioContext) {
      if (audioContext.state !== 'running') {
        audioContext.resume?.().catch(() => {});
      } else {
        wakeStuckAudio();
      }
      return;
    }
    playWhenSilent();
    try {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return;
    }
    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 5;
    compressor.connect(audioContext.destination);
    musicVolume = audioContext.createGain();
    musicBus = audioContext.createGain();
    effectsBus = audioContext.createGain();
    musicBus.connect(musicVolume);
    musicVolume.connect(compressor);
    effectsBus.connect(compressor);
    const L = audioContext.sampleRate * 2;
    const reverbNoise = audioContext.createBuffer(2, L, audioContext.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = reverbNoise.getChannelData(c);
      for (let i = 0; i < L; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2);
      }
    }
    reverb = audioContext.createConvolver();
    reverb.buffer = reverbNoise;
    const reverbGain = audioContext.createGain();
    reverbGain.gain.value = 0.22;
    reverb.connect(reverbGain);
    reverbGain.connect(musicBus);
    noiseBuffer = audioContext.createBuffer(1, audioContext.sampleRate * 3, audioContext.sampleRate);
    {
      const d = noiseBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = Math.random() * 2 - 1;
      }
    }
    {
      const s = audioContext.createBufferSource();
      const b = audioContext.createBiquadFilter();
      const secondFilter = audioContext.createBiquadFilter();
      const g = audioContext.createGain();
      s.buffer = noiseBuffer;
      s.loop = true;
      b.type = secondFilter.type = 'bandpass';
      b.frequency.value = secondFilter.frequency.value = 380;
      b.Q.value = 9;
      secondFilter.Q.value = 5;
      g.gain.value = 0;
      s.connect(b);
      b.connect(secondFilter);
      secondFilter.connect(g);
      g.connect(effectsBus);
      s.start();
      backgroundSounds.wind = { g, b, b2: secondFilter };
    }
    {
      const g = audioContext.createGain();
      g.gain.value = 0;
      for (const f of [98, 147.3]) {
        const o = audioContext.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        o.connect(g);
        o.start();
      }
      g.connect(effectsBus);
      backgroundSounds.lift = { g };
    }
    changeSetting();
    nextBarTime = audioContext.currentTime + 0.3;
    timer = setInterval(scheduleMusic, 120);
  }
  // Gemmer et lydvalg og retter lydstyrken.
  function changeSetting(k, v) {
    if (k) {
      soundSettings[k] = v;
      try {
        localStorage.setItem('snetoppen-lyd', JSON.stringify(soundSettings));
      } catch {}
    }
    if (!audioContext) {
      return;
    }
    playWhenSilent();
    const t = audioContext.currentTime;
    musicVolume.gain.setTargetAtTime(Math.pow(soundSettings.m / 100, 1.6) * 2.4, t, 0.08);
    effectsBus.gain.setTargetAtTime(Math.pow(soundSettings.e / 100, 1.6) * 1.4, t, 0.08);
  }
  // Instrumenter
  // Spiller én ren tone, der dør ud.
  function playTone(t, f, d, g, type = 'sine', a = 0.005, to = musicBus, withReverb = true) {
    const o = audioContext.createOscillator();
    const e = audioContext.createGain();
    o.type = type;
    o.frequency.value = f;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + a);
    e.gain.exponentialRampToValueAtTime(0.0004, t + d);
    o.connect(e);
    e.connect(to);
    if (withReverb && to === musicBus) {
      e.connect(reverb);
    }
    o.start(t);
    o.stop(t + d + 0.05);
    return o;
  }
  // En kort, knipset tone.
  const pluck = (t, m, g) => {
    playTone(t, midiToHertz(m), 1.3, g, 'triangle');
    playTone(t, midiToHertz(m + 12), 0.6, g * 0.35);
  };
  // En klokketone.
  const bell = (t, m, g, to) => {
    playTone(t, midiToHertz(m), 1.9, g, 'sine', 0.003, to);
    playTone(t, midiToHertz(m) * 2.76, 0.7, g * 0.35, 'sine', 0.003, to);
    playTone(t, midiToHertz(m) * 5.4, 0.25, g * 0.15, 'sine', 0.002, to);
  };
  // En dyb bastone.
  const bass = (t, m, d, g) => {
    playTone(t, midiToHertz(m), d, g, 'triangle', 0.01, musicBus, false);
    playTone(t, midiToHertz(m - 12), d, g * 0.6, 'sine', 0.01, musicBus, false);
  };
  // En harmonikatone.
  const reed = (t, m, d, g) => {
    const b = audioContext.createBiquadFilter();
    const e = audioContext.createGain();
    b.type = 'lowpass';
    b.frequency.value = 1500;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + 0.03);
    e.gain.setValueAtTime(g, t + d * 0.75);
    e.gain.linearRampToValueAtTime(0, t + d);
    for (const q of [-6, 6]) {
      const o = audioContext.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midiToHertz(m);
      o.detune.value = q;
      o.connect(b);
      o.start(t);
      o.stop(t + d + 0.05);
    }
    b.connect(e);
    e.connect(musicBus);
    e.connect(reverb);
  };
  // En blød, lang akkord i baggrunden.
  const pad = (t, notes, d, g) => {
    const b = audioContext.createBiquadFilter();
    const e = audioContext.createGain();
    b.type = 'lowpass';
    b.frequency.value = 750;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + d * 0.35);
    e.gain.linearRampToValueAtTime(0, t + d * 1.15);
    for (const m of notes) {
      for (const q of [-5, 5]) {
        const o = audioContext.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = midiToHertz(m);
        o.detune.value = q;
        o.connect(b);
        o.start(t);
        o.stop(t + d * 1.15 + 0.05);
      }
    }
    b.connect(e);
    e.connect(musicBus);
    e.connect(reverb);
  };
  // Et kort sus, fx til trommer og bækkener.
  function hiss(t, d, g, f, type = 'highpass', to = musicBus, q = 0.7, sweep) {
    const s = audioContext.createBufferSource();
    const b = audioContext.createBiquadFilter();
    const e = audioContext.createGain();
    s.buffer = noiseBuffer;
    b.type = type;
    b.frequency.setValueAtTime(f, t);
    if (sweep) {
      b.frequency.exponentialRampToValueAtTime(sweep, t + d);
    }
    b.Q.value = q;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + Math.min(0.01, d * 0.2));
    e.gain.exponentialRampToValueAtTime(0.0004, t + d);
    s.connect(b);
    b.connect(e);
    e.connect(to);
    s.start(t, Math.random() * 2);
    s.stop(t + d + 0.05);
  }
  // Musik
  // Akkorder og de tre toner i hver.
  const CHORDS = {
    C: [60, 64, 67],
    Am: [57, 60, 64],
    F: [53, 57, 60],
    G: [55, 59, 62],
    Em: [52, 55, 59],
    Dm: [50, 53, 57],
    D: [50, 54, 57],
  };
  // Toner, der altid lyder godt sammen, til tilfældige melodier.
  const PENTATONIC = [67, 69, 72, 74, 76, 79, 81, 84];
  // Finder på en ny lille melodi med pauser.
  function newMotif(n) {
    motif = [];
    let i = 3;
    for (let k = 0; k < n; k++) {
      i = clampNumber(i + Math.round((seededRandom() - 0.5) * 3.4), 0, 7);
      motif.push(seededRandom() < 0.22 ? null : PENTATONIC[i]);
    }
  }
  // Flytter en tone til den nærmeste, der passer til akkorden.
  const nearestChordNote = (m, c) => {
    if (m === null) {
      return null;
    }
    let b = m;
    let d = 9;
    for (const x of c) {
      for (const o of [0, 12, 24]) {
        if (Math.abs(x + o - m) < d) {
          d = Math.abs(x + o - m);
          b = x + o;
        }
      }
    }
    return b;
  };
  // Melodien til Jingle Bells: tone og længde.
  const JINGLE_BELLS = [
    [76, 1],
    [76, 1],
    [76, 2],
    [76, 1],
    [76, 1],
    [76, 2],
    [76, 1],
    [79, 1],
    [72, 1.5],
    [74, 0.5],
    [76, 4],
    [77, 1],
    [77, 1],
    [77, 1.5],
    [77, 0.5],
    [77, 1],
    [76, 1],
    [76, 1],
    [76, 0.5],
    [76, 0.5],
    [76, 1],
    [74, 1],
    [74, 1],
    [76, 1],
    [74, 2],
    [79, 2],
    [76, 1],
    [76, 1],
    [76, 2],
    [76, 1],
    [76, 1],
    [76, 2],
    [76, 1],
    [79, 1],
    [72, 1.5],
    [74, 0.5],
    [76, 4],
    [77, 1],
    [77, 1],
    [77, 1.5],
    [77, 0.5],
    [77, 1],
    [76, 1],
    [76, 1],
    [76, 0.5],
    [76, 0.5],
    [79, 1],
    [79, 1],
    [77, 1],
    [74, 1],
    [72, 4],
  ];
  // Første stykke af Glade jul.
  const nightPhrase1 = [
    [67, 1.5],
    [69, 0.5],
    [67, 1],
  ];
  // Lang tone i Glade jul.
  const nightPhrase2 = [[64, 3]];
  // Stykke af midten i Glade jul.
  const nightPhrase3 = [
    [69, 2],
    [69, 1],
  ];
  // Stykke af midten i Glade jul.
  const nightPhrase4 = [
    [72, 1.5],
    [71, 0.5],
    [69, 1],
  ];
  // Hele melodien til Glade jul: tone og længde.
  const SILENT_NIGHT = [
    nightPhrase1,
    nightPhrase2,
    nightPhrase1,
    nightPhrase2,
    [
      [74, 2],
      [74, 1],
    ],
    [[71, 3]],
    [
      [72, 2],
      [72, 1],
    ],
    [[67, 3]],
    nightPhrase3,
    nightPhrase4,
    nightPhrase1,
    nightPhrase2,
    nightPhrase3,
    nightPhrase4,
    nightPhrase1,
    nightPhrase2,
    [
      [74, 2],
      [74, 1],
    ],
    [
      [77, 1.5],
      [74, 0.5],
      [71, 1],
    ],
    [[72, 3]],
    [[76, 3]],
    [
      [72, 1],
      [67, 1],
      [64, 1],
    ],
    [
      [67, 1.5],
      [65, 0.5],
      [62, 1],
    ],
    [[60, 3]],
    [[null, 3]],
  ].flat();
  // De to julesange: n = melodi, q = fart, b = slag pr. takt, ch = akkorder.
  const CHRISTMAS_TUNES = [
    { n: JINGLE_BELLS, q: 0.33, b: 4, ch: 'C C C C F C D G C C C C F C G C'.split(' '), bells: true },
    { n: SILENT_NIGHT, q: 0.62, b: 3, ch: 'C C C C G G C C F F C C F F C C G G C C C G C C'.split(' ') },
  ];
  // Bliver ikke brugt.
  let tune = 0;
  // Bliver ikke brugt her. Inde i funktionen nedenfor er det takten i julesangen.
  let tuneBar = 0;
  // Spiller én takt af en julesang eller af musik, spillet selv finder på.
  function playGenerated(t, mood, n) {
    if (mood === 'jb' || mood === 'sn') {
      const christmasTune = CHRISTMAS_TUNES[mood === 'jb' ? 0 : 1];
      const q = christmasTune.q;
      const tuneBar = n % christmasTune.ch.length;
      const c = CHORDS[christmasTune.ch[tuneBar]];
      let p = 0;
      const barStart = tuneBar * christmasTune.b;
      for (const [m, d] of christmasTune.n) {
        if (p >= barStart && p < barStart + christmasTune.b && m) {
          bell(t + (p - barStart) * q, m, 0.12);
        }
        p += d;
      }
      bass(t, c[0] - 12, q * christmasTune.b * 0.9, 0.13);
      for (let k = 1; k < christmasTune.b; k++) {
        c.forEach((m) => pluck(t + k * q, m, 0.028));
      }
      if (christmasTune.bells) {
        for (let k = 0; k < christmasTune.b * 2; k++) {
          hiss(t + (k * q) / 2, 0.07, k % 2 ? 0.018 : 0.03, 7500);
        }
      } else {
        pad(t, c, q * christmasTune.b, 0.012);
      }
      return q * christmasTune.b;
    }
    if (mood === 'aften') {
      const q = 0.72;
      const p = [
        [48, 55, 59, 64],
        [45, 55, 60, 64],
        [50, 53, 57, 60],
        [43, 53, 59, 62],
      ][n % 4];
      if (n % 8 === 0) {
        newMotif(8);
      }
      bass(t, p[0] - (p[0] > 47 ? 12 : 0), q * 3.4, 0.12);
      bass(t + q * 2.5, p[0] - 5 + (p[0] < 46 ? 12 : 0) - 12, q, 0.06);
      for (const k of [0, 1.5, 3]) {
        p.slice(1).forEach((m, i) =>
          playTone(t + k * q + i * 0.012, midiToHertz(m), 1.6, k ? 0.03 : 0.045, 'sine', 0.01),
        );
      }
      for (let k = 0; k < 4; k++) {
        hiss(t + k * q, 0.12, k % 2 ? 0.012 : 0.006, 6000);
      }
      const a = motif[(n % 4) * 2];
      const b = motif[(n % 4) * 2 + 1];
      if (n % 16 > 3) {
        if (a) {
          playTone(t + q * 0.5, midiToHertz(nearestChordNote(a, p)), 1.4, 0.055, 'triangle', 0.02);
        }
        if (b) {
          playTone(t + q * 2.5, midiToHertz(nearestChordNote(b, p)), 1.4, 0.045, 'triangle', 0.02);
        }
      }
      return q * 4;
    }
    if (mood === 'fest') {
      const q = 0.235;
      const p =
        CHORDS[['C', 'C', 'G', 'G', 'G', 'G', 'C', 'C', 'F', 'F', 'C', 'C', 'G', 'G', 'C', 'C'][n % 16]];
      if (n % 16 === 0) {
        newMotif(8);
      }
      bass(t, p[n % 2] - 12, q * 1.6, 0.16);
      p.forEach((m) => reed(t + q * 2, m + 12, q * 0.9, 0.014));
      hiss(t + q * 2, 0.05, 0.02, 5000);
      const v = motif[n % 8];
      if (v) {
        reed(t, nearestChordNote(v, p), q * 1.8, 0.035);
        if (n % 2) {
          reed(t + q * 2, nearestChordNote(v + 2, p), q * 1.7, 0.03);
        }
      }
      return q * 4;
    }
    const pk = mood === 'påske';
    const q = pk ? 0.5 : 0.58;
    const p =
      CHORDS[
        (pk ? ['C', 'F', 'C', 'G', 'Am', 'F', 'G', 'C'] : ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G'])[n % 8]
      ];
    const phrase = (n >> 3) % 4;
    if (n % 16 === 0) {
      newMotif(16);
    }
    bass(t, p[0] - 12, q * 2.6, 0.13);
    p.forEach((m, i) => {
      pluck(t + q + i * 0.015, m, 0.035);
      pluck(t + q * 2 + i * 0.015, m + (i === 0 ? 12 : 0), 0.03);
    });
    if (phrase !== 2) {
      pad(t, p, q * 3, 0.009);
    }
    if (phrase !== 0 || n > 8) {
      const a = motif[(n % 8) * 2];
      const b = motif[(n % 8) * 2 + 1];
      if (a) {
        (phrase === 2 ? bell : pluck)(t, nearestChordNote(a, p), 0.085);
      }
      if (b) {
        (phrase === 2 ? bell : pluck)(t + q * 1.5, nearestChordNote(b, p), 0.06);
      }
      if (a && phrase === 3) {
        pluck(t + q * 2.5, nearestChordNote(a + 2, p), 0.045);
      }
    }
    if (pk && seededRandom() < 0.4) {
      for (let k = 0; k < 3 + seededRandom() * 3; k++) {
        const o = playTone(
          t + k * 0.11 + seededRandom() * 0.03,
          2600 + seededRandom() * 900,
          0.09,
          0.018,
          'sine',
          0.01,
        );
        o.frequency.exponentialRampToValueAtTime(3600, t + k * 0.11 + 0.07);
      }
    }
    return q * 3;
  }
  // Klangbank: guitar, klaver, elklaver, marimba, vibrafon og fløjte regnes ud én gang pr. tone og genbruges
  // Toner, der allerede er regnet ud, så de kan bruges igen.
  const TONE_BANK = {};
  // Målinger pr. sekund i de udregnede toner.
  const toneSampleRate = () => 24000;
  // Lægger én svingning, der dør ud, til en tone.
  const addPartial = (d, w, a, k) => {
    const c = 2 * Math.cos(w);
    let lastValue = 0;
    let valueBefore = -Math.sin(w);
    let e = a;
    for (let i = 0; i < d.length; i++) {
      d[i] += lastValue * e;
      const y = c * lastValue - valueBefore;
      valueBefore = lastValue;
      lastValue = y;
      e *= k;
    }
  };
  // Regner en tone ud for et instrument og gemmer den.
  function getTone(k, m) {
    const toneKey = k + m;
    if (TONE_BANK[toneKey]) {
      return TONE_BANK[toneKey];
    }
    const samplesPerSecond = toneSampleRate();
    const f = midiToHertz(m);
    const D = { gtr: 1.8, bas: 1.4, pno: 2.4, ep: 2, mar: 0.8, vib: 2.6, flu: 1.6 }[k];
    const sampleCount = (samplesPerSecond * D) | 0;
    const toneBuffer = audioContext.createBuffer(1, sampleCount, samplesPerSecond);
    const d = toneBuffer.getChannelData(0);
    const w = (2 * Math.PI * f) / samplesPerSecond;
    if (k === 'gtr' || k === 'bas') {
      const periodLength = Math.max(2, Math.round(samplesPerSecond / f));
      const b = new Float32Array(periodLength);
      let y = 0;
      const smoothing = k === 'bas' ? 0.18 : 0.45;
      for (let i = 0; i < periodLength; i++) {
        y += (Math.random() * 2 - 1 - y) * smoothing;
        b[i] = y;
      }
      const c = k === 'bas' ? 0.4975 : 0.4985 - Math.max(0, m - 72) * 0.00012;
      for (let i = 0; i < sampleCount; i++) {
        const j = i % periodLength;
        const v = b[j];
        d[i] = v;
        b[j] = (v + b[(j + 1) % periodLength]) * c;
      }
    } else if (k === 'pno') {
      for (let overtone = 1; overtone < 8 && f * overtone < 9000; overtone++) {
        addPartial(
          d,
          w * overtone * (1 + overtone * overtone * 0.00018),
          1 / Math.pow(overtone, 1.35),
          Math.exp(-(1.3 + overtone * 0.75) / samplesPerSecond),
        );
      }
    } else if (k === 'mar') {
      addPartial(d, w, 1, Math.exp(-6 / samplesPerSecond));
      if (f * 4 < 11000) {
        addPartial(d, w * 4, 0.3, Math.exp(-20 / samplesPerSecond));
      }
      if (f * 9.6 < 11000) {
        addPartial(d, w * 9.6, 0.08, Math.exp(-45 / samplesPerSecond));
      }
    } else {
      for (let i = 0; i < sampleCount; i++) {
        const t = i / samplesPerSecond;
        let v = 0;
        if (k === 'ep') {
          v =
            Math.sin(
              w * i +
                Math.sin(w * i) * 0.9 * Math.exp(-t * 3) +
                Math.sin(w * 14 * i) * 0.18 * Math.exp(-t * 14),
            ) *
            Math.exp(-t * 2) *
            (1 + 0.12 * Math.sin(t * 31));
        } else if (k === 'vib') {
          v =
            (Math.sin(w * i) * Math.exp(-t * 1.5) + Math.sin(w * 4 * i) * 0.16 * Math.exp(-t * 4)) *
            (1 + 0.25 * Math.sin(t * 34));
        } else if (k === 'flu') {
          const vibrato = Math.sin(t * 33) * 0.05 * Math.min(1, t * 3);
          v =
            (Math.sin(w * i + (vibrato * f) / 60) +
              0.28 * Math.sin(2 * w * i + (vibrato * f) / 30) +
              0.08 * Math.sin(3 * w * i)) *
            Math.min(1, t * 18) *
            0.7;
        }
        d[i] = v;
      }
    }
    let pk = 0;
    for (let i = 0; i < sampleCount; i++) {
      pk = Math.max(pk, Math.abs(d[i]));
    }
    const e = Math.min(sampleCount, (samplesPerSecond * 0.06) | 0);
    for (let i = 0; i < sampleCount; i++) {
      d[i] *= (0.9 / pk) * (i > sampleCount - e ? (sampleCount - i) / e : 1);
    }
    toneBuffer.stem =
      k === 'gtr' || k === 'bas'
        ? (f * (Math.max(2, Math.round(samplesPerSecond / f)) - 0.5)) / samplesPerSecond
        : 1;
    return (TONE_BANK[toneKey] = toneBuffer);
  }
  // Spiller en tone fra klangbanken.
  function playSample(k, t, m, v, d, withReverb = true) {
    const s = audioContext.createBufferSource();
    const e = audioContext.createGain();
    const recordedNote = Math.round(m / 3) * 3;
    s.buffer = getTone(k, recordedNote);
    s.playbackRate.value = Math.pow(2, (m - recordedNote) / 12) * s.buffer.stem;
    s.start(t);
    e.gain.setValueAtTime(v, t);
    if (d) {
      e.gain.setValueAtTime(v, t + d);
      e.gain.exponentialRampToValueAtTime(0.0004, t + d + 0.14);
      s.stop(t + d + 0.18);
    }
    s.connect(e);
    e.connect(musicBus);
    if (withReverb) {
      e.connect(reverb);
    }
  }
  // Spiller en synthesizertone.
  function playSynth(t, m, d, v, type = 'square', cutoff = 1600, vibrato = 5) {
    const o = audioContext.createOscillator();
    const b = audioContext.createBiquadFilter();
    const e = audioContext.createGain();
    o.type = type;
    o.frequency.value = midiToHertz(m);
    b.type = 'lowpass';
    b.frequency.setValueAtTime(cutoff * 1.6, t);
    b.frequency.exponentialRampToValueAtTime(cutoff, t + 0.15);
    if (vibrato && d > 0.3) {
      const L = audioContext.createOscillator();
      const vibratoGain = audioContext.createGain();
      L.frequency.value = 5.4;
      vibratoGain.gain.setValueAtTime(0, t);
      vibratoGain.gain.linearRampToValueAtTime(vibrato, t + 0.35);
      L.connect(vibratoGain);
      vibratoGain.connect(o.detune);
      L.start(t);
      L.stop(t + d + 0.1);
    }
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(v, t + 0.012);
    e.gain.setValueAtTime(v, t + d * 0.8);
    e.gain.linearRampToValueAtTime(0, t + d);
    o.connect(b);
    b.connect(e);
    e.connect(musicBus);
    e.connect(reverb);
    o.start(t);
    o.stop(t + d + 0.05);
  }
  // Stortromme.
  const kick = (t, v) => {
    playTone(t, 130, 0.2, v, 'sine', 0.002, musicBus, false).frequency.exponentialRampToValueAtTime(
      44,
      t + 0.11,
    );
  };
  // Lilletromme.
  const snare = (t, v) => {
    playTone(t, 195, 0.1, v * 0.7, 'triangle', 0.001, musicBus, false);
    hiss(t, 0.11, v * 0.7, 2100, 'bandpass', musicBus, 0.7);
  };
  // Bækken, kort eller åbent.
  const hat = (t, v, o) => hiss(t, o ? 0.13 : 0.035, v, 8200);
  // Rasleæg.
  const shaker = (t, v) => hiss(t, 0.05, v, 5600);
  // Håndklap.
  const clap = (t, v) => {
    for (const k of [0, 0.012, 0.024]) {
      hiss(t + k, 0.07, v * 0.6, 1500, 'bandpass', musicBus, 1.2);
    }
  };
  // Instrumenter, der kan spille melodien, og deres styrke.
  const LEAD_INSTRUMENTS = {
    gtr: (t, m, d, v) => playSample('gtr', t, m, v * 1.5, Math.max(d, 0.5)),
    pno: (t, m, d, v) => playSample('pno', t, m, v * 1.25, Math.max(d, 0.35)),
    ep: (t, m, d, v) => playSample('ep', t, m, v * 1.05, Math.max(d, 0.3)),
    mar: (t, m, d, v) => playSample('mar', t, m, v * 1.3),
    vib: (t, m, d, v) => playSample('vib', t, m, v, Math.max(d, 0.6)),
    flu: (t, m, d, v) => playSample('flu', t, m, v * 0.85, Math.min(1.45, d * 0.92)),
    cla: (t, m, d, v) => playSynth(t, m, Math.max(0.09, d * 0.9), v * 0.42, 'square', 1300),
    led: (t, m, d, v) => playSynth(t, m, Math.max(0.1, d * 0.92), v * 0.42, 'sawtooth', 2100, 9),
    chp: (t, m, d, v) => playSynth(t, m, Math.max(0.07, d * 0.8), v * 0.32, 'square', 6000, 0),
    har: (t, m, d, v) => reed(t, m, Math.max(0.1, d * 0.92), v * 0.42),
    klo: (t, m, d, v) => bell(t, m, v * 0.95),
  };
  // Akkompagnement i forskellige stilarter. c: akkordens toner, q: længden af en ottendedel, x: hvor meget der er på
  // Finder akkordens tone nede i basområdet.
  const bassNote = (c, k = 0) => {
    let m = c[k] - 12;
    while (m > 50) {
      m -= 12;
    }
    while (m < 36) {
      m += 12;
    }
    return m;
  };
  // Akkompagnement i hver stilart. Spiller én takt.
  const STYLES = {
    pop(t, c, q, x, n) {
      for (const [s, k] of [
        [0, 0],
        [3, 0],
        [4, 2],
        [6, 0],
      ]) {
        playSample('bas', t + s * q, bassNote(c, k), 0.34, q * 1.5, false);
      }
      for (const s of [1, 3, 5, 7]) {
        c.forEach((m, i) => playSample('gtr', t + s * q + i * 0.008, m, 0.075, q * 0.7));
      }
      if (x) {
        kick(t, 0.32);
        kick(t + 4 * q, 0.3);
        snare(t + 2 * q, 0.1);
        snare(t + 6 * q, 0.1);
        for (let s = 0; s < 8; s++) {
          hat(t + s * q, s % 2 ? 0.018 : 0.01);
        }
      }
    },
    bossa(t, c, q, x) {
      playSample('bas', t, bassNote(c), 0.34, q * 2.6, false);
      playSample('bas', t + 3 * q, bassNote(c, 2), 0.26, q, false);
      playSample('bas', t + 4 * q, bassNote(c, 2), 0.34, q * 2.6, false);
      playSample('bas', t + 7 * q, bassNote(c), 0.24, q, false);
      for (const s of [0, 3, 6]) {
        c.forEach((m, i) => playSample('gtr', t + s * q + i * 0.01, m, 0.085, q * 1.6));
      }
      for (let s = 0; s < 8; s++) {
        shaker(t + s * q, s % 2 ? 0.012 : 0.022);
      }
      if (x) {
        for (const s of [1, 4, 6]) {
          woodTick(t + s * q, 0.05);
        }
      }
    },
    pick(t, c, q, x) {
      playSample('bas', t, bassNote(c), 0.3, q * 5, false);
      [0, 1, 2, 1, 2, 1].forEach((k, s) => playSample('gtr', t + s * q, c[k] + (s === 4 ? 12 : 0), 0.13));
      if (x) {
        pad(t, c, q * 6, 0.007);
      }
    },
    polka(t, c, q, x, n) {
      for (const s of [0, 4]) {
        bass(t + s * q, bassNote(c, s ? 2 : 0), q * 1.5, 0.2);
      }
      for (const s of [2, 6]) {
        c.forEach((m) => reed(t + s * q, m, q * 0.8, 0.016));
      }
      if (x) {
        for (const s of [0, 4]) {
          kick(t + s * q, 0.22);
          snare(t + (s + 2) * q, 0.05);
        }
      }
    },
    piano(t, c, q, x) {
      playSample('pno', t, bassNote(c), 0.2, q * 7.5);
      [0, 1, 2, 3, 2, 1, 2].forEach((k, i) =>
        playSample('pno', t + (i + 1) * q, k > 2 ? c[0] + 12 : c[k], 0.07 + 0.02 * (i % 2), q * 3),
      );
      if (x) {
        pad(t, c, q * 8, 0.006);
      }
    },
    synth(t, c, q, x, n) {
      for (let s = 0; s < 8; s++) {
        playSynth(t + s * q, bassNote(c) + (s % 2 ? 12 : 0), q * 0.7, 0.075, 'sawtooth', 420, 0);
      }
      for (let s = 0; s < 16; s++) {
        playSynth(
          t + (s * q) / 2,
          c[[0, 1, 2, 1][s % 4]] + (s % 8 > 3 ? 12 : 0),
          q * 0.4,
          0.013,
          'square',
          2200,
          0,
        );
      }
      pad(t, c, q * 8, 0.012);
      if (x) {
        kick(t, 0.36);
        kick(t + 4 * q, 0.36);
        snare(t + 2 * q, 0.16);
        snare(t + 6 * q, 0.16);
        for (let s = 0; s < 8; s++) {
          hat(t + s * q, 0.013);
        }
      }
    },
    jazz(t, c, q, x, n) {
      const w = [0, 1, 2, 1];
      const swing = q * 0.33;
      for (let b = 0; b < 4; b++) {
        playSample(
          'bas',
          t + b * 2 * q,
          bassNote(c, w[((b + n) % 4) % 3]) + (b === 3 ? -1 : 0),
          0.36,
          q * 1.7,
          false,
        );
      }
      for (const s of [1, 4]) {
        c.forEach((m, i) => playSample('pno', t + s * q + (s % 2 ? swing : 0), m, 0.075, q * 0.8));
      }
      for (let b = 0; b < 4; b++) {
        hiss(t + b * 2 * q, 0.16, 0.013, 7000);
        if (b % 2) {
          hiss(t + b * 2 * q + q + swing, 0.05, 0.011, 7000);
        }
        if (x && b % 2) {
          hiss(t + b * 2 * q, 0.09, 0.02, 2600, 'bandpass');
        }
      }
    },
    luft(t, c, q, x, n) {
      pad(t, c, q * 8, 0.017);
      playTone(t, midiToHertz(bassNote(c)), q * 8, 0.09, 'sine', 0.5);
      [0, 2, 1, 2].forEach((k, i) => playSample('vib', t + (i * 2 + 1) * q, c[k] + 12, 0.05));
    },
    funk(t, c, q, x, n) {
      for (const [s, k, d] of [
        [0, 0, 0.8],
        [1.5, 0, 0.4],
        [3, 2, 0.6],
        [4, 0, 0.4],
        [5.5, 1, 0.5],
        [6.5, 2, 0.5],
        [7, 0, 0.5],
      ]) {
        playSample('bas', t + s * q, bassNote(c, k), 0.38, q * d, false);
      }
      for (const s of [1, 2.5, 3.5, 5, 6]) {
        c.forEach((m) => playSample('ep', t + s * q, m + 12, 0.035, q * 0.35));
      }
      kick(t, 0.34);
      kick(t + 2.5 * q, 0.24);
      kick(t + 5 * q, 0.28);
      snare(t + 2 * q, 0.14);
      snare(t + 6 * q, 0.14);
      if (x) {
        for (let s = 0; s < 16; s++) {
          hat(t + (s * q) / 2, s % 4 === 2 ? 0.02 : 0.008);
        }
      }
    },
    land(t, c, q, x, n) {
      for (const s of [0, 4]) {
        playSample('bas', t + s * q, bassNote(c, s ? 2 : 0), 0.36, q * 1.8, false);
      }
      for (const s of [2, 6]) {
        c.forEach((m, i) => playSample('gtr', t + s * q + i * 0.012, m + (i ? 0 : 12), 0.1, q * 1.2));
        if (x) {
          snare(t + s * q, 0.05);
        }
      }
      [1, 3, 5, 7].forEach((s, i) => playSample('gtr', t + s * q, c[i % 3] + 12, 0.06));
      if (x) {
        for (let s = 0; s < 8; s++) {
          shaker(t + s * q, s % 2 ? 0.016 : 0.008);
        }
      }
    },
    dans(t, c, q, x, n) {
      for (let b = 0; b < 4; b++) {
        kick(t + b * 2 * q, 0.42);
        hat(t + (b * 2 + 1) * q, 0.028, 1);
        playSynth(t + (b * 2 + 1) * q, bassNote(c), q * 0.8, 0.1, 'sawtooth', 600, 0);
        if (b % 2) {
          clap(t + b * 2 * q, 0.13);
        }
      }
      for (const s of [0, 3, 6]) {
        for (const m of c) {
          playSynth(t + s * q, m, q * 1.2, 0.016, 'sawtooth', 2600, 0);
        }
      }
      if (x) {
        for (let s = 0; s < 16; s++) {
          hat(t + (s * q) / 2, 0.007);
        }
      }
    },
    chip(t, c, q, x, n) {
      for (let s = 0; s < 8; s++) {
        playSynth(t + s * q, bassNote(c) + (s % 4 === 2 ? 12 : 0), q * 0.6, 0.05, 'triangle', 3000, 0);
      }
      for (let s = 0; s < 16; s++) {
        playSynth(t + (s * q) / 2, c[s % 3] + 12, q * 0.3, 0.011, 'square', 5000, 0);
      }
      if (x) {
        for (const s of [0, 4]) {
          kick(t + s * q, 0.24);
        }
        for (const s of [2, 6]) {
          hiss(t + s * q, 0.05, 0.05, 3000, 'bandpass');
        }
      }
    },
    rag(t, c, q, x, n) {
      for (const s of [0, 4]) {
        playSample('pno', t + s * q, bassNote(c, s ? 2 : 0), 0.2, q);
        playSample('pno', t + s * q, bassNote(c, s ? 2 : 0) - 12, 0.12, q);
      }
      for (const s of [2, 6]) {
        c.forEach((m) => playSample('pno', t + s * q, m, 0.085, q * 0.7));
      }
    },
    vals(t, c, q, x, n) {
      bass(t, bassNote(c), q * 2, 0.17);
      for (const s of [2, 4]) {
        c.forEach((m) => (x ? reed(t + s * q, m, q * 1.1, 0.016) : playSample('gtr', t + s * q, m, 0.08, q)));
      }
    },
  };
  // Et lille bank på træ til bossa.
  const woodTick = (t, v) => playTone(t, 820, 0.05, v, 'triangle', 0.001);
  // Numrene. Akkorder som trin i skalaen, melodi i ottendedele: tal er trin, ' er op, , er ned, - holder tonen, . er pause
  // Skalaer: dur, mol og miksolydisk.
  const SCALES = { dur: [0, 2, 4, 5, 7, 9, 11], mol: [0, 2, 3, 5, 7, 8, 10], mix: [0, 2, 4, 5, 7, 9, 10] };
  // Alle numre med navn, stemning, fart, stilart, akkorder og melodi.
  const SONGS = {
    sol: {
      n: 'Solskin på pisten',
      m: 'dag',
      bpm: 116,
      k: 0,
      st: 'pop',
      ld: ['mar', 'flu'],
      f: 'AABA',
      A: ['1 5 6 4 1 5 4 5', "3.5.6.5-|2.5.6.5-|1.3.5.3-|4.6.1'.6-|5.3.5.1'-|7.5.2'.7-|6.4.6.1'6|5---2.3."],
      B: [
        '6 4 1 5 6 4 5 5',
        "1'-6.5.3.|4-6.1'---|5-3.1.3.|2-5,.2---|1'-6.5.3.|4-6.1'.2'.|7-5.6.7.|2'-7-5---",
      ],
    },
    gon: {
      n: 'I gondolen',
      m: 'dag aften',
      bpm: 128,
      k: 5,
      st: 'bossa',
      ld: ['vib', 'flu'],
      f: 'ABAB',
      A: ['1 6 2 5 3 6 2 1', "..5-3-5-|6---..3-|..4-2-4-|5-------|..7-5-3-|1'---..6-|6-5-4-2-|3-------"],
      B: ['4 5 3 6 2 5 1 1', "6---1'---|7---5-2-|5---7---|6-------|4---6-5-|4-3-2---|1---3---|5-------"],
    },
    hyt: {
      n: 'Hyttehygge',
      m: 'dag aften',
      bpm: 150,
      g: 6,
      k: 7,
      st: 'pick',
      ld: ['flu', 'gtr'],
      f: 'ABAB',
      A: ['1 4 1 5 6 4 5 1', "3-51'-5|6-1'6--|5-31-3|2-----|3-65-3|4-61'--|7-65-2|1-----"],
      B: ['4 1 4 1 2 5 4 5', "6--1'--|5--3--|4-56-4|5-----|4-32-4|5-72'--|1'-64-6|5-----"],
    },
    bob: {
      n: 'Bobslædepolka',
      m: 'dag fest',
      bpm: 138,
      k: 5,
      st: 'polka',
      ld: ['cla', 'har'],
      f: 'AABB',
      A: ['1 1 5 5 5 5 1 1', "1.3.5.3.|1'.5.3-..|2.4.7.4.|6.5.2-..|2.4.5.7.|2'.7.5-..|3'.1'.5.3.|1---...."],
      B: ['4 4 1 1 5 5 1 1', "6.6.4.6.|1'---6.4.|5.5.3.5.|1'---5.3.|2.3.4.6.|5.4.2.7,.|1.3.5.1'.|1'---...."],
    },
    mor: {
      n: 'Morgensne',
      m: 'dag aften',
      bpm: 76,
      k: 2,
      st: 'piano',
      ld: ['pno', 'vib'],
      f: 'ABA',
      A: ['1 3 4 1 6 3 4 5', "5-------|7---5---|6---4-6-|5-------|3---1---|3---5-7-|6---1'---|7---5---"],
      B: ['4 5 1 6 2 4 5 5', "1'---6---|2'---7---|5-6-5-3-|1-------|4---2-4-|6---1'---|7-6-5---|2-------"],
    },
    nat: {
      n: 'Natløb 1986',
      m: 'aften fest',
      bpm: 112,
      k: -3,
      sk: 'mol',
      st: 'synth',
      ld: ['led', 'vib'],
      f: 'ABAB',
      A: ['1 6 3 7 1 6 4 5', "5-5-3-1-|6---5-3-|7-7-5-3-|2-------|5-5-3-1'-|1'---6---|4-5-6-4-|5-------"],
      B: [
        '6 7 1 1 6 7 5 5',
        "1'---6---|2'---7---|3'-2'-1'-5-|1'-------|1'---6---|2'---7---|7-5-2-5-|7-------",
      ],
    },
    pej: {
      n: 'Jazz i pejsestuen',
      m: 'dag aften',
      bpm: 112,
      k: -2,
      sw: 1,
      st: 'jazz',
      ld: ['vib', 'pno'],
      f: 'AABA',
      A: ['1 6 2 5 1 6 2 5', "..5.6.5.|3-1-..3.|4-..6.4.|5-7-5---|..5.6.1'.|6-5-3-1-|2-4.3.2.|2-----.."],
      B: ['4 4 3 6 2 5 1 5', "6-..1'.6.|4-6-1'---|5-..7.5.|1'-6-3---|4.6.1'.6.|7-5-4-2-|3-1---..|..2.3.4."],
    },
    lys: {
      n: 'Nordlys',
      m: 'aften',
      bpm: 68,
      k: 4,
      sk: 'mol',
      st: 'luft',
      ld: ['klo', 'flu'],
      f: 'AB',
      A: ['1 6 3 7 4 1 6 7', "5-------|--3---1-|7---5---|2-------|6---4---|5---3---|1'-------|7---2---"],
      B: ['6 3 4 1 6 3 7 1', "3---1'---|7---5---|6---4---|5---1---|6---1'---|5---7---|2'---7---|1'-------"],
    },
    pul: {
      n: 'Pulversne',
      m: 'dag fest',
      bpm: 102,
      k: 7,
      sk: 'mix',
      st: 'funk',
      ld: ['cla', 'ep'],
      f: 'ABAB',
      A: ['1 1 4 4 1 1 7 4', "1..3.5.6|5.3.1...|6..5.4.6|1'.6.4...|1..3.5.6|1'.6.5...|2'.7.4.2.|4.3.1..."],
      B: ['4 4 1 1 2 2 5 5', "4.6.1'.6.|4---6---|3.5.1'.5.|3---5---|2.4.6.4.|6---4---|5.7.2'.7.|5---...."],
    },
    cow: {
      n: 'Cowboy i sneen',
      m: 'dag fest',
      bpm: 104,
      k: 2,
      st: 'land',
      ld: ['gtr', 'har'],
      f: 'AABA',
      A: ['1 1 4 4 5 5 1 1', "1.2.3.5.|6.5.3---|6.6.1'.6.|5.4.6---|2.3.5.7.|6.5.2---|3.5.3.2.|1-------"],
      B: ['4 4 1 1 2 2 5 5', "6-6.5.4.|6---1'---|5-5.3.1.|3---5---|4-4.3.2.|4---6---|5.6.7.2'.|7---5---"],
    },
    dis: {
      n: 'Afterski Nonstop',
      m: 'fest',
      bpm: 128,
      k: 5,
      st: 'dans',
      ld: ['led', 'har'],
      f: 'ABAB',
      A: ['6 4 1 5 6 4 5 5', "3.3.3.5.|6-5-4-1-|5.5.5.3.|2---5,---|3.3.3.5.|6-1'-6-4-|5.5.6.7.|2'---7---"],
      B: ['1 5 6 4 1 5 4 5', "5-3-5-1'-|7-5-2---|1'-6-3-6-|4---6---|5-3-5-1'-|2'-7-5---|6-6-5-4-|5-------"],
    },
    pix: {
      n: 'Pixelbakken',
      m: 'dag fest',
      bpm: 140,
      k: 0,
      st: 'chip',
      ld: ['chp', 'mar'],
      f: 'ABAB',
      A: [
        '1 4 5 1 6 4 5 5',
        "1.3.5.1'.|6.4.6.1'.|7.5.2.5.|3.1.5---|6.1'.3'.1'.|6.1'.4.6.|5.7.2'.7.|5-------",
      ],
      B: ['4 5 3 6 4 5 1 1', "1'-6.4.6.|7-5.2.5.|7-5.3.5.|6-3.1.3.|4.5.6.1'.|7.6.5.2.|3.5.1'.5.|1'-------"],
    },
    rag: {
      n: 'Kælkebakke-rag',
      m: 'dag fest',
      bpm: 104,
      k: 5,
      st: 'rag',
      ld: ['pno', 'mar'],
      f: 'AABA',
      A: ['1 1 5 5 1 4 5 1', "5.35.3.1|3.5.1'...|4.24.2.7,|2.4.7...|5.35.3.1|6.46.1'..|7.5.4.2.|1---...."],
      B: ['4 1 5 1 4 1 2 5', "6.46.1'.6|5.35.1'..|7.57.2'.7|5.35.3..|6.46.1'.6|5.35.1'..|4.24.6.4|5.6.7..."],
    },
    vaa: {
      n: 'Tøbrud',
      m: 'dag',
      bpm: 92,
      k: 9,
      st: 'pick',
      g: 6,
      bpm2: 1,
      ld: ['mar', 'ep'],
      f: 'ABA',
      A: ['1 6 4 5 1 6 2 5', "5.31.3|6.31'--|4.6 1'.6|5-7--.|5.31.3|3'-1'6--|4.24.6|5----."],
      B: ['6 3 4 1 6 3 4 5', "1'--6--|7--5--|6-41-4|5-----|1'--3'--|2'-75--|6-1'6-4|5-----"],
    },
    aug: {
      n: 'O du lieber Augustin',
      m: 'dag fest',
      bpm: 172,
      g: 6,
      k: 0,
      st: 'vals',
      ld: ['har', 'cla'],
      f: 'ABAB',
      A: ['1 1 5 1 1 1 5 1', '5--654|3-1-1-|2-5,-5,-|3-1-1-|5--654|3-1-1-|2-5,---|1-----'],
      B: ['5 1 5 1 1 1 5 1', '2-5,-5,-|3-1-1-|2-5,-5,-|3-1-1-|5--654|3-1-1-|2-5,---|1-----'],
    },
    gri: {
      n: 'Morgenstemning (Grieg)',
      m: 'dag',
      bpm: 118,
      g: 6,
      k: 4,
      st: 'pick',
      ld: ['flu', 'vib'],
      f: 'AA',
      A: ['1 1 1 1 6 6 4 1', '532123|532123|535636|532123|532123|532323|6-46-4|5-----'],
    },
    dek: {
      n: 'Deck the Halls',
      m: 'jul',
      bpm: 120,
      k: 5,
      st: 'land',
      ld: ['klo', 'flu'],
      f: 'AABA',
      A: ['1 1 5 1', '5--43-2-|1-2-3-1-|23423--2|1-7,-1---'],
      B: ['5 1 1 5', "2--34-2-|3--45-2-|345-671'-|7-6-5---"],
    },
    god: {
      n: 'God Rest Ye Merry',
      m: 'jul',
      bpm: 126,
      k: 4,
      sk: 'mol',
      st: 'pick8',
      ld: ['gtr', 'klo'],
      f: 'AAB',
      A: ['1 1 6 5', '1-5-5-4-|3-2-1-7,-|1-2-3-4-|5-----1-'],
      B: ['4 3 6 5 1 4 5 1', "6-4-5-6-|7-1'-5-4-|3-1-2-3-|4---3-4-|5-6-5-4-|3-2-1---|3-2---4-|1-------"],
    },
    tan: {
      n: 'O Tannenbaum',
      m: 'jul',
      bpm: 112,
      g: 6,
      k: 5,
      st: 'vals',
      ld: ['klo', 'har'],
      f: 'AAA',
      A: ['1 1 5 1 1 1 5 1', '111-2-|333-3-|234-7,-|2-1-5,-|111-2-|333-3-|234-7,-|2-1-..'],
    },
    jb: { n: 'Jingle Bells', m: 'jul', gen: 'jb', bars: 32 },
    sn: { n: 'Glade jul', m: 'jul', gen: 'sn', bars: 24 },
    vls: { n: 'Alpevalsen', m: 'dag', gen: 'dag', bars: 48 },
    bla: { n: 'Blå time', m: 'aften', gen: 'aften', bars: 32 },
    dal: { n: 'Dalens polka', m: 'fest', gen: 'fest', bars: 48 },
  };
  STYLES.pick8 = (t, c, q, x) => {
    playSample('bas', t, bassNote(c), 0.3, q * 7, false);
    [0, 1, 2, 1, 0, 1, 2, 1].forEach((k, s) => playSample('gtr', t + s * q, c[k] + (s === 4 ? 12 : 0), 0.12));
    if (x) {
      pad(t, c, q * 8, 0.007);
    }
  };
  for (const k in SONGS) {
    const s = SONGS[k];
    if (s.gen) {
      continue;
    }
    s.g = s.g || 8;
    for (const section of ['A', 'B']) {
      if (s[section]) {
        const v = [];
        let o = null;
        for (const e of s[section][1].matchAll(/([1-7])([',]?)|-|\./g)) {
          if (e[1]) {
            o = { s: v.length, d: 1, g: +e[1] - 1 + (e[2] === "'" ? 7 : e[2] === ',' ? -7 : 0) };
            v.push(o);
          } else if (e[0] === '-') {
            if (o) {
              o.d++;
            }
            v.push(0);
          } else {
            o = null;
            v.push(0);
          }
        }
        s[section + 'v'] = v.filter(Boolean);
        s[section + 'n'] = v.length / s.g;
        s[section + 'c'] = s[section][0].split(' ').map(Number);
      }
    }
  }
  // Gør et trin i skalaen til en tone i nummerets toneart.
  const scaleNote = (s, d) => {
    const a = SCALES[s.sk || 'dur'];
    return 60 + s.k + a[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  };
  // Finder de tre toner i en akkord.
  const chordNotes = (s, d) =>
    [0, 2, 4]
      .map((i) => {
        let m = scaleNote(s, d - 1 + i);
        while (m > 69) {
          m -= 12;
        }
        while (m < 55) {
          m += 12;
        }
        return m;
      })
      .sort((a, b) => a - b);
  // Retter styrken, så alle numre lyder lige højt.
  const SONG_VOLUMES = {
    sol: 0.65,
    gon: 0.62,
    hyt: 0.7,
    bob: 1.3,
    mor: 1.4,
    nat: 1.15,
    pej: 0.62,
    lys: 0.9,
    pul: 0.75,
    cow: 0.9,
    dis: 0.9,
    pix: 1.5,
    rag: 0.75,
    vaa: 1.05,
    aug: 1.35,
    gri: 0.75,
    dek: 0.7,
    god: 0.9,
    tan: 0.9,
    sn: 1.1,
    vls: 1.8,
    bla: 1.9,
    dal: 1.9,
  };
  soundSettings.ej = soundSettings.ej || {};
  // Nummeret, der spilles nu: s = nummeret, b = takten, max = antal takter.
  let currentSong = null;
  // De seneste numre, så de samme ikke kommer igen med det samme.
  let songHistory = [];
  // Sand, når man har trykket på næste nummer.
  let skipSong = false;
  // Passer nummeret til stemningen?.
  const fitsMood = (s, wantedMood) =>
    wantedMood === 'jul'
      ? s.m === 'jul'
      : s.m !== 'jul' &&
        (wantedMood === 'fest'
          ? !/^aften$/.test(s.m)
          : s.m.includes(wantedMood === 'aften' ? 'aften' : 'dag'));
  // Vælger et tilfældigt nummer, der passer og ikke lige er spillet.
  function pickSong() {
    let wantedMood = mood;
    if (
      wantedMood === 'jul' &&
      songHistory.length &&
      SONGS[songHistory[songHistory.length - 1]]?.m === 'jul' &&
      Math.random() < 0.45
    ) {
      wantedMood = 'dag';
    }
    let L = Object.keys(SONGS).filter((k) => !soundSettings.ej[k] && fitsMood(SONGS[k], wantedMood));
    if (!L.length) {
      L = Object.keys(SONGS).filter((k) => !soundSettings.ej[k]);
    }
    if (!L.length) {
      return null;
    }
    const freshSongs = L.filter((k) => !songHistory.slice(-Math.min(9, L.length - 1)).includes(k));
    const k = (freshSongs.length ? freshSongs : L)[
      Math.floor(Math.random() * (freshSongs.length || L.length))
    ];
    songHistory.push(k);
    songHistory = songHistory.slice(-20);
    return { id: k, s: SONGS[k], b: 0, md: mood };
  }
  // Spiller næste takt og svarer, hvor længe den varer.
  function playBar(t) {
    if (
      skipSong ||
      (currentSong &&
        currentSong.b % 8 === 0 &&
        currentSong.b &&
        currentSong.md !== mood &&
        (mood === 'jul' || currentSong.md === 'jul' || !fitsMood(currentSong.s, mood)))
    ) {
      currentSong = null;
      skipSong = false;
    }
    if (currentSong && currentSong.b >= currentSong.max) {
      currentSong = null;
      return 2.2;
    }
    if (!currentSong) {
      currentSong = pickSong();
      if (!currentSong) {
        return 1;
      }
      currentSong.max = currentSong.s.gen
        ? currentSong.s.bars
        : [...currentSong.s.f].reduce((a, c) => a + currentSong.s[c + 'n'], 0) + 1;
    }
    const s = currentSong.s;
    const n = currentSong.b++;
    if (!n) {
      musicBus.gain.setValueAtTime(SONG_VOLUMES[currentSong.id] || 1, t);
    }
    if (s.gen) {
      if (s.gen === 'aften' || s.gen === 'fest' || s.gen === 'dag') {
        if (n === 0) {
          seed = 1 + Math.floor(Math.random() * 1e6);
        }
      }
      return playGenerated(t, s.gen, n);
    }
    let b = n;
    let i = 0;
    while (i < s.f.length && b >= s[s.f[i] + 'n']) {
      b -= s[s.f[i] + 'n'];
      i++;
    }
    const q = (30 / s.bpm) * (s.g === 6 && !s.bpm2 ? 1 : 1);
    if (i >= s.f.length) {
      const c = chordNotes(s, 1);
      playSample('bas', t, bassNote(c), 0.34, 0, false);
      c.forEach((m, k) => LEAD_INSTRUMENTS[s.ld[0] === 'chp' ? 'mar' : 'pno'](t + k * 0.05, m, 2, 0.12));
      LEAD_INSTRUMENTS[s.ld[0]](t + 0.15, scaleNote(s, 7), q * 4, 0.13);
      return q * s.g;
    }
    const section = s.f[i];
    const c = chordNotes(s, s[section + 'c'][b % s[section + 'c'].length]);
    const x = i > 0 ? 1 : n > 3 ? 1 : 0;
    const lead = LEAD_INSTRUMENTS[s.ld[section === 'B' ? 1 : i === 2 && s.f.length > 3 ? 1 : 0]];
    STYLES[s.st](t, c, q, x, n);
    for (const e of s[section + 'v']) {
      if (((e.s / s.g) | 0) !== b) {
        continue;
      }
      const stepInBar = e.s % s.g;
      const swing = s.sw && stepInBar % 2 ? q * 0.33 : 0;
      let m = scaleNote(s, e.g) + melodyOctave(s);
      if (e.d > 1 && (stepInBar === 0 || stepInBar === s.g / 2)) {
        const p = m % 12;
        if (!c.some((a) => a % 12 === p)) {
          let bestDistance = 9;
          let bestNote = m;
          for (const a of c) {
            for (let o = -36; o < 37; o += 12) {
              const d = Math.abs(a + o - m);
              if (d < bestDistance) {
                bestDistance = d;
                bestNote = a + o;
              }
            }
          }
          if (bestDistance < 2) {
            m = bestNote;
          }
        }
      }
      lead(t + stepInBar * q + swing, m, e.d * q, 0.13);
      if (i > 1 && section === 'A' && e.d > 1) {
        lead(t + stepInBar * q + swing, scaleNote(s, e.g - 2) + melodyOctave(s), e.d * q, 0.05);
      }
    }
    return q * s.g;
  }
  // Løfter melodien en oktav i de numre, der ellers ville ligge for dybt.
  const melodyOctave = (s) =>
    s.k > 4 ? 0 : 12 * (s.ld[0] === 'gtr' || s.ld[0] === 'led' ? 0 : s.k < 0 ? 1 : 0);
  // Kører hele tiden og lægger de næste takter klar.
  function scheduleMusic() {
    if (!audioContext || audioContext.state !== 'running') {
      return;
    }
    playSurroundings();
    if (nextBarTime < audioContext.currentTime - 0.5) {
      nextBarTime = audioContext.currentTime + 0.1;
    }
    if (soundSettings.m <= 0) {
      nextBarTime = audioContext.currentTime + 0.2;
      return;
    }
    while (nextBarTime < audioContext.currentTime + 0.7) {
      try {
        nextBarTime += playBar(nextBarTime);
      } catch (e) {
        console.error(e);
        currentSong = null;
        nextBarTime += 1;
      }
    }
  }
  // Effekter
  // Et bank, fx når man bygger eller river ned.
  const knock = (t, f, g) => {
    playTone(t, f, 0.1, g, 'sine', 0.002, effectsBus).frequency.exponentialRampToValueAtTime(
      f * 0.6,
      t + 0.09,
    );
    playTone(t, f * 2.7, 0.035, g * 0.4, 'triangle', 0.001, effectsBus);
  };
  // Et klonk af metal, fx fra liftens master.
  const clank = (t, f, g) => {
    playTone(t, f, 0.28, g, 'triangle', 0.002, effectsBus);
    playTone(t, f * 1.52, 0.18, g * 0.5, 'sine', 0.002, effectsBus);
    playTone(t, f * 2.63, 0.09, g * 0.25, 'sine', 0.001, effectsBus);
  };
  // En lille stemme: en tone gennem to vokalfiltre, så den lyder som nogen, der snakker eller råber
  // Fem vokallyde til stemmerne.
  const VOWELS = [
    [750, 1200],
    [480, 1900],
    [330, 2300],
    [500, 900],
    [340, 750],
  ];
  // En lille stemme: en tone, der lyder som en vokal.
  function voice(t, f, d, g, v, to = f) {
    const o = audioContext.createOscillator();
    const e = audioContext.createGain();
    const k = audioContext.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t);
    o.frequency.linearRampToValueAtTime(to, t + d);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + Math.min(0.04, d * 0.3));
    e.gain.setValueAtTime(g, t + d * 0.6);
    e.gain.linearRampToValueAtTime(0, t + d);
    VOWELS[v].forEach((q, i) => {
      const b = audioContext.createBiquadFilter();
      const a = audioContext.createGain();
      b.type = 'bandpass';
      b.frequency.value = q;
      b.Q.value = 7;
      a.gain.value = i ? 0.6 : 1.6;
      o.connect(b);
      b.connect(a);
      a.connect(k);
    });
    k.connect(e);
    e.connect(effectsBus);
    o.start(t);
    o.stop(t + d + 0.05);
  }
  // Tilfældigt tal mellem to tal.
  const randomBetween = (a, b) => a + Math.random() * (b - a);
  // Nogen, der snakker.
  function chat(t, g) {
    const f = randomBetween(1, 2) > 1.5 ? randomBetween(125, 165) : randomBetween(200, 270);
    const n = (2 + Math.random() * 5) | 0;
    for (let k = 0, p = t; k < n; k++) {
      const d = randomBetween(0.09, 0.17);
      voice(p, f * randomBetween(0.88, 1.15), d, g, (Math.random() * 5) | 0, f * randomBetween(0.85, 1.1));
      p += d + randomBetween(0.01, 0.06);
    }
  }
  // Et glad juhu.
  const cheer = (t, g) => {
    const f = randomBetween(300, 430);
    voice(t, f, 0.16, g, 4, f * 1.05);
    voice(t + 0.17, f * 1.5, 0.5, g, 4, f * 1.12);
  };
  // Et hej.
  const shoutHello = (t, g) => {
    const f = randomBetween(210, 340);
    voice(t, f, 0.34, g, 1, f * 1.3);
  };
  // En fugl, der synger.
  const birdSong = (t, g) => {
    const f = randomBetween(2300, 3300);
    const n = (2 + Math.random() * 4) | 0;
    for (let k = 0; k < n; k++) {
      playTone(t + k * 0.13, f, 0.09, g, 'sine', 0.012, effectsBus).frequency.exponentialRampToValueAtTime(
        f * randomBetween(1.12, 1.35),
        t + k * 0.13 + 0.07,
      );
    }
  };
  // Lyden af ski i sneen.
  const swish = (t, g) => {
    const s = audioContext.createBufferSource();
    const b = audioContext.createBiquadFilter();
    const secondFilter = audioContext.createBiquadFilter();
    const e = audioContext.createGain();
    const d = 0.42;
    s.buffer = noiseBuffer;
    b.type = 'bandpass';
    b.Q.value = 1.6;
    b.frequency.setValueAtTime(420, t);
    b.frequency.linearRampToValueAtTime(950, t + d * 0.4);
    b.frequency.linearRampToValueAtTime(380, t + d);
    secondFilter.type = 'lowpass';
    secondFilter.frequency.value = 1300;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + d * 0.4);
    e.gain.linearRampToValueAtTime(0, t + d);
    s.connect(b);
    b.connect(secondFilter);
    secondFilter.connect(e);
    e.connect(effectsBus);
    s.start(t, Math.random() * 2);
    s.stop(t + d + 0.05);
  };
  // Hvornår hver effekt sidst lød, så den ikke spilles dobbelt.
  let lastPlayed = {};
  // Spiller en lydeffekt. n = navn, g = styrke, antal eller udgave.
  function playEffect(n, g = 1) {
    if (
      !audioContext ||
      audioContext.state !== 'running' ||
      soundSettings.e <= 0 ||
      (EFFECT_SWITCHES[n] && !isSoundOn(EFFECT_SWITCHES[n]))
    ) {
      return;
    }
    const t = audioContext.currentTime + 0.01;
    if (lastPlayed[n] > t - 0.09) {
      return;
    }
    lastPlayed[n] = t;
    if (n === 'byg') {
      for (let k = 0; k < 3; k++) {
        knock(t + k * 0.12, [330, 300, 350][k], 0.3);
      }
      playTone(t + 0.4, midiToHertz(76), 0.35, 0.12, 'triangle', 0.005, effectsBus);
      playTone(t + 0.5, midiToHertz(83), 0.5, 0.12, 'triangle', 0.005, effectsBus);
    }
    if (n === 'køb') {
      bell(t, 84, 0.13, effectsBus);
      bell(t + 0.08, 91, 0.13, effectsBus);
    }
    if (n === 'riv') {
      for (let k = 0; k < 6; k++) {
        knock(t + k * 0.07 + Math.random() * 0.03, 280 - k * 34, 0.26 - k * 0.03);
      }
    }
    if (n === 'alarm') {
      for (let k = 0; k < 4; k++) {
        playTone(t + k * 0.2, k % 2 ? 660 : 880, 0.19, 0.06, 'triangle', 0.01, effectsBus);
      }
    }
    if (n === 'klokke') {
      for (let k = 0; k < Math.min(6, g); k++) {
        playTone(t + k * 1.5, midiToHertz(55), 2.6, 0.2, 'sine', 0.004, effectsBus);
        playTone(t + k * 1.5, midiToHertz(55) * 2.4, 1.6, 0.08, 'sine', 0.004, effectsBus);
        playTone(t + k * 1.5, midiToHertz(55) * 3.9, 0.8, 0.05, 'sine', 0.003, effectsBus);
      }
    }
    if (n === 'bom') {
      playTone(t, 120, 0.8, 0.5 * g, 'sine', 0.004, effectsBus).frequency.exponentialRampToValueAtTime(
        38,
        t + 0.5,
      );
      for (let k = 0; k < 10; k++) {
        playTone(
          t + 0.3 + Math.random() * 0.9,
          randomBetween(2200, 4800),
          0.06,
          0.03 * g,
          'triangle',
          0.002,
          effectsBus,
        );
      }
    }
    if (n === 'sus') {
      swish(t, 0.16 * g);
    }
    if (n === 'lavine') {
      for (const f of [41, 55, 73]) {
        const o = audioContext.createOscillator();
        const e = audioContext.createGain();
        const L = audioContext.createOscillator();
        const D = audioContext.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f * 0.8, t);
        o.frequency.linearRampToValueAtTime(f * 1.25, t + 1.8);
        o.frequency.linearRampToValueAtTime(f * 0.7, t + 4.4);
        L.frequency.value = 7 + f / 12;
        D.gain.value = f * 0.16;
        L.connect(D);
        D.connect(o.frequency);
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(0.2 * g, t + 1.3);
        e.gain.linearRampToValueAtTime(0, t + 4.6);
        o.connect(e);
        e.connect(effectsBus);
        o.start(t);
        L.start(t);
        o.stop(t + 4.7);
        L.stop(t + 4.7);
      }
      for (let k = 0; k < 16; k++) {
        knock(t + 0.3 + Math.random() * 3.2, randomBetween(70, 150), 0.09 * g);
      }
    }
    if (n === 'stav') {
      knock(t, g > 1 ? 210 : 240, 0.07);
    }
    if (n === 'bip') {
      playTone(t, g > 1 ? 1046 : 523, g > 1 ? 0.5 : 0.18, 0.16, 'triangle', 0.004, effectsBus);
    }
    if (n === 'pust') {
      voice(t, 130, 0.22, 0.1, 3, 105);
      voice(t + 0.3, 125, 0.24, 0.08, 3, 100);
    }
    if (n === 'heja') {
      if (isSoundOn('snak')) {
        for (let k = 0; k < 9; k++) {
          (k % 3 ? shoutHello : cheer)(t + Math.random() * 1.3, 0.07);
        }
      }
      for (let k = 0; k < 14; k++) {
        clank(t + k * 0.11 + Math.random() * 0.03, k % 2 ? 610 : 690, 0.05);
      }
    }
    if (n === 'sejr') {
      [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => {
        reed(t + i * 0.13, m, i > 5 ? 1.3 : 0.2, 0.09);
        bell(t + i * 0.13, m + 12, 0.07);
      });
      [60, 64, 67, 72].forEach((m) => reed(t + 0.95, m, 1.6, 0.05));
      if (isSoundOn('snak')) {
        for (let k = 0; k < 8; k++) {
          (k % 2 ? shoutHello : cheer)(t + 0.9 + Math.random() * 1.2, 0.05);
        }
      }
    }
  }
  // Stemning: enkelte lyde fra det, man kigger på. Stemmer ved gæsterne, klonk fra liftens master, fugle i skoven og helikopterens rotor
  // Hvor meget vind, lift, folk, helikopter og fugle der er, hvor man kigger.
  let surroundings = { wind: 0, lift: 0, crowd: 0, heli: 0, bird: 0 };
  // Hvornår helikopterens næste rotorslag skal lyde.
  let nextRotorTime = 0;
  // Hvornår liftens næste klonk skal lyde.
  let nextClankTime = 0;
  // Spiller lydene fra det, man kigger på.
  function playSurroundings() {
    const t = audioContext.currentTime;
    if (soundSettings.e <= 0) {
      return;
    }
    const s = surroundings;
    if (s.heli > 0.02 && isSoundOn('heli')) {
      if (nextRotorTime < t) {
        nextRotorTime = t + 0.02;
      }
      while (nextRotorTime < t + 0.3) {
        playTone(
          nextRotorTime,
          92,
          0.075,
          0.34 * s.heli,
          'triangle',
          0.006,
          effectsBus,
        ).frequency.exponentialRampToValueAtTime(48, nextRotorTime + 0.07);
        playTone(nextRotorTime + 0.012, 190, 0.03, 0.1 * s.heli, 'triangle', 0.003, effectsBus);
        nextRotorTime += 0.092;
      }
    }
    if (s.lift > 0.05 && isSoundOn('lift') && nextClankTime < t + 0.2) {
      if (nextClankTime < t - 3) {
        nextClankTime = t;
      }
      const clankTime = Math.max(nextClankTime, t + 0.02);
      clank(clankTime, 205, 0.05 * s.lift);
      clank(clankTime + 0.13, 188, 0.04 * s.lift);
      nextClankTime = clankTime + randomBetween(1.7, 2.6);
    }
    if (isSoundOn('snak') && Math.random() < s.crowd * 0.17) {
      const k = Math.random();
      const v = 0.035 + 0.08 * s.crowd;
      (k < 0.72 ? chat : k < 0.88 ? shoutHello : cheer)(t + 0.03, v);
    }
    if (isSoundOn('fugle') && Math.random() < s.bird * 0.02) {
      birdSong(t + 0.03, 0.032);
    }
  }
  // Får besked om stemning og omgivelser og retter vind og liftlyd ind.
  function updateSurroundings(s) {
    mood = s.mood;
    surroundings = s;
    if (!audioContext) {
      return;
    }
    const t = audioContext.currentTime;
    const g = (n, v, k = 0.8) => n.gain.setTargetAtTime(v, t, k);
    const f = 300 + Math.random() * (140 + s.wind * 420);
    g(backgroundSounds.wind.g, (isSoundOn('vind') ? s.wind : 0) * (0.4 + Math.random() * 0.6), 1.4);
    backgroundSounds.wind.b.frequency.setTargetAtTime(f, t, 1.2);
    backgroundSounds.wind.b2.frequency.setTargetAtTime(f * 1.04, t, 1.2);
    g(backgroundSounds.lift.g, isSoundOn('lift') ? s.lift * 0.012 : 0);
  }
  // En iPhone på lydløs slukker for spillets lyd, medmindre den får at vide, at det er afspilning.
  // Er al lyd i spillet skruet ned, får man lov at beholde sin egen musik fra telefonen.
  function playWhenSilent() {
    if (!navigator.audioSession) {
      return;
    }
    try {
      navigator.audioSession.type = soundSettings.m > 0 || soundSettings.e > 0 ? 'playback' : 'ambient';
    } catch {}
  }
  // Lydens ur og det rigtige ur, sidst man rørte skærmen.
  let lastTouch = { audio: -1, real: 0 };
  // Efter et opkald eller et skift til en anden app kan lyden gå i stå, selv om den siger, at den kører.
  function wakeStuckAudio() {
    const now = performance.now();
    if (now - lastTouch.real < 1000) {
      return;
    }
    const isStuck = audioContext.currentTime === lastTouch.audio;
    lastTouch = { audio: audioContext.currentTime, real: now };
    if (isStuck) {
      const context = audioContext;
      context
        .suspend()
        .then(() => context.resume())
        .catch(() => {});
    }
  }
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    addEventListener(e, startAudio, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (!audioContext) {
      return;
    }
    document.hidden ? audioContext.suspend().catch(() => {}) : audioContext.resume().catch(() => {});
  });
  return {
    fx: playEffect,
    set: updateSurroundings,
    setVol: changeSetting,
    on: isSoundOn,
    NR: SONGS,
    _play: playBar,
    _ton: getTone,
    get nu() {
      return currentSong?.s.n || '';
    },
    get nuId() {
      return currentSong?.id;
    },
    naeste() {
      skipSong = true;
      if (audioContext) {
        const t = audioContext.currentTime;
        nextBarTime = t + 0.6;
        musicVolume.gain.cancelScheduledValues(t);
        musicVolume.gain.setTargetAtTime(0, t, 0.08);
        setTimeout(() => changeSetting(), 560);
      }
    },
    valg(k) {
      changeSetting('ej', { ...soundSettings.ej, [k]: soundSettings.ej[k] ? 0 : 1 });
      if (soundSettings.ej[k] && currentSong?.id === k) {
        this.naeste();
      }
    },
    spil(k) {
      songHistory.push(k);
      currentSong = { id: k, s: SONGS[k], b: 0, md: mood };
      currentSong.max = currentSong.s.gen
        ? currentSong.s.bars
        : [...currentSong.s.f].reduce((a, c) => a + currentSong.s[c + 'n'], 0) + 1;
      if (audioContext) {
        nextBarTime = audioContext.currentTime + 0.1;
      }
    },
    flip(k) {
      changeSetting('on', { ...soundSettings.on, [k]: isSoundOn(k) ? 0 : 1 });
      updateSurroundings(surroundings);
    },
    vol: soundSettings,
    get ac() {
      return audioContext;
    },
    get mus() {
      return musicBus;
    },
    get fxb() {
      return effectsBus;
    },
    get mood() {
      return mood;
    },
  };
})();
