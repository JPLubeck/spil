/*
  Lydeffekter og musik. Alt bliver lavet af browseren, så der er ingen lydfiler.
*/

let audioContext = null;
let muted = store.get('mute', false);
let musicOff = store.get('nosong', store.get('mute', false));
let songBeat = 0;
let nextNoteTime = 0;
let noiseBuffer = null;

// Browseren tillader først lyd, når man har trykket på noget.
function startAudio() {
  if (!audioContext) {
    try {
      audioContext = new (window.AudioContext || webkitAudioContext)();
      noiseBuffer = audioContext.createBuffer(1, audioContext.sampleRate * 0.5, audioContext.sampleRate);
      const d = noiseBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = Math.random() * 2 - 1;
      }
    } catch {}
  }
  if (audioContext?.state === 'suspended') {
    audioContext.resume();
  }
}

addEventListener('pointerdown', startAudio, true);

addEventListener('keydown', startAudio, true);

// Spiller én tone.
function playTone(frequency, duration, options) {
  const startTime = audioContext.currentTime + Math.max(0, options.at || 0);
  const volume = audioContext.createGain();
  const oscillator = audioContext.createOscillator();
  oscillator.type = options.w || 'triangle';
  oscillator.frequency.setValueAtTime(frequency, startTime);
  if (options.to) {
    oscillator.frequency.exponentialRampToValueAtTime(options.to, startTime + duration);
  }
  volume.gain.setValueAtTime(0.0001, startTime);
  volume.gain.exponentialRampToValueAtTime(options.v || 0.15, startTime + 0.008);
  volume.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);
  oscillator.connect(volume).connect(audioContext.destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.02);
}

// Spiller et sus eller trommeslag.
function playNoise(duration, options) {
  const startTime = audioContext.currentTime + Math.max(0, options.at || 0);
  const noise = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const volume = audioContext.createGain();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  filter.type = options.k || 'bandpass';
  filter.frequency.setValueAtTime(options.f || 1200, startTime);
  if (options.to) {
    filter.frequency.exponentialRampToValueAtTime(options.to, startTime + duration);
  }
  volume.gain.setValueAtTime(options.v || 0.1, startTime);
  volume.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);
  noise.connect(filter).connect(volume).connect(audioContext.destination);
  noise.start(startTime);
  noise.stop(startTime + duration);
}

const playNote = (frequency, duration = 0.15, options = {}) => {
  if (audioContext && !muted) {
    playTone(frequency, duration, options);
  }
};

const playWhoosh = (duration, options) => {
  if (audioContext && !muted) {
    playNoise(duration, options);
  }
};

// Spiller flere toner efter hinanden.
const playSequence = (a, g, d, v) => a.forEach((f, i) => playNote(f, d, { at: i * g, v }));

// Alle lydeffekterne.
const sounds = {
  jump: () => playNote(330, 0.16, { to: 640, v: 0.1 }),
  bounce: () => {
    playNote(180, 0.38, { to: 920, v: 0.17 });
    playNote(90, 0.12, { v: 0.15 });
  },
  star: () => {
    playSequence([880, 1175, 1568], 0.06, 0.18, 0.1);
    playNote(3136, 0.25, { at: 0.16, v: 0.03, w: 'sine' });
  },
  cp: () => playSequence([523, 659, 784, 1047], 0.09, 0.24, 0.13),
  fall: () => {
    playNote(620, 0.5, { to: 80, v: 0.13 });
    playWhoosh(0.45, { f: 1800, to: 300, v: 0.08 });
  },
  hit: () => {
    playNote(160, 0.2, { to: 70, w: 'square', v: 0.07 });
    playWhoosh(0.12, { f: 700, v: 0.18 });
  },
  boost: () => {
    playNote(220, 0.5, { to: 1200, w: 'sawtooth', v: 0.04 });
    playWhoosh(0.5, { f: 400, to: 3500, v: 0.12 });
  },
  win: () => {
    playSequence([523, 659, 784, 1047, 784, 1047, 1319], 0.14, 0.4, 0.15);
    for (let i = 0; i < 6; i++) {
      playWhoosh(0.25, { at: 1 + i * 0.18, f: 900 + i * 300, v: 0.08 });
    }
  },
  step: () => playWhoosh(0.045, { f: 500 + Math.random() * 300, v: 0.05 }),
  land: () => {
    playNote(130, 0.09, { to: 70, v: 0.12 });
    playWhoosh(0.06, { f: 400, v: 0.07 });
  },
  click: () => playNote(720, 0.06, { to: 980, v: 0.07 }),
  buy: () => {
    playSequence([784, 988, 1319, 1568], 0.07, 0.25, 0.12);
    playWhoosh(0.12, { at: 0.02, f: 6000, v: 0.05 });
  },
  no: () => playSequence([260, 200], 0.12, 0.16, 0.1),
  pop: () => playNote(900, 0.09, { to: 300, v: 0.06 }),
  wind: () => playWhoosh(0.4, { f: 700, to: 1500, v: 0.05 }),
};

