/*
  Gemmer hele spillet i browseren, så det også virker uden net.

  VIGTIGT: Når en fil i mappen snetoppen ændres, skal VERSION have en ny værdi. Ellers ser spillerne den gamle udgave.
  Kommer der nye filer til, eller får en fil nyt navn, skal listen FILES også rettes.
*/

const VERSION = 'dd2aaff745';
const CACHE_NAME = 'snetoppen-' + VERSION;
const FILES = [
  './',
  'app.js',
  'font.css',
  'font/barlow-500-normal.woff2',
  'font/barlow-600-normal.woff2',
  'font/barlow-700-normal.woff2',
  'font/barlow-condensed-600-normal.woff2',
  'font/barlow-condensed-700-normal.woff2',
  'ikon-180.png',
  'ikon-192.png',
  'ikon-512.png',
  'index.html',
  'js/01-lyd.js',
  'js/02-verden-og-lys.js',
  'js/03-modelbygger.js',
  'js/04-bygninger.js',
  'js/05-terraen.js',
  'js/06-loejper.js',
  'js/06a-samlingspladser.js',
  'js/07-veje-hop-og-pynt.js',
  'js/07a-gadehjoerner.js',
  'js/07b-broer-og-tunneler.js',
  'js/08-figurer.js',
  'js/09-lifte-og-kamera.js',
  'js/10-grundtal-og-vejr.js',
  'js/11-saeson-og-sne.js',
  'js/12-baner-og-medaljer.js',
  'js/13-offpiste-og-laviner.js',
  'js/14-penge-og-ruter.js',
  'js/15-veje-net-og-ansatte.js',
  'js/16-jord-og-byggeri.js',
  'js/17-gaester.js',
  'js/18-reklame-og-foelg-gaest.js',
  'js/19-pistemaskiner-rival-og-show.js',
  'js/19a-pistegarage.js',
  'js/20-trafik.js',
  'js/21-dyr-og-sommer.js',
  'js/22-kendte-gaester.js',
  'js/23-gaa-og-besoege.js',
  'js/24-skihold-og-valg.js',
  'js/25-gaesternes-bevaegelser.js',
  'js/26-redning.js',
  'js/27-lifte-og-dagens-gang.js',
  'js/28-pynt-og-liv-i-byen.js',
  'js/29-oensker-og-skilte.js',
  'js/30-lys-og-billede.js',
  'js/31-byggevaerktoej.js',
  'js/32-hoejdekort.js',
  'js/33-byg-tjek.js',
  'js/34-tegn-og-byg.js',
  'js/35-fingre-og-mus.js',
  'js/36-staevner-og-ol.js',
  'js/37-loeb-regler.js',
  'js/38-loeb-i-gang.js',
  'js/39-loeber-taet-paa.js',
  'js/40-panel-dele.js',
  'js/41-byg-menu.js',
  'js/42-paneler.js',
  'js/42a-forklaringer.js',
  'js/42b-panel-oplysninger.js',
  'js/43-panel-knapper.js',
  'js/44-gem-og-hent.js',
  'js/44a-online-gem.js',
  'js/45-menu.js',
  'js/46-motor-og-grafik.js',
  'js/47-spil-sammen.js',
  'manifest.json',
  'online.js',
  'peerjs.min.js',
  'rum.js',
  'style.css',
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
          names.filter((name) => name.startsWith('snetoppen-') && name !== CACHE_NAME).map((name) => caches.delete(name)),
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
