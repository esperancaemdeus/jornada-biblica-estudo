const cacheName = 'jornada-biblica-estudo-v1';
const shell = ['./','./index.html','./style.css','./app.js','./manifest.webmanifest','./assets/amanhecer.jpg',
  './assets/icone-192.png','./assets/icone-512.png','./data/books.json','./data/editorial.json','./data/harpa.json',
  './data/GEN.json','./data/JHN.json'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('jornada-biblica-estudo-') && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const {request} = event;
  if(request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(request);
    if(saved) return saved;
    try {
      const response = await fetch(request);
      if(response.ok && new URL(request.url).pathname.includes('/data/')) await cache.put(request,response.clone());
      return response;
    } catch {
      if(request.mode === 'navigate') return await cache.match('./index.html');
      return new Response('Conteúdo indisponível offline.',{status:503});
    }
  })());
});
self.addEventListener('message', event => {
  const port = event.ports[0];
  if(!port || event.data?.type !== 'offline' || !Array.isArray(event.data.books)) return;
  const books = event.data.books.filter(id => /^[A-Z0-9]{3}$/.test(id));
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      for(let i = 0; i < books.length; i += 6) {
        const paths = books.slice(i,i+6).map(id => './data/' + id + '.json');
        await cache.addAll(paths);
        port.postMessage({progress:Math.round(Math.min(i+6,books.length)/books.length*100)});
      }
      port.postMessage({ok:true});
    } catch { port.postMessage({ok:false}); }
  })());
});
