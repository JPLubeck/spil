/*
  Knapperne, der slår lyd og musik til og fra.
*/

// Tegner ikonerne for lyd og musik.
const updateSoundIcons = () => {
  const x = 'M17 9l5 6M22 9l-5 6';
  const st = 'fill="none" stroke="#2b1a5a" stroke-width="2.2" stroke-linecap="round"';
  byId('snd').innerHTML =
    '<svg viewBox="0 0 24 24" fill="#2b1a5a">' +
    `<path d="M3 9v6h4l6 5V4L7 9z"/><path d="${muted ? x : 'M16 8.5q3 3.5 0 7M18.5 6q5 6 0 12'}" ${st}/>` +
    '</svg>';
  byId('mus').innerHTML =
    '<svg viewBox="0 0 24 24" fill="#2b1a5a">' +
    '<path d="M9 18V5l11-2v13" fill="none" stroke="#2b1a5a" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<ellipse cx="6.5" cy="18" rx="3.4" ry="2.7"/>' +
    `<ellipse cx="17.5" cy="16" rx="3.4" ry="2.7"/>${musicOff ? '<path d="M3 3l18 18" stroke="#ff2d5e" stroke-width="3.4" stroke-linecap="round"/>' : ''}</svg>`;
  byId('snd').setAttribute('aria-pressed', !muted);
  byId('mus').setAttribute('aria-pressed', !musicOff);
};

updateSoundIcons();

byId('snd').onclick = (e) => {
  muted = !muted;
  store.set('mute', muted);
  store.set('nosong', musicOff);
  updateSoundIcons();
  sounds.click();
  e.currentTarget.blur();
};

byId('mus').onclick = (e) => {
  musicOff = !musicOff;
  store.set('nosong', musicOff);
  updateSoundIcons();
  e.currentTarget.blur();
};
