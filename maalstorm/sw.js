/*
  Gemmer hele spillet i browseren, så det også virker uden net.

  VIGTIGT: Når en fil i mappen maalstorm ændres, skal VERSION have en ny værdi. Ellers ser spillerne den gamle udgave.
  Kommer der nye filer til, eller får en fil nyt navn, skal listen FILES også rettes.
*/

const VERSION = 'af2cff2565';
const CACHE_NAME = 'maalstorm-' + VERSION;
const FILES = [
  './',
  'app.js',
  'body.js',
  'font.css',
  'font/barlow-500-normal.woff2',
  'font/barlow-700-normal.woff2',
  'font/barlow-condensed-800-italic.woff2',
  'ikon-180.png',
  'ikon-192.png',
  'ikon-512.png',
  'index.html',
  'js/01-hold-og-spillere.js',
  'js/02-gem-og-hent.js',
  'js/03-kampens-hold-og-lyd.js',
  'js/04-kamp.js',
  'js/05-kampens-skridt.js',
  'js/06-straffespark.js',
  'js/07-stadion.js',
  'js/08-kampen-i-3d.js',
  'js/09-spillerfigur.js',
  'js/10-karriere-grundlag.js',
  'js/11-karriere-saeson.js',
  'js/12-klubbens-sider.js',
  'js/13-klubbens-knapper.js',
  'js/14-gemte-karrierer-og-hjaelp.js',
  'js/15-oevelser.js',
  'js/16-kamp-paa-to-skaerme.js',
  'js/17-styring.js',
  'js/18-kampskaerm.js',
  'js/19-menu-og-taster.js',
  'js/20-mit-hold.js',
  'js/20a-gem-online.js',
  'js/21-start.js',
  'manifest.json',
  'online.js',
  'peerjs.min.js',
  'rum.js',
  'style.css',
  'synk.js',
  'three.min.js',
];

// En ny udgave henter alle filer på én gang.
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))),
  ),
);

// Når den nye udgave tager over, slettes de gamle udgaver af dette spil. De andre spil røres ikke.
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => name.startsWith('maalstorm-') && name !== CACHE_NAME).map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);

// app.js sender "ny", når spilleren trykker på knappen "Ny udgave klar".
self.addEventListener('message', (e) => {
  if (e.data === 'ny') {
    self.skipWaiting();
  }
});

// Brug den gemte fil, hvis den findes. Ellers hentes den på nettet.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) {
    return;
  }
  e.respondWith(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.match(e.request, { ignoreSearch: true }))
      .then((saved) => saved || fetch(e.request)),
  );
});
