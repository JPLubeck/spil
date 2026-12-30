const V='7e28f1840b',N='maalstorm-'+V,L=["./", "app.js", "body.js", "career.js", "drills.js", "engine.js", "font.css", "font/barlow-500-normal.woff2", "font/barlow-700-normal.woff2", "font/barlow-condensed-800-italic.woff2", "ikon-180.png", "ikon-192.png", "ikon-512.png", "index.html", "maal-online.js", "manifest.json", "net.js", "peerjs.min.js", "player.js", "scene.js", "three.min.js", "ui.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>c.addAll(L.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('maalstorm-')&&x!==N).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='ny')self.skipWaiting()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(caches.open(N).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
