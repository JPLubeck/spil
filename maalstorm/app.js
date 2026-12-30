/*
  Gør spillet til en app, der kan bruges uden net, og siger til, når der er kommet en ny udgave.
*/

(() => {
  if (!('serviceWorker' in navigator)) {
    return;
  }
  const serviceWorker = navigator.serviceWorker;
  let askedForUpdate = false;
  // Viser knappen "Ny udgave klar".
  const showUpdateButton = (w) => {
    if (document.getElementById('nyudg')) {
      return;
    }
    const b = document.createElement('button');
    b.id = 'nyudg';
    b.textContent = 'Ny udgave klar. Tryk for at opdatere';
    b.style.cssText =
      'position:fixed;z-index:99999;left:50%;top:calc(12px + env(safe-area-inset-top));' +
      'transform:translateX(-50%);min-height:44px;padding:10px 18px;border:0;border-radius:22px;' +
      'background:#111;color:#fff;font:600 15px system-ui,sans-serif;white-space:nowrap;' +
      'cursor:pointer';
    b.onclick = () => {
      askedForUpdate = true;
      w.postMessage('ny');
    };
    document.body.append(b);
  };
  serviceWorker.addEventListener('controllerchange', () => {
    if (askedForUpdate) {
      location.reload();
    }
  });
  serviceWorker
    .register('sw.js')
    .then((r) => {
      if (r.waiting && serviceWorker.controller) {
        showUpdateButton(r.waiting);
      }
      r.addEventListener('updatefound', () => {
        const w = r.installing;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && serviceWorker.controller) {
            showUpdateButton(w);
          }
        });
      });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          r.update().catch(() => {});
        }
      });
    })
    .catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
})();
