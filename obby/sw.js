/*
  Gemmer hele spillet i browseren, så det også virker uden net.

  VIGTIGT: Når en fil i mappen obby ændres, skal VERSION have en ny værdi. Ellers ser spillerne den gamle udgave.
  Kommer der nye filer til, eller får en fil nyt navn, skal listen FILES også rettes.
*/

const VERSION = '7966c5ccaf';
const CACHE_NAME = 'obby-' + VERSION;
const FILES = [
  './',
  'app.js',
  'font.css',
  'font/fredoka-500-normal.woff2',
  'font/fredoka-600-normal.woff2',
  'font/fredoka-700-normal.woff2',
  'ikon-180.png',
  'ikon-192.png',
  'ikon-512.png',
  'index.html',
  'js/01-grundlag.js',
  'js/02-banebygning.js',
  'js/03-baner-1-14.js',
  'js/04-banemoduler.js',
  'js/05-baner-15-50.js',
  'js/06-legeplads.js',
  'js/07-samarbejdsbaner.js',
  'js/08-krystalbaner.js',
  'js/08a-svaere-moduler.js',
  'js/09-verdener.js',
  'js/10-byggedele.js',
  'js/11-skyer-og-pynt.js',
  'js/12-figur.js',
  'js/13-lyd-og-musik.js',
  'js/14-spiltilstand.js',
  'js/15-fysik.js',
  'js/16-styring.js',
  'js/17-toej.js',
  'js/18-banevaerksted.js',
  'js/19-verdener-og-banevalg.js',
  'js/20-butik.js',
  'js/21-lydknapper.js',
  'js/22-multiplayer.js',
  'js/23-hjaelp.js',
  'js/24-tastevalg.js',
  'js/25-lobby.js',
  'js/25a-gem-online.js',
  'js/26-tegning.js',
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
          names.filter((name) => name.startsWith('obby-') && name !== CACHE_NAME).map((name) => caches.delete(name)),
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
