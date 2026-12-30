/*
  Holdene til en kamp, valg af trøjer og alle lyde. Lydene bliver lavet i browseren, så der er ingen lydfiler.
*/

const myStartingEleven = () => state.sq.slice(0, 11);

// Har spilleren en særlig evne?.
const hasSpecial = (p, k) => !!(p.who.sp && p.who.sp.includes(k));

// Laver et helt modstanderhold.
function rivalSquad(f, stars) {
  const ty = [
    'Målmand',
    'Mur',
    'Mur',
    'Mur',
    'Mur',
    'Playmaker',
    'Allround',
    'Playmaker',
    'Lynhurtig',
    'Skarpskytte',
    'Lynhurtig',
  ];
  return ty.map((t, i) => {
    const p = generatePlayer(t, f);
    p.no = i + 1;
    if (stars && i > 7) {
      p.n = stars[i - 8] || p.n;
    }
    return p;
  });
}

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// Hvor forskellige to farver er.
const colorDistance = (a, b) => {
  a = hexToRgb(a);
  b = hexToRgb(b);
  return distance(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
};
let kitsInPlay;

// Vælger trøjer, så de to hold ikke ligner hinanden.
function chooseKits(u = state.t[1]) {
  const h = state.t[0];
  kitsInPlay = [h, colorDistance(h.a, u.a) < 110 ? { ...u, a: u.b, b: u.a } : u];
  if (colorDistance(kitsInPlay[1].a, h.a) < 110) {
    kitsInPlay[1] = { ...u, a: colorDistance(h.a, '#ffffff') < 200 ? '#1b4fd8' : '#ffffff' };
  }
}

const shortTeamName = (n) => (n.replace(/\s/g, '') || 'HOLD').slice(0, 3).toUpperCase();

// Lyd
let audioContext;
let crowdGain;

// Starter lyden og publikums sus. Browseren tillader det først efter et klik.
function startAudio() {
  if (!state.snd) {
    return;
  }
  try {
    if (!audioContext) {
      audioContext = new (window.AudioContext || webkitAudioContext)();
      const b = audioContext.createBuffer(1, audioContext.sampleRate * 2, audioContext.sampleRate);
      const d = b.getChannelData(0);
      let l = 0;
      for (let i = 0; i < d.length; i++) {
        d[i] = l = l * 0.96 + (random() * 2 - 1) * 0.04;
      }
      const s = audioContext.createBufferSource();
      s.buffer = b;
      s.loop = true;
      crowdGain = audioContext.createGain();
      crowdGain.gain.value = 0.25;
      s.connect(crowdGain).connect(audioContext.destination);
      s.start();
    }
    audioContext.resume();
  } catch (e) {
    audioContext = null;
  }
}

// Spiller en enkelt tone.
function playTone(f, t, v = 0.15, type = 'sine', to = f) {
  if (!audioContext || !state.snd || (match && match.demo && !penalty)) {
    return;
  }
  const o = audioContext.createOscillator();
  const g = audioContext.createGain();
  const n = audioContext.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(f, n);
  o.frequency.exponentialRampToValueAtTime(to, n + t);
  g.gain.setValueAtTime(v, n);
  g.gain.exponentialRampToValueAtTime(0.001, n + t);
  o.connect(g).connect(audioContext.destination);
  o.start();
  o.stop(n + t);
}

const playKickSound = () => playTone(170, 0.12, 0.4, 'sine', 60);
const playWhistle = () => {
  playTone(2300, 0.35, 0.06, 'square', 2150);
};

function playCheer() {
  if (crowdGain && state.snd && !(match && match.demo && !penalty)) {
    const g = crowdGain.gain;
    const n = audioContext.currentTime;
    g.cancelScheduledValues(n);
    g.setValueAtTime(1.6, n);
    g.linearRampToValueAtTime(0.25, n + 3);
  }
}