// Den første melodi: ét tal for hver ottendedel. Tallet er tonen, og 0 er en pause
const MELODY_A = [
  76, 0, 79, 76, 0, 72, 74, 0, 74, 0, 79, 74, 0, 71, 74, 0, 72, 0, 76, 81, 0, 79, 76, 0, 77, 0, 76, 74, 0, 72,
  74, 0, 76, 0, 79, 84, 0, 83, 79, 0, 79, 0, 77, 76, 0, 74, 71, 0, 72, 74, 76, 77, 0, 81, 79, 77, 79, 0, 0,
  74, 76, 77, 79, 0,
];

const MELODY_B = [
  81, 81, 0, 79, 76, 0, 72, 0, 77, 77, 0, 76, 72, 0, 69, 0, 76, 76, 0, 79, 84, 0, 79, 0, 74, 76, 77, 74, 71,
  0, 67, 0, 81, 81, 0, 84, 81, 0, 76, 0, 77, 79, 81, 77, 0, 72, 0, 0, 79, 0, 79, 81, 83, 0, 79, 0, 84, 0, 0,
  79, 84, 0, 0, 0,
];

const FIRST_MELODY = [...MELODY_A, ...MELODY_B];

const FIRST_CHORDS = [
  [48, 64, 67],
  [43, 62, 67],
  [45, 60, 64],
  [41, 60, 65],
  [48, 64, 67],
  [43, 62, 67],
  [41, 60, 65],
  [43, 62, 65],
  [45, 60, 64],
  [41, 60, 65],
  [48, 64, 67],
  [43, 62, 67],
  [45, 60, 64],
  [41, 60, 65],
  [43, 62, 65],
  [48, 64, 67],
];

// Omregner et nodenummer til en tone.
const midiToHertz = (midiNote) => 440 * 2 ** ((midiNote - 69) / 12);

// Laver fx "Am" om til toner.
const parseChord = (n) => {
  const r = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }[
    n.replace('m', '')
  ];
  const m = n.endsWith('m');
  const b = 36 + (r < 5 ? r + 12 : r);
  return [
    b,
    ...[0, m ? 3 : 4, 7].map((q) => {
      let v = 60 + r + q;
      while (v > 68) {
        v -= 12;
      }
      return v;
    }),
  ];
};

// Gør en sang klar til afspilning.
const makeSong = (n, o) => ({
  n,
  E: 0.21,
  w: 'square',
  v: 0.05,
  d: 1,
  ...o,
  c: o.c.split(' ').map(parseChord),
});

