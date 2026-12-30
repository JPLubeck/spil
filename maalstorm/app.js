(()=>{if(!('serviceWorker'in navigator))return;const sw=navigator.serviceWorker;let bedt=false;
const vis=w=>{if(document.getElementById('nyudg'))return;const b=document.createElement('button');b.id='nyudg';b.textContent='Ny udgave klar. Tryk for at opdatere';
b.style.cssText='position:fixed;z-index:99999;left:50%;top:calc(12px + env(safe-area-inset-top));transform:translateX(-50%);min-height:44px;padding:10px 18px;border:0;border-radius:22px;background:#111;color:#fff;font:600 15px system-ui,sans-serif;white-space:nowrap;cursor:pointer';
b.onclick=()=>{bedt=true;w.postMessage('ny')};document.body.append(b)};
sw.addEventListener('controllerchange',()=>{if(bedt)location.reload()});
sw.register('sw.js').then(r=>{if(r.waiting&&sw.controller)vis(r.waiting);r.addEventListener('updatefound',()=>{const w=r.installing;w.addEventListener('statechange',()=>{if(w.state==='installed'&&sw.controller)vis(w)})});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})}).catch(()=>{});
navigator.storage?.persist?.().catch(()=>{})})();
