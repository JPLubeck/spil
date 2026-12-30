const V='632ed3d845',N='obby-'+V,L=["./", "app.js", "font.css", "font/fredoka-500-normal.woff2", "font/fredoka-600-normal.woff2", "font/fredoka-700-normal.woff2", "ikon-180.png", "ikon-192.png", "ikon-512.png", "index.html", "manifest.json", "peerjs.min.js", "rum.js", "three.min.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>c.addAll(L.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('obby-')&&x!==N).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='ny')self.skipWaiting()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(caches.open(N).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