// Sangene: n = navn, E = tempo, c = akkorder, m = melodi.
const SONGS = [
  {
    n: 'Himmelhop',
    E: 0.214,
    w: 'square',
    v: 0.05,
    d: 1,
    m: FIRST_MELODY,
    c: FIRST_CHORDS.map((c) => [c[0], c[1], c[2]]),
  },
  makeSong('Solnedgangsvisen', {
    E: 0.235,
    w: 'triangle',
    v: 0.1,
    d: 3,
    c: 'G Em C D G Em Am D Em C G D C D G G',
    m: [
      71, 0, 74, 0, 79, 78, 74, 0, 76, 0, 71, 0, 67, 0, 0, 0, 72, 74, 76, 0, 79, 0, 76, 0, 74, 0, 0, 69, 71,
      72, 74, 0, 71, 0, 74, 0, 79, 81, 83, 0, 79, 0, 76, 0, 71, 0, 0, 0, 72, 0, 71, 69, 72, 0, 76, 0, 74, 0,
      78, 0, 81, 0, 0, 0, 83, 0, 79, 0, 76, 0, 79, 0, 84, 83, 79, 0, 76, 0, 0, 0, 74, 0, 79, 0, 83, 0, 79, 74,
      78, 0, 76, 74, 69, 0, 0, 0, 76, 79, 84, 0, 83, 0, 79, 0, 81, 78, 74, 0, 78, 0, 81, 0, 79, 0, 0, 74, 71,
      0, 74, 0, 67, 0, 0, 0, 0, 0, 0, 0,
    ],
  }),
  makeSong('Rumvalsen', {
    E: 0.27,
    w: 'sine',
    v: 0.14,
    d: 0,
    ar: 1,
    c: 'Am F C G Am F Dm E F G Em Am Dm F E E',
    m: [
      76, 0, 0, 0, 72, 0, 69, 0, 81, 0, 0, 79, 77, 0, 0, 0, 76, 0, 0, 0, 79, 0, 84, 0, 83, 0, 0, 0, 0, 0, 79,
      0, 81, 0, 0, 0, 76, 0, 72, 0, 77, 0, 0, 76, 72, 0, 0, 0, 74, 0, 77, 0, 81, 0, 0, 0, 80, 0, 0, 0, 76, 0,
      0, 0, 84, 0, 0, 81, 77, 0, 0, 0, 83, 0, 0, 79, 74, 0, 0, 0, 79, 0, 0, 0, 83, 0, 79, 0, 81, 0, 0, 0, 0,
      0, 0, 0, 77, 0, 74, 0, 81, 0, 77, 0, 84, 0, 0, 0, 81, 0, 0, 0, 83, 0, 0, 0, 80, 0, 0, 0, 76, 0, 0, 0, 0,
      0, 0, 0,
    ],
  }),
  makeSong('Boblebossa', {
    E: 0.2,
    w: 'triangle',
    v: 0.11,
    d: 4,
    c: 'F Dm Gm C F Dm Bb C Am Dm Gm C Bb C F F',
    m: [
      72, 0, 0, 69, 0, 0, 72, 0, 74, 0, 0, 72, 0, 69, 0, 0, 70, 0, 0, 74, 0, 0, 79, 0, 76, 0, 0, 72, 0, 0, 0,
      0, 77, 0, 0, 76, 0, 0, 72, 0, 74, 0, 0, 69, 0, 65, 0, 0, 70, 0, 74, 0, 77, 0, 0, 79, 0, 76, 0, 72, 0, 0,
      0, 0, 76, 0, 0, 72, 0, 0, 76, 0, 77, 0, 0, 74, 0, 69, 0, 0, 79, 0, 0, 77, 0, 0, 74, 0, 72, 0, 0, 76, 0,
      79, 0, 0, 82, 0, 0, 79, 0, 0, 74, 0, 76, 0, 0, 79, 0, 82, 0, 0, 81, 0, 0, 77, 0, 0, 72, 0, 77, 0, 0, 0,
      0, 0, 0, 0,
    ],
  }),
  makeSong('Slikpolkaen', {
    E: 0.165,
    v: 0.045,
    d: 5,
    c: 'C C F C G G C G C C F F G G C C',
    m: [
      79, 76, 72, 76, 79, 0, 79, 0, 84, 83, 84, 79, 76, 0, 0, 0, 81, 77, 72, 77, 81, 0, 81, 0, 79, 76, 79, 76,
      72, 0, 0, 0, 74, 79, 83, 79, 74, 0, 74, 0, 77, 76, 74, 71, 67, 0, 0, 0, 72, 74, 76, 77, 79, 0, 76, 0,
      74, 0, 79, 0, 0, 0, 0, 0, 84, 0, 84, 83, 84, 0, 79, 0, 76, 79, 76, 72, 76, 0, 0, 0, 81, 0, 81, 79, 81,
      0, 77, 0, 72, 77, 81, 84, 81, 0, 0, 0, 83, 81, 79, 77, 74, 0, 79, 0, 71, 74, 77, 79, 83, 0, 0, 0, 84,
      79, 76, 79, 72, 0, 76, 0, 72, 0, 72, 0, 0, 0, 0, 0,
    ],
  }),
  makeSong('Vulkantrommen', {
    E: 0.185,
    w: 'sawtooth',
    v: 0.036,
    d: 2,
    c: 'Dm Dm Bb C Dm Dm Gm A Bb C Dm Dm Gm Bb A A',
    m: [
      74, 0, 0, 74, 77, 0, 74, 0, 81, 0, 79, 77, 74, 0, 0, 0, 77, 0, 0, 77, 82, 0, 77, 0, 79, 0, 76, 0, 72, 0,
      0, 0, 74, 0, 0, 74, 77, 0, 81, 0, 86, 0, 84, 81, 77, 0, 0, 0, 79, 0, 82, 0, 86, 0, 82, 79, 81, 0, 0, 76,
      73, 0, 0, 0, 82, 0, 0, 81, 77, 0, 74, 0, 84, 0, 0, 82, 79, 0, 76, 0, 81, 0, 77, 0, 74, 0, 77, 81, 86, 0,
      0, 0, 0, 0, 0, 0, 79, 0, 82, 79, 74, 0, 79, 0, 77, 0, 82, 77, 74, 0, 77, 0, 76, 0, 0, 73, 76, 0, 81, 0,
      69, 0, 0, 0, 0, 0, 0, 0,
    ],
  }),
  makeSong('Junglegroovet', {
    E: 0.195,
    w: 'square',
    v: 0.045,
    d: 2,
    c: 'G F G F C G F G Em C Em D C F D D',
    m: [
      67, 0, 71, 74, 0, 71, 74, 0, 77, 0, 74, 72, 0, 69, 0, 0, 67, 0, 71, 74, 0, 79, 74, 0, 72, 0, 69, 0, 65,
      0, 0, 0, 76, 0, 72, 76, 0, 79, 76, 0, 74, 0, 71, 74, 0, 67, 0, 0, 69, 0, 72, 77, 0, 76, 72, 0, 74, 71,
      67, 0, 0, 0, 0, 0, 79, 0, 76, 71, 0, 76, 79, 0, 84, 0, 79, 76, 0, 72, 0, 0, 83, 0, 79, 76, 0, 79, 71, 0,
      78, 0, 74, 69, 0, 74, 0, 0, 76, 79, 84, 0, 79, 0, 76, 0, 77, 81, 84, 0, 81, 0, 77, 0, 78, 0, 81, 0, 74,
      0, 78, 0, 74, 0, 0, 0, 0, 0, 0, 0,
    ],
  }),
  makeSong('Spøgelsestangoen', {
    E: 0.22,
    w: 'square',
    v: 0.045,
    d: 4,
    c: 'Am E Am Dm Am F E Am Dm Am E Am Dm Am E Am',
    m: [
      69, 0, 0, 72, 76, 0, 72, 0, 71, 0, 68, 0, 64, 0, 0, 0, 69, 71, 72, 0, 76, 0, 81, 0, 77, 0, 0, 76, 74, 0,
      0, 0, 76, 0, 0, 72, 69, 0, 72, 0, 77, 0, 76, 0, 72, 0, 69, 0, 68, 0, 71, 0, 74, 0, 71, 68, 69, 0, 0, 0,
      0, 0, 0, 0, 77, 0, 0, 81, 86, 0, 81, 0, 84, 0, 83, 81, 76, 0, 0, 0, 80, 0, 83, 0, 86, 0, 83, 80, 81, 0,
      0, 76, 72, 0, 0, 0, 77, 76, 74, 0, 81, 0, 77, 0, 76, 74, 72, 0, 69, 0, 72, 0, 71, 0, 0, 74, 68, 0, 71,
      0, 69, 0, 0, 0, 57, 0, 0, 0,
    ],
  }),
  makeSong('Vennesangen', {
    E: 0.2,
    v: 0.048,
    d: 1,
    c: 'F Bb F C Dm Bb C F Bb C Am Dm Bb C F F',
    m: [
      72, 0, 77, 0, 81, 0, 77, 72, 74, 0, 77, 0, 82, 0, 0, 0, 81, 79, 77, 0, 72, 0, 77, 0, 79, 0, 0, 0, 0, 0,
      72, 0, 74, 0, 77, 0, 81, 0, 82, 81, 79, 0, 77, 0, 74, 0, 0, 0, 76, 0, 79, 0, 82, 0, 79, 76, 77, 0, 0, 0,
      0, 0, 0, 0, 82, 82, 0, 81, 79, 0, 77, 0, 79, 79, 0, 77, 76, 0, 72, 0, 76, 0, 81, 0, 84, 0, 81, 0, 77, 0,
      74, 0, 69, 0, 0, 0, 74, 0, 77, 79, 82, 0, 86, 0, 84, 0, 82, 0, 79, 0, 76, 0, 77, 0, 81, 0, 77, 0, 72, 0,
      77, 0, 0, 0, 0, 0, 0, 0,
    ],
  }),
  makeSong('Byggevisen', {
    E: 0.23,
    w: 'triangle',
    v: 0.1,
    d: 3,
    c: 'D G D A D Bm G A G A Gbm Bm G A D D',
    m: [
      74, 0, 78, 0, 81, 0, 0, 78, 79, 0, 74, 0, 71, 0, 0, 0, 78, 0, 81, 0, 86, 0, 81, 0, 76, 0, 0, 0, 73, 0,
      69, 0, 74, 76, 78, 0, 81, 0, 78, 0, 78, 0, 74, 0, 71, 0, 0, 0, 79, 0, 78, 76, 74, 0, 71, 0, 76, 0, 0, 0,
      0, 0, 0, 0, 83, 0, 79, 0, 74, 0, 79, 0, 81, 0, 76, 0, 73, 0, 76, 0, 81, 0, 78, 0, 73, 0, 0, 0, 78, 0,
      74, 0, 71, 0, 74, 0, 79, 81, 83, 0, 79, 0, 74, 0, 76, 0, 81, 0, 85, 0, 81, 0, 86, 0, 0, 0, 78, 0, 81, 0,
      74, 0, 0, 0, 0, 0, 0, 0,
    ],
  }),
  makeSong('Krystaldrømmen', {
    E: 0.25,
    w: 'sine',
    v: 0.12,
    d: 0,
    ar: 1,
    c: 'E B Dbm A E B A A Dbm Ab A E Gbm A B B',
    m: [
      83, 0, 0, 0, 80, 0, 76, 0, 78, 0, 0, 0, 75, 0, 71, 0, 76, 0, 80, 0, 85, 0, 0, 0, 81, 0, 0, 80, 76, 0, 0,
      0, 83, 0, 88, 0, 87, 0, 83, 0, 78, 0, 83, 0, 75, 0, 0, 0, 76, 0, 73, 0, 81, 0, 76, 0, 73, 0, 0, 0, 0, 0,
      0, 0, 85, 0, 0, 0, 80, 0, 85, 0, 84, 0, 0, 0, 80, 0, 75, 0, 81, 0, 85, 0, 88, 0, 85, 0, 83, 0, 0, 0, 80,
      0, 0, 0, 81, 0, 78, 0, 85, 0, 81, 0, 88, 0, 85, 0, 81, 0, 0, 0, 83, 0, 87, 0, 78, 0, 83, 0, 71, 0, 0, 0,
      0, 0, 0, 0,
    ],
  }),
];

