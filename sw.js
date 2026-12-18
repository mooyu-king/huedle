const version = "chroma-65a59b8f4879-arcade-45f144f29b";
const paths = ["/arcade/arcade.js","/arcade/arcade.css","/","/leaderboard/","/game/","/404.html","/about/","/privacy/","/contact/","/terms/","/manifest.webmanifest","/assets/huedle-app-192.16367bab49a3.png","/assets/huedle-app-512.d192aecdd09d.png","/assets/huedle-completed-gradient.aef24b30d408.webp","/assets/huedle-favicon.359b8d875ba7.png","/assets/huedle-hex-color-lab.6b1b41e9fa87.webp","/assets/huedle-logo.a8b965237886.webp","/assets/huedle-mosaic.7e89adb5d7df.webp","/assets/huedle-spectrum-board.3fa075a7b8ae.webp","/assets/huedle-swap-hint.747a31498611.webp","/assets/ranking.23e43e8e8a2a.js","/assets/site.51bb093a4a19.css","/assets/site.7cd586106607.js","/game/daily.f5a6c503900d.js","/game/engine.16563492d55c.js","/game/game.01827a69b7ca.js","/game/style.dadbde6c2aff.css"];
const available = new Set(paths);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(paths)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(name => name.startsWith('chroma-') && name !== version).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const pathname = url.pathname.replace(/\/index\.html$/, '/');
  if (!available.has(pathname)) {
    if (request.mode==='navigate') {
      event.respondWith(fetch(request).catch(async () => (await caches.open(version)).match('/404.html')));
    }
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(version);
    if (request.mode !== 'navigate') return (await cache.match(pathname)) || fetch(request);
    try {
      return await fetch(request);
    } catch {
      return (await cache.match(pathname)) || cache.match('/404.html');
    }
  })());
});
