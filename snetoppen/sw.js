const V='c76d49a0be',N='snetoppen-'+V,L=["./", "app.js", "font.css", "font/barlow-500-normal.woff2", "font/barlow-600-normal.woff2", "font/barlow-700-normal.woff2", "font/barlow-condensed-600-normal.woff2", "font/barlow-condensed-700-normal.woff2", "game.js", "ikon-180.png", "ikon-192.png", "ikon-512.png", "index.html", "manifest.json", "net.js", "peerjs.min.js", "sound.js", "style.css", "three.min.js", "world.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>c.addAll(L.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('snetoppen-')&&x!==N).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='ny')self.skipWaiting()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(caches.open(N).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