let chosenSong = store.get('song', -1);
let playingSong = -1;

if (!(chosenSong >= -1 && chosenSong < SONGS.length)) {
  chosenSong = -1;
}

// Finder den sang, der passer til det sted, man er.
const songForNow = () =>
  chosenSong >= 0
    ? chosenSong
    : crystalCourse
      ? 10
      : mode === 'edit' || mode === 'builds'
        ? 9
        : world >= 0
          ? world === OWN_WORLD
            ? WORLDS[OWN_WORLD].th < 0
              ? 0
              : [2, 3, 4, 5, 6, 7][WORLDS[OWN_WORLD].th]
            : [2, 3, 4, 5, 6, 7][world]
          : multiplayer && !multiplayer.norm
            ? 8
            : activePark
              ? 6
              : mode === 'menu' || mode === 'worlds'
                ? 0
                : [0, 1, 3, 2, 8][Math.min(4, Math.floor(courseIndex / 10))];

const updateSongButtons = () =>
  document
    .querySelectorAll('.sg')
    .forEach((b) => (b.textContent = 'Sang: ' + (chosenSong < 0 ? 'Skifter selv' : SONGS[chosenSong].n)));

// Spiller de næste toner lige før, de skal høres.
function playMusic() {
  if (!audioContext || musicOff || audioContext.state !== 'running') {
    return;
  }
  const now = audioContext.currentTime;
  const songNumber = songForNow();
  const song = SONGS[songNumber];
  const loudness = mode === 'play' || mode === 'co' ? 1 : 0.75;
  if (songNumber !== playingSong) {
    playingSong = songNumber;
    songBeat = 0;
    nextNoteTime = now + 0.12;
  }
  if (nextNoteTime < now - 0.4) {
    nextNoteTime = now + 0.05;
  }
  while (nextNoteTime < now + 0.15) {
    const delay = nextNoteTime - now;
    const position = songBeat % song.m.length;
    const eighth = position % 8;
    const barChord = song.c[(position >> 3) % song.c.length];
    const melodyNote = song.m[position];
    if (melodyNote) {
      const frequency = midiToHertz(melodyNote);
      if (song.w === 'sine') {
        playTone(frequency, 0.75, { at: delay, v: song.v * loudness, w: 'sine' });
        playTone(frequency * 2, 0.3, { at: delay, v: 0.02 * loudness, w: 'sine' });
      } else {
        playTone(frequency, 0.27, { at: delay, v: song.v * loudness, w: song.w });
        playTone(frequency, 0.3, { at: delay, v: 0.05 * loudness });
        if (position >= song.m.length / 2) {
          playTone(frequency / 2, 0.24, { at: delay, v: 0.025 * loudness });
        }
      }
    }
    const upperNotes = barChord.slice(1);
    const bassFrequency = midiToHertz(barChord[0]);
    if (song.ar) {
      playTone(midiToHertz(upperNotes[[0, 1, 2, 1][eighth % 4] % upperNotes.length]), 0.4, {
        at: delay,
        v: 0.035 * loudness,
        w: 'triangle',
      });
      if (eighth === 0) {
        playTone(bassFrequency, 1.4, { at: delay, v: 0.12 * loudness, w: 'sine' });
      }
    } else {
      const bassBeats = { 1: [0, 3, 6], 2: [0, 2, 3, 6], 3: [0, 4], 4: [0, 3, 4], 5: [0, 4] }[song.d];
      if (bassBeats.includes(eighth)) {
        playTone(
          song.d === 5 && eighth === 4 ? bassFrequency * 1.5 : bassFrequency,
          song.d === 3 ? 0.5 : 0.28,
          { at: delay, v: 0.13 * loudness },
        );
      }
      if (
        song.d === 3
          ? eighth % 4 === 2
          : song.d === 4
            ? eighth === 2 || eighth === 5 || eighth === 7
            : eighth % 2
      ) {
        for (const m of upperNotes) {
          playTone(midiToHertz(m), song.d === 3 ? 0.3 : 0.12, { at: delay, v: 0.03 * loudness });
        }
      }
    }
    if (song.d && song.d !== 3) {
      if (song.d === 2 ? eighth === 0 || eighth === 3 || eighth === 6 : eighth === 0 || eighth === 4) {
        playTone(song.d === 2 ? 170 : 140, 0.14, { at: delay, to: 45, v: 0.19 * loudness, w: 'sine' });
      }
      if (song.d === 2 ? eighth === 2 || eighth === 5 || eighth === 7 : eighth === 2 || eighth === 6) {
        playNoise(song.d === 4 ? 0.05 : 0.1, {
          at: delay,
          f: song.d === 2 ? 900 : 1900,
          v: 0.065 * loudness,
        });
      }
      playNoise(0.03, { at: delay, k: 'highpass', f: 7000, v: (eighth % 2 ? 0.032 : 0.018) * loudness });
    } else if (song.d === 3 && eighth % 4 === 2) {
      playNoise(0.05, { at: delay, k: 'highpass', f: 5000, v: 0.022 * loudness });
    }
    nextNoteTime += song.E;
    songBeat++;
  }
}
